// EDGE, CULL's second lieutenant (docs/story.md): a duellist robot whose blade is a sharpened edge of the
// world. It fights you on the bridge once the convoy is across. A duel with a rhythm: he attacks, and
// after every attack he's open.
//  - The bridge is a drawbridge: a fixed span at each end, and two leaves in the middle that lift on their
//    hinges, each with a winch (a gear house on the rail at its hinge). Shoot a winch and its leaf heaves
//    up (not the one you're on: it won't lift with you on it). Caught on it mid-attack (or staggered),
//    he slides down it into the gears at its hinge: chewed, and stuck there open a few seconds, then he
//    vaults out. On guard, he just leaps clear. Either way the leaf comes down again and its winch needs a
//    moment. While a leaf's up, there's no bridge there: nobody crosses it.
//  - guard: on guard he keeps you in front of him, blade up, and plain shots from the front glance off.
//    Hit him while he's open (recovering from an attack, his blade down), from behind, or knock his
//    guard aside with a full charge shot: that staggers him, even mid wind-up, and he's open a while.
//  - slash: up close, a combo of sweeping cuts (two; three at half health). Back off out of reach.
//  - lunge: he crouches and a line lights up on the deck from him through you; then he lunges along it
//    and out the other side. Step off the line. At half health he turns and comes back along a new one.
//  - wave: he flings a crescent of light along the bridge, held high (slide under it, or jump) or low
//    (jump it). At half health, three in a fan.
//  - slam: he leaps, a ring on the deck shows where he'll land (where you are), and he comes down there
//    with a shockwave that rolls out along the deck: get out from under him, then jump the ring. He's
//    stuck a moment after, his blade in the deck: the longest opening (and a good time for a winch).
//  - at half health he flares up (shots glance off from every side), and fights faster.
//  - The first time (a cinematic): the trucks across, the drawbridge goes up with him riding a leaf; he
//    draws his blade up there against the sky, leaps down as the leaves come down, and salutes you.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';

export const EDGE = {
  hp: 36,
  radius: 0.9,
  centreY: 1.4,
  height: 2.8,
  introTime: 2.2,
  /** Shots this close to straight on (radians either side) glance off his guard. */
  guardAngle: 1.0,
  /** How fast he turns to keep you in front (radians a second), on guard and winding up. */
  turnRate: 5,
  aimRate: [5, 7],
  walkSpeed: [2.4, 3.2],
  /** He likes to stand this far off you, circling. */
  keep: 5,
  idleTime: [1.0, 0.6],
  /** A shot this strong (a full charge) knocks his guard aside, and he staggers. */
  breakPower: 4,
  dazedTime: [1.9, 1.5],
  slashReach: 3.4,
  slashAngle: 1.2,
  slashWarn: [0.55, 0.42],
  /** Between the cuts of a combo, and how long each cuts for. */
  slashGap: 0.36,
  slashActive: 0.14,
  slashRecover: [1.1, 0.9],
  slashDamage: 5,
  slashes: [2, 3],
  lungeWarn: [0.8, 0.6],
  /** The line stops following you this long before he goes. */
  lungeLock: 0.32,
  lungeSpeed: 24,
  /** How far past you he goes, and the furthest he lunges at all. */
  lungeOver: 3,
  lungeMax: 16,
  /** You're caught this close to the line he runs along. */
  lungeWidth: 1.0,
  lungeDamage: 5,
  lungeRecover: [1.2, 0.95],
  lunges: [1, 2],
  /** The warning for a lunge back, at half health. */
  lungeAgain: 0.55,
  waveWarn: [0.6, 0.45],
  waveSpeed: [11, 13],
  /** The wave's width across, and the band of height it cuts through (feet above the deck): high or low. */
  waveWidth: 3.4,
  waveLow: 0.95,
  waveHigh: 1.45,
  lowWaveHigh: 0.6,
  waveLife: 3,
  waveDamage: 4,
  waveRecover: [0.9, 0.7],
  waves: [1, 3],
  waveSpread: 0.38,
  slamCrouch: 0.32,
  slamAir: [0.95, 0.8],
  /** Where he'll land follows you for this much of the leap, then stays. */
  slamAim: 0.55,
  leapHeight: 5,
  slamRadius: 1.9,
  slamDamage: 6,
  slamRecover: [1.7, 1.35],
  /** The shockwave from a slam: how fast it rolls out, how far, how high (jump it), how thick. */
  ringSpeed: 8,
  ringReach: 10,
  ringHigh: 0.5,
  ringWidth: 0.45,
  ringDamage: 3,
  phaseTime: 1.8,
  contactDamage: 4,
  dyingTime: 2.6,
  /** The drawbridge: each end's fixed span (m); a leaf heaves up (s), stays up, comes down; then its winch
   *  rests; how far up it goes (radians). Its winch: how big a target, how high over the deck. */
  leaf: { fixed: 6, rise: 0.8, hold: 2.8, lower: 1.0, cool: 5, angle: 1.2, winchRadius: 0.85, winchY: 2.2 },
  /** In the gears: how much it takes, how long he's stuck there, open [normal, half health]; the vault out. */
  gears: 7,
  caught: [2.4, 2.0],
  vaultTime: 0.7,
  /** The first time: the leaves go up (from, to); he leaps (and they come down); lands; salutes; it ends. */
  cine: { end: 11.5, rise: [0.6, 2.2], leap: 6.2, lower: [6.2, 7.2], land: 7.4, salute: 8.6 },
};

/** One of the drawbridge's leaves: its hinge and tip (z), which way it runs (hinge to tip), how far up it is
 *  (0 down, 1 up), what it's doing, and its winch (where you shoot it). */
export interface Leaf {
  hinge: number;
  tip: number;
  dir: 1 | -1;
  up: number;
  state: 'down' | 'rising' | 'up' | 'lowering';
  t: number;
  /** How long it rises and stays up, this time. */
  rise: number;
  hold: number;
  cool: number;
  winch: Vec3;
}

export interface EdgeWave {
  /** Its middle, at deck height. */
  pos: Vec3;
  dir: { x: number; z: number };
  life: number;
  hit: boolean;
  /** Low (jump it), or high (slide under it, or jump). */
  low: boolean;
}

export interface EdgeRing {
  /** Where he landed, at deck height. */
  centre: Vec3;
  r: number;
  hit: boolean;
}

export interface EdgeState {
  waves: EdgeWave[];
  rings: EdgeRing[];
  /** Cuts (or lunges) in this attack, and which one he's on. */
  combo: number;
  count: number;
  /** The part of the attack he's in: 0 winding up, 1 attacking, 2 recovering. */
  stage: number;
  /** This cut (lunge, landing) has already hit you. */
  hitDone: boolean;
  /** The wave he's winding up is low. */
  low: boolean;
  /** A lunge's line, or a leap's take-off and landing. */
  from: Vec3;
  to: Vec3;
  /** Which way he's circling you, and when he'll change. */
  strafe: 1 | -1;
  strafeT: number;
  /** He's flared up (half health). */
  raged: boolean;
  /** His guard was knocked aside (a full charge shot), this step. */
  broke: boolean;
  /** His deck: where he stands (he never falls). */
  floorY: number;
  /** He keeps to the bridge: these corners. */
  min: { x: number; z: number };
  max: { x: number; z: number };
  leaves: Leaf[];
  /** The leaf he went into the gears of (or is sliding down). */
  trap: number;
  /** A leap (clear of a leaf, or out of the gears): from, to. */
  hopFrom: Vec3;
  hopTo: Vec3;
  /** Its cinematic is playing (the first time). */
  cinematic: boolean;
  /** A leaf the sim raised since the last step (reported then), and whether he leapt clear of it. */
  leafPending: number;
  evadePending: boolean;
}

export interface EdgeOut {
  /** A cut of the combo starts (0, 1, 2), and whether one is cutting this step. */
  slashStart: number | null;
  slashing: boolean;
  /** A lunge starts; the stretch he covered this step (the sim checks if you're on it). */
  lungeStart: Vec3 | null;
  lunge: { from: Vec3; to: Vec3 } | null;
  /** Waves flung (where from, and whether low). */
  waveAt: Vec3 | null;
  waveLow: boolean;
  /** He leaps; he lands (and the ring goes out). */
  leapAt: Vec3 | null;
  slamAt: Vec3 | null;
  /** His guard was knocked aside. */
  broke: Vec3 | null;
  /** He flares up at half health (and a ring goes out). */
  phased: Vec3 | null;
  /** A leaf started up (its index), or came all the way down. */
  leafUp: number[];
  leafDown: number | null;
  /** He went into the gears (where, and what it did); leapt clear of a leaf; vaulted out of the gears. */
  caught: { at: Vec3; damage: number } | null;
  evaded: Vec3 | null;
  vaulted: Vec3 | null;
}

const isPhase2 = (b: Boss) => !!b.edge?.raged;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[isPhase2(b) ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
  if (b.edge) {
    b.edge.stage = 0;
    b.edge.hitDone = false;
    b.edge.count = 0;
  }
}

export function createEdge(spawn: BossSpawn): EdgeState {
  const cells = spawn.arena.length ? spawn.arena : [spawn.pos];
  const xs = cells.map((p) => p.x), zs = cells.map((p) => p.z);
  // Cells are 2 m: keep a little in from the outer edges
  return {
    waves: [], rings: [], combo: 0, count: 0, stage: 0, hitDone: false, low: false,
    from: { ...spawn.pos }, to: { ...spawn.pos }, strafe: 1, strafeT: 2, raged: false, broke: false, floorY: spawn.pos.y,
    min: { x: Math.min(...xs) - 0.4, z: Math.min(...zs) - 0.4 },
    max: { x: Math.max(...xs) + 0.4, z: Math.max(...zs) + 0.4 },
    leaves: leavesOf(cells, spawn.pos.y),
    trap: -1,
    hopFrom: { ...spawn.pos },
    hopTo: { ...spawn.pos },
    cinematic: false,
    leafPending: -1,
    evadePending: false,
  };
}

/** The drawbridge's leaves: the bridge less a fixed span at each end, in two, hinged at the ends. Their winches
 *  stand on the rails at the hinges (the north one west, the south one east). */
function leavesOf(cells: Vec3[], y: number): Leaf[] {
  const xs = cells.map((p) => p.x), zs = cells.map((p) => p.z);
  if (cells.length < 8) return [];
  const z0 = Math.min(...zs) - 1, z1 = Math.max(...zs) + 1;
  const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1;
  const mid = (z0 + z1) / 2;
  const f = EDGE.leaf.fixed;
  const leaf = (hinge: number, dir: 1 | -1, x: number): Leaf => ({
    hinge, tip: mid, dir, up: 0, state: 'down', t: 0, rise: EDGE.leaf.rise, hold: EDGE.leaf.hold, cool: 0,
    winch: { x, y: y + EDGE.leaf.winchY, z: hinge - dir * 0.2 },
  });
  return [leaf(z0 + f, 1, x0 - 1), leaf(z1 - f, -1, x1 + 1)];
}

/** Is this point over a leaf (between its hinge and tip)? */
export const onLeaf = (l: Leaf, p: { z: number }): boolean => (p.z - l.hinge) * l.dir > 0 && (p.z - l.tip) * l.dir < 0;
/** Is there bridge to stand on here (not over a leaf that's up)? */
export const deckHere = (e: EdgeState, p: { z: number }): boolean => e.leaves.every((l) => l.state === 'down' || !onLeaf(l, p));
/** A leaf's winch can be shot (down, rested, and you're not on it). */
export const winchReady = (l: Leaf, feet: Vec3): boolean => l.state === 'down' && l.cool <= 0 && !onLeaf(l, feet);
/** Where a point on a leaf is, as it stands now (up by `up` of the way). */
export function onLeafNow(l: Leaf, p: Vec3, floorY: number): Vec3 {
  const a = l.up * EDGE.leaf.angle;
  const d = (p.z - l.hinge) * l.dir;
  return { x: p.x, y: floorY + Math.sin(a) * d, z: l.hinge + l.dir * Math.cos(a) * d };
}

export const edgeCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + EDGE.centreY, z: b.pos.z });

export const edgeTangible = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';

/** When the last cut of a slash combo is done. */
const slashDone = (b: Boss) => pick(b, EDGE.slashWarn) + (b.edge!.combo - 1) * EDGE.slashGap + EDGE.slashActive;

/** Open: recovering from an attack (or staggered). Hits land from any side. */
export function edgeOpen(b: Boss): boolean {
  const e = b.edge!;
  switch (b.mode) {
    case 'slash': return b.t > slashDone(b);
    case 'wave': return b.t > pick(b, EDGE.waveWarn);
    case 'lunge':
    case 'slam': return e.stage === 2;
    case 'dazed':
    case 'tipped':
    case 'caught': return true;
    default: return false;
  }
}

/** Winding up an attack (he can be knocked out of it). */
export function edgeWinding(b: Boss): boolean {
  switch (b.mode) {
    case 'slash': return b.t < pick(b, EDGE.slashWarn);
    case 'wave': return b.t < pick(b, EDGE.waveWarn);
    case 'lunge':
    case 'slam': return b.edge!.stage === 0;
    default: return false;
  }
}

/** Does his guard stop a hit landing at `at`? (From the front, unless he's open; from anywhere as he flares up.) */
export function edgeGuards(b: Boss, at: Vec3): boolean {
  if (b.mode === 'phase') return true;
  if (edgeOpen(b)) return false;
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  const dx = at.x - b.pos.x, dz = at.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return false;
  return (dx * fx + dz * fz) / d > Math.cos(EDGE.guardAngle);
}

/**
 * A hit his guard stopped: strong enough (a full charge), on guard or winding up, it knocks the guard
 * aside and he staggers, open. Returns whether it did.
 */
export function edgeBreak(b: Boss, power: number): boolean {
  if (power < EDGE.breakPower || b.mode === 'phase') return false;
  if (b.mode !== 'idle' && !edgeWinding(b)) return false;
  setMode(b, 'dazed');
  b.edge!.broke = true;
  return true;
}

export function edgeTouches(b: Boss, box: Box): boolean {
  if (!edgeTangible(b)) return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  const overlapY = box.min.y < b.pos.y + EDGE.height && box.max.y > b.pos.y;
  return overlapY && Math.hypot(cx - b.pos.x, cz - b.pos.z) < 0.6;
}

/** Is the player in the slash's sweep? */
export function slashHits(b: Boss, feet: Vec3): boolean {
  const dx = feet.x - b.pos.x, dz = feet.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  if (d > EDGE.slashReach || Math.abs(feet.y - b.pos.y) > 2) return false;
  if (d < 0.8) return true;
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  return (dx * fx + dz * fz) / d > Math.cos(EDGE.slashAngle);
}

/** Is the player on the stretch of line he lunged along this step? */
export function lungeHits(seg: { from: Vec3; to: Vec3 }, feet: Vec3): boolean {
  if (Math.abs(feet.y - seg.from.y) > 2) return false;
  const vx = seg.to.x - seg.from.x, vz = seg.to.z - seg.from.z;
  const len2 = vx * vx + vz * vz;
  const k = len2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((feet.x - seg.from.x) * vx + (feet.z - seg.from.z) * vz) / len2));
  return Math.hypot(feet.x - (seg.from.x + vx * k), feet.z - (seg.from.z + vz * k)) < EDGE.lungeWidth;
}

/** Caught under him as he lands. */
export function slamHits(at: Vec3, feet: Vec3): boolean {
  return Math.hypot(feet.x - at.x, feet.z - at.z) < EDGE.slamRadius && feet.y - at.y < 1.5;
}

/** The band of height a wave cuts through, feet above the deck. */
export const waveBand = (w: { low: boolean }): [number, number] => (w.low ? [0, EDGE.lowWaveHigh] : [EDGE.waveLow, EDGE.waveHigh]);

/** Does this wave catch the player's box? (Over it, under it, or past its end and it misses.) */
export function waveCatches(w: EdgeWave, box: Box): boolean {
  if (w.hit) return false;
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  const dx = cx - w.pos.x, dz = cz - w.pos.z;
  const along = dx * w.dir.x + dz * w.dir.z;
  const across = Math.abs(dx * -w.dir.z + dz * w.dir.x);
  if (Math.abs(along) > 0.6 || across > EDGE.waveWidth / 2 + 0.35) return false;
  const [lo, hi] = waveBand(w);
  return box.min.y < w.pos.y + hi && box.max.y > w.pos.y + lo;
}

/** Does the slam's ring catch the player's box? (Jump it.) */
export function ringCatches(r: EdgeRing, box: Box): boolean {
  if (r.hit) return false;
  const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
  const d = Math.hypot(cx - r.centre.x, cz - r.centre.z);
  return Math.abs(d - r.r) < EDGE.ringWidth / 2 + 0.3 && box.min.y < r.centre.y + EDGE.ringHigh;
}

/** Turns toward a point, at most `rate * dt` this step (Infinity: at once). */
function face(b: Boss, to: Vec3, rate = Infinity, dt = 0): void {
  const want = Math.atan2(-(to.x - b.pos.x), -(to.z - b.pos.z));
  let d = want - b.yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const max = rate === Infinity ? Infinity : rate * dt;
  b.yaw += Math.abs(d) <= max ? d : Math.sign(d) * max;
}

/** Walks toward a point, stopping `keep` short of it. */
function walk(b: Boss, to: Vec3, speed: number, keep: number, dt: number): void {
  const dx = to.x - b.pos.x, dz = to.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  if (d <= keep) return;
  const step = Math.min(d - keep, speed * dt);
  b.pos.x += (dx / d) * step;
  b.pos.z += (dz / d) * step;
}

/** Kept on the bridge. */
function clampTo(e: EdgeState, p: Vec3): void {
  p.x = Math.max(e.min.x, Math.min(e.max.x, p.x));
  p.z = Math.max(e.min.z, Math.min(e.max.z, p.z));
}

/** Kept off a leaf that's up: back to whichever of its ends is nearer. */
function keepOff(e: EdgeState, p: Vec3): void {
  for (const l of e.leaves) {
    if (l.state === 'down' || !onLeaf(l, p)) continue;
    const toHinge = Math.abs(p.z - l.hinge), toTip = Math.abs(p.z - l.tip);
    p.z = toHinge < toTip ? l.hinge - l.dir * 0.6 : l.tip + l.dir * 0.6;
  }
}

/** How long a leap of this length takes him. */
export const hopTime = (dist: number): number => EDGE.vaultTime + dist * 0.04;

/**
 * You shot a leaf's winch: up it goes (if it can). If he's on it mid-attack (or staggered) he slides down
 * it into the gears; on guard (or in the air), he leaps clear. Returns whether it went up.
 */
export function raiseLeaf(b: Boss, i: number, feet: Vec3): boolean {
  const e = b.edge;
  const l = e?.leaves[i];
  if (!e || !l || !winchReady(l, feet)) return false;
  if (b.mode === 'dormant' || b.mode === 'intro' || b.mode === 'dying' || b.mode === 'dead') return false;
  l.state = 'rising';
  l.t = 0;
  l.rise = EDGE.leaf.rise;
  l.hold = EDGE.leaf.hold;
  e.leafPending = i;
  if (!onLeaf(l, b.pos) || b.mode === 'hop' || b.mode === 'tipped' || b.mode === 'caught') return true;
  const airborne = b.mode === 'slam' && e.stage === 1;
  if (b.mode === 'idle' || b.mode === 'phase' || airborne) {
    if (airborne) {
      // (He'll come down short of it)
      keepOff(e, e.to);
      return true;
    }
    // On guard: he leaps clear, back past the hinge
    e.hopFrom = { ...b.pos };
    e.hopTo = { x: b.pos.x, y: e.floorY, z: l.hinge - l.dir * 2.2 };
    clampTo(e, e.hopTo);
    setMode(b, 'hop');
    e.evadePending = true;
    return true;
  }
  // Caught mid-attack: down the leaf he goes
  e.trap = i;
  e.hopFrom = { ...b.pos };
  setMode(b, 'tipped');
  return true;
}

/** The leaves: up, a while, down; their winches resting after. */
function stepLeaves(e: EdgeState, dt: number, out: EdgeOut): void {
  const L = EDGE.leaf;
  e.leaves.forEach((l, i) => {
    l.t += dt;
    l.cool = Math.max(0, l.cool - (l.state === 'down' ? dt : 0));
    const ease = (k: number) => k * k * (3 - 2 * k);
    switch (l.state) {
      case 'rising':
        l.up = ease(Math.min(1, l.t / l.rise));
        if (l.t >= l.rise) {
          l.state = 'up';
          l.t = 0;
        }
        break;
      case 'up':
        l.up = 1;
        if (l.t >= l.hold) {
          l.state = 'lowering';
          l.t = 0;
        }
        break;
      case 'lowering':
        l.up = 1 - ease(Math.min(1, l.t / L.lower));
        if (l.t >= L.lower) {
          l.state = 'down';
          l.up = 0;
          l.t = 0;
          l.cool = L.cool;
          out.leafDown = i;
        }
        break;
      default:
        l.up = 0;
    }
  });
}

/** Where a lunge from where he stands at you would end: past you, on the bridge. */
function lungeEnd(b: Boss, feet: Vec3): Vec3 {
  const e = b.edge!;
  const dx = feet.x - b.pos.x, dz = feet.z - b.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  const len = Math.min(EDGE.lungeMax, d + EDGE.lungeOver);
  // Along the line until it would leave the bridge
  let k = len;
  const ux = dx / d, uz = dz / d;
  if (ux > 1e-6) k = Math.min(k, (e.max.x - b.pos.x) / ux);
  if (ux < -1e-6) k = Math.min(k, (e.min.x - b.pos.x) / ux);
  if (uz > 1e-6) k = Math.min(k, (e.max.z - b.pos.z) / uz);
  if (uz < -1e-6) k = Math.min(k, (e.min.z - b.pos.z) / uz);
  k = Math.max(0, k);
  // ...and before it runs off over a leaf that's up
  for (let s = 0.25; s <= k; s += 0.25) {
    if (!deckHere(e, { z: b.pos.z + uz * s })) {
      k = Math.max(0, s - 0.5);
      break;
    }
  }
  return { x: b.pos.x + ux * k, y: e.floorY, z: b.pos.z + uz * k };
}

function chooseNext(b: Boss, ctx: BossContext): void {
  const e = b.edge!;
  const d = Math.hypot(ctx.feet.x - b.pos.x, ctx.feet.z - b.pos.z);
  const choose = (): BossMode => {
    const r = ctx.rng();
    if (d < EDGE.slashReach + 0.4) return r < 0.8 ? 'slash' : 'slam';
    const slam = isPhase2(b) ? 0.3 : 0.22;
    return r < slam ? 'slam' : r < slam + (1 - slam) / 2 ? 'lunge' : 'wave';
  };
  let next = choose();
  if (next === b.last && next !== 'slash') next = choose(); // not the same thing again, if he can help it
  setMode(b, next);
  if (next === 'slash') e.combo = pick(b, EDGE.slashes);
  if (next === 'lunge') {
    e.combo = pick(b, EDGE.lunges);
    e.from = { ...b.pos };
    e.to = lungeEnd(b, ctx.feet);
  }
  if (next === 'wave') e.low = ctx.rng() < 0.5;
}

/** The first time: the drawbridge goes up with him on a leaf; he draws up there; leaps down as it comes down. */
function cinematic(b: Boss, e: EdgeState, ctx: BossContext, out: EdgeOut): void {
  const C = EDGE.cine;
  const t = b.t;
  const north = e.leaves[0];
  b.fade = 1;
  b.introFill = Math.max(0, Math.min(1, (t - C.land) / (C.salute - C.land)));
  // Both leaves up (slowly), then down as he leaps
  e.leaves.forEach((l, i) => {
    if (l.state === 'down' && t >= C.rise[0] && t < C.lower[0]) {
      l.state = 'rising';
      l.t = 0;
      l.rise = C.rise[1] - C.rise[0];
      l.hold = C.lower[0] - C.rise[1];
      l.cool = 0;
      out.leafUp.push(i);
    }
  });
  const ride = { x: (e.min.x + e.max.x) / 2, y: e.floorY, z: north ? north.tip - north.dir * 0.9 : b.spawn.z };
  const land = { x: ride.x, y: e.floorY, z: north ? north.tip + north.dir * 2.5 : b.spawn.z };
  if (t < C.leap) {
    // Riding the leaf up, facing you
    b.pos = north ? onLeafNow(north, ride, e.floorY) : { ...ride };
    face(b, ctx.feet);
    e.hopFrom = { ...b.pos };
  } else if (t < C.land) {
    // The leap down, as the leaves come down
    const k = (t - C.leap) / (C.land - C.leap);
    b.pos = {
      x: e.hopFrom.x + (land.x - e.hopFrom.x) * k,
      y: e.hopFrom.y + (land.y - e.hopFrom.y) * k + 4 * 3 * k * (1 - k),
      z: e.hopFrom.z + (land.z - e.hopFrom.z) * k,
    };
    face(b, ctx.feet);
  } else {
    if (b.pos.y !== e.floorY) {
      b.pos = { ...land };
      // (a ring that rolls out, for show: it's already spent)
      e.rings.push({ centre: { ...land }, r: 0.6, hit: true });
      out.slamAt = { ...land };
    }
    face(b, ctx.feet);
  }
  if (t >= C.end) {
    e.cinematic = false;
    for (const l of e.leaves) l.cool = 0; // (the winches ready from the off)
    setMode(b, 'idle');
  }
}

export function stepEdge(b: Boss, dt: number, ctx: BossContext): EdgeOut {
  const e = b.edge!;
  const out: EdgeOut = {
    slashStart: null, slashing: false, lungeStart: null, lunge: null, waveAt: null, waveLow: false, leapAt: null, slamAt: null, broke: null, phased: null,
    leafUp: [], leafDown: null, caught: null, evaded: null, vaulted: null,
  };
  if (e.leafPending >= 0) {
    out.leafUp.push(e.leafPending);
    e.leafPending = -1;
  }
  if (e.evadePending) {
    out.evaded = { ...b.pos };
    e.evadePending = false;
  }
  stepLeaves(e, dt, out);
  if (e.broke) {
    out.broke = { ...b.pos };
    e.broke = false;
  }
  // Waves fly on, rings roll out, whatever he's doing
  for (let i = e.waves.length - 1; i >= 0; i--) {
    const w = e.waves[i];
    w.pos.x += w.dir.x * pick(b, EDGE.waveSpeed) * dt;
    w.pos.z += w.dir.z * pick(b, EDGE.waveSpeed) * dt;
    w.life -= dt;
    if (w.life <= 0 || !deckHere(e, w.pos)) e.waves.splice(i, 1); // (a leaf that's up stops it)
  }
  for (let i = e.rings.length - 1; i >= 0; i--) {
    e.rings[i].r += EDGE.ringSpeed * dt;
    if (e.rings[i].r > EDGE.ringReach) e.rings.splice(i, 1);
  }
  const moved = b.mode === 'tipped' || b.mode === 'caught' || b.mode === 'hop' || (b.mode === 'intro' && e.cinematic) || (b.mode === 'slam' && e.stage === 1);
  if (!moved) {
    b.pos.y = e.floorY;
    clampTo(e, b.pos);
    keepOff(e, b.pos);
  }
  const ring = () => e.rings.push({ centre: { x: b.pos.x, y: e.floorY, z: b.pos.z }, r: 0.6, hit: false });

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      if (e.cinematic) {
        cinematic(b, e, ctx, out);
        break;
      }
      // Lands on the bridge from above while his bar fills
      face(b, ctx.feet);
      b.fade = 1;
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (EDGE.introTime - 0.4)));
      if (b.t >= EDGE.introTime) setMode(b, 'idle');
      break;
    case 'idle': {
      if (!e.raged && b.hp <= EDGE.hp / 2) {
        // Half health: he flares up
        e.raged = true;
        setMode(b, 'phase');
        break;
      }
      // On guard: circling you at his distance, blade up, keeping you in front
      face(b, ctx.feet, EDGE.turnRate, dt);
      const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z;
      const d = Math.hypot(dx, dz) || 1;
      const speed = pick(b, EDGE.walkSpeed);
      const radial = Math.max(-1, Math.min(1, (d - EDGE.keep) / 1.5)) * speed;
      const before = { ...b.pos };
      b.pos.x += ((dx / d) * radial + (-dz / d) * e.strafe * speed * 0.7) * dt;
      b.pos.z += ((dz / d) * radial + (dx / d) * e.strafe * speed * 0.7) * dt;
      clampTo(e, b.pos);
      e.strafeT -= dt;
      const stuck = Math.hypot(b.pos.x - before.x, b.pos.z - before.z) < speed * 0.3 * dt;
      if (e.strafeT <= 0 || stuck) {
        e.strafe = e.strafe === 1 ? -1 : 1;
        e.strafeT = 1.4 + ctx.rng() * 1.2;
      }
      if (b.t >= pick(b, EDGE.idleTime)) chooseNext(b, ctx);
      break;
    }
    case 'slash': {
      const warn = pick(b, EDGE.slashWarn);
      // Each cut of the combo: re-aims and steps in just before, sweeps for slashActive
      const k = b.t < warn ? -1 : Math.floor((b.t - warn) / EDGE.slashGap);
      const into = b.t - warn - k * EDGE.slashGap;
      if (b.t < slashDone(b)) {
        if (k < 0 || into > EDGE.slashActive) {
          face(b, ctx.feet, pick(b, EDGE.aimRate), dt);
          walk(b, ctx.feet, pick(b, EDGE.walkSpeed) * 1.6, 1.6, dt);
        }
        if (k >= 0 && k < e.combo) {
          if (k >= e.count) {
            e.count = k + 1;
            e.hitDone = false;
            out.slashStart = k;
          }
          if (into < EDGE.slashActive) {
            out.slashing = !e.hitDone;
            walk(b, ctx.feet, 3, 1.4, dt); // a step into the cut
          }
        }
      }
      if (b.t >= slashDone(b) + pick(b, EDGE.slashRecover)) setMode(b, 'idle');
      break;
    }
    case 'lunge': {
      const warn = pick(b, EDGE.lungeWarn);
      if (e.stage === 0) {
        // Crouched, the line lit: it follows you, then it stays
        if (b.t < warn - EDGE.lungeLock) {
          face(b, ctx.feet, 10, dt);
          e.from = { ...b.pos };
          e.to = lungeEnd(b, ctx.feet);
        }
        if (b.t >= warn) {
          e.stage = 1;
          e.hitDone = false;
          b.t = 0;
          face(b, e.to);
          out.lungeStart = { ...b.pos };
        }
      } else if (e.stage === 1) {
        const from = { ...b.pos };
        walk(b, e.to, EDGE.lungeSpeed, 0, dt);
        if (!e.hitDone) out.lunge = { from, to: { ...b.pos } };
        if (Math.hypot(e.to.x - b.pos.x, e.to.z - b.pos.z) < 0.05 || b.t > 1.5) {
          e.count++;
          if (e.count < e.combo) {
            // And back again, at once
            e.stage = 0;
            b.t = warn - EDGE.lungeAgain;
            e.from = { ...b.pos };
            e.to = lungeEnd(b, ctx.feet);
          } else {
            e.stage = 2;
            b.t = 0;
          }
        }
      } else if (b.t >= pick(b, EDGE.lungeRecover)) {
        setMode(b, 'idle');
      }
      break;
    }
    case 'wave': {
      const warn = pick(b, EDGE.waveWarn);
      if (b.t < warn) face(b, ctx.feet, pick(b, EDGE.aimRate), dt);
      if (b.t >= warn && b.t - dt < warn) {
        const n = pick(b, EDGE.waves);
        for (let i = 0; i < n; i++) {
          const a = b.yaw + (i - (n - 1) / 2) * EDGE.waveSpread;
          const dir = { x: -Math.sin(a), z: -Math.cos(a) };
          e.waves.push({ pos: { x: b.pos.x + dir.x * 1.2, y: e.floorY, z: b.pos.z + dir.z * 1.2 }, dir, life: EDGE.waveLife, hit: false, low: e.low });
        }
        out.waveAt = { x: b.pos.x - Math.sin(b.yaw) * 1.2, y: e.floorY, z: b.pos.z - Math.cos(b.yaw) * 1.2 };
        out.waveLow = e.low;
      }
      if (b.t >= warn + pick(b, EDGE.waveRecover)) setMode(b, 'idle');
      break;
    }
    case 'slam': {
      const air = pick(b, EDGE.slamAir);
      if (e.stage === 0) {
        face(b, ctx.feet, pick(b, EDGE.aimRate), dt);
        if (b.t >= EDGE.slamCrouch) {
          e.stage = 1;
          b.t = 0;
          e.from = { ...b.pos };
          e.to = { x: ctx.feet.x, y: e.floorY, z: ctx.feet.z };
          clampTo(e, e.to);
          keepOff(e, e.to);
          out.leapAt = { ...b.pos };
        }
      } else if (e.stage === 1) {
        if (b.t < air * EDGE.slamAim) {
          e.to = { x: ctx.feet.x, y: e.floorY, z: ctx.feet.z };
          clampTo(e, e.to);
        }
        keepOff(e, e.to);
        const k = Math.min(1, b.t / air);
        b.pos.x = e.from.x + (e.to.x - e.from.x) * k;
        b.pos.z = e.from.z + (e.to.z - e.from.z) * k;
        b.pos.y = e.floorY + 4 * EDGE.leapHeight * k * (1 - k);
        face(b, ctx.feet, pick(b, EDGE.aimRate), dt);
        if (k >= 1) {
          b.pos.y = e.floorY;
          e.stage = 2;
          b.t = 0;
          ring();
          out.slamAt = { ...b.pos };
        }
      } else if (b.t >= pick(b, EDGE.slamRecover)) {
        setMode(b, 'idle');
      }
      break;
    }
    case 'tipped': {
      // Down the leaf as it heaves up, scrabbling, into the gears at its hinge
      const l = e.leaves[e.trap];
      const k = Math.min(1, b.t / l.rise);
      const along = (e.hopFrom.z - l.hinge) * l.dir * (1 - k * k);
      b.pos = onLeafNow(l, { x: e.hopFrom.x, y: e.floorY, z: l.hinge + l.dir * along }, e.floorY);
      if (k >= 1) {
        b.pos = { x: e.hopFrom.x, y: e.floorY - 1.4, z: l.hinge + l.dir * 0.9 }; // (just out from the leaf's foot)
        b.hp = Math.max(0, b.hp - EDGE.gears);
        b.flash = 0.25;
        b.invuln = 0;
        out.caught = { at: { ...b.pos, y: e.floorY }, damage: EDGE.gears };
        e.waves = [];
        if (b.hp <= 0) {
          setMode(b, 'dying');
          break;
        }
        setMode(b, 'caught');
      }
      break;
    }
    case 'caught': {
      // In the gears: chewed, stuck, open; then he vaults out (before it comes down on him), out from under the
      // leaf and over the gap onto the other half; if that's up too, back over the leaf's foot
      const l = e.leaves[e.trap];
      face(b, ctx.feet, 2, dt);
      if (b.t >= pick(b, EDGE.caught) || l.state === 'lowering') {
        e.hopFrom = { ...b.pos };
        const across = { x: b.pos.x, y: e.floorY, z: l.tip + l.dir * 2.5 };
        e.hopTo = deckHere(e, across) ? across : { x: b.pos.x, y: e.floorY, z: l.hinge - l.dir * 2.2 };
        clampTo(e, e.hopTo);
        setMode(b, 'hop');
        e.count = 1; // (a vault: a ring when he lands)
        out.vaulted = { ...b.pos, y: e.floorY };
      }
      break;
    }
    case 'hop': {
      // A leap: clear of a leaf going up, or out of the gears
      const dist = Math.hypot(e.hopTo.x - e.hopFrom.x, e.hopTo.z - e.hopFrom.z);
      const k = Math.min(1, b.t / hopTime(dist));
      b.pos.x = e.hopFrom.x + (e.hopTo.x - e.hopFrom.x) * k;
      b.pos.z = e.hopFrom.z + (e.hopTo.z - e.hopFrom.z) * k;
      b.pos.y = e.hopFrom.y + (e.hopTo.y - e.hopFrom.y) * k + 4 * (1.4 + dist * 0.22) * k * (1 - k);
      face(b, ctx.feet, EDGE.turnRate, dt);
      if (k >= 1) {
        b.pos.y = e.floorY;
        if (e.count) ring();
        setMode(b, 'idle');
      }
      break;
    }
    case 'dazed':
      // Knocked back a step, blade flung wide
      if (b.t < 0.3) {
        b.pos.x += Math.sin(b.yaw) * 2.5 * dt;
        b.pos.z += Math.cos(b.yaw) * 2.5 * dt;
        clampTo(e, b.pos);
      }
      if (b.t >= pick(b, EDGE.dazedTime)) setMode(b, 'idle');
      break;
    case 'phase':
      // Flares up: plants his blade, and a ring rolls out
      face(b, ctx.feet, EDGE.turnRate, dt);
      if (b.t >= 0.9 && b.t - dt < 0.9) {
        ring();
        out.phased = { ...b.pos };
      }
      if (b.t >= EDGE.phaseTime) setMode(b, 'idle');
      break;
    case 'dying':
      e.waves = [];
      e.rings = [];
      if (b.pos.y < e.floorY) b.pos.y = Math.min(e.floorY, b.pos.y + dt * 3); // (up out of the gears)
      if (b.t >= EDGE.dyingTime) setMode(b, 'dead');
      break;
  }
  return out;
}
