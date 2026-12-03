// Health capsules: placed in the level, or dropped by enemies. Pure logic.
import { type Body, type Box, type Vec3, boxesOverlap, bodyBox, moveAndCollide, v3 } from './collision';

export const PICKUP = {
  small: 4,
  big: 10,
  dropSmall: 0.3, // chance an enemy drops a small capsule
  dropBig: 0.08, // chance it drops a big one instead
  dropWeapon: 0.2, // chance of a weapon energy capsule, once you have a boss weapon
  weapon: 6,
  dropLife: 8, // seconds a dropped capsule stays
  blinkAt: 2.5, // it blinks for its last seconds
  gravity: 20,
};

const SMALL_BODY: Body = { lo: v3(-0.2, -0.2, -0.2), hi: v3(0.2, 0.2, 0.2) };
const BIG_BODY: Body = { lo: v3(-0.3, -0.3, -0.3), hi: v3(0.3, 0.3, 0.3) };

export interface Pickup {
  pos: Vec3; // centre
  vel: Vec3;
  big: boolean;
  /** Refills health, or the boss weapons' energy; or bolts, for Rivet's bench (src/game/upgrades.ts). */
  kind: 'health' | 'weapon' | 'bolt';
  /** Placed in the level (stays put, never expires) or dropped. */
  fixed: boolean;
  /** Seconds left before a dropped one vanishes. */
  life: number;
  grounded: boolean;
}

export function pickupBody(p: Pickup): Body {
  return p.big ? BIG_BODY : SMALL_BODY;
}

export function placedPickup(pos: Vec3, big: boolean): Pickup {
  return { pos: { ...pos }, vel: v3(), big, kind: 'health', fixed: true, life: Infinity, grounded: true };
}

/** A capsule popping out of a destroyed enemy, or null if it dropped nothing. */
export function rollDrop(at: Vec3, rng: () => number, weaponDrops = false): Pickup | null {
  const r = rng();
  const health = PICKUP.dropSmall + PICKUP.dropBig;
  const drop = (big: boolean, kind: Pickup['kind']): Pickup => ({ pos: { ...at }, vel: v3(0, 5, 0), big, kind, fixed: false, life: PICKUP.dropLife, grounded: false });
  if (r < PICKUP.dropBig) return drop(true, 'health');
  if (r < health) return drop(false, 'health');
  if (weaponDrops && r < health + PICKUP.dropWeapon) return drop(false, 'weapon');
  return null;
}

export function healAmount(p: Pickup): number {
  if (p.kind === 'weapon') return PICKUP.weapon;
  return p.big ? PICKUP.big : PICKUP.small;
}

/** Moves a pickup. Returns false once a dropped one has run out of time. */
export function stepPickup(p: Pickup, dt: number, solids: readonly Box[], killY: number): boolean {
  if (p.fixed) return true;
  p.life -= dt;
  if (p.life <= 0) return false;
  if (!p.grounded) {
    p.vel.y -= PICKUP.gravity * dt;
    const hit = moveAndCollide(p.pos, pickupBody(p), { x: 0, y: p.vel.y * dt, z: 0 }, solids);
    if (hit.hitY && p.vel.y < 0) p.grounded = true;
    if (hit.hitY) p.vel.y = 0;
  }
  return p.pos.y > killY;
}

export function touchesPlayer(p: Pickup, playerBox: Box): boolean {
  const box = bodyBox(p.pos, pickupBody(p));
  // A little generous: running past one picks it up.
  const g = 0.15;
  return boxesOverlap({ min: { x: box.min.x - g, y: box.min.y - g, z: box.min.z - g }, max: { x: box.max.x + g, y: box.max.y + g, z: box.max.z + g } }, playerBox);
}
