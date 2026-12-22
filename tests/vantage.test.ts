// The impossible stage: vantage bridges (forced perspective), the loop hall, and VANTAGE (whole only from its eye).
import { describe, expect, it } from 'vitest';
import type { Box, Vec3 } from '../src/game/collision';
import { lookDir } from '../src/game/player';
import { type SimInput, Sim } from '../src/game/sim';
import { bridgeMiddle, crossLoop, perspectiveBox, pieceAt } from '../src/game/vantage';
import { PENROSE, penroseCentre, penroseCornersAt, penroseEye, seenWhole } from '../src/game/penrose';
import { ARCADE, ARCADE_IN, ARCADE_OUT, ARC_LOOP, COURT, CROSS_SHY, CROSS_WATCHED, DOOR_WALL, HALL, HALL_OUT, HIGH, HIGH_Y, ISLE, ISLE2, ISLE3, LOOP, PERIOD, PORCH, REST_A, REST_B, SHY, TOWER, TOWER_Y, VANTAGE1, VANTAGE2, VANTAGE3, VANTAGE4, VANTAGE5, VANTAGE6, VANTAGE_LEVEL, VANTAGE_POS, WATCHED } from '../src/levels/vantage';
import { VANTAGE as LINES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function stage() {
  const sim = new Sim(VANTAGE_LEVEL, () => 0.5, [], { tools: ['springBoots'] as never });
  for (const e of sim.enemies) e.alive = false;
  return sim;
}
function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...idle, ...input }, DT);
    events.push(...sim.drain());
  }
  return events;
}
function aimAt(sim: Sim, c: Vec3) {
  const e = sim.eye();
  sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z));
  sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
}
/** Where a point is on the screen of an eye looking at `at` (two angles off the line). */
function seen(eye: Vec3, p: Vec3): [number, number] {
  return [Math.atan2(p.x - eye.x, -(p.z - eye.z)), Math.atan2(p.y - eye.y, Math.hypot(p.x - eye.x, p.z - eye.z))];
}

describe('vantage bridges', () => {
  it('a piece slid along the line of sight looks the same from the eye', () => {
    const b: Box = { min: { x: -1, y: -0.5, z: -10 }, max: { x: 1, y: 0, z: -8 } };
    const eye = { x: 0, y: 1.5, z: 0 };
    const far = perspectiveBox(b, eye, 2.5);
    const a = seen(eye, b.max), c = seen(eye, far.max);
    expect(c[0]).toBeCloseTo(a[0]);
    expect(c[1]).toBeCloseTo(a[1]);
    expect(far.max.x - far.min.x).toBeCloseTo(5); // (and it's bigger)
    const p = pieceAt(VANTAGE1, 0, 1), q = VANTAGE1.bridge[0];
    for (const k of ['x', 'y', 'z'] as const) {
      expect(p.min[k]).toBeCloseTo(q.min[k]);
      expect(p.max[k]).toBeCloseTo(q.max[k]);
    }
  });

  it("the first gap's bridge isn't there till you look along it from the eye; then you can walk it", () => {
    const sim = stage();
    sim.player.pos = { x: 0, y: 0, z: 4 };
    // Looking the wrong way: nothing
    sim.player.yaw = Math.PI;
    run(sim, 0.3);
    expect(sim.vantageT[0]).toBe(-1);
    // Off the eye but looking along: nothing
    sim.player.pos = { x: 3, y: 0, z: 8 };
    run(sim, 0.2);
    aimAt(sim, bridgeMiddle(VANTAGE1));
    run(sim, 0.3);
    expect(sim.vantageT[0]).toBe(-1);
    // On it, looking along
    sim.player.pos = { x: 0, y: 0, z: 4 };
    sim.player.yaw = Math.PI;
    run(sim, 0.2);
    aimAt(sim, bridgeMiddle(VANTAGE1));
    const ev = run(sim, 1.5);
    expect(ev.some((e) => e.type === 'vantageAligned')).toBe(true);
    expect(sim.vantageT[0]).toBe(1);
    sim.player.yaw = 0;
    sim.player.pitch = 0;
    run(sim, 4.6, { moveZ: 1 });
    expect(sim.player.pos.z).toBeLessThan(-26);
    expect(sim.player.pos.y).toBeGreaterThan(-0.5);
  });

  it('the stair to the high platform lines up from its eye and climbs to it', () => {
    const sim = stage();
    sim.player.pos = { ...VANTAGE2.eye, y: 0 };
    run(sim, 0.2);
    aimAt(sim, bridgeMiddle(VANTAGE2));
    run(sim, 1.5);
    expect(sim.vantageT[1]).toBe(1);
    // Up it: walked, not a jump in it
    sim.player.yaw = -Math.PI / 2;
    sim.player.pitch = 0;
    sim.player.pos = { x: 11, y: 0, z: HALL_OUT.z };
    for (let i = 0; i < 12 * 120 && sim.player.pos.x < HIGH.min.x + 1; i++) {
      sim.step({ ...idle, moveZ: 1 }, DT);
      sim.drain();
    }
    expect(sim.player.pos.y).toBeGreaterThan(HIGH_Y - 0.2);
    expect(sim.player.pos.x).toBeGreaterThan(HIGH.min.x);
  });
});

/** Walk ahead (yaw, pitch held) for a while, jumping every so often if asked; the lowest you got. */
function walk(sim: Sim, seconds: number, yaw: number, pitch: number, jumpEvery = 0) {
  let low = Infinity;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.player.yaw = yaw;
    sim.player.pitch = pitch;
    sim.step({ ...idle, moveZ: 1, jumpPressed: jumpEvery > 0 && i % jumpEvery === 0, jumpHeld: jumpEvery > 0 }, DT);
    sim.drain();
    low = Math.min(low, sim.player.pos.y);
  }
  return low;
}

describe('the way on from the high platform', () => {
  it('watched stones: there only while you look at them', () => {
    const sim = stage();
    run(sim, 0.1);
    expect(sim.gazeOn[0].every((on) => !on)).toBe(true);
    sim.player.pos = { x: 36, y: HIGH_Y, z: HIGH.min.z + 1 };
    sim.player.yaw = 0;
    sim.player.pitch = -0.7;
    run(sim, 0.1);
    expect(sim.gazeOn[0][0]).toBe(true);
    sim.player.pitch = 0.9; // (looking at the sky)
    run(sim, 0.4);
    expect(sim.gazeOn[0].every((on) => !on)).toBe(true);
  });

  it('eyes on your feet, over the watched stones to the island', () => {
    const sim = stage();
    sim.player.pos = { x: 36, y: HIGH_Y, z: HIGH.min.z + 1 };
    run(sim, 0.1);
    const low = walk(sim, 4.5, 0, -0.75);
    expect(low).toBeGreaterThan(HIGH_Y - 0.3);
    expect(sim.player.pos.z).toBeLessThan(ISLE.max.z);
  });

  it('look where you are going instead, and the stone goes from under you', () => {
    const sim = stage();
    sim.player.pos = { x: 36, y: HIGH_Y, z: HIGH.min.z + 1 };
    run(sim, 0.1);
    walk(sim, 0.6, 0, -0.75);
    const low = walk(sim, 2, 0, 0.3);
    expect(low).toBeLessThan(HIGH_Y - 3);
  });

  it("the island's eye: the stair up to the tower lines up, and up it you go", () => {
    const sim = stage();
    sim.player.pos = { ...VANTAGE3.eye, y: HIGH_Y };
    run(sim, 0.2);
    aimAt(sim, bridgeMiddle(VANTAGE3));
    run(sim, 1.5);
    expect(sim.vantageT[2]).toBe(1);
    sim.player.pos = { x: ISLE.max.x - 1.5, y: HIGH_Y, z: -140 };
    for (let i = 0; i < 1200 && sim.player.pos.x < TOWER.min.x + 2; i++) {
      sim.player.yaw = -Math.PI / 2;
      sim.player.pitch = 0;
      sim.step({ ...idle, moveZ: 1, jumpPressed: i % 40 === 0, jumpHeld: true }, DT);
      sim.drain();
    }
    expect(sim.player.pos.y).toBeGreaterThan(TOWER_Y - 0.2);
    expect(sim.player.pos.x).toBeGreaterThan(TOWER.min.x);
  });

  it("shy stones: look down at them and they're gone; look at the sky and they carry you over", () => {
    const sim = stage();
    sim.player.pos = { x: 61, y: TOWER_Y, z: TOWER.min.z + 1 };
    run(sim, 0.1);
    expect(sim.gazeOn[1][0]).toBe(true);
    sim.player.yaw = 0;
    sim.player.pitch = -0.7;
    run(sim, 0.4);
    expect(sim.gazeOn[1][0]).toBe(false);
    const low = walk(sim, 4.5, 0, 0.9);
    expect(low).toBeGreaterThan(TOWER_Y - 0.3);
    expect(sim.player.pos.z).toBeLessThan(ISLE2.max.z);
    // Down at them instead: down you go
    const sim2 = stage();
    sim2.player.pos = { x: 61, y: TOWER_Y, z: TOWER.min.z + 1 };
    run(sim2, 0.1);
    expect(walk(sim2, 2, 0, -0.75)).toBeLessThan(TOWER_Y - 3);
  });

  it('the halves: the first from the island, the rest from the eye at its end, and on into the court', () => {
    const sim = stage();
    sim.player.pos = { ...VANTAGE4.eye, y: TOWER_Y };
    run(sim, 0.2);
    aimAt(sim, bridgeMiddle(VANTAGE4));
    run(sim, 1.5);
    expect(sim.vantageT[3]).toBe(1);
    expect(sim.vantageT[4]).toBe(-1); // (the rest: not from here)
    sim.player.pitch = 0;
    walk(sim, 0.1, 0, 0);
    // Along it to its last slab, onto the second eye
    for (let i = 0; i < 600 && sim.player.pos.z > VANTAGE5.eye.z; i++) walk(sim, DT, 0, 0);
    expect(sim.player.pos.y).toBeGreaterThan(TOWER_Y - 0.2);
    aimAt(sim, bridgeMiddle(VANTAGE5));
    run(sim, 1.5);
    expect(sim.vantageT[4]).toBe(1);
    walk(sim, 5, 0, 0);
    expect(sim.player.pos.y).toBeGreaterThan(TOWER_Y - 0.2);
    expect(sim.player.pos.z).toBeLessThan(COURT.z + COURT.half - 1);
    expect(sim.boss!.mode).not.toBe('dormant'); // (in its court: it wakes)
  });

  it('every stretch has its checkpoint', () => {
    const cps = VANTAGE_LEVEL.checkpoints;
    expect(cps.length).toBe(20); // (nine of them the second half's: tests/illusion.test.ts)
    for (const b of [ISLE, TOWER, ISLE2, PORCH, REST_A, ISLE3]) expect(cps.some((c) => c.area && c.area.min.x <= b.min.x && c.area.max.z >= b.max.z - 0.01)).toBe(true);
    expect(WATCHED.stones.length).toBeGreaterThan(6);
    expect(SHY.stones.length).toBeGreaterThan(6);
  });
});

describe('the deep end: the painted door, the crossing, the endless colonnade', () => {
  const Y = TOWER_Y;
  /** Walk (forward, or back) facing `yaw` and looking `pitch`, till `done` or `seconds`; the lowest you got. */
  function go(sim: Sim, seconds: number, yaw: number, pitch: number, done: () => boolean, back = false) {
    let low = Infinity;
    for (let i = 0; i < Math.round(seconds / DT) && !done(); i++) {
      sim.player.yaw = yaw;
      sim.player.pitch = pitch;
      sim.step({ ...idle, moveZ: back ? -1 : 1 }, DT);
      sim.drain();
      low = Math.min(low, sim.player.pos.y);
    }
    return low;
  }

  it("the gallery's wall has no door; from anywhere but its eye, the frame's just bits", () => {
    const sim = stage();
    sim.player.pos = { x: 61, y: Y, z: -195 };
    run(sim, 0.1);
    aimAt(sim, bridgeMiddle(VANTAGE6));
    run(sim, 1.5);
    expect(sim.vantageT[5]).toBe(-1);
    go(sim, 4, 0, 0, () => false);
    expect(sim.player.pos.z).toBeGreaterThan(DOOR_WALL.z1 - 0.1);
    expect(DOOR_WALL.h).toBeGreaterThan(6); // (no jumping it)
  });

  it('from its eye the frame lines up on the wall, and the wall inside it is gone: through the doorway', () => {
    const sim = stage();
    sim.player.pos = { ...VANTAGE6.eye, y: Y };
    run(sim, 0.2);
    aimAt(sim, bridgeMiddle(VANTAGE6));
    run(sim, 1.5);
    expect(sim.vantageT[5]).toBe(1);
    sim.player.pos = { x: 61, y: Y, z: DOOR_WALL.z1 + 3 };
    go(sim, 3, 0, 0, () => sim.player.pos.z < PORCH.min.z + 2);
    expect(sim.player.pos.z).toBeLessThan(DOOR_WALL.z0);
    expect(sim.player.pos.y).toBeGreaterThan(Y - 0.2);
    expect(LINES.aligned6.length).toBeGreaterThan(0);
  });

  it('the crossing: blue (eyes down), rest, pink (eyes up), rest, blue, into the colonnade', () => {
    const sim = stage();
    sim.player.pos = { x: 59, y: Y, z: PORCH.min.z + 1 };
    run(sim, 0.1);
    expect(go(sim, 5, 0, -0.75, () => sim.player.pos.z < REST_A.max.z - 1.5)).toBeGreaterThan(Y - 0.3);
    sim.player.pos = { x: 63, y: Y, z: REST_A.min.z + 1 };
    run(sim, 0.1);
    expect(go(sim, 6, 0, 0.9, () => sim.player.pos.z < REST_B.max.z - 1.5)).toBeGreaterThan(Y - 0.3);
    sim.player.pos = { x: 59, y: Y, z: REST_B.min.z + 1 };
    run(sim, 0.1);
    expect(go(sim, 5, 0, -0.75, () => sim.player.pos.z < ARCADE.z + 1)).toBeGreaterThan(Y - 0.3);
    expect(sim.player.pos.z).toBeLessThan(ARCADE.z + 1);
    expect(CROSS_WATCHED.shy).toBe(false);
    expect(CROSS_SHY.shy).toBe(true);
  });

  it('...and the wrong way: eyes up on the blue, or down on the pink, and down you go', () => {
    const a = stage();
    a.player.pos = { x: 59, y: Y, z: PORCH.min.z + 1 };
    run(a, 0.1);
    expect(go(a, 3, 0, 0.9, () => false)).toBeLessThan(Y - 3);
    const b = stage();
    b.player.pos = { x: 63, y: Y, z: REST_A.min.z + 1 };
    run(b, 0.1);
    expect(go(b, 3, 0, -0.75, () => false)).toBeLessThan(Y - 3);
  });

  it("the colonnade goes on for ever going forwards; backwards, the gate opens, and out onto the last island", () => {
    const sim = stage();
    sim.player.pos = { x: ARCADE_IN.x, y: Y, z: ARCADE.z };
    run(sim, 0.1);
    let looped = 0;
    for (let i = 0; i < 15 / DT; i++) {
      sim.player.yaw = -Math.PI / 2; // (facing east, the way it goes)
      sim.step({ ...idle, moveZ: 1 }, DT);
      looped += sim.drain().filter((e) => e.type === 'looped').length;
    }
    expect(looped).toBeGreaterThan(1);
    expect(sim.player.pos.x).toBeLessThan(ARC_LOOP.at + 0.5);
    expect(sim.player.pos.y).toBeGreaterThan(Y - 0.2);
    // Backwards: through, the gate's gone
    const ev: { type: string; index?: number }[] = [];
    for (let i = 0; i < 20 / DT && sim.player.pos.x < ARCADE_OUT.x; i++) {
      sim.player.yaw = Math.PI / 2;
      sim.step({ ...idle, moveZ: -1 }, DT);
      ev.push(...(sim.drain() as { type: string; index?: number }[]));
    }
    expect(ev.some((e) => e.type === 'loopThrough' && e.index === 1)).toBe(true);
    expect(sim.player.pos.x).toBeGreaterThanOrEqual(ARCADE_OUT.x);
    sim.player.pos.x = ARCADE_OUT.x;
    go(sim, 3, 0, 0, () => sim.player.pos.z < ISLE3.max.z - 3);
    expect(sim.player.pos.z).toBeLessThan(ISLE3.max.z - 3);
    expect(sim.player.pos.y).toBeGreaterThan(Y - 0.2);
    expect(LINES.through2.length).toBeGreaterThan(0);
  });

  it('the colonnade is the same a stretch on (so its loop can\'t be seen either)', () => {
    const near = (x0: number) => VANTAGE_LEVEL.blocks.filter((b) => b.min.x >= x0 && b.max.x <= x0 + PERIOD && b.min.z >= ARCADE.z - ARCADE.half - 0.01 && b.max.z <= ARCADE.z + ARCADE.half + 0.01 && !b.group)
      .map((b) => `${(b.min.x - x0).toFixed(2)},${b.min.z},${(b.max.x - x0).toFixed(2)},${b.max.z},${b.max.y}`).sort();
    const a = ARC_LOOP.at - PERIOD;
    expect(near(a + PERIOD)).toEqual(near(a));
  });

  it('the stage is longer: three new stretches before the court, the court further on', () => {
    expect(COURT.z).toBeLessThan(-330);
    for (const id of ['vantageCrossing', 'vantageRest', 'vantageRest2', 'vantageArcade', 'vantageIsle3']) {
      expect(VANTAGE_LEVEL.triggers!.some((t) => t.id === id), id).toBe(true);
      expect(LINES[id]?.length, id).toBeGreaterThan(0);
    }
  });
});

describe('the loop hall', () => {
  it('crossing its line going forward carries you back; backwards, you are through', () => {
    const before = { x: 0, y: 0, z: LOOP.at + 0.1 }, after = { x: 0, y: 0, z: LOOP.at - 0.1 };
    expect(crossLoop(LOOP, before, after, 0)).toBe('looped'); // facing -z: where you're going
    expect(crossLoop(LOOP, before, after, Math.PI)).toBe('through'); // facing back
    expect(crossLoop(LOOP, after, before, 0)).toBeNull();
  });

  it('walking it forwards goes on for ever; backwards, the door opens and you get out', () => {
    const sim = stage();
    sim.player.pos = { x: 0, y: 0, z: HALL.z0 - 4 };
    sim.player.yaw = 0;
    run(sim, 0.2);
    const ev = run(sim, 25, { moveZ: 1 });
    expect(ev.filter((e) => e.type === 'looped').length).toBeGreaterThanOrEqual(3);
    expect(sim.player.pos.z).toBeGreaterThan(LOOP.at);
    expect(sim.player.pos.z).toBeLessThan(HALL.z0);
    // Backwards
    sim.player.yaw = Math.PI;
    const ev2 = run(sim, 12, { moveZ: -1 });
    expect(ev2.some((e) => e.type === 'loopThrough')).toBe(true);
    expect(sim.culled.has('loopDoor')).toBe(true);
    expect(sim.player.pos.z).toBeLessThan(LOOP.at);
    // ...and out of the door, east
    sim.player.pos = { x: 0, y: 0, z: HALL_OUT.z };
    sim.player.yaw = -Math.PI / 2;
    run(sim, 2, { moveZ: 1 });
    expect(sim.player.pos.x).toBeGreaterThan(HALL.half + 1);
  });

  it('the hall is the same a stretch on (so a loop can\'t be seen)', () => {
    // (Its pillars: the door lintels are flush with the wall)
    const hall = VANTAGE_LEVEL.blocks.filter((b) => b.max.z - b.min.z < 1.5 && b.max.x - b.min.x < 1 && b.min.z > HALL.z0 - 8 * PERIOD && b.max.z < HALL.z0);
    const key = (b: Box, dz: number) => `${b.min.x},${b.min.y},${(b.min.z + dz).toFixed(2)},${b.max.x},${b.max.y}`;
    const near = hall.filter((b) => b.max.z - b.min.z < 5 && b.min.z < HALL.z0 - 2 * PERIOD && b.min.z > HALL.z0 - 3 * PERIOD).map((b) => key(b, 0));
    const next = new Set(hall.filter((b) => b.max.z - b.min.z < 5).map((b) => key(b, -PERIOD)));
    for (const k of near) expect(next.has(k)).toBe(true);
  });
});

describe('VANTAGE', () => {
  it('its two loose ends meet, seen along its diagonal; its eye on the floor is where you see it whole', () => {
    const sim = stage();
    const b = sim.boss!;
    const eye0 = penroseEye(b);
    const eye = { ...eye0, y: eye0.y + 1.55 };
    expect(seenWhole(b, eye)).toBe(true);
    const k = penroseCornersAt(b);
    const a = seen(eye, k[0]), z = seen(eye, k[3]);
    expect(Math.abs(a[0] - z[0])).toBeLessThan(0.02);
    expect(Math.abs(a[1] - z[1])).toBeLessThan(0.02);
    // ...and it's on the court, inside its walls
    expect(Math.hypot(eye0.x - COURT.x, eye0.z - COURT.z)).toBeLessThan(COURT.half - 3);
    expect(seenWhole(b, { x: COURT.x + 15, y: COURT.y + 1.55, z: COURT.z + 15 })).toBe(false);
  });

  function fight() {
    const sim = stage();
    sim.player.pos = { x: COURT.x, y: COURT.y, z: COURT.z + 18 };
    run(sim, 0.3);
    run(sim, PENROSE.introTime + 0.5);
    expect(sim.boss!.mode === 'idle' || sim.boss!.mode === 'volley').toBe(true);
    sim.hp = 1e6;
    return sim;
  }

  it("from anywhere else, shots go through it", () => {
    const sim = fight();
    const b = sim.boss!;
    const off = penroseEye(b);
    sim.player.pos = { x: 2 * VANTAGE_POS.x - off.x, y: COURT.y, z: 2 * VANTAGE_POS.z - off.z };
    run(sim, 0.1);
    const hp = b.hp;
    aimAt(sim, penroseCentre(b));
    run(sim, 0.6, { fireHeld: true });
    expect(b.hp).toBe(hp);
  });

  it('from its eye, it can be hurt; hurt enough, it turns away; and enough of that, it goes to bits', () => {
    const sim = fight();
    const b = sim.boss!;
    let turned = false;
    for (let i = 0; i < 1500 && b.penrose!.act === 1; i++) {
      const e = penroseEye(b);
      sim.player.pos = { x: e.x, y: COURT.y, z: e.z };
      aimAt(sim, penroseCentre(b));
      const ev = run(sim, 0.05, { fireHeld: true, blastPressed: i % 20 === 0 });
      if (ev.some((x) => x.type === 'vantageTurned')) turned = true;
    }
    expect(turned).toBe(true);
    expect(b.penrose!.act).toBe(2); // (the rest of it: tests/illusion.test.ts)
  });

  it("where its beam falls the floor melts: stand in the magma and it burns you and throws you out; it cools in time", () => {
    const sim = fight();
    const b = sim.boss!;
    let at: Vec3 | null = null;
    for (let i = 0; i < 400 && !at; i++) {
      const ev = run(sim, 0.05);
      const m = ev.find((x) => x.type === 'magma');
      if (m && m.type === 'magma') at = m.at;
    }
    expect(at).not.toBeNull();
    expect(b.penrose!.magma.length).toBeGreaterThan(0);
    sim.player.pos = { x: at!.x + 1, y: COURT.y, z: at!.z };
    sim.player.vel = { x: 0, y: 0, z: 0 };
    sim.invuln = 0; // (a shot may have just hit you)
    const hp = sim.hp;
    const ev = run(sim, 0.1);
    expect(ev.some((x) => x.type === 'magmaBurn')).toBe(true);
    expect(sim.hp).toBeLessThan(hp);
    expect(sim.player.vel.y).toBeGreaterThan(0);
    // Away from it, nothing
    sim.player.pos = { x: at!.x + PENROSE.magma.radius + 2, y: COURT.y, z: at!.z };
    run(sim, 1);
    expect(run(sim, 0.5).some((x) => x.type === 'magmaBurn')).toBe(false);
    // It cools
    b.penrose!.next = 99;
    run(sim, PENROSE.magma.time[1] + 0.5);
    expect(b.penrose!.magma.every((k) => k.pos.x !== at!.x || k.pos.z !== at!.z)).toBe(true);
  });

  it('some way through its first act, its beam falls on you too, not just its eye', () => {
    const sim = fight();
    const b = sim.boss!;
    b.hp = PENROSE.hp * 0.8;
    const e = penroseEye(b);
    sim.player.pos = { x: e.x + 12 * Math.sign(COURT.x - e.x || 1), y: COURT.y, z: e.z + 12 * Math.sign(COURT.z - e.z || 1) };
    let onYou = false;
    for (let i = 0; i < 300 && !onYou; i++) {
      run(sim, 0.05);
      onYou = b.penrose!.marks.some((m) => Math.hypot(m.pos.x - sim.player.pos.x, m.pos.z - sim.player.pos.z) < 1);
    }
    expect(onYou).toBe(true);
  });

  it('the look check matches the camera', () => {
    const d = lookDir(0, 0);
    expect(d.z).toBeCloseTo(-1);
  });
});
