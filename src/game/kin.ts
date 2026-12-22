// The stages' own machines: one kind made for each, out of what that stage is about (src/levels/cast.ts says who's where).
// Each has one trick, shows it before it does it, and has one good moment to hit it.
//   JACK (SPRING LOADED): a jack-in-the-box. Shut, shots glance off. It pops, a long way; then it hangs there, open.
//   RIPSAW (CUTTING EDGE): a saw blade on its edge. It revs at you, comes straight, off the walls, and jams in the floor.
//   HATCH (DEPTH OF FIELD): a hole that flies. Shots go in the front of it and are never seen again. It opens another one
//     beside you, and a fist comes out; then its arm's stuck through, and there's no front to it. Or: a viewport of your
//     own, behind it. (It doesn't look what else is in the way of that fist.)
//   PUFFER (SURFACE TENSION): swims at you, blows itself up, and spines go everywhere. Blown up, it takes double.
//   MOTH (LINE OF SIGHT): never still, till it stops: then it swoops at your head.
//   WISP (DRAW DISTANCE): a light in the fog that isn't a lantern. It throws a flame, goes out, and is lit somewhere else.
//   THUMPER (WHICH WAY IS UP): hangs over you, and then doesn't. A ring runs out where it lands; it's stuck a while.
//   STUTTER (NEAR PLANE): it isn't drawn between here and there. Its outline's where it'll be next; don't be there.
//   TANK (OUT OF PROPORTION): a toy one. Its shells come down where the ring is.
//   STRIDER (OUT OF PROPORTION): CULL's copy of Rivet's walker. It boosts aside when you've a bead on it, and it has
//     three tricks: a burst off its cannon, a rack of missiles off the top of a jump, and a blade it comes a long way
//     behind. After any of them it's cooking, its vents are open, and everything counts double.
//   CRANE (POINT OF VIEW): paper. It folds itself into a dart, throws itself, and sticks.
//   NEEDLE (BEHIND EVERYTHING): sews. The thread it leaves is hot: jump it.
//   MOON (STRUCK): three plates going round it, and shots only get in between them. It throws them; then it has none.
// They run through src/game/enemies.ts like the rest (stepEnemy, touches, damageEnemy ask here first). Pure logic.
import { type Body, type Box, type Vec3, boxesOverlap, bodyBox, moveAndCollide, normalize, rayVsBox, v3 } from './collision';
import { type Enemy, type EnemyContext, type EnemyShot, ENEMY_SHOT, face, groundAt, inSights, leadAim, lineOfSight, senses, turnToward, walk } from './enemies';

export type KinKind = 'jack' | 'ripsaw' | 'hatch' | 'puffer' | 'moth' | 'wisp' | 'thumper' | 'stutter' | 'tank' | 'strider' | 'crane' | 'needle' | 'moon';

/** What one of them is up to. */
export interface KinState {
  mode: string;
  /** Seconds in it. */
  t: number;
  /** Seconds till it may do its trick again. */
  cool: number;
  /** A count of its own: bounces, plates left, how far its spring goes. */
  n: number;
  /** Which way round it goes. */
  side: 1 | -1;
  from: Vec3;
  at: Vec3;
  dir: Vec3;
  /** A moon's plates' angle. */
  spin: number;
  /** A needle's threads. */
  threads: { a: Vec3; b: Vec3; left: number }[];
}

export interface Kin {
  hp: number;
  radius: number;
  /** Walks (falls when it's knocked up), or flies. */
  walks: boolean;
  body: Body;
  /** How much, in a moment, staggers it. */
  poise: number;
  start: string;
  /** What a stagger stops. */
  winds: readonly string[];
  step: (e: Enemy, k: KinState, dt: number, ctx: EnemyContext) => EnemyShot | null;
  /** What touching it costs, just now. */
  contact: (e: Enemy, k: KinState) => number;
  /** Does it touch you some other way (a spring, a thread)? */
  also?: (e: Enemy, k: KinState, you: Box) => boolean;
  /** Does it turn a hit travelling this way? */
  guard?: (e: Enemy, k: KinState, dir: Vec3) => boolean;
  /** Hits count this much, just now. */
  soft?: (e: Enemy, k: KinState) => number;
  /** It just got you. */
  got?: (e: Enemy, k: KinState) => void;
}

export function freshKin(kind: KinKind, phase: number): KinState {
  return { mode: KIN[kind].start, t: 0, cool: 1 + ((phase * 0.37) % 0.8), n: kind === 'moon' ? MOON.plates : 0, side: Math.floor(phase / 1.7) % 2 ? 1 : -1, from: v3(), at: v3(), dir: v3(0, 0, -1), spin: phase, threads: [] };
}

// --- shared bits ---

const to = (e: Enemy, mode: string, cue?: string): void => { e.k!.mode = mode; e.k!.t = 0; e.telegraph = 0; if (cue) e.cue = cue; };
const flatTo = (e: Enemy, p: Vec3) => { const x = p.x - e.pos.x, z = p.z - e.pos.z, d = Math.hypot(x, z) || 1e-6; return { x: x / d, z: z / d, d }; };
const ball = (r: number): Body => ({ lo: v3(-r, -r, -r), hi: v3(r, r, r) });
/** Its own weight in the air: steers `vel` toward (x, y, z) and moves, stopped by walls. */
function fly(e: Enemy, dt: number, ctx: EnemyContext, x: number, y: number, z: number, how = 4) {
  const f = Math.min(1, dt * how);
  e.vel.x += (x - e.vel.x) * f; e.vel.y += (y - e.vel.y) * f; e.vel.z += (z - e.vel.z) * f;
  return moveAndCollide(e.pos, KIN[e.kind as KinKind].body, { x: e.vel.x * dt, y: e.vel.y * dt, z: e.vel.z * dt }, ctx.solids);
}
/** (x, z), or as near it as it may go: `m` from where it started. */
function leash(e: Enemy, x: number, z: number, m: number): { x: number; z: number } {
  const dx = x - e.spawn.x, dz = z - e.spawn.z, d = Math.hypot(dx, dz);
  return d <= m ? { x, z } : { x: e.spawn.x + (dx / d) * m, z: e.spawn.z + (dz / d) * m };
}
/** The floor under a point (the highest there is below it). */
export function floorUnder(p: Vec3, solids: readonly Box[], most = 14): number | null {
  let y: number | null = null;
  for (const s of solids) if (p.x > s.min.x && p.x < s.max.x && p.z > s.min.z && p.z < s.max.z && s.max.y <= p.y + 0.3 && s.max.y > p.y - most && (y === null || s.max.y > y)) y = s.max.y;
  return y;
}
/** How far along `d` (a unit) from `o` before a wall, up to `most`. */
function clear(o: Vec3, d: Vec3, most: number, solids: readonly Box[]): number {
  let t = 1;
  const v = { x: d.x * most, y: d.y * most, z: d.z * most };
  for (const s of solids) { const h = rayVsBox(o, v, s, 1); if (h !== null && h < t) t = h; }
  return t * most;
}
const shot = (from: Vec3, dir: Vec3, speed: number, more: Partial<EnemyShot> = {}): EnemyShot => ({ pos: { ...from }, vel: { x: dir.x * speed, y: dir.y * speed, z: dir.z * speed }, life: ENEMY_SHOT.life, ...more });
const mayGo = (ctx: EnemyContext) => !ctx.mayAttack || ctx.mayAttack();
/** Winding up: `telegraph` is how long's left (it holds its turn: src/game/sim.ts). True when it's done. */
function wound(e: Enemy, k: KinState, secs: number): boolean { e.telegraph = Math.max(0.001, secs - k.t); return k.t >= secs; }
const GRAVITY = 25;
const FEET: Body = { lo: v3(-0.45, -0.5, -0.45), hi: v3(0.45, 0.5, 0.45) };
const ledgeAt = (e: Enemy, x: number, z: number, far: number, ctx: EnemyContext) => !groundAt(e.pos.x + x * far, e.pos.y - 0.8, e.pos.z + z * far, ctx.solids);

// --- each one ---

export const JACK = { wind: 0.7, reach: 6.2, out: 0.16, hold: 0.3, open: 1.6, back: 0.3, near: 6, damage: 5, head: 0.55 };
/** Where its head is: out on its spring. */
export function jackHead(e: Enemy): Vec3 {
  const k = e.k!, l = k.mode === 'pop' ? k.n * Math.min(1, k.t / JACK.out) : k.mode === 'open' ? k.n * (1 - 0.5 * Math.min(1, k.t / 0.5)) : k.mode === 'back' ? k.n * 0.5 * (1 - k.t / JACK.back) : 0;
  const sag = k.mode === 'open' ? Math.min(1, k.t / 0.5) * k.n * 0.12 : 0;
  return { x: k.from.x + k.dir.x * l, y: k.from.y + k.dir.y * l - sag, z: k.from.z + k.dir.z * l };
}

export const RIPSAW = { orbit: 8, roll: 5, wind: 0.75, speed: 18, time: 1.3, bounces: 2, stuck: 1.5, damage: 5 };
export const PUFFER = { swim: 2.4, near: 7, wind: 0.85, spines: 10, speed: 12, damage: 2, flat: 1.3, big: 0.95 };
export const HATCH = { keep: 6.5, drift: 2.6, turn: 2.4, wind: 0.85, set: 0.24, off: 2.7, reach: 4.2, out: 0.13, hold: 0.32, fist: 0.36, stuck: 2, back: 0.35, damage: 4, thump: 3, leash: 14, range: 24 };
/** How far out of the other hole its arm is. */
export function hatchArm(k: KinState): number {
  return k.mode === 'punch' ? k.n * Math.min(1, k.t / HATCH.out) : k.mode === 'caught' ? k.n * (1 - 0.35 * Math.min(1, k.t / 0.4)) : k.mode === 'back' ? k.n * 0.65 * Math.max(0, 1 - k.t / HATCH.back) : 0;
}
/** Has its fist got to this? */
export function hatchHits(k: KinState, b: Box): boolean {
  const l = hatchArm(k), r = HATCH.fist * 0.7;
  return rayVsBox(k.at, { x: k.dir.x * l, y: k.dir.y * l, z: k.dir.z * l }, { min: { x: b.min.x - r, y: b.min.y - r, z: b.min.z - r }, max: { x: b.max.x + r, y: b.max.y + r, z: b.max.z + r } }, 1) !== null;
}
export const MOTH = { ring: 6, high: 3, speed: 6, wind: 0.5, dive: 0.85, damage: 3, leash: 16 };
export const WISP = { lit: 2.8, wind: 0.55, fade: 0.35, out: 0.8, speed: 12, damage: 3, min: 7, max: 12, leash: 16 };
export const THUMPER = { high: 5.5, speed: 5, over: 1.3, wind: 0.5, stuck: 1.6, rise: 4.5, leash: 12, damage: 6, ring: 10, reach: 7 };
export const STUTTER = { step: 5, mark: 0.6, swipe: 0.16, reach: 1.7, lag: 0.95, damage: 4, range: 20 };
export const TANK = { near: 9, far: 17, drive: 2.6, wind: 0.7, every: 2.4, flight: 1.2, gravity: 20, blast: 2.4, damage: 4 };
export const STRIDER = {
  keep: 17, walk: 7.5, dodge: 26, dodging: 0.26, every: 1.5, wind: 0.62, leash: 26, sees: 42,
  guns: { n: 5, gap: 0.11, speed: 34, lead: 0.5, damage: 3 },
  missiles: { n: 5, jump: 15, at: 0.45, flight: 1.35, gravity: 18, blast: 2.6, spread: 3.4, damage: 4 },
  blade: { speed: 27, time: 0.42, near: 15, damage: 7 },
  vent: 1.5, rest: 0.9,
};
export const CRANE = { ring: 9, high: 4, speed: 6.5, wind: 0.65, dart: 23, time: 1.2, stuck: 1.6, damage: 4, leash: 18 };
export const NEEDLE = { high: 1.25, drift: 2.4, wind: 0.55, speed: 17, past: 5, most: 15, thread: 3.2, low: 0.75, damage: 3, leash: 15, rest: 0.9 };
export const MOON = { plates: 3, out: 1.05, cover: 0.62, turn: 1.9, wind: 0.5, every: 1.7, speed: 17, damage: 3, bare: 3, keep: 9, drift: 2.2, leash: 12 };

export const KIN: Record<KinKind, Kin> = {
  jack: {
    hp: 5, radius: 0.58, walks: true, body: FEET, poise: 3, start: 'shut', winds: ['wind'],
    contact: (_e, k) => (k.mode === 'pop' ? JACK.damage : 2),
    guard: (_e, k) => k.mode === 'shut',
    also: (e, k, you) => {
      if (k.mode !== 'pop') return false;
      const h = jackHead(e), r = JACK.head, d = { x: h.x - k.from.x, y: h.y - k.from.y, z: h.z - k.from.z };
      return rayVsBox(k.from, d, { min: { x: you.min.x - r * 0.6, y: you.min.y - r * 0.6, z: you.min.z - r * 0.6 }, max: { x: you.max.x + r * 0.6, y: you.max.y + r * 0.6, z: you.max.z + r * 0.6 } }, 1) !== null;
    },
    step(e, k, dt, ctx) {
      const sees = senses(e, ctx, 17), y = flatTo(e, ctx.target);
      if (sees) e.aware = true;
      let vx = e.grounded ? 0 : e.vel.x, vz = e.grounded ? 0 : e.vel.z;
      if (k.mode === 'shut') {
        if (e.aware && e.grounded) {
          face(e, ctx.target);
          e.timer -= dt;
          if (sees && y.d < JACK.near && k.cool <= 0 && mayGo(ctx)) to(e, 'wind', 'wind');
          else if (e.timer <= 0 && y.d > 4 && !ledgeAt(e, y.x, y.z, 2, ctx)) {
            // It has no legs: the whole box hops. (Got nowhere last time: there's something in the way, so off to one side of it;
            // nowhere that way either, the other)
            const stuck = Math.hypot(e.pos.x - k.at.x, e.pos.z - k.at.z) < 0.5;
            if (stuck && k.n < 0) k.side = -k.side as 1 | -1;
            const x = stuck ? -y.z * k.side : y.x, z = stuck ? y.x * k.side : y.z, off = stuck && ledgeAt(e, x, z, 2, ctx);
            k.n = stuck ? -1 : 0; k.at = { ...e.pos };
            e.vel.y = 6.5; vx = off ? 0 : x * 4; vz = off ? 0 : z * 4;
            e.timer = 0.35 + ctx.rng() * 0.4;
            e.cue = 'hop';
          }
        }
      } else if (k.mode === 'wind') {
        face(e, ctx.target);
        if (wound(e, k, JACK.wind)) {
          k.from = { x: e.pos.x, y: e.pos.y + 0.45, z: e.pos.z };
          k.dir = normalize({ x: ctx.target.x - k.from.x, y: ctx.target.y - k.from.y, z: ctx.target.z - k.from.z });
          k.n = clear(k.from, k.dir, JACK.reach, ctx.solids);
          to(e, 'pop', 'pop');
        }
      } else if (k.mode === 'pop' && k.t > JACK.hold) to(e, 'open');
      else if (k.mode === 'open' && k.t > JACK.open) to(e, 'back');
      else if (k.mode === 'back' && k.t > JACK.back) { to(e, 'shut', 'shut'); k.cool = 1.4; }
      e.vel.x = vx; e.vel.z = vz;
      walk(e, dt, ctx, FEET, GRAVITY);
      if (k.mode !== 'pop') k.from = { x: e.pos.x, y: e.pos.y + 0.45, z: e.pos.z };
      return null;
    },
  },

  ripsaw: {
    hp: 5, radius: 0.62, walks: true, body: FEET, poise: 3, start: 'roll', winds: ['wind'],
    contact: (_e, k) => (k.mode === 'cut' ? RIPSAW.damage : k.mode === 'stuck' ? 0 : 2),
    soft: (_e, k) => (k.mode === 'stuck' ? 2 : 1),
    got: (e, k) => { if (k.mode === 'cut') { to(e, 'stuck', 'jam'); } },
    step(e, k, dt, ctx) {
      const sees = senses(e, ctx, 22), y = flatTo(e, ctx.target);
      if (sees) e.aware = true;
      let vx = 0, vz = 0;
      if (k.mode === 'roll' && e.aware) {
        // Round you, edge on, looking for its line
        const r = Math.max(-1, Math.min(1, (y.d - RIPSAW.orbit) / 3)), x = y.x * r - y.z * k.side * (1 - Math.abs(r) * 0.6), z = y.z * r + y.x * k.side * (1 - Math.abs(r) * 0.6), l = Math.hypot(x, z) || 1;
        if (ledgeAt(e, x / l, z / l, 0.9, ctx)) { k.side = -k.side as 1 | -1; } else { vx = (x / l) * RIPSAW.roll; vz = (z / l) * RIPSAW.roll; e.yaw = turnToward(e.yaw, Math.atan2(-vx, -vz), 7 * dt); }
        if (sees && k.cool <= 0 && e.grounded && Math.abs(ctx.target.y - e.pos.y) < 2 && y.d < 15 && mayGo(ctx)) to(e, 'wind', 'wind');
      } else if (k.mode === 'wind') {
        e.yaw = turnToward(e.yaw, Math.atan2(-y.x, -y.z), 9 * dt);
        if (wound(e, k, RIPSAW.wind)) { k.dir = v3(y.x, 0, y.z); k.n = 0; to(e, 'cut', 'cut'); }
      } else if (k.mode === 'cut') {
        if (k.t > RIPSAW.time || ledgeAt(e, k.dir.x, k.dir.z, 1, ctx)) to(e, 'stuck', 'jam');
        else { vx = k.dir.x * RIPSAW.speed; vz = k.dir.z * RIPSAW.speed; e.yaw = Math.atan2(-vx, -vz); }
      } else if (k.mode === 'stuck' && k.t > RIPSAW.stuck) { to(e, 'roll'); k.cool = 1.1; }
      e.vel.x = vx; e.vel.z = vz;
      const hit = walk(e, dt, ctx, FEET, GRAVITY);
      if (hit.hitX || hit.hitZ) {
        if (k.mode === 'cut') {
          // Off the wall it comes
          if (++k.n > RIPSAW.bounces) to(e, 'stuck', 'jam');
          else { if (hit.hitX) k.dir.x *= -1; if (hit.hitZ) k.dir.z *= -1; e.cue = 'clang'; }
        } else k.side = -k.side as 1 | -1;
      }
      return null;
    },
  },

  puffer: {
    hp: 4, radius: 0.5, walks: false, body: ball(0.4), poise: 3, start: 'swim', winds: ['wind'],
    contact: (_e, k) => (k.mode === 'wind' ? 4 : 2),
    soft: (_e, k) => (k.mode === 'wind' ? 2 : 1),
    step(e, k, dt, ctx) {
      const sees = senses(e, ctx, 20), d3 = Math.hypot(ctx.target.x - e.pos.x, ctx.target.y - e.pos.y, ctx.target.z - e.pos.z) || 1;
      if (sees) e.aware = true;
      const u = { x: (ctx.target.x - e.pos.x) / d3, y: (ctx.target.y - e.pos.y) / d3, z: (ctx.target.z - e.pos.z) / d3 };
      e.radius = 0.5;
      if (k.mode === 'swim') {
        if (!e.aware) { fly(e, dt, ctx, 0, Math.sin(ctx.time * 1.6 + e.phase) * 0.3, 0); return null; }
        face(e, ctx.target);
        const s = PUFFER.swim * (0.55 + 0.45 * Math.sin(ctx.time * 5 + e.phase)), near = d3 < 4 ? -0.6 : 1;
        fly(e, dt, ctx, u.x * s * near, u.y * s, u.z * s * near);
        if (sees && k.cool <= 0 && d3 < PUFFER.near && mayGo(ctx)) to(e, 'wind', 'wind');
      } else if (k.mode === 'wind') {
        e.radius = 0.5 + (PUFFER.big - 0.5) * Math.min(1, k.t / PUFFER.wind);
        fly(e, dt, ctx, 0, 0, 0, 6);
        if (wound(e, k, PUFFER.wind)) {
          // Spines: a ring of them, one of them yours (a step aside and it's by you), and a few up and down
          const out: EnemyShot[] = [], a0 = Math.atan2(u.z, u.x);
          for (let i = 0; i < PUFFER.spines + 6; i++) {
            const flat = i < PUFFER.spines, a = flat ? a0 + (i / PUFFER.spines) * Math.PI * 2 : ((i - PUFFER.spines) / 6) * Math.PI * 2, up = flat ? u.y * 0.8 : i % 2 ? 0.75 : -0.75, c = Math.sqrt(1 - up * up);
            const dir = { x: Math.cos(a) * c, y: up, z: Math.sin(a) * c };
            out.push(shot({ x: e.pos.x + dir.x * 0.9, y: e.pos.y + dir.y * 0.9, z: e.pos.z + dir.z * 0.9 }, dir, PUFFER.speed, { look: 'shard', damage: PUFFER.damage, life: 1.6 }));
          }
          e.volley = out;
          // ...and off it goes backwards, like a balloon let go
          e.vel = { x: -u.x * 7, y: 1.5, z: -u.z * 7 };
          to(e, 'flat', 'burst');
        }
      } else {
        const w = 5 * (1 - k.t / PUFFER.flat);
        fly(e, dt, ctx, Math.sin(k.t * 14) * w, Math.cos(k.t * 11) * w * 0.4, Math.cos(k.t * 14) * w, 3);
        if (k.t > PUFFER.flat) { to(e, 'swim'); k.cool = 1.2; }
      }
      return null;
    },
  },

  hatch: {
    hp: 5, radius: 0.62, walks: false, body: ball(0.45), poise: 3, start: 'drift', winds: ['wind'],
    contact: () => 2,
    // In the front and gone; unless its arm's in the way
    guard: (e, k, dir) => (k.mode === 'drift' || k.mode === 'wind') && -(dir.x * -Math.sin(e.yaw) + dir.z * -Math.cos(e.yaw)) > 0.3,
    soft: (_e, k) => (k.mode === 'caught' ? 1.6 : 1),
    also: (_e, k, you) => {
      if (k.mode !== 'punch') return false;
      return hatchHits(k, you);
    },
    step(e, k, dt, ctx) {
      const sees = senses(e, ctx, HATCH.range), y = flatTo(e, ctx.target), want = Math.atan2(-y.x, -y.z);
      if (sees) e.aware = true;
      const bob = Math.sin(ctx.time * 1.8 + e.phase) * 0.35, level = Math.max(-4, Math.min(4, (ctx.target.y + 0.4 - e.pos.y) * 2)); // (down where a blade can get at it)
      if (k.mode === 'drift') {
        if (!e.aware) { fly(e, dt, ctx, 0, bob, 0); return null; }
        e.yaw = turnToward(e.yaw, want, HATCH.turn * dt);
        const r = Math.max(-1, Math.min(1, (y.d - HATCH.keep) / 2)), g = leash(e, e.pos.x + (y.x * r - y.z * k.side * 0.8) * 2, e.pos.z + (y.z * r + y.x * k.side * 0.8) * 2, HATCH.leash), dx = g.x - e.pos.x, dz = g.z - e.pos.z, d = Math.hypot(dx, dz) || 1, s = Math.min(HATCH.drift, d * 2);
        const hit = fly(e, dt, ctx, (dx / d) * s, level + bob, (dz / d) * s, 3);
        if (hit.hitX || hit.hitZ) k.side = -k.side as 1 | -1;
        if (sees && k.cool <= 0 && y.d < 15 && mayGo(ctx)) {
          // The other hole: beside you, wherever there's room for it
          const a0 = Math.atan2(y.z, y.x);
          for (const o of [1.5, -1.5, 0.8, -0.8, 2.3, -2.3]) {
            const a = a0 + o * k.side, p = { x: ctx.target.x + Math.cos(a) * HATCH.off, y: ctx.target.y + 0.15, z: ctx.target.z + Math.sin(a) * HATCH.off };
            if (ctx.solids.some((b) => boxesOverlap(bodyBox(p, ball(0.4)), b)) || !lineOfSight(p, ctx.target, ctx.solids)) continue;
            k.at = p;
            k.side = -k.side as 1 | -1;
            to(e, 'wind', 'wind');
            break;
          }
          if (k.mode === 'drift') k.cool = 0.5;
        }
        return null;
      }
      fly(e, dt, ctx, 0, k.mode === 'caught' ? Math.sin(k.t * 22) * 0.8 : level, 0, 6);
      if (k.mode === 'wind') {
        e.yaw = turnToward(e.yaw, want, HATCH.turn * dt);
        // It looks where you are till just before (so go just before)
        if (k.t < HATCH.wind - HATCH.set) k.dir = normalize({ x: ctx.target.x - k.at.x, y: ctx.target.y - k.at.y, z: ctx.target.z - k.at.z });
        if (wound(e, k, HATCH.wind)) { k.n = clear(k.at, k.dir, HATCH.reach, ctx.solids); to(e, 'punch', 'punch'); }
      } else if (k.mode === 'punch') { if (k.t > HATCH.hold) to(e, 'caught', 'caught'); }
      else if (k.mode === 'caught') { if (k.t > HATCH.stuck) to(e, 'back'); }
      else if (k.t > HATCH.back) { to(e, 'drift', 'shut'); k.cool = 1.3 + ctx.rng() * 0.6; }
      return null;
    },
  },

  moth: {
    hp: 2, radius: 0.48, walks: false, body: ball(0.32), poise: 1.2, start: 'flit', winds: ['wind', 'dive'],
    contact: () => MOTH.damage,
    got: (e, k) => { if (k.mode === 'dive') to(e, 'flit'); k.cool = 1.6; },
    step(e, k, dt, ctx) {
      const sees = senses(e, ctx, 22), t = ctx.time + e.phase * 3;
      if (sees) e.aware = true;
      const jx = Math.sin(t * 7.3) * 2.2 + Math.sin(t * 3.1) * 1.4, jy = Math.sin(t * 9.1) * 1.8, jz = Math.cos(t * 6.7) * 2.2 + Math.cos(t * 2.7) * 1.4;
      if (k.mode === 'flit') {
        const a = Math.atan2(e.pos.z - ctx.target.z, e.pos.x - ctx.target.x) + 0.5 * k.side, g = e.aware ? leash(e, ctx.target.x + Math.cos(a) * MOTH.ring, ctx.target.z + Math.sin(a) * MOTH.ring, MOTH.leash) : e.spawn;
        const hy = e.aware ? Math.max(ctx.target.y + MOTH.high - 1, e.spawn.y - 3) : e.spawn.y, dx = g.x - e.pos.x, dy = hy - e.pos.y, dz = g.z - e.pos.z, d = Math.hypot(dx, dy, dz) || 1, s = Math.min(MOTH.speed, d * 2);
        fly(e, dt, ctx, (dx / d) * s + jx, (dy / d) * s + jy, (dz / d) * s + jz, 5);
        face(e, ctx.target);
        if (sees && k.cool <= 0 && Math.hypot(ctx.target.x - e.pos.x, ctx.target.z - e.pos.z) < 10 && mayGo(ctx)) to(e, 'wind', 'wind');
      } else if (k.mode === 'wind') {
        fly(e, dt, ctx, 0, 0.6, 0, 10);
        face(e, ctx.target);
        if (wound(e, k, MOTH.wind)) {
          // Down through where your head is, and up the other side
          k.from = { ...e.pos };
          k.at = { x: ctx.target.x, y: ctx.target.y + 0.35, z: ctx.target.z };
          to(e, 'dive', 'dive');
        }
      } else {
        const q = k.t / MOTH.dive, p = (s: number) => { const a = 1 - s; return { x: k.from.x + (k.at.x - k.from.x) * 2 * s, y: a * a * k.from.y + 2 * a * s * (2 * k.at.y - k.from.y) + s * s * k.from.y, z: k.from.z + (k.at.z - k.from.z) * 2 * s }; };
        if (q >= 1) { to(e, 'flit'); k.cool = 1.8 + ctx.rng(); return null; }
        const w = p(Math.min(1, q + dt / MOTH.dive)), d = { x: w.x - e.pos.x, y: w.y - e.pos.y, z: w.z - e.pos.z };
        const hit = moveAndCollide(e.pos, KIN.moth.body, d, ctx.solids);
        e.vel = { x: d.x / dt, y: d.y / dt, z: d.z / dt };
        if (hit.hitX || hit.hitZ) { e.vel = v3(); to(e, 'flit'); k.cool = 2; }
      }
      return null;
    },
  },

  wisp: {
    hp: 3, radius: 0.5, walks: false, body: ball(0.4), poise: 1.6, start: 'lit', winds: ['wind'],
    contact: () => 2,
    step(e, k, dt, ctx) {
      const sees = senses(e, ctx, 24);
      if (sees) e.aware = true;
      const drift = () => fly(e, dt, ctx, Math.sin(ctx.time * 0.9 + e.phase) * 0.7, Math.sin(ctx.time * 1.7 + e.phase) * 0.4, Math.cos(ctx.time * 0.8 + e.phase) * 0.7, 3);
      face(e, ctx.target);
      if (k.mode === 'lit') {
        drift();
        if (!e.aware) k.t = 0;
        else if (sees && k.n === 0 && k.t > 0.6 && mayGo(ctx)) to(e, 'wind', 'wind');
        else if (k.t > WISP.lit) { to(e, 'fade', 'out'); }
      } else if (k.mode === 'wind') {
        drift();
        if (wound(e, k, WISP.wind)) {
          k.n = 1; to(e, 'lit'); k.t = 1.2;
          const dir = leadAim(e.pos, ctx.target, ctx.targetVel, WISP.speed, 0.6);
          return shot({ x: e.pos.x + dir.x * 0.6, y: e.pos.y + dir.y * 0.6, z: e.pos.z + dir.z * 0.6 }, dir, WISP.speed, { look: 'orb', damage: WISP.damage });
        }
      } else if (k.mode === 'fade') {
        if (k.t > WISP.fade) { e.under = true; to(e, 'out'); }
      } else if (k.t > WISP.out) {
        // Lit again, round some other side of you, where you can see it
        for (let i = 0; i < 9; i++) {
          const a = ctx.rng() * Math.PI * 2, r = WISP.min + ctx.rng() * (WISP.max - WISP.min), g = leash(e, ctx.target.x + Math.cos(a) * r, ctx.target.z + Math.sin(a) * r, WISP.leash), p = { x: g.x, y: ctx.target.y + 0.3 + ctx.rng() * 1.4, z: g.z };
          if (Math.hypot(p.x - ctx.target.x, p.z - ctx.target.z) < 4 || ctx.solids.some((s) => boxesOverlap(bodyBox(p, KIN.wisp.body), s)) || !lineOfSight(p, ctx.target, ctx.solids)) continue;
          e.pos = p;
          break;
        }
        e.vel = v3();
        e.under = false;
        k.n = 0;
        to(e, 'lit', 'lit');
      }
      return null;
    },
  },

  thumper: {
    hp: 7, radius: 0.72, walks: false, body: { lo: v3(-0.55, -0.5, -0.55), hi: v3(0.55, 0.55, 0.55) }, poise: 5, start: 'hang', winds: ['wind'],
    contact: (_e, k) => (k.mode === 'fall' ? THUMPER.damage : 2),
    soft: (_e, k) => (k.mode === 'stuck' ? 1.6 : 1),
    step(e, k, dt, ctx) {
      e.rings ??= [];
      for (let i = e.rings.length - 1; i >= 0; i--) if ((e.rings[i].r += THUMPER.ring * dt) > THUMPER.reach) e.rings.splice(i, 1);
      const sees = senses(e, ctx, 24);
      if (sees) e.aware = true;
      if (k.mode === 'hang') {
        const fl = floorUnder(e.pos, ctx.solids), up = (fl ?? e.spawn.y) + THUMPER.high - e.pos.y;
        const g = e.aware ? leash(e, ctx.target.x, ctx.target.z, THUMPER.leash) : e.spawn, dx = g.x - e.pos.x, dz = g.z - e.pos.z, d = Math.hypot(dx, dz) || 1, s = Math.min(THUMPER.speed, d * 3), rise = Math.max(-3, Math.min(THUMPER.rise, up * 2));
        fly(e, dt, ctx, (dx / d) * s, rise, (dz / d) * s, 3.5);
        e.yaw += dt * 0.6;
        const off = Math.hypot(ctx.target.x - e.pos.x, ctx.target.z - e.pos.z);
        if (e.aware && k.cool <= 0 && off < THUMPER.over && ctx.target.y < e.pos.y - 1.6 && fl !== null && mayGo(ctx)) to(e, 'wind', 'wind');
      } else if (k.mode === 'wind') {
        fly(e, dt, ctx, 0, 0.7, 0, 12);
        if (wound(e, k, THUMPER.wind)) { e.vel = v3(0, -4, 0); to(e, 'fall', 'drop'); }
      } else if (k.mode === 'fall') {
        e.vel.y -= 75 * dt;
        const hit = moveAndCollide(e.pos, KIN.thumper.body, { x: 0, y: e.vel.y * dt, z: 0 }, ctx.solids);
        if (hit.hitY) {
          e.vel = v3();
          e.rings.push({ x: e.pos.x, y: e.pos.y - 0.5, z: e.pos.z, r: 0.6, hit: false });
          to(e, 'stuck', 'slam');
        } else if (e.pos.y < ctx.killY) e.alive = false;
      } else if (k.t > THUMPER.stuck) { to(e, 'hang'); k.cool = 1.5; }
      return null;
    },
  },

  stutter: {
    hp: 5, radius: 0.58, walks: true, body: FEET, poise: 3, start: 'lag', winds: ['mark'],
    contact: (_e, k) => (k.mode === 'swipe' ? STUTTER.damage : 2),
    also: (e, k, you) => k.mode === 'swipe' && Math.hypot(Math.max(you.min.x, Math.min(e.pos.x, you.max.x)) - e.pos.x, Math.max(you.min.z, Math.min(e.pos.z, you.max.z)) - e.pos.z) < STUTTER.reach && you.min.y < e.pos.y + 1 && you.max.y > e.pos.y - 0.6,
    step(e, k, dt, ctx) {
      const sees = senses(e, ctx, STUTTER.range), y = flatTo(e, ctx.target);
      if (sees) e.aware = true;
      if (k.mode === 'lag') {
        if (e.aware) face(e, ctx.target);
        if (e.aware && e.grounded && k.t > STUTTER.lag && Math.abs(ctx.target.y - e.pos.y) < 6 && (y.d > STUTTER.step || mayGo(ctx))) {
          // Its next frame: nearer you, or on you
          const far = Math.min(STUTTER.step, Math.max(0.5, y.d - 0.4)), a0 = Math.atan2(y.z, y.x);
          for (const o of [y.d > STUTTER.step * 1.3 ? k.side * 0.45 : 0, 0, 0.6, -0.6, 1.2, -1.2]) {
            const p = { x: e.pos.x + Math.cos(a0 + o) * far, y: e.pos.y + 0.02, z: e.pos.z + Math.sin(a0 + o) * far };
            const fl = floorUnder({ x: p.x, y: p.y + 1.2, z: p.z }, ctx.solids, 3.5);
            if (fl === null) continue;
            p.y = fl + 0.52;
            if (ctx.solids.some((s) => boxesOverlap(bodyBox(p, FEET), s))) continue;
            k.at = p;
            k.side = -k.side as 1 | -1;
            to(e, 'mark', 'mark');
            break;
          }
          if (k.mode === 'lag') k.t = 0;
        }
      } else if (k.mode === 'mark') {
        if (wound(e, k, STUTTER.mark)) { e.pos = { ...k.at }; e.vel = v3(); to(e, 'swipe', 'snap'); }
      } else if (k.t > STUTTER.swipe) to(e, 'lag');
      e.vel.x = e.vel.z = 0;
      walk(e, dt, ctx, FEET, GRAVITY);
      return null;
    },
  },

  tank: {
    hp: 7, radius: 0.65, walks: true, body: FEET, poise: 4, start: 'drive', winds: ['wind'],
    contact: () => 2,
    step(e, k, dt, ctx) {
      const sees = senses(e, ctx, 30), y = flatTo(e, ctx.target);
      if (sees) e.aware = true;
      let vx = 0, vz = 0, out: EnemyShot | null = null;
      if (k.mode === 'drive' && e.aware) {
        const r = y.d > TANK.far ? 1 : y.d < TANK.near ? -1 : 0, x = r ? y.x * r : -y.z * k.side, z = r ? y.z * r : y.x * k.side, want = Math.atan2(-x, -z);
        e.yaw = turnToward(e.yaw, want, 2 * dt);
        const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
        if (ledgeAt(e, fx, fz, 1, ctx)) { k.side = -k.side as 1 | -1; e.yaw += Math.PI * dt; } else { vx = fx * TANK.drive; vz = fz * TANK.drive; }
        if (sees && k.cool <= 0 && y.d > 4 && mayGo(ctx)) to(e, 'wind', 'wind');
      } else if (k.mode === 'wind' && wound(e, k, TANK.wind)) {
        const T = TANK.flight, g = TANK.gravity, v = ctx.targetVel ?? v3(), from = { x: e.pos.x + y.x * 0.5, y: e.pos.y + 0.8, z: e.pos.z + y.z * 0.5 }, foot = floorUnder(ctx.target, ctx.solids) ?? ctx.target.y - 1.1;
        const at = { x: ctx.target.x + v.x * T * 0.5, y: foot + 0.1, z: ctx.target.z + v.z * T * 0.5 };
        out = { pos: from, vel: { x: (at.x - from.x) / T, y: (at.y - from.y + 0.5 * g * T * T) / T, z: (at.z - from.z) / T }, life: T, look: 'bomb', damage: TANK.damage, gravity: g, blast: TANK.blast, fuse: true, mark: at };
        to(e, 'drive', 'fire');
        k.cool = TANK.every + ctx.rng() * 0.6;
      }
      e.vel.x = vx; e.vel.z = vz;
      const hit = walk(e, dt, ctx, FEET, GRAVITY);
      if (hit.hitX || hit.hitZ) k.side = -k.side as 1 | -1;
      k.dir = v3(y.x, 0, y.z); // (its turret)
      return out;
    },
  },

  strider: {
    hp: 34, radius: 1.45, walks: true, body: { lo: v3(-0.95, -1.95, -0.95), hi: v3(0.95, 1.9, 0.95) }, poise: 22, start: 'stalk', winds: [],
    contact: (_e, k) => (k.mode === 'blade' ? STRIDER.blade.damage : 2),
    soft: (_e, k) => (k.mode === 'vent' ? 2 : 1),
    got: (e, k) => { if (k.mode === 'blade') to(e, 'vent', 'vent'); },
    step(e, k, dt, ctx) {
      const S = STRIDER, sees = senses(e, ctx, S.sees), y = flatTo(e, ctx.target);
      if (sees) e.aware = true;
      let vx = e.grounded ? 0 : e.vel.x, vz = e.grounded ? 0 : e.vel.z, out: EnemyShot | null = null;
      const gun = () => ({ x: e.pos.x - Math.sin(e.yaw) * 1.3 + Math.cos(e.yaw) * 1.1, y: e.pos.y + 0.75, z: e.pos.z - Math.cos(e.yaw) * 1.3 - Math.sin(e.yaw) * 1.1 });
      if (e.aware && k.mode !== 'blade' && k.mode !== 'vent') e.yaw = turnToward(e.yaw, Math.atan2(-y.x, -y.z), 4.5 * dt);
      // You've a bead on it: it's not there any more
      e.dodgeCool = Math.max(0, (e.dodgeCool ?? 0) - dt);
      if (k.mode === 'stalk' && e.grounded && e.dodgeCool <= 0 && ctx.firing && inSights(e.pos, ctx.firing.from, ctx.firing.dir, 0.16)) {
        k.side = ctx.rng() < 0.5 ? 1 : -1;
        if (ledgeAt(e, -y.z * k.side, y.x * k.side, 5, ctx)) k.side = -k.side as 1 | -1;
        k.dir = v3(-y.z * k.side, 0, y.x * k.side);
        to(e, 'dodge', 'dodge');
        e.dodgeCool = S.every;
      }
      switch (k.mode) {
        case 'stalk': {
          if (!e.aware) break;
          // Round you, at arm's length and then some
          const near = Math.max(-1, Math.min(1, (y.d - S.keep) / 5)), x = y.x * near - y.z * k.side * (1 - Math.abs(near) * 0.5), z = y.z * near + y.x * k.side * (1 - Math.abs(near) * 0.5), l = Math.hypot(x, z) || 1;
          const home = leash(e, e.pos.x + (x / l) * 2, e.pos.z + (z / l) * 2, S.leash), out = Math.hypot(home.x - e.pos.x - (x / l) * 2, home.z - e.pos.z - (z / l) * 2) > 0.1;
          if (ledgeAt(e, x / l, z / l, 1.6, ctx) || out) k.side = -k.side as 1 | -1;
          else { vx = (x / l) * S.walk; vz = (z / l) * S.walk; }
          if (sees && k.cool <= 0 && e.grounded && mayGo(ctx)) {
            // Which: in turn, but no blade from across town
            k.n = (k.n + 1) % 3;
            if (k.n === 2 && y.d > S.blade.near) k.n = 0;
            to(e, 'wind', 'wind');
          }
          break;
        }
        case 'dodge':
          vx = k.dir.x * S.dodge; vz = k.dir.z * S.dodge;
          if (ledgeAt(e, k.dir.x, k.dir.z, 1.4, ctx)) vx = vz = 0;
          if (k.t > S.dodging) to(e, 'stalk');
          break;
        case 'wind':
          if (!wound(e, k, S.wind)) break;
          k.spin = 0;
          if (k.n === 0) to(e, 'guns');
          else if (k.n === 1) { to(e, 'leap', 'leap'); e.vel.y = S.missiles.jump; }
          else { k.dir = v3(y.x, 0, y.z); to(e, 'blade', 'blade'); }
          break;
        case 'guns':
          if (k.t >= k.spin * S.guns.gap) {
            k.spin++;
            const from = gun(), d = leadAim(from, ctx.target, ctx.targetVel, S.guns.speed, S.guns.lead);
            out = shot(from, d, S.guns.speed, { damage: S.guns.damage });
            e.cue = 'shot';
          }
          if (k.spin >= S.guns.n) to(e, 'vent', 'vent');
          break;
        case 'leap':
          if (!k.spin && k.t >= S.missiles.at) {
            // Off the top of its jump: a rack of them, coming down where you are and all round it
            k.spin = 1;
            const M = S.missiles, T = M.flight, v = ctx.targetVel ?? v3(), foot = floorUnder(ctx.target, ctx.solids, 40) ?? ctx.target.y - 1.5;
            e.volley = Array.from({ length: M.n }, (_, i) => {
              const a = (i / (M.n - 1)) * Math.PI * 2 + e.phase, q = i === 0 ? 0 : M.spread, late = T + i * 0.09;
              const at = { x: ctx.target.x + v.x * T * 0.45 + Math.cos(a) * q, y: foot + 0.1, z: ctx.target.z + v.z * T * 0.45 + Math.sin(a) * q };
              const from = { x: e.pos.x + (i % 2 ? 0.9 : -0.9), y: e.pos.y + 1.9, z: e.pos.z };
              return { pos: from, vel: { x: (at.x - from.x) / late, y: (at.y - from.y + 0.5 * M.gravity * late * late) / late, z: (at.z - from.z) / late }, life: late, look: 'bomb' as const, damage: M.damage, gravity: M.gravity, blast: M.blast, fuse: true, mark: at };
            });
            e.cue = 'missiles';
          }
          if (k.spin && e.grounded && k.t > 0.6) to(e, 'vent', 'vent');
          break;
        case 'blade':
          vx = k.dir.x * S.blade.speed; vz = k.dir.z * S.blade.speed;
          e.yaw = Math.atan2(-k.dir.x, -k.dir.z);
          if (k.t > S.blade.time || ledgeAt(e, k.dir.x, k.dir.z, 1.6, ctx)) to(e, 'vent', 'vent');
          break;
        case 'vent':
          if (k.t > S.vent) { to(e, 'stalk'); k.cool = S.rest + ctx.rng() * 0.5; }
          break;
      }
      e.vel.x = vx; e.vel.z = vz;
      const hit = walk(e, dt, ctx, KIN.strider.body, GRAVITY + 8);
      if (hit.hitX || hit.hitZ) { if (k.mode === 'blade') to(e, 'vent', 'vent'); else k.side = -k.side as 1 | -1; }
      return out;
    },
  },

  crane: {
    hp: 3, radius: 0.52, walks: false, body: ball(0.3), poise: 2, start: 'wing', winds: ['fold'],
    contact: (_e, k) => (k.mode === 'dart' ? CRANE.damage : k.mode === 'stuck' ? 0 : 2),
    soft: (_e, k) => (k.mode === 'stuck' ? 1.5 : 1),
    got: (e, k) => { if (k.mode === 'dart') { to(e, 'wing'); k.cool = 2; e.vel = v3(0, 6, 0); } },
    step(e, k, dt, ctx) {
      const sees = senses(e, ctx, 28);
      if (sees) e.aware = true;
      if (k.mode === 'wing') {
        const a = Math.atan2(e.pos.z - ctx.target.z, e.pos.x - ctx.target.x) + 0.55 * k.side, g = e.aware ? leash(e, ctx.target.x + Math.cos(a) * CRANE.ring, ctx.target.z + Math.sin(a) * CRANE.ring, CRANE.leash) : { x: e.spawn.x + Math.cos(ctx.time * 0.5 + e.phase) * 2, z: e.spawn.z + Math.sin(ctx.time * 0.5 + e.phase) * 2 };
        const hy = (e.aware ? ctx.target.y + CRANE.high - 1.2 : e.spawn.y) + Math.sin(ctx.time * 2 + e.phase) * 0.5, dx = g.x - e.pos.x, dy = hy - e.pos.y, dz = g.z - e.pos.z, d = Math.hypot(dx, dz) || 1, s = Math.min(CRANE.speed, d * 2);
        const hit = fly(e, dt, ctx, (dx / d) * s, Math.max(-5, Math.min(5, dy * 2)), (dz / d) * s, 2.5);
        if (hit.hitX || hit.hitZ) k.side = -k.side as 1 | -1;
        if (Math.hypot(e.vel.x, e.vel.z) > 0.4) e.yaw = turnToward(e.yaw, Math.atan2(-e.vel.x, -e.vel.z), 4 * dt);
        if (sees && k.cool <= 0 && mayGo(ctx)) to(e, 'fold', 'wind');
      } else if (k.mode === 'fold') {
        fly(e, dt, ctx, 0, 0.3, 0, 7);
        k.dir = leadAim(e.pos, ctx.target, ctx.targetVel, CRANE.dart, 0.35);
        face(e, ctx.target);
        if (wound(e, k, CRANE.wind)) to(e, 'dart', 'dart');
      } else if (k.mode === 'dart') {
        e.vel = { x: k.dir.x * CRANE.dart, y: k.dir.y * CRANE.dart, z: k.dir.z * CRANE.dart };
        const hit = moveAndCollide(e.pos, KIN.crane.body, { x: e.vel.x * dt, y: e.vel.y * dt, z: e.vel.z * dt }, ctx.solids);
        if (hit.hitX || hit.hitY || hit.hitZ) { e.vel = v3(); to(e, 'stuck', 'stick'); } else if (k.t > CRANE.time) { to(e, 'wing'); k.cool = 1.8; }
      } else if (k.t > CRANE.stuck) { to(e, 'wing', 'unfold'); k.cool = 1.8; e.vel = v3(0, 5, 0); }
      return null;
    },
  },

  needle: {
    hp: 4, radius: 0.5, walks: false, body: ball(0.3), poise: 2.4, start: 'rest', winds: ['wind'],
    contact: () => NEEDLE.damage,
    also: (_e, k, you) => k.threads.some((q) => rayVsBox(q.a, { x: q.b.x - q.a.x, y: q.b.y - q.a.y, z: q.b.z - q.a.z }, { min: { x: you.min.x - 0.05, y: you.min.y - 0.05, z: you.min.z - 0.05 }, max: { x: you.max.x + 0.05, y: you.max.y + 0.05, z: you.max.z + 0.05 } }, 1) !== null),
    step(e, k, dt, ctx) {
      for (let i = k.threads.length - 1; i >= 0; i--) if ((k.threads[i].left -= dt) <= 0) k.threads.splice(i, 1);
      const sees = senses(e, ctx, 22), y = flatTo(e, ctx.target);
      if (sees) e.aware = true;
      if (k.mode === 'rest') {
        // It hangs a little over the floor (yours, when you're on the same one)
        const fl = floorUnder(e.pos, ctx.solids, 6), hy = e.aware && fl !== null ? fl + NEEDLE.high : e.spawn.y, r = !e.aware ? 0 : y.d > 9 ? 1 : y.d < 5 ? -1 : 0, g = leash(e, e.pos.x + y.x * r, e.pos.z + y.z * r, NEEDLE.leash);
        fly(e, dt, ctx, (g.x - e.pos.x) * NEEDLE.drift + (e.aware && !r ? -y.z * k.side * NEEDLE.drift : 0), Math.max(-4, Math.min(4, (hy - e.pos.y) * 3)), (g.z - e.pos.z) * NEEDLE.drift + (e.aware && !r ? y.x * k.side * NEEDLE.drift : 0));
        face(e, ctx.target);
        if (sees && k.cool <= 0 && k.t > NEEDLE.rest && y.d < 14 && mayGo(ctx)) to(e, 'wind', 'wind');
      } else if (k.mode === 'wind') {
        fly(e, dt, ctx, 0, 0, 0, 9);
        face(e, ctx.target);
        if (wound(e, k, NEEDLE.wind)) {
          // Past you, close by, first one side and then the other
          const s = k.side * 0.9, aim = { x: ctx.target.x - y.z * s, z: ctx.target.z + y.x * s }, u = flatTo(e, { x: aim.x, y: 0, z: aim.z });
          k.dir = v3(u.x, 0, u.z);
          k.n = clear(e.pos, k.dir, Math.min(NEEDLE.most, u.d + NEEDLE.past), ctx.solids) - 0.4;
          k.side = -k.side as 1 | -1;
          k.from = { ...e.pos };
          to(e, 'sew', 'sew');
        }
      } else if (k.mode === 'sew') {
        e.vel = { x: k.dir.x * NEEDLE.speed, y: 0, z: k.dir.z * NEEDLE.speed };
        const hit = moveAndCollide(e.pos, KIN.needle.body, { x: e.vel.x * dt, y: 0, z: e.vel.z * dt }, ctx.solids);
        e.yaw = Math.atan2(-k.dir.x, -k.dir.z);
        if (hit.hitX || hit.hitZ || Math.hypot(e.pos.x - k.from.x, e.pos.z - k.from.z) >= k.n) {
          // Pulled tight: now it's hot
          k.threads.push({ a: { x: k.from.x, y: k.from.y - NEEDLE.low, z: k.from.z }, b: { x: e.pos.x, y: e.pos.y - NEEDLE.low, z: e.pos.z }, left: NEEDLE.thread });
          if (k.threads.length > 2) k.threads.shift();
          e.vel = v3();
          k.cool = 1.5;
          to(e, 'rest', 'tight');
        }
      }
      return null;
    },
  },

  moon: {
    hp: 5, radius: 0.55, walks: false, body: ball(0.45), poise: 3, start: 'turn', winds: ['wind'],
    contact: () => 3,
    guard: (_e, k, dir) => {
      const a = Math.atan2(-dir.z, -dir.x);
      for (let i = 0; i < k.n; i++) { let d = a - moonPlate(k, i); d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < MOON.cover) return true; }
      return false;
    },
    step(e, k, dt, ctx) {
      const sees = senses(e, ctx, 26), y = flatTo(e, ctx.target);
      if (sees) e.aware = true;
      k.spin += MOON.turn * k.side * dt * (k.mode === 'wind' ? 3 : 1);
      const r = !e.aware ? 0 : y.d > MOON.keep + 2 ? 1 : y.d < MOON.keep - 3 ? -1 : 0, g = leash(e, e.pos.x + y.x * r, e.pos.z + y.z * r, MOON.leash);
      fly(e, dt, ctx, (g.x - e.pos.x) * MOON.drift, Math.max(-2, Math.min(2, (e.aware ? ctx.target.y + 0.9 : e.spawn.y) + Math.sin(ctx.time * 1.3 + e.phase) * 0.4 - e.pos.y)), (g.z - e.pos.z) * MOON.drift, 2);
      face(e, ctx.target);
      if (k.mode === 'turn') {
        if (sees && k.cool <= 0 && mayGo(ctx)) to(e, 'wind', 'wind');
      } else if (k.mode === 'wind') {
        if (wound(e, k, MOON.wind)) {
          k.n--;
          k.cool = MOON.every;
          to(e, k.n ? 'turn' : 'bare', 'throw');
          const dir = leadAim(e.pos, ctx.target, ctx.targetVel, MOON.speed, 0.5);
          return shot({ x: e.pos.x + dir.x * 1.1, y: e.pos.y + dir.y * 1.1, z: e.pos.z + dir.z * 1.1 }, dir, MOON.speed, { look: 'block', damage: MOON.damage });
        }
      } else if (k.t > MOON.bare) { k.n = MOON.plates; k.cool = 1.4; to(e, 'turn', 'plates'); }
      return null;
    },
  },
};

/** Which way plate `i` of a moon is from it (radians, x toward z). */
export const moonPlate = (k: KinState, i: number): number => k.spin + (i / MOON.plates) * Math.PI * 2;

/** One of the stages' own? */
export const kinOf = (kind: string): Kin | undefined => KIN[kind as KinKind];
/** Is it on foot? */
export const KIN_WALKS = (kind: string): boolean => !!kinOf(kind)?.walks;

/** A stagger stops what it was winding up to. */
export function reelKin(e: Enemy): void {
  const d = kinOf(e.kind), k = e.k;
  if (d && k && d.winds.includes(k.mode)) { k.mode = d.start; k.t = 0; k.cool = Math.max(k.cool, 0.7); }
}
