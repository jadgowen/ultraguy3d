// MISSION 2: CUTTING EDGE (docs/story.md). The industrial district, an escort. Read it bottom to top:
// Rivet's tow truck and Black Jared's food truck drive north up the road (the path, points 0-4). CULL's
// barricades block it (shoot them down) and drones go for the trucks. Each stretch of road is deleted
// once the convoy is past it. At the river the convoy crawls over the bridge while drones fly in from
// over the water (the spawners), and once it's across, EDGE lands on the bridge. He can cut the bridge
// out from under you, a row at a time (groups deck0, deck1...: 'deck#'), and it grows back.
// Lines: MISSION2 in src/story/script.ts.
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';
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
    floor: '#4a4e58', // asphalt
    wall: '#7a6658', // brick warehouses
    platform: '#f2b233', // barricades: hazard yellow
    block: '#8a9aa8', // drums, rails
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
    r: road('road1'),
    s: road('road2'),
    t: road('road3'),
    n: road(), // the near bank: stays
    f: road(), // the far bank
    h: drums('road1'),
    i: drums('road2'),
    j: drums('road3'),
    k: drums(),
    x: barricade('road1', 'bar1'),
    y: barricade('road2', 'bar2'),
    z: barricade('road3', 'bar3'),
    // The bridge: its deck a row at a time (EDGE cuts them), and rails that stay
    '=': [{ kind: 'floor', bottom: -0.6, top: 0, group: `${DECK}#` }],
    '|': [{ kind: 'floor', bottom: -0.6, top: 0 }, { kind: 'block', bottom: 0, top: 1 }],
  },
  things: {
    // CULL's newer machines (see src/game/enemies.ts)
    Q: { on: 't', enemy: 'sentry' },
    Z: { on: 'r', enemy: 'rammer' },
    m: { on: 's', enemy: 'mine', height: 2 },
    S: { on: 'r', spawn: true },
    // The convoy's road
    '0': { on: 'r', path: 0 },
    '1': { on: 's', path: 1 },
    '2': { on: 't', path: 2 },
    '3': { on: 'n', path: 3, hold: true }, // from here it crawls over the bridge
    '4': { on: 'f', path: 4 },
    K: { on: 's', checkpoint: true },
    L: { on: 't', checkpoint: true },
    M: { on: 'n', checkpoint: true },
    a: { on: 'r', enemy: 'drone' },
    b: { on: 's', enemy: 'drone' },
    c: { on: 't', enemy: 'drone', height: 4 },
    d: { on: 'r', enemy: 'hopper' },
    e: { on: 's', enemy: 'hopper' },
    g: { on: 't', enemy: 'hopper' },
    p: { on: 's', pickup: 'small' },
    q: { on: 'n', pickup: 'big' },
    N: { on: 't', note: 'edges' },
    E: { on: '=', boss: 'edge' },
    o: { on: ' ', spawner: true, height: 3 },
    // Story triggers
    u: { on: 'r', trigger: 'bar1' },
    v: { on: 's', trigger: 'road2' },
    w: { on: 't', trigger: 'road3' },
    l: { on: 'n', trigger: 'bridge' },
  },
  rows: [
    '##ffffffff##', // the far bank: the convoy gets away here
    '##ffff4fff##',
    '##ffffffff##',
    '   |====|   ', // the bridge
    'o  |====|  o',
    '   |====|   ',
    '   |====|   ',
    '   |====|   ',
    '   |====|   ',
    'o  |====|  o',
    '   |=E==|   ',
    '   |====|   ',
    '   |====|   ',
    '   |====|   ',
    'o  |====|  o',
    '   |====|   ',
    '   |====|   ',
    '##nnnn3nnn##', // the near bank
    '##knnnnnnk##',
    '##nnnnMnnq##',
    '##llllllll##',
    '##zzzzzzzz##', // barricade 3
    '##tttttttt##',
    '##jttctttj##',
    '##tttttgtQ##',
    '##tNtttttt##',
    '##tgttcttj##',
    '##tttt2ttt##',
    '##ttttLttt##',
    '##wwwwwwww##',
    '##yyyyyyyy##', // barricade 2
    '##ssssssss##',
    '##isbsssbs##',
    '##sssesssi##',
    '##ssmsssss##',
    '##spssesss##',
    '##ssss1sss##',
    '##ssssKsss##',
    '##vvvvvvvv##',
    '##xxxxxxxx##', // barricade 1
    '##rrrrrrrr##',
    '##rrarrrrr##',
    '##hrrrdrah##',
    '##rrrrrZrr##',
    '##uuuuuuuu##',
    '##rrrrrrrr##',
    '##hrrrrrrh##',
    '##rrrrrrrr##',
    '##rSrrrrrr##', // you start beside Rivet's tow truck
    '##rrrrrrrr##',
    '##rrrrrrrr##',
    '##rrrr0rrr##', // the convoy's road starts here
    '##rrrrrrrr##',
  ],
};

export const MISSION2 = buildGridLevel(MISSION2_SOURCE);

/** Each stretch of road goes once the convoy's back truck is past this path point. */
export const ROAD_CULLS: { group: string; after: number }[] = [
  { group: 'road1', after: 1 },
  { group: 'road2', after: 2 },
  { group: 'road3', after: 3 },
];
