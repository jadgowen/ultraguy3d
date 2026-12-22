// CLIP's sheets (Mission 7: NEAR PLANE): the edge of the world, thin as glass, and you can see it. On one side of a
// sheet the world's drawn; on the other it isn't, and what's there instead is the wireframe under it. A block of the
// drawn world stands only on the drawn side, one of the undrawn world only on the other, and one the sheet's part-way
// through is cut at it. A sheet either sweeps (to and fro, resting at each end) or has a handle: shoot that and the
// sheet's shoved along, and the world draws itself out behind it; leave it be and it creeps back.
// Pure: the sim keeps them and cuts its solids with them; src/render/sheets.ts cuts what's drawn the same way.
import type { Box, Vec3 } from './collision';

export type Axis = 'x' | 'y' | 'z';

export interface SheetSpec {
  id: string;
  /** What it's square to, and which way the drawn world is from it (1: up the axis). */
  axis: Axis;
  sign: 1 | -1;
  /** Where it starts (and creeps back to), and as far as it goes. */
  from: number;
  to: number;
  /** To and fro: seconds over, seconds resting at each end. */
  sweep?: { over: number; rest: number; phase?: number };
  /** Shoved by its handle: how far a bolt sends it (m), how fast it creeps back (m/s). */
  push?: { step: number; back: number };
  /** Going round a tower (a flat one): its handle keeps this far round from you, this far out from the middle. */
  round?: { x: number; z: number; r: number };
  /** Its size (across it: along its axis, it's wherever it is). */
  area: Box;
}

export interface Sheet {
  spec: SheetSpec;
  axis: Axis;
  sign: 1 | -1;
  on: boolean;
  at: number;
  /** Where it's been shoved to (it catches up). */
  goal: number;
  handle: Vec3;
  /** Just hit (it flashes). */
  hit: number;
  /** It rang as it got to its end. */
  ends: number;
}

export const SHEET = {
  /** How fast it catches up with a shove (m/s). */
  speed: 13,
  handle: 0.75,
  /** How far up the handle is, and how it follows you across (a share a second), and sways. */
  up: 1.7,
  follow: 1.6,
  sway: 1.1,
};

export function createSheet(spec: SheetSpec, on = true): Sheet {
  const m = (k: Axis) => (spec.area.min[k] + spec.area.max[k]) / 2;
  const handle = { x: m('x'), y: spec.area.min.y + SHEET.up, z: m('z') };
  handle[spec.axis] = spec.from;
  return { spec, axis: spec.axis, sign: spec.sign, on, at: spec.from, goal: spec.from, handle, hit: 0, ends: 0 };
}

/** A sweeping sheet's place at this time: from one end, over, a rest, back, a rest. */
export function sweepAt(spec: SheetSpec, time: number): number {
  const s = spec.sweep!, all = 2 * (s.over + s.rest);
  let t = (((time + (s.phase ?? 0)) % all) + all) % all;
  const ease = (k: number) => k * k * (3 - 2 * k);
  if (t < s.rest) return spec.from;
  t -= s.rest;
  if (t < s.over) return spec.from + (spec.to - spec.from) * ease(t / s.over);
  t -= s.over;
  if (t < s.rest) return spec.to;
  return spec.to + (spec.from - spec.to) * ease((t - s.rest) / s.over);
}

/** Is a point on the drawn side? */
export const drawnSide = (s: Sheet, p: Vec3): boolean => !s.on || (p[s.axis] - s.at) * s.sign > 0;

/** Its handle's place: on the sheet, about level with you, swaying (a flat one's: a bit further round the tower than you). */
export function moveHandle(s: Sheet, dt: number, time: number, feet: Vec3): void {
  const a = s.spec.area, h = s.handle, k = Math.min(1, SHEET.follow * dt);
  if (s.axis === 'y') {
    const r = s.spec.round ?? { x: 0, z: 0, r: 4 }, turn = Math.atan2(feet.z - r.z, feet.x - r.x) - 0.35;
    h.x += (r.x + Math.cos(turn) * r.r - h.x) * Math.min(1, dt * 5);
    h.z += (r.z + Math.sin(turn) * r.r - h.z) * Math.min(1, dt * 5);
  } else {
    const c = s.axis === 'z' ? 'x' : 'z', room = Math.min(3.4, (a.max[c] - a.min[c]) / 2 - 1);
    const want = Math.max(a.min[c] + room * 0.3, Math.min(a.max[c] - room * 0.3, feet[c] + Math.sin(time * 1.3) * SHEET.sway));
    h[c] += (want - h[c]) * k;
    const up = Math.max(a.min.y, feet.y) + SHEET.up;
    h.y += (up + Math.sin(time * 2.1) * 0.15 - h.y) * k;
  }
  h[s.axis] = s.at;
}

/** One step of one of the stage's own (a boss moves its own). Returns whether it moved. */
export function stepSheet(s: Sheet, dt: number, time: number, feet: Vec3): boolean {
  const was = s.at, spec = s.spec;
  s.hit = Math.max(0, s.hit - dt * 4);
  if (spec.sweep) s.at = s.goal = sweepAt(spec, time);
  else {
    const way = Math.sign(spec.to - spec.from), lo = Math.min(spec.from, spec.to), hi = Math.max(spec.from, spec.to);
    s.goal = Math.max(lo, Math.min(hi, s.goal - way * (spec.push?.back ?? 0) * dt));
    chase(s, dt);
  }
  if (spec.push) moveHandle(s, dt, time, feet);
  return s.at !== was;
}

/** The sheet after where it's been shoved to. */
export function chase(s: Sheet, dt: number): void {
  const d = s.goal - s.at, step = SHEET.speed * dt;
  s.at = Math.abs(d) <= step ? s.goal : s.at + Math.sign(d) * step;
}

/** A hit on its handle: shoved on toward its far end (further, the harder the hit). */
export function shoveSheet(s: Sheet, damage: number): void {
  const p = s.spec.push;
  if (!p) return;
  const way = Math.sign(s.spec.to - s.spec.from), lo = Math.min(s.spec.from, s.spec.to), hi = Math.max(s.spec.from, s.spec.to);
  s.goal = Math.max(lo, Math.min(hi, s.goal + way * p.step * Math.min(8, damage / 0.5)));
  s.hit = 1;
}

/** Back where it started (you're back at a checkpoint). */
export function resetSheet(s: Sheet): void {
  if (s.spec.sweep) return;
  s.at = s.goal = s.spec.from;
}

/** What's left of a box, this side of a sheet (or, `undrawn`, the other): all of it, some, or none. */
export function cutBox<T extends Box>(s: Sheet, b: T, undrawn = false): T | null {
  if (!s.on) return undrawn ? null : b;
  const a = s.axis, up = (s.sign > 0) !== undrawn; // (keep what's above it)
  if (up) {
    if (b.max[a] <= s.at) return null;
    return b.min[a] >= s.at ? b : { ...b, min: { ...b.min, [a]: s.at } };
  }
  if (b.min[a] >= s.at) return null;
  return b.max[a] <= s.at ? b : { ...b, max: { ...b.max, [a]: s.at } };
}

/** A block of the drawn world (cut by each of its sheets), or of the undrawn (by its one), as it is now. */
export function cutBlock<T extends Box & { sheets?: string[]; undrawn?: boolean }>(sheets: ReadonlyMap<string, Sheet>, b: T): T | null {
  let out: T | null = b;
  for (const id of b.sheets ?? []) {
    const s = sheets.get(id);
    if (s && out) out = cutBox(s, out, b.undrawn);
  }
  return out;
}
