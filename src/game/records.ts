// What the Sketchbook remembers: the best you've done against each boss, as it was and as CULL's drawn it since (EX), and
// how far you've got in SURVIVAL. And what it pays. Pure; kept in the save (src/save.ts).
import { type Fighter, FIGHTERS } from '../levels/bouts';
import { type RushBest } from './gauntlet';
import type { SkinId } from './skins';

export interface Beaten {
  /** The quickest (seconds; null: not yet), and whether you've ever done it without a scratch. */
  best: number | null;
  clean: boolean;
  ex: number | null;
  exClean: boolean;
}
export interface Records { bouts: Partial<Record<Fighter, Beaten>>; survival: { round: number; time: number } | null; rush: RushBest | null }
export const NO_RECORDS = (): Records => ({ bouts: {}, survival: null, rush: null });

/** Bolts: a first win, and any after; EX, the same. */
export const PAY = { first: 15, again: 5, exFirst: 60, exAgain: 15 };
/** The suits it gives you: every boss beaten EX; and SURVIVAL past this round. */
export const EARNED = { inked: 'inked' as SkinId, paper: 'paper' as SkinId, round: 12 };

const positive = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
/** From a save, whatever's in it. */
export function readRecords(raw: unknown): Records {
  const out = NO_RECORDS(), r = (raw && typeof raw === 'object' ? raw : {}) as { bouts?: Record<string, Partial<Beaten>>; survival?: { round?: unknown; time?: unknown }; rush?: { at?: unknown; of?: unknown; time?: unknown; medal?: unknown } };
  for (const who of FIGHTERS) {
    const b = r.bouts?.[who];
    if (b && typeof b === 'object') out.bouts[who] = { best: positive(b.best), clean: b.clean === true, ex: positive(b.ex), exClean: b.exClean === true };
  }
  const round = positive(r.survival?.round);
  if (round) out.survival = { round: Math.floor(round), time: positive(r.survival?.time) ?? 0 };
  const at = positive(r.rush?.at), of = positive(r.rush?.of);
  if (at && of) out.rush = { at: Math.min(Math.floor(at), Math.floor(of)), of: Math.floor(of), time: positive(r.rush?.time) ?? 0, medal: (['gold', 'silver', 'bronze'] as const).find((m) => m === r.rush?.medal) ?? null };
  return out;
}

/** You've won. Writes it down; what's new about it, and what it's worth. */
export function wonBout(r: Records, who: Fighter, ex: boolean, time: number, hits: number): { first: boolean; record: boolean; clean: boolean; bolts: number; suit: SkinId | null } {
  const b = (r.bouts[who] ??= { best: null, clean: false, ex: null, exClean: false }), had = ex ? b.ex : b.best, first = had === null, record = first || time < had;
  if (record) { if (ex) b.ex = time; else b.best = time; }
  if (!hits) { if (ex) b.exClean = true; else b.clean = true; }
  const all = ex && first && FIGHTERS.every((f) => r.bouts[f]?.ex);
  return { first, record, clean: !hits, bolts: ex ? (first ? PAY.exFirst : PAY.exAgain) : first ? PAY.first : PAY.again, suit: all ? EARNED.inked : null };
}

/** SURVIVAL's over. (Further's better; as far in less time's better too.) */
export function wentDown(r: Records, round: number, time: number): { record: boolean; suit: SkinId | null } {
  const had = r.survival, record = !had || round > had.round || (round === had.round && time < had.time);
  if (record) r.survival = { round, time };
  return { record, suit: round >= EARNED.round ? EARNED.paper : null };
}

/** 83.4: 1:23.4 */
export const clock = (t: number): string => { const d = Math.floor(t * 10) / 10; return `${Math.floor(d / 60)}:${(d % 60).toFixed(1).padStart(4, '0')}`; };
