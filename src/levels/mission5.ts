// MISSION 5: DRAW DISTANCE (docs/story.md). FOG's marsh. Read it bottom to top, in from the south, where
// the Hauler stopped. You can barely see: you go by Pip's beeps, and its light blinking through the fog.
//  - The dead trees: shallows, slow going, and things in the fog.
//  - The sluice: a channel across the marsh, its current running hard west into the mill race (mines in
//    it); wade across and get carried, or through the pump house over it, past what's inside and the gun
//    on its roof.
//  - The drowned village: huts on stilts, boardwalks between them, a gunner up on a roof.
//  - The peat diggings: flooded channels zig-zag between banks of cut peat, burrowers and rammers down
//    them; or a double jump up, and over the banks (a gun up there).
//  - The reed beds: a maze of reeds taller than you, a mine and a hopper somewhere in it.
//  - The ghost boardwalk: out over deep water, its planks only there while you look at them (in fog).
//    Fall in and it's a swim, with the mines.
//  - The lantern water: deep, wide, a few old posts sticking up out of it, and a light out over the
//    middle (the Ray Line's way across). Or swim it, with the mines.
//  - The deep water and the old boardwalk, then the island, and FOG's grove at the top: a hollow of dead
//    trees round a wide pond, tussocks to stand on, old standing stones to hide behind, and six lanterns
//    on posts round the water (shoot one to light it: it burns the mist off round it). FOG lives in the
//    pond, with Pip inside it.
// Lines: MISSION5 in src/story/script.ts.
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { Block, Current, Level } from '../game/level';
import { SEAL } from '../game/turn';
import type { Vec3 } from '../game/collision';

/** The water's surface, everywhere in the marsh. */
export const MARSH_SURFACE = 0;
/** How far down everything solid goes: the deep water's bed (nothing walks under the shallows, or out
 *  under a wall, from the deep water). */
const BED = -9;
/** The deep water's floor: over your head, but a double jump off it gets you out (onto the shallows, or back
 *  up onto a boardwalk). */
export const DEEP_FLOOR = -5;

const ground: BlockSpec[] = [{ kind: 'floor', bottom: BED, top: MARSH_SURFACE, look: 'mud' }];
const shallows: BlockSpec[] = [{ kind: 'floor', bottom: BED, top: -1, look: 'mud' }, { kind: 'water', bottom: -1, top: MARSH_SURFACE }];
const deep: BlockSpec[] = [{ kind: 'floor', bottom: BED, top: DEEP_FLOOR, look: 'mud' }, { kind: 'water', bottom: DEEP_FLOOR, top: MARSH_SURFACE }];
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
/** The peat diggings' banks (a double jump up from the channels' water); the pump house's walls. */
export const PEAT_TOP = 1.4;
export const PUMP_TOP = 5;
export const PUMP_FLOOR = -0.2;
/** The pump house's roof (over its floor: its doors are open to the sky). */
const PUMP_ROOF: BlockSpec = { kind: 'block', bottom: PUMP_TOP - 1.2, top: PUMP_TOP, look: 'cobbles' };
/** The sluice's current: which way, how hard (you wade at about 6). */
export const SLUICE: Vec3 = { x: -5, y: 0, z: 0 };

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
    '#': [{ kind: 'wall', bottom: BED, top: 12, look: 'bark' }],
    '.': ground,
    ',': shallows, // waist deep: slow
    '~': deep, // swim it if you must
    '=': [{ kind: 'platform', bottom: 0, top: 0.4, look: 'planks' }, ...shallows], // the boardwalk
    T: [{ kind: 'block', bottom: BED, top: TREE_TOP, look: 'bark' }], // dead trees
    h: [{ kind: 'block', bottom: BED, top: HUT_TOP, look: 'planks' }], // the village's huts, on their stilts
    r: [{ kind: 'block', bottom: BED, top: REED_TOP, look: 'reeds' }], // reeds, too tall to see over
    p: [{ kind: 'platform', bottom: POST_TOP - 0.4, top: POST_TOP, look: 'planks' }, { kind: 'block', bottom: -9, top: POST_TOP - 0.4, look: 'bark' }], // an old post
    o: [{ kind: 'floor', bottom: BED, top: -1.2, look: 'mud' }, { kind: 'water', bottom: -1.2, top: MARSH_SURFACE }], // FOG's pond
    X: [{ kind: 'block', bottom: BED, top: STONE_TOP, look: 'rock' }], // the grove's standing stones
    L: ground, // a tussock with a lantern on a post
    // The ghost boardwalk: planks over deep water, some only there while you look at them; old solid ones
    // (the planks first: what's put on them stands on them)
    '¬': [{ kind: 'platform', bottom: 0, top: 0.4, look: 'planks' }, ...deep],
    '°': [{ kind: 'platform', bottom: 0, top: 0.4, look: 'planks', watched: true }, ...deep],
    // The peat diggings: banks of cut peat
    'Π': [{ kind: 'block', bottom: BED, top: PEAT_TOP, look: 'mud' }],
    // The sluice: its pump house (walls, floor, a grating over the channel inside), the channel
    'Ø': [{ kind: 'block', bottom: BED, top: PUMP_TOP, look: 'cobbles' }],
    // (its floor's an inch under the water, and a step up to it at each door: you walk in)
    _: [{ kind: 'floor', bottom: BED, top: PUMP_FLOOR, look: 'concrete' }, { kind: 'water', bottom: PUMP_FLOOR, top: MARSH_SURFACE }, PUMP_ROOF],
    '-': [{ kind: 'floor', bottom: BED, top: PUMP_FLOOR - 0.4, look: 'concrete' }, { kind: 'water', bottom: PUMP_FLOOR - 0.4, top: MARSH_SURFACE }],
    g: [{ kind: 'platform', bottom: PUMP_FLOOR - 0.3, top: PUMP_FLOOR, look: 'girder' }, { kind: 'floor', bottom: BED, top: -2, look: 'mud' }, { kind: 'water', bottom: -2, top: MARSH_SURFACE }, PUMP_ROOF],
    j: [{ kind: 'floor', bottom: BED, top: -2, look: 'mud' }, { kind: 'water', bottom: -2, top: MARSH_SURFACE }],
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
    // The Ray Line's way over the deep water: 4 m over the surface (over its floor, that is, DEEP_FLOOR down)
    A: { on: '~', anchor: true, height: MARSH_SURFACE - DEEP_FLOOR + 4 },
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
    // The ghost boardwalk
    Ξ: { on: ',', trigger: 'ghost' },
    δ: { on: ',', checkpoint: true },
    // The peat diggings
    ω: { on: ',', trigger: 'peat' },
    ψ: { on: ',', checkpoint: true },
    ρ: { on: ',', enemy: 'burrower' },
    υ: { on: ',', enemy: 'burrower' },
    σ: { on: ',', enemy: 'rammer' }, // down a channel: it has the length of it to charge
    τ: { on: ',', enemy: 'hopper' },
    φ: { on: 'Π', enemy: 'sentry' }, // up on a bank
    χ: { on: ',', pickup: 'small' },
    // The sluice
    μ: { on: ',', trigger: 'sluice' },
    λ: { on: ',', checkpoint: true },
    ν: { on: 'Ø', enemy: 'sentry' }, // on the pump house's roof
    θ: { on: ',', enemy: 'drone', height: 3 },
    ι: { on: ',', enemy: 'mine', height: 1.5 }, // in the mill race, where the current takes you
    η: { on: '_', pickup: 'small' },
    ζ: { on: '_', enemy: 'rammer' }, // in the pump house
    κ: { on: ',', enemy: 'bomber' },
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
    '#ccccccccccccccc#', // the ghost boardwalk: planks only there while you look at them, over deep water
    '#~~~~~~~¬~~~~~~~#',
    '#~~~~~~~°~~~~Q~~#',
    '#~~~~~~~°~~~~~~~#',
    '#~~~D~~~°°°°~~~~#',
    '#~~~~~~~~~~°~~~~#',
    '#~~Q~~~~~~~°~~~~#',
    '#~~~~°°°°°°°~~~~#',
    '#~~~~°~~~~~~~~D~#',
    '#~~~~°~~~~~~Q~~~#',
    '#~~~~¬¬¬~~~~~~~~#',
    '#~~~~~~¬~~~~~~~~#',
    '#,,,,,,¬,,,,,,,,#',
    '#,,,,,,δ,,,,,,,,#',
    '#rrrrrrrΞrrrrrrr#',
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
    '#,,,,,,,,,,,,,,,#',
    '#ΠΠΠΠΠΠΠΠΠΠΠΠΠ,,#', // the peat diggings: channels zig-zag between banks of cut peat (a double jump up onto them)
    '#,,ρ,,,,,,,,σ,,,#',
    '#,,ΠΠΠΠΠΠΠΠΠΠΠΠΠ#',
    '#,,,,,τ,,,,,,,,,#',
    '#ΠΠΠΠΠΠΠΠΠΠΠΠΠ,,#',
    '#,,,,,,,,,,υ,,,,#',
    '#,,ΠΠΠΠφΠΠΠΠΠΠΠΠ#',
    '#,,,,σ,,,,,,,,,,#',
    '#ΠΠΠΠΠΠΠΠΠΠΠΠΠ,,#',
    '#,,,,,,,,,,,,,,,#',
    '#,,,χ,,,,,,,,G,,#',
    '#,,,,,,,ψ,,,,,,,#',
    '#ωωωωωωωωωωωωωωω#',
    '#T,,hh,,,,,hh,,T#',
    '#,,,hI=====hh,,,#',
    '#,,,,,=,,,,,,,,,#',
    '#,hK,,=,,,hh,,,,#',
    '#,hhx===,,hh,,G,#',
    '#,,,,,,=,,,,,,,,#',
    '#,,hh,,=,B,,hh,,#',
    '#,,hh===N=====hh#',
    '#Twwwwwwwwwwwwww#',
    '#,,,,,,,,,,,,,,,#',
    '#,,T,,,,,,,,,T,,#', // the sluice: a channel, its current running west into the mill race; the pump house over it
    '#,,,,,Ø--Ø,,,,,,#',
    '#,,,,,ν__Øθ,,,,,#',
    '#,ι,,,Ø_ηØ,,,,,,#',
    '#jjjjjØggØjjjjjj#',
    '#jjjjjØggØjjjjjj#',
    '#jjjjjØggØjjjjjj#',
    '#,ι,,,Ø_ζØ,,,,,,#',
    '#,,,,,Ø__Ø,,κ,,,#',
    '#,,T,,Ø--Ø,,,,T,#',
    '#,,,,,,,,,,,,,,,#',
    '#,,,,,,,λ,,,,,,,#',
    '#μμμμμμμμμμμμμμμ#',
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

/** The sluice's current: over every channel cell ('j'), in the water, running west. */
export function sluice(src: GridLevelSource = MISSION5_SOURCE): Current[] {
  const out: Current[] = [];
  const C = src.cell;
  src.rows.forEach((row, r) => {
    let from = -1;
    for (let c = 0; c <= row.length; c++) {
      const on = row[c] === 'j';
      if (on && from < 0) from = c;
      if (!on && from >= 0) {
        out.push({ box: { min: { x: from * C, y: -2, z: r * C }, max: { x: c * C, y: MARSH_SURFACE, z: (r + 1) * C } }, push: { ...SLUICE } });
        from = -1;
      }
    }
  });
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
  currents: sluice(),
  // Reeds and branches on what the map has; no city, no mesas; more marsh round it, into the fog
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
    bog: { y: MARSH_SURFACE, water: '#3e5a4a' },
  },
};
