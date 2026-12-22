// THE INDEX (VANISHING POINT): the book the reading room's about, and it's open at you. It turns to a page, holds it up,
// and what's drawn on the page happens: ripples (two rings off it, to jump), columns (they come down off the ceiling:
// one's on you), lines of type (rows of it across the room, a word missing out of each: be where it's missing). Two
// pages (then three, then four), and then it comes for you, open wide, and claps shut. Shut, it's on the floor, and its
// clasp's undone.
import type { Vec3 } from '../collision';
import { type ChampDef, become, disc, easeIn, keep, shotAt, stageOf, strip, wave } from '../champion';

export type Page = 'ripples' | 'columns' | 'type' | 'blank';
export interface Index {
  page: Page;
  left: number;
  fired: number;
  /** How far open it is (0 shut .. 1 flat open). */
  open: number;
  to: Vec3;
  from: Vec3;
  /** Turning: how far over the page is. */
  turn: number;
  gap: number;
}
export const INDEX = { up: 3.4, turn: 0.55, read: 0.95, act: 1.9, shut: 4, damage: 7 };
const PAGES: Page[] = ['ripples', 'columns', 'type'];

export const index: ChampDef = {
  hp: 42,
  start: (c) => {
    c.pos = { x: c.spec.at.x, y: c.spec.at.y + 0.6, z: c.spec.at.z };
    c.index = { page: 'blank', left: 2, fired: 0, open: 0, to: { ...c.pos }, from: { ...c.pos }, turn: 0, gap: 0 };
    c.parts = [{ id: 'clasp', pos: { ...c.pos }, radius: 1, open: false, alive: true }, { id: 'cover', pos: { ...c.pos }, radius: 1.7, open: false, alive: true }];
  },
  step: (c, dt, ctx, out) => {
    const b = c.index!, I = INDEX, s = stageOf(c), quick = 1 - s * 0.13, y0 = c.spec.at.y, g = c.spec.ground;
    const cue = (what: string, at: Vec3 = c.pos) => out.cues.push({ what, at: { ...at } });
    const face = (k = 4) => { const want = Math.atan2(ctx.feet.x - c.pos.x, ctx.feet.z - c.pos.z), d = ((want - c.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI; c.yaw += d * Math.min(1, dt * k); };
    const hover = () => {
      // Off at the far side of the room from you
      const cx = (g.x0 + g.x1) / 2, cz = (g.z0 + g.z1) / 2, away = { x: cx + (cx - ctx.feet.x) * 0.55, y: 0, z: cz + (cz - ctx.feet.z) * 0.55 }, to = keep(c, away, 2.5), e = Math.min(1, dt * 1.6);
      c.pos = { x: c.pos.x + (to.x - c.pos.x) * e, y: c.pos.y + (y0 + I.up + Math.sin(c.time * 1.7) * 0.25 - c.pos.y) * e * 1.5, z: c.pos.z + (to.z - c.pos.z) * e };
      face();
    };
    switch (c.mode) {
      case 'wait': become(c, 'rise'); cue('rise'); break;
      case 'rise':
        hover();
        b.open = easeIn(c.t / 1.4);
        if (c.t >= 1.7) become(c, 'turn');
        break;
      case 'turn': {
        hover();
        b.open = Math.min(1, b.open + dt * 3);
        if (!b.turn) { cue('page'); let p = PAGES[Math.floor(ctx.rng() * 3) % 3]; if (p === b.page) p = PAGES[(PAGES.indexOf(p) + 1) % 3]; b.page = c.n === 0 ? 'ripples' : p; c.n++; }
        b.turn = Math.min(1, c.t / (I.turn * quick));
        if (b.turn >= 1) { b.turn = 0; b.fired = 0; b.gap = 0.15 + ctx.rng() * 0.7; become(c, 'read'); cue(`read-${b.page}`); }
        break;
      }
      case 'read':
        hover();
        if (c.t >= I.read * quick) become(c, 'act');
        break;
      case 'act': {
        face(2);
        const at = (n: number, t: number) => b.fired === n && c.t >= t;
        if (b.page === 'ripples') {
          for (let i = 0; i < 2 + (s > 1 ? 1 : 0); i++) if (at(i, i * 0.62)) { b.fired++; wave(c, c.pos, { speed: 10 + s, reach: 26, colour: '#7ac0ff' }); cue('ripple'); }
        } else if (b.page === 'columns') {
          for (let i = 0; i < 5 + s * 2; i++) if (at(i, i * 0.2)) { b.fired++; const p = i % 2 ? keep(c, { x: ctx.feet.x + (ctx.rng() - 0.5) * 9, y: y0, z: ctx.feet.z + (ctx.rng() - 0.5) * 9 }, 1) : ctx.feet; disc(c, p, 1.25, 0.85, { damage: 5, high: 6, colour: '#ffe0a0' }); if (!i) cue('columns'); }
        } else {
          // Across the room, a row at a time, a word missing
          for (let i = 0; i < 2 + s; i++) if (at(i, i * 0.75)) {
            b.fired++;
            const dx = Math.sin(c.yaw), dz = Math.cos(c.yaw), wide = 15, n = 19, hole = ((b.gap + i * 0.37) % 0.8) - 0.4;
            for (let q = 0; q < n; q++) {
              const u = q / (n - 1) - 0.5;
              if (Math.abs(u - hole) < 0.085) continue;
              const from = { x: c.pos.x + dz * u * wide * 1.4, y: y0 + 1.1, z: c.pos.z - dx * u * wide * 1.4 };
              out.shots.push(shotAt(from, { x: from.x + dx, y: from.y, z: from.z + dz }, 10 + s, 4, 'block'));
            }
            cue('type');
          }
        }
        if (c.t < I.act) break;
        if (--b.left > 0) { become(c, 'turn'); break; }
        b.left = 2 + s;
        b.from = { ...c.pos };
        b.page = 'blank';
        become(c, 'gape');
        cue('gape');
        break;
      }
      case 'gape': {
        // It comes for you: in over you, open, its shadow on the floor either side of where it'll shut
        if (c.t < 0.35) { hover(); b.to = keep(c, { ...ctx.feet, y: y0 }, 2); break; }
        if (!b.fired || b.fired < 90) {
          b.fired = 90;
          b.from = { ...c.pos };
          c.yaw = Math.atan2(ctx.feet.x - c.pos.x, ctx.feet.z - c.pos.z);
          const dx = Math.sin(c.yaw), dz = Math.cos(c.yaw);
          b.to = keep(c, { ...ctx.feet, y: y0 }, 2);
          strip(c, { x: b.to.x - dz * 2.9, y: y0, z: b.to.z + dx * 2.9 }, { x: b.to.x + dz * 2.9, y: y0, z: b.to.z - dx * 2.9 }, 2.1, 0.9 * quick, { damage: I.damage, high: 4 });
        }
        const e = Math.min(1, (c.t - 0.35) / (0.9 * quick));
        c.pos = { x: b.from.x + (b.to.x - b.from.x) * easeIn(e * 1.25), y: b.from.y + (y0 + 1.6 - b.from.y) * easeIn(e), z: b.from.z + (b.to.z - b.from.z) * easeIn(e * 1.25) };
        if (e < 1) break;
        become(c, 'shut');
        cue('clap');
        cue('open');
        wave(c, c.pos, { reach: 7, speed: 8, colour: '#ffe0a0' });
        break;
      }
      case 'shut':
        b.open = Math.max(0, b.open - dt * 9);
        c.pos.y += (y0 + 0.75 - c.pos.y) * Math.min(1, dt * 8);
        if (c.t < I.shut - s * 0.5) break;
        cue('free');
        become(c, 'turn');
        break;
    }
    const q = c.parts[0];
    q.open = c.mode === 'shut';
    q.radius = q.open ? 1.6 : 0.1;
    q.pos = { ...c.pos };
    c.parts[1].pos = { ...c.pos };
    c.parts[1].radius = q.open ? 0.1 : 1.9;
  },
};
