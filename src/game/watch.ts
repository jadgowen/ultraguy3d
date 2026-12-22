// Being seen (Mission 4, RAY's tower). Its light is its sight: stand in it with nothing between you and the lens
// and you're being seen, and a gauge fills (quicker the nearer you are); out of it, it drains. Full, and RAY has
// you: a shot straight down the light, and every machine asleep nearby wakes. What the light comes from:
//  - lamps: up on masts, columns and ceilings, swinging to and fro or going all the way round. Armoured: you don't
//    shoot them out. But some rooms have a fuse, and that puts its lamps out a while.
//  - watchers: lanterns that patrol, looking where they're going. Their fronts are shuttered (shots glance off,
//    and tell it where you are); from behind, one good hit. Half seen, or hearing you fire, one turns to look.
//  - the great eye at the top of the shaft: shut, then ticking, then wide open: whatever isn't in shadow, it sees.
//  - one beam that isn't looking at anything: RAY's own light, bounced round a room off mirrors you can turn (shoot
//    one). It burns. Get it to its cell and the way out opens.
// Pure logic: src/game/sim.ts steps it, src/render/lighthouse.ts draws it.
import type { Box, Vec3 } from './collision';

/** What the sim answers about the line from one point to another: clear, or where it's stopped (and by what cover,
 *  if a shot would break it). */
export type Sight = { clear: true } | { clear: false; at: Vec3; group?: string };

export const WATCH = {
  /** The gauge (0..1): how fast it fills (a second) right under a light, and at the far end of it. */
  fill: [2.9, 1.7],
  /** Out of the light: a moment's grace, then it drains this fast. */
  hold: 0.5,
  drain: 0.4,
  /** Past this you're half seen (a warning; watchers turn to look). */
  half: 0.45,
  /** Full: the shot, then this long before anything can see you again. */
  damage: 6,
  wait: 2.0,
  /** Machines asleep this near wake (and no further up or down than `floor`). */
  alarm: 24,
  floor: 7,
  /** Lights further off than this don't matter (and aren't stepped or drawn). */
  near: 46,
  watcher: {
    hp: 2, radius: 0.75, eye: 1.5, speed: 1.9, reach: 9, half: 0.4, turn: 2.4, pause: 1.1,
    /** Looking into something: this long; it hears you fire this near. */
    stare: 2.4, hear: 9,
    /** Its shutter: hits from within this of the way it faces glance off. */
    front: 1.25,
  },
  fuse: { radius: 0.55, out: 14 },
  /** The great eye: shut, ticking (three ticks), open; how fast it fills the gauge. */
  eye: { every: 6.0, warn: 1.9, open: 1.3, fill: 3.0 },
  /** The burning beam: how thick, and what it does. */
  beam: { radius: 0.22, damage: 3, length: 60, mirror: 0.95 },
};

export interface LampSpec {
  /** Its lens (or the column it's on: then `arm` is how far out the lens is). */
  at: Vec3;
  arm?: number;
  /** The way the middle of its swing points (0: -z), how wide it swings (none: right round), how fast (rad/s). */
  yaw: number;
  arc?: number;
  turn: number;
  /** How far out its light lands, how high that is, and how wide it is (half its angle). */
  reach: number;
  ground: number;
  half: number;
  phase?: number;
  /** The fuse that puts it out. */
  fuse?: number;
  /** What it hangs from, for drawing. */
  on: 'mast' | 'column' | 'ceiling' | 'blimp';
}
export interface WatcherSpec { path: Vec3[] }
export interface MirrorSpec { at: Vec3; /** '/' (0) or '\' (1), from above. */ turn: 0 | 1 }
export interface BeamSpec { from: Vec3; dir: { x: number; z: number }; mirrors: MirrorSpec[]; cell: Vec3; gate: string }
export interface WatchSpec {
  lamps: LampSpec[];
  watchers: WatcherSpec[];
  fuses: Vec3[];
  /** The great eye, and the shaft it sees down. */
  eye?: { at: Vec3; shaft: Box };
  beam?: BeamSpec;
}

export interface Cone { lens: Vec3; /** Which way (a unit vector). */ axis: Vec3; half: number; length: number }
export interface Watcher { spec: WatcherSpec; pos: Vec3; yaw: number; leg: number; dirn: 1 | -1; pause: number; hp: number; alive: boolean; /** Looking into something: where, how much longer. */ stare: number; at: Vec3 | null; flash: number }
export interface SeenState {
  spec: WatchSpec;
  t: number;
  /** How seen you are, 0..1; seconds since the light was last on you; seconds till anything can see you. */
  seen: number;
  since: number;
  wait: number;
  lit: boolean;
  warned: boolean;
  /** Where the light on you is coming from. */
  by: Vec3 | null;
  lamps: { yaw: number; cone: Cone }[];
  watchers: Watcher[];
  /** Each fuse: seconds its lamps are still out. */
  fuses: number[];
  eye: { t: number; state: 'shut' | 'warn' | 'open'; ticks: number } | null;
  beam: { turns: (0 | 1)[]; segs: { a: Vec3; b: Vec3 }[]; open: boolean } | null;
  /** Caught since your last checkpoint. */
  caught: boolean;
}
export interface SeenOut {
  /** Half seen; lost you again; got you (from where). */
  warned: boolean;
  lost: boolean;
  caught: Vec3 | null;
  eye: 'warn' | 'tick' | 'open' | 'shut' | null;
  /** Watchers that turned to look; that the beam burnt; the beam on you; its cell lit. */
  heard: Vec3[];
  burnt: Vec3[];
  burn: Vec3 | null;
  opened: boolean;
  relit: number[];
}
export interface SeenContext {
  chest: Vec3;
  feet: Vec3;
  body: Box;
  firing: boolean;
  /** Is there a clear line between these? (And where it's stopped, if not.) */
  sight: (a: Vec3, b: Vec3) => Sight;
}

const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = (a: Vec3) => Math.hypot(a.x, a.y, a.z);
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** A cone of light from a lens, its middle through `to`; it goes on a little past it. */
export function coneTo(lens: Vec3, to: Vec3, half: number, on = 1.3): Cone {
  const d = sub(to, lens), l = len(d) || 1;
  return { lens, axis: { x: d.x / l, y: d.y / l, z: d.z / l }, half, length: l * on };
}
/** Is this in the cone (never mind what's in the way)? */
export function inCone(c: Cone, at: Vec3): boolean {
  const d = sub(at, c.lens), l = len(d);
  return l < c.length && (d.x * c.axis.x + d.y * c.axis.y + d.z * c.axis.z) / (l || 1) > Math.cos(c.half);
}

export function lampCone(s: LampSpec, yaw: number): Cone {
  const f = { x: -Math.sin(yaw), z: -Math.cos(yaw) }, arm = s.arm ?? 0;
  const lens = { x: s.at.x + f.x * arm, y: s.at.y, z: s.at.z + f.z * arm };
  return coneTo(lens, { x: s.at.x + f.x * s.reach, y: s.ground, z: s.at.z + f.z * s.reach }, s.half);
}
/** Where a lamp points at this time. */
export const lampYaw = (s: LampSpec, t: number): number => {
  const k = t * s.turn + (s.phase ?? 0);
  return s.arc === undefined ? s.yaw + k : s.yaw + Math.sin((k * 2) / s.arc) * (s.arc / 2);
};
export const watcherEye = (w: Watcher): Vec3 => ({ x: w.pos.x - Math.sin(w.yaw) * 0.5, y: w.pos.y + WATCH.watcher.eye, z: w.pos.z - Math.cos(w.yaw) * 0.5 });
export function watcherCone(w: Watcher): Cone {
  const e = watcherEye(w), r = WATCH.watcher.reach;
  return coneTo(e, { x: e.x - Math.sin(w.yaw) * r, y: w.pos.y + 0.4, z: e.z - Math.cos(w.yaw) * r }, WATCH.watcher.half, 1.05);
}

export function createSeen(spec: WatchSpec, was?: SeenState | null): SeenState {
  const w: SeenState = {
    spec, t: was?.t ?? 0, seen: 0, since: 9, wait: 1, lit: false, warned: false, by: null, caught: false,
    lamps: spec.lamps.map((s) => ({ yaw: s.yaw, cone: lampCone(s, s.yaw) })),
    watchers: spec.watchers.map((s) => ({ spec: s, pos: { ...s.path[0] }, yaw: Math.atan2(s.path[0].x - s.path[1].x, s.path[0].z - s.path[1].z), leg: 1, dirn: 1, pause: 0, hp: WATCH.watcher.hp, alive: true, stare: 0, at: null, flash: 0 })),
    fuses: spec.fuses.map(() => 0),
    eye: spec.eye ? { t: 0, state: 'shut', ticks: 0 } : null,
    // (The beam's cell stays lit once it's lit)
    beam: spec.beam ? (was?.beam?.open ? was.beam : { turns: spec.beam.mirrors.map((m) => m.turn), segs: [], open: false }) : null,
  };
  return w;
}

const lampOut = (w: SeenState, i: number): boolean => {
  const f = w.spec.lamps[i].fuse;
  return f !== undefined && w.fuses[f] > 0;
};
/** Every light there is near here, for whoever draws them. */
export function lights(w: SeenState, near: Vec3): { cone: Cone; watcher: Watcher | null; i: number }[] {
  const out: { cone: Cone; watcher: Watcher | null; i: number }[] = [];
  w.lamps.forEach((l, i) => { if (!lampOut(w, i) && len(sub(l.cone.lens, near)) < WATCH.near) out.push({ cone: l.cone, watcher: null, i }); });
  w.watchers.forEach((k, i) => { if (k.alive && len(sub(k.pos, near)) < WATCH.near) out.push({ cone: watcherCone(k), watcher: k, i }); });
  return out;
}

/** The beam's way round the room, off its mirrors: its segments, and whether it gets to its cell. */
export function traceBeam(s: BeamSpec, turns: readonly (0 | 1)[], sight: SeenContext['sight']): { segs: { a: Vec3; b: Vec3 }[]; home: boolean } {
  const segs: { a: Vec3; b: Vec3 }[] = [];
  let at = { ...s.from }, d = { ...s.dir }, last = -1;
  for (let n = 0; n < 12; n++) {
    // What's next along it: a mirror, the cell, or a wall
    let best: number = WATCH.beam.length, hit = -2;
    const on = (q: Vec3, r: number) => {
      const dx = q.x - at.x, dz = q.z - at.z, a = dx * d.x + dz * d.z;
      return Math.abs(dx * d.z - dz * d.x) < r && a > 0.05 ? a : Infinity;
    };
    s.mirrors.forEach((m, i) => { const a = i === last ? Infinity : on(m.at, 0.5); if (a < best) { best = a; hit = i; } });
    const c = on(s.cell, 0.6);
    if (c < best) { best = c; hit = -1; }
    const to = { x: at.x + d.x * best, y: at.y, z: at.z + d.z * best };
    const clear = sight(at, to);
    segs.push({ a: at, b: clear.clear ? to : clear.at });
    if (!clear.clear || hit === -2) return { segs, home: false };
    if (hit === -1) return { segs, home: true };
    d = turns[hit] === 0 ? { x: -d.z, z: -d.x } : { x: d.z, z: d.x };
    at = to;
    last = hit;
  }
  return { segs, home: false };
}
export function turnMirror(w: SeenState, i: number): boolean {
  if (!w.beam || w.beam.open) return false;
  w.beam.turns[i] = w.beam.turns[i] ? 0 : 1;
  return true;
}

/** A watcher's hit, by you at `from`: its shutter takes it in front (and it looks); from behind, it breaks. */
export function hitWatcher(k: Watcher, damage: number, from: Vec3): 'glanced' | 'hit' | 'broke' {
  const off = Math.abs(angle(Math.atan2(k.pos.x - from.x, k.pos.z - from.z) - k.yaw));
  k.stare = WATCH.watcher.stare;
  k.at = { ...from };
  if (off < WATCH.watcher.front) return 'glanced';
  k.hp -= damage;
  k.flash = 0.15;
  if (k.hp > 0) return 'hit';
  k.alive = false;
  return 'broke';
}

function turnTo(k: Watcher, to: Vec3, dt: number): boolean {
  const d = angle(Math.atan2(k.pos.x - to.x, k.pos.z - to.z) - k.yaw), s = WATCH.watcher.turn * dt;
  k.yaw = angle(k.yaw + Math.max(-s, Math.min(s, d)));
  return Math.abs(d) < 0.12;
}
/** Its round: to the end, a look about, and back. */
export function patrol(k: Watcher, dt: number): void {
  const W = WATCH.watcher, to = k.spec.path[k.leg];
  if (k.pause > 0) { k.pause -= dt; turnTo(k, to, dt); return; }
  if (!turnTo(k, to, dt)) return;
  const dx = to.x - k.pos.x, dz = to.z - k.pos.z, d = Math.hypot(dx, dz), s = W.speed * dt;
  if (d > s) { k.pos.x += (dx / d) * s; k.pos.z += (dz / d) * s; return; }
  k.pos = { ...to };
  k.pause = W.pause;
  if (k.leg + k.dirn < 0 || k.leg + k.dirn >= k.spec.path.length) k.dirn = k.dirn === 1 ? -1 : 1;
  k.leg += k.dirn;
}
function stepWatcher(k: Watcher, dt: number, w: SeenState, ctx: SeenContext, out: SeenOut): void {
  const W = WATCH.watcher;
  k.flash = Math.max(0, k.flash - dt);
  const e = watcherEye(k);
  const near = Math.hypot(ctx.feet.x - k.pos.x, ctx.feet.z - k.pos.z) < W.hear && Math.abs(ctx.feet.y - k.pos.y) < 3;
  if (near && w.wait <= 0 && ((ctx.firing && ctx.sight(e, ctx.chest).clear) || (w.warned && w.lit && inCone(watcherCone(k), ctx.chest)))) {
    if (k.stare <= 0) out.heard.push({ ...e });
    k.stare = W.stare;
    k.at = { ...ctx.feet };
  }
  if (k.stare > 0) {
    k.stare -= dt;
    if (k.at) turnTo(k, k.at, dt);
    return;
  }
  patrol(k, dt);
}

export const emptySeenOut = (): SeenOut => ({ warned: false, lost: false, caught: null, eye: null, heard: [], burnt: [], burn: null, opened: false, relit: [] });

/** One step of it all. */
export function stepSeen(w: SeenState, dt: number, ctx: SeenContext): SeenOut {
  const out = emptySeenOut(), near = (q: Vec3) => len(sub(q, ctx.feet)) < WATCH.near;
  w.t += dt;
  w.wait = Math.max(0, w.wait - dt);
  w.fuses.forEach((t, i) => { if (t > 0) { w.fuses[i] = Math.max(0, t - dt); if (w.fuses[i] === 0) out.relit.push(i); } });
  // The brightest light on you, 0..1 (how near its lens you are)
  let light = 0, from: Vec3 | null = null, rate = 0;
  const shine = (c: Cone) => {
    if (!inCone(c, ctx.chest) || !ctx.sight(c.lens, ctx.chest).clear) return;
    const k = WATCH.fill[0] + (WATCH.fill[1] - WATCH.fill[0]) * Math.min(1, len(sub(ctx.chest, c.lens)) / c.length);
    if (k > rate) { rate = k; light = 1; from = c.lens; }
  };
  w.lamps.forEach((l, i) => {
    const s = w.spec.lamps[i];
    if (!near(s.at)) return;
    l.yaw = lampYaw(s, w.t);
    l.cone = lampCone(s, l.yaw);
    if (!lampOut(w, i)) shine(l.cone);
  });
  for (const k of w.watchers) if (k.alive && near(k.pos)) { stepWatcher(k, dt, w, ctx, out); shine(watcherCone(k)); }
  // The great eye, while you're in its shaft
  const E = w.spec.eye, e = w.eye;
  if (E && e) {
    const b = E.shaft, p = ctx.feet;
    const inside = p.x > b.min.x && p.x < b.max.x && p.y > b.min.y && p.y < b.max.y && p.z > b.min.z && p.z < b.max.z;
    const C = WATCH.eye;
    if (!inside) { e.t = 0; e.state = 'shut'; e.ticks = 0; }
    else {
      e.t += dt;
      const shut = C.every - C.warn - C.open;
      if (e.state === 'shut' && e.t >= shut) { e.state = 'warn'; e.t = 0; e.ticks = 1; out.eye = 'warn'; }
      else if (e.state === 'warn') {
        if (e.t >= C.warn) { e.state = 'open'; e.t = 0; out.eye = 'open'; }
        else if (e.t >= (C.warn / 3) * e.ticks) { e.ticks++; out.eye = 'tick'; }
      } else if (e.state === 'open' && e.t >= C.open) { e.state = 'shut'; e.t = 0; out.eye = 'shut'; }
      if (e.state === 'open' && ctx.sight(E.at, ctx.chest).clear) { rate = C.fill; light = 1; from = E.at; }
    }
  }
  // The burning beam
  const B = w.spec.beam, m = w.beam;
  if (B && m && near(B.cell)) {
    const r = traceBeam(B, m.turns, ctx.sight);
    m.segs = r.segs;
    if (r.home && !m.open) { m.open = true; out.opened = true; }
    for (const s of r.segs) {
      const lo = (a: 'x' | 'z') => Math.min(s.a[a], s.b[a]) - WATCH.beam.radius, hi = (a: 'x' | 'z') => Math.max(s.a[a], s.b[a]) + WATCH.beam.radius;
      const c = ctx.body;
      if (c.max.x > lo('x') && c.min.x < hi('x') && c.max.z > lo('z') && c.min.z < hi('z') && c.min.y < s.a.y + 0.12 && c.max.y > s.a.y - 0.12) out.burn = { x: ctx.chest.x, y: s.a.y, z: ctx.chest.z };
      for (const k of w.watchers) if (k.alive && k.pos.x + 0.4 > lo('x') && k.pos.x - 0.4 < hi('x') && k.pos.z + 0.4 > lo('z') && k.pos.z - 0.4 < hi('z') && Math.abs(k.pos.y - s.a.y) < 2) { k.alive = false; out.burnt.push(watcherEye(k)); }
    }
  }
  // The gauge
  w.lit = light > 0 && w.wait <= 0;
  if (w.lit) {
    w.by = from;
    w.since = 0;
    w.seen = Math.min(1, w.seen + rate * dt);
    if (w.seen >= WATCH.half && !w.warned) { w.warned = true; out.warned = true; }
    if (w.seen >= 1) {
      out.caught = from;
      w.seen = 0;
      w.wait = WATCH.wait;
      w.warned = false;
      w.lit = false;
      w.caught = true;
      for (const k of w.watchers) k.stare = Math.min(k.stare, 0.6); // (it's had its shot; back to its round)
    }
  } else {
    w.since += dt;
    if (w.since > WATCH.hold) w.seen = Math.max(0, w.seen - WATCH.drain * dt);
    if (w.warned && w.seen < 0.1) { w.warned = false; out.lost = true; }
  }
  return out;
}

// --- Things that move, that you stand on or hide behind ---

/** A few boxes on a track: there, a wait, back, a wait. */
export interface MoverSpec {
  boxes: Box[]; by: Vec3; time: number; wait: number; phase?: number;
  /** A ferry: it goes when you step on it (after `wait`), and comes back for you when you're off it and away. */
  ferry?: boolean;
}
/** How far along its track a mover is (0..1) at this time. */
export function moverAt(m: MoverSpec, t: number): number {
  const all = 2 * (m.time + m.wait), k = (((t + (m.phase ?? 0)) % all) + all) % all;
  const ease = (x: number) => x * x * (3 - 2 * x);
  if (k < m.wait) return 0;
  if (k < m.wait + m.time) return ease((k - m.wait) / m.time);
  if (k < 2 * m.wait + m.time) return 1;
  return 1 - ease((k - 2 * m.wait - m.time) / m.time);
}
