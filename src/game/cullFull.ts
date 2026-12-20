// CULL's final form: FULL VIEW (Mission 9, docs/boss-polish.md). Beaten the first time, CULL doesn't fall. It
// tears the backface open, pulls in the cores of every lieutenant it built, and unfolds into what it really
// is: the camera, colossal, over the middle of its arena.
//  - The rules turn over. It's always there now, and it's the one looking. Its view comes down on the floor as
//    a frame, a viewfinder, and the frame hunts you round the ring. In it, seen from the lens, its capture
//    fills; full, it's got you (a heavy hit), and it looks away a moment.
//  - Its frame's four edges are lines of light from the lens down to the frame's corners: rails. Catch one
//    (jump at it: its foot comes to you with the frame) and ride it up into the lens. That's the hit: each
//    ride a third of it. On its edge you're out of its view (the one place a camera can't see is its own
//    edge), and its frame holds still while you're on it.
//  - Hit, it's dazed: its edges go out a moment (you fall back to the middle), its frame stops.
//  - It fires down at you from the lens now and then; and it keeps calling up its hollows (src/game/enemies.ts).
//  - Shots glance off it: only a ride up its edge gets to the lens.
// Pure logic: cull.ts steps it (once it has risen), the sim rides its rails.
import type { Vec3 } from './collision';
import { FIELD_MIDDLE, VOID } from './cullArena';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import { type Rail, railLength } from './grind';

export const FULL = {
  /** The transformation (a cinematic): it glitches; rises to the lens's height; the lieutenants' cores fly in
   *  (its health fills back up as they do); it unfolds; the lens opens; then it's on. */
  rise: { time: 10.5, up: 1.4, cores: 2.8, coresIn: 6.4, unfold: 6.8, open: 8.8 },
  /** The lens: how high over the arena's floor, how big (shots glance off it). */
  lensY: 15,
  lensRadius: 2.4,
  /** Its frame on the floor: half its width; how fast it hunts you (m/s; then from half health). */
  frame: 2.9,
  hunt: [3.4, 4.6],
  /** The frame turns slowly as it goes (radians a second). */
  spin: 0.35,
  /** In its frame and seen: this long to be captured; out, it drains this many times as fast. */
  capture: 1.15,
  drain: 1.6,
  captureDamage: 8,
  /** Captured: it looks away this long (its frame flies off to the far side of the ring). */
  after: 1.8,
  /** Its edges: their feet this far over the floor, reaching out past the frame's corners this far. */
  foot: 0.9,
  reach: 0.8,
  /** Ride into the lens: this much (a third of it, and a hair), and it's dazed this long (its edges out). */
  ride: 13.4,
  dazed: 2.8,
  /** It fires down from the lens: every so often (then from half health), a few shots, this fast. */
  volleyEvery: [3.4, 2.5],
  volleyCount: [3, 5],
  volleyGap: 0.2,
  shotSpeed: 12,
  shotDamage: 4,
  /** Its hollows: one called up every so often, no more than this many about. */
  summonEvery: [8, 6],
  hollows: 3,
};

export interface FullState {
  /** The lens. */
  lens: Vec3;
  /** Where its frame is on the floor (its middle), the floor's height there, the frame's turn. */
  aim: Vec3;
  yaw: number;
  /** 0..1: its capture of you. */
  capture: number;
  /** Seconds it's looking away (after a capture). */
  away: number;
  /** Seconds it's dazed (hit: its edges out). */
  dazed: number;
  volleyIn: number;
  fired: number;
  summonIn: number;
  /** Its four edges, lens to frame (rails: they move with it, the same objects). */
  edges: Rail[];
  /** Seconds since it opened its eye (for drawing). */
  time: number;
}

export interface FullOut {
  shots: EnemyShot[];
  /** It captured you this step. */
  captured: boolean;
  /** You came into its frame (it starts to fill). */
  framed: boolean;
  /** Hollows to call up, here. */
  summon: Vec3[];
}

/** What it needs to know each step. */
export interface FullContext {
  feet: Vec3;
  chest: Vec3;
  rng: () => number;
  /** On one of its edges. */
  riding: boolean;
  /** Standing (so where your feet are is the floor). */
  grounded: boolean;
  /** Can the lens see this point? */
  clear: (from: Vec3, to: Vec3) => boolean;
  /** How many of its hollows are about. */
  hollows: number;
  /** At half health or under. */
  half: boolean;
}

const pickP = <T,>(half: boolean, pair: readonly T[]) => pair[half ? 1 : 0];

/** The lens, over the middle of the arena. */
export const lensAt = (floorY: number): Vec3 => ({ x: FIELD_MIDDLE.x, y: floorY + FULL.lensY, z: FIELD_MIDDLE.z });

export function createFull(floorY: number, feet: Vec3): FullState {
  const f: FullState = {
    lens: lensAt(floorY),
    aim: { x: FIELD_MIDDLE.x, y: VOID.top + VOID.ringLift, z: FIELD_MIDDLE.z - VOID.ringRadius },
    yaw: 0,
    capture: 0,
    away: 1.2,
    dazed: 0,
    volleyIn: 2.5,
    fired: 0,
    summonIn: 3,
    edges: [0, 1, 2, 3].map(() => ({ points: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }] })),
    time: 0,
  };
  // It starts looking across the ring from you
  let dx = feet.x - FIELD_MIDDLE.x, dz = feet.z - FIELD_MIDDLE.z, d = Math.hypot(dx, dz);
  if (d < 0.5) [dx, dz, d] = [0, 1, 1]; // (you're right in the middle: it looks off the far side)
  f.aim = { x: FIELD_MIDDLE.x - (dx / d) * VOID.ringRadius, y: VOID.top + VOID.ringLift, z: FIELD_MIDDLE.z - (dz / d) * VOID.ringRadius };
  layEdges(f);
  return f;
}

/** The frame's corners on the floor. */
export function frameCorners(f: FullState): Vec3[] {
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw), h = FULL.frame;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: f.aim.x + (a * c + b * s) * h, y: f.aim.y, z: f.aim.z + (-a * s + b * c) * h }));
}

/** In its frame (on the floor, near its height)? */
export function inFrame(f: FullState, p: Vec3): boolean {
  const dx = p.x - f.aim.x, dz = p.z - f.aim.z;
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  return Math.abs(lx) < FULL.frame && Math.abs(lz) < FULL.frame && Math.abs(p.y - f.aim.y) < 3;
}

/** Its edges, laid from the lens down past the frame's corners (moving the same rails, so a rider moves too). */
export function layEdges(f: FullState): void {
  const corners = frameCorners(f);
  corners.forEach((k, i) => {
    const out = { x: k.x - f.aim.x, z: k.z - f.aim.z };
    const l = Math.hypot(out.x, out.z) || 1;
    const foot = { x: k.x + (out.x / l) * FULL.reach, y: f.aim.y + FULL.foot, z: k.z + (out.z / l) * FULL.reach };
    // Up to just short of the lens (you hit it off the top)
    const d = { x: f.lens.x - foot.x, y: f.lens.y - foot.y, z: f.lens.z - foot.z };
    const len = Math.hypot(d.x, d.y, d.z) || 1;
    const stop = Math.max(0, len - FULL.lensRadius * 0.6) / len;
    const top = { x: foot.x + d.x * stop, y: foot.y + d.y * stop, z: foot.z + d.z * stop };
    const r = f.edges[i];
    r.points[0] = foot;
    r.points[1] = top;
  });
}

/** Is this rail one of its edges? */
export const isEdge = (f: FullState | null | undefined, r: Rail | null | undefined): boolean => !!f && !!r && f.edges.includes(r);
/** Ridden to the top of an edge: into the lens. */
export const atLens = (r: Rail, s: number, dir: 1 | -1): boolean => dir > 0 && s >= railLength(r) - 0.5;
/** Its edges are lit (rideable): not while it's dazed. */
export const edgesLit = (f: FullState): boolean => f.dazed <= 0;

function lensShot(f: FullState, chest: Vec3, rng: () => number): EnemyShot {
  const from = { x: f.lens.x, y: f.lens.y - FULL.lensRadius, z: f.lens.z };
  const aim = { x: chest.x + (rng() - 0.5) * 1.2, y: chest.y, z: chest.z + (rng() - 0.5) * 1.2 };
  const dx = aim.x - from.x, dy = aim.y - from.y, dz = aim.z - from.z, l = Math.hypot(dx, dy, dz) || 1;
  const s = FULL.shotSpeed;
  return { pos: from, vel: { x: (dx / l) * s, y: (dy / l) * s, z: (dz / l) * s }, life: ENEMY_SHOT.life * 1.5, look: 'void', damage: FULL.shotDamage };
}

/** Where a hollow comes from: out round the ring, away to one side of you, at your height. */
function hollowSpot(feet: Vec3, rng: () => number): Vec3 {
  const a = rng() * Math.PI * 2;
  return { x: FIELD_MIDDLE.x + Math.sin(a) * (VOID.ringRadius + 6), y: feet.y + 1.2, z: FIELD_MIDDLE.z + Math.cos(a) * (VOID.ringRadius + 6) };
}

export function stepFull(f: FullState, dt: number, ctx: FullContext): FullOut {
  const out: FullOut = { shots: [], captured: false, framed: false, summon: [] };
  f.time += dt;
  f.dazed = Math.max(0, f.dazed - dt);
  f.away = Math.max(0, f.away - dt);
  // Its frame: hunting you (not while you're on its edge, it's dazed, or it's looking away)
  if (!ctx.riding && f.dazed <= 0 && f.away <= 0) {
    const want = { x: ctx.feet.x, z: ctx.feet.z };
    const dx = want.x - f.aim.x, dz = want.z - f.aim.z, d = Math.hypot(dx, dz);
    const step = pickP(ctx.half, FULL.hunt) * dt;
    if (d > 1e-3) {
      const k = Math.min(d, step) / d;
      f.aim.x += dx * k;
      f.aim.z += dz * k;
    }
    f.yaw += FULL.spin * dt;
  }
  // (its height: where you stand, once you're down on something)
  if (ctx.grounded && !ctx.riding) f.aim.y += (ctx.feet.y - f.aim.y) * Math.min(1, dt * 3);
  layEdges(f);
  // Its capture: in the frame, seen from the lens, not on its edge
  const framed = !ctx.riding && f.dazed <= 0 && f.away <= 0 && inFrame(f, ctx.feet) && ctx.clear(f.lens, ctx.chest);
  if (framed) {
    if (f.capture === 0) out.framed = true;
    f.capture = Math.min(1, f.capture + dt / FULL.capture);
    if (f.capture >= 1) {
      out.captured = true;
      f.capture = 0;
      f.away = FULL.after;
      // ...and it looks off across the ring
      const dx = ctx.feet.x - FIELD_MIDDLE.x, dz = ctx.feet.z - FIELD_MIDDLE.z, d = Math.hypot(dx, dz) || 1;
      f.aim.x = FIELD_MIDDLE.x - (dx / d) * VOID.ringRadius;
      f.aim.z = FIELD_MIDDLE.z - (dz / d) * VOID.ringRadius;
    }
  } else f.capture = Math.max(0, f.capture - (dt * FULL.drain) / FULL.capture);
  // Shots down from the lens
  if (f.dazed <= 0) {
    f.volleyIn -= dt;
    if (f.volleyIn <= 0) {
      const n = pickP(ctx.half, FULL.volleyCount);
      if (f.volleyIn <= -f.fired * FULL.volleyGap && f.fired < n) {
        out.shots.push(lensShot(f, ctx.chest, ctx.rng));
        f.fired++;
      }
      if (f.fired >= n) {
        f.fired = 0;
        f.volleyIn = pickP(ctx.half, FULL.volleyEvery);
      }
    }
  }
  // Its hollows
  f.summonIn -= dt;
  if (f.summonIn <= 0) {
    f.summonIn = pickP(ctx.half, FULL.summonEvery);
    if (ctx.hollows < FULL.hollows) out.summon.push(hollowSpot(ctx.feet, ctx.rng));
  }
  return out;
}

/** Ridden into: dazed, its edges out, its capture gone. */
export function lensStruck(f: FullState): void {
  f.dazed = FULL.dazed;
  f.capture = 0;
  f.volleyIn = Math.max(f.volleyIn, FULL.dazed + 0.8);
  f.fired = 0;
}
