import { describe, expect, it } from 'vitest';
import { type Box, v3 } from '../src/game/collision';
import { TEST_LEVEL } from '../src/game/level';
import { MAX_PITCH, type PlayerInput, TUNING, applyLook, createPlayer, stepPlayer, wishDir } from '../src/game/player';

const DT = 1 / 120;
const floor: Box = { min: v3(-50, -1, -50), max: v3(50, 0, 50) };
const idle: PlayerInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false };

function run(p: ReturnType<typeof createPlayer>, input: PlayerInput, seconds: number, solids: Box[] = [floor]) {
  for (let i = 0; i < Math.round(seconds / DT); i++) stepPlayer(p, input, DT, solids);
}

function settled(x = 0, z = 0) {
  const p = createPlayer(v3(x, 0.5, z));
  run(p, idle, 0.5);
  return p;
}

/** Holds jump for `hold` seconds after pressing it; returns the highest point reached. */
function jumpPeak(hold: number): number {
  const p = settled();
  let peak = 0;
  for (let i = 0; i < 120; i++) {
    stepPlayer(p, { ...idle, jumpPressed: i === 0, jumpHeld: i * DT < hold }, DT, [floor]);
    peak = Math.max(peak, p.pos.y);
  }
  return peak;
}

describe('wishDir', () => {
  it('walks toward -Z at yaw 0 and turns with yaw', () => {
    const f = wishDir(0, 0, 1);
    expect(f.x).toBeCloseTo(0);
    expect(f.z).toBeCloseTo(-1);
    const r = wishDir(Math.PI / 2, 0, 1); // turned left: forward is -X
    expect(r.x).toBeCloseTo(-1);
    expect(r.z).toBeCloseTo(0);
  });
  it('does not run faster diagonally', () => {
    const d = wishDir(0, 1, 1);
    expect(Math.hypot(d.x, d.z)).toBeCloseTo(1);
  });
});

describe('stepPlayer', () => {
  it('falls and comes to rest on the floor', () => {
    const p = settled();
    expect(p.grounded).toBe(true);
    expect(p.pos.y).toBeCloseTo(0, 3);
  });

  it('reaches run speed quickly and stops quickly', () => {
    const p = settled();
    run(p, { ...idle, moveZ: 1 }, 0.15);
    expect(Math.hypot(p.vel.x, p.vel.z)).toBeCloseTo(TUNING.runSpeed);
    run(p, idle, 0.15);
    expect(Math.hypot(p.vel.x, p.vel.z)).toBe(0);
  });

  it('jumps higher the longer jump is held', () => {
    const tap = jumpPeak(0.02);
    const full = jumpPeak(1);
    expect(full).toBeGreaterThan(1.5);
    expect(full).toBeLessThan(1.8);
    expect(tap).toBeLessThan(full * 0.6);
  });

  it('lets you jump just after walking off a ledge (coyote time)', () => {
    const ledge: Box = { min: v3(-5, -1, -5), max: v3(5, 0, 5) };
    const p = createPlayer(v3(4.6, 0, 0), -Math.PI / 2); // facing +X
    run(p, idle, 0.1, [ledge]);
    let stepsOff = -1;
    for (let i = 0; i < 60 && stepsOff < 0; i++) {
      stepPlayer(p, { ...idle, moveZ: 1 }, DT, [ledge]);
      if (!p.grounded) stepsOff = i;
    }
    expect(stepsOff).toBeGreaterThanOrEqual(0);
    run(p, { ...idle, moveZ: 1 }, 0.05, [ledge]);
    const ev = stepPlayer(p, { moveX: 0, moveZ: 1, jumpPressed: true, jumpHeld: true }, DT, [ledge]);
    expect(ev.jumped).toBe(true);
  });

  it('remembers a jump pressed just before landing, once the double jump is used (jump buffer)', () => {
    const p = createPlayer(v3(0, 0.3, 0));
    p.vel.y = -5;
    p.airJumps = 0; // a mid-air press is otherwise the double jump
    stepPlayer(p, { ...idle, jumpPressed: true, jumpHeld: true }, DT, [floor]);
    let jumped = false;
    for (let i = 0; i < 12 && !jumped; i++) jumped = stepPlayer(p, { ...idle, jumpHeld: true }, DT, [floor]).jumped;
    expect(jumped).toBe(true);
  });

  it('cannot jump in mid-air', () => {
    const p = createPlayer(v3(0, 10, 0));
    run(p, idle, 0.3);
    const ev = stepPlayer(p, { ...idle, jumpPressed: true, jumpHeld: true }, DT, [floor]);
    expect(ev.jumped).toBe(false);
  });
});

describe('applyLook', () => {
  it('clamps pitch so you cannot flip over', () => {
    const p = createPlayer(v3());
    applyLook(p, 0, -100000, 0.01);
    expect(p.pitch).toBe(MAX_PITCH);
  });
});

describe('TEST_LEVEL', () => {
  it('spawns the player standing on something', () => {
    const p = createPlayer(TEST_LEVEL.spawn);
    run(p, idle, 0.5, TEST_LEVEL.blocks);
    expect(p.grounded).toBe(true);
    expect(p.pos.y).toBeCloseTo(0, 2);
  });

  it('has no gap in the pit run wider than a running jump can clear', () => {
    // Full jump airtime at run speed, landing at the same height.
    const reach = TUNING.runSpeed * (2 * TUNING.jumpSpeed) / TUNING.gravity;
    const zs = TEST_LEVEL.blocks
      .filter((b) => b.kind !== 'wall' && b.max.z <= -12 && b.max.z > -45)
      .map((b) => [b.min.z, b.max.z] as const)
      .sort((a, b) => b[1] - a[1]);
    let edge = -12; // the arena's north edge
    for (const [lo, hi] of zs) {
      expect(edge - hi).toBeLessThan(reach * 0.7);
      edge = Math.min(edge, lo);
    }
  });
});
