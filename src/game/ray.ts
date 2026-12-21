// RAY, CULL's fourth lieutenant (docs/story.md): the great eye at the top of its tower. It has to open to see you,
// and open is when it can be hurt. Its whole fight's about looking.
//  - Act 1, THE STARE. It floats round its lantern room, lid shut (shots glance off).
//     gaze:  it opens, its line finds you and follows (not as fast as you run), stops dead and flashes, fires. Hurt it
//            enough while it stares and it blinks: down, wide open. (An Ultra Blast in the eye does it at once; then
//            it's wary of the next a while.) Columns stop its shots, and break.
//     arms:  to the middle, and it turns like the lighthouse it is: beams at your shins (jump), later at your chest
//            too (slide). It's open all the while.
//     flash: three ticks, then everything goes white. Look away, or have a column between you. It's spent after: open.
//     suns:  slow bright shots. Bat one back with the Edge Blade and it goes in the eye.
//  - Act 2, LIGHTS OUT (at 66%). Dark. It goes round the columns looking for you, a cone of light ahead of it, and two
//     reflections of it do the same (hit one and it pops). It doesn't know where you are. Behind it, hits do more; a
//     cut, a charged shot or a blast from out of its sight's an ambush: it's hurt and dazed, then it's off elsewhere.
//     Seen, and it fires, quick. Hide too long and it flashes.
//  - Act 3, WHITE HOT (at 33%). All of it, faster: more arms, high and low, turning against each other; three shots a
//     gaze; five suns.
//  - The last look: with nothing left, it puts everything into one sun. Send it back. It sends it back. Send it back.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import type { EnemyShot } from './enemies';
import { type Cone, coneTo, inCone } from './watch';

export const RAY = {
  hp: 190,
  radius: 1.35,
  /** How high its middle floats over its floor, how far out from the middle it goes round, how fast. */
  hover: 2.5,
  orbit: 6.5,
  glide: 3.6,
  contactDamage: 3,
  introTime: 1.6,
  dyingTime: 3.2,
  /** The acts start at these shares of its health. */
  acts: [0.66, 0.33],
  /** Between moves, by act. */
  idle: [1.1, 0.8, 0.55],
  gaze: {
    warm: [1.3, 0.55, 0.95], commit: [0.4, 0.38, 0.34], shots: [2, 1, 3], again: 0.6,
    /** How fast its line follows you (m/s), how near you it has to pass, what it does, how far it goes. */
    follow: [6.0, 9, 6.6], hit: 0.75, damage: 6, reach: 60,
    /** Hurt this much while it stares, it blinks. */
    blink: 8,
    /** A blast this strong in the open eye does it at once; then not again for a while. */
    power: 4, wary: 15,
  },
  arms: { rise: 1.1, time: [6, 0, 7], turn: [0.85, 0, 0.8], more: 0.5, low: 0.5, high: 1.45, thick: 0.17, wide: 0.32, length: 24, damage: 5 },
  flash: { warn: [1.9, 1.9, 1.45], damage: 5, /** Looking within this of it (cosine) and it dazzles you. */ look: 0.3 },
  suns: { count: [3, 0, 5], every: 0.6, warm: 0.6, speed: 9, damage: 4, back: 9 },
  /** How long it's down for, by what did it. */
  dazed: { blink: 2.6, spent: 2.0, sun: 2.8, ambush: 1.9 },
  phase: { time: 3.4, turn: 1.7 },
  hunt: {
    speed: 3.1, ring: 8, half: 0.36, reach: 15, sweep: 0.75, turn: 3.4, copies: 2,
    /** How fast it makes you out (a second): near, far; how fast it forgets. */
    see: [2.6, 1.3], forget: 0.6,
    /** From behind: a hit counts this much more; one this strong, this near, is an ambush, and does this besides. */
    behind: 1.4, ambush: 1.9, damage: 9, close: 9,
    /** It looks round at what hit it this long; gone this long, going elsewhere; nothing for this long and it flashes. */
    alert: 1.5, fade: 0.7, bored: 12,
  },
  last: { speed: [8, 11, 14.5], back: 13, reach: 3.3, radius: 0.9, damage: 5, turn: 1.5, wait: 1.5, life: 6, need: 3 },
  /** The first time: it comes up over the edge of the roof out of the clouds, opens, comes in, finds you, and fires one past your head. */
  cine: { rise: [0.7, 3.2], open: [3.8, 4.5], over: [5.0, 6.8], find: [6.2, 7.4], fire: 8.6, end: 10.4 },
};

export type RayWhy = keyof typeof RAY.dazed;
/** What it did, for sounds and sights. */
export type RayCue = 'open' | 'lock' | 'blink' | 'arms' | 'armsEnd' | 'tick' | 'flash' | 'dazzled' | 'looked' | 'sun' | 'sunBack' | 'dark' | 'light' | 'act2' | 'act3' | 'hunt' | 'seen' | 'fade' | 'ambush' | 'pop' | 'last' | 'lastSun' | 'lastBack' | 'lastSent' | 'lastHit' | 'rise' | 'copies';
export interface RayArm { a: number; w: number; y: number }
export interface RayCopy { pos: Vec3; yaw: number; leg: number; dirn: 1 | -1; alive: boolean }
export interface RayState {
  mid: Vec3;
  floorY: number;
  act: 1 | 2 | 3;
  /** Where its line lands (and the way it looks: `yaw` and `pitch` off b.yaw). */
  gaze: Vec3;
  pitch: number;
  /** Its lid: 0 shut, 1 open. */
  lid: number;
  /** Going round: where on the ring, which way. */
  at: number;
  dirn: 1 | -1;
  shots: number;
  /** In a gaze: following, stopped dead, or done with that one; seconds into it; hurt so far. */
  stage: 'warm' | 'aim' | 'again';
  st: number;
  hurt: number;
  wary: number;
  arms: RayArm[];
  /** Its arms are only showing where they'll be (harmless yet). */
  armsUp: boolean;
  ticks: number;
  why: RayWhy;
  bag: BossMode[];
  /** The lights are out; how seen you are in the dark; its reflections. */
  dark: boolean;
  seen: number;
  copies: RayCopy[];
  alert: number;
  from: Vec3 | null;
  bored: number;
  sway: number;
  /** The last sun: flying, at you or back at it, and how many times it's been sent back. */
  sun: { pos: Vec3; vel: Vec3; mine: boolean; t: number } | null;
  sent: number;
  cinematic: boolean;
  cineFired: boolean;
  to: Vec3 | null;
}
export interface RayOut {
  cues: { what: RayCue; at: Vec3 }[];
  snipe: { from: Vec3; to: Vec3; hit: boolean; group?: string } | null;
  shots: EnemyShot[];
  hurts: { amount: number; from: Vec3 | null; by: string }[];
}

const pick = <T,>(r: RayState, l: readonly T[]): T => l[r.act - 1];
const hyp = Math.hypot;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const facing = (a: Vec3, b: Vec3) => Math.atan2(a.x - b.x, a.z - b.z);

export function createRay(spawn: BossSpawn): RayState {
  const mid = { ...spawn.pos };
  return {
    mid, floorY: spawn.pos.y, act: 1, gaze: { x: mid.x, y: mid.y, z: mid.z + 8 }, pitch: 0, lid: 0, at: 0, dirn: 1, shots: 0, stage: 'warm', st: 0, hurt: 0, wary: 0,
    arms: [], armsUp: false, ticks: 0, why: 'blink', bag: [], dark: false, seen: 0, copies: [], alert: 0, from: null, bored: 0, sway: 0, sun: null, sent: 0,
    cinematic: false, cineFired: false, to: null,
  };
}

export const rayCentre = (b: Boss): Vec3 => ({ ...b.pos });
export const rayEye = rayCentre;
/** It's there to be shot (and to bump into). */
export const rayTangible = (b: Boss): boolean => !(b.mode === 'dormant' || b.mode === 'intro' || b.mode === 'phase' || b.mode === 'dying' || b.mode === 'dead') && b.fade > 0.5;
/** Its lid's open: hits count. */
export function rayOpen(b: Boss): boolean {
  const r = b.ray!;
  return b.mode === 'dazed' || b.mode === 'hunt' || b.mode === 'gaze' || b.mode === 'suns' || (b.mode === 'arms' && !r.armsUp);
}
export function rayTouches(b: Boss, box: Box): boolean {
  if (!rayTangible(b) || b.mode === 'dazed') return false;
  const c = (k: 'x' | 'y' | 'z') => Math.max(box.min[k], Math.min(b.pos[k], box.max[k])) - b.pos[k];
  return hyp(c('x'), c('y'), c('z')) < RAY.radius * 0.8;
}
const huntCone = (pos: Vec3, yaw: number, floorY: number): Cone => {
  const H = RAY.hunt, f = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  return coneTo({ x: pos.x + f.x * 1.2, y: pos.y, z: pos.z + f.z * 1.2 }, { x: pos.x + f.x * H.reach, y: floorY + 0.6, z: pos.z + f.z * H.reach }, H.half, 1.05);
};
/** The cones of light in the dark: its own first, then its reflections'. */
export function rayCones(b: Boss): Cone[] {
  const r = b.ray!;
  if (b.mode !== 'hunt') return [];
  return [huntCone(b.pos, b.yaw, r.floorY), ...r.copies.filter((k) => k.alive).map((k) => huntCone(k.pos, k.yaw, r.floorY))];
}
/** Its health won't go below this yet: each act has its end, and it always has one last look in it. */
export function rayFloor(b: Boss): number {
  const r = b.ray!;
  return r.act === 1 ? RAY.hp * RAY.acts[0] : r.act === 2 ? RAY.hp * RAY.acts[1] : r.sent >= RAY.last.need ? 0 : 1;
}

function set(b: Boss, mode: BossMode): void {
  b.mode = mode;
  b.t = 0;
  const r = b.ray!;
  r.stage = 'warm';
  r.st = 0;
  r.hurt = 0;
  r.ticks = 0;
  if (mode !== 'arms') r.arms = [];
}
function daze(b: Boss, why: RayWhy): void {
  b.ray!.why = why;
  set(b, 'dazed');
}

/** Hurt by you: what it counts for, and what it does about it. `amount`: as your weapon has it; `dmg`: off its bar. */
export function rayHurt(b: Boss, amount: number, dmg: number, from: Vec3 | null): { dmg: number; cue: RayCue | null } {
  const r = b.ray!;
  if (b.mode === 'gaze') {
    r.hurt += dmg;
    const G = RAY.gaze, blast = amount >= G.power && r.wary <= 0;
    if (blast) r.wary = G.wary;
    if (blast || r.hurt >= G.blink) { daze(b, 'blink'); return { dmg, cue: 'blink' }; }
  }
  if (b.mode === 'hunt' && from) {
    const H = RAY.hunt;
    const blind = !inCone(huntCone(b.pos, b.yaw, r.floorY), { x: from.x, y: from.y + 1.1, z: from.z });
    r.alert = H.alert;
    r.from = { ...from };
    r.bored = 0;
    if (!blind) return { dmg, cue: null };
    if (amount >= H.ambush && r.seen < 1 && hyp(from.x - b.pos.x, from.z - b.pos.z) < H.close) { daze(b, 'ambush'); return { dmg: dmg + H.damage, cue: 'ambush' }; }
    return { dmg: dmg * H.behind, cue: null };
  }
  return { dmg, cue: null };
}
/** One of its suns, batted back into it. */
export function raySunned(b: Boss): boolean {
  if (!rayTangible(b)) return false;
  b.hp = Math.max(rayFloor(b), b.hp - RAY.suns.back);
  b.flash = 0.25;
  daze(b, 'sun');
  return true;
}
/** A hit on one of its reflections. */
export function popReflection(k: RayCopy): boolean {
  if (!k.alive) return false;
  k.alive = false;
  return true;
}
/** The last sun: can you send it back from here? */
export function lastSunNear(b: Boss, chest: Vec3): boolean {
  const s = b.ray?.sun;
  return !!s && s.mine && hyp(s.pos.x - chest.x, s.pos.y - chest.y, s.pos.z - chest.z) < RAY.last.reach;
}
export function sendLastSun(b: Boss): void {
  const r = b.ray!, s = r.sun!;
  s.mine = false;
  s.t = 0;
  r.sent++;
  const d = { x: b.pos.x - s.pos.x, y: b.pos.y - s.pos.y, z: b.pos.z - s.pos.z }, l = hyp(d.x, d.y, d.z) || 1, v = RAY.last.back;
  s.vel = { x: (d.x / l) * v, y: (d.y / l) * v, z: (d.z / l) * v };
}

/** Toward a point, this far at most. True when it's there. */
function go(at: Vec3, to: Vec3, step: number): boolean {
  const d = { x: to.x - at.x, y: to.y - at.y, z: to.z - at.z }, l = hyp(d.x, d.y, d.z);
  if (l <= step) { Object.assign(at, to); return true; }
  at.x += (d.x / l) * step; at.y += (d.y / l) * step; at.z += (d.z / l) * step;
  return false;
}
const sightOf = (ctx: BossContext) => ctx.sight ?? (() => ({ clear: true as const }));

/** Its shot, down the line where it stopped. */
function fire(b: Boss, r: RayState, ctx: BossContext, out: RayOut): void {
  const G = RAY.gaze, e = b.pos, d = { x: r.gaze.x - e.x, y: r.gaze.y - e.y, z: r.gaze.z - e.z }, l = hyp(d.x, d.y, d.z) || 1;
  const u = { x: d.x / l, y: d.y / l, z: d.z / l }, far = { x: e.x + u.x * G.reach, y: e.y + u.y * G.reach, z: e.z + u.z * G.reach };
  const s = sightOf(ctx)(e, far), end = s.clear ? far : s.at, reach = hyp(end.x - e.x, end.y - e.y, end.z - e.z);
  const c = { x: ctx.chest.x - e.x, y: ctx.chest.y - e.y, z: ctx.chest.z - e.z }, a = c.x * u.x + c.y * u.y + c.z * u.z;
  const hit = a > 0 && a < reach + 0.3 && hyp(c.x - u.x * a, c.y - u.y * a, c.z - u.z * a) < G.hit;
  out.snipe = { from: { ...e }, to: hit ? { ...ctx.chest } : end, hit, ...(!s.clear && s.group && !hit ? { group: s.group } : {}) };
  if (hit) out.hurts.push({ amount: G.damage, from: { ...e }, by: 'gaze' });
}

/** What next: out of a bag, so it does each of them before it does one again. */
function next(b: Boss, r: RayState, rng: () => number): void {
  if (r.act === 2) return set(b, 'hunt');
  if (!r.bag.length) {
    const all: BossMode[] = r.act === 1 ? ['gaze', 'arms', 'gaze', 'flash', 'suns'] : ['gaze', 'arms', 'suns', 'flash', 'gaze', 'arms'];
    while (all.length) r.bag.push(all.splice(Math.floor(rng() * all.length), 1)[0]);
    // (Not the same thing twice running; and it starts by staring)
    if (r.act === 1 && b.last === 'intro') { r.bag = r.bag.filter((m) => m !== 'gaze'); r.bag.splice(1, 0, 'gaze'); r.bag.unshift('gaze'); }
    if (r.bag[0] === b.last && r.bag.length > 1) r.bag.push(r.bag.shift()!);
  }
  const m = r.bag.shift()!;
  set(b, m);
  b.last = m;
  if (m === 'gaze') r.shots = pick(r, RAY.gaze.shots);
  if (m === 'suns') r.shots = pick(r, RAY.suns.count);
}

const onRing = (r: RayState, a: number, rad: number, y: number): Vec3 => ({ x: r.mid.x + Math.sin(a) * rad, y, z: r.mid.z + Math.cos(a) * rad });

/** Going round the columns, looking (it, or a reflection of it): along the ring, its head swinging. */
function wander(p: { pos: Vec3; yaw: number; dirn: 1 | -1 }, r: RayState, sway: number, dt: number, rng: () => number): void {
  const H = RAY.hunt, a = Math.atan2(p.pos.x - r.mid.x, p.pos.z - r.mid.z);
  if (rng() < dt * 0.14) p.dirn = p.dirn === 1 ? -1 : 1;
  const to = onRing(r, a + (p.dirn * 1.2) / H.ring, H.ring + Math.sin(sway * 0.37) * 2.4, r.floorY + RAY.hover);
  go(p.pos, to, H.speed * dt);
  const want = facing(p.pos, onRing(r, a + p.dirn * 0.7, H.ring - 1, 0)) + Math.sin(sway) * H.sweep;
  const d = wrap(want - p.yaw), s = H.turn * 0.6 * dt;
  p.yaw = wrap(p.yaw + Math.max(-s, Math.min(s, d)));
}

export function stepRay(b: Boss, dt: number, ctx: BossContext): RayOut {
  const r = b.ray!, out: RayOut = { cues: [], snipe: null, shots: [], hurts: [] };
  const cue = (what: RayCue, at: Vec3 = b.pos) => out.cues.push({ what, at: { ...at } });
  const sight = sightOf(ctx), high = r.floorY + RAY.hover;
  r.wary = Math.max(0, r.wary - dt);
  r.st += dt;
  r.sway += dt * 1.5;
  const lidTo = b.mode === 'intro' ? (b.t > RAY.cine.open[0] || !r.cinematic ? 1 : 0) : rayOpen(b) || b.mode === 'last' || (b.mode === 'flash' && b.t > pick(r, RAY.flash.warn) - 0.12) ? 1 : 0;
  r.lid += Math.max(-dt * 6, Math.min(dt * 6, lidTo - r.lid));
  const lookAt = (at: Vec3, rate = 5) => {
    const d = wrap(facing(b.pos, at) - b.yaw);
    b.yaw = wrap(b.yaw + d * Math.min(1, dt * rate));
    const p = Math.atan2(at.y - b.pos.y, hyp(at.x - b.pos.x, at.z - b.pos.z));
    r.pitch += (p - r.pitch) * Math.min(1, dt * rate);
  };
  // Its act's over?
  if (rayTangible(b) && b.mode !== 'last' && b.hp <= rayFloor(b) + 1e-6) {
    if (r.act < 3) { r.copies = []; r.seen = 0; b.fade = 1; set(b, 'phase'); cue(r.act === 1 ? 'act2' : 'act3'); }
    else { set(b, 'last'); cue('last'); }
  }
  switch (b.mode) {
    case 'dormant':
      b.fade = 0;
      break;
    case 'intro': {
      const C = RAY.cine;
      b.fade = 1;
      b.introFill = Math.min(1, b.t / (r.cinematic ? C.end : RAY.introTime));
      if (!r.cinematic) {
        go(b.pos, { ...r.mid, y: high }, 14 * dt);
        lookAt(ctx.chest);
        if (b.t >= RAY.introTime) { set(b, 'idle'); b.last = 'intro'; }
        break;
      }
      const part = (x: readonly number[]) => { const k = Math.max(0, Math.min(1, (b.t - x[0]) / (x[1] - x[0]))); return k * k * (3 - 2 * k); };
      if (b.t - dt < C.rise[0] && b.t >= C.rise[0]) cue('rise');
      if (b.t - dt < C.open[0] && b.t >= C.open[0]) cue('open');
      const up = part(C.rise), over = part(C.over);
      b.pos = { x: r.mid.x, y: r.floorY - 8 + up * 12.5 - over * (4.5 - RAY.hover - 0.6), z: r.mid.z - 25 + over * 25 };
      if (b.t < C.find[0]) lookAt({ x: ctx.chest.x + Math.sin(b.t * 1.4) * 7, y: r.floorY + 1, z: ctx.chest.z }, 3);
      else {
        lookAt(ctx.chest, 4);
        const past = { x: ctx.chest.x + 1.5, y: ctx.chest.y + 0.4, z: ctx.chest.z };
        go(r.gaze, past, 16 * dt);
      }
      if (b.t - dt < C.find[1] && b.t >= C.find[1]) cue('lock');
      if (b.t >= C.fire && !r.cineFired) {
        r.cineFired = true;
        const s = sight(b.pos, r.gaze), d = { x: r.gaze.x - b.pos.x, y: r.gaze.y - b.pos.y, z: r.gaze.z - b.pos.z };
        out.snipe = { from: { ...b.pos }, to: s.clear ? { x: r.gaze.x + d.x, y: r.gaze.y + d.y, z: r.gaze.z + d.z } : s.at, hit: false };
      }
      if (b.t >= C.end) { r.cinematic = false; set(b, 'idle'); b.last = 'intro'; }
      break;
    }
    case 'idle': {
      // Round it goes, lid shut, facing you
      const a = Math.atan2(b.pos.x - r.mid.x, b.pos.z - r.mid.z);
      const to = onRing(r, a + r.dirn * 0.35, RAY.orbit, high + Math.sin(r.sway) * 0.35);
      go(b.pos, to, RAY.glide * dt);
      lookAt(ctx.chest);
      Object.assign(r.gaze, ctx.chest);
      if (b.t >= pick(r, RAY.idle)) { if (ctx.rng() < 0.4) r.dirn = r.dirn === 1 ? -1 : 1; next(b, r, ctx.rng); if (b.last === 'gaze') cue('open'); }
      break;
    }
    case 'gaze': {
      const G = RAY.gaze;
      if (r.stage === 'warm') {
        go(r.gaze, ctx.chest, pick(r, G.follow) * dt);
        lookAt(r.gaze, 9);
        if (r.st >= pick(r, G.warm)) { r.stage = 'aim'; r.st = 0; cue('lock'); }
      } else if (r.stage === 'aim') {
        lookAt(r.gaze, 14);
        if (r.st >= pick(r, G.commit)) {
          fire(b, r, ctx, out);
          r.shots--;
          r.stage = 'again';
          r.st = 0;
        }
      } else if (r.st >= G.again) {
        if (r.shots > 0) { r.stage = 'warm'; r.st = pick(r, G.warm) * 0.35; Object.assign(r.gaze, { x: (r.gaze.x + ctx.chest.x) / 2, y: ctx.chest.y, z: (r.gaze.z + ctx.chest.z) / 2 }); }
        else if (r.act === 2) leave(b, r, cue);
        else set(b, 'idle');
      }
      break;
    }
    case 'arms': {
      const A = RAY.arms;
      const there = go(b.pos, { ...r.mid, y: r.floorY + 1.9 }, 11 * dt);
      if (!r.arms.length) {
        if (!there) { b.t = 0; break; }
        const w = pick(r, A.turn) * r.dirn, a0 = facing(ctx.feet, r.mid) + Math.PI / 2;
        // (0 is where you are: they start a quarter turn off you)
        r.arms = r.act === 1
          ? [{ a: a0, w, y: A.low }, { a: a0 + Math.PI, w, y: A.low }]
          : [{ a: a0, w, y: A.low }, { a: a0 + Math.PI, w, y: A.low }, { a: a0 + Math.PI / 2, w: -w * 0.7, y: A.high }];
        r.armsUp = true;
        cue('arms');
      }
      if (r.armsUp && b.t >= A.rise) r.armsUp = false;
      const on = b.t - A.rise, faster = 1 + A.more * Math.max(0, on / pick(r, A.time));
      for (const m of r.arms) {
        if (!r.armsUp) m.a += m.w * faster * dt;
        if (!r.armsUp && armHits(r, m, ctx)) out.hurts.push({ amount: A.damage, from: null, by: m.y < 1 ? 'armLow' : 'armHigh' });
      }
      b.yaw = wrap(r.arms[0].a + Math.PI);
      r.pitch *= 0.9;
      if (on >= pick(r, A.time)) { cue('armsEnd'); r.dirn = r.dirn === 1 ? -1 : 1; set(b, 'idle'); }
      break;
    }
    case 'flash': {
      const F = RAY.flash, warn = pick(r, F.warn);
      go(b.pos, { x: b.pos.x, y: high + 1.2, z: b.pos.z }, 2 * dt);
      lookAt(ctx.chest);
      if (b.t >= (warn / 3) * r.ticks && r.ticks < 3) { r.ticks++; cue('tick'); }
      if (b.t >= warn) {
        cue('flash');
        const e = ctx.eye ?? ctx.chest, d = { x: b.pos.x - e.x, y: b.pos.y - e.y, z: b.pos.z - e.z }, l = hyp(d.x, d.y, d.z) || 1;
        const k = ctx.look ? (d.x * ctx.look.x + d.y * ctx.look.y + d.z * ctx.look.z) / l : 1;
        if (k > F.look && sight(b.pos, e).clear) { out.hurts.push({ amount: F.damage, from: null, by: 'flash' }); cue('dazzled', ctx.chest); }
        else cue('looked', ctx.chest);
        daze(b, 'spent');
      }
      break;
    }
    case 'suns': {
      const S = RAY.suns;
      lookAt(ctx.chest, 7);
      if (b.t >= S.warm + S.every * r.ticks && r.shots > 0) {
        r.ticks++;
        r.shots--;
        const f = { x: -Math.sin(b.yaw), z: -Math.cos(b.yaw) }, from = { x: b.pos.x + f.x * 1.5, y: b.pos.y, z: b.pos.z + f.z * 1.5 };
        const d = { x: ctx.chest.x - from.x, y: ctx.chest.y - from.y, z: ctx.chest.z - from.z }, l = hyp(d.x, d.y, d.z) || 1;
        out.shots.push({ pos: from, vel: { x: (d.x / l) * S.speed, y: (d.y / l) * S.speed, z: (d.z / l) * S.speed }, life: 5, look: 'orb', damage: S.damage });
        cue('sun', from);
      }
      if (r.shots <= 0 && b.t >= S.warm + S.every * r.ticks + 1.1) set(b, 'idle');
      break;
    }
    case 'dazed':
      go(b.pos, { x: b.pos.x, y: r.floorY + 1.7, z: b.pos.z }, 4 * dt);
      r.pitch += (-0.35 - r.pitch) * Math.min(1, dt * 5);
      if (b.t >= RAY.dazed[r.why]) { if (r.act === 2) leave(b, r, cue); else set(b, 'idle'); }
      break;
    case 'phase': {
      const P = RAY.phase;
      go(b.pos, { ...r.mid, y: high + 1.5 }, 9 * dt);
      lookAt(ctx.chest);
      if (b.t - dt < P.turn && b.t >= P.turn) {
        r.act = r.act === 1 ? 2 : 3;
        r.dark = r.act === 2;
        cue(r.dark ? 'dark' : 'light');
      }
      if (b.t >= P.time) {
        r.bag = [];
        if (r.act === 2) {
          r.copies = Array.from({ length: RAY.hunt.copies }, () => ({ pos: { ...b.pos }, yaw: 0, leg: 0, dirn: 1 as const, alive: false }));
          leave(b, r, cue);
        } else set(b, 'idle');
      }
      break;
    }
    case 'fade': {
      // Gone from here; it comes back somewhere you aren't
      const F = RAY.hunt.fade;
      b.fade = b.t < F ? Math.max(0, 1 - b.t / (F * 0.6)) : Math.min(1, (b.t - F) / 0.3);
      if (b.t >= F && r.to) {
        b.pos = { ...r.to };
        r.to = null;
        const a = Math.atan2(b.pos.x - r.mid.x, b.pos.z - r.mid.z);
        b.yaw = facing(b.pos, onRing(r, a + 0.7, RAY.hunt.ring, 0));
        r.dirn = ctx.rng() < 0.5 ? 1 : -1;
        r.copies.forEach((k, i) => {
          k.alive = true;
          k.pos = onRing(r, a + ((i + 1) * Math.PI * 2) / (r.copies.length + 1), RAY.hunt.ring, high);
          k.dirn = ctx.rng() < 0.5 ? 1 : -1;
          k.yaw = ctx.rng() * 6;
        });
        cue('copies');
      }
      if (b.t >= F + 0.3) { b.fade = 1; r.seen = 0; r.alert = 0; r.bored = 0; set(b, 'hunt'); cue('hunt'); }
      break;
    }
    case 'hunt': {
      const H = RAY.hunt;
      if (r.alert > 0 && r.from) {
        r.alert -= dt;
        const d = wrap(facing(b.pos, r.from) - b.yaw), s = H.turn * dt;
        b.yaw = wrap(b.yaw + Math.max(-s, Math.min(s, d)));
      } else wander({ pos: b.pos, get yaw() { return b.yaw; }, set yaw(v) { b.yaw = v; }, get dirn() { return r.dirn; }, set dirn(v) { r.dirn = v; } }, r, r.sway, dt, ctx.rng);
      r.pitch += (-0.15 - r.pitch) * Math.min(1, dt * 4);
      r.copies.forEach((k, i) => { if (k.alive) wander(k, r, r.sway * 0.9 + i * 2.1 + 1, dt, ctx.rng); });
      // Does any of them see you?
      let rate = 0;
      for (const c of rayCones(b)) if (inCone(c, ctx.chest) && sight(c.lens, ctx.chest).clear) rate = Math.max(rate, H.see[0] + (H.see[1] - H.see[0]) * Math.min(1, hyp(ctx.chest.x - c.lens.x, ctx.chest.z - c.lens.z) / c.length));
      r.seen = Math.max(0, Math.min(1, r.seen + (rate > 0 ? rate : -H.forget) * dt));
      r.bored += dt;
      if (r.seen >= 1) {
        // There you are
        cue('seen');
        set(b, 'gaze');
        r.shots = pick(r, RAY.gaze.shots);
        Object.assign(r.gaze, { x: ctx.chest.x, y: ctx.chest.y, z: ctx.chest.z });
      } else if (r.bored >= H.bored) { r.bored = 0; set(b, 'flash'); }
      break;
    }
    case 'last': {
      const L = RAY.last;
      go(b.pos, { ...r.mid, y: high + 0.4 }, 8 * dt);
      lookAt(ctx.chest);
      const s = r.sun;
      if (!s) {
        if (b.t >= L.wait) {
          const f = { x: -Math.sin(b.yaw), z: -Math.cos(b.yaw) };
          r.sun = { pos: { x: b.pos.x + f.x * 1.8, y: b.pos.y, z: b.pos.z + f.z * 1.8 }, vel: { x: f.x, y: 0, z: f.z }, mine: true, t: 0 };
          cue('lastSun');
        }
        break;
      }
      s.t += dt;
      if (s.mine) {
        // It comes round after you, but not tightly
        const v = L.speed[Math.min(r.sent, L.speed.length - 1)], d = { x: ctx.chest.x - s.pos.x, y: ctx.chest.y - s.pos.y, z: ctx.chest.z - s.pos.z }, l = hyp(d.x, d.y, d.z) || 1, k = Math.min(1, L.turn * dt * (s.t < 0.1 ? 60 : 1));
        const n = { x: s.vel.x + ((d.x / l) * v - s.vel.x) * k, y: s.vel.y + ((d.y / l) * v - s.vel.y) * k, z: s.vel.z + ((d.z / l) * v - s.vel.z) * k }, m = hyp(n.x, n.y, n.z) || 1;
        s.vel = { x: (n.x / m) * v, y: (n.y / m) * v, z: (n.z / m) * v };
        if (l < L.radius) { out.hurts.push({ amount: L.damage, from: { ...s.pos }, by: 'last' }); cue('lastHit', s.pos); r.sun = null; b.t = 0; break; }
        if (s.t > L.life) { r.sun = null; b.t = 0; break; }
      } else if (hyp(b.pos.x - s.pos.x, b.pos.y - s.pos.y, b.pos.z - s.pos.z) < 1.7) {
        if (r.sent >= L.need) {
          // In it goes
          cue('sunBack');
          r.sun = null;
          b.hp = 0;
          set(b, 'dying');
          break;
        }
        s.mine = true;
        s.t = 0;
        cue('lastBack', s.pos);
      }
      s.pos.x += s.vel.x * dt; s.pos.y += s.vel.y * dt; s.pos.z += s.vel.z * dt;
      break;
    }
    case 'dying':
      r.dark = false;
      r.arms = [];
      r.copies = [];
      b.fade = 1;
      if (b.t >= RAY.dyingTime) set(b, 'dead');
      break;
  }
  return out;
}

/** Off it goes, elsewhere (act 2): across the room from you. */
function leave(b: Boss, r: RayState, cue: (what: RayCue) => void): void {
  const away = Math.atan2(b.pos.x - r.mid.x, b.pos.z - r.mid.z) + Math.PI * (0.7 + (r.sway % 0.6));
  r.to = onRing(r, away, RAY.hunt.ring, r.floorY + RAY.hover);
  set(b, 'fade');
  cue('fade');
}

/** Is this arm of light through you? (Columns don't stop it: jump the low, slide under the high.) */
export function armHits(r: RayState, m: RayArm, ctx: Pick<BossContext, 'feet' | 'body'>): boolean {
  const dx = ctx.feet.x - r.mid.x, dz = ctx.feet.z - r.mid.z, ux = Math.sin(m.a), uz = Math.cos(m.a), a = dx * ux + dz * uz;
  if (a < 0.6 || a > RAY.arms.length || Math.abs(dx * uz - dz * ux) > RAY.arms.wide) return false;
  const lo = ctx.body?.min.y ?? ctx.feet.y, hi = ctx.body?.max.y ?? ctx.feet.y + 1.7, y = r.floorY + m.y;
  return lo < y + RAY.arms.thick && hi > y - RAY.arms.thick;
}
