// The Viewport Gun (Mission 4: the Ultra Gun's broken, and Rivet lends you his prototype). Fire puts up the
// green viewport, the blast button the magenta one: framed screens on a surface, each showing the other side.
// Walk into one and you come out of the other, your momentum kept and turned to point out of it (drop into a
// floor viewport fast and you fly out of a wall one). They only go on screen panels (Block.screen: pale,
// gridded); on a wall a viewport's 1.2 by 2 m, on a floor or a ceiling 1.6 m square, nudged to fit the panel,
// refused if it can't. Also here: cubes (pick one up with the use button, put it down again; they go through
// viewports too), plates (held down by you or a cube, they open a gate: one with several plates opens only
// while they're all down), sorting belts (they carry you and cubes along) and scrub fields (they wipe your
// viewports, and a cube can't get through one).
// Pure logic: the sim steps it.
import { type Body, type Box, type Vec3, bodyBox, boxesOverlap, moveAndCollide, rayVsBox } from './collision';
import type { Block } from './level';

export const VIEWPORT = {
  /** Half sizes: across, up (a wall's), and a floor's or ceiling's. */
  wall: { hw: 0.6, hh: 1.0 },
  flat: { hw: 0.8, hh: 0.8 },
  /** How far the gun reaches. */
  reach: 60,
  /** Seconds between shots. */
  cooldown: 0.25,
  /** You come out at least this fast (so you clear it), this far off its face. */
  minOut: 3,
  /** A wall viewport this near its panel's foot settles onto it. */
  settle: 1.6,
  clear: 0.06,
  /** Coming out this fast or slower from a floor, it's just a step up (no pop). */
  colours: ['#5cff9a', '#ff5cc8'] as const,
};

export type PortId = 0 | 1;

export interface Viewport {
  /** Its middle, on the face. */
  at: Vec3;
  /** Out of the face; the screen's up and right (all unit axes). */
  n: Vec3;
  up: Vec3;
  right: Vec3;
  hw: number;
  hh: number;
  /** The panel it's on. */
  host: Box;
}

export interface ViewportState {
  ports: [Viewport | null, Viewport | null];
  cooldown: number;
}

export const createViewports = (): ViewportState => ({ ports: [null, null], cooldown: 0 });

const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const scale = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const AXES = ['x', 'y', 'z'] as const;
const unit = (axis: 'x' | 'y' | 'z', s: number): Vec3 => ({ x: axis === 'x' ? s : 0, y: axis === 'y' ? s : 0, z: axis === 'z' ? s : 0 });
const axisOf = (v: Vec3) => (Math.abs(v.x) > 0.5 ? 'x' : Math.abs(v.y) > 0.5 ? 'y' : 'z');

/** What a shot from the gun found: a viewport, a surface that won't take one, or nothing. */
export type Placed = { ok: true; port: Viewport } | { ok: false; at: Vec3 | null };

/**
 * Where a viewport goes, shot from `from` along `dir`: the first solid it meets, if that's a screen panel and
 * there's room on its face (not over the other viewport, nothing in front of it).
 */
export function aimViewport(from: Vec3, dir: Vec3, solids: readonly Box[], other: Viewport | null): Placed {
  let best: { t: number; s: Box } | null = null;
  for (const s of solids) {
    if ((s as Block).glass) continue; // (the shot goes through glass)
    const t = rayVsBox(from, dir, s, VIEWPORT.reach);
    if (t !== null && t > 1e-4 && (!best || t < best.t)) best = { t, s };
  }
  if (!best) return { ok: false, at: null };
  const hit = add(from, dir, best.t);
  const s = best.s;
  if (!(s as Block).screen) return { ok: false, at: hit };
  // The face it hit: the one it's nearest, facing the shot
  let n: Vec3 | null = null, bd = Infinity;
  for (const a of AXES) {
    for (const [side, edge] of [[-1, s.min[a]], [1, s.max[a]]] as const) {
      const d = Math.abs(hit[a] - edge);
      if (d < bd && dir[a] * side < 0) {
        bd = d;
        n = unit(a, side);
      }
    }
  }
  if (!n) return { ok: false, at: hit };
  const nAxis = axisOf(n);
  const flat = nAxis === 'y';
  // Up: a wall's is up; a floor's or ceiling's is the way you're facing, squared to the world
  let up: Vec3;
  if (!flat) up = { x: 0, y: 1, z: 0 };
  else up = Math.abs(dir.x) > Math.abs(dir.z) ? unit('x', Math.sign(dir.x) || 1) : unit('z', Math.sign(dir.z) || -1);
  const right = cross(up, n);
  const size = flat ? VIEWPORT.flat : VIEWPORT.wall;
  // Nudged onto the panel's face
  const at = { ...hit };
  at[nAxis] = n[nAxis] > 0 ? s.max[nAxis] : s.min[nAxis];
  for (const [dirv, half] of [[right, size.hw], [up, size.hh]] as const) {
    const a = axisOf(dirv);
    if (s.max[a] - s.min[a] < half * 2 - 1e-6) return { ok: false, at: hit };
    at[a] = (s as Block).snap ? (s.min[a] + s.max[a]) / 2 : Math.max(s.min[a] + half, Math.min(s.max[a] - half, at[a]));
  }
  // On a wall, near the panel's foot: it settles onto it (so you can walk in)
  if (!flat && !(s as Block).snap && at.y - size.hh - s.min.y < VIEWPORT.settle) at.y = s.min.y + size.hh;
  const port: Viewport = { at, n, up, right, hw: size.hw, hh: size.hh, host: s };
  // Not over the other one
  if (other && Math.abs(dot(other.n, n) - 1) < 1e-6 && Math.abs(other.at[nAxis] - at[nAxis]) < 1e-3) {
    const ra = axisOf(right), ua = axisOf(up);
    const ext = (p: Viewport, a: 'x' | 'y' | 'z') => (axisOf(p.right) === a ? p.hw : p.hh);
    if (Math.abs(other.at[ra] - at[ra]) < ext(other, ra) + size.hw && Math.abs(other.at[ua] - at[ua]) < ext(other, ua) + size.hh) return { ok: false, at: hit };
  }
  // Nothing in front of it (a wall's panel half under the floor, say)
  const front = portBox(port, 0.15);
  if (solids.some((k) => k !== s && boxesOverlap(front, k))) return { ok: false, at: hit };
  return { ok: true, port };
}

/** A thin box over a viewport's face, `depth` out from it. */
export function portBox(p: Viewport, depth: number): Box {
  const ext = { x: 0, y: 0, z: 0 };
  ext[axisOf(p.right)] = p.hw - 0.02;
  ext[axisOf(p.up)] = p.hh - 0.02;
  const c = add(p.at, p.n, depth / 2 + 0.01);
  ext[axisOf(p.n)] = depth / 2;
  return { min: { x: c.x - ext.x, y: c.y - ext.y, z: c.z - ext.z }, max: { x: c.x + ext.x, y: c.y + ext.y, z: c.z + ext.z } };
}

/** A direction through: in one, out of the other (turned half round its up, so it's not mirrored). */
export function mapDir(from: Viewport, to: Viewport, v: Vec3): Vec3 {
  const r = dot(v, from.right), u = dot(v, from.up), n = dot(v, from.n);
  return add(add(scale(to.right, -r), to.up, u), to.n, -n);
}

/** How far a body reaches along an axis from its middle. */
const halfAlong = (half: Vec3, v: Vec3) => Math.abs(v.x) * half.x + Math.abs(v.y) * half.y + Math.abs(v.z) * half.z;

export interface Traversal {
  /** Which it went in. */
  from: PortId;
  /** The body's new position (as its `pos`: feet, for you) and velocity. */
  pos: Vec3;
  vel: Vec3;
  /** Turn the view by this much (radians of yaw), or face this yaw outright. */
  turn: number;
  face: number | null;
}

/**
 * Is a body going into one of the viewports this step (with both up)? `pos` and `body` as for collision;
 * `resting`: it's standing still on something (on a floor viewport, it drops in).
 */
export function throughViewport(v: ViewportState, pos: Vec3, body: Body, vel: Vec3, dt: number, resting: boolean, yaw = 0): Traversal | null {
  const [a, b] = v.ports;
  if (!a || !b) return null;
  const half = { x: (body.hi.x - body.lo.x) / 2, y: (body.hi.y - body.lo.y) / 2, z: (body.hi.z - body.lo.z) / 2 };
  const centre = { x: pos.x + (body.lo.x + body.hi.x) / 2, y: pos.y + (body.lo.y + body.hi.y) / 2, z: pos.z + (body.lo.z + body.hi.z) / 2 };
  for (const [id, inn, out] of [[0, a, b], [1, b, a]] as const) {
    const rel = add(centre, inn.at, -1);
    const d = dot(rel, inn.n);
    const e = halfAlong(half, inn.n);
    let vn = dot(vel, inn.n);
    // Standing on a floor viewport: you drop in
    const drop = resting && inn.n.y > 0.5 && vn >= -0.01;
    if (drop) vn = -1;
    if (vn >= 0 || d < -0.05 || d + vn * dt > e + 0.03) continue;
    // Over it: your middle's inside its frame
    const r = dot(rel, inn.right), u = dot(rel, inn.up);
    const er = halfAlong(half, inn.right), eu = halfAlong(half, inn.up);
    const slackR = Math.max(0.12, inn.hw - er), slackU = Math.max(0.12, inn.hh - eu);
    if (Math.abs(r) > slackR + 0.05 || Math.abs(u) > slackU + 0.05) continue;
    // Out of the other: kept inside its frame, just off its face
    const outR = halfAlong(half, out.right), outU = halfAlong(half, out.up), outN = halfAlong(half, out.n);
    const rr = Math.max(-Math.max(0, out.hw - outR), Math.min(Math.max(0, out.hw - outR), -r));
    const uu = Math.max(-Math.max(0, out.hh - outU), Math.min(Math.max(0, out.hh - outU), u));
    const c2 = add(add(add(out.at, out.right, rr), out.up, uu), out.n, outN + VIEWPORT.clear);
    const newPos = { x: c2.x - (body.lo.x + body.hi.x) / 2, y: c2.y - (body.lo.y + body.hi.y) / 2, z: c2.z - (body.lo.z + body.hi.z) / 2 };
    let newVel = mapDir(inn, out, drop ? { ...vel, y: -1 } : vel);
    const outSpeed = dot(newVel, out.n);
    if (outSpeed < VIEWPORT.minOut) newVel = add(newVel, out.n, VIEWPORT.minOut - outSpeed);
    // Your view: turned the way you were carried, or facing out of a wall when you can't tell
    const fwd = { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) };
    const m = mapDir(inn, out, fwd);
    let turn = 0, face: number | null = null;
    if (Math.hypot(m.x, m.z) > 0.3) turn = Math.atan2(-m.x, -m.z) - yaw;
    else if (Math.abs(out.n.y) < 0.5) face = Math.atan2(-out.n.x, -out.n.z);
    return { from: id, pos: newPos, vel: newVel, turn, face };
  }
  return null;
}

/** Puts a viewport up (replacing that one). */
export function setViewport(v: ViewportState, id: PortId, p: Viewport): void {
  v.ports[id] = p;
}

/** Both gone (DEPTH flushes them). */
export function clearViewports(v: ViewportState): void {
  v.ports = [null, null];
}

// --- Cubes ---------------------------------------------------------------------------------------------

export const CUBE = {
  half: 0.4,
  gravity: 30,
  maxFall: 32,
  /** Carried: this far out in front of your eye; reach to pick one up. Its bottom's kept this far off the
   *  floor you're standing on. */
  carry: 1.6,
  lift: 0.3,
  reach: 2.4,
  /** Slowing on the ground (m/s²). */
  friction: 14,
  /** Most speed you can throw it with, carrying it about. */
  carrySpeed: 9,
};

export const CUBE_BODY: Body = { lo: { x: -CUBE.half, y: -CUBE.half, z: -CUBE.half }, hi: { x: CUBE.half, y: CUBE.half, z: CUBE.half } };

export interface Cube {
  /** Its middle. */
  pos: Vec3;
  vel: Vec3;
  held: boolean;
  grounded: boolean;
  /** Where it comes back to if it's lost (fell out of the world). */
  home: Vec3;
  /** Seconds since it last went through a viewport (for its fall, and the sounds). */
  since: number;
  /** Smashed (on DEPTH): seconds till another drops from its chute (0: it's here). */
  away: number;
}

export const createCube = (at: Vec3): Cube => ({ pos: { ...at }, vel: { x: 0, y: 0, z: 0 }, held: false, grounded: false, home: { ...at }, since: 99, away: 0 });

export const cubeBox = (c: Cube): Box => bodyBox(c.pos, CUBE_BODY);

/** A belt under a box's bottom (standing on its top), if any. */
export function beltUnder(b: Box, solids: readonly Box[]): { x: number; z: number } | null {
  for (const s of solids) {
    const belt = (s as Block).belt;
    if (!belt) continue;
    if (Math.abs(b.min.y - s.max.y) < 0.08 && b.max.x > s.min.x && b.min.x < s.max.x && b.max.z > s.min.z && b.min.z < s.max.z) return belt;
  }
  return null;
}

/** Is a box in a scrub field? */
export const inField = (b: Box, fields: readonly Box[]): boolean => fields.some((f) => boxesOverlap(b, f));

/** A cube, each step: carried in front of you, or falling and sliding (and through a viewport). */
export function stepCube(c: Cube, dt: number, solids: readonly Box[], v: ViewportState, hold: Vec3 | null): Traversal | null {
  c.since += dt;
  if (c.held && hold) {
    // Pulled to the spot in front of you (not through walls): up or down to it first, then across. If
    // something low's in the way across (a lip, a panel's edge), it lifts over it rather than catching.
    const before = { ...c.pos };
    moveAndCollide(c.pos, CUBE_BODY, { x: 0, y: hold.y - c.pos.y, z: 0 }, solids);
    const across = { x: hold.x - c.pos.x, y: 0, z: hold.z - c.pos.z };
    const from = { ...c.pos };
    const hit = moveAndCollide(c.pos, CUBE_BODY, across, solids);
    if ((hit.hitX || hit.hitZ) && Math.hypot(hold.x - c.pos.x, hold.z - c.pos.z) > 0.05) {
      const lifted = { ...from };
      const up = moveAndCollide(lifted, CUBE_BODY, { x: 0, y: 0.6, z: 0 }, solids);
      if (!up.hitY || lifted.y > from.y + 0.2) {
        moveAndCollide(lifted, CUBE_BODY, across, solids);
        const gotFar = Math.hypot(lifted.x - from.x, lifted.z - from.z) > Math.hypot(c.pos.x - from.x, c.pos.z - from.z) + 0.01;
        if (gotFar) {
          moveAndCollide(lifted, CUBE_BODY, { x: 0, y: hold.y - lifted.y, z: 0 }, solids);
          c.pos = lifted;
        }
      }
    }
    const moved = add(c.pos, before, -1);
    c.vel = scale(moved, 1 / Math.max(dt, 1e-6));
    const sp = Math.hypot(c.vel.x, c.vel.y, c.vel.z);
    if (sp > CUBE.carrySpeed) c.vel = scale(c.vel, CUBE.carrySpeed / sp);
    c.grounded = false;
    return null;
  }
  const t = throughViewport(v, c.pos, CUBE_BODY, c.vel, dt, c.grounded);
  if (t) {
    c.pos = t.pos;
    c.vel = t.vel;
    c.grounded = false;
    c.since = 0;
    return t;
  }
  c.vel.y = Math.max(-CUBE.maxFall, c.vel.y - CUBE.gravity * dt);
  const hit = moveAndCollide(c.pos, CUBE_BODY, scale(c.vel, dt), solids);
  if (hit.hitX) c.vel.x = 0;
  if (hit.hitZ) c.vel.z = 0;
  c.grounded = hit.hitY && c.vel.y < 0;
  if (hit.hitY) c.vel.y = 0;
  if (c.grounded) {
    const belt = beltUnder(cubeBox(c), solids);
    if (belt) {
      // Carried along it
      c.vel.x = belt.x;
      c.vel.z = belt.z;
    } else {
      const s = Math.hypot(c.vel.x, c.vel.z);
      const k = s > 0 ? Math.max(0, s - CUBE.friction * dt) / s : 0;
      c.vel.x *= k;
      c.vel.z *= k;
    }
  }
  return null;
}

// --- Plates and gates ---------------------------------------------------------------------------------

/** A plate on the floor: held down (by you or a cube), it opens its gate (a block group). */
export interface PlateSpec {
  /** Its top, as a box: anything standing in it holds it down. */
  box: Box;
  gate: string;
  /** Stays open once pressed. */
  latch?: boolean;
  /** Only a cube holds it down (not you). */
  cubeOnly?: boolean;
}

/** Is a plate held down by feet at `feet` (or a cube's bottom)? */
export function onPlate(p: PlateSpec, feet: Vec3): boolean {
  const b = p.box;
  return feet.x > b.min.x && feet.x < b.max.x && feet.z > b.min.z && feet.z < b.max.z && feet.y > b.min.y - 0.15 && feet.y < b.max.y + 0.35;
}
