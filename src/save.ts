// What the player has won, kept in the browser between visits.
import { WEAPONS, type WeaponId } from './game/weapons';

const KEY = 'ultraguy3d.save';

export interface Save {
  weapons: WeaponId[];
}

export function loadSave(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save>;
    const weapons = Array.isArray(raw.weapons) ? raw.weapons.filter((w): w is WeaponId => w in WEAPONS) : [];
    return { weapons };
  } catch {
    return { weapons: [] };
  }
}

export function storeSave(save: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Private browsing or storage full: play on without saving.
  }
}
