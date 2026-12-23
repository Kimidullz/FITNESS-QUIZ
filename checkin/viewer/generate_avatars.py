"""WDT Check-in: 3D body models for BodyProgressViewer.

Run:  blender --background --python generate_avatars.py
      blender --background --python generate_avatars.py -- --out some/folder

Writes avatar_female.glb and avatar_male.glb next to this file (Draco compressed).

Each file holds:
  Body            charcoal mannequin, A-pose, metres, feet on the floor
  Ring_<zone>     yellow tape ring for dada, lengan, pinggang, pinggul, peha
Every mesh has the same shape keys, in this order:
  Basis (starting size), morph_dada, morph_lengan, morph_pinggang, morph_pinggul, morph_peha

1.0 on a shape key takes exactly FULL_LOSS_CM off that zone's tape measurement. The script
measures the mesh the way a tape does (convex outline of the slice) and solves for it, so
"-4.6 cm" in the app is -4.6 cm on the model. Keep FULL_LOSS_CM equal to
maxLossCalibrationCm in BodyProgressViewer.tsx.

The base meshes at the bottom of this file come from MakeHuman (CC0 1.0, no copyright, free
for commercial use), fitted to the starting measurements. No other file is needed.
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
FULL_LOSS_CM = {"dada": 12.0, "lengan": 6.0, "pinggang": 18.0, "pinggul": 15.0, "peha": 10.0}
CHARCOAL, YELLOW = "#1E1E22", "#FFD600"
RING_OFFSET, RING_RADIUS = 0.006, 0.0032  # metres
RING_POINTS, RING_SIDES = 56, 6


# ---------- small helpers ----------
def linear(hex_colour):
    """sRGB hex to the linear RGBA Blender wants."""
    c = [int(hex_colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0]


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def bump(x, knots):
    """Smooth curve through (position, value) knots, flat at every knot."""
    xs, ys = zip(*sorted(knots))
    out = np.full(np.shape(x), float(ys[0]))
    for x0, x1, y0, y1 in zip(xs, xs[1:], ys, ys[1:]):
        out = np.where(x >= x0, y0 + (y1 - y0) * smoothstep(x0, x1, x), out)
    return out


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


def unpack(text, dtype):
    return np.frombuffer(zlib.decompress(base64.b85decode("".join(text.split()))), dtype)


# ---------- body ----------
class Avatar:
    def __init__(self, sex, data):
        self.sex, self.lm = sex, {k: np.array(v) for k, v in data["lm"].items()}
        verts = np.cumsum(unpack(data["v"], "<i2").reshape(3, -1).astype(np.int32), axis=1).T / 10000.0
        faces = (np.cumsum(unpack(data["f"], "<i2").astype(np.int32)) & 0xFFFF).reshape(-1, 4)
        arm = unpack(data["arm"], "u1") / 255.0
        self.obj = self._mesh(verts, faces, arm)
        self.basis = self._coords(self.obj)
        self._weights()

    def _mesh(self, verts, faces, arm):
        me = bpy.data.meshes.new("Body")
        me.from_pydata(verts.tolist(), [], faces.tolist())
        bm = bmesh.new()
        bm.from_mesh(me)
        layer = bm.verts.layers.float.new("arm")
        bm.verts.ensure_lookup_table()
        for v, a in zip(bm.verts, arm):
            v[layer] = a
        self._mannequin(bm)
        bm.to_mesh(me)
        bm.free()
        obj = bpy.data.objects.new("Body", me)
        bpy.context.scene.collection.objects.link(obj)
        mod = obj.modifiers.new("Subdivision", "SUBSURF")
        mod.levels = mod.render_levels = 1
        me2 = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        obj.modifiers.clear()
        obj.data = me2
        me2.name = "Body"
        me2.shade_smooth()
        return obj

    def _mannequin(self, bm):
        """Stylise: no eyes, mouth, nails or skin detail. A calm shop-mannequin surface."""
        # drop loose inner parts (mouth bag, eye sockets that are separate islands)
        seen, islands = set(), []
        for v in bm.verts:
            if v in seen:
                continue
            stack, isle = [v], []
            seen.add(v)
            while stack:
                a = stack.pop()
                isle.append(a)
                for e in a.link_edges:
                    b = e.other_vert(a)
                    if b not in seen:
                        seen.add(b)
                        stack.append(b)
            islands.append(isle)
        islands.sort(key=len, reverse=True)
        bmesh.ops.delete(bm, geom=[v for isle in islands[1:] for v in isle], context="VERTS")
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        layer = bm.verts.layers.float["arm"]
        bm.verts.ensure_lookup_table()
        co = np.array([v.co for v in bm.verts])
        nb = [[e.other_vert(v).index for e in v.link_edges] for v in bm.verts]
        neck, hips, chest = self.lm["ne"], self.lm["hp"], float(self.lm["chest"])
        z = co[:, 2]
        front = smoothstep(0.0, -0.05, co[:, 1] - neck[1])
        torso = 1 - np.array([v[layer] for v in bm.verts])
        crotch = np.exp(-((co[:, 0] / 0.06) ** 2 + ((z - hips[2] + 0.08) / 0.09) ** 2)) * torso
        near_chest = (abs(z - chest) < 0.10) & (torso > 0.9)
        tip = co[near_chest & (co[:, 0] > 0.03)]
        tip = tip[tip[:, 1].argmin()]  # most forward point of the chest
        gap = np.linalg.norm(np.c_[abs(co[:, 0]) - tip[0], co[:, 1] - tip[1], z - tip[2]], axis=1)
        bust = np.exp(-(gap / 0.035) ** 2) * torso
        flat, shrink_free = (0.5,), (0.62, -0.60)  # plain smoothing, and Taubin that keeps the volume
        for weight, rounds, passes in ((bust, 14, flat), (crotch, 6, shrink_free), (np.full(len(co), 0.25), 2, shrink_free)):
            for _ in range(rounds):
                for lam in passes:
                    avg = np.array([co[n].mean(0) if n else c for n, c in zip(nb, co)])
                    co = co + (avg - co) * weight[:, None] * lam
        co = self._plain_head(co, neck)
        for v, c in zip(bm.verts, co):
            v.co = c

    @staticmethod
    def _plain_head(co, neck):
        """Replace the face with one smooth surface: distance from the head's middle as a soft curve."""
        head = co[:, 2] > neck[2] + 0.02
        top = co[head, 2].max()
        middle = np.array([0, co[co[:, 2] > neck[2] + 0.10, 1].mean(), top - 0.115])
        d = co - middle
        r = np.linalg.norm(d, axis=1)
        x, y, z = (d / r[:, None]).T
        terms = [x ** i * y ** j * z ** k for i in (0, 2, 4, 6) for j in range(7) for k in range(7) if i + j + k <= 6]
        basis = np.stack(terms, 1)
        fit = head & (z > -0.80)
        curve = basis @ np.linalg.lstsq(basis[fit], r[fit], rcond=None)[0]
        w = smoothstep(-0.88, -0.62, z) * smoothstep(neck[2] + 0.01, neck[2] + 0.05, co[:, 2])
        return co + (d / r[:, None]) * ((curve - r) * w)[:, None]

    @staticmethod
    def _coords(obj):
        a = np.empty(len(obj.data.vertices) * 3, "f4")
        obj.data.vertices.foreach_get("co", a)
        return a.reshape(-1, 3).astype(float)

    def _weights(self):
        me = self.obj.data
        arm = np.empty(len(me.vertices), "f4")
        me.attributes["arm"].data.foreach_get("value", arm)
        self.arm = smoothstep(0.05, 0.95, arm.astype(float))
        me.attributes.remove(me.attributes["arm"])
        ed = np.empty(len(me.edges) * 2, "i4")
        me.edges.foreach_get("vertices", ed)
        self.edges = ed.reshape(-1, 2)
        lm = self.lm
        self.crotch = float(lm["hp"][2]) - 0.085
        self.thigh_z = float(lm["hp"][2] + (lm["kn"][2] - lm["hp"][2]) * 0.38)
        # middle of the trunk front to back, per height, and its half depth
        z = self.basis[:, 2]
        self.zs = np.linspace(0, z.max(), 90)
        lo, hi = [], []
        for h in self.zs:
            y = self.basis[(abs(z - h) < 0.03) & (self.arm < 0.3), 1]
            lo.append(y.min() if len(y) else 0.0)
            hi.append(y.max() if len(y) else 0.0)
        k = np.ones(7) / 7
        smooth = lambda a: np.convolve(np.pad(a, 3, mode="edge"), k, "valid")
        self.y_front, self.y_back = smooth(np.array(lo)), smooth(np.array(hi))

    # ---------- the five size changes ----------
    def field(self, zone, p, arm):
        """Movement of points p for one zone, before scaling. Zero on every other zone's tape line."""
        lm, z = self.lm, p[:, 2]
        out = np.zeros_like(p)
        side = np.where(p[:, 0] >= 0, 1.0, -1.0)
        yf, yb = np.interp(z, self.zs, self.y_front), np.interp(z, self.zs, self.y_back)
        sh, chest, waist, hip = lm["sh"][2], float(lm["chest"]), float(lm["waist"]), float(lm["hip"])
        if zone in ("dada", "pinggang", "pinggul"):
            knots, share_front, share_back = {
                "dada": ([(waist, 0), (chest, 1), (lm["ne"][2] + 0.01, 0)], 1.15, 0.75),
                # the belly goes flat from the front, the sides follow, the back hardly moves
                "pinggang": ([(hip, 0), (waist, 1), (chest, 0)], 1.75, 0.35),
                "pinggul": ([(self.thigh_z, 0), (hip, 1), (waist, 0)], 0.80, 1.30),
            }[zone]
            w = bump(z, knots) * (1 - arm)
            spine = yb + (yf - yb) * 0.42
            d = p[:, 1] - spine
            towards_back = smoothstep(-0.05, 0.05, d)
            depth = share_front + (share_back - share_front) * towards_back
            # below the crotch each leg shrinks around its own middle
            leg = side * lm["hp"][0] * smoothstep(hip, self.crotch - 0.04, z)
            seam = smoothstep(0.0, 0.03, abs(p[:, 0]))
            out[:, 0] = -(p[:, 0] - leg) * w * np.where(leg == 0, 1, seam)
            out[:, 1] = -d * w * depth
            if zone == "dada":  # shoulders come in with the chest, the whole arm moves as one piece
                out[:, 0] -= side * arm * lm["sh"][0] * 0.62
        elif zone == "peha":
            knee, calf = lm["kn"][2], lm["kn"][2] * 0.62
            w = bump(z, [(calf, 0), (knee, 0.38), (self.thigh_z, 1), (hip, 0)]) * (1 - arm)
            t = (z - lm["hp"][2]) / (lm["kn"][2] - lm["hp"][2])
            mid = lm["hp"][0] + (lm["kn"][0] - lm["hp"][0]) * t
            out[:, 0] = -(p[:, 0] - side * mid) * w * smoothstep(0.0, 0.03, abs(p[:, 0]))
            out[:, 1] = -(p[:, 1] - (yb + (yf - yb) * 0.5)) * w
        else:  # lengan
            for s in (1.0, -1.0):
                a, e = lm["sh"] * [s, 1, 1], lm["el"] * [s, 1, 1]
                axis = (e - a) / np.linalg.norm(e - a)
                along = (p - a) @ axis
                u = along / np.linalg.norm(e - a)
                w = bump(u, [(-0.25, 0), (0.52, 1), (1.0, 0.45), (1.75, 0)]) * arm * (side == s)
                out -= (p - a - along[:, None] * axis) * w[:, None]
        return out

    # ---------- tape measure ----------
    def tape(self, zone):
        """Plane and mask of a zone's tape line: point, normal, two in-plane axes, vertex mask."""
        lm, x, up = self.lm, np.array([1.0, 0, 0]), np.array([0, 0, 1.0])
        y = np.array([0, 1.0, 0])
        if zone == "lengan":  # drawn on the body's left arm, square to the arm
            a, e = lm["sh"], lm["el"]
            n = (e - a) / np.linalg.norm(e - a)
            u = np.cross(y, n)
            u /= np.linalg.norm(u)
            return a + (e - a) * 0.52, n, u, np.cross(n, u), (self.arm > 0.35) & (self.basis[:, 0] > 0)
        if zone == "peha":
            return np.array([lm["hp"][0], 0, self.thigh_z]), up, x, y, (self.arm < 0.5) & (self.basis[:, 0] > 0.0)
        h = {"dada": lm["chest"], "pinggang": lm["waist"], "pinggul": lm["hip"]}[zone]
        return np.array([0, 0, float(h)]), up, x, y, self.arm < 0.5

    def outline(self, zone, verts):
        p, n, u, v, mask = self.tape(zone)
        if zone == "lengan":  # ride along with the shoulder
            near = mask & (abs((self.basis - p) @ n) < 0.02)
            p = p + (verts[near] - self.basis[near]).mean(0) * [1, 1, 0]
        e = self.edges[mask[self.edges].all(1)]
        d = (verts - p) @ n
        a, b = d[e[:, 0]], d[e[:, 1]]
        cut = a * b < 0
        t = (a[cut] / (a[cut] - b[cut]))[:, None]
        q = verts[e[cut, 0]] * (1 - t) + verts[e[cut, 1]] * t - p
        return hull(np.c_[q @ u, q @ v]), p

    def girth(self, zone, verts):
        h, _ = self.outline(zone, verts)
        return float(np.linalg.norm(h - np.roll(h, 1, 0), axis=1).sum() * 100)

    def solve(self):
        """Scale every zone so shape key 1.0 = FULL_LOSS_CM on the tape."""
        self.move, self.start = {}, {z: self.girth(z, self.basis) for z in ZONES}
        for zone in ZONES:
            f = self.field(zone, self.basis, self.arm)
            lo, hi = 0.0, 0.6
            for _ in range(40):
                mid = (lo + hi) / 2
                if self.start[zone] - self.girth(zone, self.basis + f * mid) < FULL_LOSS_CM[zone]:
                    lo = mid
                else:
                    hi = mid
            self.move[zone] = f * lo

    # ---------- rings ----------
    def ring_points(self, zone, verts):
        """The tape line as evenly turned points, a few mm off the body."""
        h, p = self.outline(zone, verts)
        _, _, u, v, _ = self.tape(zone)
        c = (h.max(0) + h.min(0)) / 2
        nxt, pts = np.roll(h, -1, 0), []
        for i in range(RING_POINTS):
            a = 2 * math.pi * i / RING_POINTS
            r = np.array([math.cos(a), math.sin(a)])
            s = nxt - h
            den = r[0] * s[:, 1] - r[1] * s[:, 0]
            den = np.where(abs(den) < 1e-12, 1e-12, den)
            q = h - c
            dist = (q[:, 0] * s[:, 1] - q[:, 1] * s[:, 0]) / den
            k = (q[:, 0] * r[1] - q[:, 1] * r[0]) / den
            ok = (dist > 0) & (k >= -1e-6) & (k <= 1 + 1e-6)
            pts.append(c + r * (dist[ok].max() + RING_OFFSET))
        pts = np.array(pts)
        for _ in range(2):
            pts = pts * 0.5 + (np.roll(pts, 1, 0) + np.roll(pts, -1, 0)) * 0.25
        return p + pts[:, :1] * u + pts[:, 1:] * v

    def ring_mesh(self, zone, verts):
        _, n, *_ = self.tape(zone)
        line = self.ring_points(zone, verts)
        tangent = np.roll(line, -1, 0) - np.roll(line, 1, 0)
        out = np.cross(tangent, n)
        out /= np.linalg.norm(out, axis=1)[:, None]
        a = np.arange(RING_SIDES) * 2 * math.pi / RING_SIDES
        tube = line[:, None] + RING_RADIUS * (np.cos(a)[None, :, None] * out[:, None] + np.sin(a)[None, :, None] * n)
        return tube.reshape(-1, 3)

    def build(self, body_mat, ring_mat):
        self.solve()
        add_keys(self.obj, self.basis, {z: self.basis + self.move[z] for z in ZONES})
        self.obj.data.materials.clear()
        self.obj.data.materials.append(body_mat)
        idx = np.arange(RING_POINTS * RING_SIDES).reshape(RING_POINTS, RING_SIDES)
        quads = np.stack([idx, np.roll(idx, -1, 0), np.roll(np.roll(idx, -1, 0), -1, 1), np.roll(idx, -1, 1)], -1).reshape(-1, 4)
        self.rings = {}
        for zone in ZONES:
            base = self.ring_mesh(zone, self.basis)
            me = bpy.data.meshes.new(f"Ring_{zone}")
            me.from_pydata(base.tolist(), [], quads.tolist())
            me.shade_smooth()
            me.materials.append(ring_mat)
            obj = bpy.data.objects.new(f"Ring_{zone}", me)
            bpy.context.scene.collection.objects.link(obj)
            add_keys(obj, base, {z: self.ring_mesh(zone, self.basis + self.move[z]) for z in ZONES})
            self.rings[zone] = obj

    def report(self):
        tris = lambda o: sum(len(f.vertices) - 2 for f in o.data.polygons)
        everything = self.basis + sum(self.move.values())
        print(f"[{self.sex}] body {tris(self.obj)} tris, rings {sum(tris(o) for o in self.rings.values())} tris")
        for z in ZONES:
            print(f"  {z:9s} start {self.start[z]:6.1f} cm   key 1.0 {self.girth(z, self.basis + self.move[z]) - self.start[z]:+6.2f} cm"
                  f"   all keys 1.0 {self.girth(z, everything) - self.start[z]:+6.2f} cm")


def add_keys(obj, base, shapes):
    obj.shape_key_add(name="Basis", from_mix=False)
    for zone, co in shapes.items():
        key = obj.shape_key_add(name=f"morph_{zone}", from_mix=False)
        key.slider_min, key.slider_max, key.value = -0.5, 1.0, 0.0
        moved = np.where(abs(co - base) < 1e-6, base, co)
        key.data.foreach_set("co", moved.astype("f4").ravel())


# ---------- materials and export ----------
def materials():
    body = bpy.data.materials.new("Body_Charcoal")
    ring = bpy.data.materials.new("Ring_Yellow")
    for m in (body, ring):
        m.use_backface_culling = True
        if not m.node_tree:  # Blender 4.x
            m.use_nodes = True
    shader = lambda m: next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b, r = shader(body), shader(ring)
    b.inputs["Base Color"].default_value = linear(CHARCOAL)
    b.inputs["Roughness"].default_value = 0.65
    b.inputs["Metallic"].default_value = 0.15
    r.inputs["Base Color"].default_value = linear("#000000")
    r.inputs["Roughness"].default_value = 1.0
    r.inputs["Emission Color"].default_value = linear(YELLOW)
    r.inputs["Emission Strength"].default_value = 1.0
    return body, ring


def export(path):
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", export_yup=True, export_apply=False,
        export_animations=False, export_skins=False, export_cameras=False, export_lights=False,
        export_texcoords=False, export_normals=True,
        export_morph=True, export_morph_normal=False, export_morph_tangent=False,
        export_try_sparse_sk=True,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10,
    )


def check(path):
    """Read the file back and stop with an error if Draco or a shape key went missing."""
    with open(path, "rb") as f:
        head = f.read(20)
        gltf = json.loads(f.read(int.from_bytes(head[12:16], "little")))
    names = [f"morph_{z}" for z in ZONES]
    if "KHR_draco_mesh_compression" not in gltf.get("extensionsUsed", []):
        raise SystemExit(f"{path}: Draco is missing from this Blender build, use the version from blender.org")
    for mesh in gltf["meshes"]:
        if mesh.get("extras", {}).get("targetNames") != names or any(len(p.get("targets", [])) != 5 for p in mesh["primitives"]):
            raise SystemExit(f"{path}: shape keys missing on {mesh['name']}")
    print(f"  checked: {len(gltf['meshes'])} meshes, 5 shape keys each, Draco on")


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    here = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.getcwd()
    out = os.path.abspath(args[args.index("--out") + 1]) if "--out" in args else here
    os.makedirs(out, exist_ok=True)
    for sex in ("female", "male"):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        avatar = Avatar(sex, BASE[sex])
        avatar.build(*materials())
        avatar.report()
        path = os.path.join(out, f"avatar_{sex}.glb")
        export(path)
        print(f"  saved {path} ({os.path.getsize(path) / 1024:.0f} KB)")
        check(path)


# ---------- base meshes: MakeHuman 1.6k-point bodies, CC0 1.0 ----------
# v = points (0.1 mm steps), f = quads, arm = how much each point belongs to an arm,
# lm = joints and tape heights in metres (x to the body's left, y to the back, z up)
BASE = {
    "female": {
        "lm": {
            "sh": [0.1608, -0.0208, 1.2474],
            "el": [0.2426, -0.0251, 1.0311],
            "hp": [0.0955, -0.0156, 0.8151],
            "kn": [0.1057, -0.0482, 0.455],
            "ne": [0.0, 0.0024, 1.3357],
            "chest": 1.148,
            "waist": 0.9448,
            "hip": 0.8064,
        },
        "v": """
c-rk*2Xs|cy8ib$_ofj-LP%)RLI>#(N{E8gP(;c|Xo7$UQUxL^Ep*h-9F(GrU<4x4q<09tO6V;>LXZ+jXlb{c{k`vITx*<p&sno(&CFZxEpyjd_nv#s+56xB|NY<h?VI`L0DV?%wd_V$V-JqvWm%+c
vPZ}305w;wlV@0rL`2JBoKmIbBF`SXf^1Xa<<c-j2_X505)scgfXYAq{O2Qis4AgSOkAiW*HBE_^BbU?<RA-2a0LV80`B7)9%8F_OJB*x02G&oQcA{23%SKBO5E57e@RnzIe?vbiZxgzH_%m5u?55A
5bW{<nedevRyG2~!sk++GyjBCRFGYa%>^e;qM7W)tMVgSNWARBKy;H1YAw#{KgblZNn5Edy`(7OF_|;?%VRW_OjMEEs3(_j8!w;{B@daOG}Mw;7|ALWknJ4l5Vk?oRlaZJN_}K2X2=LBEen|qKaS}{
E&Uh;jiYEO%dJ|{RK)Ppdt|bFudgDBIsH_gqBgS^AUkEXRMc^piXrNRyu!J?bUJ6v#WN&xv>ZIbR}#XEoW*KPk$w8A@)A?hk;D~_;oO}hiIF~Jb~oWF*Z&>P;YW#P-tJ?pyvgtGGmbc^pvLQ1G%y}8
6PCVfHfJs?=omSHST#~^Nj2vETjK!wTaVOsON=+%XA#DEmSLv3-x{qK>C#>$bQjsH(p_cbYkNf;*NtSJEXL2wPdlY`Fed3cR+4RzbTs>-l<F#roMJ2LE@QjoI<8{O2i7P0L)F*%!Wm%Ok1_5gvfRkB
R;hC6rmpG)wOxCw=eoQaX=qeMEP6>DX@kZnZu}re^-Q#5##$qoRp_Zo=|`;9+j1RS@v$ov?bT{2pw{D(go#2QOqVxgfutZo3d#fTyZ9b&@!1?J84abTj3pl15CNH}OYF81FL_n$QeReM1JZGZ_!qT@
7(Bw)&p3s8Y6E^^)h{4at-^I?dM|dUGpHeziP$%Ym-ccQU1TE$$y&T8Zv6zIL_|3$EWWZF!R(9*Qk(U($qx8P14bFbS&Q)b=XiiyxWU(TVjzm>S&ty%Z7b??+%V$4lq4gBd9KE}3h*fq-I46D!t9?w
2_XI_5lK&x2aDLxLvxN9LR{v;CihWP`Q-PjMnU#kaduBr*}`Kxj~+x?HAZofD>=(gNj#48ILTuP*IS5e;J|YpvGM|i8GR08b+G3g>=-vL;tn#<h;igHZ>f09vvfvMgsWCuNd`_ZVjJVhgq!2kU=%sX
W^X;^QI|Q-CDNV5ZWcOQ{p1cuE$N6wke+U@ZurYmIji4tO*H!(m-JItH~e6Q$$j}!cCkw@NQA6&SG6zJyVXKnjM)oU6G%;SWW6NoL8>BqGnjQXr4jG`#EOvfn2p{>afx6g!Hli00lcqova@O^U+INn
N?UD=b2wq`lFF)&S1!I`U%f>%+{0-Z!#-`vDnv^)<2yZ7MoKgJ0!!s8&RcU>?Pk(jGUY3bBq9y9L`LzO09j+j$_8n|`{wY@uUXMc#MM1b)+Ia6&Dp@->BT!USfSGhurF0}rG@&FR(d&(nWL?bjCs-;
vve!?o6Gb>wO5AdC7ivhY**3NRMz~A^%<(mc2`3jH%&{J^|Lre&f9~&<kUQ@REy=YHI?ynlnb(%)k`Nj+FM&yD{NB>iQF=hW%QP5u7P-o)wm+7WULfm6+cBk)PwxZp9?YWWvY&DZ@8>=R!eC@^bApM
v{ZfAy`yzkqGmAjo<Mvx(09n6gQbY=iEENLZGRrYg89o>ThQT`Pa0*UxZH#%54psQ#(6v;dw)-^zmCfCfLZk+rf$Pe{8{;`yi$%mP)5p<B`lQUx>oSHWkmc5q~Q~GXc)T-?19%L3#GJ+deDab@}~4e
MOnxBI*_p=xt<_)QZB|Do;8~?0ymk}x*Rzftr?k}9T!gaZy|~JBeS}f?DCp?%|73vyGb4O1NFm=9jxn0Jd{4vmO#!|M2@jvt}@0mtWG(ykim{C%3PI_b2!LYda@g%I8vmvBWkPg{S8(okM$Uj&)HYQ
@_S_^yyToJA}_2aoVy><c^IN|R7*@jcU47dGru3OACss(&(Q`wa6^riNnB-f-4F*kd!Q=HZY(4fIGP_>=N&4FjXCQflku9WqMc-oP;yha%;DTWQkM)V${fEgRhWU^QcF6KMcc4CaahCeiZhO}NY*n{
temonF%zbG$-ST1Oje(fU1RkEgyAwX|CZHUmKh;B$`HNLtV8w+l>zdxySXt}HBh0>d*tgDI@Fd5hZ>%DO&Y1=cprnMBr~*48!AJls?tVn*AQ%WuaGpo4nyqXerTq;s@odr&)mg~acZ_+VGOlDcQuze
=DX-;`5Qg;ZCR_UsAwIf@^m3}Q!lU#xgxQ$lAW<tPRV`i4``x3mTk=00rE*UR_Qbq!fJg(&(dCI+RDgQ-2>TFyJ~a-pnsTvjqL2Q(u3SlEbk@hF5i-c{EQ0J&+~{QE_V_Gh3P?*>?Wfn!iCf5A)U!W
_1FzU4StQdjo|7U$Qj*P>ay-NBwhEEO3ZZ&X{+ne8C@f4Hxe;h$-wKWEKBKHzJyH$QHk#`mP~eNzkIexrUS?!^4hY;Pmz@$an{FtK7d^jCKdUrL}$01_~}Bobda?@&2euL`)PCukC^AnoGY78DI)w3
RVb4^^pxu}Wh${0NCh$T9o>G8`H0B$CF2*DhdM9c?HN>r0_?U(I>in=qIj$(!Y?z5m${NU{8XDqBOc*A-sO6qksG|pirx}SHS%bJA7k}q-+8lVZ1OTSGnfkG;9Q~Xz#=>gWh9TeYH%gN^oiMgDnLA1
6u?<Lj;jE>E0D)e%(*YI?nU(a%LZdPN^{hoy<+8wn&7--WnmENsCe6C_X?}J3b3t}?#3+?$9r@J<)j9+KFUmW4py!7F!g}hJE^DB2aG`%R8ULx4R&V+>uTXR?;d9yK~4EkzO(M*2qVd0Y(H5_=Be`R
tqVFAE9HSUjGgp<4UN{grsEyH^eaV)n^&cT)W;ll>K;}h0hg`bY7!RU0EWsSGC@sa46A(r-=Q$xp^IrRTEC0={N_2{G-A;iM|s~E-Z_vJtxjB(P~>2;<Y?c{?46ao)8jbm%X8--JsNv;e+AV~8oTEj
v#j^AOFmM&CCfcPP17x~NWIJ1*C9$L7?W7-dPWRYs<6EwPD!}?m>Ev2d2vmR>84xC3UaHD^wNV-#F)gGHlqeQvVx&R$QGl6-YxC)FrqgV{?>PxX#1L1dLj-UpZ<X?mxHX2@eAi?IH&1(L}xL%OZVYR
?1o4=VrVUETu`Ra)o!DzM-n?DY}bi^H+2oUETa&Px{M^kdtPo?zl%BhyiezeTr|#DZk=VPvN@-lt(^%z2i-~5I_??fvC~iK6#cq<tmexC9j)e|BKlJ$yo^m~fKl{@(d2uRxGPVdd_<&`Ar7Ci+Ns2s
7bD$aX0W?`;PF^5s2wwi^*|!zCVpW5+$HYzyZy<nC8<k69Eps^wVWbSOA+%K?1~(!Oo051{`7NK*ah#gP8aDbY{YR<?p}J4eRJ^!ULs;k^X?GpP9Tx(!_Ph(<2t#epsbaZbPe(JqU+@cy3n)ageJ_-
U8?+PJy{x1SLTyV9!MRGN1_ZOCjG^wMq!7fScN!KXJfh5fwR9*hp>Wsh4V6xs<jO7a!q0Ckada}+eIH%O?5z&<tJ~eXthbf6{tF?cs0}Qt7@vUDqH#^MY>w=NEzIr5^iUuUPFwUi#Rob{jiU?_=Eb0
5hlqe(wsY|hN`xd=6!8dniZiVjp5AJdsY`SLNcu>x-&YuOH!fctLEgjgWe;!OB*NCBt^ffe6Zfws%J4XU7c0!{wj~?{v5T`Y<7i%et(eb9KG{kSs}yN!&{6Wt$1D9K7k%~5Z3BvdC}yuQ4(XsS?T5+
_bK}+IqYabFBNY-cV$~gxrezT3F3#Dsts<dH8{atz<%x=(zu6kSrg?m?k=<CA}iEK(iyc=pTlB#BAc)uPt`(ctz+<}R98b$9#`CLS>twO{RQ$8G1AfOhhpT5!E#<kqb+Q%!R+(zh@!9A5u3?l73B&s
x(|KiAdmg{n2djy9FxoWy@&;i+;f(@^xOITd<)}we;Qx+>GBVgX@90ax}s|mw<gb<)8l&lSSxaTGorAO3?s+;lP!zW3kGp55yW#P`l8CjY6tRIC?lv$rfo;3aGPklLHCnJWNsy|*ySE^SCv;@CR#na
;%fX{g;6=+*@OBr8~#+3+WZv6@rtsOXA?ga>C;N_Rg{kB9-s5)_#xzZCp`NVgK<@)URL9ZBiM8GiQk6YSA#tAjEITkQ+0T)2KA~UdnjDI`TmGXk;iUv^RC-G4`6;nIr1?^T$5-1bW24T-DNc3Juesq
6_X0(%Q3T=&4R@AeXh&_&u;@Ryw6n_JhJnZ#bjK!*{x4`-GQN4B*DaLZyBea7zys$UJmyXV}|jFj=H0@)QD8MDC62IcXWBW>Ou5Oqw$t{<T{81{TbRBiB>nSG_v#vW~Bw!d5wO*og`b0rMs>zgU#wh
eyA?XIQkO-XSkv#^j9_P!B$PWfmAilJwdu-ph_ik7owxRKp*frSztKbVhj4l$udfB!2&YLFqNnW(yfn`@+y)$34h&3HgSK{TK2Ll`&&&tdqWw=y~_ujJ4Qa@?z1mds1E&Z1a+gW9MW@Gsp;%uO|1Em
>&mdAfzrkN9+4bB*Jz9N`l{@7Z=tI+4el!SaWvNcu&XP2qnfX~7}QSfMLybTtwII+MXRke<MluPK9o+6aF4Yp!s`9e2vZ*zyYU&`!E$|=oUt46Qr=v~_1P?_bRDkS=@-Oms{9Ev%}g@gI80+755r>I
*V(!rb!`Mbl}^&ym}hiV`yBtAf@BeKGxbQlk>1tfYVAh6y^S*!m36orwSQ>L)tz;gtAITz*T-CMzwhWOvz52}mX6qs&D4>RSc7D>47aWSgqCEmcmHpwi4zBY(UY#$e^N~<W6rPCBt~ZZhMF{0q53as
@+Tbsx9G_&GWB2UNl$s}uk>UCJ^HWpWC+pq_w-~8cYD9<$^T_NdCYG*QBRsG2TK2qp7c_gzw1f9p2WNA7>#Y6oRRjkj(=2Bnwr!92Tdt#{#s95c<6qeI?~R{z?#|_j?GwMv#U1l2xB%@>3#a1^x#f>
qxwQ7>ESY&bIzy6_(+Vl(E%J$4;+;cZSQP#EO5|pJn5d(vgp;vjvyad>#k@fsImH-ZlqRu)w&;J49cEWVl|?<<G(^Rn8wJ;va7FBtzID?pCD##u+uy^%0Y&a4u57aj+MNIvho1ksb#0Qd%lS!sKkA9
ten@m)Ue~ajZsw(P{1F_=ADtk46a8z)FS#Dvg0PQKT0xNhp8DG<S6=buh@}YahKz7HbzULI}s=O<jdw5_DCGF*+RDP*<IXSasSMopModMav`}(&AGvRCFcK<)t-Cs9r)DBWY=Wzj#P4tP<J$5Q6I^5
=I(uBXQ~R8Ddf<mRv+rjaQTv0AAn89+w!)4N}fr^Gl@|iogCnZ=hXz}dM`P4lLT?(FQuBXlfCDs`YJyvX-E4#_^3$v1_t&~kyayDFC^;jVJSSn(oM3yKxe5(#f!sCqZ`$0l#0?RYM|wd*%+fz^m~|Q
G{ZJs7cTC`$LT=4VODZ~YJ^!oqJkc3-{ahXZbZf`tj{U0`&(md4(o<B9)ZSwvFmVis06Et;^k;%v^NH+jI2XN8psLq?!LSdGF;6<Pi?8Xc_-CLwL;b7D~;K!X`c)~y^*|N%1GlurokMgp-I6T&(Hej
JP-FDu6jIgRA@PQdX+wt{*6pG6Sbe?mOOEPDCgWYrL4QP>~q$ZbFTY%9J1GR=C!s8TZ!%+&K|ChL*6$#IzF*dtOR$AbC~N;kxu3$M>9Ria=H6Bo4T$P9cI;WE8W#<?=I>}<@pKs4R?sXZB216<n@qJ
CAe$%)UATvPtI>dE>FQ_;;{>(tWW;yOYFsw{pR9F;_m=`#%Z-23D`g!oWN;3AgAuh_g6{8!wvG=4ZN;bll@+n)slqS;=$lg#OpN-<55s|Ah-3G(b7tqi_%S`n?%b5o^=o}9VQc{JFhp9H>nL*IL9|w
kA)od9Xhnp)Q(!ztLfCIZA8yuI=E}(fe7xx;^iHpcK}CAu%gI&z2#G~XdlV5QZSrMHG?xoN|3(5QTkFx2k_NQpC&KYl)>~-y_kb}9KRu1zYkUCi9W=R>_*P>Wk&#QJ^#;R7c^zQqOB2}t)q-22BYLP
y$0WsB|eu3deHVfTgnk8NI0+c(rdAbE1EzhY${Q7SxdOi`ch9C(0RT}MQ=_QTb}G_>2-+XS#A2gQq-n>%vdvdRcc8vT}DB6-Z%^~GOc0mAzr=7v2Q!4VLsa1qv>-hV2*Jzr-3=a;j4F9_1q7g(_F6?
PruubtXh>^y_CMH9GT;cu1@tVsj6bT1kyEr$%<biN7rEg-l9(VvhI0Q)?-x40`x%PR4*^C*<cJNvv-q@HJB=Vv(!%d$wUm4HPrfZ{4P!&a-0AO!WrtM=f9P0)z8*`i6%bE%VMs-mMp>yU0SyBT21Ej
5<+D&`(P1W@hr?^T|3EAImi)b$Py%BW{HB*l2P0uL)N2%iF!8AT5S%budht!b4)cwniVF+;K7`)`Wi{rN^0VMeLx~ToG+tYr!8M&j80BDU$>vs*WcKk+y{968&!~NQCyR+?3N>}wCC5;Am%rZu0nCn
vNFvmA<O9vU(kz5b^+Bv1*w*J&j_Y|TqEMfbJmlnW~LLJS%_85&G5S^MT+}=n6tzE&nd_rufATRW!;kw&Q>8|s)`z8vp*kVd~W{%Um0cfnS0yxARH-{;`P;IGy8~tN&oKjQQp6)Bj@QAT|{;+Hj-~s
e^X16iHv`hmIRsK;$N>OK;*w%P4ZCq7d@$G|9fgO*;@E-R1=$S_#0{>Pq+E}MNO(nfxKh?D|+&QbLijIlVYxv-}U7Gsh-R=PW+9Y^e&$KyPo9h$?^tut?OR9a+l<K1^lC$a@#nJ|E?*C>eqTQ!t5u#
wH;lJx$<8jv6nj
""",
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
        "lm": {
            "sh": [0.2092, -0.0112, 1.3542],
            "el": [0.2891, -0.0083, 1.1191],
            "hp": [0.1165, 0.0211, 0.9079],
            "kn": [0.1198, -0.0201, 0.4874],
            "ne": [0.0, -0.0038, 1.4642],
            "chest": 1.2515,
            "waist": 1.0418,
            "hip": 0.899,
        },
        "v": """
c-rk*2Xs``*52pdnKTH5PG~{EPz0ofE;WFF6zL)$5I}-R2Qf&Ck0Me8i4+MPq(kUZ1*Axqp3nmZ2!Vu>keRvneE&B**Yf$+@6+|#T5m1G8es0dbIv|{e`W8<7Np=be59xtat(*z;{UHBpA?dsl3OMq
LL5?BvP*M;c4H;)E|NPqiyN4TJt!rwij6E%OEQseYt)u@e7?R6L1Ed7V$xP7qpmzdajtM5f#ya8%40aBKQ1E;Z%7gDRiB?w62SfT^Vy?lE_=}eZ^{~3hK0JL)KO~?1q*RFkHyH8_hcF)d(Ig5BCnjs
t8xtGrKIGN8gc}y5G<#WUoPWYRFR?LLKW`NP&!Gnt|WCO9Er$4Cr0o&9-<YaSF!-6_!))eyj_z~Pd83tKN9T%MlB3SH&sOf7)>djEt;pg1P8*f#TY5$q`R(;Wjs$Cl})lrpcKJX1V}k)ifhQhob;B_
2v=D&AdI*ybG!}>WCzOf*%IPG3keaYyd(J~61$~^xUmSUrLy?T9%NMowbtF#0eQ_{EMG{liuA0IIsDub#{xS-9;ya*Pnl~MkZCxH)-p^F(uGxL$&Fi*1<#$c^ef0jFC$V$S(Ee<>{UVL30DzusToGH
N^!-@SedVjIN~J5tz;^5xE#H>&T-j|2)HCw=Bf?Gc=v3*%hOJ!*voLuXNKohM=MWzXIJfUuQ59-ZGUB)R{qZH)*SS7bif5`n)2ATEYllQ4ZTXm>rJvx57RX;LS07^*5S64mshY8DUyU_=D(i|mwc+4
q%v<CF%|DJo6*iSNWeo~MfZ_M`ZL%@8lo`?X?i_Yv#NPBJm@1QBt(rhN;6Yu@Rh`4H!GiC;*ebyqmabl9(Nfn5%P-EAtqCGHEAgwr5W*BOZw}6(p27+H{?q_f^~UYddh7(fLOZ4I1V60z9X{Mp}j0Y
Gg*ids-Ps}Hj$HxCx{|eQxMNc+<1nDtl(xM^C2`I;0S_Py;r0nt5}iv*iJr0$X%Sm+j5pTJVC^rK}orao{YH=QS2sr0%QvwafKA_kqLj<MOIWMJ~UAuL`>g=ul&U8zQoOKoq{{WY$>i)ND_$g?_M&d
9benXtVFy(F1f`s+(i-Iuf|t-a&I{^uf!BEOa3wtdB|d$>xS@ZB}vCqz6&BB^N<m#M6ZwdQ3DDyb57nBK9xg?kxhQoiJX#`k@)chcTs@I_o6!+_mr0r`bZG}v^Hlkn$sxb-`99mcQ-1z9$=^rmcd3R
$8oE;ox}Lr9HXA-66yi*TO8N)GAz^U5bc=ks;Ii_C{;k!mJ#{`EL9~D&c9FDIb;#fJCzzTA0?!gc@EF<jTEu3Ac3qiRG2ifA0xytBvMA|Ti7p|`i1Ic`-(Oc?&z&ATCvuJB~H4@Yf_k)@--%6o<w1q
JxUG07#v5ed`Nyq7!z6JBlrp@^jzsBqhyb6iqZH1m1Ml}F+y=q8lyYPNh?$(f4fLabq?*Rb2qZIm2<@6HfCRlfdQ@vqCndn)oi1Kgj&ap;W~=DHCMwV!3s2k>`S_(5l^k#fzo=kQP)_7OKJzTBHanr
S;*#e+39KGxQ`}OU*MGVMs?YTM$(-z+~l>qdIZ`S6EGArQHmV));OE^tL;)*k0p*Tqpr0HWt|7raQ&9_6F<hEK&{;`r_>{T#5GiI`q-?V@RNVtb2s&99oLqZKM$z2HZ}6EKjrj!HN;9&!|XDS7Oeat
d`acHMYNV6qkQ@Q;{3#2W-kS!B$gPyOxA4U%7*fh&b;4)I$D8fijr`-Ld`UZu){=F7FO<is)R-TolbndB{#4hBgx1>GU5qO6>dL6PO&hXo)jd9$jIV!4U21MaKHL|vWE1ft~Qh{vJ)N9ReGw`IH)_w
M7m5XqNF=dzl51eK~_fDki0HOHdbfN;>kfppSZ^w-$!X_A}2A83^~ai_OhaR)oC2S9&#i=RxyI%<Vqa8jOxYgWZHL7&N#xDhuBr<fJKZX`>=d2OZ7=)FqSJk*%+Rwj9ApJ7WQO}!)#<Vj!9RZXrG-X
Pl@JdNTfn#P)~MH=~J1Nukk6dm#(~3Nx=o?xgBfYR4(w@Yj9FIZo`9ba36D|5w;KwJ)|S`<^{qfo}5^!>*Au(9fNRB&vCqqNPg;&9gFj<+xtcmhEl2GFjak_?&=lP<)TDeR`&pPll)#_&%p%qWA&ai
)M-|jPa=HvU^_3JCKcO!OJY3ws6<aIRIzXQ0>hZaF0w#2p(?Q%E568qzPgP)*4bY*cC6F6jjmF{HP~_06X#g#UZ$MR4%SL-82#)@`i1+687T`rYox3>R67k5T~!->RCUs!>TNVoQ`J$KqKiubYIz}C
#7%jVPFH|Bl!xv;0T1*K)T|7u>@Zoue2#IGYm!HuRP&KjjTF-kk}>kJ1gW;HaAQgKcTz*ba9fYJFEdjWr5{zf5%1lnLO(%ws^<q1%w0Z3EO~H{sLY{$z-Btob|UsLW~;Br*cI%UK2%d!myK9R<;ftL
iZYJ6avSxCt#+~&@5y$m{Wbj)Jtc(b$-!P|BJrA=Jxdd+WgwN?gO<c*9%^eo_CaZ^-c9=2DZUn~X5>^XwZ1YPvI4Of#(Gtx_P$DID#<vra*cGZ*Mc2T9`Z4Sm3x84WX37t!yxX{P?MhILP1`45jP<!
H&qb0!nN)qlsK;^+sK7=d^IP#iqIh*p(xK#h<*|(Kk#*q?CXMaWSX~Qy3Yt_%0u$l<hr+c^)!7f8{egolMl&?97M01Zg!V$l|y-W*Q+k6>>GXAD{4HZ|3BmXl609QBHxSdr`%J-8=;%sVH!4B0~k#u
xs)*!i|x}s`DB{9hZ*)NPgV1}k!tt0X3{tENfo&+B~(}Gs@lmI&q$v$da;_Qll1qPqGF_*j+Z_ByRwmr9z5$X_M?5+>mIhs)4Se5qESjh$vCY~V7HNzoq)z1OjbpuKKzuwUSPOjP#z1bxBTK*=R0VH
rNrPJ;>l%4$@`cnLyZY~mPAWciJ%%@K&&0b`qre@hN-^rA~c+u{;5=>BaXEvNrD7pmn>$-5husV-R0P<%gb7-T(Rft>DQfDheYP&3}*Sn5&?#>TKBiv7n#-V&(%ckwoOk(sQJuFGs>vVc1bE-Q@N}@
wGY^xqzt|47P7e0=^Yx)96LSdsJe=KA7lTy8=Z*;H<Hy9*<g=iH$70UkhR{bK1Br^IHsE6lp0U;mX-r%Yq{Y50b6lEXX3hKGWJmFY<(iErq47~aXkTk_6ZF`e*NPi0!7ZN-6}};)MXs^-T5WZm@lxy
@jg4u&C*G?QgO(IZe&(}qXRX&1*YS3IjS2F)%%Iu0Akc6sw<IC*T{<iuIexS9S^{KXfNKv)Lbl)Z`t>hm5a=_hbVKQfE7p_7nS1VSvE$I#OwLlEj=fD9uTAXh{L?(;w46sOpgkb(bVW4xrafd79k%8
%LpQ|F?o{-FRKH|)huLKATyPVIe49w_P*OH8|WcRs0ACC$4%@a64(`7CsNL;FZC$8bZzz=1F8Ipx*xQRkomTcG&MToj7+g}vwzrXlwvm@?X5G8P|@<Luki}!9$QCBH#NnMW{)(Q`m;u*>nm1WHD8r5
MtE|ovC5+yRz1~BwN<56TLh{H*8B2I2dY?NbUoN>tB-JAwMQ1U9&0%Tgz;*sTwrIk2=A)*8PN<xtClj<o@ZY)1~Gs6Y^S5IJhIB^6ZS&2&wj`nE~2vfaN<d0c9zOuzbvxF%8*v-h!tj5usb^X^9f&B
ld(q{(77F)`lh3h@ur+HbCW&e?Xu=^iLi<}%E>pb7@c1>a*FHDp8Xqhh-atTpa=NeqH2Ast83pEGgzIi(#X7M^>c(;p}ymk`-Q`-fB?r)&oez<{-O)W5*5y<_OUB1sItg-diG?xVl=kPdcBCd=T!OB
YQ{1^ax1sQ>7MNHcN0@0#f)w8gngzd%jK@#iR$)L2$I<kek*<CbyRh9Vf{`}<#x+Fy$${@Cpw`&_3l+x^?OddkEs7M<RFHSNl~&3TVxQGR1=3MsA)I((rN`}ag}%~;~F~u0e<o@-%p`8C6I&Zn4=#N
L80{g((D~dQ}e=z&<4a<9XYOxu{$cocV&pd0%%O+*JSTfiRuxj+Y!y->~Bi3lRC{E&v4E;;zb@>s@K`$pQS>Da>gvde3WH}RGi9Qly$p6HW%cM<=9u$!iVfKDszVl{KPGN7z25yE?qEG-X?Co<kdI0
dp%b5J`rA;eM?17)J-@`bmV$Hc%n#|L98_7C%)s1w2d>!W=_@1(S>LHNOI^<a<3p?x!9)#zr0qE>lGwJ+hZRYSB&TI&Kr&CqJzZyeS=9)di-*l@gwKi)k;J5gg$hz0J=aH&d2BQ2H*QLQ$C!`9`js^
>|=M&$u(8J(6h1J^iCqB9C22v(`}70<5ikor~-75kyp;>C9068uS&I}r31PC5nTE;V}NHmYICNVW;C#i_;qI`i_1}JVGa~y$1z6+*pc$kt}IFBWU;L&_H>;DC$n(_6F4=GksUq>)_3+tlHcgyStsuy
R27p|I#3QsE?rvk(w!S~rOpz=D~a|-9H-v+8Xf2stEu-x)oMLW0_<2hB5wIos10ak)n|2A5|445(WlyD$(FUm&KHdOI6H|E#BxcUz#g*(lGqo5S<1s4T|+jh;y8$_x{Z2lhU1RCPJL<(L3uUBsLPmJ
s&aM@{Ya8@b#-0)8y>u)dl-w6%U+BY&OWYK3?_4*8hH?dQho*GgN*ys$kUv-9=x1Cy&4!q-|#iNsJG1xRO-BFtoO3_j6*h+Vf2^Y)=*=CzGpAdlUSvL$PItPaBSkVQI&H^ReZ>`!pV&J`YLt50q3p-
zN6U1-BHDGM0aq7t0BfZ^Fd}hHS&hvN%6QMt+H4sv*<5XSmiYD>}ojV_x+=>F%zTgf7L-sTEFif_oxW}tb=%2`QP)8R80TbK@M2?<lpZh2Y$mrR@+XV)MWSLb&q8-=%stS;KcmL+#`|w<8<p62Pq)a
{zD$}8N2Iof9D|$sg-~0At$tjzx9wLPWON7A-$!-uRLTf@Bir`|63kX>^B@_ko@T%zvUmM`+XxsT03jGuKE3#?sX31XWz*G4_sr9c>#U!_s(&NtB=N7M*@EFjwSFqM^_cA_vzZy(>{3j<&5-+QC>gO
KymXmQ;h7c7;>Wmt2>nVnpmqERWpI^5zR=Z$xTkF9ys{#cDhbkPJb@ycsvo&%)CoSC@B*V#Gbw=BkxLHonZfX0bh{|Bk_f7)Ol5J%+Sk?`}Sl7P$8rq6)i-4gBr-giLj1TCyz#R_Yj_V7arjRXaBcQ
i;;T$!$O!DB`vJ2L@!m}?2d3*M0B^3m7L2qAebvY(``6WK4u&q>V?Uv*n@>+O##Wt=NfQE59WMYifZ)`*Rhzs;{8^4sG81Mv7g?d3S)=LPb6%Tcuvpf<P(`lJ~fA*IYcTFr^&d4tZEtSeh8H_A4)f*
$tSokdx)$LtsYWH-B4SpH1*UjHCzvon@&H~OAaGW?~oyK3`eP+Vf4fORE@#%%=(CI4nY_`$5CU7TB+x$+&a)GZ7<SQFvF;#otS1u<C>kQi#l3hgMCLgb(EH6?#kwORsss??apBLW*o&j{h8IvsFaz9
wRc)a@R8lf5vy8TSM8nnUinEOonXEqQ7RSw?tR8Z#mU4u>v7K<lk{KIL2ItGCPxSQXT>61&R8IR#`ih~d5nGOgN-6aO%<aSs{nNcZPZNXSskS7QIT$n!_1m;4o|2aJF|zS<;phq$%braje(D|<m`<y
>P>2ae{v)77%tt<m5c1%gf><pHhNmiBv($U%P21fe_=}I_f{2atd*Ww(pno_+uW6T$?9+Qwm!&gY`qp7YW8w{W+!@Hcs6EsvKkhwsn2@y+b+*`&qUW0Yh}SM_C0HnRnI!=xt!U>3Jht&**t`bIMV)x
7^oxTh}X07oO-FKr@5&?Pw@^~O9U1Z&EL`sGSm#rMJ%?^3s2Ft){|Rn**gT$zfZ&a?XR!i0`GU7o2VVJe8tE~OqKJPBtK%NJ^1A}V^icUX)IB89T^~zMCIGkh1wCuo?;;HHT3?51m54SO(Gx0k(Yaw
#vCf=b^RFaxZ5J`u!61>&wuO7MjVjIRG<m+fuvhyr90Qz#Z|{iD?0(>WTC8)+0>&5`zk(>NwS|$ek{A}Bkb`i^OHXzntpSG9Oy}9o=%R0(QofjDaNy>8&6hDmRr1M(*=M%)<7A_IG0La`fs!ygCAwM
oRY58zsXdm-7<>m*-kpj0cLeCciJYMxcdq{iwqq@UbUA-l5Dr3HumS;I`ouoIu-{RcW3J4>oQV*g_9D&)x+5lzGYsgF4sj5vo~hy`POmgBQn<48pysS%28Lp0fkmZ3QD`)H43|TS(U6ap5m@P*0w?y
Z%4{<`tLmXm~L&8!*jIvw}FLJQzVLmr;Y?z%WmqN9xnZ;0L|%gEAW(D_x=vE9nU+1s!&1>F%O4Om@d7PDw2Y=A(PNSzQ#OiSQd7n?A)mh59q>sbYYc2l%Gaz6=Oe^UgUpnnaixVm9E&V{kcX8USmhP
lzYr$=et8vF@)OUKyP-Y$9aFEOl5B}udp967|7~eqJtem`LyF!GCREleL$~5tZ_oStQh%DFGU7o)I*(WN3r9-s5j7Q#>o?0bVum@>MuI|dZSv$)Fe7e+suJkhdc>SFB(w5?>W!q&zyMZM<(4lfjS%@
wp^5h?1gt>FYa;%xkEnq$t1I^lt*9LN_;<l)<y{xs<xhD?qt7sk$i57&k#vXU6k&FH?xo9b3W!lJpfPj2E9M2Ki#AynOMyqT0by6{agbBd>uE_KFIZ<U024klUs(B0cTK+XfXePf1E^n>GLl;NV5KY
|Cna3!awUEW&f-Gk&fm+J4lev8T|V_<m7KSNRteI<Ai5~-S}7TQCP?SLH9U?NvWUu{^B4ZvLJoff5<~}NuA&Ekbap>e&rz>GT-@?hfHvN{-=lhk9$al{r@{iE#puB_$~jiYSgfXNQ_^?^97lS*}Tr-
BY*XcTmQf{g4JFl4u9_)ioQ_{{mnA+i+8Mr*EzOkU&b7r#&hgb<4{?rIge+$?{5qKL56!00@|l1xhC3oIU^@?DviMZ0e1R#F#
""",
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
