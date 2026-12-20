// CULL's final form: FULL VIEW (Mission 9, docs/boss-polish.md). Beaten the first time, CULL doesn't fall. It
// tears the backface open, pulls in the cores of every lieutenant it built, and unfolds into what it really
// is: the camera, colossal, over the middle of its arena.
//  - The rules turn over. It's always there now, and it's the one looking. Its view comes down on the floor as
//    a frame, a viewfinder, and the frame hunts you round the ring. In it, seen from the lens, its capture
//    fills; full, it's got you (a heavy hit), and it looks away a moment.
//  - Its frame's four edges are lines of light from the lens down to the frame's corners: rails. Catch one
//    (jump at it: its foot comes to you with the frame) and ride it up into the lens. That's the hit: each
//    ride a third of it. On its edge you're out of its view (the one place a camera can't see is its own
//    edge), and its frame holds still while you're on it.
//  - Hit, it's dazed: its edges go out a moment (you fall back to the middle), its frame stops.
//  - It fires down at you from the lens now and then; and it keeps calling up its hollows (src/game/enemies.ts).
//  - Shots glance off it: only a ride up its edge gets to the lens.
//  - Its lieutenants' echoes: every so often it plays one of them back, a glitching ghost of VOLT, EDGE or
//    VERTEX over the ring doing its signature move: VOLT's lightning marks round you (move off them), EDGE's
//    blade sweeping the ring (jump it), VERTEX slamming down on you and its shockwave rolling out (jump that).
//  - Two rides, and it's down to its last: no more edges. It tries to look away, jinking about over the ring,
//    and the finish is a stare: keep your eyes on its lens (look away and it slips back), and it's seen, all
//    of it. That's the end of it.
// Pure logic: cull.ts steps it (once it has risen), the sim rides its rails.
import type { Vec3 } from './collision';
import { FIELD_MIDDLE, VOID } from './cullArena';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import { type Rail, railLength } from './grind';

export const FULL = {
  /** The transformation (a cinematic): it glitches; rises to the lens's height; the lieutenants' cores fly in
   *  (its health fills back up as they do); it unfolds; the lens opens; then it's on. */
  rise: { time: 10.5, up: 1.4, cores: 2.8, coresIn: 6.4, unfold: 6.8, open: 8.8 },
  /** The lens: how high over the arena's floor, how big (shots glance off it). */
  lensY: 15,
  lensRadius: 2.4,
  /** Its frame on the floor: half its width; how fast it hunts you (m/s; then from half health). */
  frame: 2.9,
  hunt: [3.4, 4.6],
  /** The frame turns slowly as it goes (radians a second). */
  spin: 0.35,
  /** In its frame and seen: this long to be captured; out, it drains this many times as fast. */
  capture: 1.15,
  drain: 1.6,
  captureDamage: 8,
  /** Captured: it looks away this long (its frame flies off to the far side of the ring). */
  after: 1.8,
  /** Its edges: their feet this far over the floor, reaching out past the frame's corners this far. */
  foot: 0.9,
  reach: 0.8,
  /** Ride into the lens: this much (a third of it, and a hair), and it's dazed this long (its edges out). */
  ride: 13.4,
  dazed: 2.8,
  /** It fires down from the lens: every so often (then from half health), a few shots, this fast. */
  volleyEvery: [3.4, 2.5],
  volleyCount: [3, 5],
  volleyGap: 0.2,
  shotSpeed: 12,
  shotDamage: 4,
  /** Its hollows: one called up every so often, no more than this many about. */
  summonEvery: [8, 6],
  hollows: 3,
};

/** Its lieutenants' echoes. */
export const ECHO = {
  /** The first one this long after its eye opens; then one every so often (then from half health). */
  first: 7,
  every: [12, 9],
  /** In this order, round and round. */
  kinds: ['volt', 'edge', 'vertex'] as const,
  /** How long each lasts. */
  len: { volt: 4.4, edge: 5.2, vertex: 4.2 },
  damage: 6,
  /** VOLT: rounds of marks (one on you, two round it); each strikes this long after it's marked. A bolt comes
   *  down from above: jumping doesn't help, moving does. */
  volt: { rounds: 3, gap: 1.2, warn: 1.0, radius: 1.5, spread: 2.6 },
  /** EDGE: a blade out from the middle, this long, sweeping the ring once round from behind you. Low: jump it. */
  edge: { warn: 1.2, reach: 15, spin: 1.75, width: 0.5, height: 0.9 },
  /** VERTEX: it slams down where you were (it marks it), and its shockwave rolls out over the ring. Jump it. */
  vertex: { warn: 1.3, slam: 1.6, speed: 8, reach: 16, width: 0.7, height: 0.9 },
  /** Where its ghost hangs: out over the ring from the middle, this high over the floor. */
  ghostOut: 6,
  ghostUp: 7,
};

/** Its finish: the stare. */
export const STARE = {
  /** A ride that leaves it at or under this, and it's down to its last. */
  at: 14,
  /** Seconds of your eyes on its lens to see it, all of it; look away and it slips back this many times slower. */
  time: 6,
  slip: 0.5,
  /** On its lens: within its size (as you see it) and this much more (radians). */
  slack: 0.08,
  /** It jinks: to somewhere new over the ring every so often, this quickly; this far out, this high (+-). */
  jinkEvery: [1.4, 2.2],
  jinkTime: 0.45,
  out: 9,
  up: 3,
};

export type EchoKind = (typeof ECHO.kinds)[number];

export interface Echo {
  kind: EchoKind;
  t: number;
  /** Where its ghost hangs. */
  ghost: Vec3;
  /** VOLT's marks: where, when it was marked, whether it's struck yet. */
  marks: { at: Vec3; t: number; struck: boolean }[];
  rounds: number;
  /** EDGE's blade: its angle round the middle (radians, as atan2(x, z)). */
  blade: number;
  /** VERTEX's slam: where; its shockwave's radius (once it's down). */
  slam: Vec3 | null;
  wave: number;
  /** It's hit you (once an echo, the blade or the wave; VOLT once a round). */
  hit: boolean;
}

export interface FullState {
  /** The lens; where it is till the stare (over the middle). */
  lens: Vec3;
  home: Vec3;
  /** The floor you were last on (for its echoes: what's low). */
  floor: number;
  /** Where its frame is on the floor (its middle), the floor's height there, the frame's turn. */
  aim: Vec3;
  yaw: number;
  /** 0..1: its capture of you. */
  capture: number;
  /** Seconds it's looking away (after a capture). */
  away: number;
  /** Seconds it's dazed (hit: its edges out). */
  dazed: number;
  volleyIn: number;
  fired: number;
  summonIn: number;
  /** Its four edges, lens to frame (rails: they move with it, the same objects). */
  edges: Rail[];
  /** Seconds since it opened its eye (for drawing). */
  time: number;
  /** Its lieutenants' echoes: the one playing; seconds to the next; how many it's played. */
  echo: Echo | null;
  echoIn: number;
  echoes: number;
  /** Down to its last: the stare. 0..1: how much of it you've seen; its health when the stare began; your eyes
   *  on it now. */
  stage: 'rails' | 'stare';
  stare: number;
  stareHp: number;
  held: boolean;
  /** Its jink: from, to, how far through, and seconds to the next. */
  jink: { from: Vec3; to: Vec3; t: number; next: number };
}

export interface FullOut {
  shots: EnemyShot[];
  /** It captured you this step. */
  captured: boolean;
  /** You came into its frame (it starts to fill). */
  framed: boolean;
  /** Hollows to call up, here. */
  summon: Vec3[];
  /** An echo began; VOLT's bolts came down, VERTEX landed (where); you were hit (by what, where). */
  echo: EchoKind | null;
  strikes: Vec3[];
  hurt: { damage: number; at: Vec3 } | null;
  /** The stare: your eyes came onto its lens; went off it; it jinked; it's seen, all of it (it's beaten). */
  held: boolean;
  lost: boolean;
  jinked: boolean;
  seen: boolean;
}

/** What it needs to know each step. */
export interface FullContext {
  feet: Vec3;
  chest: Vec3;
  rng: () => number;
  /** On one of its edges. */
  riding: boolean;
  /** Standing (so where your feet are is the floor). */
  grounded: boolean;
  /** Can the lens see this point? */
  clear: (from: Vec3, to: Vec3) => boolean;
  /** How many of its hollows are about. */
  hollows: number;
  /** At half health or under. */
  half: boolean;
  /** Where you look from, and which way (a unit vector): for the stare. */
  eye?: Vec3;
  look?: Vec3;
}

const pickP = <T,>(half: boolean, pair: readonly T[]) => pair[half ? 1 : 0];

/** The lens, over the middle of the arena. */
export const lensAt = (floorY: number): Vec3 => ({ x: FIELD_MIDDLE.x, y: floorY + FULL.lensY, z: FIELD_MIDDLE.z });

export function createFull(floorY: number, feet: Vec3): FullState {
  const f: FullState = {
    lens: lensAt(floorY),
    home: lensAt(floorY),
    floor: feet.y,
    aim: { x: FIELD_MIDDLE.x, y: VOID.top + VOID.ringLift, z: FIELD_MIDDLE.z - VOID.ringRadius },
    yaw: 0,
    capture: 0,
    away: 1.2,
    dazed: 0,
    volleyIn: 2.5,
    fired: 0,
    summonIn: 3,
    edges: [0, 1, 2, 3].map(() => ({ points: [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }] })),
    time: 0,
    echo: null,
    echoIn: ECHO.first,
    echoes: 0,
    stage: 'rails',
    stare: 0,
    stareHp: 0,
    held: false,
    jink: { from: lensAt(floorY), to: lensAt(floorY), t: 1, next: 0 },
  };
  // It starts looking across the ring from you
  let dx = feet.x - FIELD_MIDDLE.x, dz = feet.z - FIELD_MIDDLE.z, d = Math.hypot(dx, dz);
  if (d < 0.5) [dx, dz, d] = [0, 1, 1]; // (you're right in the middle: it looks off the far side)
  f.aim = { x: FIELD_MIDDLE.x - (dx / d) * VOID.ringRadius, y: VOID.top + VOID.ringLift, z: FIELD_MIDDLE.z - (dz / d) * VOID.ringRadius };
  layEdges(f);
  return f;
}

/** The frame's corners on the floor. */
export function frameCorners(f: FullState): Vec3[] {
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw), h = FULL.frame;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: f.aim.x + (a * c + b * s) * h, y: f.aim.y, z: f.aim.z + (-a * s + b * c) * h }));
}

/** In its frame (on the floor, near its height)? */
export function inFrame(f: FullState, p: Vec3): boolean {
  const dx = p.x - f.aim.x, dz = p.z - f.aim.z;
  const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  return Math.abs(lx) < FULL.frame && Math.abs(lz) < FULL.frame && Math.abs(p.y - f.aim.y) < 3;
}

/** Its edges, laid from the lens down past the frame's corners (moving the same rails, so a rider moves too). */
export function layEdges(f: FullState): void {
  const corners = frameCorners(f);
  corners.forEach((k, i) => {
    const out = { x: k.x - f.aim.x, z: k.z - f.aim.z };
    const l = Math.hypot(out.x, out.z) || 1;
    const foot = { x: k.x + (out.x / l) * FULL.reach, y: f.aim.y + FULL.foot, z: k.z + (out.z / l) * FULL.reach };
    // Up to just short of the lens (you hit it off the top)
    const d = { x: f.lens.x - foot.x, y: f.lens.y - foot.y, z: f.lens.z - foot.z };
    const len = Math.hypot(d.x, d.y, d.z) || 1;
    const stop = Math.max(0, len - FULL.lensRadius * 0.6) / len;
    const top = { x: foot.x + d.x * stop, y: foot.y + d.y * stop, z: foot.z + d.z * stop };
    const r = f.edges[i];
    r.points[0] = foot;
    r.points[1] = top;
  });
}

/** Is this rail one of its edges? */
export const isEdge = (f: FullState | null | undefined, r: Rail | null | undefined): boolean => !!f && !!r && f.edges.includes(r);
/** Ridden to the top of an edge: into the lens. */
export const atLens = (r: Rail, s: number, dir: 1 | -1): boolean => dir > 0 && s >= railLength(r) - 0.5;
/** Its edges are lit (rideable): not while it's dazed. */
export const edgesLit = (f: FullState): boolean => f.dazed <= 0 && f.stage === 'rails';

/** Is your look on its lens (from `eye`, along unit `look`)? */
export function onLens(f: FullState, eye: Vec3, look: Vec3): boolean {
  const dx = f.lens.x - eye.x, dy = f.lens.y - eye.y, dz = f.lens.z - eye.z, d = Math.hypot(dx, dy, dz) || 1;
  const cos = (dx * look.x + dy * look.y + dz * look.z) / d;
  return Math.acos(Math.max(-1, Math.min(1, cos))) < Math.atan(FULL.lensRadius / d) + STARE.slack;
}

/** Down to its last: the stare starts (once it's over being dazed). */
export function startStare(f: FullState, hp: number): void {
  f.stage = 'stare';
  f.stareHp = hp;
  f.stare = 0;
  f.echo = null;
  f.capture = 0;
  f.jink = { from: { ...f.lens }, to: { ...f.lens }, t: 1, next: FULL.dazed + 0.6 };
}

/** The angle of a point round the arena's middle (as atan2(x, z)). */
const around = (p: Vec3) => Math.atan2(p.x - FIELD_MIDDLE.x, p.z - FIELD_MIDDLE.z);
const angleDiff = (a: number, b: number) => {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};

function startEcho(f: FullState, feet: Vec3, rng: () => number): Echo {
  const kind = ECHO.kinds[f.echoes % ECHO.kinds.length];
  f.echoes++;
  // Its ghost: out over the ring on the far side of the middle from you, up high
  const a = around(feet) + Math.PI + (rng() - 0.5) * 1.2;
  const ghost = { x: FIELD_MIDDLE.x + Math.sin(a) * ECHO.ghostOut, y: f.aim.y + ECHO.ghostUp, z: FIELD_MIDDLE.z + Math.cos(a) * ECHO.ghostOut };
  return { kind, t: 0, ghost, marks: [], rounds: 0, blade: around(feet) + Math.PI, slam: kind === 'vertex' ? { x: feet.x, y: f.aim.y, z: feet.z } : null, wave: -1, hit: false };
}

/** An echo, a step on. */
function stepEcho(f: FullState, e: Echo, dt: number, ctx: FullContext, out: FullOut): void {
  const t0 = e.t;
  e.t += dt;
  const floor = f.floor;
  // (low: on your feet, or not far off the floor you were last on)
  const low = (ctx.grounded && !ctx.riding) || ctx.feet.y - floor < (e.kind === 'edge' ? ECHO.edge.height : ECHO.vertex.height);
  const hurt = (at: Vec3) => {
    if (!out.hurt) out.hurt = { damage: ECHO.damage, at };
  };
  if (e.kind === 'volt') {
    const V = ECHO.volt;
    // A round of marks: one where you are, two round it
    while (e.rounds < V.rounds && e.t >= e.rounds * V.gap) {
      const a = ctx.rng() * Math.PI * 2;
      e.marks.push({ at: { x: ctx.feet.x, y: floor, z: ctx.feet.z }, t: e.t, struck: false });
      for (const k of [0, 1]) {
        const b = a + k * Math.PI * 0.9;
        e.marks.push({ at: { x: ctx.feet.x + Math.sin(b) * V.spread, y: floor, z: ctx.feet.z + Math.cos(b) * V.spread }, t: e.t, struck: false });
      }
      e.rounds++;
    }
    // ...and down come the bolts
    for (const m of e.marks) {
      if (m.struck || e.t - m.t < V.warn) continue;
      m.struck = true;
      out.strikes.push({ ...m.at });
      if (Math.hypot(ctx.feet.x - m.at.x, ctx.feet.z - m.at.z) < V.radius && ctx.feet.y - floor < 3) hurt(m.at);
    }
  } else if (e.kind === 'edge') {
    const E = ECHO.edge;
    if (e.t < E.warn) return;
    e.blade += E.spin * dt;
    // On its line, low, within its reach: it's cut you (a step's sweep is far less than its width)
    const r = Math.hypot(ctx.feet.x - FIELD_MIDDLE.x, ctx.feet.z - FIELD_MIDDLE.z);
    if (!e.hit && r < E.reach && low && Math.abs(angleDiff(around(ctx.feet), e.blade)) * r < E.width) {
      e.hit = true;
      hurt({ x: ctx.feet.x, y: floor, z: ctx.feet.z });
    }
  } else {
    const X = ECHO.vertex;
    const s = e.slam!;
    if (t0 < X.warn && e.t >= X.warn) {
      out.strikes.push({ ...s });
      e.wave = 0;
      if (Math.hypot(ctx.feet.x - s.x, ctx.feet.z - s.z) < X.slam) {
        e.hit = true;
        hurt(s);
      }
    }
    if (e.wave >= 0) {
      e.wave += X.speed * dt;
      const d = Math.hypot(ctx.feet.x - s.x, ctx.feet.z - s.z);
      if (!e.hit && e.wave < X.reach && Math.abs(d - e.wave) < X.width && low) {
        e.hit = true;
        hurt({ x: ctx.feet.x, y: floor, z: ctx.feet.z });
      }
    }
  }
}

/** The stare: it jinks about; your eyes on its lens see it. */
function stepStare(f: FullState, dt: number, ctx: FullContext, out: FullOut): void {
  const j = f.jink;
  j.next -= dt;
  if (j.next <= 0) {
    const a = ctx.rng() * Math.PI * 2, r = STARE.out * (0.4 + 0.6 * ctx.rng());
    const base = f.home;
    j.from = { ...f.lens };
    j.to = { x: FIELD_MIDDLE.x + Math.sin(a) * r, y: base.y + (ctx.rng() - 0.5) * 2 * STARE.up, z: FIELD_MIDDLE.z + Math.cos(a) * r };
    j.t = 0;
    j.next = STARE.jinkEvery[0] + ctx.rng() * (STARE.jinkEvery[1] - STARE.jinkEvery[0]);
    out.jinked = true;
  }
  if (j.t < 1) {
    j.t = Math.min(1, j.t + dt / STARE.jinkTime);
    const e = j.t * j.t * (3 - 2 * j.t);
    f.lens = { x: j.from.x + (j.to.x - j.from.x) * e, y: j.from.y + (j.to.y - j.from.y) * e, z: j.from.z + (j.to.z - j.from.z) * e };
  }
  if (f.dazed > 0) return;
  const on = !!ctx.eye && !!ctx.look && onLens(f, ctx.eye, ctx.look) && ctx.clear(ctx.eye, f.lens);
  if (on && !f.held) out.held = true;
  if (!on && f.held) out.lost = true;
  f.held = on;
  f.stare = on ? Math.min(1, f.stare + dt / STARE.time) : Math.max(0, f.stare - (dt / STARE.time) * STARE.slip);
  if (f.stare >= 1) out.seen = true;
}

function lensShot(f: FullState, chest: Vec3, rng: () => number): EnemyShot {
  const from = { x: f.lens.x, y: f.lens.y - FULL.lensRadius, z: f.lens.z };
  const aim = { x: chest.x + (rng() - 0.5) * 1.2, y: chest.y, z: chest.z + (rng() - 0.5) * 1.2 };
  const dx = aim.x - from.x, dy = aim.y - from.y, dz = aim.z - from.z, l = Math.hypot(dx, dy, dz) || 1;
  const s = FULL.shotSpeed;
  return { pos: from, vel: { x: (dx / l) * s, y: (dy / l) * s, z: (dz / l) * s }, life: ENEMY_SHOT.life * 1.5, look: 'void', damage: FULL.shotDamage };
}

/** Where a hollow comes from: out round the ring, away to one side of you, at your height. */
function hollowSpot(feet: Vec3, rng: () => number): Vec3 {
  const a = rng() * Math.PI * 2;
  return { x: FIELD_MIDDLE.x + Math.sin(a) * (VOID.ringRadius + 6), y: feet.y + 1.2, z: FIELD_MIDDLE.z + Math.cos(a) * (VOID.ringRadius + 6) };
}

export function stepFull(f: FullState, dt: number, ctx: FullContext): FullOut {
  const out: FullOut = { shots: [], captured: false, framed: false, summon: [], echo: null, strikes: [], hurt: null, held: false, lost: false, jinked: false, seen: false };
  f.time += dt;
  f.dazed = Math.max(0, f.dazed - dt);
  f.away = Math.max(0, f.away - dt);
  if (f.stage === 'stare') {
    stepStare(f, dt, ctx, out);
    if (out.seen) return out;
  }
  // Its lieutenants' echoes (not while it's dazed; not once it's down to its last)
  if (f.stage === 'rails') {
    if (f.echo) {
      stepEcho(f, f.echo, dt, ctx, out);
      if (f.echo.t >= ECHO.len[f.echo.kind]) f.echo = null;
    } else if (f.dazed <= 0 && (f.echoIn -= dt) <= 0) {
      f.echo = startEcho(f, ctx.feet, ctx.rng);
      f.echoIn = pickP(ctx.half, ECHO.every);
      out.echo = f.echo.kind;
    }
  }
  // Its frame: hunting you (not while you're on its edge, it's dazed, or it's looking away)
  if (f.stage === 'rails' && !ctx.riding && f.dazed <= 0 && f.away <= 0) {
    const want = { x: ctx.feet.x, z: ctx.feet.z };
    const dx = want.x - f.aim.x, dz = want.z - f.aim.z, d = Math.hypot(dx, dz);
    const step = pickP(ctx.half, FULL.hunt) * dt;
    if (d > 1e-3) {
      const k = Math.min(d, step) / d;
      f.aim.x += dx * k;
      f.aim.z += dz * k;
    }
    f.yaw += FULL.spin * dt;
  }
  // (its height: where you stand, once you're down on something)
  if (ctx.grounded && !ctx.riding) {
    f.aim.y += (ctx.feet.y - f.aim.y) * Math.min(1, dt * 3);
    f.floor = ctx.feet.y;
  }
  layEdges(f);
  // Its capture: in the frame, seen from the lens, not on its edge
  const framed = f.stage === 'rails' && !ctx.riding && f.dazed <= 0 && f.away <= 0 && inFrame(f, ctx.feet) && ctx.clear(f.lens, ctx.chest);
  if (framed) {
    if (f.capture === 0) out.framed = true;
    f.capture = Math.min(1, f.capture + dt / FULL.capture);
    if (f.capture >= 1) {
      out.captured = true;
      f.capture = 0;
      f.away = FULL.after;
      // ...and it looks off across the ring
      const dx = ctx.feet.x - FIELD_MIDDLE.x, dz = ctx.feet.z - FIELD_MIDDLE.z, d = Math.hypot(dx, dz) || 1;
      f.aim.x = FIELD_MIDDLE.x - (dx / d) * VOID.ringRadius;
      f.aim.z = FIELD_MIDDLE.z - (dz / d) * VOID.ringRadius;
    }
  } else f.capture = Math.max(0, f.capture - (dt * FULL.drain) / FULL.capture);
  // Shots down from the lens
  if (f.dazed <= 0) {
    f.volleyIn -= dt;
    if (f.volleyIn <= 0) {
      const n = pickP(ctx.half, FULL.volleyCount);
      if (f.volleyIn <= -f.fired * FULL.volleyGap && f.fired < n) {
        out.shots.push(lensShot(f, ctx.chest, ctx.rng));
        f.fired++;
      }
      if (f.fired >= n) {
        f.fired = 0;
        f.volleyIn = pickP(ctx.half, FULL.volleyEvery);
      }
    }
  }
  // Its hollows
  f.summonIn -= dt;
  if (f.summonIn <= 0) {
    f.summonIn = pickP(ctx.half, FULL.summonEvery);
    if (ctx.hollows < FULL.hollows) out.summon.push(hollowSpot(ctx.feet, ctx.rng));
  }
  return out;
}

/** Ridden into: dazed, its edges out, its capture gone. */
export function lensStruck(f: FullState): void {
  f.dazed = FULL.dazed;
  f.capture = 0;
  f.volleyIn = Math.max(f.volleyIn, FULL.dazed + 0.8);
  f.fired = 0;
}
