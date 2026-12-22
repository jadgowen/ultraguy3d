// REJECTED (DEPTH OF FIELD, on the far side of the dark): a rubber stamp the size of a van, for whatever the Works
// won't have. It hangs over you, comes down where you're stood (get off it), and the floor rings (jump it); the less
// of it there is, the more times it stamps. You've no blaster. But it goes through viewports the same as anything: get
// it to stamp on one, and it goes in to the elbow and comes out of the other, stuck, its pad in the open. That
// wrenches it, wherever the other one is; if that's somewhere you can get at, cut it while it's stuck.
import type { Vec3 } from '../collision';
import type { Viewport } from '../viewport';
import { type ChampDef, become, disc, flat, hitPart, keep, stageOf, wave } from '../champion';

export interface Stamp {
  /** Where it's coming down. */
  mark: Vec3;
  /** Stamps left before it has a rest. */
  left: number;
  /** Stuck through a viewport: where it went in, where it's come out, and which way that faces. */
  through: { in: Vec3; out: Vec3; n: Vec3 } | null;
  /** Where it's stamped (for the print it leaves), and how many times. */
  print: Vec3;
  prints: number;
}
export const STAMP = {
  up: 7.5, radius: 2.3,
  /** Over you before it marks a place; the mark follows you, then stops; down; a rest after. */
  hang: 1.0, follow: 0.45, warn: 1.0, down: 0.16, rest: 1.5,
  damage: 7,
  /** A viewport this near the middle of where it comes down, and it's in it. What that does to it; how long it's stuck. */
  near: 2.1, wrench: 6, stuck: 4,
};

export const stamp: ChampDef = {
  hp: 32,
  start: (c) => {
    c.pos = { x: c.spec.at.x, y: c.spec.at.y + 15, z: c.spec.at.z };
    c.stamp = { mark: { ...c.spec.at }, left: 1, through: null, print: { ...c.spec.at }, prints: 0 };
    c.parts = [{ id: 'pad', pos: { ...c.pos }, radius: 0.1, open: false, alive: true }, { id: 'block', pos: { ...c.pos }, radius: 1.8, open: false, alive: true }];
  },
  step: (c, dt, ctx, out) => {
    const w = c.stamp!, S = STAMP, s = stageOf(c), y0 = c.spec.at.y, quick = 1 - s * 0.16;
    const cue = (what: string, at: Vec3 = c.pos) => out.cues.push({ what, at: { ...at } });
    const to = (p: Vec3, k: number) => { const e = Math.min(1, dt * k); c.pos = { x: c.pos.x + (p.x - c.pos.x) * e, y: c.pos.y + (p.y - c.pos.y) * e, z: c.pos.z + (p.z - c.pos.z) * e }; };
    const aim = () => {
      w.mark = keep(c, { ...ctx.feet, y: y0 }, 2);
      disc(c, w.mark, S.radius, S.warn * quick, { damage: S.damage, high: 2.6, colour: '#ff3a4a' });
      become(c, 'mark');
      cue('aim');
    };
    switch (c.mode) {
      case 'wait': become(c, 'hang'); cue('down'); break;
      case 'hang':
        to({ x: ctx.feet.x, y: y0 + S.up, z: ctx.feet.z }, 2.6);
        if (c.t < (c.n ? S.hang * quick : 2)) break;
        c.n++;
        w.left = 1 + s;
        aim();
        break;
      case 'mark': {
        const z = c.zones[c.zones.length - 1];
        if (c.t < S.follow * quick) { w.mark = keep(c, { ...ctx.feet, y: y0 }, 2); if (z) z.at = { ...w.mark }; }
        to({ ...w.mark, y: y0 + S.up * 0.8 }, 9);
        if (c.t >= S.warn * quick - S.down) { become(c, 'stamp'); cue('swing'); }
        break;
      }
      case 'stamp': {
        const k = Math.min(1, c.t / S.down);
        c.pos = { x: w.mark.x, y: y0 + S.up * 0.8 * (1 - k * k), z: w.mark.z };
        if (k < 1) break;
        const [a, b] = ctx.ports ?? [null, null];
        const hole = (p: Viewport | null) => !!p && p.n.y > 0.5 && Math.abs(p.at.y - y0) < 0.5 && flat(p.at, w.mark) < S.near;
        const [i, o] = !a || !b ? [null, null] : hole(a) ? [a, b] : hole(b) ? [b, a] : [null, null];
        if (i && o) {
          // In to the elbow
          c.pos = { ...i.at };
          c.zones = [];
          w.through = { in: { ...i.at }, out: { ...o.at }, n: { ...o.n } };
          become(c, 'stuck');
          cue('trip', o.at);
          const pad = c.parts[0];
          pad.pos = { x: o.at.x + o.n.x * 1.1, y: o.at.y + o.n.y * 1.1, z: o.at.z + o.n.z * 1.1 };
          pad.radius = 1.5;
          pad.open = true;
          if (hitPart(c, pad, S.wrench) === 'down') { out.changed = true; cue('dead', o.at); }
          else cue('open', o.at);
          break;
        }
        w.print = { ...w.mark };
        w.prints++;
        cue('floor');
        wave(c, w.mark, { speed: 8.5 + s, reach: 15, colour: '#ff3a4a' });
        become(c, 'rest');
        break;
      }
      case 'rest':
        // Again, straight off, if it's any left; or a breather, and up
        if (w.left > 1) {
          to({ ...w.mark, y: y0 + S.up * 0.6 }, 6);
          if (c.t < 0.35) break;
          w.left--;
          aim();
          break;
        }
        if (c.t < S.rest * quick) break;
        become(c, 'hang');
        break;
      case 'stuck':
        if (c.t < S.stuck - s * 0.4) break;
        w.through = null;
        c.parts[0].open = false;
        c.parts[0].radius = 0.1;
        cue('free');
        become(c, 'hang');
        break;
    }
    if (!c.parts[0].open) c.parts[0].pos = { ...c.pos };
    c.parts[1].pos = { x: c.pos.x, y: c.pos.y + 1.6, z: c.pos.z };
  },
};
