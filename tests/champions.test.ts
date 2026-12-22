// The champions (src/game/champion.ts): each stage's own, each one beaten the way it's meant to be, each barring the way
// on till it is.
import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { MAX_HP, Sim } from '../src/game/sim';
import { CHAMPIONS } from '../src/levels/champions';
import { CHAPTERS } from '../src/levels/index';
import { champBot } from './champBot';
import { DT, idle, seeded } from './cityBot';

const say = (...a: unknown[]) => { if (process.env.SAY) process.stdout.write(`${a.join(' ')}\n`); };
const level = (id: string) => (CHAPTERS as Record<string, { level: Sim['level'] }>)[id].level;
/** In, stood on its ground, it started. */
export function begin(id: string, rng = seeded(3)) {
  const l = level(id), s = l.champion!, sim = new Sim(l, rng, [], { tools: [], bolts: true });
  if (sim.sweep) sim.sweep.on = false;
  const z = s.start ? (s.start.z0 + s.start.z1) / 2 + 3 : s.ground.z1 - 3.5;
  sim.player.pos = v3(s.at.x + (s.kind === 'ringer' ? -4 : 1.2), s.at.y + 0.1, s.kind === 'ringer' ? s.at.z + 4 : z);
  sim.player.vel = v3();
  if (s.kind === 'windup') sim['fired'].add('shrunk'); // (you've been small, and you're back)
  for (let i = 0; i < 240 && sim.champ!.state === 'waiting'; i++) { sim.step(idle, DT); sim.drain(); }
  return sim;
}
/** Plays it: how long it took, how much it hurt; what happened. */
function play(id: string, skill: number, seed: number, most = 200) {
  const rng = seeded(seed), sim = begin(id, rng), bot = champBot(sim, skill, rng), seen = new Map<string, number>();
  expect(sim.champ!.state, `${id} started`).toBe('on');
  let t = 0, took = 0, falls = 0;
  for (; t < most && sim.champ!.state !== 'done'; t += DT) {
    sim.step(bot(), DT);
    for (const e of sim.drain()) {
      if (e.type === 'champ') seen.set(e.what, (seen.get(e.what) ?? 0) + 1);
      if (e.type === 'hurt') took += e.amount;
      if (e.type === 'pit') falls++;
    }
    sim.hp = MAX_HP; // (how much it'd have taken is counted instead)
  }
  return { sim, t, took, falls, seen };
}

describe('champions', () => {
  it('every stage with a fight between you and its boss has something of its own there', () => {
    expect(Object.keys(CHAMPIONS).sort()).toEqual(['depthworks', 'mission1', 'mission2', 'mission4', 'mission5', 'mission7', 'mission8', 'mission9', 'vantage', 'walker']);
    expect(new Set(Object.values(CHAMPIONS).map((c) => c.kind)).size).toBe(10);
    expect(level('mission6').miniboss?.name).toBe('THE BULWARK');
    for (const [id, c] of Object.entries(CHAPTERS)) expect(!(c.level.champion && c.level.miniboss), id).toBe(true);
  });
  // (REJECTED wants a Viewport Gun, not a blaster: tests/depthworks.test.ts)
  for (const id of Object.keys(CHAMPIONS).filter((k) => k !== 'depthworks')) {
    it(`${id}: a good player beats it, and standing still loses to it`, () => {
      const runs = [1, 2].map((s) => play(id, 0.95, s));
      for (const r of runs) say(id, 'good', r.t.toFixed(0), 'took', r.took.toFixed(0), 'falls', r.falls, [...r.seen].map((x) => x.join(':')).join(' '));
      for (const r of runs) expect(r.sim.champ!.state, `${id} beaten`).toBe('done');
      // Stood there
      const sim = begin(id);
      let took = 0;
      for (let t = 0; t < 40; t += DT) { sim.step(idle, DT); for (const e of sim.drain()) if (e.type === 'hurt') took += e.amount; sim.hp = MAX_HP; }
      say(id, 'still', took.toFixed(0));
      expect(took).toBeGreaterThan(MAX_HP);
    });
  }
});

describe('a champion', () => {
  it('bars the way till it is done, and settles down if you leave it', () => {
    const sim = begin('mission1'), way = CHAMPIONS.mission1.way[0];
    expect(sim.solids).toContainEqual(way);
    sim.player.pos = v3(0, 12.1, -215);
    for (let t = 0; t < 4; t += DT) { sim.player.pos = v3(0, 12.1, -215); sim.player.vel = v3(); sim.hp = MAX_HP; sim.step(idle, DT); sim.drain(); }
    expect(sim.champ!.state).toBe('waiting');
    expect(play('mission1', 1, 5).sim.solids).not.toContainEqual(way);
  });
  it('go down to it and it is all as it was', () => {
    const sim = begin('mission2');
    sim.champ!.hp = 10;
    sim.hurt(1000, null, true);
    for (let t = 0; t < 6 && sim.champ!.state === 'on'; t += DT) { sim.step(idle, DT); sim.drain(); }
    expect(sim.champ!.state).toBe('waiting');
    expect(sim.champ!.hp).toBe(sim.champ!.max);
  });
  it('off its ground, you are put back on it', () => {
    const sim = begin('mission8');
    sim.player.pos = v3(17, 2, -262);
    sim.player.vel = v3();
    for (let t = 0; t < 5 && Math.abs(sim.player.pos.y - 12) > 1; t += DT) { sim.step(idle, DT); sim.drain(); }
    expect(sim.player.pos.y).toBeGreaterThan(11);
    expect(sim.champ!.state).toBe('on');
  });
  it("what's shut turns it, and the way out's trigger waits", () => {
    const sim = begin('mission9'), c = sim.champ!;
    for (const id of c.spec.holds!) expect(sim.level.triggers!.some((t) => t.id === id)).toBe(true);
    const before = c.hp;
    c.parts[0].open = false;
    (sim as unknown as { bossExtras(): { key: unknown; hit(d: number): boolean }[] }).bossExtras().find((x) => x.key === c.parts[0])!.hit(5);
    expect(c.hp).toBe(before);
  });
});
