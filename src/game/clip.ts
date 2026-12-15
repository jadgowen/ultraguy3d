// CLIP, CULL's seventh lieutenant (docs/story.md): a glitch at the edge of the world. It's a little bit
// outside everything, so walls don't stop it, and neither does cover. It fights on a crumbling island at the
// world's edge, a wide one with islets off it, among walls it ignores. It stays over what's left of it.
//  - phase: it flickers out (shots go straight through it) and drifts through whatever's in the way to
//    somewhere else on the island
//  - burst: solid again, it winds up, then fires a string of glitch shots that go through walls. Move.
//  - dash: it lines up on you and streaks across the island, through anything. Then it's stalled, glitching
//    in place: your best chance.
//  - echo: it plays back where you've just been: a string of markers along your path that go off one
//    after another, oldest first, chasing you. Don't double back. (It's open while it does.)
//  - grid (from half health): half the island's tiles, a checkerboard of them, light up and blink out of the
//    world for a moment. Stand on the other half. Low down, the other half goes straight after.
//  - split: at three quarters, half and a quarter health it rises into a selection box (nothing gets
//    through) and copies itself: 3, then 4, then 5 copies, all over the island. A copy goes down to one
//    shot; its shots are only copies too (walls stop them). Too slow and it copies one back. Pop the last
//    and they slam back together into it: a shockwave off the floor (jump it), and it's dazed a good while.
//    Its health won't go below the next split till it's split.
// All the while the island crumbles, a tile at a time from the outside in, each one shaking first; it stops
// when there's only a core left.
// The first time, a cinematic (the intro, `cinematic`): it renders in a slice at a time, copies itself all
// round you, and snaps back together.
// Pure logic; boss.ts calls in here (types only from there).
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';

export const CLIP = {
  hp: 36,
  centreY: 1.2,
  radius: 0.9,
  height: 2.4,
  introTime: 2.4,
  /** Pacing, by how far gone it is: [above half, half to a quarter, under a quarter]. */
  idleTime: [1.2, 0.95, 0.7],
  /** Phasing: how fast it drifts, the least and most time it spends flickered out. */
  phaseSpeed: [8, 10, 12],
  phaseMin: 0.7,
  phaseMax: 2.6,
  /** Burst: wind-up, then this many shots this far apart. */
  burstWind: [0.7, 0.55, 0.45],
  burstCount: [4, 5, 7],
  burstEvery: [0.17, 0.14, 0.11],
  burstSpeed: 12,
  burstDamage: 3,
  /** Dash: wind-up, then a straight streak; then it's stalled this long. */
  dashWind: [0.8, 0.65, 0.55],
  dashSpeed: 20,
  dashTime: 0.75,
  stall: [1.7, 1.4, 1.2],
  /** Echo: where you've been, sampled this often, this many kept; markers go off `warn` after it's
   *  laid them, `gap` apart, this wide. */
  trailEvery: 0.15,
  trailKeep: 24,
  echoWind: 0.5,
  echoCount: [14, 18, 22],
  echoWarn: 0.9,
  echoGap: 0.11,
  echoRadius: 1.3,
  echoDamage: 3,
  /** Grid: the checkerboard's warning, then how long its tiles are out of the world. */
  gridWarn: 1.3,
  gridOut: 1.2,
  /** Split: at these health marks (one each), this many copies; it rises this high to watch. */
  splits: [27, 18, 9],
  copies: [4, 5, 6],
  splitTime: 1.1,
  rise: 3.2,
  copy: {
    radius: 0.75,
    speed: 22,
    drift: 3,
    aim: [0.8, 0.65, 0.5],
    shotSpeed: 11,
    shotDamage: 2,
    dashSpeed: 16,
    dashTime: 0.45,
  },
  /** Too slow: it copies one back this long after the last one you popped. */
  recopy: [7, 6, 5],
  /** The merge: it drops, the shockwave goes out (jump it), it's dazed this long. */
  mergeTime: 0.9,
  mergeDrop: 0.45,
  merged: [4.5, 4, 3.5],
  shockSpeed: 12,
  shockReach: 22,
  shockDamage: 3,
  /** The island: a tile shakes this often, for this long, then falls; never fewer than `keep` left. */
  crumbleEvery: [4, 3.4, 2.8],
  crumbleWarn: 1.4,
  keep: 24,
  /** A tile is this big (its middle to its edge). */
  tileHalf: 1.5,
  contactDamage: 4,
  dyingTime: 2.6,
  /** The cinematic: it renders in from `build[0]` to `build[1]`, looks at you, copies itself at
   *  `splitAt`, snaps back at `mergeAt`, settles; the last 1.5 s hand back. */
  cine: { end: 11.5, build: [1.2, 3.8], splitAt: 6, mergeAt: 8.6, settle: 9.2 },
};

/** The cull groups of the island's tiles: 'tile0', 'tile1'... (in the order of the boss spawn's arena points). */
export const TILE = 'tile';

export interface ClipTile {
  group: string;
  centre: Vec3;
  state: 'here' | 'shaking' | 'gone';
  /** Seconds of shaking left. */
  t: number;
  /** Which half of the checkerboard it's on. */
  parity: 0 | 1;
  /** The grid: seconds lit before it blinks out; seconds out of the world. */
  warn: number;
  out: number;
}

/** One of its copies (while it's split). */
export interface ClipCopy {
  pos: Vec3;
  alive: boolean;
  act: 'fly' | 'drift' | 'aim' | 'dash';
  /** Where it's flying or drifting to; which way it's streaking. */
  target: Vec3;
  dir: { x: number; z: number };
  t: number;
  /** How many things it's done (every third, low down, it streaks at you). */
  n: number;
  yaw: number;
  charge: number;
}

export interface ClipEcho {
  pos: Vec3;
  /** Seconds till it goes off. */
  t: number;
  popped: boolean;
}

export interface ClipShock {
  centre: Vec3;
  r: number;
  hit: boolean;
}

export interface ClipState {
  tiles: ClipTile[];
  /** Where it's drifting to (phasing), or streaking along (dashing). */
  target: Vec3;
  dashDir: { x: number; z: number };
  fired: number;
  crumbleT: number;
  /** The island's edges (all of it, the islets too), and its middle (on the floor: where it spawns). */
  min: { x: number; z: number };
  max: { x: number; z: number };
  home: Vec3;
  floorY: number;
  /** How many times it's split; its copies (this split's); till it copies one back. */
  splits: number;
  copies: ClipCopy[];
  recopyT: number;
  /** Where you've been (oldest first), and till the next sample. */
  trail: Vec3[];
  trailT: number;
  echoes: ClipEcho[];
  /** The grid: passes still to go. */
  gridLeft: number;
  shocks: ClipShock[];
  /** How long the stall it's in lasts. */
  stallFor: number;
  /** The first time: its intro's the cinematic. */
  cinematic: boolean;
}

export interface ClipOut {
  shots: EnemyShot[];
  /** Tiles that started shaking, and tiles that fell (their groups). */
  shake: string[];
  crumble: string[];
  /** The grid: tiles lit up, blinked out, back. */
  lit: string[];
  vanish: string[];
  back: string[];
  /** It flickered out; it came back; it streaked. */
  phased: boolean;
  surfaced: boolean;
  dashed: boolean;
  /** It split: from where, its copies to where. A copy came back. They slammed back together, here. */
  split: { from: Vec3; to: Vec3[] } | null;
  recopy: { from: Vec3; to: Vec3 } | null;
  merged: Vec3 | null;
  /** The echo laid down; markers going off (and whether you were on one). */
  echo: Vec3[] | null;
  pops: { at: Vec3; hit: boolean }[];
  /** The shockwave caught you. */
  shocked: boolean;
}

/** 0 above half health, 1 down to a quarter, 2 under. */
export const clipFury = (b: Boss) => (b.hp > CLIP.hp / 2 ? 0 : b.hp > CLIP.hp / 4 ? 1 : 2);
const pick = <T,>(b: Boss, three: readonly T[]) => three[clipFury(b)];

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function createClip(spawn: BossSpawn): ClipState {
  const h = CLIP.tileHalf;
  const xs = spawn.arena.map((p) => p.x), zs = spawn.arena.map((p) => p.z);
  const x0 = Math.min(...xs), z0 = Math.min(...zs);
  return {
    tiles: spawn.arena.map((p, i) => ({
      group: `${TILE}${i}`,
      centre: { ...p },
      state: 'here',
      t: 0,
      parity: ((Math.round((p.x - x0) / (2 * h)) + Math.round((p.z - z0) / (2 * h))) % 2) as 0 | 1,
      warn: 0,
      out: 0,
    })),
    target: { ...spawn.pos },
    dashDir: { x: 0, z: 1 },
    fired: 0,
    crumbleT: CLIP.crumbleEvery[0],
    min: { x: Math.min(...xs) - h + 0.8, z: Math.min(...zs) - h + 0.8 },
    max: { x: Math.max(...xs) + h - 0.8, z: Math.max(...zs) + h - 0.8 },
    home: { ...spawn.pos },
    floorY: spawn.pos.y,
    splits: 0,
    copies: [],
    recopyT: 0,
    trail: [],
    trailT: 0,
    echoes: [],
    gridLeft: 0,
    shocks: [],
    stallFor: CLIP.stall[0],
    cinematic: false,
  };
}

export const clipCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + CLIP.centreY, z: b.pos.z });
/** Solid: shots hit it. Flickered out, or up in its box while it's split, they go straight through. */
export const clipTangible = (b: Boss) =>
  b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'phase' && b.mode !== 'split' && b.mode !== 'merge' && b.mode !== 'dying' && b.mode !== 'dead';
/** Where a copy's hit (its middle). */
export const copyCentre = (k: ClipCopy): Vec3 => ({ x: k.pos.x, y: k.pos.y + CLIP.centreY, z: k.pos.z });
/** Copies still up. */
export const copiesLeft = (b: Boss) => b.clip?.copies.filter((k) => k.alive).length ?? 0;
/** The health it can't go below till it's split again (0: none). */
export const clipFloor = (b: Boss) => CLIP.splits[b.clip?.splits ?? 0] ?? 0;

/** A hit on it: how much of it takes (it won't go below its next split till it's split). */
export function clipHurt(b: Boss, dmg: number): number {
  return Math.max(0, Math.min(dmg, b.hp - clipFloor(b)));
}

function bodyTouches(at: Vec3, box: Box, r: number): boolean {
  const cx = Math.max(box.min.x, Math.min(at.x, box.max.x));
  const cz = Math.max(box.min.z, Math.min(at.z, box.max.z));
  return box.min.y < at.y + CLIP.height && box.max.y > at.y && Math.hypot(cx - at.x, cz - at.z) < r;
}

export function clipTouches(b: Boss, box: Box): boolean {
  if (b.clip?.copies.some((k) => k.alive && k.act !== 'fly' && bodyTouches(k.pos, box, 0.7))) return true;
  return clipTangible(b) && bodyTouches(b.pos, box, 0.8);
}

/** Is this point over the island (inside its edges)? Where the fight starts. */
export function onIsland(b: Boss, p: Vec3): boolean {
  const c = b.clip!;
  const h = CLIP.tileHalf;
  return c.tiles.some((t) => t.state !== 'gone' && Math.abs(p.x - t.centre.x) <= h && Math.abs(p.z - t.centre.z) <= h && Math.abs(p.y - t.centre.y) < 3);
}

const standing = (c: ClipState) => c.tiles.filter((t) => t.state !== 'gone');

/** A point kept over the island: inside its edges, and over a tile still there (the nearest, if it's over a gap). */
function keepIn(c: ClipState, p: Vec3): Vec3 {
  const q = { x: Math.max(c.min.x, Math.min(c.max.x, p.x)), y: c.floorY, z: Math.max(c.min.z, Math.min(c.max.z, p.z)) };
  const h = CLIP.tileHalf, m = h - 0.4;
  let best: ClipTile | null = null, d = Infinity;
  for (const t of c.tiles) {
    if (t.state === 'gone') continue;
    if (Math.abs(q.x - t.centre.x) <= h && Math.abs(q.z - t.centre.z) <= h) return q;
    const k = Math.hypot(q.x - t.centre.x, q.z - t.centre.z);
    if (k < d) {
      d = k;
      best = t;
    }
  }
  if (!best) return q;
  return { x: Math.max(best.centre.x - m, Math.min(best.centre.x + m, q.x)), y: c.floorY, z: Math.max(best.centre.z - m, Math.min(best.centre.z + m, q.z)) };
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

/** Where its copies go: spread over the island, away from you (each as far from the others as it can). */
function copySpots(c: ClipState, n: number, feet: Vec3, rng: () => number): Vec3[] {
  const pool = standing(c).filter((t) => Math.hypot(t.centre.x - feet.x, t.centre.z - feet.z) > 4);
  const tiles = pool.length >= n ? pool : standing(c);
  const out: Vec3[] = [];
  const start = tiles[Math.floor(rng() * tiles.length)];
  if (start) out.push({ x: start.centre.x, y: c.floorY, z: start.centre.z });
  while (out.length < n && tiles.length) {
    let best = tiles[0], far = -1;
    for (const t of tiles) {
      const d = Math.min(...out.map((p) => Math.hypot(p.x - t.centre.x, p.z - t.centre.z)));
      if (d > far) {
        far = d;
        best = t;
      }
    }
    out.push({ x: best.centre.x, y: c.floorY, z: best.centre.z });
  }
  return out;
}

/** The next tile to go: from the outside in, a ring at a time, never the one you're on. */
function nextToFall(c: ClipState, feet: Vec3, rng: () => number): ClipTile | null {
  const here = c.tiles.filter((t) => t.state === 'here');
  if (here.length <= CLIP.keep) return null;
  const mid = c.home; // (the islets are the outermost: they go first)
  const ring = (t: ClipTile) => Math.round(Math.max(Math.abs(t.centre.x - mid.x), Math.abs(t.centre.z - mid.z)) / (CLIP.tileHalf * 2));
  const free = here.filter((t) => t.warn <= 0 && t.out <= 0 && Math.hypot(t.centre.x - feet.x, t.centre.z - feet.z) > CLIP.tileHalf * 1.8);
  const outer = Math.max(-1, ...free.map(ring));
  const pool = free.filter((t) => ring(t) === outer);
  return pool[Math.floor(rng() * pool.length)] ?? null;
}

function shotAt(from: Vec3, chest: Vec3, rng: () => number, speed: number, damage: number, phase: boolean): EnemyShot {
  // A little scatter: it's a glitch, not a marksman
  const aim = { x: chest.x + (rng() - 0.5) * 0.8, y: chest.y + (rng() - 0.5) * 0.4, z: chest.z + (rng() - 0.5) * 0.8 };
  const dx = aim.x - from.x, dy = aim.y - from.y, dz = aim.z - from.z;
  const l = Math.hypot(dx, dy, dz) || 1;
  const s: EnemyShot = { pos: { ...from }, vel: { x: (dx / l) * speed, y: (dy / l) * speed, z: (dz / l) * speed }, life: ENEMY_SHOT.life, look: 'glitch', damage };
  if (phase) s.phase = true;
  return s;
}

function chooseNext(b: Boss, rng: () => number): void {
  const f = clipFury(b);
  const pool = (['phase', 'burst', 'dash', 'phase', 'echo', ...(f >= 1 ? ['grid', 'burst'] : []), ...(f >= 2 ? ['grid', 'echo'] : [])] as BossMode[]).filter((m) => m !== b.last);
  setMode(b, pool[Math.floor(rng() * pool.length)]);
  b.clip!.fired = 0;
}

/** Time to split (it's down to its next mark). */
const splitDue = (b: Boss) => b.clip!.splits < CLIP.splits.length && b.hp <= CLIP.splits[b.clip!.splits];

function startSplit(b: Boss, ctx: BossContext, out: ClipOut): void {
  const c = b.clip!;
  const n = CLIP.copies[c.splits] ?? CLIP.copies[CLIP.copies.length - 1];
  c.splits++;
  const spots = copySpots(c, n, ctx.feet, ctx.rng);
  c.copies = spots.map((to) => ({ pos: { ...b.pos }, alive: true, act: 'fly', target: to, dir: { x: 0, z: 1 }, t: 0, n: 0, yaw: b.yaw, charge: 0 }));
  c.recopyT = pick(b, CLIP.recopy);
  b.charge = 0;
  setMode(b, 'split');
  out.split = { from: clipCentre(b), to: spots };
}

/** A shot or a cut caught one of its copies: one's enough. */
export function popCopy(b: Boss, k: ClipCopy): boolean {
  const c = b.clip;
  if (!c || !k.alive || b.mode !== 'split') return false;
  k.alive = false;
  c.recopyT = pick(b, CLIP.recopy);
  return true;
}

function stepCopies(b: Boss, dt: number, ctx: BossContext, out: ClipOut): void {
  const c = b.clip!;
  const K = CLIP.copy;
  const f = clipFury(b);
  for (const k of c.copies) {
    if (!k.alive) continue;
    k.t += dt;
    const face = () => {
      k.yaw = Math.atan2(-(ctx.feet.x - k.pos.x), -(ctx.feet.z - k.pos.z));
    };
    const toward = (speed: number) => {
      const dx = k.target.x - k.pos.x, dz = k.target.z - k.pos.z, d = Math.hypot(dx, dz);
      const s = speed * dt;
      if (d > s) {
        k.pos.x += (dx / d) * s;
        k.pos.z += (dz / d) * s;
      } else k.pos = { ...k.target };
      return d <= s;
    };
    switch (k.act) {
      case 'fly':
        face();
        if (toward(K.speed)) {
          k.act = 'drift';
          k.t = -ctx.rng() * 0.8; // they don't all fire at once
          k.target = keepIn(c, { x: k.pos.x + (ctx.rng() - 0.5) * 5, y: 0, z: k.pos.z + (ctx.rng() - 0.5) * 5 });
        }
        break;
      case 'drift':
        face();
        toward(K.drift);
        if (k.t >= 1.4) {
          k.n++;
          k.act = f >= 1 && k.n % 3 === 0 ? 'dash' : 'aim';
          k.t = 0;
        }
        break;
      case 'aim': {
        face();
        const aim = K.aim[f];
        k.charge = Math.min(1, k.t / aim);
        if (k.t >= aim) {
          out.shots.push(shotAt(copyCentre(k), ctx.chest, ctx.rng, K.shotSpeed, K.shotDamage, false));
          k.charge = 0;
          k.act = 'drift';
          k.t = 0;
          k.target = keepIn(c, { x: k.pos.x + (ctx.rng() - 0.5) * 6, y: 0, z: k.pos.z + (ctx.rng() - 0.5) * 6 });
        }
        break;
      }
      case 'dash': {
        const wind = 0.6;
        if (k.t < wind) {
          face();
          k.charge = k.t / wind;
          const dx = ctx.feet.x - k.pos.x, dz = ctx.feet.z - k.pos.z, d = Math.hypot(dx, dz) || 1;
          k.dir = { x: dx / d, z: dz / d };
          break;
        }
        k.charge = 0;
        k.pos = keepIn(c, { x: k.pos.x + k.dir.x * K.dashSpeed * dt, y: 0, z: k.pos.z + k.dir.z * K.dashSpeed * dt });
        if (k.t >= wind + K.dashTime) {
          k.act = 'drift';
          k.t = 0;
          k.target = { ...k.pos };
        }
        break;
      }
    }
  }
}

/** Where the merge's shockwave catches you: on the floor (jump it), at its front. */
const shockHits = (s: ClipShock, feet: Vec3) => !s.hit && Math.abs(Math.hypot(feet.x - s.centre.x, feet.z - s.centre.z) - s.r) < 0.6 && feet.y - s.centre.y < 0.6;

/** The cinematic's run (the intro, the first time): it stands at home, faces you, and renders in. */
function cinematic(b: Boss, ctx: BossContext): void {
  const c = b.clip!;
  b.pos = { ...c.home };
  b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  const [from, to] = CLIP.cine.build;
  b.fade = Math.max(0, Math.min(1, (b.t - from) / (to - from)));
  b.introFill = Math.max(0, Math.min(1, (b.t - CLIP.cine.settle) / (CLIP.cine.end - 1.5 - CLIP.cine.settle)));
  if (b.t >= CLIP.cine.end) {
    c.cinematic = false;
    setMode(b, 'idle');
  }
}

export function stepClip(b: Boss, dt: number, ctx: BossContext): ClipOut {
  const c = b.clip!;
  const out: ClipOut = { shots: [], shake: [], crumble: [], lit: [], vanish: [], back: [], phased: false, surfaced: false, dashed: false, split: null, recopy: null, merged: null, echo: null, pops: [], shocked: false };
  const facePlayer = () => {
    b.yaw = Math.atan2(-(ctx.feet.x - b.pos.x), -(ctx.feet.z - b.pos.z));
  };
  const fighting = b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';

  // The island crumbles while the fight's on; the grid's tiles blink out and back
  for (const t of c.tiles) {
    if (t.state === 'shaking') {
      t.t -= dt;
      if (t.t <= 0) {
        t.state = 'gone';
        out.crumble.push(t.group);
      }
    }
    if (t.warn > 0) {
      t.warn -= dt;
      if (t.warn <= 0) {
        t.warn = 0;
        t.out = CLIP.gridOut;
        out.vanish.push(t.group);
      }
    } else if (t.out > 0) {
      t.out -= dt;
      if (t.out <= 0) {
        t.out = 0;
        if (t.state !== 'gone') out.back.push(t.group);
      }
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
    // Where you've been (for the echo)
    c.trailT -= dt;
    if (c.trailT <= 0) {
      c.trailT = CLIP.trailEvery;
      c.trail.push({ ...ctx.feet });
      if (c.trail.length > CLIP.trailKeep) c.trail.shift();
    }
  }
  // The echo's markers going off
  for (const e of c.echoes) {
    if (e.popped) continue;
    e.t -= dt;
    if (e.t <= 0) {
      e.popped = true;
      const hit = Math.hypot(ctx.feet.x - e.pos.x, ctx.feet.z - e.pos.z) < CLIP.echoRadius && Math.abs(ctx.feet.y - e.pos.y) < 1.2;
      out.pops.push({ at: { ...e.pos }, hit });
    }
  }
  c.echoes = c.echoes.filter((e) => !e.popped);
  // The shockwave
  for (const s of c.shocks) {
    s.r += CLIP.shockSpeed * dt;
    if (shockHits(s, ctx.feet)) {
      s.hit = true;
      out.shocked = true;
    }
  }
  c.shocks = c.shocks.filter((s) => s.r < CLIP.shockReach);

  switch (b.mode) {
    case 'dormant':
    case 'dead':
      b.fade = 0;
      break;
    case 'intro':
      if (c.cinematic) {
        cinematic(b, ctx);
        break;
      }
      facePlayer();
      b.fade = Math.min(1, b.t / 0.8);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (CLIP.introTime - 0.4)));
      if (b.t >= CLIP.introTime) setMode(b, 'idle');
      break;
    case 'idle':
      facePlayer();
      b.fade = Math.min(1, b.fade + dt * 4);
      b.charge = Math.max(0, b.charge - dt * 3);
      if (splitDue(b)) startSplit(b, ctx, out);
      else if (b.t >= pick(b, CLIP.idleTime)) {
        chooseNext(b, ctx.rng);
        const m = b.mode as BossMode;
        if (m === 'phase') {
          c.target = phaseTarget(b, ctx.feet, ctx.rng);
          out.phased = true;
        }
        if (m === 'grid') {
          c.gridLeft = clipFury(b) >= 2 ? 2 : 1;
          c.fired = ctx.rng() < 0.5 ? 0 : 1; // which half goes first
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
        out.shots.push(shotAt(clipCentre(b), ctx.chest, ctx.rng, CLIP.burstSpeed, CLIP.burstDamage, true));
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
      if (b.t >= wind + CLIP.dashTime || stopped) {
        c.stallFor = pick(b, CLIP.stall);
        setMode(b, 'dazed');
      }
      break;
    }
    case 'echo': {
      // It plays back your last few seconds: markers down your path, going off oldest first
      facePlayer();
      b.fade = Math.min(1, b.fade + dt * 4);
      if (b.t < CLIP.echoWind) {
        b.charge = b.t / CLIP.echoWind;
        break;
      }
      if (b.t - dt < CLIP.echoWind) {
        b.charge = 0;
        const n = pick(b, CLIP.echoCount);
        const path = c.trail.slice(-n);
        c.echoes = path.map((p, i) => ({ pos: { ...p }, t: CLIP.echoWarn + i * CLIP.echoGap, popped: false }));
        out.echo = path.map((p) => ({ ...p }));
      }
      if (!c.echoes.length) setMode(b, 'idle');
      break;
    }
    case 'grid': {
      // A checkerboard of the island blinks out of the world (both halves in turn, low down)
      facePlayer();
      b.fade = Math.min(1, b.fade + dt * 4);
      const busy = c.tiles.some((t) => t.warn > 0 || t.out > 0);
      const light = (parity: number) => {
        for (const t of c.tiles) {
          if (t.state === 'here' && t.warn <= 0 && t.out <= 0 && t.parity === parity) {
            t.warn = CLIP.gridWarn;
            out.lit.push(t.group);
          }
        }
        c.gridLeft--;
      };
      if (!busy) {
        if (c.gridLeft > 0) {
          light(c.fired);
          b.charge = 1;
        } else {
          b.charge = 0;
          setMode(b, 'idle');
        }
      } else if (c.gridLeft > 0 && !c.tiles.some((t) => t.warn > 0) && c.tiles.some((t) => t.out > 0 && t.out < CLIP.gridOut * 0.35)) {
        // Low down: the other half lights up as the first comes back
        c.fired = 1 - c.fired;
        light(c.fired);
      }
      break;
    }
    case 'dazed':
      // Stalled: glitching in place, wide open (cut short if it's due to split)
      b.charge = 0;
      if (splitDue(b)) startSplit(b, ctx, out);
      else if (b.t >= c.stallFor) setMode(b, 'idle');
      break;
    case 'split': {
      // Up in its box, watching its copies fight
      const up = { x: c.home.x, y: c.floorY + CLIP.rise, z: c.home.z };
      const k = Math.min(1, dt * 4);
      b.pos = { x: b.pos.x + (up.x - b.pos.x) * k, y: b.pos.y + (up.y - b.pos.y) * k, z: b.pos.z + (up.z - b.pos.z) * k };
      facePlayer();
      b.fade = 1;
      stepCopies(b, dt, ctx, out);
      if (!c.copies.some((q) => q.alive)) {
        setMode(b, 'merge');
        break;
      }
      // Too slow: it copies one back
      c.recopyT -= dt;
      if (c.recopyT <= 0) {
        c.recopyT = pick(b, CLIP.recopy);
        const gone = c.copies.find((q) => !q.alive);
        if (gone) {
          const to = copySpots(c, 1, ctx.feet, ctx.rng)[0] ?? { ...c.home };
          Object.assign(gone, { pos: clipCentre(b), alive: true, act: 'fly', target: to, t: 0, charge: 0 });
          gone.pos.y = c.floorY;
          out.recopy = { from: clipCentre(b), to };
        }
      }
      break;
    }
    case 'merge':
      // They slam back together: down it comes, a shockwave off the floor, and it's dazed
      if (b.t < CLIP.mergeDrop) {
        const k = b.t / CLIP.mergeDrop;
        b.pos.y = c.floorY + CLIP.rise * (1 - k * k);
      } else if (b.t - dt < CLIP.mergeDrop) {
        b.pos.y = c.floorY;
        out.merged = { ...b.pos };
        c.shocks.push({ centre: { ...b.pos }, r: 0.5, hit: false });
        c.copies = [];
      }
      if (b.t >= CLIP.mergeTime) {
        c.stallFor = pick(b, CLIP.merged);
        setMode(b, 'dazed');
      }
      break;
    case 'dying':
      b.charge = 0;
      c.copies = [];
      c.echoes = [];
      if (b.pos.y > c.floorY) b.pos.y = Math.max(c.floorY, b.pos.y - dt * 6);
      if (b.t >= CLIP.dyingTime) setMode(b, 'dead');
      break;
    default:
      setMode(b, 'idle');
  }
  return out;
}
