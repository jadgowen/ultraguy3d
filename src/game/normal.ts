// NORMAL, CULL's sixth lieutenant (docs/story.md): the fortress's keeper, which decides which way is up. It
// fights in a room that turns (src/game/turn.ts), and it's all arrow: a surface normal, standing straight up
// off its own little hex of floor. Shots glance off it while it's sure of its footing: what hurts it is its
// own room.
//  - Its gimbal hall is big (a 24 m cube). The gravity wells: two on each side wall, one high and one low,
//    each set in a bank of spikes. They turn with the room (it only turns about X, so they stay on the side
//    walls, but a turn swings each one round: low, to the side, high, to the side). A well only reaches so
//    far (`wellReach`): a low one reaches most of its half of the floor, one to the side only the corner
//    under it, a high one nothing. So prime one that can reach it (or turn the room to bring it down), and
//    lure NORMAL over (it keeps coming at you). Cover on the floor: plinths, which turn with the room too.
//  - It locks the wells with its four gyro rings (flung off its middle when the fight starts), each orbiting
//    its well. Shoot a ring's
//    node three times and it breaks: the ring goes home to it and the well's primed for a while. Shoot the
//    primed well and it pulls, if NORMAL's in its reach: it's ripped off its feet, across the room, and onto
//    the spikes, back first (out of reach, the well strains at it and stays primed). Impaled: hurt badly, pinned to the wall with its core open (shots get in now), then it drops off
//    and turns the room in a fury. Its ring goes back out to lock the well again.
//  - From half health it's wise to it: when a well's primed it braces (clamps itself to the floor; a pull
//    then only spends the well), and it only does what commits it: a dive, or a turn of the room. Catch it
//    then. And its rings come home the hard way: it throws each at you first, out and back.
//  - It turns the room itself (reorient): it points its head at a wall, the wall lights up, and its rings
//    spin up. Shoot a switch first and the room turns the other way under it, mid-thought: it's thrown off
//    its feet, dazed and open. Let it finish and it lands ready, and fires straight away.
//  - It dives: up to the ceiling, hangs there over you (a switch now and it falls, dazed), then drops head
//    first. Out of the way! It lands in the floor, stuck, base up (armoured: but a pull rips it out), and the
//    floor ripples out from it (jump that).
// Its other attacks:
//  - volley: a fan of arrows, straight at you.
//  - rain: it fires up into the ceiling, and arrows come down on marks around you. Keep moving.
//  - spikes: a line of them, running along the floor from it to you. Step sideways.
// The first time, a cinematic (its intro, `cinematic`): its dark hall lights up, the spike banks grind out
// of the walls, it flings its four rings to lock the wells, then it turns the hall a quarter turn round you
// and back, to show you how the wells go round with it, and points at you.
// Pure logic; boss.ts calls in here (types only from there).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import { type RoomSpec, type Turn, quarterDir, quarterPoint, rotatePoint, type TurnAxis } from './turn';
import type { Wave } from './vertex';

export const NORMAL = {
  hp: 32,
  centreY: 1.6,
  radius: 1.0,
  height: 3.4,
  introTime: 2.4,
  idleTime: [1.1, 0.7],
  walk: 3.5,
  /** Volley: wind-up, then a fan of arrows at you. */
  volleyWind: [0.65, 0.45],
  arrowCount: [5, 7],
  arrowSpread: 0.15,
  arrowSpeed: 15,
  arrowDamage: 3,
  /** Rain: it fires up, then arrows fall on marks round you (one on you). */
  rainWind: 0.7,
  rainMarks: [4, 6],
  rainScatter: 3.5,
  rainWarn: 1.3,
  rainSpeed: 26,
  rainRadius: 0.8,
  rainDamage: 4,
  /** Spikes: a line from it to you, rising one after another. Three lines at half health. */
  spikeWind: 0.5,
  spikeLines: [1, 3],
  spikeFan: 0.4,
  spikeStep: 1.5,
  spikeEvery: 0.08,
  spikeWarn: 0.75,
  spikeUp: 0.55,
  spikeRadius: 0.9,
  spikeHeight: 1.6,
  spikeDamage: 5,
  /** Dive: up to the ceiling, hangs over you, then drops head first and sticks in the floor. */
  diveRise: 0.7,
  diveHang: [1.4, 1.0],
  diveTrack: 7,
  diveFall: 30,
  diveRadius: 1.6,
  diveDamage: 6,
  stuck: [2.6, 2.1],
  /** The floor ripples out from where it lands. */
  waveSpeed: [9, 11],
  waveReach: 18,
  waveDamage: 4,
  /** Reorient: points at a wall, then turns the room so that wall's the floor. Every few attacks. */
  turnWind: [1.8, 1.3],
  turnEvery: [3, 2],
  /** Knocked off its feet by your turn of the room. */
  dazed: 3.4,
  /** At half health: it flares up, then turns the room. */
  phaseTime: 1.4,
  contactDamage: 4,
  dyingTime: 2.6,
  /** The wells: two on each side wall, at these [up, along z] offsets from the wall's middle (a turn swings
   *  them round it). A spike bank this far round each; its spikes this long. */
  wellSpots: [[-7.5, 0], [7.5, 0]] as const,
  /** How far a well reaches: NORMAL's middle has to be this close for a pull to take it. */
  wellReach: 14,
  bank: 2.6,
  bankSpike: 0.9,
  /** A ring's node takes this many hits; the ring orbits its well this far out, this fast. */
  ringHp: 3,
  ringRadius: 1.8,
  ringSpin: 1.3,
  nodeRadius: 0.55,
  wellRadius: 1.0,
  /** A ring flies home, or back out to its well, in this long. Primed, a well waits this long for you. */
  ringFly: 0.7,
  prime: 10,
  /** After a pull, its ring goes back out after this long. */
  relock: [6, 4.5],
  /** Thrown (from half health): out to where you were and back, each way this long; it hurts this much. */
  throwTime: 0.85,
  throwRadius: 1.1,
  throwDamage: 4,
  /** The pull: across the room in this long; impaled, this much off it, pinned this long. */
  pullTime: 0.65,
  impale: 7,
  pinned: [3.2, 2.6],
  /** Its base on the wall, its middle this far out from it. */
  pinOut: 1.6,
  /** Braced against a pull (from half health), this long. */
  brace: 2.4,
  /** It keeps this far from you, [near, far], as it moves round (so you can lead it to a well). */
  lure: [5, 10],
  /** Cover: a plinth on each turning face, this far either side of the middle (x), this big (half), this high. */
  cover: { x: 6.5, half: 1.5, height: 1.4 },
  /** Its intro, the first time: lights from `lights`, the spike banks out `spikes`, its rings flung at
   *  `fling` and locked on by `lock`, pointing at you from `point`; the last 1.5 s hand back. */
  cine: { end: 12, lights: [0.4, 2.2], spikes: [2.6, 3.4], fling: 4.6, lock: 6.0, turn: 6.9, back: 7.8, point: 8.8 },
};

/** One of its gyro rings: locking its well, gone home to it, thrown at you, or on its way back out. */
export interface GyroRing {
  state: 'lock' | 'home' | 'throw' | 'out';
  hp: number;
  /** Where it is (its node, locking; its middle otherwise). */
  pos: Vec3;
  /** Where it flew from (for the flight), round its well (radians), seconds into what it's doing. */
  from: Vec3;
  a: number;
  t: number;
  /** Seconds till it goes back out (home). */
  wait: number;
  /** Where it's thrown at; it's caught you this throw. */
  aim: Vec3;
  hit: boolean;
}

/** A gravity well, on a side wall (where it is now: a turn swings it round the wall's middle). */
export interface Well {
  pos: Vec3;
  /** Into the room. */
  normal: Vec3;
  /** Seconds it's still primed (its ring broken). */
  primed: number;
  /** It's braced against this priming already (from half health: once each). */
  braced: boolean;
  ring: GyroRing;
}

export interface Spike {
  pos: Vec3;
  /** Seconds until it rises. */
  warn: number;
  /** Seconds it's still up (0 before it rises). */
  up: number;
  hit: boolean;
}

/** An arrow coming down out of the ceiling onto a mark. */
export interface Drop {
  pos: Vec3;
  /** Seconds until it hits the floor. */
  warn: number;
  fired: boolean;
}

export interface NormalState {
  room: RoomSpec;
  /** Where it's walking to. */
  target: Vec3;
  spikes: Spike[];
  waves: Wave[];
  drops: Drop[];
  /** Attacks since it last turned the room. */
  since: number;
  /** The turn it's winding up (the sim picks it from the room's switches). */
  turnTo: Turn | null;
  /** Hanging from the ceiling (its dive). */
  inverted: boolean;
  /** Its dive: where it'll come down; how fast it's falling (0: not yet). */
  diveAt: Vec3;
  fall: number;
  /** It's flared up at half health. */
  phased: boolean;
  /** Knocked down mid-turn or mid-dive (the last daze was your doing at the right moment). */
  thrown: boolean;
  fired: boolean;
  wells: Well[];
  /** The well it's being pulled to, or pinned on. */
  pin: number;
  /** Where its pull started (its feet). */
  pullFrom: Vec3;
  /** The first time: its intro's the cinematic. */
  cinematic: boolean;
}

export interface NormalOut {
  shots: EnemyShot[];
  /** Spike marks appeared here; spikes rose here. */
  marks: Vec3[];
  rose: Vec3[];
  /** It landed from its dive (a shockwave from here), and whether it came down on you. */
  landed: { at: Vec3; hit: boolean } | null;
  /** It started winding up a turn of the room: the sim picks which (sets `turnTo`). */
  reorient: boolean;
  /** Wound up: turn the room now. */
  turn: boolean;
  /** It fired up at the ceiling (rain), from here. */
  rain: Vec3 | null;
  /** Arrows came down here. */
  fell: Vec3[];
  /** It left the floor for its dive. */
  dived: boolean;
  /** It let go of the ceiling. */
  dropped: boolean;
  /** It flared up (half health). */
  phased: boolean;
  /** Rings: locked on their wells; thrown; a throw caught you; a well's prime ran out (the ring's going back). */
  locked: number[];
  thrownRing: number | null;
  ringHit: boolean;
  lapsed: number[];
  /** It hit the spikes: where, and how much. It dropped off the wall. It braced. */
  impaled: { at: Vec3; damage: number } | null;
  freed: Vec3 | null;
  braced: boolean;
  /** Its cinematic: it turns the hall a quarter turn now (1), and back (-1) (0: neither). The sim does it. */
  cineTurn: 0 | 1 | -1;
}

export const normalHalf = (b: Boss) => b.hp <= NORMAL.hp / 2;
const half = normalHalf;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[half(b) ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
  b.charge = 0;
  if (b.normal) b.normal.fired = false;
}

export function createNormal(spawn: BossSpawn): NormalState {
  const room = spawn.room ?? { id: 'arena', centre: { x: spawn.pos.x, y: spawn.pos.y + 7, z: spawn.pos.z }, half: 7 };
  return {
    room,
    target: { ...spawn.pos },
    spikes: [],
    waves: [],
    drops: [],
    since: 1,
    turnTo: null,
    inverted: false,
    diveAt: { ...spawn.pos },
    fall: 0,
    phased: false,
    thrown: false,
    fired: false,
    wells: wellSpots(room).map(({ pos, side }, i) => ({
      pos,
      normal: { x: -side, y: 0, z: 0 },
      primed: 0,
      braced: false,
      ring: { state: 'home', hp: NORMAL.ringHp, pos: { ...spawn.pos }, from: { ...spawn.pos }, a: (i * Math.PI) / 2, t: 0, wait: 0, aim: { ...spawn.pos }, hit: false },
    }) as Well),
    pin: -1,
    pullFrom: { ...spawn.pos },
    cinematic: false,
  };
}

/** Where the wells are before the room's turned: west wall low, west high, east low, east high. */
export function wellSpots(room: RoomSpec): { pos: Vec3; side: number }[] {
  const c = room.centre;
  return [-1, 1].flatMap((side) =>
    NORMAL.wellSpots.map(([up, along]) => ({ side, pos: { x: c.x + side * (room.half - 0.05), y: c.y + up, z: c.z + along } })),
  );
}

/** The wells part way through a turn of the room (from where they were when it started). */
export function wellsTurning(n: NormalState, from: readonly Vec3[], axis: TurnAxis, angle: number): void {
  n.wells.forEach((w, i) => {
    if (from[i]) w.pos = rotatePoint(from[i], n.room.centre, axis, angle);
  });
}

/** The wells once a turn's done (snapped). */
export function wellsTurned(n: NormalState, from: readonly Vec3[], t: Turn): void {
  n.wells.forEach((w, i) => {
    if (from[i]) w.pos = quarterPoint(from[i], n.room.centre, t.axis, t.dir);
  });
}

/** Is NORMAL in this well's reach? */
export function inReach(b: Boss, w: Well): boolean {
  const c = normalCentre(b);
  return Math.hypot(c.x - w.pos.x, c.y - w.pos.y, c.z - w.pos.z) <= NORMAL.wellReach;
}

/** The room's floor (whichever face is down now, it's at the same height: it's a cube). */
const floorY = (r: RoomSpec) => r.centre.y - r.half;
const ceilingY = (r: RoomSpec) => r.centre.y + r.half;

export function normalCentre(b: Boss): Vec3 {
  const n = b.normal;
  if (n && (b.mode === 'pulled' || b.mode === 'pinned')) {
    // Laid along its pull: its base where b.pos is, its middle toward the room
    const w = n.wells[n.pin];
    if (w) return { x: b.pos.x + w.normal.x * NORMAL.pinOut, y: b.pos.y, z: b.pos.z + w.normal.z * NORMAL.pinOut };
  }
  if (b.mode === 'dazed') {
    // Toppled over sideways (to its left, its -x): its middle's along the floor from its base
    return { x: b.pos.x - Math.cos(b.yaw) * 1.3, y: b.pos.y + 0.95, z: b.pos.z + Math.sin(b.yaw) * 1.3 };
  }
  return { x: b.pos.x, y: b.pos.y + (b.normal?.inverted ? -NORMAL.centreY : NORMAL.centreY), z: b.pos.z };
}
/** Shots reach it (and glance off, unless it's open). */
export const normalTangible = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';
/** Off its feet (dazed), or stuck in the floor after a dive: it can be hurt. */
/** Off its feet (dazed), or pinned on the spikes: shots get in. */
export const normalOpen = (b: Boss) => b.mode === 'dazed' || b.mode === 'pinned';
/** It's being pulled or is pinned: nothing else happens to it (the room won't turn). */
export const normalHeld = (b: Boss) => b.mode === 'pulled' || b.mode === 'pinned';
/** Where a ring's node is, locking its well. */
export const ringNode = (w: Well): Vec3 => ({ x: w.pos.x + w.normal.x * 0.3, y: w.pos.y + Math.sin(w.ring.a) * NORMAL.ringRadius, z: w.pos.z + Math.cos(w.ring.a) * NORMAL.ringRadius });

/** A shot caught a ring's node: one hit off it; the last breaks it, and its well's primed. */
export function hitRing(b: Boss, i: number): 'hit' | 'broke' | 'ignored' {
  const w = b.normal?.wells[i];
  if (!w || w.ring.state !== 'lock' || b.mode === 'dying' || b.mode === 'dead') return 'ignored';
  w.ring.hp--;
  if (w.ring.hp > 0) return 'hit';
  w.ring.state = 'home';
  w.ring.from = { ...w.ring.pos };
  w.ring.t = 0;
  w.ring.wait = NORMAL.prime;
  w.primed = NORMAL.prime;
  w.braced = false;
  return 'broke';
}

/**
 * The primed well shot: it pulls. NORMAL's ripped off its feet toward it ('pulled'), unless it's out of the
 * well's reach (it strains at it and stays primed: 'far'), braced (the well's spent), or busy being pulled.
 */
export function pullWell(b: Boss, i: number): 'pulled' | 'braced' | 'far' | 'ignored' {
  const n = b.normal;
  const w = n?.wells[i];
  if (!n || !w || w.primed <= 0 || normalHeld(b) || b.mode === 'dying' || b.mode === 'dead' || b.mode === 'dormant' || b.mode === 'intro') return 'ignored';
  if (!inReach(b, w)) return 'far';
  w.primed = 0;
  w.ring.wait = Math.max(w.ring.wait, 0.5);
  if (b.mode === 'fortify') {
    w.ring.wait = Math.min(w.ring.wait, 1.5);
    return 'braced';
  }
  n.pin = i;
  n.pullFrom = { ...b.pos };
  n.spikes = [];
  n.drops = [];
  n.turnTo = null;
  n.fall = 0;
  setMode(b, 'pulled');
  return 'pulled';
}
/** Mid-turn or mid-dive: a turn of the room now throws it. */
export const normalCommitted = (b: Boss) => b.mode === 'reorient' || b.mode === 'dive' || b.mode === 'stuck';

/** The wall it's pointing at as it winds up a turn: the way that'll be down (a unit direction from the room's middle). */
export function normalTurnWall(n: NormalState): Vec3 | null {
  return n.turnTo ? quarterDir({ x: 0, y: -1, z: 0 }, n.turnTo.axis, n.turnTo.dir === 1 ? -1 : 1) : null;
}

export function normalTouches(b: Boss, box: Box): boolean {
  if (!normalTangible(b) || b.mode === 'dazed' || normalHeld(b)) return false;
  const n = b.normal!;
  const lo = n.inverted ? b.pos.y - NORMAL.height : b.pos.y;
  const hi = n.inverted ? b.pos.y : b.pos.y + (b.mode === 'stuck' ? 2.2 : NORMAL.height);
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < hi && box.max.y > lo && Math.hypot(cx - b.pos.x, cz - b.pos.z) < 0.8;
}

/** Is the player on a spike that's up? */
export function spikeHits(s: Spike, feet: Vec3): boolean {
  return !s.hit && s.up > 0 && Math.hypot(feet.x - s.pos.x, feet.z - s.pos.z) < NORMAL.spikeRadius && feet.y < s.pos.y + NORMAL.spikeHeight;
}

/** Keeps a point on the floor, a step in from the walls. */
function onFloor(r: RoomSpec, p: Vec3, margin = 1.2): Vec3 {
  const lim = r.half - margin;
  const c = r.centre;
  return { x: Math.max(c.x - lim, Math.min(c.x + lim, p.x)), y: floorY(r), z: Math.max(c.z - lim, Math.min(c.z + lim, p.z)) };
}

const inFloor = (r: RoomSpec, p: Vec3, margin: number) => Math.abs(p.x - r.centre.x) <= r.half - margin && Math.abs(p.z - r.centre.z) <= r.half - margin;

/**
 * The room turned under it. It's carried round with it and drops to the new floor. Its spikes, waves and
 * arrows are gone (the floor they were on isn't). If you turned it (`byYou`) while it was busy turning the
 * room itself or diving, it's thrown off its feet: dazed. Otherwise it rides it, on its feet. If it was its
 * own turn, it lands ready, and fires.
 */
export function normalTurned(b: Boss, t: Turn, byYou: boolean): void {
  const n = b.normal!;
  const c = normalCentre(b);
  const q = quarterPoint(c, n.room.centre, t.axis, t.dir);
  b.pos = onFloor(n.room, q);
  n.target = { ...b.pos };
  n.spikes = [];
  n.waves = [];
  n.drops = [];
  n.turnTo = null;
  n.inverted = false;
  n.fall = 0;
  if (b.mode === 'dying' || b.mode === 'dead' || b.mode === 'dormant' || b.mode === 'intro') return;
  if (!byYou) {
    setMode(b, 'volley');
    return;
  }
  if (b.mode === 'dazed') return; // still down: the clock doesn't start again
  if (normalCommitted(b)) {
    setMode(b, 'dazed');
    n.thrown = true;
    return;
  }
  setMode(b, 'idle');
}

/** On one of the floor's plinths? */
function onCover(r: RoomSpec, p: Vec3): boolean {
  const k = NORMAL.cover;
  return Math.abs(p.z - r.centre.z) < k.half + 0.8 && Math.abs(Math.abs(p.x - r.centre.x) - k.x) < k.half + 0.8;
}

/** Somewhere to move to: round you, not too close and not too far (it comes at you: lead it), off the plinths. */
function wanderTarget(b: Boss, feet: Vec3, rng: () => number): Vec3 {
  const r = b.normal!.room;
  const [near, far] = NORMAL.lure;
  for (let i = 0; i < 12; i++) {
    const a = rng() * Math.PI * 2, d = near + rng() * (far - near);
    const p = onFloor(r, { x: feet.x + Math.cos(a) * d, y: 0, z: feet.z + Math.sin(a) * d }, 1.5);
    const k = Math.hypot(p.x - feet.x, p.z - feet.z);
    if (k >= near - 0.5 && !onCover(r, p)) return p;
  }
  return onFloor(r, r.centre);
}

function volley(b: Boss, chest: Vec3): EnemyShot[] {
  const from = { x: b.pos.x, y: b.pos.y + NORMAL.height - 0.3, z: b.pos.z }; // off the tip of its head
  const dx = chest.x - from.x, dy = chest.y - from.y, dz = chest.z - from.z;
  const base = Math.atan2(dx, dz);
  const pitch = Math.atan2(dy, Math.hypot(dx, dz) || 1);
  const n = pick(b, NORMAL.arrowCount);
  const shots: EnemyShot[] = [];
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * NORMAL.arrowSpread;
    const s = NORMAL.arrowSpeed;
    shots.push({
      pos: { ...from },
      vel: { x: Math.sin(a) * Math.cos(pitch) * s, y: Math.sin(pitch) * s, z: Math.cos(a) * Math.cos(pitch) * s },
      life: ENEMY_SHOT.life,
      look: 'arrow',
      damage: NORMAL.arrowDamage,
    });
  }
  return shots;
}

/** Marks for its rain: one on you, the rest scattered round you. */
function rainMarks(b: Boss, feet: Vec3, rng: () => number): Drop[] {
  const r = b.normal!.room;
  const n = pick(b, NORMAL.rainMarks);
  const out: Drop[] = [];
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, d = i === 0 ? 0 : 1.4 + rng() * (NORMAL.rainScatter - 1.4);
    out.push({ pos: onFloor(r, { x: feet.x + Math.cos(a) * d, y: 0, z: feet.z + Math.sin(a) * d }, 0.6), warn: NORMAL.rainWarn + i * 0.12, fired: false });
  }
  return out;
}

/** Its spike lines: from its feet toward you (and fanned out either side at half health), to the wall. */
function spikeLines(b: Boss, feet: Vec3): Spike[] {
  const r = b.normal!.room;
  const base = Math.atan2(feet.x - b.pos.x, feet.z - b.pos.z);
  const lines = pick(b, NORMAL.spikeLines);
  const out: Spike[] = [];
  for (let l = 0; l < lines; l++) {
    const a = base + (l - (lines - 1) / 2) * NORMAL.spikeFan;
    for (let k = 1; k < 20; k++) {
      const d = k * NORMAL.spikeStep;
      const p = { x: b.pos.x + Math.sin(a) * d, y: floorY(r), z: b.pos.z + Math.cos(a) * d };
      if (!inFloor(r, p, 0.4)) break;
      out.push({ pos: p, warn: NORMAL.spikeWarn + k * NORMAL.spikeEvery, up: 0, hit: false });
    }
  }
  return out;
}

function chooseNext(b: Boss, rng: () => number): void {
  const n = b.normal!;
  if (half(b) && !n.phased) {
    n.phased = true;
    setMode(b, 'phase');
    return;
  }
  n.since++;
  if (n.since >= pick(b, NORMAL.turnEvery)) {
    n.since = 0;
    setMode(b, 'reorient');
    return;
  }
  // From half health, with a well primed, it only does what it can't be pulled out of... it thinks
  const wary = half(b) && n.wells.some((w) => w.primed > 0);
  const pool = (wary ? ['dive', 'reorient'] : ['volley', 'rain', 'strike', 'dive']).filter((m) => m !== b.last) as BossMode[];
  if (wary && pool[0] === 'reorient') n.since = 0;
  setMode(b, pool[Math.floor(rng() * pool.length)]);
}

const lerp3 = (a: Vec3, z: Vec3, k: number): Vec3 => ({ x: a.x + (z.x - a.x) * k, y: a.y + (z.y - a.y) * k, z: a.z + (z.z - a.z) * k });

/** Its rings: locking their wells (orbiting), flying home to it, thrown at you, going back out. */
function stepRings(b: Boss, dt: number, ctx: BossContext, out: NormalOut): void {
  const n = b.normal!;
  const fighting = b.mode !== 'dormant' && b.mode !== 'dying' && b.mode !== 'dead';
  const waist = (): Vec3 => {
    const c = normalCentre(b);
    return { x: c.x, y: c.y - 0.05, z: c.z };
  };
  n.wells.forEach((w, i) => {
    const g = w.ring;
    g.t += dt;
    if (w.primed > 0) {
      w.primed = Math.max(0, w.primed - dt);
      if (w.primed === 0 && g.state === 'home') {
        out.lapsed.push(i);
        g.wait = Math.min(g.wait, 0);
      }
    }
    switch (g.state) {
      case 'lock':
        g.a += NORMAL.ringSpin * dt * (i % 2 === 0 ? 1 : -1);
        g.pos = ringNode(w);
        break;
      case 'home': {
        g.pos = g.t < NORMAL.ringFly ? lerp3(g.from, waist(), g.t / NORMAL.ringFly) : waist();
        // In its intro it flings them out when it's ready; in the fight, once the wait's up (and the
        // well's not primed, and it's not on the spikes)
        const intro = b.mode === 'intro';
        const go = intro ? !n.cinematic || b.t >= NORMAL.cine.fling + i * 0.18 : fighting && w.primed <= 0 && !normalHeld(b);
        if (!intro) g.wait -= dt;
        if (go && (intro || g.wait <= 0) && g.t >= NORMAL.ringFly) {
          g.from = { ...g.pos };
          g.t = 0;
          g.hit = false;
          if (!intro && half(b) && n.phased) {
            g.state = 'throw';
            g.aim = { ...ctx.chest };
            out.thrownRing = i;
          } else g.state = 'out';
        }
        break;
      }
      case 'throw': {
        // Out to where you were, and back
        const k = g.t / NORMAL.throwTime;
        g.pos = k < 1 ? lerp3(g.from, g.aim, Math.sin((k * Math.PI) / 2)) : lerp3(g.aim, waist(), Math.min(1, (k - 1) * (k - 1)));
        if (!g.hit && Math.hypot(ctx.chest.x - g.pos.x, ctx.chest.z - g.pos.z) < NORMAL.throwRadius && Math.abs(ctx.chest.y - g.pos.y) < 1.1) {
          g.hit = true;
          out.ringHit = true;
        }
        if (k >= 2) {
          g.from = { ...g.pos };
          g.t = 0;
          g.state = 'out';
        }
        break;
      }
      case 'out': {
        const fly = b.mode === 'intro' && n.cinematic ? NORMAL.cine.lock - NORMAL.cine.fling : NORMAL.ringFly;
        const to = ringNode(w);
        g.pos = lerp3(g.from, to, Math.min(1, g.t / fly));
        if (g.t >= fly) {
          g.state = 'lock';
          g.hp = NORMAL.ringHp;
          g.t = 0;
          out.locked.push(i);
        }
        break;
      }
    }
  });
}

export function stepNormal(b: Boss, dt: number, ctx: BossContext): NormalOut {
  const n = b.normal!;
  const r = n.room;
  const out: NormalOut = { shots: [], marks: [], rose: [], landed: null, reorient: false, turn: false, rain: null, fell: [], dived: false, dropped: false, phased: false, locked: [], thrownRing: null, ringHit: false, lapsed: [], impaled: null, freed: null, braced: false, cineTurn: 0 };
  const facePlayer = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };
  const idle = () => {
    setMode(b, 'idle');
    n.target = wanderTarget(b, ctx.feet, ctx.rng);
  };

  // Spikes, waves and falling arrows run on whatever it's doing
  for (let i = n.spikes.length - 1; i >= 0; i--) {
    const s = n.spikes[i];
    if (s.warn > 0) {
      s.warn -= dt;
      if (s.warn <= 0) {
        s.up = NORMAL.spikeUp;
        out.rose.push({ ...s.pos });
      }
    } else {
      s.up -= dt;
      if (s.up <= 0) n.spikes.splice(i, 1);
    }
  }
  for (let i = n.waves.length - 1; i >= 0; i--) {
    const w = n.waves[i];
    w.r += w.speed * dt;
    if (w.r > NORMAL.waveReach) n.waves.splice(i, 1);
  }
  const drop = ceilingY(r) - 1 - floorY(r);
  for (let i = n.drops.length - 1; i >= 0; i--) {
    const d = n.drops[i];
    d.warn -= dt;
    if (!d.fired && d.warn <= drop / NORMAL.rainSpeed) {
      // Out of the ceiling, timed to land as the warning runs out
      d.fired = true;
      out.shots.push({
        pos: { x: d.pos.x, y: d.pos.y + d.warn * NORMAL.rainSpeed, z: d.pos.z },
        vel: { x: 0, y: -NORMAL.rainSpeed, z: 0 },
        life: ENEMY_SHOT.life,
        look: 'arrow',
        damage: NORMAL.rainDamage,
      });
    }
    if (d.warn <= 0) {
      out.fell.push({ ...d.pos });
      n.drops.splice(i, 1);
    }
  }

  stepRings(b, dt, ctx, out);
  // From half health: a well primed while it's standing about, and it braces
  const unbraced = n.wells.filter((w) => w.primed > 0 && !w.braced);
  if (half(b) && n.phased && unbraced.length && (b.mode === 'idle' || b.mode === 'volley' || b.mode === 'rain' || b.mode === 'strike')) {
    for (const w of unbraced) w.braced = true;
    setMode(b, 'fortify');
    out.braced = true;
  }

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      if (n.cinematic) {
        facePlayer();
        b.fade = 1;
        // (Its clock stops while the hall turns: it's going round with it)
        if (b.t - dt < NORMAL.cine.turn && b.t >= NORMAL.cine.turn) out.cineTurn = 1;
        if (b.t - dt < NORMAL.cine.back && b.t >= NORMAL.cine.back) out.cineTurn = -1;
        b.introFill = Math.max(0, Math.min(1, (b.t - NORMAL.cine.point) / (NORMAL.cine.end - 1.5 - NORMAL.cine.point)));
        if (b.t >= NORMAL.cine.end) {
          n.cinematic = false;
          idle();
        }
        break;
      }
      facePlayer();
      b.fade = Math.min(1, b.t / 0.8);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (NORMAL.introTime - 0.4)));
      if (b.t >= NORMAL.introTime) idle();
      break;
    case 'idle': {
      facePlayer();
      const dx = n.target.x - b.pos.x, dz = n.target.z - b.pos.z;
      const d = Math.hypot(dx, dz);
      const step = NORMAL.walk * dt;
      if (d > step) {
        b.pos.x += (dx / d) * step;
        b.pos.z += (dz / d) * step;
      }
      if (b.t >= pick(b, NORMAL.idleTime)) chooseNext(b, ctx.rng);
      break;
    }
    case 'volley': {
      facePlayer();
      const wind = pick(b, NORMAL.volleyWind);
      b.charge = Math.min(1, b.t / wind);
      if (!n.fired && b.t >= wind) {
        n.fired = true;
        out.shots.push(...volley(b, ctx.chest));
      }
      if (b.t >= wind + 0.45) idle();
      break;
    }
    case 'rain':
      facePlayer();
      b.charge = Math.min(1, b.t / NORMAL.rainWind);
      if (!n.fired && b.t >= NORMAL.rainWind) {
        n.fired = true;
        n.drops.push(...rainMarks(b, ctx.feet, ctx.rng));
        out.marks.push(...n.drops.map((d) => ({ ...d.pos })));
        out.rain = { x: b.pos.x, y: b.pos.y + NORMAL.height, z: b.pos.z };
      }
      if (b.t >= NORMAL.rainWind + 0.6) idle();
      break;
    case 'strike':
      facePlayer();
      b.charge = Math.min(1, b.t / NORMAL.spikeWind);
      if (!n.fired && b.t >= NORMAL.spikeWind) {
        n.fired = true;
        const ss = spikeLines(b, ctx.feet);
        n.spikes.push(...ss);
        out.marks.push(...ss.map((s) => ({ ...s.pos })));
      }
      if (b.t >= NORMAL.spikeWind + 0.7) idle();
      break;
    case 'dive': {
      const hang = pick(b, NORMAL.diveHang);
      const top = ceilingY(r);
      if (b.t < NORMAL.diveRise) {
        // Up, flipping over on the way
        if (!n.fired) {
          n.fired = true;
          out.dived = true;
        }
        facePlayer();
        const k = b.t / NORMAL.diveRise;
        b.pos.y = floorY(r) + (top - floorY(r)) * (1 - (1 - k) * (1 - k));
        b.charge = k;
      } else if (b.t < NORMAL.diveRise + hang) {
        // Hanging from the ceiling, sliding over to be right above you
        n.inverted = true;
        b.pos.y = top;
        b.charge = 1;
        facePlayer();
        const want = onFloor(r, ctx.feet, 1.2);
        const dx = want.x - b.pos.x, dz = want.z - b.pos.z;
        const d = Math.hypot(dx, dz), step = NORMAL.diveTrack * dt;
        if (d > step) {
          b.pos.x += (dx / d) * step;
          b.pos.z += (dz / d) * step;
        } else {
          b.pos.x = want.x;
          b.pos.z = want.z;
        }
        n.diveAt = { x: b.pos.x, y: floorY(r), z: b.pos.z };
      } else {
        // Let go: head first, down
        if (n.fall === 0) {
          n.fall = NORMAL.diveFall;
          out.dropped = true;
        }
        n.inverted = true;
        b.pos.y -= n.fall * dt;
        // Its head's at its feet now (upside down): it lands head first, a body's length below the ceiling
        if (b.pos.y - NORMAL.height <= floorY(r)) {
          n.inverted = false;
          n.fall = 0;
          b.pos = { ...n.diveAt };
          const hit = Math.hypot(ctx.feet.x - b.pos.x, ctx.feet.z - b.pos.z) < NORMAL.diveRadius && ctx.feet.y < b.pos.y + 2;
          out.landed = { at: { ...b.pos }, hit };
          n.waves.push({ centre: { ...b.pos }, r: NORMAL.radius, speed: pick(b, NORMAL.waveSpeed), hit: false });
          setMode(b, 'stuck');
        }
      }
      break;
    }
    case 'stuck':
      // Head in the floor, base up, core open
      if (b.t >= pick(b, NORMAL.stuck)) idle();
      break;
    case 'reorient': {
      facePlayer();
      const wind = pick(b, NORMAL.turnWind);
      if (!n.fired) {
        n.fired = true;
        out.reorient = true;
      }
      b.charge = Math.min(1, b.t / wind);
      if (b.t >= wind) {
        out.turn = !!n.turnTo;
        idle(); // the sim turns the room now, if it can (it lands ready, and fires); or it thinks better of it
      }
      break;
    }
    case 'phase':
      if (!n.fired) {
        n.fired = true;
        out.phased = true;
        n.spikes = [];
        n.drops = [];
      }
      b.charge = Math.min(1, b.t / NORMAL.phaseTime);
      if (b.t >= NORMAL.phaseTime) {
        n.since = 0;
        setMode(b, 'reorient');
      }
      break;
    case 'fortify':
      // Braced: clamped to the floor, facing you
      facePlayer();
      b.charge = Math.min(1, b.t / 0.3);
      if (b.t >= NORMAL.brace) idle();
      break;
    case 'pulled': {
      // Ripped off its feet, across the room to the well
      const w = n.wells[n.pin];
      const base = { ...w.pos };
      const k = Math.min(1, b.t / NORMAL.pullTime);
      const e = k * k;
      const from = n.pullFrom;
      b.pos = { x: from.x + (base.x - from.x) * e, y: from.y + (base.y - from.y) * e, z: from.z + (base.z - from.z) * e };
      n.inverted = false;
      if (k >= 1) {
        b.pos = base;
        const dmg = Math.min(b.hp, NORMAL.impale);
        b.hp -= dmg;
        b.flash = 0.3;
        out.impaled = { at: normalCentre(b), damage: dmg };
        w.ring.wait = pick(b, NORMAL.relock); // (from now: not the rest of the prime)
        if (b.hp <= 0) setMode(b, 'dying');
        else setMode(b, 'pinned');
      }
      break;
    }
    case 'pinned': {
      // On the spikes, core open; then it tears itself off, drops, and turns the room on you
      const w = n.wells[n.pin];
      b.yaw = Math.atan2(-w.normal.x, -w.normal.z);
      if (b.t >= pick(b, NORMAL.pinned)) {
        b.pos = onFloor(r, { x: w.pos.x + w.normal.x * NORMAL.pinOut, y: 0, z: w.pos.z });
        out.freed = { ...b.pos };
        n.pin = -1;
        n.target = { ...b.pos };
        n.since = 0;
        setMode(b, 'reorient');
      }
      break;
    }
    case 'dazed':
      // On its back, rings tumbling: now it can be hurt
      if (b.t >= NORMAL.dazed) {
        n.thrown = false;
        idle();
      }
      break;
    case 'dying':
      if (n.pin >= 0) {
        // It came off the spikes beaten: down it goes
        const w = n.wells[n.pin];
        b.pos = onFloor(r, { x: w.pos.x + w.normal.x * NORMAL.pinOut, y: 0, z: w.pos.z });
        n.pin = -1;
      }
      n.spikes = [];
      n.waves = [];
      n.drops = [];
      n.inverted = false;
      if (b.pos.y > floorY(r)) b.pos.y = Math.max(floorY(r), b.pos.y - 12 * dt);
      if (b.t >= NORMAL.dyingTime) setMode(b, 'dead');
      break;
    default:
      idle();
  }
  return out;
}
