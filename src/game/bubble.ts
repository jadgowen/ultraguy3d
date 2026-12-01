// BUBBLE BOMB (Tide's weapon): a bubble that bounces along the floor and bursts on whatever it
// touches, splashing everything close by. Good for hoppers and for things around a corner.
// In water it floats up instead of falling. Pure logic.
import { type Body, type Box, type Vec3, moveAndCollide, v3 } from './collision';
import { inWater } from './player';
import type { Hittable } from './shots';

export const BUBBLE = {
  speed: 11,
  lift: 2.5, // a little upward toss
  gravity: 18,
  waterLift: 4, // floats up this fast (m/s²) in water
  bounce: 0.6, // keeps this much of its fall on each bounce
  radius: 0.28,
  life: 2.2,
  splash: 1.8, // bursts hit everything this close
  damage: 2,
  maxOnScreen: 2,
};

const BODY: Body = { lo: v3(-BUBBLE.radius, -BUBBLE.radius, -BUBBLE.radius), hi: v3(BUBBLE.radius, BUBBLE.radius, BUBBLE.radius) };

export interface BubbleBomb {
  pos: Vec3;
  vel: Vec3;
  life: number;
}

/** Thrown along the ground in the direction you face (aim up or down only changes the toss a little). */
export function createBubble(from: Vec3, look: Vec3): BubbleBomb {
  const flat = Math.hypot(look.x, look.z) || 1;
  return {
    pos: { ...from },
    vel: { x: (look.x / flat) * BUBBLE.speed, y: BUBBLE.lift + look.y * 4, z: (look.z / flat) * BUBBLE.speed },
    life: BUBBLE.life,
  };
}

/** Moves a bubble. Returns true when it bursts (hit a wall or something, or ran out of time). */
export function stepBubble(b: BubbleBomb, dt: number, solids: readonly Box[], targets: readonly Hittable[], water: readonly Box[] = []): boolean {
  b.life -= dt;
  if (b.life <= 0) return true;
  b.vel.y += (inWater(b.pos.x, b.pos.y, b.pos.z, water) ? BUBBLE.waterLift : -BUBBLE.gravity) * dt;
  const falling = b.vel.y < 0;
  const hit = moveAndCollide(b.pos, BODY, { x: b.vel.x * dt, y: b.vel.y * dt, z: b.vel.z * dt }, solids);
  if (hit.hitX || hit.hitZ) return true;
  if (hit.hitY) b.vel.y = falling ? -b.vel.y * BUBBLE.bounce : 0;
  return targets.some((t) => t.alive && Math.hypot(t.pos.x - b.pos.x, t.pos.y - b.pos.y, t.pos.z - b.pos.z) < t.radius + BUBBLE.radius);
}

/** What a burst at `at` splashes: indexes of targets within reach. */
export function splashed(at: Vec3, targets: readonly Hittable[]): number[] {
  const out: number[] = [];
  targets.forEach((t, i) => {
    if (t.alive && Math.hypot(t.pos.x - at.x, t.pos.y - at.y, t.pos.z - at.z) < BUBBLE.splash + t.radius) out.push(i);
  });
  return out;
}
