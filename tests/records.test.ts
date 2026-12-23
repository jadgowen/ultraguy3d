// What the Sketchbook remembers (src/game/records.ts), and what it pays.
import { describe, expect, it } from 'vitest';
import { EARNED, NO_RECORDS, PAY, clock, readRecords, wentDown, wonBout } from '../src/game/records';
import { FIGHTERS } from '../src/levels/bouts';
import { SKINS } from '../src/game/skins';

describe('records', () => {
  it('keeps the quickest; without a scratch once is for good; as it was and EX are two things', () => {
    const r = NO_RECORDS();
    expect(wonBout(r, 'vertex', false, 80, 2)).toMatchObject({ first: true, record: true, clean: false, bolts: PAY.first });
    expect(wonBout(r, 'vertex', false, 90, 0)).toMatchObject({ first: false, record: false, clean: true, bolts: PAY.again });
    expect(wonBout(r, 'vertex', false, 70, 1)).toMatchObject({ record: true });
    expect(r.bouts.vertex).toEqual({ best: 70, clean: true, ex: null, exClean: false });
    expect(wonBout(r, 'vertex', true, 120, 3).bolts).toBe(PAY.exFirst);
    expect(r.bouts.vertex!.ex).toBe(120);
  });
  it('everybody EX is a suit, on the last of them and not before; a long SURVIVAL is another', () => {
    const r = NO_RECORDS(), got = FIGHTERS.map((f) => wonBout(r, f, true, 100, 1).suit);
    expect(got.slice(0, -1).every((s) => s === null)).toBe(true);
    expect(got.at(-1)).toBe('inked');
    expect(wentDown(r, EARNED.round - 1, 500).suit).toBeNull();
    expect(wentDown(r, EARNED.round, 600)).toEqual({ record: true, suit: 'paper' });
    expect(wentDown(r, EARNED.round, 700).record).toBe(false);
    expect(wentDown(r, EARNED.round, 550).record).toBe(true);
    expect(SKINS.paper.earn).toContain(`round ${EARNED.round}`);
  });
  it('comes back out of a save as it went in, and rubbish in one is left out', () => {
    const r = NO_RECORDS();
    wonBout(r, 'cull', true, 150.5, 0);
    wentDown(r, 8, 400);
    expect(readRecords(JSON.parse(JSON.stringify(r)))).toEqual(r);
    expect(readRecords({ bouts: { nobody: { best: 1 }, edge: { best: -4, clean: 'yes', ex: 'x' } }, survival: { round: 'a' } })).toEqual({ bouts: { edge: { best: null, clean: false, ex: null, exClean: false } }, survival: null, rush: null });
    for (const v of [null, undefined, 4, 'x', []]) expect(readRecords(v)).toEqual(NO_RECORDS());
  });
  it('reads as a clock', () => { expect(clock(83.46)).toBe('1:23.4'); expect(clock(59.99)).toBe('0:59.9'); });
});
