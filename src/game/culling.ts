// CULL's rules, as the story has them: what UltraGuy isn't looking at can stop existing.
//  - Watched ground is only there while he's looking at it: cross a culled bridge facing it.
//  - A cull group (a street, a building) is deleted for good the moment nobody's watching it.
// Pure logic, tested in tests/culling.test.ts.
import type { Box, Vec3 } from './collision';

/** How far to the side of where he's facing something can be and still count as seen (radians, about 46°). */
export const SEEN_ANGLE = 0.8;
/**
 * How far above or below where he's looking (radians, about 69°). More than the side to side: the
 * ground just ahead of your feet counts as seen when you look ahead, as it does when you walk.
 */
export const SEEN_PITCH = 1.2;
/** Watched ground lingers this long after you look away (so a glance doesn't drop you). */
export const LINGER = 0.3;

/** The points of a box that count for "can he see it": its corners, its middle, and its top in a grid about a metre apart. */
function samples(b: Box): Vec3[] {
  const out: Vec3[] = [];
  for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) out.push({ x, y, z });
  out.push({ x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 });
  const nx = Math.min(12, Math.ceil(b.max.x - b.min.x)), nz = Math.min(12, Math.ceil(b.max.z - b.min.z));
  for (let i = 0; i <= nx; i++) {
    for (let k = 0; k <= nz; k++) out.push({ x: b.min.x + ((b.max.x - b.min.x) * i) / nx, y: b.max.y, z: b.min.z + ((b.max.z - b.min.z) * k) / nz });
  }
  return out;
}

/**
 * Is any part of the box in view along `look` (a unit vector) from `eye`? Within SEEN_ANGLE to the
 * side and SEEN_PITCH up or down. (A point right under him counts as straight ahead, sideways.)
 */
export function seesBox(eye: Vec3, look: Vec3, box: Box, angle = SEEN_ANGLE, pitch = SEEN_PITCH): boolean {
  const lookFlat = Math.hypot(look.x, look.z);
  const lookYaw = Math.atan2(look.x, look.z);
  const lookPitch = Math.atan2(look.y, lookFlat);
  for (const p of samples(box)) {
    const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z;
    const flat = Math.hypot(dx, dz);
    if (flat + Math.abs(dy) < 1e-6) continue;
    if (flat > 0.3 && lookFlat > 1e-6) {
      let side = Math.atan2(dx, dz) - lookYaw;
      side = Math.atan2(Math.sin(side), Math.cos(side));
      if (Math.abs(side) > angle) continue;
    }
    if (Math.abs(Math.atan2(dy, flat) - lookPitch) <= pitch) return true;
  }
  return false;
}

export interface WatchState {
  /** Solid (standable) right now. */
  solid: boolean;
  /** Seconds left before it goes, now it's out of view. */
  linger: number;
  /** Seen this step. */
  seen: boolean;
}

export function createWatch(): WatchState {
  return { solid: true, linger: LINGER, seen: true };
}

/**
 * One step of a piece of watched ground. `blocked`: the player is standing inside where it would be
 * (it won't reappear inside him). Returns true if it changed between solid and gone.
 */
export function stepWatch(w: WatchState, seen: boolean, dt: number, blocked: boolean): boolean {
  const was = w.solid;
  w.seen = seen;
  if (seen) {
    w.linger = LINGER;
    if (!w.solid && !blocked) w.solid = true;
  } else {
    w.linger = Math.max(0, w.linger - dt);
    if (w.linger === 0) w.solid = false;
  }
  return w.solid !== was;
}
