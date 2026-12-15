// MISSION 8: BEHIND EVERYTHING (Act 4, docs/story.md). Through the crack at the world's edge, into the
// backface: the unfinished inside-out back of the world. Grey, untextured, every edge showing, and over your
// head, upside-down copies of places you've been, hanging from nothing. Every tool, one after another:
//  - the crack: a glitch wall, Clip Dash through it
//  - backface Downtown (VERTEX's echo): planks that are only there while you look at them, a double jump
//  - backface canyon (RAY's echo): a striped cliff to climb, a gap to swing over on the Ray Line
//  - backface reef (FACE's echo): a flooded hall, a wall across it down into the water; dive under it
//  - backface road (EDGE's echo): barricades across the walkway to shoot (or cut) down, a rammer between
//  - backface fortress (NORMAL's echo): a room whose way out is on its ceiling; turn it
//  - the edge again (CLIP's echo): machines on a wide deck, and a glitch wall to dash through
//  - the backface of Rivet's old workshop: MESH, woven out of the lieutenants' pieces on his trophy wall.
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
/** How much further on everything from NORMAL's echo is than it was before FACE's and EDGE's echoes. */
const ON = -40;
/** FACE's echo: the flooded hall (its water), and the wall across it you dive under. */
export const POOL = box(-5, HIGH - 6, -104, 5, HIGH - 0.6, -80);
export const DIVE_WALL = box(-6, HIGH - 3, -92, 6, HIGH + 5, -91);
/** EDGE's echo: the barricades. */
export const ECHO_BARS = [box(-4, HIGH, -108, 4, HIGH + 2.4, -107.4), box(-4, HIGH, -114, 4, HIGH + 2.4, -113.4)];

/** The crack in the world's edge: a glitch wall across the start. */
export const CRACK = box(-6, 0, -0.4, 6, 8, 0);
/** The Ray Line's anchor over the canyon's gap. */
export const GAP_ANCHOR: Vec3 = { x: 0, y: HIGH + 3.5, z: -69 };
/** The last glitch wall, before the workshop. */
export const LAST_WALL = box(-7, HIGH, -124.4 + ON, 7, HIGH + 6, -124 + ON);

/** NORMAL's echo: one room, its way out on the ceiling; one turn puts it at your feet. */
export const ROOM: RoomSpec = { id: 'echo', centre: { x: 0, y: HIGH + 5, z: -88 + ON }, half: 5, solvedBy: 'outRoom' };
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
export const ARENA = { x0: -12, x1: 12, z0: -158 + ON, z1: -132 + ON };
const WALL_TOP = HIGH + 13;
export const ARENA_DOOR = box(-2, HIGH, -133 + ON, 2, HIGH + 4, -132 + ON);
export const PILLARS: [number, number][] = [[-6, -140 + ON], [6, -140 + ON], [-6, -150 + ON], [6, -150 + ON]];
/** The workshop's trophy wall (the far wall): a board, and a hook for each lieutenant's piece on it, in the
 *  order of FORMS (src/game/meshboss.ts). MESH is woven out of them, and what you rip out of it goes back. */
export const TROPHY_BOARD = box(-9, HIGH + 1.4, ARENA.z0, 9, HIGH + 5.6, ARENA.z0 + 0.3);
export const TROPHIES: Vec3[] = [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5].map((x) => ({ x, y: HIGH + 3.5, z: ARENA.z0 + 0.75 }));
/** CULL's gallery: a raised walk down each side of the hall (out of MESH's way, not out of its reach), up a
 *  step at each end, and a display case on it for each lieutenant (FORMS order: VERTEX, EDGE, FACE down the
 *  west side from the trophy wall; RAY, NORMAL, CLIP down the east). */
export const GALLERY = { depth: 3, height: 2.2, z0: ARENA.z0 + 3, z1: ARENA.z1 - 5, step: 1.1 };
/** The hall's walls, galleries and all. */
export const HALL = { x0: ARENA.x0 - GALLERY.depth, x1: ARENA.x1 + GALLERY.depth };
export const CASES: Vec3[] = [-1, 1].flatMap((side) =>
  [6, 12, 18].map((dz) => ({ x: side * (ARENA.x1 + 2), y: HIGH + GALLERY.height, z: ARENA.z0 + dz })),
);
const CASE = { half: 0.6, height: 1.1 };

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
  // Backface reef: down off a ledge into a flooded hall, under the wall across it, and up a step out
  deck(-3, 3, -80, -78, HIGH),
  deck(POOL.min.x, POOL.max.x, POOL.min.z, POOL.max.z, POOL.min.y, 'floor'),
  block('wall', box(-6, HIGH - 7, -104, -5, HIGH + 0.5, -80)),
  block('wall', box(5, HIGH - 7, -104, 6, HIGH + 0.5, -80)),
  block('wall', DIVE_WALL),
  deck(-5, 5, -104, -100, HIGH - 4), // the steps out: 2 m each, a jump up in the water
  deck(-5, 5, -104, -102, HIGH - 1.5), // (the last one a plain jump: out of the water, you fall as usual)
  // Backface road: a walkway with barricades across it
  deck(-4, 4, -118, -104, HIGH),
  ...ECHO_BARS.map((b, i) => block('platform', b, { group: `echoBar${i + 1}`, breakable: 8 })),
  // Backface fortress: the room, between two walkways
  deck(-3, 3, -82 + ON, -78 + ON, HIGH),
  ...roomBlocks,
  deck(-3, 3, -104 + ON, -94 + ON, HIGH),
  // The edge again: a wide deck with machines on it, a ledge with a note, the last glitch wall
  deck(-7, 7, -124 + ON, -104 + ON, HIGH),
  deck(9, 11, -116 + ON, -112 + ON, HIGH + 1),
  block('wall', LAST_WALL, { glitch: true }),
  deck(-4, 4, -132 + ON, -124.4 + ON, HIGH, 'floor'),
  // The workshop's backface
  deck(HALL.x0, HALL.x1, ARENA.z0, ARENA.z1, HIGH, 'floor'),
  block('wall', box(HALL.x0 - 1, HIGH, ARENA.z0 - 1, HALL.x0, WALL_TOP, ARENA.z1)),
  block('wall', box(HALL.x1, HIGH, ARENA.z0 - 1, HALL.x1 + 1, WALL_TOP, ARENA.z1)),
  block('wall', box(HALL.x0, HIGH, ARENA.z0 - 1, HALL.x1, WALL_TOP, ARENA.z0)),
  block('wall', box(HALL.x0 - 1, HIGH, ARENA.z1 - 1, ARENA_DOOR.min.x, WALL_TOP, ARENA.z1)),
  block('wall', box(ARENA_DOOR.max.x, HIGH, ARENA.z1 - 1, HALL.x1 + 1, WALL_TOP, ARENA.z1)),
  block('wall', box(ARENA_DOOR.min.x, ARENA_DOOR.max.y, ARENA.z1 - 1, ARENA_DOOR.max.x, WALL_TOP, ARENA.z1)),
  block('wall', box(HALL.x0 - 1, WALL_TOP, ARENA.z0 - 1, HALL.x1 + 1, WALL_TOP + 1, ARENA.z1)),
  // CULL's gallery down each side, a step up at each end, and its cases
  ...[[HALL.x0, ARENA.x0], [ARENA.x1, HALL.x1]].flatMap(([x0, x1]) => [
    block('block', box(x0, HIGH, GALLERY.z0, x1, HIGH + GALLERY.height, GALLERY.z1)),
    block('block', box(x0, HIGH, GALLERY.z0 - 2, x1, HIGH + GALLERY.step, GALLERY.z0)),
    block('block', box(x0, HIGH, GALLERY.z1, x1, HIGH + GALLERY.step, GALLERY.z1 + 2)),
  ]),
  ...CASES.map((c) => block('block', box(c.x - CASE.half, c.y, c.z - CASE.half, c.x + CASE.half, c.y + CASE.height, c.z + CASE.half))),
  ...PILLARS.map(([x, z]) => block('block', box(x - 0.75, HIGH, z - 0.75, x + 0.75, HIGH + 4, z + 0.75))),
  // ...and its furniture, upside down on the ceiling (Rivet's bench, the mission table); the trophy wall, the far wall
  block('block', box(-9, WALL_TOP - 1.2, -147 + ON, -5, WALL_TOP, -145 + ON)),
  block('block', box(4, WALL_TOP - 1.4, -144 + ON, 8, WALL_TOP, -141 + ON)),
  block('block', TROPHY_BOARD),
  // Over everything: Downtown, the canyon city, the fortress, hanging upside down
  ...hanging(-14, -8, 8, 8, 12),
  ...hanging(15, -20, 6, 10, 9),
  ...hanging(-16, -36, 7, 7, 15),
  ...hanging(16, -58, 9, 9, 18),
  ...hanging(-18, -72, 6, 12, 11),
  ...hanging(-16, -94, 8, 8, 12),
  ...hanging(15, -112, 7, 9, 10),
  ...hanging(14, -92 + ON, 10, 10, 10, 46),
  ...hanging(-15, -110 + ON, 8, 8, 13),
];

const area = (x0: number, x1: number, z0: number, z1: number, top: number): Box => box(x0, top - 1, z0, x1, top + 3, z1);

const checkpoints: Checkpoint[] = [
  { area: area(-4, 4, -40, -33, 0), spawn: { x: 0, y: 0, z: -36 }, yaw: 0 },
  { area: area(-4, 4, -78, -70, HIGH), spawn: { x: 0, y: HIGH, z: -74 }, yaw: 0 },
  { area: area(-4, 4, -106, -104, HIGH), spawn: { x: 0, y: HIGH, z: -105 }, yaw: 0 },
  { area: area(-3, 3, -104 + ON, -97 + ON, HIGH), spawn: { x: 0, y: HIGH, z: -100 + ON }, yaw: 0 },
  { area: area(-4, 4, -132 + ON, -125 + ON, HIGH), spawn: { x: 0, y: HIGH, z: -128 + ON }, yaw: 0 },
];

const enemies: EnemySpawn[] = [
  { kind: 'drone', pos: { x: 2, y: 3.5, z: -14 } },
  { kind: 'hopper', pos: { x: 2, y: 0.6, z: -38 } },
  { kind: 'burrower', pos: { x: -2, y: 0.55, z: -30 } },
  { kind: 'sentry', pos: { x: 0, y: HIGH + 0.6, z: -76.5 } },
  { kind: 'drone', pos: { x: -3, y: HIGH + 4, z: -60 } },
  { kind: 'bomber', pos: { x: 2, y: HIGH + 6, z: -68 } },
  // FACE's echo: things in the water
  { kind: 'drone', pos: { x: 2, y: HIGH + 3, z: -86 } },
  { kind: 'collector', pos: { x: -2, y: HIGH - 4, z: -97 } },
  { kind: 'hopper', pos: { x: 2, y: HIGH - 5.4, z: -84 } },
  // EDGE's echo: a rammer between the barricades, a gun post past them
  { kind: 'rammer', pos: { x: 0, y: HIGH + 0.6, z: -111 } },
  { kind: 'sentry', pos: { x: 2.5, y: HIGH + 0.6, z: -117 } },
  { kind: 'warden', pos: { x: -2.5, y: HIGH + 0.8, z: -110 } },
  { kind: 'rammer', pos: { x: 0, y: HIGH + 0.6, z: -116 + ON } },
  { kind: 'mine', pos: { x: -4, y: HIGH + 2.5, z: -119 + ON } },
  { kind: 'mine', pos: { x: 4, y: HIGH + 2.5, z: -119 + ON } },
  { kind: 'collector', pos: { x: 0, y: HIGH + 3, z: -108 + ON } },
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
    { pos: { x: 0, y: HIGH - 2.5, z: -102 }, big: false },
    { pos: { x: 10, y: HIGH + 1.5, z: -113 + ON }, big: true },
    { pos: { x: 0, y: HIGH + 0.5, z: -127 + ON }, big: true },
  ],
  doors: [{ box: ARENA_DOOR, axis: 'z' }],
  water: [POOL],
  goal: null,
  boss: {
    kind: 'mesh',
    pos: { x: 0, y: HIGH, z: -150 + ON },
    arena: [{ x: ARENA.x0 + 1.5, y: HIGH, z: ARENA.z0 + 1.5 }, { x: ARENA.x1 - 1.5, y: HIGH, z: ARENA.z1 - 1.5 }],
    trophies: TROPHIES,
  },
  rooms: [ROOM],
  switches: SWITCHES,
  anchors: [GAP_ANCHOR],
  triggers: [
    trigger('crack', area(-6, 6, 0, 4, 0)),
    trigger('vertexEcho', area(-3, 3, -9, -4, 0)),
    trigger('rayEcho', area(-4, 4, -52, -46, HIGH)),
    trigger('normalEcho', inside(ROOM)),
    trigger('faceEcho', area(-3, 3, -80, -78, HIGH)),
    trigger('edgeEcho', area(-4, 4, -106, -104, HIGH)),
    trigger('outRoom', area(-3, 3, -100 + ON, -95 + ON, HIGH)),
    trigger('clipEcho', area(-7, 7, -112 + ON, -106 + ON, HIGH)),
  ],
  notes: [{ id: 'backface', pos: { x: 10, y: HIGH + 2.5, z: -115 + ON }, yaw: 0 }],
  props: [],
  // The back of everything: grey chunks of it adrift, a floor of nothing far below
  scenery: { seed: 8, wallsFrom: 99, skyline: false, mesas: false, birds: 0, debris: 60, cubes: 14, dust: '#a8a8b8' },
};
