// Mission 4: LINE OF SIGHT. RAY's tower is a lighthouse: the tallest thing downtown, its foot under the clouds, and
// the light at the top of it is RAY, looking. Its light is its sight (src/game/watch.ts): stand in it with nothing
// between you and the lens and the gauge fills; full, and it fires, and everything asleep nearby wakes. So you go up
// it in the dark, the inside mostly, from shadow to shadow. The way, bottom to top:
//   the causeway   out of the clouds to its door: three lights swinging across it, statues to stand behind
//   the well       the tower's hollow foot: a lamp turning on the column in the middle, pillars; up the stairs to a
//                  ring gallery with two beams going round it, and gaps
//   the archive    stacks, watchers on their rounds (a cut in the back does it), ceiling lamps and the fuse for them
//   the reading room  THE INDEX: a book with a grudge
//   the lens room  its own light, loose, burning: turn the mirrors till it's in its cell
//   the outside    round the tower on ledges, over the clouds, searchlights on you, two cradles to ride
//   the shaft      up the hollow middle, and the great eye at the top opens every few seconds: be in a box when it does
//   the lantern room  RAY
// The tower's a square, 32 m inside, its middle at the origin. x: east, z: south, one box at a time.
import type { Box, Vec3 } from '../game/collision';
import type { EnemyKind, EnemySpawn } from '../game/enemies';
import { GROWN } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level, PickupSpawn, Placed, Theme, Trigger } from '../game/level';
import { COVER } from '../game/sim';
import { SEAL } from '../game/turn';
import type { LampSpec, MirrorSpec, MoverSpec, WatchSpec } from '../game/watch';

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
/** Half the inside of the tower; its walls' thickness; the way in from the clouds. */
export const HALF = 16;
const WALL = 1.5, OUT = HALF + WALL;
export const CAUSEWAY = { half: 7, z0: OUT, z1: 88 };
/** The floors' heights. */
export const LEVELS = { gallery: 8, archive: 16, lens: 24, outside: 24, shaft: 40, lantern: 80 };

const blocks: Block[] = [];
const enemies: EnemySpawn[] = [];
const pickups: PickupSpawn[] = [];
const checkpoints: Checkpoint[] = [];
const triggers: Trigger[] = [];
const notes: Placed[] = [];
const lamps: LampSpec[] = [];
const watchers: { path: Vec3[] }[] = [];
const movers: MoverSpec[] = [];

type R2 = [number, number];
const span = (x: R2, y: R2, z: R2): Box => ({ min: v(Math.min(...x), Math.min(...y), Math.min(...z)), max: v(Math.max(...x), Math.max(...y), Math.max(...z)) });
const box = (kind: BlockKind, x: R2, y: R2, z: R2, more: Partial<Block> = {}) => void blocks.push({ kind, ...span(x, y, z), ...more });
const floor = (x: R2, z: R2, y: number, look: Block['look'] = 'marble', thick = 0.5) => box('floor', x, [y - thick, y], z, { look });
const cover = (x: number, z: number, y: number, w = 0.75, h = 3, look: Block['look'] = 'marble', d = w) => box('block', [x - w, x + w], [y, y + h], [z - d, z + d], { look });
const STAND: Partial<Record<EnemyKind, number>> = { drone: 2.6, hopper: 0.55, rammer: 0.55 * GROWN, mine: 1.4, sentry: 0.7, splitter: 0.8, warden: 0.8 };
/** Asleep till you're caught near it. */
const sleeper = (kind: EnemyKind, x: number, y: number, z: number) => void enemies.push({ kind, pos: v(x, y + (STAND[kind] ?? 1), z), alarm: true });
const health = (x: number, y: number, z: number, big = false) => void pickups.push({ pos: v(x, y + 0.75, z), big });
const checkpoint = (x: R2, y: number, z: R2, yaw: number, at?: Vec3) => void checkpoints.push({ area: span(x, [y - 1, y + 3], z), spawn: at ?? v((x[0] + x[1]) / 2, y, (z[0] + z[1]) / 2), yaw });
const say = (id: string, x: R2, y: R2, z: R2) => void triggers.push({ id, areas: [span(x, y, z)] });
const N = 0, E = -Math.PI / 2, S = Math.PI, W = Math.PI / 2;
/** Steps along a wall: from (x or z) `a` at y0, to `b` at y1. Solid under. */
function stairs(along: 'x' | 'z', a: number, b: number, across: R2, y0: number, y1: number, under = y0): void {
  const n = Math.ceil((y1 - y0) / 0.4), run = (b - a) / n;
  for (let i = 0; i < n; i++) {
    const s: R2 = [a + i * run, a + (i + 1) * run], y: R2 = [Math.max(under, y0 + ((i + 1) * (y1 - y0)) / n - 1.2), y0 + ((i + 1) * (y1 - y0)) / n];
    if (along === 'x') box('floor', s, y, across, { look: 'marble' });
    else box('floor', across, y, s, { look: 'marble' });
  }
}
/** A side of the tower's wall, bottom to top, with a doorway in it: `gap` along it, up to `h` over y0. */
function side(which: 'n' | 's' | 'e' | 'w', y0: number, y1: number, gap?: { at: R2; h: number; y?: number }): void {
  const put = (s: R2, y: R2) => {
    const t: R2 = which === 'n' || which === 'w' ? [-OUT, -HALF] : [HALF, OUT];
    if (which === 'n' || which === 's') box('wall', s, y, t, { look: 'concrete' });
    else box('wall', t, y, s, { look: 'concrete' });
  };
  const w = which === 'n' || which === 's' ? OUT : HALF;
  if (!gap) return put([-w, w], [y0, y1]);
  const b = gap.y ?? y0;
  put([-w, gap.at[0]], [y0, y1]);
  put([gap.at[1], w], [y0, y1]);
  put(gap.at, [b + gap.h, y1]);
  if (b > y0) put(gap.at, [y0, b]);
}

// --- The causeway: out of the clouds, to its door ---
const C = CAUSEWAY;
floor([-C.half, C.half], [C.z0, C.z1], 0, 'paving', 1.6);
for (const s of [-1, 1]) box('wall', [s * C.half, s * (C.half + 0.7)], [-1.6, 1.1], [C.z0, C.z1], { look: 'concrete' });
box('wall', [-C.half - 0.7, C.half + 0.7], [-1.6, 5], [C.z1, C.z1 + 1], { look: 'concrete' });
// (Statues, and what's left of a colonnade: something to stand behind, a few strides apart)
for (const [x, z] of [[-3.4, 70], [2.6, 66], [-1.6, 59.5], [4.4, 57], [-4.6, 52], [1.4, 48.5], [-2.4, 42], [4.2, 39], [-0.4, 33], [-5, 29.5], [4.6, 27.5], [0.6, 23]]) cover(x, z, 0, 0.8, 3.2);
for (const [x, z] of [[4.8, 73], [-5.2, 63.5], [5, 45], [-5.4, 36]]) box('block', [x - 1.2, x + 1.2], [0, 1.15], [z - 0.6, z + 0.6], { look: 'marble' });
lamps.push(
  { at: v(9.5, 8.5, 62), yaw: W, arc: 1.5, turn: 0.55, reach: 9.5, ground: 0.8, half: 0.28, on: 'mast' },
  { at: v(-9.5, 8.5, 45.5), yaw: E, arc: 1.7, turn: 0.6, reach: 9.5, ground: 0.8, half: 0.28, phase: 1, on: 'mast' },
  { at: v(0, 13, OUT + 1), yaw: S, arc: 1.0, turn: 0.42, reach: 13, ground: 0.8, half: 0.28, on: 'mast' },
);
sleeper('hopper', -4, 0, 48); sleeper('hopper', 5, 0, 52); sleeper('drone', 0, 0, 38); sleeper('hopper', -5.5, 0, 25); sleeper('hopper', 5.6, 0, 31);
health(5.6, 0, 42.5);
say('light', [-7, 7], [-1, 5], [69, 73]);
say('second', [-7, 7], [-1, 5], [50, 54]);
say('door', [-7, 7], [-1, 5], [20, 26]);
checkpoint([-7, 7], 0, [44, 48], N, v(5, 0, 47.2));

// --- The well: the tower's hollow foot ---
const G = LEVELS.gallery, A = LEVELS.archive;
floor([-OUT, OUT], [-OUT, OUT], 0, 'marble', 1.6);
side('s', 0, A, { at: [-2.4, 2.4], h: 4.6 });
side('n', 0, A);
side('e', 0, A);
side('w', 0, A);
// The column up the middle: its lamps turn on it
box('block', [-1.3, 1.3], [0, A - 0.5], [-1.3, 1.3], { look: 'concrete' });
for (const [x, z] of [[-4.6, 9.8], [5, 10.2], [9.6, 4.6], [-10.2, 4.4], [-7.4, -2.6], [8.2, -3.4], [-3.4, -8.6], [4.4, -8.2], [10.8, -9.4], [-11.4, -9.8]]) cover(x, z, 0, 0.8, 5);
lamps.push({ at: v(0, 5, 0), arm: 1.7, yaw: N, turn: 0.62, reach: 11.5, ground: 0.6, half: 0.28, on: 'column' });
sleeper('hopper', -13, 0, 12); sleeper('hopper', 13, 0, 12.5); sleeper('drone', -13, 0, -6); sleeper('rammer', -13, 0, -13);
watchers.push({ path: [v(-9, 0, -12), v(8, 0, -12)] });
health(-14, 0, 14);
checkpoint([-4, 4], 0, [11.6, 15.6], N, v(0, 0, 14.4));
say('well', [-4, 4], [-1, 4], [8, 13]);
// Up the north wall, to the gallery
stairs('x', 14, 1, [-HALF, -13.4], 0, G);
// The gallery: a ring, broken. West, south, and up the east side to the archive
floor([-HALF, 1], [-HALF, -10.4], G);
floor([-HALF, -10.4], [-10.4, -1.6], G);
floor([-HALF, -10.4], [2, HALF], G);
floor([-10.4, -2.2], [10.4, HALF], G);
floor([1.4, HALF], [10.4, HALF], G);
for (const [x, z] of [[-4.5, -11], [-11.1, -7.4], [-11.1, -2.6], [-11.1, 4.4], [-11.1, 11.1], [-4.2, 11.1], [3.6, 11.1], [9, 11.1]]) cover(x, z, G, 0.65, 2.9);
lamps.push(
  { at: v(0, G + 4.6, 0), arm: 1.7, yaw: N, turn: -0.5, reach: 13, ground: G + 0.7, half: 0.24, on: 'column' },
  { at: v(0, G + 4.6, 0), arm: 1.7, yaw: S, turn: -0.5, reach: 13, ground: G + 0.7, half: 0.24, on: 'column' },
);
sleeper('drone', -13, G, 0); sleeper('drone', 0, G, 13); sleeper('hopper', 13, G, 12);
watchers.push({ path: [v(4, G, 13.6), v(13.4, G, 13.6)] });
health(-14.4, G, 14.4);
checkpoint([-3, 1], G, [-15.6, -10.6], W, v(-1.6, G, -14.2));
say('gallery', [-9, -4], [G - 1, G + 4], [-16, -10]);
stairs('z', 9.8, -2.6, [13.4, HALF], G, A, G - 0.5);

// --- The archive ---
floor([-HALF, 13.4], [-HALF, HALF], A);
floor([13.4, HALF], [-HALF, -2.6], A);
floor([13.4, HALF], [9.8, HALF], A);
side('n', A, 32);
side('s', A, 32);
side('w', A, 32);
side('e', A, 32, { at: [-11, -7.4], h: 3.4, y: LEVELS.lens });
box('wall', [13, 13.4], [A, A + 1.1], [-1.4, 10.2], { look: 'wood' });
box('wall', [13.4, HALF], [A, A + 1.1], [9.8, 10.2], { look: 'wood' });
// East of the partition, then west of it
box('wall', [3.6, 4.4], [A, A + 7.5], [-HALF, 3], { look: 'wood' });
const stack = (x: R2, z: R2) => box('block', x, [A, A + 2.7], z, { look: 'wood' });
stack([7, 8.2], [-13, -6]); stack([10.6, 11.8], [-13.4, -8]); stack([6.6, 11.8], [-2.6, -1.4]); stack([6.4, 11.4], [5.8, 7]);
stack([-10, 1], [9, 10.2]); stack([-13, -3.4], [4, 5.2]); stack([-8.4, 3.6], [-1, 0.2]); stack([-13, -2.6], [-5.8, -4.6]); stack([-9.4, 1.4], [-10.6, -9.4]);
lamps.push(
  { at: v(9.4, 22.8, 2.2), yaw: S, arc: 3.6, turn: 0.9, reach: 5, ground: A + 0.6, half: 0.45, fuse: 0, on: 'ceiling' },
  { at: v(-5.5, 22.8, 2.3), yaw: W, turn: 0.5, reach: 5.6, ground: A + 0.6, half: 0.42, fuse: 0, on: 'ceiling' },
  { at: v(-8, 22.8, -7.6), yaw: N, turn: -0.55, reach: 5.6, ground: A + 0.6, half: 0.42, fuse: 0, on: 'ceiling' },
);
export const FUSE = v(15.75, A + 1.7, 12.6);
watchers.push(
  { path: [v(5.7, A, -13), v(5.7, A, 0.6)] },
  { path: [v(11.4, A, 12.6), v(-2, A, 12.6)] },
  { path: [v(-1.2, A, 7), v(-14, A, 7)] },
  { path: [v(-14, A, -2.6), v(1, A, -2.6)] },
);
sleeper('hopper', 9.4, A, -10); sleeper('drone', 9, A, 3.5); sleeper('hopper', -13.6, A, 13); sleeper('splitter', -4, A, 2); sleeper('hopper', 1.6, A, -7.6); sleeper('sentry', -6, A, -13.5);
health(14.4, A, 14.4); health(-3, A + 2.7, 9.6, true); health(2.4, A, -14.6);
checkpoint([12, 16], A, [-7, -3.4], N, v(14.6, A, -4.4));
say('archive', [8.4, 16], [A - 1, A + 4], [-9, -3.4]);
say('fuse', [4.4, 16], [A - 1, A + 4], [7.2, 11.5]);
notes.push({ id: 'rays', pos: v(9.4, A + 1, -14.6), yaw: S });
checkpoint([-16, -12.6], A, [-15.6, -11], S, v(-14.6, A, -13.4));
stairs('z', -10.4, 2, [-HALF, -13.4], A, LEVELS.lens, A);

// --- The reading room (south), and the lens room (north) ---
const L = LEVELS.lens;
floor([-13.4, HALF], [-HALF, HALF], L);
floor([-HALF, -13.4], [2, HALF], L);
floor([-HALF, -13.4], [-HALF, -10.4], L);
box('wall', [-13.4, -13], [L, L + 7.4], [-HALF, 0.6], { look: 'concrete' });
box('wall', [-13.4, 10.8], [L, L + 7.4], [0, 0.6], { look: 'concrete' });
box('wall', [13.8, HALF], [L, L + 7.4], [0, 0.6], { look: 'concrete' });
box('wall', [10.8, 13.8], [L + 3.2, L + 7.4], [0, 0.6], { look: 'concrete' });
floor([-OUT, OUT], [-OUT, OUT], 32.6, 'concrete', 0.6);
export const READING = v(0.5, L, 8.6);
checkpoint([-16, -11], L, [2, 6], E, v(-14.4, L, 4));
say('reading', [-13, -8], [L - 1, L + 4], [1, 16]);
health(-14.6, L, 14.6); health(14.6, L, 14.6);
checkpoint([10, 16], L, [-3, 3], N, v(14.6, L, -2));
say('mirrors', [9, 16], [L - 1, L + 4], [-4.5, -0.4]);
export const BEAM_Y = L + 1.25;
const mirror = (x: number, z: number, turn: 0 | 1): MirrorSpec => ({ at: v(x, BEAM_Y, z), turn });
// (The second's already right: turn the other three)
const MIRRORS = [mirror(10, -4, 1), mirror(10, -13, 1), mirror(-5, -13, 1), mirror(-5, -7.6, 0)];
export const CELL = v(4.4, BEAM_Y, -7.6);
box('block', [CELL.x + 0.6, CELL.x + 1.8], [L, L + 2.6], [CELL.z - 1, CELL.z + 1], { look: 'concrete' });
box('block', [-1.4, 7.6], [L, L + 3], [-10.9, -10], { look: 'wood' });
cover(-9.4, -10.4, L, 0.8, 3); cover(1, -5.6, L, 0.7, 3); cover(13, -7, L, 0.7, 3);
lamps.push({ at: v(-3.4, L + 7, -5.6), yaw: N, turn: 0.55, reach: 6, ground: L + 0.6, half: 0.38, on: 'ceiling' });
watchers.push({ path: [v(-2.8, L, -14.8), v(-2.8, L, -11.6), v(-2.8, L, -5.4)] });
sleeper('hopper', -10, L, -3); sleeper('drone', 2, L, -13);
/** The way out: a shutter, till the beam's in its cell. */
export const GATE = 'raygate';
box('block', [HALF, OUT], [L, L + 3.4], [-11, -7.4], { look: 'plate', group: GATE });

// --- Outside: round it on ledges, over the clouds ---
const ledge = (x: R2, z: R2, y: number) => box('platform', x, [y - 0.6, y], z, { look: 'concrete' });
const FAR = OUT + 3.4;
ledge([OUT, FAR], [-12, -6], L);
ledge([OUT, FAR], [-20.9, -15.2], 25.4);
ledge([8.6, 14.4], [-FAR, -OUT], 27);
ledge([-12.6, -7.6], [-FAR, -OUT], 28.6);
ledge([-FAR, -16.4], [-FAR, -OUT], 30.4);
ledge([-FAR, -OUT], [-OUT, -13], 30.4);
ledge([-FAR, -OUT], [-9.6, -4.5], 32.2);
ledge([-FAR, -OUT], [0, 6.4], LEVELS.shaft);
// (Fins of the tower's, on their outer edges, with their backs to the searchlights)
const fin = (x: number, z: number, y: number, w = 0.35, d = 0.9) => box('block', [x - w, x + w], [y, y + 2.7], [z - d, z + d], { look: 'concrete' });
fin(FAR - 0.5, -10.6, L); fin(FAR - 0.5, -17.4, 25.4); fin(12.6, -FAR + 0.5, 27, 0.9, 0.35); fin(-10.8, -FAR + 0.5, 28.6, 0.9, 0.35); fin(-FAR + 0.5, -15, 30.4); fin(-FAR + 0.5, -7.2, 32.2); fin(-FAR + 0.5, 5, LEVELS.shaft);
// The cradles: one along the north face, a lift up the west. A screen on their outer sides
movers.push(
  { boxes: [span([2.6, 6.2], [27, 27.4], [-FAR, -OUT - 0.2]), span([2.8, 6], [27.4, 29.6], [-FAR, -FAR + 0.3])], by: v(-7.6, 0.8, 0), time: 3.4, wait: 1.6 },
  { boxes: [span([-FAR, -OUT - 0.2], [31.8, 32.2], [-4.2, -0.8]), span([-FAR, -FAR + 0.3], [32.2, 34.4], [-4, -1])], by: v(0, 7.6, 0), time: 3.6, wait: 1.8 },
);
lamps.push(
  { at: v(33, 31, -13), yaw: W, arc: 0.9, turn: 0.28, reach: 14, ground: 25.6, half: 0.20, on: 'blimp' },
  { at: v(3, 34, -36), yaw: S, arc: 1.3, turn: 0.32, reach: 17, ground: 28.6, half: 0.18, on: 'blimp' },
  { at: v(-34, 39, -9), yaw: E, arc: 0.9, turn: 0.28, reach: 15, ground: 32.6, half: 0.20, phase: 2, on: 'blimp' },
);
sleeper('drone', 21, 27, -10); sleeper('drone', 0, 30, -21); sleeper('drone', -21, 33, -11);
health(19, 25.4, -19.6); health(-19, 30.4, -19.6);
checkpoint([OUT - 1, FAR], L, [-12, -6], N, v(OUT + 1.4, L, -8.4));
say('outside', [OUT, FAR], [L - 1, L + 3], [-12, -6]);
checkpoint([-FAR, -16.4], 30.4, [-FAR, -13], S, v(-19, 30.4, -18.8));

// --- The shaft: up the hollow middle, under its eye ---
const D = LEVELS.shaft, T = LEVELS.lantern;
floor([-HALF, HALF], [-HALF, HALF], D, 'marble', 7.4);
side('w', 32, T - 0.6, { at: [1, 4.4], h: 3.4, y: D });
side('e', 32, T - 0.6);
side('n', 32, T - 0.6);
side('s', 32, T - 0.6);
/** The steps up it: so far round its walls from the door (clockwise from above, northward first), a rise at a time. */
export const CLIMB = { n: 18, every: 5.75, rise: 2.03, from: 4.4, mid: 13.8, booth: 3.1 };
/** A place on the way round: where, and which way you're going. */
export function round(s: number): { x: number; z: number; dir: Vec3 } {
  const m = CLIMB.mid;
  let k = (s + m + 2.7) % (8 * m); // (from the south-west corner; the door's a little north of the middle of the west side)
  const legs: [number, number, number, number][] = [[-m, m, 0, -1], [-m, -m, 1, 0], [m, -m, 0, 1], [m, m, -1, 0]];
  for (const [x, z, dx, dz] of legs) {
    if (k <= 2 * m) return { x: x + dx * k, z: z + dz * k, dir: v(dx, 0, dz) };
    k -= 2 * m;
  }
  return { x: -m, z: m, dir: v(0, 0, -1) };
}
/** Each step: its middle, its top, its way on; whether it's got a box to stand in. */
export const STEPS = Array.from({ length: CLIMB.n }, (_, i) => {
  const s = CLIMB.from + i * CLIMB.every, q = round(s);
  return { i, s, x: q.x, z: q.z, y: D + CLIMB.rise * (i + 1), dir: q.dir, booth: i % 2 === 1 || i === CLIMB.n - 1 };
});
// (On the floor, before you start)
box('block', [-11.6, -11.2], [D, D + 3], [0.4, 5], { look: 'wood' });
box('block', [-HALF, -11.2], [D + 3, D + 3.3], [0.4, 5], { look: 'wood' });
const landings: [R2, R2][] = [];
for (const k of STEPS) {
  const cx = Math.abs(k.dir.x) > 0.5, corner = Math.abs(k.x) > 11.5 && Math.abs(k.z) > 11.5, l = corner ? 2.2 : 1.9;
  // Out from its wall: which wall
  const wx = Math.abs(k.x) > 13 ? Math.sign(k.x) : 0, wz = wx ? 0 : Math.sign(k.z), wide = 4.2;
  const x: R2 = cx ? [k.x - l, k.x + l] : [wx * HALF, wx * (HALF - wide)], z: R2 = cx ? [wz * HALF, wz * (HALF - wide)] : [k.z - l, k.z + l];
  const X: R2 = [Math.max(-HALF, Math.min(...x)), Math.min(HALF, Math.max(...x))], Z: R2 = [Math.max(-HALF, Math.min(...z)), Math.min(HALF, Math.max(...z))];
  box('platform', X, [k.y - 0.45, k.y], Z, { look: 'marble' });
  landings.push([X, Z]);
  if (!k.booth) continue;
  // A box: a roof and a front, over its back half
  // (Just round a corner you come at it from the side: its box is further along, out of your way)
  const turned = corner && k.i > 0 && STEPS[k.i - 1].dir.x !== k.dir.x;
  const b0 = turned ? -0.6 : -l, b1 = turned ? 1.4 : -l + CLIMB.booth * 0.8, roof = 2.6;
  const along = (a: number, b: number): R2 => (cx ? [k.x + k.dir.x * a, k.x + k.dir.x * b] : [k.z + k.dir.z * a, k.z + k.dir.z * b]);
  // (The last's level with the eye: its front goes on a bit further)
  const s = along(b0, b1), front = along(b0, b1 + (k.i === CLIMB.n - 1 ? 1 : 0));
  if (cx) {
    box('block', s, [k.y + roof, k.y + roof + 0.25], [wz * HALF, wz * (HALF - wide)], { look: 'wood' });
    box('block', front, [k.y, k.y + roof], [wz * (HALF - wide), wz * (HALF - wide + 0.25)], { look: 'wood' });
  } else {
    box('block', [wx * HALF, wx * (HALF - wide)], [k.y + roof, k.y + roof + 0.25], s, { look: 'wood' });
    box('block', [wx * (HALF - wide), wx * (HALF - wide + 0.25)], [k.y, k.y + roof], front, { look: 'wood' });
  }
}
/** Stairs along x or z, from `a` to `b`, `across` wide: they start at y0 and leave you a stair below y1. */
function flight(ax: 'x' | 'z', a: number, b: number, across: R2, y0: number, y1: number): void {
  const n = Math.ceil((y1 - y0) / 0.42) - 1, at = (i: number) => a + ((b - a) * i) / n;
  for (let i = 0; i < n; i++) {
    const y = y0 + ((y1 - y0) * (i + 1)) / (n + 1), along: R2 = [Math.min(at(i), at(i + 1)), Math.max(at(i), at(i + 1))];
    box('platform', ax === 'x' ? along : across, [y - 0.5, y], ax === 'x' ? across : along, { look: 'marble' });
  }
}
// (Every one of them two metres long at least: where there isn't the gap for it, it starts on the landing below)
STEPS.forEach((k, i) => {
  if (!i) return flight('z', -3, landings[0][1][1], landings[0][0], D, k.y); // (up from the floor)
  const [fx, fz] = landings[i - 1], [tx, tz] = landings[i], y = STEPS[i - 1].y, long = 2.1;
  if (i === 16) {
    // The last corner's landings are one over the other: out round the corner, and on to it from behind
    flight('x', fx[0], -14.4, [tz[1], HALF], y, k.y - 0.4);
    box('platform', [-HALF, -14.4], [k.y - 0.9, k.y - 0.4], [tz[1], HALF], { look: 'marble' });
  } else if (tx[0] >= fx[1]) flight('x', tx[0] - long, tx[0], i === 2 ? [fz[0], -13.2] : tz, y, k.y); // (2: past the front of its box)
  else if (tx[1] <= fx[0]) flight('x', tx[1] + long, tx[1], tz, y, k.y);
  else if (tz[0] >= fz[1]) flight('z', tz[0] - long, tz[0], i === 11 ? [13.05, tx[1]] : tx, y, k.y);
  else flight('z', tz[1] + long, tz[1], tx, y, k.y);
});
sleeper('drone', -8, 46, -8); sleeper('drone', 8, 54, -8); sleeper('drone', 8, 62, 8); sleeper('drone', -8, 70, 8);
checkpoint([-16, -11], D, [-0.5, 5.4], N, v(-13.8, D, 2.4));
say('shaft', [-16, -9], [D - 1, D + 4], [-3, 6]);
for (const i of [5, 11]) {
  const k = STEPS[i];
  checkpoint([k.x - 2.4, k.x + 2.4], k.y, [k.z - 2.4, k.z + 2.4], Math.atan2(-k.dir.x, -k.dir.z), v(k.x + k.dir.x * (i === 11 ? 0.4 : -0.7), k.y, k.z + k.dir.z * (i === 11 ? 0.4 : -0.7)));
  health(k.x - k.dir.x * 1.2, k.y, k.z - k.dir.z * 1.2);
}
say('halfway', [-16, 16], [D + 20, D + 24], [-16, 16]);
export const EYE = v(0, T - 3.6, 0);

// --- The lantern room: the top of the tower, open all round to the night ---
const last = STEPS[STEPS.length - 1];
/** The way up through its floor. */
export const HATCH: Box = span([-HALF, -11.4], [T - 0.6, T], [last.z - 7.2, last.z - 0.6]);
// (And one more, up into it)
export const TOP = v(-13.9, T - 1.8, last.z - 3.7);
box('platform', [-HALF, -11.8], [TOP.y - 0.45, TOP.y], [TOP.z - 1.3, TOP.z + 1.3], { look: 'marble' });
flight('z', TOP.z + 2.8, TOP.z + 1.3, [-HALF, -11.8], last.y, TOP.y);
flight('z', TOP.z - 1.3, HATCH.min.z, [-HALF, -11.8], TOP.y, T);
export const ROOM = { half: 19, cut: 11 };
{
  const h = HATCH, R = ROOM.half, K = ROOM.cut, Q = (R + K) / 2;
  const slab = (x: R2, z: R2) => box('floor', x, [T - 0.6, T], z, { look: 'marble' });
  slab([-K, R], [-K, K]); // (all of the middle but the west side, where the hatch is)
  slab([-R, h.min.x], [-K, K]);
  slab([h.min.x, h.max.x], [-K, h.min.z]);
  slab([h.min.x, h.max.x], [h.max.z, K]);
  slab([h.max.x, -K], [-K, K]);
  for (const s of [-1, 1]) {
    slab([-K, K], [s * K, s * R]);
    for (const e of [-1, 1]) slab([e * K, e * Q], [s * K, s * Q]);
  }
  // A rail round it
  const rail = (x: R2, z: R2) => box('wall', x, [T, T + 1.15], z, { look: 'concrete' });
  for (const s of [-1, 1]) {
    rail([-K, K], [s * R, s * (R - 0.4)]);
    rail([s * R, s * (R - 0.4)], [-K, K]);
    for (const e of [-1, 1]) {
      rail([e * K, e * (K + 0.4)], [s * Q, s * R]);
      rail([e * K, e * Q], [s * Q, s * (Q - 0.4)]);
      rail([e * Q, e * (Q - 0.4)], [s * K, s * Q]);
      rail([e * Q, e * R], [s * K, s * (K + 0.4)]);
    }
  }
  box('floor', [h.min.x, h.max.x], [T - 0.6, T], [h.min.z, h.max.z], { look: 'plate', group: SEAL });
}
/** Its columns (its shots break them). */
export const COLUMNS: R2[] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
  const a = ((i + 0.5) / 8) * Math.PI * 2;
  return [Math.round(Math.sin(a) * 115) / 10, Math.round(Math.cos(a) * 115) / 10];
});
COLUMNS.forEach(([x, z], i) => box('block', [x - 0.9, x + 0.9], [T, T + 5.4], [z - 0.9, z + 0.9], { look: 'marble', group: `${COVER}${i}` }));
checkpoint([last.x - 2.4, last.x + 2.4], last.y, [last.z - 2.4, last.z + 2.4], N, v(last.x, last.y, last.z + 0.4));
health(last.x, last.y, last.z + 1.2, true);

const arena: Vec3[] = [];
for (let x = -18; x <= 18; x++) for (let z = -18; z <= 18; z++) {
  if (Math.abs(x) > 14.5 && Math.abs(z) > 10.5) continue;
  if (Math.abs(z) > 14.5 && Math.abs(x) > 10.5) continue;
  if (x > HATCH.min.x - 1 && x < HATCH.max.x + 1 && z > HATCH.min.z - 1 && z < HATCH.max.z + 1) continue;
  arena.push(v(x, T, z));
}

export const WATCHED: WatchSpec = {
  lamps, watchers, fuses: [FUSE],
  eye: { at: EYE, shaft: span([-HALF, HALF], [D - 1, T - 1], [-HALF, HALF]) },
  beam: { from: v(-12.7, BEAM_Y, -4), dir: { x: 1, z: 0 }, mirrors: MIRRORS, cell: CELL, gate: GATE },
};

export const MISSION4_THEME: Theme = {
  skyTop: '#070a1e',
  skyHorizon: '#3a3f78', // night, above the clouds
  fog: '#20254e',
  fogNear: 50,
  fogFar: 240,
  floor: '#7a7f9a',
  wall: '#565b7c',
  platform: '#9a8a5a',
  block: '#6a6f8c',
  water: '#2aa8c0',
  sun: { colour: '#9fb4ff', intensity: 1.0, from: [-16, 30, 14] },
  ambient: { sky: '#8a98d8', ground: '#2a2440', intensity: 1.5 },
};

export const MISSION4: Level = {
  name: 'LINE OF SIGHT',
  theme: MISSION4_THEME,
  blocks,
  spawn: v(0, 0, 84),
  spawnYaw: N,
  killY: -14,
  fallFar: 9.5, // (off the ledges, or down the shaft: back to the last checkpoint)
  checkpoints,
  enemies,
  pickups,
  doors: [],
  water: [],
  goal: null,
  boss: { kind: 'ray', pos: v(0, T, 0), arena },
  triggers,
  notes,
  watch: WATCHED,
  movers,
};
