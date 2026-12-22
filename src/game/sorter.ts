// What the Viewport Gun is good for besides walking through (Mission 4: the Depth Works, src/levels/depthworks.ts).
//   - Sorting light: a beam CULL sorts by. It stops at the first thing it meets, and burns machines (and you) on the
//     way; into a viewport, it comes out of the other. Coming out, it bends a little to find an eye. Hold it on an
//     eye a moment and the eye's gate opens, for good.
//   - Shots: a machine's shot that goes into a viewport comes out of the other as yours, and turns for a machine.
//   - Machines: one that walks over a viewport in the floor drops into it, and comes down hard wherever the other is.
//   - Guards: a gate that opens when every machine in its room's gone.
//   - Focus: in the air, aim, and everything slows while it lasts, so you can put a viewport up on the way past.
//   - The funnel: fall toward a viewport in the floor and it draws you in to its middle.
// Pure logic; the sim steps it.
import { type Box, type Vec3, rayVsBox } from './collision';
import type { Block } from './level';
import { type Viewport, type ViewportState, mapDir } from './viewport';

export const LIGHT = {
  reach: 120,
  /** How many viewports it'll go through before it gives up. */
  hops: 5,
  /** Out of a viewport it bends to an eye this near its way (the cosine). */
  bend: 0.985,
  /** Near enough a viewport's frame is in it (m). */
  margin: 0.4,
  /** Seconds on an eye before it opens; how fast it fades off one again. */
  charge: 0.7,
  fade: 0.5,
  /** What it does: to you, once; to a machine, this much this often. */
  hurt: 3,
  burn: 6,
  every: 0.1,
  radius: 0.16,
};

/** Focus: how slow, how long it lasts (seconds of yours), how fast it comes back on the ground. */
export const FOCUS = { slow: 0.3, time: 2.6, back: 1.6 };

/** The funnel over a viewport in the floor: how far to the side, how far up, how hard, once you're falling this fast. */
export const FUNNEL = { reach: 1.9, height: 34, pull: 7, fall: 7 };

/** ...and it draws a machine in, if it's near enough on foot (m, and how fast). */
export const DRAW = { reach: 2.4, height: 1.6, pull: 5 };

/** A machine dropped through: how fast it must land to be hurt, how much for each m/s over; what's under it is hurt too. */
export const TOSS = { from: 8, each: 0.9, under: 1.5 };

export interface LightSpec {
  id: string;
  from: Vec3;
  /** Unit. */
  dir: Vec3;
}
export interface EyeSpec {
  id: string;
  at: Vec3;
  radius: number;
  gate: string;
}
export interface GuardSpec {
  gate: string;
  area: Box;
}
export interface SorterSpec {
  lights: LightSpec[];
  eyes: EyeSpec[];
  guards: GuardSpec[];
}
export interface LightPath {
  segs: { a: Vec3; b: Vec3 }[];
  /** Which eye it ends on (-1: none). */
  eye: number;
  /** Did it go through a viewport at all? */
  bent: boolean;
}

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const sub = (a: Vec3, b: Vec3): Vec3 => add(a, b, -1);
const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z);

/** How far along a ray the first solid is (glass lets it through). */
export function firstSolid(from: Vec3, dir: Vec3, solids: readonly Box[], reach: number): number {
  let t = reach;
  for (const s of solids) {
    if ((s as Block).glass) continue;
    const k = rayVsBox(from, dir, s, t);
    if (k !== null && k < t) t = k;
  }
  return t;
}

/** Is a point on a viewport's face (within `margin` of its frame), coming in from in front? */
export function onPort(p: Viewport, at: Vec3, dir: Vec3, margin = 0): boolean {
  const rel = sub(at, p.at);
  return dot(dir, p.n) < 0 && Math.abs(dot(rel, p.n)) < 0.08 && Math.abs(dot(rel, p.right)) < p.hw + margin && Math.abs(dot(rel, p.up)) < p.hh + margin;
}

/** A point and a way, in one viewport and out of the other (just off its face). */
export function carry(from: Viewport, to: Viewport, at: Vec3, dir: Vec3, off = 0.06): { at: Vec3; dir: Vec3 } {
  const rel = sub(at, from.at), k = (v: number, h: number) => Math.max(-h, Math.min(h, v));
  const r = k(dot(rel, from.right), to.hw), u = k(dot(rel, from.up), to.hh);
  return { at: add(add(add(to.at, to.right, -r), to.up, u), to.n, off), dir: mapDir(from, to, dir) };
}

/** Where a beam goes: in straight lines, through viewports, till it meets something. */
export function castLight(from: Vec3, dir: Vec3, solids: readonly Box[], v: ViewportState | null, eyes: readonly { at: Vec3; radius: number }[], opt: { bend?: number; margin?: number } = {}): LightPath {
  const out: LightPath = { segs: [], eye: -1, bent: false };
  let a = from, d = dir;
  for (let hop = 0; hop <= LIGHT.hops; hop++) {
    if (out.bent) {
      // Out of a viewport: to an eye, if there's one about where it's going, with nothing in the way
      let best = opt.bend ?? LIGHT.bend, way: Vec3 | null = null;
      for (const e of eyes) {
        const to = sub(e.at, a), l = len(to) || 1, u = { x: to.x / l, y: to.y / l, z: to.z / l }, k = dot(u, d);
        if (k > best && firstSolid(a, u, solids, l) > l - e.radius - 0.4) { best = k; way = u; }
      }
      if (way) d = way;
    }
    let t = firstSolid(a, d, solids, LIGHT.reach);
    let hit = -1;
    eyes.forEach((e, i) => {
      const k = dot(sub(e.at, a), d);
      if (k > 0 && k - e.radius < t && len(sub(add(a, d, k), e.at)) < e.radius) { hit = i; t = Math.max(0, k - e.radius); }
    });
    const b = add(a, d, t);
    out.segs.push({ a, b });
    if (hit >= 0) { out.eye = hit; break; }
    const [p, q] = v?.ports ?? [null, null];
    if (!p || !q) break;
    const [i, o] = onPort(p, b, d, opt.margin) ? [p, q] : onPort(q, b, d, opt.margin) ? [q, p] : [null, null];
    if (!i || !o) break;
    const c = carry(i, o, b, d);
    a = c.at;
    d = c.dir;
    out.bent = true;
  }
  return out;
}

/** Does a beam's path go through a box? */
export function lightTouches(path: LightPath, box: Box): Vec3 | null {
  const grown: Box = { min: add(box.min, { x: 1, y: 1, z: 1 }, -LIGHT.radius), max: add(box.max, { x: 1, y: 1, z: 1 }, LIGHT.radius) };
  for (const s of path.segs) {
    const d = sub(s.b, s.a), l = len(d);
    if (l < 1e-3) continue;
    const t = rayVsBox(s.a, { x: d.x / l, y: d.y / l, z: d.z / l }, grown, l);
    if (t !== null) return add(s.a, d, t / l);
  }
  return null;
}

/** Does something small, moving `vel` for `dt` from `at`, go into a viewport? Where it comes out, and how. */
export function shotThrough(v: ViewportState, at: Vec3, vel: Vec3, dt: number): { at: Vec3; vel: Vec3 } | null {
  const [a, b] = v.ports;
  if (!a || !b) return null;
  for (const [p, q] of [[a, b], [b, a]] as const) {
    const into = -dot(vel, p.n), d = dot(sub(at, p.at), p.n);
    if (into <= 0 || d < -0.1 || d > into * dt + 0.2) continue;
    const hit = add(at, vel, d / into);
    const rel = sub(hit, p.at);
    // (a bit forgiving: near enough the frame's in it)
    if (Math.abs(dot(rel, p.right)) > p.hw + 0.35 || Math.abs(dot(rel, p.up)) > p.hh + 0.35) continue;
    const c = carry(p, q, hit, vel, 0.3);
    return { at: c.at, vel: c.dir };
  }
  return null;
}

/** The funnel: which way (and how far) to draw someone falling at `vy` toward a viewport in the floor. */
export function funnel(v: ViewportState, feet: Vec3, vy: number, dt: number): { x: number; z: number } | null {
  if (!v.ports[0] || !v.ports[1] || vy > -FUNNEL.fall) return null;
  for (const p of v.ports as Viewport[]) {
    if (p.n.y < 0.5) continue;
    const dx = p.at.x - feet.x, dz = p.at.z - feet.z, up = feet.y - p.at.y;
    if (up < 0 || up > FUNNEL.height || Math.hypot(dx, dz) > FUNNEL.reach) continue;
    const k = Math.min(1, FUNNEL.pull * dt);
    return { x: dx * k, z: dz * k };
  }
  return null;
}
