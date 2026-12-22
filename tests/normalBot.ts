// A bot that fights NORMAL in its hall (the real sim): gets it between a weight and a wall and walks into that wall; gets
// out from under what falls; jumps its ripples; up the pillars and round the balconies for the locks, out of its bands;
// and in the fall, off to one side of whatever's coming up. `skill` 0..1: how often it reads a move at all. `plain`:
// runs about and shoots, and never touches a wall on purpose.
import type { Vec3 } from '../src/game/collision';
import { LEDGE, NORMAL, crushable, fallHeight, hallFloor, normalCentre, normalOpen } from '../src/game/normal';
import type { SimEvent, SimInput } from '../src/game/sim';
import { ARENA } from '../src/levels/mission6';
import { DT, idle, seeded } from './cityBot';
import { roomSim } from './roomBot';

export function hallSim(seed: number, seen = true) {
  const sim = roomSim(seed);
  if (seen) (sim as unknown as { normalSeen: boolean }).normalSeen = true;
  sim.player.pos = { x: 0, y: 0, z: ARENA.centre.z + 10 };
  sim.player.yaw = 0;
  return sim;
}
export function fightNormal(seed: number, o: { skill?: number; plain?: boolean; max?: number; onStep?: (sim: ReturnType<typeof hallSim>, evs: SimEvent[]) => void } = {}) {
  const sim = hallSim(seed), rng = seeded(seed * 77 + 5), skill = o.skill ?? 0.85, c = ARENA.centre, h = ARENA.half, f = hallFloor(ARENA);
  const cues: Record<string, number> = {}, hurts: Record<string, number> = {}, acts: number[] = [];
  let key = '', reads = true, t = 0, lastJump = -9, taken = 0, minHp = 99, started = 0, side = 1, act = 0, rapid = 0, plan: Vec3 | null = null, wander: Vec3 = { x: 0, y: 0, z: 0 }, wanderT = 0;
  const done = (won: boolean) => ({ won, t: t - started, act: sim.boss!.normal!.act, mode: sim.boss!.mode, hp: sim.boss!.hp, cues, hurts, taken, minHp, acts, sim });
  for (; t < (o.max ?? 300); t += DT) {
    const b = sim.boss!, p = sim.player, n = b.normal!, k = `${b.mode}${n.n}${n.rocks.length}`;
    if (k !== key) { key = k; reads = !o.plain && rng() < skill; if (rng() < 0.2) side = -side; }
    rapid = (rapid + 1) % 12;
    const inp: SimInput = { ...idle };
    let mx = 0, mz = 0, jump = false, aim: Vec3 | null = null;
    const go = (x: number, z: number, near = 0.4) => { const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); if (d > near) { mx = dx / d; mz = dz / d; } else mx = mz = 0; return d; };
    const near = (q: { x: number; z: number }) => Math.hypot(q.x - p.pos.x, q.z - p.pos.z);
    if (b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dead' && b.mode !== 'dying' && sim.dying <= 0) {
      if (!started) started = t;
      if (n.act !== act) { act = n.act; acts.push(Math.round(t - started)); }
      const heart = normalCentre(b);
      if ((wanderT -= DT) < 0) { wanderT = 1.5 + rng(); wander = { x: c.x + (rng() * 2 - 1) * 10, y: 0, z: c.z + (rng() * 2 - 1) * 10 }; }
      go(wander.x, wander.z);
      aim = heart;
      if (o.plain) { /* (round and round) */ }
      else if (n.act <= 2) {
        if (normalOpen(b)) { plan = null; go(heart.x, heart.z, 9); }
        else if (crushable(b)) {
          // A wall it's in the way of a weight to: go and walk into it
          const lined = sim.lined.map((l) => l.dir);
          if (!plan || !lined.some((d) => d.x === plan!.x && d.z === plan!.z)) plan = lined.sort((q, w) => near({ x: c.x + q.x * h, z: c.z + q.z * h }) - near({ x: c.x + w.x * h, z: c.z + w.z * h }))[0] ?? null;
          if (plan) {
            const px = c.x + plan.x * h, pz = c.z + plan.z * h, off = plan.x ? p.pos.z - c.z : p.pos.x - c.x, out = plan.x ? Math.abs(px - p.pos.x) : Math.abs(pz - p.pos.z);
            if (Math.abs(off) > 3 && out < 2) go(plan.x ? p.pos.x : px, plan.x ? pz : p.pos.z);
            else go(px, pz, 0);
          }
        } else plan = null;
      } else if (n.act === 3) {
        const top = f + LEDGE.top, up = p.pos.y > top - 0.5, i = n.locks.map((l, j) => ({ l, j })).filter((q) => q.l.hp > 0).sort((q, w) => near(q.l.pos) - near(w.l.pos))[0];
        if (sim.boots) go(sim.boots.x, sim.boots.z, 0);
        else if (!up) {
          // The nearest pillar, head on
          const pillars = [-1, 1].flatMap((s) => [-1, 1].flatMap((q) => [{ x: c.x + s * LEDGE.pillars, z: c.z + q * (h - LEDGE.depth), nx: 0, nz: q }, { x: c.x + q * (h - LEDGE.depth), z: c.z + s * LEDGE.pillars, nx: q, nz: 0 }]));
          const k = pillars.sort((q, w) => near(q) - near(w))[0], along = k.nx ? p.pos.z - k.z : p.pos.x - k.x;
          if (Math.max(Math.abs(p.pos.x - c.x), Math.abs(p.pos.z - c.z)) > h - LEDGE.depth + 0.3 && p.pos.y < top - 1.8) go(c.x, c.z); // (out from under the balcony)
          else if (Math.abs(along) > 0.6 && p.pos.y < f + 0.5) go(k.x - k.nx * 1.2, k.z - k.nz * 1.2, 0.2);
          else { mx = k.nx; mz = k.nz; }
        } else if (b.mode === 'dazed') { mx = mz = 0; }
        else if (i) {
          // Round the balconies to the lock, keeping to the wall side
          const e = h - 1.6, on = (q: { x: number; z: number }) => (Math.abs(q.z - c.z) > Math.abs(q.x - c.x) ? (q.z > c.z ? 0 : 2) : q.x > c.x ? 1 : 3);
          const s = i.l.pos, mine = on(p.pos), his = i.j;
          if (mine === his) { aim = i.l.pos; go(s.x - (his === 1 ? 1 : his === 3 ? -1 : 2.5), s.z - (his === 0 ? 1 : his === 2 ? -1 : 2.5), 1.4); }
          else { const step = ((his - mine + 4) % 4) === 3 ? -1 : 1, nx = (mine + step + 4) % 4, corner = [mine, nx].reduce((q, w) => ({ x: w === 1 ? c.x + e : w === 3 ? c.x - e : q.x, z: w === 0 ? c.z + e : w === 2 ? c.z - e : q.z }), { x: c.x, z: c.z }); go(corner.x, corner.z, 0); }
          if (sim.eye().y > top && mine === his) aim = i.l.pos;
        }
        if (reads) for (const q of n.bands) if (Math.abs((q.dir.x ? p.pos.z : p.pos.x) - q.across) < NORMAL.bandWidth / 2 + 0.7 && up) {
          const way = (q.dir.x ? p.pos.z - c.z : p.pos.x - c.x) > 0 ? -1 : 1;
          mx = q.dir.x ? 0 : way; mz = q.dir.x ? way : 0;
        }
      } else if (n.act === 4) {
        const F = fallHeight(ARENA);
        go(c.x, c.z, 4);
        if (reads) {
          const r = n.rocks.filter((q) => q.y < F + 1 && q.y > F - 34 && near(q) < q.r + 1.3).sort((q, w) => w.y - q.y)[0];
          if (r) { const d = near(r) || 1; mx = d < 0.2 ? side : (p.pos.x - r.x) / d; mz = d < 0.2 ? 0 : (p.pos.z - r.z) / d; }
          if (b.mode === 'lunge') { const d = near(n.target); if (d < 4) { mx = d < 0.2 ? side : (p.pos.x - n.target.x) / d; mz = d < 0.2 ? 0 : (p.pos.z - n.target.z) / d; } }
        }
      }
      if (reads || (!o.plain && rng() < 0.02)) for (const w of n.waves) { const d = near(w.centre) - w.r; if (d > 0 && d < 1.6 && p.grounded) jump = true; }
      // Out from under what's coming down
      if (reads) for (const w of sim.weights) if (w.state === 'fall' && w.spec.room === 'arena' && w.pos.y > p.pos.y) {
        const dx = p.pos.x - w.pos.x, dz = p.pos.z - w.pos.z;
        if (Math.abs(dx) < w.half + 0.7 && Math.abs(dz) < w.half + 0.7) { if (Math.abs(dx) > Math.abs(dz)) { mx = Math.sign(dx) || 1; mz = 0; } else { mx = 0; mz = Math.sign(dz) || 1; } }
      }
      // Round NORMAL, not through it; over what's in the way
      const clear = near(b.pos);
      if (n.act <= 2 && clear < 5.5 && b.mode !== 'dazed' && Math.abs(b.pos.y - p.pos.y) < 6) { const ax = (p.pos.x - b.pos.x) / clear, az = (p.pos.z - b.pos.z) / clear; mx = mx * 0.5 + ax - az * 0.6 * side; mz = mz * 0.5 + az + ax * 0.6 * side; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l; }
      const shut = !normalOpen(b) && aim === heart;
      if (aim) { inp.fireHeld = !shut || !!o.plain; inp.firePressed = inp.fireHeld && rapid === 0; inp.blastPressed = sim.blastWait === 0 && !shut; }
      if (n.act <= 2 && p.grounded && Math.hypot(p.vel.x, p.vel.z) < 1 && Math.hypot(mx, mz) > 0.5 && !plan) jump = true;
      if (!p.grounded && p.airJumps > 0 && p.vel.y < 0 && n.act <= 2 && sim.weights.some((w) => w.state === 'rest' && Math.abs(w.pos.x - p.pos.x) < 2.4 && Math.abs(w.pos.z - p.pos.z) < 2.4)) jump = true;
      if (plan && p.grounded && sim.weights.some((w) => w.state === 'rest' && w.spec.room === 'arena' && Math.abs(w.pos.x - p.pos.x - mx) < 2.3 && Math.abs(w.pos.z - p.pos.z - mz) < 2.3)) jump = true;
    }
    const e = sim.eye(), look = aim ?? normalCentre(b);
    p.yaw = Math.atan2(-(look.x - e.x), -(look.z - e.z));
    p.pitch = Math.atan2(look.y - e.y, Math.hypot(look.x - e.x, look.z - e.z));
    const fw = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }, q = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
    inp.moveZ = mx * fw.x + mz * fw.z;
    inp.moveX = mx * q.x + mz * q.z;
    if (jump && t - lastJump > 0.3) { inp.jumpPressed = true; lastJump = t; }
    inp.jumpHeld = true;
    sim.step(inp, DT);
    const evs = sim.drain() as SimEvent[];
    o.onStep?.(sim, evs);
    for (const ev of evs) {
      if (ev.type === 'normal') cues[ev.what] = (cues[ev.what] ?? 0) + 1;
      if (ev.type === 'shellHit' || ev.type === 'hurt') { taken += ev.amount; const by = `${n.act}${sim.hurtBy || b.mode}`; hurts[by] = (hurts[by] ?? 0) + ev.amount; minHp = Math.min(minHp, sim.hp); }
      if (ev.type === 'died') return done(false);
      if (ev.type === 'bossDefeated') return done(true);
    }
    sim.hurtBy = '';
  }
  return done(false);
}
