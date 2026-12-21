// Round 175: grinding, forgiving: a wide catch, still caught a little on the way up, drawn onto the rail (not
// snapped), and at full speed a rail's still easy to land on.
import { describe, expect, it } from 'vitest';
import { GRIND, type Rail, stepGrind, tryCatch } from '../src/game/grind';

const rail: Rail = { points: [{ x: 0, y: 2, z: 0 }, { x: 0, y: 2, z: -40 }] };
const DT = 1 / 120;

describe('grinding, forgiving', () => {
  it('a rail catches you over a metre off to the side', () => {
    expect(GRIND.reach).toBeGreaterThanOrEqual(1.2);
    expect(tryCatch([rail], { x: 1.2, y: 2.3, z: -10 }, { x: 0, y: -4, z: -10 }, 0, null, 0)).not.toBeNull();
    expect(tryCatch([rail], { x: 1.6, y: 2.3, z: -10 }, { x: 0, y: -4, z: -10 }, 0, null, 0)).toBeNull();
  });

  it('and from well above it, or a little under its top, or still rising off a jump', () => {
    expect(tryCatch([rail], { x: 0.3, y: 3.4, z: -10 }, { x: 0, y: -8, z: -10 }, 0, null, 0)).not.toBeNull();
    expect(tryCatch([rail], { x: 0.3, y: 1.4, z: -10 }, { x: 0, y: -8, z: -10 }, 0, null, 0)).not.toBeNull();
    expect(tryCatch([rail], { x: 0.3, y: 2.4, z: -10 }, { x: 0, y: 4, z: -10 }, 0, null, 0)).not.toBeNull();
  });

  it("caught off to the side, you're drawn onto it over a moment: no jump", () => {
    const g = tryCatch([rail], { x: 1.2, y: 2.9, z: -10 }, { x: 0, y: -4, z: -14 }, 0, null, 0)!;
    const first = stepGrind(g, DT, 25);
    expect(Math.abs(first.pos.x)).toBeGreaterThan(0.9); // (still most of the way out, a step in)
    let x = first.pos.x;
    for (let i = 0; i < 30; i++) {
      const s = stepGrind(g, DT, 25);
      expect(Math.abs(s.pos.x)).toBeLessThanOrEqual(Math.abs(x) + 1e-9); // (only ever closer)
      x = s.pos.x;
    }
    expect(Math.abs(x)).toBeLessThan(0.02); // (and on it within a quarter second)
  });

  it('at full speed, falling across it, a step at a time never skips its catch', () => {
    // 32 m/s along, falling at 12: every step's feet, checked; one of them catches
    let feet = { x: 0.9, y: 4, z: 0 };
    const vel = { x: 0, y: -12, z: -32 };
    let caught = false;
    for (let i = 0; i < 60 && !caught; i++) {
      feet = { x: feet.x, y: feet.y + vel.y * DT, z: feet.z + vel.z * DT };
      caught = !!tryCatch([rail], feet, vel, 0, null, 0);
    }
    expect(caught).toBe(true);
  });
});
