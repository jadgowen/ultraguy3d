// THE LONG WAY ROUND: the flight across the void to the centre of the backface (docs/story.md, the
// sortie before CULL). An on-rails run in the UltraGlider: the course is a rail you're carried along,
// and you fly anywhere in a box round it.
//
// The rail runs north, along -z: `d` is how far along it you are, in metres. Its centre swings gently
// from side to side (railX). Everything on the course is placed by its d and its offset from the rail
// (ox across, oy up from the ground or the void's floor at y 0), so the course reads as a list.
//
// Five legs:
//  - THE COAST (the finished world, the last of it): a blue sea, cliffs either side, rock arches and sea
//    stacks to weave through, darts coming head on, across and from behind. Then THE COLLECTOR (SHIP): the
//    great twin-hulled thing CULL's pieces go home in, that you fly down the middle of, its guns on you and
//    its heart at the far end. Break the heart and it goes down.
//  - THE BACKFACE: the world's unfinished back, grey and untextured, a city of blank blocks. Towers in
//    the lane, walkways across it, gates with a hole in them; pylons on the roofs, kites behind you. Blocks
//    drop into the lane ahead of you (Solid.near).
//  - THE PIPELINE: under the backface, where the world is drawn, every frame: a long square tunnel, its
//    stages painted on its walls (VERTEX, RASTER, FRAGMENT). Things in it move: pistons out of the walls,
//    a gate whose hole slides, raster bars sweeping up and down, crushers from above and below. Strips
//    (snakes of triangles) come down it, seekers home in on you, and a carrier paces you, launching darts.
//  - THE VOID: nothing at all, stars, slabs of half-built world adrift, spinners sown like mines, the
//    frame gates.
//  - SKYBOX: what's left between you and the middle of everything (src/flight/skybox.ts).
import type { Vec3 } from '../game/collision';

/** Where each leg starts (d), and where you start again from a crash in it. */
export const LEGS = [
  { id: 'coast', d: 0, name: 'THE COAST' },
  { id: 'backface', d: 2000, name: 'THE BACKFACE' },
  { id: 'pipeline', d: 4000, name: 'THE PIPELINE' },
  { id: 'void', d: 5400, name: 'THE VOID' },
  { id: 'skybox', d: 6900, name: 'SKYBOX' },
] as const;
export type LegId = (typeof LEGS)[number]['id'];

/** The boss's leg starts here: SKYBOX is waiting ahead. */
export const BOSS_D = LEGS[4].d;
/** The pipeline: where it starts and ends (its tunnel's walls are just outside the box). */
export const PIPE = { d0: LEGS[2].d, d1: LEGS[3].d };

/** The box you can fly in, round the rail. */
export const BOX = { x: 16, yLo: 3, yHi: 24 };

/** The rail's centre, across, at d: a gentle swing side to side (it straightens out for the boss). */
export function railX(d: number): number {
  const k = d < BOSS_D - 200 ? 1 : d > BOSS_D ? 0 : (BOSS_D - d) / 200;
  return k === 0 ? 0 : k * (22 * Math.sin(d / 300) + 9 * Math.sin(d / 113 + 1.3));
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
 * strip: a snake of triangles, one after another down the same winding way (1 each; all of them, a bonus).
 * seeker: a mine that homes in on you, slowly (2); a roll knocks it away (it's done for).
 * carrier: a big slow ship that gets ahead of you and paces you, launching darts and firing fans (16).
 * heart: the Collector's, hung in the middle of it at its far end: break it and the whole ship goes down (36).
 */
export type CraftKind = 'dart' | 'kite' | 'spinner' | 'pylon' | 'strip' | 'seeker' | 'carrier' | 'heart';

/** THE COLLECTOR: where it lies (d), the line its twin hulls keep either side of (world x: the rail hardly
 *  swings there), how far off that line their inner walls are, and where its heart hangs. */
export const SHIP = { d0: 1500, d1: 1880, x: -15.5, wall: 26, heart: { d: 1846, oy: 19 } } as const;

/**
 * How a wave flies.
 * headon: from far ahead, toward you, weaving.
 * cross: across the lane ahead, from one side (`dir`) to the other.
 * chase: from behind you, past you, then pacing you ahead, firing back, then off.
 * dive: from high ahead, down into the lane and toward you.
 * fixed: where it's put (spinners, pylons).
 * snake: a strip, down the lane toward you, winding.
 * home: a seeker, toward you and turning to you.
 * carry: a carrier, from ahead, pacing you a while, then up and off.
 */
export type Pattern = 'headon' | 'cross' | 'chase' | 'dive' | 'fixed' | 'snake' | 'home' | 'carry';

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
  look: 'rock' | 'arch' | 'tower' | 'walk' | 'gate' | 'slab' | 'stack' | 'piston' | 'bar' | 'hull' | 'block';
  d: number;
  /** It moves (the pipeline's): along `axis`, between 0 and `amp` metres from where it's put, and back, every
   *  `period` seconds (`phase`, 0..1, where in that it starts). */
  move?: { axis: 'x' | 'y'; amp: number; period: number; phase: number };
  /** It isn't there yet: it comes in along `axis` from `from` metres off as you near it, setting off when you're
   *  `at` metres short of it and home (where it's put) by `by`. */
  near?: { axis: 'x' | 'y'; from: number; at: number; by: number };
  /** Part of the Collector: gone when it goes down. */
  ship?: boolean;
  /** (On a gate's first wall) the hole in it: its middle and size, in rail offsets. */
  hole?: { cx: number; cy: number; w: number; h: number };
}

/** How far a solid that comes in as you near it still is from home, with you at `d` (0: home, or not that sort). */
export function nearOff(s: Solid, d: number): number {
  const n = s.near;
  if (!n) return 0;
  const k = Math.max(0, Math.min(1, (n.at - (s.d - d)) / (n.at - n.by)));
  return n.from * (1 - k * k); // (faster and faster: it's falling)
}

/** How far a moving solid is from where it's put, at time t (0 if it doesn't move). */
export function moveOff(s: Solid, t: number): number {
  const m = s.move;
  if (!m) return 0;
  return m.amp * (0.5 - 0.5 * Math.cos(((t / m.period + m.phase) % 1) * Math.PI * 2));
}

/** Where a solid is at time t, with you at `d` (left out: come and gone, everything's home), into `out`. */
export function solidAt(s: Solid, t: number, out: Solid, d = Infinity): Solid {
  const o = moveOff(s, t), n = d === Infinity ? 0 : nearOff(s, d);
  const dx = (s.move?.axis === 'x' ? o : 0) + (s.near?.axis === 'x' ? n : 0), dy = (s.move?.axis === 'y' ? o : 0) + (s.near?.axis === 'y' ? n : 0);
  out.min = { x: s.min.x + dx, y: s.min.y + dy, z: s.min.z };
  out.max = { x: s.max.x + dx, y: s.max.y + dy, z: s.max.z };
  out.look = s.look;
  out.d = s.d;
  return out;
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

/** A gate across the whole lane, with a hole in it (cx, cy its middle; w, h its size). Moving (`move`), all
 *  of it goes together, its walls wide enough to stay across the lane. */
function gate(d: number, cx: number, cy: number, w: number, h: number, look: Solid['look'] = 'gate', move?: Solid['move']): Solid[] {
  const reach = move ? Math.abs(move.amp) : 0;
  const X = BOX.x + 6 + (move?.axis === 'x' ? reach : 0), T = BOX.yHi + 6 + (move?.axis === 'y' ? reach : 0);
  const B = move?.axis === 'y' ? -reach : 0;
  return [
    box(look, d - 1.5, d + 1.5, -X, cx - w / 2, B, T),
    box(look, d - 1.5, d + 1.5, cx + w / 2, X, B, T),
    box(look, d - 1.5, d + 1.5, cx - w / 2, cx + w / 2, B, cy - h / 2),
    box(look, d - 1.5, d + 1.5, cx - w / 2, cx + w / 2, cy + h / 2, T),
  ].map((s, i) => (i ? { ...s, move } : { ...s, move, hole: { cx, cy, w, h } }));
}

/** A span of the Collector, wall to wall (it's straight: the rail's swing taken out), or part of the way. */
function span(d: number, depth: number, x0: number, x1: number, y0: number, y1: number, near?: Solid['near']): Solid {
  return { look: 'hull', ship: true, d, min: { x: SHIP.x + x0, y: y0, z: -d - depth / 2 }, max: { x: SHIP.x + x1, y: y1, z: -d + depth / 2 }, near };
}

/** Blocks that drop out of the sky as you come, and leave a way through: each [ox0, ox1, oy0, oy1]. */
const drop = (d: number, blocks: [number, number, number, number][]): Solid[] =>
  blocks.map(([x0, x1, y0, y1], i) => ({ ...box('block', d - 6, d + 6, x0, x1, y0, y1), near: { axis: 'y', from: 90, at: 150 - i * 14, by: 74 - i * 12 } }));

/** A piston: a block out of a wall (`from`), pushing `reach` metres into the lane and back. */
function piston(d: number, from: 'left' | 'right' | 'floor' | 'ceiling', reach: number, period: number, phase: number, depth = 8): Solid {
  const X = BOX.x, L = 26;
  switch (from) {
    case 'left':
      return { ...box('piston', d - depth / 2, d + depth / 2, -X - L, -X, 0, BOX.yHi + 6), move: { axis: 'x', amp: reach, period, phase } };
    case 'right':
      return { ...box('piston', d - depth / 2, d + depth / 2, X, X + L, 0, BOX.yHi + 6), move: { axis: 'x', amp: -reach, period, phase } };
    case 'floor':
      return { ...box('piston', d - depth / 2, d + depth / 2, -X - 6, X + 6, BOX.yLo - L, BOX.yLo), move: { axis: 'y', amp: reach, period, phase } };
    case 'ceiling':
      return { ...box('piston', d - depth / 2, d + depth / 2, -X - 6, X + 6, BOX.yHi, BOX.yHi + L), move: { axis: 'y', amp: -reach, period, phase } };
  }
}

/** A raster bar: a thin bar right across the lane, sweeping from the floor to the top and back. */
function bar(d: number, period: number, phase: number): Solid {
  return { ...box('bar', d - 2, d + 2, -BOX.x - 8, BOX.x + 8, BOX.yLo - 2.5, BOX.yLo), move: { axis: 'y', amp: BOX.yHi - BOX.yLo + 2.5, period, phase } };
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
  // The Collector: beams over and under you between its hulls, struts, and clamps that come out of its walls
  span(1545, 9, -SHIP.wall, SHIP.wall, 0, 8),
  span(1592, 9, -SHIP.wall, SHIP.wall, 17, 23),
  span(1636, 8, -4, 4, 0, 40),
  span(1688, 12, -SHIP.wall, -6, 0, 40, { axis: 'x', from: -20, at: 130, by: 55 }),
  span(1688, 12, 8, SHIP.wall, 0, 40, { axis: 'x', from: 20, at: 130, by: 55 }),
  span(1738, 9, -SHIP.wall, SHIP.wall, 11, 15.5),
  span(1786, 8, -13, -5, 0, 40),
  span(1786, 8, 6, 14, 0, 40),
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
  ...drop(3116, [[-24, -5, 0, 26], [6, 24, 0, 34]]),
  ...gate(3200, 8, 8, 10, 9),
  ...gate(3260, -6, 18, 10, 9),
  box('walk', 3420, 3426, -30, 30, 11, 14),
  box('tower', 3560, 3572, -4, 6, 0, 60),
  ...drop(3700, [[-24, 24, 0, 8], [-24, 24, 18, 36]]),
  ...gate(3800, 0, 13, 12, 10),
  // The pipeline. VERTEX: pistons out of the walls, then the floor
  piston(4260, 'left', 17, 3.6, 0),
  piston(4320, 'right', 17, 3.6, 0.5),
  piston(4380, 'floor', 11, 3.2, 0.25),
  piston(4440, 'left', 18, 2.8, 0.5),
  piston(4440, 'right', 18, 2.8, 0),
  // A gate whose hole slides side to side
  ...gate(4560, -9, 13, 9, 9, 'gate', { axis: 'x', amp: 18, period: 4.4, phase: 0 }),
  // RASTER: bars sweeping the lane, up and down, one after another
  bar(4700, 3.4, 0),
  bar(4740, 3.4, 0.33),
  bar(4780, 3.4, 0.66),
  bar(4830, 2.6, 0.15),
  // FRAGMENT: crushers from above and below, by turns; a gate whose hole goes up and down
  piston(5140, 'ceiling', 12, 3, 0),
  piston(5140, 'floor', 10, 3, 0.5),
  piston(5200, 'ceiling', 12, 3, 0.5),
  piston(5200, 'floor', 10, 3, 0),
  ...gate(5300, 0, 8, 14, 7, 'gate', { axis: 'y', amp: 10, period: 4, phase: 0 }),
  // The void: slabs adrift
  box('slab', 5550, 5562, -14, -2, 10, 16),
  box('slab', 5630, 5642, 2, 14, 6, 12),
  box('slab', 5710, 5722, -6, 8, 15, 21),
  box('slab', 5920, 5932, -16, -4, 4, 18),
  box('slab', 5960, 5972, 4, 16, 9, 23),
  box('slab', 6200, 6212, -8, 8, 8, 14),
  { ...box('slab', 6320, 6334, -30, -7, 0, 28), near: { axis: 'x', from: -30, at: 160, by: 60 } },
  { ...box('slab', 6320, 6334, 7, 30, 0, 28), near: { axis: 'x', from: 30, at: 160, by: 60 } },
  ...gate(6450, 0, 13, 14, 12, 'slab'),
  box('slab', 6600, 6612, -16, -5, 3, 24),
  box('slab', 6660, 6672, 5, 16, 3, 24),
];

export const RINGS: Ring[] = [
  { d: 300, ox: 0, oy: 12 },
  { d: 420, ox: 0, oy: 8 },
  { d: 860, ox: -10, oy: 18 },
  { d: 1200, ox: 8, oy: 6 },
  { d: 1569, ox: 2, oy: 13 },
  { d: 1712, ox: 3, oy: 20 },
  { d: 2356 + 15, ox: 0, oy: 5 },
  { d: 2760, ox: -8, oy: 12 },
  { d: 3200, ox: 8, oy: 8 },
  { d: 3260, ox: -6, oy: 18 },
  { d: 3800, ox: 0, oy: 13 },
  { d: 4120, ox: 0, oy: 13 },
  { d: 4620, ox: 8, oy: 18 },
  { d: 4960, ox: -8, oy: 8 },
  { d: 5380, ox: 0, oy: 13 },
  { d: 5800, ox: 10, oy: 20 },
  { d: 6100, ox: -10, oy: 6 },
  { d: 6450, ox: 0, oy: 13 },
  { d: 6636, ox: 0, oy: 13 },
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
  // (the Collector's guns, on its walls, and its heart)
  { d: 1566, kind: 'pylon', pattern: 'fixed', ox: -17, oy: 15 },
  { d: 1614, kind: 'pylon', pattern: 'fixed', ox: 17, oy: 9 },
  { d: 1660, kind: 'pylon', pattern: 'fixed', ox: -17, oy: 18 },
  { d: 1714, kind: 'pylon', pattern: 'fixed', ox: 18, oy: 12 },
  { d: 1762, kind: 'pylon', pattern: 'fixed', ox: -15, oy: 8 },
  { d: 1762, kind: 'pylon', pattern: 'fixed', ox: 18, oy: 20 },
  { d: SHIP.heart.d, kind: 'heart', pattern: 'fixed', ox: 0, oy: SHIP.heart.oy },
  { d: 1900, kind: 'dart', pattern: 'cross', n: 6, oy: 12, dir: 1 },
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
  // The pipeline
  { d: 4080, kind: 'strip', pattern: 'snake', n: 8, ox: 0, oy: 13 },
  { d: 4180, kind: 'seeker', pattern: 'home', n: 2, ox: 0, oy: 12, spread: 14 },
  { d: 4500, kind: 'strip', pattern: 'snake', n: 8, ox: -5, oy: 16, dir: -1 },
  { d: 4620, kind: 'seeker', pattern: 'home', n: 3, ox: 0, oy: 13, spread: 9 },
  { d: 4880, kind: 'carrier', pattern: 'carry', ox: 0, oy: 15 },
  { d: 4930, kind: 'strip', pattern: 'snake', n: 10, ox: 4, oy: 9 },
  { d: 5060, kind: 'seeker', pattern: 'home', n: 4, ox: 0, oy: 12, spread: 8 },
  { d: 5240, kind: 'dart', pattern: 'chase', n: 4, ox: 0, oy: 13, spread: 7 },
  // The void
  { d: 5460, kind: 'dart', pattern: 'headon', n: 5, ox: 0, oy: 14, spread: 5 },
  { d: 5556, kind: 'pylon', pattern: 'fixed', ox: -8, oy: 17 },
  { d: 5636, kind: 'pylon', pattern: 'fixed', ox: 8, oy: 13 },
  { d: 5780, kind: 'spinner', pattern: 'fixed', n: 4, ox: 0, oy: 12, spread: 8 },
  { d: 5820, kind: 'spinner', pattern: 'fixed', n: 3, ox: 0, oy: 20, spread: 9 },
  { d: 5840, kind: 'spinner', pattern: 'fixed', n: 3, ox: 0, oy: 5, spread: 9 },
  { d: 5880, kind: 'kite', pattern: 'chase', n: 2, ox: 0, oy: 12, spread: 12 },
  { d: 6040, kind: 'dart', pattern: 'dive', n: 6, ox: 0, oy: 14, spread: 4 },
  { d: 6100, kind: 'dart', pattern: 'cross', n: 6, oy: 18, dir: 1 },
  { d: 6160, kind: 'dart', pattern: 'cross', n: 6, oy: 7, dir: -1 },
  { d: 6206, kind: 'pylon', pattern: 'fixed', ox: 0, oy: 15 },
  { d: 6280, kind: 'kite', pattern: 'chase', n: 3, ox: 0, oy: 12, spread: 9 },
  { d: 6380, kind: 'dart', pattern: 'headon', n: 7, ox: 0, oy: 13, spread: 4 },
  { d: 5700, kind: 'strip', pattern: 'snake', n: 8, ox: 0, oy: 16 },
  { d: 6000, kind: 'seeker', pattern: 'home', n: 3, ox: 0, oy: 13, spread: 10 },
  { d: 6500, kind: 'carrier', pattern: 'carry', ox: 0, oy: 16 },
];

export const CUES: Cue[] = [
  { d: 60, id: 'launch' },
  { d: 400, id: 'arches' },
  { d: 700, id: 'whale' },
  { d: 830, id: 'behind' },
  { d: 1250, id: 'kite' },
  { d: 1395, id: 'collector' },
  { d: 1960, id: 'backface' },
  { d: 2140, id: 'pylons' },
  { d: 2730, id: 'gate' },
  { d: 2985, id: 'blocks' },
  { d: 3460, id: 'spinners' },
  { d: 3930, id: 'pipeline' },
  { d: 4100, id: 'strips' },
  { d: 4230, id: 'pistons' },
  { d: 4650, id: 'raster' },
  { d: 4900, id: 'carrier' },
  { d: 5090, id: 'crushers' },
  { d: 5410, id: 'void' },
  { d: 5660, id: 'pieces' },
  { d: 6090, id: 'deep' },
  { d: 6700, id: 'ahead' },
];
