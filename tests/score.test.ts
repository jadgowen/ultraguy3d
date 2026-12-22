// The champions' tunes (src/game/score.ts), and whose is playing (src/play/soundscape.ts). (Each stage's sound: src/ambience.ts.)
import { describe, expect, it } from 'vitest';
import { PLACES } from '../src/ambience';
import { HEAT, TUNES, notesAt, stepTime, type TuneId } from '../src/game/score';
import { CHAMPIONS } from '../src/levels/champions';
import { CHAPTERS } from '../src/levels/index';
import { tuneNow } from '../src/play/soundscape';

const ids = Object.keys(TUNES) as TuneId[];
describe("the champions' tunes", () => {
  it('has one for each of them, and no two the same', () => {
    for (const c of Object.values(CHAMPIONS)) expect(TUNES[c.kind], c.kind).toBeTruthy();
    expect(new Set(ids.map((id) => TUNES[id].lead.join())).size).toBe(ids.length);
    expect(new Set(ids.map((id) => TUNES[id].sound)).size).toBe(ids.length);
  });

  it('is written in whole bars', () => {
    for (const id of ids) {
      const t = TUNES[id];
      expect(t.chords.length, id).toBe(8);
      expect(t.lead.length, id).toBe(8);
      for (const row of [...t.lead, t.arp, t.bass, t.kick, t.snare, t.hat, t.own]) expect(row.length, `${id} ${row}`).toBe(16);
    }
  });

  it("is in tune: what's held on the front of each bar belongs to its chord", () => {
    for (const id of ids) {
      const t = TUNES[id];
      t.lead.forEach((row, bar) => {
        const c = row[0] === '.' ? -1 : parseInt(row[0], 16);
        if (c >= 0) expect([0, 2, 4], `${id} bar ${bar + 1}`).toContain((((c - t.chords[bar]) % 7) + 7) % 7);
      });
    }
  });

  it("piles on, and speeds up, when it's half beaten; and WINDUP runs down", () => {
    for (const id of ids) {
      const t = TUNES[id], all = (hot: boolean) => Array.from({ length: 128 }, (_, i) => notesAt(t, 128 + i, hot).length).reduce((a, b) => a + b);
      expect(all(true), id).toBeGreaterThan(all(false));
      expect(stepTime(t, 0, true)).toBeCloseTo(stepTime(t, 0) / HEAT.faster);
    }
    expect(stepTime(TUNES.windup, 127)).toBeGreaterThan(stepTime(TUNES.windup, 0) * 1.15);
  });

  it('plays while there is something to play it for', () => {
    const c = (state: string, hp: number) => ({ champ: { state, hp, max: 10, spec: { kind: 'snips' } }, mini: null, deep: null }) as never;
    expect(tuneNow(c('waiting', 10))).toBeNull();
    expect(tuneNow(c('on', 10))).toEqual({ id: 'snips', hot: false });
    expect(tuneNow(c('on', 4))).toEqual({ id: 'snips', hot: true });
    expect(tuneNow(c('dying', 0))).toBeNull();
  });
});

it('everywhere you walk about sounds like somewhere', () => {
  for (const id of Object.keys(CHAPTERS)) if (id !== 'sortie') expect(PLACES[id as keyof typeof PLACES], id).toBeTruthy();
});
