// NEAR PLANE (Mission 7): the world's edge, collapsing toward you. A flat front sweeps north (toward -Z)
// along the level; everything south of it is cut away, as if the camera's near plane had swung round and
// started slicing through the world. Blocks it's partway through are cut at the front. Get caught and
// you're cut away too: back to the last checkpoint, with the front a little behind you again.
// Pure: the sim keeps one, clips its solids with it; the renderer clips the world's materials the same way.
import type { Box } from './collision';

export const COLLAPSE = {
  /** Metres a second it comes on at... */
  speed: 4.2,
  /** ...and faster than that when you're this far ahead (it doesn't let you rest). */
  catchUp: 34,
  fast: 1.7,
  /** After a checkpoint start, it's this far behind you, and waits this long before it moves. */
  lead: 18,
  grace: 1.5,
  /** Caught by it. */
  damage: 8,
};

/** Where the collapse starts (a z south of everything), where it stops, and the trigger that sets it off. */
export interface CollapseSpec {
  start: number;
  end: number;
  trigger: string;
  /** Metres a second, if not the usual. */
  speed?: number;
  /** It only comes on while you're not looking at it (the Prologue's). */
  shy?: boolean;
}

export interface CollapseState {
  spec: CollapseSpec;
  /** The front: nothing south of this (z greater than it) is there. */
  z: number;
  /** Seconds before it moves again. */
  wait: number;
  on: boolean;
  /** Shy, and being looked at: it's stopped. */
  held?: boolean;
}

export function createCollapse(spec: CollapseSpec): CollapseState {
  return { spec, z: spec.start, wait: 0, on: false };
}

/** One step: the front moves on toward -Z (faster if you're far ahead), and stops at the end. */
export function stepCollapse(c: CollapseState, dt: number, playerZ: number, looked = false): void {
  if (!c.on) return;
  c.held = !!c.spec.shy && looked;
  if (c.held) return;
  if (c.wait > 0) {
    c.wait = Math.max(0, c.wait - dt);
    return;
  }
  const speed = c.z - playerZ > COLLAPSE.catchUp ? COLLAPSE.speed * COLLAPSE.fast : c.spec.speed ?? COLLAPSE.speed;
  c.z = Math.max(c.spec.end, c.z - speed * dt);
}

/** Has it stopped (at the end)? */
export const collapseDone = (c: CollapseState) => c.z <= c.spec.end;

/** Is a point south of the front (cut away)? */
export const pastFront = (c: CollapseState, z: number) => z > c.z;

/** What's left of a box: the same box, a box cut short at the front, or nothing. */
export function clipBox<T extends Box>(c: CollapseState, b: T): T | null {
  if (b.min.z >= c.z) return null;
  if (b.max.z <= c.z) return b;
  return { ...b, max: { ...b.max, z: c.z } };
}

/** Back to a checkpoint: the front goes back to `lead` behind it (never past where it started), and waits. */
export function resetCollapse(c: CollapseState, spawnZ: number): void {
  if (!c.on) return;
  c.z = Math.min(c.spec.start, Math.max(c.z, spawnZ + COLLAPSE.lead));
  c.wait = COLLAPSE.grace;
}
