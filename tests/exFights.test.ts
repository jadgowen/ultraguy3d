// EX, in the fights themselves: bots that know the boss, but nothing of what CULL's drawn on top, see each one through to
// the end (their life topped up: tests/bout.test.ts has whether what it draws can be got out of).
import { describe, expect, it } from 'vitest';
import { RULES } from '../src/game/difficulty';
import { EX_PATTERNS, exRules } from '../src/game/ex';
import { Sim, type SimEvent } from '../src/game/sim';
import { boutLevel, toBoss } from '../src/levels/bouts';
import { DT, idle, seeded } from './cityBot';
import { fightClip } from './clipBot';
import { cullFighter } from './cullBot';
import { fightEdge } from './edgeBot';
import { fightFog } from './fogBot';
import { fightNormal } from './normalBot';
import { fightRay } from './rayBot';
import { fighter } from './scaleBot';
import { splineBot } from './splineBot';
import { fightMesh } from './wireBot';

interface Seen { calls: string[]; hurt: number; struck: number }
const watch = () => {
  const seen: Seen = { calls: [], hurt: 0, struck: 0 };
  const onStep = (sim: Sim, evs: SimEvent[]) => {
    if (!sim.exMode) { sim.exMode = true; sim.rules = exRules(RULES.normal); }
    sim.hp = sim.maxHp;
    for (const e of evs) { if (e.type === 'exCall') seen.calls.push(e.name); if (e.type === 'hurt') seen.hurt++; if (e.type === 'ex' && e.what === 'struck') seen.struck++; }
  };
  return { seen, onStep };
};
const all = (who: keyof typeof EX_PATTERNS) => EX_PATTERNS[who]!.map((p) => p.name);

describe('EX, played through', () => {
  const bots = { edge: fightEdge, ray: fightRay, fog: fightFog, normal: fightNormal, mesh: fightMesh, clip: fightClip };
  it.each(Object.keys(bots) as (keyof typeof bots)[])('%s: beaten, and it’s drawn its patterns', (who) => {
    const { seen, onStep } = watch();
    const r = (bots[who] as (seed: number, o: object) => { won: boolean; t: number; hp: number })(2, { onStep, max: 420, skill: 0.9 });
    expect(r.won).toBe(true);
    for (const n of all(who).slice(0, 2)) expect(seen.calls, n).toContain(n);
    expect(r.t).toBeLessThan(330);
  }, 60000);

  it('spline: its own phrases, and every one can be ridden through', () => {
    let hits = 0;
    for (const seed of [1, 2]) {
      const sim = new Sim(boutLevel('spline', true), seeded(seed));
      sim.exMode = true;
      toBoss(sim, 'spline');
      const bot = splineBot(sim, { shoots: true });
      let won = false, t = 0;
      for (; t < 300 && !won; t += DT) {
        sim.hp = sim.maxHp;
        sim.step({ ...idle, ...bot(DT) }, DT);
        for (const e of sim.drain()) { if (e.type === 'railCrash') hits++; won ||= e.type === 'bossDefeated'; }
      }
      expect(won).toBe(true);
    }
    expect(hits).toBeLessThanOrEqual(6); // (a bot that only ever thinks of one thing at once)
  }, 60000);

  it.each(['scale', 'cull', 'vertex', 'face', 'depth', 'vantage'] as const)('%s: a minute of it: it draws, and nothing breaks', (who) => {
    const sim = new Sim(boutLevel(who, true), seeded(4)), { seen, onStep } = watch();
    toBoss(sim, who);
    const rng = seeded(9), bot = who === 'scale' ? fighter(sim, 0.8, rng) : who === 'cull' ? cullFighter(sim) : null;
    let go = 0;
    for (let i = 0; i < 100 / DT; i++) {
      if (i % 90 === 0) go = rng() * Math.PI * 2;
      const b = sim.boss!;
      if (!bot && b.mode !== 'intro') { sim.player.yaw = Math.atan2(sim.player.pos.x - b.pos.x, sim.player.pos.z - b.pos.z); }
      sim.step(bot ? bot() : { ...idle, moveX: Math.cos(go), moveZ: Math.sin(go), fireHeld: true }, DT);
      onStep(sim, sim.drain());
      expect(Number.isFinite(sim.player.pos.x)).toBe(true);
    }
    expect(new Set(seen.calls).size).toBeGreaterThanOrEqual(2);
  }, 60000);
});
