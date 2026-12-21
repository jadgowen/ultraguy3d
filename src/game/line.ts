// The RAY LINE (Mission 4's prize): a grapple. Aim near a glowing anchor and fire the line: it pulls you
// to the anchor, through the air, and lets go just short of it (with a little hop, and your double jump
// back). Aim at a small machine instead (a drone, a hopper, a collector) and it yanks the machine to you.
// Pure logic: the sim finds targets and moves you; this says what's in reach and how the pull goes.
import type { Box, Vec3 } from './collision';
import { rayVsBox } from './collision';

export const LINE = {
  /** How far it reaches, and how far off your aim a target can be (radians). */
  range: 24,
  cone: 0.24,
  /** Pulling you: speed (m/s), and it lets go this close to the anchor, or after this long. */
  speed: 20,
  arrive: 1.4,
  maxTime: 1.8,
  /** The hop as it lets go. */
  hop: 7,
  /**
   * A yanked machine lands this far in front of you (out past a mine's blast, and a hop's reach),
   * or short of a wall; it takes this much, and is dazed this long (no moving, firing or hurting).
   */
  yankTo: 4.5,
  yankMin: 1.6,
  yankDamage: 1,
  yankDaze: 0.25,
  /** Seconds before you can fire it again. */
  cooldown: 0.35,
  /**
   * Locking onto a hook (round 177: easier). A hook locks from this far off your aim (radians: much wider than a
   * machine's), and this much further off than the line reaches; once locked it stays locked till it's this far off
   * your aim. Fire with nothing locked and it waits this long for something to lock (then fires).
   */
  hookCone: 0.55,
  hookReach: 6,
  stickCone: 0.95,
  buffer: 0.35,
  /** A hook to swing from (a level's swingAnchors) locks only this far over your chest, at least (round 179). */
  swingAbove: 2,
};

export interface LinePull {
  /** Where it's pulling you (the anchor). */
  to: Vec3;
  t: number;
  /** A swing anchor (the rail yard's): you swing from it on a rope this long, instead of being pulled. */
  swing?: { len: number };
}

/** Swinging on the Ray Line (the rail yard's anchors): the longest rope (it reels in to this), how fast it
 *  reels, how much you can push the swing, the kick when you let go (jump), and the longest you can hang on. */
/**
 * Swinging (a level's swingAnchors): the rope reels in to `len` at `reel` m/s; pushed by the stick; let go with a
 * `kick` up and a `boost`; at most `maxTime` s on it. Flying in toward the hook the rope takes up its slack (never
 * shorter than `take`), so it catches you as you pass it: no slack to fall through (round 179).
 */
export const SWING = { len: 9, reel: 14, push: 9, kick: 6, boost: 1.12, maxTime: 6, take: 6 };

/** Is the line from `a` to `b` clear of solids? */
export function clearLine(a: Vec3, b: Vec3, solids: readonly Box[]): boolean {
  const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
  const len = Math.hypot(d.x, d.y, d.z);
  if (len < 1e-6) return true;
  const dir = { x: d.x / len, y: d.y / len, z: d.z / len };
  return !solids.some((s) => {
    const t = rayVsBox(a, dir, s, len);
    return t !== null && t < len - 0.3;
  });
}

/**
 * The best target along your aim: the one nearest your crosshair, in range, with a clear line. `points`
 * are where each candidate is; returns its index, or -1.
 */
export function lineTarget(eye: Vec3, look: Vec3, points: readonly Vec3[], solids: readonly Box[], range: number = LINE.range, cone: number = LINE.cone): number {
  let best = -1;
  let bestAngle = cone;
  points.forEach((p, i) => {
    const a = offAim(eye, look, p);
    if (a === null || a >= bestAngle || Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) > range) return;
    if (clearLine(eye, p, solids)) {
      bestAngle = a;
      best = i;
    }
  });
  return best;
}

/** How far off your aim a point is (radians); null if it's on top of you. */
export function offAim(eye: Vec3, look: Vec3, p: Vec3): number | null {
  const d = { x: p.x - eye.x, y: p.y - eye.y, z: p.z - eye.z };
  const l = Math.hypot(d.x, d.y, d.z);
  if (l < 0.5) return null;
  return Math.acos(Math.max(-1, Math.min(1, (d.x * look.x + d.y * look.y + d.z * look.z) / l)));
}

/**
 * The hook to lock onto (round 177): the one you had, if it's still near enough your aim (sticky); else the one
 * nearest your aim inside the wide hook cone (nearer ones a little preferred). Index into `hooks`, or -1.
 */
export function hookLock(eye: Vec3, look: Vec3, hooks: readonly Vec3[], solids: readonly Box[], range: number, had: Vec3 | null, allow: (p: Vec3) => boolean = () => true): number {
  const reach = range + LINE.hookReach;
  const ok = (p: Vec3, cone: number) => {
    if (!allow(p)) return false;
    const a = offAim(eye, look, p);
    return a !== null && a < cone && Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) <= reach && clearLine(eye, p, solids);
  };
  if (had) {
    const k = hooks.indexOf(had);
    if (k >= 0 && ok(had, LINE.stickCone)) return k;
  }
  let best = -1, score = Infinity;
  hooks.forEach((p, i) => {
    if (!ok(p, LINE.hookCone)) return;
    const s = offAim(eye, look, p)! + Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) * 0.006;
    if (s < score) {
      score = s;
      best = i;
    }
  });
  return best;
}
