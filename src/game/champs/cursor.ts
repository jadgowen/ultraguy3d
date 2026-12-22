// THE CURSOR (STRUCK): out on CULL's desktop there's a mouse pointer the size of a bus, and somebody's using it. It
// clicks on you (its shadow, then its point; a ring comes off it). It drags a box round you, and what's in the box is
// SELECTED, and then it isn't there: be out of it. It takes hold of a window and throws it across, and there's only the
// one gap in it. Three of those, and there's too much going on, and it's an hourglass, thinking about it: it can't do a
// thing till it's finished. Shoot the hourglass.
import type { Vec3 } from '../collision';
import { type ChampDef, become, disc, easeIn, keep, stageOf, strip, wave } from '../champion';
import { type CutKind, PANEL, throwPanel } from '../panels';

export interface Cursor {
  /** Where its point is, going to. */
  to: Vec3;
  from: Vec3;
  clicks: number;
  jobs: number;
  /** The box it's dragging: one corner, the other. */
  box: { a: Vec3; b: Vec3 } | null;
  /** Its point's this far down (0..1). */
  down: number;
}
export const CURSOR = { up: 5.6, over: 0.75, click: 0.16, damage: 6, box: 4.6, drag: 0.8, warn: 0.95, busy: 4.6 };

export const cursor: ChampDef = {
  hp: 46,
  start: (c) => {
    c.pos = { x: c.spec.at.x, y: c.spec.at.y + CURSOR.up + 6, z: c.spec.at.z };
    c.cursor = { to: { ...c.pos }, from: { ...c.pos }, clicks: 0, jobs: 0, box: null, down: 0 };
    c.parts = [{ id: 'busy', pos: { ...c.pos }, radius: 1.4, open: false, alive: true }, { id: 'arrow', pos: { ...c.pos }, radius: 1.2, open: false, alive: true }];
  },
  step: (c, dt, ctx, out) => {
    const k = c.cursor!, C = CURSOR, s = stageOf(c), y = c.spec.at.y, quick = 1 - s * 0.14;
    const cue = (what: string, at: Vec3 = c.pos) => out.cues.push({ what, at: { ...at } });
    const glide = (p: Vec3, r = 6) => { const e = Math.min(1, dt * r); c.pos = { x: c.pos.x + (p.x - c.pos.x) * e, y: c.pos.y + (p.y - c.pos.y) * e, z: c.pos.z + (p.z - c.pos.z) * e }; };
    const next = () => {
      k.jobs++;
      k.down = 0;
      if (k.jobs > 2 + (s > 0 ? 1 : 0)) { k.jobs = 0; become(c, 'busy'); cue('busy'); cue('open'); return; }
      become(c, 'think');
    };
    switch (c.mode) {
      case 'wait': become(c, 'think'); cue('wake'); break;
      case 'think': {
        glide({ x: ctx.feet.x * 0.5 + c.spec.at.x * 0.5, y: y + C.up, z: ctx.feet.z * 0.5 + c.spec.at.z * 0.5 });
        if (c.t < (c.n ? 0.6 : 1.8)) break;
        const what = ['click', 'box', 'window'][c.n++ % 3];
        if (what === 'click') { k.clicks = 2 + s; become(c, 'over'); disc(c, ctx.feet, 1.7, C.over * quick, { damage: C.damage }); k.to = keep(c, ctx.feet); }
        else if (what === 'box') {
          // From one corner of it to the other, with you in it
          const w = C.box + s * 0.4, sx = ctx.rng() < 0.5 ? 1 : -1, sz = ctx.rng() < 0.5 ? 1 : -1, m = ctx.feet;
          k.box = { a: { x: m.x - sx * w, y, z: m.z - sz * w }, b: { x: m.x - sx * w, y, z: m.z - sz * w } };
          k.to = { x: m.x + sx * w, y, z: m.z + sz * w };
          k.from = { ...k.box.a };
          become(c, 'drag');
          cue('drag', k.box.a);
        } else {
          k.to = keep(c, { x: c.spec.at.x, y: y + 4, z: c.spec.at.z }, 1);
          become(c, 'grab');
          cue('grab');
        }
        break;
      }
      case 'over':
        glide({ x: k.to.x, y: y + 3.4, z: k.to.z }, 10);
        if (c.t >= C.over * quick) { become(c, 'click'); cue('click', k.to); wave(c, k.to, { speed: 9 + s, reach: 11, colour: '#8ab8ff' }); }
        break;
      case 'click':
        k.down = Math.min(1, c.t / 0.06);
        c.pos = { ...k.to, y: y + 0.1 };
        if (c.t < 0.45) break;
        k.down = 0;
        if (--k.clicks > 0) { become(c, 'over'); disc(c, ctx.feet, 1.7, C.over * quick, { damage: C.damage }); k.to = keep(c, ctx.feet); } else next();
        break;
      case 'drag': {
        const e = easeIn(c.t / C.drag), b = k.box!;
        b.b = { x: k.from.x + (k.to.x - k.from.x) * e, y, z: k.from.z + (k.to.z - k.from.z) * e };
        c.pos = { ...b.b, y: y + 0.4 };
        if (e < 1) break;
        // SELECTED
        const mx = (b.a.x + b.b.x) / 2;
        strip(c, { x: mx, y, z: b.a.z }, { x: mx, y, z: b.b.z }, Math.abs(b.b.x - b.a.x) / 2, C.warn * quick, { damage: C.damage + 1, high: 7, colour: '#4a90ff', live: 0.25 });
        become(c, 'delete');
        cue('selected', { x: mx, y, z: (b.a.z + b.b.z) / 2 });
        break;
      }
      case 'delete':
        glide({ ...c.pos, y: y + 4 }, 2);
        if (c.t >= C.warn * quick && k.box) { cue('delete', { x: (k.box.a.x + k.box.b.x) / 2, y, z: (k.box.a.z + k.box.b.z) / 2 }); k.box = null; }
        if (c.t >= C.warn * quick + 0.4) next();
        break;
      case 'grab': {
        glide(k.to, 5);
        if (c.t < 0.5) break;
        // Two of them (three, at the last), one after another, from any side
        const n = 1 + s, i = Math.floor((c.t - 0.5) / 0.95);
        if (i < n && c.panels.length <= i && k.clicks !== 100 + i) {
          k.clicks = 100 + i;
          const g = c.spec.ground, axis = ctx.rng() < 0.5 ? 'x' as const : 'z' as const, dir = ctx.rng() < 0.5 ? 1 as const : -1 as const;
          const cut: CutKind = (['door', 'window', 'hurdle'] as const)[Math.floor(ctx.rng() * 3) % 3];
          const lo = axis === 'x' ? g.x0 - 5 : g.z0 - 5, hi = axis === 'x' ? g.x1 + 5 : g.z1 + 5, u0 = axis === 'x' ? g.z0 - 1 : g.x0 - 1, u1 = axis === 'x' ? g.z1 + 1 : g.x1 + 1;
          const you = axis === 'x' ? ctx.feet.z : ctx.feet.x, want = you + (ctx.rng() - 0.5) * 12;
          c.panels.push(throwPanel({ axis, dir, from: dir > 0 ? lo : hi, to: dir > 0 ? hi : lo, speed: 10 + s, u0, u1, floor: y, cut: { kind: cut, u: Math.max(u0 + PANEL.door + 1.5, Math.min(u1 - PANEL.door - 1.5, want)) }, wait: 0.9 }));
          cue('window', axis === 'x' ? { x: dir > 0 ? lo : hi, y: y + 3, z: you } : { x: you, y: y + 3, z: dir > 0 ? lo : hi });
        }
        if (i >= n && c.panels.length === 0) { k.clicks = 0; next(); }
        break;
      }
      case 'busy':
        glide({ x: c.spec.at.x, y: y + 2.5, z: c.spec.at.z }, 3);
        if (c.t < C.busy - s * 0.5) break;
        cue('free');
        become(c, 'think');
        break;
    }
    const [busy, arrow] = c.parts, open = c.mode === 'busy';
    busy.open = open;
    busy.pos = { ...c.pos };
    busy.radius = open ? 1.7 : 0.1;
    arrow.pos = { x: c.pos.x + 0.6, y: c.pos.y + 1.4, z: c.pos.z };
    arrow.radius = open ? 0.1 : 1.3;
  },
};
