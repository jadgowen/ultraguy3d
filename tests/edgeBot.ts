// A bot that fights EDGE on Grid Square (the real sim): keeps a live pylon at its back, steps off his lines once
// they've stopped following, jumps what's low and rings, slides what's high, stands between his grid lines, shoots
// when he's open; second half, throws the breaker of the island he's committed on. `skill` 0..1: how often it
// reads a move at all. `plain`: never thinks of the pylons or breakers.
import { EDGE, breakerReady, edgeOpen, islandMid, islandOf, lineCuts } from '../src/game/edge';
import type { SimEvent, SimInput } from '../src/game/sim';
import { SQUARE_AT } from '../src/levels/mission2';
import { DT, citySim, idle, seeded } from './cityBot';

export function squareSim(seed: number) {
  const sim = citySim(seed);
  sim.player.pos = { x: SQUARE_AT.x, y: 0, z: SQUARE_AT.z + 11 };
  sim.player.vel = { x: 0, y: 0, z: 0 };
  sim.player.yaw = 0;
  return sim;
}

export function fightEdge(seed: number, o: { skill?: number; plain?: boolean; max?: number; onStep?: (sim: ReturnType<typeof squareSim>, evs: SimEvent[]) => void } = {}) {
  const sim = squareSim(seed), rng = seeded(seed * 77 + 5), skill = o.skill ?? 0.85;
  const log: Record<string, number> = {}, hurts: Record<string, number> = {};
  let mode = '', reads = true, t = 0, split = 0, lastJump = -9, taken = 0, minHp = 99, started = 0;
  const max = o.max ?? 240;
  for (; t < max; t += DT) {
    const b = sim.boss!, p = sim.player, e = b.edge!;
    const key = `${b.mode}${e.stage}`;
    if (key !== mode) {
      mode = key;
      reads = rng() < skill;
    }
    const inp: SimInput = { ...idle };
    let mx = 0, mz = 0, jump = false;
    const go = (x: number, z: number, near = 0.4) => {
      const dx = x - p.pos.x, dz = z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > near) {
        mx = dx / d;
        mz = dz / d;
      }
    };
    if (b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dead' && sim.dying <= 0) {
      if (!started) started = t;
      const dx = p.pos.x - b.pos.x, dz = p.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
      const mine = islandOf(e, p.pos);
      // Where to stand: a few steps in front of a live pylon, it behind us (first half); on an island's middle (second)
      if (!e.split) {
        const live = o.plain ? [] : e.pylons.filter((k) => k.state === 'live').sort((m, n) => Math.hypot(m.at.x - p.pos.x, m.at.z - p.pos.z) - Math.hypot(n.at.x - p.pos.x, n.at.z - p.pos.z));
        if (live[0]) {
          const k = live[0].at, ux = b.pos.x - k.x, uz = b.pos.z - k.z, l = Math.hypot(ux, uz) || 1;
          go(k.x + (ux / l) * 2.6, k.z + (uz / l) * 2.6);
        } else go(b.pos.x + (dx / d) * 7, b.pos.z + (dz / d) * 7);
      } else {
        const his = islandOf(e, b.pos);
        let to = mine;
        if (mine < 0 || mine === his || e.pylons[mine]?.state === 'armed') {
          const opts = [0, 1, 2, 3].filter((i) => i !== his && e.pylons[i].state !== 'armed').sort((m, n) => Math.hypot(islandMid(e, m).x - p.pos.x, islandMid(e, m).z - p.pos.z) - Math.hypot(islandMid(e, n).x - p.pos.x, islandMid(e, n).z - p.pos.z));
          to = opts[0] ?? mine;
        }
        const m = islandMid(e, Math.max(0, to));
        go(m.x, m.z, 1.2);
      }
      if (reads) {
        // His line: off it, once it's stopped following
        const side = (from: { x: number; z: number }, to: { x: number; z: number }) => {
          const lx = to.x - from.x, lz = to.z - from.z, l = Math.hypot(lx, lz) || 1;
          const off = ((p.pos.x - from.x) * -lz + (p.pos.z - from.z) * lx) / l;
          if (Math.abs(off) > 1.5) return void (mx = mz = 0);
          let s = off >= 0 ? 1 : -1;
          // (Not off the edge)
          for (const q of [s, -s]) if (!e.split || islandOf(e, { x: p.pos.x + (-lz / l) * q * 2.2, z: p.pos.z + (lx / l) * q * 2.2 }) >= 0) {
            s = q;
            break;
          }
          mx = (-lz / l) * s;
          mz = (lx / l) * s;
        };
        if (b.mode === 'lunge' && (e.stage === 1 || b.t > EDGE.lungeWarn[e.raged ? 1 : 0] - EDGE.lungeLock)) side(b.pos, e.to);
        if (b.mode === 'slash' && d < 5) {
          mx = dx / d;
          mz = dz / d;
        }
        if (b.mode === 'slam' && e.stage === 1 && b.t > EDGE.slamAir[e.raged ? 1 : 0] * EDGE.slamAim && Math.hypot(p.pos.x - e.to.x, p.pos.z - e.to.z) < 2.6) side(b.pos, e.to);
        for (const r of e.rings) if (!r.hit) {
          const q = Math.hypot(p.pos.x - r.centre.x, p.pos.z - r.centre.z) - r.r;
          if (q > 0.2 && q < 1.5) jump = true;
        }
        for (const w of e.waves) {
          const q = (p.pos.x - w.pos.x) * w.dir.x + (p.pos.z - w.pos.z) * w.dir.z, a = Math.abs((p.pos.x - w.pos.x) * -w.dir.z + (p.pos.z - w.pos.z) * w.dir.x);
          if (q > 0 && q < 2.6 && a < 2.4) {
            if (w.low) jump = true;
            else if (p.grounded && p.slide <= 0) inp.slidePressed = true;
          }
        }
        for (const axis of ['x', 'z'] as const) {
          const l = e.lines.filter((k) => k.axis === axis && (k.t < k.warn || lineCuts(k))).sort((m, n) => Math.abs(m.at - p.pos[axis]) - Math.abs(n.at - p.pos[axis]))[0];
          if (!l) continue;
          const off = p.pos[axis] - l.at, want = Math.abs(off) < 1.4 ? (off >= 0 ? 1 : -1) : 0;
          if (axis === 'x') mx = want;
          else mz = want;
        }
        for (const k of e.bits) if ((k.state === 'aim' && k.t > EDGE.bits.aim - EDGE.bits.lock) || k.state === 'fly') side(k.pos, k.to);
      }
      if (reads && mine >= 0 && e.pylons[mine].state === 'armed' && e.pylons[mine].t > EDGE.breaker.warn - 0.25) jump = true;
      // Over the cross between the islands
      if (e.split && p.grounded && (mx || mz) && islandOf(e, { x: p.pos.x + mx * 0.8, z: p.pos.z + mz * 0.8 }) < 0) {
        const far = islandOf(e, { x: p.pos.x + mx * 4.6, z: p.pos.z + mz * 4.6 });
        if (far >= 0) jump = true;
        else mx = mz = 0;
      }
      // What to shoot: his bits; a breaker, if he's committed on its island; him, open
      let at: { x: number; y: number; z: number } | null = null, blast = false;
      const his = islandOf(e, b.pos);
      const bit = e.bits.find((k) => k.state === 'aim' || k.state === 'stuck');
      const busy = b.mode === 'siphon' || b.mode === 'bits' || b.mode === 'dazed' || (b.mode === 'slam' && e.stage === 2) || (b.mode === 'grid' && b.t < 1.4) || (b.mode === 'lunge' && e.stage === 2 && b.t < 0.2);
      if (!o.plain && reads && his >= 0 && his !== mine && breakerReady(e, his) && busy) at = e.pylons[his].breaker;
      else if (edgeOpen(b)) at = { x: b.pos.x, y: b.pos.y + EDGE.centreY, z: b.pos.z };
      else if (bit && reads) at = bit.pos;
      else if (b.mode === 'idle' && sim.blastWait === 0) {
        at = { x: b.pos.x, y: b.pos.y + EDGE.centreY, z: b.pos.z };
        blast = true;
      }
      const eye = sim.eye(), look = at ?? { x: b.pos.x, y: b.pos.y + 1.4, z: b.pos.z };
      p.yaw = Math.atan2(-(look.x - eye.x), -(look.z - eye.z));
      p.pitch = Math.atan2(look.y - eye.y, Math.hypot(look.x - eye.x, look.z - eye.z));
      if (at) {
        if (blast) inp.blastPressed = true;
        else inp.fireHeld = inp.firePressed = true;
      }
    }
    const f = { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) }, r = { x: Math.cos(p.yaw), z: -Math.sin(p.yaw) };
    inp.moveZ = mx * f.x + mz * f.z;
    inp.moveX = mx * r.x + mz * r.z;
    if (jump && t - lastJump > 0.5 && p.grounded) {
      inp.jumpPressed = true;
      lastJump = t;
    }
    inp.jumpHeld = true;
    sim.step(inp, DT);
    const evs = sim.drain() as SimEvent[];
    o.onStep?.(sim, evs);
    let over = false;
    for (const ev of evs) {
      if (ev.type.startsWith('edge') || ev.type === 'breaker' || ev.type === 'islandLive' || ev.type === 'bitBroke' || ev.type === 'pit') log[ev.type] = (log[ev.type] ?? 0) + 1;
      if (ev.type === 'edgeSplit') split = t - started;
      if (ev.type === 'hurt') {
        const k = b.mode === 'idle' && e.bits.some((q) => q.state === 'fly') ? 'bit' : `${b.mode}${e.stage}`;
        hurts[k] = (hurts[k] ?? 0) + ev.amount;
        taken += ev.amount;
      }
      if (ev.type === 'bossDefeated' || ev.type === 'died') over = true;
    }
    minHp = Math.min(minHp, sim.hp);
    if (over) break;
  }
  return { sim, seed, t: t - started, split, won: sim.boss!.hp <= 0, hp: sim.boss!.hp, taken, log, hurts };
}
