// POINT OF VIEW's second half (src/levels/vantage.ts): five more ways of seeing that turn out to be true. All pure
// (the sim steps them: updateIllusion in src/game/sim.ts; src/render/illusion.ts draws them):
//  - Toys (the Studio): blocks that are as big as they look. Pick one up and it stays exactly the size it is to your
//    eye, however far off you're looking; let go, and it's really there, really that big. So look at a far wall with
//    a little one and it's a great one; pick a great one up from a long way off, look at your feet, and it's a pebble.
//    They sit on marks that want something big enough (a mark opens something, for good).
//  - Models (the Life Class): artists' wooden mannequins. They only move when you're not looking, and then they come
//    for you. Hold one still on its mark with your eyes and it takes up its pose there; all posed, the gate opens.
//  - The endless stair: up it goes for ever (a storey up, and you're a storey down again; every one's the same). The
//    way up is down.
//  - The glass: a pane in a frame, going on ahead of you over the void. What you've seen through it is there, for a
//    couple of seconds. Keep looking, and keep up.
//  - The fold: a road that's folded away behind you, piece by piece, with VANTAGE over it.
import { type Body, type Box, type Vec3, boxesOverlap, moveAndCollide, rayVsBox } from './collision';

const mid = (b: Box): Vec3 => ({ x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 });
const inside = (b: Box, p: Vec3): boolean => p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z;

// ---------------------------------------------------------------- toys: as big as they look

export interface ToySpec {
  id: string;
  /** Where it stands to start with (the middle of its underside), and how big. */
  at: Vec3;
  size: number;
  colour: string;
  /** The room it belongs to: out of it (or down the void), it's back where it started. */
  room: Box;
  /** Where you need it: be in here a while with it somewhere else, and it comes home (you can't be stuck without it). */
  needs?: Box;
}
/** A mark on the floor that wants a toy on it at least so big. Then `opens` is gone (a gate), or there (a bridge). */
export interface ToyMark {
  box: Box;
  size: number;
  opens: string;
  bridge?: boolean;
}

export const TOY = {
  /** How big they get, and how small. */
  least: 0.32,
  most: 7,
  /** The biggest it can look and still be picked up (size over distance): any nearer and it's a wall. */
  ratio: 0.72,
  /** How far off you can pick one up; how far off your look it can be (radians, on top of its own size). */
  reach: 70,
  cone: 0.045,
  /** How near and far it's held. */
  near: 0.85,
  far: 60,
  gravity: 26,
  /** Without it this long, where you need it (`needs`): it comes home. */
  miss: 5,
};

export interface Toy {
  spec: ToySpec;
  size: number;
  box: Box;
  held: boolean;
  /** Its size over its distance, while it's held: that's what never changes. */
  ratio: number;
  /** Somewhere it could go, from where you're looking now. */
  fits: boolean;
  vy: number;
  resting: boolean;
  /** How long you've been without it, where you need it. */
  missed: number;
}

const cube = (at: Vec3, size: number): Box => ({ min: { x: at.x - size / 2, y: at.y, z: at.z - size / 2 }, max: { x: at.x + size / 2, y: at.y + size, z: at.z + size / 2 } });
const putBox = (b: Box, c: Vec3, size: number): void => {
  for (const k of ['x', 'y', 'z'] as const) { b.min[k] = c[k] - size / 2; b.max[k] = c[k] + size / 2; }
};

export function createToy(spec: ToySpec): Toy {
  return { spec, size: spec.size, box: cube(spec.at, spec.size), held: false, ratio: 0, fits: true, vy: 0, resting: true, missed: 0 };
}
export const toyMid = (t: Toy): Vec3 => mid(t.box);

/** The toy you'd pick up from here (nearest your look, nothing in the way), and whether it's too big to. */
export function toyAt(toys: readonly Toy[], eye: Vec3, look: Vec3, solids: readonly Box[]): { toy: Toy; tooBig: boolean } | null {
  let best: Toy | null = null, bestA = Infinity;
  for (const t of toys) {
    if (t.held) continue;
    const c = toyMid(t), dx = c.x - eye.x, dy = c.y - eye.y, dz = c.z - eye.z, d = Math.hypot(dx, dy, dz);
    if (d > TOY.reach || d < 0.01) continue;
    const off = Math.acos(Math.min(1, (dx * look.x + dy * look.y + dz * look.z) / d)) - Math.atan((t.size * 0.6) / d);
    if (off > TOY.cone || off >= bestA) continue;
    const dir = { x: dx / d, y: dy / d, z: dz / d };
    const own = rayVsBox(eye, dir, t.box, d) ?? d;
    if (solids.some((s) => s !== t.box && (rayVsBox(eye, dir, s, d) ?? Infinity) < own - 0.05)) continue;
    best = t;
    bestA = off;
  }
  if (!best) return null;
  const c = toyMid(best);
  return { toy: best, tooBig: best.size / Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) > TOY.ratio };
}

export function grabToy(t: Toy, eye: Vec3): void {
  const c = toyMid(t);
  t.ratio = t.size / Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z);
  t.held = true;
  t.resting = false;
  t.vy = 0;
}

/** Held: as far off along your look as it'll go before it touches something, growing as it goes (so to your eye it
 *  never changes). `you`: your own box (it can't be put down in you). */
export function holdToy(t: Toy, eye: Vec3, look: Vec3, solids: readonly Box[], you: Box): void {
  const at = (d: number): Vec3 => ({ x: eye.x + look.x * d, y: eye.y + look.y * d, z: eye.z + look.z * d });
  const probe: Box = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } };
  let d = TOY.near, good = 0;
  const far = Math.min(TOY.far, TOY.most / t.ratio);
  while (d <= far) {
    putBox(probe, at(d), t.ratio * d);
    if (solids.some((s) => s !== t.box && boxesOverlap(probe, s))) break;
    if (!boxesOverlap(probe, you)) good = d;
    d += Math.max(0.04, d * 0.012);
  }
  t.fits = good > 0;
  const k = good || TOY.near;
  t.size = Math.max(TOY.least, t.ratio * k);
  putBox(t.box, at(k), t.size);
}

function toyHome(t: Toy): void {
  const home = cube(t.spec.at, t.spec.size);
  Object.assign(t.box.min, home.min);
  Object.assign(t.box.max, home.max);
  Object.assign(t, { size: t.spec.size, vy: 0, resting: true, missed: 0 });
}

/** One step, let go of: down till it's on something. 'land' as it lands; 'lost' if it's gone (and it's back home). */
export function stepToy(t: Toy, dt: number, solids: readonly Box[], you: Box): 'land' | 'lost' | null {
  if (t.held) return null;
  const c = toyMid(t);
  if (!inside(t.spec.room, c)) {
    toyHome(t);
    return 'lost';
  }
  const n = t.spec.needs;
  if (n) {
    t.missed = inside(n, { x: (you.min.x + you.max.x) / 2, y: you.min.y + 0.5, z: (you.min.z + you.max.z) / 2 }) && !inside(n, c) ? t.missed + dt : 0;
    if (t.missed > TOY.miss) {
      toyHome(t);
      return 'lost';
    }
  }
  t.vy = Math.max(-26, t.vy - TOY.gravity * dt);
  let fall = t.vy * dt;
  for (const s of [...solids, you]) {
    if (s === t.box || s.max.x <= t.box.min.x || s.min.x >= t.box.max.x || s.max.z <= t.box.min.z || s.min.z >= t.box.max.z) continue;
    if (s.max.y <= t.box.min.y + 0.02) fall = Math.max(fall, s.max.y - t.box.min.y);
  }
  const stopped = fall > t.vy * dt + 1e-9;
  t.box.min.y += fall;
  t.box.max.y += fall;
  const was = t.resting, hard = t.vy < -1.5;
  t.resting = stopped;
  if (stopped) t.vy = 0;
  return stopped && !was && hard ? 'land' : null;
}

/** On a mark: 'light' (too small), 'set' (that'll do), or null (not on it). */
export function onMark(m: ToyMark, t: Toy): 'set' | 'light' | null {
  if (t.held || !t.resting) return null;
  const b = t.box;
  if (b.max.x < m.box.min.x || b.min.x > m.box.max.x || b.max.z < m.box.min.z || b.min.z > m.box.max.z || Math.abs(b.min.y - m.box.max.y) > 0.4) return null;
  return t.size >= m.size ? 'set' : 'light';
}

// ---------------------------------------------------------------- models: only when you're not looking

export interface ModelSpec {
  at: Vec3;
  yaw: number;
  /** Where it can go: it stops at the edge of it. */
  roam: Box;
  /** It wakes once you're past here (along -z); else as soon as you're in its room. */
  past?: number;
}
/** Where one has to be stood, still, looked at. All of a gate's done: it's gone. */
export interface PoseMark {
  at: Vec3;
  gate: string;
}

export const MODEL = {
  body: { lo: { x: -0.36, y: 0, z: -0.36 }, hi: { x: 0.36, y: 1.8, z: 0.36 } } as Body,
  speed: 6.2,
  /** In the avenue (`past`): faster than you run. */
  chase: 8.4,
  /** How far off your look it can be and still be seen (radians). */
  seen: 0.82,
  /** What it does to you, how near, and how long it stands there afterwards. */
  damage: 9,
  reach: 1.05,
  rest: 1.4,
  /** On its mark: how near its middle, and how long you hold it there with your eyes. */
  mark: 1.15,
  pose: 0.7,
};

export interface Model {
  spec: ModelSpec;
  pos: Vec3;
  yaw: number;
  box: Box;
  awake: boolean;
  watched: boolean;
  /** How far through a stride it is (for its legs), and a pose for each time it's stopped. */
  stride: number;
  pose: number;
  rest: number;
  /** The mark it's on, how long it's been held there, and whether it's posed (for good). */
  mark: number;
  held: number;
  set: boolean;
}

export function createModel(spec: ModelSpec): Model {
  const m: Model = { spec, pos: { ...spec.at }, yaw: spec.yaw, box: { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } }, awake: false, watched: true, stride: 0, pose: 0, rest: 0, mark: -1, held: 0, set: false };
  boxModel(m);
  return m;
}
function boxModel(m: Model): void {
  for (const k of ['x', 'y', 'z'] as const) { m.box.min[k] = m.pos[k] + MODEL.body.lo[k]; m.box.max[k] = m.pos[k] + MODEL.body.hi[k]; }
}

/** Looking at it (any of it, near enough to your look), with nothing in the way (`clear`). */
export function watching(m: Model, eye: Vec3, look: Vec3, clear: (a: Vec3, b: Vec3) => boolean): boolean {
  const flat = Math.hypot(look.x, look.z);
  return [0.3, 1, 1.65].some((h) => {
    const dx = m.pos.x - eye.x, dy = m.pos.y + h - eye.y, dz = m.pos.z - eye.z, d = Math.hypot(dx, dy, dz) || 1;
    // (looking well down or up, it's what's in front of you across the floor that counts as well)
    const cos = (dx * look.x + dy * look.y + dz * look.z) / d;
    if (cos < Math.cos(MODEL.seen) || (flat < 0.2 && d > 4)) return false;
    return clear(eye, { x: m.pos.x, y: m.pos.y + h, z: m.pos.z });
  });
}

/** One step: 'step' (a footfall), 'touch' (it's got you), 'set' (posed on its mark). */
export function stepModel(m: Model, dt: number, you: Vec3, watched: boolean, marks: readonly (PoseMark & { done: boolean })[], solids: readonly Box[]): 'step' | 'touch' | 'set' | 'woke' | null {
  if (m.set) return null;
  const r = m.spec.roam;
  let out: 'woke' | null = null;
  if (!m.awake) {
    if (!(you.x > r.min.x && you.x < r.max.x && you.z > r.min.z && you.z < r.max.z && Math.abs(you.y - m.pos.y) < 4) || (m.spec.past !== undefined && you.z > m.spec.past)) return null;
    m.awake = true;
    out = 'woke';
  }
  if (watched && !m.watched) m.pose++;
  m.watched = watched;
  m.rest = Math.max(0, m.rest - dt);
  if (watched) {
    // Held still: on a mark?
    const i = marks.findIndex((k) => !k.done && Math.hypot(k.at.x - m.pos.x, k.at.z - m.pos.z) < MODEL.mark && Math.abs(k.at.y - m.pos.y) < 1);
    m.held = i >= 0 && i === m.mark ? m.held + dt : 0;
    m.mark = i;
    if (i >= 0 && m.held >= MODEL.pose) {
      m.set = true;
      m.pos.x = marks[i].at.x;
      m.pos.z = marks[i].at.z;
      boxModel(m);
      return 'set';
    }
    return out;
  }
  m.held = 0;
  if (m.rest > 0) return out;
  const dx = you.x - m.pos.x, dz = you.z - m.pos.z, d = Math.hypot(dx, dz);
  m.yaw = Math.atan2(-dx, -dz);
  if (d < MODEL.reach) {
    if (Math.abs(you.y - m.pos.y) > 1.7) return out;
    m.rest = MODEL.rest;
    return 'touch';
  }
  const v = Math.min((m.spec.past !== undefined ? MODEL.chase : MODEL.speed) * dt, d - MODEL.reach * 0.8);
  moveAndCollide(m.pos, MODEL.body, { x: (dx / d) * v, y: 0, z: (dz / d) * v }, solids.filter((s) => s !== m.box));
  m.pos.x = Math.max(r.min.x + 0.4, Math.min(r.max.x - 0.4, m.pos.x));
  m.pos.z = Math.max(r.min.z + 0.4, Math.min(r.max.z - 0.4, m.pos.z));
  boxModel(m);
  const was = Math.floor(m.stride / 1.1);
  m.stride += v;
  return out ?? (Math.floor(m.stride / 1.1) !== was ? 'step' : null);
}

// ---------------------------------------------------------------- the endless stair

export interface StairSpec {
  /** The shaft; its corners where you're carried, and a storey's height. Up past `up.y` in `up.box`: down a storey.
   *  Down past `down.y` in `down.box`: up `down.storeys`, and the way out's below you. */
  storey: number;
  up: { box: Box };
  down: { box: Box; storeys: number };
}
export function climbStair(s: StairSpec, p: Vec3): { by: number; out: boolean } | null {
  if (inside(s.up.box, p)) return { by: -s.storey, out: false };
  if (inside(s.down.box, p)) return { by: s.storey * s.down.storeys, out: true };
  return null;
}

// ---------------------------------------------------------------- the glass

export interface GlassSpec {
  /** Over the void: it goes on ahead of you once you're here. */
  area: Box;
  /** Where it starts and where it stops (along -z), and its middle's height over the stones. */
  z0: number;
  z1: number;
  y: number;
  stones: Box[];
  group: string;
}
export const GLASS = {
  w: 6.4,
  h: 4.4,
  /** How fast it goes, and how far ahead of you it'll get before it waits. */
  speed: 5,
  ahead: 10.5,
  /** It's pushed along, if you get this near; and how far past itself it shows you. */
  near: 4.4,
  sees: 9.5,
  /** How long what you've seen through it lasts. */
  lasts: 2.3,
};
export interface Glass {
  spec: GlassSpec;
  on: boolean;
  pos: Vec3;
  /** Seconds each stone has left (0: not there). */
  left: number[];
}
export const createGlass = (spec: GlassSpec): Glass => ({ spec, on: false, pos: glassAt(spec, spec.z0), left: spec.stones.map(() => 0) });

/** Where it hangs, this far along: over whichever stones it's going by. */
export function glassAt(spec: GlassSpec, z: number): Vec3 {
  let a = mid(spec.stones[0]), b = a;
  for (const s of spec.stones) {
    const c = mid(s);
    b = c;
    if (c.z < z) break;
    a = c;
  }
  const k = a.z === b.z ? 0 : Math.max(0, Math.min(1, (a.z - z) / (a.z - b.z)));
  return { x: a.x + (b.x - a.x) * k, y: spec.y + (a.y + (b.y - a.y) * k), z };
}
/** Is this point seen through the pane from here (you on the near side, it on the far side)? */
export function throughGlass(g: Glass, eye: Vec3, look: Vec3, p: Vec3): boolean {
  const q = g.pos;
  if (eye.z <= q.z || p.z >= q.z || p.z < q.z - GLASS.sees) return false;
  // (and you're looking that way: it's in the picture)
  const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z;
  if ((dx * look.x + dy * look.y + dz * look.z) / Math.hypot(dx, dy, dz) < 0.72) return false;
  const k = (eye.z - q.z) / (eye.z - p.z);
  const x = eye.x + (p.x - eye.x) * k, y = eye.y + (p.y - eye.y) * k;
  return Math.abs(x - q.x) < GLASS.w / 2 + 0.25 && Math.abs(y - q.y) < GLASS.h / 2 + 0.25;
}
/** One step: which stones came (true) or went (false). */
export function stepGlass(g: Glass, dt: number, feet: Vec3, eye: Vec3, look: Vec3): { i: number; on: boolean }[] {
  const s = g.spec, out: { i: number; on: boolean }[] = [];
  if (!g.on && inside(s.area, feet)) g.on = true;
  if (!g.on) return out;
  const z = g.pos.z - feet.z > -GLASS.ahead ? Math.max(s.z1, Math.min(g.pos.z - GLASS.speed * dt, feet.z - GLASS.near)) : g.pos.z;
  g.pos = glassAt(s, z);
  s.stones.forEach((b, i) => {
    const seen = throughGlass(g, eye, look, mid(b)) || throughGlass(g, eye, look, { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: b.max.z });
    const was = g.left[i];
    g.left[i] = seen ? GLASS.lasts : Math.max(0, was - dt);
    if (was === 0 && seen) out.push({ i, on: true });
    if (was > 0 && g.left[i] === 0) out.push({ i, on: false });
  });
  return out;
}

// ---------------------------------------------------------------- the fold

export interface FoldSpec {
  /** Go in here and it starts. */
  area: Box;
  /** The road, a piece at a time: each its own group (`${group}${i}`), folded away once the fold's past its near end. */
  pieces: Box[];
  group: string;
  /** What VANTAGE drops on it as you come: where. */
  strikes: Vec3[];
  end: number;
}
export const FOLD = {
  speed: 6.1,
  /** It starts this far behind you, and won't let you get further ahead than `most`. */
  lead: 9,
  most: 17,
  strike: { sight: 13, warn: 0.85, radius: 1.9, show: 0.45, damage: 9 },
};
export interface Fold {
  spec: FoldSpec;
  on: boolean;
  z: number;
  gone: number;
  /** Each strike: seconds till it falls (null: not yet), and after it, how long it shows. */
  strikes: { at: Vec3; t: number | null; hit: boolean }[];
}
export const createFold = (spec: FoldSpec): Fold => ({ spec, on: false, z: Infinity, gone: 0, strikes: spec.strikes.map((at) => ({ at, t: null, hit: false })) });

export interface FoldOut {
  started: boolean;
  folded: number[];
  aimed: Vec3[];
  fell: Vec3[];
  hit: Vec3 | null;
}
export function stepFold(f: Fold, dt: number, feet: Vec3): FoldOut {
  const out: FoldOut = { started: false, folded: [], aimed: [], fell: [], hit: null };
  if (!f.on) {
    if (!inside(f.spec.area, feet) || f.gone) return out;
    f.on = true;
    f.z = feet.z + FOLD.lead;
    out.started = true;
  }
  if (feet.z > f.spec.end) f.z = Math.min(f.z - FOLD.speed * dt, feet.z + FOLD.most);
  else f.z -= FOLD.speed * 2 * dt;
  while (f.gone < f.spec.pieces.length && f.spec.pieces[f.gone].min.z > f.z) out.folded.push(f.gone++);
  for (const s of f.strikes) {
    if (s.t === null) {
      if (feet.z - s.at.z < FOLD.strike.sight && feet.z > s.at.z) { s.t = FOLD.strike.warn; out.aimed.push(s.at); }
      continue;
    }
    const was = s.t;
    s.t -= dt;
    if (was > 0 && s.t <= 0) out.fell.push(s.at);
    if (!s.hit && s.t <= 0 && s.t > -0.2 && Math.hypot(feet.x - s.at.x, feet.z - s.at.z) < FOLD.strike.radius && Math.abs(feet.y - s.at.y) < 3) { s.hit = true; out.hit = s.at; }
  }
  return out;
}

export interface IllusionSpec {
  toys: ToySpec[];
  marks: ToyMark[];
  models: ModelSpec[];
  poses: PoseMark[];
  stair: StairSpec;
  glass: GlassSpec;
  fold: FoldSpec;
}
