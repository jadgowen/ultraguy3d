// THE RANGE (docs/story.md, "Home base": try every tool on targets, any time). On the Hauler's beach: hit
// the board, a count of three, and twelve targets come up round the beach (on the dunes, in the nook behind
// CLIP's wall, over the anchors, under the striped ceilings, on top of the climbing wall, behind the truck,
// out in the shallows). Break them all, against the clock: bronze, silver and gold times to beat, each
// paying bolts the first time. Shots break the plain ones; the armoured ones (a steel rim) only to the Edge
// Blade. Pure logic.
import type { Vec3 } from './collision';

export const RANGE = {
  /** A target's size (m). */
  radius: 0.45,
  /** Out of time after this long (s). */
  limit: 150,
  /** The count before the targets come up and the clock starts (s). */
  countdown: 3,
  /** Bolts for the first clear. */
  firstClear: 15,
  /** Times to beat (s), best first, and the bolts each pays the first time you beat it. */
  medals: [
    { id: 'gold', name: 'GOLD', time: 45, bolts: 25, colour: '#ffd23f' },
    { id: 'silver', name: 'SILVER', time: 60, bolts: 15, colour: '#d8e0ea' },
    { id: 'bronze', name: 'BRONZE', time: 80, bolts: 10, colour: '#e0915a' },
  ] as const,
};

export type Medal = (typeof RANGE.medals)[number];

/** The best medal a time earns (null: slower than bronze, or no time). */
export function medalFor(time: number | null): Medal | null {
  if (time === null) return null;
  return RANGE.medals.find((m) => time <= m.time) ?? null;
}

/** The medal to beat next, after `best` (null: gold's had). */
export function nextMedal(best: number | null): Medal | null {
  const have = medalFor(best);
  const i = have ? RANGE.medals.indexOf(have) : RANGE.medals.length;
  return i > 0 ? RANGE.medals[i - 1] : null;
}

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
  /** The clock (s): below 0 during the count, when the targets aren't up yet. */
  t: number;
  /** Targets broken this run. */
  broken: number;
  /** Going (the clock's running), or done (cleared or out of time; the targets stay as they were). */
  running: boolean;
}

export function createRange(spots: readonly RangeSpot[]): RangeState {
  return { targets: spots.map((s) => ({ ...s, pos: { ...s.pos }, up: false })), t: 0, broken: 0, running: false };
}

/** The board: the count, then all of them up and the clock from nothing. */
export function startRange(r: RangeState): void {
  for (const t of r.targets) t.up = false;
  r.t = -RANGE.countdown;
  r.broken = 0;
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
  r.broken++;
  if (targetsLeft(r) > 0) return 'broke';
  r.running = false;
  return 'cleared';
}

/** The clock. Returns true when it runs out (the targets go down; try again from the board). */
export function stepRange(r: RangeState, dt: number): boolean {
  if (!r.running) return false;
  const was = r.t;
  r.t += dt;
  // The count's done: up they come
  if (was < 0 && r.t >= 0) for (const t of r.targets) t.up = true;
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
