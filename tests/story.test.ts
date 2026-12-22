// The story's rules: CULL's culling (watched ground, deleted streets), triggers, notes, the use
// button, tools, and the workshop. (The Prologue: tests/prologue.test.ts.)
import { describe, expect, it } from 'vitest';
import { type Box, v3 } from '../src/game/collision';
import { LINGER, createWatch, seesBox, stepWatch } from '../src/game/culling';
import { type SimInput, Sim } from '../src/game/sim';
import { PROLOGUE } from '../src/levels/prologue';
import { WORKSHOP } from '../src/levels/workshop';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
function story(level = PROLOGUE) {
  return new Sim(level, () => 0.5, [], { tools: [] });
}

function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...idle, ...input }, DT);
    events.push(...sim.drain());
  }
  return events;
}

describe('seeing things', () => {
  const box: Box = { min: v3(-1, 0, -11), max: v3(1, 1, -9) };
  it('sees a box ahead, not one behind', () => {
    expect(seesBox(v3(0, 1.5, 0), v3(0, 0, -1), box)).toBe(true);
    expect(seesBox(v3(0, 1.5, 0), v3(0, 0, 1), box)).toBe(false);
  });
  it('sees a box at the edge of the view only if a corner is inside the cone', () => {
    const side = { x: Math.sin(1.2), y: 0, z: -Math.cos(1.2) };
    expect(seesBox(v3(0, 1.5, 0), side, box)).toBe(false);
  });
  it('counts the ground just ahead of your feet, looking ahead, but not looking at the sky', () => {
    const ground: Box = { min: v3(-1, -0.5, -1), max: v3(1, 0, 0) };
    expect(seesBox(v3(0, 1.6, 0), v3(0, 0, -1), ground)).toBe(true);
    expect(seesBox(v3(0, 1.6, 0), v3(0, 0.93, -0.37), ground)).toBe(false);
  });
});

describe('watched ground', () => {
  it('lingers a moment after you look away, then goes', () => {
    const w = createWatch();
    stepWatch(w, false, LINGER / 2, false);
    expect(w.solid).toBe(true);
    stepWatch(w, false, LINGER, false);
    expect(w.solid).toBe(false);
  });
  it('comes back when you look, but not inside you', () => {
    const w = createWatch();
    stepWatch(w, false, 1, false);
    stepWatch(w, true, DT, true);
    expect(w.solid).toBe(false);
    stepWatch(w, true, DT, false);
    expect(w.solid).toBe(true);
  });
});

describe('the start', () => {
  it('has no double jump (no Vertex Boots yet)', () => {
    const sim = story();
    run(sim, 0.5);
    expect(sim.player.maxAirJumps).toBe(0);
    const proto = new Sim(PROLOGUE, () => 0.5, []);
    proto.step(idle, DT);
    expect(proto.player.maxAirJumps).toBe(1);
  });
});

describe('the workshop', () => {
  it('has Rivet, Pip and things to use', () => {
    expect(WORKSHOP.npcs!.map((n) => n.id).sort()).toEqual(['pip', 'rivet']);
    expect(WORKSHOP.interacts!.map((n) => n.id).sort()).toEqual(['notes', 'table', 'wall']);
  });

  it('the use button talks to whoever he faces, in reach', () => {
    const sim = story(WORKSHOP);
    const rivet = WORKSHOP.npcs!.find((n) => n.id === 'rivet')!;
    sim.player.pos = v3(rivet.pos.x, 0.01, rivet.pos.z + 3);
    sim.player.yaw = 0; // facing north, at him
    run(sim, 0.1);
    expect(sim.useTarget).toBe('rivet');
    sim.step({ ...idle, usePressed: true }, DT);
    expect(sim.drain().some((e) => e.type === 'interact' && e.id === 'rivet')).toBe(true);
    sim.player.yaw = Math.PI; // turned away
    run(sim, 0.1);
    expect(sim.useTarget).not.toBe('rivet');
  });
});
