"""WDT Check-in: turns the two clothed models into the moving bodies for BodyProgressViewer.

Run:  blender --background --python process_avatars.py
      blender --background --python process_avatars.py -- --in assets --out some/folder

Reads assets/base_male.glb and assets/base_female.glb, writes avatar_male.glb and avatar_female.glb
(Draco compressed). No body is made here: the script only recolours, joins and resizes what it reads.

Each result holds:
  Body            the whole figure as one matt charcoal mesh, metres, feet on the floor
  Ring_<zone>     glowing yellow tape ring for dada, lengan, pinggang, pinggul, peha
Every mesh has the same shape keys, in this order:
  Basis (starting size), morph_dada, morph_lengan, morph_pinggang, morph_pinggul, morph_peha

1.0 on a shape key (the leanest) takes exactly FULL_LOSS_CM off that zone. The script measures the
clothes the way a tape does (convex outline of the slice) and solves for it, so "-4.6 cm" in the app
is -4.6 cm on the model. Keep FULL_LOSS_CM equal to DEFAULT_MAX_LOSS in BodyProgressViewer.tsx.
"""
import json
import math
import os
import sys

import bpy  # first: it makes bmesh available
import bmesh
import numpy as np

ZONES = ["dada", "lengan", "pinggang", "pinggul", "peha"]
FULL_LOSS_CM = {"dada": 12.0, "lengan": 6.0, "pinggang": 18.0, "pinggul": 15.0, "peha": 10.0}
# height bands as a share of the model's height; the ring sits in the middle of its band
BANDS = {"dada": (0.68, 0.78), "lengan": (0.56, 0.74), "pinggang": (0.52, 0.64), "pinggul": (0.42, 0.52), "peha": (0.28, 0.42)}
CHARCOAL, YELLOW = "#1E1E22", "#FFD600"
ROUGHNESS, METALLIC = 0.78, 0.05
RING_OFFSET, RING_RADIUS = 0.006, 0.0032  # metres
RING_POINTS, RING_SIDES = 56, 6
SMOOTH_BELOW = 3000  # clothes with fewer points than this get one round of smoothing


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


# ---------- body ----------
class Avatar:
    def __init__(self, sex, path):
        self.sex = sex
        self.obj = self._load(path)
        self.basis = self._coords(self.obj)
        me = self.obj.data
        ed = np.empty(len(me.edges) * 2, "i4")
        me.edges.foreach_get("vertices", ed)
        self.edges = ed.reshape(-1, 2)
        self.island = self._islands()
        self._landmarks()

    @staticmethod
    def _load(path):
        """Every mesh in the file, welded, smoothed where it is coarse, joined into one."""
        bpy.ops.import_scene.gltf(filepath=path)
        parts = [o for o in bpy.context.scene.objects if o.type == "MESH"]
        bm = bmesh.new()
        for o in parts:
            one = bmesh.new()
            one.from_mesh(o.data)
            one.transform(o.matrix_world)
            bmesh.ops.remove_doubles(one, verts=one.verts, dist=1e-5)
            bmesh.ops.join_triangles(one, faces=one.faces, angle_face_threshold=0.7, angle_shape_threshold=0.7)
            me = bpy.data.meshes.new("part")
            one.to_mesh(me)
            one.free()
            if len(me.vertices) < SMOOTH_BELOW and not any(k in o.name for k in ("shoe", "HeadAndHands")):
                tmp = bpy.data.objects.new("part", me)
                bpy.context.scene.collection.objects.link(tmp)
                mod = tmp.modifiers.new("Subdivision", "SUBSURF")
                mod.levels = mod.render_levels = 1
                me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
                bpy.data.objects.remove(tmp)
            bm.from_mesh(me)
        for o in list(bpy.context.scene.objects):
            bpy.data.objects.remove(o)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new("Body")
        bm.to_mesh(me)
        bm.free()
        me.materials.clear()
        for a in [a.name for a in me.attributes if not a.is_internal and not a.is_required and a.name not in ("position",)]:
            if a in me.attributes and a not in ("sharp_face", "material_index"):
                me.attributes.remove(me.attributes[a])
        me.shade_smooth()
        obj = bpy.data.objects.new("Body", me)
        bpy.context.scene.collection.objects.link(obj)
        return obj

    @staticmethod
    def _coords(obj):
        a = np.empty(len(obj.data.vertices) * 3, "f4")
        obj.data.vertices.foreach_get("co", a)
        return a.reshape(-1, 3).astype(float)

    def _islands(self, keep=None):
        """A number per point: points joined by edges share it."""
        n = len(self.basis)
        label = np.arange(n)
        e = self.edges if keep is None else self.edges[keep[self.edges].all(1)]
        while True:
            low = np.minimum(label[e[:, 0]], label[e[:, 1]])
            new = label.copy()
            np.minimum.at(new, e[:, 0], low)
            np.minimum.at(new, e[:, 1], low)
            new = new[new]
            if (new == label).all():
                return label
            label = new

    def _slice(self, h, mask=None):
        """Points where the figure crosses height h."""
        z = self.basis[:, 2] - h
        e = self.edges if mask is None else self.edges[mask[self.edges].all(1)]
        a, b = z[e[:, 0]], z[e[:, 1]]
        cut = a * b < 0
        t = (a[cut] / (a[cut] - b[cut]))[:, None]
        return self.basis[e[cut, 0]] * (1 - t) + self.basis[e[cut, 1]] * t

    def _landmarks(self):
        """Finds armpit, arm line, legs and trunk from the shape itself, so any A-pose model works."""
        p, z = self.basis, self.basis[:, 2]
        H = self.height = z.max() - z.min()
        mid = lambda zone: H * sum(BANDS[zone]) / 2
        self.chest, self.waist, self.hip, self.thigh_z = (mid(k) for k in ("dada", "pinggang", "pinggul", "peha"))
        self.neck = 0.855 * H
        # armpit: the highest place with open air between trunk and sleeve
        pit, line = None, []
        for h in np.arange(0.80, 0.50, -0.004) * H:
            q = self._slice(h)
            q = q[q[:, 0] > 0.06]
            x = np.sort(q[:, 0])
            gap = np.diff(x)
            if len(gap) and gap.max() > 0.022:
                at = x[gap.argmax()] + gap.max() / 2
                pit = np.array([at, h]) if pit is None else pit
                arm = q[q[:, 0] > at]
                line.append([(arm[:, 0].min() + arm[:, 0].max()) / 2, (arm[:, 1].min() + arm[:, 1].max()) / 2, h])
            elif pit is not None:
                break
        if pit is None:
            raise SystemExit(f"[{self.sex}] arms touch the body, the model has to stand in an A-pose")
        # the chest tape runs just under the arms
        self.chest = float(np.clip(pit[1] - 0.02, BANDS["dada"][0] * H, self.chest))
        line = np.array(line[2:max(8, int(len(line) * 0.6))])
        axis = np.linalg.svd(line - line.mean(0))[2][0]
        axis *= np.sign(axis[0])
        flat = np.array([axis[0], axis[2]]) / np.hypot(axis[0], axis[2])
        # an arm is everything past a cut through the armpit, square to the arm, that hangs together
        past = (np.c_[abs(p[:, 0]), z] - pit) @ flat
        part = self._islands(past > 0)
        far = np.zeros(len(p), bool)
        for i in np.unique(part[past > 0.10]):
            here = part == i
            if abs(p[here, 0]).max() > pit[0] + 0.25:
                far |= here & (past > 0)
        self.arm = smoothstep(0.0, 0.09, past) * far
        along = (line - np.array([pit[0], 0, pit[1]])) @ np.array([flat[0], 0, flat[1]])
        start = line[0] - axis * (along[0] + 0.02)
        cloth = far & (past < np.percentile(past[far], 99))
        reach = past[cloth].max()
        self.shoulder, self.elbow = start, start + axis * reach * 0.46
        # legs
        self.crotch = next(h for h in np.arange(0.52, 0.35, -0.004) * H
                           if not (abs(self._slice(h, self.arm == 0)[:, 0]) < 0.012).any())
        def leg(h):
            q = self._slice(h, self.arm == 0)
            q = q[q[:, 0] > 0]
            return np.array([(q[:, 0].min() + q[:, 0].max()) / 2, (q[:, 1].min() + q[:, 1].max()) / 2, h])
        self.leg_top, self.knee = leg(min(self.thigh_z, self.crotch - 0.03)), leg(0.27 * H)
        # tops hang around the trunk, also below the crotch; pants go with each leg
        self.top = np.zeros(len(p), bool)
        for i in np.unique(self.island):
            here = self.island == i
            if z[here].max() > 0.72 * H:
                self.top |= here
        # front and back of the trunk per height
        self.zs = np.linspace(0, z.max(), 90)
        lo, hi = [], []
        for h in self.zs:
            y = p[(abs(z - h) < 0.03) & (self.arm < 0.3), 1]
            lo.append(y.min() if len(y) else 0.0)
            hi.append(y.max() if len(y) else 0.0)
        k = np.ones(7) / 7
        smooth = lambda a: np.convolve(np.pad(a, 3, mode="edge"), k, "valid")
        self.y_front, self.y_back = smooth(np.array(lo)), smooth(np.array(hi))

    # ---------- the five size changes ----------
    def field(self, zone):
        """Movement of every point for one zone, before scaling: strongest at its own ring, fading
        smoothly to nothing at the rings above and below, so one number never changes another."""
        p, arm, z = self.basis, self.arm, self.basis[:, 2]
        out = np.zeros_like(p)
        side = np.where(p[:, 0] >= 0, 1.0, -1.0)
        yf, yb = np.interp(z, self.zs, self.y_front), np.interp(z, self.zs, self.y_back)
        leg_x = np.interp(z, [self.knee[2], self.leg_top[2]], [self.knee[0], self.leg_top[0]])
        if zone in ("dada", "pinggang", "pinggul"):
            knots, share_front, share_back = {
                "dada": ([(self.waist, 0), (self.chest, 1), (self.neck, 0)], 1.10, 0.75),
                # the belly goes flat from the front, the sides follow, the back hardly moves
                "pinggang": ([(self.hip, 0), (self.waist, 1), (self.chest, 0)], 1.75, 0.35),
                "pinggul": ([(self.thigh_z, 0), (self.hip, 1), (self.waist, 0)], 1.00, 1.15),
            }[zone]
            w = bump(z, knots) * (1 - arm)
            d = p[:, 1] - (yb + (yf - yb) * 0.42)
            depth = share_front + (share_back - share_front) * smoothstep(-0.05, 0.05, d)
            out[:, 0] = -p[:, 0] * w
            out[:, 1] = -d * w * depth
            if zone == "dada":  # shoulders come in with the chest, the whole arm moves as one piece
                out[:, 0] -= side * arm * self.shoulder[0] * 0.62
        elif zone == "peha":
            w = bump(z, [(self.knee[2] * 0.6, 0), (self.knee[2], 0.40), (self.thigh_z, 1), (self.hip, 0)]) * (1 - arm)
            out[:, 0] = -(p[:, 0] - side * leg_x) * w * smoothstep(0.0, 0.03, abs(p[:, 0]))
            out[:, 1] = -(p[:, 1] - (yb + yf) / 2) * w
            out[self.top] = 0
        else:  # lengan
            for s in (1.0, -1.0):
                a, e = self.shoulder * [s, 1, 1], self.elbow * [s, 1, 1]
                axis = (e - a) / np.linalg.norm(e - a)
                along = (p - a) @ axis
                u = along / np.linalg.norm(e - a)
                w = bump(u, [(-0.25, 0), (0.52, 1), (1.0, 0.55), (1.7, 0)]) * arm * (side == s)
                out -= (p - a - along[:, None] * axis) * w[:, None]
        return out

    # ---------- tape measure ----------
    def tape(self, zone):
        """Plane and mask of a zone's tape line: point, normal, two in-plane axes, vertex mask."""
        x, y, up = np.eye(3)
        if zone == "lengan":  # drawn on the body's left arm, square to the arm
            a, e = self.shoulder, self.elbow
            n = (e - a) / np.linalg.norm(e - a)
            u = np.cross(y, n)
            u /= np.linalg.norm(u)
            return a + (e - a) * 0.52, n, u, np.cross(n, u), (self.arm > 0.35) & (self.basis[:, 0] > 0)
        if zone == "peha":
            return np.array([self.leg_top[0], self.leg_top[1], self.thigh_z]), up, x, y, (self.arm < 0.5) & (self.basis[:, 0] > 0) & ~self.top
        h = {"dada": self.chest, "pinggang": self.waist, "pinggul": self.hip}[zone]
        return np.array([0, 0, h]), up, x, y, self.arm == 0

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
            f = self.field(zone)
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
        if not m.node_tree:  # Blender 4.x
            m.use_nodes = True
    body.use_backface_culling = False  # you can look into a sleeve
    ring.use_backface_culling = True
    shader = lambda m: next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b, r = shader(body), shader(ring)
    b.inputs["Base Color"].default_value = linear(CHARCOAL)
    b.inputs["Roughness"].default_value = ROUGHNESS
    b.inputs["Metallic"].default_value = METALLIC
    r.inputs["Base Color"].default_value = linear("#000000")
    r.inputs["Roughness"].default_value = 1.0
    r.inputs["Emission Color"].default_value = linear(YELLOW)
    r.inputs["Emission Strength"].default_value = 1.0
    return body, ring


def export(path, draco=True):
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", export_yup=True, export_apply=False,
        export_animations=False, export_skins=False, export_cameras=False, export_lights=False,
        export_texcoords=False, export_normals=True,
        export_morph=True, export_morph_normal=False, export_morph_tangent=False,
        export_try_sparse_sk=True,
        export_draco_mesh_compression_enable=draco, export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14, export_draco_normal_quantization=10,
    )


def check(path, draco=True):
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
    print(f"  checked: {len(gltf['meshes'])} meshes, 5 shape keys each{', Draco on' if draco else ''}")


def main():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    here = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else os.getcwd()
    option = lambda name, other: os.path.abspath(args[args.index(name) + 1]) if name in args else other
    source, out = option("--in", os.path.join(here, "assets")), option("--out", here)
    os.makedirs(out, exist_ok=True)
    for sex in ("male", "female"):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        avatar = Avatar(sex, os.path.join(source, f"base_{sex}.glb"))
        avatar.build(*materials())
        avatar.report()
        path = os.path.join(out, f"avatar_{sex}.glb")
        export(path, draco="--no-draco" not in args)
        check(path, draco="--no-draco" not in args)
        print(f"  {path}  {os.path.getsize(path) / 1024:.0f} KB")


if __name__ == "__main__":
    main()
