// Mission 1: the way over downtown on nothing but your legs and VERTEX's coils (the throws, the sign, the long roof's
// shockwaves, the skylight, the crane, the beam), a bot that plays it with no tools; and VERTEX's fight (bouncing,
// slams and shockwaves, springing off the walls, coming for you if you stand still), ending with the Spring Boots.
import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { BOSS_TOUGHNESS, bossTouches, createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { type SimInput, Sim } from '../src/game/sim';
import { VERTEX, bankPath, vertexCentre, vertexOpen, waveHits } from '../src/game/vertex';
import { SPRINGS, createSprings, stepSprings, throwOf } from '../src/game/springs';
import { ATRIUM, COILS, LONG, MISSION1, PAD, STANDS, TOWER_HALL } from '../src/levels/mission1';
import { CHAPTERS } from '../src/levels/index';
import { MISSION1 as LINES, NOTES } from '../src/story/script';
import { seeded } from './cityBot';
import { SpringBot } from './springBot';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
function mission() {
  // (The way, not the fight: no machines shooting you off a jump)
  const sim = new Sim(MISSION1, () => 0.5, [], { tools: [] });
  sim.enemies = [];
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

/** Into the tower and through its door (which locks behind you and wakes VERTEX). */
function enterTower(sim: Sim) {
  const d = TOWER_HALL.door;
  sim.player.pos = v3((d.x0 + d.x1) / 2, 0.01, TOWER_HALL.outer.z1 + 1);
  sim.player.yaw = 0;
  return run(sim, 2.5, { moveZ: 1 });
}

describe('the way there', () => {
  it('has its cast: a trigger for every line, somewhere for VERTEX to be all along it, a note, plenty of checkpoints', () => {
    const cues = MISSION1.triggers!.map((t) => t.id);
    expect(cues).toEqual(['hop1', 'roof2', 'roof3', 'sign', 'long', 'corner', 'atrium', 'fall', 'site', 'load', 'planks', 'beam', 'tower']);
    for (const id of cues) if (id !== 'fall') expect(LINES[id], id).toBeDefined(); // (the glass going says it: LINES.glass)
    for (const s of STANDS.slice(1)) expect([...cues, 'flung'], s.on).toContain(s.on);
    expect(MISSION1.checkpoints.length).toBeGreaterThanOrEqual(12);
    expect(NOTES[MISSION1.notes![0].id]).toBeDefined();
    expect(MISSION1.enemies.length).toBeGreaterThanOrEqual(20);
    expect(MISSION1.spawn.z - TOWER_HALL.outer.z1).toBeGreaterThan(400);
  });

  it('no double jump on the mission: the Spring Boots are the prize', () => {
    const sim = mission();
    run(sim, 0.2);
    expect(sim.player.maxAirJumps).toBe(0);
  });

  it('every checkpoint puts you down on something solid, clear of its walls', () => {
    for (const cp of MISSION1.checkpoints) {
      const sim = mission();
      sim.culled.delete('signDown');
      sim.cullGroup('glass', 'hidden');
      sim.player.pos = { ...cp.spawn };
      run(sim, 0.4);
      expect(sim.player.grounded, JSON.stringify(cp.spawn)).toBe(true);
      expect(Math.abs(sim.player.pos.y - cp.spawn.y)).toBeLessThan(0.3);
    }
  });
});

describe('the coils', () => {
  /** Onto a coil, hands off: where you come down. */
  function ride(id: string, input: Partial<SimInput> = {}) {
    const sim = mission(), c = COILS.find((k) => k.id === id)!;
    sim.cullGroup('glass', 'hidden');
    sim.player.pos = { ...c.at, y: c.at.y + 0.01 };
    sim.player.yaw = Math.atan2(-(c.to.x - c.at.x), -(c.to.z - c.at.z));
    const evs = run(sim, 0.5, {});
    expect(evs.some((e) => e.type === 'coil' && e.what === 'throw'), id).toBe(true);
    expect(sim.springs!.ride, id).not.toBeNull();
    evs.push(...run(sim, throwOf(c).time - 0.2, input));
    const at = { ...sim.player.pos };
    return { sim, c, evs, at, down: evs.find((e) => e.type === 'coil' && e.what === 'down') };
  }

  for (const c of COILS.filter((k) => !k.beam)) it(`${c.id}: puts you down where it's aimed, whatever you do on the way`, () => {
    for (const input of [{}, { moveZ: 1, jumpHeld: true }, { moveX: 1 }, { moveX: -1, moveZ: -1 }]) {
      const { sim, down, evs } = ride(c.id, input);
      expect(down, JSON.stringify([input, sim.player.pos])).toBeDefined();
      const at = (down as { at: { x: number; y: number; z: number } }).at;
      expect(at.y).toBeCloseTo(c.to.y, 1);
      expect(Math.hypot(at.x - c.to.x, at.z - c.to.z)).toBeLessThan(3.6); // (leaned on it all the way)
      expect(evs.some((e) => e.type === 'pit')).toBe(false);
      if (!Object.keys(input).length) expect(Math.hypot(at.x - c.to.x, at.z - c.to.z)).toBeLessThan(0.8);
    }
  });

  it('none of them is a jump you could make yourself', () => {
    for (const c of COILS) expect(Math.hypot(c.to.x - c.at.x, c.to.z - c.at.z) > 6 || c.to.y - c.at.y > 3, c.id).toBe(true);
  });

  it('a hit in the air does not knock you off a throw', () => {
    const sim = mission(), c = COILS[0];
    sim.player.pos = { ...c.at, y: 0.01 };
    run(sim, 0.8);
    expect(sim.springs!.ride).not.toBeNull();
    sim.hurt(1, v3(0, 10, -60), true);
    const evs = run(sim, 1.6);
    expect(evs.some((e) => e.type === 'coil' && e.what === 'down')).toBe(true);
    expect(sim.player.pos.y).toBeCloseTo(4, 1);
  });
});

describe('VERTEX, on the way', () => {
  /** A mission at `at`, with VERTEX on to stand `n`. */
  function from(n: number, at: { x: number; y: number; z: number }) {
    const sim = mission();
    for (let i = 1; i <= n; i++) if (STANDS[i].on) sim.fired.add(STANDS[i].on!);
    sim.player.pos = { ...at };
    const s = sim.springs!;
    s.stand = n;
    s.hop = STANDS[n].hops.length - 1;
    s.pos = { ...STANDS[n].hops[s.hop].to };
    return sim;
  }

  it('takes out the sign: it is up till then, and a way across once it is down', () => {
    const sim = mission();
    expect(sim.culled.has('signDown')).toBe(true);
    sim.fired.add('hop1').add('roof2');
    sim.player.pos = v3(0, 4.01, -80);
    const evs = run(sim, 8);
    expect(evs.filter((e) => e.type === 'chase' && (e.what === 'topple' || e.what === 'toppled')).length).toBe(2);
    expect(sim.culled.has('signUp')).toBe(true);
    expect(sim.culled.has('signDown')).toBe(false);
    // Over it on foot
    sim.springs!.waves = [];
    const over = run(sim, 4.5, { moveZ: 1 });
    expect(over.some((e) => e.type === 'pit')).toBe(false);
    expect(sim.player.pos.z).toBeLessThan(-108);
  });

  it('on the long roof it stomps: a shockwave down the length of it, that hurts stood still and misses if you jump', () => {
    const still = from(3, v3(0, LONG.y + 0.01, -125));
    const evs = run(still, 7);
    expect(evs.filter((e) => e.type === 'chase' && e.what === 'stomp').length).toBeGreaterThan(1);
    expect(evs.some((e) => e.type === 'hurt' && e.amount === SPRINGS.wave.damage)).toBe(true);
    // (Up on an air conditioner you are over it)
    const up = from(3, v3(4, LONG.y + 1.21, -127));
    expect(run(up, 7).some((e) => e.type === 'hurt')).toBe(false);
  });

  it('comes down through the skylight with you on it: down you go, to the atrium, and only the coils go up again', () => {
    const sim = from(4, v3(0, 4.01, -183));
    const evs = run(sim, 4.5);
    expect(evs.some((e) => e.type === 'broken' && e.group === 'glass')).toBe(true);
    expect(sim.player.pos.y).toBeCloseTo(ATRIUM.floor, 1);
    expect(evs.some((e) => e.type === 'pit')).toBe(false);
    expect(evs.some((e) => e.type === 'checkpoint')).toBe(true);
    expect(ATRIUM.low - ATRIUM.floor).toBeGreaterThan(3);
  });

  it('the beam: stand on the low end, down it comes on the high one, and over you go to the tower. Step off, and it tries again', () => {
    const c = COILS.find((k) => k.beam)!;
    const sim = from(8, { ...c.at, y: c.at.y + 0.05 });
    run(sim, 0.4);
    expect(sim.springs!.beam).toBe('up');
    // Off it, before it lands: nothing thrown
    sim.player.pos = v3(5, c.at.y, -328);
    expect(run(sim, 2).some((e) => e.type === 'coil')).toBe(false);
    run(sim, 2.5);
    expect(sim.springs!.beam).toBe('idle');
    // On it, and stay on
    sim.player.pos = { ...c.at, y: c.at.y + 0.05 };
    const evs = run(sim, 6.2);
    expect(evs.some((e) => e.type === 'coil' && e.what === 'fling')).toBe(true);
    expect(evs.some((e) => e.type === 'trigger' && e.id === 'flung')).toBe(true);
    const p = sim.player.pos;
    expect(p.y).toBeCloseTo(0, 1);
    expect(p.x > PAD.x0 && p.x < PAD.x1 && p.z > PAD.z0 && p.z < PAD.z1).toBe(true);
    // It went with you, and it's gone in through the tower's roof
    run(sim, 3);
    expect(sim.springs!.away).toBe(true);
  });

  it('catches up if you get ahead of it, stand by stand', () => {
    const s = createSprings(MISSION1.springs!);
    const fired = new Set(['hop1', 'roof2', 'sign', 'long', 'corner']);
    for (let t = 0; t < 14; t += DT) stepSprings(s, DT, { feet: v3(0, 60, 0), grounded: false, safe: true }, (id) => fired.has(id));
    expect(s.stand).toBe(4);
    expect(s.away).toBe(true);
  });

  it('from the start again: the sign is up again, the skylight whole', () => {
    const sim = from(8, v3(0, 32.05, -326));
    sim.cullGroup('glass', 'broken');
    sim.restartStage();
    expect(sim.culled.has('glass')).toBe(false);
    expect(sim.culled.has('signDown')).toBe(true);
    expect(sim.springs!.stand).toBe(0);
  });
});

describe('all of it, on his own two legs', () => {
  it('a bot with no tools at all gets from the first roof to the tower door', () => {
    let through = 0, falls = 0;
    for (const seed of [1, 2, 4, 6]) {
      const sim = new Sim(CHAPTERS.mission1.level, seeded(seed), [], { tools: [] });
      const bot = new SpringBot();
      for (let t = 0; t < 260 && !bot.done; t += DT) {
        sim.step(bot.input(sim), DT);
        for (const e of sim.drain()) if (e.type === 'pit') falls++;
      }
      if (bot.done) through++;
    }
    expect(through).toBe(4);
    expect(falls).toBeLessThanOrEqual(1);
  }, 60000);
});

describe('VERTEX', () => {
  it('the first time, its intro is a cinematic: onto the hatch, down through it off two walls, a shockwave that cannot hurt you; then the fight', () => {
    const sim = mission();
    const ev = enterTower(sim);
    expect(ev.some((e) => e.type === 'bossIntro' && e.name === 'VERTEX')).toBe(true);
    expect(sim.cinema).toBe(true);
    const b = sim.boss!;
    const v = b.vertex!;
    const c = VERTEX.cine;
    // Up on the rim of the hatch, peering down
    run(sim, c.peekAt + c.hop + 0.3 - b.t);
    expect(b.pos.y).toBeCloseTo(v.floorY + c.hatch, 0);
    // Down through it: it lands in the middle, a shockwave goes out; you can't move, and nothing hurts you
    const at = { ...sim.player.pos };
    const hp = sim.hp + sim.shell;
    const mid = run(sim, c.showFrom + 0.3 - b.t, { moveZ: 1, firePressed: true, fireHeld: true });
    expect(mid.filter((e) => e.type === 'vertexRebound')).toHaveLength(2); // (off two walls on the way down)
    expect(mid.some((e) => e.type === 'vertexLand')).toBe(true);
    expect(mid.some((e) => e.type === 'vertexWave')).toBe(true);
    expect(b.pos.y).toBeCloseTo(v.floorY);
    expect(Math.hypot(sim.player.pos.x - at.x, sim.player.pos.z - at.z)).toBeLessThan(0.05);
    expect(sim.hp + sim.shell).toBe(hp);
    // It shows you its core
    run(sim, 0.4);
    expect(v.open).toBeGreaterThan(0.5);
    // Then the fight
    run(sim, c.end + 0.1 - b.t);
    expect(sim.cinema).toBe(false);
    expect(b.mode).toBe('bounce');
  });

  it('beaten and tried again, no cinematic: it drops straight in', () => {
    const sim = mission();
    enterTower(sim);
    run(sim, VERTEX.cine.end + 0.2);
    sim.shell = 0;
    sim.hp = 1;
    sim.invuln = 0;
    sim.hurt(5, null, true);
    run(sim, 4);
    const ev = enterTower(sim);
    expect(ev.some((e) => e.type === 'bossIntro')).toBe(true);
    expect(sim.cinema).toBe(false);
    run(sim, VERTEX.introTime + 0.5);
    expect(sim.boss!.mode).toBe('bounce');
  });

  /** The boss on its own, stepped with you standing at `feet`. */
  function solo(feet = v3(0, 0, 0)) {
    const b = createBoss(MISSION1.boss!);
    b.mode = 'bounce';
    const v = b.vertex!;
    const f = feet.x === 0 && feet.z === 0 ? v3(v.min.x + 3, 0, v.min.z + 3) : feet;
    const step = () => stepBoss(b, DT, { feet: f, chest: { ...f, y: 1.2 }, rng: () => 0.5 }).vertex!;
    const until = (ok: () => boolean, max = 20) => {
      const outs = [];
      for (let i = 0; i < 120 * max && !ok(); i++) outs.push(step());
      return outs;
    };
    return { b, v, f, step, until };
  }

  it('the tower is big: a floor 24 m across, a ledge round it, crates to climb on', () => {
    const b = createBoss(MISSION1.boss!);
    const v = b.vertex!;
    expect(v.max.x - v.min.x).toBeGreaterThanOrEqual(24);
    expect(v.max.z - v.min.z).toBeGreaterThanOrEqual(24);
    const crates = MISSION1.blocks.filter((k) => k.kind === 'block' && k.min.z < MISSION1.boss!.pos.z + 16 && k.min.z > MISSION1.boss!.pos.z - 16);
    expect(crates.length).toBeGreaterThanOrEqual(8);
  });

  it("the tower's dressing fits its walls: the doorway in the south wall, the floor inside", () => {
    const T = TOWER_HALL;
    expect(T.x1 - T.x0).toBeCloseTo(28);
    expect(T.z1 - T.z0).toBeCloseTo(28);
    const door = MISSION1.doors[0];
    expect(T.door.x0).toBeGreaterThan(T.x0);
    expect(T.door.x1).toBeLessThan(T.x1);
    expect(door).toBeDefined();
    const v = createBoss(MISSION1.boss!).vertex!;
    expect(v.min.x).toBeGreaterThan(T.x0);
    expect(v.max.z).toBeLessThan(T.z1);
  });

  it('hops at you with its shell shut (shots glance off), then slams down where you stand: a shockwave, and it is stuck and open', () => {
    const { b, until } = solo();
    // Hopping: shut
    until(() => b.pos.y > b.vertex!.floorY + 2);
    expect(damageBoss(b, 1, 'buster', vertexCentre(b))).toBe('deflected');
    const outs = until(() => b.mode === 'stuck');
    expect(outs.some((o) => o.wave)).toBe(true);
    expect(outs.some((o) => o.opened)).toBe(true);
    expect(vertexOpen(b)).toBe(true);
    b.invuln = 0;
    const hp = b.hp;
    expect(damageBoss(b, 1, 'buster', vertexCentre(b))).toBe('hit');
    expect(b.hp).toBeCloseTo(hp - BOSS_TOUGHNESS);
    // Open, it can be walked right up to
    const c = vertexCentre(b);
    expect(bossTouches(b, { min: v3(c.x - 0.3, c.y - 0.9, c.z - 0.3), max: v3(c.x + 0.3, c.y + 0.9, c.z + 0.3) })).toBe(false);
  });

  it('ricochet: its line shows on the floor first; off the walls it goes, flat out, and ends dizzy (open) against one', () => {
    const { b, v, until } = solo();
    const outs = until(() => b.mode === 'dash');
    expect(outs.length).toBeLessThan(120 * 20);
    expect(v.lastBig).toBe('ricochet');
    // The line: a leg per wall it comes off, and one more, all inside the tower
    expect(v.path.length).toBe(VERTEX.ricochetBounces[0] + 2);
    for (const p of v.path) {
      expect(p.x).toBeGreaterThanOrEqual(v.min.x - 1e-6);
      expect(p.x).toBeLessThanOrEqual(v.max.x + 1e-6);
      expect(p.z).toBeGreaterThanOrEqual(v.min.z - 1e-6);
      expect(p.z).toBeLessThanOrEqual(v.max.z + 1e-6);
    }
    // Its spring's tucked up inside: it rolls along the floor
    expect(vertexCentre(b).y).toBeCloseTo(v.floorY + VERTEX.radius);
    // Still while it winds up (and shut)
    const at = { ...b.pos };
    const more = until(() => b.t > VERTEX.ricochetWind[0] * 0.9);
    expect(Math.hypot(b.pos.x - at.x, b.pos.z - at.z)).toBeLessThan(0.01);
    expect(vertexOpen(b)).toBe(false);
    more.push(...until(() => b.mode !== 'dash'));
    expect(more.filter((o) => o.launched).length).toBe(1);
    expect(more.filter((o) => o.rebound).length).toBe(VERTEX.ricochetBounces[0] + 1);
    expect(b.mode).toBe('dazed');
    expect(vertexOpen(b)).toBe(true);
    const onWall = Math.min(b.pos.x - v.min.x, v.max.x - b.pos.x, b.pos.z - v.min.z, v.max.z - b.pos.z);
    expect(onWall).toBeLessThan(0.01);
  });

  it('a full charge shot knocks it out of the air: down it comes, and it lies there open', () => {
    const { b, v, until } = solo();
    until(() => b.pos.y > v.floorY + 2);
    expect(damageBoss(b, 2, 'buster', vertexCentre(b))).toBe('deflected'); // (a half charge isn't enough)
    b.invuln = 0;
    const hp = b.hp;
    expect(damageBoss(b, 4, 'buster', vertexCentre(b))).toBe('hit');
    expect(b.hp).toBeCloseTo(hp - 4 * BOSS_TOUGHNESS);
    expect(b.mode).toBe('dive');
    const outs = until(() => b.pos.y <= v.floorY + 0.001 && b.t > 0.5);
    expect(outs.some((o) => o.opened)).toBe(true);
    expect(vertexOpen(b)).toBe(true);
    until(() => b.mode !== 'dive');
    expect(b.mode).not.toBe('dive');
  });

  it('a shockwave catches your feet on the floor, but not if you jump over it', () => {
    const w = { centre: v3(0, 0, 0), r: 5, speed: 10, hit: false };
    expect(waveHits(w, v3(5, 0, 0))).toBe(true);
    expect(waveHits(w, v3(5, 0.9, 0))).toBe(false);
    expect(waveHits(w, v3(8, 0, 0))).toBe(false);
  });

  it('the floor stays: no tank, no water, nothing in the tower to delete', () => {
    expect(MISSION1.water).toHaveLength(0);
    const v = createBoss(MISSION1.boss!).vertex!;
    const under = MISSION1.blocks.filter((k) => k.kind === 'floor' && k.max.y === 0 && k.min.x < (v.min.x + v.max.x) / 2 && k.max.x > (v.min.x + v.max.x) / 2 && k.min.z < (v.min.z + v.max.z) / 2 && k.max.z > (v.min.z + v.max.z) / 2);
    expect(under.length).toBeGreaterThan(0);
    expect(under.every((k) => !(k as { group?: string }).group)).toBe(true);
  });

  it('bank: the springs show first, wall to wall through your spot; off each wall, then down at you with a shockwave, open', () => {
    const { b, v, f, until } = solo();
    const outs = until(() => b.mode === 'bank');
    expect(outs.some((o) => o.aim)).toBe(true);
    expect(v.lastBig).toBe('bank');
    // The plan: from the floor, then one point on a wall per spring, each up the wall, all in the tower
    expect(v.path.length).toBe(VERTEX.bankWalls[0] + 1);
    for (const p of v.path.slice(1)) {
      const onWall = Math.min(p.x - v.min.x, v.max.x - p.x, p.z - v.min.z, v.max.z - p.z);
      expect(onWall).toBeLessThan(0.01);
      expect(p.y).toBeGreaterThanOrEqual(v.floorY + VERTEX.bankLow - 1e-6);
      expect(p.y).toBeLessThanOrEqual(v.floorY + VERTEX.bankHigh + 1e-6);
    }
    // Still and shut while it winds up
    const at = { ...b.pos };
    until(() => b.t > VERTEX.bankWind[0] * 0.9);
    expect(Math.hypot(b.pos.x - at.x, b.pos.z - at.z)).toBeLessThan(0.01);
    expect(vertexOpen(b)).toBe(false);
    const more = until(() => b.mode !== 'bank');
    expect(more.filter((o) => o.rebound).length).toBe(VERTEX.bankWalls[0]);
    expect(more.some((o) => o.wave)).toBe(true);
    // Down on you, and open
    expect(Math.hypot(b.pos.x - f.x, b.pos.z - f.z)).toBeLessThan(0.5);
    expect(b.mode).toBe('stuck');
    expect(vertexOpen(b)).toBe(true);
  });

  it('every line of a bank passes close by your spot, to one side then the other (they cross there)', () => {
    const v = createBoss(MISSION1.boss!).vertex!;
    const from = { x: v.min.x + 2, y: v.floorY, z: v.max.z - 2 };
    const you = { x: (v.min.x + v.max.x) / 2 + 2, y: 0, z: (v.min.z + v.max.z) / 2 - 1 };
    const pts = bankPath(v, from, you, VERTEX.pinballWalls, 7);
    expect(pts).toHaveLength(VERTEX.pinballWalls + 1);
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], c = pts[i + 1];
      const dx = c.x - a.x, dz = c.z - a.z;
      const l = Math.hypot(dx, dz);
      expect(l).toBeGreaterThan(4);
      const off = Math.abs((you.x - a.x) * dz - (you.z - a.z) * dx) / l;
      expect(off).toBeLessThan(VERTEX.bankSpread * 1.5 + 0.01);
    }
  });

  it('an Ultra Blast knocks it off its bank, out of the air', () => {
    const { b, v, until } = solo();
    until(() => b.mode === 'bank' && b.t > VERTEX.bankWind[0] + 0.05);
    expect(damageBoss(b, 4, 'buster', vertexCentre(b))).toBe('hit');
    expect(b.mode).toBe('dive');
    until(() => b.pos.y <= v.floorY + 0.001 && b.t > 0.5);
    expect(vertexOpen(b)).toBe(true);
  });

  it('at two thirds health, the pinball: round all four walls, five springs', () => {
    const { b, v, until } = solo();
    b.hp = VERTEX.hp * 0.6;
    const outs = until(() => b.mode === 'bank');
    expect(outs.some((o) => o.pinball)).toBe(true);
    expect(v.walls).toBe(VERTEX.pinballWalls);
    const more = until(() => b.mode !== 'bank');
    expect(more.filter((o) => o.rebound).length).toBe(VERTEX.pinballWalls);
    // Once only; then its banks come three walls at a time
    const later = until(() => b.mode === 'bank', 60);
    expect(later.some((o) => o.pinball)).toBe(false);
    expect(v.walls).toBe(VERTEX.bankWalls[1]);
  });

  it('stand still and it comes for you: no more hops, its next big move now, and its hops land with shockwaves', () => {
    // Moving about: three hops before its first big move
    const moving = solo();
    let t = 0;
    const wander = (o: { f: { x: number; z: number } }) => {
      t += DT;
      o.f.x = moving.v.min.x + 6 + Math.sin(t * 0.9) * 5;
      o.f.z = moving.v.min.z + 6 + Math.cos(t * 0.9) * 5;
    };
    const mouts = [];
    for (let i = 0; i < 120 * 20 && moving.b.mode !== 'slam'; i++) {
      wander(moving);
      mouts.push(moving.step());
    }
    expect(mouts.filter((o) => o.landed).length).toBeGreaterThanOrEqual(VERTEX.hopsBefore[0]);
    expect(mouts.some((o) => o.camp)).toBe(false);
    // Standing still (you've been there a while already): it cuts its hops short
    const still = solo();
    still.v.spot = { ...still.f };
    still.v.still = VERTEX.campTime - 0.5;
    const outs = still.until(() => still.b.mode === 'slam');
    expect(outs.some((o) => o.camp)).toBe(true);
    expect(outs.filter((o) => o.landed).length).toBeLessThan(mouts.filter((o) => o.landed).length);
    // And while you stand there, its hops come down with shockwaves
    still.v.still = VERTEX.campTime;
    still.b.mode = 'bounce';
    still.b.pos.y = still.v.floorY + 3;
    still.v.vel = { x: 0, y: 0, z: 0 };
    const hop = still.until(() => still.b.pos.y <= still.v.floorY + 0.001);
    hop.push(still.step());
    expect(hop.some((o) => o.wave)).toBe(true);
  });

  it('its hops lead you: it lands where you are going, not where you were', () => {
    const { b, v } = solo();
    const f = { x: v.min.x + 4, y: 0, z: v.min.z + 4 };
    b.pos = { x: v.max.x - 4, y: v.floorY, z: f.z };
    // Running across in front of it; the second hop (by then it has seen which way you're going)
    let landings = 0, offAt = 0, landedZ = 0;
    for (let i = 0; i < 120 * 6 && landings < 3; i++) {
      f.z += 6 * DT;
      const o = stepBoss(b, DT, { feet: f, chest: { ...f, y: 1.2 }, rng: () => 0.5 }).vertex!;
      if (o.landed) {
        landings++;
        if (landings === 2) offAt = f.z;
        if (landings === 3) landedZ = b.pos.z;
      }
    }
    expect(landings).toBe(3);
    // It came down ahead of where you were when it took off, toward where you were running
    expect(landedZ).toBeGreaterThan(offAt + 2);
  });

  it('at a third it flares: to the middle, three shockwaves one after another; then its slams come three in a row', () => {
    const { b, v, until } = solo();
    v.pinballed = true;
    b.hp = 9;
    const outs = until(() => b.mode === 'burst');
    expect(outs.some((o) => o.flare)).toBe(true);
    const waves = until(() => b.mode !== 'burst').filter((o) => o.wave);
    expect(waves.length).toBe(VERTEX.flareWaves);
    expect(Math.hypot(b.pos.x - (v.min.x + v.max.x) / 2, b.pos.z - (v.min.z + v.max.z) / 2)).toBeLessThan(3);
    // Its next big move: three slams, then stuck
    until(() => b.mode === 'slam');
    const slams = until(() => b.mode === 'stuck').filter((o) => o.wave);
    expect(slams.length).toBe(VERTEX.slamChain[2]);
  });

  it('beaten, it gives the Spring Boots, and the double jump comes with them', () => {
    const sim = mission();
    enterTower(sim);
    run(sim, VERTEX.cine.end + 0.2); // (through its cinematic)
    const b = sim.boss!;
    b.hp = 0.1;
    b.invuln = 0;
    b.mode = 'stuck'; // (open)
    expect(damageBoss(b, 2, 'buster')).toBe('killed');
    const ev = run(sim, VERTEX.dyingTime + 0.5);
    expect(ev.some((e) => e.type === 'toolGot' && e.id === 'springBoots')).toBe(true);
    expect(sim.tools.has('springBoots')).toBe(true);
  });
});
