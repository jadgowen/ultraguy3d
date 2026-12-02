import { describe, expect, it } from 'vitest';
import { BTN, PAD_TURN, type PadLike, PadReader, STICK_DEAD, deadzone, lookCurve } from '../src/gamepad';

/** A made-up standard pad: axes [lx, ly, rx, ry], and which buttons are down (triggers by value). */
function pad(axes: number[] = [0, 0, 0, 0], down: number[] = [], triggers: { lt?: number; rt?: number } = {}): PadLike {
  const buttons = Array.from({ length: 17 }, (_, i) => {
    const value = i === BTN.LT ? (triggers.lt ?? 0) : i === BTN.RT ? (triggers.rt ?? 0) : down.includes(i) ? 1 : 0;
    return { pressed: down.includes(i), value };
  });
  return { connected: true, mapping: 'standard', axes, buttons };
}

describe('sticks', () => {
  it('ignore drift inside the dead zone, then ramp from its edge to full', () => {
    expect(deadzone(0.1, 0.05)).toEqual({ x: 0, y: 0 });
    const just = deadzone(STICK_DEAD + 0.01, 0);
    expect(just.x).toBeGreaterThan(0);
    expect(just.x).toBeLessThan(0.05);
    expect(deadzone(1, 0).x).toBeCloseTo(1);
    const diag = deadzone(1, 1); // past full tilt diagonally: capped at 1
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1);
  });

  it('look gently near the middle and fast at the edge', () => {
    expect(lookCurve(0.5)).toBeCloseTo(0.25);
    expect(lookCurve(-1)).toBe(-1);
  });
});

describe('PadReader', () => {
  it('moves with the left stick (up is forward) and turns with the right', () => {
    const r = new PadReader();
    const f = r.read(pad([0, -1, 1, 0]), 0.5);
    expect(f.moveZ).toBeCloseTo(1);
    expect(f.moveX).toBeCloseTo(0);
    expect(f.lookX).toBeCloseTo(PAD_TURN * 0.5); // full tilt for half a second
  });

  it('reports a press once, and holds while held', () => {
    const r = new PadReader();
    expect(r.read(pad(undefined, [BTN.A]), 1 / 60).pressed.has('A')).toBe(true);
    const held = r.read(pad(undefined, [BTN.A]), 1 / 60);
    expect(held.pressed.has('A')).toBe(false);
    expect(held.jumpHeld).toBe(true);
    r.read(pad(), 1 / 60);
    expect(r.read(pad(undefined, [BTN.A]), 1 / 60).pressed.has('A')).toBe(true);
  });

  it('fires with the right trigger past its threshold (or X), and charges while it is held', () => {
    const r = new PadReader();
    expect(r.read(pad(undefined, [], { rt: 0.2 }), 1 / 60).fireHeld).toBe(false);
    const f = r.read(pad(undefined, [], { rt: 0.8 }), 1 / 60);
    expect(f.pressed.has('fire')).toBe(true);
    expect(f.fireHeld).toBe(true);
    expect(new PadReader().read(pad(undefined, [BTN.X]), 1 / 60).pressed.has('fire')).toBe(true);
  });

  it('slides with B or a left-stick click, and holds the wheel open with the left trigger', () => {
    expect(new PadReader().read(pad(undefined, [BTN.B]), 1 / 60).pressed.has('slide')).toBe(true);
    expect(new PadReader().read(pad(undefined, [BTN.L3]), 1 / 60).pressed.has('slide')).toBe(true);
    expect(new PadReader().read(pad(undefined, [], { lt: 1 }), 1 / 60).wheelHeld).toBe(true);
  });

  it('moves through menus with the D-pad, or the stick once per push', () => {
    const r = new PadReader();
    expect(r.read(pad(undefined, [BTN.DOWN]), 1 / 60).pressed.has('menuDown')).toBe(true);
    r.read(pad(), 1 / 60);
    expect(r.read(pad([0, 0.9, 0, 0]), 1 / 60).pressed.has('menuDown')).toBe(true);
    expect(r.read(pad([0, 0.9, 0, 0]), 1 / 60).pressed.has('menuDown')).toBe(false); // still held: once
    r.read(pad([0, 0, 0, 0]), 1 / 60);
    expect(r.read(pad([0, -0.9, 0, 0]), 1 / 60).pressed.has('menuUp')).toBe(true);
  });

  it('follows whichever pad was used last', () => {
    const r = new PadReader();
    const a = pad();
    const b = pad(undefined, [BTN.START]);
    expect(r.pick([a, b])).toBe(b);
    const idleB = pad(); // the second pad, now idle: still the one in use
    expect(r.pick([a, idleB])).toBe(idleB);
    expect(r.pick([null, null])).toBeNull();
  });

  it('with no pad, reports nothing', () => {
    const f = new PadReader().read(null, 1 / 60);
    expect(f.pressed.size).toBe(0);
    expect(f.moveX).toBe(0);
  });
});
