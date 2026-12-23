"""WDT Check-in: makes the two clothed starting models for process_avatars.py.

Needs the free MPFB add-on (MakeHuman for Blender) and three of its free clothes packs:
makehuman_system_assets, shirts02 and pants01 (static.makehumancommunity.org/assets/assetpacks.html).

Run:  blender --background --python make_base_models.py -- --clothes path/to/data/clothes

Writes assets/base_male.glb and assets/base_female.glb: an A-pose figure, a little heavier than
average, in a long-sleeve top, full-length pants and sneakers. Everything under the clothes is
deleted. Only the head (plain, no face), the hands and the clothes are left.
"""
import importlib
import os
import sys

import bpy
import bmesh
import mathutils
from mathutils.bvhtree import BVHTree
import numpy as np

LOOKS = {
    "male": {
        "shape": dict(gender=1.0, age=0.5, muscle=0.48, weight=0.90, proportions=0.5, height=0.55),
        "belly": {"stomach/stomach-pregnant-incr": 0.50, "torso/measure-waist-circ-incr": 0.35, "torso/torso-vshape-decr": 0.30},
        "hem": 0.452,  # where the top ends, as a share of the height
        "clothes": {"male_casualsuit02": 0.004, "shoes05": 0.0},
    },
    "female": {
        "shape": dict(gender=0.0, age=0.5, muscle=0.42, weight=0.88, proportions=0.5, height=0.62, cupsize=0.30, firmness=0.6),
        "belly": {"stomach/stomach-pregnant-incr": 0.36, "torso/measure-waist-circ-incr": 0.35, "torso/measure-hips-circ-incr": 0.25},
        "hem": 0.425,
        "clothes": {"janexx_old_female_sweater": 0.007, "toigo_wool_pants": 0.006, "shoes05": 0.0},
    },
}


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def coords(obj):
    a = np.empty(len(obj.data.vertices) * 3, "f4")
    obj.data.vertices.foreach_get("co", a)
    return a.reshape(-1, 3).astype(float)


def relax(bm, co, weight, rounds):
    """Even out bumps where weight is above 0."""
    nb = [[e.other_vert(v).index for e in v.link_edges] for v in bm.verts]
    for _ in range(rounds):
        avg = np.array([co[n].mean(0) if n else c for n, c in zip(nb, co)])
        co = co + (avg - co) * weight[:, None] * 0.5
    return co


def frozen(obj):
    """The mesh as it looks now, with sizes and fitting applied and nothing hidden left over."""
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    me.transform(obj.matrix_world)
    new = bpy.data.objects.new(obj.name, me)
    bpy.context.scene.collection.objects.link(new)
    return new


def plain_head(co, neck_z):
    """One smooth surface instead of a face: the distance from the head's middle as a soft curve."""
    head = co[:, 2] > neck_z + 0.02
    middle = np.array([0, co[co[:, 2] > neck_z + 0.10, 1].mean(), co[head, 2].max() - 0.115])
    d = co - middle
    r = np.linalg.norm(d, axis=1)
    x, y, z = (d / r[:, None]).T
    terms = np.stack([x ** i * y ** j * z ** k for i in (0, 2, 4, 6) for j in range(7) for k in range(7) if i + j + k <= 5], 1)
    fit = head & (z > -0.86)
    for _ in range(3):  # the second and third time without ears, nose and eye sockets
        curve = terms @ np.linalg.lstsq(terms[fit], r[fit], rcond=None)[0]
        fit = head & (z > -0.86) & (abs(r - curve) < 0.006)
    w = smoothstep(-0.90, -0.72, z) * smoothstep(neck_z + 0.01, neck_z + 0.05, co[:, 2])
    return co + (d / r[:, None]) * ((curve - r) * w)[:, None]


def islands(bm):
    seen, out = set(), []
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
        out.append(isle)
    return sorted(out, key=len, reverse=True)


def head_and_hands(body, clothes):
    """Deletes every body point under the clothes. Keeps head, neck and hands, tucked a little inside."""
    bm = bmesh.new()
    bm.from_mesh(body.data)
    isles = islands(bm)
    bmesh.ops.delete(bm, geom=[v for isle in isles[1:] for v in isle], context="VERTS")  # inner mouth and the like
    # mouth, nostrils and eye sockets go: points that look at the inside of the head
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    skin = BVHTree.FromBMesh(bm)
    middle = mathutils.Vector((0, 0, max(v.co.z for v in bm.verts) - 0.115))
    middle.y = sum(v.co.y for v in bm.verts if v.co.z > middle.z) / sum(v.co.z > middle.z for v in bm.verts)
    inner = []
    for v in bm.verts:
        if v.co.z > middle.z - 0.085:
            out = (v.co - middle).normalized()
            if skin.ray_cast(v.co + out * 0.0005, out, 0.06)[0]:
                inner.append(v)
    bmesh.ops.delete(bm, geom=inner, context="VERTS")
    bmesh.ops.delete(bm, geom=[v for isle in islands(bm)[1:] for v in isle], context="VERTS")
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    mouth = [v for v in bm.verts if abs(v.co.x) < 0.045 and v.co.y < middle.y and -0.115 < v.co.z - middle.z < -0.035]
    bmesh.ops.remove_doubles(bm, verts=mouth, dist=0.005)
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    co = np.array([v.co for v in bm.verts])
    top = co[:, 2].max()
    # collar = where the clothes stop around the neck, cuff = where they stop on the arm
    cl = np.vstack([coords(o) for o in clothes])
    collar = cl[abs(cl[:, 0]) < 0.05, 2].max()
    cuff = abs(cl[:, 0]).max()
    neck_z = max(collar, top - 0.30)
    co = plain_head(co, neck_z - 0.02)
    co = relax(bm, co, smoothstep(neck_z, neck_z + 0.05, co[:, 2]) * 0.8, 16)
    lips = np.exp(-(co[:, 0] / 0.035) ** 4 - ((co[:, 2] - middle.z + 0.075) / 0.035) ** 4) * (co[:, 1] < middle.y)
    co = relax(bm, co, lips, 60)
    for v, c in zip(bm.verts, co):
        v.co = c
    keep = (co[:, 2] > collar - 0.05) & (abs(co[:, 0]) < 0.13) | (abs(co[:, 0]) > cuff - 0.08)
    bmesh.ops.delete(bm, geom=[v for v, k in zip(bm.verts, keep) if not k], context="VERTS")
    isles = islands(bm)
    bmesh.ops.delete(bm, geom=[v for isle in isles[3:] for v in isle], context="VERTS")
    bm.verts.index_update()
    # the open rim under collar and cuff shrinks so it can't show through
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    rim = {v for e in bm.edges if e.is_boundary for v in e.verts}
    for v in rim:
        v.co -= v.normal * 0.004
    bm.to_mesh(body.data)
    bm.free()


def tidy(obj, puff):
    """Loosens the cloth a little and evens out chest, seat and crotch so it hangs plainly."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.verts.ensure_lookup_table()
    co = np.array([v.co for v in bm.verts]) + np.array([v.normal for v in bm.verts]) * puff
    if puff:
        h = co[:, 2] / HEIGHT
        mid = np.exp(-(co[:, 0] / 0.20) ** 4)
        chest = np.exp(-((h - 0.73) / 0.05) ** 2) * mid
        seat = np.exp(-((h - 0.48) / 0.05) ** 2) * mid
        co = relax(bm, co, np.maximum(chest, seat) * 0.9, 16)
        co = relax(bm, co, np.full(len(co), 0.35), 2)
    for v, c in zip(bm.verts, co):
        v.co = c
    bm.to_mesh(obj.data)
    bm.free()


def level_hem(obj, share):
    """Lets the top hang level, down over the hips, and deletes the part of the pants it hides."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    hidden = []
    for isle in islands(bm):
        if max(v.co.z for v in isle) < 0.72 * HEIGHT:
            hidden += [v for v in isle if v.co.z > (share + 0.045) * HEIGHT]
            for v in isle:  # the waistband tucks in, so it can't push through the top
                tuck = 1 - 0.10 * float(smoothstep(share - 0.015, share + 0.02, v.co.z / HEIGHT))
                v.co.x *= tuck
                v.co.y *= tuck
            continue
        hem = [v.co.copy() for v in isle if v.is_boundary and v.co.z < 0.6 * HEIGHT and abs(v.co.x) < 0.3]
        if not hem:
            continue
        turn = lambda c: np.arctan2(c.x, -c.y)
        hem.sort(key=turn)
        at, height = [turn(c) for c in hem], [c.z for c in hem]
        height = [np.interp(np.linspace(a - 0.08, a + 0.08, 9), at, height, period=2 * np.pi).mean() for a in at]
        start = 0.60 * HEIGHT
        for v in isle:
            if v.co.z < start and abs(v.co.x) < 0.3:
                low = np.interp(turn(v.co), at, height, period=2 * np.pi)
                v.co.z = start - min((start - v.co.z) / (start - low), 1) * (start - share * HEIGHT)
        for _ in range(6):  # no kinks along the edge
            moved = {}
            for v in isle:
                if v.is_boundary and v.co.z < 0.6 * HEIGHT and abs(v.co.x) < 0.3:
                    near = [e.other_vert(v).co for e in v.link_edges if e.is_boundary]
                    if len(near) == 2:
                        moved[v] = v.co * 0.5 + (near[0] + near[1]) * 0.25
            for v, c in moved.items():
                v.co = c
    bmesh.ops.delete(bm, geom=hidden, context="VERTS")
    bm.to_mesh(obj.data)
    bm.free()


def build(sex, clothes_dir, out):
    global HEIGHT
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module=MODULE)
    services = importlib.import_module(MODULE + ".services")
    look = LOOKS[sex]
    shape = services.TargetService.get_default_macro_info_dict()
    shape.update(look["shape"], race=dict(asian=1.0, caucasian=0.0, african=0.0))
    human = services.HumanService.create_human(macro_detail_dict=shape)
    for name, amount in look["belly"].items():
        file = os.path.join(services.LocationService.get_mpfb_data("targets"), name + ".target.gz")
        services.TargetService.load_target(human, file, weight=amount, name=os.path.basename(name))
    worn = []
    for name in look["clothes"]:
        folder = os.path.join(clothes_dir, name)
        file = next(f for f in sorted(os.listdir(folder)) if f.endswith(".mhclo"))
        worn.append(services.HumanService.add_mhclo_asset(
            os.path.join(folder, file), human, subdiv_levels=0, material_type="NONE",
            set_up_rigging=False, interpolate_weights=False, import_subrig=False, import_weights=False))
    for m in [m for m in human.modifiers if m.name != "Hide helpers"]:
        human.modifiers.remove(m)
    bpy.context.view_layer.update()
    body, clothes = frozen(human), [frozen(o) for o in worn]
    for o in [human, *worn]:
        bpy.data.objects.remove(o)
    HEIGHT = coords(body)[:, 2].max()
    for o, puff in zip(clothes, look["clothes"].values()):
        tidy(o, puff)
        level_hem(o, look["hem"])
    head_and_hands(body, clothes)
    for o in [body, *[c for c in clothes if "shoes" in c.name]]:  # small parts need fewer points on a phone
        mod = o.modifiers.new("Decimate", "DECIMATE")
        mod.ratio = 0.42
        o.data = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        o.modifiers.clear()
    body.name = "HeadAndHands"
    floor = min(coords(o)[:, 2].min() for o in clothes)
    for o, name in zip([body, *clothes], ["HeadAndHands", *look["clothes"]]):
        o.name = o.data.name = name
        o.data.transform(mathutils.Matrix.Translation((0, 0, -floor)))
        o.data.shade_smooth()
        o.data.materials.clear()
        while o.data.shape_keys:
            o.shape_key_clear()
        print(f"[{sex}] {name}: {len(o.data.vertices)} points")
    path = os.path.join(out, f"base_{sex}.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=False, export_animations=False,
                              export_skins=False, export_texcoords=False, export_materials="NONE", export_normals=False)
    print(f"[{sex}] {HEIGHT:.2f} m, {os.path.getsize(path) / 1024:.0f} KB, {path}")


MODULE = "bl_ext.user_default.mpfb"
HEIGHT = 1.7

if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    if "--module" in args:  # where the add-on sits: bl_ext.blender_org.mpfb when it came from Get Extensions
        MODULE = args[args.index("--module") + 1]
    here = os.path.dirname(os.path.abspath(__file__))
    out = os.path.join(here, "assets")
    os.makedirs(out, exist_ok=True)
    for sex in LOOKS:
        build(sex, os.path.abspath(args[args.index("--clothes") + 1]), out)
