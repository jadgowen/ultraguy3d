// A bot that fights FOG in its grove (the real sim): lights lanterns and keeps one between it and FOG, steps off its
// rushes and shoots it as it crosses the light; draws its hands down beside a lantern and breaks them, jumps the rings
// and the arm, gets behind a stone when it breathes in; shoots the one with the red light in the whiteout; and runs it
// down at the end. `skill` 0..1: how often it reads a move at all. `plain`: only ever circles and shoots.
import { FOG, fogCentre, fogTangible, handSolid } from '../src/game/fog';
import type { Vec3 } from '../src/game/collision';
import type { SimEvent, SimInput } from '../src/game/sim';
import { GROVE } from '../src/levels/mission5';
import { DT, idle, seeded } from './cityBot';
import { marshSim } from './marshBot';

export function groveSim(seed: number, seen = true) {
  const sim = marshSim(seed);
  if (seen) (sim as unknown as { fogSeen: boolean }).fogSeen = true;
  sim.player.pos = { x: 0, y: 0, z: GROVE.z + 12 };
  sim.player.yaw = 0;
  return sim;
}
export function fightFog(seed: number, o: { skill?: number; plain?: boolean; max?: number; onStep?: (sim: ReturnType<typeof groveSim>, evs: SimEvent[]) => void } = {}) {
  const sim = groveSim(seed), rng = seeded(seed * 91 + 3), skill = o.skill ?? 0.85;
  const cues: Record<string, number> = {}, hurts: Record<string, number> = {}, acts: number[] = [];
  let key = '', reads = true, t = 0, lastJump = -9, taken = 0, minHp = 99, started = 0, side = 1, act = 0, rapid = 0;
  const done = (won: boolean) => ({ won, t: t - started, act: sim.boss!.fog!.act, mode: sim.boss!.mode, hp: sim.boss!.hp, cues, hurts, taken, minHp, acts, sim });
  for (; t < (o.max ?? 300); t += DT) {
    const b = sim.boss!, p = sim.player, f = b.fog!, k = `${b.mode}${f.stage}${f.target}`;
    if (k !== key) { key = k; reads = !o.plain && rng() < skill; if (rng() < 0.3) side = -side; }
    rapid = (rapid + 1) % 12;
    const inp: SimInput = { ...idle };
    let mx = 0, mz = 0, jump = false, aim: Vec3 | null = null;
    const go = (x: number, z: number, near = 0.4) => { const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz); if (d > near) { mx = dx / d; mz = dz / d; } };
    if (b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dead' && b.mode !== 'dying' && sim.dying <= 0) {
      if (!started) started = t;
      if (f.act !== act) { act = f.act; acts.push(Math.round(t - started)); }
      const lit = f.lanterns.filter((l) => l.lit && l.left > 3), near = (q: Vec3) => Math.hypot(q.x - p.pos.x, q.z - p.pos.z);
      const dark = f.lanterns.filter((l) => !l.lit).sort((a, c) => near(a.pos) - near(c.pos));
      const heart = fogCentre(b), hands = [0, 1].filter((i) => handSolid(b, i));
      // In by the nearest lit lantern (a few steps off it), moving
      const home = lit.sort((a, c) => near(a.pos) - near(c.pos))[0]?.pos ?? dark[0]?.pos ?? { x: GROVE.x, z: GROVE.z };
      const a = Math.atan2(p.pos.x - home.x, p.pos.z - home.z) + side * 0.5;
      go(home.x + Math.sin(a) * 3.2, home.z + Math.cos(a) * 3.2);
      if (o.plain) { go(GROVE.x + Math.sin(t * 0.5 * side) * 8, GROVE.z + Math.cos(t * 0.5 * side) * 8); aim = f.act === 2 ? fogCentre(b) : heart; }
      else if (fogTangible(b)) aim = heart;
      else if (hands.length) aim = f.hands[hands[0]].pos;
      else if (f.act < 3 && (lit.length < 3 || (f.act === 1 && lit.length < 5)) && dark[0]) aim = (dark.find((l) => sim.sight(sim.eye(), l.pos).clear) ?? dark[0]).pos;
      if (f.act === 3) go(p.pos.x + side * 2, p.pos.z + (p.pos.z > GROVE.z ? -1 : 1));
      if (b.mode === 'dazed' && near(heart) > 9) go(heart.x, heart.z, 8);
      if (reads) {
        if (((b.mode === 'dash' && f.stage === 1) || (b.mode === 'ring' && f.stage === 2)) && near(b.pos) < 12) { mx = -f.dir.z * side; mz = f.dir.x * side; }
        if (b.mode === 'slam') { const h = f.hands[f.target]; if (h.state === 'hang') { const d = near(h.pos) || 1; mx = d < 0.5 ? side : (p.pos.x - h.pos.x) / d; mz = d < 0.5 ? 0 : (p.pos.z - h.pos.z) / d; } }
        for (const w of f.waves) { const d = near(w.centre) - w.r; if (d > 0 && d < 1.7 && p.grounded) jump = true; }
        if (f.arm?.on) {
          const pv = { x: f.mid.x, z: f.mid.z - FOG.giant.back }, mine = Math.atan2(p.pos.x - pv.x, p.pos.z - pv.z), gap = ((mine - f.arm.a) * f.arm.dirn) / ((FOG.sweep.from * 2) / FOG.sweep.time);
          if (gap > 0 && gap < 0.2 && p.grounded) jump = true;
        }
        if (b.mode === 'gale') { const s = [...f.stones].sort((q, c) => near(q) - near(c))[0]; go(s.x, s.z + 1.7, 0.25); }
      }
      if (f.act === 3 || b.mode === 'last') {
        const k2 = f.shapes.find((q) => q.alive && (q.act === 'rush' || q.act === 'warn') && near(q.pos) < 8);
        if (k2 && reads) aim = { x: k2.pos.x, y: k2.pos.y + FOG.centreY, z: k2.pos.z };
        if (b.mode === 'last') go(b.pos.x, b.pos.z, 0.2);
      }
      if (aim) { inp.fireHeld = true; inp.firePressed = rapid === 0; inp.blastPressed = sim.blastWait === 0 && aim === heart; }
    }
    const e = sim.eye(), look = aim ?? { x: b.pos.x, y: 2, z: b.pos.z };
    p.yaw = Math.atan2(-(look.x - e.x), -(look.z - e.z));
    p.pitch = Math.atan2(look.y - e.y, Math.hypot(look.x - e.x, look.z - e.z));
    const fw = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }, q = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
    inp.moveZ = mx * fw.x + mz * fw.z;
    inp.moveX = mx * q.x + mz * q.z;
    if (jump && t - lastJump > 0.3) { inp.jumpPressed = true; lastJump = t; }
    inp.jumpHeld = true;
    sim.step(inp, DT);
    const evs = sim.drain();
    o.onStep?.(sim, evs);
    for (const ev of evs) {
      if (ev.type === 'fog') cues[ev.what] = (cues[ev.what] ?? 0) + 1;
      if (ev.type === 'shellHit' || ev.type === 'hurt') { taken += ev.amount; const by = sim.hurtBy || b.mode; hurts[by] = (hurts[by] ?? 0) + ev.amount; minHp = Math.min(minHp, sim.hp); }
      if (ev.type === 'died') return done(false);
      if (ev.type === 'bossDefeated') return done(true);
    }
    sim.hurtBy = '';
  }
  return done(false);
}
