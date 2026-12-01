import { describe, expect, it } from 'vitest';
import { type Box, v3 } from '../src/game/collision';
import type { Level } from '../src/game/level';
import { type PlayerInput, TUNING, canStand, createPlayer, stepPlayer } from '../src/game/player';
import { CHARGE } from '../src/game/shots';
import { Sim, type SimInput } from '../src/game/sim';
import { STAGE1 } from '../src/levels/stage1';

const DT = 1 / 120;
const floor: Box = { min: v3(-50, -1, -50), max: v3(50, 0, 50) };
const still: PlayerInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false };
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false };

function room(enemies: Level['enemies'] = []): Level {
  return { name: 'T', blocks: [{ kind: 'floor', ...floor }], spawn: v3(), spawnYaw: 0, killY: -10, checkpoints: [], enemies, pickups: [], doors: [], water: [], goal: null, boss: null };
}

describe('charge shot', () => {
  /** Presses fire, holds it `seconds`, lets go. Returns the shots fired. */
  function chargeAndRelease(sim: Sim, seconds: number) {
    sim.step({ ...idle, firePressed: true, fireHeld: true }, DT);
    for (let i = 0; i * DT < seconds; i++) sim.step({ ...idle, fireHeld: true }, DT);
    const before = sim.shots.length;
    sim.step(idle, DT);
    return sim.shots.slice(before);
  }

  it('a tap fires one plain shot and nothing on release', () => {
    const sim = new Sim(room());
    sim.step({ ...idle, firePressed: true }, DT);
    sim.step(idle, DT);
    expect(sim.shots.map((s) => s.level)).toEqual([0]);
  });

  it('half and full charge fire bigger shots on release', () => {
    const half = new Sim(room());
    expect(chargeAndRelease(half, CHARGE.half + 0.05).map((s) => s.level)).toEqual([1]);
    const full = new Sim(room());
    expect(chargeAndRelease(full, CHARGE.full + 0.05).map((s) => s.level)).toEqual([2]);
  });

  it('reports reaching each charge level once', () => {
    const sim = new Sim(room());
    sim.step({ ...idle, firePressed: true, fireHeld: true }, DT);
    const seen: number[] = [];
    for (let i = 0; i * DT < CHARGE.full + 0.1; i++) {
      sim.step({ ...idle, fireHeld: true }, DT);
      for (const e of sim.drain()) if (e.type === 'charged') seen.push(e.level);
    }
    expect(seen).toEqual([1, 2]);
  });

  it('does not charge other weapons', () => {
    const sim = new Sim(room(), Math.random, ['spark']);
    sim.equip('spark');
    sim.step({ ...idle, firePressed: true, fireHeld: true }, DT);
    for (let i = 0; i < 240; i++) sim.step({ ...idle, fireHeld: true }, DT);
    expect(sim.chargeLevel).toBe(0);
  });

  it('a full charge blasts through an enemy it destroys and hits the one behind', () => {
    const sim = new Sim(room([{ kind: 'drone', pos: v3(0, 1.4, -5) }, { kind: 'drone', pos: v3(0, 1.4, -9) }]));
    for (const e of sim.enemies) {
      e.hp = 4;
      e.phase = 0; // drift side to side together, so they stay lined up
    }
    sim.step({ ...idle, firePressed: true, fireHeld: true }, DT);
    for (let i = 0; i * DT < CHARGE.full + 0.05; i++) sim.step({ ...idle, fireHeld: true }, DT);
    sim.shots.length = 0; // drop the plain shot from the press: only the charged one
    const d = sim.enemies[0].pos, eye = sim.eye();
    sim.player.yaw = Math.atan2(-(d.x - eye.x), -(d.z - eye.z));
    sim.player.pitch = Math.atan2(d.y - eye.y, Math.hypot(d.x - eye.x, d.z - eye.z));
    sim.step(idle, DT);
    for (let i = 0; i < 120; i++) sim.step(idle, DT);
    expect(sim.enemies.filter((e) => e.alive)).toHaveLength(0);
  });
});

describe('slide', () => {
  it('bursts along the ground, then stops on its own', () => {
    const p = createPlayer(v3(0, 0.01, 0));
    for (let i = 0; i < 30; i++) stepPlayer(p, still, DT, [floor]);
    const z0 = p.pos.z;
    const ev = stepPlayer(p, { ...still, slidePressed: true }, DT, [floor]);
    expect(ev.slid).toBe(true);
    for (let i = 0; i * DT < TUNING.slideTime + 0.2; i++) stepPlayer(p, still, DT, [floor]);
    expect(p.slide).toBe(0);
    expect(z0 - p.pos.z).toBeGreaterThan(TUNING.slideSpeed * TUNING.slideTime * 0.8);
  });

  it('cannot start in the air', () => {
    const p = createPlayer(v3(0, 5, 0));
    expect(stepPlayer(p, { ...still, slidePressed: true }, DT, [floor]).slid).toBe(false);
  });

  it('gets under a 1 m gap that you cannot walk under, and only stands up past it', () => {
    const duct: Box = { min: v3(-5, 1, -4), max: v3(5, 5, -2) };
    const walker = createPlayer(v3(0, 0.01, 0));
    for (let i = 0; i < 240; i++) stepPlayer(walker, { ...still, moveZ: 1 }, DT, [floor, duct]);
    expect(walker.pos.z).toBeGreaterThan(-2);

    const slider = createPlayer(v3(0, 0.01, 0));
    for (let i = 0; i < 30; i++) stepPlayer(slider, still, DT, [floor, duct]);
    for (let i = 0; i < 20; i++) stepPlayer(slider, { ...still, moveZ: 1 }, DT, [floor, duct]);
    stepPlayer(slider, { ...still, moveZ: 1, slidePressed: true }, DT, [floor, duct]);
    for (let i = 0; i < 240; i++) {
      stepPlayer(slider, { ...still, moveZ: 1 }, DT, [floor, duct]);
      if (slider.slide === 0) expect(canStand(slider, [floor, duct])).toBe(true);
    }
    expect(slider.pos.z).toBeLessThan(-4);
  });

  it('jumping out of a slide works in the open but not under the duct', () => {
    const p = createPlayer(v3(0, 0.01, 0));
    for (let i = 0; i < 30; i++) stepPlayer(p, still, DT, [floor]);
    stepPlayer(p, { ...still, slidePressed: true }, DT, [floor]);
    expect(stepPlayer(p, { ...still, jumpPressed: true, jumpHeld: true }, DT, [floor]).jumped).toBe(true);
    expect(p.slide).toBe(0);

    const duct: Box = { min: v3(-5, 1, -6), max: v3(5, 5, 2) };
    const q = createPlayer(v3(0, 0.01, 4));
    for (let i = 0; i < 30; i++) stepPlayer(q, still, DT, [floor, duct]);
    stepPlayer(q, { ...still, slidePressed: true }, DT, [floor, duct]);
    for (let i = 0; i < 30; i++) stepPlayer(q, still, DT, [floor, duct]); // now under it
    expect(stepPlayer(q, { ...still, jumpPressed: true, jumpHeld: true }, DT, [floor, duct]).jumped).toBe(false);
  });

  it("Stage 1's corridor has a duct you must slide under", () => {
    const sim = new Sim(STAGE1, () => 0.99);
    const cp = STAGE1.checkpoints.reduce((a, b) => (a.spawn.z > b.spawn.z ? a : b)); // the landing after the pit
    for (const e of sim.enemies) e.alive = false;
    sim.player.pos = { ...cp.spawn };
    for (let i = 0; i < 120 * 4; i++) sim.step({ ...idle, moveZ: 1 }, DT);
    const blockedAt = sim.player.pos.z;
    for (let i = 0; i < 120 * 2; i++) sim.step({ ...idle, moveZ: 1, slidePressed: i === 0 }, DT);
    expect(sim.player.pos.z).toBeLessThan(blockedAt - 3);
  });
});
