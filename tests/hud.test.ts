// The HUD's gauges: what was just lost hangs on a moment then drains (as in Dark Souls), and the
// arcs' slices are where they should be.
import { describe, expect, it } from 'vitest';
import { Ghost, ringSlice } from '../src/hud';

const DT = 1 / 60;

describe('what was just lost', () => {
  it('hangs on after a hit, then drains down to the value', () => {
    const g = new Ghost(28, 0.6, 0.5);
    g.update(28, 28, DT);
    g.hit();
    expect(g.update(20, 28, DT)).toBe(28);
    for (let t = 0; t < 0.5; t += DT) g.update(20, 28, DT);
    expect(g.ghost).toBe(28); // still holding
    for (let t = 0; t < 1.5; t += DT) g.update(20, 28, DT);
    expect(g.ghost).toBe(20); // drained, and no further
  });

  it('follows the value straight up when it rises (a refill, the intro filling)', () => {
    const g = new Ghost(5);
    expect(g.update(12, 28, DT)).toBe(12);
  });

  it('another hit while it hangs on starts the wait over', () => {
    const g = new Ghost(28, 0.6, 0.5);
    g.update(20, 28, DT);
    for (let t = 0; t < 0.5; t += DT) g.update(20, 28, DT);
    g.hit();
    for (let t = 0; t < 0.5; t += DT) g.update(15, 28, DT);
    expect(g.ghost).toBe(28);
  });
});

describe('the arcs', () => {
  it('a slice starts and ends on its radii, at its angles (the screen y flipped)', () => {
    const d = ringSlice(150, 150, 90, 100, 180, 90);
    const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
    // Starts on the outer radius, straight left
    expect(nums[0]).toBeCloseTo(50, 1);
    expect(nums[1]).toBeCloseTo(150, 1);
    // ...and goes round to straight up (screen y smaller)
    expect(nums[7]).toBeCloseTo(150, 1);
    expect(nums[8]).toBeCloseTo(50, 1);
  });
});
