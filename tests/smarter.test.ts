// Round 172: smarter machines: drones jink out of your sights, chasers swing round you, shooters take turns.
import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { DODGE, DRONE, FLANK, TURNS, createEnemy, flankPoint, stepEnemy } from '../src/game/enemies';
import { type SimInput, Sim } from '../src/game/sim';
import { MISSION2 } from '../src/levels/mission2';

const DT = 1 / 120;
const flat = [{ min: v3(-60, -1, -60), max: v3(60, 0, 60) }];

describe('smarter machines', () => {
  it('a drone in your sights while you fire jinks aside (and then not again for a while)', () => {
    const e = createEnemy({ kind: 'drone', pos: v3(0, 3, -12) });
    e.aware = true;
    const eye = v3(0, 3, 0), look = v3(0, 0, -1);
    const ctx = { target: v3(0, 1.2, 0), solids: flat, time: 0, killY: -50, rng: () => 0.1, firing: { from: eye, dir: look } };
    const x0 = e.spawn.x;
    stepEnemy(e, DT, ctx);
    expect(e.dodged).toBe(true);
    for (let t = 0; t < DODGE.time + 0.1; t += DT) stepEnemy(e, DT, { ...ctx, time: t });
    expect(Math.abs(e.spawn.x - x0)).toBeGreaterThan(DODGE.speed * DODGE.time * 0.8);
    e.dodged = false;
    stepEnemy(e, DT, ctx);
    expect(e.dodged).toBe(false);
  });

  it("not firing, or not in your sights, it doesn't", () => {
    const e = createEnemy({ kind: 'drone', pos: v3(8, 3, -12) });
    e.aware = true;
    const ctx = { target: v3(0, 1.2, 0), solids: flat, time: 0, killY: -50, rng: () => 0.1, firing: { from: v3(0, 3, 0), dir: v3(0, 0, -1) } };
    stepEnemy(e, DT, ctx);
    expect(e.dodged).toBeFalsy();
    const f = createEnemy({ kind: 'drone', pos: v3(0, 3, -12) });
    f.aware = true;
    stepEnemy(f, DT, { ...ctx, firing: null });
    expect(f.dodged).toBeFalsy();
  });

  it('chasers pick sides and swing round you; close in, they come straight', () => {
    const a = createEnemy({ kind: 'hopper', pos: v3(0, 0.5, -15) }, 0);
    const b = createEnemy({ kind: 'hopper', pos: v3(0, 0.5, -15) }, 1.7);
    const you = v3(0, 1.2, 0);
    const pa = flankPoint(a, you), pb = flankPoint(b, you);
    expect(Math.sign(pa.x)).toBe(-Math.sign(pb.x));
    expect(Math.abs(pa.x)).toBeCloseTo(FLANK.offset, 3);
    a.pos = v3(0, 0.5, -FLANK.near + 0.5);
    expect(flankPoint(a, you).x).toBeCloseTo(0, 5);
  });

  it(`only ${TURNS} shooters wind up at once: a crowd of drones takes turns`, () => {
    const sim = new Sim(MISSION2, () => 0.5, [], { tools: [] });
    const c = sim.chest();
    sim.enemies = Array.from({ length: 8 }, (_, i) => {
      const e = createEnemy({ kind: 'drone', pos: v3(c.x - 7 + i * 2, c.y + 4, c.z - 6) }, i);
      e.timer = 0.05;
      return e;
    });
    const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
    let most = 0;
    for (let t = 0; t < DRONE.cooldown * 2; t += DT) {
      sim.step(idle, DT);
      sim.drain();
      sim.hp = 28;
      most = Math.max(most, sim.enemies.filter((e) => e.alive && e.telegraph > 0).length);
    }
    expect(most).toBeGreaterThan(0);
    expect(most).toBeLessThanOrEqual(TURNS);
  });
});
