// Weapons: the Ultra Gun, plus one per boss. Boss weapons use energy (28 units, like health).
// Ids and names follow the 2D game; the eight wheel slots are the eight bosses' weapons.

export type WeaponId = 'buster' | 'spark' | 'quake' | 'thorn' | 'frost' | 'cyclone' | 'flame' | 'saw' | 'bubble';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  /** Energy per use (0: free). */
  cost: number;
  /** Arm cannon colours while equipped. */
  main: string;
  light: string;
  blurb: string;
}

export const MAX_ENERGY = 28;

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  // Ultraguy's own colours, as in the 2D game: orange armour (art/hero.mjs there)
  buster: { id: 'buster', name: 'ULTRA GUN', cost: 0, main: '#f28c28', light: '#ffc070', blurb: 'automatic fire; right click: the Ultra Blast' },
  spark: { id: 'spark', name: 'SPARK RING', cost: 3, main: '#3a2a6a', light: '#f8e040', blurb: 'a shield of sparks; fire again to throw it' },
  // Not in the 3D game yet: shown as locked slots on the wheel. (BUBBLE BOMB is Tide's, below.)
  quake: { id: 'quake', name: 'QUAKE WAVE', cost: 3, main: '#7a5230', light: '#d9a066', blurb: '' },
  thorn: { id: 'thorn', name: 'THORN RANG', cost: 2, main: '#2e7d32', light: '#e07ab0', blurb: '' },
  frost: { id: 'frost', name: 'FROST SPIKE', cost: 2, main: '#2a7fa8', light: '#bff0ff', blurb: '' },
  cyclone: { id: 'cyclone', name: 'CYCLONE', cost: 3, main: '#4a8a7a', light: '#d8fff0', blurb: '' },
  flame: { id: 'flame', name: 'FLAME BURST', cost: 2, main: '#a8321e', light: '#ffb347', blurb: '' },
  saw: { id: 'saw', name: 'SAW BLADE', cost: 2, main: '#5a5f66', light: '#c9cfd8', blurb: '' },
  bubble: { id: 'bubble', name: 'BUBBLE BOMB', cost: 1, main: '#5ab0f0', light: '#d8f0ff', blurb: 'bounces along the floor and bursts on what it hits' },
};

/** Wheel order: the Ultra Gun in the middle, the eight boss weapons around it clockwise from the top. */
export const WHEEL: WeaponId[] = ['spark', 'quake', 'thorn', 'frost', 'cyclone', 'flame', 'saw', 'bubble'];

export interface Arsenal {
  owned: WeaponId[];
  equipped: WeaponId;
  energy: Partial<Record<WeaponId, number>>;
}

export function createArsenal(owned: readonly WeaponId[] = []): Arsenal {
  const all: WeaponId[] = ['buster', ...owned.filter((w) => w !== 'buster')];
  return { owned: all, equipped: 'buster', energy: Object.fromEntries(all.map((w) => [w, MAX_ENERGY])) };
}

export function energyOf(a: Arsenal, id: WeaponId = a.equipped): number {
  return id === 'buster' ? MAX_ENERGY : (a.energy[id] ?? 0);
}

/** Spends energy for one use. False if there isn't enough. */
export function spend(a: Arsenal, id: WeaponId = a.equipped): boolean {
  const cost = WEAPONS[id].cost;
  if (cost === 0) return true;
  const e = energyOf(a, id);
  if (e < cost) return false;
  a.energy[id] = e - cost;
  return true;
}

/** Owned weapons in switching order (Q/E): Ultra Gun first, then wheel order. */
export function cycleOrder(a: Arsenal): WeaponId[] {
  return ['buster', ...WHEEL.filter((w) => a.owned.includes(w))];
}

export function cycled(a: Arsenal, step: number): WeaponId {
  const order = cycleOrder(a);
  const i = order.indexOf(a.equipped);
  return order[(i + step + order.length) % order.length];
}

/** The boss weapon that most needs refilling, or null if none does. */
export function neediest(a: Arsenal): WeaponId | null {
  let best: WeaponId | null = null;
  for (const w of a.owned) {
    if (w === 'buster') continue;
    const e = energyOf(a, w);
    if (e < MAX_ENERGY && (best === null || e < energyOf(a, best))) best = w;
  }
  return best;
}
