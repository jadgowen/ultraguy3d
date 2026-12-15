// Mission 8: DEPTH OF FIELD (docs/story.md). The Ultra Gun's broken (CLIP's last glitch got into its focus),
// so it's the Depth Works with Rivet's Viewport Gun (src/game/viewport.ts): five chambers, then DEPTH's hall.
//   0. Arrival: two screen panels to try it on.
//   1. Through the glass: a glass wall across the room. The gun shoots through glass; you don't walk through it.
//   2. Up: a ledge too high to jump; a screen panel over it.
//   3. Fetch: a cube behind glass, a plate on this side. Bring it over, and the gate on the far side opens.
//   4. Fling: a chasm too wide to jump. Out on the glassed-in ledge, one on the far face of the pillar in the
//      chasm; up the steps to the perch, one on the floor at its foot; drop off into it, and out you fly.
//   5. Drop: a plate on a pillar under the ceiling, only a cube will do. Drop one through the ceiling onto it.
//   DEPTH's hall: the tower in the middle, a screen ceiling over all of it, a chute in each corner, a screen
//   panel on the floor by each.
// Y is up; the way on is -Z. Rooms are 14 m wide (x -7..7); each way on is a doorway at the right (x 3.5..6).
import type { Box, Vec3 } from '../game/collision';
import type { Block, BlockKind, Checkpoint, Level, Trigger } from '../game/level';
import type { PlateSpec } from '../game/viewport';
import { DEPTH } from '../game/depth';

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

/** A wall across, z to z - 1, with the doorway in it at floor height `dy` (and a gate in it, if named). */
function across(z: number, y: number, h: number, dy = y, gate?: string): Block[] {
  const out = [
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
/** DEPTH's hall: 36 m square, past a short way in. */
export const HALL = { x0: -18, x1: 18, z0: -136, z1: -172, y: -3, h: 16 };
export const DEPTH_POS: Vec3 = { x: 0, y: HALL.y, z: (HALL.z0 + HALL.z1) / 2 };

/** Where the cubes are, and where DEPTH's chutes drop them (its hall's corners). */
export const CUBE_HOMES = {
  fetch: { x: -4, y: R3.y + 0.45, z: -64 },
  drop: { x: -4, y: R5.y + 0.45, z: -117 },
};
export const CHUTES: Vec3[] = [
  [-14, -142],
  [14, -142],
  [14, -166],
  [-14, -166],
].map(([x, z]) => ({ x, y: HALL.y + 3, z }));

/** The plates (drawn flat on the floor; not blocks): fetch's (on this side of the glass; it opens the far door), drop's (up on its pillar). */
export const PLATES: PlateSpec[] = [
  { box: box(-5, R3.y, -53, -3, R3.y + 0.05, -51), gate: 'gate:fetch' },
  { box: box(-0.8, 4, -123.8, 0.8, 4.05, -122.2), gate: 'gate:drop', latch: true, cubeOnly: true },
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

  // The way into DEPTH's hall
  block('floor', box(DOOR.x0 - 1, HALL.y - 1, HALL.z0, DOOR.x1 + 1, HALL.y, R5.z1 - 1)),
  block('wall', box(DOOR.x0 - 1, HALL.y, HALL.z0, DOOR.x0, HALL.y + 4, R5.z1 - 1)),
  block('wall', box(DOOR.x1, HALL.y, HALL.z0, DOOR.x1 + 1, HALL.y + 4, R5.z1 - 1)),
  block('wall', box(DOOR.x0 - 1, HALL.y + 3, HALL.z0, DOOR.x1 + 1, HALL.y + 4, R5.z1 - 1)),

  // DEPTH's hall: floor, walls, a screen ceiling, a panel on the floor by each chute; its tower (drawn by its own render)
  block('floor', box(HALL.x0, HALL.y - 1, HALL.z1, HALL.x1, HALL.y, HALL.z0)),
  block('wall', box(HALL.x0 - 1, HALL.y - 1, HALL.z1 - 1, HALL.x0, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(HALL.x1, HALL.y - 1, HALL.z1 - 1, HALL.x1 + 1, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(HALL.x0, HALL.y - 1, HALL.z1 - 1, HALL.x1, HALL.y + HALL.h + 1, HALL.z1)),
  block('wall', box(HALL.x0, HALL.y - 1, HALL.z0, DOOR.x0, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(DOOR.x1, HALL.y - 1, HALL.z0, HALL.x1, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(DOOR.x0, HALL.y + 3, HALL.z0, DOOR.x1, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(HALL.x0 - 1, HALL.y + HALL.h, HALL.z1 - 1, HALL.x1 + 1, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  screen(box(HALL.x0, HALL.y + HALL.h - 0.2, HALL.z1, HALL.x1, HALL.y + HALL.h, HALL.z0)),
  ...CHUTES.map((c) => screen(box(c.x - 2 + Math.sign(c.x) * -3, HALL.y - 0.3, c.z - 2, c.x + 2 + Math.sign(c.x) * -3, HALL.y + 0.02, c.z + 2))),
  block('block', box(DEPTH_POS.x - DEPTH.half, HALL.y, DEPTH_POS.z - DEPTH.half, DEPTH_POS.x + DEPTH.half, HALL.y + DEPTH.height, DEPTH_POS.z + DEPTH.half), { unseen: true, group: 'depthTower' }),
];

const area = (x0: number, x1: number, z0: number, z1: number, y: number): Box => box(x0, y - 1, z1, x1, y + 3, z0);
const trigger = (id: string, ...areas: Box[]): Trigger => ({ id, areas });

const checkpoints: Checkpoint[] = [
  { area: area(-W, W, R1.z0, R1.z0 - 3, R1.y), spawn: { x: 0, y: R1.y, z: R1.z0 - 1.5 }, yaw: 0 },
  { area: area(-W, W, R2.z0, R2.z0 - 3, R2.y), spawn: { x: 0, y: R2.y, z: R2.z0 - 1.5 }, yaw: 0 },
  { area: area(-W, W, R3.z0, R3.z0 - 3, R3.y), spawn: { x: 0, y: R3.y, z: R3.z0 - 1.5 }, yaw: 0 },
  { area: area(-W, W, R4.z0, R4.z0 - 3, R4.y), spawn: { x: 2, y: R4.y, z: R4.z0 - 1.5 }, yaw: 0 },
  { area: area(-W, W, R5.z0, R5.z0 - 3, R5.y), spawn: { x: 0, y: R5.y, z: R5.z0 - 1.5 }, yaw: 0 },
  { area: area(DOOR.x0, DOOR.x1, R5.z1 - 1, HALL.z0, HALL.y), spawn: { x: (DOOR.x0 + DOOR.x1) / 2, y: HALL.y, z: HALL.z0 + 1.5 }, yaw: 0 },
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
    { pos: { x: -14, y: HALL.y + 0.5, z: -154 }, big: false },
    { pos: { x: 14, y: HALL.y + 0.5, z: -154 }, big: false },
  ],
  doors: [{ box: box(DOOR.x0, HALL.y, HALL.z0 + 0.2, DOOR.x1, HALL.y + 3, HALL.z0 + 0.8), axis: 'z' }],
  water: [],
  goal: null,
  boss: { kind: 'depth', pos: DEPTH_POS, arena: CHUTES },
  viewports: true,
  cubes: [CUBE_HOMES.fetch, CUBE_HOMES.drop, ...CHUTES],
  plates: PLATES,
  triggers: [
    trigger('gun', area(-W, W, A.z0, A.z0 - 6, A.y)),
    trigger('glass', area(-W, W, R1.z0, R1.z0 - 4, R1.y)),
    trigger('ledge', area(-W, W, R2.z0, R2.z0 - 4, R2.y)),
    trigger('fetch', area(-W, W, R3.z0, R3.z0 - 4, R3.y)),
    trigger('fling', area(-W, W, R4.z0, R4.z0 - 4, R4.y)),
    trigger('flung', area(-W, W, R4.far, R4.z1, R4.farY)),
    trigger('drop', area(-W, W, R5.z0, R5.z0 - 4, R5.y)),
    trigger('hall', area(DOOR.x0, DOOR.x1, R5.z1 - 1, HALL.z0, HALL.y)),
  ],
  scenery: { seed: 85, skyline: false, mesas: false, birds: 0, debris: 0 },
};
