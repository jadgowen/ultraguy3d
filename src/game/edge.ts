// EDGE, CULL's second lieutenant (docs/story.md): a duelling machine, whose blade is a sharpened edge of the
// world. He's cutting the city out of it, and he fights you at its heart: Grid Square, where the power comes in,
// at four pylons. He's the most robotic of them all: he calculates, he learns, and he runs on current. That's
// the trouble with him, and the way to beat him: too much of it shuts him down.
//
// The first half, DUEL PROTOCOL:
//  - guard: he keeps you in front of him, blade up, and shots from the front glance off. Hit him while he's open
//    (after an attack), from behind, or knock his guard aside with an Ultra Blast (he's braced for the next a while).
//  - the pylons: his blade conducts. Get him to put it in a live one (a lunge along a line with a pylon on it, a
//    combo or a slam too close to one) and the whole city goes through him: SHORTED, down on his knees, hurt and
//    wide open. That pylon's spent a while; there are three more.
//  - lunge: a line on the ground, through you; then he's along it. He learns: dodge the same way twice and his
//    next line leads you that way (it's always where it's painted: watch the line, not your habits).
//  - slash: a combo, sometimes with a feint. dash: closes a gap, with a cut on the end. wave: a crescent, held
//    high (slide) or low (jump). slam: a leap, and a ring to jump.
//  - grid: he plants himself and measures the square: lines light up right across it, evenly; then every one's a
//    blade. Stand between them.
//  - counter: shoot into his guard too much and he takes a stance; shoot him in it and he comes straight through
//    you. (Through a pylon, if there's one on the way.)
// At half health he shuts down, starts again without his limits, and cuts the horizon off: every building round
// the square goes, and the rim of it, and a cross through its middle, and you're on four islands over nothing.
// The second half, LIMITS REMOVED:
//  - he's worked the pylons out: his blade won't go near one. But he's cut their housings off, too, and there's a
//    breaker lit on top of each: shoot it, and a second later that whole island's live. Him on it, committed to
//    something: SHORTED. On guard he hops off it. You on it: be in the air when it goes, or somewhere else.
//  - siphon: he plugs himself into a pylon to mend. That's the best time there is to throw its breaker.
//  - bits: his back-fins come off and hunt you, one at a time, each along its own line. Shoot them out of the air,
//    or out of the ground where they stick. There's health in them.
//  - he lunges twice, his grids come both ways, his waves in threes, and his combos end in one.
// The first time (a cinematic): up on a roof over the square; down; the blade out of the air; the building he was
// standing on slides in half behind him; a salute.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';

/** Grid Square: half its width; the islands' outer edge once the rim's gone; half the cross between them; how
 *  far out the pylons are (x and z); how high the roof he starts on is. */
export const SQUARE = { half: 17, rim: 14, gap: 1.35, pylon: 8.6, perch: 13 };
/** What he cuts away at half health (groups in the level): the cross, the rim, the city round it. */
export const SQUARE_GROUPS = { cross: 'sqCross', rim: 'sqRim', city: 'sqCity', roof: 'sqRoof' };

export const EDGE = {
  hp: 96,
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
  idleTime: [0.9, 0.55],
  /** A shot this strong (an Ultra Blast) knocks his guard aside, and he staggers. */
  breakPower: 4,
  /** ...and having learned it, he's braced for the next one this long: it only glances. */
  brace: [11, 9],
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
  /** A feint: how often a slash starts with one, and the beat before the real cut after it. */
  feint: [0.3, 0.45],
  feintBeat: 0.42,
  lungeWarn: [0.8, 0.6],
  /** The line stops following you this long before he goes. */
  lungeLock: 0.32,
  lungeSpeed: 27,
  /** How far past you he goes, and the furthest he lunges at all. */
  lungeOver: 3,
  lungeMax: 20,
  /** You're caught this close to the line he runs along. */
  lungeWidth: 1.0,
  lungeDamage: 5,
  lungeRecover: [1.2, 0.95],
  lunges: [1, 2],
  /** How far ahead of you (to the side you keep dodging to) he aims, once he's read you. */
  readLead: 1.7,
  /** The warning for a lunge back, at half health. */
  lungeAgain: 0.55,
  /** Further off than this and he dashes in: the crouch, how fast, where he stops (short of you). */
  dashRange: 9,
  dashWarn: [0.36, 0.28],
  dashSpeed: 30,
  dashStop: 1.8,
  /** Shots glancing off his guard build this up; at `counterAt` he takes his counter stance (not again for
   *  `counterCool`). It holds `hold`; shot in it, he ripostes after `riposteWarn`; held off, he's open `open`. */
  counterAt: 4,
  counterCool: 7,
  counterHold: [1.6, 1.3],
  riposteWarn: 0.16,
  riposteSpeed: 30,
  counterOpen: 0.9,
  waveWarn: [0.6, 0.45],
  waveSpeed: [11, 13],
  /** The wave's width across, and the band of height it cuts through (feet above the floor): high or low. */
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
  phaseTime: 4.6,
  contactDamage: 4,
  dyingTime: 2.6,
  /** The pylons. A strike: his blade this near one (its middle) finds it. What the current does to him, and how
   *  long he's down [first half, second]; siphoning when it goes, this much more. Then it's spent this long. */
  pylon: { reach: 1.75, slash: 2.7, slam: 3.1, damage: [8, 7], down: [4, 3.4], siphonBonus: 4, spent: [13, 9] },
  /** Its breaker (second half): how big a target, how high; a warning this long; the island's live this long;
   *  what it does to you, on the ground there. */
  breaker: { radius: 0.85, y: 4.7, warn: 1, live: 0.45, damage: 5 },
  /** The grid: lines this far apart, a warning, how long they cut; the second set, the other way (second half),
   *  this much later. How near one is on it. */
  grid: { space: 5, warn: [1.05, 0.95], cut: 0.25, again: 0.85, half: 0.55, damage: 4, recover: [1.3, 1.1] },
  /** His bits: how many; between them; each aims (its line stops following you `lock` before it goes), flies,
   *  sticks where it lands, goes. What it takes to break one. */
  bits: { count: 4, throwTime: 0.9, gap: 0.65, aim: 0.95, lock: 0.3, speed: 30, stuck: 2.4, radius: 0.55, hit: 0.75, damage: 3, hp: 1, high: 3.6, cool: 13 },
  /** Mending himself at a pylon: how long, how much a second, how often. */
  siphon: { time: 3.6, heal: 1.8, cool: 15, start: 0.7 },
  vaultTime: 0.7,
  /** Half health: down; up again; the cut that takes the horizon off. */
  shift: { up: 1.5, cut: 2.6 },
  /** The first time: he leaps off the roof (from, to); draws; the roof slides off behind him; salutes. */
  cine: { end: 11, leap: [2.6, 3.8], draw: [4.4, 6.2], slice: 6.8, salute: 8.6 },
};

/** One of the square's pylons, and the island it's on (0..3). */
export interface Pylon {
  /** Its foot. */
  at: Vec3;
  /** Its breaker, on top. */
  breaker: Vec3;
  state: 'live' | 'armed' | 'zap' | 'spent';
  t: number;
}

/** One of the grid's lines: across the square along `axis`, `at` (its x or z); `t`: its clock (it cuts at warn). */
export interface GridLine {
  axis: 'x' | 'z';
  at: number;
  t: number;
  warn: number;
  hit: boolean;
}

/** One of his back-fins, off hunting. */
export interface Bit {
  state: 'wait' | 'aim' | 'fly' | 'stuck' | 'gone' | 'broken';
  t: number;
  hp: number;
  pos: Vec3;
  /** Where it's going (on the ground). */
  to: Vec3;
  hit: boolean;
  drop: boolean;
}

export interface EdgeWave {
  /** Its middle, at floor height. */
  pos: Vec3;
  dir: { x: number; z: number };
  life: number;
  hit: boolean;
  /** Low (jump it), or high (slide under it, or jump). */
  low: boolean;
}

export interface EdgeRing {
  /** Where he landed, at floor height. */
  centre: Vec3;
  r: number;
  hit: boolean;
}

export interface EdgeState {
  waves: EdgeWave[];
  rings: EdgeRing[];
  lines: GridLine[];
  bits: Bit[];
  pylons: Pylon[];
  /** Cuts (or lunges) in this attack, and which one he's on. */
  combo: number;
  count: number;
  /** The part of the attack he's in: 0 winding up, 1 attacking, 2 recovering. */
  stage: number;
  /** This cut (lunge, landing) has already hit you. */
  hitDone: boolean;
  /** The wave he's winding up is low. */
  low: boolean;
  /** This slash starts with a feint (and has it been done). */
  feint: boolean;
  feinted: boolean;
  /** Shots that glanced off his guard lately (his counter), and how long till he can counter again. */
  pressure: number;
  counterCool: number;
  /** Braced against an Ultra Blast, this much longer. */
  braced: number;
  /** Shot in his counter stance: the riposte's coming. */
  riposte: boolean;
  /** What he's learned of you: which side of his line you dodge to (-1 .. 1, + his right), and whether the line
   *  he's painting now leads you. */
  read: number;
  leading: boolean;
  bitCool: number;
  siphonCool: number;
  /** The pylon he's at (siphoning, or shorted by). */
  plug: number;
  /** A lunge's line (a dash's, a riposte's), or a leap's take-off and landing. */
  from: Vec3;
  to: Vec3;
  /** Which way he's circling you, and when he'll change. */
  strafe: 1 | -1;
  strafeT: number;
  /** His limits are off (half health); and the square's been cut. */
  raged: boolean;
  split: boolean;
  /** His guard was knocked aside (an Ultra Blast), this step. */
  broke: boolean;
  /** The square: its middle, its floor, how far out he goes. */
  mid: Vec3;
  floorY: number;
  min: { x: number; z: number };
  max: { x: number; z: number };
  /** A leap (off a live island, up from being shorted): from, to. */
  hopFrom: Vec3;
  hopTo: Vec3;
  /** Where he stands, up on the roof, for the cinematic (the first time). */
  perch: Vec3 | null;
  cinematic: boolean;
  /** A breaker thrown since the last step (reported then), and whether he hopped off its island. */
  thrown: number;
  evadePending: boolean;
}

export interface EdgeOut {
  /** A cut of the combo starts (0, 1, 2), and whether one is cutting this step. */
  slashStart: number | null;
  slashing: boolean;
  /** He feints. */
  feint: Vec3 | null;
  /** A lunge (a riposte) starts; the stretch he covered this step (the sim checks if you're on it). */
  lungeStart: Vec3 | null;
  lunge: { from: Vec3; to: Vec3 } | null;
  /** He's read you: this line leads you. */
  read: Vec3 | null;
  /** A dash in starts. */
  dashAt: Vec3 | null;
  /** He takes his counter stance; he ripostes. */
  counter: Vec3 | null;
  riposte: Vec3 | null;
  /** Waves flung (where from, and whether low). */
  waveAt: Vec3 | null;
  waveLow: boolean;
  /** He leaps; he lands (and the ring goes out). */
  leapAt: Vec3 | null;
  slamAt: Vec3 | null;
  /** The grid lights up; a set of its lines cuts. */
  gridAt: Vec3 | null;
  gridCut: boolean;
  /** His bits go up; one flies (from). */
  bitsAt: Vec3 | null;
  bitFly: Vec3 | null;
  /** He plugs in; he's done (or stopped). */
  siphonAt: Vec3 | null;
  /** His guard was knocked aside. */
  broke: Vec3 | null;
  /** Half health: he goes down; he's back up; and cuts the horizon off. */
  downAt: Vec3 | null;
  phased: Vec3 | null;
  split: boolean;
  /** A breaker thrown (which pylon); an island gone live (the sim checks you); a pylon live again. */
  armed: number | null;
  zapped: number | null;
  live: number | null;
  /** The current went through him: where, what it did, which pylon. */
  shorted: { at: Vec3; damage: number; pylon: number } | null;
  /** He hopped off an island about to go; he's up again after being shorted. */
  evaded: Vec3 | null;
  rebooted: Vec3 | null;
  /** The cinematic: the roof he was on slides off. */
  sliced: boolean;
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
  const mid = spawn.square ?? spawn.pos;
  const y = mid.y, p = SQUARE.pylon, far = SQUARE.half - 0.9;
  return {
    waves: [], rings: [], lines: [], bits: [],
    pylons: [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => ({
      at: { x: mid.x + sx * p, y, z: mid.z + sz * p },
      breaker: { x: mid.x + sx * p, y: y + EDGE.breaker.y, z: mid.z + sz * p },
      state: 'live' as const, t: 0,
    })),
    combo: 0, count: 0, stage: 0, hitDone: false, low: false, feint: false, feinted: false,
    pressure: 0, counterCool: 0, braced: 0, riposte: false, read: 0, leading: false, bitCool: 0, siphonCool: 4, plug: -1,
    from: { ...spawn.pos }, to: { ...spawn.pos }, strafe: 1, strafeT: 2, raged: false, split: false, broke: false, mid: { ...mid }, floorY: y,
    min: { x: mid.x - far, z: mid.z - far },
    max: { x: mid.x + far, z: mid.z + far },
    hopFrom: { ...spawn.pos },
    hopTo: { ...spawn.pos },
    perch: spawn.perches?.[0] ? { ...spawn.perches[0] } : null,
    cinematic: false,
    thrown: -1,
    evadePending: false,
  };
}

/** Which island (its pylon's number) a point's over (-1: the cross between them, or off them all). */
export function islandOf(e: EdgeState, p: { x: number; z: number }): number {
  const x = p.x - e.mid.x, z = p.z - e.mid.z;
  if (Math.abs(x) < SQUARE.gap || Math.abs(z) < SQUARE.gap || Math.abs(x) > SQUARE.rim + 0.4 || Math.abs(z) > SQUARE.rim + 0.4) return -1;
  return (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0);
}

/** The middle of an island (a little in from its pylon). */
export function islandMid(e: EdgeState, i: number): Vec3 {
  const d = 5.2;
  return { x: e.mid.x + (i % 2 ? d : -d), y: e.floorY, z: e.mid.z + (i > 1 ? d : -d) };
}

/** Its breaker's lit: a shot throws it. (His own doing: they're shut in till he cuts them open.) */
export const breakerReady = (e: EdgeState, i: number): boolean => e.split && e.pylons[i].state === 'live';
/** The islands' power is on now. */
export const islandLive = (e: EdgeState, i: number): boolean => i >= 0 && e.pylons[i].state === 'zap';

export const edgeCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + EDGE.centreY, z: b.pos.z });

export const edgeTangible = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';

/** When the last cut of a slash combo is done. */
const slashDone = (b: Boss) => pick(b, EDGE.slashWarn) + (b.edge!.combo - 1) * EDGE.slashGap + EDGE.slashActive;

/** Open: recovering from an attack (or staggered, or shorted, or plugged in). Hits land from any side. */
export function edgeOpen(b: Boss): boolean {
  const e = b.edge!;
  switch (b.mode) {
    case 'slash': return b.t > slashDone(b);
    case 'wave': return b.t > pick(b, EDGE.waveWarn);
    case 'lunge':
    case 'slam':
    case 'grid':
    case 'counter': return e.stage === 2;
    case 'bits': return b.t > EDGE.bits.throwTime * 0.6;
    case 'siphon': return e.stage === 1;
    case 'dazed':
    case 'caught': return true;
    default: return false;
  }
}

/** Winding up an attack (he can be knocked out of it), or in his counter stance. */
export function edgeWinding(b: Boss): boolean {
  switch (b.mode) {
    case 'slash': return b.t < pick(b, EDGE.slashWarn);
    case 'wave': return b.t < pick(b, EDGE.waveWarn);
    case 'lunge':
    case 'slam':
    case 'dash':
    case 'grid':
    case 'counter': return b.edge!.stage === 0;
    default: return false;
  }
}

/** Does his guard stop a hit landing at `at`? (From the front, unless he's open; from anywhere as he flares
 *  up or in his counter stance.) */
export function edgeGuards(b: Boss, at: Vec3): boolean {
  if (b.mode === 'phase') return true;
  if (b.mode === 'counter' && b.edge!.stage === 0) return true;
  if (edgeOpen(b)) return false;
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  const dx = at.x - b.pos.x, dz = at.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return false;
  return (dx * fx + dz * fz) / d > Math.cos(EDGE.guardAngle);
}

/**
 * A hit his guard stopped: strong enough (an Ultra Blast), on guard, winding up or in his stance, it knocks
 * the guard aside and he staggers, open. Returns whether it did.
 */
export function edgeBreak(b: Boss, power: number): boolean {
  if (power < EDGE.breakPower || b.mode === 'phase') return false;
  if (b.mode !== 'idle' && !edgeWinding(b)) return false;
  if (b.edge!.braced > 0) return false;
  setMode(b, 'dazed');
  b.edge!.broke = true;
  b.edge!.braced = pick(b, EDGE.brace);
  b.edge!.lines = [];
  return true;
}

/** A shot glanced off his guard: it builds toward his counter; in his stance, it sets off the riposte. */
export function edgeParried(b: Boss): void {
  const e = b.edge;
  if (!e) return;
  if (b.mode === 'counter' && e.stage === 0) {
    e.riposte = true;
    return;
  }
  e.pressure += 1;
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

/** The band of height a wave cuts through, feet above the floor. */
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

/** Kept on the square. */
function clampTo(e: EdgeState, p: Vec3): void {
  p.x = Math.max(e.min.x, Math.min(e.max.x, p.x));
  p.z = Math.max(e.min.z, Math.min(e.max.z, p.z));
}

/** How long a leap of this length takes him. */
export const hopTime = (dist: number): number => EDGE.vaultTime + dist * 0.04;

/** Walking about, he keeps off the pylons. */
function offPylons(e: EdgeState, p: Vec3, room = 1.7): void {
  for (const k of e.pylons) {
    const dx = p.x - k.at.x, dz = p.z - k.at.z, d = Math.hypot(dx, dz);
    if (d >= room) continue;
    const ux = d > 0.01 ? dx / d : 1, uz = d > 0.01 ? dz / d : 0;
    p.x = k.at.x + ux * room;
    p.z = k.at.z + uz * room;
  }
}

/** On guard (or in the air): he'd see it coming. Anything else, he's committed. */
const onGuard = (b: Boss) => b.mode === 'idle' || b.mode === 'phase' || b.mode === 'hop' || (b.mode === 'counter' && b.edge!.stage === 0) || (b.mode === 'slam' && b.edge!.stage === 1);

/** An island he could go to instead of `not` (not one about to go), nearest you if `near`. */
function otherIsland(e: EdgeState, not: number, from: Vec3): Vec3 {
  let best = islandMid(e, (not + 1) % 4), bestD = Infinity;
  for (let i = 0; i < 4; i++) {
    if (i === not || e.pylons[i].state === 'armed' || e.pylons[i].state === 'zap') continue;
    const m = islandMid(e, i), d = Math.hypot(m.x - from.x, m.z - from.z);
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  return best;
}

/**
 * You shot a breaker: a moment, and its island's live. On guard on it, he's off it at once. Returns whether it
 * was lit to be thrown.
 */
export function throwBreaker(b: Boss, i: number): boolean {
  const e = b.edge;
  if (!e || !breakerReady(e, i) || !edgeTangible(b)) return false;
  e.pylons[i].state = 'armed';
  e.pylons[i].t = 0;
  e.thrown = i;
  if (islandOf(e, b.pos) === i && (b.mode === 'idle' || (b.mode === 'counter' && e.stage === 0))) {
    e.hopFrom = { ...b.pos };
    e.hopTo = otherIsland(e, i, b.pos);
    setMode(b, 'hop');
    e.evadePending = true;
  }
  return true;
}

/** The current goes through him: hurt, down on his knees, wide open. */
function short(b: Boss, e: EdgeState, i: number, out: EdgeOut, bonus = 0): void {
  const P = EDGE.pylon;
  const damage = pick(b, P.damage) + bonus;
  b.hp = Math.max(0, b.hp - damage);
  // (The first half ends with him starting again, not with him finished)
  if (!e.raged) b.hp = Math.max(1, b.hp);
  b.flash = 0.25;
  b.invuln = 0;
  b.pos.y = e.floorY;
  e.plug = i;
  e.waves = [];
  e.lines = [];
  out.shorted = { at: { ...b.pos }, damage, pylon: i };
  setMode(b, b.hp <= 0 ? 'dying' : 'caught');
}

/** First half: his blade in a live pylon (within `reach` of `at`)? Then it's his own doing. */
function strikes(b: Boss, e: EdgeState, at: Vec3, reach: number, out: EdgeOut): boolean {
  if (e.split) return false;
  const i = e.pylons.findIndex((k) => k.state === 'live' && Math.hypot(k.at.x - at.x, k.at.z - at.z) < reach);
  if (i < 0) return false;
  e.pylons[i].state = 'spent';
  e.pylons[i].t = 0;
  short(b, e, i, out);
  return true;
}

function stepPylons(b: Boss, e: EdgeState, dt: number, out: EdgeOut): void {
  const B = EDGE.breaker;
  e.pylons.forEach((k, i) => {
    k.t += dt;
    if (k.state === 'armed' && k.t >= B.warn) {
      k.state = 'zap';
      k.t = 0;
      out.zapped = i;
    } else if (k.state === 'zap') {
      if (k.t >= B.live) {
        k.state = 'spent';
        k.t = 0;
      }
    } else if (k.state === 'spent' && k.t >= pick(b, EDGE.pylon.spent)) {
      k.state = 'live';
      k.t = 0;
      out.live = i;
    }
    // Him on it, and his mind on something else
    if (k.state === 'zap' && islandOf(e, b.pos) === i && edgeTangible(b) && !onGuard(b) && b.mode !== 'caught') short(b, e, i, out, b.mode === 'siphon' ? EDGE.pylon.siphonBonus : 0);
  });
}

/** Where a lunge from `from` at `feet` would end: past them, on the square; short of a pylon once he knows better. */
function lungeEnd(e: EdgeState, from: Vec3, feet: Vec3, over = EDGE.lungeOver): Vec3 {
  const dx = feet.x - from.x, dz = feet.z - from.z;
  const d = Math.hypot(dx, dz) || 1;
  let k = Math.min(EDGE.lungeMax, d + over);
  const ux = dx / d, uz = dz / d;
  if (ux > 1e-6) k = Math.min(k, (e.max.x - from.x) / ux);
  if (ux < -1e-6) k = Math.min(k, (e.min.x - from.x) / ux);
  if (uz > 1e-6) k = Math.min(k, (e.max.z - from.z) / uz);
  if (uz < -1e-6) k = Math.min(k, (e.min.z - from.z) / uz);
  for (const p of e.pylons) {
    const px = p.at.x - from.x, pz = p.at.z - from.z, on = px * ux + pz * uz, off = Math.abs(px * uz - pz * ux);
    // (First half: a live one stops him where his blade goes in. A dark one, or any of them once he's worked them
    // out, he pulls up short of)
    if (off < 1.3 && on > 0 && (e.split || p.state !== 'live')) k = Math.min(k, Math.max(0, on - 1.8));
  }
  k = Math.max(0, k);
  return { x: from.x + ux * k, y: e.floorY, z: from.z + uz * k };
}

/** Where he aims a lunge: at you, or (he's read you) to the side you keep going to. */
function lungeAim(e: EdgeState, from: Vec3, feet: Vec3): Vec3 {
  if (!e.leading) return feet;
  const dx = feet.x - from.x, dz = feet.z - from.z, d = Math.hypot(dx, dz) || 1;
  const s = Math.sign(e.read) * EDGE.readLead;
  return { x: feet.x - (dz / d) * s, y: feet.y, z: feet.z + (dx / d) * s };
}

/** After a lunge: which side of its line did you go? Twice the same way and he'll be waiting there. */
function learn(e: EdgeState, feet: Vec3): void {
  const dx = e.to.x - e.from.x, dz = e.to.z - e.from.z, d = Math.hypot(dx, dz) || 1;
  const side = ((feet.x - e.from.x) * -dz + (feet.z - e.from.z) * dx) / d;
  if (e.leading) {
    e.read = 0; // (he's played it; he starts again)
    e.leading = false;
  } else if (Math.abs(side) > EDGE.lungeWidth * 0.8 && Math.abs(side) < 7) e.read = Math.max(-1, Math.min(1, e.read + Math.sign(side) * 0.5));
}

/** Lines across the square, evenly, one of them through you. */
function lightGrid(e: EdgeState, feet: Vec3, axis: 'x' | 'z', warn: number): void {
  const G = EDGE.grid, lo = e.min[axis] - 1, hi = e.max[axis] + 1;
  const you = feet[axis];
  for (let at = you - Math.floor((you - lo) / G.space) * G.space; at <= hi; at += G.space) e.lines.push({ axis, at, t: 0, warn, hit: false });
}

/** Is this line cutting now? */
export const lineCuts = (l: GridLine): boolean => l.t >= l.warn && l.t < l.warn + EDGE.grid.cut;
/** Does it catch you? */
export const lineHits = (l: GridLine, feet: Vec3): boolean => lineCuts(l) && !l.hit && Math.abs(feet[l.axis] - l.at) < EDGE.grid.half;

/** One of his bits took a shot. Returns whether that broke it. */
export function hitBit(k: Bit, damage: number): boolean {
  if (k.state !== 'aim' && k.state !== 'fly' && k.state !== 'stuck') return false;
  k.hp -= damage;
  if (k.hp > 0) return false;
  k.state = 'broken';
  k.t = 0;
  return true;
}

function stepBits(b: Boss, e: EdgeState, dt: number, ctx: BossContext, out: EdgeOut): void {
  const B = EDGE.bits;
  e.bits.forEach((k, i) => {
    k.t += dt;
    switch (k.state) {
      case 'wait': {
        // Up over his shoulders, fanned out
        const a = b.yaw + (i - 1.5) * 0.7;
        const h = Math.min(1, (k.t + 0.5) * 2);
        k.pos = { x: b.pos.x + Math.cos(a) * (i < 2 ? -1 : 1) * 1.1, y: b.pos.y + 1.6 + h * (B.high - 1.6), z: b.pos.z - Math.sin(a) * (i < 2 ? -1 : 1) * 1.1 };
        if (k.t >= B.throwTime + i * B.gap) {
          k.state = 'aim';
          k.t = 0;
        }
        break;
      }
      case 'aim':
        if (k.t < B.aim - B.lock) k.to = { x: ctx.feet.x, y: e.floorY, z: ctx.feet.z };
        if (k.t >= B.aim) {
          k.state = 'fly';
          k.t = 0;
          out.bitFly = { ...k.pos };
        }
        break;
      case 'fly': {
        const dx = k.to.x - k.pos.x, dy = k.to.y + 0.5 - k.pos.y, dz = k.to.z - k.pos.z, d = Math.hypot(dx, dy, dz), step = B.speed * dt;
        if (d <= step) {
          k.pos = { x: k.to.x, y: k.to.y + 0.5, z: k.to.z };
          k.state = 'stuck';
          k.t = 0;
        } else k.pos = { x: k.pos.x + (dx / d) * step, y: k.pos.y + (dy / d) * step, z: k.pos.z + (dz / d) * step };
        break;
      }
      case 'stuck':
        if (k.t >= B.stuck) k.state = 'gone';
        break;
    }
  });
}

/** Does a flying bit catch you (your chest)? */
export const bitHits = (k: Bit, chest: Vec3): boolean => k.state === 'fly' && !k.hit && Math.hypot(k.pos.x - chest.x, (k.pos.y - chest.y) * 0.7, k.pos.z - chest.z) < EDGE.bits.hit;

function chooseNext(b: Boss, ctx: BossContext): void {
  const e = b.edge!;
  const d = Math.hypot(ctx.feet.x - b.pos.x, ctx.feet.z - b.pos.z);
  // You've been shooting into his guard: he takes his stance
  if (e.pressure >= EDGE.counterAt && e.counterCool <= 0) {
    setMode(b, 'counter');
    e.pressure = 0;
    e.riposte = false;
    e.counterCool = EDGE.counterCool;
    return;
  }
  if (e.split) {
    // His limits off: his bits when he's got them, and mending himself when he needs it
    if (e.bitCool <= 0 && b.last !== 'siphon') {
      setMode(b, 'bits');
      return;
    }
    const at = e.pylons.findIndex((k, i) => k.state === 'live' && i !== islandOf(e, ctx.feet));
    if (e.siphonCool <= 0 && b.hp < EDGE.hp * 0.45 && at >= 0) {
      e.plug = at;
      const k = e.pylons[at].at;
      // The near side of it, toward the middle
      e.hopFrom = { ...b.pos };
      e.hopTo = { x: k.x + Math.sign(e.mid.x - k.x) * 1.5, y: e.floorY, z: k.z + Math.sign(e.mid.z - k.z) * 1.5 };
      setMode(b, 'siphon');
      return;
    }
  }
  // Standing off: he closes the gap
  if (d > EDGE.dashRange && b.last !== 'dash' && ctx.rng() < 0.45) {
    setMode(b, 'dash');
    return;
  }
  const choose = (): BossMode => {
    const r = ctx.rng();
    if (d < EDGE.slashReach + 0.4) return r < 0.62 ? 'slash' : r < 0.8 ? 'lunge' : 'slam';
    return r < 0.4 ? 'lunge' : r < 0.6 ? 'grid' : r < 0.8 ? 'wave' : 'slam';
  };
  let next = choose();
  if (next === b.last) next = choose(); // not the same thing again, if he can help it
  setMode(b, next);
  if (next === 'slash') {
    e.combo = pick(b, EDGE.slashes);
    e.feint = ctx.rng() < pick(b, EDGE.feint);
    e.feinted = false;
  }
  if (next === 'lunge') {
    e.combo = pick(b, EDGE.lunges);
    e.leading = Math.abs(e.read) >= 1;
    e.from = { ...b.pos };
    e.to = lungeEnd(e, b.pos, lungeAim(e, b.pos, ctx.feet));
  }
  if (next === 'wave') e.low = ctx.rng() < 0.5;
}

/** The first time: down off a roof, his blade drawn out of the air, the roof sliding off behind him, a salute. */
function cinematic(b: Boss, e: EdgeState, dt: number, ctx: BossContext, out: EdgeOut): void {
  const C = EDGE.cine;
  const t = b.t;
  b.fade = 1;
  b.introFill = Math.max(0, Math.min(1, (t - C.draw[0]) / (C.salute - C.draw[0])));
  const land = { ...b.spawn, y: e.floorY };
  const perch = e.perch ?? land;
  if (t < C.leap[0]) {
    // Up on the roof, looking down at you
    b.pos = { ...perch };
    face(b, ctx.feet);
  } else if (t < C.leap[1]) {
    const k = (t - C.leap[0]) / (C.leap[1] - C.leap[0]);
    b.pos = {
      x: perch.x + (land.x - perch.x) * k,
      y: perch.y + (land.y - perch.y) * k + 4 * 3 * k * (1 - k),
      z: perch.z + (land.z - perch.z) * k,
    };
    face(b, ctx.feet);
  } else {
    if (b.pos.y !== e.floorY) {
      b.pos = { ...land };
      e.rings.push({ centre: { ...land }, r: 0.6, hit: true }); // (for show: it's spent)
      out.slamAt = { ...land };
    }
    face(b, ctx.feet);
  }
  // Where he was standing slides off, behind him, and he doesn't so much as look
  if (t >= C.slice && t - dt < C.slice) out.sliced = true;
  if (t >= C.end) {
    e.cinematic = false;
    setMode(b, 'idle');
  }
}

export function stepEdge(b: Boss, dt: number, ctx: BossContext): EdgeOut {
  const e = b.edge!;
  const out: EdgeOut = {
    slashStart: null, slashing: false, feint: null, lungeStart: null, lunge: null, read: null, dashAt: null, counter: null, riposte: null,
    waveAt: null, waveLow: false, leapAt: null, slamAt: null, gridAt: null, gridCut: false, bitsAt: null, bitFly: null, siphonAt: null,
    broke: null, downAt: null, phased: null, split: false, armed: null, zapped: null, live: null, shorted: null, evaded: null, rebooted: null, sliced: false,
  };
  if (e.thrown >= 0) {
    out.armed = e.thrown;
    e.thrown = -1;
  }
  if (e.evadePending) {
    out.evaded = { ...b.pos };
    e.evadePending = false;
  }
  stepPylons(b, e, dt, out);
  stepBits(b, e, dt, ctx, out);
  e.bitCool = Math.max(0, e.bitCool - dt);
  e.siphonCool = Math.max(0, e.siphonCool - dt);
  for (let i = e.lines.length - 1; i >= 0; i--) {
    const l = e.lines[i], was = l.t;
    l.t += dt;
    if (was < l.warn && l.t >= l.warn) out.gridCut = true;
    if (l.t > l.warn + EDGE.grid.cut) e.lines.splice(i, 1);
  }
  if (e.broke) {
    out.broke = { ...b.pos };
    e.broke = false;
  }
  e.counterCool = Math.max(0, e.counterCool - dt);
  e.braced = Math.max(0, e.braced - dt);
  // Waves fly on, rings roll out, whatever he's doing
  for (let i = e.waves.length - 1; i >= 0; i--) {
    const w = e.waves[i];
    w.pos.x += w.dir.x * pick(b, EDGE.waveSpeed) * dt;
    w.pos.z += w.dir.z * pick(b, EDGE.waveSpeed) * dt;
    w.life -= dt;
    if (w.life <= 0) e.waves.splice(i, 1);
  }
  for (let i = e.rings.length - 1; i >= 0; i--) {
    e.rings[i].r += EDGE.ringSpeed * dt;
    if (e.rings[i].r > EDGE.ringReach) e.rings.splice(i, 1);
  }
  const moved = b.mode === 'hop' || (b.mode === 'intro' && e.cinematic) || (b.mode === 'slam' && e.stage === 1);
  if (!moved && !(b.mode === 'siphon' && e.stage === 0)) {
    b.pos.y = e.floorY;
    clampTo(e, b.pos);
  }
  const ring = () => e.rings.push({ centre: { x: b.pos.x, y: e.floorY, z: b.pos.z }, r: 0.6, hit: false });

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      if (e.cinematic) {
        cinematic(b, e, dt, ctx, out);
        break;
      }
      // On his feet, facing you, while his bar fills
      face(b, ctx.feet);
      b.fade = 1;
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (EDGE.introTime - 0.4)));
      if (b.t >= EDGE.introTime) setMode(b, 'idle');
      break;
    case 'idle': {
      if (!e.raged && b.hp <= EDGE.hp / 2) {
        // Half health: down he goes
        e.raged = true;
        e.lines = [];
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
      offPylons(e, b.pos);
      clampTo(e, b.pos);
      e.strafeT -= dt;
      const stuck = Math.hypot(b.pos.x - before.x, b.pos.z - before.z) < speed * 0.3 * dt;
      if (e.strafeT <= 0 || stuck) {
        e.strafe = e.strafe === 1 ? -1 : 1;
        e.strafeT = 1.4 + ctx.rng() * 1.2;
      }
      if (b.t >= pick(b, EDGE.idleTime) || (e.pressure >= EDGE.counterAt && e.counterCool <= 0)) chooseNext(b, ctx);
      break;
    }
    case 'slash': {
      const warn = pick(b, EDGE.slashWarn);
      // A feint: the flash of a cut, pulled back, and the real one a beat later
      if (e.feint && !e.feinted && b.t >= warn) {
        e.feinted = true;
        out.feint = { ...b.pos };
        b.t = warn - EDGE.feintBeat;
      }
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
            // Half health: the last cut of a combo flings a low wave on
            if (e.raged && k === e.combo - 1 && e.combo > 1) {
              const dir = { x: -Math.sin(b.yaw), z: -Math.cos(b.yaw) };
              e.waves.push({ pos: { x: b.pos.x + dir.x * 1.2, y: e.floorY, z: b.pos.z + dir.z * 1.2 }, dir, life: EDGE.waveLife, hit: false, low: true });
              out.waveAt = { x: b.pos.x + dir.x * 1.2, y: e.floorY, z: b.pos.z + dir.z * 1.2 };
              out.waveLow = true;
            }
          }
          if (into < EDGE.slashActive) {
            out.slashing = !e.hitDone;
            walk(b, ctx.feet, 3, 1.4, dt); // a step into the cut
            // Too near a pylon, and his blade's in it
            const tip = { x: b.pos.x - Math.sin(b.yaw) * 1.3, y: 0, z: b.pos.z - Math.cos(b.yaw) * 1.3 };
            if (strikes(b, e, tip, EDGE.pylon.slash - 1, out)) break;
          }
        }
      }
      if (b.t >= slashDone(b) + pick(b, EDGE.slashRecover)) setMode(b, 'idle');
      break;
    }
    case 'dash': {
      if (e.stage === 0) {
        // A short crouch, his eyes on you
        face(b, ctx.feet, 12, dt);
        if (b.t >= pick(b, EDGE.dashWarn)) {
          e.stage = 1;
          b.t = 0;
          e.from = { ...b.pos };
          const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
          e.to = { x: ctx.feet.x - (dx / d) * EDGE.dashStop, y: e.floorY, z: ctx.feet.z - (dz / d) * EDGE.dashStop };
          clampTo(e, e.to);
          out.dashAt = { ...b.pos };
        }
      } else {
        walk(b, e.to, EDGE.dashSpeed, 0, dt);
        if (Math.hypot(e.to.x - b.pos.x, e.to.z - b.pos.z) < 0.05 || b.t > 0.8) {
          // ...and a cut, straight away
          setMode(b, 'slash');
          e.combo = 1;
          e.feint = false;
          b.t = pick(b, EDGE.slashWarn) - 0.14;
          face(b, ctx.feet);
        }
      }
      break;
    }
    case 'counter': {
      if (e.stage === 0) {
        // The stance: blade level, glowing, quite still
        if (b.t < 1 / 120 + 1e-9) out.counter = { ...b.pos };
        face(b, ctx.feet, EDGE.turnRate, dt);
        if (e.riposte) {
          // Shot in it: straight through you
          e.stage = 1;
          b.t = 0;
          e.riposte = false;
          e.from = { ...b.pos };
          e.to = lungeEnd(e, b.pos, ctx.feet);
          e.hitDone = false;
          out.riposte = { ...b.pos };
        } else if (b.t >= pick(b, EDGE.counterHold)) {
          // Held off: he gives it up, open a moment
          e.stage = 2;
          b.t = 0;
        }
      } else if (e.stage === 1) {
        if (b.t >= EDGE.riposteWarn) {
          const from = { ...b.pos };
          face(b, e.to);
          walk(b, e.to, EDGE.riposteSpeed, 0, dt);
          if (strikes(b, e, b.pos, EDGE.pylon.reach, out)) break;
          if (!e.hitDone) out.lunge = { from, to: { ...b.pos } };
          if (Math.hypot(e.to.x - b.pos.x, e.to.z - b.pos.z) < 0.05 || b.t > 1.2) setMode(b, 'idle');
        }
      } else if (b.t >= EDGE.counterOpen) {
        setMode(b, 'idle');
      }
      break;
    }
    case 'lunge': {
      const warn = pick(b, EDGE.lungeWarn);
      if (e.stage === 0) {
        // Crouched, the line lit: it follows you, then it stays
        if (b.t < warn - EDGE.lungeLock) {
          face(b, ctx.feet, 10, dt);
          e.from = { ...b.pos };
          e.to = lungeEnd(e, b.pos, lungeAim(e, b.pos, ctx.feet));
          if (e.leading && b.t < 1 / 120 + 1e-9) out.read = { ...b.pos };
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
        if (strikes(b, e, b.pos, EDGE.pylon.reach, out)) break;
        if (!e.hitDone) out.lunge = { from, to: { ...b.pos } };
        if (Math.hypot(e.to.x - b.pos.x, e.to.z - b.pos.z) < 0.05 || b.t > 1.5) {
          e.count++;
          learn(e, ctx.feet);
          if (e.count < e.combo) {
            // And back again, at once
            e.stage = 0;
            b.t = warn - EDGE.lungeAgain;
            e.from = { ...b.pos };
            e.to = lungeEnd(e, b.pos, ctx.feet);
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
          out.leapAt = { ...b.pos };
        }
      } else if (e.stage === 1) {
        if (b.t < air * EDGE.slamAim) {
          e.to = { x: ctx.feet.x, y: e.floorY, z: ctx.feet.z };
          clampTo(e, e.to);
        }
        // (Second half: not onto an island that's about to go, and never on top of a pylon)
        if (e.split) offPylons(e, e.to);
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
          strikes(b, e, b.pos, EDGE.pylon.slam, out);
        }
      } else if (b.t >= pick(b, EDGE.slamRecover)) {
        setMode(b, 'idle');
      }
      break;
    }
    case 'grid': {
      // Plants himself and measures: lines right across the square, then every one's a blade
      const G = EDGE.grid, warn = pick(b, G.warn);
      if (e.stage === 0) {
        if (b.t < 1 / 120 + 1e-9) {
          lightGrid(e, ctx.feet, Math.abs(ctx.feet.x - b.pos.x) < Math.abs(ctx.feet.z - b.pos.z) ? 'x' : 'z', warn);
          out.gridAt = { ...b.pos };
        }
        if (e.split && b.t >= G.again && b.t - dt < G.again) lightGrid(e, ctx.feet, Math.abs(ctx.feet.x - e.from.x) < Math.abs(ctx.feet.z - e.from.z) ? 'z' : 'x', warn);
        if (b.t < 1 / 120 + 1e-9) e.from = { ...b.pos };
        face(b, ctx.feet, EDGE.turnRate, dt);
        if (b.t >= warn + G.cut + (e.split ? G.again : 0)) {
          e.stage = 2;
          b.t = 0;
        }
      } else if (b.t >= pick(b, G.recover)) setMode(b, 'idle');
      break;
    }
    case 'bits':
      // His fins come off his back and go up over him
      face(b, ctx.feet, EDGE.turnRate, dt);
      if (b.t < 1 / 120 + 1e-9) {
        e.bits = Array.from({ length: EDGE.bits.count }, (_, i) => ({ state: 'wait' as const, t: 0, hp: EDGE.bits.hp, pos: { ...b.pos, y: b.pos.y + 1.6 }, to: { ...ctx.feet }, hit: false, drop: i % 2 === 0 }));
        e.bitCool = EDGE.bits.cool;
        out.bitsAt = { ...b.pos };
      }
      if (b.t >= EDGE.bits.throwTime) setMode(b, 'idle');
      break;
    case 'siphon': {
      const S = EDGE.siphon;
      if (e.stage === 0) {
        // Over to it
        const k = Math.min(1, b.t / S.start);
        b.pos.x = e.hopFrom.x + (e.hopTo.x - e.hopFrom.x) * k;
        b.pos.z = e.hopFrom.z + (e.hopTo.z - e.hopFrom.z) * k;
        b.pos.y = e.floorY + 4 * 2.6 * k * (1 - k);
        if (k >= 1) {
          b.pos.y = e.floorY;
          e.stage = 1;
          b.t = 0;
          e.siphonCool = S.cool;
          face(b, e.pylons[e.plug].at);
          out.siphonAt = { ...b.pos };
        }
      } else {
        b.hp = Math.min(EDGE.hp / 2, b.hp + S.heal * dt);
        if (b.t >= S.time) setMode(b, 'idle');
      }
      break;
    }
    case 'caught':
      // Shorted: down, open. Then he starts up again and springs clear
      if (b.t >= pick(b, EDGE.pylon.down)) {
        if (!e.raged && b.hp <= EDGE.hp / 2) {
          setMode(b, 'idle'); // (he won't be getting up the same)
          break;
        }
        e.hopFrom = { ...b.pos };
        const dx = b.pos.x - ctx.feet.x, dz = b.pos.z - ctx.feet.z, d = Math.hypot(dx, dz) || 1;
        e.hopTo = { x: b.pos.x + (dx / d) * 6, y: e.floorY, z: b.pos.z + (dz / d) * 6 };
        offPylons(e, e.hopTo, 2);
        clampTo(e, e.hopTo);
        setMode(b, 'hop');
        e.count = 1; // (a ring when he lands)
        out.rebooted = { ...b.pos };
      }
      break;
    case 'hop': {
      // A leap: off an island, or up from being shorted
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
    case 'phase': {
      // Shuts down; starts again; and one cut, all the way round
      const P = EDGE.shift;
      if (b.t < 1 / 120 + 1e-9) out.downAt = { ...b.pos };
      // (To the middle of it, as he comes up)
      if (b.t >= P.up && b.t < P.cut) {
        const k = 1 - Math.exp(-dt * 5);
        b.pos.x += (e.mid.x - b.pos.x) * k;
        b.pos.z += (e.mid.z - b.pos.z) * k;
      }
      if (b.t >= P.up && b.t - dt < P.up) out.phased = { ...b.pos };
      if (b.t < P.up || b.t > P.cut) face(b, ctx.feet, EDGE.turnRate, dt);
      else b.yaw += dt * 12;
      if (b.t >= P.cut && !e.split) {
        e.split = true;
        out.split = true;
        const far = SQUARE.rim - 0.8;
        e.min = { x: e.mid.x - far, z: e.mid.z - far };
        e.max = { x: e.mid.x + far, z: e.mid.z + far };
        for (const k of e.pylons) {
          k.state = 'live';
          k.t = 0;
        }
        ring();
      }
      if (b.t >= EDGE.phaseTime) setMode(b, 'idle');
      break;
    }
    case 'dying':
      e.waves = [];
      e.rings = [];
      e.lines = [];
      e.bits = [];
      if (b.t >= EDGE.dyingTime) setMode(b, 'dead');
      break;
  }
  // (Shots into his guard are forgotten, slowly)
  e.pressure = Math.max(0, e.pressure - dt * 0.6);
  return out;
}
