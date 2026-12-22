// The flight: the UltraGlider on the rail across the void (src/flight/course.ts), the machines, and
// SKYBOX at the end of it (src/flight/skybox.ts). Pure: no three.js, stepped at a fixed rate, with events
// drained by the renderer and the game, like the sim on foot (src/game/sim.ts).
//
// The glider:
//  - carried along the rail; you steer it anywhere in a box round it (BOX), and it banks into its turns.
//  - lasers: hold fire, two from the wingtips by turns, straight down its nose (which tilts the way
//    you're steering), pulled a little toward a machine near the line.
//  - the Ultra Blast: a homing bolt at whatever's nearest the line ahead (or straight on), that bursts
//    and takes everything round it. A few seconds between them.
//  - lock-on: hold the Blast's button instead and the reticle paints what comes into it, one a beat, up to six;
//    let go and a missile goes for each (LOCK). Let go before anything's painted and it's the Ultra Blast.
//  - near misses: skim past a tower, an arch, a walkway or a piston without touching it and the meter fills
//    back a way (NEAR): the closer you fly, the more you can boost.
//  - the roll: a barrel roll that knocks shots aside (back the way they came, to hit what fired them)
//    and throws you sideways.
//  - boost and brake, off one meter that fills back up.
//  - its guns: every third ring hots them up (GUNS): one wing at a time, then both, then both and hotter. A
//    crash costs you a step.
//  - its shield: hits take it down, rings put it back up. Out of shield, you crash, and fly again from
//    the start of the leg you were on.
// After SKYBOX: CULL's ambush (src/flight/ambush.ts), which can't be won; the glider goes down for good.
import type { Vec3 } from '../game/collision';
import { AMBUSH, type AmbushState, createAmbush } from './ambush';
import { BOSS_D, BOX, CUES, type CraftKind, LEGS, type LegId, type Pattern, RINGS, RING_RADIUS, SHIP, SOLIDS, type Solid, WAVES, type Wave, railPoint, railSlope, railX, solidAt } from './course';
import { SKYBOX, type Skybox, type SkyboxEvent, coreAt, createSkybox, fighting, hitCore, hitStar, netCovers, skyboxHp, skyboxMax, hitTile, openTileAt, starAt, stepSkybox, tileAt } from './skybox';
import { RULES, type Rules, hitTakes } from '../game/difficulty';

export const FLIGHT_STEP = 1 / 120;

export const GLIDER = {
  speed: 34,
  boost: 58,
  brake: 20,
  /** How fast it gets to the speed it's after (per second). */
  accel: 2.5,
  steer: { x: 26, y: 19, rate: 7 },
  radius: 1.0,
  shield: 100,
  fire: { every: 0.085, speed: 200, life: 1.1, wing: 1.25, damage: 1, assist: 0.09, range: 230, tilt: 0.0065 },
  /** The Ultra Blast: a big homing bolt (`size`: what it brushes past sets it off) that bursts wide, and its
   *  fireball hangs there `linger` seconds, `fire` across: anything that flies into it takes `damage` too. */
  blast: { cooldown: 2.6, speed: 120, turn: 6, life: 2.4, radius: 15, damage: 8, cone: 0.4, range: 220, size: 2.2, linger: 2.2, fire: 11 },
  roll: { time: 0.55, cool: 0.2, deflect: 3.2, side: 1.7 },
  /** The meter, per second: boosting or braking drains it, flying fills it. */
  meter: { drain: 0.5, fill: 0.28, again: 0.3 },
  hurtInvuln: 0.75,
  /** Kills this close together (seconds) make a chain; three or more, and a bonus when it ends. */
  chain: 1.1,
  crash: 2.6,
  damage: { solid: 15, shot: 8, craft: 12, panel: 14, seeker: 10 },
  ring: 20,
  /** Hits for an ACE (a medal, and Rivet notices). */
  ace: 150,
} as const;

/** The lasers, hotted up by rings (`rings` of them a step): one wing at a time; both together; both, and hotter
 *  (`damage` to a machine, `size` of the bolt). */
export const GUNS = { rings: 3, top: 3, step: [{ every: 0.085, both: false, damage: 1, size: 0.6 }, { every: 0.1, both: true, damage: 1, size: 0.7 }, { every: 0.09, both: true, damage: 2, size: 1.1 }] } as const;

/** Lock-on: hold the Blast's button past `tap` and it paints a target every `every` s (in `cone` of the nose,
 *  `range` off), up to `max` (SKYBOX's targets can be painted more than once); let go and a missile goes for
 *  each, fanned out (`fan` m/s across each), homing harder than the Blast's, bursting small (`radius`) for
 *  `damage` (`boss` to SKYBOX). The Blast's cooldown after. */
export const LOCK = { tap: 0.22, every: 0.11, max: 6, cone: 0.36, range: 230, speed: 95, turn: 9, life: 2.4, size: 1.2, radius: 5, damage: 4, boss: 2, fan: 9 } as const;

/** Near misses: within `band` m of a solid's face (not touching), past it, the meter fills back `refill`; not
 *  more than once each `gap` s (an arch is three solids). */
export const NEAR = { band: 2.6, refill: 0.3, gap: 0.45 } as const;

/** The new machines' ways: a strip's speed down the lane and its winding; a seeker's (and how fast it turns
 *  to you); a carrier's: how far ahead it paces, how long, its darts. */
export const MACHINES = {
  strip: { speed: 24, every: 0.17, wind: [11, 5], bonus: 5 },
  seeker: { speed: 17, turn: 8.5, arm: 0.6 },
  carrier: { lead: 70, closing: 30, pace: 14, darts: 3.6, fan: 3, angle: 0.1 },
} as const;

/** Each machine's health and size (a sphere), and its shots. */
export const CRAFT: Record<FlyerKind, { hp: number; radius: number; fire: number; points: number }> = {
  dart: { hp: 1, radius: 1.7, fire: 2.6, points: 1 },
  kite: { hp: 3, radius: 2.2, fire: 1.5, points: 2 },
  spinner: { hp: 2, radius: 2.3, fire: 0, points: 1 },
  pylon: { hp: 4, radius: 2.4, fire: 1.7, points: 2 },
  strip: { hp: 1, radius: 1.5, fire: 0, points: 1 },
  seeker: { hp: 2, radius: 1.4, fire: 0, points: 1 },
  carrier: { hp: 16, radius: 6, fire: 2.2, points: 6 },
  heart: { hp: 36, radius: 4.2, fire: 1.5, points: 12 },
  panel: { hp: SKYBOX.panel.hp, radius: 3.4, fire: 0, points: 1 },
};

const ENEMY_SHOT = { speed: 58, life: 3.2, radius: 0.55 };

export type FlyerKind = CraftKind | 'panel';

export interface FlightInput {
  /** -1..1: the stick, across and up. */
  steerX: number;
  steerY: number;
  /** Metres to move this step, from the mouse. */
  nudgeX?: number;
  nudgeY?: number;
  fireHeld: boolean;
  blastPressed: boolean;
  /** The Blast's button held (lock-on). Left out: let go at once (a tap: the Ultra Blast). */
  blastHeld?: boolean;
  rollPressed: boolean;
  boostHeld: boolean;
  brakeHeld: boolean;
}

export const NO_INPUT: FlightInput = { steerX: 0, steerY: 0, fireHeld: false, blastPressed: false, rollPressed: false, boostHeld: false, brakeHeld: false };

export interface Glider {
  d: number;
  /** Offsets from the rail: across, and up. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  meter: number;
  /** Run dry: no boost or brake till it's filled back a way. */
  spent: boolean;
  /** Boosting (1), braking (-1) or neither. */
  thrust: -1 | 0 | 1;
  roll: number;
  rollDir: number;
  rollCool: number;
  shield: number;
  invuln: number;
  fireWait: number;
  wing: 1 | -1;
  blastWait: number;
  /** Seconds since it crashed (0: flying). */
  crashed: number;
}

export interface Craft {
  id: number;
  kind: FlyerKind;
  pattern: Pattern;
  hp: number;
  d: number;
  ox: number;
  oy: number;
  /** Where it's headed, across and up (chasers, cross, panels). */
  tx: number;
  ty: number;
  t: number;
  /** chase: 0 behind you, 1 pacing ahead, 2 leaving. */
  phase: number;
  fireWait: number;
  dir: number;
  seed: number;
  alive: boolean;
  pos: Vec3;
  /** Which way it's going (world), for its nose. */
  heading: Vec3;
  /** A flash when hit, 0..1. */
  flash: number;
  /** How far ahead it keeps, pacing. */
  lead: number;
  /** A strip's: which one it's in (0 none), where it set off from, and its place in the line. */
  group: number;
  d0: number;
  ox0: number;
  oy0: number;
  /** How fast it's moving (world, m/s), for drawing it between steps. */
  vel: Vec3;
  /** A carrier: the clock to its next darts. */
  dartWait: number;
}

export interface Bolt {
  pos: Vec3;
  vel: Vec3;
  life: number;
  /** Which step of your guns fired it (1..3). */
  gun: number;
}

export interface Missile {
  pos: Vec3;
  vel: Vec3;
  life: number;
  target: Target | null;
  /** One of a lock-on volley's (smaller, quicker to turn, a small burst, no fireball). */
  small?: boolean;
}

/** The Blast's button held: how long, what's painted, the clock to the next. */
export interface Painting {
  held: number;
  locks: Target[];
  wait: number;
}

/** An Ultra Blast's fireball, hanging where it burst: how long it's been there, and who it's had already. */
export interface Fireball {
  pos: Vec3;
  t: number;
  burnt: Set<number>;
}

export interface EnemyShot {
  pos: Vec3;
  vel: Vec3;
  life: number;
  /** Knocked back by a roll: now it hits machines. */
  turned: boolean;
}

export type Target = { kind: 'craft'; id: number } | { kind: 'tile'; i: number } | { kind: 'core' } | { kind: 'star' } | { kind: 'cull' };

export type FlightEvent =
  | { type: 'fire'; at: Vec3 }
  | { type: 'blast'; at: Vec3 }
  | { type: 'boom'; at: Vec3; small?: boolean }
  /** Lock-on: a target painted (how many now); the volley let go. */
  | { type: 'lock'; at: Vec3; n: number }
  | { type: 'volley'; at: Vec3; n: number }
  /** A near miss: past a solid, close; the meter filled back. */
  | { type: 'nearMiss'; at: Vec3 }
  | { type: 'roll' }
  | { type: 'boost' }
  | { type: 'craftHit'; at: Vec3 }
  | { type: 'craftKilled'; at: Vec3; kind: FlyerKind }
  | { type: 'enemyFire'; at: Vec3 }
  | { type: 'deflect'; at: Vec3 }
  | { type: 'clank'; at: Vec3 }
  | { type: 'shotSolid'; at: Vec3 }
  | { type: 'hurt'; amount: number; at: Vec3 }
  | { type: 'scrape'; at: Vec3 }
  | { type: 'ring'; at: Vec3 }
  | { type: 'cue'; id: string }
  | { type: 'leg'; id: LegId; name: string }
  | { type: 'crashed'; at: Vec3 }
  | { type: 'respawned' }
  | { type: 'ace' }
  | { type: 'chaser' }
  | { type: 'bossHit'; at: Vec3 }
  | { type: 'won' }
  /** CULL's ambush: he's here; he blinks away (and back); his viewfinder closes on you; it cuts you down; the
   *  glider's gone (the cinematic's turn). */
  | { type: 'cullArrives'; at: Vec3 }
  | { type: 'cullBlink'; at: Vec3; hit: boolean }
  | { type: 'cullFire'; at: Vec3 }
  | { type: 'cullSelect' }
  | { type: 'shotDown'; at: Vec3 }
  | { type: 'fallen' }
  /** Kills one after another: the chain's length (from three); and when it ends, its bonus. */
  | { type: 'chain'; n: number }
  | { type: 'chainEnd'; n: number; bonus: number }
  /** A whole strip shot down. */
  | { type: 'stripClear'; at: Vec3; bonus: number }
  /** A seeker's armed (it's coming for you); one knocked away by a roll. */
  | { type: 'seeker'; at: Vec3 }
  | { type: 'swatted'; at: Vec3 }
  /** A carrier's let out its darts. */
  | { type: 'launch'; at: Vec3 }
  /** Your guns are up a step (to `gun`, 1..3). */
  | { type: 'guns'; gun: number }
  /** The Collector's heart is broken: down it goes. */
  | { type: 'shipDown'; at: Vec3 }
  | SkyboxEvent;

const ahead = (w: Wave): number => (w.pattern === 'fixed' ? w.d - 240 : w.d);
/** The waves, in the order they come. */
const QUEUE = [...WAVES].sort((a, b) => ahead(a) - ahead(b));

export class FlightSim {
  /** How hard it is (only what hits you: the rest's as it was made). */
  rules: Rules = RULES.normal;
  /** Only SKYBOX, again (src/play/bout.ts): as it was, or as CULL's drawn it since. No ambush after. */
  bout: 'plain' | 'ex' | null = null;
  glider!: Glider;
  crafts: Craft[] = [];
  bolts: Bolt[] = [];
  missiles: Missile[] = [];
  /** The Blast's button held, painting (null: not). */
  painting: Painting | null = null;
  /** Solids you're skimming (whether you touched it), and when the last near miss was. */
  private brushing = new Map<Solid, boolean>();
  private lastNear = -9;
  fireballs: Fireball[] = [];
  shots: EnemyShot[] = [];
  boss: Skybox | null = null;
  time = 0;
  hits = 0;
  /** Which leg you'd start again from, and your hits when you got there. */
  leg = 0;
  private hitsAtLeg = 0;
  rings = new Set<number>();
  /** The ACE's been said. */
  ace = false;
  /** SKYBOX is down and gone: the way's open. (Or so you'd think.) */
  won = false;
  /** CULL's ambush, once SKYBOX is gone. */
  ambush: AmbushState | null = null;
  private waveAt = 0;
  private cueAt = 0;
  private nextId = 1;
  private nextGroup = 1;
  /** Strips: how many in each, and whether any got away. */
  private strips = new Map<number, { left: number; lost: boolean }>();
  /** The chain going: how many, and when the last kill was. */
  chain = 0;
  private lastKill = -9;
  /** The course's solids, where they are now (the pipeline's move). */
  readonly solids: Solid[] = SOLIDS.map((x) => ({ ...x }));
  private events: FlightEvent[] = [];
  /** Your guns: which step (1..3), and rings toward the next. */
  gun = 1;
  charge = 0;
  /** When the Collector's heart broke (null: it hasn't). */
  shipDown: number | null = null;
  /** Nothing hurts you (tests and the debug hooks). */
  invulnerable = false;

  constructor(private readonly rand: () => number = Math.random, startLeg = 0, bout: 'plain' | 'ex' | null = null) {
    this.bout = bout;
    this.startFrom(startLeg);
  }

  /** Starts (again) from a leg: everything before it's gone by, everything after it's to come. */
  startFrom(leg: number): void {
    this.leg = leg;
    const d = LEGS[leg].d;
    this.glider = {
      d,
      x: 0,
      y: 12,
      vx: 0,
      vy: 0,
      speed: GLIDER.speed,
      meter: 1,
      spent: false,
      thrust: 0,
      roll: 0,
      rollDir: 1,
      rollCool: 0,
      shield: GLIDER.shield,
      invuln: 1.2,
      fireWait: 0,
      wing: 1,
      blastWait: 0,
      crashed: 0,
    };
    if (this.bout) this.gun = GUNS.top - 1; // (as you'd likely have it by then)
    this.hits = this.hitsAtLeg = leg === 0 ? 0 : this.hitsAtLeg;
    this.crafts = [];
    this.bolts = [];
    this.missiles = [];
    this.painting = null;
    this.brushing.clear();
    this.fireballs = [];
    this.shots = [];
    this.strips.clear();
    this.chain = 0;
    this.boss = d >= BOSS_D ? createSkybox(200, this.bout === 'ex') : null;
    if (leg === 0) this.shipDown = null;
    this.moveSolids();
    this.waveAt = QUEUE.findIndex((w) => ahead(w) >= d);
    if (this.waveAt < 0) this.waveAt = QUEUE.length;
    this.cueAt = CUES.findIndex((c) => c.d >= d);
    if (this.cueAt < 0) this.cueAt = CUES.length;
    for (const [i, r] of RINGS.entries()) if (r.d >= d) this.rings.delete(i);
  }

  drain(): FlightEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  private emit(e: FlightEvent): void {
    this.events.push(e);
  }

  /** The glider, in the world. */
  gliderPos(): Vec3 {
    const g = this.glider;
    return railPoint(g.d, g.x, g.y);
  }

  /** Where its nose points (a unit vector): down the rail, tilted the way you're steering. */
  nose(): Vec3 {
    const g = this.glider;
    const k = GLIDER.fire.tilt;
    return norm({ x: railSlope(g.d) + g.vx * k, y: g.vy * k, z: -1 });
  }

  /** The leg you're on. */
  legId(): LegId {
    let id: LegId = LEGS[0].id;
    for (const l of LEGS) if (this.glider.d >= l.d) id = l.id;
    return id;
  }

  step(input: FlightInput, dt: number): void {
    this.time += dt;
    this.moveSolids();
    const g = this.glider;
    const am = this.ambush;
    if (am && am.down > 0) {
      // Going down, for good: it tumbles away under you, and then the cinematic
      am.down += dt;
      g.crashed += dt;
      g.d += g.speed * 0.45 * dt;
      g.y -= (6 + am.down * 9) * dt;
      this.stepCrafts(dt);
      this.stepShots(dt);
      if (am.down >= AMBUSH.down && !am.fallen) {
        am.fallen = true;
        this.emit({ type: 'fallen' });
      }
      return;
    }
    if (g.crashed > 0) {
      g.crashed += dt;
      g.d += g.speed * 0.5 * dt;
      g.y = Math.max(0, g.y - 12 * dt);
      this.stepShots(dt);
      if (g.crashed >= GLIDER.crash) {
        this.gun = Math.max(1, this.gun - 1);
        this.charge = 0;
        this.startFrom(this.leg);
        this.emit({ type: 'respawned' });
      }
      return;
    }
    this.fly(input, dt);
    this.spawn();
    this.stepCrafts(dt);
    this.fire(input, dt);
    this.stepBolts(dt);
    this.stepMissiles(dt);
    this.stepShots(dt);
    this.collide();
    this.stepBoss(dt);
    if (this.ambush) this.stepAmbush(dt);
    this.places();
    // A chain ends: its bonus
    if (this.chain > 0 && this.time - this.lastKill > GLIDER.chain) {
      if (this.chain >= 3) {
        const bonus = Math.floor(this.chain / 2);
        this.score(bonus);
        this.emit({ type: 'chainEnd', n: this.chain, bonus });
      }
      this.chain = 0;
    }
  }

  /** What moves in the lane (the pipeline's, and what comes in as you near it), where it is now. */
  private moveSolids(): void {
    SOLIDS.forEach((x, i) => {
      if (x.move || x.near) solidAt(x, this.time, this.solids[i], this.glider.d);
    });
  }

  private fly(input: FlightInput, dt: number): void {
    const g = this.glider;
    const S = GLIDER.steer;
    // Speed: boost or brake off the meter, which fills back up when you're doing neither
    if (g.spent && g.meter >= GLIDER.meter.again) g.spent = false;
    const want = g.spent ? 0 : input.boostHeld ? 1 : input.brakeHeld ? -1 : 0;
    if (want === 1 && g.thrust !== 1) this.emit({ type: 'boost' });
    g.thrust = want;
    g.meter = want ? Math.max(0, g.meter - GLIDER.meter.drain * dt) : Math.min(1, g.meter + GLIDER.meter.fill * dt);
    if (g.meter <= 0) g.spent = true;
    const target = want === 1 ? GLIDER.boost : want === -1 ? GLIDER.brake : GLIDER.speed;
    g.speed += (target - g.speed) * Math.min(1, GLIDER.accel * dt);
    g.d += g.speed * dt;
    // Steering: toward the stick's velocity; rolling throws you sideways
    g.rollCool = Math.max(0, g.rollCool - dt);
    if (input.rollPressed && g.roll <= 0 && g.rollCool <= 0) {
      g.roll = GLIDER.roll.time;
      g.rollDir = input.steerX < -0.2 ? -1 : input.steerX > 0.2 ? 1 : g.vx < -2 ? -1 : 1;
      this.emit({ type: 'roll' });
    }
    const side = g.roll > 0 ? GLIDER.roll.side : 1;
    const k = Math.min(1, S.rate * dt);
    g.vx += (clamp(input.steerX, -1, 1) * S.x * side - g.vx) * k;
    g.vy += (clamp(input.steerY, -1, 1) * S.y - g.vy) * k;
    if (g.roll > 0) {
      g.roll = Math.max(0, g.roll - dt);
      if (g.roll === 0) g.rollCool = GLIDER.roll.cool;
    }
    g.x += g.vx * dt + (input.nudgeX ?? 0);
    g.y += g.vy * dt + (input.nudgeY ?? 0);
    if (Math.abs(g.x) > BOX.x) {
      g.x = clamp(g.x, -BOX.x, BOX.x);
      g.vx = 0;
    }
    if (g.y < BOX.yLo || g.y > BOX.yHi) {
      g.y = clamp(g.y, BOX.yLo, BOX.yHi);
      g.vy = 0;
    }
    g.invuln = Math.max(0, g.invuln - dt);
    g.blastWait = Math.max(0, g.blastWait - dt);
  }

  /** Waves come as you get to them. */
  private spawn(): void {
    const g = this.glider;
    while (this.waveAt < QUEUE.length && ahead(QUEUE[this.waveAt]) <= g.d) {
      this.launch(QUEUE[this.waveAt]);
      this.waveAt++;
    }
  }

  private launch(w: Wave): void {
    const g = this.glider;
    const n = w.n ?? 1;
    const spread = w.spread ?? 5;
    let behind = false;
    for (let i = 0; i < n; i++) {
      const mid = i - (n - 1) / 2;
      const c = this.craft(w.kind, w.pattern);
      const ox = (w.ox ?? 0) + mid * spread;
      const oy = w.oy ?? 12;
      c.dir = w.dir ?? 1;
      switch (w.pattern) {
        case 'headon':
          [c.d, c.ox, c.oy] = [g.d + 170 + Math.abs(mid) * 7, ox, oy];
          break;
        case 'cross':
          [c.d, c.ox, c.oy, c.tx] = [g.d + 120 + i * 4, -c.dir * (40 + i * 8), oy + mid * 1.5, c.dir * 60];
          break;
        case 'chase':
          [c.d, c.ox, c.oy, c.tx, c.ty] = [g.d - 30 - i * 7, ox * 0.4, 4, ox, oy];
          c.lead = 55 + i * 6;
          behind = true;
          break;
        case 'dive':
          [c.d, c.ox, c.oy, c.ty] = [g.d + 150 + i * 9, ox, 42 + i * 3, oy];
          break;
        case 'fixed':
          [c.d, c.ox, c.oy] = [w.d, ox, oy];
          break;
        case 'snake':
          // One after another down the same way: the later ones wait their turn
          [c.d0, c.ox0, c.oy0] = [g.d + 190, w.ox ?? 0, oy];
          [c.d, c.ox, c.oy] = [c.d0, c.ox0, c.oy0];
          c.t = -i * MACHINES.strip.every;
          c.dir = w.dir ?? 1;
          break;
        case 'home':
          [c.d, c.ox, c.oy] = [g.d + 150 + Math.abs(mid) * 10, ox, oy];
          c.fireWait = MACHINES.seeker.arm;
          break;
        case 'carry':
          [c.d, c.ox, c.oy, c.tx, c.ty] = [g.d + 230, ox, oy + 8, ox, oy];
          c.dartWait = 2;
          break;
      }
      c.pos = railPoint(c.d, c.ox, c.oy);
      this.crafts.push(c);
    }
    if (w.pattern === 'snake') {
      const id = this.nextGroup++;
      for (const c of this.crafts.slice(-n)) [c.group, c.seed] = [id, this.crafts[this.crafts.length - n].seed];
      this.strips.set(id, { left: n, lost: false });
    }
    if (behind) this.emit({ type: 'chaser' });
  }

  private craft(kind: FlyerKind, pattern: Pattern): Craft {
    return {
      id: this.nextId++,
      kind,
      pattern,
      hp: CRAFT[kind].hp,
      d: 0,
      ox: 0,
      oy: 0,
      tx: 0,
      ty: 0,
      t: 0,
      phase: 0,
      fireWait: 0.8 + this.rand() * CRAFT[kind].fire,
      dir: 1,
      seed: this.rand() * 10,
      alive: true,
      pos: { x: 0, y: 0, z: 0 },
      heading: { x: 0, y: 0, z: 1 },
      flash: 0,
      lead: 55,
      group: 0,
      d0: 0,
      ox0: 0,
      oy0: 0,
      vel: { x: 0, y: 0, z: 0 },
      dartWait: 0,
    };
  }

  private stepCrafts(dt: number): void {
    const g = this.glider;
    for (const c of this.crafts) {
      if (!c.alive) continue;
      c.t += dt;
      c.flash = Math.max(0, c.flash - dt * 5);
      const was = c.pos;
      const weave = Math.sin(c.t * 2.2 + c.seed);
      let fires = false;
      switch (c.pattern) {
        case 'headon':
          c.d -= 22 * dt;
          c.ox += weave * 4 * dt;
          c.oy += Math.cos(c.t * 1.7 + c.seed) * 2 * dt;
          fires = c.d - g.d < 140 && c.d - g.d > 45;
          break;
        case 'cross':
          c.ox += c.dir * 27 * dt;
          c.oy += weave * 2 * dt;
          fires = Math.abs(c.ox) < 20;
          break;
        case 'dive':
          c.d -= 14 * dt;
          c.oy += (c.ty - c.oy) * Math.min(1, 1.6 * dt);
          c.ox += weave * 3 * dt;
          fires = c.d - g.d < 130 && c.d - g.d > 45;
          break;
        case 'chase':
          if (c.phase === 0) {
            // Up from behind you, and past
            c.d += (g.speed + 30) * dt;
            c.ox += (c.tx - c.ox) * Math.min(1, 1.2 * dt);
            c.oy += (c.ty - c.oy) * Math.min(1, 1.2 * dt);
            if (c.d > g.d + c.lead) [c.phase, c.t] = [1, 0];
          } else if (c.phase === 1) {
            // Pacing you, ahead, weaving, firing back
            c.d = g.d + c.lead + Math.sin(c.t * 0.8 + c.seed) * 6;
            c.ox = c.tx + Math.sin(c.t * 1.1 + c.seed) * 7;
            c.oy = c.ty + Math.cos(c.t * 0.9 + c.seed) * 4;
            fires = true;
            if (c.t > 8) [c.phase, c.t] = [2, 0];
          } else {
            c.d += (g.speed + 40) * dt;
            c.oy += 25 * dt;
          }
          break;
        case 'fixed':
          fires = (c.kind === 'pylon' || c.kind === 'heart') && c.d - g.d < 150 && c.d - g.d > 25;
          break;
        case 'snake': {
          // Down the lane toward you, winding, each where the one before it was a moment ago
          const M = MACHINES.strip;
          const u = Math.max(0, c.t);
          c.d = c.d0 - M.speed * u;
          c.ox = Math.max(-BOX.x, Math.min(BOX.x, c.ox0 + c.dir * M.wind[0] * Math.sin(u * 1.5 + c.seed)));
          c.oy = Math.max(BOX.yLo + 1, Math.min(BOX.yHi - 1, c.oy0 + M.wind[1] * Math.sin(u * 1.1 + c.seed * 0.7)));
          break;
        }
        case 'home': {
          // Toward you, turning to you as it comes (you can outfly it, or shoot it, or swat it with a roll)
          const M = MACHINES.seeker;
          c.d -= M.speed * dt;
          if (c.fireWait > 0) {
            c.fireWait -= dt;
            if (c.fireWait <= 0) this.emit({ type: 'seeker', at: { ...c.pos } });
          } else if (c.d > g.d) {
            const dx = g.x - c.ox, dy = g.y - c.oy, l = Math.hypot(dx, dy) || 1;
            const k = Math.min(l, M.turn * dt);
            c.ox += (dx / l) * k;
            c.oy += (dy / l) * k;
          }
          break;
        }
        case 'carry': {
          const M = MACHINES.carrier;
          if (c.phase === 0) {
            // In from far ahead, down to its height, to pace you
            c.d = Math.max(g.d + M.lead, c.d - M.closing * dt + g.speed * dt);
            c.oy += (c.ty - c.oy) * Math.min(1, 0.8 * dt);
            if (c.d <= g.d + M.lead + 0.5) [c.phase, c.t] = [1, 0];
          } else if (c.phase === 1) {
            c.d = g.d + M.lead + Math.sin(c.t * 0.5) * 8;
            c.ox = c.tx + Math.sin(c.t * 0.45 + c.seed) * 9;
            c.oy = c.ty + Math.sin(c.t * 0.7) * 2;
            fires = true;
            c.dartWait -= dt;
            if (c.dartWait <= 0) {
              c.dartWait = M.darts;
              for (const side of [-1, 1]) {
                const dart = this.craft('dart', 'chase');
                [dart.d, dart.ox, dart.oy, dart.tx, dart.ty, dart.phase, dart.lead] = [c.d - 3, c.ox + side * 3, c.oy - 1, c.ox + side * 9, c.oy - 3, 1, M.lead - 30];
                dart.pos = railPoint(dart.d, dart.ox, dart.oy);
                this.crafts.push(dart);
              }
              this.emit({ type: 'launch', at: { ...c.pos } });
            }
            if (c.t > M.pace) [c.phase, c.t] = [2, 0];
          } else {
            c.d += (g.speed + 30) * dt;
            c.oy += 14 * dt;
          }
          break;
        }
      }
      if (c.kind === 'panel') {
        c.d -= SKYBOX.panel.speed * dt;
        c.ox += c.tx * dt;
        c.oy += c.ty * dt;
      }
      c.pos = railPoint(c.d, c.ox, c.oy);
      const dx = c.pos.x - was.x, dy = c.pos.y - was.y, dz = c.pos.z - was.z;
      c.vel = dt > 0 && c.t > dt ? { x: dx / dt, y: dy / dt, z: dz / dt } : { x: 0, y: 0, z: -g.speed };
      if (dx * dx + dy * dy + dz * dz > 1e-6) c.heading = norm({ x: dx, y: dy, z: dz });
      // Firing at you (a pylon turns to; the rest fire down their way, aimed)
      if (fires && CRAFT[c.kind].fire > 0) {
        c.fireWait -= dt;
        if (c.fireWait <= 0) {
          // (CULL's army: far more of it, all at once, and sprayed so there's no slipping between)
          const am = this.ambush?.arrived;
          c.fireWait = CRAFT[c.kind].fire * (0.8 + this.rand() * 0.5) * (am ? AMBUSH.armyFire : 1);
          this.shootAt(c.pos, am ? (this.rand() - 0.5) * 0.05 : 0);
          if (c.kind === 'kite' || c.kind === 'heart') {
            this.shootAt(c.pos, -0.07);
            this.shootAt(c.pos, 0.07);
          }
          if (c.kind === 'carrier')
            for (let k = 1; k <= MACHINES.carrier.fan / 2 + 1; k++) {
              this.shootAt(c.pos, -k * MACHINES.carrier.angle);
              this.shootAt(c.pos, k * MACHINES.carrier.angle);
            }
        }
      }
      // Gone by (or gone off)
      const behind = c.d < g.d - 15 && !(c.pattern === 'chase' && c.phase === 0);
      if (behind || c.t > 40 || (c.pattern === 'cross' && Math.abs(c.ox) > 70) || (c.phase === 2 && c.t > 3)) {
        c.alive = false;
        // A strip with one gone by: no bonus for it
        const st = c.group ? this.strips.get(c.group) : null;
        if (st) st.lost = true;
      }
    }
    this.crafts = this.crafts.filter((c) => c.alive);
  }

  /** A shot from `from`, at you (led a little), `spread` radians across. */
  private shootAt(from: Vec3, spread: number): void {
    const g = this.glider;
    const at = this.gliderPos();
    const dist = Math.hypot(at.x - from.x, at.y - from.y, at.z - from.z);
    const tau = dist / (ENEMY_SHOT.speed + g.speed);
    // (CULL's lot lead you all the way: they know where you'll be)
    const k = this.ambush?.arrived ? 1 : 0.5;
    const lead = { x: at.x + g.vx * tau * k, y: at.y + g.vy * tau * k, z: at.z - g.speed * tau };
    let dir = norm({ x: lead.x - from.x, y: lead.y - from.y, z: lead.z - from.z });
    if (spread) dir = norm({ x: dir.x + spread, y: dir.y, z: dir.z });
    this.shots.push({ pos: { ...from }, vel: scale(dir, ENEMY_SHOT.speed), life: ENEMY_SHOT.life, turned: false });
    this.emit({ type: 'enemyFire', at: { ...from } });
  }

  private fire(input: FlightInput, dt: number): void {
    const g = this.glider;
    g.fireWait = Math.max(0, g.fireWait - dt);
    const at = this.gliderPos();
    if (input.fireHeld && g.fireWait <= 0) {
      const G = GUNS.step[this.gun - 1];
      g.fireWait = G.every;
      g.wing = g.wing === 1 ? -1 : 1;
      const dir = this.aim();
      for (const wing of G.both ? [-1, 1] : [g.wing]) {
        const from = { x: at.x + wing * GLIDER.fire.wing, y: at.y - 0.1, z: at.z - 0.6 };
        this.bolts.push({ pos: from, vel: add(scale(dir, GLIDER.fire.speed), { x: 0, y: 0, z: -g.speed }), life: GLIDER.fire.life, gun: this.gun });
        if (wing === g.wing) this.emit({ type: 'fire', at: from });
      }
    }
    // The Blast's button: a tap's the Ultra Blast; held, it paints, and let go, the volley
    if (input.blastPressed && g.blastWait <= 0 && !this.painting) this.painting = { held: 0, locks: [], wait: LOCK.tap };
    const P = this.painting;
    if (!P) return;
    P.locks = P.locks.filter((t) => this.targetPos(t));
    if (input.blastHeld) {
      P.held += dt;
      P.wait -= dt;
      if (P.wait <= 0 && P.locks.length < LOCK.max) {
        const t = this.paint(P.locks);
        if (t) {
          P.locks.push(t.target);
          P.wait = LOCK.every;
          this.emit({ type: 'lock', at: { ...t.pos }, n: P.locks.length });
        }
      }
      return;
    }
    this.painting = null;
    g.blastWait = GLIDER.blast.cooldown;
    const from = { x: at.x, y: at.y - 0.4, z: at.z - 1 };
    if (!P.locks.length) {
      const target = this.lockOn();
      this.missiles.push({ pos: from, vel: add(scale(this.nose(), GLIDER.blast.speed), { x: 0, y: 0, z: -g.speed }), life: GLIDER.blast.life, target });
      this.emit({ type: 'blast', at: from });
      return;
    }
    // The volley: fanned out across and up, each turning in on its own
    const n = P.locks.length;
    P.locks.forEach((target, i) => {
      const k = i - (n - 1) / 2;
      const kick = { x: k * LOCK.fan, y: LOCK.fan * 0.6 * (i % 2 ? 1 : -0.4), z: -g.speed };
      this.missiles.push({ pos: { ...from }, vel: add(scale(this.nose(), LOCK.speed), kick), life: LOCK.life, target, small: true });
    });
    this.emit({ type: 'volley', at: from, n });
  }

  /** The next thing to paint: nearest the nose in the lock's cone, not painted yet (SKYBOX's can be again). */
  private paint(painted: readonly Target[]): { target: Target; pos: Vec3 } | null {
    const nose = this.nose();
    const from = this.gliderPos();
    let best: { target: Target; pos: Vec3 } | null = null;
    let bestA: number = LOCK.cone;
    for (const t of this.targets()) {
      if (t.target.kind === 'craft' && painted.some((p) => p.kind === 'craft' && p.id === (t.target as { id: number }).id)) continue;
      if (t.target.kind === 'tile' && painted.some((p) => p.kind === 'tile' && p.i === (t.target as { i: number }).i)) continue;
      const to = { x: t.pos.x - from.x, y: t.pos.y - from.y, z: t.pos.z - from.z };
      const len = Math.hypot(to.x, to.y, to.z);
      if (len < 6 || len > LOCK.range) continue;
      const a = Math.acos(clamp(dot(to, nose) / len, -1, 1));
      if (a < bestA) [bestA, best] = [a, t];
    }
    return best;
  }

  /** Where each painted target is now (for the reticle's marks). */
  lockedAt(): Vec3[] {
    return (this.painting?.locks ?? []).flatMap((t) => {
      const p = this.targetPos(t);
      return p ? [p] : [];
    });
  }

  /** The lasers' line: down the nose, pulled to a target near it. */
  aim(): Vec3 {
    const nose = this.nose();
    const from = this.gliderPos();
    let best: Vec3 | null = null;
    let bestA: number = GLIDER.fire.assist;
    for (const t of this.targets()) {
      const to = { x: t.pos.x - from.x, y: t.pos.y - from.y, z: t.pos.z - from.z };
      const len = Math.hypot(to.x, to.y, to.z);
      if (len < 8 || len > GLIDER.fire.range) continue;
      const a = Math.acos(clamp(dot(to, nose) / len, -1, 1));
      if (a < bestA) [bestA, best] = [a, scale(to, 1 / len)];
    }
    return best ?? nose;
  }

  /** What the Ultra Blast goes for: nearest the line ahead, in its cone. */
  lockOn(): Target | null {
    const nose = this.nose();
    const from = this.gliderPos();
    let best: Target | null = null;
    let bestA: number = GLIDER.blast.cone;
    for (const t of this.targets()) {
      const to = { x: t.pos.x - from.x, y: t.pos.y - from.y, z: t.pos.z - from.z };
      const len = Math.hypot(to.x, to.y, to.z);
      if (len < 6 || len > GLIDER.blast.range) continue;
      const a = Math.acos(clamp(dot(to, nose) / len, -1, 1));
      if (a < bestA) [bestA, best] = [a, t.target];
    }
    return best;
  }

  /** Everything you can shoot at, and where. */
  targets(): { target: Target; pos: Vec3 }[] {
    const out: { target: Target; pos: Vec3 }[] = [];
    for (const c of this.crafts) if (c.alive) out.push({ target: { kind: 'craft', id: c.id }, pos: c.pos });
    const b = this.boss;
    if (b && b.phase === 'tiles')
      b.tiles.forEach((t, i) => {
        if (t.state !== 'broken' && t.open >= 0.5 && i !== 4) {
          const at = tileAt(b, i);
          out.push({ target: { kind: 'tile', i }, pos: railPoint(at.d, at.ox, at.oy) });
        }
      });
    if (b && b.phase === 'core') {
      const c = coreAt(b);
      out.push({ target: { kind: 'core' }, pos: railPoint(c.d, c.ox, c.oy) });
    }
    if (b && b.phase === 'net') {
      const c = starAt(b);
      out.push({ target: { kind: 'star' }, pos: railPoint(c.d, c.ox, c.oy) });
    }
    const cull = this.cullPos();
    if (cull) out.push({ target: { kind: 'cull' }, pos: cull });
    return out;
  }

  private targetPos(t: Target): Vec3 | null {
    if (t.kind === 'craft') return this.crafts.find((c) => c.id === t.id && c.alive)?.pos ?? null;
    if (t.kind === 'cull') return this.cullPos();
    const b = this.boss;
    if (!b) return null;
    if (t.kind === 'tile') {
      if (b.phase !== 'tiles' || b.tiles[t.i].state === 'broken') return null;
      const at = tileAt(b, t.i);
      return railPoint(at.d, at.ox, at.oy);
    }
    if (t.kind === 'star') {
      if (b.phase !== 'net') return null;
      const c = starAt(b);
      return railPoint(c.d, c.ox, c.oy);
    }
    if (b.phase !== 'core') return null;
    const c = coreAt(b);
    return railPoint(c.d, c.ox, c.oy);
  }

  private stepBolts(dt: number): void {
    for (const s of this.bolts) {
      s.life -= dt;
      s.pos = add(s.pos, scale(s.vel, dt));
      const G = GUNS.step[s.gun - 1];
      if (this.hitSomething(s.pos, G.size, G.damage, 'bolt')) s.life = 0;
    }
    this.bolts = this.bolts.filter((s) => s.life > 0);
  }

  private stepMissiles(dt: number): void {
    const B = GLIDER.blast;
    for (const m of this.missiles) {
      m.life -= dt;
      const to = m.target ? this.targetPos(m.target) : null;
      if (to) {
        // Turning toward it, at its speed
        const want = scale(norm({ x: to.x - m.pos.x, y: to.y - m.pos.y, z: to.z - m.pos.z }), Math.hypot(m.vel.x, m.vel.y, m.vel.z));
        const k = Math.min(1, (m.small ? LOCK.turn : B.turn) * dt);
        m.vel = add(m.vel, scale({ x: want.x - m.vel.x, y: want.y - m.vel.y, z: want.z - m.vel.z }, k));
      }
      m.pos = add(m.pos, scale(m.vel, dt));
      const size = m.small ? LOCK.size : B.size;
      const close = to && Math.hypot(to.x - m.pos.x, to.y - m.pos.y, to.z - m.pos.z) < size + 1.5;
      if (close || m.life <= 0 || this.hitSomething(m.pos, size, 0, 'probe') || this.inSolid(m.pos, 0.5)) this.burst(m);
    }
    this.missiles = this.missiles.filter((m) => m.life > 0);
    // Its fireballs: whatever flies into one burns (once each), and shots in it are gone
    for (const f of this.fireballs) {
      f.t += dt;
      const r = B.fire * (1 - 0.35 * (f.t / B.linger));
      for (const c of this.crafts) {
        if (!c.alive || f.burnt.has(c.id) || dist(c.pos, f.pos) > r + CRAFT[c.kind].radius) continue;
        f.burnt.add(c.id);
        this.hurtCraft(c, B.damage);
      }
      for (const s of this.shots) if (!s.turned && dist(s.pos, f.pos) < r) s.life = 0;
    }
    this.fireballs = this.fireballs.filter((f) => f.t < B.linger);
  }

  /** An Ultra Blast bursts: everything in reach takes it. */
  private burst(m: Missile): void {
    m.life = 0;
    const R = m.small ? LOCK.radius : GLIDER.blast.radius;
    const hurt = m.small ? LOCK.boss : SKYBOX.hurt.blast;
    this.emit(m.small ? { type: 'boom', at: { ...m.pos }, small: true } : { type: 'boom', at: { ...m.pos } });
    // (what it got now doesn't burn again in its fireball; a volley's leave none)
    if (!m.small) {
      const burnt = new Set(this.crafts.filter((c) => c.alive && dist(c.pos, m.pos) < R + CRAFT[c.kind].radius).map((c) => c.id));
      this.fireballs.push({ pos: { ...m.pos }, t: 0, burnt });
    }
    const cull = this.cullPos();
    if (cull && dist(cull, m.pos) < R + AMBUSH.radius) this.cullBlink(true);
    for (const c of this.crafts) if (c.alive && dist(c.pos, m.pos) < R + CRAFT[c.kind].radius) this.hurtCraft(c, m.small ? LOCK.damage : GLIDER.blast.damage);
    for (const s of this.shots) if (dist(s.pos, m.pos) < R) s.life = 0;
    const b = this.boss;
    if (b && b.phase === 'tiles')
      b.tiles.forEach((_, i) => {
        const at = tileAt(b, i);
        if (dist(railPoint(at.d, at.ox, at.oy), m.pos) < R + 2) hitTile(b, i, hurt, { emit: (e) => this.onBoss(e) });
      });
    if (b && b.phase === 'core') {
      const c = coreAt(b);
      if (dist(railPoint(c.d, c.ox, c.oy), m.pos) < R + SKYBOX.coreRadius) {
        hitCore(b, hurt, { emit: (e) => this.onBoss(e) });
        this.emit({ type: 'bossHit', at: { ...m.pos } });
      }
    }
    if (b && b.phase === 'net') {
      const c = starAt(b);
      if (dist(railPoint(c.d, c.ox, c.oy), m.pos) < R + SKYBOX.net.star.radius) {
        hitStar(b, hurt, { emit: (e) => this.onBoss(e) });
        this.emit({ type: 'bossHit', at: { ...m.pos } });
      }
    }
  }

  /**
   * A shot of yours at `at`: does it hit a machine, the boss, or something solid? (`probe`: only asks.)
   * Returns true if it's spent.
   */
  private hitSomething(at: Vec3, r: number, damage: number, what: 'bolt' | 'probe'): boolean {
    // CULL: never there when it lands
    const cull = this.cullPos();
    if (cull && dist(cull, at) < AMBUSH.radius + r) {
      if (what === 'bolt') this.cullBlink(true);
      return true;
    }
    for (const c of this.crafts) {
      if (!c.alive || dist(c.pos, at) > CRAFT[c.kind].radius + r) continue;
      if (what === 'bolt') this.hurtCraft(c, damage);
      return true;
    }
    const b = this.boss;
    if (b && (b.phase === 'net' || b.phase === 'unfold')) {
      // The net: the star takes it; the rest of the cross glances it off
      const d = -at.z;
      if (b.phase === 'net') {
        const c = starAt(b);
        if (dist(railPoint(c.d, c.ox, c.oy), at) < SKYBOX.net.star.radius + r) {
          if (what === 'bolt') {
            hitStar(b, SKYBOX.hurt.bolt, { emit: (e) => this.onBoss(e) });
            this.emit({ type: 'bossHit', at: { ...at } });
          }
          return true;
        }
      }
      if (Math.abs(d - b.d) < 1 + r && netCovers(b, at.x - railX(d), at.y)) {
        if (what === 'bolt') this.emit({ type: 'clank', at: { ...at } });
        return true;
      }
    } else if (b && b.phase !== 'approach' && b.phase !== 'dead' && b.phase !== 'dying') {
      const half = SKYBOX.size / 2;
      const d = -at.z;
      const ox = at.x - railX(d), oy = at.y;
      const inside = Math.abs(ox - b.ox) < half && Math.abs(oy - b.oy) < half && d > b.d - half - 0.5 && d < b.d + half;
      if (b.phase === 'core') {
        // The face is gone: in to the sun, or the walls inside
        const c = coreAt(b);
        if (dist(railPoint(c.d, c.ox, c.oy), at) < SKYBOX.coreRadius + r) {
          if (what === 'bolt') {
            hitCore(b, SKYBOX.hurt.bolt, { emit: (e) => this.onBoss(e) });
            this.emit({ type: 'bossHit', at: { ...at } });
          }
          return true;
        }
        if (inside && d > b.d) {
          if (what === 'bolt') this.emit({ type: 'clank', at: { ...at } });
          return true;
        }
      } else if (inside && b.phase === 'tiles') {
        if (what === 'probe') return true;
        const i = openTileAt(b, ox, oy);
        if (i >= 0) {
          hitTile(b, i, SKYBOX.hurt.bolt, { emit: (e) => this.onBoss(e) });
          this.emit({ type: 'bossHit', at: { ...at } });
        } else this.emit({ type: 'clank', at: { ...at } });
        return true;
      } else if (inside) {
        if (what === 'bolt') this.emit({ type: 'clank', at: { ...at } });
        return true;
      }
    }
    if (what === 'bolt' && this.inSolid(at, 0)) {
      this.emit({ type: 'shotSolid', at: { ...at } });
      return true;
    }
    return false;
  }

  private hurtCraft(c: Craft, amount: number): void {
    if (!c.alive) return;
    c.hp -= amount;
    c.flash = 1;
    if (c.hp > 0) {
      this.emit({ type: 'craftHit', at: { ...c.pos } });
      return;
    }
    c.alive = false;
    this.score(CRAFT[c.kind].points);
    this.emit({ type: 'craftKilled', at: { ...c.pos }, kind: c.kind });
    this.killed(c);
    if (c.kind === 'heart') {
      // Down goes the Collector: nothing of it's in your way any more, and its guns stop
      this.shipDown = this.time;
      this.emit({ type: 'shipDown', at: { ...c.pos } });
      for (const k of this.crafts) if (k.alive && k.kind === 'pylon' && k.d > SHIP.d0 && k.d < SHIP.d1) this.hurtCraft(k, 99);
      this.shots = [];
    }
  }

  /** A kill: the chain, and a strip's bonus if it was the last of them. */
  private killed(c: Craft): void {
    this.chain = this.time - this.lastKill <= GLIDER.chain ? this.chain + 1 : 1;
    this.lastKill = this.time;
    if (this.chain >= 3) this.emit({ type: 'chain', n: this.chain });
    const st = c.group ? this.strips.get(c.group) : null;
    if (st) {
      st.left--;
      if (st.left <= 0) {
        this.strips.delete(c.group);
        if (!st.lost) {
          this.score(MACHINES.strip.bonus);
          this.emit({ type: 'stripClear', at: { ...c.pos }, bonus: MACHINES.strip.bonus });
        }
      }
    }
  }

  private score(n: number): void {
    this.hits += n;
    if (!this.ace && this.hits >= GLIDER.ace) {
      this.ace = true;
      this.emit({ type: 'ace' });
    }
  }

  private stepShots(dt: number): void {
    const g = this.glider;
    for (const s of this.shots) {
      s.life -= dt;
      s.pos = add(s.pos, scale(s.vel, dt));
      if (-s.pos.z < g.d - 20 && !s.turned) s.life = 0;
      if (s.turned) {
        for (const c of this.crafts)
          if (c.alive && dist(c.pos, s.pos) < CRAFT[c.kind].radius + ENEMY_SHOT.radius) {
            this.hurtCraft(c, 2);
            s.life = 0;
          }
      }
      if (this.inSolid(s.pos, 0)) s.life = 0;
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  /** You against everything that can hurt you. */
  private collide(): void {
    const g = this.glider;
    const at = this.gliderPos();
    // Shots: a roll knocks them back
    for (const s of this.shots) {
      if (s.turned || s.life <= 0) continue;
      const r = dist(s.pos, at);
      if (g.roll > 0 && r < GLIDER.roll.deflect) {
        s.turned = true;
        s.vel = scale(s.vel, -1.6);
        s.life = 1.5;
        this.emit({ type: 'deflect', at: { ...s.pos } });
      } else if (r < GLIDER.radius + ENEMY_SHOT.radius) {
        s.life = 0;
        this.hurt(GLIDER.damage.shot, s.pos);
      }
    }
    // Machines: ramming one hurts you both (a seeker blows up on you; a roll swats it away)
    for (const c of this.crafts) {
      if (!c.alive) continue;
      const r = dist(c.pos, at);
      if (c.kind === 'seeker' && g.roll > 0 && r < GLIDER.roll.deflect + CRAFT.seeker.radius) {
        this.emit({ type: 'swatted', at: { ...c.pos } });
        this.hurtCraft(c, 99);
        continue;
      }
      if (r > CRAFT[c.kind].radius + GLIDER.radius) continue;
      this.hurt(c.kind === 'panel' ? GLIDER.damage.panel : c.kind === 'seeker' ? GLIDER.damage.seeker : GLIDER.damage.craft, c.pos);
      if (c.kind !== 'pylon' && c.kind !== 'carrier' && c.kind !== 'heart') this.hurtCraft(c, 99);
    }
    // The solids: a scrape, and pushed off; close by and not touching, a near miss (once you're past)
    const skim = GLIDER.radius + NEAR.band;
    for (const s of this.near()) {
      const p = closest(at, s);
      const dx = at.x - p.x, dy = at.y - p.y, dz = at.z - p.z;
      const r2 = dx * dx + dy * dy + dz * dz;
      if (r2 < skim * skim && !this.brushing.has(s)) this.brushing.set(s, false);
      if (r2 >= GLIDER.radius * GLIDER.radius) continue;
      this.brushing.set(s, true);
      this.hurt(GLIDER.damage.solid, p);
      this.emit({ type: 'scrape', at: p });
      this.pushOut(s);
    }
    for (const [s, touched] of this.brushing) {
      const p = closest(at, s);
      if (dist(at, p) < skim + 0.5) continue;
      this.brushing.delete(s);
      if (touched || g.crashed > 0 || this.time - this.lastNear < NEAR.gap) continue;
      this.lastNear = this.time;
      g.meter = Math.min(1, g.meter + NEAR.refill);
      if (g.meter >= GLIDER.meter.again) g.spent = false;
      this.emit({ type: 'nearMiss', at: p });
    }
    // Rings
    RINGS.forEach((r, i) => {
      if (this.rings.has(i) || g.d < r.d || g.d > r.d + 3) return;
      if (Math.hypot(g.x - r.ox, g.y - r.oy) > RING_RADIUS) return;
      this.rings.add(i);
      g.shield = Math.min(GLIDER.shield, g.shield + GLIDER.ring);
      this.emit({ type: 'ring', at: railPoint(r.d, r.ox, r.oy) });
      // Every third one hots your guns up
      if (this.gun < GUNS.top && ++this.charge >= GUNS.rings) {
        this.charge = 0;
        this.gun++;
        this.emit({ type: 'guns', gun: this.gun });
      }
    });
  }

  /** Out of a solid the shortest way, across or up (never back). */
  private pushOut(s: Solid): void {
    const g = this.glider;
    const at = this.gliderPos();
    const r = GLIDER.radius + 0.05;
    const outs = [
      { dx: s.min.x - r - at.x, dy: 0 },
      { dx: s.max.x + r - at.x, dy: 0 },
      { dx: 0, dy: s.min.y - r - at.y },
      { dx: 0, dy: s.max.y + r - at.y },
    ].filter((o) => {
      const y = g.y + o.dy, x = g.x + o.dx;
      return y >= BOX.yLo && y <= BOX.yHi && Math.abs(x) <= BOX.x;
    });
    if (!outs.length) return;
    outs.sort((a, b) => Math.abs(a.dx) + Math.abs(a.dy) - Math.abs(b.dx) - Math.abs(b.dy));
    g.x += outs[0].dx;
    g.y += outs[0].dy;
    if (outs[0].dx) g.vx = -g.vx * 0.3;
    if (outs[0].dy) g.vy = -g.vy * 0.3;
  }

  /** Solids near you. */
  private near(): Solid[] {
    const d = this.glider.d;
    return this.solids.filter((s) => -s.max.z - 2 <= d && -s.min.z + 2 >= d && !(s.ship && this.shipDown !== null));
  }

  private inSolid(p: Vec3, r: number): boolean {
    const d = -p.z;
    for (const s of this.solids) {
      if (-s.max.z - 2 > d || -s.min.z + 2 < d || (s.ship && this.shipDown !== null)) continue;
      if (p.x > s.min.x - r && p.x < s.max.x + r && p.y > s.min.y - r && p.y < s.max.y + r && p.z > s.min.z - r && p.z < s.max.z + r) return true;
    }
    return false;
  }

  private hurt(amount: number, at: Vec3): void {
    const g = this.glider;
    const am = this.ambush;
    if (g.invuln > 0 || g.crashed > 0 || this.invulnerable || (this.won && !am?.arrived)) return;
    amount = hitTakes(amount, GLIDER.shield, this.rules.taken);
    g.shield = Math.max(0, g.shield - amount);
    g.invuln = GLIDER.hurtInvuln * (am ? 0.6 : 1);
    this.emit({ type: 'hurt', amount, at: { ...at } });
    if (g.shield <= 0 && am) this.goDown();
    else if (g.shield <= 0) {
      g.crashed = 1e-6;
      this.emit({ type: 'crashed', at: this.gliderPos() });
    }
  }

  private stepBoss(dt: number): void {
    const g = this.glider;
    if (!this.boss && g.d >= BOSS_D - 200) this.boss = createSkybox(undefined, this.bout === 'ex');
    const b = this.boss;
    if (!b || b.phase === 'dead') return;
    const hurt = stepSkybox(b, {
      rand: this.rand,
      you: { d: g.d, x: g.x, y: g.y, speed: g.speed },
      shoot: (from, spread) => this.shootAt(railPoint(from.d, from.ox, from.oy), spread ?? 0),
      panel: (from) => {
        const c = this.craft('panel', 'fixed');
        [c.d, c.ox, c.oy] = [from.d - 2, from.ox, from.oy];
        const tau = (from.d - g.d) / (SKYBOX.panel.speed + g.speed);
        [c.tx, c.ty] = [(g.x - from.ox) / tau, (g.y - from.oy) / tau];
        c.pos = railPoint(c.d, c.ox, c.oy);
        this.crafts.push(c);
      },
      darts: (from) => {
        for (const side of [-1, 1]) {
          const c = this.craft('dart', 'chase');
          [c.d, c.ox, c.oy, c.tx, c.ty, c.phase, c.lead] = [from.d, from.ox + side * 8, from.oy, side * 9, 12, 1, 45];
          c.pos = railPoint(c.d, c.ox, c.oy);
          this.crafts.push(c);
        }
      },
      emit: (e) => this.onBoss(e),
    }, dt);
    if (hurt) this.hurt(hurt, this.gliderPos());
  }

  private onBoss(e: SkyboxEvent): void {
    if (e.type === 'tileBroken') this.score(2);
    if (e.type === 'sunOut') {
      this.score(5);
      this.shots = [];
    }
    if (e.type === 'skyboxDown') {
      this.score(10);
      for (const c of this.crafts) c.alive = false;
      this.shots = [];
    }
    if (e.type === 'skyboxGone') {
      this.won = true;
      if (!this.bout) this.ambush = createAmbush();
      this.emit({ type: 'won' });
    }
    this.emit(e);
  }

  /** Lines on the radio, and the legs. */
  private places(): void {
    const g = this.glider;
    while (this.cueAt < CUES.length && CUES[this.cueAt].d <= g.d) this.emit({ type: 'cue', id: CUES[this.cueAt++].id });
    const next = LEGS[this.leg + 1];
    if (next && g.d >= next.d) {
      this.leg++;
      this.hitsAtLeg = this.hits;
      this.emit({ type: 'leg', id: next.id, name: next.name });
    }
  }

  /** CULL, in the world, while he's there to be shot at (null: not here, or blinked away). */
  cullPos(): Vec3 | null {
    const am = this.ambush;
    if (!am?.arrived || am.down > 0 || am.cull.shown < 0.5) return null;
    return this.cullAt();
  }

  /** Where CULL is (or would be), shown or not. */
  cullAt(): Vec3 {
    const am = this.ambush!, g = this.glider;
    return railPoint(g.d + am.cull.lead, am.cull.ox, am.cull.oy);
  }

  /** He's gone (and he'll be back somewhere else). */
  private cullBlink(hit: boolean): void {
    const c = this.ambush!.cull;
    if (c.gone > 0) return;
    this.emit({ type: 'cullBlink', at: this.cullAt(), hit });
    c.shown = 0;
    c.gone = AMBUSH.gone;
    c.blink = AMBUSH.blink[0] + this.rand() * AMBUSH.blink[1];
    c.ox = (this.rand() * 2 - 1) * (BOX.x + 6);
    c.oy = BOX.yLo + 4 + this.rand() * (BOX.yHi - BOX.yLo);
    c.lead = AMBUSH.lead * (0.7 + this.rand() * 0.6);
  }

  /** The glider's done: down it goes. */
  private goDown(): void {
    const g = this.glider, am = this.ambush!;
    if (am.down > 0) return;
    g.shield = 0;
    g.crashed = 1e-6;
    am.down = 1e-6;
    this.bolts = [];
    this.missiles = [];
    this.fireballs = [];
    this.emit({ type: 'shotDown', at: this.gliderPos() });
  }

  /** CULL's ambush, each step: the quiet, him and his army, his viewfinder, the end. */
  private stepAmbush(dt: number): void {
    const am = this.ambush!;
    am.t += dt;
    if (am.t < AMBUSH.calm) return;
    const c = am.cull;
    if (!am.arrived) {
      am.arrived = true;
      c.shown = 1;
      this.emit({ type: 'cullArrives', at: this.cullAt() });
      // Out of nowhere, all round you
      for (let i = 0; i < AMBUSH.army; i++) this.spawnSoldier(i % 3 === 0);
    }
    const since = am.t - AMBUSH.calm;
    // His viewfinder, closing round you: nothing gets you out of it
    if (since >= AMBUSH.select.at) {
      if (am.select < 0) {
        am.select = 0;
        if (c.gone > 0 || c.shown < 1) [c.gone, c.shown] = [0, 1];
        this.emit({ type: 'cullSelect' });
      }
      am.select = Math.min(1, am.select + dt / AMBUSH.select.time);
      if (am.select >= 1) {
        this.goDown();
        return;
      }
    } else {
      // He blinks: by himself now and then, or the moment he's hit; back somewhere else
      if (c.gone > 0) {
        c.gone -= dt;
        if (c.gone <= 0) {
          c.shown = 1;
          this.emit({ type: 'cullArrives', at: this.cullAt() });
        }
      } else {
        c.blink -= dt;
        if (c.blink <= 0) this.cullBlink(false);
      }
    }
    // Drifting, ahead of you
    c.ox += Math.sin(am.t * 0.7) * 3 * dt;
    c.oy += Math.cos(am.t * 0.9) * 2 * dt;
    // Firing on you
    if (c.shown >= 1) {
      c.fireWait -= dt;
      if (c.fireWait <= 0) {
        c.fireWait = AMBUSH.fire.every * (0.8 + this.rand() * 0.4);
        const at = this.cullAt();
        const F = AMBUSH.fire;
        for (let k = 0; k < F.fan; k++) this.shootAt(at, (k - (F.fan - 1) / 2) * F.spread);
        this.emit({ type: 'cullFire', at });
      }
    }
    // His army: as many as you take down, back again
    am.spawnWait -= dt;
    const army = this.crafts.filter((k) => k.alive && k.kind !== 'panel').length;
    if (army < AMBUSH.army && am.spawnWait <= 0) {
      // (two at once when the Ultra Blast's cleared a hole in them)
      am.spawnWait = AMBUSH.refill;
      for (let k = 0; k < (AMBUSH.army - army > 4 ? 2 : 1); k++) this.spawnSoldier(this.rand() < 0.5);
    }
  }

  /** One of CULL's machines: up from behind you, or already pacing ahead, firing. */
  private spawnSoldier(behind: boolean): void {
    const g = this.glider;
    const r = this.rand();
    const kind: FlyerKind = r < 0.5 ? 'dart' : r < 0.85 ? 'kite' : 'pylon';
    const c = this.craft(kind, 'chase');
    c.tx = (this.rand() * 2 - 1) * (BOX.x + 4);
    c.ty = BOX.yLo + 2 + this.rand() * (BOX.yHi - BOX.yLo);
    c.lead = 35 + this.rand() * 70;
    if (behind) [c.d, c.ox, c.oy, c.phase] = [g.d - 25 - this.rand() * 25, c.tx * 0.5, 2, 0];
    else [c.d, c.ox, c.oy, c.phase] = [g.d + c.lead + 60, c.tx, c.ty + 10, 1];
    c.fireWait = 0.4 + this.rand() * 1.2;
    c.pos = railPoint(c.d, c.ox, c.oy);
    this.crafts.push(c);
  }

  /** The Collector's heart, while you can see it and it's beating (for its bar). */
  heartBar(): { hp: number; max: number } | null {
    const h = this.crafts.find((c) => c.alive && c.kind === 'heart');
    return h ? { hp: h.hp, max: CRAFT.heart.hp } : null;
  }

  /** The bar: SKYBOX's health, once it's fighting. */
  bossBar(): { hp: number; max: number } | null {
    const b = this.boss;
    return b && fighting(b) ? { hp: skyboxHp(b), max: skyboxMax() } : null;
  }
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const scale = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
const dist = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
function norm(a: Vec3): Vec3 {
  const l = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
}
function closest(p: Vec3, s: Solid): Vec3 {
  return { x: clamp(p.x, s.min.x, s.max.x), y: clamp(p.y, s.min.y, s.max.y), z: clamp(p.z, s.min.z, s.max.z) };
}
