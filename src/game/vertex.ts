// VERTEX, CULL's first lieutenant (docs/story.md): a single point given a body, a springy ball in a
// hard shell of plates, ricocheting round the inside of a big old water tower.
//  - Its shell: shut, plain shots glance off it. It opens after every big move, and you hit the point
//    inside. A full charge shot hitting it in the air knocks it out of the sky, and it lands stunned and open.
//  - hop: big arcing hops off the floor, each one aimed to come down on you.
//  - slam: it springs high over you and hangs there, drifting after you (its shadow marks the spot), then
//    drops like a stone. Where it lands, a shockwave runs out along the floor: jump over it. Then it's
//    stuck, its spring buried in the floor and its shell open: the time to hit it.
//  - ricochet: it tucks its spring up inside and spins on the spot, and the line it'll take shows on the
//    floor: off the walls and back, four to six times. Then it goes, rolling, flat out and fast. Get off the line. It smacks into the wall at the
//    end and sits there dizzy, open.
//  - bank: it squats, tracking you, and the springs it'll take show as red lines in the air (and their
//    shadows on the floor): off the tower's walls, each one through where you're standing (give or take), so
//    they all cross at your spot. Then it goes: wall to wall, clinging a beat to each, and off the last one
//    straight down at where you are now, with a shockwave. It lands open. One wall at first; three from two
//    thirds; four from a third.
//  - pinball (at two thirds health, once): straight off the floor and round all four walls, five of them.
//  - flare (at a third, once): it bounds to the middle of the floor, winds up, and sends three shockwaves out
//    one after another: jump each. From then on it slams three times in a row, and its ricochets go longer.
//  - Stand still and it finds you: its hops lead you as you move, and if you stay put (CAMP), it skips the
//    rest of its hops, goes straight to its next big move, and its hops land with shockwaves.
//  - Its intro, the first time you walk in, is a cinematic: the tower's quiet; it hops onto the rim of the
//    skylight hatch in the roof and peers down at you; it drops through and lands like a bomb (a shockwave
//    that can't hurt you); it opens its shell to show you the point it is, says its piece, and goes for you.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';

export const VERTEX = {
  hp: 28,
  radius: 1.0,
  /** The spring it stands on: the ball's bottom is this far up. */
  spring: 0.5,
  gravity: 30,
  /** Hop height above its floor, by phase (each third of its health). */
  apex: [4.5, 5.2, 6],
  /** Fastest it moves across the floor on a hop, m/s, by phase. */
  hopSpeed: [10, 12, 14],
  hopsBefore: [3, 2, 2],
  slamRise: 0.6,
  slamHeight: 9,
  slamHang: [0.8, 0.6, 0.45],
  /** While it hangs it drifts over you this fast (m/s): keep moving and it drops behind you. */
  slamTrack: [5, 6, 7],
  slamFall: 38,
  /** Slams in a row (the last phase: three, each quicker up). */
  slamChain: [1, 1, 3],
  chainRise: 0.35,
  /** Stuck after a slam: open this long. */
  stuckTime: [2.0, 1.7, 1.4],
  /** Ricochet: the wind-up (it tracks you for most of it, then the line's set), speed, walls off. */
  ricochetWind: [1.1, 0.95, 0.8],
  ricochetLock: 0.7,
  ricochetSpeed: [22, 25, 28],
  ricochetBounces: [4, 5, 6],
  /** Dizzy against the wall after a ricochet: open this long. */
  dizzyTime: [1.6, 1.4, 1.2],
  /** A full charge shot (this much) knocks it out of the air; it lies stunned this long. */
  knockPower: 4,
  knockedTime: 2.4,
  waveSpeed: [9, 10, 11.5],
  waveReach: 26,
  /** A wave catches you within this of its edge... */
  waveBand: 0.7,
  /** ...unless your feet are this far above the floor it runs along (jump!). */
  waveClear: 0.4,
  waveDamage: 4,
  contactDamage: 4,
  /** Bank: walls it comes off, by phase; the wind-up (lines shown; it tracks you for the first
   *  `ricochetLock` of it); how fast it springs; how long it clings to each wall; how high up the walls. */
  bankWalls: [1, 3, 4],
  pinballWalls: 5,
  bankWind: [1.0, 0.9, 0.8],
  bankSpeed: [20, 23, 26],
  bankCling: [0.32, 0.24, 0.18],
  bankLow: 1.2,
  bankHigh: 4.6,
  /** How far off your spot each line passes (so they cross there rather than retrace each other). */
  bankSpread: 2.2,
  /** Open after a bank's landing: this much of `stuckTime`. */
  bankOpen: 0.75,
  /** Stand within this of one spot this long, and it comes for you (CAMP). */
  campRadius: 2.5,
  campTime: 1.8,
  /** Its hops lead you by this much of where you're heading. */
  hopLead: 0.6,
  /** The flare: to the middle, a wind-up, then three waves this far apart. */
  flareWind: 1.3,
  flareWaves: 3,
  flareEvery: 0.55,
  introTime: 2.2,
  /** The cinematic (seconds in): it hops onto the hatch's rim (this far out from the middle, this high over
   *  the floor), sits there; drops through; shows its core after landing; ends. */
  cine: {
    end: 10,
    peekAt: 2.4,
    hop: 0.7,
    dropAt: 4.8,
    /** The way down, leg by leg: [flying, then clinging to the wall it reaches] seconds. */
    legs: [[0.75, 0.22], [0.42, 0.18], [0.42, 0]] as const,
    showFrom: 7.2,
    showTo: 8.5,
    rim: 3.0,
    hatch: 22.4,
  },
  dyingTime: 2.6,
  /** The ledge round the tower's edge: the arena reaches this far past its floor cells. */
  ledge: 3,
};

export interface Wave {
  centre: Vec3;
  r: number;
  speed: number;
  /** It's already hit you (one hit a wave). */
  hit: boolean;
}

export interface VertexState {
  vel: Vec3;
  /** What it bounces off: the tower floor, then the water. */
  floorY: number;
  min: { x: number; z: number };
  max: { x: number; z: number };
  /** Hops since its last big move. */
  bounces: number;
  /** Its last big move (they take turns: slam, ricochet, bank). */
  lastBig: 'slam' | 'ricochet' | 'bank';
  /** Slams left in this chain. */
  slams: number;
  /** It's had its pinball (at two thirds). */
  pinballed: boolean;
  /** It's had its flare (at a third). */
  flared: boolean;
  /** Slam: where it's going to come down (its shadow). */
  target: Vec3;
  /** Ricochet: which way (flat, unit), walls left, and the line it'll take (shown on the floor). Bank: the
   *  springs it'll take, wall to wall (in the air; `walls` of them), then the last one down at you. */
  dir: { x: number; z: number };
  walls: number;
  path: Vec3[];
  /** Bank: the point it's flying to (an index into `path`), and how long it's still clinging there. */
  leg: number;
  cling: number;
  /** Bank: its own random numbers (heights, which side of you each line passes). */
  salt: number;
  /** Where you've been standing, and how long (CAMP); how fast you're going (smoothed, flat). */
  spot: Vec3;
  still: number;
  feetVel: { x: number; z: number };
  lastFeet: Vec3 | null;
  /** Knocked out of the air (falling, then stunned). */
  knocked: boolean;
  waves: Wave[];
  /** 1 just as it lands, back to 0: for squashing the ball. */
  squash: number;
  /** 0..1: how open its shell is (eased: the model draws it). */
  open: number;
  /** Its spin (radians), rolling on a ricochet. */
  spin: number;
  /** Its intro is the cinematic (the first time you walk in). */
  cinematic: boolean;
  /** The cinematic: it's landed (seconds in, when). */
  landedAt: number;
}

export interface VertexOut {
  /** It hit the floor (or water) this step. */
  landed: Vec3 | null;
  /** A shockwave started. */
  wave: Vec3 | null;
  /** Its shell opened (stuck, dizzy, knocked down): from here. */
  opened: Vec3 | null;
  /** A ricochet's wind-up started (the line's on the floor). */
  aim: boolean;
  /** It went. */
  launched: Vec3 | null;
  /** It came off a wall here. */
  rebound: Vec3 | null;
  /** A full charge knocked it out of the air. */
  knocked: Vec3 | null;
  /** The flare started. */
  flare: boolean;
  /** The pinball started (at two thirds). */
  pinball: boolean;
  /** You stood still too long: it's coming for you. */
  camp: boolean;
}

/** 0, 1, 2: each third of its health. */
export const vertexPhase = (b: Boss) => (b.hp > (VERTEX.hp * 2) / 3 ? 0 : b.hp > VERTEX.hp / 3 ? 1 : 2);
const pick = <T,>(b: Boss, list: readonly T[]) => list[vertexPhase(b)];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function createVertex(spawn: BossSpawn): VertexState {
  const cells = spawn.arena.length ? spawn.arena : [spawn.pos];
  const r = VERTEX.radius;
  const edge = VERTEX.ledge;
  return {
    vel: { x: 0, y: 0, z: 0 },
    // The tower floor
    floorY: Math.max(...cells.map((p) => p.y)),
    min: { x: Math.min(...cells.map((p) => p.x)) - edge + r, z: Math.min(...cells.map((p) => p.z)) - edge + r },
    max: { x: Math.max(...cells.map((p) => p.x)) + edge - r, z: Math.max(...cells.map((p) => p.z)) + edge - r },
    bounces: 0,
    lastBig: 'bank',
    slams: 0,
    pinballed: false,
    flared: false,
    target: { ...spawn.pos },
    dir: { x: 0, z: -1 },
    walls: 0,
    path: [],
    leg: 0,
    cling: 0,
    salt: 0,
    spot: { ...spawn.pos },
    still: 0,
    feetVel: { x: 0, z: 0 },
    lastFeet: null,
    knocked: false,
    waves: [],
    squash: 0,
    open: 0,
    spin: 0,
    cinematic: false,
    landedAt: -1,
  };
}

/** The middle of the ball (b.pos is the foot of its spring; on a ricochet the spring's tucked up inside, and
 *  it rolls on the floor). */
export const vertexCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + (tucked(b) ? 0 : VERTEX.spring) + VERTEX.radius, z: b.pos.z });

/** Its spring's tucked up inside: rolling on a ricochet, springing off the walls on a bank. */
export const tucked = (b: Boss) => b.mode === 'dash' || b.mode === 'bank';

export const vertexTangible = (b: Boss) =>
  b.mode === 'bounce' || b.mode === 'slam' || b.mode === 'bank' || b.mode === 'stuck' || b.mode === 'dash' || b.mode === 'dazed' || b.mode === 'dive' || b.mode === 'burst';

/** Its shell's open: stuck after a slam, dizzy after a ricochet, knocked down. Shots get in. */
export const vertexOpen = (b: Boss) => b.mode === 'stuck' || b.mode === 'dazed' || b.mode === 'dive';

const airborne = (b: Boss) => b.pos.y > b.vertex!.floorY + 0.05;

/**
 * A hit on its shut shell. An Ultra Blast, while it's in the air (a hop, a slam, flat out on a ricochet,
 * or off the walls on a bank), knocks it down: true (and the hit lands). Anything else glances off.
 */
export function vertexKnock(b: Boss, power: number): boolean {
  const v = b.vertex!;
  if (power < VERTEX.knockPower) return false;
  const flying =
    (b.mode === 'bounce' && airborne(b)) || b.mode === 'slam' || (b.mode === 'dash' && (v.vel.x !== 0 || v.vel.z !== 0)) || (b.mode === 'bank' && b.t >= pick(b, VERTEX.bankWind));
  if (!flying) return false;
  v.knocked = true;
  v.vel = { x: v.vel.x * 0.15, y: Math.max(2, v.vel.y * 0.2), z: v.vel.z * 0.15 };
  v.path = [];
  v.slams = 0;
  v.cling = 0;
  setMode(b, 'dive');
  return true;
}

/** Does the ball touch the player's box? (Not while it's open: you can walk right up to it.) */
export function vertexTouches(b: Boss, box: Box): boolean {
  if (!vertexTangible(b) || vertexOpen(b)) return false;
  const c = vertexCentre(b);
  const x = Math.max(box.min.x, Math.min(c.x, box.max.x));
  const y = Math.max(box.min.y, Math.min(c.y, box.max.y));
  const z = Math.max(box.min.z, Math.min(c.z, box.max.z));
  return Math.hypot(x - c.x, y - c.y, z - c.z) < VERTEX.radius * 0.9;
}

/** Is the player caught by this wave? (Jump over it, or be up on something it runs under.) */
export function waveHits(w: Wave, feet: Vec3): boolean {
  if (w.hit) return false;
  const d = Math.hypot(feet.x - w.centre.x, feet.z - w.centre.z);
  return Math.abs(d - w.r) < VERTEX.waveBand && feet.y < w.centre.y + VERTEX.waveClear && feet.y > w.centre.y - 2.5;
}

/** A hop off the floor aimed to come down at `to`. */
function launch(b: Boss, v: VertexState, to: Vec3, apex = pick(b, VERTEX.apex), cap = pick(b, VERTEX.hopSpeed)): void {
  const g = VERTEX.gravity;
  const vy = Math.sqrt(2 * g * apex);
  const airtime = (2 * vy) / g;
  const dx = to.x - b.pos.x, dz = to.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  const speed = Math.min(d / airtime, cap);
  v.vel = { x: d > 0.01 ? (dx / d) * speed : 0, y: vy, z: d > 0.01 ? (dz / d) * speed : 0 };
}

/** Keeps the ball inside the tower, bouncing off the walls. True if it hit one. */
function walls(b: Boss, v: VertexState): boolean {
  let hit = false;
  if (b.pos.x < v.min.x) { b.pos.x = v.min.x; v.vel.x = Math.abs(v.vel.x); hit = true; }
  if (b.pos.x > v.max.x) { b.pos.x = v.max.x; v.vel.x = -Math.abs(v.vel.x); hit = true; }
  if (b.pos.z < v.min.z) { b.pos.z = v.min.z; v.vel.z = Math.abs(v.vel.z); hit = true; }
  if (b.pos.z > v.max.z) { b.pos.z = v.max.z; v.vel.z = -Math.abs(v.vel.z); hit = true; }
  return hit;
}

/** Falls under gravity; true when it reaches its floor (and stops there). */
function fall(b: Boss, v: VertexState, dt: number): boolean {
  v.vel.y -= VERTEX.gravity * dt;
  b.pos.x += v.vel.x * dt;
  b.pos.y += v.vel.y * dt;
  b.pos.z += v.vel.z * dt;
  walls(b, v);
  if (b.pos.y > v.floorY || v.vel.y > 0) return false;
  b.pos.y = v.floorY;
  v.vel = { x: 0, y: 0, z: 0 };
  v.squash = 1;
  return true;
}

/** Moves toward a point on the floor at up to `speed` m/s. */
function drift(b: Boss, to: Vec3, speed: number, dt: number): void {
  const dx = to.x - b.pos.x, dz = to.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  const k = d > 1e-6 ? Math.min(1, (speed * dt) / d) : 0;
  b.pos.x += dx * k;
  b.pos.z += dz * k;
}

/** The line a ricochet takes from `from` going `dir`: off `bounces` walls, ending at the next. */
export function ricochetPath(v: VertexState, from: Vec3, dir: { x: number; z: number }, bounces: number): Vec3[] {
  const pts: Vec3[] = [{ x: from.x, y: v.floorY, z: from.z }];
  let x = from.x, z = from.z, dx = dir.x, dz = dir.z;
  for (let i = 0; i <= bounces; i++) {
    // Distance to the wall it meets first
    const tx = dx > 1e-6 ? (v.max.x - x) / dx : dx < -1e-6 ? (v.min.x - x) / dx : Infinity;
    const tz = dz > 1e-6 ? (v.max.z - z) / dz : dz < -1e-6 ? (v.min.z - z) / dz : Infinity;
    const t = Math.max(0, Math.min(tx, tz));
    x += dx * t;
    z += dz * t;
    pts.push({ x, y: v.floorY, z });
    if (tx <= tz) dx = -dx;
    if (tz <= tx) dz = -dz;
  }
  return pts;
}

/** Aims a ricochet at you (off the straight line a little, so it doesn't just come back along itself). */
function aim(b: Boss, v: VertexState, feet: Vec3): void {
  let dx = feet.x - b.pos.x, dz = feet.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.5) {
    dx = Math.sin(b.yaw + 1);
    dz = Math.cos(b.yaw + 1);
  }
  const l = Math.hypot(dx, dz) || 1;
  // Never straight along an axis: it'd bounce back on itself
  let a = Math.atan2(dz / l, dx / l);
  const q = Math.PI / 2;
  const off = ((a % q) + q) % q;
  if (off < 0.18) a += 0.18 - off;
  else if (off > q - 0.18) a -= off - (q - 0.18);
  v.dir = { x: Math.cos(a), z: Math.sin(a) };
  v.path = ricochetPath(v, b.pos, v.dir, pick(b, VERTEX.ricochetBounces));
}

/** Where a flat line from (x, z) going (dx, dz) leaves the tower (inside its walls). */
function exitPoint(v: VertexState, x: number, z: number, dx: number, dz: number): { x: number; z: number } {
  const tx = dx > 1e-6 ? (v.max.x - x) / dx : dx < -1e-6 ? (v.min.x - x) / dx : Infinity;
  const tz = dz > 1e-6 ? (v.max.z - z) / dz : dz < -1e-6 ? (v.min.z - z) / dz : Infinity;
  const t = Math.max(0, Math.min(tx, tz));
  return { x: Math.max(v.min.x, Math.min(v.max.x, x + dx * t)), z: Math.max(v.min.z, Math.min(v.max.z, z + dz * t)) };
}

/**
 * Plans a bank: `n` springs off the walls, each line passing close by your spot (alternately to one side and
 * the other, so they cross there), each at its own height up the wall.
 */
export function bankPath(v: VertexState, from: Vec3, feet: Vec3, n: number, salt: number): Vec3[] {
  // (its own numbers for this bank, the same every step while it tracks you)
  const rng = (i: number) => {
    const x = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const pts: Vec3[] = [{ x: from.x, y: v.floorY, z: from.z }];
  let x = from.x, z = from.z;
  for (let i = 0; i < n; i++) {
    let dx = feet.x - x, dz = feet.z - z;
    let d = Math.hypot(dx, dz);
    if (d < 0.5) {
      dx = 1;
      dz = 0.37;
      d = Math.hypot(dx, dz);
    }
    dx /= d;
    dz /= d;
    // Past your spot a little to one side (it swaps each spring)
    const side = (i % 2 === 0 ? 1 : -1) * VERTEX.bankSpread * (0.5 + rng(i * 2));
    let tx = feet.x - dz * side - x, tz = feet.z + dx * side - z;
    const l = Math.hypot(tx, tz) || 1;
    tx /= l;
    tz /= l;
    let w = exitPoint(v, x, z, tx, tz);
    if (Math.hypot(w.x - x, w.z - z) < 4) {
      // Too short (along its own wall): turn it in
      const a = Math.atan2(tz, tx) + 1.1;
      w = exitPoint(v, x, z, Math.cos(a), Math.sin(a));
    }
    x = w.x;
    z = w.z;
    pts.push({ x, y: v.floorY + VERTEX.bankLow + (VERTEX.bankHigh - VERTEX.bankLow) * rng(i * 2 + 1), z });
  }
  return pts;
}

/** Starts a bank (or the pinball: `n` walls): it squats, and the lines go up. */
function bank(b: Boss, v: VertexState, ctx: BossContext, out: VertexOut, n: number): void {
  v.lastBig = 'bank';
  v.vel = { x: 0, y: 0, z: 0 };
  v.walls = n;
  v.leg = 1;
  v.cling = 0;
  v.salt = ctx.rng() * 100;
  v.path = bankPath(v, b.pos, ctx.feet, n, v.salt);
  out.aim = true;
  setMode(b, 'bank');
}

/** Where you'll be, about `ahead` seconds on (going by how you've been moving), inside the tower. */
function lead(v: VertexState, feet: Vec3, ahead: number): Vec3 {
  return {
    x: Math.max(v.min.x, Math.min(v.max.x, feet.x + v.feetVel.x * ahead)),
    y: v.floorY,
    z: Math.max(v.min.z, Math.min(v.max.z, feet.z + v.feetVel.z * ahead)),
  };
}

/** You've stood still too long (CAMP). */
const camping = (v: VertexState) => v.still >= VERTEX.campTime;

function wave(b: Boss, v: VertexState, out: VertexOut): void {
  v.waves.push({ centre: { ...b.pos }, r: VERTEX.radius, speed: pick(b, VERTEX.waveSpeed), hit: false });
  out.wave = { ...b.pos };
}

/** Its next move, from the floor: another hop, or (after enough) a big one. */
function next(b: Boss, v: VertexState, ctx: BossContext, out: VertexOut): void {
  if (!v.pinballed && vertexPhase(b) >= 1) {
    // Two thirds: round all four walls
    v.pinballed = true;
    v.bounces = 0;
    out.pinball = true;
    return bank(b, v, ctx, out, VERTEX.pinballWalls);
  }
  if (!v.flared && vertexPhase(b) >= 2) {
    v.flared = true;
    out.flare = true;
    v.bounces = 0;
    setMode(b, 'burst');
    // To the middle of the floor
    launch(b, v, { x: (v.min.x + v.max.x) / 2, y: v.floorY, z: (v.min.z + v.max.z) / 2 }, 6, 30);
    return;
  }
  // Stood still too long: no more hops, here it comes
  const camp = camping(v);
  if (camp && v.bounces > 0) out.camp = true;
  if (v.bounces < pick(b, VERTEX.hopsBefore) && !(camp && v.bounces > 0)) {
    setMode(b, 'bounce');
    // Where you're going, not where you are
    const air = (2 * Math.sqrt(2 * VERTEX.gravity * pick(b, VERTEX.apex))) / VERTEX.gravity;
    launch(b, v, lead(v, ctx.feet, air * VERTEX.hopLead));
    return;
  }
  v.bounces = 0;
  if (camp) v.still = 0; // (it's come for you: count again)
  if (v.lastBig === 'bank') {
    v.lastBig = 'slam';
    v.slams = pick(b, VERTEX.slamChain);
    v.vel = { x: 0, y: 0, z: 0 };
    setMode(b, 'slam');
  } else if (v.lastBig === 'ricochet') {
    bank(b, v, ctx, out, pick(b, VERTEX.bankWalls));
  } else {
    v.lastBig = 'ricochet';
    v.vel = { x: 0, y: 0, z: 0 };
    aim(b, v, ctx.feet);
    out.aim = true;
    setMode(b, 'dash');
  }
}

/** The middle of its floor (under the hatch). */
const middle = (v: VertexState): Vec3 => ({ x: (v.min.x + v.max.x) / 2, y: v.floorY, z: (v.min.z + v.max.z) / 2 });

/** The cinematic's way down: the rim; high on the west wall; lower on the north wall; the middle. */
export function cineBank(v: VertexState, rim: Vec3): Vec3[] {
  const m = middle(v);
  return [{ ...rim }, { x: v.min.x, y: v.floorY + 6, z: m.z + 2 }, { x: m.x + 4, y: v.floorY + 3.2, z: v.min.z }, { ...m }];
}

/** Its cinematic: out of sight; onto the hatch's rim; down through it; its core; then the fight. */
function cinematic(b: Boss, v: VertexState, dt: number, ctx: BossContext, out: VertexOut): void {
  const c = VERTEX.cine;
  const m = middle(v);
  const rim = { x: m.x + c.rim, y: v.floorY + c.hatch, z: m.z };
  b.fade = 1;
  b.introFill = Math.max(0, Math.min(1, (b.t - (c.end - 2.6)) / 2.4));
  if (b.t < c.peekAt) {
    // Somewhere up on the roof
    b.pos = { x: rim.x + 6, y: rim.y + 6, z: rim.z };
    v.vel = { x: 0, y: 0, z: 0 };
    return;
  }
  if (b.t < c.peekAt + c.hop) {
    // A hop onto the rim
    const k = (b.t - c.peekAt) / c.hop;
    const from = { x: rim.x + 6, y: rim.y + 6, z: rim.z };
    b.pos = { x: from.x + (rim.x - from.x) * k, y: from.y + (rim.y - from.y) * k + Math.sin(k * Math.PI) * 3, z: rim.z };
    if (b.t + dt >= c.peekAt + c.hop) v.squash = 1;
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
    return;
  }
  if (b.t < c.dropAt) {
    // Sitting on the rim, peering down at you, bobbing on its spring
    b.pos = { ...rim, y: rim.y + Math.abs(Math.sin((b.t - c.peekAt) * 5)) * 0.25 };
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
    return;
  }
  if (v.landedAt < 0) {
    // Off the rim and down through the hatch: off one wall, across to another, and down onto the middle
    const pts = cineBank(v, rim);
    const legs = c.legs;
    let s = b.t - c.dropAt;
    for (let i = 0; i < legs.length; i++) {
      const [fly, cling] = legs[i];
      const a = pts[i], z = pts[i + 1];
      if (s < fly) {
        const k = s / fly;
        const e = i === 0 ? k * k : k; // (it drops off the rim, then it's springing)
        b.pos = { x: a.x + (z.x - a.x) * e, y: a.y + (z.y - a.y) * e, z: a.z + (z.z - a.z) * e };
        v.spin += dt * 20;
        b.yaw = Math.atan2(-(z.x - a.x), -(z.z - a.z));
        return;
      }
      s -= fly;
      if (i < legs.length - 1 && s < cling) {
        // On the wall
        if (s - dt < 0) {
          v.squash = 0.7;
          out.rebound = { x: z.x, y: z.y + VERTEX.radius, z: z.z };
        }
        b.pos = { ...z };
        b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
        return;
      }
      s -= i < legs.length - 1 ? cling : 0;
    }
    b.pos = { ...pts[pts.length - 1] };
    v.vel = { x: 0, y: -1, z: 0 };
    if (fall(b, v, dt)) {
      v.landedAt = b.t;
      v.squash = 1;
      out.landed = { ...b.pos };
      // A shockwave to show you (it can't hurt you)
      v.waves.push({ centre: { ...b.pos }, r: VERTEX.radius, speed: pick(b, VERTEX.waveSpeed) * 1.4, hit: true });
      out.wave = { ...b.pos };
    }
    return;
  }
  // Down: it turns to you, opens up, says its piece; its seams glow as it gets ready
  b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  b.charge = b.t > c.showTo ? Math.min(1, (b.t - c.showTo) / (c.end - c.showTo)) : 0;
  if (b.t >= c.end) {
    b.charge = 0;
    setMode(b, 'bounce');
    launch(b, v, ctx.feet);
  }
}

export function stepVertex(b: Boss, dt: number, ctx: BossContext): VertexOut {
  const v = b.vertex!;
  const out: VertexOut = { landed: null, wave: null, opened: null, aim: false, launched: null, rebound: null, knocked: null, flare: false, pinball: false, camp: false };
  // How you're moving, and whether you've been standing in one spot (CAMP)
  const f = ctx.feet;
  if (v.lastFeet && dt > 0) {
    const k = Math.min(1, dt * 4);
    v.feetVel.x += ((f.x - v.lastFeet.x) / dt - v.feetVel.x) * k;
    v.feetVel.z += ((f.z - v.lastFeet.z) / dt - v.feetVel.z) * k;
  }
  v.lastFeet = { ...f };
  if (Math.hypot(f.x - v.spot.x, f.z - v.spot.z) > VERTEX.campRadius) {
    v.spot = { ...f };
    v.still = 0;
  } else if (b.mode !== 'intro' && b.mode !== 'dormant') v.still += dt;
  v.squash = Math.max(0, v.squash - dt * 4);
  const c = VERTEX.cine;
  const showing = b.mode === 'intro' && v.cinematic && b.t > c.showFrom && b.t < c.showTo; // (the cinematic: its core, shown)
  v.open += (((vertexOpen(b) && !airborne(b)) || showing ? 1 : 0) - v.open) * Math.min(1, dt * 9);
  for (let i = v.waves.length - 1; i >= 0; i--) {
    const w = v.waves[i];
    w.r += w.speed * dt;
    if (w.r > VERTEX.waveReach) v.waves.splice(i, 1);
  }
  const face = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      if (v.cinematic) {
        cinematic(b, v, dt, ctx, out);
        break;
      }
      // Drops in from the top of the tower while its bar fills
      face();
      b.fade = 1;
      if (b.t < 0.1) {
        b.pos.y = Math.max(b.pos.y, v.floorY + 14);
        v.vel = { x: 0, y: 0, z: 0 };
      }
      if (b.pos.y > v.floorY && fall(b, v, dt)) out.landed = { ...b.pos };
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (VERTEX.introTime - 0.4)));
      if (b.t >= VERTEX.introTime) {
        setMode(b, 'bounce');
        launch(b, v, ctx.feet);
      }
      break;
    case 'bounce':
      face();
      if (!fall(b, v, dt)) break;
      out.landed = { ...b.pos };
      if (camping(v) || vertexPhase(b) >= 2) wave(b, v, out); // (stood still, or at the end: every landing)
      v.bounces++;
      next(b, v, ctx, out);
      break;
    case 'slam': {
      face();
      const rise = v.slams < pick(b, VERTEX.slamChain) ? VERTEX.chainRise : VERTEX.slamRise;
      const hang = pick(b, VERTEX.slamHang);
      if (b.t < rise + hang) {
        // Up over you, then hanging there, drifting after you
        const top = v.floorY + VERTEX.slamHeight;
        b.pos.y += (top - b.pos.y) * Math.min(1, dt * 7);
        drift(b, ctx.feet, b.t < rise ? 14 : pick(b, VERTEX.slamTrack), dt);
        walls(b, v);
        v.target = { x: b.pos.x, y: v.floorY, z: b.pos.z };
        v.vel = { x: 0, y: 0, z: 0 };
      } else {
        v.vel.y = -VERTEX.slamFall;
        b.pos.y += v.vel.y * dt;
        if (b.pos.y <= v.floorY) {
          b.pos.y = v.floorY;
          v.vel.y = 0;
          v.squash = 1;
          out.landed = { ...b.pos };
          wave(b, v, out);
          v.slams--;
          if (v.slams > 0) setMode(b, 'slam'); // again
          else {
            // Stuck: its spring's in the floor. Open
            out.opened = vertexCentre(b);
            setMode(b, 'stuck');
          }
        }
      }
      break;
    }
    case 'stuck':
      // Wrenching its spring out of the floor
      v.squash = 0.55 + Math.sin(b.t * 22) * 0.08;
      if (b.t >= pick(b, VERTEX.stuckTime)) next(b, v, ctx, out);
      break;
    case 'dash': {
      // The wind-up: squatting, spinning, tracking you; then the line's set; then it goes
      const wind = pick(b, VERTEX.ricochetWind);
      if (b.t < wind) {
        v.squash = Math.min(0.8, b.t / wind);
        v.spin += dt * (4 + 20 * (b.t / wind));
        if (b.t < wind * VERTEX.ricochetLock) aim(b, v, ctx.feet);
        b.yaw = Math.atan2(-v.dir.x, -v.dir.z);
        b.charge = b.t / wind;
        break;
      }
      if (v.vel.x === 0 && v.vel.z === 0) {
        const s = pick(b, VERTEX.ricochetSpeed);
        v.vel = { x: v.dir.x * s, y: 0, z: v.dir.z * s };
        v.walls = pick(b, VERTEX.ricochetBounces);
        b.charge = 0;
        out.launched = { ...b.pos };
      }
      b.pos.x += v.vel.x * dt;
      b.pos.z += v.vel.z * dt;
      v.spin += dt * 25;
      b.yaw = Math.atan2(-v.vel.x, -v.vel.z);
      if (walls(b, v)) {
        out.rebound = vertexCentre(b);
        v.squash = 0.6;
        if (v.walls-- <= 0) {
          // Smack: into the wall, and dizzy
          v.vel = { x: 0, y: 0, z: 0 };
          v.path = [];
          out.opened = vertexCentre(b);
          setMode(b, 'dazed');
          break;
        }
        // The line's walked: drop what's behind it
        if (v.path.length > 1) v.path.shift();
      }
      if (b.t > wind + 8) {
        v.vel = { x: 0, y: 0, z: 0 };
        v.path = [];
        setMode(b, 'dazed');
      }
      break;
    }
    case 'dive':
      // Knocked out of the air: down it comes, then it lies there stunned
      if (airborne(b) || v.vel.y > 0) {
        if (fall(b, v, dt)) {
          out.landed = { ...b.pos };
          out.opened = vertexCentre(b);
        }
        b.t = 0;
        break;
      }
      v.squash = Math.max(v.squash, 0.3);
      if (b.t >= VERTEX.knockedTime) {
        v.knocked = false;
        next(b, v, ctx, out);
      }
      break;
    case 'dazed':
      // Dizzy: wobbling where it stopped
      v.spin += dt * 2;
      if (b.t >= pick(b, VERTEX.dizzyTime)) {
        v.bounces = 0;
        next(b, v, ctx, out);
      }
      break;
    case 'bank': {
      // The wind-up: squatting on the floor, the lines going up; tracking you, then set
      const wind = pick(b, VERTEX.bankWind);
      if (b.t < wind) {
        v.squash = Math.min(0.8, b.t / wind);
        v.spin += dt * (4 + 16 * (b.t / wind));
        if (b.t < wind * VERTEX.ricochetLock) v.path = bankPath(v, b.pos, ctx.feet, v.walls, v.salt);
        b.charge = b.t / wind;
        face();
        break;
      }
      b.charge = 0;
      if (v.cling > 0) {
        // On a wall, gathering itself; then off it
        v.cling -= dt;
        v.squash = Math.max(v.squash, 0.5);
        face();
        const last = v.leg === v.path.length;
        if (last) v.target = lead(v, ctx.feet, 0.25); // (on the last wall: its shadow's on you)
        if (v.cling > 0) break;
        if (last) v.path.push({ ...v.target }); // off the last wall: straight down at you (where you're heading)
      }
      if (v.leg === 1 && b.t - dt < wind) out.launched = { ...b.pos };
      const to = v.path[v.leg];
      const dx = to.x - b.pos.x, dy = to.y - b.pos.y, dz = to.z - b.pos.z;
      const d = Math.hypot(dx, dy, dz);
      const s = pick(b, VERTEX.bankSpeed);
      v.spin += dt * 25;
      if (d > s * dt) {
        v.vel = { x: (dx / d) * s, y: (dy / d) * s, z: (dz / d) * s };
        b.pos.x += v.vel.x * dt;
        b.pos.y += v.vel.y * dt;
        b.pos.z += v.vel.z * dt;
        b.yaw = Math.atan2(-dx, -dz);
        break;
      }
      b.pos = { ...to };
      if (v.leg <= v.walls) {
        // A wall: cling a beat
        v.leg++;
        v.cling = pick(b, VERTEX.bankCling);
        v.squash = 0.8;
        v.vel = { x: 0, y: 0, z: 0 };
        out.rebound = vertexCentre(b);
        break;
      }
      // Down: a shockwave, and it's open a moment
      b.pos.y = v.floorY;
      v.vel = { x: 0, y: 0, z: 0 };
      v.path = [];
      v.squash = 1;
      out.landed = { ...b.pos };
      wave(b, v, out);
      out.opened = vertexCentre(b);
      v.bounces = 0;
      setMode(b, 'stuck');
      b.t = pick(b, VERTEX.stuckTime) * (1 - VERTEX.bankOpen);
      break;
    }
    case 'burst': {
      // The flare: to the middle, a wind-up, then three waves, one after another
      face();
      if (airborne(b) || v.vel.y > 0) {
        if (fall(b, v, dt)) out.landed = { ...b.pos };
        b.t = 0;
        break;
      }
      const w = b.t - VERTEX.flareWind;
      b.charge = Math.min(1, b.t / VERTEX.flareWind);
      v.squash = w < 0 ? 0.3 + 0.5 * b.charge : 0.4;
      const fired = w < 0 ? 0 : Math.floor(w / VERTEX.flareEvery) + 1;
      const before = w - dt < 0 ? 0 : Math.floor((w - dt) / VERTEX.flareEvery) + 1;
      if (fired > before && fired <= VERTEX.flareWaves) {
        v.squash = 1;
        wave(b, v, out);
      }
      if (w >= VERTEX.flareEvery * (VERTEX.flareWaves - 1) + 0.6) {
        b.charge = 0;
        v.bounces = 0;
        v.lastBig = 'bank'; // a slam chain next
        setMode(b, 'bounce');
        launch(b, v, ctx.feet);
      }
      break;
    }
    case 'dying':
      v.waves = [];
      v.path = [];
      if (b.pos.y > v.floorY) fall(b, v, dt);
      if (b.t >= VERTEX.dyingTime) setMode(b, 'dead');
      break;
    default:
      setMode(b, 'bounce');
  }
  return out;
}
