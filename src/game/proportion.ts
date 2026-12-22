// OUT OF PROPORTION's own rules (the walker mission, src/levels/walker.ts): everything in SCALE's town can be made
// bigger, by anybody who gets hold of the right handle. Four things, all pure (the sim steps them, src/game/sim.ts;
// src/render/proportion.ts draws them):
//  - Stretches: a block with a scale handle on it, red along x, green up y, blue along z. A bridge or a lift is
//    yours to shoot, and out it goes. A gate SCALE pulls up in your way: shoot its handle and it's squashed flat. A
//    ram shoots out across the street and flattens whatever's there, as often as you like. A press goes in and out
//    by itself: time it, or shoot its handle and jam it.
//  - The express: a toy train SCALE's made full size. It comes across the town every few seconds, and it doesn't
//    stop for anybody. Enough shot into its engine and it comes off the rails.
//  - Hammers: SCALE's own three handles, when you're small and it isn't. A shadow, then down one comes.
//  - Changing size: how the walker's shrunk (and grown back), and where it lands. The town round you never changes:
//    you do. (It's done with two copies of the street: shrink you to a fifth in the one, and it's exactly the same
//    sight as you at your own size in a copy five times as big.)
import type { Box, Vec3 } from './collision';

export type Axis = 'x' | 'y' | 'z';

/** How much smaller (or bigger) you're made. */
export const RATIO = 5;

// ---------------------------------------------------------------- stretches

export type StretchKind = 'bridge' | 'lift' | 'gate' | 'ram' | 'press';

export interface StretchSpec {
  id: string;
  kind: StretchKind;
  axis: Axis;
  /** The block as it is, and stretched. */
  from: Box;
  to: Box;
  /** A gate: walk in here and SCALE pulls it up. */
  area?: Box;
  /** A press: where in its round it starts (0..1). */
  phase?: number;
  /** Its handle, off the middle of the face that moves (else just outside it). */
  handle?: Vec3;
}

export const STRETCH = {
  /** How much each kind's handle takes. */
  hp: { bridge: 3, lift: 2, gate: 9, ram: 2, press: 8 } as Record<StretchKind, number>,
  radius: 0.95,
  /** How long each takes to go out (s), and a gate to be squashed. */
  out: { bridge: 0.7, lift: 0.9, gate: 0.8, ram: 0.15, press: 0.14 } as Record<StretchKind, number>,
  squash: 0.16,
  /** A ram: how long it stays out, comes back, and is no good after. */
  ram: { hold: 0.7, back: 0.7, wait: 1.6 },
  /** A press's round: at rest, shaking (it's coming), out, held, back. */
  press: { rest: 1.5, warn: 0.6, hold: 0.45, back: 0.7 },
  /** What a stroke does to a machine in its way, and a press to you. */
  damage: 26,
  hurt: 9,
  /** Presses only bother when you're this near. */
  near: 42,
};

export interface Stretch {
  spec: StretchSpec;
  /** 0 as it is .. 1 stretched. */
  k: number;
  state: 'rest' | 'warn' | 'out' | 'held' | 'back' | 'done';
  t: number;
  hp: number;
  /** Where it is now (one box, moved in place: the sim has it among its solids). */
  box: Box;
  /** The machines this stroke's already caught. */
  caught: Set<object>;
}

const copy = (b: Box): Box => ({ min: { ...b.min }, max: { ...b.max } });

export function createStretch(spec: StretchSpec): Stretch {
  const s: Stretch = { spec, k: 0, state: 'rest', t: 0, hp: STRETCH.hp[spec.kind], box: copy(spec.from), caught: new Set() };
  if (spec.kind === 'press') s.t = (spec.phase ?? 0) * STRETCH.press.rest;
  return s;
}

const setBox = (s: Stretch) => {
  const { from, to } = s.spec;
  for (const e of ['x', 'y', 'z'] as const) {
    s.box.min[e] = from.min[e] + (to.min[e] - from.min[e]) * s.k;
    s.box.max[e] = from.max[e] + (to.max[e] - from.max[e]) * s.k;
  }
};

/** Which way it stretches along its axis: 1 or -1. */
export const stretchWay = (s: StretchSpec): 1 | -1 => (Math.abs(s.to.max[s.axis] - s.from.max[s.axis]) >= Math.abs(s.to.min[s.axis] - s.from.min[s.axis]) ? 1 : -1);

/** Its handle: out from the middle of the face that moves. */
export function stretchHandle(s: Stretch): Vec3 {
  const b = s.box, a = s.spec.axis, way = stretchWay(s.spec);
  const p = { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 };
  p[a] = way > 0 ? b.max[a] : b.min[a];
  const h = s.spec.handle;
  if (h) return { x: p.x + h.x, y: p.y + h.y, z: p.z + h.z };
  p[a] += way * 1.1;
  return p;
}

/** Whether its handle's there to shoot now. */
export function stretchLive(s: Stretch): boolean {
  switch (s.spec.kind) {
    case 'bridge': case 'lift': return s.state === 'rest';
    case 'gate': return s.state === 'held';
    case 'ram': return s.state === 'rest' && s.t <= 0;
    case 'press': return s.state !== 'done';
  }
}

/** A hit on its handle: what it's just started ('out', 'squash', 'jam'), or null (not yet). */
export function hitStretch(s: Stretch, damage: number): 'out' | 'squash' | 'jam' | null {
  if (!stretchLive(s)) return null;
  s.hp -= damage;
  if (s.hp > 0) return null;
  s.t = 0;
  s.caught.clear();
  switch (s.spec.kind) {
    case 'gate': s.state = 'back'; return 'squash';
    case 'press': s.state = 'back'; s.hp = 0; return 'jam';
    default: s.state = 'out'; return 'out';
  }
}

/**
 * One step: true if it moved. `inArea`: you're where SCALE pulls this gate up; `near`: you're near enough for a
 * press to bother. `cue`: what's just happened, for a sound.
 */
export function stepStretch(s: Stretch, dt: number, inArea: boolean, near: boolean): { moved: boolean; cue: 'warn' | 'out' | 'shut' | 'pulled' | null } {
  const kind = s.spec.kind, was = s.k;
  let cue: 'warn' | 'out' | 'shut' | 'pulled' | null = null;
  if (s.state === 'done') return { moved: false, cue };
  s.t += s.state === 'rest' && kind === 'ram' ? -dt : dt;
  switch (s.state) {
    case 'rest':
      if (kind === 'gate' && inArea) { s.state = 'out'; s.t = 0; s.caught.clear(); cue = 'pulled'; }
      if (kind === 'press' && near && s.t >= STRETCH.press.rest) { s.state = 'warn'; s.t = 0; cue = 'warn'; }
      if (kind === 'ram') s.t = Math.max(0, s.t);
      break;
    case 'warn':
      if (s.t >= STRETCH.press.warn) { s.state = 'out'; s.t = 0; s.caught.clear(); cue = 'out'; }
      break;
    case 'out': {
      const f = Math.min(1, s.t / STRETCH.out[kind]);
      s.k = kind === 'ram' || kind === 'press' ? f : 1 - (1 - f) * (1 - f);
      if (f >= 1) { s.state = 'held'; s.t = 0; cue = 'shut'; }
      break;
    }
    case 'held':
      if (kind === 'ram' && s.t >= STRETCH.ram.hold) { s.state = 'back'; s.t = 0; }
      if (kind === 'press' && s.t >= STRETCH.press.hold) { s.state = 'back'; s.t = 0; }
      break;
    case 'back': {
      const time = kind === 'gate' ? STRETCH.squash : kind === 'ram' ? STRETCH.ram.back : STRETCH.press.back;
      s.k = Math.max(0, s.k - dt / time);
      if (s.k <= 0) {
        if (kind === 'gate' || (kind === 'press' && s.hp <= 0)) s.state = 'done';
        else { s.state = 'rest'; s.t = kind === 'ram' ? STRETCH.ram.wait : 0; if (kind === 'ram') s.hp = STRETCH.hp.ram; }
        if (kind === 'gate') cue = 'shut';
      }
      break;
    }
  }
  if (s.k !== was) setBox(s);
  return { moved: s.k !== was, cue };
}

// ---------------------------------------------------------------- the express

export interface ExpressSpec {
  /** Its line: across the town along x, at this z, from side to side; the height of the rails. */
  z: number;
  x0: number;
  x1: number;
  y: number;
}

export const EXPRESS = {
  half: 1.7,
  height: 4.6,
  /** An engine and its carriages: how many, how long each. */
  cars: 5,
  length: 9,
  speed: 36,
  /** Seconds between trains, and how long the horn warns you. */
  gap: 5,
  warn: 1.7,
  hp: 46,
  damage: 12,
  machines: 40,
  /** Off the rails: how far the bang goes. */
  blast: 11,
  blastDamage: 30,
};

export interface Express {
  spec: ExpressSpec;
  on: boolean;
  state: 'wait' | 'warn' | 'run' | 'wreck';
  t: number;
  /** Which way it's going, and where its nose is. */
  dir: 1 | -1;
  x: number;
  hp: number;
  hit: boolean;
  caught: Set<object>;
}

export const createExpress = (spec: ExpressSpec): Express => ({ spec, on: false, state: 'wait', t: 0, dir: 1, x: spec.x0, hp: EXPRESS.hp, hit: false, caught: new Set() });

/** All of it, nose to tail (only what's in the town), or null when it isn't here. */
export function expressBox(e: Express): Box | null {
  if (e.state !== 'run') return null;
  const tail = e.x - e.dir * EXPRESS.cars * EXPRESS.length;
  const a = Math.max(e.spec.x0, Math.min(e.x, tail)), b = Math.min(e.spec.x1, Math.max(e.x, tail));
  if (b <= a) return null;
  return { min: { x: a, y: e.spec.y, z: e.spec.z - EXPRESS.half }, max: { x: b, y: e.spec.y + EXPRESS.height, z: e.spec.z + EXPRESS.half } };
}

/** The middle of its engine. */
export const expressEngine = (e: Express): Vec3 => ({ x: e.x - e.dir * EXPRESS.length * 0.5, y: e.spec.y + EXPRESS.height * 0.5, z: e.spec.z });

/** Its engine's there to shoot. */
export function expressLive(e: Express): boolean {
  const c = expressEngine(e);
  return e.state === 'run' && c.x > e.spec.x0 && c.x < e.spec.x1;
}

export function stepExpress(e: Express, dt: number): 'warn' | 'go' | null {
  if (!e.on || e.state === 'wreck') return null;
  e.t += dt;
  if (e.state === 'wait' && e.t >= EXPRESS.gap) {
    e.state = 'warn';
    e.t = 0;
    return 'warn';
  }
  if (e.state === 'warn' && e.t >= EXPRESS.warn) {
    e.state = 'run';
    e.t = 0;
    e.x = e.dir > 0 ? e.spec.x0 : e.spec.x1;
    e.hit = false;
    e.caught.clear();
    return 'go';
  }
  if (e.state === 'run') {
    e.x += e.dir * EXPRESS.speed * dt;
    const tail = e.x - e.dir * EXPRESS.cars * EXPRESS.length;
    if (e.dir > 0 ? tail > e.spec.x1 : tail < e.spec.x0) {
      e.state = 'wait';
      e.t = 0;
      e.dir = e.dir > 0 ? -1 : 1;
    }
  }
  return null;
}

/** A hit on its engine: true if that put it off the rails. */
export function hitExpress(e: Express, damage: number): boolean {
  if (!expressLive(e)) return false;
  e.hp -= damage;
  if (e.hp > 0) return false;
  e.state = 'wreck';
  e.t = 0;
  return true;
}

// ---------------------------------------------------------------- hammers

export const HAMMER = {
  /** The shadow follows you, then stops; then down it comes; how long it's stuck there; and back up. (From when it stops
   *  to when it lands is time enough to walk out from under it, never mind boost: tests/proportion.test.ts.) */
  aim: 1.4,
  lock: 0.62,
  fall: 0.2,
  down: 1.1,
  lift: 0.6,
  /** Up out of the way, this high. Its half-width; what it catches (a little more). */
  high: 46,
  half: 3.4,
  reach: 4.4,
  damage: 19,
  /** It aims this far ahead of you (s). */
  lead: 0.22,
};

export interface Hammer {
  axis: Axis;
  phase: 'up' | 'aim' | 'fall' | 'down' | 'lift';
  t: number;
  /** Where it's coming down (on the ground). */
  at: Vec3;
}

export const createHammer = (axis: Axis): Hammer => ({ axis, phase: 'up', t: 0, at: { x: 0, y: 0, z: 0 } });

/** How high its underside is over the ground now. */
export function hammerHeight(h: Hammer): number {
  switch (h.phase) {
    case 'up': return HAMMER.high;
    case 'aim': return HAMMER.high * (1 - 0.35 * Math.min(1, h.t / HAMMER.aim));
    case 'fall': return HAMMER.high * 0.65 * Math.max(0, 1 - (h.t / HAMMER.fall) ** 2);
    case 'down': return 0;
    case 'lift': return HAMMER.high * Math.min(1, (h.t / HAMMER.lift) ** 2);
  }
}

export function aimHammer(h: Hammer): void {
  h.phase = 'aim';
  h.t = 0;
}

/** One step. `you`: where it's after (ground). `stuck`: how long it stays down. 'land' the step it hits. */
export function stepHammer(h: Hammer, dt: number, you: Vec3, stuck = HAMMER.down): 'land' | null {
  if (h.phase === 'up') return null;
  h.t += dt;
  if (h.phase === 'aim') {
    if (h.t < HAMMER.aim - HAMMER.lock) h.at = { ...you };
    if (h.t >= HAMMER.aim) { h.phase = 'fall'; h.t = 0; }
  } else if (h.phase === 'fall') {
    if (h.t >= HAMMER.fall) { h.phase = 'down'; h.t = 0; return 'land'; }
  } else if (h.phase === 'down') {
    if (h.t >= stuck) { h.phase = 'lift'; h.t = 0; }
  } else if (h.t >= HAMMER.lift) { h.phase = 'up'; h.t = 0; }
  return null;
}

export const hammerCatches = (h: Hammer, feet: Vec3): boolean => Math.hypot(feet.x - h.at.x, feet.z - h.at.z) < HAMMER.reach && feet.y < h.at.y + 7;

// ---------------------------------------------------------------- changing size

/** The street you're shrunk into: where in the town it happens, and the copy of it (RATIO times as big). */
export interface ShrinkSpec {
  /** Walk in here and SCALE has you. */
  area: Box;
  /** The same spot, in the town and in the copy: how the two line up. */
  town: Vec3;
  copy: Vec3;
  /** The green handle at the far end: shoot it (or walk into it) and you grow back. */
  handle: Vec3;
  /** Where the hammers can reach, in the copy. */
  hammers: Box;
}

export const SHRINK = { hp: 8, radius: 2.4, touch: 4.5, time: 1.5, every: 1.75, first: 5 };

/** One of the fight's two other places: where you land, its floor's middle and half-width, and where SCALE stands. */
export interface FightSite { at: Vec3; centre: Vec3; half: number; scale: Vec3 }

export interface ProportionSpec {
  stretches: StretchSpec[];
  express?: ExpressSpec & { area: Box; hides: string[] };
  shrink?: ShrinkSpec;
  /** SCALE's fight: where it's you that's small; and where you're both giants. */
  small?: FightSite;
  giant?: FightSite;
}

/** The walker changing size: from and to (1 its own), as it looks here; then it's put down there, at its own. */
export interface Resizing {
  what: 'shrunk' | 'back' | 'small' | 'giant';
  t: number;
  time: number;
  to: number;
  land: Vec3;
  yaw: number;
}

/** How big it looks, `r.t` into it. */
export function resizeAt(r: Resizing): number {
  const k = Math.min(1, r.t / r.time), e = k * k * (3 - 2 * k);
  return Math.exp(Math.log(r.to) * e); // (evenly, to the eye: a fifth's as far as five times)
}
