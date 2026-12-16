// VANTAGE (the impossible stage's boss, docs/story.md): CULL's lieutenant for the point of view. An impossible
// triangle hanging over its court: three square bars, one along each axis, end to end. Its two loose ends are
// nowhere near each other, but seen along its diagonal they meet, and it's a closed triangle that can't exist.
// It's only real, only WHOLE, from there: anywhere else, your shots go through the gap in it.
//  - It hangs high over the court, turning slowly. Its diagonal points down at the floor: where it lands, its eye
//    shows on the floor (a ring): stand there, look up at it, and it's whole; its core lights up, and it can be hurt.
//  - Hurt enough, it turns away (snaps round to a new angle): find it again.
//  - It fires from its three corners, and it knows where you'd have to stand: it drops a strike on its own eye
//    now and then (get off it, then back on).
//  - Where its beam falls, the stone melts: a pool of magma that burns you (and throws you out) for a while,
//    so its eye can drift into fire. Half beaten, its beam falls on you too, not just its eye.
//  - Half beaten, it turns faster and strikes more.
// Pure logic: the sim keeps it (src/game/sim.ts), src/render/penrose.ts draws it.
import { type Boss, type BossContext, setMode } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';

export const PENROSE = {
  hp: 30,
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
  dyingTime: 2.5,
};

/** Its diagonal, before it turns (unit): seen from along this (or straight against it), it's whole. */
const D = 1 / Math.sqrt(3);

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
}

export function createPenrose(pos: Vec3): PenroseState {
  return { floorY: pos.y, yaw: 0, turn: null, dealt: 0, next: 1.5, volleys: 0, marks: [], magma: [], whole: false, cinematic: false };
}

/** Where its loose ends meet when it's whole (halfway between them): it hangs here, over the court. */
export function penroseMid(b: Boss): Vec3 {
  return { x: b.pos.x, y: b.pos.y + PENROSE.height + Math.sin(b.t * 0.8) * 0.15, z: b.pos.z };
}

/** Turned by its yaw (about the vertical). */
function turned(b: Boss, p: Vec3): Vec3 {
  const y = b.penrose!.yaw, cs = Math.cos(y), sn = Math.sin(y);
  return { x: p.x * cs + p.z * sn, y: p.y, z: -p.x * sn + p.z * cs };
}

/** Its core: in the middle of the triangle you see when it's whole (where shots go in). */
export function penroseCentre(b: Boss): Vec3 {
  const m = penroseMid(b), k = penroseCorners();
  const c = turned(b, { x: (k[0].x + k[1].x + k[2].x) / 3, y: (k[0].y + k[1].y + k[2].y) / 3, z: (k[0].z + k[1].z + k[2].z) / 3 });
  return { x: m.x + c.x, y: m.y + c.y, z: m.z + c.z };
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
  const m = penroseMid(b);
  return penroseCorners().map((p) => {
    const q = turned(b, p);
    return { x: m.x + q.x, y: m.y + q.y, z: m.z + q.z };
  });
}

export const penroseOpen = (b: Boss): boolean => !!b.penrose?.whole && (b.mode === 'idle' || b.mode === 'volley');

export const penroseTangible = (b: Boss): boolean => b.mode === 'idle' || b.mode === 'volley' || b.mode === 'reorient';

/** It's high up: only its strikes and shots can reach you. */
export function penroseTouches(_b: Boss, _box: Box): boolean {
  return false;
}

/** Standing in a pool of magma (on the floor, not over it), and it's still hot. */
export function inMagma(m: MagmaPool, feet: Vec3): boolean {
  return m.life > PENROSE.magma.cool * 0.5 && Math.hypot(feet.x - m.pos.x, feet.z - m.pos.z) < PENROSE.magma.radius && feet.y < m.pos.y + 0.35 && feet.y > m.pos.y - 1;
}

export function penroseMarkHits(m: PenroseMark, feet: Vec3): boolean {
  return !m.hit && m.warn <= 0 && m.show > 0.25 && Math.hypot(feet.x - m.pos.x, feet.z - m.pos.z) < PENROSE.strike.radius && feet.y < m.pos.y + 3;
}

/** A hit landed (it was whole): enough of them and it turns away. */
export function penroseHurt(b: Boss, dmg: number): void {
  const s = b.penrose!;
  s.dealt += dmg;
  if (s.dealt >= PENROSE.stagger && b.hp > 0) turnAway(b);
}

function turnAway(b: Boss): void {
  const s = b.penrose!;
  s.dealt = 0;
  // Round by a third to two-thirds of a turn, the way it isn't already going
  const by = (Math.PI * 2) / 3 + ((s.volleys * 0.37) % 1) * (Math.PI * 2) / 3;
  s.turn = { from: s.yaw, to: s.yaw + by, t: 0 };
  setMode(b, 'reorient');
}

export function stepPenrose(b: Boss, dt: number, ctx: BossContext): PenroseOut {
  const s = b.penrose!;
  const out: PenroseOut = { shots: [], turned: false, marked: null, wholeNow: null, melted: [] };
  const half = b.hp <= PENROSE.hp / 2 ? 1 : 0;
  // Its marks: when one falls, the floor under it melts
  for (const m of s.marks) {
    if (m.warn > 0) {
      m.warn -= dt;
      if (m.warn <= 0 && b.mode !== 'dying' && b.mode !== 'dead') {
        const t = PENROSE.magma.time[half];
        s.magma.push({ pos: { ...m.pos }, life: t, time: t });
        if (s.magma.length > PENROSE.magma.max) s.magma.shift();
        out.melted.push({ ...m.pos });
      }
    } else m.show -= dt;
  }
  s.marks = s.marks.filter((m) => m.warn > 0 || m.show > 0);
  for (const p of s.magma) p.life -= dt * (b.mode === 'dying' || b.mode === 'dead' ? 4 : 1); // (beaten: it all cools)
  s.magma = s.magma.filter((p) => p.life > 0);
  const was = s.whole;
  s.whole = !!ctx.eye && seenWhole(b, ctx.eye) && b.mode !== 'intro' && b.mode !== 'dormant';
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
      }
      break;
    case 'idle':
      s.yaw += PENROSE.spin[half] * dt;
      s.next -= dt;
      if (s.next <= 0) setMode(b, 'volley');
      break;
    case 'volley': {
      s.yaw += PENROSE.spin[half] * dt * 0.5;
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
      s.yaw += dt * 3;
      if (b.t >= PENROSE.dyingTime) setMode(b, 'dead');
      break;
  }
  return out;
}
