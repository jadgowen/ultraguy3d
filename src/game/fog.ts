// FOG, CULL's fifth lieutenant (docs/story.md): a creature that hides in its own mist. It has Pip.
// You can't see it, so you find it the other ways:
//  - Pip's beeps come from inside it (faster when it's about to strike).
//  - It disturbs what it moves through: rings on the water where it is.
//  - It spits mist at you from where it hides: see where the shot came from.
// Shoot where it is (a shot that passes close to it is enough) and it's flushed out: it surfaces, dazed,
// and can be hurt for a while. Leave it alone and it rises on its own (bubbles where it is, Pip beeping
// fast), lunges out of the mist at you, and stays up a moment after: dodge, then hit it.
// At half health it's quicker, spits fans, and strikes sooner.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';

export const FOG = {
  hp: 24,
  /** Its body, when it's up: from the water's surface. */
  centreY: 1.3,
  radius: 1.1,
  height: 2.8,
  /** Hidden, a shot this close to where it is flushes it out. */
  flushRadius: 1.8,
  introTime: 2.6,
  /** How fast it drifts while hidden, [normal, half health]. */
  drift: [3.2, 4.4],
  /** It keeps about this far from you while it stalks. */
  near: 6,
  far: 11,
  /** Seconds hidden before it rises to strike. */
  stalk: [5, 3.4],
  /** Hidden, it spits mist this often, this many at once. */
  spitEvery: [2.4, 1.7],
  spitCount: [1, 3],
  spitSpread: 0.22,
  spitSpeed: 9,
  spitDamage: 3,
  /** Rising: bubbles where it is, before it lunges. */
  riseTime: [1.0, 0.75],
  lungeSpeed: 15,
  lungeTime: 0.6,
  /** Up after a lunge (it can be hurt), and longer after being flushed out. */
  dazed: 1.5,
  flushed: 2.6,
  sinkTime: 0.5,
  /** Seconds between Pip's beeps: asleep, stalking, and about to strike. */
  beep: [2.0, 1.3, 0.35],
  /** A ring on the water this often while it moves. */
  rippleEvery: 0.22,
  rippleLife: 1.6,
  contactDamage: 4,
  dyingTime: 2.6,
};

export interface Ripple {
  pos: Vec3;
  age: number;
}

export interface FogState {
  /** The water's surface where it lives. */
  surfaceY: number;
  /** Where it's drifting to while hidden. */
  waypoint: Vec3;
  /** Seconds to Pip's next beep. */
  beepT: number;
  spitT: number;
  rippleT: number;
  ripples: Ripple[];
  /** 0 hidden .. 1 fully up (how much of it you can see). */
  shown: number;
  lunge: { x: number; z: number };
  /** The last time it was up, it was flushed out (not up to strike). */
  wasFlushed: boolean;
}

export interface FogOut {
  /** Pip beeped from inside it. `urgent`: it's about to strike. */
  beep: { at: Vec3; urgent: boolean } | null;
  /** It started rising to strike. */
  rose: boolean;
  /** It lunged. */
  lunged: boolean;
  /** It sank back into the mist. */
  sank: boolean;
  shots: EnemyShot[];
}

const half = (b: Boss) => b.hp <= FOG.hp / 2;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[half(b) ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function createFog(spawn: BossSpawn): FogState {
  return {
    surfaceY: spawn.pos.y,
    waypoint: { ...spawn.pos },
    beepT: 0.5,
    spitT: FOG.spitEvery[0],
    rippleT: 0,
    ripples: [],
    shown: 0,
    lunge: { x: 0, z: -1 },
    wasFlushed: false,
  };
}

export const fogCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + FOG.centreY, z: b.pos.z });
/** In the mist, out of sight (it can still be flushed out). */
export const fogHidden = (b: Boss) => b.mode === 'idle' || b.mode === 'surface';
/** Shots reach it: hidden (they flush it), or up (they hurt it). */
export const fogTangible = (b: Boss) => fogHidden(b) || b.mode === 'lunge' || b.mode === 'dazed';
/** Up, and can be hurt. */
export const fogOpen = (b: Boss) => b.mode === 'lunge' || b.mode === 'dazed';
export const fogRadius = (b: Boss) => (fogHidden(b) ? FOG.flushRadius : FOG.radius);

export function fogTouches(b: Boss, box: Box): boolean {
  if (!fogOpen(b)) return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < b.pos.y + FOG.height && box.max.y > b.pos.y - 0.5 && Math.hypot(cx - b.pos.x, cz - b.pos.z) < FOG.radius;
}

/** A shot found it in the mist: up it comes, dazed. */
export function flushFog(b: Boss): void {
  setMode(b, 'dazed');
  b.fog!.wasFlushed = true;
}

/** Somewhere in its pond to drift to: not too near you, not too far. */
function nextWaypoint(b: Boss, feet: Vec3, rng: () => number): Vec3 {
  const d = (p: Vec3) => Math.hypot(p.x - feet.x, p.z - feet.z);
  const ring = b.arena.filter((p) => d(p) >= FOG.near && d(p) <= FOG.far && Math.hypot(p.x - b.pos.x, p.z - b.pos.z) > 2);
  const pool = ring.length ? ring : b.arena;
  const p = pool[Math.floor(rng() * pool.length)] ?? b.spawn;
  return { x: p.x, y: b.fog!.surfaceY, z: p.z };
}

function spit(b: Boss, chest: Vec3): EnemyShot[] {
  const from = fogCentre(b);
  const dx = chest.x - from.x, dy = chest.y - from.y, dz = chest.z - from.z;
  const base = Math.atan2(dx, dz);
  const pitch = Math.atan2(dy, Math.hypot(dx, dz) || 1);
  const n = pick(b, FOG.spitCount);
  const shots: EnemyShot[] = [];
  for (let i = 0; i < n; i++) {
    const a = base + (i - (n - 1) / 2) * FOG.spitSpread;
    const s = FOG.spitSpeed;
    shots.push({
      pos: { ...from },
      vel: { x: Math.sin(a) * Math.cos(pitch) * s, y: Math.sin(pitch) * s, z: Math.cos(a) * Math.cos(pitch) * s },
      life: ENEMY_SHOT.life * 1.5,
      look: 'mist',
      damage: FOG.spitDamage,
    });
  }
  return shots;
}

export function stepFog(b: Boss, dt: number, ctx: BossContext): FogOut {
  const f = b.fog!;
  const out: FogOut = { beep: null, rose: false, lunged: false, sank: false, shots: [] };
  const faceYou = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };
  const moved = { x: b.pos.x, z: b.pos.z };

  // Pip, beeping from inside it: faster the closer it is to striking
  const urgent = b.mode === 'surface';
  f.beepT -= dt;
  if (b.mode !== 'dying' && b.mode !== 'dead' && f.beepT <= 0) {
    f.beepT = FOG.beep[b.mode === 'dormant' ? 0 : urgent ? 2 : 1];
    out.beep = { at: fogCentre(b), urgent };
  }

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      f.shown = 0;
      break;
    case 'intro':
      // It rises out of the pond for a look at you, then sinks back in
      faceYou();
      f.shown = b.t < FOG.introTime - FOG.sinkTime ? Math.min(1, b.t / 0.8) : Math.max(0, (FOG.introTime - b.t) / FOG.sinkTime);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (FOG.introTime - 0.4 - FOG.sinkTime)));
      if (b.t >= FOG.introTime) {
        setMode(b, 'idle');
        f.waypoint = nextWaypoint(b, ctx.feet, ctx.rng);
        f.spitT = pick(b, FOG.spitEvery);
        out.sank = true;
      }
      break;
    case 'idle': {
      // Hidden: drifting round you, spitting now and then
      f.shown = 0;
      const dx = f.waypoint.x - b.pos.x, dz = f.waypoint.z - b.pos.z;
      const d = Math.hypot(dx, dz);
      const step = pick(b, FOG.drift) * dt;
      if (d <= step) f.waypoint = nextWaypoint(b, ctx.feet, ctx.rng);
      else {
        b.pos.x += (dx / d) * step;
        b.pos.z += (dz / d) * step;
      }
      b.pos.y = f.surfaceY;
      f.spitT -= dt;
      if (f.spitT <= 0) {
        f.spitT = pick(b, FOG.spitEvery);
        out.shots = spit(b, ctx.chest);
      }
      if (b.t >= pick(b, FOG.stalk)) {
        setMode(b, 'surface');
        f.beepT = 0;
        out.rose = true;
      }
      break;
    }
    case 'surface':
      // Rising: it stops, bubbles boil up, Pip beeps fast. Then it comes for you.
      faceYou();
      f.shown = Math.min(0.35, b.t / pick(b, FOG.riseTime) * 0.35);
      if (b.t >= pick(b, FOG.riseTime)) {
        const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        f.lunge = { x: dx / d, z: dz / d };
        f.wasFlushed = false;
        setMode(b, 'lunge');
        out.lunged = true;
      }
      break;
    case 'lunge': {
      f.shown = 1;
      b.yaw = Math.atan2(-f.lunge.x, -f.lunge.z);
      const k = 1 - b.t / FOG.lungeTime; // slowing as it goes
      const step = FOG.lungeSpeed * Math.max(0.2, k) * dt;
      const nx = b.pos.x + f.lunge.x * step, nz = b.pos.z + f.lunge.z * step;
      // It stays over its pond
      if (b.arena.some((p) => Math.abs(p.x - nx) < 1.2 && Math.abs(p.z - nz) < 1.2)) {
        b.pos.x = nx;
        b.pos.z = nz;
      }
      if (b.t >= FOG.lungeTime) setMode(b, 'dazed');
      break;
    }
    case 'dazed':
      // Up and reeling: now it can be hurt
      f.shown = 1;
      b.yaw += dt * 1.5;
      if (b.t >= (f.wasFlushed ? FOG.flushed : FOG.dazed)) setMode(b, 'sink');
      break;
    case 'sink':
      f.shown = Math.max(0, 1 - b.t / FOG.sinkTime);
      if (b.t >= FOG.sinkTime) {
        setMode(b, 'idle');
        f.waypoint = nextWaypoint(b, ctx.feet, ctx.rng);
        f.spitT = pick(b, FOG.spitEvery) * 0.6;
        out.sank = true;
      }
      break;
    case 'dying':
      f.shown = Math.max(0, 1 - b.t / FOG.dyingTime);
      if (b.t >= FOG.dyingTime) setMode(b, 'dead');
      break;
  }

  // Rings on the water where it moves (and lots, boiling, while it rises)
  for (const r of f.ripples) r.age += dt;
  f.ripples = f.ripples.filter((r) => r.age < FOG.rippleLife);
  const went = Math.hypot(b.pos.x - moved.x, b.pos.z - moved.z) > 0 || b.mode === 'surface';
  f.rippleT -= dt;
  if (went && b.mode !== 'dormant' && b.mode !== 'dying' && b.mode !== 'dead' && f.rippleT <= 0) {
    f.rippleT = b.mode === 'surface' ? FOG.rippleEvery / 3 : FOG.rippleEvery;
    const j = b.mode === 'surface' ? 0.6 : 0;
    f.ripples.push({ pos: { x: b.pos.x + (ctx.rng() - 0.5) * j, y: f.surfaceY, z: b.pos.z + (ctx.rng() - 0.5) * j }, age: 0 });
  }
  return out;
}
