// RAY, CULL's fourth lieutenant (docs/story.md): a sniper in a tower. Everything it sees, it hits.
// Its gaze is a beam you can see, sweeping. Step into it where it has a clear line to you and it locks on:
// the beam snaps to you and tracks you, and a moment later it fires. Break the line (get something solid
// between you) before it does, and the shot hits that instead, or nothing. Cover that can break, breaks.
//  - Before the fight (dormant) it watches the canyon from the tower's rim, its gaze running along the
//    level's `gaze` route and holding where it's marked to.
//  - In the fight, on the tower top: the gaze roams the roof. Its lens is only open while it locks on
//    and for a moment after it fires: the only time shots hurt it (otherwise they glance off). After a
//    couple of shots it hops to another perch. At half health it's quicker, and fires a fan of shots too.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import type { PathPoint } from './level';

export const RAY = {
  hp: 20,
  /** Its body, from the feet: the lens is up top. */
  eyeHeight: 2.3,
  centreY: 1.5,
  radius: 0.8,
  height: 2.7,
  introTime: 2.2,
  /** How fast the gaze moves along (m/s): [before the fight, in it] and [normal, half health]. */
  sweepSpeed: 8,
  roamSpeed: [6, 8],
  /** Seconds it holds its gaze where the route says to. */
  hold: 1.4,
  /** You're in the beam within this angle of it (radians), or this close to where it lands. */
  cone: 0.06,
  spot: 2.2,
  lockTime: [1.3, 1.0],
  /** How quickly the locked beam follows you (per second). */
  track: 9,
  /** Out of its sight this long while it's locked on, and it gives up. */
  lose: 0.5,
  cool: [1.5, 1.2],
  snipeDamage: 7,
  shotsPerPerch: [2, 1],
  hopTime: 0.9,
  fanCount: 5,
  fanSpread: 0.16,
  fanSpeed: 13,
  fanDamage: 2,
  contactDamage: 3,
  dyingTime: 2.6,
};

/** What the sim answers about the line from `a` to `b`: clear, or what's in the way (and whether it breaks). */
export type Sight = { clear: true } | { clear: false; at: Vec3; group?: string };

export interface RayState {
  /** Where the beam lands right now. */
  gaze: Vec3;
  /** Where the sweep is heading. */
  target: Vec3;
  /** Before the fight: the route its gaze runs along, there and back. */
  route: PathPoint[];
  leg: number;
  dirn: 1 | -1;
  holdT: number;
  /** What its eye is doing: sweeping, locked on, cooling after a shot. */
  look: 'sweep' | 'lock' | 'cool';
  lookT: number;
  /** Seconds it's been locked on without a line to you. */
  lost: number;
  perches: Vec3[];
  perch: number;
  /** Shots fired from this perch. */
  shots: number;
  hopFrom: Vec3;
  hopTo: Vec3;
}

export interface RayOut {
  /** It just saw you: the beam locks on. */
  spotted: boolean;
  /** It lost you. */
  lost: boolean;
  /** It fired: from its lens to where the shot ended. `hit`: it hit you. `group`: cover it broke. */
  snipe: { from: Vec3; to: Vec3; hit: boolean; group?: string } | null;
  shots: EnemyShot[];
  /** A hop to another perch started. */
  hopped: boolean;
}

const half = (b: Boss) => b.hp <= RAY.hp / 2;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[half(b) ? 1 : 0];
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

/** Its perches: where it starts (on the rim), and the roof's far corners. */
function perchesOf(spawn: BossSpawn): Vec3[] {
  const a = spawn.arena;
  if (!a.length) return [{ ...spawn.pos }];
  const by = (f: (p: Vec3) => number) => a.reduce((m, p) => (f(p) > f(m) ? p : m), a[0]);
  const out = [{ ...spawn.pos }];
  for (const p of [by((q) => -q.x - q.z), by((q) => q.x - q.z), by((q) => q.x + q.z), by((q) => -q.x + q.z)]) {
    if (out.every((o) => dist(o, p) > 3)) out.push({ ...p });
  }
  return out;
}

export function createRay(spawn: BossSpawn, route: PathPoint[] = []): RayState {
  const start = route[0]?.pos ?? spawn.pos;
  return {
    gaze: { ...start },
    target: { ...start },
    route,
    leg: 0,
    dirn: 1,
    holdT: route[0]?.hold ? RAY.hold : 0,
    look: 'sweep',
    lookT: 0,
    lost: 0,
    perches: perchesOf(spawn),
    perch: 0,
    shots: 0,
    hopFrom: { ...spawn.pos },
    hopTo: { ...spawn.pos },
  };
}

export const rayEye = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + RAY.eyeHeight, z: b.pos.z });
export const rayCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + RAY.centreY, z: b.pos.z });
export const rayTangible = (b: Boss) => b.mode === 'idle';
/** Its lens is open (shots hurt it): while it locks on, and just after it fires. */
export const rayOpen = (b: Boss) => b.mode === 'idle' && b.ray!.look !== 'sweep';
/** Is it watching at all (not mid-hop, waking, or dead)? */
export const rayWatching = (b: Boss) => b.mode === 'dormant' || b.mode === 'idle';

export function rayTouches(b: Boss, box: Box): boolean {
  if (b.mode === 'dying' || b.mode === 'dead' || b.mode === 'dormant') return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < b.pos.y + RAY.height && box.max.y > b.pos.y && Math.hypot(cx - b.pos.x, cz - b.pos.z) < RAY.radius;
}

/** Moves `p` toward `to` by up to `step`; true once it's there. */
function approach(p: Vec3, to: Vec3, step: number): boolean {
  const d = dist(p, to);
  if (d <= step) {
    p.x = to.x;
    p.y = to.y;
    p.z = to.z;
    return true;
  }
  const k = step / d;
  p.x += (to.x - p.x) * k;
  p.y += (to.y - p.y) * k;
  p.z += (to.z - p.z) * k;
  return false;
}

/** The sweep: along the route (before the fight), or roaming the roof (in it). */
function sweep(b: Boss, r: RayState, dt: number, ctx: BossContext): void {
  if (r.holdT > 0) {
    r.holdT -= dt;
    return;
  }
  const awake = b.mode !== 'dormant';
  if (!approach(r.gaze, r.target, (awake ? pick(b, RAY.roamSpeed) : RAY.sweepSpeed) * dt)) return;
  if (awake || !r.route.length) {
    // Somewhere else on the roof
    const a = b.arena;
    if (a.length) r.target = { ...a[Math.floor(ctx.rng() * a.length)] };
    r.holdT = 0.25;
    return;
  }
  // The next point on the route, there and back
  if (r.route.length > 1) {
    if (r.leg + r.dirn < 0 || r.leg + r.dirn >= r.route.length) r.dirn = r.dirn === 1 ? -1 : 1;
    r.leg += r.dirn;
  }
  const p = r.route[r.leg];
  r.target = { ...p.pos };
  if (p.hold) r.holdT = RAY.hold;
}

/** Are you in the beam: close to its line, or near where it lands? */
function inBeam(r: RayState, eye: Vec3, ctx: BossContext): boolean {
  const g = { x: r.gaze.x - eye.x, y: r.gaze.y - eye.y, z: r.gaze.z - eye.z };
  const c = { x: ctx.chest.x - eye.x, y: ctx.chest.y - eye.y, z: ctx.chest.z - eye.z };
  const gl = Math.hypot(g.x, g.y, g.z) || 1;
  const cl = Math.hypot(c.x, c.y, c.z) || 1;
  const cos = (g.x * c.x + g.y * c.y + g.z * c.z) / (gl * cl);
  if (cos > Math.cos(RAY.cone)) return true;
  return Math.hypot(r.gaze.x - ctx.feet.x, r.gaze.z - ctx.feet.z) < RAY.spot && Math.abs(r.gaze.y - ctx.feet.y) < 2.5;
}

function fan(eye: Vec3, chest: Vec3): EnemyShot[] {
  const dx = chest.x - eye.x, dy = chest.y - eye.y, dz = chest.z - eye.z;
  const base = Math.atan2(dx, dz);
  const pitch = Math.atan2(dy, Math.hypot(dx, dz) || 1);
  const shots: EnemyShot[] = [];
  for (let i = 0; i < RAY.fanCount; i++) {
    const a = base + (i - (RAY.fanCount - 1) / 2) * RAY.fanSpread;
    const s = RAY.fanSpeed;
    shots.push({
      pos: { ...eye },
      vel: { x: Math.sin(a) * Math.cos(pitch) * s, y: Math.sin(pitch) * s, z: Math.cos(a) * Math.cos(pitch) * s },
      life: ENEMY_SHOT.life,
      look: 'pellet',
      damage: RAY.fanDamage,
    });
  }
  return shots;
}

/** The eye: sweep until it sees you, lock on, fire, cool. */
function watch(b: Boss, r: RayState, dt: number, ctx: BossContext, out: RayOut): void {
  const eye = rayEye(b);
  const sight = ctx.sight ?? (() => ({ clear: true }) as Sight);
  r.lookT += dt;
  switch (r.look) {
    case 'sweep':
      sweep(b, r, dt, ctx);
      if (inBeam(r, eye, ctx) && sight(eye, ctx.chest).clear) {
        r.look = 'lock';
        r.lookT = 0;
        r.lost = 0;
        out.spotted = true;
      }
      break;
    case 'lock': {
      // The beam follows you
      const k = Math.min(1, RAY.track * dt);
      r.gaze.x += (ctx.chest.x - r.gaze.x) * k;
      r.gaze.y += (ctx.chest.y - r.gaze.y) * k;
      r.gaze.z += (ctx.chest.z - r.gaze.z) * k;
      const seen = sight(eye, ctx.chest);
      r.lost = seen.clear ? 0 : r.lost + dt;
      if (r.lost >= RAY.lose) {
        r.look = 'sweep';
        r.lookT = 0;
        r.target = { ...r.gaze };
        r.holdT = 0.6; // it stares where it lost you
        out.lost = true;
        break;
      }
      if (r.lookT < pick(b, RAY.lockTime)) break;
      // Fire: down the line to you, into whatever's in the way
      out.snipe = seen.clear
        ? { from: eye, to: { ...ctx.chest }, hit: true }
        : { from: eye, to: seen.at, hit: false, ...(seen.group ? { group: seen.group } : {}) };
      if (b.mode === 'idle' && half(b)) out.shots.push(...fan(eye, ctx.chest));
      r.look = 'cool';
      r.lookT = 0;
      r.shots++;
      break;
    }
    case 'cool':
      if (r.lookT >= pick(b, RAY.cool)) {
        r.look = 'sweep';
        r.lookT = 0;
        r.target = { ...r.gaze };
        r.holdT = 0;
      }
      break;
  }
}

export function stepRay(b: Boss, dt: number, ctx: BossContext): RayOut {
  const r = b.ray!;
  const out: RayOut = { spotted: false, lost: false, snipe: null, shots: [], hopped: false };
  if (rayWatching(b) || b.mode === 'intro') b.yaw = Math.atan2(-(r.gaze.x - b.pos.x), -(r.gaze.z - b.pos.z));
  switch (b.mode) {
    case 'dead':
      break;
    case 'dormant':
      watch(b, r, dt, ctx, out);
      break;
    case 'intro':
      // It turns round to look at you, and stops watching the canyon
      r.look = 'sweep';
      r.gaze = { ...ctx.chest };
      r.target = { ...ctx.chest };
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (RAY.introTime - 0.4)));
      if (b.t >= RAY.introTime) {
        setMode(b, 'idle');
        r.shots = 0;
        r.holdT = 0.5;
      }
      break;
    case 'idle':
      watch(b, r, dt, ctx, out);
      if (r.look === 'sweep' && r.shots >= pick(b, RAY.shotsPerPerch) && r.perches.length > 1) {
        // Off to another perch: the furthest from you, mostly
        const others = r.perches.map((p, i) => ({ p, i })).filter((o) => o.i !== r.perch);
        others.sort((x, y) => Math.hypot(y.p.x - ctx.feet.x, y.p.z - ctx.feet.z) - Math.hypot(x.p.x - ctx.feet.x, x.p.z - ctx.feet.z));
        const next = others[ctx.rng() < 0.7 ? 0 : others.length - 1];
        r.hopFrom = { ...b.pos };
        r.hopTo = { ...next.p };
        r.perch = next.i;
        r.shots = 0;
        setMode(b, 'hop');
        out.hopped = true;
      }
      break;
    case 'hop': {
      const k = Math.min(1, b.t / RAY.hopTime);
      b.pos = {
        x: r.hopFrom.x + (r.hopTo.x - r.hopFrom.x) * k,
        y: r.hopFrom.y + (r.hopTo.y - r.hopFrom.y) * k + Math.sin(k * Math.PI) * 3,
        z: r.hopFrom.z + (r.hopTo.z - r.hopFrom.z) * k,
      };
      if (k >= 1) {
        setMode(b, 'idle');
        r.look = 'sweep';
        r.target = { ...ctx.feet };
        r.holdT = 0.3;
      }
      break;
    }
    case 'dying':
      r.look = 'sweep';
      if (b.t >= RAY.dyingTime) setMode(b, 'dead');
      break;
  }
  return out;
}
