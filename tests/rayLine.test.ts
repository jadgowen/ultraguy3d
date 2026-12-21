import { describe, expect, it } from 'vitest';
import { LINE_CORD, cordWidth } from '../src/render/ray';

describe('the Ray Line, fired', () => {
  it('shoots out thick and settles to a taut cord, thrumming a little while it pulls', () => {
    expect(cordWidth(0, false, 0)).toBeCloseTo(LINE_CORD.width + LINE_CORD.shot);
    expect(cordWidth(0, false, 0)).toBeGreaterThan(LINE_CORD.width * 2);
    expect(cordWidth(LINE_CORD.settle * 0.5, false, 0)).toBeGreaterThan(LINE_CORD.width);
    expect(cordWidth(0.3, false, 0)).toBe(LINE_CORD.width);
    for (let t = 0; t < 1; t += 0.013) {
      expect(Math.abs(cordWidth(0.3, true, t) - LINE_CORD.width)).toBeLessThanOrEqual(LINE_CORD.thrum + 1e-9);
    }
  });
});
