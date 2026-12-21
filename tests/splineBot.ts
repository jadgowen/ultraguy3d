// A bot that plays SPLINE's fight with the game's own controls: hops, jumps, kneels, gets on its line, and (told to)
// shoots. For tests/spline.test.ts.
import type { SimInput, Sim } from '../src/game/sim';
import { SLANES, SPLINE, type SLane, beamOn, beamWarning, handleAt, handleUp, laneOff, splineOpen } from '../src/game/spline';
import { nearestOnRail } from '../src/game/grind';

export interface BotOptions {
  /** Shoots its handles, and it when it's open. */
  shoots?: boolean;
  /** How long before something it does anything about it (s): a person's reactions. */
  sees?: number;
  /** Doesn't get on its lines. */
  shy?: boolean;
}

export function splineBot(sim: Sim, o: BotOptions = {}) {
  let wait = 0;
  const sees = o.sees ?? 1.5;
  return (dt: number): Partial<SimInput> => {
    const inp: Partial<SimInput> = {};
    const b = sim.boss!, s = b.spline!, p = sim.player, g = sim.grind;
    wait -= dt;
    if (b.mode !== 'idle') return inp;
    if (s.act === 'wait' && !g) {
      p.yaw = 0;
      return { moveZ: 1 };
    }
    if (o.shoots) {
      const at = splineOpen(b) ? s.head : handleUp(b, 0) ? handleAt(s, 0) : handleUp(b, 1) ? handleAt(s, 1) : null;
      if (at) {
        const e = sim.eye(), t = Math.hypot(at.x - e.x, at.y - e.y, at.z - e.z) / 75;
        const q = { x: at.x + p.vel.x * t, y: at.y + p.vel.y * t, z: at.z + p.vel.z * t };
        p.yaw = Math.atan2(-(q.x - e.x), -(q.z - e.z));
        p.pitch = Math.atan2(q.y - e.y, Math.hypot(q.x - e.x, q.z - e.z));
        inp.fireHeld = !sim.overheated;
        if (splineOpen(b)) inp.blastPressed = true;
      }
    }
    if (!g) {
      inp.jumpHeld = true;
      return inp;
    }
    const v = Math.max(14, g.speed);
    const hopTo = (l: number): Partial<SimInput> => {
      // (the stick's relative to the way you look)
      const f = g ? sim.player.vel : p.vel, h = Math.atan2(-f.x, -f.z) - p.yaw, side = Math.sign(l - s.lat);
      wait = 0.25;
      return { ...inp, moveX: side * Math.cos(h), moveZ: side * Math.sin(h), jumpPressed: true, jumpHeld: true };
    };
    if (s.on === 'line') {
      const at = nearestOnRail(s.rail!, p.pos).s;
      for (const l of s.line!.lashes) {
        const d = l.s - at;
        if (!l.high && d > v * 0.2 && d < v * 0.28) return { ...inp, jumpPressed: true, jumpHeld: true };
        if (l.high && d > v * 0.25 && d < v * 0.5) inp.slidePressed = true;
      }
      return inp;
    }
    const ps = s.ps, far = v * sees;
    const bad = (l: SLane, near = far) =>
      s.hazards.some((h) => {
        if (h.kind === 'knot') return h.lane === l && h.s > ps - 1 && h.s < ps + near;
        if (h.kind === 'beam') return (beamOn(h) || beamWarning(h)) && h.lanes.includes(l);
        if (h.kind === 'gap') return h.lanes.length < 3 && h.lanes.includes(l) && h.to > ps && h.from < ps + near;
        return false;
      }) || (s.charge && s.charge.stage !== 'back' && s.charge.lane === l);
    for (const h of s.hazards) {
      if (h.kind === 'lash') {
        const d = h.s - ps;
        if (!h.high && d > v * 0.2 && d < v * 0.28) return { ...inp, jumpPressed: true, jumpHeld: true };
        if (h.high && d > v * 0.25 && d < v * 0.5) inp.slidePressed = true;
      }
      if (h.kind === 'gap' && h.lanes.length === 3 && h.from - ps > 0 && h.from - ps < v * 0.1) return { ...inp, jumpPressed: true, jumpHeld: true };
    }
    if (wait > 0) return inp;
    const lash = s.hazards.some((h) => h.kind === 'lash' && h.s > ps - 1 && h.s < ps + v * 0.75);
    if (bad(s.lane) && !lash) {
      const next = SLANES.filter((l) => l !== s.lane && Math.abs(l - s.lane) === 1);
      const to = next.find((l) => !bad(l)) ?? next.find((l) => SLANES.some((k) => Math.abs(k - l) === 1 && !bad(k)) && !bad(l, v * 0.6));
      if (to !== undefined) return hopTo(laneOff(to));
    }
    // Its line: out to its side, and on
    const L = s.line;
    if (L && !o.shy && L.drawn >= 1 && !bad(s.lane)) {
      if (s.lane !== L.side && ps > L.s0 - 60) return hopTo(laneOff((s.lane + L.side) as SLane));
      if (s.lane === L.side && ps > L.s0 + 2 && ps < L.s0 + SPLINE.line.on - 12) return hopTo(L.side * SPLINE.beside);
    }
    return inp;
  };
}
