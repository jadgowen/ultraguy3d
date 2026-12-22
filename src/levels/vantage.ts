// THE IMPOSSIBLE STAGE: POINT OF VIEW (docs/story.md). VANTAGE's world: pale stone hanging in a pastel sky,
// where things are only true from one place. In from the south:
//  - The first gap: too wide to jump, and the bridge over it is in bits, hanging all over the sky, near and far.
//    An eye's painted on the floor: stand on it, look across, and from there the bits line up into a bridge. Then
//    they ARE a bridge (src/game/vantage.ts).
//  - The long hall: it goes on for ever. Walk out of the end of a stretch and you're at its start again (it's
//    drawn ten stretches long so you can't tell). It only lets you through if you don't look where you're going:
//    walk it backwards, and a door opens in its right-hand wall.
//  - The ledge, and the stair: a platform high up across the void, and a stair to it in bits all over the sky.
//    Another eye.
//  - Watched stones: off the platform's far side, stepping stones that are only there while you look at them.
//    Eyes on your feet all the way to an island.
//  - The climb: on the island, another eye; a stair up to a tower, in bits.
//  - Shy stones: off the tower, stepping stones that are only there while you DON'T look at them. Look at the
//    sky, or walk them backwards, to a second island.
//  - The painted door: the island runs on into a gallery, and a wall across its end, ten metres high, no door.
//    Bits of a door frame hang about in the air in front of it. From the eye on the floor, off to one side, they
//    line up into a frame on the wall, and the wall inside it is gone: a doorway.
//  - The crossing: stones again, the two kinds one after the other. Blue (eyes on your feet), a resting stone,
//    pink (eyes on the sky), another resting stone, blue again.
//  - The endless colonnade: a colonnade over the void, east, with the last island just there off its side. It
//    goes on for ever, like the hall; walk it backwards, and a gate opens in its side.
//  - The second half (src/levels/vantage2.ts): the Studio, the Life Class, the endless stair, the glass, the fold.
//  - The halves: from the last island, an eye lines up half a bridge; at its end, on its last slab, another eye lines up
//    the rest.
//  - VANTAGE's court: a square of pale stone high in the sky, low walls round it, plinths to hide behind.
//    VANTAGE hangs over the middle.
// Built in code from boxes; the bridges' pieces are drawn by src/render/vantage.ts (their blocks are unseen). Lines: VANTAGE in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level } from '../game/level';
import type { GazeSpec, LoopSpec, VantageSpec } from '../game/vantage';
import { secondHalf } from './vantage2';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });
const EYE = 1.55;

/** The start, and the landing over the first gap. */
export const START = box(-6, -2, 0, 6, 0, 20);
export const LANDING = box(-6, -2, -40, 6, 0, -24);
/** The first bridge, in place: six slabs over the gap. */
const BRIDGE1: Box[] = Array.from({ length: 6 }, (_, i) => box(-1.5, -0.5, -4 * i, 1.5, 0, -4 * (i + 1)));
export const VANTAGE1: VantageSpec = {
  pad: box(-1, -0.1, 3, 1, 0, 5),
  eye: { x: 0, y: EYE, z: 4 },
  bridge: BRIDGE1,
  group: 'vbridge1',
  depth: [0.35, 2.4, 0.6, 3.6, 0.45, 1.8],
};

/** The long hall: 6 m wide, 6 high; one stretch of it is `PERIOD` long and they're all the same. Drawn from
 *  `HALL.z0` for ten stretches (you're only ever in the first two). */
export const PERIOD = 20;
export const HALL = { half: 3, height: 6, z0: -44, stretches: 11 };
/** It loops here, going north: back a stretch. */
export const LOOP: LoopSpec = { box: box(-HALL.half, -1, HALL.z0 - 2 * PERIOD, HALL.half, HALL.height, HALL.z0), axis: 'z', at: HALL.z0 - 2 * PERIOD, dir: -1, back: PERIOD, door: 'loopDoor' };
/** The way in (a door in its west wall near the start) and the way out (in its east wall, a stretch past the loop). */
export const HALL_IN = { z: HALL.z0 - 6, half: 2 };
export const HALL_OUT = { z: HALL.z0 - 2 * PERIOD - 12, half: 2 };

/** The ledge out of the hall, and the high platform across the void; the stair between, in place. */
export const LEDGE = box(HALL.half, -2, HALL_OUT.z - 6, 12, 0, HALL_OUT.z + 6);
export const HIGH_Y = 12;
export const HIGH = box(30, HIGH_Y - 2, HALL_OUT.z - 10, 42, HIGH_Y, HALL_OUT.z + 8);
const STEPS = 10;
/** A stair in bits: each bit's a short flight, `EACH` steps you walk up, all hanging together. */
const EACH = 3;
const flight = (n: number, x: number, run: number, y0: number, y1: number, z: number): Box[] => {
  const rise = (y1 - y0) / (n * EACH + 1), d = run / EACH;
  return Array.from({ length: n * EACH }, (_, i) => box(x + i * d, y0 + (i + 1) * rise - 0.8, z - 2, x + (i + 1) * d, y0 + (i + 1) * rise, z + 2));
};
const perStep = (depth: number[]): number[] => depth.flatMap((d) => Array<number>(EACH).fill(d));
const STAIR = flight(STEPS, 12, 1.8, 0, HIGH_Y, HALL_OUT.z);
export const VANTAGE2: VantageSpec = {
  pad: box(4.5, -0.1, HALL_OUT.z - 1, 6.5, 0, HALL_OUT.z + 1),
  eye: { x: 5.5, y: EYE, z: HALL_OUT.z },
  bridge: STAIR,
  group: 'vbridge2',
  depth: perStep([0.4, 2.2, 0.7, 3.2, 0.5, 1.5, 2.6, 0.6, 1.9, 0.8]),
};

/** Watched stones off the platform's far side: a row over the void, weaving a little. */
const stoneRow = (n: number, x: number, y: number, z0: number, weave: number): Box[] =>
  Array.from({ length: n }, (_, i) => {
    const z = z0 - 0.3 - i * 2.6, dx = (i % 2 ? 1 : -1) * weave * Math.min(1, i);
    return box(x + dx - 1.4, y - 0.5, z - 2.3, x + dx + 1.4, y, z);
  });
export const WATCHED: GazeSpec = { stones: stoneRow(9, 36, HIGH_Y, HIGH.min.z, 1.1), group: 'watched', shy: false };
/** The island they lead to. */
export const ISLE = box(28, HIGH_Y - 2, -146, 44, HIGH_Y, WATCHED.stones.at(-1)!.min.z);
/** The tower, up east of the island; and the stair to it, in bits. */
export const TOWER_Y = 20;
export const TOWER = box(56, TOWER_Y - 2, -147, 66, TOWER_Y, -133);
const CLIMB = flight(8, ISLE.max.x, 1.6, HIGH_Y, TOWER_Y, -140);
export const VANTAGE3: VantageSpec = {
  pad: box(34, HIGH_Y - 0.1, -141, 36, HIGH_Y, -139),
  eye: { x: 35, y: HIGH_Y + EYE, z: -140 },
  bridge: CLIMB,
  group: 'vbridge3',
  depth: perStep([0.5, 2.6, 0.35, 1.9, 3.1, 0.7, 2.2, 0.45]),
};
/** Shy stones off the tower's far side, to the second island. */
export const SHY: GazeSpec = { stones: stoneRow(8, 61, TOWER_Y, TOWER.min.z, 0.9), group: 'shy', shy: true };
export const ISLE2 = box(54, TOWER_Y - 2, -183, 68, TOWER_Y, SHY.stones.at(-1)!.min.z);
const Y = TOWER_Y;
/** The gallery: the island running on south; the wall across its end (and the doorway in it, shut till the frame
 *  lines up); the frame's pieces, in place; its eye, off to one side; the porch past the door. */
export const GALLERY = box(52, Y - 2, -207, 70, Y, ISLE2.min.z);
export const DOOR_WALL = { z0: -209, z1: GALLERY.min.z, x0: 44, x1: 78, h: 10 };
export const DOORWAY = box(59.5, Y, DOOR_WALL.z0, 62.5, Y + 4, DOOR_WALL.z1);
const FRAME: Box[] = [
  box(58.9, Y, DOOR_WALL.z1, 59.5, Y + 4.6, DOOR_WALL.z1 + 0.4),
  box(62.5, Y, DOOR_WALL.z1, 63.1, Y + 4.6, DOOR_WALL.z1 + 0.4),
  box(59.5, Y + 4, DOOR_WALL.z1, 62.5, Y + 4.6, DOOR_WALL.z1 + 0.4),
];
export const VANTAGE6: VantageSpec = {
  pad: box(65, Y - 0.1, -189, 67, Y, -187),
  eye: { x: 66, y: Y + EYE, z: -188 },
  bridge: FRAME,
  group: 'vframe',
  depth: [0.3, 0.62, 0.18],
  opens: 'vdoor',
};
export const PORCH = box(56, Y - 2, -215, 66, Y, DOOR_WALL.z0);
/** The crossing: blue stones (watched), a resting stone, pink ones (shy) off its other side, another rest, blue. */
const W1 = stoneRow(4, 59, Y, PORCH.min.z, 0.6);
export const REST_A = box(55, Y - 2, W1.at(-1)!.min.z - 4.3, 67, Y, W1.at(-1)!.min.z - 0.3);
const S1 = stoneRow(5, 63, Y, REST_A.min.z, 0.6);
export const REST_B = box(55, Y - 2, S1.at(-1)!.min.z - 4.3, 67, Y, S1.at(-1)!.min.z - 0.3);
const W2 = stoneRow(4, 59, Y, REST_B.min.z, 0.6);
export const CROSS_WATCHED: GazeSpec = { stones: [...W1, ...W2], group: 'xwatched', shy: false };
export const CROSS_SHY: GazeSpec = { stones: S1, group: 'xshy', shy: true };
/** The endless colonnade: east from its west end, `half` either side of its middle; drawn eleven stretches long.
 *  In from the crossing through a gap in its north side; loops where the hall does (two stretches in); out
 *  through a gate in its south side a little past that, shut (a stretch of parapet like the rest) till you're
 *  through. Parapets, columns two a stretch, a roof. */
export const ARCADE = { x0: 55, z: W2.at(-1)!.min.z - 3.3, half: 3, height: 5, parapet: 1.2 };
export const ARCADE_IN = { x: 59, half: 1.6 };
export const ARC_LOOP: LoopSpec = {
  box: box(ARCADE.x0, Y - 1, ARCADE.z - ARCADE.half, ARCADE.x0 + 2 * PERIOD, Y + ARCADE.height, ARCADE.z + ARCADE.half),
  axis: 'x', at: ARCADE.x0 + 2 * PERIOD, dir: 1, back: PERIOD, door: 'arcGate',
};
export const ARCADE_OUT = { x: ARCADE.x0 + 2 * PERIOD + 12, half: 2 };
/** The last island, off the colonnade's gate. */
export const ISLE3 = box(ARCADE_OUT.x - 7, Y - 2, ARCADE.z - ARCADE.half - 20, ARCADE_OUT.x + 7, Y, ARCADE.z - ARCADE.half);
const MX = ARCADE_OUT.x;

/** The second half (src/levels/vantage2.ts): from here to the island before the court. */
export const SECOND = secondHalf(MX, Y, ISLE3.min.z);
export const ISLE4 = SECOND.isle;

/** The halves: from the last island's eye, the first half (five slabs); from the eye on its last slab, the rest. */
const slabs = (z0: number): Box[] => Array.from({ length: 5 }, (_, i) => box(MX - 1.5, TOWER_Y - 0.5, z0 - 4 * i, MX + 1.5, TOWER_Y, z0 - 4 * (i + 1)));
const HALF_A = slabs(ISLE4.min.z), HALF_B = slabs(ISLE4.min.z - 20);
export const VANTAGE4: VantageSpec = {
  pad: box(MX - 1, TOWER_Y - 0.1, ISLE4.min.z + 2, MX + 1, TOWER_Y, ISLE4.min.z + 4),
  eye: { x: MX, y: TOWER_Y + EYE, z: ISLE4.min.z + 3 },
  bridge: HALF_A,
  group: 'vbridge4',
  depth: [0.4, 2.3, 0.65, 3.4, 1.6],
};
export const VANTAGE5: VantageSpec = {
  pad: box(MX - 1, TOWER_Y - 0.1, ISLE4.min.z - 19.5, MX + 1, TOWER_Y, ISLE4.min.z - 17.5),
  eye: { x: MX, y: TOWER_Y + EYE, z: ISLE4.min.z - 18.5 },
  bridge: HALF_B,
  group: 'vbridge5',
  depth: [2.8, 0.45, 1.7, 0.6, 3.6],
};

/** VANTAGE's court: a square of stone high in the sky, its middle where VANTAGE hangs over; in at its south side
 *  off the end of the halves. */
export const COURT = { x: MX, z: ISLE4.min.z - 40 - 26, half: 26, y: TOWER_Y };
const WAY_IN = { x0: MX - 2, x1: MX + 2 };

/** The court's floor, past its rim: in VANTAGE's third act it's in tiles, watched ones, and a shy one everywhere its
 *  eye can fall (it only ever turns by eighths then). */
export const TILE = 5;
const TILES = 9;
export const RIM = COURT.half - (TILE * TILES) / 2;
/** (How high VANTAGE hangs: PENROSE.height.) */
export const HANG = 12;
const EYE_AT = (HANG - EYE) * Math.SQRT2;
export const EYES: Vec3[] = Array.from({ length: 8 }, (_, i) => ({ x: COURT.x + Math.sin((i * Math.PI) / 4) * EYE_AT, y: COURT.y, z: COURT.z + Math.cos((i * Math.PI) / 4) * EYE_AT }));
const tiles: Box[] = Array.from({ length: TILES * TILES }, (_, i) => {
  const x = COURT.x - COURT.half + RIM + (i % TILES) * TILE, z = COURT.z - COURT.half + RIM + Math.floor(i / TILES) * TILE;
  return box(x + 0.12, COURT.y - 0.6, z + 0.12, x + TILE - 0.12, COURT.y, z + TILE - 0.12);
});
const isEyes = (b: Box) => EYES.some((e) => e.x > b.min.x - 0.7 && e.x < b.max.x + 0.7 && e.z > b.min.z - 0.7 && e.z < b.max.z + 0.7);
export const TILES_SHY: GazeSpec = { stones: tiles.filter(isEyes), group: 'courtShy', shy: true, act: 3 };
export const TILES_WATCHED: GazeSpec = { stones: tiles.filter((b) => !isEyes(b)), group: 'courtWatched', shy: false, act: 3 };
/** Everything of the court's that goes when its floor does. */
export const COURT_FLOOR = 'courtFloor';

function arcade(): Block[] {
  const { x0, z, half, height, parapet } = ARCADE;
  const x1 = x0 + HALL.stretches * PERIOD, n = z + half, sth = z - half;
  const out: Block[] = [
    block('floor', box(x0, Y - 2, sth, x1, Y, n), { look: 'marble' }),
    block('wall', box(x0 - 1, Y - 2, sth, x0, Y + height + 0.6, n)),
    block('wall', box(x0, Y, n - 0.5, ARCADE_IN.x - ARCADE_IN.half, Y + parapet, n)),
    block('wall', box(ARCADE_IN.x + ARCADE_IN.half, Y, n - 0.5, x1, Y + parapet, n)),
    block('wall', box(x0, Y, sth, ARCADE_OUT.x - ARCADE_OUT.half, Y + parapet, sth + 0.5)),
    block('wall', box(ARCADE_OUT.x + ARCADE_OUT.half, Y, sth, x1, Y + parapet, sth + 0.5)),
    block('wall', box(ARCADE_OUT.x - ARCADE_OUT.half, Y, sth, ARCADE_OUT.x + ARCADE_OUT.half, Y + parapet, sth + 0.5), { group: ARC_LOOP.door }),
    block('wall', box(x0, Y + height, sth, x1, Y + height + 0.6, n)),
  ];
  // Columns, two a stretch both sides (the same in every one)
  for (let i = 0; i < HALL.stretches * 2; i++) {
    const x = x0 + 5 + i * (PERIOD / 2);
    out.push(block('wall', box(x - 0.4, Y, n - 0.8, x + 0.4, Y + height, n)), block('wall', box(x - 0.4, Y, sth, x + 0.4, Y + height, sth + 0.8)));
  }
  return out;
}

const blocks: Block[] = [
  block('floor', START, { look: 'marble' }),
  block('floor', LANDING, { look: 'marble' }),
  ...BRIDGE1.map((b) => block('platform', b, { unseen: true, group: VANTAGE1.group })),
  // The long hall: floor, walls, ceiling, for ten stretches and more
  block('floor', box(-HALL.half, -1, HALL.z0 - HALL.stretches * PERIOD, HALL.half, 0, HALL.z0), { look: 'marble' }),
  block('wall', box(-HALL.half - 1, -1, HALL.z0 - HALL.stretches * PERIOD, -HALL.half, HALL.height, HALL_IN.z - HALL_IN.half)),
  block('wall', box(-HALL.half - 1, -1, HALL_IN.z + HALL_IN.half, -HALL.half, HALL.height, HALL.z0 + 1)),
  block('wall', box(-HALL.half - 1, 3.5, HALL_IN.z - HALL_IN.half, -HALL.half, HALL.height, HALL_IN.z + HALL_IN.half)),
  block('wall', box(HALL.half, -1, HALL.z0 - HALL.stretches * PERIOD, HALL.half + 1, HALL.height, HALL_OUT.z - HALL_OUT.half)),
  block('wall', box(HALL.half, -1, HALL_OUT.z + HALL_OUT.half, HALL.half + 1, HALL.height, HALL.z0 + 1)),
  block('wall', box(HALL.half, 3.5, HALL_OUT.z - HALL_OUT.half, HALL.half + 1, HALL.height, HALL_OUT.z + HALL_OUT.half)),
  // The way out: shut (a stretch of wall like all the rest) till you've walked the loop backwards
  block('wall', box(HALL.half, -1, HALL_OUT.z - HALL_OUT.half, HALL.half + 1, 3.5, HALL_OUT.z + HALL_OUT.half), { group: 'loopDoor' }),
  block('wall', box(-HALL.half - 1, HALL.height, HALL.z0 - HALL.stretches * PERIOD, HALL.half + 1, HALL.height + 1, HALL.z0 + 1)),
  block('wall', box(-HALL.half - 1, -1, HALL.z0, HALL.half + 1, HALL.height, HALL.z0 + 1)),
  // Pillars down both walls, two a stretch (the same in every one)
  ...Array.from({ length: HALL.stretches * 2 }, (_, i) => {
    const z = HALL.z0 - 5 - i * (PERIOD / 2);
    return [block('wall', box(-HALL.half, -1, z - 0.6, -HALL.half + 0.6, HALL.height, z + 0.6)), block('wall', box(HALL.half - 0.6, -1, z - 0.6, HALL.half, HALL.height, z + 0.6))];
  }).flat(),
  // The way in from the landing: a little porch to the hall's west door
  block('floor', box(-6, -1, HALL_IN.z - 3, -HALL.half - 1, 0, LANDING.min.z), { look: 'marble' }),
  block('floor', LEDGE, { look: 'marble' }),
  ...STAIR.map((b) => block('platform', b, { unseen: true, group: VANTAGE2.group })),
  block('floor', HIGH, { look: 'marble' }),
  ...WATCHED.stones.map((b, i) => block('platform', b, { unseen: true, group: `${WATCHED.group}${i}` })),
  block('floor', ISLE, { look: 'marble' }),
  ...CLIMB.map((b) => block('platform', b, { unseen: true, group: VANTAGE3.group })),
  block('floor', TOWER, { look: 'marble' }),
  // The tower's body, down into the haze
  block('wall', box(57, -20, -146, 65, TOWER_Y - 2, -134)),
  ...SHY.stones.map((b, i) => block('platform', b, { unseen: true, group: `${SHY.group}${i}` })),
  block('floor', ISLE2, { look: 'marble' }),
  // The gallery, its wall (the doorway in it shut), the frame's pieces, the porch past it
  block('floor', GALLERY, { look: 'marble' }),
  block('wall', box(DOOR_WALL.x0, Y - 2, DOOR_WALL.z0, DOORWAY.min.x, Y + DOOR_WALL.h, DOOR_WALL.z1)),
  block('wall', box(DOORWAY.max.x, Y - 2, DOOR_WALL.z0, DOOR_WALL.x1, Y + DOOR_WALL.h, DOOR_WALL.z1)),
  block('wall', box(DOORWAY.min.x, DOORWAY.max.y, DOOR_WALL.z0, DOORWAY.max.x, Y + DOOR_WALL.h, DOOR_WALL.z1)),
  block('floor', box(DOORWAY.min.x, Y - 2, DOOR_WALL.z0, DOORWAY.max.x, Y, DOOR_WALL.z1), { look: 'marble' }),
  block('wall', DOORWAY, { group: 'vdoor' }),
  ...FRAME.map((b) => block('platform', b, { unseen: true, group: VANTAGE6.group })),
  block('floor', PORCH, { look: 'marble' }),
  // The crossing
  ...CROSS_WATCHED.stones.map((b, i) => block('platform', b, { unseen: true, group: `${CROSS_WATCHED.group}${i}` })),
  ...CROSS_SHY.stones.map((b, i) => block('platform', b, { unseen: true, group: `${CROSS_SHY.group}${i}` })),
  block('floor', REST_A, { look: 'marble' }),
  block('floor', REST_B, { look: 'marble' }),
  // The endless colonnade: its floor, its parapets (the way in, the gate), its columns, its roof, its west end
  ...arcade(),
  block('floor', ISLE3, { look: 'marble' }),
  ...SECOND.blocks,
  ...HALF_A.map((b) => block('platform', b, { unseen: true, group: VANTAGE4.group })),
  ...HALF_B.map((b) => block('platform', b, { unseen: true, group: VANTAGE5.group })),
  // VANTAGE's court: its floor, low walls round it (but the way in), plinths
  block('floor', box(COURT.x - COURT.half + RIM, COURT.y - 2, COURT.z - COURT.half + RIM, COURT.x + COURT.half - RIM, COURT.y, COURT.z + COURT.half - RIM), { look: 'marble', group: COURT_FLOOR }),
  block('floor', box(COURT.x - COURT.half, COURT.y - 2, COURT.z - COURT.half, COURT.x + COURT.half, COURT.y, COURT.z - COURT.half + RIM), { look: 'marble' }),
  block('floor', box(COURT.x - COURT.half, COURT.y - 2, COURT.z + COURT.half - RIM, COURT.x + COURT.half, COURT.y, COURT.z + COURT.half), { look: 'marble' }),
  block('floor', box(COURT.x - COURT.half, COURT.y - 2, COURT.z - COURT.half + RIM, COURT.x - COURT.half + RIM, COURT.y, COURT.z + COURT.half - RIM), { look: 'marble' }),
  block('floor', box(COURT.x + COURT.half - RIM, COURT.y - 2, COURT.z - COURT.half + RIM, COURT.x + COURT.half, COURT.y, COURT.z + COURT.half - RIM), { look: 'marble' }),
  ...[TILES_SHY, TILES_WATCHED].flatMap((g) => g.stones.map((b, i) => block('platform', b, { unseen: true, group: `${g.group}${i}` }))),
  block('wall', box(COURT.x - COURT.half - 1, COURT.y - 2, COURT.z - COURT.half - 1, COURT.x + COURT.half + 1, COURT.y + 1.2, COURT.z - COURT.half)),
  block('wall', box(COURT.x - COURT.half - 1, COURT.y - 2, COURT.z - COURT.half, COURT.x - COURT.half, COURT.y + 1.2, COURT.z + COURT.half + 1)),
  block('wall', box(COURT.x + COURT.half, COURT.y - 2, COURT.z - COURT.half, COURT.x + COURT.half + 1, COURT.y + 1.2, COURT.z + COURT.half + 1)),
  block('wall', box(COURT.x - COURT.half, COURT.y - 2, COURT.z + COURT.half, WAY_IN.x0, COURT.y + 1.2, COURT.z + COURT.half + 1)),
  block('wall', box(WAY_IN.x1, COURT.y - 2, COURT.z + COURT.half, COURT.x + COURT.half, COURT.y + 1.2, COURT.z + COURT.half + 1)),
  ...[[-14, -14], [14, -14], [-14, 14], [14, 14], [0, -20], [0, 20], [-20, 0], [20, 0]].map(([dx, dz]) =>
    block('block', box(COURT.x + dx - 1.2, COURT.y, COURT.z + dz - 1.2, COURT.x + dx + 1.2, COURT.y + 2.2, COURT.z + dz + 1.2), { group: COURT_FLOOR }),
  ),
];

const enemies: EnemySpawn[] = [
  { kind: 'drone', pos: { x: 3, y: 4, z: -32 } },
  { kind: 'drone', pos: { x: -3, y: 5, z: -36 } },
  { kind: 'sentry', pos: { x: 38, y: HIGH_Y + 0.6, z: HIGH.min.z + 2 } },
  { kind: 'drone', pos: { x: 20, y: 9, z: HALL_OUT.z - 8 } },
  { kind: 'drone', pos: { x: 26, y: 12, z: HALL_OUT.z + 6 } },
  { kind: 'hopper', pos: { x: 34, y: HIGH_Y + 0.5, z: HALL_OUT.z } },
  { kind: 'drone', pos: { x: 30, y: HIGH_Y + 3, z: ISLE.min.z + 4 } },
  { kind: 'sentry', pos: { x: 64, y: TOWER_Y + 0.6, z: TOWER.min.z + 3 } },
  { kind: 'drone', pos: { x: 56, y: TOWER_Y + 4, z: ISLE2.max.z - 6 } },
  { kind: 'hopper', pos: { x: 65, y: TOWER_Y + 0.5, z: ISLE2.min.z + 6 } },
  // The gallery: drones about the frame's pieces; a gun post past the door, on the porch
  { kind: 'drone', pos: { x: 56, y: Y + 4, z: -196 } },
  { kind: 'drone', pos: { x: 68, y: Y + 5, z: -200 } },
  { kind: 'sentry', pos: { x: 64.5, y: Y + 0.6, z: PORCH.min.z + 1.5 } },
  // The crossing: drones over the void (no looking at them, mind)
  { kind: 'drone', pos: { x: 52, y: Y + 3, z: REST_A.min.z + 2 } },
  { kind: 'drone', pos: { x: 70, y: Y + 4, z: REST_B.min.z + 2 } },
  // The colonnade, and the last island
  { kind: 'hopper', pos: { x: ARCADE.x0 + 30, y: Y + 0.5, z: ARCADE.z } },
  { kind: 'drone', pos: { x: ISLE3.max.x - 3, y: Y + 4, z: ISLE3.max.z - 8 } },
  ...SECOND.enemies,
];

const checkpoints: Checkpoint[] = [
  { area: null, spawn: { x: 0, y: 0, z: 14 }, yaw: 0 },
  { area: box(-6, -1, -40, 6, 3, -26), spawn: { x: 0, y: 0, z: -30 }, yaw: 0 },
  { area: box(HALL.half + 1, -1, LEDGE.min.z, LEDGE.max.x, 3, LEDGE.max.z), spawn: { x: 8, y: 0, z: HALL_OUT.z }, yaw: -Math.PI / 2 },
  { area: box(HIGH.min.x, HIGH_Y - 1, HIGH.min.z, HIGH.max.x, HIGH_Y + 3, HIGH.max.z), spawn: { x: 36, y: HIGH_Y, z: HIGH.min.z + 3 }, yaw: 0 },
  { area: box(ISLE.min.x, HIGH_Y - 1, ISLE.min.z, ISLE.max.x, HIGH_Y + 3, ISLE.max.z), spawn: { x: 36, y: HIGH_Y, z: ISLE.max.z - 3 }, yaw: 0 },
  { area: box(TOWER.min.x, TOWER_Y - 1, TOWER.min.z, TOWER.max.x, TOWER_Y + 3, TOWER.max.z), spawn: { x: 61, y: TOWER_Y, z: TOWER.max.z - 3 }, yaw: 0 },
  { area: box(ISLE2.min.x, TOWER_Y - 1, ISLE2.min.z, ISLE2.max.x, TOWER_Y + 3, ISLE2.max.z), spawn: { x: 61, y: TOWER_Y, z: ISLE2.max.z - 3 }, yaw: 0 },
  { area: box(PORCH.min.x, Y - 1, PORCH.min.z, PORCH.max.x, Y + 3, PORCH.max.z), spawn: { x: 59, y: Y, z: PORCH.min.z + 1.5 }, yaw: 0 },
  { area: box(REST_A.min.x, Y - 1, REST_A.min.z, REST_A.max.x, Y + 3, REST_A.max.z), spawn: { x: 63, y: Y, z: REST_A.min.z + 1 }, yaw: 0 },
  { area: box(ARCADE.x0, Y - 1, ARCADE.z - ARCADE.half, ARCADE.x0 + 12, Y + 3, ARCADE.z + ARCADE.half), spawn: { x: ARCADE_IN.x, y: Y, z: ARCADE.z }, yaw: -Math.PI / 2 },
  { area: box(ISLE3.min.x, Y - 1, ISLE3.min.z, ISLE3.max.x, Y + 3, ISLE3.max.z), spawn: { x: MX, y: Y, z: ISLE3.max.z - 3 }, yaw: 0 },
  ...SECOND.checkpoints,
];

const trigger = (id: string, b: Box) => ({ id, areas: [b] });

export const VANTAGE_POS: Vec3 = { x: COURT.x, y: COURT.y, z: COURT.z };

export const VANTAGE_LEVEL: Level = {
  name: 'POINT OF VIEW',
  theme: {
    skyTop: '#8aa8e8',
    skyHorizon: '#ffd8d0', // a pastel morning, all the way down
    fog: '#f0d8e0',
    fogNear: 60,
    fogFar: 230,
    floor: '#f0e8dc',
    wall: '#e8d0c0',
    platform: '#f4c8b8',
    block: '#d8c8e8',
    water: '#2aa8c0',
    sun: { colour: '#fff0e0', intensity: 2.4, from: [0.5, 0.8, 0.3] },
  },
  blocks,
  spawn: checkpoints[0].spawn,
  spawnYaw: 0,
  killY: -30,
  fallFar: 26, // (the second half's a long way up: no need to fall all of it)
  checkpoints,
  enemies,
  pickups: [
    { pos: { x: 4, y: 0.5, z: -30 }, big: false },
    { pos: { x: 10, y: 0.5, z: HALL_OUT.z + 4 }, big: true },
    { pos: { x: 40, y: HIGH_Y + 0.5, z: HALL_OUT.z + 6 }, big: true },
    { pos: { x: 31, y: HIGH_Y + 0.5, z: ISLE.min.z + 2 }, big: false },
    { pos: { x: 58, y: TOWER_Y + 0.5, z: TOWER.max.z - 2 }, big: true },
    { pos: { x: 66, y: TOWER_Y + 0.5, z: ISLE2.max.z - 3 }, big: false },
    { pos: { x: 54, y: Y + 0.5, z: -200 }, big: true },
    { pos: { x: 58, y: Y + 0.5, z: REST_A.min.z + 2 }, big: false },
    { pos: { x: 66, y: Y + 0.5, z: REST_B.min.z + 2 }, big: true },
    { pos: { x: ARCADE.x0 + 12, y: Y + 0.5, z: ARCADE.z }, big: false },
    { pos: { x: ISLE3.min.x + 2, y: Y + 0.5, z: ISLE3.max.z - 4 }, big: true },
    ...SECOND.pickups,
    { pos: { x: COURT.x - 24, y: COURT.y + 0.5, z: COURT.z }, big: true },
    { pos: { x: COURT.x + 24, y: COURT.y + 0.5, z: COURT.z }, big: true },
  ],
  doors: [],
  water: [],
  goal: null,
  boss: { kind: 'vantage', pos: VANTAGE_POS, arena: [] },
  vantages: [VANTAGE1, VANTAGE2, VANTAGE3, VANTAGE4, VANTAGE5, VANTAGE6, ...SECOND.vantages],
  illusions: SECOND.illusions,
  gazes: [WATCHED, SHY, CROSS_WATCHED, CROSS_SHY, TILES_SHY, TILES_WATCHED],
  loops: [LOOP, ARC_LOOP],
  triggers: [
    trigger('vantageGap', box(-6, -1, 6, 6, 4, 12)),
    trigger('vantageHall', box(-HALL.half, -1, HALL_IN.z - 3, HALL.half, 4, HALL_IN.z + 3)),
    trigger('vantageLedge', box(HALL.half + 1, -1, LEDGE.min.z, LEDGE.max.x, 4, LEDGE.max.z)),
    trigger('vantageHigh', box(HIGH.min.x, HIGH_Y - 1, HIGH.min.z, HIGH.max.x, HIGH_Y + 4, HIGH.max.z)),
    trigger('vantageIsle', box(ISLE.min.x, HIGH_Y - 1, ISLE.min.z, ISLE.max.x, HIGH_Y + 4, ISLE.max.z)),
    trigger('vantageTower', box(TOWER.min.x, TOWER_Y - 1, TOWER.min.z, TOWER.max.x, TOWER_Y + 4, TOWER.max.z)),
    trigger('vantageIsle2', box(ISLE2.min.x, TOWER_Y - 1, ISLE2.min.z, ISLE2.max.x, TOWER_Y + 4, ISLE2.max.z)),
    trigger('vantageCrossing', box(PORCH.min.x, Y - 1, PORCH.min.z, PORCH.max.x, Y + 4, PORCH.max.z)),
    trigger('vantageRest', box(REST_A.min.x, Y - 1, REST_A.min.z, REST_A.max.x, Y + 4, REST_A.max.z)),
    trigger('vantageRest2', box(REST_B.min.x, Y - 1, REST_B.min.z, REST_B.max.x, Y + 4, REST_B.max.z)),
    trigger('vantageArcade', box(ARCADE.x0, Y - 1, ARCADE.z - ARCADE.half, ARCADE.x0 + 10, Y + 4, ARCADE.z + ARCADE.half)),
    trigger('vantageIsle3', box(ISLE3.min.x, Y - 1, ISLE3.min.z, ISLE3.max.x, Y + 4, ISLE3.max.z)),
    ...SECOND.triggers,
  ],
  props: [],
  // A pastel sky, and the rest of its world round about, all of it the wrong way up from here: towers up out of
  // a sea of cloud and hung upside down over it, arches, stairs up walls (src/render/escher.ts); bits adrift
  scenery: { seed: 12, wallsFrom: 99, skyline: false, mesas: false, birds: 4, cubes: 26, debris: 30, dust: '#ffffff', escher: { clouds: -45, near: 20, far: 150 } },
};
