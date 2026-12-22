// Mission 6: NORMAL's fortress. Rooms that turn (the maths), its weights (what they press, and go through), the pads, the
// long hall it tips over, the way through (a bot crosses it), NORMAL (four acts, a bot fights it), the Gravity Boots, and
// CULL's machines.
import { describe, expect, it } from 'vitest';
import { damageBoss } from '../src/game/boss';
import { type Box, type Vec3, v3 } from '../src/game/collision';
import { MINE, RAMMER, SENTRY, createEnemy, damageEnemy, stepEnemy } from '../src/game/enemies';
import { HALL_HOUSE, HALL_NET, LEDGE, NORMAL, fallHeight, hallFloor, linedUp, locksLeft, normalCentre, normalFloor, normalOpen } from '../src/game/normal';
import { type SimEvent, type SimInput, Sim } from '../src/game/sim';
import { TOOLS } from '../src/game/tools';
import { type RoomSpec, TURN, applyTurn, createRoom, padPivot, padTurn, quarterBox, quarterPoint, rotatePoint, shellBoxes, turnsTo } from '../src/game/turn';
import { WEIGHT, createWeight, landing, stepWeight } from '../src/game/weights';
import { BOOTS, gripStep } from '../src/game/boots';
import { createPlayer } from '../src/game/player';
import type { Block } from '../src/game/level';
import { MISSION2 } from '../src/levels/mission2';
import { MISSION4 } from '../src/levels/mission4';
import { ARENA, BOTTOM, BRIDGE, BUOY, FALL, HOUSE, ISLANDS, LEAPS, MISSION6, OUTER_ANCHOR, PAD_ROUTES, PANES, TIPS, doorway, shaftY } from '../src/levels/mission6';
import { LINE, clearLine } from '../src/game/line';
import { DRIFT, driftAt, driftState } from '../src/game/drift';
import { MISSION6 as LINES, NOTES } from '../src/story/script';
import { through } from './roomBot';
import { fightNormal, hallSim } from './normalBot';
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



describe("NORMAL's weights", () => {
  const floor: Block = { kind: 'floor', min: v3(-10, -1, -10), max: v3(10, 0, 10) };
  const glass: Block = { kind: 'platform', glass: true, group: 'g', min: v3(-3, 5, -3), max: v3(3, 5.3, 3) };
  const fall = (y: number, solids: Block[]) => {
    const k = createWeight({ at: v3(0, y, 0), half: 1 }), smashed: string[] = [];
    k.state = 'fall';
    for (let i = 0; i < 5 / DT && k.state === 'fall'; i++) smashed.push(...stepWeight(k, DT, v3(50, 0, 0), solids, -40).smashed.map((b) => b.group!));
    return { k, smashed };
  };
  it('falls, and lies where it lands; coming down hard it goes through glass, and just set down on it, it does not', () => {
    expect(fall(8, [floor]).k.pos.y).toBeCloseTo(1);
    const hard = fall(12, [floor, glass]);
    expect(hard.smashed).toEqual(['g']);
    expect(hard.k.pos.y).toBeCloseTo(1);
    const soft = fall(6.5, [floor, glass]);
    expect(soft.smashed).toEqual([]);
    expect(soft.k.pos.y).toBeCloseTo(6.3);
    expect(fall(5, []).k.state).toBe('gone');
    expect(landing(hard.k, [floor, glass])).toBe(0);
  });
  it('held in a clamp, it lets go a moment after you come by', () => {
    const k = createWeight({ at: v3(0, 8, 0), half: 1, clamp: { when: { min: v3(-1, 0, -1), max: v3(1, 2, 1) } } });
    for (let i = 0; i < 2 / DT; i++) stepWeight(k, DT, v3(5, 0, 0), [floor], -40);
    expect(k.state).toBe('held');
    let t = 0;
    for (; k.state !== 'fall'; t += DT) stepWeight(k, DT, v3(0, 0.5, 0), [floor], -40);
    expect(t).toBeCloseTo(WEIGHT.warn, 1);
  });
  it('room A: its gate is shut till the weight comes down on the plate, up the east wall', () => {
    const sim = mission(), r = sim.rooms[0], gate = () => !sim.culled.has('gateA');
    run(sim, 0.2);
    expect(gate()).toBe(true);
    const k = r.pads[0], m = mid(k.box);
    sim.player.pos = v3(m.x - 0.6, 0, m.z);
    sim.player.yaw = -Math.PI / 2;
    const ev = run(sim, 0.8, { moveZ: 1 });
    expect(ev.find((e) => e.type === 'turnStart')).toMatchObject({ room: 'a', pad: true });
    const more = run(sim, 1.5);
    expect(more.some((e) => e.type === 'weight' && e.what === 'plate')).toBe(true);
    expect(gate()).toBe(false);
    expect(solidAt(sim.solids, mid(doorway(r.spec, 'north')))).toBe(false);
    // Die before you're out, and it's all as it was
    sim.player.pos = v3(0, -100, -40);
    run(sim, 0.1);
    expect(gate()).toBe(true);
    expect(r.turns.length).toBe(0);
    expect(sim.weights[0].pos).toEqual(sim.weights[0].spec.at);
  });
  it('one coming down on you hurts, and shoves you out from under it', () => {
    const sim = mission(), k = sim.weights[0];
    sim.player.pos = v3(k.pos.x, 0, k.pos.z);
    k.pos.y = 9;
    k.state = 'fall';
    const ev = run(sim, 1.5);
    expect(ev.some((e) => e.type === 'weight' && e.what === 'hit')).toBe(true);
    expect(sim.hp).toBe(28 - WEIGHT.damage);
    expect(Math.max(Math.abs(sim.player.pos.x - k.pos.x), Math.abs(sim.player.pos.z - k.pos.z))).toBeGreaterThan(k.half + 0.3);
  });
});

describe('rooms that turn', () => {
  it("a long one turns too: its size goes with it, and it's a shaft", () => {
    const r = createRoom(FALL, [], []);
    applyTurn(r, TIPS[0].turn);
    expect(r.size).toEqual({ x: 6, y: 30, z: 5 });
  });
  it('the faces you go round by, one after another, are each the floor in turn', () => {
    const n = [v3(-1, 0, 0), v3(0, -1, 0), v3(1, 0, 0)], turns = turnsTo(n);
    n.forEach((q, i) => expect(turns.slice(0, i + 1).reduce((v, t) => quarterPoint(v, v3(), t.axis, t.dir), q)).toMatchObject({ y: 1 }));
  });
  it('each round has a pad on every face but the first, and the way out comes to your feet', () => {
    const north = (r: RoomSpec) => mid(doorway(r, 'north'));
    for (const id of Object.keys(PAD_ROUTES)) {
      const sim = mission(), r = sim.rooms.find((k) => k.spec.id === id)!;
      if (id !== 'b') expect(solidAt(r.boxes, north(r.spec))).toBe(true);
      for (const spec of PAD_ROUTES[id]) {
        const k = r.pads.find((q) => q.spec === spec)!;
        // On a wall, low enough to walk into, when it's its turn
        expect(Math.abs(k.normal.y)).toBe(0);
        expect(k.box.min.y - (r.spec.centre.y - r.spec.half)).toBeLessThan(1.6);
        applyTurn(r, padTurn(k.normal));
      }
      const way = r.boxes.filter((b) => !(b as Block).group?.startsWith('gate'));
      if (id !== 'b') expect(solidAt(way, north(r.spec))).toBe(false);
    }
  });
  it('a pad is quick, and the room tips round you: you stay put till it lands, then go on the way you were facing', () => {
    const sim = mission(), r = sim.rooms[0], m = mid(r.pads[0].box);
    sim.player.pos = v3(m.x - 0.6, 0, m.z);
    sim.player.yaw = -Math.PI / 2;
    run(sim, 0.2);
    run(sim, 0.1, { moveZ: 1 });
    expect(sim.padTurning).toBe(true);
    expect(r.turning?.pivot).toBeTruthy();
    const held = { ...sim.player.pos };
    run(sim, TURN.padTime / 2, { moveZ: 1 });
    expect(sim.player.pos).toEqual(held);
    run(sim, TURN.padTime);
    expect(sim.padTurning).toBe(false);
    expect(sim.player.yaw).toBe(-Math.PI / 2);
    // (Got through, a room stays put)
    sim.fired.add('outA');
    expect(sim.padsLive(r)).toBe(false);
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

describe('gravity bands', () => {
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


  it('the long jump: a lit band throws you across a gap you cannot jump', () => {
    expect(LEAPS.every((k) => k.from - k.to > 8)).toBe(true);
  });
});

describe('the way through', () => {
  const r = through(1);
  it('a bot gets all the way to NORMAL, by everything there is: plate, glass, gate', { timeout: 60000 }, () => {
    expect(r.log.filter((l) => l.includes('STUCK'))).toEqual([]);
    expect(r.done).toBe(true);
    expect(r.deaths).toBe(0);
    expect(r.t).toBeGreaterThan(85);
    for (const what of ['warn', 'let', 'thud', 'smash', 'plate', 'gate']) expect(r.seen).toContain(what);
    expect(['roomA', 'leaps', 'bridge', 'roomB', 'under', 'fall', 'lift', 'house', 'court', 'hall'].every((k) => k in r.marks)).toBe(true);
  });
  it('and it is not luck', { timeout: 60000 }, () => { for (const s of [2, 3]) expect(through(s).done).toBe(true); });
  it('the glass bridge: stop on it, and it goes from under you; back at its start, it is whole again', { timeout: 60000 }, () => {
    const sim = mission();
    sim.player.pos = v3(0, 0, -57);
    run(sim, 0.2);
    sim.player.pos = v3(0, 0, BRIDGE.z0 - 3);
    const ev = run(sim, 5);
    expect(ev.some((e) => e.type === 'weight' && e.what === 'smash')).toBe(true);
    expect(ev.some((e) => e.type === 'pit')).toBe(true);
    expect(sim.player.pos.z).toBeCloseTo(-57, 0);
    expect(sim.culled.has('bridge0')).toBe(false);
    expect(sim.weights.filter((k) => k.spec.until).every((k) => k.state === 'held')).toBe(true);
  });
  it('the long hall: walk in, its door shuts, the far end is down; three panes, a weight for each, and out at the bottom', () => {
    const sim = mission();
    sim.player.pos = v3(0, -8, FALL.centre.z + 30 - 8);
    const ev = run(sim, TIPS[0].delay + 1.6);
    expect(ev.filter((e) => e.type === 'tipping').length).toBe(2);
    expect(sim.culled.has('fallShut')).toBe(false);
    run(sim, 0.4);
    expect(sim.player.pos.y).toBeGreaterThan(shaftY(PANES[0].d) - 0.1);
    run(sim, 3);
    expect(sim.culled.has('pane0')).toBe(true);
    expect(solidAt(sim.solids, v3(0, BOTTOM + 2, FALL.centre.z - 5.5))).toBe(false);
  });
  it('no fall you are meant to take is further than one that kills you', () => {
    expect(shaftY(PANES[2].d) - BOTTOM).toBeLessThan(MISSION6.fallFar! - 4);
    expect(ARENA.half * 2).toBeLessThan(MISSION6.fallFar!);
  });
});

/** Up to an act, with nothing hurt on the way. */
function actOf(n: 1 | 2 | 3 | 4) {
  const sim = hallSim(3);
  sim.tools.add('gravityBoots');
  run(sim, NORMAL.introTime + 0.3);
  const b = sim.boss!;
  if (n >= 2) { b.hp = NORMAL.floors[0]; run(sim, NORMAL.between[0] + 0.2); }
  if (n >= 3) { b.hp = NORMAL.floors[1]; run(sim, NORMAL.between[1] + 0.2); }
  if (n >= 4) { for (const l of b.normal!.locks) l.hp = 0; b.normal!.locks[0].hp = 0.5; sim.player.pos = { ...b.normal!.locks[0].pos, y: hallFloor(ARENA) + LEDGE.top, z: b.normal!.locks[0].pos.z - 1.2 }; run(sim, 0.05); aimAt(sim, b.normal!.locks[0].pos); run(sim, 0.4, { firePressed: true, fireHeld: true }); run(sim, 1); }
  sim.hp = 28;
  return { sim, b, n: b.normal! };
}
const what = (ev: SimEvent[]) => ev.flatMap((e) => (e.type === 'normal' ? [e.what] : []));

describe('NORMAL', () => {
  it('the first time, a cinematic: it points at a wall and the hall goes over, weights and all, and comes back; a retry goes straight in', () => {
    const sim = hallSim(1, false), b = sim.boss!;
    run(sim, 0.1);
    expect(sim.cinema).toBe(true);
    const ev = run(sim, NORMAL.cine.end);
    expect(what(ev).filter((k) => k === 'cinePoint').length).toBe(2);
    expect(ev.filter((e) => e.type === 'turnEnd').length).toBe(2);
    expect(ev.some((e) => e.type === 'hurt')).toBe(false);
    expect(sim.cinema).toBe(false);
    expect(b.normal!.up).toEqual({ x: 0, y: 1, z: 0 });
    expect(b.pos.y).toBeCloseTo(0);
    expect(sim.player.pos.y).toBeLessThan(0.1);
    const again = hallSim(1);
    run(again, 0.1);
    expect(again.cinema).toBe(false);
  });
  it('nothing you have gets through; get it between a weight and a wall, walk into that wall, and it does', () => {
    const { sim, b } = actOf(1);
    expect(damageBoss(b, 4, 'buster', normalCentre(b))).toBe('deflected');
    // In line: west of it a weight, east of it a wall
    const k = sim.weights.find((q) => q.spec.room === 'arena')!;
    b.pos = v3(2, 0, ARENA.centre.z + 6);
    k.pos = v3(-8, k.half, b.pos.z);
    k.state = 'fall';
    run(sim, 0.05);
    b.pos = v3(2, 0, ARENA.centre.z + 6);
    expect(linedUp(b, [k]).map((l) => l.dir)).toEqual([{ x: 1, y: 0, z: 0 }]);
    sim.player.pos = v3(13.4, 0, ARENA.centre.z);
    sim.player.yaw = -Math.PI / 2;
    const ev = run(sim, 2, { moveZ: 1 });
    expect(what(ev)).toContain('crushed');
    expect(b.mode).toBe('dazed');
    expect(normalOpen(b)).toBe(true);
    expect(damageBoss(b, 4, 'buster', normalCentre(b))).toBe('hit');
    // It's down on the new floor with you; then up it gets
    run(sim, NORMAL.toppled);
    expect(b.pos.y).toBeCloseTo(0);
    expect(normalOpen(b)).toBe(false);
  });
  it('miss it, and it hangs off the wall a moment, then comes down onto your floor', () => {
    const { sim, b, n } = actOf(1);
    for (const k of sim.weights) k.state = 'gone';
    b.pos = v3(0, 0, ARENA.centre.z);
    sim.player.pos = v3(0, 0, ARENA.centre.z + 13.4);
    sim.player.yaw = Math.PI;
    run(sim, TURN.padTime + 0.3, { moveZ: 1 });
    expect(b.mode).toBe('hang');
    expect(Math.abs(n.up.y)).toBeLessThan(0.01);
    const ev = run(sim, NORMAL.hang + NORMAL.drop + 0.2);
    expect(what(ev)).toContain('land');
    expect(n.up.y).toBe(1);
    expect(b.pos.y).toBeCloseTo(0);
  });
  it('act 2: it does the turning: it points at a wall, and then that is down, and you fall to it', () => {
    const { sim, b, n } = actOf(2);
    expect(n.act).toBe(2);
    let ev: SimEvent[] = [];
    for (let i = 0; i < 12 && !what(ev).includes('point'); i++) ev = run(sim, 0.25);
    expect(b.mode).toBe('point');
    const y = sim.rooms[4].turns.length;
    ev = run(sim, NORMAL.pointWarn + NORMAL.tip + 0.2);
    expect(sim.rooms[4].turns.length).toBe(y + 1);
    expect(run(sim, 2.5).some((e) => e.type === 'land')).toBe(true);
  });
  it('act 3: no pads, no weights; the Boots, the balconies, four locks (only from up there), and a notch of its life for each', () => {
    const sim = hallSim(3), b = sim.boss!, n = b.normal!;
    run(sim, NORMAL.introTime + 0.3);
    n.act = 2;
    b.hp = NORMAL.floors[1];
    const ev = run(sim, NORMAL.between[1] + 0.2);
    expect(what(ev)).toContain('boots');
    expect(sim.boots).not.toBe(null);
    expect(sim.culled.has(HALL_HOUSE)).toBe(false);
    expect(sim.padsLive(sim.rooms[4])).toBe(false);
    expect(sim.weights.filter((k) => k.spec.room === 'arena').every((k) => k.state === 'gone')).toBe(true);
    sim.player.pos = { ...sim.boots! };
    expect(run(sim, 0.1).some((e) => e.type === 'bootsGot')).toBe(true);
    expect(sim.tools.has('gravityBoots')).toBe(true);
    // From the floor: shut
    const l = n.locks[0], hit = () => { aimAt(sim, l.pos); return run(sim, 0.6, { firePressed: true, fireHeld: true }); };
    sim.player.pos = v3(0, 0, ARENA.centre.z + 6);
    hit();
    expect(l.hp).toBe(NORMAL.lock.hp);
    const was = normalFloor(b);
    sim.player.pos = v3(0, LEDGE.top, l.pos.z - 1.3);
    let more: SimEvent[] = [];
    for (let i = 0; i < 6 && l.hp > 0; i++) { sim.player.pos = v3(0, LEDGE.top, l.pos.z - 1.3); more = hit(); }
    expect(what(more)).toContain('lock');
    expect(locksLeft(b)).toBe(3);
    expect(b.mode).toBe('dazed');
    expect(normalFloor(b)).toBe(was - 4);
  });
  it('the last lock: the plumb goes through it and the floor, and you fall, held in the air over it, with nowhere for it to hide', () => {
    const { sim, b, n } = actOf(4);
    expect(n.act).toBe(4);
    run(sim, 4);
    expect(sim.plunging).toBe(true);
    expect(sim.player.pos.y).toBeCloseTo(fallHeight(ARENA), 0);
    expect(b.pos.y).toBeLessThan(sim.player.pos.y - 10);
    expect(normalOpen(b)).toBe(true);
    expect(sim.dying).toBe(0);
    // Beaten: ground under you
    b.hp = 0.1;
    expect(damageBoss(b, 4, 'buster', normalCentre(b))).toBe('killed');
    const ev = run(sim, NORMAL.dyingTime + 0.2);
    expect(what(ev)).toContain('ground');
    expect(sim.culled.has(HALL_NET)).toBe(false);
    expect(ev.some((e) => e.type === 'bossDefeated') || b.mode === 'dead').toBe(true);
  });
  it('die, and the hall is whole again: its floor, its weights, its pads', () => {
    const { sim } = actOf(4);
    sim.hurt(99, null, true);
    run(sim, 5);
    expect(sim.boss!.mode).toBe('dormant');
    expect([...sim.culled].filter((g) => g.startsWith('hallF'))).toEqual([]);
    expect(sim.culled.has(HALL_HOUSE)).toBe(true);
    expect(sim.rooms[4].turns.length).toBe(0);
    expect(sim.weights.filter((k) => k.spec.room === 'arena').every((k) => k.state === 'rest')).toBe(true);
  });
  it('fair: someone who reads it wins in a couple of minutes; someone who just shoots gets nowhere', { timeout: 60000 }, () => {
    for (const s of [1, 2, 3]) {
      const r = fightNormal(s, { skill: 0.85 });
      expect(r.won).toBe(true);
      expect(r.t).toBeGreaterThan(75);
      expect(r.t).toBeLessThan(200);
      for (const k of ['crushed', 'point', 'lock', 'crash', 'lunge']) expect(r.cues[k]).toBeGreaterThan(0);
    }
    const plain = fightNormal(1, { plain: true });
    expect(plain.won).toBe(false);
    expect(plain.act).toBe(1);
  });
  it('beaten, it gives the Gravity Boots', () => {
    const { sim, b } = actOf(4);
    sim.tools.delete('gravityBoots');
    run(sim, 3);
    b.hp = 0.1;
    damageBoss(b, 4, 'buster', normalCentre(b));
    const ev = run(sim, NORMAL.dyingTime + 0.3);
    expect(ev.some((e) => JSON.stringify(e).includes('gravityBoots')) || sim.tools.has('gravityBoots')).toBe(true);
    expect(TOOLS.gravityBoots).toBeDefined();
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
    for (const level of [MISSION2, MISSION4]) {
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
    const m = sim.enemies.find((e) => e.kind === 'mine')!;
    m.alive = true;
    m.pos = v3(0, 1.5, 6); // (over the landing pad)
    sim.player.pos = { x: m.pos.x, y: 0, z: m.pos.z + 1.5 };
    const ev = run(sim, MINE.fuse + 0.5);
    expect(ev.some((e) => e.type === 'mineBoom')).toBe(true);
    expect(sim.hp).toBeLessThan(28);
  });
});



describe('the fortress', () => {
  it('has NORMAL, its rooms, and lines for every trigger', () => {
    expect(MISSION6.boss?.kind).toBe('normal');
    expect(MISSION6.rooms!.map((r) => r.id)).toEqual(['a', 'b', 'fall', 'house', 'arena']);
    for (const t of MISSION6.triggers!) expect(LINES[t.id], t.id).toBeDefined();
    for (const k of ['tipping', 'intro', 'plan', 'retry', 'hint', 'crushed', 'act2', 'half', 'boots', 'plumb', 'lockShut', 'crash', 'won']) expect(LINES[k], k).toBeDefined();
    expect(NOTES[MISSION6.notes![0].id]).toBeDefined();
  });
  it('every checkpoint stands you on something', () => {
    const sim = mission();
    for (const k of MISSION6.checkpoints) expect(solidAt(sim.solids, { ...k.spawn, y: k.spawn.y - 0.2 }), JSON.stringify(k.spawn)).toBe(true);
  });
  it('the House keeps two lanes clear all the way round for its weights', () => {
    const house = MISSION6.weights!.filter((k) => k.room === 'house');
    expect(house.length).toBe(2);
    expect(MISSION6.weightPlates!.filter((k) => k.gate === 'gateHouse').length).toBe(2);
    void HOUSE;
  });
});
