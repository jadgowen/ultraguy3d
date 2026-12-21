// Grinding (the rail yard, docs/story.md): land on a rail from the air and you lock onto it and slide along it, fast,
// whichever way you were going; downhill speeds you up, uphill slows you (never below a crawl). Jump to come off it
// (you keep the speed); run off its end and you fly off it. Rails are polylines: the night line's (src/levels/nightline.ts),
// and the ones SPLINE lays behind it (src/game/spline.ts).
// Pure: the sim keeps it (src/game/sim.ts).
import type { Vec3 } from './collision';

export interface Rail {
  points: Vec3[];
  /** SPLINE's own (it lays them, and they go). */
  laid?: boolean;
  /** A loop with no end (its last point is its first): ride it round and round (SPLINE's circuit). */
  closed?: boolean;
  /** Pieces erased from it for now (from, to, along it): you fly off at one, and can't land on it. */
  gaps?: [number, number][];
}

/** Is this far along it erased (Rail.gaps)? */
export const inGap = (r: Rail, s: number): boolean => !!r.gaps?.some(([a, b]) => s >= a && s <= b);
/** How far off your height a closed rail's still the one by you (it can pass over itself). */
const STOREY = 6;

export const GRIND = {
  /**
   * How close (sideways) your feet have to come to a rail to catch it, and how far above it / below its top
   * (round 175: forgiving, so a rail at speed's easy to land on); and how fast you can still be rising and catch it.
   */
  reach: 1.3,
  above: 1.5,
  below: 0.8,
  rising: 5,
  /** Caught off to one side, you're drawn onto the rail over a moment (not snapped): how fast that eases. */
  ease: 22,
  /** How thick a rail's drawn (its radius): src/render/rails.ts, src/render/spline.ts. */
  radius: 0.2,
  /** You ride this high over the rail's line (its top). */
  ride: 0.12,
  /** Speeds: at least, at most, and what you get on (at least this) if you weren't going that fast. */
  min: 6,
  max: 24,
  catch: 11,
  /** How much a slope speeds you up or slows you (a share of gravity). */
  slope: 0.75,
  /** Coming off: a little hop up, and how long before the same rail will catch you again. */
  hop: 4,
  jump: 10,
  again: 0.35,
  /** The boost (the slide button, kneeling low): for this long it speeds you up this hard, up to this; then a wait. */
  boost: { time: 0.9, accel: 26, max: 32, wait: 0.45 },
};

export interface GrindState {
  rail: Rail;
  /** Distance along the rail from its first point. */
  s: number;
  dir: 1 | -1;
  speed: number;
  /** Seconds you've been on it (for the combo). */
  time: number;
  /** The boost's seconds left, and the wait before the next. */
  boost?: number;
  boostWait?: number;
  /** Where you were when you caught it, from where you're riding (eases away to nothing). */
  lag?: Vec3;
  /** The slowest it lets you go (a grind run's faster: src/game/level.ts grindRun), if not GRIND.min. */
  min?: number;
}

/**
 * The lane hop (a grind run, src/levels/nightline.ts): jump with the stick to one side and you hop
 * across onto the next rail that way, up or down to it: how long the hop takes (s, at most), how far across it'll
 * look (m), how far up or down, and the least it counts as another lane.
 */
export const HOP = { times: [0.36, 0.42, 0.48, 0.56, 0.64], across: 8.5, nearest: 1.4, up: 4.6, down: 7.5 };

export interface HopPlan {
  rail: Rail;
  /** Launch velocity: it lands you on `rail` (its top) at about `time`. */
  vel: Vec3;
  time: number;
  /** Where on it you'll come down. */
  at: Vec3;
}

/**
 * Hop off this rail sideways (`side`: 1 to your right, -1 to your left, as you go along it) onto the nearest rail
 * that way: where you'll be along it after each hop time, the rails off to that side there; the nearest (and the
 * closest in height), running about the same way. Null if there's none (a plain jump, then).
 */
export function planHop(rails: readonly Rail[], g: GrindState, pos: Vec3, side: 1 | -1, gravity: number): HopPlan | null {
  const { tan } = railAt(g.rail, g.s);
  const fl = Math.hypot(tan.x, tan.z) || 1;
  const f = { x: (tan.x / fl) * g.dir, z: (tan.z / fl) * g.dir };
  const right = { x: -f.z, z: f.x };
  const flat = g.speed * fl;
  let best: (HopPlan & { score: number }) | null = null;
  for (const r of rails) {
    if (r === g.rail || r.points.length < 2) continue;
    const len = railLength(r);
    for (const T of HOP.times) {
      const P = { x: pos.x + f.x * flat * T, y: pos.y, z: pos.z + f.z * flat * T };
      const n = nearestOnRail(r, P);
      if (!r.closed && (n.s < 0.3 || n.s > len - 1.5)) continue; // (not off its ends)
      if (inGap(r, n.s)) continue;
      const ox = n.pos.x - P.x, oz = n.pos.z - P.z;
      const across = (ox * right.x + oz * right.z) * side;
      const along = ox * f.x + oz * f.z;
      if (across < HOP.nearest || across > HOP.across || Math.abs(along) > 1.2) continue;
      const dy = n.pos.y + GRIND.ride - pos.y;
      if (dy > HOP.up || dy < -HOP.down) continue;
      const t2 = railAt(r, n.s).tan;
      if (Math.abs(t2.x * f.x + t2.z * f.z) / (Math.hypot(t2.x, t2.z) || 1) < 0.7) continue; // (about the same way)
      const score = across + Math.abs(dy) * 0.35 + Math.abs(T - (0.3 + across * 0.035)) * 4;
      if (best && score >= best.score) continue;
      const vel = { x: (n.pos.x - pos.x) / T, y: (dy + 0.5 * gravity * T * T) / T, z: (n.pos.z - pos.z) / T };
      best = { rail: r, vel, time: T, at: { ...n.pos }, score };
    }
  }
  if (!best) return null;
  const { score: _s, ...plan } = best;
  return plan;
}

/** Kneel low and push (the slide button): a boost along the rail. False if it's not ready. */
export function boostGrind(g: GrindState): boolean {
  if ((g.boostWait ?? 0) > 0) return false;
  g.boost = GRIND.boost.time;
  g.boostWait = GRIND.boost.time + GRIND.boost.wait;
  return true;
}

const seg = (r: Rail, i: number) => {
  const a = r.points[i], b = r.points[i + 1];
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  return { a, b, dx, dy, dz, len: Math.hypot(dx, dy, dz) || 1e-6 };
};

export function railLength(r: Rail): number {
  let l = 0;
  for (let i = 0; i + 1 < r.points.length; i++) l += seg(r, i).len;
  return l;
}

/** The point at distance `s` along it, and the way it runs there (unit). */
export function railAt(r: Rail, s: number): { pos: Vec3; tan: Vec3 } {
  let left = Math.max(0, s);
  if (r.closed) {
    const len = railLength(r);
    left = ((s % len) + len) % len;
  }
  for (let i = 0; i + 1 < r.points.length; i++) {
    const g = seg(r, i);
    if (left <= g.len || i + 2 === r.points.length) {
      const k = Math.min(1, left / g.len);
      return { pos: { x: g.a.x + g.dx * k, y: g.a.y + g.dy * k, z: g.a.z + g.dz * k }, tan: { x: g.dx / g.len, y: g.dy / g.len, z: g.dz / g.len } };
    }
    left -= g.len;
  }
  const p = r.points[0] ?? { x: 0, y: 0, z: 0 };
  return { pos: { ...p }, tan: { x: 0, y: 0, z: -1 } };
}

/** Which way it runs at `s`, as a yaw, smoothly: from a little behind there to a little ahead. (A rail's short straight
 *  pieces: `railAt`'s way along it snaps round a few degrees at each join, and a view turned by that judders.) */
export function railHeading(r: Rail, s: number): number {
  const w = 2.2, at = r.closed ? s : Math.max(w, Math.min(railLength(r) - w, s)); // (off its end: as it runs there)
  const a = railAt(r, at - w).pos, b = railAt(r, at + w).pos;
  return Math.atan2(a.x - b.x, a.z - b.z);
}

/** The nearest point on it to `p` (in the flat: sideways is what counts), its distance along, and how far off. */
export function nearestOnRail(r: Rail, p: Vec3): { s: number; pos: Vec3; flat: number } {
  let best = { s: 0, pos: r.points[0], flat: Infinity }, at = 0;
  for (let i = 0; i + 1 < r.points.length; i++) {
    const g = seg(r, i);
    const flat2 = g.dx * g.dx + g.dz * g.dz;
    let k = flat2 > 1e-9 ? ((p.x - g.a.x) * g.dx + (p.z - g.a.z) * g.dz) / flat2 : 0;
    k = Math.max(0, Math.min(1, k));
    const q = { x: g.a.x + g.dx * k, y: g.a.y + g.dy * k, z: g.a.z + g.dz * k };
    const flat = r.closed && Math.abs(p.y - q.y) > STOREY ? Infinity : Math.hypot(p.x - q.x, p.z - q.z);
    if (flat < best.flat) best = { s: at + g.len * k, pos: q, flat };
    at += g.len;
  }
  return best;
}

/** Falling (or about level) near a rail, feet just over it: on you get. `last`/`wait`: the rail you just left. */
export function tryCatch(rails: readonly Rail[], feet: Vec3, vel: Vec3, yaw: number, last: Rail | null, wait: number): GrindState | null {
  if (vel.y > GRIND.rising) return null;
  for (const r of rails) {
    if (r === last && wait > 0) continue;
    if (r.points.length < 2) continue;
    const n = nearestOnRail(r, feet);
    if (n.flat > GRIND.reach || inGap(r, n.s)) continue;
    if (feet.y > n.pos.y + GRIND.above || feet.y < n.pos.y - GRIND.below) continue;
    const { tan } = railAt(r, n.s);
    // Whichever way you were going along it (standing still: whichever way you face)
    let along = vel.x * tan.x + vel.z * tan.z;
    if (Math.abs(along) < 0.5) along = -Math.sin(yaw) * tan.x - Math.cos(yaw) * tan.z;
    const speed = Math.max(GRIND.catch, Math.min(GRIND.max, Math.hypot(vel.x, vel.z)));
    const lag = { x: feet.x - n.pos.x, y: feet.y - (n.pos.y + GRIND.ride), z: feet.z - n.pos.z };
    return { rail: r, s: n.s, dir: along >= 0 ? 1 : -1, speed, time: 0, lag };
  }
  return null;
}

/** On along it. 'end': you've run off its end (and `vel` is how you fly off). */
export function stepGrind(g: GrindState, dt: number, gravity: number): { pos: Vec3; vel: Vec3; end: boolean } {
  const before = railAt(g.rail, g.s);
  // Downhill (along the way you're going) speeds you up
  const down = -before.tan.y * g.dir;
  const boosting = (g.boost ?? 0) > 0;
  g.boost = Math.max(0, (g.boost ?? 0) - dt);
  g.boostWait = Math.max(0, (g.boostWait ?? 0) - dt);
  const top = boosting ? GRIND.boost.max : Math.max(GRIND.max, Math.min(g.speed, GRIND.boost.max)); // (a boost wears off slowly)
  const push = boosting ? GRIND.boost.accel : g.speed > GRIND.max ? -4 : 0;
  g.speed = Math.max(g.min ?? GRIND.min, Math.min(top, g.speed + (down * gravity * GRIND.slope + push) * dt));
  g.s += g.dir * g.speed * dt;
  g.time += dt;
  const len = railLength(g.rail);
  if (g.rail.closed) g.s = ((g.s % len) + len) % len;
  const end = g.s < 0 || g.s > len || inGap(g.rail, g.s);
  g.s = Math.max(0, Math.min(len, g.s));
  const { pos, tan } = railAt(g.rail, g.s);
  const vel = { x: tan.x * g.dir * g.speed, y: tan.y * g.dir * g.speed, z: tan.z * g.dir * g.speed };
  // Drawn onto it (caught off to one side): what's left of the gap, easing away
  const lag = g.lag ?? { x: 0, y: 0, z: 0 };
  const k = Math.exp(-GRIND.ease * dt);
  g.lag = { x: lag.x * k, y: lag.y * k, z: lag.z * k };
  if (Math.hypot(g.lag.x, g.lag.y, g.lag.z) < 0.01) g.lag = undefined;
  const off = g.lag ?? { x: 0, y: 0, z: 0 };
  return { pos: { x: pos.x + off.x, y: pos.y + GRIND.ride + off.y, z: pos.z + off.z }, vel, end };
}
