// MISSION 9: CULL (Act 4, docs/story.md): "STRUCK". You've got round behind everything, and what's behind everything
// is a set, and CULL's striking it: putting the world away, a wall at a time, till there's only the stars. North all
// the way, up at the end (the rules of it: src/game/cosmos.ts):
//  - THE SET. A room. A sofa, a lamp, a door that's painted on. In the middle of it, the walls go, one after another
//    round you, and the ceiling, and there was never anything out there but space.
//  - THE PANELS. A walkway out over nothing, and panels coming down it at you: a doorway to be in, a hurdle to jump, a
//    window to jump through, a beam to slide under. Then a court they cross from both sides.
//  - THE PICTURE. CULL's own frame, going round out there; the road's only there inside it. Stay in the picture.
//  - THE SHUTTER. A hall with an eye at its end, that opens every few seconds and burns what it sees. Hide behind
//    what's sliding about, get to its foot, put it out.
//  - THE DESKTOP. An island, and THE CURSOR on it (src/levels/champions.ts).
//  - THE DRIFT. Pieces of everywhere you've been, going round, and hardly any pull: a street, a belfry, a roof, a
//    boxcar, a jetty, a stair, a reef. Jump, and you go.
//  - and the middle of everything: a hall, that CULL takes apart round you (src/game/cullArena.ts, src/game/cull.ts).
// Built in code. Lines: MISSION9 in src/story/script.ts. Drawn: src/render/cosmos.ts, src/render/panels.ts.
import type { Box, Vec3 } from '../game/collision';
import { type CosmosSpec, alongPath, pathLength } from '../game/cosmos';
import type { Cut } from '../game/panels';
import type { EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level, Trigger } from '../game/level';
import { FIELD, FIELD_MIDDLE, HALL, hallTiles, hallWalls } from '../game/cullArena';
import { INSIDE, insideFloor } from '../game/cullFull';
import type { MoverSpec } from '../game/watch';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });
const deck = (x0: number, x1: number, z0: number, z1: number, top: number, extra: Partial<Block> = {}, kind: BlockKind = 'floor') =>
  block(kind, box(x0, top - 1, z0, x1, top, z1), extra);

/** The second half's height, and the arena's floor. */
export const HIGH = 6;
/** The middle of everything: CULL's arena (src/game/cullArena.ts), a hall till CULL culls it. */
export const ARENA = HALL;

// --- THE SET ---
export const SET = { half: 9, z0: 11, z1: -23, top: 7.5 };
/** Its walls and ceiling, in the order they go: round from behind you, then overhead, then the door that isn't one. */
function setWalls(): { blocks: Block[]; groups: string[] } {
  const { half: w, z0, z1, top } = SET, blocks: Block[] = [], groups: string[] = [];
  const put = (b: Box, extra: Partial<Block> = {}) => {
    const group = `set${groups.length}`;
    groups.push(group);
    blocks.push(block('wall', b, { group, look: 'fabric', ...extra }));
  };
  put(box(-w, 0, z0, 0, top, z0 + 0.6));
  put(box(0, 0, z0, w, top, z0 + 0.6));
  const n = 4, l = (z0 - z1) / n;
  for (let i = 0; i < n; i++) {
    put(box(w, 0, z0 - i * l, w + 0.6, top, z0 - (i + 1) * l));
    put(box(-w - 0.6, 0, z0 - i * l, -w, top, z0 - (i + 1) * l));
  }
  for (let i = 0; i < 3; i++) put(box(-w - 0.6, top, z0 - (i * (z0 - z1)) / 3, w + 0.6, top + 0.5, z0 - ((i + 1) * (z0 - z1)) / 3), { look: 'plate' });
  put(box(-w - 0.6, 0, z1 - 0.6, -2, top, z1));
  put(box(2, 0, z1 - 0.6, w + 0.6, top, z1));
  put(box(-2, 0, z1 - 0.6, 2, top, z1), { look: 'wood' });
  return { blocks, groups };
}
const SET_WALLS = setWalls();
/** What's in it: a sofa, a table, a counter, a standing lamp, a set of drawers (all of it goes too, last). */
const furniture = (group: string): Block[] => {
  const b = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, look: Block['look']) => block('block', box(x0, y0, z0, x1, y1, z1), { look, group });
  return [
    b(-7.5, 0, -7, -5.2, 0.55, -2, 'fabric'), b(-8, 0, -7, -7.3, 1.25, -2, 'fabric'),
    b(-4, 0, -5.4, -2.6, 0.5, -3.4, 'wood'),
    b(5, 0, -12, 8.4, 1.05, -10.8, 'wood'), b(7.4, 0, -10.8, 8.4, 1.05, -5, 'wood'),
    b(-8.4, 0, -17, -7.4, 1.9, -13.5, 'wood'),
    b(7.4, 0, 2, 8.4, 2.4, 6, 'wood'),
  ];
};
/** The way out of it, that comes in when it's gone: three spans. */
const SPANS = [0, 1, 2].map((i) => deck(-2.5, 2.5, SET.z1 - 0.2 - i * 3.6, SET.z1 - 3.8 - i * 3.6, 0, { group: `span${i}`, look: 'plate' }));

// --- THE PANELS ---
export const LANE = { z0: -34, z1: -92, half: 5, gaps: [[-51, -54.5], [-70, -73.5]] as [number, number][] };
export const COURT = { z0: -92, z1: -112, half: 9 };
const cut = (kind: Cut['kind'], u = 0): Cut => ({ kind, u });

// --- THE PICTURE ---
const PICTURE_PATH: Vec3[] = [
  { x: 0, y: 0, z: -121 }, { x: 0, y: 0, z: -139 }, { x: 15, y: 1.6, z: -139 }, { x: 15, y: 3.2, z: -156 },
  { x: -10, y: 5, z: -156 }, { x: -10, y: 6, z: -169 }, { x: 0, y: 6, z: -178 },
];
export const PAD = { z0: -112, z1: -122.5 };
export const FAR_PAD = { z0: -174, z1: -184 };
/** The road: a slab every three metres, some missing, some narrow and off to one side. */
function road(): Block[] {
  const out: Block[] = [], len = pathLength(PICTURE_PATH);
  let i = 0;
  for (let s = 3.4; s < len - 4; s += 3.1, i++) {
    const p = alongPath(PICTURE_PATH, s), q = alongPath(PICTURE_PATH, s + 0.4);
    const alongX = Math.abs(q.x - p.x) > Math.abs(q.z - p.z);
    if (i % 7 === 4) continue; // missing: jump it
    const narrow = i % 7 === 2 || i % 7 === 6, side = narrow ? (i % 2 ? 1.3 : -1.3) : 0, across = narrow ? 1.3 : 2.5;
    const hx = alongX ? 1.55 : across, hz = alongX ? across : 1.55;
    const x = p.x + (alongX ? 0 : side), z = p.z + (alongX ? side : 0), top = p.y + (i % 2) * 0.012;
    out.push(block('platform', box(x - hx, top - 0.5, z - hz, x + hx, top, z + hz), { unseen: true, group: `road${i}` }));
  }
  return out;
}
export const ROAD = road();

// --- THE SHUTTER ---
export const EYE = { x: 0, y: 17, z: -241 };
export const EYE_HALL = { z0: -184, z1: -233, half: 9 };
const cover = (x: number, z: number, w = 3.2): Box => box(x - w / 2, HIGH, z - 0.4, x + w / 2, HIGH + 3, z + 0.4);
const COVERS: MoverSpec[] = [
  { boxes: [cover(-5.5, -193)], by: { x: 11, y: 0, z: 0 }, time: 3.4, wait: 0.5 },
  { boxes: [cover(-7, -201), cover(1.5, -201)], by: { x: 5.5, y: 0, z: 0 }, time: 2.2, wait: 0.6, phase: 1.5 },
  { boxes: [cover(5.5, -209, 3.8)], by: { x: -11, y: 0, z: 0 }, time: 3, wait: 0.4, phase: 3 },
  { boxes: [cover(-7, -217, 2.6), cover(0, -217, 2.6)], by: { x: 7, y: 0, z: 0 }, time: 2.4, wait: 0.5, phase: 0.8 },
  { boxes: [cover(-5, -225, 3.6)], by: { x: 10, y: 0, z: 0 }, time: 2.6, wait: 0.4, phase: 2 },
];

// --- THE DESKTOP ---
export const DESK = { x0: -14, x1: 14, z0: -233, z1: -263 };

// --- THE DRIFT ---
/** Pieces of everywhere: where each is to start, its size (x, its thickness, z), how it goes, how long it takes. */
const DRIFTERS: { what: CosmosSpec['pieces'][number]['what']; at: Vec3; size: Vec3; by: Vec3; time: number }[] = [
  { what: 'street', at: { x: 0, y: 8, z: -274 }, size: { x: 9, y: 1.2, z: 9 }, by: { x: 0, y: 1.5, z: 0 }, time: 5 },
  { what: 'belfry', at: { x: -13, y: 12, z: -286 }, size: { x: 7, y: 2, z: 7 }, by: { x: 3, y: 0, z: 0 }, time: 5 },
  { what: 'roof', at: { x: 5, y: 16, z: -298 }, size: { x: 10, y: 1.4, z: 8 }, by: { x: 0, y: -1.5, z: 0 }, time: 4.5 },
  { what: 'boxcar', at: { x: 18, y: 20, z: -311 }, size: { x: 4, y: 3, z: 12 }, by: { x: -5, y: 0, z: 0 }, time: 6 },
  { what: 'jetty', at: { x: 6, y: 23, z: -322 }, size: { x: 4.4, y: 0.8, z: 11 }, by: { x: 0, y: 1.5, z: 0 }, time: 4 },
  { what: 'stair', at: { x: -8, y: 19.5, z: -334 }, size: { x: 7, y: 1.4, z: 7 }, by: { x: 4, y: 0, z: 0 }, time: 5 },
  { what: 'reef', at: { x: 0, y: 13, z: -345 }, size: { x: 7, y: 2.6, z: 7 }, by: { x: 0, y: -1.5, z: 0 }, time: 5 },
];
export const PIECES = DRIFTERS.map((d) => ({ ...d, box: box(d.at.x - d.size.x / 2, d.at.y - d.size.y, d.at.z - d.size.z / 2, d.at.x + d.size.x / 2, d.at.y, d.at.z + d.size.z / 2) }));
export const PORCH = { z0: -353, z1: HALL.z1 };
export const LIGHT = box(-70, -25, DESK.z1 - 0.5, 70, 80, PORCH.z0 + 3);

const COSMOS_SPEC: CosmosSpec = {
  deletes: [{
    when: box(-SET.half, -1, -4, SET.half, 4, SET.z1),
    gone: [...SET_WALLS.groups, 'setprops'],
    come: ['span0', 'span1', 'span2'],
    every: 0.42,
  }],
  lanes: [
    { zone: box(-LANE.half - 1, -2, LANE.z0 - 5, LANE.half + 1, 8, LANE.z1 + 4), axis: 'z', dir: 1, from: LANE.z1 - 1, to: LANE.z0 + 2, speed: 9, u0: -LANE.half - 0.6, u1: LANE.half + 0.6, floor: 0, every: 2.7,
      cuts: [cut('door', -2.6), cut('hurdle'), cut('door', 2.6), cut('window', 0), cut('beam'), cut('door', 0), cut('hurdle'), cut('window', -2.4), cut('door', 2.8), cut('beam')] },
    // The court: from the left, then the right
    { zone: box(-COURT.half, -2, COURT.z0 - 1, COURT.half, 8, COURT.z1), axis: 'x', dir: 1, from: -COURT.half - 5, to: COURT.half + 5, speed: 8, u0: COURT.z1, u1: COURT.z0, floor: 0, every: 4.4,
      cuts: [cut('door', -98), cut('hurdle'), cut('door', -106), cut('beam')] },
    { zone: box(-COURT.half, -2, COURT.z0 - 5, COURT.half, 8, COURT.z1), axis: 'x', dir: -1, from: COURT.half + 5, to: -COURT.half - 5, speed: 8, u0: COURT.z1, u1: COURT.z0, floor: 0, every: 4.4,
      cuts: [cut('hurdle'), cut('door', -104), cut('window', -100), cut('door', -108)] },
  ],
  frame: { path: PICTURE_PATH, half: { x: 6.4, z: 6.4 }, tiles: 'road', start: box(-3.5, -1, PAD.z1 + 5.5, 3.5, 4, PAD.z1 - 9) },
  shutter: { eye: EYE, zone: box(-EYE_HALL.half, HIGH - 1, EYE_HALL.z0 - 3, EYE_HALL.half, HIGH + 9, EYE_HALL.z1), foot: box(-EYE_HALL.half, HIGH - 1, EYE_HALL.z1 + 3.5, EYE_HALL.half, HIGH + 5, EYE_HALL.z1), gone: ['eyewall'] },
  light: [LIGHT],
  pieces: DRIFTERS.map((d, i) => ({ mover: COVERS.length + i, what: d.what })),
};

const laneDecks = (): Block[] => {
  const out: Block[] = [];
  let z = LANE.z0;
  for (const [a, b] of [...LANE.gaps, [LANE.z1, LANE.z1] as [number, number]]) {
    out.push(deck(-LANE.half, LANE.half, a, z, 0, { look: 'plate' }));
    z = b;
  }
  return out;
};

const blocks: Block[] = [
  deck(-SET.half, SET.half, SET.z1, SET.z0, 0, { look: 'carpet' }),
  ...SET_WALLS.blocks,
  ...furniture('setprops'),
  ...SPANS,
  ...laneDecks(),
  deck(-COURT.half, COURT.half, COURT.z1, COURT.z0, 0, { look: 'lab' }),
  deck(-4, 4, PAD.z1, PAD.z0, 0, { look: 'plate' }),
  ...ROAD,
  deck(-5, 5, FAR_PAD.z1, FAR_PAD.z0, HIGH, { look: 'plate' }),
  deck(-EYE_HALL.half, EYE_HALL.half, EYE_HALL.z1, EYE_HALL.z0, HIGH, { look: 'marble' }),
  block('wall', box(-EYE_HALL.half, HIGH, EYE_HALL.z1, EYE_HALL.half, HIGH + 7, EYE_HALL.z1 + 1), { look: 'lab', group: 'eyewall' }),
  deck(DESK.x0, DESK.x1, DESK.z1, DESK.z0, HIGH, { look: 'lab' }),
  deck(-5, 5, PORCH.z1, PORCH.z0, HIGH, { look: 'marble' }),
  // The middle of everything: a hall of tall panels round a floor of tiles (CULL takes it apart)
  ...hallTiles(),
  ...hallWalls(2),
  // ...and in through its lens, a long way up (src/game/cullFull.ts INSIDE; src/render/cull.ts draws it)
  deck(-INSIDE.half, INSIDE.half, FIELD_MIDDLE.z - INSIDE.half, FIELD_MIDDLE.z + INSIDE.half, insideFloor(HIGH), { unseen: true }),
];

const area = (x0: number, x1: number, z0: number, z1: number, top: number): Box => box(x0, top - 1, z0, x1, top + 3, z1);
const checkpoints: Checkpoint[] = [
  { area: area(-3, 3, -33.5, -38, 0), spawn: { x: 0, y: 0, z: -35.5 }, yaw: 0 },
  { area: area(-4, 4, PAD.z0 - 0.5, PAD.z1, 0), spawn: { x: 0, y: 0, z: PAD.z0 - 2 }, yaw: 0 },
  { area: area(-5, 5, FAR_PAD.z0, FAR_PAD.z1, HIGH), spawn: { x: 0, y: HIGH, z: FAR_PAD.z0 - 6 }, yaw: 0 },
  { area: area(-6, 6, DESK.z0 - 1, DESK.z0 - 7, HIGH), spawn: { x: 0, y: HIGH, z: DESK.z0 - 3 }, yaw: 0 },
  { area: area(-6, 6, DESK.z1 + 6, DESK.z1, HIGH), spawn: { x: 0, y: HIGH, z: DESK.z1 + 3 }, yaw: 0 },
  { area: area(-5, 5, PORCH.z0, PORCH.z1 + 1, HIGH), spawn: { x: 0, y: HIGH, z: PORCH.z0 - 3 }, yaw: 0 },
];

const enemies: EnemySpawn[] = [
  // The panels: things to shoot past them
  { kind: 'drone', pos: { x: -3, y: 4, z: -62 } },
  { kind: 'sentry', pos: { x: 3, y: 0.6, z: -80 } },
  { kind: 'drone', pos: { x: 3, y: 4, z: -88 } },
  // The court
  { kind: 'hopper', pos: { x: -5, y: 0.6, z: -102 } },
  { kind: 'splitter', pos: { x: 5, y: 0.65, z: -106 } },
  // The picture: out over the road
  { kind: 'drone', pos: { x: 7, y: 5, z: -136 } },
  { kind: 'drone', pos: { x: 3, y: 7.5, z: -152 } },
  { kind: 'drone', pos: { x: -6, y: 9, z: -163 } },
  // The shutter's hall
  { kind: 'mine', pos: { x: -4, y: HIGH + 2, z: -205 } },
  { kind: 'mine', pos: { x: 4, y: HIGH + 2, z: -213 } },
  { kind: 'sentry', pos: { x: -6, y: HIGH + 0.6, z: -221 } },
  // The drift
  { kind: 'drone', pos: { x: -6, y: 16, z: -280 } },
  { kind: 'drone', pos: { x: 14, y: 21, z: -300 } },
  { kind: 'bomber', pos: { x: 8, y: 32, z: -318 } },
  { kind: 'drone', pos: { x: -8, y: 24, z: -340 } },
];

const trigger = (id: string, ...areas: Box[]): Trigger => ({ id, areas });

export const MISSION9: Level = {
  name: 'CULL',
  theme: {
    skyTop: '#02030a',
    skyHorizon: '#070818',
    fog: '#05060f',
    fogNear: 70,
    fogFar: 260,
    floor: '#a8acc4', // polished: you can see CULL in it
    wall: '#4a4e66',
    platform: '#8a90ac',
    block: '#6a6e88',
    water: '#404050',
    ambient: { sky: '#a8b4e8', ground: '#4a3a6a', intensity: 1.25 },
    sun: { colour: '#dfe6ff', intensity: 2.1, from: [22, 30, 14] },
  },
  blocks,
  spawn: { x: 0, y: 0, z: 7 },
  spawnYaw: 0,
  killY: -20,
  checkpoints,
  enemies,
  pickups: [
    { pos: { x: 0, y: 0.5, z: -37 }, big: false },
    { pos: { x: 0, y: 0.5, z: -90 }, big: false },
    { pos: { x: 7, y: 0.5, z: -110 }, big: false },
    { pos: { x: 0, y: HIGH + 0.5, z: -181 }, big: false },
    { pos: { x: 8, y: HIGH + 0.5, z: -213 }, big: false },
    { pos: { x: 12, y: HIGH + 0.5, z: -261 }, big: true },
    { pos: { x: -13, y: 14.5, z: -286 }, big: false },
    { pos: { x: 6, y: 25.6, z: -322 }, big: false },
    { pos: { x: 3, y: HIGH + 0.5, z: PORCH.z0 - 3 }, big: true },
  ],
  doors: [],
  water: [],
  goal: null,
  boss: {
    kind: 'cull',
    pos: { x: 0, y: HIGH, z: (HALL.z0 + HALL.z1) / 2 },
    // (it ranges over the whole broken field)
    arena: [{ x: FIELD.x0 + 1, y: HIGH, z: FIELD.z0 + 1 }, { x: FIELD.x1 - 1, y: HIGH, z: FIELD.z1 - 1 }],
  },
  triggers: [
    trigger('set', area(-SET.half, SET.half, -4, SET.z1, 0)),
    trigger('panels', area(-5, 5, -34, -40, 0)),
    trigger('court', area(-9, 9, COURT.z0 - 1, COURT.z0 - 5, 0)),
    trigger('picture', area(-4, 4, PAD.z0 - 0.5, PAD.z1, 0)),
    trigger('shutter', area(-9, 9, EYE_HALL.z0, EYE_HALL.z0 - 5, HIGH)),
    trigger('drift', area(-9, 9, DESK.z1 + 6, DESK.z1, HIGH)),
    trigger('door', area(-5, 5, PORCH.z0, PORCH.z1, HIGH)),
  ],
  notes: [{ id: 'frustum', pos: { x: -8, y: HIGH + 1.5, z: -230.5 }, yaw: 0 }],
  props: [],
  anchors: [],
  movers: [...COVERS, ...PIECES.map((d) => ({ boxes: [d.box], by: d.by, time: d.time, wait: 0.2 }))],
  cosmos: COSMOS_SPEC,
  scenery: { seed: 9, wallsFrom: 99, skyline: false, mesas: false, birds: 0, dust: '#c8d0ff' },
};
