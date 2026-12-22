// SPLINE (the end of the night line: src/levels/nightline.ts, docs/story.md): CULL's lieutenant for curves. "I am the
// line that never stops." Its roundhouse opens on the night, and over the city it draws an INFINITY: three rails, side
// by side, in one endless figure of eight, passing over itself. That's the fight. You never get off it.
//
// It flies ahead of you, facing back at you, its body winding round the rails; and it draws at you with everything
// the line taught you:
//  - KNOTS tied in two of the three rails: hop to the clear one (or shoot them undone).
//  - LASHES across all three: a low one (jump it), a high one (kneel under it, boosting).
//  - Its HANDLES slide out over two rails, light them up, and burn down the length of them: be on the third.
//  - The CHARGE (half beaten, about): it races off ahead and comes back down your rail at you, a train of itself.
//  - ERASING: pieces of the rails flicker out: two of the three, later all three (jump it).
// Shots glance off it; but its two handles are what it steers with. Shoot both off (or outlast it) and it has to draw
// its own line: a fourth rail, bright, sweeping up off one side and over the top. Hop on and ride it: each node you go
// through is a piece out of SPLINE. All three, and it KINKS: it hangs right ahead of you, open. Shoot it.
// Three times round that, each faster; then THE LAST LINE: one long line, climbing off the circuit with all of what's
// left of it in it, and its own head at the end. Ride it all the way, and through.
//
// Everything's placed along the circuit by `s` (m, never wrapped: it goes on counting lap after lap), across it by
// `lat` (m, + right), and over it by `up`. Pure logic: the sim keeps it (src/game/sim.ts), src/render/spline.ts
// draws it.
import { type Boss, type BossContext, setMode } from './boss';
import type { Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import { type Rail, nearestOnRail, railLength } from './grind';

const RADIUS = 46;
export const SPLINE = {
  hp: 66,
  contactDamage: 0, // (what it hits you with is all on the rails: hitDamage)
  /** Each of its phases ends with it down to this: no hit takes it further till it's moved on. */
  floors: [46, 26, 6, 0] as const,
  /** Each node you ride through (its own lines; the last line's) takes this off it. */
  nodeDamage: 4,
  lastNode: 1,
  /** The circuit: the figure of eight's bends, how far it goes up and down (from its middle), how far apart the
   *  rails are, and the three spurs that lead onto it from its roundhouse. */
  radius: RADIUS,
  sway: 8,
  lane: 3.4,
  spur: 60,
  /** The slowest you ride (and catch) its rails. */
  run: { min: 14, catch: 17 },
  /** Where it flies: how far ahead of you, how high; kinked, how close (closer if you boost). */
  lead: 24,
  height: 4.6,
  kink: { lead: 10, close: 4, height: 2.1, time: 5.5 },
  headRadius: 1.7,
  /** Its handles: how far out, how big to hit, how much each takes (a bolt's 0.5). */
  handle: { out: 3.4, radius: 0.95, hp: 5 },
  /** Each phase: how far apart the things in a phrase are (m), how many phrases before it draws its line. */
  spacing: [29, 26, 23, 24] as const,
  phrases: [3, 4, 4, 9] as const,
  /** A phrase starts this far ahead of you: at least so many metres, and so many seconds. */
  reach: 44,
  reachTime: 2.1,
  knot: { half: 1.05, tall: 1.9, hp: 3 },
  low: { from: 0.25, to: 1.0 },
  high: { from: 1.15, to: 2.6 },
  /** How long a knot or a lash takes to appear. */
  grow: 0.35,
  beam: { warn: [1.15, 1.0, 0.85, 0.85] as const, on: 0.55, rest: 0.35, half: 1.35, tall: 3 },
  charge: { mark: 1.0, from: 92, speed: 30, behind: 46, catchUp: 30, half: 1.5, tall: 3, body: 24 },
  gap: { warn: 1.25, leap: 8, long: 44 },
  hitDamage: 6,
  /** Its own line: how long, its way on (alongside, level with the rails), its nodes; and the last one's. */
  line: { len: 150, on: 50, ahead: 62, nodes: [66, 94, 124], up: 7.5, time: 1.5 },
  last: { len: 285, on: 50, nodes: [76, 116, 156, 192, 228], up: 23, time: 2.6 },
  /** Alongside the rails: a hop from the outer one. */
  beside: 6.8,
  /** You haven't got on: how long it waits before it starts firing at you, and how often. */
  patience: 9,
  every: 1.8,
  shotSpeed: 20,
  shotDamage: 5,
  turnTime: 2.2,
  introTime: 7.4,
  dyingTime: 3.6,
};

export type SLane = -1 | 0 | 1;
export const SLANES: SLane[] = [-1, 0, 1];

/** What it's drawn on the rails. */
export type SplineHazard =
  | { kind: 'knot'; s: number; lane: SLane; t: number; hp: number }
  | { kind: 'lash'; s: number; high: boolean; t: number }
  /** `t` runs up from below 0 (waiting its turn); its lanes are picked as it starts (none till then). */
  | { kind: 'beam'; lanes: SLane[]; t: number; warn: number }
  | { kind: 'gap'; lanes: SLane[]; from: number; to: number; t: number };

export interface SplineNode {
  /** Distance along its rail. */
  s: number;
  pos: Vec3;
  alive: boolean;
}

/** Its own line: where it starts along the circuit, which side, how much is drawn (0..1), whether you've been on. */
export interface SplineLine {
  s0: number;
  side: 1 | -1;
  last: boolean;
  drawn: number;
  ridden: boolean;
  /** Lashes across it: how far along its rail, high or low. */
  lashes: { s: number; pos: Vec3; high: boolean }[];
}

export type SplineAct = 'wait' | 'hunt' | 'charge' | 'draw' | 'kink' | 'turn' | 'last';

export type SplineEvent =
  | 'drawn' | 'aboard' | 'knots' | 'lash' | 'beamWarn' | 'beam' | 'erase' | 'charge' | 'pass' | 'overtake' | 'laid' | 'missed'
  | 'faded' | 'kink' | 'unkink' | 'phase' | 'last' | 'bare';

export interface SplineState {
  /** The circuit: its route (flat), its rails (closed), the spurs onto it (gone once you're off them). */
  route: Circuit;
  home: Vec3;
  lanes: Rail[];
  spurs: Rail[] | null;
  /** How much of it's drawn (the intro). */
  drawn: number;
  cinematic: boolean;
  /** What you're on (the sim says, each step). */
  on: 'lane' | 'line' | null;
  /** Where you are along the circuit, across it, over it; which rail you're nearest; how fast you're going. */
  ps: number;
  lat: number;
  up: number;
  lane: SLane;
  speed: number;
  act: SplineAct;
  /** Seconds into it. */
  t: number;
  phase: 0 | 1 | 2 | 3;
  /** Its head: along the circuit from you, across, over; and where that is. */
  hd: number;
  hlat: number;
  hup: number;
  head: Vec3;
  /** Each handle's health, and how far across from the head it is. */
  handles: [number, number];
  reach: [number, number];
  hazards: SplineHazard[];
  /** Phrases so far (this time), the next one's place, and how long it's held for. */
  said: number;
  nextAt: number;
  hold: number;
  /** The phrases left in the bag, and the last lane left clear. */
  bag: string[];
  /** As CULL's drawn it since (src/game/ex.ts): it writes closer together, and has more to say. */
  ex: boolean;
  charge: { lane: SLane; stage: 'mark' | 'run' | 'mark2' | 'overtake' | 'back'; t: number } | null;
  line: SplineLine | null;
  /** Its line's rail (as much as it's drawn), its nodes. */
  rail: Rail | null;
  nodes: SplineNode[];
  /** Its line's points, all of them. */
  path: Vec3[];
  volley: number;
}

export interface SplineOut {
  shots: EnemyShot[];
  events: SplineEvent[];
  /** A capsule on the rails (a phase beaten). */
  gift: Vec3 | null;
}

// ---- The circuit ---------------------------------------------------------------------------------------------------

const BEND = Math.PI * 1.5;
/** Once round (m). It passes over itself at `CROSS` (up high), and under at half a lap on from there. */
export const LAP = RADIUS * (4 + 2 * BEND);
export const CROSS = RADIUS;

/** Flat: where it is, and which way it runs there (f forward, r to the right). */
export interface Circuit {
  at(s: number): { x: number; z: number; f: { x: number; z: number }; r: { x: number; z: number } };
}
/** The figure of eight, worked out exactly (its end's its start): from (x, z) north over the crossing, right round the
 *  far bend, back under, left round the near one. Before 0 it runs straight in from the south: the spurs. */
function eight(x0: number, z0: number): Circuit {
  const R = RADIUS, bend = R * BEND;
  // Right's +x as you face north (-z). A bend: round its middle, `way` 1 to the right, -1 to the left
  const straight = (x: number, z: number, h: number, d: number) => ({ x: x + Math.sin(h) * d, z: z - Math.cos(h) * d, h });
  const round = (x: number, z: number, h: number, way: 1 | -1, d: number) => {
    const mx = x + Math.cos(h) * R * way, mz = z + Math.sin(h) * R * way, k = h + (way * d) / R;
    return { x: mx - Math.cos(k) * R * way, z: mz - Math.sin(k) * R * way, h: k };
  };
  const a = straight(x0, z0, 0, 2 * R), b = round(a.x, a.z, a.h, 1, bend), c = straight(b.x, b.z, b.h, 2 * R);
  return {
    at(s) {
      const p = s < 2 * R ? straight(x0, z0, 0, s) : s < 2 * R + bend ? round(a.x, a.z, a.h, 1, s - 2 * R) : s < 4 * R + bend ? straight(b.x, b.z, b.h, s - 2 * R - bend) : round(c.x, c.z, c.h, -1, s - 4 * R - bend);
      const f = { x: Math.sin(p.h), z: -Math.cos(p.h) };
      return { x: p.x, z: p.z, f, r: { x: -f.z, z: f.x } };
    },
  };
}

const mod = (a: number, n: number) => ((a % n) + n) % n;
const clamp01 = (k: number) => Math.max(0, Math.min(1, k));
const smooth = (a: number, b: number, x: number) => {
  const k = clamp01((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** How high the rails are at `s` (from `home`, the middle of where the spurs meet the circuit). */
function height(s: number): number {
  if (s < 0) return 1.3 + (5.6 - 1.3) * smooth(0, SPLINE.spur, -s);
  const w = (2 * Math.PI) / LAP;
  return SPLINE.sway * (Math.cos(w * (s - CROSS)) - Math.cos(w * CROSS));
}

export interface TrackFrame {
  at: Vec3;
  f: { x: number; z: number };
  r: { x: number; z: number };
}
type Track = Pick<SplineState, 'route' | 'home'>;
/** The circuit at `s` (before 0: the spurs), facing along it. */
export function trackFrame(t: Track, s: number): TrackFrame {
  const p = t.route.at(s < 0 ? s : mod(s, LAP));
  return { at: { x: p.x, y: t.home.y + height(s), z: p.z }, f: p.f, r: p.r };
}
/** A point along, across and over it. */
export function trackPoint(t: Track, s: number, lat = 0, up = 0): Vec3 {
  const { at, r } = trackFrame(t, s);
  return { x: at.x + r.x * lat, y: at.y + up, z: at.z + r.z * lat };
}
export const laneOff = (l: SLane): number => l * SPLINE.lane;

const LANE_STEPS = Math.round(LAP / 2.2);
/** How far along a lane's own rail `s` is (a bend's outer rail is longer than its inner). */
function laneDist(rail: Rail, s: number): number {
  const cum = (CUM.get(rail) ?? CUM.set(rail, cumulative(rail.points)).get(rail))!;
  const k = (mod(s, LAP) / LAP) * LANE_STEPS;
  const i = Math.min(LANE_STEPS - 1, Math.floor(k));
  return cum[i] + (cum[i + 1] - cum[i]) * (k - i);
}
const CUM = new WeakMap<Rail, number[]>();
function cumulative(pts: readonly Vec3[]): number[] {
  const out = [0];
  for (let i = 0; i + 1 < pts.length; i++) out.push(out[i] + Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y, pts[i + 1].z - pts[i].z));
  return out;
}

/** How its own line goes, `u` metres on: across the circuit, over it. */
export function lineShape(side: 1 | -1, last: boolean, u: number): { lat: number; up: number } {
  const B = SPLINE.beside;
  if (!last) {
    const L = SPLINE.line;
    return {
      lat: side * B * (1 - 2 * smooth(L.on, 104, u) + smooth(104, L.len, u)),
      up: L.up * smooth(L.on - 6, 94, u) - (L.up - 1.6) * smooth(98, L.len - 3, u),
    };
  }
  const L = SPLINE.last;
  return {
    lat: side * (B * (1 - smooth(L.on, 95, u)) + 8 * Math.sin((u - 70) / 36) * smooth(70, 100, u) * (1 - smooth(230, 274, u))),
    up: L.up * smooth(L.on - 6, 196, u) - (L.up - 1.4) * smooth(202, L.len - 3, u),
  };
}

export function createSpline(spawn: Vec3): SplineState {
  const route = eight(spawn.x, spawn.z);
  const track = { route, home: { ...spawn } };
  const lanes = SLANES.map((l): Rail => {
    const points = Array.from({ length: LANE_STEPS }, (_, i) => trackPoint(track, (i / LANE_STEPS) * LAP, laneOff(l)));
    points.push({ ...points[0] });
    return { points, closed: true };
  });
  const spurs = SLANES.map((l): Rail => ({
    points: Array.from({ length: 34 }, (_, i) => {
      const s = -SPLINE.spur + (i / 33) * (SPLINE.spur + 5);
      const p = trackPoint(track, s, laneOff(l));
      return { ...p, y: spawn.y + (s < 0 ? height(s) : 1.3) };
    }),
  }));
  const hd = SPLINE.lead;
  return {
    route, home: track.home, lanes, spurs, drawn: 0, cinematic: false, on: null,
    ps: -SPLINE.spur - 6, lat: 0, up: 0, lane: 0, speed: 0,
    act: 'wait', t: 0, phase: 0, hd, hlat: 0, hup: SPLINE.height, head: trackPoint(track, 0, 0, SPLINE.height),
    handles: [SPLINE.handle.hp, SPLINE.handle.hp], reach: [-SPLINE.handle.out, SPLINE.handle.out],
    hazards: [], said: 0, nextAt: 24, hold: 0, bag: [], ex: false, charge: null, line: null, rail: null, nodes: [], path: [], volley: SPLINE.patience,
  };
}

/** The rails to ride now: its own line first, the circuit, the spurs while they're there. (None till it's drawn.) */
export function splineRails(b: Boss): Rail[] {
  const s = b.spline!;
  if (s.drawn < 1) return [];
  return [...(s.rail ? [s.rail] : []), ...s.lanes, ...(s.spurs ?? [])];
}

// ---- Hitting it ----------------------------------------------------------------------------------------------------

const up = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';
export const splineCentre = (b: Boss): Vec3 => ({ ...b.spline!.head });
export const splineTangible = up;
/** Kinked: hanging open right ahead of you. The only time shots get through. */
export const splineOpen = (b: Boss): boolean => up(b) && b.spline!.act === 'kink' && b.spline!.t > 0.25;
/** (What it hits you with is all on the rails: splineStrikes.) */
export const splineTouches = (): boolean => false;
export const splineFloor = (b: Boss): number => SPLINE.floors[b.spline!.phase];

/** Where a handle is (0: its left, as you see it; 1: its right), and whether it's there to shoot. */
export function handleAt(s: SplineState, i: 0 | 1): Vec3 {
  return trackPoint(s, s.ps + s.hd, s.hlat + s.reach[i], s.hup);
}
export const handleUp = (b: Boss, i: 0 | 1): boolean => up(b) && b.spline!.handles[i] > 0 && b.spline!.act === 'hunt';
/** Shoot a handle: true if that's it off. */
export function hitSplineHandle(b: Boss, i: 0 | 1, dmg: number): boolean {
  const s = b.spline!;
  if (!handleUp(b, i)) return false;
  s.handles[i] = Math.max(0, s.handles[i] - dmg);
  b.flash = 0.12;
  return s.handles[i] === 0;
}
/** Shoot a knot: true if it's undone. */
export function hitKnot(s: SplineState, k: SplineHazard, dmg: number): boolean {
  if (k.kind !== 'knot') return false;
  k.hp -= dmg;
  if (k.hp > 0) return false;
  s.hazards = s.hazards.filter((h) => h !== k);
  return true;
}
export const knotAt = (s: SplineState, k: { s: number; lane: SLane }): Vec3 => trackPoint(s, k.s, laneOff(k.lane), 0.85);

/** Riding (or passing, in the air) its line from `s0` to `s1`: the nodes you went through break. */
export function grindNodes(b: Boss, s0: number, s1: number): SplineNode[] {
  const lo = Math.min(s0, s1) - 0.6, hi = Math.max(s0, s1) + 0.6;
  const broke = b.spline!.nodes.filter((n) => n.alive && n.s >= lo && n.s <= hi);
  for (const n of broke) n.alive = false;
  return broke;
}
/** A node broken: a piece out of it (never the end of it: that's its head, on the last line). */
export function splineHurt(b: Boss): void {
  const s = b.spline!;
  const last = !!s.line?.last;
  b.hp = Math.max(last ? 1 : splineFloor(b), b.hp - (last ? SPLINE.lastNode : SPLINE.nodeDamage));
  b.flash = 0.25;
}
/** Off the end of the last line, through its head: that's the end of the line. */
export function rodeThrough(b: Boss, railS: number): boolean {
  const s = b.spline!;
  if (b.mode !== 'idle' || !s.line?.last || !s.rail || s.line.drawn < 1 || railS < railLength(s.rail) - 3) return false;
  b.hp = 0;
  b.flash = 0.4;
  s.hazards = [];
  setGaps(s);
  setMode(b, 'dying');
  return true;
}

/** Is a beam lit (burning), or warning? */
export const beamOn = (h: { t: number; warn: number }): boolean => h.t >= h.warn && h.t < h.warn + SPLINE.beam.on;
export const beamWarning = (h: { t: number; warn: number }): boolean => h.t >= 0 && h.t < h.warn;

/** Where its charge is on the rails: from, to (s). Null while it isn't one. */
export function chargeSpan(s: SplineState): [number, number] | null {
  const c = s.charge;
  if (!c || (c.stage !== 'run' && c.stage !== 'overtake')) return null;
  const h = s.ps + s.hd;
  return c.stage === 'run' ? [h - 1, h + SPLINE.charge.body] : [h - SPLINE.charge.body, h + 1];
}

/** Does anything it's drawn hit you? `lo`, `hi`: your body, from your feet (kneeling: lower). */
export function splineStrikes(b: Boss, feet: Vec3, lo: number, hi: number): boolean {
  const s = b.spline!;
  if (!up(b)) return false;
  const { ps, lat } = s, y = s.up, S = SPLINE;
  const over = (from: number, to: number, base = y) => base + hi > from && base + lo < to;
  for (const h of s.hazards) {
    if (h.kind === 'knot' && h.t > S.grow && Math.abs(h.s - ps) < S.knot.half + 0.3 && Math.abs(laneOff(h.lane) - lat) < S.knot.half + 0.3 && over(-0.3, S.knot.tall)) return true;
    if (h.kind === 'lash' && h.t > S.grow && Math.abs(h.s - ps) < 0.55 && Math.abs(lat) < S.lane + 1.6) {
      const k = h.high ? S.high : S.low;
      if (over(k.from, k.to)) return true;
    }
    if (h.kind === 'beam' && beamOn(h) && h.lanes.some((l) => Math.abs(laneOff(l) - lat) < S.beam.half) && over(0, S.beam.tall)) return true;
  }
  const span = chargeSpan(s);
  if (span && ps > span[0] && ps < span[1] && Math.abs(laneOff(s.charge!.lane) - lat) < S.charge.half + 0.2 && over(0, S.charge.tall)) return true;
  if (s.line && s.rail && s.line.drawn >= 1) for (const l of s.line.lashes) {
    if (Math.abs(l.pos.y - feet.y) > 5 || Math.hypot(l.pos.x - feet.x, l.pos.z - feet.z) > 4) continue;
    const n = nearestOnRail(s.rail, feet);
    const k = l.high ? S.high : S.low;
    if (Math.abs(n.s - l.s) < 0.55 && n.flat < 2 && over(k.from, k.to, feet.y - n.pos.y)) return true;
  }
  return false;
}

/** You fell: where you come back (over a rail that's there, clear of what it's drawn), and which way you're going. */
export function splineReturn(b: Boss): { pos: Vec3; vel: Vec3; yaw: number } {
  const s = b.spline!;
  const at = Math.max(-SPLINE.spur + 3, s.ps);
  const clear = (l: SLane) => !s.hazards.some((h) => (h.kind === 'gap' && h.lanes.includes(l) && at > h.from - 14 && at < h.to + 1) || (h.kind === 'knot' && h.lane === l && h.s > at - 2 && h.s < at + 24));
  const lane = SLANES.find((l) => l === s.lane && clear(l)) ?? SLANES.find(clear) ?? s.lane;
  const { f } = trackFrame(s, at);
  const v = SPLINE.run.catch;
  s.lat = laneOff(lane);
  s.up = 1.1;
  s.ps = at;
  return { pos: trackPoint(s, at, laneOff(lane), 1.1), vel: { x: f.x * v, y: 0, z: f.z * v }, yaw: Math.atan2(-f.x, -f.z) };
}

// ---- What it does --------------------------------------------------------------------------------------------------

/** The rails' erased pieces, from what it's erased. */
function setGaps(s: SplineState): void {
  const gone = s.hazards.filter((h) => h.kind === 'gap' && h.t >= SPLINE.gap.warn);
  s.lanes.forEach((rail, i) => {
    const mine: [number, number][] = [];
    for (const h of gone) {
      if (h.kind !== 'gap' || !h.lanes.includes(SLANES[i])) continue;
      const a = laneDist(rail, h.from), b = laneDist(rail, h.to);
      if (a <= b) mine.push([a, b]);
      else mine.push([a, Infinity], [0, b]); // (over its seam)
    }
    rail.gaps = mine.length ? mine : undefined;
  });
}

/** Where you are along the circuit, from where you were. */
function follow(s: SplineState, feet: Vec3, dt: number): void {
  const was = s.ps;
  for (let i = 0; i < 3; i++) {
    const { at, f, r } = trackFrame(s, s.ps);
    const dx = feet.x - at.x, dz = feet.z - at.z;
    s.lat = dx * r.x + dz * r.z;
    s.ps += Math.max(-6, Math.min(6, dx * f.x + dz * f.z));
  }
  s.up = feet.y - trackFrame(s, s.ps).at.y;
  s.lane = SLANES.reduce((a, l) => (Math.abs(laneOff(l) - s.lat) < Math.abs(laneOff(a) - s.lat) ? l : a), 0 as SLane);
  const v = (s.ps - was) / dt;
  if (Math.abs(v) < 60) s.speed += (v - s.speed) * (1 - Math.exp(-4 * dt));
}

const others = (l: SLane): SLane[] => SLANES.filter((k) => k !== l);
/** A rail to leave clear, one hop from this one (never this one). */
const nextClear = (l: SLane, rng: () => number): SLane => (l === 0 ? (rng() < 0.5 ? -1 : 1) : 0);

/** What it can say, each phase. */
const PHRASES: readonly string[][] = [
  ['knots', 'lashes', 'beams'],
  ['charge', 'knots', 'erase', 'beams', 'lashes'],
  ['charge2', 'weave', 'leap', 'beams', 'eraseLash'],
  ['weave', 'leap', 'knots'],
];
/** EX: its own phrases on top, a new one each phase. */
const EX_PHRASES: readonly string[][] = [
  ['zip', 'lashes', 'knots', 'beams'],
  ['crossfire', 'zip', 'charge', 'erase', 'weave'],
  ['hopscotch', 'crossfire', 'charge2', 'zip', 'weave'],
  ['hopscotch', 'zip', 'weave'],
];
/** How far apart the things it writes are. */
const spaced = (s: SplineState): number => SPLINE.spacing[s.phase] * (s.ex ? 0.92 : 1);

/** The next phrase, from `at` along the circuit: it says how far it goes, and how long it's held for. */
function phrase(b: Boss, what: string, at: number, rng: () => number, out: SplineOut): void {
  const s = b.spline!, gap = spaced(s);
  let end = at;
  let clear = s.lane;
  const row = (x: number) => {
    clear = nextClear(clear, rng);
    for (const l of others(clear)) s.hazards.push({ kind: 'knot', s: x, lane: l, t: 0, hp: SPLINE.knot.hp });
    end = x;
  };
  const lash = (x: number, high: boolean) => {
    s.hazards.push({ kind: 'lash', s: x, high, t: 0 });
    end = x;
  };
  switch (what) {
    case 'knots':
      for (let i = 0; i < 3; i++) row(at + i * gap);
      out.events.push('knots');
      break;
    case 'lashes': {
      const first = rng() < 0.5;
      for (let i = 0; i < 2 + Math.min(1, s.phase); i++) lash(at + i * (gap + 5), i % 2 === 0 ? first : !first);
      out.events.push('lash');
      break;
    }
    case 'weave':
      row(at);
      lash(at + gap + 3, rng() < 0.5);
      row(at + 2 * (gap + 3));
      lash(at + 3 * (gap + 3), rng() < 0.5);
      out.events.push('knots');
      break;
    case 'beams': {
      const n = 2 + (s.phase >= 1 ? 1 : 0), warn = SPLINE.beam.warn[s.phase], each = warn + SPLINE.beam.on + SPLINE.beam.rest;
      for (let i = 0; i < n; i++) s.hazards.push({ kind: 'beam', lanes: [], t: -0.2 - i * each, warn });
      s.hold = 0.2 + n * each;
      end = 0; // (it's the time that counts, not how far)
      break;
    }
    // --- EX's own ---
    // A zip: six rows, close: hop, hop, hop
    case 'zip':
      for (let i = 0; i < 6; i++) row(at + i * gap * 0.8);
      out.events.push('knots');
      break;
    // Beams along the rails, and lashes across them, at once
    case 'crossfire': {
      const warn = SPLINE.beam.warn[s.phase], each = warn + SPLINE.beam.on + SPLINE.beam.rest;
      for (let i = 0; i < 2; i++) s.hazards.push({ kind: 'beam', lanes: [], t: -0.2 - i * each, warn });
      s.hold = 0.2 + 2 * each;
      const first = rng() < 0.5;
      for (let i = 0; i < 2; i++) lash(at + (i + 0.5) * gap * 1.5, i % 2 === 0 ? first : !first);
      out.events.push('lash');
      break;
    }
    // A gap in all three, and a row the other side of it; and again
    case 'hopscotch':
      for (let i = 0; i < 2; i++) {
        const x = at + i * (gap * 2 + SPLINE.gap.leap);
        s.hazards.push({ kind: 'gap', lanes: [...SLANES], from: x, to: x + SPLINE.gap.leap, t: 0 });
        row(x + SPLINE.gap.leap + gap);
      }
      out.events.push('erase');
      break;
    case 'erase':
    case 'eraseLash':
      clear = nextClear(clear, rng);
      s.hazards.push({ kind: 'gap', lanes: others(clear), from: at, to: at + SPLINE.gap.long, t: 0 });
      if (what === 'eraseLash') lash(at + SPLINE.gap.long * 0.6, false);
      end = at + SPLINE.gap.long;
      out.events.push('erase');
      break;
    case 'leap':
      for (let i = 0; i < 2; i++) {
        const x = at + i * (gap + 14);
        s.hazards.push({ kind: 'gap', lanes: [...SLANES], from: x, to: x + SPLINE.gap.leap, t: 0 });
        end = x + SPLINE.gap.leap;
      }
      out.events.push('erase');
      break;
    case 'charge':
    case 'charge2':
      s.act = 'charge';
      s.t = 0;
      s.charge = { lane: s.lane, stage: 'mark', t: 0 };
      out.events.push('charge');
      end = 0;
      break;
  }
  s.nextAt = Math.max(s.nextAt, end);
}

/** How far ahead of you the next thing goes: clear of what's there, and with time to see it. */
const reachFrom = (s: SplineState): number => Math.max(s.nextAt + spaced(s), s.ps + Math.max(SPLINE.reach, s.speed * SPLINE.reachTime));

/** The next phrase from the bag (it says each before it says any again). */
function nextPhrase(s: SplineState, rng: () => number): string {
  if (!s.bag.length) {
    const says = (s.ex ? EX_PHRASES : PHRASES)[s.phase];
    s.bag = [...says];
    for (let i = s.bag.length - 1; i > 0; i--) {
      const j = Math.min(i, Math.floor(rng() * (i + 1)));
      [s.bag[i], s.bag[j]] = [s.bag[j], s.bag[i]];
    }
    // (a new phase opens with its new trick)
    const lead = says[0];
    s.bag = [...s.bag.filter((k) => k !== lead), lead];
  }
  return s.bag.pop()!;
}

/** It starts drawing its own line, from `s0`. */
function startLine(s: SplineState, s0: number, last: boolean, rng: () => number): void {
  const side: 1 | -1 = s.lane !== 0 ? s.lane : rng() < 0.5 ? -1 : 1; // (your side, if you're on one)
  const L = last ? SPLINE.last : SPLINE.line;
  const n = Math.round(L.len / 2);
  s.path = Array.from({ length: n + 1 }, (_, i) => {
    const u = (i / n) * L.len, k = lineShape(side, last, u);
    return trackPoint(s, s0 + u, k.lat, k.up);
  });
  const cum = cumulative(s.path);
  const place = (u: number) => {
    const i = Math.round((u / L.len) * n);
    return { s: cum[i], pos: { ...s.path[i] } };
  };
  s.nodes = L.nodes.map((u) => ({ ...place(u), alive: true }));
  const bars: [number, boolean][] = last ? [[96, false], [136, true], [176, false]] : s.phase === 0 ? [] : s.phase === 1 ? [[80, false]] : [[80, false], [110, true]];
  s.rail = { points: s.path.slice(0, 2), laid: true };
  s.line = { s0, side, last, drawn: 0, ridden: false, lashes: bars.map(([u, high]) => ({ ...place(u), high })) };
}
function endLine(s: SplineState): void {
  s.line = null;
  s.rail = null;
  s.nodes = [];
  s.path = [];
}

const go = (s: SplineState, act: SplineAct) => {
  s.act = act;
  s.t = 0;
};
/** Back to hunting you: its handles grown back. */
function hunt(s: SplineState): void {
  go(s, 'hunt');
  s.said = 0;
  s.handles = [SPLINE.handle.hp, SPLINE.handle.hp];
  s.nextAt = Math.max(s.nextAt, s.ps + 20);
}

export function stepSpline(b: Boss, dt: number, ctx: BossContext): SplineOut {
  const s = b.spline!;
  const out: SplineOut = { shots: [], events: [], gift: null };
  const S = SPLINE;
  if (b.mode === 'dormant' || b.mode === 'dead') return out;
  s.t += dt;

  if (b.mode === 'intro') {
    // It draws the whole circuit in the sky in front of you, round and back, and turns to look at you
    const k = s.cinematic ? smooth(0.9, S.introTime - 1.1, b.t) : 1;
    const was = s.drawn;
    s.drawn = Math.max(s.drawn, k);
    if (was < 1 && s.drawn >= 1) out.events.push('drawn');
    s.hd = (s.drawn < 1 ? s.drawn * LAP : 6) - s.ps;
    s.hup = s.drawn < 1 ? 1.4 : s.hup + (7 - s.hup) * Math.min(1, dt * 3);
    s.hlat = 0;
    s.head = trackPoint(s, s.ps + s.hd, s.hlat, s.hup);
    if (b.t >= S.introTime) {
      s.cinematic = false;
      s.drawn = 1;
      go(s, 'wait');
      setMode(b, 'idle');
    }
    return out;
  }

  follow(s, ctx.feet, dt);
  if (b.mode === 'dying') {
    // It's let go: it hangs where you went through it, coming apart, and falls
    s.hazards = [];
    setGaps(s);
    s.hup -= dt * 2.5 * b.t;
    s.head = trackPoint(s, s.ps + s.hd, s.hlat, s.hup);
    if (b.t > 0.8) endLine(s);
    s.hd -= s.speed * dt;
    if (b.t >= S.dyingTime) setMode(b, 'dead');
    return out;
  }

  // What it's drawn: it grows, burns, goes; gone once you're past it
  for (const h of s.hazards) {
    const t0 = h.t;
    h.t += dt;
    if (h.kind === 'beam') {
      if (t0 < 0 && h.t >= 0) {
        h.lanes = others(nextClear(s.lane, ctx.rng));
        out.events.push('beamWarn');
      }
      if (t0 < h.warn && h.t >= h.warn) out.events.push('beam');
    }
  }
  s.hazards = s.hazards.filter((h) => (h.kind === 'beam' ? h.t < h.warn + S.beam.on : s.ps < (h.kind === 'gap' ? h.to : h.s) + 12));
  setGaps(s);
  s.hold = Math.max(0, s.hold - dt);
  if (s.spurs && s.ps > 30) s.spurs = null; // (no way back)

  // Its line draws itself; miss it, or come off it, and it goes
  const L = s.line;
  if (L) {
    const len = L.last ? S.last.len : S.line.len;
    if (L.drawn < 1) {
      L.drawn = Math.min(1, L.drawn + dt / (L.last ? S.last.time : S.line.time));
      s.rail!.points = s.path.slice(0, Math.max(2, Math.ceil(L.drawn * s.path.length)));
      if (L.drawn >= 1) out.events.push('laid');
    }
    if (s.on === 'line') L.ridden = true;
    const off = L.ridden ? s.on === 'lane' : s.ps > L.s0 + (L.last ? S.last.on : S.line.on) + 14 && s.on === 'lane';
    if (off || s.ps > L.s0 + len + 4) {
      const all = s.nodes.every((n) => !n.alive);
      out.events.push(L.ridden ? 'faded' : 'missed');
      const last = L.last;
      endLine(s);
      s.nextAt = s.ps + 10;
      if (last) go(s, 'last');
      else if (all && b.hp > splineFloor(b)) {
        go(s, 'kink');
        out.events.push('kink');
      } else hunt(s);
    }
  }

  // Beaten down to the end of this phase (not halfway along a line): on to the next
  if (s.phase < 3 && b.hp <= splineFloor(b) && !s.line && s.act !== 'turn') {
    s.phase = (s.phase + 1) as 1 | 2 | 3;
    s.hazards = [];
    setGaps(s);
    s.bag = [];
    s.charge = null;
    s.hold = 0;
    s.nextAt = s.ps;
    go(s, 'turn');
    out.events.push(s.phase === 3 ? 'last' : 'phase');
    out.gift = trackPoint(s, s.ps + Math.max(30, s.speed * 1.6), laneOff(s.lane), 1.1);
  }

  let want = { d: S.lead, lat: Math.sin(b.t * 0.9) * 2, up: S.height + Math.sin(b.t * 1.7) * 0.5 };
  let ease = 3.2;
  let reach: [number, number] = [-S.handle.out, S.handle.out];
  switch (s.act) {
    case 'wait': {
      // It's waiting for you to get on
      want = { d: 8 - s.ps, lat: 0, up: 6 + Math.sin(b.t * 2) * 0.6 };
      if (s.on) {
        s.nextAt = 0;
        out.events.push('aboard');
        hunt(s);
        break;
      }
      s.volley -= dt;
      if (s.volley <= 0) {
        s.volley = S.every;
        const d = { x: ctx.chest.x - s.head.x, y: ctx.chest.y - s.head.y, z: ctx.chest.z - s.head.z }, l = Math.hypot(d.x, d.y, d.z) || 1;
        out.shots.push({ pos: { ...s.head }, vel: { x: (d.x / l) * S.shotSpeed, y: (d.y / l) * S.shotSpeed, z: (d.z / l) * S.shotSpeed }, life: ENEMY_SHOT.life * 2.5, look: 'orb', damage: S.shotDamage });
      }
      break;
    }
    case 'hunt': {
      const beam = s.hazards.find((h) => h.kind === 'beam' && h.t >= 0);
      if (beam?.kind === 'beam') {
        // Its handles out over the two it's burning
        want.lat = 0;
        reach = [laneOff(beam.lanes[0]) - s.hlat, laneOff(beam.lanes[1]) - s.hlat];
      }
      const quiet = s.hold <= 0 && s.ps > s.nextAt - 4;
      const bare = s.handles[0] <= 0 && s.handles[1] <= 0;
      if (quiet && (bare || s.said >= S.phrases[s.phase])) {
        go(s, 'draw');
        startLine(s, s.ps + Math.max(S.line.ahead, s.speed * 2.8), false, ctx.rng);
        if (bare) out.events.push('bare');
      } else if (s.hold <= 0 && s.ps > s.nextAt - 26 && !bare && s.said < S.phrases[s.phase]) {
        s.said++;
        const what = nextPhrase(s, ctx.rng);
        // (a charge, or its handles, want the rails to themselves)
        if ((what === 'beams' || what === 'crossfire' || what.startsWith('charge')) && s.ps < s.nextAt + 1) {
          s.bag.push(what);
          s.said--;
        } else phrase(b, what, reachFrom(s), ctx.rng, out);
      }
      break;
    }
    case 'charge': {
      const c = s.charge!, C = S.charge;
      c.t += dt;
      ease = 0; // (it moves itself)
      const slide = (d: number, lat: number, h: number, k: number) => {
        const e = 1 - Math.exp(-k * dt);
        s.hd += (d - s.hd) * e;
        s.hlat += (lat - s.hlat) * e;
        s.hup += (h - s.hup) * e;
      };
      const next = (stage: typeof c.stage) => {
        c.stage = stage;
        c.t = 0;
      };
      if (c.stage === 'mark') {
        slide(C.from, laneOff(c.lane), 1.3, 4);
        if (c.t >= C.mark) next('run');
      } else if (c.stage === 'run') {
        s.hd -= (C.speed + s.speed) * dt;
        slide(s.hd, laneOff(c.lane), 1.2, 9);
        if (s.hd < 4 && s.hd + (C.speed + s.speed) * dt >= 4) out.events.push('pass');
        if (s.hd < -C.body - 8) {
          if (s.phase >= 2) {
            // ...and back from behind you, down whichever rail you're on now
            c.lane = s.lane;
            s.hd = -C.behind;
            out.events.push('overtake');
            next('mark2');
          } else next('back');
        }
      } else if (c.stage === 'mark2') {
        slide(-C.behind, laneOff(c.lane), 1.2, 9);
        if (c.t >= C.mark) next('overtake');
      } else if (c.stage === 'overtake') {
        s.hd += C.catchUp * dt;
        slide(s.hd, laneOff(c.lane), 1.2, 9);
        if (s.hd > C.body + 6) next('back');
      } else {
        // Up and over you, to its place ahead
        slide(S.lead, 0, s.hd < 8 ? 9 : S.height, 3);
        if (c.t > 1.3) {
          s.charge = null;
          s.nextAt = s.ps;
          go(s, 'hunt');
        }
      }
      break;
    }
    case 'draw':
    case 'last': {
      const l = s.line;
      if (l) {
        // At the front of its line, drawing it; then at its end, watching you come
        const len = l.last ? S.last.len : S.line.len;
        const u = l.drawn * len, k = lineShape(l.side, l.last, u);
        want = { d: l.s0 + u - s.ps + (l.last ? 0 : 5), lat: k.lat, up: k.up + (l.last ? 1.1 : 2.6) };
        ease = 14;
        break;
      }
      if (s.act === 'draw') break;
      // The last line wants half a lap to itself: from just past where the circuit crosses itself
      const start = CROSS + 12 + Math.ceil((s.ps + 70 - CROSS - 12) / (LAP / 2)) * (LAP / 2);
      if (start - s.ps < 96) startLine(s, start, true, ctx.rng);
      else if (s.ps > s.nextAt - 20 && reachFrom(s) + 125 < start) phrase(b, nextPhrase(s, ctx.rng), reachFrom(s), ctx.rng, out);
      break;
    }
    case 'kink': {
      const K = S.kink;
      // Boost and you close on it (near enough for the blade)
      const near = K.lead - (K.lead - K.close) * clamp01((s.speed - 20) / 8);
      want = { d: near, lat: Math.sin(s.t * 2.1) * 1.1, up: K.height + Math.sin(s.t * 5) * 0.2 };
      ease = 6;
      if (s.t >= K.time) {
        out.events.push('unkink');
        hunt(s);
      }
      break;
    }
    case 'turn':
      want = { d: 15, lat: Math.sin(s.t * 6) * 3, up: 5.5 + Math.cos(s.t * 6) * 1.5 };
      ease = 5;
      if (s.t >= S.turnTime) {
        if (s.phase === 3) {
          s.nextAt = s.ps;
          go(s, 'last');
        } else hunt(s);
      }
      break;
  }
  if (ease) {
    const e = 1 - Math.exp(-ease * dt);
    s.hd += (want.d - s.hd) * e;
    s.hlat += (want.lat - s.hlat) * e;
    s.hup += (want.up - s.hup) * e;
  }
  for (const i of [0, 1] as const) s.reach[i] += (reach[i] - s.reach[i]) * (1 - Math.exp(-9 * dt));
  s.head = trackPoint(s, s.ps + s.hd, s.hlat, s.hup);
  return out;
}
