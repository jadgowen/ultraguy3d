// MISSION 6: WHICH WAY IS UP (docs/story.md). NORMAL's fortress: a chain of hollow cube rooms hanging in
// the sky over nothing, joined by open walkways. Each room's way out starts in the wrong place: on the
// ceiling, high on a side wall. Shoot the switches on its walls and the room turns a quarter turn (you
// with it): a wall becomes the floor. Turn it until the way out is a door at your feet, on the far side.
// Before them, the outer works: the drop ship couldn't get close, so it's islands hanging in the sky, a
// jump apart, gun posts on them, and a gap too wide to jump with an anchor over it for the Ray Line. Four
// rooms (the last with a switch that turns it the wrong way), then NORMAL's.
// The last room is NORMAL's: it turns too, and that's how you beat it. Built in code (not a text map):
// the rooms are boxes from src/game/turn.ts. Lines: MISSION6 in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level } from '../game/level';
import { NORMAL } from '../game/normal';
import { type RoomSpec, SEAL, type SwitchSpec, type Turn, holeBefore, quarterBox, shellBoxes } from '../game/turn';

/** The rooms' walls are this thick. */
export const SHELL = 1;
/** A door: this wide, this high. */
const DOOR = { half: 2, height: 4 };

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });

/** A doorway through a room's north or south wall, at floor level. */
export function doorway(r: RoomSpec, side: 'north' | 'south'): Box {
  const c = r.centre, h = r.half, o = r.half + SHELL;
  const y0 = c.y - h;
  return side === 'north'
    ? box(c.x - DOOR.half, y0, c.z - o, c.x + DOOR.half, y0 + DOOR.height, c.z - h)
    : box(c.x - DOOR.half, y0, c.z + h, c.x + DOOR.half, y0 + DOOR.height, c.z + o);
}

/** The rooms, south to north. The floor's at 0 in all of them (the middle is `half` up). */
export const ROOM_A: RoomSpec = { id: 'a', centre: { x: 0, y: 5, z: -14 }, half: 5, solvedBy: 'outA' };
export const ROOM_B: RoomSpec = { id: 'b', centre: { x: 0, y: 5, z: -36 }, half: 5, solvedBy: 'outB' };
export const ROOM_C: RoomSpec = { id: 'c', centre: { x: 0, y: 5, z: -58 }, half: 5, solvedBy: 'outC' };
export const ROOM_D: RoomSpec = { id: 'd', centre: { x: 0, y: 5, z: -80 }, half: 5, solvedBy: 'outD' };
/** NORMAL's room, and how much further on it is than it was before room D (everything round it moved too). */
const ON = -24;
/** Its gimbal hall: a 24 m cube (its south wall where the old, smaller room's was). */
export const ARENA: RoomSpec = { id: 'arena', centre: { x: 0, y: 12, z: -87 + ON }, half: 12 };

/** The outer works: islands in the sky before the landing pad, and the Ray Line's anchor over the gap. */
export const ISLANDS: Box[] = [
  box(-3, 0, 51, 3, 1, 57),
  box(2, 1.5, 41, 8, 2.5, 46),
  box(-6, 1, 30, 0, 2, 36),
];
/** The buoy under the anchor, and the anchor. */
export const BUOY = box(-2, 1, 18, 2, 2, 22);
export const OUTER_ANCHOR: Vec3 = { x: -1, y: 6.5, z: 21 };

/** The turns that solve each room (the tests check they do). */
export const SOLUTIONS: Record<string, Turn[]> = {
  a: [{ axis: 'x', dir: -1 }],
  b: [{ axis: 'z', dir: 1 }, { axis: 'x', dir: -1 }],
  c: [{ axis: 'x', dir: 1 }, { axis: 'z', dir: -1 }, { axis: 'x', dir: 1 }],
  // Its way out starts high on the east wall; a third switch turns it the wrong way
  d: [{ axis: 'z', dir: 1 }, { axis: 'x', dir: -1 }, { axis: 'z', dir: 1 }],
};

/** A switch on a wall: `at` is its offset from the room's middle, on the inside of the wall `normal` faces out of. */
function sw(r: RoomSpec, at: Vec3, normal: Vec3, axis: 'x' | 'z', dir: 1 | -1): SwitchSpec {
  const c = r.centre;
  return { room: r.id, pos: { x: c.x + at.x, y: c.y + at.y, z: c.z + at.z }, normal, axis, dir };
}

const W = (r: RoomSpec) => -r.half + 0.05; // just off the west wall
const E = (r: RoomSpec) => r.half - 0.05;
const S = (r: RoomSpec) => r.half - 0.05;

export const SWITCHES: SwitchSpec[] = [
  // A: one switch, to learn what they do
  sw(ROOM_A, { x: W(ROOM_A), y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 'x', -1),
  // B: two
  sw(ROOM_B, { x: 3, y: 1.5, z: S(ROOM_B) }, { x: 0, y: 0, z: -1 }, 'z', 1),
  sw(ROOM_B, { x: W(ROOM_B), y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 'x', -1),
  // C: two, the other ways round, and it takes three turns
  sw(ROOM_C, { x: -3, y: 1.5, z: S(ROOM_C) }, { x: 0, y: 0, z: -1 }, 'z', -1),
  sw(ROOM_C, { x: W(ROOM_C), y: 1, z: 0 }, { x: 1, y: 0, z: 0 }, 'x', 1),
  // D: one on the north wall, one on the east, and one (on the west) that turns it the wrong way
  sw(ROOM_D, { x: 3, y: 1.5, z: -ROOM_D.half + 0.05 }, { x: 0, y: 0, z: 1 }, 'z', 1),
  sw(ROOM_D, { x: E(ROOM_D), y: 1, z: 2 }, { x: -1, y: 0, z: 0 }, 'x', -1),
  sw(ROOM_D, { x: W(ROOM_D), y: 1, z: -2 }, { x: 1, y: 0, z: 0 }, 'z', -1),
  // NORMAL's hall: two each side wall, one each way (they stay side walls: it only turns about X), on the
  // diagonals between the wells' spike banks (a turn swings them round, from diagonal to diagonal, never into
  // a bank). Low to start with, so you can reach them; a turn sends one of each pair high.
  sw(ARENA, { x: W(ARENA), y: -6, z: 6 }, { x: 1, y: 0, z: 0 }, 'x', -1),
  sw(ARENA, { x: W(ARENA), y: -6, z: -6 }, { x: 1, y: 0, z: 0 }, 'x', 1),
  sw(ARENA, { x: E(ARENA), y: -6, z: -6 }, { x: -1, y: 0, z: 0 }, 'x', 1),
  sw(ARENA, { x: E(ARENA), y: -6, z: 6 }, { x: -1, y: 0, z: 0 }, 'x', -1),
];

/**
 * Cover in NORMAL's hall: two plinths on the floor, either side of the middle, and the same on every face a
 * turn brings down (the north wall, the ceiling, the south wall), so whichever is the floor, it's the same.
 * Up on the walls they're ledges.
 */
export function hallCover(r: RoomSpec): Box[] {
  const c = r.centre, k = NORMAL.cover, y0 = c.y - r.half;
  const out: Box[] = [];
  for (const side of [-1, 1]) {
    let b = box(c.x + side * k.x - k.half, y0, c.z - k.half, c.x + side * k.x + k.half, y0 + k.height, c.z + k.half);
    for (let q = 0; q < 4; q++) {
      out.push(b);
      b = quarterBox(b, c, 'x', 1);
    }
  }
  return out;
}


function roomBlocks(r: RoomSpec, exit: Box | null): Block[] {
  const holes = [doorway(r, 'south')];
  if (exit) holes.push(exit);
  return shellBoxes(r.centre, r.half, SHELL, holes).map((b) => block('wall', b, { room: r.id }));
}

/**
 * A walkway from z0 to z1 (south to north), over the void, with low rails. `wide`: a stretch [north, south]
 * where it opens out to 14 m across (room for rammers to charge), railed round its own edge.
 */
function walkway(z0: number, z1: number, wide?: [number, number]): Block[] {
  const out = [block('platform', box(-3, -1, z0, 3, 0, z1))];
  const rails = (a: number, b: number, x: number) => out.push(block('block', box(x, 0, a, x + 0.5, 0.8, b)));
  const runs: [number, number][] = wide ? [[z0, wide[0]], [wide[1], z1]] : [[z0, z1]];
  for (const [a, b] of runs) if (b - a > 0.01) {
    rails(a, b, -3.5);
    rails(a, b, 3);
  }
  if (wide) {
    const [n, so] = wide;
    out.push(block('platform', box(-7, -1, n, 7, 0, so)));
    rails(n, so, -7.5);
    rails(n, so, 7);
    for (const z of [n, so - 0.5]) {
      out.push(block('block', box(-7.5, 0, z, -3, 0.8, z + 0.5)));
      out.push(block('block', box(3, 0, z, 7.5, 0.8, z + 0.5)));
    }
  }
  return out;
}

const shellZ = (r: RoomSpec, side: 'north' | 'south') => (side === 'north' ? r.centre.z - r.half - SHELL : r.centre.z + r.half + SHELL);

/** Under an island (or the pad), the rock it was torn up with, narrowing to a point. */
function underside(b: Box): Block[] {
  const out: Block[] = [];
  let { x: x0, z: z0 } = b.min, { x: x1, z: z1 } = b.max, y = b.min.y;
  for (const drop of [1.4, 1.8, 2.4]) {
    const inX = Math.min(0.9, (x1 - x0) / 5), inZ = Math.min(0.9, (z1 - z0) / 5);
    x0 += inX; x1 -= inX; z0 += inZ; z1 -= inZ;
    out.push(block('block', box(x0, y - drop, z0, x1, y, z1), { look: 'rock' }));
    y -= drop;
  }
  return out;
}

const blocks: Block[] = [
  // Where the drop ship left you, as close as it dared: a broken pad, out past the fortress
  block('floor', box(-6, -1, 62, 6, 0, 76), { look: 'concrete' }),
  ...underside(box(-6, -1, 62, 6, 0, 76)),
  // The outer works: islands hanging in the sky, a jump (and a double jump) apart, rock torn out of the ground
  ...ISLANDS.flatMap((b) => [block('floor', b, { look: 'rock' }), ...underside(b)]),
  block('block', box(4, 2.5, 41.5, 5.5, 3.5, 43), { look: 'rust' }), // a gun post's footing
  block('platform', BUOY, { look: 'rust' }),
  // The landing pad
  block('floor', box(-8, -1, 0, 8, 0, 14)),
  // Side ledges off the pad, with sentries on them
  block('platform', box(-14, 1, 2, -9, 2, 7)),
  block('platform', box(9, 1, 2, 14, 2, 7)),
  ...walkway(shellZ(ROOM_A, 'south'), 0),
  ...roomBlocks(ROOM_A, holeBefore(doorway(ROOM_A, 'north'), ROOM_A.centre, SOLUTIONS.a)),
  // Halfway along each: a wider bit, for the rammers
  ...walkway(shellZ(ROOM_B, 'south'), shellZ(ROOM_A, 'north'), [-28, -24]),
  ...roomBlocks(ROOM_B, holeBefore(doorway(ROOM_B, 'north'), ROOM_B.centre, SOLUTIONS.b)),
  ...walkway(shellZ(ROOM_C, 'south'), shellZ(ROOM_B, 'north'), [-50, -46]),
  ...roomBlocks(ROOM_C, holeBefore(doorway(ROOM_C, 'north'), ROOM_C.centre, SOLUTIONS.c)),
  ...walkway(shellZ(ROOM_D, 'south'), shellZ(ROOM_C, 'north'), [-72, -68]),
  ...roomBlocks(ROOM_D, holeBefore(doorway(ROOM_D, 'north'), ROOM_D.centre, SOLUTIONS.d)),
  ...walkway(shellZ(ARENA, 'south'), shellZ(ROOM_D, 'north')),
  ...roomBlocks(ARENA, null),
  ...hallCover(ARENA).map((b) => block('block', b, { room: ARENA.id })),
  // NORMAL's door, shut behind you when the fight starts (hidden till then)
  block('wall', doorway(ARENA, 'south'), { room: ARENA.id, group: SEAL }),
];

const area = (z0: number, z1: number): Box => box(-3.5, -1, Math.min(z0, z1), 3.5, 3, Math.max(z0, z1));

const checkpoints: Checkpoint[] = [
  { area: area(shellZ(ROOM_A, 'north'), shellZ(ROOM_B, 'south')), spawn: { x: 0, y: 0, z: -26 }, yaw: 0 },
  { area: area(shellZ(ROOM_B, 'north'), shellZ(ROOM_C, 'south')), spawn: { x: 0, y: 0, z: -48 }, yaw: 0 },
  { area: area(shellZ(ROOM_C, 'north'), shellZ(ROOM_D, 'south')), spawn: { x: 0, y: 0, z: -70 }, yaw: 0 },
  { area: area(shellZ(ROOM_D, 'north'), shellZ(ARENA, 'south')), spawn: { x: 0, y: 0, z: -70 + ON }, yaw: 0 },
  // The landing pad, past the outer works
  { area: box(-8, -1, 0, 8, 3, 14), spawn: { x: 0, y: 0, z: 10 }, yaw: 0 },
];

const enemies: EnemySpawn[] = [
  // The outer works
  { kind: 'sentry', pos: { x: 4.75, y: 4.1, z: 42.25 } },
  { kind: 'drone', pos: { x: 3, y: 5, z: 50 } },
  { kind: 'sentry', pos: { x: -4.5, y: 2.6, z: 31.5 } },
  { kind: 'mine', pos: { x: 1, y: 4, z: 26 } },
  { kind: 'sentry', pos: { x: -11.5, y: 2.6, z: 4.5 } },
  { kind: 'sentry', pos: { x: 11.5, y: 2.6, z: 4.5 } },
  { kind: 'mine', pos: { x: 0, y: 2.5, z: -3 } },
  { kind: 'rammer', pos: { x: 4, y: 0.6, z: -26 } },
  { kind: 'mine', pos: { x: -4, y: 2.5, z: -25 } },
  { kind: 'drone', pos: { x: 6, y: 4, z: -22 } },
  { kind: 'rammer', pos: { x: -4, y: 0.6, z: -48 } },
  { kind: 'rammer', pos: { x: 4, y: 0.6, z: -47 } },
  // A warden holds the middle of B: get round its shield
  { kind: 'warden', pos: { x: 0, y: 0.8, z: -44 } },
  { kind: 'sentry', pos: { x: 0, y: 0.6, z: -50.5 } },
  // Between C and D: rammers again, on the wide bit
  { kind: 'rammer', pos: { x: 3, y: 0.6, z: -70 } },
  { kind: 'drone', pos: { x: -5, y: 4, z: -69 } },
  { kind: 'burrower', pos: { x: -1, y: 0.55, z: -67 } },
  { kind: 'mine', pos: { x: -2, y: 2.5, z: -67 + ON } },
  { kind: 'mine', pos: { x: 2, y: 2.5, z: -69 + ON } },
];

const trigger = (id: string, b: Box) => ({ id, areas: [b] });
const inside = (r: RoomSpec): Box => box(r.centre.x - r.half, r.centre.y - r.half, r.centre.z - r.half, r.centre.x + r.half, r.centre.y + r.half, r.centre.z + r.half);

export const MISSION6: Level = {
  name: 'WHICH WAY IS UP',
  theme: {
    skyTop: '#1a1440',
    skyHorizon: '#c06aa0', // dusk, high up
    fog: '#a070a8',
    fogNear: 60,
    fogFar: 220,
    floor: '#5a5878',
    wall: '#7a6aa8', // NORMAL's violet
    platform: '#d8c070',
    block: '#3a3858',
    water: '#2aa8c0',
  },
  blocks,
  spawn: { x: 0, y: 0, z: 72 },
  spawnYaw: 0,
  killY: -30,
  checkpoints,
  enemies,
  pickups: [
    { pos: { x: -11.5, y: 2.6, z: 3 }, big: true },
    { pos: { x: 6, y: 0.5, z: -25 }, big: false },
    { pos: { x: -6, y: 0.5, z: -47 }, big: false },
    { pos: { x: 5, y: 3, z: 44.5 }, big: false },
    { pos: { x: 0, y: 0.5, z: -70.5 }, big: false },
    { pos: { x: 0, y: 0.5, z: -72 + ON }, big: true },
  ],
  doors: [],
  water: [],
  goal: null,
  boss: { kind: 'normal', pos: { x: 0, y: 0, z: ARENA.centre.z - 4 }, arena: [], room: ARENA },
  rooms: [ROOM_A, ROOM_B, ROOM_C, ROOM_D, ARENA],
  anchors: [OUTER_ANCHOR],
  switches: SWITCHES,
  triggers: [
    trigger('fortress', box(-8, -1, 0, 8, 3, 7)),
    trigger('roomA', inside(ROOM_A)),
    trigger('outA', area(shellZ(ROOM_A, 'north') - 1, shellZ(ROOM_B, 'south'))),
    trigger('roomB', inside(ROOM_B)),
    trigger('outB', area(shellZ(ROOM_B, 'north') - 1, shellZ(ROOM_C, 'south'))),
    trigger('roomC', inside(ROOM_C)),
    trigger('outC', area(shellZ(ROOM_C, 'north') - 1, shellZ(ROOM_D, 'south'))),
    trigger('roomD', inside(ROOM_D)),
    trigger('outD', area(shellZ(ROOM_D, 'north') - 1, shellZ(ARENA, 'south'))),
    trigger('islands', box(-3, 0, 51, 3, 4, 57)),
    trigger('gap', box(-6, 1, 30, 0, 5, 36)),
  ],
  notes: [{ id: 'normals', pos: { x: 12, y: 3, z: 3 }, yaw: 0 }],
  props: [],
  // High over a sea of cloud: NORMAL's other rooms hanging out in the dusk, turning, and drifting rubble
  scenery: { seed: 6, wallsFrom: 99, skyline: false, mesas: false, birds: 0, debris: 40, cubes: 22, street: { y: -70, colour: '#c88ab0' }, dust: '#ffd8f0' },
};

