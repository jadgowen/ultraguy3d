// The walker mission: Rivet's walker (big, slow, armoured, the cannon, the stomp), SCALE's city (it can be
// got through in the walker), and SCALE (its handles, shrinking, growing back, beaten small).
import { describe, expect, it } from 'vitest';
import { createEnemy } from '../src/game/enemies';
import type { Box, Vec3 } from '../src/game/collision';
import { FUEL, miniBoxes, miniFall, toppleTime } from '../src/game/minicity';
import { type SimEvent, type SimInput, Sim } from '../src/game/sim';
import { stretchHandle } from '../src/game/proportion';
import { AXES, SCALE, handlePos, handlesLeft, scaleRingHits, scaleTouches } from '../src/game/scale';
import { bodyBox, v3 } from '../src/game/collision';
import { WALKER } from '../src/game/walker';
import { BANK, GUN_TOWER, HILL, HOLE, MAIN, MINIS, PLAZA, QUARRY, RESERVOIR, RING, SCALE_HOME, STADIUM, TIER, TOWERS, VALVE_TOWER, WALKER_LEVEL, WATER_TOWER, groundAt } from '../src/levels/walker';
import { WALKER as WALKER_LINES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function walker() {
  const sim = new Sim(WALKER_LEVEL, () => 0.5, [], { tools: ['springBoots', 'edgeBlade', 'rayLine'] as never });
  return sim;
}
function quiet(sim: Sim) {
  for (const e of sim.enemies) e.alive = false;
  return sim;
}

function run(sim: Sim, seconds: number, input: Partial<SimInput> | ((t: number) => Partial<SimInput>) = {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...idle, ...(typeof input === 'function' ? input(i * DT) : input) }, DT);
    events.push(...sim.drain());
  }
  return events;
}

function aimAt(sim: Sim, c: Vec3) {
  const e = sim.eye();
  sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z));
  sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
}

/** The town itself (not the copies of it, five times the size, that you're small in). */
const TOWN = MINIS.filter((m) => Math.abs(m.pos.x) < 100);
/** SCALE has already had its go at shrinking you. */
function left(sim: Sim) {
  sim.fired.add('shrunk');
  return sim;
}

const overlaps = (a: Box, b: Box) => a.min.x < b.max.x && a.max.x > b.min.x && a.min.y < b.max.y && a.max.y > b.min.y && a.min.z < b.max.z && a.max.z > b.min.z;

describe("Rivet's walker", () => {
  it('is big: its body, its eye, no kit of your own, no double jump', () => {
    const sim = walker();
    expect(sim.walker).not.toBeNull();
    expect(sim.eye().y - sim.player.pos.y).toBeCloseTo(WALKER.eye);
    expect(sim.tools.size).toBe(0);
    run(quiet(sim), 0.5);
    expect(sim.player.grounded).toBe(true);
    expect(sim.player.maxAirJumps).toBe(0);
  });

  it('walks slower than you run, and hops (a tap: no boost) under two metres', () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    const z0 = sim.player.pos.z;
    run(sim, 2, { moveZ: 1 });
    const speed = (z0 - sim.player.pos.z) / 2;
    expect(speed).toBeGreaterThan(3.5);
    expect(speed).toBeLessThan(WALKER.runSpeed + 0.01);
    let top = 0;
    const y0 = sim.player.pos.y;
    for (let i = 0; i < 120; i++) {
      sim.step({ ...idle, jumpPressed: i === 0, jumpHeld: i < 15 }, DT);
      top = Math.max(top, sim.player.pos.y - y0);
    }
    expect(sim.walker!.fuel).toBe(WALKER.boost.fuel);
    expect(top).toBeGreaterThan(0.7);
    expect(top).toBeLessThan(1.8);
  });

  it('hold jump and the boosters lift it high, burning fuel; the fuel comes back on the ground', () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    const y0 = sim.player.pos.y;
    let top = 0;
    const ev = [];
    for (let i = 0; i < 480; i++) {
      sim.step({ ...idle, jumpPressed: i === 0, jumpHeld: true }, DT);
      ev.push(...sim.drain());
      top = Math.max(top, sim.player.pos.y - y0);
    }
    expect(ev.some((x) => x.type === 'walkerBoost')).toBe(true);
    expect(top).toBeGreaterThan(12); // (over SCALE's cube, big)
    expect(top).toBeLessThan(30);
    expect(sim.walker!.fuel).toBe(0);
    run(sim, 6);
    expect(sim.player.grounded).toBe(true);
    expect(sim.walker!.fuel).toBe(WALKER.boost.fuel);
  });

  it("the boosters can't lift it out of the hole", () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    sim.player.pos = { x: HOLE.half - 2, y: groundAt(HOLE.half - 2, 0), z: 0 };
    run(sim, 0.3);
    run(sim, 4, (t) => ({ jumpPressed: t < 0.01, jumpHeld: true, moveX: 1 }));
    run(sim, 3, { moveX: 1 });
    expect(sim.player.pos.x).toBeLessThan(HOLE.half);
  });

  it('the slide button dashes it out of the way (fuel too), even in the air', () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    const x0 = sim.player.pos.x;
    const ev = run(sim, 0.22, (t) => ({ slidePressed: t < 0.01, moveX: -1 }));
    expect(ev.some((x) => x.type === 'walkerDash')).toBe(true);
    expect(x0 - sim.player.pos.x).toBeGreaterThan(4.5);
    expect(sim.walker!.fuel).toBeCloseTo(WALKER.boost.fuel - WALKER.dash.cost, 0);
    // Can't again straight away
    expect(run(sim, 0.05, { slidePressed: true }).some((x) => x.type === 'walkerDash')).toBe(false);
    // ...and on it goes at a run, not to a dead stop
    run(sim, 0.03, { moveX: -1 });
    expect(Math.hypot(sim.player.vel.x, sim.player.vel.z)).toBeGreaterThan(WALKER.runSpeed * 0.8);
    // Out of fuel: no dash
    run(sim, 2);
    sim.walker!.fuel = 5;
    expect(run(sim, 0.05, { slidePressed: true }).some((x) => x.type === 'walkerDash')).toBe(false);
  });

  it('keep the button held and it skates, on the ground or off it, till the fuel goes; let go and it runs', () => {
    const sim = quiet(walker());
    sim.fired.add('shrunk');
    sim.player.pos = { x: 0, y: groundAt(0, 160), z: 160 };
    run(sim, 0.3);
    run(sim, 0.8, (t) => ({ slidePressed: t < 0.01, slideHeld: true }));
    expect(sim.walker!.skating).toBe(true);
    expect(-sim.player.vel.z).toBeGreaterThan(WALKER.skate.speed * 0.9);
    const z = sim.player.pos.z;
    run(sim, 0.5, { slideHeld: true, jumpHeld: true, jumpPressed: true });
    expect(z - sim.player.pos.z).toBeGreaterThan(8);
    run(sim, 0.8, { moveZ: 1 });
    expect(sim.walker!.skating).toBe(false);
    expect(-sim.player.vel.z).toBeLessThan(WALKER.runSpeed + 0.1);
  });

  it('boosted into a machine, it runs it down and takes nothing for it', () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    const e = sim.enemies.find((k) => k.kind === 'hopper')!, p = sim.player.pos;
    e.alive = true;
    e.hp = 6;
    e.pos = { x: p.x, y: p.y + 1.2, z: p.z - 5 };
    const mine = sim.hp;
    const ev = run(sim, 0.3, (t) => ({ slidePressed: t < 0.01, moveZ: 1 }));
    expect(ev.some((x) => x.type === 'walkerRam')).toBe(true);
    expect(e.hp).toBeLessThan(6);
    expect(sim.hp).toBe(mine);
  });

  it("the machines are her size here, and CULL's built walkers too", () => {
    const sim = walker();
    const here = sim.enemies.filter((e) => e.pos.x < 200);
    expect(here.filter((e) => e.radius > 0.9).length).toBeGreaterThan(here.length * 0.8);
    expect(sim.enemies.filter((e) => e.kind === 'strider').length).toBeGreaterThanOrEqual(5);
  });

  it('a salvo is shared out: several of them at once, not one ten times over', () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    const p = sim.player.pos, them = sim.enemies.filter((k) => k.kind === 'drone' && k.pos.x < 200).slice(0, 3);
    them.forEach((e, i) => { e.alive = true; e.hp = 1e3; e.spawn = { x: p.x + (i - 1) * 7, y: p.y + 7, z: p.z - 14 }; e.pos = { ...e.spawn }; });
    aimAt(sim, them[1].pos);
    run(sim, 0.02);
    expect(sim.rocketMarks.length).toBeGreaterThanOrEqual(3);
    run(sim, 2.5, (t) => ({ meleePressed: t < 0.01 }));
    for (const e of them) expect(e.hp).toBeLessThan(1e3);
  });

  it("the boosters thin out at their ceiling, and where you're small it's lower than the walls", () => {
    for (const [x, z] of [[600, -30], [600, -395], [-600, -395], [0, 90]]) {
      const sim = quiet(walker());
      sim.fired.add('shrunk');
      sim.player.pos = { x, y: groundAt(x, z) + 0.1, z };
      run(sim, 0.3);
      const y0 = sim.player.pos.y;
      let top = 0;
      run(sim, 0.02, { jumpPressed: true, jumpHeld: true });
      for (let i = 0; i < 300; i++) { sim.walker!.fuel = 100; run(sim, 0.02, { jumpHeld: true }); top = Math.max(top, sim.player.pos.y - y0); }
      expect(top).toBeGreaterThan(9);
      expect(top).toBeLessThan((Math.abs(x) > 200 ? WALKER.boost.low : WALKER.boost.ceiling) + 0.5);
    }
  });

  it("fire: both arms' cannons at once", () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    run(sim, 1 / 120, { firePressed: true, fireHeld: true });
    expect(sim.shots.length).toBe(2);
    const [a, b] = sim.shots;
    expect(Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z)).toBeGreaterThan(1.5);
  });

  it('the blade button (pad R1): a salvo of rockets from its shoulders that home in and burst', () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    const e = sim.enemies.find((k) => k.kind === 'hopper')!;
    e.alive = true;
    e.hp = 1e3;
    const p = sim.player.pos;
    e.pos = { x: p.x + 6, y: p.y + 0.5, z: p.z - 18 };
    aimAt(sim, e.pos);
    const hp = e.hp;
    const ev = run(sim, 2, { meleePressed: true });
    expect(ev.filter((x) => x.type === 'rocketLaunch').length).toBe(WALKER.rockets.count);
    expect(ev.filter((x) => x.type === 'rocketBlast').length).toBe(WALKER.rockets.count);
    expect(e.hp).toBeLessThan(hp);
    expect(sim.walker!.rockets).toBeGreaterThan(0);
  });

  it('its armour takes most of every hit', () => {
    const sim = quiet(walker());
    const hp = sim.hp;
    sim.hurt(20, null);
    expect(hp - sim.hp).toBeCloseTo(20 * WALKER.armour);
  });

  it('the stomp smashes machines round its feet, then has to wait', () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    const e = sim.enemies.find((k) => k.kind === 'hopper')!;
    e.alive = true;
    e.pos = { x: sim.player.pos.x + 3, y: sim.player.pos.y + 0.5, z: sim.player.pos.z };
    const ev = run(sim, 0.1, { linePressed: true });
    expect(ev.some((x) => x.type === 'stomp')).toBe(true);
    expect(e.alive).toBe(false);
    expect(sim.walker!.stomp).toBeGreaterThan(0);
    const again = run(sim, 0.1, { linePressed: true });
    expect(again.some((x) => x.type === 'stomp')).toBe(false);
  });

  it('the stomp says where it landed and how far it reaches (for its shockwave), every time', () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    for (let i = 0; i < 2; i++) {
      const ev = run(sim, 0.1, { linePressed: true });
      const s = ev.filter((x) => x.type === 'stomp');
      expect(s).toHaveLength(1);
      const e = s[0] as Extract<SimEvent, { type: 'stomp' }>;
      expect(e.radius).toBe(WALKER.stomp.radius);
      expect(e.heavy).toBe(false);
      expect(Math.hypot(e.at.x - sim.player.pos.x, e.at.z - sim.player.pos.z)).toBeLessThan(0.5);
      run(sim, WALKER.stomp.reload);
    }
    // Down out of a dive: the heavier one, further
    sim.player.pos = { ...sim.player.pos, y: sim.player.pos.y + 6 };
    sim.player.vel = { x: 0, y: 0, z: 0 };
    sim.player.grounded = false;
    const ev = run(sim, 0.6, (t) => ({ linePressed: t < 0.01 }));
    const heavy = ev.find((x) => x.type === 'stomp') as Extract<SimEvent, { type: 'stomp' }> | undefined;
    expect(heavy?.heavy).toBe(true);
    expect(heavy!.radius).toBeGreaterThan(WALKER.stomp.radius);
  });

  it('the cannon (the blast button) reloads fast', () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    expect(sim.blastCooldown).toBe(WALKER.reload);
  });
});

describe("SCALE's town", () => {
  it('the main street is clear where you start, but for cars', () => {
    const start = { min: { x: -1.2, y: groundAt(0, 70), z: 66 }, max: { x: 1.2, y: groundAt(0, 70) + 4, z: 72 } };
    for (const m of MINIS) if (m.kind !== 'car') for (const b of miniBoxes(m)) expect(overlaps(b, start)).toBe(false);
  });

  it('the town is small: houses round her ankles, offices to her chest, only skyscrapers taller than her', () => {
    for (const m of TOWN) {
      if (m.kind === 'house' || m.kind === 'tree' || m.kind === 'car' || m.kind === 'train') expect(m.h).toBeLessThanOrEqual(WALKER.crush);
      if (m.kind === 'office') expect(m.h).toBeGreaterThan(WALKER.crush);
      if (m.kind === 'office') expect(m.h).toBeLessThan(WALKER.body.hi.y);
      if (m.kind === 'tower') expect(m.h).toBeGreaterThan(WALKER.body.hi.y);
    }
    expect(MINIS.filter((m) => m.kind === 'house').length).toBeGreaterThan(60);
  });

  it('she walks straight through the houses (and they go); the office blocks stop her', () => {
    const sim = left(quiet(walker()));
    const house = TOWN.find((m) => m.kind === 'house' && m.pos.x > 9 && m.pos.z < 66)!;
    sim.player.pos = { x: house.pos.x, y: 0, z: house.pos.z + 3.5 };
    sim.player.yaw = 0;
    run(sim, 0.3);
    const ev = run(sim, 1.6, { moveZ: 1 });
    expect(ev.some((x) => x.type === 'crushed')).toBe(true);
    expect(ev.some((x) => x.type === 'broken' && x.group === house.group)).toBe(true);
    expect(sim.player.pos.z).toBeLessThan(house.pos.z - 1);
    // An office block: she stops at it
    const office = MINIS.find((m) => m.kind === 'office' && m.pos.x > 9)!;
    const sim2 = quiet(walker());
    sim2.player.pos = { x: office.pos.x, y: 0, z: office.pos.z + 4.5 };
    run(sim2, 0.3);
    const ev2 = run(sim2, 2, { moveZ: 1 });
    expect(ev2.some((x) => x.type === 'broken' && x.group === office.group)).toBe(false);
    expect(sim2.player.pos.z).toBeGreaterThan(office.pos.z + 1);
  });

  it('the skyscrapers are too tall to hop, and one shot down opens a way through', () => {
    const towers = WALKER_LEVEL.blocks.filter((b) => b.group?.startsWith('towers'));
    expect(towers.length).toBe(TOWERS.columns);
    expect(Math.min(...towers.map((b) => b.max.y))).toBeGreaterThan(5);
    const sim = quiet(walker());
    const x = -36 + TOWERS.size * 7.5; // (one over the main street, clear of the lift)
    sim.player.pos = { x, y: groundAt(x, TOWERS.z + 9), z: TOWERS.z + 9 };
    run(sim, 0.3);
    const ev = [];
    for (let i = 0; i < 6; i++) {
      aimAt(sim, { x, y: groundAt(x, TOWERS.z + 9) + 1.5, z: TOWERS.z + 2.1 });
      ev.push(...run(sim, 1.2, { blastPressed: true }));
      ev.push(...run(sim, 0.05));
    }
    expect(ev.some((k) => k.type === 'broken')).toBe(true);
    run(sim, 6, { moveZ: 1 });
    expect(sim.player.pos.z).toBeLessThan(TOWERS.z - 2.5);
    expect(Math.abs(x)).toBeLessThan(MAIN.half);
  });

  it('walking into the plaza wakes SCALE', () => {
    const sim = quiet(walker());
    sim.player.pos = { x: 0, y: groundAt(0, PLAZA.z0 + 1), z: PLAZA.z0 + 1 };
    run(sim, 0.2);
    const ev = run(sim, 2, { moveZ: 1 });
    expect(ev.some((x) => x.type === 'bossIntro')).toBe(true);
    expect(sim.cinema).toBe(true);
  });
});

describe('SCALE', () => {
  function fight() {
    const sim = quiet(walker());
    sim.player.pos = { x: 0, y: SCALE_HOME.y, z: SCALE_HOME.z + 20 };
    run(sim, 0.2);
    run(sim, SCALE.introTime + 0.5);
    expect(sim.boss!.mode).toBe('idle');
    sim.hp = 1e6;
    return sim;
  }

  it("once it's awake there's no leaving its ring: walk, boost or dash at any side and you stay in", () => {
    // (yaw 0 faces north, -z; forward is moveZ 1)
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const sim = fight();
      sim.boss!.scale!.next = 1e3; // (it holds still: no slam to hop)
      sim.player.yaw = yaw;
      run(sim, 9, (t) => ({ moveZ: 1, jumpPressed: Math.floor(t * 2) % 3 === 0, jumpHeld: true, slidePressed: Math.floor(t * 3) % 2 === 0 }));
      const p = sim.player.pos;
      expect(Math.abs(p.x)).toBeLessThan(RING.half);
      expect(p.z).toBeLessThan(RING.z0);
      expect(p.z).toBeGreaterThan(RING.z1);
      // (and it got right up against that side)
      const gap = yaw === 0 ? p.z - RING.z1 : yaw === Math.PI ? RING.z0 - p.z : yaw > 0 ? p.x + RING.half : RING.half - p.x;
      expect(gap).toBeLessThan(WALKER.body.hi.x + 0.5);
    }
  });

  it("and wherever you can stand in the ring, SCALE can get to you (big or small)", () => {
    const sim = fight();
    const b = sim.boss!, s = b.scale!;
    const r = WALKER.body.hi.x;
    const xs = [-RING.half + r, 0, RING.half - r], zs = [RING.z0 - r, (RING.z0 + RING.z1) / 2, RING.z1 + r];
    for (const size of [SCALE.big, 1]) {
      s.size = size;
      const pad = size * SCALE.core + 1; // (how far in from its arena's edge it keeps its middle)
      for (const x of xs)
        for (const z of zs) {
          const feet = { x, y: groundAt(x, z), z };
          // As close as it can come
          b.pos = { x: Math.max(s.min.x + pad, Math.min(s.max.x - pad, x)), y: b.pos.y, z: Math.max(s.min.z + pad, Math.min(s.max.z - pad, z)) };
          expect(scaleTouches(b, bodyBox(feet, WALKER.body)), `size ${size} at ${x}, ${z}`).toBe(true);
        }
    }
  });

  it('down, the ring comes down with you: a retry starts outside it, and you walk back in', () => {
    const sim = fight();
    sim.hp = 0.01;
    sim.hurt(100, null);
    run(sim, 6);
    expect(sim.boss!.mode).toBe('dormant');
    sim.player.pos = { x: RING.half + 3, y: SCALE_HOME.y, z: -100 };
    run(sim, 0.1, { moveX: 1 });
    expect(sim.player.pos.x).toBeGreaterThan(RING.half);
  });

  it('big, shots glance off it', () => {
    const sim = fight();
    const b = sim.boss!;
    const hp = b.hp;
    aimAt(sim, { x: b.pos.x, y: b.pos.y + 4, z: b.pos.z });
    const ev = run(sim, 0.5, { fireHeld: true, firePressed: true });
    expect(ev.some((x) => x.type === 'deflected')).toBe(true);
    expect(b.hp).toBe(hp);
  });

  it('it slams, and the ring rolls out across the street (a hop clears it)', () => {
    const sim = fight();
    const ev = run(sim, 8, (t) => ({ jumpPressed: Math.floor(t * 4) % 4 === 0, jumpHeld: true }));
    expect(ev.some((x) => x.type === 'scaleSlam')).toBe(true);
  });

  it('break a handle and it shrinks, open; it grows back with one fewer; the last one, and it shrinks YOU', () => {
    const sim = fight();
    const b = sim.boss!;
    const breakOne = () => {
      const a = AXES.find((k) => b.scale!.handles[k] > 0)!;
      let broke = false;
      for (let i = 0; i < 40 && !broke; i++) {
        aimAt(sim, handlePos(b, a));
        broke = run(sim, 0.2, { fireHeld: true, firePressed: true, blastPressed: i % 6 === 0 }).some((x) => x.type === 'handleBroke');
      }
      expect(broke).toBe(true);
    };
    breakOne();
    expect(handlesLeft(b)).toBe(2);
    run(sim, SCALE.shrinkTime + 0.1);
    expect(b.scale!.size).toBeCloseTo(1);
    expect(['dazed', 'dash']).toContain(b.mode);
    // Small: shots get in
    const hp = b.hp;
    aimAt(sim, { x: b.pos.x, y: b.pos.y + SCALE.float, z: b.pos.z });
    run(sim, 0.3, { fireHeld: true });
    expect(b.hp).toBeLessThan(hp);
    // A while small, and it grows back
    run(sim, SCALE.smallTime + SCALE.growTime + 1);
    expect(b.scale!.size).toBeCloseTo(SCALE.big);
    breakOne();
    run(sim, SCALE.smallTime + SCALE.growTime + 1.5);
    breakOne();
    expect(handlesLeft(b)).toBe(0);
    run(sim, SCALE.smallTime + 6);
    expect(b.scale!.act).toBe(2);
    expect(b.scale!.size).toBe(SCALE.huge.size);
    expect(sim.player.pos.x).toBeGreaterThan(500); // (in the big copy of the square)
  });

  it('boost up over it and dive (the stomp button in the air) onto a handle: it takes the weight of you, and you bounce', () => {
    const sim = fight();
    const b = sim.boss!;
    b.scale!.next = 99; // (it holds still)
    const h = handlePos(b, 'x');
    sim.player.pos = { x: h.x, y: h.y + 2.5, z: h.z };
    sim.player.vel = { x: 0, y: 0, z: 0 };
    sim.player.grounded = false;
    const before = b.scale!.handles.x;
    const ev = run(sim, 0.4, (t) => ({ linePressed: t < 0.01 }));
    expect(ev.some((x) => x.type === 'walkerDive')).toBe(true);
    expect(ev.some((x) => x.type === 'diveHit')).toBe(true);
    expect(before - b.scale!.handles.x).toBe(WALKER.dive.handle);
    expect(ev.some((x) => x.type === 'hurt')).toBe(false);
  });

  it('dive onto it small and it takes a big hit; dive to the ground and the stomp is a heavier one', () => {
    const sim = fight();
    const b = sim.boss!;
    b.scale!.handles.x = 0.1;
    b.scale!.next = 99;
    aimAt(sim, handlePos(b, 'x'));
    for (let i = 0; i < 60 && b.mode !== 'dazed'; i++) run(sim, 0.1, { fireHeld: true, firePressed: true });
    run(sim, SCALE.shrinkTime + 0.1);
    b.mode = 'dazed';
    b.scale!.dash = null;
    b.scale!.next = 99;
    const c = { x: b.pos.x, y: b.pos.y + SCALE.float, z: b.pos.z };
    sim.player.pos = { x: c.x, y: c.y + 4, z: c.z };
    sim.player.vel = { x: 0, y: 0, z: 0 };
    sim.player.grounded = false;
    const hp = b.hp;
    const ev = run(sim, 0.3, (t) => ({ linePressed: t < 0.01 }));
    expect(ev.some((x) => x.type === 'diveHit')).toBe(true);
    expect(b.hp).toBeLessThan(hp);
  });

  it("come down on it small and it's knocked flying: away from you, no dash straight back, no touch on the way", () => {
    const sim = fight();
    const b = sim.boss!;
    b.scale!.handles.x = 0.1;
    b.scale!.next = 99;
    aimAt(sim, handlePos(b, 'x'));
    for (let i = 0; i < 60 && b.mode !== 'dazed'; i++) run(sim, 0.1, { fireHeld: true, firePressed: true });
    run(sim, SCALE.shrinkTime + 0.1);
    // It's dashing at you as you come down on it (slightly to its near side)
    b.mode = 'dazed';
    b.scale!.dash = null;
    b.scale!.next = 0.05;
    const c = { x: b.pos.x, y: b.pos.y + SCALE.float, z: b.pos.z };
    sim.player.pos = { x: c.x, y: c.y + 4, z: c.z + 0.6 };
    sim.player.vel = { x: 0, y: 0, z: 0 };
    sim.player.grounded = false;
    sim.invuln = 0;
    const was = { ...b.pos };
    const ev = run(sim, 0.35, (t) => ({ linePressed: t < 0.01 }));
    expect(ev.some((x) => x.type === 'diveHit')).toBe(true);
    expect(ev.some((x) => x.type === 'scalePunted')).toBe(true);
    // Away from where you came down (you were on its +z side), and some way
    const after = [...ev, ...run(sim, SCALE.punt.time + 0.3)];
    expect(b.pos.z).toBeLessThan(was.z - 4);
    expect(Math.hypot(b.pos.x - sim.player.pos.x, b.pos.z - sim.player.pos.z)).toBeGreaterThan(6);
    expect(after.some((x) => x.type === 'hurt')).toBe(false);
    // ...and it waits before it comes at you again
    expect(b.mode).toBe('dazed');
  });

  it("big, a dive on a handle doesn't knock it about", () => {
    const sim = fight();
    const b = sim.boss!;
    b.scale!.next = 99;
    const h = handlePos(b, 'x');
    const was = { ...b.pos };
    sim.player.pos = { x: h.x, y: h.y + 2.5, z: h.z };
    sim.player.vel = { x: 0, y: 0, z: 0 };
    sim.player.grounded = false;
    const ev = run(sim, 0.6, (t) => ({ linePressed: t < 0.01 }));
    expect(ev.some((x) => x.type === 'diveHit')).toBe(true);
    expect(ev.some((x) => x.type === 'scalePunted')).toBe(false);
    expect(Math.hypot(b.pos.x - was.x, b.pos.z - was.z)).toBeLessThan(0.5);
  });
});

describe('the story order', () => {
  it('the walker comes after NORMAL, before CLIP, and a save past it is offered it', async () => {
    const { missionNumber, nextMission, renumber } = await import('../src/story/order');
    expect(missionNumber('walker')).toBe(missionNumber('mission6') + 1);
    expect(missionNumber('mission7')).toBe(missionNumber('walker') + 1);
    expect(nextMission(['mission1', 'mission2', 'mission3', 'depthworks', 'mission4', 'railyard', 'mission5', 'mission6'])).toBe('walker');
    expect(nextMission(['mission1', 'mission2', 'mission3', 'depthworks', 'mission4', 'railyard', 'mission5', 'mission6', 'mission7', 'mission8', 'sortie', 'mission9'])).toBe('walker');
    expect(nextMission(['mission1', 'mission2', 'mission3', 'depthworks', 'mission4', 'mission5', 'mission6'])).toBe('railyard'); // (a save from before the rail yard: offered it)
    expect(nextMission(['mission1', 'mission2', 'mission3', 'mission4'])).toBe('railyard'); // (past RAY: no Depth Works)
    expect(renumber([{ who: 'TABLE', text: 'MISSION 8: NEAR PLANE.' }], 'mission7')[0].text).toBe(`MISSION ${missionNumber('mission7')}: NEAR PLANE.`);
  });
});

describe('the walker, made for a rampage', () => {
  it('its guns never overheat: held down for seconds on end, they keep firing', () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    const ev = run(sim, 5, { fireHeld: true });
    expect(ev.some((e) => e.type === 'overheat')).toBe(false);
    expect(sim.overheated).toBe(false);
    expect(ev.filter((e) => e.type === 'fire').length).toBeGreaterThan(40);
  });

  it('its shell is big, and bursts in an electric explosion: a whole group takes it, and the arcs find them', () => {
    const sim = quiet(walker());
    sim.player.pos = { x: 0, y: groundAt(0, -56), z: -56 };
    run(sim, 0.3);
    const drones = sim.enemies.filter((e) => e.kind === 'drone').slice(0, 3);
    expect(drones.length).toBe(3);
    // Three machines 5 m apart: a shell at the middle one reaches the other two
    drones.forEach((e, i) => {
      e.alive = true;
      e.hp = 20;
      e.pos = { x: (i - 1) * 5, y: SCALE_HOME.y + 3, z: -80 };
      e.spawn = { ...e.pos }; // (they keep to where they were put)
    });
    aimAt(sim, drones[1].pos);
    const ev = run(sim, 1, (t) => ({ blastPressed: t === 0 }));
    const fired = sim.shots.length;
    expect(fired).toBe(0);
    const burst = ev.find((e) => e.type === 'shellBurst');
    expect(burst).toBeDefined();
    expect(drones.every((e) => e.hp < 20)).toBe(true);
    if (burst?.type === 'shellBurst') expect(burst.arcs.length).toBeGreaterThanOrEqual(3);
  });

  it('a shell into the car park takes out a whole patch of it at once', () => {
    const sim = quiet(walker());
    sim.player.pos = { x: 4, y: 0, z: 100 };
    run(sim, 0.3);
    aimAt(sim, { x: 20, y: 0.3, z: 112 });
    const ev = run(sim, 1, (t) => ({ blastPressed: t === 0 }));
    expect(ev.some((e) => e.type === 'shellBurst')).toBe(true);
    expect(ev.filter((e) => e.type === 'broken').length).toBeGreaterThanOrEqual(4);
  });

  it("the stage is longer: up the hill, over the top, down onto the motorway's bank, through the jam to the suburbs", () => {
    const sim = quiet(walker());
    sim.player.pos = { x: 0, y: 0.1, z: 208 };
    run(sim, 0.3);
    let top = 0, onBank = false;
    for (let t = 0; t < 30 && sim.player.pos.z > 80; t += 0.5) {
      run(sim, 0.5, { moveZ: 1 });
      top = Math.max(top, sim.player.pos.y);
      if (sim.player.pos.z < BANK.z0 - 4 && sim.player.pos.z > BANK.z1 + 4 && sim.player.pos.y > BANK.h - 0.1) onBank = true;
    }
    expect(top).toBeGreaterThan(HILL.h - 0.1); // (up the stair, over the hill)
    expect(onBank).toBe(true);
    expect(sim.player.pos.z).toBeLessThan(80);
  });

  it('and longer still: the quarry, the reservoir, the football ground first, about 165 m more before the hill', () => {
    expect(WALKER_LEVEL.spawn.z - 208).toBeGreaterThan(160);
    expect(WALKER_LEVEL.spawn.y).toBe(QUARRY.floor);
    expect(WALKER_LEVEL.checkpoints.length).toBe(10);
    for (const id of ['walkerQuarry', 'walkerReservoir', 'walkerStadium', 'walkerDrop']) {
      expect(WALKER_LEVEL.triggers!.some((t) => t.id === id), id).toBe(true);
      expect(WALKER_LINES[id]?.length, id).toBeGreaterThan(0);
    }
    expect(WALKER_LINES.dropship7?.length).toBeGreaterThan(0);
    expect(WALKER_LEVEL.dropships!.length).toBe(7);
  });

  it('the quarry: its benches are cliffs, boosted up one at a time (the fuel back on each), out onto the rim', () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    expect(sim.player.grounded).toBe(true);
    // Just walking, she's stopped at the first bench
    for (let t = 0; t < 12; t += 0.5) run(sim, 0.5, { moveZ: 1 });
    expect(sim.player.pos.z).toBeGreaterThan(QUARRY.z1 + QUARRY.bench * 2);
    expect(sim.player.pos.y).toBeCloseTo(QUARRY.floor, 0);
    // Boost up: bench by bench (land, let the fuel come back, go again)
    for (const top of [...QUARRY.benches, 0]) {
      run(sim, 1.2);
      for (let t = 0; t < 4 && !(sim.player.grounded && sim.player.pos.y > top - 0.2); t += 0.1) run(sim, 0.1, { moveZ: 1, jumpHeld: true, ...(t === 0 ? { jumpPressed: true } : {}) });
      expect(sim.player.pos.y, `up to ${top}`).toBeGreaterThan(top - 0.2);
    }
    for (let t = 0; t < 2 && sim.player.pos.z > QUARRY.z1 - 2; t += 0.1) run(sim, 0.1, { moveZ: 1 });
    expect(sim.player.pos.z).toBeLessThan(QUARRY.z1);
    expect(sim.player.pos.y).toBeCloseTo(0, 0);
  });

  it('or the haul road: up the east side a step at a time, never a boost', () => {
    const sim = quiet(walker());
    sim.player.pos = { x: (QUARRY.road.x0 + QUARRY.road.x1) / 2, y: QUARRY.floor + 0.1, z: QUARRY.road.z0 + 4 };
    run(sim, 0.3);
    for (let t = 0; t < 14 && sim.player.pos.z > QUARRY.z1 - 2; t += 0.25) run(sim, 0.25, { moveZ: 1 });
    expect(sim.player.pos.z).toBeLessThan(QUARRY.z1);
    expect(sim.player.pos.y).toBeCloseTo(0, 0);
    let last = QUARRY.floor;
    for (let z = QUARRY.road.z0 + 2; z > QUARRY.z1; z -= 0.25) {
      const y = groundAt((QUARRY.road.x0 + QUARRY.road.x1) / 2, z);
      expect(y - last, `at z ${z}`).toBeLessThan(WALKER.stepUp);
      last = y;
    }
  });

  it("the reservoir: the swing bridge's open; run and boost over the gap, or fall in and wade, floating", () => {
    expect(RESERVOIR.gap.z0 - RESERVOIR.gap.z1).toBeGreaterThanOrEqual(10);
    expect(groundAt(0, (RESERVOIR.gap.z0 + RESERVOIR.gap.z1) / 2)).toBe(RESERVOIR.bed);
    const sim = quiet(walker());
    sim.player.pos = { x: 0, y: 0.1, z: RESERVOIR.gap.z0 + 12 };
    run(sim, 0.3);
    for (let t = 0; t < 4 && sim.player.pos.z > RESERVOIR.gap.z0 + 0.8; t += 0.05) run(sim, 0.05, { moveZ: 1 });
    for (let t = 0; t < 4 && !(sim.player.grounded && t > 0.3); t += 0.05) run(sim, 0.05, { moveZ: 1, jumpHeld: true, ...(t === 0 ? { jumpPressed: true } : {}) });
    expect(sim.player.pos.z).toBeLessThan(RESERVOIR.gap.z1);
    expect(sim.player.pos.y).toBeGreaterThan(-0.2);
    // Walk off the end instead: in the water, down on the bed, floaty, and a jump gets her out the far side
    const wet = quiet(walker());
    wet.player.pos = { x: 0, y: 0.1, z: RESERVOIR.gap.z0 + 3 };
    run(wet, 0.3);
    for (let t = 0; t < 3; t += 0.1) run(wet, 0.1, { moveZ: 1 });
    expect(wet.player.pos.y).toBeLessThan(-1);
    expect(wet.player.inWater).toBe(true);
    for (let t = 0; t < 6 && !(wet.player.grounded && wet.player.pos.y > -0.2); t += 0.1) run(wet, 0.1, { moveZ: 1, jumpHeld: true, ...(Math.round(t * 10) % 10 === 0 ? { jumpPressed: true } : {}) });
    expect(wet.player.pos.y).toBeGreaterThan(-0.2);
    expect(wet.player.pos.z).toBeLessThan(RESERVOIR.gap.z1);
    expect(MINIS.some((m) => m.kind === 'tower' && m.hp === 0 && m.pos.x === VALVE_TOWER.x && m.pos.z === VALVE_TOWER.z)).toBe(true);
  });

  it('the football ground: the stands step up a metre at a time, cranes at the corners, the first drop-ship over the pitch', () => {
    for (let x = 0; x <= HOLE.half - 0.5; x += 0.5) expect(groundAt(x + 0.5, 240) - groundAt(x, 240), `at x ${x}`).toBeLessThan(WALKER.stepUp);
    expect(groundAt(HOLE.half - 1, 240)).toBe(3);
    expect(MINIS.filter((m) => m.kind === 'crane' && m.pos.z < STADIUM.z0 && m.pos.z > STADIUM.z1).length).toBe(4);
    const first = WALKER_LEVEL.dropships![0];
    expect(first.at.z).toBeLessThan(STADIUM.pitch.z0);
    expect(first.at.z).toBeGreaterThan(STADIUM.pitch.z1);
    // Straight up the street, through the ground and on to the hill's stair
    const sim = quiet(walker());
    sim.player.pos = { x: 0, y: 0.1, z: RESERVOIR.z1 + 2 };
    run(sim, 0.3);
    for (let t = 0; t < 14; t += 0.25) run(sim, 0.25, { moveZ: 1 });
    // (SCALE's pulled the end stand up across it: its handle lets it down flat)
    const stand = sim.stretches.find((q) => q.spec.kind === 'gate')!;
    expect(stand.state).toBe('held');
    expect(sim.player.pos.z).toBeGreaterThan(211);
    for (let i = 0; i < 30 && stand.state === 'held'; i++) {
      aimAt(sim, stretchHandle(stand));
      run(sim, 0.1, { fireHeld: true, firePressed: true });
    }
    expect(stand.state).not.toBe('held');
    sim.player.yaw = 0;
    for (let t = 0; t < 4 && sim.player.pos.z > 206; t += 0.25) run(sim, 0.25, { moveZ: 1 });
    expect(sim.player.pos.z).toBeLessThan(206);
  });

  it('or the low road: round the foot of the hill, through the allotments, to the farm, never up', () => {
    const sim = quiet(walker());
    sim.player.pos = { x: -28, y: 0, z: 208 };
    run(sim, 0.3);
    let top = 0;
    for (let t = 0; t < 20 && sim.player.pos.z > 140; t += 0.5) {
      run(sim, 0.5, { moveZ: 1 });
      top = Math.max(top, sim.player.pos.y);
    }
    expect(sim.player.pos.z).toBeLessThan(140);
    expect(top).toBeLessThan(1);
  });

  it("the land has its ups and downs: a hill, the bank, the terrace, the arena's steps and monuments", () => {
    expect(groundAt(0, 175)).toBeGreaterThan(HILL.h);
    expect(groundAt(-26, 175)).toBeLessThan(1); // (a lane, on the stair's foot)
    expect(groundAt(0, 120)).toBeCloseTo(BANK.h + 0.04);
    expect(groundAt(20, 120)).toBe(0);
    expect(groundAt(-20, 60)).toBe(TIER.suburbs.y + 1);
    const Q = TIER.square.y;
    expect(groundAt(-26, -100)).toBe(Q + 1); // (the steps round SCALE's square)
    expect(groundAt(-30, -100)).toBe(Q + 2);
    expect(groundAt(-12, -112)).toBeCloseTo(Q + 2.7);
    expect(groundAt(SCALE_HOME.x, SCALE_HOME.z)).toBe(Q); // (SCALE's own ground stays flat)
    expect(SCALE_HOME.y).toBe(Q);
    // Every rise you can walk up is a step the walker takes; the rest are cliffs to boost up
    expect(WALKER.stepUp).toBeGreaterThan(1);
  });

  it("the whole way's a climb: the main street only ever goes up from the bank to SCALE's square, a step at a time", () => {
    let last = groundAt(0, BANK.z0 - 2);
    for (let z = BANK.z0 - 2; z > PLAZA.z0 - 4; z -= 0.25) {
      if (Math.abs(z - TOWERS.z) < 2.5) continue; // (the towers across it)
      const y = groundAt(0, z);
      expect(y, `at z ${z}`).toBeGreaterThanOrEqual(last - 0.05);
      expect(y - last, `at z ${z}`).toBeLessThan(WALKER.stepUp);
      last = y;
    }
    expect(SCALE_HOME.y).toBeGreaterThan(8);
    expect(TIER.suburbs.y).toBeLessThan(TIER.downtown.y);
    expect(TIER.downtown.y).toBeLessThan(TIER.towers.y);
    expect(TIER.towers.y).toBeLessThan(TIER.square.y);
  });

  it("walk up the town: through the suburbs, up over the railway into downtown, up to the towers", () => {
    const sim = left(quiet(walker()));
    sim.hp = 1e6; // (the train, and the shops shutting: tests/proportion.test.ts)
    sim.player.pos = { x: 0, y: groundAt(0, 90) + 0.1, z: 90 };
    run(sim, 0.3);
    for (let t = 0; t < 40 && sim.player.pos.z > TOWERS.z + 6; t += 0.5) run(sim, 0.5, { moveZ: 1 });
    expect(sim.player.pos.z).toBeLessThan(TOWERS.z + 6);
    expect(sim.player.pos.y).toBeCloseTo(TIER.towers.y, 0);
  });

  it("and behind the towers, the grand stair up to the square", () => {
    const sim = quiet(walker());
    sim.player.pos = { x: 0, y: TIER.towers.y + 0.1, z: TOWERS.z - 3 };
    run(sim, 0.3);
    for (let t = 0; t < 8 && sim.player.pos.z > PLAZA.z0 - 3; t += 0.25) run(sim, 0.25, { moveZ: 1 });
    expect(sim.player.pos.z).toBeLessThan(PLAZA.z0 - 3);
    expect(sim.player.pos.y).toBeCloseTo(TIER.square.y, 0);
  });

  it("nothing in the town hangs off a tier's edge, and its landmarks are all still there", () => {
    for (const m of TOWN) {
      const hx = (m.turn ? m.d : m.w) / 2, hz = (m.turn ? m.w : m.d) / 2;
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) expect(Math.abs(groundAt(m.pos.x + dx * hx, m.pos.z + dz * hz) - m.pos.y), `${m.kind} at ${m.pos.x}, ${m.pos.z}`).toBeLessThanOrEqual(0.6);
    }
    const at = (kind: string, x: number, z: number) => MINIS.some((m) => m.kind === kind && Math.hypot(m.pos.x - x, m.pos.z - z) < 0.5);
    expect(at('tower', WATER_TOWER.x, WATER_TOWER.z)).toBe(true);
    expect(at('tower', GUN_TOWER.x, GUN_TOWER.z)).toBe(true);
    for (const kind of ['church', 'fountain', 'bandstand', 'station', 'crane', 'factory']) expect(MINIS.filter((m) => m.kind === kind).length, kind).toBeGreaterThan(0);
    expect(TOWN.filter((m) => m.kind === 'church').length).toBe(2);
  });

  it("SCALE's shockwaves roll along the ground: up on the arena's steps they pass under you", () => {
    const Q = TIER.square.y;
    const ring = { centre: { x: 0, y: Q, z: -100 }, r: 28, hit: false };
    expect(scaleRingHits(ring, { x: 0, y: Q, z: -72 })).toBe(true);
    expect(scaleRingHits(ring, { x: 0, y: groundAt(-26, -100), z: -72 })).toBe(false);
    expect(scaleRingHits(ring, { x: 0, y: Q + 0.5, z: -72 })).toBe(true); // (not on the low steps)
  });

  it('there are more machines, and more health, than there were', () => {
    expect(WALKER_LEVEL.enemies.length).toBeGreaterThanOrEqual(30);
    expect(WALKER_LEVEL.pickups.length).toBeGreaterThanOrEqual(14);
  });
});

describe('SCALE\'s town, coming down', () => {
  it('has the new kinds: flats, factories, a tank farm, silos, cranes, billboards', () => {
    for (const k of ['apartment', 'factory', 'fuel', 'silo', 'crane', 'billboard'] as const) expect(MINIS.some((m) => m.kind === k && m.group)).toBe(true);
    expect(MINIS.filter((m) => m.kind === 'fuel').length).toBeGreaterThanOrEqual(5);
    expect(miniFall('crane')).toBe('topple');
    expect(miniFall('apartment')).toBe('sink');
    expect(miniFall('house')).toBe('squash');
  });

  it('no machine starts inside a building', () => {
    const boxes = MINIS.flatMap((m) => miniBoxes(m));
    for (const e of WALKER_LEVEL.enemies) {
      const at = e.pos;
      expect(boxes.some((b) => at.x > b.min.x && at.x < b.max.x && at.y > b.min.y && at.y < b.max.y && at.z > b.min.z && at.z < b.max.z), `${e.kind} at ${at.x},${at.z}`).toBe(false);
    }
  });

  /** A tower downtown with something breakable on the far side of it (from the south). */
  function towerWithNeighbour() {
    for (const t of MINIS) {
      if (t.kind !== 'tower' || !t.group?.startsWith('mini')) continue;
      const half = Math.max(t.w, t.d) / 2;
      const n = MINIS.find((m) => m !== t && m.group && miniBoxes(m).some((b) =>
        b.max.x > t.pos.x - half * 0.5 && b.min.x < t.pos.x + half * 0.5 && b.max.z > t.pos.z - half - t.h + 0.5 && b.min.z < t.pos.z - half));
      if (n) return { t, n };
    }
    throw new Error('no tower with a neighbour north of it');
  }

  it('a tower falls away from you, lands when it should, and takes what it lands on with it', () => {
    const sim = quiet(walker());
    const { t, n } = towerWithNeighbour();
    sim.player.pos = { x: t.pos.x, y: 0, z: t.pos.z + 8 };
    run(sim, 0.2);
    sim.cullGroup(t.group!, 'broken');
    const broke = sim.drain().find((e) => e.type === 'broken');
    expect(broke?.type === 'broken' && broke.fall!.z).toBeLessThan(-0.9);
    const early = run(sim, toppleTime(t.h) - 0.1);
    expect(early.some((e) => e.type === 'toppled')).toBe(false);
    expect(sim.culled.has(n.group!)).toBe(false);
    const ev = run(sim, 0.2);
    expect(ev.some((e) => e.type === 'toppled')).toBe(true);
    expect(sim.culled.has(n.group!)).toBe(true);
  });

  it("a toppled tower lands on CULL's machines too", () => {
    const sim = quiet(walker());
    const { t } = towerWithNeighbour();
    sim.player.pos = { x: t.pos.x, y: 0, z: t.pos.z + 8 };
    run(sim, 0.2);
    // (a hopper: the rammers are too broad, since round 172, for the gap this test finds by the next building)
    const e = createEnemy({ kind: 'hopper', pos: v3(0, 0.6, 0) });
    sim.enemies.push(e);
    e.aware = false;
    e.hp = 10;
    // (somewhere clear along the way it'll fall)
    const boxes = MINIS.filter((m) => m !== t).flatMap((m) => miniBoxes(m));
    const half = Math.max(t.w, t.d) / 2;
    let z = t.pos.z - half - 0.8;
    while (boxes.some((b) => t.pos.x > b.min.x - 0.6 && t.pos.x < b.max.x + 0.6 && z > b.min.z - 0.6 && z < b.max.z + 0.6)) z -= 0.25;
    expect(z).toBeGreaterThan(t.pos.z - half - t.h + 0.5);
    e.pos = { x: t.pos.x, y: 0.6, z };
    e.spawn = { ...e.pos };
    sim.cullGroup(t.group!, 'broken');
    run(sim, toppleTime(t.h) + 0.1);
    expect(e.alive).toBe(false);
  });

  it('a fuel tank goes up, and sets off the tank next to it, one after another', () => {
    const sim = quiet(walker());
    sim.player.pos = { x: 0, y: groundAt(0, 60), z: 60 };
    run(sim, 0.2);
    const tanks = MINIS.filter((m) => m.kind === 'fuel' && m.pos.x > 10 && m.pos.z < 100); // (the works')
    sim.cullGroup(tanks[0].group!, 'broken');
    const ev = run(sim, FUEL.delay * 6);
    expect(ev.filter((e) => e.type === 'fuelBoom').length).toBeGreaterThanOrEqual(3);
    for (const k of tanks) expect(sim.culled.has(k.group!)).toBe(true);
  });
});

describe("the walker's beam", () => {
  function facingCar() {
    const sim = quiet(walker());
    sim.player.pos = { x: 0, y: groundAt(0, 100), z: 100 };
    run(sim, 0.3);
    const car = MINIS.find((m) => m.kind === 'car' && m.pos.x > 12 && m.pos.z > 108)!;
    aimAt(sim, { x: car.pos.x, y: car.pos.y + car.h / 2, z: car.pos.z });
    return { sim, car };
  }

  it('picks up the car on the crosshair (lifted off the town), pulls it in, then throws it', () => {
    const { sim, car } = facingCar();
    expect(sim.grabTarget()).toBe(car);
    expect(sim.walkerUse).toBe('grab');
    const ev = run(sim, 0.05, (t) => ({ usePressed: t === 0 }));
    expect(ev.some((e) => e.type === 'lifted' && e.group === car.group)).toBe(true);
    expect(sim.carried?.spec).toBe(car);
    // Pulling in: it can't be thrown yet; then it can
    expect(sim.walkerUse).toBe(null);
    run(sim, WALKER.grab.pull);
    expect(sim.walkerUse).toBe('throw');
    sim.player.pitch = -0.15;
    run(sim, 0.05, (t) => ({ usePressed: t === 0 }));
    expect(sim.carried).toBeNull();
    expect(sim.thrown.length).toBe(1);
    const ev2 = run(sim, 3);
    expect(sim.thrown.length).toBe(0);
    expect(ev2.some((e) => e.type === 'smashed')).toBe(true);
  });

  it('a thrown car hurts what it lands on', () => {
    const { sim } = facingCar();
    run(sim, 0.05, (t) => ({ usePressed: t === 0 }));
    run(sim, WALKER.grab.pull + 0.05);
    const e = sim.enemies.find((k) => k.kind === 'rammer')!;
    e.alive = true;
    e.hp = 20;
    e.pos = { x: 0, y: groundAt(0, 80) + 0.6, z: 80 };
    e.spawn = { ...e.pos };
    aimAt(sim, e.pos);
    run(sim, 0.05, (t) => ({ usePressed: t === 0 }));
    run(sim, 2);
    expect(e.hp).toBeLessThanOrEqual(20 - WALKER.grab.damage);
  });
});

describe("CULL's drop-ships", () => {
  const spec = () => WALKER_LEVEL.dropships![0];

  it('one comes in as you walk into its place, stops overhead and beams down its wave, then goes', () => {
    const sim = quiet(walker());
    const a = spec().area;
    sim.player.pos = { x: 0, y: 0, z: (a.min.z + a.max.z) / 2 };
    const ev = run(sim, 0.1);
    expect(ev.some((e) => e.type === 'dropshipIn')).toBe(true);
    expect(sim.dropships.length).toBe(1);
    const before = sim.enemies.length;
    sim.invuln = 1e6; // (its gun)
    const ev2 = run(sim, 20);
    expect(ev2.filter((e) => e.type === 'shipDrop').length).toBe(spec().kinds.length);
    expect(sim.enemies.length).toBe(before + spec().kinds.length);
    expect(ev2.some((e) => e.type === 'enemyFire')).toBe(true);
    run(sim, 10);
    expect(sim.dropships.length).toBe(0);
  });

  it('shot down, it falls and crashes on the town; what it never dropped never comes', () => {
    const sim = quiet(walker());
    const a = spec().area;
    sim.player.pos = { x: 0, y: 0, z: (a.min.z + a.max.z) / 2 };
    sim.invuln = 1e6;
    run(sim, 0.1);
    const ship = sim.dropships[0];
    while (ship.mode === 'in') run(sim, 0.1);
    const before = sim.enemies.length;
    const ev: ReturnType<typeof run> = [];
    for (let i = 0; i < 40 && ship.mode !== 'falling' && ship.mode !== 'gone'; i++) {
      aimAt(sim, ship.pos);
      ev.push(...run(sim, 0.3, { fireHeld: true, ...(i % 4 === 0 ? { blastPressed: true } : {}) }));
    }
    expect(ev.some((e) => e.type === 'dropshipDown')).toBe(true);
    ev.push(...run(sim, 5));
    expect(ev.some((e) => e.type === 'dropshipCrash')).toBe(true);
    expect(sim.enemies.length - before).toBeLessThan(spec().kinds.length);
    expect(sim.dropships.length).toBe(0);
  });

  it("dying brings them back (as the town's machines come back)", () => {
    const sim = quiet(walker());
    const a = spec().area;
    sim.player.pos = { x: 0, y: 0, z: (a.min.z + a.max.z) / 2 };
    run(sim, 0.1);
    expect(sim.dropships.length).toBe(1);
    sim.restartStage();
    expect(sim.dropships.length).toBe(0);
    sim.player.pos = { x: 0, y: 0, z: (a.min.z + a.max.z) / 2 };
    const ev = run(sim, 0.1);
    expect(ev.some((e) => e.type === 'dropshipIn')).toBe(true);
  });
});
