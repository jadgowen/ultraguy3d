// CULL, at the centre of the backface (Mission 9, docs/story.md). It exists only where you aren't looking.
//  - Stalking, it circles to wherever is behind you. Look straight at it and it's gone: it fades, and comes
//    back behind you again. You can glimpse it at the edges of your view, and Pip, over your shoulder,
//    points its light at it and beeps.
//  - To shoot, it has to be somewhere: while it fires (a volley) it stays put and solid, looked at or not.
//    Turn and hit it then, or send its shots back with the Edge Blade.
//  - From half health it also comes for you from behind. Look at it on the way and it's gone again (and
//    tries again soon). Let it come: it stops right behind you and winds up, solid now. Turn and hit it
//    then and it's caught, dazed and open for a moment. Miss that, and it strikes.
//  - Near the end it only comes for you: stop looking for it, and let it come.
// Pure logic; boss.ts calls in here (types only from there).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';

export const CULL = {
  hp: 40,
  centreY: 1.8,
  radius: 1.1,
  height: 3.4,
  introTime: 3.4,
  /** Looked at: within this angle (radians, about 24°) of where you look, with nothing in the way. */
  lookCone: 0.42,
  /** Stalking: how far from you, and how fast round you (m/s). */
  stalkRadius: [9, 7.5],
  stalkSpeed: [5, 7],
  /** Seen: it fades out this fast... */
  goneTime: 0.3,
  /** ...is nowhere this long, then fades back in behind you. */
  awayTime: [0.9, 0.6],
  backTime: 0.35,
  /** Stalking this long before it does something. */
  idleTime: [1.8, 1.2],
  /** A volley: winds up, then fires; holds still a moment after. */
  volleyWind: [0.8, 0.6],
  volleyCount: [3, 5],
  volleyEvery: [0.24, 0.17],
  after: 0.5,
  shotSpeed: 11,
  shotDamage: 4,
  /** Coming for you: how fast, how long it winds up behind you, how far the strike reaches. */
  lungeSpeed: [9, 12],
  windup: [0.75, 0.6],
  reach: 2.6,
  strikeDamage: 7,
  /** Caught mid-strike: dazed and open this long. */
  dazedTime: 2.8,
  /** At or under this, it only comes for you. */
  lastPhase: 12,
  contactDamage: 4,
  dyingTime: 4.5,
  /** Pip's beeps while it's solid behind you: how often (urgent: winding up). */
  beepEvery: [0.4, 0.16],
};

export interface CullState {
  min: { x: number; z: number };
  max: { x: number; z: number };
  floorY: number;
  /** Looked at right now. */
  looked: boolean;
  fired: number;
  /** What it did last (it takes turns, from half health). */
  lastAttack: 'volley' | 'lunge';
  /** It was hit mid-strike (the sim reports it). */
  caught: boolean;
  /** Seconds to Pip's next beep. */
  beep: number;
}

export interface CullOut {
  shots: EnemyShot[];
  /** It was looked at, and went. */
  gone: boolean;
  /** It's back (behind you). */
  back: boolean;
  /** It started winding up a volley or a strike. */
  windup: 'volley' | 'strike' | null;
  /** It struck: from here. */
  struck: Vec3 | null;
  /** It was caught mid-strike. */
  caught: boolean;
  /** Pip beeps: where it is, and whether it's about to strike. */
  beep: { at: Vec3; urgent: boolean } | null;
}

const half = (b: Boss) => b.hp <= CULL.hp / 2;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[half(b) ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function createCull(spawn: BossSpawn): CullState {
  const pts = spawn.arena.length ? spawn.arena : [spawn.pos];
  const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
  return {
    min: { x: Math.min(...xs), z: Math.min(...zs) },
    max: { x: Math.max(...xs), z: Math.max(...zs) },
    floorY: spawn.pos.y,
    looked: false,
    fired: 0,
    lastAttack: 'lunge',
    caught: false,
    beep: 0,
  };
}

export const cullCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + CULL.centreY, z: b.pos.z });

/** Committed to something (firing, striking, caught): it's there, looked at or not. */
export const cullCommitted = (b: Boss) => b.mode === 'volley' || b.mode === 'strike' || b.mode === 'dazed';
/** Solid: shots hit it. Only while it's committed (the rest of the time it's not quite there). */
export const cullTangible = (b: Boss) => cullCommitted(b);
/** Drawn: committed, or anywhere you're not looking (while it's not fading out or away). */
export const cullShown = (b: Boss) =>
  b.mode === 'intro' || b.mode === 'dying' || cullCommitted(b) || ((b.mode === 'idle' || b.mode === 'lunge' || b.mode === 'warpIn') && !b.cull!.looked);

export function cullTouches(b: Boss, box: Box): boolean {
  if (!cullTangible(b)) return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < b.pos.y + CULL.height && box.max.y > b.pos.y && Math.hypot(cx - b.pos.x, cz - b.pos.z) < 0.9;
}

/** A hit landed (the sim calls this after the damage). Mid-strike, that catches it. */
export function cullHit(b: Boss): void {
  if (b.mode === 'strike' && b.hp > 0) {
    b.cull!.caught = true;
    b.charge = 0;
    setMode(b, 'dazed');
  }
}

function keepIn(m: CullState, p: Vec3): Vec3 {
  return { x: Math.max(m.min.x, Math.min(m.max.x, p.x)), y: m.floorY, z: Math.max(m.min.z, Math.min(m.max.z, p.z)) };
}

/** Flat, unit: where you're looking (or, if you're looking straight up or down, -Z). */
function flatLook(ctx: BossContext): { x: number; z: number } {
  const l = ctx.look ?? { x: 0, y: 0, z: -1 };
  const d = Math.hypot(l.x, l.z);
  return d > 1e-3 ? { x: l.x / d, z: l.z / d } : { x: 0, z: -1 };
}

/** The spot `r` metres behind you (kept inside its arena). */
export function behind(m: CullState, ctx: BossContext, r: number): Vec3 {
  const f = flatLook(ctx);
  return keepIn(m, { x: ctx.feet.x - f.x * r, y: 0, z: ctx.feet.z - f.z * r });
}

/** Is it being looked at: near the middle of your view, with a clear line? */
export function lookedAt(b: Boss, ctx: BossContext): boolean {
  if (!ctx.look || !ctx.eye) return false;
  const c = cullCentre(b);
  const d = { x: c.x - ctx.eye.x, y: c.y - ctx.eye.y, z: c.z - ctx.eye.z };
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  const cos = (d.x * ctx.look.x + d.y * ctx.look.y + d.z * ctx.look.z) / len;
  // Its whole body counts, not just its middle: the closer it is, the wider it is in your view
  const cone = CULL.lookCone + Math.atan(CULL.radius / len);
  if (Math.acos(Math.max(-1, Math.min(1, cos))) > cone) return false;
  return !ctx.sight || ctx.sight(ctx.eye, c).clear;
}

function shot(b: Boss, chest: Vec3, rng: () => number): EnemyShot {
  const from = cullCentre(b);
  const aim = { x: chest.x + (rng() - 0.5) * 0.6, y: chest.y + (rng() - 0.5) * 0.3, z: chest.z + (rng() - 0.5) * 0.6 };
  const dx = aim.x - from.x, dy = aim.y - from.y, dz = aim.z - from.z;
  const l = Math.hypot(dx, dy, dz) || 1;
  const s = CULL.shotSpeed;
  return { pos: from, vel: { x: (dx / l) * s, y: (dy / l) * s, z: (dz / l) * s }, life: ENEMY_SHOT.life, look: 'void', damage: CULL.shotDamage };
}

export function stepCull(b: Boss, dt: number, ctx: BossContext): CullOut {
  const m = b.cull!;
  const out: CullOut = { shots: [], gone: false, back: false, windup: null, struck: null, caught: false, beep: null };
  const facePlayer = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };
  m.looked = b.mode !== 'dormant' && b.mode !== 'dead' && lookedAt(b, ctx);
  if (m.caught) {
    m.caught = false;
    out.caught = true;
  }
  /** Seen while it's not committed: it goes. */
  const seen = () => {
    if (!m.looked) return false;
    out.gone = true;
    b.charge = 0;
    setMode(b, 'warpOut');
    return true;
  };
  // Pip beeps while it's solid and you're not looking at it
  m.beep -= dt;
  if ((b.mode === 'volley' || b.mode === 'strike') && !m.looked && m.beep <= 0) {
    const urgent = b.mode === 'strike';
    m.beep = CULL.beepEvery[urgent ? 1 : 0];
    out.beep = { at: cullCentre(b), urgent };
  }

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      // It shows itself, the once: in the middle of its arena, where you can see it
      facePlayer();
      b.fade = Math.min(1, b.t / 1.2);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.6) / (CULL.introTime - 0.6)));
      if (b.t >= CULL.introTime) {
        // ...and then it isn't there
        out.gone = true;
        setMode(b, 'warpOut');
      }
      break;
    case 'idle': {
      // Stalking: round to wherever is behind you
      facePlayer();
      b.fade = Math.min(1, b.fade + dt * 4);
      if (seen()) break;
      const r = pick(b, CULL.stalkRadius);
      const want = behind(m, ctx, r);
      const dx = want.x - b.pos.x, dz = want.z - b.pos.z;
      const d = Math.hypot(dx, dz);
      const step = pick(b, CULL.stalkSpeed) * dt;
      if (d > 1e-3) {
        const p = keepIn(m, { x: b.pos.x + (dx / d) * Math.min(d, step), y: 0, z: b.pos.z + (dz / d) * Math.min(d, step) });
        b.pos.x = p.x;
        b.pos.z = p.z;
      }
      if (b.t >= pick(b, CULL.idleTime)) {
        const next = b.hp <= CULL.lastPhase ? 'lunge' : half(b) ? (m.lastAttack === 'volley' ? 'lunge' : 'volley') : 'volley';
        m.lastAttack = next;
        m.fired = 0;
        if (next === 'volley') out.windup = 'volley';
        setMode(b, next);
      }
      break;
    }
    case 'warpOut':
      // Fading out, then nowhere a moment, then back behind you
      b.fade = Math.max(0, 1 - b.t / CULL.goneTime);
      if (b.t >= CULL.goneTime + pick(b, CULL.awayTime)) {
        b.pos = behind(m, ctx, pick(b, CULL.stalkRadius));
        facePlayer();
        out.back = true;
        setMode(b, 'warpIn');
      }
      break;
    case 'warpIn':
      facePlayer();
      b.fade = Math.min(1, b.t / CULL.backTime);
      if (seen()) break;
      if (b.t >= CULL.backTime) setMode(b, 'idle');
      break;
    case 'volley': {
      // It has to be somewhere to shoot: here, solid, until it's done
      facePlayer();
      b.fade = 1;
      const wind = pick(b, CULL.volleyWind), n = pick(b, CULL.volleyCount), every = pick(b, CULL.volleyEvery);
      b.charge = Math.min(1, b.t / wind);
      if (m.fired < n && b.t >= wind + m.fired * every) {
        out.shots.push(shot(b, ctx.chest, ctx.rng));
        m.fired++;
      }
      if (m.fired >= n && b.t >= wind + (n - 1) * every + CULL.after) {
        b.charge = 0;
        setMode(b, 'warpOut'); // and it slips away
      }
      break;
    }
    case 'lunge': {
      // Coming for you, from behind. Look at it and it's gone
      facePlayer();
      b.fade = Math.min(1, b.fade + dt * 4);
      if (seen()) break;
      const want = behind(m, ctx, CULL.reach * 0.8);
      const dx = want.x - b.pos.x, dz = want.z - b.pos.z;
      const d = Math.hypot(dx, dz);
      const step = pick(b, CULL.lungeSpeed) * dt;
      if (d > 1e-3) {
        b.pos.x += (dx / d) * Math.min(d, step);
        b.pos.z += (dz / d) * Math.min(d, step);
      }
      if (d < 0.4) {
        out.windup = 'strike';
        setMode(b, 'strike');
      } else if (b.t > 4) setMode(b, 'idle'); // couldn't get round you: try something else
      break;
    }
    case 'strike':
      // Right behind you, winding up: solid now. Turn and hit it
      facePlayer();
      b.fade = 1;
      b.charge = Math.min(1, b.t / pick(b, CULL.windup));
      if (b.t >= pick(b, CULL.windup)) {
        out.struck = cullCentre(b);
        b.charge = 0;
        setMode(b, 'warpOut');
      }
      break;
    case 'dazed':
      // Caught: seen, and still here. Open
      b.fade = 1;
      b.yaw += dt * 0.6;
      if (b.t >= CULL.dazedTime) setMode(b, 'warpOut');
      break;
    case 'dying':
      b.fade = 1;
      b.charge = 0;
      if (b.t >= CULL.dyingTime) setMode(b, 'dead');
      break;
    default:
      setMode(b, 'idle');
  }
  return out;
}

/** Does its strike reach you? */
export const strikeReaches = (from: Vec3, feet: Vec3) => Math.hypot(from.x - feet.x, from.z - feet.z) < CULL.reach + 0.6 && Math.abs(feet.y - (from.y - CULL.centreY)) < 2.5;
