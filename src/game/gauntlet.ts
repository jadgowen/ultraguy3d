// BOSS RUSH: everybody you've beaten, one after another, on one life. You're patched up a bit between them, never right up.
// Pure (src/play/bout.ts runs it); the best you've done is kept with the rest of the Sketchbook's (src/game/records.ts).
import type { Fighter } from '../levels/bouts';

export interface Rush {
  /** Who, in the order you met them; and which of them's next (or now). */
  list: readonly Fighter[];
  at: number;
  /** Fighting, all told (seconds); and hit, this many times. */
  time: number;
  hits: number;
  /** What you'd left after the last one (null: nobody yet, or you've been flying). */
  hp: number | null;
}
/** How many it takes before there's a rush to have. */
export const RUSH_LEAST = 3;
/** Between two of them you get back this much of a full life. */
export const PATCH = 0.4;
/** A minute and a quarter each is gold; two's silver. All of them, of course: there's no medal for half. */
export const MEDALS = { gold: 75, silver: 120 };
export type Medal = 'gold' | 'silver' | 'bronze';
/** Bolts for each boss down, and for getting to the end. */
export const RUSH_PAY = { each: 6, all: 60 };

export const startRush = (list: readonly Fighter[]): Rush => ({ list, at: 0, time: 0, hits: 0, hp: null });
/** One down, in `time`, with `hp` left. True if that's everybody. */
export function rushDown(r: Rush, time: number, hits: number, hp: number | null): boolean {
  r.time += time;
  r.hits += hits;
  if (hp !== null) r.hp = hp;
  r.at++;
  return r.at >= r.list.length;
}
/** What you start the next one with, out of `max`. */
export const patched = (r: Rush, max: number): number => (r.hp === null ? max : Math.min(max, Math.max(1, Math.ceil(r.hp + max * PATCH))));
export const rushMedal = (r: Pick<Rush, 'time' | 'list' | 'at'>): Medal | null =>
  r.at < r.list.length ? null : r.time <= MEDALS.gold * r.list.length ? 'gold' : r.time <= MEDALS.silver * r.list.length ? 'silver' : 'bronze';
export const rushBolts = (r: Rush): number => r.at * RUSH_PAY.each + (r.at >= r.list.length ? RUSH_PAY.all : 0);
/** Further's better; then quicker. */
export const rushBetter = (a: RushBest, b: RushBest | null): boolean => !b || a.at > b.at || (a.at === b.at && (a.of > b.of || (a.of === b.of && a.time < b.time)));
export interface RushBest { at: number; of: number; time: number; medal: Medal | null }
