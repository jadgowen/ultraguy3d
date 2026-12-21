// What a character model file must contain for the game to use it: the art contract in
// docs/models.md, as data. The contract test (tests/models.test.ts) checks files against it, and the
// game uses it to find bones, clips and materials in whatever it loads.

/** Bones the game drives, by the name the game uses. */
export const BONES = [
  'hips', 'spine', 'head',
  'upperArmL', 'foreArmL', 'upperArmR', 'foreArmR',
  'thighL', 'shinL', 'thighR', 'shinR',
  'muzzle', // where shots leave the cannon: a bone or empty at the end of the right forearm
] as const;
export type BoneName = (typeof BONES)[number];

/**
 * Other names each bone may have in a file. three.js strips '.', ':', '/', '[' and ']' from node
 * names, so a Mixamo rig's "mixamorig:Hips" arrives as "mixamorigHips".
 */
export const BONE_ALIASES: Record<BoneName, string[]> = {
  hips: ['Hips', 'mixamorigHips'],
  spine: ['Spine', 'Spine1', 'mixamorigSpine', 'mixamorigSpine1'],
  head: ['Head', 'mixamorigHead'],
  upperArmL: ['LeftArm', 'mixamorigLeftArm'],
  foreArmL: ['LeftForeArm', 'mixamorigLeftForeArm'],
  upperArmR: ['RightArm', 'mixamorigRightArm'],
  foreArmR: ['RightForeArm', 'mixamorigRightForeArm'],
  thighL: ['LeftUpLeg', 'mixamorigLeftUpLeg'],
  shinL: ['LeftLeg', 'mixamorigLeftLeg'],
  thighR: ['RightUpLeg', 'mixamorigRightUpLeg'],
  shinR: ['RightLeg', 'mixamorigRightLeg'],
  muzzle: ['Muzzle'],
};

/** Looping and held clips: one plays at a time, crossfading. */
export const BASE_CLIPS = ['idle', 'run', 'jump', 'fall', 'doubleJump', 'slide', 'death'] as const;
/** Short moves layered on top of whatever's playing (made additive at load, against the rest pose). */
export const OVERLAY_CLIPS = ['shoot', 'hurt'] as const;
/** Layered too, but a model may leave them out: `charge` loops while he charges (bracing, trembling). */
export const OPTIONAL_CLIPS = ['charge', 'land'] as const;
export type BaseClip = (typeof BASE_CLIPS)[number];
/** Running other ways than ahead, facing ahead: blended with the run by the way he's going (a model may leave
 *  them out: he then runs every way). As long as the run, so they keep in step. */
export const DIRECTION_CLIPS = ['strafeL', 'strafeR', 'backpedal'] as const;
export type DirectionClip = (typeof DIRECTION_CLIPS)[number];
export type OverlayClip = (typeof OVERLAY_CLIPS)[number] | (typeof OPTIONAL_CLIPS)[number];

/** Materials the game recolours (per weapon) or lights up (charging). */
export const MATERIALS = {
  main: 'main', // armour: the weapon's main colour
  light: 'light', // trim, helmet, boots: the weapon's light colour
  barrel: 'barrel', // the cannon: keeps its colour, glows while charging (optional: 'light' glows if there's none)
  boots: 'boots', // his boots' shells: painted as the trim, lit lime as he double jumps (optional)
} as const;

/** Size: metres, feet at the origin, facing +Z (glTF's and Mixamo's default; the game turns it). */
export const HERO_SIZE = { height: 1.7, tolerance: 0.25 };

/** The file the game loads for Ultraguy (under public/). */
export const HERO_FILE = 'models/hero.glb';
