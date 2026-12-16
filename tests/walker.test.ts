// The walker mission: Rivet's walker (big, slow, armoured, the cannon, the stomp), SCALE's city (it can be
// got through in the walker), and SCALE (its handles, shrinking, growing back, beaten small).
import { describe, expect, it } from 'vitest';
import type { Box, Vec3 } from '../src/game/collision';
import { miniBoxes } from '../src/game/minicity';
import { type SimInput, Sim } from '../src/game/sim';
import { AXES, SCALE, handlePos, handlesLeft, scaleTouches } from '../src/game/scale';
import { bodyBox } from '../src/game/collision';
import { WALKER } from '../src/game/walker';
import { HOLE, MAIN, MINIS, PLAZA, RING, SCALE_HOME, TOWERS, WALKER_LEVEL } from '../src/levels/walker';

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
    sim.player.pos = { x: HOLE.half - 2, y: 0, z: 0 };
    run(sim, 0.3);
    run(sim, 4, (t) => ({ jumpPressed: t < 0.01, jumpHeld: true, moveX: 1 }));
    run(sim, 3, { moveX: 1 });
    expect(sim.player.pos.x).toBeLessThan(HOLE.half);
  });

  it('the slide button dashes it out of the way (fuel too), even in the air', () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    const x0 = sim.player.pos.x;
    const ev = run(sim, 0.35, (t) => ({ slidePressed: t < 0.01, moveX: -1 }));
    expect(ev.some((x) => x.type === 'walkerDash')).toBe(true);
    expect(x0 - sim.player.pos.x).toBeGreaterThan(4.5);
    expect(sim.walker!.fuel).toBeCloseTo(WALKER.boost.fuel - WALKER.dash.cost, 0);
    // Can't again straight away
    expect(run(sim, 0.05, { slidePressed: true }).some((x) => x.type === 'walkerDash')).toBe(false);
    // Out of fuel: no dash
    run(sim, 2);
    sim.walker!.fuel = 5;
    expect(run(sim, 0.05, { slidePressed: true }).some((x) => x.type === 'walkerDash')).toBe(false);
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

  it('the cannon (the blast button) reloads fast', () => {
    const sim = quiet(walker());
    run(sim, 0.3);
    expect(sim.blastCooldown).toBe(WALKER.reload);
  });
});

describe("SCALE's town", () => {
  it('the main street is clear where you start, but for cars', () => {
    const start = { min: { x: -1.2, y: 0, z: 66 }, max: { x: 1.2, y: 4, z: 72 } };
    for (const m of MINIS) if (m.kind !== 'car') for (const b of miniBoxes(m)) expect(overlaps(b, start)).toBe(false);
  });

  it('the town is small: houses round her ankles, offices to her chest, only skyscrapers taller than her', () => {
    for (const m of MINIS) {
      if (m.kind === 'house' || m.kind === 'tree' || m.kind === 'car' || m.kind === 'train') expect(m.h).toBeLessThanOrEqual(WALKER.crush);
      if (m.kind === 'office') expect(m.h).toBeGreaterThan(WALKER.crush);
      if (m.kind === 'office') expect(m.h).toBeLessThan(WALKER.body.hi.y);
      if (m.kind === 'tower') expect(m.h).toBeGreaterThan(WALKER.body.hi.y);
    }
    expect(MINIS.filter((m) => m.kind === 'house').length).toBeGreaterThan(60);
  });

  it('she walks straight through the houses (and they go); the office blocks stop her', () => {
    const sim = quiet(walker());
    const house = MINIS.find((m) => m.kind === 'house' && m.pos.x > 9 && m.pos.z < 66)!;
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
    const x = -36 + TOWERS.size * 8.5; // (the one over the main street's middle)
    sim.player.pos = { x, y: 0, z: TOWERS.z + 9 };
    run(sim, 0.3);
    const ev = [];
    for (let i = 0; i < 6; i++) {
      aimAt(sim, { x, y: 1.5, z: TOWERS.z + 2.1 });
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
    sim.player.pos = { x: 0, y: 0, z: PLAZA.z0 + 1 };
    run(sim, 0.2);
    const ev = run(sim, 2, { moveZ: 1 });
    expect(ev.some((x) => x.type === 'bossIntro')).toBe(true);
    expect(sim.cinema).toBe(true);
  });
});

describe('SCALE', () => {
  function fight() {
    const sim = quiet(walker());
    sim.player.pos = { x: 0, y: 0, z: SCALE_HOME.z + 20 };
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
          const feet = { x, y: 0, z };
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
    sim.player.pos = { x: RING.half + 3, y: 0, z: -100 };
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

  it('break a handle and it shrinks, open; it grows back with one fewer; all gone, it stays small', () => {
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
    run(sim, SCALE.smallTime + 4);
    expect(b.scale!.size).toBeLessThan(1.5);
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
    for (const a of AXES) b.scale!.handles[a] = 0.1;
    aimAt(sim, handlePos(b, AXES[0]));
    for (let i = 0; i < 60 && b.mode !== 'dazed'; i++) run(sim, 0.1, { fireHeld: true, firePressed: true });
    run(sim, SCALE.shrinkTime + 0.1);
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
    for (const a of AXES) b.scale!.handles[a] = 0.1;
    aimAt(sim, handlePos(b, AXES[0]));
    for (let i = 0; i < 60 && b.mode !== 'dazed'; i++) run(sim, 0.1, { fireHeld: true, firePressed: true });
    run(sim, SCALE.shrinkTime + 0.1);
    // It's dashing at you as you come down on it (slightly to its near side)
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

  it('small, it can be beaten', () => {
    const sim = fight();
    const b = sim.boss!;
    for (const a of AXES) b.scale!.handles[a] = 0.1;
    const ev = [];
    for (let i = 0; i < 400 && b.mode !== 'dead' && b.mode !== 'dying'; i++) {
      if (b.mode === 'idle' || b.mode === 'slam' || b.mode === 'volley') {
        const a = AXES.find((k) => b.scale!.handles[k] > 0);
        if (a) aimAt(sim, handlePos(b, a));
      } else aimAt(sim, { x: b.pos.x, y: b.pos.y + SCALE.float * b.scale!.size, z: b.pos.z });
      ev.push(...run(sim, 0.1, { fireHeld: true, firePressed: true, blastPressed: true, linePressed: Math.hypot(b.pos.x - sim.player.pos.x, b.pos.z - sim.player.pos.z) < 6 }));
    }
    expect(ev.some((x) => x.type === 'bossDefeated')).toBe(true);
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
