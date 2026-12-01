// The third-person camera: over Ultraguy's shoulder, turning with the mouse exactly as in first
// person. It pulls in when a wall or ceiling is between it and him, so it never ends up inside one.
// Pure maths, tested in tests/round8.test.ts.
import { type Box, type Vec3, rayVsBox } from './collision';

export const BOOM = {
  back: 3.2, // metres behind his head
  side: 0.75, // to the side (+right, or left with the shoulder swapped)
  up: 0.35, // above the pivot
  /** How far the camera keeps from any surface (so the near plane never cuts into a wall). */
  margin: 0.25,
  /** Below this distance from his head, hide him: the camera is practically inside him. */
  hideAt: 1.25,
};

export interface CameraPlace {
  pos: Vec3;
  /** How far from the pivot it ended up (shorter than the full boom when pulled in). */
  distance: number;
}

/** Boxes grown by `m` on every side: keeping the camera's centre out of these keeps its near plane clear. */
function grown(solids: readonly Box[], m: number): Box[] {
  return solids.map((s) => ({
    min: { x: s.min.x - m, y: s.min.y - m, z: s.min.z - m },
    max: { x: s.max.x + m, y: s.max.y + m, z: s.max.z + m },
  }));
}

/** How far a ray from `from` toward `to` gets before hitting any of `boxes` (0..1 of the way). */
function reach(from: Vec3, to: Vec3, boxes: readonly Box[]): number {
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  let best = 1;
  for (const b of boxes) {
    const t = rayVsBox(from, d, b, 1);
    if (t !== null && t < best) best = t;
  }
  return best;
}

/**
 * Where the camera goes: from `pivot` (his head), out to the shoulder, then back along the view
 * (yaw/pitch, as for the player's look), stopping short of anything solid on the way.
 * `shoulder` is +1 for the right shoulder, -1 for the left.
 */
export function placeBoom(pivot: Vec3, yaw: number, pitch: number, shoulder: number, solids: readonly Box[]): CameraPlace {
  const boxes = grown(solids, BOOM.margin);
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  // right = (cos yaw, 0, -sin yaw); back = -look = (sin yaw * cos pitch, -sin pitch, cos yaw * cos pitch)
  const side = BOOM.side * shoulder;
  const shoulderPt = { x: pivot.x + cy * side, y: pivot.y + BOOM.up, z: pivot.z - sy * side };
  // First out to the shoulder (a wall right beside him stops it)...
  const k1 = reach(pivot, shoulderPt, boxes);
  const s = {
    x: pivot.x + (shoulderPt.x - pivot.x) * k1,
    y: pivot.y + (shoulderPt.y - pivot.y) * k1,
    z: pivot.z + (shoulderPt.z - pivot.z) * k1,
  };
  // ...then back behind him (a wall or ceiling behind stops that).
  const far = { x: s.x + sy * cp * BOOM.back, y: s.y - sp * BOOM.back, z: s.z + cy * cp * BOOM.back };
  const k2 = reach(s, far, boxes);
  const pos = { x: s.x + (far.x - s.x) * k2, y: s.y + (far.y - s.y) * k2, z: s.z + (far.z - s.z) * k2 };
  return { pos, distance: Math.hypot(pos.x - pivot.x, pos.y - pivot.y, pos.z - pivot.z) };
}
