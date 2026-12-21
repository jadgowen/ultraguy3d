import { describe, expect, it } from 'vitest';
import { hitAngle } from '../src/hud';

describe('where a hit came from', () => {
  // Facing -z (yaw 0): his right is +x
  const at = { x: 0, z: 0 };
  it('reads ahead, right, left and behind as the player sees them', () => {
    expect(hitAngle(0, at, { x: 0, z: -5 })).toBeCloseTo(0);
    expect(hitAngle(0, at, { x: 5, z: 0 })).toBeCloseTo(Math.PI / 2);
    expect(hitAngle(0, at, { x: -5, z: 0 })).toBeCloseTo(-Math.PI / 2);
    expect(Math.abs(hitAngle(0, at, { x: 0, z: 5 }))).toBeCloseTo(Math.PI);
  });
  it('turns with him: facing +x, a hit from +x is ahead and one from -z is on his left', () => {
    const yaw = -Math.PI / 2; // (facing +x)
    expect(hitAngle(yaw, at, { x: 5, z: 0 })).toBeCloseTo(0);
    expect(hitAngle(yaw, at, { x: 0, z: -5 })).toBeCloseTo(-Math.PI / 2);
  });
});
