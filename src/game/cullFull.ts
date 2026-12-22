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
//  - Its lieutenants' echoes: every so often it plays one of them back, a glitching ghost of DEPTH, EDGE or
//    VERTEX over the ring doing its signature move: DEPTH's columns of light round you (move off them), EDGE's
//    blade sweeping the ring (jump it), VERTEX slamming down on you and its shockwave rolling out (jump that).
//  - Two rides, and it's down to its last third. Ride one up again, and this time you go through: into the lens. In
//    there's a round floor of glass, its iris all round the edge of it, closing in and opening out again (be in the
//    middle of it when it closes), its panels coming across, and its heart, that's only a light, with nothing round it
//    at all. Put it out.
// Pure logic: cull.ts steps it (once it has risen), the sim rides its rails.
import type { Vec3 } from './collision';
import { FIELD_MIDDLE, VOID } from './cullArena';
import { type Cut, type Panel, stepPanel, throwPanel } from './panels';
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
  lastThird: 13.2,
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
  kinds: ['depth', 'edge', 'vertex'] as const,
  /** How long each lasts. */
  len: { depth: 4.4, edge: 5.2, vertex: 4.2 },
  damage: 6,
  /** DEPTH: rounds of marks (one on you, two round it); each strikes this long after it's marked. A column comes
   *  down from above: jumping doesn't help, moving does. */
  depth: { rounds: 3, gap: 1.2, warn: 1.0, radius: 1.5, spread: 2.6 },
  /** EDGE: a blade out from the middle, this long, sweeping the ring once round from behind you. Low: jump it. */
  edge: { warn: 1.2, reach: 15, spin: 1.75, width: 0.5, height: 0.9 },
  /** VERTEX: it slams down where you were (it marks it), and its shockwave rolls out over the ring. Jump it. */
  vertex: { warn: 1.3, slam: 1.6, speed: 8, reach: 16, width: 0.7, height: 0.9 },
  /** Where its ghost hangs: out over the ring from the middle, this high over the floor. */
  ghostOut: 6,
  ghostUp: 7,
};

/** In through its lens. */
export const INSIDE = {
  /** How far over the arena it is, how big its floor (half across). */
  up: 150,
  half: 15,
  /** Its iris: how far out it opens, how far in it closes; how long open, closing, closed, opening; the warning. */
  open: 12.5,
  shut: 4.6,
  cycle: { open: 3.2, closing: 1.5, shut: 0.7, opening: 1.1 },
  irisDamage: 5,
  irisEvery: 0.9,
  /** Its panels, across the floor: how often, how fast. */
  panelEvery: 3.4,
  panelSpeed: 10,
  cuts: ['door', 'hurdle', 'door', 'window', 'hurdle'] as Cut['kind'][],
  /** Its heart: how high, how big, how far it wanders; a ring of shots off it, so often. */
  heartY: 3.2,
  heartRadius: 1.25,
  wander: 2.4,
  ringEvery: 2.8,
  ring: 9,
  /** It's a moment before anything starts. */
  grace: 1.6,
};
export interface InsideState {
  t: number;
  floor: number;
  /** Its iris: how far out it is now; where in its cycle; seconds till it can catch you again. */
  iris: number;
  burn: number;
  heart: Vec3;
  charge: number;
  ringIn: number;
  panelIn: number;
  thrown: number;
  panels: Panel[];
}
/** The floor in there. */
export const insideFloor = (floorY: number) => floorY + INSIDE.up;

export type EchoKind = (typeof ECHO.kinds)[number];

export interface Echo {
  kind: EchoKind;
  t: number;
  /** Where its ghost hangs. */
  ghost: Vec3;
  /** DEPTH's marks: where, when it was marked, whether it's struck yet. */
  marks: { at: Vec3; t: number; struck: boolean }[];
  rounds: number;
  /** EDGE's blade: its angle round the middle (radians, as atan2(x, z)). */
  blade: number;
  /** VERTEX's slam: where; its shockwave's radius (once it's down). */
  slam: Vec3 | null;
  wave: number;
  /** It's hit you (once an echo, the blade or the wave; DEPTH once a round). */
  hit: boolean;
}

export interface FullState {
  /** The lens, over the middle. */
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
  /** Riding its edges; or in through its lens. */
  stage: 'rails' | 'inside';
  inside: InsideState | null;
}

export interface FullOut {
  shots: EnemyShot[];
  /** It captured you this step. */
  captured: boolean;
  /** You came into its frame (it starts to fill). */
  framed: boolean;
  /** Hollows to call up, here. */
  summon: Vec3[];
  /** An echo began; DEPTH's columns came down, VERTEX landed (where); you were hit (by what, where). */
  echo: EchoKind | null;
  strikes: Vec3[];
  hurt: { damage: number; at: Vec3 } | null;
  /** In its lens: a panel caught you; its iris did; it's starting to close. */
  panelHit: Panel | null;
  iris: boolean;
  irisWarn: boolean;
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
  /** You: how tall, clip dashing, can't be hurt just now. */
  tall: number;
  ghost: boolean;
  safe: boolean;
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
    inside: null,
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

/** In you go. */
export function enterLens(f: FullState): void {
  const floor = f.home.y - FULL.lensY + INSIDE.up;
  f.stage = 'inside';
  f.echo = null;
  f.capture = 0;
  f.dazed = 0;
  f.inside = { t: 0, floor, iris: INSIDE.open + 3, burn: 0, heart: { x: FIELD_MIDDLE.x, y: floor + INSIDE.heartY, z: FIELD_MIDDLE.z }, charge: 0, ringIn: INSIDE.grace + 1.4, panelIn: INSIDE.grace, thrown: 0, panels: [] };
}
/** Its heart can be hit (once you're in, and on your feet). */
export const heartTangible = (f: FullState): boolean => !!f.inside && f.inside.t > INSIDE.grace * 0.6;

/** How far out its iris is, `t` seconds in; and whether it's closing. */
export function irisAt(t: number): { r: number; closing: boolean } {
  const C = INSIDE.cycle, all = C.open + C.closing + C.shut + C.opening;
  const k = Math.max(0, t - INSIDE.grace) % all, e = (x: number) => x * x * (3 - 2 * x), d = INSIDE.open - INSIDE.shut;
  if (t < INSIDE.grace || k < C.open) return { r: INSIDE.open, closing: false };
  if (k < C.open + C.closing) return { r: INSIDE.open - d * e((k - C.open) / C.closing), closing: true };
  if (k < C.open + C.closing + C.shut) return { r: INSIDE.shut, closing: false };
  return { r: INSIDE.shut + d * e((k - C.open - C.closing - C.shut) / C.opening), closing: false };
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
  if (e.kind === 'depth') {
    const V = ECHO.depth;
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

/** In its lens: its iris in and out, its panels across, its heart. */
function stepInside(i: InsideState, dt: number, ctx: FullContext, out: FullOut): void {
  i.t += dt;
  const was = irisAt(i.t - dt), now = irisAt(i.t), M = FIELD_MIDDLE;
  i.iris = now.r;
  if (now.closing && !was.closing) out.irisWarn = true;
  i.burn = Math.max(0, i.burn - dt);
  if (Math.hypot(ctx.feet.x - M.x, ctx.feet.z - M.z) > i.iris && ctx.feet.y - i.floor < 5 && i.burn <= 0 && !ctx.safe && i.t > INSIDE.grace) {
    i.burn = INSIDE.irisEvery;
    out.iris = true;
  }
  i.heart = { x: M.x + Math.sin(i.t * 0.7) * INSIDE.wander, y: i.floor + INSIDE.heartY + Math.sin(i.t * 1.9) * 0.6, z: M.z + Math.sin(i.t * 1.1) * INSIDE.wander };
  // Its panels: whichever side, the way through where there's floor to be on
  if ((i.panelIn -= dt) <= 0) {
    i.panelIn = INSIDE.panelEvery;
    const axis = i.thrown % 2 ? 'x' : 'z', dir = ctx.rng() < 0.5 ? 1 : -1, kind = INSIDE.cuts[i.thrown++ % INSIDE.cuts.length];
    const mid = axis === 'x' ? M.x : M.z, cross = axis === 'x' ? M.z : M.x;
    i.panels.push(throwPanel({ axis, dir, from: mid - dir * (INSIDE.half + 2), to: mid + dir * (INSIDE.half + 2), speed: INSIDE.panelSpeed, u0: cross - INSIDE.half, u1: cross + INSIDE.half, floor: i.floor, cut: { kind, u: cross + (ctx.rng() - 0.5) * 6 }, wait: 0.9 }));
  }
  i.panels = i.panels.filter((p) => {
    const r = stepPanel(p, dt, { feet: ctx.feet, tall: ctx.tall, ghost: ctx.ghost, safe: ctx.safe });
    if (r === 'hit') out.panelHit = p;
    return r !== 'gone';
  });
  // A ring off its heart, flat and high: every other one along your line, jump or slip between
  i.ringIn -= dt;
  i.charge = Math.max(0, Math.min(1, 1 - i.ringIn / 0.7));
  if (i.ringIn <= 0) {
    i.ringIn = INSIDE.ringEvery;
    const a0 = Math.atan2(ctx.chest.x - i.heart.x, ctx.chest.z - i.heart.z), d = Math.max(2, Math.hypot(ctx.chest.x - i.heart.x, ctx.chest.z - i.heart.z)), s = FULL.shotSpeed * 0.75;
    for (let k = 0; k < INSIDE.ring; k++) {
      const a = a0 + (k / INSIDE.ring) * Math.PI * 2, dy = (ctx.chest.y - i.heart.y) / d, l = Math.hypot(1, dy);
      out.shots.push({ pos: { ...i.heart }, vel: { x: (Math.sin(a) / l) * s, y: (dy / l) * s, z: (Math.cos(a) / l) * s }, life: ENEMY_SHOT.life, look: 'void', damage: FULL.shotDamage });
    }
  }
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
  const out: FullOut = { shots: [], captured: false, framed: false, summon: [], echo: null, strikes: [], hurt: null, panelHit: null, iris: false, irisWarn: false };
  f.time += dt;
  f.dazed = Math.max(0, f.dazed - dt);
  f.away = Math.max(0, f.away - dt);
  if (f.stage === 'inside') {
    stepInside(f.inside!, dt, ctx, out);
    return out;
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
