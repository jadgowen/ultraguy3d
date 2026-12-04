// RAY, CULL's fourth lieutenant (docs/story.md): a sniper in a tower. Everything it sees, it hits.
// Its gaze is a beam you can see. Step into it where it has a clear line to you and it locks on.
//  - Before the fight (dormant) it watches the canyon from the tower's rim, its gaze running along the
//    level's `gaze` route and holding where it's marked to. Locked on, the beam snaps to you and follows
//    you; a moment later it fires. Break the line (get something solid between you) before it does.
//  - On the tower top, a duel:
//    - hunt: its beam sweeps back and forth across where you are, closing in. Out in the open it finds
//      you quickly; behind a pillar, it can't.
//    - lock: the beam turns red and follows you, but only so fast: run across its line and you can
//      outrun it. Then it stops dead and flashes white (it's committed), and fires straight down the line
//      where it stopped: step off the line, or get a pillar between you. Its shot breaks the pillar.
//    - vent: having fired, it overheats: its iris wide open, steam from its vents. The time to hit it.
//      (Shots land while it's aiming, too, if you dare stay in its line.)
//    - flares: hide behind cover too long and it lobs flares where you are (a ring marks each); they
//      burst a moment later. Move.
//    - too close: its lens flares white and it blasts everything round it, then leaps to another
//      perch. It leaps after a couple of shots, too.
//    - at half health it draws itself up taller, and fires in bursts of three.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import type { EnemyShot } from './enemies';
import type { PathPoint } from './level';

export const RAY = {
  hp: 20,
  /** Its body, from the feet: the lens is up top. */
  eyeHeight: 2.3,
  centreY: 1.5,
  radius: 0.8,
  height: 2.7,
  introTime: 2.2,
  /** How fast the gaze moves along (m/s): before the fight, and hunting you in it [normal, half health]. */
  sweepSpeed: 8,
  roamSpeed: [7, 9],
  /** How far either side of you its hunting sweep swings. */
  huntWidth: 3,
  /** Seconds it holds its gaze where the route says to. */
  hold: 1.4,
  /** You're in the beam within this angle of it (radians), or this close to where it lands. */
  cone: 0.06,
  spot: 2.2,
  /** Seconds it takes to lock on, before it commits. */
  lockTime: [1.3, 1.0],
  /** Before the fight, how quickly the locked beam follows you (per second). */
  track: 9,
  /** In the fight, how fast the locked beam can follow you (m/s): you run at 7. */
  trackSpeed: [5, 6],
  /** Further than this off the beam, and it's losing you. */
  slip: 2,
  /** Out of its sight (or its beam) this long while it's locked on, and it gives up. */
  lose: 0.5,
  /** Committed: the beam stops dead and flashes this long, then it fires down it. */
  commit: [0.4, 0.32],
  /** The shot catches you this close to its line. */
  hitRadius: 0.75,
  /** Vents after firing (lens open): [normal, half health]. */
  cool: [1.8, 1.5],
  /** In a burst (half health): shots, and the re-aim between them. */
  burst: [1, 3],
  reaim: 0.45,
  snipeDamage: 7,
  shotsPerPerch: [2, 2],
  hopTime: 0.9,
  /** Hidden from it this long, and it lobs flares where you are. */
  hideLimit: [3, 2.2],
  flares: [1, 3],
  flareTime: 1.2,
  flareSpread: 2.6,
  flareRadius: 2.2,
  flareDamage: 4,
  /** Too close: this near it, this long, and it flares; the blast's reach. */
  close: 3,
  closeTime: 0.5,
  pulseWarn: 0.55,
  pulseRadius: 3.2,
  pulseDamage: 3,
  phaseTime: 1.6,
  contactDamage: 3,
  dyingTime: 2.6,
};

/** What the sim answers about the line from `a` to `b`: clear, or what's in the way (and whether it breaks). */
export type Sight = { clear: true } | { clear: false; at: Vec3; group?: string };

export interface RayFlare {
  from: Vec3;
  to: Vec3;
  t: number;
}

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
  /** What its eye is doing: sweeping, locked on, committed (aim), venting after a shot. */
  look: 'sweep' | 'lock' | 'aim' | 'cool';
  lookT: number;
  /** Seconds it's been locked on without a line to you. */
  lost: number;
  perches: Vec3[];
  perch: number;
  /** Shots fired from this perch. */
  shots: number;
  hopFrom: Vec3;
  hopTo: Vec3;
  /** Its hunting sweep: which side of you it's swinging to. */
  swing: 1 | -1;
  /** Seconds you've been hidden from it, in the fight. */
  hidden: number;
  /** Seconds you've been right up close. */
  closeT: number;
  /** Shots left in this burst. */
  burstLeft: number;
  flares: RayFlare[];
  /** Drawn up taller (half health). */
  raged: boolean;
}

export interface RayOut {
  /** It just saw you: the beam locks on. */
  spotted: boolean;
  /** It lost you. */
  lost: boolean;
  /** It committed: the beam stopped dead, and it's about to fire. */
  committed: boolean;
  /** It fired: from its lens to where the shot ended. `hit`: it hit you. `group`: cover it broke. */
  snipe: { from: Vec3; to: Vec3; hit: boolean; group?: string } | null;
  shots: EnemyShot[];
  /** A hop to another perch started. */
  hopped: boolean;
  /** Flares lobbed (from), and flares that burst (where). */
  lobbed: Vec3 | null;
  bursts: Vec3[];
  /** Its lens flared, blasting round it; it drew itself up (half health). */
  pulsed: Vec3 | null;
  phased: Vec3 | null;
}

const half = (b: Boss) => !!b.ray?.raged;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[half(b) ? 1 : 0];
const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);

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
    swing: 1,
    hidden: 0,
    closeT: 0,
    burstLeft: 0,
    flares: [],
    raged: false,
  };
}

export const rayEye = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + RAY.eyeHeight, z: b.pos.z });
export const rayCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + RAY.centreY, z: b.pos.z });
export const rayTangible = (b: Boss) => b.mode === 'idle' || b.mode === 'pulse' || b.mode === 'phase';
/** Its iris is open (shots hurt it): while it aims, and while it vents after firing. */
export const rayOpen = (b: Boss) => b.mode === 'idle' && b.ray!.look !== 'sweep';
/** Is it watching at all (not mid-hop, waking, or dead)? */
export const rayWatching = (b: Boss) => b.mode === 'dormant' || b.mode === 'idle';

export function rayTouches(b: Boss, box: Box): boolean {
  if (b.mode === 'dying' || b.mode === 'dead' || b.mode === 'dormant') return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < b.pos.y + RAY.height && box.max.y > b.pos.y && Math.hypot(cx - b.pos.x, cz - b.pos.z) < RAY.radius;
}

/** Caught in a flare's burst, or its lens's blast? */
export const flareHits = (at: Vec3, feet: Vec3): boolean => flat(at, feet) < RAY.flareRadius && Math.abs(feet.y - at.y) < 2;
export const pulseHits = (at: Vec3, feet: Vec3): boolean => flat(at, feet) < RAY.pulseRadius && Math.abs(feet.y - at.y) < 3;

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

/** Before the fight: the sweep along the route, there and back. */
function sweepRoute(r: RayState, dt: number): void {
  if (r.holdT > 0) {
    r.holdT -= dt;
    return;
  }
  if (!approach(r.gaze, r.target, RAY.sweepSpeed * dt) || !r.route.length) return;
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

const sightOf = (ctx: BossContext) => ctx.sight ?? (() => ({ clear: true }) as Sight);

/** Before the fight: sweep until it sees you, lock on, fire, cool. */
function watch(b: Boss, r: RayState, dt: number, ctx: BossContext, out: RayOut): void {
  const eye = rayEye(b);
  const sight = sightOf(ctx);
  r.lookT += dt;
  switch (r.look) {
    case 'sweep':
      sweepRoute(r, dt);
      if (inBeam(r, eye, ctx) && sight(eye, ctx.chest).clear) {
        r.look = 'lock';
        r.lookT = 0;
        r.lost = 0;
        out.spotted = true;
      }
      break;
    case 'lock':
    case 'aim': {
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
      if (r.lookT < RAY.lockTime[0]) break;
      // Fire: down the line to you, into whatever's in the way
      out.snipe = seen.clear
        ? { from: eye, to: { ...ctx.chest }, hit: true }
        : { from: eye, to: seen.at, hit: false, ...(seen.group ? { group: seen.group } : {}) };
      r.look = 'cool';
      r.lookT = 0;
      r.shots++;
      break;
    }
    case 'cool':
      if (r.lookT >= RAY.cool[0]) {
        r.look = 'sweep';
        r.lookT = 0;
        r.target = { ...r.gaze };
        r.holdT = 0;
      }
      break;
  }
}

/** Where its hunting sweep swings to next: across where you are, to one side of you. */
function huntTarget(b: Boss, r: RayState, ctx: BossContext): Vec3 {
  const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  const w = RAY.huntWidth * r.swing;
  return { x: ctx.feet.x + (-dz / d) * w, y: ctx.feet.y, z: ctx.feet.z + (dx / d) * w };
}

/** The shot down the line where it stopped: does it catch you, or what does it hit? */
function fire(b: Boss, r: RayState, ctx: BossContext): NonNullable<RayOut['snipe']> {
  const eye = rayEye(b);
  const d = { x: r.gaze.x - eye.x, y: r.gaze.y - eye.y, z: r.gaze.z - eye.z };
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  const dir = { x: d.x / len, y: d.y / len, z: d.z / len };
  const far = { x: eye.x + dir.x * 40, y: eye.y + dir.y * 40, z: eye.z + dir.z * 40 };
  const s = sightOf(ctx)(eye, far);
  const end = s.clear ? far : s.at;
  const reach = dist(eye, end);
  const c = { x: ctx.chest.x - eye.x, y: ctx.chest.y - eye.y, z: ctx.chest.z - eye.z };
  const along = c.x * dir.x + c.y * dir.y + c.z * dir.z;
  const off = Math.hypot(c.x - dir.x * along, c.y - dir.y * along, c.z - dir.z * along);
  if (along > 0 && along < reach + 0.3 && off < RAY.hitRadius) return { from: eye, to: { ...ctx.chest }, hit: true };
  return { from: eye, to: end, hit: false, ...(!s.clear && s.group ? { group: s.group } : {}) };
}

/** In the fight: hunt, lock, commit, fire, vent. */
function duel(b: Boss, r: RayState, dt: number, ctx: BossContext, out: RayOut): void {
  const eye = rayEye(b);
  const sight = sightOf(ctx);
  const seen = sight(eye, ctx.chest).clear;
  r.lookT += dt;
  switch (r.look) {
    case 'sweep':
      // Hunting: back and forth across where you are
      if (r.holdT > 0) r.holdT -= dt;
      else if (approach(r.gaze, r.target, pick(b, RAY.roamSpeed) * dt)) {
        r.swing = r.swing === 1 ? -1 : 1;
        r.target = huntTarget(b, r, ctx);
      }
      // Keep heading for where you are now, not where you were
      if (r.holdT <= 0 && r.lookT > 0.3) {
        const t = huntTarget(b, r, ctx);
        r.target.x += (t.x - r.target.x) * Math.min(1, dt * 3);
        r.target.y = t.y;
        r.target.z += (t.z - r.target.z) * Math.min(1, dt * 3);
      }
      if (seen && inBeam(r, eye, ctx)) {
        r.look = 'lock';
        r.lookT = 0;
        r.lost = 0;
        r.hidden = 0;
        r.burstLeft = pick(b, RAY.burst);
        out.spotted = true;
        break;
      }
      // Hiding from it? It'll flush you out
      r.hidden = seen ? 0 : r.hidden + dt;
      if (r.hidden >= pick(b, RAY.hideLimit)) {
        r.hidden = 0;
        const n = pick(b, RAY.flares);
        const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        for (let i = 0; i < n; i++) {
          const o = (i - (n - 1) / 2) * RAY.flareSpread;
          const to = { x: ctx.feet.x + (-dz / d) * o, y: ctx.feet.y, z: ctx.feet.z + (dx / d) * o };
          r.flares.push({ from: { ...eye }, to, t: 0 });
        }
        out.lobbed = { ...eye };
      }
      break;
    case 'lock': {
      // The beam follows you, but only so fast
      approach(r.gaze, ctx.chest, pick(b, RAY.trackSpeed) * dt);
      const slipped = dist(r.gaze, ctx.chest) > RAY.slip;
      r.lost = seen && !slipped ? 0 : r.lost + dt;
      if (r.lost >= RAY.lose) {
        r.look = 'sweep';
        r.lookT = 0;
        r.target = { ...r.gaze };
        r.holdT = 0.4; // it stares where it lost you
        out.lost = true;
        break;
      }
      if (r.lookT >= pick(b, RAY.lockTime)) {
        // Committed: the beam stops dead
        r.look = 'aim';
        r.lookT = 0;
        out.committed = true;
      }
      break;
    }
    case 'aim':
      if (r.lookT < pick(b, RAY.commit)) break;
      out.snipe = fire(b, r, ctx);
      r.burstLeft--;
      if (r.burstLeft > 0) {
        // The next of the burst: a quick re-aim
        r.look = 'lock';
        r.lookT = pick(b, RAY.lockTime) - RAY.reaim;
        r.lost = 0;
      } else {
        r.look = 'cool';
        r.lookT = 0;
        r.shots++;
      }
      break;
    case 'cool':
      if (r.lookT >= pick(b, RAY.cool)) {
        r.look = 'sweep';
        r.lookT = 0;
        r.swing = r.swing === 1 ? -1 : 1;
        r.target = huntTarget(b, r, ctx);
        r.holdT = 0;
      }
      break;
  }
}

/** Off to another perch: the furthest from you, mostly. */
function hop(b: Boss, r: RayState, ctx: BossContext, out: RayOut): void {
  if (r.perches.length < 2) return;
  const others = r.perches.map((p, i) => ({ p, i })).filter((o) => o.i !== r.perch);
  others.sort((x, y) => flat(y.p, ctx.feet) - flat(x.p, ctx.feet));
  const next = others[ctx.rng() < 0.7 ? 0 : others.length - 1];
  r.hopFrom = { ...b.pos };
  r.hopTo = { ...next.p };
  r.perch = next.i;
  r.shots = 0;
  r.closeT = 0;
  setMode(b, 'hop');
  out.hopped = true;
}

export function stepRay(b: Boss, dt: number, ctx: BossContext): RayOut {
  const r = b.ray!;
  const out: RayOut = { spotted: false, lost: false, committed: false, snipe: null, shots: [], hopped: false, lobbed: null, bursts: [], pulsed: null, phased: null };
  if (rayWatching(b) || b.mode === 'intro') b.yaw = Math.atan2(-(r.gaze.x - b.pos.x), -(r.gaze.z - b.pos.z));
  // Flares fly on, whatever it's doing
  for (let i = r.flares.length - 1; i >= 0; i--) {
    const f = r.flares[i];
    f.t += dt;
    if (f.t >= RAY.flareTime) {
      out.bursts.push({ ...f.to });
      r.flares.splice(i, 1);
    }
  }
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
        r.lookT = 0;
      }
      break;
    case 'idle':
      if (!r.raged && b.hp <= RAY.hp / 2 && (r.look === 'sweep' || r.look === 'cool')) {
        r.raged = true;
        r.look = 'sweep';
        setMode(b, 'phase');
        break;
      }
      duel(b, r, dt, ctx, out);
      // Too close: it flares (only between shots, so it doesn't steal your opening)
      r.closeT = flat(ctx.feet, b.pos) < RAY.close && Math.abs(ctx.feet.y - b.pos.y) < 2.5 ? r.closeT + dt : 0;
      if (r.look === 'sweep' && r.closeT >= RAY.closeTime) {
        setMode(b, 'pulse');
        break;
      }
      if (r.look === 'sweep' && r.shots >= pick(b, RAY.shotsPerPerch)) hop(b, r, ctx, out);
      break;
    case 'pulse':
      // Its lens flares white, then blasts round it; then it leaps away
      r.gaze = { ...ctx.chest };
      if (b.t >= RAY.pulseWarn) {
        out.pulsed = { ...b.pos };
        hop(b, r, ctx, out);
      }
      break;
    case 'phase':
      // Draws itself up taller, its lens blazing
      r.gaze = { ...ctx.chest };
      if (b.t >= 0.8 && b.t - dt < 0.8) out.phased = { ...b.pos };
      if (b.t >= RAY.phaseTime) {
        setMode(b, 'idle');
        r.look = 'sweep';
        r.lookT = 0;
        r.target = huntTarget(b, r, ctx);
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
        r.lookT = 0;
        r.target = huntTarget(b, r, ctx);
        r.holdT = 0.3;
      }
      break;
    }
    case 'dying':
      r.look = 'sweep';
      r.flares = [];
      if (b.t >= RAY.dyingTime) setMode(b, 'dead');
      break;
  }
  return out;
}
