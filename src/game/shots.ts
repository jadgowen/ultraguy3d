// Arm-cannon shots: visible pellets that fly, not instant hits. Pure logic.
import { type Box, type Vec3, length, normalize, rayVsBox, segmentVsSphere } from './collision';

export const SHOT = {
  speed: 34, // m/s
  life: 1.1, // seconds before it fizzles
  maxOnScreen: 3, // the classic three-pellet limit
  cooldown: 0.11,
  radius: 0.12,
  damage: 1,
  aimRange: 80,
};

/** Hold fire to charge the Ultra Gun: a bigger shot at half charge, a huge one at full. */
export const CHARGE = {
  half: 0.5, // seconds held for a half charge
  full: 1.4, // and for a full one
  /** By charge level (0 = plain shot): damage, size, speed. */
  damage: [1, 2, 4],
  radius: [SHOT.radius, 0.22, 0.38],
  speed: [SHOT.speed, 30, 26],
};

/** 0 plain, 1 half charge, 2 full charge. */
export type ChargeLevel = 0 | 1 | 2;

export function chargeLevel(held: number): ChargeLevel {
  return held >= CHARGE.full ? 2 : held >= CHARGE.half ? 1 : 0;
}

export interface Shot {
  pos: Vec3;
  vel: Vec3;
  life: number;
  level: ChargeLevel;
}

/** Anything a shot can hit besides walls. */
export interface Hittable {
  pos: Vec3;
  radius: number;
  alive: boolean;
}

export type ShotHit =
  | { kind: 'wall'; point: Vec3 }
  | { kind: 'target'; index: number; point: Vec3 }
  | { kind: 'expired'; point: Vec3 };

export function createShot(from: Vec3, dir: Vec3, level: ChargeLevel = 0): Shot {
  const d = normalize(dir);
  const v = CHARGE.speed[level];
  return { pos: { ...from }, vel: { x: d.x * v, y: d.y * v, z: d.z * v }, life: SHOT.life, level };
}

/** Nearest thing along a ray: distance and what it is (-1 for walls). */
export function castRay(
  origin: Vec3,
  dir: Vec3,
  maxT: number,
  solids: readonly Box[],
  targets: readonly Hittable[],
  padding = 0,
): { t: number; index: number } | null {
  let best: { t: number; index: number } | null = null;
  for (const s of solids) {
    const t = rayVsBox(origin, dir, s, maxT);
    if (t !== null && (!best || t < best.t)) best = { t, index: -1 };
  }
  const end = { x: origin.x + dir.x * maxT, y: origin.y + dir.y * maxT, z: origin.z + dir.z * maxT };
  targets.forEach((h, i) => {
    if (!h.alive) return;
    const f = segmentVsSphere(origin, end, h.pos, h.radius + padding);
    if (f !== null && (!best || f * maxT < best.t)) best = { t: f * maxT, index: i };
  });
  return best;
}

/**
 * Direction from the muzzle to whatever is under the crosshair, so shots from the arm (off to the
 * right of the eye) still land where you aim. Up close it just fires straight along the view.
 */
export function aimFromMuzzle(
  eye: Vec3,
  look: Vec3,
  muzzle: Vec3,
  solids: readonly Box[],
  targets: readonly Hittable[],
): Vec3 {
  const hit = castRay(eye, look, SHOT.aimRange, solids, targets);
  const t = hit ? hit.t : SHOT.aimRange;
  if (t < 1.5) return look;
  const p = { x: eye.x + look.x * t, y: eye.y + look.y * t, z: eye.z + look.z * t };
  return normalize({ x: p.x - muzzle.x, y: p.y - muzzle.y, z: p.z - muzzle.z });
}

/** Advances a shot one step. Returns what ended it, or null while it's still flying. */
export function stepShot(s: Shot, dt: number, solids: readonly Box[], targets: readonly Hittable[]): ShotHit | null {
  const move = { x: s.vel.x * dt, y: s.vel.y * dt, z: s.vel.z * dt };
  const dist = length(move);
  const dir = { x: move.x / dist, y: move.y / dist, z: move.z / dist };
  const hit = castRay(s.pos, dir, dist, solids, targets, CHARGE.radius[s.level]);
  if (hit) {
    const point = { x: s.pos.x + dir.x * hit.t, y: s.pos.y + dir.y * hit.t, z: s.pos.z + dir.z * hit.t };
    s.pos = point;
    return hit.index < 0 ? { kind: 'wall', point } : { kind: 'target', index: hit.index, point };
  }
  s.pos.x += move.x;
  s.pos.y += move.y;
  s.pos.z += move.z;
  s.life -= dt;
  return s.life <= 0 ? { kind: 'expired', point: { ...s.pos } } : null;
}

/**
 * Aim assist (phones): the visible target nearest the crosshair within `maxAngle` radians, as a
 * unit direction from `eye` to it, or null if there isn't one.
 */
export function assistTarget(eye: Vec3, look: Vec3, maxAngle: number, solids: readonly Box[], targets: readonly Hittable[]): Vec3 | null {
  let best: Vec3 | null = null;
  let bestAngle = maxAngle;
  for (const h of targets) {
    if (!h.alive) continue;
    const to = { x: h.pos.x - eye.x, y: h.pos.y - eye.y, z: h.pos.z - eye.z };
    const dist = length(to);
    if (dist < 0.5 || dist > SHOT.aimRange) continue;
    const dir = { x: to.x / dist, y: to.y / dist, z: to.z / dist };
    const angle = Math.acos(Math.max(-1, Math.min(1, dir.x * look.x + dir.y * look.y + dir.z * look.z)));
    if (angle >= bestAngle) continue;
    // Only what you could actually hit: nothing solid in the way.
    if (solids.some((s) => {
      const t = rayVsBox(eye, dir, s, dist);
      return t !== null && t < dist - h.radius;
    })) continue;
    best = dir;
    bestAngle = angle;
  }
  return best;
}
