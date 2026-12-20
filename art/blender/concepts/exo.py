"""EXO: the machine with its workings showing. A cranium of armour over a sculpted metal face, two eyes glowing
behind a visor of tinted glass, swept horns, a slatted jaw; an open frame of ribs round a reactor under two
chest plates; pistons in the neck, the arms and behind the knees; and a revolver hand-cannon for an arm.

    blender --background --python art/blender/concepts/exo.py
"""
import math
import os
import sys

import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BACK, FRONT, X90, Y90, Builder, cyl, gem, loft, rbox, sphere, torus, wedge  # noqa: E402

B = Builder("exo", dict(sx=0.215, sz=1.40, hx=0.1, neck=1.48, top=1.73, muzzle=0.58), palette={
    "visor": ("#3a4a58", dict(emission="#16303a", strength=0.6, roughness=0.05, metallic=0.4)),  # tinted glass
    "eye": ("#ffd27a", dict(emission="#ffb040", strength=6.0, roughness=0.2)),
})
B.suit(torso=0.95, arms=0.92, legs=0.95, neck=0.8)
P = B.piece

# --- The head: a metal skull, armour over the top and back ---
B.head([
    (1.495, 0.1, 0.11, 2.4, -0.02), (1.52, 0.15, 0.18, 2.6, -0.012), (1.56, 0.18, 0.22, 2.8, -0.004),
    (1.62, 0.195, 0.235, 2.8, 0.004), (1.67, 0.19, 0.235, 2.6, 0.01), (1.705, 0.16, 0.21, 2.4, 0.014),
    (1.725, 0.09, 0.13, 2.2, 0.014), (1.73, 0.0, 0.0, 2.0, 0.014),
], mat="metal")
# The armour cap over the cranium, front edge low over the eyes
cap = loft([(1.56, 0.205, 0.25, 2.8, 0, 0.01), (1.62, 0.212, 0.252, 2.8, 0, 0.008), (1.67, 0.206, 0.252, 2.6, 0, 0.012),
            (1.708, 0.176, 0.228, 2.4, 0, 0.016), (1.732, 0.1, 0.15, 2.2, 0, 0.016), (1.74, 0, 0, 2, 0, 0.016)], 40, caps=False)
# Open at the face: cut away below a brow that dips to a point between the eyes
bmesh.ops.delete(cap, geom=[f for f in cap.faces if f.calc_center_median().y < -0.02 and f.calc_center_median().z < 1.655 + 0.25 * abs(f.calc_center_median().x)], context="FACES")
bmesh.ops.solidify(cap, geom=cap.faces[:], thickness=0.01)
P("cranium", cap, "head", "main", sharp=35)
VA = math.radians(42)
B.strip("visor", "visor", FRONT - VA, FRONT + VA, lambda t: 1.585, lambda t: 1.635, out=0.008, thick=0.006, cols=30, rows=2)
for s in (1, -1):
    a = FRONT + s * math.radians(20)
    x, y, _ = B.head_at(1.61, a)
    P("eye" if s > 0 else "eye R", sphere(0.019, 0.012, 0.016, 16, 8), "head", "eye", at=(x, y + 0.002, 1.61), sharp=20)
    P("eye ring" if s > 0 else "eye ring R", torus(0.022, 0.004, 20, 6), "head", "metalDark", at=(x, y + 0.004, 1.61), rot=(math.pi / 2, 0, s * 0.35))
# The slatted jaw and the nose bridge
B.strip("jaw", "metalDark", FRONT - math.radians(50), FRONT + math.radians(50), lambda t: 1.505 + 0.02 * abs(2 * t - 1), lambda t: 1.565, out=0.006, thick=0.012, cols=30, rows=2)
for i in range(7):
    a = FRONT + math.radians(-30 + 10 * i)
    x, y, nrm = B.head_at(1.535, a)
    B.bar(f"jaw slat {i + 1}", "head", "metal", (x + nrm.x * 0.02, y + nrm.y * 0.02, 1.515), (x + nrm.x * 0.02, y + nrm.y * 0.02, 1.56), 0.008, 0.006)
_, y, _ = B.head_at(1.6, FRONT)
B.bar("nose ridge", "head", "metal", (0, y - 0.01, 1.64), (0, y - 0.012, 1.575), 0.016, 0.012)
for s in (1, -1):
    # Horns sweeping back from the temples
    P("horn" if s > 0 else "horn R", loft([(0, 0.022, 0.07, 4), (0.08, 0.018, 0.055, 4), (0.16, 0.012, 0.035, 4), (0.22, 0.0, 0.0, 2)], 8), "head", "metal", at=(s * 0.1, 0.03, 1.67), rot=(1.85, 0, s * -0.22), sharp=30)
    P("ear" if s > 0 else "ear R", cyl(0.03, 0.026, 0.024), "head", "metalDark", at=(s * 0.1, 0.01, 1.58), rot=Y90)
    P("ear light" if s > 0 else "ear light R", cyl(0.011, 0.011, 0.028), "head", "glow", at=(s * 0.101, 0.01, 1.58), rot=Y90)
# The neck: pistons either side of a column
for s in (1, -1):
    B.rod("neck piston" if s > 0 else "neck piston R", "spine", "metal", (s * 0.05, 0.02, 1.42), (s * 0.04, 0.01, 1.53), 0.009)
B.rod("neck cable", "spine", "metalDark", (0, 0.05, 1.41), (0, 0.04, 1.53), 0.012)

# --- Chest: an open rib frame round a reactor; two plates over it ---
P("spine column", rbox(0.06, 0.05, 0.4, 0.015), "spine", "metalDark", at=(0, 0.06, 1.24))
for i, z in enumerate((1.33, 1.27, 1.21, 1.15)):
    w = 0.33 - i * 0.025
    P(f"rib {i + 1}", torus(0.5, 0.009, 40, 6), "spine", "metal", at=(0, 0.0, z), scale=(w, 0.19 - i * 0.008, 1.0))
P("reactor", cyl(0.055, 0.055, 0.06), "spine", "metalDark", at=(0, -0.05, 1.24), rot=X90)
P("reactor glow", gem(0.04, (1, 0.6, 1)), "spine", "glow", at=(0, -0.075, 1.24))
P("reactor cage", torus(0.05, 0.007, 24, 6), "spine", "metal", at=(0, -0.08, 1.24), rot=X90)
for s in (1, -1):
    P("chest plate" if s > 0 else "chest plate R", rbox(0.15, 0.028, 0.13, 0.01), "spine", "main", at=(s * 0.088, -0.108, 1.355), rot=(-0.12, 0, s * 0.32))
    P("chest plate edge" if s > 0 else "chest plate edge R", rbox(0.15, 0.01, 0.012, 0.004), "spine", "metalDark", at=(s * 0.088, -0.118, 1.29), rot=(-0.12, 0, s * 0.32))
    B.rod("side piston" if s > 0 else "side piston R", "spine", "metal", (s * 0.12, 0.0, 1.1), (s * 0.15, 0.0, 1.3), 0.011)
P("collar", torus(0.08, 0.014, 28, 6), "spine", "metalDark", at=(0, 0.0, 1.43), scale=(1.4, 1.1, 1))
P("waist", loft([(1.02, 0.2, 0.15, 2.8), (1.06, 0.22, 0.16, 2.8), (1.1, 0.2, 0.15, 2.8)], 32), "spine", "metalDark")
P("belt", loft([(0.93, 0.27, 0.2, 3.2), (0.94, 0.285, 0.21, 3.2), (0.98, 0.285, 0.21, 3.2), (0.99, 0.27, 0.2, 3.2)], 40), "hips", "main")
P("belt light", rbox(0.06, 0.01, 0.012, 0.004), "hips", "glow", at=(0, -0.106, 0.96))
P("pelvis", loft([(0.84, 0.14, 0.12, 2.6), (0.9, 0.22, 0.17, 2.8), (0.93, 0.25, 0.19, 3.0)], 32), "hips", "metalDark")


# --- Arms: shoulder plates, exposed pistons, slim gauntlets ---
def arm(s, side):
    up, fore = f"upperArm{side}", f"foreArm{side}"
    P(f"shoulder {side}", loft([(0.065, 0.1, 0.15, 4), (0.055, 0.15, 0.18, 4), (0.0, 0.17, 0.19, 4), (-0.05, 0.16, 0.18, 4)], 32), up, "main", at=(s * 0.255, 0, 1.4), rot=(0, s * 0.35, 0), sharp=35)
    P(f"shoulder vent {side}", rbox(0.012, 0.1, 0.03, 0.004, 8), up, "metalDark", at=(s * 0.338, 0, 1.39))
    P(f"upper arm bone {side}", cyl(0.032, 0.03, 0.22), up, "metalDark", at=(s * 0.23, 0, 1.24))
    B.rod(f"bicep piston {side}", up, "metal", (s * 0.235, -0.04, 1.33), (s * 0.24, -0.045, 1.14), 0.012)
    B.rod(f"bicep rod {side}", up, "glow", (s * 0.235, -0.04, 1.2), (s * 0.24, -0.045, 1.14), 0.005)
    B.disc(f"elbow {side}", fore, (s * 0.268, 0, 1.11), s, 0.032)
B.both(arm)
P("gauntlet", loft([(0.9, 0.08, 0.085), (0.95, 0.1, 0.105, 2.6), (1.04, 0.1, 0.105, 2.6), (1.08, 0.085, 0.09)], 28), "foreArmL", "main", at=(0.248, 0, 0))
B.rod("forearm piston", "foreArmL", "metal", (0.25, 0.05, 1.08), (0.25, 0.05, 0.9), 0.009)
P("hand", rbox(0.055, 0.075, 0.06, 0.015), "foreArmL", "metalDark", at=(0.25, -0.004, 0.84))
for i in range(4):
    B.bar(f"finger {i + 1}", "foreArmL", "metal", (0.25, -0.035 + i * 0.022, 0.815), (0.252, -0.037 + i * 0.022, 0.78), 0.016, 0.014)
B.bar("thumb", "foreArmL", "metal", (0.22, -0.04, 0.83), (0.215, -0.05, 0.8), 0.016, 0.014)
# The revolver hand-cannon
CX = -0.25
P("frame", rbox(0.12, 0.15, 0.23, 0.025), "foreArmR", "main", at=(CX, 0, 0.97))
P("cylinder", cyl(0.065, 0.065, 0.09, 6), "foreArmR", "metalDark", at=(CX, -0.005, 0.81))
for k in range(6):
    a = k * math.pi / 3
    P(f"chamber {k + 1}", cyl(0.016, 0.016, 0.092), "foreArmR", "metal", at=(CX + math.cos(a) * 0.042, -0.005 + math.sin(a) * 0.042, 0.81))
P("cylinder glow", torus(0.055, 0.004, 24, 6), "foreArmR", "glow", at=(CX, -0.005, 0.762))
P("barrel", loft([(0.58, 0.075, 0.085, 3), (0.6, 0.07, 0.08, 3), (0.76, 0.07, 0.08, 3)], 24), "foreArmR", "barrel", at=(CX, -0.005, 0))
B.bar("top rib", "foreArmR", "main", (CX, -0.05, 0.77), (CX, -0.05, 0.58), 0.024, 0.02)
P("front sight", wedge(0.01, 0.025, 0.03, 0.3), "foreArmR", "metalDark", at=(CX, -0.066, 0.6), rot=(0, 0, 0))
P("bore", cyl(0.02, 0.02, 0.005), "foreArmR", "glow", at=(CX, -0.005, 0.578))
P("hammer", rbox(0.03, 0.03, 0.05, 0.008), "foreArmR", "metalDark", at=(CX, -0.06, 0.88), rot=(0.4, 0, 0))


# --- Legs: plated thighs, exposed knee joints with pistons behind, digitigrade-ish boots ---
def leg(s, side):
    x, thigh, shin = s * 0.1, f"thigh{side}", f"shin{side}"
    P(f"thigh {side}", loft([(0.6, 0.13, 0.14, 2.6), (0.66, 0.155, 0.165, 2.8), (0.8, 0.16, 0.17, 2.8), (0.87, 0.14, 0.15, 2.6)], 32), thigh, "main", at=(x, -0.012, 0))
    P(f"thigh bone {side}", cyl(0.035, 0.032, 0.14), thigh, "metalDark", at=(x, 0, 0.55))
    B.disc(f"knee {side}", shin, (x + s * 0.045, 0, 0.5), s, 0.032)
    P(f"knee cap {side}", sphere(0.045, 0.03, 0.05, 16, 8), shin, "metal", at=(x, -0.045, 0.5))
    B.rod(f"calf piston {side}", shin, "metal", (x, 0.06, 0.52), (x, 0.06, 0.24), 0.013)
    B.rod(f"calf rod {side}", shin, "glow", (x, 0.06, 0.34), (x, 0.06, 0.26), 0.006)
    P(f"shin {side}", loft([(0.17, 0.1, 0.11), (0.24, 0.12, 0.13, 2.6), (0.38, 0.125, 0.13, 2.6), (0.45, 0.1, 0.1)], 28), shin, "main", at=(x, -0.02, 0))
    P(f"ankle {side}", sphere(0.042, 0.042, 0.04, 16, 8), shin, "metalDark", at=(x, 0, 0.12))
    P(f"foot {side}", loft([(0.0, 0.1, 0.08, 3.0, 0, 0.0), (0.03, 0.115, 0.12, 3.2, 0, 0.02), (0.1, 0.11, 0.12, 3.2, 0, 0.03), (0.2, 0.09, 0.08, 2.8, 0, 0.03), (0.26, 0.04, 0.03, 2.4, 0, 0.02)], 24), shin, "metalDark", at=(x, 0.08, 0), rot=X90)
    P(f"toe plate {side}", rbox(0.105, 0.08, 0.04, 0.012), shin, "main", at=(x, -0.13, 0.04))
    P(f"heel spur {side}", wedge(0.04, 0.03, 0.08, 0.2), shin, "metal", at=(x, 0.09, 0.05), rot=(-1.9, 0, 0))
    P(f"sole {side}", rbox(0.11, 0.28, 0.02, 0.008), shin, "rubber", at=(x, -0.04, 0.01))
B.both(leg)

B.finish()
