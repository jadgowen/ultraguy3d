// Mission 6: NORMAL's fortress. Rooms that turn (the maths, and that each one can be got through), being
// carried round, NORMAL (only hurt off its feet), the Gravity Boots, and CULL's new machines.
import { describe, expect, it } from 'vitest';
import { damageBoss } from '../src/game/boss';
import { type Box, type Vec3, v3 } from '../src/game/collision';
import { MINE, RAMMER, SENTRY, createEnemy, damageEnemy, stepEnemy } from '../src/game/enemies';
import { NORMAL, normalCentre } from '../src/game/normal';
import { type SimInput, Sim } from '../src/game/sim';
import { TOOLS } from '../src/game/tools';
import { TURN, applyTurn, holeBefore, quarterBox, shellBoxes } from '../src/game/turn';
import { BOOTS, gripStep } from '../src/game/boots';
import { createPlayer } from '../src/game/player';
import type { Block } from '../src/game/level';
import { MISSION2 } from '../src/levels/mission2';
import { MISSION4 } from '../src/levels/mission4';
import { MISSION5 } from '../src/levels/mission5';
import { ARENA, BUOY, ISLANDS, MISSION6, OUTER_ANCHOR, ROOM_A, ROOM_D, SOLUTIONS, doorway } from '../src/levels/mission6';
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

  for (const id of ['a', 'b', 'c', 'd']) {
    it(`room ${id.toUpperCase()}: its way out starts in the wrong place, and its turns bring it to the far door`, () => {
      const sim = mission();
      const r = sim.rooms.find((k) => k.spec.id === id)!;
      const exit = mid(doorway(r.spec, 'north'));
      expect(solidAt(r.boxes, exit)).toBe(true);
      for (const t of SOLUTIONS[id]) applyTurn(r, t);
      expect(solidAt(r.boxes, exit)).toBe(false);
      // ...with floor under it, and a walkway beyond
      expect(solidAt(r.boxes, { x: 0, y: -0.5, z: r.spec.centre.z - 3 })).toBe(true);
      expect(solidAt(sim.solids, { x: 0, y: -0.5, z: exit.z - 2 })).toBe(true);
    });
  }

  it("each room's switches are enough to solve it", () => {
    for (const id of ['a', 'b', 'c', 'd']) {
      const sim = mission();
      const r = sim.rooms.find((k) => k.spec.id === id)!;
      for (const t of SOLUTIONS[id]) expect(r.switches.some((s) => s.spec.axis === t.axis && s.spec.dir === t.dir)).toBe(true);
    }
  });

  it('shooting a switch turns the room, carries you round with it, and you land on the new floor', () => {
    const sim = mission();
    const r = sim.rooms[0];
    sim.player.pos = v3(2, 0, ROOM_A.centre.z + 2);
    run(sim, 0.3);
    aimAt(sim, r.switches[0].pos);
    let ev = run(sim, 0.4, { firePressed: true });
    expect(ev.some((e) => e.type === 'switchHit')).toBe(true);
    expect(ev.find((e) => e.type === 'turnStart')).toMatchObject({ room: 'a', byYou: true });
    ev = run(sim, TURN.time + 1.5);
    expect(ev.some((e) => e.type === 'turnEnd')).toBe(true);
    expect(r.turns).toEqual([{ axis: 'x', dir: -1 }]);
    expect(sim.player.grounded).toBe(true);
    expect(sim.player.pos.y).toBeCloseTo(0, 1);
    expect(Math.abs(sim.player.pos.z - ROOM_A.centre.z)).toBeLessThan(ROOM_A.half);
    expect(sim.hp).toBe(28);
  });

  it("dying puts rooms you haven't got through back as they were, but not ones you have", () => {
    const sim = mission();
    const [a, b] = sim.rooms;
    applyTurn(a, SOLUTIONS.a[0]);
    applyTurn(b, SOLUTIONS.b[0]);
    sim.fired.add('outA');
    sim.player.pos = v3(0, -40, -26);
    run(sim, 3);
    expect(a.turns.length).toBe(1);
    expect(b.turns.length).toBe(0);
  });

  it('a got-through room stays put: its switches do nothing', () => {
    const sim = mission();
    sim.fired.add('outA');
    expect(sim.turnRoom(sim.rooms[0], { axis: 'x', dir: 1 }, true)).toBe(false);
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

  it("room D's decoy switch turns it a way the solution doesn't", () => {
    const sim = mission();
    const r = sim.rooms.find((k) => k.spec.id === 'd')!;
    expect(r.switches.length).toBe(3);
    expect(r.switches.some((s) => !SOLUTIONS.d.some((t) => t.axis === s.spec.axis && t.dir === s.spec.dir))).toBe(true);
    // Its way out starts high on the east wall: not in the floor (you'd fall out), not the way in
    const start = mid(holeBefore(doorway(ROOM_D, 'north'), ROOM_D.centre, SOLUTIONS.d));
    expect(start.x).toBeGreaterThan(ROOM_D.centre.x + ROOM_D.half);
    expect(start.y).toBeGreaterThan(ROOM_D.centre.y);
  });
});

describe('NORMAL', () => {
  /** In its room, past its intro. */
  function fight() {
    const sim = mission();
    sim.player.pos = v3(0, 0, ARENA.centre.z + 3);
    let ev = run(sim, 0.1);
    expect(ev.find((e) => e.type === 'bossIntro')).toMatchObject({ name: 'NORMAL' });
    expect(ev.some((e) => e.type === 'restored' && e.group === 'seal')).toBe(true);
    ev = run(sim, NORMAL.introTime);
    return sim;
  }

  it('on its feet, shots glance off it', () => {
    const sim = fight();
    const b = sim.boss!;
    expect(damageBoss(b, 4, 'buster', normalCentre(b))).toBe('deflected');
    expect(b.hp).toBe(NORMAL.hp);
  });

  it('turn the room under it with a switch: thrown off its feet, it can be hurt', () => {
    const sim = fight();
    const b = sim.boss!;
    const arena = sim.rooms.find((r) => r.spec.id === 'arena')!;
    aimAt(sim, arena.switches[0].pos);
    run(sim, 0.4, { firePressed: true });
    run(sim, TURN.time + 0.1);
    expect(arena.turns.length).toBe(1);
    expect(b.mode).toBe('dazed');
    expect(b.pos.y).toBeCloseTo(0, 3); // on the new floor
    expect(damageBoss(b, 2, 'buster', normalCentre(b))).toBe('hit');
    run(sim, NORMAL.dazed + 0.1);
    expect(b.mode).not.toBe('dazed');
  });

  it('its spikes come up under you', () => {
    const sim = fight();
    const b = sim.boss!;
    b.normal!.spikes.push({ pos: { ...sim.player.pos }, warn: 0.1, up: 0, hit: false });
    const hp = sim.hp;
    const ev = run(sim, 0.3);
    expect(ev.some((e) => e.type === 'spikes')).toBe(true);
    expect(sim.hp).toBeLessThan(hp);
  });

  it('at half health it turns the room itself (and is ready for it)', () => {
    const sim = fight();
    const b = sim.boss!;
    b.hp = NORMAL.hp / 2;
    b.normal!.turnT = 0.01;
    b.mode = 'idle';
    b.t = 0;
    const ev = run(sim, TURN.time + 0.3);
    expect(ev.find((e) => e.type === 'turnStart')).toMatchObject({ byYou: false });
    expect(b.mode).not.toBe('dazed');
  });

  it('beaten, it gives the Gravity Boots', () => {
    const sim = fight();
    const b = sim.boss!;
    b.mode = 'dazed';
    b.t = 0;
    b.hp = 1;
    damageBoss(b, 1, 'buster', normalCentre(b));
    const ev = run(sim, NORMAL.dyingTime + 0.5);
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
  it('has NORMAL, its rooms and switches, and lines for every trigger', () => {
    expect(MISSION6.boss?.kind).toBe('normal');
    expect(MISSION6.rooms!.length).toBe(5);
    for (const t of MISSION6.triggers!) expect(LINES[t.id]).toBeDefined();
    expect(NOTES[MISSION6.notes![0].id]).toBeDefined();
  });
});
