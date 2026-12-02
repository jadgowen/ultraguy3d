// CLIP, CULL's seventh lieutenant (docs/story.md): a glitch at the edge of the world. It's a little bit
// outside everything, so walls don't stop it, and neither does cover: it fights on a crumbling island at
// the world's edge, among a few walls it ignores.
//  - phase: it flickers out (shots go straight through it) and drifts through whatever's in the way to
//    somewhere else on the island
//  - burst: solid again, it winds up, then fires a string of glitch shots that go through walls. Move.
//  - dash: it lines up on you and streaks across the island, through anything. Then it's stalled, glitching
//    in place: your best chance.
// It's open whenever it's solid. All the while the island crumbles, a tile at a time from the outside in,
// each one shaking first; it stops when there's only a core left. At half health it's quicker.
// Pure logic; boss.ts calls in here (types only from there).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';

export const CLIP = {
  hp: 24,
  centreY: 1.2,
  radius: 0.9,
  height: 2.4,
  introTime: 2.4,
  idleTime: [1.3, 0.85],
  /** Phasing: how fast it drifts, the least and most time it spends flickered out. */
  phaseSpeed: [8, 11],
  phaseMin: 0.7,
  phaseMax: 2.6,
  /** Burst: wind-up, then this many shots this far apart. */
  burstWind: [0.7, 0.5],
  burstCount: [4, 6],
  burstEvery: [0.17, 0.12],
  burstSpeed: 12,
  burstDamage: 3,
  /** Dash: wind-up, then a straight streak; then it's stalled this long. */
  dashWind: [0.8, 0.6],
  dashSpeed: 20,
  dashTime: 0.6,
  stall: [1.7, 1.2],
  /** The island: a tile shakes this often, for this long, then falls; never fewer than `keep` left. */
  crumbleEvery: [5, 3.6],
  crumbleWarn: 1.4,
  keep: 14,
  /** A tile is this big (its middle to its edge). */
  tileHalf: 1.5,
  contactDamage: 4,
  dyingTime: 2.6,
};

/** The cull groups of the island's tiles: 'tile0', 'tile1'... (in the order of the boss spawn's arena points). */
export const TILE = 'tile';

export interface ClipTile {
  group: string;
  centre: Vec3;
  state: 'here' | 'shaking' | 'gone';
  /** Seconds of shaking left. */
  t: number;
}

export interface ClipState {
  tiles: ClipTile[];
  /** Where it's drifting to (phasing), or streaking along (dashing). */
  target: Vec3;
  dashDir: { x: number; z: number };
  fired: number;
  crumbleT: number;
  /** The island's edges (it stays over it). */
  min: { x: number; z: number };
  max: { x: number; z: number };
  floorY: number;
}

export interface ClipOut {
  shots: EnemyShot[];
  /** Tiles that started shaking, and tiles that fell (their groups). */
  shake: string[];
  crumble: string[];
  /** It flickered out; it came back; it streaked. */
  phased: boolean;
  surfaced: boolean;
  dashed: boolean;
}

const half = (b: Boss) => b.hp <= CLIP.hp / 2;
const pick = <T,>(b: Boss, pair: readonly T[]) => pair[half(b) ? 1 : 0];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function createClip(spawn: BossSpawn): ClipState {
  const h = CLIP.tileHalf;
  const xs = spawn.arena.map((p) => p.x), zs = spawn.arena.map((p) => p.z);
  return {
    tiles: spawn.arena.map((p, i) => ({ group: `${TILE}${i}`, centre: { ...p }, state: 'here', t: 0 })),
    target: { ...spawn.pos },
    dashDir: { x: 0, z: 1 },
    fired: 0,
    crumbleT: CLIP.crumbleEvery[0],
    min: { x: Math.min(...xs) - h + 0.8, z: Math.min(...zs) - h + 0.8 },
    max: { x: Math.max(...xs) + h - 0.8, z: Math.max(...zs) + h - 0.8 },
    floorY: spawn.pos.y,
  };
}

export const clipCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + CLIP.centreY, z: b.pos.z });
/** Solid: shots hit it (and it can be hurt: there's no guard). Flickered out, they go straight through. */
export const clipTangible = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'phase' && b.mode !== 'dying' && b.mode !== 'dead';

export function clipTouches(b: Boss, box: Box): boolean {
  if (!clipTangible(b)) return false;
  const cx = Math.max(box.min.x, Math.min(b.pos.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(b.pos.z, box.max.z));
  return box.min.y < b.pos.y + CLIP.height && box.max.y > b.pos.y && Math.hypot(cx - b.pos.x, cz - b.pos.z) < 0.8;
}

/** Is this point over the island (inside its edges)? Where the fight starts. */
export function onIsland(b: Boss, p: Vec3): boolean {
  const c = b.clip!;
  const h = CLIP.tileHalf;
  return c.tiles.some((t) => t.state !== 'gone' && Math.abs(p.x - t.centre.x) <= h && Math.abs(p.z - t.centre.z) <= h && Math.abs(p.y - t.centre.y) < 3);
}

const standing = (c: ClipState) => c.tiles.filter((t) => t.state !== 'gone');

function keepIn(c: ClipState, p: Vec3): Vec3 {
  return { x: Math.max(c.min.x, Math.min(c.max.x, p.x)), y: c.floorY, z: Math.max(c.min.z, Math.min(c.max.z, p.z)) };
}

/** Somewhere to drift to: a tile still there, well away from you and from where it is. */
function phaseTarget(b: Boss, feet: Vec3, rng: () => number): Vec3 {
  const c = b.clip!;
  const tiles = standing(c);
  const far = tiles.filter((t) => Math.hypot(t.centre.x - feet.x, t.centre.z - feet.z) > 6 && Math.hypot(t.centre.x - b.pos.x, t.centre.z - b.pos.z) > 4);
  const from = far.length ? far : tiles;
  const t = from[Math.floor(rng() * from.length)] ?? null;
  return t ? { x: t.centre.x, y: c.floorY, z: t.centre.z } : { ...b.pos };
}

/** The next tile to go: from the outside in, a ring at a time, never the one you're on. */
function nextToFall(c: ClipState, feet: Vec3, rng: () => number): ClipTile | null {
  const here = c.tiles.filter((t) => t.state === 'here');
  if (here.length <= CLIP.keep) return null;
  const mid = { x: (c.min.x + c.max.x) / 2, z: (c.min.z + c.max.z) / 2 };
  const ring = (t: ClipTile) => Math.round(Math.max(Math.abs(t.centre.x - mid.x), Math.abs(t.centre.z - mid.z)) / (CLIP.tileHalf * 2));
  const free = here.filter((t) => Math.hypot(t.centre.x - feet.x, t.centre.z - feet.z) > CLIP.tileHalf * 1.8);
  const outer = Math.max(-1, ...free.map(ring));
  const pool = free.filter((t) => ring(t) === outer);
  return pool[Math.floor(rng() * pool.length)] ?? null;
}

function glitchShot(b: Boss, chest: Vec3, rng: () => number): EnemyShot {
  const from = clipCentre(b);
  // A little scatter: it's a glitch, not a marksman
  const aim = { x: chest.x + (rng() - 0.5) * 0.8, y: chest.y + (rng() - 0.5) * 0.4, z: chest.z + (rng() - 0.5) * 0.8 };
  const dx = aim.x - from.x, dy = aim.y - from.y, dz = aim.z - from.z;
  const l = Math.hypot(dx, dy, dz) || 1;
  const s = CLIP.burstSpeed;
  return { pos: from, vel: { x: (dx / l) * s, y: (dy / l) * s, z: (dz / l) * s }, life: ENEMY_SHOT.life, look: 'glitch', damage: CLIP.burstDamage, phase: true };
}

function chooseNext(b: Boss, rng: () => number): void {
  const pool = (['phase', 'burst', 'dash', 'phase'] as BossMode[]).filter((m) => m !== b.last);
  setMode(b, pool[Math.floor(rng() * pool.length)]);
  b.clip!.fired = 0;
}

export function stepClip(b: Boss, dt: number, ctx: BossContext): ClipOut {
  const c = b.clip!;
  const out: ClipOut = { shots: [], shake: [], crumble: [], phased: false, surfaced: false, dashed: false };
  const facePlayer = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };
  const fighting = b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';

  // The island crumbles while the fight's on
  for (const t of c.tiles) {
    if (t.state !== 'shaking') continue;
    t.t -= dt;
    if (t.t <= 0) {
      t.state = 'gone';
      out.crumble.push(t.group);
    }
  }
  if (fighting) {
    c.crumbleT -= dt;
    if (c.crumbleT <= 0) {
      c.crumbleT = pick(b, CLIP.crumbleEvery);
      const t = nextToFall(c, ctx.feet, ctx.rng);
      if (t) {
        t.state = 'shaking';
        t.t = CLIP.crumbleWarn;
        out.shake.push(t.group);
      }
    }
  }

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      b.fade = 0;
      break;
    case 'intro':
      facePlayer();
      b.fade = Math.min(1, b.t / 0.8);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (CLIP.introTime - 0.4)));
      if (b.t >= CLIP.introTime) setMode(b, 'idle');
      break;
    case 'idle':
      facePlayer();
      b.fade = Math.min(1, b.fade + dt * 4);
      b.charge = Math.max(0, b.charge - dt * 3);
      if (b.t >= pick(b, CLIP.idleTime)) {
        chooseNext(b, ctx.rng);
        if ((b.mode as BossMode) === 'phase') {
          c.target = phaseTarget(b, ctx.feet, ctx.rng);
          out.phased = true;
        }
      }
      break;
    case 'phase': {
      b.fade = Math.max(0.25, b.fade - dt * 4);
      const dx = c.target.x - b.pos.x, dz = c.target.z - b.pos.z;
      const d = Math.hypot(dx, dz);
      const step = pick(b, CLIP.phaseSpeed) * dt;
      if (d > step) {
        b.pos.x += (dx / d) * step;
        b.pos.z += (dz / d) * step;
        b.yaw = Math.atan2(-dx, -dz);
      } else b.pos = { ...c.target };
      if ((d <= step && b.t >= CLIP.phaseMin) || b.t >= CLIP.phaseMax) {
        out.surfaced = true;
        setMode(b, ctx.rng() < 0.6 ? 'burst' : 'idle');
        c.fired = 0;
      }
      break;
    }
    case 'burst': {
      facePlayer();
      b.fade = Math.min(1, b.fade + dt * 4);
      const wind = pick(b, CLIP.burstWind), n = pick(b, CLIP.burstCount), every = pick(b, CLIP.burstEvery);
      b.charge = Math.min(1, b.t / wind);
      if (c.fired < n && b.t >= wind + c.fired * every) {
        out.shots.push(glitchShot(b, ctx.chest, ctx.rng));
        c.fired++;
      }
      if (c.fired >= n && b.t >= wind + (n - 1) * every + 0.4) {
        b.charge = 0;
        setMode(b, 'idle');
      }
      break;
    }
    case 'dash': {
      const wind = pick(b, CLIP.dashWind);
      b.fade = Math.min(1, b.fade + dt * 4);
      if (b.t < wind) {
        // Lining up on you
        facePlayer();
        b.charge = Math.min(1, b.t / wind);
        const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z;
        const d = Math.hypot(dx, dz) || 1;
        c.dashDir = { x: dx / d, z: dz / d };
        break;
      }
      if (b.t - dt < wind) out.dashed = true;
      b.charge = 0;
      const p = keepIn(c, { x: b.pos.x + c.dashDir.x * CLIP.dashSpeed * dt, y: 0, z: b.pos.z + c.dashDir.z * CLIP.dashSpeed * dt });
      const stopped = Math.hypot(p.x - b.pos.x, p.z - b.pos.z) < CLIP.dashSpeed * dt * 0.3;
      b.pos = p;
      if (b.t >= wind + CLIP.dashTime || stopped) setMode(b, 'dazed');
      break;
    }
    case 'dazed':
      // Stalled: glitching in place, wide open
      b.charge = 0;
      if (b.t >= pick(b, CLIP.stall)) setMode(b, 'idle');
      break;
    case 'dying':
      b.charge = 0;
      if (b.t >= CLIP.dyingTime) setMode(b, 'dead');
      break;
    default:
      setMode(b, 'idle');
  }
  return out;
}
