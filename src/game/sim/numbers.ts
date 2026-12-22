// The sim's own numbers: life, reach, times.
import { type Box, v3 } from '../collision';

export const MAX_HP = 28;
/** The use button reaches this far, and he has to be facing it within this angle (radians). */
export const USE_REACH = 3.6;
export const USE_ANGLE = 0.9;
/** Groups starting with this are cover on RAY's roof: its shots break them, and a retry brings them back. */
export const COVER = 'cover';
/** A room NORMAL tips over takes this long to go. */
export const TIP_TIME = 0.9;
/** Groups starting with this are CLIP's walls (Mission 7): hidden until the trigger of the same name. */
export const CLIP_WALL = 'clipwall';
/** Far from anything: what enemy shots aim at while they go through you (the Clip Dash). */
export const NOWHERE: Box = { min: { x: 0, y: -1e6, z: 0 }, max: { x: 0, y: -1e6, z: 0 } };
/** FACE's collectors (Mission 3): one this often, this many at a time, the first a little after you start. */
export const COLLECTORS = { every: 9, first: 7, maxAlive: 2, within: 50 };
/** Mission 3's shield cores: how many hits one takes to break, and how big it is to hit. */
/** Mission 3's power pylons: hits to bring one down (any hit's at least one), how big its crystal is to hit. */
export const CORE = { hp: 8, radius: 1.05, flash: 0.15 };
/** The Aegis Shell: armour over your health. Takes hits first; refills after `wait` without one. */
export const SHELL = { max: 8, wait: 3, refill: 4 };
export const PIT_DAMAGE = 7;
export const INVULN_TIME = 1.2; // after a hit, like the blinking in the 2D game

/**
 * A grind run (Level.grindRun): how fast the camera swings round behind you on a rail; what crashing through a
 * barrier costs; how long past its time a lane hop still steers; how far across (and down) the rail under you
 * draws you as you fall, and how hard; how far off straight ahead the Ray Line will look for a hook (a cosine).
 */
export const RUN = { follow: 5, followFight: 1.4, ahead: 12, crash: 6, hopLate: 0.35, magnet: 3.2, magnetDepth: 9, magnetPull: 5, hookCone: 0.5, markClear: 18, retry: 0.4, bend: { within: 4, over: 7, min: 14, pull: 7 } };
export const KNOCKBACK = { speed: 6, lift: 3.5, stun: 0.3 };
export const DEATH_TIME = 1.8;
export const CLEAR_TIME = 5; // the STAGE CLEAR moment before the stage starts over
export const VICTORY_TIME = 7; // after a boss: YOU GOT ... then STAGE CLEAR
export const GOAL_REACH = 1.3;
export const HEAL_TICK = 0.05; // health refills a bar at a time

/**
 * Third person: his cannon arm, from the right shoulder (this far out and below his eyes) to the
 * muzzle. Matches Ultraguy's model (public/models/hero.glb, VANGUARD, from art/blender/concepts/vanguard.py:
 * his broad frame puts his shoulder at 1.42 m, 0.29 m out).
 */
export const THIRD_ARM = { side: 0.29, below: 0.13, reach: 0.82 };

/** The arm's muzzle relative to the eye, in view space (x right, y up, -z forward). */
export const MUZZLE_OFFSET = v3(0.2, -0.2, -0.65);
