// BOBBIN (BEHIND EVERYTHING): a ball of live wire that's come loose at one end. It rolls at you, right across the floor,
// and leaves its wire laid behind it, live (jump it, don't tread on it). It can't roll over its own: cross a wire it's
// laid and it trips, and it's all in a knot, and you can see right into the middle of it. So lead it. There's less of
// it every time it's hurt; it goes faster.
import type { Vec3 } from '../collision';
import { type ChampDef, become, edgeAlong, flat, stageOf, strip } from '../champion';

export interface Bobbin {
  /** The wire it's laid: each a straight run, how long it's been down (it goes dead). */
  wires: { a: Vec3; b: Vec3; t: number; hit: number }[];
  from: Vec3;
  to: Vec3;
  /** How far it's turned over, rolling; how big it is now. */
  roll: number;
  size: number;
  hit: boolean;
}
export const BOBBIN = { radius: 2.2, small: 1.35, warn: 0.95, speed: 12.5, live: 13, most: 6, knot: 4, damage: 7, wire: 3 };

/** Where a run crosses a wire: how far along the run (0..1), or null. */
export function crossing(a: Vec3, b: Vec3, c: Vec3, d: Vec3): number | null {
  const rx = b.x - a.x, rz = b.z - a.z, sx = d.x - c.x, sz = d.z - c.z, k = rx * sz - rz * sx;
  if (Math.abs(k) < 1e-6) return null;
  const t = ((c.x - a.x) * sz - (c.z - a.z) * sx) / k, u = ((c.x - a.x) * rz - (c.z - a.z) * rx) / k;
  return t > 0.02 && t < 1 && u > 0.02 && u < 0.98 ? t : null;
}
export const bobbin: ChampDef = {
  hp: 46,
  start: (c) => {
    c.pos = { ...c.spec.at, z: c.spec.ground.z0 + 4, y: c.spec.at.y + BOBBIN.radius };
    c.bobbin = { wires: [], from: { ...c.pos }, to: { ...c.pos }, roll: 0, size: BOBBIN.radius, hit: false };
    c.parts = [{ id: 'core', pos: { ...c.pos }, radius: 1, open: false, alive: true }, { id: 'wire', pos: { ...c.pos }, radius: BOBBIN.radius, open: false, alive: true }];
  },
  step: (c, dt, ctx, out) => {
    const b = c.bobbin!, B = BOBBIN, s = stageOf(c), y = c.spec.at.y;
    const cue = (what: string, at: Vec3 = c.pos) => out.cues.push({ what, at: { ...at } });
    b.size = B.small + (B.radius - B.small) * (c.hp / c.max);
    // Its wire: live a while, then dead; tread on it and it bites
    b.wires = b.wires.filter((w) => (w.t += dt) < B.live);
    while (b.wires.length > B.most) b.wires.shift();
    for (const w of b.wires) {
      w.hit = Math.max(0, w.hit - dt);
      const l = flat(w.a, w.b) || 1, u = Math.max(0, Math.min(1, ((ctx.feet.x - w.a.x) * (w.b.x - w.a.x) + (ctx.feet.z - w.a.z) * (w.b.z - w.a.z)) / (l * l)));
      const d = Math.hypot(ctx.feet.x - (w.a.x + (w.b.x - w.a.x) * u), ctx.feet.z - (w.a.z + (w.b.z - w.a.z) * u));
      if (d < 0.42 && ctx.feet.y < y + 0.5 && !w.hit && w.t > 0.5) { w.hit = 1; if (!ctx.safe && !ctx.ghost) { out.hurts.push({ damage: B.wire, from: { x: w.a.x, y, z: w.a.z } }); cue('zap', ctx.feet); } }
    }
    switch (c.mode) {
      case 'wait': become(c, 'rest'); cue('wake'); break;
      case 'rest':
        c.pos.y = y + b.size + Math.abs(Math.sin(c.t * 6)) * 0.12;
        if (c.t < (c.n ? 0.55 - s * 0.12 : 1.4)) break;
        {
          // At you, and on to the far side
          const d = flat(c.pos, ctx.feet) || 1, dx = (ctx.feet.x - c.pos.x) / d, dz = (ctx.feet.z - c.pos.z) / d;
          b.from = { ...c.pos };
          b.to = { ...edgeAlong(c, ctx.feet, dx, dz, b.size), y: y + b.size };
          b.hit = false;
          strip(c, b.from, b.to, b.size * 0.8, B.warn, { mark: true, live: 0.15, colour: '#b08aff' });
          c.n++;
          become(c, 'wind');
          cue('wind');
        }
        break;
      case 'wind':
        b.roll -= dt * 9;
        if (c.t >= B.warn * (1 - s * 0.12)) { become(c, 'roll'); cue('roll'); }
        break;
      case 'roll': {
        const l = flat(b.from, b.to) || 1, go = (B.speed + s * 2) * dt, done = flat(b.from, c.pos), k = Math.min(1, (done + go) / l);
        // One of its own, in the way?
        let trip = 2;
        for (const w of b.wires) { const q = crossing(b.from, b.to, w.a, w.b); if (q !== null && q * l > 2.2) trip = Math.min(trip, q); }
        const at = Math.min(k, trip);
        c.pos = { x: b.from.x + (b.to.x - b.from.x) * at, y: y + b.size, z: b.from.z + (b.to.z - b.from.z) * at };
        b.roll += go / b.size;
        if (!b.hit && flat(c.pos, ctx.feet) < b.size + 0.35 && ctx.feet.y < y + b.size * 1.7) { b.hit = true; if (!ctx.safe && !ctx.ghost) out.hurts.push({ damage: B.damage, from: c.pos }); }
        const end = (what: string) => { b.wires.push({ a: { ...b.from, y }, b: { ...c.pos, y }, t: 0, hit: 0 }); become(c, what); };
        if (trip <= k) { end('knot'); b.wires.length = 0; cue('trip'); cue('open'); break; }
        if (k >= 1) { end('rest'); cue('stop'); }
        break;
      }
      case 'knot':
        c.pos.y = y + b.size * 0.85;
        if (c.t < B.knot - s * 0.4) break;
        cue('free');
        become(c, 'rest');
        break;
    }
    const [core, wire] = c.parts, open = c.mode === 'knot';
    core.open = open;
    core.pos = { ...c.pos };
    core.radius = open ? b.size * 0.95 : 0.1;
    wire.pos = { ...c.pos };
    wire.radius = open ? 0.1 : b.size;
  },
};
