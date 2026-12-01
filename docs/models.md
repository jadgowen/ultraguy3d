# Character models: the art contract

What a model file needs for the game to use it. The game loads `public/models/hero.glb` for Ultraguy in
the third-person view. Until a real model replaces it, that file is a placeholder made by
`npm run models` (`art/hero-model.mjs`) from simple shapes, so the whole pipeline runs end to end.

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
`src/game/sim.ts`): the right shoulder about 0.36 m out from the middle and 1.42 m up, and the muzzle
about 0.88 m from the shoulder. The contract test checks this, so shots leave the cannon you see.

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

Leave the cannon arm's aiming to the game: whatever the clips do with `upperArmR`, the game points it
where the player aims.

## Materials
Name them so the game can recolour him per weapon, as in the 2D game:
- `main`: the armour (the weapon's main colour)
- `light`: trim, helmet, boots (the weapon's light colour)
- `barrel` (optional): the cannon, which glows while charging (`light` glows if there's no `barrel`)

Other materials are left as they are.
