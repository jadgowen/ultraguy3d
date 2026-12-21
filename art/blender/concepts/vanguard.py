"""VANGUARD: the heavy assault frame. A squat great-helm with one narrow visor slit under a heavy brow, a tall
gorget, a massive chest, triple-tier pauldrons, a reactor pack with exhaust stacks, and an autocannon for an
arm: three barrels in a shroud, an ammo drum on the side.

    blender --background --python art/blender/concepts/vanguard.py              (the gallery's, crouched)
    blender --background --python art/blender/concepts/vanguard.py -- --game    (the game's: standing tall,
        saved as art/blender/ultraguy-vanguard.blend; `npm run blender:export` then makes hero.glb)
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BACK, FRONT, X90, Y90, Builder, cyl, gem, loft, rbox, torus, wedge  # noqa: E402

B = Builder("vanguard", dict(sx=0.29, sz=1.42, ex=0.31, ez=1.13, wx=0.32, wz=0.88, hx=0.115, spineTop=1.42, neck=1.49, top=1.73, muzzle=0.6))
B.suit(torso=1.15, arms=1.2, legs=1.15, neck=1.1)
P = B.piece

# --- The helm ---
B.head([
    (1.485, 0.12, 0.12, 2.6, -0.05), (1.51, 0.2, 0.21, 3.0, -0.022), (1.56, 0.232, 0.25, 3.2, -0.004),
    (1.62, 0.238, 0.262, 3.2, 0.004), (1.67, 0.222, 0.246, 3.0, 0.01), (1.70, 0.17, 0.2, 2.6, 0.012),
    (1.716, 0.08, 0.1, 2.2, 0.012), (1.72, 0.0, 0.0, 2.0, 0.012),
])
VA = math.radians(62)
B.strip("visor", "visor", FRONT - VA, FRONT + VA, lambda t: 1.603 + 0.004 * abs(2 * t - 1), lambda t: 1.62 - 0.004 * abs(2 * t - 1), out=0.002, thick=0.01, cols=36, rows=1)
B.strip("visor housing", "metalDark", FRONT - VA - 0.06, FRONT + VA + 0.06, lambda t: 1.596, lambda t: 1.627, out=0.0005, thick=0.006, cols=36, rows=1)
B.strip("brow", "light", FRONT - math.radians(80), FRONT + math.radians(80), lambda t: 1.628, lambda t: 1.66 - 0.012 * abs(2 * t - 1), out=0.012, thick=0.02, cols=36, rows=2)
B.strip("jaw guard", "light", FRONT - math.radians(70), FRONT + math.radians(70), lambda t: 1.50 + 0.03 * abs(2 * t - 1), lambda t: 1.535 + 0.02 * abs(2 * t - 1), out=0.01, thick=0.016, cols=32, rows=2)
for i, x in enumerate((-0.033, -0.011, 0.011, 0.033)):
    _, y, _ = B.head_at(1.565, FRONT + x * 6)
    B.bar(f"face vent {i + 1}", "head", "metalDark", (x, y - 0.004, 1.548), (x, y - 0.006, 1.585), 0.009, 0.008)
B.strip("crest band", "light", BACK - math.radians(30), BACK + math.radians(30), lambda t: 1.53, lambda t: 1.66, out=0.004, thick=0.01, cols=12, rows=3)
for s in (1, -1):
    B.bar("temple fin" if s > 0 else "temple fin R", "head", "light", (s * 0.118, -0.01, 1.64), (s * 0.13, 0.13, 1.7), 0.022, 0.055)
    P("ear plug" if s > 0 else "ear plug R", cyl(0.034, 0.036, 0.03), "head", "metal", at=(s * 0.122, 0.02, 1.58), rot=Y90)
    P("ear glow" if s > 0 else "ear glow R", cyl(0.014, 0.014, 0.034), "head", "glow", at=(s * 0.124, 0.02, 1.58), rot=Y90)
# The gorget: a tall collar up round the neck
P("gorget", loft([(1.38, 0.3, 0.26, 3.0), (1.43, 0.28, 0.25, 3.0), (1.5, 0.24, 0.23, 2.8), (1.515, 0.22, 0.21, 2.6)], 40), "spine", "metalDark")
P("gorget rim", loft([(1.5, 0.25, 0.235, 2.8), (1.52, 0.245, 0.23, 2.8)], 40), "spine", "light")

# --- The chest: massive, a light plate on it, the core ---
P("cuirass", loft([
    (1.10, 0.32, 0.22, 3.0), (1.18, 0.42, 0.27, 3.2, 0, -0.01), (1.28, 0.5, 0.3, 3.4, 0, -0.015),
    (1.35, 0.48, 0.29, 3.2, 0, -0.01), (1.41, 0.38, 0.25, 2.8), (1.45, 0.28, 0.2, 2.6),
], 48), "spine", "main")
P("chest plate", loft([(0, 0.24, 0.16, 4.0), (0.012, 0.25, 0.17, 4.0), (0.024, 0.23, 0.15, 4.0)], 24), "spine", "light", at=(0, -0.163, 1.31), rot=(math.pi / 2 - 0.08, 0, 0))
P("core ring", torus(0.042, 0.011, 28, 6), "spine", "metal", at=(0, -0.19, 1.3), rot=X90)
P("core", gem(0.032), "spine", "glow", at=(0, -0.192, 1.3), sharp=20)
for s in (1, -1):
    B.bar("chest vent" if s > 0 else "chest vent R", "spine", "metalDark", (s * 0.15, -0.16, 1.36), (s * 0.2, -0.13, 1.25), 0.016, 0.012)
for i, (z, w, m) in enumerate(((1.08, 0.3, "light"), (1.04, 0.28, "metalDark"), (1.0, 0.29, "main"))):
    P(f"ab band {i + 1}", loft([(z - 0.018, w - 0.015, 0.19, 3.2), (z, w, 0.205, 3.2), (z + 0.018, w - 0.015, 0.19, 3.2)], 36), "spine" if z > 1.05 else "hips", m)
P("belt", loft([(0.925, 0.32, 0.23, 3.4), (0.935, 0.335, 0.24, 3.6), (0.98, 0.335, 0.24, 3.6), (0.99, 0.32, 0.23, 3.4)], 44), "hips", "dark")
P("buckle", rbox(0.1, 0.03, 0.07, 0.012), "hips", "metal", at=(0, -0.125, 0.957))
P("buckle glow", rbox(0.05, 0.008, 0.012, 0.004), "hips", "glow", at=(0, -0.141, 0.957))
for s in (1, -1):
    # (hung off the thigh, so it swings with the stride instead of the thigh swinging through it)
    P("tasset" if s > 0 else "tasset R", rbox(0.11, 0.03, 0.14, 0.012), "thighL" if s > 0 else "thighR", "light", at=(s * 0.1, -0.13, 0.84), rot=(0.12, 0, s * 0.1))
# The reactor pack, exhaust stacks
P("reactor", rbox(0.3, 0.12, 0.3, 0.03), "spine", "main", at=(0, 0.2, 1.28))
P("reactor ring", torus(0.06, 0.012, 32, 6), "spine", "metalDark", at=(0, 0.262, 1.28), rot=X90)
P("reactor core", cyl(0.05, 0.05, 0.01), "spine", "glow", at=(0, 0.262, 1.28), rot=X90)
for s in (1, -1):
    P("stack" if s > 0 else "stack R", cyl(0.032, 0.026, 0.2), "spine", "metalDark", at=(s * 0.1, 0.2, 1.5))
    P("stack glow" if s > 0 else "stack glow R", cyl(0.02, 0.02, 0.01), "spine", "glow", at=(s * 0.1, 0.2, 1.6))


# --- Pauldrons, three tiers; arms ---
def shoulder(s, side):
    x, bone = s * 0.34, f"upperArm{side}"
    # Squared-off plates, flat-topped, stepping out and down (built round zero, then lifted onto the shoulder)
    def tier(nm, secs, mat, dx, z0, tilt):
        P(nm, loft([(z - z0, w, d, n) for z, w, d, n in secs], 40), bone, mat, at=(x + s * dx, 0, z0), rot=(0, s * tilt, 0), sharp=35)
    tier(f"pauldron {side}", [(1.52, 0.16, 0.2, 3.6), (1.51, 0.24, 0.27, 3.6), (1.48, 0.28, 0.3, 3.6), (1.42, 0.29, 0.31, 3.6), (1.39, 0.28, 0.3, 3.6)], "light", 0.012, 1.45, 0.26)
    tier(f"pauldron tier 2 {side}", [(1.40, 0.25, 0.28, 3.4), (1.34, 0.27, 0.29, 3.4), (1.31, 0.25, 0.28, 3.4)], "main", 0.02, 1.35, 0.2)
    tier(f"pauldron tier 3 {side}", [(1.32, 0.22, 0.24, 3.2), (1.27, 0.235, 0.245, 3.2), (1.25, 0.225, 0.235, 3.2)], "light", 0.035, 1.28, 0.18)
    B.bar(f"pauldron ridge {side}", bone, "metalDark", (x - s * 0.02, -0.12, 1.53), (x - s * 0.02, 0.12, 1.53), 0.02, 0.03)
    P(f"bicep plate {side}", loft([(1.17, 0.13, 0.13), (1.22, 0.14, 0.14), (1.28, 0.135, 0.135)], 32), bone, "main", at=(s * 0.302, 0, 0))
    B.disc(f"elbow {side}", f"foreArm{side}", (s * 0.365, 0, 1.13), s, 0.036)
B.both(shoulder)
P("gauntlet", loft([(0.9, 0.12, 0.13, 2.8), (0.95, 0.15, 0.155, 3.0), (1.05, 0.155, 0.16, 3.0), (1.1, 0.13, 0.135, 2.8)], 32), "foreArmL", "main", at=(0.318, 0, 0))
P("gauntlet plate", rbox(0.02, 0.1, 0.14, 0.008), "foreArmL", "light", at=(0.398, 0, 1.0))
P("fist", rbox(0.07, 0.095, 0.09, 0.02), "foreArmL", "dark", at=(0.322, -0.004, 0.83))
P("knuckles", rbox(0.024, 0.1, 0.05, 0.008), "foreArmL", "light", at=(0.36, -0.004, 0.82))
# The autocannon
CX = -0.32
P("cannon housing", rbox(0.21, 0.23, 0.3, 0.035), "foreArmR", "main", at=(CX, 0, 0.98))
P("housing plate", rbox(0.02, 0.17, 0.22, 0.008), "foreArmR", "light", at=(CX - 0.105, 0, 0.98))
for s in (1, -1):
    for i, z in enumerate((1.04, 1.0, 0.96)):
        P(f"housing vent {s} {i}", rbox(0.008, 0.1, 0.012, 0.003, 8), "foreArmR", "glow", at=(CX + s * 0.107, 0.01, z))
P("ammo drum", cyl(0.085, 0.085, 0.07), "foreArmR", "metalDark", at=(CX - 0.14, 0.02, 1.0), rot=Y90)
P("ammo drum glow", torus(0.06, 0.006, 28, 6), "foreArmR", "glow", at=(CX - 0.177, 0.02, 1.0), rot=Y90)
P("barrel shroud", loft([(0.64, 0.17, 0.17), (0.66, 0.18, 0.18), (0.8, 0.18, 0.18), (0.83, 0.19, 0.19)], 36), "foreArmR", "barrel", at=(CX, 0, 0))
for k in range(3):
    a = k * 2 * math.pi / 3 + math.pi / 2
    P(f"barrel {k + 1}", cyl(0.026, 0.026, 0.12), "foreArmR", "metalDark", at=(CX + math.cos(a) * 0.045, math.sin(a) * 0.045, 0.62))
    P(f"bore {k + 1}", cyl(0.016, 0.016, 0.005), "foreArmR", "glow", at=(CX + math.cos(a) * 0.045, math.sin(a) * 0.045, 0.558))
P("muzzle ring", torus(0.085, 0.012, 32, 6), "foreArmR", "metalDark", at=(CX, 0, 0.64))


# --- Legs: armoured thighs, big knee guards, heavy boots ---
def leg(s, side):
    x, thigh, shin = s * 0.115, f"thigh{side}", f"shin{side}"
    P(f"thigh armour {side}", loft([(0.58, 0.17, 0.18, 2.8), (0.64, 0.2, 0.21, 3.0), (0.74, 0.21, 0.22, 3.0), (0.79, 0.19, 0.2, 2.8)], 36), thigh, "main", at=(x, -0.005, 0))
    P(f"thigh plate {side}", rbox(0.03, 0.1, 0.16, 0.01), thigh, "light", at=(x + s * 0.105, 0, 0.73))
    P(f"knee guard {side}", loft([(0.45, 0.12, 0.07), (0.48, 0.15, 0.1), (0.53, 0.16, 0.11), (0.57, 0.12, 0.07)], 28), shin, "light", at=(x, -0.07, 0))
    P(f"knee spike {side}", wedge(0.05, 0.03, 0.08, 0.2), shin, "metalDark", at=(x, -0.13, 0.535), rot=(-0.6, 0, 0))
    P(f"shin {side}", loft([(0.18, 0.15, 0.17, 2.6), (0.25, 0.17, 0.19, 2.8), (0.38, 0.18, 0.2, 2.8), (0.45, 0.16, 0.18, 2.6)], 36), shin, "main", at=(x, -0.005, 0))
    P(f"shin glow {side}", rbox(0.01, 0.008, 0.12, 0.003, 8), shin, "glow", at=(x, -0.106, 0.33))
    P(f"boot shaft {side}", loft([(0.05, 0.16, 0.19, 3.0), (0.2, 0.165, 0.19, 3.0), (0.22, 0.17, 0.2, 3.0)], 36), shin, "boots", at=(x, 0.005, 0))
    P(f"boot {side}", loft([(0.0, 0.14, 0.09, 3.2, 0, 0.04), (0.03, 0.16, 0.15, 3.4, 0, 0.06), (0.15, 0.165, 0.16, 3.4, 0, 0.065), (0.25, 0.16, 0.12, 3.2, 0, 0.05), (0.3, 0.13, 0.08, 2.8, 0, 0.04), (0.32, 0.08, 0.04, 2.4, 0, 0.03)], 32), shin, "boots", at=(x, 0.1, 0), rot=X90)
    P(f"toe cap {side}", rbox(0.15, 0.08, 0.07, 0.02), shin, "metalDark", at=(x, -0.17, 0.04))
    P(f"sole {side}", rbox(0.17, 0.33, 0.03, 0.01), shin, "rubber", at=(x, -0.05, 0.015))
    B.disc(f"ankle {side}", shin, (x + s * 0.085, 0, 0.13), s, 0.03)
B.both(leg)

GAME = "--game" in sys.argv
# The game's: standing tall, arms held a little off his sides (clear of that chest), knees soft. Each clip's
# offsets ride on its own keys (see v2_clips.py); the moves posed in code (the blade, the aim) go over that
ARMS = {"upperArmL": (0, 0, -0.16), "upperArmR": (0, 0, 0.16)}
STAND = {**ARMS, "thighL": (-0.06, 0, -0.03), "thighR": (-0.06, 0, 0.03), "shinL": (0.12, 0, 0), "shinR": (0.12, 0, 0),
         "hips": (0.06, 0, 0), "foreArmL": (-0.25, 0, 0), "foreArmR": (-0.12, 0, 0)}
RUN = {**ARMS, "hips": (0.1, 0, 0), "spine": (0.06, 0, 0), "head": (-0.12, 0, 0), "foreArmL": (-0.3, 0, 0)}
AIR = {**ARMS, "upperArmL": (0, 0, -0.75), "foreArmL": (-0.4, 0, 0)}  # (the shared clips swing his free arm in across him: out, for that chest)
if GAME:
    B.finish(stance={"idle": (STAND, 0.028),  # (up: his soft knees would put his boots 4 cm into the floor)
                      "run": (RUN, -0.02), "strafeL": (RUN, -0.02), "strafeR": (RUN, -0.02), "backpedal": (RUN, -0.02), "jump": (AIR, 0.0), "fall": (AIR, 0.0),
                     # (a looser tuck than the shared clip's: knees to his chest would put his fist through his thigh)
                     "doubleJump": ({**AIR, "thighL": (0.45, 0, 0), "shinL": (-0.6, 0, 0), "thighR": (0.4, 0, 0), "shinR": (-0.55, 0, 0),
                                     "spine": (-0.15, 0, 0), "upperArmL": (-0.35, 0, -1.1)}, 0.0), "slide": ({}, 0.0),
                     "death": ({**ARMS, "upperArmL": (0, 0, -1.1)}, 0.0)},
             out=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "ultraguy-vanguard.blend"))
else:
    B.finish()
