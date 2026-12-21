// Grinding: catching a rail, riding it, jumping off, flying off its end, the boost; loops with no end, and pieces
// erased. The night line itself: tests/nightline.test.ts. SPLINE: tests/spline.test.ts.
import { describe, expect, it } from 'vitest';
import { GRIND, railAt, railLength, stepGrind, tryCatch } from '../src/game/grind';
import { type SimInput, Sim } from '../src/game/sim';
import type { Rail } from '../src/game/grind';
import { NIGHTLINE_LEVEL as RAILYARD_LEVEL, RAILS } from '../src/levels/nightline';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function yard() {
  const sim = new Sim(RAILYARD_LEVEL, () => 0.5, [], { tools: ['springBoots'] as never });
  for (const e of sim.enemies) e.alive = false;
  return sim;
}
function run(sim: Sim, seconds: number, input: Partial<SimInput> | ((i: number) => Partial<SimInput>) = {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...idle, ...(typeof input === 'function' ? input(i) : input) }, DT);
    events.push(...sim.drain());
  }
  return events;
}
/** Dropped onto a rail just above it, going `speed` along it. */
function dropOn(sim: Sim, rail: Rail, s: number, speed = 9) {
  const { pos, tan } = railAt(rail, s);
  sim.player.pos = { x: pos.x, y: pos.y + 0.5, z: pos.z };
  sim.player.vel = { x: tan.x * speed, y: -1, z: tan.z * speed };
  sim.player.grounded = false;
  sim.player.yaw = Math.atan2(-tan.x, -tan.z);
}

describe('grinding', () => {
  it('catches a rail you come down on, whichever way you were going, at least at grinding speed', () => {
    const r = { points: [{ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: -20 }] };
    const g = tryCatch([r], { x: 0.3, y: 1.4, z: -5 }, { x: 0, y: -2, z: 3 }, 0, null, 0)!;
    expect(g).not.toBeNull();
    expect(g.dir).toBe(-1); // (going +z: back along it)
    expect(g.speed).toBeGreaterThanOrEqual(GRIND.catch);
    expect(tryCatch([r], { x: 2, y: 1.4, z: -5 }, { x: 0, y: -2, z: 0 }, 0, null, 0)).toBeNull(); // too far off
    expect(tryCatch([r], { x: 0, y: 3, z: -5 }, { x: 0, y: -2, z: 0 }, 0, null, 0)).toBeNull(); // too high over it
    expect(tryCatch([r], { x: 0, y: 1.4, z: -5 }, { x: 0, y: 6, z: 0 }, 0, null, 0)).toBeNull(); // going up past it
  });

  it('downhill speeds you up; off its end you fly', () => {
    const r = { points: [{ x: 0, y: 5, z: 0 }, { x: 0, y: 0, z: -20 }] };
    const g = { rail: r, s: 0, dir: 1 as const, speed: 8, time: 0 };
    let out = stepGrind(g, DT, 30);
    for (let i = 0; i < 600 && !out.end; i++) out = stepGrind(g, DT, 30);
    expect(out.end).toBe(true);
    expect(g.speed).toBeGreaterThan(12);
    expect(g.s).toBeCloseTo(railLength(r));
  });

  it('jump to come off a rail, keeping the speed', () => {
    const sim = yard();
    run(sim, 0.2);
    dropOn(sim, RAILS[0], 2);
    run(sim, 0.3);
    expect(sim.grind).not.toBeNull();
    const ev = run(sim, 0.05, { jumpPressed: true, jumpHeld: true });
    expect(ev.some((e) => e.type === 'grindEnd' && e.jumped)).toBe(true);
    expect(sim.player.vel.y).toBeGreaterThan(5);
    expect(Math.hypot(sim.player.vel.x, sim.player.vel.z)).toBeGreaterThan(RAILYARD_LEVEL.grindRun!.min - 1);
  });

  it('the slide button on a rail kneels you low for a boost: faster than you can go otherwise', () => {
    const sim = yard();
    run(sim, 0.2);
    dropOn(sim, RAILS[1], 30, 10);
    run(sim, 0.1);
    const ev = run(sim, 0.05, { slidePressed: true });
    expect(ev.some((e) => e.type === 'grindBoost')).toBe(true);
    expect(sim.grind!.boost).toBeGreaterThan(0);
    run(sim, 0.7);
    expect(sim.grind!.speed).toBeGreaterThan(GRIND.max);
    // Not again straight away
    expect(run(sim, 0.05, { slidePressed: true }).some((e) => e.type === 'grindBoost')).toBe(false);
  });

  it('a closed rail has no end: round and round it you go', () => {
    const points = Array.from({ length: 33 }, (_, i) => ({ x: Math.cos((i / 32) * Math.PI * 2) * 10, y: 0, z: Math.sin((i / 32) * Math.PI * 2) * 10 }));
    const r = { points, closed: true };
    const g = { rail: r, s: railLength(r) - 1, dir: 1 as const, speed: 15, time: 0 };
    for (let i = 0; i < 2000; i++) expect(stepGrind(g, DT, 30).end).toBe(false);
    expect(railAt(r, railLength(r) + 5).pos.x).toBeCloseTo(railAt(r, 5).pos.x);
  });

  it('an erased piece: you fly off at it, and cannot land on it', () => {
    const r: Rail = { points: [{ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: -40 }], gaps: [[10, 20]] };
    expect(tryCatch([r], { x: 0, y: 1.4, z: -15 }, { x: 0, y: -2, z: -9 }, 0, null, 0)).toBeNull();
    const g = tryCatch([r], { x: 0, y: 1.4, z: -5 }, { x: 0, y: -2, z: -9 }, 0, null, 0)!;
    let out = stepGrind(g, DT, 30);
    for (let i = 0; i < 600 && !out.end; i++) out = stepGrind(g, DT, 30);
    expect(g.s).toBeGreaterThanOrEqual(10);
    expect(g.s).toBeLessThan(10.5);
  });
});
