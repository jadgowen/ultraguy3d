// FOG, CULL's fifth lieutenant (docs/story.md): a creature that hides in its own mist. It has Pip.
// You can't see it, so you find it the other ways:
//  - Pip's beeps come from inside it (faster when it's about to strike), and its light blinks out
//    through the fog with each one.
//  - It disturbs what it moves through: rings on the water where it is.
//  - It spits mist at you from where it hides: see where the shot came from.
// Shoot where it is and keep shooting: a few bolts close to it stir it, and stirred enough it's flushed out
// (a blast does it at once; in a lantern's light, or with Pip fighting, one bolt does). It surfaces, dazed,
// and can be hurt for a while. When it sinks back in, it's gone somewhere else in the pond, and for a while
// it's on guard: Pip's light goes dim and shots pass straight through it. When Pip's light comes back bright
// (a beep), find it again. Leave it alone and it rises on its own (bubbles where it is, Pip beeping
// fast), lunges out of the mist at you, and stays up a moment after: dodge, then hit it.
// Its grove has lanterns on posts round the pond:
//  - shoot one and it lights, and burns the mist off round it: FOG, in the light, shows as a dark shape,
//    and a shot needn't be as close to flush it;
//  - it hates them: it goes to a lit one and snuffs it, holding still while the flame gutters (flush it!).
// At half health it's quicker, spits fans, strikes sooner, and now and then breathes a whiteout: the mist
// closes in till you can see nothing but Pip's light (and the lanterns), and it comes for you.
// Down to a third, Pip fights back: its light stays on, steady, so you always know where FOG is; FOG,
// desperate, lunges twice.
// Its intro, the first time, is a cinematic: the lanterns are lit; a line of rings comes across the pond
// at you, snuffing them one by one; it rises out of the water in front of you, Pip in its chest; speaks;
// and sinks back into the mist.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';

export const FOG = {
  hp: 24,
  /** Its body, when it's up: from the water's surface. */
  centreY: 1.5,
  radius: 1.1,
  height: 3.2,
  /** Hidden, a shot this close to where it is stirs it (in a lantern's light, this close). */
  flushRadius: 1.5,
  litFlushRadius: 3,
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
  dazed: 2,
  flushed: 3.4,
  /** Stirring it: this much shot damage (three bolts) flushes it; it settles at this much a second. */
  stir: { need: 1.5, decay: 0.6 },
  /** Sunk back in, it's on guard this long [normal, half health]: shots pass through it (Pip's light dim). */
  wary: [4.5, 3.5],
  /** And it's gone somewhere else: at least this far from where it sank. */
  hop: 7,
  sinkTime: 0.5,
  /** Seconds between Pip's beeps: asleep, stalking, and about to strike. */
  beep: [2.0, 1.3, 0.35],
  /** A ring on the water this often while it moves. */
  rippleEvery: 0.22,
  rippleLife: 1.6,
  contactDamage: 4,
  dyingTime: 2.6,
  /** The lanterns: how far a lit one burns the mist off, how long one takes to snuff (it holds still). */
  lantern: { light: 5.5, snuff: 1.6, radius: 0.55, reach: 1.6, chance: 0.6 },
  /** How much of it shows in a lantern's light (a dark shape). */
  silhouette: 0.32,
  /** The whiteout (from half health): seconds between, the warning (it breathes in), how long it lasts. */
  whiteout: { every: 15, first: 6, warn: 1.2, time: 5.5, near: 4 },
  /** Down to this, Pip fights back: its light stays on; FOG lunges twice. */
  desperate: 8,
  /** Between the two lunges: it turns. */
  relunge: 0.35,
  /** The cinematic (seconds in): its rings come across the pond (snuffing the lanterns), it rises in front of you, it sinks. */
  cine: { end: 11.5, trailFrom: 2.4, trailTo: 5.4, riseAt: 5.6, sinkAt: 9.7, ahead: 4.5 },
};

export interface Ripple {
  pos: Vec3;
  age: number;
}

export interface Lantern {
  pos: Vec3;
  lit: boolean;
  /** Seconds left of being snuffed (0: it isn't). */
  snuff: number;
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
  lanterns: Lantern[];
  /** The lantern it's going to snuff (-1: none). */
  target: number;
  /** In a lit lantern's light. */
  inLight: boolean;
  /** The whiteout: seconds to the next, seconds left of this one (0: none), and its warning. */
  whiteIn: number;
  white: number;
  breathing: number;
  /** Lunges still to come in this strike (desperate: two). */
  lunges: number;
  /** Pip's fighting back (down to a third). */
  pipFights: boolean;
  /** Its intro is the cinematic (the first time you walk in). */
  cinematic: boolean;
  /** The cinematic: where its rings start, and where it comes up. */
  cineFrom: Vec3;
  cineTo: Vec3;
  /** Seconds left on guard after it sank (shots pass through it). */
  wary: number;
  /** How stirred it is (shot damage; FOG.stir.need flushes it). */
  stir: number;
}

export interface FogOut {
  /** Pip beeped from inside it. `urgent`: it's about to strike. `dim`: it's on guard. */
  beep: { at: Vec3; urgent: boolean; dim: boolean } | null;
  /** It started rising to strike. */
  rose: boolean;
  /** It lunged. */
  lunged: boolean;
  /** It sank back into the mist. */
  sank: boolean;
  /** It sank after being up, and came up again somewhere else (where it went down), on guard. */
  vanished: Vec3 | null;
  /** Off guard again: shots reach it. */
  ready: boolean;
  shots: EnemyShot[];
  /** It started snuffing a lantern (here); a lantern went out (here). */
  snuffing: Vec3 | null;
  snuffed: Vec3 | null;
  /** A whiteout: it breathed in; the mist closed in; it lifted. */
  breath: boolean;
  whiteout: boolean;
  cleared: boolean;
  /** Pip started fighting back. */
  pipFights: boolean;
  /** The cinematic: it rose in front of you. */
  risen: boolean;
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
    lanterns: (spawn.lanterns ?? []).map((pos) => ({ pos: { ...pos }, lit: false, snuff: 0 })),
    target: -1,
    inLight: false,
    whiteIn: FOG.whiteout.first,
    white: 0,
    breathing: 0,
    lunges: 0,
    pipFights: false,
    cinematic: false,
    cineFrom: { ...spawn.pos },
    cineTo: { ...spawn.pos },
    wary: 0,
    stir: 0,
  };
}

export const fogCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + FOG.centreY, z: b.pos.z });
/** In the mist, out of sight (it can still be flushed out). */
export const fogHidden = (b: Boss) => b.mode === 'idle' || b.mode === 'surface';
/** Shots reach it: hidden (they stir it; not while it's on guard), or up (they hurt it). */
export const fogTangible = (b: Boss) => (fogHidden(b) && !(b.fog!.wary > 0)) || b.mode === 'lunge' || b.mode === 'dazed';
/** Up, and can be hurt. */
export const fogOpen = (b: Boss) => b.mode === 'lunge' || b.mode === 'dazed';
export const fogRadius = (b: Boss) => (fogHidden(b) ? (b.fog!.inLight ? FOG.litFlushRadius : FOG.flushRadius) : FOG.radius);
/** Where you can find it even hidden: in a lantern's light, or with Pip fighting (its light on). */
export const fogFound = (b: Boss) => !!b.fog && (b.fog.inLight || b.fog.pipFights);

export function fogTouches(b: Boss, box: Box): boolean {
  if (!fogOpen(b)) return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < b.pos.y + FOG.height && box.max.y > b.pos.y - 0.5 && Math.hypot(cx - b.pos.x, cz - b.pos.z) < FOG.radius;
}

/** A shot found it in the mist: up it comes, dazed (and whatever it was snuffing stays lit). */
export function flushFog(b: Boss): void {
  const f = b.fog!;
  if (f.target >= 0) f.lanterns[f.target].snuff = 0;
  f.target = -1;
  setMode(b, 'dazed');
  f.wasFlushed = true;
  f.stir = 0;
}

/**
 * A shot found it in the mist. A stray bolt only stirs it: it takes a few close together (or a blast) to flush
 * it out, but in a lantern's light, or with Pip fighting, one does. True if it's flushed.
 */
export function stirFog(b: Boss, amount: number): boolean {
  const f = b.fog!;
  f.stir += Math.max(0, amount);
  if (fogFound(b) || f.stir >= FOG.stir.need - 1e-6) {
    flushFog(b);
    return true;
  }
  return false;
}

/** A shot hit a lantern: it lights (if it isn't). True if it did. */
export function lightLantern(f: FogState, i: number): boolean {
  const l = f.lanterns[i];
  if (!l || l.lit) return false;
  l.lit = true;
  l.snuff = 0;
  return true;
}

const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

/** The point of its pond nearest a place. */
function nearestPond(b: Boss, to: Vec3): Vec3 {
  let best = b.arena[0] ?? b.spawn, d = Infinity;
  for (const p of b.arena) {
    const k = dist(p, to);
    if (k < d) {
      d = k;
      best = p;
    }
  }
  return { x: best.x, y: b.fog!.surfaceY, z: best.z };
}

/** Somewhere in its pond to drift to: not too near you, not too far (in a whiteout, close). */
function nextWaypoint(b: Boss, feet: Vec3, rng: () => number): Vec3 {
  const f = b.fog!;
  const [near, far] = f.white > 0 ? [2.5, FOG.whiteout.near + 2] : [FOG.near, FOG.far];
  const ring = b.arena.filter((p) => dist(p, feet) >= near && dist(p, feet) <= far && dist(p, b.pos) > 2);
  const pool = ring.length ? ring : b.arena;
  const p = pool[Math.floor(rng() * pool.length)] ?? b.spawn;
  return { x: p.x, y: f.surfaceY, z: p.z };
}

/** Sunk back in after being up: it comes up somewhere else in the pond, well away from where it went down. */
function hop(b: Boss, feet: Vec3, rng: () => number): void {
  const from = { ...b.pos };
  const away = b.arena.filter((p) => dist(p, from) >= FOG.hop);
  const ring = away.filter((p) => dist(p, feet) >= FOG.near && dist(p, feet) <= FOG.far + 3);
  const pool = ring.length ? ring : away;
  const p = pool.length
    ? pool[Math.floor(rng() * pool.length)]
    : b.arena.reduce((a, c) => (dist(c, from) > dist(a, from) ? c : a), b.arena[0] ?? b.spawn);
  b.pos = { x: p.x, y: b.fog!.surfaceY, z: p.z };
}

/** Where to go next: often a lit lantern, to snuff it; otherwise round you. */
function plan(b: Boss, feet: Vec3, rng: () => number): void {
  const f = b.fog!;
  f.target = -1;
  const lit = f.lanterns.map((l, i) => (l.lit ? i : -1)).filter((i) => i >= 0);
  if (lit.length && f.white <= 0 && rng() < FOG.lantern.chance) {
    // The nearest lit one to it
    const i = lit.reduce((a, c) => (dist(f.lanterns[c].pos, b.pos) < dist(f.lanterns[a].pos, b.pos) ? c : a));
    f.target = i;
    f.waypoint = nearestPond(b, f.lanterns[i].pos);
    return;
  }
  f.waypoint = nextWaypoint(b, feet, rng);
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

/** Into the strike: it stops, bubbles boil up, Pip beeps fast. */
function rise(b: Boss, out: FogOut): void {
  const f = b.fog!;
  if (f.target >= 0) f.lanterns[f.target].snuff = 0;
  f.target = -1;
  f.wary = 0;
  f.lunges = f.pipFights ? 2 : 1;
  setMode(b, 'surface');
  f.beepT = 0;
  out.rose = true;
}

/** The cinematic: lit lanterns; its rings come across the pond, snuffing them; it rises before you; it sinks. */
function cinematic(b: Boss, f: FogState, dt: number, ctx: BossContext, out: FogOut): void {
  const c = FOG.cine;
  const t = b.t;
  if (b.t - dt <= 0 || t < c.trailFrom) {
    // The far side of the pond from you, and where it'll come up: just in front of you
    if (b.t - dt <= 0) {
      for (const l of f.lanterns) l.lit = true;
      const far = b.arena.reduce((a, p) => (dist(p, ctx.feet) > dist(a, ctx.feet) ? p : a), b.arena[0] ?? b.spawn);
      f.cineFrom = { x: far.x, y: f.surfaceY, z: far.z };
      const dx = far.x - ctx.feet.x, dz = far.z - ctx.feet.z, l = Math.hypot(dx, dz) || 1;
      f.cineTo = nearestPond(b, { x: ctx.feet.x + (dx / l) * c.ahead, y: 0, z: ctx.feet.z + (dz / l) * c.ahead });
    }
    b.pos = { ...f.cineFrom };
    f.shown = 0;
  } else if (t < c.trailTo) {
    // Across the pond at you, under the mist; the lanterns go out as it passes, one after another
    const k = (t - c.trailFrom) / (c.trailTo - c.trailFrom);
    const e = k * k * (3 - 2 * k);
    b.pos = { x: f.cineFrom.x + (f.cineTo.x - f.cineFrom.x) * e, y: f.surfaceY, z: f.cineFrom.z + (f.cineTo.z - f.cineFrom.z) * e };
    const n = f.lanterns.length;
    // Out in order of how far they are from you, the far ones first
    const order = f.lanterns.map((_, i) => i).sort((a, z) => dist(f.lanterns[z].pos, ctx.feet) - dist(f.lanterns[a].pos, ctx.feet));
    order.forEach((i, j) => {
      const at = c.trailFrom + ((j + 0.5) / n) * (c.trailTo - c.trailFrom);
      if (f.lanterns[i].lit && t >= at) {
        f.lanterns[i].lit = false;
        out.snuffed = { ...f.lanterns[i].pos };
      }
    });
    f.shown = 0;
  } else if (t < c.sinkAt) {
    // Up out of the water in front of you, towering, Pip in its chest
    b.pos = { ...f.cineTo };
    if (t - dt < c.riseAt && t >= c.riseAt) out.risen = true;
    f.shown = t < c.riseAt ? 0 : Math.min(1, (t - c.riseAt) / 1.1);
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  } else {
    // And back down into the mist
    f.shown = Math.max(0, 1 - (t - c.sinkAt) / 0.9);
  }
  b.introFill = Math.max(0, Math.min(1, (t - c.riseAt) / (c.sinkAt - c.riseAt)));
  if (t >= c.end) {
    f.cinematic = false;
    setMode(b, 'idle');
    plan(b, ctx.feet, ctx.rng);
    f.spitT = pick(b, FOG.spitEvery);
    out.sank = true;
  }
}

export function stepFog(b: Boss, dt: number, ctx: BossContext): FogOut {
  const f = b.fog!;
  const out: FogOut = { beep: null, rose: false, lunged: false, sank: false, vanished: null, ready: false, shots: [], snuffing: null, snuffed: null, breath: false, whiteout: false, cleared: false, pipFights: false, risen: false };
  const faceYou = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };
  const moved = { x: b.pos.x, z: b.pos.z };
  const fighting = b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';

  // Pip, beeping from inside it: faster the closer it is to striking
  const urgent = b.mode === 'surface';
  f.beepT -= dt;
  if (b.mode !== 'dying' && b.mode !== 'dead' && f.beepT <= 0) {
    f.beepT = FOG.beep[b.mode === 'dormant' ? 0 : urgent ? 2 : 1] * (f.pipFights && !urgent ? 0.6 : 1);
    out.beep = { at: fogCentre(b), urgent, dim: f.wary > 0 };
  }
  // Settling, if it was stirred and left alone
  f.stir = Math.max(0, f.stir - FOG.stir.decay * dt);
  // On guard after sinking: then Pip's light comes back bright (a beep) and shots reach it again
  if (f.wary > 0) {
    f.wary -= dt;
    if (f.wary <= 0) {
      f.wary = 0;
      f.beepT = 0;
      out.ready = true;
    }
  }
  // Down to a third: Pip fights back
  if (fighting && !f.pipFights && b.hp <= FOG.desperate) {
    f.pipFights = true;
    out.pipFights = true;
  }

  // The whiteout (from half health): it breathes in, the mist closes in, then it lifts
  if (fighting && half(b)) {
    if (f.white > 0) {
      f.white -= dt;
      if (f.white <= 0) {
        f.white = 0;
        out.cleared = true;
        // ...and it comes for you out of it
        if (b.mode === 'idle') rise(b, out);
      }
    } else if (f.breathing > 0) {
      f.breathing -= dt;
      if (f.breathing <= 0) {
        f.breathing = 0;
        f.white = FOG.whiteout.time;
        out.whiteout = true;
        if (b.mode === 'idle') plan(b, ctx.feet, ctx.rng);
      }
    } else if (b.mode === 'idle') {
      f.whiteIn -= dt;
      if (f.whiteIn <= 0) {
        f.whiteIn = FOG.whiteout.every;
        f.breathing = FOG.whiteout.warn;
        out.breath = true;
      }
    }
  } else if (!fighting && f.white > 0) {
    f.white = 0;
    out.cleared = true;
  }

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      f.shown = 0;
      break;
    case 'intro':
      if (f.cinematic) {
        cinematic(b, f, dt, ctx, out);
        break;
      }
      // It rises out of the pond for a look at you, then sinks back in
      faceYou();
      f.shown = b.t < FOG.introTime - FOG.sinkTime ? Math.min(1, b.t / 0.8) : Math.max(0, (FOG.introTime - b.t) / FOG.sinkTime);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (FOG.introTime - 0.4 - FOG.sinkTime)));
      if (b.t >= FOG.introTime) {
        setMode(b, 'idle');
        plan(b, ctx.feet, ctx.rng);
        f.spitT = pick(b, FOG.spitEvery);
        out.sank = true;
      }
      break;
    case 'idle': {
      // Hidden: drifting round you (or to a lantern), spitting now and then
      f.shown = 0;
      const l = f.target >= 0 ? f.lanterns[f.target] : null;
      if (l && !l.lit) f.target = -1; // (someone else's problem now)
      if (l && l.snuff > 0) {
        // Snuffing it: holding still while the flame gutters
        l.snuff -= dt;
        if (l.snuff <= 0) {
          l.snuff = 0;
          l.lit = false;
          out.snuffed = { ...l.pos };
          plan(b, ctx.feet, ctx.rng);
        }
      } else if (f.wary > 0) {
        // On guard where it came up: lurking, so you have to find it again over there
      } else {
        const dx = f.waypoint.x - b.pos.x, dz = f.waypoint.z - b.pos.z;
        const d = Math.hypot(dx, dz);
        const step = pick(b, FOG.drift) * dt;
        if (d <= step) {
          b.pos.x = f.waypoint.x;
          b.pos.z = f.waypoint.z;
          if (f.target >= 0 && f.lanterns[f.target].lit && dist(b.pos, f.lanterns[f.target].pos) < FOG.lantern.reach + 1.5) {
            f.lanterns[f.target].snuff = FOG.lantern.snuff;
            out.snuffing = { ...f.lanterns[f.target].pos };
          } else plan(b, ctx.feet, ctx.rng);
        } else {
          b.pos.x += (dx / d) * step;
          b.pos.z += (dz / d) * step;
        }
      }
      b.pos.y = f.surfaceY;
      // No spitting in a whiteout: it's coming for you
      f.spitT -= dt;
      if (f.spitT <= 0 && f.white <= 0 && f.breathing <= 0) {
        f.spitT = pick(b, FOG.spitEvery);
        out.shots = spit(b, ctx.chest);
      }
      const snuffing = f.target >= 0 && f.lanterns[f.target].snuff > 0;
      if (f.wary > 0) b.t = 0; // (its stalk starts once it's off guard)
      if (b.t >= pick(b, FOG.stalk) && !snuffing && f.white <= 0 && f.breathing <= 0) rise(b, out);
      break;
    }
    case 'surface':
      // Rising: it stops, bubbles boil up, Pip beeps fast. Then it comes for you.
      faceYou();
      f.shown = Math.min(0.35, (b.t / pick(b, FOG.riseTime)) * 0.35);
      if (b.t >= pick(b, FOG.riseTime)) {
        const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        f.lunge = { x: dx / d, z: dz / d };
        f.wasFlushed = false;
        f.lunges--;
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
      if (b.t >= FOG.lungeTime) {
        if (f.lunges > 0) {
          // Desperate: it turns, and comes again
          setMode(b, 'surface');
          b.t = pick(b, FOG.riseTime) - FOG.relunge;
        } else setMode(b, 'dazed');
      }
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
        // Gone, and somewhere else when it next shows: on guard for a while
        out.vanished = { ...b.pos };
        hop(b, ctx.feet, ctx.rng);
        f.wary = pick(b, FOG.wary);
        f.stir = 0;
        f.ripples = [];
        setMode(b, 'idle');
        plan(b, ctx.feet, ctx.rng);
        f.spitT = pick(b, FOG.spitEvery) * 0.6 + f.wary * 0.5;
        out.sank = true;
      }
      break;
    case 'dying':
      f.shown = Math.max(0, 1 - b.t / FOG.dyingTime);
      if (b.t >= FOG.dyingTime) setMode(b, 'dead');
      break;
  }

  // In a lantern's light: a dark shape you can see (and a shot needn't be so close)
  f.inLight = fogHidden(b) && f.lanterns.some((l) => l.lit && dist(l.pos, b.pos) < FOG.lantern.light);
  if (f.inLight && b.mode === 'idle') f.shown = Math.max(f.shown, FOG.silhouette);

  // Rings on the water where it moves (and lots, boiling, while it rises or snuffs)
  for (const r of f.ripples) r.age += dt;
  f.ripples = f.ripples.filter((r) => r.age < FOG.rippleLife);
  const snuffing = f.target >= 0 && f.lanterns[f.target]?.snuff > 0;
  const went = Math.hypot(b.pos.x - moved.x, b.pos.z - moved.z) > 0 || b.mode === 'surface' || snuffing;
  f.rippleT -= dt;
  if (went && b.mode !== 'dormant' && b.mode !== 'dying' && b.mode !== 'dead' && f.rippleT <= 0) {
    f.rippleT = b.mode === 'surface' ? FOG.rippleEvery / 3 : FOG.rippleEvery;
    const j = b.mode === 'surface' ? 0.6 : 0;
    f.ripples.push({ pos: { x: b.pos.x + (ctx.rng() - 0.5) * j, y: f.surfaceY, z: b.pos.z + (ctx.rng() - 0.5) * j }, age: 0 });
  }
  return out;
}
