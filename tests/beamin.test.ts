// Beaming in at a mission's start: READY, the beam drops, he forms; nothing moves until he has. And
// beaming out at the end of one, home, where Rivet fits what you took off the boss.
import { describe, expect, it } from 'vitest';
import { BEAM_IN, BEAM_OUT, BEAM_OUT_TOTAL, BEAM_TOTAL, beamHolds, beamOutAt, beamOutPhase, beamPhase, beamsIn, beamsOut, heroFormed, heroStays } from '../src/game/beamin';
import { SHELL, Sim, VICTORY_TIME } from '../src/game/sim';
import { HAULER } from '../src/levels/hauler';
import { ALL_TOOLS, WORN_TOOLS, type ToolId } from '../src/game/tools';
import { stepForging } from '../src/render/kit';
import { FIT } from '../src/story/script';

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
    for (const c of ['mission1', 'mission5', 'mission9']) expect(beamsIn(c)).toBe(true);
    for (const c of ['prologue', 'hub', 'homecoming', 'hauler', null]) expect(beamsIn(c)).toBe(false);
  });
});

describe('beaming out', () => {
  it("is the win's last moments: the column gathers, he goes up it, then it's gone", () => {
    expect(BEAM_OUT_TOTAL).toBeLessThan(VICTORY_TIME / 2); // (YOU GOT ... gets its time first)
    expect(beamOutAt(VICTORY_TIME)).toBeNull();
    expect(beamOutAt(0)).toBeNull();
    expect(beamOutAt(BEAM_OUT_TOTAL)).toBe(0);
    expect(beamOutPhase(beamOutAt(BEAM_OUT_TOTAL - 0.1)!).phase).toBe('gather');
    expect(beamOutPhase(BEAM_OUT.gather + 0.01).phase).toBe('lift');
    expect(beamOutPhase(BEAM_OUT_TOTAL - 0.01).phase).toBe('gone');
    expect(heroStays(BEAM_OUT.gather - 0.01)).toBe(true);
    expect(heroStays(BEAM_OUT.gather)).toBe(false);
  });

  it('the missions that go home beam out; the last one ends in the credits', () => {
    for (const c of ['mission1', 'mission2', 'mission8']) expect(beamsOut(c)).toBe(true);
    for (const c of ['mission9', 'hub', 'hauler', null]) expect(beamsOut(c)).toBe(false);
  });
});

describe("Rivet's fitting", () => {
  it('has lines for every tool: what he does, then how it works', () => {
    for (const t of ALL_TOOLS) {
      expect(FIT[t].before.length).toBeGreaterThan(0);
      expect(FIT[t].after.length).toBeGreaterThan(0);
      expect(FIT[t].before.some((l) => l.who === 'RIVET')).toBe(true);
    }
  });

  it("a tool he hasn't fitted doesn't work; once he has, it does", () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: [] });
    expect(sim.tools.has('springBoots')).toBe(false);
    sim.fitTool('springBoots');
    expect(sim.tools.has('springBoots')).toBe(true);
    sim.fitTool('aegisShell');
    expect(sim.shell).toBe(SHELL.max); // the shell comes on full
  });
});

describe('forged onto him', () => {
  it('ends, whatever it is: the ones with nothing to wear (the Vertex Boots, the Clip Dash) too', () => {
    const forging = new Map<ToolId, number>(ALL_TOOLS.map((t) => [t, 0]));
    const wears = (t: ToolId) => WORN_TOOLS.includes(t);
    for (let i = 0; i < 300; i++) stepForging(forging, 1 / 60, wears);
    expect(forging.has('springBoots')).toBe(false);
    expect(forging.has('clipDash')).toBe(false);
    expect(forging.has('edgeBlade')).toBe(true); // (its piece takes it off, when it's settled)
  });
});
