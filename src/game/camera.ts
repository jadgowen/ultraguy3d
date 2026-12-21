// The third-person camera: over Ultraguy's shoulder, turning with the mouse exactly as in first
// person. It keeps its distance: a wall behind him doesn't pull it in (that made it pump in and out
// between close walls, like on the stairs up RAY's tower). It stays where it is, and whatever is between
// it and him is cut away (the near clipping plane moves out to the wall's inside face), so you see him
// through it. Floors and ceilings are different: cutting those away shows the void, so the camera comes
// up off the floor (or down from the ceiling) instead. A wall right beside his shoulder still nudges it in
// toward him, sideways. Pure maths, tested in tests/round8.test.ts.
import type { Box, Vec3 } from './collision';

export const BOOM = {
  back: 3.2, // metres behind his head
  side: 0.75, // to the side (+right, or left with the shoulder swapped)
  up: 0.35, // above the pivot
  /** How far the camera keeps from any surface (so the near plane never cuts into a wall). */
  margin: 0.25,
  /** Below this distance from his head, hide him: the camera is practically inside him. */
  hideAt: 1.25,
  /** The usual near plane, and the most the cut-away may leave in front of him (so it never cuts him). */
  near: 0.05,
  keep: 0.3,
};

export interface CameraPlace {
  pos: Vec3;
  /** How far from the pivot it ended up (shorter than the full boom only under a low ceiling or over a floor). */
  distance: number;
  /** The near plane for this view: past the wall it's looking through, or BOOM.near if nothing's in the way. */
  near: number;
}

/** Boxes grown by `m` on every side: keeping the camera's centre out of these keeps its near plane clear. */
function grown(solids: readonly Box[], m: number): Box[] {
  return solids.map((s) => ({
    min: { x: s.min.x - m, y: s.min.y - m, z: s.min.z - m },
    max: { x: s.max.x + m, y: s.max.y + m, z: s.max.z + m },
  }));
}

type Axis = 'x' | 'y' | 'z';

/** Where a ray from `o` along `d` (0..1 of it) enters a box, and through which face's axis. */
function entry(o: Vec3, d: Vec3, b: Box, insideHits = false): { t: number; axis: Axis } | null {
  let tMin = -Infinity, tMax = Infinity;
  let axis: Axis = 'x';
  for (const a of ['x', 'y', 'z'] as const) {
    if (Math.abs(d[a]) < 1e-9) {
      if (o[a] <= b.min[a] || o[a] >= b.max[a]) return null;
      continue;
    }
    let t0 = (b.min[a] - o[a]) / d[a], t1 = (b.max[a] - o[a]) / d[a];
    if (t0 > t1) [t0, t1] = [t1, t0];
    if (t0 > tMin) {
      tMin = t0;
      axis = a;
    }
    tMax = Math.min(tMax, t1);
    if (tMin > tMax) return null;
  }
  if (tMax < 0 || tMin > 1) return null;
  // Starting inside it (the shoulder nudged up against a wall), or only grazing it: not in the way
  if (tMin < 0) return insideHits ? { t: 0, axis } : null;
  if (tMax - tMin < 1e-3) return null;
  return { t: tMin, axis };
}

/** How far a ray from `from` toward `to` gets before hitting any of `boxes` (0..1 of the way). */
function reach(from: Vec3, to: Vec3, boxes: readonly Box[]): number {
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  let best = 1;
  for (const b of boxes) {
    const e = entry(from, d, b, true);
    if (e && e.t < best) best = e.t;
  }
  return best;
}

const lerp = (a: Vec3, b: Vec3, k: number): Vec3 => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });

/**
 * Where the camera goes: from `pivot` (his head), out to the shoulder, then back along the view
 * (yaw/pitch, as for the player's look) the whole way. Floors and ceilings on the way stop it short;
 * walls don't (they're cut away: see `near`). `shoulder` is +1 for the right shoulder, -1 for the left.
 */
/** How far (0..1) along from `from` to `to` the first of these boxes starts, or null. */
export function firstHit(from: Vec3, to: Vec3, boxes: readonly Box[]): number | null {
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  let best: number | null = null;
  for (const b of boxes) {
    const e = entry(from, d, b);
    if (e && (best === null || e.t < best)) best = e.t;
  }
  return best;
}

export function placeBoom(pivot: Vec3, yaw: number, pitch: number, shoulder: number, solids: readonly Box[], size = 1, pull = 1): CameraPlace {
  const boxes = grown(solids, BOOM.margin);
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  // right = (cos yaw, 0, -sin yaw); back = -look = (sin yaw * cos pitch, -sin pitch, cos yaw * cos pitch)
  // (Bigger for Rivet's walker: `size` times as far back, out and up. Aiming: `pull` of the way back, closer
  // in over the shoulder)
  const side = BOOM.side * shoulder * size, back = BOOM.back * size * pull;
  const shoulderPt = { x: pivot.x + cy * side, y: pivot.y + BOOM.up * size, z: pivot.z - sy * side };
  // First out to the shoulder (a wall right beside him stops it)...
  const s = lerp(pivot, shoulderPt, reach(pivot, shoulderPt, boxes));
  // ...then back behind him: the first floor or ceiling stops it; walls are noted, not stopped at.
  const far = { x: s.x + sy * cp * back, y: s.y - sp * back, z: s.z + cy * cp * back };
  const d = { x: far.x - s.x, y: far.y - s.y, z: far.z - s.z };
  let stop = 1;
  for (const b of boxes) {
    const e = entry(s, d, b);
    if (e && e.axis === 'y' && e.t < stop) stop = e.t;
  }
  let wall = Infinity; // the nearest wall face (to him) on the way back
  for (const b of boxes) {
    const e = entry(s, d, b);
    if (e && e.axis !== 'y' && e.t < stop && e.t < wall) wall = e.t;
  }
  const pos = lerp(s, far, stop);
  const len = BOOM.back * pull * stop; // the camera's distance back from the shoulder, along the view
  // Cut away everything from the camera to the wall's face on his side (the grown box's face is
  // `margin` short of the real one); never into him
  const near = wall === Infinity ? BOOM.near : Math.max(BOOM.near, Math.min(len - (BOOM.back * pull * wall + BOOM.margin) + 0.05, len - BOOM.keep));
  return { pos, distance: Math.hypot(pos.x - pivot.x, pos.y - pivot.y, pos.z - pivot.z), near };
}
