// A bot that fights CLIP on its island (the real sim): shoves the sheet over it, shoots it when it's in the world, keeps
// moving; dashes through its walls and into its cage; runs it down. `skill` 0..1: how often it reads a move at all.
// `plain`: runs about shooting at CLIP itself, wherever it is.
import type { Vec3 } from '../src/game/collision';
import { CLIP, LAST_CAGE, RUN, clipCentre, clipTangible } from '../src/game/clip';
import type { SimEvent, SimInput } from '../src/game/sim';
import { ISLAND } from '../src/levels/mission7';
import { DT, idle, seeded } from './cityBot';
import { planeSim } from './planeBot';

export function islandSim(seed: number, seen = true) {
  const sim = planeSim(seed);
  if (seen) (sim as unknown as { clipSeen: boolean }).clipSeen = true;
  sim.checkpoint = { area: null, spawn: { x: 0, y: ISLAND.y, z: ISLAND.z + 24 }, yaw: 0 };
  sim.player.pos = { x: 0, y: ISLAND.y, z: ISLAND.z + 9 };
  sim.player.yaw = 0;
  return sim;
}
interface Fight { skill?: number; plain?: boolean; max?: number; onStep?: (sim: ReturnType<typeof islandSim>, evs: SimEvent[]) => void }
export function fightClip(seed: number, o: Fight = {}) {
  const sim = islandSim(seed), bot = clipBot(sim, seed, o);
  let evs: SimEvent[] = [];
  for (;;) {
    const n = bot.next(evs);
    if (n.done) return n.value;
    sim.step(n.value, DT);
    evs = sim.drain() as SimEvent[];
  }
}
/** What it does each step, given what happened in the last one (so it can drive the game in the browser too). */
export function* clipBot(sim: ReturnType<typeof islandSim>, seed: number, o: Fight = {}): Generator<SimInput, { won: boolean; t: number; act: number; mode: string; hp: number; cues: Record<string, number>; hurts: Record<string, number>; taken: number; minHp: number; acts: number[]; pits: number; edge: number; run: number; sim: ReturnType<typeof islandSim> }, SimEvent[]> {
  const rng = seeded(seed * 77 + 5), skill = o.skill ?? 0.85, c = ISLAND, h = CLIP.half;
  const cues: Record<string, number> = {}, hurts: Record<string, number> = {}, acts: number[] = [];
  let key = '', reads = true, t = 0, lastJump = -9, taken = 0, minHp = 99, started = 0, act = 0, rapid = 0, wander: Vec3 = { ...c }, wanderT = 0, pits = 0, slideAt = -1, run = -1, edge = 99, last = '', wallKey: unknown = null, wallReads = true;
  const done = (won: boolean) => ({ won, t: t - started, act: sim.boss!.clip!.act, mode: sim.boss!.mode, hp: sim.boss!.hp, cues, hurts, taken, minHp, acts, pits, edge, run: run < 0 ? 0 : t - run, sim });
  for (; t < (o.max ?? 300); t += DT) {
    const b = sim.boss!, p = sim.player, n = b.clip!, k = `${b.mode}${n.round}${n.act}`;
    if (k !== key) { key = k; reads = !o.plain && rng() < skill; }
    rapid = (rapid + 1) % 12;
    const inp: SimInput = { ...idle };
    let mx = 0, mz = 0, jump = false, aim: Vec3 | null = null;
    const go = (x: number, z: number, near = 0.4) => { const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); if (d > near) { mx = dx / d; mz = dz / d; } else mx = mz = 0; return d; };
    if (b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dead' && sim.dying <= 0) {
      if (!started) started = t;
      if (n.act !== act) { act = n.act; acts.push(Math.round(t - started)); }
      aim = clipCentre(b);
      const floorAt = (x: number, z: number) => sim.solids.some((q) => x > q.min.x && x < q.max.x && z > q.min.z && z < q.max.z && q.max.y > p.pos.y - 0.6 && q.max.y < p.pos.y + 0.35);
      if (b.mode === 'dying') { mx = mz = 0; }
      else if (n.act <= 2) {
        // About the middle of what's drawn, never still
        const a = n.axis, x = a === 'z' ? 'x' : 'z', on = n.sheets.filter((s) => s.on);
        const lo = Math.max(c[a] - h + 1.5, ...on.filter((s) => s.sign > 0).map((s) => s.at + 1.2)), hi = Math.min(c[a] + h - 1.5, ...on.filter((s) => s.sign < 0).map((s) => s.at - 1.2));
        if ((wanderT -= DT) < 0) { wanderT = 1 + rng(); wander[x] = c[x] + (rng() * 2 - 1) * 8; wander[a] = lo + (0.3 + rng() * 0.6) * (hi - lo); }
        wander[a] = Math.max(lo, Math.min(hi, wander[a]));
        go(wander.x, wander.z);
        if (!o.plain && b.mode !== 'dazed' && b.mode !== 'phase') {
          // The sheet it's behind; or whichever's nearer, if it's too near
          const s = n.sheets[n.side], other = n.sheets[1 - n.side];
          aim = other.on && Math.abs(other.at - p.pos[a]) < 3.2 ? other.handle : s.handle;
          if (clipTangible(b)) aim = clipCentre(b);
        }
        if (reads && b.mode === 'dash') { const d = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) || 1; mx = (b.pos.z - p.pos.z) / d; mz = -(b.pos.x - p.pos.x) / d; if (!floorAt(p.pos.x + mx, p.pos.z + mz)) { mx = -mx; mz = -mz; } }
      } else if (n.act === 3) {
        if ((wanderT -= DT) < 0) { wanderT = 1.5 + rng(); wander = { x: c.x + (rng() * 2 - 1) * 8, y: 0, z: c.z + (rng() * 2 - 1) * 8 }; }
        go(wander.x, wander.z);
        // A wall coming: at it, up, and through
        const wall = n.walls.filter((w) => !w.hit && !w.passed && (p.pos[w.axis] - w.at) * w.dir > -0.4).sort((q, w) => Math.abs(p.pos[q.axis] - q.at) - Math.abs(p.pos[w.axis] - w.at))[0];
        if (wall && wall !== wallKey) { wallKey = wall; wallReads = !o.plain && rng() < skill; }
        const off = wall ? Math.abs(p.pos[wall.axis] - wall.at) : 99;
        if (wall && wallReads && off < 7) {
          mx = wall.axis === 'x' ? -wall.dir : 0; mz = wall.axis === 'z' ? -wall.dir : 0;
          if (off < 5.2 && p.grounded) jump = true;
          if (off < 3.6 && !p.grounded) inp.slidePressed = true;
        } else if (n.cage && n.locks === 0 && !o.plain && b.mode !== 'dazed') {
          const d = go(n.cage.x, n.cage.z, 0);
          if (d < 4.6 && p.grounded) jump = true;
          if (d < 3.9 && !p.grounded && p.vel.y < 4) inp.slidePressed = true;
        }
      } else if (n.act === 4) {
        const z = p.pos.z - c.z, i = RUN.findIndex((r) => z > r.z1 + 0.4), r = RUN[Math.max(0, i)];
        go(c.x + (z < r.z0 + 1.5 ? r.x : r.x), Math.max(c.z + LAST_CAGE, p.pos.z - 4), 0);
        if (b.mode === 'bolt') go(c.x, c.z - 10);
        const grounded = p.grounded, ahead = floorAt(p.pos.x + mx * 0.5, p.pos.z + mz * 0.5);
        if (grounded && !ahead) jump = true;
        if (!grounded && p.vel.y < 0 && p.airJumps > 0 && !sim.solids.some((q) => p.pos.x > q.min.x && p.pos.x < q.max.x && p.pos.z - 1.5 > q.min.z && p.pos.z - 1.5 < q.max.z && q.max.y < p.pos.y + 0.4 && q.max.y > c.y - 0.5)) jump = true;
        const g = [...RUN.slice(0, n.pasted).flatMap((q) => q.walls), LAST_CAGE + CLIP.cage.half].filter((q) => q < z).sort((q, w) => w - q)[0];
        if (g !== undefined && !o.plain) {
          if (z - g < 3.6 && z - g > 0.4 && grounded) jump = true;
          if (z - g < 3.2 && !grounded) inp.slidePressed = true;
          // (used it already: wait on the ground for it back)
          if (z - g < 1 && !grounded && sim.clipDash.used && sim.clipDash.t <= 0) mz = 1;
        }
      }
      inp.fireHeld = true; inp.firePressed = rapid === 0; inp.blastPressed = sim.blastWait === 0 && (n.act > 2 || b.mode === 'dazed' || !o.plain);
    }
    if (inp.slidePressed && t - slideAt < 0.12) inp.slidePressed = false; else if (inp.slidePressed) slideAt = t;
    const e = sim.eye(), look = aim ?? { x: p.pos.x + mx, y: e.y, z: p.pos.z + mz };
    p.yaw = Math.atan2(-(look.x - e.x), -(look.z - e.z));
    p.pitch = Math.atan2(look.y - e.y, Math.hypot(look.x - e.x, look.z - e.z));
    const fw = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }, q = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
    inp.moveZ = mx * fw.x + mz * fw.z;
    inp.moveX = mx * q.x + mz * q.z;
    if (jump && t - lastJump > 0.3) { inp.jumpPressed = true; lastJump = t; }
    inp.jumpHeld = true;
    const evs: SimEvent[] = yield inp;
    if (run >= 0 && t - run > 4 && sim.boss?.mode !== 'dying') edge = Math.min(edge, sim.collapse!.z - sim.player.pos.z);
    o.onStep?.(sim, evs);
    for (const ev of evs) {
      if (ev.type === 'clip') { cues[ev.what] = (cues[ev.what] ?? 0) + 1; if (ev.what === 'wiped' || ev.what === 'wallHit' || ev.what === 'streak') last = ev.what; }
      if (ev.type === 'collapseStart') run = t;
      if (ev.type === 'pit') { pits++; last = 'pit'; }
      if (ev.type === 'caught') { cues.edge = (cues.edge ?? 0) + 1; last = 'edge'; }
      if (ev.type === 'shellHit' || ev.type === 'hurt') { taken += ev.amount; const by = `${n.act}${last || b.mode}`; hurts[by] = (hurts[by] ?? 0) + ev.amount; minHp = Math.min(minHp, sim.hp); }
      if (ev.type === 'died') return done(false);
      if (ev.type === 'bossDefeated') return done(true);
    }
    last = '';
  }
  return done(false);
}
