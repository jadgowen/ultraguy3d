// MISSION 5: DRAW DISTANCE (docs/story.md). FOG's marsh. Read it bottom to top: in from the south, where
// the Hauler stopped, through shallows and dead trees (slow going, and things in the fog), across the deep
// water on the old boardwalk, to the pond at the top where FOG lives, with Pip inside it. You can barely
// see: you go by Pip's beeps, and its light blinking through the fog. Lines: MISSION5 in src/story/script.ts.
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';

/** The water's surface, everywhere in the marsh. */
export const MARSH_SURFACE = 0;

const ground: BlockSpec[] = [{ kind: 'floor', bottom: -2, top: MARSH_SURFACE }];
const shallows: BlockSpec[] = [{ kind: 'floor', bottom: -2, top: -1 }, { kind: 'water', bottom: -1, top: MARSH_SURFACE }];
const deep: BlockSpec[] = [{ kind: 'floor', bottom: -9, top: -7 }, { kind: 'water', bottom: -7, top: MARSH_SURFACE }];

export const MISSION5_SOURCE: GridLevelSource = {
  name: 'DRAW DISTANCE',
  theme: {
    skyTop: '#8a9a90',
    skyHorizon: '#b8c4b8',
    fog: '#b0bcb0', // the fog: thick, and close
    fogNear: 3,
    fogFar: 24,
    floor: '#5a6a3a', // tussocks
    wall: '#2a3028', // the marsh's edge: a wall of dead trees
    platform: '#8a6a48', // the old boardwalk
    block: '#3a3a30', // dead trees
    water: '#4a6a58', // marsh water
  },
  cell: 2,
  killY: -14,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    '#': [{ kind: 'wall', bottom: -2, top: 12 }],
    '.': ground,
    ',': shallows, // waist deep: slow
    '~': deep, // swim it if you must
    '=': [{ kind: 'platform', bottom: 0, top: 0.4 }, ...shallows], // the boardwalk
    T: [{ kind: 'block', bottom: -2, top: 9 }], // dead trees
    o: [{ kind: 'floor', bottom: -2, top: -1.2 }, { kind: 'water', bottom: -1.2, top: MARSH_SURFACE }], // FOG's pond
  },
  things: {
    // CULL's newer machines (see src/game/enemies.ts): mines drifting out of the fog
    m: { on: ',', enemy: 'mine', height: 1.5 },
    Q: { on: '~', enemy: 'mine', height: 1.5 },
    Z: { on: '.', enemy: 'sentry' },
    R: { on: ',', enemy: 'rammer' },
    S: { on: '.', spawn: true },
    M: { on: '.', checkpoint: true },
    C: { on: '.', checkpoint: true },
    F: { on: 'o', boss: 'fog' },
    H: { on: ',', enemy: 'hopper' },
    G: { on: ',', enemy: 'drone', height: 3 },
    D: { on: '~', enemy: 'drone', height: 3 },
    A: { on: '~', anchor: true, height: 4 }, // the Ray Line's way over the deep water
    k: { on: ',', pickup: 'small' },
    P: { on: '.', pickup: 'big' },
    n: { on: '.', note: 'distance' },
    v: { on: '.', trigger: 'marsh' },
    u: { on: '=', trigger: 'deep' },
    t: { on: '.', trigger: 'close' },
    y: { on: '.', trigger: 'pond' },
  },
  rows: [
    '#################',
    '#TTT.ooooooo.TTT#',
    '#TT.ooooooooo.TT#',
    '#T.ooooooooooo.T#',
    '#T.ooooooFoooo.T#', // FOG, and Pip
    '#T.ooooooooooo.T#',
    '#TT.ooooooooo.TT#',
    '#TTT..ooooo..TTT#',
    '#TTTTyyyCyyyTTTT#',
    '#~~~TT.....TT~~~#',
    '#~~~~T.PtPZT~~~~#',
    '#~~~~TT...TT~~~~#',
    '#~~~~~~=====A~~~#', // the boardwalk, over the deep water
    '#~~~~~~=~~~~~~~~#',
    '#~~..~~=~~Q~D~~~#',
    '#~~.n~~====~~~~~#', // a note, out on a tussock
    '#~~~~~~~~~=~~A~~#',
    '#,,~~~~~~~=~~~,,#',
    '#T,,~~~u==M,,,,T#',
    '#TT,,,,,T.,,,TTT#',
    '#T,,TT,,TT,,G,,T#',
    '#T,H,T,,m,,TT,,T#',
    '#TT,,TTTT,,,T,kT#',
    '#T,,,,,TT,,T,R,T#',
    '#T,TTT,,,,TT,T,T#',
    '#T,,,T,H,,,,,T,T#', // the shallows: dead trees, and things in the fog
    '#vvvvvvvvvvvvvvv#',
    '#...............#',
    '#.......S.......#', // where the Hauler stopped
    '#...............#',
    '#################',
  ],
};

export const MISSION5 = buildGridLevel(MISSION5_SOURCE);
