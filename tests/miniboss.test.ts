// Something stands between you and the boss on every stage with a floor to fight on: THE BULWARK's field and wall
// (src/game/miniboss.ts, and tests/bulwark.test.ts), or a champion of the stage's own (tests/champions.test.ts).
import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { fieldPosts, inMiniGround } from '../src/game/miniboss';
import { type SimInput, Sim } from '../src/game/sim';
import { CHAPTERS } from '../src/levels/index';
import { MINIBOSSES } from '../src/levels/minibosses';

const DT = 1 / 60;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
const level = CHAPTERS.mission6.level, m = level.miniboss!;
const posted = (sim: Sim) => sim.solids.filter((b) => fieldPosts(m).some((p) => p.min.x === b.min.x && p.min.z === b.min.z)).length;

function start() {
  const sim = new Sim(level, () => 0.5, [], { tools: [] });
  sim.enemies = sim.enemies.filter((e) => e.kind === 'eye');
  sim.player.pos = v3(m.at.x, m.at.y + 0.3, m.at.z);
  sim.player.vel = v3();
  for (let i = 0; i < 90 && sim.mini!.state === 'waiting'; i++) { sim.step(idle, DT); sim.drain(); }
  return sim;
}

describe('minibosses', () => {
  it('every stage with machines has something before its boss (but the prologue; the night line, rails all the way; and FACE\'s, where LURE has been after you the whole way down)', () => {
    for (const [id, c] of Object.entries(CHAPTERS)) {
      expect(!!c.level.miniboss || !!c.level.champion, id).toBe(c.level.enemies.length > 0 && id !== 'prologue' && id !== 'mission3' && !c.level.grindRun);
    }
    expect(CHAPTERS.mission3.level.deep?.lure).toBeTruthy();
    expect(Object.keys(MINIBOSSES)).toEqual(['mission6']);
  });

  it("THE BULWARK: walk in and its field goes up; it's floor under its middle, well off where the stage starts", () => {
    const sim = start();
    expect(sim.mini!.state).toBe('on');
    expect(posted(sim)).toBe(fieldPosts(m).length);
    expect(inMiniGround(m, m.at)).toBe(true);
    expect(sim.solids.some((b) => m.at.x > b.min.x && m.at.x < b.max.x && m.at.z > b.min.z && m.at.z < b.max.z && Math.abs(b.max.y - m.at.y) < 0.6)).toBe(true);
    expect(Math.hypot(level.spawn.x - m.at.x, level.spawn.z - m.at.z)).toBeGreaterThan(m.radius + 1);
  });

  it('go down in it and it is all as it was: the field down, waiting for you', () => {
    const sim = start();
    for (let t = 0; t < 3; t += DT) { sim.step(idle, DT); sim.drain(); }
    sim.hp = 28;
    sim.hurt(1000, null, true);
    for (let t = 0; t < 6 && sim.mini!.state === 'on'; t += DT) { sim.step(idle, DT); sim.drain(); }
    expect(sim.mini!.state).toBe('waiting');
    expect(posted(sim)).toBe(0);
  });
});
