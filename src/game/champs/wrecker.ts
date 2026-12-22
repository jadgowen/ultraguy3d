// THE WRECKER (SPRING LOADED): a wrecking ball on a crane, let down through the skylight VERTEX put you through. It
// winds back to one wall and swings to the other, straight through where you're stood (its line's on the floor: get off
// it), and buries itself in the wall; or it's lifted over you and dropped. Stuck, its hatch hangs open. Down to its last
// two thirds it swings twice, and brings plaster down off the ceiling with it.
import type { Vec3 } from '../collision';
import { type Champ, type ChampDef, become, disc, easeIn, edgeAlong, flat, keep, stageOf, strip, wave } from '../champion';

export interface Wrecker {
  /** Its swing: from, to. */
  a: Vec3;
  b: Vec3;
  /** Swings left before it sticks. */
  left: number;
  hit: boolean;
  /** Which way its hatch faces. */
  face: number;
}
export const WRECKER = { radius: 1.7, up: 7, wind: 1.15, swing: 0.85, stuck: 3.6, damage: 7, drop: 1.05 };

const line = (c: Champ, you: Vec3): void => {
  const w = c.wrecker!, d = flat(you, c.pos) || 1;
  // Through you, from wall to wall: along the way from it to you
  const dx = (you.x - c.pos.x) / d, dz = (you.z - c.pos.z) / d;
  const y = c.spec.at.y + WRECKER.radius;
  w.a = { ...edgeAlong(c, you, -dx, -dz, 1.2), y };
  w.b = { ...edgeAlong(c, you, dx, dz, 1.2), y };
  w.hit = false;
  strip(c, w.a, w.b, 1.7, WRECKER.wind, { mark: true, live: WRECKER.swing });
};

export const wrecker: ChampDef = {
  hp: 36,
  start: (c) => {
    c.pos = { x: c.spec.at.x, y: c.spec.at.y + 13, z: c.spec.at.z };
    c.wrecker = { a: { ...c.pos }, b: { ...c.pos }, left: 1, hit: false, face: 0 };
    c.parts = [{ id: 'hatch', pos: { ...c.pos }, radius: 1.1, open: false, alive: true }, { id: 'ball', pos: { ...c.pos }, radius: WRECKER.radius, open: false, alive: true }];
  },
  step: (c, dt, ctx, out) => {
    const w = c.wrecker!, W = WRECKER, s = stageOf(c), quick = 1 - s * 0.14, y0 = c.spec.at.y;
    const cue = (what: string) => out.cues.push({ what, at: { ...c.pos } });
    const to = (p: Vec3, k: number) => { const e = Math.min(1, dt * k); c.pos = { x: c.pos.x + (p.x - c.pos.x) * e, y: c.pos.y + (p.y - c.pos.y) * e, z: c.pos.z + (p.z - c.pos.z) * e }; };
    const touch = (r: number) => {
      if (!w.hit && Math.hypot(ctx.chest.x - c.pos.x, ctx.chest.y - c.pos.y, ctx.chest.z - c.pos.z) < r + 0.5) {
        w.hit = true;
        if (!ctx.safe && !ctx.ghost) out.hurts.push({ damage: W.damage, from: c.pos });
      }
    };
    switch (c.mode) {
      case 'wait': become(c, 'hang'); cue('down'); break;
      case 'hang':
        to({ x: c.spec.at.x, y: y0 + W.up, z: c.spec.at.z }, 2.4);
        if (c.t < (c.n ? 0.9 : 1.8)) break;
        w.left = s > 0 ? 2 : 1;
        if (c.n++ % 3 === 2) { disc(c, ctx.feet, 2.3, W.drop + 0.35, { mark: true }); w.b = keep(c, { ...ctx.feet, y: y0 + W.up }, 2); become(c, 'over'); cue('over'); }
        else { line(c, ctx.feet); become(c, 'wind'); cue('wind'); }
        break;
      case 'wind':
        to({ ...w.a, y: y0 + W.up * 0.75 }, 5);
        if (c.t >= W.wind * quick) { c.zones = c.zones.map((z) => ({ ...z, t: Math.max(z.t, z.warn) })); become(c, 'swing'); cue('swing'); }
        break;
      case 'swing': {
        const k = Math.min(1, c.t / (W.swing * quick));
        c.pos = { x: w.a.x + (w.b.x - w.a.x) * k, y: w.a.y + Math.pow(Math.abs(k * 2 - 1), 2.4) * (k < 0.5 ? 3.4 : 1.2), z: w.a.z + (w.b.z - w.a.z) * k };
        touch(W.radius);
        if (k < 1) break;
        cue('wall');
        // (its plaster comes down)
        if (s > 0) for (let i = 0; i < 2 + s * 2; i++) disc(c, i ? keep(c, { x: ctx.feet.x + (ctx.rng() - 0.5) * 11, y: y0, z: ctx.feet.z + (ctx.rng() - 0.5) * 11 }, 1) : ctx.feet, 1.2, 0.9 + i * 0.16, { damage: 4, colour: '#e8dcc0' });
        if (--w.left > 0) { line(c, ctx.feet); w.a = { ...c.pos }; become(c, 'wind'); cue('wind'); break; }
        w.face = Math.atan2(w.a.x - w.b.x, w.a.z - w.b.z);
        become(c, 'stuck');
        break;
      }
      case 'over':
        // Over you, following a moment; then it's let go
        if (c.t < W.drop * 0.7) { w.b = keep(c, { ...ctx.feet, y: y0 + W.up }, 2); for (const z of c.zones) if (z.mark) z.at = { ...w.b, y: y0 }; }
        to(w.b, 7);
        if (c.t >= W.drop) { w.hit = false; w.a = { ...c.pos }; become(c, 'drop'); cue('swing'); }
        break;
      case 'drop': {
        const k = Math.min(1, c.t / 0.32);
        c.pos = { x: w.b.x, y: w.a.y + (y0 + W.radius * 0.7 - w.a.y) * k * k, z: w.b.z };
        touch(W.radius + 0.3);
        if (k < 1) break;
        cue('floor');
        wave(c, c.pos, { speed: 8 + s });
        w.face = Math.atan2(ctx.feet.x - c.pos.x, ctx.feet.z - c.pos.z);
        become(c, 'stuck');
        break;
      }
      case 'stuck':
        if (c.t < W.stuck - s * 0.4) break;
        cue('free');
        become(c, 'hang');
        break;
    }
    const h = c.parts[0], open = c.mode === 'stuck';
    if (open && !h.open) cue('open');
    h.open = open;
    const e = open ? easeIn(c.t * 3) : 0;
    h.pos = { x: c.pos.x + Math.sin(w.face) * (W.radius * 0.75) * e, y: c.pos.y, z: c.pos.z + Math.cos(w.face) * (W.radius * 0.75) * e };
    h.radius = open ? 1.35 : 0.1;
    c.parts[1].pos = { ...c.pos };
  },
};
