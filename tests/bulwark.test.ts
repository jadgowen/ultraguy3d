// Round 173: THE BULWARK, Mission 6's miniboss: a wall across the court's corridor, three eyes that open in turn
// (only open can they be hurt), each burning its own lane while it's open; all three out, it comes down.
import { describe, expect, it } from 'vitest';
import { type Box, v3 } from '../src/game/collision';
import { EYE, eyeOpen } from '../src/game/enemies';
import { WALL, wallBox, wallLanes } from '../src/game/miniboss';
import { type SimInput, Sim } from '../src/game/sim';
import { CHAPTERS } from '../src/levels/index';

const DT = 1 / 60;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
const level = CHAPTERS.mission6.level;
const spec = level.miniboss!;

const inside = (b: Box, x: number, z: number) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z;

/** In, the stage's other machines gone (the eyes kept), the fight started; stood at (x, z). */
function fight(x = 0, z = -296) {
  const sim = new Sim(level, () => 0.5, [], { tools: [] });
  sim.enemies = sim.enemies.filter((e) => e.kind === 'eye');
  sim.player.pos = v3(x, 0.3, z);
  sim.player.vel = v3();
  for (let i = 0; i < 90 && sim.mini!.state === 'waiting'; i++) {
    sim.step(idle, DT);
    sim.drain();
  }
  return sim;
}
const eyes = (sim: Sim) => sim.enemies.filter((e) => e.kind === 'eye');
// (hitEnemy's private: the tests hit through it)
const hit = (sim: Sim, e: ReturnType<typeof eyes>[number], n: number) => (sim as unknown as { hitEnemy: (e: unknown, d: number, at: unknown) => string }).hitEnemy(e, n, { ...e.pos });

describe('THE BULWARK', () => {
  it('stands across the corridor (a solid) with its three eyes in it, before you even get there', () => {
    expect(spec.wall).toBeTruthy();
    const sim = new Sim(level, () => 0.5, [], { tools: [] });
    expect(eyes(sim)).toHaveLength(3);
    const slab = wallBox(spec);
    expect(sim.solids).toContainEqual(slab);
    // Corridor wide (the court's rails are at ±7): nothing gets round it
    expect(slab.min.x).toBeLessThanOrEqual(-7);
    expect(slab.max.x).toBeGreaterThanOrEqual(7);
    expect(slab.max.y - slab.min.y).toBeGreaterThan(10); // (six times Ultraguy)
  });

  it('walk in and it starts; one eye at a time opens, round in turn; shut, they take nothing', () => {
    const sim = fight();
    expect(sim.mini!.state).toBe('on');
    const order: number[] = [];
    let most = 0;
    for (let t = 0; t < 20; t += DT) {
      sim.step(idle, DT);
      sim.drain();
      sim.hp = 28;
      sim.enemyShots.length = 0;
      const open = eyes(sim).map((e, i) => (eyeOpen(e) ? i : -1)).filter((i) => i >= 0);
      most = Math.max(most, open.length);
      if (open.length && order[order.length - 1] !== open[0]) order.push(open[0]);
    }
    expect(most).toBe(1);
    expect(order.slice(0, 4)).toEqual([0, 1, 2, 0]);
    const shut = eyes(sim).find((e) => !eyeOpen(e))!;
    expect(hit(sim, shut, 5)).toBe('ignored');
    expect(shut.hp).toBe(EYE.hp);
  });

  it("its open eye's lane burns you (floor to well over a jump); the other lanes don't", () => {
    const lanes = wallLanes(spec);
    for (const stand of [0, 2]) {
      const l = lanes[stand];
      const sim = fight((l.min.x + l.max.x) / 2, -296);
      let hurtIn = 0, hurtOut = 0;
      for (let t = 0; t < 14; t += DT) {
        const before = sim.hp;
        sim.step(idle, DT);
        sim.drain();
        sim.enemyShots.length = 0;
        const lane = sim.wallLane();
        if (sim.hp < before) (lane === stand ? hurtIn++ : hurtOut++);
        sim.hp = 28;
      }
      expect(hurtIn).toBeGreaterThan(0);
      expect(hurtOut).toBe(0);
    }
    expect(lanes[0].max.y - spec.at.y).toBeGreaterThanOrEqual(WALL.laneHeight);
  });

  it('open, they take it; each one out, adds warp in; all out, it comes down and the way on is open', () => {
    const sim = fight();
    const types: string[] = [];
    for (let t = 0; t < 60 && sim.mini!.state === 'on'; t += DT) {
      sim.step(idle, DT);
      types.push(...sim.drain().map((e) => e.type));
      sim.hp = 28;
      sim.enemyShots.length = 0;
      for (const e of eyes(sim)) if (e.alive && eyeOpen(e)) hit(sim, e, 1);
      // (the adds: down as they come)
      for (const e of sim.enemies) if (e.kind !== 'eye' && e.spawned && !e.warp) e.alive = false;
    }
    expect(sim.mini!.state).toBe('done');
    expect(types.filter((t) => t === 'spawned').length).toBe(2); // (after the first two: not the last)
    expect(types).toContain('wallDown');
    expect(sim.solids).not.toContainEqual(wallBox(spec));
    // Walk on through where it stood
    sim.player.pos = v3(0, 0.3, -316);
    for (let i = 0; i < 120; i++) sim.step({ ...idle, moveZ: 1 }, DT);
    expect(sim.player.pos.z).toBeLessThan(-319);
  });

  it('go down in it and it is all as it was: its eyes back and shut, its turn from the start', () => {
    const sim = fight();
    for (let t = 0; t < 4; t += DT) {
      sim.step(idle, DT);
      sim.drain();
      sim.hp = 28;
      for (const e of eyes(sim)) if (e.alive && eyeOpen(e)) hit(sim, e, 20);
    }
    expect(eyes(sim).filter((e) => e.alive).length).toBeLessThan(3);
    (sim as unknown as { resetActors: () => void }).resetActors();
    expect(sim.mini!.state).toBe('waiting');
    expect(eyes(sim).filter((e) => e.alive)).toHaveLength(3);
    expect(eyes(sim).every((e) => !eyeOpen(e))).toBe(true);
    expect(sim.mini!.wall!.turn).toBe(-1);
    expect(sim.solids).toContainEqual(wallBox(spec));
  });

  it('every lane is a third of the corridor, its eye over it', () => {
    const lanes = wallLanes(spec);
    spec.wall!.eyes.forEach((e, i) => {
      expect(inside(lanes[i], e.x, -300)).toBe(true);
      expect(lanes[i].max.x - lanes[i].min.x).toBeCloseTo(14 / 3, 5);
    });
  });
});

describe('THE BULWARK, shot at', () => {
  for (const [k, x, z] of [[0, -5.8, -305], [1, 2, -296], [2, 5.9, -304]] as const) {
    it(`eye ${k}, open, aimed at from the floor (${x}, ${z}): bolts hit it`, () => {
      const sim = fight();
      expect(sim.mini!.state).toBe('on');
      const eye = eyes(sim)[k];
      // Wait for its turn, open
      for (let t = 0; t < 20 && eye.state !== 'sweep'; t += DT) {
        sim.step(idle, DT);
        sim.drain();
        sim.hp = 28;
        sim.enemyShots.length = 0;
      }
      expect(eye.state).toBe('sweep');
      const p = sim.player;
      p.pos = v3(x, p.pos.y, z);
      const from = sim.aimFrom();
      const dx = eye.pos.x - from.x, dy = eye.pos.y - from.y, dz = eye.pos.z - from.z;
      p.yaw = Math.atan2(-dx, -dz);
      p.pitch = Math.atan2(dy, Math.hypot(dx, dz));
      for (let t = 0; t < 1; t += DT) {
        sim.step({ ...idle, fireHeld: true }, DT);
        sim.drain();
        sim.hp = 28;
        sim.enemyShots.length = 0;
      }
      expect(eye.hp).toBeLessThan(EYE.hp - 2);
    });
  }
});

it("THE BULWARK: the stage's own machines in the corridor (a burrower dug in) don't hold it up", () => {
  const sim = fight();
  const b = new Sim(level, () => 0.5, [], { tools: [] }).enemies.find((e) => e.kind === 'burrower' && e.pos.z < -290 && e.pos.z > -318);
  expect(b).toBeTruthy();
  sim.enemies.push(b!);
  for (const e of eyes(sim)) e.alive = false;
  for (let t = 0; t < 4 && sim.mini!.state === 'on'; t += DT) {
    sim.step(idle, DT);
    sim.drain();
    sim.hp = 28;
  }
  expect(sim.mini!.state).toBe('done');
});
