// BOLTS and Rivet's bench (docs/story.md, "Home base"): CULL's machines drop bolts when they're beaten, and
// bosses leave a pile. Back aboard the Hauler, Rivet turns them into upgrades for what you've got, one of
// each. Pure logic: what each costs and does, and the bolts' drop. Tested in tests/upgrades.test.ts.
import type { Vec3 } from './collision';
import type { Pickup } from './pickups';
import { v3 } from './collision';
import { PICKUP } from './pickups';
import type { ToolId } from './tools';

export type UpgradeId = 'chargeCoil' | 'springCoils' | 'aegisCells' | 'longLine' | 'plating' | 'pipMagnet';

export interface UpgradeDef {
  name: string;
  /** What it does, in a line. */
  blurb: string;
  price: number;
  /** The tool it improves (it can't be fitted until you have that). */
  needs: ToolId | null;
  colour: string;
}

export const UPGRADES: Record<UpgradeId, UpgradeDef> = {
  chargeCoil: { name: 'CHARGE COIL', blurb: 'The Ultra Gun charges half as fast again.', price: 30, needs: null, colour: '#9fd8ff' },
  springCoils: { name: 'SPRING COILS', blurb: 'A higher double jump.', price: 30, needs: 'springBoots', colour: '#c8f040' },
  aegisCells: { name: 'AEGIS CELLS', blurb: 'The shell starts refilling sooner, and refills twice as fast.', price: 45, needs: 'aegisShell', colour: '#5fe0ff' },
  longLine: { name: 'LONG LINE', blurb: 'The Ray Line reaches half as far again.', price: 40, needs: 'rayLine', colour: '#ffcf3a' },
  plating: { name: 'ARMOUR PLATING', blurb: 'Every hit does a quarter less.', price: 60, needs: null, colour: '#ffb070' },
  pipMagnet: { name: "PIP'S MAGNET", blurb: 'Pip pulls in capsules and bolts from a few metres away.', price: 25, needs: null, colour: '#ff6a5a' },
};

export const UPGRADE_ORDER = Object.keys(UPGRADES) as UpgradeId[];

/** What the upgrades change. */
export const UPGRADE = {
  /** Charge Coil: the charge builds this much faster. */
  chargeRate: 1.5,
  /** Spring Coils: the double jump's speed (TUNING.airJumpSpeed is 9: about 1.35 m; this, about 2 m). */
  airJumpSpeed: 11,
  /** Aegis Cells: seconds without a hit before it refills (SHELL.wait is 3), and bars a second (SHELL.refill is 4). */
  shellWait: 1.5,
  shellRefill: 8,
  /** Long Line: how far the Ray Line reaches (LINE.range is 24). */
  lineRange: 36,
  /** Armour Plating: what's left of a hit (at least 1). */
  plating: 0.75,
  /** Pip's Magnet: from how far (m), and how fast (m/s). */
  magnetRange: 5,
  magnetSpeed: 10,
};

export const BOLTS = {
  /** Chance a beaten machine drops bolts, and that it's a big handful. */
  drop: 0.7,
  dropBig: 0.2,
  /** A handful's worth, and a big one's. */
  small: 1,
  big: 3,
  /** A boss's pile. */
  boss: 20,
};

/** Bolts popping out of a beaten machine (beside where a capsule would), or null. */
export function rollBolt(at: Vec3, rng: () => number): Pickup | null {
  const r = rng();
  if (r >= BOLTS.drop) return null;
  const big = r < BOLTS.drop * BOLTS.dropBig;
  return { pos: { x: at.x + 0.35, y: at.y, z: at.z }, vel: v3(0, 6, 0), big, kind: 'bolt', fixed: false, life: PICKUP.dropLife, grounded: false };
}

export function boltValue(p: Pickup): number {
  return p.big ? BOLTS.big : BOLTS.small;
}

/** Whether an upgrade can be bought: already fitted, needs a tool you haven't got, too dear, or yes. */
export function canBuy(id: UpgradeId, bolts: number, owned: readonly UpgradeId[], tools: readonly ToolId[]): 'owned' | 'needs' | 'short' | 'ok' {
  const u = UPGRADES[id];
  if (owned.includes(id)) return 'owned';
  if (u.needs && !tools.includes(u.needs)) return 'needs';
  if (bolts < u.price) return 'short';
  return 'ok';
}

/** What a hit does once the plating's had its share (a fall, or anything meant to finish you, isn't softened). */
export function plated(amount: number, fatal: number): number {
  if (amount <= 0 || amount >= fatal) return amount;
  return Math.max(1, Math.round(amount * UPGRADE.plating));
}
