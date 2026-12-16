// SCALE (the walker mission's boss, docs/story.md): a scale gizmo come to life. A pale cube with an eye, and
// three arms out of it, one along each axis (X red, out to its side; Y green, straight up; Z blue, out in
// front), each ending in a handle: a cube you'd drag to make a thing bigger. CULL's lieutenant for size: it has
// shrunk a whole town to a toy (houses round your ankles), and grown itself to match its master's machines.
//  - Big (most of the fight): it towers, drifting after you, and it's armoured all over: shots glance off it.
//    It slams down (a ring of shock rolls out across the street: hop it), and lobs cubes that grow as they fly.
//    Its three handles glow: shoot one to bits and it loses its grip on its size, and it shrinks.
//  - Small: a two-metre cube, fast, dashing at you, its eye open: now it can be hurt (shots, the cannon, and a
//    stomp best of all). A few seconds and it grows back, with one handle fewer.
//  - All three handles gone, it can't grow at all: small for good, faster, till it breaks.
// Pure logic: the sim keeps it (src/game/sim.ts), src/render/scale.ts draws it.
import { type Boss, type BossContext, setMode } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';

export const SCALE = {
  hp: 72, // (the walker fires two bolts at a time now, and ten-rocket salvos: thicker armour to match)
  contactDamage: 10,
  /** Its size: 1 small, `big` at full height. */
  big: 3.6,
  /** At size 1: the cube's half-width, how high its middle floats, how long each arm is, a handle's half-width. */
  core: 1,
  float: 1.6,
  arm: 2.1,
  handle: 0.45,
  /** Each handle takes this much (the walker's bolts do 0.5, two at a time; its cannon 4; a rocket 1.6, ten to a salvo; a dive onto it 8). */
  handleHp: 20,
  /** Big: how fast it drifts after you, and how close it'll come. */
  drift: 2.2,
  keep: 17,
  /** Seconds between its attacks, big. */
  every: 2.6,
  /** Its slam: the rise, then the ring (speed, how far, its damage). */
  slam: { rise: 0.9, fall: 0.25, ringSpeed: 13, ringMax: 34, damage: 12 },
  /** Its cubes: how many, how fast, their damage. */
  volley: { count: 5, speed: 15, damage: 8, spread: 0.18, wind: 0.7, gravity: 9, blast: 2.2 },
  /** Shrinking and growing (s), and how long it stays small. */
  shrinkTime: 1.2,
  growTime: 1.6,
  smallTime: 7.5,
  /** Small: a dash at you (speed, how long), and the pause between. Faster when it can't grow any more. */
  dash: { speed: 13, time: 0.75, pause: [0.9, 0.55] as const },
  /** Come down on it small (a dive, or the stomp after): it's knocked away from you (speed, for how long), and
   *  it's a while before it dashes again; it can't hurt you while it's flying back. */
  punt: { speed: 30, time: 0.55, stun: 1.6 },
  introTime: 5.5,
  dyingTime: 2.6,
};

export type Axis = 'x' | 'y' | 'z';
export const AXES: Axis[] = ['x', 'y', 'z'];

/** A ring of shock rolling out from its slam. */
export interface ScaleRing {
  centre: Vec3;
  r: number;
  hit: boolean;
}

export interface ScaleState {
  /** Its size now (1 small .. SCALE.big). */
  size: number;
  floorY: number;
  /** Where it may go: the plaza. */
  min: Vec3;
  max: Vec3;
  /** Each handle's health (0: broken off). */
  handles: Record<Axis, number>;
  /** Seconds till the next attack (big), or the next dash (small). */
  next: number;
  attacks: number;
  rings: ScaleRing[];
  /** A dash: which way, and how long left. */
  dash: { x: number; z: number; t: number } | null;
  /** The first time: it grows itself out of a street lamp. */
  cinematic: boolean;
  /** For the renderer: the slam's lift (0..1), the volley's wind-up (0..1). */
  lift: number;
  wind: number;
  /** Seconds it's been small this time. */
  small: number;
  /** Knocked back (which way, and how long left), or null. */
  punt: { x: number; z: number; t: number } | null;
}

export interface ScaleOut {
  shots: EnemyShot[];
  slam: Vec3 | null;
  shrink: boolean;
  grow: boolean;
  dashed: boolean;
  /** A handle broke off (which). */
  broke: Axis | null;
}

export function createScale(pos: Vec3, arena: Vec3[]): ScaleState {
  const xs = arena.map((p) => p.x), zs = arena.map((p) => p.z);
  return {
    size: SCALE.big,
    floorY: pos.y,
    min: { x: Math.min(...xs, pos.x - 20), y: pos.y, z: Math.min(...zs, pos.z - 20) },
    max: { x: Math.max(...xs, pos.x + 20), y: pos.y, z: Math.max(...zs, pos.z + 20) },
    handles: { x: SCALE.handleHp, y: SCALE.handleHp, z: SCALE.handleHp },
    next: SCALE.every,
    attacks: 0,
    rings: [],
    dash: null,
    cinematic: false,
    lift: 0,
    wind: 0,
    small: 0,
    punt: null,
  };
}

export const handlesLeft = (b: Boss): number => AXES.filter((a) => b.scale!.handles[a] > 0).length;

/** Its middle (where its cube is). */
export function scaleCentre(b: Boss): Vec3 {
  const s = b.scale!;
  return { x: b.pos.x, y: b.pos.y + SCALE.float * s.size + s.lift * 3 * s.size * 0.4, z: b.pos.z };
}

export const scaleRadius = (b: Boss): number => SCALE.core * b.scale!.size;

/** Its handles' places: X out to its right, Y straight up, Z out in front (toward where it faces). */
export function handlePos(b: Boss, a: Axis): Vec3 {
  const c = scaleCentre(b), k = SCALE.arm * b.scale!.size + SCALE.core * b.scale!.size;
  const fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
  const rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
  if (a === 'x') return { x: c.x + rx * k, y: c.y, z: c.z + rz * k };
  if (a === 'y') return { x: c.x, y: c.y + k, z: c.z };
  return { x: c.x + fx * k, y: c.y, z: c.z + fz * k };
}

export const handleRadius = (b: Boss): number => SCALE.handle * b.scale!.size * 0.9 + 0.4;

/** Small (or on the way down, or back up): it can be hurt. */
export const scaleOpen = (b: Boss): boolean => b.mode === 'dazed' || b.mode === 'dash' || b.mode === 'sink';

export const scaleTangible = (b: Boss): boolean => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';

/** Big: its handles are there to shoot. */
export const handlesUp = (b: Boss): boolean => b.mode === 'idle' || b.mode === 'slam' || b.mode === 'volley';

/** A hit on a handle: true if that broke it off (and it starts to shrink). */
export function hitHandle(b: Boss, a: Axis, dmg: number): boolean {
  const s = b.scale!;
  if (!handlesUp(b) || s.handles[a] <= 0) return false;
  s.handles[a] = Math.max(0, s.handles[a] - dmg);
  b.flash = 0.12;
  if (s.handles[a] > 0) return false;
  s.rings = [];
  s.lift = 0;
  s.wind = 0;
  setMode(b, 'sink'); // shrinking
  return true;
}

export function scaleTouches(b: Boss, box: Box): boolean {
  if (!scaleTangible(b)) return false;
  const c = scaleCentre(b), r = scaleRadius(b);
  const x = Math.max(box.min.x, Math.min(c.x, box.max.x)), y = Math.max(box.min.y, Math.min(c.y, box.max.y)), z = Math.max(box.min.z, Math.min(c.z, box.max.z));
  return Math.abs(x - c.x) < r && Math.abs(y - c.y) < r && Math.abs(z - c.z) < r;
}

/** The ring catches you if your feet are on the ground where it is. */
export function scaleRingHits(w: ScaleRing, feet: Vec3): boolean {
  if (w.hit) return false;
  const d = Math.hypot(feet.x - w.centre.x, feet.z - w.centre.z);
  return Math.abs(d - w.r) < 0.9 && feet.y < w.centre.y + 0.9 && feet.y > w.centre.y - 1.5;
}

const clampIn = (s: ScaleState, p: Vec3, pad: number) => {
  p.x = Math.max(s.min.x + pad, Math.min(s.max.x - pad, p.x));
  p.z = Math.max(s.min.z + pad, Math.min(s.max.z - pad, p.z));
};

/**
 * Come down on it while it's small (the walker's dive, or the heavier stomp after one): it's knocked away from
 * `from`, any dash it was on is over, and it waits a while before the next. True if it was knocked back.
 */
export function puntScale(b: Boss, from: Vec3): boolean {
  const s = b.scale!;
  if (s.size > 1.5 || !(b.mode === 'dazed' || b.mode === 'dash')) return false;
  let dx = b.pos.x - from.x, dz = b.pos.z - from.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.1) [dx, dz] = [-Math.sin(b.yaw), -Math.cos(b.yaw)]; // (right on top of it: back the way it faces)
  const l = Math.hypot(dx, dz) || 1;
  s.punt = { x: dx / l, z: dz / l, t: SCALE.punt.time };
  s.dash = null;
  s.next = Math.max(s.next, SCALE.punt.stun);
  if (b.mode === 'dash') setMode(b, 'dazed');
  return true;
}

export function stepScale(b: Boss, dt: number, ctx: BossContext): ScaleOut {
  const s = b.scale!;
  const out: ScaleOut = { shots: [], slam: null, shrink: false, grow: false, dashed: false, broke: null };
  // Knocked back: sliding away, slowing
  if (s.punt) {
    const P = SCALE.punt, k = s.punt.t / P.time;
    b.pos.x += s.punt.x * P.speed * k * dt;
    b.pos.z += s.punt.z * P.speed * k * dt;
    clampIn(s, b.pos, 1.5);
    s.punt.t -= dt;
    if (s.punt.t <= 0) s.punt = null;
  }
  // Its rings roll on whatever it's doing
  for (const w of s.rings) w.r += SCALE.slam.ringSpeed * dt;
  s.rings = s.rings.filter((w) => w.r < SCALE.slam.ringMax);
  const face = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };
  const toward = (speed: number) => {
    const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
    if (d > SCALE.keep) {
      b.pos.x += (dx / d) * speed * dt;
      b.pos.z += (dz / d) * speed * dt;
    }
    clampIn(s, b.pos, s.size * SCALE.core + 1);
  };
  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro': {
      // It grows itself up out of nothing, then it's on you
      const k = Math.min(1, b.t / SCALE.introTime);
      s.size = 0.15 + (SCALE.big - 0.15) * k * k * (3 - 2 * k);
      b.introFill = k;
      face();
      if (b.t >= SCALE.introTime) {
        s.size = SCALE.big;
        s.cinematic = false;
        s.next = 1.2;
        setMode(b, 'idle');
      }
      break;
    }
    case 'idle': {
      face();
      toward(SCALE.drift);
      s.next -= dt;
      if (s.next <= 0) {
        s.attacks++;
        setMode(b, s.attacks % 3 === 0 ? 'volley' : 'slam');
      }
      break;
    }
    case 'slam': {
      // Up it goes, then down, hard: a ring rolls out from where it lands
      const { rise, fall } = SCALE.slam;
      if (b.t < rise) s.lift = b.t / rise;
      else s.lift = Math.max(0, 1 - (b.t - rise) / fall);
      if (b.t >= rise + fall && s.lift === 0 && !out.slam) {
        const at = { x: b.pos.x, y: s.floorY, z: b.pos.z };
        s.rings.push({ centre: at, r: SCALE.core * s.size, hit: false });
        out.slam = at;
        s.next = SCALE.every;
        setMode(b, 'idle');
      }
      break;
    }
    case 'volley': {
      // Winds back, then lobs its cubes at you, fanned (they grow as they fly: the renderer)
      face();
      s.wind = Math.min(1, b.t / SCALE.volley.wind);
      if (b.t >= SCALE.volley.wind) {
        const from = handlePos(b, 'z');
        const dx = ctx.chest.x - from.x, dy = ctx.chest.y - from.y, dz = ctx.chest.z - from.z;
        const flat = Math.hypot(dx, dz) || 1;
        const base = Math.atan2(dx, dz), pitch = Math.atan2(dy, flat);
        const n = SCALE.volley.count, v = SCALE.volley.speed;
        for (let i = 0; i < n; i++) {
          const a = base + (i - (n - 1) / 2) * SCALE.volley.spread;
          // Lobbed: up enough to come down on you (it falls), bursting where it lands
          const tFlight = flat / (v * Math.cos(pitch) || 1);
          out.shots.push({
            pos: { ...from },
            vel: { x: Math.sin(a) * Math.cos(pitch) * v, y: Math.sin(pitch) * v + 0.5 * SCALE.volley.gravity * tFlight, z: Math.cos(a) * Math.cos(pitch) * v },
            life: ENEMY_SHOT.life * 3,
            look: 'block',
            gravity: SCALE.volley.gravity,
            blast: SCALE.volley.blast,
            damage: SCALE.volley.damage,
          });
        }
        s.wind = 0;
        s.next = SCALE.every;
        setMode(b, 'idle');
      }
      break;
    }
    case 'sink': {
      // A handle's gone: it shrinks (down to a two-metre cube), and it's open
      if (b.t < dt * 1.5) out.shrink = true;
      const k = Math.min(1, b.t / SCALE.shrinkTime);
      const from = s.size;
      s.size = from + (1 - from) * Math.min(1, k * 2 + 0.05);
      if (b.t >= SCALE.shrinkTime) {
        s.size = 1;
        s.small = 0;
        s.next = 0.6;
        s.dash = null;
        setMode(b, 'dazed');
      }
      break;
    }
    case 'dazed': {
      // Small: it pauses, then dashes at you; a while of that, then it grows back (if it can)
      face();
      s.small += dt;
      s.next -= dt;
      if (s.next <= 0) {
        const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
        s.dash = { x: dx / d, z: dz / d, t: SCALE.dash.time };
        out.dashed = true;
        setMode(b, 'dash');
        break;
      }
      if (handlesLeft(b) > 0 && s.small >= SCALE.smallTime) {
        out.grow = true;
        setMode(b, 'reorient'); // growing back
      }
      break;
    }
    case 'dash': {
      const d = s.dash!;
      b.pos.x += d.x * SCALE.dash.speed * dt;
      b.pos.z += d.z * SCALE.dash.speed * dt;
      clampIn(s, b.pos, 1.5);
      d.t -= dt;
      s.small += dt;
      if (d.t <= 0) {
        s.dash = null;
        s.next = SCALE.dash.pause[handlesLeft(b) > 0 ? 0 : 1];
        setMode(b, 'dazed');
      }
      break;
    }
    case 'reorient': {
      // Growing back
      const k = Math.min(1, b.t / SCALE.growTime);
      s.size = 1 + (SCALE.big - 1) * k * k * (3 - 2 * k);
      clampIn(s, b.pos, s.size * SCALE.core + 1);
      if (b.t >= SCALE.growTime) {
        s.size = SCALE.big;
        s.small = 0;
        s.next = 1.4;
        setMode(b, 'idle');
      }
      break;
    }
    case 'dying': {
      // It loses hold of its size: it flickers big and small, then pops
      s.size = 1 + Math.abs(Math.sin(b.t * 9)) * (1 - b.t / SCALE.dyingTime) * 2;
      if (b.t >= SCALE.dyingTime) setMode(b, 'dead');
      break;
    }
  }
  return out;
}
