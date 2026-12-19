// OVERDRIVE (UltraGuy's ultimate): a meter that fills as you fight, and when it's full, a button that puts
// the blaster into overdrive for a few seconds. It locks on to a target, the one nearest the crosshair that
// it can see, and every shot you fire flies to that target until it's destroyed, then it locks on to the
// next. The blaster never heats up, fires faster, and every bolt hits much harder. Pure: the sim keeps it
// (src/game/sim.ts), src/feel.ts draws the meter and the lock.
//
// Hits feel like hits too (the game-feel pass): a shot to a machine's top (its eye, its head) or its back
// (the unfinished backface CULL's things are all made with) is a CRIT, for double damage.
import { type Box, type Vec3, rayVsBox } from './collision';

export const OVERDRIVE = {
  /** How long it lasts, in seconds. */
  time: 6,
  /** Bolts hit this many times harder (a machine goes in a few), and bosses this many. */
  power: 3,
  bossPower: 1.6,
  /** Seconds between bolts (it fires faster than the blaster's 0.09). */
  cooldown: 0.065,
  /** How fast its bolts turn toward the target, radians per second (they don't miss). */
  turn: 30,
  /** What it'll lock on to: within this angle of the crosshair (radians, about 50 degrees), this far away. */
  cone: 0.9,
  range: 80,
  /** A locked target out of sight this long, and it looks for another. */
  lostAfter: 0.8,
  /** The meter fills: per point of damage you deal, per point you take (the bolt does 0.5). */
  perDamage: 1 / 45,
  perHurt: 1 / 60,
};

/** CRITs: where a shot counts double. */
export const CRIT = {
  /** A hit this far above the middle (times its radius) is on its top: its eye, its head. */
  top: 0.4,
  /** A shot travelling this much along the way it faces hits its back. */
  back: 0.35,
  mult: 2,
};

/** Something it can lock on to: a key that stays the same while it's alive (the enemy, the boss...). */
export interface Lockable {
  key: unknown;
  pos: Vec3;
  radius: number;
  alive: boolean;
}

/** Can the eye see this point (nothing solid in the way)? */
export function inSight(eye: Vec3, at: Vec3, solids: readonly Box[], slack = 0): boolean {
  const d = { x: at.x - eye.x, y: at.y - eye.y, z: at.z - eye.z };
  const len = Math.hypot(d.x, d.y, d.z);
  if (len < 1e-6) return true;
  const stop = Math.max(0, 1 - slack / len);
  for (const s of solids) {
    const t = rayVsBox(eye, d, s, 1);
    if (t !== null && t < stop) return false;
  }
  return true;
}

/** The target to lock on to: in sight, in range, nearest the crosshair (within the cone), or null. */
export function pickLock(eye: Vec3, look: Vec3, options: readonly Lockable[], solids: readonly Box[]): Lockable | null {
  let best: Lockable | null = null;
  let bestAngle = OVERDRIVE.cone;
  for (const o of options) {
    if (!o.alive) continue;
    const dx = o.pos.x - eye.x, dy = o.pos.y - eye.y, dz = o.pos.z - eye.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.5 || dist > OVERDRIVE.range) continue;
    const dot = (dx * look.x + dy * look.y + dz * look.z) / dist;
    const angle = Math.acos(Math.max(-1, Math.min(1, dot)));
    if (angle >= bestAngle) continue;
    if (!inSight(eye, o.pos, solids, o.radius)) continue;
    best = o;
    bestAngle = angle;
  }
  return best;
}

/** The unit direction from one point to another. */
export function toward(from: Vec3, to: Vec3): Vec3 {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const d = Math.hypot(dx, dy, dz) || 1;
  return { x: dx / d, y: dy / d, z: dz / d };
}

/** Turns a velocity toward `to` from `from`, by at most `turn * dt` radians, keeping its speed. */
export function steer(vel: Vec3, from: Vec3, to: Vec3, dt: number, turn = OVERDRIVE.turn): Vec3 {
  const speed = Math.hypot(vel.x, vel.y, vel.z);
  if (speed < 1e-6) return vel;
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 1e-6) return vel;
  const a = { x: vel.x / speed, y: vel.y / speed, z: vel.z / speed };
  const b = { x: dx / dist, y: dy / dist, z: dz / dist };
  const cos = Math.max(-1, Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
  const angle = Math.acos(cos);
  const max = turn * dt;
  if (angle <= max) return { x: b.x * speed, y: b.y * speed, z: b.z * speed };
  // Slerp a toward b by max/angle
  const k = max / angle;
  const sin = Math.sin(angle);
  const wa = Math.sin((1 - k) * angle) / sin, wb = Math.sin(k * angle) / sin;
  const out = { x: a.x * wa + b.x * wb, y: a.y * wa + b.y * wb, z: a.z * wa + b.z * wb };
  const n = Math.hypot(out.x, out.y, out.z) || 1;
  return { x: (out.x / n) * speed, y: (out.y / n) * speed, z: (out.z / n) * speed };
}

/**
 * Is this a CRIT? A shot that hit at `point`, travelling `dir`, on a machine at `centre` of `radius` that
 * faces `yaw` (0 faces -z): on its top, or in its back.
 */
export function isCrit(point: Vec3, dir: Vec3 | undefined, centre: Vec3, radius: number, yaw: number): boolean {
  if (point.y > centre.y + radius * CRIT.top) return true;
  if (!dir) return false;
  const l = Math.hypot(dir.x, dir.z);
  if (l < 1e-6) return false;
  // Its facing (yaw 0 is -z), and the shot's way across the ground: going the same way, it's in the back
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  return (dir.x * fx + dir.z * fz) / l > CRIT.back;
}
