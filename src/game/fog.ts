// FOG, CULL's fifth lieutenant (docs/story.md). It isn't drawn until there's light on it, and it has Pip. The rule's
// the marsh's own (src/game/glow.ts): only what's in the light is real.
//  - Act 1, SOMETHING IN THE MIST. It goes round you out past the lanterns: two pale eyes, Pip's red light blinking.
//    In the dark your shots go straight through it. In a lantern's light it's solid.
//     rush:  its eyes blaze, and it comes straight through where you're standing. Have a lit lantern on its way, and
//            shoot it as it crosses the light; hurt it enough there and it goes down.
//     snuff: it comes to a lantern to put it out. That's it standing in the light, holding still.
//     mist:  bolts of it, out of the dark.
//  - Act 2, THE WHOLE OF IT (at 66%). It breathes in all the mist there is and stands up over the grove, forty feet of
//    it. Its hands come down: one over you, following, then flat (a ring runs out along the ground: jump). A hand
//    planted in a lantern's light is solid: break both and it falls on its face, heart and all.
//     sweep: an arm across the whole grove, low: jump it. It puts out the lanterns it passes.
//     gale:  it breathes in (it drags you), then out. Get behind a standing stone.
//  - Act 3, WHITEOUT (at 30%). It can't hold itself up. Everything's white, the lanterns drown, and Pip fights back:
//    its light stays on, and that light makes FOG real wherever it is. Three shapes with no light in them come with it.
//    Pip bites, now and then: it stops, wide open.
//  - The last of it: with nothing left it runs, Pip in its chest. Catch it. Reach in.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import type { EnemyShot } from './enemies';

export const FOG = {
  hp: 150,
  /** Its body, when it's your size: from the ground. */
  centreY: 1.7, radius: 1.25, height: 3.4,
  contactDamage: 4,
  introTime: 1.8, dyingTime: 5.6,
  /** The acts start at these shares of its health. */
  acts: [0.66, 0.3],
  /** The grove's radius (it stays inside; you get thorns at the edge of it). */
  round: 19,
  idle: [1.5, 1.1, 0.7],
  stalk: { near: 9.5, speed: 6.5, turn: 0.55 },
  rush: { warn: 0.95, lock: 0.25, speed: 19, past: 8, damage: 5, twice: 0.4 },
  /** Hurt this much in the light in one go, it goes down for so long. */
  stagger: 5, dazed: { light: 3.4, slump: 6.5, pip: 2.8 },
  snuff: { speed: 9, time: 1.9, reach: 1.9 },
  mist: { waves: 3, every: 0.65, count: [3, 3, 5], spread: 0.24, speed: 10, damage: 3, warn: 0.6 },
  lantern: { light: 7, burn: 26, radius: 0.6 },
  rise: 4.2,
  /** Act 2: it stands this far back of the grove's middle; how high its head is; where its head lies when it's down. */
  giant: { back: 25, head: 13, down: 13.5, downY: 2.1, headRadius: 2.7 },
  hand: { hp: 9, follow: 6.6, over: 1.25, hang: 0.38, fall: 0.14, down: 2.9, radius: 1.7, hit: 2.7, damage: 6, height: 8, share: 0.4 },
  wave: { speed: 10, reach: 17, high: 0.7, damage: 4, thick: 0.55 },
  sweep: { warn: 1.05, time: 1.9, from: 0.92, high: 1.05, damage: 5, thick: 0.75 },
  gale: { in: 1.7, out: 3.1, pull: 2.6, push: 10.5, shelter: 4.5, wide: 1.25, damage: 4 },
  /** Act 3: how many shapes with it, how far round you, a rush each this often. */
  white: { shapes: 3, ring: 9, every: 1.35, warn: 0.7, speed: 16, damage: 3, radius: 1.1, bite: 9 },
  last: { speed: 6.4, tire: 0.14, reach: 2.1, shape: 1.6 },
  /** The first time: lanterns lit; it comes at you putting them out, stands up in front of you, talks, goes. */
  cine: { end: 12, trailFrom: 2.2, trailTo: 5.2, riseAt: 5.4, sinkAt: 10.2, ahead: 5 },
};

export type FogCue = 'warn' | 'rush' | 'snuffing' | 'snuffed' | 'mist' | 'solid' | 'down' | 'act2' | 'risen' | 'over' | 'slam' | 'handUp' | 'handBroke' | 'slump' | 'sweepWarn' | 'sweep' | 'in' | 'gale' | 'galeEnd' | 'act3' | 'shape' | 'shapePop' | 'bite' | 'last' | 'freed' | 'rise' | 'gone' | 'lampOut';
export interface Lantern { pos: Vec3; lit: boolean; /** Seconds of burning left. */ left: number; /** Seconds left of being snuffed (0: it isn't). */ snuff: number }
export interface FogHand { pos: Vec3; hp: number; state: 'up' | 'over' | 'hang' | 'down' | 'broken'; t: number }
export interface FogShape { pos: Vec3; a: number; act: 'ring' | 'warn' | 'rush' | 'gone'; t: number; dir: { x: number; z: number }; alive: boolean }

export interface FogState {
  act: 1 | 2 | 3;
  floorY: number;
  mid: Vec3;
  lanterns: Lantern[];
  /** Standing stones: shelter from its breath. */
  stones: Vec3[];
  /** 0 not to be seen .. 1 all of it; how big it's standing (0: your size, 1: over the grove). */
  shown: number;
  big: number;
  /** In a light (it's solid). */
  solid: boolean;
  ang: number;
  dirn: 1 | -1;
  bag: BossMode[];
  stage: number;
  dir: { x: number; z: number };
  left: number;
  rushes: number;
  hurt: number;
  why: keyof typeof FOG.dazed;
  target: number;
  waves: { centre: Vec3; r: number }[];
  hands: [FogHand, FogHand];
  /** Its arm across the grove: which way it goes (1: east to west), where it is (radians off south), if it's moving. */
  arm: { a: number; dirn: 1 | -1; on: boolean } | null;
  /** Its breath: -1 all the way in .. 1 all the way out. */
  breath: number;
  sheltered: boolean;
  shapes: FogShape[];
  shapeT: number;
  biteT: number;
  /** The whiteout (0..1). */
  white: number;
  pipFights: boolean;
  beepT: number;
  cinematic: boolean;
  cineFrom: Vec3;
  cineTo: Vec3;
}
export interface FogOut {
  beep: { at: Vec3; urgent: boolean; dim: boolean } | null;
  cues: { what: FogCue; at: Vec3 }[];
  shots: EnemyShot[];
  hurts: { amount: number; from: Vec3; by: string }[];
  /** You're carried along (m/s). */
  push: Vec3 | null;
  freed: boolean;
}

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const setMode = (b: Boss, m: BossMode) => { b.last = b.mode; b.mode = m; b.t = 0; };
const fighting = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead' && b.mode !== 'transform';
const byAct = <T,>(b: Boss, v: readonly T[]): T => v[b.fog!.act - 1];

export function createFog(spawn: BossSpawn): FogState {
  const hand = (): FogHand => ({ pos: { ...spawn.pos, y: spawn.pos.y + FOG.hand.height }, hp: FOG.hand.hp, state: 'up', t: 0 });
  return {
    act: 1, floorY: spawn.pos.y, mid: { ...spawn.pos },
    lanterns: (spawn.lanterns ?? []).map((pos) => ({ pos: { ...pos }, lit: true, left: Infinity, snuff: 0 })),
    stones: (spawn.perches ?? []).map((p) => ({ ...p })),
    shown: 0, big: 0, solid: false, ang: 0, dirn: 1, bag: [], stage: 0, dir: { x: 0, z: 1 }, left: 0, rushes: 0, hurt: 0, why: 'light', target: -1,
    waves: [], hands: [hand(), hand()], arm: null, breath: 0, sheltered: false, shapes: [], shapeT: 0, biteT: 0, white: 0, pipFights: false, beepT: 1,
    cinematic: false, cineFrom: { ...spawn.pos }, cineTo: { ...spawn.pos },
  };
}

/** Where its heart is (what you hit). */
export function fogCentre(b: Boss): Vec3 {
  const f = b.fog!;
  if (f.act === 2 && f.big > 0.5) return f.why === 'slump' && b.mode === 'dazed' ? { x: f.mid.x, y: f.floorY + FOG.giant.downY, z: f.mid.z - FOG.giant.down } : { x: f.mid.x, y: f.floorY + FOG.giant.head, z: f.mid.z - FOG.giant.back };
  return { x: b.pos.x, y: b.pos.y + FOG.centreY, z: b.pos.z };
}
export const fogRadius = (b: Boss): number => (b.fog!.act === 2 ? FOG.giant.headRadius : FOG.radius);
/** There to be hit: in the light, down, or with Pip's light on. */
export function fogTangible(b: Boss): boolean {
  const f = b.fog!;
  if (!fighting(b) || b.mode === 'last') return false;
  if (f.act === 2) return b.mode === 'dazed' && b.t > 0.5;
  return f.act === 3 || f.solid || b.mode === 'dazed';
}
/** As low as its health goes in this act. */
export const fogFloor = (b: Boss): number => (b.fog!.act === 3 ? 1 : FOG.hp * FOG.acts[b.fog!.act - 1]);
/** It's been hit, this hard. */
export function fogHurt(b: Boss, amount: number): void { b.fog!.hurt += amount; }

export function fogTouches(b: Boss, box: Box): boolean {
  const f = b.fog!;
  if (f.act === 2 || !(b.mode === 'dash' && f.stage === 1)) return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x)), cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < b.pos.y + FOG.height && box.max.y > b.pos.y && Math.hypot(cx - b.pos.x, cz - b.pos.z) < 1.0;
}

/** A shot at a lantern: it lights. Not in the whiteout. */
export function lightLantern(f: FogState, i: number): boolean {
  const l = f.lanterns[i];
  if (!l || f.act === 3 || f.breath > 0.3) return false;
  if (l.lit && l.left > FOG.lantern.burn - 1) return false;
  l.lit = true;
  l.left = FOG.lantern.burn;
  l.snuff = 0;
  return true;
}
const inLight = (f: FogState, p: Vec3, more = 0) => f.lanterns.some((l) => l.lit && dist(l.pos, p) < FOG.lantern.light + more);
/** A hand that's down, in the light: solid. */
export const handSolid = (b: Boss, i: number): boolean => b.fog!.act === 2 && b.fog!.hands[i].state === 'down' && inLight(b.fog!, b.fog!.hands[i].pos, 1);
/** Shoot a hand: true if it breaks. */
export function hitHand(b: Boss, i: number, damage: number): boolean {
  const f = b.fog!, h = f.hands[i];
  if (!handSolid(b, i)) return false;
  h.hp -= damage;
  b.flash = 0.12;
  b.hp = Math.max(fogFloor(b), b.hp - damage * FOG.hand.share);
  if (h.hp > 0) return false;
  h.state = 'broken';
  h.t = 0;
  return true;
}
/** Shoot a shape: one's enough. */
export function popShape(k: FogShape): boolean {
  if (!k.alive) return false;
  k.alive = false;
  k.act = 'gone';
  k.t = 0;
  return true;
}

function next(b: Boss, ctx: BossContext, out: FogOut): void {
  const f = b.fog!;
  if (!f.bag.length) f.bag = f.act === 1 ? ['dash', 'siphon', 'dash', 'volley'] : f.act === 2 ? ['slam', 'slam', 'sweep', 'slam', 'gale'] : ['ring'];
  let i = Math.floor(ctx.rng() * f.bag.length);
  // (Act 2 opens with its hands; the same thing never comes round twice running but for those)
  if (f.act === 2 && b.last === 'transform') i = f.bag.indexOf('slam');
  else if (f.bag[i] === b.last && b.last !== 'slam') i = (i + 1) % f.bag.length;
  let m = f.bag.splice(i, 1)[0];
  if (m === 'siphon' && !f.lanterns.some((l) => l.lit)) m = 'dash';
  setMode(b, m);
  f.stage = 0;
  f.hurt = 0;
  if (m === 'dash') f.rushes = f.act === 1 && b.hp < FOG.hp * 0.83 ? 2 : 1;
  if (m === 'siphon') {
    f.target = f.lanterns.map((l, k) => ({ l, k })).filter((q) => q.l.lit).sort((p, q) => dist(p.l.pos, ctx.feet) - dist(q.l.pos, ctx.feet))[0].k;
  }
  if (m === 'slam') {
    // The hand on your side of it; if that one's broken, the other
    const want = ctx.feet.x > f.mid.x ? 1 : 0, k = f.hands[want].state === 'up' ? want : 1 - want;
    f.target = k;
    const h = f.hands[k];
    if (h.state !== 'up') return void setMode(b, 'idle');
    h.state = 'over';
    h.t = 0;
    out.cues.push({ what: 'over', at: { ...h.pos } });
  }
  if (m === 'sweep') {
    const d = (ctx.rng() < 0.5 ? 1 : -1) as 1 | -1;
    f.arm = { a: -d * FOG.sweep.from, dirn: d, on: false };
    out.cues.push({ what: 'sweepWarn', at: ctx.feet });
  }
  if (m === 'gale') out.cues.push({ what: 'in', at: fogCentre(b) });
}

const face = (b: Boss, p: Vec3) => { b.yaw = Math.atan2(-(p.x - b.pos.x), -(p.z - b.pos.z)); };
/** Inside the grove. */
function keepIn(f: FogState, p: Vec3, r = FOG.round - 1.5): void {
  const d = dist(p, f.mid);
  if (d > r) { p.x = f.mid.x + ((p.x - f.mid.x) / d) * r; p.z = f.mid.z + ((p.z - f.mid.z) / d) * r; }
}
function daze(b: Boss, why: keyof typeof FOG.dazed): void {
  b.fog!.why = why;
  b.fog!.hurt = 0;
  setMode(b, 'dazed');
}
function cinematic(b: Boss, f: FogState, dt: number, ctx: BossContext, out: FogOut): void {
  const c = FOG.cine, t = b.t;
  if (t - dt <= 0) {
    for (const l of f.lanterns) { l.lit = true; l.left = Infinity; }
    const dx = f.mid.x - ctx.feet.x, dz = f.mid.z - ctx.feet.z, l = Math.hypot(dx, dz) || 1, u = { x: dx / l, z: dz / l };
    f.cineFrom = { x: f.mid.x + u.x * 15, y: f.floorY, z: f.mid.z + u.z * 15 };
    f.cineTo = { x: ctx.feet.x + u.x * c.ahead, y: f.floorY, z: ctx.feet.z + u.z * c.ahead };
  }
  if (t < c.trailTo) {
    const k = Math.max(0, (t - c.trailFrom) / (c.trailTo - c.trailFrom)), e = k * k * (3 - 2 * k);
    b.pos = { x: f.cineFrom.x + (f.cineTo.x - f.cineFrom.x) * e, y: f.floorY, z: f.cineFrom.z + (f.cineTo.z - f.cineFrom.z) * e };
    f.shown = 0.35;
    // Out they go, the far ones first
    const order = f.lanterns.map((_, i) => i).sort((p, q) => dist(f.lanterns[q].pos, ctx.feet) - dist(f.lanterns[p].pos, ctx.feet));
    order.forEach((i, j) => {
      const l = f.lanterns[i];
      if (l.lit && t >= c.trailFrom + ((j + 0.5) / order.length) * (c.trailTo - c.trailFrom)) { l.lit = false; out.cues.push({ what: 'snuffed', at: { ...l.pos } }); }
    });
  } else if (t < c.sinkAt) {
    b.pos = { ...f.cineTo };
    if (t - dt < c.riseAt && t >= c.riseAt) out.cues.push({ what: 'rise', at: { ...b.pos } });
    f.shown = t < c.riseAt ? 0.3 : Math.min(1, (t - c.riseAt) / 1.2);
  } else {
    if (t - dt < c.sinkAt) out.cues.push({ what: 'gone', at: { ...b.pos } });
    f.shown = Math.max(0, 1 - (t - c.sinkAt) / 0.9);
  }
  face(b, ctx.feet);
  b.introFill = Math.max(0, Math.min(1, (t - c.riseAt) / (c.sinkAt - c.riseAt)));
  if (t >= c.end) begin(b, f);
}
function begin(b: Boss, f: FogState): void {
  f.cinematic = false;
  b.introFill = 1;
  // (One left burning, the furthest from the way in: something to start from)
  f.lanterns.forEach((l, i) => { l.lit = i === 0; l.left = FOG.lantern.burn; l.snuff = 0; });
  f.shown = 0;
  f.ang = Math.PI;
  setMode(b, 'idle');
}

function mistFan(b: Boss, ctx: BossContext): EnemyShot[] {
  const m = FOG.mist, from = { x: b.pos.x, y: b.pos.y + 1.8, z: b.pos.z };
  const dx = ctx.chest.x - from.x, dy = ctx.chest.y - from.y, dz = ctx.chest.z - from.z, l = Math.hypot(dx, dz) || 1, n = byAct(b, m.count);
  return Array.from({ length: n }, (_, i) => {
    const a = Math.atan2(dx, dz) + (i - (n - 1) / 2) * m.spread;
    return { pos: { ...from }, vel: { x: Math.sin(a) * m.speed, y: (dy / l) * m.speed, z: Math.cos(a) * m.speed }, life: 4, look: 'mist' as const, damage: m.damage };
  });
}

export function stepFog(b: Boss, dt: number, ctx: BossContext): FogOut {
  const f = b.fog!, out: FogOut = { beep: null, cues: [], shots: [], hurts: [], push: null, freed: false }, F = FOG;
  const cue = (what: FogCue, at: Vec3 = b.pos) => void out.cues.push({ what, at: { ...at } });
  const hurt = (amount: number, from: Vec3, by: string) => void out.hurts.push({ amount, from: { ...from }, by });
  const on = fighting(b);
  // Pip, from inside it: faster the closer it is to coming at you
  const urgent = (b.mode === 'dash' && f.stage === 0) || b.mode === 'last';
  f.beepT -= dt;
  if (b.mode !== 'dying' && b.mode !== 'dead' && f.beepT <= 0) {
    f.beepT = b.mode === 'dormant' ? 2 : urgent ? 0.3 : f.pipFights ? 0.7 : 1.2;
    out.beep = { at: fogCentre(b), urgent, dim: false };
  }
  // The lanterns burn down
  if (on) for (const l of f.lanterns) {
    if (!l.lit) continue;
    l.left -= dt;
    if (l.left <= 0) { l.lit = false; l.snuff = 0; cue('lampOut', l.pos); }
  }
  // Its shockwaves
  for (const w of f.waves) {
    const was = w.r;
    w.r += F.wave.speed * dt;
    const d = dist(w.centre, ctx.feet);
    if (d > was - F.wave.thick && d < w.r + F.wave.thick && ctx.feet.y < f.floorY + F.wave.high) hurt(F.wave.damage, w.centre, 'wave');
  }
  f.waves = f.waves.filter((w) => w.r < F.wave.reach);
  f.white += ((f.act === 3 && b.mode !== 'dying' && b.mode !== 'dead' ? 1 : 0) - f.white) * Math.min(1, dt * 1.4);
  f.big += ((f.act === 2 && b.mode !== 'dying' ? 1 : 0) - f.big) * Math.min(1, dt * 1.6);
  if (b.mode !== 'gale') f.breath += (0 - f.breath) * Math.min(1, dt * 4);

  // Down to the end of an act: it changes
  if (on && b.mode !== 'last' && b.hp <= fogFloor(b)) {
    f.waves = [];
    f.arm = null;
    f.bag = [];
    if (f.act < 3) {
      f.act = (f.act + 1) as 2 | 3;
      for (const l of f.lanterns) { l.lit = false; l.snuff = 0; }
      cue(f.act === 2 ? 'act2' : 'act3', fogCentre(b));
      setMode(b, 'transform');
      if (f.act === 3) { f.pipFights = true; f.biteT = F.white.bite; }
      f.why = 'light';
    } else {
      // Nothing left: it runs, with Pip
      setMode(b, 'last');
      f.stage = 0;
      f.shapeT = 0.8;
      cue('last');
    }
  }

  switch (b.mode) {
    case 'dormant': case 'dead': f.shown = 0; break;
    case 'intro':
      if (f.cinematic) { cinematic(b, f, dt, ctx, out); break; }
      b.pos = { x: f.mid.x, y: f.floorY, z: f.mid.z - 5 };
      face(b, ctx.feet);
      f.shown = Math.min(1, b.t / 0.5, (F.introTime - b.t) / 0.4);
      b.introFill = Math.min(1, b.t / (F.introTime - 0.4));
      if (b.t >= F.introTime) { cue('gone'); begin(b, f); }
      break;
    case 'transform':
      if (f.act === 2) {
        // Breathing it all in, and up it goes
        f.shown = Math.min(1, b.t / 1.2);
        if (b.t - dt < 1.6 && b.t >= 1.6) cue('risen', { x: f.mid.x, y: f.floorY, z: f.mid.z - F.giant.back });
        b.yaw = Math.PI;
        for (const [i, h] of f.hands.entries()) { h.hp = F.hand.hp; h.state = 'up'; rest(f, h, i, 1); }
        if (b.t > 2.6 && b.t - dt <= 2.6) for (const i of [0, 3]) if (f.lanterns[i]) lightLantern(f, i);
      } else {
        // It comes apart; it's your size again, and everything's white
        f.shown = Math.min(1, 0.2 + b.t / F.rise);
        b.pos = { x: f.mid.x, y: f.floorY, z: f.mid.z - Math.max(5, F.giant.down - b.t * 4) };
        if (b.t - dt < 2.2 && b.t >= 2.2) f.shapes = Array.from({ length: F.white.shapes }, (_, i) => ({ pos: { ...b.pos }, a: ((i + 1) / (F.white.shapes + 1)) * Math.PI * 2, act: 'ring' as const, t: 0, dir: { x: 0, z: 1 }, alive: true }));
      }
      if (b.t >= (f.act === 2 ? F.rise : 3)) setMode(b, 'idle');
      break;
    case 'idle':
      if (f.act === 1) stalk(b, f, dt, ctx);
      if (f.act === 3) { setMode(b, 'ring'); f.stage = 0; break; }
      if (b.t >= byAct(b, F.idle)) next(b, ctx, out);
      break;
    case 'dash': {
      // Its eyes blaze; it's coming
      if (f.stage === 0) {
        face(b, ctx.feet);
        f.shown = 0.45;
        if (b.t - dt <= 0) cue('warn');
        if (b.t < F.rush.warn - F.rush.lock) { const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z, l = Math.hypot(dx, dz) || 1; f.dir = { x: dx / l, z: dz / l }; f.left = l + F.rush.past; }
        if (b.t >= F.rush.warn) { f.stage = 1; b.t = 0; cue('rush'); }
        break;
      }
      f.shown = f.solid ? 1 : 0.6;
      b.yaw = Math.atan2(-f.dir.x, -f.dir.z);
      const step = Math.min(f.left, F.rush.speed * dt);
      b.pos.x += f.dir.x * step;
      b.pos.z += f.dir.z * step;
      f.left -= step;
      keepIn(f, b.pos);
      if (f.hurt >= F.stagger) { cue('down'); daze(b, 'light'); break; }
      if (f.left <= 0 || (dist(b.pos, f.mid) > F.round - 1.7 && f.dir.x * (b.pos.x - f.mid.x) + f.dir.z * (b.pos.z - f.mid.z) > 0)) {
        f.rushes--;
        if (f.rushes > 0) { f.stage = 0; b.t = F.rush.warn - F.rush.twice - F.rush.lock; cue('warn'); }
        else { f.ang = Math.atan2(b.pos.x - ctx.feet.x, b.pos.z - ctx.feet.z); f.dirn = f.dirn === 1 ? -1 : 1; setMode(b, 'idle'); }
      }
      break;
    }
    case 'siphon': {
      // At a lantern, to put it out
      const l = f.lanterns[f.target];
      if (f.hurt >= F.stagger) { l.snuff = 0; cue('down'); daze(b, 'light'); break; }
      if (!l?.lit) { setMode(b, 'idle'); break; }
      const dx = l.pos.x - b.pos.x, dz = l.pos.z - b.pos.z, d = Math.hypot(dx, dz);
      f.shown = f.solid ? 0.95 : 0.3;
      if (d > F.snuff.reach) {
        const s = Math.min(d - F.snuff.reach + 0.01, F.snuff.speed * dt);
        b.pos.x += (dx / d) * s;
        b.pos.z += (dz / d) * s;
        face(b, l.pos);
        break;
      }
      if (l.snuff <= 0) { l.snuff = F.snuff.time; cue('snuffing', l.pos); }
      l.snuff -= dt;
      if (l.snuff <= 0) { l.snuff = 0; l.lit = false; cue('snuffed', l.pos); setMode(b, 'idle'); }
      break;
    }
    case 'volley':
      if (f.stage === 0 && b.t - dt <= 0) cue('mist');
      stalk(b, f, dt, ctx);
      f.shown = 0.4;
      if (b.t >= F.mist.warn + f.stage * F.mist.every) { out.shots = mistFan(b, ctx); f.stage++; }
      if (f.stage >= F.mist.waves) setMode(b, 'idle');
      break;
    case 'dazed': {
      f.shown = 1;
      if (f.why === 'slump') {
        if (b.t >= F.dazed.slump) {
          f.why = 'light';
          for (const [i, h] of f.hands.entries()) { h.hp = F.hand.hp; h.state = 'up'; rest(f, h, i, 1); }
          cue('handUp', fogCentre(b));
          setMode(b, 'idle');
        }
      } else if (b.t >= F.dazed[f.why]) { cue('gone'); f.ang += Math.PI * (0.6 + ctx.rng() * 0.8); setMode(b, 'idle'); }
      break;
    }
    case 'slam': {
      const h = f.hands[f.target];
      h.t += dt;
      if (h.state === 'over') {
        const dx = ctx.feet.x - h.pos.x, dz = ctx.feet.z - h.pos.z, d = Math.hypot(dx, dz), s = Math.min(d, F.hand.follow * dt * (d > 5 ? 2.4 : 1));
        if (d > 0.01) { h.pos.x += (dx / d) * s; h.pos.z += (dz / d) * s; }
        h.pos.y += (f.floorY + F.hand.height - 2 - h.pos.y) * Math.min(1, dt * 5);
        if (h.t >= F.hand.over && d < 6) { h.state = 'hang'; h.t = 0; }
      } else if (h.state === 'hang') {
        if (h.t > F.hand.hang) h.pos.y = Math.max(f.floorY + 0.7, h.pos.y - ((F.hand.height - 2) / F.hand.fall) * dt);
        else h.pos.y += dt * 2;
        if (h.pos.y <= f.floorY + 0.71) {
          h.state = 'down';
          h.t = 0;
          f.waves.push({ centre: { x: h.pos.x, y: f.floorY, z: h.pos.z }, r: 1.2 });
          cue('slam', h.pos);
          if (dist(h.pos, ctx.feet) < F.hand.hit && ctx.feet.y < f.floorY + 2.6) hurt(F.hand.damage, h.pos, 'hand');
        }
      } else if (h.state === 'broken' || h.t >= F.hand.down) {
        if (h.state !== 'broken') { h.state = 'up'; h.hp = Math.min(F.hand.hp, h.hp + 2); cue('handUp', h.pos); }
        if (f.hands.every((k) => k.state === 'broken')) { cue('slump', fogCentre(b)); daze(b, 'slump'); }
        else setMode(b, 'idle');
      }
      break;
    }
    case 'sweep': {
      const a = f.arm!;
      if (!a.on) {
        if (b.t >= F.sweep.warn) { a.on = true; b.t = 0; cue('sweep'); }
        break;
      }
      const was = a.a;
      a.a = a.dirn * F.sweep.from * (-1 + (2 * b.t) / F.sweep.time);
      const pivot = { x: f.mid.x, z: f.mid.z - F.giant.back };
      const mine = Math.atan2(ctx.feet.x - pivot.x, ctx.feet.z - pivot.z), away = dist(ctx.feet, pivot), wide = F.sweep.thick / away;
      if (Math.min(was, a.a) - wide < mine && mine < Math.max(was, a.a) + wide && ctx.feet.y < f.floorY + F.sweep.high) hurt(F.sweep.damage, { x: ctx.feet.x - a.dirn, y: ctx.feet.y, z: ctx.feet.z }, 'sweep');
      for (const l of f.lanterns) {
        const la = Math.atan2(l.pos.x - pivot.x, l.pos.z - pivot.z);
        if (l.lit && (la - was) * (la - a.a) <= 0) { l.lit = false; l.snuff = 0; cue('snuffed', l.pos); }
      }
      if (b.t >= F.sweep.time) { f.arm = null; setMode(b, 'idle'); }
      break;
    }
    case 'gale': {
      const g = F.gale;
      // In: it drags you; out: it throws you, but not behind a stone
      f.sheltered = f.stones.some((s) => ctx.feet.z > s.z && ctx.feet.z - s.z < g.shelter && Math.abs(ctx.feet.x - s.x) < g.wide);
      if (b.t < g.in) {
        f.breath = -Math.min(1, b.t / 0.5);
        out.push = { x: 0, y: 0, z: -g.pull };
        break;
      }
      if (b.t - dt < g.in) {
        cue('gale', fogCentre(b));
        for (const l of f.lanterns) if (l.lit) { l.lit = false; l.snuff = 0; cue('snuffed', l.pos); }
      }
      f.breath = 1;
      if (!f.sheltered) {
        out.push = { x: 0, y: 0, z: g.push };
        if (dist(ctx.feet, f.mid) > F.round - 1.7 && ctx.feet.z > f.mid.z) hurt(g.damage, { x: ctx.feet.x, y: ctx.feet.y, z: ctx.feet.z + 1 }, 'thorns');
      }
      if (b.t >= g.in + g.out) { cue('galeEnd'); setMode(b, 'idle'); }
      break;
    }
    case 'ring': ring(b, f, dt, ctx, out); break;
    case 'last': {
      // Away from you, slower and slower; its shapes get in your way
      f.shown = 1;
      const dx = b.pos.x - ctx.feet.x, dz = b.pos.z - ctx.feet.z, d = Math.hypot(dx, dz) || 1, r = dist(b.pos, f.mid);
      // (Along the edge of the grove, not into it)
      let ux = dx / d, uz = dz / d;
      if (r > 11) {
        const ox = (b.pos.x - f.mid.x) / r, oz = (b.pos.z - f.mid.z) / r, k = Math.min(1, (r - 11) / 4), s = Math.sign(ux * -oz + uz * ox) || 1;
        ux = ux * (1 - k) + -oz * s * k - ox * k * 0.4;
        uz = uz * (1 - k) + ox * s * k - oz * k * 0.4;
        const l = Math.hypot(ux, uz) || 1;
        ux /= l; uz /= l;
      }
      const v = Math.max(1.5, F.last.speed - b.t * F.last.tire * 2) * (d < 12 ? 1 : 0.6);
      b.pos.x += ux * v * dt;
      b.pos.z += uz * v * dt;
      keepIn(f, b.pos);
      b.yaw = Math.atan2(-ux, -uz);
      f.shapeT -= dt;
      const k = f.shapes.find((q) => q.act === 'ring' && q.alive) ?? f.shapes.find((q) => !q.alive && q.t > 0.8);
      if (f.shapeT <= 0 && k && d > 4) {
        f.shapeT = F.last.shape;
        Object.assign(k, { pos: { x: b.pos.x, y: f.floorY, z: b.pos.z }, act: 'warn', t: 0, alive: true });
        cue('shape', k.pos);
      }
      shapes(b, f, dt, ctx, out, false);
      if (Math.hypot(ctx.feet.x - b.pos.x, ctx.feet.z - b.pos.z) < F.last.reach) {
        // You reach in
        f.shapes = [];
        cue('freed', fogCentre(b));
        out.freed = true;
        b.hp = 0;
        setMode(b, 'dying');
      }
      break;
    }
    case 'dying':
      f.shown = Math.max(0, Math.min(1, 1 - (b.t - 1.4) / 2.8)); // (the wind takes it, once it's stood there a moment: src/render/finale.ts)
      if (b.t >= F.dyingTime) setMode(b, 'dead');
      break;
  }
  const was = f.solid;
  f.solid = f.act === 3 || (f.act === 1 && inLight(f, b.pos));
  if (f.solid && !was && f.act === 1 && fighting(b)) cue('solid');
  if (f.act === 1 && f.solid && (b.mode === 'idle' || b.mode === 'volley')) f.shown = Math.max(f.shown, 0.8);
  return out;
}

/** Its hands, up out of the way, either side of it. */
function rest(f: FogState, h: FogHand, i: number, k: number): void {
  const to = { x: f.mid.x + (i ? 1 : -1) * 10, y: f.floorY + FOG.hand.height, z: f.mid.z - 17 };
  h.pos = { x: h.pos.x + (to.x - h.pos.x) * k, y: h.pos.y + (to.y - h.pos.y) * k, z: h.pos.z + (to.z - h.pos.z) * k };
}

/** Round you, out past the light. */
function stalk(b: Boss, f: FogState, dt: number, ctx: BossContext): void {
  const s = FOG.stalk;
  f.ang += f.dirn * s.turn * dt;
  const want = { x: ctx.feet.x + Math.sin(f.ang) * s.near, y: f.floorY, z: ctx.feet.z + Math.cos(f.ang) * s.near };
  // (Out of the grove that way: round the other way)
  if (dist(want, f.mid) > FOG.round - 1.5) f.ang += f.dirn * s.turn * 3 * dt;
  keepIn(f, want);
  // It doesn't like the lanterns
  for (const l of f.lanterns) {
    const d = dist(want, l.pos), r = FOG.lantern.light + 1;
    if (l.lit && d < r) { want.x = l.pos.x + ((want.x - l.pos.x) / (d || 1)) * r; want.z = l.pos.z + ((want.z - l.pos.z) / (d || 1)) * r; }
  }
  keepIn(f, want);
  const dx = want.x - b.pos.x, dz = want.z - b.pos.z, d = Math.hypot(dx, dz), step = Math.min(d, s.speed * dt);
  if (d > 0.01) { b.pos.x += (dx / d) * step; b.pos.z += (dz / d) * step; }
  b.pos.y = f.floorY;
  face(b, ctx.feet);
  f.shown += (0.16 - f.shown) * Math.min(1, dt * 5);
}

/** The whiteout: FOG and its shapes round you, coming in one at a time. Only one of them has Pip. */
function ring(b: Boss, f: FogState, dt: number, ctx: BossContext, out: FogOut): void {
  const w = FOG.white;
  f.shown = 1;
  f.biteT -= dt;
  if (f.biteT <= 0 && f.stage !== 2) {
    f.biteT = w.bite;
    out.cues.push({ what: 'bite', at: fogCentre(b) });
    return daze(b, 'pip');
  }
  f.shapeT -= dt;
  if (f.stage === 0) {
    // Going round
    f.ang += f.dirn * 0.8 * dt;
    const want = { x: ctx.feet.x + Math.sin(f.ang) * w.ring, y: f.floorY, z: ctx.feet.z + Math.cos(f.ang) * w.ring };
    keepIn(f, want);
    const dx = want.x - b.pos.x, dz = want.z - b.pos.z, d = Math.hypot(dx, dz), s = Math.min(d, 9 * dt);
    if (d > 0.01) { b.pos.x += (dx / d) * s; b.pos.z += (dz / d) * s; }
    face(b, ctx.feet);
    if (f.shapeT <= 0) {
      f.shapeT = w.every;
      const up = f.shapes.filter((k) => k.alive && k.act === 'ring');
      const pick = Math.floor(ctx.rng() * (up.length + 1));
      if (pick === up.length || !up.length) {
        if (ctx.rng() < 0.35) out.shots.push(...mistFan(b, ctx));
        else { f.stage = 1; b.t = 0; out.cues.push({ what: 'warn', at: { ...b.pos } }); }
      } else { up[pick].act = 'warn'; up[pick].t = 0; out.cues.push({ what: 'shape', at: { ...up[pick].pos } }); }
    }
  } else if (f.stage === 1) {
    face(b, ctx.feet);
    if (b.t < w.warn - 0.2) { const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z, l = Math.hypot(dx, dz) || 1; f.dir = { x: dx / l, z: dz / l }; f.left = l + 6; }
    if (b.t >= w.warn) { f.stage = 2; out.cues.push({ what: 'rush', at: { ...b.pos } }); }
  } else {
    const s = Math.min(f.left, w.speed * dt);
    b.pos.x += f.dir.x * s;
    b.pos.z += f.dir.z * s;
    f.left -= s;
    keepIn(f, b.pos);
    if (Math.hypot(ctx.feet.x - b.pos.x, ctx.feet.z - b.pos.z) < 1.2 && ctx.feet.y < f.floorY + 3) out.hurts.push({ amount: FOG.rush.damage, from: { ...b.pos }, by: 'rush' });
    if (f.left <= 0) { f.stage = 0; f.ang = Math.atan2(b.pos.x - ctx.feet.x, b.pos.z - ctx.feet.z); }
  }
  shapes(b, f, dt, ctx, out, true);
}
function shapes(b: Boss, f: FogState, dt: number, ctx: BossContext, out: FogOut, back: boolean): void {
  const w = FOG.white;
  f.shapes.forEach((k, i) => {
    k.t += dt;
    if (!k.alive) {
      // Another, from out of the white
      if (back && k.t > 4) { k.alive = true; k.act = 'ring'; k.t = 0; k.pos = { x: f.mid.x + Math.sin(i * 2.4 + b.t) * 15, y: f.floorY, z: f.mid.z + Math.cos(i * 2.4 + b.t) * 15 }; }
      return;
    }
    const dx = ctx.feet.x - k.pos.x, dz = ctx.feet.z - k.pos.z, d = Math.hypot(dx, dz) || 1;
    if (k.act === 'ring') {
      k.a += f.dirn * 0.8 * dt;
      const want = { x: ctx.feet.x + Math.sin(f.ang + k.a) * w.ring, y: f.floorY, z: ctx.feet.z + Math.cos(f.ang + k.a) * w.ring };
      keepIn(f, want);
      const x = want.x - k.pos.x, z = want.z - k.pos.z, l = Math.hypot(x, z), s = Math.min(l, 9 * dt);
      if (l > 0.01) { k.pos.x += (x / l) * s; k.pos.z += (z / l) * s; }
    } else if (k.act === 'warn') {
      if (k.t < w.warn - 0.2) k.dir = { x: dx / d, z: dz / d };
      if (k.t >= w.warn) { k.act = 'rush'; k.t = 0; }
    } else if (k.act === 'rush') {
      k.pos.x += k.dir.x * w.speed * dt;
      k.pos.z += k.dir.z * w.speed * dt;
      if (d < 1.15 && ctx.feet.y < f.floorY + 3) { out.hurts.push({ amount: w.damage, from: { ...k.pos }, by: 'shape' }); popShape(k); }
      else if (k.t > 1.1) k.act = 'ring';
      keepIn(f, k.pos);
    }
  });
}
