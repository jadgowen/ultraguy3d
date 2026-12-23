// THE TUESDAY CUP (src/game/cup.ts), and BOSS RUSH (src/game/gauntlet.ts).
import { describe, expect, it } from 'vitest';
import { CARDS, oneOnly } from '../src/game/cards';
import { CUP_NEEDS, cupPrize, cupRules, cupWon, nextRound, startCup, yourMatch } from '../src/game/cup';
import { MEDALS, PATCH, RUSH_PAY, patched, rushBetter, rushBolts, rushDown, rushMedal, startRush } from '../src/game/gauntlet';
import { NO_CARDS, PLAYER_IDS, readCards } from '../src/game/players';
import { NO_RECORDS, readRecords } from '../src/game/records';
import { FIGHTERS } from '../src/levels/bouts';
import { seeded } from './cityBot';

const DONE = ['mission1', 'mission2', 'mission3', 'depthworks', 'mission4', 'railyard', 'mission5', 'mission6', 'walker', 'mission7', 'vantage', 'mission8', 'sortie', 'mission9'];

describe('THE TUESDAY CUP', () => {
  it('eight of you, all different, you among them; win three and it is yours', () => {
    for (let s = 1; s <= 30; s++) {
      const rng = seeded(s), c = startCup(PLAYER_IDS, rng), cards = NO_CARDS();
      expect(new Set(c.rounds[0]).size).toBe(CUP_NEEDS + 1);
      for (let r = 0; r < 3; r++) {
        const who = yourMatch(c)!;
        expect(who).not.toBe('you');
        expect(cupRules(who)).toContain('sudden');
        nextRound(c, true, cards, DONE, rng);
        expect(c.rounds[r + 1].length).toBe(4 >> r);
        expect(c.rounds[r + 1]).not.toContain(who);
        for (const e of c.rounds[r + 1]) expect(c.rounds[r]).toContain(e);
      }
      expect(cupWon(c)).toBe(true);
      expect(yourMatch(c)).toBeNull();
    }
  });
  it('lose, and you are out: whoever beat you goes on, and somebody else wins it', () => {
    for (let s = 1; s <= 30; s++) {
      const rng = seeded(s), c = startCup(PLAYER_IDS, rng), who = yourMatch(c);
      nextRound(c, false, NO_CARDS(), DONE, rng);
      expect(c.rounds[1]).toContain(who);
      expect(c.rounds.map((r) => r.length)).toEqual([8, 4, 2, 1]);
      expect(c.rounds.slice(1).flat()).not.toContain('you');
      expect([yourMatch(c), cupWon(c)]).toEqual([null, false]);
    }
  });
  it('the prize is a good card, never a one-of-a-kind, and one you have not got while there is one', () => {
    const cards = NO_CARDS();
    for (let s = 1; s < 60; s++) {
      const id = cupPrize(cards, seeded(s));
      expect(oneOnly(id)).toBe(false);
      expect(CARDS[id].level).toBeGreaterThanOrEqual(5);
      expect(cards.have[id]).toBeUndefined();
      if (s % 6 === 0 && s < 30) cards.have[id] = 1;
    }
  });
  it('kept in the save; and a save from before has none', () => {
    expect(readCards({ ...NO_CARDS(), cups: 3 }).cups).toBe(3);
    expect([readCards({ begun: true }).cups, readCards({ cups: 'x' }).cups, readCards({ cups: -2 }).cups]).toEqual([0, 0, 0]);
  });
});

describe('BOSS RUSH', () => {
  it('everybody in turn; what is left of you carries over, patched up a bit and never past full', () => {
    const r = startRush(FIGHTERS);
    expect(patched(r, 28)).toBe(28);
    expect(rushDown(r, 60, 2, 1)).toBe(false);
    expect(r.list[r.at]).toBe(FIGHTERS[1]);
    expect(patched(r, 28)).toBe(Math.ceil(1 + 28 * PATCH));
    rushDown(r, 60, 0, 27);
    expect(patched(r, 28)).toBe(28);
    rushDown(r, 60, 0, null); // (flying: as you were)
    expect(r.hp).toBe(27);
    expect(rushMedal(r)).toBeNull();
    expect(rushBolts(r)).toBe(3 * RUSH_PAY.each);
  });
  it('medals only for all of them, by the clock', () => {
    for (const [each, medal] of [[MEDALS.gold, 'gold'], [MEDALS.silver, 'silver'], [MEDALS.silver + 1, 'bronze']] as const) {
      const r = startRush(FIGHTERS.slice(0, 4));
      for (let i = 0; i < 4; i++) expect(rushDown(r, each, 0, 10)).toBe(i === 3);
      expect(rushMedal(r)).toBe(medal);
      expect(rushBolts(r)).toBe(4 * RUSH_PAY.each + RUSH_PAY.all);
    }
  });
  it('further beats quicker, then quicker beats slower; and it is kept', () => {
    const b = (at: number, of: number, time: number) => ({ at, of, time, medal: null });
    expect(rushBetter(b(1, 14, 900), null)).toBe(true);
    expect(rushBetter(b(5, 14, 900), b(4, 14, 100))).toBe(true);
    expect(rushBetter(b(5, 14, 90), b(5, 14, 100))).toBe(true);
    expect(rushBetter(b(5, 14, 110), b(5, 14, 100))).toBe(false);
    const r = { ...NO_RECORDS(), rush: { at: 14, of: 14, time: 812.4, medal: 'gold' as const } };
    expect(readRecords(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(readRecords({ rush: { at: 'x' } }).rush).toBeNull();
    expect(readRecords({ rush: { at: 99, of: 14, time: -1, medal: 'tin' } }).rush).toEqual({ at: 14, of: 14, time: 0, medal: null });
  });
});
