// VANTAGE's world (the impossible stage, docs/story.md): things that are only true from one place.
//  - Vantage bridges (forced perspective): a bridge's pieces hang scattered through the air, near and far, big and
//    small, each one where a piece of the bridge would be if you were looking from the marked spot (the eye on the
//    floor). Stand on the eye and look along the way: from there they line up into one bridge, and that's what they
//    are. They slide back along your line of sight to where the bridge is, keeping exactly the shape you see, and
//    it's solid. From anywhere else they're just bits.
//  - Loop halls: a stretch of hall that goes on for ever (walk out of its end and you're back at its start: the
//    same hall, seamless). It only lets you through if you don't look where you're going: walk it backwards.
//  - Watched stones: stepping stones over the void that are only there while you're looking at them. Look away
//    (or look up to see where you're going) and the one under you is gone. Keep your eyes on your feet.
//  - Shy stones: the other way round. They're only there while you're NOT looking at them: look down at them and
//    they're gone. Cross looking up at the sky, or back the way you came.
// Pure: the sim keeps them (src/game/sim.ts), src/render/vantage.ts draws them.
import type { Box, Vec3 } from './collision';

export interface VantageSpec {
  /** Stand on this (your feet in it) to see it from the right place. */
  pad: Box;
  /** The eye: where its pieces are lined up from (the pad's middle, at eye height). */
  eye: Vec3;
  /** The bridge's boxes, as they really are once lined up (its group: hidden till then). */
  bridge: Box[];
  group: string;
  /** How far along your line of sight each piece hangs, as a share of the real distance (1: where it really is). */
  depth: number[];
  /** A painted door: a group that's gone once it lines up (the wall inside its frame). */
  opens?: string;
  /** On the run: it only wants a glance, comes together at once, and is in bits again if you go back. */
  quick?: { tolerance: number; settle: number };
}

export const VANTAGE_VIEW = {
  /** How close to straight at the bridge's middle you have to look (radians). */
  tolerance: 0.12,
  /** Seconds for the pieces to slide into place. */
  settle: 1.1,
};

/** A box seen from `eye`, slid along the line of sight to `k` times as far (bigger as it goes further): from the
 *  eye it looks exactly the same. */
export function perspectiveBox(b: Box, eye: Vec3, k: number): Box {
  const f = (p: Vec3): Vec3 => ({ x: eye.x + (p.x - eye.x) * k, y: eye.y + (p.y - eye.y) * k, z: eye.z + (p.z - eye.z) * k });
  const a = f(b.min), c = f(b.max);
  return {
    min: { x: Math.min(a.x, c.x), y: Math.min(a.y, c.y), z: Math.min(a.z, c.z) },
    max: { x: Math.max(a.x, c.x), y: Math.max(a.y, c.y), z: Math.max(a.z, c.z) },
  };
}

/** Where a piece is drawn, `t` (0..1) of the way from scattered to in place. */
export function pieceAt(spec: VantageSpec, i: number, t: number): Box {
  const k0 = spec.depth[i % spec.depth.length];
  const e = t * t * (3 - 2 * t);
  return perspectiveBox(spec.bridge[i], spec.eye, k0 + (1 - k0) * e);
}

/** The middle of the bridge (what to look at). */
export function bridgeMiddle(spec: VantageSpec): Vec3 {
  let x = 0, y = 0, z = 0;
  for (const b of spec.bridge) {
    x += (b.min.x + b.max.x) / 2;
    y += (b.min.y + b.max.y) / 2;
    z += (b.min.z + b.max.z) / 2;
  }
  const n = spec.bridge.length || 1;
  return { x: x / n, y: y / n, z: z / n };
}

export const onPad = (spec: VantageSpec, feet: Vec3): boolean =>
  feet.x > spec.pad.min.x && feet.x < spec.pad.max.x && feet.z > spec.pad.min.z && feet.z < spec.pad.max.z && feet.y > spec.pad.min.y - 0.1 && feet.y < spec.pad.max.y + 0.6;

/** Standing on its eye and looking along it: it lines up. */
export function lookingAlong(spec: VantageSpec, feet: Vec3, look: Vec3): boolean {
  if (!onPad(spec, feet)) return false;
  const m = bridgeMiddle(spec);
  const dx = m.x - spec.eye.x, dy = m.y - spec.eye.y, dz = m.z - spec.eye.z;
  const d = Math.hypot(dx, dy, dz) || 1;
  const cos = (dx * look.x + dy * look.y + dz * look.z) / d;
  return cos > Math.cos(spec.quick?.tolerance ?? VANTAGE_VIEW.tolerance);
}

/** A loop hall. Crossing `at` (on its axis) going `dir`, you're carried back by `back` (to its start): unless
 *  you're facing the other way (walking backwards), and then you're through. */
export interface LoopSpec {
  /** The hall (the loop only works inside it). */
  box: Box;
  axis: 'x' | 'z';
  /** The line across the hall where it loops, and the way you're going when it does. */
  at: number;
  dir: 1 | -1;
  /** How far back it carries you (along the axis, against `dir`): one length of the repeating hall. */
  back: number;
  /** A group that's in the way out till you're through (a stretch of wall over a door). */
  door?: string;
}

/** Crossed the loop line this step (from `prev` to `pos`)? 'looped': carried back; 'through': walked out backwards. */
export function crossLoop(l: LoopSpec, prev: Vec3, pos: Vec3, yaw: number): 'looped' | 'through' | null {
  const inside = (p: Vec3) => p.x > l.box.min.x && p.x < l.box.max.x && p.z > l.box.min.z && p.z < l.box.max.z && p.y > l.box.min.y - 0.5 && p.y < l.box.max.y;
  if (!inside(prev) && !inside(pos)) return null;
  const a = prev[l.axis] - l.at, b = pos[l.axis] - l.at;
  // Going `dir` and over the line
  if (!(l.dir > 0 ? a < 0 && b >= 0 : a > 0 && b <= 0)) return null;
  // Facing: yaw 0 looks down -z; along x, -sin(yaw); along z, -cos(yaw)
  const facing = l.axis === 'x' ? -Math.sin(yaw) : -Math.cos(yaw);
  return facing * l.dir < -0.3 ? 'through' : 'looped';
}

/** A row of watched (or shy) stones: each one its own group (`${group}${i}`), solid or not by your gaze. */
export interface GazeSpec {
  stones: Box[];
  group: string;
  /** Shy: there only while you're not looking at it. */
  shy: boolean;
  /** Only there at all in this act of VANTAGE's fight (its court's floor, in bits). */
  act?: number;
}

export const GAZE = {
  /** How far off your look a stone can be and still be looked at (radians), and how far away. */
  cone: 0.55,
  range: 34,
  /** Seconds a stone takes to go once its gaze is wrong (a moment's grace); it comes back at once. */
  linger: 0.22,
};

/** Looking at the stone: any corner of its top, or its middle, near enough to where you're looking. */
export function lookedAt(b: Box, eye: Vec3, look: Vec3): boolean {
  const y = b.max.y;
  const pts = [
    { x: (b.min.x + b.max.x) / 2, y, z: (b.min.z + b.max.z) / 2 },
    { x: b.min.x, y, z: b.min.z }, { x: b.max.x, y, z: b.min.z }, { x: b.min.x, y, z: b.max.z }, { x: b.max.x, y, z: b.max.z },
  ];
  // (a big one, a tile: wherever on it you're looking, not just its corners)
  if (b.max.x - b.min.x > 4 && look.y < -0.05 && eye.y > y) {
    const k = (eye.y - y) / -look.y;
    pts.push({ x: Math.max(b.min.x, Math.min(b.max.x, eye.x + look.x * k)), y, z: Math.max(b.min.z, Math.min(b.max.z, eye.z + look.z * k)) });
  }
  const cos = Math.cos(GAZE.cone);
  return pts.some((p) => {
    const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z, d = Math.hypot(dx, dy, dz);
    return d > 0.01 && d < GAZE.range && (dx * look.x + dy * look.y + dz * look.z) / d > cos;
  });
}

/** Should it be there: watched stones while looked at, shy ones while not. */
export const gazeWants = (spec: GazeSpec, b: Box, eye: Vec3, look: Vec3): boolean => lookedAt(b, eye, look) !== spec.shy;
