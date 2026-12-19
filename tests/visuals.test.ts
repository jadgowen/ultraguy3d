import { describe, expect, it } from 'vitest';
import { Spring } from '../src/render/viewmodel';
import { SPEED_LINES, speedAmount } from '../src/render/speedLines';
import { ROLES, roleOf } from '../src/render/enemyModels';
import type { EnemyKind } from '../src/game/enemies';
import { cleanKeys, cleanPad } from '../src/keys';
import { DEFAULTS, clean } from '../src/settings';

describe('the cannon in first person', () => {
  it("recoil's spring kicks out, wobbles back past rest, and settles", () => {
    const s = new Spring(220, 0.5);
    s.kick(5);
    let peak = 0, under = 0;
    for (let i = 0; i < 120; i++) {
      s.step(1 / 120);
      peak = Math.max(peak, s.x);
      under = Math.min(under, s.x);
    }
    expect(peak).toBeGreaterThan(0.1);
    expect(under).toBeLessThan(0); // (the wobble)
    expect(Math.abs(s.x)).toBeLessThan(0.01);
  });

  it("a long frame doesn't blow the spring up", () => {
    const s = new Spring(260, 0.55);
    s.kick(10);
    s.step(0.5);
    expect(Number.isFinite(s.x)).toBe(true);
    expect(Math.abs(s.x)).toBeLessThan(1);
  });

  it('looking it over has its own key (T) and pad button (D-pad down), and old saved bindings get them', () => {
    expect(cleanKeys({ jump: ['Space'] }).inspect).toEqual(['KeyT']);
    expect(cleanPad({ jump: ['A'] }).inspect).toEqual(['DOWN']);
  });
});

describe('speed lines', () => {
  it('none at a run or a slide, some at a slide plus, all of them at a dash', () => {
    expect(speedAmount(7)).toBe(0);
    expect(speedAmount(SPEED_LINES.from)).toBe(0);
    expect(speedAmount(14)).toBeGreaterThan(0.3);
    expect(speedAmount(40)).toBe(1);
    expect(speedAmount(0, 0.8)).toBe(0.8); // (a dash's burst, whatever the speed)
  });
});

describe('machine roles', () => {
  it('every kind of machine has exactly one role', () => {
    const kinds: EnemyKind[] = ['drone', 'hopper', 'collector', 'sentry', 'rammer', 'mine', 'spotter', 'warden', 'bomber', 'splitter', 'burrower'];
    for (const k of kinds) {
      const roles = Object.values(ROLES).filter((r) => (r.kinds as readonly string[]).includes(k));
      expect(roles.length, k).toBe(1);
    }
    expect(roleOf('drone')).toBe('shooter');
    expect(roleOf('rammer')).toBe('charger');
    expect(roleOf('warden')).toBe('guard');
  });
});

describe('graphics options', () => {
  it('bloom, outlines and speed lines are on by default, and an old save gets them on', () => {
    expect([DEFAULTS.bloom, DEFAULTS.outlines, DEFAULTS.speedLines]).toEqual([true, true, true]);
    const s = clean({ v: 2, music: 3 });
    expect([s.bloom, s.outlines, s.speedLines]).toEqual([true, true, true]);
    expect(clean({ v: 2, bloom: false }).bloom).toBe(false);
  });
});
