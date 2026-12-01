import { describe, expect, it } from 'vitest';
import { type Box, v3 } from '../src/game/collision';
import { SHOT, aimFromMuzzle, createShot, stepShot } from '../src/game/shots';
import { TARGET, createTarget, hitTarget, stepTarget } from '../src/game/targets';

const DT = 1 / 120;
const wall: Box = { min: v3(-5, -5, -10), max: v3(5, 5, -9) };

function fly(shot: ReturnType<typeof createShot>, solids: Box[], targets: ReturnType<typeof createTarget>[]) {
  for (let i = 0; i < 1000; i++) {
    const hit = stepShot(shot, DT, solids, targets);
    if (hit) return hit;
  }
  return null;
}

describe('shots', () => {
  it('hit a wall at its face', () => {
    const hit = fly(createShot(v3(0, 0, 0), v3(0, 0, -1)), [wall], []);
    expect(hit?.kind).toBe('wall');
    expect(hit?.point.z).toBeCloseTo(-9);
  });

  it('hit a target before the wall behind it', () => {
    const t = createTarget(v3(0, 0, -5));
    const hit = fly(createShot(v3(0, 0, 0), v3(0, 0, -1)), [wall], [t]);
    expect(hit).toMatchObject({ kind: 'target', index: 0 });
  });

  it('fizzle out after their lifetime', () => {
    const hit = fly(createShot(v3(0, 0, 0), v3(0, 0, 1)), [], []);
    expect(hit?.kind).toBe('expired');
    expect(hit!.point.z).toBeCloseTo(SHOT.speed * SHOT.life, 0);
  });

  it('aim from the arm toward what the crosshair is on', () => {
    const t = createTarget(v3(0, 0, -6));
    const eye = v3(0, 0, 0);
    const muzzle = v3(0.3, -0.3, -0.4);
    const dir = aimFromMuzzle(eye, v3(0, 0, -1), muzzle, [wall], [t]);
    expect(dir.x).toBeLessThan(0); // angled back in toward the centre line
    expect(dir.y).toBeGreaterThan(0);
    const hit = fly(createShot(muzzle, dir), [wall], [t]);
    expect(hit?.kind).toBe('target');
  });
});

describe('targets', () => {
  it('take three hits, then come back after a while', () => {
    const t = createTarget(v3(0, 2, 0));
    expect(hitTarget(t, 1)).toBe('hit');
    expect(hitTarget(t, 1)).toBe('hit');
    expect(hitTarget(t, 1)).toBe('destroyed');
    expect(hitTarget(t, 1)).toBe('ignored');
    let back = false;
    for (let i = 0; i * DT < TARGET.respawnTime + 0.1 && !back; i++) back = stepTarget(t, DT, i * DT);
    expect(back).toBe(true);
    expect(t.hp).toBe(TARGET.hp);
  });
});
