// MISSION 5: DRAW DISTANCE (docs/story.md). FOG's marsh. Read it bottom to top, in from the south, where
// the Hauler stopped. You can barely see: you go by Pip's beeps, and its light blinking through the fog.
//  - The dead trees: shallows, slow going, and things in the fog.
//  - The drowned village: huts on stilts, boardwalks between them, a gunner up on a roof.
//  - The reed beds: a maze of reeds taller than you, a mine and a hopper somewhere in it.
//  - The lantern water: deep, wide, a few old posts sticking up out of it, and a light out over the
//    middle (the Ray Line's way across). Or swim it, with the mines.
//  - The deep water and the old boardwalk, then the island, and FOG's grove at the top: a hollow of dead
//    trees round a wide pond, tussocks to stand on, old standing stones to hide behind, and six lanterns
//    on posts round the water (shoot one to light it: it burns the mist off round it). FOG lives in the
//    pond, with Pip inside it.
// Lines: MISSION5 in src/story/script.ts.
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { Block, Level } from '../game/level';
import { SEAL } from '../game/turn';
import type { Vec3 } from '../game/collision';

/** The water's surface, everywhere in the marsh. */
export const MARSH_SURFACE = 0;

const ground: BlockSpec[] = [{ kind: 'floor', bottom: -2, top: MARSH_SURFACE, look: 'mud' }];
const shallows: BlockSpec[] = [{ kind: 'floor', bottom: -2, top: -1, look: 'mud' }, { kind: 'water', bottom: -1, top: MARSH_SURFACE }];
const deep: BlockSpec[] = [{ kind: 'floor', bottom: -9, top: -7, look: 'mud' }, { kind: 'water', bottom: -7, top: MARSH_SURFACE }];
/** How high the huts' roofs are, the reeds, and the dead trees (the scenery goes by these). */
export const HUT_TOP = 5.5;
export const REED_TOP = 4.5;
export const TREE_TOP = 9;
/** FOG's grove: its standing stones' tops, and how high its lanterns hang (over the tussock). */
export const STONE_TOP = 3.5;
export const LANTERN_Y = 2.6;
/** The grove's rows (the trigger row under it is the next). */
export const GROVE_ROWS = 12;
/** The old posts out of the lantern water: their tops. */
export const POST_TOP = 0.8;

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
    '#': [{ kind: 'wall', bottom: -2, top: 12, look: 'bark' }],
    '.': ground,
    ',': shallows, // waist deep: slow
    '~': deep, // swim it if you must
    '=': [{ kind: 'platform', bottom: 0, top: 0.4, look: 'planks' }, ...shallows], // the boardwalk
    T: [{ kind: 'block', bottom: -2, top: TREE_TOP, look: 'bark' }], // dead trees
    h: [{ kind: 'block', bottom: -2, top: HUT_TOP, look: 'planks' }], // the village's huts, on their stilts
    r: [{ kind: 'block', bottom: -2, top: REED_TOP, look: 'reeds' }], // reeds, too tall to see over
    p: [{ kind: 'platform', bottom: POST_TOP - 0.4, top: POST_TOP, look: 'planks' }, { kind: 'block', bottom: -9, top: POST_TOP - 0.4, look: 'bark' }], // an old post
    o: [{ kind: 'floor', bottom: -2, top: -1.2, look: 'mud' }, { kind: 'water', bottom: -1.2, top: MARSH_SURFACE }], // FOG's pond
    X: [{ kind: 'block', bottom: -2, top: STONE_TOP, look: 'rock' }], // the grove's standing stones
    L: ground, // a tussock with a lantern on a post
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
    // Bombers up in the fog: you see the red ring where a bomb will land before you see them
    B: { on: ',', enemy: 'bomber' },
    // The Ray Line's way over the deep water: 4 m over the surface (the deep water's floor is 7 m down)
    A: { on: '~', anchor: true, height: 7 + 4 },
    k: { on: ',', pickup: 'small' },
    P: { on: '.', pickup: 'big' },
    n: { on: '.', note: 'distance' },
    v: { on: '.', trigger: 'marsh' },
    // The drowned village
    w: { on: ',', trigger: 'village' },
    K: { on: 'h', enemy: 'sentry' }, // up on a roof
    I: { on: ',', enemy: 'hopper' },
    x: { on: ',', pickup: 'small' },
    N: { on: '=', checkpoint: true },
    // The reed beds
    e: { on: ',', trigger: 'reeds' },
    c: { on: ',', trigger: 'lanterns' },
    // The lantern water
    O: { on: ',', checkpoint: true },
    l: { on: ',', pickup: 'small' },
    a: { on: 'p', anchor: true, height: 4 - POST_TOP }, // over the jetty head out in the middle
    u: { on: '=', trigger: 'deep' },
    t: { on: '.', trigger: 'close' },
    y: { on: '.', trigger: 'pond' },
  },
  rows: [
    '#################',
    '#TTTT.ooLoo.TTTT#',
    '#TTT.ooooooo.TTT#',
    '#TT.ooXoooXoo.TT#',
    '#T.Looooooooo.LT#',
    '#T.oooo..ooooo.T#',
    '#.ooXoo.FoooXoo.#',
    '#T.oooo..ooooo.T#',
    '#TLooooooooooLTT#',
    '#T.ooXoooXoo.TTT#',
    '#TT.oooLooo.TTTT#',
    '#TTT..ooooo..TTT#',
    '#TTTTyyyCyyyTTTT#',
    '#~~~TT.....TT~~~#',
    '#~~~~T.PtPZT~~~~#',
    '#~~~~TT...TT~~~~#',
    '#~~~~~~=====A~~~#',
    '#~~~~~~=~~~~~~~~#',
    '#~~..~~=~~Q~D~~~#',
    '#~~.n~~====~~~~~#',
    '#~~~~~~~~~=~~A~~#',
    '#,,~~~~~~~=~~~,,#',
    '#T,,~~~u==M,,,,T#',
    '#T,,,,,,,l,,,,,T#',
    '#~~~~~~~~p~~~~~~#',
    '#~~~~~~~~~~~~~~~#',
    '#~~~~~~pa~~~~~~~#',
    '#~~~~~~pp~~~Q~~~#',
    '#~~~~~~~~~~~~~~~#',
    '#~~~~~~~~~~~~~~~#',
    '#~~~~~~~~~~~~D~~#',
    '#~~~~~~~~~~~~~~~#',
    '#~~~Q~~~p~~~~~~~#',
    '#,,,,,,,O,,,,,,,#',
    '#,,,,,,,,,,,,,,,#',
    '#,k,,,,,,,,,,,,,#',
    '#rrrrrrrcrrrrrrr#',
    '#r,,,,,r,r,,,,,r#',
    '#r,rrr,r,r,rrr,r#',
    '#r,r,,,,,,,,,r,r#',
    '#r,r,rrrrrrr,r,r#',
    '#r,,,r,,m,,r,,,r#',
    '#rrr,r,rrr,r,rrr#',
    '#r,,,,,r,,,,,H,r#',
    '#r,rrrrr,rrrrr,r#',
    '#r,k,,,,,,,,,,,r#',
    '#rrrrrrrerrrrrrr#',
    '#T,,hh,,,,,hh,,T#',
    '#,,,hI=====hh,,,#',
    '#,,,,,=,,,,,,,,,#',
    '#,hK,,=,,,hh,,,,#',
    '#,hhx===,,hh,,G,#',
    '#,,,,,,=,,,,,,,,#',
    '#,,hh,,=,B,,hh,,#',
    '#,,hh===N=====hh#',
    '#Twwwwwwwwwwwwww#',
    '#TT,,,,,T.,,,TTT#',
    '#T,,TT,,TT,,G,,T#',
    '#T,H,T,,m,,TT,,T#',
    '#TT,,TTTT,,,T,kT#',
    '#T,,,,,TT,,T,R,T#',
    '#T,TTT,,,,TT,T,T#',
    '#T,,,T,H,,B,,T,T#',
    '#vvvvvvvvvvvvvvv#',
    '#...............#',
    '#.......S.......#',
    '#...............#',
    '#################',
  ],
};

/** Where the grove's lanterns hang: one over each 'L' tussock. */
export function lanterns(src: GridLevelSource = MISSION5_SOURCE): Vec3[] {
  const out: Vec3[] = [];
  src.rows.forEach((row, r) => [...row].forEach((ch, c) => ch === 'L' && out.push({ x: (c + 0.5) * src.cell, y: LANTERN_Y, z: (r + 0.5) * src.cell })));
  return out;
}

const BUILT = buildGridLevel(MISSION5_SOURCE);

/** The grove's mouth (between its last row and the checkpoint row): the dead trees close in across it once
 *  FOG's fight starts, so nothing follows you in (and you stay). Down again if you have to try again. */
export const GROVE_SEAL: Block = {
  kind: 'block',
  group: SEAL,
  min: { x: 5 * MISSION5_SOURCE.cell, y: -2, z: GROVE_ROWS * MISSION5_SOURCE.cell - 0.3 },
  max: { x: 12 * MISSION5_SOURCE.cell, y: TREE_TOP, z: GROVE_ROWS * MISSION5_SOURCE.cell + 0.3 },
};

export const MISSION5: Level = {
  ...BUILT,
  blocks: [...BUILT.blocks, GROVE_SEAL],
  boss: BUILT.boss ? { ...BUILT.boss, lanterns: lanterns() } : null,
  // Reeds and branches on what the map has; no city, no mesas: nothing past the fog
  scenery: {
    seed: 5,
    wallsFrom: 99,
    housesFrom: HUT_TOP,
    housesTo: HUT_TOP,
    trim: '#7a6a50',
    skyline: false,
    mesas: false,
    birds: 5,
    reeds: { top: REED_TOP, colour: '#7a8a4a' },
    snags: TREE_TOP,
    dust: '#e8f0e0',
  },
};
