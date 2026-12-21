// SPLINE's fight: an infinity of three rails over the city, ridden round and round (src/game/spline.ts). Its circuit;
// what it draws on it, and that there's always a way through; its handles; its line; the kink; the last line. A bot that
// plays it start to finish: tests/splineFight.test.ts.
import { describe, expect, it } from 'vitest';
import { type SimEvent, type SimInput, Sim } from '../src/game/sim';
import { CROSS, LAP, SLANES, SPLINE, type SLane, hitSplineHandle, laneOff, lineShape, splineReturn, trackFrame, trackPoint } from '../src/game/spline';
import { APRON, CIRCUIT, CITY, NIGHTLINE_LEVEL, YARD } from '../src/levels/nightline';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function make(seed = 1) {
  const sim = new Sim(NIGHTLINE_LEVEL, dice(seed), [], { tools: ['springBoots', 'rayLine'] as never });
  for (const e of sim.enemies) e.alive = false;
  sim.player.pos = { x: YARD.x, y: 0, z: YARD.south - 4 };
  sim.player.yaw = 0;
  return sim;
}
function run(sim: Sim, seconds: number, input: (i: number) => Partial<SimInput> = () => ({})) {
  const ev: SimEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...idle, ...input(i) }, DT);
    ev.push(...sim.drain());
  }
  return ev;
}
/** In, woken, its circuit drawn, and you on the middle rail at `s`, hunting you (nothing drawn yet). */
function aboard(s = 40, lane: SLane = 0, seed = 1) {
  const sim = make(seed);
  run(sim, SPLINE.introTime + 0.4);
  put(sim, s, lane);
  run(sim, 0.1);
  return sim;
}
function put(sim: Sim, s: number, lane: SLane = 0, speed = 20) {
  const st = sim.boss!.spline!, { f } = trackFrame(st, s);
  st.ps = s;
  sim.grind = null;
  sim.player.pos = trackPoint(st, s, laneOff(lane), 0.4);
  sim.player.vel = { x: f.x * speed, y: -1, z: f.z * speed };
  sim.player.yaw = Math.atan2(-f.x, -f.z);
  sim.player.grounded = false;
}
/** Nothing of its own doing: only what the test puts there. */
function hush(sim: Sim) {
  const s = sim.boss!.spline!;
  s.hazards = [];
  s.hold = 1e9;
  s.nextAt = 1e9;
  s.act = 'hunt';
  s.charge = null;
}

describe("SPLINE's roundhouse", () => {
  it('its door shuts and locks behind you, and SPLINE wakes and draws its whole circuit before you can ride any of it', () => {
    const sim = make();
    sim.player.pos = { x: YARD.x, y: 0, z: APRON.min.z + 3 };
    run(sim, 0.2);
    const ev = run(sim, 2.5, () => ({ moveZ: 1 }));
    expect(ev.some((e) => e.type === 'doorLocked')).toBe(true);
    expect(sim.boss!.mode).toBe('intro');
    expect(sim.cinema).toBe(true);
    expect(sim.rails()).toEqual([]);
    const more = run(sim, SPLINE.introTime);
    expect(more.some((e) => e.type === 'spline' && e.what === 'drawn')).toBe(true);
    expect(sim.boss!.mode).toBe('idle');
    expect(sim.rails().length).toBe(6); // (three round, three spurs)
  });

  it('the floor runs unbroken from the apron, under its door, to its open end; run off that and you are on a rail', () => {
    for (const x of [YARD.x - 3.5, YARD.x, YARD.x + 3.5]) for (let z = YARD.north + 0.1; z <= APRON.min.z + 3; z += 0.25) {
      const top = Math.max(-99, ...NIGHTLINE_LEVEL.blocks.filter((b) => b.kind !== 'wall' && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.max.y <= 0.01).map((b) => b.max.y));
      expect(top, `x ${x}, z ${z}`).toBe(0);
    }
    for (const x of [-SPLINE.lane, 0, SPLINE.lane]) {
      const sim = make();
      run(sim, SPLINE.introTime + 0.4);
      sim.player.pos.x = YARD.x + x;
      const ev = run(sim, 6, () => ({ moveZ: 1 }));
      expect(ev.some((e) => e.type === 'pit'), `${x}`).toBe(false);
      expect(ev.some((e) => e.type === 'spline' && e.what === 'aboard'), `${x}`).toBe(true);
      expect(sim.boss!.spline!.ps, `${x}`).toBeGreaterThan(10); // (down the spur, and across onto the circuit)
      expect(sim.boss!.spline!.lane, `${x}`).toBe(Math.sign(x) as SLane);
    }
  });

  it('wait about in it and SPLINE fires at you', () => {
    const sim = make();
    expect(run(sim, SPLINE.introTime + SPLINE.patience + 3).some((e) => e.type === 'enemyFire')).toBe(true);
  });

  it("go down and you're back in it, straight at the fight (no cinematic, its circuit already there)", () => {
    const sim = make();
    run(sim, SPLINE.introTime + 0.4);
    put(sim, 40);
    run(sim, 1);
    sim.hurt(1e6, null, true);
    run(sim, 2.2);
    expect(sim.player.pos.z).toBeGreaterThan(YARD.north);
    expect(sim.boss!.spline!.cinematic).toBe(false);
    run(sim, 0.8);
    expect(sim.boss!.mode).toBe('idle');
    expect(sim.boss!.hp).toBe(SPLINE.hp);
    expect(sim.rails().length).toBe(6);
  });
});

describe("SPLINE's circuit", () => {
  const st = CIRCUIT;
  it('is a figure of eight with no end: it meets itself, and passes well over itself where it crosses', () => {
    const a = trackPoint(st, LAP - 0.01), b = trackPoint(st, 0);
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.3);
    const over = trackPoint(st, CROSS), under = trackPoint(st, CROSS + LAP / 2);
    expect(Math.hypot(over.x - under.x, over.z - under.z)).toBeLessThan(0.5);
    expect(over.y - under.y).toBeGreaterThan(14);
    for (const r of st.lanes) {
      expect(r.closed).toBe(true);
      const p = r.points[0], q = r.points.at(-1)!;
      expect(Math.hypot(p.x - q.x, p.z - q.z)).toBe(0);
      for (let i = 0; i + 1 < r.points.length; i++) expect(Math.hypot(r.points[i + 1].x - r.points[i].x, r.points[i + 1].z - r.points[i].z)).toBeLessThan(2.8);
    }
  });

  it('the city keeps clear of it, and it keeps above where you fall', () => {
    for (const r of st.lanes) for (const p of r.points) {
      expect(p.y).toBeGreaterThan(NIGHTLINE_LEVEL.killY + 5);
      for (const b of CITY) if (p.x > b.min.x - 4 && p.x < b.max.x + 4 && p.z > b.min.z - 4 && p.z < b.max.z + 4) expect(b.max.y).toBeLessThan(p.y - 10);
    }
  });

  it('left alone you ride it for ever: a lap, over the crossing and under it, never off your rail', () => {
    for (const lane of SLANES) {
      const sim = aboard(20, lane);
      hush(sim);
      const ev = run(sim, 45, () => { hush(sim); return {}; });
      expect(ev.some((e) => e.type === 'grindEnd' || e.type === 'pit')).toBe(false);
      expect(sim.boss!.spline!.ps).toBeGreaterThan(20 + LAP);
      expect(sim.boss!.spline!.lane).toBe(lane);
    }
  });

  it('a straight jump goes round the bend with your rail: you come down on it', () => {
    for (const lane of SLANES) for (const s of [120, 200, 280, 460, 560]) {
      const sim = aboard(s, lane);
      hush(sim);
      run(sim, 0.2);
      const ev = run(sim, 1.4, (i) => { hush(sim); return { jumpPressed: i === 0, jumpHeld: true }; });
      expect(ev.some((e) => e.type === 'grindStart'), `${lane} ${s}`).toBe(true);
      expect(sim.boss!.spline!.lane, `${lane} ${s}`).toBe(lane);
    }
  });

  it('fall off it and you are back over it, where you were, still going; the fight goes on', () => {
    const sim = aboard(300);
    const hp = (sim.boss!.hp = 50);
    sim.grind = null;
    sim.player.pos.y = NIGHTLINE_LEVEL.killY - 1;
    const ev = run(sim, 1);
    expect(ev.some((e) => e.type === 'pit')).toBe(true);
    expect(sim.grind).not.toBeNull();
    expect(sim.boss!.hp).toBe(hp);
    expect(Math.abs(sim.boss!.spline!.ps - 300)).toBeLessThan(40);
    // ...over a rail that is there
    const s = sim.boss!.spline!;
    s.hazards = [{ kind: 'gap', lanes: [0, 1], from: s.ps - 5, to: s.ps + 30, t: 2 }];
    expect(splineReturn(sim.boss!).pos.x).toBeCloseTo(trackPoint(s, s.ps, laneOff(-1)).x, 3);
  });
});

describe('what SPLINE draws', () => {
  /** On the middle rail, with just this ahead of you: does it hit you, doing that? */
  function meets(hazard: (ps: number) => object, act: (left: number, v: number, i: number) => Partial<SimInput>, seconds = 3) {
    const sim = aboard(60);
    hush(sim);
    run(sim, 0.1);
    const s = sim.boss!.spline!, at = s.ps + 40;
    s.hazards = [hazard(at) as never];
    const ev = run(sim, seconds, (i) => act(at - s.ps, sim.grind?.speed ?? 0, i)); // (0: in the air)
    return { hit: ev.some((e) => e.type === 'railCrash'), ev, sim };
  }

  it('a knot: ride into it and it hits you; hop round it, or shoot it undone', () => {
    const knot = (s: number) => ({ kind: 'knot', s, lane: 0, t: 0, hp: SPLINE.knot.hp });
    expect(meets(knot, () => ({})).hit).toBe(true);
    expect(meets(knot, (_l, _v, i) => (i === 30 ? { moveX: 1, jumpPressed: true, jumpHeld: true } : {})).hit).toBe(false);
    const shot = meets(knot, (left) => ({ fireHeld: left > 0 && left < 30 }));
    expect(shot.ev.some((e) => e.type === 'splineShot' && e.what === 'knot' && e.off)).toBe(true);
    expect(shot.hit).toBe(false);
  });

  it('a low lash: jump it. A high one: kneel under it. Neither: it hits you', () => {
    const jump = (left: number, v: number) => (left > v * 0.2 && left < v * 0.28 ? { jumpPressed: true, jumpHeld: true } : { jumpHeld: true }); // (held: a tap's only a little hop)
    const kneel = (left: number, v: number) => (left > v * 0.25 && left < v * 0.5 ? { slidePressed: true } : {});
    const low = (s: number) => ({ kind: 'lash', s, high: false, t: 0 }), high = (s: number) => ({ kind: 'lash', s, high: true, t: 0 });
    expect(meets(low, jump).hit).toBe(false);
    expect(meets(high, kneel).hit).toBe(false);
    expect(meets(low, () => ({})).hit).toBe(true);
    expect(meets(high, () => ({})).hit).toBe(true);
  });

  it('its handles burn two rails and leave you one, one hop away; the warning is long enough to take it', () => {
    for (let seed = 1; seed < 12; seed++) for (const lane of SLANES) {
      const sim = aboard(60, lane, seed);
      hush(sim);
      const s = sim.boss!.spline!;
      s.hazards = [{ kind: 'beam', lanes: [], t: -0.01, warn: SPLINE.beam.warn[2] }];
      run(sim, 0.05);
      const h = s.hazards[0];
      if (h.kind !== 'beam') throw new Error('beam?');
      const clear = SLANES.filter((l) => !h.lanes.includes(l));
      expect(clear.length).toBe(1);
      expect(Math.abs(clear[0] - lane)).toBe(1);
    }
    const stay = aboard(60);
    hush(stay);
    stay.boss!.spline!.hazards = [{ kind: 'beam', lanes: [0, 1], t: 0, warn: 0.5 }];
    expect(run(stay, 1).some((e) => e.type === 'railCrash')).toBe(true);
  });

  it('an erased piece is gone from its rail (you fly off it); all three short enough to jump', () => {
    const gap = (lanes: SLane[], len: number) => (s: number) => ({ kind: 'gap', lanes, from: s, to: s + len, t: 0 });
    const leap = meets(gap([-1, 0, 1], SPLINE.gap.leap), (left, v) => (left > 0 && left < v * 0.1 ? { jumpPressed: true, jumpHeld: true } : { jumpHeld: true }));
    expect(leap.ev.some((e) => e.type === 'pit')).toBe(false);
    expect(leap.sim.grind).not.toBeNull();
    const off = meets(gap([0], SPLINE.gap.long), () => ({}), 2.6);
    expect(off.ev.some((e) => e.type === 'grindEnd')).toBe(true);
  });

  it('the charge comes down the rail you were on: stay and it hits you, hop off and it goes by', () => {
    for (const hop of [false, true]) {
      const sim = aboard(60);
      hush(sim);
      const s = sim.boss!.spline!;
      s.act = 'charge';
      s.phase = 1;
      sim.boss!.hp = 40;
      s.charge = { lane: 0, stage: 'mark', t: 0 };
      const ev = run(sim, 4, (i) => (hop && i === 60 ? { moveX: 1, jumpPressed: true, jumpHeld: true } : {}));
      expect(ev.some((e) => e.type === 'spline' && e.what === 'pass')).toBe(true);
      expect(ev.some((e) => e.type === 'railCrash')).toBe(!hop);
    }
  });
});

describe('beating SPLINE', () => {
  it('shots glance off it, but not off its handles; both off, and it draws its line at once', () => {
    const sim = aboard(60);
    const b = sim.boss!, s = b.spline!;
    hush(sim);
    const c = s.head, e = sim.eye();
    sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z));
    sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
    run(sim, 0.6, () => ({ fireHeld: true }));
    expect(b.hp).toBe(SPLINE.hp);
    expect(hitSplineHandle(b, 0, SPLINE.handle.hp)).toBe(true);
    expect(hitSplineHandle(b, 1, SPLINE.handle.hp)).toBe(true);
    s.hold = 0;
    s.nextAt = s.ps;
    const ev = run(sim, SPLINE.line.time + 0.5);
    expect(ev.some((k) => k.type === 'spline' && k.what === 'laid')).toBe(true);
    expect(s.nodes.filter((n) => n.alive).length).toBe(3);
  });

  it('its lines run alongside the outer rail long enough to hop on, clear the circuit, and end back over it', () => {
    for (const last of [false, true]) for (const side of [1, -1] as const) {
      const L = last ? SPLINE.last : SPLINE.line;
      expect(lineShape(side, last, 0)).toEqual({ lat: side * SPLINE.beside, up: 0 });
      expect(lineShape(side, last, L.on - 8).lat).toBeCloseTo(side * SPLINE.beside);
      const end = lineShape(side, last, L.len);
      expect(Math.abs(end.lat)).toBeLessThan(0.5);
      expect(end.up).toBeGreaterThan(1);
      expect(end.up).toBeLessThan(2);
      for (const u of L.nodes) expect(lineShape(side, last, u).up).toBeGreaterThan(1.4);
    }
  });
});
