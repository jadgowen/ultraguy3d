// THE LONG WAY ROUND: the flight across the void to the centre of the backface (docs/story.md, the
// sortie before CULL). An on-rails run in the UltraGlider: the course is a rail you're carried along,
// and you fly anywhere in a box round it.
//
// The rail runs north, along -z: `d` is how far along it you are, in metres. Its centre swings gently
// from side to side (railX). Everything on the course is placed by its d and its offset from the rail
// (ox across, oy up from the ground or the void's floor at y 0), so the course reads as a list.
//
// Four legs:
//  - THE COAST (the finished world, the last of it): a blue sea, cliffs either side, rock arches and sea
//    stacks to weave through, darts coming head on, across and from behind.
//  - THE BACKFACE: the world's unfinished back, grey and untextured, a city of blank blocks. Towers in
//    the lane, walkways across it, gates with a hole in them; pylons on the roofs, kites behind you.
//  - THE VOID: nothing at all, stars, slabs of half-built world adrift, spinners sown like mines, the
//    frame gates.
//  - SKYBOX: what's left between you and the middle of everything (src/flight/skybox.ts).
import type { Vec3 } from '../game/collision';

/** Where each leg starts (d), and where you start again from a crash in it. */
export const LEGS = [
  { id: 'coast', d: 0, name: 'THE COAST' },
  { id: 'backface', d: 2000, name: 'THE BACKFACE' },
  { id: 'void', d: 4000, name: 'THE VOID' },
  { id: 'skybox', d: 5500, name: 'SKYBOX' },
] as const;
export type LegId = (typeof LEGS)[number]['id'];

/** The boss's leg starts here: SKYBOX is waiting ahead. */
export const BOSS_D = LEGS[3].d;

/** The box you can fly in, round the rail. */
export const BOX = { x: 16, yLo: 3, yHi: 24 };

/** The rail's centre, across, at d: a gentle swing side to side (it straightens out for the boss). */
export function railX(d: number): number {
  const k = d < BOSS_D - 200 ? 1 : d > BOSS_D ? 0 : (BOSS_D - d) / 200;
  return k * (22 * Math.sin(d / 300) + 9 * Math.sin(d / 113 + 1.3));
}

/** Its slope (dx per metre of d), for the glider's heading and the camera. */
export function railSlope(d: number): number {
  return (railX(d + 0.5) - railX(d - 0.5));
}

/** A point on the course: d along, ox across, oy up. */
export const railPoint = (d: number, ox = 0, oy = 0): Vec3 => ({ x: railX(d) + ox, y: oy, z: -d });

/** Which leg d is in. */
export function legAt(d: number): (typeof LEGS)[number] {
  let leg: (typeof LEGS)[number] = LEGS[0];
  for (const l of LEGS) if (d >= l.d) leg = l;
  return leg;
}

// --- The machines ---

/**
 * dart: a small wedge fighter, in formations (1 hit).
 * kite: a diamond that comes up from behind you, gets ahead and fires back at you (3).
 * spinner: a blade drone that hangs in the lane like a mine, turning (2).
 * pylon: a gun on a tower's face or a slab, that turns to follow you (4).
 */
export type CraftKind = 'dart' | 'kite' | 'spinner' | 'pylon';

/**
 * How a wave flies.
 * headon: from far ahead, toward you, weaving.
 * cross: across the lane ahead, from one side (`dir`) to the other.
 * chase: from behind you, past you, then pacing you ahead, firing back, then off.
 * dive: from high ahead, down into the lane and toward you.
 * fixed: where it's put (spinners, pylons).
 */
export type Pattern = 'headon' | 'cross' | 'chase' | 'dive' | 'fixed';

export interface Wave {
  /** When you get to this d, it comes (a fixed one's d is where it is). */
  d: number;
  kind: CraftKind;
  pattern: Pattern;
  n?: number;
  ox?: number;
  oy?: number;
  /** Across a formation (or along it, for fixed rows). */
  spread?: number;
  dir?: 1 | -1;
}

/** In-lane solids. A box, in world space (built from rail offsets). */
export interface Solid {
  min: Vec3;
  max: Vec3;
  /** What it looks like (src/render/flight/world.ts). */
  look: 'rock' | 'arch' | 'tower' | 'walk' | 'gate' | 'slab' | 'stack';
  d: number;
}

export interface Ring {
  d: number;
  ox: number;
  oy: number;
}

/** A line on the radio when you get to a place (src/story/script.ts SORTIE). */
export interface Cue {
  d: number;
  id: string;
}

export const RING_RADIUS = 4;

/** A box spanning ox0..ox1, oy0..oy1, d0..d1 (rail offsets at its middle). */
function box(look: Solid['look'], d0: number, d1: number, ox0: number, ox1: number, oy0: number, oy1: number): Solid {
  const cx = railX((d0 + d1) / 2);
  return { look, d: (d0 + d1) / 2, min: { x: cx + ox0, y: oy0, z: -d1 }, max: { x: cx + ox1, y: oy1, z: -d0 } };
}

/** A rock arch: legs either side, a span over, the way through in the middle (and over it). */
function arch(d: number, ox = 0, w = 14, h = 15): Solid[] {
  return [
    box('arch', d - 3, d + 3, ox - w / 2 - 6, ox - w / 2, 0, h + 4),
    box('arch', d - 3, d + 3, ox + w / 2, ox + w / 2 + 6, 0, h + 4),
    box('arch', d - 3, d + 3, ox - w / 2, ox + w / 2, h, h + 4),
  ];
}

/** A gate across the whole lane, with a hole in it (cx, cy its middle; w, h its size). */
function gate(d: number, cx: number, cy: number, w: number, h: number, look: Solid['look'] = 'gate'): Solid[] {
  const X = BOX.x + 6, T = BOX.yHi + 6;
  return [
    box(look, d - 1.5, d + 1.5, -X, cx - w / 2, 0, T),
    box(look, d - 1.5, d + 1.5, cx + w / 2, X, 0, T),
    box(look, d - 1.5, d + 1.5, cx - w / 2, cx + w / 2, 0, cy - h / 2),
    box(look, d - 1.5, d + 1.5, cx - w / 2, cx + w / 2, cy + h / 2, T),
  ];
}

/** Everything solid in the lane. */
export const SOLIDS: Solid[] = [
  // The coast: arches over the water, sea stacks to weave through
  ...arch(420),
  box('stack', 640, 648, -14, -6, 0, 30),
  box('stack', 700, 708, 4, 12, 0, 30),
  box('stack', 760, 768, -6, 2, 0, 30),
  ...arch(980, -4, 12, 12),
  ...arch(1080, 4, 12, 18),
  box('stack', 1350, 1358, -2, 6, 0, 30),
  box('stack', 1400, 1408, -16, -9, 0, 30),
  box('stack', 1400, 1408, 9, 16, 0, 30),
  ...arch(1700, 0, 18, 10),
  // The backface: towers in the lane, walkways across it, gates
  box('tower', 2150, 2162, -20, -6, 0, 60),
  box('tower', 2250, 2262, 6, 20, 0, 60),
  box('walk', 2350, 2356, -30, 30, 9, 12),
  box('tower', 2460, 2472, -5, 5, 0, 60),
  box('walk', 2560, 2566, -30, 30, 15, 18),
  box('walk', 2620, 2626, -30, 30, 6, 9),
  ...gate(2760, -8, 12, 10, 9),
  box('tower', 2900, 2912, -20, -2, 0, 60),
  box('tower', 2960, 2972, 2, 20, 0, 60),
  box('tower', 3020, 3032, -20, -2, 0, 60),
  ...gate(3200, 8, 8, 10, 9),
  ...gate(3260, -6, 18, 10, 9),
  box('walk', 3420, 3426, -30, 30, 11, 14),
  box('tower', 3560, 3572, -4, 6, 0, 60),
  ...gate(3800, 0, 13, 12, 10),
  // The void: slabs adrift
  box('slab', 4150, 4162, -14, -2, 10, 16),
  box('slab', 4230, 4242, 2, 14, 6, 12),
  box('slab', 4310, 4322, -6, 8, 15, 21),
  box('slab', 4520, 4532, -16, -4, 4, 18),
  box('slab', 4560, 4572, 4, 16, 9, 23),
  box('slab', 4800, 4812, -8, 8, 8, 14),
  ...gate(5050, 0, 13, 14, 12, 'slab'),
  box('slab', 5200, 5212, -16, -5, 3, 24),
  box('slab', 5260, 5272, 5, 16, 3, 24),
];

export const RINGS: Ring[] = [
  { d: 300, ox: 0, oy: 12 },
  { d: 420, ox: 0, oy: 8 },
  { d: 860, ox: -10, oy: 18 },
  { d: 1200, ox: 8, oy: 6 },
  { d: 1700, ox: 0, oy: 5 },
  { d: 2356 + 15, ox: 0, oy: 5 },
  { d: 2760, ox: -8, oy: 12 },
  { d: 3200, ox: 8, oy: 8 },
  { d: 3260, ox: -6, oy: 18 },
  { d: 3800, ox: 0, oy: 13 },
  { d: 4400, ox: 10, oy: 20 },
  { d: 4700, ox: -10, oy: 6 },
  { d: 5050, ox: 0, oy: 13 },
  { d: 5236, ox: 0, oy: 13 },
];

export const WAVES: Wave[] = [
  // The coast
  { d: 150, kind: 'dart', pattern: 'headon', n: 3, ox: 0, oy: 12, spread: 6 },
  { d: 330, kind: 'dart', pattern: 'cross', n: 4, oy: 14, dir: 1 },
  { d: 520, kind: 'dart', pattern: 'headon', n: 5, ox: -4, oy: 10, spread: 5 },
  { d: 600, kind: 'spinner', pattern: 'fixed', n: 3, ox: 0, oy: 9, spread: 10 },
  { d: 820, kind: 'dart', pattern: 'chase', n: 3, ox: 6, oy: 14, spread: 5 },
  { d: 1000, kind: 'dart', pattern: 'dive', n: 4, ox: -6, oy: 10, spread: 5 },
  { d: 1160, kind: 'dart', pattern: 'cross', n: 5, oy: 9, dir: -1 },
  { d: 1240, kind: 'kite', pattern: 'chase', n: 1, ox: 0, oy: 12 },
  { d: 1480, kind: 'dart', pattern: 'headon', n: 5, ox: 4, oy: 15, spread: 5 },
  { d: 1560, kind: 'dart', pattern: 'dive', n: 3, ox: 6, oy: 8, spread: 6 },
  { d: 1820, kind: 'dart', pattern: 'cross', n: 6, oy: 12, dir: 1 },
  // The backface
  { d: 2156, kind: 'pylon', pattern: 'fixed', ox: -5, oy: 16 },
  { d: 2256, kind: 'pylon', pattern: 'fixed', ox: 5, oy: 10 },
  { d: 2080, kind: 'kite', pattern: 'chase', n: 2, ox: 0, oy: 12, spread: 10 },
  { d: 2420, kind: 'dart', pattern: 'headon', n: 4, ox: -8, oy: 14, spread: 4 },
  { d: 2458, kind: 'pylon', pattern: 'fixed', ox: 0, oy: 14 },
  { d: 2680, kind: 'dart', pattern: 'dive', n: 5, ox: 0, oy: 12, spread: 5 },
  { d: 2840, kind: 'kite', pattern: 'chase', n: 2, ox: 0, oy: 10, spread: 12 },
  { d: 2906, kind: 'pylon', pattern: 'fixed', ox: -1, oy: 12 },
  { d: 2966, kind: 'pylon', pattern: 'fixed', ox: 1, oy: 18 },
  { d: 3026, kind: 'pylon', pattern: 'fixed', ox: -1, oy: 8 },
  { d: 3080, kind: 'dart', pattern: 'cross', n: 5, oy: 16, dir: -1 },
  { d: 3330, kind: 'dart', pattern: 'headon', n: 6, ox: 0, oy: 8, spread: 4 },
  { d: 3480, kind: 'spinner', pattern: 'fixed', n: 4, ox: 0, oy: 6, spread: 8 },
  { d: 3520, kind: 'spinner', pattern: 'fixed', n: 3, ox: 0, oy: 17, spread: 10 },
  { d: 3558, kind: 'pylon', pattern: 'fixed', ox: 1, oy: 16 },
  { d: 3640, kind: 'kite', pattern: 'chase', n: 3, ox: 0, oy: 14, spread: 9 },
  // The void
  { d: 4060, kind: 'dart', pattern: 'headon', n: 5, ox: 0, oy: 14, spread: 5 },
  { d: 4156, kind: 'pylon', pattern: 'fixed', ox: -8, oy: 17 },
  { d: 4236, kind: 'pylon', pattern: 'fixed', ox: 8, oy: 13 },
  { d: 4380, kind: 'spinner', pattern: 'fixed', n: 4, ox: 0, oy: 12, spread: 8 },
  { d: 4420, kind: 'spinner', pattern: 'fixed', n: 3, ox: 0, oy: 20, spread: 9 },
  { d: 4440, kind: 'spinner', pattern: 'fixed', n: 3, ox: 0, oy: 5, spread: 9 },
  { d: 4480, kind: 'kite', pattern: 'chase', n: 2, ox: 0, oy: 12, spread: 12 },
  { d: 4640, kind: 'dart', pattern: 'dive', n: 6, ox: 0, oy: 14, spread: 4 },
  { d: 4700, kind: 'dart', pattern: 'cross', n: 6, oy: 18, dir: 1 },
  { d: 4760, kind: 'dart', pattern: 'cross', n: 6, oy: 7, dir: -1 },
  { d: 4806, kind: 'pylon', pattern: 'fixed', ox: 0, oy: 15 },
  { d: 4880, kind: 'kite', pattern: 'chase', n: 3, ox: 0, oy: 12, spread: 9 },
  { d: 4980, kind: 'dart', pattern: 'headon', n: 7, ox: 0, oy: 13, spread: 4 },
];

export const CUES: Cue[] = [
  { d: 60, id: 'launch' },
  { d: 400, id: 'arches' },
  { d: 830, id: 'behind' },
  { d: 1250, id: 'kite' },
  { d: 1950, id: 'backface' },
  { d: 2140, id: 'pylons' },
  { d: 2730, id: 'gate' },
  { d: 3460, id: 'spinners' },
  { d: 3950, id: 'void' },
  { d: 4500, id: 'deep' },
  { d: 5300, id: 'ahead' },
];
