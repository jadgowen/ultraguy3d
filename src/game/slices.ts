// EDGE's reach (Mission 2): cuts he makes from rooftops away, all down the way through the city. A line lights up
// where one will land; a moment later there's a blade of light standing on it. Two kinds:
//  - a wall: across the road, taller than you can jump, there and gone. Cross between them.
//  - a runner: a blade that comes down the road at you, held low (jump it) or high (slide under it).
// They cut CULL's machines as gladly as you. And loose slabs: pieces of the city he's already cut through. They
// take your weight for a moment, then go (and are back, a while later: the world's still trying).
// Pure logic: the sim steps them (Sim.updateSlices, Sim.updateLoose), src/render/slices.ts draws them.
import type { Box, Vec3 } from './collision';

export const SLICE = {
  warn: 0.95,
  /** A wall stands this long. */
  cut: 0.24,
  high: 4.5,
  /** Half its thickness, as it catches you. */
  half: 0.3,
  damage: 4,
  /** A runner: how fast, and the bands it cuts (up from the road): low and high. */
  runSpeed: 13,
  low: [0, 0.7] as const,
  over: [1.05, 2.5] as const,
  /** Nothing's cut further off than this: he's watching you, not the road. */
  range: 44,
  /** What it does to a machine. */
  machine: 6,
};

export const LOOSE = {
  /** It holds this long once you're on it; gone this long. */
  hold: 0.8,
  back: 5,
};

export interface SliceSpec {
  kind: 'wall' | 'low' | 'high';
  /** Its ends, on the road. */
  a: Vec3;
  b: Vec3;
  /** Seconds from one to the next, and where in that it starts. */
  every: number;
  phase: number;
  /** A runner's way: from the line to here from it. */
  run?: { x: number; z: number };
  /** The section it's on (gone with it). */
  group: string;
}

export type SliceNow = { state: 'off' } | { state: 'warn'; k: number } | { state: 'cut'; k: number; dx: number; dz: number };

const runLength = (s: SliceSpec) => (s.run ? Math.hypot(s.run.x, s.run.z) : 0);
/** How long it's cutting for. */
export const cutTime = (s: SliceSpec): number => (s.run ? runLength(s) / SLICE.runSpeed : SLICE.cut);

/** What a slice is doing at this moment. `k`: how far through that it is. */
export function sliceAt(s: SliceSpec, time: number): SliceNow {
  const t = (((time + s.phase) % s.every) + s.every) % s.every;
  if (t < SLICE.warn) return { state: 'warn', k: t / SLICE.warn };
  const c = cutTime(s), k = (t - SLICE.warn) / c;
  if (k >= 1) return { state: 'off' };
  return { state: 'cut', k, dx: (s.run?.x ?? 0) * k, dz: (s.run?.z ?? 0) * k };
}

/** The band of heights it cuts, up from its line. */
export const sliceBand = (kind: SliceSpec['kind']): readonly [number, number] => (kind === 'wall' ? [-0.5, SLICE.high] : kind === 'low' ? SLICE.low : SLICE.over);

/** Does it catch this box, now? */
export function sliceCatches(s: SliceSpec, now: SliceNow, box: Box): boolean {
  if (now.state !== 'cut') return false;
  const [lo, hi] = sliceBand(s.kind);
  if (box.max.y < s.a.y + lo || box.min.y > s.a.y + hi) return false;
  const x0 = Math.min(s.a.x, s.b.x) + now.dx, x1 = Math.max(s.a.x, s.b.x) + now.dx;
  const z0 = Math.min(s.a.z, s.b.z) + now.dz, z1 = Math.max(s.a.z, s.b.z) + now.dz;
  const h = SLICE.half - 0.15; // (a little kind to your edges)
  return box.max.x > x0 - h && box.min.x < x1 + h && box.max.z > z0 - h && box.min.z < z1 + h;
}
