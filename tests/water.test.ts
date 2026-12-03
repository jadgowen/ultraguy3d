import { describe, expect, it } from 'vitest';
import type { Block } from '../src/game/level';
import { waterSkin } from '../src/render/world';
import { MISSION3 } from '../src/levels/mission3';

/** The skin's area, by which way each face looks. */
function areas(geo: ReturnType<typeof waterSkin>): Record<string, number> {
  const p = geo.getAttribute('position'), n = geo.getAttribute('normal');
  const out: Record<string, number> = {};
  for (let i = 0; i < p.count; i += 3) {
    const ax = [p.getX(i + 1) - p.getX(i), p.getY(i + 1) - p.getY(i), p.getZ(i + 1) - p.getZ(i)];
    const bx = [p.getX(i + 2) - p.getX(i), p.getY(i + 2) - p.getY(i), p.getZ(i + 2) - p.getZ(i)];
    const c = [ax[1] * bx[2] - ax[2] * bx[1], ax[2] * bx[0] - ax[0] * bx[2], ax[0] * bx[1] - ax[1] * bx[0]];
    const key = `${n.getX(i)},${n.getY(i)},${n.getZ(i)}`;
    out[key] = (out[key] ?? 0) + Math.hypot(c[0], c[1], c[2]) / 2;
  }
  return out;
}

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => ({ min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } });

describe('the water', () => {
  it('is one skin: no face where two volumes meet, none on the rock under it', () => {
    const water = [box(0, -2, 0, 2, 0, 2), box(2, -4, 0, 4, 0, 2)];
    const floor: Block[] = [{ kind: 'floor', ...box(0, -6, 0, 4, -2, 2) }];
    const a = areas(waterSkin(water, floor));
    expect(a['0,1,0']).toBeCloseTo(8); // the surface, all of it
    expect(a['0,-1,0'] ?? 0).toBeCloseTo(0); // on the floor: nothing
    expect(a['1,0,0']).toBeCloseTo(8); // the deep one's far side (4 m deep, 2 wide)
    expect(a['-1,0,0']).toBeCloseTo(4); // the shallow one's near side; where they meet: nothing
  });

  it('keeps a face where the rock past it can go', () => {
    const water = [box(0, -2, 0, 2, 0, 2)];
    const gate: Block[] = [{ kind: 'wall', group: 'gate', ...box(2, -2, 0, 3, 0, 2) }];
    expect(areas(waterSkin(water, gate))['1,0,0']).toBeCloseTo(4);
  });

  it('has far less in it than the boxes did, on Mission 3', () => {
    const boxes = MISSION3.water.reduce((s, w) => {
      const x = w.max.x - w.min.x, y = w.max.y - w.min.y, z = w.max.z - w.min.z;
      return s + 2 * (x * y + y * z + x * z);
    }, 0);
    const skin = Object.values(areas(waterSkin(MISSION3.water, MISSION3.blocks))).reduce((s, v) => s + v, 0);
    expect(skin).toBeLessThan(boxes * 0.5);
  });
});
