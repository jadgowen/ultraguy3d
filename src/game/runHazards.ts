// A grind run's moving hazards (round 179: the night line, src/levels/nightline.ts), and the route it's laid along.
//  - An oncoming train: waits on a rail till you come near, then comes down it at you (along the rail, back
//    toward its start). Ride into it and you crash (once: then it's past you). Hop off its rail.
//  - A sweeper: a gate across the rails that slides from side to side. Be on a rail it isn't over as you pass it.
//  - A laser: a red beam across one rail, on and off (it flickers before it comes on). Pass it when it's off, or
//    be on another rail.
//  - A culled rail: a piece of rail that flickers out as you come near, then it's gone. Be on another.
// All of it's a pure function of when it woke (trains, culled rails) and the time (sweepers, lasers): the sim keeps
// when each woke, and the renderer draws them from the same functions.
import type { Box, Vec3 } from './collision';
import { type Rail, railAt, railLength, nearestOnRail } from './grind';

/** A point on the line, facing along it: `f` forward, `r` to your right (flat). `at` is the middle rail's top. */
export interface Frame {
  at: Vec3;
  f: { x: number; z: number };
  r: { x: number; z: number };
}

export type RunHazard =
  | { kind: 'train'; rail: Rail; from: number; len: number; speed: number; wake: Vec3; wakeDist: number }
  | { kind: 'sweep'; frame: Frame; centre: number; reach: number; period: number; phase: number }
  | { kind: 'laser'; frame: Frame; lat: number; period: number; on: number; phase: number }
  | { kind: 'cull'; rail: Rail; wake: Vec3; wakeDist: number };

/**
 * Sizes and times: a train's half width and height (and each car's length); a sweeper's half width (a rail's
 * width, and some), height, depth; a laser's half width, how low and high it reaches over the rail, and how long it
 * flickers before it comes on; how long a culled rail flickers before it's gone.
 */
export const HAZARD = {
  trainHalf: 1.4,
  trainTall: 3.4,
  car: 11.5,
  sweepHalf: 1.3,
  sweepTall: 3.2,
  sweepDepth: 0.45,
  laserHalf: 1.5,
  laserLo: 0.1,
  laserHi: 2.8,
  laserWarn: 0.4,
  cullFlicker: 0.9,
};

/** A train's head, along its rail (s), `woke` seconds ago it started; null till it's woken, or once it's off the start. */
export function trainHead(h: Extract<RunHazard, { kind: 'train' }>, woke: number | undefined, time: number): number | null {
  if (woke === undefined) return h.from;
  const s = h.from - h.speed * (time - woke);
  return s + h.len < 0 ? null : s;
}

/** A sweeper's gate, across the line from the middle rail (m: + to your right). */
export function sweepLat(h: Extract<RunHazard, { kind: 'sweep' }>, time: number): number {
  return h.centre + h.reach * Math.sin(((time + h.phase) / h.period) * Math.PI * 2);
}

/** A laser: off, flickering (about to come on), or on. */
export function laserState(h: Extract<RunHazard, { kind: 'laser' }>, time: number): 'off' | 'warn' | 'on' {
  const t = (((time + h.phase) % h.period) + h.period) % h.period;
  if (t < h.on) return 'on';
  return t > h.period - HAZARD.laserWarn ? 'warn' : 'off';
}

/** A culled rail: there, flickering (going), or gone. */
export function cullState(woke: number | undefined, time: number): 'there' | 'going' | 'gone' {
  if (woke === undefined) return 'there';
  return time - woke < HAZARD.cullFlicker ? 'going' : 'gone';
}

/** Where `p` is from a frame: along it, across it (+ right), up from its rail. */
export function inFrame(fr: Frame, p: Vec3): { along: number; lat: number; up: number } {
  const dx = p.x - fr.at.x, dz = p.z - fr.at.z;
  return { along: dx * fr.f.x + dz * fr.f.z, lat: dx * fr.r.x + dz * fr.r.z, up: p.y - fr.at.y };
}

/** Does it hit you (your body's box, at `pos` your feet)? */
export function hazardHits(h: RunHazard, woke: number | undefined, time: number, pos: Vec3, body: Box): boolean {
  const lo = body.min.y - pos.y, hi = body.max.y - pos.y, half = (body.max.x - body.min.x) / 2;
  if (h.kind === 'train') {
    const head = trainHead(h, woke, time);
    if (head === null) return false;
    const n = nearestOnRail(h.rail, pos);
    if (n.flat > HAZARD.trainHalf + half || n.s < head - 0.6 || n.s > Math.min(railLength(h.rail), head + h.len)) return false;
    const up = pos.y - n.pos.y;
    return up + hi > -0.4 && up + lo < HAZARD.trainTall;
  }
  if (h.kind === 'sweep') {
    const q = inFrame(h.frame, pos);
    if (Math.abs(q.along) > HAZARD.sweepDepth + half || Math.abs(q.lat - sweepLat(h, time)) > HAZARD.sweepHalf + half) return false;
    return q.up + hi > 0 && q.up + lo < HAZARD.sweepTall;
  }
  if (h.kind === 'laser') {
    if (laserState(h, time) !== 'on') return false;
    const q = inFrame(h.frame, pos);
    if (Math.abs(q.along) > 0.3 + half || Math.abs(q.lat - h.lat) > HAZARD.laserHalf) return false;
    return q.up + hi > HAZARD.laserLo && q.up + lo < HAZARD.laserHi;
  }
  return false;
}

/** Where a train's cars are now: each car's middle and which way it faces (for drawing). */
export function trainCars(h: Extract<RunHazard, { kind: 'train' }>, head: number): { pos: Vec3; tan: Vec3 }[] {
  const out: { pos: Vec3; tan: Vec3 }[] = [];
  const L = railLength(h.rail);
  for (let s = head; s < head + h.len - 1; s += HAZARD.car + 1) {
    const mid = s + HAZARD.car / 2;
    if (mid < 0 || mid > L) continue;
    const { pos, tan } = railAt(h.rail, mid);
    out.push({ pos, tan });
  }
  return out;
}

// ---- The route -----------------------------------------------------------------------------------------------------

/** A piece of the route: `len` metres, turning `turn` radians to the right over it (0: straight). */
export interface Leg {
  len: number;
  turn?: number;
}

/**
 * A route across the city, from a start point and heading (yaw: 0 north, -z), turning as its legs say. Sampled
 * every half metre: `at(s)` is where it is s metres along, and which way it faces then.
 */
export class Route {
  private readonly xs: number[] = [];
  private readonly zs: number[] = [];
  private readonly hs: number[] = [];
  readonly length: number;
  private static readonly STEP = 0.5;

  constructor(x: number, z: number, yaw: number, legs: readonly Leg[]) {
    let h = yaw;
    this.xs.push(x);
    this.zs.push(z);
    this.hs.push(h);
    let total = 0;
    for (const leg of legs) {
      const n = Math.max(1, Math.round(leg.len / Route.STEP));
      const ds = leg.len / n, dh = -(leg.turn ?? 0) / n;
      for (let i = 0; i < n; i++) {
        // (the heading halfway through the step: a turn's arc, near enough)
        const hm = h + dh / 2;
        x += -Math.sin(hm) * ds;
        z += -Math.cos(hm) * ds;
        h += dh;
        this.xs.push(x);
        this.zs.push(z);
        this.hs.push(h);
      }
      total += leg.len;
    }
    this.length = total;
  }

  at(s: number): { x: number; z: number; yaw: number; f: { x: number; z: number }; r: { x: number; z: number } } {
    const k = Math.max(0, Math.min(this.xs.length - 1.000001, s / Route.STEP));
    const i = Math.floor(k), t = k - i;
    const x = this.xs[i] + (this.xs[i + 1] - this.xs[i]) * t;
    const z = this.zs[i] + (this.zs[i + 1] - this.zs[i]) * t;
    const yaw = this.hs[i] + (this.hs[i + 1] - this.hs[i]) * t;
    // Past either end: straight on
    const over = s < 0 ? s : s > this.length ? s - this.length : 0;
    const f = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
    return { x: x + f.x * over, z: z + f.z * over, yaw, f, r: { x: -f.z, z: f.x } };
  }
}
