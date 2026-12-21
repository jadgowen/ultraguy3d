// MISSION 2: CUTTING EDGE (docs/story.md). The industrial district, a race. EDGE has taken Black Jared's hot
// dog truck to the old foundry, and CULL is deleting the district behind you, a leg of the way at a time, on
// the clock (SWEEP_LEGS; src/game/sweep.ts). Read it bottom to top:
//  - The depot street, north. Its barricade, or round through the side yard (its gates at either end).
//  - The rail yard, east. A barricade between two strings of freight cars: shoot it, or climb the cars.
//  - The scrapyard: heaps of scrap, burrowers in the gravel, a wall of containers barricaded in the middle;
//    round by the far end (mined), or over the containers off a drum.
//  - Two alleys, north: each barricaded at a different place, and a cut-through between them past both
//    (mined). Sentries on the roofs.
//  - The sheds: a yard of low sheds, rammers and mines between them, or up the crates and over their roofs
//    (a jump between each, a long one in the middle), drones up there.
//  - The market square, west: rammers, splitters, stalls. Out by its barricade, or the passage through the
//    warehouse (a rammer in it).
//  - The canal: the road bridge (barricaded at the far end), or the pipe bridge, a step wide.
//  - The gasworks: two gas holders, pipes along the ground to hop, a wall with a barricaded gate, or round by
//    the pump house's gap at the east end.
//  - The foundry yard (nothing deleted past here), and the foundry: EDGE's floor, two drop hammers on it, the
//    casting pit behind its rail, Jared's truck hanging from the crane over it. The gate shuts behind you.
// Lines: MISSION2 in src/story/script.ts.
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { Block, Level } from '../game/level';
import type { SweepSpec } from '../game/sweep';
import { SEAL } from '../game/turn';
import type { Vec3 } from '../game/collision';

const road = (group?: string, look: BlockSpec['look'] = 'asphalt'): BlockSpec[] => [{ kind: 'floor', bottom: -20, top: 0, group, look }];
/** A barricade across the road: shoot it down, or find the way round. Too tall to jump. */
const barricade = (onRoad: BlockSpec[], group: string): BlockSpec[] => [...onRoad, { kind: 'platform', bottom: 0, top: 2.4, group, breakable: 8 }];
/** Steel drums on pallets (a market stall in the market): cover, and a step up. Drawn as props (DRESSED). */
const drums = (group?: string, look: BlockSpec['look'] = 'asphalt'): BlockSpec[] => [...road(group, look), { kind: 'block', bottom: 0, top: 1.2, group, unseen: true }];
/** A bridge's deck over the canal. */
const deck = (group: string): BlockSpec[] => [{ kind: 'floor', bottom: -0.6, top: 0, group }];

/** Cell size, and the foundry's walls and its rail round the casting pit. */
export const CELL = 2;
export const FOUNDRY_WALL = 9;
export const PIT_RAIL = 1;
/** Scrap heaps (a double jump), the sheds' roofs (a step up off the crates), the gas holders, the pipes (a hop). */
export const JUNK = 2;
export const SHED = 3.2;
export const HOLDER = 16;
export const PIPE = 0.9;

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
  cell: CELL,
  killY: -14,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    ' ': [], // the canal, and the casting pit
    '#': [{ kind: 'wall', bottom: -20, top: FOUNDRY_WALL }], // warehouses (and the foundry)
    a: road('st1'), // the depot street, and its side yard
    b: road('st2', 'gravel'), // the rail yard
    c: road('st3'), // the alleys
    d: road('st4', 'paving'), // the market
    e: road('st5'), // the near bank
    f: road(undefined, 'paving'), // the foundry yard: stays
    g: road(undefined, undefined), // the foundry floor
    h: drums('st1'),
    i: drums('st2', 'gravel'),
    j: drums('st3'),
    k: drums('st4', 'paving'),
    l: drums('st5'),
    q: drums(),
    F: [...road('st2', 'gravel'), { kind: 'block', bottom: 0, top: 2.6, group: 'st2', look: 'boxcar' }], // freight cars
    x: barricade(road('st1'), 'bar1'),
    y: barricade(road('st2'), 'bar2'),
    z: barricade(road('st3'), 'bar3'),
    w: barricade(road('st3'), 'bar4'),
    v: barricade(road('st4'), 'bar5'),
    u: barricade(deck('st5'), 'bar6'),
    '=': deck('st5'), // the road bridge
    p: [{ kind: 'floor', bottom: -0.5, top: 0, group: 'st5' }], // the pipe bridge
    '|': [{ kind: 'floor', bottom: -20, top: 0 }, { kind: 'block', bottom: 0, top: PIT_RAIL }], // the pit's rail
    // The scrapyard (between the rail yard and the alleys)
    n: road('st6', 'gravel'),
    N: [...road('st6', 'gravel'), { kind: 'block', bottom: 0, top: JUNK, group: 'st6', look: 'rust' }], // heaps of scrap
    R: [...road('st6', 'gravel'), { kind: 'block', bottom: 0, top: 2.6, group: 'st6', look: 'boxcar' }], // a wall of containers
    t: barricade(road('st6', 'gravel'), 'bar7'),
    '0': drums('st6', 'gravel'),
    // The sheds (between the alleys and the market): the yard, and the sheds' roofs
    ':': road('st7'),
    ';': [...road('st7'), { kind: 'block', bottom: 0, top: SHED, group: 'st7', look: 'concrete' }], // (the roof drawn; the sides: DRESSING)
    '+': [...road('st7'), { kind: 'block', bottom: 0, top: 2.2, group: 'st7', look: 'wood' }], // crates, a step up
    '9': drums('st7'),
    // The gasworks (between the canal and the foundry yard)
    '.': road('st8', 'concrete'),
    '8': [...road('st8', 'concrete'), { kind: 'wall', bottom: 0, top: HOLDER, group: 'st8', unseen: true }], // gas holders (drawn: DRESSING)
    '-': [...road('st8', 'concrete'), { kind: 'block', bottom: 0, top: PIPE, group: 'st8', look: 'rust' }], // pipes along the ground: hop them
    '[': barricade(road('st8', 'concrete'), 'bar8'),
    ']': drums('st8', 'concrete'),
  },
  things: {
    S: { on: 'a', spawn: true },
    K: { on: 'a', checkpoint: true },
    C: { on: 'b', checkpoint: true },
    L: { on: 'c', checkpoint: true },
    J: { on: 'd', checkpoint: true },
    M: { on: 'e', checkpoint: true },
    r: { on: 'f', checkpoint: true },
    G: { on: 'a', enemy: 'drone' },
    H: { on: 'b', enemy: 'drone' },
    I: { on: 'c', enemy: 'drone', height: 4 },
    T: { on: 'd', enemy: 'drone', height: 4 },
    A: { on: 'e', enemy: 'drone' },
    U: { on: 'a', enemy: 'hopper' },
    V: { on: 'b', enemy: 'hopper' },
    X: { on: 'c', enemy: 'hopper' },
    Y: { on: 'd', enemy: 'hopper' },
    // CULL's newer machines (see src/game/enemies.ts); sentries up on the warehouse roofs
    Z: { on: 'a', enemy: 'rammer' },
    O: { on: 'c', enemy: 'rammer' },
    P: { on: 'd', enemy: 'rammer' },
    s: { on: 'e', enemy: 'rammer' },
    m: { on: 'c', enemy: 'mine', height: 2 },
    o: { on: 'e', enemy: 'mine', height: 2 },
    Q: { on: '#', enemy: 'sentry' },
    // Splitters: break one and it's two
    W: { on: 'b', enemy: 'splitter' },
    B: { on: 'c', enemy: 'splitter' },
    D: { on: 'd', enemy: 'splitter' },
    '1': { on: 'a', pickup: 'small' },
    '2': { on: 'b', pickup: 'small' },
    '3': { on: 'c', pickup: 'small' },
    '4': { on: 'd', pickup: 'small' },
    '5': { on: 'e', pickup: 'small' },
    '7': { on: 'd', pickup: 'big' },
    '6': { on: 'f', pickup: 'big' },
    '?': { on: 'c', note: 'edges' },
    E: { on: 'g', boss: 'edge' },
    '@': { on: 'g', hammer: true },
    // Story triggers
    '!': { on: 'a', trigger: 'bar1' },
    '%': { on: 'b', trigger: 'yard' },
    '&': { on: 'c', trigger: 'alley' },
    '*': { on: 'd', trigger: 'market' },
    '~': { on: 'e', trigger: 'canal' },
    '^': { on: 'f', trigger: 'foundry' },
    // The scrapyard
    'α': { on: 'n', trigger: 'scrap' },
    'β': { on: 'n', checkpoint: true },
    'γ': { on: 'n', enemy: 'burrower' },
    'δ': { on: 'n', enemy: 'hopper' },
    'ε': { on: 'n', enemy: 'splitter' },
    'ζ': { on: 'n', enemy: 'rammer' },
    'η': { on: 'n', enemy: 'mine', height: 2 },
    'θ': { on: 'n', enemy: 'drone', height: 3 },
    'ι': { on: 'n', pickup: 'small' },
    // The sheds: rammers and mines down in the yard, drones and a hopper up on the roofs
    'κ': { on: ':', trigger: 'sheds' },
    'λ': { on: ':', checkpoint: true },
    'μ': { on: ':', enemy: 'rammer' },
    'ν': { on: ':', enemy: 'mine', height: 2 },
    'ξ': { on: ':', enemy: 'splitter' },
    'π': { on: ':', pickup: 'small' },
    'ρ': { on: ';', enemy: 'drone', height: 3 },
    'σ': { on: ';', enemy: 'hopper' },
    'τ': { on: ';', pickup: 'big' },
    // The gasworks
    'φ': { on: '.', trigger: 'gas' },
    'χ': { on: '.', checkpoint: true },
    'ψ': { on: '.', enemy: 'drone', height: 4 },
    'ω': { on: '.', enemy: 'hopper' },
    'Δ': { on: '.', enemy: 'rammer' },
    'Σ': { on: '.', enemy: 'splitter' },
    'Φ': { on: '.', enemy: 'burrower' },
    'Π': { on: '.', pickup: 'small' },
  },
  rows: [
    '################################',
    '########                ########',
    '########                ########',
    '########                ########',
    '########||||||||||||||||########',
    '########gggggggggggggggg########',
    '########gggggggggggggggg########',
    '########gggggggggggggggg########',
    '########ggg@gggggggg@ggg########',
    '########gggggggggggggggg########',
    '########gggggggEgggggggg########',
    '########gggggggggggggggg########',
    '########gggggggggggggggg########',
    '########gggggggggggggggg########',
    '########gggggggggggggggg########',
    '##############ffff##############',
    '##ffffffffffff^^^^ffffffffffff##',
    '##qffffffffffffffffffffffffffq##',
    '##fffffffffffff6ffffffffffffff##',
    '##ffffffffffffffffffffqqffffff##',
    '##ffffrfffffffffffffffffffffff##',
    '##ffffffffffffffffffffffffffff##',
    '#############......#############',
    '##.........................Π..##',
    '##.ψ.88888.........88888......##',
    '##...88888...ω.....88888...ψ..##',
    '##...88888.........88888......##',
    '##...88888....Δ....88888......##',
    '##...88888.........88888......##',
    '##############[[[[#######..#####',
    '##.--.......---........Φ...--.##',
    '##.Σ....]...........ω.........##',
    '##----..----------..-------...##',
    '##...χ.......................]##',
    '##φφφφφφφφφφφφφφφφφφφφφφφφφφφφ##',
    '## uuuu     p                 ##',
    '## ====     p                 ##',
    '## ====     p                 ##',
    '## ====     p                 ##',
    '## ====     p                 ##',
    '##eeeeeeeeeeeoeeleeeeeleeeeeee##',
    '##leeeeeeoeeeeeeeeeeAeeeeseeel##',
    '##eeeMeeeeeeeeeeee5eeeeeeeeeee##',
    '##~~~~~~~~~~~~~~~~~~~~~~~~~~~~##',
    '##vvvv####dd####################',
    '##dddd#Q##Pd####################',
    '##dddd####dd#Q##################',
    '##dddddddddddddddddddddddddddd##',
    '##dkdddddddTddddddddkddddddddd##',
    '##ddddddkkdddddddPdddddddd4ddd##',
    '##ddYdddddddddddddddddTddddkdd##',
    '##ddddddddddddkkdddddddddDdddd##',
    '##ddddPdddddddkkdddddddddddddd##',
    '##ddkdddTddddddddddYddddkddddd##',
    '##d7ddddddddDdddddddddJdkddddd##',
    '##ddddddddddddddd****dddd****d##',
    '#################::::####::::###',
    '##::::π:::::::::::::::::::::::##',
    '##::::::;;;;;;;;;;;;;;;;::μ:::##',
    '##:ν::::;;;;;;;;;;;ρ;;;;::::::##',
    '##::::::;;;;τ;;;;;;;;;;;:::ξ::##',
    '##::::::::::::::::::::::::::::##',
    '##::μ:::;;;;;;;;;;;;;;;;::::::##',
    '##::::::;;;;;;;;;;;;σ;;;::ν:::##',
    '##:::ν::;;;;;;;;;;;;;;;;::::::##',
    '##::::::9:::::::::::::::::::::##',
    '##::::::+:::::::::::::::::::::##',
    '##::::::;;;;;;;;ρ;;;;;;;::::::##',
    '##::ξ:::;;;;;;;;;;;;;;;;:::μ::##',
    '##::::::;;;;;;;;;;;;;;;;::::::##',
    '##::::::+:::::::::::::::+:::::##',
    '##::::::9:::::λ:::::::::9:::::##',
    '##::::::::::::::::::::::::::::##',
    '##κκκκκκκκκκκκκκκκκκκκκκκκκκκκ##',
    '#################cccc####cccc###',
    '#################ccIc####ccmc###',
    '#################zzzz####cccc###',
    '################Qcccc####c3cc###',
    '#################cmcc####ccccQ##',
    '#################cccc####?ccj###',
    '#################cccccmXccccc###',
    '#################cccj####ccIc###',
    '#################cOccQ###cccc###',
    '#################cccc####wwww###',
    '#################ccmc####cBcc###',
    '#################cLcc####cjcc###',
    '#################cccc###QccOc###',
    '#################&&&&####&&&&###',
    '###########Q#####cccc####cccc###',
    '##nnnnιnnnnnnnnnnnnnnnnnnnnnnn##',
    '##nnNNnnnnθnnnnNNnnnnnnnδnnnnn##',
    '##nnNNnnnnnnnnnNNnnεnnnnnnnNNn##',
    '##nnnnnnnNNnnnnnnnnnnnnnnnnNNn##',
    '##nnRRRRRRRRRRRRRRRRttttRRRRRR##',
    '##nηnnnnnnnnn0nnnnnnnnnnnnnnnn##',
    '##nnηnnNNNnnnnnnγnnnnnNNNnnnnn##',
    '##nnnnnNNNnnδnnnnnnnnnNNNnnζnn##',
    '##nnγnnnnnnnnnnnNNnnnnnnnnnnnn##',
    '##nnnnNNnnnnnnnnNNnnnθnnnnNNnn##',
    '##nnnnNNnnnnnβnnnnnnnnnnnnNNnn##',
    '##αααααααααααααααααααααααααααα##',
    '######Q########bbbbbbbbbb#######',
    '##b2bbbbbbbbbFbbbbbbbbbbbbbbbi##',
    '##bbFFFFFbbbbFbbbbbFFFFFbbHbbb##',
    '##bbFFFFFbbbiFbbbbbFFFFFbbbbbb##',
    '##bbbHbbbibbbybbbVbbbbbbbbWbbb##',
    '##bbbbbbVbbbbybbCbbbHbbbibbbbb##',
    '##bbbbbbbbbbbFbbFFFFFFbbFFFFFb##',
    '##bbbbbbbbWbiFbbFFFFFFbbFFFFFb##',
    '##%%%%%%%%bbbFb2bbbbbbbbbbbbbb##',
    '##aaaaaaaa############Q#########',
    '##aaaaaaaa######################',
    '##aaaaaa1a#aaaaaa###############',
    '##aaaaaaaaaaaaaaa###############',
    '##haaaaaah#aaUaaa###############',
    '##aaaGaaaa#aaaaaa###############',
    '##aaaaKaaa#aahaaa###############',
    '##aaaaaaaa#aaaGaa###############',
    '##xxxxxxxx#aaaaaa###############',
    '##aaaaaaaa#aZaaaa###############',
    '##aaaaGaaa#aaaaha###############',
    '##!!!!!!!!#aaaaaa###############',
    '##haaaaaah#aaaaaa###############',
    '##aaaaaZaa#ahaaaa###############',
    '##aaaaaaaaaaaaaaa###############',
    '##aaaaaaaa#aaa1aa###############',
    '##aaaaaaaa#aaaaaa###############',
    '##aaaaaaaa######################',
    '##aaaSaaaa######################',
    '##aaaaaaaa######################',
    '################################',
  ],
};

/** The legs of the way, deleted in turn: each this long after the one before (the first, after the start). */
export const SWEEP_LEGS: SweepSpec = {
  legs: [
    { groups: ['st1', 'bar1'], time: 30 },
    { groups: ['st2', 'bar2'], time: 24 },
    { groups: ['st6', 'bar7'], time: 24 },
    { groups: ['st3', 'bar3', 'bar4'], time: 24 },
    { groups: ['st7'], time: 24 },
    { groups: ['st4', 'bar5'], time: 24 },
    { groups: ['st5', 'bar6'], time: 20 },
    { groups: ['st8', 'bar8'], time: 22 },
  ],
};

const built0 = buildGridLevel(MISSION2_SOURCE);
/** The drums drawn on their blocks (stalls in the market). */
const DRESSED: Record<string, string> = { h: 'drums', i: 'drums', j: 'drums', k: 'stall', l: 'drums', q: 'drums', '0': 'drums', '9': 'drums', ']': 'drums' };
const built: Level = {
  ...built0,
  props: [
    ...(built0.props ?? []),
    ...MISSION2_SOURCE.rows.flatMap((row, r) =>
      [...row].flatMap((ch, c) => (DRESSED[ch] ? [{ id: DRESSED[ch], pos: { x: (c + 0.5) * CELL, y: 0, z: (r + 0.5) * CELL }, yaw: ((r * 7 + c * 3) % 4) * (Math.PI / 2) }] : [])),
    ),
    // The gas holders and the sheds: one drawn over each rectangle of '8's or ';'s (from its top-left corner)
    ...MISSION2_SOURCE.rows.flatMap((row, r) =>
      [...row].flatMap((ch, c) => {
        if ((ch !== '8' && ch !== ';') || MISSION2_SOURCE.rows[r - 1]?.[c] === ch || row[c - 1] === ch) return [];
        let w = 0;
        while (row[c + w] === ch) w++;
        let d = 0;
        while (MISSION2_SOURCE.rows[r + d]?.[c] === ch) d++;
        return [{ id: ch === ';' ? `shed:${w * CELL}:${d * CELL}:${SHED}` : `gasholder:${w * CELL}:${HOLDER}`, pos: { x: (c + w / 2) * CELL, y: 0, z: (r + d / 2) * CELL }, yaw: 0 }];
      }),
    ),
  ],
};
const rowsOf = (ch: string) => MISSION2_SOURCE.rows.flatMap((row, r) => (row.includes(ch) ? [r] : []));
const colsOf = (ch: string) => MISSION2_SOURCE.rows.flatMap((row) => [...row].flatMap((x, c) => (x === ch ? [c] : [])));
const span = (xs: number[]) => ({ lo: Math.min(...xs) * CELL, hi: (Math.max(...xs) + 1) * CELL });

/** The canal (rows of the road bridge), the casting pit, the foundry floor and its gate. */
const canal = span(rowsOf('='));
const pitRows = span(rowsOf('|').map((r) => r - 1).concat(rowsOf('|').map((r) => r - 3)));
export const FOUNDRY = {
  /** The floor (x, z) and its height. */
  x0: span(colsOf('g')).lo,
  x1: span(colsOf('g')).hi,
  z0: span(rowsOf('g')).lo,
  z1: span(rowsOf('g')).hi,
  y: 0,
  /** The casting pit, behind the rail (z from the back wall to the rail). */
  pit: { z0: pitRows.lo, z1: pitRows.hi },
  rail: span(rowsOf('|')),
  /** The gate's opening (x), and the z of the wall it's in. */
  gate: { x0: span(colsOf('^')).lo, x1: span(colsOf('^')).hi, z: span(rowsOf('^')).lo - CELL / 2 },
  wall: FOUNDRY_WALL,
};

/** Jared's truck, hanging from the crane over the middle of the pit (where its wheels are), and its roof. */
export const TRUCK: { pos: Vec3; roof: number } = {
  pos: { x: (FOUNDRY.x0 + FOUNDRY.x1) / 2, y: 4.5, z: (FOUNDRY.pit.z0 + FOUNDRY.pit.z1) / 2 },
  roof: 4.5 + 2.7,
};

/** How high the gate's frame stands (its lintel's top): well over a jump, under the walls' tops. */
export const GATE_FRAME_H = 6.5;

/** The gate: shut once the fight starts (so nothing follows you in, and you stay); open again to try again. */
export const FOUNDRY_GATE: Block = {
  kind: 'wall',
  group: SEAL,
  min: { x: FOUNDRY.gate.x0, y: -1, z: FOUNDRY.gate.z - 0.3 },
  max: { x: FOUNDRY.gate.x1, y: FOUNDRY_WALL, z: FOUNDRY.gate.z + 0.3 },
};

export const MISSION2: Level = {
  ...built,
  blocks: [...built.blocks, FOUNDRY_GATE],
  // He starts up on the truck's roof (for the cinematic)
  boss: built.boss ? { ...built.boss, perches: [{ x: TRUCK.pos.x, y: TRUCK.roof, z: TRUCK.pos.z }], stand: { x: (FOUNDRY.gate.x0 + FOUNDRY.gate.x1) / 2, y: 0, z: FOUNDRY.z1 - 1.5 } } : null,
  // The gate, framed (on the yard side), and the wall kept plain round it
  props: [...(built.props ?? []), { id: `gateframe:${FOUNDRY.gate.x1 - FOUNDRY.gate.x0}:${GATE_FRAME_H}`, pos: { x: (FOUNDRY.gate.x0 + FOUNDRY.gate.x1) / 2, y: 0, z: FOUNDRY.gate.z + CELL / 2 }, yaw: 0 }],
  sweep: SWEEP_LEGS,
  // Warehouse fronts, wires over the streets, the city and its smokestacks round it, the canal below
  // (and close round it: the district's roofs over the warehouse walls, taller blocks and towers behind, the ends shut)
  scenery: { seed: 2, wallsFrom: 8, clear: [{ x0: FOUNDRY.gate.x0 - 6, x1: FOUNDRY.gate.x1 + 6, z0: FOUNDRY.gate.z - 2, z1: FOUNDRY.gate.z + 4 }], trim: '#b8a898', wireEvery: 9, birds: 8, mesas: false, stacks: 9, skyline: false, city: { alley: 3, lift: FOUNDRY_WALL }, river: { y: -9, colour: '#3a7890', z0: canal.lo, z1: canal.hi }, dust: '#ffe8d0' },
};
