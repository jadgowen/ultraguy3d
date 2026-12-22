// MISSION 1: SPRING LOADED (docs/story.md). Downtown at noon, and VERTEX bouncing off across it. UltraGuy has
// nothing yet but his legs and his blaster, so it's the city that throws him about: the coils VERTEX sheds as it
// goes (src/game/springs.ts). One thing runs all through it: VERTEX is a single point, and takes out the single
// point that things hang on. North all the way (toward -Z), up as well as along:
//   the rooftops (a jump, some hoppers, the first coil: over the avenue in one bound) →
//   the big sign (it takes out the one bolt, and down it comes: a bridge) →
//   the long roof (VERTEX at the far end, stomping: shockwaves down the length of it to jump) →
//   the skylight (a dead end, glass underfoot. It comes down through it, and so do you: the atrium, 18 m below,
//   THE WRECKER, and up again by its balconies and coils) →
//   the site (a tower going up: girders, a load on a crane's hook, planks that give) →
//   the beam (a girder over a pivot. You on the low end; VERTEX on the high one: over half of downtown) →
//   the water tower, and the fight.
// Every jump's a single one (1.67 m up, 4 m over): the Vertex Boots are the prize at the end of it.
// Lines: MISSION1 in src/story/script.ts. Drawn (over the plain boxes) by src/render/springtown.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemyKind, EnemySpawn } from '../game/enemies';
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { Block, BlockKind, Checkpoint, Level, PickupSpawn, Placed, Trigger } from '../game/level';
import { standHeight } from '../game/miniboss';
import type { CoilSpec, StandSpec } from '../game/springs';
import type { MoverSpec } from '../game/watch';

/** The street, how far the buildings go down, and what's fallen too far. */
export const STREET_Y = -34;
const DOWN = -40;
const KILL_Y = -27;
const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const span = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): Box => ({ min: v(x0, y0, Math.min(z0, z1)), max: v(x1, y1, Math.max(z0, z1)) });

const blocks: Block[] = [];
const enemies: EnemySpawn[] = [];
const pickups: PickupSpawn[] = [];
const checkpoints: Checkpoint[] = [];
const triggers: Trigger[] = [];
const props: Placed[] = [];

const box = (kind: BlockKind, b: Box, more: Partial<Block> = {}) => blocks.push({ kind, ...b, ...more });
/** A building with its roof to run on, `top` high, between z0 (south) and z1 (north). */
const roof = (group: string, x0: number, x1: number, z0: number, z1: number, top: number, look: Block['look'] = 'gravel') => box('floor', span(x0, x1, DOWN, top, z0, z1), { group, look });
const foe = (kind: EnemyKind, x: number, y: number, z: number) => enemies.push({ kind, pos: v(x, y + standHeight(kind), z) });
const health = (x: number, y: number, z: number, big = false) => pickups.push({ pos: v(x, y + 0.75, z), big });
const save = (area: Box, spawn: Vec3, yaw = 0) => checkpoints.push({ area, spawn, yaw });
const cue = (id: string, area: Box) => triggers.push({ id, areas: [area] });
/** An air-conditioning unit: cover, and a step up. */
const unit = (group: string, x: number, y: number, z: number) => {
  box('block', span(x - 1, x + 1, y, y + 1.2, z + 1, z - 1), { group, unseen: true });
  props.push({ id: 'aircon', pos: v(x, y, z), yaw: (Math.abs(Math.round(x + z)) % 4) * (Math.PI / 2) });
};
const clutter = (kind: 'vent' | 'dish' | 'aerial' | 'hatch', x: number, y: number, z: number) => props.push({ id: `roof:${kind}`, pos: v(x, y, z), yaw: 0 });

// --- The rooftops ---
roof('r1', -10, 10, 11, -14, 0);
unit('r1', -5, 0, 1); unit('r1', 6, 0, -5); unit('r1', 8, 0, 7);
clutter('aerial', -8.5, 0, 9); clutter('vent', 8.6, 0, -11); clutter('dish', -8.6, 0, -11);
cue('hop1', span(-10, 10, -1, 6, -1, -14));

roof('r2', -10, 10, -17.5, -42, 0);
cue('roof2', span(-10, 10, -1, 6, -18, -30));
save(span(-10, 10, -1, 3, -18, -26), v(0, 0.05, -20));
unit('r2', -4, 0, -27); unit('r2', 5, 0, -31); unit('r2', -7, 0, -35);
foe('hopper', 3, 0, -26); foe('hopper', -4, 0, -31); foe('hopper', 5, 0, -35); foe('drone', 0, 0, -36);
clutter('vent', 8.8, 0, -21); clutter('hatch', -8.4, 0, -20); clutter('aerial', 8.8, 0, -40);
health(8, 0, -38);

// Over the avenue, and onto the sign's roof
const SIGN_ROOF = 4;
roof('r3', -11, 11, -68, -92, SIGN_ROOF);
cue('roof3', span(-11, 11, 3, 8, -69, -92));
save(span(-11, 11, 3, 7, -68, -82), v(0, 4.05, -72));
unit('r3', 5, 4, -80); unit('r3', -7, 4, -86);
foe('hopper', -3, 4, -81); foe('hopper', 6, 4, -84); foe('drone', 3, 4, -86); foe('drone', -5, 4, -83);
clutter('dish', 9.6, 4, -70); clutter('vent', -9.6, 4, -90);
// The old tank up on its legs: a coil of its own to it, and what the Creator left up there
export const TANK = { x: -7.5, y: 11, z: -72, half: 2.2 };
box('platform', span(TANK.x - TANK.half, TANK.x + TANK.half, TANK.y - 0.4, TANK.y, TANK.z + TANK.half, TANK.z - TANK.half), { group: 'r3', unseen: true });
health(TANK.x - 1, TANK.y, TANK.z - 1, true);

// --- The sign: up on the roof's edge; and down, across the gap (the group swaps when VERTEX takes its bolt out) ---
export const SIGN = { half: 4.5, z: -92, far: -108.5, thick: 0.5 };
box('block', span(-SIGN.half, SIGN.half, SIGN_ROOF, SIGN_ROOF + 16.5, SIGN.z, SIGN.z - 0.5), { group: 'signUp', unseen: true });
box('floor', span(-SIGN.half, SIGN.half, SIGN_ROOF - SIGN.thick, SIGN_ROOF, SIGN.z, SIGN.far - 0.6), { group: 'signDown', unseen: true });
cue('sign', span(-11, 11, 3, 9, -79, -92));

// --- The long roof ---
export const LONG = { x0: -7, x1: 7, z0: -164, z1: -108, y: SIGN_ROOF };
roof('r4', LONG.x0, LONG.x1, LONG.z1, LONG.z0, LONG.y);
cue('long', span(-7, 7, 3, 9, -109, -150));
save(span(-7, 7, 3, 7, -108.5, -114), v(0, 4.05, -110.5));
unit('r4', -4, 4, -119); unit('r4', 4, 4, -127); unit('r4', -3, 4, -136); unit('r4', 5, 4, -144);
foe('hopper', 3, 4, -121); foe('hopper', -4, 4, -130); foe('drone', 0, 4, -140);
health(5.5, 4, -112); health(-6, 4, -143);
cue('corner', span(-7, 7, 3, 9, -149, -164));

// --- The skylight, and what's under it ---
/** The atrium: its inside walls, its floor, its glass, its two balconies. */
export const ATRIUM = { x0: -11, x1: 11, z0: -206, z1: -168.5, floor: -14, glass: SIGN_ROOF, top: 12, low: -7, high: -1 };
const A = ATRIUM;
roof('atriumWall', A.x0 - 1, A.x1 + 1, -167.5, A.z1, SIGN_ROOF, 'concrete'); // the way onto it
for (const s of [-1, 1]) box('floor', span(s < 0 ? A.x0 - 3 : A.x1, s < 0 ? A.x0 : A.x1 + 3, DOWN, A.top, -167.5, -230), { group: 'atriumWall', look: 'marble' });
box('floor', span(A.x0, A.x1, DOWN, A.floor, A.z1, A.z0), { group: 'atriumFloor', look: 'marble' });
box('floor', span(A.x0, A.x1, SIGN_ROOF - 0.4, SIGN_ROOF, A.z1, A.z0), { group: 'glass', unseen: true });
cue('atrium', span(-12, 12, 3, 9, -168.5, -200));
cue('fall', span(-12, 12, 3, 9, -181, -206));
save(span(A.x0, A.x1, A.floor - 1, A.floor + 2, A.z1, A.z0), v(0, A.floor + 0.05, -174));
// Desks round the edge of it
for (const [x, z] of [[-9.5, -172], [9.5, -174], [-9.7, -196.5], [9.7, -199]]) box('block', span(x - 1, x + 1, A.floor, A.floor + 1, z + 0.6, z - 0.6), { group: 'atriumFloor', look: 'wood' });
health(5.5, A.floor, -183, true); health(9.5, A.floor, -203, true); health(-9.5, A.floor, -178);
// The low balcony, east; the landing at its south end; the high one, west
const slab = (x0: number, x1: number, y: number, z0: number, z1: number) => box('floor', span(x0, x1, y - 0.5, y, z0, z1), { group: 'atriumWall', look: 'marble' });
slab(5.5, A.x1, A.low, -174, -204);
slab(-5, 3, A.low, A.z1, -172.5);
slab(A.x0, -5, A.high, -176, -196);
foe('hopper', 8, A.low, -184); foe('drone', 3, A.low, -180); foe('hopper', -8, A.high, -188);
save(span(5.5, A.x1, A.low - 1, A.low + 2, -190, -204), v(8.5, A.low + 0.05, -196), Math.PI);
save(span(A.x0, -5, A.high - 1, A.high + 2, -176, -186), v(-8, A.high + 0.05, -180));
health(10, A.low, -178);

// --- The site: up on the next block, and a tower going up past it ---
export const SITE = { start: -230, y: A.top };
roof('r5', A.x0, A.x1, A.z0, SITE.start, A.top);
cue('site', span(-14, 14, 11, 17, -207, -230));
save(span(-14, 14, 11, 15, -207, -222), v(0, 12.05, -211));
unit('r5', -6, 12, -219); unit('r5', 6, 12, -223);
foe('hopper', 3, 12, -220); foe('hopper', -4, 12, -225); foe('drone', 0, 12, -222); foe('drone', 4, 12, -217);
// (Nothing with a gun near a beam or a plank: a knock off one isn't fair, this early)
health(8, 12, -210);
const steel = (x0: number, x1: number, y: number, z0: number, z1: number) => box('platform', span(x0, x1, y - 0.5, y, z0, z1), { group: 'steel', look: 'girder' });
const deck = (x0: number, x1: number, y: number, z0: number, z1: number) => box('platform', span(x0, x1, y - 0.5, y, z0, z1), { group: 'steel', look: 'planks' });
steel(-1.1, 1.1, 12, -230, -237);
steel(-1.1, 1.1, 12, -240, -246);
deck(-4.5, 4.5, 12, -246, -256);
save(span(-4.5, 4.5, 11, 15, -246, -256), v(0, 12.05, -248));
cue('load', span(-4.5, 4.5, 11, 17, -247, -257));
/** A load on a crane's hook, over and up and back. */
export const LOAD = { half: 2.4, by: v(0, 6, -13.2) };
const movers: MoverSpec[] = [{ boxes: [span(-LOAD.half, LOAD.half, 11.4, 12, -256.6, -261.4)], by: LOAD.by, time: 3.6, wait: 1.8 }];
deck(-5.5, 5.5, 18, -276, -288);
save(span(-5.5, 5.5, 17, 21, -276, -284), v(0, 18.05, -278));
foe('hopper', -3, 18, -283); foe('hopper', 3, 18, -285); foe('drone', 0, 18, -284);
health(-4.5, 18, -286.5);
cue('planks', span(-5.5, 5.5, 17, 23, -279, -288));
// Planks nobody's nailed down
for (const [i, x, y, z] of [[0, 0, 18.3, -291], [1, 1.6, 18.6, -295.6], [2, -0.4, 19, -300.2]] as const) box('platform', span(x - 1.5, x + 1.5, y - 0.3, y, z + 1.5, z - 1.5), { group: `plank${i}`, loose: true, look: 'hazard' });
deck(-4.5, 4.5, 19.5, -303.4, -313);
save(span(-4.5, 4.5, 18, 23, -303.4, -308), v(0, 19.55, -305));

// --- The beam: the site's top deck, and a girder over a pivot ---
export const BEAM = { y: 32, near: -334, far: -350, pivot: -342, rise: 3.2 };
box('platform', span(-9, 9, BEAM.y - 0.8, BEAM.y, -319, -356), { group: 'steelTop', look: 'plate' });
save(span(-9, 9, 31, 35, -319, -332), v(0, 32.05, -325));
cue('beam', span(-9, 9, 31, 40, -326, -345));
foe('drone', -6, 32, -340); foe('drone', 6, 32, -342); foe('hopper', 5, 32, -332);
health(-7.5, 32, -330, true);
// (Its boxes: a step for every metre of it, so you can walk up it; springtown.ts draws the one long girder)
for (let i = 0; i < 8; i++) {
  const y = BEAM.y + 0.25 + (i * BEAM.rise) / 16;
  box('block', span(-0.9, 0.9, y - 0.25, y, BEAM.near + 1 - i, BEAM.near - i), { group: 'beamLow', unseen: true });
}
box('block', span(-0.7, 0.7, BEAM.y, BEAM.y + 1.5, BEAM.pivot + 0.5, BEAM.pivot - 0.5), { group: 'beamLow', unseen: true });

// --- The water tower: its roof, and the tower (a text map, one cell to 2 m; moved into place) ---
const TOWER = 16;
const tower = (): BlockSpec[] => [{ kind: 'floor', bottom: DOWN, top: 0, look: 'gravel' }];
const TOWER_SOURCE: GridLevelSource = {
  name: 'THE WATER TOWER',
  cell: 2,
  killY: KILL_Y,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    ' ': [],
    '.': tower(),
    '#': [{ kind: 'wall', bottom: DOWN, top: TOWER, look: 'planks' }],
    d: [...tower(), { kind: 'wall', bottom: 4, top: TOWER, look: 'planks' }], // its doorway
    R: tower(), // the ledge round the inside
    '[': [...tower(), { kind: 'block', bottom: 0, top: 1.4 }], // crates on the ledge
    ']': [...tower(), { kind: 'block', bottom: 0, top: 2.8 }],
    F: tower(), // the tower floor
  },
  things: {
    S: { on: '.', spawn: true },
    D: { on: 'd', door: true },
    V: { on: 'F', boss: 'vertex' },
  },
  rows: [
    '  ################ ',
    '  #][RRRRRRRRRR[]# ',
    '  #[FFFFFFFFFFFF[# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #]FFFFFFFFFFFF]# ',
    '  #RFFFFFVFFFFFFR# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #]FFFFFFFFFFFF]# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #[FFFFFFFFFFFF[# ',
    '  #][RRRRRRRRRR[]# ',
    '  #######DD####### ',
    '    ............   ',
    '    ............   ',
    '    .....S......   ',
    '    ............   ',
    '    ............   ',
    '    ............   ',
    '    ............   ',
    '    ............   ',
    '    ............   ',
  ],
};
/** Where the tower's map goes in the city: its middle on the way (x 0), its door facing you. */
const OFF = { x: -20, z: -448 };
const TOWER_LEVEL = (() => {
  const t = buildGridLevel(TOWER_SOURCE);
  const move = <T extends Vec3>(p: T): T => ({ ...p, x: p.x + OFF.x, z: p.z + OFF.z });
  const moveBox = <T extends Box>(b: T): T => ({ ...b, min: move(b.min), max: move(b.max) });
  return { blocks: t.blocks.map(moveBox), doors: t.doors.map((d) => ({ ...d, box: moveBox(d.box) })), boss: { ...t.boss!, pos: move(t.boss!.pos), arena: t.boss!.arena.map(move) } };
})();
blocks.push(...TOWER_LEVEL.blocks);
/** The tower's roof, south of its door: where you come down. */
export const PAD = { x0: -12, x1: 12, z0: -416, z1: -398 };
save(span(PAD.x0, PAD.x1, -1, 3, PAD.z1, PAD.z0), v(0, 0.05, -405));
cue('tower', span(PAD.x0, PAD.x1, -1, 2, PAD.z1, PAD.z0));
health(-8, 0, -412, true);
unit('pad', 8, 0, -403); unit('pad', -9, 0, -402);

/** The water tower, from its walls on the map: inside faces (x0..x1, z0..z1), its top, its doorway. */
export const TOWER_HALL = (() => {
  const { rows, cell } = TOWER_SOURCE;
  const walls: { r: number; c: number }[] = [];
  rows.forEach((row, r) => [...row].forEach((ch, c) => (ch === '#' || ch === 'D') && walls.push({ r, c })));
  const r0 = Math.min(...walls.map((w) => w.r)), r1 = Math.max(...walls.map((w) => w.r));
  const c0 = Math.min(...walls.map((w) => w.c)), c1 = Math.max(...walls.map((w) => w.c));
  const door = walls.filter((w) => rows[w.r][w.c] === 'D');
  const X = OFF.x, Z = OFF.z;
  return {
    x0: (c0 + 1) * cell + X, x1: c1 * cell + X, z0: (r0 + 1) * cell + Z, z1: r1 * cell + Z,
    /** Outside faces. */
    outer: { x0: c0 * cell + X, x1: (c1 + 1) * cell + X, z0: r0 * cell + Z, z1: (r1 + 1) * cell + Z },
    top: TOWER,
    door: { x0: Math.min(...door.map((d) => d.c)) * cell + X, x1: (Math.max(...door.map((d) => d.c)) + 1) * cell + X, top: 4 },
  };
})();

// --- The coils, and VERTEX ---
export const COILS: CoilSpec[] = [
  { id: 'avenue', at: v(0, 0, -39), to: v(0, 4, -73), rise: 11 },
  { id: 'tank', at: v(8.5, 4, -76), to: v(TANK.x + 0.3, TANK.y, TANK.z), rise: 4 },
  { id: 'balcony', at: v(-8, A.floor, -201), to: v(8.2, A.low, -197), rise: 3.5 },
  { id: 'gallery', at: v(-3, A.low, -170.4), to: v(-8, A.high, -181), rise: 4 },
  { id: 'skylight', at: v(-8, A.high, -193.5), to: v(-1, A.top, -213), rise: 5 },
  { id: 'crane', at: v(0, 19.5, -310.5), to: v(0, BEAM.y, -326), rise: 5 },
  { id: 'beam', at: v(0, BEAM.y + 0.25, BEAM.near + 0.2), to: v(0, 0, -407), rise: 13, beam: true },
];

const hatch = v(0, 24, (TOWER_HALL.z0 + TOWER_HALL.z1) / 2);
/** VERTEX, stand by stand: what sends it on (a story trigger), and what it does on the way. */
export const STANDS: StandSpec[] = [
  { hops: [{ to: v(0, 0, -11) }] },
  { on: 'hop1', hops: [{ to: v(0, 0, -39) }] },
  { on: 'roof2', hops: [{ to: v(3, SIGN_ROOF, -87), high: 14 }], culls: 'r1' },
  { on: 'sign', hops: [{ to: v(0, SIGN_ROOF + 16.5, SIGN.z - 0.25), high: 6, topples: true }, { to: v(0, 4, -157), high: 9 }], stomps: { every: 2.3, floor: { x0: LONG.x0, x1: LONG.x1, z0: LONG.z0, z1: LONG.z1 } }, culls: 'r3' },
  { on: 'corner', hops: [{ to: v(0, 46, -190), high: 2, away: true }] },
  { on: 'fall', hops: [{ to: v(0, 4, -194), high: 0.5, breaks: 'glass' }, { to: v(0, A.floor, -200), high: 0.6 }, { to: v(-8, A.high, -186), high: 5 }, { to: v(0, 12, -226), high: 6 }], culls: 'r4' },
  { on: 'site', hops: [{ to: v(0, 18, -284), high: 9 }] },
  { on: 'load', hops: [{ to: v(0, 19.5, -310.5), high: 6 }] },
  { on: 'planks', hops: [{ to: v(5, BEAM.y, -349), high: 9 }] },
  { on: 'flung', hops: [{ to: v(0, 0, -396), high: 19 }, { to: hatch, high: 5, away: true }] },
];

export const MISSION1: Level = {
  name: 'SPRING LOADED',
  theme: {
    skyTop: '#2a7ae0',
    skyHorizon: '#ffe0b0',
    fog: '#e8dcc8',
    // (Over your shoulder: what's ahead of you is lit)
    sun: { colour: '#fff0cc', intensity: 2.9, from: [-20, 32, 24] },
    fogNear: 70,
    fogFar: 260,
    floor: '#6a6e78', // tar and gravel
    wall: '#8a5a40', // the tower's old planks
    platform: '#f2b233',
    block: '#a8b0bc', // air conditioners, crates
    water: '#2aa8c0',
  },
  blocks,
  spawn: v(0, 0.05, 7),
  spawnYaw: 0,
  killY: KILL_Y,
  checkpoints,
  enemies,
  pickups,
  doors: TOWER_LEVEL.doors,
  water: [],
  goal: null,
  boss: TOWER_LEVEL.boss,
  triggers,
  notes: [{ id: 'points', pos: v(TANK.x, TANK.y + 1, TANK.z), yaw: 0 }],
  props,
  movers,
  springs: { coils: COILS, stands: STANDS, sign: { up: 'signUp', down: 'signDown' }, beam: { stand: 8, far: v(0, BEAM.y + BEAM.rise + 0.3, BEAM.far + 0.8), fires: 'flung' } },
  // Downtown: windows down the roofs' sides (going with them when they're deleted), the city all round,
  // the street far below, pigeons
  scenery: { seed: 1, roofsFrom: 10, girders: ['steel'], city: { alley: 6 }, skyline: false, trim: '#d8d0c0', mesas: false, birds: 10, street: { y: STREET_Y, colour: '#4a4e58' } },
};
