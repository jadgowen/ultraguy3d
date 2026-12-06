import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { type Boss, BOSS_TOUGHNESS, VOLT, WEAKNESS_DAMAGE, boltHits, createBoss, damageBoss, startIntro, stepBoss, tangible } from '../src/game/boss';

const DT = 1 / 120;
const arena = Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => v3(c * 2, 0, r * 2))).flat();

function volt(): Boss {
  const b = createBoss({ kind: 'volt', pos: v3(6, 0, 6), arena });
  startIntro(b);
  return b;
}

/** Runs until a mode starts (or gives up). */
function until(b: Boss, mode: Boss['mode'], feet = v3(6, 0, 12), rng = () => 0, max = 10) {
  const shots = [];
  for (let i = 0; i * DT < max && b.mode !== mode; i++) shots.push(...stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng }).shots);
  return shots;
}

describe('Volt', () => {
  it('sleeps until woken, then fills his bar and fights', () => {
    const b = createBoss({ kind: 'volt', pos: v3(6, 0, 6), arena });
    stepBoss(b, 1, { feet: v3(), chest: v3(), rng: () => 0 });
    expect(b.mode).toBe('dormant');
    startIntro(b);
    expect(tangible(b)).toBe(false);
    until(b, 'idle');
    expect(b.introFill).toBe(1);
    expect(tangible(b)).toBe(true);
  });

  it('warps somewhere at least a few metres from you', () => {
    const b = volt();
    until(b, 'idle');
    b.last = 'orbs'; // so the pool's first pick (rng 0) is a warp
    until(b, 'warpOut');
    expect(tangible(b)).toBe(false);
    const feet = v3(6, 0, 12);
    until(b, 'warpIn', feet);
    expect(Math.hypot(b.pos.x - feet.x, b.pos.z - feet.z)).toBeGreaterThanOrEqual(VOLT.warpMinDist);
  });

  it('throws a fan of three orbs, five at half health', () => {
    const b = volt();
    until(b, 'idle');
    b.last = 'warpOut'; // pool: orbs, strike, orbs -> rng 0 picks orbs
    until(b, 'orbs');
    expect(until(b, 'idle')).toHaveLength(3);
    b.hp = VOLT.hp / 2;
    b.last = 'warpOut';
    until(b, 'orbs');
    expect(until(b, 'idle')).toHaveLength(5 * 2); // two fans of five
  });

  it('marks where you stand; the bolt hits if you stay and misses if you move', () => {
    const b = volt();
    until(b, 'idle');
    b.last = 'orbs'; // pool: warpOut, strike, orbs -> rng 0.5 picks strike
    const feet = v3(6, 0, 12);
    until(b, 'strike', feet, () => 0.5);
    for (let i = 0; i < 60; i++) stepBoss(b, DT, { feet, chest: feet, rng: () => 0.5 });
    expect(b.strikes.length).toBeGreaterThan(0);
    const s = b.strikes[0];
    expect(boltHits(s, feet)).toBe(true);
    expect(boltHits(s, v3(feet.x + VOLT.strikeRadius + 0.5, 0, feet.z))).toBe(false);
  });

  it('every hit lands (no glancing off after a hit), each scaled by BOSS_TOUGHNESS', () => {
    const b = volt();
    until(b, 'idle');
    expect(damageBoss(b, 1, 'buster')).toBe('hit');
    expect(damageBoss(b, 1, 'buster')).toBe('hit');
    expect(b.hp).toBeCloseTo(VOLT.hp - 2 * BOSS_TOUGHNESS);
    expect(b.invuln).toBe(0);
  });

  it('takes 1 from other boss weapons and WEAKNESS_DAMAGE from his weakness, the Saw Blade', () => {
    const b = volt();
    until(b, 'idle');
    expect(damageBoss(b, 2, 'spark')).toBe('hit');
    expect(b.hp).toBeCloseTo(VOLT.hp - BOSS_TOUGHNESS);
    expect(damageBoss(b, 2, 'saw')).toBe('weak');
    expect(b.hp).toBeCloseTo(VOLT.hp - (1 + WEAKNESS_DAMAGE) * BOSS_TOUGHNESS);
  });

  it('goes down at zero, then is gone after his explosion', () => {
    const b = volt();
    until(b, 'idle');
    b.hp = BOSS_TOUGHNESS;
    expect(damageBoss(b, 1, 'buster')).toBe('killed');
    expect(tangible(b)).toBe(false);
    until(b, 'dead');
    expect(b.mode).toBe('dead');
  });
});
