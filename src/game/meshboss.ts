// MESH, the lieutenants' last stand (Mission 8, docs/story.md). It's wire: points, lines and faces, that CULL wove
// round what was left of the six it lost. It hasn't a shape of its own, so it's whatever it likes. Three acts:
//  1. IT'S THE FLOOR. You stand on it: a great sheet over THE LOOM, humped up where it's going about underneath. It
//     comes up where you stand (the sheet dips first: get off it), wearing one of them: VERTEX (comes down in a ring
//     of thorns: jump it), EDGE (a line across the sheet, then down it), RAY (looks at you, and fires). Up out of the
//     sheet it's open: that's when to hit it. And every few, the middle of the sheet goes down like a plughole and
//     drags you in: run up it, and shoot the heart hanging over the hole.
//  2. IT'S YOU. It takes the sheet down into the pit under it and stands up out of it, thirty-five feet of wire
//     UltraGuy, with your things: the buster (a lane lights up: out of it), your boots (up, and down on you: out from
//     under, jump the ring), your blade (all the way round at your ankles: jump). It's solid to you but while it gets
//     its breath, with its chest open.
//  3. IT'S A NET. It comes apart and closes in all round you, stitching at your feet. One end of it's loose. Ray Line
//     it (or shoot it to bits), and pull: three times, and there's nothing left of it but thread.
import type { Boss, BossContext, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import type { EnemyShot } from './enemies';

export type MeshForm = 'vertex' | 'edge' | 'face' | 'ray' | 'normal' | 'clip';
/** The six. */
export const FORMS: readonly MeshForm[] = ['vertex', 'edge', 'face', 'ray', 'normal', 'clip'];
export type MeshShape = MeshForm | 'bare';

export const MESH = {
  hp: 60,
  /** How far down each act goes (the last: in three pulls). */
  floors: [36, 9, 6, 3, 0],
  contactDamage: 3,
  introTime: 1.8,
  dyingTime: 5.2,
  /** Half the loom's floor, and how far down the pit under the sheet is. */
  half: 21,
  pit: 7,
  /** 1: under the sheet. */
  under: { speed: 8.6, stalk: [1.5, 0.9], mark: 0.95, hold: 0.32, up: 0.45, r: 2.5, damage: 4, throw: 11, width: 3, swell: 1.7, stand: 3.4, open: 2.5, down: 0.7 },
  vertex: { rise: 0.75, speed: 11, reach: 24, thick: 0.75, height: 1, damage: 3 },
  edge: { aim: 0.8, speed: 26, r: 1.7, damage: 4 },
  ray: { aim: 0.7, every: 0.32, shots: 3, speed: 15, damage: 3 },
  drain: { grow: 1.4, time: 5.6, deep: 5.6, width: 7.5, pull: 5.4, maw: 2, damage: 5, throw: 17 },
  /** 2: as you. */
  you: {
    height: 10.5, turn: 1.9, walk: 2.6, near: 11, idle: [0.9, 0.5], tired: [2.7, 2.3], foot: 1.9, chest: 0.66, radius: 2,
    aim: 1.35, lock: 0.42, beam: 0.45, lane: 1.5, laneDamage: 5,
    crouch: 0.55, air: 1.25, settle: 0.72, land: 3.3, landDamage: 5,
    raise: 0.95, sweep: 0.85, arc: 3.7, reach: 24, low: 1.1, sweepDamage: 4,
  },
  /** 3: the net. */
  net: { from: 22, to: 6.5, speed: 1.05, back: 8, damage: 3, every: [1.05, 0.7], warn: 0.85, r: 1.25, needle: 3, high: 3, radius: 1, /** Pulled, it whips away: this long before you can get hold of it again. */ whip: 4 },
  /** Between acts. */
  gather: 4.4,
  close: 3.2,
  cine: { rise: 1.4, shapes: 3, every: 0.62, talk: 6.8, sink: 9, end: 10.4 },
};

export type MeshDo =
  | 'stalk' | 'mark' | 'up' | 'vertex' | 'edge' | 'ray' | 'stand' | 'down' | 'drain'
  | 'gather' | 'idle' | 'aim' | 'fire' | 'leap' | 'sweep' | 'tired'
  | 'close' | 'net';
export interface MeshRing { x: number; z: number; t: number; hit: boolean; y: number; speed: number }
export interface MeshNeedle { x: number; z: number; t: number; hit: boolean }
export interface MeshState {
  act: 1 | 2 | 3;
  what: MeshDo;
  /** Seconds at it. */
  t: number;
  clock: number;
  home: Vec3;
  /** The sheet, and the floor of the pit. */
  floorY: number;
  slabY: number;
  /** How much of its hump there is (0..1), how far down the sheet's gone (0..1). */
  swell: number;
  sunk: number;
  form: MeshShape;
  /** What it's done so far. */
  turns: number;
  last: MeshDo;
  shots: number;
  /** EDGE's line, the buster's lane. */
  line: { from: Vec3; dir: { x: number; z: number }; length: number } | null;
  rings: MeshRing[];
  /** 2: its feet off the floor; where it's jumping to; the blade's angle (off its own front), and whether it's caught you. */
  lift: number;
  leap: { from: Vec3; to: Vec3 } | null;
  blade: number;
  struck: boolean;
  again: number;
  /** 3. */
  radius: number;
  loose: Vec3;
  angle: number;
  pulls: number;
  needles: MeshNeedle[];
  nextNeedle: number;
  cinematic: boolean;
  /** The last shape it came up in, and the last thing of yours it used (not twice running). */
  wasForm: MeshShape | null;
  wasMove: number;
}

export type MeshCue = 'mark' | 'up' | 'thorns' | 'line' | 'lunge' | 'look' | 'shot' | 'stuck' | 'under' | 'drain' | 'maw' | 'gather' | 'stands' | 'aim' | 'beam' | 'crouch' | 'land' | 'raise' | 'sweep' | 'tired' | 'net' | 'closed' | 'pull' | 'needle' | 'stitch' | 'shape' | 'step';
export interface MeshOut {
  shots: EnemyShot[];
  cues: { what: MeshCue; at: Vec3 }[];
  hurt: { damage: number; from: Vec3 | null; throw?: number } | null;
  /** Dragged along (m/s). */
  drag: { x: number; z: number } | null;
}

export function createMesh(spawn: BossSpawn): MeshState {
  const p = spawn.pos;
  return {
    act: 1, what: 'stalk', t: 0, clock: 0, home: { ...p }, floorY: p.y, slabY: p.y - MESH.pit, swell: 0, sunk: 0, form: 'bare', turns: 0, last: 'stalk', shots: 0,
    line: null, rings: [], lift: 0, leap: null, blade: 0, struck: false, again: 0, radius: MESH.net.from, loose: { ...p }, angle: 0, pulls: 0, needles: [], nextNeedle: 0, cinematic: false, wasForm: null, wasMove: -1,
  };
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const smooth = (k: number) => { const c = clamp(k, 0, 1); return c * c * (3 - 2 * c); };
/** How far through this act's health it is (0 fresh .. 1 done with). */
export function meshWorn(b: Boss): number {
  const m = b.mesh!, top = m.act === 1 ? MESH.hp : MESH.floors[m.act - 2], low = m.act === 3 ? 0 : MESH.floors[m.act - 1];
  return clamp((top - b.hp) / (top - low), 0, 1);
}
const pace = (b: Boss, pair: readonly number[]) => pair[0] + (pair[1] - pair[0]) * meshWorn(b);

/** Is the drain open, and how far (0..1). */
export function drainK(m: MeshState): number {
  if (m.what !== 'drain') return 0;
  const D = MESH.drain;
  return smooth(m.t / D.grow) * smooth((D.time - m.t) / 0.6);
}
/** The sheet's height at (x, z), or null: there's no sheet there (off it, or it's all gone down the pit). */
export function meshFloor(b: Boss, x: number, z: number): number | null {
  const m = b.mesh!;
  if (m.sunk >= 1 || Math.abs(x - m.home.x) > MESH.half || Math.abs(z - m.home.z) > MESH.half) return null;
  const ex = smooth((MESH.half - Math.abs(x - m.home.x)) / 3) * smooth((MESH.half - Math.abs(z - m.home.z)) / 3);
  let h = (Math.sin(x * 0.42 + m.clock * 1.3) * Math.cos(z * 0.37 - m.clock) * 0.22 + 0.22) * ex;
  const U = MESH.under, d2 = ((x - b.pos.x) ** 2 + (z - b.pos.z) ** 2) / U.width ** 2;
  if (m.act === 1 && m.swell > 0.01) {
    if (m.what === 'mark') h -= 1.1 * Math.min(1, m.t / 0.4) * Math.exp(-d2);
    else if (m.what === 'drain') h += 0;
    else h += U.swell * m.swell * ex * Math.exp(-d2);
  }
  const k = drainK(m);
  if (k > 0) h -= MESH.drain.deep * k * Math.exp(-((x - m.home.x) ** 2 + (z - m.home.z) ** 2) / MESH.drain.width ** 2);
  // Going down the pit: the middle first
  return Math.max(m.slabY + 0.02, m.floorY + h - (MESH.pit + 1) * smooth(m.sunk * 1.35 - Math.hypot(x - m.home.x, z - m.home.z) / 90));
}

const muzzle = (b: Boss): Vec3 => ({ x: b.pos.x + Math.cos(b.yaw) * 1.8 - Math.sin(b.yaw) * 3.4, y: b.pos.y + MESH.you.height * 0.62, z: b.pos.z - Math.sin(b.yaw) * 1.8 - Math.cos(b.yaw) * 3.4 });
export const meshMuzzle = muzzle;
export function meshCentre(b: Boss): Vec3 {
  const m = b.mesh!;
  if (m.act === 3 && (m.what === 'net' || m.what === 'close')) return { ...m.loose };
  if (m.act === 2 || m.what === 'close') return { x: b.pos.x - Math.sin(b.yaw) * 0.5, y: b.pos.y + MESH.you.height * MESH.you.chest, z: b.pos.z - Math.cos(b.yaw) * 0.5 };
  if (m.what === 'drain') return { x: m.home.x, y: m.floorY + 1.6 + Math.sin(m.clock * 3) * 0.2, z: m.home.z };
  return { x: b.pos.x, y: b.pos.y + 1.6, z: b.pos.z };
}
export const meshRadius = (b: Boss) => (b.mesh!.act === 3 ? MESH.net.radius : b.mesh!.act === 2 ? MESH.you.radius : 1.45);
const UP: readonly MeshDo[] = ['vertex', 'edge', 'ray', 'stand', 'drain'];
const alive = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';
/** Is there anything of it to hit? (Under the sheet, there isn't.) */
export function meshTangible(b: Boss): boolean {
  const m = b.mesh!;
  if (!alive(b)) return false;
  if (m.act === 1) return UP.includes(m.what) && (m.what !== 'drain' || m.t > 0.5);
  return m.act === 2 ? m.what !== 'gather' || m.t > MESH.gather * 0.7 : meshLoose(b);
}
export const meshOpen = (b: Boss) => meshTangible(b) && (b.mesh!.act !== 2 || b.mesh!.what === 'tired');
/** Its loose end's there to pull. */
export const meshLoose = (b: Boss) => !!b.mesh && alive(b) && b.mesh.act === 3 && b.mesh.what === 'net' && b.mesh.t > MESH.net.whip;
/** No further than this act goes (or this pull). */
export function meshHurt(b: Boss, dmg: number): number {
  const m = b.mesh!, floor = MESH.floors[m.act === 3 ? 2 + m.pulls : m.act - 1];
  return Math.min(dmg, Math.max(0, b.hp - floor));
}
export function meshTouches(b: Boss, box: Box): boolean {
  const m = b.mesh!;
  if (!alive(b) || m.act === 3) return false;
  const big = m.act === 2;
  if (!big && (!UP.includes(m.what) || m.what === 'drain')) return false;
  if (big && (m.what === 'gather' || m.what === 'tired')) return false;
  const x = clamp(b.pos.x, box.min.x, box.max.x), z = clamp(b.pos.z, box.min.z, box.max.z), r = big ? MESH.you.foot : 1;
  return Math.hypot(x - b.pos.x, z - b.pos.z) < r && box.max.y > b.pos.y && box.min.y < b.pos.y + (big ? 6 : 2.8);
}

function to(b: Boss, what: MeshDo): void {
  const m = b.mesh!;
  m.last = m.what;
  m.what = what;
  m.t = 0;
  m.struck = false;
}
const FIRST: readonly MeshForm[] = ['vertex', 'edge', 'ray'];
/** Its yaw, to face somewhere. */
const facing = (b: Boss, p: Vec3) => Math.atan2(-(p.x - b.pos.x), -(p.z - b.pos.z));
function turnTo(b: Boss, yaw: number, by: number): void {
  let d = yaw - b.yaw;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  b.yaw += clamp(d, -by, by);
}
export function segmentOff(from: Vec3, dir: { x: number; z: number }, length: number, p: Vec3): number {
  const s = clamp((p.x - from.x) * dir.x + (p.z - from.z) * dir.z, 0, length);
  return Math.hypot(p.x - from.x - dir.x * s, p.z - from.z - dir.z * s);
}
/** How far to the wall from somewhere, that way. */
function toWall(m: MeshState, p: Vec3, d: { x: number; z: number }): number {
  const H = MESH.half - 0.6;
  const x = Math.abs(d.x) < 1e-6 ? Infinity : ((d.x > 0 ? m.home.x + H : m.home.x - H) - p.x) / d.x, z = Math.abs(d.z) < 1e-6 ? Infinity : ((d.z > 0 ? m.home.z + H : m.home.z - H) - p.z) / d.z;
  return Math.max(1, Math.min(x, z));
}
function keepIn(m: MeshState, p: Vec3, by: number): void {
  p.x = clamp(p.x, m.home.x - MESH.half + by, m.home.x + MESH.half - by);
  p.z = clamp(p.z, m.home.z - MESH.half + by, m.home.z + MESH.half - by);
}

export function stepMesh(b: Boss, dt: number, ctx: BossContext): MeshOut {
  const m = b.mesh!, out: MeshOut = { shots: [], cues: [], hurt: null, drag: null };
  const f = ctx.feet, cue = (what: MeshCue, at: Vec3 = { ...b.pos }) => out.cues.push({ what, at });
  m.clock += dt;
  const sheetAt = (x: number, z: number) => meshFloor(b, x, z) ?? m.slabY;

  if (b.mode === 'dying') {
    if (b.t >= MESH.dyingTime) { b.mode = 'dead'; b.t = 0; }
    return out;
  }
  if (b.mode === 'intro') {
    if (!m.cinematic) {
      m.swell = Math.min(1, b.t);
      b.pos.y = sheetAt(b.pos.x, b.pos.z);
      b.introFill = clamp(b.t / (MESH.introTime - 0.4), 0, 1);
      if (b.t >= MESH.introTime) { b.mode = 'idle'; b.t = 0; to(b, 'stalk'); }
      return out;
    }
    const C = MESH.cine, was = b.t - dt;
    m.swell = smooth(b.t / C.rise);
    b.pos.y = sheetAt(b.pos.x, b.pos.z) - 3.4 * smooth((b.t - C.sink) / (C.end - C.sink));
    if (b.t >= C.rise && was < C.rise) cue('up');
    if (b.t >= C.shapes && b.t < C.talk) {
      const k = Math.floor((b.t - C.shapes) / C.every);
      const form = FORMS[Math.min(k, 5)];
      if (m.form !== form && k < 6) { m.form = form; cue('shape'); }
    } else m.form = 'bare';
    b.introFill = clamp((b.t - C.talk) / 1.6, 0, 1);
    if (b.t >= C.end) { b.mode = 'idle'; b.t = 0; b.introFill = 1; to(b, 'stalk'); }
    return out;
  }
  if (!alive(b)) return out;
  m.t += dt;

  for (const r of m.rings) {
    r.t += dt;
    const rad = r.t * r.speed, d = Math.hypot(f.x - r.x, f.z - r.z), y = m.act === 1 ? sheetAt(f.x, f.z) : r.y;
    if (!r.hit && Math.abs(d - rad) < MESH.vertex.thick && f.y < y + MESH.vertex.height) {
      r.hit = true;
      out.hurt = { damage: MESH.vertex.damage, from: { x: r.x, y, z: r.z } };
    }
  }
  m.rings = m.rings.filter((r) => r.t * r.speed < MESH.vertex.reach + 8);

  // Worn down as far as this act goes: on to the next
  if (m.act === 1 && b.hp <= MESH.floors[0]) {
    m.act = 2;
    m.turns = 0;
    m.rings = [];
    m.line = null;
    to(b, 'gather');
    cue('gather');
  } else if (m.act === 2 && b.hp <= MESH.floors[1]) {
    m.act = 3;
    m.line = null;
    m.lift = 0;
    m.radius = MESH.net.from;
    m.angle = Math.atan2(f.z - m.home.z, f.x - m.home.x) + Math.PI;
    to(b, 'close');
    cue('net', meshCentre(b));
  } else if (m.act === 3 && b.hp <= MESH.floors[2 + m.pulls]) {
    m.pulls++;
    m.radius = Math.min(MESH.net.from, m.radius + MESH.net.back);
    cue('pull', { ...m.loose });
    m.angle += Math.PI * 0.8;
    m.needles = [];
    m.nextNeedle = 1.2;
    m.t = 0;
  }

  if (m.act === 1) actOne(b, dt, ctx, out, cue, sheetAt);
  else if (m.act === 2) actTwo(b, dt, ctx, out, cue);
  else actThree(b, dt, ctx, out, cue);
  return out;
}

type Cue = (what: MeshCue, at?: Vec3) => void;

function actOne(b: Boss, dt: number, ctx: BossContext, out: MeshOut, cue: Cue, sheetAt: (x: number, z: number) => number): void {
  const m = b.mesh!, U = MESH.under, f = ctx.feet;
  const dx = f.x - b.pos.x, dz = f.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
  m.swell += ((m.what === 'drain' ? 0 : 1) - m.swell) * Math.min(1, dt * 4);
  switch (m.what) {
    case 'stalk': {
      // Round you, closing
      const a = Math.atan2(-dz, -dx) + 0.6, r = Math.max(0, 7 - m.t * 5);
      const tx = f.x + Math.cos(a) * r - b.pos.x, tz = f.z + Math.sin(a) * r - b.pos.z, l = Math.hypot(tx, tz) || 1, v = Math.min(l, U.speed * dt);
      b.pos.x += (tx / l) * v;
      b.pos.z += (tz / l) * v;
      b.yaw = facing(b, f);
      if (m.t > pace(b, U.stalk)) {
        if (m.turns % 4 === 3) { to(b, 'drain'); m.turns++; cue('drain', { ...m.home }); }
        else if (d < 3 || m.t > 3) { to(b, 'mark'); cue('mark'); }
      }
      break;
    }
    case 'mark':
      if (m.t < U.mark - U.hold) {
        const v = Math.min(d, U.speed * dt);
        b.pos.x += (dx / d) * v;
        b.pos.z += (dz / d) * v;
      }
      if (m.t > U.mark) {
        to(b, 'up');
        m.form = m.turns < 3 ? FIRST[m.turns] : FIRST[Math.floor(ctx.rng() * 3) % 3];
        if (m.turns >= 3 && m.form === m.wasForm) m.form = FIRST[(FIRST.indexOf(m.form as MeshForm) + 1) % 3];
        m.wasForm = m.form;
        m.turns++;
        cue('up');
        if (d < U.r && f.y < sheetAt(f.x, f.z) + 2) out.hurt = { damage: U.damage, from: { ...b.pos }, throw: U.throw };
      }
      break;
    case 'up':
      b.yaw = facing(b, f);
      if (m.t > U.up) {
        to(b, m.form as MeshDo);
        m.shots = 0;
        cue(m.form === 'vertex' ? 'thorns' : m.form === 'edge' ? 'line' : 'look');
        m.line = null;
      }
      break;
    case 'vertex': {
      // Up it hops, and down: a ring of thorns goes out over the sheet
      const V = MESH.vertex, again = meshWorn(b) > 0.5 ? 2 : 1;
      m.lift = Math.sin(Math.min(1, m.t / V.rise) * Math.PI) * 3;
      if (m.t > V.rise) {
        m.lift = 0;
        m.rings.push({ x: b.pos.x, z: b.pos.z, t: 0, hit: false, y: m.floorY, speed: V.speed });
        cue('land');
        m.shots++;
        if (m.shots >= again) { to(b, 'stand'); cue('stuck'); } else m.t = 0;
      }
      break;
    }
    case 'edge': {
      const E = MESH.edge;
      if (!m.line || m.t < E.aim * 0.6) {
        const dir = { x: dx / d, z: dz / d };
        m.line = { from: { ...b.pos }, dir, length: Math.min(toWall(m, b.pos, dir) - 1.5, d + 7) };
        b.yaw = facing(b, f);
      }
      if (m.t > E.aim) {
        const was = m.shots;
        if (was === 0) { m.shots = 1; cue('lunge'); }
        const s = (m.t - E.aim) * E.speed, L = m.line;
        b.pos.x = L.from.x + L.dir.x * Math.min(s, L.length);
        b.pos.z = L.from.z + L.dir.z * Math.min(s, L.length);
        if (!m.struck && Math.hypot(f.x - b.pos.x, f.z - b.pos.z) < E.r && f.y < b.pos.y + 1.6) {
          m.struck = true;
          out.hurt = { damage: E.damage, from: { ...L.from } };
        }
        if (s >= L.length) { m.line = null; to(b, 'stand'); cue('stuck'); }
      }
      break;
    }
    case 'ray': {
      const R = MESH.ray;
      b.yaw = facing(b, f);
      const n = R.shots + (meshWorn(b) > 0.5 ? 2 : 0);
      if (m.t > R.aim + m.shots * R.every) {
        const from = { x: b.pos.x, y: b.pos.y + 2.2, z: b.pos.z }, c = ctx.chest, l = Math.hypot(c.x - from.x, c.y - from.y, c.z - from.z) || 1;
        out.shots.push({ pos: from, vel: { x: ((c.x - from.x) / l) * R.speed, y: ((c.y - from.y) / l) * R.speed, z: ((c.z - from.z) / l) * R.speed }, damage: R.damage, life: 4, look: 'orb' });
        m.shots++;
        cue('shot', from);
        if (m.shots >= n) { to(b, 'stand'); cue('stuck'); }
      }
      break;
    }
    case 'stand':
      if (m.t > U.open) { to(b, 'down'); cue('under'); }
      break;
    case 'down':
      if (m.t > U.down) to(b, 'stalk');
      break;
    case 'drain': {
      // The plughole: drags you in, faster the nearer; in it, and it spits you out
      const D = MESH.drain, k = drainK(m), hx = m.home.x - f.x, hz = m.home.z - f.z, l = Math.hypot(hx, hz) || 1;
      b.pos.x = m.home.x;
      b.pos.z = m.home.z;
      if (k > 0 && ctx.grounded) {
        const v = D.pull * k * (0.55 + 0.45 * smooth((16 - l) / 10));
        out.drag = { x: (hx / l) * Math.min(v, l / dt), z: (hz / l) * Math.min(v, l / dt) };
      }
      if (k > 0.8 && !m.struck && l < D.maw && f.y < m.floorY - D.deep * 0.5) {
        m.struck = true;
        out.hurt = { damage: D.damage, from: null, throw: D.throw };
        cue('maw', { ...m.home, y: f.y });
      }
      if (m.t > D.time) to(b, 'stalk');
      break;
    }
  }
  const under = m.what === 'stalk' || m.what === 'mark' ? 1 : m.what === 'down' ? Math.min(1, m.t / U.down) : m.what === 'up' ? 1 - Math.min(1, m.t / U.up) : 0;
  if (m.what !== 'vertex') m.lift = 0;
  keepIn(m, b.pos, 2);
  b.pos.y = sheetAt(b.pos.x, b.pos.z) - 3.4 * under + m.lift;
}

function actTwo(b: Boss, dt: number, ctx: BossContext, out: MeshOut, cue: Cue): void {
  const m = b.mesh!, Y = MESH.you, f = ctx.feet;
  const dx = f.x - b.pos.x, dz = f.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
  const twice = meshWorn(b) > 0.45;
  const rest = () => { to(b, 'tired'); cue('tired', meshCentre(b)); };
  switch (m.what) {
    case 'gather': {
      const was = m.sunk;
      m.sunk = Math.min(1, m.t / (MESH.gather * 0.6));
      m.lift = 0;
      // (over by the far wall, so it doesn't come up through you)
      const tx = m.home.x, tz = f.z > m.home.z ? m.home.z - 11 : m.home.z + 11;
      b.pos.x += (tx - b.pos.x) * Math.min(1, dt * 2.5);
      b.pos.z += (tz - b.pos.z) * Math.min(1, dt * 2.5);
      b.pos.y = m.slabY;
      b.yaw = facing(b, f);
      m.form = 'bare';
      if (was < 1 && m.sunk >= 1) cue('stands', meshCentre(b));
      if (m.t > MESH.gather) to(b, 'idle');
      break;
    }
    case 'idle': {
      turnTo(b, facing(b, f), Y.turn * dt);
      if (d > Y.near) {
        b.pos.x += (dx / d) * Y.walk * dt;
        b.pos.z += (dz / d) * Y.walk * dt;
        if (Math.floor(m.t / 0.7) !== Math.floor((m.t - dt) / 0.7)) cue('step');
      }
      if (m.t > pace(b, Y.idle)) {
        // Its buster, its boots, its blade, in that order the first time round
        const order: MeshDo[] = ['aim', 'leap', 'sweep'];
        let n = m.turns < 3 ? m.turns : Math.floor(ctx.rng() * 3) % 3;
        if (m.turns >= 3 && n === m.wasMove) n = (n + 1) % 3;
        m.wasMove = n;
        m.turns++;
        m.again = 0;
        to(b, order[n]);
        cue(n === 0 ? 'aim' : n === 1 ? 'crouch' : 'raise', meshCentre(b));
      }
      break;
    }
    case 'aim': {
      if (m.t < Y.aim - Y.lock) {
        turnTo(b, facing(b, f), Y.turn * 2 * dt);
        const from = { ...muzzle(b), y: m.slabY }, l = Math.hypot(f.x - from.x, f.z - from.z) || 1, dir = { x: (f.x - from.x) / l, z: (f.z - from.z) / l };
        m.line = { from, dir, length: toWall(m, from, dir) };
      }
      if (m.t > Y.aim) { to(b, 'fire'); cue('beam', muzzle(b)); }
      break;
    }
    case 'fire': {
      const L = m.line!;
      if (!m.struck && m.t < Y.beam && segmentOff(L.from, L.dir, L.length, f) < Y.lane && f.y < m.slabY + 3.5) {
        m.struck = true;
        out.hurt = { damage: Y.laneDamage, from: { ...L.from } };
      }
      if (m.t > Y.beam + 0.15) {
        m.line = null;
        if (twice && m.again === 0) { m.again = 1; to(b, 'aim'); m.t = 0.45; cue('aim', meshCentre(b)); } else rest();
      }
      break;
    }
    case 'leap': {
      const t = m.t - Y.crouch;
      if (t < 0) { turnTo(b, facing(b, f), Y.turn * 2 * dt); break; }
      if (!m.leap) m.leap = { from: { ...b.pos }, to: { ...f } };
      const k = Math.min(1, t / Y.air), L = m.leap;
      if (k < Y.settle) { L.to = { x: f.x, y: m.slabY, z: f.z }; keepIn(m, L.to, 2.5); }
      const e = smooth(k / 0.92);
      b.pos.x = L.from.x + (L.to.x - L.from.x) * e;
      b.pos.z = L.from.z + (L.to.z - L.from.z) * e;
      m.lift = Math.sin(k * Math.PI) * 8.5;
      if (k >= 1) {
        m.lift = 0;
        b.pos = { x: L.to.x, y: m.slabY, z: L.to.z };
        if (Math.hypot(f.x - L.to.x, f.z - L.to.z) < Y.land && f.y < m.slabY + 2) out.hurt = { damage: Y.landDamage, from: { ...L.to } };
        m.rings.push({ x: L.to.x, z: L.to.z, t: 0.12, hit: false, y: m.slabY, speed: 13 });
        cue('land');
        m.leap = null;
        if (twice && m.again === 0) { m.again = 1; to(b, 'leap'); } else rest();
      }
      break;
    }
    case 'sweep': {
      if (m.t < Y.raise) { turnTo(b, facing(b, f), Y.turn * 1.5 * dt); m.blade = Y.arc / 2; break; }
      if (m.t - dt < Y.raise) cue('sweep', meshCentre(b));
      const was = m.blade, k = Math.min(1, (m.t - Y.raise) / Y.sweep), dir = m.again === 1 ? -1 : 1;
      m.blade = dir * (Y.arc / 2 - Y.arc * k);
      // Where you are, off its front (+: to its left)
      let a = Math.atan2(-dx, -dz) - b.yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (!m.struck && k > 0 && (a - was) * (a - m.blade) <= 0 && d < Y.reach && f.y < m.slabY + Y.low) {
        m.struck = true;
        out.hurt = { damage: Y.sweepDamage, from: { ...b.pos } };
      }
      if (k >= 1) {
        if (twice && m.again === 0) { m.again = 1; to(b, 'sweep'); m.t = 0.35; m.blade = -Y.arc / 2; cue('raise', meshCentre(b)); } else rest();
      }
      break;
    }
    case 'tired':
      if (m.t > pace(b, Y.tired)) to(b, 'idle');
      break;
  }
  if (m.what !== 'leap') m.lift = 0;
  keepIn(m, b.pos, 2);
  b.pos.y = m.slabY + m.lift;
}

function actThree(b: Boss, dt: number, ctx: BossContext, out: MeshOut, cue: Cue): void {
  const m = b.mesh!, N = MESH.net, f = ctx.feet;
  if (m.what === 'close') {
    const k = smooth(m.t / MESH.close), c = { x: b.pos.x, y: b.pos.y + MESH.you.height * MESH.you.chest, z: b.pos.z };
    const r = m.radius * 0.5, to3 = { x: m.home.x + Math.cos(m.angle) * r, y: m.slabY + N.high, z: m.home.z + Math.sin(m.angle) * r };
    m.loose = { x: c.x + (to3.x - c.x) * k, y: c.y + (to3.y - c.y) * k + Math.sin(k * Math.PI) * 2, z: c.z + (to3.z - c.z) * k };
    if (m.t > MESH.close) { to(b, 'net'); cue('closed', { ...m.loose }); m.nextNeedle = 0.6; }
    return;
  }
  // In it comes, stitching
  if (m.t > 0.8) m.radius = Math.max(N.to, m.radius - N.speed * dt);
  const wild = m.t < N.whip;
  m.angle += dt * (wild ? 1.5 : 0.42);
  const r = Math.max(3.4, m.radius * 0.52), q = { x: m.home.x + Math.cos(m.angle) * r, y: m.slabY + N.high + (wild ? 3 : 0) + Math.sin(m.clock * 1.7) * 0.5, z: m.home.z + Math.sin(m.angle) * r };
  const e = Math.min(1, dt * 3);
  m.loose = { x: m.loose.x + (q.x - m.loose.x) * e, y: m.loose.y + (q.y - m.loose.y) * e, z: m.loose.z + (q.z - m.loose.z) * e };
  const hx = m.home.x - f.x, hz = m.home.z - f.z, d = Math.hypot(hx, hz) || 1;
  if (d > m.radius - 0.4) {
    // Up against it: it shoves you in, and it's sharp
    out.drag = { x: (hx / d) * 9, z: (hz / d) * 9 };
    if (d > m.radius) out.hurt = { damage: N.damage, from: { x: f.x - (hx / d) * 2, y: f.y, z: f.z - (hz / d) * 2 } };
  }
  m.nextNeedle -= dt;
  if (m.nextNeedle <= 0) {
    m.nextNeedle = N.every[0] + (N.every[1] - N.every[0]) * (m.pulls / 2);
    m.needles.push({ x: f.x, z: f.z, t: 0, hit: false });
    cue('needle', { x: f.x, y: m.slabY, z: f.z });
  }
  for (const n of m.needles) {
    const was = n.t;
    n.t += dt;
    if (was < N.warn && n.t >= N.warn) {
      cue('stitch', { x: n.x, y: m.slabY, z: n.z });
      if (Math.hypot(f.x - n.x, f.z - n.z) < N.r && f.y < m.slabY + 2.5) { n.hit = true; out.hurt = { damage: N.needle, from: null }; }
    }
  }
  m.needles = m.needles.filter((n) => n.t < N.warn + 1.2);
}
