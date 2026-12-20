"""SPECTRE: the stealth hunter. Lean and long-limbed, a faceless helm with one thin visor slit under a hood,
a scarf wrapped at the throat, a tattered cape, dark plates edged in orange, and a railgun for an arm: two long
rails with a charge channel glowing between them.

    blender --background --python art/blender/concepts/spectre.py
"""
import math
import os
import sys

import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BACK, FRONT, X90, Y90, Builder, cyl, loft, rbox, torus, wedge  # noqa: E402

B = Builder("spectre", dict(sx=0.205, sz=1.41, ex=0.225, ez=1.11, wx=0.235, wz=0.85, hx=0.095, spineTop=1.41, neck=1.48, top=1.74, muzzle=0.56))
B.suit(torso=0.92, arms=0.9, legs=0.92, neck=0.95)
P = B.piece

# --- The helm: smooth, faceless, long at the back ---
B.head([
    (1.49, 0.1, 0.1, 2.2, -0.02), (1.52, 0.17, 0.19, 2.4, -0.005), (1.57, 0.205, 0.235, 2.5, 0.008),
    (1.63, 0.21, 0.25, 2.5, 0.014), (1.68, 0.195, 0.24, 2.3, 0.02), (1.715, 0.15, 0.2, 2.2, 0.024),
    (1.735, 0.07, 0.11, 2.0, 0.02), (1.74, 0.0, 0.0, 2.0, 0.02),
])
VA = math.radians(48)
B.strip("visor", "visor", FRONT - VA, FRONT + VA, lambda t: 1.612 - 0.006 * (2 * t - 1) ** 2, lambda t: 1.624 - 0.004 * (2 * t - 1) ** 2, out=0.002, thick=0.008, cols=36, rows=1)
B.strip("face plate", "metalDark", FRONT - math.radians(55), FRONT + math.radians(55), lambda t: 1.52 + 0.03 * abs(2 * t - 1), lambda t: 1.606 - 0.006 * (2 * t - 1) ** 2, out=0.004, thick=0.008, cols=36, rows=3)
B.strip("cheek line L", "main", FRONT + math.radians(56), FRONT + math.radians(62), lambda t: 1.53, lambda t: 1.62, out=0.005, thick=0.006, cols=3, rows=4)
B.strip("cheek line R", "main", FRONT - math.radians(62), FRONT - math.radians(56), lambda t: 1.53, lambda t: 1.62, out=0.005, thick=0.006, cols=3, rows=4)

# The hood: a shell over the helm, open at the face, a point at the back
hood = loft([
    (1.53, 0.25, 0.27, 2.4, 0, 0.02), (1.60, 0.255, 0.29, 2.4, 0, 0.018), (1.67, 0.245, 0.285, 2.3, 0, 0.02),
    (1.72, 0.21, 0.26, 2.2, 0, 0.025), (1.755, 0.15, 0.21, 2.1, 0, 0.035), (1.775, 0.06, 0.12, 2.0, 0, 0.05), (1.78, 0, 0, 2, 0, 0.06),
], 40, caps=False)
gone = [f for f in hood.faces if f.calc_center_median().y < -0.03 and f.calc_center_median().z < 1.735]
bmesh.ops.delete(hood, geom=gone, context="FACES")
bmesh.ops.solidify(hood, geom=hood.faces[:], thickness=0.006)
P("hood", hood, "head", "dark")
P("scarf", torus(0.082, 0.024, 32, 10), "spine", "dark", at=(0, 0.0, 1.47), rot=(0.25, 0, 0), scale=(1.15, 1.05, 0.8))
P("scarf wrap", torus(0.08, 0.016, 32, 8), "spine", "main", at=(0, 0.005, 1.43), rot=(0.18, 0, 0), scale=(1.25, 1.1, 0.7))
# The tail of the scarf, falling at his left
B.bar("scarf tail", "spine", "dark", (0.07, -0.08, 1.42), (0.11, -0.1, 1.18), 0.06, 0.012)
B.bar("scarf tail end", "spine", "main", (0.11, -0.1, 1.18), (0.12, -0.105, 1.13), 0.06, 0.014)

# --- The cape: two panels from the shoulders, ragged at the hem ---
def cape(s):
    bm = bmesh.new()
    cols, rows = 8, 10
    grid = []
    for i in range(cols + 1):
        u = i / cols
        col = []
        for j in range(rows + 1):
            v = j / rows
            x = s * (0.02 + 0.17 * u + 0.05 * u * v)
            z = 1.44 - 0.7 * v - (0.07 if i % 2 else 0) * (v > 0.95) - 0.05 * math.sin(u * 3.1) * v
            # Built swinging forward at the hem, so it hangs straight down when he leans into his stance
            y = 0.13 + 0.03 * v - 0.3 * v * v + 0.025 * math.sin(u * math.pi * 2.5) * v - 0.03 * u * (1 - v)
            col.append(bm.verts.new((x, y, z)))
        grid.append(col)
    for c0, c1 in zip(grid, grid[1:]):
        for j in range(rows):
            bm.faces.new((c0[j], c1[j], c1[j + 1], c0[j + 1]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.008)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    P("cape L" if s > 0 else "cape R", bm, "spine", "dark")
cape(1)
cape(-1)
P("cape clasp", rbox(0.12, 0.03, 0.04, 0.01), "spine", "main", at=(0, 0.12, 1.42))

# --- Chest: lean, dark plates, an orange V edge, a slit core ---
P("cuirass", loft([
    (1.12, 0.26, 0.18, 2.8), (1.2, 0.33, 0.2, 3.0, 0, -0.005), (1.3, 0.39, 0.22, 3.0, 0, -0.01),
    (1.37, 0.38, 0.21, 2.8), (1.42, 0.3, 0.18, 2.6),
], 40), "spine", "metalDark")
for s in (1, -1):
    B.bar("chest edge" if s > 0 else "chest edge R", "spine", "main", (s * 0.17, -0.105, 1.37), (s * 0.03, -0.118, 1.2), 0.022, 0.012)
P("core slit", rbox(0.012, 0.01, 0.09, 0.004, 8), "spine", "glow", at=(0, -0.118, 1.28))
for i, z in enumerate((1.09, 1.05, 1.01)):
    P(f"ab plate {i + 1}", loft([(z - 0.015, 0.2, 0.15, 3), (z, 0.215, 0.16, 3), (z + 0.015, 0.2, 0.15, 3)], 32), "spine" if z > 1.04 else "hips", "metalDark")
P("belt", loft([(0.93, 0.27, 0.19, 3), (0.94, 0.28, 0.2, 3), (0.97, 0.28, 0.2, 3), (0.98, 0.27, 0.19, 3)], 40), "hips", "main")
P("buckle", rbox(0.05, 0.02, 0.04, 0.008), "hips", "metal", at=(0, -0.1, 0.955))
# A loincloth strip down the front
B.bar("waist cloth", "hips", "dark", (0, -0.1, 0.93), (0, -0.115, 0.7), 0.1, 0.008)
for s in (1, -1):
    P("hip blade" if s > 0 else "hip blade R", wedge(0.012, 0.09, 0.16, 0.3), "hips", "metalDark", at=(s * 0.14, 0, 0.86), rot=(0, s * 0.15, 0))


# --- Arms: slim plates, an orange stripe, a long gauntlet ---
def arm(s, side):
    up = f"upperArm{side}"
    P(f"shoulder {side}", loft([(1.48, 0.0, 0.0), (1.47, 0.1, 0.12), (1.44, 0.16, 0.17), (1.39, 0.18, 0.18), (1.35, 0.17, 0.17)], 32), up, "metalDark", at=(s * 0.24, 0, 0))
    P(f"shoulder stripe {side}", rbox(0.02, 0.16, 0.012, 0.004, 8), up, "main", at=(s * 0.31, 0, 1.42), rot=(0, s * 0.6, 0))
    P(f"bicep {side}", loft([(1.17, 0.095, 0.1), (1.24, 0.105, 0.11), (1.31, 0.1, 0.105)], 28), up, "metalDark", at=(s * 0.233, 0, 0))
    B.disc(f"elbow {side}", f"foreArm{side}", (s * 0.272, 0, 1.11), s, 0.028)
B.both(arm)
P("gauntlet", loft([(0.89, 0.085, 0.09), (0.94, 0.11, 0.115, 2.6), (1.06, 0.105, 0.11, 2.6), (1.1, 0.09, 0.095)], 28), "foreArmL", "metalDark", at=(0.235, 0, 0))
P("gauntlet edge", rbox(0.01, 0.1, 0.12, 0.004, 8), "foreArmL", "main", at=(0.291, 0, 0.99))
P("forearm blade", wedge(0.008, 0.03, 0.2, 0.15), "foreArmL", "metal", at=(0.295, 0.03, 0.98), rot=(0.25, 0, 0))
P("fist", rbox(0.06, 0.08, 0.075, 0.018), "foreArmL", "dark", at=(0.237, -0.003, 0.835))
# The railgun
CX = -0.235
P("rail housing", loft([(0.84, 0.13, 0.15, 3.0), (0.9, 0.15, 0.17, 3.2), (1.06, 0.14, 0.165, 3.0), (1.1, 0.11, 0.12, 2.8)], 32), "foreArmR", "metalDark", at=(CX, 0, 0))
P("housing stripe", rbox(0.008, 0.12, 0.17, 0.003, 8), "foreArmR", "main", at=(CX - 0.075, 0, 0.97))
for s in (1, -1):
    B.bar("rail" if s > 0 else "rail R", "foreArmR", "barrel", (CX + s * 0.035, -0.012, 0.86), (CX + s * 0.033, -0.02, 0.5), 0.022, 0.05)
    B.bar("rail tip" if s > 0 else "rail tip R", "foreArmR", "main", (CX + s * 0.033, -0.02, 0.52), (CX + s * 0.04, -0.03, 0.47), 0.022, 0.05)
B.bar("charge channel", "foreArmR", "glow", (CX, -0.014, 0.85), (CX, -0.02, 0.53), 0.012, 0.03)
for i, z in enumerate((0.82, 0.74, 0.66, 0.58)):
    P(f"rail coil {i + 1}", rbox(0.105, 0.07, 0.018, 0.006, 12), "foreArmR", "metal", at=(CX, -0.016, z))
P("rail bore", cyl(0.012, 0.012, 0.01), "foreArmR", "glow", at=(CX, -0.02, 0.5))
B.bar("scope", "foreArmR", "metal", (CX, 0.07, 1.0), (CX, 0.07, 0.82), 0.022, 0.022)
P("scope lens", cyl(0.011, 0.011, 0.004), "foreArmR", "visor", at=(CX, 0.07, 0.818))


# --- Legs: long, a dark shin with an orange stripe, pointed boots ---
def leg(s, side):
    x, thigh, shin = s * 0.095, f"thigh{side}", f"shin{side}"
    P(f"thigh {side}", loft([(0.58, 0.13, 0.14, 2.6), (0.66, 0.15, 0.16, 2.6), (0.8, 0.155, 0.165, 2.6), (0.87, 0.14, 0.15, 2.4)], 32), thigh, "metalDark", at=(x, -0.005, 0))
    P(f"thigh stripe {side}", rbox(0.008, 0.012, 0.18, 0.003, 8), thigh, "main", at=(x + s * 0.075, -0.02, 0.73))
    P(f"knee {side}", loft([(0.46, 0.07, 0.05), (0.5, 0.1, 0.08), (0.55, 0.09, 0.07)], 24), shin, "main", at=(x, -0.055, 0))
    P(f"shin {side}", loft([(0.16, 0.1, 0.12), (0.24, 0.12, 0.14, 2.4), (0.38, 0.13, 0.145, 2.4), (0.45, 0.11, 0.125)], 32), shin, "metalDark", at=(x, -0.004, 0))
    B.bar(f"shin stripe {side}", shin, "main", (x, -0.074, 0.44), (x, -0.07, 0.2), 0.014, 0.008)
    P(f"boot {side}", loft([(0.0, 0.1, 0.08, 2.6, 0, 0.02), (0.03, 0.115, 0.14, 2.8, 0, 0.045), (0.12, 0.115, 0.14, 2.8, 0, 0.05), (0.22, 0.1, 0.1, 2.6, 0, 0.04), (0.29, 0.05, 0.04, 2.2, 0, 0.03)], 28), shin, "metalDark", at=(x, 0.09, 0), rot=X90)
    P(f"sole {side}", rbox(0.115, 0.29, 0.022, 0.008), shin, "rubber", at=(x, -0.05, 0.011))
    P(f"boot cuff {side}", torus(0.055, 0.008, 24, 6), shin, "main", at=(x, 0.0, 0.16), scale=(1, 1.1, 1))
B.both(leg)

B.finish()
