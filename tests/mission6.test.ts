// Mission 6: NORMAL's fortress. Rooms that turn (the maths), the gravity pads (each room can be got
// through), NORMAL (its bands, its slam and core, its wall and the Boots), the Boots, and CULL's new machines.
import { describe, expect, it } from 'vitest';
import { damageBoss } from '../src/game/boss';
import { type Box, type Vec3, v3 } from '../src/game/collision';
import { MINE, RAMMER, SENTRY, createEnemy, damageEnemy, stepEnemy } from '../src/game/enemies';
import { CINE_WALLS, LEDGE, NORMAL, coreOpen, normalCentre, normalCore, normalOpen, perchSpot } from '../src/game/normal';
import { type SimInput, Sim } from '../src/game/sim';
import { TOOLS } from '../src/game/tools';
import { type RoomState, TURN, applyTurn, holeBefore, padPivot, padTurn, quarterBox, quarterPoint, rotatePoint, shellBoxes } from '../src/game/turn';
import { BOOTS, gripStep } from '../src/game/boots';
import { createPlayer } from '../src/game/player';
import type { Block } from '../src/game/level';
import { MISSION2 } from '../src/levels/mission2';
import { MISSION4 } from '../src/levels/mission4';
import { MISSION5 } from '../src/levels/mission5';
import { ARENA, BUOY, FLING, GALLERY, GALLERY_TOWERS, LEAPS, STACK, CUBES, CUBES_ANCHOR, CUBES_BUOY, COURT, DECK, DRIFTS, D_TURNS, HIGH, ISLANDS, LIFT, MISSION6, OUTER_ANCHOR, PAD_ROUTES, ROOM_D, SPAN, doorway, hallBlocks } from '../src/levels/mission6';
import { DRIFT, driftAt, driftState } from '../src/game/drift';
import { LINE, clearLine } from '../src/game/line';
import { MISSION6 as LINES, NOTES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function mission(tools: string[] = []) {
  const sim = new Sim(MISSION6, () => 0.5, [], { tools: tools as never });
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

const mid = (b: Box): Vec3 => ({ x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 });
const solidAt = (boxes: readonly Box[], p: Vec3) => boxes.some((b) => p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z);

function aimAt(sim: Sim, c: Vec3) {
  const e = sim.eye();
  sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z));
  sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
}

describe('turning rooms', () => {
  it('a quarter turn keeps boxes square, and four of them come back round', () => {
    const c = v3(0, 5, 0);
    const b: Box = { min: v3(1, 0, -3), max: v3(4, 2, -1) };
    let q = b;
    for (let i = 0; i < 4; i++) q = quarterBox(q, c, 'x', 1);
    expect(q).toEqual(b);
    const once = quarterBox(b, c, 'z', -1);
    expect(once.max.x - once.min.x).toBeCloseTo(2);
    expect(once.max.y - once.min.y).toBeCloseTo(3);
  });

  it('a shell with a door has a gap there and walls everywhere else', () => {
    const c = v3(0, 5, 0);
    const door = doorway({ id: 't', centre: c, half: 5 }, 'south');
    const shell = shellBoxes(c, 5, 1, [door]);
    expect(solidAt(shell, mid(door))).toBe(false);
    expect(solidAt(shell, v3(0, 5, 5.5))).toBe(true); // the south wall above the door
    expect(solidAt(shell, v3(0, -0.5, 0))).toBe(true); // the floor
    expect(solidAt(shell, v3(0, 5, 0))).toBe(false); // the inside
  });

  it("a pad's turn brings its face down to be the floor, and its pivot turns where you'll stand to where you stand", () => {
    for (const n of [v3(1, 0, 0), v3(-1, 0, 0), v3(0, 0, 1), v3(0, 0, -1)]) {
      const t = padTurn(n);
      const up = quarterPoint(n, v3(), t.axis, t.dir);
      expect(up.y).toBe(1);
      expect(Math.abs(up.x) + Math.abs(up.z)).toBe(0);
      // You, near the pad's wall; where you'll stand: against it, a little further off the floor
      const from = v3(3.2, 0.4, -1.5);
      const to = n.x ? v3(-n.x * 5, 0.85, from.z) : v3(from.x, 0.85, -n.z * 5);
      const x = padPivot(from, to, t);
      const q = rotatePoint(to, x, t.axis, (t.dir * Math.PI) / 2);
      expect(q.x).toBeCloseTo(from.x);
      expect(q.y).toBeCloseTo(from.y);
      expect(q.z).toBeCloseTo(from.z);
    }
  });
});

/** The room's floor (it's always at 0: they turn about their middles). Cells you can walk to from `from`, no jumping. */
function walkable(sim: Sim, r: RoomState, from: Vec3, to: Vec3): boolean {
  const c = r.spec.centre, h = r.spec.half, step = 0.5;
  const cell = (x: number, z: number) => `${Math.round((x - c.x) / step)},${Math.round((z - c.z) / step)}`;
  // (sampled a hair off the cell's middle: never on a seam between two boxes)
  const free = (x: number, z: number) =>
    solidAt(sim.solids, v3(x + 0.013, -0.2, z + 0.017)) && ![0.3, 1.0, 1.6].some((y) => solidAt(sim.solids, v3(x, y, z))) &&
    // room for a body (0.35 each way)
    ![[-0.35, 0], [0.35, 0], [0, -0.35], [0, 0.35]].some(([dx, dz]) => solidAt(sim.solids, v3(x + dx, 1.0, z + dz)));
  const snap = (v: number, o: number) => o + Math.round((v - o) / step) * step;
  const start = { x: snap(from.x, c.x), z: snap(from.z, c.z) };
  const goal = cell(to.x, to.z);
  const seen = new Set([cell(start.x, start.z)]);
  const queue = [start];
  while (queue.length) {
    const q = queue.shift()!;
    if (cell(q.x, q.z) === goal) return true;
    for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const n = { x: q.x + dx, z: q.z + dz };
      // (out through a door, a little way: the walkway's there)
      if (Math.abs(n.x - c.x) > h || Math.abs(n.z - c.z) > h + 1.5) continue;
      const k = cell(n.x, n.z);
      if (seen.has(k) || !free(n.x, n.z)) continue;
      seen.add(k);
      queue.push(n);
    }
  }
  return false;
}

/** Where to stand to walk into a pad (on the floor, just off its wall, level with its middle), and the yaw that faces it. */
function padSpot(k: RoomState['pads'][number]): { at: Vec3; yaw: number } {
  const m = mid(k.box), n = k.normal;
  return { at: v3(m.x + n.x * 0.6, 0, m.z + n.z * 0.6), yaw: Math.atan2(n.x, n.z) };
}

describe('gravity pads', () => {
  const inside = (r: RoomState) => v3(r.spec.centre.x, 0, r.spec.centre.z + r.spec.half - 0.6);

  for (const id of ['a', 'b', 'c', 'd']) {
    it(`room ${id.toUpperCase()}: no way across the floor, but walking its pads in order brings you to the far door`, () => {
      const sim = mission();
      const r = sim.rooms.find((k) => k.spec.id === id)!;
      const exit = mid(doorway(r.spec, 'north'));
      run(sim, 0.1);
      // As it stands, you can't walk from the door you came in by to the one out
      expect(walkable(sim, r, inside(r), exit)).toBe(false);
      let here = inside(r);
      for (const spec of PAD_ROUTES[id]) {
        const k = r.pads.find((q) => q.spec === spec)!;
        const { at, yaw } = padSpot(k);
        // You can walk to it from where you are, and it's on a wall
        expect(Math.abs(k.normal.y)).toBe(0);
        expect(walkable(sim, r, here, at)).toBe(true);
        sim.player.pos = at;
        sim.player.yaw = yaw;
        run(sim, 0.2);
        const ev = run(sim, TURN.padTime + 0.6, { moveZ: 1 });
        expect(ev.find((e) => e.type === 'turnStart')).toMatchObject({ room: id, pad: true });
        expect(ev.some((e) => e.type === 'turnEnd')).toBe(true);
        run(sim, 0.3);
        // Set down on the face that was the pad's, on your feet, inside, unhurt
        expect(sim.player.grounded).toBe(true);
        expect(sim.player.pos.y).toBeCloseTo(0, 1);
        expect(Math.abs(sim.player.pos.x - r.spec.centre.x)).toBeLessThan(r.spec.half);
        expect(Math.abs(sim.player.pos.z - r.spec.centre.z)).toBeLessThan(r.spec.half);
        here = { ...sim.player.pos };
      }
      // The far door's in the north wall, at your feet, and you can walk to it and out
      expect(solidAt(r.boxes, exit)).toBe(false);
      expect(walkable(sim, r, here, exit)).toBe(true);
      expect(solidAt(sim.solids, { x: 0, y: -0.5, z: exit.z - 2 })).toBe(true);
      expect(sim.hp).toBe(28);
      if (id === 'd') expect(r.turns).toEqual(D_TURNS);
    });
  }

  it('a pad is quick, and the room tips round you: you stay put till it lands, then go on the way you were facing', () => {
    const sim = mission();
    const r = sim.rooms.find((k) => k.spec.id === 'a')!;
    const { at, yaw } = padSpot(r.pads[0]);
    sim.player.pos = at;
    sim.player.yaw = yaw;
    run(sim, 0.2);
    run(sim, 0.1, { moveZ: 1 });
    expect(sim.padTurning).toBe(true);
    expect(r.turning?.pivot).toBeTruthy();
    const held = { ...sim.player.pos };
    run(sim, TURN.padTime / 2, { moveZ: 1 });
    expect(sim.player.pos).toEqual(held);
    run(sim, TURN.padTime);
    expect(sim.padTurning).toBe(false);
    expect(sim.player.yaw).toBe(yaw);
  });

  it("a pad on the floor or the ceiling does nothing; nor does one you're not walking into", () => {
    const sim = mission();
    const r = sim.rooms.find((k) => k.spec.id === 'a')!;
    const { at } = padSpot(r.pads[0]);
    sim.player.pos = at;
    sim.player.yaw = 0; // facing north, along the wall
    run(sim, 0.2);
    expect(run(sim, 0.5, { moveZ: 1 }).some((e) => e.type === 'turnStart')).toBe(false);
    // Standing on the floor pad
    sim.player.pos = padSpot(r.pads[1]).at;
    sim.player.pos.y = 0;
    run(sim, 0.2);
    expect(run(sim, 0.5, { moveX: 1 }).some((e) => e.type === 'turnStart')).toBe(false);
  });

  it("dying puts rooms you haven't got through back as they were, but not ones you have", () => {
    const sim = mission();
    const [a, b] = sim.rooms;
    applyTurn(a, padTurn(a.pads[0].normal));
    applyTurn(b, padTurn(b.pads[0].normal));
    sim.fired.add('outA');
    sim.player.pos = v3(0, -40, -26);
    run(sim, 3);
    expect(a.turns.length).toBe(1);
    expect(b.turns.length).toBe(0);
  });

  it("a got-through room stays put: its pads do nothing", () => {
    const sim = mission();
    sim.fired.add('outA');
    const r = sim.rooms[0];
    const { at, yaw } = padSpot(r.pads[0]);
    sim.player.pos = at;
    sim.player.yaw = yaw;
    run(sim, 0.2);
    expect(run(sim, 0.5, { moveZ: 1 }).some((e) => e.type === 'turnStart')).toBe(false);
  });

  it("room D's door starts on the west wall, at floor level, out over nothing", () => {
    const start = mid(holeBefore(doorway(ROOM_D, 'north'), ROOM_D.centre, D_TURNS));
    expect(start.x).toBeLessThan(ROOM_D.centre.x - ROOM_D.half);
    expect(start.y).toBeLessThan(ROOM_D.centre.y);
  });
});

describe('the outer works', () => {
  it('island to island: no gap past a double jump, none higher than one', () => {
    const pad = MISSION6.blocks.find((b) => b.min.z === 62)!;
    let last: Box = pad;
    for (const i of ISLANDS) {
      expect(last.min.z - i.max.z).toBeLessThanOrEqual(5);
      expect(i.max.y - last.max.y).toBeLessThan(2.5);
      last = i;
    }
  });

  it("the gap after them is too wide to jump, but the anchor over the buoy is in the Ray Line's reach", () => {
    const last = ISLANDS[ISLANDS.length - 1];
    expect(last.min.z - BUOY.max.z).toBeGreaterThan(7);
    const eye = v3(-3, last.max.y + 1.55, last.min.z + 1);
    expect(Math.hypot(OUTER_ANCHOR.x - eye.x, OUTER_ANCHOR.y - eye.y, OUTER_ANCHOR.z - eye.z)).toBeLessThan(LINE.range);
    expect(clearLine(eye, OUTER_ANCHOR, MISSION6.blocks)).toBe(true);
    expect(OUTER_ANCHOR.z).toBeGreaterThan(BUOY.min.z);
    expect(OUTER_ANCHOR.z).toBeLessThan(BUOY.max.z);
  });

  it('fired at it from the last island, the Ray Line puts you down on the buoy', () => {
    const sim = mission(['springBoots', 'rayLine']);
    const last = ISLANDS[ISLANDS.length - 1];
    sim.player.pos = v3(-1, last.max.y, last.min.z + 1);
    run(sim, 0.2);
    aimAt(sim, OUTER_ANCHOR);
    expect(run(sim, DT, { linePressed: true } as Partial<SimInput>).some((e) => e.type === 'lineFired' && !('miss' in e && e.miss))).toBe(true);
    run(sim, 3);
    expect(sim.player.pos.y).toBeCloseTo(BUOY.max.y, 1);
  });
});

describe('between the rooms: gravity bands', () => {
  it('a pulsing band: lit, then a flicker of warning, then dark, round again; only lit ones push', () => {
    const d = { box: { min: v3(-1, 0, -1), max: v3(1, 2, 1) }, push: v3(5, 0, 0), cycle: { on: 2, off: 2 } };
    expect(driftState(d, 0.5)).toBe('on');
    expect(driftState(d, 2.5)).toBe('off');
    expect(driftState(d, 4 - DRIFT.warn / 2)).toBe('warn');
    expect(driftState(d, 4.5)).toBe('on');
    expect(driftAt([d], v3(0, 0, 0), 0.5)).toBe(d);
    expect(driftAt([d], v3(0, 0, 0), 2.5)).toBeNull();
    expect(driftAt([d], v3(3, 0, 0), 0.5)).toBeNull();
    expect(driftState({ ...d, cycle: undefined }, 123)).toBe('on');
  });

  it('the sideways span has no rails: a lit band shoves you off it; a dark one does nothing', () => {
    const band = DRIFTS[0];
    const z = (band.box.min.z + band.box.max.z) / 2;
    const lit = mission();
    lit.player.pos = v3(0, 0, z);
    const ev = run(lit, 1);
    expect(ev.some((e) => e.type === 'drift')).toBe(true);
    expect(Math.abs(lit.player.pos.x)).toBeGreaterThan(3);
    expect(lit.player.pos.y).toBeLessThan(-1);
    const dark = mission();
    dark.time = band.cycle!.on + 0.1; // dark, and not flickering for a while yet
    dark.player.pos = v3(0, 0, z);
    run(dark, 1);
    expect(dark.player.pos.x).toBeCloseTo(0, 1);
    expect(dark.player.pos.y).toBeCloseTo(0, 1);
    expect(z).toBeLessThan(SPAN.z0);
    expect(z).toBeGreaterThan(SPAN.z1);
  });

  it('the walkway stops; walk off it into the lift and it takes you up onto the high span', () => {
    const sim = mission();
    sim.player.pos = v3(0, 0, LIFT.z0 + 4);
    sim.player.yaw = 0; // north
    run(sim, 0.2);
    let up = false;
    for (let t = 0; t < 5 && !up; t += DT) {
      sim.step({ ...idle, moveZ: 1 }, DT);
      sim.drain();
      up = sim.player.grounded && sim.player.pos.y > HIGH.y - 0.1 && sim.player.pos.z < HIGH.z0;
    }
    expect(up).toBe(true);
    // ...and not without it: no floor under its foot
    expect(MISSION6.blocks.some((b) => b.max.y <= 0.1 && b.min.z < LIFT.z0 - 0.5 && b.max.z > LIFT.z1 + 0.5 && b.min.x < 0 && b.max.x > 0)).toBe(false);
  });

  it('the stepping cubes are a jump apart, then a gap too wide that the Ray Line crosses to the buoy, then a step to the deck', () => {
    let last = CUBES[0].max.z + 1; // the walkway's end
    let lastTop = 0;
    for (const c of CUBES) {
      expect(last - c.max.z).toBeLessThanOrEqual(3);
      expect(c.max.y - lastTop).toBeLessThan(2.5);
      last = c.min.z;
      lastTop = c.max.y;
    }
    const end = CUBES[CUBES.length - 1];
    expect(end.min.z - CUBES_BUOY.max.z).toBeGreaterThan(7);
    const eye = v3((end.min.x + end.max.x) / 2, end.max.y + 1.55, end.min.z + 0.6);
    expect(Math.hypot(CUBES_ANCHOR.x - eye.x, CUBES_ANCHOR.y - eye.y, CUBES_ANCHOR.z - eye.z)).toBeLessThan(LINE.range);
    expect(clearLine(eye, CUBES_ANCHOR, MISSION6.blocks)).toBe(true);
    expect(CUBES_ANCHOR.z).toBeGreaterThan(CUBES_BUOY.min.z);
    expect(CUBES_ANCHOR.z).toBeLessThan(CUBES_BUOY.max.z);
    expect(CUBES_BUOY.min.z - DECK.z0).toBeLessThanOrEqual(2);
  });

  it('fired at it from the last cube, the Ray Line puts you down on the buoy', () => {
    const sim = mission(['springBoots', 'rayLine']);
    const end = CUBES[CUBES.length - 1];
    sim.player.pos = v3((end.min.x + end.max.x) / 2, end.max.y, end.min.z + 0.6);
    sim.time = 2.7; // the band over the cubes dark
    run(sim, 0.2);
    aimAt(sim, CUBES_ANCHOR);
    expect(run(sim, DT, { linePressed: true } as Partial<SimInput>).some((e) => e.type === 'lineFired' && !('miss' in e && e.miss))).toBe(true);
    run(sim, 3);
    expect(sim.player.pos.y).toBeCloseTo(CUBES_BUOY.max.y, 1);
  });

  it("the court's bands push you back the way you came", () => {
    const band = DRIFTS.find((d) => d.push.z > 0 && d.box.max.z <= COURT.z0)!;
    const sim = mission();
    sim.time = band.cycle!.at ?? 0;
    const z = (band.box.min.z + band.box.max.z) / 2;
    sim.player.pos = v3(0, 0, z);
    run(sim, 0.5);
    expect(sim.player.pos.z).toBeGreaterThan(z + 1);
    expect(z).toBeLessThan(COURT.z0);
  });

  it('every checkpoint between the rooms stands you on something', () => {
    for (const cp of MISSION6.checkpoints) {
      const p = cp.spawn;
      expect(MISSION6.blocks.some((b) => p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z && Math.abs(b.max.y - p.y) < 0.05)).toBe(true);
    }
  });
});

describe('NORMAL', () => {
  const FLOOR = ARENA.centre.y - ARENA.half;
  /** In its hall, past its intro. */
  function fight(tools: string[] = []) {
    const sim = mission(tools);
    sim.player.pos = v3(0, FLOOR, ARENA.centre.z + 3);
    let ev = run(sim, 0.1);
    expect(ev.find((e) => e.type === 'bossIntro')).toMatchObject({ name: 'NORMAL' });
    expect(ev.some((e) => e.type === 'restored' && e.group === 'seal')).toBe(true);
    ev = run(sim, sim.cinema ? NORMAL.cine.end + 0.1 : NORMAL.introTime + 0.1);
    expect(sim.boss!.mode).not.toBe('intro');
    return sim;
  }

  /** Starts it on one of its moves now (and holds its clock back from choosing another). */
  function force(sim: Sim, mode: 'idle' | 'volley' | 'wave' | 'slam') {
    const b = sim.boss!;
    b.mode = mode;
    b.t = 0;
    b.charge = 0;
    b.normal!.fired = false;
  }

  it("its hall doesn't turn: no switches, no turning room, a balcony round three sides with striped pillars up to it", () => {
    expect(MISSION6.rooms!.some((r) => r.id === ARENA.id)).toBe(false);
    expect(MISSION6.switches ?? []).toEqual([]);
    const blocks = hallBlocks(ARENA);
    const top = FLOOR + LEDGE.top;
    const pillars = blocks.filter((k) => k.grip);
    expect(pillars.length).toBe(6);
    for (const k of pillars) {
      expect(k.min.y).toBe(FLOOR);
      expect(k.max.y).toBe(top);
    }
    // Nothing up the east wall: that's where it goes
    expect(blocks.some((k) => k.min.y > FLOOR + 1 && k.max.x > ARENA.centre.x + ARENA.half - 2.5 && k.max.y < ARENA.centre.y + ARENA.half && !k.grip && k.max.x - k.min.x < 3 && k.min.x > ARENA.centre.x)).toBe(false);
  });

  it('the first time in, a cinematic: it points at each wall in turn, then at you; a retry goes straight in', () => {
    const sim = mission();
    sim.player.pos = v3(0, FLOOR, ARENA.centre.z + 3);
    run(sim, 0.1);
    expect(sim.cinema).toBe(true);
    const b = sim.boss!;
    const aims: Vec3[] = [];
    const C = NORMAL.cine;
    const each = (C.sweep[1] - C.sweep[0]) / 4;
    run(sim, C.sweep[0] - 0.1 + each / 2);
    for (let i = 0; i < 4; i++) {
      aims.push({ ...b.normal!.aim });
      run(sim, each);
    }
    expect(aims).toEqual(CINE_WALLS);
    run(sim, C.end - b.t + 0.1);
    expect(sim.cinema).toBe(false);
    expect(b.mode).not.toBe('intro');
    sim.hurt(100, null, true);
    run(sim, 2.5);
    sim.player.pos = v3(0, FLOOR, ARENA.centre.z + 3);
    run(sim, 0.1);
    expect(sim.cinema).toBe(false);
  });

  it('on its feet, shots glance off it', () => {
    const sim = fight();
    const b = sim.boss!;
    expect(damageBoss(b, 4, 'buster', normalCentre(b))).toBe('deflected');
    expect(b.hp).toBe(NORMAL.hp);
  });

  it('a band: it points along a strip through you; after the warning, you are dragged along it into the wall, and it hurts', () => {
    const sim = fight();
    const b = sim.boss!;
    b.pos = v3(0, FLOOR, ARENA.centre.z - 4);
    sim.player.pos = v3(0, FLOOR, ARENA.centre.z + 2);
    const hp = sim.hp;
    force(sim, 'wave');
    let ev = run(sim, 0.05);
    const band = ev.find((e) => e.type === 'normalBand');
    expect(band).toMatchObject({ dir: { x: 0, y: 0, z: 1 }, up: false });
    expect(b.normal!.aim).toEqual({ x: 0, y: 0, z: 1 });
    // The warning: nothing moves you
    ev = run(sim, NORMAL.bandWarn[0] - 0.1);
    expect(sim.player.pos.z).toBeCloseTo(ARENA.centre.z + 2, 1);
    ev = run(sim, NORMAL.bandPull);
    expect(ev.some((e) => e.type === 'normalPull')).toBe(true);
    expect(sim.player.pos.z).toBeGreaterThan(ARENA.centre.z + ARENA.half - 1.5);
    expect(sim.hp).toBe(hp - NORMAL.bandDamage);
  });

  it('step out of the strip before it pulls and it does nothing to you', () => {
    const sim = fight();
    const b = sim.boss!;
    b.pos = v3(0, FLOOR, ARENA.centre.z - 4);
    sim.player.pos = v3(0, FLOOR, ARENA.centre.z + 2);
    const hp = sim.hp;
    force(sim, 'wave');
    run(sim, 0.05);
    sim.player.pos = v3(NORMAL.bandWidth / 2 + 1, FLOOR, ARENA.centre.z + 2);
    run(sim, NORMAL.bandWarn[0] + NORMAL.bandPull);
    expect(sim.player.pos.z).toBeCloseTo(ARENA.centre.z + 2, 1);
    expect(sim.hp).toBe(hp);
  });

  it('a slam: its base glows, it hops and comes down, the floor ripples out (jump it), and it is stuck, its core open', () => {
    const sim = fight();
    const b = sim.boss!;
    b.pos = v3(0, FLOOR, ARENA.centre.z - 4);
    sim.player.pos = v3(0, FLOOR, ARENA.centre.z + 4);
    const hp = sim.hp;
    force(sim, 'slam');
    run(sim, NORMAL.slamWind * 0.5);
    expect(b.charge).toBeGreaterThan(0.4);
    expect(b.pos.y).toBe(FLOOR);
    run(sim, NORMAL.slamWind * 0.5 + NORMAL.slamHop / 2);
    expect(b.pos.y).toBeGreaterThan(FLOOR + NORMAL.slamHeight * 0.9);
    const ev = run(sim, NORMAL.slamHop / 2 + 0.05);
    expect(ev.some((e) => e.type === 'normalSlam')).toBe(true);
    expect(b.mode).toBe('stuck');
    expect(damageBoss(b, 4, 'buster', normalCentre(b))).toBe('deflected'); // (still armoured: it's the core you want)
    run(sim, 8 / NORMAL.waveSpeed + 0.1);
    expect(sim.hp).toBe(hp - NORMAL.waveDamage);
  });

  it('shoot the core while it is stuck: it topples, and while it is down, shots get in; then it gets up', () => {
    const sim = fight();
    const b = sim.boss!;
    b.pos = v3(0, FLOOR, ARENA.centre.z - 4);
    sim.player.pos = v3(0, FLOOR, ARENA.centre.z + 4);
    force(sim, 'slam');
    run(sim, NORMAL.slamWind + NORMAL.slamHop + 0.05);
    expect(b.mode).toBe('stuck');
    aimAt(sim, normalCore(b));
    let ev = run(sim, 0.5, { fireHeld: true, firePressed: true });
    expect(ev.some((e) => e.type === 'normalToppled')).toBe(true);
    expect(b.mode).toBe('dazed');
    expect(normalOpen(b)).toBe(true);
    const before = b.hp;
    expect(damageBoss(b, 4, 'buster', normalCentre(b))).toBe('hit');
    expect(b.hp).toBeLessThan(before);
    ev = run(sim, NORMAL.toppled + 0.1);
    expect(ev.some((e) => e.type === 'normalRighted')).toBe(true);
    expect(b.normal!.up).toEqual({ x: 0, y: 1, z: 0 });
    expect(normalOpen(b)).toBe(false);
  });

  it('left alone, its core closes again', () => {
    const sim = fight();
    const b = sim.boss!;
    force(sim, 'slam');
    run(sim, NORMAL.slamWind + NORMAL.slamHop + 0.05);
    expect(coreOpen(b)).toBe(true);
    const ev = run(sim, NORMAL.stuck + 0.05);
    expect(ev.some((e) => e.type === 'normalClosed')).toBe(true);
    expect(coreOpen(b)).toBe(false);
  });

  it('it slams every few attacks, and fires volleys and points bands between', () => {
    const sim = fight();
    const ev = run(sim, 14);
    const kinds = ev.filter((e) => e.type === 'normalSlam' || e.type === 'normalBand' || e.type === 'normalVolley').map((e) => e.type);
    expect(kinds.filter((k) => k === 'normalSlam').length).toBeGreaterThanOrEqual(1);
    expect(kinds.filter((k) => k !== 'normalSlam').length).toBeGreaterThanOrEqual(2);
  });

  it('half beaten: up the east wall, and the Gravity Boots fall out of it; walk over them and they are yours', () => {
    const sim = fight();
    const b = sim.boss!;
    b.mode = 'dazed';
    b.t = 0;
    b.normal!.up = { x: 1, y: 0, z: 0 };
    b.hp = NORMAL.hp / 2 + 0.1;
    damageBoss(b, 4, 'buster', normalCentre(b));
    let ev = run(sim, 0.05);
    const phase = ev.find((e) => e.type === 'normalPhase');
    expect(phase).toBeDefined();
    expect(sim.boots).toMatchObject({ x: ARENA.centre.x, y: FLOOR, z: ARENA.centre.z });
    ev = run(sim, NORMAL.rise);
    expect(ev.some((e) => e.type === 'normalPerched')).toBe(true);
    expect(b.pos).toEqual(perchSpot(ARENA));
    expect(b.normal!.up).toEqual({ x: -1, y: 0, z: 0 });
    expect(sim.tools.has('gravityBoots')).toBe(false);
    sim.player.pos = { ...sim.boots! };
    ev = run(sim, 0.05);
    expect(ev.find((e) => e.type === 'bootsGot')).toBeDefined();
    expect(sim.tools.has('gravityBoots')).toBe(true);
    expect(sim.boots).toBeNull();
  });

  /** Half beaten, clamped on the east wall. */
  function perched(tools: string[] = []) {
    const sim = fight(tools);
    const b = sim.boss!;
    b.hp = NORMAL.hp / 2;
    run(sim, NORMAL.rise + 0.1);
    expect(b.normal!.phase).toBe(2);
    expect(b.pos).toEqual(perchSpot(ARENA));
    return sim;
  }

  it('on the wall, its front is armour: from the floor, shots glance off; from a balcony above it, they get in', () => {
    const sim = perched(['gravityBoots']);
    const b = sim.boss!;
    sim.player.pos = v3(0, FLOOR, ARENA.centre.z);
    run(sim, 0.05);
    expect(normalOpen(b)).toBe(false);
    expect(damageBoss(b, 4, 'buster', normalCentre(b))).toBe('deflected');
    sim.player.pos = v3(ARENA.centre.x - ARENA.half + 1, FLOOR + LEDGE.top, ARENA.centre.z);
    run(sim, 0.05);
    expect(normalOpen(b)).toBe(true);
    expect(damageBoss(b, 4, 'buster', normalCentre(b))).toBe('hit');
  });

  it('with the Boots, walk into a striped pillar and you climb it, up onto the balcony', () => {
    const sim = perched(['gravityBoots']);
    const b = sim.boss!;
    b.mode = 'dormant'; // (holding it still)
    const x0 = ARENA.centre.x - ARENA.half + LEDGE.depth;
    sim.player.pos = v3(x0 + 0.5, FLOOR, ARENA.centre.z - 6);
    sim.player.yaw = Math.PI / 2; // facing -x, the west wall
    run(sim, 4, { moveZ: 1 });
    expect(sim.player.pos.y).toBeGreaterThan(FLOOR + LEDGE.top - 0.05);
    expect(sim.player.grounded).toBe(true);
  });

  it("up on a balcony, its band runs along it and pulls you off (into the hall)", () => {
    const sim = perched(['gravityBoots']);
    const b = sim.boss!;
    const x = ARENA.centre.x - ARENA.half + 1;
    sim.player.pos = v3(x, FLOOR + LEDGE.top, ARENA.centre.z);
    force(sim, 'wave');
    const ev = run(sim, 0.05);
    expect(ev.find((e) => e.type === 'normalBand')).toMatchObject({ dir: { x: 1, y: 0, z: 0 }, up: true });
    run(sim, NORMAL.bandWarn[1] + 0.5);
    expect(sim.player.pos.x).toBeGreaterThan(ARENA.centre.x - ARENA.half + LEDGE.depth + 0.3);
    void b;
  });

  it('beaten, it falls off the wall, and it gives the Gravity Boots (if you never picked them up)', () => {
    const sim = perched();
    const b = sim.boss!;
    sim.boots = null;
    sim.player.pos = v3(ARENA.centre.x - ARENA.half + 1, FLOOR + LEDGE.top, ARENA.centre.z);
    run(sim, 0.05);
    b.hp = 0.1;
    expect(damageBoss(b, 4, 'buster', normalCentre(b))).toBe('killed');
    const ev = run(sim, NORMAL.dyingTime + 0.5);
    expect(b.pos.y).toBe(FLOOR);
    expect(ev.find((e) => e.type === 'toolGot')).toMatchObject({ id: 'gravityBoots' });
    expect(TOOLS.gravityBoots.name).toBe('GRAVITY BOOTS');
  });
});

describe('the Gravity Boots', () => {
  const wall: Block = { kind: 'wall', grip: true, min: v3(-5, 0, -2), max: v3(5, 6, -1) };
  const ceiling: Block = { kind: 'wall', grip: true, min: v3(-5, 3, -5), max: v3(5, 4, 5) };

  it('walking into a grip wall, you climb it', () => {
    const p = createPlayer(v3(0, 0, -0.64), 0);
    p.grounded = true;
    expect(gripStep(p, { moveX: 0, moveZ: 1, jumpHeld: false }, DT, [wall])).toBe('climb');
    expect(p.vel.y).toBeGreaterThan(BOOTS.climb);
    // Not a grip wall: nothing
    expect(gripStep(createPlayer(v3(0, 0, -0.64), 0), { moveX: 0, moveZ: 1, jumpHeld: false }, DT, [{ ...wall, grip: false }])).toBe(null);
  });

  it('jump up under a grip ceiling and hold jump: you hang there', () => {
    const p = createPlayer(v3(0, 3 - 1.71, 0), 0);
    expect(gripStep(p, { moveX: 0, moveZ: 1, jumpHeld: true }, DT, [ceiling])).toBe('hang');
    expect(p.vel.z).toBeLessThan(0); // and you can move along under it
    expect(gripStep(createPlayer(v3(0, 3 - 1.71, 0), 0), { moveX: 0, moveZ: 0, jumpHeld: false }, DT, [ceiling])).toBe(null);
  });

  it('in the sim, a grip wall takes you up it', () => {
    const sim = new Sim({ ...MISSION6, blocks: [...MISSION6.blocks, { ...wall, min: v3(-3, 0, 6), max: v3(3, 5, 7) }], enemies: [], boss: null }, () => 0.5, [], { tools: ['gravityBoots'] });
    sim.player.pos = v3(0, 0, 5);
    sim.player.yaw = Math.PI; // facing +Z, at the wall
    run(sim, 0.5, { moveZ: 1 });
    expect(sim.player.pos.y).toBeGreaterThan(1.5);
  });
});

describe("CULL's new machines", () => {
  const floor: Box = { min: v3(-20, -1, -20), max: v3(20, 0, 20) };
  const ctx = (target: Vec3, solids: Box[] = [floor]) => ({ target, solids, time: 0, killY: -10, rng: () => 0.5 });

  it('a sentry winds up, then fires a burst of three', () => {
    const e = createEnemy({ kind: 'sentry', pos: v3(0, 0.6, 0) });
    let shots = 0;
    for (let i = 0; i < Math.round((SENTRY.firstShot + SENTRY.telegraph + 0.6) / DT); i++) if (stepEnemy(e, DT, ctx(v3(0, 1.1, -10)))) shots++;
    expect(shots).toBe(3);
  });

  it('a rammer charges, and a wall stuns it (double damage then)', () => {
    const wallBox: Box = { min: v3(-5, 0, -8), max: v3(5, 3, -7) };
    const e = createEnemy({ kind: 'rammer', pos: v3(0, 0.6, 0) });
    let charged = false;
    for (let i = 0; i < 4 / DT; i++) {
      stepEnemy(e, DT, ctx(v3(0, 1.1, -6), [floor, wallBox]));
      if (e.state === 'charge') charged = true;
      if (e.state === 'stunned') break;
    }
    expect(charged).toBe(true);
    expect(e.state).toBe('stunned');
    damageEnemy(e, 1);
    expect(e.hp).toBe(RAMMER.hp - 2);
  });

  it('a mine drifts at you, then goes off', () => {
    const e = createEnemy({ kind: 'mine', pos: v3(0, 1, -8) });
    for (let i = 0; i < 6 / DT && e.alive; i++) stepEnemy(e, DT, ctx(v3(0, 1.1, 0)));
    expect(e.alive).toBe(false);
    expect(e.boom).toBe(true);
    // Shot, it goes off too
    const f = createEnemy({ kind: 'mine', pos: v3(0, 1, -8) });
    damageEnemy(f, MINE.hp);
    expect(f.boom).toBe(true);
  });

  it('turn up in the earlier missions too, and the missions run with them in', () => {
    for (const level of [MISSION2, MISSION4, MISSION5]) {
      const kinds = new Set(level.enemies.map((e) => e.kind));
      expect([...kinds].filter((k) => k === 'sentry' || k === 'rammer' || k === 'mine').length).toBeGreaterThanOrEqual(2);
      const sim = new Sim(level, () => 0.5, [], { tools: ['springBoots'] });
      run(sim, 3);
      // Grounded machines stand on the ground (not fallen out of the world)
      for (const e of sim.enemies) if ((e.kind === 'sentry' || e.kind === 'rammer') && !e.waiting) expect(e.alive).toBe(true);
    }
  });

  it('in the sim, a mine going off near you hurts', () => {
    const sim = mission();
    const m = sim.enemies.find((e) => e.kind === 'mine' && e.pos.z < 10)!; // (one over the walkways: the outer works' is over the void)
    m.alive = true;
    sim.player.pos = { x: m.pos.x, y: 0, z: m.pos.z + 1.5 };
    const ev = run(sim, MINE.fuse + 0.5);
    expect(ev.some((e) => e.type === 'mineBoom')).toBe(true);
    expect(sim.hp).toBeLessThan(28);
  });
});

describe('the fortress', () => {
  it('has NORMAL, its four pad rooms, and lines for every trigger', () => {
    expect(MISSION6.boss?.kind).toBe('normal');
    expect(MISSION6.rooms!.length).toBe(4);
    for (const t of MISSION6.triggers!) expect(LINES[t.id]).toBeDefined();
    expect(NOTES[MISSION6.notes![0].id]).toBeDefined();
  });
});

describe('the longer way', () => {
  /** Run north (yaw 0) from z, and jump at the edge `edge`: double jump at the top. Where you end up. */
  const leap = (sim: Sim, from: number, edge: number) => {
    sim.player.pos = v3(0, 0, from);
    sim.player.yaw = 0;
    run(sim, 0.1);
    for (let t = 0; t < 3 && sim.player.pos.z > edge + 0.3; t += DT) run(sim, DT, { moveZ: 1 });
    run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
    run(sim, 0.3, { moveZ: 1, jumpHeld: true });
    run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
    for (let t = 0; t < 3 && !sim.player.grounded && sim.player.pos.y > -6; t += DT) run(sim, DT, { moveZ: 1, jumpHeld: true });
    return sim.player.pos;
  };
  const bandOver = (z: number) => DRIFTS.find((d) => d.push.z < 0 && d.box.min.z < z && d.box.max.z > z)!;
  /** The sim's clock at the start of a band's lit part (or its dark part). */
  const at = (d: (typeof DRIFTS)[number], lit: boolean) => {
    const { on, off, at: a = 0 } = d.cycle!;
    const p = on + off;
    return ((((lit ? 0 : on + 0.02) - a) % p) + p) % p + p;
  };

  it("the long jump: each gap's too wide for a double jump; jump into its band while it's lit and it throws you over", () => {
    for (const g of LEAPS) {
      const band = bandOver((g.from + g.to) / 2);
      expect(band.push.z).toBe(-FLING);
      const dark = mission(['springBoots']);
      dark.time = at(band, false);
      expect(leap(dark, g.from + 2.5, g.from).y).toBeLessThan(-1); // short, and falling
      const lit = mission(['springBoots']);
      lit.time = at(band, true) - 0.3; // (lit by the time you're over the edge)
      const p = leap(lit, g.from + 2.5, g.from);
      expect(p.y).toBeCloseTo(0, 1);
      expect(p.z).toBeLessThan(g.to);
    }
  });

  it('the gallery: roofed, windows both sides, gun towers outside that can see in; the hole in its floor is a jump, shoved back while its band is lit', () => {
    const roofed = (z: number) => MISSION6.blocks.some((b) => b.min.y >= GALLERY.roof - 0.01 && b.min.z <= z && b.max.z >= z && b.min.x <= 0 && b.max.x >= 0);
    for (let z = GALLERY.z1 + 1; z < GALLERY.z0; z += 3) expect(roofed(z)).toBe(true);
    // Each tower sees in, through a window, to the middle of the gallery opposite it
    for (const [x, z] of GALLERY_TOWERS) {
      const eye = v3(x, 2, z), you = v3(0, 1.2, z + (z === -162 ? -2 : 1));
      expect(MISSION6.enemies.some((e) => e.kind === 'sentry' && Math.abs(e.pos.x - x) < 0.1 && Math.abs(e.pos.z - z) < 0.1)).toBe(true);
      expect(clearLine(eye, you, MISSION6.blocks.filter((b) => b.kind !== 'platform'))).toBe(true);
    }
    const band = DRIFTS.find((d) => d.push.z > 0 && d.box.max.z > GALLERY.z1 && d.box.min.z < GALLERY.z0)!;
    const dark = mission();
    dark.time = at(band, false);
    expect(leap(dark, GALLERY.hole.from + 2.5, GALLERY.hole.from).z).toBeLessThan(GALLERY.hole.to);
    expect(dark.player.pos.y).toBeCloseTo(0, 1);
    const lit = mission();
    lit.time = at(band, true) - 0.5; // (it comes on just as you jump: lit while you're getting there, it slows you)
    const back = leap(lit, GALLERY.hole.from + 2.5, GALLERY.hole.from);
    expect(back.z > GALLERY.hole.from - 0.7 || back.y < -1).toBe(true); // shoved back: onto the near side (its striped lip), or into the hole
  });

  it('the stack: step off into a lift while it is lit and it takes you up onto the platform; on the top one, onto it; then down to the court', () => {
    const sim = mission();
    const [l0, l1] = STACK.lifts;
    const b0 = DRIFTS.find((d) => d.push.y > 0 && d.box.min.z === l0.z1)!;
    sim.time = at(b0, true);
    sim.player.pos = v3(0, 0, l0.z0 + 2);
    sim.player.yaw = 0;
    run(sim, 0.1);
    run(sim, 0.35, { moveZ: 1 }); // in
    run(sim, 0.9); // up
    expect(sim.player.pos.y).toBeGreaterThan(STACK.first.y);
    run(sim, 0.6, { moveZ: 1 }); // and on
    run(sim, 0.6);
    expect(sim.player.pos.y).toBeCloseTo(STACK.first.y, 1);
    // The second: from the first platform
    const b1 = DRIFTS.find((d) => d.push.y > 0 && d.box.min.z === l1.z1)!;
    sim.player.pos = v3(0, STACK.first.y, l1.z0 + 2);
    sim.time = at(b1, true);
    run(sim, 0.4, { moveZ: 1 });
    run(sim, 1.1);
    run(sim, 0.6, { moveZ: 1 });
    run(sim, 0.6);
    expect(sim.player.pos.y).toBeCloseTo(STACK.top.y, 1);
    // Dark, it lets you sink: but it's on again before you're gone
    const s2 = mission();
    s2.time = at(b0, false);
    s2.player.pos = v3(0, 3, (l0.z0 + l0.z1) / 2);
    const ev = run(s2, 3);
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    expect(s2.player.pos.y).toBeGreaterThan(-28);
    // Off the top platform's end, down the step to the court
    const s3 = mission();
    s3.player.pos = v3(-2, STACK.top.y, STACK.top.z1 + 1);
    s3.player.yaw = 0;
    run(s3, 1.6, { moveZ: 1 });
    run(s3, 0.5);
    expect(s3.player.pos.y).toBeCloseTo(0, 1);
    expect(s3.player.pos.z).toBeLessThan(COURT.z0);
  });

  it('is longer: about 400 m from the drop ship to NORMAL, eleven checkpoints, lines for each new stretch', () => {
    expect(MISSION6.spawn.z - ARENA.centre.z).toBeGreaterThan(395);
    expect(MISSION6.checkpoints.length).toBe(11);
    for (const id of ['outA', 'outC', 'outD', 'span', 'cubes', 'court']) expect(LINES[id]?.length).toBeGreaterThan(0);
  });
});
