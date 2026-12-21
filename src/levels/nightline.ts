// THE NIGHT LINE: CONTINUITY (round 176; bigger and wilder in round 179). SPLINE's line, at night: rails high over
// the city, and you ride them the whole way, never off them for long, to SPLINE's roundhouse at the end. A grind run
// (Level.grindRun): you're never slower than RUN_MIN on a rail, the camera keeps behind you, and falling you're
// drawn toward the rail under you.
//
// The route (src/game/runHazards.ts Route) turns across the city, about 2.6 km of it:
//  - The warm-up: north, downhill off the platform. Crates (hop round them: jump with the stick to a side), a low
//    beam (jump it).
//  - The breaks, on a long S: rails with gaps in them, the first chasers (bombers that keep up with you and lob
//    bombs where you're going: a red ring on the rail). A high beam: kneel (the slide button's boost) under it.
//  - Hard right, east down the boulevard: an oncoming train comes down a rail at you (hop off its rail); sweepers
//    (gates sliding across the rails); the first drop (two hooks: swing it on the Ray Line).
//  - The fork: the left rail climbs away to the high line over the rooftops, on its own: gaps to jump, beams, a
//    drop to swing, big pickups. The other two stay low: lasers (on and off), another train. They meet again.
//  - Hard left, north, and up: to the tower. The line spirals down round it, and SPLINE culls the rails as you
//    come (a piece flickers out: be on another).
//  - The grand drop: three hooks in a row. The tiers on an S (three rails at three heights). The last dash: a
//    laser gauntlet, a sweeper, one more swing, down to SPLINE's door.
// Everything's placed by how far along the route it is (s, metres), and by lane (-1 left, 0, 1 right).
// Drawn round it: src/render/nightline.ts (the steel, lamps, the city, the tower, the hazards). Lines: RAILYARD in
// src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import { type Rail, nearestOnRail } from '../game/grind';
import type { Block, BlockKind, Checkpoint, Level, PickupSpawn } from '../game/level';
import { type Frame, type Leg, Route, type RunHazard } from '../game/runHazards';
import { LAP, SPLINE, createSpline } from '../game/spline';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });
const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const deg = Math.PI / 180;

/** How far apart the rails are (m), and the slowest (and the least you catch one at) you ride them. */
export const LANE = 3.4;
export const RUN_MIN = 14;
export const RUN_CATCH = 17;

/** The route: from the platform's end (z 36), north; its legs. */
const LEGS: Leg[] = [
  { len: 250 }, // the warm-up
  { len: 110, turn: 18 * deg }, { len: 110, turn: -18 * deg }, // the breaks' S
  { len: 70 },
  { len: 120, turn: 90 * deg }, // hard right: east
  { len: 420 }, // the boulevard
  { len: 340 }, // the fork
  { len: 120, turn: -90 * deg }, // hard left: north
  { len: 110 }, // up to the tower
  { len: 302, turn: 360 * deg }, // round it, down
  { len: 130 },
  { len: 118 }, // the grand drop
  { len: 110, turn: -22 * deg }, { len: 110, turn: 22 * deg }, // the tiers' S
  { len: 220 }, // the last dash
];
export const ROUTE = new Route(0, 36, 0, LEGS);
export const S_END = ROUTE.length;

type Keys = [number, number][];
/** Straight lines between keyframes (s, y), s going up. */
function at(keys: Keys, s: number): number {
  if (s <= keys[0][0]) return keys[0][1];
  for (let i = 0; i + 1 < keys.length; i++) {
    const [s0, y0] = keys[i], [s1, y1] = keys[i + 1];
    if (s >= s0 && s <= s1) return y0 + ((y1 - y0) * (s - s0)) / (s1 - s0);
  }
  return keys[keys.length - 1][1];
}

/** The middle rail's height along the route. */
const BASE: Keys = [
  [0, 0.6], [26, 0.6], [246, -6], [520, -6], [560, -3], [660, 0], [940, 0], [1000, -3],
  [1470, -3], [1650, 16], [1952, -4], [2082, -4], [2200, -6], [2420, -6], [2502, -6], [2528, 4], [2530, 4], [2566, 2],
  [2620, 0.6], [S_END, 0.6],
];
/** Where the rails part (left up, right down): the tiers. */
const PART: Keys = [[2215, 0], [2245, 4], [2385, 4], [2410, 0]];
/** The fork: the left rail away to the high line (out to the left, and up), and back. */
export const FORK = { from: 1085, out: 1145, back: 1345, to: 1405 };
const FORK_OFF: Keys = [[FORK.from, 0], [FORK.out, -22], [FORK.back, -22], [FORK.to, 0]];
const FORK_UP: Keys = [[FORK.from, 0], [FORK.out, 11], [FORK.back, 11], [FORK.to, 0]];

export type Lane = -1 | 0 | 1;
export const LANES: Lane[] = [-1, 0, 1];
/** A lane's offset across the route (m, + right), and its rail's height. */
export function laneLat(lane: Lane, s: number): number {
  return lane * LANE + (lane === -1 ? at(FORK_OFF, s) : 0);
}
export function laneY(lane: Lane, s: number): number {
  return at(BASE, s) - lane * at(PART, s) + (lane === -1 ? at(FORK_UP, s) : 0);
}
/** The top of a lane's rail, s along the route. */
export function lanePos(lane: Lane, s: number): Vec3 {
  const p = ROUTE.at(s), l = laneLat(lane, s);
  return v(p.x + p.r.x * l, laneY(lane, s), p.z + p.r.z * l);
}
/** The route at s, facing along it, at the middle rail's top. */
export function frame(s: number): Frame {
  const p = ROUTE.at(s);
  return { at: v(p.x, laneY(0, s), p.z), f: p.f, r: p.r };
}

// ---- Where the rails aren't --------------------------------------------------------------------------------------

/**
 * The drops: the rails (these lanes) end at `from`, and start again at `to`; rows of hooks over them (s, how high
 * over the rails at `from`): a hook over each lane (the Ray Line takes the one you're looking at).
 */
export interface Drop {
  from: number;
  to: number;
  lanes: Lane[];
  hooks: [number, number][];
}
export const DROPS: Drop[] = [
  { from: 940, to: 1000, lanes: LANES, hooks: [[952, 9], [978, 9.5]] },
  { from: 1250, to: 1296, lanes: [-1], hooks: [[1262, 9], [1282, 11]] }, // (the high line's)
  { from: 2082, to: 2200, lanes: LANES, hooks: [[2098, 9], [2130, 10], [2162, 9.5]] },
  { from: 2530, to: 2566, lanes: LANES, hooks: [[2546, 9]] },
];
export const HOOKS: Vec3[] = DROPS.flatMap((d) =>
  d.hooks.flatMap(([s, up]) =>
    d.lanes.map((l) => {
      const p = lanePos(l, s);
      return v(p.x, laneY(l, d.from) + up, p.z);
    }),
  ),
);

/** Each rail's breaks (s from, to): a gap in it, to be off it for. */
const BREAKS: Record<Lane, [number, number][]> = {
  [-1]: [[332, 350], [410, 426]],
  [0]: [[250, 268], [370, 386]],
  [1]: [[295, 315], [410, 426]],
};
/** The high line's gaps: short, to jump. */
export const JUMPS: [number, number][] = [[1170, 1176], [1206, 1212], [1320, 1326]];
/** The culled rails (round the tower): [lane, from, to]; each flickers out as you come within CULL_AHEAD of it. */
export const CULLS: [Lane, number, number][] = [
  [0, 1690, 1725], [1, 1745, 1780], [-1, 1805, 1840], [0, 1860, 1890], [1, 1910, 1940],
];
export const CULL_AHEAD = 55;

/** The pieces of one lane's rail: [from, to, culled?] (less its breaks, jumps and the drops). */
function laneSpans(lane: Lane): [number, number, boolean][] {
  const cuts: [number, number][] = [
    ...BREAKS[lane],
    ...(lane === -1 ? JUMPS : []),
    ...DROPS.filter((d) => d.lanes.includes(lane)).map((d) => [d.from, d.to] as [number, number]),
  ].sort((a, b) => a[0] - b[0]);
  const plain: [number, number][] = [];
  let s = 0;
  for (const [a, b] of cuts) {
    if (a > s) plain.push([s, a]);
    s = Math.max(s, b);
  }
  plain.push([s, S_END]);
  // ...and the culled pieces cut out of them, as rails of their own
  const out: [number, number, boolean][] = [];
  for (const [a, b] of plain) {
    let x = a;
    for (const [l, c0, c1] of CULLS) {
      if (l !== lane || c1 <= a || c0 >= b) continue;
      if (c0 > x) out.push([x, c0, false]);
      out.push([Math.max(c0, a), Math.min(c1, b), true]);
      x = Math.min(c1, b);
    }
    if (b > x) out.push([x, b, false]);
  }
  return out;
}

/** A rail down one lane from s0 to s1, a point every 2.5 m or so. */
function laneRail(lane: Lane, s0: number, s1: number): Rail {
  const n = Math.max(1, Math.ceil((s1 - s0) / 2.5));
  const points: Vec3[] = [];
  for (let i = 0; i <= n; i++) points.push(lanePos(lane, s0 + ((s1 - s0) * i) / n));
  return { points };
}
/** Every rail, and what each is: its lane, where it starts and ends along the route, whether it's culled. */
export const RAIL_INFO: { lane: Lane; from: number; to: number; cull: boolean; rail: Rail }[] = LANES.flatMap((l) =>
  laneSpans(l).map(([a, b, cull]) => ({ lane: l, from: a, to: b, cull, rail: laneRail(l, a, b) })),
);
export const RAILS: Rail[] = RAIL_INFO.map((r) => r.rail);
/** The rail in this lane here, if any (culled or not). */
export function railOf(lane: Lane, s: number) {
  return RAIL_INFO.find((r) => r.lane === lane && s >= r.from && s <= r.to);
}
/** Is there rail in this lane here (culled or not)? */
export function railAt(lane: Lane, s: number): boolean {
  return !!railOf(lane, s);
}

// ---- What's on the rails -------------------------------------------------------------------------------------------

/** A crate on a rail (square, so it sits right on a curve): hop round it. */
export const CRATE = { half: 1.0, under: 0.3, up: 1.6 };
/** Beams across the rails: a low one (jump it), a high one (kneel under it: boosting). */
export const LOW_BEAM = { from: 0.25, to: 1.0 };
export const HIGH_BEAM = { from: 1.15, to: 2.6 };

/** The crates: [s, lanes]. */
export const CRATES: [number, Lane[]][] = [
  [30, [0]], [62, [-1]], [92, [0, 1]], [125, [-1]], [185, [1, 0]],
  [280, [-1]], [360, [0]],
  [580, [0]], [610, [-1]], [640, [1]],
  [700, [-1, 0]], [760, [-1]], [905, [1]], [1050, [0]],
  [1180, [1]], [1235, [0]],
  [1450, [1]], [1500, [-1, 0]], [1625, [0]],
  [1765, [0]],
  [2030, [-1, 1]],
  [2270, [0]], [2300, [-1]], [2330, [1]], [2360, [0, -1]],
];
/** Beams: [s, which lanes] (on the straights, square across them). */
export const LOW_BEAMS: [number, Lane[]][] = [[150, LANES], [890, LANES], [1190, [-1]], [1590, LANES], [2060, LANES]];
export const HIGH_BEAMS: [number, Lane[]][] = [[510, LANES], [1072, LANES], [1232, [-1]], [2000, LANES]];

/** Is the route square to the map here (north, south, east, west)? (Beams are boxes.) */
const square = (s: number) => Math.abs(Math.sin(2 * ROUTE.at(s).yaw)) < 0.03;

function crate(lane: Lane, s: number): Block {
  const p = lanePos(lane, s), h = CRATE.half;
  return block('block', box(p.x - h, p.y - CRATE.under, p.z - h, p.x + h, p.y + CRATE.up, p.z + h), { look: 'hazard', crash: true });
}
function beam(s: number, lanes: Lane[], b: { from: number; to: number }): Block {
  if (!square(s)) throw new Error(`a beam at ${s} isn't on a straight`);
  const r = ROUTE.at(s), y = laneY(lanes[0], s);
  const ends = lanes.flatMap((l) => {
    const p = lanePos(l, s);
    return [v(p.x - r.r.x * 1.6, 0, p.z - r.r.z * 1.6), v(p.x + r.r.x * 1.6, 0, p.z + r.r.z * 1.6)];
  });
  const t = 0.35;
  const x0 = Math.min(...ends.map((e) => e.x)) - Math.abs(r.f.x) * t, x1 = Math.max(...ends.map((e) => e.x)) + Math.abs(r.f.x) * t;
  const z0 = Math.min(...ends.map((e) => e.z)) - Math.abs(r.f.z) * t, z1 = Math.max(...ends.map((e) => e.z)) + Math.abs(r.f.z) * t;
  return block('block', box(x0, y + b.from, z0, x1, y + b.to, z1), { look: 'hazard', crash: true });
}

/** The oncoming trains: [lane, woken as you pass s, its head starts at s, how fast, how many cars]. */
export const TRAINS: [Lane, number, number, number, number][] = [
  [1, 690, 880, 22, 4],
  [1, 1225, 1395, 18, 3],
];
/** The sweepers: [s, period (s), phase (s)]: across all three, from the left rail to the right and back. */
export const SWEEPS: [number, number, number][] = [[840, 2.2, 0], [875, 2.2, 1.1], [2496, 2.0, 0.5]];
/** The lasers: [s, lane, phase (s)]: each on for LASER.on of every LASER.period. */
export const LASERS: [number, Lane, number][] = [
  [1115, 0, 0], [1135, 1, 0.8], [1155, 0, 0.4],
  [1365, 0, 0], [1385, 1, 0.8],
  [2440, 0, 0], [2462, -1, 0.5], [2462, 1, 0.5], [2484, 0, 1.0],
];
export const LASER = { period: 1.6, on: 0.8 };

const railRef = (lane: Lane, s: number) => {
  const r = railOf(lane, s);
  if (!r) throw new Error(`no rail in lane ${lane} at ${s}`);
  return r.rail;
};
export const HAZARDS: RunHazard[] = [
  ...TRAINS.map(([l, wake, from, speed, cars]): RunHazard => {
    const rail = railRef(l, from);
    return { kind: 'train', rail, from: nearestOnRail(rail, lanePos(l, from)).s, len: cars * 12.5 - 1, speed, wake: lanePos(0, wake), wakeDist: 10 };
  }),
  ...SWEEPS.map(([s, period, phase]): RunHazard => ({ kind: 'sweep', frame: frame(s), centre: 0, reach: LANE, period, phase })),
  ...LASERS.map(([s, l, phase]): RunHazard => ({ kind: 'laser', frame: frame(s), lat: laneLat(l, s), period: LASER.period, on: LASER.on, phase })),
  ...RAIL_INFO.filter((r) => r.cull).map((r): RunHazard => ({ kind: 'cull', rail: r.rail, wake: r.rail.points[0], wakeDist: CULL_AHEAD })),
];

// ---- The platform, the roundhouse ---------------------------------------------------------------------------------

export const STREET = -60;
export const PLATFORM = box(-8, -2, 18, 8, 0, 66);
const END = ROUTE.at(S_END);
/** The apron in front of SPLINE's door (the rails come down over it). */
export const APRON = box(END.x - 9, -2, END.z - 32, END.x + 9, 0, END.z + 8);
/** SPLINE's roundhouse: across (its middle, half its width), its door's end (south) and its open one (north); its walls. */
export const YARD = { x: END.x, half: 20, south: APRON.min.z - 2, north: APRON.min.z - 26, y: 0, wall: 13 };
const X = YARD.x;
export const YARD_DOOR = box(X - 4, 0, YARD.south, X + 4, 8, APRON.min.z);
/** Where its spurs, off the roundhouse's open end, come down onto its circuit (src/game/spline.ts): heading north. */
export const SPLINE_POS: Vec3 = { x: YARD.x, y: YARD.y - 5, z: YARD.north - SPLINE.spur };

const Y = YARD, W = Y.wall;
const roundhouse: Block[] = [
  block('floor', APRON, { look: 'concrete' }),
  block('floor', box(X - Y.half, -2, Y.north, X + Y.half, 0, Y.south), { look: 'concrete' }),
  // What it stands on, down to the street
  block('wall', box(X - Y.half + 1, STREET, Y.north + 2, X + Y.half - 1, -2, APRON.min.z - 1), { look: 'boxcar' }),
  // Its sides, and the end with the door in it; the other end's open, and the rails go out of it into the night
  block('wall', box(X - Y.half - 2, -2, Y.north, X - Y.half, W, APRON.min.z), { look: 'boxcar' }),
  block('wall', box(X + Y.half, -2, Y.north, X + Y.half + 2, W, APRON.min.z), { look: 'boxcar' }),
  block('wall', box(X - Y.half, -2, Y.south, X - 4, W, APRON.min.z), { look: 'boxcar' }),
  block('wall', box(X + 4, -2, Y.south, X + Y.half, W, APRON.min.z), { look: 'boxcar' }),
  block('wall', box(X - 4, 8, Y.south, X + 4, W, APRON.min.z), { look: 'boxcar' }),
  // The mouth's frame
  block('wall', box(X - Y.half, 0, Y.north, X - Y.half + 4, W, Y.north + 1.5), { look: 'boxcar' }),
  block('wall', box(X + Y.half - 4, 0, Y.north, X + Y.half, W, Y.north + 1.5), { look: 'boxcar' }),
  block('wall', box(X - Y.half + 4, W - 2.5, Y.north, X + Y.half - 4, W, Y.north + 1.5), { look: 'boxcar' }),
  // The door's threshold: floor right through under it (no gap to drop into and wedge under it)
  block('floor', box(X - 4, -2, Y.south, X + 4, 0, APRON.min.z), { look: 'concrete' }),
  // Crates, back in its corners
  ...[-1, 1].map((sx) => block('block', box(X + sx * 16.5 - 2, 0, Y.south - 6, X + sx * 16.5 + 2, 3, Y.south - 2), { look: 'planks' })),
  // The apron's sides: a low wall, so coming off the rails fast you stay on it
  block('wall', box(X - 11, 0, APRON.min.z, X - 9, 2.5, APRON.max.z), { look: 'concrete' }),
  block('wall', box(X + 9, 0, APRON.min.z, X + 11, 2.5, APRON.max.z), { look: 'concrete' }),
];

const blocks: Block[] = [
  // The platform: its edge, a shelter
  block('floor', PLATFORM, { look: 'concrete' }),
  block('wall', box(-8.5, 0, 52, -6.5, 3.4, 62), { look: 'concrete' }),
  block('block', box(-8, 3.4, 50, 0, 3.8, 64), { look: 'plate' }),
  ...CRATES.flatMap(([s, lanes]) => lanes.map((l) => crate(l, s))),
  ...LOW_BEAMS.map(([s, lanes]) => beam(s, lanes, LOW_BEAM)),
  ...HIGH_BEAMS.map(([s, lanes]) => beam(s, lanes, HIGH_BEAM)),
  ...roundhouse,
];

// ---- The steel, the tower, the city (drawn: src/render/nightline.ts; not solid) ----------------------------------

/** Every rail's points, in a grid (20 m cells): what's near a spot. */
const GRID = new Map<string, Vec3[]>();
/** SPLINE's circuit, past the roundhouse (it draws it; here so the city keeps clear of it). */
export const CIRCUIT = createSpline(SPLINE_POS);
for (const r of [...RAILS, ...CIRCUIT.lanes, ...CIRCUIT.spurs!]) for (const p of r.points) {
  const k = `${Math.floor(p.x / 20)},${Math.floor(p.z / 20)}`;
  const list = GRID.get(k);
  if (list) list.push(p);
  else GRID.set(k, [p]);
}
/** The rail points within `d` (flat) of a spot. */
export function railsNear(x: number, z: number, d: number): Vec3[] {
  const out: Vec3[] = [];
  const n = Math.ceil(d / 20);
  const cx = Math.floor(x / 20), cz = Math.floor(z / 20);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    for (const p of GRID.get(`${cx + i},${cz + j}`) ?? []) if (Math.hypot(p.x - x, p.z - z) < d) out.push(p);
  }
  return out;
}

/**
 * The bents holding the rails up (every 24 m): a beam under each group of rails side by side, and a leg down to the
 * street at each end (not where a leg would come down through a rail below: the tower's spiral).
 */
export interface Bent {
  a: Vec3;
  b: Vec3;
  legs: Vec3[];
}
function bents(): Bent[] {
  const out: Bent[] = [];
  for (let s = 12; s < S_END - 10; s += 24) {
    const here = LANES.filter((l) => railAt(l, s)).map((l) => ({ l, p: lanePos(l, s) }));
    // Group the rails that are side by side (the high line's out on its own)
    const groups: (typeof here)[] = [];
    for (const h of here) {
      const g = groups.find((k) => Math.abs(laneLat(k[k.length - 1].l, s) - laneLat(h.l, s)) < LANE * 1.6);
      if (g) g.push(h);
      else groups.push([h]);
    }
    const r = ROUTE.at(s).r;
    for (const g of groups) {
      const low = Math.min(...g.map((k) => k.p.y)) - 1.6;
      const first = g[0].p, last = g[g.length - 1].p;
      const w = g.length > 1 ? 2.2 : 3.2; // (a rail on its own: its legs a little further out, its lamps out of your face)
      const a = v(first.x - r.x * w, low, first.z - r.z * w), b = v(last.x + r.x * w, low, last.z + r.z * w);
      const legs = [a, b].filter((q) => !railsNear(q.x, q.z, 4).some((p) => p.y < q.y - 2));
      out.push({ a, b, legs });
    }
  }
  return out;
}
export const BENTS = bents();

/** The tower the line spirals round: its middle, its radius, its top. */
const SPIRAL_AT = LEGS.slice(0, 9).reduce((t, l) => t + l.len, 0);
const SPIRAL_R = LEGS[9].len / (2 * Math.PI);
export const TOWER = (() => {
  const p = ROUTE.at(SPIRAL_AT);
  return { x: p.x + p.r.x * SPIRAL_R, z: p.z + p.r.z * SPIRAL_R, radius: SPIRAL_R - LANE - 14, top: 62 };
})();

/** The city round the line: towers, kept clear of it (well below it close in; taller further off). */
function city(): Box[] {
  let seed = 179;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out: Box[] = [];
  const yard = box(YARD.x - YARD.half - 10, -99, YARD.north - 4, YARD.x + YARD.half + 10, 99, APRON.max.z + 14);
  const platform = box(-24, -99, 0, 24, 99, 90);
  // Along the line, and round SPLINE's circuit past it
  const along: { x: number; z: number; r: { x: number; z: number } }[] = [];
  for (let s = -40; s < S_END + 40; s += 9 + rand() * 6) along.push(ROUTE.at(s));
  for (let s = 0; s < LAP; s += 11 + rand() * 6) along.push(CIRCUIT.route.at(s));
  for (const p of along) {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        if (rand() < 0.2) continue;
        const w = 9 + rand() * 12, d = 9 + rand() * 12;
        const off = side * (14 + k * 17 + rand() * 8 + w / 2);
        const x = p.x + p.r.x * off, z = p.z + p.r.z * off;
        if (Math.hypot(x - TOWER.x, z - TOWER.z) < TOWER.radius + 12) continue;
        const b = box(x - w / 2, STREET, z - d / 2, x + w / 2, 0, z + d / 2);
        if ([yard, platform].some((q) => b.max.x > q.min.x && b.min.x < q.max.x && b.max.z > q.min.z && b.min.z < q.max.z)) continue;
        // How high it can go: well below any rail close by; up past them further off
        const reach = Math.hypot(w, d) / 2;
        const close = railsNear(x, z, reach + 10), mid = railsNear(x, z, reach + 30);
        let top = STREET + 20 + rand() * (k === 0 ? 40 : 90);
        if (mid.length) top = Math.min(top, Math.min(...mid.map((q) => q.y)) + 18);
        if (close.length) top = Math.min(top, Math.min(...close.map((q) => q.y)) - 14, -28);
        if (top < STREET + 8) continue;
        b.max.y = top;
        if (out.some((q) => b.max.x > q.min.x + 1 && b.min.x < q.max.x - 1 && b.max.z > q.min.z + 1 && b.min.z < q.max.z - 1)) continue;
        out.push(b);
      }
    }
  }
  return out;
}
export const CITY = city();

// ---- Who's out, what's to pick up, where you come back ------------------------------------------------------------

/** Chasers, waiting over the line (each wakes as you come by, chases you down it). */
const chaser = (side: 1 | -1, s: number): EnemySpawn => {
  const p = ROUTE.at(s);
  return { kind: 'bomber', chase: true, pos: v(p.x + p.r.x * side * 6, laneY(0, s) + 9, p.z + p.r.z * side * 6) };
};
export const CHASERS: EnemySpawn[] = [
  chaser(-1, 300), chaser(1, 318),
  chaser(1, 1012), chaser(-1, 1032),
  chaser(1, 1440),
  chaser(-1, 1700), chaser(1, 1800),
  chaser(-1, 2240), chaser(1, 2280),
];

const onRail = (lane: Lane, s: number, big = false): PickupSpawn => {
  const p = lanePos(lane, s);
  return { pos: v(p.x, p.y + 1.1, p.z), big };
};
const pickups: PickupSpawn[] = [
  onRail(1, 62), onRail(-1, 92), onRail(1, 125),
  onRail(1, 360), onRail(0, 520, true),
  onRail(0, 760), onRail(-1, 905),
  onRail(0, 1020, true),
  onRail(-1, 1160), onRail(-1, 1198, true), onRail(-1, 1240), onRail(-1, 1310, true), onRail(-1, 1336), // (the high line's)
  onRail(1, 1160), onRail(0, 1300),
  onRail(0, 1520), onRail(-1, 1765), onRail(-1, 1875, true),
  onRail(0, 2015), onRail(-1, 2285), onRail(1, 2360),
  onRail(0, 2600, true),
];

/** Over the middle rail, a little up: you come back dropping onto it (and away along it). */
function over(s: number, lane: Lane = 0): Checkpoint {
  const p = lanePos(lane, s), h = LANE + 3;
  return { area: box(p.x - h, p.y - 3, p.z - h, p.x + h, p.y + 7, p.z + h), spawn: v(p.x, p.y + 1.2, p.z), yaw: ROUTE.at(s).yaw };
}
export const CHECKPOINTS: Checkpoint[] = [
  { area: null, spawn: v(0, 0, 58), yaw: 0 },
  over(230), over(490), over(668), over(1008), over(1090), over(1440), over(1660), over(1965), over(2205), over(2425),
  { area: APRON, spawn: v(X, 0, APRON.max.z - 14), yaw: 0 },
  { area: box(X - YARD.half, -1, YARD.north, X + YARD.half, 4, YARD.south - 1), spawn: v(X, 0, YARD.north + 8), yaw: 0 }, // (in its roundhouse: a retry's straight back at it)
];

/** A box round a lane's rail at s (or between the middle and right: 0.5): a story beat as you come by. */
const trigger = (id: string, s: number, lane: Lane | 0.5 = 0, half = 12) => {
  const a = lanePos(lane === 0.5 ? 0 : lane, s), b = lanePos(lane === 0.5 ? 1 : lane, s);
  const p = v((a.x + b.x) / 2, a.y, (a.z + b.z) / 2);
  return { id, areas: [box(p.x - half, p.y - 8, p.z - half, p.x + half, p.y + 10, p.z + half)] };
};

/** Where along the route a point is (s), how far across (+ right) and up from the middle rail, and the lane it's
 *  nearest: the nearest point on the route (searched near `hint`, if given). */
export function project(p: Vec3, hint?: number): { s: number; lat: number; up: number; lane: Lane } {
  let best = 0, bestD = Infinity;
  const [a, b] = hint === undefined ? [-20, S_END + 20] : [hint - 40, hint + 40];
  for (let s = a; s <= b; s += 1) {
    const q = ROUTE.at(s);
    // (how far along from it, how far out past the widest the rails go, a little for how far across and up)
    const lat = (p.x - q.x) * q.r.x + (p.z - q.z) * q.r.z, ahead = (p.x - q.x) * q.f.x + (p.z - q.z) * q.f.z;
    const d = Math.abs(ahead) + Math.max(0, Math.abs(lat) - 27) * 2 + Math.abs(lat) * 0.05 + Math.abs(p.y - laneY(0, s)) * 0.3;
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  const q = ROUTE.at(best);
  const lat = (p.x - q.x) * q.r.x + (p.z - q.z) * q.r.z;
  const off = (l: Lane) => Math.hypot(laneLat(l, best) - lat, (laneY(l, best) - p.y) * 0.5);
  const lane = LANES.slice().sort((x, y) => off(x) - off(y))[0];
  return { s: best, lat, up: p.y - laneY(0, best), lane };
}

export const NIGHTLINE_LEVEL: Level = {
  name: 'CONTINUITY',
  theme: {
    skyTop: '#03040f',
    skyHorizon: '#1c2552', // night, the city's glow low down
    fog: '#0d1530',
    fogNear: 50,
    fogFar: 260,
    floor: '#3a3c48',
    wall: '#2e3450',
    platform: '#c8a040',
    block: '#5a3a48',
    water: '#2aa8c0',
    sun: { colour: '#9fb8ff', intensity: 1.1, from: [0.4, 0.65, -0.5] }, // the moon
    ambient: { sky: '#4a5aa0', ground: '#141826', intensity: 0.85 },
  },
  blocks,
  spawn: CHECKPOINTS[0].spawn,
  spawnYaw: 0,
  killY: -32, // (SPLINE's circuit dips to 21 m down)
  checkpoints: CHECKPOINTS,
  enemies: CHASERS,
  pickups,
  doors: [{ box: YARD_DOOR, axis: 'z' }],
  water: [],
  goal: null,
  boss: { kind: 'spline', pos: SPLINE_POS, arena: [] },
  rails: RAILS,
  anchors: HOOKS,
  swingAnchors: true,
  grindRun: { min: RUN_MIN, catch: RUN_CATCH, hazards: HAZARDS },
  triggers: [
    { id: 'railStart', areas: [box(-8, -1, 40, 8, 4, 50)] },
    trigger('nlHop', 14),
    trigger('nlJump', 136),
    trigger('nlBreaks', 230),
    trigger('nlChase', 292),
    trigger('nlKneel', 494),
    trigger('nlTurn', 548),
    trigger('nlTrain', 690),
    trigger('nlSweep', 818),
    trigger('nlSwing', 922),
    trigger('nlAlley', 1004),
    trigger('nlFork', 1066),
    trigger('nlLasers', 1100, 0.5, 5),
    trigger('nlRoof', 1152, -1, 8),
    trigger('nlTower', 1620),
    trigger('nlCull', 1668),
    trigger('nlGrand', 2066),
    trigger('nlTiers', 2210),
    trigger('nlFinal', 2428),
    { id: 'railYard', areas: [APRON] },
  ],
  props: [],
  // The city's drawn round the line (src/render/nightline.ts); the street a long way down
  scenery: { seed: 11, wallsFrom: 99, skyline: false, mesas: false, birds: 0, stacks: 0, litWindows: 0.55, street: { y: STREET, colour: '#141622' }, dust: '#9ab8ff' },
};
