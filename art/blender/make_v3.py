"""Builds Ultraguy v3: art/blender/ultraguy-v3.blend, the game's hero.

    npm run blender:v3        (or: blender --background --python art/blender/make_v3.py -- --force)

v2 (make_v2.py) was the 2D sprite in bevelled blocks: a toy, three heads tall. v3 is the same hero as a
humanoid: the orange armour, the mint visor, the ear pods, the diamond core and the grey arm cannon all
kept, on a body about seven heads tall:

  - a head the size of a head, on a neck: a helmet shaped like a skull, a jaw, a wrap-round visor that
    narrows to its ends, a brow over it, cheek lines, a vented chin, ear pods with glowing cores;
  - a body: one continuous dark under-suit, sculpted (Blender's skin modifier, subdivided) and skinned to
    the skeleton with smooth weights, so it bends at the joints;
  - armour plates over it, each a smooth lofted shape (cross-sections, not boxes): a V-shaped chest with
    pectoral plates, a ribbed mechanical waist, a belt and a pelvis guard, sleek two-layer pauldrons,
    bicep and thigh plates, round joint discs at the elbows and knees, shin guards, boots;
  - a gloved left hand with fingers, a slim backpack with two thrusters;
  - the cannon, a machine: a cuff, a tapered barrel, cooling fins, a sight rail on top (when he aims),
    glowing coils, a muzzle brake with vents, a glowing bore.

Same skeleton names, clips (v2_clips.py, hip drops scaled for the longer legs), materials (main and light
recoloured per weapon, barrel glowing as it charges) and muzzle as v2, so export_hero.py and the game take
it as they are. The game's numbers that follow his shape: THIRD_ARM (src/game/sim.ts: where shots leave)
and RIG_MARKS (src/render/kit.ts: where the tools' armour goes).

Blender's axes: Z up, he faces -Y, his left is +X. Rest pose: standing, arms down.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "ultraguy-v3.blend")
EXPORT_SCRIPT = os.path.join(HERE, "export_hero.py")
sys.path.insert(0, HERE)
from v2_clips import add_clips  # noqa: E402

if os.path.exists(OUT) and "--force" not in sys.argv:
    sys.exit(f"{OUT} already exists. It may have your work in it: pass --force to replace it.")

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.render.fps = 30

body = bpy.data.collections.new("Ultraguy")
guides = bpy.data.collections.new("Guides (not exported)")
scene.collection.children.link(body)
scene.collection.children.link(guides)

# --- Skeleton (Blender coordinates). Heads are the joints. ---
SX, SZ = 0.22, 1.40  # the shoulder joint: where the game fires from (THIRD_ARM in src/game/sim.ts)
EX, EZ = 0.24, 1.11  # elbows
HIP_Z = 0.95
BONES = [
    ("hips", None, (0, 0, HIP_Z), (0, 0, 1.05)),
    ("spine", "hips", (0, 0, 1.05), (0, 0, 1.40)),
    ("head", "spine", (0, 0, 1.47), (0, 0, 1.72)),
    ("upperArmL", "spine", (SX, 0, SZ), (EX, 0, EZ)),
    ("foreArmL", "upperArmL", (EX, 0, EZ), (0.25, 0, 0.86)),
    ("upperArmR", "spine", (-SX, 0, SZ), (-EX, 0, EZ)),
    ("foreArmR", "upperArmR", (-EX, 0, EZ), (-0.25, 0, 0.60)),
    ("thighL", "hips", (0.10, 0, 0.92), (0.10, 0, 0.50)),
    ("shinL", "thighL", (0.10, 0, 0.50), (0.10, 0, 0.08)),
    ("thighR", "hips", (-0.10, 0, 0.92), (-0.10, 0, 0.50)),
    ("shinR", "thighR", (-0.10, 0, 0.50), (-0.10, 0, 0.08)),
]
MUZZLE = (-0.25, 0, 0.595)  # the cannon's mouth: 0.81 m from the right shoulder

arm_data = bpy.data.armatures.new("Ultraguy Rig")
arm_data.display_type = "STICK"
rig = bpy.data.objects.new("Ultraguy Rig", arm_data)
rig.show_in_front = True
body.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for name, parent, head, tail in BONES:
    b = arm_data.edit_bones.new(name)
    b.head, b.tail = Vector(head), Vector(tail)
    b.roll = 0
    if parent:
        b.parent = arm_data.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")
for pb in rig.pose.bones:
    pb.rotation_mode = "XYZ"


# --- Materials ---
def srgb(hexc):
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (*[lin(int(hexc[i : i + 2], 16) / 255) for i in (1, 3, 5)], 1.0)


def material(name, color, emission=None, strength=1.0, metallic=0.15, roughness=0.5, coat=0.0):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    rgba = srgb(color)
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if coat and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.12
    if emission:
        bsdf.inputs["Emission Color"].default_value = srgb(emission)
        bsdf.inputs["Emission Strength"].default_value = strength
    m.diffuse_color = rgba
    return m


MAT = {
    # Painted armour, a clear coat over it (recoloured per weapon and suit)
    "main": material("main", "#f28c28", roughness=0.38, metallic=0.1, coat=0.6),
    "light": material("light", "#ffc070", roughness=0.36, metallic=0.1, coat=0.6),
    # The suit under it: a dark, soft-sheened weave
    "dark": material("dark", "#2b2540", roughness=0.72, metallic=0.0),
    "visor": material("visor", "#5ef0c8", emission="#2aa088", strength=1.3, roughness=0.08, metallic=0.2),
    "barrel": material("barrel", "#8a8fa8", metallic=0.7, roughness=0.28),  # glows as he charges
    "metal": material("metal", "#9aa0b8", metallic=0.75, roughness=0.3),
    "metalDark": material("metalDark", "#4c5468", metallic=0.6, roughness=0.38),
    "rubber": material("rubber", "#1d1a28", roughness=0.85),  # soles, the glove's palm, gaskets
    "glow": material("glow", "#7ffbe0", emission="#3fe0c0", strength=2.2, roughness=0.3),  # cores, thrusters, bore
}


# --- Shapes ---
def ring_points(w, d, n=2.0, cx=0.0, cy=0.0, segs=32, flat_back=0.0):
    """A superellipse round the Z axis: n 2 an ellipse, higher boxier. `flat_back` flattens its back (+Y)."""
    pts = []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        c, s = math.cos(a), math.sin(a)
        x = cx + w / 2 * math.copysign(abs(c) ** (2 / n), c)
        y = cy + d / 2 * math.copysign(abs(s) ** (2 / n), s)
        if flat_back and y > cy:
            y = cy + (y - cy) * (1 - flat_back)
        pts.append((x, y))
    return pts


def loft(sections, segs=32, caps=True):
    """A smooth form through cross-sections along Z: each (z, w, d, n=2, cx=0, cy=0, flat_back=0).
    A section of width 0 is a point (a dome's tip)."""
    bm = bmesh.new()
    rings = []
    for sec in sections:
        z, w, d = sec[0], sec[1], sec[2]
        n = sec[3] if len(sec) > 3 else 2.0
        cx = sec[4] if len(sec) > 4 else 0.0
        cy = sec[5] if len(sec) > 5 else 0.0
        fb = sec[6] if len(sec) > 6 else 0.0
        if w <= 0:
            rings.append([bm.verts.new((cx, cy, z))])
        else:
            rings.append([bm.verts.new((x, y, z)) for x, y in ring_points(w, d, n, cx, cy, segs, fb)])
    for r0, r1 in zip(rings, rings[1:]):
        if len(r0) == 1 and len(r1) == 1:
            continue
        for i in range(segs):
            j = (i + 1) % segs
            if len(r0) == 1:
                bm.faces.new((r0[0], r1[i], r1[j]))
            elif len(r1) == 1:
                bm.faces.new((r0[i], r0[j], r1[0]))
            else:
                bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
    if caps:
        for r in (rings[0], rings[-1]):
            if len(r) > 1:
                f = bm.faces.new(r)
                bmesh.ops.triangulate(bm, faces=[f], quad_method="BEAUTY", ngon_method="BEAUTY")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_cyl(r1, r2, depth, segments=None):
    segments = segments or (14 if max(r1, r2) < 0.02 else 24 if max(r1, r2) < 0.05 else 32)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r1, radius2=r2, depth=depth)
    return bm


def bm_sphere(rx, ry, rz, u=32, v=18):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1.0)
    bmesh.ops.scale(bm, vec=Vector((rx, ry, rz)), verts=bm.verts)
    return bm


def bm_torus(r, minor, segments=32, minor_segments=10):
    bm = bmesh.new()
    rings = []
    for i in range(segments):
        a = 2 * math.pi * i / segments
        rings.append([
            bm.verts.new(((r + minor * math.cos(b)) * math.cos(a), (r + minor * math.cos(b)) * math.sin(a), minor * math.sin(b)))
            for b in (2 * math.pi * j / minor_segments for j in range(minor_segments))
        ])
    for i in range(segments):
        p, q = rings[i], rings[(i + 1) % segments]
        for j in range(minor_segments):
            k = (j + 1) % minor_segments
            bm.faces.new((p[j], p[k], q[k], q[j]))
    return bm


def rounded_box(w, d, h, r=None, segs=None):
    """A box with rounded sides and top and bottom edges: a loft of rounded rectangles (fewer sides when small)."""
    r = min(w, d, h) * 0.22 if r is None else r
    segs = segs or (12 if max(w, d) < 0.06 else 16 if max(w, d) < 0.16 else 24)
    n = 5.0
    secs = [(-h / 2, w - 2 * r, d - 2 * r, n), (-h / 2 + r * 0.3, w - r * 0.6, d - r * 0.6, n), (-h / 2 + r, w, d, n),
            (h / 2 - r, w, d, n), (h / 2 - r * 0.3, w - r * 0.6, d - r * 0.6, n), (h / 2, w - 2 * r, d - 2 * r, n)]
    return loft(secs, segs)


PIECES = []


def piece(name, bm, bone, mat, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), sharp=40):
    """A mesh on `bone`, placed at `at` (after rotating by `rot` radians and scaling). Smooth-shaded, with edges
    sharper than `sharp` degrees kept crisp."""
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(MAT[mat])
    for p in mesh.polygons:
        p.use_smooth = True
    try:
        mesh.set_sharp_from_angle(angle=math.radians(sharp))
    except AttributeError:
        pass
    obj = bpy.data.objects.new(name, mesh)
    body.objects.link(obj)
    obj.parent = rig
    obj.parent_type = "BONE"
    obj.parent_bone = bone
    bpy.context.view_layer.update()
    obj.matrix_world = (
        Matrix.Translation(Vector(at))
        @ Matrix.Rotation(rot[2], 4, "Z") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[0], 4, "X")
        @ Matrix.Diagonal((*scale, 1))
    )
    PIECES.append(obj)
    return obj


def mirror(fn):
    """fn(s, side): s is +1 for his left (+X), -1 for his right."""
    for s, side in ((1, "L"), (-1, "R")):
        fn(s, side)


X90 = (math.pi / 2, 0, 0)  # Z-built shapes turned to point forward (-Y); what was +Y is up
Y90 = (0, math.pi / 2, 0)  # ...lying along X


def side_disc(name, bone, at, s, r, mat="metal", core=True):
    """A round joint disc on the outside of a limb (elbows, knees, ankles), a glowing pin in it."""
    x, y, z = at
    piece(f"{name}", bm_cyl(r, r * 0.92, 0.018), bone, mat, at=(x, y, z), rot=Y90)
    piece(f"{name} rim", bm_torus(r * 0.82, 0.005, 24, 6), bone, "metalDark", at=(x + s * 0.01, y, z), rot=Y90)
    if core:
        piece(f"{name} pin", bm_cyl(r * 0.35, r * 0.35, 0.022), bone, "glow", at=(x + s * 0.002, y, z), rot=Y90)


# =====================================================================================================
# The body: one under-suit, sculpted with Blender's skin modifier and subdivided, skinned smoothly
# =====================================================================================================
SKIN = [  # (name, position, radius x, radius y)
    ("pelvis", (0, 0.0, 0.93), 0.13, 0.09),
    ("waist", (0, 0.0, 1.07), 0.098, 0.074),
    ("ribs", (0, 0.0, 1.20), 0.13, 0.088),
    ("chest", (0, 0.0, 1.32), 0.155, 0.092),
    ("neckBase", (0, 0.006, 1.42), 0.058, 0.055),
    ("neck", (0, 0.008, 1.49), 0.043, 0.043),
    ("neckTop", (0, 0.01, 1.56), 0.04, 0.04),
]
SKIN_EDGES = [("pelvis", "waist"), ("waist", "ribs"), ("ribs", "chest"), ("chest", "neckBase"), ("neckBase", "neck"), ("neck", "neckTop")]
for s, side in ((1, "L"), (-1, "R")):
    SKIN += [
        (f"shoulder{side}", (s * 0.20, 0.0, 1.395), 0.058, 0.058),
        (f"bicep{side}", (s * 0.23, -0.004, 1.26), 0.05, 0.054),
        (f"elbow{side}", (s * EX, 0.0, EZ), 0.04, 0.042),
        (f"hip{side}", (s * 0.10, 0.0, 0.87), 0.082, 0.088),
        (f"quad{side}", (s * 0.10, -0.008, 0.71), 0.074, 0.08),
        (f"knee{side}", (s * 0.10, 0.0, 0.50), 0.052, 0.055),
        (f"calf{side}", (s * 0.10, 0.012, 0.35), 0.055, 0.062),
        (f"ankle{side}", (s * 0.10, 0.0, 0.13), 0.038, 0.04),
    ]
    SKIN_EDGES += [("chest", f"shoulder{side}"), (f"shoulder{side}", f"bicep{side}"), (f"bicep{side}", f"elbow{side}"),
                   ("pelvis", f"hip{side}"), (f"hip{side}", f"quad{side}"), (f"quad{side}", f"knee{side}"),
                   (f"knee{side}", f"calf{side}"), (f"calf{side}", f"ankle{side}")]
SKIN += [("forearmL", (0.245, -0.002, 0.98), 0.04, 0.042), ("wristL", (0.25, 0.0, 0.87), 0.029, 0.032),
         ("forearmR", (-0.245, 0.0, 1.0), 0.04, 0.04)]
SKIN_EDGES += [("elbowL", "forearmL"), ("forearmL", "wristL"), ("elbowR", "forearmR")]

names = [n for n, *_ in SKIN]
suit_mesh = bpy.data.meshes.new("suit")
suit_mesh.from_pydata([p for _, p, *_ in SKIN], [(names.index(a), names.index(b)) for a, b in SKIN_EDGES], [])
suit = bpy.data.objects.new("suit", suit_mesh)
body.objects.link(suit)
skin_mod = suit.modifiers.new("Skin", "SKIN")
skin_mod.branch_smoothing = 0.6
for i, (_, _, rx, ry) in enumerate(SKIN):
    v = suit_mesh.skin_vertices[0].data[i]
    v.radius = (rx, ry)
    v.use_root = i == 0
sub = suit.modifiers.new("Subdivision", "SUBSURF")
sub.levels = sub.render_levels = 2
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
baked = bpy.data.meshes.new_from_object(suit.evaluated_get(dg))
suit.modifiers.clear()
suit.data = baked
baked.name = "suit"
baked.materials.append(MAT["dark"])
for p in baked.polygons:
    p.use_smooth = True


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
    return (p - (a + ab * t)).length


def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


# Smooth weights: each vertex follows its two nearest bones, the nearer more; arms take only the outer body,
# legs only below the belt, the head only the top of the neck
heads = {n: Vector(h) for n, _, h, _ in BONES}
tails = {n: Vector(t) for n, _, _, t in BONES}
groups = {n: suit.vertex_groups.new(name=n) for n, *_ in BONES}
for v in baked.vertices:
    p = v.co
    ws = {}
    for n in heads:
        if n.endswith("L") and p.x < -0.03 or n.endswith("R") and p.x > 0.03:
            continue
        d = max(seg_dist(p, heads[n], tails[n]), 0.004)
        w = 1 / d ** 5
        if n.startswith(("upperArm", "foreArm")):
            w *= smooth(0.14, 0.2, abs(p.x))
        elif n.startswith(("thigh", "shin")):
            w *= smooth(1.0, 0.86, p.z)
        elif n == "head":
            w *= smooth(1.46, 1.52, p.z)
        elif n in ("hips", "spine"):
            w *= 1 - 0.85 * smooth(0.16, 0.21, abs(p.x))
        if w > 0:
            ws[n] = w
    top = sorted(ws.items(), key=lambda kv: -kv[1])[:2]
    total = sum(w for _, w in top)
    for n, w in top:
        groups[n].add([v.index], w / total, "REPLACE")
suit.parent = rig
suit.modifiers.new("Armature", "ARMATURE").object = rig

# =====================================================================================================
# The head: a helmet shaped like a skull, with a jaw
# =====================================================================================================
HELMET = [  # z, width, depth, roundness, y (the middle, forward is -)
    (1.468, 0.07, 0.07, 2.0, -0.062),
    (1.49, 0.12, 0.14, 2.2, -0.036),
    (1.52, 0.155, 0.19, 2.3, -0.014),
    (1.56, 0.178, 0.218, 2.2, 0.0),
    (1.60, 0.188, 0.232, 2.1, 0.006),
    (1.64, 0.19, 0.236, 2.05, 0.01),
    (1.675, 0.176, 0.222, 2.0, 0.012),
    (1.70, 0.138, 0.18, 2.0, 0.012),
    (1.716, 0.07, 0.1, 2.0, 0.012),
    (1.72, 0.0, 0.0, 2.0, 0.012),
]
piece("helmet", loft([(z, w, d, n, 0, y) for z, w, d, n, y in HELMET], 48), "head", "main")


def helmet_at(z, a):
    """The helmet's surface at height z, angle a (radians round Z; -pi/2 is the front): x, y and its outward normal."""
    for (z0, w0, d0, n0, y0), (z1, w1, d1, n1, y1) in zip(HELMET, HELMET[1:-1]):
        if z0 <= z <= z1:
            t = (z - z0) / (z1 - z0)
            w, d, n, cy = w0 + (w1 - w0) * t, d0 + (d1 - d0) * t, n0 + (n1 - n0) * t, y0 + (y1 - y0) * t
            break
    else:
        z0, w, d, n, cy = HELMET[0] if z < HELMET[0][0] else HELMET[-2]
    c, s = math.cos(a), math.sin(a)
    x = w / 2 * math.copysign(abs(c) ** (2 / n), c)
    y = d / 2 * math.copysign(abs(s) ** (2 / n), s)
    nrm = Vector((x / (w / 2) ** 2, y / (d / 2) ** 2, 0)).normalized()
    return x, y + cy, nrm


def shell(name, bone, mat, a0, a1, zlo, zhi, out=0.004, thick=0.01, cols=40, rows=3):
    """A strip lying on the helmet between angles a0..a1, from zlo(t) to zhi(t) (t 0..1 across), standing
    `out` off it, `thick` thick."""
    bm = bmesh.new()
    grid = []
    for i in range(cols + 1):
        t = i / cols
        a = a0 + (a1 - a0) * t
        lo, hi = zlo(t), zhi(t)
        col = []
        for j in range(rows + 1):
            z = lo + (hi - lo) * j / rows
            x, y, nrm = helmet_at(z, a)
            col.append(bm.verts.new((x + nrm.x * out, y + nrm.y * out, z)))
        grid.append(col)
    for c0, c1 in zip(grid, grid[1:]):
        for j in range(rows):
            bm.faces.new((c0[j], c1[j], c1[j + 1], c0[j + 1]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return piece(name, bm, bone, mat, sharp=50)


FRONT = -math.pi / 2
BACK = math.pi / 2
VA = math.radians(72)  # the visor's half-width round the head


def lens(t, top, bottom, dip):
    """The visor's shape across (t 0..1): its edges come together at the ends and dip at the middle."""
    u = 2 * t - 1
    taper = (1 - abs(u) ** 3.0) ** 0.5
    mid = (top + bottom) / 2 - dip * (1 - u * u) + 0.006 * u * u
    half = (top - bottom) / 2 * taper
    return mid - half, mid + half


VT, VB = 1.632, 1.582
shell("visor", "head", "visor", FRONT - VA, FRONT + VA, lambda t: lens(t, VT, VB, 0.008)[0], lambda t: lens(t, VT, VB, 0.008)[1], out=0.003, thick=0.012, cols=44, rows=3)
# A frame round it: the brow over it (light), a dark gasket under it
shell("brow", "head", "light", FRONT - VA - 0.1, FRONT + VA + 0.1, lambda t: lens(t, VT + 0.014, VT, 0.0)[1] - 0.006, lambda t: lens(t, VT + 0.03, VT + 0.012, 0.0)[1] + 0.004, out=0.005, thick=0.012, cols=40, rows=2)
shell("visor gasket", "head", "rubber", FRONT - VA - 0.03, FRONT + VA + 0.03, lambda t: lens(t, VB + 0.004, VB - 0.012, 0.008)[0] - 0.002, lambda t: lens(t, VB + 0.004, VB - 0.012, 0.008)[1] - 0.004, out=0.0015, thick=0.006, cols=36, rows=1)
# Cheek lines: from under each end of the visor down and forward to the jaw (light)
for s in (1, -1):
    a_hi, a_lo = FRONT + s * math.radians(58), FRONT + s * math.radians(28)
    a0, a1 = (a_lo, a_hi) if s > 0 else (a_hi, a_lo)
    shell("cheek line" if s > 0 else "cheek line R", "head", "light", a0, a1,
          (lambda t, s=s: 1.512 + 0.05 * (t if s > 0 else 1 - t)), (lambda t, s=s: 1.522 + 0.052 * (t if s > 0 else 1 - t)),
          out=0.003, thick=0.008, cols=10, rows=1)
# The chin: three vents
for i, z in enumerate((1.535, 1.522, 1.509)):
    half = math.radians(15 - i * 3)
    shell(f"chin vent {i + 1}", "head", "metalDark", FRONT - half, FRONT + half, lambda t, z=z: z - 0.003, lambda t, z=z: z + 0.003, out=0.002, thick=0.006, cols=8, rows=1)
# A stripe over the top, front to back (light): the helmet's shine line in the 2D sprite


def outline(theta):
    """The helmet's outline down its middle (x 0), along a ray from (y 0.01, z 1.6) at theta (0 up, + back)."""
    def inside(y, z):
        if z >= HELMET[-1][0] or z <= HELMET[0][0]:
            return False
        for (z0, w0, d0, n0, y0), (z1, w1, d1, n1, y1) in zip(HELMET, HELMET[1:]):
            if z0 <= z <= z1:
                t = (z - z0) / (z1 - z0)
                return abs(y - (y0 + (y1 - y0) * t)) <= (d0 + (d1 - d0) * t) / 2
        return False
    lo, hi = 0.0, 0.3
    for _ in range(30):
        mid = (lo + hi) / 2
        if inside(0.01 + math.sin(theta) * mid, 1.6 + math.cos(theta) * mid):
            lo = mid
        else:
            hi = mid
    return Vector((0, 0.01 + math.sin(theta) * lo, 1.6 + math.cos(theta) * lo)), Vector((0, math.sin(theta), math.cos(theta)))


stripe = bmesh.new()
rows = []
for i in range(19):
    t = i / 18
    p, nrm = outline(math.radians(-50 + 150 * t))
    half = 0.014 * (1 - 0.5 * abs(2 * t - 1) ** 2)
    rows.append([stripe.verts.new(p + nrm * 0.004 + Vector((u * half, 0, 0))) for u in (-1, -0.33, 0.33, 1)])
for r0, r1 in zip(rows, rows[1:]):
    for k in range(3):
        stripe.faces.new((r0[k], r0[k + 1], r1[k + 1], r1[k]))
bmesh.ops.solidify(stripe, geom=stripe.faces[:], thickness=0.006)
bmesh.ops.recalc_face_normals(stripe, faces=stripe.faces)
piece("helmet stripe", stripe, "head", "light", sharp=50)
# The nape: a guard flaring out at the back, two grooves above it
NA = math.radians(75)
shell("nape guard", "head", "light", BACK - NA, BACK + NA, lambda t: 1.495 + 0.025 * abs(2 * t - 1) ** 2, lambda t: 1.53 + 0.018 * abs(2 * t - 1) ** 2, out=0.006, thick=0.012, cols=28, rows=2)
for i, z in enumerate((1.556, 1.572)):
    shell(f"helmet groove {i + 1}", "head", "metalDark", BACK - math.radians(40 - i * 8), BACK + math.radians(40 - i * 8), lambda t, z=z: z - 0.003, lambda t, z=z: z + 0.003, out=0.0015, thick=0.006, cols=12, rows=1)


# The ear pods: a metal disc, a ring, a glowing core; an antenna off the left one
def ears(s, side):
    x = s * 0.096
    piece(f"ear disc {side}", bm_cyl(0.038, 0.042, 0.03), "head", "metal", at=(x, 0.012, 1.595), rot=Y90)
    piece(f"ear ring {side}", bm_torus(0.034, 0.006, 28, 6), "head", "metalDark", at=(x + s * 0.016, 0.012, 1.595), rot=Y90)
    piece(f"ear core {side}", bm_sphere(0.008, 0.02, 0.02, 16, 8), "head", "glow", at=(x + s * 0.016, 0.012, 1.595))
ears(1, "L")
ears(-1, "R")
ANT = Matrix.Rotation(-0.2, 4, "Y") @ Matrix.Rotation(0.25, 4, "X")  # leaning out and back
ant_base = Vector((0.108, 0.025, 1.62))
piece("antenna", bm_cyl(0.006, 0.003, 0.12), "head", "metalDark", at=tuple(ant_base + ANT @ Vector((0, 0, 0.06))), rot=(0.25, -0.2, 0))
piece("antenna tip", bm_sphere(0.009, 0.009, 0.009, 10, 6), "head", "glow", at=tuple(ant_base + ANT @ Vector((0, 0, 0.123))))

# The neck: a ribbed mechanical column under the jaw
for i, z in enumerate((1.425, 1.448, 1.471)):
    piece(f"neck ring {i + 1}", bm_torus(0.05 - i * 0.004, 0.008, 24, 6), "spine" if i < 2 else "head", "metalDark", at=(0, 0.008, z))

# =====================================================================================================
# The torso
# =====================================================================================================
# The chest: V-shaped, swelling forward, narrowing to the ribs
piece("cuirass", loft([
    (1.165, 0.22, 0.165, 2.6, 0, -0.004),
    (1.21, 0.29, 0.195, 2.8, 0, -0.01),
    (1.27, 0.35, 0.212, 3.0, 0, -0.012),
    (1.33, 0.375, 0.208, 3.0, 0, -0.008),
    (1.38, 0.345, 0.19, 2.8, 0, -0.002),
    (1.41, 0.27, 0.16, 2.5, 0, 0.004),
    (1.425, 0.17, 0.12, 2.2, 0, 0.006),
], 48), "spine", "main")
# Glowing lines in a V down the chest to the core
def bar(name, bone, mat, a, b, w, d):
    """A slim rounded bar from a to b (its width w across, depth d)."""
    a, b = Vector(a), Vector(b)
    rot = (b - a).to_track_quat("Z", "Y").to_euler("XYZ")
    return piece(name, rounded_box(w, d, (b - a).length, min(w, d) * 0.4, 8), bone, mat, at=tuple((a + b) / 2), rot=tuple(rot))


for s_ in (1, -1):
    bar("chest line" if s_ > 0 else "chest line R", "spine", "glow", (s_ * 0.15, -0.09, 1.385), (s_ * 0.035, -0.113, 1.282), 0.007, 0.008)
    bar("chest seam" if s_ > 0 else "chest seam R", "spine", "light", (s_ * 0.163, -0.08, 1.375), (s_ * 0.06, -0.106, 1.235), 0.012, 0.008)
piece("core housing", bm_torus(0.034, 0.009, 28, 6), "spine", "metal", at=(0, -0.121, 1.262), rot=X90)
piece("core socket", bm_cyl(0.034, 0.034, 0.01), "spine", "rubber", at=(0, -0.116, 1.262), rot=X90)
gem = bmesh.new()
bmesh.ops.create_icosphere(gem, subdivisions=1, radius=0.028)
bmesh.ops.scale(gem, vec=Vector((0.85, 0.5, 1.2)), verts=gem.verts)
piece("core gem", gem, "spine", "glow", at=(0, -0.124, 1.262), sharp=20)
# The collar: a light ring at the base of the neck
piece("collar", bm_torus(0.072, 0.014, 32, 6), "spine", "light", at=(0, 0.006, 1.418), scale=(1.15, 1, 0.8))
# The waist: ribbed, mechanical: bands stepping in, a glowing seam between two
for i, (z, w, d, mat) in enumerate(((1.14, 0.215, 0.152, "light"), (1.105, 0.2, 0.142, "metalDark"), (1.07, 0.19, 0.138, "light"), (1.035, 0.205, 0.145, "metalDark"))):
    piece(f"waist band {i + 1}", loft([(z - 0.014, w - 0.012, d - 0.01, 3.0), (z - 0.007, w, d, 3.0), (z + 0.007, w, d, 3.0), (z + 0.014, w - 0.012, d - 0.01, 3.0)], 36), "spine" if z > 1.06 else "hips", mat)
# The belt, a buckle with the core's diamond, pouches at the hips
piece("belt", loft([(0.935, 0.27, 0.19, 3.2), (0.943, 0.28, 0.2, 3.4), (0.985, 0.28, 0.2, 3.4), (0.993, 0.27, 0.19, 3.2)], 44), "hips", "dark")
piece("buckle", rounded_box(0.075, 0.022, 0.05, 0.009), "hips", "metal", at=(0, -0.102, 0.964))
dia = bmesh.new()
bmesh.ops.create_icosphere(dia, subdivisions=1, radius=0.014)
bmesh.ops.scale(dia, vec=Vector((0.8, 0.4, 1.1)), verts=dia.verts)
piece("buckle gem", dia, "hips", "glow", at=(0, -0.114, 0.964), sharp=20)
mirror(lambda s, side: piece(f"pouch {side}", rounded_box(0.045, 0.055, 0.055, 0.012), "hips", "metalDark", at=(s * 0.138, 0.025, 0.955)))
# The pelvis guard: a shield pointing down at the front, a plate behind
piece("pelvis guard", loft([(0.0, 0.05, 0.022, 2.6), (0.04, 0.12, 0.026, 2.8), (0.085, 0.2, 0.03, 3.0), (0.1, 0.21, 0.028, 3.0)], 32), "hips", "main", at=(0, -0.088, 0.838), rot=(0.12, 0, 0))
piece("rear plate", loft([(0.0, 0.08, 0.022, 2.6), (0.04, 0.17, 0.028, 2.8), (0.09, 0.22, 0.03, 3.0)], 32), "hips", "light", at=(0, 0.088, 0.85), rot=(-0.15, 0, 0))
# The back: a slim pack, vents, a light, two thrusters glowing inside
piece("backpack", rounded_box(0.19, 0.06, 0.2, 0.022), "spine", "main", at=(0, 0.113, 1.29))
piece("backpack panel", rounded_box(0.13, 0.016, 0.13, 0.01), "spine", "light", at=(0, 0.146, 1.3))
for i, z in enumerate((1.33, 1.305, 1.28)):
    piece(f"backpack vent {i + 1}", rounded_box(0.09, 0.01, 0.01, 0.004, 12), "spine", "metalDark", at=(0, 0.155, z))
piece("backpack light", rounded_box(0.04, 0.006, 0.009, 0.003, 12), "spine", "glow", at=(0, 0.155, 1.352))
for s in (1, -1):
    piece("backpack fin" if s > 0 else "backpack fin R", rounded_box(0.016, 0.055, 0.17, 0.006), "spine", "light", at=(s * 0.1, 0.115, 1.29))
    piece("thruster" if s > 0 else "thruster R", bm_cyl(0.024, 0.031, 0.07), "spine", "metalDark", at=(s * 0.062, 0.118, 1.165))
    piece("thruster glow" if s > 0 else "thruster glow R", bm_cyl(0.019, 0.019, 0.01), "spine", "glow", at=(s * 0.062, 0.118, 1.13))
# A spine down the back of the waist (between the pack and the belt)
for i, z in enumerate((1.17, 1.14, 1.11, 1.08, 1.05)):
    piece(f"vertebra {i + 1}", rounded_box(0.034, 0.022, 0.018, 0.006, 12), "spine" if z > 1.06 else "hips", "metal", at=(0, 0.077, z))


# =====================================================================================================
# Shoulders and arms
# =====================================================================================================
def pauldron(s, side):
    bone = f"upperArm{side}"
    x = s * 0.235
    # Two shells: a sleek dome, a plate under it
    piece(f"pauldron {side}", loft([(1.458, 0.0, 0.0), (1.455, 0.08, 0.085), (1.443, 0.13, 0.135), (1.418, 0.155, 0.158), (1.385, 0.162, 0.164), (1.365, 0.156, 0.158)], 36), bone, "light", at=(x + s * 0.008, 0, 0), sharp=70)
    piece(f"pauldron trim {side}", loft([(1.355, 0.165, 0.165), (1.368, 0.172, 0.172)], 36), bone, "main", at=(x + s * 0.008, 0, 0))
    piece(f"pauldron lower {side}", loft([(1.37, 0.12, 0.14), (1.34, 0.14, 0.15), (1.31, 0.135, 0.145), (1.3, 0.125, 0.135)], 36), bone, "main", at=(x + s * 0.018, 0, 0))
    # The bicep: a plate on the outside, a band at the elbow
    piece(f"bicep plate {side}", loft([(1.17, 0.085, 0.1, 2.6), (1.2, 0.108, 0.115, 2.6), (1.26, 0.112, 0.118, 2.6), (1.29, 0.1, 0.105, 2.6)], 32), bone, "main", at=(s * 0.235, -0.002, 0))
    piece(f"bicep band {side}", loft([(1.145, 0.09, 0.094), (1.155, 0.095, 0.1), (1.165, 0.09, 0.094)], 28), bone, "light", at=(s * 0.238, 0, 0))
    side_disc(f"elbow {side}", f"foreArm{side}", (s * (EX + 0.042), 0.0, EZ), s, 0.03)
mirror(pauldron)

# Left arm: the gauntlet, the wrist, the hand
AX = 0.247
piece("gauntlet", loft([(0.895, 0.074, 0.08, 2.6), (0.905, 0.084, 0.09, 2.6), (0.98, 0.096, 0.1, 2.8), (1.05, 0.1, 0.104, 2.8), (1.075, 0.086, 0.09, 2.6)], 32), "foreArmL", "main", at=(AX, 0, 0))
piece("gauntlet stripe", loft([(0.95, 0.098, 0.102, 2.8), (0.962, 0.1, 0.104, 2.8)], 32), "foreArmL", "light", at=(AX, 0, 0))
piece("gauntlet light", rounded_box(0.006, 0.03, 0.09, 0.0025, 8), "foreArmL", "glow", at=(AX + 0.05, 0, 1.0))
piece("wrist cuff", loft([(0.868, 0.07, 0.074, 2.4), (0.878, 0.078, 0.082, 2.4), (0.892, 0.076, 0.08, 2.4)], 28), "foreArmL", "light", at=(AX + 0.002, 0, 0))
# A gloved fist: the palm, four curled fingers, a thumb across them, an armoured knuckle plate
HX, HZ = 0.251, 0.815
piece("palm", rounded_box(0.042, 0.068, 0.06, 0.014), "foreArmL", "dark", at=(HX, -0.002, HZ + 0.006))
for i in range(4):
    y = -0.024 + i * 0.016
    piece(f"finger {i + 1}", rounded_box(0.04, 0.015, 0.028, 0.007), "foreArmL", "dark", at=(HX - 0.004, y, HZ - 0.028 - (0.003 if i in (0, 3) else 0)))
    piece(f"knuckle {i + 1}", rounded_box(0.016, 0.014, 0.022, 0.005), "foreArmL", "main", at=(HX + 0.02, y, HZ - 0.018))
piece("thumb", rounded_box(0.018, 0.048, 0.018, 0.007), "foreArmL", "dark", at=(HX - 0.022, -0.026, HZ - 0.016), rot=(0.5, 0, 0))
piece("knuckle plate", rounded_box(0.011, 0.066, 0.04, 0.005), "foreArmL", "light", at=(HX + 0.025, 0.0, HZ + 0.01))

# The cannon arm: from the elbow, the cannon. Its axis runs down the forearm.
CX = -0.247
piece("cannon cuff", loft([
    (0.93, 0.17, 0.17), (0.945, 0.182, 0.182), (1.01, 0.184, 0.184), (1.05, 0.168, 0.168), (1.07, 0.13, 0.135), (1.08, 0.095, 0.095),
], 44), "foreArmR", "main", at=(CX, 0, 0))
piece("cannon cuff band", loft([(0.97, 0.188, 0.188), (0.99, 0.19, 0.19)], 44), "foreArmR", "light", at=(CX, 0, 0))
piece("cannon cuff rim", bm_torus(0.09, 0.01, 36, 6), "foreArmR", "light", at=(CX, 0, 0.932))
piece("cannon barrel", loft([(0.64, 0.158, 0.158), (0.70, 0.162, 0.162), (0.86, 0.172, 0.172), (0.935, 0.174, 0.174)], 44), "foreArmR", "barrel", at=(CX, 0, 0))
for i, z in enumerate((0.9, 0.875, 0.85, 0.825)):
    piece(f"cooling fin {i + 1}", loft([(z - 0.007, 0.184, 0.184), (z - 0.0035, 0.194, 0.194), (z + 0.0035, 0.194, 0.194), (z + 0.007, 0.184, 0.184)], 36), "foreArmR", "metalDark", at=(CX, 0, 0))
# Glowing coils down each side (lit in the charge colour by the barrel's glow round them)
for s in (1, -1):
    piece("cannon coil" if s > 0 else "cannon coil R", rounded_box(0.01, 0.024, 0.11, 0.004), "foreArmR", "glow", at=(CX + s * 0.083, 0, 0.73))
# The sight rail along the top (the front at rest: it's on top when he aims)
piece("sight rail", rounded_box(0.028, 0.024, 0.19, 0.007), "foreArmR", "metalDark", at=(CX, -0.09, 0.76))
piece("sight", rounded_box(0.022, 0.026, 0.044, 0.007), "foreArmR", "metal", at=(CX, -0.106, 0.82))
piece("sight lens", bm_cyl(0.008, 0.008, 0.006), "foreArmR", "glow", at=(CX, -0.108, 0.797))
# The muzzle brake, vents round it, the bore
piece("muzzle brake", loft([(0.595, 0.164, 0.164), (0.603, 0.18, 0.18), (0.64, 0.18, 0.18), (0.648, 0.166, 0.166)], 44), "foreArmR", "metalDark", at=(CX, 0, 0))
for k in range(6):
    a = k * math.pi / 3 + math.pi / 6
    piece(f"vent {k + 1}", rounded_box(0.01, 0.02, 0.024, 0.003, 8), "foreArmR", "rubber", at=(CX + math.cos(a) * 0.088, math.sin(a) * 0.088, 0.62), rot=(0, 0, a))
piece("bore", bm_cyl(0.058, 0.058, 0.008), "foreArmR", "rubber", at=(CX, 0, 0.597))
piece("bore glow", bm_torus(0.043, 0.007, 28, 6), "foreArmR", "glow", at=(CX, 0, 0.598))


# =====================================================================================================
# Legs
# =====================================================================================================
def leg(s, side):
    x = s * 0.10
    thigh, shin = f"thigh{side}", f"shin{side}"
    # A side plate over the hip (a tasset), plates down the front and back of the thigh
    piece(f"tasset {side}", loft([(0.8, 0.016, 0.1, 2.4), (0.85, 0.022, 0.13, 2.4), (0.9, 0.02, 0.12, 2.4)], 28), thigh, "light", at=(x + s * 0.079, 0.0, 0), rot=(0, s * 0.05, 0))
    piece(f"thigh plate {side}", loft([(0.58, 0.1, 0.045, 2.6), (0.62, 0.135, 0.06, 2.6), (0.74, 0.15, 0.068, 2.6), (0.83, 0.14, 0.058, 2.6)], 32), thigh, "main", at=(x, -0.06, 0))
    piece(f"thigh line {side}", rounded_box(0.012, 0.01, 0.15, 0.004, 8), thigh, "glow", at=(x + s * 0.05, -0.075, 0.71))
    piece(f"hamstring plate {side}", loft([(0.6, 0.09, 0.035, 2.6), (0.64, 0.12, 0.048, 2.6), (0.74, 0.13, 0.052, 2.6), (0.8, 0.115, 0.045, 2.6)], 28), thigh, "light", at=(x, 0.062, 0))
    # The knee: a cap in front, a disc on the outside
    piece(f"knee cap {side}", loft([(0.455, 0.085, 0.045), (0.475, 0.108, 0.064), (0.52, 0.112, 0.068), (0.548, 0.085, 0.046)], 28), shin, "light", at=(x, -0.054, 0))
    side_disc(f"knee {side}", shin, (x + s * 0.054, 0.0, 0.5), s, 0.034)
    # The shin guard: wraps the leg, a ridge down the front
    piece(f"shin guard {side}", loft([(0.19, 0.11, 0.122, 2.4, 0, -0.004), (0.24, 0.128, 0.14, 2.5, 0, -0.008), (0.35, 0.138, 0.155, 2.6, 0, -0.012), (0.42, 0.128, 0.142, 2.5, 0, -0.01), (0.45, 0.108, 0.12, 2.4, 0, -0.006)], 36), shin, "main", at=(x, 0, 0))
    piece(f"shin ridge {side}", rounded_box(0.022, 0.018, 0.19, 0.007), shin, "light", at=(x, -0.085, 0.32))
    # The boot: a shaft, a foot (lofted heel to toe), a toe cap, a sole, a heel, an ankle disc
    piece(f"boot shaft {side}", loft([(0.06, 0.12, 0.14, 2.6), (0.12, 0.116, 0.135, 2.6), (0.19, 0.12, 0.138, 2.6), (0.21, 0.13, 0.146, 2.6)], 36), shin, "light", at=(x, 0.004, 0))
    foot = loft([  # along +Z here (heel to toe), turned to point forward; its y is up
        (0.0, 0.1, 0.07, 3.0, 0, 0.028), (0.03, 0.118, 0.11, 3.2, 0, 0.045), (0.12, 0.122, 0.118, 3.2, 0, 0.048),
        (0.2, 0.118, 0.085, 3.0, 0, 0.037), (0.25, 0.1, 0.06, 2.6, 0, 0.03), (0.27, 0.06, 0.032, 2.2, 0, 0.024),
    ], 32)
    piece(f"boot {side}", foot, shin, "main", at=(x, 0.085, 0.0), rot=X90)
    piece(f"toe cap {side}", loft([(0.0, 0.12, 0.08, 3.0, 0, 0.038), (0.045, 0.122, 0.072, 3.0, 0, 0.036), (0.07, 0.1, 0.054, 2.6, 0, 0.03), (0.082, 0.06, 0.03, 2.2, 0, 0.025)], 32), shin, "light", at=(x, -0.1, 0.004), rot=X90)
    piece(f"sole {side}", rounded_box(0.128, 0.29, 0.022, 0.008), shin, "rubber", at=(x, -0.045, 0.011))
    piece(f"heel {side}", rounded_box(0.11, 0.06, 0.036, 0.008), shin, "rubber", at=(x, 0.07, 0.024))
    side_disc(f"ankle {side}", shin, (x + s * 0.062, 0.0, 0.125), s, 0.026)
mirror(leg)

# --- The muzzle: where shots leave ---
muzzle = bpy.data.objects.new("muzzle", None)
muzzle.empty_display_type = "SPHERE"
muzzle.empty_display_size = 0.05
body.objects.link(muzzle)
muzzle.parent = rig
muzzle.parent_type = "BONE"
muzzle.parent_bone = "foreArmR"
bpy.context.view_layer.update()
muzzle.matrix_world = Matrix.Translation(Vector(MUZZLE))

# --- Clips: v2's, the hip drops scaled for his longer legs, played round a fighting stance ---
# Not a crash test dummy standing to attention: hips sunk and tipped forward, knees bent, shoulders hunched over,
# head up watching ahead, feet apart, the free fist up in a guard, the cannon arm cocked. (Legs and arms swing
# forward with -X; the hips and spine lean forward with +X. The hips' lean carries the legs back with it, so the
# thighs go further forward to keep the feet flat: thigh + shin + hips is about 0.)
GUARD = {
    "hips": (0.2, 0, 0),
    "spine": (0.32, 0, 0),
    "head": (-0.48, 0, 0),
    "thighL": (-0.6, 0, -0.15), "thighR": (-0.6, 0, 0.15),
    "shinL": (0.5, 0, 0), "shinR": (0.5, 0, 0),
    "upperArmL": (-0.4, 0, 0.18), "foreArmL": (-1.25, 0, 0),
    "upperArmR": (-0.42, 0, 0.22), "foreArmR": (-0.5, 0, 0),
}
RUNNING = {
    "hips": (0.16, 0, 0),
    "spine": (0.16, 0, 0),
    "head": (-0.28, 0, 0),
    "thighL": (-0.18, 0, -0.03), "thighR": (-0.18, 0, 0.03),
    "shinL": (0.22, 0, 0), "shinR": (0.22, 0, 0),
    "foreArmL": (-0.5, 0, 0),
}
AIRBORNE = {"spine": (0.08, 0, 0), "head": (-0.1, 0, 0), "foreArmL": (-0.6, 0, 0)}
add_clips(rig, hip_scale=HIP_Z / 0.71, stance={
    "idle": (GUARD, -0.06),
    "run": (RUNNING, -0.035),
    "jump": (AIRBORNE, 0.0),
    "fall": (AIRBORNE, 0.0),
    "doubleJump": (AIRBORNE, 0.0),
})

# --- Guide: 1.7 m ---
g = rounded_box(0.8, 0.5, 1.7, 0.01)
bmesh.ops.translate(g, vec=Vector((0, 0, 0.85)), verts=g.verts)
gm = bpy.data.meshes.new("height guide")
g.to_mesh(gm)
g.free()
guide = bpy.data.objects.new("Height guide 1.7 m", gm)
guide.display_type = "WIRE"
guide.hide_render = True
guide.hide_select = True
guides.objects.link(guide)

if os.path.exists(EXPORT_SCRIPT):
    bpy.data.texts.load(EXPORT_SCRIPT, internal=True).name = "export_hero.py"

tris = 0
for o in [*PIECES, suit]:
    o.data.calc_loop_triangles()
    tris += len(o.data.loop_triangles)
bpy.ops.wm.save_as_mainfile(filepath=OUT)
print(f"Wrote {OUT}: {len(BONES)} bones, {len(PIECES)} pieces and the suit, {tris} triangles")
