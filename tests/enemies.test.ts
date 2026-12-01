import { describe, expect, it } from 'vitest';
import { type Box, bodyBox, v3 } from '../src/game/collision';
import { DRONE, type Enemy, type EnemyContext, createEnemy, damageEnemy, lineOfSight, recoil, stepEnemy, stepEnemyShot, touches } from '../src/game/enemies';
import { PLAYER_BODY } from '../src/game/player';

const DT = 1 / 120;
const floor: Box = { min: v3(-50, -1, -50), max: v3(50, 0, 50) };

function ctx(target = v3(0, 1.1, 0), solids: Box[] = [floor], time = 0): EnemyContext {
  return { target, solids, time, killY: -10, rng: () => 0.5 };
}

/** Runs an enemy until it fires or time runs out; returns seconds taken, or null. */
function secondsToFire(e: Enemy, c: EnemyContext, max = 5): number | null {
  for (let i = 0; i * DT < max; i++) {
    c.time = i * DT;
    if (stepEnemy(e, DT, c)) return i * DT;
  }
  return null;
}

describe('drones', () => {
  it('wind up, then fire at a player they can see', () => {
    const e = createEnemy({ kind: 'drone', pos: v3(0, 3, -10) });
    const t = secondsToFire(e, ctx());
    expect(t).not.toBeNull();
    expect(t!).toBeGreaterThanOrEqual(DRONE.firstShot + DRONE.telegraph - 0.02);
  });

  it('do not fire through walls', () => {
    const wall: Box = { min: v3(-20, 0, -6), max: v3(20, 10, -5) };
    const e = createEnemy({ kind: 'drone', pos: v3(0, 3, -10) });
    expect(secondsToFire(e, ctx(v3(0, 1.1, 0), [floor, wall]))).toBeNull();
  });

  it('ignore a player out of range', () => {
    const e = createEnemy({ kind: 'drone', pos: v3(0, 3, -10 - DRONE.range) });
    expect(secondsToFire(e, ctx())).toBeNull();
  });

  it('shots fly to the player and hit', () => {
    const e = createEnemy({ kind: 'drone', pos: v3(0, 3, -10) });
    const c = ctx();
    let shot = null;
    for (let i = 0; !shot && i < 1000; i++) { c.time = i * DT; shot = stepEnemy(e, DT, c); }
    const pbox = bodyBox(v3(0, 0, 0), PLAYER_BODY);
    let r = null;
    for (let i = 0; !r && i < 1000; i++) r = stepEnemyShot(shot!, DT, [floor], pbox);
    expect(r).toBe('player');
  });
});

describe('hoppers', () => {
  it('chase a player they can see', () => {
    const e = createEnemy({ kind: 'hopper', pos: v3(0, 0.6, -8) });
    const c = ctx();
    for (let i = 0; i < 240; i++) stepEnemy(e, DT, c);
    expect(e.pos.z).toBeGreaterThan(-6);
  });

  it('do not walk off a ledge after you', () => {
    const ledge: Box = { min: v3(-3, -1, -20), max: v3(3, 0, -5) };
    const e = createEnemy({ kind: 'hopper', pos: v3(0, 0.6, -7) });
    const c = ctx(v3(0, 1.1, 0), [ledge]);
    for (let i = 0; i < 600; i++) stepEnemy(e, DT, c);
    expect(e.alive).toBe(true);
    expect(e.pos.y).toBeGreaterThan(0);
  });

  it('hurt on contact', () => {
    const e = createEnemy({ kind: 'hopper', pos: v3(0, 0.5, -0.5) });
    expect(touches(e, bodyBox(v3(0, 0, 0), PLAYER_BODY))).toBe(true);
    expect(touches(e, bodyBox(v3(0, 0, 3), PLAYER_BODY))).toBe(false);
  });
});

describe('damageEnemy', () => {
  it('kills after enough hits and ignores the dead', () => {
    const e = createEnemy({ kind: 'drone', pos: v3() });
    expect(damageEnemy(e, 1)).toBe('hit');
    expect(damageEnemy(e, 1)).toBe('hit');
    expect(damageEnemy(e, 1)).toBe('killed');
    expect(damageEnemy(e, 1)).toBe('ignored');
  });
});

describe('lineOfSight', () => {
  it('is blocked by a box between', () => {
    const wall: Box = { min: v3(-1, -1, 4), max: v3(1, 1, 5) };
    expect(lineOfSight(v3(0, 0, 0), v3(0, 0, 10), [wall])).toBe(false);
    expect(lineOfSight(v3(0, 0, 0), v3(0, 0, 3), [wall])).toBe(true);
  });
});

describe('recoil', () => {
  it('bounces a hopper away from the player it hit', () => {
    const e = createEnemy({ kind: 'hopper', pos: v3(0, 0.5, -0.6) });
    recoil(e, v3(0, 0, 0));
    expect(e.vel.z).toBeLessThan(0);
    expect(e.grounded).toBe(false);
  });
});
