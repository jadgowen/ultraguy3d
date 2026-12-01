// SPARK RING (Volt's weapon): fire once and a ring of sparks circles you, blocking shots and
// zapping anything it brushes; fire again to throw it straight ahead. Pure logic.
import type { Box, Vec3 } from './collision';

export const RING = {
  radius: 1.2, // sparks circle this far out from your chest
  band: 0.35, // how thick the circle of sparks is, for hits
  orbitLife: 8,
  throwSpeed: 18,
  throwLife: 1.4,
  damage: 2,
  hitEvery: 0.4, // the same target can't be zapped again sooner than this
  spin: 7, // radians per second
  sparks: 6,
};

export interface SparkRing {
  mode: 'orbit' | 'thrown';
  pos: Vec3; // centre
  vel: Vec3;
  life: number;
  angle: number;
  /** Per-target time left before it can be hit again. */
  cooldowns: Map<object, number>;
}

export function createRing(chest: Vec3): SparkRing {
  return { mode: 'orbit', pos: { ...chest }, vel: { x: 0, y: 0, z: 0 }, life: RING.orbitLife, angle: 0, cooldowns: new Map() };
}

export function throwRing(r: SparkRing, from: Vec3, dir: Vec3): void {
  r.mode = 'thrown';
  r.pos = { ...from };
  r.vel = { x: dir.x * RING.throwSpeed, y: dir.y * RING.throwSpeed, z: dir.z * RING.throwSpeed };
  r.life = RING.throwLife;
  r.cooldowns.clear();
}

/** Is something of this size at `c` in the ring's sparks? Orbiting: on the circle. Thrown: anywhere inside it. */
export function ringTouches(r: SparkRing, c: Vec3, radius: number): boolean {
  const dx = c.x - r.pos.x, dy = c.y - r.pos.y, dz = c.z - r.pos.z;
  if (r.mode === 'thrown') return Math.hypot(dx, dy, dz) < RING.radius + radius;
  return Math.abs(Math.hypot(dx, dz) - RING.radius) < radius + RING.band && Math.abs(dy) < radius + 0.5;
}

/** True (and starts the cooldown) if this target can be hit by the ring now. */
export function ringMayHit(r: SparkRing, target: object): boolean {
  if ((r.cooldowns.get(target) ?? 0) > 0) return false;
  r.cooldowns.set(target, RING.hitEvery);
  return true;
}

/** Advances the ring. Returns why it ended, or null while it lasts. */
export function stepRing(r: SparkRing, dt: number, chest: Vec3, solids: readonly Box[]): 'expired' | 'wall' | null {
  r.angle += RING.spin * dt;
  r.life -= dt;
  for (const [k, v] of r.cooldowns) r.cooldowns.set(k, v - dt);
  if (r.mode === 'orbit') {
    r.pos = { ...chest };
  } else {
    r.pos.x += r.vel.x * dt;
    r.pos.y += r.vel.y * dt;
    r.pos.z += r.vel.z * dt;
    const p = r.pos;
    if (solids.some((s) => p.x > s.min.x && p.x < s.max.x && p.y > s.min.y && p.y < s.max.y && p.z > s.min.z && p.z < s.max.z)) return 'wall';
  }
  return r.life <= 0 ? 'expired' : null;
}

/** Where each spark is right now (for drawing). */
export function sparkPositions(r: SparkRing): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 0; i < RING.sparks; i++) {
    const a = r.angle + (i / RING.sparks) * Math.PI * 2;
    out.push({ x: r.pos.x + Math.cos(a) * RING.radius, y: r.pos.y + Math.sin(a * 3) * 0.08, z: r.pos.z + Math.sin(a) * RING.radius });
  }
  return out;
}
