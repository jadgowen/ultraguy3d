// THE WALKER MISSION: OUT OF PROPORTION (docs/story.md). SCALE's town: a whole town it has shrunk, ground and
// all, to the size of a model railway, sat in the hole it was scooped out of. Everybody got out. CULL's machines
// stride about in it like giants, and so do you, in Rivet's walker (src/game/walker.ts): four metres of scrap
// with guns, a cannon, a stomp and the Hauler's own boosters. The machines here are her size, not yours (GROWN_BY), and
// CULL's built walkers of its own (STRIDER, src/game/kin.ts). Anything lower than her knees she walks straight through. In from the south:
//  - The quarry: Rivet sets you down at the bottom of it, 18 m down. Benches up its far face, each a cliff to
//    boost up (the fuel fills back up on each), or the haul road's steps up the east side the long way.
//  - The reservoir: the main street goes across it on a causeway, and the swing bridge in the middle's been
//    left open: shoot its handle and it stretches across. Or boost over the gap, or wade (she's floaty in the water) and climb out. A gun post up
//    on the valve tower.
//  - The football ground: stands down both sides and across both ends, cranes at the four corners of the
//    pitch (a new stand going up: they topple), guns up in the stands, and CULL's first drop-ship over the pitch. SCALE
//    pulls the end stand up in your way: its handle lets it down. Rams either side to flatten things with.
//  - The outskirts: the motorway into town, jammed solid with the cars everybody left (walk through the lot), a
//    farm on one side (fields, barns, an orchard), a retail park on the other (big-box stores, a full car park,
//    a water tower with a gun post on it). Hoppers in the fields, rammers down the motorway, drones.
//  - The suburbs: streets of little houses and trees, cars on the main street. Drones, a hopper. Walk through,
//    till SCALE shrinks you: then you're in STREET, a copy of the same street five times the size, off to one side,
//    under its hammers, and the green handle at the far end puts you back. (Acts 2 and 3 of the fight have their
//    own places too: SMALL_SQUARE and COUNTRY.)
//    East of them, the works (factories, a tank farm of fuel that goes up one tank after another) and a building
//    site (flats going up, cranes that topple the way you push them, a gun post up on the tallest flats).
//  - The railway: a train set across the town (it was a real train), the station. Rammers up the main street, and
//    a train SCALE's grown back to full size, straight across it.
//  - Downtown: office blocks up to her chest (stomp them, shoot them, or take the streets), shops along the
//    main street, a skyscraper with a gun post on its roof, bombers. The shops slam shut across it.
//  - The skyscrapers: a row of them wall to wall across the town, taller than she is. Bring one down.
//  - The town square: paving, a fountain, a bandstand, the church, trees. SCALE grows itself up out of the middle.
// Round it all, the sides of the hole: rock, too steep to climb; and over its rim, the world it was scooped out of,
// full size (src/render/countryside.ts). Built in code from boxes; the town is
// src/game/minicity.ts (drawn by src/render/minicity.ts). Lines: WALKER in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import { MINI_HP, type MiniKind, type MiniSpec, miniBoxes, seeded } from '../game/minicity';
import type { Block, BlockKind, Checkpoint, Level } from '../game/level';
import { type ProportionSpec, RATIO } from '../game/proportion';
import { SEAL } from '../game/turn';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });

/** The hole the town sits in: its floor, from side to side and south to north. */
export const HOLE = { half: 36, z0: 380, z1: -136, rim: 14 };
/** The main street (kept clear but for cars), south to north. */
export const MAIN = { half: 5, z0: 376, z1: -60 };
/** The row of skyscrapers across the town: where, each one's width, how many, how tall. */
export const TOWERS = { z: -52, size: 4.5, columns: 16, h: 6.5 };
/** The town square. */
export const PLAZA = { half: 32, z0: -62, z1: -132 };
/**
 * SCALE's ring: once it's awake, unseen walls go up round this (just inside the houses round the square), and
 * it's SCALE's arena too, so wherever you can stand in it, it can get to you.
 */
export const RING = { half: 31, z0: -64, z1: -129.5 };
/** Where SCALE waits (it grows up out of the paving here). */
/**
 * The climb: the town goes uphill the whole way, a terrace at a time, to SCALE's square at the top. Each tier
 * from where it starts (the edge on its south side) and its height: the outskirts down at the bottom, the
 * suburbs (the motorway runs on, level, off its embankment onto them), downtown up a flight of steps over the
 * railway, the towers up another, and the square up a grand stair behind the towers.
 */
export const TIER = {
  suburbs: { z: 98.3, y: 2 },
  downtown: { z: 24, y: 4 },
  towers: { z: -15.2, y: 6 },
  square: { z: -61.8, y: 8.5 },
};
export const SCALE_HOME: Vec3 = { x: 0, y: TIER.square.y, z: -100 };
/**
 * The quarry you start at the bottom of: its pit (from the hole's south wall to its far face), its floor, the
 * benches up the far face (each `bench` deep, a cliff to boost up), the haul road's steps up the east side (a
 * metre each, `step` deep: she walks up them), and the ledge it comes out on.
 */
export const QUARRY = { z0: HOLE.z0, z1: 326, floor: -18, benches: [-12, -6], bench: 6, road: { x0: 24, x1: 30, z0: 372, step: 2 }, ledge: 30 };
/** The reservoir: its water (surface and bed), the causeway across it (the main street), the swing bridge's gap. */
export const RESERVOIR = { z0: 320, z1: 266, surface: -0.3, bed: -3, gap: { z0: 298, z1: 286 } };
/** The football ground: its stands' extent, its pitch, the stands' tiers (a metre each) either side and at the ends. */
export const STADIUM = { z0: 262, z1: 212, pitch: { half: 22, z0: 254, z1: 220 } };
/** The valve tower out in the reservoir, with a gun post on top (it doesn't come down). */
export const VALVE_TOWER = { x: 16, z: 276, w: 2.4, h: 5, base: 0.4 };
/** The outskirts, before the suburbs: the motorway's jam, the farm (west), the retail park (east). */
export const OUTSKIRTS = { z0: 144, z1: 80 };
/** The works and the building site, east of the suburbs (the houses stop short of them). */
export const WORKS = { x0: 14, z0: 70, z1: 39 };
/** The water tower in the retail park, with a gun post on top (it doesn't come down). */
export const WATER_TOWER = { x: 24, z: 100, w: 2.6, h: 5.5 };
/** The skyscraper with a gun post on its roof (it doesn't come down). */
export const GUN_TOWER = { x: -12, z: 2, w: 4, h: 5 };


/**
 * The lie of the land: SCALE scooped up the ground with the town, hills and all. Where you start, a hill with
 * the old village on top (the main road climbs it by a stair of terraces; lanes go round its foot either side,
 * and stairs join them up its flanks); off its far side, the motorway on an embankment, high over the farm and
 * the retail park, down a stair into the suburbs. The west suburbs stand on a terrace, the railway on a bank,
 * and SCALE's square has steps up round its edge (the shockwaves roll along the ground: they pass under you up
 * there), a raised churchyard, two stepped monuments to dive from and a dais for the bandstand.
 * Each piece: its box (from the floor up to its top) and what it's made of. Anything taller than the walker's
 * step (WALKER.stepUp) is a cliff: boost up it, or find the stair.
 */
export const HILL = { half: 17, z0: 192, z1: 158, h: 3 };
export const BANK = { half: 6, z0: 154, z1: TIER.suburbs.z, h: TIER.suburbs.y };
interface Rise { b: Box; look: Block['look'] }
const rises: Rise[] = [];
/** Raised ground from `bottom` (under the floor, by default) to `top`; down in the quarry and the reservoir, tops below 0. */
const rise = (x0: number, z0: number, x1: number, z1: number, top: number, look: Block['look'] = 'paving', bottom = -1) => rises.push({ b: box(x0, Math.min(bottom, top - 1), z0, x1, top, z1), look });
/** A stair of `n` steps of `rise` each, from `from` (its first step's top) up the way (dx, dz), `w` wide, `depth` deep each. */
function stair(cx: number, cz: number, dx: number, dz: number, w: number, n: number, from: number, step: number, depth = 2, look: Block['look'] = 'concrete') {
  for (let k = 0; k < n; k++) {
    const a = k * depth, b = (k + 1) * depth;
    if (dx === 0) rise(cx - w / 2, cz + dz * a, cx + w / 2, cz + dz * b, from + step * k, look);
    else rise(cx + dx * a, cz - w / 2, cx + dx * b, cz + w / 2, from + step * k, look);
  }
}
// The hill: its top, the road's stair up its south face and down its north one (onto the embankment), the
// stairs up its flanks from the lanes
rise(-HILL.half, HILL.z1, HILL.half, HILL.z0, HILL.h, 'leaves');
rise(-MAIN.half, HILL.z1, MAIN.half, HILL.z0, HILL.h + 0.04, 'asphalt');
stair(0, 204, 0, -1, 10, 6, 0.5, 0.5);
rise(-MAIN.half - 1, BANK.z0, MAIN.half + 1, HILL.z1, 2.5, 'concrete');
for (const side of [-1, 1]) stair(side * (HILL.half + 10), 175, -side, 0, 6, 5, 0.5, 0.5);
// The embankment: the motorway up on it, running on level onto the suburbs' tier at its north end
rise(-BANK.half, BANK.z1, BANK.half, BANK.z0, BANK.h, 'gravel');
rise(-MAIN.half, BANK.z1, MAIN.half, BANK.z0, BANK.h + 0.04, 'asphalt');
// ...and a stair down each side, by the farm and the retail park
for (const side of [-1, 1]) stair(side * (BANK.half + 6), 140, -side, 0, 4, 3, 0.5, 0.5);
// The tiers, the town climbing to the square: each the main street (asphalt) and the town either side of it,
// from its edge north to the next one's flight of steps
const tier = (z0: number, z1: number, y: number, look: Block['look'] = 'paving') => {
  rise(-HOLE.half, z1, -MAIN.half, z0, y, look);
  rise(MAIN.half, z1, HOLE.half, z0, y, look);
  rise(-MAIN.half, z1, MAIN.half, z0, y, 'asphalt');
};
tier(TIER.suburbs.z, 30, TIER.suburbs.y);
tier(TIER.downtown.z, -10.4, TIER.downtown.y);
tier(TIER.towers.z, -54.6, TIER.towers.y);
rise(-HOLE.half, HOLE.z1, HOLE.half, TIER.square.z, TIER.square.y, 'cobbles');
// Up onto the suburbs from the farm and the retail park (the tier's edge is a wall either side of the embankment)
for (const x of [-16, 16]) stair(x, TIER.suburbs.z + 6, 0, -1, 6, 3, 0.5, 0.5);
// The flights, wall to wall: over the railway up into downtown, up to the towers (a street left clear for them),
// and the grand stair behind the towers up to the square
stair(0, 30.6, 0, -1, HOLE.half * 2, 3, TIER.suburbs.y + 0.5, 0.5, 2.2);
stair(0, -10.4, 0, -1, HOLE.half * 2, 3, TIER.downtown.y + 0.5, 0.5, 1.6);
stair(0, -54.6, 0, -1, HOLE.half * 2, 4, TIER.towers.y + 0.5, 0.5, 1.8);
// The west suburbs, up a step on their terrace; the railway on its bank
const S = TIER.suburbs.y;
rise(-HOLE.half, 40, -MAIN.half - 1, 80, S + 1, 'paving');
rise(-HOLE.half, 30.6, HOLE.half, 32.4, S + 0.5, 'gravel'); // (level with the flight's first step)
// SCALE's square: steps up round its edges (inside its ring), the churchyard up another, the monuments, the dais
// (stands, two tiers, along both sides and across the far end)
const Q = TIER.square.y;
rise(-31, -129.5, -25, -70, Q + 1, 'marble');
rise(25, -129.5, 31, -70, Q + 1, 'marble');
rise(-31, -129.5, 31, -121, Q + 1, 'marble');
rise(-31, -129.5, -28, -76, Q + 2, 'marble');
rise(28, -129.5, 31, -76, Q + 2, 'marble');
rise(-31, -129.5, 31, -125.5, Q + 2, 'marble');
rise(-28, -129.5, -15.5, -115, Q + 2, 'cobbles');
rise(-26.5, -127.5, -17.5, -117, Q + 3, 'cobbles');
// (low ones out on the square: a garden round the fountain, a broad step across its far side; low enough
// that the shockwaves still catch you on them)
rise(-18, -88, -10, -80, Q + 0.5, 'paving');
rise(-20, -120.5, 20, -116, Q + 0.5, 'paving');
for (const [x, z] of [[-12, -112], [12, -108]] as const) {
  rise(x - 3.5, z - 3.5, x + 3.5, z + 3.5, Q + 0.9, 'marble');
  rise(x - 2.2, z - 2.2, x + 2.2, z + 2.2, Q + 1.8, 'marble');
  rise(x - 1, z - 1, x + 1, z + 1, Q + 2.7, 'marble');
}
rise(13.5, -88.5, 18.5, -83.5, Q + 0.6, 'marble');

// The quarry: its floor, the benches up its far face, the haul road's steps up the east side, the ledge beside
// them, and the rim it all comes out on (rock faces all the way down)
const QF = QUARRY.floor, QB = QF - 1, H = HOLE.half;
rise(-H, QUARRY.z0, QUARRY.road.x0, QUARRY.z1 + QUARRY.bench * 2, QF, 'gravel', QB);
rise(QUARRY.road.x0, QUARRY.z0, QUARRY.road.x1, QUARRY.road.z0, QF, 'gravel', QB);
QUARRY.benches.forEach((top, i) => rise(-H, QUARRY.z1 + QUARRY.bench * (2 - i), QUARRY.road.x0, QUARRY.z1 + QUARRY.bench * (1 - i), top, 'gravel', QB));
const ROAD_STEPS = -QF - 1;
for (let k = 0; k < ROAD_STEPS; k++) {
  const z = QUARRY.road.z0 - k * QUARRY.road.step;
  rise(QUARRY.road.x0, z, QUARRY.road.x1, z - QUARRY.road.step, QF + 1 + k, 'gravel', QB);
}
const ROAD_TOP = QUARRY.road.z0 - ROAD_STEPS * QUARRY.road.step;
rise(QUARRY.road.x0, ROAD_TOP, QUARRY.road.x1, QUARRY.z1, 0, 'rock', QB);
rise(QUARRY.ledge, QUARRY.z0, H, QUARRY.z1, 0, 'rock', QB);
rise(-H, QUARRY.z1, H, RESERVOIR.z0, 0, 'rock', QB);
// The reservoir: its bed, the causeway (the main street, either side of the swing bridge's gap), the swing
// bridge itself swung open alongside on its pier, an island, the valve tower's footing; the bank on the far side
const RB = RESERVOIR.bed - 1;
rise(-H, RESERVOIR.z0, H, RESERVOIR.z1, RESERVOIR.bed, 'mud', RB);
rise(-MAIN.half, RESERVOIR.z0, MAIN.half, RESERVOIR.gap.z0, 0, 'asphalt', RB);
rise(-MAIN.half, RESERVOIR.gap.z1, MAIN.half, RESERVOIR.z1, 0, 'asphalt', RB);
rise(MAIN.half + 0.5, 294, MAIN.half + 13, 290, 0, 'asphalt', -0.8);
rise(MAIN.half + 1, 295, MAIN.half + 4, 289, -0.8, 'concrete', RB);
rise(-25, 308, -13, 298, 0.6, 'leaves', RB);
rise(VALVE_TOWER.x - 3, VALVE_TOWER.z + 3, VALVE_TOWER.x + 3, VALVE_TOWER.z - 3, VALVE_TOWER.base, 'concrete', RB);
rise(-H, RESERVOIR.z1, H, STADIUM.z0, 0, 'gravel', RB);
// The football ground: three tiers of stand down each side, two across each end (a gap in them for the street)
for (const side of [-1, 1]) {
  for (const [k, from] of [[1, 24], [2, 28], [3, 32]] as const) rise(side * from, STADIUM.z0 - 4, side * H, STADIUM.z1 + 4, k, 'concrete');
  for (const [z0, z1] of [[STADIUM.z0, STADIUM.pitch.z0 + 2], [STADIUM.pitch.z1 - 2, STADIUM.z1]] as const) {
    rise(side * (MAIN.half + 1), z0, side * H, z1, 1, 'concrete');
    const back = z0 > STADIUM.pitch.z0 ? [z0, z0 - 3] : [z1 + 3, z1];
    rise(side * (MAIN.half + 1), back[0], side * H, back[1], 2, 'concrete');
  }
}

/** The ground's height at a point (0 where nothing's raised it, or dug it out). */
export function groundAt(x: number, z: number): number {
  let y = -Infinity;
  for (const r of rises) if (x >= r.b.min.x && x <= r.b.max.x && z >= r.b.min.z && z <= r.b.max.z) y = Math.max(y, r.b.max.y);
  return y === -Infinity ? 0 : y;
}

/**
 * SMALL: the suburbs' main street over again, RATIO times as big, off out of sight of the town: where SCALE puts you
 * when it shrinks you. The same houses, the same cars, the same terrace, from `z0` to `z1` of the town, `half` either
 * side of the main street, so that a fifth of your size in the one is exactly your own size in the other.
 */
export const STREET = { at: { x: 600, y: 0, z: 0 } as Vec3, z0: 78, z1: 54, half: 12.5 };
/** A spot in the town, in the street that's a copy of it. */
export const inStreet = (x: number, z: number) => ({ x: STREET.at.x + x * RATIO, z: STREET.at.z + (z - STREET.z0) * RATIO });
const STREET_END = inStreet(0, STREET.z1).z, STREET_HALF = STREET.half * RATIO;
rise(STREET.at.x - STREET_HALF, STREET_END - 20, STREET.at.x - (MAIN.half + 1) * RATIO, inStreet(0, STREET.z0).z - 0, RATIO, 'paving');
/** The square at the top, over again, with you the size of its pigeons: SCALE's second act. Its floor's half-width. */
export const SMALL_SQUARE = { x: 600, y: 0, z: -400, half: 34 };
/** And the whole country, with the pair of you giants in it: its third. */
export const COUNTRY = { x: -600, y: 0, z: -400, half: 34 };

const WALLS = ['#f4ead8', '#f8f4ec', '#f2dca0', '#c8dcf0', '#f0c8b8', '#d8e8c8', '#e8d8f0'];
const ROOFS = ['#b84a3a', '#8a4a30', '#6a6a72', '#a8583a', '#4a5a6a'];
const CARS = ['#d83a30', '#3a6ad0', '#f0f0f0', '#40a060', '#f2c230', '#30343c'];
const OFFICES = ['#c8c4bc', '#b8bcc4', '#d8ccb8', '#a8b0b8'];
const TOWER_GLASS = ['#a8c8e8', '#c8d8e8', '#98b0c8', '#b8c0d0'];
const LEAVES = ['#4a8a3a', '#5a9a40', '#3a7a3a', '#6aa048'];

const rand = seeded(42);
const pick = <T>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
const between = (a: number, b: number) => a + (b - a) * rand();

const minis: MiniSpec[] = [];
function put(kind: MiniKind, x: number, z: number, w: number, d: number, h: number, colour: string, extra: Partial<MiniSpec> = {}): void {
  const hp = extra.hp ?? MINI_HP[kind];
  // (Nothing goes across the edge of a tier, half on it and half in the air)
  const hx = (extra.turn ? d : w) / 2, hz = (extra.turn ? w : d) / 2;
  const corners = [groundAt(x - hx, z - hz), groundAt(x + hx, z - hz), groundAt(x - hx, z + hz), groundAt(x + hx, z + hz)];
  if (Math.max(...corners) - Math.min(...corners) > 0.6) return;
  minis.push({ kind, pos: { x, y: groundAt(x, z), z }, w, d, h, colour, hp, ...(hp > 0 ? { group: `mini${minis.length}` } : {}), ...extra });
}

// The hill: the old village on top, either side of the road (a church, a brewery, cottages round them)
put('church', -11, 173, 3.6, 6, 4.6, '#d8d0c0', { roof: '#4a4a52' });
put('factory', 11, 173, 6, 4.4, 2.4, '#c8a888', { roof: '#6a4a3a' });
for (const side of [-1, 1]) {
  for (let z = 189; z > 160; z -= 3.6) {
    if (Math.abs(z - 173) < 5.5) continue; // (the church, the brewery)
    for (const x of [7.6, 11, 14.4]) {
      if (rand() < 0.18) put('tree', side * x, z, 1.1, 1.1, between(1.1, 1.4), pick(LEAVES));
      else put('house', side * x, z, between(1.5, 1.9), between(1.5, 1.8), between(0.8, 1.05), pick(WALLS), { roof: pick(ROOFS), turn: rand() < 0.5 });
    }
  }
}
for (const z of [190, 180, 168, 160]) for (const side of [-1, 1]) put('tree', side * (MAIN.half + 0.8), z, 1, 1, 1.2, pick(LEAVES));
put('car', 2.6, 184, 0.5, 1.1, 0.55, pick(CARS));
put('car', -2.4, 166, 0.5, 1.1, 0.55, pick(CARS));
// Round its foot, the lanes. West: allotments, rows of greenhouses and sheds, an orchard, a silo
for (let z = 206; z > 152; z -= 4.2) {
  if (z < 180 && z > 170) continue; // (the stair up the hill)
  for (const x of [-33, -28.5, -22]) {
    if (rand() < 0.3) put('tree', x + between(-0.5, 0.5), z, 1.1, 1.1, between(1, 1.4), pick(LEAVES));
    else put('shop', x, z, 2.6, 1.6, 0.8, '#d8f0e8', { roof: '#a8d8c8' });
  }
}
put('silo', -34, 168, 1.6, 1.6, 2.4, '#c8ccd0', { roof: '#9aa0a8' });
// East: a lorry park (trailers in rows, a depot, a tank farm) and billboards facing the road
put('factory', 27, 199, 7, 5, 2.4, '#a8b0b8', { roof: '#5a5e66' });
for (let z = 192; z > 180; z -= 3.2) for (const x of [21, 23.2, 25.4, 30, 32.2]) if (rand() < 0.8) put('train', x, z, 0.9, 2.6, 0.95, pick(['#f0f0f0', '#d83a30', '#3a6ad0', '#f2c230']), { turn: false });
for (const [x, z] of [[28, 166], [30.6, 166], [33.2, 166], [29.3, 163.4], [31.9, 163.4]] as const) put('fuel', x, z, 2.1, 2.1, 1.5, '#f0f0ec');
for (const z of [196, 162]) put('billboard', MAIN.half + 4, z, 2.4, 0.12, 1.6, '#ffffff', { turn: true });

// The outskirts. The motorway: four lanes, nose to tail, every car left where it stopped (walk through the lot)
for (let z = OUTSKIRTS.z0 - 6; z > OUTSKIRTS.z1 + 2; z -= 2.5) {
  for (const x of [-3.6, -1.3, 1.3, 3.6]) if (rand() < 0.82) put('car', x + between(-0.2, 0.2), z + between(-0.4, 0.4), 0.5, 1.1, 0.55, pick(CARS), { turn: false });
}
// The farm, west of it: two fields (drawn as floor), barns and a farmhouse, an orchard in rows
for (const [x, z] of [[-14, 132], [-26, 124], [-10, 96]] as const) put('house', x, z, 2.6, 3.4, 1.4, '#a8302a', { roof: '#5a3a2a', turn: rand() < 0.5 });
put('house', -24, 104, 2, 2, 1.1, '#f4ead8', { roof: '#6a6a72' });
// Grain silos by the barns
for (const [x, z] of [[-18.2, 135], [-18.2, 132.4], [-30, 126.5]] as const) put('silo', x, z, 1.5, 1.5, 2.2, '#c8ccd0', { roof: '#9aa0a8' });
// Billboards along the motorway, facing the traffic (Rivet's adverts: walk through them)
for (const z of [130, 114, 90]) put('billboard', -BANK.half - 1.6, z, 2.4, 0.12, 1.6, '#ffffff', { flip: true });
for (let x = -30; x <= -18; x += 2.4) for (let z = 90; z >= 82; z -= 2.6) put('tree', x, z, 1, 1, 1.1, pick(LEAVES));
// The retail park, east: big-box stores (office-sized: stomp or shoot them), a row of shops, a car park full
for (const [x, z] of [[14, 132], [26, 132], [30, 118]] as const) put('office', x, z, 5, 4, between(1.8, 2.2), pick(OFFICES));
for (let z = 112; z > 84; z -= 2.6) put('shop', MAIN.half + 1.6, z, 2.2, 1.8, 1.1, pick(WALLS), { roof: pick(ROOFS), turn: true, flip: true });
for (let x = 11; x < HOLE.half - 3; x += 1.7) for (let z = 124; z > 104; z -= 3) if (Math.hypot(x - WATER_TOWER.x, z - WATER_TOWER.z) > 4 && rand() < 0.75) put('car', x, z, 0.5, 1.1, 0.55, pick(CARS), { turn: false });
put('tower', WATER_TOWER.x, WATER_TOWER.z, WATER_TOWER.w, WATER_TOWER.w, WATER_TOWER.h, '#c8d0d8', { hp: 0 });
// Where the outskirts meet the suburbs: a petrol station and a row of trees
put('shop', -MAIN.half - 2.4, 84, 3, 2.2, 0.9, '#f2c230', { roof: '#d83a30', turn: true });
for (const z of [86.6, 81.4]) put('fuel', -MAIN.half - 5.6, z, 1.5, 1.5, 1.1, '#f0f0ec');
for (let x = MAIN.half + 3; x < HOLE.half - 2; x += 3) put('tree', x, 80, 1.1, 1.1, 1.2, pick(LEAVES));
for (let x = -HOLE.half + 3; x < -MAIN.half - 6; x += 3) put('tree', x, 79, 1.1, 1.1, 1.2, pick(LEAVES));

// The suburbs: both sides of the main street, rows of houses with a cross street every third row, trees between
for (const side of [-1, 1]) {
  let row = 0;
  for (let z = 71; z > 39; z -= 3.4, row++) {
    if (row % 3 === 2) continue; // a cross street
    for (let x = MAIN.half + 2.2; x < HOLE.half - 2; x += 3.3) {
      if (side > 0 && x >= WORKS.x0) continue; // (the works and the building site, east)
      if (rand() < 0.14) {
        put('tree', side * (x + between(-0.4, 0.4)), z + between(-0.4, 0.4), 1.1, 1.1, between(1, 1.4), pick(LEAVES));
        continue;
      }
      put('house', side * x, z, between(1.5, 2), between(1.5, 1.9), between(0.75, 1.05), pick(WALLS), { roof: pick(ROOFS), turn: rand() < 0.5 });
    }
  }
  // Trees along the main street
  for (let z = 72; z > 40; z -= 6) put('tree', side * (MAIN.half + 0.6), z, 1, 1, 1.2, pick(LEAVES));
}
// East of the suburbs, the works: two factories, and a tank farm of fuel (one sets off the next)
put('factory', 22, 66.5, 8, 5, 2.6, '#b8a890', { roof: '#6a6e76' });
put('factory', 31, 60, 7, 5, 2.4, '#a8b0b8', { roof: '#5a5e66', turn: true });
for (const [x, z] of [[17.2, 59.5], [19.8, 59.5], [22.4, 59.5], [18.5, 56.8], [21.1, 56.8]] as const) put('fuel', x, z, 2.1, 2.1, 1.5, '#f0f0ec');
// ...and south of it, a building site: flats going up, two cranes over them (they fall the way you push them)
put('apartment', 17, 48.5, 3.4, 3.2, 3.8, '#e8dcc8');
put('apartment', 17, 42, 3.4, 3.2, 3, '#d8c8b8');
put('apartment', 31.5, 50, 3.2, 3.4, 4.4, '#c8d0d8');
put('crane', 24, 46, 2.6, 2.6, 7.6, '#f2b233');
put('crane', 30, 41, 2.6, 2.6, 6.8, '#f2b233');
put('billboard', MAIN.half + 1.6, 64, 2.4, 0.12, 1.6, '#ffffff', { turn: true });
// Cars on the main street (and parked)
for (const [x, z, turn] of [[2.5, 60, false], [-2.5, 52, false], [3, 44, false], [-3.2, 20, false], [2.8, 8, false], [-2, -20, false], [3, -30, false], [-6, 36, true]] as const) {
  put('car', x, z, 0.5, 1.1, 0.55, pick(CARS), { turn });
}
// The railway: a line across the town, a train on it, the station by the main street
for (let i = 0; i < 6; i++) put('train', -22 + i * 2.7, 31.5, 2.5, 0.8, 0.85, i === 0 ? '#c8302a' : '#2a5a9a', { turn: true });
put('station', 10, 34.5, 5, 2.2, 1.3, '#e8d8b8', { roof: '#6a4a3a' });
for (let x = 14; x < HOLE.half - 2; x += 3.4) put('house', x, 36, 1.8, 1.6, 0.9, pick(WALLS), { roof: pick(ROOFS) });
for (let x = -HOLE.half + 3; x < -MAIN.half - 2; x += 3.4) if (x < -24 || x > -10) put('tree', x, 36, 1.1, 1.1, 1.3, pick(LEAVES));
// Downtown: blocks of offices, shops along the main street, skyscrapers out at the sides
for (const side of [-1, 1]) {
  for (let row = 0, z = 22; z > -44; row++, z -= 4.8) {
    if (row === 7) continue; // (a street left clear: the flight up to the towers)
    // Shops on the main street
    // (Their fronts to the street)
    put('shop', side * (MAIN.half + 1.3), z, 2.2, 1.8, between(1, 1.25), pick(WALLS), { roof: pick(ROOFS), turn: true, flip: side > 0 });
    put('shop', side * (MAIN.half + 1.3), z - 2.3, 2.2, 1.8, between(1, 1.25), pick(WALLS), { roof: pick(ROOFS), turn: true, flip: side > 0 });
    // Offices behind, a street (4 m) between each block of them
    for (let x = MAIN.half + 6; x < HOLE.half - 3; x += 5.6) {
      const at = { x: side * x, z: z - 1.2 };
      if (Math.hypot(at.x - GUN_TOWER.x, at.z - GUN_TOWER.z) < 5) continue;
      if (x > 22 && rand() < 0.5) put('tower', at.x, at.z, 3.4, 3.4, between(4.5, 7), pick(TOWER_GLASS));
      else if (rand() < 0.25) put('apartment', at.x, at.z, 3.4, 3.4, between(3, 4.2), pick(WALLS));
      else put('office', at.x, at.z, 3.4, 3.4, between(1.8, 3), pick(OFFICES));
    }
  }
}
// The tower with the gun post (it stays up: it's holding the gun)
put('tower', GUN_TOWER.x, GUN_TOWER.z, GUN_TOWER.w, GUN_TOWER.w, GUN_TOWER.h, '#98b0c8', { hp: 0 });
// The skyscrapers across the town, wall to wall: each its own group, so one can come down
const towerGroups: string[] = [];
for (let i = 0; i < TOWERS.columns; i++) {
  const x = -HOLE.half + TOWERS.size / 2 + i * TOWERS.size;
  const group = `towers${i}`;
  towerGroups.push(group);
  minis.push({ kind: 'tower', pos: { x, y: TIER.towers.y, z: TOWERS.z }, w: TOWERS.size, d: 4, h: TOWERS.h + (i % 3) * 0.6, colour: TOWER_GLASS[i % TOWER_GLASS.length], group, hp: 8 });
}
// The town square: its edges (houses and shops, trees), the church, the fountain, the bandstand, offices for cover
for (const side of [-1, 1]) {
  for (let z = -68; z > PLAZA.z1 + 2; z -= 3.6) put(rand() < 0.3 ? 'tree' : 'house', side * (PLAZA.half + 1.4), z, 1.8, 1.8, between(0.8, 1.1), pick(WALLS), { roof: pick(ROOFS), turn: true });
}
for (let x = -PLAZA.half + 2; x < PLAZA.half - 1; x += 3.6) if (Math.abs(x) > 4) put('house', x, PLAZA.z1 + 1.4, 1.8, 1.8, between(0.8, 1.1), pick(WALLS), { roof: pick(ROOFS) });
put('church', -22, -122.2, 4, 7, 5, '#e8e0d0', { roof: '#5a5a62' });
put('fountain', -14, -84, 2.4, 2.4, 1.1, '#c8c4bc');
put('bandstand', 16, -86, 3, 3, 1.6, '#ffffff', { roof: '#3a7a5a' });
put('office', 20, -112, 3.6, 3.6, 2.4, pick(OFFICES));
put('office', -20, -100, 3.6, 3.6, 2.2, pick(OFFICES));
put('office', 8, -126, 3.6, 3.6, 2.6, pick(OFFICES));
for (const [x, z] of [[-26, -72], [26, -70], [-8, -76], [10, -76], [24, -96], [-26, -108], [14, -118], [-6, -128]]) put('tree', x, z, 1.3, 1.3, 1.5, pick(LEAVES));

// The quarry: dump trucks, a crane over the benches, heaps of stone, a silo by the haul road (and things all
// put down after the rest of the town, so its layout stays as it was)
for (const [x, z] of [[-14, 360], [-8, 352], [10, 364], [-24, 346]] as const) put('train', x, z, 1.1, 2.4, 1.1, '#f2b233', { turn: rand() < 0.5 });
put('crane', -20, 356, 2.6, 2.6, 7.6, '#f2b233');
put('silo', 33, 360, 1.8, 1.8, 2.6, '#c8ccd0', { roof: '#9aa0a8' });
put('factory', -26, 374, 7, 4, 2.4, '#a8a090', { roof: '#6a6e76' });
// The reservoir: trees on the island, the valve tower (holding a gun post), the sailing club on the far bank
for (const [x, z] of [[-22, 305], [-17, 303], [-20, 300], [-15, 306]] as const) put('tree', x, z, 1.1, 1.1, between(1.1, 1.4), pick(LEAVES));
put('tower', VALVE_TOWER.x, VALVE_TOWER.z, VALVE_TOWER.w, VALVE_TOWER.w, VALVE_TOWER.h, '#d8d0c0', { hp: 0 });
for (const x of [-28, -24, -20, 20, 24, 28]) put('shop', x, 264, 2.6, 1.6, 0.9, pick(WALLS), { roof: pick(ROOFS) });
// The football ground: the cranes over the new stand at each corner, the scoreboard, the team coaches outside,
// the stands' seats (low: walk through them) in the team's colours
for (const x of [-STADIUM.pitch.half + 2, STADIUM.pitch.half - 2]) for (const z of [STADIUM.pitch.z0 - 2, STADIUM.pitch.z1 + 2]) put('crane', x, z, 2.6, 2.6, 7.2, '#e8e8e8');
put('billboard', 20, STADIUM.z1 + 1.5, 4, 0.12, 2, '#ffffff');
for (const x of [-20, -14]) put('train', x, 208, 2.8, 0.9, 1.1, '#c8302a', { turn: true });
for (const side of [-1, 1]) for (let z = STADIUM.z0 - 6; z > STADIUM.z1 + 5; z -= 2.6) for (const x of [25.5, 29.5, 33.5]) if (rand() < 0.5) put('shop', side * x, z, 2.2, 1.2, 0.5, side < 0 ? '#c8302a' : '#f0f0f0', { roof: side < 0 ? '#f0f0f0' : '#c8302a' });

// Cars parked down the suburbs' main street, nose to tail either side (you'll be glad of something to hide behind)
for (const [x, z] of [[-3.9, 73.5], [3.9, 72], [-3.7, 69.4], [1.2, 69], [3.8, 66.6], [-1.4, 66.2], [-3.9, 64.4], [3.9, 62.4], [-3.8, 60.2], [1.6, 63.4]] as const) put('car', x, z, 0.5, 1.1, 0.55, pick(CARS), { turn: false });

// A press can't have a shop stood in it: the ones where they are go
const PRESS_AT = [15.2, 5.6, -4];
const inPress = (m: MiniSpec) => Math.abs(m.pos.x) < 10 && m.pos.z < 24 && PRESS_AT.some((z) => Math.abs(m.pos.z - z) < 2.6) && m.kind !== 'tower';
for (let i = minis.length - 1; i >= 0; i--) if (inPress(minis[i])) minis.splice(i, 1);

// SMALL: every house, tree and car of that street, five times the size (nothing here goes under your feet: it's you
// that's small). SCALE's hammers bring them down.
const street: MiniSpec[] = minis.filter((m) => Math.abs(m.pos.x) < STREET.half - 1 && m.pos.z < STREET.z0 - 1 && m.pos.z > STREET.z1).map((m, i) => {
  const at = inStreet(m.pos.x, m.pos.z);
  return { ...m, pos: { x: at.x, y: (m.pos.y - TIER.suburbs.y) * RATIO, z: at.z }, w: m.w * RATIO, d: m.d * RATIO, h: m.h * RATIO, group: `street${i}`, hp: m.kind === 'car' ? 10 : 30 };
});
minis.push(...street);

// Act 2's square: what's round SCALE's, five times the size, round the edge and out on it to hide behind
const big = (kind: MiniKind, x: number, z: number, w: number, d: number, h: number, colour: string, extra: Partial<MiniSpec> = {}) =>
  minis.push({ kind, pos: { x: SMALL_SQUARE.x + x, y: 0, z: SMALL_SQUARE.z + z }, w: w * RATIO, d: d * RATIO, h: h * RATIO, colour, hp: 60, group: `square${minis.length}`, ...extra });
big('fountain', -15, -4, 2.4, 2.4, 1.1, '#c8c4bc');
big('bandstand', 17, 8, 2.2, 2.2, 1.6, '#ffffff', { roof: '#3a7a5a' });
big('car', 8, -17, 0.5, 1.1, 0.55, CARS[0]);
big('car', -9, 17, 0.5, 1.1, 0.55, CARS[4], { turn: true });
big('car', 23, -14, 0.5, 1.1, 0.55, CARS[1]);
for (const side of [-1, 1]) for (let i = 0; i < 7; i++) big(i % 3 === 1 ? 'shop' : 'house', side * 42, -30 + i * 11, 1.8, 1.8, 0.9 + (i % 3) * 0.12, WALLS[(i + (side > 0 ? 3 : 0)) % WALLS.length], { roof: ROOFS[i % ROOFS.length], turn: true, flip: side > 0, hp: 0, group: undefined });
for (let i = 0; i < 7; i++) big(i === 3 ? 'office' : 'house', -33 + i * 11, 42, 1.8, 1.8, 1 + (i === 3 ? 0.9 : 0), WALLS[i], { roof: ROOFS[(i + 2) % ROOFS.length], flip: true, hp: 0, group: undefined });
for (const x of [-30, 30]) big('church', x, -44, 3, 5, 5, '#e8e0d0', { roof: '#5a5a62', hp: 0, group: undefined });
for (const [x, z] of [[-28, 24], [28, 27], [-27, -24]] as const) big('tree', x, z, 1.3, 1.3, 1.5, LEAVES[1]);

// Act 3's country: five times smaller than the toys. Villages, a town with a tower or two, woods, lorries on the
// roads; the whole lot no higher than your ankles (and all of it goes the way of the rest)
const land = seeded(7);
const tiny = (kind: MiniKind, x: number, z: number, w: number, d: number, h: number, colour: string, extra: Partial<MiniSpec> = {}) =>
  minis.push({ kind, pos: { x: COUNTRY.x + x, y: 0.04, z: COUNTRY.z + z }, w, d, h, colour, hp: 1, group: `mini-land${minis.length}`, ...extra });
const of = <T>(a: readonly T[]) => a[Math.floor(land() * a.length)];
const VILLAGES: [number, number, number][] = [[-20, 16, 16], [18, 20, 12], [22, -10, 14], [-24, -14, 14], [4, 4, 22], [-6, -26, 10]];
for (const [vx, vz, n] of VILLAGES) {
  for (let i = 0; i < n; i++) {
    const a = land() * Math.PI * 2, d = 1.2 + land() * 4.6, x = vx + Math.cos(a) * d, z = vz + Math.sin(a) * d;
    if (Math.abs(x) < 1 || Math.abs(z - 8) < 1) continue; // (the roads)
    tiny('house', x, z, 0.5 + land() * 0.25, 0.5, 0.3 + land() * 0.12, of(WALLS), { roof: of(ROOFS), turn: land() < 0.5 });
  }
  tiny('church', vx + 0.6, vz + 0.4, 0.7, 1.2, 1, '#e8e0d0', { roof: '#5a5a62' });
}
for (let i = 0; i < 9; i++) tiny(i % 3 ? 'office' : 'tower', 4 + (i % 3) * 1.4, -9 - Math.floor(i / 3) * 1.4, 0.8, 0.8, i % 3 ? 0.7 + land() * 0.4 : 1.4, i % 3 ? of(OFFICES) : of(TOWER_GLASS));
for (let i = 0; i < 110; i++) {
  const x = -33 + land() * 66, z = -33 + land() * 66, wood = Math.sin(x * 0.21) + Math.cos(z * 0.17 + 1);
  if (wood > 0.35 && Math.abs(x) > 1.2 && Math.abs(z - 8) > 1.2) tiny('tree', x, z, 0.42, 0.42, 0.34 + land() * 0.16, of(LEAVES));
}
for (let i = 0; i < 16; i++) { const along = -32 + i * 4 + land() * 2; if (i % 2) tiny('car', 0.25, along, 0.16, 0.36, 0.17, of(CARS)); else tiny('car', along, 8.25, 0.16, 0.36, 0.17, of(CARS), { turn: true }); }

/** The town, all of it (the renderer and the tests want it). */
export const MINIS: readonly MiniSpec[] = minis;
export const TOWER_GROUPS: readonly string[] = towerGroups;

const ROCK = HOLE.rim;
/** Rock on every side (solid), this high. */
const walled = (x0: number, x1: number, z0: number, z1: number, h: number): Block[] => [
  block('wall', box(x0 - 8, -1, z0 - 8, x0, h, z1 + 8), { look: 'rock' }),
  block('wall', box(x1, -1, z0 - 8, x1 + 8, h, z1 + 8), { look: 'rock' }),
  block('wall', box(x0, -1, z0 - 8, x1, h, z0), { look: 'rock' }),
  block('wall', box(x0, -1, z1, x1, h, z1 + 8), { look: 'rock' }),
];
/** An unseen fence round a fight's floor. */
const ring = (c: { x: number; z: number; half: number }): Block[] => {
  const h = c.half;
  return [[-h - 2, -h, -h - 2, h + 2], [h, h + 2, -h - 2, h + 2], [-h, h, -h - 2, -h], [-h, h, h, h + 2]].map(([x0, x1, z0, z1]) => block('wall', box(c.x + x0, -1, c.z + z0, c.x + x1, 70, c.z + z1), { unseen: true }));
};
/** The country's fields: a patchwork (middle, size, what's in them). */
const FIELDS: [number, number, number, number, Block['look']][] = [];
for (let x = -90; x <= 90; x += 15) for (let z = -90; z <= 90; z += 13) if ((x * 7 + z * 3) % 4 !== 0) FIELDS.push([x + 6, z, 12, 10.5, (x + z) % 2 === 0 ? 'mud' : (x * z) % 5 === 0 ? 'gravel' : 'leaves']);

/**
 * The handles SCALE's left on things (src/game/proportion.ts). Yours to shoot: the causeway, pulled out over the gap;
 * two stands on the football pitch and two shops before the towers that shoot out across whatever's there; a
 * paving slab that takes you up over the towers. SCALE's: the far stand, pulled up in your way; and downtown, the
 * presses, shops that slam together across the main street.
 */
const D = TIER.downtown.y, T = TIER.towers.y;
const press = (id: string, z: number, y: number, phase: number) => ([-1, 1] as const).map((side) => ({
  id: `${id}${side < 0 ? 'w' : 'e'}`, kind: 'press' as const, axis: 'x' as const, phase,
  from: box(side * 5.6, y, z - 1.4, side * 9, y + 4.6, z + 1.4), to: box(side * 0.05, y, z - 1.4, side * 9, y + 4.6, z + 1.4), handle: { x: -side * 0.7, y: 0.6, z: 0 },
}));
const ram = (id: string, side: 1 | -1, z: number, y: number, x0: number, reach: number) => ({
  id, kind: 'ram' as const, axis: 'x' as const,
  from: box(side * x0, y, z - 1.5, side * (x0 + 3), y + 2.6, z + 1.5), to: box(side * (x0 - reach), y, z - 1.5, side * (x0 + 3), y + 2.6, z + 1.5),
});
export const PROPORTION: ProportionSpec = {
  stretches: [
    { id: 'causeway', kind: 'bridge', axis: 'z', from: box(-MAIN.half, -0.8, RESERVOIR.gap.z0, MAIN.half, -0.02, RESERVOIR.gap.z0 + 1), to: box(-MAIN.half, -0.8, RESERVOIR.gap.z1 - 0.2, MAIN.half, -0.02, RESERVOIR.gap.z0 + 1), handle: { x: 0, y: 1.9, z: -1.4 } },
    ram('pitchW', -1, 241, 0.04, 18.5, 18), ram('pitchE', 1, 231, 0.04, 18.5, 18),
    { id: 'stand', kind: 'gate', axis: 'y', area: box(-HOLE.half, -1, 221, HOLE.half, 40, 236), from: box(-HOLE.half, -0.9, 209.6, HOLE.half, 0.06, 211.4), to: box(-HOLE.half, -0.9, 209.6, HOLE.half, 13, 211.4), handle: { x: 0, y: -4.5, z: 1.9 } },
    ...press('press1', PRESS_AT[0], D, 0), ...press('press2', PRESS_AT[1], D, 0.5), ...press('press3', PRESS_AT[2], D, 0), 
    ram('shopW', -1, -37, T, 9, 13), ram('shopE', 1, -43, T, 9, 13),
    { id: 'slab', kind: 'lift', axis: 'y', from: box(1.8, T - 0.5, -47.6, 5, T + 0.25, -44.4), to: box(1.8, T - 0.5, -47.6, 5, T + 9.4, -44.4), handle: { x: 0, y: 1.3, z: -2.4 } },
  ],
  express: { z: 31.5, x0: -HOLE.half, x1: HOLE.half, y: TIER.suburbs.y + 0.5, area: box(-HOLE.half, -1, 28, HOLE.half, 40, 50), hides: minis.filter((m) => m.kind === 'train' && Math.abs(m.pos.z - 31.5) < 0.5).map((m) => m.group!) },
  shrink: {
    area: box(-HOLE.half, -1, 60, HOLE.half, 60, 76), town: { x: 0, y: TIER.suburbs.y + 0.04, z: STREET.z0 }, copy: STREET.at,
    handle: { x: STREET.at.x, y: 3, z: STREET_END + 4 }, hammers: box(STREET.at.x - 25, 0, STREET_END + 12, STREET.at.x + 25, 60, 10),
  },
  small: { at: { x: SMALL_SQUARE.x, y: 0.05, z: SMALL_SQUARE.z + 12 }, centre: SMALL_SQUARE, half: SMALL_SQUARE.half, scale: { x: SMALL_SQUARE.x, y: 0, z: SMALL_SQUARE.z - SMALL_SQUARE.half - 24 } },
  giant: { at: { x: COUNTRY.x, y: 0.05, z: COUNTRY.z + 16 }, centre: COUNTRY, half: COUNTRY.half - 3, scale: { x: COUNTRY.x, y: 0, z: COUNTRY.z - 10 } },
};

const blocks: Block[] = [
  // The floor of the hole: the main street, the town either side of it, the square
  block('floor', box(-MAIN.half, -1, PLAZA.z0, MAIN.half, 0, STADIUM.z0), { look: 'asphalt' }),
  block('floor', box(-HOLE.half, -1, PLAZA.z0, -MAIN.half, 0, STADIUM.z0), { look: 'paving' }),
  block('floor', box(MAIN.half, -1, PLAZA.z0, HOLE.half, 0, STADIUM.z0), { look: 'paving' }),
  block('floor', box(-HOLE.half, -1, HOLE.z1, HOLE.half, 0, PLAZA.z0), { look: 'cobbles' }),
  // The farm's fields (ploughed, and green), and the retail park's car park
  block('floor', box(-HOLE.half, 0, 112, -MAIN.half - 3, 0.04, 140), { look: 'mud' }),
  block('floor', box(-HOLE.half, 0, TIER.suburbs.z, -MAIN.half - 3, 0.04, 110), { look: 'leaves' }),
  block('floor', box(MAIN.half + 3, 0, 102, HOLE.half, 0.04, 126), { look: 'asphalt' }),
  // The football ground's pitch
  block('floor', box(-STADIUM.pitch.half, 0, STADIUM.pitch.z1, STADIUM.pitch.half, 0.04, STADIUM.pitch.z0), { look: 'leaves' }),
  // The lie of the land (hills, banks, terraces, steps)
  ...rises.map((r) => block('floor', r.b, { look: r.look })),
  // The sides of the hole: rock, too steep to climb
  block('wall', box(-HOLE.half - 6, QB - 1, HOLE.z1 - 6, -HOLE.half, ROCK, HOLE.z0 + 6), { look: 'rock' }),
  block('wall', box(HOLE.half, QB - 1, HOLE.z1 - 6, HOLE.half + 6, ROCK, HOLE.z0 + 6), { look: 'rock' }),
  block('wall', box(-HOLE.half, QB - 1, HOLE.z0, HOLE.half, ROCK, HOLE.z0 + 6), { look: 'rock' }),
  block('wall', box(-HOLE.half, QB - 1, HOLE.z1 - 6, HOLE.half, ROCK, HOLE.z1), { look: 'rock' }),
  // Over the rim, unseen: the walker's boosters can't lift it out of the hole
  block('wall', box(-HOLE.half - 6, ROCK, HOLE.z1 - 6, -HOLE.half, 60, HOLE.z0 + 6), { unseen: true }),
  block('wall', box(HOLE.half, ROCK, HOLE.z1 - 6, HOLE.half + 6, 60, HOLE.z0 + 6), { unseen: true }),
  block('wall', box(-HOLE.half, ROCK, HOLE.z0, HOLE.half, 60, HOLE.z0 + 6), { unseen: true }),
  block('wall', box(-HOLE.half, ROCK, HOLE.z1 - 6, HOLE.half, 60, HOLE.z1), { unseen: true }),
  // SCALE's ring: up once it's awake (and down again if you go down)
  block('wall', box(-RING.half - 2, -1, RING.z1 - 2, -RING.half, 60, RING.z0 + 2), { unseen: true, group: SEAL }),
  block('wall', box(RING.half, -1, RING.z1 - 2, RING.half + 2, 60, RING.z0 + 2), { unseen: true, group: SEAL }),
  block('wall', box(-RING.half - 2, -1, RING.z1 - 2, RING.half + 2, 60, RING.z1), { unseen: true, group: SEAL }),
  block('wall', box(-RING.half - 2, -1, RING.z0, RING.half + 2, 60, RING.z0 + 2), { unseen: true, group: SEAL }),
  // SMALL: the street's floor (asphalt, and paving either side), rock to either side and beyond, no way back; and
  // act 2's square, and act 3's country, each with nothing over the edge of it
  ...([[STREET.at.x - MAIN.half * RATIO, STREET.at.x + MAIN.half * RATIO, 'asphalt'], [STREET.at.x - STREET_HALF, STREET.at.x - MAIN.half * RATIO, 'paving'], [STREET.at.x + MAIN.half * RATIO, STREET.at.x + STREET_HALF, 'paving']] as const).map(([x0, x1, look]) => block('floor', box(x0, -1, STREET_END - 20, x1, 0, 24), { look })),
  ...walled(STREET.at.x - STREET_HALF, STREET.at.x + STREET_HALF, STREET_END - 20, 24, 24),
  block('floor', box(SMALL_SQUARE.x - 220, -1, SMALL_SQUARE.z - 220, SMALL_SQUARE.x + 220, 0, SMALL_SQUARE.z + 200), { look: 'cobbles' }),
  // (and unseen, over the rock: no boosting out of it)
  ...ring({ x: STREET.at.x, z: (STREET_END + 4) / 2, half: STREET_HALF - 0.5 }),
  ...ring(SMALL_SQUARE),
  block('floor', box(COUNTRY.x - 200, -1, COUNTRY.z - 200, COUNTRY.x + 200, 0, COUNTRY.z + 200), { look: 'leaves' }),
  block('floor', box(COUNTRY.x - 0.55, 0, COUNTRY.z - 200, COUNTRY.x + 0.55, 0.03, COUNTRY.z + 200), { look: 'asphalt' }),
  block('floor', box(COUNTRY.x - 200, 0, COUNTRY.z + 7.45, COUNTRY.x + 200, 0.025, COUNTRY.z + 8.55), { look: 'asphalt' }),
  ...FIELDS.map(([x, z, w, d, look]) => block('floor', box(COUNTRY.x + x - w / 2, 0, COUNTRY.z + z - d / 2, COUNTRY.x + x + w / 2, 0.015, COUNTRY.z + z + d / 2), { look })),
  ...ring(COUNTRY),
  // The town (drawn by src/render/minicity.ts)
  ...minis.flatMap((m) => miniBoxes(m).map((b) => block('block', b, { unseen: true, ...(m.group ? { group: m.group, breakable: m.hp } : {}) }))),
];

/** The town's little; its machines aren't. How many times bigger each is here than anywhere else. */
export const GROWN_BY: Level['grown'] = { hopper: 2.3, rammer: 2, splitter: 2, warden: 1.9, drone: 2, bomber: 1.9, sentry: 1.7, tank: 2.6 };
const laid: EnemySpawn[] = [
  // The quarry: hoppers on its floor and up on the benches, drones, a gun post on the ledge looking down
  { kind: 'hopper', pos: { x: -12, y: 0.5, z: 350 } },
  { kind: 'hopper', pos: { x: -6, y: 0.5, z: 329 } },
  { kind: 'drone', pos: { x: 6, y: 7, z: 346 } },
  { kind: 'drone', pos: { x: -22, y: 8, z: 336 } },
  { kind: 'sentry', pos: { x: 33, y: 0.6, z: 344 } },
  { kind: 'rammer', pos: { x: 27, y: 0.6, z: 352 } },
  // The reservoir: rammers down the causeway, drones and a bomber over the water, a gun post on the valve
  // tower, a hopper on the island
  { kind: 'rammer', pos: { x: 0, y: 0.6, z: 308 } },
  { kind: 'rammer', pos: { x: 1, y: 0.6, z: 276 } },
  { kind: 'drone', pos: { x: -4, y: 7, z: 304 } },
  { kind: 'drone', pos: { x: 10, y: 8, z: 282 } },
  { kind: 'bomber', pos: { x: -8, y: 12, z: 290 } },
  { kind: 'sentry', pos: { x: VALVE_TOWER.x, y: VALVE_TOWER.h + 0.6, z: VALVE_TOWER.z } },
  { kind: 'hopper', pos: { x: -18, y: 0.5, z: 302 } },
  // The football ground: guns up in both stands, hoppers and a warden on the pitch, a drone, a bomber
  { kind: 'sentry', pos: { x: -34, y: 0.6, z: 244 } },
  { kind: 'sentry', pos: { x: 34, y: 0.6, z: 230 } },
  { kind: 'hopper', pos: { x: -10, y: 0.5, z: 246 } },
  { kind: 'hopper', pos: { x: 12, y: 0.5, z: 228 } },
  { kind: 'warden', pos: { x: 0, y: 1, z: 226 } },
  { kind: 'drone', pos: { x: 0, y: 9, z: 238 } },
  { kind: 'bomber', pos: { x: 10, y: 12, z: 232 } },
  // The hill: on the road over the top, in both lanes round its foot (heights here are over the ground)
  { kind: 'drone', pos: { x: -8, y: 7, z: 186 } },
  { kind: 'rammer', pos: { x: 2, y: 0.6, z: 178 } },
  { kind: 'hopper', pos: { x: -2, y: 0.5, z: 164 } },
  { kind: 'hopper', pos: { x: -26, y: 0.5, z: 196 } },
  { kind: 'drone', pos: { x: -28, y: 7, z: 166 } },
  { kind: 'rammer', pos: { x: -24, y: 0.6, z: 156 } },
  { kind: 'hopper', pos: { x: 27, y: 0.5, z: 176 } },
  { kind: 'drone', pos: { x: 28, y: 8, z: 158 } },
  { kind: 'bomber', pos: { x: 24, y: 12, z: 186 } },
  // The outskirts: drones over the jam, hoppers in the fields, rammers down the motorway, a gun post on the
  // water tower, bombers over the retail park
  { kind: 'drone', pos: { x: -3, y: 7, z: 126 } },
  { kind: 'drone', pos: { x: 5, y: 8, z: 120 } },
  { kind: 'hopper', pos: { x: -16, y: 0.5, z: 128 } },
  { kind: 'hopper', pos: { x: -24, y: 0.5, z: 116 } },
  { kind: 'hopper', pos: { x: -23, y: 0.5, z: 100 } },
  { kind: 'rammer', pos: { x: 2, y: 2.6, z: 104 } }, // (on the motorway's deck)
  { kind: 'rammer', pos: { x: -2, y: 2.6, z: 98 } },
  { kind: 'sentry', pos: { x: WATER_TOWER.x, y: WATER_TOWER.h + 0.6, z: WATER_TOWER.z } },
  { kind: 'bomber', pos: { x: 18, y: 11, z: 112 } },
  { kind: 'drone', pos: { x: 20, y: 7, z: 92 } },
  { kind: 'splitter', pos: { x: 0, y: 0.65, z: 88 } },
  { kind: 'drone', pos: { x: -20, y: 8, z: 136 } },
  { kind: 'rammer', pos: { x: 3, y: 0.6, z: 128 } },
  { kind: 'hopper', pos: { x: -28, y: 0.5, z: 96 } },
  { kind: 'bomber', pos: { x: -16, y: 12, z: 104 } },
  // The suburbs
  { kind: 'drone', pos: { x: -4, y: 6, z: 50 } },
  { kind: 'drone', pos: { x: 6, y: 7, z: 46 } },
  { kind: 'hopper', pos: { x: 0, y: 0.5, z: 54 } },
  { kind: 'hopper', pos: { x: 14, y: 0.5, z: 62 } },
  { kind: 'drone', pos: { x: -14, y: 8, z: 64 } },
  { kind: 'bomber', pos: { x: 0, y: 11, z: 42 } },
  { kind: 'hopper', pos: { x: -20, y: 0.5, z: 54 } },
  { kind: 'rammer', pos: { x: 0, y: 0.6, z: 66 } },
  // The works and the building site: drones over the tanks, a hopper in the yard, a gun post on the tallest of
  // the flats (bring it down and the gun comes with it), a warden on the site
  { kind: 'drone', pos: { x: 24, y: 7, z: 62 } },
  { kind: 'drone', pos: { x: 18, y: 8, z: 52 } },
  { kind: 'hopper', pos: { x: 25.5, y: 0.5, z: 54 } },
  { kind: 'sentry', pos: { x: 31.5, y: 5, z: 50 } },
  { kind: 'warden', pos: { x: 22, y: 1, z: 40 } },
  // The railway: rammers up the main street
  { kind: 'rammer', pos: { x: 2, y: 0.6, z: 26 } },
  { kind: 'rammer', pos: { x: -2, y: 0.6, z: 22 } },
  // Downtown: a gun post on the tower, bombers, drones, a splitter
  { kind: 'sentry', pos: { x: GUN_TOWER.x, y: GUN_TOWER.h + 0.6, z: GUN_TOWER.z } },
  { kind: 'bomber', pos: { x: 0, y: 10, z: 6 } },
  { kind: 'drone', pos: { x: -6, y: 7, z: -8 } },
  { kind: 'drone', pos: { x: 6, y: 7, z: -14 } },
  { kind: 'splitter', pos: { x: 1, y: 0.65, z: -22 } },
  { kind: 'rammer', pos: { x: 2, y: 0.6, z: -4 } },
  { kind: 'drone', pos: { x: 14, y: 8, z: 12 } },
  { kind: 'hopper', pos: { x: -2, y: 0.5, z: -30 } },
  { kind: 'rammer', pos: { x: -2, y: 0.6, z: 10 } },
  { kind: 'splitter', pos: { x: -1, y: 0.65, z: 0 } },
  { kind: 'drone', pos: { x: -18, y: 8, z: -20 } },
  { kind: 'drone', pos: { x: 20, y: 9, z: -30 } },
  { kind: 'bomber', pos: { x: 8, y: 11, z: -28 } },
  // SMALL: CULL's shrunk a few of its own to come in after you
  { kind: 'hopper', pos: { x: STREET.at.x - 8, y: 0.5, z: -38 } },
  { kind: 'hopper', pos: { x: STREET.at.x + 9, y: 0.5, z: -44 } },
  { kind: 'rammer', pos: { x: STREET.at.x, y: 0.6, z: -62 } },
  { kind: 'drone', pos: { x: STREET.at.x + 6, y: 8, z: -76 } },
  { kind: 'drone', pos: { x: STREET.at.x - 10, y: 9, z: -80 } },
  { kind: 'rammer', pos: { x: STREET.at.x - 12, y: 0.6, z: -92 } },
  // Before the skyscrapers
  { kind: 'warden', pos: { x: 0, y: 1, z: -40 } },
  { kind: 'drone', pos: { x: 4, y: 8, z: -44 } },
  { kind: 'bomber', pos: { x: -4, y: 11, z: -46 } },
  { kind: 'warden', pos: { x: -8, y: 1, z: -36 } },
];

/**
 * Fewer of them than it was laid out with, each worth more: two of every three (the gun posts up on things, and the
 * ones in the street you're small in, all stay). And CULL's walkers: one on the pitch, one in the car park, one
 * downtown, and the pair of them before the towers.
 */
const enemies: EnemySpawn[] = [
  ...laid.filter((e, i) => e.kind === 'sentry' || e.kind === 'warden' || e.pos.x > 200 || i % 3 !== 1).map((e) => ({ ...e, size: e.pos.x > 200 ? 1.6 : GROWN_BY?.[e.kind] })),
  ...([[4, 242], [10, 112], [-3, 14], [-3, -31], [3.2, -46]] as const).map(([x, z]): EnemySpawn => ({ kind: 'strider', tough: 2.2, pos: { x, y: 2.05, z } })),
];

// (Up on the ground where each stands)
for (const e of enemies) e.pos.y += groundAt(e.pos.x, e.pos.z);

const checkpoints: Checkpoint[] = [
  { area: null, spawn: { x: 0, y: QUARRY.floor, z: 370 }, yaw: 0 },
  { area: box(-HOLE.half, -1, RESERVOIR.z0, HOLE.half, 40, QUARRY.z1), spawn: { x: 0, y: 0, z: 323 }, yaw: 0 },
  { area: box(-MAIN.half, -1, STADIUM.z0, MAIN.half, 40, RESERVOIR.z1), spawn: { x: 0, y: 0, z: 264 }, yaw: 0 },
  { area: box(-HOLE.half, -1, 206, HOLE.half, 40, 210), spawn: { x: 0, y: 0, z: 208 }, yaw: 0 },
  { area: box(-MAIN.half, BANK.h - 1, 146, MAIN.half, BANK.h + 5, 152), spawn: { x: 0, y: BANK.h + 0.1, z: 148 }, yaw: 0 },
  { area: box(-MAIN.half, -1, 77, MAIN.half, 40, 81), spawn: { x: 0, y: groundAt(0, 79), z: 79 }, yaw: 0 },
  // (small; and back up to size)
  { area: box(STREET.at.x - 60, -1, -40, STREET.at.x + 60, 40, 20), spawn: { x: STREET.at.x, y: 0.05, z: -9 }, yaw: 0 },
  { area: box(-MAIN.half, -1, 52, MAIN.half, 40, 59), spawn: { x: 0, y: groundAt(0, 57), z: 57 }, yaw: 0 },
  { area: box(-MAIN.half, -1, 33, MAIN.half, 40, 37), spawn: { x: 0, y: groundAt(0, 35), z: 35 }, yaw: 0 },
  { area: box(-MAIN.half, -1, PLAZA.z0, MAIN.half, 40, TOWERS.z - 3), spawn: { x: 0, y: groundAt(0, -58), z: -58 }, yaw: 0 },
];

const trigger = (id: string, b: Box) => ({ id, areas: [b] });

export const WALKER_LEVEL: Level = {
  name: 'OUT OF PROPORTION',
  theme: {
    skyTop: '#3a7ad8',
    skyHorizon: '#ffd8a8', // late afternoon
    fog: '#e8c8a8',
    fogNear: 70,
    fogFar: 240,
    floor: '#5a5e66',
    wall: '#8a7a6a',
    platform: '#f2b233',
    block: '#c9cfd8',
    water: '#2aa8c0',
    sun: { colour: '#ffe0b0', intensity: 2.6, from: [-0.6, 0.7, 0.4] },
  },
  blocks,
  spawn: checkpoints[0].spawn,
  spawnYaw: 0,
  killY: -40,
  checkpoints,
  enemies,
  grown: GROWN_BY,
  // CULL's drop-ships: one over the football ground's pitch, one over the hill, one over the retail park's car park, one by the works, one as you cross the railway, one
  // downtown, one before the towers. Each beams down a wave; shoot it down first and the rest never come
  dropships: [
    { area: box(-HOLE.half, -1, STADIUM.pitch.z0 - 2, HOLE.half, 40, STADIUM.pitch.z0 + 2), at: { x: 0, y: 0, z: 236 }, from: { x: -90, y: 50, z: 300 }, kinds: ['hopper', 'rammer', 'drone', 'hopper', 'rammer'] },
    { area: box(-HOLE.half, -1, 168, HOLE.half, 40, 172), at: { x: 0, y: 0, z: 162 }, from: { x: -90, y: 50, z: 230 }, kinds: ['hopper', 'rammer', 'drone', 'hopper'] },
    { area: box(-HOLE.half, -1, 104, HOLE.half, 40, 108), at: { x: 16, y: 0, z: 110 }, from: { x: 80, y: 45, z: 150 }, kinds: ['hopper', 'rammer', 'hopper', 'drone', 'rammer'] },
    { area: box(-HOLE.half, -1, 52, HOLE.half, 40, 56), at: { x: -2, y: 0, z: 42 }, from: { x: 90, y: 45, z: 90 }, kinds: ['hopper', 'rammer', 'drone', 'hopper', 'splitter'] },
    { area: box(-HOLE.half, -1, 26, HOLE.half, 40, 30), at: { x: -2, y: 0, z: 12 }, from: { x: -90, y: 50, z: 0 }, kinds: ['rammer', 'splitter', 'hopper', 'drone', 'hopper', 'rammer'] },
    { area: box(-HOLE.half, -1, 4, HOLE.half, 40, 8), at: { x: 0, y: 0, z: -4 }, from: { x: -90, y: 50, z: -40 }, kinds: ['drone', 'rammer', 'hopper', 'rammer', 'drone'] },
    { area: box(-HOLE.half, -1, -26, HOLE.half, 40, -22), at: { x: 6, y: 0, z: -38 }, from: { x: 90, y: 55, z: -70 }, kinds: ['warden', 'rammer', 'bomber', 'splitter', 'hopper', 'drone'] },
  ],
  pickups: [
    // SMALL: down the street; and act 2's square, act 3's country
    { pos: { x: STREET.at.x - 14, y: 0.6, z: -34 }, big: true },
    { pos: { x: STREET.at.x + 14, y: 0.6, z: -70 }, big: true },
    { pos: { x: SMALL_SQUARE.x - 26, y: 0.6, z: SMALL_SQUARE.z + 6 }, big: true },
    { pos: { x: SMALL_SQUARE.x + 26, y: 0.6, z: SMALL_SQUARE.z + 16 }, big: true },
    { pos: { x: SMALL_SQUARE.x + 14, y: 0.6, z: SMALL_SQUARE.z - 24 }, big: true },
    { pos: { x: COUNTRY.x - 24, y: 0.6, z: COUNTRY.z + 22 }, big: true },
    { pos: { x: COUNTRY.x + 24, y: 0.6, z: COUNTRY.z + 2 }, big: true },
    { pos: { x: COUNTRY.x - 22, y: 0.6, z: COUNTRY.z - 22 }, big: true },
    // The quarry, the reservoir, the football ground
    { pos: { x: 0, y: 0.6, z: 352 }, big: true },
    { pos: { x: -16, y: 0.6, z: 329 }, big: true },
    { pos: { x: 33, y: 0.6, z: 336 }, big: false },
    { pos: { x: -19, y: 0.6, z: 304 }, big: true },
    { pos: { x: VALVE_TOWER.x - 0.8, y: VALVE_TOWER.h + 0.6, z: VALVE_TOWER.z }, big: true },
    { pos: { x: 0, y: 0.6, z: 270 }, big: false },
    { pos: { x: 0, y: 0.6, z: 237 }, big: true },
    { pos: { x: -34, y: 0.6, z: 232 }, big: true },
    { pos: { x: 34, y: 0.6, z: 250 }, big: false },
    // The hill: on top, and in each lane
    { pos: { x: 0, y: 0.6, z: 176 }, big: true },
    { pos: { x: -30, y: 0.6, z: 186 }, big: true },
    { pos: { x: 32, y: 0.6, z: 178 }, big: false },
    // The outskirts: on the farm, on the water tower (by the gun post), in the car park, by the petrol station
    { pos: { x: -24, y: 0.6, z: 128 }, big: true },
    { pos: { x: WATER_TOWER.x - 1, y: WATER_TOWER.h + 0.6, z: WATER_TOWER.z }, big: true },
    { pos: { x: 18, y: 0.6, z: 110 }, big: false },
    { pos: { x: -10, y: 0.6, z: 84 }, big: true },
    // The suburbs, the railway, downtown
    { pos: { x: 0, y: 0.6, z: 58 }, big: false },
    { pos: { x: -20, y: 0.6, z: 54 }, big: true },
    { pos: { x: 12, y: 0.6, z: 54 }, big: false },
    { pos: { x: 25.5, y: 0.6, z: 51 }, big: true },
    { pos: { x: -20, y: 0.6, z: 46 }, big: true },
    { pos: { x: 0, y: 0.6, z: 36 }, big: true },
    { pos: { x: 22, y: 0.6, z: 8 }, big: false },
    { pos: { x: GUN_TOWER.x + 1.2, y: GUN_TOWER.h + 0.6, z: GUN_TOWER.z }, big: true },
    { pos: { x: 0, y: 0.6, z: -18 }, big: false },
    { pos: { x: -6, y: 0.6, z: -34 }, big: true },
    { pos: { x: 0, y: 0.6, z: -60 }, big: true },
    // SCALE's square: round its edges, for the fight
    { pos: { x: -24, y: 0.6, z: -80 }, big: true },
    { pos: { x: 24, y: 0.6, z: -76 }, big: true },
    { pos: { x: -26, y: 0.6, z: -114 }, big: true },
    { pos: { x: 24, y: 0.6, z: -124 }, big: true },
    { pos: { x: 0, y: 0.6, z: -126 }, big: false },
  ],
  doors: [],
  // The reservoir (wade it: she floats a bit)
  water: [box(-HOLE.half, RESERVOIR.bed, RESERVOIR.z0, HOLE.half, RESERVOIR.surface, RESERVOIR.z1)],
  goal: null,
  boss: { kind: 'scale', pos: SCALE_HOME, arena: [{ x: -RING.half, y: TIER.square.y, z: RING.z0 }, { x: RING.half, y: TIER.square.y, z: RING.z1 }] },
  walker: true,
  minis: MINIS as MiniSpec[],
  proportion: PROPORTION,
  triggers: [
    trigger('walkerQuarry', box(-HOLE.half, QB, 352, HOLE.half, 40, 362)),
    trigger('walkerDrop', box(-HOLE.half, -1, RESERVOIR.z0, HOLE.half, 40, QUARRY.z1)),
    trigger('walkerReservoir', box(-HOLE.half, RB, 306, HOLE.half, 40, 314)),
    trigger('walkerStadium', box(-HOLE.half, -1, STADIUM.pitch.z0, HOLE.half, 40, STADIUM.z0)),
    trigger('walkerHill', box(-HOLE.half, -1, 184, HOLE.half, 40, 190)),
    trigger('walkerBank', box(-HOLE.half, -1, 144, HOLE.half, 40, 150)),
    trigger('walkerJam', box(-HOLE.half, -1, 112, HOLE.half, 40, 120)),
    trigger('walkerWorks', box(-HOLE.half, -1, 49, HOLE.half, 40, 57)),
    trigger('walkerSite', box(-HOLE.half, -1, 44, HOLE.half, 40, 48)),
    trigger('walkerRail', box(-HOLE.half, -1, 33, HOLE.half, 40, 40)),
    trigger('walkerTown', box(-HOLE.half, -1, 16, HOLE.half, 40, 24)),
    trigger('walkerTowers', box(-HOLE.half, -1, TOWERS.z + 3, HOLE.half, 40, TOWERS.z + 12)),
    trigger('walkerPlaza', box(-HOLE.half, -1, PLAZA.z0 - 4, HOLE.half, 40, PLAZA.z0 + 2)),
  ],
  props: [],
  // Out past the rim of the hole: the world it came out of, full size (fields, hedges, oaks, roads cut off at
  // the edge, houses, pylons striding over the hole, a church spire); no skyline (the town's down here, small)
  scenery: { seed: 11, wallsFrom: 99, skyline: false, mesas: false, birds: 6, dust: '#fff0d8', countryside: { rim: HOLE.rim, half: HOLE.half, z0: HOLE.z0, z1: HOLE.z1 } },
};
// (The pickups too: up on the ground where each is)
for (const p of WALKER_LEVEL.pickups) p.pos.y += groundAt(p.pos.x, p.pos.z);
// (...and where each drop-ship sets its wave down)
for (const d of WALKER_LEVEL.dropships ?? []) d.at.y = groundAt(d.at.x, d.at.z);
