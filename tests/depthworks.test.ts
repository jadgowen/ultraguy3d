// Mission 4, the Depth Works (src/levels/depthworks.ts): each chamber solved with the Viewport Gun, and DEPTH.
import { describe, expect, it } from 'vitest';
import { type Vec3, v3 } from '../src/game/collision';
import { DEPTH, QUARTERS, depthTop, hatchOpen } from '../src/game/depth';
import { type SimEvent, type SimInput, Sim } from '../src/game/sim';
import type { ToolId } from '../src/game/tools';
import { BELT_SPEED, CEILING_TILES, CHUTES, CUBE_HOMES, DEPTH_POS, FIELDS, HALL, MISSION8_DEPTH, PANELS, PILLAR, PLATES, R9, R10, R11 } from '../src/levels/depthworks';
import { DEPTHWORKS } from '../src/story/script';
import { CUBE } from '../src/game/viewport';

const W_ = 7;
const R7_FIELD = (FIELDS[0].min.z + FIELDS[0].max.z) / 2;

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

/** Mission 4 comes before RAY: you've only what the first three gave you. */
const BY_THEN: ToolId[] = ['springBoots', 'edgeBlade', 'aegisShell'];

function mission(): Sim {
  return new Sim(MISSION8_DEPTH, () => 0.5, [], { tools: BY_THEN });
}

function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}, each?: () => void): SimEvent[] {
  const out: SimEvent[] = [];
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    each?.();
    sim.step({ ...idle, ...input }, DT);
    out.push(...sim.drain());
  }
  return out;
}

/** Looks at a point (from the eye). */
function look(sim: Sim, at: Vec3): void {
  const e = sim.eye();
  const dx = at.x - e.x, dy = at.y - e.y, dz = at.z - e.z;
  sim.player.yaw = Math.atan2(-dx, -dz);
  sim.player.pitch = Math.atan2(dy, Math.hypot(dx, dz));
}

/** Puts a viewport up where you look: fire (green, 0) or the blast button (magenta, 1). */
function shoot(sim: Sim, at: Vec3, id: 0 | 1): SimEvent[] {
  look(sim, at);
  run(sim, 0.3);
  look(sim, at);
  return run(sim, DT, id === 0 ? { firePressed: true } : { blastPressed: true });
}

function placed(ev: SimEvent[], id: 0 | 1): boolean {
  return ev.some((e) => e.type === 'viewportPlaced' && e.id === id);
}

/** Walks toward a point (turning to face it each step) until within `near`, or out of time. */
function walkTo(sim: Sim, at: Vec3, seconds = 4, near = 0.4): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < seconds / DT; i++) {
    const p = sim.player.pos;
    if (Math.hypot(at.x - p.x, at.z - p.z) < near) break;
    sim.player.yaw = Math.atan2(-(at.x - p.x), -(at.z - p.z));
    const ev = run(sim, DT, { moveZ: 1 });
    out.push(...ev);
    if (ev.some((e) => e.type === 'viewportThrough')) break;
  }
  return out;
}

describe('the Viewport Gun in the Depth Works', () => {
  it('is in your hand, not the blaster: fire and the blast button put up viewports, never bolts', () => {
    const sim = mission();
    run(sim, 0.2);
    let ev = shoot(sim, v3(-6.9, 2, 0), 0);
    expect(placed(ev, 0)).toBe(true);
    ev = shoot(sim, v3(6.9, 2, 0), 1);
    expect(placed(ev, 1)).toBe(true);
    expect(sim.shots.length).toBe(0);
    // A plain wall won't take one
    ev = shoot(sim, v3(0, 2, 8.1), 0);
    expect(ev.some((e) => e.type === 'viewportFizzle')).toBe(true);
  });

  it('1. through the glass: the shot goes through it, you go round it', () => {
    const sim = mission();
    sim.player.pos = v3(0, 0, -9);
    run(sim, 0.2);
    expect(placed(shoot(sim, v3(-6.9, 2, -11), 0), 0)).toBe(true);
    expect(placed(shoot(sim, v3(0, 1.5, -24.9), 1), 1)).toBe(true);
    const ev = walkTo(sim, v3(-7.5, 0, -11), 4, 0.05);
    expect(ev.some((e) => e.type === 'viewportThrough')).toBe(true);
    run(sim, 1);
    expect(sim.player.pos.z).toBeLessThan(-16.5);
    expect(sim.player.pos.y).toBeCloseTo(0, 1);
  });

  it("2. up: a ledge too high to jump; drop through the floor panel and you're on it", () => {
    const sim = mission();
    sim.player.pos = v3(0, 0, -27);
    run(sim, 0.2);
    // Can't jump it
    sim.player.yaw = 0;
    run(sim, 1, { moveZ: 1 });
    run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
    run(sim, 0.35, { moveZ: 1, jumpHeld: true });
    run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
    run(sim, 1, { moveZ: 1, jumpHeld: true });
    expect(sim.player.pos.y).toBeLessThan(1);
    sim.player.pos = v3(0, 0, -27);
    run(sim, 0.3);
    expect(placed(shoot(sim, v3(-2, 9, -45.9), 0), 0)).toBe(true);
    expect(placed(shoot(sim, v3(0, 0, -31), 1), 1)).toBe(true);
    walkTo(sim, v3(0, 0, -31), 4, 0.1);
    run(sim, 1.5);
    expect(sim.player.pos.y).toBeCloseTo(5, 1);
    expect(sim.player.pos.z).toBeLessThan(-38);
  });

  it('3. fetch: over to the cube, back with it, onto the plate: the gate opens', () => {
    const sim = mission();
    sim.player.pos = v3(0, 5, -49);
    run(sim, 0.3);
    expect(placed(shoot(sim, v3(6.9, 7, -52), 0), 0)).toBe(true);
    expect(placed(shoot(sim, v3(-6.9, 7, -63), 1), 1)).toBe(true);
    walkTo(sim, v3(7.5, 5, -52), 4, 0.05);
    run(sim, 0.6);
    expect(sim.player.pos.z).toBeLessThan(-58.5); // past the glass
    // Pick up the cube
    walkTo(sim, v3(CUBE_HOMES.fetch.x + 1.2, 5, CUBE_HOMES.fetch.z), 4, 0.2);
    look(sim, sim.cubes[0].pos);
    const grab = run(sim, DT, { usePressed: true });
    expect(grab.some((e) => e.type === 'cubeGrab')).toBe(true);
    // Back through, carrying it
    walkTo(sim, v3(-7.5, 5, -63), 5, 0.05);
    run(sim, 0.6);
    expect(sim.player.pos.z).toBeGreaterThan(-57.5);
    expect(sim.heldCube).not.toBeNull();
    // Onto the plate
    const plate = PLATES[0].box;
    walkTo(sim, v3((plate.min.x + plate.max.x) / 2 + 1.4, 5, (plate.min.z + plate.max.z) / 2), 5, 0.15);
    look(sim, v3((plate.min.x + plate.max.x) / 2, 5.4, (plate.min.z + plate.max.z) / 2));
    run(sim, 0.3, {}, () => look(sim, v3((plate.min.x + plate.max.x) / 2, 5.4, (plate.min.z + plate.max.z) / 2)));
    const ev = [...run(sim, DT, { usePressed: true }), ...run(sim, 1.2)];
    expect(ev.some((e) => e.type === 'plateDown' && e.gate === 'gate:fetch')).toBe(true);
    // Off the plate, it shuts again (it doesn't latch)
    look(sim, sim.cubes[0].pos);
    const off = run(sim, DT, { usePressed: true });
    expect(sim.heldCube).not.toBeNull();
    sim.player.yaw = Math.PI;
    off.push(...run(sim, 1.5, { moveZ: 1 }));
    expect(off.some((e) => e.type === 'plateUp')).toBe(true);
  });

  it("4. fling: the chasm's too wide to jump; off the perch into the floor, out of the pillar, and across", () => {
    // Jumping it: run to the lip, jump, double jump, Clip Dash, and down you go
    let sim = mission();
    sim.player.pos = v3(-1, 5, -76);
    sim.player.yaw = 0;
    run(sim, 0.2);
    for (let i = 0; i < 240 && sim.player.pos.z > -85.6; i++) run(sim, DT, { moveZ: 1 });
    run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
    run(sim, 0.33, { moveZ: 1, jumpHeld: true });
    run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
    run(sim, 0.3, { moveZ: 1, jumpHeld: true });
    run(sim, DT, { moveZ: 1, slidePressed: true });
    const fell = run(sim, 3, { moveZ: 1 });
    expect(fell.some((e) => e.type === 'pit')).toBe(true);
    // The fling: magenta on the pillar's far face from the ledge (through its glass), green on the floor at the
    // perch's foot from the lip, then off the perch
    sim = mission();
    sim.player.pos = v3(6, 5, -91);
    run(sim, 0.3);
    expect(placed(shoot(sim, v3((PILLAR.min.x + PILLAR.max.x) / 2, 8, PILLAR.min.z - 0.3), 1), 1)).toBe(true);
    sim.player.pos = v3(-1, 5, -85.4);
    run(sim, 0.3);
    expect(placed(shoot(sim, v3(-4.2, 4.9, -85.2), 0), 0)).toBe(true);
    sim.player.pos = v3(-4.2, 17, -83.4);
    sim.player.yaw = 0;
    sim.player.pitch = 0;
    run(sim, 0.3);
    const ev: SimEvent[] = [];
    for (let i = 0; i < 120 && sim.player.pos.z > -84.4; i++) ev.push(...run(sim, DT, { moveZ: 1 }));
    ev.push(...run(sim, 3));
    expect(ev.some((e) => e.type === 'viewportThrough')).toBe(true);
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    expect(sim.player.pos.z).toBeLessThan(-104);
    expect(sim.player.pos.y).toBeCloseTo(-3, 1);
  });

  it('the steps take you up to the perch', () => {
    const sim = mission();
    sim.player.pos = v3(-5.5, 5, -70.6);
    sim.player.yaw = 0;
    run(sim, 0.2);
    for (let i = 0; i < 9; i++) {
      run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
      run(sim, 0.45, { moveZ: 1, jumpHeld: true });
      run(sim, 0.2, { moveZ: 0.4 });
    }
    expect(sim.player.pos.y).toBeCloseTo(17, 1);
  });

  it('5. drop: only a cube holds its plate; drop one through the ceiling onto it and the way on opens for good', () => {
    const sim = mission();
    const plate = PLATES[1].box;
    const over = v3((plate.min.x + plate.max.x) / 2, 7, (plate.min.z + plate.max.z) / 2);
    sim.player.pos = v3(4.5, -3, -125);
    run(sim, 0.3);
    expect(placed(shoot(sim, over, 0), 0)).toBe(true);
    expect(placed(shoot(sim, v3(4.5, -3, -129.5), 1), 1)).toBe(true);
    // A cube held over the floor viewport, let go
    const cube = sim.cubes[1];
    cube.held = false;
    cube.pos = v3(4.5, -1, -129.5);
    cube.vel = v3();
    const ev = run(sim, 2.5);
    expect(ev.some((e) => e.type === 'cubeThrough')).toBe(true);
    expect(ev.some((e) => e.type === 'plateDown' && e.gate === 'gate:drop')).toBe(true);
    // You on it doesn't count
    const sim2 = mission();
    sim2.player.pos = v3(over.x, 4.1, over.z);
    expect(run(sim2, 0.5).some((e) => e.type === 'plateDown')).toBe(false);
  });
});

describe('the new chambers: belts, scrub fields, two plates', () => {
  const mid = (b: { min: Vec3; max: Vec3 }) => v3((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
  const cubeAt = (sim: Sim, home: Vec3) => sim.cubes.find((c) => c.home.x === home.x && c.home.z === home.z)!;

  /** Puts down the cube you're carrying, looking at `at`. */
  function putDown(sim: Sim, at: Vec3): SimEvent[] {
    run(sim, 0.3, {}, () => look(sim, at));
    return [...run(sim, DT, { usePressed: true }), ...run(sim, 1.5)];
  }

  it('there are no holes in the floor between rooms: every doorway has a floor, joined to the floors either side', () => {
    const blocks = MISSION8_DEPTH.blocks;
    const solidAt = (p: Vec3) => blocks.some((b) => !b.glass && p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z);
    const doorways = blocks.filter((b) => b.kind === 'floor' && b.max.x - b.min.x === 2.5 && b.max.z - b.min.z === 1);
    expect(doorways.length).toBe(12);
    for (const d of doorways) {
      for (const x of [3.6, 4.75, 5.9]) {
        for (const z of [d.max.z + 0.2, d.min.z - 0.2]) expect(solidAt(v3(x, d.max.y - 0.1, z)), `${x}, ${d.max.y}, ${z}`).toBe(true);
      }
    }
  });

  it('a carried cube never drags on the floor: looking down, it stays up off it, and it lifts over a panel\'s lip', () => {
    const sim = mission();
    sim.player.pos = v3(0, 0, -28);
    run(sim, 0.3);
    const c = sim.cubes[1];
    c.pos = v3(0, 0.45, -29.4);
    look(sim, c.pos);
    expect(run(sim, DT, { usePressed: true }).some((e) => e.type === 'cubeGrab')).toBe(true);
    // Looking right down, and walking over the floor panel (its edge stands 2 cm proud)
    sim.player.pitch = -1.2;
    sim.player.yaw = 0;
    let lowest = Infinity;
    for (let i = 0; i < 1.2 / DT; i++) {
      run(sim, DT, { moveZ: 1 });
      sim.player.pitch = -1.2;
      lowest = Math.min(lowest, c.pos.y - CUBE.half - sim.player.pos.y);
    }
    expect(sim.player.pos.z).toBeLessThan(-34); // (over the panel and past it)
    expect(lowest).toBeGreaterThan(0.2);
    const ahead = sim.player.pos.z - c.pos.z;
    expect(ahead).toBeGreaterThan(0.8); // kept up with you
  });

  it('6. belt: the cube rides the belt to the slot (and comes back to the start); catch it as it runs into the slot\'s far side, out of the ceiling onto the plate', () => {
    const sim = mission();
    const cube = cubeAt(sim, CUBE_HOMES.belt);
    // Left alone, it's carried along, falls in the pit, and comes back
    const start = cube.pos.z;
    let ev = run(sim, 2);
    expect(cube.pos.z).toBeLessThan(start - 3);
    ev = run(sim, 12);
    expect(ev.some((e) => e.type === 'cubeLost')).toBe(true);
    // From your side: one in the panel at the belt's end (through the glass), one in the ceiling over the plate
    const sim2 = mission();
    sim2.player.pos = v3(5, -3, -140);
    run(sim2, 0.3);
    expect(placed(shoot(sim2, v3(-4.4, PANELS.beltEnd.max.y - 0.4, PANELS.beltEnd.max.z), 0), 0)).toBe(true);
    expect(placed(shoot(sim2, mid(PANELS.beltCeiling), 1), 1)).toBe(true);
    ev = run(sim2, 12);
    expect(ev.some((e) => e.type === 'cubeThrough')).toBe(true);
    expect(ev.some((e) => e.type === 'gateOpen' && e.gate === 'gate:belt')).toBe(true);
    expect(sim2.culled.has('gate:belt')).toBe(true);
  });

  it('the belt carries you too', () => {
    const sim = mission();
    sim.player.pos = v3(0.5, -3, -192);
    run(sim, 0.3);
    const z = sim.player.pos.z;
    run(sim, 0.5);
    expect(sim.player.pos.z).toBeGreaterThan(z + BELT_SPEED * 0.4);
  });

  it("7. scrub: walking through the field wipes your viewports; a cube can't go through it, but it goes through a pair of viewports", () => {
    const sim = mission();
    // Viewports up, then through the field: gone
    sim.player.pos = v3(2, -3, -166);
    run(sim, 0.3);
    expect(placed(shoot(sim, mid(PANELS.scrubNear), 0), 0)).toBe(true);
    sim.player.yaw = 0;
    let ev = run(sim, 1.2, { moveZ: 1 });
    expect(ev.some((e) => e.type === 'fieldScrub')).toBe(true);
    expect(sim.viewports!.ports[0]).toBeNull();
    // The cube, carried back into the field: taken back
    const cube = cubeAt(sim, CUBE_HOMES.scrub);
    sim.player.pos = v3(-4.5, -3, -178);
    run(sim, 0.3);
    look(sim, cube.pos);
    expect(run(sim, DT, { usePressed: true }).some((e) => e.type === 'cubeGrab')).toBe(true);
    sim.player.yaw = Math.PI;
    sim.player.pitch = 0;
    ev = run(sim, 1.5, { moveZ: 1 });
    expect(ev.some((e) => e.type === 'cubeScrubbed')).toBe(true);
    expect(sim.heldCube).toBeNull();
    expect(cube.pos.z).toBeCloseTo(CUBE_HOMES.scrub.z);
    // Done right: from the far side, viewports on both walls; carry it into the far one, and out by the plate
    sim.player.pos = v3(-3, -3, -178);
    run(sim, 0.3);
    expect(placed(shoot(sim, mid(PANELS.scrubFar), 0), 0)).toBe(true);
    expect(placed(shoot(sim, mid(PANELS.scrubNear), 1), 1)).toBe(true);
    look(sim, cube.pos);
    walkTo(sim, v3(cube.pos.x + 1.3, -3, cube.pos.z), 3, 0.2);
    look(sim, cube.pos);
    expect(run(sim, DT, { usePressed: true }).some((e) => e.type === 'cubeGrab')).toBe(true);
    ev = walkTo(sim, v3(-7.5, -3, mid(PANELS.scrubFar).z), 4, 0.05);
    expect(ev.some((e) => e.type === 'viewportThrough')).toBe(true);
    run(sim, 0.4);
    expect(sim.player.pos.z).toBeGreaterThan(R7_FIELD + 0.5); // this side of the field
    expect(sim.heldCube).toBe(cube);
    const plate = PLATES[3].box;
    ev = putDown(sim, v3((plate.min.x + plate.max.x) / 2, -2.8, (plate.min.z + plate.max.z) / 2));
    expect(ev.some((e) => e.type === 'gateOpen' && e.gate === 'gate:scrub')).toBe(true);
  });

  it("8. the line: the gate wants both plates; one cube's dropped out of the ceiling onto the ledge, the other's fetched off the shelf", () => {
    const sim = mission();
    // This side of the field: the floor panel and the ceiling over the ledge's plate; the cube put down over the floor one
    sim.player.pos = v3(1, -3, -186);
    run(sim, 0.3);
    expect(placed(shoot(sim, mid(PANELS.lineFloor), 0), 0)).toBe(true);
    expect(placed(shoot(sim, mid(PANELS.lineCeiling), 1), 1)).toBe(true);
    const ledge = cubeAt(sim, CUBE_HOMES.ledge);
    const hole = sim.viewports!.ports[0]!.at;
    ledge.pos = v3(hole.x, -2, hole.z);
    ledge.vel = v3();
    let ev = run(sim, 3);
    expect(ev.some((e) => e.type === 'cubeThrough')).toBe(true);
    expect(ev.some((e) => e.type === 'plateDown' && e.at.y > -3 + 4)).toBe(true);
    expect(sim.culled.has('gate:line')).toBe(false); // (one plate's not enough)
    // Across the field; in through the floor under the shelf, out of the wall onto it
    sim.player.pos = v3(-6, -3, -196.5); // (back across the room: from close up the shelf hides its panel)
    run(sim, 0.3);
    expect(placed(shoot(sim, mid(PANELS.shelfFloor), 0), 0)).toBe(true);
    expect(placed(shoot(sim, mid(PANELS.shelfWall), 1), 1)).toBe(true);
    ev = walkTo(sim, mid(PANELS.shelfFloor), 4, 0.1);
    ev.push(...run(sim, 1));
    expect(ev.some((e) => e.type === 'viewportThrough')).toBe(true);
    expect(sim.player.pos.y).toBeCloseTo(-3 + 4.5, 1);
    expect(sim.player.grounded).toBe(true);
    // The shelf's cube, down, onto the plate by the door
    const shelf = cubeAt(sim, CUBE_HOMES.shelf);
    look(sim, shelf.pos);
    walkTo(sim, v3(shelf.pos.x - 1.2, sim.player.pos.y, shelf.pos.z), 3, 0.2);
    look(sim, shelf.pos);
    expect(run(sim, DT, { usePressed: true }).some((e) => e.type === 'cubeGrab')).toBe(true);
    const plate = PLATES[5].box;
    const over = v3((plate.min.x + plate.max.x) / 2, -3, (plate.min.z + plate.max.z) / 2);
    walkTo(sim, v3(over.x + 1.4, -3, over.z), 8, 0.2);
    ev = putDown(sim, v3(over.x, -2.8, over.z));
    expect(ev.some((e) => e.type === 'gateOpen' && e.gate === 'gate:line')).toBe(true);
  });

  it('a cube put down on the line\'s belt is carried into the field and taken back', () => {
    const sim = mission();
    const shelf = cubeAt(sim, CUBE_HOMES.shelf);
    shelf.pos = v3(0, -2.5, -200);
    shelf.vel = v3();
    const ev = run(sim, 6);
    expect(ev.some((e) => e.type === 'cubeScrubbed')).toBe(true);
    expect(shelf.pos.z).toBeCloseTo(CUBE_HOMES.shelf.z);
  });
});

describe('DEPTH', () => {
  /** Through the door (it locks); its intro (the cinematic, the first time: run it through unless `watch`). */
  function hall(watch = false): Sim {
    const sim = mission();
    sim.player.pos = v3(4.75, HALL.y, HALL.z0 + 1.5);
    sim.player.yaw = 0;
    let ev = run(sim, 1.2, { moveZ: 1 });
    ev = [...ev, ...run(sim, 0.6)];
    expect(ev.some((e) => e.type === 'bossIntro')).toBe(true);
    if (!watch) run(sim, DEPTH.cine.end + 0.1);
    return sim;
  }

  it('the first time in, a cinematic: it stacks itself up out of the floor, shuts its armour, opens its eye, and sorts you', () => {
    const sim = hall(true);
    expect(sim.cinema).toBe(true);
    const b = sim.boss!;
    const hp = sim.hp + sim.shell;
    const ev = run(sim, DEPTH.cine.end + 0.1);
    expect(ev.filter((e) => e.type === 'depthPlate').map((e) => (e as { i: number }).i)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const order = ev.map((e) => e.type).filter((t) => t === 'depthLid' || t === 'depthEye' || t === 'depthSorted');
    expect(order).toEqual(['depthLid', 'depthEye', 'depthSorted']);
    // The column was beside you, and nothing hurt you
    expect(sim.hp + sim.shell).toBe(hp);
    expect(sim.cinema).toBe(false);
    expect(b.mode).not.toBe('intro');
    expect(Math.hypot(sim.player.pos.x - b.pos.x, sim.player.pos.z - b.pos.z)).toBeGreaterThan(8);
  });

  it('tried again: no cinematic', () => {
    const sim = hall();
    sim.shell = 0;
    sim.hp = 1;
    sim.invuln = 0;
    sim.hurt(50, null, true);
    run(sim, 4);
    sim.player.pos = v3(4.75, HALL.y, HALL.z0 + 1.5);
    sim.player.yaw = 0;
    const ev = [...run(sim, 1.2, { moveZ: 1 }), ...run(sim, 0.6)];
    expect(ev.some((e) => e.type === 'bossIntro')).toBe(true);
    expect(sim.cinema).toBe(false);
  });

  /** A cube dropped through a viewport on the ceiling over its open hatch. */
  function drop(sim: Sim): SimEvent[] {
    const b = sim.boss!;
    const q = QUARTERS[b.depth!.hatch];
    sim.player.pos = v3(-6, HALL.y, HALL.z0 - 6);
    sim.invuln = 100;
    run(sim, 0.3);
    expect(placed(shoot(sim, v3(DEPTH_POS.x + q.x, HALL.y + HALL.h - 0.2, DEPTH_POS.z + q.z), 0), 0)).toBe(true);
    expect(placed(shoot(sim, v3(-11, HALL.y, HALL.z0 - 6), 1), 1)).toBe(true);
    const c = sim.cubes.find((k) => k.home.x === CHUTES[0].x && k.home.z === CHUTES[0].z)!;
    c.held = false;
    c.pos = v3(-11, HALL.y + 2, HALL.z0 - 6);
    c.vel = v3();
    return run(sim, 3, {}, () => { sim.invuln = 100; });
  }

  it("can't be hurt by anything you have; a cube on its armour, or on a shut hatch, is thrown off", () => {
    const sim = hall();
    const b = sim.boss!;
    expect(b.mode).not.toBe('stuck');
    const hp = b.hp;
    const ev = drop(sim);
    expect(ev.some((e) => e.type === 'depthClang')).toBe(true);
    expect(b.hp).toBe(hp);
  });

  it('a cube through the ceiling onto its open hatch is a hit; the hatch moves on; four and it breaks', () => {
    const sim = hall();
    const b = sim.boss!;
    let last: SimEvent[] = [];
    for (let i = 0; i < DEPTH.hp; i++) {
      // Wait for it to attack and open up
      for (let k = 0; k < 40 && !hatchOpen(b); k++) run(sim, 0.25, {}, () => { sim.invuln = 100; });
      expect(hatchOpen(b)).toBe(true);
      const was = b.depth!.hatch;
      const ev = drop(sim);
      expect(ev.some((e) => e.type === 'depthHit')).toBe(true);
      if (b.hp > 0) expect(b.depth!.hatch).toBe((was + 1) % 4);
      else expect(ev.some((e) => e.type === 'bossDefeated')).toBe(true);
      last = ev;
    }
    // Broken, it comes apart: its armour bursts off, its plates are thrown off from the top, and it's down; the
    // tower's no longer there to stand on
    const ev = [...last, ...run(sim, DEPTH.dyingTime + 0.2)];
    expect(ev.findIndex((e) => e.type === 'depthBurst')).toBeLessThan(ev.findIndex((e) => e.type === 'depthShed'));
    expect(ev.filter((e) => e.type === 'depthShed').map((e) => (e as { i: number }).i)).toEqual([7, 6, 5, 4, 3, 2, 1, 0]);
    expect(ev.some((e) => e.type === 'depthDown')).toBe(true);
    expect(b.mode).toBe('dead');
    const p = { x: b.pos.x, y: b.pos.y + DEPTH.height + 1, z: b.pos.z };
    expect(sim.solids.some((k) => p.x > k.min.x && p.x < k.max.x && p.z > k.min.z && p.z < k.max.z && k.min.y < b.pos.y + 1 && k.max.y > b.pos.y + 1)).toBe(false);
  });

  it("its ceiling's steel but for a panel over each quarter of its top: a viewport anywhere in one drops a cube on that quarter", () => {
    const sim = hall();
    sim.invuln = 100;
    // Off the panels, the ceiling won't take one
    const e0 = shoot(sim, v3(-12, HALL.y + HALL.h - 0.1, HALL.z0 - 10), 0);
    expect(e0.some((e) => e.type === 'viewportFizzle')).toBe(true);
    CEILING_TILES.forEach((t, i) => {
      const q = QUARTERS[i];
      // Each panel's right over its quarter, and smaller than it
      expect((t.min.x + t.max.x) / 2).toBeCloseTo(DEPTH_POS.x + q.x);
      expect((t.min.z + t.max.z) / 2).toBeCloseTo(DEPTH_POS.z + q.z);
      // Aimed at its corner, the viewport still sits within the quarter, a cube's width in
      sim.player.pos = v3(-6, HALL.y, HALL.z0 - 6);
      run(sim, 0.3, {}, () => { sim.invuln = 100; });
      const ev = shoot(sim, v3(t.min.x + 0.05, t.min.y, t.min.z + 0.05), 0);
      expect(placed(ev, 0)).toBe(true);
      const at = sim.viewports!.ports[0]!.at;
      expect(Math.abs(at.x - (DEPTH_POS.x + q.x))).toBeLessThan(DEPTH.half / 2 - 0.4);
      expect(Math.abs(at.z - (DEPTH_POS.z + q.z))).toBeLessThan(DEPTH.half / 2 - 0.4);
    });
  });

  it('up on its top, it shrugs you off, back down to the floor (and it hurts)', () => {
    const sim = hall();
    const b = sim.boss!;
    sim.invuln = 0;
    const hp = sim.hp + sim.shell; // (the Aegis Shell takes it first)
    sim.player.pos = v3(b.pos.x + 0.5, depthTop(b) + 0.5, b.pos.z + 0.3);
    sim.player.vel = v3();
    const ev = run(sim, 2.5);
    expect(ev.some((e) => e.type === 'depthShrug')).toBe(true);
    expect(sim.hp + sim.shell).toBeLessThan(hp);
    expect(sim.player.pos.y).toBeCloseTo(HALL.y, 1);
    expect(Math.max(Math.abs(sim.player.pos.x - b.pos.x), Math.abs(sim.player.pos.z - b.pos.z))).toBeGreaterThan(DEPTH.half);
  });

  it('its rings across the floor catch you if you stand there; from half health it flushes your viewports', () => {
    const sim = hall();
    const b = sim.boss!;
    sim.player.pos = v3(0, HALL.y, HALL.z0 - 8);
    let hurt = false;
    for (let k = 0; k < 60 && !hurt; k++) hurt = run(sim, 0.25).some((e) => e.type === 'hurt' || e.type === 'shellHit');
    expect(hurt).toBe(true);
    b.hp = 2;
    b.depth!.attacks = 1;
    b.mode = 'wave';
    b.t = 0;
    b.depth!.fired = 0;
    sim.invuln = 100;
    shoot(sim, v3(-11, HALL.y, HALL.z0 - 6), 0);
    const ev = run(sim, 6, {}, () => { sim.invuln = 100; });
    expect(ev.some((e) => e.type === 'depthFlush')).toBe(true);
    expect(sim.viewports!.ports[0]).toBeNull();
  });
});

describe('the deep end: the well, the hold, the fall', () => {
  const mid = (b: { min: Vec3; max: Vec3 }) => v3((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
  const top = (b: { min: Vec3; max: Vec3 }) => v3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2);

  it("9. the well: jump in off the ledge, through the pit's floor, up out of the pedestal and over onto the shelf", () => {
    const sim = mission();
    sim.player.pos = v3(0, R9.y, R9.lip + 0.5);
    run(sim, 0.3);
    expect(placed(shoot(sim, top(PANELS.wellFloor), 0), 0)).toBe(true);
    expect(placed(shoot(sim, top(PANELS.pedestal), 1), 1)).toBe(true);
    // A running jump off the lip, steering for the viewport, then for the shelf
    const green = sim.viewports!.ports[0]!.at;
    sim.player.pos = v3(green.x, R9.y, R9.lip + 3);
    run(sim, 0.2);
    const ev: SimEvent[] = [];
    let through = false;
    for (let i = 0; i < 120 * 4; i++) {
      const p = sim.player;
      const want = through ? v3(0, 0, R9.z1 + 2) : green;
      p.yaw = Math.atan2(-(want.x - p.pos.x), -(want.z - p.pos.z));
      const over = !through && Math.hypot(green.x - p.pos.x, green.z - p.pos.z) < 0.3;
      const jump = p.grounded && p.pos.z < R9.lip + 0.6 && !through;
      const e = run(sim, DT, { moveZ: over ? 0 : 1, jumpPressed: jump, jumpHeld: true });
      ev.push(...e);
      if (e.some((k) => k.type === 'viewportThrough')) through = true;
      if (through && p.grounded) break;
    }
    expect(through).toBe(true);
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    expect(sim.player.pos.y).toBeCloseTo(R9.shelf, 1);
    expect(sim.player.pos.z).toBeLessThan(R9.shelfZ);
  });

  it("the well: the pedestal takes a viewport only on its top (its sides are steel: no use, and none goes there)", () => {
    const sim = mission();
    sim.player.pos = v3(0, R9.pit, R9.shelfZ + 9);
    run(sim, 0.3);
    // At its +z side, from the pit's floor: refused
    expect(placed(shoot(sim, v3(0, R9.pit + 2, R9.shelfZ + 4), 0), 0)).toBe(false);
    // Its top, from the ledge: taken
    sim.player.pos = v3(0, R9.y, R9.lip + 0.5);
    run(sim, 0.3);
    expect(placed(shoot(sim, top(PANELS.pedestal), 1), 1)).toBe(true);
  });

  it('every screen panel is a sheet (thin one way), so it draws as a framed panel, not a black block', () => {
    for (const b of MISSION8_DEPTH.blocks.filter((k) => k.screen)) {
      expect(Math.min(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z)).toBeLessThanOrEqual(0.4);
    }
  });

  it("the well: without it, the shelf's out of reach from the pit or the pedestal, and the steps take you back up to the ledge", () => {
    expect(R9.shelf - R9.pedestal).toBeGreaterThan(4); // (more than a double jump)
    const sim = mission();
    sim.player.pos = v3(5.5, R9.pit, R9.lip - 6);
    sim.player.yaw = Math.PI; // (facing back, +z)
    run(sim, 0.2);
    for (let i = 0; i < 7; i++) {
      run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
      run(sim, 0.45, { moveZ: 1, jumpHeld: true });
      run(sim, 0.2, { moveZ: 0.4 });
    }
    expect(sim.player.pos.y).toBeCloseTo(R9.y, 1);
    expect(sim.player.pos.z).toBeGreaterThan(R9.lip);
  });

  it('10. the hold: cube on the gate\'s plate, you on the balcony\'s: the gate opens, and from up there you go through', () => {
    const sim = mission();
    const cube = sim.cubes.find((c) => c.home.z === CUBE_HOMES.hold.z)!;
    const plateA = PLATES.find((p) => p.gate === 'gate:hold' && p.cubeOnly)!.box;
    cube.held = false;
    cube.pos = v3(mid(plateA).x, R10.y + 0.5, mid(plateA).z);
    cube.vel = v3();
    // Off the balcony, the gate's shut: no seeing past it
    sim.player.pos = v3(-1, R10.y, R10.z0 - 10);
    run(sim, 0.6);
    expect(placed(shoot(sim, top(PANELS.holdFar), 0), 0)).toBe(false);
    // On it, open
    sim.player.pos = v3(5, R10.balcony, R10.z0 - 5);
    const on = run(sim, 0.5);
    expect(on.some((e) => e.type === 'gateOpen' || (e.type === 'plateDown' && e.gate === 'gate:hold'))).toBe(true);
    expect(placed(shoot(sim, top(PANELS.holdFar), 0), 0)).toBe(true);
    expect(placed(shoot(sim, v3(W_ - 0.1, R10.balcony + 2, R10.z0 - 5), 1), 1)).toBe(true);
    const ev = walkTo(sim, v3(8, R10.balcony, R10.z0 - 5), 3, 0.1);
    expect(ev.some((e) => e.type === 'viewportThrough')).toBe(true);
    run(sim, 1, { moveZ: 1 }); // (still walking: off the floor viewport you came up out of)
    expect(sim.player.pos.z).toBeLessThan(R10.z1 - 1);
    expect(sim.player.pos.y).toBeCloseTo(R11.y, 1);
  });

  it('11. the fall: a floor viewport under a ceiling one, fall and keep falling; put one on the wall behind, and fly across', () => {
    const sim = mission();
    sim.player.pos = v3(-3, R11.y, R11.lip + 8);
    run(sim, 0.3);
    expect(placed(shoot(sim, top(PANELS.fallFloor), 0), 0)).toBe(true);
    expect(placed(shoot(sim, v3(mid(PANELS.fallCeiling).x, PANELS.fallCeiling.min.y, mid(PANELS.fallCeiling).z), 1), 1)).toBe(true);
    const green = sim.viewports!.ports[0]!.at;
    walkTo(sim, green, 4, 0.05);
    run(sim, 1.5);
    expect(-sim.player.vel.y).toBeGreaterThan(25); // (falling, fast, still)
    expect(placed(shoot(sim, mid(PANELS.fallWall), 1), 1)).toBe(true);
    const ev = run(sim, 4);
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    expect(sim.player.pos.z).toBeLessThan(R11.far);
    expect(sim.player.pos.y).toBeCloseTo(R11.farY, 1);
  });

  it("the fall: out of the wall from just walking in (no falling first), you don't get across", () => {
    const sim = mission();
    sim.player.pos = v3(-3, R11.y, R11.lip + 8);
    run(sim, 0.3);
    expect(placed(shoot(sim, top(PANELS.fallFloor), 0), 0)).toBe(true);
    expect(placed(shoot(sim, mid(PANELS.fallWall), 1), 1)).toBe(true);
    walkTo(sim, sim.viewports!.ports[0]!.at, 4, 0.05);
    const ev = run(sim, 4);
    // (out of the wall slowly, down onto the near floor again, or into the chasm: never the far side)
    expect(ev.some((e) => e.type === 'pit') || sim.player.pos.z > R11.lip).toBe(true);
  });

  it('every new chamber has its lines', () => {
    for (const id of ['well', 'welled', 'hold', 'fall', 'fell']) {
      expect(MISSION8_DEPTH.triggers!.some((t) => t.id === id)).toBe(true);
      expect(DEPTHWORKS[id]?.length).toBeGreaterThan(0);
    }
    expect(MISSION8_DEPTH.checkpoints.length).toBe(12);
  });
});

describe('the level', () => {
  it('every checkpoint is on solid ground', () => {
    const solidAt = (p: Vec3) => MISSION8_DEPTH.blocks.some((b) => p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z);
    for (const cp of MISSION8_DEPTH.checkpoints) expect(solidAt(v3(cp.spawn.x, cp.spawn.y - 0.5, cp.spawn.z))).toBe(true);
  });
});
