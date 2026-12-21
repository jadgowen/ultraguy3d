// The night line (round 176): a grind run. Three rails the whole way; hop across (and up, and down), jump the low
// beams, kneel under the high ones, round the crates and the train, off the rails' breaks, out of the bombs' way,
// swing the drops; and a bot that rides it end to end.
import { describe, expect, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { GRIND, planHop, railLength } from '../src/game/grind';
import { TUNING } from '../src/game/player';
import { type SimInput, Sim } from '../src/game/sim';
import {
  APRON, CRATES, DROPS, HIGH_BEAMS, HOOKS, LANE, LANES, LOW_BEAMS, type Lane, NIGHTLINE_LEVEL, RAILS, RUN_MIN, TRAIN,
  Z_END, Z_START, cx, laneY, railAt,
} from '../src/levels/nightline';
import { RAILYARD } from '../src/story/script';

const DT = 1 / 120;
const TRACE = false;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function line(chasers = false) {
  const sim = new Sim(NIGHTLINE_LEVEL, () => 0.5, [], { tools: ['springBoots', 'rayLine'] as never });
  if (!chasers) for (const e of sim.enemies) e.alive = false;
  return sim;
}

/** Which lane he's over (nearest). */
const laneOf = (x: number, z: number): Lane => Math.max(-1, Math.min(1, Math.round((x - cx(z)) / LANE))) as Lane;
const inDrop = (z: number) => DROPS.find((d) => z < d.from + 1 && z > d.to);

/** Anything in this lane from z0 on to z1 (z0 > z1): a crate, the train, a break in it. */
function blocked(lane: Lane, z0: number, z1: number): boolean {
  if (CRATES.some(([z, ls]) => ls.includes(lane) && z < z0 + 1.5 && z > z1 - 1.5)) return true;
  if (lane === TRAIN.lane && TRAIN.from > z1 - 1 && TRAIN.to < z0 + 1) return true;
  for (let z = z0; z >= z1; z -= 1) if (!railAt(lane, z) && !inDrop(z)) return true;
  return false;
}

/**
 * The bot: rides it. On a rail, it looks ahead (as far as it'll go in `look` s) and hops to a clear lane if
 * its own isn't; jumps the low beams, boosts under the high ones; hops out of a bomb's ring. Off the rails over a
 * drop, it fires the Ray Line, swings, lets go past each hook. On the platform: forward, and a hop onto the rails.
 */
function bot(sim: Sim, log: string[] = []) {
  let swung = new Set<number>(); // (the rows of hooks swung from, by z)
  let hopWait = 0;
  return (): Partial<SimInput> => {
    const p = sim.player, g = sim.grind;
    hopWait -= DT;
    const inp: Partial<SimInput> = {};
    if (!g && !sim.line && p.grounded && p.pos.z > Z_START - 2) {
      inp.moveZ = 1;
      if (p.pos.z < Z_START + 4) inp.jumpPressed = true;
      return inp;
    }
    if (g) {
      const sp = g.speed, z = p.pos.z, lane = laneOf(p.pos.x, z);
      const look = Math.max(16, sp * 0.7);
      // A bomb coming down on this lane, ahead
      const ringed = (l: Lane, ahead = look + 8) => sim.enemyShots.some((s) => s.mark && laneOf(s.mark.x, s.mark.z) === l && s.mark.z < z + 1 && s.mark.z > z - ahead);
      const bomb = ringed(lane, sp * 0.75); // (it waits till the ring's close: it might have a beam to get past first)
      const far = Math.max(look * 1.9, 30);
      if (hopWait <= 0 && (blocked(lane, z - 2, z - far) || bomb)) {
        // The nearest lane that's clear a good way on (and no ring in it); one hop toward it
        const ok = (l: Lane) => !blocked(l, z - 2, z - far) && !ringed(l) && railAt(l, z - sp * 0.5);
        const near = (l: Lane) => !blocked(l, z - 2, z - look) && !ringed(l) && railAt(l, z - sp * 0.5);
        const goal = (LANES.filter((l) => l !== lane && ok(l)).sort((a, b) => Math.abs(a - lane) - Math.abs(b - lane) || Math.abs(laneY(a, z) - laneY(lane, z)) - Math.abs(laneY(b, z) - laneY(lane, z)))[0])
          ?? (LANES.filter((l) => l !== lane && near(l)).sort((a, b) => Math.abs(a - lane) - Math.abs(b - lane))[0]);
        const pick = goal === undefined ? undefined : ((lane + Math.sign(goal - lane)) as Lane);
        const urgent = blocked(lane, z - 2, z - look) || bomb;
        // (not just as a high beam comes: you can only kneel under it on a rail)
        const beamNow = HIGH_BEAMS.some((b) => b < z && b > z - sp * 0.8);
        const underBeam = HIGH_BEAMS.some((b) => b < z + 1 && b > z - sp * 0.3);
        if (pick !== undefined && !underBeam && (urgent || Math.abs(goal! - lane) > 1) && near(pick) && (!beamNow || bomb || blocked(lane, z - 2, z - sp * 0.4))) {
          inp.moveX = pick > lane ? 1 : -1;
          inp.jumpPressed = true;
          hopWait = 0.5;
          log.push(`hop ${lane}->${pick} at ${z.toFixed(0)} (${bomb ? 'bomb' : 'blocked'})`);
          return inp;
        }
      }
      const low = LOW_BEAMS.find((b) => b < z - sp * 0.22 && b > z - sp * 0.3);
      if (low !== undefined) {
        inp.jumpPressed = true;
        inp.jumpHeld = true;
        log.push(`jump beam ${low} at ${z.toFixed(0)}`);
      }
      if (HIGH_BEAMS.some((b) => b < z - sp * 0.3 && b > z - sp * 0.55)) inp.slidePressed = true;
      return inp;
    }
    // Over a drop: the Ray Line, swinging, letting go past each hook
    const d = inDrop(p.pos.z) ?? DROPS.find((k) => p.pos.z < k.from + 8 && p.pos.z > k.to);
    if (d) {
      if (sim.line?.swing) {
        const h = sim.line.to;
        swung.add(h.z);
        const last = d.hooks[d.hooks.length - 1][0] === h.z;
        if (p.pos.z < h.z - (last ? 5 : 3) && p.vel.y > (last ? 1 : -2)) inp.jumpPressed = true;
        return inp;
      }
      const row = d.hooks.map(([hz]) => hz).find((hz) => !swung.has(hz) && hz < p.pos.z);
      const hook = row === undefined ? undefined : HOOKS.filter((q) => q.z === row).sort((a, b) => Math.abs(a.x - p.pos.x) - Math.abs(b.x - p.pos.x))[0];
      if (hook && Math.hypot(hook.x - p.pos.x, hook.z - p.pos.z, hook.y - p.pos.y - 1.5) < 20) inp.linePressed = true;
    } else swung = new Set();
    inp.jumpHeld = true;
    return inp;
  };
}

/** Rides from where he is till he's on the apron (or `seconds` run out): what happened. */
function ride(sim: Sim, seconds: number, chasers = false) {
  const log: string[] = [];
  const drive = bot(sim, log);
  let pits = 0, crashes = 0, hurt = 0, booms = 0, onRail = 0, steps = 0, far = sim.player.pos.z;
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    if (!chasers) for (const e of sim.enemies) e.alive = false;
    const was = { ...sim.player.pos };
    sim.step({ ...idle, ...drive() }, DT);
    for (const e of sim.drain()) {
      if (e.type === 'pit') { pits++; log.push(`pit at ${was.z.toFixed(0)} x${was.x.toFixed(1)} y${was.y.toFixed(1)}`); }
      if (e.type === 'died') log.push(`died at ${sim.player.pos.z.toFixed(0)}`);
      if (e.type === 'railCrash') { crashes++; log.push(`crash at ${e.at.z.toFixed(0)} lane ${laneOf(e.at.x, e.at.z)}`); }
      if (e.type === 'hurt') hurt += e.amount;
      if (e.type === 'bombBoom') { booms++; log.push(`boom at ${e.at.z.toFixed(0)}`); }
    }
    const zz = sim.player.pos.z;
    if (zz < Z_START - 4 && zz > Z_END && !inDrop(zz)) { steps++; if (sim.grind) onRail++; }
    far = Math.min(far, sim.player.pos.z);
    if (TRACE && inDrop(sim.player.pos.z) && i % 6 === 0) { const q = sim.player; log.push(`  z${q.pos.z.toFixed(1)} y${q.pos.y.toFixed(1)} x${q.pos.x.toFixed(1)} vy${q.vel.y.toFixed(1)} vz${q.vel.z.toFixed(1)} line${sim.line ? (sim.line.swing ? 'S' : 'P') : '-'} g${sim.grind ? 1 : 0}`); }
    const q = sim.player.pos;
    if (q.z < APRON.max.z && q.z > APRON.min.z && sim.player.grounded && Math.abs(q.x) < 9) break;
  }
  return { pits, crashes, hurt, booms, far, onRail: onRail / Math.max(1, steps), log, sim };
}

describe('the night line: the line', () => {
  it('three rails, side by side, about 1.8 km of them, and nothing but drops under them', () => {
    expect(Z_START - Z_END).toBeGreaterThan(1700);
    const total = RAILS.reduce((s, r) => s + railLength(r), 0);
    expect(total).toBeGreaterThan(4500);
    // Their catches never overlap (landing on one never puts you on its neighbour)
    expect(LANE).toBeGreaterThan(GRIND.reach * 2 + 0.5);
    expect(NIGHTLINE_LEVEL.grindRun!.min).toBe(RUN_MIN);
    // No floor under the line between the platform and the apron (it's rails or nothing)
    const floors = NIGHTLINE_LEVEL.blocks.filter((b) => b.kind === 'floor' && b.max.z < 0 && b.min.z > APRON.max.z);
    expect(floors).toEqual([]);
  });

  it('at any point there is a rail to be on (but over the drops), and never a crate across all three', () => {
    for (let z = Z_START - 2; z > Z_END + 2; z -= 1) {
      if (inDrop(z)) continue;
      expect(LANES.some((l) => railAt(l, z) && !blocked(l, z, z)), `z ${z}`).toBe(true);
    }
  });

  it('a hop finds the next rail across, up or down to it: never two lanes over', () => {
    // On the middle rail in the tiers (left high, right low): hop either way
    const z = -1300;
    const r = RAILS.find((k) => k.points[0].z > z && k.points.at(-1)!.z < z && Math.abs(k.points[0].x - cx(k.points[0].z)) < 0.5)!;
    const s = r.points[0].z - z;
    const g = { rail: r, s, dir: 1 as const, speed: 20, time: 0 };
    for (const side of [1, -1] as const) {
      const plan = planHop(RAILS, g, { x: cx(z), y: laneY(0, z) + GRIND.ride, z }, side, TUNING.gravity)!;
      expect(plan).not.toBeNull();
      expect(laneOf(plan.at.x, plan.at.z)).toBe(side === 1 ? 1 : -1);
      expect(plan.at.y).toBeCloseTo(laneY(side === 1 ? 1 : -1, plan.at.z), 0);
    }
  });
});

describe('the night line: Rivet', () => {
  it('has something to say at every stretch', () => {
    for (const t of NIGHTLINE_LEVEL.triggers ?? []) expect(RAILYARD[t.id]?.length, t.id).toBeGreaterThan(0);
  });
});

describe('the night line: riding it', () => {
  it('a bot rides it from the platform to SPLINE\'s apron without falling, crashing, or getting off the rails for long', () => {
    const sim = line();
    const r = ride(sim, 180);
    writeFileSync('/private/tmp/claude-501/s/798454238999/scratchpad/nightline.log', `${JSON.stringify({ ...r, sim: undefined }, null, 1)}\n${r.log.join('\n')}`);
    expect(r.pits).toBe(0);
    expect(r.crashes).toBe(0);
    expect(r.far).toBeLessThan(APRON.max.z);
    expect(r.onRail).toBeGreaterThan(0.85);
  });

  it('with the chasers after it: their bombs come down where it was going, and hopping out of the rings it gets there', () => {
    const sim = line(true);
    const r = ride(sim, 180, true);
    writeFileSync('/private/tmp/claude-501/s/798454238999/scratchpad/nightline-chase.log', `${JSON.stringify({ ...r, sim: undefined, hp: sim.hp }, null, 1)}\n${r.log.join('\n')}`);
    expect(r.log.filter((l) => l.includes('(bomb)')).length).toBeGreaterThan(5);
    expect(r.pits).toBe(0);
    expect(r.far).toBeLessThan(APRON.max.z);
    expect(r.hurt).toBeLessThan(30);
  });
});

/** On the middle rail at z, going along it at `speed`. */
function onMiddle(sim: Sim, z: number, speed = 20) {
  const p = sim.player;
  p.pos = { x: cx(z), y: laneY(0, z) + 0.4, z };
  p.vel = { x: 0, y: -1, z: -speed };
  p.grounded = false;
  p.yaw = 0;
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

describe('the night line: the moves', () => {
  it('on a rail, never slower than the run lets you; the camera comes round behind you', () => {
    const sim = line();
    onMiddle(sim, -470, 5);
    expect(sim.grind).not.toBeNull();
    expect(sim.grind!.speed).toBeGreaterThanOrEqual(RUN_MIN);
    sim.player.yaw = 1.2;
    go(sim, 1);
    expect(Math.abs(sim.player.yaw)).toBeLessThan(0.15);
  });

  it('ride into a crate and you crash through it: hurt, slowed right down, still on the rail', () => {
    const sim = line();
    onMiddle(sim, -15, 22);
    const ev = go(sim, 1.2);
    expect(ev.some((e) => e.type === 'railCrash')).toBe(true);
    expect(sim.hp).toBeLessThan(100);
    expect(sim.grind).not.toBeNull();
  });

  it('the stick to one side alone does nothing (no flick): it takes a jump with it', () => {
    const sim = line();
    onMiddle(sim, -8, 20);
    const ev = go(sim, 0.4, () => ({ moveX: 1 }));
    expect(ev.some((e) => e.type === 'railHop')).toBe(false);
    expect(laneOf(sim.player.pos.x, sim.player.pos.z)).toBe(0);
  });

  it('jump with the stick to one side and you hop onto the next rail (round the crate)', () => {
    const sim = line();
    onMiddle(sim, -10, 20);
    const ev = go(sim, 1.2, (i) => ({ moveX: 1, jumpPressed: i === 3, jumpHeld: true }));
    expect(ev.some((e) => e.type === 'railHop')).toBe(true);
    expect(ev.some((e) => e.type === 'railCrash')).toBe(false);
    expect(laneOf(sim.player.pos.x, sim.player.pos.z)).toBe(1);
    expect(sim.grind).not.toBeNull();
  });

  it('a low beam: jump it; a high beam: kneel under it (boost), or crash', () => {
    for (const [beam, act, crash] of [[LOW_BEAMS[0], 'jump', false], [LOW_BEAMS[0], 'none', true], [HIGH_BEAMS[0], 'boost', false], [HIGH_BEAMS[0], 'jump', true]] as const) {
      const sim = line();
      onMiddle(sim, beam + 24, 20);
      const ev = go(sim, 2, (i) => {
        const left = sim.player.pos.z - beam, sp = sim.grind?.speed ?? 20;
        if (act === 'jump' && left < sp * 0.3 && left > sp * 0.22 && sim.grind) return { jumpPressed: true, jumpHeld: true };
        if (act === 'boost' && left < sp * 0.5 && left > sp * 0.3 && i % 10 === 0) return { slidePressed: true };
        return { jumpHeld: true };
      });
      expect(ev.some((e) => e.type === 'railCrash'), `${beam} ${act}`).toBe(crash);
    }
  });

  it('hit in the air (mid-hop, by a bomb) and nothing shoves you: you keep on the way you were going, and land on along the line', () => {
    const sim = line();
    onMiddle(sim, -10, 20);
    go(sim, 0.05, () => ({ moveX: 1, jumpPressed: true, jumpHeld: true }));
    expect(sim.hop).not.toBeNull();
    const v = { ...sim.player.vel };
    // A bomb bursting just ahead of him
    sim.hurt(5, { x: sim.player.pos.x, y: sim.player.pos.y, z: sim.player.pos.z - 1.5 });
    expect(sim.player.vel.z).toBeCloseTo(v.z, 5);
    expect(sim.player.vel.x).toBeCloseTo(v.x, 5);
    go(sim, 0.8);
    expect(sim.grind).not.toBeNull();
    expect(sim.player.vel.z).toBeLessThan(-10);
  });

  it('come down on a rail going backwards (somehow) and it still takes you on along the line', () => {
    const sim = line();
    const p = sim.player;
    p.pos = { x: cx(-470), y: laneY(0, -470) + 0.4, z: -470 };
    p.vel = { x: 0, y: -1, z: 15 };
    p.grounded = false;
    p.yaw = Math.PI;
    go(sim, 0.3);
    expect(sim.grind).not.toBeNull();
    expect(sim.player.vel.z).toBeLessThan(0);
  });

  it("a chaser's bomb comes down where you'd be on your rail: stay on it and it gets you", () => {
    const sim = line(true);
    onMiddle(sim, -840, 20);
    const ev = go(sim, 8);
    expect(ev.some((e) => e.type === 'bombBoom')).toBe(true);
    expect(sim.hp).toBeLessThan(100);
  });

  it('fall off and you come back over the rail at your checkpoint, and land riding it', () => {
    const sim = line();
    onMiddle(sim, -478, 20);
    go(sim, 1); // (past the checkpoint over -490)
    sim.player.pos = { x: cx(-560) + 12, y: -10, z: -560 };
    sim.grind = null;
    const ev = go(sim, 3);
    expect(ev.some((e) => e.type === 'pit')).toBe(true);
    expect(sim.grind).not.toBeNull();
    expect(sim.player.pos.z).toBeLessThan(-490);
    expect(sim.player.pos.z).toBeGreaterThan(-560);
  });
});

