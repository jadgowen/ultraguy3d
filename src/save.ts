// What the player has won, kept in the browser between visits.
import { BOSS_DEFS, type BossKind } from './game/boss';
import { WEAPONS, type WeaponId } from './game/weapons';

const KEY = 'ultraguy3d.save';

export interface Save {
  weapons: WeaponId[];
  /** Bosses beaten (their stage shows a check on the stage select). */
  beaten: BossKind[];
  /** The story: where you're up to (null: not started), and the Creator's notes you've found. */
  chapter: 'prologue' | 'hub' | null;
  notes: string[];
  /** People you've talked to (their first conversation is only once). */
  met: string[];
}

export function loadSave(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save>;
    const weapons = Array.isArray(raw.weapons) ? raw.weapons.filter((w): w is WeaponId => w in WEAPONS) : [];
    // Saves from before the stage select: having a boss's weapon means you beat him.
    const beaten = Array.isArray(raw.beaten)
      ? raw.beaten.filter((b): b is BossKind => b in BOSS_DEFS)
      : (Object.keys(BOSS_DEFS) as BossKind[]).filter((b) => weapons.includes(BOSS_DEFS[b].reward));
    const chapter = raw.chapter === 'prologue' || raw.chapter === 'hub' ? raw.chapter : null;
    const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
    return { weapons, beaten, chapter, notes: strings(raw.notes), met: strings(raw.met) };
  } catch {
    return { weapons: [], beaten: [], chapter: null, notes: [], met: [] };
  }
}

export function storeSave(save: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Private browsing or storage full: play on without saving.
  }
}
