"""Builds the starter Blender file for Ultraguy's model: art/blender/ultraguy.blend.

    npm run blender:starter     (or: blender --background --python art/blender/make_starter.py)

What's in it (see docs/models.md for the contract the game checks):
  - "Ultraguy Rig": an armature with the contract's bone names, the shoulder and muzzle where the game
    fires shots from, and the nine clip names as actions (each just the rest pose, to be animated).
  - Today's blocky pieces (the placeholder) as separate objects, each parented to its bone, with the
    named materials (main, light, barrel, dark, visor). Reshape them, or replace them with your own:
    anything parented to a bone in the "Ultraguy" collection gets exported, skinned to that bone.
  - "muzzle": an empty at the cannon's mouth, parented to foreArmR. Keep it at the end of the cannon.
  - Guides (not exported): a 1.7 m height box, and the 2D game's Ultraguy as a side-view reference
    (Right view, numpad 3).
  - The export script as a text block: run it from Blender's Scripting tab to export and check.

Builds a fresh file each time (it won't touch a file you've been working in unless you pass --force).

Blender's axes: Z is up and he faces -Y (Blender's Front view, numpad 1, looks at his face). The glTF
exporter turns that into the game's convention (+Y up, facing +Z).
"""
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "ultraguy.blend")
SHEET = os.path.join(HERE, "ref", "ultraguy-sheet.png")
SIDE_REF = os.path.join(HERE, "ref", "ultraguy-side.png")
EXPORT_SCRIPT = os.path.join(HERE, "export_hero.py")

if os.path.exists(OUT) and "--force" not in sys.argv:
    sys.exit(f"{OUT} already exists. It may have your work in it: pass --force to replace it.")

# Start from an empty scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0
scene.render.fps = 30


def gl(x, y, z):
    """The game's (glTF) coordinates, Y up and facing +Z, to Blender's: Z up and facing -Y."""
    return Vector((x, -z, y))


# --- Collections: what's exported, and guides that aren't ---
body = bpy.data.collections.new("Ultraguy")
guides = bpy.data.collections.new("Guides (not exported)")
scene.collection.children.link(body)
scene.collection.children.link(guides)

# --- Skeleton: bone, parent, head and tail (game coordinates). Heads are where the contract wants them. ---
BONES = [
    ("hips", None, (0, 0.86, 0), (0, 0.94, 0)),
    ("spine", "hips", (0, 0.94, 0), (0, 1.62, 0)),
    ("head", "spine", (0, 1.66, 0), (0, 1.95, 0)),
    ("upperArmL", "spine", (0.36, 1.42, 0), (0.36, 1.12, 0)),
    ("foreArmL", "upperArmL", (0.36, 1.12, 0), (0.36, 0.82, 0)),
    ("upperArmR", "spine", (-0.36, 1.42, 0), (-0.36, 1.06, 0)),
    ("foreArmR", "upperArmR", (-0.36, 1.06, 0), (-0.36, 0.54, 0)),
    ("thighL", "hips", (0.14, 0.86, 0), (0.14, 0.44, 0)),
    ("shinL", "thighL", (0.14, 0.44, 0), (0.14, 0.06, 0)),
    ("thighR", "hips", (-0.14, 0.86, 0), (-0.14, 0.44, 0)),
    ("shinR", "thighR", (-0.14, 0.44, 0), (-0.14, 0.06, 0)),
]
MUZZLE = (-0.36, 0.54, 0)  # 0.88 m from the right shoulder: where the game's shots leave

arm_data = bpy.data.armatures.new("Ultraguy Rig")
arm_data.display_type = "STICK"
rig = bpy.data.objects.new("Ultraguy Rig", arm_data)
rig.show_in_front = True
body.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
for name, parent, head, tail in BONES:
    b = arm_data.edit_bones.new(name)
    b.head = gl(*head)
    b.tail = gl(*tail)
    if parent:
        b.parent = arm_data.edit_bones[parent]
        b.use_connect = False
bpy.ops.object.mode_set(mode="OBJECT")
for pb in rig.pose.bones:
    pb.rotation_mode = "QUATERNION"

# --- Materials (names are the contract: main, light, barrel; others are left alone by the game) ---
def srgb(hexc):
    """A CSS hex colour as the linear RGBA Blender's colour fields expect (glTF stores linear too)."""
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (*[lin(int(hexc[i : i + 2], 16) / 255) for i in (1, 3, 5)], 1.0)


def material(name, color, emission=None, metallic=0.2, roughness=0.5):
    m = bpy.data.materials.new(name)
    m.use_fake_user = False
    bsdf = m.node_tree.nodes.get("Principled BSDF") if m.node_tree else None
    if bsdf is None:
        m.use_nodes = True
        bsdf = m.node_tree.nodes.get("Principled BSDF")
    rgba = srgb(color)
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission:
        bsdf.inputs["Emission Color"].default_value = srgb(emission)
        bsdf.inputs["Emission Strength"].default_value = 1.0
    m.diffuse_color = rgba  # the viewport's solid-mode colour
    return m


MATS = {  # the 2D game's Ultraguy: orange armour, dark purple suit, mint visor, grey cannon
    "main": material("main", "#f28c28", metallic=0.25, roughness=0.45),
    "light": material("light", "#ffc070", metallic=0.3, roughness=0.35),
    "barrel": material("barrel", "#8a8fa8", metallic=0.5, roughness=0.3),
    "dark": material("dark", "#2b2540", metallic=0.0, roughness=0.6),
    "visor": material("visor", "#5ef0c8", emission="#2aa088", metallic=0.0, roughness=0.3),
}

# --- The blockout: today's pieces (art/hero-model.mjs), each its own object on its bone ---
BONE_HEAD = {name: head for name, _, head, _ in BONES}


def box(w, h, d):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((w, d, h)), verts=bm.verts)  # game (w, h, d) -> Blender (x, y, z)
    return bm


def cyl(r_top, r_bottom, h):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=r_bottom, radius2=r_top, depth=h)
    return bm


PARTS = []
for s in ("L", "R"):
    PARTS += [
        (f"thigh{s}", box(0.17, 0.42, 0.2), f"thigh{s}", (0, -0.22, 0), "main"),
        (f"shin{s}", box(0.19, 0.3, 0.22), f"shin{s}", (0, -0.16, 0), "light"),
        (f"boot{s}", box(0.22, 0.12, 0.32), f"shin{s}", (0, -0.36, 0.05), "light"),
    ]
PARTS += [
    ("pelvis", box(0.42, 0.16, 0.26), "hips", (0, 0.02, 0), "dark"),
    ("torso", box(0.52, 0.5, 0.32), "spine", (0, 0.27, 0), "main"),
    ("chest light", box(0.18, 0.12, 0.04), "spine", (0, 0.36, 0.17), "visor"),
    ("shoulders", box(0.62, 0.14, 0.34), "spine", (0, 0.5, 0), "light"),
    ("helmet", box(0.34, 0.32, 0.34), "head", (0, 0, 0), "light"),
    ("visor", box(0.28, 0.08, 0.04), "head", (0, 0, 0.18), "visor"),
    ("crest", box(0.06, 0.16, 0.24), "head", (0, 0.2, -0.02), "main"),
    ("upper arm L", box(0.14, 0.3, 0.16), "upperArmL", (0, -0.15, 0), "main"),
    ("glove L", box(0.16, 0.2, 0.18), "foreArmL", (0, -0.12, 0), "light"),
    ("upper arm R", box(0.14, 0.36, 0.16), "upperArmR", (0, -0.18, 0), "main"),
    ("cannon forearm", cyl(0.1, 0.09, 0.26), "foreArmR", (0, -0.13, 0), "light"),
    ("cannon barrel", cyl(0.075, 0.09, 0.22), "foreArmR", (0, -0.36, 0), "barrel"),
    ("cannon bore", cyl(0.05, 0.05, 0.02), "foreArmR", (0, -0.48, 0), "dark"),
]


def parent_to_bone(obj, bone, world):
    """Parents obj to a bone of the rig, keeping it at `world` (a 4x4 matrix)."""
    obj.parent = rig
    obj.parent_type = "BONE"
    obj.parent_bone = bone
    bpy.context.view_layer.update()
    obj.matrix_world = world


for name, bm, bone, (x, y, z), mat in PARTS:
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(MATS[mat])
    obj = bpy.data.objects.new(name, mesh)
    body.objects.link(obj)
    hx, hy, hz = BONE_HEAD[bone]
    parent_to_bone(obj, bone, Matrix.Translation(gl(hx + x, hy + y, hz + z)))

# The muzzle: where shots leave. Keep it at the cannon's mouth if you reshape the cannon.
muzzle = bpy.data.objects.new("muzzle", None)
muzzle.empty_display_type = "SPHERE"
muzzle.empty_display_size = 0.05
muzzle.show_in_front = True
body.objects.link(muzzle)
parent_to_bone(muzzle, "foreArmR", Matrix.Translation(gl(*MUZZLE)))

# --- Clips: the nine actions, each the rest pose until animated ---
CLIPS = ["idle", "run", "jump", "fall", "doubleJump", "slide", "death", "shoot", "hurt"]
rig.animation_data_create()
for clip in CLIPS:
    action = bpy.data.actions.new(clip)
    action.use_fake_user = True  # keep it even while it's not the one assigned
    rig.animation_data.action = action
    for pb in rig.pose.bones:
        pb.keyframe_insert("rotation_quaternion", frame=1)
        pb.keyframe_insert("location", frame=1)
rig.animation_data.action = bpy.data.actions["idle"]

# --- Guides ---
# A 1.7 m box: how tall he should be (the game's contract allows 1.45-1.95 m)
gmesh = bpy.data.meshes.new("height guide")
gbm = box(0.7, 1.7, 0.4)
bmesh.ops.translate(gbm, vec=Vector((0, 0, 0.85)), verts=gbm.verts)
gbm.to_mesh(gmesh)
gbm.free()
guide = bpy.data.objects.new("Height guide 1.7 m", gmesh)
guide.display_type = "WIRE"
guide.hide_render = True
guide.hide_select = True
guides.objects.link(guide)

# The 2D Ultraguy, side view: the first frame of the 2D game's sprite sheet, cut out here
# (145 x 153 px, top left; Blender's pixel rows run bottom-up).
if os.path.exists(SHEET):
    sheet = bpy.data.images.load(SHEET)
    w, h = sheet.size
    px = np.array(sheet.pixels[:], dtype=np.float32).reshape(h, w, 4)
    fw, fh = 145, 153
    frame = px[h - fh : h, 0:fw, :].copy()
    side = bpy.data.images.new("Ultraguy 2D (side)", fw, fh, alpha=True)
    side.pixels[:] = frame.ravel()
    side.filepath_raw = SIDE_REF
    side.file_format = "PNG"
    side.save()
    bpy.data.images.remove(sheet)
    ref = bpy.data.objects.new("Reference: 2D Ultraguy (Right view)", None)
    ref.empty_display_type = "IMAGE"
    ref.data = side
    ref.empty_display_size = 2.0  # about his height, with the sprite's margin
    ref.empty_image_offset = (-0.5, -0.06)
    ref.empty_image_depth = "BACK"
    ref.show_empty_image_perspective = False  # only in the flat side view
    ref.show_empty_image_only_axis_aligned = True
    # Stand it up facing +X (the Right view looks at it), mirrored: the sprite faces right, he faces -Y
    ref.rotation_euler = (1.5708, 0, 1.5708)
    ref.scale = (-1, 1, 1)
    ref.location = (1.0, 0, 0)
    ref.hide_select = True
    guides.objects.link(ref)

# The export script, ready to run from the Scripting tab
if os.path.exists(EXPORT_SCRIPT):
    text = bpy.data.texts.load(EXPORT_SCRIPT, internal=True)
    text.name = "export_hero.py"

bpy.ops.wm.save_as_mainfile(filepath=OUT)
print(f"Wrote {OUT}: {len(BONES)} bones, {len(PARTS)} pieces, {len(CLIPS)} actions")
