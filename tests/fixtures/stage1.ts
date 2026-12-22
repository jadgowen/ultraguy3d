// CIRCUIT CLIFFS: one of the first two stages. It's not in the game any more; the tests still run about in it.
// Read it bottom to top: you start at S and head north (up the map).
// Courtyard -> terraces up to a high walkway -> drop down across floating platforms over a pit ->
// a low corridor with a duct to slide under -> the shutter door -> VOLT's room (B). Beat him for the SPARK RING.
import { type GridLevelSource, buildGridLevel } from '../../src/game/gridLevel';

const floor = (top: number) => [{ kind: 'floor' as const, bottom: -3, top }];
const platform = (top: number) => [{ kind: 'platform' as const, bottom: top - 0.6, top }];
const WALL_TOP = 7;

export const STAGE1_SOURCE: GridLevelSource = {
  name: 'CIRCUIT CLIFFS',
  cell: 2,
  killY: -14,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    '.': floor(0),
    '1': floor(0.8),
    '2': floor(1.6),
    '3': floor(2.4),
    '4': floor(3.2),
    '5': floor(4),
    '#': [{ kind: 'wall', bottom: -14, top: WALL_TOP }],
    ' ': [], // pit
    o: [{ kind: 'block', bottom: -3, top: 1.6 }], // cover
    '=': platform(0),
    a: platform(0.8),
    b: platform(1.6),
    c: platform(2.4),
    e: platform(3.2),
    n: [...floor(0), { kind: 'wall', bottom: 3.6, top: WALL_TOP }], // corridor with a ceiling
    L: [...floor(0), { kind: 'wall', bottom: 4, top: WALL_TOP }], // doorway: floor and lintel
    v: [...floor(0), { kind: 'block', bottom: 1, top: WALL_TOP }], // low duct: slide under it
  },
  things: {
    S: { on: '.', spawn: true },
    C: { on: '.', checkpoint: true },
    D: { on: 'L', door: true },
    B: { on: '.', boss: 'volt' },
    h: { on: '.', enemy: 'hopper' },
    j: { on: 'n', enemy: 'hopper' },
    g: { on: '2', enemy: 'hopper' },
    d: { on: '.', enemy: 'drone' },
    r: { on: '3', enemy: 'drone' },
    q: { on: '5', enemy: 'drone' },
    p: { on: ' ', enemy: 'drone', height: 4.5 },
    k: { on: '.', pickup: 'small' },
    K: { on: '5', pickup: 'big' },
  },
  rows: [
    '################', // boss room
    '#..............#',
    '#......B.......#',
    '#..o......o....#',
    '#..............#',
    '#..o......o....#',
    '#..............#',
    '#..............#',
    '#######DD#######', // the shutter
    '#####..C...#####',
    '#####...k..#####',
    '#####nnnnnn#####', // low corridor
    '#####nnjnnn#####',
    '#####vvvvvv#####', // slide under
    '#####nnnnjn#####',
    '#####nnnnnn#####',
    '#####......#####',
    '##.....C......##', // landing
    '##..h......h..##',
    '##            ##', // pit run, high to low
    '##    ==      ##',
    '##          p ##',
    '##       aa   ##',
    '##  p         ##',
    '##    bb      ##',
    '##            ##',
    '##       cc   ##',
    '##            ##',
    '##    ee      ##',
    '##            ##',
    '##5555555555K5##', // high walkway
    '##55555q555555##',
    '##444444444444##', // terraces
    '##444444444444##',
    '##333333r33333##',
    '##333333333333##',
    '##222222g22222##',
    '##222222222222##',
    '##111111111111##',
    '##111111111111##',
    '##............##', // courtyard
    '##..o......o..##',
    '##......d.....##',
    '##..........h.##',
    '##.h..........##',
    '##............##',
    '##..o..k...o..##',
    '##............##',
    '##.....S......##',
    '################',
  ],
};

export const STAGE1 = buildGridLevel(STAGE1_SOURCE);
