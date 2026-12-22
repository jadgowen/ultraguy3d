// Somebody who gets out of the way of what EX draws (src/game/ex.ts): looks a second and a half ahead, tries going each
// way (and jumping), and goes the way that isn't hit. On a bare floor, at the speed he runs. To prove every pattern has a
// way out of it that a person's legs can take.
import type { Boss } from '../src/game/boss';
import { EX, type ExCtx, type ExMark, type ExPattern, type ExState, createEx, drawPattern, exHits, stepEx } from '../src/game/ex';

const RUN = 7, JUMP = 10, G = 30, STEP = 1 / 60;
interface You { x: number; y: number; z: number; vy: number }

/** Where a mark'll be, `s` on (only what a person would reckon on: things keep going as they are). */
const on = (m: ExMark, s: number, you: You): ExMark => {
  const q = { ...m, t: m.t + s, hit: false } as ExMark;
  if (q.kind === 'spokes') q.a += q.turn * s;
  if (q.kind === 'seeker') { const d = Math.hypot(you.x - q.pos.x, you.z - q.pos.z) || 1, go = Math.min(d, 4.2 * s); q.pos = { x: q.pos.x + ((you.x - q.pos.x) / d) * go, y: q.pos.y, z: q.pos.z + ((you.z - q.pos.z) / d) * go }; }
  if (q.kind === 'stare' && !q.seen) { const d = Math.hypot(you.x - q.pos.x, you.z - q.pos.z) || 1, go = Math.min(d, EX.stare.speed * s); q.pos = { x: q.pos.x + ((you.x - q.pos.x) / d) * go, y: q.pos.y, z: q.pos.z + ((you.z - q.pos.z) / d) * go }; }
  if (q.kind === 'ghost') { const at = q.trail[Math.min(q.trail.length - 1, Math.round(s / STEP))]; if (at) q.pos = at; }
  return q;
};

export function dodge(b: Boss, pattern: ExPattern, rng: () => number, o: { reach: number; walker?: boolean; start?: { x: number; z: number }; max?: number }) {
  const s: ExState = createEx(b), run = o.walker ? 10.5 : RUN, c = b.spawn;
  const you: You = { x: o.start?.x ?? c.x + 6, y: c.y, z: o.start?.z ?? c.z + 6, vy: 0 };
  let dir = { x: 0, z: 0 }, vel = { x: 0, y: 0, z: 0 }, look = { x: 0, y: 0, z: -1 }, think = 0, hits = 0, t = 0, moved = 0;
  const by: string[] = [];
  const floor = (x: number, z: number) => (Math.hypot(x - c.x, z - c.z) < o.reach ? c.y : null);
  const ctx = (): ExCtx => ({ feet: { x: you.x, y: you.y, z: you.z }, chest: { x: you.x, y: you.y + 0.9, z: you.z }, vel, yaw: 0, grounded: you.y <= c.y, eye: { x: you.x, y: you.y + 1.6, z: you.z }, look, safe: false, rng, floor, aloft: false });
  s.floorY = c.y;
  drawPattern(s, pattern, ctx());
  s.wait = 1e9;
  for (; t < (o.max ?? 12) && s.marks.length; t += STEP) {
    think -= STEP;
    if (think <= 0) {
      think = 0.066;
      let best = -1e9, leap = false;
      for (let k = -1; k < 24; k++) for (const jump of you.y <= c.y ? [-1, 0, 0.25, 0.5] : [-1]) {
        const d = k < 0 ? { x: 0, z: 0 } : { x: Math.cos((k / 24) * Math.PI * 2), z: Math.sin((k / 24) * Math.PI * 2) };
        // (standing's free; jumping's a last resort; what's soonest matters most)
        let score = (k < 0 ? 0.02 : 0) - (jump >= 0 ? 0.5 - jump * 0.4 : 0) + (d.x === dir.x && d.z === dir.z ? 0.05 : 0);
        const q = { ...you }, hit = new Set<ExMark>();
        for (let f = STEP; f < 1.6; f += STEP * 2) {
          const nx = q.x + d.x * run * STEP * 2, nz = q.z + d.z * run * STEP * 2;
          if (floor(nx, nz) !== null) { q.x = nx; q.z = nz; }
          if (jump >= 0 && f >= jump && f < jump + STEP * 2) q.vy = JUMP;
          q.vy -= G * STEP * 2; q.y = Math.max(c.y, q.y + q.vy * STEP * 2); if (q.y === c.y) q.vy = 0;
          for (const m of s.marks) {
            if (hit.has(m) || m.hit || m.t + f < 0) continue;
            if (exHits(on(m, f, q), { x: q.x, y: q.y, z: q.z }, { x: q.x, y: q.y + 0.9, z: q.z }, o.walker ? 2.4 : 1)) { hit.add(m); score -= 10 - f * 3; }
          }
        }
        if (score > best) { best = score; dir = d; leap = jump === 0; }
      }
      if (leap) { you.vy = JUMP; you.y += 0.001; }
      const s0 = s.marks.filter((m) => m.kind === 'stare') as (ExMark & { kind: 'stare' })[];
      // (turning to look at whichever's nearest)
      if (s0.length) { const m = s0.sort((a, q) => Math.hypot(a.pos.x - you.x, a.pos.z - you.z) - Math.hypot(q.pos.x - you.x, q.pos.z - you.z))[0], l = Math.hypot(m.pos.x - you.x, m.pos.z - you.z) || 1; look = { x: (m.pos.x - you.x) / l, y: 0, z: (m.pos.z - you.z) / l }; }
    }
    const nx = you.x + dir.x * run * STEP, nz = you.z + dir.z * run * STEP;
    if (floor(nx, nz) !== null) { you.x = nx; you.z = nz; vel = { x: dir.x * run, y: 0, z: dir.z * run }; moved += run * STEP * Math.hypot(dir.x, dir.z); } else vel = { x: 0, y: 0, z: 0 };
    you.vy -= G * STEP; you.y = Math.max(c.y, you.y + you.vy * STEP); if (you.y === c.y && you.vy < 0) you.vy = 0;
    const r = stepEx(s, STEP, ctx(), 100);
    if (r.hurt) { hits++; by.push(`${t.toFixed(2)}`); }
  }
  return { hits, t, by, moved };
}
