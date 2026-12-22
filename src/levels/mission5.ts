// MISSION 5: DRAW DISTANCE (docs/story.md). FOG's marsh: past the light, the world hasn't been drawn. RAY's tower had
// you keep out of the light; here it's all there is to stand on (src/game/glow.ts). The way in, following Pip's beeps:
//   the landing      the last solid ground, a brazier, and the first lantern: shoot it and a jetty draws in under it
//   the causeway     two lanterns, burning down, and boards between them that go when they do
//   the drowned village   over its roofs by lamplight; lights that aren't lanterns
//   the ferry        a raft with a lamp on it, across the black water: what's in the way only draws in as you get there
//   the bell tower   up the inside by three lanterns, out of the top of the fog into the evening: a fight in the bell
//                    loft, then ring it, and see how big the thing down there is
//   the dive         off the top, into the pool
//   the run          an ember in your hands, the ground drawing in round you as you go, and FOG behind you
//   the grove        FOG
// x: east, z: south; it goes north (-z).
import type { Box, Vec3 } from '../game/collision';
import type { EnemyKind, EnemySpawn } from '../game/enemies';
import { GROWN } from '../game/enemies';
import type { LampSpot } from '../game/glow';
import type { Block, BlockKind, Checkpoint, Level, PickupSpawn, Placed, Theme, Trigger } from '../game/level';
import { SEAL } from '../game/turn';
import type { MoverSpec } from '../game/watch';

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const blocks: Block[] = [];
const enemies: EnemySpawn[] = [];
const pickups: PickupSpawn[] = [];
const checkpoints: Checkpoint[] = [];
const triggers: Trigger[] = [];
const notes: Placed[] = [];
const lamps: LampSpot[] = [];
const embers: Vec3[] = [];
const lures: Vec3[] = [];

type R2 = [number, number];
const span = (x: R2, y: R2, z: R2): Box => ({ min: v(Math.min(...x), Math.min(...y), Math.min(...z)), max: v(Math.max(...x), Math.max(...y), Math.max(...z)) });
const box = (kind: BlockKind, x: R2, y: R2, z: R2, more: Partial<Block> = {}) => void blocks.push({ kind, ...span(x, y, z), ...more });
/** The black water, and how far under it you're gone; how deep solid ground goes. */
export const WATER_Y = -1.6;
const BED = -6;
/** The top of the fog: over it, the evening. */
export const FOG_TOP = 19;
const ground = (x: R2, z: R2, y = 0, look: Block['look'] = 'mud') => box('floor', x, [BED, y], z, { look });
const deck = (x: R2, z: R2, y = 0) => box('floor', x, [y - 0.4, y], z, { look: 'planks' });
/** A board that's only there by lamplight. */
const drawn: Vec3[] = [];
const board = (x: number, y: number, z: number, w = 2.4, d = 2.4) => {
  drawn.push(v(x, y, z));
  box('platform', [x - w / 2, x + w / 2], [y - 0.35, y], [z - d / 2, z + d / 2], { look: 'planks', drawn: true });
};
const lantern = (x: number, y: number, z: number, radius = 10, more: Partial<LampSpot> = {}) => void lamps.push({ at: v(x, y, z), radius, ...more });
const brazier = (x: number, z: number, y = 0, more: Partial<LampSpot> = {}) => void lamps.push({ at: v(x, y + 1.7, z), radius: 11, keeps: true, ...more });
const STAND: Partial<Record<EnemyKind, number>> = { drone: 2.6, hopper: 0.55, rammer: 0.55 * GROWN, mine: 1.4, sentry: 0.7, splitter: 0.8, warden: 0.8, burrower: 0 };
const foe = (kind: EnemyKind, x: number, y: number, z: number) => void enemies.push({ kind, pos: v(x, y + (STAND[kind] ?? 1), z) });
const health = (x: number, y: number, z: number, big = false) => void pickups.push({ pos: v(x, y + 0.75, z), big });
const checkpoint = (x: R2, y: number, z: R2, yaw: number, at?: Vec3) => void checkpoints.push({ area: span(x, [y - 1, y + 3], z), spawn: at ?? v((x[0] + x[1]) / 2, y, (z[0] + z[1]) / 2), yaw });
const say = (id: string, x: R2, y: R2, z: R2) => void triggers.push({ id, areas: [span(x, y, z)] });

// --- The landing ---
ground([-7, 7], [-26, 10]);
ground([-9.5, -7], [-19, 2], -0.4);
for (const [x, z, h] of [[-5, -8, 7], [5.6, -13, 9], [-6, -21, 8], [6, 4, 8]]) box('block', [x - 0.45, x + 0.45], [0, h], [z - 0.45, z + 0.45], { look: 'bark' });
box('block', [3, 4.6], [0, 1.1], [-6.6, -5], { look: 'wood' });
brazier(-3.6, -3, 0, { lit: true });
foe('hopper', 2.5, 0, -17); foe('hopper', -2, 0, -22);
say('marsh', [-7, 7], [-1, 4], [-16, -11]);
lantern(3, 2.4, -34, 11);
for (const z of [-28, -31.6, -35.2, -38.8, -42.4]) board(0, 0, z, 2.8, 2.6);
// The first islet
ground([-5, 5], [-54.5, -44.6]);
brazier(-3.4, -50);
foe('drone', 1, 0, -52);
checkpoint([-5, 5], 0, [-54, -46], 0, v(1, 0, -48));
say('causeway', [-5, 5], [-1, 4], [-54, -45]);

// --- The causeway ---
const WAY: [number, number][] = [[0.5, -57], [0, -60.6], [-1.4, -64.2], [-3.2, -67.7], [-5.2, -71.1], [-7.2, -74.5], [-9, -78], [-10.6, -81.6], [-11.6, -85.3], [-12, -89]];
WAY.forEach(([x, z], i) => board(x, i % 3 === 1 ? 0.35 : 0, z));
lantern(2.6, 2.6, -63.5, 10.5);
lantern(-5, 2.6, -81, 11.5);
lures.push(v(4.5, 1.9, -73));
foe('drone', -2, 1, -72);

// --- The drowned village: its landing, then over the roofs ---
deck([-18, -6], [-119, -91]);
for (const [x, z] of [[-17, -92], [-7, -92], [-17, -118], [-7, -105], [-17, -105]]) box('block', [x - 0.3, x + 0.3], [BED, 0.9], [z - 0.3, z + 0.3], { look: 'bark' });
box('block', [-17.6, -13.4], [0, 3.4], [-110, -103], { look: 'planks' }); // a hut, on the deck
brazier(-8, -95);
lantern(-12, 2.6, -114, 9, { burn: 30 });
foe('hopper', -9, 0, -104); foe('hopper', -11, 0, -110); foe('sentry', -15.5, 3.4, -106.5); foe('drone', -10, 0, -115);
health(-16.5, 0, -101);
checkpoint([-18, -6], 0, [-98, -91], 0, v(-11.5, 0, -93.5));
say('village', [-18, -6], [-1, 4], [-98, -92]);
box('block', [-10.6, -7.6], [0, 1.7], [-120.6, -117.4], { look: 'wood' });
const hut = (x: R2, top: number, z: R2) => {
  box('block', x, [-0.6, top], z, { look: 'planks' });
  for (const a of x) for (const b of z) box('block', [a - 0.25, a + 0.25], [BED, top + 0.5], [b - 0.25, b + 0.25], { look: 'bark' });
};
hut([-16, -8], 3.4, [-129, -121]);
lantern(-8, 6, -132.5, 10);
foe('hopper', -13, 3.4, -126);
board(-9, 3.6, -131.6); board(-6, 3.9, -134.8);
hut([-4, 4], 4, [-143, -135]);
foe('sentry', 2, 4, -141); foe('drone', 0, 4, -139);
lures.push(v(9, 5.8, -139));
deck([5.4, 12], [-141, -137], 4);
health(10.8, 4, -139, true);
lantern(-3.5, 6.4, -149, 10.5);
board(-0.6, 4, -146); board(1, 3.6, -149.6); board(3.4, 3.2, -153);
hut([1, 10], 3, [-164, -156]);
foe('hopper', 8, 3, -160); foe('hopper', 3.5, 3, -162);
// (A Ray Line over to an old jetty: something somebody left)
export const ANCHORS: Vec3[] = [v(-14, 8, -146)];
deck([-19, -14], [-151, -146], 3);
notes.push({ id: 'distance', pos: v(-17, 3.9, -149), yaw: 0 });
lantern(-15, 5, -152, 7, { keeps: true });

// --- The ferry ---
deck([0, 12], [-176, -164]);
box('block', [8, 11], [0, 1.6], [-167.4, -164], { look: 'wood' });
brazier(1.4, -170);
health(11, 0, -174);
checkpoint([0, 12], 0, [-176, -166], 0, v(4.5, 0, -170));
say('ferry', [0, 12], [-1, 4], [-176, -165]);
export const FERRY = { z0: -176.3, z1: -181.7, by: -58 };
export const movers: MoverSpec[] = [{ boxes: [span([3.4, 8.6], [-0.5, 0], [FERRY.z0, FERRY.z1])], by: v(0, 0, FERRY.by), time: 21, wait: 0.7, ferry: true }];
lamps.push({ at: v(8.3, 2.3, FERRY.z1 + 0.3), radius: 10, on: 0, lit: true, keeps: true });
/** What's across its way, drawn in as it gets there: logs to jump, wrecks to get round (`side`: which half they fill). */
export const SNAGS: { z: number; side: 0 | -1 | 1 }[] = [{ z: -192, side: 0 }, { z: -201, side: 1 }, { z: -209, side: -1 }, { z: -217, side: 0 }, { z: -224, side: 1 }, { z: -231.5, side: 0 }];
for (const s of SNAGS) {
  if (!s.side) box('block', [0, 12], [0.15, 0.85], [s.z - 0.3, s.z + 0.3], { look: 'bark', drawn: true });
  else box('block', s.side > 0 ? [6, 12.5] : [-0.5, 6], [0.15, 4.2], [s.z - 0.5, s.z + 0.5], { look: 'wood', drawn: true });
}
foe('drone', 13, 1, -197); foe('drone', -1, 1, -205); foe('drone', 13, 1.5, -213); foe('drone', -1, 1, -221); foe('drone', 12, 1, -228);
// The far side
const FAR = FERRY.z1 + FERRY.by; // (its bow, there)
deck([0, 12], [-257, FAR - 0.3]);
brazier(1.4, -244);
foe('hopper', 9, 0, -249); foe('warden', 5, 0, -252);
checkpoint([0, 12], 0, [-247, FAR - 0.3], 0, v(6, 0, -242));
say('tower', [0, 12], [-1, 4], [-250, FAR - 0.3]);

// --- The bell tower ---
export const TOWER = { x: 6, z: -268, half: 11, roof: 26 };
const T = TOWER;
{
  const x0 = T.x - T.half, x1 = T.x + T.half, z0 = T.z - T.half, z1 = T.z + T.half;
  ground([x0, x1], [z0, z1], 0, 'cobbles');
  const wall = (x: R2, y: R2, z: R2) => box('wall', x, y, z, { look: 'cobbles' });
  wall([x0 - 1, x0], [BED, T.roof], [z0 - 1, z1 + 1]);
  wall([x1, x1 + 1], [BED, T.roof], [z0 - 1, z1 + 1]);
  wall([x0, x1], [BED, T.roof], [z0 - 1, z0]);
  wall([x0, T.x - 2.2], [BED, T.roof], [z1, z1 + 1]);
  wall([T.x + 2.2, x1], [BED, T.roof], [z1, z1 + 1]);
  wall([T.x - 2.2, T.x + 2.2], [4.6, T.roof], [z1, z1 + 1]);
  box('block', [T.x - 1, T.x + 1], [0, 3], [T.z - 1, T.z + 1], { look: 'rock' }); // the old bell's stand
}
/** The way up: round the inside, by lamplight, with a landing every third of the way. (Each a point on the stair:
 *  it's three steps from one to the next.) */
export const STEPS: { at: Vec3; solid: boolean }[] = Array.from({ length: 21 }, (_, i) => {
  const a = Math.PI - 0.5 + (i * Math.PI) / 6, solid = i === 6 || i === 13;
  return { at: v(T.x + Math.sin(a) * 7.8, 1.2 * (i + 1), T.z + Math.cos(a) * 7.8), solid };
});
// (From the floor to the first, between each and the next, and off the last to the roof)
for (let k = -2; k <= 61; k++) {
  if (k % 3 === 0 && k >= 0 && k <= 60) continue;
  const a = Math.PI - 0.5 + (k * Math.PI) / 18;
  board(T.x + Math.sin(a) * 7.8, 1.2 + k * 0.4, T.z + Math.cos(a) * 7.8, 2.5, 2.5);
}
for (const { at, solid } of STEPS) {
  if (solid) box('platform', [at.x - 2.1, at.x + 2.1], [at.y - 0.5, at.y], [at.z - 2.1, at.z + 2.1], { look: 'cobbles' });
  else board(at.x, at.y, at.z, 2.5, 2.5);
}
lantern(T.x, 4.8, T.z, 10.5, { burn: 24 });
lantern(T.x, 13.2, T.z, 10.5, { burn: 24 });
lantern(T.x, 21.4, T.z, 10.5, { burn: 24 });
brazier(T.x + 8.5, T.z - 8.5);
for (const i of [6, 13]) {
  const s = STEPS[i].at;
  checkpoint([s.x - 2.1, s.x + 2.1], s.y, [s.z - 2.1, s.z + 2.1], Math.atan2(s.x - T.x, s.z - T.z), s);
}
health(T.x - 8.5, 0, T.z - 8);
foe('hopper', T.x - 6, 0, T.z - 5); foe('drone', T.x + 4, 6, T.z); foe('drone', T.x - 4, 15, T.z);
say('climb', [T.x - 9, T.x + 9], [-1, 3], [T.z + 2, T.z + 10.5]);
// The bell loft: the hatch the last steps come up through, the roof round it
const lasts = STEPS.slice(-3).map((s) => s.at);
export const HATCH = { x0: Math.min(...lasts.map((s) => s.x)) - 1.6, x1: Math.max(...lasts.map((s) => s.x)) + 1.6, z0: Math.min(...lasts.map((s) => s.z)) - 1.6, z1: Math.max(...lasts.map((s) => s.z)) + 1.6 };
{
  const x0 = T.x - T.half - 1, x1 = T.x + T.half + 1, z0 = T.z - T.half - 1, z1 = T.z + T.half + 1, h = HATCH, y: R2 = [T.roof - 0.6, T.roof];
  const slab = (x: R2, z: R2) => { if (x[1] - x[0] > 0.05 && z[1] - z[0] > 0.05) box('floor', x, y, z, { look: 'cobbles' }); };
  slab([x0, x1], [z0, h.z0]); slab([x0, x1], [h.z1, z1]); slab([x0, h.x0], [h.z0, h.z1]); slab([h.x1, x1], [h.z0, h.z1]);
  const rail = (x: R2, z: R2) => box('wall', x, [T.roof, T.roof + 1.2], z, { look: 'cobbles' });
  rail([x0, x0 + 0.5], [z0, z1]); rail([x1 - 0.5, x1], [z0, z1]); rail([x0, x1], [z1 - 0.5, z1]);
  rail([x0, T.x - 2.5], [z0, z0 + 0.5]); rail([T.x + 2.5, x1], [z0, z0 + 0.5]);
  box('block', [T.x - 2.5, T.x + 2.5], [T.roof, T.roof + 2.4], [z0, z0 + 0.5], { look: 'wood', group: 'bellgate' });
  // The bell, hung over the way off
  for (const s of [-1, 1]) box('block', [T.x + s * 3.4 - 0.4, T.x + s * 3.4 + 0.4], [T.roof, T.roof + 6.6], [z0 + 1, z0 + 1.8], { look: 'bark' });
  box('block', [T.x - 4, T.x + 4], [T.roof + 6.6, T.roof + 7.2], [z0 + 0.9, z0 + 1.9], { look: 'bark' });
}
export const BELL = v(T.x, T.roof + 4.7, T.z - T.half + 0.4);
/** The loft's fight, THE RINGER (src/levels/champions.ts). */
export const LOFT = v(T.x + 1, T.roof, T.z - 1.6);
health(T.x + 9.8, T.roof, T.z + 9.8, true);
say('above', [T.x - 12, T.x + 12], [T.roof - 1, T.roof + 5], [T.z - 12, T.z + 12]);

// --- The dive, and the bank ---
export const POOL = { x0: T.x - 9, x1: T.x + 9, z0: -297, z1: T.z - T.half - 1, y: -0.4 };
{
  const p = POOL;
  box('floor', [p.x0 - 1, p.x1 + 1], [BED, -2.6], [p.z0, p.z1], { look: 'mud' });
  box('floor', [p.x0 - 1, p.x0], [BED, 0.2], [p.z0, p.z1], { look: 'rock' });
  box('floor', [p.x1, p.x1 + 1], [BED, 0.2], [p.z0, p.z1], { look: 'rock' });
}
lantern(-1.5, 2.6, -290, 15, { keeps: true, lit: true });
ground([-3, 15], [-310, -297]);
brazier(0, -300, 0, { lit: true });
health(13, 0, -299);
checkpoint([-3, 15], 0, [-309, -297], 0, v(6, 0, -301));
say('bank', [-3, 15], [-1, 3], [-304, -297]);

// --- The run ---
embers.push(v(6, 1.2, -306.5));
export const RUN: Vec3[] = [];
{
  let x = 6;
  for (let i = 0; i < 9; i++) { x = 6 - 9 * Math.sin(i * 0.36 + 0.3); RUN.push(v(x, [0, 0.4, 0.9, 1.3, 0.9, 0.5, 0.9, 0.4, 0][i], -312.4 - i * 4.2)); }
  RUN.forEach((p) => board(p.x, p.y, p.z, 2.7, 2.7));
}
const ISLE = v(2, 0, -354.5);
ground([ISLE.x - 4.5, ISLE.x + 4.5], [ISLE.z - 4, ISLE.z + 3.6]);
embers.push(v(ISLE.x, 1.2, ISLE.z));
checkpoint([ISLE.x - 4.5, ISLE.x + 4.5], 0, [ISLE.z - 4, ISLE.z + 3.6], 0, v(ISLE.x, 0, ISLE.z + 1.5));
const RUN2: Vec3[] = [];
for (let i = 0; i < 10; i++) RUN2.push(v(2 + 8 * Math.sin(i * 0.4 + 0.2) - i * 0.25, [0, 0.5, 1, 1.5, 2, 1.4, 1.8, 1.2, 0.6, 0][i], -361.2 - i * 4.3));
RUN2.forEach((p) => board(p.x, p.y, p.z, 2.7, 2.7));
export const CHASE: Vec3[] = [v(6, 0, -304), ...RUN, ISLE, ...RUN2, v(0, 0, -410)];
say('run', [-3, 15], [-1, 3], [-309, -305]);

// --- The grove ---
export const GROVE = { x: 0, z: -434, round: 19 };
const G = GROVE;
ground([-5, 5], [-416, -402]);
brazier(-3.6, -408, 0, { lit: true });
health(3.6, 0, -405, true);
checkpoint([-5, 5], 0, [-411, -402], 0, v(0, 0, -406));
say('pond', [-5, 5], [-1, 3], [-411, -404]);
// (Round: rows of it, and dead trees shoulder to shoulder about it)
for (let i = -10; i < 10; i++) {
  const zz = Math.max(Math.abs(i), Math.abs(i + 1)) * 2 - 1, w = Math.sqrt(Math.max(4, 21 * 21 - zz * zz));
  box('floor', [G.x - w, G.x + w], [BED, 0], [G.z + i * 2, G.z + i * 2 + 2], { look: 'mud' });
}
for (let i = 0; i < 40; i++) {
  const a = ((i + 0.5) / 40) * Math.PI * 2, x = G.x + Math.sin(a) * (G.round + 0.9), z = G.z + Math.cos(a) * (G.round + 0.9);
  if (Math.abs(x) < 3.4 && z > G.z) continue; // the way in
  const low = Math.cos(a) < -0.35; // (cut down to stumps on the far side: that's where it'll stand)
  box('wall', [x - 1.6, x + 1.6], [BED, low ? 1.5 : 7 + (i % 4)], [z - 1.6, z + 1.6], { look: 'bark' });
}
box('block', [-4, 4], [-2, 8], [G.z + G.round - 0.6, G.z + G.round + 0.4], { look: 'bark', group: SEAL });
/** Its lanterns, and its standing stones (they keep its breath off you). */
export const LANTERNS: Vec3[] = Array.from({ length: 6 }, (_, i) => { const a = ((i + 0.5) / 6) * Math.PI * 2; return v(G.x + Math.sin(a) * 11, 2.3, G.z + Math.cos(a) * 11); });
export const STONES: Vec3[] = [v(-6.4, 0, G.z - 5), v(6, 0, G.z - 3), v(2.8, 0, G.z - 9), v(-7.5, 0, G.z + 5), v(7.5, 0, G.z + 5), v(-3, 0, G.z + 1)];
for (const s of STONES) box('block', [s.x - 0.8, s.x + 0.8], [0, 3.6], [s.z - 0.6, s.z + 0.6], { look: 'rock' });
const arena: Vec3[] = [];
for (let x = -13; x <= 13; x++) for (let z = -13; z <= 13; z++) if (Math.hypot(x, z) < 13.5) arena.push(v(G.x + x, 0, G.z + z));

export const MISSION5_THEME: Theme = {
  skyTop: '#2b3a6a',
  skyHorizon: '#f0a070', // evening, over the top of it
  fog: '#50686a',
  fogNear: 1.5,
  fogFar: 17,
  floor: '#6a6a50',
  wall: '#5a5a4a',
  platform: '#9a7a50',
  block: '#6a6a5a',
  water: '#1c3236',
  sun: { colour: '#ffc090', intensity: 1.1, from: [-26, 16, -20] },
  ambient: { sky: '#a8c0c4', ground: '#2a3430', intensity: 1.0 },
};

export const MISSION5: Level = {
  name: 'DRAW DISTANCE',
  theme: MISSION5_THEME,
  blocks,
  spawn: v(0, 0, 6),
  spawnYaw: 0,
  killY: -3.4,
  checkpoints,
  enemies,
  pickups,
  doors: [],
  water: [span([POOL.x0, POOL.x1], [-2.6, POOL.y], [POOL.z0, POOL.z1])],
  goal: null,
  boss: { kind: 'fog', pos: v(G.x, 0, G.z), arena, lanterns: LANTERNS, perches: STONES },
  triggers,
  notes,
  movers,
  anchors: ANCHORS,
  glow: { lamps, embers, lures, top: FOG_TOP, bell: BELL, chase: CHASE },
};
