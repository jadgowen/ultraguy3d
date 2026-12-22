// BOLTS and Rivet's bench (docs/story.md, "Home base"): CULL's machines give up bolts when they're beaten (straight to you), and
// bosses leave a pile. Back aboard the Hauler, Rivet turns them into two things: LEVELS (armour, shield, blaster: the same
// three, again and again, each dearer than the last), and upgrades for what you've got, one of each. Pure logic: what each
// costs and does, and the bolts' drop. Tested in tests/upgrades.test.ts.
import type { Pickup } from './pickups';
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
  chargeCoil: { name: 'CHARGE COIL', blurb: 'The Ultra Blast is ready again in 2 seconds, not 3.', price: 30, needs: null, colour: '#9fd8ff' },
  springCoils: { name: 'SPRING COILS', blurb: 'The double jump goes about 2 m up, not 1.35.', price: 30, needs: 'springBoots', colour: '#c8f040' },
  aegisCells: { name: 'AEGIS CELLS', blurb: 'The shell starts refilling 1.5 seconds after a hit, not 3, and fills twice as fast.', price: 45, needs: 'aegisShell', colour: '#5fe0ff' },
  longLine: { name: 'LONG LINE', blurb: 'The Ray Line reaches 36 m, not 24: 50% further.', price: 40, needs: 'rayLine', colour: '#ffcf3a' },
  plating: { name: 'ARMOUR PLATING', blurb: 'Every hit does a quarter less damage.', price: 60, needs: null, colour: '#ffb070' },
  pipMagnet: { name: "PIP'S MAGNET", blurb: "Pip pulls in what's dropped (capsules, bolts) from up to 5 m away.", price: 25, needs: null, colour: '#ff6a5a' },
};

/** What Rivet can go on making better, a level at a time. */
export type TrackId = 'armour' | 'shield' | 'damage';
export type Levels = Record<TrackId, number>;
export const NO_LEVELS: Levels = { armour: 0, shield: 0, damage: 0 };

/**
 * The three tracks: what a level adds, and how many there are. (Harder fights to come? Raise `most`: what a level costs
 * and does carries on by itself, and the gauges draw however many bars there are.)
 */
export const TRACKS: Record<TrackId, { name: string; unit: string; step: number; most: number; needs: ToolId | null; colour: string }> = {
  armour: { name: 'ARMOUR', unit: 'life', step: 4, most: 5, needs: null, colour: '#ffb070' },
  shield: { name: 'SHIELD', unit: 'Aegis Shell', step: 2, most: 5, needs: 'aegisShell', colour: '#5fe0ff' },
  damage: { name: 'BLASTER', unit: 'damage', step: 0.15, most: 5, needs: null, colour: '#ffcf3a' },
};
export const TRACK_ORDER = Object.keys(TRACKS) as TrackId[];

/** What the next level costs (from the one you're at): 25, 40, 60, 85, 115, 150... */
export function levelPrice(at: number): number {
  return 25 + 15 * at + 2.5 * at * (at - 1);
}

/** What a track gives at a level: bars of life or shell over the first, or how many times the damage. */
export const lifeAt = (level: number, base: number) => base + TRACKS.armour.step * level;
export const shellAt = (level: number, base: number) => base + TRACKS.shield.step * level;
export const powerAt = (level: number) => 1 + TRACKS.damage.step * level;

/** Whether a track's next level can be had. */
export function canLevel(id: TrackId, at: number, bolts: number, tools: readonly ToolId[]): 'owned' | 'needs' | 'short' | 'ok' {
  const t = TRACKS[id];
  if (at >= t.most) return 'owned';
  if (t.needs && !tools.includes(t.needs)) return 'needs';
  return bolts < levelPrice(at) ? 'short' : 'ok';
}

/** Levels as they were saved, tidied (nothing daft, nothing over the top). */
export function readLevels(raw: unknown): Levels {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, out = { ...NO_LEVELS };
  for (const id of TRACK_ORDER) { const v = r[id]; if (typeof v === 'number' && Number.isFinite(v)) out[id] = Math.max(0, Math.min(TRACKS[id].most, Math.floor(v))); }
  return out;
}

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
  /** A boss's pile (more than its champion's: src/game/champion.ts). */
  boss: 45,
};

/**
 * Bolts out of a beaten machine: how many (0: none). They're yours on the spot, not dropped, so a machine
 * knocked off the map (or beaten across a gap) still pays.
 */
export function rollBolts(rng: () => number): number {
  const r = rng();
  if (r >= BOLTS.drop) return 0;
  return r < BOLTS.drop * BOLTS.dropBig ? BOLTS.big : BOLTS.small;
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
