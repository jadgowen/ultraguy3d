"""VECTOR: the interceptor. Everything faceted and swept: a helm cut in planes with a chevron visor and fins
raked back, a V-cut chest with lines of light, two wing blades off his back with thrusters under them, knee
spikes, heel jets, and a split-prong blaster for an arm, an arc of energy between its prongs.

    blender --background --python art/blender/concepts/vector.py
"""
import math
import os
import sys

import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import BACK, FRONT, X90, Y90, Builder, cyl, gem, loft, rbox, torus, wedge  # noqa: E402

B = Builder("vector", dict(sx=0.215, sz=1.41, hx=0.1, spineTop=1.41, neck=1.48, top=1.73, muzzle=0.54), palette={
    "visor": ("#ff5a3c", dict(emission="#ff3a1c", strength=2.2, roughness=0.08, metallic=0.2)),
})
B.suit(torso=0.98, arms=0.95, legs=0.98)
P = B.piece
F8 = math.pi / 8  # turns an 8-sided loft so a flat faces forward


def facets(sections, segs=8):
    return loft(sections, segs, rot=F8)


# --- The helm: planes, a chevron visor, raked fins ---
B.head([
    (1.49, 0.1, 0.12, 1.6, -0.03), (1.52, 0.17, 0.2, 1.7, -0.02), (1.57, 0.2, 0.245, 1.8, -0.006),
    (1.63, 0.205, 0.255, 1.8, 0.004), (1.68, 0.19, 0.245, 1.7, 0.01), (1.715, 0.14, 0.2, 1.6, 0.014),
    (1.73, 0.06, 0.1, 1.5, 0.014), (1.735, 0.0, 0.0, 1.5, 0.014),
], segs=12, rot=math.pi / 12)
VA = math.radians(58)
# The chevron: dipping to a point at the middle
B.strip("visor", "visor", FRONT - VA, FRONT + VA, lambda t: 1.6 + 0.035 * abs(2 * t - 1), lambda t: 1.622 + 0.03 * abs(2 * t - 1), out=0.004, thick=0.01, cols=24, rows=1)
B.strip("visor frame", "metalDark", FRONT - VA - 0.08, FRONT + VA + 0.08, lambda t: 1.592 + 0.035 * abs(2 * t - 1), lambda t: 1.632 + 0.03 * abs(2 * t - 1), out=0.001, thick=0.006, cols=24, rows=1)
B.strip("mouth plate", "light", FRONT - math.radians(40), FRONT + math.radians(40), lambda t: 1.5 + 0.03 * abs(2 * t - 1), lambda t: 1.575 - 0.0 * t, out=0.008, thick=0.01, cols=12, rows=2)
for i, z in enumerate((1.53, 1.55)):
    B.strip(f"mouth vent {i + 1}", "metalDark", FRONT - math.radians(14), FRONT + math.radians(14), lambda t, z=z: z, lambda t, z=z: z + 0.007, out=0.016, thick=0.004, cols=4, rows=1)
for s in (1, -1):
    P("fin" if s > 0 else "fin R", wedge(0.012, 0.11, 0.16, 0.15), "head", "light", at=(s * 0.105, 0.06, 1.68), rot=(-1.05, s * 0.25, 0))
    P("cheek fin" if s > 0 else "cheek fin R", wedge(0.01, 0.06, 0.08, 0.1), "head", "main", at=(s * 0.1, 0.0, 1.56), rot=(-1.3, s * 0.2, 0))
B.bar("crown ridge", "head", "light", (0, -0.1, 1.68), (0, 0.11, 1.725), 0.018, 0.02)

# --- The chest: faceted, a V of light, a diamond core ---
P("cuirass", facets([
    (1.1, 0.28, 0.19, 1.8), (1.18, 0.35, 0.23, 1.8, 0, -0.01), (1.28, 0.43, 0.26, 1.8, 0, -0.018),
    (1.36, 0.43, 0.25, 1.8, 0, -0.012), (1.42, 0.33, 0.2, 1.7), (1.45, 0.22, 0.17, 1.6),
]), "spine", "main", sharp=25)
for s in (1, -1):
    B.bar("chest light" if s > 0 else "chest light R", "spine", "glow", (s * 0.17, -0.125, 1.38), (s * 0.015, -0.135, 1.22), 0.012, 0.01)
    B.bar("chest plane" if s > 0 else "chest plane R", "spine", "light", (s * 0.2, -0.11, 1.39), (s * 0.06, -0.125, 1.33), 0.05, 0.012)
P("core", gem(0.03, (0.8, 0.5, 1.3)), "spine", "glow", at=(0, -0.14, 1.3), sharp=20)
P("waist", facets([(1.0, 0.2, 0.15, 1.8), (1.05, 0.22, 0.16, 1.8), (1.1, 0.24, 0.17, 1.8)]), "spine", "metalDark", sharp=25)
P("belt", facets([(0.92, 0.27, 0.2, 1.8), (0.935, 0.29, 0.21, 1.8), (0.975, 0.29, 0.21, 1.8), (0.99, 0.27, 0.2, 1.8)]), "hips", "light", sharp=25)
P("codpiece", wedge(0.12, 0.04, 0.12, 0.3), "hips", "main", at=(0, -0.105, 0.87), rot=(math.pi, 0, 0))
for s in (1, -1):
    P("hip plate" if s > 0 else "hip plate R", wedge(0.02, 0.12, 0.15, 0.4), "hips", "main", at=(s * 0.15, -0.01, 0.86), rot=(0, s * 0.2, 0))

# --- The back: a spine pack and two wing blades with thrusters ---
P("pack", facets([(1.18, 0.2, 0.1, 1.8, 0, 0.16), (1.3, 0.26, 0.12, 1.8, 0, 0.17), (1.42, 0.2, 0.1, 1.8, 0, 0.16)]), "spine", "metalDark", sharp=25)
for s in (1, -1):
    blade = bmesh.new()
    pts = [(0.0, 0.0), (0.06, 0.05), (0.34, 0.27), (0.4, 0.3), (0.3, 0.17), (0.12, 0.0)]  # (out, up)
    vs = [blade.verts.new((s * (0.08 + u), 0.2 + 0.08 * u, 1.3 + v)) for u, v in pts]
    f = blade.faces.new(vs if s > 0 else list(reversed(vs)))
    bmesh.ops.triangulate(blade, faces=[f])
    bmesh.ops.solidify(blade, geom=blade.faces[:], thickness=0.018)
    P("wing" if s > 0 else "wing R", blade, "spine", "main", sharp=25)
    B.bar("wing edge" if s > 0 else "wing edge R", "spine", "light", (s * 0.14, 0.205, 1.35), (s * 0.48, 0.235, 1.6), 0.014, 0.012)
    B.bar("wing light" if s > 0 else "wing light R", "spine", "glow", (s * 0.15, 0.22, 1.32), (s * 0.38, 0.24, 1.47), 0.008, 0.006)
    P("thruster" if s > 0 else "thruster R", cyl(0.035, 0.028, 0.1), "spine", "metalDark", at=(s * 0.09, 0.22, 1.16))
    P("thruster glow" if s > 0 else "thruster glow R", cyl(0.022, 0.022, 0.008), "spine", "glow", at=(s * 0.09, 0.22, 1.108))


# --- Arms: faceted shoulders, raked; slim faceted arms ---
def arm(s, side):
    up, fore = f"upperArm{side}", f"foreArm{side}"
    P(f"shoulder {side}", facets([(0.07, 0.08, 0.12, 1.7), (0.05, 0.17, 0.2, 1.8), (0.0, 0.2, 0.22, 1.8), (-0.05, 0.18, 0.2, 1.8)]), up, "main", at=(s * 0.255, 0, 1.41), rot=(0, s * 0.4, 0), sharp=25)
    P(f"shoulder fin {side}", wedge(0.012, 0.1, 0.12, 0.2), up, "light", at=(s * 0.3, 0.03, 1.48), rot=(-0.6, s * 0.5, 0))
    P(f"bicep {side}", facets([(1.17, 0.1, 0.105, 1.8), (1.24, 0.11, 0.115, 1.8), (1.3, 0.105, 0.11, 1.8)]), up, "main", at=(s * 0.232, 0, 0), sharp=25)
    B.disc(f"elbow {side}", fore, (s * 0.27, 0, 1.11), s, 0.03)
    P(f"elbow spike {side}", wedge(0.03, 0.03, 0.08, 0.1), fore, "light", at=(s * 0.245, 0.06, 1.1), rot=(-1.9, 0, 0))
B.both(arm)
P("gauntlet", facets([(0.89, 0.09, 0.095, 1.8), (0.94, 0.115, 0.12, 1.8), (1.05, 0.11, 0.115, 1.8), (1.09, 0.095, 0.1, 1.8)]), "foreArmL", "main", at=(0.25, 0, 0), sharp=25)
P("gauntlet blade", wedge(0.01, 0.05, 0.14, 0.15), "foreArmL", "light", at=(0.31, 0.01, 1.0), rot=(0.2, 0, 0))
P("fist", rbox(0.062, 0.082, 0.078, 0.014), "foreArmL", "metalDark", at=(0.252, -0.004, 0.835))
# The split-prong blaster
CX = -0.25
P("blaster body", facets([(0.78, 0.13, 0.15, 1.8), (0.84, 0.15, 0.17, 1.8), (1.04, 0.15, 0.17, 1.8), (1.1, 0.12, 0.13, 1.8)]), "foreArmR", "main", at=(CX, 0, 0), sharp=25)
P("body plane", wedge(0.012, 0.12, 0.2, 0.6), "foreArmR", "light", at=(CX - 0.078, 0, 0.95))
for s in (1, -1):
    prong = facets([(0.0, 0.04, 0.05, 1.8), (0.12, 0.035, 0.045, 1.8), (0.22, 0.02, 0.025, 1.6), (0.25, 0.0, 0.0, 1.5)])
    P("prong" if s > 0 else "prong R", prong, "foreArmR", "barrel", at=(CX + s * 0.045, 0, 0.78), rot=(math.pi, s * 0.14, 0), sharp=25)
    P("prong light" if s > 0 else "prong light R", rbox(0.006, 0.02, 0.16, 0.002, 8), "foreArmR", "glow", at=(CX + s * 0.058, 0, 0.67), rot=(0, s * -0.14, 0))
P("arc", gem(0.022, (0.6, 0.6, 1.6)), "foreArmR", "glow", at=(CX, 0, 0.63))
P("emitter", cyl(0.03, 0.02, 0.04, 8), "foreArmR", "metalDark", at=(CX, 0, 0.765))


# --- Legs: faceted, knee spikes, heel jets ---
def leg(s, side):
    x, thigh, shin = s * 0.1, f"thigh{side}", f"shin{side}"
    P(f"thigh {side}", facets([(0.58, 0.13, 0.14, 1.8), (0.65, 0.16, 0.17, 1.8), (0.8, 0.165, 0.175, 1.8), (0.87, 0.14, 0.15, 1.8)]), thigh, "main", at=(x, -0.01, 0), sharp=25)
    P(f"thigh plane {side}", wedge(0.01, 0.08, 0.16, 0.5), thigh, "light", at=(x + s * 0.082, -0.01, 0.74))
    P(f"knee {side}", wedge(0.08, 0.04, 0.16, 0.05), shin, "light", at=(x, -0.075, 0.55), rot=(-0.25, 0, 0))
    P(f"shin {side}", facets([(0.16, 0.11, 0.12, 1.8), (0.24, 0.135, 0.15, 1.8), (0.38, 0.14, 0.155, 1.8), (0.45, 0.12, 0.13, 1.8)]), shin, "main", at=(x, -0.005, 0), sharp=25)
    B.bar(f"shin light {side}", shin, "glow", (x, -0.083, 0.42), (x, -0.078, 0.24), 0.01, 0.006)
    P(f"boot {side}", facets([(0.0, 0.11, 0.08, 1.8, 0, 0.03), (0.03, 0.125, 0.14, 1.8, 0, 0.05), (0.13, 0.12, 0.14, 1.8, 0, 0.055), (0.23, 0.1, 0.09, 1.8, 0, 0.04), (0.3, 0.03, 0.03, 1.6, 0, 0.03)]), shin, "main", at=(x, 0.095, 0), rot=X90, sharp=25)
    P(f"toe {side}", wedge(0.11, 0.05, 0.08, 0.2), shin, "light", at=(x, -0.15, 0.035), rot=(-1.5, 0, 0))
    P(f"heel jet {side}", cyl(0.03, 0.022, 0.06, 8), shin, "metalDark", at=(x, 0.08, 0.08), rot=(-0.5, 0, 0))
    P(f"heel glow {side}", cyl(0.018, 0.018, 0.006), shin, "glow", at=(x, 0.095, 0.054), rot=(-0.5, 0, 0))
    P(f"sole {side}", rbox(0.12, 0.3, 0.02, 0.006), shin, "rubber", at=(x, -0.05, 0.01))
B.both(leg)

B.finish()
