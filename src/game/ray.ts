// RAY, CULL's fourth lieutenant (docs/story.md): a sniper in a tower. Everything it sees, it hits.
// Its gaze is a beam you can see. Step into it where it has a clear line to you and it locks on.
//  - Before the fight (dormant) it watches its floor from its mezzanine, its gaze running along the
//    level's `gaze` route and holding where it's marked to. Locked on, the beam snaps to you and follows
//    you; a moment later it fires. Break the line (get something solid between you) before it does.
//  - Its floor is the top of a skyscraper, open to the sky: a solar crown. Mirrors on gimbals stand across
//    it (the level's, else one in from each corner), always turned to face it (they feed it sunlight).
//    Pillars, planters, a stepped dais, a mezzanine, gantries. It perches where the level says (the
//    mezzanine, the dais, the gantries...), else in the middle of the roof's edges.
//  - On the roof, a duel:
//    - hunt: its beam sweeps back and forth across where you are, closing in. Out in the open it finds
//      you quickly; behind a pillar, it can't. Behind a mirror it still can: it sees you in it.
//    - lock: the beam turns red and follows you, but only so fast: run across its line and you can
//      outrun it. Then it stops dead and flashes white (it's committed), and fires straight down the line
//      where it stopped: step off the line, or get a pillar between you (its shot breaks the pillar)...
//    - ...or a mirror: the shot goes straight back up into its lens. It's hurt, blinded and open for a
//      few seconds (hit it!), then it leaps to another perch. The mirror's scorched black a while: it
//      bounces nothing, and hides you like a wall.
//    - vent: having fired, it overheats: its iris wide open, steam from its vents. Shots land.
//    - flares: hide behind cover too long and it lobs flares where you are (a ring marks each); they
//      burst a moment later. Move.
//    - too close: its lens flares white and it blasts everything round it, then leaps to another
//      perch. It leaps after a couple of shots, too.
//    - at half health it draws itself up taller, fires in bursts of three, and now and then it turns the
//      bright mirrors on you: they focus the sun into a burning spot that chases you over the roof. Lead
//      it onto RAY and it burns its own feet (hurt, dazed, open).
//  - The first time onto the roof, a cinematic: its mirrors swing up one by one and pour the sun into
//    its lens; it turns from the city, its beam finds you, and it fires one past your head.
// Pure logic; boss.ts calls in here (types only from there, so no import loop).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import type { EnemyShot } from './enemies';
import type { PathPoint } from './level';

export const RAY = {
  hp: 32,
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
  /** A hop to another perch: this long, and this much longer a metre (its floor's wide); it arcs up a
   *  quarter of the way across, at least `hopArc`. */
  hopTime: 0.9,
  hopPerMetre: 0.035,
  hopArc: 3,
  /** How far its shots carry. */
  reach: 60,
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
  /** Its mirrors: half their width (a box round the panel), how tall; a shot bounced back into its lens
   *  does this much, blinds it this long [normal, half health]; the mirror's scorched this long after. */
  mirror: { half: 0.75, height: 2.9, reflect: 5, blind: [3.6, 3.0], scorch: 10 },
  /** The sun, focused (half health): this long after drawing itself up, then this long between; the
   *  mirrors swing round (rise), then the spot burns for `time`, chasing you at `speed`; inside `radius`,
   *  `damage` every `tick`. Led onto RAY, it burns it (`self`), dazed `selfBlind`. */
  focus: { first: 3, every: 13, rise: 1.1, time: 7, speed: 4.2, radius: 1.3, tick: 0.5, damage: 2, self: 5, selfBlind: 2.8, need: 2 },
  /** Where the sun is (from the roof: the world's light comes from there). */
  sun: { x: 0.494, y: 0.824, z: 0.275 },
  /** The first time onto the roof (seconds): each mirror swings up; the sun pours into its lens; it
   *  turns from the city to you; locks on; fires past your head; you're handed back at `end`. */
  cine: { end: 11.5, mirrors: [0.6, 0.85, 1.1, 1.35, 1.6, 1.85, 2.1, 2.35], drink: [2.6, 5.4], turn: [5.6, 6.6], fire: 9.6 },
};

/** What the sim answers about the line from `a` to `b`: clear, or what's in the way (and whether it breaks,
 *  or which of RAY's mirrors it is). */
export type Sight = { clear: true } | { clear: false; at: Vec3; group?: string; mirror?: number };

export interface RayFlare {
  from: Vec3;
  to: Vec3;
  t: number;
}

/** One of the mirrors on its roof: where it stands (on the roof), and how long it's still scorched. */
export interface RayMirror {
  pos: Vec3;
  scorch: number;
}

/** The sun, focused by its mirrors onto a spot on the roof that chases you. */
export interface RayFocus {
  spot: Vec3;
  tick: number;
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
  mirrors: RayMirror[];
  /** The mirror it sees you in right now (-1: none), and where its line meets it. */
  glass: number;
  glassAt: Vec3 | null;
  /** What blinded it (while it's dazed): its own shot, off a mirror, or the sun at its feet. */
  blindBy: 'mirror' | 'sun';
  /** How long it's dazed for this time. */
  blindTime: number;
  focus: RayFocus | null;
  /** Seconds till it next focuses the sun (half health). */
  focusWait: number;
  /** The roof's bounds (the spot stays on it). */
  roof: { min: Vec3; max: Vec3 };
  /** Its cinematic is playing (the first time onto the roof). */
  cinematic: boolean;
  /** In its cinematic: it's fired its shot past you. */
  cineFired: boolean;
  /** Seconds before it can spot you (just handed back after its cinematic or intro). */
  grace: number;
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
  /** Its shot came back off a mirror into its lens: where it hit the mirror, and the lens. */
  reflected: { at: Vec3; eye: Vec3; mirror: number } | null;
  /** It turned the mirrors on you (the sun, focused); the spot burned (where: is it on you?); it ended. */
  focused: boolean;
  burn: Vec3 | null;
  focusEnded: boolean;
  /** The spot reached its own feet. */
  selfBurn: Vec3 | null;
  /** A mirror's bright again (no longer scorched). */
  cleared: Vec3[];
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

/** The roof's bounds, from its cells (their middles). */
function roofOf(spawn: BossSpawn): { min: Vec3; max: Vec3 } {
  const a = spawn.arena.length ? spawn.arena : [spawn.pos];
  return {
    min: { x: Math.min(...a.map((p) => p.x)), y: spawn.pos.y, z: Math.min(...a.map((p) => p.z)) },
    max: { x: Math.max(...a.map((p) => p.x)), y: spawn.pos.y, z: Math.max(...a.map((p) => p.z)) },
  };
}

/** The roof cell nearest a point. */
function cellNear(spawn: BossSpawn, q: { x: number; z: number }): Vec3 {
  const a = spawn.arena.length ? spawn.arena : [spawn.pos];
  return { ...a.reduce((m, p) => (Math.hypot(p.x - q.x, p.z - q.z) < Math.hypot(m.x - q.x, m.z - q.z) ? p : m), a[0]) };
}

/** Its perches: where it starts (on the south rim), and the middle of each of the roof's other edges. */
function perchesOf(spawn: BossSpawn): Vec3[] {
  if (spawn.perches?.length) return spawn.perches.map((p) => ({ ...p }));
  if (!spawn.arena.length) return [{ ...spawn.pos }];
  const r = roofOf(spawn);
  const cx = (r.min.x + r.max.x) / 2, cz = (r.min.z + r.max.z) / 2;
  const out = [{ ...spawn.pos }];
  for (const q of [{ x: cx + 1, z: r.min.z }, { x: r.max.x, z: cz + 1 }, { x: r.min.x, z: cz - 1 }]) {
    const p = cellNear(spawn, q);
    if (out.every((o) => dist(o, p) > 3)) out.push(p);
  }
  return out;
}

/** Where its mirrors stand: one in from each corner of the roof. */
export function rayMirrorSpots(spawn: BossSpawn): Vec3[] {
  if (spawn.mirrors?.length) return spawn.mirrors.map((p) => ({ ...p }));
  if (!spawn.arena.length) return [];
  const r = roofOf(spawn);
  return [
    { x: r.min.x + 2, z: r.min.z + 2 },
    { x: r.max.x - 2, z: r.min.z + 2 },
    { x: r.min.x + 2, z: r.max.z - 2 },
    { x: r.max.x - 2, z: r.max.z - 2 },
  ].map((q) => ({ x: q.x, y: spawn.pos.y, z: q.z }));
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
    mirrors: rayMirrorSpots(spawn).map((pos) => ({ pos, scorch: 0 })),
    glass: -1,
    glassAt: null,
    blindBy: 'mirror',
    blindTime: 0,
    focus: null,
    focusWait: 0,
    roof: roofOf(spawn),
    cinematic: false,
    cineFired: false,
    grace: 0,
  };
}

export const rayEye = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + RAY.eyeHeight, z: b.pos.z });
export const rayCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + RAY.centreY, z: b.pos.z });
export const rayTangible = (b: Boss) => b.mode === 'idle' || b.mode === 'pulse' || b.mode === 'phase' || b.mode === 'dazed' || b.mode === 'focus';
/** Its iris is open (shots hurt it): while it aims, while it vents after firing, and blinded. */
export const rayOpen = (b: Boss) => (b.mode === 'idle' && b.ray!.look !== 'sweep') || b.mode === 'dazed';
/** Is it watching at all (not mid-hop, waking, blinded, focusing the sun, or dead)? */
export const rayWatching = (b: Boss) => b.mode === 'dormant' || b.mode === 'idle';
/** A mirror bounces its shots back (it isn't scorched). */
export const mirrorBright = (m: RayMirror) => m.scorch <= 0;
/** A mirror's middle (its panel), and the box round it (solid: you can't walk through it). */
export const mirrorCentre = (m: RayMirror): Vec3 => ({ x: m.pos.x, y: m.pos.y + 1.75, z: m.pos.z });
export function mirrorBox(m: RayMirror): Box {
  const h = RAY.mirror.half;
  return { min: { x: m.pos.x - h, y: m.pos.y, z: m.pos.z - h }, max: { x: m.pos.x + h, y: m.pos.y + RAY.mirror.height, z: m.pos.z + h } };
}

export function rayTouches(b: Boss, box: Box): boolean {
  if (b.mode === 'dying' || b.mode === 'dead' || b.mode === 'dormant') return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < b.pos.y + RAY.height && box.max.y > b.pos.y && Math.hypot(cx - b.pos.x, cz - b.pos.z) < RAY.radius;
}

/** Caught in a flare's burst, or its lens's blast, or the sun's spot? */
export const flareHits = (at: Vec3, feet: Vec3): boolean => flat(at, feet) < RAY.flareRadius && Math.abs(feet.y - at.y) < 2;
export const pulseHits = (at: Vec3, feet: Vec3): boolean => flat(at, feet) < RAY.pulseRadius && Math.abs(feet.y - at.y) < 3;
export const sunHits = (at: Vec3, feet: Vec3): boolean => flat(at, feet) < RAY.focus.radius && Math.abs(feet.y - at.y) < 1.5;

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

/** Its shot came back off mirror `i`, into its own lens: hurt, blinded (or beaten). */
function reflect(b: Boss, r: RayState, i: number, at: Vec3, out: RayOut): void {
  const m = RAY.mirror;
  r.mirrors[i].scorch = m.scorch;
  out.reflected = { at: { ...at }, eye: rayEye(b), mirror: i };
  b.hp = Math.max(0, b.hp - m.reflect);
  b.flash = 0.25;
  b.invuln = 0;
  r.burstLeft = 0;
  r.look = 'sweep';
  if (b.hp <= 0) {
    setMode(b, 'dying');
    return;
  }
  r.blindBy = 'mirror';
  r.blindTime = pick(b, m.blind);
  setMode(b, 'dazed');
}

/** The shot down the line where it stopped: does it catch you, come back off a mirror, or what does it hit? */
function fire(b: Boss, r: RayState, ctx: BossContext, out: RayOut): NonNullable<RayOut['snipe']> {
  const eye = rayEye(b);
  const d = { x: r.gaze.x - eye.x, y: r.gaze.y - eye.y, z: r.gaze.z - eye.z };
  const len = Math.hypot(d.x, d.y, d.z) || 1;
  const dir = { x: d.x / len, y: d.y / len, z: d.z / len };
  const far = { x: eye.x + dir.x * RAY.reach, y: eye.y + dir.y * RAY.reach, z: eye.z + dir.z * RAY.reach };
  const s = sightOf(ctx)(eye, far);
  const end = s.clear ? far : s.at;
  const reach = dist(eye, end);
  const c = { x: ctx.chest.x - eye.x, y: ctx.chest.y - eye.y, z: ctx.chest.z - eye.z };
  const along = c.x * dir.x + c.y * dir.y + c.z * dir.z;
  const off = Math.hypot(c.x - dir.x * along, c.y - dir.y * along, c.z - dir.z * along);
  if (along > 0 && along < reach + 0.3 && off < RAY.hitRadius) return { from: eye, to: { ...ctx.chest }, hit: true };
  if (!s.clear && s.mirror !== undefined && r.mirrors[s.mirror] && mirrorBright(r.mirrors[s.mirror])) reflect(b, r, s.mirror, s.at, out);
  return { from: eye, to: end, hit: false, ...(!s.clear && s.group ? { group: s.group } : {}) };
}

/** What it can see of you: straight on, or in one of its mirrors (a scorched one hides you). */
function looking(r: RayState, eye: Vec3, ctx: BossContext): boolean {
  const s = sightOf(ctx)(eye, ctx.chest);
  const glass = !s.clear && s.mirror !== undefined && r.mirrors[s.mirror] && mirrorBright(r.mirrors[s.mirror]) ? s.mirror : -1;
  r.glass = glass;
  r.glassAt = glass >= 0 && !s.clear ? { ...s.at } : null;
  return s.clear || glass >= 0;
}

/** In the fight: hunt, lock, commit, fire, vent. */
function duel(b: Boss, r: RayState, dt: number, ctx: BossContext, out: RayOut): void {
  const eye = rayEye(b);
  const seen = looking(r, eye, ctx);
  r.lookT += dt;
  r.grace = Math.max(0, r.grace - dt);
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
      if (seen && r.grace <= 0 && inBeam(r, eye, ctx)) {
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
      out.snipe = fire(b, r, ctx, out);
      if (out.reflected) break; // (blinded: the burst's over)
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

/** How long its hop takes (further takes longer). */
export const hopTime = (r: RayState): number => RAY.hopTime + flat(r.hopFrom, r.hopTo) * RAY.hopPerMetre;

/** Off to another perch: the furthest from you, mostly. */
function hop(b: Boss, r: RayState, ctx: BossContext, out: RayOut): void {
  if (r.perches.length < 2) {
    setMode(b, 'idle');
    return;
  }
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

/** Where the sun's spot can be: on the roof (at the height of what it's on: the floor, the dais, the mezzanine). */
function onRoof(r: RayState, p: Vec3): Vec3 {
  return { x: Math.max(r.roof.min.x - 0.6, Math.min(r.roof.max.x + 0.6, p.x)), y: Math.max(r.roof.min.y, p.y), z: Math.max(r.roof.min.z - 0.6, Math.min(r.roof.max.z + 0.6, p.z)) };
}

/** Where its gaze goes while it drinks the sun: up at it. */
const sunward = (b: Boss): Vec3 => ({ x: b.pos.x + RAY.sun.x * 10, y: b.pos.y + RAY.eyeHeight + RAY.sun.y * 10, z: b.pos.z + RAY.sun.z * 10 });

/** The first time onto the roof: watching its floor, the sun poured into it, turning to you, a shot past you. */
function cinematic(b: Boss, r: RayState, dt: number, ctx: BossContext, out: RayOut): void {
  const C = RAY.cine;
  const t = b.t;
  b.introFill = Math.max(0, Math.min(1, (t - C.turn[1]) / (C.fire - C.turn[1])));
  if (t < C.turn[0]) {
    // Its back to you, watching its floor
    r.look = 'sweep';
    sweepRoute(r, dt);
  } else if (t < C.turn[1]) {
    // It turns, its beam swinging over the roof to you
    r.look = 'sweep';
    const k = Math.min(1, dt * 5);
    r.gaze.x += (ctx.chest.x - r.gaze.x) * k;
    r.gaze.y += (ctx.chest.y - r.gaze.y) * k;
    r.gaze.z += (ctx.chest.z - r.gaze.z) * k;
  } else if (t < C.fire) {
    // Locked on: the reticle closing on you; it stops dead just before
    if (r.look === 'sweep') {
      r.look = 'lock';
      r.lookT = 0;
      out.spotted = true;
    }
    r.lookT += dt;
    if (t < C.fire - 0.45) r.gaze = { ...ctx.chest };
    else if (r.look === 'lock') {
      r.look = 'aim';
      r.lookT = 0;
      out.committed = true;
      // ...a little over your shoulder
      const eye = rayEye(b);
      const dx = ctx.chest.x - eye.x, dz = ctx.chest.z - eye.z;
      const d = Math.hypot(dx, dz) || 1;
      r.gaze = { x: ctx.chest.x - (dz / d) * 1.4, y: ctx.chest.y + 0.9, z: ctx.chest.z + (dx / d) * 1.4 };
    }
  } else if (!r.cineFired) {
    r.cineFired = true;
    const eye = rayEye(b);
    const d = { x: r.gaze.x - eye.x, y: r.gaze.y - eye.y, z: r.gaze.z - eye.z };
    const len = Math.hypot(d.x, d.y, d.z) || 1;
    out.snipe = { from: eye, to: { x: eye.x + (d.x / len) * RAY.reach, y: eye.y + (d.y / len) * RAY.reach, z: eye.z + (d.z / len) * RAY.reach }, hit: false };
    r.look = 'cool';
    r.lookT = 0;
  } else r.lookT += dt;
  if (t >= C.end) {
    setMode(b, 'idle');
    r.cinematic = false;
    r.look = 'sweep';
    r.lookT = 0;
    r.shots = 0;
    r.holdT = 0.5;
    r.grace = 1.2; // (a moment to get your bearings)
    // It looks away from you, out over the roof, and hunts from there
    r.gaze = { x: (r.roof.min.x + r.roof.max.x) / 2, y: r.roof.min.y, z: (r.roof.min.z + r.roof.max.z) / 2 };
    r.target = huntTarget(b, r, ctx);
  }
}

export function stepRay(b: Boss, dt: number, ctx: BossContext): RayOut {
  const r = b.ray!;
  const out: RayOut = {
    spotted: false, lost: false, committed: false, snipe: null, shots: [], hopped: false, lobbed: null, bursts: [], pulsed: null, phased: null,
    reflected: null, focused: false, burn: null, focusEnded: false, selfBurn: null, cleared: [],
  };
  if (rayWatching(b) || b.mode === 'intro') b.yaw = Math.atan2(-(r.gaze.x - b.pos.x), -(r.gaze.z - b.pos.z));
  r.glass = -1;
  r.glassAt = null;
  // Flares fly on, whatever it's doing
  for (let i = r.flares.length - 1; i >= 0; i--) {
    const f = r.flares[i];
    f.t += dt;
    if (f.t >= RAY.flareTime) {
      out.bursts.push({ ...f.to });
      r.flares.splice(i, 1);
    }
  }
  // Scorched mirrors come bright again
  if (b.mode !== 'dormant') {
    for (const m of r.mirrors) {
      if (m.scorch <= 0) continue;
      m.scorch -= dt;
      if (m.scorch <= 0) out.cleared.push(mirrorCentre(m));
    }
  }
  switch (b.mode) {
    case 'dead':
      break;
    case 'dormant':
      watch(b, r, dt, ctx, out);
      break;
    case 'intro':
      if (r.cinematic) {
        cinematic(b, r, dt, ctx, out);
        break;
      }
      // It turns round to look at you, and stops watching its floor
      r.look = 'sweep';
      r.gaze = { ...ctx.chest };
      r.target = { ...ctx.chest };
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (RAY.introTime - 0.4)));
      if (b.t >= RAY.introTime) {
        setMode(b, 'idle');
        r.shots = 0;
        r.holdT = 0.5;
        r.lookT = 0;
        r.grace = 0.8;
      }
      break;
    case 'idle':
      if (!r.raged && b.hp <= RAY.hp / 2 && (r.look === 'sweep' || r.look === 'cool')) {
        r.raged = true;
        r.look = 'sweep';
        r.focusWait = RAY.focus.first;
        setMode(b, 'phase');
        break;
      }
      duel(b, r, dt, ctx, out);
      if (b.mode !== 'idle') break; // (blinded by its own shot)
      // Too close: it flares (only between shots, so it doesn't steal your opening)
      r.closeT = flat(ctx.feet, b.pos) < RAY.close && Math.abs(ctx.feet.y - b.pos.y) < 2.5 ? r.closeT + dt : 0;
      if (r.look === 'sweep' && r.closeT >= RAY.closeTime) {
        setMode(b, 'pulse');
        break;
      }
      // Half health: now and then it turns the bright mirrors on you
      if (r.raged && r.look === 'sweep') {
        r.focusWait -= dt;
        if (r.focusWait <= 0 && r.mirrors.filter(mirrorBright).length >= RAY.focus.need) {
          const lit = r.mirrors.filter(mirrorBright);
          const mid = lit.reduce((a, m) => ({ x: a.x + m.pos.x / lit.length, y: m.pos.y, z: a.z + m.pos.z / lit.length }), { x: 0, y: 0, z: 0 });
          r.focus = { spot: onRoof(r, mid), tick: 0 };
          r.flares = [];
          r.gaze = sunward(b);
          setMode(b, 'focus');
          out.focused = true;
          break;
        }
      }
      if (r.look === 'sweep' && r.shots >= pick(b, RAY.shotsPerPerch)) hop(b, r, ctx, out);
      break;
    case 'focus': {
      // Drinking the sun, its mirrors turned on you: the spot chases you over the roof
      const F = RAY.focus;
      const f = r.focus!;
      r.gaze = sunward(b);
      if (b.t >= F.rise) {
        approach(f.spot, onRoof(r, ctx.feet), F.speed * dt);
        f.tick -= dt;
        if (f.tick <= 0) {
          f.tick = F.tick;
          out.burn = { ...f.spot };
        }
        if (flat(f.spot, b.pos) < RAY.radius + 0.5) {
          // Led onto its own feet
          out.selfBurn = { ...f.spot };
          r.focus = null;
          b.hp = Math.max(0, b.hp - F.self);
          b.flash = 0.25;
          b.invuln = 0;
          if (b.hp <= 0) {
            setMode(b, 'dying');
            break;
          }
          r.blindBy = 'sun';
          r.blindTime = F.selfBlind;
          r.focusWait = F.every;
          setMode(b, 'dazed');
          break;
        }
      }
      if (b.t >= F.rise + F.time) {
        r.focus = null;
        r.focusWait = F.every;
        out.focusEnded = true;
        setMode(b, 'idle');
        r.look = 'sweep';
        r.lookT = 0;
        r.target = huntTarget(b, r, ctx);
        r.holdT = 0.3;
      }
      break;
    }
    case 'dazed': {
      // Blinded: its head hanging, its lens smoking; then it shakes it off and leaps away
      const fwd = { x: -Math.sin(b.yaw), z: -Math.cos(b.yaw) };
      r.gaze = { x: b.pos.x + fwd.x * 2, y: b.pos.y, z: b.pos.z + fwd.z * 2 };
      r.look = 'sweep';
      if (b.t >= r.blindTime) hop(b, r, ctx, out);
      break;
    }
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
      const k = Math.min(1, b.t / hopTime(r));
      b.pos = {
        x: r.hopFrom.x + (r.hopTo.x - r.hopFrom.x) * k,
        y: r.hopFrom.y + (r.hopTo.y - r.hopFrom.y) * k + Math.sin(k * Math.PI) * Math.max(RAY.hopArc, flat(r.hopFrom, r.hopTo) / 4),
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
      r.focus = null;
      if (b.t >= RAY.dyingTime) setMode(b, 'dead');
      break;
  }
  return out;
}
