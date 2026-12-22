// A fighter that plays CULL: gets to where a panel's way through is, jumps what wants jumping, shoots it when it's
// open, finds it among its pictures (after a while), and keeps out of its frame. `skill`: how often it gets it right.
import { type Vec3 } from '../src/game/collision';
import { cullCentre } from '../src/game/cull';
import { FIELD_MIDDLE } from '../src/game/cullArena';
import { irisAt } from '../src/game/cullFull';
import type { Panel } from '../src/game/panels';
import type { Sim, SimInput } from '../src/game/sim';
import { DT, idle } from './cityBot';
import { aimAt, toward } from './scaleBot';

export function cullFighter(sim: Sim, o: { finds?: number; shoots?: boolean } = {}): () => SimInput {
  let air = 0, was = false, n = 0;
  return () => {
    n++;
    const b = sim.boss!, m = b.cull!, p = sim.player;
    const inside = m.full?.stage === 'inside' ? m.full.inside! : null;
    const panels: Panel[] = inside ? inside.panels : m.panels;
    const gap = (q: Panel) => ((q.axis === 'x' ? p.pos.x : p.pos.z) - q.at) * q.dir;
    const next = panels.filter((q) => gap(q) > -0.5).sort((a, c) => gap(a) / a.speed + Math.max(0, a.wait) - gap(c) / c.speed - Math.max(0, c.wait))[0];
    let goal: Vec3 = { ...p.pos }, press = false;
    // Where to stand: this lot's tile; or where its strips cross; or in the middle of its iris
    if (inside) {
      goal = { x: FIELD_MIDDLE.x, y: inside.floor, z: FIELD_MIDDLE.z + 3 };
      const at = irisAt(inside.t + 0.8);
      if (next && next.cut.kind !== 'hurdle' && at.r > 6) goal = next.axis === 'x' ? { ...goal, z: next.cut.u } : { ...goal, x: next.cut.u };
    } else if (m.refuge) goal = m.refuge;
    else {
      const t = sim.arena!.tiles.filter((k) => k.state === 'here' && !k.dropped && !k.ringed && k.zap < 0).sort((a, c) => Math.hypot(a.at.x - p.pos.x, a.at.z - p.pos.z) - Math.hypot(c.at.x - p.pos.x, c.at.z - p.pos.z))[0];
      if (t) goal = t.at;
    }
    if (next && next.wait <= 0 && (next.cut.kind === 'hurdle' || next.cut.kind === 'window') && gap(next) < next.speed * 0.3 && p.grounded) press = true;
    const d = Math.hypot(goal.x - p.pos.x, goal.z - p.pos.z), go = d > 0.35 ? toward(sim, goal.x - p.pos.x, goal.z - p.pos.z) : {};
    // Mind the gaps
    const dx = (goal.x - p.pos.x) / (d || 1), dz = (goal.z - p.pos.z) / (d || 1), sx = p.pos.x + dx * 0.5, sz = p.pos.z + dz * 0.5;
    const ground = sim.solids.some((q) => sx > q.min.x && sx < q.max.x && sz > q.min.z && sz < q.max.z && Math.abs(q.max.y - p.pos.y) < 0.5);
    if (p.grounded) { air = 0; if (!ground && d > 0.35) press = true; }
    else { air += DT; if (p.vel.y < 0 && air > 0.3 && air < 50 && (!ground || p.pos.y < goal.y)) { press = true; air = 99; } }
    aimAt(sim, cullCentre(b));
    const fire = o.shoots !== false && (b.mode === 'dazed' || !!inside || (b.mode === 'pictures' && b.t > (o.finds ?? 4)) || (b.mode === 'flash' && (o.finds ?? 4) < 20));
    // (a full charge, let go; then again)
    const hold = fire && n % 100 < 92;
    const i = { ...idle, ...go, jumpPressed: press && !was, jumpHeld: !p.grounded || press, fireHeld: hold, firePressed: fire && n % 100 === 0 };
    was = press;
    return i;
  };
}
