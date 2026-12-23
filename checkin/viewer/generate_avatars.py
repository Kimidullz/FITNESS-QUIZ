"""WDT Check-in: dressed 3D models for BodyProgressViewer.

Run:  blender --background --python generate_avatars.py
      blender --background --python generate_avatars.py -- --out some/folder --no-draco

Writes avatar_female.glb and avatar_male.glb next to this file (Draco compressed).

The woman wears a tudung over the chest, a loose long-sleeve top, long pants and shoes.
The man wears a loose T-shirt, long pants and shoes. The clothes hang from the body the way
cloth does, so they get looser or tighter with it but never show its details.

Meshes: Skin, Top, Pants, Shoes, Tudung (woman) or Hair (man), Face, Ring_pinggang, Ring_lengan.
All have the same shape keys, in this order:
  Basis (heavy start), morph_dada, morph_lengan, morph_pinggang, morph_pinggul, morph_peha
All five at 1.0 give the slim body. The tape numbers of both ends (the body under the clothes)
are printed at the end; keep MODEL_CM in BodyProgressViewer.tsx the same.

The bodies at the bottom of this file come from MakeHuman (CC0 1.0, no copyright, free for
commercial use), fitted to real tape measurements. No other file is needed.
"""
import base64
import json
import math
import os
import sys
import zlib

import bpy  # first: it makes bmesh available
import bmesh
import numpy as np

ZONES = ["dada", "lengan", "pinggang", "pinggul", "peha"]
COLOURS = {
    "female": {"Skin": "#D9A27E", "Top": "#C8202B", "Pants": "#4B4D58", "Shoes": "#F2F2F2", "Tudung": "#E9DCC6", "Face": "#4A2A20"},
    "male": {"Skin": "#C98F69", "Top": "#C8202B", "Pants": "#4B4D58", "Shoes": "#F2F2F2", "Hair": "#201A18", "Face": "#4A2A20"},
}
YELLOW = "#FFD600"
ANGLES = 48


# ---------- small helpers ----------
def linear(hex_colour):
    """sRGB hex to the linear RGBA Blender wants."""
    c = [int(hex_colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0]


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def unpack(text, dtype):
    return np.frombuffer(zlib.decompress(base64.b85decode("".join(text.split()))), dtype)


def hull(points):
    """2D convex hull, counter-clockwise (what a tape measure touches)."""
    pts = sorted(set(map(tuple, np.round(points, 6))))

    def half(seq):
        h = []
        for p in seq:
            while len(h) > 1 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) <= 0:
                h.pop()
            h.append(p)
        return h[:-1]
    return np.array(half(pts) + half(reversed(pts)))


def hull_radius(points, count=ANGLES):
    """Distance from the origin to the convex outline of 2D points, at even angles."""
    h = hull(points)
    s = np.roll(h, -1, 0) - h
    a = np.arange(count) * 2 * math.pi / count
    r = np.c_[np.cos(a), np.sin(a)]
    den = r[:, None, 0] * s[None, :, 1] - r[:, None, 1] * s[None, :, 0]
    den = np.where(abs(den) < 1e-12, 1e-12, den)
    dist = (h[:, 0] * s[:, 1] - h[:, 1] * s[:, 0])[None] / den
    k = (h[None, :, 0] * r[:, None, 1] - h[None, :, 1] * r[:, None, 0]) / den
    ok = (dist > 0) & (k > -1e-6) & (k < 1 + 1e-6)
    return np.where(ok, dist, 0).max(1)


def look_up(table, heights, z, angle):
    """Bilinear read of a [height, angle] table. Heights go down."""
    n = table.shape[1]
    i = np.interp(z, heights[::-1], np.arange(len(heights))[::-1])
    j = (angle / (2 * math.pi) * n) % n
    i0, j0 = np.minimum(i.astype(int), len(heights) - 2), j.astype(int) % n
    fi, fj = i - i0, j - np.floor(j)
    top = table[i0, j0] * (1 - fj) + table[i0, (j0 + 1) % n] * fj
    low = table[i0 + 1, j0] * (1 - fj) + table[i0 + 1, (j0 + 1) % n] * fj
    return top * (1 - fi) + low * fi


def soften(table, rounds):
    """Even out a [height, angle] table without moving its first row."""
    t = table.copy()
    for _ in range(rounds):
        t = t * 0.5 + (np.roll(t, 1, 1) + np.roll(t, -1, 1)) * 0.25
        t[1:-1] = t[1:-1] * 0.5 + (t[:-2] + t[2:]) * 0.25
    return t


def drape(table, heights, slope):
    """Cloth hangs: going down, it comes back in no faster than `slope`."""
    t = table.copy()
    for i in range(1, len(t)):
        t[i] = np.maximum(t[i], t[i - 1] - slope * (heights[i - 1] - heights[i]))
    return t


class Patch:
    """A piece of clothing or skin: one list of faces, and point positions for start and slim."""

    def __init__(self, faces, start, slim, arm):
        self.faces, self.pos, self.arm = [list(f) for f in faces], [np.array(start), np.array(slim)], np.array(arm, float)

    @classmethod
    def cut(cls, faces, pos, arm, keep):
        faces = faces[keep[faces].all(1)]
        used = np.unique(faces)
        index = np.full(len(arm), -1)
        index[used] = np.arange(len(used))
        p = cls(index[faces], pos[0][used], pos[1][used], arm[used])
        p.source = used
        return p

    def edge_loops(self):
        """Open borders, each as an ordered list of points."""
        follow = {}
        seen = {}
        for f in self.faces:
            for a, b in zip(f, f[1:] + f[:1]):
                seen[(a, b)] = True
        for a, b in seen:
            if (b, a) not in seen:
                follow[a] = b
        loops = []
        while follow:
            a, b = follow.popitem()
            loop = [a]
            while b != a and b in follow:
                loop.append(b)
                b = follow.pop(b)
            loops.append(loop)
        return loops

    def grow(self, loop, rings):
        """Add rows of faces from a border. rings: list of (start, slim) positions, one per row."""
        prev = loop
        for a, b in rings:
            n = len(self.arm)
            self.pos = [np.r_[self.pos[0], a], np.r_[self.pos[1], b]]
            self.arm = np.r_[self.arm, self.arm[loop]]
            new = list(range(n, n + len(loop)))
            for i in range(len(loop)):
                j = (i + 1) % len(loop)
                self.faces.append([prev[j], prev[i], new[i], new[j]])
            prev = new
        return prev

    def neighbours(self):
        n = [set() for _ in self.arm]
        for f in self.faces:
            for a, b in zip(f, f[1:] + f[:1]):
                n[a].add(b)
                n[b].add(a)
        return [list(x) for x in n]

    def smooth(self, rounds, weight=None, passes=(0.5,)):
        nb = self.neighbours()
        w = np.ones(len(self.arm)) if weight is None else weight
        for k in (0, 1):
            co = self.pos[k]
            for _ in range(rounds):
                for lam in passes:
                    avg = np.array([co[n].mean(0) if n else c for n, c in zip(nb, co)])
                    co = co + (avg - co) * w[:, None] * lam
            self.pos[k] = co

    def border_free(self):
        w = np.ones(len(self.arm))
        for loop in self.edge_loops():
            w[loop] = 0
        return w

    def normals(self, k):
        p, n = self.pos[k], np.zeros_like(self.pos[k])
        for f in self.faces:
            q = p[f]
            v = np.cross(q[2] - q[0], q[-1] - q[1])
            n[f] += v
        return n / np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]


# ---------- one person, in two sizes ----------
class Avatar:
    def __init__(self, sex, data):
        self.sex, self.female = sex, sex == "female"
        self.lm = [{k: np.array(v) for k, v in data[s]["lm"].items()} for s in ("start", "slim")]
        steps = [unpack(data[s]["v"], "<i2").reshape(3, -1).T.astype(np.int32) for s in ("start", "slim")]
        start = np.cumsum(steps[0], axis=0)
        cage = [start / 10000.0, (start + steps[1]) / 10000.0]
        faces = (np.cumsum(unpack(data["f"], "<i2").astype(np.int32)) & 0xFFFF).reshape(-1, 4)
        arm = unpack(data["arm"], "u1") / 255.0
        self._mannequin(faces, cage, arm)
        self.body = [self._fine(self.cage, k) for k in (0, 1)]
        self.start_cm, self.slim_cm = ({z: self.girth(z, k) for z in ZONES} for k in (0, 1))

    # ----- a calm body: no eyes, mouth, nails or skin detail -----
    def _mannequin(self, faces, cage, arm):
        p = Patch(faces, *cage, arm)
        nb = p.neighbours()
        seen = np.zeros(len(arm), int)
        sizes = [0]
        for v in range(len(arm)):  # number the separate islands, keep the largest
            if seen[v]:
                continue
            sizes.append(0)
            stack = [v]
            seen[v] = len(sizes) - 1
            while stack:
                a = stack.pop()
                sizes[-1] += 1
                for b in nb[a]:
                    if not seen[b]:
                        seen[b] = seen[v]
                        stack.append(b)
        p = Patch.cut(faces, cage, arm, seen == int(np.argmax(sizes)))
        p.smooth(2, np.full(len(p.arm), 0.25), (0.62, -0.60))
        p.pos = [self._plain_head(p.pos[k], self.lm[k]["ne"]) for k in (0, 1)]
        self.cage = p

    def _plain_head(self, co, neck):
        """Replace the face with one smooth surface: distance from the head's middle as a soft curve."""
        head = co[:, 2] > neck[2] + 0.02
        middle = self.head_middle(co, neck)
        d = co - middle
        r = np.linalg.norm(d, axis=1)
        x, y, z = (d / r[:, None]).T
        terms = [x ** i * y ** j * z ** k for i in (0, 2, 4) for j in range(5) for k in range(5) if i + j + k <= 4]
        basis = np.stack(terms, 1)
        fit = head & (z > -0.80)
        curve = basis @ np.linalg.lstsq(basis[fit], r[fit], rcond=None)[0]
        w = smoothstep(-0.88, -0.62, z) * smoothstep(neck[2] + 0.01, neck[2] + 0.05, co[:, 2]) * smoothstep(0.075, -0.01, d[:, 1])
        return co + (d / r[:, None]) * ((curve - r) * w)[:, None]

    @staticmethod
    def head_middle(co, neck):
        return np.array([0, co[co[:, 2] > neck[2] + 0.10, 1].mean(), co[:, 2].max() - 0.115])

    def _fine(self, patch, k):
        """Points and edges of the smooth (subdivided) surface."""
        co, _, edges = subdivide(patch, k)
        return {"v": co, "e": edges, "arm": subdivide_value(patch)}

    # ----- measuring -----
    def section(self, k, p, n, u, v, mask, src=None):
        b = src or self.body[k]
        e = b["e"][mask[b["e"]].all(1)]
        d = (b["v"] - p) @ n
        a, c = d[e[:, 0]], d[e[:, 1]]
        cut = a * c < 0
        t = (a[cut] / (a[cut] - c[cut]))[:, None]
        q = b["v"][e[cut, 0]] * (1 - t) + b["v"][e[cut, 1]] * t - p
        return np.c_[q @ u, q @ v]

    def tape(self, zone, k, src=None):
        """Plane and mask of a zone's tape line."""
        b = src or self.body[k]
        lm, x, y, up = self.lm[k], np.array([1.0, 0, 0]), np.array([0, 1.0, 0]), np.array([0, 0, 1.0])
        if zone == "lengan":
            n = lm["el"] - lm["sh"]
            p = lm["sh"] + n * (0.55 if src is None or not self.female else 0.92)
            n = n / np.linalg.norm(n)
            u = np.cross(y, n)
            u /= np.linalg.norm(u)
            return p, n, u, np.cross(n, u), (b["arm"] > 0.6) & (b["v"][:, 0] > 0)
        if zone == "peha":
            z = lm["hp"][2] + (lm["kn"][2] - lm["hp"][2]) * 0.38
            return np.array([lm["hp"][0], 0, z]), up, x, y, (b["arm"] < 0.5) & (b["v"][:, 0] > 0)
        h = float(lm[{"dada": "chest", "pinggang": "waist", "pinggul": "hip"}[zone]])
        return np.array([0, 0, h]), up, x, y, b["arm"] < 0.5

    def girth(self, zone, k):
        h = hull(self.section(k, *self.tape(zone, k)))
        return float(np.linalg.norm(h - np.roll(h, 1, 0), axis=1).sum() * 100)

    # ----- clothes -----
    def around(self, k, heights, legs=False, arms=0.5):
        """Convex outline of the trunk (or the left leg) at each height, and its middle line."""
        b, x, y, up = self.body[k], np.array([1.0, 0, 0]), np.array([0, 1.0, 0]), np.array([0, 0, 1.0])
        lm = self.lm[k]
        mask = b["arm"] < arms
        if legs:
            mask = mask & (b["v"][:, 0] > -0.004)
            zs, xs = [lm["an"][2], lm["kn"][2], lm["hp"][2]], [lm["an"][0], lm["kn"][0], lm["hp"][0]]
            ys = [lm["an"][1] + 0.02, lm["kn"][1] + 0.015, lm["hp"][1]]
            mid = np.c_[np.interp(heights, zs, xs), np.interp(heights, zs, ys), heights]
        else:
            ys = []
            for z in heights:
                s = self.section(k, np.array([0, 0, z]), up, x, y, mask)
                ys.append((s[:, 1].max() + s[:, 1].min()) / 2)
            ys = np.convolve(np.pad(ys, 4, mode="edge"), np.ones(9) / 9, "valid")
            mid = np.c_[np.zeros(len(heights)), ys, heights]
        return np.array([hull_radius(self.section(k, c, up, x, y, mask)) for c in mid]), mid

    def make_top(self):
        """Shirt: the upper body let out, then hanging free from the chest down to the hem."""
        lm = self.lm[0]
        cage, co = self.cage, self.cage.pos[0]
        crotch = lm["hp"][2] - 0.085
        cut_z, hem = crotch + 0.07, crotch - (0.24 if self.female else 0.05)
        along = self.arm_position(co, 0)
        sleeve = 1.93 if self.female else 0.80
        neck = lm["ne"][2] + (0.02 if self.female else 0.005)
        trunk = (cage.arm < 0.5) & (co[:, 2] > cut_z) & (co[:, 2] < neck + 0.25 * co[:, 1])
        keep = trunk | ((cage.arm >= 0.5) & (along < sleeve))
        top = Patch.cut(np.array(cage.faces), cage.pos, cage.arm, keep)
        loops = top.edge_loops()
        for k in (0, 1):
            lm, p = self.lm[k], top.pos[k]
            a = top.arm
            pit = lm["sh"][2] - 0.10
            heights = np.linspace(pit + 0.05, hem, 42)
            table, mid = self.around(k, heights)
            # taut from chest to seat, so the shirt hangs straight and does not hug the waist
            table = table * (0.25 if self.female else 0.55) + self.taut(table, heights) * (0.75 if self.female else 0.45)
            table = drape(table + 0.018, heights, 0.04 if self.female else 0.12)
            flare = smoothstep(lm["waist"], hem, heights)[:, None] * (0.022 if self.female else 0.020)
            table = soften(table + flare, 6)
            self.hang = getattr(self, "hang", {})
            self.hang[k] = (table, heights, mid)
            ease = 0.012 + 0.012 * smoothstep(0.2, 1.4, self.arm_position(p, k)) * (a > 0.5)
            let_out = p + top.normals(k) * ease[:, None]
            c = np.c_[np.zeros(len(p)), np.interp(p[:, 2], heights[::-1], mid[::-1, 1])]
            d = p[:, :2] - c
            ang = np.arctan2(d[:, 1], d[:, 0]) % (2 * math.pi)
            r = look_up(table, heights, p[:, 2], ang)
            hanging = np.c_[c + r[:, None] * np.c_[np.cos(ang), np.sin(ang)], p[:, 2]]
            w = (smoothstep(pit + 0.05, pit - 0.05, p[:, 2]) * smoothstep(0.55, 0.05, a))[:, None]
            top.pos[k] = let_out * (1 - w) + hanging * w
        top.smooth(5 if self.female else 4, 0.25 + 0.75 * top.border_free())
        for loop in loops:
            z = top.pos[0][loop, 2].mean()
            if top.arm[loop].mean() > 0.5:  # cuff
                self.trim_cuff(top, loop, sleeve)
            elif z < self.lm[0]["waist"]:  # hem
                rows = []
                for h in np.linspace(cut_z, hem, 7)[1:].tolist() + ["in"]:
                    rows.append([self.hem_row(top, loop, k, cut_z, hem, h) for k in (0, 1)])
                for k in (0, 1):
                    top.pos[k][loop] = self.hem_row(top, loop, k, cut_z, hem, cut_z)
                top.grow(loop, rows)
            else:  # collar
                for k in (0, 1):
                    q = top.pos[k][loop]
                    for _ in range(25):
                        q = q * 0.4 + (np.roll(q, 1, 0) + np.roll(q, -1, 0)) * 0.3
                    top.pos[k][loop] = top.pos[k][loop].mean(0) + (q - q.mean(0)) * 1.06
                rows = [[top.pos[k][loop] + [0, 0, 0.004] for k in (0, 1)], [self.shrink(top.pos[k][loop], 0.93) + [0, 0, 0.003] for k in (0, 1)]]
                top.grow(loop, rows)
        self.top = top

    @staticmethod
    def shrink(p, f):
        c = p.mean(0)
        return c + (p - c) * f

    def hem_row(self, top, loop, k, cut_z, hem, h):
        table, heights, mid = self.hang[k]
        inside = h == "in"
        z = hem if inside else h
        p = top.pos[0][loop]  # same angles in both sizes, so the cloth does not twist
        a0 = np.arctan2(p[:, 1] - np.interp(cut_z, self.hang[0][1][::-1], self.hang[0][2][::-1, 1]), p[:, 0]) % (2 * math.pi)
        r = look_up(table, heights, np.full(len(loop), z), a0) - (0.02 if inside else 0)
        y = np.interp(z, heights[::-1], mid[::-1, 1])
        return np.c_[r * np.cos(a0), y + r * np.sin(a0), np.full(len(loop), z + (0.008 if inside else 0))]

    def arm_position(self, p, k):
        """0 at the shoulder, 1 at the elbow, 2 at the wrist. Large negative away from the arms."""
        lm = self.lm[k]
        s = np.where(p[:, 0] >= 0, 1.0, -1.0)[:, None] * [1, 0, 0] + [0, 1, 1]
        q = p * np.where(s == 0, 1, s)
        up, low = lm["el"] - lm["sh"], lm["wr"] - lm["el"]
        a = (q - lm["sh"]) @ up / (up @ up)
        b = (q - lm["el"]) @ low / (low @ low)
        t = np.where(a < 1, np.minimum(a, 1), 1 + np.maximum(b, 0))
        return np.where(abs(p[:, 0]) > 0.6 * lm["sh"][0], t, -9)

    def trim_cuff(self, patch, loop, at):
        rows = [[], [], []]
        for k in (0, 1):
            lm, p = self.lm[k], patch.pos[k]
            side = np.sign(p[loop, 0].mean())
            m = np.array([side, 1, 1])
            a, b = (lm["el"], lm["wr"]) if at > 1 else (lm["sh"], lm["el"])
            a, b = a * m, b * m
            axis = (b - a) / np.linalg.norm(b - a)
            c = a + (b - a) * (at - (1 if at > 1 else 0))
            q = p[loop] - c
            flat = q - np.outer(q @ axis, axis)
            wide = flat / np.linalg.norm(flat, axis=1)[:, None]
            mean = np.linalg.norm(flat, axis=1).mean()
            r = (np.linalg.norm(flat, axis=1)[:, None] * 0.4 + mean * 0.6) + (0.002 if at > 1 else 0.007)
            patch.pos[k][loop] = c + wide * r
            rows[0].append(c + wide * r + axis * 0.012)
            rows[1].append(c + wide * (r - 0.006) + axis * 0.013)
            rows[2].append(c + wide * (r - 0.016) - axis * 0.02)
        patch.grow(loop, rows)

    def make_pants(self):
        lm = self.lm[0]
        cage, co = self.cage, self.cage.pos[0]
        crotch, cuff = lm["hp"][2] - 0.085, 0.045
        keep = (cage.arm < 0.4) & (co[:, 2] < crotch + (0.0 if self.female else 0.05)) & (co[:, 2] > cuff + 0.02)
        pants = Patch.cut(np.array(cage.faces), cage.pos, cage.arm * 0, keep)
        loops = pants.edge_loops()
        hang = {}
        for k in (0, 1):
            p = pants.pos[k]
            heights = np.linspace(crotch - 0.01, cuff, 46)
            table, mid = self.around(k, heights, legs=True)
            ease = 0.002 + 0.014 * smoothstep(crotch - 0.05, crotch - 0.20, heights)[:, None]  # slim where the shirt covers it
            table = soften(drape(table + ease, heights, 0.085), 6)
            hang[k] = (table, heights, mid)
            let_out = p + pants.normals(k) * -0.010
            side = np.where(p[:, 0] >= 0, 1.0, -1.0)
            c = np.c_[np.interp(p[:, 2], heights[::-1], mid[::-1, 0]), np.interp(p[:, 2], heights[::-1], mid[::-1, 1])]
            d = np.c_[p[:, 0] * side, p[:, 1]] - c
            ang = np.arctan2(d[:, 1], d[:, 0]) % (2 * math.pi)
            r = look_up(table, heights, p[:, 2], ang)
            x = np.maximum(c[:, 0] + r * np.cos(ang), 0.004)
            hanging = np.c_[x * side, c[:, 1] + r * np.sin(ang), p[:, 2]]
            w = smoothstep(crotch - 0.01, crotch - 0.09, p[:, 2])[:, None]
            pants.pos[k] = let_out * (1 - w) + hanging * w
        pants.smooth(3, pants.border_free())
        for loop in loops:
            if pants.pos[0][loop, 2].mean() > 0.4:
                continue
            side = np.sign(pants.pos[0][loop, 0].mean())
            rows = [[], [], []]
            c0 = hang[0][2][-1]
            ang = np.arctan2(pants.pos[0][loop, 1] - c0[1], pants.pos[0][loop, 0] * side - c0[0]) % (2 * math.pi)
            for k in (0, 1):
                table, heights, mid = hang[k]
                for row, (z, inwards) in enumerate(((cuff + 0.008, 0), (cuff, 0), (cuff + 0.006, 0.014))):
                    r = look_up(table, heights, np.full(len(loop), cuff), ang) - inwards
                    rows[row].append(np.c_[np.maximum(mid[-1, 0] + r * np.cos(ang), 0.004) * side, mid[-1, 1] + r * np.sin(ang), np.full(len(loop), z)])
            pants.grow(loop, rows)
        self.pants = pants

    def make_shoes(self):
        cage, co = self.cage, self.cage.pos[0]
        shoes = Patch.cut(np.array(cage.faces), cage.pos, cage.arm * 0, (co[:, 2] < 0.125) & (cage.arm < 0.4))
        for k in (0, 1):
            shoes.pos[k] = shoes.pos[k] + shoes.normals(k) * 0.006
        shoes.smooth(12)
        for k in (0, 1):
            p = shoes.pos[k] + shoes.normals(k) * 0.011
            for side in (1, -1):  # trainers are longer and wider than the foot
                on = np.sign(p[:, 0]) == side
                heel = np.array([p[on, 0].mean(), p[on, 1].max(), 0])
                p[on] = heel + (p[on] - heel) * [1.30, 1.10, 1.30]
            p[:, 2] = np.maximum(p[:, 2], 0.0)
            shoes.pos[k] = p
        self.shoes = shoes

    def make_skin(self):
        cage, co = self.cage, self.cage.pos[0]
        along = self.arm_position(co, 0)
        shown, cuff = (1.20, 1.93) if self.female else (0.40, 0.80)  # from inside the sleeve
        skin = Patch.cut(np.array(cage.faces), cage.pos, cage.arm, (cage.arm > 0.5) & (along > shown) & (along < 2.06))
        for k in (0, 1):  # thinner inside the sleeve, so it never shows through
            inside = smoothstep(cuff + 0.02, cuff - 0.25, self.arm_position(skin.pos[k], k))
            skin.pos[k] = skin.pos[k] - skin.normals(k) * 0.012 * inside[:, None]
        for side in (1, -1):
            loops = [q for q in skin.edge_loops() if np.sign(skin.pos[0][q, 0].mean()) == side]
            self.add_hand(skin, max(loops, key=lambda q: -skin.pos[0][q, 2].mean()), side)
        self.skin = skin

    def add_hand(self, skin, loop, side):
        """A plain hand, fingers together, hanging from the wrist, and a thumb."""
        steps = ((0.012, 0.024, 0.020), (0.035, 0.032, 0.018), (0.062, 0.038, 0.017), (0.092, 0.038, 0.015), (0.122, 0.033, 0.013),
                 (0.146, 0.026, 0.011), (0.161, 0.016, 0.008), (0.167, 0.005, 0.003))
        rows, thumbs = [[] for _ in steps], []
        m, size = np.array([side, 1, 1]), 0.92 if self.female else 1.06
        for k in (0, 1):
            el, wr = self.lm[k]["el"] * m, self.lm[k]["wr"] * m
            fore = (wr - el) / np.linalg.norm(wr - el)
            down = fore * 0.55 + np.array([0, 0, -0.45])
            down /= np.linalg.norm(down)
            wide = np.array([0, 1.0, 0]) - down * down[1]
            wide /= np.linalg.norm(wide)
            flat = np.cross(down, wide)
            p = skin.pos[k][loop]
            c = p.mean(0)
            if k == 0:
                d = p - c
                turn = np.arctan2(d @ flat, d @ wide)
            for row, (at, w, t) in zip(rows, steps):
                row.append(c + down * at * size + np.outer(np.cos(turn), wide) * w * size + np.outer(np.sin(turn), flat) * t * 1.35 * size)
            along = down * 0.86 - wide * 0.50  # the thumb points forward
            u = np.cross(along, flat)
            root = c + (down * 0.036 - wide * 0.020) * size
            ring = np.arange(8) * 2 * math.pi / 8
            thumbs.append(np.concatenate([root + along * at * size + (np.outer(np.cos(ring), u) + np.outer(np.sin(ring), flat)) * r * size
                                          for at, r in ((0, 0.013), (0.022, 0.0135), (0.044, 0.012), (0.058, 0.009), (0.064, 0.002))]))
        last = skin.grow(loop, rows)
        base = len(skin.arm)
        skin.pos = [np.r_[skin.pos[k], thumbs[k]] for k in (0, 1)]
        skin.arm = np.r_[skin.arm, np.ones(40)]
        faces = self.grid_faces(5, 8) + base
        skin.faces += (faces if side > 0 else faces[:, ::-1]).tolist()

    # ----- head, and the tudung or hair around it -----
    def soft_radius(self, k, dirs, off=0.0):
        """Distance from the middle of the head to its surface, evened out over about 5 degrees."""
        d = self.body[k]["v"][self.body[k]["v"][:, 2] > self.lm[k]["ne"][2] + 0.02] - self.middles[k]
        dist = np.linalg.norm(d, axis=1)
        w = np.exp(((d / dist[:, None]) @ dirs.T - 1) * 200)
        return (w * dist[:, None]).sum(0) / w.sum(0) + off

    def dome(self, k, ang, tilts, offs):
        """Rows of points around the head. tilts: 90 degrees is the crown, 0 is level."""
        rows = []
        for tilt, off in zip(tilts, offs):
            e = math.radians(tilt)
            dirs = np.c_[np.cos(e) * np.cos(ang), np.cos(e) * np.sin(ang), np.full(len(ang), math.sin(e))]
            r = self.soft_radius(k, dirs, off)
            rows.append(self.middles[k] + dirs * (r.mean() if tilt == 90 else r[:, None]))
        return rows

    @staticmethod
    def grid_faces(rows, turn):
        idx = np.arange(rows * turn).reshape(rows, turn)
        return np.stack([idx[:-1], idx[1:], np.roll(idx[1:], -1, 1), np.roll(idx[:-1], -1, 1)], -1).reshape(-1, 4)

    def lay_on_head(self, k, p, lift):
        d = p - self.middles[k]
        d /= np.linalg.norm(d, axis=1)[:, None]
        return self.middles[k] + d * self.soft_radius(k, d, lift)[:, None]

    def make_head(self):
        turn = 40
        ang = np.arange(turn) * 2 * math.pi / turn
        x, y, up = np.array([1.0, 0, 0]), np.array([0, 1.0, 0]), np.array([0, 0, 1.0])
        self.middles = [self.head_middle(self.cage.pos[k], self.lm[k]["ne"]) for k in (0, 1)]
        grids = []
        for k in (0, 1):
            tilts = [90, 78, 66, 54, 42, 30, 18, 6, -6, -18, -29, -39, -47]
            rows = self.dome(k, ang, tilts, [0] * len(tilts))
            ne, b = self.lm[k]["ne"], self.body[k]
            jaw = rows[-1][:, 2].min()
            wide = (0.047 if self.female else 0.055) * (1.08 if k == 0 else 1)
            for h, r in ((jaw - 0.006, wide), (ne[2] + 0.02, wide), (ne[2] - 0.02, wide * 1.04), (ne[2] - 0.06, wide * 1.05)):
                c = np.array([0, ne[1] - 0.014 + 0.05 * (ne[2] + 0.02 - h), h])
                rows.append(c + r * np.c_[np.cos(ang), np.sin(ang), ang * 0])
            grids.append(np.concatenate(rows))
        n = len(grids[0])
        head = weld_pole(Patch(self.grid_faces(n // turn, turn), *grids, np.zeros(n)), turn)
        head.smooth(2, head.border_free())
        self.head = head
        if self.female:
            return
        n, m = 12, 6  # ears: small flattened balls
        t, e = np.meshgrid(np.arange(n) * 2 * math.pi / n, np.linspace(math.pi / 2, -math.pi / 2, m + 1))
        ball = np.stack([np.cos(e) * np.cos(t), np.cos(e) * np.sin(t), np.sin(e)], -1).reshape(-1, 3)
        for side in (1, -1):
            faces, base = self.grid_faces(m + 1, n), len(head.arm)
            for k in (0, 1):
                d = np.array([[side * 0.97, 0.12, -0.16]])
                c = self.middles[k] + d[0] / np.linalg.norm(d) * self.soft_radius(k, d / np.linalg.norm(d), 0.004)[0]
                head.pos[k] = np.r_[head.pos[k], c + ball * [0.011, 0.020, 0.032]]
            head.faces += (faces + base).tolist()
            head.arm = np.r_[head.arm, np.zeros(len(ball))]

    def make_head_cover(self):
        turn, rows_up = 60, 12
        rows_down = 20 if self.female else 8
        ang = np.arange(turn) * 2 * math.pi / turn
        back = 0.5 + 0.5 * np.sin(ang)  # 1 at the back, 0 at the front
        middles, grids = self.middles, []
        for k in (0, 1):
            lm, b, m = self.lm[k], self.body[k], self.middles[k]
            off = 0.011 if self.female else 0.010
            tilts = [90 * (1 - i / rows_up) for i in range(rows_up + 1)]
            pts = self.dome(k, ang, tilts, [off] * len(tilts))
            if self.female:
                hem = lm["chest"] - 0.075 + 0.055 * abs(np.cos(ang)) ** 2 + 0.01 * back
                heights = np.linspace(m[2], (lm["chest"] - 0.08), 34)
                x, y, up = np.array([1.0, 0, 0]), np.array([0, 1.0, 0]), np.array([0, 0, 1.0])
                mid_y = np.interp(heights, [lm["ne"][2] - 0.05, m[2]], [self.hang[k][2][0, 1], m[1]])
                upper = (b["arm"] < 0.5) | (self.arm_position(b["v"], k) < 1.0)
                body = np.array([hull_radius(self.section(k, np.array([0, yy, h]), up, x, y, upper), turn) for h, yy in zip(heights, mid_y)])
                body[0] = np.linalg.norm(pts[-1][:, :2] - m[:2], axis=1) - off
                tent = self.taut(body, heights)
                table = soften(drape(body * 0.45 + tent * 0.55 + 0.026 * smoothstep(m[2], lm["ne"][2] - 0.06, heights)[:, None] + off, heights, 0.10), 3)
                for i in range(1, rows_down + 1):
                    h = m[2] + (hem - m[2]) * i / rows_down
                    r = look_up(table, heights, h, ang)
                    pts.append(np.c_[r * np.cos(ang), np.interp(h, heights[::-1], mid_y[::-1]) + r * np.sin(ang), h])
                last = pts[-1]
                pts.append(np.c_[last[:, 0] * 0.95, last[:, 1] * 0.95, last[:, 2] + 0.006])
            else:
                tilts = [-48 * i / rows_down for i in range(1, rows_down + 1)]
                pts += self.dome(k, ang, tilts, [off * (1 - 0.8 * i / rows_down) for i in range(1, rows_down + 1)])
            grids.append(np.array(pts))
        g0 = grids[0]
        rows = len(g0)
        rel = g0 - middles[0]
        if self.female:  # an egg: hairline to under the chin
            up = rel[..., 2] > -0.02
            level = (rel[..., 0] / 0.068) ** 2 + ((rel[..., 2] + 0.02) / np.where(up, 0.076, 0.092)) ** 2 - 1
        else:  # open face with short sides
            side = abs(rel[..., 0])
            level = np.maximum((-0.060 + rel[..., 2] - 0.012 * (side / 0.07) ** 2) / 0.05, (rel[..., 1] - 0.005 + 0.55 * np.clip(rel[..., 2] - 0.01, 0, 1)) / 0.05)
        level = np.where(rel[..., 1] < 0.03, level, 1.0)
        # pull the nearest grid points onto the opening's edge, then drop the faces inside it
        flat = [g.reshape(-1, 3).copy() for g in grids]
        lev = level.ravel()
        idx = np.arange(rows * turn).reshape(rows, turn)
        best = {}
        pairs = [(idx[i, j], idx[i, (j + 1) % turn]) for i in range(rows) for j in range(turn)] + [(idx[i, j], idx[i + 1, j]) for i in range(rows - 1) for j in range(turn)]
        for a, b in pairs:
            if lev[a] * lev[b] < 0:
                t = lev[a] / (lev[a] - lev[b])
                near, far, s = (a, b, t) if t < 0.5 else (b, a, 1 - t)
                if near not in best or s < best[near][1]:
                    best[near] = (far, s)
        snapped = [f.copy() for f in flat]
        for near, (far, s) in best.items():
            for k in (0, 1):
                snapped[k][near] = flat[k][near] * (1 - s) + flat[k][far] * s
            lev[near] = 0
        faces = []
        for i in range(rows - 1):
            for j in range(turn):
                f = [idx[i, j], idx[i + 1, j], idx[i + 1, (j + 1) % turn], idx[i, (j + 1) % turn]]
                if min(lev[f]) >= -1e-9 and max(lev[f]) > 1e-9:
                    faces.append(f)
        faces = np.array(faces)
        used = np.zeros(rows * turn, bool)
        used[faces] = True
        cover = Patch.cut(faces, snapped, np.zeros(rows * turn), used)
        cover = weld_pole(cover, turn)
        cover.smooth(3, cover.border_free())
        for loop in cover.edge_loops():
            p = cover.pos[0][loop]
            if self.female and p[:, 2].mean() < self.lm[0]["ne"][2]:
                continue
            # even out the edge, then roll it in towards the skin
            for k in (0, 1):
                q = cover.pos[k][loop]
                for _ in range(6):
                    q = q * 0.4 + (np.roll(q, 1, 0) + np.roll(q, -1, 0)) * 0.3
                cover.pos[k][loop] = self.lay_on_head(k, q, 0.009)
            cover.smooth(5, cover.border_free() * (cover.pos[0][:, 2] > self.lm[0]["ne"][2] - 0.02))
            rows_in = [[self.lay_on_head(k, cover.pos[k][loop], lift) for k in (0, 1)] for lift in (0.004, -0.006)]
            cover.grow(loop, rows_in)
        self.cover = cover

    @staticmethod
    def taut(body, heights):
        """Cloth pulled straight over hollows: the upper hull of each profile, top to hem."""
        out = body.copy()
        for j in range(body.shape[1]):
            pts = []
            for z, r in zip(-heights, body[:, j]):
                while len(pts) > 1 and (pts[-1][1] - pts[-2][1]) * (z - pts[-2][0]) <= (r - pts[-2][1]) * (pts[-1][0] - pts[-2][0]):
                    pts.pop()
                pts.append((z, r))
            zs, rs = zip(*pts)
            out[:, j] = np.interp(-heights, zs, rs)
        return out

    def make_face(self):
        """Two eyes and a small smile, laid on the head."""
        verts, faces = [[], []], []
        def blob(cx, cz, rx, rz, n=14):
            base = len(verts[0])
            ring = [(cx, cz)] + [(cx + rx * f * math.cos(t), cz + rz * f * math.sin(t)) for f in (0.6, 1.0) for t in np.arange(n) * 2 * math.pi / n]
            for k in (0, 1):
                verts[k] += [self.on_face(k, x, z, 0.0022 if i < n + 1 else -0.001) for i, (x, z) in enumerate(ring)]
            for i in range(n):
                j = (i + 1) % n
                faces.append([base, base + 1 + i, base + 1 + j])
                faces.append([base + 1 + i, base + 1 + n + i, base + 1 + n + j, base + 1 + j])
        def stroke(points, w):
            base = len(verts[0])
            for k in (0, 1):
                for i, (x, z) in enumerate(points):
                    t = i / (len(points) - 1)
                    h = w * math.sqrt(max(1 - (2 * t - 1) ** 4, 0.05))
                    for s, lift in ((-1, -0.001), (0, 0.002), (1, -0.001)):
                        verts[k].append(self.on_face(k, x, z + s * h, lift))
            for i in range(len(points) - 1):
                for s in (0, 1):
                    a = base + i * 3 + s
                    faces.append([a, a + 3, a + 4, a + 1])
        for s in (1, -1):
            blob(s * 0.031, -0.004, 0.0056, 0.0080)
            stroke([(s * (0.021 + 0.021 * t), 0.024 + 0.005 * math.sin(math.pi * (0.2 + 0.6 * t))) for t in np.linspace(0, 1, 7)][::s], 0.0016)
        stroke([(0.019 * t, -0.048 + 0.0075 * t * t) for t in np.linspace(-1, 1, 11)], 0.0021)
        self.face = Patch(faces, verts[0], verts[1], np.zeros(len(verts[0])))

    def on_face(self, k, x, z, lift):
        """A point on the front of the head, at x and z from its middle."""
        y = -0.08
        for _ in range(8):
            d = np.array([[x, y, z]])
            size = np.linalg.norm(d)
            r = self.soft_radius(k, d / size)[0] + lift
            y = -math.sqrt(max(r * r - x * x - z * z, 1e-6))
        return self.middles[k] + [x, y, z]

    # ----- which zone moves which part -----
    def split(self, patch_start, patch_slim, arm):
        """Share the way from heavy to slim between the five zones. The five shares add up exactly."""
        lm, p, move = self.lm[0], patch_start, patch_slim - patch_start
        z, a = p[:, 2], smoothstep(0.05, 0.95, arm)[:, None]
        side = np.where(p[:, 0] >= 0, 1.0, -1.0)[:, None]
        shoulder = (self.lm[1]["sh"] - self.lm[0]["sh"]) * np.c_[side, np.ones((len(p), 2))]
        thigh = lm["hp"][2] + (lm["kn"][2] - lm["hp"][2]) * 0.38
        chest, waist, hip = (float(lm[n]) for n in ("chest", "waist", "hip"))
        up = smoothstep(waist, chest, z)
        mid = np.where(z > waist, 1 - up, smoothstep(hip, waist, z))
        low = np.where(z > hip, np.where(z > waist, 0, 1 - smoothstep(hip, waist, z)), smoothstep(thigh, hip, z))
        leg = np.where(z > hip, 0, 1 - smoothstep(thigh, hip, z))
        trunk = lambda w: move * w[:, None] * (1 - a)
        return {"dada": trunk(up) + shoulder * a, "lengan": (move - shoulder) * a, "pinggang": trunk(mid), "pinggul": trunk(low), "peha": trunk(leg)}

    # ----- tape rings over the clothes -----
    def make_ring(self, zone):
        lines = []
        for k in (0, 1):
            co, _, edges = subdivide(self.top, k)
            src = {"v": co, "e": edges, "arm": subdivide_value(self.top)}
            p, n, u, v, mask = self.tape(zone, k, src)
            s = self.section(k, p, n, u, v, mask, src)
            c = (s.max(0) + s.min(0)) / 2
            r = hull_radius(s - c, 56) + 0.004
            a = np.arange(56) * 2 * math.pi / 56
            line = c + r[:, None] * np.c_[np.cos(a), np.sin(a)]
            line = p + line[:, :1] * u + line[:, 1:] * v
            t = np.roll(line, -1, 0) - np.roll(line, 1, 0)
            out = np.cross(t, n)
            out /= np.linalg.norm(out, axis=1)[:, None]
            # a flat measuring tape, 14 mm wide
            lines.append(np.stack([line - n * 0.007 - out * 0.003, line - n * 0.007 + out * 0.001, line + n * 0.007 + out * 0.001, line + n * 0.007 - out * 0.003], 1).reshape(-1, 3))
        i = np.arange(56 * 4).reshape(56, 4)
        j = np.roll(i, -1, 0)
        faces = np.stack([i, j, np.roll(j, -1, 1), np.roll(i, -1, 1)], -1)[:, :3].reshape(-1, 4)
        return Patch(faces, lines[0], lines[1], np.full(224, 1.0 if zone == "lengan" else 0.0))

    # ----- put it together -----
    def build(self, face=False):
        self.make_top()
        self.make_pants()
        self.make_shoes()
        self.make_skin()
        self.make_head()
        self.make_head_cover()
        parts = {"Skin": self.skin, "Head": self.head, "Top": self.top, "Pants": self.pants, "Shoes": self.shoes, "Tudung" if self.female else "Hair": self.cover}
        self.make_face()
        parts["Face"] = self.face
        self.objects = {}
        for name, patch in parts.items():
            fine = name not in ("Face", "Tudung", "Hair")
            self.objects[name] = self.add_object(name, patch, fine, material(name, COLOURS[self.sex]["Skin" if name == "Head" else name]))
        tape = material("Tape", YELLOW, glow=True)
        for zone in ("pinggang", "lengan"):
            self.objects[f"Ring_{zone}"] = self.add_object(f"Ring_{zone}", self.make_ring(zone), False, tape)

    def add_object(self, name, patch, fine, mat):
        if fine:
            (a, faces, _), (b, _, _) = subdivide(patch, 0), subdivide(patch, 1)
            arm = subdivide_value(patch)
        else:
            a, b, faces, arm = patch.pos[0], patch.pos[1], patch.faces, patch.arm
        me = bpy.data.meshes.new(name)
        me.from_pydata(np.asarray(a).tolist(), [], [list(map(int, f)) for f in faces])
        me.shade_smooth()
        me.materials.append(mat)
        obj = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(obj)
        obj.shape_key_add(name="Basis", from_mix=False)
        for zone, move in self.split(np.asarray(a), np.asarray(b), arm).items():
            key = obj.shape_key_add(name=f"morph_{zone}", from_mix=False)
            key.slider_min, key.slider_max, key.value = -0.5, 1.0, 0.0
            key.data.foreach_set("co", (np.asarray(a) + np.where(abs(move) < 1e-6, 0, move)).astype("f4").ravel())
        return obj

    def report(self):
        tris = {n: sum(len(f.vertices) - 2 for f in o.data.polygons) for n, o in self.objects.items()}
        print(f"[{self.sex}] {sum(tris.values())} triangles: {tris}")
        for z in ZONES:
            print(f"  {z:9s} {self.start_cm[z]:6.1f} -> {self.slim_cm[z]:6.1f} cm   key 1.0 = {self.start_cm[z] - self.slim_cm[z]:.1f} cm")


# ---------- Blender side ----------
def subdivide(patch, k):
    """One round of Catmull-Clark: points, faces, edges."""
    me = bpy.data.meshes.new("tmp")
    me.from_pydata(patch.pos[k].tolist(), [], [list(map(int, f)) for f in patch.faces])
    return _subdivided(me)


def _subdivided(me):
    obj = bpy.data.objects.new("tmp", me)
    bpy.context.scene.collection.objects.link(obj)
    mod = obj.modifiers.new("Subdivision", "SUBSURF")
    mod.levels = mod.render_levels = 1
    fine = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    co = np.empty(len(fine.vertices) * 3, "f4")
    fine.vertices.foreach_get("co", co)
    ed = np.empty(len(fine.edges) * 2, "i4")
    fine.edges.foreach_get("vertices", ed)
    faces = [list(f.vertices) for f in fine.polygons]
    bpy.data.objects.remove(obj)
    bpy.data.meshes.remove(fine)
    bpy.data.meshes.remove(me)
    return co.reshape(-1, 3).astype(float), faces, ed.reshape(-1, 2)


def subdivide_value(patch):
    """Carry the arm weight through the same subdivision, as the height of a flat copy."""
    me = bpy.data.meshes.new("tmp")
    p = np.c_[patch.pos[0][:, :2] * 0, patch.arm]
    me.from_pydata(p.tolist(), [], [list(map(int, f)) for f in patch.faces])
    return _subdivided(me)[0][:, 2]


def weld_pole(patch, turn):
    """The first row of the head cover is one point, repeated: join it."""
    top = patch.pos[0][:, 2].max()
    pole = np.where(abs(patch.pos[0][:, 2] - top) < 1e-7)[0]
    if len(pole) < 2:
        return patch
    first, new, index = pole[0], [], np.arange(len(patch.arm))
    index[pole] = first
    for f in patch.faces:
        g = [int(index[v]) for v in f]
        g = [v for i, v in enumerate(g) if v != g[i - 1]]
        if len(set(g)) > 2:
            new.append(g)
    used = np.unique([v for f in new for v in f])
    back = np.full(len(patch.arm), -1)
    back[used] = np.arange(len(used))
    return Patch([[int(back[v]) for v in f] for f in new], patch.pos[0][used], patch.pos[1][used], patch.arm[used])


def material(name, colour, glow=False):
    m = bpy.data.materials.new(name)
    m.use_backface_culling = False
    if not m.node_tree:  # Blender 4.x
        m.use_nodes = True
    s = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    s.inputs["Base Color"].default_value = linear(colour)
    s.inputs["Roughness"].default_value = 0.85
    s.inputs["Metallic"].default_value = 0.0
    if glow:
        s.inputs["Emission Color"].default_value = linear(colour)
        s.inputs["Emission Strength"].default_value = 0.6
    return m


def export(path, draco):
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", export_yup=True, export_apply=False,
        export_animations=False, export_skins=False, export_cameras=False, export_lights=False,
        export_texcoords=False, export_normals=True,
        export_morph=True, export_morph_normal=False, export_morph_tangent=False,
        export_try_sparse_sk=True,
        export_draco_mesh_compression_enable=draco, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10,
    )


def check(path, draco):
    """Read the file back and stop with an error if Draco or a shape key went missing."""
    with open(path, "rb") as f:
        head = f.read(20)
        gltf = json.loads(f.read(int.from_bytes(head[12:16], "little")))
    names = [f"morph_{z}" for z in ZONES]
    if draco and "KHR_draco_mesh_compression" not in gltf.get("extensionsUsed", []):
        raise SystemExit(f"{path}: Draco is missing from this Blender build, use the version from blender.org")
    for mesh in gltf["meshes"]:
        if mesh.get("extras", {}).get("targetNames") != names or any(len(p.get("targets", [])) != 5 for p in mesh["primitives"]):
            raise SystemExit(f"{path}: shape keys missing on {mesh['name']}")
    print(f"  checked: {len(gltf['meshes'])} meshes, 5 shape keys each, Draco {'on' if draco else 'off'}")


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    here = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.getcwd()
    out = os.path.abspath(args[args.index("--out") + 1]) if "--out" in args else here
    draco = "--no-draco" not in args
    os.makedirs(out, exist_ok=True)
    for sex in ("female", "male"):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        avatar = Avatar(sex, BASE[sex])
        avatar.build()
        avatar.report()
        path = os.path.join(out, f"avatar_{sex}.glb")
        export(path, draco)
        print(f"  saved {path} ({os.path.getsize(path) / 1024:.0f} KB)")
        check(path, draco)


# ---------- base bodies: MakeHuman 1.6k-point bodies, CC0 1.0 ----------
# v = points (0.1 mm steps), f = quads, arm = how much each point belongs to an arm,
# lm = joints and tape heights in metres (x to the body's left, y to the back, z up)
BASE = {
    "female": {
        "start": {
            "lm": {
                "sh": [0.172, -0.0207, 1.2468],
                "el": [0.2714, -0.0251, 1.0382],
                "hp": [0.1021, -0.014, 0.8148],
                "kn": [0.1058, -0.0484, 0.4551],
                "ne": [0.0, 0.0031, 1.3357],
                "wr": [0.3172, -0.143, 0.8551],
                "an": [0.1029, -0.0264, 0.0656],
                "chest": 1.1475,
                "waist": 0.9444,
                "hip": 0.8062,
            },
            "v": """
c-rk*2Xs_NmVNbqcPmRIkrBaQf<RyaB1aQU&X{O2HkdSEq6Y)UW=ZydNn>LhV@w!w#+V#T&N&DWL1YAyQ0P!~_qLcl<Jn!$nKS3i?D5%=j?~@1>Q}vR-@UJXU$Q?kZq-3YTMw*HaT0GycjJ;NW|S$b
wy8Ukh#A<99<mD|R%2O&ff(#P=jegf9s^610Fw2mM8to^|Nhk{|4$J~K#b&*{NhElTtt3pCz+g4Leh|e-8hF~asu~o0S~ZV0;H$BL?6zoDuraM)RUXI4h@672$6J^iTjub;0y*zE_sb>@5W$>N3a}0
240s=Iu$v^hh<Vq0(tEwO37L%Uh!Z*J=+4m2leF`-?gGoHPr?jHXUS=*wR$WNO#GP#h8dBgv%4umZ!A&2CB+A#3Pw@w2%jQL++rWG?1V0Ekfm_Y{O2hMNxGEdvJ(W<&xQ$A^rGzmUes4R)WMf&!MbC
XfLyM1*s!qIm}L(AnVK(T#+mITr|o{xID)J`9aE>@fd}#)lsR-y$|Wf@)+sdKVE_*9Z#@OB02vQmSd9aHaArmKY1CyOQ<fJ(OOQ?<NJ)#Va8R_&Uj3dZp>^7$2xId6200Zmio*LMQ!Uch9K31I2vFZ
+M2nt5}Vc6l2aLzP3qg9;jXWp^}2r7TI$`4lFUa#9Jg2KUgkecbig|Ojuf<FyipSG3P5vHPu9r*9Ac!;N~&pq?q;!W;_N7YbaX*6)lufUy^c6<fb+KJxEkhg`?{JXDq4T%Uh6oDN8T0k#5$l)sQ?U9
>&-be%j8ve%p1zGbI4886CH`BSd_t3>$&tbgV2E4h=Y?E*{)XW2PiI`<UBUP;XR747`*~&E*?us2|_6%qPxtM!`LA?WkpatGd2oc@Z3B`B`F|ZBZ_#d!;DoSMjOd)beGq8<vh;f1#UC4r6d(@=HMRx
?qUTo_n4TykCmMBgtN|Jpt_0zM0yg+%0rZvM|?fOj2tJ9#^5P28ZHsy6pQ!~A~Hg9vsQdW6;P044pxt$4~9ri;jS<697m<JxS6>;#QHT95<f1JiMkX7$W9cNd$2j*jZD-P7jb5oZ(A~mjWFUj9cdg%
V>W!OOCh>^%>E(n<lob#B?f_Vi|bzES{E3DVq7^q3x_#*e@^<4OYS0)`{W?<j&kQ@B04n-)&3PgEAP?X!t%<F8;nX4s&R!Rjy&efB#aRccX4qyAFn-O9GqM$m40U;8*O>X)%;dwFvk8l?yM0v9_uQ!
r@j=-coW~~Q?BJ!u*AtWv(PifG0WOy>U*2vps%t-s?Bmhj^aM&_VP`4PBSOe6cdUoXrv}dx|uCo<)j&-N-^HK$SAf{qt8Qi4OaDJd|(xjip*&co}sa&q^F4ov!;Ti0}=aFcehSqv)(7M>PWyd+~Ukt
IF36QM_XK|N#xX*IMsrfsV0TVY+=mTA+wM(4M&n?0kgOt>!giTmOLEaYThKrO(B+BGqU|y`zee?X#~lKjQ07LYsdp#=}8jrKZS+PG&Mv<sZY!%{RP@PEdA7)FV)b)R759xyg8ySNi8$OOp*a|OJ&#Z
gRG=Gl8N?sW8ico_=M3vLiTJXn=pv=lYyVrWI3y+$w+A_cVq)G@rZei(OXm_Y*lm6T%u%z-9*ZGyC5gCa#uFU7_#XTe2UH}hgbX#{1?M}QQr5l3NWjzi#nhFP%6rgSfV@_r>3h5riqDSRg9FzvKVhl
n%<6HGGFF6V!VrGz4O%ynn-%}vziR~>c<dqHJPgo+%1FLZ<v*5S?uj(g+`O#)(}-9*Etr>c*Ss}1S|P9{#NCR1&E;U=+`%#d4v`FAB;&cs*WG^b*VkUCXkx+K6R>s%x87pKoPDohxM0E&JAL<t+2x6
8647uNXq23V$78v^$udWHhpX++sP_Bs6cUizk&W8G_9nXT7?Nj@K$oh5@NE4Oq3j~sz}+-TDpkWs7f(XoJ?RdBl+YstL`Kfq>=PyB~(NcDob0rWhxP=)oIsL43&{s$k+0;+(k9ZfL7TBx;mpZ)H;KG
5aUw~FbQpl@lvd!;f&{5;wrn;LN{DszNbq!2{cu(m%F!Cxv3)&Qk?t{OeN{ZnzSWWI?DvqSH(;!KRL-`W#kaCupY7WIX~l6O$zc|BicS1KQPPT99zM8Ip|eA7&Ai6mi@Z4d?8^f&AU^Y$XYcBZ%Z@N
7f+3?USPLxgcP#Z=xf%Ox|^epTxCXfNM&CqYmus}!rg7G?{QC`bKF5)D=|G&Hmf~og9TEZ(JqfLwNsX;9@aL`O1$S?MnzbOK`y8Fn8WQU?5u2Nc?0aFs=K*p^>nrMR*^i8PKeaCtXSigS*Ep$F~ihD
6QxcY<4a;~e@CTDz;U@MV{~?^?OZZyJ~<<4%t>R@-pWUgUx9McLVS)Y(x1^wG=n4(*N`Dsh>9f`M5b#<RCY=)&YVq`Ws;q-J%L2@CCA@oX3CS7qN%|3WeM-Q%hk$DHu6LnVkwN>P6T5bL7nMD+~t<C
L}W+KiR7#pnQuz6_j<rOxPZKJnHq3`T6GAOiKMAyvUFxRnYwR?AR&(?lW!GYZRYA8$NZdc(FcoY4(G1fB)e3>WhzHSGR+NkOLyT%W(08;PS$E5x2Z##^8;Azd&$ZfS>2o_H^ox@B8i$1j)X89eytL&
=V1P;b0`0v{w~cT!xiPaWw=&Z#^5GbPRT;zGv5D<K0Kw`JmEe`#9kHd96?NnW#QVtf})iLY42^kvg0*IB?nbIg_dUH`!If*3Kw_ra5o39MKTUvt`$bV1LXy63C&W%VE$dnniG&U5+J#)qqJu??gj3W
K31%|vrfk`G*SJXpLj>;7HXGcv(&ba<B4gGTI>VzbM8EQqGz<KWX7qN>?nUS6A-M1qA4n>sqEYyvnuz{(!=z5w)HdXdc4fki8#reX0XrLPMQ5q6&GgBWMCB$o6B0FW2L!O2d7Nc%$!n`GdoZjqNoVR
;E{tw&Tbqtn~0gi>^lM(_W-G``f;Ykkq8W6)N4x{tfLA&;&@ZFi##`uSYFS_E@btGGZvT0nV&M+<wDw#36|269K1hP`guak7np8-uUc3`WVP2=x%5CBmc{C%tnf`%RZSTjP$Sg@EI?87+?prkC2J+Q
D5o<97liGbqaZWyBFENc58XoMvW9}B20PaB)@Ys-HX;hGh>JYT?OCh2`AM3Z!R$)!;4|MgTyiX9Tv}l&88woMw_FYrPu8C~f1oEr&y)nd%d2*>H#<yb%1^(}XZ7#>nfFEPWm}Uk%Q+Lsuh3msiKXy6
6vQs68PF^JOh}vbj)9djMUGlmwAZ9Lb4ydtCw8HXYN6G9$$Aai$sg1>Ic^e6OBqYXnq@kxnRp$&+1<FTji`*FScy(#J)5{I&S*ZR;uU6%CbQCS!_UFMcKa!QL?G)g6RENWpE7gV*fHK<ci?9Id$GqC
LcA6rYI1O;1lk|TPSA^2>*Qg6vNKQjsfO{a$p{(9JYC?O4sx%*+v_Sbxpr%6XBz7}op(Ell@Ovjjqy$<o8*vCSuIPcRNvz?)=&*L^7S@qkdG7bgF0zGk~sE-v#9eA<qdpD_J3DS=}_^iVfayQ=?KXy
ZLCGQId^}q4q>q@W2`@C&-^tyV!BjN`}A?v-cPLLGO8Jx>R{=m-d3BG@n%=8)Dktt7o=iT5tSyrks$4KKPikmv}7CguRcbq&oEQ{o*n0IcI6$^SXy{Srb#_4Llsp)qB!p@bywFgwXDI6aBtnit}XGp
uc?7}&qP!;9qmW#ezOIS#BwuIzGU9sSK1u2R+@K+^jhv)&Pe6PE;N)5YANe$D{`p8p6iUmALNF7A{R_;J3@bKwm82eTHB+anVH#vu^%N9tZ}-bqq^@y*Cwgxe%~Hx!X3lB=k*lx0Hsu<x^H%?$_TcW
vYLNjAAS=Ld8*r{2a&0kNw~Tuy`-<yRSr3Aw&7cGsTK5by!9u!tXs2BXr{WdTIc)vkc*r1Tr!Kj*Abkx-@-Mso~PG%8I0Q4?&*auu$l;qCZld(_G^;qD^rP@$<NeU>K`lH%N{a2F%ZJa2x84Vqb+X!
`p<$f<h+;sO(6&0<dt;d@HD%J0M^Vwo{TP%hy5!);><_n{5|AeA(ld@Ai><DoWI)0qEW2NsYIKTsLf9VR;LO+B)|DNE|uMESLR1^pGQRSee&IHa{L{>UeD_N{Yv4X7k=*bau=KXhY_FI=yNJ}^b)N(
SqbNf{Sst{TpTON)0=~s_N!H4YDO_R#wc9k_${6@zZZWjo|9i=SX(7n^Tp^#0s2#h{1MF)v5O4j?{594zykCoJG}_ty?0o(A^Z$R;wJf`93$cHvBPBxRZgfpsZ_R5`klzRZdRt7s_{NGMe`Jr2LGG@
@!#u@yNACESl_X@im&u3tD+;wn<sFBudtnL#WT-|K8HPk-R=y}X`W5;%P8r?o^==&s6F28SZt<%{Hg!wx`QV89V1YawqL<j(}L&vn$pn3%1pbQw9>Z8!=1a4363%6ne3kWIMaLu%scW@wf9XV<Nr?G
#(EPWKget%Y6$)LoZVt=sz-OZYBsSaI0H)svq$bK{iLx9V$V9=bdq^8jAxa-WT|z!F4?9VJH75aFI+QSq#fg3hrRh5j71e`#_Ne@G&A)%>&P%3!HiNABauz&*vk=)b!xC(9OF%pD&o7udaP`@*sJ~w
mq{@t)drKO`kUDn&#d|kt6_!jJm$Kl={AzA2f+WN2*gha@sooH$iy70m>Om6plbBPBCfKPr<WyC-2R3fZ)>q0n>ce;7gcd0Y95x_Nm$HN`(*UOdzgzCCe6gMryfG4>WWJCJgbk2cK>4v(t=tv#n`?z
Jo)(Ot;-5<?Q{o7DHA7$o!V+(N|?LeP^TwtsAHY0y}P|kRRQvAI^wi8{aHt@t8Z~j|0}fQ8P6}j4K?xb&R2TUUjHlAq`GPU3pE)b3;(PpN3B(Vr6$`{GxHZUnT~s&YySj2@jpNM+j_E;UjI^0IwSkv
)RQ6XTK}ylzhynS!Or=?ujt8Kwg2CGlBFj@z4@)yjubbX1KoeGrqs44|1X+S%KoLE*z(BNN*Y?t^fPRzaM%4KzITMED!w>tHddM4<`JuI9oDNq%6Oh=CUDPL#B>VAn#ZcON>JC_CD6m!R<{V*XStuh
o!&6drKg_kfwIO|!d{_1FlS6PwanG^L1U{^+Wh=0@HWrkmx<JmX<1QX_6k|JHmmXoYwjBA5#wIIduBZ*whEEI!<pxz@{sqX@vQhR_2Da4#zah%b0$NE;)rQ%l`(x3Fo)IMmNn*7>v&cz&rHPOB7RS7
7ht>&APH-!M?Hv~7W{mVo@};;%U<7pYF7>^Ykz=RGLzAKljpW7Jc-8Af>8F@lXz!#R#+l6=Q?q`k6chhniCD%F-<4I|D8?}YhY{^BN)_HV>oY_8K!DsvdSrwWU<uH-KjG}WFERpA8fRGNiXw)oDh#>
8L4d6cW?I(JXQXQvECy`u~CBc1I(4`)^_T3h<b;Jd`((9?;}vvqMBRSO+{Lc3^SLgyU&=!ljlCtbIF+%sdzIm#cEIW8m5|<1l3mu@$5N5C71#D#Hx#}<_-9)Mi^}((8ey|n_(5z8&Sv%ckb}4Ln92t
Osq>UX?pA74!2I!qYz>3k#JMeeoykyyD)bntBKWLy?D7TS9NlV8*4L5NoO?xpBuMol(|{$Q_ECIs@i=ijcv}s><0ES#<#KBihF)9>sx~Hp?y<3hYnADCnQy!NGTLC46`KGym-7&rrC#$&b%n_jgoV|
auV&UFF$(9%USOOBt-7CQ!`uYLi&JjtEY>%Pvi)@t@{hwxY9SmGsL?+*IV`s_nT&dhVN}pZSU<o{dKg@Y1-?KzEJN?@1;Dad{=zA%`H9EH`7zoyReY|Dbh3C$8)`h7S@mtsRqZ$Tn(ua<s_fHO;(=I
eqbv5k`p|0oyIZs4ZDTa*hxGdMS%JVJE%FA@J!Z|-8SGH?wJ+j)$&Bs9kNv-QJa81WX!hQ=`~YJx{+JnlRDh3vZ+YkXeT4cK=q}biIS1hhNH2>R|2l%5SC*zzF{>FSApcjbhIP_r{M+ne92KaYbJ@v
@IM>tEMujkyd}ys;99NtsSp2`r4o0h$_|&_ti0alGWv6e55@l^ez`fv{-})fphC1Gc1KcAUS|a~BEIu+b@onFurR5_v1*J{F>+ct&RL{8k>l!0PpL<{r;#=1WUX0_cYb0vQ{mfk?=tjnA-jn=wCP>W
t3dWxjcJT*jFjc*T2r0;97kKD80TW_W5)7RX|h6IiNRqE6;?32zX&<3A{og~k=MGZKlZ)v>dF=CdOpP>G;_8yEm0PKu+F5%*`wXTW|ywzi}!r&ZJF=Uy`GX`N>gvYVqaC1%yH60Q<DoQVp6iPYg_=Q
T*X}}ONF{g^$KEqGf;^vQGs55i#Y0_lNx5xZ(C|{g&)~@1G}Pjkr57(t(GCT_`e6LN_AW>g=IYR5Ki?@flpeRZ~fgFS!|Y!r<V(`(F79(4*KOJ2mVAXiS(z&{s|+cFRF9aS2CYb*g@XX`NE_D$8M4#
E3x;>mV8zJY=12e%>hREBkQ24&;CSH8F#Zs9E4=Og_<zKT#&k$#1#g4_vt*=P;))uOl&WyV!m;DvYsw_$ZG!Qmj36XJLMqzhjjRR|9JSnWmep?h)lNf%XjQIQn4RTUglFBRk(T+1Ff9Q(`DK-4%^vL
MzgQ{j$ObcRnLC?-t%1fgGQ(C_5EWCa=_KYHC$FcZ|A8WSxl8uBOEGau=Ry=6&6}W%*p#(OgEg)d)xKp)3lf8LZd=EO0)$2s*apR)2wgQGO&(1edk}IB{}Tx@!L=nH@lKodQ!>xf2Ss4rqr*fiF&at
@GojoMha(c_$TN|jGX&#da}jS^{@2g1JB@J)sqgo!@u?9|COF}%Xj^sq$eUfe^Yw0sPY>+-nBDhUPfT}->WINtb_QUnzC2@Qcs53J*BI0p`G=){3q6Hmp=
""",
        },
        "slim": {
            "lm": {
                "sh": [0.1548, -0.0209, 1.248],
                "el": [0.2329, -0.0251, 1.0303],
                "hp": [0.0923, -0.0167, 0.8152],
                "kn": [0.1057, -0.0481, 0.455],
                "ne": [-0.0, 0.0019, 1.3358],
                "wr": [0.2617, -0.128, 0.8469],
                "an": [0.1046, -0.0294, 0.0656],
                "chest": 1.1485,
                "waist": 0.9451,
                "hip": 0.8066,
            },
            "v": """
c-rlm2Xt1&w#WC(7m`3ARDp!10@Cy;pn!r3NU_jFq9`Iou3bQisDK0k8=&G9+eJjN(WHtGupkObSBeOt^w330fWSAi-|w6R3`unPuFJcYclphlbEfRsWoFNR&z$cKJx}BH6CJ6Y{Q<w-kMkKmMmy^}
I#3(w4)1&+Eu+QB(|slXg+EKT=skYEmtXyvY~>Xya#D}$QPM$8*TcG(v`5o)r|#CDY1yR*^pGCY4D}?J^^B5EWIcWOJPBpGu7tyO{h0b^@H<4?PF<mk;j~kigj|mD+@?R0w$ru^?my{%QhHWaG+M7)
q1p%EV|wc6$x+5fk>tqHEN;h<c$8AmavZto)DAKB5akT`??I0Y{SIlnbd|2rujordYKDHK^Yv?8k6uUN5&RB>ww)kl&dzbD4xrO6-Kalc$5vgfYtei^6kqBhT?mJOF3?%^mswTS)9okVodJh$p!T61
B95G{o6+VNtMx5yC(vmFy^h(~N$+yx{y=#Hy6wP%Njg=h>)E>4SJiKQ6F=RR_50lQ(F4(HzLuNeSGWq=PFv|iT29`@s@-a3yW8Z~`lx$AAJ+!a)Ts3_{!`c4&+vVHvNqMjzP8TL@BPKP)NOH}ySZ+g
-{L0wweBZB$A1jvZhwa_uW3?KQ*^N0E3ar-naC_p(sO09mcfP+lA#@aDwGY8|1z_au1oy|KEJlqt~wj*qWX;X_Oo>X)}GM(5-(NE2s2Y!$T`wSE|zm;ua1=~BuPpm;R4>TxwqUzH{H#1Pr8xrX*Zla
)D59FjQ4Q&lzY=X?;htp)IC94DruG*<3>;(Mt>&#P$-5mDi}G~J?3h-vt4<2j%(m*x@J6ExhAf?YwbF@8(jr=zPpUp8(at16`Ja<u50Yt(BFkI6<sZNxx3C?Pwx$kXzuF6<6Kt;E|<EiT?=;++{?PN
TtOG-#QA7O^jK6}dNh&IHQkkrJrq3|jksd2imT(Uawnrlqj4_TUFfcW+llCrXpAckk9z1}86S-rcom?ngsbMNBEObvght8Kiy`SeQcXtJM}9+kt|c9Ze<3KUBcY*-fonoIx)w5GTr^tHm87qBSUW+j
G&Tp66_8Q|s(O^0GooB5?{cIy!^X41F_$5uDf3q<tTn)bX6_@moK+g>`f8jUk-~mmG%Y&Q&2&Tcb|hWo-t&8WE0Zp-%2o0|(n}h!(qFNoO3Ps_D%Du&LSk9-!s7ASW9-*Mpu|4XZuaciQbEp!>Nx(C
PvRt5%F0jl6_%n>QUd&mmm``i``8=hr3iGbS&5eD)!wxwUxO|8x^8&JK-RIByWidEZgXRyNTD>ujdHWy5^R{|y1Ra?`OWSYa$DDf6~D>#ba%OS?sj;zbsh1dr|`(3aEgZL=TBqMCt6ga{#HN5Ps7to
_#WEFcLJeHX&ZLM9DlJt;d=T-ezJeUC;HWXu50M$`3o6)m_7bJdp=0}^$3;)NV|jDLj9gSe}FmI&F<d_K5YQSenFKW*U@X}JruScX53aNcEaPRo<gDQ7~e@Y$Z=^by=9y!YRa0<CeB1<oZKQq<WnhQ
BIdB{kp1M=W}|6f_A>V`nuaEK<S3M_d=fMrnho<}+1VlmNQET<%Ckr%S+^u9#rh;rD=LZf#)Z_D6v=wVkYcl*Hhkv8FA}6CT*~4-v2rCm6KPA5T2dEoNm57h!>Itza`@G`&?QkSD#fHYDIqIo&O;R`
4_yg3=ck^TEI9@aG02LLW3u?gBQwx3Xo*L10<}cOCQ^<=LP<1<ld8xojaQ#9_2^4RZk#lchH??I>M){ED5Gd-T`Vc{7Y|iYv??u?q#~A-XAjgs_u?VNrE;0nhexK)=8Sl4POoV!yyM_-A+$EMLy#fp
c{bYQXXUEX7K={j(HmhtlIX3C+=`UXL$@+mkRsPhYuPMy&397Wd}LbN?WTmC8Yvc8XI9u&rk33-lVyfHDckgBtSW`>W$ihphKaGy$|Fcy7)gzI6E%(OIMd1uH)%3Y3Yq27N-CRWa*3^AFSpHXIa9&5
Gc{~6)7)GIWhwKj*(%ApQYOhD9j$lDcD)haDe|MXlO0-s{TwIbO)8Z0(cmuTCqXVTtIaW)DP!eY?27?QMw)Ah80TZ>F{06W-^aJqS-MF_=yIa-S<;ngvy*)>nwYawZ@0JF8*OXb)IMZ;+Xro5@&G%K
T7TYsZ9jXP?QS38J-|LpTPmrA?PmK>?oWRv{QxNXGb$K4$UbV<+Rb*W-DJP8EA3pKGwet9Jv-gLVJF%xc8y&`>lFL89ShC3cCr1$PNV;I#{6Jc*w5_;b}GG77%|5#gvXC|2VB0i|7&O2ui?Jk?zKm3
1}<bHagqEHi6lf0F?yx_jIoK4d=Y1Vvg_><`?1XzDG<r9Y4#ht0B*67f|01*509_V!CM=Ni732|(zeg8v)>_qh5Zzb(y0H0qz&*{$>@d1pHI(hQat<*L-8#V=G!P-)5Fm#kP)>pkt22weapjIEVW(O
98hjS%6h22qCAHY+d_GtBW*4=?hVH*M8-VkZ+BSx0t@EaCbl-K)Y}f{L{U%=nre~cNK4z&4wSJ-`r5X~CuaBry@S)`D$W#Nu+sI20=u-39ME-~%npOhyNCxCug%YnO#~@QkV>&@H-pccp^C?!PI4Yg
<2+c5zJnps1{ic)3rZU2nZmM_I213_S&5nG^`3p7{2{iCwqx*&A*|yw_Mi3@`=;#*#Ux4tZ4Y~`t%D6M?DO_1*8E-j4*7jMiWQ$=pR+I9$@VpPyl=<jMg8!|0dR^55zwASp~iARV$56S2Ga&l-)Bb2
2=fMby<4WSE1H{SCe}V@E;H@S!{(5=z%;Y-O;htthyVdLw<RZsskjuxx&)A-47K`FnVla*&Qf4NB~a=-u<RFX3Gx#8klsZ2lm?l~fg2?lW3%B<ee;7cHqLZ0<<X&!8Dkch-DaLiF}Io*%oelM95j2)
VzbWNFKy&qx!TN@Wnjz%*%U^vhIWTHGB3QD6wQ*F8Lvv^tEs*6yr-CK_?Ht6O|~ABt=D9GXYVyRD6>;%=a?OD&&1-qc%Ip7a_M&}-sIFTH^!S>mi*EaAI1`q;Pw#Ys`!W3yl3T1&N*w6r_|s2Wl|hL
+CI=U4zzww=GbQ=<@0r9msgG)^xJ$D?xKlWQg`|v{Z#*rucOtql-bCwXBGFGw!R8?j|zUdAK=f2U!ttkdpIN2mgT;%bdfT8#Mjjexid~CGK`gx@`AjM|2-o`w1M{LrZ7mJ(fLx*tT9*G7tBXe$qbec
I14l(I@Kk%1^%2Ui)Ej@CHE7Z<GFWnYxVVY8WAE*U*Wd5Ra^Rsz5}sgh2E)SK!bkVKk5=4lh_%F#MLQ&mw$=#)*7P80`TQQBH&B%9=q=ynaFbrX{x*_6XZ1+FJt5lPEl|198a1+niy*Ts=O?(@E%Y7
CCdMT;%!<3x_9CBsPvZyrLR0C1F`fm86`uZdx9}f(=tSc(~>!Eprq3Nq>O-Wl=LG#!ssFLIBk#f9!%|FZcz_Ocln3(;C+YO#<{L7@%>u4POb@48%j5E3cQyS;3Jf;Cbfa83-PrD^&6z4+zE$X;h2`x
JHe+rbK8v6gcDd}X~Y?<HM~-Y@SWslqVJWY2J|(ATN6fIjm(zP9@)*LDJ|DYJGoW5hFls$bshcfvuantB}F<w7u1>~@fNrS92?Pc4O+FK+?a9;_}$33fJ1Y5w5FaCp0%zH`%<uMA}cb98NMl|h;1SH
B9nEN4AdU}Wo{r}>kdB%uN$lVI9;pm#VZbQPVU1gdq3y+SXrYn(oY}O;W|to(^2{?d7{3J-!3PX?AJGS9G>E}2<N8&7b}9OaqPtxi8#mMwnPJ*EG1D+^(FD6{L&eH?`8%E%K%caB4b$nacFrHJ13QO
>MT8(ofP>eJ<szT%}Ni(r(S1W`>+-rv3WF}(VbQ9C*5dCVJ<ts^=Z7OFVs0vs~Y=YJTYu7`)HC@*6GkE$poDe-YL4_o7ZuIs>r_DgJqp$r)-sBHpPzC>gfFQ8CYw66$5hP?FHszEKDY%9N`8Nd@nhn
hWSZ6gQ~MBz;l=WyAkApOvy1DBByk?T^nU_SKZ`$vyzrlhsc)_tLAsbku$CN^JB?hDVj(&%l}i+q(T@?DrH5J#;2pnv>ef7n$I3hCi@!yp?H$<2jj_Sf5(&m;&{^g?|70GPmEND%g@qOe}7ELyanWp
DQCu$?8vuRgPZ>m@F4h}5+(Aavl0h*9s*PLoKAbSs+=$Pfp1%w%Ou7}RYG~e7x+jnd==@)UGS0|(a_|I1-WrOH?rrA-8th;ZmxO73CVLN&2J)bPHwrA<kCy>&@?X@k*qIhnJbcrx8@xye=Ab_TBOQ-
n~@xLB!u4&jRgNaY}4TTvDe^x-6nR|QM_U`xBpVyrjsQ2$0&lfQFdE=sC5I0Wv9=eTtF7$6LmoP>)8ocNKX@dgMA2$C_tRprBijKzRK=hO>B8VzSJe=9`@*T-L9j-@mTidF+3~@ybrVqqUT24rKdc(
vYZRPR71`Q4dk{0aq6N`ER=EKH_7_pH$@|d!ulRYCW=G<Rd~E=0Xd1^2meKF!B-VD89~gM1#;8}(`ri%u<mlHhxQk;3#(#pa`^SqX(3AGXs;!O!gJY0av79Or3h$KiCR6VN`g66@$)(QiGDytTc9(;
{2BHw;vMAqx|A9Cnmx9fv_QWAzn1DUV%;}7CrtD7Q`#5t4r(9jY({+u+6_b3f9caYNK^GeQg`j4_v!uQM>%&tt|RqjeO=$tp7eAFM^p6)=J_G*tAq6!=6t+P08e{|J<sZkAZ7=>ncP8d2~&GweOG-z
@7DhCYfpQ7y-{z2rW?<@^>$?4#rXT_=|=57I1khzdTSPkyR?@+qMe|<O}juh0FAq9XY#$YKgL{lgtjvy?|@rRXu9Y>;MNC?`cvuxT`%k!fQ5H5>OORNkdXsf>BIQn&v;!O`B{I^P5PByDwpE15mr0E
c_RVF2OfEtnLHW(r<wO2QO&vYRaMVKPu1Kgaf&AB>yN%qk=|up=i;|da2H>M2d~2FDfrWq%=nAgHB{H4PrB~Y_4+<*x>Pr^2G21U0f+DPb5?6PtNRM?Af}BaCai<Yhpc^0RCxgpU(IT+(x+v*bk}<F
DpDq}H_J&XoZe=A7i(qqMN#>lw!K<h(!&2TJZJc2YVyQHlLu~``K!i`+zAq#LZ#rFT3q;#LU!~%h3)@t1j*!IKo06J|9iO8ItTxbR|-o(6p7D;vyvzBnmi-I|38+<?~WyZjcD?F<H?^JP1gKsG*QhS
O^V2(KP8@+KNL^W*@q|pjwk=6@gzQvc;f!Fcp`tXcw$1dUZxTG<1r<BJju@K{{VJSjmr
""",
        },
        "f": """
c-pmE34B)7l|T2s@B8v4AsY!xM0N<EY)Vm~qSH>*D%Pb+E0(%XU23%=?usp<R-jrP*Vek%rHb2#*6Q>(RuLT)1cD$tK?n)iL$)vP-qZg%?<JxwBAqGx@|}0@yUV#}Kj*$AnfQOm0a-vxt(>jD%sGG^
fZ6EpV9!|;XgiCT+whwtqE2m7{N9iUlvS8zwPw8aSf`B>RD?Zt;$5^#5k@rP*H9f7PzwtV4o^EU(qfg6OR1Vu7+H#u0o7y2QtFN8q+%<-otTxxSivEQRXZ`><2eC*LhK&^I(9LB(K(_y^cAoT>y>oV
MfPH>YvPr=dfU*-RjLWz3CiFpf!;LQ?RqZx|1iDJ-vrj%%sGzv5o_o?cRwZVIqvtEdjZxkN<qQ%4|FbPxI<6!m}Nf8B{8N&DfXb9;d1FAd$Ehwb&82lA;P1xyX}+~t$NlL?xDRcpg;ou=h(~L0<3(E
%LW~rFfWT5F|!BGy$kr~0=D4%#o)llSm$8Oejl7Ty!%{fdI#es$8CdE-o;K603&`ge*}7uCy|hhj`@(=c?#Bj8**?cdY6Kh-yq?WQF;3!6zTCS*a=MP9?eSkY(Pr_JuvL?CH}~p==|-<2MdaX*#A==
g%dCzrX!c|QS=NyWY2adVC-rhOA+-Gitj@HA<h*^@rOJdeU?&sYT@=e{0^rA9UoyRQkmgM9xZKCEb=Iy{u?_VLz}rAqkaWWUjhCv2Q>^m&8MjRrm*{VoWjxwv{!N-4FTN5{b&mhqD|;8#5$WGg+w)&
H(0rqM6ct=vClb}FA~=defbNtYZAsS!K}jo-^2KE;N<7>x;xCG75E*GaUY{^42k^h!pyWvw56?(zYuf@fJp}r1$4mN(kPr~45aEpoM2$AR~<NCTB$Ge{vr(a&~H^zt;%MCMAEN=w#~<yKjNF!YFvSF
x6?q|#%H)+)75+#9cXJI)R*J@w_&_k2G2tGe2njJ1KQxMN{;YJ`U}u%;t|lbwQiL4T!Ht+Hc1sOTTfYyF#`b&WGPfGWK$tVH@N6rh63ff*pI&GuW)I~2HfQ$yJBKl6CEtV{yWj1!26DW@ID{f)`b2X
`zbVcl>N*#vscN<1MUpm`dd)ltwrCVw35eR-w+%PV)-qx4VagYF|{~Fp%n^Mx%c@b`(NmviuOx@-?Q~@F;<uYEn_~C#GV*R*};Az+D<K7q$@tQS2otU=%kTl%wS|>Aw8E-4t-#lTf@H8WViBUU+-Zj
%m6Cq$)*pl<tNQJKN_v&7<D1P?<+BDKdf4b)k<-?R;-<-ooMw?DU0@P1{ZSx1)uFoDdyh#-q2^-4yXj}T3}cVSO;3<05<p{W2n~mGNO0wuv}{}dL;eP2-oxJ+g>Qj{HW=T)jN5L7Ykkkjk5Hh5edG;
Te{br;_JNUV)Kl-*c-abT!dC5R(Qiy1J4wEk=XhyItxr{z*8Q24E3aS9IaQ3zrMl)NYO})f83mhbssQ9=VQJ5%ulf17T?qK{R;oFH`oYRM1mLO2YWTEU11hI6<W3c<^r|?=BOtY36A)fqk151R(;qz
{O9Mb28YW4*FsVc09*$N7y-Cm<;Tzlz~O)!0fzx@QW%|%;LpX%5j9}7y+Z@Z?tt|sdIR&10el^+9j6}WRg9Rr8@(eB82Mwf2R~!tNJXLt2bjh>62U}t4Y^RG6Xu?P^;k(T*roIq{s=!LZn4^53GNmv
WN3h)Dy-Nq_AIGAz^uKzPwBpL@_!6_{axI)r*n3}X0?p8o4>cQzn4=HwJP^Xy+B&yJ&8N$Yr=gWUkz%PqAhk~f56WG2Lf&Z90IserH3F@%p=r7G~+KvJ%@??l~MoP5nJ5O_@pj=|HU{d(y!g^-k0@G
<RBIMmq^Y%NBZVLIq|?DN46<|MKDS^(Ss({OQRB9pjN`_`%0|ZE0&9XI*uV%o||->tY^LgnmA(hkW1l+$fwyOv}z}0ec2@sR<tShkb8prDnI)=UgDwt;NMnIVL!m_I7P&7OML-%0QLc_0_=_Pn=yWf
LXQ|IP&pWcl`2#&Br@?l08r$lzvd-fa<_Y4V!s0J%XpEcYW(%ad1@50<}Q1NpJLu9tpBN6!2niKpjE3_2Do13*{W3>)*W9HEd_nX0WJp}#saPY90Rx#a5P{!;DIVV;^zc<@Ne(@-S_i0s@!>Q{z|#*
f|ZB|dc*G>4gd33tTPUFxD@Rp@b+!B%TrV@I@FF1hIUB4SVH}jQvF~-x1nbkG+6vkU+kU%-lHJV60;nHc^%Nep|IntHKysnzA4&YwfjE$DgVhk{;qk$NAb<^cq*ZTvHw!P1O2f5u<0$JUoLdFl3qc4
aFmHMN3j;4$7!$mcK)8}j6F2%ChI*p@{O&U%X%(}+q)>rbc*A4OPmS)-`X9V!&RV0Dc33As&KMW^SM4buJnT`RIeo(*a^Jz@je@IO40<~ajVn!5<fO!#QsL|-=xOJ+t4mEkrjkp^?gj?Zh2dSdb6&!
NPjW6iRA=-y>&#CA=YuB<~w!j9lNMS)HN@P!9jcYQ4hYhXntzDVU#zCJ+F=J<a#{!A+cH!oj0mw@H*P4Jf>j#8&qqI#yet@C2ou?{6^p*{xVn3FZMZ?I$|FkjTc)T`EUo=hP85mWr=!+%iw)x0sp6Y
70<yAli`(~NBbs3cz2;)ihWj~eJuR$609&5JC~#V1IXiR!0!8y+9%My8+PCZv=>0CXJP*=dI2NOqJEI#I>qD#K7xykNL3}qPr^Fy0$zgl9e}d|Z`W~a5J`>zXFmZP1y~MPW-P4*TtO$(2EUx91OJ)O
j-S&?KN{Q@ot2$0rWw$iKhkjgZd0$+!gXMIf78gL(N`18Rh^e8qYqYngsTz3UT!M=pXn@6qynuXDukRY@K+eC{w(q@J!2j>h)$>#j^cJ{H><V&yxjn9im#L^OoQg~8N^0j<C+@PHK%eU(o&~U*DmlQ
r9BmxKPdLgvSI~`H!O_(cc7kPkYeOmtX&JvGR#!*9pJ=u;BF)L!P^~ZWouq8{>Jkypw7uO6tgy}e~I+P!vC1q56LNup^*}Cma5&1;v&}QkhP8!MHi7A$w_{Ptn6Ckem5e=yFnrI9Kc%vuT$89c0e~F
x4ag)=sXvq-(p;vuCX0_kr%5T!tNxHoj5(Q>~fTkbSVe>=P9;P{PqVEy_YIS7JAz>TanBy>X$PmN$NfFM(RhI?(9zB2YkDqLSxK)pHc1ge78x^Mg9T&O6H%BHABpt?w^HJor+NlAp_I=b0(@Yoq#7x
r{L|WkdtT4*}j$UH^`4M1`=*$WXK=!M658=OrUGD?r|sf|EW*IdfiEvLgyB!UWzPT#P<M)OZjd(-51b3puovKi=HwcKx_KJ#;n(qoeS9(-keFdV6|)L_vpD*t>BGu{C6{k{Q~*)TsPZxYTGDZk~CX;
y5hyTu9I)IbKH$~7C17`-t5YN$$DtgI_xlvj;0~j@mBW%PqQ1{QvRX+vpdFaL<9l~x*etfUax|$1i$8iW959LP13op7400Qagu(IUC+hZ7tkG`qi{}oBp?6K-OsaWCO=`bsoJ&iK;YHn92WuaHpoRD
U<jB7w0?%vi|mK)8}>B!u)Q64rnMS3Ml-JAhz|_n0-{woTNE!FI*68NrE3}g(mv}_h#&5P=QQ*lPe<I;j(DSvD=}_=$WOIO`Gx4&WG4Ds_-MO@`}z{RueAe7Dz>k?6YXlmWE=3;;7Wj19kA^KSOfYT
O2s(W3-0@9zXYtO0X`3S8sM|;+ni<gr&bTTz=G}a=fK*(i1DpB@c>)Tc|Kt)Tq!N$<L$$)H%;Sr?O;ezk;_rdhZft>u9hV_`50Ur!&B*cd$9WtynP5Vbv`}79row$Sek0{+*5QMOT?H9P0pnqnxFRs
9{t=dn|2NMY4;t;2_ez>JkXSze3u^tu_rQ`0j5+wa#Su`L7CiGUcMZEM^)wytv_~X{t>-TY1SFl&!s-t3JsKuN^;!<VjrnkNX1O{D~PktMrdGD><y*P5Y@aTYmoe}NHd3n)w5-EUQ#WdS8v{?)w8bb
=5x=VRJ@|hw=K@ozfK;SAhF6)&+DQ~SA5hJe|%1_mN@SUVjT_@t0))AiN`&Ln7^7A^Ca+m26XWWz;<`O+Vcmn?l~OQ+eKp@qSHBwa60*UdloeG3HxK`l=n|Vzs`US?G>-fam~oac*uFX+MRLzFIU@A
-A+KxZ@1S%Dm!q(`M}`@C)MzLo!1O{7vXHX*lB)O1N$g3!$(+Wf>s<7G@hb!3C9*=+(fOou+rp1Na^7*zb$rN2I@>y+niE<{1uvc2wLyq?L@5d0r>c>J=A^VByAkkn>)3dEgoH}XyQBb)Ei}gfe#UX
TsJ+$*Sa`wO+aVGi$(R|$tqt@@#FRkcLG*efjlM3bH%>|h<r}fn-h`navrM^T@XicvWjHj6SW>1@m=<mjG9^O>UQOQKD~=wzk~hW1Xae+1-9Dl<lFei^cZXpYfUqQ@mX30$|k9DH)EXSAKQ=}NOj!<
N)A#3*vwM@mb@VgICMf&60rJ)&HzQyah$LOTK4a1-8|0N&dV|Wn|sJdh0Y&qW!%7WhCE&?{XIzH62V72zzUpTEKaroSPr6gtp*GSeR5#u=kZlI_hufd_93lxu#h92+#RO&&>z(wLaZ#eRiWCCS)k#Q
n%`c_w*tq@Fz!XW$<5>^?U`;K^|mXW#JE>t#$8JP1Z1^9D+uE;4tXVfRGadtSt|>T>Jvv<kt=yW*tT&kMhv!9Zi`lp((%nzN^J--YTF1+E7mG=R5x>~&4cU?*N%D3+zO2;ur02ujw$g$K)q}|`upO2
Ct!}veCd5p+l2liBpLygJIP2Jln+Fsp@o~BXv`qQLvO;~kA_#9L}D`&)Fr>AI71`mi50KM=w9|kcPRDM`u8j7KN0;eJE?e!o@%y<r?>bBWRP1-n~UzjBoB)8g<{Pi>bje3SBpg&Nu>a#Mw|rSKY_oR
;9vJGb^s+^Z^T=*KIDmJI91VNKU(Eyg&FH7oBQxQ9?C0~js38uc-Atdufth#v|`vJ-nS7?fyQ!CHK>|<X{E4FTqoIqCqp}dUoVZgiAvPMHDmq#jGUxJqd2Q|S7ab2OMS;lzEEod&zpSpP2cdsWs!*c
O^VL*@+&oNsl#ta#P$~Gc8TW94H{1_G!h~1!hVveXZUBn1;2%Aza+z}<!C+9o=U({&B#{(r}MGy@1*+g#R4`WKP@x4d-NZBgN<?3ORRDMR@tR?Px405Q>&IRH<nttmu`<OVtZWeYu74npc!>q`}YR_
xq0hAyHSvr)sWIMz_s9hRHu~qkzh$IvJ8R+wsBl$X|UR>`nZxU`B2X|Pb%6AlyPssY8(OhI_4h@_$pRB7Qf8Lk?p2;SN<RQ<MbZy7rO3#Iy9FGG)j>=kko~RuJy_XX*>0fk)0&vM^rx+><QA5iR-r}
uImNVXRr6`d%u6L@4g@SM=(i$AGhuOJ|(K0?b5owQHc^i->N4wdcxdT5_03ZYx--#?0;f>rPep(zDw+eLELJozuuF;Ch9$kNRU(#<;J;1>$#qz{L6D!RXB>?JV#bL%9X{EeK}6*`WmCl?tNMBqVFV3
>|X+{YNxf1DE9*val70?iCj4SE+C>3DHZbpr5+ja$H({8;cjyAudZ8$dV80rne5lATkfm;?7O^e)eKASH$xtv{PtS^-=R08V)f<bqw5C5Xy!Hqvp1`yV1-gk5xE!$SOGWyaBD0l`*JUk-pBFcd!ovk
c#IO9USKcKcTZ6Kk%8Cs{3+HSiFH1WziSZ7DB1NowUCl!i-k0_R5MjW%R!$B8jpG&uYT3D#AoGz@@2-V82&5oO}g&I%s$+kR3jb`pL_&%c?0`Y`r~LB-b}%W#dHL)ew(Ipm10u_yC(VKAdTlo;8*I}
{q#!?!J;6pYafI-K%^iaQjv!ImuR#)3cfe0i<i(nbYX1gU-Qv-3euX2Xl1G2$;TLv{!*HNb}k|)2Ruum8_)0wrj!5dk2g_#mh8Td4*6xDrf->KT$4@2a$bVpI;^ovs!!ZT#c0=19=G76J>qsP^*|f;
=>MTz!+p3FRLI9)Pdq_i5W_^3Z^0_bo4C{@H1~}xRTJ>e!g)Ip`?Po8_j-Mwplx`YZ&I3_NFKZn?S3ZEEX`;H)xcF=>ZwuQ7S$(<;yg|w>}=qd0*9)BUk}rYb$i4#YT)Rb1VhEKU9jErGI3U1rT3}P
y`k9+c2y2#w_??L=3&?^S7k6??>mRU7m1CR47Ck>&jWSj25LQz&}=swS|>M7)!Y|$xentcqI4KvfblI@w^47do3$-kP^&kV4J>k1i1|%gC9l!wa{+(Gzrowtd>~Cn`}>Gsm!N$K_L!}e?rN4=$|O+d
HMB<qgOz9>i`AY2WoJNgUxpmrgw=imnOy+Mo`q~OpH7bNPtsILb^fntOP*B<jCSB@GS*oPcp2Kif$g5Da4pz9(h#iyJOJ<$z|oN14S;24A;yg3p@@3#Kz?>RiPSnS_e0Fxx~uTw2k-~)aW!b#kDI6h
Qq<GrP;c~>N7WQB94azZfPKvZM6bQgndpCnkLEt6#ft|U3ca51XF*=-)c)0L#83yyM&BW9QwzQo5qs3G;Qo4NIVf&#(#mxW=pWsu)M%A;JN$s?afxzT_|X$jE%<FmJHzswN(JT*==RGYXxoTcO&Y0K
^#Vq{LUeas$Mrr*xu%3}!N|)f`X;3y{vM=BznR>j_b(gy1yJZZ&0dFee;*M^s@%KP==VsywN<E9%vQCVPQUX=sRs@;kB$D->6b8b-Hlpp&G1~nUm}MTcs;VY8vv!+eZ6&Pr_r_;ZRt8>dp98`yxwNf
&2A$}b*2fC{C%MHMgA_6r55>kAL&(|R@9m}Up2<iEAe}ZzaEuJLMo0CSieMb`W2+nFU&F;Aw>1B2(H9wR{FP9vpmiqT)EdsKHi~U{{>oQOVE#yBR!{8=mb4$e0RO;G|0?C<28Sr<|UH3*R=Bm{u$WM
lfBrVE6fC(NUAj-@$G(qSwNTK9RDfxZtQ&z<Z2fD-JP+$_!($?XB>z9)Hm{@ct72D@HIxhHrmG9_)M*L)Iqi%MHbeM{7`D%*Fej}(%lkQ@2+!l+i*STJ=+QvH#n(+&vA2+`AhBlW*d3KtDSuPd4*em
(K99E$IioIX_K4ji%IhFfSyJke=rTl(?%XjuexJw1^4#Zw$A;C=R-b!$mb$ohySyugV&GRX)dWX524GW*!f&1-wR$&_wvJNo#`I4XS<8&5WC3@0Y;~}`>DhxX`}0*U)<HWEXvg{@6wb4Y;oC?wx>cs
uc9&b$L={h$Bom9zzW!sGTn!H6;3o-?{V7s0O;5<770khhccgP*Sd0G@DAFCk$h2*k9Z>u{YW6*mWU;x8TeeB_aigVKfp&)wHZVS7uwC7>-q=GFS_GwE$ATi?J7uaFTh3ac&&TC4ZfX(_Os|e1@LLW
9{_F(OJP~I!b36_gO@pgRkqaq7S?EneaW3*f8{#)M0<$Or+S|-1zfMPeT>S(v;1>N=*w(^Lbn0>vf3RjHAtJF_kqX1*(UDcU$bF&0=>x@d#uZ+CvD)a#?0wfzW<xYk7KPFd?j57t6N0tsh?_kHt&Q+
=khytf}2K1(of(^^B~<Vz90JQZNdrvJM95}liw6p!U~)etPT-(1P{7SKadUz-mw*#z-H5U?2?=6<4Q>0uY!Dx2+q!|<wxusS{HsBTo@UgXm7}T$iK0pg70P)C0FpgOj6_Eo099pf?!S9;)Y93oLC+n
Yu<9hgOjo56uR8b2Rwn-L4yY*$NJ5kO(c=l$RPApt_IeokNw0onMt%5*dGUshXzet9R^e!><BCEflf|9lmsldx6pGu7Ek-p!X$?yU6sAVmD!QO0Jjjm<9Vdil_2rsXjOPPo*SqTS{Z#OkWV|P%&oHP
!)10RMz67nV0dP&UCk%C&Df`jHzX%y7IB}T%&keDk}>pxT^C*j`|_vcGCtg$2)Uil=g=7XwY}A?<d^Idv^kv4rNOV=Y`csXxm+3sE%5FX`zFRtwe|cS;3Qic4!7_6$#z3nMU%{jG?CVaRY_6tTsqjc
5opJhJlrjH<IJD@a4re*s4u+62G=iuwz;=>F|cm7-=t3v+@*tTjW4UYJuFHL<7J@@nr&S;ILNrAerm9RGvN$c$R~o%N6=M})GKK|-v<4<8s~YJ{sMdOTe~_eqHJ@U+}`2&e`yjA3!ZR?xU!&<+x&}e
WKa!HUKBKS*hIc<>Nqd?Dk80Qoex2Se#Nh1?KR;Qc5T?2%!W-LqV<-_&Vh-w;Q_YDEbHu>>flA;5K09@sK{*&vuSuBS?ap5Z%_mrMj-md8pt9}0{owFOi)5EB45}Twqaau*co(kc6d_q2{()mwdL+G
XyJpI9N6>r<S!s4b8S{;Sa1}Hc8sFa;cH&us_^DuW|*Se0*Tx%<Sh83vec!pIv0og2fu|59*ez>=gM#yMjQ-^9z?Ig{trW>^j$;|N!!s;7$EZv3lhGwIH;rJ&7#cEpce8|%pXA07i9_($lOhjOetVv
=W)sRT}@~c19?k0HCaOU`DC~a8nQiHLeuSzj=upgbFUN
""",
        "arm": """
c-qroU|`^9*B57G009WeAkX9<%E~Y#022cfBO`;fu_<}lMS%uXW+h^g2^VB$U}Rz!Wncz#xy=#}t<vV;$T;{P2xk8e`@j6o|1ZxTJ|WlP|A!}_Mx2swD_(gv22Xspwy))70?{lST<l1~8hA1Y6HF27
Xf|PH9L*=gBcBk;DA1gOlurQAh-<+
""",
    },
    "male": {
        "start": {
            "lm": {
                "sh": [0.2208, -0.0115, 1.3536],
                "el": [0.3038, -0.0083, 1.1197],
                "hp": [0.1208, 0.0238, 0.9078],
                "kn": [0.1199, -0.0207, 0.4875],
                "ne": [0.0, -0.0032, 1.4641],
                "wr": [0.353, -0.1692, 0.9111],
                "an": [0.1318, -0.0032, 0.0697],
                "chest": 1.2511,
                "waist": 1.0415,
                "hip": 0.8988,
            },
            "v": """
c-rk*2Xs|cy8ib$=O!V91PC>hgkGc?5_<1dq=QP87F3WbO{x$<Kn8~<%|Z*E&^rRsJ48AXiXjj}Amt|aoc+Bo%&g~g)~K^)=FNKREy*JHo_o*P?f=>j>k)_V;VmV^l55xnH?qie1WAZAkUTO9?~6;y
OHOGgwsvDBd}Nu#;vDW^5)PrX6ca;yrK)7$f|FZJnITV6P!8ZUl2Ke5%2X7VCwNOlzC&+wB?2S?F6o9#NI)YgE;snwC0>$6>dH<ulY@9$_M<F1$Ua$&mAbXGQtL1V4mRQ{mLf^|$ZW|g&$-6!$S3Ey
hQp{LuW_~Y`1A@ClH({LG1!i9`AE`Hnlm(!x8<;|&e!HR3>$-_Hx>XWATQu0Un2=EjDiyD)ROs#GEQO-Vx1C34UEKFDojkYlwznZleqdAr0AMBWlWT*Qce5gsNBUDDnR@sn-s=P`0})x;}&vAP3bG+
&{!$`oS&w`pR2afM7E)#cuQIN2}LEhG?t1ID9f>1%1Ih4u|^7uk6cDJmF_^lt1d_(XSIAG#Z^hq3K=Rb<eAmX87n1>AM9xo<W!bUh(%}dI7Re))j$%ok9wjDdN<UzevJFZ2|4DeqBr82nr_~4r^01!
F_aPGJ}qZtm|kEdNP7BZ9A<S^pc|%1cD07J)e<Xf)KjBG#(e#;XSh1!EJuRZGS3g@98Xu*6umd&k=a|Fbv78s)Fam}&qugwb-;3ap}OMaQPcD#Ra75Tr}Q4#tjp@h+GRxXwD%xEs>m%p8hzC%Rv`r+
%E#ibinDf#)trW2l8F1R`FM$QI-Bk-_w*FhGLta^<8fOr!Yb^*2Ppy4MV5-C#;Zbd3_oJ9+{O*;CerpJM56Gn48>14fp>`Eygca|M92%)uDZM~K~hLEbYs4&N$h$PaRnq?8p-?GhZT8>G~6Wv?!sgZ
D#<yNlG8XSIV6cZNkA&n(M<v*nO7INqYTdHFDLPUXjjDAMWV?fTSBCW<P)u9$fp{-`yr}w^wRPOuk&wqd4`&DAGzcuNAx28?{U5)uJJMF_u`rSi1Olw<{4#`$3#;ea>ydn{G=n#CW-I;IF7-Q{p10H
IaYDLW|7P_q;rh)SI^p<-Ji(w;S8OKs|<dc!Y7nm;w&$?dLi~iLb(nPe@yPvpXf_KP5~L0jo;4TJ*gbW;S-rvQXIu1TTPA`NUr;HRUXdZL-bmFr#PNBuX-5g@g@1%#doezUY|7XrDc`Z^ia8O#90;W
EB0_BtJPIO4^{Eh0vAr|Pw=^3jUTN%>9y6HI#QKTb)}!~i)a;$+SsCYIJsmIs>yU#az08*SMvhTVxySO54cAb`KfRz=OiH1FywuS(09qrMD1&|bbKVpbn9z6Dy=EkR#;j~Te5TtRV-PSVJt^IuD_NY
IL;GGB|8gBW!0Cv4V2y3r+4sldrAd-g`@nwzBE+dVJ0Tam&9T*na%tCcm@x-_qjZy9)2B&oYjb?3YuJ1p7d&ZJ5D<vsf$K0x#&^mXkFL&MD<V~%38aVdC%UZ#~G*O8|qbF{h1M99K>T~sELx{!mHDS
R;rI@iS-jIQKx|i(gC%pm91rvypHSq?7A}(GmY`+M@<eyM`EA=E7?Ttkk|DD*?<`A^<2bo*B#Yf_o9XfijpsN<*?jR5A{O#Eb(|dtTVsBU*?>GJZb~>zWPjvv><Vaj=%g#cf1WhyR1>xSz&b`%D=!W
&Ulk&Q(Bt6!a*rM@goi(9-qoQ;_5P<QN00|@{zZQ>)vGQ>rzxEP_eJ!Hc^?1lRUdh#uMUfBzf@w4J3@`dJFq8j((F{R&p(MB;8IzAWwRgRA6=Xkr^fV+e0L$QP-QxF4m_L+R%4mWIY<8pS-1_u}ycB
X{<&&x<nrdAS#EFY1z5TmJ)}`Tti(sLwAYi-g~mz)#WD2N=rF~NS^LB&aemHqOLm5*PZk!Oa6>yGLT$&Nc?A@I~8Gv^8kg7qll1BPF4C$VdJLrJ>77nJ`IQ3cAKs=fgCR@S=BKKcP3&S@lw@zA+=CM
#yUy-E}3|ar4y&}#CFmf6LE|jnksuWRCa#qE13#m$sV+li{y9=^2;4OVVy2gn|eu8T%iWkkS=rtHx(p9lv<)I(FMBVJ>1eate%)n)Shxafu+Xa5jh$~J&c0OxT^-~{RmWUom)L{?^l+}OXsPEn${WB
PD<<1c2RF%@z`%Ta0cmkT=fY<70gltJ%M;+hh(WBby0_>w@Sv~x$eU18Yqk|I+t_P6`>|upXn;Ze_(oVtBn1jwK`+GYU~QKm+4TWy;D;MWi+!Q<u%WG>17Vk<&1beMpe*vRDB($nxd_WQF)ce>BJLn
!unl6aW!4O)Zwf|R@P!1Ug%q_9$3#Y^wJzsC?kS?{JMInmLXV;m!r0y%#<loO!X%Mo6DbklduMTVCyORKD9VR=90@Lr75x2km}n>mSDEzmulqY0iJmbow+WxF^L*+4v%mjUTQDj9V2?viMoe4g?*T(
+^k40s$&tdpa?lrUM^7auOm$ABayn5kEr#f2Cbro`|+wGcjU$SUeF&367L}1DiTpP8S^8ZC=P}yOHO^yy9>}~@)N5;bfqBXpPcl*LR8>v95I6&2<ChNl9@8H@Om<x=`wZM;2EVLFVPfF7TM%lGS=~I
0{A|e<7keYOs%@dv2O7-4Vi23<`~|up0zmp3nI_W8KQ_QFMgVpPXHA-i$7N{^b3)*T!)K44)^(j=nJIBDRS;5kvWq0_;MVRPh?gJ9K|MM9gdkmw!h%2T$~{@d)j;lj+f4>ub6K7lCf)28lb8Z?3044
YBowa`8=1*a^`1Fif0XG>pau~k5pA-Wr*r3A)a`zBYKniNZ-_lu~>a6t@S-QB5&vx##8i{6Bx}ZMlg4-wkz=*+QBi(NH7_ctWV*J5h!OJjd_@_ijbK(RI0Pxa1-G^s<i6lvzx4orM7P-L&sCY{LouI
;i%PBceG%>u(;2QOatfjm)vOrno1+pf+xEIm!yZ(;`ax!U)PZl@-g}{%iYFM-k;3<7vR1J^L)N~xt^%$N{@QL^SOw4uM?`Jgc*^#A~RS;3-)w%*chw7(sR(+jIx8xW@@Sv&aBf?9;@L_l2c#uYON>2
D?`y=HI`d_Jn=kF#l0V)Mn<ELl;U+MV}y)wrpRLIaDuF3)gQ8UFKyri*L+S*LVISX##Tl7EaN<uQ$^iWCsB9Elf$UXp8?*(5adn-{@XhY`Q;xEcf~wlB&ZlCT(7X=GV+SQu~^_V!~j{KqNTHLtG3X!
-XXf)GdiIYT2rHD%5mL*xIIWM&dQT8C0HsG!MDf?st|GVp7oed++enjMVMNMujti*%+Ob{gl=$`bqcbx5yc@?qS9nVri*#VgTp-S%FI+xn5okFH#5=q=g2X{@;EZ;BIhu;mqJVkLuDk#YC<=4lTE2a
cs8yk7kL^-)E*`Su8>oH5-pqP7%O<X8)XZzahk4Nm9@Q(3u>MoD@~{{TUlLOVs!+w^+;LlxTJ;A4d-PBQ%yeEW|Ve%%VbGYn{kBwNFKEm#hApO=)p2j&2T1DUnZy%Sf^6-HM_1_tcn{WJ-O5b<x!Sh
Pqk3(Raw=JUBhF$zr57h`25${fFjtXM&YvRh^+MUb=a@M_-UeCl{CGay-k0vXbvW;HZsgv<ir?5r~v^^A?qXg-uBafa!#wgb`b8!x6TlHSaoBd#OrI4Giz(f@TAK^RnCq!_t^2)Q~7|3HZi3q)5c~d
-Hy!bkw$%S%upjhIy-wzTkd#HSXE`FyOYi>H)OQ*V7D1!C1#vgbM$pDZ&gM<(53aR)Gvs`{St0IwWnG+?GL@Ds-0<1j0$LEP4N7nN0G_Y5LJtb_X7D;PWj3t)^;9U@lza<fqIsFj&RjLt&`ex+;S=>
J@9?{#sS%<v&bOhxLnq2nK{?UO*&pyXFLw-5~>dS&B0O$i>x+8-6@=BPc%#K#clU<-JP9@50xyA86zL-eS`Y3pIyc-=8GNpSR&~N&&lD3#MX0acNcY;z43i^6VLcWW_R+8J=JZ5l7VqVu#ZgCFNx!z
S6!^8s%Q2QS)~k7T2g9I$&1i?Dlw@RWuID$eM%W-^ioVO&`sH0R3sNdxT7<;#vFH=+3Ome=nNgA2$6Y+YrI0F#}K!-h|d$ms>M%QN_NgzoIcY7U3hOv>Si&fjauxK`tiCF--obsTF1mygjXR<V4u?a
{CJi4s>cXpW$UmXYRb{tkR7+#cNe1aSEE1GU<cWl9Bjs9+DoSCQq=proHqye<;~B!Gf#(cmZI#Uk5gGP-(~0TL0oT7aw-qKqkt^uo@&ukGCP*M(w~~-lFV+y;c3+;x5GJBrUQAAXGz?j`O2q+mAD|M
srMJ?@k?ZqE5_sPy~e(6`Wbt*qxL&33~!mMpQ-4KnQE1@MB2zi8ICmF-e~I?iw61$Rv6`-!9Lxn1Hs&lNH+TS$9gfb`=0#ZFpF9<<(@s<nWP^uHH32SGi5GEN%1;huV+7A)_BdcRl1=PyV<2Wn;e&T
CsZ0Ui;SgCbYSY3EuXNzImFSss&l%JjAc69r`}~kzvC=mZaPd(Xc>ZIb}M@45GK~yGF&<^OR;NW#d>qqd-?hylgtpkleK#j@k+hQ47qvAx2RxYRx~c^9;$;?6<<4-)Ejnha$&tu93K6VO1JyyIEmAt
>W=m^;?Y|VGsa<)JrOm%Dx@!EH%^=wq3DdzEVpngC5|XM%c{o_u@8}%XacCc-saotO>-laIuDwVL94J8{wmdYPx{)!j3xRf=WV@^io2VR+R7+vtwjivVhAdtFOiZ+1uTi1(uMjy21~rhGIL}%eAt22
ORuj+80$?>>LPvKEaO{9U3BNSi()Igy<{e`%4ADk@ii>@eg9};%*9yeUv-dD_V4>gW>^2uI!Ge^lm77xbN}ifhwZ%b@Ar_yzv3WQJ$EFRjz-O2xQ9pP|AX%F6B?)r_RkK|K$`zAdB_*!*Yv;fkUG@&
|LGxzwCfiha+@CUTORV6-uH)x{GalWs{HP^JtSEDeFvE!fB46*`NxU$Rz@+2a5-+BB_TP}IgG#hM!w&0jeX`7^uyme#|HYwU_7*9@UwR;MW%B+R!j8(U5kkCkGI%A-Nz`St#g&<o!hK#Ry1b02eJEV
#{P6X_dKm;Rr2vVJD<ti<1D$$jy;1N$sO!q-OF*$nf>T>)Rq?JLpnk!_HqG4NC@@)9d@Os@Byzf|E+Np=E^3WNA<-V{jCw_L@FSX9e7<bGFYufHSX#vab1lZ`j}V>=E!^4|D7VYTM>;dU-^fPFmsHw
wzpwF&w88LgJ@qaf%1l|L_^t#{2cM6ep3eU$s9bhG`iLkKDCT&2_g&HQv22;zvIwz;^;uPvHVqEXUK3hTh1Xu?@|S+*7;<fY?f>GV7Ww;Ovl^O5<ccosjQzO)2IB@H>~>+gu0)|J4hnJ;;2QZB*N}1
LF%rG<}T{1-D-p$CU;y})Vp-GEkw*v>cDY5i5&E2AA6p8;iWy2hzdp+X5zRpL#@(_R4!tptg~EK!5pKCc43w|3AdelI>c&?P0oGY+$tmAWQ3ZB>>DVgx4TMaY^VOL)g$czMn!ivoy)N7y>#zt);Fr5
eZx6`9V$=?>kDQm_nC}b8BxX!wNjmQefF$hj>&qGI%0n%p(=;|a~6w^bu#r+v5d2NDe@T`QbroJjpFK0YJqymPCG)yxc2K*rvXz(j5INyKiNig+lI)1YR`Ylb~<Uezn?k$S%I8AQCC&gqme(pfoMbP
uIYKjws)YteGeNwZ6q?CwYR^=#r%uSmuZ*m^7eQ;#a+f;nZLfd!+qcGXZN-TxtrMK^A|VYP5<1v>q+)(a(A)Y7YNt8JVhMS-s+i}KEqyHpu6+XUS>D4zw^Yn-?D23cP4gnP}N#G>&TosGMXGZDvAo=
CsnBC@3Z0q(2knEj1}00%Xpz?;0tD!twhynl%ead#v10AqG}QG9>u$+(xaZE9+Pn_BKda;xju}qL*yQ|FgFa7A@VW3puTK&!le&?=1Viqc+#mT<7EK9t0~>&DM#Oox%iTORx}PMFZq<(p^$>^bg8d7
!z!}tIue<W_F|okk(Dw+x=UN944)n)Yh@0#XQ~rRzR#8gGL`(@>f9&C#>*OJnt_r}pXF#3cy9uRlfy@e>^G>>Bj{uU^fu1Yn~LV<+Mi=I`P81Q>YDk_3{DT8OJC|~H(p<GmgAsA$S(5bL;22$LKOG6
L7I|<wzCCmdGFVJ-&`ILBfE&|W?V@P3DGV1R4=ZhD(9O?f8QXTI7T(*zi;&l-r1EuHOa)SMl2nzDc&T5=j&DWPFE5c>u(Rl0*tik={hjbn)(=?-qFaHanugAk9&%w_qBHxynJsU$Lb)9Sl2K*(i1Gu
<(LTzs^*9lla(0=Q0scAOL~MvAeD|=l<M%3nX;jDmX1uCbEpc%<w)lFFk|lI$v2`(Gz^JE6DGfr)G&*Aw+Ou@i|prmi{cvnP0`C^#ZRA=P~0WLKBt>?pwc|lZYB?t*h<7VJpE|a@KfGDm%qb^vw2+W
CXA9OD#x3Je55v4`;Zz^nfmc4G0jf1X325=2@@cU8QR}DBs+B^D|JO}(3T#DGE9eSsFU;Pcvmwb^lmj>r`&E-^Q4-NHmaR_h~KcJu#_^s!9K}cg%6WV=Km&{tojY=urD)jjC{vu_h28hk(-Ig;_9ZG
<)s2UfNfZh#FrhEhk2l;o?#v^(#VMIXikhqpuWsW@kW<`i4sl!IjjdGNpI4}9u2}mv@1|uSIYwJJXW6Y^d-L8t@F>v1itUoqZ%g23PkyyXHpo%<na6caTXn=@4xIIPxSBm$1HOV{#gfk?LX=tDQNXq
2g&Yr4*z}+IrA$HQY$r=anLiyss0Q12xdq5kGaPYOii5Z{j-A<mB^IQ|1l3qb(j8yhYWN#`-O*Wba(y3L;jz6NQ(3K9i*!9hkyK<f7sQl*~8?|J~xvWx*z&yI)|71#W#NZ4c7=#`;E=`Tjwz78$~hH
EGs{I$2w#>$B}?<sR!qHdI!}+gzD$6lkTf=H}jvA5uO{q15z%fPjem+rwLL|dg8wTg6dy&
""",
        },
        "slim": {
            "lm": {
                "sh": [0.1959, -0.0108, 1.3552],
                "el": [0.2555, -0.0083, 1.1138],
                "hp": [0.1117, 0.0167, 0.9081],
                "kn": [0.1198, -0.0189, 0.4874],
                "ne": [-0.0, -0.0044, 1.4642],
                "wr": [0.2833, -0.158, 0.9038],
                "an": [0.1318, -0.0094, 0.0697],
                "chest": 1.2523,
                "waist": 1.0422,
                "hip": 0.8991,
            },
            "v": """
c-rln33OLQvWKg02f~ub8bZhrmdNUpu!L0>L2*MwMR8#Ox4|Q#xU-9h2#P4Hj0@<f%u^5*8DJDe6hsjO5d{&05M&LTtO@kJ^}c&aB!mRtJ34R9oMZZQ-`mwy)z#hA_3OU>l#tR=LCQ-!&$3cQlBKfz
Ns=TXq9jQfIZH}OtcX}CCdDNtDoc>!r6j2|wOGoM(m)dBDl{~f>m*KkNLBQlBWZG_TrV|vUW<-W$dx2lk!n(tz7psyK`PQq*~pGkSYk+LLoW`s1oaqtw&KyRg%%&l7o#kWWpT*GBcEquEHb5$$+Ibj
R5p?+hJAIUIySYIX6Qc`o8qOtTrL+&2k9#1kh1h#J?f=2NvMSyLk*?qqa2o|$a#$BLMWl`a~M;)ToCa|F8`@-;q$~So-3W?8f3zG6nYRewv$WI(?nV@x)`Y?b>a7z#iU5CCKe`RV`Df|kQyb^#G2>D
>1=tB_TBQNEHh7-R4>zHni_Vyo$meUwX?gtdbXn+lk3bR(_MOKDoV4=SaXkT_RhBhvDoQE@32?dyUx4D%#f;fI5NgowwKz)-agaD+bZiMkoAo7Y}44R_quy=wzhrO^z$zB{_c%2P0ewylSwlh&3H51
T%y;?eCeuP^k-eG*I?<bvR9kRZcV1AI#SLgdTqtYbh%qDk*1PpcAG2ZBY9YEpocngk&Hnmm64`KE4n?XuZx2eeNo>+-wsXHirQ4K(WiBtZql7v&sMUY&GJ6+c6$fCL*9PxsF&ky_p-cg-WF)vz3;rO
-cFwT7-f#<dx5t!YRQ845R|=<jH6}0cf>p9sVDXdd%gX$z1E&@FShBnm91wR+3L0qeWlo*whQ!hTgz6Z-UF_SZEJguO|?n(7Teu+wjFF^TOa;fP@7WgjIQ2jIS*<b=C!lE$^OOOWAC+t>|i_0K1w-~
dQUVpM`je1{<aUALruf&<92|(4Vzk18$s(pd#CMcFTjQYb|~_L>|M5>y%nC$aCNX3!q?E=Z2O|~7PMSTpPg(Q+a7D0VMBeiJcRyU@ShKD5IXxIeWmS4Z9rs8Si1;|2f%wby1SsYB|7^tGo9$WB{R~O
dN*pVk!pmt(BjMKzZI7C#Ky4JjvkxXS>E&Ba&L#%6;I93SAuTd59TeefwxI2={)(t%*Hd<>QtQ@%nil`dxBazMc3$N{V1p=$F#2ax`DctN|LF^w2W-lTEvWo?A&x>$$9LW@AOCf;Y&?{7RQd-sXu8W
{OhP5)htb57saxtva~t0AN9CakyM+;3Z>a9lr?##**IIy9>z;*SoN%pwPjf0`m|TD2l1ZO-n;nG=U%Ke@Fm)c<Z8AQt6tNVuxC-mG3%-9oLKn3$D6XfSS$%6WXarEw^J6HG3GMwdy_4ni|5rdolHIN
EN_YV!VL57GEKeLJ>PWl+IU^O@$ASU-mRYT(oNZ4Vo5T2PV`op*pSGx9OJDJMW~8I(j@6d94kRgs!EjUAZ>_9=S$n%_+z3n-K=2Fgc$TEY)dAdR3*NoKq)W#y{VoQ_<LQR)iIh^D}GAbJ>>7@CNZea
*28e^(Y<<*xBa?Jx3Xh@((SB3NZC$IIG{%~C(`A!3dht%Wj5)chHG`0S`Ot={hHnVHab@78+u4z)h%fHR#)pg`Z{a9T4$mu8@_CKHtR<E%A&U{-Ayn1(Xfa1z4WB~{Xokx=-E)5`lNt<eP{<G4aX^u
VcQ`j52E3Ol{rWpMk3E5N7^4r9LKu#_}fpqM881$8Z0`fAL&2zJzc1?bRSYa{cei-I2_H3l5-*rN9bW6mS*awjO7C;p>C0H8Pf{=Fqb#{(_dyiKjp+suF<*rW+dm6kCAul$2uQfU+U+K&#`B|!-jx)
+|F|&Hg3hrmGqv8T?6$N^@H9->M_LBhqQUnKgjT_1u4OgF3ENGYxp0#O8z>xK#S`eLEm7yzA71k1PQ_Y!8onvFLI->HpH-!a+hD)-{HUEzZrDHj%{ujlInK2`L2y$E?Dd*Yd!U}4rBcxSQ*sur~8N8
_wI^dyg$#s(SI;l9u)KE2CIXbLBC*F@K2ekm+CB;4N}&ZH?ei9mY3yPQMS_GdfgZ7^gq!U?XDA;@8!BPs2IGX?e$UpZ+cj-@9TreWH8o@XibyMT4`f4<u<t*eU&8xv|KK4%6(D~gin-pZkG#Og5TD!
=*RnUep$byAL}Ri34Rs7DzqfOuAl5D@+`+VV}0v;eygY@0p2($<s+FGTFUyR{Nldx#edhm?p|{<-6Hp%Tj7?vb#9g0<kr(yrhCQBhQ7jWa9gOq3fFsXiTl=Nxb1G5o9^bgg>I!=3;zbF%c;#l*Yjxk
6zY2Bb&h-4z2L^VXWZj%q#N!YrW{QD6*MhFW+0R&+_Pv7H4Srv+-UcrdzW5Tx}mg=a+BRG_aQcnb|a8~+)Z@j-Bftyz_rkQ0N+>cB{vD3)6g=LKIgi{?jx-E0vpz%<w^Aa4gN*Y9!KYRq~CE1sEv+n
32X0T@o0D_pnEo2KSSquW@avZf5wbVqCSJ#5~Nn4EwuO_^uH9#Uctt&_Axzv>AL#8{ic3pf0m|7Pcy?mJGk2a+OMv=<T5=w=z@3NDxHX@_m~Q1gWN&%t0wKuW-SgjSYrRV?2}#KLvi_8tH}mp##ijz
6-1Ix*)erFUsVT3GNBz}&n6NZSK(XXsWt)J*iH=C0FEq!R)d(nO*7nTR%f-_M!AvaYIn%(bEWZ+AD!`im*akBb=T6q$Hn70Y5o=XPzyhYFtX3>bXnxh?g%Ts(Pg^>l!ut{40cTp{I&6<5`GSrgz@oc
Zmdhx4#9)LJim5OLR)CyuLCdF`3L;gL9<}EKQUPDU+>#suD{ry?e}9pKITs)*sTcmvn#ho5u`Ka4kE%%BG4gX<YA)0Hbyst=#@<*+Cp4esEdh0i}aIx(MO}Gv?54nw&oJ|Lh3Q%NhT5-Dfenw|5iUx
IqmdY@Nb;f)|W$VK^~XMO;Y69+5EzFl5X<JovGLS8YCaT$w$j?i4>qn0Vz2}zTnf~8{r)#CPM!31RrKOtxq|{j)Lzd7vW0~0YeQw-WPD@sm!~oiEa*s&v2fulgLr@?3|7=`Tqi9Xo#N+bTmHLOIFJR
vdX;Utun1*w%BShExZ|~k{#;V;9NgZ8|$6H4$TO%bxKekugmf0OCK|q+tq6_Q!=^jTq2uvoOZz1o)40P+jN0H$xr1LGl8hwko|hMBxqlD;1szXKc5<O)jM=P_naxxTZTv%Ij$`@B_?Yux5-|dNXE+B
vR|f|gXR-yX_m=kc)M`=xtbeiQ_eu=aEI6}^-UG?5@$cd*=D0YryX^K-iUY40~_DhHNlI)q2OrnvQFk)@d`8CLpqxN(ukW#cw<}>1VOSU!2K#XKacji<r$FU9eSHWdNwL2lg7zJ`hQ9Wlb@2Ya7}<R
iPpZ-Uq(V12W_%ECQoovdz!Y<xm=SO-)+)U{tV||<X-8+JolA>(hpttLb-$TA>JRBN2uM71^0kl52CdfQa$7rIPQenmuGKcU@z$|H!=&Cb06)=tY66KuZ1)xw~TTt(s{gfV76|Mn|W_Vtr=VwLkZhj
($*R2?zy$*=;+J}Hp@*-NlmzkrZZ2iC_8e(Yz(Cd^@gMdoXHyzZ<|4F6KQWANwi>9E`!=4SH4+v`##augr3^x*3#i<i`GzQsI38%mXSoLy#+ekMQvekO^|5CTWCvK^xlR!?!mlH5a+e?%6N6;YBOE0
mrgn(xLNNG(zI{zLNH7x2eY)D{+FzdPGY-=hy6L##p7oI@h?W=G(~G@nl{mN&K4c<#+x{;P1Eo78||gnarWA;Nt~KnV@p%;C6W8;Rh&S6!n0n|+W1>4ali*_s^d!?8QoRP;_cBYUCmv8xD3SyMlzQB
Sl8>BnRsk(%Su1S>ULud$}zfOGJ@5;L9Sp8E@U6{p`{;dd^u~?mep;Jr}km3Ix*&gvFbQCpl-C!4Ymhg>m|gE)?ngmAYucVpjWcqH)7Lm_)IrE`F^P_FH1Eu&RnZ`(c*l{(URj23<^d}bH-?!Kcak0
1n4aT<U>4SDd>6toGHO<)dO)C$hHDjAJ-uu%!k+-8^yXQ-WKc2KEIY<67ILyIoF}DQ6UkuX#6n03xfP_@Z+~2$p0^X6gvY(|6UkU7=ncOaS}Zq{y(Ef8W)=U2vYJ74EX~?eglRy{8bDo3PJwBkD~D-
mep*9hS9RrKRpVcDXN@~93gI8F7Ii6>^OlOr^c%=&Xtn$OjrxQW!<SWWetcC;>E;V#3&eRO@Sy}5J}8wHwRN7-WH6TrqHLHB3l?=VfU0%G0U8WIR)dtDdgQ0GVa2En+TJQvKPIV0fFKQ*j)6jPKvl?
NfFkYLPj61{nxDX5?#qYip7o^65fDoNkx3OK@_tu!=t;g5AJ8*UdoO=3*Ws^>cU$E|4+eJYBGYp?2vDC2ObkIU5QWap;kuj0;p%R$GgaMSs3Dl{!=S3&fQvCQgk@+xxWt5da_p+$a-BP`}JLYLFa29
Zv749XKdN8n>B@~UWVIm_?^I48zE{qg0o~NJ9?XjzY`V1qDtiQk_q;PnC`(BKKF2sKY{2gbUj+*WEULa*TTcmo%{%PACKx!=s=KWiq6q=c2gRo45M&EW~DBpO=W*4M`wg1?1_YklEx@gXg`OD(uz@+
re2eoYev5nBnghjvRs#Ov;RmxCoki!zf|Ajxq$ou^ZpId=R53LPq{|d=?31u<@p`$UvM&8qMvE_4di28glzbgU=h)7noh#b=^)@UIv%^nlE+bo`B|L+{RMqZXX<Py&p;caPb2XHSQ@tcO=p0d^UyF6
>I9vNrdc|ali*-hV~7rj(qMf+AK^JVDhKLAqz6d%>wT2>MwC$I5q(S_C5_al&^444Y8lMxK2FOBS{@-kiJhaMg!xJMo`Yu)I{K4_z%?XSD%3LyiHCI<=~3RtMDmZ2Mn)q&9(~!)((p@qN%=`@GSd}_
oe8XqM&FvVL4;zQ91c)s;FCw9@6S%<SI%I0Npt`5TEaI|=;=3auZ>{rlbQLqS)s+u=5ws$=b+Ro#_$&NJC-s3otgYAt9t-1Hgc4mkjV;XAoEwoIEr=3p#GMAMayff&oju)Lfa;=ZY7>j@Z9{fT#2u}
h}8R1&d>{J@jSiOXNUIIizJJkQ%(+mjJxO|jN=E%fu5X$V$rwchRmK65s^(1-*HY_5+hDaMZch034aL)w0N`|L!Q>`o`Oh}rF*o@FB-z%mKTG!!tU{+I2cD6S4a#yGk*LY2=eRr@mmn&--jRn8Vo5M
K|=iaE$CtJ$NUHq|1ZOkAi{)GF(l?!FvJwV5Qn$_fg%6d7*Z61{DB{5!jEE+uJC_>3i~2t&hYiWAacY+@$1B|$S1KQ4>=0z9{o#P`an&D7;(Af{{XJK6i5
""",
        },
        "f": """
c-pmE2Yi;*xqr@i^L<&6umgk<Mu^A|R1mCUu~u9-(K>po)(KkcpjvNRZ`*rsYZYsYn>uUjq-v*1)mEqiqGc;1gc)Lxk%WvdU*2<``+uJECQ`2`^xppXk>@-6JbRosMQv;-MX~;6cI-JtmNFcn?Kp>w
jzxfB%up-Fq`w9I`G9TAoZc_og*Ew<iyhF!O4&_Tdq7L3qu)>ydeTXc)pO-ULwRTyB=er63fjPL@#)skiO$eGz^(2|j2N1OeJ|yJPZp;>Mi=Nl4t;;Kr?@trXQw#Ft(g6WP0>lNiF+mcvfe73+oU^u
+?E})m{F+h2EZK9=Sh2oi?LS@J&rqEjo(dNq?k2w%w2$66YgJxHM=;UI-&nP>~jR*0<0NB0WSmi7Uqqk0t&aV^e(sXF@Oy0Elyqv>Wss@45%q|n$LMO9<4<f9fw_(aF!=4MVWIx0fnN?n3pEm$pWti
^cCT59{-B4iwAA@<wM|)>!1g-@F5>CgIz1R9wQToXb~TczRvU%ziLl%XJCird??QGEISClp5}8wyEJCC@=87oBduJll+2?#%vpzDf`^=*Rz3;OMGD(6W4rRch~CDjC*Zu-K$Venn_cBT;-B!>=n1}1
?^b{v+c=l16q7RA$PGLi7`1XW55gHjhruMb{s?d{aIV6+gCUW1Sl10$K8&%8L8Uysg~5r<d;;J??Dz%TZyDwv(;=__2!+ne@ar(ZmAK6qXocra7|jCagI+^u1uz%|>^9(*192}8nhXVf3bEo2z6B$j
aUTYLxs<Os1zp@1ruWmI(woFs>48nmB4;x}!>4I8&iQx#G46N+=DlqfyBqm6d$PNOM%ve1FU-3cD`qSGb0D+D*r9>HY~OLf8nauJPkSNB9z2h*&m=2yCFA35hCjfJqwGqz8N2s{6pB3%eYZ-1Bkg)<
+Hkwh316ATmWVcw!-@>nH}WQEOu60Ygy*u(;r0<7iWM=B!gw`cncen@@d~>E{lhGQet*HnMJh>X(qw4i5+@on&U${v<%8ync_MD#gj*LVeW7>2VLjFz0=O2lN7y;;C>m`=&L2hp73hB$@L1JTL-Nbg
UwINVt=4SAuA&VoP%P*RC7L79s=j2@Vv$<VG+@xW3aT=OM)+4aHf1!*S7WU+&2AKx(++ywi(Pn^*PC*Gym=76D}0Iy>|Q5)UW*+n07aI^svU5=hr8m}F7BS3zXQJ_+JnEFvGX9>#-$k9%Kf1ao`=#F
{4!Jx9cHzVok_;GgR_0HdM7leFWSv4wC<udE7<(5su$t+5{w;=u{xacqRE9NVV>%{V5EV6Yl?tnM2CArJxC<y7bZ=Ydii^m7j38m7M<u(!+ecr#XwGa$;23I1pPWeGqOCxH^EAD)$?{^#%>P#k@kED
*c%jG!ke+r<=9vDyVA>@c45y^RLdo_(hT;U_Umsx4~nHI2HXo;6l0f0(66&vbJ1%HdU$w%Ams(>DMioQ`EInGhjkg%AA11spIf&c_zs7BeE_K*2DlFNEeBi=I25oFa0uWAz`=l3fP>V&?ZJt{wK|;G
O(Cl^eHN5?^I&C;1AGPRrvUyDJD!5S%%|c$?eunu<OKhnw;#VG9>yxYTUpjd>ZNkgQ?J@;^_IojcDRL2>?$cgiUI5O_5>-(av#7N%nvZ4lEiDL(EfDzdE-QT6#M<b)IM>G#|_i_#q(oWul}q(J}@d#
omK0++U*vVtRM-6N*PxA9SF?-C+63H;zFryfTI1I0mVv)q?7@!R|zt-7WXd4ZN=MrZqZ1{bJ#_^4y*SGR^D@<O8S4rRYAX)+wJ5h^)6O9Fo{2kaGoWR^9DfCw_TuNk;;XG{jmv^NU2x^*Z>&#<GBam
PEh${xiCrGV{~2-_803_r2Bt5Y{mRsrIu%jURxDUyB`>9TqJhF^Inx)=7!IN2P;1ZFK=6MPCvEsF%M9Fd-Vz*0t&xt0fjO<5?F=#gRy#(S_)QJ1}Jhd5O53N0Klz@oU}_ot8z-BJo6dw;N~0fk6EIW
j{tiBdx1Sc-~B-YOK4~~_7{J7$Upc^3kwOquNIQIQZ1yRzbF25Ip`z)cLnG$M&mfo63?vy91XZSfeq@hBucUez~6(#cQ0laC#Q5i0Qm&}e9Wcrf0J;^pK;E1e=04-$g!C57EQvf7tpC(tGDS2yVi!2
%1ETM0)JcauM~d3=`D(J+XhJ0Si}e-1x1jGJjj0!jc$h{!mEd!EdsosuEx$ekoXsT4)iNlX`6=VW(lI2GmS_8KpKyB0iq3$d-jHIJi%WvZTwq*t_ks6iUQ2Vy`J@Xbc#u-U1+x<In)h*>nNX_B~#*7
>MGFy6><y43zGI8oY8_+`Tq~?kGL0SU{!<?UGNLh5@MNB)1iO75!BAn964C3I@~)S__iVj%2Ior>vcSbwqmr4NozJE`SMz{`<qC!I-}8I9oP6nOnaVZ)gO0F@;-^kb8){kIJ5)zD>BX4w^KqRiNHc^
)IG5awqsp3$)an~SAeLBS@PMBVaT(B_wTM+&xj8j)#HThNb;o?wegbCwt(-Qp^d%JuH*{Mj`M|D8g=%DUEYoP&6wjbzZmnIuy4Iak$bf*TCj_IXyhnz)dlM%i;l2sPn>!OZ$lo!{9PVF7omM7*YIMr
uf-YPM|&jB*@5;^pw6pkABr2SMtcf&dlr<v5R&@`NYf9n+trZSJ0RINBQGtYb2JX=0!gl=oqj&r5{Z`JMmz9p0`^%5_)WBD!**Y<a1Gdfs3CeEa3tU=z|oN1^?-+%=P~CnE=Tlx7xKBEkw~rM6@I9h
t)~hvra`I~@lMdR4>!^#iHJ=B^+50Y)HRW-G<7#MfPKwR5XF|5OVR%*pU8d8UN0W39D04bzXkHLTkYQ-jTm-=vUM80RjUP;_&&5le7_0$9oieYOl@c}N!;B9zq;Y3+u;X9k9#Pmg&*DUs|kNIXlIcJ
lwv1C13LV24BFOXRf9$<R=t2xui!bv=(~`qbT&QczcBMAMCS~PQ=H^m4e%?>;%|CGu6_dweGk;y1bH!uz642SjPGQx7Qa@lY=Oo_VmBRURH7rTJEfASLZrWk<ht%|WNb5CmhT0;0Xe6@Yh3}|1$dK-
XqI(o=b>#e+tQuL4sSvZIm_nKx7<f0)tm-I@^e7ztNeZ7tXSleebB2;kS7N`id16^y_}2_g_uAp59uUEkp6tkF4P#(;%`<Xgit37a3!!=?&qs!dEg*idB{lqE|sKECClR1`Q9SOa(p^$><h+s)W^<+
%)ErQ<eO)EiDVu!8NR~Lh5bC;i~aewIRY3-b>}_4)0dgM=sMtWFaAb2`vJ(+P4IWK6MJzjXgoWK!>0RseiGy7`Bwfe>|QrWSv6lwkFfB0COv^1D}(&%GWs#!O0!rj-K@mRUFq)EDp*9bt<d6XCw#ch
J!G4};~8#_4RPaTE{7hlm$)Y|``^H=5qk0rdz+IOGf3Tfxfe+uAJM%|eDu-yCAQ~rce{G$?cC39;*{@a*SQP%PDCf?@#QoE(mKYT0N%fBk3;61PV(}Xag(VyD+~F&pZ|!~$?g?<s+&Ql*~M-GZg#wT
kPfveTI4#>Fx>2YmrH{H*FkRj0dB;e{p}<O>@D;qJH^en*SaxU5nB%1QlaNCuL6dn05_n21a$82EE17Nk~3dz-*T&Qg9T_$B+1Z=XeoY|fLGP3;W>!Q7#79SYE$Cx;xAI08LaVS73cUeyUF#%@2;Tk
9CwNR0CX9So2`UIj{tnkeI0nc?-qccSE79%`lkcV2D}!MzsU`@##izX%!(i<_1qbwRlvSVy@%MPH-X<|`!;mxIIK8aYk%*de-z|#Dc~2dYBeoE|FzEZgI3~*<6Q$ZZZe(bX4;7~&CRuo`Bk@qPsZBA
>?C>zCoFWqJB_!C!2NNcxuNsSHfTzv+h%%0q7Sj9;QJO@;tsO~)DL$24f>M%B2BTUsZ4laW@)6A>|vF&N^it=R;aTUyA8FXeQ65y!}i=xaucsLQ>j7*FHT9GL0XT>1#HiT4lG}kJ;fuIs0A}gp3DCb
kB5Ij-eV4xbMea(1+;L;^}8mso`9z~2GRCTb2_O12hj9PH-}2>>FzPC4R!4{tur}(nl8o3tt`3cpFoS#oYd``G*5ZSp5zMYclLZ|65E=SP$S%<t)m^HlxD@bN%KzGBNuneq5JK{?s4pVh0E7CwveP!
n*-lS@DmY*{JRCxY9YO>QS%~LlVdyZ%A*CC_l2Y_^|QBd(veAwBJFoU_py|#b}mn=N*SJnedmK$6GY-b%W+yq{<Qjx*SdAS+OF^#5hCXtSlGQ9cjar2+UXPg36)yGKcjpQ>m1|!wLBacFi%V>zbDc&
{5w0<oq@R@Xw=`PyUTs&^7)#h=W4C4T&opn#ag(%UbEz4ogZ!}*;+P<b**Z-1tp8<HJp4BeDzAqdKjF(g?b^%mbmR{o<=f1jnlUSi;%ypgzuI5Fyc?-=u+Vpk6r{A@?4|YS_9TeH2+JSa~al)#7Q*!
27KE@%v*?6p>8kL>caixjk(Bz7+DbEMpCsF`D;`^EI3+39Id$hXi#tyehneX1Ej)vDB7bSRaXInvP8c!I5{uL59}vkw4Z*fk{VuNa<s~FD>UvdSojOHmMz{(tmIf&?Ni*{bTe%Fu~sU&Hvs=TF<+|T
66J*~X$(BaJ8FNt#t~V~vLuT-8oIX79Rqv16yxQv{>xmxVz~oz1}0uRRxaezV6~P3FVj({h}8Bjg_kG=+~R_LF^Q~+4i3fnYtY{d<29c$J_y>j5&ivPcMTn5m%F_h2Stz+sZ}p^V_@Z$xwYt<K=O)`
(KnAMk>5jXCDskboVCDWsMfJpyG4A3eH8tdp#3o5*FmAbVTVc3GT3<XYCn71eqOw3%r<%X5E%&e$|gD&Fbx(mtM5Rf5gr;`K+6y-eCST0znjfG9#Lza&GTinn7?dFkaIs}hWew>s>H16{08EgLYu)I
D<!%mfs%I=gU=D@yIHe%?s#e30d97uQ0J&jYDi_td)eBgLNq{g`Z&>ksY$>C;&%^~p6*nr5pJlHhj%5%y;Uz;pi%E&ukq>)q;~$2$!LA(IK+LD!~fFs(s#p&zC<I`0oeZ$Ba;3NVDf;u6tS07BA+wY
z<=FirlT$K;p=7xY)@LF_B1TS#bD+hXjNyDY^@uu;jo{?xurN~JG6Q{=KsoEhJEKC-?$R{J!rmybC-cKy<l_K8mX%9-`{+G-BBu*@`@uBG|9@u4ly@sMPBkktF&s?jFA(G4}33By|EPD|I7ive}3Hu
z;_tQyI{<RQiua9l>eTke}hVn(F|4UH{oTYzN0QHR*{nY=kuVvqPD`?6V1c=lK@}AZl|h;`XgqXwhz67$IK?L-urtu2ysft|D}>Iv7hHa*I2XRdaa|2JVbhfMy0p#NBAKzw$=U`aJRccPU>_{>vo^@
&Yt_Z@9=W2VE*Z_=RVRE9nd>Ts8^BJ>qA^1Qbby}EdXp*?vr|rQ2moQg$@uN{QOYGB&~Ax1Kb8U5OA~BGf1T-ypJ$fs3qB}@6;i$%1gdyNGB)fBoUuY>Lq#f$+#-$*S>c0lX~Yg`V9Uk$hp+{Mc?EF
Lp*k@Rgqm--A(Ti^sYhm(x^liYZh;Hyav1WOyr{UUtEv0YA0m>1FuIOoctW@e2Jg>gMV8=g}#8>fkogqJQ?7J`kFyn_v)p!5Y{@wCQw@<lFbS&ZBe<9NXDyG7dh#F(DnX<oiDPq1OKIpwo@VVN1qAB
;}2JFCsr_mRTOB|Dh{KM{pbd@f`}3Hb(WBI<{-W!S`Ipl23!F+3UDRhNWfKqBmU*@A%bssNj=c_knKK)O5p!ag#Ve3eGY>i?u+&$j4n{Se5~q4tJ={)BwjTIUtg+}Duo5DM$b@aa7OD%p<X>45-l0-
Sdw~o1`%r(aXs^KNxi$DYWD+l4bSy4pKD(9;k$|p@M{1aiSys}RXokW_QR$(fqsS1-5PoZal%<9m3$qwZ(R4h&+rANE%DH_kF0m&;2WEh_pcsFyOBa>)IDi8C7ILzt=-B6TnlRS;oZu&T42`4e5_B7
Yy2RJ)oY0cw&C7I7|%x>lQJK_<2oIec(VaB`WdI+Kgj*7(H>@k6@*>&C8o<hd0wbHwzoz4yK{?JPTa4T&S+%$24=TbHmycX-8!g6)V|InUko*Iv(^!tG@rE{FyvWc&vzwuQsTuD{WdAkxk@cVc(pew
k7?NcI@KDZ@s8N!@Y*E!R^cAvFAEiavCoD2O5Hi3v-pXo#D_b;7VK3>QdJf2a09&0Ox*t&Ud=zm2}i>#y@2+ABBqr}TOXXW0_~IGcNb!Z(KvY(+UG$YU&iguhSdHF?R#MdzK8ZKNcBvdpGz-d#wAn=
Dc-F&d66e^S0hqYgZUG&&)b04p?x>tZGb=3d20|oR)Dkb0}cmV1vt!DS_im-&Y}%|IbDGJ-w5rvo>uyi;J)aroO~^P6?*d=mE&)<dZi}b4VL#e^*j=NI}^Fu?Ip@6!LE;UEh5>OrpC{sOF)q=UaCu7
ASZYFn~ha}7W_-MgvauIL9<$6PF^O&_xO%@zfNB~I_q~J60g^3?w@6;ho$xFmGJdgmqc22Yt+>UeuS)M3$s?keexc?Mc>)FB>p>6Pf?~fl1eXR0k{k`wR|@?@f~ot9x=Oxe<{)|qgwrq=O2MOXVDO>
s#5<F^u<!GN*^h-h~qMv7xYoP8R8<==#aJk)czXdREBr*9a^C_bRBZSpDJX&2k>UVSqhubj_5|@qEgAeRV&#R^YZ8p+sf0uSoIioCkI)IQ;g-5<C6@ckec+X7RMoOe#(S#sftLYyG65>tiI;w>I$j3
OMOU2Qkw0zXM+Nl@LhfqjWT!mtZJ|4`%Df^_jB-9Dg{OQ-By~;_j4gt=U~<gkb!CbHzw4jrs9{SvoU%O<Ycb7#5eOpCJ&UJrj>4)8S{HQ4m;drj-Xq$PV#e{e~r(B_4+w|6FN6b^-^SM2H&SII``6r
zL@R<1<v%j^o)@zQz>jrrDAp&WLtQ1G5rX;-Aa$J)U<_rKTP7k8!$~O*w?$+woThc`H`X-+S48{UhmrY7xp@LkG%vOdDPzMhUp9QkmNg@DKySHUgqB6>2`^GkFT*$xv$!FJk9?JwhZ)wK7Qyj#)IEm
cqaHZ3!GcYXWJB=;hNDdP+F(xw>bR_oH2v$(we4Y>5=;OJa<2TpRVUuY(A}VEj$+Y+vJ?qdgUv+fq**z`&!9CvaToQ)wm0B``7F|ccMMP{oZ~D_ZFNM^C->0%5evSIDu$2a1HUZRN@!%1dK1``|JZQ
jkx0He4N$*FGM_*;Uhrd?U>ge@+9)#mu^ANHZ#WG!WY_&oag)6YS(JyJES%zI#q64_*d?7yAm<YTKunc@@3vSc^Lp)1G-J13g9`%U8P^<#XJM>A;50{-tVT8MDtk?A`N-Tm?pQA%j7#n`R>pf*Fz(b
Iy)8pi<MpxeZ#Hed3G|+KVEJ4HTHIQrLA&D+Zw*gJ!5m}Z1=2vn}6w2`u)VWZH~sp>)c?w1Jrxl4W;M!3j5!#gs!(<^?r>T1}$8Nzw2G_vE|_VCMS2<0$Ca)?;1$lv#AA8oFVp1wCDOU(e3CP6cvLj
LsM(A5uF(=iy;waq%Wd{W~x~emqmZ}6aAK)-c%WHa}}w4x0X+ccEqByEp`~a7E3N%h%=(7l(xkKBeq*xfoasAHe>hx(RL;`Hri?H5Sn#O?`;kBrJ{5_+V$4O-KjV|#mU^)?G*Px3U)lZBQ-o*LBCHO
o0YF1>Qa`j$iB`4qa$4-KbX4Dox>Sh9nW_s+x}4>`gQheCKKgihg{#7D$EAYU7LC?o<PH*PT3;;&S+^$H0#;;eiv#Di&M|W54yKgW3vVHqtp+<#K&y!Xlk~NZ%aLyeIyn0)!9xoC_0NTb>rkc*ba!c
#*e`Q{v@>yIKAmg?bPURS@}}9gofH)QC=M7wDDiEqpYV*@jAXJwLM+~e&nP&w;387HTpHKE0x$vyWDMzKjL4c>f()@ag$SzXOFg>u=|nGW!dY&v%{lWU{mSJZD~{!JFWwFw_weUW`o&-I5D?vx_ucq
O`^_RFJCCQL6PIM9pPW~N5Q5FzQ6Yu8TlUZ*Z#|<+Sl1~ShWmqj{8NG+|%__j}+b|wjySbifUhqqAs}amY8TjgbdJb20yz(c29wgx|~F#p0HiAgQLH48*aHRE~PhVqLrX^D@Ob47pq%grM`|kY>Zo@
&G8YCFXrF4b8O7Nb3~`xBKkGXxPX3Ux5TsHuh(*E^fmNU#Z9TvZYG}>9p#=!q|v~u>@n_X{tM3{$)xV&g?xT=F=n33bLkxZN_4)fjR!?7{DOUx2fH8O>~Hh8U==EO7wpG>@Qcu!Q+Ph_g{8X+r~Qde
g*-mw3TZs_ey8it4N}jECt7)r@6GQxx$CC*C_CBy*{2|-eWPc9Z69dy3FZS5so!8rf$kzdndHljp499+8S$LeW~eJLhnwepFCM^^bdlZ33)~)lhu6}Z`~vrms$2?MJ`8kgjE6)k;sMb;?gw_O8(=>K
y?aL@wf_Tfihw=
""",
        "arm": """
c-muN7;J!vfr*ikLDI;KJnb?-1FExh!*R*;F=;U{D6zx}0_|ZFW?%*j^4g~OA6Ti&!BKGRKM>6SpZI_N-Tz;nJ$mFzt~dS<Pe7eGCf{Cy?qXwbU|_{-dDSXzMiyYavv6>+<5a}RFjxVF`GY_PLCPKs
kPN~&nnUQGLui#h*cgDhgHYyR0hft*a|Z(e?i_1@
""",
    },
}

if __name__ == "__main__":
    main()
