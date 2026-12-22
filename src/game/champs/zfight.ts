// Z-FIGHT (the edge of the world): two of them, one cyan, one magenta, and there's only room for one: two things drawn
// in the same place flicker and fight over it. They keep to opposite sides of you, throw blades of themselves, then both
// come straight at you at once. If one's nearer it gets there first, and they pass. Get half way between them, get out
// of the way at the last moment, and they meet: in the same place, tearing at each other, neither of them able to turn
// anything. That's when.
import type { Vec3 } from '../collision';
import { type ChampDef, become, edgeAlong, flat, keep, shotAt, stageOf, strip } from '../champion';

export interface Zfight {
  /** The two of them: where, where they're going, how far they've to go; out of it (they passed). */
  two: { pos: Vec3; from: Vec3; to: Vec3; yaw: number; hit: boolean }[];
  /** Together: where. */
  met: Vec3 | null;
  fired: number;
  spin: number;
  passes: number;
}
export const ZFIGHT = { up: 1.3, warn: 0.95, speed: 17, near: 1.9, met: 3.8, damage: 6, orbit: 7 };

export const zfight: ChampDef = {
  hp: 46,
  start: (c) => {
    const at = c.spec.at, one = (s: number) => ({ pos: { x: at.x + s * 4, y: at.y + ZFIGHT.up, z: at.z }, from: { ...at }, to: { ...at }, yaw: 0, hit: false });
    c.zfight = { two: [one(-1), one(1)], met: null, fired: 0, spin: 0, passes: 0 };
    c.parts = [{ id: 'cyan', pos: { ...at }, radius: 0.9, open: false, alive: true }, { id: 'magenta', pos: { ...at }, radius: 0.9, open: false, alive: true }];
  },
  step: (c, dt, ctx, out) => {
    const z = c.zfight!, Z = ZFIGHT, s = stageOf(c), y = c.spec.at.y + Z.up;
    const cue = (what: string, at: Vec3) => out.cues.push({ what, at: { ...at } });
    const aim = (e: Zfight['two'][number]) => { e.yaw = Math.atan2(ctx.feet.x - e.pos.x, ctx.feet.z - e.pos.z); };
    switch (c.mode) {
      case 'wait': become(c, 'round'); cue('rise', c.spec.at); z.spin = Math.atan2(ctx.feet.x - c.spec.at.x, ctx.feet.z - c.spec.at.z) + Math.PI / 2; break;
      case 'round': {
        // Either side of the ground, going round; not quite the same way off you, so you've to find the middle
        z.spin += dt * (0.55 + s * 0.15);
        z.two.forEach((e, i) => {
          const a = z.spin + (i ? Math.PI : 0), at = c.spec.at, to = keep(c, { x: at.x + Math.sin(a) * Z.orbit * 1.6, y, z: at.z + Math.cos(a) * Z.orbit * 1.6 }, 1.2), k = Math.min(1, dt * 3.2);
          e.pos = { x: e.pos.x + (to.x - e.pos.x) * k, y, z: e.pos.z + (to.z - e.pos.z) * k };
          aim(e);
        });
        const every = 0.55 - s * 0.08, n = Math.floor((c.t - 0.7) / every);
        if (n >= z.fired && z.fired < 3 + s) { const e = z.two[z.fired % 2]; z.fired++; out.shots.push(shotAt(e.pos, ctx.chest, 11 + s, 4, 'glitch')); cue('throw', e.pos); }
        if (c.t < 2.4) break;
        // Both of them, at you
        z.fired = 0;
        for (const e of z.two) {
          aim(e);
          const dx = Math.sin(e.yaw), dz = Math.cos(e.yaw), far = edgeAlong(c, ctx.feet, dx, dz, 0.8);
          e.from = { ...e.pos };
          e.to = { ...far, y };
          e.hit = false;
          strip(c, e.from, e.to, 0.75, Z.warn, { mark: true, live: 0.1, colour: e === z.two[0] ? '#30e8ff' : '#ff40d0' });
        }
        become(c, 'poise');
        cue('poise', ctx.feet);
        break;
      }
      case 'poise': if (c.t >= Z.warn) { become(c, 'dash'); cue('dash', z.two[0].pos); } break;
      case 'dash': {
        let there = 0;
        const go = (Z.speed + s * 1.5) * dt;
        for (const e of z.two) {
          const d = flat(e.pos, e.to);
          if (d < go) { e.pos = { ...e.to }; there++; continue; }
          e.pos = { x: e.pos.x + ((e.to.x - e.pos.x) / d) * go, y, z: e.pos.z + ((e.to.z - e.pos.z) / d) * go };
          if (!e.hit && flat(e.pos, ctx.feet) < 1.15 && ctx.feet.y < y + 0.9) { e.hit = true; if (!ctx.safe && !ctx.ghost) out.hurts.push({ damage: Z.damage, from: e.pos }); }
        }
        const [a, b] = z.two;
        if (there < 2 && flat(a.pos, b.pos) < Z.near && !a.hit && !b.hit) {
          // The same place, at the same time
          z.met = { x: (a.pos.x + b.pos.x) / 2, y, z: (a.pos.z + b.pos.z) / 2 };
          become(c, 'met');
          cue('met', z.met);
          cue('open', z.met);
          break;
        }
        if (there < 2) break;
        // Passed. (A second go at it, straight off, once it's hurt)
        z.passes++;
        z.spin = Math.atan2(a.pos.x - c.spec.at.x, a.pos.z - c.spec.at.z);
        become(c, 'round');
        if (s > 0 && z.passes % 2) c.t = 1.5;
        break;
      }
      case 'met': {
        const m = z.met!;
        z.two.forEach((e, i) => { const a = c.time * 31 + i * Math.PI, w = 0.12 + 0.1 * Math.sin(c.time * 47 + i); e.pos = { x: m.x + Math.sin(a) * w, y: y + Math.sin(a * 1.7) * 0.06, z: m.z + Math.cos(a) * w }; e.yaw = c.time * 3 + i * Math.PI; });
        if (c.t < Z.met - s * 0.4) break;
        z.met = null;
        z.spin = ctx.rng() * Math.PI * 2;
        become(c, 'round');
        cue('split', m);
        break;
      }
    }
    z.two.forEach((e, i) => { const p = c.parts[i]; p.pos = { ...e.pos }; p.open = c.mode === 'met'; p.radius = p.open ? 1.35 : 0.85; });
  },
};
