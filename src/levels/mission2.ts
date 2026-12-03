// MISSION 2: CUTTING EDGE (docs/story.md). The industrial district, an escort. Read it bottom to top:
// Rivet's tow truck and Black Jared's food truck drive the road (the path, points 0-6), and it winds:
//  - North out of the depot (barricade 1).
//  - East across the rail yard: all rails and points, so the trucks crawl, between freight cars, while
//    drones come in over the warehouse roofs (the spawners on them). Barricade 2 across it.
//  - North up the warehouse alleys: sentries on the roofs either side, rammers, mines (barricades 3, 4).
//  - West along the quay (barricade 5), to the river.
//  - Over the bridge, crawling, while drones fly in from over the water. Once it's across, EDGE lands on
//    the bridge. He can cut the bridge out from under you, a row at a time (groups deck0, deck1...: 'deck#'),
//    and it grows back.
// CULL's barricades block the road (shoot them down) and drones go for the trucks. Each stretch of road is
// deleted once the convoy is past it (ROAD_CULLS). Lines: MISSION2 in src/story/script.ts.
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { Level } from '../game/level';
import { DECK } from '../game/sim';

const road = (group?: string): BlockSpec[] => [{ kind: 'floor', bottom: -20, top: 0, group }];
/** A barricade across the road: shoot it down to let the convoy through. Too tall to jump. */
const barricade = (onRoad: string, group: string): BlockSpec[] => [...road(onRoad), { kind: 'platform', bottom: 0, top: 2.4, group, breakable: 8 }];
/** Steel drums and pallets on the pavement: cover, and a step up. */
const drums = (group?: string): BlockSpec[] => [...road(group), { kind: 'block', bottom: 0, top: 1.2, group }];

export const MISSION2_SOURCE: GridLevelSource = {
  name: 'CUTTING EDGE',
  theme: {
    skyTop: '#c0603a',
    skyHorizon: '#ffd0a0',
    fog: '#e0b898',
    fogNear: 30,
    fogFar: 170,
    floor: '#4a4e58', // asphalt
    wall: '#7a6658', // brick warehouses
    platform: '#f2b233', // barricades: hazard yellow
    block: '#8a9aa8', // drums, freight cars
    water: '#2aa8c0',
  },
  cell: 2,
  killY: -14,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    ' ': [], // the river, far below
    '#': [{ kind: 'wall', bottom: -20, top: 9 }], // warehouses
    a: road('road1'), // the depot
    b: road('road2'), // the rail yard
    c: road('road3'), // the alleys
    d: road('road4'),
    e: road('road5'), // the quay
    n: road(), // the near bank: stays
    f: road(), // the far bank
    h: drums('road1'),
    i: drums('road2'),
    j: drums('road3'),
    k: drums('road4'),
    l: drums('road5'),
    q: drums(),
    F: [...road('road2'), { kind: 'block', bottom: 0, top: 2.6, group: 'road2' }], // freight cars
    x: barricade('road1', 'bar1'),
    y: barricade('road2', 'bar2'),
    z: barricade('road3', 'bar3'),
    w: barricade('road4', 'bar4'),
    v: barricade('road5', 'bar5'),
    // The bridge: its deck a row at a time (EDGE cuts them), and rails that stay
    '=': [{ kind: 'floor', bottom: -0.6, top: 0, group: `${DECK}#` }],
    '|': [{ kind: 'floor', bottom: -0.6, top: 0 }, { kind: 'block', bottom: 0, top: 1 }],
  },
  things: {
    S: { on: 'a', spawn: true },
    // The convoy's road (it crawls from the held ones on: over the rails, over the bridge)
    '0': { on: 'a', path: 0 },
    '1': { on: 'b', path: 1, hold: true },
    '2': { on: 'b', path: 2 },
    '3': { on: 'e', path: 3 },
    '4': { on: 'e', path: 4 },
    '5': { on: 'n', path: 5, hold: true },
    '6': { on: 'f', path: 6 },
    K: { on: 'a', checkpoint: true },
    C: { on: 'b', checkpoint: true },
    L: { on: 'c', checkpoint: true },
    J: { on: 'd', checkpoint: true },
    M: { on: 'n', checkpoint: true },
    G: { on: 'a', enemy: 'drone' },
    H: { on: 'b', enemy: 'drone' },
    I: { on: 'c', enemy: 'drone', height: 4 },
    T: { on: 'd', enemy: 'drone', height: 4 },
    U: { on: 'a', enemy: 'hopper' },
    V: { on: 'b', enemy: 'hopper' },
    X: { on: 'c', enemy: 'hopper' },
    Y: { on: 'd', enemy: 'hopper' },
    // CULL's newer machines (see src/game/enemies.ts); sentries up on the warehouse roofs
    Z: { on: 'a', enemy: 'rammer' },
    O: { on: 'c', enemy: 'rammer' },
    P: { on: 'd', enemy: 'rammer' },
    m: { on: 'c', enemy: 'mine', height: 2 },
    u: { on: 'd', enemy: 'mine', height: 2 },
    Q: { on: '#', enemy: 'sentry' },
    // Splitters: break one and it's two (see src/game/enemies.ts)
    W: { on: 'b', enemy: 'splitter' },
    B: { on: 'c', enemy: 'splitter' },
    p: { on: 'b', pickup: 'small' },
    r: { on: 'd', pickup: 'small' },
    s: { on: 'c', pickup: 'small' },
    t: { on: 'n', pickup: 'big' },
    N: { on: 'c', note: 'edges' },
    E: { on: '=', boss: 'edge' },
    o: { on: ' ', spawner: true, height: 3 },
    g: { on: '#', spawner: true, height: 3 },
    // Story triggers
    '!': { on: 'a', trigger: 'bar1' },
    '%': { on: 'b', trigger: 'yard' },
    '^': { on: 'b', trigger: 'road2' },
    '&': { on: 'c', trigger: 'alley' },
    '*': { on: 'd', trigger: 'road3' },
    '~': { on: 'n', trigger: 'bridge' },
  },
  rows: [
    '##ffffffffffffffffffffff##',
    '##ffffffffff6fffffffffff##',
    '##ffffffffffffffffffffff##',
    '          |====|          ',
    'o         |====|         o',
    '          |====|          ',
    '          |====|          ',
    '          |====|          ',
    '          |====|          ',
    'o         |====|         o',
    '          |=E==|          ',
    '          |====|          ',
    '          |====|          ',
    '          |====|          ',
    'o         |====|         o',
    '          |====|          ',
    '          |====|          ',
    '##nnnnnnnnnn5nnnnnnnnnnn##',
    '##qnnnnnnnnnnnnnnnnnnnnq##',
    '##nnnnnnnnnnMnnnnnnnnnnt##',
    '##~~~~~~~~~~~~~~~~~~~~~~##',
    '##vvvvvvvvvvvvvvvvvvvvvv##',
    '##eeeeeeeeeeeeeeeeeeeeee##',
    '##leeeeee*eeeeeeeeeeeeel##',
    '##eeeeeeeeee4eeeeeee3eee##',
    '##eeeeeeeeeeeee*eeeeeeee##',
    '##################*****###',
    '#################Qddddd###',
    '##################kddrd###',
    '##################dYddd###',
    '##################wwwww###',
    '##################dddddQ##',
    '##################ddPdd###',
    '##################dddTd###',
    '##################ddJdd###',
    '#################Qduddd###',
    '##################ddddd###',
    '##################zzzzz###',
    '#################Qccccc###',
    '##################cccOc###',
    '##################cXccj###',
    '##################ccIcc###',
    '##################NccccQ##',
    '##################cccmc###',
    '##################ccLcc###',
    '##################cBccs###',
    '##################&&&&&###',
    '#####g#####g######bbbbb#g#',
    '##bbFFFFbbbFFFbbybbbbbbb##',
    '##bbFFFFbbbFFFbbybHbbbbb##',
    '##bbbbbbbbbbbbbbyC^^^^^b##',
    '##bbb1bbbbbbbbbbybbb2bbb##',
    '##bpbbbbbbVbbbbbybbbWbbb##',
    '##bbbbbbFFFFbFFbybbFFFbb##',
    '##bbbbbbFFFFbFFbybbFFFib##',
    '##%%%%%%%%####g######g####',
    '##aaaaaaaa################',
    '##aaaKaaaa################',
    '##xxxxxxxx################',
    '##!!!!!!!!################',
    '##aaaaGaaa################',
    '##haaaUaah################',
    '##aaZaaaaa################',
    '##aaaaaaaa################',
    '##haaaaaah################',
    '##aSaaaaaa################',
    '##aaaaaaaa################',
    '##aaa0aaaa################',
    '##aaaaaaaa################',
    '##########################',
  ],
};

const built = buildGridLevel(MISSION2_SOURCE);
const deckZ = built.blocks.filter((b) => b.group?.startsWith(DECK)).flatMap((b) => [b.min.z, b.max.z]);

export const MISSION2: Level = {
  ...built,
  // Warehouse fronts, wires over the streets, the city and its smokestacks round it, the river below
  scenery: { seed: 2, wallsFrom: 8, trim: '#b8a898', wireEvery: 9, birds: 8, mesas: false, stacks: 9, river: { y: -9, colour: '#3a7890', z0: Math.min(...deckZ), z1: Math.max(...deckZ) }, dust: '#ffe8d0' },
};

/** Each stretch of road goes once the convoy's back truck is past this path point. */
export const ROAD_CULLS: { group: string; after: number }[] = [
  { group: 'road1', after: 1 },
  { group: 'road2', after: 2 },
  { group: 'road3', after: 3 },
  { group: 'road4', after: 3 },
  { group: 'road5', after: 5 },
];
