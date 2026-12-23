// PHOTO MODE's camera (src/game/photo.ts).
import { describe, expect, it } from 'vitest';
import { FLY, type FlyInput, flown, startFly } from '../src/game/photo';

const still: FlyInput = { x: 0, y: 0, z: 0, turn: 0, tilt: 0, zoom: 0, tip: 0, quick: false };
const go = (i: Partial<FlyInput>, secs: number, f = startFly({ x: 0, y: 2, z: 0 }, 0, 0, 70), solids: Parameters<typeof flown>[3] = []) => { for (let t = 0; t < secs; t += 1 / 60) flown(f, { ...still, ...i }, 1 / 60, solids); return f; };

describe('PHOTO MODE', () => {
  it('goes the way it is looking, and no quicker slantwise', () => {
    expect(go({ z: 1 }, 1).pos.z).toBeCloseTo(-FLY.speed, 0);
    expect(go({ x: 1 }, 1).pos.x).toBeCloseTo(FLY.speed, 0);
    expect(go({ z: 1 }, 1, startFly({ x: 0, y: 2, z: 0 }, Math.PI / 2, 0, 70)).pos.x).toBeCloseTo(-FLY.speed, 0);
    expect(go({ z: 1 }, 1, startFly({ x: 0, y: 2, z: 0 }, 0, 1, 70)).pos.y).toBeGreaterThan(5);
    const f = go({ x: 1, z: 1 }, 1);
    expect(Math.hypot(f.pos.x, f.pos.z)).toBeCloseTo(FLY.speed, 0);
  });
  it('not through a wall, but along it; and out of one it started in', () => {
    const wall = [{ min: { x: -50, y: -5, z: -4 }, max: { x: 50, y: 9, z: -3 } }];
    const f = go({ x: 1, z: 1 }, 3, undefined, wall);
    expect(f.pos.z).toBeGreaterThan(-3);
    expect(f.pos.x).toBeGreaterThan(8);
    expect(go({ z: -1 }, 1, startFly({ x: 0, y: 2, z: -3.5 }, 0, 0, 70), wall).pos.z).toBeGreaterThan(0);
  });
  it('only so far, only so wide, only so tipped', () => {
    const f = go({ x: 1, y: 1, z: 1, quick: true, zoom: 1, tip: 1, tilt: 0.1 }, 12);
    expect(Math.hypot(f.pos.x, f.pos.y - 2, f.pos.z)).toBeLessThanOrEqual(FLY.reach + 1e-6);
    expect([f.fov, f.roll, f.pitch]).toEqual([FLY.wide, FLY.tip, 1.5]);
    expect(go({ zoom: -1 }, 3).fov).toBe(FLY.long);
  });
});
