// The bosses' ends (src/game/finale.ts): nothing hurts you while one goes; it lasts as long as it says; and you can cut
// it short once you've seen the start.
import { describe, expect, it } from 'vitest';
import { type SimInput, Sim } from '../src/game/sim';
import { FINALE, HAND_BACK, SKIP_AFTER } from '../src/game/finale';
import { CHAPTERS, type Chapter } from '../src/levels/index';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
const STAGES: Chapter[] = ['mission1', 'mission2', 'mission3', 'mission4', 'mission5', 'mission6', 'mission7', 'depthworks', 'mission8', 'walker', 'vantage', 'mission9'];

/** In the stage, with its boss just beaten. */
function beaten(id: Chapter): Sim {
  const sim = new Sim(CHAPTERS[id].level, () => 0.5, [], { tools: [] }), b = sim.boss!;
  Object.assign(sim.player.pos, { x: b.pos.x, y: b.pos.y + 0.1, z: b.pos.z + 9 });
  b.hp = 0;
  b.mode = 'dying';
  b.t = 0;
  return sim;
}

describe("the bosses' ends", () => {
  for (const id of STAGES) {
    it(`${id}: a film, as long as it says; nothing hurts you; then it's won`, () => {
      const sim = beaten(id), kind = sim.boss!.kind, F = FINALE[kind]!;
      expect(F.breakAt).toBeLessThan(F.time - HAND_BACK);
      expect(sim.finale).toBe(true);
      sim.hurt(5, null, true);
      expect(sim.hp).toBe(sim.maxHp);
      let t = 0;
      while (sim.finale && t < 20) { sim.step({ ...idle, moveZ: 1, fireHeld: true }, DT); t += DT; }
      expect(t).toBeGreaterThan(F.time - 0.1);
      expect(t).toBeLessThan(F.time + 0.1);
      expect(sim.boss!.mode).toBe('dead');
      expect(sim.winning).toBeGreaterThan(0);
    });
  }
  it('JUMP cuts it short, but not at the very start', () => {
    const sim = beaten('mission1');
    sim.step({ ...idle, jumpPressed: true }, DT);
    expect(sim.finale).toBe(true);
    for (let t = 0; t < SKIP_AFTER + 0.1; t += DT) sim.step(idle, DT);
    sim.step({ ...idle, jumpPressed: true }, DT);
    expect(sim.finale).toBe(false);
  });
});
