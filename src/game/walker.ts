// RIVET'S WALKER (the walker mission, docs/story.md): a two-legged machine Rivet built out of the Hauler's
// scrap, for a fight too big for a man in a suit. In it, UltraGuy is big (about four metres), armoured, hits very
// hard, and, since Rivet hung two of the Hauler's boosters on its back, goes like a rocket:
//  - fire (held): a cannon on each arm, firing together (the Ultra Gun's bolts, two at a time; they never overheat);
//  - the blast button: its shoulder cannon, a heavy shell on a short reload: a big ball of lightning that
//    bursts where it hits, arcing into everything round it;
//  - the blade button (pad R1): a salvo of rockets from the pods on its shoulders, shared out among everything near what you aim at;
//  - the Ray Line's button (pad L1): a stomp, a ring of shock round its feet that smashes small machines and
//    staggers big ones. In the air: a dive, straight down; come down on SCALE (a handle, or its cube when it's
//    small) and it takes the whole weight of you, and you bounce off;
//  - jump: a hop; hold it and the boosters lift you, as long as their fuel lasts (it refills on the ground);
//  - the slide button: a quick boost along the stick (or ahead): eight metres, gone. Keep it held and it skates, on the
//    ground or off it, for as long as there's fuel. Anything small in the way of either is run down;
//  - its armour takes most of every hit.
// Pure: the sim keeps it (src/game/sim.ts), src/render/walker.ts draws it.
import { type Body, type Vec3, v3 } from './collision';

export const WALKER = {
  /** Its box, from the feet up (a lot bigger than you). */
  body: { lo: v3(-1.1, 0, -1.1), hi: v3(1.1, 4.2, 1.1) } as Body,
  /** The cockpit: where your eye is. */
  eye: 3.6,
  /** Where enemies aim (its middle). */
  chest: 2.6,
  /** How it moves: long strides, a bit of weight to them, a short hop; and it steers in the air. */
  runSpeed: 10.5,
  groundAccel: 62,
  groundDecel: 52,
  airAccel: 42,
  jumpSpeed: 9.5,
  stepUp: 1.05,
  /** Its armour: of every hit, you take this share. */
  armour: 0.35,
  /** The cannon: seconds between shells. */
  reload: 0.85,
  /** Its shell: how much bigger than the Ultra Blast it's drawn (and hits), how fast it flies; where it hits it
   *  bursts, an electric explosion: how far that reaches, what it does to everything in it, and how many arcs
   *  it throws (to the nearest things it hits). */
  shell: { size: 2.6, speed: 70, burst: 7, damage: 3.5, arcs: 8 },
  /** Its beam (the use button): reach out and pick up a car (or a tree) the crosshair's on, then throw it.
   *  How far, how far off the crosshair, how long the beam takes to pull it in; thrown: how fast, how it
   *  falls, and the smash where it lands (how far, what it does, and more to what it hits square). */
  grab: { reach: 34, cone: 0.14, pull: 0.35, speed: 46, gravity: 10, splash: 6, damage: 4.5, direct: 4 },
  /** The stomp: reload, how far it reaches, what it does to machines, to a boss. */
  stomp: { reload: 1.6, radius: 7.5, damage: 12, boss: 3, reachUp: 4.5 },
  /** Anything of SCALE's shrunken town no taller than this (over her feet) she just walks through. */
  crush: 1.5,
  /** The camera, further back to fit it in. */
  boom: 2.6,
  /**
   * The boosters: jump held in the air pushes it up (to `rise` m/s), burning fuel; a moment after it's back on
   * the ground (and not boosting) the fuel comes back (a little of it in the air, too). `after`: seconds into a hop
   * before they cut in. `ceiling`: how far over the ground they'll take it (in the big street and the fight's two
   * other places: lower, so you never see over the edge of what's there), thinning out over the last few metres.
   */
  boost: { fuel: 100, thrust: 84, rise: 13, drain: 27, regen: 95, air: 14, regenDelay: 0.25, after: 0.12, ceiling: 26, low: 15, thin: 4 },
  /** The quick boost: how fast, how long, its fuel, and the wait before another. */
  dash: { speed: 36, time: 0.22, cost: 17, wait: 0.1 },
  /** Skating (the button kept down after one): how fast, and the fuel a second. Running things down (either way): how
   *  much it does to them, how near counts, and how long before it does it to the same one again. */
  skate: { speed: 21, drain: 17 },
  ram: { damage: 5, reach: 0.7, again: 0.6 },
  /** The dive: how fast it comes down; what it does to what it lands on (a handle, SCALE small); the bounce. */
  dive: { speed: 36, handle: 8, boss: 6, reach: 1.6, bounce: 13 },
  /** The shoulder rockets: a salvo (one at a time, a moment apart, from each pod in turn), its reload; each
   *  rocket's launch speed, top speed, how hard it turns, how long it flies, its blast (and how far it's
   *  thrown off the aim point, unlocked, so a salvo carpets the ground). */
  rockets: { count: 12, gap: 0.045, reload: 3.2, speed: 20, top: 64, accel: 100, turn: 8, life: 2.8, damage: 1.6, splash: 6, lock: 0.42, scatter: 3.5, marks: 6 },
};

/** A rocket off its shoulders: where, how fast, how long left, and what it's after (a hittable's index; -1: the point it was aimed at). */
export interface Rocket {
  pos: Vec3;
  vel: Vec3;
  life: number;
  lock: number;
  aim: Vec3;
  /** (As a shot: its size is a half-charge's.) */
  level: 1;
}

export interface WalkerState {
  /** Seconds till the cannon's loaded. */
  reload: number;
  /** Seconds till it can stomp again. */
  stomp: number;
  /** The boosters' fuel (0..boost.fuel), and seconds since they were last used. */
  fuel: number;
  idle: number;
  /** Seconds in the air since the hop (the boosters cut in after a moment). */
  air: number;
  /** Boosting this step (for the renderer: big flames). */
  boosting: boolean;
  /** Seconds till it can dash again; seconds left of this dash (for the renderer). */
  dashWait: number;
  dashing: number;
  /** Skating: the boost button's still down. */
  skating: boolean;
  /** Diving down onto something. */
  diving: boolean;
  /** The rockets: seconds till they're loaded; how many of this salvo are still to go, and the gap till the next. */
  rockets: number;
  salvo: number;
  salvoGap: number;
  /** Which pod the next one comes from (-1 left, 1 right). */
  side: number;
}

export function createWalker(): WalkerState {
  return { reload: 0, stomp: 0, fuel: WALKER.boost.fuel, idle: 0, air: 0, boosting: false, dashWait: 0, dashing: 0, skating: false, diving: false, rockets: 0, salvo: 0, salvoGap: 0, side: 1 };
}

export function stepWalker(w: WalkerState, dt: number): void {
  w.reload = Math.max(0, w.reload - dt);
  w.stomp = Math.max(0, w.stomp - dt);
  w.dashWait = Math.max(0, w.dashWait - dt);
  w.dashing = Math.max(0, w.dashing - dt);
  w.rockets = Math.max(0, w.rockets - dt);
}

/**
 * The boosters, before the step moves it: in the air with jump held (a moment after the hop), push up while
 * there's fuel. On the ground, a moment after they're let go, they fill back up. True while boosting. `room`:
 * how far it is up to the ceiling (they thin out on the way to it, and it's held there).
 */
export function stepBoost(w: WalkerState, vel: Vec3, grounded: boolean, jumpHeld: boolean, dt: number, room = Infinity): boolean {
  const B = WALKER.boost;
  w.air = grounded ? 0 : w.air + dt;
  w.boosting = !grounded && jumpHeld && w.air >= B.after && w.fuel > 0 && !w.diving;
  if (w.boosting) {
    // Up to its climb (gravity's taken off after this, so push past it)
    const top = B.rise * Math.max(0, Math.min(1, room / B.thin));
    if (vel.y < top) vel.y = Math.min(top + 30 * dt, vel.y + B.thrust * dt);
    else if (room < B.thin) vel.y = top;
    w.fuel = Math.max(0, w.fuel - B.drain * dt);
    w.idle = 0;
  } else {
    w.idle += dt;
    if (w.idle >= B.regenDelay && !w.skating) w.fuel = Math.min(B.fuel, w.fuel + (grounded ? B.regen : B.air) * dt);
  }
  return w.boosting;
}

/** A dash, if there's the fuel and it's ready: its velocity (along `wish`, a unit vector), or null. */
export function tryDash(w: WalkerState, wish: { x: number; z: number }): { x: number; z: number } | null {
  const D = WALKER.dash;
  if (w.dashWait > 0 || w.fuel < D.cost) return null;
  w.fuel -= D.cost;
  w.idle = 0;
  w.dashWait = D.time + D.wait;
  w.dashing = D.time;
  return { x: wish.x * D.speed, z: wish.z * D.speed };
}

/** A rocket, launched from a pod: up and out a little, then it turns for its mark. */
export function launchRocket(from: Vec3, look: Vec3, side: number, yaw: number, lock: number, aim: Vec3): Rocket {
  const R = WALKER.rockets;
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const d = { x: look.x * 0.7 + rx * side * 0.35, y: look.y * 0.7 + 0.55, z: look.z * 0.7 + rz * side * 0.35 };
  const l = Math.hypot(d.x, d.y, d.z);
  return { pos: { ...from }, vel: { x: (d.x / l) * R.speed, y: (d.y / l) * R.speed, z: (d.z / l) * R.speed }, life: R.life, lock, aim: { ...aim }, level: 1 };
}

/** Turn a rocket toward `to` and speed it up (the move itself, and what it hits, is the shot's). */
export function steerRocket(r: Rocket, to: Vec3, dt: number): void {
  const R = WALKER.rockets;
  const s = Math.hypot(r.vel.x, r.vel.y, r.vel.z);
  const want = { x: to.x - r.pos.x, y: to.y - r.pos.y, z: to.z - r.pos.z };
  const wl = Math.hypot(want.x, want.y, want.z) || 1;
  const k = Math.min(1, R.turn * dt);
  const d = { x: r.vel.x / s + (want.x / wl - r.vel.x / s) * k, y: r.vel.y / s + (want.y / wl - r.vel.y / s) * k, z: r.vel.z / s + (want.z / wl - r.vel.z / s) * k };
  const dl = Math.hypot(d.x, d.y, d.z) || 1;
  const ns = Math.min(R.top, s + R.accel * dt);
  r.vel = { x: (d.x / dl) * ns, y: (d.y / dl) * ns, z: (d.z / dl) * ns };
}

/** What's left of a hit once the armour's had its share. */
export const walkerHit = (amount: number): number => amount * WALKER.armour;

/** Skating, each step: `held` the button still down (and it began with a boost), while there's fuel. */
export function stepSkate(w: WalkerState, held: boolean, dt: number): boolean {
  if (!held || w.diving || w.fuel <= 0) w.skating = false;
  else if (w.dashing > 0) w.skating = true;
  if (w.skating && w.dashing <= 0) {
    w.fuel = Math.max(0, w.fuel - WALKER.skate.drain * dt);
    w.idle = 0;
  }
  return w.skating;
}
