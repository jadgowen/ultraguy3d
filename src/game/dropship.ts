// CULL's drop-ships, in SCALE's town: walk into a place and one comes in over the rim, stops overhead, and
// beams down a wave of machines, one at a time, shooting at you while it does; then it goes. Shoot it down
// first (it takes some doing) and it comes down on the town: what it lands on goes, the machines under it with
// it, and the wave it hadn't dropped yet never comes.
import type { Box, Vec3 } from './collision';
import type { EnemyKind } from './enemies';

export const DROPSHIP = {
  /** What it takes to bring down (the walker's guns alone: about four seconds). */
  hp: 40,
  /** How big it is to hit. */
  radius: 3.4,
  /** Coming in, and going. */
  speed: 24,
  /** How high over the ground it stops. */
  hover: 15,
  /** Seconds between the machines it beams down; and before the first. */
  dropEvery: 0.75,
  firstDrop: 0.9,
  /** Its belly gun: seconds between shots, their speed. */
  shotEvery: 1.3,
  shotSpeed: 28,
  /** Shot down: how fast it falls, and the crash (how far it reaches, what it does to the machines there). */
  gravity: 16,
  crash: 9,
  crashDamage: 8,
  /** Gone this long after it leaves. */
  leave: 4,
} as const;

export interface DropshipSpec {
  /** Walk into this and it comes. */
  area: Box;
  /** Where it stops (on the ground: it hovers DROPSHIP.hover over it). */
  at: Vec3;
  /** Where it comes in from (and goes back to), far off and high. */
  from: Vec3;
  /** What it brings, in the order it drops them. */
  kinds: EnemyKind[];
}

export type DropshipMode = 'in' | 'drop' | 'out' | 'falling' | 'gone';

export interface Dropship {
  spec: DropshipSpec;
  pos: Vec3;
  vel: Vec3;
  mode: DropshipMode;
  /** Seconds in this mode. */
  t: number;
  hp: number;
  /** How many it's dropped. */
  dropped: number;
  /** Seconds to its next shot. */
  shot: number;
  /** >0: just hit (it flashes). */
  flash: number;
  /** Facing (yaw); falling, its tumble too. */
  yaw: number;
  roll: number;
}

export function hoverPoint(s: DropshipSpec): Vec3 {
  return { x: s.at.x, y: s.at.y + DROPSHIP.hover, z: s.at.z };
}

export function createDropship(spec: DropshipSpec): Dropship {
  const to = hoverPoint(spec);
  return {
    spec,
    pos: { ...spec.from },
    vel: { x: 0, y: 0, z: 0 },
    mode: 'in',
    t: 0,
    hp: DROPSHIP.hp,
    dropped: 0,
    shot: DROPSHIP.firstDrop,
    flash: 0,
    yaw: Math.atan2(-(to.x - spec.from.x), -(to.z - spec.from.z)),
    roll: 0,
  };
}

/** Can it be hit (it's up and flying)? */
export const shipUp = (d: Dropship): boolean => d.mode === 'in' || d.mode === 'drop' || d.mode === 'out';

/** Shot: true if that brought it down (it falls). */
export function hitDropship(d: Dropship, damage: number): boolean {
  if (!shipUp(d)) return false;
  d.hp -= damage;
  d.flash = 0.1;
  if (d.hp > 0) return false;
  d.mode = 'falling';
  d.t = 0;
  // (It drops away from where it was going, a little up first)
  d.vel = { x: d.vel.x * 0.4, y: 2.5, z: d.vel.z * 0.4 };
  return true;
}

export type ShipStep = 'drop' | 'shoot' | 'crash' | null;

/**
 * One step of it. What it wants the sim to do this step: drop the next machine, shoot at you, or (shot down,
 * reaching the ground) crash. `ground`: the height of the ground under it.
 */
export function stepDropship(d: Dropship, dt: number, ground = 0): ShipStep {
  d.t += dt;
  d.flash = Math.max(0, d.flash - dt);
  const D = DROPSHIP;
  const move = () => {
    d.pos.x += d.vel.x * dt;
    d.pos.y += d.vel.y * dt;
    d.pos.z += d.vel.z * dt;
  };
  switch (d.mode) {
    case 'in': {
      // Straight at where it stops, slowing for the last stretch
      const to = hoverPoint(d.spec);
      const dx = to.x - d.pos.x, dy = to.y - d.pos.y, dz = to.z - d.pos.z;
      const l = Math.hypot(dx, dy, dz);
      if (l < 0.3) {
        d.pos = to;
        d.vel = { x: 0, y: 0, z: 0 };
        d.mode = 'drop';
        d.t = 0;
        d.shot = D.firstDrop;
        return null;
      }
      const sp = Math.min(D.speed, l * 1.6 + 1);
      d.vel = { x: (dx / l) * sp, y: (dy / l) * sp, z: (dz / l) * sp };
      move();
      return null;
    }
    case 'drop': {
      // It bobs, and drops one every so often; the gun's on its own clock
      d.pos.y = hoverPoint(d.spec).y + Math.sin(d.t * 2.1) * 0.25;
      d.shot -= dt;
      const next = D.firstDrop + d.dropped * D.dropEvery;
      if (d.dropped < d.spec.kinds.length && d.t >= next) {
        d.dropped++;
        return 'drop';
      }
      if (d.dropped >= d.spec.kinds.length && d.t >= next + 0.6) {
        d.mode = 'out';
        d.t = 0;
        return null;
      }
      if (d.shot <= 0) {
        d.shot = D.shotEvery;
        return 'shoot';
      }
      return null;
    }
    case 'out': {
      // Back the way it came, climbing
      const dx = d.spec.from.x - d.pos.x, dz = d.spec.from.z - d.pos.z;
      const l = Math.hypot(dx, dz) || 1;
      const sp = Math.min(D.speed, 4 + d.t * 14);
      d.vel = { x: (dx / l) * sp, y: sp * 0.35, z: (dz / l) * sp };
      d.yaw = Math.atan2(-dx, -dz);
      move();
      if (d.t > D.leave) d.mode = 'gone';
      return null;
    }
    case 'falling':
      d.vel.y -= D.gravity * dt;
      d.roll += dt * 2.4;
      d.yaw += dt * 1.3;
      move();
      if (d.pos.y <= ground + 1) {
        d.pos.y = ground;
        d.mode = 'gone';
        return 'crash';
      }
      return null;
    default:
      return null;
  }
}

/** Where its next machine comes down: under it, spread round a little (by `k`, which one it is). */
export function dropPoint(d: Dropship, k: number): Vec3 {
  const a = k * 2.4;
  const r = k === 0 ? 0 : 2.2;
  return { x: d.spec.at.x + Math.cos(a) * r, y: d.spec.at.y, z: d.spec.at.z + Math.sin(a) * r };
}
