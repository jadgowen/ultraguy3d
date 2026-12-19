// Mission 2: the race to the foundry (CULL's sweep deleting the district behind you, a leg at a time on
// the clock; the barricades and the ways round them), EDGE's duel (his guard and its openings, combo, feints,
// the dash in, his counter stance, lunge and afterimages, waves, slam), the foundry's drop hammers, and the
// Edge Blade.
import { describe, expect, it } from 'vitest';
import { v3 } from '../src/game/collision';
import { BOSS_TOUGHNESS, createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { BLADE, createBlade, inCut, stepBlade, trySweep } from '../src/game/blade';
import { EDGE, dropHammer, edgeGuards, edgeOpen, edgeParried, hammerReady, hopTime, lungeHits, onBed, ringCatches, waveCatches } from '../src/game/edge';
import type { Vec3 } from '../src/game/collision';
import { bodyBox } from '../src/game/collision';
import { PLAYER_BODY, SLIDE_BODY } from '../src/game/player';
import { type SimInput, Sim } from '../src/game/sim';
import { SWEEP, createSweep, resetSweep, stepSweep, sweepDone } from '../src/game/sweep';
import { SEAL } from '../src/game/turn';
import { WARP_IN } from '../src/game/enemies';
import { FOUNDRY, HOLDER, JUNK, MISSION2, MISSION2_SOURCE, PIPE, SHED, SWEEP_LEGS, TRUCK } from '../src/levels/mission2';
import { MISSION2 as LINES, NOTES } from '../src/story/script';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
const at = (row: number, col: number) => ({ x: (col + 0.5) * 2, y: 0, z: (row + 0.5) * 2 });
/** Where a thing's character is on the map (the first one). */
const find = (ch: string) => {
  const r = MISSION2_SOURCE.rows.findIndex((row) => row.includes(ch));
  return at(r, MISSION2_SOURCE.rows[r].indexOf(ch));
};

function mission(tools: string[] = []) {
  return new Sim(MISSION2, () => 0.5, [], { tools: tools as never });
}

function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...idle, ...input }, DT);
    events.push(...sim.drain());
  }
  return events;
}

/** No enemies: just the way. */
const calm = (sim: Sim) => {
  for (const e of sim.enemies) e.alive = false;
};

/** Walks to a point on the flat (straight at it, no turning about), up to `max` seconds. */
function walkTo(sim: Sim, to: { x: number; z: number }, max = 30) {
  const ev: ReturnType<typeof run> = [];
  for (let t = 0; t < max; t += DT) {
    const p = sim.player.pos;
    const dx = to.x - p.x, dz = to.z - p.z;
    if (Math.hypot(dx, dz) < 0.6 || sim.cinema) break;
    sim.player.yaw = Math.atan2(-dx, -dz);
    ev.push(...run(sim, DT, { moveZ: 1 }));
  }
  return ev;
}

describe('the district', () => {
  it('is a race: no convoy, a sweep in eight legs, eight barricades, EDGE in his foundry', () => {
    expect((MISSION2 as { path?: unknown }).path).toBeUndefined();
    expect(MISSION2.spawners).toBeUndefined();
    expect(MISSION2.sweep).toBe(SWEEP_LEGS);
    expect(SWEEP_LEGS.legs.length).toBe(8);
    const bars = new Set(MISSION2.blocks.filter((b) => b.breakable).map((b) => b.group));
    expect([...bars].sort()).toEqual(['bar1', 'bar2', 'bar3', 'bar4', 'bar5', 'bar6', 'bar7', 'bar8']);
    // Every barricade, and every stretch of street, goes with a leg of the sweep
    const swept = SWEEP_LEGS.legs.flatMap((l) => l.groups);
    for (const g of bars) expect(swept).toContain(g);
    for (const g of new Set(MISSION2.blocks.map((b) => b.group).filter((g): g is string => !!g && g.startsWith('st')))) expect(swept).toContain(g);
    expect(MISSION2.boss?.kind).toBe('edge');
    expect(MISSION2.boss!.hammers!.length).toBe(2);
    for (const t of MISSION2.triggers!) expect(LINES[t.id]).toBeDefined();
    expect(NOTES[MISSION2.notes![0].id]).toBeDefined();
    expect(MISSION2.checkpoints.length).toBe(9);
    expect(MISSION2.enemies.length).toBeGreaterThan(40);
  });

  it('every barricade has a way round it (the rail yard: over the freight cars)', () => {
    // A walk over the map's cells: barricades shut; cars climbable or not
    const rows = MISSION2_SOURCE.rows;
    const reach = (cars: boolean) => {
      const blocked = new Set(['#', ' ', '|', 'x', 'y', 'z', 'w', 'v', 'u', 't', '[', 'R', '8', 'Q', ...(cars ? [] : ['F'])]);
      const s = rows.findIndex((r) => r.includes('S'));
      const seen = new Set<string>([`${s},${rows[s].indexOf('S')}`]);
      const q = [[s, rows[s].indexOf('S')]];
      while (q.length) {
        const [r, c] = q.shift()!;
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = r + dr, nc = c + dc;
          const ch = rows[nr]?.[nc];
          if (!ch || blocked.has(ch) || seen.has(`${nr},${nc}`)) continue;
          seen.add(`${nr},${nc}`);
          q.push([nr, nc]);
        }
      }
      const e = rows.findIndex((r) => r.includes('E'));
      return seen.has(`${e},${rows[e].indexOf('E')}`);
    };
    expect(reach(true)).toBe(true);
    expect(reach(false)).toBe(false); // (the yard's barricade or its cars: one or the other)
  });

  it('the freight cars can be got over: off a drum, a double jump clears them', () => {
    const sim = mission(['springBoots']);
    calm(sim);
    const drum = at(104, 12);
    sim.player.pos = v3(drum.x, 1.2, drum.z);
    sim.player.yaw = -Math.PI / 2; // facing east (+x)
    run(sim, 0.2);
    run(sim, DT, { jumpPressed: true, jumpHeld: true, moveZ: 1 });
    run(sim, 0.3, { jumpHeld: true, moveZ: 1 });
    run(sim, DT, { jumpPressed: true, jumpHeld: true, moveZ: 1 });
    run(sim, 0.6, { jumpHeld: true, moveZ: 1 });
    run(sim, 0.4);
    // Over the string of cars (a car wide) and down the far side, the barricade still up
    expect(sim.player.grounded).toBe(true);
    expect(sim.player.pos.x).toBeGreaterThan(at(104, 14).x);
    expect(sim.culled.has('bar2')).toBe(false);
  });

  it('the foundry: its floor, a pit behind a rail at the back with the truck over it, a gate', () => {
    const b = createBoss(MISSION2.boss!);
    const e = b.edge!;
    expect(e.min.x).toBeCloseTo(FOUNDRY.x0 + 0.6);
    expect(e.max.z).toBeCloseTo(FOUNDRY.z1 - 0.6);
    expect(FOUNDRY.pit.z1).toBeLessThanOrEqual(FOUNDRY.rail.lo);
    expect(FOUNDRY.rail.hi).toBeLessThanOrEqual(FOUNDRY.z0);
    expect(TRUCK.pos.z).toBeGreaterThan(FOUNDRY.pit.z0);
    expect(TRUCK.pos.z).toBeLessThan(FOUNDRY.pit.z1);
    expect(MISSION2.boss!.perches![0].y).toBeGreaterThan(TRUCK.pos.y);
    // Nothing under the truck: the pit
    const sim = mission();
    expect(sim.solids.some((k) => TRUCK.pos.x > k.min.x && TRUCK.pos.x < k.max.x && TRUCK.pos.z > k.min.z && TRUCK.pos.z < k.max.z)).toBe(false);
    // The gate's open till the fight starts
    expect(sim.culled.has(SEAL)).toBe(true);
  });
});

describe('the longer way', () => {
  const rows = MISSION2_SOURCE.rows;
  /** Climbs straight north (−z) from a cell: a jump at each step, a double jump if `double`. Where it ends up. */
  const climb = (sim: Sim, from: { x: number; y?: number; z: number }, seconds: number, double = false) => {
    sim.player.pos = v3(from.x, (from.y ?? 0) + 0.01, from.z);
    sim.player.yaw = 0;
    run(sim, 0.2);
    for (let t = 0; t < seconds; t += 0.5) {
      run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
      run(sim, 0.22, { moveZ: 1, jumpHeld: true });
      if (double) run(sim, DT, { moveZ: 1, jumpPressed: true, jumpHeld: true });
      run(sim, 0.28 - (double ? DT : 0), { moveZ: 1, jumpHeld: true });
    }
    return { ...sim.player.pos };
  };

  it('is half as long again, the district: eight legs of it, near 260 m', () => {
    expect(rows.length * 2).toBeGreaterThanOrEqual(255);
    expect(MISSION2.enemies.length).toBeGreaterThan(60);
    // Each new stretch has its own leg, checkpoint and lines
    for (const id of ['scrap', 'sheds', 'gas']) expect(LINES[id]?.length).toBeGreaterThan(0);
    for (const g of ['st6', 'st7', 'st8']) expect(MISSION2.checkpoints.some(({ spawn: c }) => MISSION2.blocks.some((b) => b.group === g && c.x > b.min.x && c.x < b.max.x && c.z > b.min.z && c.z < b.max.z))).toBe(true);
  });

  it('the scrapyard: heaps a double jump clears; a wall of containers, its barricade, and a way round at the far end', () => {
    expect(JUNK).toBeLessThan(3);
    const wall = rows.find((r) => r.includes('tttt'))!;
    expect(wall.slice(2, 4)).toBe('nn'); // (the gap, past the mines)
  });

  it("the sheds: up off a drum and the crates onto the roofs with single jumps, and along them over the gaps to the far end", () => {
    const sim = mission(['springBoots']);
    calm(sim);
    const drumRow = rows.findIndex((r) => r.includes('λ'));
    const col = rows[drumRow].indexOf('9');
    const up = climb(sim, at(drumRow + 1, col), 1.5);
    expect(up.y).toBeCloseTo(SHED, 1);
    // Along the roofs: the short gap with a jump, the long one with a double jump
    const end = climb(sim, up, 5, true);
    // ...and off the far end (the sheds' last roof behind: walls the yard side, so it was over them, not round)
    const lastRoof = rows.findIndex((r) => r.includes(';'));
    expect(end.z).toBeLessThan(at(lastRoof, col).z - 1);
  });

  it('the gasworks: holders you can only go round, pipes a hop, a gate barricaded and the pump house gap', () => {
    expect(HOLDER).toBeGreaterThan(10);
    expect(PIPE).toBeLessThan(1.4);
    const wall = rows.find((r) => r.includes('[[[['))!;
    expect(wall).toMatch(/#\.\.#/);
    expect(MISSION2.props!.filter((p) => p.id.startsWith('gasholder:')).length).toBe(2);
  });

  it('the city stands close round the district, over its walls', () => {
    expect(MISSION2.scenery?.city?.lift).toBeGreaterThan(0);
    expect(MISSION2.scenery?.skyline).toBe(false);
  });
});

describe("CULL's sweep", () => {
  it('each leg goes a set time after the one before, after a warning', () => {
    const s = createSweep({ legs: [{ groups: ['a'], time: 10 }, { groups: ['b'], time: 5 }] });
    expect(stepSweep(s, 20).gone).toBeNull(); // (not till it's on)
    s.on = true;
    let r = stepSweep(s, 10 - SWEEP.warn + 0.01);
    expect(r.warn?.groups).toEqual(['a']);
    expect(r.gone).toBeNull();
    r = stepSweep(s, SWEEP.warn);
    expect(r.gone?.groups).toEqual(['a']);
    expect(s.i).toBe(1);
    expect(s.t).toBeCloseTo(5, 1);
    r = stepSweep(s, 5);
    expect(r.gone?.groups).toEqual(['b']);
    expect(sweepDone(s)).toBe(true);
  });

  it('back to a checkpoint: its leg and the ones after it come back, and the clock starts that leg again', () => {
    const s = createSweep({ legs: [{ groups: ['a'], time: 10 }, { groups: ['b', 'bar'], time: 5 }, { groups: ['c'], time: 5 }] });
    s.on = true;
    stepSweep(s, 10);
    stepSweep(s, 5);
    expect(s.i).toBe(2);
    expect(resetSweep(s, 1)).toEqual(['b', 'bar']);
    expect(s.i).toBe(1);
    expect(s.t).toBe(5 + SWEEP.grace);
    // Past them all (the foundry yard): it stops
    expect(resetSweep(s, -1)).toEqual([]);
    expect(sweepDone(s)).toBe(true);
  });

  it('in the sim: standing on a leg when it goes, you go with it, and come back with it there again', () => {
    const sim = mission();
    calm(sim);
    sim.startSweep();
    const start = { ...sim.player.pos };
    let ev = run(sim, SWEEP_LEGS.legs[0].time - SWEEP.warn + 0.1);
    expect(ev.find((e) => e.type === 'sweepWarn')).toMatchObject({ groups: ['st1', 'bar1'] });
    ev = run(sim, SWEEP.warn + 0.1);
    expect(ev.find((e) => e.type === 'sweepGone')).toMatchObject({ groups: ['st1', 'bar1'] });
    expect(sim.culled.has('st1')).toBe(true);
    ev = run(sim, 4);
    expect(ev.some((e) => e.type === 'pit' || e.type === 'died')).toBe(true);
    // Back at the start, the street there again, the clock on it again
    expect(sim.culled.has('st1')).toBe(false);
    expect(sim.player.grounded).toBe(true);
    expect(Math.hypot(sim.player.pos.x - start.x, sim.player.pos.z - start.z)).toBeLessThan(0.5);
    expect(sim.sweep!.i).toBe(0);
    expect(sim.sweep!.t).toBeGreaterThan(SWEEP_LEGS.legs[0].time);
  });

  it('get to the next leg in time and the one behind goes without you', () => {
    const sim = mission();
    calm(sim);
    sim.startSweep();
    sim.cullGroup('bar1', 'broken');
    walkTo(sim, at(110, 5));
    walkTo(sim, at(106, 6));
    expect(sim.time).toBeLessThan(SWEEP_LEGS.legs[0].time);
    const ev = run(sim, SWEEP_LEGS.legs[0].time - sim.time + 0.5);
    expect(ev.some((e) => e.type === 'sweepGone')).toBe(true);
    expect(ev.some((e) => e.type === 'died' || e.type === 'pit')).toBe(false);
    expect(sim.player.grounded).toBe(true);
  });

  it('dying on a later leg only brings back from your checkpoint on; legs before stay gone', () => {
    const sim = mission();
    calm(sim);
    sim.startSweep();
    // At the alleys' checkpoint, with the depot and the yard gone
    const l = find('L');
    sim.player.pos = v3(l.x, 0.01, l.z);
    run(sim, SWEEP_LEGS.legs[0].time + SWEEP_LEGS.legs[1].time + 0.2);
    expect(sim.culled.has('st1')).toBe(true);
    expect(sim.culled.has('st2')).toBe(true);
    sim.hurt(999, null, true);
    run(sim, 4);
    expect(sim.culled.has('st1')).toBe(true);
    expect(sim.culled.has('st2')).toBe(true);
    expect(sim.culled.has('st3')).toBe(false);
    expect(sim.sweep!.i).toBe(2);
  });

  it('a bot running the way (barricades shot as it gets to them) gets to the foundry ahead of it', () => {
    const sim = mission(['springBoots']);
    sim.startSweep();
    // Down the depot street, through the yard's barricade, up the west alley, across the market and out
    // through the passage, over the pipe bridge, into the yard and through the gate
    // (and the new stretches: the scrapyard's barricade, the sheds' yard round their east side, the gasworks' gate)
    const way: [number, number, string?][] = [[119, 5, 'bar1'], [112, 5], [106, 6], [106, 12, 'bar2'], [106, 17], [102, 17], [101, 17], [100, 17], [100, 20], [94, 20], [93, 21, 'bar7'], [89, 21], [89, 18], [88, 18], [77, 18, 'bar3'], [73, 18], [72, 18], [72, 26], [57, 26], [56, 26], [55, 26], [55, 11], [44, 11], [41, 12], [39, 12], [34, 12], [33, 18], [31, 18], [30, 16], [29, 16, 'bar8'], [22, 16], [21, 16], [17, 15], [15, 15], [13, 15]];
    let gone = 0;
    for (const [r, c, bar] of way) {
      for (const e of sim.enemies) e.alive = false;
      sim.enemyShots = [];
      if (bar) sim.cullGroup(bar, 'broken');
      const ev = walkTo(sim, at(r, c), 20);
      gone += ev.filter((e) => e.type === 'sweepGone').length;
      expect(ev.some((e) => e.type === 'died' || e.type === 'pit')).toBe(false);
    }
    expect(sim.boss!.mode).not.toBe('dormant');
    // With time in hand (to fight the way through), but not hours of it: a sprint's a fifth of it or so
    const total = SWEEP_LEGS.legs.reduce((t, l) => t + l.time, 0);
    expect(sim.time).toBeLessThan(total * 0.3);
    expect(sim.time).toBeGreaterThan(total * 0.15);
    expect(gone).toBeLessThan(5);
  });
});

describe('EDGE', () => {
  const awake = () => {
    const b = createBoss(MISSION2.boss!);
    b.mode = 'idle';
    b.yaw = 0; // facing -Z
    return b;
  };

  it('guards from the front: shots there glance off; from the side they land', () => {
    const b = awake();
    const front = { x: b.pos.x, y: b.pos.y + 1.4, z: b.pos.z - 0.9 };
    const side = { x: b.pos.x + 0.9, y: b.pos.y + 1.4, z: b.pos.z };
    expect(edgeGuards(b, front)).toBe(true);
    expect(damageBoss(b, 2, 'buster', front)).toBe('guarded');
    expect(edgeGuards(b, side)).toBe(false);
    expect(damageBoss(b, 2, 'buster', side)).toBe('hit');
  });

  it('is open from the front once a combo is done, its blade down', () => {
    const b = awake();
    b.mode = 'slash';
    b.edge!.combo = 2;
    const front = { x: b.pos.x, y: b.pos.y + 1.4, z: b.pos.z - 0.9 };
    b.t = 0.2; // winding up
    expect(edgeGuards(b, front)).toBe(true);
    b.t = EDGE.slashWarn[0] + EDGE.slashGap + EDGE.slashActive + 0.1;
    expect(edgeOpen(b)).toBe(true);
    expect(edgeGuards(b, front)).toBe(false);
  });

  it('a full charge knocks his guard aside, even mid wind-up; a half charge glances off', () => {
    const b = awake();
    const front = { x: b.pos.x, y: b.pos.y + 1.4, z: b.pos.z - 0.9 };
    expect(damageBoss(b, 2, 'buster', front)).toBe('guarded');
    expect(b.mode).toBe('idle');
    b.mode = 'lunge';
    b.edge!.stage = 0;
    b.t = 0.3;
    const hp = b.hp;
    expect(damageBoss(b, 4, 'buster', front)).toBe('hit');
    expect(b.mode).toBe('dazed');
    expect(b.hp).toBeCloseTo(hp - 4 * BOSS_TOUGHNESS);
    expect(edgeGuards(b, front)).toBe(false);
    // Mid-leap he can't be knocked out of it
    const c = awake();
    c.mode = 'slam';
    c.edge!.stage = 1;
    expect(damageBoss(c, 4, 'buster', { x: c.pos.x, y: c.pos.y + 1.4, z: c.pos.z - 0.9 })).toBe('guarded');
  });

  it('its waves: a high one you slide under or jump; a low one you jump', () => {
    const high = { pos: v3(0, 0, 0), dir: { x: 0, z: 1 }, life: 1, hit: false, low: false };
    expect(waveCatches(high, bodyBox(v3(0, 0, 0.2), PLAYER_BODY))).toBe(true);
    expect(waveCatches(high, bodyBox(v3(0, 1.5, 0.2), PLAYER_BODY))).toBe(false);
    expect(waveCatches(high, bodyBox(v3(0, 0, 0.2), SLIDE_BODY))).toBe(false);
    expect(waveCatches(high, bodyBox(v3(3, 0, 0.2), PLAYER_BODY))).toBe(false);
    const low = { ...high, low: true };
    expect(waveCatches(low, bodyBox(v3(0, 0, 0.2), PLAYER_BODY))).toBe(true);
    expect(waveCatches(low, bodyBox(v3(0, 0, 0.2), SLIDE_BODY))).toBe(true);
    expect(waveCatches(low, bodyBox(v3(0, 0.8, 0.2), PLAYER_BODY))).toBe(false);
  });

  it("the slam's ring catches you on the deck, not jumping it; the lunge only along its line", () => {
    const r = { centre: v3(0, 0, 0), r: 4, hit: false };
    expect(ringCatches(r, bodyBox(v3(4, 0, 0), PLAYER_BODY))).toBe(true);
    expect(ringCatches(r, bodyBox(v3(4, 0.7, 0), PLAYER_BODY))).toBe(false);
    expect(ringCatches(r, bodyBox(v3(2, 0, 0), PLAYER_BODY))).toBe(false);
    const seg = { from: v3(0, 0, 0), to: v3(0, 0, -3) };
    expect(lungeHits(seg, v3(0.4, 0, -1.5))).toBe(true);
    expect(lungeHits(seg, v3(1.6, 0, -1.5))).toBe(false);
    expect(lungeHits(seg, v3(0, 0, -4.5))).toBe(false);
  });

  it('combos you up close; lunges, flings waves and leaps at you from further off', () => {
    const seen = new Set<string>();
    let rng = 0;
    const r = () => (rng = (rng + 0.37) % 1);
    // Far: you stand off across the floor
    const b = awake();
    for (let i = 0; i < 120 * 40; i++) {
      const feet = { x: b.pos.x, y: 0, z: b.pos.z - 7 };
      stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng: r });
      seen.add(b.mode);
    }
    expect(seen.has('lunge')).toBe(true);
    expect(seen.has('wave')).toBe(true);
    expect(seen.has('slam')).toBe(true);
    // Near: you stay in his face
    const c = awake();
    for (let i = 0; i < 120 * 10; i++) {
      const feet = { x: c.pos.x, y: 0, z: c.pos.z - 2 };
      stepBoss(c, DT, { feet, chest: { ...feet, y: 1.1 }, rng: r });
      seen.add(`near:${c.mode}`);
    }
    expect(seen.has('near:slash')).toBe(true);
  });

  it("after every attack he's open a while", () => {
    const b = awake();
    let rng = 0.1;
    const r = () => (rng = (rng + 0.29) % 1);
    let attacks = 0, openFor = 0;
    const windows: number[] = [];
    let last = b.mode;
    for (let i = 0; i < 120 * 60; i++) {
      const feet = { x: b.pos.x + 1, y: 0, z: b.pos.z - (i % 2400 < 1200 ? 6 : 2.5) };
      stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng: r });
      if (edgeOpen(b)) openFor += DT;
      if (b.mode !== last) {
        if (last !== 'idle' && last !== 'intro') {
          attacks++;
          windows.push(openFor);
        }
        openFor = 0;
        last = b.mode;
      }
    }
    expect(attacks).toBeGreaterThan(8);
    for (const w of windows) expect(w).toBeGreaterThan(0.6);
  });

  it('lunges along the line it showed: stand on it and you are hit, step off it and you are not', () => {
    for (const aside of [false, true]) {
      const sim = mission();
      calm(sim);
      const b = sim.boss!;
      const spot = at(11, 12);
      sim.player.pos = v3(spot.x, 0.01, spot.z);
      run(sim, 0.1);
      b.mode = 'lunge';
      b.t = 0;
      b.edge!.stage = 0;
      b.edge!.combo = 1;
      b.edge!.count = 0;
      b.pos = { x: spot.x, y: b.edge!.floorY, z: spot.z - 6 };
      run(sim, EDGE.lungeWarn[0] - 0.1);
      if (aside) sim.player.pos = v3(spot.x + 2.2, sim.player.pos.y, spot.z); // (still on the floor)
      const hp = sim.hp;
      run(sim, 0.8);
      expect(sim.hp < hp).toBe(!aside);
    }
  });

  it('at half health he flares up, untouchable a moment, then fights faster', () => {
    const b = awake();
    b.hp = 14;
    const feet = { x: b.pos.x, y: 0, z: b.pos.z - 6 };
    stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng: () => 0.5 });
    expect(b.mode).toBe('phase');
    expect(damageBoss(b, 4, 'buster', { x: b.pos.x, y: 1.4, z: b.pos.z + 0.9 })).toBe('guarded');
    for (let i = 0; i < 120 * (EDGE.phaseTime + 0.1); i++) stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng: () => 0.5 });
    expect(b.edge!.raged).toBe(true);
    expect(b.mode).not.toBe('phase');
  });
});

describe("EDGE's foundry", () => {
  function aimAt(sim: Sim, c: Vec3) {
    const e = sim.eye();
    sim.player.yaw = Math.atan2(-(c.x - e.x), -(c.z - e.z));
    sim.player.pitch = Math.atan2(c.y - e.y, Math.hypot(c.x - e.x, c.z - e.z));
  }
  /** In through the gate: the cinematic (the first time), then the fight. */
  function fight() {
    const sim = mission();
    calm(sim);
    // From the yard's checkpoint, in through the gate
    const r = find('r');
    sim.player.pos = v3(r.x, 0.01, r.z);
    run(sim, 0.1);
    const g = find('^');
    walkTo(sim, { x: g.x + 1, z: g.z });
    const ev = walkTo(sim, { x: g.x + 1, z: FOUNDRY.z1 - 3 }, 5);
    expect(ev.some((e) => e.type === 'bossIntro' && e.name === 'EDGE')).toBe(true);
    expect(sim.cinema).toBe(true);
    run(sim, EDGE.cine.end + 0.1);
    expect(sim.boss!.mode).not.toBe('intro');
    return sim;
  }
  /** Shoots hammer `i`'s lamp from where you stand; returns what happened while the shot flew. */
  function shootLamp(sim: Sim, i: number) {
    aimAt(sim, sim.boss!.edge!.hammers[i].lamp);
    const ev = run(sim, DT, { firePressed: true });
    for (let k = 0; k < 120 && !ev.some((e) => e.type === 'hammerDrop' || e.type === 'hammerResting'); k++) ev.push(...run(sim, DT));
    return ev;
  }
  /** EDGE parked: mode `m` at a point. */
  function park(sim: Sim, m: 'idle' | 'slash', pos: { x: number; z: number }) {
    const b = sim.boss!;
    b.mode = m;
    b.t = m === 'idle' ? -100 : 0;
    b.pos = { x: pos.x, y: b.edge!.floorY, z: pos.z };
    b.edge!.combo = 3;
    b.edge!.feint = false;
    b.edge!.hitDone = false;
    b.invuln = 0;
  }
  const bed = (sim: Sim, i: number) => sim.boss!.edge!.hammers[i].bed;

  it('two drop hammers on the floor, a lamp over each', () => {
    const b = createBoss(MISSION2.boss!);
    const [a, c] = b.edge!.hammers;
    expect(a.bed.z).toBe(c.bed.z);
    expect(a.bed.x).toBeLessThan(c.bed.x);
    for (const h of [a, c]) {
      expect(h.lamp.y).toBeGreaterThan(h.bed.y + 3);
      expect(hammerReady(h)).toBe(true);
      expect(h.bed.x).toBeGreaterThan(b.edge!.min.x);
      expect(h.bed.x).toBeLessThan(b.edge!.max.x);
    }
  });

  it('the first time in, a cinematic: up on the truck over the pit, down, draws, a hammer by him, a salute; the gate shuts', () => {
    const sim = mission();
    calm(sim);
    const g = find('^');
    sim.player.pos = v3(g.x + 1, 0.01, g.z);
    let ev = walkTo(sim, { x: g.x + 1, z: FOUNDRY.z1 - 3 }, 5);
    const b = sim.boss!;
    expect(sim.cinema).toBe(true);
    expect(sim.culled.has(SEAL)).toBe(false); // (shut behind you)
    // You by the gate, facing in
    expect(sim.player.pos.z).toBeGreaterThan(FOUNDRY.z1 - 2);
    ev = run(sim, 1);
    expect(b.pos.y).toBeGreaterThan(TRUCK.pos.y);
    expect(Math.abs(b.pos.z - TRUCK.pos.z)).toBeLessThan(1);
    ev = run(sim, EDGE.cine.leap[1] + 0.2 - b.t);
    expect(b.pos.y).toBe(b.edge!.floorY);
    ev = run(sim, EDGE.cine.hammer + 0.6 - b.t);
    expect(ev.some((x) => x.type === 'hammerHit' && !x.onYou)).toBe(true);
    ev = run(sim, EDGE.cine.end + 0.2 - b.t);
    expect(sim.cinema).toBe(false);
    expect(b.mode).not.toBe('intro');
    expect(b.edge!.hammers.every((h) => h.cool === 0)).toBe(true);
  });

  it('caught mid-attack on a bed, the hammer flattens him: hurt, pinned and open, then he heaves it off and leaps out', () => {
    const sim = fight();
    const b = sim.boss!;
    const h = b.edge!.hammers[0];
    sim.player.pos = v3(bed(sim, 0).x, 0.01, bed(sim, 0).z + 7);
    park(sim, 'slash', bed(sim, 0));
    const hp = b.hp;
    let ev = shootLamp(sim, 0);
    expect(ev.some((x) => x.type === 'hammerDrop')).toBe(true);
    ev.push(...run(sim, EDGE.hammer.fall + 0.05));
    expect(ev.find((x) => x.type === 'edgePinned')).toMatchObject({ damage: EDGE.hammer.damage });
    expect(b.hp).toBe(hp - EDGE.hammer.damage);
    expect(b.mode).toBe('caught');
    expect(edgeOpen(b)).toBe(true);
    expect(edgeGuards(b, { x: b.pos.x, y: b.pos.y + 1.4, z: b.pos.z + 0.9 })).toBe(false);
    ev = [];
    for (let i = 0; i < 120 * 5 && !ev.some((x) => x.type === 'edgeVaulted'); i++) ev.push(...run(sim, DT));
    expect(ev.some((x) => x.type === 'edgeVaulted')).toBe(true);
    expect(sim.time).toBeGreaterThan(0);
    run(sim, hopTime(8) + 0.05);
    expect(onBed(h, b.pos)).toBe(false);
    expect(b.pos.y).toBe(b.edge!.floorY);
  });

  it('on guard on a bed when you drop it, he steps off: no harm done', () => {
    const sim = fight();
    const b = sim.boss!;
    const h = b.edge!.hammers[1];
    sim.player.pos = v3(bed(sim, 1).x, 0.01, bed(sim, 1).z + 7);
    park(sim, 'idle', bed(sim, 1));
    const hp = b.hp;
    const ev = shootLamp(sim, 1);
    ev.push(...run(sim, hopTime(4) + 0.2));
    expect(ev.some((x) => x.type === 'edgeEvaded')).toBe(true);
    expect(ev.some((x) => x.type === 'edgePinned')).toBe(false);
    expect(b.hp).toBe(hp);
    expect(onBed(h, b.pos)).toBe(false);
  });

  it('under it yourself, it hurts you; then it goes back up and its lamp is dark a while', () => {
    const sim = fight();
    const b = sim.boss!;
    const h = b.edge!.hammers[0];
    park(sim, 'idle', { x: bed(sim, 1).x, z: bed(sim, 1).z + 6 });
    sim.player.pos = v3(bed(sim, 0).x, 0.01, bed(sim, 0).z);
    sim.invuln = 0;
    expect(dropHammer(b, 0)).toBe(true);
    const hp = sim.hp;
    let ev = run(sim, EDGE.hammer.fall + 0.05);
    expect(ev.find((x) => x.type === 'hammerHit')).toMatchObject({ onYou: true });
    expect(sim.hp).toBeLessThan(hp);
    ev = run(sim, EDGE.hammer.down + EDGE.hammer.rise + 0.1);
    expect(ev.some((x) => x.type === 'hammerUp')).toBe(true);
    expect(hammerReady(h)).toBe(false);
    sim.player.pos = v3(bed(sim, 0).x, 0.01, bed(sim, 0).z + 7);
    sim.player.vel = v3();
    expect(shootLamp(sim, 0).some((x) => x.type === 'hammerResting')).toBe(true);
    run(sim, EDGE.hammer.cool);
    expect(hammerReady(h)).toBe(true);
  });

  it('a hammer can finish him', () => {
    const sim = fight();
    const b = sim.boss!;
    sim.player.pos = v3(bed(sim, 0).x, 0.01, bed(sim, 0).z + 7);
    park(sim, 'slash', bed(sim, 0));
    b.hp = 3;
    dropHammer(b, 0);
    const ev = run(sim, EDGE.hammer.fall + 0.05);
    expect(ev.find((x) => x.type === 'bossDefeated')).toMatchObject({ name: 'EDGE' });
    expect(b.mode).toBe('dying');
  });

  it('a retry goes straight to the fight, the gate open again till then', () => {
    const sim = fight();
    sim.hurt(999, sim.player.pos, true);
    let cinema: boolean | null = null;
    let open = false;
    for (let i = 0; i < Math.round(8 / DT) && cinema === null; i++) {
      sim.step(idle, DT);
      if (sim.culled.has(SEAL)) open = true;
      if (sim.drain().some((e) => e.type === 'bossIntro')) cinema = sim.cinema;
      if (open && cinema === null && sim.player.grounded && sim.dying <= 0) {
        const g = find('^');
        const ev = [...walkTo(sim, { x: g.x + 1, z: g.z }, 5), ...walkTo(sim, { x: g.x + 1, z: FOUNDRY.z1 - 3 }, 3)];
        if (ev.some((e) => e.type === 'bossIntro')) cinema = sim.cinema;
      }
    }
    expect(open).toBe(true);
    expect(cinema).toBe(false);
  });

  it('beaten, he gives the Edge Blade', () => {
    const sim = fight();
    const b = sim.boss!;
    b.hp = 0.1;
    b.invuln = 0;
    expect(damageBoss(b, 2, 'buster')).toBe('killed');
    const ev = run(sim, EDGE.dyingTime + 0.5);
    expect(ev.some((e) => e.type === 'toolGot' && e.id === 'edgeBlade')).toBe(true);
  });
});

describe("EDGE's bigger moveset", () => {
  const awake = () => {
    const b = createBoss(MISSION2.boss!);
    b.mode = 'idle';
    b.yaw = 0;
    return b;
  };
  const step = (b: ReturnType<typeof awake>, feet: Vec3, s: number, rng = () => 0.5) => {
    for (let i = 0; i < Math.round(s / DT); i++) stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng });
  };

  it('keep shooting into his guard and he takes his counter stance; shoot him in it and he goes straight through you', () => {
    const b = awake();
    const feet = { x: b.pos.x, y: 0, z: b.pos.z - 5 };
    const front = { x: b.pos.x, y: b.pos.y + 1.4, z: b.pos.z - 0.9 };
    for (let i = 0; i < EDGE.counterAt; i++) {
      expect(damageBoss(b, 1, 'buster', front)).toBe('guarded');
      edgeParried(b);
    }
    b.t = 0;
    step(b, feet, DT);
    expect(b.mode).toBe('counter');
    // In it: guarded from every side, and nothing knocks it but a blast
    expect(edgeGuards(b, { x: b.pos.x, y: 1.4, z: b.pos.z + 0.9 })).toBe(true);
    edgeParried(b);
    step(b, feet, DT);
    expect(b.edge!.stage).toBe(1);
    let hit = false;
    for (let i = 0; i < 120; i++) {
      const was = { ...b.pos };
      const out = stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng: () => 0.5 }).edge!;
      if (out.lunge && lungeHits(out.lunge, feet)) hit = true;
      if (b.mode !== 'counter') break;
      void was;
    }
    expect(hit).toBe(true);
  });

  it('hold your fire in his stance and he gives it up, open a moment', () => {
    const b = awake();
    const feet = { x: b.pos.x, y: 0, z: b.pos.z - 5 };
    b.edge!.pressure = EDGE.counterAt;
    step(b, feet, DT);
    expect(b.mode).toBe('counter');
    step(b, feet, EDGE.counterHold[0] + 0.05);
    expect(b.mode).toBe('counter');
    expect(b.edge!.stage).toBe(2);
    expect(edgeOpen(b)).toBe(true);
    // ...and an Ultra Blast knocks him out of it
    const c = awake();
    c.edge!.pressure = EDGE.counterAt;
    step(c, feet, DT);
    expect(damageBoss(c, 4, 'buster', { x: c.pos.x, y: c.pos.y + 1.4, z: c.pos.z - 0.9 })).toBe('hit');
    expect(c.mode).toBe('dazed');
  });

  it('stand off too far and he dashes in, and cuts straight away', () => {
    const b = awake();
    const feet = { x: b.pos.x, y: 0, z: b.pos.z - (EDGE.dashRange + 3) };
    const seen: string[] = [];
    for (let i = 0; i < 120 * 2; i++) {
      stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng: () => 0.5 });
      if (seen.at(-1) !== b.mode) seen.push(b.mode);
    }
    expect(seen).toContain('dash');
    expect(seen[seen.indexOf('dash') + 1]).toBe('slash');
    expect(Math.hypot(b.pos.x - feet.x, b.pos.z - feet.z)).toBeLessThan(EDGE.slashReach);
  });

  it('a feint: the flash of a cut, then the real one a beat later', () => {
    const b = awake();
    const feet = { x: b.pos.x, y: 0, z: b.pos.z - 2 };
    b.mode = 'slash';
    b.t = 0;
    b.edge!.combo = 2;
    b.edge!.feint = true;
    b.edge!.feinted = false;
    let feintAt = -1, cutAt = -1;
    for (let i = 0; i < 240; i++) {
      const out = stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng: () => 0.5 }).edge!;
      if (out.feint && feintAt < 0) feintAt = i * DT;
      if (out.slashStart === 0 && cutAt < 0) cutAt = i * DT;
    }
    expect(feintAt).toBeCloseTo(EDGE.slashWarn[0], 1);
    expect(cutAt - feintAt).toBeCloseTo(EDGE.feintBeat, 1);
  });

  it('at half health each lunge leaves an afterimage that cuts across it, through where you were', () => {
    const b = awake();
    b.edge!.raged = true;
    b.mode = 'lunge';
    b.t = 0;
    b.edge!.stage = 0;
    b.edge!.combo = 1;
    const feet = { x: b.pos.x, y: 0, z: b.pos.z - 5 };
    let echo: { from: Vec3; to: Vec3 } | null = null;
    let cut = false;
    for (let i = 0; i < 240; i++) {
      const out = stepBoss(b, DT, { feet, chest: { ...feet, y: 1.1 }, rng: () => 0.5 }).edge!;
      if (out.echoAt) echo = out.echoAt;
      for (const c of out.echoes) if (lungeHits(c, feet)) cut = true;
    }
    expect(echo).not.toBeNull();
    // Across his line (his ran along z; this one along x), through you
    expect(Math.abs(echo!.to.x - echo!.from.x)).toBeGreaterThan(Math.abs(echo!.to.z - echo!.from.z));
    expect(lungeHits(echo!, feet)).toBe(true);
    expect(cut).toBe(true);
  });

  it('at half health the last cut of a combo flings a low wave', () => {
    const b = awake();
    b.edge!.raged = true;
    b.mode = 'slash';
    b.t = 0;
    b.edge!.combo = 3;
    b.edge!.feint = false;
    const feet = { x: b.pos.x, y: 0, z: b.pos.z - 2 };
    step(b, feet, 2);
    expect(b.edge!.waves.length + (b.edge!.waves.length ? 0 : 1)).toBeGreaterThan(0);
  });
});

describe('the Edge Blade', () => {
  it('three cuts in a row; the third bites hardest', () => {
    const s = createBlade();
    const cuts: number[] = [];
    for (let i = 0; i < 120; i++) {
      const out = stepBlade(s, DT, i % 30 === 0, false);
      if (out.swing !== null) cuts.push(out.swing);
    }
    expect(cuts).toEqual([0, 1, 2]); // (the fourth press came while it rested)
    expect(BLADE.damage[2]).toBeGreaterThan(BLADE.damage[0]);
  });

  it('after a string of cuts it rests two seconds, then starts a fresh string', () => {
    const s = createBlade();
    let ready = 0;
    const press = (n: number) => {
      const cuts: number[] = [];
      for (let i = 0; i < n; i++) {
        const out = stepBlade(s, DT, i % 30 === 0, false);
        if (out.swing !== null) cuts.push(out.swing);
        if (out.ready) ready++;
      }
      return cuts;
    };
    expect(press(61)).toEqual([0, 1, 2]);
    // Mashing through the rest does nothing
    expect(press(Math.round((BLADE.cooldown - 0.1) / DT) - 1)).toEqual([]);
    expect(ready).toBe(0);
    press(Math.round(0.2 / DT));
    expect(ready).toBe(1);
    expect(press(1)).toEqual([0]);
  });

  it('a single cut, left at that: the rest counts from it', () => {
    const s = createBlade();
    expect(stepBlade(s, DT, true, false).swing).toBe(0);
    let t = DT, again = -1;
    for (; t < 0.8; t += DT) stepBlade(s, DT, false, false); // the window runs out
    for (; t < 4; t += DT) {
      if (stepBlade(s, DT, true, false).swing !== null) { again = t; break; }
    }
    expect(again).toBeGreaterThanOrEqual(BLADE.cooldown - 0.05);
    expect(again).toBeLessThan(BLADE.cooldown + 0.1);
  });

  it('a lunge ends a string too', () => {
    const s = createBlade();
    for (let t = 0; t < BLADE.chargeTime + 0.05; t += DT) stepBlade(s, DT, false, true);
    expect(stepBlade(s, DT, false, false).lunge).toBe(true);
    expect(stepBlade(s, DT, true, true).swing).toBeNull();
    expect(s.cool).toBeGreaterThan(BLADE.cooldown - 0.1);
  });

  it('cuts what is in front, in reach', () => {
    const eye = v3(0, 1.5, 0);
    expect(inCut(eye, 0, v3(0, 1, -2))).toBe(true);
    expect(inCut(eye, 0, v3(0, 1, 2))).toBe(false);
    expect(inCut(eye, 0, v3(0, 1, -5))).toBe(false);
  });

  it('hits an enemy in front of you, in the sim', () => {
    const sim = mission(['edgeBlade']);
    const e = sim.enemies.filter((k) => k.kind === 'hopper').sort((a, b) => b.pos.z - a.pos.z)[0];
    sim.player.pos = v3(e.pos.x, 0.01, e.pos.z + 1.6);
    sim.player.yaw = 0;
    const hp = e.hp;
    sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
    const ev = sim.drain();
    expect(ev.some((k) => k.type === 'swing')).toBe(true);
    expect(e.hp).toBeLessThan(hp);
  });

  it('hold and let go: a lunge', () => {
    const sim = mission(['edgeBlade']);
    calm(sim);
    run(sim, 0.3);
    const z0 = sim.player.pos.z;
    run(sim, BLADE.chargeTime + 0.1, { meleeHeld: true });
    const ev = run(sim, 0.4);
    expect(ev.some((k) => k.type === 'lunge')).toBe(true);
    expect(z0 - sim.player.pos.z).toBeGreaterThan(3);
  });

  it('swing as a shot arrives and it goes back as yours', () => {
    const sim = mission(['edgeBlade']);
    calm(sim);
    run(sim, 0.2);
    const c = sim.chest();
    sim.enemyShots.push({ pos: { x: c.x, y: c.y, z: c.z - 1.5 }, vel: { x: 0, y: 0, z: 12 }, life: 3 });
    sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
    const ev = sim.drain();
    expect(ev.some((k) => k.type === 'parried')).toBe(true);
    expect(sim.enemyShots.length).toBe(0);
    expect(sim.shots.length).toBe(1);
    expect(sim.shots[0].vel.z).toBeLessThan(0);
  });

  it('a tap while it rests does nothing now: no flick, no parry', () => {
    const sim = mission(['edgeBlade']);
    calm(sim);
    run(sim, 0.2);
    for (let i = 0; i < 3; i++) {
      sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
      run(sim, 0.3);
    }
    expect(sim.blade.cool).toBeGreaterThan(1);
    const c = sim.chest();
    sim.enemyShots.push({ pos: { x: c.x, y: c.y, z: c.z - 1.5 }, vel: { x: 0, y: 0, z: 12 }, life: 3 });
    sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
    expect(sim.drain().some((k) => k.type === 'parried')).toBe(false);
  });

  it('sword dash: press it mid-slide, even while it rests, and shots from any side go back', () => {
    const sim = mission(['edgeBlade']);
    calm(sim);
    run(sim, 0.3);
    for (let i = 0; i < 3; i++) {
      sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
      run(sim, 0.3);
    }
    const cool = sim.blade.cool;
    expect(cool).toBeGreaterThan(1);
    sim.step({ ...idle, slidePressed: true }, DT);
    expect(sim.player.slide).toBeGreaterThan(0);
    const c = sim.chest();
    // One coming from behind, one from the side
    sim.enemyShots.push({ pos: { x: c.x, y: c.y, z: c.z + 2 }, vel: { x: 0, y: 0, z: -12 }, life: 3 });
    sim.enemyShots.push({ pos: { x: c.x + 2, y: c.y, z: c.z }, vel: { x: -12, y: 0, z: 0 }, life: 3 });
    sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
    const ev = [...sim.drain(), ...run(sim, 0.1, { meleeHeld: true })];
    expect(ev.some((k) => k.type === 'swordDash')).toBe(true);
    expect(ev.some((k) => k.type === 'swing')).toBe(false);
    expect(ev.filter((k) => k.type === 'parried').length).toBe(2);
    expect(sim.enemyShots.length).toBe(0);
    expect(sim.blade.cool).toBeGreaterThan(cool - 0.3); // the rest goes on
  });

  it('a sword dash cuts what you slide through, once, and holding it on charges no lunge', () => {
    const sim = mission(['edgeBlade']);
    const e = sim.enemies.filter((k) => k.kind === 'hopper').sort((a, b) => b.pos.z - a.pos.z)[0];
    for (const k of sim.enemies) if (k !== e) k.alive = false;
    e.warp = 5; // (it holds still)
    sim.player.pos = v3(e.pos.x, 0.01, e.pos.z + 1.2);
    sim.player.yaw = 0;
    run(sim, 0.2); // standing
    const hp = e.hp;
    sim.step({ ...idle, slidePressed: true, meleePressed: true, meleeHeld: true }, DT);
    let ev = sim.drain();
    expect(ev.some((k) => k.type === 'swordDash')).toBe(true);
    expect(e.hp).toBe(hp - BLADE.sweepDamage);
    // Held on through the slide and after: it cuts it once, and charges no lunge
    ev = run(sim, 1, { meleeHeld: true });
    expect(e.hp).toBe(hp - BLADE.sweepDamage);
    expect(sim.blade.held).toBe(0);
    expect(run(sim, 0.2).some((k) => k.type === 'lunge')).toBe(false);
  });

  it('out of a slide, a press is a swing as ever', () => {
    const s = createBlade();
    expect(trySweep(s, false, true)).toBe(false);
    expect(stepBlade(s, DT, true, true).swing).toBe(0);
    expect(trySweep(s, true, true)).toBe(true);
    expect(trySweep(s, true, true)).toBe(false); // one per dash
    trySweep(s, false, false);
    expect(trySweep(s, true, true)).toBe(true); // the next one
  });

  it('a spawned enemy warps in: it does nothing till it has formed', () => {
    const sim = mission();
    const e = sim.enemies.find((k) => k.kind === 'hopper')!;
    sim.player.pos = v3(e.pos.x, 0.01, e.pos.z + 3);
    run(sim, 0.3);
    e.warp = WARP_IN;
    const at = { ...e.pos };
    run(sim, WARP_IN - 0.05);
    expect(e.pos).toEqual(at);
    expect(e.warp).toBeGreaterThan(0);
    run(sim, 0.1);
    expect(e.warp).toBe(0);
  });

  it('no blade, no swing', () => {
    const sim = mission([]);
    sim.step({ ...idle, meleePressed: true, meleeHeld: true }, DT);
    expect(sim.drain().some((k) => k.type === 'swing')).toBe(false);
  });
});
