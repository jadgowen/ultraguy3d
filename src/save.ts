// What the player has won, kept in the browser between visits.
import { BOSS_DEFS, type BossKind } from './game/boss';
import { ALL_TOOLS, type ToolId } from './game/tools';
import { SKINS, type SkinId } from './game/skins';
import { UPGRADES, type UpgradeId } from './game/upgrades';
import { WEAPONS, type WeaponId } from './game/weapons';
import { CHAPTERS, type Chapter } from './levels';

const KEY = 'ultraguy3d.save';

export interface Save {
  weapons: WeaponId[];
  /** Bosses beaten (their stage shows a check on the stage select). */
  beaten: BossKind[];
  /** The story: where you're up to (null: not started), and the Creator's notes you've found. */
  chapter: Chapter | null;
  /** Tools won in the story, and missions done. */
  tools: ToolId[];
  /** Tools won that Rivet hasn't fitted yet (he does, back home): they don't work, or show, till he has. */
  fitting: ToolId[];
  done: string[];
  notes: string[];
  /** People you've talked to (their first conversation is only once). */
  met: string[];
  /** Bolts to spend at Rivet's bench, and the upgrades he's fitted. */
  bolts: number;
  upgrades: UpgradeId[];
  /** Suits bought at the bench (CLASSIC's always yours), and the one he's wearing. */
  skins: SkinId[];
  skin: SkinId;
  /** The range's best time (seconds), if it's been cleared (saved as beachBest: the wide beach's course; the
   *  old, smaller course's rangeBest is left behind). */
  rangeBest: number | null;
}

export function loadSave(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Save>;
    const weapons = Array.isArray(raw.weapons) ? raw.weapons.filter((w): w is WeaponId => w in WEAPONS) : [];
    // Saves from before the stage select: having a boss's weapon means you beat him.
    const beaten = Array.isArray(raw.beaten)
      ? raw.beaten.filter((b): b is BossKind => b in BOSS_DEFS)
      : (Object.keys(BOSS_DEFS) as BossKind[]).filter((b) => { const r = BOSS_DEFS[b].reward; return r !== null && weapons.includes(r); });
    const chapter = typeof raw.chapter === 'string' && raw.chapter in CHAPTERS ? raw.chapter : null;
    const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
    const tools = strings(raw.tools).filter((t): t is ToolId => (ALL_TOOLS as string[]).includes(t));
    const fitting = strings(raw.fitting).filter((t): t is ToolId => tools.includes(t as ToolId));
    const bolts = typeof raw.bolts === 'number' && Number.isFinite(raw.bolts) ? Math.max(0, Math.floor(raw.bolts)) : 0;
    const upgrades = strings(raw.upgrades).filter((u): u is UpgradeId => u in UPGRADES);
    const skins = strings(raw.skins).filter((k): k is SkinId => k in SKINS);
    const skin = typeof raw.skin === 'string' && raw.skin in SKINS && (raw.skin === 'classic' || skins.includes(raw.skin as SkinId)) ? (raw.skin as SkinId) : 'classic';
    const kept = (raw as { beachBest?: unknown }).beachBest;
    const rangeBest = typeof kept === 'number' && Number.isFinite(kept) && kept > 0 ? kept : null;
    return { weapons, beaten, chapter, notes: strings(raw.notes), met: strings(raw.met), tools, fitting, done: strings(raw.done), bolts, upgrades, skins, skin, rangeBest };
  } catch {
    return { weapons: [], beaten: [], chapter: null, notes: [], met: [], tools: [], fitting: [], done: [], bolts: 0, upgrades: [], skins: [], skin: 'classic', rangeBest: null };
  }
}

export function storeSave(save: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...save, rangeBest: undefined, beachBest: save.rangeBest }));
  } catch {
    // Private browsing or storage full: play on without saving.
  }
}
