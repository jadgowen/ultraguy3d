// How hard it is: EASY, NORMAL or HARD, picked for each file (and changed whenever you like, in OPTIONS).
// It leaves every fight as it was made: the same moves, the same tells, the same life on the machines. What
// changes is what a mistake costs, how fast what's fired gets to you, and how hard you hit.
export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'normal', 'hard'];

export interface Rules {
  name: string;
  blurb: string;
  /** What hits you, and what you hit, times this. */
  taken: number;
  dealt: number;
  /** How fast their shots go; and the world's edge, coming after you. */
  shots: number;
  chase: number;
}

export const RULES: Record<Difficulty, Rules> = {
  easy: { name: 'EASY', blurb: 'Hits take half. Shots come slower, and yours hit harder.', taken: 0.5, dealt: 1.35, shots: 0.75, chase: 0.8 },
  normal: { name: 'NORMAL', blurb: 'As it was made.', taken: 1, dealt: 1, shots: 1, chase: 1 },
  hard: { name: 'HARD', blurb: 'Hits take half as much again. Shots come faster.', taken: 1.5, dealt: 1, shots: 1.2, chase: 1.1 },
};

/** What a hit takes: whole bars, one at the least; and what would finish you outright still does. */
export function hitTakes(amount: number, fatal: number, taken: number): number {
  if (amount <= 0 || amount >= fatal || taken === 1) return amount;
  return Math.max(Math.min(1, amount), Math.round(amount * taken));
}

export function readDifficulty(v: unknown): Difficulty {
  return DIFFICULTIES.includes(v as Difficulty) ? (v as Difficulty) : 'normal';
}
