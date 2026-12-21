// The rail yard: grinding (catching a rail, riding it, jumping off, flying off its end), the yard can be got
// through along its rails, and SPLINE (its rails, its nodes broken by grinding through them).
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../src/game/collision';
import { GRIND, railAt, railLength, stepGrind, tryCatch } from '../src/game/grind';
import { type SimInput, Sim } from '../src/game/sim';
import { SPLINE, splineLoop } from '../src/game/spline';
import { APRON, BRIDGE_END, CABLE_DOWN, CABLE_UP, CHORD_UP, CHUTE_FROM, COAL, FREIGHT, GANTRY, GANTRY_UP, HANDRAIL, ISLAND, OVERFLOW, RAILYARD_LEVEL, SPIRAL, SPLINE_POS, STACKS, SUBSTATION, SWING_BRIDGE, SWING_CRANE, SWING_TOWER, SWITCH, TANK, TOWER, WIRE_E, WIRE_W, WIRE_W2, YARD, YARD_DOOR } from '../src/levels/railyard';
import { RAILYARD } from '../src/story/script';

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
function dropOn(sim: Sim, rail: typeof HANDRAIL, s: number, speed = 9) {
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

  it('in the sim: land on the handrail, ride it over the first gap, fly off onto the freight lines', () => {
    const sim = yard();
    run(sim, 0.2);
    dropOn(sim, HANDRAIL, 2);
    const ev = run(sim, 6);
    expect(ev.some((e) => e.type === 'grindStart')).toBe(true);
    expect(ev.some((e) => e.type === 'grindEnd')).toBe(true);
    expect(sim.grind).toBeNull();
    expect(sim.player.pos.z).toBeLessThan(FREIGHT.max.z);
    expect(sim.player.pos.y).toBeGreaterThan(-0.5);
  });

  it('jump to come off a rail, keeping the speed', () => {
    const sim = yard();
    run(sim, 0.2);
    dropOn(sim, HANDRAIL, 2);
    run(sim, 0.3);
    expect(sim.grind).not.toBeNull();
    const ev = run(sim, 0.05, { jumpPressed: true, jumpHeld: true });
    expect(ev.some((e) => e.type === 'grindEnd' && e.jumped)).toBe(true);
    expect(sim.player.vel.y).toBeGreaterThan(5);
    expect(Math.hypot(sim.player.vel.x, sim.player.vel.z)).toBeGreaterThan(GRIND.min);
  });

  it('over the cut: down the cable, off the snapped pole, onto the one up the far side, and over to the substation', () => {
    const sim = yard();
    run(sim, 0.2);
    dropOn(sim, CABLE_DOWN, 1, 12);
    const ev = run(sim, 6);
    const starts = ev.filter((e) => e.type === 'grindStart').length;
    expect(starts).toBeGreaterThanOrEqual(2);
    expect(sim.player.pos.z).toBeLessThan(SUBSTATION.max.z);
    expect(sim.player.pos.y).toBeGreaterThan(-0.5);
    expect(CABLE_UP.points[0].z).toBeLessThan(CABLE_DOWN.points.at(-1)!.z);
  });

  it('up the gantry rail (uphill: slower, but it gets you there)', () => {
    const sim = yard();
    run(sim, 0.2);
    dropOn(sim, GANTRY_UP, 0.5, 9);
    run(sim, 8);
    expect(sim.player.pos.y).toBeGreaterThan(GANTRY.max.y - 0.3);
  });
});

/** Aimed at a point (from the eye). */
function aimAt(sim: Sim, t: Vec3) {
  const e = sim.eye();
  sim.player.yaw = Math.atan2(-(t.x - e.x), -(t.z - e.z));
  sim.player.pitch = Math.atan2(t.y - e.y, Math.hypot(t.x - e.x, t.z - e.z));
}
function withLine() {
  const sim = new Sim(RAILYARD_LEVEL, () => 0.5, [], { tools: ['rayLine', 'springBoots'] as never });
  for (const e of sim.enemies) e.alive = false;
  run(sim, 0.2);
  return sim;
}

describe('the long way to SPLINE', () => {
  it('the slide button on a rail kneels you low for a boost: faster than you can go otherwise', () => {
    const sim = yard();
    run(sim, 0.2);
    dropOn(sim, CHORD_UP[0], 1, 10);
    run(sim, 0.1);
    const ev = run(sim, 0.05, { slidePressed: true });
    expect(ev.some((e) => e.type === 'grindBoost')).toBe(true);
    expect(sim.grind!.boost).toBeGreaterThan(0);
    run(sim, 0.7);
    expect(sim.grind!.speed).toBeGreaterThan(GRIND.max);
    // Not again straight away
    expect(run(sim, 0.05, { slidePressed: true }).some((e) => e.type === 'grindBoost')).toBe(false);
  });

  it("the gantry's end: jump, Ray Line the hook, swing out over the drop, let go at the top: down onto the tank", () => {
    const sim = withLine();
    const E = GANTRY.min.z; // (the gantry's end)
    sim.player.pos = { x: 6, y: 6.4, z: E + 8 };
    let fired = false, released = false, swung = false;
    for (let i = 0; i < 700; i++) {
      const p = sim.player;
      let inp: Partial<SimInput> = { moveZ: 1 };
      if (p.pos.z < E + 2 && p.grounded && !fired) inp = { ...inp, jumpPressed: true, jumpHeld: true };
      if (!fired && !p.grounded && p.pos.z < E + 1.5) {
        aimAt(sim, SWING_TOWER);
        inp = { ...inp, linePressed: true };
        fired = true;
      }
      if (sim.line?.swing) swung = true;
      if (fired && !released && sim.line && p.pos.z < SWING_TOWER.z - 4 && p.vel.y < 3) {
        inp = { ...inp, jumpPressed: true };
        released = true;
      }
      if (released) p.yaw = 0;
      sim.step({ ...idle, ...inp }, DT);
      sim.drain();
      if (released && (p.grounded || sim.grind)) break;
    }
    expect(swung).toBe(true);
    expect(sim.player.pos.z).toBeLessThan(TANK.max.z);
    expect(sim.player.pos.y).toBeGreaterThan(TANK.max.y - 0.2);
    // Off the tank, along the overflow pipe onto the container deck
    dropOn(sim, OVERFLOW, 0.5, 8);
    run(sim, 4);
    expect(sim.player.pos.z).toBeLessThan(STACKS.max.z);
    expect(sim.player.pos.y).toBeGreaterThan(STACKS.max.y - 0.2);
  });

  for (const boost of [false, true]) {
    it(`the bridge: up its chord, off the break, swing on the hook, onto the far half, down to the apron (${boost ? 'boosting' : 'not boosting'})`, () => {
      const sim = withLine();
      dropOn(sim, CHORD_UP[0], 1, 10);
      let ended = false, fired = false, released = false;
      for (let i = 0; i < 1500; i++) {
        const p = sim.player;
        let inp: Partial<SimInput> = { moveZ: sim.line ? 1 : 0 };
        if (boost && sim.grind && i % 100 === 10) inp.slidePressed = true;
        if (ended && !fired) {
          aimAt(sim, SWING_BRIDGE[0]);
          inp = { ...inp, linePressed: true };
          fired = true;
        }
        if (fired && !released && sim.line && p.pos.z < SWING_BRIDGE[0].z - 3) {
          inp = { ...inp, jumpPressed: true };
          released = true;
        }
        if (fired) p.yaw = 0;
        sim.step({ ...idle, ...inp }, DT);
        for (const e of sim.drain()) if (e.type === 'grindEnd') ended = true;
        if (p.pos.z < BRIDGE_END.max.z && p.grounded) break;
      }
      expect(sim.player.pos.z).toBeLessThan(BRIDGE_END.max.z);
      expect(sim.player.pos.y).toBeGreaterThan(-0.2);
    });
  }

  it("SPLINE's yard is walled in high, its door shuts and locks behind you, and SPLINE wakes", () => {
    const sim = yard();
    sim.player.pos = { x: 0, y: 0, z: APRON.min.z + 3 };
    run(sim, 0.2);
    const ev = run(sim, 3, { moveZ: 1 });
    expect(ev.some((e) => e.type === 'doorLocked')).toBe(true);
    expect(sim.boss!.mode).not.toBe('dormant');
    const walls = RAILYARD_LEVEL.blocks.filter((b) => b.kind === 'wall' && b.max.y >= YARD.wall);
    expect(walls.length).toBeGreaterThanOrEqual(5);
  });
});

describe('SPLINE', () => {
  it('the floor runs unbroken from the apron, under its door, into its yard (no gap to drop into)', () => {
    for (const x of [-3.5, 0, 3.5]) for (let z = YARD.z + YARD.half - 3.1; z <= APRON.min.z + 3; z += 0.25) {
      const top = Math.max(-99, ...RAILYARD_LEVEL.blocks.filter((b) => b.kind !== 'wall' && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.max.y <= 0.01).map((b) => b.max.y));
      expect(top, `x ${x}, z ${z}`).toBe(0);
    }
  });

  it('its loops start low enough to hop on, go up high, and stay in its yard', () => {
    for (let k = 0; k < 4; k++) {
      const p = splineLoop(SPLINE_POS, YARD.y, k);
      expect(p[0].y - YARD.y).toBeLessThan(1.3);
      expect(p.at(-1)!.y - YARD.y).toBeGreaterThan(3); // (its end kicks up: off it, you fly up, not down)
      expect(Math.max(...p.map((q) => q.y))).toBeGreaterThan(YARD.y + 7);
      for (const q of p) {
        expect(Math.abs(q.x - YARD.x)).toBeLessThan(YARD.half - 1);
        expect(Math.abs(q.z - YARD.z)).toBeLessThan(YARD.half - 1);
      }
    }
  });

  it('ride any of its loops either way, boosting or not, off the end: you stay in its yard, on its floor', () => {
    for (let k = 0; k < 8; k++) for (const dir of [1, -1]) for (const boost of [false, true]) {
      const lvl = { ...RAILYARD_LEVEL, boss: null as never, rails: [{ points: splineLoop(SPLINE_POS, YARD.y, k) }] };
      const sim = new Sim(lvl, () => 0.5, [], { tools: [] as never });
      for (const e of sim.enemies) e.alive = false;
      run(sim, 0.2);
      const pts = lvl.rails[0].points, n = pts.length;
      const a = dir === 1 ? pts[0] : pts[n - 1], b = dir === 1 ? pts[1] : pts[n - 2];
      sim.player.pos = { x: a.x + (b.x - a.x) * 0.3, y: a.y + (b.y - a.y) * 0.3 + 0.4, z: a.z + (b.z - a.z) * 0.3 };
      sim.player.vel = { x: (b.x - a.x) * 4, y: -1, z: (b.z - a.z) * 4 };
      sim.player.grounded = false;
      let low = Infinity, rode = false;
      for (let i = 0; i < 1500; i++) {
        sim.step({ ...idle, slidePressed: boost && i % 60 === 5 }, DT);
        for (const e of sim.drain()) if (e.type === 'grindStart') rode = true;
        low = Math.min(low, sim.player.pos.y);
      }
      const p = sim.player.pos;
      expect(rode).toBe(true);
      expect(low).toBeGreaterThan(-0.5);
      expect(Math.abs(p.x - YARD.x)).toBeLessThan(YARD.half);
      expect(Math.abs(p.z - YARD.z)).toBeLessThan(YARD.half);
    }
  });

  function fight() {
    const sim = yard();
    sim.player.pos = { x: YARD.x, y: 0, z: YARD.z + 16 };
    run(sim, 0.3);
    run(sim, SPLINE.introTime + 0.5);
    sim.hp = 1e6;
    return sim;
  }

  it('shots glance off it; it lays a rail with three nodes on it', () => {
    const sim = fight();
    const b = sim.boss!;
    const ev = run(sim, 8);
    expect(ev.some((e) => e.type === 'splineLaid')).toBe(true);
    expect(b.spline!.rail).not.toBeNull();
    expect(b.spline!.nodes.filter((n) => n.alive).length).toBe(3);
    const hp = b.hp;
    const e = sim.eye(), c = b.spline!.head;
    sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z));
    sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
    run(sim, 0.5, { fireHeld: true });
    expect(b.hp).toBe(hp);
  });

  it('grind its rail and the nodes break; enough of them and it falls', () => {
    const sim = fight();
    const b = sim.boss!;
    let dead = false, broke = 0;
    for (let round = 0; round < 20 && !dead; round++) {
      // Wait for a rail, all laid
      for (let i = 0; i < 2400 && !(b.spline!.rail && b.mode !== 'rain' && b.spline!.nodes.some((n) => n.alive)); i++) {
        sim.step(idle, DT);
        sim.drain();
      }
      const rail = b.spline!.rail!;
      dropOn(sim, rail as typeof HANDRAIL, 0.3, 11);
      const ev = run(sim, 9);
      broke += ev.filter((e) => e.type === 'nodeBroken').length;
      if (ev.some((e) => e.type === 'bossDefeated')) dead = true;
      sim.player.pos = { x: YARD.x, y: 0, z: YARD.z + 16 };
      sim.player.vel = { x: 0, y: 0, z: 0 };
    }
    expect(broke).toBeGreaterThanOrEqual(SPLINE.hp / SPLINE.nodeDamage);
    expect(dead).toBe(true);
  });
});

export const _unused: Vec3 | null = null;

describe('the longer way (the wires, the cranes, the coaling tower)', () => {
  /** Grind the wires from the stay's foot: hop across to the other wire where yours is about to end (or don't). */
  function wires(hop: boolean, boost: boolean) {
    const sim = yard();
    run(sim, 0.2);
    dropOn(sim, WIRE_W, 0.5, 9);
    let hops = 0, side = 0, onEast = false, onWest2 = false;
    for (let i = 0; i < 120 * 14; i++) {
      const p = sim.player, g = sim.grind;
      let inp: Partial<SimInput> = {};
      if (boost && g && i % 100 === 10) inp.slidePressed = true;
      if (hop && g?.rail === WIRE_W && p.pos.z < -137 && hops === 0) { inp.jumpPressed = true; side = 1; hops++; }
      if (hop && g?.rail === WIRE_E && p.pos.z < -156 && hops === 1) { inp.jumpPressed = true; side = -1; hops++; }
      // In the air: hold jump and forward, steer for the other wire
      if (!g && side) inp = { ...inp, jumpHeld: true, moveZ: 1, moveX: Math.max(-1, Math.min(1, (side * 1.5 - p.pos.x) * 1.5 - p.vel.x * 0.4)) };
      p.yaw = 0;
      sim.step({ ...idle, ...inp }, DT);
      if (sim.drain().some((e) => e.type === 'grindStart')) side = 0;
      if (sim.grind?.rail === WIRE_E) onEast = true;
      if (sim.grind?.rail === WIRE_W2) onWest2 = true;
      if ((p.grounded && p.pos.z < COAL.max.z) || p.pos.y < -8) break;
    }
    return { sim, onEast, onWest2 };
  }

  it('the wires: both snapped, in different places, over nothing; the stay goes up from the substation', () => {
    expect(WIRE_W.points[0].z).toBeLessThan(SUBSTATION.max.z);
    expect(WIRE_W.points[0].z).toBeGreaterThan(SUBSTATION.min.z);
    const end = (r: typeof WIRE_W) => r.points.at(-1)!.z;
    expect(WIRE_E.points[0].z).toBeGreaterThan(end(WIRE_W)); // (the east one starts before the west one snaps)
    expect(WIRE_W2.points[0].z).toBeGreaterThan(end(WIRE_E)); // (and the west one starts again before the east one snaps)
    expect(end(WIRE_W) - WIRE_W2.points[0].z).toBeGreaterThan(8); // (too far to just jump the snap)
    // (far enough apart that their catches don't overlap: landing on one never takes you onto the other)
    expect(Math.abs(WIRE_E.points[0].x - WIRE_W.points[0].x)).toBeGreaterThan(GRIND.reach * 2 + 0.3);
    // Nothing under them
    const under = RAILYARD_LEVEL.blocks.filter((b) => b.kind === 'floor' && b.max.z < SUBSTATION.min.z && b.min.z > COAL.max.z);
    expect(under).toEqual([]);
  });

  it("stay on the one wire and you go off its snap into nothing", () => {
    const { sim, onEast } = wires(false, false);
    expect(onEast).toBe(false);
    expect(sim.player.pos.y).toBeLessThan(-5);
  });

  for (const boost of [false, true]) {
    it(`hop across to the other wire and back: along them, and down the dropper onto the coal stage (${boost ? 'boosting' : 'not boosting'})`, () => {
      const { sim, onEast, onWest2 } = wires(true, boost);
      expect(onEast).toBe(true);
      expect(onWest2).toBe(true);
      expect(sim.player.grounded).toBe(true);
      expect(sim.player.pos.z).toBeLessThan(COAL.max.z);
      expect(sim.player.pos.y).toBeGreaterThan(-0.2);
    });
  }

  /** Run off this edge, Ray Line the hook, swing, let go past it: grounded where? */
  function swing(sim: Sim, edge: number, hook: Vec3) {
    let fired = false, released = false, swung = false;
    for (let i = 0; i < 900; i++) {
      const p = sim.player;
      let inp: Partial<SimInput> = { moveZ: 1 };
      if (p.pos.z < edge + 2 && p.grounded && !fired) inp = { ...inp, jumpPressed: true, jumpHeld: true };
      if (!fired && !p.grounded && p.pos.z < edge + 1.5) {
        aimAt(sim, hook);
        inp = { ...inp, linePressed: true };
        fired = true;
      }
      if (sim.line?.swing) swung = true;
      if (fired && !released && sim.line && p.pos.z < hook.z - 4 && p.vel.y < 3) {
        inp = { ...inp, jumpPressed: true };
        released = true;
      }
      if (released) p.yaw = 0;
      sim.step({ ...idle, ...inp }, DT);
      sim.drain();
      if (released && (p.grounded || sim.grind)) break;
    }
    return swung;
  }

  it('the cranes: the pipe onto the container deck; swing from the first hook onto the stack, from the second into the switch yard', () => {
    const sim = withLine();
    sim.player.pos = { x: 0, y: STACKS.max.y, z: STACKS.min.z + 8 };
    run(sim, 0.2);
    expect(swing(sim, STACKS.min.z, SWING_CRANE[0])).toBe(true);
    expect(sim.player.pos.z).toBeLessThan(ISLAND.max.z);
    expect(sim.player.pos.z).toBeGreaterThan(ISLAND.min.z);
    expect(sim.player.pos.y).toBeGreaterThan(ISLAND.max.y - 0.2);
    sim.player.pos = { x: 0, y: ISLAND.max.y, z: ISLAND.max.z - 2 };
    sim.player.vel = { x: 0, y: 0, z: 0 };
    run(sim, 0.2);
    expect(swing(sim, ISLAND.min.z, SWING_CRANE[1])).toBe(true);
    expect(sim.player.pos.z).toBeLessThan(SWITCH.max.z);
    expect(sim.player.pos.y).toBeGreaterThan(-0.2);
    // Between them, a drop: nothing to walk on from the deck to the stack, or from the stack to the switch yard
    const floors = RAILYARD_LEVEL.blocks.filter((b) => b.kind !== 'wall' && b.max.y > -3 && ((b.max.z < STACKS.min.z && b.min.z > ISLAND.max.z) || (b.max.z < ISLAND.min.z && b.min.z > SWITCH.max.z)));
    expect(floors).toEqual([]);
  });

  for (const boost of [false, true]) {
    it(`the coaling tower: hop onto the rail's foot, round and round up the tower, down the chute onto the apron (${boost ? 'boosting' : 'not boosting'})`, () => {
      const sim = yard();
      sim.player.pos = { x: TOWER.x - TOWER.r, y: 0, z: BRIDGE_END.max.z - 3 };
      run(sim, 0.2);
      let top = -Infinity, east = false;
      for (let i = 0; i < 120 * 30; i++) {
        const p = sim.player;
        const inp: Partial<SimInput> = { moveZ: sim.grind ? 0 : 1, jumpHeld: !sim.grind && !p.grounded };
        if (!sim.grind && p.grounded && p.pos.z < BRIDGE_END.max.z - 9) Object.assign(inp, { jumpPressed: true, jumpHeld: true });
        if (boost && sim.grind && i % 100 === 10) inp.slidePressed = true;
        p.yaw = 0;
        sim.step({ ...idle, ...inp }, DT);
        sim.drain();
        if (sim.grind?.rail === SPIRAL) {
          top = Math.max(top, p.pos.y);
          if (p.pos.x > TOWER.x + TOWER.r - 1) east = true;
        }
        if (p.grounded && p.pos.z < APRON.max.z) break;
      }
      expect(east).toBe(true); // (it went round)
      expect(top).toBeGreaterThan(TOWER.top + 1); // (and up over the tower's top)
      expect(sim.player.grounded).toBe(true);
      expect(sim.player.pos.z).toBeLessThan(APRON.max.z);
      expect(sim.player.pos.z).toBeGreaterThan(YARD_DOOR.max.z - 1);
      expect(sim.player.pos.y).toBeGreaterThan(-0.2);
    });
  }

  it('the spiral keeps clear of the tower, and the chute comes off its top', () => {
    const pts = SPIRAL.points;
    for (const q of pts) {
      const out = Math.max(Math.abs(q.x - TOWER.x), Math.abs(q.z - TOWER.z));
      expect(out).toBeGreaterThan(TOWER.half + 0.6);
    }
    expect(pts[CHUTE_FROM].y).toBeCloseTo(TOWER.to);
    expect(pts.at(-1)!.z).toBeLessThan(APRON.max.z);
    expect(pts.at(-1)!.z).toBeGreaterThan(APRON.min.z);
  });

  it('longer: about 580 m to the door, ten checkpoints, and every new stretch has its lines', () => {
    expect(YARD_DOOR.max.z).toBeLessThan(-550);
    expect(RAILYARD_LEVEL.checkpoints.length).toBe(10);
    for (const id of RAILYARD_LEVEL.triggers!.map((t) => t.id)) expect(RAILYARD[id]?.length, id).toBeGreaterThan(0);
    for (const id of ['railWires', 'railCranes', 'railTower']) expect(RAILYARD_LEVEL.triggers!.some((t) => t.id === id)).toBe(true);
    // Up on the viaduct, not adrift
    expect(RAILYARD_LEVEL.scenery?.viaduct).toBeTruthy();
    expect(RAILYARD_LEVEL.scenery?.debris ?? 0).toBe(0);
  });
});
