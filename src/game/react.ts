// How machines take a hit (round 171): they stop being targets that only flash.
//  - Poise: hits add up; past a machine's poise (in a moment: it ebbs away) it staggers: whatever it was winding up
//    (a drone's glowing eye, a sentry's burst, a rammer's charge, a warden's bash) is lost, and it reels a beat.
//    A held trigger breaks a drone's in about half a second; a warden's takes a good while longer.
//  - Big hits (an Ultra Blast, a parried shot, the blade) knock it back. Knocked hard into a wall, it's PINNED:
//    it takes a knock of damage and is stuck there reeling a while longer.
//  - The blade's second cut LAUNCHES what's on the ground: up it goes, and while it's up, every hit holds it up
//    (a JUGGLE: it falls slowly while you keep it busy). The third cut, the overhead, SPIKES what's in the air
//    into the floor: it lands hard, for more damage.
// Heavy machines (`MASS`) go less far; a warden can't be launched. Sentries are bolted down (they
// reel, but don't move); burrowers and hollows don't react. Pure logic.
import { type Body, type Box, type Vec3, moveAndCollide, v3 } from './collision';
import { type Enemy, BOMBER, HOPPER, RAMMER, SPLITTER, WARDEN } from './enemies';
import { KIN_WALKS, kinOf, reelKin } from './kin';

export type Blow = 'bolt' | 'blast' | 'cut' | 'launch' | 'spike' | 'lunge';

export const REACT = {
  /** Damage it takes, within a moment, to stagger it; poise ebbs at `ebb` a second. */
  poise: { drone: 1.5, hopper: 2, collector: 1.5, sentry: 2.5, rammer: 3, mine: 1, warden: 5, bomber: 2, splitter: 2.5, burrower: Infinity, hollow: Infinity, heavy: 9, eye: Infinity } as Partial<Record<Enemy['kind'], number>>,
  ebb: 2,
  /** A poise break: reeling this long. */
  stagger: 0.45,
  /** Each blow: how hard it's knocked (m/s, along the blow), up, and how long it reels. */
  blows: {
    bolt: { knock: 0, up: 0, stagger: 0 },
    blast: { knock: 10, up: 3, stagger: 0.6 },
    cut: { knock: 4.5, up: 1.5, stagger: 0.35 },
    launch: { knock: 1.5, up: 10, stagger: 0.4 },
    spike: { knock: 2, up: -24, stagger: 0.5 },
    lunge: { knock: 13, up: 2.5, stagger: 0.6 },
  } satisfies Record<Blow, { knock: number; up: number; stagger: number }>,
  /** Knocked into a wall at least this fast: pinned (this much damage, reeling this much longer). */
  pin: { speed: 6, damage: 2, stagger: 0.9 },
  /** Spiked into the floor: this much more when it lands. */
  spikeDamage: 3,
  /** Juggled: a hit in the air holds it up at least this (m/s up), and while it's being kept busy it falls this much slower:
   *  held trigger, it hangs where it is; slower hits (the blade's), it sinks. */
  juggle: { hold: 0.6, gravity: 0.45, busy: 0.4 },
  /** Up a while (launched), it comes down by itself after this at the most. */
  maxAir: 2.5,
  gravity: 25,
  /** Flying machines: the knock dies away this fast (a second). */
  drag: 5,
};

/** How heavy it is: knocks go 1/mass as far. */
const MASS: Partial<Record<Enemy['kind'], number>> = { rammer: 1.6, warden: 2.2, splitter: 1.4, sentry: Infinity, heavy: Infinity };

/** Machines that walk (fall when knocked up) and those that fly (drift and stop). */
const ON_FOOT = new Set<Enemy['kind']>(['hopper', 'rammer', 'warden', 'splitter']), IN_AIR = new Set<Enemy['kind']>(['drone', 'bomber', 'mine', 'collector']);
const WALKS = { has: (k: Enemy['kind']) => ON_FOOT.has(k) || KIN_WALKS(k) };
const FLIES = { has: (k: Enemy['kind']) => IN_AIR.has(k) || (!!kinOf(k) && !KIN_WALKS(k)) };

export function bodyFor(e: Enemy): Body {
  const b = bodyAsMade(e), z = e.size;
  return z && z !== 1 ? { lo: v3(b.lo.x * z, b.lo.y * z, b.lo.z * z), hi: v3(b.hi.x * z, b.hi.y * z, b.hi.z * z) } : b;
}
function bodyAsMade(e: Enemy): Body {
  if (e.kind === 'hopper') return HOPPER.body;
  if (e.kind === 'rammer') return RAMMER.body;
  if (e.kind === 'warden') return WARDEN.body;
  if (e.kind === 'splitter') return e.small ? SPLITTER.small.body : SPLITTER.body;
  if (e.kind === 'bomber') return BOMBER.body;
  const kin = kinOf(e.kind);
  if (kin) return kin.body;
  const r = (e.radius / (e.size ?? 1)) * 0.8;
  return { lo: v3(-r, -r, -r), hi: v3(r, r, r) };
}

/** Does it walk, and weigh little enough to drop through a viewport? */
export const canDrop = (e: Enemy): boolean => WALKS.has(e.kind);

/** Does this kind react at all? */
export function reacts(e: Enemy): boolean {
  return e.kind !== 'burrower' && e.kind !== 'hollow' && e.kind !== 'eye';
}

/** Is it up in the air, launched (or knocked up)? */
export function airborne(e: Enemy): boolean {
  return !!e.air && e.air > 0;
}

/**
 * A hit landed on `e` (already damaged; still alive): `blow`, travelling along `dir` (from whoever hit it).
 * Returns what it did: staggered, launched, spiked.
 */
export function takeBlow(e: Enemy, blow: Blow, dir: Vec3, damage: number): { staggered: boolean; launched: boolean; spiked: boolean } {
  const none = { staggered: false, launched: false, spiked: false };
  if (!e.alive || !reacts(e)) return none;
  const mass = (MASS[e.kind] ?? 1) * (e.size ?? 1);
  const fixed = mass === Infinity;
  // A warden's too heavy to launch: it's a cut
  if (blow === 'launch' && (e.kind === 'warden' || fixed)) blow = 'cut';
  if (blow === 'spike' && !airborne(e)) blow = 'cut';
  const b = REACT.blows[blow];
  e.poise = (e.poise ?? 0) + damage;
  let reel = b.stagger;
  if (e.poise >= (kinOf(e.kind)?.poise ?? REACT.poise[e.kind] ?? 2) * (e.size ?? 1) ** 1.5) {
    e.poise = 0;
    reel = Math.max(reel, REACT.stagger);
  }
  // In the air: every hit holds it up (a juggle)
  if (airborne(e) && blow !== 'spike') {
    e.vel.y = Math.max(e.vel.y, REACT.juggle.hold);
    e.busy = REACT.juggle.busy;
    reel = Math.max(reel, 0.2);
  }
  if (reel <= 0) return none;
  const launched = blow === 'launch' && WALKS.has(e.kind);
  const spiked = blow === 'spike';
  if (!fixed) {
    const l = Math.hypot(dir.x, dir.z) || 1;
    const k = b.knock / mass;
    if (k > 0) {
      e.vel.x = (dir.x / l) * k;
      e.vel.z = (dir.z / l) * k;
      e.knock = k;
    }
    if (b.up) e.vel.y = WALKS.has(e.kind) ? b.up / (blow === 'launch' ? 1 : mass) : b.up * 0.3;
    if (launched || (spiked && WALKS.has(e.kind)) || (WALKS.has(e.kind) && b.up > 0)) {
      e.air = REACT.maxAir;
      e.grounded = false;
    }
    if (spiked) e.spiked = true;
  }
  // Whatever it was about to do, it isn't now
  e.stagger = Math.max(e.stagger ?? 0, reel);
  e.telegraph = 0;
  e.burst = 0;
  reelKin(e);
  if (e.state === 'wind' || e.state === 'charge' || e.state === 'bash' || e.state === 'aim' || e.state === 'sweep' || e.state === 'lift') {
    e.state = 'idle';
    e.timer = Math.max(e.timer, 0.6);
    e.beamYaw = undefined;
  }
  return { staggered: true, launched, spiked };
}

export interface StaggerOut {
  /** Knocked into a wall hard: pinned there. */
  pinned?: Vec3;
  /** Came down out of a spike: slammed into the floor. */
  slammed?: Vec3;
  /** Came down (from a launch or a knock up). */
  landed?: boolean;
}

/** A staggered (or airborne) machine's step instead of its own: it's moved by what hit it, and does nothing. */
export function stepStagger(e: Enemy, dt: number, solids: readonly Box[], killY: number, time: number): StaggerOut {
  const out: StaggerOut = {};
  e.flash = Math.max(0, e.flash - dt);
  e.stagger = Math.max(0, (e.stagger ?? 0) - dt);
  e.busy = Math.max(0, (e.busy ?? 0) - dt);
  const fixed = (MASS[e.kind] ?? 1) === Infinity;
  if (fixed || !reacts(e)) return out;
  const fast = Math.hypot(e.vel.x, e.vel.z);
  if (WALKS.has(e.kind)) {
    const g = REACT.gravity * (airborne(e) && e.busy > 0 && !e.spiked ? REACT.juggle.gravity : 1);
    e.vel.y -= g * dt;
    // On the ground, it skids to a stop
    if (!airborne(e)) {
      const f = Math.max(0, 1 - dt * 8);
      e.vel.x *= f;
      e.vel.z *= f;
    }
    const hit = moveAndCollide(e.pos, bodyFor(e), { x: e.vel.x * dt, y: e.vel.y * dt, z: e.vel.z * dt }, solids);
    if ((hit.hitX || hit.hitZ) && fast >= REACT.pin.speed && (e.knock ?? 0) > 0) out.pinned = { ...e.pos };
    if (hit.hitX) e.vel.x = 0;
    if (hit.hitZ) e.vel.z = 0;
    const down = hit.hitY && e.vel.y < 0;
    if (hit.hitY) e.vel.y = 0;
    if (airborne(e)) {
      e.air = Math.max(0, (e.air ?? 0) - dt);
      if (down) {
        e.air = 0;
        out.landed = true;
        if (e.spiked) out.slammed = { ...e.pos };
        e.spiked = false;
      }
    }
    e.grounded = down;
  } else if (FLIES.has(e.kind)) {
    const hit = moveAndCollide(e.pos, bodyFor(e), { x: e.vel.x * dt, y: e.vel.y * dt, z: e.vel.z * dt }, solids);
    if ((hit.hitX || hit.hitZ) && fast >= REACT.pin.speed && (e.knock ?? 0) > 0) out.pinned = { ...e.pos };
    if (hit.hitX) e.vel.x = 0;
    if (hit.hitY) e.vel.y = 0;
    if (hit.hitZ) e.vel.z = 0;
    const f = Math.max(0, 1 - dt * REACT.drag);
    e.vel.x *= f;
    e.vel.y *= f;
    e.vel.z *= f;
    // A drone hovers about its post: knocked, its post moves with it (so it doesn't snap back)
    if (e.kind === 'drone') {
      e.spawn.x += e.vel.x * dt;
      e.spawn.y += e.vel.y * dt;
      e.spawn.z += e.vel.z * dt;
    }
  }
  if (out.pinned) {
    e.knock = 0;
    e.vel.x = e.vel.z = 0;
    e.stagger = Math.max(e.stagger ?? 0, REACT.pin.stagger);
  } else if (e.stagger <= 0) e.knock = 0;
  // Still up: it reels on till it's down
  if (airborne(e)) e.stagger = Math.max(e.stagger, 0.05);
  if (e.pos.y < killY) e.alive = false;
  void time;
  return out;
}

/** Is it reeling (or up in the air): its own step waits. */
export function reeling(e: Enemy): boolean {
  return (e.stagger ?? 0) > 0 || airborne(e);
}

/** Poise ebbs away. */
export function ebbPoise(e: Enemy, dt: number): void {
  if (e.poise) e.poise = Math.max(0, e.poise - REACT.ebb * dt);
}
