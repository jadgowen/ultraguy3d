// MISSION 9: CULL (Act 4, docs/story.md). The centre of the backface, inside the camera's own view.
//  - the near plane: a walkway, then planks that are only there while you look at them
//  - the depth buffer: everything you've learned, once more, layer on layer: a glitch wall to dash
//    through, a striped wall up to the next layer, a gap with an anchor over it for the Ray Line, a
//    striped ceiling to hang from over a drop, and down into...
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
/** How much further on everything from the frustum is than it was before the depth buffer. */
const ON = -40;
/** The depth buffer: its glitch wall, the striped wall up, the Ray Line's anchor, the ceiling to hang from. */
export const DEPTH_WALL = box(-5, 0, -42.4, 5, 6, -42);
export const LAYER_WALL = box(-5, -1, -52, 5, HIGH, -50);
export const LAYER_ANCHOR = { x: 0, y: HIGH + 3.5, z: -69 };
export const HANG = box(-3, HIGH + 3.1, -83, 3, HIGH + 3.6, -71);
/** Where the hang lets you down: a ledge at the frustum's mouth. */
export const LEDGE = box(-3, HIGH - 1, -82, 3, HIGH, -80);
/** The middle of everything: CULL's arena. */
export const ARENA = { x0: -16, x1: 16, z0: -134 + ON, z1: -101 + ON };
const WALL_TOP = HIGH + 10;
export const ARENA_DOOR = box(-2, HIGH, -102 + ON, 2, HIGH + 4, -101 + ON);
/** The frustum: from here it widens, to there. */
const FRUSTUM = { z0: -42 + ON, z1: -86 + ON, near: 4, far: 10 };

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
  // The depth buffer: a glitch wall, a layer, a striped wall up to the next layer...
  block('wall', DEPTH_WALL, { glitch: true }),
  deck(-5, 5, -50, -42, 0),
  block('wall', LAYER_WALL, { grip: true }),
  deck(-5, 5, -60, -52, HIGH),
  // ...a gap with an anchor over the far side, and past it a striped ceiling over a drop, to a ledge
  deck(-3, 3, -73, -66, HIGH),
  block('wall', HANG, { grip: true }),
  block('platform', LEDGE),
  // The frustum: the camera's view, widening
  deck(-FRUSTUM.far, FRUSTUM.far, FRUSTUM.z1, FRUSTUM.z0, 0, 'floor'),
  ...frustumWalls(),
  block('block', box(-6, 0, -60 + ON, -4, 1.4, -58 + ON)),
  block('block', box(4, 0, -70 + ON, 6, 1.4, -68 + ON)),
  // The lens: a striped wall up to the door
  block('wall', box(-FRUSTUM.far - 1, -1, -88 + ON, FRUSTUM.far + 1, HIGH, -86 + ON), { grip: true }),
  deck(-5, 5, -101 + ON, -88 + ON, HIGH, 'floor'),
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
  ...hanging(16, -58, 7, 7, 11),
  ...hanging(-17, -76, 8, 10, 13),
  ...hanging(-18, -54 + ON, 9, 9, 14),
  ...hanging(18, -70 + ON, 8, 12, 9),
  ...hanging(-24, -112 + ON, 10, 10, 12, 44),
  ...hanging(26, -124 + ON, 8, 8, 15, 44),
];

const area = (x0: number, x1: number, z0: number, z1: number, top: number): Box => box(x0, top - 1, z0, x1, top + 3, z1);

const checkpoints: Checkpoint[] = [
  { area: area(-5, 5, -42, -33, 0), spawn: { x: 0, y: 0, z: -37 }, yaw: 0 },
  { area: area(-5, 5, -60, -53, HIGH), spawn: { x: 0, y: HIGH, z: -56 }, yaw: 0 },
  { area: area(-5, 5, -100 + ON, -89 + ON, HIGH), spawn: { x: 0, y: HIGH, z: -94 + ON }, yaw: 0 },
];

const enemies: EnemySpawn[] = [
  // The depth buffer
  { kind: 'hopper', pos: { x: 3, y: 0.6, z: -46 } },
  { kind: 'warden', pos: { x: -3, y: 0.8, z: -40 } },
  { kind: 'sentry', pos: { x: -3, y: HIGH + 0.6, z: -58 } },
  { kind: 'drone', pos: { x: 3, y: HIGH + 4, z: -64 } },
  { kind: 'drone', pos: { x: -3, y: HIGH + 1, z: -77 } },
  { kind: 'splitter', pos: { x: 3, y: HIGH + 0.65, z: -70 } },
  // The frustum
  { kind: 'drone', pos: { x: -3, y: 3.5, z: -52 + ON } },
  { kind: 'sentry', pos: { x: 0, y: 0.6, z: -64 + ON } },
  { kind: 'hopper', pos: { x: 5, y: 0.6, z: -56 + ON } },
  { kind: 'burrower', pos: { x: 1, y: 0.55, z: -64 + ON } },
  { kind: 'bomber', pos: { x: 0, y: 7, z: -68 + ON } },
  { kind: 'mine', pos: { x: -5, y: 2.5, z: -74 + ON } },
  { kind: 'mine', pos: { x: 5, y: 2.5, z: -76 + ON } },
  { kind: 'rammer', pos: { x: 0, y: 0.6, z: -80 + ON } },
  { kind: 'drone', pos: { x: 4, y: 4, z: -82 + ON } },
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
    { pos: { x: 0, y: HIGH + 0.5, z: -70 }, big: false },
    { pos: { x: -8, y: 0.5, z: -84 + ON }, big: false },
    { pos: { x: 0, y: HIGH + 0.5, z: -92 + ON }, big: true },
  ],
  doors: [{ box: ARENA_DOOR, axis: 'z' }],
  water: [],
  goal: null,
  boss: {
    kind: 'cull',
    pos: { x: 0, y: HIGH, z: -120 + ON },
    arena: [{ x: ARENA.x0 + 1.5, y: HIGH, z: ARENA.z0 + 1.5 }, { x: ARENA.x1 - 1.5, y: HIGH, z: ARENA.z1 - 1.5 }],
  },
  triggers: [
    trigger('planks', area(-2, 2, -12, -6, 0)),
    trigger('depth', area(-5, 5, -42, -36, 0)),
    trigger('layers', area(-5, 5, -60, -54, HIGH)),
    trigger('frustum', area(-6, 6, -48 + ON, -43 + ON, 0)),
    trigger('lens', area(-10, 10, -85 + ON, -80 + ON, 0)),
    trigger('door', area(-5, 5, -99 + ON, -95 + ON, HIGH)),
  ],
  notes: [{ id: 'frustum', pos: { x: -8, y: 1.5, z: -84.5 + ON }, yaw: 0 }],
  props: [],
  anchors: [LAYER_ANCHOR],
  // The middle of everything: the dark, chunks of all of it adrift, nothing else
  scenery: { seed: 9, wallsFrom: 99, skyline: false, mesas: false, birds: 0, debris: 50, cubes: 10, dust: '#c8c8e0' },
};
