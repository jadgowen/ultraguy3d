// SURVIVAL (src/game/survival.ts): the rounds, what's in them, the bosses between, and what you pick up.
import { describe, expect, it } from 'vitest';
import { RULES } from '../src/game/difficulty';
import { Sim } from '../src/game/sim';
import { BOONS, BOON_IDS, SURVIVAL, bossDown, carryIn, isBossRound, runBolts, runLevels, runRules, startRun, stepRun, take, wavesFor } from '../src/game/survival';
import { FIGHTERS } from '../src/levels/bouts';
import { RING, SKETCHBOOK } from '../src/levels/sketchbook';
import { DT, idle, seeded } from './cityBot';

const ring = (seed = 1) => new Sim(SKETCHBOOK, seeded(seed));

describe('the ring', () => {
  it('stands you on the page, and keeps you on it', () => {
    const sim = ring();
    for (let i = 0; i < 600; i++) { sim.player.yaw = i * 0.004; sim.step({ ...idle, moveZ: 1, jumpHeld: i % 40 < 20, jumpPressed: i % 40 === 0 }, DT); }
    expect(Math.hypot(sim.player.pos.x, sim.player.pos.z)).toBeLessThan(RING.radius + 0.5);
    expect(sim.player.pos.y).toBeGreaterThan(-0.1);
    expect(sim.dying).toBe(0);
  });
  it('its middle is walked up, not jumped', () => {
    const sim = ring();
    for (let i = 0; i < 150; i++) sim.step({ ...idle, moveZ: 1 }, DT);
    expect(sim.player.pos.y).toBeGreaterThan(0.7);
  });
});

describe('the rounds', () => {
  it('there’s more in each, and newer things turn up', () => {
    const size = (n: number) => { let t = 0; for (let s = 1; s <= 20; s++) t += wavesFor(n, seeded(s)).flat().length; return t / 20; };
    expect(size(4)).toBeGreaterThan(size(1));
    expect(size(10)).toBeGreaterThan(size(4));
    for (let s = 1; s < 30; s++) {
      expect(new Set(wavesFor(1, seeded(s)).flat()).size).toBeLessThanOrEqual(3);
      for (const w of wavesFor(25, seeded(s))) { expect(w.length).toBeGreaterThan(0); expect(w.length).toBeLessThanOrEqual(SURVIVAL.crowd); }
    }
  });

  it('every machine lands on the page, off the furniture and not on top of you', () => {
    for (const round of [1, 5, 11, 20]) {
      const sim = ring(round), r = startRun(['vertex'], seeded(round));
      r.round = round; r.waves = wavesFor(round, seeded(round)); r.phase = 'wave'; r.t = 9;
      stepRun(r, sim, DT, 0);
      expect(sim.enemies.length).toBe(r.waves[0].length);
      for (const e of sim.enemies) {
        expect(Math.hypot(e.pos.x, e.pos.z)).toBeLessThan(RING.radius - 1);
        expect(Math.hypot(e.pos.x - sim.player.pos.x, e.pos.z - sim.player.pos.z)).toBeGreaterThan(5);
      }
    }
  });

  it('goes machines, machines, boss, and round again: a boss at every third, all of them before any twice', () => {
    const beaten = FIGHTERS.filter((f) => f !== 'cull'), rng = seeded(3), sim = ring(3), r = startRun(beaten, rng);
    const met: { who: string; ex: boolean }[] = [];
    let offers = 0;
    for (let i = 0; i < 900 / DT && r.beaten.length < 13; i++) {
      sim.hp = Math.max(sim.hp, 5);
      let downed = 0;
      for (const e of sim.enemies) if (e.alive && !((e.warp ?? 0) > 0)) { e.alive = false; e.hp = 0; downed++; }
      sim.pieces.length = 0;
      if (r.phase === 'boons' && r.t > 1) { sim.player.pos = { ...r.offer[0].at, y: 0 }; }
      for (const e of stepRun(r, sim, DT, downed)) {
        if (e.type === 'offered') offers++;
        if (e.type === 'boss') { expect(isBossRound(r.round)).toBe(true); met.push({ who: e.who, ex: e.ex }); bossDown(r, sim, rng); expect(r.offer.length).toBeGreaterThan(0); if (met.length < 5) expect(r.offer.length).toBe(3); expect(new Set(r.offer.map((b) => b.id)).size).toBe(r.offer.length); }
      }
      // (the machines' own coming in)
      for (const e of sim.enemies) if (e.warp) e.warp = Math.max(0, e.warp - DT);
      sim.enemies = sim.enemies.filter((e) => e.alive);
    }
    expect(met.length).toBe(13);
    const can = beaten.length - 2;
    expect(new Set(met.slice(0, can).map((m) => m.who)).size).toBe(can);
    expect(met.some((m) => (SURVIVAL.not as string[]).includes(m.who))).toBe(false);
    expect(met.slice(0, SURVIVAL.plain).every((m) => !m.ex)).toBe(true);
    expect(met.slice(SURVIVAL.plain * 2).every((m) => m.ex)).toBe(true);
    expect(offers).toBe(13);
    expect(runBolts(r)).toBeGreaterThan(300);
  });
});

describe('what you pick up', () => {
  it('each does what it says', () => {
    const sim = ring(), r = startRun(['vertex'], seeded(1)), rules = RULES.normal;
    take(r, sim, 'ink'); take(r, sim, 'paper'); take(r, sim, 'pencil');
    const now = runRules(r, rules);
    expect(now.dealt).toBeCloseTo(rules.dealt * 1.2);
    expect(now.taken).toBeLessThan(rules.taken);
    expect(now.shots).toBeLessThan(rules.shots);
    const was = sim.maxHp;
    sim.hp = 3;
    take(r, sim, 'margin');
    expect(sim.maxHp).toBe(was + 8);
    expect(sim.hp).toBe(sim.maxHp);
    expect(runLevels(r, { armour: 1, shield: 0, damage: 0 }).armour).toBe(1 + SURVIVAL.margin);
    for (const id of BOON_IDS) expect(BOONS[id].how.length).toBeLessThan(60);
  });

  it('sticky tape: down once, and straight back up; the second time’s for good; and it’s used up in the next place too', () => {
    const sim = ring(), r = startRun(['vertex'], seeded(1));
    take(r, sim, 'tape');
    sim.invuln = 0;
    sim.hurt(500, { x: 0, y: 0, z: 0 });
    expect(sim.dying).toBe(0);
    expect(sim.hp).toBeGreaterThan(0);
    stepRun(r, sim, DT, 0);
    expect(r.taped).toBe(true);
    const next = ring(2);
    carryIn(r, next);
    expect(next.spare).toBe(0);
    next.invuln = 0;
    next.hurt(500, { x: 0, y: 0, z: 0 });
    expect(next.dying).toBeGreaterThan(0);
  });

  it('your life goes from one place to the next with you', () => {
    const sim = ring(), r = startRun(['vertex'], seeded(1));
    r.hp = 6;
    carryIn(r, sim);
    expect(sim.hp).toBe(6);
  });
});

/** Somebody ordinary: shoots at the nearest, and keeps moving round. How long each round took, and what it cost. */
function playRound(round: number, seed: number) {
  const sim = new Sim(SKETCHBOOK, seeded(seed), [], { tools: ['springBoots', 'edgeBlade', 'aegisShell'] as never, levels: { armour: 3, shield: 2, damage: 3 } }), r = startRun(['vertex'], seeded(seed));
  sim.rules = RULES.normal;
  r.round = round;
  r.waves = wavesFor(round, seeded(seed * 7));
  let t = 0, taken = 0, downed = 0, side = 1, lastDown = 0;
  for (; t < 200 && r.phase !== 'rest'; t += DT) {
    const p = sim.player, was = sim.hp;
    for (const e of stepRun(r, sim, DT, downed)) void e;
    downed = 0;
    const live = sim.enemies.filter((e) => e.alive && !((e.warp ?? 0) > 0)).sort((a, b) => Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) - Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z)), at = live[0];
    if (sim.rng() < 0.006) side = -side;
    let moveZ = 0;
    if (at) {
      const eye = sim.eye(), dx = at.pos.x - eye.x, dz = at.pos.z - eye.z, d = Math.hypot(dx, dz);
      p.yaw = Math.atan2(-dx, -dz);
      p.pitch = Math.atan2(at.pos.y - eye.y, d);
      // (a while with nothing down: it's one that wants going up to, or round)
      const near = t - lastDown > 12;
      moveZ = d > (near ? 5 : 14) ? 1 : d < (near ? 3.5 : 8) ? -1 : 0;
    }
    const jump = sim.rng() < 0.02;
    sim.step({ ...idle, moveX: side, moveZ, jumpPressed: jump, jumpHeld: jump, fireHeld: !!at && !sim.overheated, firePressed: !!at, blastPressed: !!at }, DT);
    for (const e of sim.drain()) if (e.type === 'enemyKilled') { downed++; lastDown = t; }
    if (sim.hp < was) taken += was - sim.hp;
    if (sim.dying > 0) return { t, taken: 999, died: true, left: live.map((e) => e.kind), n: r.waves.flat().length };
    sim.hp = sim.maxHp;
  }
  return { t, taken, died: false, left: sim.enemies.filter((e) => e.alive).map((e) => `${e.kind}@${e.pos.x.toFixed(0)},${e.pos.y.toFixed(1)},${e.pos.z.toFixed(0)}`), n: r.waves.flat().length };
}
describe('played', () => {
  it.each([1, 2, 4, 5, 7, 8, 11, 14, 20])('round %i can be got through', (round) => {
    const all = [1, 2, 3, 4].map((s) => playRound(round, s * 13 + round));
    for (const a of all) expect(a.t, a.left.join()).toBeLessThan(200);
  }, 30000);
});
