// Beaming in at a mission's start: READY, the beam drops, he forms; nothing moves until he has.
import { describe, expect, it } from 'vitest';
import { BEAM_IN, BEAM_TOTAL, beamHolds, beamPhase, beamsIn, heroFormed } from '../src/game/beamin';

describe('beaming in', () => {
  it('goes READY, then the drop, then he forms, then it is done', () => {
    expect(beamPhase(0).phase).toBe('ready');
    expect(beamPhase(BEAM_IN.ready + 0.01).phase).toBe('drop');
    expect(beamPhase(BEAM_IN.ready + BEAM_IN.drop + 0.01).phase).toBe('form');
    expect(beamPhase(BEAM_TOTAL + 0.01).phase).toBe('done');
    expect(beamPhase(BEAM_IN.ready / 2).k).toBeCloseTo(0.5, 5);
  });

  it('holds everything a few seconds, and he only shows once he forms', () => {
    expect(BEAM_TOTAL).toBeGreaterThan(2);
    expect(BEAM_TOTAL).toBeLessThan(4);
    expect(beamHolds(BEAM_TOTAL - 0.01)).toBe(true);
    expect(beamHolds(BEAM_TOTAL)).toBe(false);
    expect(heroFormed(BEAM_IN.ready)).toBe(false);
    expect(heroFormed(BEAM_IN.ready + BEAM_IN.drop)).toBe(true);
  });

  it('missions and stages beam in; the story walks between them do not', () => {
    for (const c of ['mission1', 'mission5', 'mission9', null]) expect(beamsIn(c)).toBe(true);
    for (const c of ['prologue', 'hub', 'homecoming', 'hauler']) expect(beamsIn(c)).toBe(false);
  });
});
