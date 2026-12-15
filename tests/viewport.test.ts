// The Viewport Gun's rules (src/game/viewport.ts): where viewports go, and going through them.
import { describe, expect, it } from 'vitest';
import { type Box, v3 } from '../src/game/collision';
import type { Block } from '../src/game/level';
import { PLAYER_BODY } from '../src/game/player';
import { CUBE_BODY, VIEWPORT, aimViewport, createCube, createViewports, mapDir, stepCube, throughViewport } from '../src/game/viewport';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, screen = true): Block => ({
  kind: 'wall',
  min: { x: x0, y: y0, z: z0 },
  max: { x: x1, y: y1, z: z1 },
  screen,
});

describe('placing viewports', () => {
  const wall = box(-5, 0, -10.5, 5, 4, -10); // a screen wall to the north, facing +z
  const metal = box(-5, 0, 10, 5, 4, 10.5, false); // a plain wall to the south
  const floor = box(-10, -1, -10, 10, 0, 10); // a screen floor
  const solids: Box[] = [wall, metal, floor];

  it('goes on a screen panel, facing you, squared to it and nudged onto it', () => {
    const r = aimViewport(v3(0, 1.5, 0), v3(0, 0, -1), solids, null);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.port.n).toEqual({ x: 0, y: 0, z: 1 });
    expect(r.port.at.z).toBe(-10);
    expect(r.port.at.y).toBe(1); // (near the panel's foot: settled onto it)
    expect(r.port.up).toEqual({ x: 0, y: 1, z: 0 });
    // Aimed near the top: nudged down so it fits
    const hi = aimViewport(v3(0, 1.5, 0), { x: 0, y: 0.24, z: -1 }, solids, null);
    expect(hi.ok && hi.port.at.y).toBeCloseTo(4 - VIEWPORT.wall.hh);
  });

  it("won't go on plain walls, or over the other one", () => {
    expect(aimViewport(v3(0, 1.5, 0), v3(0, 0, 1), solids, null).ok).toBe(false);
    const a = aimViewport(v3(0, 1.5, 0), v3(0, 0, -1), solids, null);
    if (!a.ok) throw new Error('no');
    expect(aimViewport(v3(0.5, 1.5, 0), v3(0, 0, -1), solids, a.port).ok).toBe(false);
    expect(aimViewport(v3(2, 1.5, 0), v3(0, 0, -1), solids, a.port).ok).toBe(true);
  });

  it('on the floor, its up is the way you face', () => {
    const r = aimViewport(v3(0, 1.5, 0), { x: 0.3, y: -1, z: -0.8 }, solids, null);
    expect(r.ok && r.port.n).toEqual({ x: 0, y: 1, z: 0 });
    expect(r.ok && r.port.up).toEqual({ x: 0, y: 0, z: -1 });
  });
});

describe('going through', () => {
  const solids: Box[] = [box(-5, 0, -10.5, 5, 4, -10), box(-10, -1, -10, 10, 0, 10), box(9.5, 0, -5, 10, 4, 5)];
  const ports = () => {
    const v = createViewports();
    const a = aimViewport(v3(0, 1, 0), v3(0, 0, -1), solids, null); // north wall, facing +z
    const b = aimViewport(v3(0, 1, 0), v3(1, 0, 0), solids, null); // east wall, facing -x
    if (!a.ok || !b.ok) throw new Error('no');
    v.ports = [a.port, b.port];
    return v;
  };

  it('walk into one and out of the other, facing out of it, at the same speed', () => {
    const v = ports();
    const t = throughViewport(v, v3(0, 0, -9.6), PLAYER_BODY, v3(0, 0, -7), 1 / 60, false, 0);
    expect(t).not.toBeNull();
    if (!t) return;
    expect(t.pos.x).toBeLessThan(9.5 - 0.35);
    expect(t.pos.x).toBeGreaterThan(9.5 - 0.6);
    expect(t.vel.x).toBeCloseTo(-7);
    expect(Math.abs(t.vel.z)).toBeLessThan(1e-9);
    // Was facing -z (yaw 0), now -x: a quarter turn left
    expect(Math.sin(t.turn)).toBeCloseTo(1);
  });

  it('a direction through is a turn, not a mirror', () => {
    const v = ports();
    const [a, b] = v.ports as NonNullable<(typeof v.ports)[0]>[];
    const r = mapDir(a, b, a.right), u = mapDir(a, b, a.up), n = mapDir(a, b, a.n);
    // Still right-handed
    const c = { x: r.y * u.z - r.z * u.y, y: r.z * u.x - r.x * u.z, z: r.x * u.y - r.y * u.x };
    expect(c.x * n.x + c.y * n.y + c.z * n.z).toBeCloseTo(1);
  });

  it('falling fast into a floor viewport flings you out of a wall one; standing on one drops you in', () => {
    const v = createViewports();
    const f = aimViewport(v3(0, 1.5, 0), v3(0, -1, 0.01), solids, null);
    const w = aimViewport(v3(0, 1, 0), v3(0, 0, -1), solids, null);
    if (!f.ok || !w.ok) throw new Error('no');
    v.ports = [f.port, w.port];
    const t = throughViewport(v, v3(0, 0.2, 0), PLAYER_BODY, v3(0, -15, 0), 1 / 60, false);
    expect(t?.vel.z).toBeCloseTo(15);
    expect(t?.from).toBe(0);
    const s = throughViewport(v, v3(0, 0, 0), PLAYER_BODY, v3(0, 0, 0), 1 / 60, true);
    expect(s).not.toBeNull();
    expect(s!.vel.z).toBeGreaterThanOrEqual(VIEWPORT.minOut - 1e-9);
  });

  it("not with only one up, and not when you're beside it", () => {
    const v = ports();
    v.ports[1] = null;
    expect(throughViewport(v, v3(0, 0, -9.6), PLAYER_BODY, v3(0, 0, -7), 1 / 60, false)).toBeNull();
    const w = ports();
    expect(throughViewport(w, v3(3, 0, -9.6), PLAYER_BODY, v3(0, 0, -7), 1 / 60, false)).toBeNull();
  });

  it('a cube falls through too', () => {
    const v = createViewports();
    const f = aimViewport(v3(0, 1.5, 0), v3(0, -1, 0.01), solids, null);
    const w = aimViewport(v3(0, 1, 0), v3(0, 0, -1), solids, null);
    if (!f.ok || !w.ok) throw new Error('no');
    v.ports = [f.port, w.port];
    const c = createCube(v3(0, 3, 0));
    let went = false;
    for (let i = 0; i < 120 && !went; i++) went = !!stepCube(c, 1 / 60, solids, v, null);
    expect(went).toBe(true);
    expect(c.pos.z).toBeGreaterThan(-10 + CUBE_BODY.hi.z);
    expect(c.vel.z).toBeGreaterThan(VIEWPORT.minOut);
  });
});
