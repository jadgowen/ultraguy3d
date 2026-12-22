// CLIP (Mission 7), at the edge of the world: a sliver of a thing made of slices that don't line up, "a little bit
// outside everything". It never stands in your world if it can help it: it keeps to the far side of a sheet
// (src/game/sheets.ts), where nothing's drawn and nothing you fire can touch it. So bring the world to it.
//  Act 1, NEAR PLANE: one sheet across the island, creeping over the world toward you. Shoot its handle and shove it
//    back. Push it over CLIP and there it is, drawn: solid, stuck, open. Let the sheet get all the way to you and
//    you're wiped. It heaves on the sheet (you can see it haul: enough hits on the handle and it fumbles), fires
//    through anything, plays back where you've been, and streaks through at you (and then it is in your world: hit it).
//  Act 2, COPY, PASTE: two sheets, closing in from both sides, copies of it behind them, itself behind one. Hold one off
//    while you shove the other; whatever the world's pushed over is deleted, unless it's the real one.
//  Then it slams the lot in on you, and you come out of it with a piece of it in your hand: the CLIP DASH.
//  Act 3, WALLS: it boxes itself in a glitch cage and sends whole walls of glitch over the island, too high to jump. Dash
//    through them (in the air, slide): they're off its own cage, and each you go through is a lock off it. No locks left,
//    dash through the cage: in there with it, it's got nowhere to be but here.
//  Act 4, OUT OF BOUNDS: the edge comes on again. It runs, pasting scraps of the world ahead of it, and leaving walls behind
//    it. After it! At the last scrap there is, it shuts itself in its cage. Dash in, and that's the end of it.
// Pure: no rendering.
import type { Boss, BossContext, BossMode, BossSpawn } from './boss';
import type { Box, Vec3 } from './collision';
import { ENEMY_SHOT, type EnemyShot } from './enemies';
import { type Sheet, chase, createSheet, drawnSide, moveHandle } from './sheets';

export const CLIP = {
  hp: 80,
  /** The least health it can get to in each act (the last act ends in its cage, not by a shot). */
  floors: [56, 34, 15, 2],
  centreY: 1.2,
  radius: 0.95,
  height: 2.4,
  introTime: 2.4,
  /** The island: from its middle to its edge; how far out along the sheet's axis it keeps. */
  half: 13,
  keep: 10.4,
  drift: 3.4,
  /** Between its moves, by act. */
  idleTime: [1.5, 1.7, 1.6, 1.4],
  /** The sheets: how fast they creep on you (acts 1 and 2); how far a bolt on the handle shoves one. */
  creep: [1.45, 1.05],
  creepUp: 0.12,
  shove: 0.4,
  /** Wiped: it's this near your end of the island (act 1), or the two are this near each other (act 2). */
  end: 1.6,
  shut: 2.6,
  wipeDamage: 6,
  /** Pushed over it: this long, solid and stuck. */
  open: [5.4, 5.2, 4.2],
  /** Off to its new side. */
  phaseTime: 1.15,
  /** Heaving on the sheet: how long it hauls, how far that brings it, how many hits make it fumble (how long for). */
  heave: { wind: 1, pull: 4.4, fumble: 7, dazed: 0.9 },
  burst: { wind: 0.65, count: [4, 5, 4, 3], every: 0.16, speed: 12, damage: 3 },
  dash: { wind: 0.85, speed: 21, damage: 4 },
  echo: { wind: 0.5, count: 15, warn: 0.95, gap: 0.11, radius: 1.3, damage: 3, every: 0.15, keep: 22 },
  /** Its copies (behind each sheet): how they fire. */
  copies: 3,
  copy: { radius: 0.8, drift: 2.2, aim: 0.8, every: [2.2, 4.4], speed: 10, damage: 2 },
  /** It all slams in on you, and you get a piece of it. */
  tear: { time: 4.6, shut: 1.3, gift: 2.3, gap: 3.6 },
  cage: { half: 1.9, high: 4.2, spots: 7.2, locks: [1, 2] },
  wall: { every: [2.9, 2.3], warn: 0.8, speed: 7.5, high: 7, thick: 0.45, damage: 4, most: 3 },
  /** The chase: how far ahead of you it keeps, how fast it can go, how it fires back; the edge behind you. */
  run: { wait: 2.2, ahead: 10.5, speed: 12, every: 2.1, edge: 6.2, lead: 11, grace: 1.3 },
  contactDamage: 4,
  dyingTime: 5.4,
  /** The cinematic: it renders in from `build[0]` to `build[1]`, looks at you, copies itself at `splitAt`, snaps back at
   *  `mergeAt`, and brings the sheet down across the island at `settle`; the last 1.5 s hand back. */
  cine: { end: 11.5, build: [1.2, 3.8], splitAt: 6, mergeAt: 8.6, settle: 9.2 },
};

/** The groups of the last run's scraps ('lastrun0'...): hidden till it pastes them. */
export const LAST = 'lastrun';
/** The scraps it pastes to run on, north off the island (from its middle): from and to, their middle across, walls across them. */
export const RUN: { z0: number; z1: number; x: number; walls: number[] }[] = [
  { z0: -15.5, z1: -25, x: 0, walls: [] },
  { z0: -28.5, z1: -40, x: 2.5, walls: [-34.5] },
  { z0: -43.5, z1: -51, x: -2.5, walls: [] },
  { z0: -54.5, z1: -67, x: 0, walls: [-61] },
  { z0: -73, z1: -81, x: 2, walls: [] },
  { z0: -84.5, z1: -101, x: 0, walls: [-90, -95.5] },
  { z0: -105, z1: -118, x: 0, walls: [] },
];
export const RUN_HALF = 3.8;
/** Its last cage, on the last of them; and where the edge stops. */
export const LAST_CAGE = -112;
export const LAST_EDGE = -103;

/** One of its copies, out in the undrawn. */
export interface ClipCopy {
  pos: Vec3;
  /** Which sheet it's behind. */
  side: 0 | 1;
  target: number;
  /** Till it aims; its aim (0..1). */
  t: number;
  charge: number;
  yaw: number;
  alive: boolean;
}
export interface ClipEcho { pos: Vec3; t: number }
/** A wall of glitch crossing the island. */
export interface ClipWallRun { axis: 'x' | 'z'; dir: 1 | -1; at: number; t: number; hit: boolean; passed: boolean }

export type ClipWhat =
  | 'round' | 'caught' | 'wiped' | 'heave' | 'heaved' | 'fumble' | 'flicker' | 'streak' | 'echo' | 'copies' | 'deleted'
  | 'tear' | 'shut' | 'gift' | 'free' | 'cage' | 'unlock' | 'breach' | 'wall' | 'wallHit' | 'wallThrough' | 'run' | 'paste' | 'corner' | 'split' | 'merge' | 'sheet';

export interface ClipState {
  act: 0 | 1 | 2 | 3 | 4;
  centre: Vec3;
  floorY: number;
  home: Vec3;
  sheets: [Sheet, Sheet];
  axis: 'x' | 'z';
  /** Which sheet it's behind. */
  side: 0 | 1;
  /** Rounds this act (each comes on a bit quicker). */
  round: number;
  target: Vec3;
  copies: ClipCopy[];
  dir: { x: number; z: number };
  struck: boolean;
  fired: number;
  /** Hits on the handle while it's heaving. */
  hits: number;
  trail: Vec3[];
  trailT: number;
  echoes: ClipEcho[];
  walls: ClipWallRun[];
  wallT: number;
  wallN: number;
  cage: Vec3 | null;
  /** Its cage's locks: each wall it throws that you go through takes one off; none left, and the dash gets you in. */
  locks: number;
  /** The dash is yours (it stays yours on another go). */
  gifted: boolean;
  /** The last run: scraps pasted so far, the furthest you've stood on. */
  pasted: number;
  reached: number;
  runT: number;
  cinematic: boolean;
}

export interface ClipOut {
  shots: EnemyShot[];
  events: { what: ClipWhat; at: Vec3 }[];
  /** This much damage to you, from here. */
  hurt: { damage: number; from: Vec3 | null }[];
  /** Echo markers just laid. */
  pops: Vec3[];
  gift: boolean;
  paste: number[];
  run: boolean;
}

export const clipFloor = (b: Boss): number => CLIP.floors[Math.max(0, (b.clip?.act || 1) - 1)];
export const clipCentre = (b: Boss): Vec3 => ({ x: b.pos.x, y: b.pos.y + CLIP.centreY, z: b.pos.z });
export const copyCentre = (k: ClipCopy): Vec3 => ({ x: k.pos.x, y: k.pos.y + CLIP.centreY, z: k.pos.z });
const fightOn = (b: Boss) => b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead';

function setMode(b: Boss, mode: BossMode): void {
  if (mode !== 'idle') b.last = mode;
  b.mode = mode;
  b.t = 0;
}

export function createClip(spawn: BossSpawn): ClipState {
  const c = spawn.pos, h = CLIP.half;
  const area = { min: { x: c.x - h, y: c.y, z: c.z - h }, max: { x: c.x + h, y: c.y + 7, z: c.z + h } };
  const sheet = (id: string, sign: 1 | -1) => createSheet({ id, axis: 'z', sign, from: c.z, to: c.z, push: { step: CLIP.shove, back: 0 }, area }, false);
  return {
    act: 0, centre: { ...c }, floorY: c.y, home: { ...c }, sheets: [sheet('near', 1), sheet('far', -1)], axis: 'z', side: 0, round: 0, target: { ...c },
    copies: [], dir: { x: 0, z: 1 }, struck: false, fired: 0, hits: 0, trail: [], trailT: 0, echoes: [], walls: [], wallT: 2, wallN: 0, cage: null, locks: 0, gifted: false,
    pasted: 0, reached: -1, runT: 0, cinematic: false,
  };
}

/** Is this point in the drawn world (as far as its sheets go)? */
export const clipDrawn = (b: Boss, p: Vec3): boolean => b.clip!.sheets.every((s) => drawnSide(s, p));
/** Can it be hit: it's here, and it's drawn. */
export const clipTangible = (b: Boss): boolean => fightOn(b) && b.mode !== 'phase' && b.mode !== 'split' && b.mode !== 'tear' && b.mode !== 'bolt' && clipDrawn(b, b.pos);
export const clipHurt = (b: Boss, dmg: number): number => Math.max(0, Math.min(dmg, b.hp - clipFloor(b)));
/** Its handles are there to be shot. */
export const handleLive = (b: Boss, i: 0 | 1): boolean => fightOn(b) && b.clip!.sheets[i].on && (b.clip!.act === 1 || b.clip!.act === 2) && b.mode !== 'dazed' && b.mode !== 'phase' && b.mode !== 'split';

export function clipTouches(b: Boss, box: Box): boolean {
  if (b.mode !== 'dash' || b.t < CLIP.dash.wind) return false;
  const p = b.pos, cx = Math.max(box.min.x, Math.min(p.x, box.max.x)), cz = Math.max(box.min.z, Math.min(p.z, box.max.z));
  return box.min.y < p.y + CLIP.height && box.max.y > p.y && Math.hypot(cx - p.x, cz - p.z) < 0.9;
}

/** Over the island: where the fight starts. */
export function onIsland(b: Boss, p: Vec3): boolean {
  const c = b.clip!, h = CLIP.half - 1;
  return Math.abs(p.x - c.centre.x) < h && Math.abs(p.z - c.centre.z) < h && Math.abs(p.y - c.floorY) < 3;
}

/** The glitch cage it's in, as something solid (the Clip Dash goes through it). */
export function cageBox(b: Boss): (Box & { kind: 'wall'; glitch: boolean }) | null {
  const k = b.clip?.cage;
  if (!k || b.mode === 'dying' || b.mode === 'dead') return null;
  const h = CLIP.cage.half;
  return { kind: 'wall', glitch: b.clip!.locks === 0, min: { x: k.x - h, y: k.y, z: k.z - h }, max: { x: k.x + h, y: k.y + CLIP.cage.high, z: k.z + h } };
}

/** A hit on a handle: that sheet's shoved toward it (away from the world you're in). */
export function shoveClip(b: Boss, i: 0 | 1, damage: number): boolean {
  const c = b.clip!, s = c.sheets[i];
  if (!handleLive(b, i)) return false;
  s.goal -= s.sign * CLIP.shove * Math.min(8, damage / 0.5);
  s.hit = 1;
  if (b.mode === 'heave' && i === c.side) c.hits += Math.min(8, damage / 0.5);
  return true;
}

/** Where to put you if you've fallen: on the island, well inside what's drawn; or, on the last run, the last scrap you stood on. */
export function clipReturn(b: Boss): Vec3 {
  const c = b.clip!;
  if (c.act === 4) {
    const r = RUN[Math.max(0, c.reached)], back = c.reached < 0;
    return { x: c.centre.x + (back ? 0 : r.x), y: c.floorY, z: c.centre.z + (back ? -CLIP.half + 3 : r.z0 - 1.6) };
  }
  const a = c.axis, p = { x: c.centre.x, y: c.floorY, z: c.centre.z };
  const on = c.sheets.filter((s) => s.on);
  if (on.length === 2) p[a] = (on[0].at + on[1].at) / 2;
  else if (on.length === 1) { const end = c.centre[a] + on[0].sign * (CLIP.half - 1.2); p[a] = (on[0].at + end) / 2; }
  return p;
}

const pickOf = <T,>(b: Boss, four: readonly T[]): T => four[Math.min(four.length - 1, Math.max(0, b.clip!.act - 1))];

function face(b: Boss, to: Vec3): void {
  b.yaw = Math.atan2(-(to.x - b.pos.x), -(to.z - b.pos.z));
}

function shotAt(from: Vec3, chest: Vec3, rng: () => number, speed: number, damage: number, phase: boolean): EnemyShot {
  // A little scatter: it's a glitch, not a marksman
  const aim = { x: chest.x + (rng() - 0.5) * 0.8, y: chest.y + (rng() - 0.5) * 0.4, z: chest.z + (rng() - 0.5) * 0.8 };
  const dx = aim.x - from.x, dy = aim.y - from.y, dz = aim.z - from.z, l = Math.hypot(dx, dy, dz) || 1;
  const s: EnemyShot = { pos: { ...from }, vel: { x: (dx / l) * speed, y: (dy / l) * speed, z: (dz / l) * speed }, life: ENEMY_SHOT.life, look: 'glitch', damage };
  if (phase) s.phase = true;
  return s;
}

/** A new round: the sheet (or both) across the island the other way about, you on the drawn side; it flickers off behind one. */
function newRound(b: Boss, ctx: BossContext, out: ClipOut): void {
  const c = b.clip!, a = (c.axis = c.axis === 'z' ? 'x' : 'z'), q = c.centre[a], you = ctx.feet[a] - q;
  c.round++;
  const [one, two] = c.sheets;
  if (c.act === 1) {
    one.axis = a;
    one.sign = you >= 0 ? 1 : -1;
    one.on = true;
    one.at = one.goal = q - one.sign * 2;
    two.on = false;
    c.side = 0;
  } else {
    one.axis = two.axis = a;
    one.sign = 1; two.sign = -1;
    one.on = two.on = true;
    one.at = one.goal = q + Math.max(-11, Math.min(-6, you - 3));
    two.at = two.goal = q + Math.min(11, Math.max(6, you + 3));
    c.side = ctx.rng() < 0.5 ? 0 : 1;
    c.copies = [0, 1].flatMap((side) => Array.from({ length: CLIP.copies }, (_, i): ClipCopy => {
      const s = c.sheets[side], x = a === 'z' ? 'x' : 'z', pos = { x: c.centre.x, y: c.floorY, z: c.centre.z };
      pos[a] = q - s.sign * (11 - i * 1.7);
      pos[x] = c.centre[x] + ((i + 0.5) / CLIP.copies - 0.5) * 20 + (ctx.rng() - 0.5) * 3;
      return { pos, side: side as 0 | 1, target: pos[x], t: 1.5 + ctx.rng() * 3, charge: 0, yaw: 0, alive: true };
    }));
    out.events.push({ what: 'copies', at: clipCentre(b) });
  }
  const s = c.sheets[c.side], x = a === 'z' ? 'x' : 'z';
  c.target = { x: c.centre.x, y: c.floorY, z: c.centre.z };
  c.target[a] = q - s.sign * CLIP.keep;
  c.target[x] = c.centre[x] + (ctx.rng() - 0.5) * 12;
  c.fired = 0;
  b.charge = 0;
  setMode(b, 'phase');
  out.events.push({ what: 'round', at: { ...ctx.feet } });
}

/** The sheets creep on, and go where they're shoved; are you wiped? Is it caught? */
function stepSheets(b: Boss, dt: number, ctx: BossContext, out: ClipOut, time: number): void {
  const c = b.clip!, H = CLIP.half, held = b.mode === 'dazed' || b.mode === 'phase' || b.mode === 'tear' || c.act > 2;
  c.sheets.forEach((s, i) => {
    s.hit = Math.max(0, s.hit - dt * 4);
    if (!s.on) return;
    const q = c.centre[s.axis];
    if (!held) s.goal += s.sign * (CLIP.creep[c.act - 1] + CLIP.creepUp * Math.min(4, c.round - 1)) * dt;
    s.goal = Math.max(q - H - 0.6, Math.min(q + H + 0.6, s.goal));
    chase(s, dt);
    moveHandle(s, dt, time + i * 2, ctx.feet);
  });
  if (held || c.act === 0) return;
  // Copies the world's been pushed over: gone
  for (const k of c.copies) if (k.alive && drawnSide(c.sheets[k.side], k.pos)) {
    k.alive = false;
    out.events.push({ what: 'deleted', at: { ...k.pos, y: k.pos.y + CLIP.centreY } });
  }
  const s = c.sheets[c.side];
  if (b.mode !== 'dash' && drawnSide(s, b.pos)) {
    // It's in the world. It's really in it
    b.charge = 0;
    setMode(b, 'dazed');
    out.events.push({ what: 'caught', at: clipCentre(b) });
    return;
  }
  const lost = c.act === 1 ? (c.centre[s.axis] + s.sign * (H - CLIP.end) - s.at) * s.sign <= 0 : c.sheets[1].at - c.sheets[0].at < CLIP.shut;
  if (lost) {
    out.hurt.push({ damage: CLIP.wipeDamage, from: null });
    out.events.push({ what: 'wiped', at: { ...ctx.feet, y: ctx.feet.y + 1 } });
    newRound(b, ctx, out);
  }
}

function stepCopies(b: Boss, dt: number, ctx: BossContext, out: ClipOut): void {
  const c = b.clip!, K = CLIP.copy, x = c.axis === 'z' ? 'x' : 'z';
  for (const k of c.copies) {
    if (!k.alive) continue;
    k.yaw = Math.atan2(-(ctx.feet.x - k.pos.x), -(ctx.feet.z - k.pos.z));
    const d = k.target - k.pos[x];
    if (Math.abs(d) < 0.2) k.target = c.centre[x] + (ctx.rng() - 0.5) * 21;
    else k.pos[x] += Math.sign(d) * Math.min(Math.abs(d), K.drift * dt);
    k.t -= dt;
    k.charge = Math.max(0, Math.min(1, 1 - k.t / K.aim));
    if (k.t <= 0) {
      k.t = K.every[0] + ctx.rng() * (K.every[1] - K.every[0]);
      out.shots.push(shotAt(copyCentre(k), ctx.chest, ctx.rng, K.speed, K.damage, false));
    }
  }
}

/** The walls of glitch: a moment at the island's edge, then over it. In the way and not dashing: hurt. */
function stepWalls(b: Boss, dt: number, ctx: BossContext, out: ClipOut): void {
  const c = b.clip!, W = CLIP.wall, H = CLIP.half;
  for (const w of c.walls) {
    w.t += dt;
    if (w.t < W.warn) continue;
    const was = w.at;
    w.at += w.dir * W.speed * dt;
    const p = ctx.feet[w.axis];
    if (!w.hit && !w.passed && (p - was) * w.dir > -W.thick - 0.35 && (p - w.at) * w.dir < W.thick + 0.3 && ctx.feet.y < c.floorY + W.high) {
      if (ctx.ghost) {
        w.passed = true;
        out.events.push({ what: 'wallThrough', at: { ...ctx.chest } });
        if (c.cage && c.locks > 0 && --c.locks === 0) out.events.push({ what: 'unlock', at: clipCentre(b) });
      } else if ((p - w.at) * w.dir < W.thick) {
        w.hit = true;
        out.hurt.push({ damage: W.damage, from: { x: w.axis === 'x' ? w.at - w.dir : ctx.feet.x, y: ctx.feet.y, z: w.axis === 'z' ? w.at - w.dir : ctx.feet.z } });
        out.events.push({ what: 'wallHit', at: { ...ctx.chest } });
      }
    }
  }
  c.walls = c.walls.filter((w) => (w.at - c.centre[w.axis]) * w.dir < H + 1);
}

function sendWall(b: Boss, ctx: BossContext, out: ClipOut): void {
  // (from its side of the island, so there's one between you and its cage; every third, across)
  const c = b.clip!, k = c.cage ?? b.pos, dx = ctx.feet.x - k.x, dz = ctx.feet.z - k.z, long = Math.abs(dx) > Math.abs(dz) ? 'x' : 'z';
  const axis: 'x' | 'z' = c.wallN++ % 3 === 2 ? (long === 'x' ? 'z' : 'x') : long, dir: 1 | -1 = (axis === 'x' ? dx : dz) >= 0 ? 1 : -1;
  c.walls.push({ axis, dir, at: c.centre[axis] - dir * (CLIP.half + 0.4), t: 0, hit: false, passed: false });
  const at = { x: c.centre.x, y: c.floorY + 1.5, z: c.centre.z };
  at[axis] -= dir * CLIP.half;
  out.events.push({ what: 'wall', at });
}

/** Somewhere to shut itself in: well away from you. */
function newCage(b: Boss, ctx: BossContext, out: ClipOut): void {
  const c = b.clip!, r = CLIP.cage.spots;
  const spots = [[r, 0], [-r, 0], [0, r], [0, -r]].map(([x, z]) => ({ x: c.centre.x + x, y: c.floorY, z: c.centre.z + z }));
  const far = spots.filter((s) => Math.hypot(s.x - ctx.feet.x, s.z - ctx.feet.z) > 8);
  c.target = far[Math.floor(ctx.rng() * far.length)] ?? spots[0];
  setMode(b, 'phase');
  out.events.push({ what: 'flicker', at: clipCentre(b) });
}

function chooseNext(b: Boss, ctx: BossContext, out: ClipOut): void {
  const c = b.clip!;
  const pool: BossMode[] = c.act === 1 ? ['burst', 'heave', 'dash', 'echo', 'heave'] : c.act === 2 ? ['burst', 'heave', 'echo', 'burst'] : ['burst'];
  const left = pool.filter((m) => m !== b.last || c.act >= 3);
  const m = left[Math.floor(ctx.rng() * left.length)];
  c.fired = 0;
  c.hits = 0;
  setMode(b, m);
  if (m === 'heave') out.events.push({ what: 'heave', at: { ...c.sheets[c.side].handle } });
}

/** The cinematic's run (the intro, the first time): it stands at home, faces you, and renders in. */
function cinematic(b: Boss, ctx: BossContext, dt: number, out: ClipOut): void {
  const c = b.clip!, C = CLIP.cine;
  b.pos = { ...c.home };
  face(b, ctx.feet);
  const [from, to] = C.build, past = (t: number) => b.t >= t && b.t - dt < t;
  b.fade = Math.max(0, Math.min(1, (b.t - from) / (to - from)));
  b.introFill = Math.max(0, Math.min(1, (b.t - C.settle) / (C.end - 1.5 - C.settle)));
  if (past(C.splitAt)) out.events.push({ what: 'split', at: clipCentre(b) });
  if (past(C.mergeAt)) out.events.push({ what: 'merge', at: clipCentre(b) });
  if (past(C.settle)) {
    // Down comes the sheet, between you
    const s = c.sheets[0];
    s.on = true; s.axis = 'z'; s.sign = 1;
    s.at = s.goal = c.centre.z + 2.5;
    out.events.push({ what: 'sheet', at: { x: c.centre.x, y: c.floorY + 1.5, z: s.at } });
  }
  if (b.t >= C.end) {
    c.cinematic = false;
    begin(b, ctx, out);
  }
}

function begin(b: Boss, ctx: BossContext, out: ClipOut): void {
  const c = b.clip!;
  c.act = 1;
  c.round = 0;
  c.axis = 'x'; // (the first one's across z: the way you came in)
  b.fade = 1;
  newRound(b, ctx, out);
}

/** Down to this act's floor: on to the next. */
function nextAct(b: Boss, ctx: BossContext, out: ClipOut): void {
  const c = b.clip!;
  c.round = 0;
  c.copies = [];
  c.echoes = [];
  if (c.act === 1) {
    c.act = 2;
    newRound(b, ctx, out);
    out.events.push({ what: 'split', at: clipCentre(b) });
  } else if (c.act === 2) {
    // Everything it's got, in on you at once
    const a = c.axis;
    for (const s of c.sheets) s.on = true;
    c.sheets[0].axis = c.sheets[1].axis = a;
    c.sheets[0].sign = 1; c.sheets[1].sign = -1;
    c.sheets[0].at = Math.min(c.sheets[0].at, ctx.feet[a] - 1); c.sheets[1].at = Math.max(c.sheets[1].at, ctx.feet[a] + 1);
    setMode(b, 'tear');
    out.events.push({ what: 'tear', at: { ...ctx.chest } });
  } else if (c.act === 3) {
    c.act = 4;
    c.cage = null;
    c.walls = [];
    c.reached = -1;
    c.runT = 0;
    c.target = { x: c.centre.x, y: c.floorY, z: c.centre.z - 20 };
    setMode(b, 'bolt');
    out.run = true;
    out.events.push({ what: 'run', at: clipCentre(b) });
  }
}

/** Off it goes: along the scraps, pasting the next as it gets to it, always a bit ahead of you. */
function stepRun(b: Boss, dt: number, ctx: BossContext, out: ClipOut): void {
  const c = b.clip!, R = CLIP.run, z = (p: Vec3) => p.z - c.centre.z;
  RUN.forEach((r, i) => {
    if (c.pasted === i && (z(b.pos) < r.z0 + 9 || z(ctx.feet) < r.z0 + 15)) {
      c.pasted++;
      out.paste.push(i);
      out.events.push({ what: 'paste', at: { x: c.centre.x + r.x, y: c.floorY, z: c.centre.z + (r.z0 + r.z1) / 2 } });
    }
    if (ctx.grounded && z(ctx.feet) < r.z0 && z(ctx.feet) > r.z1 && i > c.reached) c.reached = i;
  });
  if (c.cage) return;
  const want = Math.max(LAST_CAGE, Math.min(z(b.pos), z(ctx.feet) - R.ahead)), here = z(b.pos), step = R.speed * dt;
  b.pos.z = c.centre.z + Math.max(want, here - step);
  const on = RUN.reduce((q, r) => (Math.abs((r.z0 + r.z1) / 2 - z(b.pos)) < Math.abs((q.z0 + q.z1) / 2 - z(b.pos)) ? r : q));
  const x = c.centre.x + on.x + Math.sin(c.runT * 2.6) * 2;
  b.pos.x += (x - b.pos.x) * Math.min(1, dt * 4);
  b.pos.y = c.floorY + 0.15;
  if (z(b.pos) <= LAST_CAGE + 0.05) {
    // Nowhere left
    b.pos = { x: c.centre.x + on.x, y: c.floorY, z: c.centre.z + LAST_CAGE };
    c.cage = { ...b.pos };
    out.events.push({ what: 'corner', at: clipCentre(b) });
  }
}

export function stepClip(b: Boss, dt: number, ctx: BossContext): ClipOut {
  const c = b.clip!, out: ClipOut = { shots: [], events: [], hurt: [], pops: [], gift: false, paste: [], run: false };
  const on = fightOn(b), E = CLIP.echo;
  c.runT += dt;
  if (on) stepSheets(b, dt, ctx, out, c.runT);
  else for (const s of c.sheets) s.hit = 0;
  if (on && c.act === 2 && b.mode !== 'dazed' && b.mode !== 'tear') stepCopies(b, dt, ctx, out);
  // Where you've been, and it playing that back
  if (on && (c.trailT -= dt) <= 0) {
    c.trailT = E.every;
    c.trail.push({ ...ctx.feet });
    if (c.trail.length > E.keep) c.trail.shift();
  }
  for (const e of c.echoes) if ((e.t -= dt) <= 0) {
    out.pops.push({ ...e.pos });
    if (Math.hypot(ctx.feet.x - e.pos.x, ctx.feet.z - e.pos.z) < E.radius && Math.abs(ctx.feet.y - e.pos.y) < 1.2) out.hurt.push({ damage: E.damage, from: e.pos });
  }
  c.echoes = c.echoes.filter((e) => e.t > 0);
  if (on) stepWalls(b, dt, ctx, out);
  // In its cage with it (only the dash gets you in there)
  if (on && c.cage && c.locks === 0 && Math.abs(ctx.feet.x - c.cage.x) < CLIP.cage.half + 0.2 && Math.abs(ctx.feet.z - c.cage.z) < CLIP.cage.half + 0.2 && ctx.feet.y < c.cage.y + CLIP.cage.high) {
    out.events.push({ what: 'breach', at: clipCentre(b) });
    c.cage = null;
    c.walls = [];
    b.charge = 0;
    if (c.act === 4) {
      b.hp = 0;
      setMode(b, 'dying');
    } else setMode(b, 'dazed');
  }

  const act = c.act, x = c.axis === 'z' ? 'x' : 'z';
  // To and fro along behind its sheet
  const drift = () => {
    if (act > 2) return;
    const d = c.target[x] - b.pos[x];
    if (Math.abs(d) < 0.2) c.target[x] = c.centre[x] + (ctx.rng() - 0.5) * 20;
    else b.pos[x] += Math.sign(d) * Math.min(Math.abs(d), CLIP.drift * dt);
  };
  switch (b.mode) {
    case 'dormant': case 'dead':
      b.fade = 0;
      break;
    case 'intro':
      if (c.cinematic) { cinematic(b, ctx, dt, out); break; }
      face(b, ctx.feet);
      b.fade = Math.min(1, b.t / 0.8);
      b.introFill = Math.max(0, Math.min(1, (b.t - 0.4) / (CLIP.introTime - 0.4)));
      if (b.t >= CLIP.introTime) begin(b, ctx, out);
      break;
    case 'idle':
      face(b, ctx.feet);
      b.fade = Math.min(1, b.fade + dt * 4);
      b.charge = Math.max(0, b.charge - dt * 3);
      drift();
      if (act === 3) {
        if ((c.wallT -= dt) <= 0 && c.walls.length < CLIP.wall.most) { c.wallT = CLIP.wall.every[c.round > 1 ? 1 : 0]; sendWall(b, ctx, out); }
      }
      if (act === 4) stepRun(b, dt, ctx, out);
      if (b.t >= pickOf(b, CLIP.idleTime)) chooseNext(b, ctx, out);
      break;
    case 'phase': {
      // Flickered out, on its way somewhere
      b.fade = Math.max(0.25, b.fade - dt * 4);
      const k = Math.min(1, b.t / CLIP.phaseTime), step = (1 - Math.pow(0.02, dt / CLIP.phaseTime));
      b.pos.x += (c.target.x - b.pos.x) * step * (0.4 + k);
      b.pos.z += (c.target.z - b.pos.z) * step * (0.4 + k);
      face(b, c.target);
      if (b.t >= CLIP.phaseTime) {
        b.pos = { ...c.target, y: c.floorY };
        out.events.push({ what: act === 3 ? 'cage' : 'flicker', at: clipCentre(b) });
        if (act === 3) { c.cage = { ...b.pos }; c.wallT = 0.1; c.locks = CLIP.cage.locks[Math.min(c.round, 1)]; }
        setMode(b, 'idle');
      }
      break;
    }
    case 'burst': {
      face(b, ctx.feet);
      b.fade = Math.min(1, b.fade + dt * 4);
      const B = CLIP.burst, n = pickOf(b, B.count);
      b.charge = Math.min(1, b.t / B.wind);
      if (act === 4) stepRun(b, dt, ctx, out);
      if (act === 3 && (c.wallT -= dt) <= 0 && c.walls.length < CLIP.wall.most) { c.wallT = CLIP.wall.every[c.round > 1 ? 1 : 0]; sendWall(b, ctx, out); }
      if (c.fired < n && b.t >= B.wind + c.fired * B.every) {
        out.shots.push(shotAt(clipCentre(b), ctx.chest, ctx.rng, B.speed, B.damage, true));
        c.fired++;
      }
      if (c.fired >= n && b.t >= B.wind + (n - 1) * B.every + 0.4) { b.charge = 0; setMode(b, 'idle'); }
      break;
    }
    case 'heave': {
      face(b, ctx.feet);
      const h = CLIP.heave;
      b.charge = Math.min(1, b.t / h.wind);
      if (c.hits >= h.fumble) {
        c.hits = 0;
        b.charge = 0;
        setMode(b, 'fumble');
        out.events.push({ what: 'fumble', at: { ...c.sheets[c.side].handle } });
      } else if (b.t >= h.wind) {
        const s = c.sheets[c.side];
        s.goal += s.sign * h.pull;
        b.charge = 0;
        setMode(b, 'idle');
        out.events.push({ what: 'heaved', at: { ...s.handle } });
      }
      break;
    }
    case 'fumble':
      if (b.t >= CLIP.heave.dazed) setMode(b, 'idle');
      break;
    case 'dash': {
      const D = CLIP.dash;
      if (b.t < D.wind) {
        face(b, ctx.feet);
        b.charge = b.t / D.wind;
        const dx = ctx.feet.x - b.pos.x, dz = ctx.feet.z - b.pos.z, d = Math.hypot(dx, dz) || 1;
        c.dir = { x: dx / d, z: dz / d };
        break;
      }
      if (b.t - dt < D.wind) out.events.push({ what: 'streak', at: clipCentre(b) });
      b.charge = 0;
      b.pos.x += c.dir.x * D.speed * dt;
      b.pos.z += c.dir.z * D.speed * dt;
      if (Math.abs(b.pos.x - c.centre.x) > CLIP.half + 1 || Math.abs(b.pos.z - c.centre.z) > CLIP.half + 1) {
        // Out over the far edge: it flickers back round behind its sheet
        const s = c.sheets[c.side];
        c.target[c.axis] = c.centre[c.axis] - s.sign * CLIP.keep;
        c.target[x] = c.centre[x] + (ctx.rng() - 0.5) * 14;
        setMode(b, 'phase');
        out.events.push({ what: 'flicker', at: clipCentre(b) });
      }
      break;
    }
    case 'echo': {
      face(b, ctx.feet);
      drift();
      if (b.t < E.wind) { b.charge = b.t / E.wind; break; }
      if (b.t - dt < E.wind) {
        b.charge = 0;
        c.echoes = c.trail.slice(-E.count).map((pos, i) => ({ pos, t: E.warn + i * E.gap }));
        out.events.push({ what: 'echo', at: clipCentre(b) });
      }
      if (b.t >= E.wind + 0.8) setMode(b, 'idle');
      break;
    }
    case 'dazed':
      b.fade = 1;
      if (b.hp <= clipFloor(b)) nextAct(b, ctx, out);
      else if (b.t >= pickOf(b, CLIP.open)) {
        if (act === 3) { c.round++; newCage(b, ctx, out); } else newRound(b, ctx, out);
      }
      break;
    case 'tear': {
      const T = CLIP.tear, past = (t: number) => b.t >= t && b.t - dt < t;
      b.fade = Math.max(0.3, b.fade - dt);
      const a = c.axis, k = Math.min(1, b.t / T.shut);
      if (b.t < T.gift) {
        c.sheets[0].goal = ctx.feet[a] - (T.gap + (1 - k) * 6);
        c.sheets[1].goal = ctx.feet[a] + (T.gap + (1 - k) * 6);
        // It comes right in at you
        const near = { x: ctx.feet.x, y: c.floorY, z: ctx.feet.z };
        near[a] -= T.gap - 1.4;
        const s = 1 - Math.exp(-dt * (b.t > T.shut * 0.6 ? 7 : 1));
        b.pos.x += (near.x - b.pos.x) * s;
        b.pos.z += (near.z - b.pos.z) * s;
        face(b, ctx.feet);
        b.fade = 0.8;
      }
      if (past(T.shut)) out.events.push({ what: 'shut', at: { ...ctx.chest } });
      if (past(T.gift)) {
        for (const s of c.sheets) s.on = false;
        c.gifted = true;
        out.gift = true;
        out.events.push({ what: 'gift', at: { ...ctx.chest } });
      }
      if (b.t > T.gift) { b.pos.x += (c.centre.x - b.pos.x) * dt * 3; b.pos.z += (c.centre.z - 9 - b.pos.z) * dt * 3; }
      if (b.t >= T.time) {
        c.act = 3;
        out.events.push({ what: 'free', at: clipCentre(b) });
        newCage(b, ctx, out);
      }
      break;
    }
    case 'bolt':
      // Out of its broken cage and off the north edge
      b.fade = Math.min(1, b.fade + dt * 4);
      b.pos.x += (c.target.x - b.pos.x) * Math.min(1, dt * 2.5);
      b.pos.z += (c.target.z - b.pos.z) * Math.min(1, dt * 2.5);
      stepRunPaste(b, ctx, out);
      face(b, ctx.feet);
      if (b.t >= CLIP.run.wait) setMode(b, 'idle');
      break;
    case 'dying':
      b.fade = Math.max(0, 1 - b.t / CLIP.dyingTime);
      for (const s of c.sheets) s.on = false;
      c.copies = [];
      c.echoes = [];
      c.walls = [];
      if (b.t >= CLIP.dyingTime) setMode(b, 'dead');
      break;
  }
  return out;
}

/** The first scrap, as it breaks for it. */
function stepRunPaste(b: Boss, ctx: BossContext, out: ClipOut): void {
  const c = b.clip!;
  if (c.pasted === 0 && b.t > 0.7) stepRun(b, 0, ctx, out);
}
