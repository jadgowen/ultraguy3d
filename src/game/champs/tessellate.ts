// TESSELLATE (POINT OF VIEW): a floor of birds, black ones and white ones, that fit together with nothing left between.
// Half of it wakes: every black tile (it shivers first) lifts off as a flock, and where it was there's nothing; stand on
// the white. They go up, and round, and come down across you in a stream (a strip on the floor: get out of it, onto
// tiles that are there). One of them's gold, and leads: that's the one to hit. Then they settle, back where they fit;
// and then it's the white ones.
import type { Vec3 } from '../collision';
import { type Champ, type ChampDef, become, edgeAlong, flat, stageOf, strip } from '../champion';

export interface Tess {
  /** Which half's up (or waking). */
  white: boolean;
  /** Where the leader is, where it's going; its loop's middle and how far round. */
  lead: Vec3;
  vel: Vec3;
  round: number;
  from: Vec3;
  to: Vec3;
  left: number;
  hit: boolean;
  /** How far up the flock is off the floor (0..1), for the renderer. */
  up: number;
}
export const TESS = { shiver: 1.5, up: 1, loop: 2.1, warn: 0.85, dive: 0.8, settle: 1.1, damage: 5, high: 5.4 };

const wake = (c: Champ, white: boolean) => { const t = c.tess!; t.white = white; t.left = 2 + (stageOf(c) > 1 ? 1 : 0); become(c, 'shiver'); };

export const tess: ChampDef = {
  hp: 48,
  start: (c) => {
    c.tess = { white: false, lead: { ...c.pos }, vel: { x: 0, y: 0, z: 0 }, round: 0, from: { ...c.pos }, to: { ...c.pos }, left: 2, hit: false, up: 0 };
    c.parts = [{ id: 'gold', pos: { ...c.pos }, radius: 0.9, open: false, alive: true }];
  },
  step: (c, dt, ctx, out) => {
    const t = c.tess!, T = TESS, s = stageOf(c), y = c.spec.at.y, at = c.spec.at, quick = 1 - s * 0.12;
    const cue = (what: string, p: Vec3 = t.lead) => out.cues.push({ what, at: { ...p } });
    const fly = (p: Vec3, k: number) => { const was = { ...t.lead }, e = Math.min(1, dt * k); t.lead = { x: t.lead.x + (p.x - t.lead.x) * e, y: t.lead.y + (p.y - t.lead.y) * e, z: t.lead.z + (p.z - t.lead.z) * e }; t.vel = { x: (t.lead.x - was.x) / dt, y: (t.lead.y - was.y) / dt, z: (t.lead.z - was.z) / dt }; };
    const mine = () => c.spec.tiles!.filter((q) => q.white === t.white);
    switch (c.mode) {
      case 'wait': t.lead = { ...at }; wake(c, false); cue('wake', at); break;
      case 'shiver':
        t.up = 0;
        if (c.t < T.shiver * quick) break;
        // They're off
        for (const q of mine()) c.gone.add(q.group);
        out.changed = true;
        t.lead = { x: at.x, y: y + 0.4, z: at.z };
        become(c, 'rise');
        cue('off', at);
        break;
      case 'rise':
        t.up = Math.min(1, c.t / T.up);
        fly({ x: at.x, y: y + T.high, z: at.z }, 3);
        if (c.t >= T.up) { t.round = Math.atan2(t.lead.x - at.x, t.lead.z - at.z); become(c, 'loop'); }
        break;
      case 'loop': {
        // Round, over the ground, the gold one out in front
        t.round += dt * (2.1 + s * 0.35);
        const g = c.spec.ground, rx = (g.x1 - g.x0) / 2 + 1.5, rz = (g.z1 - g.z0) / 2 + 0.5;
        fly({ x: at.x + Math.sin(t.round) * rx, y: y + 3.6 + Math.sin(t.round * 2) * 1.1, z: at.z + Math.cos(t.round) * rz }, 4);
        if (c.t < T.loop * quick) break;
        const d = flat(t.lead, ctx.feet) || 1, dx = (ctx.feet.x - t.lead.x) / d, dz = (ctx.feet.z - t.lead.z) / d;
        t.from = { ...t.lead };
        const far = edgeAlong(c, ctx.feet, dx, dz, -1);
        t.to = { ...far, y: y + 2.6 };
        t.hit = false;
        strip(c, { ...t.from, y }, far, 1.1, T.warn, { mark: true, live: T.dive, colour: t.white ? '#ffffff' : '#8a7aff' });
        become(c, 'aim');
        cue('aim');
        break;
      }
      case 'aim': fly({ x: t.from.x, y: y + 4.6, z: t.from.z }, 3); if (c.t >= T.warn) { t.from = { ...t.lead }; become(c, 'dive'); cue('dive'); } break;
      case 'dive': {
        const k = Math.min(1, c.t / (T.dive * quick)), low = 1 - Math.sin(k * Math.PI);
        const p = { x: t.from.x + (t.to.x - t.from.x) * k, y: y + 1.1 + low * 2.6, z: t.from.z + (t.to.z - t.from.z) * k };
        t.vel = { x: (p.x - t.lead.x) / dt, y: (p.y - t.lead.y) / dt, z: (p.z - t.lead.z) / dt };
        t.lead = p;
        // (the whole stream of them behind it: anywhere on the strip it's got to)
        const d = flat(t.from, t.to) || 1, u = ((ctx.feet.x - t.from.x) * (t.to.x - t.from.x) + (ctx.feet.z - t.from.z) * (t.to.z - t.from.z)) / (d * d);
        const off = Math.hypot(ctx.feet.x - (t.from.x + (t.to.x - t.from.x) * u), ctx.feet.z - (t.from.z + (t.to.z - t.from.z) * u));
        if (!t.hit && u > 0 && u < k + 0.05 && u > k - 0.4 && off < 1.35 && ctx.feet.y < y + 2) { t.hit = true; if (!ctx.safe && !ctx.ghost) out.hurts.push({ damage: T.damage, from: t.lead }); }
        if (k < 1) break;
        t.round = Math.atan2(t.lead.x - at.x, t.lead.z - at.z);
        if (--t.left > 0) become(c, 'loop');
        else { become(c, 'settle'); cue('settle'); }
        break;
      }
      case 'settle':
        t.up = Math.max(0, 1 - c.t / T.settle);
        fly({ x: at.x, y: y + 2.4, z: at.z }, 2.5);
        if (c.t < T.settle) break;
        // Back where they fit (and not on you, if you're stood where one goes: it waits)
        c.gone.clear();
        out.changed = true;
        cue('down', at);
        wake(c, !t.white);
        break;
    }
    const p = c.parts[0];
    p.pos = { ...t.lead };
    p.open = c.mode !== 'shiver' && c.mode !== 'wait' && !(c.mode === 'rise' && c.t < 0.3);
    p.radius = p.open ? 1.05 : 0.1;
  },
};
