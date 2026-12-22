// MISSION 6: WHICH WAY IS UP (docs/story.md). NORMAL's fortress: rooms hung between its towers, high over a sea of
// cloud. NORMAL decides which way is up. Down, in here, is whichever wall you walk into (a gold pad on it: the room
// tips round you), and everything loose falls along it with you: its weights, great iron cubes (src/game/weights.ts).
// They're the whole mission: what they land on, they press, or go through.
//  - The outer works: islands hanging in the sky, a jump apart, and a gap the Ray Line crosses.
//  - Room A, THE PLATE: a shut gate on the wrong wall, a weight, a plate on the east wall. Walk up that wall, and the
//    weight comes down on it.
//  - The long jump: two gaps, and gravity bands that throw you over them while they're lit.
//  - The glass bridge: NORMAL's weights hang over it, let go as you come by. Run: they go through the glass behind you,
//    and here and there in front.
//  - Room B, THE LAP: nothing you've got breaks the glass in its floor. Go all the way round the room, and the weight
//    goes round with you, wall, ceiling, wall, till it falls the whole height of the room onto it. Down the hole.
//  - The long fall: a grand hall sixty metres long. NORMAL says the far end's down. It's a shaft now, and you're at the
//    top of it, stood on glass, with a weight over your head.
//  - The lift: out at the bottom, and a band that throws you all the way back up the outside.
//  - THE HOUSE: a room four floors high with a house on every side of it. Two weights, two plates: up the wall, across
//    the ceiling, down the other wall, and the way out's half way up that.
//  - The court, and THE BULWARK. Then NORMAL's own hall, which is all of it at once (src/game/normal.ts).
// Built in code (not a text map): the rooms are boxes from src/game/turn.ts. Round it, the fortress they hang in
// (src/render/fortress.ts). Lines: MISSION6 in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level } from '../game/level';
import type { DriftSpec } from '../game/drift';
import { HALL_FACE, HALL_HOUSE, HALL_NET, LEDGE, fallHeight } from '../game/normal';
import { type PadSpec, type RoomSpec, SEAL, holeBefore, shellBoxes, subtract, turnsTo } from '../game/turn';
import type { TipSpec, WeightPlate, WeightSpec } from '../game/weights';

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

/** The rooms, south to north. */
export const ROOM_A: RoomSpec = { id: 'a', centre: { x: 0, y: 7, z: -16 }, half: 7, solvedBy: 'outA' };
export const ROOM_B: RoomSpec = { id: 'b', centre: { x: 0, y: 6, z: -114 }, half: 6, solvedBy: 'outB' };
/** The long fall: a hall, 60 m of it, till it's a shaft. */
export const FALL: RoomSpec = { id: 'fall', centre: { x: 0, y: -3, z: -164 }, half: 30, size: { x: 6, y: 5, z: 30 }, solvedBy: 'outFall' };
export const HOUSE: RoomSpec = { id: 'house', centre: { x: 0, y: 12, z: -210 }, half: 12, solvedBy: 'outHouse' };
/** NORMAL's hall: a 28 m cube. */
export const ARENA: RoomSpec = { id: 'arena', centre: { x: 0, y: 14, z: -291 }, half: 14 };

/** The outer works: islands in the sky before the landing pad, and the Ray Line's anchor over the gap. */
export const ISLANDS: Box[] = [
  box(-3, 0, 51, 3, 1, 57),
  box(2, 1.5, 41, 8, 2.5, 46),
  box(-6, 1, 30, 0, 2, 36),
];
/** The buoy under the anchor, and the anchor. */
export const BUOY = box(-2, 1, 18, 2, 2, 22);
export const OUTER_ANCHOR: Vec3 = { x: -1, y: 6.5, z: 21 };

/** The faces, by which way they face (into the room). */
const N = { floor: { x: 0, y: 1, z: 0 }, ceiling: { x: 0, y: -1, z: 0 }, east: { x: -1, y: 0, z: 0 }, west: { x: 1, y: 0, z: 0 }, north: { x: 0, y: 0, z: 1 }, south: { x: 0, y: 0, z: -1 } };
/** The faces you go round each room by, in order. */
export const ROUND = { a: ['east'], b: ['east', 'ceiling', 'west', 'floor'], fall: ['north'], house: ['east', 'ceiling', 'west'] } as const;
const turnsOf = (id: keyof typeof ROUND) => turnsTo(ROUND[id].map((f) => N[f]));

type Face = 'floor' | 'ceiling' | 'east' | 'west' | 'north' | 'south';

/**
 * A box in a room's own terms: x and z from its middle, y up from its floor.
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

/** The rooms' pads, in the order you use them (the tests walk them). */
export const PAD_ROUTES: Record<string, PadSpec[]> = {
  a: [pad(ROOM_A, 'east', [1.5, 5], [0, 3.5])],
  b: [pad(ROOM_B, 'east', [1, 4], [0, 3]), pad(ROOM_B, 'ceiling', [2, 5], [1, 4]), pad(ROOM_B, 'west', [1, 4], [9, 12]), pad(ROOM_B, 'floor', [-5, -2], [1, 4])],
  house: [pad(HOUSE, 'east', [-2.5, 2.5], [0.3, 4]), pad(HOUSE, 'ceiling', [7.5, 11.2], [-2.5, 2.5]), pad(HOUSE, 'west', [-2.5, 2.5], [20, 23.7])],
};
/** NORMAL's hall: a pad in the middle of every edge of every face. Any wall you like. */
export const HALL_PADS: PadSpec[] = (['floor', 'ceiling', 'east', 'west', 'north', 'south'] as Face[]).flatMap((f) => {
  const flat = f === 'floor' || f === 'ceiling', up = (a: number, z: number): [number, number] => (flat ? [a, z] : [a + ARENA.half, z + ARENA.half]);
  return [pad(ARENA, f, [-4, 4], up(-13.7, -10)), pad(ARENA, f, [-4, 4], up(10, 13.7)), pad(ARENA, f, [-13.7, -10], up(-4, 4)), pad(ARENA, f, [10, 13.7], up(-4, 4))];
});
export const PADS: PadSpec[] = [...Object.values(PAD_ROUTES).flat(), ...HALL_PADS];

/**
 * NORMAL's hall: six faces that turn (each its own group: one of them breaks). Then what comes out of the walls half way
 * through, which stays put: balconies all the way round, `LEDGE.top` up, on striped pillars the Gravity Boots climb (two a
 * side). And, far below, the ground you end up on.
 */
export function hallBlocks(r: RoomSpec): Block[] {
  const c = r.centre, h = r.half, f = c.y - h, top = f + LEDGE.top, under = top - LEDGE.thick, d = LEDGE.depth, k = LEDGE.pillars, net = fallHeight(r) - 2.2;
  const house = { group: HALL_HOUSE };
  return [
    ...shellBoxes(c, h, SHELL, [doorway(r, 'south')]).map((b, i) => block('wall', b, { room: r.id, group: HALL_FACE + Math.min(i, 5) })),
    block('wall', doorway(r, 'south'), { room: r.id, group: SEAL }), // (its door, shut behind you: hidden till then)
    ...[box(c.x - h, under, c.z - h, c.x - h + d, top, c.z + h), box(c.x + h - d, under, c.z - h, c.x + h, top, c.z + h), box(c.x - h + d, under, c.z - h, c.x + h - d, top, c.z - h + d), box(c.x - h + d, under, c.z + h - d, c.x + h - d, top, c.z + h)].map((b) => block('platform', b, house)),
    ...[-k, k].flatMap((q) => [box(c.x + q - 1, f, c.z - h, c.x + q + 1, top, c.z - h + d), box(c.x + q - 1, f, c.z + h - d, c.x + q + 1, top, c.z + h), box(c.x - h, f, c.z + q - 1, c.x - h + d, top, c.z + q + 1), box(c.x + h - d, f, c.z + q - 1, c.x + h, top, c.z + q + 1)]).map((b) => block('block', b, { ...house, grip: true })),
    block('floor', box(c.x - h, net - 1.5, c.z - h, c.x + h, net, c.z + h), { group: HALL_NET, look: 'plate' }),
  ];
}

/** The wall across the middle of an echo of one of these rooms (Mission 8): floor to 7 m (too tall to jump), wall to wall. */
export const across = (r: RoomSpec): Block => block('wall', inRoom(r, -5, 0, -0.5, 5, 7, 0.5), { room: r.id });

/** A turning room: its shell, its holes (each a box over one face), anything inside. */
function padRoom(r: RoomSpec, holes: Box[], inside: Block[]): Block[] {
  return [...shellBoxes(r.centre, r.size ?? r.half, SHELL, holes).map((b) => block('wall', b, { room: r.id })), ...inside.map((b) => ({ ...b, room: r.id }))];
}

/** A walkway from z0 to z1 (south to north), its top at `y`, with low rails. */
function walkway(z0: number, z1: number, y = 0): Block[] {
  return [block('platform', box(-3, y - 1, z0, 3, y, z1)), ...[-3.5, 3].map((x) => block('block', box(x, y, z0, x + 0.5, y + 0.8, z1)))];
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

/** Low rails along x, from z a to b. */
const railX = (x: number, a: number, b: number): Block => block('block', box(x, 0, a, x + 0.5, 0.8, b));

/** The long jump: the walkway breaks off twice over gaps too wide to jump, a ledge between; a band across each that, while
 *  it's lit, flings you on over it. */
export const LEAPS = [{ from: -30, to: -40 }, { from: -46, to: -55 }];
/** How hard a lit band throws you on (on top of your run). */
export const FLING = 9;
/** The glass bridge: panes, a beam between each. */
export const BRIDGE = { z0: -60, n: 8, long: 5, beam: 0.8, y: 15 };
export const pane = (i: number): [number, number] => [BRIDGE.z0 - i * BRIDGE.long - BRIDGE.beam, BRIDGE.z0 - (i + 1) * BRIDGE.long];
const BRIDGE_END = BRIDGE.z0 - BRIDGE.n * BRIDGE.long;
/** Under room B: a deck, and the way into the long fall. */
export const UNDER = { z0: -107, z1: -133, y: -8 };
const F0 = FALL.centre.z + FALL.size!.z; // (the hall's south end, inside)
/** The long fall's panes of glass: how far down the hall each is, and which side of it's glass (0: all of it). */
export const PANES = [{ d: 13, side: 0 }, { d: 25, side: 1 }, { d: 37, side: -1 }];
/** How high something `d` metres down the hall is, once it's a shaft. */
export const shaftY = (d: number) => FALL.centre.y + FALL.size!.z - d;
export const BOTTOM = shaftY(60);
/** Out at the bottom, and the lift back up. */
export const LIFT = { z0: -178, z1: -184, push: 13 };
export const DECK = { z0: LIFT.z1, z1: -197 };
/** The court: a broad causeway, 14 m across. */
export const COURT = { z0: -236, z1: -276 };

/** The gravity bands. */
export const DRIFTS: DriftSpec[] = [
  // The long jump: across each gap, pulsing, throwing you on over it
  ...LEAPS.map((g, i) => ({ box: box(-3.5, -8, g.from, 3.5, 5, g.to), push: { x: 0, y: 0, z: -FLING }, cycle: { on: 1.8, off: 1.8, at: i * 1.2 } })),
  // The lift, always lit; two bands across it, pulsing, that shove you as you go by
  ...([[-22, 4, 0], [-9, -4, 1.3]] as const).map(([y, x, at]) => ({ box: box(-3, y - 2, LIFT.z0, 3, y + 2, LIFT.z1), push: { x, y: LIFT.push, z: 0 }, cycle: { on: 1.4, off: 1.8, at } })),
  { box: box(-3, BOTTOM - 25, LIFT.z0, 3, 1.4, LIFT.z1), push: { x: 0, y: LIFT.push, z: 0 } },
  // The court: two that push you back the way you came, while the towers shoot
  ...([[-247, -251, 0], [-259, -263, 2.1]] as const).map(([z0, z1, at]) => ({
    box: box(-7, 0, z0, 7, 5, z1), push: { x: 0, y: 0, z: 5 }, cycle: { on: 2.2, off: 2, at },
  })),
];

/** The House's furniture: something on every side of it. Two lanes are kept clear all the way round, for the weights. */
export const LANE = 7;
function house(): Block[] {
  const r = HOUSE, out: Block[] = [], put = (kind: BlockKind, look: Block['look'], ...b: [number, number, number, number, number, number]) => out.push(block(kind, inRoom(r, ...b), look ? { look } : {}));
  /** A wall across a face with an arch each side for the weights (and you): `at` makes its boxes from (across, up). */
  const arches = (h: number, at: (z0: number, z1: number, u0: number, u1: number) => [number, number, number, number, number, number]) => {
    for (const [z0, z1, u0] of [[-12, -9.2, 0], [-4.8, 4.8, 0], [9.2, 12, 0], [-9.2, -4.8, 4.2], [4.8, 9.2, 4.2]]) put('block', 'marble', ...at(z0, z1, u0, h));
  };
  /** Stairs: `n` steps, each `s` on and `s * 0.55` up. */
  const stairs = (n: number, s: number, at: (a0: number, a1: number, u: number) => [number, number, number, number, number, number]) => {
    for (let i = 0; i < n; i++) put('platform', 'marble', ...at(i * s, (i + 1) * s, (i + 1) * s * 0.55));
  };
  // The floor, as you come in: a stair up to nothing, either side of the hall
  stairs(6, 0.9, (a, z, u) => [-11.5 + a, 0, 9.4, -11.5 + z, u, 12]);
  put('block', 'marble', -6.1, 0, 9.4, -3, 3, 12);
  stairs(6, 0.9, (a, z, u) => [11.5 - a, 0, -12, 11.5 - z, u, -9.4]);
  // The east wall: a wall across it, arches at each side; then a block with steps up it, a gun over the middle
  arches(5.6, (z0, z1, u0, u1) => [12 - u1, 9, z0, 12 - u0, 10, z1]);
  put('platform', 'marble', 10.6, 13.5, -4, 12, 18.5, 4);
  put('platform', 'marble', 9.2, 14.8, -2.6, 10.6, 17.2, 2.6);
  // The ceiling: terraces, up and over the middle of it
  put('platform', 'marble', 4, 22.4, -4.6, 6.4, 24, 4.6);
  put('platform', 'marble', -2.4, 20.8, -4.6, 4, 24, 4.6);
  put('platform', 'marble', -5, 22.4, -4.6, -2.4, 24, 4.6);
  arches(5.6, (z0, z1, u0, u1) => [-7.4, 24 - u1, z0, -6.6, 24 - u0, z1]);
  // The west wall: pillars along the way to the door
  for (const [y, z] of [[17.5, 3.6], [17.5, -3.6], [6.5, 3.6], [6.5, -3.6], [3, 8], [3, -4]]) put('block', 'marble', -12, y - 0.7, z - 0.7, -7.5, y + 0.7, z + 0.7);
  // The north and south walls: doors that go nowhere, and balconies on their sides
  for (const s of [-1, 1]) {
    put('block', 'wood', s * 6 - 1.2, 9, s > 0 ? 11.7 : -12, s * 6 + 1.2, 13, s > 0 ? 12 : -11.7);
    put('platform', 'marble', s * 6 - 2.2, 8.4, s > 0 ? 10 : -12, s * 6 + 2.2, 9, s > 0 ? 12 : -10);
    put('block', 'wood', -3, 17 - s * 9, s > 0 ? 11.7 : -12, 1, 19.4 - s * 9, s > 0 ? 12 : -11.7);
  }
  return out;
}

/** The weights: `half` a side. */
export const WEIGHTS: WeightSpec[] = [
  { room: 'a', at: { x: -3.5, y: 1.4, z: -20 }, half: 1.4 },
  // Over the glass bridge: let go as you come onto the pane under (or three before it: in front of you)
  ...Array.from({ length: BRIDGE.n }, (_, i): WeightSpec => {
    const [z0, z1] = pane(i), from = pane(i === 3 || i === 6 ? i - 3 : i);
    return { at: { x: [-1.3, 0, 1.3][i % 3], y: BRIDGE.y, z: (z0 + z1) / 2 }, half: 1.5, clamp: { when: box(-4, -2, from[0] + BRIDGE.beam, 4, 5, from[1]), warn: 0.55 }, until: 'roomB' };
  }),
  { room: 'b', at: { x: 2, y: 1.25, z: -117.5 }, half: 1.25 },
  // Down the long fall: one over each pane (in the hall as it's built: `d` metres along it)
  ...([[2.4, -3, 0], [15.8, 3, 1], [27.8, -3, 2]] as const).map(([d, x, i]): WeightSpec => {
    const y = shaftY(PANES[i].d);
    return { room: 'fall', at: { x, y: FALL.centre.y, z: F0 - d }, half: 1.6, clamp: { when: box(-6, y - 0.4, FALL.centre.z - 5, 6, y + 5, FALL.centre.z + 5), warn: i ? 0.8 : 1.3 } };
  }),
  { room: 'house', at: { x: -4, y: 1.5, z: HOUSE.centre.z - LANE }, half: 1.5 },
  { room: 'house', at: { x: 3, y: 1.5, z: HOUSE.centre.z + LANE }, half: 1.5 },
  // NORMAL's three
  ...([[-8.5, -10], [8.5, 4.5], [-9, 11]] as const).map(([x, z]): WeightSpec => ({ room: 'arena', at: { x, y: 1.75, z: ARENA.centre.z + z }, half: 1.75 })),
];
export const PLATES: WeightPlate[] = [
  { room: 'a', box: box(6.8, 0, -21.6, 7, 3, -18.4), normal: N.east, gate: 'gateA' },
  ...[-1, 1].map((s): WeightPlate => ({ room: 'house', box: inRoom(HOUSE, -12, 20.8, s * LANE - 1.7, -11.8, 24, s * LANE + 1.7), normal: N.west, gate: 'gateHouse' })),
];
/** NORMAL's doing: the long hall goes over, its far end down. */
export const TIPS: TipSpec[] = [{ room: 'fall', when: box(-6, -8, F0 - 12, 6, 2, F0 - 6), turn: turnsOf('fall')[0], delay: 1.5, shut: 'fallShut' }];

/** A door out of a room, where it'll be at floor level once you've gone round it. */
const wayOut = (r: RoomSpec, id: keyof typeof ROUND): Box => holeBefore(doorway(r, 'north'), r.centre, turnsOf(id));
const gate = (group: string, b: Box): Block => block('block', b, { group, look: 'hazard' });
const fallDoor = box(-2, -8, F0, 2, -4, F0 + SHELL);
const fallOut = holeBefore(box(-2, BOTTOM, FALL.centre.z - 6, 2, BOTTOM + 4, FALL.centre.z - 5), FALL.centre, turnsOf('fall'));
const glassB = box(-6, -SHELL, -119.3, -3.2, 0, -115.7);

/** The long fall's panes: a rim, and glass in it (all of it, or one side). */
function panes(): Block[] {
  const c = FALL.centre, h = FALL.size!;
  return PANES.flatMap((p, i) => {
    const z = F0 - p.d, full = box(-h.x, c.y - h.y, z - 0.8, h.x, c.y + h.y, z);
    const hole = box(p.side > 0 ? 0.3 : -h.x + 0.8, c.y - h.y + 0.8, z - 0.8, p.side < 0 ? -0.3 : h.x - 0.8, c.y + h.y - 0.8, z);
    return [...subtract(full, hole).map((b) => block('block', b)), block('platform', hole, { glass: true, group: `pane${i}` })];
  });
}

const blocks: Block[] = [
  // Where the drop ship left you, as close as it dared: a broken pad, out past the fortress
  block('floor', box(-6, -1, 62, 6, 0, 76), { look: 'concrete' }),
  ...underside(box(-6, -1, 62, 6, 0, 76)),
  // The outer works: islands hanging in the sky, a jump (and a double jump) apart, rock torn out of the ground
  ...ISLANDS.flatMap((b) => [block('floor', b, { look: 'rock' }), ...underside(b)]),
  block('block', box(4, 2.5, 41.5, 5.5, 3.5, 43), { look: 'rust' }), // a gun post's footing
  block('platform', BUOY, { look: 'rust' }),
  // The landing pad, a ledge each side with a sentry on it
  block('floor', box(-8, -1, 0, 8, 0, 14)),
  block('platform', box(-14, 1, 2, -9, 2, 7)),
  block('platform', box(9, 1, 2, 14, 2, 7)),
  ...walkway(shellZ(ROOM_A, 'south'), 0),
  ...padRoom(ROOM_A, [doorway(ROOM_A, 'south'), wayOut(ROOM_A, 'a')], [gate('gateA', wayOut(ROOM_A, 'a'))]),

  // The long jump: the walkway's broken end, the ledge between the gaps (a gun post on it)
  ...walkway(LEAPS[0].from, shellZ(ROOM_A, 'north')),
  block('block', box(-3, -0.4, LEAPS[0].from - 0.3, 3, 0.02, LEAPS[0].from), { look: 'hazard' }),
  block('platform', box(-3, -1, LEAPS[1].from, 3, 0, LEAPS[0].to), { look: 'plate' }),
  ...underside(box(-3, -1, LEAPS[1].from, 3, 0, LEAPS[0].to)).map((b) => ({ ...b, look: 'rust' as const })),
  block('block', box(1.5, 0, -45, 3, 1, -43.5), { look: 'rust' }),
  block('block', box(-3, -0.4, LEAPS[1].from - 0.3, 3, 0.02, LEAPS[1].from), { look: 'hazard' }),
  ...walkway(BRIDGE.z0, LEAPS[1].to),

  // The glass bridge: beams, glass between; rails down the sides hold it up (too thin to stand on, you'd think)
  ...Array.from({ length: BRIDGE.n }, (_, i) => {
    const [z0, z1] = pane(i);
    return [block('block', box(-3.4, -0.8, z0, 3.4, 0, z0 + BRIDGE.beam), { look: 'girder' }), block('platform', box(-3, -0.35, z1, 3, 0, z0), { glass: true, group: `bridge${i}` })];
  }).flat(),
  ...[-3.7, 3].map((x) => block('block', box(x, -1.2, BRIDGE_END, x + 0.7, -0.4, BRIDGE.z0), { look: 'girder' })),
  ...walkway(shellZ(ROOM_B, 'south'), BRIDGE_END),
  // Room B: a hurdle on each side of it
  ...padRoom(ROOM_B, [doorway(ROOM_B, 'south'), glassB], [
    block('platform', glassB, { glass: true, group: 'glassB' }),
    ...([[3.8, 5.6, -1.5, 6, 6.6, 6], [-0.5, 9.8, -1.5, 0.5, 12, 6], [-6, 5.6, -1.5, -3.8, 6.6, 6]] as [number, number, number, number, number, number][]).map((b) => block('block', inRoom(ROOM_B, ...b))),
  ]),

  // Under it: a deck, and the hall
  block('platform', box(-7, UNDER.y - 1, UNDER.z1, 7, UNDER.y, UNDER.z0), { look: 'plate' }),
  ...underside(box(-7, UNDER.y - 1, UNDER.z1, 7, UNDER.y, UNDER.z0)).map((b) => ({ ...b, look: 'rust' as const })),
  ...[-7.5, 7].map((x) => block('block', box(x, UNDER.y, UNDER.z1, x + 0.5, UNDER.y + 0.8, UNDER.z0))),
  block('block', box(-7, UNDER.y, UNDER.z0 - 0.5, 7, UNDER.y + 0.8, UNDER.z0)),
  ...padRoom(FALL, [fallDoor, fallOut], [
    block('block', fallDoor, { group: 'fallShut', look: 'hazard' }),
    ...panes(),
    // The hall's columns, down both sides; beams across the last long drop
    ...[5, 9, 18, 30].flatMap((d) => [-1, 1].map((s) => block('block', box(s * 5.2, -8, F0 - d - 0.5, s * 6, 2, F0 - d + 0.5), { look: 'marble' }))),
    ...([[44, -1, 1.2], [49, 1, -1.5], [54, -1, 2.4]] as const).map(([d, , y]) => block('block', box(-6, FALL.centre.y + y - 0.5, F0 - d - 0.5, 6, FALL.centre.y + y + 0.5, F0 - d + 0.5), { look: 'girder' })),
  ]),

  // Out at the bottom, the lift, and the deck at the top of it
  ...walkway(LIFT.z0, FALL.centre.z - 6, BOTTOM),
  block('block', box(-3, BOTTOM - 0.4, LIFT.z0 - 0.3, 3, BOTTOM + 0.02, LIFT.z0), { look: 'hazard' }),
  block('platform', box(-7, -1, DECK.z1, 7, 0, DECK.z0), { look: 'plate' }),
  ...underside(box(-7, -1, DECK.z1 + 1, 7, 0, DECK.z0)).map((b) => ({ ...b, look: 'rust' as const })),
  railX(-7.5, DECK.z1, DECK.z0),
  railX(7, DECK.z1, DECK.z0),
  ...padRoom(HOUSE, [doorway(HOUSE, 'south'), wayOut(HOUSE, 'house')], [...house(), gate('gateHouse', wayOut(HOUSE, 'house'))]),
  ...walkway(COURT.z0, shellZ(HOUSE, 'north')),

  // The court, its rails, its pillars, a gun tower each side
  block('floor', box(-7, -1, COURT.z1, 7, 0, COURT.z0), { look: 'plate' }),
  railX(-7.5, COURT.z1, COURT.z0),
  railX(7, COURT.z1, COURT.z0),
  ...[-244, -256, -268].flatMap((z) => [-4, 4].map((x) => block('block', box(x - 0.75, 0, z - 0.75, x + 0.75, 4, z + 0.75)))),
  ...[-1, 1].flatMap((s) => [block('block', box(s * 9.75 - 1.25, -8, -257, s * 9.75 + 1.25, 4, -254), { look: 'rust' }), block('block', box(s * 9.75 - 0.6, -10, -256.1, s * 9.75 + 0.6, -8, -254.9), { look: 'rust' })]),
  ...hallBlocks(ARENA),
];

const area = (z0: number, z1: number, y = 0): Box => box(-3.5, y - 1, Math.min(z0, z1), 3.5, y + 3, Math.max(z0, z1));
const at = (z: number, y = 0): Vec3 => ({ x: 0, y, z });

const checkpoints: Checkpoint[] = [
  { area: box(-8, -1, 0, 8, 3, 14), spawn: at(10), yaw: 0 },
  { area: area(shellZ(ROOM_A, 'north'), LEAPS[0].from), spawn: at(-26), yaw: 0 },
  { area: area(LEAPS[1].to, BRIDGE.z0), spawn: at(-57), yaw: 0 },
  { area: area(BRIDGE_END, shellZ(ROOM_B, 'south')), spawn: at(-103), yaw: 0 },
  { area: box(-7, UNDER.y - 1, UNDER.z1, 7, UNDER.y + 3, UNDER.z0), spawn: at(-124, UNDER.y), yaw: 0 },
  { area: area(FALL.centre.z - 6, LIFT.z0, BOTTOM), spawn: at(-173, BOTTOM), yaw: 0 },
  { area: box(-7, -1, DECK.z1, 7, 3, DECK.z0), spawn: at(-190), yaw: 0 },
  { area: area(shellZ(HOUSE, 'north'), COURT.z0), spawn: at(-227), yaw: 0 },
  { area: box(-7, -1, COURT.z1, 7, 3, COURT.z0), spawn: at(-240), yaw: 0 },
];

const enemies: EnemySpawn[] = [
  // The outer works
  { kind: 'sentry', pos: { x: 4.75, y: 4.1, z: 42.25 } },
  { kind: 'drone', pos: { x: 3, y: 5, z: 50 } },
  { kind: 'sentry', pos: { x: -4.5, y: 2.6, z: 31.5 } },
  { kind: 'mine', pos: { x: 1, y: 4, z: 26 } },
  { kind: 'sentry', pos: { x: -11.5, y: 2.6, z: 4.5 } },
  { kind: 'sentry', pos: { x: 11.5, y: 2.6, z: 4.5 } },
  // The long jump: a gun post on the ledge, a mine over the second gap, a drone
  { kind: 'sentry', pos: { x: 2.25, y: 1.6, z: -44.25 } },
  { kind: 'mine', pos: { x: 0, y: 2.5, z: -51 } },
  { kind: 'drone', pos: { x: -6, y: 4, z: -37 } },
  // Off the end of the glass bridge, waiting for you to stop and look
  { kind: 'drone', pos: { x: 7, y: 5, z: -92 } },
  // Under room B
  { kind: 'rammer', pos: { x: 3, y: UNDER.y + 0.6, z: -127 } },
  { kind: 'hopper', pos: { x: -4, y: UNDER.y + 0.6, z: -129 } },
  { kind: 'drone', pos: { x: 9, y: -3, z: -122 } },
  // The deck at the top of the lift
  { kind: 'warden', pos: { x: 0, y: 0.8, z: -192 } },
  { kind: 'drone', pos: { x: -6, y: 4, z: -188 } },
  // The House: they hang in the middle of it, whichever way that is
  { kind: 'drone', pos: { x: 4, y: 12, z: -206 } },
  { kind: 'drone', pos: { x: -4, y: 13, z: -214 } },
  { kind: 'drone', pos: { x: 0, y: 11, z: -217 } },
  // The court: a gun tower each side, a rammer, a burrower, mines
  { kind: 'sentry', pos: { x: -9.75, y: 4.6, z: -255.5 } },
  { kind: 'sentry', pos: { x: 9.75, y: 4.6, z: -255.5 } },
  { kind: 'rammer', pos: { x: 3, y: 0.6, z: -242 } },
  { kind: 'burrower', pos: { x: -3, y: 0.55, z: -252 } },
];

const trigger = (id: string, b: Box) => ({ id, areas: [b] });
const inside = (r: RoomSpec): Box => {
  const c = r.centre, h = r.size ?? { x: r.half, y: r.half, z: r.half };
  return box(c.x - h.x, c.y - h.y, c.z - h.z, c.x + h.x, c.y + h.y, c.z + h.z);
};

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
  spawn: at(72),
  spawnYaw: 0,
  killY: -80,
  fallFar: 34, // (further than any fall you're meant to take)
  checkpoints,
  enemies,
  pickups: [
    { pos: { x: -11.5, y: 2.6, z: 3 }, big: true },
    { pos: { x: 5, y: 3, z: 44.5 }, big: false },
    { pos: { x: -2, y: 0.5, z: -42 }, big: false },
    { pos: { x: 2, y: 0.5, z: -103 }, big: false },
    { pos: { x: 5, y: UNDER.y + 0.5, z: -120 }, big: true },
    { pos: { x: -2, y: BOTTOM + 0.5, z: -174 }, big: true },
    { pos: { x: 5, y: 0.5, z: -194 }, big: false },
    { pos: { x: -2, y: 0.5, z: -230 }, big: true },
    { pos: { x: 5.5, y: 0.5, z: -270 }, big: true },
  ],
  doors: [],
  water: [],
  goal: null,
  boss: { kind: 'normal', pos: { x: 0, y: 0, z: ARENA.centre.z - 3 }, arena: [], room: ARENA },
  rooms: [ROOM_A, ROOM_B, FALL, HOUSE, ARENA],
  anchors: [OUTER_ANCHOR],
  drifts: DRIFTS,
  pads: PADS,
  weights: WEIGHTS,
  weightPlates: PLATES,
  tips: TIPS,
  triggers: [
    trigger('islands', box(-3, 0, 51, 3, 4, 57)),
    trigger('gap', box(-6, 1, 30, 0, 5, 36)),
    trigger('fortress', box(-8, -1, 0, 8, 3, 7)),
    trigger('roomA', inside(ROOM_A)),
    trigger('outA', area(shellZ(ROOM_A, 'north') - 1, LEAPS[0].from)),
    trigger('bridge', area(LEAPS[1].to, BRIDGE.z0)),
    trigger('roomB', box(-6, 0, -119.5, 6, 12, -108.5)),
    trigger('outB', box(-7, UNDER.y - 1, UNDER.z1, 7, UNDER.y + 3, UNDER.z0)),
    trigger('outFall', area(FALL.centre.z - 7, LIFT.z0, BOTTOM)),
    trigger('deck', box(-7, -1, DECK.z1, 7, 3, DECK.z0)),
    trigger('house', box(-12, 0, -221, 12, 24, -199)),
    trigger('outHouse', area(shellZ(HOUSE, 'north') - 1, COURT.z0)),
    trigger('court', box(-7, -1, COURT.z0 - 4, 7, 3, COURT.z0)),
  ],
  notes: [{ id: 'normals', pos: { x: 12, y: 3, z: 3 }, yaw: 0 }],
  props: [],
  // High over a sea of cloud, in NORMAL's fortress: its towers both sides and at both ends, beams over, the
  // rooms hung from them; its other rooms hanging out in the dusk past them, turning, and drifting rubble
  scenery: {
    seed: 6, wallsFrom: 99, skyline: false, mesas: false, birds: 0, debris: 40, cubes: 22, street: { y: -85, colour: '#c88ab0' }, dust: '#ffd8f0',
    fortress: { clear: 17, hangs: [ROOM_A, ROOM_B, HOUSE].map((r) => ({ x: r.centre.x, y: r.centre.y + r.half + SHELL, z: r.centre.z })) },
  },
};
