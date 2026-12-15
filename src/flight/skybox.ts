// SKYBOX: the last thing between you and the middle of everything. The box the sky's painted on, from the
// inside: a cube 26 m on a side, every face a sky (day on the outside, night within), keeping ahead of
// you over the void. A rail boss, the way the course's machines are.
//  - approach: it comes up out of the void ahead, too far off to touch, and settles in front of you.
//  - tiles: its near face is nine tiles. Two at a time, the outer ones slide open, and there's a gun
//    behind each, firing at you: shoot it while it's open (shut, shots glance off the sky). Now and then it
//    throws a panel of its sky at you, flat and spinning (shoot it, or fly round it). Break five tiles
//    and the face can't hold.
//  - turn: the near face falls away, end over end, and inside is its sun.
//  - core: the sun's open to you, wandering round inside. It draws horizons at you: lines of light
//    across the lane (one always through where you are) that come at you fast: be off the line when it
//    gets to you. And a fan of shots now and then. Under half, the lines come crossed, and it lets darts
//    out to harry you.
//  - dying: it unfolds, flat, into its net (a cross of six skies), and comes apart.
import type { Vec3 } from '../game/collision';

export const SKYBOX = {
  size: 26,
  /** How far ahead it keeps (it comes in from the first, settles at the second). */
  ahead: [320, 80],
  /** How fast it closes on its spot as it comes (m/s, on top of keeping pace). */
  closing: 60,
  tileHp: 5,
  tilesToBreak: 5,
  /** A pair of tiles: sliding open, held open, sliding shut; and a gap before the next pair. */
  tile: { rise: 0.45, hold: 2.9, gap: 0.5, fire: 1.05 },
  panel: { every: 4.6, speed: 26, hp: 3 },
  turn: 2.6,
  coreHp: 50,
  coreRadius: 3.2,
  /** Horizon lines: every (full, under half) seconds; how fast they come (m/s, toward you); how thick. */
  line: { every: [2.5, 2.0], speed: 50, half: 1.1, damage: 12 },
  spread: { every: [3.4, 2.6], n: 5, angle: 0.11 },
  darts: { every: 9 },
  dying: 5.5,
  /** Shot damage to it: the lasers, and the Ultra Blast. */
  hurt: { bolt: 1, blast: 6 },
} as const;

export type SkyPhase = 'approach' | 'tiles' | 'turn' | 'core' | 'dying' | 'dead';

export interface SkyTile {
  hp: number;
  /** 0 shut .. 1 open. */
  open: number;
  state: 'shut' | 'opening' | 'open' | 'closing' | 'broken';
  t: number;
  fireWait: number;
}

/** A horizon line: across (h, at a height) or up and down (v, at an offset across), at d along. */
export interface HorizonLine {
  axis: 'h' | 'v';
  at: number;
  d: number;
  /** Already through you (or hit you). */
  past: boolean;
}

export interface Skybox {
  phase: SkyPhase;
  t: number;
  /** Time since it showed up (its drift runs on this). */
  age: number;
  /** Where it is: d along (its middle), ox across, oy up. */
  d: number;
  ox: number;
  oy: number;
  ahead: number;
  tiles: SkyTile[];
  broken: number;
  /** The next pair of tiles to open, and the clock to it. */
  pairWait: number;
  panelWait: number;
  coreHp: number;
  /** The sun's place inside (offsets from the cube's middle). */
  core: { x: number; y: number };
  lines: HorizonLine[];
  lineWait: number;
  spreadWait: number;
  dartWait: number;
  /** The near face falling away (turn), 0..1+; its tumble for the renderer. */
  fall: number;
  /** How hurt it's looked lately (a flash), 0..1. */
  flash: number;
}

export function createSkybox(ahead: number = SKYBOX.ahead[0]): Skybox {
  return {
    phase: 'approach',
    t: 0,
    age: 0,
    d: 0,
    ox: 0,
    oy: 14,
    ahead,
    tiles: Array.from({ length: 9 }, () => ({ hp: SKYBOX.tileHp, open: 0, state: 'shut' as const, t: 0, fireWait: 0.6 })),
    broken: 0,
    pairWait: 1.2,
    panelWait: 3,
    coreHp: SKYBOX.coreHp,
    core: { x: 0, y: 0 },
    lines: [],
    lineWait: 1.6,
    spreadWait: 2.5,
    dartWait: SKYBOX.darts.every,
    fall: 0,
    flash: 0,
  };
}

/** Its health on the bar: the tiles still to break, and the sun. */
export const skyboxHp = (s: Skybox): number => Math.max(0, SKYBOX.tilesToBreak - s.broken) * SKYBOX.tileHp + s.coreHp;
export const skyboxMax = (): number => SKYBOX.tilesToBreak * SKYBOX.tileHp + SKYBOX.coreHp;

/** The near face's d (the side toward you). */
export const nearD = (s: Skybox): number => s.d - SKYBOX.size / 2;

/** A tile's middle, as rail offsets (ox, oy) and d. Tiles go left to right, top row first. */
export function tileAt(s: Skybox, i: number): { ox: number; oy: number; d: number } {
  const step = SKYBOX.size / 3;
  return { ox: s.ox + ((i % 3) - 1) * step, oy: s.oy + (1 - Math.floor(i / 3)) * step, d: nearD(s) };
}

/** Which tile an (ox, oy) on the near face is on (-1 if off it). */
export function tileOn(s: Skybox, ox: number, oy: number): number {
  const h = SKYBOX.size / 2;
  const u = ox - s.ox + h, v = s.oy + h - oy;
  if (u < 0 || v < 0 || u >= SKYBOX.size || v >= SKYBOX.size) return -1;
  const step = SKYBOX.size / 3;
  return Math.floor(v / step) * 3 + Math.floor(u / step);
}

/** The sun: its d, ox, oy. */
export const coreAt = (s: Skybox): { d: number; ox: number; oy: number } => ({ d: s.d, ox: s.ox + s.core.x, oy: s.oy + s.core.y });

export const fighting = (s: Skybox | null): boolean => !!s && (s.phase === 'tiles' || s.phase === 'turn' || s.phase === 'core');

/** What it does to the world, through the flight sim. */
export interface SkyboxHooks {
  rand: () => number;
  /** The glider: d along, ox, oy, and its speed. */
  you: { d: number; x: number; y: number; speed: number };
  /** Fire a shot from (d, ox, oy), aimed at you (`spread`: radians off). */
  shoot(from: { d: number; ox: number; oy: number }, spread?: number): void;
  /** A panel of sky thrown at you, from a tile. */
  panel(from: { d: number; ox: number; oy: number }): void;
  /** Darts let out to pace you. */
  darts(from: { d: number; ox: number; oy: number }): void;
  emit(e: SkyboxEvent): void;
}

export type SkyboxEvent =
  | { type: 'skyboxIntro' }
  | { type: 'tileOpen'; i: number }
  | { type: 'tileBroken'; i: number }
  | { type: 'faceFalls' }
  | { type: 'coreOpen' }
  | { type: 'horizon'; axis: 'h' | 'v'; n: number }
  | { type: 'horizonHit' }
  | { type: 'skyboxHalf' }
  | { type: 'skyboxDown' }
  | { type: 'skyboxGone' };

/** Steps it on (dt seconds). Returns damage a horizon did to you this step (0 if none). */
export function stepSkybox(s: Skybox, h: SkyboxHooks, dt: number): number {
  const S = SKYBOX;
  s.t += dt;
  s.age += dt;
  s.flash = Math.max(0, s.flash - dt * 3);
  // Keeping ahead of you, drifting
  if (s.phase === 'approach') {
    s.ahead = Math.max(S.ahead[1], s.ahead - S.closing * dt);
    if (s.ahead <= S.ahead[1]) {
      s.phase = 'tiles';
      s.t = 0;
      h.emit({ type: 'skyboxIntro' });
    }
  }
  s.d = h.you.d + s.ahead;
  s.ox = 7 * Math.sin(s.age * 0.33);
  s.oy = 14 + 3 * Math.sin(s.age * 0.5 + 1);
  let hurt = 0;
  if (s.phase === 'tiles') stepTiles(s, h, dt);
  else if (s.phase === 'turn') {
    s.fall = s.t / S.turn;
    for (const t of s.tiles) if (t.state !== 'broken') t.state = 'shut';
    if (s.t >= S.turn) {
      s.phase = 'core';
      s.t = 0;
      h.emit({ type: 'coreOpen' });
    }
  } else if (s.phase === 'core') {
    s.fall = 1 + s.t;
    const late = s.coreHp <= S.coreHp / 2;
    // The sun wanders round inside
    s.core.x = 6 * Math.sin(s.t * 0.9);
    s.core.y = 5 * Math.sin(s.t * 1.3 + 0.7);
    s.lineWait -= dt;
    if (s.lineWait <= 0) {
      s.lineWait = S.line.every[late ? 1 : 0];
      drawHorizons(s, h, late);
    }
    s.spreadWait -= dt;
    if (s.spreadWait <= 0) {
      s.spreadWait = S.spread.every[late ? 1 : 0];
      const c = coreAt(s);
      for (let i = 0; i < S.spread.n; i++) h.shoot(c, (i - (S.spread.n - 1) / 2) * S.spread.angle);
    }
    if (late) {
      s.dartWait -= dt;
      if (s.dartWait <= 0) {
        s.dartWait = S.darts.every;
        h.darts({ d: nearD(s), ox: s.ox, oy: s.oy });
      }
    }
  } else if (s.phase === 'dying') {
    s.lines.length = 0;
    if (s.t >= S.dying) {
      s.phase = 'dead';
      h.emit({ type: 'skyboxGone' });
    }
  }
  // The horizons, coming at you
  for (const l of s.lines) {
    const was = l.d;
    l.d -= S.line.speed * dt;
    if (l.past) continue;
    const you = h.you;
    if (was >= you.d && l.d < you.d + 0.6) {
      l.past = true;
      const off = l.axis === 'h' ? Math.abs(you.y - l.at) : Math.abs(you.x - l.at);
      if (off < S.line.half + 0.8) {
        hurt = S.line.damage;
        h.emit({ type: 'horizonHit' });
      }
    }
  }
  s.lines = s.lines.filter((l) => l.d > h.you.d - 30);
  return hurt;
}

function stepTiles(s: Skybox, h: SkyboxHooks, dt: number): void {
  const S = SKYBOX;
  const T = S.tile;
  let busy = false;
  s.tiles.forEach((t, i) => {
    if (t.state === 'broken' || i === 4) return;
    t.t += dt;
    if (t.state === 'opening') {
      busy = true;
      t.open = Math.min(1, t.t / T.rise);
      if (t.t >= T.rise) [t.state, t.t] = ['open', 0];
    } else if (t.state === 'open') {
      busy = true;
      t.fireWait -= dt;
      if (t.fireWait <= 0) {
        t.fireWait = T.fire;
        h.shoot(tileAt(s, i));
      }
      if (t.t >= T.hold) [t.state, t.t] = ['closing', 0];
    } else if (t.state === 'closing') {
      busy = true;
      t.open = Math.max(0, 1 - t.t / T.rise);
      if (t.t >= T.rise) [t.state, t.t, t.open] = ['shut', 0, 0];
    }
  });
  if (!busy) {
    s.pairWait -= dt;
    if (s.pairWait <= 0) {
      s.pairWait = T.gap;
      const shut = s.tiles.map((t, i) => (t.state === 'shut' && i !== 4 ? i : -1)).filter((i) => i >= 0);
      for (let k = 0; k < 2 && shut.length; k++) {
        const i = shut.splice(Math.floor(h.rand() * shut.length), 1)[0];
        const t = s.tiles[i];
        [t.state, t.t, t.fireWait] = ['opening', 0, 0.35 + k * 0.4];
        h.emit({ type: 'tileOpen', i });
      }
    }
  }
  s.panelWait -= dt;
  if (s.panelWait <= 0) {
    s.panelWait = S.panel.every;
    const from = [0, 2, 6, 8][Math.floor(h.rand() * 4)];
    h.panel(tileAt(s, from));
  }
}

/** A volley of horizons: one through where you are; under half, a second across it. */
function drawHorizons(s: Skybox, h: SkyboxHooks, late: boolean): void {
  const d = nearD(s);
  const first: HorizonLine = h.rand() < 0.5 ? { axis: 'h', at: h.you.y, d, past: false } : { axis: 'v', at: h.you.x, d, past: false };
  s.lines.push(first);
  let n = 1;
  if (late) {
    s.lines.push(first.axis === 'h' ? { axis: 'v', at: h.you.x, d, past: false } : { axis: 'h', at: h.you.y, d, past: false });
    n++;
  }
  h.emit({ type: 'horizon', axis: first.axis, n });
}

/** A hit on a tile (by shot or blast). Returns true if it broke. */
export function hitTile(s: Skybox, i: number, amount: number, h: Pick<SkyboxHooks, 'emit'>): boolean {
  const t = s.tiles[i];
  if (s.phase !== 'tiles' || t.state === 'broken' || t.open < 0.5) return false;
  t.hp -= amount;
  s.flash = 1;
  if (t.hp > 0) return false;
  t.state = 'broken';
  t.open = 1;
  s.broken++;
  h.emit({ type: 'tileBroken', i });
  if (s.broken >= SKYBOX.tilesToBreak) {
    s.phase = 'turn';
    s.t = 0;
    s.lines.length = 0;
    h.emit({ type: 'faceFalls' });
  }
  return true;
}

/** A hit on the sun. */
export function hitCore(s: Skybox, amount: number, h: Pick<SkyboxHooks, 'emit'>): void {
  if (s.phase !== 'core') return;
  const before = s.coreHp;
  s.coreHp = Math.max(0, s.coreHp - amount);
  s.flash = 1;
  if (before > SKYBOX.coreHp / 2 && s.coreHp <= SKYBOX.coreHp / 2) h.emit({ type: 'skyboxHalf' });
  if (s.coreHp <= 0) {
    s.phase = 'dying';
    s.t = 0;
    s.lines.length = 0;
    h.emit({ type: 'skyboxDown' });
  }
}

/** The tile a shot at (ox, oy) can hit (open and whole), or -1. */
export function openTileAt(s: Skybox, ox: number, oy: number): number {
  const i = tileOn(s, ox, oy);
  return i >= 0 && i !== 4 && s.tiles[i].state !== 'broken' && s.tiles[i].open >= 0.5 ? i : -1;
}

/** The world box it fills (for shots and you). */
export function skyboxBox(s: Skybox, railX: (d: number) => number): { min: Vec3; max: Vec3 } {
  const h = SKYBOX.size / 2;
  const x = railX(s.d) + s.ox;
  return { min: { x: x - h, y: s.oy - h, z: -(s.d + h) }, max: { x: x + h, y: s.oy + h, z: -(s.d - h) } };
}
