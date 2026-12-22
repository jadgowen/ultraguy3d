// CULL's panels (Mission 9): walls that come across a place, each with one way through it. On the way in they come
// down a walkway at you, one after another; in its fight CULL throws them, its own armour, across its whole arena,
// from any side of you, and more than one at once.
//  - A panel stands a moment where it starts, lit, before it comes: and its way through is drawn on the floor all the
//    way across, so you can see where to be before it gets there. Two at once from two sides: where their strips
//    cross.
//  - The ways through: a doorway (be there), a hurdle (a low wall: jump it), a window (jump through it, there), a
//    beam (slide under it).
//  - It hurts, and it's gone by. The Clip Dash goes through one as if it wasn't there.
// Pure logic: src/game/cosmos.ts (the way in) and src/game/cull.ts (the fight) step them, src/render/panels.ts draws.
import type { Vec3 } from './collision';

export const PANEL = {
  height: 7,
  thick: 0.5,
  /** Its ways through: how wide a doorway or a window is; a hurdle's top; a window's sill and head; a beam's
   *  underside. */
  door: 2.1,
  hurdle: 1.15,
  sill: 1.0,
  head: 4.4,
  beam: 1.12,
  damage: 5,
  /** It stands lit this long before it comes. */
  wait: 1.1,
};

export type CutKind = 'door' | 'hurdle' | 'window' | 'beam';
export interface Cut {
  kind: CutKind;
  /** Where along the panel its way through is (the middle: on x for a panel going along z, and the other way). */
  u: number;
}

export interface Panel {
  id: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  /** Where it is along its way, and where it stops. */
  at: number;
  from: number;
  to: number;
  speed: number;
  /** The way it's across: from, to; the floor's height there. */
  u0: number;
  u1: number;
  floor: number;
  cut: Cut;
  /** Seconds till it comes. */
  wait: number;
  /** Seconds since it was put up. */
  t: number;
  hit: boolean;
  passed: boolean;
}

let ids = 0;
export function throwPanel(p: Omit<Panel, 'id' | 't' | 'hit' | 'passed' | 'at'>): Panel {
  return { ...p, id: ++ids, at: p.from, t: 0, hit: false, passed: false };
}

/** Is (u, y) solid panel (y over its floor)? */
export function solidAt(c: Cut, u: number, y: number): boolean {
  if (y > PANEL.height) return false;
  if (c.kind === 'door') return Math.abs(u - c.u) > PANEL.door;
  if (c.kind === 'hurdle') return y < PANEL.hurdle;
  if (c.kind === 'beam') return y > PANEL.beam;
  return Math.abs(u - c.u) > PANEL.door || y < PANEL.sill || y > PANEL.head;
}

/** Steps one: 'hit' the step it catches you, 'gone' once it's across, 'by' the step it's got past you. */
export function stepPanel(p: Panel, dt: number, you: { feet: Vec3; tall: number; ghost: boolean; safe: boolean }): 'hit' | 'gone' | 'by' | null {
  p.t += dt;
  if (p.wait > 0) {
    p.wait -= dt;
    return null;
  }
  const was = p.at;
  p.at += p.dir * p.speed * dt;
  const mine = p.axis === 'x' ? you.feet.x : you.feet.z, u = p.axis === 'x' ? you.feet.z : you.feet.x;
  const reach = PANEL.thick / 2 + 0.3;
  const lo = Math.min(was, p.at) - reach, hi = Math.max(was, p.at) + reach;
  if (!p.hit && mine > lo && mine < hi && u > p.u0 && u < p.u1) {
    const y = you.feet.y - p.floor;
    // Its edges are forgiving: your feet a hand up, your head a hand down, and a hand off each side
    const caught = [y + 0.15, y + you.tall / 2, y + you.tall - 0.15].some((h) => h > -1.5 && solidAt(p.cut, u, Math.max(0, h)));
    if (caught && !you.ghost && !you.safe) {
      p.hit = true;
      return 'hit';
    }
  }
  if (!p.passed && (p.dir > 0 ? p.at > mine + reach : p.at < mine - reach)) {
    p.passed = true;
    if (!p.hit) return 'by';
  }
  return (p.dir > 0 ? p.at >= p.to : p.at <= p.to) ? 'gone' : null;
}
