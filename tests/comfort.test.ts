// Difficulty, the three files, and the comforts in OPTIONS (src/game/difficulty.ts, src/save.ts, src/render/{calm,colours}.ts).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RULES, hitTakes, readDifficulty } from '../src/game/difficulty';
import { MAX_HP, Sim } from '../src/game/sim';
import { MISSION1 } from '../src/levels/mission1';
import { apply, colourMatrix, SEEN } from '../src/render/colours';
import { CALM, beat, calm, flick, throb } from '../src/render/calm';
import { DEFAULTS, clean } from '../src/settings';
import { currentSlot, emptySave, loadSave, pickSlot, storeSave } from '../src/save';

describe('how hard it is', () => {
  it('changes what a hit takes: whole bars, never nothing, and what kills you still kills you', () => {
    expect([1, 2, 3, 5, 8].map((n) => hitTakes(n, MAX_HP, RULES.easy.taken))).toEqual([1, 1, 2, 3, 4]);
    expect([1, 2, 3, 5, 8].map((n) => hitTakes(n, MAX_HP, RULES.hard.taken))).toEqual([2, 3, 5, 8, 12]);
    for (const k of [0.5, 1, 1.5]) { expect(hitTakes(MAX_HP, MAX_HP, k)).toBe(MAX_HP); expect(hitTakes(0, MAX_HP, k)).toBe(0); }
    expect(readDifficulty('nonsense')).toBe('normal');
  });
  it('is the same game on NORMAL, and can change as you play', () => {
    const sim = new Sim(MISSION1, () => 0.5, [], { tools: [] });
    const lose = (n: number) => { const was = sim.hp; sim.invuln = 0; sim.hurt(n, null); return was - sim.hp; };
    expect(lose(4)).toBe(4);
    sim.rules = RULES.easy;
    expect(lose(4)).toBe(2);
    expect(sim.power).toBeCloseTo(1.35);
    sim.rules = RULES.hard;
    expect(lose(4)).toBe(6);
    expect(sim.power).toBe(1); // (no soaking up more shots for being hard)
  });
  it('sends their shots at its own speed', () => {
    const go = (rules: typeof RULES.easy) => {
      const sim = new Sim({ ...MISSION1, enemies: [], blocks: [], triggers: [] }, () => 0.5, [], { tools: [] });
      sim.rules = rules;
      const shot = { pos: { x: 0, y: 500, z: 0 }, vel: { x: 0, y: 0, z: -10 }, life: 9 };
      sim.enemyShots.push(shot);
      for (let i = 0; i < 30; i++) sim.step({ moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false }, 1 / 120);
      return -shot.pos.z;
    };
    expect(go(RULES.easy)).toBeLessThan(go(RULES.normal));
    expect(go(RULES.hard)).toBeGreaterThan(go(RULES.normal));
  });
});

describe('three files', () => {
  const store = new Map<string, string>();
  beforeEach(() => { store.clear(); Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) } }); });
  afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });
  it('finds a save from before there were three, in the first', () => {
    store.set('ultraguy3d.save', JSON.stringify({ chapter: 'mission3', bolts: 41 }));
    expect(currentSlot()).toBe(1);
    expect(loadSave()).toMatchObject({ chapter: 'mission3', bolts: 41, difficulty: 'normal' });
    expect(loadSave(2)).toEqual(emptySave());
  });
  it('keeps them apart', () => {
    storeSave({ ...emptySave(), bolts: 1 });
    pickSlot(3);
    storeSave({ ...emptySave(), bolts: 3, difficulty: 'hard' });
    expect([loadSave(1).bolts, loadSave(2).bolts, loadSave(3).bolts, loadSave().bolts]).toEqual([1, 0, 3, 3]);
    expect(loadSave().difficulty).toBe('hard');
  });
});

describe('comforts', () => {
  afterEach(() => { calm.on = false; });
  it('keeps settings from before there were any as they were', () => {
    expect(clean({ fov: 90 })).toMatchObject({ fov: 90, shake: 10, calm: false, colours: 'off' });
    expect(clean({ shake: -4, colours: 'plaid' })).toMatchObject({ shake: 0, colours: DEFAULTS.colours });
  });
  it('never blinks more than three times a second, kept calm', () => {
    const blinks = (hz: number) => { let n = 0, was = beat(0, hz) % 2; for (let i = 1; i <= 600; i++) { const now = beat(i / 60, hz) % 2; if (now && !was) n++; was = now; } return n / 10; };
    expect(blinks(20)).toBeGreaterThan(9);
    calm.on = true;
    for (const hz of [10, 16, 30]) expect(blinks(hz)).toBeLessThanOrEqual(3);
    expect(CALM.throb / (Math.PI * 2)).toBeLessThan(3);
    expect(throb(0.1, 60)).toBeCloseTo(Math.sin(0.1 * CALM.throb));
    expect(flick(1)).toBe(false);
  });
  it('moves apart the colours an eye mixes up, and leaves greys alone', () => {
    // (pairs the game tells apart by colour, linear light: SCALE's red and green handles; go and stop lamps; blue and violet)
    const pairs = { red: [[1, 0.05, 0.05], [0.1, 0.4, 0.05]], green: [[1, 0.2, 0.1], [0.45, 0.55, 0.1]], blue: [[0.2, 0.7, 0.3], [0.1, 0.65, 0.9]] } as const;
    for (const help of ['red', 'green', 'blue'] as const) {
      const m = colourMatrix(help), eye = (c: readonly number[]) => apply(SEEN[help], c), far = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
      const [a, b] = pairs[help];
      expect(far(eye(apply(m, a)), eye(apply(m, b))), help).toBeGreaterThan(far(eye(a), eye(b)) * 1.1);
      apply(m, [0.5, 0.5, 0.5]).forEach((v) => expect(v).toBeCloseTo(0.5, 2));
    }
  });
});
