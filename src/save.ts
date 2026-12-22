// What the player has won, kept in the browser between visits.
import { ALL_TOOLS, type ToolId } from './game/tools';
import { SKINS, type SkinId } from './game/skins';
import { type Levels, NO_LEVELS, UPGRADES, type UpgradeId, readLevels } from './game/upgrades';
import { CHAPTERS, type Chapter } from './levels';

const KEY = 'ultraguy3d.save';

export interface Save {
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
  /** How far he's taken your armour, shield and blaster. */
  levels: Levels;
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
    return { chapter, notes: strings(raw.notes), met: strings(raw.met), tools, fitting, done: strings(raw.done), bolts, upgrades, levels: readLevels(raw.levels), skins, skin, rangeBest };
  } catch {
    return { chapter: null, notes: [], met: [], tools: [], fitting: [], done: [], bolts: 0, upgrades: [], levels: { ...NO_LEVELS }, skins: [], skin: 'classic', rangeBest: null };
  }
}

export function storeSave(save: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...save, rangeBest: undefined, beachBest: save.rangeBest }));
  } catch {
    // Private browsing or storage full: play on without saving.
  }
}
