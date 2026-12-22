// VANTAGE (the impossible stage's boss, docs/story.md): CULL's lieutenant for the point of view. An impossible
// triangle hanging over its court: three square bars, one along each axis, end to end. Its two loose ends are
// nowhere near each other, but seen along its diagonal they meet, and it's a closed triangle that can't exist.
// It's only real, only WHOLE, from there: anywhere else, your shots go through the gap in it.
// Its fight's in four acts, and each is one of its stage's own tricks:
//  1. FROM ITS EYE. It hangs high over the court, turning slowly. Its diagonal points down at the floor: where it lands,
//     its eye shows (a ring): stand there, look up at it, and it's whole; its core lights up, and it can be hurt. Hurt
//     enough, it turns away (snaps round to a new angle): find it again. It fires from its three corners, and it
//     drops a strike on its own eye now and then; where its beam falls, the stone melts: magma, for a while.
//  2. IN BITS. It flies apart, near and far, big and small, like its bridges; and there are three eyes on the floor. From
//     one of them the bits line up. Stand there and it snaps together: whole, real, from everywhere, and stunned.
//     (From the wrong one: a strike.) It scatters again when it gets its breath, or if you take too long.
//  3. DON'T LOOK DOWN. It takes the court's floor: tiles, watched and shy, over nothing. Its eye always falls on a shy one
//     (look up at it, by all means). Its strikes knock tiles out from under you.
//  4. A LONG WAY OFF. Nearly done, it backs away over the edge of the world, firing. A long way off, it's very small.
//     It's exactly as big as it looks. Pick it up.
// Pure logic: the sim keeps it (src/game/sim.ts), src/render/penrose.ts draws it.
import { type Boss, type BossContext, setMode } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';

export const PENROSE = {
  hp: 40,
  /** Down to this much of it, each act goes no further. */
  floors: [0.68, 0.36, 0.06] as const,
  contactDamage: 10,
  /** Its bars: how long, how thick. */
  bar: 6,
  thick: 1.1,
  /** How high its middle hangs over the court floor. */
  height: 12,
  /** How far off its diagonal you can look and still see it whole (radians). */
  tolerance: 0.2,
  /** Turning: radians a second (phase 1, phase 2). */
  spin: [0.12, 0.22] as const,
  /** Damage it takes whole before it turns away, and how long the turn takes. */
  stagger: 3.2,
  turnTime: 1.3,
  /** Its shots: every this many seconds, from each corner. */
  every: [2.4, 1.7] as const,
  shotSpeed: 16,
  shotDamage: 10,
  /** Its strike on its own eye: warning, how wide, damage; every so many volleys. */
  strike: { warn: 1.1, radius: 3.2, damage: 18, every: [3, 2] as const },
  /** The magma its beam leaves: how long it stays (phase 1, phase 2), how wide (a little wider than the beam),
   *  its burn and the hop it throws you, how often it can burn you, and how many pools at once. */
  magma: { time: [8, 11] as const, radius: 3.4, damage: 7, hop: 9, every: 0.7, max: 6, cool: 1.2 },
  /** Its hit sphere (its core, in the middle of the triangle). */
  radius: 2.2,
  introTime: 5,
  /** In bits: how long before it goes together of its own accord and scatters again; how long you've to be on the eye
   *  that's right (and a wrong one, before it notices); snapping together; stunned, and what it takes then. */
  apart: { patience: 13, right: 0.3, wrong: 1.1, snap: 0.45, stun: 4.6, hurt: 0.8, near: 2.1, depth: [[0.38, 1.7, 0.62], [1.9, 0.45, 0.7], [0.6, 0.35, 1.6]] as const, every: 1.9 },
  /** Its court's floor in tiles: how long a struck one's gone, what falling through costs, and what it takes (you've not long to look); its
   *  strikes are narrower, so there's room on a tile to step out of one. */
  tiles: { out: 3.2, fall: 4, hurt: 1.3, strike: 2 },
  /** Between acts: what it says, and does. */
  shiftTime: 2.6,
  /** Backing off: from how near to how far, how fast, how big it's grown; the biggest it can look and be picked up; how
   *  near your crosshair. How long it's in your hand before you've had enough of it, and the throw. */
  away: { from: 26, to: 210, speed: 15, scale: 3.4, pick: 0.17, cone: 0.1, reach: 1.5, held: 7, dash: 0.45, every: 1.15, sway: 0.35 },
  dyingTime: 5.4,
};

/** Its diagonal, before it turns (unit): seen from along this (or straight against it), it's whole. */
const D = 1 / Math.sqrt(3);

export type PenroseCue = 'scatter' | 'wrong' | 'snap' | 'floor' | 'back' | 'away' | 'small' | 'taken' | 'dashed';

export interface PenroseMark {
  pos: Vec3;
  warn: number;
  /** Seconds it shows after it falls. */
  show: number;
  hit: boolean;
}

/** A pool of magma where its beam fell. */
export interface MagmaPool {
  pos: Vec3;
  /** Seconds left (it cools over its last `magma.cool`), and how long it had. */
  life: number;
  time: number;
}

export interface PenroseState {
  floorY: number;
  /** Its turn about the vertical. */
  yaw: number;
  /** Turning away: from, to, how far. */
  turn: { from: number; to: number; t: number } | null;
  /** Damage taken since it last turned away. */
  dealt: number;
  next: number;
  volleys: number;
  marks: PenroseMark[];
  magma: MagmaPool[];
  /** Whole from where you are (worked out each step). */
  whole: boolean;
  cinematic: boolean;
  act: 1 | 2 | 3 | 4;
  /** The act to start at (you got that far last time). */
  resume: 1 | 2 | 3 | 4;
  /** Changing act: to which, how long. */
  shift: { to: 2 | 3 | 4; t: number } | null;
  /** In bits: the eyes on the floor (the first's the right one), how far each bar hangs, how long it's been, how long
   *  you've stood on one, snapping together (0..1), and stunned (s left). */
  apart: { eyes: Vec3[]; depth: readonly number[]; t: number; on: number; onT: number; snap: number; stun: number; round: number } | null;
  /** Backing off: how far, which way (its bearing from the court's middle), whether it's small enough yet, in your hand
   *  (how long), and thrown down (how long). */
  away: { d: number; a: number; small: boolean; held: number | null; dash: number | null } | null;
}

export interface PenroseOut {
  shots: EnemyShot[];
  /** It turned away. */
  turned: boolean;
  /** It struck at its eye. */
  marked: Vec3 | null;
  /** Where a beam fell and melted the floor. */
  melted: Vec3[];
  /** You've just got the angle (or lost it). */
  wholeNow: boolean | null;
  /** What it's just done. */
  cue: { what: PenroseCue; at: Vec3 } | null;
  /** Thrown down: that's the end of it. */
  done: boolean;
}

export function createPenrose(pos: Vec3): PenroseState {
  return { floorY: pos.y, yaw: 0, turn: null, dealt: 0, next: 1.5, volleys: 0, marks: [], magma: [], whole: false, cinematic: false, act: 1, resume: 1, shift: null, apart: null, away: null };
}

/** Where its loose ends meet when it's whole (halfway between them): it hangs here, over the court. */
export function penroseMid(b: Boss): Vec3 {
  const w = b.penrose!.away;
  if (w) return { x: b.pos.x + Math.sin(w.a) * w.d, y: b.pos.y + PENROSE.height * (1 + Math.min(1, w.d / 90)), z: b.pos.z + Math.cos(w.a) * w.d };
  return { x: b.pos.x, y: b.pos.y + PENROSE.height + (b.penrose!.act === 1 ? Math.sin(b.t * 0.8) * 0.15 : 0), z: b.pos.z };
}

/** Turned by its yaw (about the vertical). */
function turned(b: Boss, p: Vec3): Vec3 {
  const y = b.penrose!.yaw, cs = Math.cos(y), sn = Math.sin(y);
  return { x: p.x * cs + p.z * sn, y: p.y, z: -p.x * sn + p.z * cs };
}

/** Its core: in the middle of the triangle you see when it's whole (where shots go in). */
export function penroseCentre(b: Boss): Vec3 {
  const m = penroseMid(b), k = penroseCorners(), g = penroseScale(b);
  const c = turned(b, { x: (k[0].x + k[1].x + k[2].x) / 3, y: (k[0].y + k[1].y + k[2].y) / 3, z: (k[0].z + k[1].z + k[2].z) / 3 });
  return { x: m.x + c.x * g, y: m.y + c.y * g, z: m.z + c.z * g };
}

/** Its diagonal, turned (pointing up and out): its eye on the floor is straight back down along it. */
export function penroseAxis(b: Boss): Vec3 {
  const y = b.penrose!.yaw, c = Math.cos(y), s = Math.sin(y);
  // (1,1,1)/sqrt3, turned about y by yaw
  return { x: (c + s) * D, y: D, z: (-s + c) * D };
}

/** Its eye on the floor: where you stand to see it whole (from below, looking up along the diagonal). */
export function penroseEye(b: Boss): Vec3 {
  const a = penroseAxis(b), c = penroseMid(b);
  const eyeY = b.penrose!.floorY + 1.55;
  const k = (c.y - eyeY) / a.y;
  return { x: c.x - a.x * k, y: b.penrose!.floorY, z: c.z - a.z * k };
}

/** Its eyes on the floor now: one, or (in bits) three, the first the right one. */
export const penroseEyes = (b: Boss): Vec3[] => (b.penrose!.apart ? b.penrose!.apart.eyes : b.penrose!.away ? [] : [penroseEye(b)]);

/** How its bar hangs (0..2): `k` times as far from the right eye as it should be, and `k` times as big. */
export function barDepth(b: Boss, i: number): number {
  const p = b.penrose!.apart;
  if (!p) return 1;
  const e = p.snap * p.snap * (3 - 2 * p.snap), out = Math.min(1, p.t / 0.6);
  return 1 + (p.depth[i] - 1) * (1 - e) * (p.stun > 0 ? 0 : out);
}

/** How big it is (it grows as it goes: you can't miss it). */
export const penroseScale = (b: Boss): number => (b.penrose!.away ? 1 + (PENROSE.away.scale - 1) * Math.min(1, b.penrose!.away.d / 90) : 1);

/** How big it looks from here (its size over how far). */
export function penroseLooks(b: Boss, eye: Vec3): number {
  const c = penroseCentre(b);
  return (penroseScale(b) * PENROSE.bar * 1.5) / Math.max(0.1, Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z));
}

/** Small enough, and right there: you could just pick it up. */
export function penroseInReach(b: Boss, eye: Vec3, look: Vec3): boolean {
  const w = b.penrose?.away;
  if (!w || b.mode !== 'away' || w.held !== null || !w.small) return false;
  const c = penroseCentre(b), dx = c.x - eye.x, dy = c.y - eye.y, dz = c.z - eye.z, d = Math.hypot(dx, dy, dz);
  return (dx * look.x + dy * look.y + dz * look.z) / d > Math.cos(PENROSE.away.cone);
}
export function takePenrose(b: Boss): void {
  b.penrose!.away!.held = 0;
  b.penrose!.marks = [];
}
/** Down it goes. */
export function dashPenrose(b: Boss): boolean {
  const w = b.penrose?.away;
  if (!w || w.held === null || w.held < 0.5 || w.dash !== null) return false;
  w.dash = 0;
  return true;
}

/** It goes no further down than this till its act's done. */
export const penroseFloor = (b: Boss): number => (b.penrose!.act < 4 ? PENROSE.hp * PENROSE.floors[b.penrose!.act - 1] : b.penrose!.away?.dash != null ? 0 : 0.01);
/** How much of a hit it takes. */
export const penroseTakes = (b: Boss, dmg: number): number => (b.penrose!.apart ? dmg * PENROSE.apart.hurt : b.penrose!.act === 3 ? dmg * PENROSE.tiles.hurt : dmg);

/** Whole from this eye? */
export function seenWhole(b: Boss, eye: Vec3): boolean {
  const c = penroseMid(b), a = penroseAxis(b);
  const dx = eye.x - c.x, dy = eye.y - c.y, dz = eye.z - c.z, d = Math.hypot(dx, dy, dz) || 1;
  const cos = Math.abs(dx * a.x + dy * a.y + dz * a.z) / d;
  return cos > Math.cos(PENROSE.tolerance);
}

/** Its four corners, in its own terms (from the middle of its loose ends): bars along x, then y, then z. Seen
 *  along (1,1,1) from anywhere on the line through the first and the last, they're the same point. */
export function penroseCorners(): Vec3[] {
  const h = PENROSE.bar / 2;
  return [{ x: -h, y: -h, z: -h }, { x: h, y: -h, z: -h }, { x: h, y: h, z: -h }, { x: h, y: h, z: h }];
}

/** Its corners in the world. */
export function penroseCornersAt(b: Boss): Vec3[] {
  const m = penroseMid(b), g = penroseScale(b), ap = b.penrose!.apart;
  return penroseCorners().map((p, i) => {
    const q = turned(b, p), at = { x: m.x + q.x * g, y: m.y + q.y * g, z: m.z + q.z * g };
    if (!ap) return at;
    // (in bits: each corner's out along the right eye's line of sight, with its bar)
    const e = ap.eyes[0], k = barDepth(b, Math.min(2, i));
    return { x: e.x + (at.x - e.x) * k, y: e.y + 1.55 + (at.y - e.y - 1.55) * k, z: e.z + (at.z - e.z) * k };
  });
}

export const penroseOpen = (b: Boss): boolean => {
  const s = b.penrose;
  if (!s || s.shift) return false;
  if (s.act === 4) return s.away?.dash != null;
  return (b.mode === 'idle' || b.mode === 'volley') && (s.apart ? s.apart.stun > 0 : s.whole) && b.hp > penroseFloor(b);
};

/** (In bits there's nothing there to hit, till it's together.) */
export const penroseTangible = (b: Boss): boolean => (b.mode === 'idle' || b.mode === 'volley' || b.mode === 'reorient') && (!b.penrose!.apart || b.penrose!.apart.stun > 0) || (b.mode === 'away' && b.penrose!.away?.dash != null);

/** It's high up: only its strikes and shots can reach you. */
export function penroseTouches(_b: Boss, _box: Box): boolean {
  return false;
}

/** Standing in a pool of magma (on the floor, not over it), and it's still hot. */
export function inMagma(m: MagmaPool, feet: Vec3): boolean {
  return m.life > PENROSE.magma.cool * 0.5 && Math.hypot(feet.x - m.pos.x, feet.z - m.pos.z) < PENROSE.magma.radius && feet.y < m.pos.y + 0.35 && feet.y > m.pos.y - 1;
}

/** How wide its strikes are now. */
export const strikeRadius = (b: Boss): number => (b.penrose!.act === 3 ? PENROSE.tiles.strike : PENROSE.strike.radius);

export function penroseMarkHits(m: PenroseMark, feet: Vec3, radius: number = PENROSE.strike.radius): boolean {
  return !m.hit && m.warn <= 0 && m.show > 0.25 && Math.hypot(feet.x - m.pos.x, feet.z - m.pos.z) < radius && feet.y < m.pos.y + 3;
}

/** A hit landed (it was whole): enough of them and it turns away. */
export function penroseHurt(b: Boss, dmg: number): void {
  const s = b.penrose!;
  s.dealt += dmg;
  if (b.hp <= penroseFloor(b) && s.act < 4) return startShift(b, (s.act + 1) as 2 | 3 | 4);
  if (s.apart) return;
  if (s.dealt >= PENROSE.stagger && b.hp > 0) turnAway(b);
}

function turnAway(b: Boss): void {
  const s = b.penrose!;
  s.dealt = 0;
  // Round by a third to two-thirds of a turn, the way it isn't already going
  const by = (Math.PI * 2) / 3 + ((s.volleys * 0.37) % 1) * (Math.PI * 2) / 3;
  // (over its tiles, only ever by eighths: its eye's always on a shy one)
  const eighth = Math.PI / 4;
  s.turn = { from: s.yaw, to: s.act === 3 ? Math.round(s.yaw / eighth) * eighth + (s.volleys % 2 ? 3 : 5) * eighth : s.yaw + by, t: 0 };
  setMode(b, 'reorient');
}

function startShift(b: Boss, to: 2 | 3 | 4): void {
  const s = b.penrose!;
  s.shift = { to, t: 0 };
  s.turn = null;
  s.marks = [];
  s.dealt = 0;
  setMode(b, 'transform');
}

/** Into bits, round some other eye. */
function scatter(b: Boss): void {
  const s = b.penrose!, round = (s.apart?.round ?? -1) + 1;
  s.yaw += (Math.PI * 2) / 3 * (1 + (round % 2)) + 0.5 + ((round * 0.618) % 1) * 1.2;
  const keep = s.apart;
  s.apart = null;
  const at = (yaw: number) => { const was = s.yaw; s.yaw = yaw; const e = penroseEye(b); s.yaw = was; return e; };
  s.apart = { eyes: [at(s.yaw), at(s.yaw + 1.9), at(s.yaw - 1.9)], depth: PENROSE.apart.depth[round % 3], t: 0, on: -1, onT: 0, snap: 0, stun: 0, round };
  if (keep) s.next = 1.2;
}

/** Skip straight to an act (you got that far last time). */
export function penroseAct(b: Boss, act: 2 | 3 | 4): void {
  const s = b.penrose!;
  s.act = act;
  s.apart = null;
  s.away = null;
  s.next = 1.4;
  s.volleys = 0;
  s.magma = [];
  b.hp = Math.min(b.hp, PENROSE.hp * PENROSE.floors[act - 2]);
  if (act === 2) scatter(b);
  if (act === 3) s.yaw = Math.round(s.yaw / (Math.PI / 4)) * (Math.PI / 4);
  if (act === 4) s.away = { d: 0, a: Math.PI, small: false, held: null, dash: null };
}

export function stepPenrose(b: Boss, dt: number, ctx: BossContext): PenroseOut {
  const s = b.penrose!;
  const out: PenroseOut = { shots: [], turned: false, marked: null, wholeNow: null, melted: [], cue: null, done: false };
  const half = s.act > 1 || b.hp <= PENROSE.hp * 0.84 ? 1 : 0;
  // Its marks: when one falls, the floor under it melts
  for (const m of s.marks) {
    if (m.warn > 0) {
      m.warn -= dt;
      if (m.warn <= 0 && b.mode !== 'dying' && b.mode !== 'dead') {
        const t = PENROSE.magma.time[s.act > 1 ? 0 : half] * (s.act === 4 ? 0.5 : 1);
        if (s.act !== 3) s.magma.push({ pos: { ...m.pos }, life: t, time: t });
        if (s.magma.length > PENROSE.magma.max) s.magma.shift();
        out.melted.push({ ...m.pos });
      }
    } else m.show -= dt;
  }
  s.marks = s.marks.filter((m) => m.warn > 0 || m.show > 0);
  for (const p of s.magma) p.life -= dt * (b.mode === 'dying' || b.mode === 'dead' ? 4 : 1); // (beaten: it all cools)
  s.magma = s.magma.filter((p) => p.life > 0);
  const was = s.whole;
  s.whole = !!ctx.eye && (s.apart ? s.apart.stun > 0 : seenWhole(b, ctx.eye)) && !s.away && b.mode !== 'intro' && b.mode !== 'dormant';
  if (s.whole !== was) out.wholeNow = s.whole;
  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      // It builds itself, bar by bar, turning till it's seen whole from where you stand
      s.yaw += dt * 0.5;
      if (b.t >= PENROSE.introTime) {
        s.cinematic = false;
        s.next = 1.2;
        setMode(b, 'idle');
        if (s.resume > 1) { startShift(b, s.resume as 2 | 3 | 4); s.shift!.t = PENROSE.shiftTime - 0.8; }
      }
      break;
    case 'transform': {
      const k = s.shift!;
      k.t += dt;
      s.yaw += dt * 5 * Math.min(1, k.t);
      if (k.t >= PENROSE.shiftTime) {
        s.shift = null;
        penroseAct(b, k.to);
        out.cue = { what: k.to === 2 ? 'scatter' : k.to === 3 ? 'floor' : 'away', at: penroseCentre(b) };
        setMode(b, k.to === 4 ? 'away' : 'idle');
      }
      break;
    }
    case 'away': {
      const w = s.away!, A = PENROSE.away;
      if (w.dash !== null) {
        w.dash += dt;
        if (w.dash >= A.dash) out.done = true;
        break;
      }
      if (w.held !== null) {
        w.held += dt;
        if (w.held > A.held) dashPenrose(b);
        break;
      }
      s.yaw += dt * 0.7;
      w.d = Math.min(A.to, w.d + A.speed * (0.5 + w.d / 70) * dt);
      w.a = Math.PI + Math.sin(b.t * 0.55) * A.sway;
      if (!w.small && ctx.eye && w.d > 40 && penroseLooks(b, ctx.eye) < A.pick) {
        w.small = true;
        out.cue = { what: 'small', at: penroseCentre(b) };
      }
      s.next -= dt;
      if (s.next <= 0) {
        s.next = A.every;
        s.volleys++;
        const lead = s.volleys % 3 === 0 ? 0 : 1, at = { x: ctx.chest.x + Math.sin(s.volleys * 2.4) * 2.6 * lead, y: s.floorY, z: ctx.chest.z + Math.cos(s.volleys * 2.4) * 2.6 * lead };
        s.marks.push({ pos: at, warn: PENROSE.strike.warn, show: 0.6, hit: false });
        out.marked = at;
      }
      break;
    }
    case 'idle':
      if (s.apart) { stepApart(b, dt, ctx, out); break; }
      s.yaw += (s.act === 3 ? 0 : PENROSE.spin[half]) * dt;
      s.next -= dt;
      if (s.next <= 0) setMode(b, 'volley');
      break;
    case 'volley': {
      if (s.act !== 3) s.yaw += PENROSE.spin[half] * dt * 0.5;
      if (b.t >= 0.5) {
        // From each corner but the hidden one, straight at you
        for (const c of penroseCornersAt(b).slice(0, 3)) {
          const dx = ctx.chest.x - c.x, dy = ctx.chest.y - c.y, dz = ctx.chest.z - c.z, d = Math.hypot(dx, dy, dz) || 1;
          const v = PENROSE.shotSpeed;
          out.shots.push({ pos: { ...c }, vel: { x: (dx / d) * v, y: (dy / d) * v, z: (dz / d) * v }, life: ENEMY_SHOT.life * 3, look: 'shard', damage: PENROSE.shotDamage });
        }
        s.volleys++;
        // Every few volleys: a strike on its own eye
        if (s.volleys % PENROSE.strike.every[half] === 0) {
          const at = penroseEye(b);
          s.marks.push({ pos: at, warn: PENROSE.strike.warn, show: 0.6, hit: false });
          out.marked = at;
          // Half beaten: one on you as well (unless you're on its eye: that one's coming anyway)
          if (s.act === 3) { s.next = PENROSE.every[half]; setMode(b, 'idle'); break; }
          const you = { x: ctx.chest.x, y: s.floorY, z: ctx.chest.z };
          if (half && Math.hypot(you.x - at.x, you.z - at.z) > PENROSE.strike.radius * 1.5) s.marks.push({ pos: you, warn: PENROSE.strike.warn * 1.15, show: 0.6, hit: false });
        }
        s.next = PENROSE.every[half];
        setMode(b, 'idle');
      }
      break;
    }
    case 'reorient': {
      const t = s.turn!;
      t.t += dt;
      const k = Math.min(1, t.t / PENROSE.turnTime);
      s.yaw = t.from + (t.to - t.from) * k * k * (3 - 2 * k);
      if (k >= 1) {
        s.turn = null;
        s.next = 1;
        out.turned = true;
        setMode(b, 'idle');
      }
      break;
    }
    case 'dying':
      // (thrown down, it's the size it always was, back over the middle)
      s.away = s.apart = s.shift = null;
      s.whole = true;
      s.yaw += dt * 1.2;
      if (b.t >= PENROSE.dyingTime) setMode(b, 'dead');
      break;
  }
  return out;
}

/** In bits: waiting for you to find the eye that's right; then together, and stunned; then in bits again. */
function stepApart(b: Boss, dt: number, ctx: BossContext, out: PenroseOut): void {
  const s = b.penrose!, p = s.apart!, A = PENROSE.apart;
  p.t += dt;
  if (p.snap > 0 || p.stun > 0) {
    if (p.stun === 0) {
      p.snap = Math.min(1, p.snap + dt / A.snap);
      if (p.snap >= 1) { p.stun = A.stun; out.cue = { what: 'snap', at: penroseCentre(b) }; }
    } else {
      p.stun = Math.max(0, p.stun - dt);
      if (p.stun === 0) { scatter(b); out.cue = { what: 'scatter', at: penroseCentre(b) }; }
    }
    return;
  }
  // Which eye you're on
  const f = ctx.feet, on = p.eyes.findIndex((e) => Math.hypot(f.x - e.x, f.z - e.z) < A.near && Math.abs(f.y - s.floorY) < 0.6);
  p.onT = on >= 0 && on === p.on ? p.onT + dt : 0;
  p.on = on;
  if (on === 0 && p.onT >= A.right) {
    const c = penroseCentre(b), e = ctx.eye ?? ctx.chest, l = ctx.look, d = Math.hypot(c.x - e.x, c.y - e.y, c.z - e.z) || 1;
    if (!l || ((c.x - e.x) * l.x + (c.y - e.y) * l.y + (c.z - e.z) * l.z) / d > Math.cos(0.42)) { p.snap = 0.001; s.marks = []; return; }
  }
  if (on > 0 && p.onT >= A.wrong) {
    p.onT = -1.5;
    const at = { ...p.eyes[on] };
    s.marks.push({ pos: at, warn: PENROSE.strike.warn * 0.8, show: 0.6, hit: false });
    out.cue = { what: 'wrong', at };
  }
  // It fires from its bits, near and far
  s.next -= dt;
  if (s.next <= 0) {
    s.next = A.every;
    const c = penroseCornersAt(b)[s.volleys++ % 3], dx = ctx.chest.x - c.x, dy = ctx.chest.y - c.y, dz = ctx.chest.z - c.z, d = Math.hypot(dx, dy, dz) || 1;
    for (const a of [-0.16, 0, 0.16]) {
      const v = PENROSE.shotSpeed, cs = Math.cos(a), sn = Math.sin(a);
      out.shots.push({ pos: { ...c }, vel: { x: ((dx * cs + dz * sn) / d) * v, y: (dy / d) * v, z: ((dz * cs - dx * sn) / d) * v }, life: ENEMY_SHOT.life * 3, look: 'shard', damage: PENROSE.shotDamage });
    }
  }
  if (p.t > A.patience) { scatter(b); out.cue = { what: 'scatter', at: penroseCentre(b) }; }
}
