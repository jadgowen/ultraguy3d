// Furniture's solid (src/game/dressing.ts), and stairs are stairs: walked, not a jump in them.
import { describe, expect, it } from 'vitest';
import { type Box, type Vec3, bodyBox, boxesOverlap } from '../src/game/collision';
import { dressingNow, dressingOf } from '../src/game/dressing';
import { buildGridLevel } from '../src/game/gridLevel';
import { neighboursHome } from '../src/game/home';
import { wallRibs } from '../src/game/miniboss';
import type { Level } from '../src/game/level';
import { PLAYER_BODY, TUNING } from '../src/game/player';
import { Sim } from '../src/game/sim';
import DRESSING from '../src/levels/dressing.json';
import { haulerNow } from '../src/levels/hauler';
import { CHAPTERS } from '../src/levels/index';
import { STEPS as BELL_STEPS, TOWER as BELL } from '../src/levels/mission5';
import { HIGH, STEPS as CLOCK, TOWER, TREADS } from '../src/levels/mission7';
import { DT, idle } from './cityBot';

const EVERYONE = ['mission2', 'mission3', 'mission4', 'mission5', 'mission6', 'walker', 'vantage', 'railyard', 'mission7', 'mission8'];
const homes: [string, Level][] = [['hauler', haulerNow(['mission2'])], ['hauler, everyone', haulerNow(EVERYONE)], ['hauler, after', haulerNow([...EVERYONE, 'mission9'])]];
const levels: [string, Level][] = [...Object.values(CHAPTERS).filter((s) => s.id !== 'hauler').map((s): [string, Level] => [s.id, s.level]), ...homes];
const still = (level: Level) => new Sim({ ...level, enemies: [], boss: null, miniboss: undefined, champion: undefined }, () => 0.5, []);

/** Walk (never a jump) to each of these in turn. Where it got to, and how many it reached. */
function walk(sim: Sim, way: Vec3[], seconds = 60): { reached: number; at: Vec3 } {
  let i = 0;
  const p = sim.player;
  for (let t = 0; t < seconds && i < way.length; t += DT) {
    const q = way[i], x = q.x - p.pos.x, z = q.z - p.pos.z;
    p.yaw = Math.atan2(-x, -z);
    p.pitch = 0;
    sim.step({ ...idle, moveZ: 1 }, DT);
    sim.drain();
    if (Math.hypot(x, z) < 0.35 && Math.abs(q.y - p.pos.y) < 0.9) i++;
  }
  return { reached: i, at: { ...p.pos } };
}
const put = (sim: Sim, x: number, y: number, z: number) => { sim.player.pos = { x, y, z }; sim.player.vel = { x: 0, y: 0, z: 0 }; };

describe('dressing', () => {
  it('is all for somewhere, and every box is a box', () => {
    for (const [id, list] of Object.entries(DRESSING)) {
      expect(id.startsWith('home:') || id in CHAPTERS, id).toBe(true);
      for (const [x0, y0, z0, x1, y1, z1] of list) expect(x1 > x0 && y1 > y0 && z1 > z0, `${id} ${x0} ${z0}`).toBe(true);
    }
    expect(neighboursHome([...EVERYONE]).every((id) => id === 'dot' || `home:${id}` in DRESSING)).toBe(true);
  });

  it("never stands where you start, or where you come back", () => {
    for (const [id, level] of levels) {
      for (const at of [level.spawn, ...level.checkpoints.map((c) => c.spawn)]) {
        const body = bodyBox(at, PLAYER_BODY);
        for (const d of dressingOf(level)) expect(boxesOverlap(body, d.box), `${id}: ${JSON.stringify(at)} in ${JSON.stringify(d.box)}`).toBe(false);
      }
    }
  });

  it('leaves room to stand near everything there is to use or pick up', () => {
    for (const [id, level] of levels) {
      const all = dressingOf(level).map((d) => d.box);
      for (const q of [...(level.interacts ?? []), ...(level.notes ?? []), ...level.pickups]) {
        let ok = false;
        for (let a = 0; a < 16 && !ok; a++) for (const r of [0, 0.5, 1, 1.4]) {
          const at = { x: q.pos.x + Math.cos((a * Math.PI) / 8) * r, y: q.pos.y + 0.05, z: q.pos.z + Math.sin((a * Math.PI) / 8) * r }, body = bodyBox(at, PLAYER_BODY);
          if (![...all, ...level.blocks].some((b) => boxesOverlap(body, b))) { ok = true; break; }
        }
        if (all.some((b) => boxesOverlap(bodyBox(q.pos, PLAYER_BODY), b))) expect(ok, `${id}: ${JSON.stringify(q)}`).toBe(true);
      }
    }
  });

  it("stops you at the Hauler's rack, and doesn't stop a shot", () => {
    const sim = still(haulerNow(['mission2'])), rack = DRESSING['home:base'].find((b) => b[4] === 1.9 && b[0] > 37 && b[2] < 4)!;
    put(sim, 36, 0, 4.7);
    walk(sim, [{ x: 37.9, y: 0, z: 4.7 }], 1);
    expect(sim.player.pos.x).toBeLessThan(rack[0]);
    expect(sim.player.pos.x).toBeGreaterThan(rack[0] - 0.6);
    expect(sim.solids.some((b) => b.min.x === rack[0] && b.min.z === rack[2])).toBe(false);
  });

  it("MISSION 6's wall machine has ribs you can't walk through, till it's beaten", () => {
    const level = CHAPTERS.mission6.level, m = level.miniboss!, all = dressingOf(level), ribs = wallRibs(m), r = ribs[1];
    const me = bodyBox({ x: (r.min.x + r.max.x) / 2, y: m.at.y, z: r.max.z + 0.5 }, PLAYER_BODY);
    expect(ribs).toHaveLength(4);
    expect(dressingNow(all, me, level.blocks, [], true)).toContainEqual(r);
    expect(dressingNow(all, me, level.blocks, [], false)).not.toContainEqual(r);
  });

  it("you can still swim in and out of FACE's submarine, end to end", () => {
    const level = CHAPTERS.mission3.level, all = [...dressingOf(level).map((d) => d.box), ...level.blocks];
    const clear = (x: number, y: number, z: number) => expect(all.some((b) => boxesOverlap(bodyBox({ x, y, z }, PLAYER_BODY), b)), `${x} ${y} ${z}`).toBe(false);
    for (let x = -3; x < 18; x += 0.5) clear(x, -39.5, 398);
  });

  it('never keeps you: in one, you walk out of it', () => {
    for (const [id, level] of homes) {
      for (const { box: b } of dressingOf(level)) {
        const sim = still(level), at = { x: (b.min.x + b.max.x) / 2, y: b.min.y + 0.02, z: (b.min.z + b.max.z) / 2 };
        put(sim, at.x, at.y, at.z);
        if (sim.solids.some((s) => boxesOverlap(bodyBox(at, PLAYER_BODY), s))) continue;
        let far = 0;
        for (let a = 0; a < 4; a++) {
          put(sim, at.x, at.y, at.z);
          walk(sim, [{ x: at.x + Math.sin((a * Math.PI) / 2) * 9, y: at.y, z: at.z + Math.cos((a * Math.PI) / 2) * 9 }], 0.4);
          far = Math.max(far, Math.hypot(sim.player.pos.x - at.x, sim.player.pos.z - at.z));
        }
        expect(far, `${id} ${JSON.stringify(b)}`).toBeGreaterThan(0.8);
      }
    }
  });

  it("goes when what it's on goes, and goes along with what moves", () => {
    const box: Box = { min: { x: 1, y: 0, z: -0.5 }, max: { x: 2, y: 1, z: 0.5 } }, me = bodyBox({ x: 0, y: 0, z: 0 }, PLAYER_BODY);
    const floor = { kind: 'floor' as const, min: { x: -5, y: -1, z: -5 }, max: { x: 5, y: 0, z: 5 }, group: 'shop' };
    const base = { ...CHAPTERS.finish.level, npcs: [], props: [], movers: undefined, dressing: [box] };
    const cut = dressingOf({ ...base, blocks: [floor] });
    expect(dressingNow(cut, me, [floor])).toHaveLength(1);
    expect(dressingNow(cut, me, [])).toHaveLength(0);
    const spec = { boxes: [{ min: floor.min, max: floor.max }], by: { x: 0, y: 0, z: 2 }, time: 1, wait: 1 };
    const raft = dressingOf({ ...base, blocks: [], movers: [spec] });
    expect(dressingNow(raft, me, [], [{ spec, at: 0.5 }])[0].min.z).toBeCloseTo(0.5);
  });
});

describe('stairs', () => {
  it('a grid level eases its steps: nothing in one is higher than a stride', () => {
    const L = buildGridLevel({ name: 't', cell: 2, terrain: { '#': [{ kind: 'floor', bottom: -4, top: 0 }], a: [{ kind: 'floor', bottom: -4, top: 1.5 }], b: [{ kind: 'floor', bottom: -4, top: 3 }] }, things: { P: { on: '#', spawn: true } }, rows: ['#######', '#P#aab#', '#######'], ease: [{ cells: 'ab', by: 'lower' }] } as never);
    const tops = [...new Set(L.blocks.map((b) => b.max.y))].sort((p, q) => p - q);
    tops.forEach((y, i) => { if (i) expect(y - tops[i - 1]).toBeLessThan(TUNING.stepUp); });
  });

  it("the Hauler's dunes: up and over", () => {
    const level = haulerNow(['mission2']);
    const dune = level.blocks.filter((b) => b.max.y > 0.3 && b.max.y < 1.7 && b.look === 'sand');
    expect(dune.length).toBeGreaterThan(4);
    const top = dune.reduce((a, b) => (b.max.y > a.max.y ? b : a)), x = (top.min.x + top.max.x) / 2, z = (top.min.z + top.max.z) / 2;
    const sim = still(level);
    put(sim, x, 0.1, z + 7);
    let high = 0;
    for (let t = 0; t < 1.6; t += DT) { walk(sim, [{ x, y: 0, z: z - 7 }], DT); high = Math.max(high, sim.player.pos.y); }
    expect(high).toBeGreaterThan(top.max.y - 0.05);
  });

  it("CLIP's clock tower: from the square to the top, once it's all drawn", () => {
    const sim = still({ ...CHAPTERS.mission7.level, sheets: undefined, collapse: undefined, triggers: [] });
    const way: Vec3[] = [];
    const mid = (b: Box): Vec3 => ({ x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 });
    for (let i = 0; i <= CLOCK.length; i++) { way.push(mid(TREADS[i * 2]), mid(TREADS[i * 2 + 1])); if (CLOCK[i]) way.push(CLOCK[i]); }
    way.push({ x: 3, y: TOWER.top, z: TOWER.z + 2 });
    put(sim, -7.5, HIGH, TOWER.z + 7.5);
    const r = walk(sim, way, 90);
    expect(r.reached, JSON.stringify(r)).toBe(way.length);
  });

  it("FOG's bell tower: from the floor to the roof, while its lamps are lit", () => {
    const L = CHAPTERS.mission5.level, sim = still({ ...L, glow: undefined, triggers: [], blocks: L.blocks.map((b) => ({ ...b, drawn: false })) });
    expect(BELL_STEPS[20].at.y).toBeCloseTo(1.2 + 60 * 0.4);
    const spin = (k: number, y: number): Vec3 => { const a = Math.PI - 0.5 + (k * Math.PI) / 18; return { x: BELL.x + Math.sin(a) * 7.8, y, z: BELL.z + Math.cos(a) * 7.8 }; };
    const all: Vec3[] = [];
    for (let k = -2; k <= 61; k++) all.push(spin(k, 1.2 + k * 0.4));
    all.push(spin(63, BELL.roof));
    put(sim, spin(-4, 0).x, 0, spin(-4, 0).z);
    const r = walk(sim, all, 60);
    expect(r.reached, JSON.stringify(r)).toBe(all.length);
  });
});
