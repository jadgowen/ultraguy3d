// Arm-cannon shots: laser bolts that fly (fast, but not instant hits), and the Ultra Blast. Pure logic.
//  - Bolts: hold fire and the blaster fires them automatically, one every SHOT.cooldown. Each one heats it;
//    at full heat it overheats and locks out till it's cooled right down (HEAT).
//  - The Ultra Blast: its own button (right mouse), a big slow-ish bolt that blasts through what it kills,
//    on a cooldown (BLAST). It's what a full charge was.
import { type Box, type Vec3, length, normalize, rayVsBox, segmentVsSphere } from './collision';

export const SHOT = {
  speed: 75, // m/s
  life: 0.9, // seconds before it fizzles
  maxOnScreen: 40,
  /** Seconds between bolts while fire is held. */
  cooldown: 0.09,
  radius: 0.1,
  /** A bolt's damage (an old tapped shot did 1). */
  damage: 0.5,
  aimRange: 80,
};

/** The blaster's heat: each bolt adds some; it cools when you stop; full, it overheats and locks out. */
export const HEAT = {
  perBolt: 0.05, // 20 bolts (1.8 s held) from cold to overheated
  /** Cooling, per second, once you've stopped firing a moment. */
  cool: 0.8,
  coolDelay: 0.2,
  /** Overheated: it cools at this rate, and can't fire till it's all the way down. */
  vent: 0.6,
};

/** The Ultra Blast: its own button, on a cooldown. */
export const BLAST = {
  cooldown: 3,
  damage: 4,
};

/** By level: 0 a bolt, 2 the Ultra Blast (1: unused now; it was a half charge). Damage, size, speed. */
export const CHARGE = {
  damage: [SHOT.damage, 2, BLAST.damage],
  radius: [SHOT.radius, 0.22, 0.38],
  speed: [SHOT.speed, 60, 55],
};

/** 0 a bolt, 2 the Ultra Blast. */
export type ChargeLevel = 0 | 1 | 2;

export interface Shot {
  pos: Vec3;
  vel: Vec3;
  life: number;
  level: ChargeLevel;
  /** Bigger than its level's (it hits, and is drawn, this much larger). */
  size?: number;
  /** It bursts where it hits (the walker's shell): src/game/sim.ts. */
  burst?: boolean;
  /** Fired in OVERDRIVE: it homes in on what it's locked on to, and hits this much harder. */
  seek?: boolean;
  power?: { other: number; boss: number };
  /** A parried enemy shot, going back. */
  parried?: boolean;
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
  const hit = castRay(s.pos, dir, dist, solids, targets, CHARGE.radius[s.level] * (s.size ?? 1));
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
