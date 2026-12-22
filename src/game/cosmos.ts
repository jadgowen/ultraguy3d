// The way to CULL (Mission 9, src/levels/mission9.ts): a set, being struck. Everything here is a piece of the world
// CULL's putting away, out among the stars.
//  - THE SET. A room, till you're in the middle of it: then its walls are deleted, one after another round you, and
//    there was never anything behind them but space. (`deletes`: groups that go, and groups that come, on a timer from
//    where you walked.)
//  - THE PANELS. A walkway panels come down at you, each with one way through (src/game/panels.ts).
//  - THE PICTURE. CULL's frame, on the move: the road's only there inside it. Get in and stay in the picture: it goes
//    on ahead at a walk, round corners, up, over what's missing. Out of it there's nothing under you.
//  - THE SHUTTER. A great eye at the end of a hall, that opens every few seconds, and what it sees it burns: be behind
//    something. What there is to be behind is moving. Get to its foot, and it's put out.
//  - THE DRIFT. Bits of everywhere you've been, going round out there. There's hardly any pull: jump, and you go.
// Pure logic: the sim steps it, src/render/cosmos.ts draws it.
import type { Box, Vec3 } from './collision';
import { type Cut, PANEL, type Panel, stepPanel, throwPanel } from './panels';

export const COSMOS = {
  /** THE PICTURE: how fast it goes; it waits this long once you're in it, and this long lets you be out of step. */
  frame: { speed: 3.7, start: 1.2 },
  /** THE SHUTTER: shut, opening (the warning), open (what it burns). */
  shutter: { shut: 2.3, warn: 1.5, open: 0.55, damage: 6 },
  /** The pull, out in THE DRIFT (a share of what it is everywhere else). */
  pull: 0.4,
};

export interface DeleteSpec {
  /** Walk into this and the clock starts. */
  when: Box;
  /** Groups gone, one every `every` seconds; and groups that come, after. */
  gone: string[];
  come: string[];
  every: number;
}
export interface LaneSpec {
  /** While you're in here they come. */
  zone: Box;
  axis: 'x' | 'z';
  dir: 1 | -1;
  from: number;
  to: number;
  speed: number;
  u0: number;
  u1: number;
  floor: number;
  /** Seconds between them, and what they are, round and round. */
  every: number;
  cuts: Cut[];
}
export interface FrameSpec {
  /** Its middle's way along; half its size, across and along; the prefix of its road's groups. */
  path: Vec3[];
  half: { x: number; z: number };
  tiles: string;
  /** Stand in here and it starts. */
  start: Box;
}
export interface ShutterSpec {
  eye: Vec3;
  zone: Box;
  /** Get here and it's put out: these groups go. */
  foot: Box;
  gone: string[];
}
export interface CosmosSpec {
  deletes: DeleteSpec[];
  lanes: LaneSpec[];
  frame: FrameSpec;
  shutter: ShutterSpec;
  /** Where there's hardly any pull. */
  light: Box[];
  /** The pieces of everywhere adrift in it, for the renderer: which of Level.movers each is, and what of. */
  pieces: { mover: number; what: 'street' | 'roof' | 'belfry' | 'boxcar' | 'jetty' | 'stair' | 'reef' }[];
}

export interface CosmosState {
  spec: CosmosSpec;
  /** Each delete's clock (-1: not started), and how many it's done. */
  clocks: { t: number; done: number }[];
  lanes: { next: number; n: number }[];
  panels: Panel[];
  /** THE PICTURE: metres along its path; seconds you've been stood in it at the start; how it stands. */
  frame: { s: number; held: number; state: 'waiting' | 'going' | 'there'; length: number };
  /** The road's blocks that are there now. */
  road: Set<string>;
  shutter: { t: number; out: boolean; burnt: boolean };
  light: boolean;
}

export interface CosmosOut {
  gone: string[];
  come: string[];
  /** A panel was put up; went by you; caught you. */
  thrown: Panel | null;
  by: boolean;
  hit: Panel | null;
  /** THE PICTURE set off, got there, and whether the road's changed. */
  rolling: boolean;
  arrived: boolean;
  changed: boolean;
  /** THE SHUTTER: opening; open; it saw you (burn); it's put out. */
  shutter: 'warn' | 'open' | 'out' | null;
  burnt: boolean;
}

const inside = (b: Box, p: Vec3) => p.x > b.min.x && p.x < b.max.x && p.y > b.min.y - 0.1 && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z;
const span = (a: Vec3, b: Vec3) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);

export function pathLength(path: readonly Vec3[]): number {
  let l = 0;
  for (let i = 1; i < path.length; i++) l += span(path[i - 1], path[i]);
  return l;
}
/** The point `s` metres along a path. */
export function alongPath(path: readonly Vec3[], s: number): Vec3 {
  for (let i = 1; i < path.length; i++) {
    const l = span(path[i - 1], path[i]);
    if (s <= l || i === path.length - 1) {
      const k = Math.max(0, Math.min(1, s / l)), a = path[i - 1], b = path[i];
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k };
    }
    s -= l;
  }
  return path[0];
}
/** Where THE PICTURE is. */
export const frameAt = (c: CosmosState): Vec3 => alongPath(c.spec.frame.path, c.frame.s);

export function createCosmos(spec: CosmosSpec): CosmosState {
  return {
    spec,
    clocks: spec.deletes.map(() => ({ t: -1, done: 0 })),
    lanes: spec.lanes.map(() => ({ next: 0.4, n: 0 })),
    panels: [],
    frame: { s: 0, held: 0, state: 'waiting', length: pathLength(spec.frame.path) },
    road: new Set(),
    shutter: { t: 0, out: false, burnt: false },
    light: false,
  };
}
/** Fell, or died: what's on the move is back where it starts (what's been deleted stays deleted). */
export function rewindCosmos(c: CosmosState): void {
  c.panels = [];
  c.lanes = c.spec.lanes.map(() => ({ next: 0.8, n: 0 }));
  if (c.frame.state !== 'there') Object.assign(c.frame, { s: 0, held: 0, state: 'waiting' });
  c.shutter.t = 0;
}

/** The shutter's doing now: 0..1 through it. */
export function shutterNow(c: CosmosState): { state: 'shut' | 'warn' | 'open' | 'out'; k: number } {
  const S = COSMOS.shutter, t = c.shutter.t;
  if (c.shutter.out) return { state: 'out', k: 1 };
  if (t < S.shut) return { state: 'shut', k: t / S.shut };
  if (t < S.shut + S.warn) return { state: 'warn', k: (t - S.shut) / S.warn };
  return { state: 'open', k: (t - S.shut - S.warn) / S.open };
}

export function stepCosmos(c: CosmosState, dt: number, ctx: {
  feet: Vec3; chest: Vec3; tall: number; ghost: boolean; safe: boolean;
  /** The road's blocks: group, middle. */
  road: readonly { group: string; at: Vec3 }[];
  sees: (from: Vec3) => boolean;
}): CosmosOut {
  const o: CosmosOut = { gone: [], come: [], thrown: null, by: false, hit: null, rolling: false, arrived: false, changed: false, shutter: null, burnt: false };
  const { spec } = c, you = ctx.feet;
  // What's deleted
  spec.deletes.forEach((d, i) => {
    const k = c.clocks[i], all = d.gone.length + d.come.length;
    if (k.t < 0) {
      if (!inside(d.when, you)) return;
      k.t = 0;
    }
    k.t += dt;
    while (k.done < all && k.t >= (k.done + 1) * d.every) {
      if (k.done < d.gone.length) o.gone.push(d.gone[k.done]);
      else o.come.push(d.come[k.done - d.gone.length]);
      k.done++;
    }
  });
  // The panels
  spec.lanes.forEach((l, i) => {
    const k = c.lanes[i];
    if (!inside(l.zone, you)) {
      k.next = Math.max(k.next, 0.5);
      return;
    }
    if ((k.next -= dt) > 0) return;
    k.next = l.every;
    const cut = l.cuts[k.n++ % l.cuts.length];
    o.thrown = throwPanel({ axis: l.axis, dir: l.dir, from: l.from, to: l.to, speed: l.speed, u0: l.u0, u1: l.u1, floor: l.floor, cut, wait: PANEL.wait * 0.7 });
    c.panels.push(o.thrown);
  });
  c.panels = c.panels.filter((p) => {
    const r = stepPanel(p, dt, { feet: you, tall: ctx.tall, ghost: ctx.ghost, safe: ctx.safe });
    if (r === 'hit') o.hit = p;
    if (r === 'by') o.by = true;
    return r !== 'gone';
  });
  // THE PICTURE
  const f = c.frame, F = spec.frame;
  if (f.state === 'waiting') {
    f.held = inside(F.start, you) ? f.held + dt : 0;
    if (f.held >= COSMOS.frame.start) {
      f.state = 'going';
      o.rolling = true;
    }
  } else if (f.state === 'going') {
    f.s = Math.min(f.length, f.s + COSMOS.frame.speed * dt);
    if (f.s >= f.length) {
      f.state = 'there';
      o.arrived = true;
    }
  }
  const at = frameAt(c);
  for (const r of ctx.road) {
    // (once it's there, it stays: you've been across it)
    const on = Math.abs(r.at.x - at.x) < F.half.x && Math.abs(r.at.z - at.z) < F.half.z;
    if (on === c.road.has(r.group)) continue;
    if (on) c.road.add(r.group);
    else c.road.delete(r.group);
    o.changed = true;
  }
  // THE SHUTTER
  const s = c.shutter, S = COSMOS.shutter;
  if (!s.out) {
    if (inside(spec.shutter.foot, you)) {
      s.out = true;
      o.shutter = 'out';
      o.gone.push(...spec.shutter.gone);
    } else if (inside(spec.shutter.zone, you)) {
      const was = shutterNow(c).state;
      s.t += dt;
      if (s.t >= S.shut + S.warn + S.open) {
        s.t = 0;
        s.burnt = false;
      }
      const now = shutterNow(c).state;
      if (now !== was && now === 'warn') o.shutter = 'warn';
      if (now !== was && now === 'open') o.shutter = 'open';
      if (now === 'open' && !s.burnt && !ctx.safe && ctx.sees(spec.shutter.eye)) {
        s.burnt = true;
        o.burnt = true;
      }
    } else {
      s.t = 0;
      s.burnt = false;
    }
  }
  c.light = spec.light.some((b) => inside(b, you));
  return o;
}
