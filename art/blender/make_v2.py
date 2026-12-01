"""Builds Ultraguy v2: art/blender/ultraguy-v2.blend, modelled on the 2D game's sprite.

    npm run blender:v2        (or: blender --background --python art/blender/make_v2.py -- --force)

Proportions and details follow the sprite (art/hero.mjs in the 2D game, about 0.08 m a pixel): a big
rounded helmet with a round ear disc and a two-tone mint visor, a chest plate with a diamond core gem,
a dark belt with a buckle, round shoulder pads, the dark suit at the thighs and upper arms, chunky
boots, and the arm cannon (an orange cuff, then a ringed grey barrel). Pieces are bevelled for a
chunky toy look, each parented to its bone like the starter file, so export_hero.py works on it.

Blender's axes: Z up, he faces -Y. Rest pose: standing, arms down (the game aims the cannon arm).
Builds a fresh file each time; won't replace an existing one without --force.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "ultraguy-v2.blend")
EXPORT_SCRIPT = os.path.join(HERE, "export_hero.py")
sys.path.insert(0, HERE)
from v2_clips import add_clips  # noqa: E402  (the nine animations, in their own file)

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
SHOULDER_Z = 1.12
BONES = [
    ("hips", None, (0, 0, 0.71), (0, 0, 0.80)),
    ("spine", "hips", (0, 0, 0.80), (0, 0, 1.10)),
    ("head", "spine", (0, 0, 1.13), (0, 0, 1.60)),
    ("upperArmL", "spine", (0.33, 0, SHOULDER_Z), (0.35, 0, 0.86)),
    ("foreArmL", "upperArmL", (0.35, 0, 0.86), (0.36, 0, 0.62)),
    ("upperArmR", "spine", (-0.33, 0, SHOULDER_Z), (-0.35, 0, 0.86)),
    ("foreArmR", "upperArmR", (-0.35, 0, 0.86), (-0.36, 0, 0.31)),
    ("thighL", "hips", (0.13, 0, 0.71), (0.13, 0, 0.47)),
    ("shinL", "thighL", (0.13, 0, 0.47), (0.13, 0, 0.24)),
    ("thighR", "hips", (-0.13, 0, 0.71), (-0.13, 0, 0.47)),
    ("shinR", "thighR", (-0.13, 0, 0.47), (-0.13, 0, 0.24)),
]
MUZZLE = (-0.36, 0, 0.31)  # the cannon's mouth: 0.81 m from the right shoulder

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

# --- Materials: the sprite's palette ---
def srgb(hexc):
    """A CSS hex colour as the linear RGBA Blender's colour fields expect (glTF stores linear too)."""
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (*[lin(int(hexc[i : i + 2], 16) / 255) for i in (1, 3, 5)], 1.0)


def material(name, color, emission=None, metallic=0.15, roughness=0.5):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    rgba = srgb(color)
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission:
        bsdf.inputs["Emission Color"].default_value = srgb(emission)
        bsdf.inputs["Emission Strength"].default_value = 1.0
    m.diffuse_color = rgba
    return m


MAT = {
    "main": material("main", "#f28c28", roughness=0.4),  # armour (recoloured per weapon)
    "light": material("light", "#ffc070", roughness=0.4),  # armour light (recoloured per weapon)
    "dark": material("dark", "#2b2540", roughness=0.7),  # the suit
    "visor": material("visor", "#5ef0c8", emission="#2aa088", roughness=0.2),
    "barrel": material("barrel", "#8a8fa8", metallic=0.6, roughness=0.3),  # the cannon (glows charging)
    "metal": material("metal", "#8a8fa8", metallic=0.6, roughness=0.35),  # ear discs, buckle, rings
    "metalDark": material("metalDark", "#55607a", metallic=0.5, roughness=0.4),
}

# --- Shapes ---
def bm_box(w, d, h):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((w, d, h)), verts=bm.verts)
    return bm


def bm_cyl(r1, r2, depth, segments=20):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r1, radius2=r2, depth=depth)
    return bm


def bm_sphere(rx, ry, rz, u=24, v=14):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1.0)
    bmesh.ops.scale(bm, vec=Vector((rx, ry, rz)), verts=bm.verts)
    return bm


def bm_torus(r, minor, segments=24, minor_segments=8):
    bm = bmesh.new()
    for i in range(segments):
        a = 2 * math.pi * i / segments
        ring = []
        for j in range(minor_segments):
            b = 2 * math.pi * j / minor_segments
            ring.append(bm.verts.new(((r + minor * math.cos(b)) * math.cos(a), (r + minor * math.cos(b)) * math.sin(a), minor * math.sin(b))))
        bm.verts.index_update()
        if i:
            for j in range(minor_segments):
                k = (j + 1) % minor_segments
                bm.faces.new((prev[j], prev[k], ring[k], ring[j]))
        else:
            first = ring
        prev = ring
    for j in range(minor_segments):
        k = (j + 1) % minor_segments
        bm.faces.new((prev[j], prev[k], first[k], first[j]))
    return bm


def bm_band(r, height, half_angle, segments=24):
    """A curved strip round the front (-Y) of a circle of radius r: the visor."""
    bm = bmesh.new()
    cols = []
    for i in range(segments + 1):
        a = -math.pi / 2 - half_angle + 2 * half_angle * i / segments
        x, y = r * math.cos(a), r * math.sin(a)
        cols.append((bm.verts.new((x, y, -height / 2)), bm.verts.new((x, y, height / 2))))
    for (a0, a1), (b0, b1) in zip(cols, cols[1:]):
        bm.faces.new((a0, b0, b1, a1))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.02)
    return bm


PIECES = []


def piece(name, bm, bone, at, mat, rot=(0, 0, 0), bevel=0.0, smooth=False):
    """A mesh at `at` (rotated by `rot`, radians), on `bone`, with an optional rounded-edge bevel."""
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(MAT[mat])
    for p in mesh.polygons:
        p.use_smooth = smooth
    obj = bpy.data.objects.new(name, mesh)
    body.objects.link(obj)
    if bevel:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 3
        mod.limit_method = "ANGLE"
        mod.harden_normals = True  # flat faces stay flat, the bevels round off
        for p in mesh.polygons:
            p.use_smooth = True
    obj.parent = rig
    obj.parent_type = "BONE"
    obj.parent_bone = bone
    bpy.context.view_layer.update()
    obj.matrix_world = Matrix.Translation(Vector(at)) @ Matrix.Rotation(rot[2], 4, "Z") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[0], 4, "X")
    PIECES.append(obj)
    return obj


X90 = (math.pi / 2, 0, 0)  # a cylinder lying along Y
Y90 = (0, math.pi / 2, 0)  # a cylinder lying along X

# Helmet: big and round, a shine stripe on top, ear discs low on the sides, the visor across the front
piece("helmet", bm_sphere(0.32, 0.32, 0.29, 32, 18), "head", (0, 0.02, 1.42), "main", smooth=True)
for s in (1, -1):
    piece(f"ear disc {'L' if s > 0 else 'R'}", bm_cyl(0.1, 0.1, 0.07), "head", (s * 0.3, 0.04, 1.37), "metal", rot=Y90, bevel=0.012)
    piece(f"ear core {'L' if s > 0 else 'R'}", bm_cyl(0.05, 0.05, 0.08), "head", (s * 0.31, 0.04, 1.37), "metalDark", rot=Y90, smooth=True)
# The visor: a wide two-tone band hugging the front of the helmet, a dark rim under it
piece("visor", bm_band(0.325, 0.17, math.radians(62), 32), "head", (0, 0.02, 1.37), "visor", smooth=True)
piece("visor rim", bm_band(0.328, 0.03, math.radians(64), 32), "head", (0, 0.02, 1.275), "dark", smooth=True)

# Torso: chest plate with a diamond core gem, a collar, the suit at the neck, a belt with a buckle
piece("neck", bm_cyl(0.11, 0.11, 0.08), "spine", (0, 0.01, 1.12), "dark", smooth=True)
piece("chest", bm_box(0.5, 0.34, 0.3), "spine", (0, 0, 0.97), "main", bevel=0.05)
piece("collar", bm_box(0.42, 0.3, 0.05), "spine", (0, 0, 1.1), "light", bevel=0.02)
gem = bmesh.new()
bmesh.ops.create_icosphere(gem, subdivisions=0, radius=0.065)
bmesh.ops.scale(gem, vec=Vector((1, 0.6, 1.25)), verts=gem.verts)
piece("core gem", gem, "spine", (0, -0.17, 0.98), "visor")
piece("belt", bm_box(0.48, 0.32, 0.08), "hips", (0, 0, 0.8), "dark", bevel=0.02)
piece("buckle", bm_box(0.12, 0.04, 0.07), "hips", (0, -0.165, 0.8), "metal", bevel=0.012)
piece("pelvis", bm_box(0.4, 0.28, 0.12), "hips", (0, 0, 0.71), "dark", bevel=0.03)

# Shoulder pads: big and round
for s, bone in ((1, "upperArmL"), (-1, "upperArmR")):
    piece(f"shoulder pad {bone[-1]}", bm_sphere(0.15, 0.15, 0.13), bone, (s * 0.35, 0, SHOULDER_Z + 0.01), "light", smooth=True)

# Left arm: the suit, an armoured forearm, a fist
piece("upper arm L", bm_cyl(0.065, 0.065, 0.24), "upperArmL", (0.345, 0, 0.98), "dark", smooth=True)
piece("forearm L", bm_box(0.15, 0.15, 0.22), "foreArmL", (0.355, 0, 0.75), "main", bevel=0.035)
piece("fist L", bm_box(0.14, 0.15, 0.13), "foreArmL", (0.36, -0.01, 0.6), "light", bevel=0.04)

# Right arm: the suit, then the cannon: orange cuff, a ringed grey barrel, the bore
piece("upper arm R", bm_cyl(0.065, 0.065, 0.24), "upperArmR", (-0.345, 0, 0.98), "dark", smooth=True)
piece("cannon cuff", bm_cyl(0.135, 0.135, 0.16), "foreArmR", (-0.352, 0, 0.78), "main", bevel=0.03)
piece("cannon cuff rim", bm_cyl(0.145, 0.145, 0.035), "foreArmR", (-0.353, 0, 0.71), "light", bevel=0.012)
piece("cannon barrel", bm_cyl(0.12, 0.115, 0.38), "foreArmR", (-0.357, 0, 0.51), "barrel", smooth=True)
for i, z in enumerate((0.62, 0.48, 0.36)):
    piece(f"cannon ring {i + 1}", bm_torus(0.122, 0.016), "foreArmR", (-0.357, 0, z), "metalDark", smooth=True)
piece("cannon bore", bm_cyl(0.075, 0.075, 0.02), "foreArmR", (-0.36, 0, 0.315), "dark")

# Legs: the suit at the thighs, armoured shins, chunky boots with a dark sole
for s, side in ((1, "L"), (-1, "R")):
    x = s * 0.13
    piece(f"thigh {side}", bm_cyl(0.075, 0.07, 0.24), f"thigh{side}", (x, 0, 0.59), "dark", smooth=True)
    piece(f"knee {side}", bm_sphere(0.085, 0.085, 0.07, 16, 8), f"shin{side}", (x, -0.03, 0.46), "light", smooth=True)
    piece(f"shin {side}", bm_box(0.17, 0.19, 0.2), f"shin{side}", (x, 0, 0.35), "main", bevel=0.035)
    piece(f"boot {side}", bm_box(0.22, 0.34, 0.2), f"shin{side}", (x, -0.04, 0.12), "main", bevel=0.05)
    piece(f"boot top {side}", bm_box(0.2, 0.2, 0.05), f"shin{side}", (x, 0, 0.235), "light", bevel=0.02)
    piece(f"sole {side}", bm_box(0.23, 0.35, 0.04), f"shin{side}", (x, -0.04, 0.02), "dark", bevel=0.01)

# The muzzle: where shots leave
muzzle = bpy.data.objects.new("muzzle", None)
muzzle.empty_display_type = "SPHERE"
muzzle.empty_display_size = 0.05
body.objects.link(muzzle)
muzzle.parent = rig
muzzle.parent_type = "BONE"
muzzle.parent_bone = "foreArmR"
bpy.context.view_layer.update()
muzzle.matrix_world = Matrix.Translation(Vector(MUZZLE))

# --- Clips ---
add_clips(rig)

# --- Guide: 1.7 m ---
g = bm_box(0.8, 0.5, 1.7)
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

bpy.ops.wm.save_as_mainfile(filepath=OUT)
print(f"Wrote {OUT}: {len(BONES)} bones, {len(PIECES)} pieces")
