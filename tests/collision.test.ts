import { describe, expect, it } from 'vitest';
import { type Box, moveAndCollide, rayVsBox, segmentVsSphere, v3 } from '../src/game/collision';
import { PLAYER_BODY } from '../src/game/player';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({ min: v3(x0, y0, z0), max: v3(x1, y1, z1) });
const floor = box(-10, -1, -10, 10, 0, 10);
const wall = box(2, 0, -10, 3, 5, 10); // a wall facing -X at x = 2

describe('moveAndCollide', () => {
  it('lands on the floor instead of sinking into it', () => {
    const pos = v3(0, 0.5, 0);
    const r = moveAndCollide(pos, PLAYER_BODY, v3(0, -2, 0), [floor]);
    expect(r.hitY).toBe(true);
    expect(pos.y).toBeCloseTo(0, 3);
  });

  it('stops at a wall', () => {
    const pos = v3(0, 0.01, 0);
    const r = moveAndCollide(pos, PLAYER_BODY, v3(5, 0, 0), [floor, wall]);
    expect(r.hitX).toBe(true);
    expect(pos.x).toBeCloseTo(2 - 0.35, 3);
  });

  it('slides along a wall when moving diagonally into it', () => {
    const pos = v3(1.6, 0.01, 0);
    const r = moveAndCollide(pos, PLAYER_BODY, v3(1, 0, -1), [floor, wall]);
    expect(r.hitX).toBe(true);
    expect(r.hitZ).toBe(false);
    expect(pos.z).toBeCloseTo(-1, 5);
  });

  it('does not tunnel through a thin wall on a big move', () => {
    const thin = box(2, 0, -10, 2.1, 5, 10);
    const pos = v3(0, 0.01, 0);
    moveAndCollide(pos, PLAYER_BODY, v3(20, 0, 0), [thin]);
    expect(pos.x).toBeLessThan(2);
  });

  it('walks over the floor without catching on it', () => {
    const pos = v3(0, 0.0001, 0);
    const r = moveAndCollide(pos, PLAYER_BODY, v3(3, 0, 0), [floor]);
    expect(r.hitX).toBe(false);
    expect(pos.x).toBeCloseTo(3);
  });

  it('bumps its head on a ceiling', () => {
    const ceiling = box(-10, 2, -10, 10, 3, 10);
    const pos = v3(0, 0, 0);
    const r = moveAndCollide(pos, PLAYER_BODY, v3(0, 1, 0), [ceiling]);
    expect(r.hitY).toBe(true);
    expect(pos.y + PLAYER_BODY.hi.y).toBeLessThanOrEqual(2);
  });
});

describe('rayVsBox', () => {
  it('finds the entry distance', () => {
    expect(rayVsBox(v3(0, 1, 0), v3(1, 0, 0), wall, 100)).toBeCloseTo(2);
  });
  it('misses when pointed away or out of range', () => {
    expect(rayVsBox(v3(0, 1, 0), v3(-1, 0, 0), wall, 100)).toBeNull();
    expect(rayVsBox(v3(0, 1, 0), v3(1, 0, 0), wall, 1)).toBeNull();
  });
});

describe('segmentVsSphere', () => {
  it('hits a sphere in the way', () => {
    const t = segmentVsSphere(v3(0, 0, 0), v3(10, 0, 0), v3(5, 0, 0), 1);
    expect(t).toBeCloseTo(0.4);
  });
  it('misses one off to the side', () => {
    expect(segmentVsSphere(v3(0, 0, 0), v3(10, 0, 0), v3(5, 3, 0), 1)).toBeNull();
  });
});
