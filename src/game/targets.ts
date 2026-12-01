// Practice drones: hover, flash when hit, pop, come back. Pure logic.
import type { Vec3 } from './collision';

export const TARGET = {
  hp: 3,
  radius: 0.55,
  flashTime: 0.12,
  respawnTime: 4,
  bobHeight: 0.25,
  bobSpeed: 1.8,
};

export interface TargetState {
  home: Vec3;
  pos: Vec3;
  radius: number;
  hp: number;
  alive: boolean;
  flash: number;
  respawn: number;
  /** Seconds since it last appeared (for the pop-in). */
  age: number;
  phase: number;
}

export function createTarget(home: Vec3, phase = 0): TargetState {
  return { home: { ...home }, pos: { ...home }, radius: TARGET.radius, hp: TARGET.hp, alive: true, flash: 0, respawn: 0, age: 0, phase };
}

export function hitTarget(t: TargetState, damage: number): 'hit' | 'destroyed' | 'ignored' {
  if (!t.alive) return 'ignored';
  t.hp -= damage;
  t.flash = TARGET.flashTime;
  if (t.hp > 0) return 'hit';
  t.alive = false;
  t.respawn = TARGET.respawnTime;
  return 'destroyed';
}

/** Returns true on the step it comes back. */
export function stepTarget(t: TargetState, dt: number, time: number): boolean {
  t.flash = Math.max(0, t.flash - dt);
  t.pos.x = t.home.x;
  t.pos.z = t.home.z;
  t.pos.y = t.home.y + Math.sin(time * TARGET.bobSpeed + t.phase) * TARGET.bobHeight;
  if (t.alive) {
    t.age += dt;
    return false;
  }
  t.respawn -= dt;
  if (t.respawn > 0) return false;
  t.alive = true;
  t.hp = TARGET.hp;
  t.age = 0;
  return true;
}
