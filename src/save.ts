// What the player has won, kept in the browser between visits.
import { BOSS_DEFS, type BossKind } from './game/boss';
import { WEAPONS, type WeaponId } from './game/weapons';

const KEY = 'ultraguy3d.save';

export interface Save {
  weapons: WeaponId[];
  /** Bosses beaten (their stage shows a check on the stage select). */
  beaten: BossKind[];
}

export function loadSave(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save>;
    const weapons = Array.isArray(raw.weapons) ? raw.weapons.filter((w): w is WeaponId => w in WEAPONS) : [];
    // Saves from before the stage select: having a boss's weapon means you beat him.
    const beaten = Array.isArray(raw.beaten)
      ? raw.beaten.filter((b): b is BossKind => b in BOSS_DEFS)
      : (Object.keys(BOSS_DEFS) as BossKind[]).filter((b) => weapons.includes(BOSS_DEFS[b].reward));
    return { weapons, beaten };
  } catch {
    return { weapons: [], beaten: [] };
  }
}

export function storeSave(save: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Private browsing or storage full: play on without saving.
  }
}
