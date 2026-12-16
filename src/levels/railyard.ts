// THE RAIL YARD: CONTINUITY (docs/story.md). An old freight yard at sundown, half of it culled away: platforms with
// nothing between them, and the only way across is along the rails (and, out over the worst of it, swinging from
// the Ray Line). Land on a rail from the air and you grind it (src/game/grind.ts): fast, whichever way you were
// going; the slide button kneels you low for a boost; jump off, or fly off its end. In from the south:
//  1. The sidings: a platform, a handrail along its edge that carries on out over the first gap. Ride it over.
//  2. The freight lines: boxcars (a rail along each one's roof), a pair of tracks down the middle, gun posts.
//  3. The cut: a cable down into it that snaps off at a pole, another climbing out the far side. Fly off one,
//     catch the other.
//  4. The coal stage: a rail up onto the gantry (uphill: boost it).
//  5. The water tower: nothing past the gantry's end but a hook of light high up. The Ray Line swings you
//     (src/game/sim.ts: these anchors swing): out over the drop, let go at the top, down onto the tank.
//  6. The switch yard: an overflow pipe down off the tank, then a wide yard of low rails, points and turnouts,
//     a hump to ride over, bumpers, the signal box with a gun on it. Rammers and hoppers between the tracks.
//  7. The bridge: a girder bridge with its deck gone. Its top chords are rails, broken halfway: grind one, fly
//     off the break, swing on the hook over the gap, and catch the far half. Down onto the apron.
//  8. SPLINE's yard: a roundhouse, walled in high, its door shutting behind you. SPLINE lays its own rails in it.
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
const line = (...pts: Vec3[]): Rail => ({ points: pts });

/** The platforms, south to north. */
export const SIDINGS = box(-8, -2, 0, 8, 0, 40);
export const FREIGHT = box(-10, -2, -60, 10, 0, -24);
export const COAL = box(-10, -2, -152, 10, 0, -110);
export const GANTRY = box(2, 5.6, -168, 10, 6.4, -148);
/** The water tower's tank: its top is the landing. */
export const TANK = box(-1, -14, -204, 9, 4, -188);
/** The switch yard, and the apron in front of SPLINE's door. */
export const SWITCH = box(-16, -2, -282, 16, 0, -228);
export const APRON = box(-9, -2, -346, 9, 0, -334);
/** SPLINE's yard: its middle (the turntable), how far it goes; how high its walls; its door. */
export const YARD = { x: 0, z: -372, half: 25, y: 0, wall: 13 };
export const YARD_DOOR = box(-4, 0, YARD.z + YARD.half, 4, 8, YARD.z + YARD.half + 2);

/** The handrail: along the sidings' east edge, out over the first gap. */
export const HANDRAIL = line(v(5, 1, 22), v(5, 1, -2), v(5, 0.6, -14), v(5, 1, -27));
/** The tracks down the freight lines (low: a hop gets you on). */
export const TRACKS = [line(v(-0.7, 0.15, -26), v(-0.7, 0.15, -58)), line(v(0.7, 0.15, -26), v(0.7, 0.15, -58))];
/** Rails along the boxcars' roofs. */
export const ROOF_RAILS = [line(v(-6.5, 3.9, -29), v(-6.5, 3.9, -39)), line(v(6.5, 3.9, -41), v(6.5, 3.9, -51))];
/** Over the cut: down to the snapped pole, then (a jump on) up out the far side. */
export const CABLE_DOWN = line(v(-3, 1.3, -57), v(-3, 0.6, -66), v(-3, -0.6, -76), v(-3, -1.4, -84));
export const CABLE_UP = line(v(-3, -2.2, -89), v(-3, -1.6, -96), v(-3, 0, -104), v(-3, 1.2, -113));
/** Up onto the gantry. */
export const GANTRY_UP = line(v(6, 0.9, -116), v(6, 3.5, -130), v(6, 6.6, -146), v(6, 6.6, -152));
/** The hook over the drop past the gantry (a swing on the Ray Line), and the ones over the bridge's break. */
export const SWING_TOWER = v(5, 15, -181);
export const SWING_BRIDGE = [v(-3, 16.5, -305), v(3, 16.5, -305)];
/** Down off the tank into the switch yard. */
export const OVERFLOW = line(v(4, 4.5, -199), v(4, 3.2, -212), v(4, 1.2, -226), v(4, 0.6, -232));
/** The switch yard's rails: the main line, turnouts off it, the hump. */
export const SWITCH_RAILS = [
  line(v(0, 0.3, -232), v(0, 0.3, -278)),
  line(v(0, 0.3, -238), v(6, 0.3, -250), v(6, 0.3, -276)),
  line(v(6, 0.3, -256), v(12, 0.3, -266), v(12, 0.3, -278)),
  line(v(-2, 0.3, -236), v(-10, 0.3, -246), v(-10, 3.2, -256), v(-10, 3.2, -258), v(-10, 0.3, -268), v(-10, 0.3, -278)),
];
/** Up onto the bridge's top chords (from the switch yard's end), broken in the middle; and off its far end. */
export const CHORD_UP = [
  line(v(-3, 0.4, -266), v(-3, 5.4, -284), v(-3, 5.4, -299)),
  line(v(3, 0.4, -266), v(3, 5.4, -284), v(3, 5.4, -299)),
];
export const CHORD_FAR = [
  line(v(-3, 5.4, -309), v(-3, 5.4, -326), v(-3, 1.4, -336), v(-3, 0.8, -339)),
  line(v(3, 5.4, -309), v(3, 5.4, -326), v(3, 1.4, -336), v(3, 0.8, -339)),
];

const RAILS: Rail[] = [HANDRAIL, ...TRACKS, ...ROOF_RAILS, CABLE_DOWN, CABLE_UP, GANTRY_UP, OVERFLOW, ...SWITCH_RAILS, ...CHORD_UP, ...CHORD_FAR];

const boxcar = (x: number, z: number, alongX = false): Block =>
  block('block', alongX ? box(x - 6, 0, z - 1.5, x + 6, 3.8, z + 1.5) : box(x - 1.5, 0, z - 6, x + 1.5, 3.8, z + 6), { look: 'boxcar' });
const post = (x: number, y0: number, y1: number, z: number, w = 0.4): Block => block('wall', box(x - w, y0, z - w, x + w, y1, z + w), { look: 'girder' });

const Y = YARD, W = Y.wall;
const blocks: Block[] = [
  block('floor', SIDINGS, { look: 'concrete' }),
  block('floor', FREIGHT, { look: 'gravel' }),
  block('floor', COAL, { look: 'gravel' }),
  block('platform', GANTRY, { look: 'girder' }),
  // The gantry's legs
  ...[[2.5, -149], [9.5, -149], [2.5, -167], [9.5, -167]].map(([x, z]) => post(x, 0, 5.6, z)),
  // The handrail's posts (along the sidings: none over the gap), the snapped pole in the cut
  ...[20, 12, 4].map((z) => block('wall', box(5.6, 0, z - 0.15, 5.9, 1, z + 0.15), { look: 'rust' })),
  block('wall', box(-3.4, -14, -85.2, -2.6, -1.6, -84.4), { look: 'rust' }),
  block('wall', box(-3.4, -14, -89.4, -2.6, -3, -88.6), { look: 'rust' }),
  // Freight lines: boxcars (their roofs railed)
  boxcar(-6.5, -34),
  boxcar(6.5, -46),
  boxcar(-6.5, -54),
  // The coal stage: a hopper, a car
  boxcar(-6.5, -124),
  block('block', box(-8, 0, -146, -3, 5, -138), { look: 'rust' }),
  // The water tower: its tank, its legs down into the dark
  block('platform', TANK, { look: 'rust' }),
  ...[[-0.5, -188.5], [8.5, -188.5], [-0.5, -203.5], [8.5, -203.5]].map(([x, z]) => post(x, -30, -14, z, 0.5)),
  // The switch yard: its floor, bumpers at the ends of the lines, the signal box (a gun on its roof), a hut
  block('floor', SWITCH, { look: 'gravel' }),
  ...[[0, -280], [6, -280], [12, -280], [-10, -280]].map(([x, z]) => block('block', box(x - 0.9, 0, z - 0.6, x + 0.9, 1.1, z + 0.6), { look: 'hazard' })),
  block('block', box(-15, 0, -242, -11, 4.5, -236), { look: 'planks' }),
  block('block', box(9, 0, -236, 14, 2.4, -231), { look: 'rust' }),
  // The hump (a bank of earth the rail goes over)
  block('block', box(-11.5, 0, -258, -8.5, 2.9, -256), { look: 'gravel' }),
  block('block', box(-11.5, 0, -256, -8.5, 1.5, -252), { look: 'gravel' }),
  block('block', box(-11.5, 0, -262, -8.5, 1.5, -258), { look: 'gravel' }),
  // The bridge: its piers, the stumps of its deck, the girders under the chords
  ...[-6, 6].flatMap((x) => [post(x, -40, 5, -284, 0.7), post(x, -40, 5, -326, 0.7)]),
  block('block', box(-6, 4.6, -285, 6, 5, -283), { look: 'girder' }),
  block('block', box(-6, 4.6, -327, 6, 5, -325), { look: 'girder' }),
  // The apron in front of SPLINE's yard
  block('floor', APRON, { look: 'concrete' }),
  // SPLINE's yard: the floor, the roundhouse walled in high round it (its door in the south wall)
  block('floor', box(Y.x - Y.half, -2, Y.z - Y.half, Y.x + Y.half, 0, Y.z + Y.half), { look: 'concrete' }),
  block('wall', box(Y.x - Y.half - 2, -2, Y.z - Y.half - 2, Y.x + Y.half + 2, W, Y.z - Y.half), { look: 'boxcar' }),
  block('wall', box(Y.x - Y.half - 2, -2, Y.z - Y.half, Y.x - Y.half, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  block('wall', box(Y.x + Y.half, -2, Y.z - Y.half, Y.x + Y.half + 2, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  block('wall', box(Y.x - Y.half, -2, Y.z + Y.half, -4, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  block('wall', box(4, -2, Y.z + Y.half, Y.x + Y.half, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  block('wall', box(-4, 8, Y.z + Y.half, 4, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  // Its corners: stacks of crates, out of the way of its loops
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => block('block', box(Y.x + sx * 20.5 - 2, 0, Y.z + sz * 20.5 - 2, Y.x + sx * 20.5 + 2, 3, Y.z + sz * 20.5 + 2), { look: 'planks' })),
];

const enemies: EnemySpawn[] = [
  { kind: 'drone', pos: { x: -3, y: 5, z: 10 } },
  { kind: 'sentry', pos: { x: -6.5, y: 4.4, z: -34 } },
  { kind: 'rammer', pos: { x: 4, y: 0.6, z: -38 } },
  { kind: 'hopper', pos: { x: -2, y: 0.5, z: -50 } },
  { kind: 'drone', pos: { x: 0, y: 4, z: -80 } },
  { kind: 'sentry', pos: { x: -6.5, y: 4.4, z: -124 } },
  { kind: 'rammer', pos: { x: 2, y: 0.6, z: -136 } },
  { kind: 'drone', pos: { x: 4, y: 10, z: -160 } },
  // The switch yard
  { kind: 'sentry', pos: { x: -13, y: 5.1, z: -239 } },
  { kind: 'rammer', pos: { x: 3, y: 0.6, z: -246 } },
  { kind: 'rammer', pos: { x: -5, y: 0.6, z: -262 } },
  { kind: 'hopper', pos: { x: 9, y: 0.5, z: -260 } },
  { kind: 'hopper', pos: { x: -6, y: 0.5, z: -272 } },
  { kind: 'drone', pos: { x: 2, y: 6, z: -268 } },
  // Over the bridge, and on the apron
  { kind: 'bomber', pos: { x: 0, y: 11, z: -312 } },
  { kind: 'drone', pos: { x: -4, y: 4, z: -340 } },
];

const checkpoints: Checkpoint[] = [
  { area: null, spawn: { x: 0, y: 0, z: 32 }, yaw: 0 },
  { area: box(-10, -1, -32, 10, 3, -24), spawn: { x: 0, y: 0, z: -28 }, yaw: 0 },
  { area: box(-10, -1, -122, 10, 3, -110), spawn: { x: 0, y: 0, z: -116 }, yaw: 0 },
  { area: box(2, 6, -166, 10, 9, -152), spawn: { x: 6, y: 6.4, z: -160 }, yaw: 0 },
  { area: box(-16, -1, -240, 16, 3, -228), spawn: { x: 2, y: 0, z: -234 }, yaw: 0 },
  { area: APRON, spawn: { x: 0, y: 0, z: -338 }, yaw: 0 },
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
    fogFar: 240,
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
    { pos: { x: 4, y: 4.6, z: -192 }, big: true },
    { pos: { x: -10, y: 4.2, z: -257 }, big: false },
    { pos: { x: 0, y: 6.4, z: -292 }, big: false },
    { pos: { x: 0, y: 0.6, z: -342 }, big: true },
    { pos: { x: -20, y: 3.6, z: -392 }, big: true },
    { pos: { x: 20, y: 3.6, z: -352 }, big: true },
  ],
  doors: [{ box: YARD_DOOR, axis: 'z' }],
  water: [],
  goal: null,
  boss: { kind: 'spline', pos: SPLINE_POS, arena: [] },
  rails: RAILS,
  anchors: [SWING_TOWER, ...SWING_BRIDGE],
  swingAnchors: true,
  triggers: [
    trigger('railStart', box(-8, -1, 24, 8, 4, 34)),
    trigger('railGap', box(-8, -1, 2, 8, 4, 12)),
    trigger('railCut', box(-10, -1, -60, 10, 4, -54)),
    trigger('railCoal', box(-10, -1, -122, 10, 4, -112)),
    trigger('railSwing', box(2, 6, -166, 10, 10, -156)),
    trigger('railSwitch', box(-16, -1, -242, 16, 6, -230)),
    trigger('railBridge', box(-16, -1, -272, 16, 6, -264)),
    trigger('railYard', APRON),
  ],
  props: [],
  // An old freight yard: the town past it, smokestacks, the street a long way down
  scenery: { seed: 5, wallsFrom: 99, skyline: true, mesas: true, birds: 5, stacks: 4, debris: 14, street: { y: -18, colour: '#5a4a48' }, dust: '#ffd8b0' },
};
