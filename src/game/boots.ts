// The Gravity Boots (NORMAL's, Mission 6): walls and ceilings marked for them (blocks with `grip`) hold
// you. Walk into a grip wall and you climb it; jump up under a grip ceiling and hold jump to hang there
// and move about under it. It's climbing and hanging, not walking upside down: the camera stays upright.
// Pure: the sim calls gripStep after the player's own step.
import { type Box, type Vec3, bodyBox } from './collision';
import type { Block } from './level';
import { PLAYER_BODY, type PlayerState, TUNING, wishDir } from './player';

export const BOOTS = {
  /** Climbing speed up a grip wall, m/s. */
  climb: 5,
  /** How far off a wall or ceiling still counts as touching it. */
  reach: 0.12,
  /** Hanging, you move this fast (slower than running). */
  hangSpeed: 4,
};

const touch = (a: Box, b: Box) =>
  a.min.x < b.max.x && a.max.x > b.min.x && a.min.y < b.max.y && a.max.y > b.min.y && a.min.z < b.max.z && a.max.z > b.min.z;

/** A grip wall right in front of where the keys push? */
export function gripWall(pos: Vec3, wish: { x: number; z: number }, blocks: readonly Block[]): boolean {
  const l = Math.hypot(wish.x, wish.z);
  if (l < 0.3) return false;
  const r = BOOTS.reach;
  const b = bodyBox(pos, PLAYER_BODY);
  const probe: Box = {
    min: { x: b.min.x + (wish.x / l) * r, y: b.min.y + 0.1, z: b.min.z + (wish.z / l) * r },
    max: { x: b.max.x + (wish.x / l) * r, y: b.max.y - 0.2, z: b.max.z + (wish.z / l) * r },
  };
  return blocks.some((k) => k.grip && touch(probe, k));
}

/** A grip ceiling just over your head? */
export function gripAbove(pos: Vec3, blocks: readonly Block[]): boolean {
  const b = bodyBox(pos, PLAYER_BODY);
  const probe: Box = { min: { x: b.min.x + 0.05, y: b.max.y - 0.02, z: b.min.z + 0.05 }, max: { x: b.max.x - 0.05, y: b.max.y + BOOTS.reach, z: b.max.z - 0.05 } };
  return blocks.some((k) => k.grip && touch(probe, k));
}

export type Grip = 'climb' | 'hang' | null;

/**
 * After the player's step: up a grip wall you're pushing into, or held to a grip ceiling while jump is
 * held. Sets the velocity for the next step (gravity's taken off in advance). Returns what it did.
 */
export function gripStep(p: PlayerState, input: { moveX: number; moveZ: number; jumpHeld: boolean }, dt: number, blocks: readonly Block[]): Grip {
  if (p.stun > 0 || p.slide > 0) return null;
  const wish = wishDir(p.yaw, input.moveX, input.moveZ);
  if (input.jumpHeld && !p.grounded && gripAbove(p.pos, blocks)) {
    p.vel.y = TUNING.gravity * dt; // gravity takes it back off: you stay put
    p.vel.x = wish.x * BOOTS.hangSpeed;
    p.vel.z = wish.z * BOOTS.hangSpeed;
    p.jumping = false;
    p.airJumps = p.maxAirJumps;
    return 'hang';
  }
  if (gripWall(p.pos, wish, blocks)) {
    p.vel.y = Math.max(p.vel.y, BOOTS.climb + TUNING.gravity * dt);
    p.grounded = false;
    p.jumping = false;
    p.airJumps = p.maxAirJumps;
    return 'climb';
  }
  return null;
}
