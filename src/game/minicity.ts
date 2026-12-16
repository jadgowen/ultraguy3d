// SCALE's doing (the walker mission): a whole town shrunk, ground and all, to the size of a model railway, and
// left sat in the hole it was scooped out of. Next to Rivet's walker (and CULL's machines) it's a toy: houses
// come up to her ankles, office blocks to her chest, and only the skyscrapers are taller than she is.
// Each thing is solid as a box or two (unseen: src/render/minicity.ts draws the real shape over them), with a
// group of its own so it can go. Anything lower than the walker's knees she just walks through (crushes,
// src/game/sim.ts); taller, it takes a stomp or the guns; the tallest are hard work.
// Pure: the level (src/levels/walker.ts) lays the town out and turns it into blocks.
import type { Box, Vec3 } from './collision';

export type MiniKind = 'house' | 'shop' | 'office' | 'tower' | 'tree' | 'car' | 'train' | 'church' | 'fountain' | 'bandstand' | 'station';

export interface MiniSpec {
  kind: MiniKind;
  /** Its foot, in the middle. */
  pos: Vec3;
  /** Width (x), depth (z) and height, before `turn`. */
  w: number;
  d: number;
  h: number;
  /** Turned a quarter (its width runs along z). */
  turn?: boolean;
  /** Facing the other way (its front to -z, or with `turn`, to -x). */
  flip?: boolean;
  /** Its walls' colour (and a roof's, for the things with roofs). */
  colour: string;
  roof?: string;
  /** Its group (so it can go), and how much it takes; 0: it doesn't (and has no group). */
  group?: string;
  hp: number;
}

/** How much each kind takes: the small ones the walker walks through, the big ones the guns bring down. */
export const MINI_HP: Record<MiniKind, number> = {
  house: 1, shop: 2, tree: 1, car: 1, train: 1, fountain: 3, bandstand: 2, station: 3,
  office: 10, church: 12, tower: 18,
};

/**
 * What each kind is worth, in dollars, at full size: the walker mission keeps a running tally of the damage
 * (COLLATERAL, on the HUD), and Rivet has things to say as it climbs.
 */
export const MINI_VALUE: Record<MiniKind, number> = {
  tree: 4_000, car: 28_000, house: 420_000, shop: 650_000, fountain: 250_000, bandstand: 180_000, train: 1_800_000,
  station: 6_500_000, office: 14_000_000, church: 9_000_000, tower: 85_000_000,
};

/** The tally's milestones: as it passes each, Rivet says the line for it (WALKER.collateral in the script). */
export const COLLATERAL_STEPS = [1_000_000, 10_000_000, 50_000_000, 250_000_000, 1_000_000_000];

/** A sum of money as the HUD shows it: $420K, $14.2M, $1.03B. */
export function money(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${Math.round(n / 1e3)}K`;
  return `$${Math.round(n)}`;
}

const box = (cx: number, y0: number, cz: number, hx: number, h: number, hz: number): Box => ({
  min: { x: cx - hx, y: y0, z: cz - hz },
  max: { x: cx + hx, y: y0 + h, z: cz + hz },
});

/** The boxes you collide with. */
export function miniBoxes(m: MiniSpec): Box[] {
  const { x, y, z } = m.pos;
  const hx = (m.turn ? m.d : m.w) / 2, hz = (m.turn ? m.w : m.d) / 2;
  switch (m.kind) {
    case 'tree':
      // Just its trunk and the bottom of its crown: you push through the leaves
      return [box(x, y, z, Math.min(hx, 0.3), m.h, Math.min(hz, 0.3))];
    case 'church': {
      // Its nave, and its steeple at the front
      return [box(x, y, z, hx, m.h * 0.45, hz), box(x, y, z + (m.turn ? 0 : hz * 0.7), Math.min(hx, hz) * 0.32, m.h, Math.min(hx, hz) * 0.32)];
    }
    default:
      return [box(x, y, z, hx, m.h, hz)];
  }
}

/** A small seeded random (the town's laid out the same every time). */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
