// Enemies: hovering drones that shoot, and hoppers that chase you on foot. Pure logic.
import { type Body, type Box, type Vec3, boxesOverlap, bodyBox, moveAndCollide, normalize, rayVsBox, v3 } from './collision';

export type EnemyKind = 'drone' | 'hopper' | 'collector';

export interface EnemySpawn {
  kind: EnemyKind;
  /** Centre of the enemy. */
  pos: Vec3;
}

export const DRONE = {
  hp: 3,
  radius: 0.55,
  range: 24, // sees you this far away
  cooldown: 2.3, // seconds between shots
  firstShot: 1.5, // a beat after it spots you
  telegraph: 0.5, // the eye glows this long before it fires
  shotSpeed: 12, // slow enough to sidestep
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

export const ENEMY_SHOT = { radius: 0.18, life: 3 };

export interface Enemy {
  kind: EnemyKind;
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
}

export interface EnemyShot {
  pos: Vec3;
  vel: Vec3;
  life: number;
  /** How it's drawn: a drone's pink pellet (default), Volt's electric orb, Tide's bubble. */
  look?: 'pellet' | 'orb' | 'bubble' | 'shard' | 'mist';
  /** Damage on hit (default: a drone shot's). */
  damage?: number;
}

/** What an enemy needs to know about the world each step. */
export interface EnemyContext {
  /** Point enemies aim at and look for: the player's chest. */
  target: Vec3;
  solids: readonly Box[];
  time: number;
  killY: number;
  rng: () => number;
}

export function createEnemy(spawn: EnemySpawn, phase = 0): Enemy {
  const kind = spawn.kind;
  return {
    kind,
    spawn: { ...spawn.pos },
    pos: { ...spawn.pos },
    vel: v3(),
    radius: kind === 'drone' ? DRONE.radius : kind === 'collector' ? COLLECTOR.radius : HOPPER.radius,
    hp: kind === 'drone' ? DRONE.hp : kind === 'collector' ? COLLECTOR.hp : HOPPER.hp,
    alive: true,
    flash: 0,
    yaw: 0,
    timer: kind === 'drone' ? DRONE.firstShot : HOPPER.hopEvery[0],
    telegraph: 0,
    aware: false,
    grounded: false,
    phase,
  };
}

export function damageEnemy(e: Enemy, amount: number): 'hit' | 'killed' | 'ignored' {
  if (!e.alive) return 'ignored';
  e.hp -= amount;
  e.flash = 0.12;
  e.aware = true; // shooting something wakes it up
  if (e.hp > 0) return 'hit';
  e.alive = false;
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

function senses(e: Enemy, ctx: EnemyContext, range: number): boolean {
  const dist = Math.hypot(ctx.target.x - e.pos.x, ctx.target.y - e.pos.y, ctx.target.z - e.pos.z);
  return dist < range && lineOfSight(e.pos, ctx.target, ctx.solids);
}

function face(e: Enemy, target: Vec3): void {
  // yaw 0 faces -Z, as for the player
  e.yaw = Math.atan2(-(target.x - e.pos.x), -(target.z - e.pos.z));
}

/** Drone step. Returns a shot when it fires. */
function stepDrone(e: Enemy, dt: number, ctx: EnemyContext): EnemyShot | null {
  const t = ctx.time;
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
    const dir = normalize({ x: ctx.target.x - e.pos.x, y: ctx.target.y - e.pos.y, z: ctx.target.z - e.pos.z });
    const s = DRONE.shotSpeed;
    const from = { x: e.pos.x + dir.x * 0.6, y: e.pos.y + dir.y * 0.6, z: e.pos.z + dir.z * 0.6 };
    return { pos: from, vel: { x: dir.x * s, y: dir.y * s, z: dir.z * s }, life: ENEMY_SHOT.life };
  }
  e.timer -= dt;
  if (e.timer <= 0) e.telegraph = DRONE.telegraph;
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
      const dx = ctx.target.x - e.pos.x, dz = ctx.target.z - e.pos.z;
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

export function stepEnemy(e: Enemy, dt: number, ctx: EnemyContext): EnemyShot | null {
  if (!e.alive) return null;
  e.flash = Math.max(0, e.flash - dt);
  if (e.kind === 'drone') return stepDrone(e, dt, ctx);
  if (e.kind === 'collector') {
    stepCollector(e, dt, ctx);
    return null;
  }
  stepHopper(e, dt, ctx);
  return null;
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

/** A hopper that just hit you bounces back off, so it can't pin you against a wall. */
export function recoil(e: Enemy, from: Vec3): void {
  if (e.kind !== 'hopper') return;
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
  if (!e.alive) return false;
  if (e.kind === 'hopper') return boxesOverlap(bodyBox(e.pos, HOPPER.body), playerBox);
  const cx = Math.max(playerBox.min.x, Math.min(e.pos.x, playerBox.max.x));
  const cy = Math.max(playerBox.min.y, Math.min(e.pos.y, playerBox.max.y));
  const cz = Math.max(playerBox.min.z, Math.min(e.pos.z, playerBox.max.z));
  return Math.hypot(cx - e.pos.x, cy - e.pos.y, cz - e.pos.z) < e.radius;
}

/** Moves an enemy shot. Returns what stopped it, or null while it flies. */
export function stepEnemyShot(s: EnemyShot, dt: number, solids: readonly Box[], playerBox: Box): 'wall' | 'player' | 'expired' | null {
  const d = { x: s.vel.x * dt, y: s.vel.y * dt, z: s.vel.z * dt };
  const r = ENEMY_SHOT.radius;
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
