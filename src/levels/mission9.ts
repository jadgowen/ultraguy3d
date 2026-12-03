// MISSION 9: CULL (Act 4, docs/story.md). The centre of the backface, inside the camera's own view.
//  - the near plane: a walkway, then planks that are only there while you look at them
//  - the frustum: the camera's view, a hall that widens as you go, CULL's machines in it
//  - the lens: a striped wall to climb on the Gravity Boots, and the door at the top
//  - the middle of everything: a wide, polished floor (you can see CULL in it), and CULL, which is only
//    ever where you aren't looking.
// Built in code. Lines: MISSION9 in src/story/script.ts.
import type { Box } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level, Trigger } from '../game/level';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });
const deck = (x0: number, x1: number, z0: number, z1: number, top: number, kind: BlockKind = 'platform', extra: Partial<Block> = {}) =>
  block(kind, box(x0, top - 1, z0, x1, top, z1), extra);

/** The top of the lens wall, and the arena's floor. */
export const HIGH = 6;
/** The middle of everything: CULL's arena. */
export const ARENA = { x0: -16, x1: 16, z0: -134, z1: -101 };
const WALL_TOP = HIGH + 10;
export const ARENA_DOOR = box(-2, HIGH, -102, 2, HIGH + 4, -101);
/** The frustum: from here it widens, to there. */
const FRUSTUM = { z0: -42, z1: -86, near: 4, far: 10 };

/** The frustum's side walls: stepped, a little wider each step. */
function frustumWalls(): Block[] {
  const out: Block[] = [];
  const steps = 6;
  for (let i = 0; i < steps; i++) {
    const za = FRUSTUM.z0 + ((FRUSTUM.z1 - FRUSTUM.z0) * i) / steps;
    const zb = FRUSTUM.z0 + ((FRUSTUM.z1 - FRUSTUM.z0) * (i + 1)) / steps;
    const w = FRUSTUM.near + ((FRUSTUM.far - FRUSTUM.near) * (i + 0.5)) / steps;
    out.push(block('wall', box(-w - 1, 0, za, -w, 7, zb)), block('wall', box(w, 0, za, w + 1, 7, zb)));
  }
  return out;
}

/** Upside-down copies of places you've been, hanging overhead (out of reach). */
function hanging(x: number, z: number, w: number, d: number, h: number, top = 40): Block[] {
  return [
    block('wall', box(x - w / 2, top - h, z - d / 2, x + w / 2, top, z + d / 2)),
    block('block', box(x - w / 2 + 0.6, top - h - 1.2, z - d / 2 + 0.6, x + w / 2 - 0.6, top - h, z + d / 2 - 0.6)),
  ];
}

const blocks: Block[] = [
  // Out of MESH's workshop: a landing, and the near plane's walkway
  deck(-5, 5, 0, 12, 0, 'floor'),
  deck(-2, 2, -14, 0, 0),
  // Planks that are only there while you look at them
  deck(-1.5, 1.5, -22, -14, 0, 'platform', { watched: true }),
  deck(-1.5, 1.5, -30, -22, 0, 'platform', { watched: true }),
  deck(-5, 5, -42, -30, 0),
  // The frustum: the camera's view, widening
  deck(-FRUSTUM.far, FRUSTUM.far, FRUSTUM.z1, FRUSTUM.z0, 0, 'floor'),
  ...frustumWalls(),
  block('block', box(-6, 0, -60, -4, 1.4, -58)),
  block('block', box(4, 0, -70, 6, 1.4, -68)),
  // The lens: a striped wall up to the door
  block('wall', box(-FRUSTUM.far - 1, -1, -88, FRUSTUM.far + 1, HIGH, -86), { grip: true }),
  deck(-5, 5, -101, -88, HIGH, 'floor'),
  // The middle of everything
  deck(ARENA.x0, ARENA.x1, ARENA.z0, ARENA.z1, HIGH, 'floor'),
  block('wall', box(ARENA.x0 - 1, HIGH, ARENA.z0 - 1, ARENA.x0, WALL_TOP, ARENA.z1)),
  block('wall', box(ARENA.x1, HIGH, ARENA.z0 - 1, ARENA.x1 + 1, WALL_TOP, ARENA.z1)),
  block('wall', box(ARENA.x0, HIGH, ARENA.z0 - 1, ARENA.x1, WALL_TOP, ARENA.z0)),
  block('wall', box(ARENA.x0 - 1, HIGH, ARENA.z1 - 1, ARENA_DOOR.min.x, WALL_TOP, ARENA.z1)),
  block('wall', box(ARENA_DOOR.max.x, HIGH, ARENA.z1 - 1, ARENA.x1 + 1, WALL_TOP, ARENA.z1)),
  block('wall', box(ARENA_DOOR.min.x, ARENA_DOOR.max.y, ARENA.z1 - 1, ARENA_DOOR.max.x, WALL_TOP, ARENA.z1)),
  // Overhead: the Hauler's beach, Downtown, the reef, the marsh, all hanging upside down
  ...hanging(-14, -10, 8, 8, 10),
  ...hanging(14, -26, 6, 10, 12),
  ...hanging(-18, -54, 9, 9, 14),
  ...hanging(18, -70, 8, 12, 9),
  ...hanging(-24, -112, 10, 10, 12, 44),
  ...hanging(26, -124, 8, 8, 15, 44),
];

const area = (x0: number, x1: number, z0: number, z1: number, top: number): Box => box(x0, top - 1, z0, x1, top + 3, z1);

const checkpoints: Checkpoint[] = [
  { area: area(-5, 5, -42, -33, 0), spawn: { x: 0, y: 0, z: -37 }, yaw: 0 },
  { area: area(-5, 5, -100, -89, HIGH), spawn: { x: 0, y: HIGH, z: -94 }, yaw: 0 },
];

const enemies: EnemySpawn[] = [
  { kind: 'drone', pos: { x: -3, y: 3.5, z: -52 } },
  { kind: 'sentry', pos: { x: 0, y: 0.6, z: -64 } },
  { kind: 'hopper', pos: { x: 5, y: 0.6, z: -56 } },
  { kind: 'mine', pos: { x: -5, y: 2.5, z: -74 } },
  { kind: 'mine', pos: { x: 5, y: 2.5, z: -76 } },
  { kind: 'rammer', pos: { x: 0, y: 0.6, z: -80 } },
  { kind: 'drone', pos: { x: 4, y: 4, z: -82 } },
];

const trigger = (id: string, ...areas: Box[]): Trigger => ({ id, areas });

export const MISSION9: Level = {
  name: 'CULL',
  theme: {
    skyTop: '#040408',
    skyHorizon: '#14141c',
    fog: '#0c0c12',
    fogNear: 40,
    fogFar: 140,
    floor: '#b4b4c0', // polished: you can see CULL in it
    wall: '#5c5c68',
    platform: '#9c9ca8',
    block: '#70707c',
    water: '#404050',
    untextured: true,
  },
  blocks,
  spawn: { x: 0, y: 0, z: 8 },
  spawnYaw: 0,
  killY: -20,
  checkpoints,
  enemies,
  pickups: [
    { pos: { x: 0, y: 0.5, z: -36 }, big: false },
    { pos: { x: -8, y: 0.5, z: -84 }, big: false },
    { pos: { x: 0, y: HIGH + 0.5, z: -92 }, big: true },
  ],
  doors: [{ box: ARENA_DOOR, axis: 'z' }],
  water: [],
  goal: null,
  boss: {
    kind: 'cull',
    pos: { x: 0, y: HIGH, z: -120 },
    arena: [{ x: ARENA.x0 + 1.5, y: HIGH, z: ARENA.z0 + 1.5 }, { x: ARENA.x1 - 1.5, y: HIGH, z: ARENA.z1 - 1.5 }],
  },
  triggers: [
    trigger('planks', area(-2, 2, -12, -6, 0)),
    trigger('frustum', area(-6, 6, -48, -43, 0)),
    trigger('lens', area(-10, 10, -85, -80, 0)),
    trigger('door', area(-5, 5, -99, -95, HIGH)),
  ],
  notes: [{ id: 'frustum', pos: { x: -8, y: 1.5, z: -84.5 }, yaw: 0 }],
  props: [],
};
