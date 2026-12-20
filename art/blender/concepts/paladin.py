"""PALADIN: the knight. A tall crested helm with a T-shaped visor and a halo of light turning behind it, broad
rounded pauldrons rimmed in gold, a sunburst on the breastplate, a tabard falling front and back, and a fusion
lance for an arm: a long tapering barrel ringed with glowing coils, heat fins, a crown at the muzzle.

    blender --background --python art/blender/concepts/paladin.py
"""
import math
import os
import sys

import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BACK, FRONT, X90, Y90, Builder, cyl, gem, loft, rbox, torus, wedge  # noqa: E402

B = Builder("paladin", dict(sx=0.23, sz=1.41, ex=0.25, ez=1.12, wx=0.26, wz=0.87, hx=0.105, spineTop=1.41, neck=1.48, top=1.75, muzzle=0.52), palette={
    "light": ("#ffd98a", dict(roughness=0.3, metallic=0.55, coat=0.4)),  # gilt trim
    "dark": ("#2a2236", dict(roughness=0.75)),
    "cloth": ("#3a2a52", dict(roughness=0.8)),
})
B.suit(torso=1.05, arms=1.05, legs=1.05)
P = B.piece

# --- The helm: tall, a crest, a T visor ---
B.head([
    (1.49, 0.11, 0.12, 2.6, -0.03), (1.52, 0.18, 0.2, 2.8, -0.014), (1.57, 0.212, 0.245, 3.0, -0.002),
    (1.63, 0.216, 0.255, 3.0, 0.004), (1.69, 0.2, 0.245, 2.8, 0.008), (1.73, 0.16, 0.21, 2.5, 0.01),
    (1.75, 0.08, 0.12, 2.2, 0.01), (1.755, 0.0, 0.0, 2.0, 0.01),
])
VA = math.radians(50)
B.strip("visor", "visor", FRONT - VA, FRONT + VA, lambda t: 1.613, lambda t: 1.628, out=0.003, thick=0.008, cols=36, rows=1)
B.strip("visor stem", "visor", FRONT - math.radians(5), FRONT + math.radians(5), lambda t: 1.54, lambda t: 1.62, out=0.003, thick=0.008, cols=3, rows=4)
B.strip("brow band", "light", FRONT - math.radians(70), FRONT + math.radians(70), lambda t: 1.632, lambda t: 1.652, out=0.006, thick=0.008, cols=36, rows=1)
B.strip("cheek guard L", "light", FRONT + math.radians(18), FRONT + math.radians(75), lambda t: 1.505 + 0.02 * t, lambda t: 1.6, out=0.008, thick=0.01, cols=12, rows=3)
B.strip("cheek guard R", "light", FRONT - math.radians(75), FRONT - math.radians(18), lambda t: 1.525 - 0.02 * t, lambda t: 1.6, out=0.008, thick=0.01, cols=12, rows=3)
# The crest: a blade front to back over the crown
crest = bmesh.new()
pts = [(-0.11, 1.66), (-0.09, 1.74), (-0.02, 1.81), (0.08, 1.83), (0.17, 1.79), (0.2, 1.72), (0.12, 1.73), (0.04, 1.74), (-0.04, 1.71)]
vs = [crest.verts.new((0, y, z)) for y, z in pts]
f = crest.faces.new(vs)
bmesh.ops.triangulate(crest, faces=[f])
bmesh.ops.solidify(crest, geom=crest.faces[:], thickness=0.016)
bmesh.ops.translate(crest, vec=(0.008, 0, 0), verts=crest.verts)
P("crest", crest, "head", "light", sharp=30)
# The halo, standing behind his head
P("halo", torus(0.16, 0.008, 48, 8), "head", "glow", at=(0, 0.17, 1.66), rot=X90)
P("halo mount", rbox(0.02, 0.1, 0.02, 0.006), "head", "metal", at=(0, 0.135, 1.6))
for k in range(8):
    a = k * math.pi / 4
    P(f"halo spike {k + 1}", wedge(0.014, 0.006, 0.05, 0.1), "head", "light", at=(math.cos(a) * 0.19, 0.17, 1.66 + math.sin(a) * 0.19), rot=(0, math.pi / 2 - a, 0))

# --- The breastplate, the sunburst, the gorget ---
P("cuirass", loft([
    (1.1, 0.3, 0.2, 2.8), (1.18, 0.37, 0.25, 2.8, 0, -0.012), (1.28, 0.44, 0.28, 2.8, 0, -0.02),
    (1.36, 0.44, 0.27, 2.8, 0, -0.014), (1.42, 0.36, 0.22, 2.6), (1.45, 0.24, 0.18, 2.4),
], 48), "spine", "main")
P("gorget", loft([(1.4, 0.26, 0.22, 2.6), (1.45, 0.22, 0.2, 2.4), (1.5, 0.17, 0.17, 2.2)], 36), "spine", "light")
P("sunburst", cyl(0.05, 0.045, 0.02), "spine", "light", at=(0, -0.158, 1.29), rot=(math.pi / 2 - 0.1, 0, 0))
P("sun core", gem(0.028, (1, 0.5, 1)), "spine", "glow", at=(0, -0.172, 1.29))
for k in range(12):
    a = k * math.pi / 6
    r = 0.085 if k % 2 == 0 else 0.07
    B.bar(f"sun ray {k + 1}", "spine", "light", (math.cos(a) * 0.055, -0.158, 1.29 + math.sin(a) * 0.055), (math.cos(a) * r, -0.15 + abs(math.cos(a)) * 0.01, 1.29 + math.sin(a) * r), 0.012, 0.008)
for i, (z, w) in enumerate(((1.07, 0.29), (1.02, 0.285))):
    P(f"fauld {i + 1}", loft([(z - 0.02, w - 0.01, 0.2, 2.8), (z, w, 0.21, 2.8), (z + 0.02, w - 0.01, 0.2, 2.8)], 40), "spine" if z > 1.04 else "hips", "main")
    P(f"fauld trim {i + 1}", torus(0.5, 0.006, 40, 6), "spine" if z > 1.04 else "hips", "light", at=(0, 0, z - 0.02), scale=(w, 0.21, 1))
P("belt", loft([(0.93, 0.31, 0.22, 2.8), (0.94, 0.32, 0.23, 2.8), (0.98, 0.32, 0.23, 2.8), (0.99, 0.31, 0.22, 2.8)], 44), "hips", "dark")
P("buckle", gem(0.03, (1, 0.5, 1.2)), "hips", "light", at=(0, -0.118, 0.957))


# The tabard: front and back panels from the belt, swung forward at the hem so they hang in his stance
def tabard(name, front, length, width):
    bm = bmesh.new()
    cols, rows = 4, 8
    grid = []
    for i in range(cols + 1):
        u = i / cols - 0.5
        col = []
        for j in range(rows + 1):
            v = j / rows
            z = 0.93 - length * v - (0.04 * (1 - abs(u) * 2) if j == rows else 0)
            y = (-0.125 - 0.02 * v - 0.12 * v * v) if front else (0.12 + 0.02 * v - 0.1 * v * v)
            col.append(bm.verts.new((u * width * (1 + 0.15 * v), y, z)))
        grid.append(col)
    for c0, c1 in zip(grid, grid[1:]):
        for j in range(rows):
            bm.faces.new((c0[j], c1[j], c1[j + 1], c0[j + 1]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.01)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    P(name, bm, "hips", "cloth")
tabard("tabard front", True, 0.42, 0.15)
tabard("tabard back", False, 0.5, 0.18)
B.bar("tabard stripe", "hips", "light", (0, -0.13, 0.9), (0, -0.16, 0.6), 0.03, 0.012)


# --- Pauldrons: broad and round, gilt-rimmed; plated arms ---
def arm(s, side):
    up, fore = f"upperArm{side}", f"foreArm{side}"
    P(f"pauldron {side}", loft([(0.08, 0.0, 0.0), (0.075, 0.13, 0.15), (0.045, 0.24, 0.26), (0.0, 0.29, 0.3), (-0.06, 0.3, 0.31), (-0.075, 0.29, 0.3)], 40), up, "main", at=(s * 0.28, 0, 1.43), rot=(0, s * 0.3, 0))
    P(f"pauldron rim {side}", torus(0.5, 0.009, 40, 6), up, "light", at=(s * 0.258, 0, 1.358), rot=(0, s * 0.3, 0), scale=(0.3, 0.31, 1))
    P(f"pauldron stud {side}", gem(0.02, (1, 1, 1)), up, "light", at=(s * 0.35, 0, 1.47))
    P(f"rerebrace {side}", loft([(1.18, 0.12, 0.125), (1.24, 0.13, 0.135), (1.3, 0.125, 0.13)], 32), up, "main", at=(s * 0.245, 0, 0))
    P(f"couter {side}", loft([(-0.03, 0.08, 0.08), (0.0, 0.1, 0.1), (0.03, 0.06, 0.06)], 24), fore, "light", at=(s * 0.25, 0.03, 1.12), rot=(-1.4, 0, 0))
B.both(arm)
P("vambrace", loft([(0.88, 0.1, 0.11), (0.93, 0.13, 0.14, 2.6), (1.05, 0.13, 0.14, 2.6), (1.09, 0.11, 0.12)], 32), "foreArmL", "main", at=(0.258, 0, 0))
P("vambrace trim", torus(0.065, 0.006, 28, 6), "foreArmL", "light", at=(0.258, 0, 0.93))
P("gauntlet", rbox(0.072, 0.095, 0.085, 0.02), "foreArmL", "light", at=(0.262, -0.004, 0.83))
# The fusion lance
CX = -0.26
P("lance housing", loft([(0.86, 0.15, 0.16, 2.6), (0.92, 0.17, 0.18, 2.8), (1.06, 0.165, 0.175, 2.8), (1.1, 0.14, 0.15, 2.6)], 36), "foreArmR", "main", at=(CX, 0, 0))
P("housing trim", torus(0.085, 0.007, 32, 6), "foreArmR", "light", at=(CX, 0, 0.92))
P("lance", loft([(0.5, 0.05, 0.05), (0.52, 0.06, 0.06), (0.7, 0.085, 0.085), (0.86, 0.11, 0.11)], 32), "foreArmR", "barrel", at=(CX, 0, 0))
for i, z in enumerate((0.8, 0.72, 0.64)):
    r = 0.06 - i * 0.008
    P(f"coil {i + 1}", torus(r, 0.009, 32, 8), "foreArmR", "glow", at=(CX, 0, z))
for k in range(4):
    a = k * math.pi / 2 + math.pi / 4
    P(f"heat fin {k + 1}", wedge(0.012, 0.05, 0.14, 0.4), "foreArmR", "light", at=(CX + math.cos(a) * 0.075, math.sin(a) * 0.075, 0.78), rot=(0, 0, a))
P("crown", torus(0.04, 0.008, 28, 6), "foreArmR", "light", at=(CX, 0, 0.52))
for k in range(6):
    a = k * math.pi / 3
    P(f"crown point {k + 1}", wedge(0.012, 0.008, 0.04, 0.1), "foreArmR", "light", at=(CX + math.cos(a) * 0.042, math.sin(a) * 0.042, 0.49), rot=(math.pi, 0, 0))
P("lance bore", cyl(0.022, 0.022, 0.006), "foreArmR", "glow", at=(CX, 0, 0.502))


# --- Legs: plated, gilt knee cops, sabatons ---
def leg(s, side):
    x, thigh, shin = s * 0.105, f"thigh{side}", f"shin{side}"
    P(f"cuisse {side}", loft([(0.58, 0.15, 0.16, 2.6), (0.64, 0.175, 0.185, 2.6), (0.8, 0.18, 0.19, 2.6), (0.87, 0.16, 0.17, 2.4)], 36), thigh, "main", at=(x, -0.008, 0))
    P(f"knee cop {side}", loft([(0.45, 0.08, 0.06), (0.49, 0.13, 0.1), (0.54, 0.13, 0.1), (0.58, 0.08, 0.06)], 28), shin, "light", at=(x, -0.06, 0))
    P(f"knee wing {side}", wedge(0.01, 0.07, 0.08, 0.3), shin, "light", at=(x + s * 0.07, -0.02, 0.52), rot=(0, s * 0.5, 0))
    P(f"greave {side}", loft([(0.17, 0.12, 0.14), (0.24, 0.145, 0.165, 2.4), (0.38, 0.15, 0.17, 2.4), (0.45, 0.13, 0.15)], 32), shin, "main", at=(x, -0.005, 0))
    B.bar(f"greave ridge {side}", shin, "light", (x, -0.088, 0.44), (x, -0.08, 0.2), 0.014, 0.01)
    P(f"sabaton {side}", loft([(0.0, 0.12, 0.08, 2.8, 0, 0.03), (0.03, 0.135, 0.14, 3.0, 0, 0.05), (0.13, 0.135, 0.14, 3.0, 0, 0.055), (0.23, 0.12, 0.1, 2.8, 0, 0.045), (0.3, 0.06, 0.04, 2.4, 0, 0.035)], 28), shin, "main", at=(x, 0.095, 0), rot=X90)
    for i, yy in enumerate((-0.12, -0.08)):
        P(f"sabaton lame {side} {i}", rbox(0.13, 0.03, 0.06, 0.01), shin, "light", at=(x, yy, 0.045 + i * 0.012))
    P(f"sole {side}", rbox(0.135, 0.31, 0.022, 0.008), shin, "rubber", at=(x, -0.05, 0.011))
B.both(leg)

B.finish()
