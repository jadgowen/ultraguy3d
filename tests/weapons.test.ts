import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { RING, createRing, ringTouches, stepRing, throwRing } from '../src/game/ring';
import { MAX_ENERGY, createArsenal, cycled, energyOf, neediest, spend } from '../src/game/weapons';

describe('arsenal', () => {
  it('always has the Ultra Gun, which costs nothing', () => {
    const a = createArsenal();
    expect(a.owned).toEqual(['buster']);
    for (let i = 0; i < 100; i++) expect(spend(a)).toBe(true);
  });

  it('spends boss weapon energy until it runs out', () => {
    const a = createArsenal(['spark']);
    a.equipped = 'spark';
    let uses = 0;
    while (spend(a)) uses++;
    expect(uses).toBe(Math.floor(MAX_ENERGY / 3));
    expect(energyOf(a)).toBeLessThan(3);
  });

  it('cycles through owned weapons only, both ways', () => {
    const a = createArsenal(['spark']);
    expect(cycled(a, 1)).toBe('spark');
    expect(cycled(a, -1)).toBe('spark');
    a.equipped = 'spark';
    expect(cycled(a, 1)).toBe('buster');
  });

  it('knows which weapon most needs energy', () => {
    const a = createArsenal(['spark']);
    expect(neediest(a)).toBeNull();
    a.energy.spark = 10;
    expect(neediest(a)).toBe('spark');
  });
});

describe('Spark Ring', () => {
  it('circles your chest and touches things on its circle, not in the middle', () => {
    const r = createRing(v3(0, 1, 0));
    expect(ringTouches(r, v3(RING.radius, 1, 0), 0.2)).toBe(true);
    expect(ringTouches(r, v3(0, 1, 0), 0.2)).toBe(false);
    stepRing(r, 0.1, v3(5, 1, 5), []);
    expect(r.pos).toEqual(v3(5, 1, 5)); // follows you
  });

  it('flies when thrown and stops at a wall', () => {
    const r = createRing(v3(0, 1, 0));
    throwRing(r, v3(0, 1, 0), v3(0, 0, -1));
    const wall = { min: v3(-5, 0, -6), max: v3(5, 5, -5) };
    let end = null;
    for (let i = 0; i < 120 && !end; i++) end = stepRing(r, 1 / 120, v3(), [wall]);
    expect(end).toBe('wall');
  });
});
