// The Edge Blade's third cut, an overhead, throws a wave of light (src/game/blade.ts, SlashWave): a vertical
// slice flying on ahead of him, cutting what it passes (each thing once), stopped by walls. Two cuts don't.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BLADE, type SlashWave, waveCuts } from '../src/game/blade';
import { type Vec3, v3 } from '../src/game/collision';
import type { Level } from '../src/game/level';
import { type SimEvent, type SimInput, Sim } from '../src/game/sim';
import { ALL_TOOLS } from '../src/game/tools';
import { SlashWaves } from '../src/render/slashWave';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

describe('the wave', () => {
  const wave = (): SlashWave => ({ pos: { x: 0, y: 1, z: -2 }, dir: { x: 0, z: -1 }, yaw: 0, t: 0, hit: new Set() });
  it('cuts what it passes through this step, tall and thin', () => {
    const w = wave();
    const from = { x: 0, y: 1, z: 0 };
    expect(waveCuts(w, from, { x: 0, y: 1, z: -1 }, 0.3)).toBe(true);
    expect(waveCuts(w, from, { x: 0, y: 2.2, z: -1 }, 0.3)).toBe(true); // up high: it's as tall as him and more
    expect(waveCuts(w, from, { x: 1.5, y: 1, z: -1 }, 0.3)).toBe(false); // off to the side: it's thin
    expect(waveCuts(w, from, { x: 0, y: 1, z: -4 }, 0.3)).toBe(false); // not got there yet
    expect(waveCuts(w, from, { x: 0, y: 1, z: 1.5 }, 0.3)).toBe(false); // behind it
  });
});

/** A floor, and two hoppers straight ahead in a line, out of the blade's reach; a wall behind them. */
const LEVEL: Level = {
  name: 'TEST',
  blocks: [
    { kind: 'floor', min: v3(-30, -1, -30), max: v3(30, 0, 30) },
    { kind: 'wall', min: v3(-5, 0, -13), max: v3(5, 4, -12) },
  ],
  spawn: v3(0, 0, 0),
  spawnYaw: 0,
  killY: -20,
  checkpoints: [],
  enemies: [{ kind: 'hopper', pos: v3(0, 0.6, -5) }, { kind: 'hopper', pos: v3(0.2, 0.6, -8) }],
  pickups: [],
  doors: [],
  water: [],
  goal: null,
  boss: null,
};

describe('in the sim', () => {
  function setUp() {
    const sim = new Sim(LEVEL, () => 0.5, [], { tools: ALL_TOOLS as never });
    for (let i = 0; i < 30; i++) sim.step(idle, DT); // onto the floor
    sim.drain();
    return sim;
  }
  /** `n` cuts in a row (0.3 s apart, inside the combo window), then a second to watch. */
  function cuts(sim: Sim, n: number) {
    const ev: SimEvent[] = [];
    let flying = 0;
    const press = new Set(Array.from({ length: n }, (_, i) => Math.round((i * 0.3) / DT)));
    for (let i = 0; i < Math.round((n * 0.3 + 1) / DT); i++) {
      sim.player.yaw = 0;
      // (the hoppers held where they started, so it's the wave that reaches them)
      sim.enemies.forEach((e, k) => Object.assign(e.pos, LEVEL.enemies[k].pos));
      sim.step({ ...idle, meleePressed: press.has(i) } as SimInput, DT);
      ev.push(...sim.drain());
      flying = Math.max(flying, sim.slashWaves.length);
    }
    return { ev, flying };
  }

  it('three cuts in a row: the third throws a wave that cuts both hoppers, out of the blade\'s reach, then stops at the wall', () => {
    const sim = setUp();
    const { ev, flying } = cuts(sim, 3);
    expect(ev.filter((e) => e.type === 'swing').map((e) => (e as { combo: number }).combo)).toEqual([0, 1, 2]);
    expect(ev.filter((e) => e.type === 'slashWave').length).toBe(1);
    expect(flying).toBe(1);
    expect(ev.filter((e) => e.type === 'bladeHit').length).toBe(2); // one each, no more
    expect(sim.enemies.every((e) => e.hp < 3 || !e.alive)).toBe(true);
    const end = ev.find((e) => e.type === 'slashWaveEnd') as { at: Vec3; wall: boolean };
    expect(end.wall).toBe(true);
    expect(end.at.z).toBeGreaterThan(-12.2);
    expect(Math.abs(end.at.x)).toBeLessThan(0.1); // straight ahead
    expect(sim.slashWaves.length).toBe(0); // and it's gone
  });

  it('two cuts throw nothing, and do not reach them', () => {
    const sim = setUp();
    const { ev, flying } = cuts(sim, 2);
    expect(flying).toBe(0);
    expect(ev.some((e) => e.type === 'slashWave' || e.type === 'bladeHit')).toBe(false);
  });

  it('in the open it flies as far as its life lets it', () => {
    const sim = setUp();
    for (const e of sim.enemies) e.alive = false;
    sim.player.pos = v3(0, 0, 20);
    const { ev } = cuts(sim, 3);
    const start = ev.find((e) => e.type === 'slashWave') as { at: Vec3 };
    const end = ev.find((e) => e.type === 'slashWaveEnd') as { at: Vec3; wall: boolean };
    expect(end.wall).toBe(false);
    expect(start.at.z - end.at.z).toBeGreaterThan(BLADE.waveSpeed * BLADE.waveLife * 0.95);
  });
});

describe('drawn', () => {
  it('one for each in flight, gone with them', () => {
    const scene = new THREE.Scene();
    const draw = new SlashWaves(scene);
    const cam = new THREE.PerspectiveCamera();
    cam.position.set(0, 2, 5);
    const w: SlashWave = { pos: { x: 0, y: 1, z: 0 }, dir: { x: 0, z: -1 }, yaw: 0, t: 0.1, hit: new Set() };
    draw.update([w], cam, 0);
    expect(draw.showing).toBe(1);
    draw.update([], cam, 0.1);
    expect(draw.showing).toBe(0);
  });
});
