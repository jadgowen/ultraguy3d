// MISSION 1: SPRING LOADED (docs/story.md). Downtown's rooftops, a chase. Read it bottom to top: you
// start on roof 1; VERTEX waits on the roof ahead and bounces on as you come (the marks 5-9). Each time
// you reach a new roof the one behind you is deleted when you're not looking (so a checkpoint sits at
// the start of each). Gaps you can jump, and wide ones with planks that are only there while you look at
// them. Then the water tower: VERTEX drops in from the top and the fight starts. Halfway through it
// slams through the tower floor, and you fight on from the ledge and the crates, over the water tank.
// Lines: MISSION1 in src/story/script.ts.
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import { VERTEX_FLOOR } from '../game/sim';

const TOWER = 16;
const roof = (group?: string): BlockSpec[] => [{ kind: 'floor', bottom: -20, top: 0, group }];
/** An air-conditioning unit: cover, and a step up. */
const ac = (group: string): BlockSpec[] => [...roof(group), { kind: 'block', bottom: 0, top: 1.2, group }];

export const MISSION1_SOURCE: GridLevelSource = {
  name: 'SPRING LOADED',
  theme: {
    skyTop: '#2a7ae0',
    skyHorizon: '#ffe0b0',
    fog: '#e8dcc8',
    floor: '#6a6e78', // tar and gravel
    wall: '#8a5a40', // the tower's old planks
    platform: '#f2b233',
    block: '#a8b0bc', // air conditioners, crates
    water: '#2aa8c0',
  },
  cell: 2,
  killY: -18,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    ' ': [], // the street, far below
    '1': roof('roof1'),
    '2': roof('roof2'),
    '3': roof('roof3'),
    '4': roof('roof4'),
    '.': roof(), // the tower's roof: stays
    m: ac('roof2'),
    o: ac('roof3'),
    u: ac('roof4'),
    v: [...roof('roof3'), { kind: 'platform', bottom: 1, top: 3, group: 'roof3' }], // a billboard: slide under
    W: [{ kind: 'platform', bottom: -0.5, top: 0, watched: true }], // planks you have to watch
    // The water tower
    '#': [{ kind: 'wall', bottom: -20, top: TOWER }],
    d: [...roof(), { kind: 'wall', bottom: 4, top: TOWER }], // its doorway
    R: roof(), // the ledge round the inside
    '[': [...roof(), { kind: 'block', bottom: 0, top: 1.4 }], // crates on the ledge
    ']': [...roof(), { kind: 'block', bottom: 0, top: 2.8 }],
    F: [
      { kind: 'floor', bottom: -0.4, top: 0, group: VERTEX_FLOOR }, // the floor VERTEX breaks
      { kind: 'floor', bottom: -20, top: -1.5 }, // the bottom of the tank
      { kind: 'water', bottom: -1.5, top: -0.5 },
    ],
  },
  things: {
    S: { on: '1', spawn: true },
    N: { on: '2', checkpoint: true },
    M: { on: '3', checkpoint: true },
    T: { on: '4', checkpoint: true },
    C: { on: '.', checkpoint: true },
    x: { on: '1', enemy: 'hopper' },
    H: { on: '2', enemy: 'hopper' },
    G: { on: '2', enemy: 'drone' },
    J: { on: '3', enemy: 'hopper' },
    I: { on: '3', enemy: 'drone' },
    Y: { on: '4', enemy: 'hopper' },
    Z: { on: '4', enemy: 'drone' },
    k: { on: '3', pickup: 'small' },
    K: { on: '.', pickup: 'big' },
    n: { on: '4', note: 'points' },
    D: { on: 'd', door: true },
    V: { on: 'F', boss: 'vertex' },
    // Where VERTEX waits, roof by roof
    '5': { on: '1', prop: 'vertex0' },
    '6': { on: '2', prop: 'vertex1' },
    '7': { on: '3', prop: 'vertex2' },
    '8': { on: '4', prop: 'vertex3' },
    '9': { on: '.', prop: 'vertex4' },
    // Story triggers: reaching each roof
    a: { on: '1', trigger: 'hop1' },
    b: { on: '2', trigger: 'roof2' },
    c: { on: '3', trigger: 'roof3' },
    f: { on: '4', trigger: 'roof4' },
    g: { on: '.', trigger: 'tower' },
  },
  rows: [
    '   ##########  ', // the water tower
    '   #[RRRRRR[#  ',
    '   #RFFFFFFR#  ',
    '   #RFFFFFFR#  ',
    '   #RFFVFFFR#  ',
    '   #RFFFFFFR#  ',
    '   #RFFFFFFR#  ',
    '   #]FFFFFF]#  ',
    '   #]RRRRRR]#  ',
    '   ####DD####  ', // its door
    '  ...........  ',
    '  ...C...K...  ',
    '  ....9......  ',
    '  ...........  ',
    '  ggggggggggg  ',
    '      WWW      ', // planks
    '      WWW      ',
    '  444484444u4  ', // roof 4
    '  4u44444n444  ',
    '  444Z444Y444  ',
    '  4444444444u  ',
    '  44Y44444444  ',
    '  44444T44444  ',
    '  fffffffffff  ',
    '               ', // a jump
    '  33337333333  ', // roof 3
    '  3o3333333o3  ',
    '  vvvvvvvvvvv  ', // the billboard
    '  333J33I3333  ',
    '  3333k333333  ',
    '  33333M33333  ',
    '  ccccccccccc  ',
    '      WWW      ', // planks over a wide gap
    '      WWW      ',
    '      WWW      ',
    '  22226222222  ', // roof 2
    '  2m222222m22  ',
    '  222G22H2222  ',
    '  22H22222G22  ',
    '  2222m222222  ',
    '  22222N22222  ',
    '  bbbbbbbbbbb  ',
    '               ', // a jump
    '  11115111111  ', // roof 1
    '  11111111111  ',
    '  aaaaaaaaaaa  ',
    '  111x1111111  ',
    '  11111111111  ',
    '  11111S11111  ',
    '  11111111111  ',
  ],
};

export const MISSION1 = buildGridLevel(MISSION1_SOURCE);
