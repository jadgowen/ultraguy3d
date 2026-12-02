// MISSION 3: SURFACE TENSION (docs/story.md). A salvage dive, off the Hauler's beach. Read it bottom to
// top: down the beach into the shallows, over the drop into the deep reef (coral pillars, a high ledge,
// a sunken wreck), across a trench on stepping-stones, to FACE's dome. Five shield cores lie about the
// reef ('core' things); FACE's collectors swim in from the deep (the spawners) and take any you haven't
// got to. Each one they take adds two panels to FACE's shell. Lines: MISSION3 in src/story/script.ts.
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';

/** The sea's surface, all the way out. */
const SURFACE = -0.3;
const sea = (floor: number, bottom = floor - 2): BlockSpec[] => [
  { kind: 'floor', bottom, top: floor },
  { kind: 'water', bottom: floor, top: SURFACE },
];

export const MISSION3_SOURCE: GridLevelSource = {
  name: 'SURFACE TENSION',
  theme: {
    skyTop: '#2a8ae8',
    skyHorizon: '#c8f0ff',
    fog: '#3aa8c0', // under the water, mostly
    floor: '#d8c088', // sand
    wall: '#3a5a6a', // reef rock
    platform: '#e86a8a', // coral
    block: '#e07050', // coral heads; the wreck
    water: '#2aa8c0',
  },
  cell: 2,
  killY: -16,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    '#': [{ kind: 'wall', bottom: -30, top: 6 }], // the reef's walls
    '.': [{ kind: 'floor', bottom: -3, top: 0 }], // the beach
    s: sea(-2), // the shallows
    r: sea(-6), // the deep reef
    p: [{ kind: 'block', bottom: -8, top: -3 }, { kind: 'water', bottom: -3, top: SURFACE }], // coral pillars
    P: [{ kind: 'block', bottom: -8, top: -1 }, { kind: 'water', bottom: -1, top: SURFACE }], // the high ledge
    h: [...sea(-6), { kind: 'wall', bottom: -6, top: -2.5 }], // the wreck's hull
    '~': [{ kind: 'water', bottom: -30, top: SURFACE }], // the trench: no bottom you'd want
    '=': [{ kind: 'platform', bottom: -6.6, top: -6 }, { kind: 'water', bottom: -6, top: SURFACE }], // stepping-stones
    d: [...sea(-6), { kind: 'wall', bottom: -2, top: 6 }], // the dome's doorway
    f: sea(-8), // the dome's floor
  },
  things: {
    S: { on: '.', spawn: true },
    C: { on: 'r', checkpoint: true },
    M: { on: 'r', checkpoint: true },
    N: { on: 'r', checkpoint: true },
    // The shield cores
    a: { on: 's', core: true },
    b: { on: 'p', core: true },
    e: { on: 'P', core: true },
    g: { on: 'r', core: true }, // in the wreck
    c: { on: '=', core: true }, // out over the trench
    // FACE's collectors swim in from here
    o: { on: 'r', spawner: true, height: 2 },
    H: { on: 'r', enemy: 'hopper' },
    G: { on: 'r', enemy: 'drone', height: 3 },
    k: { on: 'r', pickup: 'small' },
    K: { on: 'r', pickup: 'big' },
    n: { on: 'r', note: 'faces' },
    D: { on: 'd', door: true },
    F: { on: 'f', boss: 'face' },
    // Story triggers
    v: { on: 's', trigger: 'reef' },
    u: { on: 'r', trigger: 'deep' },
    w: { on: 'r', trigger: 'wreck' },
    t: { on: 'r', trigger: 'trench' },
    y: { on: 'r', trigger: 'dome' },
  },
  rows: [
    '###############', // FACE's dome
    '####fffffff####',
    '##fffffffffff##',
    '##fffffffffff##',
    '##fffffffffff##',
    '##fffffFfffff##',
    '##fffffffffff##',
    '##fffffffffff##',
    '##fffffffffff##',
    '####fffffff####',
    '######DDD######', // its door
    '#orrrryyyrrrro#',
    '#rrrrrrNrrrKrr#',
    '#rrrrrrrrrrrrr#',
    '#~~~~~~~~~~~~~#', // the trench
    '#~~~~===~~~~~~#',
    '#~~~~~~~~~~~~~#',
    '#~~~~===~~~=c~#',
    '#~~~~~~~~~~~~~#',
    '#rrrtttttttrrr#',
    '#rrrrrrMrrrGrr#',
    '#rrrrrrrrhhhhh#', // the wreck
    '#rprrrrrrhrrgh#',
    '#rpPerrrrhrrrh#', // the high ledge
    '#rppprHrrhhrhh#',
    '#rrbpprrrwwwrr#', // coral pillars
    '#rrrrrrrrrrrrr#',
    '#nrrrrCrrrrHkr#',
    '#uuuuuuuuuuuuu#', // the drop into the deep
    '#sssssssssssss#', // the shallows
    '#ssssssssassss#',
    '#sssssssssssss#',
    '#vvvvvvvvvvvvv#',
    '#.............#', // the beach
    '#......S......#',
    '#.............#',
    '###############',
  ],
};

export const MISSION3 = buildGridLevel(MISSION3_SOURCE);
