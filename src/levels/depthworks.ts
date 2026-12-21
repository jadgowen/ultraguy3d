// Mission 4: DEPTH OF FIELD (docs/story.md). The Ultra Gun's broken (FACE's dome burst back into its focus),
// so it's the Depth Works with Rivet's Viewport Gun (src/game/viewport.ts): eleven chambers, then DEPTH's hall.
//   0. Arrival: two screen panels to try it on.
//   1. Through the glass: a glass wall across the room. The gun shoots through glass; you don't walk through it.
//   2. Up: a ledge too high to jump; a screen panel over it.
//   3. Fetch: a cube behind glass, a plate on this side. Bring it over, and the gate on the far side opens.
//   4. Fling: a chasm too wide to jump. Out on the glassed-in ledge, one on the far face of the pillar in the
//      chasm; up the steps to the perch, one on the floor at its foot; drop off into it, and out you fly.
//   5. Drop: a plate on a pillar under the ceiling, only a cube will do. Drop one through the ceiling onto it.
//   6. Belt: a sorting belt behind glass carries a cube along to a slot. Catch it: a viewport in the panel
//      across the slot (the cube runs into it), the other in the ceiling over the plate on your side.
//   7. Scrub: a scrub field across the room (it wipes your viewports; no cube gets through it). The cube's on
//      the far side, the plate on this side: cross, then take it back through a pair of viewports.
//   8. The line: two plates, and the gate wants both. One's up on a ledge (a cube from this side of the field,
//      in through the floor, out of the ceiling onto it); the other's by the door, its cube up on a shelf (in
//      through the floor, out of the wall onto the shelf). A belt down the middle runs back into the field:
//      put a cube down on it and it's taken back.
//   9. The well: a ledge, a deep pit, a shelf high on the far side with the way on. A panel on the pit's floor
//      below the lip, a pedestal (its top a panel) down at the shelf's foot. Jump in from the ledge and you come
//      up out of the pedestal as high as you fell: over the shelf's edge.
//  10. The hold: two plates, one gate. The cube's plate by the gate; the other up on a balcony, for you. Both
//      down, the gate's open and, from the balcony, you can see a panel past it: a viewport on that, one on the
//      wall by you, and step through before you get off the plate (the gate shuts as you do).
//  11. The fall: a chasm too wide to jump, the far floor lower. A panel on the floor by the lip, one in the
//      ceiling right over it: fall through one, out of the other, and again, faster and faster. Then, falling,
//      put one on the wall behind you, high up: next time down you fly out of it, across.
//   DEPTH's hall: the tower in the middle, a screen ceiling over all of it, a chute in each corner, a screen
//   panel on the floor by each.
// Y is up; the way on is -Z. Rooms are 14 m wide (x -7..7); each way on is a doorway at the right (x 3.5..6).
import type { Box, Vec3 } from '../game/collision';
import type { Block, BlockKind, Checkpoint, Level, Trigger } from '../game/level';
import type { PlateSpec } from '../game/viewport';
import { DEPTH, QUARTERS } from '../game/depth';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });
/** A screen panel (the Viewport Gun takes it). */
const screen = (b: Box): Block => block('block', b, { screen: true });
const glass = (b: Box): Block => block('block', b, { glass: true });

const W = 7;
const DOOR = { x0: 3.5, x1: 6, h: 3 };

/** A room: floor, side walls, ceiling (from z0 back to z1, z0 > z1). */
function room(z0: number, z1: number, y: number, h: number): Block[] {
  return [
    block('floor', box(-W, y - 1, z1, W, y, z0)),
    block('wall', box(-W - 1, y - 1, z1 - 1, -W, y + h + 1, z0)),
    block('wall', box(W, y - 1, z1 - 1, W + 1, y + h + 1, z0)),
    block('wall', box(-W - 1, y + h, z1 - 1, W + 1, y + h + 1, z0)),
  ];
}

/** A wall across, z to z - 1, with the doorway in it at floor height `dy` (and a gate in it, if named). The
 *  doorway has a floor (the rooms' floors stop either side of the wall). */
function across(z: number, y: number, h: number, dy = y, gate?: string): Block[] {
  const out = [
    block('floor', box(DOOR.x0, dy - 1, z - 1, DOOR.x1, dy, z)),
    block('wall', box(-W, y, z - 1, DOOR.x0, y + h, z)),
    block('wall', box(DOOR.x1, y, z - 1, W, y + h, z)),
    block('wall', box(DOOR.x0, dy + DOOR.h, z - 1, DOOR.x1, y + h, z)),
  ];
  if (dy > y) out.push(block('wall', box(DOOR.x0, y, z - 1, DOOR.x1, dy, z)));
  if (gate) out.push(block('wall', box(DOOR.x0, dy, z - 0.7, DOOR.x1, dy + DOOR.h, z - 0.3), { group: gate }));
  return out;
}

// --- The rooms -------------------------------------------------------------------------------------------

/** Arrival: z 8 .. -6. */
const A = { z0: 8, z1: -6, y: 0, h: 7 };
/** 1. Through the glass: z -7 .. -25. */
const R1 = { z0: -7, z1: -25, y: 0, h: 8, glassZ: -16 };
/** 2. Up: z -26 .. -46; the ledge from z -38, 5 m up. */
const R2 = { z0: -26, z1: -46, y: 0, h: 12, ledgeZ: -38, ledge: 5 };
/** 3. Fetch: z -47 .. -69, at the ledge's height; glass across at z -58. */
const R3 = { z0: -47, z1: -69, y: 5, h: 8, glassZ: -58 };
/** 4. Fling: z -70 .. -112; the near floor to z -86, the chasm to z -104, the far floor 8 m down. */
const R4 = { z0: -70, z1: -112, y: 5, h: 17, lip: -86, far: -104, farY: -3, perch: 12 };
/** Its pillar, standing in the chasm just past the lip (the exit goes on its far face), and the glassed-in
 *  ledge beside it you shoot that face from. */
export const PILLAR = box(0, R4.farY - 1, R4.lip - 2, 4.5, R4.y + 6, R4.lip);
const LEDGE = { x0: 5, z: R4.lip - 6 };
/** 5. Drop: z -113 .. -133, at the far floor's height. */
const R5 = { z0: -113, z1: -133, y: -3, h: 10 };
/** 6. Belt: z -134 .. -160; glass along it at x -2 (the belt's lane west of it, your side east). */
const R6 = { z0: -134, z1: -160, y: -3, h: 10, glassX: -2, beltEnd: -152, panelFace: -152.9 };
/** 7. Scrub: z -161 .. -183; the field across at z -172. */
const R7 = { z0: -161, z1: -183, y: -3, h: 9, field: -172 };
/** 8. The line: z -184 .. -214; the field across near the way in; the ledge (west), the shelf (east). */
const R8 = { z0: -184, z1: -214, y: -3, h: 12, field: -190, ledge: 5, shelf: 4.5 };
/** 9. The well: z -215 .. -247; the ledge to the lip, the pit's floor 8 m down, a pedestal at the shelf's
 *  foot (its top a panel), the shelf up at the far end with the way on in its wall. */
export const R9 = { z0: -215, z1: -247, y: -3, h: 12, lip: -223, pit: -11, pedestal: -5, shelf: 2, shelfZ: -241 };
/** 10. The hold: z -248 .. -272, at the shelf's height; the balcony (east, in line with the gate) by the way in, its plate; the
 *  cube's plate by the gate. */
export const R10 = { z0: -248, z1: -272, y: 2, h: 9, balcony: 5.5 };
/** 11. The fall: z -273 .. -311; the near floor to the lip at the shelf's height, the far floor 5 m down. */
export const R11 = { z0: -273, z1: -311, y: 2, h: 14, lip: -283, far: -297, farY: -3 };
/** The sorting belts' speed (m/s). */
export const BELT_SPEED = 2.4;
/** The scrub fields (a metre thick, wall to wall, floor to ceiling). */
export const FIELDS: Box[] = [
  box(-W, R7.y, R7.field - 0.5, W, R7.y + R7.h, R7.field + 0.5),
  box(-W, R8.y, R8.field - 0.5, W, R8.y + R8.h, R8.field + 0.5),
];
/** DEPTH's hall: 36 m square, past a short way in. */
export const HALL = { x0: -18, x1: 18, z0: R11.z1 - 3, z1: R11.z1 - 39, y: -3, h: 16 };
export const DEPTH_POS: Vec3 = { x: 0, y: HALL.y, z: (HALL.z0 + HALL.z1) / 2 };

/** The hall ceiling's panels: one over each of DEPTH's quarters (in QUARTERS' order), a little gap between. */
export const CEILING_TILES: Box[] = QUARTERS.map((q) => {
  const s = DEPTH.half / 2 - 0.1;
  const x = DEPTH_POS.x + q.x, z = DEPTH_POS.z + q.z;
  return box(x - s, HALL.y + HALL.h - 0.2, z - s, x + s, HALL.y + HALL.h, z + s);
});

/** Where the cubes are, and where DEPTH's chutes drop them (its hall's corners). */
export const CUBE_HOMES = {
  fetch: { x: -4, y: R3.y + 0.45, z: -64 },
  drop: { x: -4, y: R5.y + 0.45, z: -117 },
  belt: { x: -4.5, y: R6.y + 0.45, z: R6.z0 - 2 },
  scrub: { x: -4.5, y: R7.y + 0.45, z: R7.z1 + 3 },
  ledge: { x: 0, y: R8.y + 0.45, z: R8.z0 - 2.5 },
  shelf: { x: 5.5, y: R8.y + R8.shelf + 0.45, z: -196.5 },
  hold: { x: -4, y: R10.y + 0.45, z: R10.z0 - 3 },
};
export const CHUTES: Vec3[] = [
  [-14, HALL.z0 - 6],
  [14, HALL.z0 - 6],
  [14, HALL.z0 - 30],
  [-14, HALL.z0 - 30],
].map(([x, z]) => ({ x, y: HALL.y + 3, z }));

/** Where the new chambers' panels are (for their tests): the belt's end; the ceiling over its plate; the
 *  scrub room's walls, far and near; the line's floor panels, ceiling over the ledge, and the shelf's wall. */
export const PANELS = {
  beltEnd: box(-6.4, R6.y - 3, R6.panelFace - 0.2, -2.4, R6.y + 1, R6.panelFace),
  beltCeiling: box(2.4, R6.y + R6.h - 0.2, -148, 4.4, R6.y + R6.h, -146),
  scrubFar: box(-W, R7.y, R7.z1 + 1, -W + 0.2, R7.y + 4, R7.z1 + 7),
  scrubNear: box(-W, R7.y, -169, -W + 0.2, R7.y + 4, -164),
  lineFloor: box(-6.5, R8.y - 0.3, -188.5, -3.5, R8.y + 0.02, -185),
  lineCeiling: box(-6.1, R8.y + R8.h - 0.2, -203, -4.1, R8.y + R8.h, -201),
  shelfFloor: box(3.5, R8.y - 0.3, -205, 6.5, R8.y + 0.02, -201),
  shelfWall: box(W - 0.2, R8.y + R8.shelf, -198.5, W, R8.y + R8.shelf + 4, -194.5),
  // The well: the pit's floor below the lip, the pedestal's top at the shelf's foot (only its top: its sides are
  // steel, so the only way out of it is up)
  wellFloor: box(-3, R9.pit - 0.3, R9.lip - 6, 3, R9.pit + 0.02, R9.lip - 2),
  pedestal: box(-2, R9.pedestal - 0.3, R9.shelfZ, 2, R9.pedestal + 0.02, R9.shelfZ + 4),
  // The hold: the wall over the balcony, and the floor past the gate (in the fall's room, just in)
  holdWall: box(W - 0.2, R10.balcony, R10.z0 - 7.5, W, R10.balcony + 4, R10.z0 - 2.5),
  holdFar: box(3.5, R11.y - 0.3, R11.z0 - 5.5, 6.5, R11.y + 0.02, R11.z0 - 1.5),
  // The fall: the floor by the lip, the ceiling right over it, the wall behind (the way in's), high up
  fallFloor: box(-4.5, R11.y - 0.3, R11.lip + 1.5, -1.5, R11.y + 0.02, R11.lip + 4.5),
  fallCeiling: box(-4.5, R11.y + R11.h - 0.2, R11.lip + 1.5, -1.5, R11.y + R11.h, R11.lip + 4.5),
  fallWall: box(-6, R11.y + 3, R11.z0 - 0.2, -1, R11.y + 8, R11.z0),
};

/** The plates (drawn flat on the floor; not blocks): fetch's (on this side of the glass; it opens the far door), drop's (up on its pillar). */
export const PLATES: PlateSpec[] = [
  { box: box(-5, R3.y, -53, -3, R3.y + 0.05, -51), gate: 'gate:fetch' },
  { box: box(-0.8, 4, -123.8, 0.8, 4.05, -122.2), gate: 'gate:drop', latch: true, cubeOnly: true },
  //    The belt's: under its ceiling panel; the scrub room's: by its near wall panel
  { box: box(2.2, R6.y, -148.2, 4.6, R6.y + 0.05, -145.8), gate: 'gate:belt', cubeOnly: true },
  { box: box(-5.4, R7.y, -167.7, -3, R7.y + 0.05, -165.3), gate: 'gate:scrub', cubeOnly: true },
  //    The line's two: up on the ledge, and by the door
  { box: box(-6.3, R8.y + R8.ledge, -203.2, -3.9, R8.y + R8.ledge + 0.05, -200.8), gate: 'gate:line', cubeOnly: true },
  { box: box(-5, R8.y, -211.4, -2.6, R8.y + 0.05, -209), gate: 'gate:line', cubeOnly: true },
  //    The hold's two: the cube's by the gate, yours up on the balcony
  { box: box(0, R10.y, R10.z1 + 3, 2.4, R10.y + 0.05, R10.z1 + 5.4), gate: 'gate:hold', cubeOnly: true },
  { box: box(3.8, R10.balcony, R10.z0 - 6.2, 6.2, R10.balcony + 0.05, R10.z0 - 3.8), gate: 'gate:hold' },
];

const blocks: Block[] = [
  // Arrival, and two panels to try it on
  ...room(A.z0, A.z1, A.y, A.h),
  block('wall', box(-W - 1, A.y - 1, A.z0, W + 1, A.y + A.h + 1, A.z0 + 1)),
  screen(box(-W, 0, -4, -W + 0.2, 4, 4)),
  screen(box(W - 0.2, 0, -4, W, 4, 4)),
  ...across(A.z1, A.y, A.h),

  // 1. Through the glass: a near panel (west wall), the far wall's panel past the glass
  ...room(R1.z0, R1.z1, R1.y, R1.h),
  glass(box(-W, R1.y, R1.glassZ - 0.2, W, R1.y + R1.h, R1.glassZ + 0.2)),
  screen(box(-W, 0, -14, -W + 0.2, 5, -8)),
  screen(box(-6, 0, R1.z1 + 0.2, 2.5, 6, R1.z1)),
  ...across(R1.z1, R1.y, R1.h),

  // 2. Up: the ledge, a panel on the wall over it; a panel in the floor this side
  ...room(R2.z0, R2.z1, R2.y, R2.h),
  block('block', box(-W, R2.y, R2.z1, W, R2.ledge, R2.ledgeZ)),
  screen(box(-6, R2.ledge, R2.z1 + 0.2, 2.5, R2.h, R2.z1)),
  screen(box(-4, -0.3, -34, 4, 0.02, -28)),
  ...across(R2.z1, R2.y, R2.h, R2.ledge),

  // 3. Fetch: glass across; a panel each side; the cube past the glass; the plate this side; the far door's gate
  ...room(R3.z0, R3.z1, R3.y, R3.h),
  glass(box(-W, R3.y, R3.glassZ - 0.2, W, R3.y + R3.h, R3.glassZ + 0.2)),
  screen(box(W - 0.2, R3.y, -57, W, R3.y + 5, -48)),
  screen(box(-W, R3.y, -68, -W + 0.2, R3.y + 5, -59)),
  ...across(R3.z1, R3.y, R3.h, R3.y, 'gate:fetch'),

  // 4. Fling: the near floor and the room's walls; the chasm; the far floor, well down
  block('floor', box(-W, R4.y - 1, R4.lip, W, R4.y, R4.z0)),
  block('wall', box(-W - 1, R4.farY - 1, R4.z1 - 1, -W, R4.y + R4.h + 1, R4.z0)),
  block('wall', box(W, R4.farY - 1, R4.z1 - 1, W + 1, R4.y + R4.h + 1, R4.z0)),
  block('wall', box(-W - 1, R4.y + R4.h, R4.z1 - 1, W + 1, R4.y + R4.h + 1, R4.z0)),
  block('wall', box(-W, R3.y + R3.h, R4.z0 - 0.01, W, R4.y + R4.h, R4.z0 + 1)),
  //    Steps up the west wall (1.5 m each), the perch, glass along the lip under it, the floor panel at its foot
  ...Array.from({ length: 8 }, (_, i) => block('platform', box(-W, R4.y, -72 - i, -4, R4.y + 1.5 * (i + 1), -71 - i))),
  block('block', box(-W, R4.y, R4.lip + 2, -2, R4.y + R4.perch, -79)),
  glass(box(-W, R4.y, R4.lip - 0.2, -2.4, R4.y + R4.h, R4.lip)),
  screen(box(-6, R4.y - 0.3, R4.lip, -2.4, R4.y + 0.02, R4.lip + 2)),
  //    The pillar, its far face a panel; the ledge, glassed in
  block('wall', PILLAR),
  screen(box(PILLAR.min.x, R4.farY - 1, PILLAR.min.z - 0.2, PILLAR.max.x, PILLAR.max.y, PILLAR.min.z)),
  block('floor', box(LEDGE.x0, R4.y - 1, LEDGE.z, W, R4.y, R4.lip)),
  glass(box(LEDGE.x0 - 0.2, R4.y, LEDGE.z - 0.2, LEDGE.x0, R4.y + R4.h, R4.lip)),
  glass(box(LEDGE.x0 - 0.2, R4.y, LEDGE.z - 0.2, W, R4.y + R4.h, LEDGE.z)),
  block('floor', box(-W, R4.farY - 1, R4.z1, W, R4.farY, R4.far)),
  ...across(R4.z1, R4.farY, R4.y + R4.h - R4.farY),

  // 5. Drop: the pillar with the plate on top, a ceiling of screen, a floor panel; the cube
  ...room(R5.z0, R5.z1, R5.y, R5.h),
  block('block', box(-1, R5.y, -124, 1, 4, -122)),
  screen(box(-6, R5.y + R5.h - 0.2, R5.z1, 6, R5.y + R5.h, R5.z0)),
  screen(box(3, R5.y - 0.3, -131, 6, R5.y + 0.02, -127)),
  ...across(R5.z1, R5.y, R5.h, R5.y, 'gate:drop'),

  // 6. Belt: your side's floor; the lane's belt, then the slot with its panel across; glass between; a
  //    ceiling panel over the plate
  block('floor', box(R6.glassX + 0.4, R6.y - 1, R6.z1, W, R6.y, R6.z0)),
  block('wall', box(-W - 1, R6.y - 1, R6.z1 - 1, -W, R6.y + R6.h + 1, R6.z0)),
  block('wall', box(W, R6.y - 1, R6.z1 - 1, W + 1, R6.y + R6.h + 1, R6.z0)),
  block('wall', box(-W - 1, R6.y + R6.h, R6.z1 - 1, W + 1, R6.y + R6.h + 1, R6.z0)),
  block('floor', box(-W, R6.y - 1, R6.beltEnd, R6.glassX, R6.y, R6.z0), { belt: { x: 0, z: -BELT_SPEED } }),
  //    The slot it drops down at the end (no bottom: a cube down it is lost, and comes back to the belt's
  //    start), its far side a lip a metre up with the panel in its face, flush
  block('block', box(-W, R6.y - 6, R6.z1, R6.glassX, R6.y + 1, R6.panelFace - 0.2)),
  block('block', box(-W, R6.y - 6, R6.panelFace - 0.2, -6.4, R6.y + 1, R6.panelFace)),
  block('block', box(-2.4, R6.y - 6, R6.panelFace - 0.2, R6.glassX, R6.y + 1, R6.panelFace)),
  block('block', box(-6.4, R6.y - 6, R6.panelFace - 0.2, -2.4, R6.y - 3, R6.panelFace)),
  screen(PANELS.beltEnd),
  glass(box(R6.glassX, R6.y, R6.z1, R6.glassX + 0.4, R6.y + R6.h, R6.z0)),
  screen(PANELS.beltCeiling),
  ...across(R6.z1, R6.y, R6.h, R6.y, 'gate:belt'),

  // 7. Scrub: the field across (drawn by its own render; not solid); a panel on the west wall each side of it
  ...room(R7.z0, R7.z1, R7.y, R7.h),
  screen(PANELS.scrubFar),
  screen(PANELS.scrubNear),
  ...across(R7.z1, R7.y, R7.h, R7.y, 'gate:scrub'),

  // 8. The line: this side of the field, a floor panel and the cube; past it, the belt down the middle, the
  //    ledge (west) under its ceiling panel, the shelf (east) and its wall panel, a floor panel under the shelf
  ...room(R8.z0, R8.z1, R8.y, R8.h),
  screen(PANELS.lineFloor),
  block('floor', box(-2, R8.y - 0.98, -207, 1.5, R8.y + 0.01, R8.field + 0.5), { belt: { x: 0, z: BELT_SPEED } }),
  block('block', box(-W, R8.y, -205, -3.5, R8.y + R8.ledge, -199)),
  screen(PANELS.lineCeiling),
  block('block', box(3.5, R8.y, -199, W, R8.y + R8.shelf, -194)),
  screen(PANELS.shelfWall),
  screen(PANELS.shelfFloor),
  ...across(R8.z1, R8.y, R8.h, R8.y, 'gate:line'),

  // 9. The well: the ledge; the pit's walls and floor (a panel in it below the lip), steps back up out of it
  //    by the east wall; the pedestal at the shelf's foot; the shelf, the way on in the wall over it
  block('floor', box(-W, R9.y - 1, R9.lip, W, R9.y, R9.z0)),
  block('wall', box(-W - 1, R9.pit - 1, R9.z1 - 1, -W, R9.y + R9.h + 1, R9.z0)),
  block('wall', box(W, R9.pit - 1, R9.z1 - 1, W + 1, R9.y + R9.h + 1, R9.z0)),
  block('wall', box(-W - 1, R9.y + R9.h, R9.z1 - 1, W + 1, R9.y + R9.h + 1, R9.z0)),
  block('wall', box(-W, R9.pit - 1, R9.lip, W, R9.y - 1, R9.lip + 0.5)),
  block('floor', box(-W, R9.pit - 1, R9.shelfZ, W, R9.pit, R9.lip)),
  screen(PANELS.wellFloor),
  ...Array.from({ length: 5 }, (_, i) => block('platform', box(4, R9.pit, R9.lip - 1 - i, W, R9.y - 0.5 - 1.5 * i, R9.lip - i))),
  block('block', box(-2, R9.pit, R9.shelfZ, 2, R9.pedestal, R9.shelfZ + 4)),
  screen(PANELS.pedestal),
  block('block', box(-W, R9.pit - 1, R9.z1, W, R9.shelf, R9.shelfZ)),
  ...across(R9.z1, R9.y, R9.h, R9.shelf),

  // 10. The hold: the balcony (a step up to it), its plate, the wall panel over it; the cube; the gate
  ...room(R10.z0, R10.z1, R10.y, R10.h),
  block('block', box(3, R10.y, R10.z0 - 8, W, R10.balcony, R10.z0 - 2)),
  block('platform', box(1.5, R10.y, R10.z0 - 7, 3, R10.y + 1.5, R10.z0 - 4)),
  screen(PANELS.holdWall),
  ...across(R10.z1, R10.y, R10.h, R10.y, 'gate:hold'),

  // 11. The fall: the near floor and its panel, the ceiling's panel right over it, the wall's high on the way
  //     in's; the chasm; the far floor, 5 m down
  block('floor', box(-W, R11.y - 1, R11.lip, W, R11.y, R11.z0)),
  block('wall', box(-W - 1, R11.farY - 1, R11.z1 - 1, -W, R11.y + R11.h + 1, R11.z0)),
  block('wall', box(W, R11.farY - 1, R11.z1 - 1, W + 1, R11.y + R11.h + 1, R11.z0)),
  block('wall', box(-W - 1, R11.y + R11.h, R11.z1 - 1, W + 1, R11.y + R11.h + 1, R11.z0)),
  block('wall', box(-W, R10.y + R10.h, R11.z0 - 0.01, W, R11.y + R11.h, R11.z0 + 1)),
  screen(PANELS.holdFar),
  screen(PANELS.fallFloor),
  screen(PANELS.fallCeiling),
  screen(PANELS.fallWall),
  block('floor', box(-W, R11.farY - 1, R11.z1, W, R11.farY, R11.far)),
  ...across(R11.z1, R11.farY, R11.y + R11.h - R11.farY),

  // The way into DEPTH's hall
  block('floor', box(DOOR.x0 - 1, HALL.y - 1, HALL.z0, DOOR.x1 + 1, HALL.y, R11.z1 - 1)),
  block('wall', box(DOOR.x0 - 1, HALL.y, HALL.z0, DOOR.x0, HALL.y + 4, R11.z1 - 1)),
  block('wall', box(DOOR.x1, HALL.y, HALL.z0, DOOR.x1 + 1, HALL.y + 4, R11.z1 - 1)),
  block('wall', box(DOOR.x0 - 1, HALL.y + 3, HALL.z0, DOOR.x1 + 1, HALL.y + 4, R11.z1 - 1)),

  // DEPTH's hall: floor, walls, a screen ceiling, a panel on the floor by each chute; its tower (drawn by its own render)
  block('floor', box(HALL.x0, HALL.y - 1, HALL.z1, HALL.x1, HALL.y, HALL.z0)),
  block('wall', box(HALL.x0 - 1, HALL.y - 1, HALL.z1 - 1, HALL.x0, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(HALL.x1, HALL.y - 1, HALL.z1 - 1, HALL.x1 + 1, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(HALL.x0, HALL.y - 1, HALL.z1 - 1, HALL.x1, HALL.y + HALL.h + 1, HALL.z1)),
  block('wall', box(HALL.x0, HALL.y - 1, HALL.z0, DOOR.x0, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(DOOR.x1, HALL.y - 1, HALL.z0, HALL.x1, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(DOOR.x0, HALL.y + 3, HALL.z0, DOOR.x1, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(HALL.x0 - 1, HALL.y + HALL.h, HALL.z1 - 1, HALL.x1 + 1, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  //    The ceiling's steel but for four big panels, one right over each quarter of its top (a viewport in one
  //    drops a cube onto that quarter, wherever in the panel it goes)
  ...CEILING_TILES.map((t) => screen(t)),
  ...CHUTES.map((c) => screen(box(c.x - 2 + Math.sign(c.x) * -3, HALL.y - 0.3, c.z - 2, c.x + 2 + Math.sign(c.x) * -3, HALL.y + 0.02, c.z + 2))),
  block('block', box(DEPTH_POS.x - DEPTH.half, HALL.y, DEPTH_POS.z - DEPTH.half, DEPTH_POS.x + DEPTH.half, HALL.y + DEPTH.height, DEPTH_POS.z + DEPTH.half), { unseen: true, group: 'depthTower' }),
];
// The Works' finish: panelled walls, diamond-plate floors, the gates in hazard stripes (screens, glass and
// the orange steps as they are)
for (const b of blocks) {
  if (b.screen || b.glass || b.unseen || b.kind === 'platform' || b.look) continue;
  b.look = b.group?.startsWith('gate:') ? 'hazard' : b.kind === 'floor' ? 'plate' : 'lab';
}

/** For the dressing (src/render/works.ts): the chambers (their number, floor and height), the doorways
 *  (between chamber n and n + 1: the wall's z, the doorway's floor), and the glass. */
export const WORKS = {
  rooms: [
    { n: 0, ...A },
    { n: 1, ...R1 },
    { n: 2, ...R2 },
    { n: 3, ...R3 },
    { n: 4, z0: R4.z0, z1: R4.z1, y: R4.farY, h: R4.y + R4.h - R4.farY },
    { n: 5, ...R5 },
    { n: 6, ...R6 },
    { n: 7, ...R7 },
    { n: 8, ...R8 },
    { n: 9, z0: R9.z0, z1: R9.z1, y: R9.pit, h: R9.y + R9.h - R9.pit },
    { n: 10, ...R10 },
    { n: 11, z0: R11.z0, z1: R11.z1, y: R11.farY, h: R11.y + R11.h - R11.farY },
  ],
  doors: [
    { n: 1, z: A.z1, dy: A.y },
    { n: 2, z: R1.z1, dy: R1.y },
    { n: 3, z: R2.z1, dy: R2.ledge },
    { n: 4, z: R3.z1, dy: R3.y },
    { n: 5, z: R4.z1, dy: R4.farY },
    { n: 6, z: R5.z1, dy: R5.y },
    { n: 7, z: R6.z1, dy: R6.y },
    { n: 8, z: R7.z1, dy: R7.y },
    { n: 9, z: R8.z1, dy: R8.y },
    { n: 10, z: R9.z1, dy: R9.shelf },
    { n: 11, z: R10.z1, dy: R10.y },
    { n: 12, z: R11.z1, dy: R11.farY },
  ],
  door: DOOR,
  width: W,
  hall: { ...HALL, depth: { x: DEPTH_POS.x, z: DEPTH_POS.z, half: DEPTH.half }, tiles: CEILING_TILES },
};

const area = (x0: number, x1: number, z0: number, z1: number, y: number): Box => box(x0, y - 1, z1, x1, y + 3, z0);
const trigger = (id: string, ...areas: Box[]): Trigger => ({ id, areas });

const checkpoints: Checkpoint[] = [
  { area: area(-W, W, R1.z0, R1.z0 - 3, R1.y), spawn: { x: 0, y: R1.y, z: R1.z0 - 1.5 }, yaw: 0 },
  { area: area(-W, W, R2.z0, R2.z0 - 3, R2.y), spawn: { x: 0, y: R2.y, z: R2.z0 - 1.5 }, yaw: 0 },
  { area: area(-W, W, R3.z0, R3.z0 - 3, R3.y), spawn: { x: 0, y: R3.y, z: R3.z0 - 1.5 }, yaw: 0 },
  { area: area(-W, W, R4.z0, R4.z0 - 3, R4.y), spawn: { x: 2, y: R4.y, z: R4.z0 - 1.5 }, yaw: 0 },
  { area: area(-W, W, R5.z0, R5.z0 - 3, R5.y), spawn: { x: 0, y: R5.y, z: R5.z0 - 1.5 }, yaw: 0 },
  { area: area(R6.glassX + 0.4, W, R6.z0, R6.z0 - 3, R6.y), spawn: { x: 3, y: R6.y, z: R6.z0 - 1.5 }, yaw: 0 },
  { area: area(-W, W, R7.z0, R7.z0 - 3, R7.y), spawn: { x: 3, y: R7.y, z: R7.z0 - 1.5 }, yaw: 0 },
  { area: area(-W, W, R8.z0, R8.z0 - 3, R8.y), spawn: { x: 3, y: R8.y, z: R8.z0 - 1.5 }, yaw: 0 },
  { area: area(-W, W, R9.z0, R9.z0 - 3, R9.y), spawn: { x: 0, y: R9.y, z: R9.z0 - 1.5 }, yaw: 0 },
  { area: area(-W, W, R10.z0, R10.z0 - 3, R10.y), spawn: { x: 3, y: R10.y, z: R10.z0 - 1.5 }, yaw: 0 },
  { area: area(-W, W, R11.z0, R11.z0 - 3, R11.y), spawn: { x: 3, y: R11.y, z: R11.z0 - 1.5 }, yaw: 0 },
  { area: area(DOOR.x0, DOOR.x1, R11.z1 - 1, HALL.z0, HALL.y), spawn: { x: (DOOR.x0 + DOOR.x1) / 2, y: HALL.y, z: HALL.z0 + 1.5 }, yaw: 0 },
];

export const MISSION8_DEPTH: Level = {
  name: 'DEPTH OF FIELD',
  theme: {
    skyTop: '#06080c',
    skyHorizon: '#14181e',
    fog: '#161a20',
    fogNear: 30,
    fogFar: 110,
    floor: '#3c434e',
    wall: '#323944',
    platform: '#ff9a3a',
    block: '#4a525e',
    water: '#203040',
  },
  blocks,
  spawn: { x: 0, y: 0, z: 5 },
  spawnYaw: 0,
  killY: R4.farY - 14,
  checkpoints,
  enemies: [],
  pickups: [
    { pos: { x: 5, y: R4.farY + 0.5, z: -104 }, big: true },
    { pos: { x: 5, y: R7.y + 0.5, z: R7.z1 + 2 }, big: false },
    { pos: { x: -14, y: HALL.y + 0.5, z: HALL.z0 - 18 }, big: false },
    { pos: { x: 14, y: HALL.y + 0.5, z: HALL.z0 - 18 }, big: false },
  ],
  doors: [{ box: box(DOOR.x0, HALL.y, HALL.z0 + 0.2, DOOR.x1, HALL.y + 3, HALL.z0 + 0.8), axis: 'z' }],
  water: [],
  goal: null,
  boss: { kind: 'depth', pos: DEPTH_POS, arena: CHUTES },
  viewports: true,
  cubes: [CUBE_HOMES.fetch, CUBE_HOMES.drop, CUBE_HOMES.belt, CUBE_HOMES.scrub, CUBE_HOMES.ledge, CUBE_HOMES.shelf, CUBE_HOMES.hold, ...CHUTES],
  plates: PLATES,
  fields: FIELDS,
  triggers: [
    trigger('gun', area(-W, W, A.z0, A.z0 - 6, A.y)),
    trigger('glass', area(-W, W, R1.z0, R1.z0 - 4, R1.y)),
    trigger('ledge', area(-W, W, R2.z0, R2.z0 - 4, R2.y)),
    trigger('fetch', area(-W, W, R3.z0, R3.z0 - 4, R3.y)),
    trigger('fling', area(-W, W, R4.z0, R4.z0 - 4, R4.y)),
    trigger('flung', area(-W, W, R4.far, R4.z1, R4.farY)),
    trigger('drop', area(-W, W, R5.z0, R5.z0 - 4, R5.y)),
    trigger('belt', area(R6.glassX + 0.4, W, R6.z0, R6.z0 - 4, R6.y)),
    trigger('scrub', area(-W, W, R7.z0, R7.z0 - 4, R7.y)),
    trigger('line', area(-W, W, R8.z0, R8.z0 - 3, R8.y)),
    trigger('well', area(-W, W, R9.z0, R9.z0 - 4, R9.y)),
    trigger('welled', area(-W, W, R9.shelfZ, R9.z1, R9.shelf)),
    trigger('hold', area(-W, W, R10.z0, R10.z0 - 4, R10.y)),
    trigger('fall', area(-W, W, R11.z0, R11.z0 - 4, R11.y)),
    trigger('fell', area(-W, W, R11.far, R11.z1, R11.farY)),
    trigger('hall', area(DOOR.x0, DOOR.x1, R11.z1 - 1, HALL.z0, HALL.y)),
  ],
  scenery: { seed: 85, skyline: false, mesas: false, birds: 0, debris: 0 },
};
