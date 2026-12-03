// The Ultra Gun's look: the charge's motes spiral in to the muzzle, and shots' tails never reach back
// past where they were fired.
import { describe, expect, it } from 'vitest';
import { BLAST_LOOK, Motes, glance, trailShown } from '../src/render/blasts';

function seeded(seed = 1) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

describe('the charge', () => {
  it('motes stay round the muzzle, spiral in, and start again at the edge', () => {
    const m = new Motes(40, 0.5, seeded());
    const p = { x: 0, y: 0, z: 0 };
    const start = m.list.map((x) => x.r);
    m.step(1 / 60, 0.5);
    let closer = 0;
    m.list.forEach((x, i) => { if (x.r < start[i]) closer++; });
    expect(closer).toBeGreaterThan(30); // (the odd one arrived and started again)
    for (let i = 0; i < 600; i++) {
      m.step(1 / 60, i / 600);
      for (const x of m.list) {
        Motes.where(x, p);
        expect(Math.hypot(p.x, p.y, p.z)).toBeLessThanOrEqual(0.5 + 1e-9);
        expect(m.brightness(x)).toBeGreaterThanOrEqual(0);
        expect(m.brightness(x)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('more of them come, the fuller it gets', () => {
    const m = new Motes(40, 0.5, seeded());
    m.step(0.01, 0);
    const few = m.active;
    m.step(0.01, 1);
    expect(m.active).toBe(40);
    expect(few).toBeLessThan(20);
  });

  it('a mote just in from the edge is dim, one halfway in is bright', () => {
    const m = new Motes(1, 1, seeded());
    expect(m.brightness({ r: 0.99, a: 0, tilt: 0, pace: 1 })).toBeLessThan(0.1);
    expect(m.brightness({ r: 0.5, a: 0, tilt: 0, pace: 1 })).toBe(1);
  });
});

describe('the shots', () => {
  it("charged shots are bigger, with more tail, rings and sparks", () => {
    for (const k of ['halo', 'trail', 'rings', 'sparks'] as const) {
      expect(BLAST_LOOK[1][k]).toBeGreaterThan(BLAST_LOOK[0][k]);
      expect(BLAST_LOOK[2][k]).toBeGreaterThan(BLAST_LOOK[1][k]);
    }
  });

  it("a tail grows as the shot flies: none at the muzzle, all of it once it's well away", () => {
    for (const level of [0, 1, 2]) {
      expect(trailShown(level, 0)).toBe(0);
      expect(trailShown(level, 100)).toBe(BLAST_LOOK[level].trail);
      expect(trailShown(level, BLAST_LOOK[level].gap * 2.5)).toBe(2);
    }
  });
});

describe('shots that do nothing', () => {
  it('glance off back out from where they hit, not on into the boss', () => {
    const centre = { x: 0, y: 1, z: 0 };
    for (const [at, dir] of [
      [{ x: 0, y: 1, z: 1 }, { x: 0, y: 0, z: -1 }], // head on, from the front
      [{ x: 1, y: 1, z: 0 }, { x: -0.7, y: 0, z: -0.7 }], // at a slant, on the side
    ] as const) {
      const out = glance(dir, at, centre, () => 0.5);
      const n = { x: at.x - centre.x, y: at.y - centre.y, z: at.z - centre.z };
      expect(out.x * n.x + out.y * n.y + out.z * n.z).toBeGreaterThan(0); // away from the surface
      expect(Math.hypot(out.x, out.y, out.z)).toBeCloseTo(1, 5);
    }
  });
});
