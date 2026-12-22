// The Sketchbook: every boss, straight to it; and as CULL's drawn it since (EX).
import { describe, expect, it } from 'vitest';
import { Sim } from '../src/game/sim';
import { FIGHTERS, type Fighter, boutLevel, toBoss } from '../src/levels/bouts';
import { createBoss } from '../src/game/boss';
import { EX_PATTERNS } from '../src/game/ex';
import { DT, idle, seeded } from './cityBot';
import { dodge } from './exBot';

type OnFoot = Exclude<Fighter, 'skybox'>;
const onFoot = FIGHTERS.filter((f): f is OnFoot => f !== 'skybox');

function into(who: OnFoot, ex = false, seed = 1) {
  const sim = new Sim(boutLevel(who, ex), seeded(seed));
  sim.restartAfterClear = false;
  toBoss(sim, who);
  return sim;
}

describe('straight to a boss', () => {
  it.each(onFoot)('%s wakes with you in front of it, no film first, and gets on with it', (who) => {
    const sim = into(who), b = sim.boss!;
    const evs: string[] = [];
    let film = false, t = 0;
    for (; t < 14 && (b.mode === 'dormant' || b.mode === 'intro' || t < 1); t += DT) { sim.step(idle, DT); evs.push(...sim.drain().map((e) => e.type)); film ||= sim.cinema; sim.hp = sim.maxHp; }
    expect(evs).toContain('bossIntro');
    expect(film).toBe(false);
    expect(b.mode).not.toBe('dormant');
    expect(b.mode).not.toBe('intro');
    expect(sim.dying).toBe(0);
    expect(sim.enemies.filter((e) => e.alive && e.kind !== 'hollow').length).toBe(0);
  });
});

/** How far its floor goes about the middle. */
const ROOM: Partial<Record<OnFoot, number>> = { vertex: 13, edge: 16, face: 14, depth: 20, ray: 13, fog: 17, normal: 13, scale: 55, clip: 12, vantage: 22, mesh: 18, cull: 20 };
describe('EX: what CULL draws', () => {
  const each = onFoot.flatMap((who) => (EX_PATTERNS[who] ?? []).map((p) => [who, p.name, p] as const));
  it('three for everyone (and SPLINE says its own on the rails)', () => {
    for (const who of onFoot) expect(EX_PATTERNS[who]?.length ?? 0, who).toBe(who === 'spline' ? 0 : 3);
    expect(new Set(each.map((e) => e[1])).size).toBe(each.length);
  });
  it.each(each)('%s: %s can be got out of, on foot', (who, _name, pattern) => {
    let hits = 0, long = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const rng = seeded(seed * 31), b = createBoss({ kind: who, pos: { x: 0, y: 0, z: 0 }, arena: [] });
      b.mode = 'idle';
      const a = rng() * 6.28, r = 5 + rng() * (ROOM[who]! * 0.6 - 3);
      const o = dodge(b, pattern, rng, { reach: ROOM[who]!, walker: who === 'scale', start: { x: Math.cos(a) * r, z: Math.sin(a) * r } });
      hits += o.hits; long = Math.max(long, o.t);
    }
    expect(hits).toBeLessThanOrEqual(2);
    expect(long).toBeLessThan(11.5);
  });
});
