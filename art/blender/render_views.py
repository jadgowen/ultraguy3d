"""Renders Ultraguy from four sides into one picture, to check the model by eye.

    blender art/blender/ultraguy-v2.blend --background --python art/blender/render_views.py -- OUT.png [ACTION FRAME]

Sets up a camera and lights for the render only (the file isn't saved). With an action and frame,
poses him first (to check animations). AIM=1 raises the cannon arm the way the game does when he
fires; VIEWS=side,3/4 picks which sides to render.
"""
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = os.path.abspath(args[0] if args else "views.png")
ACTION = args[1] if len(args) > 1 else None
FRAME = int(args[2]) if len(args) > 2 else 1
SIZE = 420

scene = bpy.context.scene
rig = bpy.data.objects["Ultraguy Rig"]
if ACTION:
    rig.animation_data.action = bpy.data.actions[ACTION]
scene.frame_set(FRAME)
if os.environ.get("AIM"):
    # Raise the cannon arm forward, level, as the game does when he fires or charges. First freeze
    # the pose where the frame put it (else the animation re-applies itself at render time).
    rig.animation_data.action = None
    pb = rig.pose.bones["upperArmR"]
    pb.rotation_mode = "XYZ"
    pb.rotation_euler = (-1.57, 0, 0)
    rig.pose.bones["foreArmR"].rotation_euler = (0, 0, 0)
    bpy.context.view_layer.update()

engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
scene.render.engine = next((e for e in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT") if e in engines), "BLENDER_WORKBENCH")
scene.render.resolution_x = scene.render.resolution_y = SIZE
scene.render.film_transparent = False
scene.render.image_settings.file_format = "PNG"
# Plain sRGB, as the game draws (Blender's default view transform washes colours out)
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"

world = bpy.data.worlds.new("render") if not scene.world else scene.world
scene.world = world
if not world.node_tree:
    world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.29, 0.33, 0.47, 1)  # the sprite sheet's backdrop
bg.inputs["Strength"].default_value = 0.6

def light(name, kind, energy, loc, rot):
    data = bpy.data.lights.new(name, kind)
    data.energy = energy
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    return obj

light("key", "SUN", 3.5, (2, -3, 4), (math.radians(50), 0, math.radians(30)))
light("fill", "SUN", 1.2, (-3, -1, 2), (math.radians(70), 0, math.radians(-60)))
light("rim", "SUN", 2.0, (0, 3, 3), (math.radians(-55), 0, math.radians(180)))

cam_data = bpy.data.cameras.new("cam")
cam_data.type = "ORTHO"
cam_data.ortho_scale = 2.0 / float(os.environ.get("ZOOM", "1"))
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
target = Vector((0, 0, float(os.environ.get("AT", "0.86"))))  # ZOOM=2.5 AT=1.4: a close look at his head

# Front, three-quarter, side (his right, the cannon side), back
VIEWS = [("front", 0), ("3/4", 40), ("side", 90), ("back", 180)]
if os.environ.get("VIEWS"):  # e.g. VIEWS=side for animation checks
    VIEWS = [v for v in VIEWS if v[0].replace("/", "") in os.environ["VIEWS"].split(",")]
tiles = []
for name, deg in VIEWS:
    a = math.radians(deg)
    cam.location = target + Vector((-math.sin(a) * 5, -math.cos(a) * 5, 0.6))
    direction = target - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    path = OUT.replace(".png", f"-{name.replace('/', '')}.png")
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    tiles.append(np.array(img.pixels[:], dtype=np.float32).reshape(SIZE, SIZE, 4))
    bpy.data.images.remove(img)
    os.remove(path)

sheet = np.concatenate(tiles, axis=1)
out = bpy.data.images.new("sheet", SIZE * len(tiles), SIZE)
out.pixels[:] = sheet.ravel()
out.filepath_raw = OUT
out.file_format = "PNG"
out.save()
print(f"Rendered {OUT} ({scene.render.engine})")
