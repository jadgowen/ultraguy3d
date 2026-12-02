// Mission 1: the rooftops (culling roof by roof, checkpoints on each) and VERTEX's fight (bouncing,
// slams and shockwaves, the floor giving way), ending with the Spring Boots.
import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { type SimInput, Sim, VERTEX_FLOOR } from '../src/game/sim';
import { VERTEX, vertexPhase, waveHits } from '../src/game/vertex';
import { MISSION1 } from '../src/levels/mission1';
import { MISSION1 as LINES, NOTES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
const at = (row: number, col: number) => ({ x: (col + 0.5) * 2, y: 0, z: (row + 0.5) * 2 });

function mission() {
  return new Sim(MISSION1, () => 0.5, [], { tools: [] });
}

function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...idle, ...input }, DT);
    events.push(...sim.drain());
  }
  return events;
}

/** Into the tower and through its door (which locks behind you and wakes VERTEX). */
function enterTower(sim: Sim) {
  const p = at(10, 7);
  sim.player.pos = v3(p.x + 1, 0.01, p.z);
  sim.player.yaw = 0;
  return run(sim, 2.5, { moveZ: 1 });
}

describe('the rooftops', () => {
  it('has the chase laid out: VERTEX marks on each roof, a trigger and a checkpoint per roof, a note', () => {
    expect(MISSION1.props!.map((p) => p.id).sort()).toEqual(['vertex0', 'vertex1', 'vertex2', 'vertex3', 'vertex4']);
    expect(MISSION1.triggers!.map((t) => t.id).sort()).toEqual(['hop1', 'roof2', 'roof3', 'roof4', 'tower']);
    for (const t of MISSION1.triggers!) expect(LINES[t.id]).toBeDefined();
    expect(MISSION1.checkpoints.length).toBe(4);
    expect(NOTES[MISSION1.notes![0].id]).toBeDefined();
    expect(MISSION1.boss?.kind).toBe('vertex');
    expect(MISSION1.blocks.some((b) => b.group === VERTEX_FLOOR)).toBe(true);
  });

  it('no double jump on the mission: the Spring Boots are the prize', () => {
    const sim = mission();
    run(sim, 0.2);
    expect(sim.player.maxAirJumps).toBe(0);
  });

  it('each roof gives a checkpoint as you reach it, so a deleted roof is never where you come back', () => {
    const sim = mission();
    // Run from roof 1 across the jump onto roof 2
    const s = at(45, 7);
    sim.player.pos = v3(s.x, 0.01, s.z);
    const ev = run(sim, 2.2, { moveZ: 1, jumpHeld: true, jumpPressed: true });
    expect(ev.some((e) => e.type === 'trigger' && e.id === 'roof2')).toBe(true);
    expect(ev.some((e) => e.type === 'checkpoint')).toBe(true);
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    sim.cullWhenUnseen('roof1');
    run(sim, 0.1);
    expect(sim.culled.has('roof1')).toBe(true);
    // Fall off the roof: back on roof 2, not roof 1
    sim.player.pos = v3(0.5, -15, sim.player.pos.z);
    run(sim, 0.5);
    expect(sim.player.pos.z).toBeLessThan(at(42, 0).z);
  });
});

describe('VERTEX', () => {
  it('wakes when the tower door locks behind you, drops in, then bounces', () => {
    const sim = mission();
    const ev = enterTower(sim);
    expect(ev.some((e) => e.type === 'bossIntro' && e.name === 'VERTEX')).toBe(true);
    run(sim, VERTEX.introTime + 0.5);
    expect(sim.boss!.mode).toBe('bounce');
  });

  it('hops at you, then slams down where you stand and sends out a shockwave', () => {
    const b = createBoss(MISSION1.boss!);
    b.mode = 'bounce';
    const feet = v3(b.vertex!.min.x + 2, 0, b.vertex!.min.z + 2);
    let waves = 0, landings = 0;
    for (let i = 0; i < 120 * 12; i++) {
      const out = stepBoss(b, DT, { feet, chest: { ...feet, y: 1.2 }, rng: () => 0.5 }).vertex!;
      if (out.landed) landings++;
      if (out.wave) waves++;
    }
    expect(landings).toBeGreaterThan(3);
    expect(waves).toBeGreaterThan(0);
    // Its hops close in on you
    expect(Math.hypot(b.pos.x - feet.x, b.pos.z - feet.z)).toBeLessThan(6);
  });

  it('a shockwave catches your feet on the floor, but not if you jump over it', () => {
    const w = { centre: v3(0, 0, 0), r: 5, speed: 10, hit: false };
    expect(waveHits(w, v3(5, 0, 0))).toBe(true);
    expect(waveHits(w, v3(5, 0.9, 0))).toBe(false);
    expect(waveHits(w, v3(8, 0, 0))).toBe(false);
  });

  it('at two thirds health it slams through the floor, and from then on bounces off the water', () => {
    const sim = mission();
    enterTower(sim);
    run(sim, VERTEX.introTime + 0.2);
    const b = sim.boss!;
    b.hp = 18;
    expect(vertexPhase(b)).toBe(1);
    let ev: ReturnType<typeof run> = [];
    for (let i = 0; i < 20 && !ev.some((e) => e.type === 'vertexCrack'); i++) ev = run(sim, 0.5);
    expect(ev.some((e) => e.type === 'vertexCrack')).toBe(true);
    expect(sim.culled.has(VERTEX_FLOOR)).toBe(true);
    expect(b.vertex!.floorY).toBeCloseTo(MISSION1.water[0].max.y);
    // Standing on the floor: you drop into the tank
    expect(sim.solids.some((s) => (s as { group?: string }).group === VERTEX_FLOOR)).toBe(false);
  });

  it('a retry gets the floor back', () => {
    const sim = mission();
    enterTower(sim);
    sim.cullGroup(VERTEX_FLOOR);
    sim.hp = 1;
    sim.hurt(5, null, true);
    const ev = run(sim, 4);
    expect(ev.some((e) => e.type === 'restored' && e.group === VERTEX_FLOOR)).toBe(true);
    expect(sim.culled.has(VERTEX_FLOOR)).toBe(false);
  });

  it('you can climb out of the tank onto the ledge', () => {
    const sim = mission();
    enterTower(sim);
    sim.cullGroup(VERTEX_FLOOR);
    // In the tank next to the ledge, facing it: jump and move
    const ledge = at(5, 4);
    sim.player.pos = v3(ledge.x + 2.5, -1.49, ledge.z);
    sim.player.yaw = Math.PI / 2; // facing -x, at the ledge
    run(sim, 0.5);
    sim.step({ ...idle, moveZ: 1, jumpHeld: true, jumpPressed: true }, DT);
    run(sim, 0.4, { moveZ: 1, jumpHeld: true });
    run(sim, 0.8, { moveZ: 1 });
    expect(sim.player.pos.y).toBeGreaterThan(-0.05);
    expect(sim.player.grounded).toBe(true);
  });

  it('beaten, it gives the Spring Boots, and the double jump comes with them', () => {
    const sim = mission();
    enterTower(sim);
    run(sim, VERTEX.introTime + 0.2);
    const b = sim.boss!;
    b.hp = 1;
    b.invuln = 0;
    expect(damageBoss(b, 2, 'buster')).toBe('killed');
    const ev = run(sim, VERTEX.dyingTime + 0.5);
    expect(ev.some((e) => e.type === 'toolGot' && e.id === 'springBoots')).toBe(true);
    expect(sim.tools.has('springBoots')).toBe(true);
  });
});
