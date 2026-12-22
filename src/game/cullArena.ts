// The middle of everything (Mission 9): CULL's arena, and what CULL does to it.
//  - At first it's a hall: tall walls in panels, a polished floor of 7×7 tiles laid edge to edge.
//  - The first time you walk in, CULL shows itself (a cinematic; src/main.ts films it) and culls the hall:
//    the walls, panel by panel, round the room; then the floor comes apart. Its tiles shrink, spread out over
//    the void and settle at different heights, and some of them drop away for good. What's left is a field
//    of platforms floating in the dark, with the lens deck you came in on at its near edge.
//  - Then, through the fight, the floor keeps changing under you, more as CULL weakens:
//      drift   (to 2/3 health): the tiles bob; every few seconds CULL culls a couple of them, mostly ones
//              you aren't looking at, now and then the one you're on. Each flickers red first, then it's
//              gone a while, and then it rises back.
//      shuffle (to its last phase): as well as that, whole rows and columns slide a tile along, the end one
//              blinking across to the other end, and more of them go at once.
//      ring    (its last phase): everything is culled but a ring of tiles round the middle one, which turns,
//              carrying you round, and the two tiles in from the deck (so you can get back on).
//  - And in its final form, CULL selects tiles round you (yours first) and zaps them: a selection box drawn
//    round the tile that fills over a second or so, then a column of light that hurts whoever's on it. They
//    don't go anywhere; you just mustn't be on them. More at once, more often, phase by phase; it always
//    leaves a tile within reach that's safe to get to.
//  - Whatever you're standing on carries you with it.
// Pure logic: the sim steps it, mission9.ts builds its blocks from the layout here.
import type { Box, Vec3 } from './collision';
import type { Block } from './level';

/** The arena's floor level, and the floor's layout. */
export const VOID = {
  top: 6,
  cols: 7,
  rows: 7,
  /** Tile centres this far apart, edge to edge, in the hall. */
  pitch: 4.4,
  /** The near row's centre (by the lens deck), the middle column's x. */
  nearZ: -366.2,
  /** Broken: how much further apart they spread, how wide each is then, how far up or down they settle. */
  spread: 1.35,
  size: 3.4,
  lift: 1.1,
  /** The walls: how tall. */
  wallTop: 6 + 16,
  /** The cinematic (seconds into CULL's intro): it rises; the walls go; the floor comes apart; some drops. */
  cine: { rise: 1.2, wallsFrom: 3.2, wallsTo: 6.4, breakFrom: 6.8, breakTo: 9.8, dropFrom: 9.4, dropTo: 11.2, end: 14.5 },
  /** How long a tile flickers before it's culled, how long it's gone, how long it takes to rise back. */
  warn: [1.4, 1.1, 1.1],
  goneFor: [5, 4, 3],
  backTime: 0.7,
  /** Seconds between culls, and how many at once, by phase (drift, shuffle, ring). */
  cullEvery: [4.2, 3.4, 3.2],
  cullCount: [2, 3, 1],
  /** Shuffle: a line slides this often, taking this long (after a warning). */
  shiftEvery: 6,
  shiftWarn: 0.9,
  shiftTime: 1.3,
  /** Ring: its radius, how fast it turns (rad/s), how high it rides over the floor. */
  ringRadius: 8.6,
  ringSpin: 0.22,
  ringLift: 0.8,
  /** How long the ring takes to form. */
  ringForm: 2.2,
  /** Bobbing: how far, by phase. */
  bob: [0.35, 0.6, 0.3],
  /** Zaps: how often and how many at once (by phase), the first one's wait, the selection's fill (the
   *  warning), the burn (what hurts), the damage; it picks from tiles this near you, and always leaves at
   *  least one safe tile (here, not marked, not about to go) within `safeReach` of you. */
  zap: { every: [5.5, 4.2, 3.4], count: [0, 0, 2], first: 3, warn: 1.25, burn: 0.35, damage: 4, reach: 12, safeReach: 9 },
} as const;

export const TILE_GROUP = 'voidTile:';
export const WALL_GROUP = 'voidWall:';

export type VoidPhase = 'drift' | 'shuffle' | 'ring';
const PHASES: VoidPhase[] = ['drift', 'shuffle', 'ring'];

/** A tile's slot in the hall's grid: centre x, z. */
export function hallCentre(col: number, row: number): { x: number; z: number } {
  return { x: (col - (VOID.cols - 1) / 2) * VOID.pitch, z: VOID.nearZ - (VOID.rows - 1 - row) * VOID.pitch };
}
/** The hall's floor, all of it: its edges. */
export const HALL = (() => {
  const h = VOID.pitch / 2;
  const a = hallCentre(0, 0), b = hallCentre(VOID.cols - 1, VOID.rows - 1);
  return { x0: a.x - h, x1: b.x + h, z0: a.z - h, z1: b.z + h };
})();
/** A slot's centre once the floor's broken (the near row stays where it was; the rest spread away). */
export function brokenCentre(col: number, row: number): { x: number; z: number } {
  const c = hallCentre(col, row);
  return { x: c.x * VOID.spread, z: VOID.nearZ - (VOID.nearZ - c.z) * VOID.spread };
}
/** The broken field's middle (the ring turns round it). */
export const FIELD_MIDDLE = brokenCentre((VOID.cols - 1) / 2, (VOID.rows - 1) / 2);
/** How far the broken field reaches (CULL's bounds). */
export const FIELD = (() => {
  const a = brokenCentre(0, 0), b = brokenCentre(VOID.cols - 1, VOID.rows - 1);
  const h = VOID.size / 2;
  return { x0: a.x - h, x1: b.x + h, z0: a.z - h, z1: b.z + h };
})();

/** Deterministic 0..1 for a slot (its height, whether it drops). */
const hash = (col: number, row: number, k = 0) => {
  const s = Math.sin(col * 127.1 + row * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
const mid = (VOID.cols - 1) / 2;
/** The slots that matter for getting about: the near row (from the deck), the middle, the way in. */
const anchor = (col: number, row: number) => row === VOID.rows - 1 || (col === mid && row >= VOID.rows - 2) || (col === mid && row === mid);
/** Where a slot settles once broken: up or down a little (not the near row: you step on from the deck). */
export function brokenLift(col: number, row: number): number {
  if (row === VOID.rows - 1 || (col === mid && row === mid)) return 0;
  return Math.round((hash(col, row) * 2 - 1) * VOID.lift * 4) / 4;
}
/** The slots that drop away for good when the floor breaks: never two side by side, never an anchor. */
export const DROPPED: ReadonlySet<string> = (() => {
  const out = new Set<string>();
  for (let row = 0; row < VOID.rows; row++)
    for (let col = 0; col < VOID.cols; col++) {
      if (anchor(col, row) || hash(col, row, 1) > 0.3) continue;
      if (out.has(`${col - 1},${row}`) || out.has(`${col},${row - 1}`) || out.has(`${col + 1},${row - 1}`) || out.has(`${col - 1},${row - 1}`)) continue;
      out.add(`${col},${row}`);
    }
  return out;
})();

/** The hall's tiles, as level blocks (mission9.ts adds them): each its own group. */
export function hallTiles(): Block[] {
  const out: Block[] = [];
  const h = VOID.pitch / 2;
  for (let row = 0; row < VOID.rows; row++)
    for (let col = 0; col < VOID.cols; col++) {
      const c = hallCentre(col, row);
      out.push({ kind: 'floor', min: { x: c.x - h, y: VOID.top - 1, z: c.z - h }, max: { x: c.x + h, y: VOID.top, z: c.z + h }, group: `${TILE_GROUP}${col},${row}` });
    }
  return out;
}

/** The hall's walls, in panels round the room (back wall first, then round), with a doorway in the front. */
export function hallWalls(door: number): Block[] {
  const out: Block[] = [];
  const { x0, x1, z0, z1 } = HALL;
  const y0 = VOID.top, y1 = VOID.wallTop, t = 1, panel = 4.4;
  const add = (b: Box) => out.push({ kind: 'wall', ...b, group: `${WALL_GROUP}${out.length}` });
  const box = (ax: number, az: number, bx: number, bz: number, top: number = y1, bottom: number = y0): Box => ({
    min: { x: Math.min(ax, bx), y: bottom, z: Math.min(az, bz) },
    max: { x: Math.max(ax, bx), y: top, z: Math.max(az, bz) },
  });
  // Back (the far end), left to right
  for (let x = x0 - t; x < x1 + t - 1e-6; x += panel) add(box(x, z0 - t, Math.min(x + panel, x1 + t), z0));
  // The right side, back to front
  for (let z = z0; z < z1 - 1e-6; z += panel) add(box(x1, z, x1 + t, Math.min(z + panel, z1)));
  // The front, right to left, round the doorway (and over it)
  for (let x = x1 + t; x > x0 - t + 1e-6; x -= panel) {
    const a = Math.max(x - panel, x0 - t), b = x;
    if (b <= -door || a >= door) add(box(a, z1 - t, b, z1));
    else {
      if (a < -door) add(box(a, z1 - t, -door, z1));
      if (b > door) add(box(door, z1 - t, b, z1));
      add(box(Math.max(a, -door), z1 - t, Math.min(b, door), z1, y1, y0 + 4.5));
    }
  }
  // The left side, front to back
  for (let z = z1; z > z0 + 1e-6; z -= panel) add(box(x0 - t, Math.max(z - panel, z0), x0, z));
  return out;
}

export type TileState = 'here' | 'warn' | 'gone' | 'back';

export interface VoidTile {
  block: Block;
  group: string;
  /** Its slot (it can move to another, shuffled). */
  col: number;
  row: number;
  /** Its centre-top now (the block follows it). */
  at: Vec3;
  /** Its width now. */
  size: number;
  /** Sliding: from, to, seconds in, how long (null: not sliding). */
  slide: { from: Vec3; to: Vec3; t: number; time: number } | null;
  state: TileState;
  /** Seconds in its state; how long it's gone for (when it is). */
  t: number;
  goneFor: number;
  /** Dropped when the floor broke: gone for good. Culled for the ring: gone till you try again. */
  dropped: boolean;
  ringed: boolean;
  /** Its place in the ring (radians from the middle; -1: not in it). */
  ringAt: number;
  /** Bob: its own phase. */
  bob: number;
  /** Selected to be zapped: seconds since (-1: not); whether the burn's caught you this time. */
  zap: number;
  zapHit: boolean;
}

export interface VoidState {
  tiles: VoidTile[];
  /** The walls' groups, in the order they're culled. */
  walls: string[];
  /** The walls and floor are broken (after the cinematic, or straight away, trying again). */
  broken: boolean;
  phase: VoidPhase;
  /** Seconds to the next cull, the next shift; the ring's turn; seconds since the ring started forming. */
  cullIn: number;
  shiftIn: number;
  ring: number;
  ringT: number;
  /** A line about to slide: which, which way, seconds of warning left. */
  shift: { tiles: VoidTile[]; dir: { x: number; z: number }; warn: number } | null;
  /** Seconds to the next zap. */
  zapIn: number;
  time: number;
}

export interface VoidOut {
  /** Wall panels culled (their groups). */
  walls: string[];
  /** Tiles: flickering (about to go), gone, back, dropped away for good (when the floor broke). */
  warned: Vec3[];
  gone: Vec3[];
  back: Vec3[];
  dropped: Vec3[];
  /** A line started sliding (its middle). */
  shifted: Vec3 | null;
  /** The floor broke apart (the cinematic's crack). */
  cracked: boolean;
  /** The ring started forming. */
  ringed: boolean;
  /** The solid set changed (a tile went or came back). */
  changed: boolean;
  /** Tiles selected to be zapped; tiles zapped (the burn starts). */
  zapMarked: Vec3[];
  zapped: Vec3[];
}

const ease = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const key = (t: VoidTile) => `${t.col},${t.row}`;

export function isVoidLevel(blocks: readonly Block[]): boolean {
  return blocks.some((b) => b.group?.startsWith(TILE_GROUP));
}

export function createVoid(blocks: readonly Block[]): VoidState {
  const tiles: VoidTile[] = [];
  for (const b of blocks) {
    if (!b.group?.startsWith(TILE_GROUP)) continue;
    const [col, row] = b.group.slice(TILE_GROUP.length).split(',').map(Number);
    const c = hallCentre(col, row);
    tiles.push({
      block: b, group: b.group, col, row, at: { x: c.x, y: VOID.top, z: c.z }, size: VOID.pitch, slide: null,
      state: 'here', t: 0, goneFor: 0, dropped: false, ringed: false, ringAt: -1, bob: hash(col, row, 2) * Math.PI * 2, zap: -1, zapHit: false,
    });
  }
  const walls = blocks.filter((b) => b.group?.startsWith(WALL_GROUP)).map((b) => b.group!);
  const v: VoidState = { tiles, walls, broken: false, phase: 'drift', cullIn: VOID.cullEvery[0], shiftIn: VOID.shiftEvery, ring: 0, ringT: 0, shift: null, zapIn: VOID.zap.first, time: 0 };
  for (const t of tiles) place(t);
  return v;
}

/** Moves a tile's block to where it is. */
function place(t: VoidTile): void {
  const h = t.size / 2;
  t.block.min.x = t.at.x - h;
  t.block.max.x = t.at.x + h;
  t.block.min.z = t.at.z - h;
  t.block.max.z = t.at.z + h;
  t.block.max.y = t.at.y;
  t.block.min.y = t.at.y - 1;
}

/** Is a tile solid now (you can stand on it)? */
export const tileSolid = (t: VoidTile) => t.state === 'here' || t.state === 'warn' || (t.state === 'back' && t.t > VOID.backTime * 0.6);

/** Where a tile rests (broken): its slot's spot, at its height. */
function rest(t: VoidTile): Vec3 {
  const c = brokenCentre(t.col, t.row);
  return { x: c.x, y: VOID.top + brokenLift(t.col, t.row), z: c.z };
}

/** The hall as it was: every tile back in place, edge to edge (a new go at the mission). */
export function resetHall(v: VoidState): void {
  v.broken = false;
  for (const t of v.tiles) {
    [t.col, t.row] = t.group.slice(TILE_GROUP.length).split(',').map(Number);
    const c = hallCentre(t.col, t.row);
    Object.assign(t, { at: { x: c.x, y: VOID.top, z: c.z }, size: VOID.pitch, slide: null, state: 'here', t: 0, dropped: false, ringed: false, ringAt: -1, zap: -1, zapHit: false });
    place(t);
  }
}

/** Broken, at once (trying the fight again): the field as the cinematic left it, the fight from the start. */
export function breakAtOnce(v: VoidState): void {
  v.broken = true;
  v.phase = 'drift';
  v.cullIn = VOID.cullEvery[0];
  v.shiftIn = VOID.shiftEvery;
  v.ring = 0;
  v.ringT = 0;
  v.shift = null;
  v.zapIn = VOID.zap.first;
  for (const t of v.tiles) {
    t.zap = -1;
    t.zapHit = false;
    const [col, row] = t.group.slice(TILE_GROUP.length).split(',').map(Number);
    t.col = col;
    t.row = row;
    t.dropped = DROPPED.has(`${col},${row}`);
    t.ringed = false;
    t.ringAt = -1;
    t.slide = null;
    t.size = VOID.size;
    t.at = rest(t);
    t.state = t.dropped ? 'gone' : 'here';
    t.t = 0;
    place(t);
  }
}

/** The cinematic: the walls go, then the floor comes apart. `t`: seconds into CULL's intro. */
export function stepBreak(v: VoidState, t: number, dt: number, out: VoidOut): void {
  const c = VOID.cine;
  const before = t - dt;
  // The walls, one panel after another round the room
  v.walls.forEach((g, i) => {
    const at = c.wallsFrom + ((c.wallsTo - c.wallsFrom) * i) / v.walls.length;
    if (before < at && t >= at) out.walls.push(g);
  });
  if (before < c.breakFrom && t >= c.breakFrom) out.cracked = true;
  // The floor: each tile shrinks and spreads out to its spot, the middle ones first
  for (const k of v.tiles) {
    const home = hallCentre(k.col, k.row);
    const to = rest(k);
    const far = Math.hypot(home.x, home.z - FIELD_MIDDLE.z) / 20;
    const e = ease((t - c.breakFrom - far * 0.8) / (c.breakTo - c.breakFrom - 0.8));
    k.size = VOID.pitch + (VOID.size - VOID.pitch) * ease((t - c.breakFrom) / 0.5);
    k.at = { x: home.x + (to.x - home.x) * e, y: VOID.top + (to.y - VOID.top) * e, z: home.z + (to.z - home.z) * e };
    // Some drop away into the dark
    if (DROPPED.has(key(k))) {
      const d = (t - c.dropFrom - hash(k.col, k.row, 3) * (c.dropTo - c.dropFrom - 1)) / 1;
      if (d > 0 && !k.dropped) {
        k.dropped = true;
        k.state = 'warn';
        k.t = 0;
        out.warned.push({ ...k.at });
      }
      if (k.dropped && k.state === 'warn' && d > 0.6) {
        k.state = 'gone';
        k.t = 0;
        out.dropped.push({ ...k.at });
        out.changed = true;
      }
    }
    place(k);
  }
  if (t >= c.breakTo) v.broken = true;
}

/** A tile that's safe to be on (here, not marked, not about to go). */
const safe = (t: VoidTile) => !t.dropped && !t.ringed && t.state === 'here' && t.zap < 0;
const dist = (t: VoidTile, feet: Vec3) => Math.hypot(t.at.x - feet.x, t.at.z - feet.z);

/**
 * The tiles to zap: yours first, then the nearest others, as many as the phase says; but never so many that
 * there's no safe tile left within reach of you (not counting yours).
 */
export function pickZaps(v: VoidState, phase: number, feet: Vec3, standing: VoidTile | null): VoidTile[] {
  const z = VOID.zap;
  const pool = v.tiles.filter((t) => safe(t) && !t.slide && !v.shift?.tiles.includes(t) && dist(t, feet) < z.reach).sort((a, b) => dist(a, feet) - dist(b, feet));
  if (standing && pool.includes(standing)) {
    pool.splice(pool.indexOf(standing), 1);
    pool.unshift(standing);
  }
  const picks: VoidTile[] = [];
  const refuge = (t: VoidTile) => safe(t) && t !== standing && dist(t, feet) < z.safeReach;
  for (const t of pool) {
    if (picks.length >= z.count[phase]) break;
    const left = v.tiles.filter((k) => refuge(k) && k !== t && !picks.includes(k)).length;
    if (left < 1) continue;
    picks.push(t);
  }
  return picks;
}

/** The zap's burn has you: you're on the tile (or just over it) while it burns. */
export function zapHits(t: VoidTile, feet: Vec3): boolean {
  const h = t.size / 2;
  return !t.zapHit && t.zap >= VOID.zap.warn && Math.abs(feet.x - t.at.x) <= h && Math.abs(feet.z - t.at.z) <= h && feet.y > t.at.y - 0.2 && feet.y < t.at.y + 1.6;
}

/** Ring slots: angles round the middle. */
const RING = 8;

/** The fight: the floor keeps changing. `look`: where you look (flat), for the culls you don't see coming. */
export function stepVoid(v: VoidState, dt: number, phase: VoidPhase, ctx: { feet: Vec3; look: { x: number; z: number }; rng: () => number; standing: VoidTile | null; keep?: Vec3 | null }, out: VoidOut): void {
  v.time += dt;
  const p = PHASES.indexOf(phase);
  if (phase !== v.phase) {
    v.phase = phase;
    if (phase === 'ring') formRing(v, out);
  }
  const here = v.tiles.filter((t) => !t.dropped && !t.ringed);
  // Bobbing (not while sliding, not the near row: you step on from the deck)
  for (const t of here) {
    if (t.slide || t.ringAt >= 0) continue;
    const base = rest(t);
    const bob = t.row === VOID.rows - 1 ? 0 : Math.sin(v.time * 0.7 + t.bob) * VOID.bob[p];
    t.at = { ...t.at, y: base.y + bob };
  }
  // The ring: forming, then turning
  if (phase === 'ring') {
    v.ringT += dt;
    v.ring += dt * VOID.ringSpin * Math.min(1, v.ringT / VOID.ringForm);
    for (const t of here) {
      if (t.ringAt < 0) continue;
      const a = t.ringAt + v.ring;
      const to = { x: FIELD_MIDDLE.x + Math.sin(a) * VOID.ringRadius, y: VOID.top + VOID.ringLift + Math.sin(v.time * 1.1 + t.bob) * VOID.bob[2], z: FIELD_MIDDLE.z + Math.cos(a) * VOID.ringRadius };
      const k = Math.min(1, dt * 2.5 + (v.ringT > VOID.ringForm ? 1 : 0));
      t.at = { x: t.at.x + (to.x - t.at.x) * k, y: t.at.y + (to.y - t.at.y) * k, z: t.at.z + (to.z - t.at.z) * k };
    }
  }
  // Sliding lines
  for (const t of here) {
    if (!t.slide) continue;
    t.slide.t += dt;
    const e = ease(t.slide.t / t.slide.time);
    const lift = Math.sin(Math.min(1, t.slide.t / t.slide.time) * Math.PI) * 0.4;
    t.at = { x: t.slide.from.x + (t.slide.to.x - t.slide.from.x) * e, y: t.slide.from.y + (t.slide.to.y - t.slide.from.y) * e + lift, z: t.slide.from.z + (t.slide.to.z - t.slide.from.z) * e };
    if (t.slide.t >= t.slide.time) t.slide = null;
  }
  if (phase === 'shuffle') {
    if (v.shift) {
      v.shift.warn -= dt;
      if (v.shift.warn <= 0) {
        startShift(v, v.shift, out);
        v.shift = null;
      }
    } else if ((v.shiftIn -= dt) <= 0) {
      v.shiftIn = VOID.shiftEvery;
      v.shift = pickShift(v, ctx.rng);
    }
  }
  // Culls: a few at a time, mostly behind you; now and then the one you're on
  if ((v.cullIn -= dt) <= 0) {
    v.cullIn = VOID.cullEvery[p];
    const can = here.filter((t) => t.state === 'here' && t.zap < 0 && !t.slide && !(v.shift?.tiles.includes(t)) && !(phase === 'ring' && t.ringAt < 0) && !(ctx.keep && Math.hypot(t.at.x - ctx.keep.x, t.at.z - ctx.keep.z) < 1.5));
    const unseen = (t: VoidTile) => (t.at.x - ctx.feet.x) * ctx.look.x + (t.at.z - ctx.feet.z) * ctx.look.z < 0;
    const near = (t: VoidTile) => Math.hypot(t.at.x - ctx.feet.x, t.at.z - ctx.feet.z) < 14;
    const pool = can.filter((t) => unseen(t) && near(t) && t !== ctx.standing);
    const picks: VoidTile[] = [];
    // Yours, every other time or so (not the near row: that's your way back on)
    if (ctx.standing && can.includes(ctx.standing) && ctx.standing.row !== VOID.rows - 1 && ctx.rng() < 0.45) picks.push(ctx.standing);
    while (picks.length < VOID.cullCount[p] && pool.length) picks.push(...pool.splice(Math.floor(ctx.rng() * pool.length), 1));
    // While a zap's marked, leave a safe tile within reach of you, as the zap's own pick did (a cull just
    // after it took the last of them once)
    if (v.tiles.some((t) => t.zap >= 0)) {
      const refuge = (t: VoidTile) => safe(t) && t !== ctx.standing && dist(t, ctx.feet) < VOID.zap.safeReach;
      for (let i = picks.length - 1; i >= 0; i--) {
        if (v.tiles.filter((k) => refuge(k) && !picks.includes(k)).length < 1) picks.splice(i, 1);
      }
    }
    for (const t of picks) {
      t.state = 'warn';
      t.t = 0;
      t.goneFor = VOID.goneFor[p];
      out.warned.push({ ...t.at });
    }
  }
  // Zaps: selected round you (yours first), then burned
  if ((v.zapIn -= dt) <= 0) {
    v.zapIn = VOID.zap.every[p];
    for (const t of pickZaps(v, p, ctx.feet, ctx.standing)) {
      t.zap = 0;
      t.zapHit = false;
      out.zapMarked.push({ ...t.at });
    }
  }
  for (const t of v.tiles) {
    if (t.zap < 0) continue;
    if (t.dropped || t.ringed || t.state === 'gone') {
      t.zap = -1;
      continue;
    }
    const was = t.zap;
    t.zap += dt;
    if (was < VOID.zap.warn && t.zap >= VOID.zap.warn) out.zapped.push({ ...t.at });
    if (t.zap >= VOID.zap.warn + VOID.zap.burn) t.zap = -1;
  }
  // Each tile's state
  for (const t of v.tiles) {
    if (t.dropped) continue;
    t.t += dt;
    if (t.state === 'warn' && t.t >= VOID.warn[p]) {
      t.state = 'gone';
      t.t = 0;
      out.gone.push({ ...t.at });
      out.changed = true;
    } else if (t.state === 'gone' && !t.ringed && t.t >= t.goneFor) {
      t.state = 'back';
      t.t = 0;
      out.back.push({ ...t.at });
    } else if (t.state === 'back') {
      if (t.t >= VOID.backTime * 0.6 && t.t - dt < VOID.backTime * 0.6) out.changed = true;
      if (t.t >= VOID.backTime) {
        t.state = 'here';
        t.t = 0;
      }
    }
  }
  for (const t of v.tiles) place(t);
}

/** The ring: all but the middle, the way in, and eight round the middle go; those eight lift and turn. */
function formRing(v: VoidState, out: VoidOut): void {
  out.ringed = true;
  v.shift = null;
  v.ring = 0;
  v.ringT = 0;
  const live = v.tiles.filter((t) => !t.dropped);
  for (const t of live) {
    t.slide = null;
    t.zap = -1;
  }
  v.zapIn = Math.max(v.zapIn, VOID.ringForm + 0.5);
  const keep = (t: VoidTile) => t.col === mid && (t.row === mid || t.row >= VOID.rows - 2);
  // The eight nearest the ring's slots join it
  const free = live.filter((t) => !keep(t));
  for (let i = 0; i < RING; i++) {
    const a = (i / RING) * Math.PI * 2 + Math.PI / RING;
    const want = { x: FIELD_MIDDLE.x + Math.sin(a) * VOID.ringRadius, z: FIELD_MIDDLE.z + Math.cos(a) * VOID.ringRadius };
    let best: VoidTile | null = null, bd = Infinity;
    for (const t of free) {
      if (t.ringAt >= 0) continue;
      const d = Math.hypot(t.at.x - want.x, t.at.z - want.z);
      if (d < bd) {
        bd = d;
        best = t;
      }
    }
    if (best) best.ringAt = a;
    if (best && best.state !== 'here') {
      best.state = 'back';
      best.t = 0;
    }
  }
  // The rest: culled (a warning first), for as long as the ring lasts
  for (const t of free) {
    if (t.ringAt >= 0) continue;
    t.ringed = true;
    if (t.state === 'here' || t.state === 'back') {
      t.state = 'warn';
      t.t = 0;
      out.warned.push({ ...t.at });
    }
  }
  for (const t of live) if (keep(t)) {
    t.state = 'here';
    t.t = 0;
  }
  // Ringed tiles go once their warning's out (stepVoid's states), and stay gone
  for (const t of v.tiles) if (t.ringed) t.goneFor = Infinity;
}

/** Picks a row or column to slide one slot along: the far end blinks across to the near end. */
function pickShift(v: VoidState, rng: () => number): VoidState['shift'] {
  const live = v.tiles.filter((t) => !t.dropped && !t.ringed && t.state === 'here' && !t.slide);
  const byRow = rng() < 0.5;
  // Not the near row (your way back on)
  const line = Math.floor(rng() * (byRow ? VOID.rows - 1 : VOID.cols));
  const tiles = live.filter((t) => (byRow ? t.row === line : t.col === line && t.row < VOID.rows - 1));
  if (tiles.length < 2) return null;
  const s = rng() < 0.5 ? 1 : -1;
  return { tiles, dir: byRow ? { x: s, z: 0 } : { x: 0, z: s }, warn: VOID.shiftWarn };
}

function startShift(v: VoidState, s: NonNullable<VoidState['shift']>, out: VoidOut): void {
  const byRow = s.dir.x !== 0;
  const n = byRow ? VOID.cols : VOID.rows - 1;
  const taken = new Set(v.tiles.filter((t) => !t.dropped && !t.ringed && !s.tiles.includes(t)).map(key));
  let mx = 0, mz = 0;
  for (const t of s.tiles) {
    const from = { ...t.at };
    let col = t.col, row = t.row;
    if (byRow) col = (col + s.dir.x + n) % n;
    else row = (row + s.dir.z + n) % n;
    if (taken.has(`${col},${row}`)) continue; // (something's there: it stays)
    const wrap = byRow ? Math.abs(col - t.col) > 1 : Math.abs(row - t.row) > 1;
    t.col = col;
    t.row = row;
    const to = rest(t);
    if (wrap) {
      // Off one end, back at the other: it blinks across
      t.at = to;
      t.state = 'back';
      t.t = 0;
      out.back.push({ ...to });
      out.changed = true;
    } else t.slide = { from, to, t: 0, time: VOID.shiftTime };
    mx += to.x / s.tiles.length;
    mz += to.z / s.tiles.length;
  }
  out.shifted = { x: mx, y: VOID.top, z: mz };
}

/** The tile you're standing on, if any. */
export function tileUnder(v: VoidState, feet: Vec3): VoidTile | null {
  for (const t of v.tiles) {
    if (!tileSolid(t)) continue;
    const h = t.size / 2 + 0.3;
    if (Math.abs(feet.x - t.at.x) <= h && Math.abs(feet.z - t.at.z) <= h && Math.abs(feet.y - t.at.y) < 0.2) return t;
  }
  return null;
}

/** Is a point over the arena (where the fight starts when you walk in)? */
export function inVoid(feet: Vec3): boolean {
  return feet.x > HALL.x0 + 0.5 && feet.x < HALL.x1 - 0.5 && feet.z < HALL.z1 - 1.5 && feet.z > FIELD.z0 - 2 && Math.abs(feet.y - VOID.top) < 3;
}

export const emptyVoidOut = (): VoidOut => ({ walls: [], warned: [], gone: [], back: [], dropped: [], shifted: null, cracked: false, ringed: false, changed: false, zapMarked: [], zapped: [] });
