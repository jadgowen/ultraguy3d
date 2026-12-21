// Mission 4: RAY's tower (being seen: its lamps, watchers, fuse, burning beam and great eye; the way up it, proved by
// a bot that climbs it: tests/towerBot.ts), the fight at the top (tests/rayBot.ts fights it) and the Ray Line.
import { describe, expect, it } from 'vitest';
import { type Boss, type BossContext, createBoss, damageBoss, stepBoss } from '../src/game/boss';
import { type Vec3, bodyBox, v3 } from '../src/game/collision';
import { DRONE, MINE, createEnemy } from '../src/game/enemies';
import { LINE } from '../src/game/line';
import { PLAYER_BODY, SLIDE_BODY } from '../src/game/player';
import { RAY, armHits, rayCones, rayFloor, rayOpen, raySunned, sendLastSun } from '../src/game/ray';
import { COVER, MAX_HP, SHELL, type SimEvent, type SimInput, Sim } from '../src/game/sim';
import { WATCH, coneTo, createSeen, hitWatcher, inCone, lampCone, lampYaw, moverAt, traceBeam } from '../src/game/watch';
import { HAULER } from '../src/levels/hauler';
import { CELL, COLUMNS, EYE, FUSE, GATE, LEVELS, MISSION4, STEPS, WATCHED } from '../src/levels/mission4';
import { MISSION4 as LINES, NOTES } from '../src/story/script';
import { fightRay, roomSim } from './rayBot';
import { climb } from './towerBot';

const DT = 1 / 120;
const idle: SimInput = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };

function run(sim: Sim, seconds: number, input: Partial<SimInput> = {}): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step({ ...idle, ...input }, DT);
    events.push(...sim.drain());
  }
  return events;
}
/** You, stood here in the tower; only what you ask for awake in it. */
function at(x: number, y: number, z: number, tools: string[] = []) {
  const sim = new Sim(MISSION4, () => 0.5, [], { tools: tools as never });
  sim.player.pos = v3(x, y, z);
  return sim;
}
const types = (ev: SimEvent[]) => ev.map((e) => e.type);

describe('being seen', () => {
  it('a cone lights what is in it, as far as it goes', () => {
    const c = coneTo(v3(0, 5, 0), v3(0, 0, -5), 0.3);
    expect(inCone(c, v3(0, 0, -5))).toBe(true);
    expect(inCone(c, v3(4, 0, -5))).toBe(false);
    expect(inCone(c, v3(0, -10, -15))).toBe(false);
  });

  it('a lamp swings to and fro, or goes all the way round', () => {
    const base = { at: v3(0, 5, 0), reach: 8, ground: 0, half: 0.2, turn: 0.5, on: 'mast' as const };
    const swing = { ...base, yaw: 1, arc: 1.2 };
    for (let t = 0; t < 30; t += 0.1) expect(Math.abs(lampYaw(swing, t) - 1)).toBeLessThanOrEqual(0.61);
    expect(lampYaw({ ...base, yaw: 0 }, 4 * Math.PI)).toBeCloseTo(Math.PI * 2);
    expect(lampCone({ ...base, yaw: 0 }, 0).axis.z).toBeLessThan(0); // (yaw 0: up the map)
  });

  /** In a lamp's light, near its middle: where you'd stand (with nothing in between). */
  const lit = (sim: Sim) => {
    const w = sim.watching!, i = 0;
    for (let t = 0; t < 20; t += DT) {
      sim.step(idle, DT);
      sim.drain();
      const s = WATCHED.lamps[i], yaw = w.lamps[i].yaw, q = v3(s.at.x - Math.sin(yaw) * s.reach, 0, s.at.z - Math.cos(yaw) * s.reach);
      if (Math.abs(q.x) < 6 && sim.sight(w.lamps[i].cone.lens, { ...q, y: 1.1 }).clear) return q;
    }
    throw new Error('never lit');
  };

  it('in the light the gauge fills; full, it fires straight through your shell, and wakes what sleeps nearby', () => {
    const sim = at(0, 0, 80, ['aegisShell']);
    sim.player.pos = lit(sim);
    const ev: SimEvent[] = [];
    let half = 0;
    for (let t = 0; t < 3 && !ev.some((e) => e.type === 'snipe'); t += DT) {
      const s = WATCHED.lamps[0], yaw = sim.watching!.lamps[0].yaw; // (keep in the middle of it)
      sim.player.pos = v3(s.at.x - Math.sin(yaw) * s.reach, 0, s.at.z - Math.cos(yaw) * s.reach);
      ev.push(...run(sim, DT));
      half = Math.max(half, sim.watching!.seen);
    }
    expect(half).toBeGreaterThan(0.9);
    expect(types(ev)).toContain('spotted');
    expect(sim.hp).toBe(MAX_HP - WATCH.damage);
    expect(sim.shell).toBe(SHELL.max);
    expect(sim.watching!.wait).toBeGreaterThan(0); // (a moment before anything can see you again)
    const woke = ev.find((e) => e.type === 'alarm');
    expect(woke && woke.type === 'alarm' && woke.woke.length).toBeGreaterThan(0);
  });

  it('behind a statue, nothing; and out of the light it drains', () => {
    const sim = at(0, 0, 84);
    sim.watching!.seen = 0.6;
    sim.watching!.since = 0;
    run(sim, 0.2);
    expect(sim.watching!.seen).toBeCloseTo(0.6);
    run(sim, 2.5);
    expect(sim.watching!.seen).toBe(0);
    // A lamp's lens, a statue, you: no
    const lens = sim.watching!.lamps[0].cone.lens, d = { x: -3.4 - lens.x, z: 70 - lens.z }, l = Math.hypot(d.x, d.z);
    expect(sim.sight(lens, v3(-3.4 + (d.x / l) * 1.7, 1.1, 70 + (d.z / l) * 1.7)).clear).toBe(false);
  });

  it("a watcher's shutter takes a hit in front, and it turns to look; from behind it breaks", () => {
    const w = createSeen(WATCHED).watchers[0];
    const f = { x: -Math.sin(w.yaw), z: -Math.cos(w.yaw) };
    const front = v3(w.pos.x + f.x * 4, 0, w.pos.z + f.z * 4), back = v3(w.pos.x - f.x * 4, 0, w.pos.z - f.z * 4);
    expect(hitWatcher(w, 9, front)).toBe('glanced');
    expect(w.stare).toBeGreaterThan(0);
    expect(hitWatcher(w, 1, back)).toBe('hit');
    expect(hitWatcher(w, 1, back)).toBe('broke');
    expect(w.alive).toBe(false);
  });

  it("the Edge Blade in a watcher's back does it at once", () => {
    const sim = at(0, 0, 14.4, ['edgeBlade']);
    const k = sim.watching!.watchers[0];
    run(sim, 1.5);
    sim.watching!.wait = 9;
    sim.player.pos = v3(k.pos.x + Math.sin(k.yaw) * 1.6, 0, k.pos.z + Math.cos(k.yaw) * 1.6);
    sim.player.yaw = k.yaw;
    sim.player.pitch = -0.15;
    const ev = [...run(sim, DT, { meleePressed: true }), ...run(sim, 0.4)];
    expect(types(ev)).toContain('watcherBroke');
  });

  it("the archive's fuse: shot, its lamps are out a while; then they're back", () => {
    const sim = at(FUSE.x - 4, FUSE.y - 1.7, FUSE.z);
    for (const k of sim.watching!.watchers) k.alive = false;
    sim.watching!.wait = 99;
    sim.player.yaw = -Math.PI / 2;
    const eye = sim.eye();
    sim.player.pitch = Math.atan2(FUSE.y - eye.y, FUSE.x - eye.x);
    const ev = [...run(sim, DT, { firePressed: true, fireHeld: true }), ...run(sim, 0.5)];
    expect(types(ev)).toContain('fuseOut');
    expect(sim.watching!.fuses[0]).toBeGreaterThan(WATCH.fuse.out - 1);
    sim.player.pos = v3(14.6, LEVELS.archive, -4.4); // (off the lamp's way, on its floor)
    expect(types(run(sim, WATCH.fuse.out))).toContain('fuseBack');
  });

  it("the loose light: as it's set, it doesn't get home; with the right mirrors turned it does, and the door lifts", () => {
    const B = WATCHED.beam!, sim = at(13.6, LEVELS.lens, -2.6);
    sim.watching!.wait = 99;
    const see = (a: Vec3, b: Vec3) => sim.sight(a, b);
    const first = B.mirrors.map((m) => m.turn);
    expect(traceBeam(B, first, see).home).toBe(false);
    const ways = [...Array(2 ** B.mirrors.length).keys()].map((n) => B.mirrors.map((_, i) => ((n >> i) & 1) as 0 | 1)).filter((t) => traceBeam(B, t, see).home);
    expect(ways).toHaveLength(1); // (one way round)
    expect(ways[0].filter((t, i) => t !== first[i]).length).toBeGreaterThanOrEqual(2);
    expect(sim.solids.some((b) => (b as { group?: string }).group === GATE)).toBe(true);
    sim.watching!.beam!.turns = ways[0];
    expect(types(run(sim, 0.1))).toContain('beamHome');
    expect(sim.solids.some((b) => (b as { group?: string }).group === GATE)).toBe(false);
    expect(CELL.y).toBe(B.from.y);
  });

  it('it burns you: over it or under it', () => {
    const y = WATCHED.beam!.from.y;
    const hits = (body: typeof PLAYER_BODY, up: number) => { const b = bodyBox(v3(5, LEVELS.lens + up, -4), body); return b.min.y < y + 0.12 && b.max.y > y - 0.12; };
    expect(hits(PLAYER_BODY, 0)).toBe(true);
    expect(hits(SLIDE_BODY, 0)).toBe(false);
    expect(hits(PLAYER_BODY, 1.5)).toBe(false);
    const sim = at(5, LEVELS.lens, -4);
    sim.watching!.wait = 99;
    expect(types(run(sim, 0.05))).toContain('beamBurn');
  });

  it("the great eye: ticks, then opens. Every box in the shaft's a place it can't see", () => {
    const sim = at(-13.8, LEVELS.shaft, 2.7);
    const ev = run(sim, WATCH.eye.every + 0.5).filter((e) => e.type === 'greatEye').map((e) => (e.type === 'greatEye' ? e.what : ''));
    expect(ev.slice(0, 5)).toEqual(['warn', 'tick', 'tick', 'open', 'shut']);
    for (const k of STEPS) {
      const spots = [-1.2, -0.7, -0.2, 0.4].map((d) => v3(k.x + k.dir.x * d, k.y + 1.1, k.z + k.dir.z * d));
      const hid = spots.some((q) => !sim.sight(EYE, q).clear);
      if (k.booth) expect(hid, `step ${k.i}`).toBe(true);
    }
    // On the steps between, it sees you
    const open = STEPS.filter((k) => !k.booth && sim.sight(EYE, v3(k.x + k.dir.x * 1.4, k.y + 1.1, k.z + k.dir.z * 1.4)).clear);
    expect(open.length).toBeGreaterThan(5);
  });

  it('a cradle goes there and back, waiting at each end, and takes you with it', () => {
    const m = MISSION4.movers![1];
    expect(moverAt(m, 0)).toBe(0);
    expect(moverAt(m, m.wait + m.time + 0.1)).toBe(1);
    const sim = at(-19, m.boxes[0].max.y, -2.5);
    sim.watching!.wait = 99;
    run(sim, m.wait + m.time + 0.3);
    expect(sim.player.pos.y).toBeGreaterThan(m.boxes[0].max.y + m.by.y - 0.1);
    expect(sim.player.grounded).toBe(true);
  });
});

describe('the climb', () => {
  it('has lines for every trigger, and a note', () => {
    for (const t of MISSION4.triggers!) expect(LINES[t.id], t.id).toBeDefined();
    for (const n of MISSION4.notes!) expect(NOTES[n.id]).toBeDefined();
    expect(MISSION4.boss!.kind).toBe('ray');
  });

  it('every checkpoint stands you on something, in the dark', () => {
    const sim = at(0, 0, 84);
    for (const c of MISSION4.checkpoints) {
      const body = bodyBox({ ...c.spawn, y: c.spawn.y + 0.05 }, PLAYER_BODY);
      const clear = !sim.solids.some((b) => b.min.x < body.max.x && b.max.x > body.min.x && b.min.y < body.max.y && b.max.y > body.min.y && b.min.z < body.max.z && b.max.z > body.min.z);
      expect(clear, JSON.stringify(c.spawn)).toBe(true);
      expect(sim.sight({ ...c.spawn, y: c.spawn.y + 0.3 }, { ...c.spawn, y: c.spawn.y - 0.6 }).clear, JSON.stringify(c.spawn)).toBe(false);
    }
  });

  it('minding the light, you get to the top alive; not minding it costs you a lot more', () => {
    const mind = climb(2, { max: 420 }), blind = climb(2, { blind: true, max: 420 });
    expect(mind.done).toBe(true);
    expect(mind.deaths).toBe(0);
    expect(blind.done).toBe(true); // (it can be done: checkpoints)
    expect(blind.caught).toBeGreaterThan(mind.caught * 1.4);
    expect(blind.deaths).toBeGreaterThan(0);
  }, 60000);
});

/** RAY, on its own, with you at `feet`. */
function alone(rng = () => 0.5) {
  const b = createBoss({ kind: 'ray', pos: v3(0, 0, 0), arena: [v3(0, 0, 0)] });
  b.mode = 'idle';
  b.last = 'intro';
  b.fade = 1; // (it's come in)
  b.pos = v3(0, RAY.hover, 0);
  const c: BossContext = { feet: v3(0, 0, 9), chest: v3(0, 1.1, 9), rng, sight: () => ({ clear: true }) };
  const go = (s: number, move?: (t: number) => void) => {
    const out = [];
    for (let t = 0; t < s; t += DT) { move?.(t); c.chest = v3(c.feet.x, c.feet.y + 1.1, c.feet.z); c.body = bodyBox(c.feet, PLAYER_BODY); out.push(stepBoss(b, DT, c).ray!); }
    return out;
  };
  return { b, c, go };
}
const to = (b: Boss, mode: Boss['mode'], shots = 1) => { b.mode = mode; b.t = 0; Object.assign(b.ray!, { stage: 'warm', st: 0, hurt: 0, ticks: 0, arms: [], shots }); };

describe('RAY', () => {
  it('its lid shut, shots glance off; it has to open it to look at you', () => {
    const { b } = alone();
    expect(damageBoss(b, 1, 'buster')).toBe('guarded');
    to(b, 'gaze');
    expect(rayOpen(b)).toBe(true);
    expect(damageBoss(b, 1, 'buster')).toBe('hit');
  });

  it('its line follows you, stops, fires: stood still you are hit; off it once it has stopped, not', () => {
    const stood = alone();
    to(stood.b, 'gaze');
    expect(stood.go(2).flatMap((o) => o.hurts)).toHaveLength(1);
    const moved = alone();
    to(moved.b, 'gaze');
    const out = moved.go(2, () => { if (moved.b.ray!.stage === 'aim') moved.c.feet.x += 7 * DT; });
    expect(out.some((o) => o.snipe)).toBe(true);
    expect(out.flatMap((o) => o.hurts)).toHaveLength(0);
  });

  it('hurt enough while it stares, it blinks: down, open', () => {
    const { b } = alone();
    to(b, 'gaze');
    for (let i = 0; i < 40 && b.mode === 'gaze'; i++) damageBoss(b, 1, 'buster');
    expect(b.mode).toBe('dazed');
    expect(rayOpen(b)).toBe(true);
    // A big blast does it at once; and then not again for a while
    const two = alone().b;
    to(two, 'gaze');
    damageBoss(two, RAY.gaze.power, 'buster');
    expect(two.mode).toBe('dazed');
    to(two, 'gaze');
    damageBoss(two, RAY.gaze.power, 'buster');
    expect(two.mode).toBe('gaze');
  });

  it('its arms: jump the low, slide under the high', () => {
    const r = alone().b.ray!, feet = v3(0, 0, 8), low = { a: 0, w: 1, y: RAY.arms.low }, high = { ...low, y: RAY.arms.high };
    const hit = (m: typeof low, up: number, body = PLAYER_BODY) => armHits(r, m, { feet: { ...feet, y: up }, body: bodyBox({ ...feet, y: up }, body) });
    expect(hit(low, 0)).toBe(true);
    expect(hit(low, 1)).toBe(false);
    expect(hit(high, 0)).toBe(true);
    expect(hit(high, 0, SLIDE_BODY)).toBe(false);
    expect(armHits(r, { ...low, a: 1 }, { feet, body: bodyBox(feet, PLAYER_BODY) })).toBe(false);
  });

  it('its flash: looking at it costs you; looking away, or a column between, nothing. It is spent after', () => {
    const try1 = (look: Vec3, clear: boolean) => {
      const { b, c, go } = alone();
      to(b, 'flash');
      Object.assign(c, { eye: v3(0, 1.5, 9), look, sight: () => (clear ? { clear: true } : { clear: false, at: v3(0, 1, 4) }) });
      const hurts = go(RAY.flash.warn[0] + 0.1).flatMap((o) => o.hurts).length;
      expect(b.mode).toBe('dazed');
      return hurts;
    };
    expect(try1(v3(0, 0, -1), true)).toBe(1);
    expect(try1(v3(0, 0, 1), true)).toBe(0);
    expect(try1(v3(0, 0, -1), false)).toBe(0);
  });

  it('its suns, sent back, go in the eye', () => {
    const { b } = alone();
    to(b, 'suns', 3);
    const hp = b.hp;
    expect(raySunned(b)).toBe(true);
    expect(b.hp).toBe(hp - RAY.suns.back);
    expect(b.mode).toBe('dazed');
  });

  it('each act ends where it should; the second is dark, with two reflections', () => {
    const { b, go } = alone();
    to(b, 'dazed');
    for (let i = 0; i < 60; i++) damageBoss(b, 12, 'buster');
    expect(b.hp).toBeCloseTo(rayFloor(b));
    go(RAY.phase.time + RAY.hunt.fade + 0.6);
    expect(b.ray!.act).toBe(2);
    expect(b.ray!.dark).toBe(true);
    expect(b.mode).toBe('hunt');
    expect(rayCones(b)).toHaveLength(1 + RAY.hunt.copies);
  });

  it('in the dark: hit it hard from behind, close, and it never saw you; from in front it did', () => {
    const { b } = alone();
    b.ray!.act = 2;
    b.hp = RAY.hp * 0.6;
    const hunt = () => { to(b, 'hunt'); b.yaw = 0; b.ray!.seen = 0; };
    hunt();
    const behind = v3(b.pos.x, 0, b.pos.z + 5), ahead = v3(b.pos.x, 0, b.pos.z - 9);
    let hp = b.hp;
    damageBoss(b, 3, 'buster', undefined, undefined, behind);
    expect(b.mode).toBe('dazed');
    expect(hp - b.hp).toBeGreaterThan(RAY.hunt.damage);
    hunt();
    hp = b.hp;
    damageBoss(b, 3, 'buster', undefined, undefined, ahead);
    expect(b.mode).toBe('hunt');
    expect(hp - b.hp).toBeLessThan(RAY.hunt.damage);
  });

  it('with nothing left it has one last look in it: sent back three times, it ends', () => {
    const { b, go } = alone();
    b.ray!.act = 3;
    b.hp = 1;
    to(b, 'dazed');
    go(0.05);
    expect(b.mode).toBe('last');
    for (let n = 0; n < RAY.last.need; n++) {
      for (let t = 0; t < 5 && !b.ray!.sun?.mine; t += DT) go(DT);
      expect(b.ray!.sun!.mine).toBe(true);
      sendLastSun(b);
    }
    go(3);
    expect(b.mode === 'dying' || b.mode === 'dead').toBe(true);
  });

  it("the first time there's its cinematic; a retry goes straight to it, its columns stood up again", () => {
    const sim = roomSim(1, false);
    run(sim, 0.1);
    expect(sim.cinema).toBe(true);
    const shots = run(sim, RAY.cine.end + 0.2).filter((e) => e.type === 'snipe');
    expect(shots).toHaveLength(1);
    expect(sim.hp).toBe(MAX_HP);
    expect(sim.boss!.mode).toBe('idle');
    const columns = () => new Set(sim.solids.map((b) => (b as { group?: string }).group).filter((g) => g?.startsWith(COVER))).size;
    sim.cullGroup(`${COVER}0`, 'broken');
    expect(columns()).toBe(COLUMNS.length - 1);
    sim.hurt(99, null, true, true);
    run(sim, 2.5);
    expect(columns()).toBe(COLUMNS.length);
    sim.player.pos = v3(0, LEVELS.lantern, 10);
    run(sim, 0.1);
    expect(sim.boss!.mode).toBe('intro');
    expect(sim.cinema).toBe(false);
  });

  it('off the roof in the fight puts you back in the room', () => {
    const sim = roomSim(1);
    run(sim, 2);
    sim.player.pos = v3(30, LEVELS.lantern, 0);
    expect(types(run(sim, 3))).toContain('pit');
    expect(sim.player.pos.y).toBeGreaterThan(LEVELS.lantern - 0.5);
  });

  it('played well, it is a fair fight, and a couple of minutes of it; played badly, you mostly lose', () => {
    const good = [1, 2, 3, 5].map((s) => fightRay(s, { skill: 0.95 }));
    expect(good.filter((r) => r.won).length).toBeGreaterThanOrEqual(3);
    for (const r of good) if (r.won) { expect(r.t).toBeGreaterThan(80); expect(r.t).toBeLessThan(240); }
    const bad = [1, 2, 3, 4].map((s) => fightRay(s, { plain: true }));
    const mean = (l: typeof good) => l.reduce((n, r) => n + r.taken, 0) / l.length;
    expect(mean(bad)).toBeGreaterThan(mean(good) * 1.8);
  }, 60000);

  it('beaten, it gives the Ray Line', () => {
    const r = fightRay(2, { skill: 0.95 });
    expect(r.won).toBe(true);
    expect(types(run(r.sim, 12))).toContain('toolGot');
    expect(r.sim.tools.has('rayLine')).toBe(true);
  }, 30000);
});

describe('the Ray Line', () => {
  it('pulls you up to an anchor you aim at, and lets go with a hop', () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: ['rayLine', 'springBoots'] });
    const a = HAULER.anchors![0];
    sim.player.pos = v3(a.x, 0, a.z - 4);
    sim.player.yaw = Math.PI; // facing +Z
    sim.player.pitch = Math.atan2(a.y - 1.55, 4);
    let ev = run(sim, DT, { linePressed: true });
    expect(ev.some((e) => e.type === 'lineFired')).toBe(true);
    expect(sim.line).not.toBeNull();
    // Pulled in until it lets go
    let ended = false;
    for (let t = 0; t < 1 && !ended; t += DT) ended = run(sim, DT).some((e) => e.type === 'lineEnd');
    expect(ended).toBe(true);
    expect(Math.hypot(sim.chest().x - a.x, sim.chest().y - a.y, sim.chest().z - a.z)).toBeLessThan(LINE.arrive + 0.6);
    expect(sim.player.vel.y).toBeGreaterThan(0);
  });

  it("does nothing without it; with nothing to aim at it misses", () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: [] });
    const a = HAULER.anchors![0];
    sim.player.pos = v3(a.x, 0, a.z - 4);
    sim.player.yaw = Math.PI;
    sim.player.pitch = Math.atan2(a.y - 1.55, 4);
    expect(run(sim, DT, { linePressed: true }).some((e) => e.type === 'lineFired')).toBe(false);
    const other = new Sim(HAULER, () => 0.5, [], { tools: ['rayLine'] });
    other.player.pos = v3(a.x, 0, a.z - 4);
    other.player.yaw = 0; // facing away
    other.player.pitch = 0;
    // It still flicks out (so you know it's there), but grabs nothing: after a moment waiting for a lock (LINE.buffer)
    const ev = [...run(other, DT, { linePressed: true }), ...run(other, LINE.buffer + 0.05)];
    expect(ev.find((e) => e.type === 'lineFired')).toMatchObject({ miss: true });
    expect(other.line).toBeNull();
    expect(other.lineAim()).toBe(-1);
  });

  it('aimed at a small machine, it yanks it to you', () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: ['rayLine'] });
    const p = sim.player.pos;
    const drone = createEnemy({ kind: 'drone', pos: v3(p.x, p.y + 1.6, p.z - 12) });
    sim.enemies.push(drone);
    sim.player.yaw = 0;
    sim.player.pitch = 0;
    const ev = run(sim, DT, { linePressed: true });
    expect(ev.find((e) => e.type === 'lineFired')).toMatchObject({ yank: true });
    expect(drone.alive).toBe(true);
    expect(Math.hypot(drone.pos.x - p.x, drone.pos.z - p.z)).toBeLessThan(LINE.yankTo + DRONE.strafe + 0.1);
  });

  it("a yanked machine lands out of reach, dazed a moment: it can't hurt you, then it's itself again", () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: ['rayLine'] });
    const p = sim.player.pos;
    const hopper = createEnemy({ kind: 'hopper', pos: v3(p.x, p.y + 0.6, p.z - 12) });
    sim.enemies.push(hopper);
    sim.player.yaw = 0;
    sim.player.pitch = 0;
    run(sim, DT, { linePressed: true });
    const d = Math.hypot(hopper.pos.x - p.x, hopper.pos.z - p.z);
    expect(d).toBeGreaterThan(MINE.blast); // (out past a mine's blast too)
    expect(d).toBeLessThanOrEqual(LINE.yankTo + 0.01);
    expect(hopper.dazed).toBeGreaterThan(0);
    // Dazed: put it right on top of you, and it still doesn't hurt
    const hp = sim.hp;
    hopper.pos = v3(p.x, p.y + 0.6, p.z);
    run(sim, LINE.yankDaze * 0.8);
    expect(sim.hp).toBe(hp);
    run(sim, LINE.yankDaze);
    expect(hopper.dazed).toBe(0);
  });

  it('a yanked machine stops short of a wall between you', () => {
    const sim = new Sim(HAULER, () => 0.5, [], { tools: ['rayLine'] });
    const p = sim.player.pos;
    const drone = createEnemy({ kind: 'drone', pos: v3(p.x, p.y + 1.6, p.z - 12) });
    sim.enemies.push(drone);
    const wall = { kind: 'wall' as const, min: v3(p.x - 3, p.y - 1, p.z - 3.2), max: v3(p.x + 3, p.y + 1.2, p.z - 3) }; // low: the line sees over it, a drone (held at chest height) does not
    (sim.solids as typeof wall[]).push(wall);
    sim.player.yaw = 0;
    sim.player.pitch = 0;
    run(sim, DT, { linePressed: true });
    expect(drone.pos.z).toBeGreaterThan(wall.max.z);
  });
});
