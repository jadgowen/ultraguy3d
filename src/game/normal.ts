// NORMAL, CULL's sixth lieutenant (docs/story.md): the fortress's keeper, which decides which way is up.
// It's all arrow: a surface normal, a tall shaft and a head standing straight up off a hex base. Nothing you've got
// gets through its armour. But down's down for it too. Four acts:
//  1. Its hall's a turning room, with three of its weights lying loose in it (src/game/weights.ts) and pads on every
//     face. Walk into a wall and the hall turns: the weights fall along what was the floor. Get NORMAL between a weight
//     and a wall, walk into that wall, and the weight takes it off its feet: down it goes, open. It fires arrows, and
//     slams (jump the ripple). Miss, and it's left hanging off the wall a moment (still in the way of a weight), then
//     comes down onto your floor.
//  2. It does it back: it points at a wall, and a moment later that's down: you fall, and so do its weights. (It isn't
//     careful: it'll drop one on itself.)
//  3. Its pads go dark, its weights go, and it takes the middle of the floor. The Gravity Boots fall out of it. Balconies
//     come out of the walls on striped pillars, and over its head comes THE PLUMB, the biggest weight there is, on four
//     locks, one on each balcony. Climb, and shoot them off (only from up there). It drags you off the balconies with its
//     bands. Each lock gone, the plumb drops a notch on its head.
//  4. The last one gone, the plumb goes through NORMAL, and through the floor. You both fall. Rubble comes up at you;
//     it fires up, and lunges up; and there's nothing to stand on to keep its armour shut.
// The first time, a cinematic: it points at a wall, and the hall turns, and turns back.
// Pure logic; boss.ts calls in here (types only from there), and src/game/sim.ts does the hall's turning.
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import { type RoomSpec, type Turn, padTurn, quarterDir, quarterPoint } from './turn';
import type { Wave } from './vertex';

export const NORMAL = {
  hp: 76,
  /** Each act's floor: it can't be taken past this in it. (Act 3: a quarter of the way for each lock gone.) */
  floors: [58, 38, 22, 0],
  /** How much bigger than its model's own size it's drawn. */
  scale: 2,
  /** Base to tip; its middle this far up its shaft; a sphere this big round its middle takes shots. */
  height: 10.8,
  centreY: 5.4,
  radius: 3,
  baseRadius: 3.4,
  introTime: 2.4,
  idleTime: [1.2, 0.9, 0.9, 0.5],
  walk: 3.4,
  /** On the floor it keeps this far from you, [near, far], and this far in from the walls. */
  keep: [9, 14],
  in: 6.5,
  /** A volley: wind-up, then a fan of arrows at you. */
  volleyWind: [0.7, 0.6, 0.6, 0.55],
  arrowCount: [5, 5, 7, 5],
  arrowSpread: 0.14,
  arrowSpeed: 16,
  arrowDamage: 3,
  /** It points at a wall this long; then that's down. Its own hall's turn takes `tip` seconds. */
  pointWarn: 1.5,
  tip: 0.6,
  /** Left hanging off a wall this long; then down onto the floor in `drop`. */
  hang: 1.25,
  drop: 0.65,
  /** A slam: its base glows, it hops up and down; the floor ripples. */
  slamWind: 0.9,
  slamHop: 0.6,
  slamHeight: 2.5,
  slamAfter: 0.7,
  waveSpeed: 11,
  waveReach: 32,
  waveDamage: 4,
  /** Hit by a weight: down this long (a lock gone, this long). */
  toppled: 5,
  jolted: 3.8,
  /** Toppled, it lies this far up off the floor (its base's edge under it), and falls to it this fast. */
  lying: 1.5,
  sink: 22,
  /** A band on a balcony: the warning, then the pull. */
  bandWarn: 0.95,
  bandPull: 1.1,
  bandWidth: 6,
  bandHigh: 4,
  bandSpeed: 10,
  /** Between acts. */
  between: [1.8, 3.6],
  /** The plumb: how high its point hangs, how far it drops a notch, how long it takes to come down. */
  plumb: { y: 20, notch: 1.6, fall: 1.05, radius: 3.6 },
  lock: { hp: 6, radius: 1.1 },
  /** The fall: how far under the hall's floor you hang in the air, how far out you can get; NORMAL below you. */
  fall: { depth: 24, reach: 11, below: 17, orbit: 5, settle: 1.6, rock: { every: 0.85, from: -46, speed: 25, damage: 4, r: [1.1, 2] }, lungeWind: 0.9, lungeTime: 0.85, lungeEvery: 3 },
  contactDamage: 4,
  dyingTime: 5.2,
  /** Dying, in the fall: when there's ground coming up under you. */
  ground: 1.3,
  /** ...and when it comes down on it, too. */
  crash: 2,
  /** Its intro, the first time: the lights; it points at a wall and the hall turns; it points back and it turns back; at you. */
  cine: { end: 10.6, lights: [0.3, 1.6], point: 1.9, tip: 2.7, back: 5.3, tipBack: 6.0, you: 8.3 },
};

/** The balconies that come out of the walls (act 3): their top's this far up, this deep; and the pillars under them. */
export const LEDGE = { top: 12, depth: 3, thick: 0.6, pillars: 8 };

/** Its hall's groups: its six faces (one of them breaks), the balconies, and the ground that comes up under you at the end. */
export const HALL_FACE = 'hallF';
export const HALL_HOUSE = 'hallHouse';
export const HALL_NET = 'hallNet';

/** A spike (MESH's, in NORMAL's form). */
export interface Spike {
  pos: Vec3;
  /** Seconds until it rises. */
  warn: number;
  /** Seconds it's still up (0 before it rises). */
  up: number;
  hit: boolean;
}

/**
 * A band (act 3): a strip of the hall where down's sideways for a moment. It runs the length of the hall along `dir`'s
 * axis, `NORMAL.bandWidth` wide, centred on `across` (the other axis), from `lo` up `bandHigh`.
 */
export interface Band {
  dir: Vec3;
  across: number;
  lo: number;
  /** Seconds of warning left; then seconds of pulling left. */
  warn: number;
  pull: number;
}
export interface Lock { pos: Vec3; hp: number; flash: number }
/** Rubble coming up at you in the fall. */
export interface Rock { x: number; y: number; z: number; r: number; hit: boolean; seed: number }

export interface NormalState {
  /** Beaten: where on the ground it'll come down (a little way ahead of you). */
  landOn?: Vec3;
  /** Its hall (a cube). */
  room: RoomSpec;
  act: 1 | 2 | 3 | 4;
  /** Where it's walking to (on the floor). */
  target: Vec3;
  waves: Wave[];
  bands: Band[];
  /** Its "up": out of whichever face it's standing on; along the floor, toppled. */
  up: Vec3;
  /** Which way its head's pointing (a unit vector). */
  aim: Vec3;
  /** The wall it's pointing at (act 2, and its cinematic). */
  point: Vec3 | null;
  /** Where it's coming down from (hanging), and what its up was. */
  from: Vec3;
  fromUp: Vec3;
  /** Attacks so far this act. */
  n: number;
  fired: boolean;
  /** The hall's turning (it waits). */
  turning: boolean;
  /** Its weights lying about in the hall (their middles): it walks round them. */
  blocks: Vec3[];
  locks: Lock[];
  /** How far down the plumb's point is from where it started. */
  plumb: number;
  rocks: Rock[];
  rockT: number;
  /** Seconds into the fall. */
  fallT: number;
  cinematic: boolean;
}

export type NormalWhat = 'volley' | 'slam' | 'point' | 'land' | 'up' | 'act2' | 'boots' | 'band' | 'pull' | 'crash' | 'lunge' | 'ground' | 'cinePoint' | 'jolt';
export interface NormalOut {
  shots: EnemyShot[];
  events: { what: NormalWhat; at: Vec3; dir?: Vec3 }[];
  /** Turn the hall, so this wall (which way it is) is down. */
  tip: Vec3 | null;
  /** The Boots fall out of it, here (act 3's starting). */
  boots: Vec3 | null;
  /** The plumb's through the floor. */
  crash: boolean;
  /** There's ground under you again. */
  ground: boolean;
  /** Rubble that's got you. */
  rock: Rock | null;
}

const pick = <T,>(b: Boss, four: readonly T[]) => four[b.normal!.act - 1];
export const hallFloor = (r: RoomSpec) => r.centre.y - r.half;
/** Where you hang in the air, in the fall. */
export const fallHeight = (r: RoomSpec) => hallFloor(r) - NORMAL.fall.depth;
const UP: Vec3 = { x: 0, y: 1, z: 0 };
const clamp = (v: number, a: number, z: number) => Math.max(a, Math.min(z, v));

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
  b.charge = 0;
  if (b.normal) b.normal.fired = false;
}

/** The locks, one on each balcony, in the middle of its wall. */
export function lockSpots(r: RoomSpec): Vec3[] {
  const c = r.centre, d = r.half - 1, y = hallFloor(r) + LEDGE.top + 1.5;
  return [{ x: c.x, y, z: c.z + d }, { x: c.x + d, y, z: c.z }, { x: c.x, y, z: c.z - d }, { x: c.x - d, y, z: c.z }];
}

export function createNormal(spawn: BossSpawn): NormalState {
  const room = spawn.room ?? { id: 'hall', centre: { x: spawn.pos.x, y: spawn.pos.y + 14, z: spawn.pos.z }, half: 14 };
  return {
    room, act: 1, target: { ...spawn.pos }, waves: [], bands: [], up: { ...UP }, aim: { x: 0, y: 0, z: 1 }, point: null,
    from: { ...spawn.pos }, fromUp: { ...UP }, n: 0, fired: false, turning: false, blocks: [],
    locks: lockSpots(room).map((pos) => ({ pos, hp: NORMAL.lock.hp, flash: 0 })), plumb: 0, rocks: [], rockT: 0, fallT: 0, cinematic: false,
  };
}

const lying = (b: Boss) => b.mode === 'dazed' && Math.abs(b.normal!.up.y) < 0.5;
export function normalCentre(b: Boss): Vec3 {
  const u = b.normal?.up ?? UP, lift = b.normal && lying(b) ? NORMAL.lying : 0;
  return { x: b.pos.x + u.x * NORMAL.centreY, y: b.pos.y + u.y * NORMAL.centreY + lift, z: b.pos.z + u.z * NORMAL.centreY };
}
/** The plumb's point, now. */
export const plumbPoint = (b: Boss): Vec3 => {
  const n = b.normal!, c = n.room.centre;
  return { x: c.x, y: hallFloor(n.room) + NORMAL.plumb.y - n.plumb, z: c.z };
};
export const locksLeft = (b: Boss) => b.normal!.locks.filter((l) => l.hp > 0).length;

export function normalTangible(b: Boss): boolean {
  return b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';
}
/** Do shots get in? Off its feet; and all the way down, in the fall. */
export function normalOpen(b: Boss): boolean {
  const n = b.normal;
  return !!n && (b.mode === 'dazed' || (n.act === 4 && normalTangible(b) && b.mode !== 'plumb'));
}
/** As far as it can be taken for now. */
export function normalFloor(b: Boss): number {
  const n = b.normal!, f = NORMAL.floors;
  if (n.act !== 3) return f[n.act - 1];
  return f[1] - ((f[1] - f[2]) / 4) * (4 - locksLeft(b));
}

/** The points down its body that things hit (base to tip), and how thick it is there. */
function* body(b: Boss): Generator<{ p: Vec3; r: number }> {
  const u = b.normal!.up, lift = lying(b) ? NORMAL.lying : 0;
  for (let i = 0; i <= 8; i++) {
    const k = (i / 8) * (NORMAL.height - 1.2);
    yield { p: { x: b.pos.x + u.x * k, y: b.pos.y + u.y * k + lift, z: b.pos.z + u.z * k }, r: i === 0 ? NORMAL.baseRadius * 0.75 : i >= 6 ? 1.6 : 1.1 };
  }
}
const bodyHits = (b: Boss, box: Box, more = 0): boolean => {
  for (const { p, r } of body(b)) {
    const cx = clamp(p.x, box.min.x, box.max.x), cy = clamp(p.y, box.min.y, box.max.y), cz = clamp(p.z, box.min.z, box.max.z);
    if (Math.hypot(cx - p.x, cy - p.y, cz - p.z) < r + more) return true;
  }
  return false;
};
/** Does its body touch the player's box? */
export function normalTouches(b: Boss, box: Box): boolean {
  if (!normalTangible(b) || b.normal!.turning || b.mode === 'dazed' || b.mode === 'phase' || b.mode === 'plumb') return false;
  return bodyHits(b, box);
}

/** Can a weight take it off its feet now? */
export const crushable = (b: Boss) => !!b.normal && b.normal.act <= 2 && !b.normal.turning && normalTangible(b) && b.mode !== 'dazed' && b.mode !== 'phase';
/** A weight, falling: does it hit it? Down it goes, open. */
export function crushNormal(b: Boss, weight: Box): boolean {
  if (!crushable(b) || !bodyHits(b, weight, 0.5)) return false;
  topple(b);
  return true;
}
function topple(b: Boss): void {
  const n = b.normal!, c = n.room.centre, dx = c.x - b.pos.x, dz = c.z - b.pos.z, d = Math.hypot(dx, dz);
  setMode(b, 'dazed');
  n.waves = [];
  n.point = null;
  // Along the floor toward the middle of the hall (it's long: it'd go through a wall the other way)
  n.up = d > 0.5 ? { x: dx / d, y: 0, z: dz / d } : { x: Math.cos(b.yaw), y: 0, z: -Math.sin(b.yaw) };
}

/** A lock, shot (from up on the balconies): true if that's it gone. The plumb drops a notch, on its head. */
export function breakLock(b: Boss, l: Lock, damage: number, chest: Vec3): 'shut' | 'hit' | 'gone' {
  const n = b.normal!;
  if (n.act !== 3 || b.mode === 'phase' || l.hp <= 0 || chest.y < hallFloor(n.room) + LEDGE.top - 1) return 'shut';
  l.hp = Math.max(0, l.hp - damage);
  l.flash = 0.15;
  if (l.hp > 0) return 'hit';
  n.bands = [];
  if (locksLeft(b)) topple(b);
  else {
    setMode(b, 'plumb');
    n.up = { ...UP };
  }
  return 'gone';
}

/** The hall's turned: round it goes with it, and it's left hanging off what's a wall now. */
export function turnNormal(b: Boss, t: Turn): void {
  const n = b.normal!, c = n.room.centre;
  b.pos = quarterPoint(b.pos, c, t.axis, t.dir);
  n.up = quarterDir(n.up, t.axis, t.dir);
  n.aim = quarterDir(n.aim, t.axis, t.dir);
  n.waves = [];
  if (n.cinematic || b.mode === 'dying' || b.mode === 'dead' || b.mode === 'dormant') return;
  if (b.mode === 'dazed') {
    // (Lying there: it slides down with everything else)
    if (Math.abs(n.up.y) > 0.5) n.up = { x: 1, y: 0, z: 0 };
    return;
  }
  n.point = null;
  if (b.mode !== 'phase') setMode(b, 'hang');
}

/** The walls it could be knocked off its feet toward, by the weights as they lie: which way, and which weight. */
export function linedUp(b: Boss, weights: readonly { pos: Vec3; half: number }[]): { dir: Vec3; i: number }[] {
  const out: { dir: Vec3; i: number }[] = [];
  if (!crushable(b) || b.mode === 'hang') return out;
  weights.forEach((w, i) => {
    const dx = b.pos.x - w.pos.x, dz = b.pos.z - w.pos.z, near = NORMAL.baseRadius * 0.75 + w.half + 0.3;
    if (Math.abs(dz) < near && Math.abs(dx) > near) out.push({ dir: { x: Math.sign(dx), y: 0, z: 0 }, i });
    if (Math.abs(dx) < near && Math.abs(dz) > near) out.push({ dir: { x: 0, y: 0, z: Math.sign(dz) }, i });
  });
  return out;
}

/** Is a point (your feet) in a band's strip? */
export function inBand(k: Band, r: RoomSpec, feet: Vec3): boolean {
  if (feet.y < k.lo - 0.6 || feet.y > k.lo + NORMAL.bandHigh) return false;
  const along = Math.abs(k.dir.x) > 0.5 ? 'x' : 'z';
  const across = along === 'x' ? feet.z : feet.x;
  const mid = along === 'x' ? r.centre.x : r.centre.z;
  return Math.abs(across - k.across) < NORMAL.bandWidth / 2 && Math.abs((along === 'x' ? feet.x : feet.z) - mid) < r.half + 0.5;
}
/** A band at you: off the balcony you're on, into the hall. */
function bandAt(b: Boss, feet: Vec3): Band {
  const r = b.normal!.room, c = r.centre, dx = feet.x - c.x, dz = feet.z - c.z;
  const dir: Vec3 = Math.abs(dx) > Math.abs(dz) ? { x: -Math.sign(dx), y: 0, z: 0 } : { x: 0, y: 0, z: -Math.sign(dz) || 1 };
  return { dir, across: Math.abs(dir.x) > 0.5 ? feet.z : feet.x, lo: hallFloor(r) + LEDGE.top, warn: NORMAL.bandWarn, pull: NORMAL.bandPull };
}

function volley(b: Boss, chest: Vec3): EnemyShot[] {
  const u = b.normal!.up, k = NORMAL.height - 0.3, n = pick(b, NORMAL.arrowCount), s = NORMAL.arrowSpeed;
  const from = { x: b.pos.x + u.x * k, y: b.pos.y + u.y * k, z: b.pos.z + u.z * k };
  const d = unit({ x: chest.x - from.x, y: chest.y - from.y, z: chest.z - from.z });
  // Fanned out across the way it's going (straight up, any way will do)
  const flat = Math.hypot(d.x, d.z), side = flat > 0.2 ? { x: -d.z / flat, z: d.x / flat } : { x: Math.cos(b.t * 9 + b.pos.x), z: Math.sin(b.t * 9 + b.pos.x) };
  return Array.from({ length: n }, (_, i): EnemyShot => {
    const a = (i - (n - 1) / 2) * NORMAL.arrowSpread, cos = Math.cos(a), sin = Math.sin(a);
    return { pos: { ...from }, vel: { x: (d.x * cos + side.x * sin) * s, y: d.y * cos * s, z: (d.z * cos + side.z * sin) * s }, life: ENEMY_SHOT.life, look: 'arrow', damage: NORMAL.arrowDamage };
  });
}

/** Somewhere on the floor to walk to: `keep` from you, in from the walls, not on a weight. */
function walkTarget(b: Boss, feet: Vec3, rng: () => number): Vec3 {
  const n = b.normal!, r = n.room, c = r.centre, lim = r.half - NORMAL.in, [near, far] = NORMAL.keep, y = hallFloor(r);
  for (let i = 0; i < 16; i++) {
    const a = rng() * Math.PI * 2, d = near + rng() * (far - near), p = { x: feet.x + Math.sin(a) * d, y, z: feet.z + Math.cos(a) * d };
    if (Math.abs(p.x - c.x) < lim && Math.abs(p.z - c.z) < lim && !n.blocks.some((k) => Math.hypot(k.x - p.x, k.z - p.z) < 5.5)) return p;
  }
  return { x: c.x, y, z: c.z };
}

const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
};
const ease = (k: number) => {
  const t = clamp(k, 0, 1);
  return t * t * (3 - 2 * t);
};
const mix = (a: Vec3, z: Vec3, k: number): Vec3 => ({ x: a.x + (z.x - a.x) * k, y: a.y + (z.y - a.y) * k, z: a.z + (z.z - a.z) * k });

/** The wall it points at in its cinematic. */
export const CINE_WALL: Vec3 = { x: 1, y: 0, z: 0 };

export function stepNormal(b: Boss, dt: number, ctx: BossContext): NormalOut {
  const n = b.normal!, r = n.room, c = r.centre, f = hallFloor(r), lim = r.half - NORMAL.in;
  const out: NormalOut = { shots: [], events: [], tip: null, boots: null, crash: false, ground: false, rock: null };
  if (n.turning && !n.cinematic) { b.t -= dt; return out; } // (it waits for its hall)
  const say = (what: NormalWhat, at: Vec3 = normalCentre(b), dir?: Vec3) => out.events.push({ what, at: { ...at }, ...(dir ? { dir } : {}) });
  const centre = normalCentre(b);
  const atYou = () => unit({ x: ctx.chest.x - centre.x, y: ctx.chest.y - centre.y, z: ctx.chest.z - centre.z });
  const facePlayer = () => { b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z)); };
  const idle = () => {
    setMode(b, 'idle');
    if (n.act <= 2) n.target = walkTarget(b, ctx.feet, ctx.rng);
  };
  for (const l of n.locks) l.flash = Math.max(0, l.flash - dt);
  for (let i = n.waves.length - 1; i >= 0; i--) {
    n.waves[i].r += n.waves[i].speed * dt;
    if (n.waves[i].r > NORMAL.waveReach) n.waves.splice(i, 1);
  }
  for (let i = n.bands.length - 1; i >= 0; i--) {
    const k = n.bands[i];
    if (k.warn > 0) {
      k.warn -= dt;
      if (k.warn <= 0) say('pull', ctx.feet, k.dir);
    } else if ((k.pull -= dt) <= 0) n.bands.splice(i, 1);
  }
  if (n.act === 4 && b.mode !== 'dead') stepFall(b, dt, ctx, out);

  // As far down as this act goes: on to the next
  if (n.act <= 2 && b.hp <= NORMAL.floors[n.act - 1] && normalTangible(b) && b.mode !== 'phase') {
    n.act = (n.act + 1) as 2 | 3;
    n.n = 0;
    n.waves = [];
    n.from = { ...b.pos };
    n.fromUp = { ...n.up };
    setMode(b, 'phase');
    if (n.act === 3) {
      out.boots = { x: clamp(ctx.feet.x + 2.5, c.x - lim, c.x + lim), y: f, z: clamp(ctx.feet.z, c.z - lim, c.z + lim) };
      say('boots');
    } else say('act2');
  }

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro': {
      const C = NORMAL.cine;
      b.fade = 1;
      if (n.cinematic) {
        // It points at a wall, and that's down; it points back, and it's as it was. Then at you
        const cue = (at: number) => b.t >= at && b.t - dt < at;
        n.point = b.t >= C.point && b.t < C.tip ? CINE_WALL : b.t >= C.back && b.t < C.tipBack ? cineBack() : null;
        n.aim = n.point ?? (b.t < C.point ? { x: 0, y: 1, z: 0 } : b.t >= C.you ? atYou() : n.aim);
        if (cue(C.point) || cue(C.back)) say('cinePoint', centre, n.point ?? undefined);
        if (cue(C.tip)) out.tip = CINE_WALL;
        if (cue(C.tipBack)) out.tip = cineBack();
        if (b.t >= C.you) facePlayer();
        b.introFill = clamp((b.t - C.you) / (C.end - 0.8 - C.you), 0, 1);
        if (b.t >= C.end) {
          n.cinematic = false;
          n.point = null;
          idle();
        }
        break;
      }
      facePlayer();
      n.aim = atYou();
      b.introFill = clamp((b.t - 0.4) / (NORMAL.introTime - 0.4), 0, 1);
      if (b.t >= NORMAL.introTime) idle();
      break;
    }
    case 'idle': {
      n.aim = atYou();
      if (n.act <= 2) {
        facePlayer();
        const dx = n.target.x - b.pos.x, dz = n.target.z - b.pos.z, d = Math.hypot(dx, dz), step = NORMAL.walk * dt;
        if (d > step) { b.pos.x += (dx / d) * step; b.pos.z += (dz / d) * step; }
        for (const k of n.blocks) {
          const ex = b.pos.x - k.x, ez = b.pos.z - k.z, e = Math.hypot(ex, ez) || 1;
          if (e < 5.2 && k.y < f + 4) { b.pos.x += (ex / e) * step * 1.2; b.pos.z += (ez / e) * step * 1.2; }
        }
        b.pos.x = clamp(b.pos.x, c.x - lim, c.x + lim);
        b.pos.z = clamp(b.pos.z, c.z - lim, c.z + lim);
      }
      if (b.t < pick(b, NORMAL.idleTime)) break;
      n.n++;
      if (n.act === 1) setMode(b, n.n % 3 === 0 ? 'slam' : 'volley');
      else if (n.act === 2) setMode(b, n.n % 2 ? 'point' : ctx.rng() < 0.5 ? 'slam' : 'volley');
      else if (n.act === 3) setMode(b, ctx.feet.y > f + LEDGE.top - 1.5 ? (n.n % 5 < 3 ? 'wave' : 'volley') : n.n % 2 ? 'slam' : 'volley');
      else setMode(b, n.n % NORMAL.fall.lungeEvery === 0 ? 'lunge' : 'volley');
      break;
    }
    case 'point': {
      // The wall past you: a moment from now, that's down
      if (!n.point) {
        const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z;
        n.point = Math.abs(dx) > Math.abs(dz) ? { x: Math.sign(dx) || 1, y: 0, z: 0 } : { x: 0, y: 0, z: Math.sign(dz) || 1 };
        n.aim = { ...n.point };
        say('point', centre, n.point);
      }
      b.charge = Math.min(1, b.t / NORMAL.pointWarn);
      // (It holds it there till the hall goes: a pad may have only just turned it)
      if (b.t >= NORMAL.pointWarn) out.tip = { ...n.point };
      if (b.t >= NORMAL.pointWarn + 2) { n.point = null; idle(); }
      break;
    }
    case 'hang':
      // Left hanging off what's a wall now; then down it comes
      n.aim = atYou();
      if (b.t >= NORMAL.hang) {
        n.from = { ...b.pos };
        n.fromUp = { ...n.up };
        n.target = { x: clamp(centre.x, c.x - lim, c.x + lim), y: f, z: clamp(centre.z, c.z - lim, c.z + lim) };
        setMode(b, 'drop');
      }
      break;
    case 'drop': {
      const k = Math.min(1, b.t / NORMAL.drop);
      b.pos = mix(n.from, n.target, k * k);
      n.up = unit(mix(n.fromUp, UP, ease(k * 1.2)));
      if (k >= 1) {
        n.up = { ...UP };
        b.pos = { ...n.target };
        n.waves.push({ centre: { ...b.pos }, r: NORMAL.baseRadius, speed: NORMAL.waveSpeed, hit: false });
        say('land', b.pos);
        idle();
      }
      break;
    }
    case 'wave': {
      if (!n.fired) {
        n.fired = true;
        const k = bandAt(b, ctx.feet);
        n.bands.push(k);
        n.aim = k.dir;
        say('band', ctx.feet, k.dir);
      }
      b.charge = Math.min(1, b.t / NORMAL.bandWarn);
      if (b.t >= NORMAL.bandWarn + NORMAL.bandPull * 0.6) idle();
      break;
    }
    case 'volley': {
      if (n.act <= 3) facePlayer();
      n.aim = atYou();
      const wind = pick(b, NORMAL.volleyWind);
      b.charge = Math.min(1, b.t / wind);
      if (!n.fired && b.t >= wind) {
        n.fired = true;
        out.shots.push(...volley(b, ctx.chest));
        say('volley');
      }
      if (b.t >= wind + 0.5) idle();
      break;
    }
    case 'slam': {
      facePlayer();
      n.aim = UP;
      b.charge = Math.min(1, b.t / NORMAL.slamWind);
      const k = (b.t - NORMAL.slamWind) / NORMAL.slamHop;
      b.pos.y = k > 0 && k < 1 ? f + Math.sin(Math.PI * k) * NORMAL.slamHeight : f;
      if (k >= 1 && !n.fired) {
        n.fired = true;
        n.waves.push({ centre: { ...b.pos }, r: NORMAL.baseRadius, speed: NORMAL.waveSpeed, hit: false });
        say('slam', b.pos);
      }
      if (b.t >= NORMAL.slamWind + NORMAL.slamHop + NORMAL.slamAfter) idle();
      break;
    }
    case 'dazed': {
      // Off its feet, open; down onto the floor, if it was hanging
      b.pos.y = Math.max(f, b.pos.y - NORMAL.sink * dt);
      b.pos.x += clamp(clamp(b.pos.x, c.x - lim, c.x + lim) - b.pos.x, -NORMAL.sink * dt, NORMAL.sink * dt);
      b.pos.z += clamp(clamp(b.pos.z, c.z - lim, c.z + lim) - b.pos.z, -NORMAL.sink * dt, NORMAL.sink * dt);
      if (b.t >= (n.act === 3 ? NORMAL.jolted : NORMAL.toppled) || b.hp <= normalFloor(b) + 1e-6) {
        n.up = { ...UP };
        b.pos.y = f;
        say('up', b.pos);
        idle();
      }
      break;
    }
    case 'phase': {
      // Up on its feet again; for act 3, to the middle of its floor
      const all = NORMAL.between[n.act - 2], k = ease((b.t / all) * 1.3);
      const to = n.act === 3 ? { x: c.x, y: f, z: c.z } : { x: clamp(n.from.x, c.x - lim, c.x + lim), y: f, z: clamp(n.from.z, c.z - lim, c.z + lim) };
      b.pos = mix(n.from, to, k);
      n.up = unit(mix(n.fromUp, UP, k));
      if (Math.abs(n.up.y) < 1e-3 && k === 0) n.up = { ...n.fromUp };
      n.aim = atYou();
      if (b.t >= all) {
        b.pos = to;
        n.up = { ...UP };
        say('up', b.pos);
        idle();
      }
      break;
    }
    case 'plumb': {
      // Its last lock's gone: down it comes, all the way
      n.aim = UP;
      const k = b.t / NORMAL.plumb.fall;
      n.plumb = Math.max(n.plumb, NORMAL.plumb.notch * 3 + (NORMAL.plumb.y - NORMAL.plumb.notch * 3 - 2) * Math.max(0, (k - 0.25) / 0.75) ** 2);
      if (k >= 1) {
        n.act = 4;
        n.n = 0;
        n.fallT = 0;
        n.rockT = NORMAL.fall.settle + 0.5;
        n.waves = [];
        n.from = { ...b.pos };
        b.hp = Math.min(b.hp, NORMAL.floors[2]);
        out.crash = true;
        say('crash', b.pos);
        idle();
        b.t = -NORMAL.fall.settle; // (a moment to see what's happened)
      }
      break;
    }
    case 'lunge': {
      // Up at you, through where you were
      const F = NORMAL.fall, y0 = fallHeight(r) - F.below;
      if (!n.fired) {
        n.fired = true;
        n.target = { x: ctx.feet.x, y: y0, z: ctx.feet.z };
        say('lunge', n.target);
      }
      n.aim = UP;
      const k = b.t / F.lungeWind;
      b.charge = Math.min(1, k);
      const l = (b.t - F.lungeWind) / F.lungeTime;
      b.pos.x += (n.target.x - b.pos.x) * Math.min(1, dt * 7);
      b.pos.z += (n.target.z - b.pos.z) * Math.min(1, dt * 7);
      b.pos.y = l > 0 ? y0 + Math.sin(Math.PI * Math.min(1, l)) * (F.below - 2) : y0 - 2 * Math.min(1, k);
      if (l >= 1) { b.pos.y = y0; idle(); }
      break;
    }
    case 'dying': {
      // Down, and away, and there's ground coming up under you
      n.bands = [];
      n.waves = [];
      n.rocks = [];
      n.up = unit({ x: Math.sin(b.t * 5), y: Math.cos(b.t * 5), z: 0.3 });
      if (n.landOn && b.t >= NORMAL.ground) {
        // (and down it comes after you, onto it, on its back)
        const k = Math.min(1, (b.t - NORMAL.ground) / (NORMAL.crash - NORMAL.ground));
        b.pos = { x: n.landOn.x, y: n.landOn.y + 1.8 + (1 - k * k) * 26, z: n.landOn.z };
        if (k >= 1) n.up = unit({ x: 0.25, y: -1, z: 0.35 });
        if (k >= 1 && b.t - dt < NORMAL.crash) say('crash', b.pos);
      } else b.pos.y -= (4 + b.t * 26) * dt;
      if (b.t >= NORMAL.ground && b.t - dt < NORMAL.ground) {
        out.ground = true;
        say('ground', ctx.feet);
      }
      if (b.t >= NORMAL.dyingTime) setMode(b, 'dead');
      break;
    }
    default:
      idle();
  }
  return out;
}

/** The way its cinematic turns back: what was the floor, once CINE_WALL's down. */
function cineBack(): Vec3 {
  const t = padTurn({ x: -CINE_WALL.x, y: 0, z: 0 });
  return quarterDir({ x: 0, y: -1, z: 0 }, t.axis, t.dir);
}

/** The fall: it's below you, going round; the rubble comes up. */
function stepFall(b: Boss, dt: number, ctx: BossContext, out: NormalOut): void {
  const n = b.normal!, F = NORMAL.fall, c = n.room.centre, hold = fallHeight(n.room);
  n.fallT += dt;
  if (b.mode === 'dying') return;
  if (b.mode !== 'lunge') {
    const a = n.fallT * 0.7, k = Math.min(1, n.fallT / F.settle), to = { x: c.x + Math.sin(a) * F.orbit * k, y: hold - F.below, z: c.z + Math.cos(a) * F.orbit * k };
    const s = n.fallT < F.settle ? 1 : Math.min(1, dt * 2.5);
    b.pos = n.fallT < F.settle ? mix(n.from, to, ease(k)) : mix(b.pos, to, s);
  }
  n.rockT -= dt;
  if (n.rockT <= 0) {
    n.rockT = F.rock.every * (0.8 + ctx.rng() * 0.4);
    const at = ctx.rng() < 0.6, a = ctx.rng() * Math.PI * 2, d = Math.sqrt(ctx.rng()) * F.reach;
    n.rocks.push({ x: at ? ctx.feet.x : c.x + Math.sin(a) * d, z: at ? ctx.feet.z : c.z + Math.cos(a) * d, y: hold + F.rock.from, r: F.rock.r[0] + ctx.rng() * (F.rock.r[1] - F.rock.r[0]), hit: false, seed: ctx.rng() });
  }
  for (let i = n.rocks.length - 1; i >= 0; i--) {
    const k = n.rocks[i];
    k.y += F.rock.speed * dt;
    if (!k.hit && Math.hypot(k.x - ctx.feet.x, k.z - ctx.feet.z) < k.r + 0.3 && Math.abs(k.y - ctx.feet.y - 0.9) < k.r + 0.8) { k.hit = true; out.rock = k; }
    if (k.y > hold + 40) n.rocks.splice(i, 1);
  }
}
