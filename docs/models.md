# Character models: the art contract

What a model file needs for the game to use it. The game loads `public/models/hero.glb` for Ultraguy in
the third-person view. Until a real model replaces it, that file is a placeholder built from simple
shapes by `npm run models -- --use` (`art/hero-model.mjs`), so the whole pipeline runs end to end.

## Working in Blender
`art/blender/ultraguy-v2.blend` is the game's Ultraguy: modelled on the 2D sprite by
`art/blender/make_v2.py` (shapes, materials, skeleton) and `v2_clips.py` (the nine clips). Change the
scripts and run `npm run blender:v2` to rebuild it, or open the file and work on it by hand (then don't
rebuild: that replaces it). `npm run blender:export` exports it to the game and checks it.
`art/blender/render_views.py` renders him from four sides (or a pose: an action and a frame) to check by eye.

`art/blender/ultraguy.blend` is the simpler starter file (`npm run blender:export:starter` exports that
one instead), with all of this already set up:
- **"Ultraguy Rig"**, the skeleton, with the bone names below and the shoulder where the game needs it;
- today's blocky pieces, each parented to its bone, with the named materials: reshape them or replace them;
- **"muzzle"**, an empty at the cannon's mouth (keep it there if you change the cannon);
- the nine clips as actions (each just the rest pose until you animate it);
- guides that aren't exported: a 1.7 m height box, and the 2D Ultraguy as a side reference (numpad 3).

Model each piece and attach it to its bone (select the piece, then shift-select the bone in Pose mode,
Ctrl+P → Bone). Animate in the Dope Sheet's Action Editor, one action per clip.

To get it into the game, save, then either:
- `npm run blender:export` (exports to `public/models/hero.glb` and runs the contract test), or
- in Blender: Scripting tab → `export_hero.py` → Run Script, then `npm test`.

The export joins the bone-attached pieces into one skinned mesh for the game and leaves your file as it
was. `npm run blender:starter -- --force` rebuilds the starter file from scratch (it won't replace your
file without `--force`).

Any source works (Blender by hand, a Krea draft rigged in Mixamo, an artist) as long as the file follows
this contract. `npm test` checks every model in `public/models/` against it and says what's missing.
The same rules are in code in `src/render/modelContract.ts`.

## Format and size
- **glTF binary** (`.glb`), one file, textures embedded.
- **Metres**: about 1.7 m tall for Ultraguy (within 0.25 m). Feet at the origin.
- **Facing +Z** (glTF's convention and Mixamo's default; Blender's exporter does this with +Y up).
  The game turns him to face where you look.
- **Budget for phones**: up to about 15k triangles and 1024 px textures for the hero. Keep the file under
  2 MB; past that we'll add mesh compression (meshopt) and the decoder for it.

## Skeleton
One skinned mesh (or several sharing one skeleton). The game drives these bones by name; each can also
use its Mixamo name (shown), so a Mixamo rig works without renaming:

| Game name | Mixamo name | Notes |
|---|---|---|
| `hips` | `mixamorig:Hips` | root of the body |
| `spine` | `mixamorig:Spine` | |
| `head` | `mixamorig:Head` | |
| `upperArmL` / `foreArmL` | `mixamorig:LeftArm` / `LeftForeArm` | |
| `upperArmR` / `foreArmR` | `mixamorig:RightArm` / `RightForeArm` | the cannon arm: the game aims it |
| `thighL` / `shinL` | `mixamorig:LeftUpLeg` / `LeftLeg` | |
| `thighR` / `shinR` | `mixamorig:RightUpLeg` / `RightLeg` | |
| `muzzle` | (add it) | an empty or bone at the cannon's mouth, child of the right forearm or hand |

**Line up the cannon with the game**: shots leave from a point set in the game's rules (`THIRD_ARM` in
`src/game/sim.ts`): the right shoulder about 0.33 m out from the middle and 1.12 m up, and the muzzle
about 0.81 m from the shoulder (the 2D sprite's chunky proportions). The contract test checks this, so
shots leave the cannon you see. If a model's arm ends up elsewhere, change `THIRD_ARM` to match.

## Animations
Named clips, animated **in place** (the game moves him; clips must not):

| Clip | Loops | What |
|---|---|---|
| `idle` | yes | standing |
| `run` | yes | full-speed run (the game speeds it up and slows it down to match) |
| `jump` | no (holds the last frame) | rising |
| `fall` | yes | falling |
| `doubleJump` | no | the mid-air jump |
| `slide` | yes | the low slide |
| `death` | no (holds) | toppling when beaten |
| `shoot` | no | a short recoil; layered on top of whatever else is playing |
| `hurt` | no | flinch from a hit; layered on top |
| `charge` (optional) | yes | bracing while the cannon charges (e.g. the free hand steadying it); layered on top |

Layered clips are measured against the rest pose, so they can start mid-move.

**The cannon arm**: animate `upperArmR` in the clips like any other arm (hanging, swinging as he runs).
When he fires, the game raises it to point where the player aims, keeps it up a moment after the last
shot, then lowers it back to the clip; it stays up the whole time he charges.

## Materials
Name them so the game can recolour him per weapon, as in the 2D game:
- `main`: the armour (the weapon's main colour)
- `light`: trim, helmet, boots (the weapon's light colour)
- `barrel` (optional): the cannon, which keeps its own colour whatever the weapon (grey, as in the 2D
  game) and glows while charging (`light` glows if there's no `barrel`)

His own colours, from the 2D game: orange armour `#f28c28` (`main`) with light orange `#ffc070`
(`light`), a dark purple suit `#2b2540`, a mint visor `#5ef0c8`, a grey cannon `#8a8fa8`.

Other materials are left as they are.
