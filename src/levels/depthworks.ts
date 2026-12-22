// Mission 4: DEPTH OF FIELD (docs/story.md). The Ultra Gun's broken (FACE's dome burst back into its focus), so it's
// the Depth Works with Rivet's Viewport Gun (src/game/viewport.ts), and what else that's good for (src/game/sorter.ts).
// The Works sort the world by how far off it is, so the way through goes from near (pale) to far (black), and down.
//   A. NEAR. Two panels to try it on; glass across the room (a shot goes through it, you don't).
//   B. Up. A ledge too high to jump: in through the floor, out of the wall.
//   C. The Sort. The whole world going by on belts, in one great hall. Three ways over it:
//      1. off the gantry, down into a panel far below, out of the wall over your head: a fling.
//      2. a panel on a crane, and one stood next to it: a viewport on each, and walk in when the crane's over the far
//         island (its lamps go green, and where you'll land lights up).
//      3. a fling again, out of a panel that comes and goes: only lined up with the window now and then.
//   D. Returns. A floor full of machines, and no blaster. Their shots go through viewports too (and come out yours);
//      so do they, and there's a panel in the ceiling over the hole in the floor. The door opens when they're gone.
//   E. The belt. A cube goes by behind glass and down a slot: catch it, out of the ceiling onto the plate.
//   F. Sorting light. A beam across the room: send it round into the eye.
//   G. The gallery. Gun posts all down one side. A beam, and a panel on a crane going past all of them.
//   H. The far plane. It's coming, and everything behind it's gone. Three ways on, at a run.
//   I. Far. Nothing but the dark: round and round, floor to ceiling, till you're falling as fast as you can; then,
//      falling, one on the wall behind you, and out over all of it.
//   DEPTH's hall: the tower in the middle; panels over each quarter of its top; a chute in each corner, a panel in
//   the floor by each and one in the ceiling right over that; panels round the walls.
// Y is up; the way on is -Z. Each way on is a doorway at the right (x 3.5..6).
import type { Box, Vec3 } from '../game/collision';
import type { Block, BlockKind, Checkpoint, Level, Trigger } from '../game/level';
import type { EnemySpawn } from '../game/enemies';
import type { PlateSpec } from '../game/viewport';
import type { SorterSpec } from '../game/sorter';
import type { MoverSpec } from '../game/watch';
import { DEPTH, QUARTERS } from '../game/depth';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });
/** A screen panel (the Viewport Gun takes it); and one that a viewport always goes in the middle of. */
const screen = (b: Box): Block => block('block', b, { screen: true });
const target = (b: Box): Block => block('block', b, { screen: true, snap: true });
const glass = (b: Box): Block => block('block', b, { glass: true });
const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

const W = 7;
const DOOR = { x0: 3.5, x1: 6, h: 3 };

/** A room's side walls and ceiling, `deep` below its floor's height; and its floor. */
function shell(z0: number, z1: number, y: number, h: number, w = W, deep = 1): Block[] {
  return [
    block('wall', box(-w - 1, y - deep, z1 - 1, -w, y + h + 1, z0)),
    block('wall', box(w, y - deep, z1 - 1, w + 1, y + h + 1, z0)),
    block('wall', box(-w - 1, y + h, z1 - 1, w + 1, y + h + 1, z0)),
  ];
}
const floor = (z0: number, z1: number, y: number, x0 = -W, x1 = W) => block('floor', box(x0, y - 1, z1, x1, y, z0));
const room = (z0: number, z1: number, y: number, h: number, w = W): Block[] => [floor(z0, z1, y, -w, w), ...shell(z0, z1, y, h, w)];

/** A wall across, z to z - 1, `w` either way and from `y` up `h`, with the doorway in it at floor height `dy` (and a
 *  gate in it, if named). The doorway has a floor (the rooms' floors stop either side of the wall). */
function across(z: number, y: number, h: number, dy = y, gate?: string, w = W): Block[] {
  const out = [
    block('floor', box(DOOR.x0, dy - 1, z - 1, DOOR.x1, dy, z)),
    block('wall', box(-w, y, z - 1, DOOR.x0, y + h, z)),
    block('wall', box(DOOR.x1, y, z - 1, w, y + h, z)),
    block('wall', box(DOOR.x0, dy + DOOR.h, z - 1, DOOR.x1, y + h, z)),
  ];
  if (dy > y) out.push(block('wall', box(DOOR.x0, y, z - 1, DOOR.x1, dy - 1, z)));
  if (gate) out.push(block('wall', box(DOOR.x0, dy, z - 0.7, DOOR.x1, dy + DOOR.h, z - 0.3), { group: gate }));
  return out;
}

// --- The rooms -------------------------------------------------------------------------------------------

/** A. Near: z 8 .. -20, glass across at -7. */
export const A = { z0: 8, z1: -20, y: 0, h: 8, glassZ: -7 };
/** B. Up: the ledge from z -33, 5 m up. */
export const B = { z0: -21, z1: -41, y: 0, h: 12, ledgeZ: -33, ledge: 5 };
/** C. The Sort: 60 m wide, 76 high, 147 long. The gantry you come in on; the deck under it; three islands. */
export const C = {
  z0: -42, z1: -189, half: 30, floor: -46, top: 30,
  gantry: { y: 5, lip: -52 }, deck: { y: -10, z0: -56, z1: -66 },
  one: { y: -6, z0: -78, z1: -98 }, two: { y: -8, z0: -120, z1: -138 }, deep: { y: -26, z0: -142, z1: -153 },
  window: { z: -160, x: 6.5, y0: -13, y1: 4 }, three: { y: -14, z0: -166 },
};
const Y = -14;
/** D. Returns: 32 m wide, a hole in the middle of the floor. */
export const D = { z0: -190, z1: -236, y: Y, h: 14, w: 16, hole: { x: 5, z0: -206, z1: -219 }, post: 6 };
/** E. The belt: glass along it at x -2 (the belt's lane west of it, your side east). */
export const E = { z0: -237, z1: -263, y: Y, h: 10, glassX: -2, beltEnd: -255, panelFace: -255.9 };
/** F. Sorting light: across the room at z -272, this high. */
export const F = { z0: -264, z1: -288, y: Y, h: 10, beam: -272, high: 1.2 };
/** G. The gallery: 28 m wide; the light's 5 m up. */
export const G = { z0: -289, z1: -341, y: Y, h: 12, w: 14, beam: -293, high: 5, posts: [-303, -311, -319, -327] };
/** H. The far plane: the floor in pieces, gaps between. */
export const H = {
  z0: -342, z1: -470, y: Y, h: 10,
  one: -356, two: { z0: -372, slab: -381, beam: -385, z1: -394 }, pit: { y: -27, z0: -397, z1: -406 },
  three: { z0: -409, z1: -424 }, four: -442,
};
/** I. Far: the lip, and the far side, 16 m further down. */
export const I = { z0: -471, z1: -550, y: Y, h: 24, w: 20, lip: -487, far: -520, farY: -30 };
/** The sorting belts' speed (m/s). */
export const BELT_SPEED = 2.4;

/** DEPTH's hall: 36 m square, past a short way in. */
export const HALL = { x0: -18, x1: 18, z0: I.z1 - 3, z1: I.z1 - 39, y: I.farY, h: 16 };
export const DEPTH_POS: Vec3 = { x: 0, y: HALL.y, z: (HALL.z0 + HALL.z1) / 2 };

/** The hall ceiling's panels: one over each of DEPTH's quarters (in QUARTERS' order), a little gap between. */
export const CEILING_TILES: Box[] = QUARTERS.map((q) => {
  const s = DEPTH.half / 2 - 0.1;
  const x = DEPTH_POS.x + q.x, z = DEPTH_POS.z + q.z;
  return box(x - s, HALL.y + HALL.h - 0.2, z - s, x + s, HALL.y + HALL.h, z + s);
});

export const CHUTES: Vec3[] = ([
  [-14, HALL.z0 - 6],
  [14, HALL.z0 - 6],
  [14, HALL.z0 - 30],
  [-14, HALL.z0 - 30],
] as const).map(([x, z]) => ({ x, y: HALL.y + 3, z }));
/** The floor panel by each chute, and the ceiling panel right over it. */
export const HALL_FLOOR: Box[] = CHUTES.map((c) => { const x = c.x - Math.sign(c.x) * 3; return box(x - 2, HALL.y - 0.3, c.z - 2, x + 2, HALL.y + 0.02, c.z + 2); });
export const HALL_OVER: Box[] = HALL_FLOOR.map((f) => box(f.min.x + 0.5, HALL.y + HALL.h - 0.2, f.min.z + 0.5, f.max.x - 0.5, HALL.y + HALL.h, f.max.z - 0.5));
/** ...and round its walls: two down each side, two at each end. */
export const HALL_WALLS: Box[] = [
  ...[-1, 1].flatMap((s) => [HALL.z0 - 12, HALL.z0 - 24].map((z) => { const x = s < 0 ? HALL.x0 : HALL.x1; return box(x, HALL.y, z - 2.3, x - s * 0.2, HALL.y + 4.5, z + 2.3); })),
  ...[-9, 9].map((x) => box(x - 2.3, HALL.y, HALL.z1, x + 2.3, HALL.y + 4.5, HALL.z1 + 0.2)),
  ...[-9, 11.5].map((x) => box(x - 2.3, HALL.y, HALL.z0 - 0.2, x + 2.3, HALL.y + 4.5, HALL.z0)),
];

/** Where the cube on the belt starts. */
export const CUBE_HOMES = { belt: v(-4.5, E.y + 0.45, E.z0 - 2) };

/** The panels, by what they're for. */
export const PANELS = {
  tryWest: box(-W, 0, -4, -W + 0.2, 4, 2),
  tryEast: box(W - 0.2, 0, -4, W, 4, 2),
  glassFar: box(-6, 0, A.z1 + 0.2, 2.5, 6, A.z1),
  upFloor: box(-4, -0.3, -30, 4, 0.02, -24),
  upWall: box(-6, B.ledge, B.z1 + 0.2, 2.5, B.h, B.z1),
  // The Sort: over the way in; the deck under the gantry; on the first island; the second's pit
  flingOut: box(-3, 13, C.z0 - 0.2, 3, 18, C.z0),
  flingIn: box(-3, C.deck.y - 0.3, -64, 3, C.deck.y + 0.02, -58),
  craneIn: box(1.5, C.one.y, -95.8, 6.5, C.one.y + 5, -95.6),
  deepIn: box(-3, C.deep.y - 0.3, -150.5, 3, C.deep.y + 0.02, -144.5),
  /** Missed, and down in the pit: up over the second island, to come back by. */
  deepBack: box(5.5, C.two.y + 9.8, -137.5, 8.5, C.two.y + 10, -134.5),
  // Returns: over the hole; the floor's four; the walls'
  holeOver: box(-2, D.y + D.h - 0.2, -214.5, 2, D.y + D.h, -210.5),
  floors: [[-11, -199], [11, -199], [-11, -226], [11, -226], [0, -200], [0, -226]].map(([x, z]) => box(x - 2.5, D.y - 0.3, z - 2.5, x + 2.5, D.y + 0.02, z + 2.5)),
  walls: [
    ...[-1, 1].flatMap((s) => [-202, -213, -224].map((z) => box(s * D.w, D.y, z - 2.5, s * (D.w - 0.2), D.y + 5, z + 2.5))),
    box(-12, D.y, D.z0 - 0.2, -4, D.y + 5, D.z0),
    box(-6, D.y, D.z1, 1, D.y + 5, D.z1 + 0.2),
  ],
  beltEnd: box(-6.4, E.y - 1.2, E.panelFace - 0.2, -2.4, E.y + 1, E.panelFace),
  beltCeiling: box(2.4, E.y + E.h - 0.2, -251, 4.4, E.y + E.h, -249),
  // The light: where it lands; the wall behind you, over the way in
  lightIn: box(W - 0.2, F.y, F.beam - 2, W, F.y + 5, F.beam + 2),
  lightOut: box(-6, F.y + 1, F.z0 - 0.2, 1, F.y + 8, F.z0),
  galleryIn: box(G.w - 0.2, F.y + G.high - 2, G.beam - 2, G.w, G.y + G.high + 2, G.beam + 2),
  galleryFloor: [-300, -315, -330].map((z) => box(1.5, G.y - 0.3, z - 2, 5.5, G.y + 0.02, z + 2)),
  // The far plane: this side and that of the first gap; the pit and the beam behind you; the floor and the ceiling past
  planeWest: box(-W, H.y, -354.5, -W + 0.2, H.y + 5, -347),
  planeSlab: box(-6, H.y, H.two.slab, 0, H.y + 5, H.two.slab + 0.2),
  planePit: box(-3, H.pit.y - 0.3, H.pit.z1 + 1, 3, H.pit.y + 0.02, H.pit.z0 - 1),
  planeBeam: box(-3, H.y + 5, H.two.beam - 0.2, 3, H.y + 9, H.two.beam),
  planeFloor: box(-6.5, H.y - 0.3, -421, -2.5, H.y + 0.02, -417),
  planeCeiling: box(-3, H.y + H.h - 0.2, -450, 3, H.y + H.h, -445),
  // Far: the floor by the lip, the ceiling right over it, the wall behind, high up
  farFloor: box(-5, I.y - 0.3, I.lip + 1.5, -1, I.y + 0.02, I.lip + 5.5),
  farCeiling: box(-5, I.y + I.h - 0.2, I.lip + 1.5, -1, I.y + I.h, I.lip + 5.5),
  /** ...and over there, for REJECTED to put its foot in: four in the floor, one on each side wall. */
  stamps: [[-11, -527], [11, -527], [-11, -543], [11, -543]].map(([x, z]) => box(x - 3, I.farY - 0.3, z - 3, x + 3, I.farY + 0.02, z + 3)),
  stampWalls: [-1, 1].map((s) => box(s * I.w, I.farY, -538, s * (I.w - 0.2), I.farY + 5, -532)),
  farWall: box(-5.5, I.y + 11, I.z0 - 0.2, -0.5, I.y + 20, I.z0),
};

/** The panels on cranes (moved by the sim, drawn by src/render/sorthall.ts). */
export const CRANES = {
  /** Out over the Sort and back: near the first island, then over the second. It faces the first. */
  far: target(box(-7, C.one.y + 1.5, -104.2, -3, C.one.y + 6.5, -104)),
  /** Over the second island, side to side: lined up with the window at one end. It faces the window. */
  side: target(box(-14.5, C.two.y + 9, C.two.z0 - 0.2, -10.5, C.two.y + 14, C.two.z0)),
  /** Down the gallery, past every post. */
  gallery: target(box(G.w - 0.6, G.y + G.high - 2, -299, G.w - 0.4, G.y + G.high + 2, -295)),
};
const movers: MoverSpec[] = [
  { boxes: [CRANES.far], by: v(0, 0, -31), time: 4, wait: 3.4 },
  { boxes: [CRANES.side], by: v(12.5, 0, 0), time: 2.4, wait: 2.4 },
  { boxes: [CRANES.gallery], by: v(0, 0, -40), time: 11, wait: 1.8 },
];

/** The belt's plate, under its ceiling panel. */
export const PLATES: PlateSpec[] = [{ box: box(2.2, E.y, -251.2, 4.6, E.y + 0.05, -248.8), gate: 'gate:belt', cubeOnly: true }];

/** The sorting light, its eyes, and the gate the machines keep. */
export const SORTER: SorterSpec = {
  lights: [
    { id: 'one', from: v(-W + 0.05, F.y + F.high, F.beam), dir: v(1, 0, 0) },
    { id: 'two', from: v(-G.w + 0.05, G.y + G.high, G.beam), dir: v(1, 0, 0) },
  ],
  eyes: [
    { id: 'one', at: v(-2.5, F.y + 6, F.z1 + 0.7), radius: 0.7, gate: 'gate:light' },
    { id: 'two', at: v(-G.w + 0.7, G.y + G.high, -337), radius: 0.8, gate: 'gate:gallery' },
  ],
  guards: [{ gate: 'gate:returns', area: box(-D.w - 2, D.y - 5, D.z1, D.w + 2, D.y + D.h, D.z0) }],
};

/** The way through the Sort's end wall and round its doorways: a wall across the whole of it, minus a doorway's 14 m. */
const hallEnd = (z: number, y: number, h: number): Block[] => [
  block('wall', box(-C.half - 1, C.floor, z - 1, -W, C.top, z)),
  block('wall', box(W, C.floor, z - 1, C.half + 1, C.top, z)),
  block('wall', box(-W, y + h, z - 1, W, C.top, z)),
  block('wall', box(-W, C.floor, z - 1, W, y, z)),
];

const blocks: Block[] = [
  // A. Near
  ...room(A.z0, A.z1, A.y, A.h),
  block('wall', box(-W - 1, -1, A.z0, W + 1, A.h + 1, A.z0 + 1)),
  screen(PANELS.tryWest),
  screen(PANELS.tryEast),
  glass(box(-W, 0, A.glassZ - 0.2, W, A.h, A.glassZ + 0.2)),
  screen(PANELS.glassFar),
  ...across(A.z1, A.y, A.h),

  // B. Up
  ...room(B.z0, B.z1, B.y, B.h),
  block('block', box(-W, 0, B.z1, W, B.ledge, B.ledgeZ)),
  screen(PANELS.upFloor),
  screen(PANELS.upWall),
  ...across(B.z1, B.y, B.h, B.ledge),

  // C. The Sort: its walls, a long way apart (its belts and what's on them: src/render/sorthall.ts)
  ...hallEnd(B.z1, 0, B.h),
  block('wall', box(-C.half - 1, C.floor, C.z1 - 1, -C.half, C.top, C.z0)),
  block('wall', box(C.half, C.floor, C.z1 - 1, C.half + 1, C.top, C.z0)),
  block('wall', box(-C.half - 1, C.top, C.z1 - 1, C.half + 1, C.top + 1, C.z0)),
  //    1. The gantry; the deck under it; the panel over your head
  floor(C.z0, C.gantry.lip, C.gantry.y),
  floor(C.deck.z0, C.deck.z1, C.deck.y, -5, 5),
  target(PANELS.flingIn),
  target(PANELS.flingOut),
  //    2. The first island, a panel standing at the end of it (so what's in the viewport on it is what the crane's over)
  floor(C.one.z0, C.one.z1, C.one.y, -9.5, 9.5),
  block('block', box(1.2, C.one.y, -96.3, 6.8, C.one.y + 5.3, -95.8)),
  screen(PANELS.craneIn),
  //    3. The second, the deck a long way under it, the wall past with a window in it
  floor(C.two.z0, C.two.z1, C.two.y, -9.5, 9.5),
  floor(C.deep.z0, C.deep.z1, C.deep.y, -6, 6),
  target(PANELS.deepIn),
  target(PANELS.deepBack),
  block('wall', box(6.6, C.two.y + 10, -136.4, 7.4, C.top, -135.6)),
  //    (Neither of the pit's panels is to be seen from the first island, or going by under it: a hood round the one over your
  //    head, open to the pit; and the second island goes down as far as the pit does)
  block('block', box(5, C.two.y + 7.6, -134.4, 9, C.two.y + 10.2, -134)),
  block('block', box(5, C.two.y + 7.6, -138, 5.4, C.two.y + 10.2, -134.4)),
  block('block', box(8.6, C.two.y + 7.6, -138, 9, C.two.y + 10.2, -134.4)),
  block('wall', box(-9.5, C.deep.y - 1, C.two.z1, 9.5, C.two.y - 1, C.two.z1 + 0.6)),
  block('wall', box(-C.half, C.floor, C.window.z - 1, -C.window.x, C.top, C.window.z)),
  block('wall', box(C.window.x, C.floor, C.window.z - 1, C.half, C.top, C.window.z)),
  block('wall', box(-C.window.x, C.floor, C.window.z - 1, C.window.x, C.window.y0, C.window.z)),
  block('wall', box(-C.window.x, C.window.y1, C.window.z - 1, C.window.x, C.top, C.window.z)),
  floor(C.three.z0, C.z1, C.three.y, -10, 10),
  ...across(C.z1, Y, 12),
  ...hallEnd(C.z1, Y, 12),

  // D. Returns
  floor(D.z0, D.hole.z0, D.y, -D.w, D.w),
  floor(D.hole.z1, D.z1, D.y, -D.w, D.w),
  floor(D.hole.z0, D.hole.z1, D.y, -D.w, -D.hole.x),
  floor(D.hole.z0, D.hole.z1, D.y, D.hole.x, D.w),
  ...shell(D.z0, D.z1, D.y, D.h, D.w, 26),
  block('wall', box(-D.w, D.y + 12, D.z0, D.w, D.y + D.h, D.z0 + 0.99)),
  block('block', box(-D.w, D.y, D.z1, -10, D.y + D.post, D.z1 + 5)),
  block('block', box(9, D.y, D.z1, D.w, D.y + D.post, D.z1 + 5)),
  block('block', box(-8, D.y, -204, -6, D.y + 1.4, -201)),
  block('block', box(6, D.y, -224, 8, D.y + 1.4, -221)),
  //    (somewhere to stand by the way in, while you see what's what: the posts can see the rest of it)
  block('block', box(2.4, D.y, -196.2, 7.6, D.y + 3.2, -195.4)),
  target(PANELS.holeOver),
  ...PANELS.floors.map(target),
  ...PANELS.walls.map(screen),
  ...across(D.z1, D.y, D.h, D.y, 'gate:returns', D.w),

  // E. The belt: your side's floor; the lane's belt, then the slot with its panel across; glass between
  floor(E.z0, E.z1, E.y, E.glassX, W),
  ...shell(E.z0, E.z1, E.y, E.h),
  block('floor', box(-W, E.y - 1, E.beltEnd, E.glassX, E.y, E.z0), { belt: { x: 0, z: -BELT_SPEED } }),
  //    The slot it drops down at the end (a cube down it is lost, and comes back to the belt's start), its far side a
  //    lip a metre up with the panel in its face, flush
  block('block', box(-W, E.y - 6, E.z1, E.glassX, E.y + 1, E.panelFace - 0.2)),
  block('block', box(-W, E.y - 6, E.panelFace - 0.2, -6.4, E.y + 1, E.panelFace)),
  block('block', box(-2.4, E.y - 6, E.panelFace - 0.2, E.glassX, E.y + 1, E.panelFace)),
  block('block', box(-6.4, E.y - 6, E.panelFace - 0.2, -2.4, E.y - 1.2, E.panelFace)),
  //    (...and its near side, a long way down: you could see the panel from under the floor, falling down Returns' hole)
  block('block', box(-W, E.y - 10, E.beltEnd, E.glassX, E.y - 1, E.beltEnd + 0.4)),
  ...[-W - 0.4, E.glassX].map((x) => block('block', box(x, E.y - 10, E.z1, x + 0.4, E.y - 1, E.beltEnd + 0.4))),
  screen(PANELS.beltEnd),
  glass(box(E.glassX, E.y, E.z1, E.glassX + 0.4, E.y + E.h, E.z0)),
  screen(PANELS.beltCeiling),
  ...across(E.z1, E.y, E.h, E.y, 'gate:belt'),

  // F. Sorting light
  ...room(F.z0, F.z1, F.y, F.h),
  screen(PANELS.lightIn),
  screen(PANELS.lightOut),
  ...across(F.z1, F.y, F.h, F.y, 'gate:light'),

  // G. The gallery: the posts down the far side, cover down yours
  ...room(G.z0, G.z1, G.y, G.h, G.w),
  block('wall', box(-G.w, G.y, G.z0, -W, G.y + G.h, G.z0 + 0.99)),
  block('wall', box(W, G.y, G.z0, G.w, G.y + G.h, G.z0 + 0.99)),
  block('wall', box(-W, G.y + F.h, G.z0, W, G.y + G.h, G.z0 + 0.99)),
  target(PANELS.galleryIn),
  ...PANELS.galleryFloor.map(target),
  ...G.posts.map((z) => block('block', box(-12.5, G.y, z - 1.5, -8.5, G.y + G.high - 0.7, z + 1.5))),
  ...[-306, -321, -335].map((z) => block('block', box(-1, G.y, z - 1.8, 0, G.y + 2, z + 1.8))),
  ...across(G.z1, G.y, G.h, G.y, 'gate:gallery', G.w),

  // H. The far plane
  ...shell(H.z0, H.z1, H.y, H.h, W, 26),
  floor(H.z0, H.one, H.y),
  screen(PANELS.planeWest),
  floor(H.two.z0, H.two.z1, H.y),
  block('block', box(-6.3, H.y, H.two.slab - 0.5, 0.3, H.y + 5.3, H.two.slab)),
  screen(PANELS.planeSlab),
  block('block', box(-W, H.y + 4.6, H.two.beam, W, H.y + H.h, H.two.beam + 0.8)),
  target(PANELS.planeBeam),
  floor(H.pit.z0, H.pit.z1, H.pit.y, -4, 4),
  target(PANELS.planePit),
  floor(H.three.z0, H.three.z1, H.y),
  target(PANELS.planeFloor),
  floor(H.four, H.z1, H.y),
  target(PANELS.planeCeiling),
  ...across(H.z1, H.y, H.h),

  // I. Far
  floor(I.z0, I.lip, I.y, -10, 10),
  ...shell(I.z0, I.z1, I.farY, I.y + I.h - I.farY, I.w, 20),
  block('wall', box(-I.w, I.farY, I.z0, -W, I.y + I.h, I.z0 + 0.99)),
  block('wall', box(W, I.farY, I.z0, I.w, I.y + I.h, I.z0 + 0.99)),
  block('wall', box(-W, I.y + H.h, I.z0, W, I.y + I.h, I.z0 + 0.99)),
  target(PANELS.farFloor),
  target(PANELS.farCeiling),
  target(PANELS.farWall),
  ...PANELS.stamps.map(screen),
  ...PANELS.stampWalls.map(screen),
  floor(I.far, I.z1, I.farY, -I.w, I.w),
  ...across(I.z1, I.farY, I.y + I.h - I.farY, I.farY, undefined, I.w),

  // The way into DEPTH's hall
  block('floor', box(DOOR.x0 - 1, HALL.y - 1, HALL.z0, DOOR.x1 + 1, HALL.y, I.z1 - 1)),
  block('wall', box(DOOR.x0 - 1, HALL.y, HALL.z0, DOOR.x0, HALL.y + 4, I.z1 - 1)),
  block('wall', box(DOOR.x1, HALL.y, HALL.z0, DOOR.x1 + 1, HALL.y + 4, I.z1 - 1)),
  block('wall', box(DOOR.x0 - 1, HALL.y + 3, HALL.z0, DOOR.x1 + 1, HALL.y + 4, I.z1 - 1)),

  // DEPTH's hall: floor, walls, ceiling (steel but for its panels); its tower (drawn by its own render)
  block('floor', box(HALL.x0, HALL.y - 1, HALL.z1, HALL.x1, HALL.y, HALL.z0)),
  block('wall', box(HALL.x0 - 1, HALL.y - 1, HALL.z1 - 1, HALL.x0, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(HALL.x1, HALL.y - 1, HALL.z1 - 1, HALL.x1 + 1, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(HALL.x0, HALL.y - 1, HALL.z1 - 1, HALL.x1, HALL.y + HALL.h + 1, HALL.z1)),
  block('wall', box(HALL.x0, HALL.y - 1, HALL.z0, DOOR.x0, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(DOOR.x1, HALL.y - 1, HALL.z0, HALL.x1, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(DOOR.x0, HALL.y + 3, HALL.z0, DOOR.x1, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  block('wall', box(HALL.x0 - 1, HALL.y + HALL.h, HALL.z1 - 1, HALL.x1 + 1, HALL.y + HALL.h + 1, HALL.z0 + 1)),
  ...CEILING_TILES.map(screen),
  ...HALL_FLOOR.map(target),
  ...HALL_OVER.map(target),
  ...HALL_WALLS.map(screen),
  block('block', box(DEPTH_POS.x - DEPTH.half, HALL.y, DEPTH_POS.z - DEPTH.half, DEPTH_POS.x + DEPTH.half, HALL.y + DEPTH.height, DEPTH_POS.z + DEPTH.half), { unseen: true, group: 'depthTower' }),
];
/** How the Works sees it all, a depth map: pale by the door, blacker the further in (in ten steps). */
const depthTone = (z: number, floor: boolean): string => {
  const k = Math.round(Math.min(1, Math.max(0, -z / 560)) * 10) / 10, at = Math.pow(1 - k, 1.35), of = (near: number, far: number) => Math.round((far + (near - far) * at) * (floor ? 0.86 : 1));
  return `#${[of(226, 26), of(231, 30), of(238, 38)].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
};
// The Works' finish: panelled walls, diamond-plate floors, the gates in hazard stripes (screens and glass as they are)
for (const b of blocks) {
  if (b.screen || b.glass || b.unseen || b.kind === 'platform' || b.look) continue;
  b.look = b.group?.startsWith('gate:') ? 'hazard' : b.kind === 'floor' ? 'plate' : 'lab';
  if (b.look !== 'hazard') b.tone = depthTone((b.min.z + b.max.z) / 2, b.kind === 'floor');
}

/** For the dressing (src/render/works.ts, sorthall.ts): the rooms, the doorways (the wall's z, the doorway's floor). */
export const WORKS = {
  rooms: [
    { n: 0, ...A, w: W },
    { n: 1, ...B, w: W },
    { n: 3, ...D },
    { n: 4, ...E, w: W },
    { n: 5, ...F, w: W },
    { n: 6, ...G },
    { n: 7, z0: H.z0, z1: H.z1, y: H.y, h: H.h, w: W },
  ],
  doors: [
    { n: 1, z: A.z1, dy: A.y },
    { n: 2, z: B.z1, dy: B.ledge },
    { n: 3, z: C.z1, dy: Y },
    { n: 4, z: D.z1, dy: D.y },
    { n: 5, z: E.z1, dy: E.y },
    { n: 6, z: F.z1, dy: F.y },
    { n: 7, z: G.z1, dy: G.y },
    { n: 8, z: H.z1, dy: H.y },
    { n: 9, z: I.z1, dy: I.farY },
  ],
  door: DOOR,
  /** Returns: a lamp over its door for each machine; arrows from the panel in the ceiling down to the hole. */
  returns: { gate: 'gate:returns', z: D.z1, dy: D.y, of: 8, over: PANELS.holeOver, down: D.y },
  /** The Sort (src/render/sorthall.ts): its size, what you stand on in it, the flights over it (and over the far dark). */
  sort: {
    hall: { z0: C.z0, z1: C.z1, half: C.half, floor: C.floor, top: C.top },
    mouth: { x: (E.glassX - W) / 2, y: E.y, z: E.z0, wide: 3.6, high: 1.9 },
    walls: [[C.window.z, C.window.z - 1]] as [number, number][],
    decks: [
      floor(C.z0, C.gantry.lip, C.gantry.y), floor(C.deck.z0, C.deck.z1, C.deck.y, -5, 5), floor(C.one.z0, C.one.z1, C.one.y, -9.5, 9.5),
      floor(C.two.z0, C.two.z1, C.two.y, -9.5, 9.5), floor(C.deep.z0, C.deep.z1, C.deep.y, -6, 6), floor(C.three.z0, C.z1, C.three.y, -10, 10),
      floor(I.z0, I.lip, I.y, -10, 10), floor(I.far, I.z1, I.farY, -I.w, I.w),
    ],
    /** Lips to mind, lit the same: round the hole in Returns, and every gap on the run. */
    edges: [
      floor(D.hole.z0, D.hole.z1, D.y, -D.hole.x, D.hole.x), floor(H.z0, H.one, H.y), floor(H.two.z0, H.two.z1, H.y), floor(H.pit.z0, H.pit.z1, H.pit.y, -4, 4),
      floor(H.three.z0, H.three.z1, H.y), floor(H.four, H.z1, H.y),
    ],
    /** The crane over the Sort: which mover, over where you walk in, and where it'll put you down. */
    signal: { mover: 0, over: v(4, C.one.y + 5.3, -95.6), land: floor(-131.2, -134.8, C.two.y, -7.2, -2.8) },
    flights: [
      { from: v(0, 15.5, C.z0), to: v(0, 0, C.one.z0 - 6), n: 5, w: 5, h: 5, drop: 13 },
      { from: v(0, C.two.y + 11.5, C.two.z0), to: v(0, 0, C.window.z + 1), n: 5, w: 5, h: 5, drop: 10 },
      { from: v(-3, I.y + 15.5, I.z0), to: v(-3, 0, I.far + 2), n: 7, w: 6, h: 6, drop: 14 },
    ],
  },
  hall: { ...HALL, depth: { x: DEPTH_POS.x, z: DEPTH_POS.z, half: DEPTH.half }, tiles: CEILING_TILES, over: HALL_OVER },
};

const area = (x0: number, x1: number, z0: number, z1: number, y: number): Box => box(x0, y - 1, z1, x1, y + 3, z0);
const trigger = (id: string, ...areas: Box[]): Trigger => ({ id, areas });
const start = (z: number, y: number, x = 3, w = W): Checkpoint => ({ area: area(-w, w, z, z - 4, y), spawn: v(x, y, z - 1.5), yaw: 0 });

const checkpoints: Checkpoint[] = [
  start(B.z0, B.y, 0),
  start(C.z0, C.gantry.y),
  { area: area(-9.5, 9.5, C.one.z0, C.one.z1, C.one.y), spawn: v(0, C.one.y, -86), yaw: 0 },
  { area: area(-9.5, 9.5, C.two.z0, C.two.z1, C.two.y), spawn: v(4, C.two.y, -127), yaw: 0 },
  { area: area(-10, 10, C.three.z0, C.z1, C.three.y), spawn: v(3, C.three.y, -180), yaw: 0 },
  start(D.z0, D.y, 4.7, D.w),
  start(E.z0, E.y),
  start(F.z0, F.y),
  start(G.z0, G.y, 4.7),
  start(H.z0, H.y),
  start(H.two.z0, H.y),
  start(H.three.z0, H.y),
  start(I.z0, I.y),
  { area: area(-I.w, I.w, I.far, I.z1, I.farY), spawn: v(4.7, I.farY, -545), yaw: 0 },
  { area: area(DOOR.x0, DOOR.x1, I.z1 - 1, HALL.z0, HALL.y), spawn: v((DOOR.x0 + DOOR.x1) / 2, HALL.y, HALL.z0 + 1.5), yaw: 0 },
];

const on = (kind: EnemySpawn['kind'], x: number, y: number, z: number): EnemySpawn => ({ kind, pos: v(x, y + (kind === 'drone' ? 4 : kind === 'warden' ? 0.98 : kind === 'rammer' ? 0.85 : 0.65), z) });
const enemies: EnemySpawn[] = [
  // Returns: two gun posts up where a blade can't reach, right at the front of their ledges (any further back and they
  // can't see you to shoot, and there's nothing to send back); the rest come for you
  { ...on('sentry', -13, D.y + D.post, -231.7), sees: 48 },
  { ...on('sentry', 12.5, D.y + D.post, -231.7), sees: 48 },
  on('hopper', -10, D.y, -212),
  on('hopper', 10, D.y, -212),
  on('hopper', 0, D.y, -223),
  on('warden', -4, D.y, -228),
  on('rammer', 9, D.y, -228),
  on('drone', 0, D.y, -221),
  // Sorting light: two that don't look where they're going
  on('hopper', -3, F.y, -281),
  on('hopper', 2, F.y, -284),
  // The gallery's posts, and what's down on the floor
  ...G.posts.map((z) => on('sentry', -10.5, G.y + G.high - 0.7, z)),
  on('hopper', -4, G.y, -314),
  on('hopper', 4, G.y, -324),
  on('warden', 2, G.y, -333),
];

export const MISSION8_DEPTH: Level = {
  name: 'DEPTH OF FIELD',
  theme: {
    skyTop: '#020305',
    skyHorizon: '#0c1016',
    fog: '#10151c',
    fogNear: 40,
    fogFar: 190,
    floor: '#3c434e',
    wall: '#323944',
    platform: '#ff9a3a',
    block: '#4a525e',
    water: '#203040',
    ambient: { sky: '#eef4ff', ground: '#8f97a6', intensity: 2.6 },
  },
  blocks,
  spawn: v(0, 0, 5),
  spawnYaw: 0,
  killY: C.floor - 6,
  checkpoints,
  enemies,
  pickups: [
    { pos: v(5, C.three.y + 0.5, -186), big: true },
    { pos: v(-14, D.y + 0.5, -192), big: false },
    { pos: v(5.5, E.y + 0.5, E.z1 + 2), big: false },
    { pos: v(12, G.y + 0.5, -339), big: true },
    { pos: v(-15, I.farY + 0.5, -546), big: true },
    { pos: v(-15.5, HALL.y + 0.5, HALL.z0 - 18), big: false },
    { pos: v(15.5, HALL.y + 0.5, HALL.z0 - 18), big: false },
  ],
  doors: [{ box: box(DOOR.x0, HALL.y, HALL.z0 + 0.2, DOOR.x1, HALL.y + 3, HALL.z0 + 0.8), axis: 'z' }],
  water: [],
  goal: null,
  boss: { kind: 'depth', pos: DEPTH_POS, arena: CHUTES },
  viewports: true,
  cubes: [CUBE_HOMES.belt, ...CHUTES],
  plates: PLATES,
  sorter: SORTER,
  movers,
  collapse: { start: H.z0 + 5, end: H.z1 + 1, trigger: 'plane', speed: 4 },
  triggers: [
    trigger('glass', area(-W, W, A.z0 - 4, A.glassZ, A.y)),
    trigger('ledge', area(-W, W, B.z0, B.z0 - 4, B.y)),
    trigger('sort', area(-W, W, C.z0, C.z0 - 4, C.gantry.y)),
    trigger('flung', area(-9.5, 9.5, C.one.z0, C.one.z1, C.one.y)),
    trigger('crane', area(-9.5, 9.5, C.two.z0, C.two.z1, C.two.y)),
    trigger('sorted', area(-10, 10, C.three.z0, C.z1, C.three.y)),
    trigger('returns', area(-D.w, D.w, D.z0, D.z0 - 4, D.y)),
    trigger('belt', area(E.glassX + 0.4, W, E.z0, E.z0 - 4, E.y)),
    trigger('light', area(-W, W, F.z0, F.z0 - 4, F.y)),
    trigger('gallery', area(-G.w, G.w, G.z0, G.z0 - 4, G.y)),
    trigger('dark', area(-W, W, H.z0, H.z0 - 3, H.y)),
    trigger('plane', area(-W, W, H.z0 - 5, H.z0 - 9, H.y)),
    trigger('planeTwo', area(-W, W, H.two.z0, H.two.z1, H.y)),
    trigger('fall', area(-10, 10, I.z0, I.z0 - 4, I.y)),
    trigger('hall', area(DOOR.x0, DOOR.x1, I.z1 - 1, HALL.z0, HALL.y)),
  ],
  scenery: { seed: 85, skyline: false, mesas: false, birds: 0, debris: 0, wallsFrom: 999 },
};
