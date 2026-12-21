"""Exports Ultraguy from ultraguy.blend to the game: public/models/hero.glb.

    npm run blender:export      (exports, then runs the contract test)
    or in Blender: Scripting tab -> export_hero.py -> Run Script (save first; then run `npm test`)

How the model is set up for it (make_starter.py builds this):
  - everything to export is in the "Ultraguy" collection;
  - "Ultraguy Rig" is the armature, with the contract's bone names (docs/models.md);
  - each piece is a mesh parented to a bone (select the piece, then the bone, Ctrl+P -> Bone). The
    export joins them into one mesh skinned 100% to those bones, so they move rigidly with them.
    (A mesh you've skinned yourself, with an Armature modifier, is exported as it is.)
  - "muzzle" is an empty parented to foreArmR at the cannon's mouth;
  - one action per clip (idle, run, jump, fall, doubleJump, slide, death, shoot, hurt), in place.

Writes to ULTRAGUY_OUT if that's set (handy for trying an export without replacing the game's model).
Your .blend file is left exactly as it was.
"""
import os

import bpy

blend_dir = bpy.path.abspath("//") or os.getcwd()
OUT = os.environ.get("ULTRAGUY_OUT") or os.path.normpath(os.path.join(blend_dir, "..", "..", "public", "models", "hero.glb"))

rig = bpy.data.objects.get("Ultraguy Rig")
body = bpy.data.collections.get("Ultraguy")
if rig is None or body is None:
    raise SystemExit('Needs an armature "Ultraguy Rig" in a collection "Ultraguy" (see make_starter.py).')

if bpy.context.object and bpy.context.object.mode != "OBJECT":
    bpy.ops.object.mode_set(mode="OBJECT")

pieces = [o for o in body.all_objects if o.type == "MESH" and o.parent == rig and o.parent_type == "BONE"]
skinned = [o for o in body.all_objects if o.type == "MESH" and any(m.type == "ARMATURE" for m in o.modifiers)]
empties = [o for o in body.all_objects if o.type == "EMPTY"]

# Each bone-parented piece, modifiers applied, in world space, skinned fully to its bone... taken with the rig at
# rest: the skin binds each piece to its bone's rest place, so a piece taken where a pose had put it (the file
# saved on a clip's frame) would carry that pose twice in the game (his legs bent twice as far as the clip says)
was_pose = rig.data.pose_position
rig.data.pose_position = "REST"
bpy.context.view_layer.update()
depsgraph = bpy.context.evaluated_depsgraph_get()
temp = []
for o in pieces:
    mesh = bpy.data.meshes.new_from_object(o.evaluated_get(depsgraph))
    mesh.transform(o.matrix_world)
    t = bpy.data.objects.new(f"{o.name} (export)", mesh)
    body.objects.link(t)
    t.vertex_groups.new(name=o.parent_bone).add(range(len(mesh.vertices)), 1.0, "REPLACE")
    temp.append(t)
rig.data.pose_position = was_pose
bpy.context.view_layer.update()

# ...joined into one mesh on the rig
joined = None
if temp:
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for t in temp:
        t.select_set(True)
    bpy.context.view_layer.objects.active = temp[0]
    bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = "Ultraguy body"
    joined.parent = rig
    joined.matrix_parent_inverse = rig.matrix_world.inverted()
    joined.modifiers.new("Armature", "ARMATURE").object = rig

# Export just the rig, the body, any meshes skinned by hand, and the empties (the muzzle)
for o in bpy.context.view_layer.objects:
    o.select_set(False)
for o in [rig, *([joined] if joined else []), *skinned, *empties]:
    o.select_set(True)
bpy.context.view_layer.objects.active = rig

os.makedirs(os.path.dirname(OUT), exist_ok=True)
try:
    bpy.ops.export_scene.gltf(
        filepath=OUT,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_skins=True,
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_materials="EXPORT",
    )
finally:
    # Leave the file as it was
    if joined:
        mesh = joined.data
        bpy.data.objects.remove(joined)
        bpy.data.meshes.remove(mesh)

size = os.path.getsize(OUT) / 1024
print(f"Exported {OUT}: {size:.1f} KB. Run `npm test` to check it against the contract (docs/models.md).")
