import { describe, expect, it } from 'vitest';
import { pickClip } from '../src/render/animator';

const still = { grounded: true, vy: 0, speed: 0, sliding: false, down: false };

describe('pickClip', () => {
  it('picks idle, run (sped to match), jump, fall, slide and death', () => {
    expect(pickClip(still).clip).toBe('idle');
    expect(pickClip({ ...still, speed: 7 })).toEqual({ clip: 'run', timeScale: 1 });
    expect(pickClip({ ...still, speed: 3.5 }).timeScale).toBeCloseTo(0.6);
    expect(pickClip({ ...still, grounded: false, vy: 4 }).clip).toBe('jump');
    expect(pickClip({ ...still, grounded: false, vy: -2 }).clip).toBe('fall');
    expect(pickClip({ ...still, sliding: true, speed: 12 }).clip).toBe('slide');
    expect(pickClip({ ...still, down: true, sliding: true }).clip).toBe('death');
  });
});
