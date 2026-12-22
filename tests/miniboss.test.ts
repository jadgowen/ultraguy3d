// Round 171: every stage with machines has a miniboss, a ringed fight of waves between you and its boss.
import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { MINI, fieldPosts, inMiniGround } from '../src/game/miniboss';
import { type SimInput, Sim } from '../src/game/sim';
import { CHAPTERS } from '../src/levels/index';
import { MINIBOSSES } from '../src/levels/minibosses';

const DT = 1 / 60;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function start(id: string) {
  const level = (CHAPTERS as Record<string, { level: Sim['level'] }>)[id].level;
  const sim = new Sim(level, () => 0.5, [], { tools: [] });
  const m = level.miniboss!;
  sim.enemies = []; // (the stage's own machines: not this test's)
  sim.player.pos = v3(m.at.x, m.at.y + 0.3, m.at.z);
  sim.player.vel = v3();
  const events: string[] = [];
  for (let i = 0; i < 90 && sim.mini!.state === 'waiting'; i++) {
    sim.player.pos.x = m.at.x;
    sim.player.pos.z = m.at.z;
    sim.step(idle, DT);
    events.push(...sim.drain().map((e) => e.type));
  }
  return { sim, m, events };
}

describe('minibosses', () => {
  it('every stage with machines has one (the walker included), and none without (but the night line: rails all the way, no floor to fight on)', () => {
    for (const [id, c] of Object.entries(CHAPTERS)) {
      expect(!!c.level.miniboss, id).toBe(c.level.enemies.length > 0 && id !== 'prologue' && id !== 'mission9' && !c.level.grindRun);
    }
  });

  for (const id of Object.keys(MINIBOSSES)) {
    it(`${id}: walk in and the field goes up; its waves warp in inside it, on its floor; clear them and it's done`, () => {
      const { sim, m, events } = start(id);
      expect(sim.mini!.state, `${id} started`).toBe('on');
      expect(events).toContain('miniStart');
      // The field's posts are solid now
      const posts = fieldPosts(m);
      expect(sim.solids.filter((b) => posts.some((p) => p.min.x === b.min.x && p.min.z === b.min.z)).length).toBe(posts.length);
      let waves = 0;
      for (let t = 0; t < 60 && sim.mini!.state === 'on'; t += DT) {
        sim.step(idle, DT);
        for (const e of sim.drain()) if (e.type === 'miniWave') {
          waves++;
          // This wave: inside the ring, and the walkers on its floor
          const fresh = sim.enemies.filter((k) => k.spawned && (k.warp ?? 0) > 0);
          expect(fresh.length, `${id} wave ${waves}`).toBe(m.waves[waves - 1].length);
          for (const k of fresh) {
            expect(Math.hypot(k.pos.x - m.at.x, k.pos.z - m.at.z), `${id} ${k.kind} inside`).toBeLessThan(m.radius - 0.5);
            expect(k.pos.y, `${id} ${k.kind} above its floor`).toBeGreaterThan(m.at.y - 1.3);
          }
        }
        // (You're quick: they're down the moment they're through warping in)
        for (const k of sim.enemies) if (k.alive && !((k.warp ?? 0) > 0)) k.alive = false;
        sim.player.pos.x = m.at.x;
        sim.player.pos.z = m.at.z;
      }
      expect(waves).toBe(m.waves.length);
      expect(sim.mini!.state).toBe('done');
      expect(sim.solids.some((b) => posts.some((p) => p.min.x === b.min.x && p.min.z === b.min.z))).toBe(false);
    });
  }

  it("its ground has floor under the middle, it's started from well inside, and the walls stand clear of where you start the stage", () => {
    for (const [id, m] of Object.entries(MINIBOSSES)) {
      const level = (CHAPTERS as Record<string, { level: Sim['level'] }>)[id].level;
      const sim = new Sim(level, () => 0.5, [], { tools: [] });
      const under = sim.solids.some((b) => m.at.x > b.min.x && m.at.x < b.max.x && m.at.z > b.min.z && m.at.z < b.max.z && Math.abs(b.max.y - m.at.y) < 0.6);
      expect(under, id).toBe(true);
      expect(inMiniGround(m, m.at)).toBe(true);
      expect(Math.hypot(level.spawn.x - m.at.x, level.spawn.z - m.at.z) > m.radius + 1 || Math.abs(level.spawn.y - m.at.y) > 3, `${id}: the stage doesn't start inside it`).toBe(true);
    }
  });

  it('go down in it and it is all as it was: the field down, its machines gone, waiting for you', () => {
    const { sim, m } = start('mission1');
    for (let t = 0; t < 3; t += DT) { sim.step(idle, DT); sim.drain(); }
    expect(sim.enemies.some((e) => e.spawned)).toBe(true);
    sim.hurt(1000, null, true);
    for (let t = 0; t < 6 && sim.mini!.state === 'on'; t += DT) { sim.step(idle, DT); sim.drain(); }
    expect(sim.mini!.state).toBe('waiting');
    expect(sim.enemies.some((e) => e.spawned)).toBe(false);
    expect(fieldPosts(m).length).toBeGreaterThan(Math.PI * 2 * m.radius * MINI.perMetre - 1);
  });
});

describe('no slipping past', () => {
  it("Mission 2's: hug the plaza's wall and it still starts, and you're pulled in clear of the field's posts", () => {
    const m = MINIBOSSES.mission2;
    const a = m.also!;
    const corner = v3(a.min.x + 0.5, 0, a.min.z + 0.6); // (against the wall)
    expect(inMiniGround(m, corner)).toBe(true);
    const level = CHAPTERS.mission2.level;
    const sim = new Sim(level, () => 0.5, [], { tools: [] });
    sim.enemies = [];
    sim.player.pos = { ...corner, y: 0.2 };
    for (let i = 0; i < 60 && sim.mini!.state === 'waiting'; i++) { sim.step(idle, DT); sim.drain(); }
    expect(sim.mini!.state).toBe('on');
    expect(Math.hypot(sim.player.pos.x - m.at.x, sim.player.pos.z - m.at.z)).toBeLessThanOrEqual(m.radius - MINI.inside + 1e-6);
  });
});
