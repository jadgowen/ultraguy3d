// EX: a boss you've beaten, as CULL's drawn it since. It's the fight it was, quicker, and with patterns of its own on
// top: things drawn on the floor, that go off (a circle, a strip, a ring that runs out, arms that turn), and things
// drawn in the air (what drifts at you, what's you a moment ago, what only moves when you're not looking). Every one's
// drawn before it happens, and every one has a way out of it. Each boss has three of its own (SPLINE's are in what it
// says on the rails: src/game/spline.ts; SKYBOX's in src/flight/skybox.ts): the first, the second soon after, and the
// last once it's hurt. Pure logic; src/game/sim/bosses.ts runs it, src/render/ex.ts draws it.
import type { Boss, BossMode } from './boss';
import type { Vec3 } from './collision';
import type { Rules } from './difficulty';

type Flat = { x: number; z: number };

/** What it draws. (`t` starts below nothing for what's still to come: not there till it's 0.) */
export type ExMark =
  /** Runs out (or in, `speed` under nothing) from `r` to `to`: jump it. */
  | { kind: 'ring'; at: Vec3; r: number; to: number; speed: number; warn: number; t: number; hit: boolean }
  /** A circle (hollow, from `r0`), and then all of it goes up. */
  | { kind: 'mark'; at: Vec3; r: number; r0: number; warn: number; t: number; hit: boolean }
  /** A strip, and then it's cut. */
  | { kind: 'lane'; at: Vec3; dir: Flat; half: number; long: number; warn: number; t: number; hit: boolean }
  /** Low arms off a middle, turning: jump them. */
  | { kind: 'spokes'; at: Vec3; n: number; a: number; turn: number; r: number; warn: number; on: number; t: number; hit: boolean }
  /** Everywhere (as far as `r`) but on the pads. */
  | { kind: 'safe'; at: Vec3; r: number; pads: Flat[]; pad: number; warn: number; t: number; hit: boolean }
  /** Drifts after you till it's shot, or its time's up. */
  | { kind: 'seeker'; pos: Vec3; vel: Vec3; hp: number; life: number; t: number; hit: boolean; key: object }
  /** You, `lag` ago. */
  | { kind: 'ghost'; trail: { x: number; y: number; z: number; yaw: number }[]; lag: number; pos: Vec3; yaw: number; on: number; t: number; hit: boolean }
  /** Comes at you while you're not looking at it. */
  | { kind: 'stare'; pos: Vec3; on: number; t: number; seen: boolean; hit: boolean };

export interface ExState {
  boss: Boss;
  marks: ExMark[];
  /** Fighting this long; till the next pattern. */
  t: number;
  wait: number;
  bag: number[];
  /** The last one drawn, and how many. */
  name: string;
  drawn: number;
  /** The floor you were last on, and how long since. */
  floorY: number;
  off: number;
}

export interface ExCtx {
  feet: Vec3;
  chest: Vec3;
  vel: Vec3;
  yaw: number;
  grounded: boolean;
  eye: Vec3;
  /** Which way you're looking. */
  look: Vec3;
  /** Nothing can touch you (just hit, going down, dashing through things). */
  safe: boolean;
  rng: () => number;
  /** The floor there, near the height you're at (null: none, or something's stood on it). */
  floor: (x: number, z: number, y: number) => number | null;
  /** Not on the floor for good: falling, on a rail, on tiles that come and go. Only what's in the air, then. */
  aloft: boolean;
}

export interface ExOut {
  /** A pattern's begun: what it's called, and what to do about it. */
  call: { name: string; how: string } | null;
  events: { what: 'drawn' | 'struck' | 'popped'; at: Vec3 }[];
  hurt: { damage: number; from: Vec3 | null } | null;
}

export const EX = {
  /** How much quicker it goes through everything it did before; and near the end. */
  tempo: 1.08, // (`late`: from when it's down to this)
  late: 1.16,
  lateFrom: 0.4,
  /** What a hit takes, what yours do to it, how quick its shots are: times this. */
  taken: 1.15,
  dealt: 0.8,
  shots: 1.12,
  /** Before its first; between them (at the start, and the end). */
  first: 3.5,
  gap: [5, 2.8] as const,
  /** The second and the third of its patterns: once it's down to this, or after this long. */
  second: { hp: 0.95, t: 12 },
  third: { hp: 0.6, t: 45 },
  damage: 4,
  strike: 0.28,
  ring: { band: 0.5, clear: 0.65 },
  spoke: { half: 0.4, clear: 0.6 },
  /** How high what goes up goes. */
  high: 3.4,
  seeker: { speed: 4.2, turn: 1.6, radius: 0.55, hp: 2, life: 9 },
  ghost: { lag: 1.5, on: 7, radius: 0.75 },
  stare: { speed: 5.4, on: 9, cone: 0.72, radius: 0.95, wait: 1.1 },
};

/** Taking a beating: it draws nothing then. */
const REELING = new Set<BossMode>(['dormant', 'intro', 'dying', 'dead', 'dazed', 'stuck', 'pinned', 'netted', 'pulled', 'caught', 'transform', 'fumble']);

export const createEx = (boss: Boss): ExState => ({ boss, marks: [], t: 0, wait: EX.first, bag: [], name: '', drawn: 0, floorY: boss.pos.y, off: 0 });

/** What a pattern has to draw with. */
interface Pen {
  /** You, on the floor; where you'll be in `s` seconds, going as you are; the boss, on your floor; the middle. */
  you: Vec3;
  soon(s: number): Vec3;
  it: Vec3;
  mid: Vec3;
  /** How far the floor goes, and how big everything is (SCALE's fight's in the walker). */
  reach: number;
  k: number;
  rng(): number;
  mark(at: Flat, r: number, delay: number, o?: { r0?: number; warn?: number }): void;
  lane(at: Flat, dir: Flat, delay: number, o?: { half?: number; long?: number; warn?: number }): void;
  ring(at: Flat, delay: number, o?: { speed?: number; from?: number; to?: number }): void;
  spokes(at: Flat, n: number, turn: number, on: number): void;
  safe(pads: Flat[], pad: number, delay: number, warn: number): void;
  seeker(from: Vec3): void;
  ghost(lag: number): void;
  stare(at: Flat): void;
  /** Somewhere on the floor, this far from you (at least, at most). */
  near(min: number, max: number): Flat;
}

export interface ExPattern { name: string; how: string; draw(p: Pen): void; /** It's in the air: it'll do anywhere. */ air?: boolean }

const from = (a: number, r: number, c: Flat): Flat => ({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r });
const way = (a: Flat, b: Flat): Flat => { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l }; };
const across = (d: Flat): Flat => ({ x: -d.z, z: d.x });
const TAU = Math.PI * 2;

/** Three strips that make a triangle round `c`, its corners `r` out. */
function triangle(p: Pen, c: Flat, r: number, turn: number, delay: number, warn: number): void {
  for (let i = 0; i < 3; i++) {
    const a = from(turn + (i / 3) * TAU, r, c), b = from(turn + ((i + 1) / 3) * TAU, r, c);
    p.lane({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, way(a, b), delay, { long: r * 0.87 + 0.5, half: 0.55, warn });
  }
}
/** Six-sided tiles: middles of the ones round `c`, out to `n` rings of them. */
function hexes(c: Flat, size: number, n: number): { at: Flat; q: number; r: number }[] {
  const out: { at: Flat; q: number; r: number }[] = [];
  for (let q = -n; q <= n; q++) for (let r = Math.max(-n, -q - n); r <= Math.min(n, -q + n); r++) out.push({ at: { x: c.x + size * 1.5 * q, z: c.z + size * Math.sqrt(3) * (r + q / 2) }, q, r });
  return out;
}

/** Each one's own three. (SPLINE's: how it writes on the rails.) */
export const EX_PATTERNS: Partial<Record<Boss['kind'], readonly ExPattern[]>> = {
  vertex: [
    { name: 'BOUNCING BALL', how: 'it comes down where you were: keep going', draw: (p) => { for (let i = 0; i < 6; i++) p.mark(i ? p.soon(0.42 * i) : p.you, 2.1, i * 0.42, { warn: 1.05 }); } },
    { name: 'DOUBLE BEAT', how: 'two rings, close together: jump, and jump again', draw: (p) => { for (const [i, d] of [0, 0.75, 1.9, 2.65].entries()) p.ring(p.mid, d, { speed: 9 + (i > 1 ? 1.5 : 0) }); } },
    { name: 'THREE POINTS', how: 'out of the triangle before it closes', draw: (p) => { const a = p.rng() * TAU; triangle(p, p.you, 5.2, a, 0.55, 1.15); p.mark(p.you, 4.4, 1.0, { warn: 1.35 }); triangle(p, p.soon(1), 7.5, a + 0.5, 2.6, 1.2); } },
  ],
  edge: [
    { name: 'GUILLOTINE', how: 'it comes across a strip at a time: through it, behind one that’s fallen', draw: (p) => { const d = way(p.it, p.you), x = across(d); for (let i = -3; i <= 3; i++) p.lane({ x: p.you.x + d.x * i * 2.6, z: p.you.z + d.z * i * 2.6 }, x, (i + 3) * 0.3, { half: 1.15, long: 13, warn: 1.1 }); } },
    { name: 'CROSS CUT', how: 'cut where you stand, twice: off the lines', draw: (p) => { const a = p.rng() * TAU; for (let n = 0; n < 3; n++) for (const q of [0, 1]) { const b = a + n * 0.8 + (q * Math.PI) / 2; p.lane(n ? p.soon(n * 0.9) : p.you, { x: Math.cos(b), z: Math.sin(b) }, n * 0.95, { half: 0.75, long: 15 }); } } },
    { name: 'CUT TO SIZE', how: 'it’s trimming the floor down: get to the middle of what’s left', draw: (p) => { const c = p.near(1.5, 4); for (let n = 0; n < 4; n++) { const r = 9.5 - n * 2.2; for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; p.lane(from(a, r, c), { x: -Math.sin(a), z: Math.cos(a) }, n * 0.45, { half: 1.1, long: r + 1.1, warn: 1.3 }); } } } },
  ],
  face: [
    { name: 'HONEYCOMB', how: 'one cell in three, then the next: step onto one that’s just gone', draw: (p) => { const cells = hexes(p.you, 2.1, 2); for (let n = 0; n < 3; n++) for (const c of cells) if ((((c.q - c.r + n) % 3) + 3) % 3 === 0) p.mark(c.at, 1.65, n * 0.95, { warn: 1.15 }); } },
    { name: 'FACETS', how: 'a wedge of the floor at a time, going round', draw: (p) => { const s = p.rng() * TAU, w = p.rng() < 0.5 ? 1 : -1; for (let i = 0; i < 6; i++) { const a = s + (w * i * TAU) / 6, d = { x: Math.cos(a), z: Math.sin(a) }; p.lane(from(a, 7.5, p.mid), d, i * 0.38, { half: 1.5, long: 6.5, warn: 1.1 }); } } },
    { name: 'ONE CELL LEFT', how: 'everything goes but the lit ones: get to one', draw: (p) => { p.safe([p.near(3, 6), p.near(4, 8)], 1.9, 0, 2.1); p.safe([p.near(2.5, 5.5)], 1.9, 2.4, 2.0); } },
  ],
  depth: [
    { name: 'NEAR, FAR', how: 'close to it goes first, then everywhere else', draw: (p) => { const near = p.rng() < 0.5; for (let n = 0; n < 3; n++) { const f = (n % 2 === 0) === near; p.mark(p.it, f ? 8.5 : 22, n * 1.55, { r0: f ? 0 : 8.5, warn: 1.5 }); } } },
    { name: 'RACK FOCUS', how: 'the blur comes in towards it: step over into where it’s been', draw: (p) => { for (let n = 0; n < 4; n++) p.mark(p.it, 16.5 - n * 3.3, n * 0.68, { r0: 13.2 - n * 3.3, warn: 1.35 }); } },
    { name: 'DROPPED STOCK', how: 'watch the shadows, not the shelf', draw: (p) => { for (let n = 0; n < 9; n++) p.mark(n % 3 === 0 ? p.soon(n * 0.22) : p.near(1.5, 8), n % 2 ? 1.5 : 2.3, n * 0.3, { warn: 1.2 }); } },
  ],
  ray: [
    { name: 'PRISM', how: 'its light, split six ways and turning: over them', draw: (p) => p.spokes(p.mid, 6, p.rng() < 0.5 ? 0.62 : -0.62, 6) },
    { name: 'INTERFERENCE', how: 'the bright lines, then the dark ones between', draw: (p) => { const d = way(p.it, p.you), x = across(d); for (let n = 0; n < 2; n++) for (let i = -2; i <= 2; i++) { const o = (i + n * 0.5) * 3.2; p.lane({ x: p.you.x + x.x * o, z: p.you.z + x.z * o }, d, n * 1.25, { half: 0.75, long: 13, warn: 1.25 }); } } },
    { name: 'SUNSPOTS', how: 'shoot them down before they get to you', air: true, draw: (p) => { for (let i = 0; i < 3; i++) { const a = from((i / 3) * TAU, 2.5, p.it); p.seeker({ x: a.x, y: p.it.y + 3.2, z: a.z }); } } },
  ],
  fog: [
    { name: 'BREATH IN', how: 'rings going in, not out: jump them as they close', draw: (p) => { for (let n = 0; n < 3; n++) p.ring(p.mid, n * 1.15, { from: 17, to: 1, speed: -8.5 }); } },
    { name: 'WHAT FOLLOWS LIGHTS', how: 'they drift after you: shoot them out', air: true, draw: (p) => { for (let i = 0; i < 4; i++) { const a = from((i / 4) * TAU + p.rng(), 9, p.you); p.seeker({ x: a.x, y: p.you.y + 2.2, z: a.z }); } } },
    { name: 'FOOTPRINTS', how: 'something’s stepping where you’ve stepped: don’t stop, don’t turn back', draw: (p) => { for (let i = 0; i < 9; i++) p.mark(i ? p.soon(i * 0.24) : p.you, 1.5, i * 0.34, { warn: 0.95 }); } },
  ],
  normal: [
    { name: 'BRISTLES', how: 'one square in two, then the others', draw: (p) => { for (let n = 0; n < 2; n++) for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) if ((x + z + n) % 2 === 0) p.mark({ x: p.you.x + x * 2.7, z: p.you.z + z * 2.7 }, 1.2, n * 1.3, { warn: 1.25 }); } },
    { name: 'BUMP MAP', how: 'the floor gets up, a row at a time: over it', draw: (p) => { const a = Math.floor(p.rng() * 4) * (Math.PI / 2), d = { x: Math.cos(a), z: Math.sin(a) }; for (let i = -5; i <= 5; i++) p.lane({ x: p.mid.x + d.x * i * 2.5, z: p.mid.z + d.z * i * 2.5 }, across(d), (i + 5) * 0.24, { half: 0.9, long: 14, warn: 1.1 }); } },
    { name: 'FLAT SPOTS', how: 'only the flat bits are safe', draw: (p) => { p.safe([p.near(3, 7), p.near(3, 7)], 1.8, 0, 2); p.safe([p.near(3, 6)], 1.8, 2.3, 2); } },
  ],
  scale: [
    { name: 'SMALL CHANGE', how: 'little things, dropped from a long way up', draw: (p) => { for (let n = 0; n < 8; n++) p.mark(n % 3 === 0 ? p.soon(n * 0.25) : p.near(4, 20), n % 2 ? 4 : 6, n * 0.32, { warn: 1.35 }); } },
    { name: 'TAPE MEASURE', how: 'marked out in strips, and every other one goes', draw: (p) => { const d = way(p.it, p.you), x = across(d); for (let n = 0; n < 2; n++) for (let i = -2; i <= 2; i++) { const o = (i + n * 0.5) * 10; p.lane({ x: p.you.x + x.x * o, z: p.you.z + x.z * o }, d, n * 1.6, { half: 2.4, long: 34, warn: 1.5 }); } } },
    { name: 'TWICE THE SIZE', how: 'a small one, then a big one: be somewhere else for both', draw: (p) => { p.mark(p.you, 6, 0, { warn: 1.2 }); p.mark(p.you, 14, 1.1, { r0: 6, warn: 1.7 }); p.mark(p.soon(1.5), 11, 2.9, { warn: 1.7 }); } },
  ],
  clip: [
    { name: 'YOU, AGAIN', how: 'you, a second and a half ago: keep out of your own way', air: true, draw: (p) => p.ghost(1.5) },
    { name: 'TORN IN THREE', how: 'three tears, all through you', draw: (p) => { const a = p.rng() * Math.PI; for (let n = 0; n < 2; n++) for (let i = 0; i < 3; i++) { const b = a + n * 0.52 + (i * Math.PI) / 3; p.lane(n ? p.soon(1) : p.you, { x: Math.cos(b), z: Math.sin(b) }, n * 1.35, { half: 0.8, long: 12, warn: 1.2 }); } } },
    { name: 'AND AGAIN', how: 'two of you now', air: true, draw: (p) => { p.ghost(1.2); p.ghost(2.3); } },
  ],
  vantage: [
    { name: 'IMPOSSIBLE TRIANGLE', how: 'it’s closed all the way round: get out of the middle', draw: (p) => { const a = p.rng() * TAU; for (let n = 0; n < 2; n++) { triangle(p, n ? p.soon(1.2) : p.you, 5.5, a + n * Math.PI, n * 1.9, 1.3); p.mark(n ? p.soon(1.2) : p.you, 3, n * 1.9 + 0.5, { warn: 1.4 }); } } },
    { name: 'VANISHING POINT', how: 'every line goes to one place: stand between two of them', draw: (p) => { const c = p.mid, a = p.rng() * TAU; for (let n = 0; n < 2; n++) for (let i = 0; i < 8; i++) { const b = a + ((i + n * 0.5) * TAU) / 8, d = { x: Math.cos(b), z: Math.sin(b) }; p.lane(from(b, 11, c), d, n * 1.45, { half: 0.8, long: 10, warn: 1.35 }); } } },
    { name: 'TRICK OF THE LIGHT', how: 'only some of the floor’s really there', draw: (p) => { p.safe([p.near(3, 6), p.near(5, 9)], 2, 0, 2.1); p.safe([p.near(3, 6)], 2, 2.5, 2.1); } },
  ],
  mesh: [
    { name: 'RUNNING STITCH', how: 'a needle, over and under, along where you’re going', draw: (p) => { const d = way(p.you, p.soon(1).x === p.you.x && p.soon(1).z === p.you.z ? p.mid : p.soon(1)); for (let i = 0; i < 7; i++) p.lane({ x: p.you.x + d.x * i * 1.9, z: p.you.z + d.z * i * 1.9 }, { x: Math.cos(Math.atan2(d.z, d.x) + (i % 2 ? 1.1 : -1.1)), z: Math.sin(Math.atan2(d.z, d.x) + (i % 2 ? 1.1 : -1.1)) }, i * 0.26, { half: 0.6, long: 4.5, warn: 1.0 }); } },
    { name: 'WARP AND WEFT', how: 'one way, then the other: stand in the squares', draw: (p) => { const s = 3.4, o = { x: (p.rng() - 0.5) * s, z: (p.rng() - 0.5) * s }; for (const n of [0, 1]) for (let i = -3; i <= 3; i++) p.lane(n ? { x: p.you.x + o.x + i * s, z: p.you.z } : { x: p.you.x, z: p.you.z + o.z + i * s }, n ? { x: 0, z: 1 } : { x: 1, z: 0 }, n * 0.9, { half: 0.7, long: 12, warn: 1.2 }); } },
    { name: 'DRAWSTRING', how: 'it’s pulling in: jump the thread', draw: (p) => { for (let n = 0; n < 3; n++) p.ring(p.mid, n * 1.0, { from: 18, to: 1, speed: -9.5 }); p.spokes(p.mid, 3, 0.5, 3.4); } },
  ],
  cull: [
    { name: 'STATUES', how: 'they only move when you’re not looking', air: true, draw: (p) => { for (let i = 0; i < 3; i++) p.stare(from((i / 3) * TAU + p.rng(), 10, p.you)); } },
    { name: 'OUT OF FRAME', how: 'what’s in the frame stays: everything else goes', draw: (p) => { p.safe([p.near(2, 5), p.near(4, 8)], 2.4, 0, 2.3); } },
    { name: 'REPLAY', how: 'it’s seen you do that: you, a moment ago, twice', air: true, draw: (p) => { p.ghost(1.4); p.ghost(2.6); } },
  ],
};

/** Nothing to stand on: this, whoever it is. */
const ADRIFT: ExPattern = { name: 'LOOSE ENDS', how: 'they drift after you: shoot them down', air: true, draw: (p) => { for (const i of [-1, 1]) p.seeker({ x: p.it.x + i * 2.5 * p.k, y: p.you.y + 3, z: p.it.z }); } };

/** How far the floor goes about the middle, and how big things are. */
const PLACE: Partial<Record<Boss['kind'], { reach: number; k?: number }>> = {
  vertex: { reach: 18 }, edge: { reach: 17 }, face: { reach: 16 }, depth: { reach: 22 }, ray: { reach: 15 }, fog: { reach: 19 }, normal: { reach: 14 },
  scale: { reach: 60, k: 2.4 }, clip: { reach: 13 }, vantage: { reach: 24 }, mesh: { reach: 20 }, cull: { reach: 24 },
};

const life = (m: ExMark): number =>
  m.kind === 'ring' ? m.warn + Math.abs((m.to - m.r) / m.speed) : m.kind === 'mark' || m.kind === 'lane' || m.kind === 'safe' ? m.warn + EX.strike : m.kind === 'spokes' ? m.warn + m.on : m.kind === 'seeker' ? m.life : m.on + (m.kind === 'ghost' ? m.lag : EX.stare.wait);
/** It's the bit that hurts. */
export const exLive = (m: ExMark): boolean => m.t >= (m.kind === 'ghost' ? m.lag : m.kind === 'stare' ? EX.stare.wait : m.kind === 'seeker' ? 0.4 : m.warn) && m.t < life(m);
/** How far a ring's got. */
export const exRingR = (m: ExMark & { kind: 'ring' }): number => m.r + m.speed * Math.max(0, m.t - m.warn);

/** Has it got you? */
export function exHits(m: ExMark, feet: Vec3, chest: Vec3, k = 1): boolean {
  if (m.hit || !exLive(m)) return false;
  if (m.kind === 'seeker') return Math.hypot(chest.x - m.pos.x, chest.y - m.pos.y, chest.z - m.pos.z) < EX.seeker.radius + 0.45;
  if (m.kind === 'ghost' || m.kind === 'stare') return Math.hypot(feet.x - m.pos.x, feet.z - m.pos.z) < (m.kind === 'ghost' ? EX.ghost.radius : EX.stare.radius) && Math.abs(feet.y - m.pos.y) < 1.7;
  const x = feet.x - m.at.x, z = feet.z - m.at.z, d = Math.hypot(x, z), up = feet.y - m.at.y;
  if (up < -1.5 || up > EX.high * k) return false;
  switch (m.kind) {
    case 'ring': return up < EX.ring.clear * k && Math.abs(d - exRingR(m)) < EX.ring.band * k;
    case 'mark': return d < m.r && d >= m.r0;
    case 'lane': return Math.abs(x * m.dir.x + z * m.dir.z) < m.long && Math.abs(x * -m.dir.z + z * m.dir.x) < m.half;
    case 'safe': return d < m.r && !m.pads.some((q) => Math.hypot(feet.x - q.x, feet.z - q.z) < m.pad + 0.25);
    case 'spokes': {
      if (up > EX.spoke.clear || d > m.r || d < 1.2) return false;
      for (let i = 0; i < m.n; i++) { const a = m.a + (i / m.n) * TAU; if (x * Math.cos(a) + z * Math.sin(a) > 0 && Math.abs(x * -Math.sin(a) + z * Math.cos(a)) < EX.spoke.half) return true; }
      return false;
    }
  }
}

/** How far down it is: 1, all of it left, to 0. */
const left = (b: Boss, most: number): number => Math.max(0, Math.min(1, b.hp / most));

/** How much quicker it's going (its fight, not its entrance, nor its end; and SPLINE's is all in how it's written). */
export function exTempo(b: Boss, most: number): number {
  if (b.spline || b.mode === 'dormant' || b.mode === 'intro' || b.mode === 'dying' || b.mode === 'dead' || b.mode === 'transform') return 1;
  return left(b, most) < EX.lateFrom ? EX.late : EX.tempo;
}

/** Draws one of its patterns. */
export function drawPattern(s: ExState, it: ExPattern, c: ExCtx): void {
  const b = s.boss;
  const y = s.floorY, place = PLACE[b.kind] ?? { reach: 16 }, k = place.k ?? 1, mid = { ...b.spawn, y };
  const on = (q: Flat): Vec3 | null => { const f = c.floor(q.x, q.z, y); return f === null ? null : { x: q.x, y: f, z: q.z }; };
  const v = Math.hypot(c.vel.x, c.vel.z);
  const pen: Pen = {
    you: { x: c.feet.x, y, z: c.feet.z }, it: { x: b.pos.x, y, z: b.pos.z }, mid, reach: place.reach, k, rng: c.rng,
    // (as far as you'll get before the edge of the floor)
    soon: (t) => { for (let f = 1; f > 0.05; f -= 0.2) { const q = { x: c.feet.x + c.vel.x * t * f, z: c.feet.z + c.vel.z * t * f }; if (v > 1 && c.floor(q.x, q.z, y) !== null) return { ...q, y }; } return { x: c.feet.x, y, z: c.feet.z }; },
    near: (min, max) => {
      for (let n = 0; n < 24; n++) { const q = from(c.rng() * TAU, min + c.rng() * (max - min), c.feet); if (on(q) && Math.hypot(q.x - mid.x, q.z - mid.z) < place.reach && Math.hypot(q.x - b.pos.x, q.z - b.pos.z) > 3.2) return q; }
      return { x: c.feet.x, z: c.feet.z };
    },
    mark: (at, r, delay, o = {}) => { const big = r > 5 * k || (o.r0 ?? 0) > 0, f = big ? { x: at.x, y, z: at.z } : on(at); if (f) s.marks.push({ kind: 'mark', at: f, r, r0: o.r0 ?? 0, warn: o.warn ?? 1.2, t: -delay, hit: false }); },
    lane: (at, dir, delay, o = {}) => s.marks.push({ kind: 'lane', at: { x: at.x, y, z: at.z }, dir, half: o.half ?? 0.7, long: o.long ?? 12, warn: o.warn ?? 1.2, t: -delay, hit: false }),
    ring: (at, delay, o = {}) => s.marks.push({ kind: 'ring', at: { x: at.x, y, z: at.z }, r: o.from ?? 1.5, to: o.to ?? place.reach + 4, speed: o.speed ?? 9, warn: 0.9, t: -delay, hit: false }),
    spokes: (at, n, turn, forT) => { const d = Math.atan2(c.feet.z - at.z, c.feet.x - at.x); s.marks.push({ kind: 'spokes', at: { x: at.x, y, z: at.z }, n, a: d + Math.PI / n, turn, r: place.reach, warn: 1.2, on: forT, t: 0, hit: false }); },
    safe: (pads, pad, delay, warn) => s.marks.push({ kind: 'safe', at: { ...mid }, r: place.reach + 3, pads, pad, warn, t: -delay, hit: false }),
    seeker: (at) => s.marks.push({ kind: 'seeker', pos: { ...at }, vel: { x: 0, y: 0, z: 0 }, hp: EX.seeker.hp, life: EX.seeker.life, t: 0, hit: false, key: {} }),
    ghost: (lag) => s.marks.push({ kind: 'ghost', trail: [], lag, pos: { ...c.feet }, yaw: c.yaw, on: EX.ghost.on, t: 0, hit: false }),
    stare: (at) => s.marks.push({ kind: 'stare', pos: { x: at.x, y, z: at.z }, on: EX.stare.on, t: 0, seen: false, hit: false }),
  };
  it.draw(pen);
  s.name = it.name;
  s.drawn++;
}

/** One step of what it's drawn. (`most`: all the health it has.) */
export function stepEx(s: ExState, dt: number, c: ExCtx, most: number): ExOut {
  const b = s.boss, out: ExOut = { call: null, events: [], hurt: null }, k = PLACE[b.kind]?.k ?? 1;
  if (b.mode === 'dormant' || b.mode === 'intro' || b.mode === 'dying' || b.mode === 'dead' || b.mode === 'transform') { s.marks = []; return out; }
  if (c.grounded) { s.floorY = c.feet.y; s.off = 0; } else s.off += dt;
  s.t += dt;
  for (const m of s.marks) {
    const was = m.t, live = exLive(m);
    m.t += dt;
    if (was < 0 && m.t >= 0) out.events.push({ what: 'drawn', at: 'at' in m ? m.at : m.pos });
    if (m.t < 0) continue;
    if (m.kind === 'spokes') m.a += m.turn * dt * Math.min(1, m.t / m.warn);
    else if (m.kind === 'seeker') {
      const E = EX.seeker, d = { x: c.chest.x - m.pos.x, y: c.chest.y - m.pos.y, z: c.chest.z - m.pos.z }, l = Math.hypot(d.x, d.y, d.z) || 1, f = 1 - Math.exp(-E.turn * dt);
      m.vel = { x: m.vel.x + ((d.x / l) * E.speed - m.vel.x) * f, y: m.vel.y + ((d.y / l) * E.speed - m.vel.y) * f, z: m.vel.z + ((d.z / l) * E.speed - m.vel.z) * f };
      m.pos = { x: m.pos.x + m.vel.x * dt, y: m.pos.y + m.vel.y * dt, z: m.pos.z + m.vel.z * dt };
    } else if (m.kind === 'ghost') {
      m.trail.push({ ...c.feet, yaw: c.yaw });
      const n = Math.max(1, Math.round(m.lag / dt));
      const at = m.trail.length > n ? m.trail.shift()! : m.trail[0];
      m.pos = { x: at.x, y: at.y, z: at.z };
      m.yaw = at.yaw;
    } else if (m.kind === 'stare') {
      const x = m.pos.x - c.eye.x, z = m.pos.z - c.eye.z, l = Math.hypot(x, z) || 1, g = Math.hypot(c.look.x, c.look.z) || 1;
      m.seen = (x * c.look.x + z * c.look.z) / (l * g) > EX.stare.cone;
      if (!m.seen && exLive(m)) {
        const dx = c.feet.x - m.pos.x, dz = c.feet.z - m.pos.z, d = Math.hypot(dx, dz) || 1, go = Math.min(d, EX.stare.speed * dt);
        m.pos = { x: m.pos.x + (dx / d) * go, y: m.pos.y, z: m.pos.z + (dz / d) * go };
      }
    }
    if (!live && exLive(m) && (m.kind === 'mark' || m.kind === 'lane' || m.kind === 'safe' || m.kind === 'ring')) out.events.push({ what: 'struck', at: m.at });
    if (!c.safe && !out.hurt && exHits(m, c.feet, c.chest, k)) {
      if (m.kind === 'seeker') { m.hit = true; m.t = 1e3; out.events.push({ what: 'popped', at: { ...m.pos } }); }
      else if (m.kind !== 'spokes' && m.kind !== 'ghost') m.hit = true;
      out.hurt = { damage: EX.damage * (k > 1 ? 2.5 : 1), from: m.kind === 'lane' || m.kind === 'safe' ? null : 'at' in m ? { ...m.at } : { ...m.pos } };
    }
  }
  s.marks = s.marks.filter((m) => m.t < life(m) + 0.35);
  // The next: once these are done with, and it isn't reeling (that's your turn)
  const list = EX_PATTERNS[b.kind];
  if (!list || s.marks.length) return out;
  const hp = left(b, most);
  s.wait -= REELING.has(b.mode) ? 0 : dt;
  if (s.wait > 0) return out;
  const adrift = c.aloft || s.off > 0.7, n = hp <= EX.third.hp || s.t > EX.third.t ? 3 : hp <= EX.second.hp || s.t > EX.second.t ? 2 : 1;
  const can = list.map((_, i) => i).filter((i) => i < n && (!adrift || list[i].air));
  s.bag = s.bag.filter((i) => can.includes(i));
  if (!s.bag.length && can.length) {
    // (the newest one first, then the others in any order; never the same one straight after itself, if there's another)
    const others = can.slice(0, -1).sort(() => c.rng() - 0.5);
    s.bag = [...others, can[can.length - 1]];
    if (s.bag.length > 1 && list[s.bag[s.bag.length - 1]].name === s.name) s.bag.reverse();
  }
  const next = s.bag.length ? list[s.bag.pop()!] : ADRIFT;
  drawPattern(s, next, c);
  out.call = { name: next.name, how: next.how };
  s.wait = EX.gap[1] + (EX.gap[0] - EX.gap[1]) * hp;
  return out;
}

/** Shot: true if that's it out. */
export function hitSeeker(m: ExMark, dmg: number): boolean {
  if (m.kind !== 'seeker' || m.t >= m.life) return false;
  m.hp -= dmg;
  if (m.hp > 0) return false;
  m.t = 1e3;
  return true;
}

/** The file's rules, for one of these. */
export const exRules = (r: Rules): Rules => ({ ...r, taken: r.taken * EX.taken, dealt: r.dealt * EX.dealt, shots: r.shots * EX.shots });
