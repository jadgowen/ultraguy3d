// MESH, the lieutenants' last stand (Mission 8, docs/story.md). Not parts bolted together: one body of points
// and edges, a mesh, that CULL wove round six shards it salvaged, one from each lieutenant it lost. The shards
// hold its shape, and it can take the shape of whichever it likes: VERTEX's ball, EDGE's blade, FACE's shell,
// RAY's tripod, NORMAL's arrow, CLIP's slices. As each, it fights like them, and it's shut to you except where
// that lieutenant always was open:
//  - VERTEX: hops to you and comes down with a shockwave (jump it); stuck a moment after.
//  - EDGE: draws a line along the floor and lunges down it; overshoots and staggers.
//  - FACE: shut in a hex shell with one gap in it, turning; it swings the gap to you to fire through it, and
//    you can shoot back in through it.
//  - RAY: locks a beam on you, then fires (get behind a column); its iris vents after.
//  - NORMAL: spikes under you, one after another; then up, and down head first where you are. Stuck in the floor.
//  - CLIP: flickers out (shots go through it), comes back elsewhere, fires glitch shots through anything; lags.
// Break the shape it's in and it tears open with that shard hanging out on its stitches, for a few seconds:
// Ray Line it (or a full charge) to rip it out. That lieutenant's gone from it for good (and the shard goes
// back on Rivet's trophy wall). Too slow, and it stitches itself back up. The fewer it has, the faster it
// changes. With none left it's bare: a raw wireframe with no shape of its own, open all the time, that throws
// its loose points at you and sends the workshop's floor up in rows across the room at you (jump them).
// At full threat (round 83): VERTEX hops two or three times running, EDGE lunges again back through you, FACE
// and CLIP fire more, NORMAL marks more. Every time it changes shape, the one it's leaving takes a parting shot
// (a shockwave, a cut of spikes, a ring of orbs, a sun bolt, a spike under you, glitch shots). Stand still too
// long and a spike comes up under you; let it stitch itself back up and it throws a shockwave off.
// The first time in, a cinematic: it's woven out of the trophies on the wall in front of you.
// Pure logic; boss.ts calls in here (types only from there).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import type { Spike } from './normal';
import type { Wave } from './vertex';

export type MeshForm = 'vertex' | 'edge' | 'face' | 'ray' | 'normal' | 'clip';
/** The shards, in the order they hang on the trophy wall (and the order the cinematic flicks through). */
export const FORMS: readonly MeshForm[] = ['vertex', 'edge', 'face', 'ray', 'normal', 'clip'];
/** What it's being: one of them, or nothing (all its shards ripped out). */
export type MeshShape = MeshForm | 'bare';

export const MESH = {
  /** Each shape takes this much breaking; bare, it has this much left. */
  shape: 5,
  bare: 10,
  hp: 5 * 6 + 10,
  centreY: 1.6,
  radius: 1.3,
  height: 3.2,
  introTime: 2.6,
  /** How long it keeps a shape (with all six .. with one left), and the shimmer as it changes. */
  formTime: [8, 4.5],
  shift: 0.6,
  idleTime: [0.7, 0.4],
  walk: 2.5,
  /** Stuck open after an attack (all six .. one left). */
  open: [1.7, 1.15],
  /** Torn: how long its shard hangs out to be ripped; stitched back up, its shape gets this much back. */
  torn: 3.4,
  restitch: 3,
  /** A full charge is enough to rip a shard out (as the Ray Line does). */
  ripPower: 4,
  /** VERTEX: a hop to where you are, and the shockwave when it lands. */
  hopWind: [0.55, 0.4],
  /** Hops in a row (the later ones wind up only this long). */
  hops: [2, 3],
  rehop: 0.25,
  hopTime: 0.9,
  hopHeight: 4.5,
  waveSpeed: [10, 12.5],
  waveReach: 16,
  waveDamage: 4,
  /** EDGE: the line drawn along the floor, then the lunge down it. */
  lineWarn: [0.85, 0.6],
  lungeSpeed: 22,
  lungeLength: 14,
  lungeDamage: 5,
  /** Lunges in a row: after the first, a new line back through you (wound up only this long). */
  lunges: [2, 3],
  relunge: 0.45,
  /** FACE: the gap in its shell (half its width, radians), how fast it turns, the shots out through it. */
  gapHalf: 0.55,
  gapTurn: 1.1,
  aimTurn: 3.2,
  faceShots: [5, 7],
  faceEvery: 0.2,
  faceSpeed: 13,
  faceDamage: 3,
  /** RAY: the beam finds you, follows you (a little behind), then it fires. */
  aimTime: [1.2, 0.85],
  aimFollow: 4,
  snipeDamage: 6,
  /** NORMAL: spike marks under you, then the dive. */
  spikeMarks: [4, 6],
  spikeEvery: [0.45, 0.34],
  spikeWarn: [0.95, 0.8],
  spikeUp: 0.5,
  spikeRadius: 1.5,
  spikeHeight: 1.4,
  spikeDamage: 5,
  diveRise: 0.7,
  diveHang: 0.45,
  diveFall: 0.25,
  diveHeight: 7,
  diveRadius: 2.2,
  diveDamage: 5,
  /** CLIP: flickered out this long, then a burst of glitch shots. */
  phaseTime: 1.0,
  burstCount: [6, 9],
  burstEvery: [0.16, 0.12],
  burstSpeed: 12,
  burstDamage: 3,
  /** Bare: points thrown in a fan; the floor in rows (a row is a 2 m strip), rising one after another. */
  fling: 7,
  flingSpread: 0.16,
  flingSpeed: 13,
  flingDamage: 3,
  row: 2,
  rowEvery: 0.3,
  rowWarn: 0.55,
  rowUp: 0.55,
  rowHeight: 1.2,
  /** How long a row's rise is what hurts (the pop). */
  rowPop: 0.2,
  rowDamage: 4,
  bareWalk: 5,
  contactDamage: 4,
  /** Parting shots, as it leaves a shape: FACE's ring of orbs, RAY's sun bolt, CLIP's glitch shots, EDGE's cut
   *  (spikes in a line toward you, this far apart). */
  ringShots: 10,
  boltSpeed: 20,
  boltDamage: 4,
  partingGlitch: 3,
  cutSpikes: 3,
  cutEvery: 2.2,
  /** Standing still: within this of where you stood for this long (all six .. one left) and a spike comes up
   *  under you. */
  campRadius: 2.5,
  campTime: [2.4, 1.6],
  dyingTime: 3.2,
  /** The cinematic: the trophies torn off the wall one after another, flying in; the weave; the shapes it
   *  flicks through; then it settles and talks. The last 1.5 s hand back to you. */
  cine: { end: 13, tearFrom: 1.6, tearEvery: 0.55, fly: 0.9, weaveFrom: 5.4, weaveTo: 8, flickFrom: 8.1, flick: 0.36, settle: 10.3 },
};

/** A row of the floor sent up at you (bare). */
export interface MeshRow {
  box: Box;
  /** Seconds till it rises; then seconds it's up. */
  warn: number;
  up: number;
  hit: boolean;
}

export interface MeshState {
  /** The shards it still has, and the shape it's in. */
  shards: MeshForm[];
  form: MeshShape;
  /** What's left of each shape (one tears open at 0). Its health is these, plus MESH.bare. */
  wear: Record<MeshForm, number>;
  /** Seconds left in this shape. */
  formT: number;
  min: { x: number; z: number };
  max: { x: number; z: number };
  floorY: number;
  hop: { from: Vec3; to: Vec3; t: number } | null;
  waves: Wave[];
  spikes: Spike[];
  /** RAY's beam on you (null: not aiming). */
  aim: Vec3 | null;
  /** EDGE's line: from, to (shown on the floor while it winds up). */
  line: { from: Vec3; to: Vec3 } | null;
  /** FACE: which way its shell's gap faces (a yaw, like the boss's). */
  gap: number;
  /** NORMAL: where it'll come down. */
  dive: Vec3 | null;
  rows: MeshRow[];
  /** Where you've been standing, and how long. */
  camp: { at: Vec3; t: number } | null;
  marks: number;
  fired: number;
  target: Vec3;
  /** Stuck open: how long for. */
  openFor: number;
  /** Shards ripped out, in order (the trophy wall gets them back). */
  ripped: MeshForm[];
  /** Its intro is the cinematic (the first time in). */
  cinematic: boolean;
  /** The trophy wall's hooks, one per shard in FORMS order (where they start, in the cinematic). */
  trophies: Vec3[];
}

export interface MeshOut {
  shots: EnemyShot[];
  /** It changed: into this. */
  shifted: MeshShape | null;
  landed: Vec3 | null;
  marked: boolean;
  /** Every spike marked this step (the last of them is the one `marked` means). */
  markedAt: Vec3[];
  /** It took a parting shot as it left this shape; a spike came up under you for standing still. */
  parting: MeshForm | null;
  camped: boolean;
  rose: Vec3[];
  snipe: { from: Vec3; to: Vec3; hit: boolean } | null;
  phased: boolean;
  surfaced: boolean;
  /** EDGE: it drew its line; it lunged. */
  lined: boolean;
  lunged: boolean;
  /** NORMAL: it came down. */
  dived: Vec3 | null;
  /** Its shape broke (tore open: this shard hanging out); it stitched itself back up. */
  tore: MeshForm | null;
  stitched: MeshForm | null;
  /** Bare: a row of floor rose. */
  rowUp: Box | null;
  /** The cinematic: a trophy torn off the wall (its index), the shell sealed (it's whole). */
  trophy: number;
  woven: boolean;
}

/** How far through the fight: 0 with all six shards, 1 with none. */
const fury = (m: MeshState) => 1 - m.shards.length / FORMS.length;
const pace = (m: MeshState, pair: readonly number[]) => pair[0] + (pair[1] - pair[0]) * fury(m);
const pick = <T,>(m: MeshState, pair: readonly T[]) => pair[m.shards.length <= 3 ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function createMesh(spawn: BossSpawn): MeshState {
  const pts = spawn.arena.length ? spawn.arena : [spawn.pos];
  const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
  return {
    shards: [...FORMS],
    form: 'vertex',
    wear: Object.fromEntries(FORMS.map((f) => [f, MESH.shape])) as Record<MeshForm, number>,
    formT: MESH.formTime[0],
    min: { x: Math.min(...xs), z: Math.min(...zs) },
    max: { x: Math.max(...xs), z: Math.max(...zs) },
    floorY: spawn.pos.y,
    hop: null,
    waves: [],
    spikes: [],
    aim: null,
    line: null,
    gap: 0,
    dive: null,
    rows: [],
    camp: null,
    marks: 0,
    fired: 0,
    target: { ...spawn.pos },
    openFor: 0,
    ripped: [],
    cinematic: false,
    trophies: (spawn.trophies ?? []).map((p) => ({ ...p })),
  };
}

export const meshCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + MESH.centreY, z: b.pos.z });
/** Where its torn-open shard hangs (out in front of it, on its stitches). */
export const meshShard = (b: Boss): Vec3 => ({ x: b.pos.x - Math.sin(b.yaw) * 1.6, y: b.pos.y + MESH.centreY + 0.2, z: b.pos.z - Math.cos(b.yaw) * 1.6 });
/** There to be hit at all: shots go through it while it's flickered out (CLIP), and while it's being made. */
export const meshTangible = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'phase' && b.mode !== 'dying' && b.mode !== 'dead';
/** Open to a hit: stuck after an attack, or bare (FACE: only through its gap, see meshTakes). */
export const meshOpen = (b: Boss) => !!b.mesh && meshTangible(b) && (b.mode === 'stuck' || b.mesh.form === 'bare');
export const meshTorn = (b: Boss) => b.mode === 'crack';

/**
 * A hit on it, before any damage: 'take' it (open, or in through FACE's gap), 'deflected' (shut), or 'ripped'
 * (torn open, and a full charge pulled the shard out). Ripping is meshRip's.
 */
export function meshTakes(b: Boss, power: number, at?: Vec3): 'take' | 'deflected' | 'ripped' {
  const m = b.mesh!;
  if (meshTorn(b)) {
    if (power >= MESH.ripPower) {
      meshRip(b);
      return 'ripped';
    }
    return 'deflected';
  }
  if (meshOpen(b)) return 'take';
  if (m.form === 'face' && at && b.mode !== 'dazed') {
    // In through the gap: the shot's on the gap's side of its middle
    const a = Math.atan2(-(at.x - b.pos.x), -(at.z - b.pos.z));
    const d = Math.atan2(Math.sin(a - m.gap), Math.cos(a - m.gap));
    if (Math.abs(d) < MESH.gapHalf) return 'take';
  }
  return 'deflected';
}

/** It took `dmg` (after meshTakes said so): how much of it counts (a shape only breaks so far), and whether it tore. */
export function meshHurt(b: Boss, dmg: number): number {
  const m = b.mesh!;
  if (m.form === 'bare') return dmg;
  const d = Math.min(dmg, m.wear[m.form]);
  m.wear[m.form] -= d;
  if (m.wear[m.form] <= 1e-6) {
    // It tears open: the shard hangs out on its stitches
    setMode(b, 'crack');
    m.hop = null;
    m.line = null;
    m.aim = null;
    m.dive = null;
    b.pos.y = m.floorY;
    b.charge = 0;
    b.fade = 1;
  }
  return d;
}

/** The shard's ripped out (the Ray Line, or a full charge): it's gone, and so is that shape. */
export function meshRip(b: Boss): MeshForm | null {
  const m = b.mesh!;
  if (!meshTorn(b) || m.form === 'bare') return null;
  const form = m.form;
  m.shards = m.shards.filter((f) => f !== form);
  m.ripped.push(form);
  // Reeling a moment, then whatever it has left (or nothing)
  setMode(b, 'dazed');
  m.formT = 0; // (it picks its next at the end of the daze)
  b.invuln = 0.4;
  return form;
}

export function meshTouches(b: Boss, box: Box): boolean {
  if (!meshTangible(b) || b.mode === 'crack') return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < b.pos.y + MESH.height && box.max.y > b.pos.y && Math.hypot(cx - b.pos.x, cz - b.pos.z) < 1;
}

export function meshSpikeHits(s: Spike, feet: Vec3): boolean {
  return !s.hit && s.up > 0 && Math.hypot(feet.x - s.pos.x, feet.z - s.pos.z) < MESH.spikeRadius && feet.y < s.pos.y + MESH.spikeHeight;
}

/** A row of floor coming up under you (as it pops up: over it, or after, you're fine). */
export function meshRowHits(r: MeshRow, feet: Vec3): boolean {
  return !r.hit && r.up > MESH.rowUp - MESH.rowPop && r.warn <= 0 && feet.x > r.box.min.x && feet.x < r.box.max.x && feet.z > r.box.min.z && feet.z < r.box.max.z && feet.y < r.box.max.y;
}

function keepIn(m: MeshState, p: Vec3): Vec3 {
  return { x: Math.max(m.min.x, Math.min(m.max.x, p.x)), y: m.floorY, z: Math.max(m.min.z, Math.min(m.max.z, p.z)) };
}

function awayFrom(m: MeshState, feet: Vec3, rng: () => number): Vec3 {
  for (let i = 0; i < 10; i++) {
    const p = { x: m.min.x + rng() * (m.max.x - m.min.x), y: m.floorY, z: m.min.z + rng() * (m.max.z - m.min.z) };
    if (Math.hypot(p.x - feet.x, p.z - feet.z) > 7) return p;
  }
  return { x: (m.min.x + m.max.x) / 2, y: m.floorY, z: (m.min.z + m.max.z) / 2 };
}

const yawTo = (from: Vec3, to: Vec3) => Math.atan2(-(to.x - from.x), -(to.z - from.z));

function shot(from: Vec3, to: Vec3, speed: number, damage: number, look: EnemyShot['look'], phase = false): EnemyShot {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const l = Math.hypot(dx, dy, dz) || 1;
  return { pos: { ...from }, vel: { x: (dx / l) * speed, y: (dy / l) * speed, z: (dz / l) * speed }, life: ENEMY_SHOT.life, look, damage, phase };
}

/** The attack its shape makes. */
function attack(b: Boss, ctx: BossContext): void {
  const m = b.mesh!;
  m.marks = 0;
  m.fired = 0;
  switch (m.form) {
    case 'vertex':
      setMode(b, 'hop');
      break;
    case 'edge': {
      // A line from it, through you, on to the far side (as far as the room goes)
      const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z;
      const l = Math.hypot(dx, dz) || 1;
      const to = keepIn(m, { x: b.pos.x + (dx / l) * MESH.lungeLength, y: 0, z: b.pos.z + (dz / l) * MESH.lungeLength });
      m.line = { from: { ...b.pos }, to };
      setMode(b, 'dash');
      break;
    }
    case 'face':
      setMode(b, 'pulse');
      break;
    case 'ray':
      setMode(b, 'volley');
      m.aim = { ...ctx.chest };
      break;
    case 'normal':
      setMode(b, 'strike');
      break;
    case 'clip':
      setMode(b, 'phase');
      m.target = awayFrom(m, ctx.feet, ctx.rng);
      break;
    case 'bare':
      // Points thrown at you, or the floor sent up at you, by turns
      if (b.last === 'wave') setMode(b, 'orbs');
      else {
        setMode(b, 'wave');
        sweep(b, ctx);
      }
      break;
  }
}

/** Bare: rows of floor across the room, from its side to past yours, rising one after another. */
function sweep(b: Boss, ctx: BossContext): void {
  const m = b.mesh!;
  const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z;
  const alongX = Math.abs(dx) > Math.abs(dz);
  const dir = Math.sign(alongX ? dx : dz) || 1;
  const lo = alongX ? m.min.x - 1.5 : m.min.z - 1.5, hi = alongX ? m.max.x + 1.5 : m.max.z + 1.5;
  const start = alongX ? b.pos.x : b.pos.z;
  const y = m.floorY;
  let i = 0;
  for (let c = start + dir * MESH.row; c > lo && c < hi; c += dir * MESH.row, i++) {
    const a = Math.min(c, c + dir * MESH.row), z = Math.max(c, c + dir * MESH.row);
    const box: Box = alongX
      ? { min: { x: a, y, z: m.min.z - 1.5 }, max: { x: z, y: y + MESH.rowHeight, z: m.max.z + 1.5 } }
      : { min: { x: m.min.x - 1.5, y, z: a }, max: { x: m.max.x + 1.5, y: y + MESH.rowHeight, z } };
    m.rows.push({ box, warn: MESH.rowWarn + i * MESH.rowEvery, up: MESH.rowUp, hit: false });
  }
}

/** A spike mark (it comes up after the warning). */
function mark(m: MeshState, at: Vec3, out: MeshOut): void {
  m.spikes.push({ pos: { ...at }, warn: pick(m, MESH.spikeWarn), up: 0, hit: false });
  out.marked = true;
  out.markedAt.push({ ...at });
}

/** As it leaves a shape: that lieutenant's parting shot. */
function parting(b: Boss, from: MeshShape, ctx: BossContext, out: MeshOut): void {
  const m = b.mesh!;
  if (from === 'bare') return;
  out.parting = from;
  const c = meshCentre(b);
  switch (from) {
    case 'vertex':
      m.waves.push({ centre: { ...b.pos }, r: MESH.radius, speed: pick(m, MESH.waveSpeed), hit: false });
      break;
    case 'edge': {
      // A cut along the floor toward you
      const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z, l = Math.hypot(dx, dz) || 1;
      for (let i = 1; i <= MESH.cutSpikes; i++) {
        const k = Math.min(l, i * MESH.cutEvery);
        mark(m, keepIn(m, { x: b.pos.x + (dx / l) * k, y: 0, z: b.pos.z + (dz / l) * k }), out);
      }
      break;
    }
    case 'face':
      for (let i = 0; i < MESH.ringShots; i++) {
        const a = (i / MESH.ringShots) * Math.PI * 2;
        out.shots.push(shot(c, { x: c.x + Math.sin(a), y: c.y, z: c.z + Math.cos(a) }, MESH.faceSpeed, MESH.faceDamage, 'orb'));
      }
      break;
    case 'ray':
      out.shots.push(shot(c, ctx.chest, MESH.boltSpeed, MESH.boltDamage, 'orb'));
      break;
    case 'normal':
      mark(m, ctx.feet, out);
      break;
    case 'clip':
      for (let i = 0; i < MESH.partingGlitch; i++) {
        const aim = { x: ctx.chest.x + (ctx.rng() - 0.5) * 1.2, y: ctx.chest.y, z: ctx.chest.z + (ctx.rng() - 0.5) * 1.2 };
        out.shots.push(shot(c, aim, MESH.burstSpeed, MESH.burstDamage, 'glitch', true));
      }
      break;
  }
}

/** Its next shape: another of the shards it has (not the one it's in, if it has another). */
function nextShape(m: MeshState, rng: () => number): MeshShape {
  if (!m.shards.length) return 'bare';
  const pool = m.shards.length > 1 ? m.shards.filter((f) => f !== m.form) : m.shards;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

function cinematic(b: Boss, dt: number, ctx: BossContext, out: MeshOut): void {
  const c = MESH.cine;
  const t = b.t;
  b.yaw = yawTo(b.pos, ctx.feet);
  FORMS.forEach((_, i) => {
    const at = c.tearFrom + i * c.tearEvery;
    if (t - dt < at && t >= at) out.trophy = i;
  });
  if (t - dt < c.settle && t >= c.settle) out.woven = true;
  b.fade = Math.min(1, Math.max(0, (t - c.weaveFrom) / (c.weaveTo - c.weaveFrom)));
  b.introFill = Math.max(0, Math.min(1, (t - c.weaveFrom) / (c.settle - c.weaveFrom)));
  if (t >= c.end) {
    b.mesh!.cinematic = false;
    setMode(b, 'idle');
  }
}

/** The cinematic: how far a trophy is from its hook (0) to its place round the middle (1). */
export function trophyFlight(t: number, i: number): number {
  const c = MESH.cine;
  return Math.min(1, Math.max(0, (t - (c.tearFrom + i * c.tearEvery)) / c.fly));
}

/** The cinematic: the shape it flicks through as it tries them on (null: none yet, or settled). */
export function cineShape(t: number): MeshForm | null {
  const c = MESH.cine;
  if (t < c.flickFrom || t >= c.flickFrom + FORMS.length * c.flick) return null;
  return FORMS[Math.floor((t - c.flickFrom) / c.flick)];
}

export function stepMesh(b: Boss, dt: number, ctx: BossContext): MeshOut {
  const m = b.mesh!;
  const out: MeshOut = {
    shots: [], shifted: null, landed: null, marked: false, markedAt: [], parting: null, camped: false, rose: [], snipe: null, phased: false, surfaced: false,
    lined: false, lunged: false, dived: null, tore: null, stitched: null, rowUp: null, trophy: -1, woven: false,
  };
  const facePlayer = () => {
    b.yaw = yawTo(b.pos, ctx.feet);
  };

  // Spikes, waves and rows run whatever it's doing
  for (let i = m.spikes.length - 1; i >= 0; i--) {
    const s = m.spikes[i];
    if (s.warn > 0) {
      s.warn -= dt;
      if (s.warn <= 0) {
        s.up = MESH.spikeUp;
        out.rose.push({ ...s.pos });
      }
    } else {
      s.up -= dt;
      if (s.up <= 0) m.spikes.splice(i, 1);
    }
  }
  for (let i = m.waves.length - 1; i >= 0; i--) {
    const w = m.waves[i];
    w.r += w.speed * dt;
    if (w.r > MESH.waveReach) m.waves.splice(i, 1);
  }
  for (let i = m.rows.length - 1; i >= 0; i--) {
    const r = m.rows[i];
    if (r.warn > 0) {
      r.warn -= dt;
      if (r.warn <= 0) out.rowUp = r.box;
    } else {
      r.up -= dt;
      if (r.up <= 0) m.rows.splice(i, 1);
    }
  }
  // FACE's shell turns (towards you while it fires)
  if (m.form === 'face') {
    const want = b.mode === 'pulse' ? yawTo(b.pos, ctx.feet) : m.gap + 1;
    const d = Math.atan2(Math.sin(want - m.gap), Math.cos(want - m.gap));
    const turn = (b.mode === 'pulse' ? MESH.aimTurn : MESH.gapTurn) * dt;
    m.gap += b.mode === 'pulse' ? Math.max(-turn, Math.min(turn, d)) : turn;
  }
  const fighting = b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead' && b.mode !== 'crack';
  if (fighting) m.formT -= dt;
  // Standing still: a spike comes up under you (not while it's marking you anyway)
  if (fighting && b.mode !== 'strike' && b.mode !== 'dive') {
    const at = ctx.feet;
    if (!m.camp || Math.hypot(at.x - m.camp.at.x, at.z - m.camp.at.z) > MESH.campRadius || Math.abs(at.y - m.camp.at.y) > 1) m.camp = { at: { ...at }, t: 0 };
    m.camp.t += dt;
    if (m.camp.t >= pace(m, MESH.campTime)) {
      mark(m, at, out);
      out.camped = true;
      m.camp = { at: { ...at }, t: 0 };
    }
  } else m.camp = null;

  /** After an attack: stuck open (the lieutenant's old opening). */
  const opening = () => {
    m.openFor = pace(m, MESH.open);
    setMode(b, 'stuck');
  };

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      if (m.cinematic) {
        cinematic(b, dt, ctx, out);
        break;
      }
      facePlayer();
      b.fade = Math.min(1, b.t / 0.8);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (MESH.introTime - 0.4)));
      if (b.t >= MESH.introTime) setMode(b, 'idle');
      break;
    case 'idle': {
      facePlayer();
      b.fade = Math.min(1, b.fade + dt * 4);
      b.charge = Math.max(0, b.charge - dt * 3);
      const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z;
      const d = Math.hypot(dx, dz);
      const walk = m.form === 'bare' ? MESH.bareWalk : MESH.walk;
      // Bare, it skitters round you; otherwise it closes in a little
      const side = m.form === 'bare' ? 1 : 0;
      if (d > 4 || side) {
        const sx = (dx / (d || 1)) * (d > 6 ? 1 : 0) - (dz / (d || 1)) * side;
        const sz = (dz / (d || 1)) * (d > 6 ? 1 : 0) + (dx / (d || 1)) * side;
        const p = keepIn(m, { x: b.pos.x + sx * walk * dt, y: 0, z: b.pos.z + sz * walk * dt });
        b.pos.x = p.x;
        b.pos.z = p.z;
      }
      if (m.formT <= 0 && m.form !== 'bare' && m.shards.length > 1) {
        parting(b, m.form, ctx, out);
        const next = nextShape(m, ctx.rng);
        m.form = next;
        m.formT = pace(m, MESH.formTime);
        out.shifted = next;
        setMode(b, 'dazed');
        break;
      }
      if (b.t >= pace(m, MESH.idleTime)) attack(b, ctx);
      break;
    }
    case 'dazed':
      // The shimmer between shapes (and reeling, a shard just ripped out): still shut
      b.fade = Math.min(1, b.fade + dt * 4);
      if (b.t >= MESH.shift) {
        if (m.formT <= 0) {
          // After a rip: on to whatever's left
          const next = nextShape(m, ctx.rng);
          m.form = next;
          m.formT = pace(m, MESH.formTime);
          out.shifted = next;
          b.t = 0;
          break;
        }
        setMode(b, 'idle');
      }
      break;
    case 'stuck':
      // Open: VERTEX stuck after its slam, EDGE staggered, RAY venting, NORMAL head first in the floor, CLIP lagging
      b.charge = 0;
      if (b.t >= m.openFor) {
        b.pos.y = m.floorY;
        setMode(b, 'idle');
      }
      break;
    case 'crack':
      // Torn open, its shard hanging out on its stitches: rip it out, or it sews itself back up
      b.yaw += Math.sin(b.t * 9) * dt * 0.6;
      if (b.t >= MESH.torn && m.form !== 'bare') {
        m.wear[m.form] = MESH.restitch;
        b.hp += MESH.restitch;
        out.stitched = m.form;
        // ...and throws a shockwave off as it does (too slow)
        m.waves.push({ centre: { ...b.pos }, r: MESH.radius, speed: pick(m, MESH.waveSpeed), hit: false });
        out.landed = { ...b.pos };
        setMode(b, 'dazed');
      } else if (b.t < dt * 1.5 && m.form !== 'bare') out.tore = m.form;
      break;
    case 'hop': {
      // VERTEX
      const wind = pick(m, MESH.hopWind);
      if (b.t < wind) {
        facePlayer();
        b.charge = Math.min(1, b.t / wind);
        break;
      }
      if (!m.hop) m.hop = { from: { ...b.pos }, to: keepIn(m, ctx.feet), t: 0 };
      const h = m.hop;
      h.t += dt;
      const k = Math.min(1, h.t / MESH.hopTime);
      b.pos = { x: h.from.x + (h.to.x - h.from.x) * k, y: m.floorY + Math.sin(k * Math.PI) * MESH.hopHeight, z: h.from.z + (h.to.z - h.from.z) * k };
      if (k >= 1) {
        b.pos.y = m.floorY;
        m.hop = null;
        b.charge = 0;
        m.waves.push({ centre: { ...b.pos }, r: MESH.radius, speed: pick(m, MESH.waveSpeed), hit: false });
        out.landed = { ...b.pos };
        m.fired++;
        if (m.fired < pick(m, MESH.hops)) {
          // Again, at once
          setMode(b, 'hop');
          b.t = wind - MESH.rehop;
        } else opening();
      }
      break;
    }
    case 'dash': {
      // EDGE: the line on the floor, then down it
      const l = m.line!;
      const warn = pick(m, MESH.lineWarn);
      if (b.t < warn) {
        b.yaw = yawTo(l.from, l.to);
        b.charge = Math.min(1, b.t / warn);
        if (b.t < dt * 1.5) out.lined = true;
        break;
      }
      if (b.t - dt < warn) out.lunged = true;
      const len = Math.hypot(l.to.x - l.from.x, l.to.z - l.from.z) || 1;
      const k = Math.min(1, ((b.t - warn) * MESH.lungeSpeed) / len);
      b.pos = { x: l.from.x + (l.to.x - l.from.x) * k, y: m.floorY, z: l.from.z + (l.to.z - l.from.z) * k };
      if (k >= 1) {
        m.fired++;
        if (m.fired < pick(m, MESH.lunges)) {
          // A new line, back through you, and down it again
          const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z, l2 = Math.hypot(dx, dz) || 1;
          m.line = { from: { ...b.pos }, to: keepIn(m, { x: b.pos.x + (dx / l2) * MESH.lungeLength, y: 0, z: b.pos.z + (dz / l2) * MESH.lungeLength }) };
          setMode(b, 'dash');
          b.t = warn - MESH.relunge;
          out.lined = true;
          break;
        }
        m.line = null;
        b.charge = 0;
        opening();
      }
      break;
    }
    case 'pulse': {
      // FACE: the gap swings round to you, and it fires out through it
      const n = pick(m, MESH.faceShots);
      b.charge = Math.min(1, b.t / 0.6);
      if (m.fired < n && b.t >= 0.6 + m.fired * MESH.faceEvery) {
        const from = { x: b.pos.x - Math.sin(m.gap) * 1.2, y: b.pos.y + MESH.centreY, z: b.pos.z - Math.cos(m.gap) * 1.2 };
        out.shots.push(shot(from, ctx.chest, MESH.faceSpeed, MESH.faceDamage, 'orb'));
        m.fired++;
      }
      if (m.fired >= n && b.t >= 0.6 + n * MESH.faceEvery + 0.5) {
        b.charge = 0;
        setMode(b, 'idle');
      }
      break;
    }
    case 'volley': {
      // RAY
      facePlayer();
      const aimTime = pick(m, MESH.aimTime);
      b.charge = Math.min(1, b.t / aimTime);
      const a = m.aim ?? { ...ctx.chest };
      const f = Math.min(1, MESH.aimFollow * dt);
      m.aim = { x: a.x + (ctx.chest.x - a.x) * f, y: a.y + (ctx.chest.y - a.y) * f, z: a.z + (ctx.chest.z - a.z) * f };
      if (b.t >= aimTime) {
        const from = meshCentre(b);
        const there = Math.hypot(ctx.chest.x - m.aim.x, ctx.chest.y - m.aim.y, ctx.chest.z - m.aim.z) < 1.2;
        const sight = ctx.sight ? ctx.sight(from, m.aim) : { clear: true as const };
        const to = sight.clear ? m.aim : sight.at;
        out.snipe = { from, to: { ...to }, hit: there && sight.clear };
        m.aim = null;
        b.charge = 0;
        opening();
      }
      break;
    }
    case 'strike': {
      // NORMAL: spikes under you, then up for the dive
      facePlayer();
      const marks = pick(m, MESH.spikeMarks), every = pick(m, MESH.spikeEvery);
      if (m.marks < marks && b.t >= 0.3 + m.marks * every) {
        mark(m, { x: ctx.feet.x, y: m.floorY, z: ctx.feet.z }, out);
        m.marks++;
      }
      if (m.marks >= marks && b.t >= 0.3 + (marks - 1) * every + 0.4) {
        m.dive = null;
        setMode(b, 'dive');
      }
      break;
    }
    case 'dive': {
      // Up, over you; then down head first where you were
      const c = MESH;
      if (b.t < c.diveRise) {
        const k = b.t / c.diveRise;
        b.pos.y = m.floorY + k * k * (3 - 2 * k) * c.diveHeight;
        const f = Math.min(1, dt * 3);
        b.pos.x += (ctx.feet.x - b.pos.x) * f;
        b.pos.z += (ctx.feet.z - b.pos.z) * f;
        break;
      }
      if (!m.dive) m.dive = keepIn(m, ctx.feet);
      if (b.t < c.diveRise + c.diveHang) {
        b.charge = 1;
        b.pos.x += (m.dive.x - b.pos.x) * Math.min(1, dt * 8);
        b.pos.z += (m.dive.z - b.pos.z) * Math.min(1, dt * 8);
        break;
      }
      const k = Math.min(1, (b.t - c.diveRise - c.diveHang) / c.diveFall);
      b.pos = { x: m.dive.x, y: m.floorY + (1 - k * k) * c.diveHeight, z: m.dive.z };
      if (k >= 1) {
        b.pos.y = m.floorY;
        out.dived = { ...m.dive };
        m.dive = null;
        b.charge = 0;
        opening();
      }
      break;
    }
    case 'phase': {
      // CLIP
      if (b.t < dt * 1.5) out.phased = true;
      b.fade = Math.max(0.25, b.fade - dt * 4);
      const dx = m.target.x - b.pos.x, dz = m.target.z - b.pos.z;
      const d = Math.hypot(dx, dz);
      const step = (d / Math.max(dt, MESH.phaseTime - b.t)) * dt;
      if (d > 1e-3) {
        b.pos.x += (dx / d) * Math.min(d, step);
        b.pos.z += (dz / d) * Math.min(d, step);
      }
      if (b.t >= MESH.phaseTime) {
        b.pos = { ...m.target };
        out.surfaced = true;
        setMode(b, 'burst');
      }
      break;
    }
    case 'burst': {
      facePlayer();
      b.fade = Math.min(1, b.fade + dt * 4);
      const n = pick(m, MESH.burstCount), every = pick(m, MESH.burstEvery);
      b.charge = Math.min(1, b.t / 0.5);
      if (m.fired < n && b.t >= 0.5 + m.fired * every) {
        const aim = { x: ctx.chest.x + (ctx.rng() - 0.5) * 0.8, y: ctx.chest.y + (ctx.rng() - 0.5) * 0.4, z: ctx.chest.z + (ctx.rng() - 0.5) * 0.8 };
        out.shots.push(shot(meshCentre(b), aim, MESH.burstSpeed, MESH.burstDamage, 'glitch', true));
        m.fired++;
      }
      if (m.fired >= n && b.t >= 0.5 + (n - 1) * every + 0.4) {
        b.charge = 0;
        opening();
      }
      break;
    }
    case 'wave':
      // Bare: the floor goes up in rows at you; it waits for them to pass
      facePlayer();
      if (!m.rows.length && b.t > 0.3) setMode(b, 'idle');
      break;
    case 'orbs': {
      // Bare: its loose points, flung in a fan
      facePlayer();
      b.charge = Math.min(1, b.t / 0.45);
      if (b.t >= 0.45 && m.fired === 0) {
        const from = meshCentre(b);
        const base = yawTo(from, ctx.chest);
        const d = Math.hypot(ctx.chest.x - from.x, ctx.chest.z - from.z);
        for (let i = 0; i < MESH.fling; i++) {
          const a = base + (i - (MESH.fling - 1) / 2) * MESH.flingSpread;
          const to = { x: from.x - Math.sin(a) * d, y: ctx.chest.y, z: from.z - Math.cos(a) * d };
          out.shots.push(shot(from, to, MESH.flingSpeed, MESH.flingDamage, 'orb'));
        }
        m.fired = 1;
      }
      if (b.t >= 0.9) {
        b.charge = 0;
        setMode(b, 'idle');
      }
      break;
    }
    case 'dying':
      m.spikes = [];
      m.waves = [];
      m.rows = [];
      m.aim = null;
      m.line = null;
      b.pos.y = m.floorY;
      if (b.t >= MESH.dyingTime) setMode(b, 'dead');
      break;
    default:
      setMode(b, 'idle');
  }
  return out;
}
