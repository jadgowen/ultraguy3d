"""Finds his armour clipping through itself as he animates: every clip, sampled through, each pair of rigid
pieces checked for overlap. Pieces that already touch at rest (a plate sitting in its socket) are fine; what's
reported is a pair that goes in deeper in a pose than at rest, and how deep (cm).

    blender art/blender/ultraguy-vanguard.blend --background --python art/blender/check_clipping.py [-- DEPTH_CM]

Prints one line per clip and frame with what clips, and a summary. Exit code 1 if anything goes deeper than
DEPTH_CM (default 1.5).
"""
import sys

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
LIMIT = float(args[0]) / 100 if args else 0.015
SAMPLES = 8

rig = bpy.data.objects["Ultraguy Rig"]
pieces = [o for o in bpy.data.collections["Ultraguy"].all_objects if o.type == "MESH" and o.parent == rig and o.parent_type == "BONE"]
# Small parts sit on bigger ones by design (vents, lights, rims): only the big shapes are checked against each other
big = [o for o in pieces if max(o.dimensions) > 0.07]
# Only a closed piece has an inside to clip into
closed = set()
for o in big:
    bm = bmesh.new()
    bm.from_mesh(o.data)
    if all(e.is_manifold for e in bm.edges):
        closed.add(o.name)
    bm.free()
BONE = {o.name: o.parent_bone for o in big}
RAYS = [Vector((0.31, 0.77, 0.56)).normalized(), Vector((-0.63, 0.12, -0.77)).normalized(), Vector((0.2, -0.95, 0.24)).normalized()]


def trees():
    bpy.context.view_layer.update()
    out = {}
    for o in big:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(o.matrix_world)
        bm.verts.ensure_lookup_table()
        out[o.name] = (BVHTree.FromBMesh(bm), [v.co.copy() for v in bm.verts])
        bm.free()
    return out


def inside(tree, co):
    """Odd crossings along most of three rays: inside a closed mesh."""
    votes = 0
    for d in RAYS:
        n, o = 0, co.copy()
        while n < 64:
            hit = tree.ray_cast(o, d)
            if hit[0] is None:
                break
            n += 1
            o = hit[0] + d * 1e-5
        votes += n % 2
    return votes >= 2


def depth(inner, outer):
    """How far `inner`'s verts go inside `outer` (a closed mesh), at most."""
    tree, _ = outer
    worst = 0.0
    for co in inner[1]:
        if inside(tree, co):
            worst = max(worst, tree.find_nearest(co)[3])
    return worst


def overlaps(t):
    names = list(t)
    found = {}
    for i, a in enumerate(names):
        for b in names[i + 1 :]:
            if BONE[a] == BONE[b] or not (a in closed or b in closed):
                continue  # rigid together, or neither has an inside
            if t[a][0].overlap(t[b][0]):
                found[(a, b)] = max(depth(t[a], t[b]) if b in closed else 0, depth(t[b], t[a]) if a in closed else 0)
    return found


rig.animation_data.action = None
for pb in rig.pose.bones:
    pb.rotation_euler = (0, 0, 0)
    pb.location = (0, 0, 0)
rest = overlaps(trees())
print(f"{len(big)} pieces checked ({len(closed)} closed); at rest {len(rest)} pairs touch")

bad = []
for action in bpy.data.actions:
    if action.name in ("shoot", "hurt", "charge"):  # overlays: layered over others in the game
        continue
    rig.animation_data.action = action
    f0, f1 = (int(x) for x in action.frame_range)
    worst = {}
    for k in range(SAMPLES + 1):
        f = round(f0 + (f1 - f0) * k / SAMPLES)
        bpy.context.scene.frame_set(f)
        for pair, d in overlaps(trees()).items():
            extra = d - rest.get(pair, 0.0)
            if extra > worst.get(pair, (0, 0))[0]:
                worst[pair] = (extra, f)
    deep = sorted(((d, f, pair) for pair, (d, f) in worst.items() if d > LIMIT), reverse=True)
    print(f"{action.name}: {'ok' if not deep else f'{len(deep)} pairs clip'}")
    for d, f, (a, b) in deep[:12]:
        print(f"    {d * 100:4.1f} cm  frame {f}: {a}  x  {b}")
    bad += [(action.name, d, a, b) for d, f, (a, b) in deep]

print(f"CLIPPING: {len(bad)} deeper than {LIMIT * 100:.1f} cm")
sys.exit(1 if bad else 0)
