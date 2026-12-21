// THE NIGHT LINE: CONTINUITY (round 176; it replaced the old rail yard). SPLINE's line, at night: three rails side
// by side, high over the city, and you ride them the whole way, never off them for long, to SPLINE's roundhouse at
// the end. A grind run (Level.grindRun): you're never slower than RUN_MIN on a rail, the camera keeps behind you,
// and falling you're drawn toward the rail under you.
//  - Hop across (jump with the stick to a side, or flick it): onto the next rail that way, up or down to it
//    (src/game/grind.ts planHop).
//  - Crates on a rail, a freight train on one: hop round them. A low beam across them all: jump it. A high beam:
//    kneel low (the slide button's boost) and go under. Through one and you crash (hurt, slowed).
//  - Rails break (a gap in one, or two): be on another.
//  - Chasers (bombers that keep up with you) lob bombs at where you're going: a red ring on the rail. Hop off it.
//  - The rails run out over a drop: off the end, and the Ray Line finds the hook ahead of you; swing, let go,
//    down onto the rails past the drop. The grand drop: three hooks in a row.
// In from the south (z down): the platform; the warm-up (downhill); the breaks; the heights (the rails part, one up,
// one down, round a train on the middle one); the first drop; the chase; the tiers (three rails at three heights);
// the grand drop; the last dash (up, and down to the apron); SPLINE's roundhouse.
// Built in code: the centre line (cx), each lane's height (keyframes), its breaks; the rails sampled from them.
// Drawn round it: src/render/nightline.ts (lamps, the barriers' warning lights). Lines: RAILYARD in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Rail } from '../game/grind';
import type { Block, BlockKind, Checkpoint, Level, PickupSpawn } from '../game/level';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });
const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

/** How far apart the rails are (m), and the slowest (and the least you catch one at) you ride them. */
export const LANE = 3.4;
export const RUN_MIN = 14;
export const RUN_CATCH = 17;
/** Where the rails start (on the platform), and where they end (over the apron, in front of SPLINE's door). */
export const Z_START = 36;
export const Z_END = -1800;

/** The line's centre: a long slow S across the city (straight at both ends). */
const K = (-Z_END - 40) / (4 * Math.PI);
export function cx(z: number): number {
  return z > -40 ? 0 : 5 * Math.sin((-z - 40) / K);
}

type Keys = [number, number][];
/** Straight lines between keyframes (z, y), z going down. */
function at(keys: Keys, z: number): number {
  if (z >= keys[0][0]) return keys[0][1];
  for (let i = 0; i + 1 < keys.length; i++) {
    const [z0, y0] = keys[i], [z1, y1] = keys[i + 1];
    if (z <= z0 && z >= z1) return y0 + ((y1 - y0) * (z0 - z)) / (z0 - z1);
  }
  return keys[keys.length - 1][1];
}

/** The middle rail's height down the line (the others go up and down from it where they part). */
const BASE: Keys = [
  [40, 0.6], [10, 0.6], [-210, -6], [-480, -6], [-560, 0], [-770, 0],
  [-814, -3], [-1150, -4], [-1200, 0], [-1420, 0],
  [-1530, -6], [-1570, -6], [-1610, 5], [Z_END, 0.6],
];
/** Where the rails part: the heights (one climbs round the train, one dips), and the tiers (three heights). */
const PART: Keys = [
  [-540, 0], [-580, 4], [-650, 4], [-685, 0],
  [-1195, 0], [-1220, 4], [-1395, 4], [-1418, 0],
];
export type Lane = -1 | 0 | 1;
export function laneY(lane: Lane, z: number): number {
  return at(BASE, z) + lane * -at(PART, z); // (left up, right down)
}
export function laneX(lane: Lane, z: number): number {
  return cx(z) + lane * LANE;
}

/**
 * The drops: every rail ends at `from`, and they start again at `to`; the rows of hooks over each (z, how high over
 * `from`'s rails): a hook over each lane (the Ray Line takes the nearest: you swing straight on down your own).
 */
export const DROPS = [
  { from: -770, to: -814, hooks: [[-786, 9]] as [number, number][] },
  { from: -1420, to: -1528, hooks: [[-1436, 9], [-1468, 10], [-1500, 9.5]] as [number, number][] },
];
export const HOOKS: Vec3[] = DROPS.flatMap((d) => d.hooks.flatMap(([z, up]) => ([-1, 0, 1] as const).map((l) => v(cx(z) + l * 3.4, at(BASE, d.from) + up, z))));

/** Each rail's breaks (z from, to): a gap in it. */
const BREAKS: Record<Lane, [number, number][]> = {
  [-1]: [[-322, -340], [-400, -416], [-900, -915], [-1080, -1095], [-1700, -1712]],
  [0]: [[-240, -258], [-360, -376], [-1020, -1035], [-1080, -1095]],
  [1]: [[-285, -305], [-400, -416], [-960, -975], [-1650, -1665]],
};

/** A rail down one lane from z0 to z1 (z0 > z1), a point every 3 m. */
function laneRail(lane: Lane, z0: number, z1: number): Rail {
  const pts: Vec3[] = [];
  const n = Math.max(1, Math.ceil((z0 - z1) / 3));
  for (let i = 0; i <= n; i++) {
    const z = z0 + ((z1 - z0) * i) / n;
    pts.push(v(laneX(lane, z), laneY(lane, z), z));
  }
  return { points: pts };
}

/** The pieces of one lane (from the start to the end, less its breaks and the drops). */
function laneSpans(lane: Lane): [number, number][] {
  const cuts = [...BREAKS[lane], ...DROPS.map((d) => [d.from, d.to] as [number, number])].sort((a, b) => b[0] - a[0]);
  const spans: [number, number][] = [];
  let z = Z_START;
  for (const [a, b] of cuts) {
    if (a < z) spans.push([z, a]);
    z = Math.min(z, b);
  }
  spans.push([z, Z_END]);
  return spans;
}
export const LANES: Lane[] = [-1, 0, 1];
export const RAILS: Rail[] = LANES.flatMap((l) => laneSpans(l).map(([a, b]) => laneRail(l, a, b)));
/** Is there rail in this lane here? */
export function railAt(lane: Lane, z: number): boolean {
  return laneSpans(lane).some(([a, b]) => z <= a && z >= b);
}

// ---- What's on the rails -------------------------------------------------------------------------------------------

/** A crate on a rail: hop round it (or jump it, just). */
export const CRATE = { half: 0.9, under: 0.3, up: 1.6, depth: 1.2 };
/** Beams across all three: a low one (jump it), a high one (kneel under it: boosting). */
export const LOW_BEAM = { from: 0.25, to: 1.0 };
export const HIGH_BEAM = { from: 1.15, to: 2.6 };

/** The crates: [z, lanes]. */
export const CRATES: [number, Lane[]][] = [
  [-30, [0]], [-62, [-1]], [-92, [0, 1]], [-125, [-1, 0]], [-185, [1, 0]],
  [-270, [-1]], [-350, [0]],
  [-712, [-1]], [-740, [1, 0]],
  [-860, [0]], [-990, [-1, 0]], [-1148, [-1, 1]],
  [-1240, [0]], [-1280, [-1]], [-1310, [1]], [-1340, [0, -1]], [-1372, [0, 1]],
  [-1625, [0]], [-1680, [0, 1]],
];
/** The freight train on the middle rail through the heights (go round it: up or down). */
export const TRAIN = { lane: 0 as Lane, from: -592, to: -642 };
export const LOW_BEAMS = [-150, -880, -1735];
export const HIGH_BEAMS = [-430, -1110, -1765];

function crate(lane: Lane, z: number): Block {
  const x = laneX(lane, z), y = laneY(lane, z);
  return block('block', box(x - CRATE.half, y - CRATE.under, z - CRATE.depth, x + CRATE.half, y + CRATE.up, z + CRATE.depth), { look: 'hazard', crash: true });
}
function beam(z: number, b: { from: number; to: number }): Block {
  const y = laneY(0, z), x = cx(z);
  return block('block', box(x - LANE - 1.6, y + b.from, z - 0.35, x + LANE + 1.6, y + b.to, z + 0.35), { look: 'hazard', crash: true });
}
function train(): Block[] {
  const out: Block[] = [];
  for (let z = TRAIN.from; z > TRAIN.to; z -= 12.5) {
    const z1 = Math.max(TRAIN.to, z - 11.5), x = laneX(TRAIN.lane, z), y = laneY(TRAIN.lane, z);
    out.push(block('block', box(x - 1.4, y - 0.4, z, x + 1.4, y + 3.4, z1), { look: 'boxcar', crash: true }));
  }
  return out;
}

// ---- The line's steel, the platform, the roundhouse ---------------------------------------------------------------

/** The bents holding the rails up (every 30 m, not over the drops): a beam under them all, legs down to the street. */
export const STREET = -40;
function bents(): Block[] {
  const out: Block[] = [];
  for (let z = 0; z > Z_END + 10; z -= 30) {
    if (DROPS.some((d) => z < d.from + 6 && z > d.to - 6)) continue;
    const x = cx(z), low = Math.min(...LANES.map((l) => laneY(l, z)));
    out.push(
      block('wall', box(x - LANE - 2.4, low - 1.9, z - 0.35, x + LANE + 2.4, low - 1.3, z + 0.35), { look: 'girder' }),
      block('wall', box(x - LANE - 2.6, STREET, z - 0.4, x - LANE - 1.8, low - 1.3, z + 0.4), { look: 'girder' }),
      block('wall', box(x + LANE + 1.8, STREET, z - 0.4, x + LANE + 2.6, low - 1.3, z + 0.4), { look: 'girder' }),
    );
  }
  return out;
}
export const BENTS = bents();

export const PLATFORM = box(-8, -2, 18, 8, 0, 66);
/** The apron in front of SPLINE's door (the rails come down over it). */
export const APRON = box(-9, -2, Z_END - 32, 9, 0, Z_END + 8);
/** SPLINE's yard: its middle, how far it goes; how high its walls. */
export const YARD = { x: 0, z: APRON.min.z - 26, half: 25, y: 0, wall: 13 };
export const YARD_DOOR = box(-4, 0, YARD.z + YARD.half, 4, 8, YARD.z + YARD.half + 2);
export const SPLINE_POS: Vec3 = { x: YARD.x, y: YARD.y, z: YARD.z };

const Y = YARD, W = Y.wall;
const roundhouse: Block[] = [
  block('floor', APRON, { look: 'concrete' }),
  block('floor', box(Y.x - Y.half, -2, Y.z - Y.half, Y.x + Y.half, 0, Y.z + Y.half), { look: 'concrete' }),
  block('wall', box(Y.x - Y.half - 2, -2, Y.z - Y.half - 2, Y.x + Y.half + 2, W, Y.z - Y.half), { look: 'boxcar' }),
  block('wall', box(Y.x - Y.half - 2, -2, Y.z - Y.half, Y.x - Y.half, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  block('wall', box(Y.x + Y.half, -2, Y.z - Y.half, Y.x + Y.half + 2, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  block('wall', box(Y.x - Y.half, -2, Y.z + Y.half, -4, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  block('wall', box(4, -2, Y.z + Y.half, Y.x + Y.half, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  block('wall', box(-4, 8, Y.z + Y.half, 4, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  // The door's threshold: floor right through under it (no gap to drop into and wedge under the yard)
  block('floor', box(-4, -2, Y.z + Y.half, 4, 0, APRON.min.z), { look: 'concrete' }),
  // Its corners: stacks of crates, out of the way of its loops
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => block('block', box(Y.x + sx * 20.5 - 2, 0, Y.z + sz * 20.5 - 2, Y.x + sx * 20.5 + 2, 3, Y.z + sz * 20.5 + 2), { look: 'planks' })),
  // The apron's sides: a low wall, so coming off the rails fast you stay on it
  block('wall', box(-11, 0, APRON.min.z, -9, 2.5, APRON.max.z), { look: 'concrete' }),
  block('wall', box(9, 0, APRON.min.z, 11, 2.5, APRON.max.z), { look: 'concrete' }),
];

const blocks: Block[] = [
  // The platform: its edge, a shelter
  block('floor', PLATFORM, { look: 'concrete' }),
  block('wall', box(-8.5, 0, 52, -6.5, 3.4, 62), { look: 'concrete' }),
  block('block', box(-8, 3.4, 50, 0, 3.8, 64), { look: 'plate' }),
  ...BENTS,
  ...CRATES.flatMap(([z, lanes]) => lanes.map((l) => crate(l, z))),
  ...LOW_BEAMS.map((z) => beam(z, LOW_BEAM)),
  ...HIGH_BEAMS.map((z) => beam(z, HIGH_BEAM)),
  ...train(),
  ...roundhouse,
];

// ---- Who's out, what's to pick up, where you come back ------------------------------------------------------------

/** Chasers, waiting over the line (each wakes as you come by, chases you down it). */
const chaser = (side: 1 | -1, z: number): EnemySpawn => ({ kind: 'bomber', chase: true, pos: v(cx(z) + side * 6, laneY(0, z) + 9, z) });
export const CHASERS: EnemySpawn[] = [
  chaser(-1, -300), chaser(1, -318),
  chaser(1, -870), chaser(-1, -905), chaser(1, -985),
  chaser(-1, -1600), chaser(1, -1640),
];

const onRail = (lane: Lane, z: number, big = false): PickupSpawn => ({ pos: v(laneX(lane, z), laneY(lane, z) + 1.1, z), big });
const pickups: PickupSpawn[] = [
  onRail(1, -62), onRail(-1, -92), onRail(1, -125),
  onRail(1, -350), onRail(0, -410, true),
  onRail(-1, -620), onRail(1, -620),
  onRail(0, -845, true),
  onRail(1, -990), onRail(0, -1100),
  onRail(-1, -1250), onRail(1, -1340), onRail(-1, -1372),
  onRail(0, -1545, true),
  onRail(1, -1690),
];

/** Over the middle rail, a little up: you come back dropping onto it (and away along it). */
function over(z: number): Checkpoint {
  const x = cx(z), y = laneY(0, z);
  return { area: box(x - LANE - 3, y - 3, z - 6, x + LANE + 3, y + 7, z + 6), spawn: v(laneX(0, z), y + 1.2, z), yaw: 0 };
}
const checkpoints: Checkpoint[] = [
  { area: null, spawn: v(0, 0, 58), yaw: 0 },
  over(-222), over(-490), over(-836), over(-1165), over(-1550),
  { area: APRON, spawn: v(0, 0, APRON.max.z - 14), yaw: 0 },
];

const trigger = (id: string, z: number, half = 4) => ({ id, areas: [box(cx(z) - 12, laneY(0, z) - 8, z - half, cx(z) + 12, laneY(0, z) + 10, z + half)] });

export const NIGHTLINE_LEVEL: Level = {
  name: 'CONTINUITY',
  theme: {
    skyTop: '#03040f',
    skyHorizon: '#1c2552', // night, the city's glow low down
    fog: '#0d1530',
    fogNear: 45,
    fogFar: 230,
    floor: '#3a3c48',
    wall: '#2e3450',
    platform: '#c8a040',
    block: '#5a3a48',
    water: '#2aa8c0',
    sun: { colour: '#9fb8ff', intensity: 1.1, from: [0.4, 0.65, -0.5] }, // the moon
    ambient: { sky: '#4a5aa0', ground: '#141826', intensity: 0.85 },
  },
  blocks,
  spawn: checkpoints[0].spawn,
  spawnYaw: 0,
  killY: -26,
  checkpoints,
  enemies: CHASERS,
  pickups,
  doors: [{ box: YARD_DOOR, axis: 'z' }],
  water: [],
  goal: null,
  boss: { kind: 'spline', pos: SPLINE_POS, arena: [] },
  rails: RAILS,
  anchors: HOOKS,
  swingAnchors: true,
  grindRun: { min: RUN_MIN, catch: RUN_CATCH },
  triggers: [
    { id: 'railStart', areas: [box(-8, -1, 40, 8, 4, 50)] },
    trigger('nlHop', -14),
    trigger('nlJump', -136),
    trigger('nlBreaks', -218),
    trigger('nlChase', -284),
    trigger('nlKneel', -418),
    trigger('nlHeights', -540),
    trigger('nlSwing', -752),
    trigger('nlAlley', -846),
    trigger('nlTiers', -1196),
    trigger('nlGrand', -1400),
    trigger('nlFinal', -1556),
    { id: 'railYard', areas: [APRON] },
  ],
  props: [],
  // The city at night, far below: its windows lit, smokestacks, the street a long way down
  scenery: { seed: 11, wallsFrom: 99, skyline: true, mesas: false, birds: 0, stacks: 4, litWindows: 0.55, street: { y: STREET, colour: '#141622' }, dust: '#9ab8ff' },
};
