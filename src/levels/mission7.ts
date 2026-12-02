// MISSION 7: NEAR PLANE (docs/story.md). The edge of the world, and it's coming apart: a front sweeps north
// along the level, cutting the world away behind you (src/game/collapse.ts). Run. Three times CLIP comes
// through ahead of you and leaves a glitch wall across the way: slide under the first, swing over the
// second on the Ray Line, go round the third along the ledges. A striped cliff to climb on the Gravity
// Boots between. At the end, the last bit of anything: a landing, and CLIP's island, which crumbles a
// tile at a time while you fight it. Built in code (not a text map). Lines: MISSION7 in src/story/script.ts.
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

/** The upper level (after the cliff) is this high. */
export const HIGH = 6;
/** Where the collapse stops: the south edge of the landing before the island. */
export const EDGE_END = -140;
/** The island: 6 by 6 tiles, its south edge here. */
const ISLAND = { cols: 6, rows: 6, x0: -9, z0: -149 };

/** CLIP's walls: glitch barriers, hidden until their trigger. */
export const WALLS = {
  /** Across causeway C, with a gap under it to slide through. */
  slide: box(-4, 0.95, -42, 4, 5, -41.6),
  /** Across the upper deck, too high to jump: swing over it on the Ray Line. */
  swing: box(-4, HIGH, -70, 4, HIGH + 4, -69.6),
  /** Across the bridge: go round it along the ledge beside it. */
  round: box(-4, HIGH, -128, 4, HIGH + 5, -127.6),
};
/** The Ray Line's anchor over the second wall. */
export const SWING_ANCHOR: Vec3 = { x: 0, y: HIGH + 8.5, z: -75 };

/** The island's tiles' middles (on top), in order: tile0, tile1... */
export const TILES: Vec3[] = [];
const tiles: Block[] = [];
const h = CLIP.tileHalf;
for (let r = 0; r < ISLAND.rows; r++) {
  for (let c = 0; c < ISLAND.cols; c++) {
    const i = TILES.length;
    const centre = { x: ISLAND.x0 + h + c * 2 * h, y: HIGH, z: ISLAND.z0 - h - r * 2 * h };
    TILES.push(centre);
    tiles.push(deck(centre.x - h, centre.x + h, centre.z - h, centre.z + h, HIGH, 'floor'));
    tiles[tiles.length - 1].group = `${TILE}${i}`;
    // A few walls to hide behind (CLIP doesn't care): on the corners of the middle ring
    const ring = (r === 1 || r === 4) && (c === 1 || c === 4);
    if (ring) tiles.push(block('block', box(centre.x - 1.2, HIGH, centre.z - 0.25, centre.x + 1.2, HIGH + 2.2, centre.z + 0.25), { group: `${TILE}${i}` }));
  }
}

const blocks: Block[] = [
  // The start: a pad at the edge of everything
  deck(-7, 7, 0, 14, 0, 'floor'),
  // 1. The run: a causeway with gaps
  deck(-3, 3, -14, 0, 0),
  deck(-3, 3, -28, -17, 0),
  deck(-3, 3, -56, -33.5, 0), // after the long jump (double jump it)
  block('wall', WALLS.slide, { glitch: true, group: `${CLIP_WALL}0` }),
  // 2. The climb: a striped cliff, then the upper deck
  block('wall', box(-3, -1, -60, 3, HIGH, -56), { grip: true }),
  deck(-3, 3, -82, -60, HIGH, 'floor'),
  block('wall', WALLS.swing, { glitch: true, group: `${CLIP_WALL}1` }),
  // Stepping stones over nothing
  deck(-2, 2, -88, -84.5, HIGH),
  deck(1, 5, -94, -90.5, HIGH + 0.6),
  deck(-3, 1, -100, -96.5, HIGH),
  // A pad (the second checkpoint), then the wide bit with a rammer on it
  deck(-5, 5, -108, -102, HIGH, 'floor'),
  deck(-7, 7, -122, -108, HIGH),
  // Gun posts off the sides
  deck(-12, -9, -118, -112, HIGH + 2),
  deck(9, 12, -118, -112, HIGH + 2),
  // 3. The bridge, CLIP's third wall across it, and a ledge to go round by
  deck(-3, 3, -140, -122, HIGH),
  block('wall', WALLS.round, { glitch: true, group: `${CLIP_WALL}2` }),
  deck(4.5, 8, -132, -124, HIGH + 1),
  // The landing (the collapse stops at its south edge), then the island
  deck(-4, 4, ISLAND.z0, EDGE_END, HIGH, 'floor'),
  ...tiles,
];

const area = (x0: number, x1: number, z0: number, z1: number, top: number): Box => box(x0, top - 1, z0, x1, top + 3, z1);

const checkpoints: Checkpoint[] = [
  { area: area(-3, 3, -48, -44, 0), spawn: { x: 0, y: 0, z: -46 }, yaw: 0 },
  { area: area(-5, 5, -108, -102, HIGH), spawn: { x: 0, y: HIGH, z: -105 }, yaw: 0 },
  { area: area(-4, 4, ISLAND.z0, EDGE_END, HIGH), spawn: { x: 0, y: HIGH, z: -143 }, yaw: 0 },
];

const enemies: EnemySpawn[] = [
  { kind: 'drone', pos: { x: 0, y: 3.5, z: -22 } },
  { kind: 'mine', pos: { x: 2, y: 2.5, z: -31 } },
  { kind: 'drone', pos: { x: 2, y: HIGH + 3.5, z: -78 } },
  { kind: 'mine', pos: { x: 3, y: HIGH + 2.5, z: -91 } },
  { kind: 'mine', pos: { x: -2, y: HIGH + 2.5, z: -97 } },
  { kind: 'rammer', pos: { x: 0, y: HIGH + 0.6, z: -116 } },
  { kind: 'sentry', pos: { x: -10.5, y: HIGH + 2.6, z: -115 } },
  { kind: 'sentry', pos: { x: 10.5, y: HIGH + 2.6, z: -115 } },
  { kind: 'drone', pos: { x: -2, y: HIGH + 4, z: -134 } },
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
  spawn: { x: 0, y: 0, z: 10 },
  spawnYaw: 0,
  killY: -20,
  checkpoints,
  enemies,
  pickups: [
    { pos: { x: 0, y: 0.5, z: -45 }, big: false },
    { pos: { x: 0, y: HIGH + 0.5, z: -104 }, big: false },
    { pos: { x: -10.5, y: HIGH + 2.6, z: -113 }, big: true },
    { pos: { x: 2, y: HIGH + 0.5, z: -142 }, big: true },
  ],
  doors: [],
  water: [],
  goal: null,
  boss: { kind: 'clip', pos: { x: 0, y: HIGH, z: -160 }, arena: TILES },
  collapse: { start: 16, end: EDGE_END, trigger: 'edge' },
  anchors: [SWING_ANCHOR],
  triggers: [
    trigger('edge', area(-7, 7, -2, 4, 0)),
    trigger(`${CLIP_WALL}0`, area(-3, 3, -37, -33.5, 0)),
    trigger('climb', area(-3, 3, -55, -50, 0)),
    trigger(`${CLIP_WALL}1`, area(-3, 3, -64, -60, HIGH)),
    trigger('stones', area(-3, 3, -82, -78, HIGH)),
    trigger(`${CLIP_WALL}2`, area(-7, 7, -121, -117, HIGH)),
    trigger('island', area(-4, 4, -147, EDGE_END, HIGH)),
  ],
  notes: [{ id: 'nearplane', pos: { x: 10.5, y: HIGH + 3, z: -113 }, yaw: 0 }],
  props: [],
};
