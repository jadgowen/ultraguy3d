// A bot that fights RAY in its lantern room (the real sim): shoots it while its eye's open, steps off its line once
// it stops, jumps the low arms and slides the high, looks away from the flash, bats its suns back; in the dark keeps
// out of its light and gets behind it; and sends the last sun back. `skill` 0..1: how often it reads a move at all.
// `plain`: only ever circles and shoots.
import { rayCones, rayOpen } from '../src/game/ray';
import type { SimEvent, SimInput } from '../src/game/sim';
import { inCone } from '../src/game/watch';
import { COLUMNS, LEVELS } from '../src/levels/mission4';
import { DT, idle, seeded } from './cityBot';
import { towerSim } from './towerBot';

const Y = LEVELS.lantern;
export function roomSim(seed: number, seen = true) {
  const sim = towerSim(seed);
  if (seen) (sim as unknown as { raySeen: boolean }).raySeen = true;
  sim.player.pos = { x: 0, y: Y, z: 10 };
  sim.player.vel = { x: 0, y: 0, z: 0 };
  sim.player.yaw = 0;
  return sim;
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function fightRay(seed: number, o: { skill?: number; plain?: boolean; max?: number; onStep?: (sim: ReturnType<typeof roomSim>, evs: SimEvent[]) => void } = {}) {
  const sim = roomSim(seed), rng = seeded(seed * 77 + 5), skill = o.skill ?? 0.85;
  const cues: Record<string, number> = {}, hurts: Record<string, number> = {}, acts: number[] = [];
  let key = '', reads = true, t = 0, lastJump = -9, taken = 0, minHp = 99, started = 0, side = 1, act = 0, bat = false;
  const max = o.max ?? 300;
  for (; t < max; t += DT) {
    const b = sim.boss!, p = sim.player, r = b.ray!;
    const k = `${b.mode}${r.stage}${r.shots}`;
    if (k !== key) { key = k; reads = !o.plain && rng() < skill; bat = rng() < skill; if (rng() < 0.3) side = -side; }
    const inp: SimInput = { ...idle };
    let mx = 0, mz = 0, jump = false, aim = { ...b.pos }, away = false;
    const go = (x: number, z: number, near = 0.4) => { const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); if (d > near) { mx = dx / d; mz = dz / d; } };
    if (b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dead' && sim.dying <= 0) {
      if (!started) started = t;
      if (r.act !== act) { act = r.act; acts.push(Math.round(t - started)); }
      const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
      // Round it, about 8 m off, inside the room
      const a = Math.atan2(dx, dz) + side * 0.35, R = 8;
      let gx = b.pos.x + Math.sin(a) * R, gz = b.pos.z + Math.cos(a) * R;
      const m = Math.hypot(gx, gz);
      if (m > 14) { gx *= 14 / m; gz *= 14 / m; }
      if (m > 13.6) side = rng() < 0.02 ? -side : side;
      go(gx, gz);
      const open = rayOpen(b);
      inp.fireHeld = inp.firePressed = open;
      inp.blastPressed = open && sim.blastWait === 0 && (b.mode !== 'gaze' || r.wary <= 0) && (b.mode !== 'hunt' || r.seen < 0.5);
      if (reads) {
        if (b.mode === 'gaze') {
          // Off its line, once it's stopped
          if (r.stage === 'aim' || r.st > 0.9) { const l = Math.hypot(b.pos.x - p.pos.x, b.pos.z - p.pos.z) || 1; mx = (dz / l) * side; mz = (-dx / l) * side; const n = Math.hypot(p.pos.x + mx * 2, p.pos.z + mz * 2); if (n > 16) { mx = -mx; mz = -mz; } }
          // (Hard enough and close enough to finish the stare)
        }
        if (b.mode === 'arms') {
          const pa = Math.atan2(p.pos.x - r.mid.x, p.pos.z - r.mid.z), rad = Math.hypot(p.pos.x, p.pos.z);
          go((p.pos.x / (rad || 1)) * 7, (p.pos.z / (rad || 1)) * 7, 0.6);
          for (const q of r.arms) {
            if (r.armsUp) continue;
            const gap = wrap(pa - q.a) * Math.sign(q.w) / Math.abs(q.w * 1.25); // seconds till it's here
            if (q.y < 1 && gap > 0 && gap < 0.2 && p.grounded) jump = true;
            if (q.y > 1 && gap > 0 && gap < 0.16 && p.grounded && p.slide <= 0) { inp.slidePressed = true; if (!mx && !mz) { mx = Math.sin(pa + 1.57); mz = Math.cos(pa + 1.57); } }
          }
        }
        if (b.mode === 'flash') away = b.t > 0.9;
        if (b.mode === 'suns' && bat) {
          const s = sim.enemyShots.find((q) => Math.hypot(q.pos.x - p.pos.x, q.pos.z - p.pos.z) < 3.4);
          mx = mz = 0;
          if (s) { aim = s.pos; inp.meleePressed = Math.floor(sim.time * 5) !== Math.floor((sim.time - DT) * 5); inp.fireHeld = inp.firePressed = false; }
        }
        if (b.mode === 'last' && r.sun) {
          mx = mz = 0;
          aim = r.sun.pos;
          const n = Math.hypot(r.sun.pos.x - p.pos.x, r.sun.pos.z - p.pos.z);
          if (bat && r.sun.mine && n < 3.6) inp.meleePressed = Math.floor(sim.time * 6) !== Math.floor((sim.time - DT) * 6);
        }
        if (b.mode === 'hunt') {
          // Out of its light, round behind it; only shoot from there
          const c = { x: p.pos.x, y: p.pos.y + 1.1, z: p.pos.z }, cones = rayCones(b);
          const behind = { x: b.pos.x + Math.sin(b.yaw) * 5, z: b.pos.z + Math.cos(b.yaw) * 5 };
          const near = cones.find((q) => inCone({ ...q, half: q.half + 0.35 }, c));
          const blind = Math.abs(wrap(Math.atan2(b.pos.x - p.pos.x, b.pos.z - p.pos.z) - b.yaw)) > 1.0;
          const clear = sim.sight(sim.eye(), b.pos).clear;
          inp.blastPressed = blind && clear && d < 8.5 && sim.blastWait === 0;
          inp.fireHeld = inp.firePressed = blind && clear && d < 8.5 && sim.blastWait > 0.8;
          if (near) {
            // Sideways out of it, or behind a column
            const col = COLUMNS.map(([x, z]) => { const l = Math.hypot(x - near.lens.x, z - near.lens.z) || 1; return { x: x + ((x - near.lens.x) / l) * 1.7, z: z + ((z - near.lens.z) / l) * 1.7 }; }).sort((q, w) => Math.hypot(q.x - p.pos.x, q.z - p.pos.z) - Math.hypot(w.x - p.pos.x, w.z - p.pos.z))[0];
            go(col.x, col.z, 0.3);
          } else go(behind.x, behind.z, 1);
        }
      } else if (b.mode === 'last') { mx = mz = 0; aim = r.sun?.pos ?? aim; if (r.sun?.mine && Math.hypot(r.sun.pos.x - p.pos.x, r.sun.pos.z - p.pos.z) < 5 && rng() < 0.02) inp.meleePressed = true; }
    }
    const e = sim.eye();
    p.yaw = Math.atan2(-(aim.x - e.x), -(aim.z - e.z)) + (away ? Math.PI : 0);
    p.pitch = away ? 0 : Math.atan2(aim.y - e.y, Math.hypot(aim.x - e.x, aim.z - e.z));
    if (away) inp.fireHeld = inp.firePressed = false;
    const f = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }, q = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
    inp.moveZ = mx * f.x + mz * f.z;
    inp.moveX = mx * q.x + mz * q.z;
    if (jump && t - lastJump > 0.3) { inp.jumpPressed = true; lastJump = t; }
    inp.jumpHeld = true;
    sim.step(inp, DT);
    const evs = sim.drain();
    o.onStep?.(sim, evs);
    for (const ev of evs) {
      if (ev.type === 'ray') cues[ev.what] = (cues[ev.what] ?? 0) + 1;
      if (ev.type === 'shellHit') { taken += ev.amount; const by = sim.hurtBy || b.mode; hurts[by] = (hurts[by] ?? 0) + ev.amount; }
      if (ev.type === 'hurt') { taken += ev.amount; const by = sim.hurtBy || b.mode; hurts[by] = (hurts[by] ?? 0) + ev.amount; }
      if (ev.type === 'shellHit' || ev.type === 'hurt') minHp = Math.min(minHp, sim.hp);
      if (ev.type === 'died') return { won: false, t: t - started, act: r.act, hp: b.hp, cues, hurts, taken, minHp, acts, sim };
      if (ev.type === 'bossDefeated') return { won: true, t: t - started, act: r.act, hp: sim.hp, cues, hurts, taken, minHp, acts, sim };
    }
    sim.hurtBy = '';
  }
  return { won: false, t: t - started, act: sim.boss!.ray!.act, hp: sim.boss!.hp, cues, hurts, taken, minHp, acts, sim };
}
