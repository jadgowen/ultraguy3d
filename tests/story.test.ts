// The story's rules: CULL's culling (watched ground, deleted streets), triggers, notes, the use
// button, tools, and the Prologue and workshop maps built from them.
import { describe, expect, it } from 'vitest';
import { type Box, v3 } from '../src/game/collision';
import { LINGER, createWatch, seesBox, stepWatch } from '../src/game/culling';
import { type SimInput, Sim } from '../src/game/sim';
import { PROLOGUE } from '../src/levels/prologue';
import { WORKSHOP } from '../src/levels/workshop';
import { HINTS, NOTES, PROLOGUE as LINES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
/** The middle of a map cell (cell size 2), standing on the street. */
const at = (row: number, col: number) => ({ x: (col + 0.5) * 2, y: 0, z: (row + 0.5) * 2 });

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

function place(sim: Sim, row: number, col: number, yaw: number) {
  const p = at(row, col);
  sim.player.pos = v3(p.x, 0.01, p.z);
  sim.player.vel = v3();
  sim.player.yaw = yaw;
  sim.player.pitch = 0;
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

describe('the Prologue', () => {
  it('has its story beats, a note, the store and Rivet\'s garage (no Black Jared yet)', () => {
    const ids = PROLOGUE.triggers!.map((t) => t.id).sort();
    expect(ids).toEqual(['arrive', 'bridge', 'cull', 'jump', 'shoot', 'slide', 'workshop']);
    for (const id of ids) expect(LINES[id] || HINTS[id] || id === 'arrive').toBeTruthy();
    expect(PROLOGUE.notes!.map((n) => n.id)).toEqual(['fronts']);
    expect(NOTES.fronts).toBeDefined();
    expect(PROLOGUE.props!.map((p) => p.id).filter((id) => id === 'garage' || id === 'quikmart' || id === 'truck').sort()).toEqual(['garage', 'quikmart']);
    // ...and a furnished street: lamps, a car to climb, crates, the crosswalk
    const furniture = new Set(PROLOGUE.props!.map((p) => p.id));
    for (const id of ['lamppost', 'hydrant', 'bin', 'car', 'crate', 'dash', 'zebra', 'signal']) expect(furniture.has(id)).toBe(true);
    expect(PROLOGUE.blocks.some((b) => b.watched)).toBe(true);
    expect(PROLOGUE.blocks.filter((b) => b.group === 'street').length).toBeGreaterThan(5);
  });

  it('starts with no double jump (no Spring Boots yet)', () => {
    const sim = story();
    run(sim, 0.5);
    expect(sim.player.maxAirJumps).toBe(0);
    const proto = new Sim(PROLOGUE, () => 0.5, []);
    proto.step(idle, DT);
    expect(proto.player.maxAirJumps).toBe(1);
  });

  it('fires each trigger once, when he walks into it', () => {
    const sim = story();
    place(sim, 35, 5, 0); // just south of the jump line
    const ev = run(sim, 1, { moveZ: 1 });
    expect(ev.filter((e) => e.type === 'trigger').map((e) => e.type === 'trigger' && e.id)).toEqual(['jump']);
    expect(run(sim, 0.5).some((e) => e.type === 'trigger')).toBe(false);
  });

  it('culls the street the moment he looks away from it, and what stood on it goes too', () => {
    const sim = story();
    place(sim, 17, 5, Math.PI); // past the cull line, looking back down the street
    sim.cullWhenUnseen('street');
    run(sim, 0.2);
    expect(sim.culled.has('street')).toBe(false);
    sim.player.yaw = 0; // turn away
    const ev = run(sim, 0.1);
    expect(ev.some((e) => e.type === 'culled' && e.group === 'street')).toBe(true);
    expect(sim.enemies.every((e) => !e.alive)).toBe(true);
    expect(sim.solids.some((b) => (b as { group?: string }).group === 'street')).toBe(false);
  });

  it('crosses the bridge looking ahead; looking away drops him', () => {
    const across = story();
    place(across, 12, 5, 0);
    run(across, 0.1);
    const ev = run(across, 3, { moveZ: 1 });
    expect(ev.some((e) => e.type === 'trigger' && e.id === 'workshop')).toBe(true);
    expect(ev.some((e) => e.type === 'pit' || e.type === 'died')).toBe(false);

    const up = story();
    place(up, 9, 5, 0);
    up.player.pitch = 1.2; // looking at the sky
    expect(run(up, 3).some((e) => e.type === 'pit' || e.type === 'died')).toBe(true);

    // Walking backward, looking back where he came from: the bridge ahead isn't there
    const back = story();
    place(back, 11, 5, Math.PI);
    const ev2 = run(back, 3, { moveZ: -1 });
    expect(ev2.some((e) => e.type === 'pit' || e.type === 'died')).toBe(true);
  });

  it('picks up the note once', () => {
    const sim = story();
    const n = PROLOGUE.notes![0];
    sim.player.pos = v3(n.pos.x, 0.01, n.pos.z);
    const ev = run(sim, 0.3);
    expect(ev.filter((e) => e.type === 'note').length).toBe(1);
    expect(sim.notesTaken.has('fronts')).toBe(true);
  });

  it('ends through the garage door', () => {
    const sim = story();
    place(sim, 4, 5, 0);
    expect(run(sim, 2, { moveZ: 1 }).some((e) => e.type === 'trigger' && e.id === 'arrive')).toBe(true);
  });

  it("Rivet's: a bay in the end of the street, open under its lintel, with building either side", () => {
    const g = PROLOGUE.props!.find((p) => p.id === 'garage')!;
    const solid = (x: number, y: number, z: number) =>
      PROLOGUE.blocks.some((b) => x > b.min.x && x < b.max.x && y > b.min.y && y < b.max.y && z > b.min.z && z < b.max.z);
    expect(solid(g.pos.x, 1.5, g.pos.z)).toBe(false); // the doorway
    expect(solid(g.pos.x, 6, g.pos.z)).toBe(true); // the lintel over it
    expect(solid(g.pos.x - 4, 1.5, g.pos.z)).toBe(true); // building either side
    expect(solid(g.pos.x + 4, 1.5, g.pos.z)).toBe(true);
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
