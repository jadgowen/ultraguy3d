// Mission 8, the Depth Works (src/levels/depthworks.ts): each chamber solved with the Viewport Gun, and DEPTH.
import { describe, expect, it } from 'vitest';
import { type Vec3, v3 } from '../src/game/collision';
import { DEPTH, QUARTERS, hatchOpen } from '../src/game/depth';
import { type SimEvent, type SimInput, Sim } from '../src/game/sim';
import { ALL_TOOLS } from '../src/game/tools';
import { CHUTES, CUBE_HOMES, DEPTH_POS, HALL, MISSION8_DEPTH, PILLAR, PLATES } from '../src/levels/depthworks';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function mission(): Sim {
  return new Sim(MISSION8_DEPTH, () => 0.5, [], { tools: ALL_TOOLS });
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
    sim.player.pos = v3(-6, HALL.y, -142);
    sim.invuln = 100;
    run(sim, 0.3);
    expect(placed(shoot(sim, v3(DEPTH_POS.x + q.x, HALL.y + HALL.h - 0.2, DEPTH_POS.z + q.z), 0), 0)).toBe(true);
    expect(placed(shoot(sim, v3(-11, HALL.y, -142), 1), 1)).toBe(true);
    const c = sim.cubes.find((k) => k.home.x === CHUTES[0].x && k.home.z === CHUTES[0].z)!;
    c.held = false;
    c.pos = v3(-11, HALL.y + 2, -142);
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

  it('its rings across the floor catch you if you stand there; from half health it flushes your viewports', () => {
    const sim = hall();
    const b = sim.boss!;
    sim.player.pos = v3(0, HALL.y, -144);
    let hurt = false;
    for (let k = 0; k < 60 && !hurt; k++) hurt = run(sim, 0.25).some((e) => e.type === 'hurt' || e.type === 'shellHit');
    expect(hurt).toBe(true);
    b.hp = 2;
    b.depth!.attacks = 1;
    b.mode = 'wave';
    b.t = 0;
    b.depth!.fired = 0;
    sim.invuln = 100;
    shoot(sim, v3(-11, HALL.y, -142), 0);
    const ev = run(sim, 6, {}, () => { sim.invuln = 100; });
    expect(ev.some((e) => e.type === 'depthFlush')).toBe(true);
    expect(sim.viewports!.ports[0]).toBeNull();
  });
});

describe('the level', () => {
  it('every checkpoint is on solid ground', () => {
    const solidAt = (p: Vec3) => MISSION8_DEPTH.blocks.some((b) => p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z);
    for (const cp of MISSION8_DEPTH.checkpoints) expect(solidAt(v3(cp.spawn.x, cp.spawn.y - 0.5, cp.spawn.z))).toBe(true);
  });
});
