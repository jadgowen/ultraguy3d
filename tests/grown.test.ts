// Round 172: wardens and rammers grown by GROWN. Stages place them by their old size: each must still stand clear.
import { describe, expect, it } from 'vitest';
import { bodyBox } from '../src/game/collision';
import { GROWN, RAMMER, WARDEN, createEnemy, sizeOf } from '../src/game/enemies';
import { Sim } from '../src/game/sim';
import { CHAPTERS } from '../src/levels';

describe('the grown machines', () => {
  it('are bigger, and only wardens and rammers', () => {
    expect(sizeOf('warden')).toBe(GROWN);
    expect(sizeOf('rammer')).toBe(GROWN);
    expect(sizeOf('hopper')).toBe(1);
    expect(WARDEN.body.hi.y - WARDEN.body.lo.y).toBeCloseTo(1.5 * GROWN, 5);
  });

  it('placed at their old height, their feet stay where they were', () => {
    const r = createEnemy({ kind: 'rammer', pos: { x: 0, y: 0.6, z: 0 } });
    expect(r.pos.y + RAMMER.body.lo.y).toBeCloseTo(0.6 - 0.55, 5);
    const w = createEnemy({ kind: 'warden', pos: { x: 0, y: 0.8, z: 0 } });
    expect(w.pos.y + WARDEN.body.lo.y).toBeCloseTo(0.8 - 0.75, 5);
  });

  it("every stage's wardens and rammers stand clear of its walls", () => {
    const bad: string[] = [];
    for (const [id, ch] of Object.entries(CHAPTERS)) {
      const level = ch.level;
      if (!level.enemies?.some((s) => s.kind === 'rammer' || s.kind === 'warden')) continue;
      const sim = new Sim(level, () => 0.5, [], { tools: [] });
      for (const e of sim.enemies) {
        if (e.kind !== 'rammer' && e.kind !== 'warden') continue;
        const k = e.kind === 'rammer' ? RAMMER : WARDEN;
        const b = bodyBox(e.pos, { lo: { ...k.body.lo, y: k.body.lo.y + 0.05 }, hi: k.body.hi });
        const hit = sim.solids.find((s) => b.min.x < s.max.x - 1e-3 && b.max.x > s.min.x + 1e-3 && b.min.y < s.max.y - 1e-3 && b.max.y > s.min.y + 1e-3 && b.min.z < s.max.z - 1e-3 && b.max.z > s.min.z + 1e-3);
        if (hit) bad.push(`${id} ${e.kind} at ${e.pos.x},${e.pos.z}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
