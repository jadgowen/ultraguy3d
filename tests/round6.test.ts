import { describe, expect, it } from 'vitest';
import { type Box, v3 } from '../src/game/collision';
import type { Level } from '../src/game/level';
import { assistTarget } from '../src/game/shots';
import { MAX_HP, Sim, type SimInput } from '../src/game/sim';
import { STAGE1 } from './fixtures/stage1';
import { DEFAULTS, clean, mouseSensitivity } from '../src/settings';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false };

describe('settings', () => {
  it('fill in missing or broken values with the defaults', () => {
    expect(clean(null)).toEqual(DEFAULTS);
    expect(clean({ music: 99, sfx: -3, fov: 'wide', invertY: true })).toEqual({ ...DEFAULTS, music: 10, sfx: 0, invertY: true });
  });

  it('mouse speed 5 keeps the original feel, and higher turns faster', () => {
    expect(mouseSensitivity(DEFAULTS)).toBeCloseTo(0.0022);
    expect(mouseSensitivity({ ...DEFAULTS, mouseSpeed: 8 })).toBeGreaterThan(mouseSensitivity(DEFAULTS));
  });
});

describe('aim assist', () => {
  const wall: Box = { min: v3(-5, 0, -6), max: v3(5, 5, -5) };
  const target = (x: number, z: number) => ({ pos: v3(x, 1.5, z), radius: 0.5, alive: true });

  it('finds a target just off the crosshair, but not one far off or behind a wall', () => {
    const eye = v3(0, 1.5, 0);
    const look = v3(0, 0, -1);
    expect(assistTarget(eye, look, 0.07, [], [target(0.2, -4)])).not.toBeNull();
    expect(assistTarget(eye, look, 0.07, [], [target(2, -4)])).toBeNull();
    expect(assistTarget(eye, look, 0.07, [wall], [target(0.2, -10)])).toBeNull();
  });

  it('bends a shot that would have missed into a drone', () => {
    function shootAt(assist: number) {
      const level: Level = { name: 'T', blocks: [{ kind: 'floor', min: v3(-20, -1, -20), max: v3(20, 0, 20) }], spawn: v3(), spawnYaw: 0, killY: -10, checkpoints: [], enemies: [{ kind: 'drone', pos: v3(0, 1.55, -10) }], pickups: [], doors: [], water: [], goal: null, boss: null };
      const sim = new Sim(level);
      sim.aimAssist = assist;
      const d = sim.enemies[0];
      d.phase = 0; // starts its side-to-side drift from the middle, where it spawned
      const e = sim.eye();
      sim.player.yaw = Math.atan2(-(d.pos.x - e.x), -(d.pos.z - e.z)) - 0.06; // about 3.4 degrees off (on the side it drifts away from)
      sim.step({ ...idle, firePressed: true }, DT);
      for (let i = 0; i < 60; i++) sim.step(idle, DT);
      return sim.enemies[0].hp;
    }
    expect(shootAt(0)).toBe(3);
    expect(shootAt(0.07)).toBeLessThan(3);
  });
});

describe('restart from the pause menu', () => {
  it('puts you back at the start with full health and everything reset', () => {
    const sim = new Sim(STAGE1, () => 0.99);
    sim.player.pos = { ...STAGE1.checkpoints[0].spawn };
    sim.hp = 5;
    sim.enemies[0].alive = false;
    sim.restartStage();
    expect(sim.hp).toBe(MAX_HP);
    expect(sim.player.pos).toEqual(STAGE1.spawn);
    expect(sim.enemies.every((e) => e.alive)).toBe(true);
  });
});

describe('save', () => {
  it('loads an old save, leaving out what the first stages gave', async () => {
    const store = new Map<string, string>();
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) } });
    const { loadSave } = await import('../src/save');
    store.set('ultraguy3d.save', JSON.stringify({ weapons: ['spark', 'bubble'], beaten: ['volt', 'tide'] }));
    expect(loadSave()).toEqual({ difficulty: 'normal', chapter: null, notes: [], met: [], tools: [], fitting: [], done: [], bolts: 0, upgrades: [], levels: { armour: 0, shield: 0, damage: 0 }, skins: [], skin: 'classic', rangeBest: null, seekBest: null, ballBest: 0, records: { bouts: {}, survival: null, rush: null }, cards: { begun: false, cups: 0, have: {}, seen: [], hand: [], took: {}, tally: {} } });
    // Tools waiting for Rivet: only ones you have
    store.set('ultraguy3d.save', JSON.stringify({ tools: ['springBoots', 'edgeBlade'], fitting: ['edgeBlade', 'rayLine', 'nonsense'] }));
    expect(loadSave().fitting).toEqual(['edgeBlade']);
  });
});
