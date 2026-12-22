// Champions: one on each stage, between you and its boss, and no two alike (each is a file in src/game/champs). No ring
// of light, no waves: you walk onto its ground and it's there, the way on's barred till it's done, and if you'd sooner
// not, walk away and it settles back down.
//  - THE WRECKER (SPRING LOADED): a wrecking ball, under the skylight. It buries itself in the wall.
//  - SNIPS (CUTTING EDGE): a pair of scissors as tall as a house, walking on its points.
//  - THE INDEX (VANISHING POINT): a book. Read what's on the page: it's about to happen.
//  - THE RINGER (DRAW DISTANCE): a great bell, swinging, tolling. What's soft is inside it.
//  - Z-FIGHT (the edge of the world): two of them, that mustn't be in the same place. Get them in the same place.
//  - WINDUP (OUT OF PROPORTION): a tin robot, with a key in its back.
//  - TESSELLATE (POINT OF VIEW): the floor's birds, half of them black and half white. Stand on the ones that are asleep.
//  - BOBBIN (BEHIND EVERYTHING): a ball of live wire, that trips over its own.
//  - THE CURSOR (STRUCK): a mouse pointer. ARE YOU SURE? [YES] [NO]
//  - REJECTED (DEPTH OF FIELD): a rubber stamp the size of a van. It'll stamp anything. Even a viewport.
// What they share is here: parts (a soft one, open or shut; armour), zones (a shape on the floor that fills in, then
// goes off), waves (jump them), shots, panels; their life, and how they go. Pure logic: the sim runs it (Sim.stepChamp),
// src/render/champion.ts draws it.
import type { Box, Vec3 } from './collision';
import type { EnemyShot } from './enemies';
import type { Viewport } from './viewport';
import { type Panel, stepPanel } from './panels';
import { type Bobbin, bobbin } from './champs/bobbin';
import { type Cursor, cursor } from './champs/cursor';
import { type Index, index } from './champs/index';
import { type Ringer, ringer } from './champs/ringer';
import { type Snips, snips } from './champs/snips';
import { type Stamp, stamp } from './champs/stamp';
import { type Tess, tess } from './champs/tessellate';
import { type Windup, windup } from './champs/windup';
import { type Wrecker, wrecker } from './champs/wrecker';
import { type Zfight, zfight } from './champs/zfight';

export type ChampKind = 'wrecker' | 'snips' | 'index' | 'ringer' | 'zfight' | 'windup' | 'tessellate' | 'bobbin' | 'cursor' | 'stamp';

export interface ChampSpec {
  kind: ChampKind;
  name: string;
  /** What you're told when it starts. */
  hint: string;
  /** The middle of its ground, on the floor; the ground (in x and z), and how far up it goes. */
  at: Vec3;
  ground: { x0: number; x1: number; z0: number; z1: number };
  /** Walk in here and it starts (the ground, less a couple of metres, if not given). */
  start?: { x0: number; x1: number; z0: number; z1: number };
  /** The way on, barred till it's done; the way in, barred while it's on. */
  way: Box[];
  shut?: Box[];
  /** The stage's triggers that wait till it's done. */
  holds?: string[];
  /** Its tiles (TESSELLATE): the groups that are black, and the ones that are white. */
  tiles?: { group: string; at: Vec3; white: boolean }[];
}

/** Something of it you can hit: `open`, it hurts; shut, it glances off. */
export interface Part {
  id: string;
  pos: Vec3;
  radius: number;
  open: boolean;
  alive: boolean;
}
/** A shape on the floor (or up to `high` over it), filling in for `warn`, then live for `live`. */
export interface Zone {
  shape: 'rect' | 'disc';
  at: Vec3;
  /** Which way a rect lies (radians; its length along the way you'd look), half its width, half its length (a disc: its radius). */
  yaw: number;
  hw: number;
  hl: number;
  warn: number;
  live: number;
  t: number;
  damage: number;
  high: number;
  hit: boolean;
  /** Just shows where (it hurts by some other means). */
  mark?: boolean;
  colour: string;
}
/** A ring rolling out along the floor: jump it. */
export interface Wave {
  at: Vec3;
  r: number;
  speed: number;
  reach: number;
  damage: number;
  hit: boolean;
  colour: string;
}

export interface Champ {
  spec: ChampSpec;
  state: 'waiting' | 'on' | 'dying' | 'done';
  hp: number;
  max: number;
  /** Seconds it's been on; what it's doing, and how long; how many times it's done things. */
  time: number;
  mode: string;
  t: number;
  n: number;
  pos: Vec3;
  yaw: number;
  flash: number;
  parts: Part[];
  zones: Zone[];
  waves: Wave[];
  panels: Panel[];
  /** Solid bits of it (or things it puts up), now. */
  solids: Box[];
  /** Groups of the floor that aren't there just now. */
  gone: Set<string>;
  away: number;
  /** Its own. */
  wrecker?: Wrecker;
  snips?: Snips;
  index?: Index;
  ringer?: Ringer;
  zfight?: Zfight;
  windup?: Windup;
  tess?: Tess;
  bobbin?: Bobbin;
  cursor?: Cursor;
  stamp?: Stamp;
}

export interface ChampCtx {
  feet: Vec3;
  chest: Vec3;
  grounded: boolean;
  tall: number;
  /** Can't be hurt just now; going through things (the Clip Dash). */
  safe: boolean;
  ghost: boolean;
  /** Your viewports (the Depth Works). */
  ports?: readonly [Viewport | null, Viewport | null];
  rng: () => number;
}
export interface ChampOut {
  hurts: { damage: number; from: Vec3 }[];
  shots: EnemyShot[];
  cues: { what: string; at: Vec3 }[];
  /** Its solids, or the floor, changed. */
  changed: boolean;
  /** It walks through things here (the town's). */
  crush: { at: Vec3; r: number } | null;
}

/** What each kind is: its life, how it starts, what it does each step. */
export interface ChampDef {
  hp: number;
  start: (c: Champ) => void;
  step: (c: Champ, dt: number, ctx: ChampCtx, out: ChampOut) => void;
}
const DEFS: Record<ChampKind, () => ChampDef> = {
  wrecker: () => wrecker, snips: () => snips, index: () => index, ringer: () => ringer, zfight: () => zfight, windup: () => windup, tessellate: () => tess, bobbin: () => bobbin, cursor: () => cursor, stamp: () => stamp,
};
export const champDef = (k: ChampKind): ChampDef => DEFS[k]();

export const CHAMP = {
  /** How long it takes to go. Bolts for it. */
  dying: 2.6,
  bolts: 25,
  /** Off its ground by this much, this long, and it settles down again. */
  leave: 9,
  leaveFor: 2.5,
  contact: 4,
};

export function createChamp(spec: ChampSpec): Champ {
  const d = champDef(spec.kind);
  const c: Champ = { spec, state: 'waiting', hp: d.hp, max: d.hp, time: 0, mode: 'wait', t: 0, n: 0, pos: { ...spec.at }, yaw: 0, flash: 0, parts: [], zones: [], waves: [], panels: [], solids: [], gone: new Set(), away: 0 };
  d.start(c);
  return c;
}
/** All as it was (you went down, or went away). */
export function resetChamp(c: Champ): void {
  Object.assign(c, createChamp(c.spec));
}

const within = (g: { x0: number; x1: number; z0: number; z1: number }, p: Vec3, pad = 0) => p.x > g.x0 - pad && p.x < g.x1 + pad && p.z > g.z0 - pad && p.z < g.z1 + pad;
export function onItsGround(c: Champ, feet: Vec3): boolean {
  return Math.abs(feet.y - c.spec.at.y) < 1.6 && (c.spec.start ? within(c.spec.start, feet) : within(c.spec.ground, feet, -2));
}
/** What's solid of it: what's barred, and its own. */
export function champSolids(c: Champ): Box[] {
  if (c.state === 'done' || c.state === 'dying') return [];
  return [...c.spec.way, ...(c.state === 'on' ? [...(c.spec.shut ?? []), ...c.solids] : [])];
}

/** Which third of it is left: 0 (all of it), 1, 2 (the last). */
export const stageOf = (c: Champ): 0 | 1 | 2 => (c.hp > c.max * 0.67 ? 0 : c.hp > c.max * 0.34 ? 1 : 2);
export function become(c: Champ, mode: string): void {
  c.mode = mode;
  c.t = 0;
}
export const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
/** Kept on its ground, `pad` in from the edges. */
export function keep(c: Champ, p: Vec3, pad = 1): Vec3 {
  const g = c.spec.ground;
  return { x: Math.max(g.x0 + pad, Math.min(g.x1 - pad, p.x)), y: p.y, z: Math.max(g.z0 + pad, Math.min(g.z1 - pad, p.z)) };
}
/** From `from`, that way, to the edge of its ground (less `pad`). */
export function edgeAlong(c: Champ, from: Vec3, dx: number, dz: number, pad = 1): Vec3 {
  const g = c.spec.ground;
  let k = 99;
  if (dx > 1e-4) k = Math.min(k, (g.x1 - pad - from.x) / dx);
  if (dx < -1e-4) k = Math.min(k, (g.x0 + pad - from.x) / dx);
  if (dz > 1e-4) k = Math.min(k, (g.z1 - pad - from.z) / dz);
  if (dz < -1e-4) k = Math.min(k, (g.z0 + pad - from.z) / dz);
  k = Math.max(0, k);
  return { x: from.x + dx * k, y: from.y, z: from.z + dz * k };
}
export function disc(c: Champ, at: Vec3, r: number, warn: number, o: Partial<Zone> = {}): Zone {
  const z: Zone = { shape: 'disc', at: { x: at.x, y: c.spec.at.y, z: at.z }, yaw: 0, hw: r, hl: r, warn, live: 0.18, t: 0, damage: 5, high: 3, hit: false, colour: '#ffb020', ...o };
  c.zones.push(z);
  return z;
}
/** A strip from one point to another. */
export function strip(c: Champ, a: Vec3, b: Vec3, hw: number, warn: number, o: Partial<Zone> = {}): Zone {
  const z: Zone = { shape: 'rect', at: { x: (a.x + b.x) / 2, y: c.spec.at.y, z: (a.z + b.z) / 2 }, yaw: Math.atan2(b.x - a.x, b.z - a.z), hw, hl: flat(a, b) / 2, warn, live: 0.2, t: 0, damage: 5, high: 3, hit: false, colour: '#ffb020', ...o };
  c.zones.push(z);
  return z;
}
export function wave(c: Champ, at: Vec3, o: Partial<Wave> = {}): Wave {
  const w: Wave = { at: { x: at.x, y: c.spec.at.y, z: at.z }, r: 0.6, speed: 9, reach: 16, damage: 4, hit: false, colour: '#ff8a3a', ...o };
  c.waves.push(w);
  return w;
}
export function inZone(z: Zone, p: Vec3, pad = 0.3): boolean {
  if (p.y > z.at.y + z.high || p.y < z.at.y - 1.5) return false;
  const dx = p.x - z.at.x, dz = p.z - z.at.z;
  if (z.shape === 'disc') return Math.hypot(dx, dz) < z.hw + pad;
  const s = Math.sin(z.yaw), k = Math.cos(z.yaw);
  return Math.abs(dx * k - dz * s) < z.hw + pad && Math.abs(dx * s + dz * k) < z.hl + pad;
}
export function shotAt(from: Vec3, to: Vec3, speed: number, damage = 4, look: EnemyShot['look'] = 'pellet', turn = 0): EnemyShot {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, l = Math.hypot(dx, dy, dz) || 1;
  const s = Math.sin(turn), k = Math.cos(turn), x = (dx * k - dz * s) / l, z = (dx * s + dz * k) / l;
  return { pos: { ...from }, vel: { x: x * speed, y: (dy / l) * speed, z: z * speed }, life: 4, look, damage };
}
export const easeIn = (k: number) => { const q = Math.max(0, Math.min(1, k)); return q * q * (3 - 2 * q); };

export function stepChamp(c: Champ, dt: number, ctx: ChampCtx): ChampOut {
  const out: ChampOut = { hurts: [], shots: [], cues: [], changed: false, crush: null };
  c.flash = Math.max(0, c.flash - dt);
  c.t += dt;
  if (c.state === 'dying') {
    c.time += dt;
    if (c.gone.size) { c.gone.clear(); out.changed = true; }
    return out;
  }
  if (c.state !== 'on') return out;
  c.time += dt;
  champDef(c.spec.kind).step(c, dt, ctx, out);
  // What's on the floor
  const hurt = (damage: number, from: Vec3) => { if (!ctx.ghost && !ctx.safe) out.hurts.push({ damage, from }); };
  c.zones = c.zones.filter((z) => {
    z.t += dt;
    if (!z.mark && !z.hit && z.t >= z.warn && inZone(z, ctx.feet)) {
      z.hit = true;
      hurt(z.damage, z.at);
    }
    return z.t < z.warn + z.live;
  });
  c.waves = c.waves.filter((w) => {
    w.r += w.speed * dt;
    if (!w.hit && Math.abs(flat(ctx.feet, w.at) - w.r) < 0.35 && ctx.feet.y < w.at.y + 0.7 && ctx.feet.y > w.at.y - 1) {
      w.hit = true;
      hurt(w.damage, w.at);
    }
    return w.r < w.reach;
  });
  c.panels = c.panels.filter((p) => {
    const r = stepPanel(p, dt, { feet: ctx.feet, tall: ctx.tall, ghost: ctx.ghost, safe: ctx.safe });
    if (r === 'hit') hurt(5, ctx.feet);
    return r !== 'gone';
  });
  return out;
}

/** A hit on one of its parts: hurt it (it's gone, or it's not), or it glanced off. */
export function hitPart(c: Champ, p: Part, damage: number): 'hit' | 'down' | 'glanced' {
  if (c.state !== 'on' || !p.open) return 'glanced';
  c.hp = Math.max(0, c.hp - damage);
  c.flash = 0.14;
  if (c.hp > 0) return 'hit';
  c.state = 'dying';
  c.t = 0;
  c.zones = [];
  c.waves = [];
  c.panels = [];
  c.solids = [];
  for (const q of c.parts) q.alive = false;
  return 'down';
}
