// EDGE, CULL's second lieutenant (docs/story.md): a duellist robot whose blade is a sharpened edge of the
// world. He's taken Black Jared's hot dog truck to his foundry, and he fights you on its floor. A duel with
// a rhythm: he attacks, and after every attack he's open.
//  - The foundry's drop hammers: two great steam hammers over beds set in the floor, each with a lamp on
//    its housing. Shoot a lit lamp and its hammer comes down. Caught on its bed mid-attack (or staggered),
//    he's hammered flat: hurt, and pinned there open a few seconds, then he heaves it off and leaps out. On
//    guard, he sidesteps off the bed. Under it yourself, it hurts you too. Then it goes back up, and its
//    lamp's dark a while.
//  - guard: on guard he keeps you in front of him, blade up, and plain shots from the front glance off.
//    Hit him while he's open (recovering from an attack, his blade down), from behind, or knock his
//    guard aside with an Ultra Blast: that staggers him, even mid wind-up, and he's open a while.
//  - counter: keep shooting into his guard and he takes a stance, blade level and glowing. Shoot him in it
//    and he ripostes: a dash straight through you, at once. Hold your fire and he gives it up, open a
//    moment. An Ultra Blast knocks him out of it.
//  - slash: up close, a combo of sweeping cuts (two; three at half health, the last one flinging a low
//    wave). Sometimes he feints: flashes as if to cut, pulls back, and cuts a beat later.
//  - dash: stand off too far and he closes the gap at once: a short crouch, a dash to just in front of you,
//    and a cut straight away.
//  - lunge: he crouches and a line lights up on the floor from him through you; then he lunges along it
//    and out the other side. Step off the line. At half health he turns and comes back along a new one,
//    and each lunge leaves an afterimage that cuts across it a moment later (a cross: get off both).
//  - wave: he flings a crescent of light along the floor, held high (slide under it, or jump) or low
//    (jump it). At half health, three in a fan.
//  - slam: he leaps, a ring on the floor shows where he'll land (where you are), and he comes down there
//    with a shockwave that rolls out: get out from under him, then jump the ring. He's stuck a moment
//    after, his blade in the floor: the longest opening (and a good time for a hammer).
//  - at half health he flares up (shots glance off from every side), and fights faster.
//  - The first time (a cinematic): the truck hangs from the foundry crane over the casting pit with him
//    stood on its roof; he leaps down, draws his blade out of the air, a hammer comes down beside him and
//    he doesn't flinch, and he salutes you.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';

export const EDGE = {
  hp: 40,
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
  /** Half health: each lunge leaves an afterimage that cuts across its line (through where you were) after this. */
  echoDelay: 0.55,
  echoDamage: 4,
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
  phaseTime: 1.8,
  contactDamage: 4,
  dyingTime: 2.6,
  /** The drop hammers: the bed's reach (from its middle); it falls (s), stays down (if it's not pinning him),
   *  goes back up; then its lamp's dark. Its lamp: how big a target, how high. What it does to him, and how
   *  long he's pinned [normal, half health]; and to you, under it. */
  hammer: { radius: 2.1, fall: 0.3, down: 0.6, rise: 1.2, cool: 4, lampRadius: 0.8, lampY: 4.6, top: 5.2, damage: 7, playerDamage: 6 },
  pinned: [2.4, 2.0],
  vaultTime: 0.7,
  /** The first time: he leaps off the truck's roof (from, to); draws; a hammer comes down beside him; salutes. */
  cine: { end: 11, leap: [2.6, 3.8], draw: [4.4, 6.2], hammer: 6.8, salute: 8.6 },
};

/** A drop hammer: its bed (the middle of it, on the floor), its lamp, and where it is (0 up, 1 down). */
export interface Hammer {
  bed: Vec3;
  lamp: Vec3;
  state: 'up' | 'falling' | 'down' | 'rising';
  t: number;
  down: number;
  /** Dark after it's been down (s). */
  cool: number;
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

/** An afterimage's lunge: waits `wait`, then runs from `from` to `to`. `at`: how far along it's got. */
export interface EdgeEcho {
  from: Vec3;
  to: Vec3;
  wait: number;
  at: number;
  hit: boolean;
}

export interface EdgeState {
  waves: EdgeWave[];
  rings: EdgeRing[];
  echoes: EdgeEcho[];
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
  /** Shot in his counter stance: the riposte's coming. */
  riposte: boolean;
  /** A lunge's line (a dash's, a riposte's), or a leap's take-off and landing. */
  from: Vec3;
  to: Vec3;
  /** Which way he's circling you, and when he'll change. */
  strafe: 1 | -1;
  strafeT: number;
  /** He's flared up (half health). */
  raged: boolean;
  /** His guard was knocked aside (an Ultra Blast), this step. */
  broke: boolean;
  /** His floor. */
  floorY: number;
  /** He keeps to the foundry floor: these corners. */
  min: { x: number; z: number };
  max: { x: number; z: number };
  hammers: Hammer[];
  /** The hammer pinning him. */
  trap: number;
  /** A leap (off a bed, out from under a hammer): from, to. */
  hopFrom: Vec3;
  hopTo: Vec3;
  /** Where he stands on the truck's roof, for the cinematic (the first time). */
  perch: Vec3 | null;
  cinematic: boolean;
  /** A hammer the sim dropped since the last step (reported then), and whether he sidestepped it. */
  dropPending: number;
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
  /** An afterimage's line shows; the stretches afterimages covered this step. */
  echoAt: { from: Vec3; to: Vec3 } | null;
  echoes: { from: Vec3; to: Vec3; echo: EdgeEcho }[];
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
  /** His guard was knocked aside. */
  broke: Vec3 | null;
  /** He flares up at half health (and a ring goes out). */
  phased: Vec3 | null;
  /** A hammer started down (its index); came down (and on whom: the sim checks you); came all the way up. */
  hammerDrop: number[];
  hammerHit: number | null;
  hammerUp: number | null;
  /** He was hammered (where, and what it did); sidestepped a hammer; leapt out from under one. */
  pinned: { at: Vec3; damage: number } | null;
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
  const y = spawn.pos.y;
  return {
    waves: [], rings: [], echoes: [], combo: 0, count: 0, stage: 0, hitDone: false, low: false, feint: false, feinted: false,
    pressure: 0, counterCool: 0, riposte: false,
    from: { ...spawn.pos }, to: { ...spawn.pos }, strafe: 1, strafeT: 2, raged: false, broke: false, floorY: y,
    // (Cells are 2 m: keep a little in from the outer edges)
    min: { x: Math.min(...xs) - 0.4, z: Math.min(...zs) - 0.4 },
    max: { x: Math.max(...xs) + 0.4, z: Math.max(...zs) + 0.4 },
    hammers: (spawn.hammers ?? []).map((h) => ({
      bed: { x: h.x, y, z: h.z },
      lamp: { x: h.x, y: y + EDGE.hammer.lampY, z: h.z },
      state: 'up',
      t: 0,
      down: 0,
      cool: 0,
    })),
    trap: -1,
    hopFrom: { ...spawn.pos },
    hopTo: { ...spawn.pos },
    perch: spawn.perches?.[0] ? { ...spawn.perches[0] } : null,
    cinematic: false,
    dropPending: -1,
    evadePending: false,
  };
}

/** Is this point on a hammer's bed? */
export const onBed = (h: Hammer, p: Vec3): boolean => Math.hypot(p.x - h.bed.x, p.z - h.bed.z) < EDGE.hammer.radius && Math.abs(p.y - h.bed.y) < 1.5;
/** A hammer's lamp is lit: it can be dropped. */
export const hammerReady = (h: Hammer): boolean => h.state === 'up' && h.cool <= 0;
/** How far down a hammer's head is (0: up, 1: on its bed). */
export function hammerDown(h: Hammer): number {
  const H = EDGE.hammer;
  const ease = (k: number) => k * k * (3 - 2 * k);
  switch (h.state) {
    case 'falling': return Math.min(1, (h.t / H.fall) ** 2);
    case 'down': return 1;
    case 'rising': return 1 - ease(Math.min(1, h.t / H.rise));
    default: return 0;
  }
}

export const edgeCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + EDGE.centreY, z: b.pos.z });

export const edgeTangible = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';

/** When the last cut of a slash combo is done. */
const slashDone = (b: Boss) => pick(b, EDGE.slashWarn) + (b.edge!.combo - 1) * EDGE.slashGap + EDGE.slashActive;

/** Open: recovering from an attack (or staggered, or pinned). Hits land from any side. */
export function edgeOpen(b: Boss): boolean {
  const e = b.edge!;
  switch (b.mode) {
    case 'slash': return b.t > slashDone(b);
    case 'wave': return b.t > pick(b, EDGE.waveWarn);
    case 'lunge':
    case 'slam':
    case 'counter': return e.stage === 2;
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
  setMode(b, 'dazed');
  b.edge!.broke = true;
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

/** Is the player on the stretch of line he (or an afterimage) lunged along this step? */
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

/** Kept on the foundry floor. */
function clampTo(e: EdgeState, p: Vec3): void {
  p.x = Math.max(e.min.x, Math.min(e.max.x, p.x));
  p.z = Math.max(e.min.z, Math.min(e.max.z, p.z));
}

/** How long a leap of this length takes him. */
export const hopTime = (dist: number): number => EDGE.vaultTime + dist * 0.04;

/** Off a hammer's bed, the short way (away from its middle), to just past its edge. */
function offBed(e: EdgeState, h: Hammer, p: Vec3): Vec3 {
  const dx = p.x - h.bed.x, dz = p.z - h.bed.z;
  const d = Math.hypot(dx, dz);
  const ux = d > 0.1 ? dx / d : 1, uz = d > 0.1 ? dz / d : 0;
  const out = { x: h.bed.x + ux * (EDGE.hammer.radius + 1.4), y: e.floorY, z: h.bed.z + uz * (EDGE.hammer.radius + 1.4) };
  clampTo(e, out);
  return out;
}

/** On guard (or in the air): he'd see a hammer coming. Anything else, he's committed. */
const onGuard = (b: Boss) => b.mode === 'idle' || b.mode === 'phase' || b.mode === 'hop' || (b.mode === 'counter' && b.edge!.stage === 0) || (b.mode === 'slam' && b.edge!.stage === 1);

/**
 * You shot a hammer's lamp: down it comes (if it's lit). If he's on its bed on guard, he sidesteps off it
 * now; whatever he's doing when it lands, the sim and stepEdge sort out. Returns whether it dropped.
 */
export function dropHammer(b: Boss, i: number): boolean {
  const e = b.edge;
  const h = e?.hammers[i];
  if (!e || !h || !hammerReady(h)) return false;
  if (b.mode === 'dormant' || b.mode === 'intro' || b.mode === 'dying' || b.mode === 'dead') return false;
  h.state = 'falling';
  h.t = 0;
  e.dropPending = i;
  if (onBed(h, b.pos) && onGuard(b)) {
    if (b.mode === 'slam') {
      // (In the air: he'll come down off it)
      e.to = offBed(e, h, e.to);
      return true;
    }
    if (b.mode !== 'hop') {
      e.hopFrom = { ...b.pos };
      e.hopTo = offBed(e, h, b.pos);
      setMode(b, 'hop');
    }
    e.evadePending = true;
  }
  return true;
}

/** The hammers: down, a moment, back up; then their lamps dark a while. */
function stepHammers(b: Boss, e: EdgeState, dt: number, out: EdgeOut): void {
  const H = EDGE.hammer;
  e.hammers.forEach((h, i) => {
    h.t += dt;
    if (h.state === 'up') h.cool = Math.max(0, h.cool - dt);
    switch (h.state) {
      case 'falling':
        if (h.t >= H.fall) {
          h.state = 'down';
          h.t = 0;
          h.down = H.down;
          out.hammerHit = i;
          // Him, on its bed, committed: hammered flat
          if (onBed(h, b.pos) && !onGuard(b) && edgeTangible(b) && b.mode !== 'caught') {
            b.pos = { x: h.bed.x, y: e.floorY, z: h.bed.z };
            b.hp = Math.max(0, b.hp - H.damage);
            b.flash = 0.25;
            b.invuln = 0;
            e.trap = i;
            e.waves = [];
            e.echoes = [];
            out.pinned = { at: { ...b.pos }, damage: H.damage };
            if (b.hp <= 0) setMode(b, 'dying');
            else {
              setMode(b, 'caught');
              h.down = pick(b, EDGE.pinned) + 0.1;
            }
          }
        }
        break;
      case 'down':
        if (h.t >= h.down) {
          h.state = 'rising';
          h.t = 0;
        }
        break;
      case 'rising':
        if (h.t >= H.rise) {
          h.state = 'up';
          h.t = 0;
          h.cool = H.cool;
          out.hammerUp = i;
        }
        break;
    }
  });
}

/** Where a lunge from `from` at `feet` would end: past them, on the floor. */
function lungeEnd(e: EdgeState, from: Vec3, feet: Vec3, over = EDGE.lungeOver): Vec3 {
  const dx = feet.x - from.x, dz = feet.z - from.z;
  const d = Math.hypot(dx, dz) || 1;
  const len = Math.min(EDGE.lungeMax, d + over);
  let k = len;
  const ux = dx / d, uz = dz / d;
  if (ux > 1e-6) k = Math.min(k, (e.max.x - from.x) / ux);
  if (ux < -1e-6) k = Math.min(k, (e.min.x - from.x) / ux);
  if (uz > 1e-6) k = Math.min(k, (e.max.z - from.z) / uz);
  if (uz < -1e-6) k = Math.min(k, (e.min.z - from.z) / uz);
  k = Math.max(0, k);
  return { x: from.x + ux * k, y: e.floorY, z: from.z + uz * k };
}

/** An afterimage's line: across the lunge he just made, through where you were, as long as it. */
function echoLine(e: EdgeState, from: Vec3, to: Vec3, feet: Vec3): { from: Vec3; to: Vec3 } {
  const dx = to.x - from.x, dz = to.z - from.z;
  const len = Math.max(6, Math.hypot(dx, dz));
  const d = Math.hypot(dx, dz) || 1;
  const px = -dz / d, pz = dx / d;
  const a = { x: feet.x - px * len / 2, y: e.floorY, z: feet.z - pz * len / 2 };
  const b = { x: feet.x + px * len / 2, y: e.floorY, z: feet.z + pz * len / 2 };
  clampTo(e, a);
  clampTo(e, b);
  return { from: a, to: b };
}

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
  // Standing off: he closes the gap
  if (d > EDGE.dashRange && b.last !== 'dash') {
    setMode(b, 'dash');
    return;
  }
  const choose = (): BossMode => {
    const r = ctx.rng();
    if (d < EDGE.slashReach + 0.4) return r < 0.8 ? 'slash' : 'slam';
    const slam = isPhase2(b) ? 0.3 : 0.22;
    return r < slam ? 'slam' : r < slam + (1 - slam) / 2 ? 'lunge' : 'wave';
  };
  let next = choose();
  if (next === b.last && next !== 'slash') next = choose(); // not the same thing again, if he can help it
  setMode(b, next);
  if (next === 'slash') {
    e.combo = pick(b, EDGE.slashes);
    e.feint = ctx.rng() < pick(b, EDGE.feint);
    e.feinted = false;
  }
  if (next === 'lunge') {
    e.combo = pick(b, EDGE.lunges);
    e.from = { ...b.pos };
    e.to = lungeEnd(e, b.pos, ctx.feet);
  }
  if (next === 'wave') e.low = ctx.rng() < 0.5;
}

/** The first time: off the truck's roof, his blade drawn out of the air, a hammer beside him, a salute. */
function cinematic(b: Boss, e: EdgeState, ctx: BossContext, out: EdgeOut): void {
  const C = EDGE.cine;
  const t = b.t;
  b.fade = 1;
  b.introFill = Math.max(0, Math.min(1, (t - C.draw[0]) / (C.salute - C.draw[0])));
  const land = { ...b.spawn, y: e.floorY };
  const perch = e.perch ?? land;
  if (t < C.leap[0]) {
    // Up on the truck's roof, over the pit, looking down at you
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
  // A hammer comes down right beside him (the nearest), and he doesn't so much as look
  if (t >= C.hammer && t - 1 / 120 < C.hammer + 1e-9 && e.hammers.length) {
    const near = e.hammers.reduce((m, h, i) => (Math.hypot(h.bed.x - land.x, h.bed.z - land.z) < Math.hypot(e.hammers[m].bed.x - land.x, e.hammers[m].bed.z - land.z) ? i : m), 0);
    const h = e.hammers[near];
    if (h.state === 'up') {
      h.state = 'falling';
      h.t = 0;
      out.hammerDrop.push(near);
    }
  }
  if (t >= C.end) {
    e.cinematic = false;
    for (const h of e.hammers) h.cool = 0; // (lit from the off)
    setMode(b, 'idle');
  }
}

export function stepEdge(b: Boss, dt: number, ctx: BossContext): EdgeOut {
  const e = b.edge!;
  const out: EdgeOut = {
    slashStart: null, slashing: false, feint: null, lungeStart: null, lunge: null, echoAt: null, echoes: [], dashAt: null, counter: null, riposte: null,
    waveAt: null, waveLow: false, leapAt: null, slamAt: null, broke: null, phased: null,
    hammerDrop: [], hammerHit: null, hammerUp: null, pinned: null, evaded: null, vaulted: null,
  };
  if (e.dropPending >= 0) {
    out.hammerDrop.push(e.dropPending);
    e.dropPending = -1;
  }
  if (e.evadePending) {
    out.evaded = { ...b.pos };
    e.evadePending = false;
  }
  stepHammers(b, e, dt, out);
  if (e.broke) {
    out.broke = { ...b.pos };
    e.broke = false;
  }
  e.counterCool = Math.max(0, e.counterCool - dt);
  // Waves fly on, rings roll out, afterimages cut, whatever he's doing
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
  for (let i = e.echoes.length - 1; i >= 0; i--) {
    const c = e.echoes[i];
    if (c.wait > 0) {
      c.wait -= dt;
      continue;
    }
    const len = Math.hypot(c.to.x - c.from.x, c.to.z - c.from.z) || 1;
    const k0 = c.at / len;
    c.at = Math.min(len, c.at + EDGE.lungeSpeed * dt);
    const k1 = c.at / len;
    const p = (k: number) => ({ x: c.from.x + (c.to.x - c.from.x) * k, y: c.from.y, z: c.from.z + (c.to.z - c.from.z) * k });
    out.echoes.push({ from: p(k0), to: p(k1), echo: c });
    if (c.at >= len) e.echoes.splice(i, 1);
  }
  const moved = b.mode === 'hop' || (b.mode === 'intro' && e.cinematic) || (b.mode === 'slam' && e.stage === 1);
  if (!moved) {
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
        cinematic(b, e, ctx, out);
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
          e.to = lungeEnd(e, b.pos, ctx.feet);
        }
        if (b.t >= warn) {
          e.stage = 1;
          e.hitDone = false;
          b.t = 0;
          face(b, e.to);
          out.lungeStart = { ...b.pos };
          // Half health: an afterimage will cut across this one, through where you are
          if (e.raged) {
            const line = echoLine(e, e.from, e.to, ctx.feet);
            e.echoes.push({ ...line, wait: EDGE.echoDelay, at: 0, hit: false });
            out.echoAt = line;
          }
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
        // (Not down onto a hammer that's coming down)
        for (const h of e.hammers) if (h.state !== 'up' && onBed(h, e.to)) e.to = offBed(e, h, e.to);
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
    case 'caught': {
      // Pinned under the hammer: open. Then he heaves it off and leaps out, away from you
      const h = e.hammers[e.trap];
      face(b, ctx.feet, 2, dt);
      if (!h || h.state === 'rising' || h.state === 'up') {
        e.hopFrom = { ...b.pos };
        const dx = b.pos.x - ctx.feet.x, dz = b.pos.z - ctx.feet.z, d = Math.hypot(dx, dz) || 1;
        e.hopTo = { x: b.pos.x + (dx / d) * 6, y: e.floorY, z: b.pos.z + (dz / d) * 6 };
        clampTo(e, e.hopTo);
        if (h && onBed(h, e.hopTo)) e.hopTo = offBed(e, h, e.hopTo);
        setMode(b, 'hop');
        e.count = 1; // (a vault: a ring when he lands)
        out.vaulted = { ...b.pos };
      }
      break;
    }
    case 'hop': {
      // A leap: off a bed, or out from under a hammer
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
      e.echoes = [];
      if (b.t >= EDGE.dyingTime) setMode(b, 'dead');
      break;
  }
  // (Shots into his guard are forgotten, slowly)
  e.pressure = Math.max(0, e.pressure - dt * 0.6);
  return out;
}
