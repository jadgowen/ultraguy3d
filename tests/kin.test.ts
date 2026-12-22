// The stages' own machines (src/game/kin.ts): each does its trick, shows it first, and has its moment; and each is out
// in its stage (src/levels/cast.ts), on something it can stand on.
import { describe, expect, it } from 'vitest';
import { type SimInput, Sim } from '../src/game/sim';
import { boxesOverlap, bodyBox, v3 } from '../src/game/collision';
import { type Enemy, type EnemyKind, createEnemy, damageEnemy } from '../src/game/enemies';
import { KIN, KIN_WALKS, type KinKind } from '../src/game/kin';
import type { Level } from '../src/game/level';
import { CAST } from '../src/levels/cast';
import { CHAPTERS, type Chapter } from '../src/levels/index';

const DT = 1 / 60;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
const KINDS = Object.keys(KIN) as KinKind[];
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => ({ kind: 'floor' as const, min: v3(x0, y0, z0), max: v3(x1, y1, z1) });
/** A wide floor with a wall round it, and one machine. */
const room = (kind: KinKind): Level => ({
  blocks: [box(-24, -1, -24, 24, 0, 24), box(-25, 0, -24, -24, 8, 24), box(24, 0, -24, 25, 8, 24), box(-24, 0, -25, 24, 8, -24), box(-24, 0, 24, 24, 8, 25)],
  enemies: [{ kind, pos: v3(0, KIN_WALKS(kind) ? 0.52 : 2.2, -9) }], spawn: v3(0, 0.05, 0), pickups: [], checkpoints: [], doors: [], water: [], killY: -30,
} as unknown as Level);

/** Stand there `secs`; what it did, and what it cost you. */
function stand(kind: KinKind, secs: number, seed = 1, move?: (t: number, e: Enemy, s: Sim) => Partial<SimInput>) {
  let r = seed;
  const sim = new Sim(room(kind), () => (r = (r * 16807) % 2147483647) / 2147483647, [], { tools: [] }), e = sim.enemies[0], cues: string[] = [], modes = new Set<string>();
  let hurt = 0;
  for (let t = 0; t < secs; t += DT) {
    sim.step({ ...idle, ...move?.(t, e, sim) }, DT);
    modes.add(e.k!.mode);
    for (const ev of sim.drain()) if (ev.type === 'kin') cues.push(ev.what); else if (ev.type === 'hurt') hurt++;
    if (sim.hp < 12) sim.hp = 28;
    if (!e.alive) break;
  }
  return { sim, e, cues, modes, hurt };
}

describe("the stages' own machines", () => {
  for (const kind of KINDS) {
    it(`${kind}: gives a sign, does its trick, and gets you if you just stand there`, () => {
      const r = stand(kind, 24);
      expect(r.e.alive).toBe(true);
      expect(r.cues.some((c) => c === 'wind' || c === 'mark')).toBe(true);
      expect(r.modes.size).toBeGreaterThan(1);
      expect(r.hurt).toBeGreaterThan(1);
      expect(r.hurt).toBeLessThan(16);
      for (const v of [r.e.pos.x, r.e.pos.y, r.e.pos.z]) expect(Number.isFinite(v)).toBe(true);
      expect(Math.abs(r.e.pos.x)).toBeLessThan(24.5);
    });
    it(`${kind}: can be shot down`, () => {
      const r = stand(kind, 50, 3, (t, e, s) => {
        const p = s.player, h = e.pos, y = p.pos.y + 1.55;
        p.yaw = Math.atan2(-(h.x - p.pos.x), -(h.z - p.pos.z));
        p.pitch = Math.atan2(h.y - y, Math.hypot(h.x - p.pos.x, h.z - p.pos.z));
        const f = Math.floor(t / DT);
        return { firePressed: f % 12 === 0, fireHeld: true, moveX: Math.floor(t / 2) % 2 ? 1 : -1 };
      });
      expect(r.e.alive).toBe(false);
    });
  }

  it('a jack shut turns shots, and open it does not; a moon lets them in between its plates', () => {
    const j = createEnemy({ kind: 'jack', pos: v3() });
    expect(damageEnemy(j, 1, v3(0, 0, -1))).toBe('guarded');
    j.k!.mode = 'open';
    expect(damageEnemy(j, 1, v3(0, 0, -1))).toBe('hit');
    const m = createEnemy({ kind: 'moon', pos: v3() });
    const got = Array.from({ length: 36 }, (_, i) => damageEnemy(Object.assign(m, { hp: 5, alive: true }), 1, v3(Math.cos(i / 36 * 6.283), 0, Math.sin(i / 36 * 6.283))));
    expect(got.filter((g) => g === 'guarded').length).toBeGreaterThan(14);
    expect(got.filter((g) => g === 'hit').length).toBeGreaterThan(8);
  });

  it("a hatch swallows what's shot into the front of it, not the back; its fist can be dodged, and does for its friends", () => {
    const h = createEnemy({ kind: 'hatch', pos: v3() });
    h.yaw = 0; // (faces -Z: a shot going +Z is into its front)
    expect(damageEnemy(h, 1, v3(0, 0, 1))).toBe('guarded');
    expect(damageEnemy(h, 1, v3(0, 0, -1))).toBe('hit');
    h.k!.mode = 'caught';
    expect(damageEnemy(h, 1, v3(0, 0, 1))).toBe('hit');
    // Off as the ring settles, and it's hitting where you were
    let was = '';
    const r = stand('hatch', 14, 2, (_t, e, s) => {
      const k = e.k!, away = k.mode === 'wind' && k.t > 0.4 || k.mode === 'punch';
      if (k.mode === 'wind' && was !== 'wind') s.player.yaw = Math.atan2(-(s.player.pos.x - k.at.x), -(s.player.pos.z - k.at.z)) + Math.PI / 2;
      was = k.mode;
      return { moveZ: away ? 1 : 0 };
    });
    expect(r.cues.filter((c) => c === 'punch').length).toBeGreaterThan(1);
    expect(r.hurt).toBe(0);
    const sim = new Sim({ ...room('hatch'), enemies: [{ kind: 'hatch', pos: v3(0, 2.2, -9) }, { kind: 'warden', pos: v3(1, 0, 10) }] } as never, () => 0.5, [], { tools: [] }), [a, b] = sim.enemies;
    Object.assign(a.k!, { mode: 'punch', t: 0.31, n: 4, at: { ...b.pos, x: b.pos.x - 2 }, dir: v3(1, 0, 0) });
    a.aware = true;
    const was0 = b.hp;
    for (let i = 0; i < 6; i++) sim.step(idle, DT);
    expect(b.hp).toBeLessThan(was0);
  });

  it("a needle's thread is there to be jumped", () => {
    const r = stand('needle', 6);
    const seen = r.e.k!.threads.length || r.cues.includes('tight');
    expect(seen).toBeTruthy();
  });
});

describe('the cast', () => {
  it('puts each of them in its own stage, leaves the old ones in, and gives every stage a mix of its own', () => {
    const mixes = new Set<string>(), met = new Set<EnemyKind>();
    for (const id of Object.keys(CAST)) {
      const kinds = new Set(CHAPTERS[id as Chapter].level.enemies.map((e) => e.kind));
      for (const k of kinds) met.add(k);
      expect([...kinds].some((k) => k in KIN), id).toBe(true);
      expect([...kinds].some((k) => !(k in KIN)), id).toBe(true);
      mixes.add([...kinds].sort().join());
    }
    expect(mixes.size).toBe(Object.keys(CAST).length);
    for (const k of [...KINDS, 'drone', 'hopper', 'sentry', 'mine', 'rammer', 'warden', 'bomber', 'splitter', 'burrower'] as EnemyKind[]) expect(met.has(k), k).toBe(true);
  });
  it('none starts in a wall, and those on foot have a floor', () => {
    for (const id of Object.keys(CAST)) {
      const level = CHAPTERS[id as Chapter].level;
      for (const e of level.enemies) {
        if (!(e.kind in KIN)) continue;
        const at = `${id} ${e.kind} ${JSON.stringify(e.pos)}`, body = bodyBox({ ...e.pos, y: e.pos.y + 0.01 }, KIN[e.kind as KinKind].body);
        expect(level.blocks.some((b) => boxesOverlap(body, b)), at).toBe(false);
        if (KIN_WALKS(e.kind)) expect(level.blocks.some((b) => e.pos.x > b.min.x && e.pos.x < b.max.x && e.pos.z > b.min.z && e.pos.z < b.max.z && Math.abs(b.max.y - (e.pos.y + KIN[e.kind as KinKind].body.lo.y)) < 0.3), at).toBe(true);
      }
    }
  });
});
