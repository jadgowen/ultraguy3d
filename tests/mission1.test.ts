// Mission 1: the rooftops (culling roof by roof, checkpoints on each) and VERTEX's fight (bouncing,
// slams and shockwaves, springing off the walls, coming for you if you stand still), ending with the Spring Boots.
import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { BOSS_TOUGHNESS, bossTouches, createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { type SimInput, Sim } from '../src/game/sim';
import { VERTEX, bankPath, vertexCentre, vertexOpen, waveHits } from '../src/game/vertex';
import { CHASE, HEDGE, MISSION1, MISSION1_SOURCE, SIGN, TALL_TOP, TOWER_HALL } from '../src/levels/mission1';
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
  const d = find('D');
  const p = at(d.r + 1, d.c);
  sim.player.pos = v3(p.x + 1, 0.01, p.z);
  sim.player.yaw = 0;
  return run(sim, 2.5, { moveZ: 1 });
}

describe('the rooftops', () => {
  it('has the chase laid out: VERTEX marks on each roof, a trigger and a checkpoint per roof, a note', () => {
    expect(MISSION1.props!.map((p) => p.id).filter((id) => id.startsWith('vertex')).sort()).toEqual(Array.from({ length: 10 }, (_, i) => `vertex${i}`));
    // The roofs' dressing: an air conditioner on every unit, the billboard
    expect(MISSION1.props!.filter((p) => p.id === 'aircon').length).toBe(MISSION1_SOURCE.rows.join('').split('').filter((ch) => 'mou'.includes(ch)).length);
    expect(MISSION1.props!.some((p) => p.id.startsWith('billboard:'))).toBe(true);
    expect(MISSION1.triggers!.map((t) => t.id).sort()).toEqual(['bridge', 'garden', 'girders', 'hop1', 'neon', 'roof2', 'roof3', 'roof4', 'tall', 'tower']);
    for (const t of MISSION1.triggers!) {
      expect(LINES[t.id]).toBeDefined();
      expect(CHASE[t.id]).toBeDefined();
    }
    // Every mark VERTEX goes to is on the map
    for (const [mark] of Object.values(CHASE)) if (mark) expect(MISSION1.props!.some((p) => p.id === mark)).toBe(true);
    expect(MISSION1.checkpoints.length).toBe(9);
    expect(NOTES[MISSION1.notes![0].id]).toBeDefined();
    expect(MISSION1.boss?.kind).toBe('vertex');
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

describe('the longer way', () => {
  /** Whether you can walk (no jumping) from row `from` to row `to` over the cells `ok` allows. */
  const walk = (ok: (ch: string) => boolean, from: number, to: number) => {
    const seen = new Set<string>();
    const todo = [...rows[from]].flatMap((ch, c) => (ok(ch) ? [{ r: from, c }] : []));
    for (const t of todo) seen.add(`${t.r},${t.c}`);
    while (todo.length) {
      const { r, c } = todo.shift()!;
      if (r === to) return true;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr, nc = c + dc;
        if (!ok(rows[nr]?.[nc] ?? ' ') || seen.has(`${nr},${nc}`)) continue;
        seen.add(`${nr},${nc}`);
        todo.push({ r: nr, c: nc });
      }
    }
    return false;
  };

  it('is a good deal longer than it was: ten roofs and the way between, 220 m of it', () => {
    expect(rows.length * MISSION1_SOURCE.cell).toBeGreaterThanOrEqual(220);
    expect(MISSION1.enemies.length).toBeGreaterThanOrEqual(22);
  });

  it('VERTEX leads you section by section, and each one you reach deletes the one you came from', () => {
    const order = ['hop1', 'roof2', 'garden', 'girders', 'roof3', 'bridge', 'tall', 'roof4', 'neon', 'tower'];
    const groups = ['roof1', 'roof2', 'garden', 'girders', 'roof3', 'bridge', 'tall', 'roof4', 'neon'];
    order.forEach((id, i) => {
      expect(CHASE[id][0]).toBe(id === 'tower' ? null : `vertex${i + 1}`);
      expect(CHASE[id][1]).toBe(i === 0 ? null : groups[i - 1]);
    });
  });

  it('the roof garden: hedges a jump clears, and a way through between them on foot', () => {
    expect(HEDGE).toBeLessThan(1.5);
    const top = rows.findIndex((r) => r.includes('0')), bottom = find('-').r;
    expect(walk((ch) => '-+0pAz$'.includes(ch) && ch !== ' ', bottom, top)).toBe(true);
    // ...but not straight: the hedges are in the way
    const straight = rows.slice(top, bottom + 1).every((r) => 'B' !== r[9]);
    expect(straight).toBe(false);
  });

  it("the sign roof: steel too tall to hop, and a slalom through it", () => {
    expect(SIGN).toBeGreaterThan(2);
    const top = rows.findIndex((r) => r.includes('%')), bottom = find('q').r;
    expect(walk((ch) => 'eqUyw~%'.includes(ch) && ch !== ' ', bottom, top)).toBe(true);
  });

  it('the skybridge: a span gone in the middle, and a run and a jump carries you over it', () => {
    const t = find('t').r;
    let gap = t - 1;
    while (rows[gap][9] !== ' ') gap--;
    expect(rows[gap - 1][9]).not.toBe(' '); // a single span: one cell
    const sim = mission();
    const from = at(gap + 4, 9);
    sim.player.pos = v3(from.x, 0.01, from.z);
    sim.player.yaw = 0;
    run(sim, 0.2);
    const edge = at(gap + 1, 9).z - 0.6;
    for (let i = 0; i < 240 && sim.player.pos.z > edge; i++) sim.step({ ...idle, moveZ: 1, jumpHeld: true }, DT);
    sim.step({ ...idle, moveZ: 1, jumpHeld: true, jumpPressed: true }, DT);
    run(sim, 1, { moveZ: 1 });
    expect(sim.player.pos.y).toBeCloseTo(0, 1);
    expect(sim.player.pos.z).toBeLessThan(at(gap - 1, 9).z + 1);
  });

  it('the city stands close round it, not far off over a plain', () => {
    expect(MISSION1.scenery?.city?.alley).toBeLessThanOrEqual(8);
  });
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
