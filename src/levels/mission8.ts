// MISSION 8: BEHIND EVERYTHING (Act 4, docs/story.md). Through the crack at the world's edge, to the back of it:
// no ground, no sky, only what the world's hung on. Wire. Points, the lines between them, and here and there a face.
// All of it moves (src/game/web.ts), and something's under it. North, all the way (-Z):
//  1. The crack: a glitch wall, Clip Dash through it. And there's the back of the world.
//  2. The sheet: wire you can walk on, rolling. Something goes by, underneath.
//  3. The swell: big ones, and walls across them far too tall to jump. Off the top of a swell, they aren't.
//  4. The stair: nothing there but points. Light three and there's a face to stand on: up, a face at a time, round a
//     tower hung upside down; then a run of them that come undone behind you.
//  5. The knit wall: one loose thread. Ray Line it. LOOSE ENDS (the miniboss) behind it.
//  6. Hunted: a sheet with a few solid scraps in it, and it's awake, and it's under you. Three pins hold the sheet up:
//     get to them, shoot them out, and all of it goes down, and you with it.
//  7. The remake: it's trying to remember the world. Streets of wire throw themselves up as you run, the way under
//     you filled in a few strides ahead, and undone a few behind. A glitch wall at the end of it: dash.
//  8. THE LOOM: MESH. (Its floor's a sheet, too.)
// Built in code. Lines: MISSION8 in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level, Trigger } from '../game/level';
import { MESH } from '../game/meshboss';
import type { ClothSpec, KnitSpec, StripSpec, WebSpec } from '../game/web';

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });
const deck = (x0: number, x1: number, z0: number, z1: number, top: number, kind: BlockKind = 'platform', extra: Partial<Block> = {}) =>
  block(kind, box(x0, top - 1, z0, x1, top, z1), extra);

/** Up at the top of the stair; down where the sheet comes to rest. */
export const HIGH = 12, LOW = -14;
/** The crack in the world's edge. */
export const CRACK = box(-6, 0, -0.4, 6, 9, 0);

// 2, 3: the sheets
export const SHEET: ClothSpec = { id: 'sheet', x0: -15, x1: 15, z0: -52, z1: -9, y: 0, hem: 5, swells: [{ height: 1.3, length: 17, speed: 4, dir: 1 }, { height: 0.6, length: 7.5, speed: 2.4, dir: -1 }] };
export const SWELL: ClothSpec = { id: 'swell', x0: -10, x1: 10, z0: -140, z1: -61, y: 0, hem: 7, swells: [{ height: 4.8, length: 26, speed: 4.6, dir: -1, sharp: 1.25 }] };
/** The walls across the swell: this tall. */
export const WALL_TOP = 5.6;
export const WALLS = [-81, -101, -121].map((z) => box(-11.5, -5, z - 1, 11.5, WALL_TOP, z));

/** Points either side of a path, turn about: `at(k)` its middle for k 0..1. Its ends are square: two points side by
 *  side at each, so there's a whole edge to step on and off by. */
function strip(n: number, half: number, at: (k: number) => Vec3): Vec3[] {
  return Array.from({ length: n }, (_, i) => {
    const m = at(Math.min(n - 3, Math.max(0, i - 1)) / (n - 3)), s = i % 2 ? 1 : -1;
    return v(m.x + s * half, m.y, m.z);
  });
}
// 4: the stair, and the one that comes undone
export const STAIR: StripSpec = { id: 'stair', lit: 2, points: strip(14, 3.1, (k) => v(Math.sin(k * Math.PI) * 8, HIGH * Math.min(1, Math.max(0, (k - 0.06) / 0.9)), -149 - k * 47)) };
export const BASTED: StripSpec = { id: 'basted', lit: 2, basted: 6.5, stays: 1, points: strip(12, 3, (k) => v(-Math.sin(k * Math.PI * 2) * 5.5, HIGH + Math.sin(k * Math.PI) * 2, -206 - k * 36)) };
/** What the stair goes up round: a tower, hung upside down. */
const HUNG_TOWER = box(-6, 3, -178, 1.5, 44, -166);

// 5: the knit wall
export const KNIT: KnitSpec = { box: box(-9.5, HIGH, -251, 9.5, HIGH + 9, -250.4), thread: v(3, HIGH + 2.6, -249.9) };
export const LOOSE_ENDS = v(0, HIGH, -263);

// 6: hunted
export const HUNT: ClothSpec = { id: 'hunt', x0: -17, x1: 17, z0: -357, z1: -275, y: HIGH, hem: 5, drop: HIGH - LOW, swells: [{ height: 0.9, length: 21, speed: 3, dir: -1 }] };
/** The scraps in it (their tops' middles), and which have a pin up on them. */
export const SCRAPS: Vec3[] = [v(-7, 13.7, -286), v(6, 13.7, -295), v(-11, 13.7, -307), v(10, 13.7, -314), v(-3, 13.7, -324), v(12, 13.7, -334), v(-9, 13.7, -345)];
const PINNED = [2, 5, 6];
export const PINS: Vec3[] = PINNED.map((i) => v(SCRAPS[i].x, SCRAPS[i].y + 3.1, SCRAPS[i].z - 1));
/** The great flat at the end of it: no going round, only down (the sheet goes under it). */
const FLAT = box(-22, HIGH - 4, -359, 22, HIGH + 16, -357.6);

// 7: the remake
export const REMAKE = { start: -350, end: -474, trigger: { z0: -370, z1: -374 } };
const run = (id: string, n: number, z0: number, z1: number, at: (k: number) => { x: number; y: number }, extra: Partial<StripSpec> = {}): StripSpec =>
  ({ id, lit: 2, self: 17, points: strip(n, 3.6, (k) => ({ ...at(k), z: z0 + (z1 - z0) * k })), ...extra });
export const STREETS: StripSpec[] = [
  run('street', 9, -374, -404, (k) => ({ x: Math.sin(k * 3) * 3, y: LOW + Math.sin(k * Math.PI) * 1.6 })),
  run('canyon', 9, -409, -439, (k) => ({ x: 0.4 - k * 5, y: LOW + 0.5 + k * 2.2 }), { shoot: [5] }),
  run('reef', 8, -444.5, -470, (k) => ({ x: -4.6 + k * 4.6, y: LOW + 1.4 - k * 1.4 })),
];
export const LAST_WALL = box(-8, LOW, -474.4, 8, LOW + 8, -474);
/** Wire streets, either side of it, that go up as you come. */
const SKETCH: Box[] = Array.from({ length: 26 }, (_, i) => {
  const side = i % 2 ? 1 : -1, z = -372 - Math.floor(i / 2) * 8, w = 5 + ((i * 7) % 5), h = 9 + ((i * 13) % 19), x = side * (13 + ((i * 5) % 7));
  return box(x - w / 2, LOW - 8, z - 6.5, x + w / 2, LOW + h, z);
});

// 8: THE LOOM
export const LOOM = { x: 0, y: LOW, z: -486 - MESH.half };
const L = { x0: -MESH.half, x1: MESH.half, z0: LOOM.z - MESH.half, z1: LOOM.z + MESH.half, top: LOW + 15, floor: LOW - MESH.pit };
export const LOOM_DOOR = box(-2, LOW, L.z1, 2, LOW + 4, L.z1 + 1);

/** The knit wall, the strips, the sheets: the wire. */
export const WIRE: WebSpec = {
  cloths: [SHEET, SWELL, HUNT],
  strips: [STAIR, BASTED, ...STREETS],
  knits: [KNIT],
  hunter: { cloth: 'hunt', trigger: 'hunted', pins: PINS, start: { x: 9, z: -345 } },
  sketch: SKETCH,
};

/** Upside-down copies of places you've been, hanging over the way. */
function hanging(x: number, z: number, w: number, d: number, h: number, top = 46): Block[] {
  return [
    block('wall', box(x - w / 2, top - h, z - d / 2, x + w / 2, top, z + d / 2)),
    block('block', box(x - w / 2 + 0.6, top - h - 1.2, z - d / 2 + 0.6, x + w / 2 - 0.6, top - h, z + d / 2 - 0.6)),
  ];
}

const blocks: Block[] = [
  // The world's edge, and the crack in it
  deck(-6, 6, 0, 12, 0, 'floor'),
  block('wall', CRACK, { glitch: true }),
  deck(-5, 5, -9, -0.4, 0),
  deck(-6, 6, -61, -52, 0),
  ...WALLS.map((b) => block('wall', b)),
  deck(-6, 6, -149, -140, 0),
  block('wall', HUNG_TOWER),
  block('block', box(-5.2, 1.6, -177.2, 0.7, 3, -166.8)),
  // The top of the stair, the far end of the one that comes undone, and LOOSE ENDS
  deck(-6, 6, -206, -196, HIGH),
  deck(-9.5, 9.5, -250.4, -242, HIGH),
  deck(-13, 13, -275, -250.4, HIGH, 'floor'),
  // Hunted: the scraps (solid, a little over the sheet), the pins' posts, the flat
  ...SCRAPS.map((s) => block('block', box(s.x - 2, s.y - 1.6, s.z - 2, s.x + 2, s.y, s.z + 2))),
  ...PINNED.map((i) => block('block', box(SCRAPS[i].x - 0.18, SCRAPS[i].y, SCRAPS[i].z - 1.18, SCRAPS[i].x + 0.18, SCRAPS[i].y + 2.5, SCRAPS[i].z - 0.82))),
  block('wall', FLAT),
  // Down where the sheet stops; the last wall; the loom's step
  deck(-7, 7, -374, -357, LOW),
  block('wall', LAST_WALL, { glitch: true }),
  deck(-5, 5, -486, -470, LOW, 'floor'),
  // THE LOOM: the pit, its walls
  block('floor', box(L.x0 - 1, L.floor - 1, L.z0 - 1, L.x1 + 1, L.floor, L.z1 + 1)),
  block('wall', box(L.x0 - 1, L.floor, L.z0 - 1, L.x0, L.top, L.z1 + 1)),
  block('wall', box(L.x1, L.floor, L.z0 - 1, L.x1 + 1, L.top, L.z1 + 1)),
  block('wall', box(L.x0, L.floor, L.z0 - 1, L.x1, L.top, L.z0)),
  block('wall', box(L.x0, L.floor, L.z1, LOOM_DOOR.min.x, L.top, L.z1 + 1)),
  block('wall', box(LOOM_DOOR.max.x, L.floor, L.z1, L.x1, L.top, L.z1 + 1)),
  block('wall', box(LOOM_DOOR.min.x, LOOM_DOOR.max.y, L.z1, LOOM_DOOR.max.x, L.top, L.z1 + 1)),
  block('wall', box(LOOM_DOOR.min.x, L.floor, L.z1, LOOM_DOOR.max.x, LOW, L.z1 + 1)),
  // Over everything: Downtown, the canyon city, the fortress, hanging upside down
  ...hanging(-20, -14, 9, 9, 14), ...hanging(19, -28, 8, 12, 20), ...hanging(-22, -48, 10, 8, 24), ...hanging(18, -72, 9, 9, 16), ...hanging(-19, -92, 8, 10, 22),
  ...hanging(20, -112, 10, 9, 26), ...hanging(-18, -132, 9, 9, 15), ...hanging(17, -186, 8, 8, 14), ...hanging(-17, -214, 9, 9, 18), ...hanging(18, -232, 9, 11, 21),
  ...hanging(-25, -292, 9, 9, 17), ...hanging(26, -318, 10, 10, 20), ...hanging(-26, -338, 8, 10, 14),
  ...hanging(-9, -392, 7, 9, 24, 30), ...hanging(11, -420, 9, 8, 22, 30), ...hanging(-12, -452, 8, 8, 26, 30),
];

const area = (x0: number, x1: number, z0: number, z1: number, top: number): Box => box(x0, top - 1, z0, x1, top + 4, z1);
const checkpoint = (x: number, y: number, z: number, hw = 6, hd = 3): Checkpoint => ({ area: area(x - hw, x + hw, z - hd, z + hd, y), spawn: v(x, y, z), yaw: 0 });
const checkpoints: Checkpoint[] = [
  checkpoint(0, 0, -6, 5, 2.5),
  checkpoint(0, 0, -57),
  checkpoint(0, 0, -145),
  checkpoint(0, HIGH, -201),
  checkpoint(0, HIGH, -246, 9, 3),
  checkpoint(0, HIGH, -272.5, 12, 2),
  checkpoint(0, LOW, -365, 7, 6),
  checkpoint(0, LOW, -480, 5, 5),
];

const enemies: EnemySpawn[] = [
  { kind: 'drone', pos: v(-6, 5, -24) },
  { kind: 'drone', pos: v(7, 5.5, -38) },
  { kind: 'hopper', pos: v(2, 0.6, -56) },
  { kind: 'mine', pos: v(-5, 7.5, -92) },
  { kind: 'mine', pos: v(5, 7.5, -112) },
  { kind: 'drone', pos: v(0, 9, -131) },
  { kind: 'drone', pos: v(13, 8, -170) },
  { kind: 'bomber', pos: v(6, 21, -190) },
  { kind: 'sentry', pos: v(3, HIGH + 0.6, -199) },
  { kind: 'drone', pos: v(-8, HIGH + 5, -222) },
  { kind: 'warden', pos: v(-4, HIGH + 0.8, -246) },
  { kind: 'sentry', pos: v(SCRAPS[4].x, SCRAPS[4].y + 0.6, SCRAPS[4].z) },
  { kind: 'mine', pos: v(0, HIGH + 4, -300) },
  { kind: 'drone', pos: v(-2, HIGH + 6, -336) },
];

const trigger = (id: string, ...areas: Box[]): Trigger => ({ id, areas });

export const MISSION8: Level = {
  name: 'BEHIND EVERYTHING',
  theme: {
    skyTop: '#04040a',
    skyHorizon: '#12142a', // no sky: the inside of the back of everything
    fog: '#090a16',
    fogNear: 45,
    fogFar: 190,
    floor: '#23294e',
    wall: '#151a38',
    platform: '#2b3260',
    block: '#1c2148',
    water: '#18202e',
    untextured: true,
    edges: '#6f82e8',
    ambient: { sky: '#8a94d8', ground: '#2a2440', intensity: 0.75 },
  },
  blocks,
  spawn: v(0, 0, 9),
  spawnYaw: 0,
  killY: -42,
  checkpoints,
  enemies,
  pickups: [
    { pos: v(-4, 0.5, -56), big: false },
    { pos: v(0, 0.5, -146), big: false },
    { pos: v(-4, HIGH + 0.5, -203), big: true },
    { pos: v(-11, HIGH + 0.5, -273), big: false },
    { pos: v(SCRAPS[3].x, SCRAPS[3].y + 0.5, SCRAPS[3].z), big: true },
    { pos: v(-5, LOW + 0.5, -368), big: false },
    { pos: v(3, LOW + 0.5, -483), big: true },
  ],
  doors: [{ box: LOOM_DOOR, axis: 'z' }],
  water: [],
  web: WIRE,
  collapse: { start: REMAKE.start, end: REMAKE.end, trigger: 'remake', speed: 4.9 },
  goal: null,
  boss: { kind: 'mesh', pos: { ...LOOM }, arena: [v(L.x0 + 1.5, LOW, L.z0 + 1.5), v(L.x1 - 1.5, LOW, L.z1 - 1.5)] },
  triggers: [
    trigger('crack', area(-5, 5, -6, -1, 0)),
    trigger('sheet', area(-15, 15, -30, -16, 0)),
    trigger('swell', area(-6, 6, -60, -53, 0)),
    trigger('stair', area(-6, 6, -148, -141, 0)),
    trigger('basted', area(-6, 6, -205, -198, HIGH)),
    trigger('knit', area(-9, 9, -249, -243, HIGH)),
    trigger('hunted', area(-17, 17, -290, -277, HIGH)),
    trigger('remake', area(-7, 7, REMAKE.trigger.z1, REMAKE.trigger.z0, LOW)),
    trigger('loom', area(-5, 5, -485, -477, LOW)),
  ],
  notes: [{ id: 'backface', pos: v(4.5, 1.5, -55), yaw: 0 }],
  props: [],
  scenery: { seed: 8, wallsFrom: 999, skyline: false, mesas: false, birds: 0, dust: '#8a98e8' },
};
