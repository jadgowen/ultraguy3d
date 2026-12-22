// Enemies: hovering drones that shoot, and hoppers that chase you on foot. CULL's newer machines (from
// Mission 6 on): sentries (gun posts that fire bursts), rammers (bull bots that wind up and charge in a
// straight line, and stun themselves on walls) and seeker mines (drift at you, blow up). Pure logic.
// The stages' own machines, one kind each, are in src/game/kin.ts; they run through here.
import { type Body, type Box, type Vec3, boxesOverlap, bodyBox, moveAndCollide, normalize, rayVsBox, v3 } from './collision';
import { type KinKind, type KinState, freshKin, kinOf } from './kin';

export type EnemyKind = 'drone' | 'hopper' | 'collector' | 'sentry' | 'rammer' | 'mine' | 'warden' | 'bomber' | 'splitter' | 'burrower' | 'hollow' | 'heavy' | 'eye' | KinKind;

export interface EnemySpawn {
  kind: EnemyKind;
  /** Centre of the enemy. */
  pos: Vec3;
  /** Asleep until RAY's light catches you nearby (Mission 4's alarm). */
  alarm?: boolean;
  /** A gun post that sees this far (m), not SENTRY.range. */
  sees?: number;
  /** A wall's eye: which way it faces. */
  look?: number;
  /** A splitter's piece (what a big one breaks into). */
  small?: boolean;
  /** How many times its own size it is (SCALE's town: the size of the walker), and tougher with it. */
  size?: number;
  /** ...and tougher still: its health, this many times over. */
  tough?: number;
  /** A bomber that chases you down a grind run (CHASER): keeps up with you, and lobs bombs onto the rail ahead. */
  chase?: boolean;
}

/**
 * The heavier machines, grown (round 172): wardens and rammers are this much bigger than they were, so they read
 * as heavies next to Ultraguy. (Stages place them by their old size: createEnemy lifts them so their feet stay put.)
 */
export const GROWN = 1.3;
const GROWS = new Set<EnemyKind>(['rammer', 'warden']);
/** How big a kind is drawn (and is), against its model. */
export function sizeOf(kind: EnemyKind): number {
  return GROWS.has(kind) ? GROWN : 1;
}

/**
 * A wall machine's eye (src/game/miniboss.ts WallSpec): set in its armour; the sim opens and shuts it in turn
 * (`state`: 'aim' opening, 'sweep' open and burning its lane, else shut). Shut, hits glance off. Open, it fires at
 * you, leading you a little. It doesn't move, reel or get knocked about.
 */
export const EYE = { hp: 14, radius: 1.0, shotSpeed: 22, lead: 0.4, every: 0.75, first: 0.35, spread: 0.12 };

export const DRONE = {
  hp: 3,
  radius: 0.55,
  range: 24, // sees you this far away
  cooldown: 1.9, // seconds between shots
  firstShot: 1.5, // a beat after it spots you
  telegraph: 0.5, // the eye glows this long before it fires
  shotSpeed: 20, // quick: sidestep on the glow, not on the shot
  /** How far it leads you (0: at where you are, 1: where you'll be if you keep on as you are). */
  lead: 0.5,
  shotDamage: 3,
  bobHeight: 0.25,
  strafe: 1.2, // drifts side to side this far
};

export const HOPPER = {
  hp: 4,
  radius: 0.55,
  range: 16,
  speed: 3.2,
  hopSpeed: 7.5,
  hopEvery: [1.0, 1.8] as const,
  gravity: 25,
  contactDamage: 4,
  body: { lo: v3(-0.45, -0.5, -0.45), hi: v3(0.45, 0.45, 0.45) } as Body,
};

/** FACE's collectors (Mission 3): they swim for the shield cores, and take them if you let them. */
export const COLLECTOR = {
  hp: 3,
  radius: 0.5,
  speed: 3.4,
  /** Close enough to a core to take it. */
  reach: 0.9,
  contactDamage: 2,
  body: { lo: v3(-0.4, -0.4, -0.4), hi: v3(0.4, 0.4, 0.4) } as Body,
};

/** A gun post: doesn't move; its lens glows, then three quick shots. Tougher than a drone. */
export const SENTRY = {
  hp: 6,
  radius: 0.6,
  range: 26,
  firstShot: 1.2,
  telegraph: 0.6,
  burst: 3,
  burstGap: 0.14,
  cooldown: 2.6,
  shotSpeed: 24,
  /** Each shot of a burst leads you more: at you, half, all the way (keep running straight and the last one has you). */
  lead: [0, 0.5, 1] as const,
  shotDamage: 2,
  contactDamage: 2,
};

/**
 * A bull bot: sees you, scrapes its feet (wind-up), then charges straight where you were. Sidestep it.
 * Into a wall, it's stunned a while and takes double damage. It won't charge off a ledge.
 */
export const RAMMER = {
  hp: 6,
  radius: 0.6 * GROWN,
  range: 18,
  walk: 2.2,
  windUp: 0.75,
  charge: 15,
  chargeTime: 1.1,
  stunned: 1.6,
  rest: 0.9,
  gravity: 25,
  contactDamage: 3,
  chargeDamage: 6,
  body: { lo: v3(-0.5 * GROWN, -0.55 * GROWN, -0.5 * GROWN), hi: v3(0.5 * GROWN, 0.55 * GROWN, 0.5 * GROWN) } as Body,
};

/** A seeker mine: drifts at you; close in, it beeps (the fuse) and blows. Shoot it first: it blows there. */
export const MINE = {
  hp: 1,
  radius: 0.45,
  range: 20,
  speed: 2.6,
  /** Starts its fuse this close. */
  trigger: 2.4,
  fuse: 0.7,
  /** Hurts you within this of where it blows. */
  blast: 2.6,
  damage: 5,
  bob: 0.15,
};

/**
 * A warden: a heavy walker behind a riot shield. Hits from in front glance off; it turns slowly, so get
 * round it. Close in, it winds up and bashes forward with the shield, and is open (shield down) after.
 */
export const WARDEN = {
  hp: 8,
  radius: 0.65 * GROWN,
  range: 18,
  walk: 1.7,
  /** How fast it turns to you (radians a second): slow enough to get round. */
  turn: 1.7,
  /** The shield covers this either side of straight ahead (radians). */
  guardArc: 1.15,
  bashRange: 2.6 * GROWN,
  windUp: 0.55,
  lunge: 9,
  lungeTime: 0.28,
  /** Shield down after a bash: hit it anywhere. */
  open: 1.4,
  rest: 0.6,
  gravity: 25,
  contactDamage: 3,
  bashDamage: 6,
  body: { lo: v3(-0.5 * GROWN, -0.75 * GROWN, -0.5 * GROWN), hi: v3(0.5 * GROWN, 0.75 * GROWN, 0.5 * GROWN) } as Body,
};

/** A bomber: flies high, comes over you, its bay glows, and a bomb drops (it bursts where it lands). Keep moving. */
/**
 * A chaser (a bomber that chases you down a grind run: src/levels/nightline.ts). Wakes when you come by, then keeps
 * up with you, up over one side of you and a little ahead; now and then it lobs a bomb at where you'll be in `flight`
 * seconds if you stay on your rail, a warning ring there, and it bursts there. Hop to another rail. Each drop it
 * swaps sides. After `time` it gives up and climbs away.
 */
export const CHASER = { range: 30, height: 4.2, side: 3.2, lead: 5, follow: 4, extra: 14, first: 1.6, every: 3.4, flight: 1.05, time: 15, leave: 9 };

export const BOMBER = {
  hp: 4,
  radius: 0.7,
  range: 28,
  speed: 4.2,
  /** Won't stray further than this from where it started. */
  leash: 16,
  /** Drops when it's this close to over you. */
  over: 2.2,
  firstDrop: 1.0,
  telegraph: 0.5,
  cooldown: 2.1,
  bombGravity: 20,
  blast: 2.4,
  damage: 5,
  bob: 0.2,
  body: { lo: v3(-0.5, -0.35, -0.5), hi: v3(0.5, 0.35, 0.5) } as Body,
};

/** A splitter: a big rolling blob bot. Break it and it splits in two small fast ones. */
export const SPLITTER = {
  hp: 6,
  radius: 0.7,
  range: 16,
  speed: 2.4,
  hopSpeed: 6,
  hopEvery: [1.6, 2.4] as const,
  gravity: 25,
  contactDamage: 4,
  body: { lo: v3(-0.6, -0.6, -0.6), hi: v3(0.6, 0.6, 0.6) } as Body,
  pieces: 2,
  small: {
    hp: 2,
    radius: 0.4,
    speed: 4.6,
    hopSpeed: 7,
    hopEvery: [0.7, 1.2] as const,
    contactDamage: 2,
    body: { lo: v3(-0.35, -0.35, -0.35), hi: v3(0.35, 0.35, 0.35) } as Body,
  },
};

/**
 * A burrower: digs under the floor at you (only the dirt moving shows where), then the ground shakes and it
 * bursts up, spitting a ring of shots, and stays up a moment before it digs back down. Only hurt while it's up.
 */
export const BURROWER = {
  hp: 5,
  radius: 0.6,
  range: 18,
  dig: 5,
  /** Comes up when it's this close (sideways), or after digging this long. */
  surfaceAt: 1.1,
  digTime: 4.5,
  rise: 0.7,
  up: 2.4,
  sink: 0.45,
  rest: 1.2,
  volley: 6,
  shotSpeed: 12,
  shotDamage: 2,
  contactDamage: 3,
  /** Being right where it comes up. */
  popDamage: 6,
  pop: 0.25,
  body: { lo: v3(-0.5, -0.5, -0.5), hi: v3(0.5, 0.6, 0.5) } as Body,
};

/**
 * HOLLOW (CULL's, from half health on: src/game/cull.ts calls them up): a machine CULL deleted, back as a
 * wireframe of itself. It only moves while you aren't looking at it: in your view it stops dead, out of it it
 * floats straight at you, over the void and all (it was deleted: it doesn't need a floor). Touch hurts.
 */
export const HOLLOW = {
  hp: 2,
  radius: 0.55,
  /** How fast it comes (m/s), unseen. */
  speed: 4.4,
  /** In your view: within this of where you look (radians), and this near. */
  cone: 0.5,
  range: 40,
  contactDamage: 5,
};

/** Is a hollow at `at` in the view of an eye looking along `look`? */
export function hollowSeen(at: Vec3, eye: Vec3, look: Vec3): boolean {
  const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z, d = Math.hypot(dx, dy, dz);
  if (d > HOLLOW.range) return false;
  if (d < 0.01) return true;
  return (dx * look.x + dy * look.y + dz * look.z) / d > Math.cos(HOLLOW.cone);
}

/**
 * A HEAVY (round 171): CULL's siege machine, nearly three metres of it, that holds ground. Armoured (body hits do
 * half); its head and the core in its back take full, and a CRIT. It plods at you and, in turn:
 *  - SWEEP: its eye burns (aim), then a beam from its hip cannon sweeps across you at knee height: jump it.
 *  - SLAM, close in: up go its fists, down they come, and a shockwave ring runs out over the floor: jump it.
 *    After a slam it's OPEN a while (the core vented: every hit a CRIT).
 */
export const HEAVY = {
  hp: 24,
  radius: 1.2,
  range: 26,
  walk: 1.5,
  turn: 1.4,
  /** Body hits take this much (its head and back: all of it, and a CRIT). */
  armour: 0.5,
  beam: {
    /** Fires when you're between these (m). */
    min: 5,
    range: 24,
    /** The eye burns this long (aim), then the beam sweeps this wide (radians, right across you) in this long. */
    aim: 1.0,
    time: 1.3,
    arc: 1.7,
    /** Above its feet: knee height (jump it). */
    height: 0.6,
    damage: 6,
    cooldown: 3.4,
  },
  slam: {
    range: 5,
    lift: 0.85,
    /** The ring: how fast it runs out, how far, how high it reaches off the floor, how thick. */
    speed: 13,
    reach: 12,
    height: 0.7,
    band: 0.75,
    damage: 5,
    /** Open (vented) after it, this long. */
    open: 1.5,
  },
  rest: 1.0,
  gravity: 25,
  contactDamage: 4,
  body: { lo: v3(-0.85, -1.4, -0.85), hi: v3(0.85, 1.4, 0.85) } as Body,
};

/** A heavy's slam's shockwave: a ring over the floor at `y`, out to `r`. */
export interface Ring { x: number; y: number; z: number; r: number; hit: boolean }

export const ENEMY_SHOT = { radius: 0.18, life: 3 };

export interface Enemy {
  kind: EnemyKind;
  /** How far it sees, if it's its own (EnemySpawn.sees). */
  sees?: number;
  spawn: Vec3;
  pos: Vec3; // centre
  vel: Vec3;
  radius: number;
  hp: number;
  alive: boolean;
  /** Seconds left of the white hit flash. */
  flash: number;
  /** Facing (yaw), so meshes can turn toward the player. */
  yaw: number;
  /** Drone: counts down to the next telegraph. Hopper: counts down to the next hop. */
  timer: number;
  /** Drone: >0 while the eye glows before a shot. */
  telegraph: number;
  aware: boolean;
  grounded: boolean;
  phase: number;
  /** Came in a wave mid-fight, not placed on the map. */
  spawned?: boolean;
  /** Seconds left warping in (just spawned): it's forming, and does nothing yet. */
  warp?: number;
  /** Rammer: what it's doing. */
  /** Rammer and warden: what it's doing. Burrower: under, rising, up, sinking. */
  state?: 'idle' | 'wind' | 'charge' | 'stunned' | 'bash' | 'open' | 'under' | 'rise' | 'up' | 'sink' | 'aim' | 'sweep' | 'lift';
  /** Splitter: a piece of a broken one. */
  small?: boolean;
  /** Bigger than its kind (1: not). */
  size?: number;
  /** Burrower: under the floor (it can't be hurt, or hurt you). */
  under?: boolean;
  /** Burrower: seconds it's dug this time. */
  dug?: number;
  /** Shots fired at once (a burrower's ring): the sim takes them. */
  volley?: EnemyShot[];
  /** Sentry: shots left in this burst. */
  burst?: number;
  /** Mine: it blew up this step (the sim hurts what's near, once). */
  boom?: boolean;
  /** Asleep (not there yet) until the alarm wakes it. */
  waiting?: boolean;
  /** Seconds left dazed (just yanked in on the Ray Line): it doesn't move, fire, or hurt you. */
  dazed?: number;
  /** Hit reactions (src/game/react.ts): reeling (seconds), damage soaked toward a stagger, up in the air
   *  (seconds at most), being juggled, how hard it was knocked, spiked (coming down hard). */
  stagger?: number;
  poise?: number;
  air?: number;
  busy?: number;
  knock?: number;
  spiked?: boolean;
  /** Dropped through a viewport, and not down yet (src/game/sorter.ts TOSS). */
  tossed?: boolean;
  /** Heavy: its beam (which way it points now, which way it sweeps, how far it reaches, whether it's had you this
   *  sweep), its slams' rings, and what it did this step (for sounds). */
  beamYaw?: number;
  beamDir?: number;
  beamLen?: number;
  beamHit?: boolean;
  rings?: Ring[];
  did?: 'aim' | 'sweep' | 'lift' | 'slam';
  /** One of the stages' own (src/game/kin.ts): what it's up to; and what it did this step (for sounds and sparks). */
  k?: KinState;
  cue?: string;
  /** Drone: jinking aside (seconds left, how fast), till it may again, and that it did this step (a sound). */
  dodge?: number;
  dodgeVel?: Vec3;
  dodgeCool?: number;
  dodged?: boolean;
  /** A chaser (CHASER): which side of you it flies, how long it's left to chase, and whether it's given up. */
  chase?: { side: 1 | -1; left: number; done?: boolean };
}

export interface EnemyShot {
  pos: Vec3;
  vel: Vec3;
  life: number;
  /** How it's drawn: a drone's pink pellet (default), Volt's electric orb, Tide's bubble. */
  look?: 'pellet' | 'orb' | 'bubble' | 'shard' | 'mist' | 'arrow' | 'glitch' | 'void' | 'bomb' | 'block';
  /** Falls (a bomber's bomb). */
  gravity?: number;
  /** Bursts where it lands, hurting you within this. */
  blast?: number;
  /** Drawn (and hits) this many times the size. */
  size?: number;
  /** Damage on hit (default: a drone shot's). */
  damage?: number;
  /** CLIP's: it goes straight through walls (cover is no good against it). */
  phase?: boolean;
  /** Who fired it (a parried shot goes back at them). */
  from?: Enemy;
  /** A chaser's bomb: it bursts where it's aimed when its time's up (over nothing, on a rail), wherever it is. */
  fuse?: boolean;
  /** ...and where that is (a warning ring's drawn there while it falls). */
  mark?: Vec3;
}

/** What an enemy needs to know about the world each step. */
export interface EnemyContext {
  /** Point enemies aim at and look for: the player's chest. */
  target: Vec3;
  /** How the player's moving (what a gun leads). */
  targetVel?: Vec3;
  /** The player's firing, and the line their shots go along (a drone on it dodges). */
  firing?: { from: Vec3; dir: Vec3 } | null;
  /** May it start an attack now? (Only so many wind up at once: src/game/sim.ts hands out the turns.) */
  mayAttack?: () => boolean;
  solids: readonly Box[];
  time: number;
  killY: number;
  rng: () => number;
  /** Where you're looking from, and which way (a unit vector): what a hollow watches for. */
  eye?: Vec3;
  look?: Vec3;
}

const STATS: Record<Exclude<EnemyKind, KinKind>, { hp: number; radius: number }> = {
  drone: DRONE, hopper: HOPPER, collector: COLLECTOR, sentry: SENTRY, rammer: RAMMER, mine: MINE,
  warden: WARDEN, bomber: BOMBER, splitter: SPLITTER, burrower: BURROWER, hollow: HOLLOW, heavy: HEAVY, eye: EYE,
};

/** Damage from touching it. */
export function contactDamage(e: Enemy): number {
  const kin = kinOf(e.kind);
  if (kin) return kin.contact(e, e.k!);
  if (e.kind === 'rammer') return e.state === 'charge' ? RAMMER.chargeDamage : RAMMER.contactDamage;
  if (e.kind === 'hopper') return HOPPER.contactDamage;
  if (e.kind === 'collector') return COLLECTOR.contactDamage;
  if (e.kind === 'sentry') return SENTRY.contactDamage;
  if (e.kind === 'warden') return e.state === 'bash' ? WARDEN.bashDamage : WARDEN.contactDamage;
  if (e.kind === 'splitter') return e.small ? SPLITTER.small.contactDamage : SPLITTER.contactDamage;
  if (e.kind === 'hollow') return HOLLOW.contactDamage;
  if (e.kind === 'heavy') return HEAVY.contactDamage;
  if (e.kind === 'eye') return 0;
  if (e.kind === 'burrower') return e.state === 'up' && e.timer > BURROWER.up - BURROWER.pop ? BURROWER.popDamage : BURROWER.contactDamage;
  return DRONE.shotDamage;
}

/** How long a spawned enemy takes to warp in (src/render/effects.ts draws it). */
export const WARP_IN = 0.9;

/** How far under its middle its feet are (what flies has none to put down). */
const FOOT: Partial<Record<EnemyKind, number>> = { rammer: 0.55 * GROWN, warden: 0.75 * GROWN, splitter: 0.6, sentry: 0.6, strider: 1.95 };
const FLIERS = new Set<EnemyKind>(['drone', 'bomber', 'collector', 'mine', 'wisp', 'moth', 'crane', 'needle', 'moon', 'puffer', 'thumper', 'hatch']);

export function createEnemy(spawn: EnemySpawn, phase = 0): Enemy {
  const kind = spawn.kind, stats = kinOf(kind) ?? STATS[kind as Exclude<EnemyKind, KinKind>];
  const e: Enemy = {
    kind,
    sees: spawn.sees,
    spawn: { ...spawn.pos },
    pos: { ...spawn.pos },
    vel: v3(),
    radius: spawn.small ? SPLITTER.small.radius : stats.radius,
    hp: spawn.small ? SPLITTER.small.hp : stats.hp,
    alive: true,
    flash: 0,
    yaw: 0,
    timer:
      kind === 'drone' ? DRONE.firstShot
      : kind === 'sentry' ? SENTRY.firstShot
      : kind === 'rammer' ? RAMMER.rest
      : kind === 'warden' ? WARDEN.rest
      : kind === 'bomber' ? BOMBER.firstDrop
      : kind === 'burrower' ? BURROWER.rest
      : kind === 'heavy' ? HEAVY.rest
      : HOPPER.hopEvery[0],
    telegraph: 0,
    aware: false,
    grounded: false,
    phase,
  };
  if (kinOf(kind)) e.k = freshKin(kind as KinKind, phase);
  if (spawn.small) e.small = true;
  if (spawn.chase) e.chase = { side: spawn.pos.x >= 0 ? 1 : -1, left: CHASER.time };
  // Placed by its old size: lifted so its feet are where they were
  if (GROWS.has(kind)) {
    const half = kind === 'rammer' ? 0.55 : 0.75;
    e.pos.y += half * (GROWN - 1);
    e.spawn.y = e.pos.y;
  }
  if (spawn.tough) e.hp *= spawn.tough;
  if (spawn.size && spawn.size !== 1) {
    // Bigger: its feet still where they were, and it takes more
    const z = (e.size = spawn.size);
    e.radius *= z;
    e.hp = Math.round(e.hp * z * 1.15);
    if (!FLIERS.has(kind)) {
      e.pos.y += (FOOT[kind] ?? 0.5) * (z - 1);
      e.spawn.y = e.pos.y;
    }
  }
  if (kind === 'burrower') {
    e.state = 'under';
    e.under = true;
    e.dug = 0;
  }
  if (kind === 'heavy') e.rings = [];
  if (kind === 'eye') {
    e.yaw = spawn.look ?? 0;
    e.state = 'idle';
  }
  if (spawn.alarm) {
    e.alive = false;
    e.waiting = true;
  }
  return e;
}

/**
 * Does a warden's shield take a hit travelling this way (`dir`: from whoever hit it, toward it)?
 * Only from in front, and not while the shield's down after a bash.
 */
export function guards(e: Enemy, dir: Vec3): boolean {
  const kin = kinOf(e.kind);
  if (kin) return !!kin.guard?.(e, e.k!, dir);
  if (e.kind !== 'warden' || !e.alive || e.state === 'open') return false;
  const l = Math.hypot(dir.x, dir.z);
  if (l < 1e-6) return false;
  const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
  return -(dir.x * fx + dir.z * fz) / l > Math.cos(WARDEN.guardArc);
}

/** `dir`: which way the hit travelled (a warden's shield takes it from in front). */
export function damageEnemy(e: Enemy, amount: number, dir?: Vec3): 'hit' | 'killed' | 'ignored' | 'guarded' {
  if (!e.alive || e.under) return 'ignored';
  if (dir && guards(e, dir)) {
    e.aware = true;
    return 'guarded';
  }
  amount *= kinOf(e.kind)?.soft?.(e, e.k!) ?? 1;
  // A stunned rammer's open: double
  e.hp -= e.kind === 'rammer' && e.state === 'stunned' ? amount * 2 : amount;
  e.flash = 0.12;
  e.aware = true; // shooting something wakes it up
  if (e.hp > 0) return 'hit';
  e.alive = false;
  if (e.kind === 'mine') e.boom = true; // shot, it blows where it is
  return 'killed';
}

/** Clear line between two points, ignoring everything but walls. */
export function lineOfSight(from: Vec3, to: Vec3, solids: readonly Box[]): boolean {
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  for (const s of solids) {
    const t = rayVsBox(from, d, s, 1);
    if (t !== null && t < 1) return false;
  }
  return true;
}

/** Is there something to stand on just under this point? */
export function groundAt(x: number, y: number, z: number, solids: readonly Box[]): boolean {
  return solids.some((s) => x > s.min.x && x < s.max.x && z > s.min.z && z < s.max.z && y > s.min.y - 0.05 && y < s.max.y + 0.6);
}

export function senses(e: Enemy, ctx: EnemyContext, range: number): boolean {
  const dist = Math.hypot(ctx.target.x - e.pos.x, ctx.target.y - e.pos.y, ctx.target.z - e.pos.z);
  return dist < range && lineOfSight(e.pos, ctx.target, ctx.solids);
}


/**
 * Round 172: smarter machines.
 *  - A drone in your sights while you fire jinks aside (a burst of its thrusters), now and then.
 *  - Hoppers and splitters don't all come straight at you: each picks a side and swings round it (they surround
 *    you), straightening up for the last few metres.
 *  - Only so many shooters wind up at once (`TURNS`): a crowd takes turns, so more of them isn't a wall of fire.
 */
export const DODGE = { cone: 0.14, speed: 10, time: 0.3, every: 2.4, chance: 0.6 };
export const FLANK = { offset: 4.5, near: 4, far: 10 };
export const TURNS = 3;

/** Where a chaser heads for: off to its side of you, swinging in as it closes. */
export function flankPoint(e: Enemy, target: Vec3): Vec3 {
  const dx = target.x - e.pos.x, dz = target.z - e.pos.z, d = Math.hypot(dx, dz) || 1;
  const k = Math.max(0, Math.min(1, (d - FLANK.near) / (FLANK.far - FLANK.near)));
  const side = Math.floor(e.phase / 1.7) % 2 === 0 ? 1 : -1; // (placed ones alternate; a wave's spread)
  return { x: target.x + (-dz / d) * side * FLANK.offset * k, y: target.y, z: target.z + (dx / d) * side * FLANK.offset * k };
}

/** Is it in the sights of someone looking from `eye` along `look`? */
export function inSights(at: Vec3, eye: Vec3, look: Vec3, cone: number): boolean {
  const dx = at.x - eye.x, dy = at.y - eye.y, dz = at.z - eye.z, d = Math.hypot(dx, dy, dz) || 1;
  return (dx * look.x + dy * look.y + dz * look.z) / d > Math.cos(cone);
}

/** Leading: running faster than this, it's taken as this (a dash isn't followed). */
const LEAD_MAX = 9;

/**
 * Which way to fire a shot of `speed` from `from` to meet a target at `target` moving at `vel`: `k` of the way
 * from straight at it (0) to where it'll be by then if it keeps going (1). (Ground speed only: a jump isn't led.)
 */
export function leadAim(from: Vec3, target: Vec3, vel: Vec3 | undefined, speed: number, k: number): Vec3 {
  let vx = vel?.x ?? 0, vz = vel?.z ?? 0;
  const v = Math.hypot(vx, vz);
  if (v > LEAD_MAX) {
    vx *= LEAD_MAX / v;
    vz *= LEAD_MAX / v;
  }
  let aim = target;
  for (let i = 0; i < 3 && k > 0; i++) {
    const t = Math.hypot(aim.x - from.x, aim.y - from.y, aim.z - from.z) / speed;
    aim = { x: target.x + vx * t * k, y: target.y, z: target.z + vz * t * k };
  }
  return normalize({ x: aim.x - from.x, y: aim.y - from.y, z: aim.z - from.z });
}

export function face(e: Enemy, target: Vec3): void {
  // yaw 0 faces -Z, as for the player
  e.yaw = Math.atan2(-(target.x - e.pos.x), -(target.z - e.pos.z));
}

/** Is a wall's eye open (shootable)? */
export function eyeOpen(e: Enemy): boolean {
  return e.state === 'aim' || e.state === 'sweep';
}

/** A wall's eye: open, it fires at you every so often (the sim opens and shuts it). */
function stepEye(e: Enemy, dt: number, ctx: EnemyContext): EnemyShot | null {
  if (e.state !== 'sweep') {
    e.timer = EYE.first;
    return null;
  }
  e.timer -= dt;
  if (e.timer > 0) return null;
  e.timer = EYE.every;
  const dir = leadAim(e.pos, ctx.target, ctx.targetVel, EYE.shotSpeed, EYE.lead);
  // (a little off, either way: a stream you sidestep, not a laser)
  const a = (ctx.rng() - 0.5) * EYE.spread * 2, c = Math.cos(a), s = Math.sin(a);
  const d = { x: dir.x * c - dir.z * s, y: dir.y, z: dir.x * s + dir.z * c };
  const from = { x: e.pos.x + d.x * (EYE.radius + 0.3), y: e.pos.y + d.y * (EYE.radius + 0.3), z: e.pos.z + d.z * (EYE.radius + 0.3) };
  return { pos: from, vel: { x: d.x * EYE.shotSpeed, y: d.y * EYE.shotSpeed, z: d.z * EYE.shotSpeed }, life: ENEMY_SHOT.life };
}

/** Drone step. Returns a shot when it fires. */
function stepDrone(e: Enemy, dt: number, ctx: EnemyContext): EnemyShot | null {
  const t = ctx.time;
  // In your sights while you fire: now and then it jinks aside (its post goes with it)
  e.dodgeCool = Math.max(0, (e.dodgeCool ?? 0) - dt);
  if ((e.dodge ?? 0) <= 0 && e.dodgeCool <= 0 && e.aware && ctx.firing && inSights(e.pos, ctx.firing.from, ctx.firing.dir, DODGE.cone)) {
    e.dodgeCool = DODGE.every;
    if (ctx.rng() < DODGE.chance) {
      const side = ctx.rng() < 0.5 ? -1 : 1;
      const f = ctx.firing.dir, l = Math.hypot(f.x, f.z) || 1;
      e.dodge = DODGE.time;
      e.dodgeVel = { x: (-f.z / l) * side * DODGE.speed, y: 0, z: (f.x / l) * side * DODGE.speed };
      e.dodged = true;
    }
  }
  if ((e.dodge ?? 0) > 0 && e.dodgeVel) {
    e.dodge = Math.max(0, e.dodge! - dt);
    const from = { ...e.pos };
    const r = DRONE.radius * 0.8;
    moveAndCollide(e.pos, { lo: v3(-r, -r, -r), hi: v3(r, r, r) }, { x: e.dodgeVel.x * dt, y: 0, z: e.dodgeVel.z * dt }, ctx.solids);
    e.spawn.x += e.pos.x - from.x;
    e.spawn.z += e.pos.z - from.z;
  }
  e.pos.x = e.spawn.x + Math.sin(t * 0.7 + e.phase) * DRONE.strafe;
  e.pos.y = e.spawn.y + Math.sin(t * 1.8 + e.phase) * DRONE.bobHeight;
  e.pos.z = e.spawn.z;

  const sees = senses(e, ctx, DRONE.range);
  if (sees) e.aware = true;
  face(e, ctx.target);

  if (!sees) {
    // Lost sight: drop the wind-up and wait a moment once you're back in view.
    e.telegraph = 0;
    e.timer = Math.max(e.timer, 0.6);
    return null;
  }
  if (e.telegraph > 0) {
    e.telegraph -= dt;
    if (e.telegraph > 0) return null;
    e.telegraph = 0;
    e.timer = DRONE.cooldown;
    const dir = leadAim(e.pos, ctx.target, ctx.targetVel, DRONE.shotSpeed, DRONE.lead);
    const s = DRONE.shotSpeed;
    const from = { x: e.pos.x + dir.x * 0.6, y: e.pos.y + dir.y * 0.6, z: e.pos.z + dir.z * 0.6 };
    return { pos: from, vel: { x: dir.x * s, y: dir.y * s, z: dir.z * s }, life: ENEMY_SHOT.life };
  }
  e.timer -= dt;
  if (e.timer <= 0) {
    // Its turn? (Else a beat more)
    if (ctx.mayAttack && !ctx.mayAttack()) e.timer = 0.3 + ctx.rng() * 0.4;
    else e.telegraph = DRONE.telegraph;
  }
  return null;
}

/** Hopper step: chase on foot, hop now and then, never walk off a ledge on purpose. */
function stepHopper(e: Enemy, dt: number, ctx: EnemyContext): void {
  if (senses(e, ctx, HOPPER.range)) e.aware = true;
  else if (Math.hypot(ctx.target.x - e.pos.x, ctx.target.z - e.pos.z) > HOPPER.range * 1.5) e.aware = false;

  if (e.grounded) {
    let vx = 0, vz = 0;
    if (e.aware) {
      face(e, ctx.target);
      const go = flankPoint(e, ctx.target);
      const dx = go.x - e.pos.x, dz = go.z - e.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.8) {
        vx = (dx / d) * HOPPER.speed;
        vz = (dz / d) * HOPPER.speed;
        const feet = e.pos.y + HOPPER.body.lo.y;
        if (!groundAt(e.pos.x + (dx / d) * 0.8, feet - 0.3, e.pos.z + (dz / d) * 0.8, ctx.solids)) vx = vz = 0;
      }
      e.timer -= dt;
      if (e.timer <= 0) {
        e.vel.y = HOPPER.hopSpeed;
        const [a, b] = HOPPER.hopEvery;
        e.timer = a + (b - a) * ctx.rng();
      }
    }
    e.vel.x = vx;
    e.vel.z = vz;
  }

  e.vel.y -= HOPPER.gravity * dt;
  const hit = moveAndCollide(e.pos, HOPPER.body, { x: e.vel.x * dt, y: e.vel.y * dt, z: e.vel.z * dt }, ctx.solids);
  if (hit.hitX) e.vel.x = 0;
  if (hit.hitZ) e.vel.z = 0;
  e.grounded = hit.hitY && e.vel.y < 0;
  if (hit.hitY) e.vel.y = 0;
  if (e.pos.y < ctx.killY) e.alive = false;
}

/**
 * One that's bigger than its kind (`size`): it does just what the rest do, in a world that many times smaller. So its
 * hops, its reach, its charge and the range of its eye all grow with it. What's round it (`near` metres) is looked up
 * again every so often. It walks over what's lower than its knees in SCALE's town.
 */
const BIG = { near: 46, every: 0.3, shot: 1.25, knee: 0.7 };
const around = new WeakMap<Enemy, { of: readonly Box[]; n: number; t: number; solids: Box[] }>();
const over = (v: Vec3, k: number): Vec3 => ({ x: v.x * k, y: v.y * k, z: v.z * k });
function stepBig(e: Enemy, z: number, dt: number, ctx: EnemyContext): EnemyShot | null {
  const k = 1 / z, p = e.pos, feet = p.y - (FOOT[e.kind] ?? 0.5) * z;
  let a = around.get(e);
  if (!a || a.of !== ctx.solids || a.n !== ctx.solids.length || ctx.time - a.t > BIG.every) {
    const solids: Box[] = [];
    for (const s of ctx.solids) {
      if (s.max.x < p.x - BIG.near || s.min.x > p.x + BIG.near || s.max.z < p.z - BIG.near || s.min.z > p.z + BIG.near) continue;
      if (s.max.y < feet + BIG.knee * z && (s as { group?: string }).group?.startsWith('mini')) continue;
      solids.push({ min: over(s.min, k), max: over(s.max, k) });
    }
    a = { of: ctx.solids, n: ctx.solids.length, t: ctx.time, solids };
    around.set(e, a);
  }
  const scale = (by: number) => { for (const v of [e.pos, e.spawn, e.vel]) { v.x *= by; v.y *= by; v.z *= by; } e.radius *= by; };
  scale(k);
  const shot = stepAny(e, dt, {
    ...ctx, target: over(ctx.target, k), targetVel: ctx.targetVel && over(ctx.targetVel, k), solids: a.solids, killY: ctx.killY * k,
    firing: ctx.firing && { from: over(ctx.firing.from, k), dir: ctx.firing.dir }, eye: ctx.eye && over(ctx.eye, k),
  });
  scale(z);
  for (const s of shot ? [shot, ...(e.volley ?? [])] : e.volley ?? []) {
    // (what's lobbed goes where it was lobbed; what's fired straight isn't that much quicker)
    s.pos = over(s.pos, z);
    s.vel = over(s.vel, s.gravity ? z : BIG.shot);
    if (s.gravity) s.gravity *= z;
    if (s.mark) s.mark = over(s.mark, z);
    if (s.blast) s.blast *= 1 + (z - 1) * 0.6;
    s.size = z * 0.8;
    s.damage = (s.damage ?? DRONE.shotDamage) * 2.2;
  }
  return shot;
}

export function stepEnemy(e: Enemy, dt: number, ctx: EnemyContext): EnemyShot | null {
  return e.size && e.size !== 1 && e.alive ? stepBig(e, e.size, dt, ctx) : stepAny(e, dt, ctx);
}

function stepAny(e: Enemy, dt: number, ctx: EnemyContext): EnemyShot | null {
  if (!e.alive) return null;
  e.flash = Math.max(0, e.flash - dt);
  const kin = kinOf(e.kind);
  if (kin) {
    e.k!.t += dt;
    e.k!.cool = Math.max(0, e.k!.cool - dt);
    return kin.step(e, e.k!, dt, ctx);
  }
  if (e.kind === 'drone') return stepDrone(e, dt, ctx);
  if (e.kind === 'collector') {
    stepCollector(e, dt, ctx);
    return null;
  }
  if (e.kind === 'sentry') return stepSentry(e, dt, ctx);
  if (e.kind === 'rammer') {
    stepRammer(e, dt, ctx);
    return null;
  }
  if (e.kind === 'mine') {
    stepMine(e, dt, ctx);
    return null;
  }
  if (e.kind === 'warden') {
    stepWarden(e, dt, ctx);
    return null;
  }
  if (e.kind === 'bomber') return stepBomber(e, dt, ctx);
  if (e.kind === 'splitter') {
    stepSplitter(e, dt, ctx);
    return null;
  }
  if (e.kind === 'burrower') {
    stepBurrower(e, dt, ctx);
    return null;
  }
  if (e.kind === 'hollow') {
    stepHollow(e, dt, ctx);
    return null;
  }
  if (e.kind === 'heavy') {
    stepHeavy(e, dt, ctx);
    return null;
  }
  if (e.kind === 'eye') return stepEye(e, dt, ctx);
  stepHopper(e, dt, ctx);
  return null;
}

/** Hollow step: still while you look at it; the moment you don't, straight at you. */
function stepHollow(e: Enemy, dt: number, ctx: EnemyContext): void {
  const seen = !!ctx.eye && !!ctx.look && hollowSeen(e.pos, ctx.eye, ctx.look);
  e.state = seen ? 'stunned' : 'charge';
  e.aware = true;
  if (seen) {
    e.vel = v3();
    return;
  }
  face(e, ctx.target);
  const dx = ctx.target.x - e.pos.x, dy = ctx.target.y - e.pos.y, dz = ctx.target.z - e.pos.z, d = Math.hypot(dx, dy, dz) || 1;
  const s = HOLLOW.speed;
  e.vel = { x: (dx / d) * s, y: (dy / d) * s, z: (dz / d) * s };
  e.pos.x += e.vel.x * dt;
  e.pos.y += e.vel.y * dt;
  e.pos.z += e.vel.z * dt;
}

/** Sentry step: turns to you; when it can see you, the lens glows, then a burst of three. */
function stepSentry(e: Enemy, dt: number, ctx: EnemyContext): EnemyShot | null {
  const sees = senses(e, ctx, e.sees ?? SENTRY.range);
  if (sees) {
    e.aware = true;
    face(e, ctx.target);
  }
  if ((e.burst ?? 0) > 0) {
    // Mid-burst: keeps firing even if you duck (at where you were)
    e.timer -= dt;
    if (e.timer > 0) return null;
    const nth = SENTRY.burst - (e.burst ?? 1); // (0: the burst's first)
    e.burst = (e.burst ?? 1) - 1;
    e.timer = e.burst > 0 ? SENTRY.burstGap : SENTRY.cooldown;
    const dir = leadAim(e.pos, ctx.target, ctx.targetVel, SENTRY.shotSpeed, SENTRY.lead[Math.min(nth, SENTRY.lead.length - 1)] ?? 0);
    const s = SENTRY.shotSpeed;
    const from = { x: e.pos.x + dir.x * 0.7, y: e.pos.y + 0.2 + dir.y * 0.7, z: e.pos.z + dir.z * 0.7 };
    return { pos: from, vel: { x: dir.x * s, y: dir.y * s, z: dir.z * s }, life: ENEMY_SHOT.life, look: 'shard', damage: SENTRY.shotDamage };
  }
  if (!sees) {
    e.telegraph = 0;
    e.timer = Math.max(e.timer, 0.6);
    return null;
  }
  if (e.telegraph > 0) {
    e.telegraph -= dt;
    if (e.telegraph <= 0) {
      e.telegraph = 0;
      e.burst = SENTRY.burst;
      e.timer = 0;
    }
    return null;
  }
  e.timer -= dt;
  if (e.timer <= 0) {
    if (ctx.mayAttack && !ctx.mayAttack()) e.timer = 0.3 + ctx.rng() * 0.4;
    else e.telegraph = SENTRY.telegraph;
  }
  return null;
}

/** Rammer step: walk at you, wind up, charge in a straight line; a wall stuns it. */
function stepRammer(e: Enemy, dt: number, ctx: EnemyContext): void {
  const st = e.state ?? 'idle';
  const sees = senses(e, ctx, RAMMER.range);
  if (sees) e.aware = true;
  const dx = ctx.target.x - e.pos.x, dz = ctx.target.z - e.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  const feet = e.pos.y + RAMMER.body.lo.y;
  const ledge = (ux: number, uz: number) => !groundAt(e.pos.x + ux * 0.9, feet - 0.3, e.pos.z + uz * 0.9, ctx.solids);
  let vx = 0, vz = 0;
  e.timer -= dt;
  if (st === 'idle') {
    if (e.aware) {
      face(e, ctx.target);
      if (d > 1 && !ledge(dx / d, dz / d)) {
        vx = (dx / d) * RAMMER.walk;
        vz = (dz / d) * RAMMER.walk;
      }
      if (sees && e.timer <= 0 && e.grounded) {
        e.state = 'wind';
        e.timer = RAMMER.windUp;
      }
    }
  } else if (st === 'wind') {
    face(e, ctx.target); // locks on as the wind-up ends
    if (e.timer <= 0) {
      e.state = 'charge';
      e.timer = RAMMER.chargeTime;
      vx = -Math.sin(e.yaw) * RAMMER.charge;
      vz = -Math.cos(e.yaw) * RAMMER.charge;
    }
  } else if (st === 'charge') {
    const s = Math.hypot(e.vel.x, e.vel.z) || 1;
    if (ledge(e.vel.x / s, e.vel.z / s) || e.timer <= 0) {
      e.state = 'idle';
      e.timer = RAMMER.rest;
    } else {
      vx = e.vel.x;
      vz = e.vel.z;
    }
  } else if (st === 'stunned' && e.timer <= 0) {
    e.state = 'idle';
    e.timer = RAMMER.rest;
  }
  e.vel.x = vx;
  e.vel.z = vz;
  e.vel.y -= RAMMER.gravity * dt;
  const hit = moveAndCollide(e.pos, RAMMER.body, { x: e.vel.x * dt, y: e.vel.y * dt, z: e.vel.z * dt }, ctx.solids);
  if ((hit.hitX || hit.hitZ) && e.state === 'charge') {
    // Into a wall: dazed
    e.state = 'stunned';
    e.timer = RAMMER.stunned;
  }
  if (hit.hitX) e.vel.x = 0;
  if (hit.hitZ) e.vel.z = 0;
  e.grounded = hit.hitY && e.vel.y < 0;
  if (hit.hitY) e.vel.y = 0;
  if (e.pos.y < ctx.killY) e.alive = false;
}

/** Mine step: drifts at you once it's seen you; close in, the fuse; then it blows. */
function stepMine(e: Enemy, dt: number, ctx: EnemyContext): void {
  if (senses(e, ctx, MINE.range)) e.aware = true;
  const dx = ctx.target.x - e.pos.x, dy = ctx.target.y - e.pos.y, dz = ctx.target.z - e.pos.z;
  const d = Math.hypot(dx, dy, dz) || 1;
  if (e.telegraph > 0) {
    e.telegraph -= dt;
    if (e.telegraph <= 0) {
      e.alive = false;
      e.boom = true;
    }
    return;
  }
  if (!e.aware) {
    e.pos.y = e.spawn.y + Math.sin(ctx.time * 2 + e.phase) * MINE.bob;
    return;
  }
  face(e, ctx.target);
  if (d < MINE.trigger) {
    e.telegraph = MINE.fuse;
    return;
  }
  const step = MINE.speed * dt;
  moveAndCollide(e.pos, { lo: v3(-0.35, -0.35, -0.35), hi: v3(0.35, 0.35, 0.35) }, { x: (dx / d) * step, y: (dy / d) * step, z: (dz / d) * step }, ctx.solids);
}

/** A rammer that hits you mid-charge stops there (it doesn't plough on through you). */
export function rammed(e: Enemy): void {
  if (e.kind !== 'rammer' || e.state !== 'charge') return;
  e.state = 'idle';
  e.timer = RAMMER.rest * 1.5;
}

/** Collector step: swims straight for its target (a core: ctx.target), up and over anything in the way. */
function stepCollector(e: Enemy, dt: number, ctx: EnemyContext): void {
  e.aware = true;
  face(e, ctx.target);
  const dx = ctx.target.x - e.pos.x, dy = ctx.target.y - e.pos.y, dz = ctx.target.z - e.pos.z;
  const d = Math.hypot(dx, dy, dz) || 1;
  const s = COLLECTOR.speed;
  e.vel = { x: (dx / d) * s, y: (dy / d) * s, z: (dz / d) * s };
  // Blocked last step: rise over it
  if (e.grounded) e.vel.y = s;
  const hit = moveAndCollide(e.pos, COLLECTOR.body, { x: e.vel.x * dt, y: e.vel.y * dt, z: e.vel.z * dt }, ctx.solids);
  e.grounded = hit.hitX || hit.hitZ; // (used as "blocked" here)
}

/** A hopper (or splitter) that just hit you bounces back off, so it can't pin you against a wall. */
export function recoil(e: Enemy, from: Vec3): void {
  kinOf(e.kind)?.got?.(e, e.k!);
  if (e.kind === 'warden' && e.state === 'bash') {
    // The bash lands: it stops there, shield down
    e.state = 'open';
    e.timer = WARDEN.open;
    return;
  }
  if (e.kind !== 'hopper' && e.kind !== 'splitter') return;
  const dx = e.pos.x - from.x, dz = e.pos.z - from.z;
  const d = Math.hypot(dx, dz) || 1;
  e.vel.x = (dx / d) * 4;
  e.vel.z = (dz / d) * 4;
  e.vel.y = 5;
  e.grounded = false;
  e.timer = Math.max(e.timer, 0.8);
}

/** Does this enemy's body touch the player's box? */
export function touches(e: Enemy, playerBox: Box): boolean {
  if (!e.alive || e.under) return false;
  if (e.size && e.size !== 1) {
    const k = 1 / e.size;
    return touches({ ...e, size: 1, pos: over(e.pos, k), radius: e.radius * k }, { min: over(playerBox.min, k), max: over(playerBox.max, k) });
  }
  const kin = kinOf(e.kind);
  if (kin && (kin.contact(e, e.k!) <= 0 || kin.also?.(e, e.k!, playerBox))) return kin.contact(e, e.k!) > 0;
  if (e.kind === 'hopper') return boxesOverlap(bodyBox(e.pos, HOPPER.body), playerBox);
  if (e.kind === 'rammer') return boxesOverlap(bodyBox(e.pos, RAMMER.body), playerBox);
  if (e.kind === 'warden') return boxesOverlap(bodyBox(e.pos, WARDEN.body), playerBox);
  if (e.kind === 'splitter') return boxesOverlap(bodyBox(e.pos, e.small ? SPLITTER.small.body : SPLITTER.body), playerBox);
  if (e.kind === 'burrower') return !e.under && boxesOverlap(bodyBox(e.pos, BURROWER.body), playerBox);
  if (e.kind === 'heavy') return boxesOverlap(bodyBox(e.pos, HEAVY.body), playerBox);
  const cx = Math.max(playerBox.min.x, Math.min(e.pos.x, playerBox.max.x));
  const cy = Math.max(playerBox.min.y, Math.min(e.pos.y, playerBox.max.y));
  const cz = Math.max(playerBox.min.z, Math.min(e.pos.z, playerBox.max.z));
  return Math.hypot(cx - e.pos.x, cy - e.pos.y, cz - e.pos.z) < e.radius;
}

/** Moves an enemy shot. Returns what stopped it, or null while it flies. */
export function stepEnemyShot(s: EnemyShot, dt: number, solids: readonly Box[], playerBox: Box): 'wall' | 'player' | 'expired' | null {
  if (s.gravity) s.vel.y -= s.gravity * dt;
  const d = { x: s.vel.x * dt, y: s.vel.y * dt, z: s.vel.z * dt };
  const r = ENEMY_SHOT.radius * (s.size ?? 1);
  const padded: Box = {
    min: { x: playerBox.min.x - r, y: playerBox.min.y - r, z: playerBox.min.z - r },
    max: { x: playerBox.max.x + r, y: playerBox.max.y + r, z: playerBox.max.z + r },
  };
  const tp = rayVsBox(s.pos, d, padded, 1);
  let tw: number | null = null;
  for (const b of solids) {
    const t = rayVsBox(s.pos, d, b, 1);
    if (t !== null && (tw === null || t < tw)) tw = t;
  }
  const t = tp !== null && (tw === null || tp <= tw) ? tp : tw;
  if (t !== null) {
    s.pos = { x: s.pos.x + d.x * t, y: s.pos.y + d.y * t, z: s.pos.z + d.z * t };
    return t === tp ? 'player' : 'wall';
  }
  s.pos.x += d.x;
  s.pos.y += d.y;
  s.pos.z += d.z;
  s.life -= dt;
  return s.life <= 0 ? 'expired' : null;
}

/** Turns a yaw toward another by at most `step` (the short way round). */
export function turnToward(from: number, to: number, step: number): number {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return from + Math.max(-step, Math.min(step, d));
}

/** Moves a walker under gravity; returns what it hit. */
export function walk(e: Enemy, dt: number, ctx: EnemyContext, body: Body, gravity: number) {
  e.vel.y -= gravity * dt;
  const hit = moveAndCollide(e.pos, body, { x: e.vel.x * dt, y: e.vel.y * dt, z: e.vel.z * dt }, ctx.solids);
  if (hit.hitX) e.vel.x = 0;
  if (hit.hitZ) e.vel.z = 0;
  e.grounded = hit.hitY && e.vel.y < 0;
  if (hit.hitY) e.vel.y = 0;
  if (e.pos.y < ctx.killY) e.alive = false;
  return hit;
}

/** Warden step: plods at you turning slowly, shield first; close in, a bash; then it's open a while. */
function stepWarden(e: Enemy, dt: number, ctx: EnemyContext): void {
  const st = e.state ?? 'idle';
  const sees = senses(e, ctx, WARDEN.range);
  if (sees) e.aware = true;
  const dx = ctx.target.x - e.pos.x, dz = ctx.target.z - e.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  const want = Math.atan2(-dx, -dz);
  const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
  const feet = e.pos.y + WARDEN.body.lo.y;
  const ledge = (ux: number, uz: number) => !groundAt(e.pos.x + ux * 0.9, feet - 0.3, e.pos.z + uz * 0.9, ctx.solids);
  let vx = 0, vz = 0;
  e.timer -= dt;
  if (st === 'idle') {
    if (e.aware) {
      e.yaw = turnToward(e.yaw, want, WARDEN.turn * dt);
      // Walks the way it faces (so it comes at you shield first)
      if (d > 1.2 && !ledge(fx, fz)) {
        vx = fx * WARDEN.walk;
        vz = fz * WARDEN.walk;
      }
      const ahead = (dx * fx + dz * fz) / d;
      if (d < WARDEN.bashRange && ahead > 0.8 && e.timer <= 0 && e.grounded) {
        e.state = 'wind';
        e.timer = WARDEN.windUp;
      }
    }
  } else if (st === 'wind') {
    e.yaw = turnToward(e.yaw, want, WARDEN.turn * 0.5 * dt);
    if (e.timer <= 0) {
      e.state = 'bash';
      e.timer = WARDEN.lungeTime;
    }
  } else if (st === 'bash') {
    if (e.timer <= 0 || ledge(fx, fz)) {
      e.state = 'open';
      e.timer = WARDEN.open;
    } else {
      vx = fx * WARDEN.lunge;
      vz = fz * WARDEN.lunge;
    }
  } else if (st === 'open' && e.timer <= 0) {
    e.state = 'idle';
    e.timer = WARDEN.rest;
  }
  e.vel.x = vx;
  e.vel.z = vz;
  const hit = walk(e, dt, ctx, WARDEN.body, WARDEN.gravity);
  if ((hit.hitX || hit.hitZ) && e.state === 'bash') {
    e.state = 'open';
    e.timer = WARDEN.open;
  }
}

/** Heavy step: plods at you; far off, an aimed beam swept across you at knee height; close in, a slam. */
function stepHeavy(e: Enemy, dt: number, ctx: EnemyContext): void {
  const st = e.state ?? 'idle';
  e.did = undefined;
  const sees = senses(e, ctx, HEAVY.range);
  if (sees) e.aware = true;
  const dx = ctx.target.x - e.pos.x, dz = ctx.target.z - e.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  const want = Math.atan2(-dx, -dz);
  const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
  const feet = e.pos.y + HEAVY.body.lo.y;
  const ledge = (ux: number, uz: number) => !groundAt(e.pos.x + ux * 1.2, feet - 0.3, e.pos.z + uz * 1.2, ctx.solids);
  let vx = 0, vz = 0;
  e.timer -= dt;
  if (st === 'idle') {
    if (e.aware) {
      e.yaw = turnToward(e.yaw, want, HEAVY.turn * dt);
      if (d > 2.4 && !ledge(fx, fz)) {
        vx = fx * HEAVY.walk;
        vz = fz * HEAVY.walk;
      }
      if (e.timer <= 0 && e.grounded) {
        if (d < HEAVY.slam.range) {
          e.state = 'lift';
          e.timer = HEAVY.slam.lift;
          e.did = 'lift';
        } else if (sees && d > HEAVY.beam.min && d < HEAVY.beam.range && (!ctx.mayAttack || ctx.mayAttack())) {
          e.state = 'aim';
          e.timer = HEAVY.beam.aim;
          e.did = 'aim';
        }
      }
    }
  } else if (st === 'aim') {
    // Turns square on to you, its eye burning; then the beam starts off to one side of you
    e.yaw = turnToward(e.yaw, want, HEAVY.turn * 1.5 * dt);
    if (e.timer <= 0) {
      e.state = 'sweep';
      e.timer = HEAVY.beam.time;
      e.beamDir = ctx.rng() < 0.5 ? -1 : 1;
      e.beamYaw = want - (e.beamDir * HEAVY.beam.arc) / 2;
      e.beamHit = false;
      e.did = 'sweep';
    }
  } else if (st === 'sweep') {
    e.beamYaw = (e.beamYaw ?? e.yaw) + ((e.beamDir ?? 1) * HEAVY.beam.arc * dt) / HEAVY.beam.time;
    if (e.timer <= 0) {
      e.state = 'idle';
      e.timer = HEAVY.beam.cooldown;
      e.beamYaw = undefined;
    }
  } else if (st === 'lift') {
    e.yaw = turnToward(e.yaw, want, HEAVY.turn * dt);
    if (e.timer <= 0) {
      // Down come its fists: the ring goes out from in front of it
      e.state = 'open';
      e.timer = HEAVY.slam.open;
      e.rings!.push({ x: e.pos.x + fx * 1.1, y: feet, z: e.pos.z + fz * 1.1, r: 0.5, hit: false });
      e.did = 'slam';
    }
  } else if (st === 'open' && e.timer <= 0) {
    e.state = 'idle';
    e.timer = HEAVY.rest;
  }
  for (let i = e.rings!.length - 1; i >= 0; i--) {
    const r = e.rings![i];
    r.r += HEAVY.slam.speed * dt;
    if (r.r > HEAVY.slam.reach) e.rings!.splice(i, 1);
  }
  e.vel.x = vx;
  e.vel.z = vz;
  walk(e, dt, ctx, HEAVY.body, HEAVY.gravity);
  // How far its beam reaches (to the first wall)
  if (e.beamYaw !== undefined) {
    const o = heavyBeamFrom(e);
    const bd = { x: -Math.sin(e.beamYaw) * HEAVY.beam.range, y: 0, z: -Math.cos(e.beamYaw) * HEAVY.beam.range };
    let t = 1;
    for (const s of ctx.solids) {
      const h = rayVsBox(o, bd, s, 1);
      if (h !== null && h < t) t = h;
    }
    e.beamLen = HEAVY.beam.range * t;
  }
}

/** Where a heavy's beam comes from: its hip cannon, knee height off the floor, in front of it. */
export function heavyBeamFrom(e: Enemy): Vec3 {
  const yaw = e.beamYaw ?? e.yaw;
  return { x: e.pos.x - Math.sin(yaw) * 0.9, y: e.pos.y + HEAVY.body.lo.y + HEAVY.beam.height, z: e.pos.z - Math.cos(yaw) * 0.9 };
}

/** Does its beam (sweeping) cross the player's body? */
export function heavyBeamHits(e: Enemy, playerBox: Box): boolean {
  if (e.state !== 'sweep' || e.beamYaw === undefined || e.beamHit) return false;
  const o = heavyBeamFrom(e);
  const len = e.beamLen ?? HEAVY.beam.range;
  const d = { x: -Math.sin(e.beamYaw) * len, y: 0, z: -Math.cos(e.beamYaw) * len };
  const pad = 0.12;
  const b = { min: { x: playerBox.min.x - pad, y: playerBox.min.y - pad, z: playerBox.min.z - pad }, max: { x: playerBox.max.x + pad, y: playerBox.max.y + pad, z: playerBox.max.z + pad } };
  return rayVsBox(o, d, b, 1) !== null;
}

/** Does a slam's ring catch someone standing at `feet` (not over it in a jump)? */
export function ringHits(r: Ring, feet: Vec3): boolean {
  if (r.hit) return false;
  if (feet.y - r.y > HEAVY.slam.height || feet.y < r.y - 0.5) return false;
  return Math.abs(Math.hypot(feet.x - r.x, feet.z - r.z) - r.r) < HEAVY.slam.band / 2;
}

/** Bomber step: flies to over you (staying near home), the bay glows, a bomb drops. */
function stepBomber(e: Enemy, dt: number, ctx: EnemyContext): EnemyShot | null {
  if (e.chase) return stepChaser(e, e.chase, dt, ctx);
  if (senses(e, ctx, BOMBER.range)) e.aware = true;
  if (!e.aware) {
    e.pos.y = e.spawn.y + Math.sin(ctx.time * 1.4 + e.phase) * BOMBER.bob;
    return null;
  }
  // Heads for over you, but no further than its leash from home
  let gx = ctx.target.x, gz = ctx.target.z;
  const hx = gx - e.spawn.x, hz = gz - e.spawn.z;
  const hl = Math.hypot(hx, hz);
  if (hl > BOMBER.leash) {
    gx = e.spawn.x + (hx / hl) * BOMBER.leash;
    gz = e.spawn.z + (hz / hl) * BOMBER.leash;
  }
  const dx = gx - e.pos.x, dz = gz - e.pos.z;
  const d = Math.hypot(dx, dz);
  const s = Math.min(BOMBER.speed, d / Math.max(dt, 1e-6));
  const vx = d > 0.05 ? (dx / d) * s : 0, vz = d > 0.05 ? (dz / d) * s : 0;
  // Leans and faces the way it flies; over you, it turns to you
  if (d > 0.5) e.yaw = turnToward(e.yaw, Math.atan2(-dx, -dz), 3 * dt);
  const y = e.spawn.y + Math.sin(ctx.time * 1.4 + e.phase) * BOMBER.bob;
  e.vel = { x: vx, y: 0, z: vz };
  moveAndCollide(e.pos, BOMBER.body, { x: vx * dt, y: y - e.pos.y, z: vz * dt }, ctx.solids);
  const off = Math.hypot(ctx.target.x - e.pos.x, ctx.target.z - e.pos.z);
  if (e.telegraph > 0) {
    e.telegraph -= dt;
    if (e.telegraph > 0) return null;
    e.telegraph = 0;
    e.timer = BOMBER.cooldown;
    return {
      pos: { x: e.pos.x, y: e.pos.y - 0.55, z: e.pos.z },
      vel: { x: vx * 0.5, y: 0, z: vz * 0.5 },
      life: ENEMY_SHOT.life,
      look: 'bomb',
      damage: BOMBER.damage,
      gravity: BOMBER.bombGravity,
      blast: BOMBER.blast,
    };
  }
  e.timer -= dt;
  if (e.timer <= 0 && off < BOMBER.over && ctx.target.y < e.pos.y - 1) e.telegraph = BOMBER.telegraph;
  return null;
}

/** A chaser: see CHASER. */
function stepChaser(e: Enemy, c: NonNullable<Enemy['chase']>, dt: number, ctx: EnemyContext): EnemyShot | null {
  const bob = Math.sin(ctx.time * 2.2 + e.phase) * BOMBER.bob;
  if (!e.aware) {
    e.pos.y = e.spawn.y + bob;
    if (Math.hypot(ctx.target.x - e.pos.x, ctx.target.y - e.pos.y, ctx.target.z - e.pos.z) < CHASER.range) {
      e.aware = true;
      e.timer = CHASER.first;
    }
    return null;
  }
  if (c.done) {
    // Given up: away up into the dark
    e.vel = { x: 0, y: CHASER.leave, z: 0 };
    e.pos.y += CHASER.leave * dt;
    return null;
  }
  c.left -= dt;
  if (c.left <= 0) c.done = true;
  const tv = ctx.targetVel ?? { x: 0, y: 0, z: 0 };
  const s = Math.hypot(tv.x, tv.z);
  const f = s > 1 ? { x: tv.x / s, z: tv.z / s } : { x: -Math.sin(e.yaw), z: -Math.cos(e.yaw) };
  const right = { x: -f.z, z: f.x };
  const want = {
    x: ctx.target.x + f.x * CHASER.lead + right.x * CHASER.side * c.side,
    y: ctx.target.y + CHASER.height + bob,
    z: ctx.target.z + f.z * CHASER.lead + right.z * CHASER.side * c.side,
  };
  const d = { x: want.x - e.pos.x, y: want.y - e.pos.y, z: want.z - e.pos.z };
  const dl = Math.hypot(d.x, d.y, d.z);
  const top = s + CHASER.extra;
  const k = Math.min(top, dl * CHASER.follow) / (dl || 1);
  e.vel = { x: d.x * k, y: d.y * k, z: d.z * k };
  e.pos = { x: e.pos.x + e.vel.x * dt, y: e.pos.y + e.vel.y * dt, z: e.pos.z + e.vel.z * dt };
  e.yaw = turnToward(e.yaw, Math.atan2(-f.x, -f.z), 6 * dt);
  e.timer -= dt;
  if (e.timer > 0 || (ctx.mayAttack && !ctx.mayAttack())) return null;
  e.timer = CHASER.every;
  c.side = c.side === 1 ? -1 : 1;
  // Where your feet will be, if you stay on your rail
  const T = CHASER.flight, g = BOMBER.bombGravity;
  const at = { x: ctx.target.x + tv.x * T, y: ctx.target.y - 1.1 + tv.y * T, z: ctx.target.z + tv.z * T };
  const from = { x: e.pos.x, y: e.pos.y - 0.55, z: e.pos.z };
  return {
    pos: from,
    vel: { x: (at.x - from.x) / T, y: (at.y - from.y + 0.5 * g * T * T) / T, z: (at.z - from.z) / T },
    life: T,
    look: 'bomb',
    damage: BOMBER.damage,
    gravity: g,
    blast: BOMBER.blast,
    fuse: true,
    mark: at,
  };
}

/** Splitter step: rolls at you and bounds now and then (its pieces faster, and bouncier). */
function stepSplitter(e: Enemy, dt: number, ctx: EnemyContext): void {
  const k = e.small ? SPLITTER.small : SPLITTER;
  if (senses(e, ctx, SPLITTER.range)) e.aware = true;
  if (e.grounded) {
    let vx = 0, vz = 0;
    if (e.aware) {
      face(e, ctx.target);
      const go = flankPoint(e, ctx.target);
      const dx = go.x - e.pos.x, dz = go.z - e.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.6) {
        vx = (dx / d) * k.speed;
        vz = (dz / d) * k.speed;
        const feet = e.pos.y + k.body.lo.y;
        if (!groundAt(e.pos.x + (dx / d) * 0.8, feet - 0.3, e.pos.z + (dz / d) * 0.8, ctx.solids)) vx = vz = 0;
      }
      e.timer -= dt;
      if (e.timer <= 0) {
        e.vel.y = k.hopSpeed;
        const [a, b] = k.hopEvery;
        e.timer = a + (b - a) * ctx.rng();
      }
    }
    e.vel.x = vx;
    e.vel.z = vz;
  }
  walk(e, dt, ctx, k.body, SPLITTER.gravity);
}

/** What a big splitter breaks into: two small ones, flung apart. */
export function splitPieces(e: Enemy): Enemy[] {
  if (e.kind !== 'splitter' || e.small) return [];
  const out: Enemy[] = [];
  for (let i = 0; i < SPLITTER.pieces; i++) {
    const a = e.yaw + Math.PI / 2 + i * Math.PI;
    const ux = -Math.sin(a), uz = -Math.cos(a);
    const p = createEnemy({ kind: 'splitter', pos: { x: e.pos.x + ux * 0.4, y: e.pos.y - 0.2, z: e.pos.z + uz * 0.4 }, small: true, size: e.size }, e.phase + i);
    p.vel = { x: ux * 3.5, y: 5, z: uz * 3.5 };
    p.aware = true;
    p.yaw = e.yaw;
    p.timer = 0.8 + i * 0.3;
    out.push(p);
  }
  return out;
}

/** Burrower step: digs at you under the floor, comes up (a ring of shots), stays up a moment, sinks. */
function stepBurrower(e: Enemy, dt: number, ctx: EnemyContext): void {
  const st = e.state ?? 'under';
  const dx = ctx.target.x - e.pos.x, dz = ctx.target.z - e.pos.z;
  const d = Math.hypot(dx, dz) || 1;
  // It hears you: no need to see you, just be near and on its floor
  if (d < BURROWER.range && Math.abs(ctx.target.y - e.pos.y) < 4) e.aware = true;
  e.timer -= dt;
  e.vel = v3();
  if (st === 'under') {
    e.under = true;
    if (!e.aware || e.timer > 0) return;
    e.dug = (e.dug ?? 0) + dt;
    if (d < BURROWER.surfaceAt || e.dug > BURROWER.digTime) {
      e.state = 'rise';
      e.timer = BURROWER.rise;
      return;
    }
    const ux = dx / d, uz = dz / d;
    const feet = e.pos.y + BURROWER.body.lo.y;
    const step = Math.min(BURROWER.dig * dt, d);
    if (groundAt(e.pos.x + ux * 0.6, feet - 0.3, e.pos.z + uz * 0.6, ctx.solids)) {
      e.vel = { x: ux * BURROWER.dig, y: 0, z: uz * BURROWER.dig };
      e.pos.x += ux * step;
      e.pos.z += uz * step;
    } else e.dug += dt; // the floor ends: it gives up sooner
    face(e, ctx.target);
  } else if (st === 'rise') {
    if (e.timer <= 0) {
      e.state = 'up';
      e.under = false;
      e.timer = BURROWER.up;
      face(e, ctx.target);
      // Bursts out spitting a ring of shots, low
      const shots: EnemyShot[] = [];
      for (let i = 0; i < BURROWER.volley; i++) {
        const a = e.yaw + (i / BURROWER.volley) * Math.PI * 2;
        const ux = -Math.sin(a), uz = -Math.cos(a);
        const sp = BURROWER.shotSpeed;
        shots.push({
          pos: { x: e.pos.x + ux * 0.7, y: e.pos.y + 0.3, z: e.pos.z + uz * 0.7 },
          vel: { x: ux * sp, y: 0, z: uz * sp },
          life: ENEMY_SHOT.life,
          look: 'shard',
          damage: BURROWER.shotDamage,
        });
      }
      e.volley = shots;
    }
  } else if (st === 'up') {
    face(e, ctx.target);
    if (e.timer <= 0) {
      e.state = 'sink';
      e.timer = BURROWER.sink;
    }
  } else if (st === 'sink' && e.timer <= 0) {
    e.state = 'under';
    e.under = true;
    e.timer = BURROWER.rest;
    e.dug = 0;
  }
}
