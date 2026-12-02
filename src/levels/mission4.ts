// MISSION 4: LINE OF SIGHT (docs/story.md). RAY's tower, at the head of a canyon city. Read it bottom to
// top: up the canyon from the south, cover to cover, while RAY's gaze sweeps the street from the tower's
// rim (the `gaze` route, 1-6). It can't see straight down: the ground right round the tower is safe. Then
// round the back and up the ledges on the tower's north face (out of its sight: the tower's in the way),
// onto the roof, and RAY. The pillars on the roof are cover; its shots break them. Lines: MISSION4 in
// src/story/script.ts.
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import { COVER } from '../game/sim';

/** How high the tower is (its roof). */
export const TOWER_TOP = 16;
/** Each ledge up the back is this much higher than the last. */
const STEP = 2.4;

const street: BlockSpec[] = [{ kind: 'floor', bottom: -2, top: 0 }];
const ledge = (n: number): BlockSpec[] => [...street, { kind: 'platform', bottom: n * STEP - 0.4, top: n * STEP }];
const tower: BlockSpec[] = [{ kind: 'block', bottom: -2, top: TOWER_TOP }];

export const MISSION4_SOURCE: GridLevelSource = {
  name: 'LINE OF SIGHT',
  theme: {
    skyTop: '#e8a040',
    skyHorizon: '#ffe0b0', // a hot afternoon
    fog: '#e8c89a',
    floor: '#b08a60', // dusty street
    wall: '#a0583a', // the canyon's red rock
    platform: '#d8b040', // the ledges
    block: '#c8b8a0', // sandstone buildings; the tower
    water: '#2aa8c0',
  },
  cell: 2,
  killY: -10,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    '#': [{ kind: 'wall', bottom: -2, top: 26 }], // the canyon walls
    '.': street,
    B: [{ kind: 'block', bottom: -2, top: 5 }], // buildings: real cover
    x: [{ kind: 'block', bottom: -2, top: 2.2 }], // crates
    w: [{ kind: 'block', bottom: -2, top: 1.4 }], // low walls: only if you keep low
    T: tower,
    c: [...tower, { kind: 'block', bottom: TOWER_TOP, top: TOWER_TOP + 2, group: `${COVER}#` }], // pillars on the roof
    a: ledge(1),
    b: ledge(2),
    d: ledge(3),
    e: ledge(4),
    f: ledge(5),
    g: ledge(6),
  },
  things: {
    // CULL's newer machines (see src/game/enemies.ts)
    Q: { on: '.', enemy: 'sentry' },
    Z: { on: '.', enemy: 'rammer' },
    m: { on: '.', enemy: 'mine', height: 2 },
    S: { on: '.', spawn: true },
    M: { on: '.', checkpoint: true },
    C: { on: '.', checkpoint: true },
    K: { on: 'T', checkpoint: true },
    R: { on: 'T', boss: 'ray' },
    // Where RAY's gaze runs before the fight, there and back (it stares a while at the held ones)
    '1': { on: '.', gaze: 1 },
    '2': { on: '.', gaze: 2, hold: true },
    '3': { on: '.', gaze: 3 },
    '4': { on: '.', gaze: 4, hold: true },
    '5': { on: '.', gaze: 5 },
    '6': { on: '.', gaze: 6, hold: true },
    H: { on: '.', enemy: 'hopper' },
    G: { on: '.', enemy: 'drone', height: 3 },
    k: { on: '.', pickup: 'small' },
    P: { on: '.', pickup: 'big' },
    n: { on: '.', note: 'rays' },
    v: { on: '.', trigger: 'canyon' },
    u: { on: '.', trigger: 'cover' },
    t: { on: '.', trigger: 'base' },
    y: { on: '.', trigger: 'climb' },
  },
  rows: [
    '#################',
    '#.....gfedba....#', // ledges up the tower's north face
    '#.....gfedbayC..#',
    '#.....KTTTTT.yy.#', // the roof: RAY's
    '#.....TcTTcT....#',
    '#.....TTTTTT....#',
    '#.....TTcTTT....#',
    '#.....TcTTcT....#',
    '#.....TTRTTT....#', // its perch, on the rim
    '#.......n...P...#', // right under it: it can't see straight down
    '#ttttttttttttttt#',
    '#.....5......Q..#',
    '#.BB..m..ww..BB.#',
    '#.BB.........BB.#',
    '#......xx....6..#',
    '#.ww.4.......xx.#',
    '#.....BBB.......#',
    '#.....BBB...ww..#',
    '#.x....3....xH..#',
    '#.BBB.....Z.....#',
    '#.BBBM....BB....#',
    '#....k....BB.2..#',
    '#..ww...1...ww..#',
    '#uuuuuuuuuuuuuuu#',
    '#.BB.....G...BB.#',
    '#.BB...xx....BB.#',
    '#.......H.......#',
    '#vvvvvvvvvvvvvvv#',
    '#...............#',
    '#.......S.......#',
    '#...............#',
    '#################',
  ],
};

export const MISSION4 = buildGridLevel(MISSION4_SOURCE);
