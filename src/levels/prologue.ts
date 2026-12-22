// PROLOGUE: THE UNFOLDING (docs/story.md). Downtown, the first game's opening street, the morning it got deeper. It
// starts as the first game was: a drawing, side on, along a line (toward +X). Then it folds open (src/game/unfold.ts):
//   the page (crates to jump, a hole, the first machines, a beam to slide under) → the end of the page →
//   the street (north, toward -Z, coming up as you get to it) → the painted street right across it (round the back,
//   down the alley: what's holding it up?) and over the cut on it → the square, and what was behind things →
//   the cull line: look back, and there's no back there. Then it comes for you, but only when you're not looking:
//   run; hold it off with a look while a shutter winds up; planks that are only there while you look at THEM →
//   the last bridge, and Rivet's.
// Lines and hints: src/story/script.ts. Drawn: src/render/unfold.ts (the page, the fold, the painted street, the
// shutters), src/render/downtown.ts (what's in the street).
import type { Box, Vec3 } from '../game/collision';
import type { EnemyKind, EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level, PickupSpawn, Placed, Trigger } from '../game/level';
import { standHeight } from '../game/miniboss';
import type { Section, ShutterSpec, UnfoldSpec } from '../game/unfold';

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const span = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Box => ({ min: v(Math.min(x0, x1), y0, Math.min(z0, z1)), max: v(Math.max(x0, x1), y1, Math.max(z0, z1)) });
const blocks: Block[] = [], enemies: EnemySpawn[] = [], pickups: PickupSpawn[] = [], checkpoints: Checkpoint[] = [], triggers: Trigger[] = [], props: Placed[] = [];
const box = (kind: BlockKind, b: Box, more: Partial<Block> = {}) => blocks.push({ kind, ...b, ...more });
const foe = (kind: EnemyKind, x: number, z: number, y = 0) => enemies.push({ kind, pos: v(x, y + standHeight(kind), z) });
const prop = (id: string, x: number, z: number, yaw = 0, y = 0) => props.push({ id, pos: v(x, y, z), yaw });
const cue = (id: string, area: Box) => triggers.push({ id, areas: [area] });
const save = (area: Box, spawn: Vec3, yaw = 0) => checkpoints.push({ area, spawn, yaw });
const health = (x: number, z: number, y = 0, big = false) => pickups.push({ pos: v(x, y + 0.75, z), big });
const EAST = Math.PI / 2, WEST = -Math.PI / 2;

/** How tall the houses are; how deep the street goes down. */
const TALL = 12, DOWN = -14;
/** Half the street: the road, and out to the houses. */
const ROAD = 4.6, HALF = 7;

// --- The page ---
export const PAGE = {
  x0: -58, x1: 0, half: 1.6, spawn: -54, high: 16,
  crates: [[-46, -44, 1], [-39, -37, 1], [-37, -35, 2]] as [number, number, number][],
  hole: [-31.5, -28.7] as [number, number],
  beam: [-14, -10.6] as [number, number],
};
{
  const P = PAGE, h = P.half, page = { group: 'page', unseen: true };
  for (const [a, b] of [[P.x0, P.hole[0]], [P.hole[1], HALF]]) box('floor', span(a, b, -3, 0, h, -h), { unseen: true });
  box('wall', span(P.x0 - 1, P.x0, -3, P.high, h, -h), { unseen: true });
  box('wall', span(P.x1 + 2, P.x1 + 3, -3, P.high, h, -h), page);
  // (the wall it's all drawn on: solid, both ways, but for the part that opens)
  box('wall', span(P.x0, -HALF, 0, P.high, -h, -h - 0.4), { unseen: true });
  for (const [a, b, top] of P.crates) box('block', span(a, b, 0, top, h, -h), { unseen: true });
  box('platform', span(P.beam[0], P.beam[1], 1, 3.4, h, -h), { unseen: true });
  cue('jump', span(-50, -47, -1, 6, h, -h));
  cue('shoot', span(-28, -26, -1, 6, h, -h));
  cue('slide', span(-18, -15.6, -1, 6, h, -h));
  cue('page', span(-7, -4, -1, 6, h, -h));
  save(span(-28.4, -24, -1, 3, h, -h), v(-27.4, 0.02, 0), WEST);
  save(span(-10, -5, -1, 3, h, -h), v(-9, 0.02, 0), WEST);
  foe('hopper', -20.5, 0); foe('hopper', -17, 0); foe('hopper', -7.5, 0);
}

// --- The street ---
const sections: Section[] = [];
/** A stretch of street, `z0` (south) to `z1`: road, pavements, houses. It comes up when you're at `at`. */
function street(id: string, z0: number, z1: number, at: number, o: { w?: number; road?: [number, number][]; west?: [number, number][]; east?: [number, number][] } = {}): void {
  const w = o.w ?? HALF;
  sections.push({ id, z0, z1, at });
  for (const [a, b] of o.road ?? [[z0, z1]]) {
    box('floor', span(-ROAD, ROAD, -3, 0, a, b), { group: `${id}:road` });
    for (const s of [-1, 1]) box('block', span(s * ROAD, s * w, -3, 0, a, b), { group: `${id}:road` });
  }
  for (const [a, b] of o.west ?? [[z0, z1]]) box('wall', span(-w, -w - 10, DOWN, TALL, a, b), { group: `${id}:west` });
  for (const [a, b] of o.east ?? [[z0, z1]]) box('wall', span(w, w + 10, DOWN, TALL, a, b), { group: `${id}:east` });
}
/** Crates in the road, `n` high. */
const crates = (id: string, x: number, z: number, n = 1) => {
  box('block', span(x - 1, x + 1, 0, n, z + 1, z - 1), { group: `${id}:pop`, unseen: true });
  for (let i = 0; i < n; i++) prop('crate', x, z, 0, i);
};
/** A parked car, its bonnet north: 2 m wide, 4 long, `z` its cabin's middle. */
const car = (id: string, x: number, z: number) => {
  box('block', span(x - 1, x + 1, 0, 1.1, z + 1, z - 3), { group: `${id}:pop`, unseen: true });
  box('block', span(x - 1, x + 1, 1.1, 1.9, z + 1, z - 1), { group: `${id}:pop`, unseen: true });
  prop('car', x, z);
};
const lamps = (...zs: number[]) => { for (const z of zs) { prop('lamppost', -5.8, z, EAST); prop('lamppost', 5.8, z, WEST); } };
const dashes = (z0: number, z1: number) => { for (let z = z0; z > z1; z -= 4) prop('dash', 0, z); };

// The first of it: right through where the page was
street('a', -1.6, -13, 0);
street('b', -13, -26, -1, { west: [[-13, -22]] });
lamps(-5, -19); dashes(-4, -24);
crates('a', -5.6, -10); crates('b', 2.6, -16); crates('b', 4.6, -16, 2); car('b', -5.2, -15);
prop('hydrant', 5.8, -8, WEST); prop('newsbox', -5.8, -7.5, EAST); prop('cafe', 5.8, -12, WEST);
prop('blade:DONUTS:#d8508a', -HALF + 1, -11, EAST); prop('blade:BOOKS:#2a6a5a', HALF - 1, -14, WEST); prop('blade:ARCADE:#5a3ac0', -HALF + 1, -19, EAST);
foe('hopper', 2, -20); foe('hopper', -2, -22); foe('drone', 1, -22, 2.4);
save(span(-HALF, HALF, -1, 3, -2, -9), v(0, 0.02, -3.5));
cue('street', span(-HALF, HALF, -1, 6, -3, -8));

/** The painted street: how high it is, and where. Its bottom part's a shop front with the glass out: `sill` high. */
export const SET = { z: -26, thick: 0.5, high: 13.8, sill: 3.8, half: HALF, strip: -30, far: -40.2 };
box('wall', span(-HALF, HALF, 0, SET.high, SET.z, SET.z - SET.thick), { group: 'b:set', unseen: true });
cue('painted', span(-HALF, HALF, -1, 6, -20.5, -26));
// Down the alley, and round behind it
sections.push({ id: 'c', z0: -22, z1: SET.strip, at: -12 });
box('block', span(-HALF, -HALF - 6, -3, 0, -22, SET.strip), { group: 'c:road', look: 'cobbles' });
box('block', span(-HALF, HALF, -3, 0, -26, SET.strip), { group: 'c:road', look: 'cobbles' });
box('wall', span(-HALF - 6, -HALF - 10, DOWN, TALL, -22, SET.strip), { group: 'c:west' });
box('wall', span(HALF, HALF + 10, DOWN, TALL, -26, SET.strip), { group: 'c:east' });
prop('dumpster', -HALF - 4.9, -25, EAST);
cue('behind', span(-HALF - 6, HALF, -1, 6, -27.2, SET.strip));
save(span(-HALF - 6, HALF, -1, 3, -26.8, SET.strip), v(-9, 0.02, -28.5), WEST);
box('platform', span(-0.7, 0.7, 0, 3, -27.4, -28.4), { group: 'b:brace', breakable: 7, unseen: true });
box('platform', span(-HALF, HALF, -0.4, 0, SET.strip, SET.far), { group: 'set-down', unseen: true });

// The square: what was behind things
street('d', SET.far, -54, -24, { w: 12 });
street('e', -54, -68, -24, { w: 12 });
prop('fountain', 0, -55); box('block', span(-1.9, 1.9, 0, 1, -53.1, -56.9), { group: 'e:pop', unseen: true });
crates('d', -8, -47); crates('d', -10, -47, 2); crates('e', 8, -60); crates('e', 8, -62, 2); car('d', 9.6, -47); car('e', -9.6, -61);
prop('busstop', 10.6, -53, WEST); prop('cafe', -10.4, -54, EAST); prop('bin', -10.6, -57, EAST);
prop('blade:FIZZ:#2a7ac8', -11, -50, EAST); prop('blade:LAUNDRY:#2a7ac8', 11, -58, WEST);
prop('lamppost', -10.8, -44, EAST); prop('lamppost', 10.8, -44, WEST); prop('lamppost', -10.8, -65, EAST); prop('lamppost', 10.8, -65, WEST);
foe('hopper', -4, -51); foe('hopper', 5, -52); foe('hopper', -7, -58); foe('hopper', 3, -62);
foe('drone', -5, -60, 2.6); foe('drone', 6, -57, 3); foe('drone', 0, -64, 2.8);
health(-10, -47, 2, true); health(8, -62, 2);
save(span(-12, 12, -1, 3, SET.far, -49), v(0, 0.02, -43));
cue('square', span(-12, 12, -1, 6, SET.far - 1, -50));

// The cull line; and what comes up the street after you
street('f', -68, -82, -50);
street('g', -82, -96, -50);
prop('zebra', -3, -70); prop('zebra', -1, -70); prop('zebra', 1, -70); prop('zebra', 3, -70); prop('signal', 5.8, -71, WEST);
lamps(-76, -92); dashes(-74, -95);
cue('cull', span(-HALF, HALF, -1, 6, -72, -75));
save(span(-HALF, HALF, -1, 3, -72, -78), v(0, 0.02, -74));
cue('run', span(-HALF, HALF, -1, 6, -81, -84));
for (const x of [-6, -4, -2, 0, 2, 4, 6]) crates('g', x, -87);
prop('newsbox', 5.8, -80, WEST); prop('hydrant', -5.8, -80, EAST); prop('manhole', 1.5, -78);

const shutters: ShutterSpec[] = [];
/** A roller shutter right across, and the plate that winds it (a thing on it, if it has one, is up over it). */
const shutter = (id: string, z: number, time: number) => {
  const g = `shutter${shutters.length}`;
  box('platform', span(-HALF, HALF, 0, 4.2, z, z - 0.5), { group: g, unseen: true });
  box('wall', span(-HALF, HALF, 4.2, TALL, z + 0.4, z - 0.9), { group: `${id}:over` });
  shutters.push({ group: g, plate: span(-1.6, 1.6, 0, 3, z + 5, z + 1.8), time });
};
export const FRONT = { start: -64, end: -168, speed: 5.4 };
street('h', -96, -110, -80);
for (const x of [-5.6, 0, 5.6]) prop('scaffold', x, -99);
box('platform', span(-HALF, HALF, 1, 3, -98, -100), { group: 'h:pop', look: 'planks' });
shutter('h', -109.5, 5);
cue('shutter', span(-HALF, HALF, -1, 6, -101, -109));
save(span(-HALF, HALF, -1, 3, -101, -106), v(0, 0.02, -101.6));

// Planks that are only there while you look at them
street('i', -110, -138, -98, { road: [[-110, -114], [-121, -126], [-134, -138]] });
const plank = (x: number, z0: number, z1: number, half = 1.6) => {
  // (in short lengths: each is only there while you look at it)
  const n = Math.round((z0 - z1) / 2), l = (z0 - z1) / n;
  for (let i = 0; i < n; i++) box('platform', span(x - half, x + half, -0.6, 0, z0 - i * l, z0 - (i + 1) * l), { watched: true });
};
plank(0, -114, -121); plank(-3, -126, -134); plank(3, -126, -134);
cue('planks', span(-HALF, HALF, -1, 6, -110.2, -114));
save(span(-HALF, HALF, -1, 3, -121, -126), v(0, 0.02, -122));
foe('drone', 0, -130, 2.6);

street('j', -138, -152, -120);
crates('j', -6, -141); crates('j', -4, -141); crates('j', 6, -141); crates('j', 4, -141, 2); car('j', 5.2, -145);
shutter('j', -151.5, 6.5);
save(span(-HALF, HALF, -1, 3, -138, -143), v(0, 0.02, -139.5));
foe('drone', -4, -149, 2.2); foe('drone', 4, -149, 2.6);
cue('shutter2', span(-HALF, HALF, -1, 6, -143, -151));

// The last bridge, and Rivet's
street('k', -152, -170, -134, { road: [[-152, -170]] });
lamps(-156, -166); dashes(-155, -168);
cue('bridge', span(-HALF, HALF, -1, 6, -163, -169));
save(span(-HALF, HALF, -1, 3, -153, -168), v(0, 0.02, -164));
health(5.6, -156);
plank(0, -170, -180, 3);
prop('gap', 0, -175);
street('l', -180, -192, -134);
box('wall', span(-7, -17, DOWN, TALL, -170, -180), { group: 'l:west' }); box('wall', span(7, 17, DOWN, TALL, -170, -180), { group: 'l:east' });
lamps(-183); prop('planter', -5.8, -189); prop('planter', 5.8, -189);
cue('workshop', span(-5, 5, -1, 6, -185, -188));
/** Rivet's garage: a bay in the end of the street. */
const GARAGE = 4;
sections.push({ id: 'm', z0: -192, z1: -200, at: -134 });
for (const s of [-1, 1]) box('wall', span(s * 3, s * 17, DOWN, TALL, -192, -200), { group: 'm:west' });
box('floor', span(-3, 3, -3, 0, -192, -200), { group: 'm:road' });
box('wall', span(-3, 3, GARAGE, TALL, -192, -200), { group: 'm:west' });
box('wall', span(-3, 3, -3, GARAGE, -199, -200), { group: 'm:west' });
prop('garage', 0, -193);
cue('arrive', span(-3, 3, -1, 6, -195, -199));

export const UNFOLDING: UnfoldSpec = {
  flat: { x0: PAGE.x0, x1: PAGE.x1 - 0.4, page: 'page' },
  sections,
  prop: { up: 'b:set', brace: 'b:brace', down: 'set-down' },
  shutters,
};
/** What's deleted at the cull line, the moment you're not looking at it. */
export const CULLED = ['a', 'b', 'c', 'd', 'e'];
export const CULL_GROUPS = [...new Set(blocks.map((b) => b.group).filter((g): g is string => !!g && (g === 'set-down' || CULLED.includes(g.split(':')[0]))))];

export const PROLOGUE: Level = {
  name: 'DOWNTOWN',
  theme: {
    skyTop: '#3a8ae8',
    skyHorizon: '#ffd8a8', // a fresh morning
    fog: '#e8d8c8',
    floor: '#4a4e5a', // asphalt
    wall: '#a85a48', // brick
    platform: '#f2b233',
    block: '#b8bcc4', // pavement
    water: '#2aa8c0',
    // Early: a low gold sun from the east, over the roofs, the street half in their long shadows
    sun: { colour: '#ffd6a0', intensity: 2.8, from: [30, 24, 12] },
    ambient: { sky: '#c4dcff', ground: '#6a5050', intensity: 1.0 },
  },
  blocks, enemies, pickups, checkpoints, triggers, props,
  spawn: v(PAGE.spawn, 0.02, 0),
  spawnYaw: WEST,
  killY: -14,
  doors: [], water: [], goal: null, boss: null,
  // Behind the wall it was all drawn on
  notes: [{ id: 'fronts', pos: v(-10.5, 0, -28.6), yaw: 0 }],
  unfold: UNFOLDING,
  collapse: { start: FRONT.start, end: FRONT.end, trigger: 'run', speed: FRONT.speed, shy: true },
  // Shop and flat fronts up the street, the city round it, pigeons, morning dust
  scenery: { seed: 12, wallsFrom: 10, trim: '#e8d8c0', wireEvery: 0, birds: 12, mesas: false, dust: '#fff0d8', clear: [...shutters.map((q) => ({ x0: -HALF + 0.1, x1: HALF - 0.1, z0: q.plate.min.z - 3.6, z1: q.plate.min.z })), { x0: -4.5, x1: 4.5, z0: -200, z1: -191 }] },
};
