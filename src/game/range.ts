// THE RANGE (docs/story.md, "Home base": try every tool on targets, any time). On the Hauler's beach: hit
// the board and ten targets come up around the practice pieces (behind CLIP's wall, on top of the striped
// wall, under the striped ceiling, out by the anchors, in the shallows). Break them all, against the clock.
// Shots break the plain ones; the armoured ones (a steel rim) only to the Edge Blade. Pure logic.
import type { Vec3 } from './collision';

export const RANGE = {
  /** A target's size (m). */
  radius: 0.45,
  /** Out of time after this long (s). */
  limit: 120,
  /** Bolts for the first clear. */
  firstClear: 15,
};

export interface RangeSpot {
  pos: Vec3;
  /** Armoured: only the Edge Blade breaks it. */
  blade?: boolean;
}

export interface RangeTarget extends RangeSpot {
  up: boolean;
}

export interface RangeState {
  targets: RangeTarget[];
  t: number;
  /** Going (the clock's running), or done (cleared or out of time; the targets stay as they were). */
  running: boolean;
}

export function createRange(spots: readonly RangeSpot[]): RangeState {
  return { targets: spots.map((s) => ({ ...s, pos: { ...s.pos }, up: false })), t: 0, running: false };
}

/** The board: all of them up, clock from nothing. */
export function startRange(r: RangeState): void {
  for (const t of r.targets) t.up = true;
  r.t = 0;
  r.running = true;
}

export function targetsLeft(r: RangeState): number {
  return r.targets.filter((t) => t.up).length;
}

/**
 * Something hit target `i`: `blade` if it was the Edge Blade. 'broke' (and 'cleared' when it was the last),
 * 'glanced' off armour, or 'none' (not up, or not running).
 */
export function hitRange(r: RangeState, i: number, blade: boolean): 'broke' | 'cleared' | 'glanced' | 'none' {
  const t = r.targets[i];
  if (!r.running || !t?.up) return 'none';
  if (t.blade && !blade) return 'glanced';
  t.up = false;
  if (targetsLeft(r) > 0) return 'broke';
  r.running = false;
  return 'cleared';
}

/** The clock. Returns true when it runs out (the targets go down; try again from the board). */
export function stepRange(r: RangeState, dt: number): boolean {
  if (!r.running) return false;
  r.t += dt;
  if (r.t < RANGE.limit) return false;
  r.running = false;
  for (const t of r.targets) t.up = false;
  return true;
}

/** The best time so far, with this one: a new best if it's quicker (or the first). */
export function bestOf(best: number | null, time: number): { best: number; record: boolean } {
  if (best === null || time < best) return { best: time, record: true };
  return { best, record: false };
}
