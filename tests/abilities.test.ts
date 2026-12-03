// The action slots (Overwatch-style): the Edge Blade's rest shows and fills back up; the Ultra Blaster's
// charge builds; the Ray Line and the Clip Dash show when they can't be used.
import { describe, expect, it } from 'vitest';
import { type AbilityState, abilityViews } from '../src/game/abilities';
import { BLADE, createBlade, stepBlade } from '../src/game/blade';
import { CHARGE } from '../src/game/shots';

const DT = 1 / 120;
const state = (over: Partial<AbilityState> = {}): AbilityState => ({
  tools: new Set(['edgeBlade', 'rayLine', 'clipDash']),
  equipped: 'buster',
  charge: 0,
  chargeLevel: 0,
  blade: createBlade(),
  lineWait: 0,
  lining: false,
  dashUsed: false,
  grounded: true,
  ...over,
});
const view = (s: AbilityState, id: string) => abilityViews(s).find((v) => v.id === id)!;

describe('the action slots', () => {
  it('shows only what he has: the Ultra Blaster always, the tools once won', () => {
    expect(abilityViews(state({ tools: new Set() })).map((v) => v.id)).toEqual(['blaster']);
    expect(abilityViews(state()).map((v) => v.id)).toEqual(['blaster', 'blade', 'line', 'dash']);
  });

  it("the Edge Blade's rest: empty after a string, filling back up, with the seconds left, then ready", () => {
    const blade = createBlade();
    for (let i = 0; i < 61; i++) stepBlade(blade, DT, i % 30 === 0, false); // three cuts
    let v = view(state({ blade }), 'blade');
    expect(v.ready).toBe(false);
    expect(v.fill).toBeLessThan(0.1);
    expect(v.wait).toBeGreaterThan(BLADE.cooldown - 0.6);
    for (let t = 0; t < BLADE.cooldown / 2; t += DT) stepBlade(blade, DT, false, false);
    v = view(state({ blade }), 'blade');
    expect(v.fill).toBeGreaterThan(0.4);
    expect(v.fill).toBeLessThan(0.7);
    for (let t = 0; t < BLADE.cooldown; t += DT) stepBlade(blade, DT, false, false);
    v = view(state({ blade }), 'blade');
    expect(v.ready).toBe(true);
    expect(v.fill).toBe(1);
    expect(v.wait).toBeNull();
  });

  it("the Ultra Blaster's charge builds to full, and only on the Ultra Blaster", () => {
    expect(view(state({ charge: 0.1 }), 'blaster').charge).toBe(0); // a tap
    expect(view(state({ charge: CHARGE.half, chargeLevel: 1 }), 'blaster').charge).toBeCloseTo(CHARGE.half / CHARGE.full, 5);
    expect(view(state({ charge: CHARGE.full + 1, chargeLevel: 2 }), 'blaster')).toMatchObject({ charge: 1, level: 2 });
    expect(view(state({ charge: 1, chargeLevel: 1, equipped: 'spark' }), 'blaster').charge).toBe(0);
  });

  it('the Clip Dash: spent in the air until you land; the Ray Line: not while you ride it', () => {
    expect(view(state({ dashUsed: true, grounded: false }), 'dash').ready).toBe(false);
    expect(view(state({ dashUsed: true, grounded: true }), 'dash').ready).toBe(true);
    expect(view(state({ lining: true }), 'line').ready).toBe(false);
    expect(view(state({ lineWait: 0.1 }), 'line').fill).toBeLessThan(1);
  });
});
