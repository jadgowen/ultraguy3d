// MISSION 6: WHICH WAY IS UP (docs/story.md). NORMAL's fortress: a chain of hollow cube rooms hanging in
// the sky over nothing, joined by open walkways. NORMAL decides which way is up: each room has gravity pads
// on its faces, and walking into one on a wall makes that wall the floor (the room tips round you, quickly,
// and you walk on across what was the wall). Each room's floor won't take you across: a wall too tall to
// jump, a floor that's gone, a door on the wrong wall. Walk its walls and ceiling round to the far door.
// Before them, the outer works: the drop ship couldn't get close, so it's islands hanging in the sky, a
// jump apart, gun posts on them, and a gap too wide to jump with an anchor over it for the Ray Line. Four
// rooms, then NORMAL's.
// The last room is NORMAL's: it turns too, and that's how you beat it. Built in code (not a text map):
// the rooms are boxes from src/game/turn.ts. Lines: MISSION6 in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level } from '../game/level';
import { LEDGE } from '../game/normal';
import { type PadSpec, type RoomSpec, SEAL, type Turn, holeBefore, shellBoxes } from '../game/turn';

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
/** Its gimbal hall: a 24 m cube (its south wall where the old, smaller room's was). It doesn't turn. */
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

/** Room D's door is on the west wall to start with, out over nothing: its three pads, in this order, walk you
 * round the north-east corner of the room, and coming round a corner like that brings the room round a
 * quarter turn under you: the door's in the north wall then, at your feet. (The tests check it.) */
export const D_TURNS: Turn[] = [{ axis: 'z', dir: -1 }, { axis: 'x', dir: -1 }, { axis: 'z', dir: 1 }];

type Face = 'floor' | 'ceiling' | 'east' | 'west' | 'north' | 'south';

/**
 * A box in a room's own terms: x and z from its middle, y up from its floor (all four rooms are 10 m cubes:
 * x and z from -5 to 5, y from 0 to 10).
 */
export function inRoom(r: RoomSpec, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box {
  const c = r.centre, f = c.y - r.half;
  return box(c.x + x0, f + y0, c.z + z0, c.x + x1, f + y1, c.z + z1);
}

/**
 * A gravity pad on a face: on a wall, `a` is along it (x on the north and south walls, z on the east and
 * west) and `b` is up it; on the floor or ceiling, `a` is x and `b` is z.
 */
export function pad(r: RoomSpec, face: Face, a: [number, number], b: [number, number]): PadSpec {
  const k = r.half, d = 0.1;
  const [a0, a1] = a, [b0, b1] = b;
  const at = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, normal: Vec3): PadSpec => ({ room: r.id, box: inRoom(r, x0, y0, z0, x1, y1, z1), normal });
  switch (face) {
    case 'east': return at(k - d, b0, a0, k, b1, a1, { x: -1, y: 0, z: 0 });
    case 'west': return at(-k, b0, a0, -k + d, b1, a1, { x: 1, y: 0, z: 0 });
    case 'north': return at(a0, b0, -k, a1, b1, -k + d, { x: 0, y: 0, z: 1 });
    case 'south': return at(a0, b0, k - d, a1, b1, k, { x: 0, y: 0, z: -1 });
    case 'floor': return at(a0, 0, b0, a1, d, b1, { x: 0, y: 1, z: 0 });
    case 'ceiling': return at(a0, 2 * k - d, b0, a1, 2 * k, b1, { x: 0, y: -1, z: 0 });
  }
}

/**
 * The rooms' pads, in the order you use them. The tests walk each room by them, and check that the way on
 * comes out at the north door, and that it doesn't without them.
 *  - A: a wall across the middle too tall to jump. Up the east wall and the wall's a wall you walk round;
 *    then down onto the floor's far half.
 *  - B: the same wall, and the east wall's north half gone. Round the room the other way: up the east wall,
 *    onto the ceiling (the wall hangs from it, and you walk under it), down the west wall, onto the floor.
 *  - C: no way across the floor; round it end over end, the other way: the south wall (the door you came in
 *    by a hole in it), the ceiling (with a hole in it), the north wall (with the way out a hole in it), and
 *    down onto the floor by the door.
 *  - D: a whole floor, but its door's on the west wall, over nothing. Walk round the north-east corner, east
 *    wall, north wall, floor: the room comes round under you and the door's at your feet.
 */
export const PAD_ROUTES: Record<string, PadSpec[]> = {
  a: [pad(ROOM_A, 'east', [1, 4], [0, 3]), pad(ROOM_A, 'floor', [2, 5], [-4, -1])],
  b: [pad(ROOM_B, 'east', [1, 4], [0, 3]), pad(ROOM_B, 'ceiling', [2, 5], [1, 4]), pad(ROOM_B, 'west', [-4, -1], [7, 10]), pad(ROOM_B, 'floor', [-5, -2], [-4, -1])],
  c: [pad(ROOM_C, 'south', [2.5, 4.5], [0, 3]), pad(ROOM_C, 'ceiling', [1, 4], [2, 5]), pad(ROOM_C, 'north', [-4, -1], [7, 10]), pad(ROOM_C, 'floor', [-5, -3], [-5, -2])],
  d: [pad(ROOM_D, 'east', [1, 4], [0, 3]), pad(ROOM_D, 'north', [2, 5], [0, 3]), pad(ROOM_D, 'floor', [-5, -2], [-5, -2])],
};
export const PADS: PadSpec[] = Object.values(PAD_ROUTES).flat();

/**
 * NORMAL's hall (its gimbal hall: a 24 m cube, it doesn't turn): balconies round three sides (not the east,
 * where it perches, half beaten), their top `LEDGE.top` up, `LEDGE.depth` deep; under them, striped pillars
 * (two a side) that the Gravity Boots climb. On the floor, the pillars are cover too.
 */
export function hallBlocks(r: RoomSpec): Block[] {
  const c = r.centre, h = r.half, f = c.y - h, top = f + LEDGE.top, under = top - LEDGE.thick, d = LEDGE.depth;
  const ledges = [
    box(c.x - h, under, c.z - h, c.x - h + d, top, c.z + h), // west
    box(c.x - h + d, under, c.z - h, c.x + h - 3, top, c.z - h + d), // north
    box(c.x - h + d, under, c.z + h - d, c.x + h - 3, top, c.z + h), // south
  ];
  // (up to the balconies' top, so you climb straight up over the lip)
  const pillars = [
    box(c.x - h, f, c.z - 7, c.x - h + d, top, c.z - 5),
    box(c.x - h, f, c.z + 5, c.x - h + d, top, c.z + 7),
    ...[-6, 6].flatMap((x) => [box(c.x + x - 1, f, c.z - h, c.x + x + 1, top, c.z - h + d), box(c.x + x - 1, f, c.z + h - d, c.x + x + 1, top, c.z + h)]),
  ];
  return [
    ...shellBoxes(c, h, SHELL, [doorway(r, 'south')]).map((b) => block('wall', b)),
    ...ledges.map((b) => block('floor', b)),
    ...pillars.map((b) => block('block', b, { grip: true })),
  ];
}

/** The wall across the middle of rooms A to C: floor to 7 m (too tall to jump), wall to wall. */
export const across = (r: RoomSpec): Block => block('wall', inRoom(r, -5, 0, -0.5, 5, 7, 0.5), { room: r.id });

/** A pad room: its shell, its holes (each a box over one face), anything inside. */
function padRoom(r: RoomSpec, holes: Box[], inside: Block[]): Block[] {
  return [...shellBoxes(r.centre, r.half, SHELL, [doorway(r, 'south'), ...holes]).map((b) => block('wall', b, { room: r.id })), ...inside];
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
  ...padRoom(ROOM_A, [doorway(ROOM_A, 'north')], [across(ROOM_A)]),
  // Halfway along each: a wider bit, for the rammers
  ...walkway(shellZ(ROOM_B, 'south'), shellZ(ROOM_A, 'north'), [-28, -24]),
  // (the east wall's north half: gone)
  ...padRoom(ROOM_B, [doorway(ROOM_B, 'north'), inRoom(ROOM_B, 5, 0, -5, 6, 10, 0)], [across(ROOM_B)]),
  ...walkway(shellZ(ROOM_C, 'south'), shellZ(ROOM_B, 'north'), [-50, -46]),
  // (a hole in the ceiling, west of the middle)
  ...padRoom(ROOM_C, [doorway(ROOM_C, 'north'), inRoom(ROOM_C, -5, 10, -2, -1, 11, 2)], [across(ROOM_C)]),
  ...walkway(shellZ(ROOM_D, 'south'), shellZ(ROOM_C, 'north'), [-72, -68]),
  ...padRoom(ROOM_D, [holeBefore(doorway(ROOM_D, 'north'), ROOM_D.centre, D_TURNS)], []),
  ...walkway(shellZ(ARENA, 'south'), shellZ(ROOM_D, 'north')),
  ...hallBlocks(ARENA),
  // NORMAL's door, shut behind you when the fight starts (hidden till then)
  block('wall', doorway(ARENA, 'south'), { group: SEAL }),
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
  rooms: [ROOM_A, ROOM_B, ROOM_C, ROOM_D],
  anchors: [OUTER_ANCHOR],
  pads: PADS,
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

