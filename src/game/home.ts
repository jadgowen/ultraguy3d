// HOME, AS YOU WIN (docs/story.md, "Home base"): what's different aboard the Hauler and on its beach after each boss.
//   - The TROPHY WALL: a piece of each one, that you hang there yourself.
//   - The NEIGHBOURS: whoever you got out of each place comes to the beach, and stays: a thing's there as long as
//     somebody's looking at it, so they've come to help look.
//   - The time of day goes on with the story: bright, then gold, then night, and the morning after CULL.
//   - HIDE AND SEEK with Pip (ring the bell): it's found by looking at it. Five times, against the clock.
//   - A BEACH BALL: kick it, shoot it, cut it; keep it off the ground.
// Pure logic; the words are src/story/home.ts, the drawing src/render/{trophies,neighbours,camp}.ts.
import type { Box, Vec3 } from './collision';

// --- Trophies ---

/** The wall's spaces in story order: which mission brings it, whose it is, and what the wall says it is. */
export const TROPHIES = [
  { by: 'mission1', of: 'VERTEX', what: "VERTEX's spring" },
  { by: 'mission2', of: 'EDGE', what: "a chip off EDGE's blade" },
  { by: 'mission3', of: 'FACE', what: "one of FACE's hex panels" },
  { by: 'depthworks', of: 'DEPTH', what: "DEPTH's focus ring, still hunting for something to focus on" },
  { by: 'mission4', of: 'RAY', what: "RAY's cracked lens" },
  { by: 'railyard', of: 'SPLINE', what: 'a curl of SPLINE that will not lie straight' },
  { by: 'mission5', of: 'FOG', what: "a jar of FOG's mist that won't settle" },
  { by: 'mission6', of: 'NORMAL', what: "NORMAL's arrow, bolted on sideways" },
  { by: 'walker', of: 'SCALE', what: "SCALE's red handle, still a bit too big for its hook" },
  { by: 'mission7', of: 'CLIP', what: 'a flicker of CLIP, in a jar' },
  { by: 'vantage', of: 'VANTAGE', what: "a corner of VANTAGE that doesn't meet, from any side" },
  { by: 'mission8', of: 'MESH', what: 'a length of thread off MESH' },
  { by: 'sortie', of: 'SKYBOX', what: 'a square of SKYBOX, with some weather still in it' },
  { by: 'mission9', of: 'CULL', what: 'a photo Pip took of CULL' },
] as const;
export type Trophy = (typeof TROPHIES)[number];

const hung = (by: string) => `hung-${by}`;
/** What's up on the wall, and what you've brought home and not hung yet. */
export const trophiesUp = (s: { done: readonly string[]; met: readonly string[] }): Trophy[] => TROPHIES.filter((t) => s.done.includes(t.by) && s.met.includes(hung(t.by)));
export const trophiesToHang = (s: { done: readonly string[]; met: readonly string[] }): Trophy[] => TROPHIES.filter((t) => s.done.includes(t.by) && !s.met.includes(hung(t.by)));
/** The next one goes up. */
export function hangTrophy(s: { done: readonly string[]; met: string[] }): Trophy | null {
  const t = trophiesToHang(s)[0] ?? null;
  if (t) s.met.push(hung(t.by));
  return t;
}

// --- Who's there, and when ---

export type HomeLight = 'day' | 'gold' | 'night' | 'dawn';
/** What time it is on the beach: gold once Pip's been got back, night once you've been to the edge, morning after CULL. */
export function homeLight(done: readonly string[]): HomeLight {
  return done.includes('mission9') ? 'dawn' : done.includes('mission7') ? 'night' : done.includes('mission5') ? 'gold' : 'day';
}

export const NEIGHBOUR_IDS = ['dot', 'coral', 'wick', 'miles', 'reed', 'plum', 'mayor', 'percy'] as const;
export type NeighbourId = (typeof NEIGHBOUR_IDS)[number];
/** Which mission each came home with (null: she was there already), and where on the beach they've settled. */
export const NEIGHBOURS: Record<NeighbourId, { after: string | null; at: { x: number; z: number; yaw: number } }> = {
  dot: { after: null, at: { x: 22.2, z: 26.6, yaw: Math.PI + 0.5 } }, // her stall, by the ramp
  coral: { after: 'mission3', at: { x: 36.5, z: 44.2, yaw: 0.3 } }, // at the water's edge
  wick: { after: 'mission4', at: { x: 17.5, z: 35, yaw: -0.9 } }, // by the dunes, with a telescope
  miles: { after: 'railyard', at: { x: 43.4, z: 15.4, yaw: 0.9 } }, // seeing to the truck
  reed: { after: 'mission5', at: { x: 30.2, z: 36.6, yaw: 0.2 } }, // minding the fire
  plum: { after: 'mission6', at: { x: 52.4, z: 34.6, yaw: 1.2 } }, // roped to the climbing wall, to be sure
  mayor: { after: 'walker', at: { x: 34.8, z: 34.2, yaw: 0.6 } }, // on a crate, to be seen
  percy: { after: 'vantage', at: { x: 27, z: 42.6, yaw: 0.8 } }, // painting it
};
export const neighboursHome = (done: readonly string[]): NeighbourId[] => NEIGHBOUR_IDS.filter((id) => NEIGHBOURS[id].after === null || done.includes(NEIGHBOURS[id].after!));

/** The fire, once somebody's there to mind it. */
export const CAMPFIRE = { x: 32, z: 33.2 };

// --- Hide and seek ---

export const SEEK = {
  /** Your eyes are shut for this long (s), and it's to be found this many times. */
  count: 3, finds: 5, limit: 150,
  /** Found: within this far (m), this near the middle of what you're looking at (cos), nothing in the way, for this long (s). */
  range: 15, cos: 0.972, hold: 0.25,
  /** It can't help itself: a chirp this often (s). */
  chirp: 3.2,
  /** Never two places running nearer than this (m). */
  apart: 13,
  firstClear: 10,
  medals: [
    { id: 'gold', name: 'GOLD', time: 40, bolts: 20, colour: '#ffd23f' },
    { id: 'silver', name: 'SILVER', time: 60, bolts: 12, colour: '#d8e0ea' },
    { id: 'bronze', name: 'BRONZE', time: 90, bolts: 8, colour: '#e0915a' },
  ] as const,
};
export type SeekMedal = (typeof SEEK.medals)[number];
export const seekMedal = (time: number | null): SeekMedal | null => (time === null ? null : SEEK.medals.find((m) => time <= m.time) ?? null);
/** The one to beat next (null: gold's had). */
export function nextSeek(best: number | null): SeekMedal | null {
  const i = SEEK.medals.findIndex((m) => best !== null && best <= m.time);
  return i < 0 ? SEEK.medals[SEEK.medals.length - 1] : i > 0 ? SEEK.medals[i - 1] : null;
}

export interface SeekState {
  spots: readonly Vec3[];
  /** Where it's hiding (its place in `spots`). */
  at: number;
  /** The clock (s): below 0 while your eyes are shut. */
  t: number;
  found: number;
  running: boolean;
  seen: number;
  chirp: number;
}
export const createSeek = (spots: readonly Vec3[]): SeekState => ({ spots, at: 0, t: 0, found: 0, running: false, seen: 0, chirp: 0 });

function hide(s: SeekState, from: Vec3, rng: () => number): void {
  const far = s.spots.map((_, i) => i).filter((i) => i !== s.at && Math.hypot(s.spots[i].x - from.x, s.spots[i].z - from.z) >= SEEK.apart);
  s.at = far[Math.min(far.length - 1, Math.floor(rng() * far.length))] ?? (s.at + 1) % s.spots.length;
  s.seen = 0;
  s.chirp = SEEK.chirp * 0.6;
}
export function startSeek(s: SeekState, from: Vec3, rng: () => number): void {
  Object.assign(s, { t: -SEEK.count, found: 0, running: true });
  hide(s, from, rng);
}
export type SeekCue = 'go' | 'chirp' | 'found' | 'done' | 'out';
/** `clear`: whether anything's in the way between the eye and a place. */
export function stepSeek(s: SeekState, dt: number, eye: Vec3, look: Vec3, clear: (to: Vec3) => boolean, rng: () => number): SeekCue | null {
  if (!s.running) return null;
  const was = s.t;
  s.t += dt;
  if (s.t < 0) return null;
  if (was < 0) return 'go';
  if (s.t >= SEEK.limit) {
    s.running = false;
    return 'out';
  }
  const p = s.spots[s.at], d = { x: p.x - eye.x, y: p.y - eye.y, z: p.z - eye.z }, l = Math.hypot(d.x, d.y, d.z) || 1;
  // (Right on top of it counts, whichever way you're facing)
  const looked = l < 1.6 || (l < SEEK.range && (d.x * look.x + d.y * look.y + d.z * look.z) / l > SEEK.cos && clear(p));
  s.seen = looked ? s.seen + dt : Math.max(0, s.seen - dt * 2);
  if (s.seen >= SEEK.hold) {
    s.found++;
    if (s.found >= SEEK.finds) {
      s.running = false;
      return 'done';
    }
    hide(s, p, rng);
    return 'found';
  }
  s.chirp -= dt;
  if (s.chirp <= 0) {
    s.chirp = SEEK.chirp;
    return 'chirp';
  }
  return null;
}

// --- The beach ball ---

export const BALL = {
  radius: 0.5, gravity: 11, bounce: 0.72, roll: 0.9, air: 0.12, most: 19,
  /** Up off a foot (m/s), and how much of his own speed goes with it; a moment between touches (s). */
  kick: 6.4, carry: 1.05, rest: 0.22,
  /** What a shot does to it, and a cut (m/s). */
  shot: 7.5, blade: 10,
  /** This many touches off the ground, and Rivet's impressed (bolts, once each). */
  marks: [{ n: 10, bolts: 10 }, { n: 25, bolts: 25 }] as const,
};
export interface BallState {
  home: Vec3;
  pos: Vec3;
  vel: Vec3;
  /** Turned this far, about this (for the drawing). */
  spin: number;
  /** Touches since it was last on the ground. */
  up: number;
  rest: number;
  still: number;
}
export const createBall = (home: Vec3): BallState => ({ home, pos: { ...home }, vel: { x: 0, y: 0, z: 0 }, spin: 0, up: 0, rest: 0, still: 0 });
export type BallCue = { what: 'touch' | 'bounce' | 'splash' | 'back'; n: number; at: Vec3 };

/** Something's hit it: it goes that way, and up. */
export function hitBall(b: BallState, dir: Vec3, speed: number): BallCue {
  const l = Math.hypot(dir.x, dir.y, dir.z) || 1;
  b.vel = { x: b.vel.x * 0.3 + (dir.x / l) * speed, y: Math.max(b.vel.y, 0) * 0.3 + (Math.max(0, dir.y) / l) * speed + speed * 0.55, z: b.vel.z * 0.3 + (dir.z / l) * speed };
  b.up++;
  b.rest = BALL.rest;
  b.still = 0;
  return { what: 'touch', n: b.up, at: { ...b.pos } };
}
export interface BallWorld {
  solids: readonly Box[];
  /** Water's top, if it's over any (null). */
  water: (x: number, z: number) => number | null;
  /** Him: his feet, how tall, how he's moving, which way he faces. */
  player: { pos: Vec3; h: number; vel: Vec3; yaw: number };
  /** It's not to leave here. */
  bounds: { x0: number; z0: number; x1: number; z1: number };
}
export function stepBall(b: BallState, dt: number, w: BallWorld): BallCue[] {
  const out: BallCue[] = [], R = BALL.radius;
  b.rest = Math.max(0, b.rest - dt);
  b.vel.y -= BALL.gravity * dt;
  const drag = Math.max(0, 1 - BALL.air * dt);
  b.vel.x *= drag;
  b.vel.z *= drag;
  const fast = Math.hypot(b.vel.x, b.vel.y, b.vel.z);
  if (fast > BALL.most) for (const k of ['x', 'y', 'z'] as const) b.vel[k] *= BALL.most / fast;
  // His body: a kick, the way he's going (or facing)
  const p = w.player, dx = b.pos.x - p.pos.x, dz = b.pos.z - p.pos.z, dy = b.pos.y - Math.max(p.pos.y + 0.2, Math.min(p.pos.y + p.h, b.pos.y));
  if (b.rest <= 0 && Math.hypot(dx, dy, dz) < R + 0.45) {
    const flat = Math.hypot(p.vel.x, p.vel.z), away = Math.hypot(dx, dz);
    const way = flat > 1 ? { x: p.vel.x / flat, z: p.vel.z / flat } : away > 0.1 ? { x: dx / away, z: dz / away } : { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw) };
    // (Standing still under it, it goes nearly straight up: that's how you keep it up)
    const on = flat > 1 ? flat * BALL.carry : 0.7;
    b.vel = { x: way.x * on, y: BALL.kick + Math.max(0, p.vel.y) * 0.4, z: way.z * on };
    b.up++;
    b.rest = BALL.rest;
    b.still = 0;
    out.push({ what: 'touch', n: b.up, at: { ...b.pos } });
  }
  const steps = Math.max(1, Math.ceil((Math.hypot(b.vel.x, b.vel.y, b.vel.z) * dt) / (R * 0.5)));
  for (let i = 0; i < steps; i++) {
    for (const k of ['x', 'y', 'z'] as const) b.pos[k] += (b.vel[k] * dt) / steps;
    for (const s of w.solids) {
      const n = { x: b.pos.x - Math.max(s.min.x, Math.min(s.max.x, b.pos.x)), y: b.pos.y - Math.max(s.min.y, Math.min(s.max.y, b.pos.y)), z: b.pos.z - Math.max(s.min.z, Math.min(s.max.z, b.pos.z)) };
      let l = Math.hypot(n.x, n.y, n.z);
      if (l >= R) continue;
      if (l < 1e-6) {
        // (Right inside something: out of the top of it)
        n.y = l = 1;
        b.pos.y = s.max.y;
      }
      const u = { x: n.x / l, y: n.y / l, z: n.z / l }, into = b.vel.x * u.x + b.vel.y * u.y + b.vel.z * u.z;
      b.pos.x += u.x * Math.max(0, R - (l === 1 ? 0 : l));
      b.pos.y += u.y * Math.max(0, R - (l === 1 ? 0 : l));
      b.pos.z += u.z * Math.max(0, R - (l === 1 ? 0 : l));
      if (into >= 0) continue;
      const hard = -into > 1.2, k = hard ? 1 + BALL.bounce : 1;
      b.vel.x -= u.x * into * k;
      b.vel.y -= u.y * into * k;
      b.vel.z -= u.z * into * k;
      if (u.y > 0.6) {
        if (b.up && b.rest <= 0) out.push({ what: 'bounce', n: b.up, at: { ...b.pos } });
        if (b.rest <= 0) b.up = 0;
        if (!hard) for (const a of ['x', 'z'] as const) b.vel[a] *= Math.max(0, 1 - (BALL.roll * dt) / steps);
      }
    }
  }
  // It floats
  const wet = w.water(b.pos.x, b.pos.z);
  if (wet !== null && b.pos.y - R * 0.5 < wet) {
    if (b.up) out.push({ what: 'splash', n: b.up, at: { ...b.pos } });
    b.up = 0;
    b.vel.y += (wet + R * 0.5 - b.pos.y) * 40 * dt;
    for (const k of ['x', 'y', 'z'] as const) b.vel[k] *= Math.max(0, 1 - 1.8 * dt);
    b.vel.z -= 1.4 * dt; // (and the waves bring it in)
  }
  b.spin += (Math.hypot(b.vel.x, b.vel.z) * dt) / R;
  // Off the edge of everything: back where it was
  const g = w.bounds;
  if (b.pos.x < g.x0 || b.pos.x > g.x1 || b.pos.z < g.z0 || b.pos.z > g.z1 || b.pos.y < -8 || b.pos.y > 60) {
    b.pos = { ...b.home, y: b.home.y + 3 };
    b.vel = { x: 0, y: 0, z: 0 };
    b.up = 0;
    out.push({ what: 'back', n: 0, at: { ...b.pos } });
  }
  return out;
}

// --- The radio ---

/** What the radio can get: the shop's own, and each place's once you've sorted it out. */
export const STATIONS = [
  { music: 'hub', by: null, name: "RIVET'S OWN", sub: 'the kettle, mostly' },
  { music: 'chase', by: 'mission1', name: 'ROOFTOP FM', sub: 'SPRING LOADED' },
  { music: 'foundry', by: 'mission2', name: 'THE CUTTING ROOM', sub: 'the foundry, before it was cut' },
  { music: 'reef', by: 'mission3', name: 'LOW TIDE', sub: 'SURFACE TENSION' },
  { music: 'depthworks', by: 'depthworks', name: 'THE SORTING SHIFT', sub: 'DEPTH OF FIELD' },
  { music: 'climb', by: 'mission4', name: 'SHIPPING FORECAST', sub: 'LINE OF SIGHT' },
  { music: 'railyard', by: 'railyard', name: 'THE NIGHT LINE', sub: 'CONTINUITY' },
  { music: 'marsh', by: 'mission5', name: 'SOMETHING IN THE REEDS', sub: 'DRAW DISTANCE' },
  { music: 'fortress', by: 'mission6', name: 'WHICHEVER WAY UP', sub: 'WHICH WAY IS UP' },
  { music: 'walker', by: 'walker', name: 'BIG FEET, SMALL TOWN', sub: 'OUT OF PROPORTION' },
  { music: 'edge', by: 'mission7', name: 'CLOSE TO THE GLASS', sub: 'NEAR PLANE' },
  { music: 'vantage', by: 'vantage', name: 'FROM OVER HERE', sub: 'POINT OF VIEW' },
  { music: 'backface', by: 'mission8', name: 'DEAD AIR', sub: 'BEHIND EVERYTHING' },
  { music: 'sortie', by: 'sortie', name: 'THE LONG WAY ROUND', sub: 'the UltraGlider' },
  { music: 'cullwalk', by: 'mission9', name: 'NOBODY AT THE DESK', sub: 'CULL' },
] as const;
export type Station = (typeof STATIONS)[number];
/** The next station along from `now` that it can get. */
export function nextStation(done: readonly string[], now: string): Station {
  const got = STATIONS.filter((s) => s.by === null || done.includes(s.by));
  return got[(got.findIndex((s) => s.music === now) + 1) % got.length];
}
