// MISSION 8: BEHIND EVERYTHING (Act 4, docs/story.md). Through the crack at the world's edge, into the
// backface: the unfinished inside-out back of the world. Grey, untextured, every edge showing, and over your
// head, upside-down copies of places you've been, hanging from nothing. Every tool, one after another:
//  - the crack: a glitch wall, Clip Dash through it
//  - backface Downtown (VERTEX's echo): planks that are only there while you look at them, a double jump
//  - backface canyon (RAY's echo): a striped cliff to climb, a gap to swing over on the Ray Line
//  - backface fortress (NORMAL's echo): a room whose way out is on its ceiling; turn it
//  - the edge again (CLIP's echo): machines on a wide deck, and a glitch wall to dash through
//  - the backface of Rivet's old workshop: MESH, the lieutenants stitched into one.
// Built in code. Lines: MISSION8 in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level, Trigger } from '../game/level';
import { type RoomSpec, type SwitchSpec, type Turn, holeBefore, shellBoxes } from '../game/turn';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });
const deck = (x0: number, x1: number, z0: number, z1: number, top: number, kind: BlockKind = 'platform', extra: Partial<Block> = {}) =>
  block(kind, box(x0, top - 1, z0, x1, top, z1), extra);

/** The upper level, from the canyon on. */
export const HIGH = 8;

/** The crack in the world's edge: a glitch wall across the start. */
export const CRACK = box(-6, 0, -0.4, 6, 8, 0);
/** The Ray Line's anchor over the canyon's gap. */
export const GAP_ANCHOR: Vec3 = { x: 0, y: HIGH + 3.5, z: -69 };
/** The last glitch wall, before the workshop. */
export const LAST_WALL = box(-7, HIGH, -124.4, 7, HIGH + 6, -124);

/** NORMAL's echo: one room, its way out on the ceiling; one turn puts it at your feet. */
export const ROOM: RoomSpec = { id: 'echo', centre: { x: 0, y: HIGH + 5, z: -88 }, half: 5, solvedBy: 'outRoom' };
export const ROOM_SOLUTION: Turn[] = [{ axis: 'x', dir: -1 }];
const SHELL = 1;
const DOOR = { half: 2, height: 4 };
export function doorway(r: RoomSpec, side: 'north' | 'south'): Box {
  const c = r.centre, h = r.half, o = r.half + SHELL;
  const y0 = c.y - h;
  return side === 'north'
    ? box(c.x - DOOR.half, y0, c.z - o, c.x + DOOR.half, y0 + DOOR.height, c.z - h)
    : box(c.x - DOOR.half, y0, c.z + h, c.x + DOOR.half, y0 + DOOR.height, c.z + o);
}
const SWITCHES: SwitchSpec[] = [
  { room: ROOM.id, pos: { x: ROOM.centre.x - ROOM.half + 0.05, y: ROOM.centre.y + 1, z: ROOM.centre.z }, normal: { x: 1, y: 0, z: 0 }, axis: 'x', dir: -1 },
];
const roomBlocks = shellBoxes(ROOM.centre, ROOM.half, SHELL, [doorway(ROOM, 'south'), holeBefore(doorway(ROOM, 'north'), ROOM.centre, ROOM_SOLUTION)])
  .map((b) => block('wall', b, { room: ROOM.id }));

/** The workshop's backface: MESH's arena. */
export const ARENA = { x0: -12, x1: 12, z0: -158, z1: -132 };
const WALL_TOP = HIGH + 13;
export const ARENA_DOOR = box(-2, HIGH, -133, 2, HIGH + 4, -132);
const PILLARS: [number, number][] = [[-6, -140], [6, -140], [-6, -150], [6, -150]];

/** Upside-down copies of places you've been, hanging over the way (too high to reach: just to see). */
function hanging(x: number, z: number, w: number, d: number, h: number, top = 42): Block[] {
  // A building upside down: its base up top, its roof (a little narrower) at the bottom
  return [
    block('wall', box(x - w / 2, top - h, z - d / 2, x + w / 2, top, z + d / 2)),
    block('block', box(x - w / 2 + 0.6, top - h - 1.2, z - d / 2 + 0.6, x + w / 2 - 0.6, top - h, z + d / 2 - 0.6)),
  ];
}

const blocks: Block[] = [
  // The world's edge, and the crack in it
  deck(-6, 6, 0, 12, 0, 'floor'),
  block('wall', CRACK, { glitch: true }),
  // Backface Downtown: a walkway, planks that are there only while you look at them, a jump to double
  deck(-3, 3, -10, -0.4, 0),
  deck(-2, 2, -18, -10, 0, 'platform', { watched: true }),
  deck(-2, 2, -26, -18, 0, 'platform', { watched: true }),
  deck(-4, 4, -40, -31.5, 0),
  // Backface canyon: a striped cliff, then a gap to swing over
  block('wall', box(-4, -1, -44, 4, HIGH, -40), { grip: true }),
  deck(-4, 4, -52, -44, HIGH, 'floor'),
  deck(-4, 4, -78, -66, HIGH, 'floor'),
  // Backface fortress: the room, between two walkways
  deck(-3, 3, -82, -78, HIGH),
  ...roomBlocks,
  deck(-3, 3, -104, -94, HIGH),
  // The edge again: a wide deck with machines on it, a ledge with a note, the last glitch wall
  deck(-7, 7, -124, -104, HIGH),
  deck(9, 11, -116, -112, HIGH + 1),
  block('wall', LAST_WALL, { glitch: true }),
  deck(-4, 4, -132, -124.4, HIGH, 'floor'),
  // The workshop's backface
  deck(ARENA.x0, ARENA.x1, ARENA.z0, ARENA.z1, HIGH, 'floor'),
  block('wall', box(ARENA.x0 - 1, HIGH, ARENA.z0 - 1, ARENA.x0, WALL_TOP, ARENA.z1)),
  block('wall', box(ARENA.x1, HIGH, ARENA.z0 - 1, ARENA.x1 + 1, WALL_TOP, ARENA.z1)),
  block('wall', box(ARENA.x0, HIGH, ARENA.z0 - 1, ARENA.x1, WALL_TOP, ARENA.z0)),
  block('wall', box(ARENA.x0 - 1, HIGH, ARENA.z1 - 1, ARENA_DOOR.min.x, WALL_TOP, ARENA.z1)),
  block('wall', box(ARENA_DOOR.max.x, HIGH, ARENA.z1 - 1, ARENA.x1 + 1, WALL_TOP, ARENA.z1)),
  block('wall', box(ARENA_DOOR.min.x, ARENA_DOOR.max.y, ARENA.z1 - 1, ARENA_DOOR.max.x, WALL_TOP, ARENA.z1)),
  block('wall', box(ARENA.x0 - 1, WALL_TOP, ARENA.z0 - 1, ARENA.x1 + 1, WALL_TOP + 1, ARENA.z1)),
  ...PILLARS.map(([x, z]) => block('block', box(x - 0.75, HIGH, z - 0.75, x + 0.75, HIGH + 4, z + 0.75))),
  // ...and its furniture, upside down on the ceiling: Rivet's bench, the mission table, the trophy wall
  block('block', box(-9, WALL_TOP - 1.2, -147, -5, WALL_TOP, -145)),
  block('block', box(4, WALL_TOP - 1.4, -144, 8, WALL_TOP, -141)),
  block('wall', box(-3, WALL_TOP - 3, -157.6, 3, WALL_TOP, -157)),
  // Over everything: Downtown, the canyon city, the fortress, hanging upside down
  ...hanging(-14, -8, 8, 8, 12),
  ...hanging(15, -20, 6, 10, 9),
  ...hanging(-16, -36, 7, 7, 15),
  ...hanging(16, -58, 9, 9, 18),
  ...hanging(-18, -72, 6, 12, 11),
  ...hanging(14, -92, 10, 10, 10, 46),
  ...hanging(-15, -110, 8, 8, 13),
];

const area = (x0: number, x1: number, z0: number, z1: number, top: number): Box => box(x0, top - 1, z0, x1, top + 3, z1);

const checkpoints: Checkpoint[] = [
  { area: area(-4, 4, -40, -33, 0), spawn: { x: 0, y: 0, z: -36 }, yaw: 0 },
  { area: area(-4, 4, -78, -70, HIGH), spawn: { x: 0, y: HIGH, z: -74 }, yaw: 0 },
  { area: area(-3, 3, -104, -97, HIGH), spawn: { x: 0, y: HIGH, z: -100 }, yaw: 0 },
  { area: area(-4, 4, -132, -125, HIGH), spawn: { x: 0, y: HIGH, z: -128 }, yaw: 0 },
];

const enemies: EnemySpawn[] = [
  { kind: 'drone', pos: { x: 2, y: 3.5, z: -14 } },
  { kind: 'hopper', pos: { x: 2, y: 0.6, z: -38 } },
  { kind: 'sentry', pos: { x: 0, y: HIGH + 0.6, z: -76.5 } },
  { kind: 'drone', pos: { x: -3, y: HIGH + 4, z: -60 } },
  { kind: 'rammer', pos: { x: 0, y: HIGH + 0.6, z: -116 } },
  { kind: 'mine', pos: { x: -4, y: HIGH + 2.5, z: -119 } },
  { kind: 'mine', pos: { x: 4, y: HIGH + 2.5, z: -119 } },
  { kind: 'collector', pos: { x: 0, y: HIGH + 3, z: -108 } },
];

const trigger = (id: string, ...areas: Box[]): Trigger => ({ id, areas });
const inside = (r: RoomSpec): Box => box(r.centre.x - r.half, r.centre.y - r.half, r.centre.z - r.half, r.centre.x + r.half, r.centre.y + r.half, r.centre.z + r.half);

export const MISSION8: Level = {
  name: 'BEHIND EVERYTHING',
  theme: {
    skyTop: '#08080e',
    skyHorizon: '#24242e', // no sky: the inside of the back of everything
    fog: '#14141a',
    fogNear: 40,
    fogFar: 150,
    floor: '#8a8a92',
    wall: '#6c6c76',
    platform: '#9c9ca4',
    block: '#7a7a84',
    water: '#404050',
    untextured: true,
  },
  blocks,
  spawn: { x: 0, y: 0, z: 9 },
  spawnYaw: 0,
  killY: -20,
  checkpoints,
  enemies,
  pickups: [
    { pos: { x: 0, y: 0.5, z: -35 }, big: false },
    { pos: { x: 0, y: HIGH + 0.5, z: -73 }, big: false },
    { pos: { x: 10, y: HIGH + 1.5, z: -113 }, big: true },
    { pos: { x: 0, y: HIGH + 0.5, z: -127 }, big: true },
  ],
  doors: [{ box: ARENA_DOOR, axis: 'z' }],
  water: [],
  goal: null,
  boss: {
    kind: 'mesh',
    pos: { x: 0, y: HIGH, z: -150 },
    arena: [{ x: ARENA.x0 + 1.5, y: HIGH, z: ARENA.z0 + 1.5 }, { x: ARENA.x1 - 1.5, y: HIGH, z: ARENA.z1 - 1.5 }],
  },
  rooms: [ROOM],
  switches: SWITCHES,
  anchors: [GAP_ANCHOR],
  triggers: [
    trigger('crack', area(-6, 6, 0, 4, 0)),
    trigger('vertexEcho', area(-3, 3, -9, -4, 0)),
    trigger('rayEcho', area(-4, 4, -52, -46, HIGH)),
    trigger('normalEcho', inside(ROOM)),
    trigger('outRoom', area(-3, 3, -100, -95, HIGH)),
    trigger('clipEcho', area(-7, 7, -112, -106, HIGH)),
  ],
  notes: [{ id: 'backface', pos: { x: 10, y: HIGH + 2.5, z: -115 }, yaw: 0 }],
  props: [],
};
