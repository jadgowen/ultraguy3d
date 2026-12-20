"""What every Ultraguy concept is built from: the game's skeleton (proportions set per concept), a skinned
under-suit, the shape tools (lofts, rounded boxes, rings, strips laid on the helmet), the materials, the
muzzle, and the clips played round the fighting stance. Each is a full game model: export_hero.py takes any
of them as it takes ultraguy-v3.blend.

Blender's axes: Z up, he faces -Y, his left is +X.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
from v2_clips import add_clips  # noqa: E402

X90 = (math.pi / 2, 0, 0)  # Z-built shapes turned to point forward (-Y); what was +Y is up
Y90 = (0, math.pi / 2, 0)  # ...lying along X
FRONT, BACK = -math.pi / 2, math.pi / 2


def srgb(hexc):
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (*[lin(int(hexc[i : i + 2], 16) / 255) for i in (1, 3, 5)], 1.0)


def material(name, color, emission=None, strength=1.0, metallic=0.15, roughness=0.5, coat=0.0):
    m = bpy.data.materials.new(name)
    if not m.node_tree:
        m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = srgb(color)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if coat and "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        bsdf.inputs["Coat Roughness"].default_value = 0.12
    if emission:
        bsdf.inputs["Emission Color"].default_value = srgb(emission)
        bsdf.inputs["Emission Strength"].default_value = strength
    m.diffuse_color = srgb(color)
    return m


# Ultraguy's colours (main and light are what the game recolours per weapon)
PALETTE = {
    "main": ("#f28c28", dict(roughness=0.38, metallic=0.1, coat=0.6)),
    "light": ("#ffc070", dict(roughness=0.36, metallic=0.1, coat=0.6)),
    "dark": ("#2b2540", dict(roughness=0.72, metallic=0.0)),
    "visor": ("#5ef0c8", dict(emission="#2aa088", strength=1.3, roughness=0.08, metallic=0.2)),
    "barrel": ("#8a8fa8", dict(metallic=0.7, roughness=0.28)),
    "metal": ("#9aa0b8", dict(metallic=0.75, roughness=0.3)),
    "metalDark": ("#4c5468", dict(metallic=0.6, roughness=0.38)),
    "rubber": ("#1d1a28", dict(roughness=0.85)),
    "glow": ("#7ffbe0", dict(emission="#3fe0c0", strength=2.2, roughness=0.3)),
    # His boots' shells: painted as the light trim in the game, and lit lime as he double jumps
    "boots": ("#ffc070", dict(roughness=0.36, metallic=0.1, coat=0.6)),
}


# --- Shapes (pure bmesh, no scene) ---
def ring_points(w, d, n=2.0, cx=0.0, cy=0.0, segs=32, flat_back=0.0, rot=0.0):
    """A superellipse round the Z axis: n 2 an ellipse, higher boxier, under 2 a diamond. `rot` turns its
    corners (radians), for facets that point forward."""
    pts = []
    for i in range(segs):
        a = 2 * math.pi * i / segs + rot
        c, s = math.cos(a), math.sin(a)
        x = cx + w / 2 * math.copysign(abs(c) ** (2 / n), c)
        y = cy + d / 2 * math.copysign(abs(s) ** (2 / n), s)
        if flat_back and y > cy:
            y = cy + (y - cy) * (1 - flat_back)
        pts.append((x, y))
    return pts


def loft(sections, segs=32, caps=True, rot=0.0):
    """A form through cross-sections along Z: each (z, w, d, n=2, cx=0, cy=0, flat_back=0). Width 0: a point."""
    bm = bmesh.new()
    rings = []
    for sec in sections:
        z, w, d = sec[0], sec[1], sec[2]
        n = sec[3] if len(sec) > 3 else 2.0
        cx = sec[4] if len(sec) > 4 else 0.0
        cy = sec[5] if len(sec) > 5 else 0.0
        fb = sec[6] if len(sec) > 6 else 0.0
        if w <= 0:
            rings.append([bm.verts.new((cx, cy, z))])
        else:
            rings.append([bm.verts.new((x, y, z)) for x, y in ring_points(w, d, n, cx, cy, segs, fb, rot)])
    for r0, r1 in zip(rings, rings[1:]):
        if len(r0) == 1 and len(r1) == 1:
            continue
        for i in range(segs):
            j = (i + 1) % segs
            if len(r0) == 1:
                bm.faces.new((r0[0], r1[i], r1[j]))
            elif len(r1) == 1:
                bm.faces.new((r0[i], r0[j], r1[0]))
            else:
                bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
    if caps:
        for r in (rings[0], rings[-1]):
            if len(r) > 1:
                f = bm.faces.new(r)
                bmesh.ops.triangulate(bm, faces=[f], quad_method="BEAUTY", ngon_method="BEAUTY")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def cyl(r1, r2, depth, segments=None):
    segments = segments or (14 if max(r1, r2) < 0.02 else 24 if max(r1, r2) < 0.05 else 32)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=r1, radius2=r2, depth=depth)
    return bm


def sphere(rx, ry, rz, u=24, v=12):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1.0)
    bmesh.ops.scale(bm, vec=Vector((rx, ry, rz)), verts=bm.verts)
    return bm


def torus(r, minor, segments=32, minor_segments=8):
    bm = bmesh.new()
    rings = []
    for i in range(segments):
        a = 2 * math.pi * i / segments
        rings.append([
            bm.verts.new(((r + minor * math.cos(b)) * math.cos(a), (r + minor * math.cos(b)) * math.sin(a), minor * math.sin(b)))
            for b in (2 * math.pi * j / minor_segments for j in range(minor_segments))
        ])
    for i in range(segments):
        p, q = rings[i], rings[(i + 1) % segments]
        for j in range(minor_segments):
            k = (j + 1) % minor_segments
            bm.faces.new((p[j], p[k], q[k], q[j]))
    return bm


def rbox(w, d, h, r=None, segs=None):
    """A box with rounded edges (r 0: sharp-ish, 8 sides)."""
    r = min(w, d, h) * 0.22 if r is None else r
    segs = segs or (12 if max(w, d) < 0.06 else 16 if max(w, d) < 0.16 else 24)
    n = 5.0
    secs = [(-h / 2, w - 2 * r, d - 2 * r, n), (-h / 2 + r * 0.3, w - r * 0.6, d - r * 0.6, n), (-h / 2 + r, w, d, n),
            (h / 2 - r, w, d, n), (h / 2 - r * 0.3, w - r * 0.6, d - r * 0.6, n), (h / 2, w - 2 * r, d - 2 * r, n)]
    return loft(secs, segs)


def wedge(w, d, h, taper=0.5, segs=4):
    """A plate that narrows to the top (taper: the top's share of the bottom's width): fins, blades, spikes."""
    return loft([(-h / 2, w, d, 6.0), (h / 2, w * taper, d * taper, 6.0)], segs, rot=math.pi / 4 if segs == 4 else 0.0)


def gem(r, stretch=(0.85, 0.5, 1.2)):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r)
    bmesh.ops.scale(bm, vec=Vector(stretch), verts=bm.verts)
    return bm


def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-9)))
    return (p - (a + ab * t)).length


# --- The stance the clips play round (v3's: see make_v3.py) ---
GUARD = {
    "hips": (0.2, 0, 0), "spine": (0.32, 0, 0), "head": (-0.48, 0, 0),
    "thighL": (-0.6, 0, -0.15), "thighR": (-0.6, 0, 0.15), "shinL": (0.5, 0, 0), "shinR": (0.5, 0, 0),
    "upperArmL": (-0.4, 0, 0.18), "foreArmL": (-1.25, 0, 0), "upperArmR": (-0.42, 0, 0.22), "foreArmR": (-0.5, 0, 0),
}
RUNNING = {
    "hips": (0.16, 0, 0), "spine": (0.16, 0, 0), "head": (-0.28, 0, 0),
    "thighL": (-0.18, 0, -0.03), "thighR": (-0.18, 0, 0.03), "shinL": (0.22, 0, 0), "shinR": (0.22, 0, 0), "foreArmL": (-0.5, 0, 0),
}
AIRBORNE = {"spine": (0.08, 0, 0), "head": (-0.1, 0, 0), "foreArmL": (-0.6, 0, 0)}


class Builder:
    """One concept: its skeleton from its proportions (`p`), its materials, its pieces."""

    def __init__(self, name, p, palette=None):
        self.name = name
        self.p = p = {**DEFAULT, **p}
        bpy.ops.wm.read_factory_settings(use_empty=True)
        scene = bpy.context.scene
        scene.unit_settings.system = "METRIC"
        scene.render.fps = 30
        self.body = bpy.data.collections.new("Ultraguy")
        scene.collection.children.link(self.body)
        self.pieces = []
        self.mat = {k: material(k, c, **kw) for k, (c, kw) in {**PALETTE, **(palette or {})}.items()}
        sx, sz, ex, ez, wx, wz, hz, hx = p["sx"], p["sz"], p["ex"], p["ez"], p["wx"], p["wz"], p["hz"], p["hx"]
        self.bones = [
            ("hips", None, (0, 0, hz), (0, 0, hz + 0.1)),
            ("spine", "hips", (0, 0, hz + 0.1), (0, 0, p["spineTop"])),
            ("head", "spine", (0, 0, p["neck"]), (0, 0, p["top"])),
            ("upperArmL", "spine", (sx, 0, sz), (ex, 0, ez)),
            ("foreArmL", "upperArmL", (ex, 0, ez), (wx, 0, wz)),
            ("upperArmR", "spine", (-sx, 0, sz), (-ex, 0, ez)),
            ("foreArmR", "upperArmR", (-ex, 0, ez), (-wx, 0, p["muzzle"])),
            ("thighL", "hips", (hx, 0, hz - 0.03), (hx, 0, p["kz"])),
            ("shinL", "thighL", (hx, 0, p["kz"]), (hx, 0, 0.08)),
            ("thighR", "hips", (-hx, 0, hz - 0.03), (-hx, 0, p["kz"])),
            ("shinR", "thighR", (-hx, 0, p["kz"]), (-hx, 0, 0.08)),
        ]
        arm = bpy.data.armatures.new("Ultraguy Rig")
        arm.display_type = "STICK"
        self.rig = rig = bpy.data.objects.new("Ultraguy Rig", arm)
        rig.show_in_front = True
        self.body.objects.link(rig)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.mode_set(mode="EDIT")
        for n, parent, head, tail in self.bones:
            b = arm.edit_bones.new(n)
            b.head, b.tail = Vector(head), Vector(tail)
            b.roll = 0
            if parent:
                b.parent = arm.edit_bones[parent]
        bpy.ops.object.mode_set(mode="OBJECT")
        for pb in rig.pose.bones:
            pb.rotation_mode = "XYZ"

    # --- Pieces ---
    def piece(self, name, bm, bone, mat, at=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), sharp=40, flat=False):
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(self.mat[mat])
        for f in mesh.polygons:
            f.use_smooth = not flat
        if not flat:
            try:
                mesh.set_sharp_from_angle(angle=math.radians(sharp))
            except AttributeError:
                pass
        obj = bpy.data.objects.new(name, mesh)
        self.body.objects.link(obj)
        obj.parent = self.rig
        obj.parent_type = "BONE"
        obj.parent_bone = bone
        bpy.context.view_layer.update()
        obj.matrix_world = (
            Matrix.Translation(Vector(at))
            @ Matrix.Rotation(rot[2], 4, "Z") @ Matrix.Rotation(rot[1], 4, "Y") @ Matrix.Rotation(rot[0], 4, "X")
            @ Matrix.Diagonal((*scale, 1))
        )
        self.pieces.append(obj)
        return obj

    def both(self, fn):
        """fn(s, side) for his left (s +1, +X) and his right (s -1)."""
        fn(1, "L")
        fn(-1, "R")

    def bar(self, name, bone, mat, a, b, w, d, r=None):
        """A slim rounded bar from a to b."""
        a, b = Vector(a), Vector(b)
        rot = (b - a).to_track_quat("Z", "Y").to_euler("XYZ")
        return self.piece(name, rbox(w, d, (b - a).length, min(w, d) * 0.4 if r is None else r, 8), bone, mat, at=tuple((a + b) / 2), rot=tuple(rot))

    def rod(self, name, bone, mat, a, b, r, segs=12):
        """A round rod from a to b (pistons, cables, antennae)."""
        a, b = Vector(a), Vector(b)
        rot = (b - a).to_track_quat("Z", "Y").to_euler("XYZ")
        return self.piece(name, cyl(r, r, (b - a).length, segs), bone, mat, at=tuple((a + b) / 2), rot=tuple(rot))

    def disc(self, name, bone, at, s, r, mat="metal", core=True):
        """A round joint disc on the outside of a limb, a glowing pin in it."""
        x, y, z = at
        self.piece(name, cyl(r, r * 0.92, 0.018), bone, mat, at=(x, y, z), rot=Y90)
        self.piece(f"{name} rim", torus(r * 0.82, 0.005, 24, 6), bone, "metalDark", at=(x + s * 0.01, y, z), rot=Y90)
        if core:
            self.piece(f"{name} pin", cyl(r * 0.35, r * 0.35, 0.022), bone, "glow", at=(x + s * 0.002, y, z), rot=Y90)

    # --- A head of cross-sections, and strips laid on it (visors, brows, vents) ---
    def head(self, sections, mat="main", segs=48, rot=0.0):
        """sections: (z, w, d, n, y). Returns the helmet; strips can then be laid on it with `strip`."""
        self.head_secs = sections
        return self.piece("helmet", loft([(z, w, d, n, 0, y) for z, w, d, n, y in sections], segs, rot=rot), "head", mat, sharp=30 if segs < 16 else 40, flat=False)

    def head_at(self, z, a):
        hs = self.head_secs
        for (z0, w0, d0, n0, y0), (z1, w1, d1, n1, y1) in zip(hs, hs[1:-1]):
            if z0 <= z <= z1:
                t = (z - z0) / (z1 - z0)
                w, d, n, cy = w0 + (w1 - w0) * t, d0 + (d1 - d0) * t, n0 + (n1 - n0) * t, y0 + (y1 - y0) * t
                break
        else:
            _, w, d, n, cy = hs[0] if z < hs[0][0] else hs[-2]
        c, s = math.cos(a), math.sin(a)
        x = w / 2 * math.copysign(abs(c) ** (2 / n), c)
        y = d / 2 * math.copysign(abs(s) ** (2 / n), s)
        nrm = Vector((x / (w / 2) ** 2, y / (d / 2) ** 2, 0)).normalized()
        return x, y + cy, nrm

    def strip(self, name, mat, a0, a1, zlo, zhi, out=0.004, thick=0.01, cols=40, rows=2, bone="head"):
        """A strip on the helmet between angles a0..a1 (round Z; FRONT is the front), from zlo(t) to zhi(t)."""
        bm = bmesh.new()
        grid = []
        for i in range(cols + 1):
            t = i / cols
            a = a0 + (a1 - a0) * t
            lo, hi = zlo(t), zhi(t)
            col = []
            for j in range(rows + 1):
                z = lo + (hi - lo) * j / rows
                x, y, nrm = self.head_at(z, a)
                col.append(bm.verts.new((x + nrm.x * out, y + nrm.y * out, z)))
            grid.append(col)
        for c0, c1 in zip(grid, grid[1:]):
            for j in range(rows):
                bm.faces.new((c0[j], c1[j], c1[j + 1], c0[j + 1]))
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return self.piece(name, bm, bone, mat, sharp=50)

    # --- The under-suit: skin-modifier sculpted, skinned smoothly ---
    def suit(self, torso=1.0, arms=1.0, legs=1.0, mat="dark", neck=1.0):
        p = self.p
        sx, sz, ex, ez, wx, wz, hz, hx, kz = p["sx"], p["sz"], p["ex"], p["ez"], p["wx"], p["wz"], p["hz"], p["hx"], p["kz"]
        t, a, l = torso, arms, legs
        skin = [
            ("pelvis", (0, 0, hz - 0.02), 0.13 * t, 0.09 * t),
            ("waist", (0, 0, hz + 0.12), 0.098 * t, 0.074 * t),
            ("ribs", (0, 0, sz - 0.2), 0.13 * t, 0.088 * t),
            ("chest", (0, 0, sz - 0.08), 0.155 * t, 0.092 * t),
            ("neckBase", (0, 0.006, p["spineTop"] + 0.02), 0.058 * neck, 0.055 * neck),
            ("neck", (0, 0.008, p["neck"] + 0.02), 0.043 * neck, 0.043 * neck),
            ("neckTop", (0, 0.01, p["neck"] + 0.09), 0.04 * neck, 0.04 * neck),
        ]
        edges = [("pelvis", "waist"), ("waist", "ribs"), ("ribs", "chest"), ("chest", "neckBase"), ("neckBase", "neck"), ("neck", "neckTop")]
        for s, side in ((1, "L"), (-1, "R")):
            skin += [
                (f"shoulder{side}", (s * (sx - 0.02), 0, sz - 0.005), 0.058 * a, 0.058 * a),
                (f"bicep{side}", (s * (sx + ex) / 2, -0.004, (sz + ez) / 2), 0.05 * a, 0.054 * a),
                (f"elbow{side}", (s * ex, 0, ez), 0.04 * a, 0.042 * a),
                (f"hip{side}", (s * hx, 0, hz - 0.08), 0.082 * l, 0.088 * l),
                (f"quad{side}", (s * hx, -0.008, (hz + kz) / 2), 0.074 * l, 0.08 * l),
                (f"knee{side}", (s * hx, 0, kz), 0.052 * l, 0.055 * l),
                (f"calf{side}", (s * hx, 0.012, kz - 0.15), 0.055 * l, 0.062 * l),
                (f"ankle{side}", (s * hx, 0, 0.13), 0.038 * l, 0.04 * l),
            ]
            edges += [("chest", f"shoulder{side}"), (f"shoulder{side}", f"bicep{side}"), (f"bicep{side}", f"elbow{side}"),
                      ("pelvis", f"hip{side}"), (f"hip{side}", f"quad{side}"), (f"quad{side}", f"knee{side}"),
                      (f"knee{side}", f"calf{side}"), (f"calf{side}", f"ankle{side}")]
        skin += [("forearmL", ((ex + wx) / 2, -0.002, (ez + wz) / 2), 0.04 * a, 0.042 * a), ("wristL", (wx, 0, wz + 0.01), 0.029 * a, 0.032 * a),
                 ("forearmR", (-(ex + 0.005), 0, ez - 0.11), 0.04 * a, 0.04 * a)]
        edges += [("elbowL", "forearmL"), ("forearmL", "wristL"), ("elbowR", "forearmR")]
        names = [n for n, *_ in skin]
        me = bpy.data.meshes.new("suit")
        me.from_pydata([q for _, q, *_ in skin], [(names.index(x), names.index(y)) for x, y in edges], [])
        suit = bpy.data.objects.new("suit", me)
        self.body.objects.link(suit)
        mod = suit.modifiers.new("Skin", "SKIN")
        mod.branch_smoothing = 0.6
        for i, (_, _, rx, ry) in enumerate(skin):
            v = me.skin_vertices[0].data[i]
            v.radius = (rx, ry)
            v.use_root = i == 0
        sub = suit.modifiers.new("Subdivision", "SUBSURF")
        sub.levels = sub.render_levels = 2
        bpy.context.view_layer.update()
        baked = bpy.data.meshes.new_from_object(suit.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        suit.modifiers.clear()
        suit.data = baked
        baked.materials.append(self.mat[mat])
        for f in baked.polygons:
            f.use_smooth = True
        heads = {n: Vector(h) for n, _, h, _ in self.bones}
        tails = {n: Vector(tl) for n, _, _, tl in self.bones}
        groups = {n: suit.vertex_groups.new(name=n) for n in heads}
        for v in baked.vertices:
            q = v.co
            ws = {}
            for n in heads:
                if n.endswith("L") and q.x < -0.03 or n.endswith("R") and q.x > 0.03:
                    continue
                w = 1 / max(seg_dist(q, heads[n], tails[n]), 0.004) ** 5
                if n.startswith(("upperArm", "foreArm")):
                    w *= smooth(sx * 0.64, sx * 0.9, abs(q.x))
                elif n.startswith(("thigh", "shin")):
                    w *= smooth(hz + 0.05, hz - 0.09, q.z)
                elif n == "head":
                    w *= smooth(p["neck"] - 0.01, p["neck"] + 0.05, q.z)
                elif n in ("hips", "spine"):
                    w *= 1 - 0.85 * smooth(sx * 0.72, sx * 0.95, abs(q.x))
                if w > 0:
                    ws[n] = w
            top = sorted(ws.items(), key=lambda kv: -kv[1])[:2]
            total = sum(w for _, w in top)
            for n, w in top:
                groups[n].add([v.index], w / total, "REPLACE")
        suit.parent = self.rig
        suit.modifiers.new("Armature", "ARMATURE").object = self.rig
        self.suit_obj = suit
        return suit

    # --- Finish: the muzzle, the clips, saved ---
    def finish(self, stance=None, out=None):
        """Adds the muzzle and the clips, played round `stance` (default the fighting crouch: the gallery's), and
        saves to `out` (default concepts/NAME.blend)."""
        p = self.p
        m = bpy.data.objects.new("muzzle", None)
        m.empty_display_type = "SPHERE"
        m.empty_display_size = 0.05
        self.body.objects.link(m)
        m.parent = self.rig
        m.parent_type = "BONE"
        m.parent_bone = "foreArmR"
        bpy.context.view_layer.update()
        m.matrix_world = Matrix.Translation(Vector((-p["wx"], 0, p["muzzle"])))
        add_clips(self.rig, hip_scale=p["hz"] / 0.71, stance=stance if stance is not None else {
            "idle": (GUARD, -0.06), "run": (RUNNING, -0.035),
            "jump": (AIRBORNE, 0.0), "fall": (AIRBORNE, 0.0), "doubleJump": (AIRBORNE, 0.0),
        })
        tris = 0
        for o in [*self.pieces, *([self.suit_obj] if hasattr(self, "suit_obj") else [])]:
            o.data.calc_loop_triangles()
            tris += len(o.data.loop_triangles)
        out = out or os.path.join(HERE, f"{self.name}.blend")
        bpy.ops.wm.save_as_mainfile(filepath=out)
        print(f"Wrote {out}: {len(self.pieces)} pieces, {tris} triangles")


# v3's proportions; each concept changes what it wants
DEFAULT = dict(sx=0.22, sz=1.40, ex=0.24, ez=1.11, wx=0.25, wz=0.86, hz=0.95, hx=0.10, kz=0.50,
               spineTop=1.40, neck=1.47, top=1.72, muzzle=0.595)
