// The end of Act 1: the workshop cut out of the world, the Hauler's ramp only there once it's knelt down,
// walking aboard; and the Hauler as the new home base.
import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { type SimInput, Sim } from '../src/game/sim';
import { HAULER } from '../src/levels/hauler';
import { HOMECOMING, RAMP_GROUP, WORKSHOP_GROUP } from '../src/levels/homecoming';
import { CHAPTERS } from '../src/levels';
import { HAULER as HAULER_LINES, HOMECOMING as LINES, NOTES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...idle, ...input }, DT);
    events.push(...sim.drain());
  }
  return events;
}

/** The chapter as it starts: the workshop gone, no ramp yet. */
function home() {
  const sim = new Sim(HOMECOMING, () => 0.5, [], { tools: ['springBoots', 'edgeBlade'] });
  sim.cullGroup(WORKSHOP_GROUP);
  sim.cullGroup(RAMP_GROUP, 'hidden');
  sim.drain();
  return sim;
}

describe('the way home', () => {
  it('is laid out: the workshop to cut out, the ramp, the Hauler, a trigger for each beat, a note', () => {
    expect(HOMECOMING.blocks.some((b) => b.group === WORKSHOP_GROUP)).toBe(true);
    expect(HOMECOMING.blocks.some((b) => b.group === RAMP_GROUP)).toBe(true);
    expect(HOMECOMING.props!.some((p) => p.id === 'hauler')).toBe(true);
    expect(HOMECOMING.triggers!.map((t) => t.id).sort()).toEqual(['board', 'edge', 'look']);
    for (const id of ['look', 'edge'] as const) expect(LINES[id].length).toBeGreaterThan(0);
    expect(NOTES[HOMECOMING.notes![0].id]).toBeDefined();
    expect(CHAPTERS.homecoming.level).toMatchObject({ name: HOMECOMING.name, blocks: HOMECOMING.blocks });
  });

  it('where the workshop stood there is nothing: walk on and you fall', () => {
    const sim = home();
    const edge = HOMECOMING.triggers!.find((t) => t.id === 'edge')!.areas[0];
    sim.player.pos = v3(13, 0.01, edge.min.z + 1);
    sim.player.yaw = 0;
    const ev = run(sim, 2.5, { moveZ: 1 });
    expect(ev.some((e) => e.type === 'trigger' && e.id === 'edge')).toBe(true);
    expect(ev.some((e) => e.type === 'pit')).toBe(true);
    expect(ev.some((e) => e.type === 'trigger' && e.id === 'board')).toBe(false);
  });

  it('once the Hauler is down, its ramp takes you aboard', () => {
    const sim = home();
    sim.restoreGroup(RAMP_GROUP);
    const edge = HOMECOMING.triggers!.find((t) => t.id === 'edge')!.areas[0];
    sim.player.pos = v3(13, 0.01, edge.min.z + 1);
    sim.player.yaw = 0;
    const ev = run(sim, 2.5, { moveZ: 1 });
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    expect(ev.some((e) => e.type === 'trigger' && e.id === 'board')).toBe(true);
  });
});

describe('the Hauler', () => {
  it('has everyone and everything from the workshop, and the tow truck out the back', () => {
    expect(HAULER.npcs!.map((n) => n.id).sort()).toEqual(['pip', 'rivet']);
    expect(HAULER.interacts!.map((i) => i.id).sort()).toEqual(['bench', 'notes', 'range', 'table', 'truck', 'wall']);
    expect(HAULER.props!.some((p) => p.id === 'truck')).toBe(true);
    expect(HAULER.water.length).toBeGreaterThan(0);
    expect(HAULER_LINES.rivetFirst.length).toBeGreaterThan(0);
    expect(CHAPTERS.hauler.level).toBe(HAULER);
  });

  it('you can walk out of the back onto the beach, to the tow truck', () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: ['springBoots', 'edgeBlade'] });
    const truck = HAULER.interacts!.find((i) => i.id === 'truck')!;
    sim.player.yaw = Math.PI; // facing the open back
    run(sim, 0.2);
    // Out of the back (down the ramp to the range's board), then round the hold to the truck beside it
    const ramp = HAULER.interacts!.find((i) => i.id === 'range')!.pos;
    for (const to of [ramp, { x: truck.pos.x, z: ramp.z }, truck.pos]) {
      for (let i = 0; i < 1200 && Math.hypot(sim.player.pos.x - to.x, sim.player.pos.z - to.z) > 2; i++) {
        const dx = to.x - sim.player.pos.x, dz = to.z - sim.player.pos.z;
        sim.player.yaw = Math.atan2(-dx, -dz);
        sim.step({ ...idle, moveZ: 1 }, DT);
      }
    }
    run(sim, 0.05);
    expect(sim.useTarget).toBe('truck');
  });
});
