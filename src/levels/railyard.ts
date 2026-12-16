// THE RAIL YARD: CONTINUITY (docs/story.md). An old freight yard at sundown, half of it culled away: platforms with
// nothing between them, and the only way across is along the rails. Land on a rail from the air and you grind it
// (src/game/grind.ts): fast, whichever way you were going; jump off, or fly off its end. In from the south:
//  - The sidings: a platform, a handrail along its edge that carries on out over the first gap. Hop on before the
//    edge and ride it over.
//  - The freight lines: boxcars, a pair of tracks down the middle (grind those too), gun posts on the cars.
//  - The cut: a gap too wide for anything, a cable down into it that ends at a snapped pole, and another climbing
//    out the far side. Fly off the first, catch the second.
//  - The coal stage: a rail up onto the gantry (uphill: it slows you, but it gets you there), and a long one down
//    off its end into SPLINE's yard. Or the walkway round, on foot.
//  - SPLINE's yard: the turntable and the roundhouse round it. SPLINE lays its own rails over it.
// Built in code from boxes; the rails are polylines (drawn by src/render/rails.ts). Lines: RAILYARD in
// src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Rail } from '../game/grind';
import type { Block, BlockKind, Checkpoint, Level } from '../game/level';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });
const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
/** A rail along these points, with points put in every metre or so between (so curves read as curves). */
const line = (...pts: Vec3[]): Rail => ({ points: pts });

/** The platforms, south to north. */
export const SIDINGS = box(-8, -2, 0, 8, 0, 40);
export const FREIGHT = box(-10, -2, -60, 10, 0, -24);
export const COAL = box(-10, -2, -152, 10, 0, -110);
export const GANTRY = box(2, 5.6, -168, 10, 6.4, -148);
/** SPLINE's yard: its middle (the turntable), how far it goes. */
export const YARD = { x: 0, z: -198, half: 25, y: 0 };

/** The handrail: along the sidings' east edge, out over the first gap. */
export const HANDRAIL = line(v(5, 1, 22), v(5, 1, -2), v(5, 0.6, -14), v(5, 1, -27));
/** The tracks down the freight lines (low: a hop gets you on). */
export const TRACKS = [line(v(-0.7, 0.15, -26), v(-0.7, 0.15, -58)), line(v(0.7, 0.15, -26), v(0.7, 0.15, -58))];
/** Over the cut: down to the snapped pole, then (a jump on) up out the far side. */
export const CABLE_DOWN = line(v(-3, 1.3, -57), v(-3, 0.6, -66), v(-3, -0.6, -76), v(-3, -1.4, -84));
export const CABLE_UP = line(v(-3, -2.2, -89), v(-3, -1.6, -96), v(-3, 0, -104), v(-3, 1.2, -113));
/** Up onto the gantry, along it, and down off its end into the yard. */
export const GANTRY_UP = line(v(6, 0.9, -116), v(6, 3.5, -130), v(6, 6.6, -146), v(6, 6.6, -152));
export const YARD_DOWN = line(v(6, 7.2, -164), v(6, 5, -170), v(4, 2.2, -176), v(2, 1, -180));

const RAILS: Rail[] = [HANDRAIL, ...TRACKS, CABLE_DOWN, CABLE_UP, GANTRY_UP, YARD_DOWN];

const boxcar = (x: number, z: number, alongX = false): Block =>
  block('block', alongX ? box(x - 6, 0, z - 1.5, x + 6, 3.8, z + 1.5) : box(x - 1.5, 0, z - 6, x + 1.5, 3.8, z + 6), { look: 'boxcar' });

const blocks: Block[] = [
  block('floor', SIDINGS, { look: 'concrete' }),
  block('floor', FREIGHT, { look: 'gravel' }),
  block('floor', COAL, { look: 'gravel' }),
  block('platform', GANTRY, { look: 'girder' }),
  // The gantry's legs
  ...[[2.5, -149], [9.5, -149], [2.5, -167], [9.5, -167]].map(([x, z]) => block('wall', box(x - 0.4, 0, z - 0.4, x + 0.4, 5.6, z + 0.4), { look: 'girder' })),
  // The handrail's posts (along the sidings: none over the gap), the snapped pole in the cut
  ...[20, 12, 4].map((z) => block('wall', box(5.6, 0, z - 0.15, 5.9, 1, z + 0.15), { look: 'rust' })),
  block('wall', box(-3.4, -14, -85.2, -2.6, -1.6, -84.4), { look: 'rust' }),
  block('wall', box(-3.4, -14, -89.4, -2.6, -3, -88.6), { look: 'rust' }),
  // Freight lines: boxcars
  boxcar(-6.5, -34),
  boxcar(6.5, -46),
  boxcar(-6.5, -54),
  // The coal stage: a hopper, some cars
  boxcar(-6.5, -124),
  block('block', box(-8, 0, -146, -3, 5, -138), { look: 'rust' }),
  // The walkway round to the yard (on foot)
  block('floor', box(-6, -2, -173, -1, 0, -152), { look: 'planks' }),
  // SPLINE's yard: the floor, the roundhouse round it (but the way in)
  block('floor', box(YARD.x - YARD.half, -2, YARD.z - YARD.half, YARD.x + YARD.half, 0, YARD.z + YARD.half), { look: 'concrete' }),
  block('wall', box(YARD.x - YARD.half - 2, -2, YARD.z - YARD.half - 2, YARD.x + YARD.half + 2, 9, YARD.z - YARD.half), { look: 'boxcar' }),
  block('wall', box(YARD.x - YARD.half - 2, -2, YARD.z - YARD.half, YARD.x - YARD.half, 9, YARD.z + YARD.half + 2), { look: 'boxcar' }),
  block('wall', box(YARD.x + YARD.half, -2, YARD.z - YARD.half, YARD.x + YARD.half + 2, 9, YARD.z + YARD.half + 2), { look: 'boxcar' }),
  block('wall', box(YARD.x - YARD.half, -2, YARD.z + YARD.half, -7, 9, YARD.z + YARD.half + 2), { look: 'boxcar' }),
  block('wall', box(10, -2, YARD.z + YARD.half, YARD.x + YARD.half, 9, YARD.z + YARD.half + 2), { look: 'boxcar' }),
  // Cars in its corners
  boxcar(-19, -212, true),
  boxcar(19, -184, true),
];

const enemies: EnemySpawn[] = [
  { kind: 'drone', pos: { x: -3, y: 5, z: 10 } },
  { kind: 'sentry', pos: { x: -6.5, y: 4.4, z: -34 } },
  { kind: 'rammer', pos: { x: 4, y: 0.6, z: -38 } },
  { kind: 'hopper', pos: { x: -2, y: 0.5, z: -50 } },
  { kind: 'drone', pos: { x: 0, y: 4, z: -80 } },
  { kind: 'sentry', pos: { x: -6.5, y: 4.4, z: -124 } },
  { kind: 'rammer', pos: { x: 2, y: 0.6, z: -136 } },
  { kind: 'drone', pos: { x: 4, y: 9, z: -158 } },
];

const checkpoints: Checkpoint[] = [
  { area: null, spawn: { x: 0, y: 0, z: 32 }, yaw: 0 },
  { area: box(-10, -1, -32, 10, 3, -24), spawn: { x: 0, y: 0, z: -28 }, yaw: 0 },
  { area: box(-10, -1, -122, 10, 3, -110), spawn: { x: 0, y: 0, z: -116 }, yaw: 0 },
  { area: box(-6, -1, -172, -1, 3, -166), spawn: { x: -3.5, y: 0, z: -168 }, yaw: 0 },
];

const trigger = (id: string, b: Box) => ({ id, areas: [b] });

export const SPLINE_POS: Vec3 = { x: YARD.x, y: YARD.y, z: YARD.z };

export const RAILYARD_LEVEL: Level = {
  name: 'CONTINUITY',
  theme: {
    skyTop: '#3a2a6a',
    skyHorizon: '#ff9a50', // sundown
    fog: '#e08a60',
    fogNear: 60,
    fogFar: 220,
    floor: '#6a6058',
    wall: '#8a5a40',
    platform: '#c8a040',
    block: '#8a4a3a',
    water: '#2aa8c0',
    sun: { colour: '#ffb070', intensity: 2.4, from: [-0.7, 0.35, -0.5] },
  },
  blocks,
  spawn: checkpoints[0].spawn,
  spawnYaw: 0,
  killY: -16,
  checkpoints,
  enemies,
  pickups: [
    { pos: { x: 5, y: 1.8, z: -8 }, big: false },
    { pos: { x: 6.5, y: 4.4, z: -46 }, big: true },
    { pos: { x: -3, y: 1, z: -100 }, big: false },
    { pos: { x: 6, y: 7.2, z: -158 }, big: true },
    { pos: { x: -20, y: 0.5, z: -198 }, big: true },
    { pos: { x: 20, y: 0.5, z: -198 }, big: true },
  ],
  doors: [],
  water: [],
  goal: null,
  boss: { kind: 'spline', pos: SPLINE_POS, arena: [] },
  rails: RAILS,
  triggers: [
    trigger('railStart', box(-8, -1, 24, 8, 4, 34)),
    trigger('railGap', box(-8, -1, 2, 8, 4, 12)),
    trigger('railCut', box(-10, -1, -60, 10, 4, -54)),
    trigger('railCoal', box(-10, -1, -122, 10, 4, -112)),
    trigger('railYard', box(-8, -1, YARD.z + YARD.half - 4, 12, 8, YARD.z + YARD.half + 6)),
  ],
  props: [],
  // An old freight yard: the town past it, smokestacks, girders, the street a long way down
  scenery: { seed: 5, wallsFrom: 99, skyline: true, mesas: true, birds: 5, stacks: 4, debris: 14, street: { y: -18, colour: '#5a4a48' }, dust: '#ffd8b0' },
};
