// The night line (round 176; bigger in round 179): a grind run across the city, along a route that turns. Hop across
// (and up, and down), jump the low beams, kneel under the high ones, round the crates, off the rails' breaks, out of
// the bombs' way, off an oncoming train's rail, past the sweepers and the lasers, off the culled rails, swing the
// drops; the high line or the low; and a bot that rides it end to end (both ways at the fork).
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { GRIND, planHop, railAt as railPoint, railLength } from '../src/game/grind';
import { TUNING } from '../src/game/player';
import { HAZARD, type RunHazard, laserState, sweepLat } from '../src/game/runHazards';
import { type SimInput, Sim } from '../src/game/sim';
import {
  APRON, CITY, CRATES, CULLS, DROPS, FORK, HAZARDS, HIGH_BEAMS, HOOKS, JUMPS, LANE, LANES, LASER, LASERS, LOW_BEAMS, type Lane,
  NIGHTLINE_LEVEL, RAILS, RAIL_INFO, ROUTE, RUN_MIN, SWEEPS, S_END, TRAINS, laneLat, lanePos, laneY, project, railAt, railOf,
  railsNear,
} from '../src/levels/nightline';
import { RAILYARD } from '../src/story/script';

const DT = 1 / 120;
const TRACE = false;
const LOGS = '/private/tmp/claude-501/s/798454238999/scratchpad';
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
type Laser = Extract<RunHazard, { kind: 'laser' }>;
type Sweep = Extract<RunHazard, { kind: 'sweep' }>;
const LASER_H = HAZARDS.filter((h): h is Laser => h.kind === 'laser');
const SWEEP_H = HAZARDS.filter((h): h is Sweep => h.kind === 'sweep');
const TRAIN_H = HAZARDS.filter((h) => h.kind === 'train');

function line(chasers = false) {
  const sim = new Sim(NIGHTLINE_LEVEL, () => 0.5, [], { tools: ['springBoots', 'rayLine'] as never });
  if (!chasers) for (const e of sim.enemies) e.alive = false;
  return sim;
}

const dropAt = (lane: Lane, s: number) => DROPS.find((d) => d.lanes.includes(lane) && s > d.from - 1 && s < d.to);
const jumpAt = (lane: Lane, s: number) => lane === -1 && JUMPS.some(([a, b]) => s > a - 0.5 && s < b + 0.5);

/** Anything in this lane from s0 on to s1: a crate, a break in it (not a drop, or a high-line jump), a culled piece. */
function blocked(lane: Lane, s0: number, s1: number): boolean {
  if (CRATES.some(([s, ls]) => ls.includes(lane) && s > s0 - 1.5 && s < s1 + 1.5)) return true;
  for (let s = s0; s <= s1; s += 1) {
    const r = railOf(lane, s);
    if (r?.cull) return true;
    if (!r && !dropAt(lane, s) && !jumpAt(lane, s)) return true;
  }
  return false;
}

/**
 * The bot: rides it. On a rail, it looks ahead and hops to a clear lane if its own isn't: crates, breaks, culled
 * rails, an oncoming train, a laser that'll be on as it gets there, a sweeper that'll be over it, a bomb's ring;
 * jumps the low beams and the high line's gaps, boosts under the high beams. Off the rails over a drop, it fires the
 * Ray Line, swings, lets go past each hook. At the fork: the high line, or the low (`high`).
 */
function bot(sim: Sim, log: string[] = [], high = false) {
  let swung = new Set<string>();
  let hopWait = 0;
  let hint: number | undefined;
  return (): Partial<SimInput> => {
    const p = sim.player, g = sim.grind;
    hopWait -= DT;
    const inp: Partial<SimInput> = {};
    if (!g && !sim.line && p.grounded && p.pos.z > 30) {
      inp.moveZ = 1;
      if (p.pos.z < 40) inp.jumpPressed = true;
      return inp;
    }
    const at = project(p.pos, hint);
    hint = at.s;
    const s = at.s;
    if (g) {
      const sp = g.speed, lane = at.lane, t = sim.time;
      const look = Math.max(16, sp * 0.7), far = Math.max(look * 1.9, 30);
      const when = (ds: number) => t + ds / sp;
      const train = (l: Lane, a: number, b: number) =>
        TRAINS.some(([tl, , from, speed, cars], i) => {
          if (tl !== l) return false;
          const woke = sim.hazardWoke.get(TRAIN_H[i]);
          const head = woke === undefined ? from : from - speed * (t - woke);
          // (it's on its rail from where it'll meet you, coming at you, to its tail)
          const meet = head <= s ? head : s + ((head - s) * sp) / (sp + (woke === undefined ? 0 : speed));
          return head + cars * 12.5 > a && meet - 4 < b;
        });
      const zapped = (l: Lane, a: number, b: number) =>
        LASERS.some(([ls, ll], i) => ll === l && ls >= a && ls <= b && [-0.3, -0.15, 0, 0.15, 0.3].some((e) => laserState(LASER_H[i], when(ls - s) + e) !== 'off')) ||
        SWEEPS.some(([ss], i) => ss >= a && ss <= b && [-0.3, -0.15, 0, 0.15, 0.3].some((e) => Math.abs(sweepLat(SWEEP_H[i], when(ss - s) + e) - laneLat(l, ss)) < HAZARD.sweepHalf + 0.9));
      const avoid = (l: Lane, a: number, b: number) =>
        blocked(l, a, b) || train(l, a, b) || zapped(l, a, b) || (!high && l === -1 && b > FORK.from - 30 && a < FORK.to) || (high && l !== -1 && a > FORK.from - 60 && a < FORK.from);
      const ringed = (l: Lane, ahead = look + 8) =>
        sim.enemyShots.some((k) => {
          if (!k.mark) return false;
          const m = project(k.mark, s);
          return m.lane === l && m.s > s - 1 && m.s < s + ahead;
        });
      const bomb = ringed(lane, sp * 0.75);
      // (the rails it can get to: side by side, not the high line out on its own)
      const near = (l: Lane) => Math.abs(laneLat(l, s) - laneLat(lane, s)) < LANE * 2.2 && Math.abs(laneY(l, s) - laneY(lane, s)) < 9;
      if (hopWait <= 0 && (avoid(lane, s + 2, s + far) || bomb)) {
        const ok = (l: Lane) => near(l) && !avoid(l, s + 2, s + far) && !ringed(l) && railAt(l, s + sp * 0.5);
        const soon = (l: Lane) => near(l) && !avoid(l, s + 2, s + look) && !ringed(l) && railAt(l, s + sp * 0.5);
        const by = (a: Lane, b: Lane) => Math.abs(a - lane) - Math.abs(b - lane) || Math.abs(laneY(a, s) - laneY(lane, s)) - Math.abs(laneY(b, s) - laneY(lane, s));
        const goal = LANES.filter((l) => l !== lane && ok(l)).sort(by)[0] ?? LANES.filter((l) => l !== lane && soon(l)).sort(by)[0];
        const pick = goal === undefined ? undefined : ((lane + Math.sign(goal - lane)) as Lane);
        const urgent = avoid(lane, s + 2, s + look) || bomb;
        const beamNow = HIGH_BEAMS.some(([b, ls]) => ls.includes(lane) && b > s && b < s + sp * 0.8);
        const underBeam = [...HIGH_BEAMS, ...LOW_BEAMS].some(([b, ls]) => ls.includes(lane) && b > s - 3 && b < s + sp * 0.3);
        if (pick !== undefined && !underBeam && (urgent || Math.abs(goal! - lane) > 1) && soon(pick) && (!beamNow || bomb || avoid(lane, s + 2, s + sp * 0.4))) {
          inp.moveX = pick > lane ? 1 : -1;
          inp.jumpPressed = true;
          hopWait = 0.5;
          log.push(`hop ${lane}->${pick} at ${s.toFixed(0)} (${bomb ? 'bomb' : 'blocked'})`);
          return inp;
        }
      }
      const low = LOW_BEAMS.find(([b, ls]) => ls.includes(lane) && b > s + sp * 0.22 && b < s + sp * 0.3);
      const gap = lane === -1 ? JUMPS.find(([a]) => a > s + 0.5 && a < s + Math.max(2.5, sp * 0.12)) : undefined;
      if (low || gap) {
        inp.jumpPressed = true;
        inp.jumpHeld = true;
        log.push(`jump ${low ? 'beam' : 'gap'} at ${s.toFixed(0)}`);
      }
      if (HIGH_BEAMS.some(([b, ls]) => ls.includes(lane) && b > s + sp * 0.3 && b < s + sp * 0.55)) inp.slidePressed = true;
      return inp;
    }
    // Over a drop: the Ray Line, swinging, letting go past each hook
    const d = DROPS.find((k) => s > k.from - 8 && s < k.to);
    if (d) {
      if (sim.line?.swing) {
        const h = sim.line.to;
        swung.add(`${h.x},${h.z}`);
        const hs = project(h, s).s;
        const last = Math.abs(d.hooks[d.hooks.length - 1][0] - hs) < 1;
        if (s > hs + (last ? 5 : 3) && p.vel.y > (last ? 1 : -2)) inp.jumpPressed = true;
        return inp;
      }
      const row = d.hooks.map(([hs]) => hs).find((hs) => hs > s - 2 && !HOOKS.some((q) => swung.has(`${q.x},${q.z}`) && Math.abs(project(q, s).s - hs) < 1));
      if (row !== undefined) {
        const hook = HOOKS.filter((q) => Math.abs(project(q, s).s - row) < 1).sort((a, b) => Math.hypot(a.x - p.pos.x, a.z - p.pos.z) - Math.hypot(b.x - p.pos.x, b.z - p.pos.z))[0];
        if (hook && Math.hypot(hook.x - p.pos.x, hook.z - p.pos.z, hook.y - p.pos.y - 1.5) < 20) inp.linePressed = true;
      }
    } else swung = new Set();
    inp.jumpHeld = true;
    return inp;
  };
}

/** Rides from where he is till he's on the apron (or `seconds` run out): what happened. */
function ride(sim: Sim, seconds: number, o: { chasers?: boolean; high?: boolean } = {}) {
  const log: string[] = [];
  const drive = bot(sim, log, o.high);
  let pits = 0, crashes = 0, hurt = 0, booms = 0, onRail = 0, steps = 0, far = 0, highLine = 0;
  let hint: number | undefined;
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    if (!o.chasers) for (const e of sim.enemies) e.alive = false;
    sim.step({ ...idle, ...drive() }, DT);
    const at = project(sim.player.pos, hint);
    hint = at.s;
    for (const e of sim.drain()) {
      if (e.type === 'pit') { pits++; log.push(`pit at ${at.s.toFixed(0)} lane ${at.lane} up ${at.up.toFixed(1)}`); hint = undefined; }
      if (e.type === 'died') log.push(`died at ${at.s.toFixed(0)}`);
      if (e.type === 'railCrash') { crashes++; log.push(`crash at ${at.s.toFixed(0)} lane ${at.lane}`); }
      if (e.type === 'hurt') hurt += e.amount;
      if (e.type === 'bombBoom') booms++;
      if (e.type === 'trainComing') log.push(`train at ${at.s.toFixed(0)}`);
    }
    if (at.s > 4 && at.s < S_END && !DROPS.some((d) => at.s > d.from - 2 && at.s < d.to + 2) && !JUMPS.some(([a, b]) => at.lane === -1 && at.s > a - 4 && at.s < b + 4)) {
      steps++;
      if (sim.grind) onRail++;
    }
    if (sim.grind && at.lane === -1 && at.s > FORK.out && at.s < FORK.back) highLine++;
    far = Math.max(far, at.s);
    if ((TRACE || (at.s > 0 && at.s < 0)) && i % 6 === 0) log.push(`  s${at.s.toFixed(1)} lane${at.lane} lat${at.lat.toFixed(1)} up${at.up.toFixed(1)} vy${sim.player.vel.y.toFixed(1)} sp${Math.hypot(sim.player.vel.x, sim.player.vel.z).toFixed(1)} g${sim.grind ? 1 : 0} line${sim.line ? (sim.line.swing ? 'S' : 'P') : '-'} hop${sim.hop ? 1 : 0} v${sim.player.vel.x.toFixed(1)},${sim.player.vel.z.toFixed(1)} fl${sim.player.flung} gr${sim.player.grounded} pos${sim.player.pos.x.toFixed(2)},${sim.player.pos.y.toFixed(2)},${sim.player.pos.z.toFixed(2)}`);
    const q = sim.player.pos;
    if (q.z < APRON.max.z && q.z > APRON.min.z && q.x > APRON.min.x && q.x < APRON.max.x && sim.player.grounded) break;
  }
  return { pits, crashes, hurt, booms, far, highLine, onRail: onRail / Math.max(1, steps), log, sim };
}

describe('the night line: the line', () => {
  it('a long way (over 2.5 km), and it turns: east down the boulevard, back north, right round the tower', () => {
    expect(S_END).toBeGreaterThan(2500);
    expect(ROUTE.at(800).yaw).toBeCloseTo(-Math.PI / 2, 2); // east
    expect(ROUTE.at(1600).yaw).toBeCloseTo(0, 2); // north again
    expect(ROUTE.at(1952).yaw).toBeCloseTo(-Math.PI * 2, 2); // all the way round
    const total = RAILS.reduce((t, r) => t + railLength(r), 0);
    expect(total).toBeGreaterThan(6500);
    // Their catches never overlap (landing on one never puts you on its neighbour)
    expect(LANE).toBeGreaterThan(GRIND.reach * 2 + 0.5);
    expect(NIGHTLINE_LEVEL.grindRun!.min).toBe(RUN_MIN);
    // No floor under the line (it's rails or nothing): just the platform, the apron, the yard, its threshold
    expect(NIGHTLINE_LEVEL.blocks.filter((b) => b.kind === 'floor').length).toBe(4);
  });

  it('the line never comes near itself (but the rails side by side): the spiral passes well under its start', () => {
    // (each point's way along the route: its rail's from, to)
    const along = new Map<object, number>();
    for (const a of RAIL_INFO) a.rail.points.forEach((p, i, all) => along.set(p, a.from + ((a.to - a.from) * i) / (all.length - 1)));
    for (const a of RAIL_INFO) for (const p of a.rail.points) {
      const sp = along.get(p)!;
      for (const q of railsNear(p.x, p.z, 7)) {
        if (Math.abs(along.get(q)! - sp) < 20) continue;
        expect(Math.abs(q.y - p.y), `${sp.toFixed(0)}`).toBeGreaterThan(12);
      }
    }
  });

  it('the city keeps clear: nothing within 10 m of a rail higher than 12 m under it', () => {
    for (const b of CITY) {
      const mx = (b.min.x + b.max.x) / 2, mz = (b.min.z + b.max.z) / 2;
      for (const q of railsNear(mx, mz, Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2 + 10)) expect(b.max.y).toBeLessThan(q.y - 12);
    }
  });

  it("at any point there is a rail to be on (but over the drops and the high line's gaps), never a crate across them all", () => {
    for (let s = 2; s < S_END - 2; s += 1) {
      const lanes = LANES.filter((l) => !dropAt(l, s) && !jumpAt(l, s));
      if (!lanes.length) continue;
      expect(lanes.some((l) => railAt(l, s) && !blocked(l, s, s)), `s ${s}`).toBe(true);
    }
  });

  it('a laser or a sweeper always leaves a rail open', () => {
    for (const [s] of LASERS) {
      const here = LANES.filter((l) => railAt(l, s) && Math.abs(laneLat(l, s) - laneLat(0, s)) < 8);
      for (let t = 0; t < LASER.period; t += 0.05) {
        const shut = LASER_H.filter((h) => Math.abs(project(h.frame.at).s - s) < 0.5 && laserState(h, t) !== 'off').map((h) => h.lat);
        expect(here.some((l) => !shut.some((x) => Math.abs(x - laneLat(l, s)) < 0.5)), `laser ${s} t ${t}`).toBe(true);
      }
    }
    for (const h of SWEEP_H) for (let t = 0; t < h.period; t += 0.05) {
      expect(LANES.some((l) => Math.abs(sweepLat(h, t) - l * LANE) > HAZARD.sweepHalf + 0.4)).toBe(true);
    }
  });

  it('a hop finds the next rail across, up or down to it, on a curve too: never two lanes over', () => {
    for (const s of [2320, 1670, 1030]) {
      const r = railOf(0, s)!;
      const n = { rail: r.rail, s: 0, dir: 1 as const, speed: 20, time: 0 };
      // (where along its rail s is)
      let best = 0;
      for (let k = 0; k < railLength(r.rail); k += 0.25) if (Math.hypot(railPoint(r.rail, k).pos.x - lanePos(0, s).x, railPoint(r.rail, k).pos.z - lanePos(0, s).z) < Math.hypot(railPoint(r.rail, best).pos.x - lanePos(0, s).x, railPoint(r.rail, best).pos.z - lanePos(0, s).z)) best = k;
      n.s = best;
      const here = railPoint(r.rail, best).pos;
      for (const side of [1, -1] as const) {
        const other = railOf(side as Lane, s + 6);
        if (!other || other.cull) continue;
        const plan = planHop(RAILS, n, { x: here.x, y: here.y + GRIND.ride, z: here.z }, side, TUNING.gravity)!;
        expect(plan, `${s} ${side}`).not.toBeNull();
        expect(project(plan.at, s).lane).toBe(side);
      }
    }
  });
});

describe('the night line: Rivet', () => {
  it('has something to say at every stretch', () => {
    for (const t of NIGHTLINE_LEVEL.triggers ?? []) expect(RAILYARD[t.id]?.length, t.id).toBeGreaterThan(0);
  });
});

describe('the night line: riding it', () => {
  it("a bot rides it from the platform to SPLINE's apron (the low line at the fork) without falling, crashing, or getting off the rails for long", () => {
    const sim = line();
    const r = ride(sim, 240);
    writeFileSync(`${LOGS}/nightline.log`, `${JSON.stringify({ ...r, sim: undefined, log: undefined }, null, 1)}\n${r.log.join('\n')}`);
    expect(r.pits).toBe(0);
    expect(r.crashes).toBe(0);
    expect(r.far).toBeGreaterThan(S_END - 5);
    expect(r.highLine).toBe(0);
    expect(r.onRail).toBeGreaterThan(0.85);
  });

  it('...and the high line: up over the rooftops, its gaps jumped, its drop swung, and back down', () => {
    const sim = line();
    const r = ride(sim, 240, { high: true });
    writeFileSync(`${LOGS}/nightline-high.log`, `${JSON.stringify({ ...r, sim: undefined, log: undefined }, null, 1)}\n${r.log.join('\n')}`);
    expect(r.pits).toBe(0);
    expect(r.crashes).toBe(0);
    expect(r.far).toBeGreaterThan(S_END - 5);
    expect(r.highLine).toBeGreaterThan(120 * 3); // (over 3 s of grinding up there)
    expect(r.log.filter((l) => l.startsWith('jump gap')).length).toBeGreaterThanOrEqual(3);
  });

  it('with the chasers after it: their bombs come down where it was going, and hopping out of the rings it gets there', () => {
    const sim = line(true);
    const r = ride(sim, 240, { chasers: true });
    writeFileSync(`${LOGS}/nightline-chase.log`, `${JSON.stringify({ ...r, sim: undefined, log: undefined, hp: sim.hp }, null, 1)}\n${r.log.join('\n')}`);
    expect(r.log.filter((l) => l.includes('(bomb)')).length).toBeGreaterThan(5);
    expect(r.pits).toBe(0);
    expect(r.far).toBeGreaterThan(S_END - 5);
    expect(r.hurt).toBeLessThan(30);
  });
});

/** On a lane's rail at s, going along it at `speed`. */
function onLane(sim: Sim, lane: Lane, s: number, speed = 20) {
  const p = sim.player, q = lanePos(lane, s), r = ROUTE.at(s);
  p.pos = { x: q.x, y: q.y + 0.4, z: q.z };
  p.vel = { x: r.f.x * speed, y: -1, z: r.f.z * speed };
  p.grounded = false;
  p.yaw = r.yaw;
  sim.step(idle, DT);
  sim.drain();
}
function go(sim: Sim, seconds: number, input: (i: number) => Partial<SimInput> = () => ({})) {
  const ev = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    for (const e of sim.enemies) if (!e.chase) e.alive = false;
    sim.step({ ...idle, ...input(i) }, DT);
    ev.push(...sim.drain());
  }
  return ev;
}
/** How fast he's going along the route (+ on along it). */
const along = (sim: Sim) => {
  const f = ROUTE.at(project(sim.player.pos).s).f;
  return sim.player.vel.x * f.x + sim.player.vel.z * f.z;
};

describe('the night line: the moves', () => {
  it('on a rail, never slower than the run lets you; the camera comes round behind you (round a bend, too)', () => {
    const sim = line();
    onLane(sim, 0, 590, 5);
    expect(sim.grind).not.toBeNull();
    expect(sim.grind!.speed).toBeGreaterThanOrEqual(RUN_MIN);
    sim.player.yaw += 1.2;
    go(sim, 1);
    const want = ROUTE.at(project(sim.player.pos).s).yaw;
    expect(Math.abs(Math.atan2(Math.sin(sim.player.yaw - want), Math.cos(sim.player.yaw - want)))).toBeLessThan(0.2);
  });

  it('ride into a crate and you crash through it: hurt, slowed right down, still on the rail', () => {
    const sim = line();
    onLane(sim, 0, 14, 22);
    const ev = go(sim, 1.2);
    expect(ev.some((e) => e.type === 'railCrash')).toBe(true);
    expect(sim.hp).toBeLessThan(100);
    expect(sim.grind).not.toBeNull();
  });

  it('the stick to one side alone does nothing (no flick): it takes a jump with it', () => {
    const sim = line();
    onLane(sim, 0, 12, 20);
    const ev = go(sim, 0.4, () => ({ moveX: 1 }));
    expect(ev.some((e) => e.type === 'railHop')).toBe(false);
    expect(project(sim.player.pos).lane).toBe(0);
  });

  it('jump with the stick to one side and you hop onto the next rail (round the crate)', () => {
    const sim = line();
    onLane(sim, 0, 10, 20);
    const ev = go(sim, 1.2, (i) => ({ moveX: 1, jumpPressed: i === 3, jumpHeld: true }));
    expect(ev.some((e) => e.type === 'railHop')).toBe(true);
    expect(ev.some((e) => e.type === 'railCrash')).toBe(false);
    expect(project(sim.player.pos).lane).toBe(1);
    expect(sim.grind).not.toBeNull();
  });

  it('a low beam: jump it; a high beam: kneel under it (boost), or crash (east down the boulevard too)', () => {
    const cases = [[LOW_BEAMS[0][0], 'jump', false], [LOW_BEAMS[0][0], 'none', true], [HIGH_BEAMS[0][0], 'boost', false], [HIGH_BEAMS[0][0], 'jump', true], [LOW_BEAMS[1][0], 'jump', false], [HIGH_BEAMS[1][0], 'none', true]] as const;
    for (const [beam, act, crash] of cases) {
      const sim = line();
      onLane(sim, 0, beam - 24, 20);
      const ev = go(sim, 2, (i) => {
        const left = beam - project(sim.player.pos).s, sp = sim.grind?.speed ?? 20;
        if (act === 'jump' && left < sp * 0.3 && left > sp * 0.22 && sim.grind) return { jumpPressed: true, jumpHeld: true };
        if (act === 'boost' && left < sp * 0.5 && left > sp * 0.3 && i % 10 === 0) return { slidePressed: true };
        return { jumpHeld: true };
      });
      expect(ev.some((e) => e.type === 'railCrash'), `${beam} ${act}`).toBe(crash);
    }
  });

  it('an oncoming train: it sets off down its rail at you as you come; stay on its rail and it hits you (once)', () => {
    const sim = line();
    onLane(sim, 1, 664, 20);
    const ev = go(sim, 7);
    expect(ev.some((e) => e.type === 'trainComing')).toBe(true);
    expect(ev.filter((e) => e.type === 'railCrash').length).toBe(1);
    // ...hop off it and it goes by
    const other = line();
    onLane(other, 1, 664, 20);
    const ev2 = go(other, 7, (i) => (i === 300 ? { moveX: -1, jumpPressed: true, jumpHeld: true } : {}));
    expect(ev2.some((e) => e.type === 'railHop')).toBe(true);
    expect(ev2.some((e) => e.type === 'railCrash')).toBe(false);
  });

  it('a laser: ride through it while it is on and you crash; while it is off, you go through', () => {
    const [s, l] = LASERS[0];
    const results = new Set<boolean>();
    for (let t0 = 0; t0 < LASER.period; t0 += 0.2) {
      const sim = line();
      sim.time = t0;
      onLane(sim, l, s - 20, 20);
      results.add(go(sim, 1.6).some((e) => e.type === 'railCrash'));
    }
    expect([...results].sort()).toEqual([false, true]);
  });

  it('a sweeper: some times it gets you, some times it is over another rail', () => {
    const [s] = SWEEPS[0];
    const results = new Set<boolean>();
    for (let t0 = 0; t0 < 2.2; t0 += 0.2) {
      const sim = line();
      sim.time = t0;
      onLane(sim, 0, s - 20, 20);
      results.add(go(sim, 1.6).some((e) => e.type === 'railCrash'));
    }
    expect([...results].sort()).toEqual([false, true]);
  });

  it('a culled rail flickers out as you come, and is gone before you get there', () => {
    const [l, from] = CULLS[0];
    const sim = line();
    onLane(sim, l, from - 70, 20);
    const piece = railOf(l, from + 1)!.rail;
    expect(sim.rails()).toContain(piece);
    const ev = go(sim, 2.2);
    expect(ev.some((e) => e.type === 'railCulling')).toBe(true);
    expect(sim.rails()).not.toContain(piece);
  });

  it('hit in the air (mid-hop, by a bomb) and nothing shoves you: you keep on the way you were going, and land on along the line', () => {
    const sim = line();
    onLane(sim, 0, 10, 20);
    go(sim, 0.05, () => ({ moveX: 1, jumpPressed: true, jumpHeld: true }));
    expect(sim.hop).not.toBeNull();
    const v = { ...sim.player.vel };
    sim.hurt(5, { x: sim.player.pos.x, y: sim.player.pos.y, z: sim.player.pos.z - 1.5 });
    expect(sim.player.vel.z).toBeCloseTo(v.z, 5);
    expect(sim.player.vel.x).toBeCloseTo(v.x, 5);
    go(sim, 0.8);
    expect(sim.grind).not.toBeNull();
    expect(along(sim)).toBeGreaterThan(10);
  });

  it('come down on a rail going backwards (somehow), on a bend, and it still takes you on along the line', () => {
    for (const s of [470, 800, 1800]) {
      const sim = line();
      const p = sim.player, r = ROUTE.at(s), q = lanePos(0, s);
      p.pos = { x: q.x, y: q.y + 0.5, z: q.z };
      p.vel = { x: -r.f.x * 15, y: -1, z: -r.f.z * 15 };
      p.grounded = false;
      p.yaw = r.yaw + Math.PI;
      go(sim, 0.3);
      expect(sim.grind, `${s}`).not.toBeNull();
      expect(along(sim), `${s}`).toBeGreaterThan(0);
    }
  });

  it("a chaser's bomb comes down where you'd be on your rail: stay on it and it gets you", () => {
    const sim = line(true);
    onLane(sim, 0, 1004, 20);
    const ev = go(sim, 8);
    expect(ev.some((e) => e.type === 'bombBoom')).toBe(true);
    expect(sim.hp).toBeLessThan(100);
  });

  it('fall off and you come back over the rail at your checkpoint (facing on along the line), and land riding it', () => {
    const sim = line();
    onLane(sim, 0, 1430, 20);
    go(sim, 1); // (past the checkpoint at 1440)
    const q = lanePos(0, 1480);
    sim.player.pos = { x: q.x + 12, y: -10, z: q.z };
    sim.grind = null;
    const ev = go(sim, 3);
    expect(ev.some((e) => e.type === 'pit')).toBe(true);
    expect(sim.grind).not.toBeNull();
    const at = project(sim.player.pos).s;
    expect(at).toBeGreaterThan(1440);
    expect(at).toBeLessThan(1500);
    expect(along(sim)).toBeGreaterThan(10);
  });
});
