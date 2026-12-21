"""Ultraguy v2's nine clips, keyframed on the rig's pose bones.

Rotations are Euler XYZ in each bone's own axes, relative to the rest pose. Signs (checked by
rendering): legs and arms, which point down, swing forward with a negative X; the spine and hips,
which point up, lean forward with a positive X. A raised arm swings across the chest with Y (the
rest pose's down axis): positive Y brings the left arm in toward the middle. Hip height moves along the hips bone's own Y (up).
Clips are in place (the game moves him). The cannon arm (upperArmR) moves with the clips until he
fires or charges; then the game raises it to aim, and lowers it again a moment after. The overlays
(shoot, hurt, charge) are layered on top of the others, measured against the rest pose.
"""
import bpy

FPS = 30
CLIPS = ["idle", "run", "jump", "fall", "doubleJump", "slide", "death", "shoot", "hurt", "charge"]
LOOP = {"idle", "run", "fall", "slide", "charge", "strafeL", "strafeR", "backpedal"}


def add_clips(rig, hip_scale=1.0, stance=None):
    """`hip_scale`: hip drops (the slide, the fall when beaten) scaled for a taller model's longer legs.
    `stance`: clip name -> (bone -> (x, y, z) added to every key of that bone, metres the hips sink): a pose
    the clip is played round (v3's fighting crouch), instead of standing straight."""
    stance = stance or {}
    rig.animation_data_create()

    def clip(name, seconds, keys, hips=None):
        """keys: bone -> [(fraction 0..1, x, y?, z?)]; hips: [(fraction, metres up or down)]."""
        action = bpy.data.actions.new(name)
        action.use_fake_user = True
        rig.animation_data.action = action
        frames = round(seconds * FPS)
        if name in stance:
            offsets, sink = stance[name]
            keys = dict(keys)
            for bone, off in offsets.items():
                if bone in keys:
                    keys[bone] = [(k[0], *(((k[i + 1] if len(k) > i + 1 else 0) + off[i]) for i in range(3))) for k in keys[bone]]
                else:
                    keys[bone] = [(0, *off), (1, *off)]
            hips = [(t, dz + sink / hip_scale) for t, dz in (hips or [(0, 0), (1, 0)])]
        # Every bone keyed at the start (rest unless given), so nothing carries over between clips
        for pb in rig.pose.bones:
            pb.rotation_euler = (0, 0, 0)
            pb.location = (0, 0, 0)
            pb.keyframe_insert("rotation_euler", frame=1)
            pb.keyframe_insert("location", frame=1)
        for bone, ks in keys.items():
            pb = rig.pose.bones[bone]
            for k in ks:
                t, x = k[0], k[1]
                y = k[2] if len(k) > 2 else 0
                z = k[3] if len(k) > 3 else 0
                pb.rotation_euler = (x, y, z)
                pb.keyframe_insert("rotation_euler", frame=1 + round(t * frames))
        if hips:
            pb = rig.pose.bones["hips"]
            for t, dz in hips:
                pb.location = (0, dz * hip_scale, 0)
                pb.keyframe_insert("location", frame=1 + round(t * frames))
        # Loops ease evenly through the cycle; held clips ease in and out
        for fc in action.fcurves if hasattr(action, "fcurves") else []:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
        action.frame_range = (1, 1 + frames)
        action.use_frame_range = True
        action.use_cyclic = name in LOOP
        return action

    # Standing: a slow breath, the free arm easing
    clip("idle", 2.0, {
        "spine": [(0, 0), (0.5, 0.035), (1, 0)],
        "head": [(0, 0), (0.5, -0.03), (1, 0)],
        "upperArmL": [(0, 0, 0, 0.08), (0.5, 0.05, 0, 0.1), (1, 0, 0, 0.08)],
        "upperArmR": [(0, 0.05), (0.5, 0.0), (1, 0.05)],
        "foreArmR": [(0, -0.15), (1, -0.15)],
    }, hips=[(0, 0), (0.5, -0.012), (1, 0)])

    # Running: big chunky strides, knees bend as each leg goes back, the free arm pumps, a bob
    clip("run", 0.6, {
        "thighL": [(0, -0.95), (0.25, 0), (0.5, 0.75), (0.75, 0), (1, -0.95)],
        "shinL": [(0, 0.25), (0.25, 0.3), (0.5, 1.2), (0.75, 1.0), (1, 0.25)],
        "thighR": [(0, 0.75), (0.25, 0), (0.5, -0.95), (0.75, 0), (1, 0.75)],
        "shinR": [(0, 1.2), (0.25, 1.0), (0.5, 0.25), (0.75, 0.3), (1, 1.2)],
        "upperArmL": [(0, 0.9, 0, 0.1), (0.5, -0.9, 0, 0.1), (1, 0.9, 0, 0.1)],
        "foreArmL": [(0, -0.4), (0.5, -1.0), (1, -0.4)],
        "upperArmR": [(0, -0.5), (0.5, 0.45), (1, -0.5)],
        "foreArmR": [(0, -0.35), (0.5, -0.15), (1, -0.35)],
        "spine": [(0, 0.16, 0.08), (0.5, 0.16, -0.08), (1, 0.16, 0.08)],
        "head": [(0, -0.1), (1, -0.1)],
    }, hips=[(0, 0), (0.25, 0.045), (0.5, 0), (0.75, 0.045), (1, 0)])

    # Moving sideways, still facing ahead (the game blends these with the run by the way he's going): his hips
    # turned half way into the move and his chest turned back to the front, so his legs run at a slant, mostly
    # along their own front (they'd pass through each other swinging straight out to the side); shorter strides
    # than the run, same length of cycle, so they stay in step blended. `side` +1: to his left, -1: his right
    def strafe(name, side):
        A = [(0, -0.75), (0.25, 0), (0.5, 0.6), (0.75, 0), (1, -0.75)]  # (the run's swing, smaller: + back)
        B = [(0, 0.6), (0.25, 0), (0.5, -0.75), (0.75, 0), (1, 0.6)]  # the other leg, half a cycle on
        fwd, out, wide = 0.9, 0.42, 0.13  # how a swing along the move splits into his hips' forward and sideways; legs apart
        leg = lambda ks, o: [(t, fwd * a, 0, side * out * a + o * wide) for t, a in ks]
        clip(name, 0.6, {
            "hips": [(0, 0, side * 1.0), (1, 0, side * 1.0)],
            "spine": [(0, 0.08, -side * 0.72), (0.5, 0.08, -side * 0.78), (1, 0.08, -side * 0.72)],
            "head": [(0, -0.1, -side * 0.25), (1, -0.1, -side * 0.25)],
            "thighL": leg(A, -1),
            "shinL": [(0, 0.25), (0.25, 0.3), (0.5, 1.0), (0.75, 0.9), (1, 0.25)],
            "thighR": leg(B, 1),
            "shinR": [(0, 1.0), (0.25, 0.9), (0.5, 0.25), (0.75, 0.3), (1, 1.0)],
            "upperArmL": [(0, 0.45, 0, 0.1), (0.5, -0.45, 0, 0.1), (1, 0.45, 0, 0.1)],
            "foreArmL": [(0, -0.6), (0.5, -0.9), (1, -0.6)],
            "upperArmR": [(0, -0.4, 0, 0.22), (0.5, 0.0, 0, 0.22), (1, -0.4, 0, 0.22)],  # (out clear of his knee)
            "foreArmR": [(0, -0.3), (1, -0.3)],
        }, hips=[(0, 0), (0.25, 0.035), (0.5, 0), (0.75, 0.035), (1, 0)])
    strafe("strafeL", 1)
    strafe("strafeR", -1)

    # Running backwards, facing ahead: each foot planted behind him and pushed out in front as he goes back,
    # then lifted (heel up behind) and set down behind again; leaning a touch forward over it, shorter strides
    clip("backpedal", 0.6, {
        "thighL": [(0, 0.55), (0.25, 0.0), (0.5, -0.5), (0.75, 0.15), (1, 0.55)],
        "shinL": [(0, 0.35), (0.25, 0.25), (0.5, 0.3), (0.75, 1.25), (1, 0.35)],
        "thighR": [(0, -0.5), (0.25, 0.15), (0.5, 0.55), (0.75, 0.0), (1, -0.5)],
        "shinR": [(0, 0.3), (0.25, 1.25), (0.5, 0.35), (0.75, 0.25), (1, 0.3)],
        "spine": [(0, 0.14, 0.06), (0.5, 0.14, -0.06), (1, 0.14, 0.06)],
        "head": [(0, -0.12), (1, -0.12)],
        "upperArmL": [(0, -0.35, 0, 0.1), (0.5, 0.35, 0, 0.1), (1, -0.35, 0, 0.1)],
        "foreArmL": [(0, -0.7), (0.5, -0.5), (1, -0.7)],
        "upperArmR": [(0, 0.2), (0.5, -0.25), (1, 0.2)],
        "foreArmR": [(0, -0.3), (1, -0.3)],
    }, hips=[(0, 0.011), (0.25, 0.04), (0.5, 0.011), (0.75, 0.04), (1, 0.011)])

    # Rising: a leap. From a snap of a crouch (knees bent, leaning in, arms swung back) he drives off: the
    # push leg straight down behind him, toe pointed, the other knee driven up high, his chest up, his free fist
    # thrust up overhead, the cannon up ahead; held while he rises
    clip("jump", 0.4, {
        "thighL": [(0, -0.55), (0.3, -1.25), (1, -1.15)],
        "shinL": [(0, 0.9), (0.3, 1.5), (1, 1.55)],
        "thighR": [(0, -0.45), (0.3, 0.35), (1, 0.3)],
        "shinR": [(0, 0.85), (0.3, 0.15), (1, 0.35)],
        "spine": [(0, 0.3), (0.3, -0.15), (1, -0.08)],
        "head": [(0, -0.25), (0.3, 0.1), (1, 0.05)],
        "upperArmL": [(0, 0.6, 0, 0.2), (0.3, -2.8, 0, 0.3), (1, -2.65, 0, 0.35)],
        "foreArmL": [(0, -0.5), (0.3, -0.12), (1, -0.18)],
        "upperArmR": [(0, 0.4), (0.3, -0.6), (1, -0.5)],
    }, hips=[(0, -0.1), (0.3, 0.03), (1, 0)])

    # Falling: legs loose and a little apart, the free arm out for balance
    clip("fall", 0.8, {
        "thighL": [(0, -0.45), (0.5, -0.55), (1, -0.45)],
        "shinL": [(0, 0.6), (1, 0.6)],
        "thighR": [(0, 0.25), (0.5, 0.35), (1, 0.25)],
        "shinR": [(0, 0.5), (1, 0.5)],
        "upperArmL": [(0, -0.5, 0, 0.7), (0.5, -0.6, 0, 0.8), (1, -0.5, 0, 0.7)],
        "upperArmR": [(0, -0.35), (0.5, -0.45), (1, -0.35)],
    })

    # The mid-air jump: kicking off the air. A snap of a tuck, then he drives both legs straight down together,
    # toes pointed, flings his arms out wide and down, chest up and head up; held as he rises, then loose into
    # the fall
    clip("doubleJump", 0.55, {
        "thighL": [(0, -0.45), (0.13, -1.0), (0.35, 0.05), (0.7, 0.0), (1, -0.45)],
        "shinL": [(0, 0.6), (0.13, 1.3), (0.35, 0.05), (0.7, 0.15), (1, 0.6)],
        "thighR": [(0, 0.25), (0.13, -0.85), (0.35, 0.12), (0.7, 0.1), (1, 0.25)],
        "shinR": [(0, 0.5), (0.13, 1.25), (0.35, 0.08), (0.7, 0.2), (1, 0.5)],
        "spine": [(0, 0), (0.13, 0.25), (0.35, -0.2), (0.7, -0.12), (1, 0)],
        "head": [(0, 0), (0.13, -0.2), (0.35, 0.18), (0.7, 0.1), (1, 0)],
        "upperArmL": [(0, -0.5, 0, 0.7), (0.13, -0.65, 0, 0.85), (0.35, 0.35, 0, -0.4), (0.7, 0.3, 0, -0.3), (1, -0.5, 0, 0.7)],
        "foreArmL": [(0, 0), (0.13, -0.6), (0.35, 0.1), (1, 0)],
        "upperArmR": [(0, -0.35), (0.13, -0.7), (0.35, 0.1, 0, 0.35), (0.7, 0.05, 0, 0.3), (1, -0.35)],
    }, hips=[(0, 0), (0.13, 0.06), (0.35, -0.02), (1, 0)])

    # Sliding: a baseball slide, down on his hip on the ground: hips low and rolled a little onto his right side,
    # leaning back, the lead leg out straight along the ground, the other knee up with its foot flat on the ground
    # (no deeper bend than the run's: his knee armour), the free hand trailing low behind, the cannon held up
    # ahead; a judder as he skids
    clip("slide", 0.4, {
        "hips": [(0, -0.22, 0, 0.16), (1, -0.22, 0, 0.16)],
        "spine": [(0, -0.35), (0.5, -0.32), (1, -0.35)],
        "head": [(0, 0.33), (0.5, 0.3), (1, 0.33)],
        "thighL": [(0, -1.01), (1, -1.01)],
        "shinL": [(0, 0.0), (1, 0.0)],
        "thighR": [(0, -1.6, 0, 0.4), (1, -1.6, 0, 0.4)],
        "shinR": [(0, 1.2), (1, 1.2)],
        "upperArmL": [(0, 0.45, 0, -0.4), (0.5, 0.42, 0, -0.4), (1, 0.45, 0, -0.4)],
        "foreArmL": [(0, -0.15), (1, -0.15)],
        "upperArmR": [(0, -1.25, 0, 0.12), (1, -1.25, 0, 0.12)],
    }, hips=[(0, -0.4), (0.5, -0.39), (1, -0.4)])

    # Beaten: knees buckle, then he topples backward onto the floor
    clip("death", 1.0, {
        "hips": [(0, 0), (0.3, 0.25), (1, -1.45)],
        "thighL": [(0, 0), (0.3, -0.7), (1, -0.25)],
        "shinL": [(0, 0), (0.3, 1.1), (1, 0.25)],
        "thighR": [(0, 0), (0.3, -0.6), (1, -0.35)],
        "shinR": [(0, 0), (0.3, 1.2), (1, 0.35)],
        "upperArmL": [(0, 0), (1, -0.5, 0, 1.3)],
        "upperArmR": [(0, 0), (1, -0.6)],
        "head": [(0, 0), (1, -0.35)],
    }, hips=[(0, 0), (0.3, -0.18), (1, -0.5)])

    # Overlays (start at rest): firing kicks the cannon up and rocks him back a touch
    clip("shoot", 0.18, {
        "upperArmR": [(0, 0), (0.25, -0.3), (1, 0)],
        "spine": [(0, 0), (0.25, -0.06), (1, 0)],
    })

    # Hurt: thrown back for a moment, arm flung up
    clip("hurt", 0.35, {
        "spine": [(0, 0), (0.3, -0.4), (1, 0)],
        "head": [(0, 0), (0.3, -0.35), (1, 0)],
        "upperArmL": [(0, 0), (0.3, -0.8, 0, 0.6), (1, 0)],
    })

    # Landing (layered over whatever he lands into, stronger the harder he lands): the impact taken in a deep
    # crouch, fast (down in a fifteenth of a second), knees bent and hips dropped so his feet stay where they hit,
    # leaning in over them, his free fist thrown down and out to the side, the cannon out for balance; then up
    clip("land", 0.45, {
        "thighL": [(0, 0), (0.15, -0.92), (0.4, -0.8), (1, 0)],
        "shinL": [(0, 0), (0.15, 1.5), (0.4, 1.32), (1, 0)],
        "thighR": [(0, 0), (0.15, -0.92), (0.4, -0.8), (1, 0)],
        "shinR": [(0, 0), (0.15, 1.5), (0.4, 1.32), (1, 0)],
        "spine": [(0, 0), (0.15, 0.5), (0.4, 0.42), (1, 0)],
        "head": [(0, 0), (0.15, -0.4), (0.4, -0.34), (1, 0)],
        "upperArmL": [(0, 0), (0.15, -0.35, 0, -0.65), (0.4, -0.3, 0, -0.55), (1, 0)],
        "foreArmL": [(0, 0), (0.15, -0.2), (1, 0)],
        "upperArmR": [(0, 0), (0.15, 0, 0, 0.3), (0.4, 0, 0, 0.25), (1, 0)],
    }, hips=[(0, 0), (0.15, -0.09), (0.4, -0.072), (1, 0)])

    # Charging (layered, looping): braced and leaning in, the free hand reaching over to steady the
    # cannon, a tremble through the body. The game raises the cannon arm to aim while he charges.
    clip("charge", 0.3, {
        "spine": [(0, 0.16, 0, 0.02), (0.5, 0.18, 0, -0.02), (1, 0.16, 0, 0.02)],
        "head": [(0, -0.12), (0.5, -0.1), (1, -0.12)],
        # raised forward (X), then swung in across the chest (Y: the arm's own axis at rest)
        "upperArmL": [(0, -1.2, 0.9), (0.5, -1.15, 0.85), (1, -1.2, 0.9)],
        "foreArmL": [(0, -0.5), (1, -0.5)],
    }, hips=[(0, -0.04), (0.5, -0.05), (1, -0.04)])

    rig.animation_data.action = bpy.data.actions["idle"]
    for pb in rig.pose.bones:
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
