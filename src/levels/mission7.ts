// MISSION 7: NEAR PLANE (docs/story.md). The edge of the world, and it's coming apart: a front sweeps north
// along the level, cutting the world away behind you (src/game/collapse.ts). It starts in the last town
// before the edge: out of the square, up the street (it slices the houses behind you), up the striped front
// of a house fallen across it, over the rooftops, and over a ravine on the Ray Line. Then run. Three times CLIP comes
// through ahead of you and leaves a glitch wall across the way: slide under the first, swing over the
// second on the Ray Line, go round the third along the ledges. A striped cliff to climb on the Gravity
// Boots between; a clock tower with a striped face to climb and drop down the far side of; stepping stones;
// a gap too wide to jump with a striped ceiling over it to hang from; an old power line's pylons, the Ray
// Line from one to the next; a car park; a tunnel through a scrap of hill (a wreck, a lorry across it to
// slide under). Round it all, the world coming apart, and the world not drawn yet (src/render/worldedge.ts).
// At the end, the last bit of anything: a landing, and CLIP's island, which crumbles a
// tile at a time while you fight it: a wide one (8 by 8 tiles) with walls about it, and three islets off it
// (west, east and north), each a running double jump away, with a Ray Line anchor over each gap. Built in code (not a text map). Lines: MISSION7 in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level, Trigger } from '../game/level';
import { CLIP, TILE } from '../game/clip';
import { CLIP_WALL } from '../game/sim';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });
/** A slab of walkway, its top at `top`, from z0 to z1. */
const deck = (x0: number, x1: number, z0: number, z1: number, top: number, kind: BlockKind = 'platform') => block(kind, box(x0, top - 1, z0, x1, top, z1));

/** Under a scrap of the world, the rock it was torn off with, narrowing to a point (deeper, `deep`). */
function underside(b: Box, deep = 1, group?: string): Block[] {
  const out: Block[] = [];
  let { x: x0, z: z0 } = b.min, { x: x1, z: z1 } = b.max, y = b.min.y;
  for (const drop of [1.2, 1.7, 2.3].map((d) => d * deep)) {
    const inX = Math.min(0.9, (x1 - x0) / 5), inZ = Math.min(0.9, (z1 - z0) / 5);
    x0 += inX; x1 -= inX; z0 += inZ; z1 -= inZ;
    out.push(block('block', box(x0, y - drop, z0, x1, y, z1), { look: 'rock', ...(group ? { group } : {}) }));
    y -= drop;
  }
  return out;
}
/** A slab of the world, dressed, with its rock under it. */
const scrap = (b: Block, look: NonNullable<Block['look']>, deep = 1): Block[] => [{ ...b, look }, ...underside(b, deep)];

/** The upper level (after the cliff) is this high. */
export const HIGH = 6;
/** Where the collapse stops: the south edge of the landing before the island. */
export const EDGE_END = -292;
/** Where it starts: south of the town square. */
export const EDGE_START = 200;
/** The island: 8 by 8 tiles, its south edge here; its middle. */
const ISLAND = { cols: 8, rows: 8, x0: -12, z0: -301 };
export const ISLAND_MID: Vec3 = { x: 0, y: HIGH, z: ISLAND.z0 - ISLAND.rows * CLIP.tileHalf };
/** The gap between the island and each islet. */
export const ISLET_GAP = 5;

/** CLIP's walls: glitch barriers, hidden until their trigger. */
export const WALLS = {
  /** Across causeway C, with a gap under it to slide through. */
  slide: box(-4, 0.95, -42, 4, 5, -41.6),
  /** Across the upper deck, too high to jump: swing over it on the Ray Line. */
  swing: box(-4, HIGH, -70, 4, HIGH + 4, -69.6),
  /** Across the bridge: go round it along the ledge beside it. */
  round: box(-4, HIGH, -280, 4, HIGH + 5, -279.6),
};
/** The Ray Line's anchor over the second wall. */
export const SWING_ANCHOR: Vec3 = { x: 0, y: HIGH + 8.5, z: -75 };
/** ...and the one over the pillar in the ravine, past the rooftops. */
export const RAVINE_ANCHOR: Vec3 = { x: 0, y: 10.5, z: 43 };
/** The pillar under it. */
export const PILLAR = box(-3, -25, 39, 3, 6, 47);
/** The striped ceiling over the gap you can't jump (hang from it and go hand over hand). */
export const CEILING = box(-3, HIGH + 3.1, -164, 3, HIGH + 3.6, -145);

/** The clock tower (between the upper deck and the stepping stones): a ledge under its striped south face,
 *  its top; north of it, a lower roof, and a ledge down past that. Up it on the Gravity Boots. */
export const TOWER = { z0: -88, z1: -100, top: HIGH + 10, roof: { z0: -100, z1: -108, top: HIGH + 5 }, ledge: { z0: -111, z1: -117 } };
/** The pylons (past the hanging crossing): an old power line across the void, each pylon's top a little
 *  platform; the gaps too wide to jump. An anchor over each, and one over the pad past them: the Ray Line,
 *  pylon to pylon. */
export const PYLONS = { start: { z0: -184, z1: -187 }, tops: [{ z: -197.5, top: HIGH + 1 }, { z: -209.5, top: HIGH + 2 }], pad: -220 };
export const PYLON_ANCHORS: Vec3[] = [...PYLONS.tops.map((t) => ({ x: 0, y: t.top + 4.5, z: t.z })), { x: 0, y: HIGH + 4.5, z: -222.5 }];
/** The tunnel (past the car park): through a scrap of hillside torn off with the road, dark; a car wrecked
 *  across half of it, and a lorry jack-knifed across all of it with a gap under (slide), a rammer past. */
export const TUNNEL = { z0: -244, z1: -270, roof: HIGH + 4.5, lorry: box(-4, HIGH + 0.95, -261, 4, HIGH + 4.5, -258) };

/** The island's tiles' middles (on top), in order: tile0, tile1... (the island's, then the islets'). */
export const TILES: Vec3[] = [];
const tiles: Block[] = [];
const h = CLIP.tileHalf;
/** A tile (its own cull group), and a wall on it to hide behind (CLIP doesn't care; its copies' shots do), along x or z. */
function tile(x: number, z: number, wall?: 'x' | 'z'): void {
  const i = TILES.length;
  const centre = { x, y: HIGH, z };
  TILES.push(centre);
  // Old paving, the last of a square; a broken bit of stone wall on some (each with a shard of rock under it,
  // gone with it when it goes)
  const top = { ...deck(x - h, x + h, z - h, z + h, HIGH, 'floor'), look: 'paving' as const, group: `${TILE}${i}` };
  tiles.push(top, ...underside(top, 0.5, `${TILE}${i}`).slice(0, 2));
  if (wall === 'x') tiles.push(block('block', box(x - 1.2, HIGH, z - 0.25, x + 1.2, HIGH + 2.2, z + 0.25), { group: `${TILE}${i}`, look: 'cobbles' }));
  if (wall === 'z') tiles.push(block('block', box(x - 0.25, HIGH, z - 1.2, x + 0.25, HIGH + 2.2, z + 1.2), { group: `${TILE}${i}`, look: 'cobbles' }));
}
/** The island's walls: [column, row, along]: a ring of them, some across, some along. */
const ISLAND_WALLS: [number, number, 'x' | 'z'][] = [
  [1, 1, 'x'], [6, 1, 'x'], [1, 6, 'x'], [6, 6, 'x'],
  [3, 2, 'z'], [4, 5, 'z'], [2, 4, 'x'], [5, 3, 'x'],
  // (off the lanes out to the islets: rows 3 and 4 west and east, columns 3 and 4 north)
  [0, 5, 'z'], [7, 2, 'z'],
];
for (let r = 0; r < ISLAND.rows; r++) {
  for (let c = 0; c < ISLAND.cols; c++) {
    const wall = ISLAND_WALLS.find(([wc, wr]) => wc === c && wr === r)?.[2];
    tile(ISLAND.x0 + h + c * 2 * h, ISLAND.z0 - h - r * 2 * h, wall);
  }
}
/** The islets: 2 by 2 tiles, `ISLET_GAP` off the island's west, east and north edges (a wall on each). */
const edgeW = ISLAND.x0, edgeE = ISLAND.x0 + ISLAND.cols * 2 * h, edgeN = ISLAND.z0 - ISLAND.rows * 2 * h;
export const ISLETS: { x: number; z: number }[] = [
  { x: edgeW - ISLET_GAP - 2 * h, z: ISLAND_MID.z },
  { x: edgeE + ISLET_GAP + 2 * h, z: ISLAND_MID.z },
  { x: 0, z: edgeN - ISLET_GAP - 2 * h },
];
ISLETS.forEach((m, k) => {
  for (const dx of [-h, h]) for (const dz of [-h, h]) {
    // The wall's on the tile furthest out
    const far = k === 0 ? dx < 0 && dz < 0 : k === 1 ? dx > 0 && dz > 0 : dz < 0 && dx > 0;
    tile(m.x + dx, m.z + dz, far ? (k === 2 ? 'x' : 'z') : undefined);
  }
});
/** Anchors over the gaps to the islets, for the Ray Line. */
export const ISLET_ANCHORS: Vec3[] = [
  { x: edgeW - ISLET_GAP / 2, y: HIGH + 5.5, z: ISLAND_MID.z },
  { x: edgeE + ISLET_GAP / 2, y: HIGH + 5.5, z: ISLAND_MID.z },
  { x: 0, y: HIGH + 5.5, z: edgeN - ISLET_GAP / 2 },
];

/** A house: from `bottom` (the street, or deep down) to its roof. */
const house = (x0: number, x1: number, z0: number, z1: number, top: number, bottom = -1) => block('block', box(x0, bottom, z0, x1, top, z1));
/** The town's houses down each side of the street, south to north: [from z, to z, roof]. */
const WEST: [number, number, number][] = [[168, 158, 7], [158, 146, 9.5], [146, 138, 6], [138, 126, 8.5], [126, 116, 7], [116, 110, 10]];
const EAST: [number, number, number][] = [[168, 160, 8], [160, 150, 6.5], [150, 140, 10], [140, 130, 7], [130, 118, 9], [118, 110, 7.5]];

/** The town's things, drawn (their blocks are unseen): the fountain, the cart, the crates. */
const TOWN_PROPS = [
  { id: 'fountain', pos: { x: 0, y: 0, z: 180 }, yaw: 0 },
  { id: 'cart:3:3', pos: { x: -2.5, y: 0, z: 151.5 }, yaw: 0 },
  { id: 'crates:3:3:2', pos: { x: 2.5, y: 0, z: 141.5 }, yaw: 0 },
  { id: 'crates:2:2:1', pos: { x: -3, y: 0, z: 137 }, yaw: 0 },
];

const blocks: Block[] = [
  // 0. The last town before the edge. Its square (where you come in) and the rock it stands on
  block('wall', box(-16, -9, 104, 16, -1, 200)),
  { ...deck(-12, 12, 168, 196, 0, 'floor'), look: 'paving' },
  house(-16, 16, 196, 200, 9),
  house(-16, -12, 168, 182, 8),
  house(-16, -12, 182, 196, 10),
  house(12, 16, 168, 180, 7),
  house(12, 16, 180, 196, 9),
  block('block', box(-2, 0, 178, 2, 1, 182), { unseen: true }), // the fountain (drawn: TOWN_PROPS)
  // Its street, north out of the square: houses down both sides, and things in the way
  { ...deck(-5, 5, 110, 168, 0, 'floor'), look: 'cobbles' },
  ...WEST.map(([a, b, top]) => house(-12, -5, b, a, top)),
  ...EAST.map(([a, b, top]) => house(5, 12, b, a, top)),
  block('block', box(-4, 0, 150, -1, 1.2, 153), { unseen: true }), // a cart
  block('block', box(1, 0, 140, 4, 2.2, 143), { unseen: true }), // crates
  block('block', box(-4, 0, 136, -2, 1.1, 138), { unseen: true }),
  block('block', box(-5, 0, 126, 5, 1.2, 126.6), { look: 'rock' }), // a low wall across: jump it
  // The street's end: a house fallen across it. Up its striped front, onto the roofs
  house(-12, 12, 104, 110, 6.5),
  block('wall', box(-3, 0, 110, 3, 6.5, 110.4), { grip: true }),
  // The rooftops: houses standing up out of nothing (the ground's already gone), gaps between
  house(-5, 4, 92, 101.5, 6, -25),
  house(-2, 6, 82, 89, 7.2, -25),
  house(-6, 2, 72, 79, 6.4, -25),
  house(-4, 4, 62, 69, 5.5, -25),
  block('block', box(2, 6, 94, 3.2, 7.6, 95.2)), // chimneys
  block('block', box(-1, 7.2, 86, 0.2, 8.8, 87.2)),
  block('block', box(-5, 6.4, 77, -3.8, 7.8, 78.2)),
  // The ravine: too far to jump. A pillar with an anchor over it (Ray Line), then down to a bridge
  { ...PILLAR, kind: 'block', look: 'rock' },
  { ...deck(-3, 3, 14, 33, 0), look: 'planks' }, // a plank bridge
  // 1. The run: the pad at the end of the bridge, then the old road on out, in torn-off scraps
  ...scrap(deck(-7, 7, 0, 14, 0, 'floor'), 'paving', 1.4),
  ...scrap(deck(-3, 3, -14, 0, 0), 'cobbles'),
  ...scrap(deck(-3, 3, -28, -17, 0), 'cobbles'),
  ...scrap(deck(-3, 3, -56, -33.5, 0), 'cobbles', 1.2), // after the long jump (double jump it)
  block('wall', WALLS.slide, { glitch: true, group: `${CLIP_WALL}0` }),
  // 2. The climb: a striped cliff, then the upper deck (the top of the cliff: rock)
  block('wall', box(-3, -1, -60, 3, HIGH, -56), { grip: true }),
  ...scrap(deck(-3, 3, -82, -60, HIGH, 'floor'), 'rock', 1.6),
  block('wall', WALLS.swing, { glitch: true, group: `${CLIP_WALL}1` }),
  // The clock tower: a ledge under it, its striped face, a belfry on top; its lower roof north, and a ledge
  ...scrap(deck(-3, 3, TOWER.z0, -84, HIGH, 'floor'), 'rock', 0.8),
  block('block', box(-4, -18, TOWER.z1, 4, TOWER.top, TOWER.z0), { look: 'cobbles' }),
  block('wall', box(-3, HIGH, TOWER.z0, 3, TOWER.top, TOWER.z0 + 0.4), { grip: true }),
  ...[[-4, -3.4], [3.4, 4]].flatMap(([x0, x1]) => [[TOWER.z0 - 0.6, TOWER.z0], [TOWER.z1, TOWER.z1 + 0.6]].map(([z0, z1]) => block('block', box(x0, TOWER.top, z0, x1, TOWER.top + 3, z1), { look: 'cobbles' }))),
  block('block', box(-4.4, TOWER.top + 3, TOWER.z1 - 0.4, 4.4, TOWER.top + 3.6, TOWER.z0 + 0.4), { look: 'planks' }),
  block('block', box(-4, -18, TOWER.roof.z1, 4, TOWER.roof.top, TOWER.roof.z0), { look: 'planks' }),
  ...scrap(deck(-3, 3, TOWER.ledge.z1, TOWER.ledge.z0, HIGH, 'floor'), 'rock', 0.8),
  // Stepping stones over nothing: boulders
  ...scrap(deck(-2, 2, -122, -118.5, HIGH), 'rock', 0.6),
  ...scrap(deck(1, 5, -128, -124.5, HIGH + 0.6), 'rock', 0.6),
  ...scrap(deck(-3, 1, -134, -130.5, HIGH), 'rock', 0.6),
  // The hanging crossing: a gap too wide to jump, and a striped ceiling over it to hang from (what's left
  // of a building: concrete floors)
  ...scrap(deck(-4, 4, -148, -136, HIGH, 'floor'), 'concrete'),
  block('wall', CEILING, { grip: true }),
  ...scrap(deck(-4, 4, -174, -160, HIGH), 'concrete'),
  ...scrap(deck(-2, 2, -182, -177, HIGH + 1.2), 'rock', 0.6),
  // The pylons: a ledge to start from, the pylons' tops (their legs down into nothing, arms out, the wires)
  ...scrap(deck(-3, 3, PYLONS.start.z1, PYLONS.start.z0, HIGH, 'floor'), 'paving'),
  ...PYLONS.tops.flatMap(({ z, top }) => [
    block('platform', box(-1.5, top - 0.5, z - 1.5, 1.5, top, z + 1.5), { look: 'rust' }),
    ...[-1.2, 0.9].flatMap((x) => [-1.2, 0.9].map((dz) => block('block', box(x, -18, z + dz, x + 0.3, top - 0.5, z + dz + 0.3), { look: 'girder' }))),
    ...[-1, 1].map((sx) => block('block', box(sx < 0 ? -6 : 1.6, top + 2.5, z - 0.2, sx < 0 ? -1.6 : 6, top + 2.8, z + 0.2), { look: 'girder' })),
  ]),
  ...[-5.8, 5.6].map((x) => block('block', box(x, HIGH + 4.6, -211, x + 0.2, HIGH + 4.8, -187), { look: 'rust' })), // the wires

  // A pad (a checkpoint), then the wide bit with a rammer on it: a car park's last corner
  ...scrap(deck(-5, 5, -226, -220, HIGH, 'floor'), 'paving'),
  ...scrap(deck(-7, 7, -240, -226, HIGH), 'asphalt', 1.3),
  // Gun posts off the sides: rusted steel
  { ...deck(-12, -9, -236, -230, HIGH + 2), look: 'rust' },
  { ...deck(9, 12, -236, -230, HIGH + 2), look: 'rust' },
  // The tunnel: its road (on the hillside it's on), the hill over it, its mouths; a wreck, the lorry
  ...scrap(deck(-4, 4, -274, -240, HIGH, 'floor'), 'asphalt', 2),
  // (the hill in tiers: rock, then earth, then grass and scrub over the top, narrower each time up)
  ...[-1, 1].flatMap((sx) => [
    block('block', box(sx * 4, HIGH - 3, TUNNEL.z1 + 1, sx * 13, HIGH + 3, TUNNEL.z0 - 1), { look: 'rock' }),
    block('block', box(sx * 4, HIGH + 3, TUNNEL.z1 + 3, sx * 10, HIGH + 6, TUNNEL.z0 - 3), { look: 'mud' }),
  ]),
  block('block', box(-4, TUNNEL.roof, TUNNEL.z1, 4, HIGH + 6, TUNNEL.z0), { look: 'rock' }),
  block('block', box(-7, HIGH + 6, TUNNEL.z1 + 5, 7, HIGH + 8, TUNNEL.z0 - 5), { look: 'leaves' }),
  ...[TUNNEL.z0, TUNNEL.z1 - 0.6].map((z) => block('block', box(-5, TUNNEL.roof - 0.5, z, 5, TUNNEL.roof + 0.6, z + 0.6), { look: 'concrete' })),
  block('block', box(-4, HIGH, -253, 0.5, HIGH + 1.4, -250), { look: 'rust' }), // the wreck
  block('block', TUNNEL.lorry, { look: 'boxcar' }),

  // 3. The bridge (steel girders), CLIP's third wall across it, and a ledge to go round by
  { ...deck(-3, 3, -292, -274, HIGH), look: 'girder' },
  block('wall', WALLS.round, { glitch: true, group: `${CLIP_WALL}2` }),
  { ...deck(4.5, 8, -284, -276, HIGH + 1), look: 'rust' },
  // The landing (the collapse stops at its south edge), then the island
  ...scrap(deck(-4, 4, ISLAND.z0, EDGE_END, HIGH, 'floor'), 'paving'),
  ...tiles,
];

const area = (x0: number, x1: number, z0: number, z1: number, top: number): Box => box(x0, top - 1, z0, x1, top + 3, z1);

const checkpoints: Checkpoint[] = [
  { area: area(-6, 6, 104, 110, 6.5), spawn: { x: 0, y: 6.5, z: 107 }, yaw: 0 },
  { area: area(-7, 7, 0, 14, 0), spawn: { x: 0, y: 0, z: 8 }, yaw: 0 },
  { area: area(-3, 3, -48, -44, 0), spawn: { x: 0, y: 0, z: -46 }, yaw: 0 },
  { area: area(-4, 4, -148, -136, HIGH), spawn: { x: 0, y: HIGH, z: -140 }, yaw: 0 },
  { area: area(-3, 3, TOWER.ledge.z1, TOWER.ledge.z0, HIGH), spawn: { x: 0, y: HIGH, z: -114 }, yaw: 0 },
  { area: area(-3, 3, PYLONS.start.z1, PYLONS.start.z0, HIGH), spawn: { x: 0, y: HIGH, z: -185.5 }, yaw: 0 },
  { area: area(-5, 5, -226, -220, HIGH), spawn: { x: 0, y: HIGH, z: -223 }, yaw: 0 },
  { area: area(-4, 4, -274, TUNNEL.z1, HIGH), spawn: { x: 0, y: HIGH, z: -272 }, yaw: 0 },
  { area: area(-4, 4, ISLAND.z0, EDGE_END, HIGH), spawn: { x: 0, y: HIGH, z: -295 }, yaw: 0 },
];

const enemies: EnemySpawn[] = [
  // The town
  { kind: 'hopper', pos: { x: 2, y: 0.6, z: 146 } },
  { kind: 'drone', pos: { x: -2, y: 3.5, z: 134 } },
  { kind: 'hopper', pos: { x: -2, y: 0.6, z: 120 } },
  { kind: 'splitter', pos: { x: 1, y: 0.65, z: 112 } },
  { kind: 'drone', pos: { x: 1, y: 9.5, z: 84 } },
  { kind: 'hopper', pos: { x: -2, y: 6.4 + 0.6, z: 75 } },
  { kind: 'drone', pos: { x: 4, y: 9, z: 52 } },
  { kind: 'mine', pos: { x: 1, y: 2.5, z: 24 } },
  // The causeway and on
  { kind: 'drone', pos: { x: 0, y: 3.5, z: -22 } },
  { kind: 'burrower', pos: { x: -2, y: 0.55, z: -26 } },
  { kind: 'mine', pos: { x: 2, y: 2.5, z: -31 } },
  { kind: 'drone', pos: { x: 2, y: HIGH + 3.5, z: -78 } },
  { kind: 'mine', pos: { x: 3, y: HIGH + 2.5, z: -125 } },
  { kind: 'mine', pos: { x: -2, y: HIGH + 2.5, z: -131 } },
  // The clock tower: a drone round it, a gun on its lower roof, a mine by the ledge
  { kind: 'drone', pos: { x: 4, y: TOWER.top + 3, z: -95 } },
  { kind: 'sentry', pos: { x: 2.5, y: TOWER.roof.top + 0.6, z: -105 } },
  { kind: 'mine', pos: { x: 0, y: HIGH + 2.5, z: -115 } },
  // Shooting at you while you hang
  { kind: 'drone', pos: { x: 4, y: HIGH + 5, z: -156 } },
  { kind: 'mine', pos: { x: -2, y: HIGH + 2.5, z: -168 } },
  // The pylons: drones off both sides, a mine between
  { kind: 'drone', pos: { x: -5, y: HIGH + 6, z: -193 } },
  { kind: 'drone', pos: { x: 5, y: HIGH + 7, z: -214 } },
  { kind: 'mine', pos: { x: 3.5, y: HIGH + 4, z: -204 } },
  { kind: 'rammer', pos: { x: 0, y: HIGH + 0.6, z: -234 } },
  { kind: 'splitter', pos: { x: -3, y: HIGH + 0.65, z: -226 } },
  { kind: 'sentry', pos: { x: -10.5, y: HIGH + 2.6, z: -233 } },
  { kind: 'sentry', pos: { x: 10.5, y: HIGH + 2.6, z: -233 } },
  // The tunnel: a burrower in the dark, a rammer past the lorry
  { kind: 'burrower', pos: { x: 2, y: HIGH + 0.55, z: -248 } },
  { kind: 'rammer', pos: { x: 0, y: HIGH + 0.6, z: -266 } },
  { kind: 'drone', pos: { x: -2, y: HIGH + 4, z: -286 } },
];

const trigger = (id: string, ...areas: Box[]): Trigger => ({ id, areas });

export const MISSION7: Level = {
  name: 'NEAR PLANE',
  theme: {
    skyTop: '#04040c',
    skyHorizon: '#3a2458', // the edge: nothing, going violet
    fog: '#1c1430',
    fogNear: 50,
    fogFar: 190,
    floor: '#4a5068',
    wall: '#3a4a6a',
    platform: '#d0d860',
    block: '#5a6080',
    water: '#2aa8c0',
  },
  blocks,
  spawn: { x: 0, y: 0, z: 190 },
  spawnYaw: 0,
  killY: -20,
  checkpoints,
  enemies,
  pickups: [
    { pos: { x: 2.5, y: 2.7, z: 141.5 }, big: false }, // on the crates
    { pos: { x: 2, y: 7.7, z: 85 }, big: false },
    { pos: { x: 0, y: 0.5, z: 8 }, big: false },
    { pos: { x: 0, y: 0.5, z: -45 }, big: false },
    { pos: { x: 0, y: HIGH + 0.5, z: -140 }, big: false },
    { pos: { x: 0, y: TOWER.top + 0.5, z: -94 }, big: false },
    { pos: { x: 0, y: PYLONS.tops[1].top + 0.5, z: PYLONS.tops[1].z }, big: false },
    { pos: { x: 0, y: HIGH + 0.5, z: -222 }, big: false },
    { pos: { x: -2, y: HIGH + 1.9, z: -251.5 }, big: false }, // on the wreck
    { pos: { x: -10.5, y: HIGH + 2.6, z: -231 }, big: true },
    { pos: { x: 2, y: HIGH + 0.5, z: -294 }, big: true },
  ],
  doors: [],
  water: [],
  goal: null,
  boss: { kind: 'clip', pos: { ...ISLAND_MID }, arena: TILES },
  collapse: { start: EDGE_START, end: EDGE_END, trigger: 'edge' },
  anchors: [RAVINE_ANCHOR, SWING_ANCHOR, ...PYLON_ANCHORS, ...ISLET_ANCHORS],
  triggers: [
    trigger('edge', area(-5, 5, 160, 168, 0)),
    trigger('roofs', area(-5, 5, 110, 118, 0)),
    trigger('ravine', area(-4, 4, 62, 69, 5.5)),
    trigger(`${CLIP_WALL}0`, area(-3, 3, -37, -33.5, 0)),
    trigger('climb', area(-3, 3, -55, -50, 0)),
    trigger(`${CLIP_WALL}1`, area(-3, 3, -64, -60, HIGH)),
    trigger('tower', area(-3, 3, -82, -78, HIGH)),
    trigger('stones', area(-3, 3, -117, -113, HIGH)),
    trigger('hang', area(-4, 4, -144, -136, HIGH)),
    trigger('pylons', area(-3, 3, PYLONS.start.z1, PYLONS.start.z0 + 2, HIGH)),
    trigger('tunnel', area(-7, 7, -240, -236, HIGH)),
    trigger(`${CLIP_WALL}2`, area(-4, 4, -274, TUNNEL.z1 - 1, HIGH)),
    trigger('island', area(-4, 4, -299, EDGE_END, HIGH)),
  ],
  notes: [{ id: 'nearplane', pos: { x: 10.5, y: HIGH + 3, z: -231 }, yaw: 0 }],
  // The town's houses get windows; dust in the air goes violet out here; round it all, the world coming
  // apart, and past that, the world not drawn yet
  scenery: { seed: 7, housesFrom: 4.5, wallsFrom: 99, skyline: false, mesas: false, birds: 0, debris: 70, trim: '#c8c0d8', dust: '#c8a0ff', edge: { clear: 18, wire: '#a070ff' } },
  props: TOWN_PROPS,
};
