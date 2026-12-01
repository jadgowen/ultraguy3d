// Box collision and ray tests. Pure math: no Three.js here, so it runs in Vitest.

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** An axis-aligned box in world space. */
export interface Box {
  min: Vec3;
  max: Vec3;
}

/** A moving body's box, as offsets from its position (for the player: feet-centre). */
export interface Body {
  lo: Vec3;
  hi: Vec3;
}

export type Axis = 'x' | 'y' | 'z';

/** Gap left between a body and what it was pushed out of, so touching isn't overlapping. */
export const SKIN = 1e-4;
/** Longest move per sub-step; thinner than any wall, so nothing tunnels through. */
const MAX_SUBSTEP = 0.2;

export const v3 = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });

export function boxesOverlap(a: Box, b: Box): boolean {
  return (
    a.min.x < b.max.x && a.max.x > b.min.x &&
    a.min.y < b.max.y && a.max.y > b.min.y &&
    a.min.z < b.max.z && a.max.z > b.min.z
  );
}

export function bodyBox(pos: Vec3, body: Body): Box {
  return {
    min: { x: pos.x + body.lo.x, y: pos.y + body.lo.y, z: pos.z + body.lo.z },
    max: { x: pos.x + body.hi.x, y: pos.y + body.hi.y, z: pos.z + body.hi.z },
  };
}

export interface MoveResult {
  hitX: boolean;
  hitY: boolean;
  hitZ: boolean;
}

/** Moves along one axis, pushing back out of any solid it ends up inside. Returns whether it hit one. */
function moveAxis(pos: Vec3, body: Body, axis: Axis, d: number, solids: readonly Box[]): boolean {
  if (d === 0) return false;
  pos[axis] += d;
  let hit = false;
  let box = bodyBox(pos, body);
  for (const s of solids) {
    if (!boxesOverlap(box, s)) continue;
    pos[axis] = d > 0 ? s.min[axis] - body.hi[axis] - SKIN : s.max[axis] - body.lo[axis] + SKIN;
    hit = true;
    box = bodyBox(pos, body);
  }
  return hit;
}

/**
 * Moves `pos` by `delta`, one axis at a time (Y first, so landing on a ledge's edge wins over
 * bumping its side), in sub-steps short enough not to pass through walls. Mutates `pos`.
 */
export function moveAndCollide(pos: Vec3, body: Body, delta: Vec3, solids: readonly Box[]): MoveResult {
  const res: MoveResult = { hitX: false, hitY: false, hitZ: false };
  const longest = Math.max(Math.abs(delta.x), Math.abs(delta.y), Math.abs(delta.z));
  const n = Math.max(1, Math.ceil(longest / MAX_SUBSTEP));
  for (let i = 0; i < n; i++) {
    if (!res.hitY && moveAxis(pos, body, 'y', delta.y / n, solids)) res.hitY = true;
    if (!res.hitX && moveAxis(pos, body, 'x', delta.x / n, solids)) res.hitX = true;
    if (!res.hitZ && moveAxis(pos, body, 'z', delta.z / n, solids)) res.hitZ = true;
  }
  return res;
}

/** Distance along a ray (dir need not be unit) to where it enters `box`, or null if it misses within maxT. */
export function rayVsBox(origin: Vec3, dir: Vec3, box: Box, maxT: number): number | null {
  let tMin = 0;
  let tMax = maxT;
  for (const a of ['x', 'y', 'z'] as const) {
    if (Math.abs(dir[a]) < 1e-12) {
      if (origin[a] < box.min[a] || origin[a] > box.max[a]) return null;
      continue;
    }
    let t1 = (box.min[a] - origin[a]) / dir[a];
    let t2 = (box.max[a] - origin[a]) / dir[a];
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }
  return tMin;
}

/** Fraction (0..1) along segment a→b where it first touches the sphere, or null. Starting inside counts as 0. */
export function segmentVsSphere(a: Vec3, b: Vec3, c: Vec3, r: number): number | null {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const fx = a.x - c.x, fy = a.y - c.y, fz = a.z - c.z;
  const A = dx * dx + dy * dy + dz * dz;
  const C = fx * fx + fy * fy + fz * fz - r * r;
  if (C <= 0) return 0;
  if (A === 0) return null;
  const B = 2 * (fx * dx + fy * dy + fz * dz);
  const disc = B * B - 4 * A * C;
  if (disc < 0) return null;
  const t = (-B - Math.sqrt(disc)) / (2 * A);
  return t >= 0 && t <= 1 ? t : null;
}

export function length(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

export function normalize(v: Vec3): Vec3 {
  const l = length(v) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}
