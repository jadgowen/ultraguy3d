// The cut (Mission 2): EDGE slicing the city out of the world behind you. The way through is a line on the map
// (its turns, its length), split into sections a dozen metres long, each a cull group: a stretch of road, the
// buildings either side, whatever's on it. The cut comes along that line after you. As it reaches the end of a
// section, the section's sliced through and falls: be on it and you fall with it.
//  - It never lets you get far ahead (it hurries), and hangs back a little when it's right on your heels.
//  - It waits at a hold (the plaza's fight, the square) till that's done.
//  - On the last avenue it stops being polite (`rush`).
//  - Back to a checkpoint: everything from a little way behind it is put back, and it waits a moment.
// Pure: the sim keeps one and does the deleting.
import type { Vec3 } from './collision';

export const SWEEP = {
  /** How fast it comes (m/s along the way): usually, on the rush, far behind you, right behind you. */
  speed: 3.8,
  rush: 5.4,
  hurry: 10,
  slow: 2.7,
  /** Further behind you than this and it hurries; nearer than this and it slows (not on the rush, so much). */
  far: 36,
  near: 12,
  rushSlow: 4.4,
  /** A section trembles this long before it goes. */
  warn: 1.7,
  /** Back at a checkpoint (and at the start): how far behind you it is, and how long it waits. */
  lead: 28,
  grace: 2.5,
};

export interface SweepSection {
  /** What goes with it (its own group, and any loose slabs and machines' groups on it). */
  groups: string[];
  /** Where it starts and ends along the way (m). */
  s0: number;
  s1: number;
}

export interface SweepSpec {
  /** The way: its corners, in order. */
  path: { x: number; z: number }[];
  /** In order along it. */
  sections: SweepSection[];
  /** It goes no further than `s` till this story trigger has fired (or 'mini': the miniboss is beaten). */
  holds: { s: number; until: string }[];
  /** From here on it rushes. */
  rush: number;
}

export interface SweepState {
  spec: SweepSpec;
  on: boolean;
  /** How far along the way it's got (m; negative: not on it yet). */
  s: number;
  /** The next section to go. */
  i: number;
  /** Waiting (just started, or you're just back at a checkpoint). */
  wait: number;
  warned: boolean;
  /** How far behind you it is now (m). */
  gap: number;
  held: boolean;
}

export function createSweep(spec: SweepSpec): SweepState {
  return { spec, on: false, s: -SWEEP.lead, i: 0, wait: SWEEP.grace, warned: false, gap: SWEEP.lead, held: false };
}

/** How far along the way a point is: the nearest point on the line to it. */
export function along(spec: SweepSpec, p: { x: number; z: number }): number {
  let best = 0, bestD = Infinity, s = 0;
  for (let i = 0; i + 1 < spec.path.length; i++) {
    const a = spec.path[i], b = spec.path[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz);
    const k = Math.max(0, Math.min(len, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len));
    const d = Math.hypot(p.x - a.x - (dx / len) * k, p.z - a.z - (dz / len) * k);
    if (d < bestD - 1e-9) {
      bestD = d;
      best = s + k;
    }
    s += len;
  }
  return best;
}

/** The point this far along the way, and which way it's going there. */
export function wayAt(spec: SweepSpec, s: number): { x: number; z: number; dx: number; dz: number } {
  let left = s;
  for (let i = 0; i + 1 < spec.path.length; i++) {
    const a = spec.path[i], b = spec.path[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
    if (left <= len || i + 2 === spec.path.length) return { x: a.x + dx * left, z: a.z + dz * left, dx, dz };
    left -= len;
  }
  return { x: 0, z: 0, dx: 0, dz: -1 };
}

/** One step; `you`: how far along the way you are; `done`: has this trigger fired? */
export function stepSweep(w: SweepState, dt: number, you: number, done: (id: string) => boolean): { warn: SweepSection | null; gone: SweepSection[] } {
  const out: { warn: SweepSection | null; gone: SweepSection[] } = { warn: null, gone: [] };
  if (!w.on) return out;
  w.gap = you - w.s;
  if (w.wait > 0) {
    w.wait -= dt;
    return out;
  }
  const { sections, holds, rush } = w.spec;
  const rushing = w.s >= rush - SWEEP.lead && you >= rush;
  const usual = rushing ? SWEEP.rush : SWEEP.speed;
  const speed = w.gap > SWEEP.far ? SWEEP.hurry : w.gap < SWEEP.near ? (rushing ? SWEEP.rushSlow : SWEEP.slow) : usual;
  const hold = holds.find((h) => w.s <= h.s && !done(h.until));
  w.s += speed * dt;
  w.held = !!hold && w.s >= hold.s;
  if (hold) w.s = Math.min(w.s, hold.s);
  const next = sections[w.i];
  if (next && !w.warned && !w.held && next.s1 - w.s <= speed * SWEEP.warn) {
    w.warned = true;
    out.warn = next;
  }
  while (w.i < sections.length && sections[w.i].s1 <= w.s) {
    out.gone.push(sections[w.i++]);
    w.warned = false;
  }
  return out;
}

/** Back to a checkpoint at `s`: the cut's put back a way behind it. Returns the groups to put back. */
export function resetSweep(w: SweepState, s: number): string[] {
  if (!w.on) return [];
  const from = Math.min(w.s, s - SWEEP.lead);
  const i = w.spec.sections.findIndex((k) => k.s1 > from);
  const first = i < 0 ? w.spec.sections.length : i;
  const back = w.spec.sections.slice(first, w.i).flatMap((k) => k.groups);
  w.s = from;
  w.i = Math.min(w.i, first);
  w.wait = SWEEP.grace;
  w.warned = false;
  w.held = false;
  return back;
}

/** Has the cut been through here (nothing's coming back)? */
export const cutAway = (w: SweepState, group: string): boolean => w.spec.sections.findIndex((k) => k.groups.includes(group)) < w.i && w.spec.sections.some((k) => k.groups.includes(group));

/** Where a checkpoint is along the way. */
export const checkpointS = (w: SweepState, spawn: Vec3): number => along(w.spec, spawn);
