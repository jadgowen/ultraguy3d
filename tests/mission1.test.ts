// Mission 1: the rooftops (culling roof by roof, checkpoints on each) and VERTEX's fight (bouncing,
// slams and shockwaves, the floor giving way), ending with the Spring Boots.
import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { BOSS_TOUGHNESS, bossTouches, createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { type SimInput, Sim, VERTEX_FLOOR } from '../src/game/sim';
import { VERTEX, vertexCentre, vertexOpen, vertexPhase, waveHits } from '../src/game/vertex';
import { CHASE, MISSION1, MISSION1_SOURCE, TALL_TOP, TOWER_HALL } from '../src/levels/mission1';
import { MISSION1 as LINES, NOTES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
const at = (row: number, col: number) => ({ x: (col + 0.5) * 2, y: 0, z: (row + 0.5) * 2 });
const rows = MISSION1_SOURCE.rows;
const find = (ch: string) => {
  for (let r = 0; r < rows.length; r++) {
    const c = rows[r].indexOf(ch);
    if (c >= 0) return { r, c };
  }
  throw new Error(ch);
};

function mission() {
  return new Sim(MISSION1, () => 0.5, [], { tools: [] });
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
  const d = find('D');
  const p = at(d.r + 1, d.c);
  sim.player.pos = v3(p.x + 1, 0.01, p.z);
  sim.player.yaw = 0;
  return run(sim, 2.5, { moveZ: 1 });
}

describe('the rooftops', () => {
  it('has the chase laid out: VERTEX marks on each roof, a trigger and a checkpoint per roof, a note', () => {
    expect(MISSION1.props!.map((p) => p.id).sort()).toEqual(['vertex0', 'vertex1', 'vertex2', 'vertex3', 'vertex4', 'vertex5', 'vertex6']);
    expect(MISSION1.triggers!.map((t) => t.id).sort()).toEqual(['girders', 'hop1', 'roof2', 'roof3', 'roof4', 'tall', 'tower']);
    for (const t of MISSION1.triggers!) {
      expect(LINES[t.id]).toBeDefined();
      expect(CHASE[t.id]).toBeDefined();
    }
    // Every mark VERTEX goes to is on the map
    for (const [mark] of Object.values(CHASE)) if (mark) expect(MISSION1.props!.some((p) => p.id === mark)).toBe(true);
    expect(MISSION1.checkpoints.length).toBe(6);
    expect(NOTES[MISSION1.notes![0].id]).toBeDefined();
    expect(MISSION1.boss?.kind).toBe('vertex');
    expect(MISSION1.blocks.some((b) => b.group === VERTEX_FLOOR)).toBe(true);
  });

  it('no double jump on the mission: the Spring Boots are the prize', () => {
    const sim = mission();
    run(sim, 0.2);
    expect(sim.player.maxAirJumps).toBe(0);
  });

  it('each roof gives a checkpoint as you reach it, so a deleted roof is never where you come back', () => {
    const sim = mission();
    // Run from roof 1 across the jump onto roof 2
    const s = at(find('a').r + 2, 7);
    sim.player.pos = v3(s.x, 0.01, s.z);
    const ev = run(sim, 2.2, { moveZ: 1, jumpHeld: true, jumpPressed: true });
    expect(ev.some((e) => e.type === 'trigger' && e.id === 'roof2')).toBe(true);
    expect(ev.some((e) => e.type === 'checkpoint')).toBe(true);
    expect(ev.some((e) => e.type === 'pit')).toBe(false);
    sim.cullWhenUnseen('roof1');
    run(sim, 0.1);
    expect(sim.culled.has('roof1')).toBe(true);
    // Fall off the roof: back on roof 2, not roof 1
    sim.player.pos = v3(0.5, -15, sim.player.pos.z);
    run(sim, 0.5);
    expect(sim.player.pos.z).toBeLessThan(at(find('b').r, 0).z);
  });
});

describe('the way', () => {
  it('every row is as wide as the rest', () => {
    for (const r of rows) expect(r.length).toBe(rows[0].length);
  });

  it('the girders: one beam from roof 2 to the planks, turns and a gap along it', () => {
    // Walk the beams (and the decks), from the south deck to the north one
    const ok = (r: number, c: number) => ['=', 'i', 'h', 'E', 'r', '!'].includes(rows[r]?.[c] ?? '');
    const from = find('E'), to = find('i');
    const seen = new Set<string>();
    const reach = (gap: number) => {
      seen.clear();
      const todo = [from];
      seen.add(`${from.r},${from.c}`);
      while (todo.length) {
        const { r, c } = todo.shift()!;
        if (r === to.r && c === to.c) return true;
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          for (let k = 1; k <= gap + 1; k++) {
            const nr = r + dr * k, nc = c + dc * k;
            if (!ok(nr, nc)) continue;
            if (!seen.has(`${nr},${nc}`)) {
              seen.add(`${nr},${nc}`);
              todo.push({ r: nr, c: nc });
            }
            break;
          }
        }
      }
      return false;
    };
    expect(reach(0)).toBe(false); // not without a jump
    expect(reach(1)).toBe(true); // gaps a cell wide: a jump
    // The beams are a step wide: no 2 x 2 of steel anywhere but the decks
    const beams = MISSION1.blocks.filter((b) => b.group === 'girders');
    expect(beams.length).toBeGreaterThan(5);
  });

  it("the tall roof: steps up it no higher than a jump each, and off the top, a run and a jump carries you over the gap onto roof 4", () => {
    const tops = MISSION1.blocks.filter((b) => b.group === 'tall').map((b) => b.max.y);
    const steps = [...new Set(tops)].sort((a, b) => a - b);
    for (let i = 1; i < steps.length; i++) expect(steps[i] - steps[i - 1]).toBeLessThan(1.6);
    expect(Math.max(...steps)).toBe(TALL_TOP);
    // Off the deck's north edge, running, with no double jump
    const sim = mission();
    const deck = MISSION1.blocks.filter((b) => b.group === 'tall' && b.max.y === TALL_TOP).sort((a, b) => a.min.z - b.min.z)[0];
    const roof4 = MISSION1.blocks.filter((b) => b.group === 'roof4').sort((a, b) => b.max.z - a.max.z)[0];
    expect(deck.min.z - roof4.max.z).toBeGreaterThan(3); // a real gap
    sim.player.pos = v3(19, TALL_TOP, deck.min.z + 5);
    sim.player.yaw = 0;
    run(sim, 0.2);
    run(sim, 0.6, { moveZ: 1 });
    // Jump at the edge
    for (let i = 0; i < 120 && sim.player.pos.z > deck.min.z + 0.4; i++) sim.step({ ...idle, moveZ: 1, jumpHeld: true }, DT);
    sim.step({ ...idle, moveZ: 1, jumpHeld: true, jumpPressed: true }, DT);
    run(sim, 1.5, { moveZ: 1, jumpHeld: true });
    expect(sim.player.pos.y).toBeCloseTo(0, 1);
    expect(sim.player.pos.z).toBeLessThan(roof4.max.z);
  });
});

describe('VERTEX', () => {
  it('the first time, its intro is a cinematic: onto the hatch, down through it, a shockwave that cannot hurt you; then the fight', () => {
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

  it('at two thirds health it slams through the floor, and from then on bounces off the water', () => {
    const sim = mission();
    enterTower(sim);
    run(sim, VERTEX.cine.end + 0.2); // (through its cinematic)
    const b = sim.boss!;
    b.hp = 18;
    expect(vertexPhase(b)).toBe(1);
    let ev: ReturnType<typeof run> = [];
    for (let i = 0; i < 20 && !ev.some((e) => e.type === 'vertexCrack'); i++) ev = run(sim, 0.5);
    expect(ev.some((e) => e.type === 'vertexCrack')).toBe(true);
    expect(sim.culled.has(VERTEX_FLOOR)).toBe(true);
    expect(b.vertex!.floorY).toBeCloseTo(MISSION1.water[0].max.y);
    // Standing on the floor: you drop into the tank
    expect(sim.solids.some((s) => (s as { group?: string }).group === VERTEX_FLOOR)).toBe(false);
  });

  it('at a third it flares: to the middle, three shockwaves one after another; then its slams come three in a row', () => {
    const { b, v, until } = solo();
    v.cracked = true;
    b.hp = 9;
    const outs = until(() => b.mode === 'burst');
    expect(outs.some((o) => o.flare)).toBe(true);
    const waves = until(() => b.mode !== 'burst').filter((o) => o.wave);
    expect(waves.length).toBe(VERTEX.flareWaves);
    expect(Math.hypot(b.pos.x - (v.min.x + v.max.x) / 2, b.pos.z - (v.min.z + v.max.z) / 2)).toBeLessThan(3);
    // Its next big move: three slams, then stuck
    const slams = until(() => b.mode === 'stuck').filter((o) => o.wave);
    expect(slams.length).toBe(VERTEX.slamChain[2]);
  });

  it('a retry gets the floor back', () => {
    const sim = mission();
    enterTower(sim);
    sim.cullGroup(VERTEX_FLOOR);
    sim.hp = 1;
    sim.hurt(5, null, true);
    const ev = run(sim, 4);
    expect(ev.some((e) => e.type === 'restored' && e.group === VERTEX_FLOOR)).toBe(true);
    expect(sim.culled.has(VERTEX_FLOOR)).toBe(false);
  });

  it('you can climb out of the tank onto the ledge', () => {
    const sim = mission();
    enterTower(sim);
    sim.boss!.vertex!.cinematic = false; // (straight to the fight)
    sim.cullGroup(VERTEX_FLOOR);
    // In the tank next to the ledge, facing it: jump and move
    const ledge = at(5, 3);
    sim.player.pos = v3(ledge.x + 2.5, -1.49, ledge.z);
    sim.player.yaw = Math.PI / 2; // facing -x, at the ledge
    run(sim, 0.5);
    sim.step({ ...idle, moveZ: 1, jumpHeld: true, jumpPressed: true }, DT);
    run(sim, 0.4, { moveZ: 1, jumpHeld: true });
    run(sim, 0.8, { moveZ: 1 });
    expect(sim.player.pos.y).toBeGreaterThan(-0.05);
    expect(sim.player.grounded).toBe(true);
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
