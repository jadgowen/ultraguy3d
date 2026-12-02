// VERTEX, CULL's first lieutenant (docs/story.md): a single point given a body, a springy ball that
// ricochets round the inside of a water tower.
//  - bounce: big arcing hops off the floor, each one aimed to come down on you; it rebounds off the walls
//  - slam: it springs high over you, hangs there (its shadow on the floor marks the spot), then drops
//    like a stone. Where it lands, a shockwave runs out along the floor: jump over it.
//  - crack (at two thirds health, once): it slams so hard the tower floor gives way. Everything but the
//    ledge round the edge drops into the water tank below, and from then on it skips off the water.
// Faster and higher at each third of its health. Pure logic; boss.ts calls in here (types only from
// there, so no import loop). The sim deletes the floor when `crack` comes back true.
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';

export const VERTEX = {
  radius: 1.0,
  /** The spring it stands on: the ball's bottom is this far up. */
  spring: 0.5,
  gravity: 30,
  /** Hop height above its floor, by phase (each third of its health). */
  apex: [4.5, 5.2, 6],
  /** Fastest it moves across the floor on a hop, m/s, by phase. */
  hopSpeed: [8, 10, 12],
  bouncesBeforeSlam: [3, 3, 2],
  slamRise: 0.6,
  slamHeight: 9,
  slamHang: [0.8, 0.6, 0.45],
  /** While it hangs it drifts over you this fast (m/s): keep moving and it drops behind you. */
  slamTrack: [5, 6, 7],
  slamFall: 38,
  waveSpeed: [9, 10, 11.5],
  waveReach: 15,
  /** A wave catches you within this of its edge... */
  waveBand: 0.7,
  /** ...unless your feet are this far above the floor it runs along (jump!). */
  waveClear: 0.4,
  waveDamage: 4,
  contactDamage: 4,
  crackTime: 1.4,
  introTime: 2.2,
  dyingTime: 2.6,
  /** The ledge round the tower's edge: the arena reaches this far past its floor cells. */
  ledge: 3,
};

export interface Wave {
  centre: Vec3;
  r: number;
  speed: number;
  /** It's already hit you (one hit a wave). */
  hit: boolean;
}

export interface VertexState {
  vel: Vec3;
  /** What it bounces off: the tower floor, then the water. */
  floorY: number;
  min: { x: number; z: number };
  max: { x: number; z: number };
  bounces: number;
  cracked: boolean;
  /** Slam: where it's going to come down (its shadow). */
  target: Vec3;
  waves: Wave[];
  /** 1 just as it lands, back to 0: for squashing the ball. */
  squash: number;
}

export interface VertexOut {
  /** It slammed through the floor: delete it. */
  crack: boolean;
  /** It hit the floor (or water) this step. */
  landed: Vec3 | null;
  /** A shockwave started. */
  wave: Vec3 | null;
}

/** 0, 1, 2: each third of its health. */
export const vertexPhase = (b: Boss) => (b.hp > (28 * 2) / 3 ? 0 : b.hp > 28 / 3 ? 1 : 2);
const pick = <T,>(b: Boss, list: readonly T[]) => list[vertexPhase(b)];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function createVertex(spawn: BossSpawn): VertexState {
  const cells = spawn.arena.length ? spawn.arena : [spawn.pos];
  const r = VERTEX.radius;
  const edge = VERTEX.ledge;
  return {
    vel: { x: 0, y: 0, z: 0 },
    // The tower floor (the level puts a boss over water at the surface: VERTEX starts on the floor above it)
    floorY: Math.max(...cells.map((p) => p.y)),
    min: { x: Math.min(...cells.map((p) => p.x)) - edge + r, z: Math.min(...cells.map((p) => p.z)) - edge + r },
    max: { x: Math.max(...cells.map((p) => p.x)) + edge - r, z: Math.max(...cells.map((p) => p.z)) + edge - r },
    bounces: 0,
    cracked: false,
    target: { ...spawn.pos },
    waves: [],
    squash: 0,
  };
}

/** The middle of the ball (b.pos is the foot of its spring). */
export const vertexCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + VERTEX.spring + VERTEX.radius, z: b.pos.z });

export const vertexTangible = (b: Boss) => b.mode === 'bounce' || b.mode === 'slam' || b.mode === 'crack';

/** Does the ball touch the player's box? */
export function vertexTouches(b: Boss, box: Box): boolean {
  if (!vertexTangible(b)) return false;
  const c = vertexCentre(b);
  const x = Math.max(box.min.x, Math.min(c.x, box.max.x));
  const y = Math.max(box.min.y, Math.min(c.y, box.max.y));
  const z = Math.max(box.min.z, Math.min(c.z, box.max.z));
  return Math.hypot(x - c.x, y - c.y, z - c.z) < VERTEX.radius * 0.9;
}

/** Is the player caught by this wave? (Jump over it, or be up on something it runs under.) */
export function waveHits(w: Wave, feet: Vec3): boolean {
  if (w.hit) return false;
  const d = Math.hypot(feet.x - w.centre.x, feet.z - w.centre.z);
  return Math.abs(d - w.r) < VERTEX.waveBand && feet.y < w.centre.y + VERTEX.waveClear && feet.y > w.centre.y - 2.5;
}

/** A hop off the floor aimed to come down where you are. */
function launch(b: Boss, v: VertexState, feet: Vec3): void {
  const g = VERTEX.gravity;
  const vy = Math.sqrt(2 * g * pick(b, VERTEX.apex));
  const airtime = (2 * vy) / g;
  const dx = feet.x - b.pos.x, dz = feet.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  const speed = Math.min(d / airtime, pick(b, VERTEX.hopSpeed));
  v.vel = { x: d > 0.01 ? (dx / d) * speed : 0, y: vy, z: d > 0.01 ? (dz / d) * speed : 0 };
}

/** Keeps the ball inside the tower, bouncing off the walls. */
function walls(b: Boss, v: VertexState): void {
  if (b.pos.x < v.min.x) { b.pos.x = v.min.x; v.vel.x = Math.abs(v.vel.x); }
  if (b.pos.x > v.max.x) { b.pos.x = v.max.x; v.vel.x = -Math.abs(v.vel.x); }
  if (b.pos.z < v.min.z) { b.pos.z = v.min.z; v.vel.z = Math.abs(v.vel.z); }
  if (b.pos.z > v.max.z) { b.pos.z = v.max.z; v.vel.z = -Math.abs(v.vel.z); }
}

/** Falls under gravity; true when it reaches its floor (and stops there). */
function fall(b: Boss, v: VertexState, dt: number): boolean {
  v.vel.y -= VERTEX.gravity * dt;
  b.pos.x += v.vel.x * dt;
  b.pos.y += v.vel.y * dt;
  b.pos.z += v.vel.z * dt;
  walls(b, v);
  if (b.pos.y > v.floorY || v.vel.y > 0) return false;
  b.pos.y = v.floorY;
  v.vel = { x: 0, y: 0, z: 0 };
  v.squash = 1;
  return true;
}

/** Moves toward a point on the floor at up to `speed` m/s. */
function drift(b: Boss, to: Vec3, speed: number, dt: number): void {
  const dx = to.x - b.pos.x, dz = to.z - b.pos.z;
  const d = Math.hypot(dx, dz);
  const k = d > 1e-6 ? Math.min(1, (speed * dt) / d) : 0;
  b.pos.x += dx * k;
  b.pos.z += dz * k;
}

export function stepVertex(b: Boss, dt: number, ctx: BossContext): VertexOut {
  const v = b.vertex!;
  const out: VertexOut = { crack: false, landed: null, wave: null };
  v.squash = Math.max(0, v.squash - dt * 4);
  for (let i = v.waves.length - 1; i >= 0; i--) {
    const w = v.waves[i];
    w.r += w.speed * dt;
    if (w.r > VERTEX.waveReach) v.waves.splice(i, 1);
  }
  b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      break;
    case 'intro':
      // Drops in from the top of the tower while its bar fills
      b.fade = 1;
      if (b.t < 0.1) {
        b.pos.y = Math.max(b.pos.y, v.floorY + 14);
        v.vel = { x: 0, y: 0, z: 0 };
      }
      if (b.pos.y > v.floorY && fall(b, v, dt)) out.landed = { ...b.pos };
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (VERTEX.introTime - 0.4)));
      if (b.t >= VERTEX.introTime) {
        setMode(b, 'bounce');
        launch(b, v, ctx.feet);
      }
      break;
    case 'bounce':
      if (!fall(b, v, dt)) break;
      out.landed = { ...b.pos };
      v.bounces++;
      if (!v.cracked && vertexPhase(b) >= 1) setMode(b, 'crack');
      else if (v.bounces >= pick(b, VERTEX.bouncesBeforeSlam)) {
        v.bounces = 0;
        setMode(b, 'slam');
        v.vel = { x: 0, y: 0, z: 0 };
      } else launch(b, v, ctx.feet);
      break;
    case 'slam': {
      const rise = VERTEX.slamRise, hang = pick(b, VERTEX.slamHang);
      if (b.t < rise + hang) {
        // Up over you, then hanging there, drifting after you
        const top = v.floorY + VERTEX.slamHeight;
        b.pos.y += (top - b.pos.y) * Math.min(1, dt * 7);
        drift(b, ctx.feet, b.t < rise ? 14 : pick(b, VERTEX.slamTrack), dt);
        walls(b, v);
        v.target = { x: b.pos.x, y: v.floorY, z: b.pos.z };
        v.vel = { x: 0, y: 0, z: 0 };
      } else {
        v.vel.y = -VERTEX.slamFall;
        b.pos.y += v.vel.y * dt;
        if (b.pos.y <= v.floorY) {
          b.pos.y = v.floorY;
          v.squash = 1;
          out.landed = { ...b.pos };
          out.wave = { ...b.pos };
          v.waves.push({ centre: { ...b.pos }, r: VERTEX.radius, speed: pick(b, VERTEX.waveSpeed), hit: false });
          setMode(b, 'bounce');
          launch(b, v, ctx.feet);
        }
      }
      break;
    }
    case 'crack':
      // Pressed into the floor, shaking, then through it
      v.squash = 0.6 + Math.sin(b.t * 40) * 0.2;
      if (b.t >= VERTEX.crackTime) {
        out.crack = true;
        v.cracked = true;
        v.waves.push({ centre: { ...b.pos }, r: VERTEX.radius, speed: pick(b, VERTEX.waveSpeed), hit: false });
        out.wave = { ...b.pos };
        setMode(b, 'bounce'); // falls to the water the sim gives it, and bounces from there
        v.vel = { x: 0, y: 0, z: 0 };
      }
      break;
    case 'dying':
      v.waves = [];
      if (b.pos.y > v.floorY) fall(b, v, dt);
      if (b.t >= VERTEX.dyingTime) setMode(b, 'dead');
      break;
  }
  return out;
}
