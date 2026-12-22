// The title screen's scene (src/render/title.ts): what happens when.
import { describe, expect, it } from 'vitest';
import { goneAt, TITLE, TITLE_CITY, titleAt } from '../src/render/title';

/** How gone the city is, all over it. */
function city(t: number): number[] {
  const s = titleAt(t), out: number[] = [];
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
    out.push(goneAt(s, TITLE_CITY.x[0] + ((TITLE_CITY.x[1] - TITLE_CITY.x[0]) * i) / 8, TITLE_CITY.z[0] + ((TITLE_CITY.z[1] - TITLE_CITY.z[0]) * j) / 8));
  }
  return out;
}

describe('the title screen', () => {
  it('starts as bare lines, and has the whole city drawn in before the first look', () => {
    expect(Math.min(...city(0))).toBe(1);
    expect(Math.max(...city(TITLE.first - 0.5))).toBe(0);
    expect(titleAt(TITLE.first - 0.01).shut).toBe(0);
  });

  it('has the eye take the whole city, and the shot bring all of it back before the next look', () => {
    for (const n of [0, 1, 5]) {
      const t = TITLE.first + n * TITLE.every;
      expect(Math.max(...city(t))).toBe(0);
      expect(Math.min(...city(t + TITLE.hit - 0.01))).toBe(1);
      expect(titleAt(t + TITLE.hit - 0.01).shut).toBe(1);
      expect(Math.max(...city(t + TITLE.every - 0.1))).toBe(0);
      expect(titleAt(t + TITLE.hit + TITLE.open).shut).toBe(0);
    }
  });

  it('has him charge, then shoot, then hit, in that order', () => {
    const at = (u: number) => titleAt(TITLE.first + u);
    expect(at(TITLE.charge - 0.1).charge).toBe(0);
    expect(at(TITLE.fire - 0.05).charge).toBeGreaterThan(0.95);
    expect(at((TITLE.fire + TITLE.hit) / 2).shot).toBeCloseTo(0.5);
    expect(at(TITLE.hit + 1).since).toBeCloseTo(1);
  });
});
