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
//  - The terrace, and the walk to VANTAGE's court: a square of pale stone high in the sky, low walls round it,
//    plinths to hide behind. VANTAGE hangs over the middle.
// Built in code from boxes; the bridges' pieces are drawn by src/render/vantage.ts (their blocks are unseen). Lines: VANTAGE in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level } from '../game/level';
import type { LoopSpec, VantageSpec } from '../game/vantage';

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
const STAIR: Box[] = Array.from({ length: STEPS }, (_, i) => box(12 + i * 1.8, -0.5 + (i + 1) * (HIGH_Y / (STEPS + 0.5)) - 0.6, HALL_OUT.z - 2, 13.8 + i * 1.8, (i + 1) * (HIGH_Y / (STEPS + 0.5)), HALL_OUT.z + 2));
export const VANTAGE2: VantageSpec = {
  pad: box(4.5, -0.1, HALL_OUT.z - 1, 6.5, 0, HALL_OUT.z + 1),
  eye: { x: 5.5, y: EYE, z: HALL_OUT.z },
  bridge: STAIR,
  group: 'vbridge2',
  depth: [0.4, 2.2, 0.7, 3.2, 0.5, 1.5, 2.6, 0.6, 1.9, 0.8],
};

/** VANTAGE's court: a square of stone high in the sky, its middle where VANTAGE hangs over. */
export const COURT = { x: 36, z: HALL_OUT.z - 62, half: 26, y: HIGH_Y };
/** The walk from the high platform to the court. */
const WALK = box(33, HIGH_Y - 1, COURT.z + COURT.half, 39, HIGH_Y, HIGH.min.z);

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
  block('floor', WALK, { look: 'marble' }),
  // VANTAGE's court: its floor, low walls round it (but the way in), plinths
  block('floor', box(COURT.x - COURT.half, COURT.y - 2, COURT.z - COURT.half, COURT.x + COURT.half, COURT.y, COURT.z + COURT.half), { look: 'marble' }),
  block('wall', box(COURT.x - COURT.half - 1, COURT.y - 2, COURT.z - COURT.half - 1, COURT.x + COURT.half + 1, COURT.y + 1.2, COURT.z - COURT.half)),
  block('wall', box(COURT.x - COURT.half - 1, COURT.y - 2, COURT.z - COURT.half, COURT.x - COURT.half, COURT.y + 1.2, COURT.z + COURT.half + 1)),
  block('wall', box(COURT.x + COURT.half, COURT.y - 2, COURT.z - COURT.half, COURT.x + COURT.half + 1, COURT.y + 1.2, COURT.z + COURT.half + 1)),
  block('wall', box(COURT.x - COURT.half, COURT.y - 2, COURT.z + COURT.half, WALK.min.x, COURT.y + 1.2, COURT.z + COURT.half + 1)),
  block('wall', box(WALK.max.x, COURT.y - 2, COURT.z + COURT.half, COURT.x + COURT.half, COURT.y + 1.2, COURT.z + COURT.half + 1)),
  ...[[-14, -14], [14, -14], [-14, 14], [14, 14], [0, -20], [0, 20], [-20, 0], [20, 0]].map(([dx, dz]) =>
    block('block', box(COURT.x + dx - 1.2, COURT.y, COURT.z + dz - 1.2, COURT.x + dx + 1.2, COURT.y + 2.2, COURT.z + dz + 1.2)),
  ),
];

const enemies: EnemySpawn[] = [
  { kind: 'drone', pos: { x: 3, y: 4, z: -32 } },
  { kind: 'drone', pos: { x: -3, y: 5, z: -36 } },
  { kind: 'sentry', pos: { x: 38, y: HIGH_Y + 0.6, z: HIGH.min.z + 2 } },
  { kind: 'drone', pos: { x: 20, y: 9, z: HALL_OUT.z - 8 } },
  { kind: 'drone', pos: { x: 26, y: 12, z: HALL_OUT.z + 6 } },
  { kind: 'hopper', pos: { x: 34, y: HIGH_Y + 0.5, z: HALL_OUT.z } },
];

const checkpoints: Checkpoint[] = [
  { area: null, spawn: { x: 0, y: 0, z: 14 }, yaw: 0 },
  { area: box(-6, -1, -40, 6, 3, -26), spawn: { x: 0, y: 0, z: -30 }, yaw: 0 },
  { area: box(HALL.half + 1, -1, LEDGE.min.z, LEDGE.max.x, 3, LEDGE.max.z), spawn: { x: 8, y: 0, z: HALL_OUT.z }, yaw: -Math.PI / 2 },
  { area: box(HIGH.min.x, HIGH_Y - 1, HIGH.min.z, HIGH.max.x, HIGH_Y + 3, HIGH.max.z), spawn: { x: 36, y: HIGH_Y, z: HIGH.min.z + 3 }, yaw: 0 },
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
  checkpoints,
  enemies,
  pickups: [
    { pos: { x: 4, y: 0.5, z: -30 }, big: false },
    { pos: { x: 10, y: 0.5, z: HALL_OUT.z + 4 }, big: true },
    { pos: { x: 40, y: HIGH_Y + 0.5, z: HALL_OUT.z + 6 }, big: true },
    { pos: { x: COURT.x - 20, y: COURT.y + 0.5, z: COURT.z }, big: true },
    { pos: { x: COURT.x + 20, y: COURT.y + 0.5, z: COURT.z }, big: true },
  ],
  doors: [],
  water: [],
  goal: null,
  boss: { kind: 'vantage', pos: VANTAGE_POS, arena: [] },
  vantages: [VANTAGE1, VANTAGE2],
  loops: [LOOP],
  triggers: [
    trigger('vantageGap', box(-6, -1, 6, 6, 4, 12)),
    trigger('vantageHall', box(-HALL.half, -1, HALL_IN.z - 3, HALL.half, 4, HALL_IN.z + 3)),
    trigger('vantageLedge', box(HALL.half + 1, -1, LEDGE.min.z, LEDGE.max.x, 4, LEDGE.max.z)),
    trigger('vantageHigh', box(HIGH.min.x, HIGH_Y - 1, HIGH.min.z, HIGH.max.x, HIGH_Y + 4, HIGH.max.z)),
  ],
  props: [],
  // A pastel sky, and more of its world hanging far off in it
  scenery: { seed: 12, wallsFrom: 99, skyline: false, mesas: false, birds: 4, cubes: 26, debris: 30, dust: '#ffffff' },
};
