import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../src/game/collision';
import { BOSS_D, BOX, LEGS, PIPE, RINGS, RING_RADIUS, SHIP, SOLIDS, type Solid, WAVES, moveOff, nearOff, railPoint, railX, solidAt } from '../src/flight/course';
import { CRAFT, FLIGHT_STEP, type FlightEvent, type FlightInput, FlightSim, GLIDER, GUNS, MACHINES, NEAR, NO_INPUT } from '../src/flight/flight';
import { AMBUSH } from '../src/flight/ambush';
import { SKYBOX, createSkybox, hitCore, hitStar, hitTile, netCovers, starAt, stepSkybox, tileAt, tileOn } from '../src/flight/skybox';

const DT = FLIGHT_STEP;

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function run(sim: FlightSim, seconds: number, input: Partial<FlightInput> = {}): FlightEvent[] {
  const out: FlightEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...NO_INPUT, ...input }, DT);
    out.push(...sim.drain());
  }
  return out;
}

const moved = SOLIDS.map((x) => ({ ...x }));
/** The solids where they are at time t (the pipeline's move). */
function solidsAt(t: number): Solid[] {
  SOLIDS.forEach((x, i) => solidAt(x, t, moved[i]));
  return moved;
}

/** Is (ox, oy) at d clear of every solid (by r), at time t? */
function clear(d: number, ox: number, oy: number, r = 1.2, t = 0): boolean {
  const p = railPoint(d, ox, oy);
  return !solidsAt(t).some((s) => p.x > s.min.x - r && p.x < s.max.x + r && p.y > s.min.y - r && p.y < s.max.y + r && p.z > s.min.z - r && p.z < s.max.z + r);
}

/** A clear spot in the box at d, nearest (x, y), at time t. */
function opening(d: number, x: number, y: number, t = 0): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  const at = solidsAt(t).filter((s) => -s.max.z - 3 < d && -s.min.z + 3 > d);
  for (let ox = -BOX.x + 1; ox <= BOX.x - 1; ox += 1)
    for (let oy = BOX.yLo + 1; oy <= BOX.yHi - 1; oy += 1) {
      const p = railPoint(d, ox, oy), r = 1.6;
      if (at.some((s) => p.x > s.min.x - r && p.x < s.max.x + r && p.y > s.min.y - r && p.y < s.max.y + r && p.z > s.min.z - r && p.z < s.max.z + r)) continue;
      const k = Math.hypot(ox - x, oy - y);
      if (k < bestD) [bestD, best] = [k, { x: ox, y: oy }];
    }
  return best;
}

/** A pilot: steers for the clear way through what's coming, toward rings, and shoots everything. */
function pilot(sim: FlightSim, opts: { fire?: boolean; roll?: boolean } = {}): FlightInput {
  const g = sim.glider;
  let goal = { x: 0, y: 12 };
  // What's coming in the next 70 m (a moving one: where it'll be when you get there)
  const coming = SOLIDS.filter((s) => -s.max.z > g.d - 2 && -s.max.z < g.d + 70).sort((a, b) => -a.max.z - -b.max.z);
  if (coming.length) {
    const s = coming[0];
    const d = (-s.min.z + -s.max.z) / 2;
    goal = opening(d, g.x, g.y, sim.time + Math.max(0, d - g.d) / g.speed) ?? goal;
  } else {
    const ring = RINGS.find((r) => r.d > g.d && r.d < g.d + 120);
    if (ring) goal = { x: ring.ox, y: ring.oy };
  }
  const b = sim.boss;
  // At its net: at the star; when it's coming, into a corner of the cross
  if (b && b.phase === 'net') {
    const st = starAt(b);
    goal = { x: Math.max(-BOX.x + 1, Math.min(BOX.x - 1, st.ox)), y: Math.max(BOX.yLo + 1, Math.min(BOX.yHi - 1, st.oy)) };
    if (b.net.rush === 'wind' || b.net.rush === 'rush') {
      let best = goal, bestK = Infinity;
      for (let ox = -BOX.x + 1; ox <= BOX.x - 1; ox += 1)
        for (let oy = BOX.yLo + 1; oy <= BOX.yHi - 1; oy += 1) {
          // (where it'll have turned to by the time it's here)
          const spin = b.net.spin;
          b.net.spin += (b.ahead / 95 + (b.net.rush === 'wind' ? SKYBOX.net.rush.wind - b.net.rushT : 0)) * SKYBOX.net.spin[1] * 1.6;
          const free = !netCovers(b, ox, oy, 2.6);
          b.net.spin = spin;
          if (!free) continue;
          const k = Math.hypot(ox - g.x, oy - g.y);
          if (k < bestK) [bestK, best] = [k, { x: ox, y: oy }];
        }
      goal = best;
    }
  }
  // In SKYBOX's core: off the horizons
  if (b && b.lines.some((l) => !l.past)) {
    const l = b.lines.find((x) => !x.past)!;
    if (l.axis === 'h') goal = { x: g.x, y: l.at > 13 ? l.at - 7 : l.at + 7 };
    else goal = { x: l.at > 0 ? l.at - 9 : l.at + 9, y: g.y };
  }
  const steer = (v: number, k: number) => Math.max(-1, Math.min(1, v * k));
  return {
    ...NO_INPUT,
    steerX: steer(goal.x - g.x - g.vx * 0.15, 0.35),
    steerY: steer(goal.y - g.y - g.vy * 0.15, 0.35),
    fireHeld: opts.fire ?? true,
    blastPressed: sim.lockOn() !== null,
    rollPressed: !!opts.roll && sim.shots.some((s) => !s.turned && Math.hypot(s.pos.x - sim.gliderPos().x, s.pos.y - sim.gliderPos().y, s.pos.z - sim.gliderPos().z) < 6),
  };
}

describe('the course', () => {
  it('has five legs, in order, ending at SKYBOX', () => {
    expect(LEGS.map((l) => l.id)).toEqual(['coast', 'backface', 'pipeline', 'void', 'skybox']);
    expect(LEGS[4].d).toBe(BOSS_D);
    for (let i = 1; i < LEGS.length; i++) expect(LEGS[i].d).toBeGreaterThan(LEGS[i - 1].d);
  });

  it('the rail swings, gently, and runs straight for the boss', () => {
    let most = 0;
    for (let d = 0; d < BOSS_D; d += 5) most = Math.max(most, Math.abs(railX(d + 1) - railX(d)));
    expect(most).toBeLessThan(0.3);
    expect(railX(BOSS_D + 300)).toBe(0);
  });

  it('there is always a way through: every solid leaves a gap in the box, whenever you get there', () => {
    for (const s of SOLIDS) {
      const d = (-s.min.z + -s.max.z) / 2;
      for (let t = 0; t < (s.move ? 6 : 0.1); t += 0.2) expect(opening(d, 0, 12, t), `at ${d}, ${t.toFixed(1)} s`).not.toBeNull();
    }
  });

  it("the pipeline's pistons, gates and bars move, all of it the same way at once", () => {
    const moving = SOLIDS.filter((s) => s.move);
    expect(moving.length).toBeGreaterThan(10);
    for (const s of moving) {
      expect(-s.max.z).toBeGreaterThan(PIPE.d0);
      expect(-s.min.z).toBeLessThan(PIPE.d1);
      const offs = [0, 0.5, 1, 1.5, 2, 2.5].map((t) => moveOff(s, t));
      expect(Math.max(...offs) - Math.min(...offs)).toBeGreaterThan(3);
    }
    // In the sim too
    const sim = new FlightSim(seeded(1), 2);
    const i = SOLIDS.findIndex((s) => s.move);
    const was = sim.solids[i].min.x + sim.solids[i].min.y;
    run(sim, 0.9);
    expect(sim.solids[i].min.x + sim.solids[i].min.y).not.toBeCloseTo(was, 1);
  });

  it('every ring is in the box and clear of the solids', () => {
    for (const r of RINGS) {
      expect(Math.abs(r.ox) + RING_RADIUS * 0.5).toBeLessThanOrEqual(BOX.x);
      expect(r.oy).toBeGreaterThanOrEqual(BOX.yLo);
      expect(r.oy).toBeLessThanOrEqual(BOX.yHi);
      for (let t = 0; t < 6; t += 0.25) expect(clear(r.d, r.ox, r.oy, 1.2, t), `ring at ${r.d}`).toBe(true);
    }
  });

  it('no machine is put inside a solid', () => {
    for (const w of WAVES.filter((x) => x.pattern === 'fixed')) {
      const n = w.n ?? 1;
      for (let i = 0; i < n; i++) {
        const ox = (w.ox ?? 0) + (i - (n - 1) / 2) * (w.spread ?? 5);
        expect(clear(w.d, ox, w.oy ?? 12, 0), `${w.kind} at ${w.d}`).toBe(true);
      }
    }
  });
});

describe('the UltraGlider', () => {
  it('flies along the rail, steered round its box and never out of it', () => {
    const sim = new FlightSim(seeded(1));
    sim.invulnerable = true;
    run(sim, 3, { steerX: 1, steerY: 1 });
    expect(sim.glider.x).toBe(BOX.x);
    expect(sim.glider.y).toBe(BOX.yHi);
    expect(sim.glider.d).toBeGreaterThan(GLIDER.speed * 2.8);
    run(sim, 3, { steerX: -1, steerY: -1 });
    expect(sim.glider.x).toBe(-BOX.x);
    expect(sim.glider.y).toBe(BOX.yLo);
  });

  it('boosts and brakes off a meter that fills back up', () => {
    const sim = new FlightSim(seeded(1));
    sim.invulnerable = true;
    const ev = run(sim, 1.5, { boostHeld: true });
    expect(ev.some((e) => e.type === 'boost')).toBe(true);
    expect(sim.glider.speed).toBeGreaterThan(GLIDER.speed + 10);
    expect(sim.glider.meter).toBeLessThan(0.4);
    const dry = run(sim, 1, { boostHeld: true });
    expect(sim.glider.spent).toBe(true);
    expect(dry.filter((e) => e.type === 'boost').length).toBe(0);
    run(sim, 0.5, { boostHeld: true });
    expect(sim.glider.speed).toBeLessThan(GLIDER.speed + 2); // nothing left to boost on
    run(sim, 5);
    expect(sim.glider.meter).toBeGreaterThan(0.9);
    run(sim, 1.5, { brakeHeld: true });
    expect(sim.glider.speed).toBeLessThan(GLIDER.speed - 8);
  });

  it('its lasers knock a dart out of the sky ahead', () => {
    const sim = new FlightSim(seeded(2));
    sim.invulnerable = true;
    const ev = run(sim, 6, { fireHeld: true });
    expect(ev.filter((e) => e.type === 'fire').length).toBeGreaterThan(50);
    expect(ev.some((e) => e.type === 'craftKilled' && e.kind === 'dart')).toBe(true);
    expect(sim.hits).toBeGreaterThan(0);
  });

  it('the Ultra Blast locks on, homes in and bursts', () => {
    const sim = new FlightSim(seeded(2));
    sim.invulnerable = true;
    for (let i = 0; i < 120 * 8 && !sim.lockOn(); i++) sim.step(NO_INPUT, DT);
    sim.drain();
    expect(sim.lockOn()).not.toBeNull();
    const ev = run(sim, 2, { blastPressed: true });
    expect(ev.filter((e) => e.type === 'blast').length).toBe(1); // (it has to cool)
    expect(ev.some((e) => e.type === 'boom')).toBe(true);
    expect(ev.some((e) => e.type === 'craftKilled')).toBe(true);
  });

  it('the Ultra Blast bursts wide: a whole group goes; and its fireball hangs there, burning what flies in after', () => {
    const sim = new FlightSim(seeded(2));
    sim.invulnerable = true;
    sim.crafts = [];
    const make = sim as unknown as { craft: (k: string, p: string) => import('../src/flight/flight').Craft };
    const g = sim.glider;
    const at = (d: number, ox: number, oy: number, kind = 'spinner') => {
      const c = make.craft(kind, 'fixed');
      [c.d, c.ox, c.oy] = [d, ox, oy];
      c.pos = railPoint(d, ox, oy);
      sim.crafts.push(c);
      return c;
    };
    // A group of five spinners, spread over thirty metres, ahead (more than the old blast reached)
    const d = g.d + 90;
    const group = [at(d, g.x, g.y), at(d, g.x + 13, g.y), at(d, g.x - 13, g.y), at(d + 8, g.x + 5, g.y + 7), at(d - 8, g.x - 5, g.y - 7)];
    let ev = run(sim, 1.5, { blastPressed: true });
    const boom = ev.find((e) => e.type === 'boom') as { at: Vec3 } | undefined;
    expect(boom).toBeDefined();
    expect(group.every((c) => !c.alive)).toBe(true);
    expect(sim.fireballs.length).toBe(1);
    // Something flies into the fireball a second later: it's gone too
    const late = make.craft('kite', 'fixed');
    late.pos = { ...boom!.at, x: boom!.at.x + 4 };
    late.d = -late.pos.z;
    late.ox = late.pos.x - railX(late.d);
    late.oy = late.pos.y;
    sim.crafts.push(late);
    ev = run(sim, 0.3);
    expect(late.alive).toBe(false);
    // ...and it's gone after its time
    run(sim, GLIDER.blast.linger);
    expect(sim.fireballs.length).toBe(0);
  });

  it('a roll knocks a shot back at what fired it', () => {
    const sim = new FlightSim(seeded(3));
    const at = sim.gliderPos();
    sim.shots.push({ pos: { x: at.x, y: at.y, z: at.z - 8 }, vel: { x: 0, y: 0, z: 58 }, life: 3, turned: false });
    const ev = run(sim, 0.3, { rollPressed: true });
    expect(ev.some((e) => e.type === 'roll')).toBe(true);
    expect(ev.some((e) => e.type === 'deflect')).toBe(true);
    expect(ev.some((e) => e.type === 'hurt')).toBe(false);
    expect(sim.shots[0]?.turned).toBe(true);
  });

  it("without a roll, the shot hurts, and there's a moment before the next can", () => {
    const sim = new FlightSim(seeded(3));
    sim.glider.invuln = 0;
    const at = sim.gliderPos();
    sim.shots.push({ pos: { x: at.x, y: at.y, z: at.z - 8 }, vel: { x: 0, y: 0, z: 58 }, life: 3, turned: false });
    sim.shots.push({ pos: { x: at.x, y: at.y, z: at.z - 12 }, vel: { x: 0, y: 0, z: 58 }, life: 3, turned: false });
    const ev = run(sim, 0.3);
    expect(ev.filter((e) => e.type === 'hurt').length).toBe(1);
    expect(sim.glider.shield).toBe(GLIDER.shield - GLIDER.damage.shot);
  });

  it('flying into a rock scrapes the shield and throws you off it', () => {
    const sim = new FlightSim(seeded(4));
    sim.crafts = [];
    // Straight at the first arch's left leg
    const leg = SOLIDS[0];
    sim.glider.d = -leg.max.z - 20;
    sim.glider.x = (leg.min.x + leg.max.x) / 2 - railX(sim.glider.d);
    sim.glider.y = 8;
    sim.glider.invuln = 0;
    const ev = run(sim, 1.2);
    expect(ev.some((e) => e.type === 'scrape')).toBe(true);
    expect(sim.glider.shield).toBeLessThan(GLIDER.shield);
    expect(sim.glider.d).toBeGreaterThan(-leg.min.z); // past it, not stuck in it
  });

  it('a ring puts shield back', () => {
    const sim = new FlightSim(seeded(5));
    sim.invulnerable = true;
    sim.glider.shield = 50;
    const r = RINGS[0];
    sim.glider.d = r.d - 10;
    sim.glider.x = r.ox;
    sim.glider.y = r.oy;
    const ev = run(sim, 0.6);
    expect(ev.some((e) => e.type === 'ring')).toBe(true);
    expect(sim.glider.shield).toBe(50 + GLIDER.ring);
  });

  it('out of shield, it crashes and flies again from the start of its leg', () => {
    const sim = new FlightSim(seeded(6));
    sim.glider.d = LEGS[1].d + 300;
    sim.leg = 1;
    sim.glider.shield = 5;
    sim.glider.invuln = 0;
    const at = sim.gliderPos();
    sim.shots.push({ pos: { x: at.x, y: at.y, z: at.z - 6 }, vel: { x: 0, y: 0, z: 58 }, life: 3, turned: false });
    const ev = run(sim, GLIDER.crash + 0.5);
    expect(ev.some((e) => e.type === 'crashed')).toBe(true);
    expect(ev.some((e) => e.type === 'respawned')).toBe(true);
    expect(sim.glider.shield).toBe(GLIDER.shield);
    expect(sim.glider.d).toBeLessThan(LEGS[1].d + 30);
  });
});

describe('the machines', () => {
  it('darts from behind come past you, then pace you, firing back', () => {
    const sim = new FlightSim(seeded(7));
    sim.invulnerable = true;
    sim.glider.d = 800;
    sim.startFrom(0);
    sim.glider.d = 810;
    const ev = run(sim, 4);
    expect(ev.some((e) => e.type === 'chaser')).toBe(true);
    const chasers = sim.crafts.filter((c) => c.pattern === 'chase');
    expect(chasers.length).toBeGreaterThan(0);
    for (const c of chasers) expect(c.d).toBeGreaterThan(sim.glider.d);
    const later = run(sim, 4);
    expect(later.some((e) => e.type === 'enemyFire')).toBe(true);
  });

  /** A sim at the pipeline's start, with nothing else about, and one wave of `kind` let out. */
  function only(kind: string): FlightSim {
    const sim = new FlightSim(seeded(8), 2);
    sim.invulnerable = true;
    const w = WAVES.find((x) => x.kind === kind)!;
    (sim as unknown as { launch(w: unknown): void }).launch(w);
    return sim;
  }

  it('a strip winds down the lane, one after another; shoot them all and there is a bonus', () => {
    const sim = only('strip');
    const strip = sim.crafts.filter((c) => c.kind === 'strip');
    expect(strip.length).toBe(8);
    run(sim, 2);
    // One after another down the same way: the second is where the first was a moment ago
    expect(strip[0].d).toBeLessThan(strip[1].d);
    const ev = run(sim, 4, { fireHeld: true, steerX: 0 });
    for (const c of sim.crafts.filter((x) => x.kind === 'strip')) c.hp = 0;
    // Shoot down the rest by hand (the lasers may not have got them all)
    const rest = sim.crafts.filter((c) => c.kind === 'strip' && c.alive);
    for (const c of rest) (sim as unknown as { hurtCraft(c: unknown, n: number): void }).hurtCraft(c, 9);
    ev.push(...sim.drain());
    if (ev.filter((e) => e.type === 'craftKilled' && e.kind === 'strip').length === 8) expect(ev.some((e) => e.type === 'stripClear')).toBe(true);
    else expect(ev.some((e) => e.type === 'stripClear')).toBe(false);
  });

  it('one of a strip got by: no bonus', () => {
    const sim = only('strip');
    const strip = sim.crafts.filter((c) => c.kind === 'strip');
    strip[7].d = sim.glider.d - 30; // (gone by)
    run(sim, 0.1);
    const ev: FlightEvent[] = [];
    for (const c of strip.slice(0, 7)) (sim as unknown as { hurtCraft(c: unknown, n: number): void }).hurtCraft(c, 9);
    ev.push(...sim.drain());
    expect(ev.some((e) => e.type === 'stripClear')).toBe(false);
  });

  it('a seeker arms, homes in on you and blows up on you; a roll swats it away', () => {
    let sim = only('seeker');
    let ev = run(sim, 1);
    expect(ev.some((e) => e.type === 'seeker')).toBe(true);
    sim.invulnerable = false;
    sim.glider.invuln = 0;
    sim.glider.x = 12;
    sim.glider.y = 20;
    const s = sim.crafts.find((c) => c.kind === 'seeker')!;
    const was = Math.hypot(s.ox - 12, s.oy - 20);
    run(sim, 2);
    expect(Math.hypot(s.ox - sim.glider.x, s.oy - sim.glider.y)).toBeLessThan(was);
    ev = run(sim, 8);
    expect(ev.some((e) => e.type === 'hurt')).toBe(true);
    // ...and a roll swats it
    sim = only('seeker');
    run(sim, 1);
    const k = sim.crafts.find((c) => c.kind === 'seeker')!;
    k.d = sim.glider.d + 3;
    [k.ox, k.oy] = [sim.glider.x + 1, sim.glider.y];
    ev = run(sim, 0.1, { rollPressed: true });
    expect(ev.some((e) => e.type === 'swatted')).toBe(true);
    expect(k.alive).toBe(false);
  });

  it('a carrier comes in, paces you, lets out darts and fans; it takes a lot', () => {
    const sim = only('carrier');
    const c = sim.crafts.find((x) => x.kind === 'carrier')!;
    const ev = run(sim, 9);
    expect(c.d - sim.glider.d).toBeLessThan(MACHINES.carrier.lead + 10);
    expect(ev.some((e) => e.type === 'launch')).toBe(true);
    expect(sim.crafts.filter((x) => x.kind === 'dart').length).toBeGreaterThan(0);
    expect(ev.filter((e) => e.type === 'enemyFire').length).toBeGreaterThanOrEqual(5); // (a fan, at least)
    expect(CRAFT.carrier.hp).toBeGreaterThan(10);
  });

  it('kills close together make a chain, and a bonus when it ends', () => {
    const sim = only('strip');
    const before = sim.hits;
    const hurt = (c: unknown) => (sim as unknown as { hurtCraft(c: unknown, n: number): void }).hurtCraft(c, 9);
    const strip = sim.crafts.filter((c) => c.kind === 'strip');
    for (const c of strip.slice(0, 5)) {
      hurt(c);
      run(sim, 0.3);
    }
    expect(sim.chain).toBe(5);
    const ev = [...sim.drain(), ...run(sim, GLIDER.chain + 0.2)];
    const end = ev.find((e) => e.type === 'chainEnd') as { n: number; bonus: number } | undefined;
    expect(end).toMatchObject({ n: 5, bonus: 2 });
    expect(sim.hits).toBe(before + 5 + 2);
  });

  it('every kind has health and a size', () => {
    for (const k of ['dart', 'kite', 'spinner', 'pylon', 'panel', 'strip', 'seeker', 'carrier'] as const) {
      expect(CRAFT[k].hp).toBeGreaterThan(0);
      expect(CRAFT[k].radius).toBeGreaterThan(1);
    }
  });
});

describe('the Collector', () => {
  /** A pilot in it, a way down the middle. */
  const down = (fire: boolean, seed = 5): { sim: FlightSim; ev: FlightEvent[] } => {
    const sim = new FlightSim(seeded(seed));
    sim.glider.d = 1440;
    const ev: FlightEvent[] = [];
    for (let i = 0; i < 120 * 14; i++) {
      const at = { ...pilot(sim), fireHeld: fire, blastPressed: fire && sim.lockOn() !== null };
      // (going for the heart: past the strut, up over the last beam, and down the middle at it)
      const g = sim.glider;
      if (fire && g.d > 1642 && g.d < SHIP.heart.d - 20) [at.steerX, at.steerY] = [Math.max(-1, Math.min(1, (1 - g.x - g.vx * 0.15) * 0.35)), Math.max(-1, Math.min(1, (SHIP.heart.oy - g.y - g.vy * 0.15) * 0.35))];
      sim.step(at, DT);
      ev.push(...sim.drain());
    }
    return { sim, ev };
  };

  it('lies straight, and the rail runs down the middle of it, clear of its walls', () => {
    for (let d: number = SHIP.d0; d <= SHIP.d1; d += 5) expect(Math.abs(railX(d) - SHIP.x) + BOX.x + 1).toBeLessThan(SHIP.wall);
  });

  it('break its heart and it goes down: none of it is in your way, and its guns stop', () => {
    const { sim, ev } = down(true);
    expect(ev.filter((e) => e.type === 'shipDown')).toHaveLength(1);
    expect(sim.shipDown).not.toBeNull();
    expect(sim.crafts.some((c) => c.kind === 'pylon' && c.d > SHIP.d0 && c.d < SHIP.d1)).toBe(false);
  });

  it("leave it be and you can still get through, and it's still there", () => {
    const { sim, ev } = down(false);
    expect(ev.some((e) => e.type === 'shipDown')).toBe(false);
    expect(ev.some((e) => e.type === 'crashed')).toBe(false);
    expect(sim.glider.d).toBeGreaterThan(SHIP.d1);
  });
});

describe('what comes in as you near it, and the guns', () => {
  it("blocks and clamps are out of the way far off, and home well before you're there", () => {
    const ins = SOLIDS.filter((s) => s.near);
    expect(ins.length).toBeGreaterThan(6);
    for (const s of ins) {
      expect(Math.abs(nearOff(s, s.d - 200))).toBeGreaterThan(15);
      // (a second's flying to spare, flat out)
      expect(Math.abs(nearOff(s, s.d - 48))).toBeLessThan(0.01);
    }
  });

  it('every third ring hots your guns up, to a point; a crash costs you a step', () => {
    const sim = new FlightSim(seeded(3));
    sim.invulnerable = true;
    const ups: number[] = [];
    for (const r of RINGS.slice(0, 8)) {
      Object.assign(sim.glider, { d: r.d - 1, x: r.ox, y: r.oy, vx: 0, vy: 0 });
      for (const e of run(sim, 0.08)) if (e.type === 'guns') ups.push(e.gun);
    }
    expect(ups).toEqual([2, 3]);
    expect(sim.gun).toBe(GUNS.top);
    // Both wings at once
    sim.bolts = [];
    sim.glider.fireWait = 0;
    run(sim, DT, { fireHeld: true });
    expect(sim.bolts).toHaveLength(2);
    sim.invulnerable = false;
    Object.assign(sim.glider, { crashed: 0.01 });
    run(sim, GLIDER.crash + 0.1);
    expect(sim.gun).toBe(2);
  });
});

describe('SKYBOX', () => {
  const hooks = (you = { d: 0, x: 0, y: 12, speed: 34 }) => {
    const ev: string[] = [];
    let shots = 0;
    return {
      ev,
      shots: () => shots,
      h: { rand: seeded(9), you, shoot: () => shots++, panel: () => {}, darts: () => {}, emit: (e: { type: string }) => ev.push(e.type) },
    };
  };

  it('comes in from far off and settles ahead of you', () => {
    const s = createSkybox();
    const { h, ev } = hooks();
    for (let i = 0; i < 120 * 6; i++) stepSkybox(s, h, DT);
    expect(ev).toContain('skyboxIntro');
    expect(s.phase).toBe('tiles');
    expect(s.d).toBeCloseTo(SKYBOX.ahead[1], 0);
  });

  it('opens its tiles two at a time; shut, they take nothing; open, they fire and break', () => {
    const s = createSkybox();
    s.phase = 'tiles';
    const { h, ev, shots } = hooks();
    expect(hitTile(s, 0, 99, h)).toBe(false); // shut
    for (let i = 0; i < 120 * 2.5; i++) stepSkybox(s, h, DT);
    const open = s.tiles.map((t, i) => (t.state === 'open' ? i : -1)).filter((i) => i >= 0);
    expect(open.length).toBe(2);
    expect(open).not.toContain(4);
    expect(shots()).toBeGreaterThan(0);
    expect(hitTile(s, open[0], SKYBOX.tileHp, h)).toBe(true);
    expect(ev).toContain('tileBroken');
  });

  it('five broken, the face falls away; then the sun; then its net; then down', () => {
    const s = createSkybox();
    s.phase = 'tiles';
    const { h, ev } = hooks();
    for (const i of [0, 1, 2, 3, 5]) {
      s.tiles[i].open = 1;
      s.tiles[i].state = 'open';
      hitTile(s, i, 99, h);
    }
    expect(s.phase).toBe('turn');
    expect(ev).toContain('faceFalls');
    for (let i = 0; i < 120 * (SKYBOX.turn + 0.1); i++) stepSkybox(s, h, DT);
    expect(s.phase).toBe('core');
    hitCore(s, SKYBOX.coreHp / 2, h);
    expect(ev).toContain('skyboxHalf');
    hitCore(s, SKYBOX.coreHp, h);
    expect(s.phase).toBe('unfold');
    expect(ev).toContain('sunOut');
    expect(ev).not.toContain('skyboxDown');
    for (let i = 0; i < 120 * (SKYBOX.net.unfold + 0.1); i++) stepSkybox(s, h, DT);
    expect(s.phase).toBe('net');
    expect(ev).toContain('netOpen');
    hitStar(s, SKYBOX.net.hp / 2, h);
    expect(ev).toContain('netHalf');
    hitStar(s, SKYBOX.net.hp, h);
    expect(s.phase).toBe('dying');
    expect(ev).toContain('skyboxDown');
    for (let i = 0; i < 120 * (SKYBOX.dying + 0.1); i++) stepSkybox(s, h, DT);
    expect(ev).toContain('skyboxGone');
  });

  it('its net turns, its star hops, and it rushes you: on an arm it hurts, in a corner it misses', () => {
    for (const where of ['arm', 'corner'] as const) {
      const s = createSkybox(SKYBOX.ahead[1]);
      s.phase = 'net';
      s.net.rushWait = 0.5;
      const you = { d: 0, x: 0, y: 13.5, speed: 34 };
      const { h, ev } = hooks(you);
      let hurt = 0;
      for (let i = 0; i < 120 * 5 && !ev.includes('netPast'); i++) {
        // Stay where it's going to be: in the middle (an arm), or a corner of it
        if (where === 'corner') {
          let best = { x: 0, y: 0 }, bestK = Infinity;
          for (let x = -15; x <= 15; x++)
            for (let y = 4; y <= 23; y++) if (!netCovers(s, x, y, 2.5) && Math.hypot(x, y - 13.5) < bestK) [bestK, best] = [Math.hypot(x, y - 13.5), { x, y }];
          [you.x, you.y] = [best.x, best.y];
        } else [you.x, you.y] = [s.ox, s.oy];
        hurt += stepSkybox(s, h, DT);
      }
      expect(ev).toContain('netWind');
      expect(ev).toContain('netRush');
      expect(ev).toContain('netPast');
      expect(hurt).toBe(where === 'arm' ? SKYBOX.net.rush.damage : 0);
      // ...then back ahead
      for (let i = 0; i < 120 * 4; i++) stepSkybox(s, h, DT);
      expect(s.ahead).toBeCloseTo(SKYBOX.ahead[1], 0);
      expect(s.net.spin).toBeGreaterThan(1);
    }
    const s = createSkybox(SKYBOX.ahead[1]);
    s.phase = 'net';
    const a = starAt(s);
    const { h, ev } = hooks();
    for (let i = 0; i < 120 * (SKYBOX.net.star.hop + 0.1); i++) stepSkybox(s, h, DT);
    expect(ev).toContain('starHop');
    const b = starAt(s);
    expect(Math.hypot(a.ox - b.ox, a.oy - b.oy)).toBeGreaterThan(2);
  });

  it("its horizons come through where you are: on the line it hurts, off it it doesn't", () => {
    const s = createSkybox(SKYBOX.ahead[1]);
    s.phase = 'core';
    const you = { d: 0, x: 0, y: 12, speed: 34 };
    const { h } = hooks(you);
    s.lineWait = 0;
    let hurt = 0;
    for (let i = 0; i < 120 * 2.2; i++) hurt += stepSkybox(s, h, DT);
    expect(hurt).toBe(SKYBOX.line.damage);
    const s2 = createSkybox(SKYBOX.ahead[1]);
    s2.phase = 'core';
    const { h: h2 } = hooks(you);
    s2.lineWait = 0;
    stepSkybox(s2, h2, DT);
    you.x = 9; // off it, whichever way it's drawn
    you.y = 20;
    hurt = 0;
    for (let i = 0; i < 120 * 1.2; i++) hurt += stepSkybox(s2, h2, DT);
    expect(hurt).toBe(0);
  });

  it('its tiles are where its face is', () => {
    const s = createSkybox();
    s.ox = 3;
    s.oy = 14;
    for (let i = 0; i < 9; i++) {
      const t = tileAt(s, i);
      expect(tileOn(s, t.ox, t.oy)).toBe(i);
    }
  });
});

describe('the whole way', () => {
  it('a pilot flying the way (and shooting) gets to SKYBOX, beats it, and the way is open', () => {
    const sim = new FlightSim(seeded(11));
    const ev: FlightEvent[] = [];
    let crashes = 0;
    for (let i = 0; i < 120 * 60 * 8 && !sim.won; i++) {
      sim.step(pilot(sim, { roll: true }), DT);
      for (const e of sim.drain()) {
        ev.push(e);
        if (e.type === 'crashed') crashes++;
      }
    }
    const legs = ev.filter((e) => e.type === 'leg').map((e) => (e as { id: string }).id);
    expect(legs).toEqual(['backface', 'pipeline', 'void', 'skybox']);
    expect(ev.some((e) => e.type === 'skyboxIntro')).toBe(true);
    expect(sim.won).toBe(true);
    expect(sim.ambush).not.toBeNull(); // (and then CULL)
    expect(crashes).toBeLessThan(3);
    expect(sim.hits).toBeGreaterThan(60);
    // About three and a half minutes to the boss
    const to = BOSS_D / GLIDER.speed;
    expect(to).toBeGreaterThan(180);
    expect(to).toBeLessThan(240);
  });
});

describe("CULL's ambush", () => {
  /** SKYBOX just gone, in the open past it. */
  function past(seed = 5): FlightSim {
    const sim = new FlightSim(seeded(seed), LEGS.length - 1);
    run(sim, 0.5);
    (sim as unknown as { onBoss: (e: { type: 'skyboxGone' }) => void }).onBoss({ type: 'skyboxGone' });
    sim.drain();
    return sim;
  }

  it('shot down by SKYBOX (or before it), you crash and go again as always: no CULL, no fall', () => {
    const sim = new FlightSim(seeded(3), LEGS.length - 1);
    const ev: FlightEvent[] = [];
    let crashedInFight = false;
    // Sitting still, not shooting: SKYBOX gets you
    for (let i = 0; i < 180 / DT && !ev.some((e) => e.type === 'respawned'); i++) {
      sim.step(NO_INPUT, DT);
      for (const e of sim.drain()) {
        ev.push(e);
        if (e.type === 'crashed' && sim.boss && sim.boss.phase !== 'approach') crashedInFight = true;
      }
    }
    expect(crashedInFight).toBe(true);
    const types = ev.map((e) => e.type);
    expect(types).toContain('respawned');
    for (const t of ['won', 'cullArrives', 'shotDown', 'fallen'] as const) expect(types).not.toContain(t);
    expect(sim.won).toBe(false);
    expect(sim.ambush).toBeNull();
    expect(sim.glider.shield).toBe(GLIDER.shield);
  });

  it("a quiet moment (it's over, surely), then CULL, and his army all round you", () => {
    const sim = past();
    expect(sim.won).toBe(true);
    const quiet = run(sim, AMBUSH.calm - 0.2);
    expect(quiet.some((e) => e.type === 'cullArrives')).toBe(false);
    expect(quiet.some((e) => e.type === 'hurt')).toBe(false);
    const ev = run(sim, 0.5);
    expect(ev.some((e) => e.type === 'cullArrives')).toBe(true);
    expect(sim.crafts.filter((c) => c.alive).length).toBeGreaterThanOrEqual(AMBUSH.army - 1);
  });

  it("shoot at him and he's gone before it lands (and back somewhere else); he can't be hurt", () => {
    const sim = past();
    run(sim, AMBUSH.calm + 0.2);
    sim.invulnerable = true;
    let blinks = 0, hit = 0;
    for (let i = 0; i < 6 / DT; i++) {
      // Aim at him: steer under him
      const am = sim.ambush!;
      const g = sim.glider;
      sim.step({ ...NO_INPUT, fireHeld: true, steerX: Math.sign(am.cull.ox - g.x) * Math.min(1, Math.abs(am.cull.ox - g.x) / 3), steerY: Math.sign(am.cull.oy - g.y) * Math.min(1, Math.abs(am.cull.oy - g.y) / 3) }, DT);
      for (const e of sim.drain()) if (e.type === 'cullBlink') {
        blinks++;
        if (e.hit) hit++;
      }
    }
    expect(hit).toBeGreaterThan(0);
    expect(blinks).toBeGreaterThan(2);
    expect(sim.ambush!.down).toBe(0);
  });

  it('shoot his machines down and more come', () => {
    const sim = past();
    run(sim, AMBUSH.calm + 0.2);
    sim.invulnerable = true;
    let kills = 0;
    for (let i = 0; i < 8 / DT; i++) {
      sim.step({ ...NO_INPUT, fireHeld: true, blastPressed: i % 300 === 0, steerX: Math.sin(i * DT * 0.8) }, DT);
      for (const e of sim.drain()) if (e.type === 'craftKilled') kills++;
    }
    expect(kills).toBeGreaterThan(3);
    expect(sim.crafts.filter((c) => c.alive).length).toBeGreaterThanOrEqual(AMBUSH.army - 4);
  });

  it('nothing saves you: even untouchable, his viewfinder closes round you and cuts you down; then the cinematic', () => {
    const sim = past();
    sim.invulnerable = true;
    const ev = run(sim, AMBUSH.calm + AMBUSH.select.at + AMBUSH.select.time + AMBUSH.down + 1, { fireHeld: true, rollPressed: false, boostHeld: true });
    const types = ev.map((e) => e.type);
    expect(types).toContain('cullSelect');
    expect(types).toContain('shotDown');
    expect(types.filter((t) => t === 'fallen').length).toBe(1);
    expect(types).not.toContain('respawned');
    expect(sim.glider.shield).toBe(0);
  });

  it('and flown like anyone would, it is his army that gets you first (shield gone before his viewfinder)', () => {
    const sim = past(9);
    let down = -1;
    for (let i = 0; i < (AMBUSH.calm + AMBUSH.select.at + 6) / DT && down < 0; i++) {
      sim.step(pilot(sim, { roll: true }), DT);
      for (const e of sim.drain()) if (e.type === 'shotDown') down = sim.ambush!.t;
    }
    expect(down).toBeGreaterThan(AMBUSH.calm);
    expect(sim.glider.shield).toBe(0);
  });
});

describe('lock-on and near misses', () => {
  const make = (sim: FlightSim, kind: string, d: number, ox: number, oy: number) => {
    const c = (sim as unknown as { craft: (k: string, p: string) => import('../src/flight/flight').Craft }).craft(kind, 'fixed');
    [c.d, c.ox, c.oy] = [d, ox, oy];
    c.pos = railPoint(d, ox, oy);
    sim.crafts.push(c);
    return c;
  };

  it('hold the Blast: it paints what comes into the reticle, one a beat; let go, a missile for each, and they all go', () => {
    const sim = new FlightSim(seeded(4));
    sim.invulnerable = true;
    sim.crafts = [];
    const g = sim.glider;
    // Five kites spread wide ahead (too far apart for one small burst to take two)
    const kites = [-24, -12, 0, 12, 24].map((x, i) => make(sim, 'kite', g.d + 130 + i * 3, g.x + x, g.y + (i % 2 ? 4 : -2)));
    let ev = run(sim, DT, { blastPressed: true, blastHeld: true });
    ev.push(...run(sim, 1.2, { blastHeld: true }));
    const locks = ev.filter((e) => e.type === 'lock');
    expect(locks.length).toBe(5);
    expect(sim.painting!.locks.length).toBe(5);
    expect(sim.lockedAt().length).toBe(5);
    expect(ev.some((e) => e.type === 'blast')).toBe(false);
    // Let go
    ev = run(sim, 2.5);
    expect(ev.filter((e) => e.type === 'volley')).toEqual([expect.objectContaining({ n: 5 })]);
    expect(ev.some((e) => e.type === 'blast')).toBe(false);
    expect(kites.every((k) => !k.alive)).toBe(true);
    expect(sim.fireballs.length).toBe(0); // (a volley's leave none)
    expect(sim.painting).toBeNull();
    expect(g.blastWait).toBeGreaterThan(0);
  });

  it('it paints no more than six, each machine once', () => {
    const sim = new FlightSim(seeded(4));
    sim.invulnerable = true;
    sim.crafts = [];
    const g = sim.glider;
    for (let i = 0; i < 9; i++) make(sim, 'pylon', g.d + 120 + i * 4, g.x + (i - 4) * 5, g.y);
    run(sim, DT, { blastPressed: true, blastHeld: true });
    const ev = run(sim, 2, { blastHeld: true });
    expect(ev.filter((e) => e.type === 'lock').length).toBe(6);
    const ids = sim.painting!.locks.map((t) => (t.kind === 'craft' ? t.id : -1));
    expect(new Set(ids).size).toBe(6);
  });

  it('a tap is still the Ultra Blast; so is a hold with nothing painted', () => {
    for (const hold of [0, 1]) {
      const sim = new FlightSim(seeded(4));
      sim.invulnerable = true;
      sim.crafts = [];
      let ev = run(sim, DT, { blastPressed: true, blastHeld: hold > 0 });
      ev.push(...run(sim, hold, { blastHeld: true }));
      ev.push(...run(sim, DT));
      expect(ev.filter((e) => e.type === 'blast').length).toBe(1);
      expect(ev.some((e) => e.type === 'volley')).toBe(false);
    }
  });

  // A still solid the glider can pass beside, inside its box
  const beside = (() => {
    for (const s of SOLIDS) {
      if (s.move || s.max.y - s.min.y < 8) continue;
      const d = -s.max.z - 30;
      const ox = s.max.x + 2 - railX(d);
      const oy = Math.min(BOX.yHi - 1, Math.max(BOX.yLo + 1, (s.min.y + s.max.y) / 2));
      if (Math.abs(ox) > BOX.x - 1 || oy < s.min.y + 1 || oy > s.max.y - 1) continue;
      // Nothing else close by
      if (SOLIDS.some((o) => o !== s && -o.max.z - 40 < -s.min.z + 40 && -o.min.z + 40 > -s.max.z - 40)) continue;
      return { s, d, ox, oy, leg: LEGS.findIndex((l, i) => l.d <= d && (LEGS[i + 1]?.d ?? Infinity) > d) };
    }
    return null;
  })();

  it('skim past a solid without touching it: the meter fills back a way', () => {
    expect(beside).not.toBeNull();
    const { d, ox, oy, leg } = beside!;
    const sim = new FlightSim(seeded(5), leg);
    sim.invulnerable = true;
    sim.crafts = [];
    const g = sim.glider;
    [g.d, g.x, g.y, g.meter] = [d, ox, oy, 0.1];
    let gain = 0, near = 0;
    for (let i = 0; i < 120 * 3; i++) {
      const before = g.meter;
      sim.step({ ...NO_INPUT, steerX: 0, steerY: 0 }, DT);
      g.x = ox + railX(d) - railX(g.d); // (held beside it, the rail's swing aside)
      const ev = sim.drain();
      if (ev.some((e) => e.type === 'scrape')) throw new Error('touched it');
      if (ev.some((e) => e.type === 'nearMiss')) {
        near++;
        gain = g.meter - before;
      }
    }
    expect(near).toBe(1);
    expect(gain).toBeGreaterThan(NEAR.refill - 0.01);
  });

  it("touch it, and there's no near miss (just the scrape)", () => {
    const { s, d, ox, oy, leg } = beside!;
    const sim = new FlightSim(seeded(5), leg);
    sim.invulnerable = true;
    sim.crafts = [];
    const g = sim.glider;
    const into = ox - 2.6; // (its edge: a scrape)
    [g.d, g.x, g.y] = [d, into, oy];
    const ev: FlightEvent[] = [];
    for (let i = 0; i < 120 * 3; i++) {
      sim.step(NO_INPUT, DT);
      if (i < 120 * 0.7) g.x = into + railX(d) - railX(g.d); // (held on the line into its edge till it's there)
      ev.push(...sim.drain());
    }
    expect(s.max.x).toBeGreaterThan(-99);
    expect(ev.some((e) => e.type === 'scrape')).toBe(true);
    expect(ev.some((e) => e.type === 'nearMiss')).toBe(false);
  });
});
