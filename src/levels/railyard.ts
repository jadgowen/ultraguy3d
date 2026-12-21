// THE RAIL YARD: CONTINUITY (docs/story.md). An old freight yard at sundown, up on a viaduct over the town, half of
// it culled away: platforms with nothing between them, and the only way across is along the rails (and, out over
// the worst of it, swinging from the Ray Line). Land on a rail from the air and you grind it (src/game/grind.ts):
// fast, whichever way you were going; the slide button kneels you low for a boost; jump off, or fly off its end.
// In from the south:
//  1. The sidings: a platform, a handrail along its edge that carries on out over the first gap. Ride it over.
//  2. The freight lines: boxcars (a rail along each one's roof), a pair of tracks down the middle, gun posts.
//  3. The cut: a cable down into it that snaps off at a pole, another climbing out the far side. Fly off one,
//     catch the other.
//  4. The wires: the substation, and past it no deck at all, only the overhead line on its masts. Up the stay
//     onto one wire; both wires are snapped, in different places, so hop across to the other before yours ends,
//     and back again.
//  5. The coal stage: a rail up onto the gantry (uphill: boost it).
//  6. The water tower: nothing past the gantry's end but a hook of light high up. The Ray Line swings you
//     (src/game/sim.ts: these anchors swing): out over the drop, let go at the top, down onto the tank.
//  7. The cranes: the overflow pipe across to a deck of stacked containers, and past it a gantry crane over the
//     drop, two hooks under its boom: swing from the first onto a stack under its middle, from the second on.
//  8. The switch yard: a wide yard of low rails, points and turnouts, a hump to ride over, bumpers, the signal
//     box with a gun on it. Rammers and hoppers between the tracks.
//  9. The bridge: a girder bridge with its deck gone. Its top chords are rails, broken halfway: grind one, fly
//     off the break, swing on the hook over the gap, and catch the far half. Down onto the bridge's end.
// 10. The coaling tower: out of the gap past the bridge, a rail spiralling up round it twice (uphill: boost),
//     then the coal chute off the top, down onto the apron in front of SPLINE's door.
// 11. SPLINE's yard: a roundhouse, walled in high, its door shutting behind you. SPLINE lays its own rails in it.
// Built in code from boxes; the rails are polylines (drawn by src/render/rails.ts). Everything past the wires is
// moved on by WIRES_LEN, past the cranes by CRANES_LEN too, past the tower by TOWER_LEN too (sh(), below). Round
// it, the culled viaduct (src/render/viaduct.ts). Lines: RAILYARD in src/story/script.ts.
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

/** A copy of it (boxes, points, rails, spawns: anything with a z in it, all the way down), `d` further on. */
function sh<T>(d: number, o: T): T {
  if (Array.isArray(o)) return o.map((k) => sh(d, k)) as T;
  if (o && typeof o === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(o)) out[k] = k === 'z' && typeof val === 'number' ? val + d : sh(d, val);
    return out as T;
  }
  return o;
}

/** How much longer each new stretch made the way (how far on everything past it moved). */
export const WIRES_LEN = -78;
export const CRANES_LEN = -62;
const ON1 = WIRES_LEN, ON2 = ON1 + CRANES_LEN;

// ---- The sidings, the freight lines, the cut --------------------------------------------------------------------

/** The platforms, south to north. */
export const SIDINGS = box(-8, -2, 0, 8, 0, 40);
export const FREIGHT = box(-10, -2, -60, 10, 0, -24);

/** The handrail: along the sidings' east edge, out over the first gap. */
export const HANDRAIL = line(v(5, 1, 22), v(5, 1, -2), v(5, 0.6, -14), v(5, 1, -27));
/** The tracks down the freight lines (low: a hop gets you on). */
export const TRACKS = [line(v(-0.7, 0.15, -26), v(-0.7, 0.15, -58)), line(v(0.7, 0.15, -26), v(0.7, 0.15, -58))];
/** Rails along the boxcars' roofs. */
export const ROOF_RAILS = [line(v(-6.5, 3.9, -29), v(-6.5, 3.9, -39)), line(v(6.5, 3.9, -41), v(6.5, 3.9, -51))];
/** Over the cut: down to the snapped pole, then (a jump on) up out the far side, onto the substation. */
export const CABLE_DOWN = line(v(-3, 1.3, -57), v(-3, 0.6, -66), v(-3, -0.6, -76), v(-3, -1.4, -84));
export const CABLE_UP = line(v(-3, -2.2, -89), v(-3, -1.6, -96), v(-3, 0, -104), v(-3, 1.2, -113));

// ---- The wires (new) --------------------------------------------------------------------------------------------

/** The substation, where the deck ends: past it, only the overhead line. */
export const SUBSTATION = box(-10, -2, -124, 10, 0, -110);
/** The overhead line's masts (z), both sides of it, a beam across the top of each. */
export const MASTS = [-128, -140, -152, -164, -176];
/** The west wire: up its stay off the substation, then along, snapped at -146 (over nothing). */
export const WIRE_W = line(v(-1.5, 0.9, -116), v(-1.5, 6.6, -128), v(-1.5, 6.2, -134), v(-1.5, 6.6, -140), v(-1.5, 6.4, -146));
/** The east wire: from beside the west one's last span to its own snap at -164. */
export const WIRE_E = line(v(1.5, 6.4, -134), v(1.5, 6.6, -140), v(1.5, 6.2, -146), v(1.5, 6.6, -152), v(1.5, 6.2, -158), v(1.5, 6.4, -164));
/** The west wire again past its snap, and its dropper down onto the coal stage. */
export const WIRE_W2 = line(v(-1.5, 6.4, -158), v(-1.5, 6.6, -164), v(-1.5, 6.2, -170), v(-1.5, 6.6, -176), v(-1.5, 3.6, -184), v(-1.5, 0.9, -192));
export const WIRES = [WIRE_W, WIRE_E, WIRE_W2];

// ---- The coal stage, the gantry, the water tower (moved on by ON1) ----------------------------------------------

export const COAL = sh(ON1, box(-10, -2, -152, 10, 0, -110));
export const GANTRY = sh(ON1, box(2, 5.6, -168, 10, 6.4, -148));
/** The water tower's tank: its top is the landing. */
export const TANK = sh(ON1, box(-1, -14, -204, 9, 4, -188));
/** Up onto the gantry. */
export const GANTRY_UP = sh(ON1, line(v(6, 0.9, -116), v(6, 3.5, -130), v(6, 6.6, -146), v(6, 6.6, -152)));
/** The hook over the drop past the gantry (a swing on the Ray Line). */
export const SWING_TOWER = sh(ON1, v(5, 15, -181));

// ---- The cranes (new) -------------------------------------------------------------------------------------------

/** Across from the tank to the deck of stacked containers: the overflow pipe. */
export const OVERFLOW = line(v(4, 4.5, TANK.min.z + 5), v(4, 4.4, -290), v(4, 4.5, -304));
/** The container deck (its top as high as the tank's), the stack under the crane's middle, and the crane's hooks. */
export const STACKS = box(-8, -14, -316, 8, 4, -300);
export const ISLAND = box(-6, -14, -348, 6, 1.6, -336);
export const SWING_CRANE = [v(0, 12.6, -329), v(0, 10.2, -361)];
/** The crane: its legs (x, z) and its boom (how high). */
const CRANE = { legs: [-7.5, 7.5], at: [-322, -366], boom: 17 };

// ---- The switch yard, the bridge (moved on by ON2) --------------------------------------------------------------

export const SWITCH = sh(ON2, box(-16, -2, -282, 16, 0, -228));
/** Where the bridge comes down (what was the apron before the tower; longer, for coming off the chords fast). */
export const BRIDGE_END = sh(ON2, box(-9, -2, -356, 9, 0, -334));
/** The hooks over the bridge's break. */
export const SWING_BRIDGE = sh(ON2, [v(-3, 16.5, -305), v(3, 16.5, -305)]);
/** The switch yard's rails: the main line, turnouts off it, the hump. */
export const SWITCH_RAILS = sh(ON2, [
  line(v(0, 0.3, -232), v(0, 0.3, -278)),
  line(v(0, 0.3, -238), v(6, 0.3, -250), v(6, 0.3, -276)),
  line(v(6, 0.3, -256), v(12, 0.3, -266), v(12, 0.3, -278)),
  line(v(-2, 0.3, -236), v(-10, 0.3, -246), v(-10, 3.2, -256), v(-10, 3.2, -258), v(-10, 0.3, -268), v(-10, 0.3, -278)),
]);
/** Up onto the bridge's top chords (from the switch yard's end), broken in the middle; and off its far end. */
export const CHORD_UP = sh(ON2, [
  line(v(-3, 0.4, -266), v(-3, 5.4, -284), v(-3, 5.4, -299)),
  line(v(3, 0.4, -266), v(3, 5.4, -284), v(3, 5.4, -299)),
]);
export const CHORD_FAR = sh(ON2, [
  line(v(-3, 5.4, -309), v(-3, 5.4, -326), v(-3, 1.4, -336), v(-3, 0.8, -339)),
  line(v(3, 5.4, -309), v(3, 5.4, -326), v(3, 1.4, -336), v(3, 0.8, -339)),
]);

// ---- The coaling tower (new) ------------------------------------------------------------------------------------

/** The coaling tower: its middle, how far out round it the spiral runs, how high it climbs (from, to), how many times round. */
export const TOWER = { x: 0, z: BRIDGE_END.min.z - 14, half: 3.5, top: 13, r: 6, from: 1.4, to: 14.4, turns: 2 };
/** Which of the rail's points is the spiral's top, where the chute starts. */
export const CHUTE_FROM = 1 + 24 * TOWER.turns;
/**
 * One rail: off the bridge's end alongside the tower, round and round it, up (uphill: boost), and off the top of it
 * straight down the coal chute onto the apron (one rail, so going fast over the top doesn't throw you off).
 */
export const SPIRAL: Rail = (() => {
  const T = TOWER, pts: Vec3[] = [v(T.x - T.r, 0.9, BRIDGE_END.max.z - 6)];
  const n = 24 * T.turns, all = 2 * Math.PI * T.turns;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * all;
    pts.push(v(T.x - T.r * Math.cos(t), T.from + ((T.to - T.from) * i) / n, T.z - T.r * Math.sin(t)));
  }
  pts.push(v(T.x - T.r + 0.2, T.to - 0.5, T.z - 4), v(-3.5, 7.5, T.z - 16), v(0, 2, T.z - 24), v(0, 0.9, T.z - 28));
  return { points: pts };
})();

// ---- SPLINE's yard (moved on by ON3) ----------------------------------------------------------------------------

/** The apron in front of SPLINE's door (where the chute comes down). */
export const APRON = box(-9, -2, TOWER.z - 46, 9, 0, TOWER.z - 24);
/** SPLINE's yard: its middle (the turntable), how far it goes; how high its walls; its door (just past the apron). */
export const YARD = { x: 0, z: APRON.min.z - 26, half: 25, y: 0, wall: 13 };
export const TOWER_LEN = YARD.z - -372 - ON2;
const ON3 = ON2 + TOWER_LEN;
export const YARD_DOOR = box(-4, 0, YARD.z + YARD.half, 4, 8, YARD.z + YARD.half + 2);

const RAILS: Rail[] = [
  HANDRAIL, ...TRACKS, ...ROOF_RAILS, CABLE_DOWN, CABLE_UP,
  ...WIRES,
  GANTRY_UP,
  OVERFLOW,
  ...SWITCH_RAILS, ...CHORD_UP, ...CHORD_FAR,
  SPIRAL,
];

const boxcar = (x: number, z: number, alongX = false): Block =>
  block('block', alongX ? box(x - 6, 0, z - 1.5, x + 6, 3.8, z + 1.5) : box(x - 1.5, 0, z - 6, x + 1.5, 3.8, z + 6), { look: 'boxcar' });
const post = (x: number, y0: number, y1: number, z: number, w = 0.4): Block => block('wall', box(x - w, y0, z - w, x + w, y1, z + w), { look: 'girder' });

const Y = YARD, W = Y.wall;
const blocks: Block[] = [
  // ---- The sidings, the freight lines, the cut
  block('floor', SIDINGS, { look: 'concrete' }),
  block('floor', FREIGHT, { look: 'gravel' }),
  // The handrail's posts (along the sidings: none over the gap), the snapped pole in the cut
  ...[20, 12, 4].map((z) => block('wall', box(5.6, 0, z - 0.15, 5.9, 1, z + 0.15), { look: 'rust' })),
  block('wall', box(-3.4, -14, -85.2, -2.6, -1.6, -84.4), { look: 'rust' }),
  block('wall', box(-3.4, -14, -89.4, -2.6, -3, -88.6), { look: 'rust' }),
  // Freight lines: boxcars (their roofs railed)
  boxcar(-6.5, -34),
  boxcar(6.5, -46),
  boxcar(-6.5, -54),

  // ---- The wires: the substation (its transformers), the masts (a beam over each, clear of a hop off a wire)
  block('floor', SUBSTATION, { look: 'concrete' }),
  block('block', box(5, 0, -120, 9, 3, -113), { look: 'rust' }),
  block('block', box(-9, 0, -121, -6, 2.2, -117), { look: 'hazard' }),
  ...MASTS.flatMap((z) => [post(-4.5, -30, 11.4, z, 0.3), post(4.5, -30, 11.4, z, 0.3), block('wall', box(-4.8, 11, z - 0.3, 4.8, 11.6, z + 0.3), { look: 'girder' })]),

  // ---- The coal stage, the gantry, the water tower
  ...sh(ON1, [
    block('floor', box(-10, -2, -152, 10, 0, -110), { look: 'gravel' }),
    block('platform', box(2, 5.6, -168, 10, 6.4, -148), { look: 'girder' }),
    // The gantry's legs
    ...[[2.5, -149], [9.5, -149], [2.5, -167], [9.5, -167]].map(([x, z]) => post(x, 0, 5.6, z)),
    // The coal stage: a hopper, a car
    boxcar(-6.5, -124),
    block('block', box(-8, 0, -146, -3, 5, -138), { look: 'rust' }),
    // The water tower: its tank, its legs down into the dark
    block('platform', box(-1, -14, -204, 9, 4, -188), { look: 'rust' }),
    ...[[-0.5, -188.5], [8.5, -188.5], [-0.5, -203.5], [8.5, -203.5]].map(([x, z]) => post(x, -30, -14, z, 0.5)),
  ]),

  // ---- The cranes: the container deck, the stack under the crane, the crane (legs, cross beams, boom)
  block('platform', STACKS, { look: 'boxcar' }),
  block('block', box(-8, 4, -303, -4.5, 6.6, -300), { look: 'boxcar' }),
  block('block', box(4.5, 4, -316, 8, 6.6, -312), { look: 'boxcar' }),
  block('platform', ISLAND, { look: 'boxcar' }),
  ...CRANE.at.flatMap((z) => [
    ...CRANE.legs.map((x) => post(x, -30, CRANE.boom + 1, z, 0.5)),
    block('wall', box(CRANE.legs[0] - 0.5, CRANE.boom, z - 0.5, CRANE.legs[1] + 0.5, CRANE.boom + 1, z + 0.5), { look: 'hazard' }),
  ]),
  block('wall', box(-0.6, CRANE.boom + 0.2, CRANE.at[1], 0.6, CRANE.boom + 1, CRANE.at[0]), { look: 'hazard' }),

  // ---- The switch yard, the bridge
  ...sh(ON2, [
    // Its floor, bumpers at the ends of the lines, the signal box (a gun on its roof), a hut
    block('floor', box(-16, -2, -282, 16, 0, -228), { look: 'gravel' }),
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
    // Where it comes down
    block('floor', box(-9, -2, -356, 9, 0, -334), { look: 'concrete' }),
  ]),

  // ---- The coaling tower: its body, its legs into the dark, the bunker on top
  block('block', box(TOWER.x - TOWER.half, -6, TOWER.z - TOWER.half, TOWER.x + TOWER.half, TOWER.top, TOWER.z + TOWER.half), { look: 'concrete' }),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => post(TOWER.x + sx * (TOWER.half - 0.6), -30, -6, TOWER.z + sz * (TOWER.half - 0.6), 0.6)),
  block('block', box(TOWER.x - 2.5, TOWER.top, TOWER.z - 2.5, TOWER.x + 2.5, TOWER.top + 1.6, TOWER.z + 2.5), { look: 'rust' }),

  // ---- SPLINE's yard: the apron, the floor, the roundhouse walled in high round it (its door in the south wall)
  block('floor', APRON, { look: 'concrete' }),
  block('floor', box(Y.x - Y.half, -2, Y.z - Y.half, Y.x + Y.half, 0, Y.z + Y.half), { look: 'concrete' }),
  block('wall', box(Y.x - Y.half - 2, -2, Y.z - Y.half - 2, Y.x + Y.half + 2, W, Y.z - Y.half), { look: 'boxcar' }),
  block('wall', box(Y.x - Y.half - 2, -2, Y.z - Y.half, Y.x - Y.half, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  block('wall', box(Y.x + Y.half, -2, Y.z - Y.half, Y.x + Y.half + 2, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  block('wall', box(Y.x - Y.half, -2, Y.z + Y.half, -4, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  block('wall', box(4, -2, Y.z + Y.half, Y.x + Y.half, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  block('wall', box(-4, 8, Y.z + Y.half, 4, W, Y.z + Y.half + 2), { look: 'boxcar' }),
  // The door's threshold: floor right through under it, the yard's to the apron's (a gap here, under the door, and
  // you could drop into it and wedge under the yard's floor, out of the fight)
  block('floor', box(-4, -2, Y.z + Y.half, 4, 0, APRON.min.z), { look: 'concrete' }),
  // Its corners: stacks of crates, out of the way of its loops
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => block('block', box(Y.x + sx * 20.5 - 2, 0, Y.z + sz * 20.5 - 2, Y.x + sx * 20.5 + 2, 3, Y.z + sz * 20.5 + 2), { look: 'planks' })),
];

const enemies: EnemySpawn[] = [
  { kind: 'drone', pos: { x: -3, y: 5, z: 10 } },
  { kind: 'sentry', pos: { x: -6.5, y: 4.4, z: -34 } },
  { kind: 'rammer', pos: { x: 4, y: 0.6, z: -38 } },
  { kind: 'hopper', pos: { x: -2, y: 0.5, z: -50 } },
  { kind: 'drone', pos: { x: 0, y: 4, z: -80 } },
  // The wires: a gun on the transformer, drones along the line
  { kind: 'sentry', pos: { x: 7, y: 3.6, z: -116 } },
  { kind: 'drone', pos: { x: 6, y: 9, z: -146 } },
  { kind: 'drone', pos: { x: -6, y: 9, z: -168 } },
  ...sh(ON1, [
    { kind: 'sentry', pos: { x: -6.5, y: 4.4, z: -124 } },
    { kind: 'rammer', pos: { x: 2, y: 0.6, z: -136 } },
    { kind: 'drone', pos: { x: 4, y: 10, z: -160 } },
  ] as EnemySpawn[]),
  // The cranes: a hopper on the deck, a gun on the stack, a drone by the hooks
  { kind: 'hopper', pos: { x: -3, y: 4.5, z: -309 } },
  { kind: 'sentry', pos: { x: 4, y: 2.2, z: -344 } },
  { kind: 'drone', pos: { x: 7, y: 11, z: -340 } },
  ...sh(ON2, [
    // The switch yard
    { kind: 'sentry', pos: { x: -13, y: 5.1, z: -239 } },
    { kind: 'rammer', pos: { x: 3, y: 0.6, z: -246 } },
    { kind: 'rammer', pos: { x: -5, y: 0.6, z: -262 } },
    { kind: 'hopper', pos: { x: 9, y: 0.5, z: -260 } },
    { kind: 'hopper', pos: { x: -6, y: 0.5, z: -272 } },
    { kind: 'drone', pos: { x: 2, y: 6, z: -268 } },
    // Over the bridge
    { kind: 'bomber', pos: { x: 0, y: 11, z: -312 } },
  ] as EnemySpawn[]),
  // The coaling tower: a gun on its bunker, drones round it; one by the door
  { kind: 'sentry', pos: { x: TOWER.x, y: TOWER.top + 2.2, z: TOWER.z } },
  { kind: 'drone', pos: { x: 11, y: 8, z: TOWER.z + 4 } },
  { kind: 'drone', pos: { x: -11, y: 14, z: TOWER.z - 6 } },
  { kind: 'drone', pos: { x: -4, y: 4, z: APRON.min.z + 6 } },
];

const checkpoints: Checkpoint[] = [
  { area: null, spawn: { x: 0, y: 0, z: 32 }, yaw: 0 },
  { area: box(-10, -1, -32, 10, 3, -24), spawn: { x: 0, y: 0, z: -28 }, yaw: 0 },
  { area: box(-10, -1, -122, 10, 3, -110), spawn: { x: 0, y: 0, z: -113 }, yaw: 0 },
  ...sh(ON1, [
    { area: box(-10, -1, -122, 10, 3, -110), spawn: { x: 0, y: 0, z: -116 }, yaw: 0 },
    { area: box(2, 6, -166, 10, 9, -152), spawn: { x: 6, y: 6.4, z: -160 }, yaw: 0 },
  ]),
  { area: box(-8, 3, -312, 8, 7, -300), spawn: { x: 0, y: 4, z: -306 }, yaw: 0 },
  { area: box(-6, 1, -348, 6, 5, -336), spawn: { x: 0, y: 1.6, z: -341 }, yaw: 0 },
  ...sh(ON2, [{ area: box(-16, -1, -240, 16, 3, -228), spawn: { x: 2, y: 0, z: -234 }, yaw: 0 }]),
  { area: BRIDGE_END, spawn: { x: 0, y: 0, z: BRIDGE_END.max.z - 3 }, yaw: 0 },
  { area: APRON, spawn: { x: 0, y: 0, z: APRON.max.z - 4 }, yaw: 0 },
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
    // Along the wires
    { pos: { x: -1.5, y: 7.4, z: -137 }, big: false },
    { pos: { x: 1.5, y: 7.4, z: -155 }, big: true },
    ...sh(ON1, [
      { pos: { x: 6, y: 7.2, z: -158 }, big: true },
      { pos: { x: 4, y: 4.6, z: -192 }, big: true },
    ]),
    // The cranes
    { pos: { x: -3, y: 2.4, z: -339 }, big: false },
    ...sh(ON2, [
      { pos: { x: -10, y: 4.2, z: -257 }, big: false },
      { pos: { x: 0, y: 6.4, z: -292 }, big: false },
      { pos: { x: 0, y: 0.6, z: -342 }, big: true },
    ]),
    // Halfway up the spiral, and in front of the door
    { pos: { x: TOWER.x + TOWER.r, y: (TOWER.from + TOWER.to) / 2 - 2.6, z: TOWER.z }, big: false },
    { pos: { x: 0, y: 0.6, z: APRON.min.z + 4 }, big: true },
    ...sh(ON3, [
      { pos: { x: -20, y: 3.6, z: -392 }, big: true },
      { pos: { x: 20, y: 3.6, z: -352 }, big: true },
    ]),
  ],
  doors: [{ box: YARD_DOOR, axis: 'z' }],
  water: [],
  goal: null,
  boss: { kind: 'spline', pos: SPLINE_POS, arena: [] },
  rails: RAILS,
  anchors: [SWING_TOWER, ...SWING_CRANE, ...SWING_BRIDGE],
  swingAnchors: true,
  triggers: [
    trigger('railStart', box(-8, -1, 24, 8, 4, 34)),
    trigger('railGap', box(-8, -1, 2, 8, 4, 12)),
    trigger('railCut', box(-10, -1, -60, 10, 4, -54)),
    trigger('railWires', box(-10, -1, -122, 10, 4, -110)),
    trigger('railCoal', sh(ON1, box(-10, -1, -122, 10, 4, -112))),
    trigger('railSwing', sh(ON1, box(2, 6, -166, 10, 10, -156))),
    trigger('railCranes', box(-8, 3, -314, 8, 8, -300)),
    trigger('railSwitch', sh(ON2, box(-16, -1, -242, 16, 6, -230))),
    trigger('railBridge', sh(ON2, box(-16, -1, -272, 16, 6, -264))),
    trigger('railTower', BRIDGE_END),
    trigger('railYard', APRON),
  ],
  props: [],
  // An old freight yard up on a viaduct: the town past it, smokestacks, the street a long way down; the viaduct's
  // other lines both sides, its arches under the gaps, signal gantries over (src/render/viaduct.ts)
  scenery: { seed: 5, wallsFrom: 99, skyline: true, mesas: true, birds: 5, stacks: 4, street: { y: -18, colour: '#5a4a48' }, dust: '#ffd8b0', viaduct: { clear: 12, street: -18 } },
};
