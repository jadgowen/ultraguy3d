"""Gallery shots of a concept, in a studio: a dark backdrop, a floor that catches his shadow, a warm key light,
mint and orange rims.

    blender art/blender/concepts/NAME.blend --background --python art/blender/concepts/render_gallery.py -- OUTDIR [SHOTS]

SHOTS (comma-separated, default all): hero (low three-quarter front), aim (the cannon raised, from his cannon
side), back (three-quarter from behind, the way you see him in play), side (profile), face (close on his head).
Writes OUTDIR/NAME-SHOT.jpg. He's posed in the idle clip's first frame: the fighting stance.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
OUT = os.path.abspath(args[0] if args else ".")
NAME = os.path.splitext(os.path.basename(bpy.data.filepath))[0]
SHOTS = (args[1] if len(args) > 1 else "hero,aim,back,side,face").split(",")
os.makedirs(OUT, exist_ok=True)

scene = bpy.context.scene
rig = bpy.data.objects["Ultraguy Rig"]
rig.animation_data.action = bpy.data.actions["idle"]
scene.frame_set(1)
# How far his body leans (so the cannon can be raised level for the aim shot)
LEAN = 0.2 + 0.32

engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
scene.render.engine = next((e for e in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT") if e in engines), "BLENDER_WORKBENCH")
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 90
scene.view_settings.view_transform = "Standard"  # his colours as they are (AgX washes the orange to peach)
scene.view_settings.look = "None"
try:
    scene.eevee.use_shadows = True
    scene.eevee.use_raytracing = True
except AttributeError:
    pass

world = scene.world or bpy.data.worlds.new("studio")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value = (0.0035, 0.004, 0.006, 1)
bg.inputs["Strength"].default_value = 1.0

# The floor: dark, a little glossy, fading into the backdrop
floor_me = bpy.data.meshes.new("floor")
floor_me.from_pydata([(-80, -80, 0), (80, -80, 0), (80, 80, 0), (-80, 80, 0)], [], [(0, 1, 2, 3)])
floor = bpy.data.objects.new("floor", floor_me)
scene.collection.objects.link(floor)
fm = bpy.data.materials.new("floor")
fm.use_nodes = True
nt = fm.node_tree
b = nt.nodes.get("Principled BSDF")
b.inputs["Roughness"].default_value = 0.55
# A pool of floor round him, fading to black (no horizon): a spherical gradient 4 m across
tc = nt.nodes.new("ShaderNodeTexCoord")
mp = nt.nodes.new("ShaderNodeMapping")
mp.inputs["Scale"].default_value = (0.25, 0.25, 0.25)
gr = nt.nodes.new("ShaderNodeTexGradient")
gr.gradient_type = "SPHERICAL"
nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
nt.links.new(mp.outputs["Vector"], gr.inputs["Vector"])
mix = nt.nodes.new("ShaderNodeMix")
mix.data_type = "RGBA"
mix.inputs[6].default_value = (0.0035, 0.004, 0.006, 1)
mix.inputs[7].default_value = (0.05, 0.052, 0.062, 1)
nt.links.new(gr.outputs["Fac"], mix.inputs["Factor"])
nt.links.new(mix.outputs[2], b.inputs["Base Color"])
spec = "Specular IOR Level" if "Specular IOR Level" in b.inputs else "Specular"
dim = nt.nodes.new("ShaderNodeMath")
dim.operation = "MULTIPLY"
dim.inputs[1].default_value = 0.35
nt.links.new(gr.outputs["Fac"], dim.inputs[0])
nt.links.new(dim.outputs[0], b.inputs[spec])
floor_me.materials.append(fm)


def area(name, energy, loc, size, color, look_at=(0, 0, 1.0)):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = energy
    d.size = size
    d.color = color
    o = bpy.data.objects.new(name, d)
    scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = (Vector(look_at) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    return o


area("key", 420, (-2.2, -3.2, 3.4), 2.0, (1.0, 0.93, 0.85))
area("fill", 70, (3.2, -2.4, 1.2), 3.0, (0.75, 0.82, 1.0))
area("rim mint", 450, (2.4, 2.8, 2.6), 1.0, (0.35, 1.0, 0.82))
area("rim warm", 300, (-2.6, 2.6, 2.2), 1.0, (1.0, 0.55, 0.2))
area("top", 90, (0, 0.2, 4.5), 1.5, (1, 1, 1))

cam_data = bpy.data.cameras.new("cam")
cam = bpy.data.objects.new("cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam


def aim():
    """The cannon raised level, the way the game raises it to fire."""
    rig.animation_data.action = None
    rig.pose.bones["upperArmR"].rotation_euler = (-math.pi / 2 - LEAN, 0, 0.05)
    rig.pose.bones["foreArmR"].rotation_euler = (0, 0, 0)
    rig.pose.bones["upperArmL"].rotation_euler = (-1.1, 0.0, -0.35)
    rig.pose.bones["foreArmL"].rotation_euler = (-0.9, 0, 0)
    bpy.context.view_layer.update()


def shoot(shot, deg, dist, height, at_z, lens=50, size=(960, 1200), at_y=0.0):
    """A camera round him at `deg` (0 in front, 90 his left, -90 his right, 180 behind)."""
    a = math.radians(deg)
    target = Vector((0, at_y, at_z))
    cam.location = Vector((math.sin(a) * dist, -math.cos(a) * dist, height))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam_data.lens = lens
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.render.filepath = os.path.join(OUT, f"{NAME}-{shot}.jpg")
    bpy.ops.render.render(write_still=True)


def head_pos():
    bpy.context.view_layer.update()
    h = rig.pose.bones["head"]
    return rig.matrix_world @ (h.head + (h.tail - h.head) * 0.45)


def face_z():
    return head_pos().z - 0.06


def face_y():
    return head_pos().y


plan = {
    "hero": lambda: shoot("hero", 28, 3.6, 0.55, 0.95, 40),
    "back": lambda: shoot("back", 150, 3.3, 1.9, 1.0, 42),
    "side": lambda: shoot("side", -90, 4.2, 1.0, 0.9, 45),
    "face": lambda: shoot("face", 24, 2.0, 1.66, face_z(), 60, (960, 960), face_y()),
    "lineup": lambda: shoot("lineup", 24, 4.4, 1.05, 0.92, 50, (720, 1120)),
    "aim": lambda: (aim(), shoot("aim", -42, 3.4, 1.15, 1.0, 40)),
}
for s in SHOTS:  # aim last: it changes his pose
    if s != "aim":
        plan[s]()
if "aim" in SHOTS:
    plan["aim"]()
print(f"Rendered {NAME}: {', '.join(SHOTS)} into {OUT}")
