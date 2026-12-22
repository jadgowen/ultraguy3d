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
//  - unfold: the sun out, it unfolds flat into its net (a cross of its five skies left), drawing in small.
//  - net: the cross faces you, turning. A star hops from sky to sky on it: shoot the star. Every few seconds
//    it glows and rushes at you edge-on, right past: be in a corner of the cross, not on an arm, when it
//    gets to you. Then it's back ahead. Under half, it turns faster, rushes sooner, and draws horizons too.
//  - dying: it comes apart.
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
  /** EX: its horizons come in blinds: how far apart across you, and one behind another. */
  blinds: { step: 5.5, apart: 17 },
  darts: { every: 9 },
  /** The net: its health; a sky's size in it; the star (how often it hops, how big); the rush (how often, the
   *  glow before it, how fast it comes, how far back it goes after, what it does to you); how fast it turns
   *  (full, under half); its fan of shots from the star; horizons under half. Unfolding takes `unfold`. */
  net: {
    hp: 90,
    face: 9,
    star: { hop: 2.6, radius: 2.4 },
    rush: { every: [6.5, 4.8], wind: 1.3, speed: 95, back: 200, closing: 130, damage: 18 },
    spin: [0.35, 0.65],
    fire: { every: [1.5, 1.1], n: 3, angle: 0.09 },
    lines: 3.4,
    unfold: 2.4,
  },
  dying: 4,
  /** Shot damage to it: the lasers, and the Ultra Blast. */
  hurt: { bolt: 1, blast: 6 },
} as const;

export type SkyPhase = 'approach' | 'tiles' | 'turn' | 'core' | 'unfold' | 'net' | 'dying' | 'dead';

/** The net: its health, how far it's turned, which sky the star's on, and its rush. */
export interface SkyNet {
  hp: number;
  spin: number;
  star: number;
  hopWait: number;
  rush: 'idle' | 'wind' | 'rush' | 'back';
  rushT: number;
  rushWait: number;
  fireWait: number;
  lineWait: number;
  half: boolean;
}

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
  net: SkyNet;
  /** As CULL's drawn it since (EX): three tiles at once, and the horizons in blinds; its net rushes twice. */
  ex: boolean;
  /** Rushed once; it's coming again. */
  again: boolean;
}

export function createSkybox(ahead: number = SKYBOX.ahead[0], ex = false): Skybox {
  return {
    ex,
    again: false,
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
    net: { hp: SKYBOX.net.hp, spin: 0, star: 0, hopWait: SKYBOX.net.star.hop, rush: 'idle', rushT: 0, rushWait: 2, fireWait: 1.5, lineWait: SKYBOX.net.lines, half: false },
  };
}

/** Its health on the bar: the tiles still to break, and the sun. */
export const skyboxHp = (s: Skybox): number => Math.max(0, SKYBOX.tilesToBreak - s.broken) * SKYBOX.tileHp + s.coreHp + s.net.hp;
export const skyboxMax = (): number => SKYBOX.tilesToBreak * SKYBOX.tileHp + SKYBOX.coreHp + SKYBOX.net.hp;

/** The net's skies, flat (as offsets in its plane before it's turned): the middle, left, right, top, bottom. */
export const NET_FACES = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [0, 1],
  [0, -1],
] as const;

/** A point in the net's plane (u, v), turned, as rail offsets. */
function netPoint(s: Skybox, u: number, v: number): { ox: number; oy: number } {
  const c = Math.cos(s.net.spin), n = Math.sin(s.net.spin);
  return { ox: s.ox + u * c - v * n, oy: s.oy + u * n + v * c };
}

/** The star: where it is (d, ox, oy). */
export function starAt(s: Skybox): { d: number; ox: number; oy: number } {
  const f = NET_FACES[s.net.star], F = SKYBOX.net.face;
  return { d: s.d, ...netPoint(s, f[0] * F, f[1] * F) };
}

/** Is (ox, oy) on the cross (by `r` more all round)? */
export function netCovers(s: Skybox, ox: number, oy: number, r = 0): boolean {
  const c = Math.cos(-s.net.spin), n = Math.sin(-s.net.spin);
  const x = ox - s.ox, y = oy - s.oy;
  const u = Math.abs(x * c - y * n), v = Math.abs(x * n + y * c);
  const h = SKYBOX.net.face / 2 + r, long = SKYBOX.net.face * 1.5 + r;
  return (u < h && v < long) || (v < h && u < long);
}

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

export const fighting = (s: Skybox | null): boolean => !!s && (s.phase === 'tiles' || s.phase === 'turn' || s.phase === 'core' || s.phase === 'unfold' || s.phase === 'net');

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
  /** The sun's out: it unfolds into its net; the net's open; the star hops; it glows, rushes, goes by you
   *  (and caught you or didn't); under half. */
  | { type: 'sunOut' }
  | { type: 'netOpen' }
  | { type: 'starHop' }
  | { type: 'netWind' }
  | { type: 'netRush' }
  | { type: 'netPast'; hit: boolean }
  | { type: 'netHalf' }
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
  const netWas = s.d;
  s.d = h.you.d + s.ahead;
  s.ox = 7 * Math.sin(s.age * 0.33);
  s.oy = 14 + 3 * Math.sin(s.age * 0.5 + 1);
  let hurt = 0;
  if (s.phase === 'net') {
    // (It keeps nearer the middle: its arms are long)
    s.ox *= 0.4;
    s.oy = 13.5 + 1.5 * Math.sin(s.age * 0.5 + 1);
  }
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
  } else if (s.phase === 'unfold') {
    s.fall = 1 + s.t;
    if (s.t >= S.net.unfold) {
      s.phase = 'net';
      s.t = 0;
      h.emit({ type: 'netOpen' });
    }
  } else if (s.phase === 'net') {
    hurt = stepNet(s, h, dt, netWas);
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
      if (s.ex) blinds(s, h, 2);
      for (let k = 0; k < (s.ex ? 3 : 2) && shut.length; k++) {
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
  if (s.ex) return blinds(s, h, late ? 4 : 3);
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

/** EX: blinds. `n` lines all the one way, one behind another, stepping across you: thread them, or be off the end. */
function blinds(s: Skybox, h: SkyboxHooks, n: number): void {
  const axis = h.rand() < 0.5 ? 'h' as const : 'v' as const, way = h.rand() < 0.5 ? 1 : -1, you = axis === 'h' ? h.you.y : h.you.x;
  for (let i = 0; i < n; i++) s.lines.push({ axis, at: you + way * i * SKYBOX.blinds.step, d: nearD(s) + i * SKYBOX.blinds.apart, past: false });
  h.emit({ type: 'horizon', axis, n });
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
    // Not done: the sun's out, and it unfolds into its net
    s.phase = 'unfold';
    s.t = 0;
    s.lines.length = 0;
    h.emit({ type: 'sunOut' });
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

/** The net: turning, the star hopping, its fans, its rush at you, and (under half) horizons. Returns damage. */
function stepNet(s: Skybox, h: SkyboxHooks, dt: number, was: number): number {
  const N = SKYBOX.net, n = s.net;
  const late = n.hp <= N.hp / 2;
  let hurt = 0;
  n.spin += dt * N.spin[late ? 1 : 0] * (n.rush === 'rush' ? 1.6 : 1);
  // The star hops from sky to sky
  n.hopWait -= dt;
  if (n.hopWait <= 0) {
    n.hopWait = N.star.hop * (late ? 0.75 : 1);
    n.star = (n.star + 1 + Math.floor(h.rand() * 4)) % NET_FACES.length;
    h.emit({ type: 'starHop' });
  }
  // ...and fires a fan at you, when it's ahead
  if (n.rush === 'idle') {
    n.fireWait -= dt;
    if (n.fireWait <= 0) {
      n.fireWait = N.fire.every[late ? 1 : 0];
      const at = starAt(s);
      for (let i = 0; i < N.fire.n; i++) h.shoot(at, (i - (N.fire.n - 1) / 2) * N.fire.angle);
    }
    if (late || s.ex) {
      n.lineWait -= dt;
      if (n.lineWait <= 0) {
        n.lineWait = N.lines;
        drawHorizons(s, h, false);
      }
    }
  }
  // The rush: a glow, then straight at you edge-on and past; then back ahead
  n.rushT += dt;
  if (n.rush === 'idle') {
    n.rushWait -= dt;
    if (n.rushWait <= 0) {
      [n.rush, n.rushT] = ['wind', 0];
      h.emit({ type: 'netWind' });
    }
  } else if (n.rush === 'wind') {
    if (n.rushT >= N.rush.wind) {
      [n.rush, n.rushT] = ['rush', 0];
      h.emit({ type: 'netRush' });
    }
  } else if (n.rush === 'rush') {
    s.ahead -= N.rush.speed * dt;
    s.d = h.you.d + s.ahead;
    if (was >= h.you.d && s.d < h.you.d + 0.6) {
      const hit = netCovers(s, h.you.x, h.you.y, 0.8);
      if (hit) hurt = N.rush.damage;
      h.emit({ type: 'netPast', hit });
    }
    if (s.ahead < -40) {
      s.ahead = N.rush.back;
      [n.rush, n.rushT] = ['back', 0];
    }
  } else {
    s.ahead = Math.max(S_AHEAD, s.ahead - N.rush.closing * dt);
    s.d = h.you.d + s.ahead;
    if (s.ahead <= S_AHEAD) {
      // (EX: twice, the second one hard on the first)
      if (s.ex) s.again = !s.again;
      [n.rush, n.rushT, n.rushWait] = ['idle', 0, s.ex && s.again ? 0.5 : N.rush.every[late ? 1 : 0]];
    }
  }
  return hurt;
}

const S_AHEAD = SKYBOX.ahead[1];

/** A hit on the star (by shot or blast). */
export function hitStar(s: Skybox, amount: number, h: Pick<SkyboxHooks, 'emit'>): void {
  if (s.phase !== 'net') return;
  const n = s.net;
  n.hp = Math.max(0, n.hp - amount);
  s.flash = 1;
  if (!n.half && n.hp <= SKYBOX.net.hp / 2) {
    n.half = true;
    h.emit({ type: 'netHalf' });
  }
  if (n.hp <= 0) {
    s.phase = 'dying';
    s.t = 0;
    s.lines.length = 0;
    h.emit({ type: 'skyboxDown' });
  }
}
