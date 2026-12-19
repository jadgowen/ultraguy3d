// MISSION 6: WHICH WAY IS UP (docs/story.md). NORMAL's fortress: a chain of hollow cube rooms hung between
// its towers, high over a sea of cloud, joined by open walkways. NORMAL decides which way is up: each room has gravity pads
// on its faces, and walking into one on a wall makes that wall the floor (the room tips round you, quickly,
// and you walk on across what was the wall). Each room's floor won't take you across: a wall too tall to
// jump, a floor that's gone, a door on the wrong wall. Walk its walls and ceiling round to the far door.
// Before them, the outer works: the drop ship couldn't get close, so it's islands hanging in the sky, a
// jump apart, gun posts on them, and a gap too wide to jump with an anchor over it for the Ray Line. Four
// rooms, then NORMAL's. Between the rooms, NORMAL's pull leaks out onto the walkways as gravity bands
// (src/game/drift.ts), and each stretch is its own:
//  - Out of A, the long jump: the walkway breaks off over two gaps too wide to jump, a ledge between with a
//    gun post on it; a band across each that throws you over while it's lit (jump into it then).
//  - A to B, the sideways span: a deck with no rails, three bands across it that pulse, shoving you off
//    the side while they're lit; then a wide bit with a rammer.
//  - B to C, the lift: the walkway stops; step off into a band that lifts you up to a high span (a gun
//    post on it, and a band across it), then down off its end.
//  - Out of C, the gallery: a covered walkway, windows down both sides and gun towers outside shooting in,
//    crates to get behind, a hole in the floor with a band over it that shoves you back, a rammer.
//  - C to D, the stepping cubes: NORMAL's cubes hanging a jump apart, a band across the middle of them;
//    then a gap too wide to jump with an anchor over it; a wide deck with a warden on it.
//  - Out of D, the stack: two lifts that pulse (lit, up; dark, you sink till the next lifts you), a
//    platform on each, a band across the top one and a gun post on it, then down to the court.
//  - D to NORMAL, the court: a broad causeway, bands that push you back the way you came, gun towers on
//    both sides, pillars to hide behind.
// The last room is NORMAL's: it turns too, and that's how you beat it. Built in code (not a text map):
// the rooms are boxes from src/game/turn.ts. Round it, the fortress they hang in (src/render/fortress.ts).
// Lines: MISSION6 in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level } from '../game/level';
import type { DriftSpec } from '../game/drift';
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

/** The rooms, south to north, 40 m and more of walkway between each (more since round 129's stretches). The floor's at 0 in all of them (the middle is `half` up). */
export const ROOM_A: RoomSpec = { id: 'a', centre: { x: 0, y: 5, z: -14 }, half: 5, solvedBy: 'outA' };
export const ROOM_B: RoomSpec = { id: 'b', centre: { x: 0, y: 5, z: -98 }, half: 5, solvedBy: 'outB' };
export const ROOM_C: RoomSpec = { id: 'c', centre: { x: 0, y: 5, z: -150 }, half: 5, solvedBy: 'outC' };
export const ROOM_D: RoomSpec = { id: 'd', centre: { x: 0, y: 5, z: -240 }, half: 5, solvedBy: 'outD' };
/** NORMAL's gimbal hall: a 24 m cube, 40 m on from room D. It doesn't turn. */
export const ARENA: RoomSpec = { id: 'arena', centre: { x: 0, y: 12, z: -333 }, half: 12 };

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

/** A to B, the sideways span: from its south end (z0) to its north (z1), a deck with no rails. */
export const SPAN = { z0: -62, z1: -78 };
/** B to C, the lift: the walkway stops at z0; the band that lifts you is from there to z1 (the high span's start). */
export const LIFT = { z0: -112, z1: -116, top: 8.5 };
/** ...and the high span it takes you up to, its top `y` up. */
export const HIGH = { z0: -116, z1: -132, y: 6 };
/** C to D, the stepping cubes: NORMAL's, hanging a jump apart, each higher or lower than the last. */
export const CUBES: Box[] = [
  box(-2.5, -2, -196, 0.5, 1, -193),
  box(0.5, -1, -201, 3.5, 2, -198),
  box(-3.5, 0, -206, -0.5, 3, -203),
  box(-0.5, -1, -211, 2.5, 2, -208),
];
const LAST_CUBE = CUBES[CUBES.length - 1];
/** After the last cube, a gap too wide to jump: a little platform past it, the Ray Line's anchor over that. */
export const CUBES_BUOY = box(-2, 0.5, -221.5, 2, 1.5, -218.5);
export const CUBES_ANCHOR: Vec3 = { x: 0, y: 7, z: -220 };
/** ...and past that, a wide deck up to room D's door. */
export const DECK = { z0: -223, z1: -234 };
/** D to NORMAL, the court: a broad causeway, 14 m across. */
export const COURT = { z0: -280, z1: -320 };

/** Out of room A, the long jump: the walkway breaks off twice over gaps too wide to jump (a double jump
 *  included), with a ledge between; a band across each gap that, while it's lit, flings you on over it.
 *  Jump into it lit and you're over; dark, and you fall short. */
export const LEAPS = [{ from: -26, to: -36 }, { from: -42, to: -51 }];
/** How hard a lit band throws you on (on top of your run). */
export const FLING = 9;
/** Out of room C, the gallery: a covered walkway, windows down both sides, gun towers outside them; a hole in
 *  its floor with a band over it that shoves you back while it's lit; a rammer down the far end. */
export const GALLERY = { z0: -156, z1: -188, half: 3.5, roof: 4.5, hole: { from: -169, to: -172.5 } };
/** Out of room D, the stack: two lifts that pulse (lit, they take you up; dark, you sink, till they come on
 *  again), a platform on top of each, a band across the top one, then down to the court. */
export const STACK = {
  lifts: [{ z0: -250, z1: -254, top: 7.5 }, { z0: -261, z1: -265, top: 12.5 }],
  first: { z0: -254, z1: -261, y: 5 },
  top: { z0: -265, z1: -274, y: 10 },
  step: { z0: -274, z1: -278, y: 5 },
};

/** The gravity bands (see the top of the file). */
export const DRIFTS: DriftSpec[] = [
  // The sideways span: three across it, pulsing in turn, shoving you off one side, then the other
  ...([[-64, -67, 7, 0], [-69, -72, -7, 1.4], [-74, -77, 7, 2.8]] as const).map(([z0, z1, x, at]) => ({
    box: box(-10, -1, z0, 10, 4, z1), push: { x, y: 0, z: 0 }, cycle: { on: 2, off: 2.2, at },
  })),
  // The lift: always lit, from far below the walkway (fall in and it still has you) to over the high span
  { box: box(-2.5, -20, LIFT.z0, 2.5, LIFT.top, LIFT.z1), push: { x: 0, y: 7, z: 0 } },
  // Across the high span, pulsing
  { box: box(-10, 5, -120, 10, 10, -123), push: { x: -6, y: 0, z: 0 }, cycle: { on: 1.8, off: 2.4, at: 0.7 } },
  // Across the middle of the stepping cubes, pulsing (it carries you sideways in the air)
  { box: box(-10, -2, -197, 10, 10, -207), push: { x: 4.5, y: 0, z: 0 }, cycle: { on: 1.6, off: 2.6, at: 0 } },
  // The long jump: across each gap, pulsing, throwing you on over it
  ...LEAPS.map((g, i) => ({ box: box(-3.5, -8, g.from, 3.5, 5, g.to), push: { x: 0, y: 0, z: -FLING }, cycle: { on: 1.8, off: 1.8, at: i * 1.2 } })),
  // The gallery: over the hole in its floor, pushing you back
  { box: box(-GALLERY.half, -8, GALLERY.hole.from + 0.5, GALLERY.half, GALLERY.roof, GALLERY.hole.to - 0.5), push: { x: 0, y: 0, z: 6 }, cycle: { on: 1.6, off: 2, at: 0.5 } },
  // The stack: its two lifts, pulsing (from far below: sink in the dark and the next one has you), and a band
  // across the top platform
  ...STACK.lifts.map((l, i) => ({ box: box(-2.5, -28, l.z0, 2.5, l.top, l.z1), push: { x: 0, y: 7, z: 0 }, cycle: { on: 2.4, off: 1.2, at: i * 1.5 } })),
  { box: box(-10, STACK.top.y - 1, -268, 10, STACK.top.y + 4, -271), push: { x: 6, y: 0, z: 0 }, cycle: { on: 1.8, off: 2.2, at: 0.4 } },
  // The court: two that push you back the way you came, while the towers shoot
  ...([[-291, -295, 0], [-303, -307, 2.1]] as const).map(([z0, z1, at]) => ({
    box: box(-7, 0, z0, 7, 5, z1), push: { x: 0, y: 0, z: 5 }, cycle: { on: 2.2, off: 2, at },
  })),
];

/** Low rails along x, from z a to b. */
const railX = (x: number, a: number, b: number): Block => block('block', box(x, 0, a, x + 0.5, 0.8, b));

/** The gallery: its floor (a hole in it), its roof, its walls (a sill, a lintel, posts between windows),
 *  crates inside to get behind, and outside, the gun towers that shoot in through the windows. */
function galleryBlocks(): Block[] {
  const { z0, z1, half: h, roof, hole } = GALLERY;
  const out: Block[] = [
    block('platform', box(-h, -1, hole.from, h, 0, z0), { look: 'plate' }),
    block('platform', box(-h, -1, z1, h, 0, hole.to), { look: 'plate' }),
    block('block', box(-h - 0.5, roof, z1, h + 0.5, roof + 0.5, z0), { look: 'plate' }),
    block('block', box(-h, -0.4, hole.from - 0.3, h, 0.02, hole.from), { look: 'hazard' }),
  ];
  for (const x of [-h - 0.5, h]) {
    out.push(block('block', box(x, 0, z1, x + 0.5, 1.2, z0))); // the sill
    out.push(block('block', box(x, 3.2, z1, x + 0.5, roof, z0))); // over the windows
    for (let z = z0; z >= z1; z -= 4) out.push(block('block', box(x, 1.2, Math.max(z - 1, z1), x + 0.5, 3.2, z)));
  }
  // Crates
  out.push(block('block', box(-h, 0, -163, -1.5, 1.2, -161), { look: 'rust' }));
  out.push(block('block', box(1.5, 0, -179, h, 1.2, -177), { look: 'rust' }));
  // The gun towers outside, out over nothing
  for (const [x, z] of GALLERY_TOWERS) {
    out.push(block('block', box(x - 1, -12, z - 1, x + 1, 1.4, z + 1), { look: 'rust' }));
  }
  return out;
}
/** The gallery's gun towers: east, west, east, outside its windows (their tops 1.4 up). */
export const GALLERY_TOWERS: [number, number][] = [[9, -162], [-9, -174], [9, -184]];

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

  // Out of A, the long jump: the walkway's broken end, the ledge between the gaps (a gun post on it)
  ...walkway(LEAPS[0].from, shellZ(ROOM_A, 'north')),
  block('block', box(-3, -0.4, LEAPS[0].from - 0.3, 3, 0.02, LEAPS[0].from), { look: 'hazard' }),
  block('platform', box(-3, -1, LEAPS[1].from, 3, 0, LEAPS[0].to), { look: 'plate' }),
  ...underside(box(-3, -1, LEAPS[1].from, 3, 0, LEAPS[0].to)).map((b) => ({ ...b, look: 'rust' as const })),
  block('block', box(1.5, 0, -41, 3, 1, -39.5), { look: 'rust' }), // the gun post's footing
  block('block', box(-3, -0.4, LEAPS[1].from - 0.3, 3, 0.02, LEAPS[1].from), { look: 'hazard' }),

  // A to B: a walkway, the sideways span (no rails: a post at each corner), a wide bit for the rammers
  ...walkway(SPAN.z0, LEAPS[1].to),
  block('platform', box(-3, -1, SPAN.z1, 3, 0, SPAN.z0), { look: 'plate' }),
  ...[-3.4, 2.9].flatMap((x) => [SPAN.z0 - 0.5, SPAN.z1].map((z) => block('block', box(x, 0, z, x + 0.5, 1.6, z + 0.5), { look: 'hazard' }))),
  ...walkway(shellZ(ROOM_B, 'south'), SPAN.z1, [-89, -80]),
  // (the east wall's north half: gone)
  ...padRoom(ROOM_B, [doorway(ROOM_B, 'north'), inRoom(ROOM_B, 5, 0, -5, 6, 10, 0)], [across(ROOM_B)]),

  // B to C: a walkway that stops; the lift; the high span (a gun post on it); a step down off its end
  ...walkway(LIFT.z0, shellZ(ROOM_B, 'north')),
  block('block', box(-3, -0.4, LIFT.z0 - 0.3, 3, 0.02, LIFT.z0), { look: 'hazard' }), // its broken end, striped
  block('platform', box(-3, HIGH.y - 1, HIGH.z1, 3, HIGH.y, HIGH.z0), { look: 'plate' }),
  ...underside(box(-3, HIGH.y - 1, HIGH.z1, 3, HIGH.y, HIGH.z0)).map((b) => ({ ...b, look: 'rust' as const })),
  block('block', box(1.5, HIGH.y, -127, 3, HIGH.y + 1, -125.5), { look: 'rust' }), // the gun post's footing
  block('platform', box(-3, 2, HIGH.z1 - 3, 3, 3, HIGH.z1)), // the step down
  ...walkway(shellZ(ROOM_C, 'south'), HIGH.z1 - 3),
  // (a hole in the ceiling, west of the middle)
  ...padRoom(ROOM_C, [doorway(ROOM_C, 'north'), inRoom(ROOM_C, -5, 10, -2, -1, 11, 2)], [across(ROOM_C)]),

  // Out of C, the gallery
  ...galleryBlocks(),

  // C to D: a walkway to the edge, the stepping cubes, the buoy under the anchor, the deck
  ...walkway(CUBES[0].max.z + 1, GALLERY.z1),
  ...CUBES.map((b) => block('wall', b)), // (NORMAL's violet, like its rooms)
  block('platform', CUBES_BUOY, { look: 'rust' }),
  block('platform', box(-7, -1, DECK.z1, 7, 0, DECK.z0), { look: 'plate' }),
  railX(-7.5, DECK.z1, DECK.z0),
  railX(7, DECK.z1, DECK.z0),
  block('block', box(-7.5, 0, DECK.z0 - 0.5, -2.5, 0.8, DECK.z0)),
  block('block', box(2.5, 0, DECK.z0 - 0.5, 7.5, 0.8, DECK.z0)),
  ...padRoom(ROOM_D, [holeBefore(doorway(ROOM_D, 'north'), ROOM_D.centre, D_TURNS)], []),

  // Out of D, the stack: a walkway to its first lift, the platforms on top of them, a step down to the court
  ...walkway(STACK.lifts[0].z0, shellZ(ROOM_D, 'north')),
  block('block', box(-3, -0.4, STACK.lifts[0].z0 - 0.3, 3, 0.02, STACK.lifts[0].z0), { look: 'hazard' }),
  ...[STACK.first, STACK.top, STACK.step].flatMap((t) => [
    block('platform', box(-3, t.y - 1, t.z1, 3, t.y, t.z0), { look: 'plate' }),
    ...underside(box(-3, t.y - 1, t.z1, 3, t.y, t.z0)).map((b) => ({ ...b, look: 'rust' as const })),
  ]),
  block('block', box(1.5, STACK.top.y, -273, 3, STACK.top.y + 1, -271.5), { look: 'rust' }), // the gun post's footing
  block('platform', box(-3, -1, COURT.z0, 3, 0, STACK.step.z1)), // (onto the court)

  // D to NORMAL: the court, its rails, its pillars, a gun tower each side
  block('floor', box(-7, -1, COURT.z1, 7, 0, COURT.z0), { look: 'plate' }),
  railX(-7.5, COURT.z1, COURT.z0),
  railX(7, COURT.z1, COURT.z0),
  ...[-288, -300, -312].flatMap((z) => [-4, 4].map((x) => block('block', box(x - 0.75, 0, z - 0.75, x + 0.75, 4, z + 0.75)))),
  ...[-1, 1].flatMap((s) => [block('block', box(s * 9.75 - 1.25, -8, -301, s * 9.75 + 1.25, 4, -298), { look: 'rust' }), block('block', box(s * 9.75 - 0.6, -10, -300.1, s * 9.75 + 0.6, -8, -298.9), { look: 'rust' })]),
  ...hallBlocks(ARENA),
  // NORMAL's door, shut behind you when the fight starts (hidden till then)
  block('wall', doorway(ARENA, 'south'), { group: SEAL }),
];

const area = (z0: number, z1: number): Box => box(-3.5, -1, Math.min(z0, z1), 3.5, 3, Math.max(z0, z1));

const checkpoints: Checkpoint[] = [
  { area: area(shellZ(ROOM_A, 'north'), LEAPS[0].from), spawn: { x: 0, y: 0, z: -23 }, yaw: 0 },
  { area: area(LEAPS[1].to, SPAN.z0), spawn: { x: 0, y: 0, z: -56 }, yaw: 0 },
  { area: box(-7, -1, shellZ(ROOM_B, 'south'), 7, 3, SPAN.z1), spawn: { x: 0, y: 0, z: -84 }, yaw: 0 },
  { area: area(shellZ(ROOM_B, 'north'), LIFT.z0), spawn: { x: 0, y: 0, z: -107 }, yaw: 0 },
  { area: box(-3, HIGH.y - 1, HIGH.z1, 3, HIGH.y + 3, HIGH.z0), spawn: { x: 0, y: HIGH.y, z: -118 }, yaw: 0 },
  { area: box(-GALLERY.half, -1, GALLERY.z0 - 4, GALLERY.half, 3, shellZ(ROOM_C, 'north')), spawn: { x: 0, y: 0, z: -158 }, yaw: 0 },
  { area: area(GALLERY.z1, CUBES[0].max.z + 1), spawn: { x: 0, y: 0, z: -190 }, yaw: 0 },
  { area: box(-7, -1, DECK.z1, 7, 3, DECK.z0), spawn: { x: 0, y: 0, z: -227 }, yaw: 0 },
  { area: area(shellZ(ROOM_D, 'north'), STACK.lifts[0].z0), spawn: { x: 0, y: 0, z: -248 }, yaw: 0 },
  { area: box(-7, -1, COURT.z1, 7, 3, COURT.z0), spawn: { x: 0, y: 0, z: -284 }, yaw: 0 },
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
  // The long jump: a gun post on the ledge, a mine over the second gap, a drone
  { kind: 'sentry', pos: { x: 2.25, y: 1.6, z: -40.25 } },
  { kind: 'mine', pos: { x: 0, y: 2.5, z: -47 } },
  { kind: 'drone', pos: { x: -6, y: 4, z: -33 } },
  // A to B: on the wide bit, rammers
  { kind: 'rammer', pos: { x: 4, y: 0.6, z: -84 } },
  { kind: 'rammer', pos: { x: -4, y: 0.6, z: -87 } },
  { kind: 'drone', pos: { x: 6, y: 4, z: -82 } },
  // B to C: the gun post on the high span, a drone off it, a mine past it
  { kind: 'sentry', pos: { x: 2.25, y: HIGH.y + 1.6, z: -126.25 } },
  { kind: 'drone', pos: { x: -5, y: 9, z: -125 } },
  { kind: 'mine', pos: { x: 0, y: 2.5, z: -140 } },
  // The gallery: its gun towers, a rammer down the far end
  ...GALLERY_TOWERS.map(([x, z]): EnemySpawn => ({ kind: 'sentry', pos: { x, y: 2, z } })),
  { kind: 'rammer', pos: { x: 0, y: 0.6, z: -183 } },
  // C to D: a drone by the cubes; a warden holds the deck, a rammer with it
  { kind: 'drone', pos: { x: 5, y: 6, z: -203 } },
  { kind: 'warden', pos: { x: 0, y: 0.8, z: -230 } },
  { kind: 'rammer', pos: { x: -4, y: 0.6, z: -227 } },
  // The stack: a drone by the lifts, a gun post on the top platform, a mine over the step down
  { kind: 'drone', pos: { x: 6, y: 8, z: -258 } },
  { kind: 'sentry', pos: { x: 2.25, y: STACK.top.y + 1.6, z: -272.25 } },
  { kind: 'mine', pos: { x: 0, y: 7.5, z: -276 } },
  // The court: a gun tower each side, a rammer, a burrower, mines
  { kind: 'sentry', pos: { x: -9.75, y: 4.6, z: -299.5 } },
  { kind: 'sentry', pos: { x: 9.75, y: 4.6, z: -299.5 } },
  { kind: 'rammer', pos: { x: 3, y: 0.6, z: -286 } },
  { kind: 'burrower', pos: { x: -3, y: 0.55, z: -296 } },
  { kind: 'mine', pos: { x: -2, y: 2.5, z: -308 } },
  { kind: 'mine', pos: { x: 2, y: 2.5, z: -314 } },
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
    { pos: { x: 5, y: 3, z: 44.5 }, big: false },
    { pos: { x: -2, y: 0.5, z: -38 }, big: false },
    { pos: { x: -5, y: 0.5, z: -85 }, big: false },
    { pos: { x: 0, y: 6.5, z: -129 }, big: false },
    { pos: { x: 2.5, y: 0.5, z: -165 }, big: false },
    { pos: { x: -5, y: 0.5, z: -224 }, big: true },
    { pos: { x: -2, y: STACK.first.y + 0.5, z: -258 }, big: false },
    { pos: { x: 0, y: 0.5, z: -311 }, big: true },
  ],
  doors: [],
  water: [],
  goal: null,
  boss: { kind: 'normal', pos: { x: 0, y: 0, z: ARENA.centre.z - 4 }, arena: [], room: ARENA },
  rooms: [ROOM_A, ROOM_B, ROOM_C, ROOM_D],
  anchors: [OUTER_ANCHOR, CUBES_ANCHOR],
  drifts: DRIFTS,
  pads: PADS,
  triggers: [
    trigger('fortress', box(-8, -1, 0, 8, 3, 7)),
    trigger('roomA', inside(ROOM_A)),
    trigger('span', area(SPAN.z0 + 6, SPAN.z0)),
    trigger('cubes', area(GALLERY.z1, CUBES[0].max.z)),
    trigger('court', box(-7, -1, COURT.z0 - 4, 7, 3, COURT.z0)),
    trigger('outA', area(shellZ(ROOM_A, 'north') - 1, SPAN.z0)),
    trigger('rammers', box(-7, -1, -90, 7, 3, SPAN.z1)),
    trigger('roomB', inside(ROOM_B)),
    trigger('outB', area(shellZ(ROOM_B, 'north') - 1, LIFT.z0)),
    trigger('high', box(-3, 5, HIGH.z1, 3, 9, HIGH.z0)),
    trigger('roomC', inside(ROOM_C)),
    trigger('outC', area(shellZ(ROOM_C, 'north') - 1, CUBES[0].max.z)),
    trigger('cubeGap', box(LAST_CUBE.min.x, LAST_CUBE.max.y - 1, LAST_CUBE.min.z, LAST_CUBE.max.x, LAST_CUBE.max.y + 4, LAST_CUBE.max.z)),
    trigger('roomD', inside(ROOM_D)),
    trigger('outD', box(-7, -1, COURT.z1, 7, 3, shellZ(ROOM_D, 'north') - 1)),
    trigger('islands', box(-3, 0, 51, 3, 4, 57)),
    trigger('gap', box(-6, 1, 30, 0, 5, 36)),
  ],
  notes: [{ id: 'normals', pos: { x: 12, y: 3, z: 3 }, yaw: 0 }],
  props: [],
  // High over a sea of cloud, in NORMAL's fortress: its towers both sides and at both ends, beams over, the
  // rooms hung from them; its other rooms hanging out in the dusk past them, turning, and drifting rubble
  scenery: {
    seed: 6, wallsFrom: 99, skyline: false, mesas: false, birds: 0, debris: 40, cubes: 22, street: { y: -70, colour: '#c88ab0' }, dust: '#ffd8f0',
    fortress: { clear: 16, hangs: [ROOM_A, ROOM_B, ROOM_C, ROOM_D].map((r) => ({ x: r.centre.x, y: r.centre.y + r.half + SHELL, z: r.centre.z })) },
  },
};

