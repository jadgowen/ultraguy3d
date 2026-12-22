// THE HAULER: the home base from Act 2 on (docs/story.md). Rivet's huge flying repair rig, set down on
// a beach by the sea (where Mission 3's sunken reef is). Inside: Rivet, Pip, the mission table, the trophy
// wall and the notes board, saved from the workshop. Out of the open back: a wide beach (Rivet's old tow
// truck parked beside the hold) laid out as the range: dunes and a nook behind CLIP's wall to the west, open
// sand down the middle, and to the east a tidal inlet with the Ray Line's anchors and a striped ceiling over
// it, and the Gravity Boots' climbing wall past it. A bank of rock round the back and sides; the sea in
// front. Lines: HAULER in src/story/script.ts.
import { type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { RangeSpot } from '../game/range';
import { type HomeLight, NEIGHBOURS, homeLight, neighboursHome } from '../game/home';
import type { Level, Theme } from '../game/level';
import { dressing } from './dressing';
import type { Box } from '../game/collision';

const CEILING = 4.6;
const SAND = { kind: 'platform' as const, bottom: -3, top: 0, look: 'sand' as const };
const SHALLOWS = [{ ...SAND, top: -1.4 }, { kind: 'water' as const, bottom: -1.4, top: -0.3 }];
const deck = [
  { kind: 'floor' as const, bottom: -1, top: 0 },
  { kind: 'wall' as const, bottom: CEILING, top: CEILING + 0.5 },
];

export const HAULER_SOURCE: GridLevelSource = {
  name: 'THE HAULER',
  theme: {
    skyTop: '#3a8ae8',
    skyHorizon: '#c8f0ff', // a bright coast
    fog: '#bfe0f0',
    floor: '#6a707c', // steel deck plates
    wall: '#3a7a78', // Rivet's teal
    platform: '#e0c890', // sand
    block: '#6a5040', // benches
    water: '#2aa8c0',
  },
  cell: 2,
  killY: -10,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    '.': deck,
    '#': [{ kind: 'wall', bottom: -1, top: CEILING + 0.5 }],
    B: [{ kind: 'block', bottom: -1, top: 1.0 }, deck[1]], // a bench (things on it sit on top)
    o: [SAND], // the beach
    d: [{ ...SAND, top: 0.8 }], // dunes
    D: [{ ...SAND, top: 1.6 }],
    '!': [{ kind: 'wall', bottom: -3, top: 1.2, look: 'rock' }, { kind: 'wall', bottom: 1.2, top: 8, unseen: true }], // the bank of rock round the beach
    K: [{ kind: 'wall', bottom: -3, top: 4, look: 'rock' }], // the nook's rock walls
    g: [{ kind: 'wall', bottom: -3, top: 6, grip: true }], // Rivet's practice wall for the Gravity Boots
    G: [SAND, { kind: 'wall', bottom: 3.1, top: 3.6, grip: true }], // ...and a ceiling to hang from
    // One of CLIP's walls, for the Clip Dash, closing the nook (hidden until Mission 7's done: no trigger of
    // its name fires); rock over it
    x: [SAND, { kind: 'wall', bottom: 0, top: 3.4, glitch: true, group: 'clipwallBeach' }, { kind: 'wall', bottom: 3.4, top: 4, look: 'rock' }],
    w: SHALLOWS, // the shallows (the inlet, the sea)
    H: [...SHALLOWS, { kind: 'wall', bottom: 3.1, top: 3.6, grip: true }], // a striped ceiling over the inlet
    '~': [...SHALLOWS, { kind: 'wall', bottom: -1.4, top: 8, unseen: true }], // the end of the shallows
  },
  things: {
    S: { on: '.', spawn: true },
    r: { on: '.', npc: 'rivet', yaw: Math.PI },
    p: { on: '.', npc: 'pip', yaw: Math.PI },
    m: { on: 'B', interact: 'table' },
    b: { on: 'B', interact: 'bench' }, // Rivet's bench: bolts into upgrades
    W: { on: '.', interact: 'wall' },
    N: { on: '.', interact: 'notes' },
    l: { on: '.', prop: 'lamp' },
    t: { on: 'o', prop: 'truck' },
    j: { on: 'o', interact: 'truck' },
    A: { on: 'o', anchor: true, height: 5 }, // anchors to practise the Ray Line on
    a: { on: 'w', anchor: true, height: 6.4 }, // ...over the inlet
    // The beach (src/render/shore.ts): palms, umbrellas, crabs, boulders, driftwood, the surf
    '(': { on: 'o', prop: 'palm' },
    ')': { on: 'o', prop: 'umbrella' },
    '*': { on: 'o', prop: 'crabs' },
    '+': { on: 'o', prop: 'boulders' },
    '-': { on: 'o', prop: 'driftwood' },
    '/': { on: 'o', prop: 'foam:62', yaw: Math.PI },
    R: { on: 'o', interact: 'range' }, // the range's board
  },
  ease: [{ cells: 'dD', by: 'lower' }], // (the dunes: you walk up them)
  rows: [
    '!!!!!!!!!!!#########!!!!!!!!!!!', // the cab, up front; a bank of rock round the beach
    '!oooooooooo#lW...Nl#oooooooooo!', // the trophy wall, the notes board
    '!oo(ooooooo#.......#oooooo(ooo!',
    '!oooooooooo#.r.....#oooooooooo!', // Rivet, at his bench
    '!oooooooooo#.b...m.#ootoooojoo!', // Rivet's bench, the mission table; Rivet's tow truck
    '!oooooo+ooo#.......#oooooooooo!',
    '!oooooooooo#l..p..l#oooooooooo!', // Pip
    '!oooooooooo#.......#oooooooooo!',
    '!o(oooooooo#...S...#oooooooo+o!',
    '!ooooooo)oo#.......#oooooooooo!',
    '!oooooooooo##.....##ooooooo(oo!', // the open back
    '!oddoooooooooooRoooooooooooooo!', // the range's board, at the foot of the ramp; west, the dunes
    '!odDDdoooooooooooooooooooooo(o!',
    '!oodDdooooooooooooooowwwoooooo!',
    '!oooooddo)ooooooooooowawoooggo!',
    '!oooodDdooooAoooooooowwwoooggo!', // an anchor in the dunes
    '!ooooodooooooooooo+oowwwoooooo!',
    '!KKKKooooooooo-ooooooHHHoo-ooo!', // the nook behind CLIP's wall; the striped ceiling over the inlet
    '!oooxooooooooooooooooHHHoooooo!',
    '!oooxoooooooooooooooowwwooGGGo!', // the striped ceiling on the sand
    '!oooxoooo*ooooooooooowwwooGGGo!',
    '!KKKKoooooooooooo*ooowawoooooo!',
    '!oooooo(ooooooo/ooooowwwooo+oo!', // the shore
    'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwww', // the sea
    'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwwwwwwwwwwwwwwwwwww',
    '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~', // the end of the shallows
  ],
};

/**
 * The range: twelve targets round the beach. Plain ones break to a shot; armoured ones (blade) only to the
 * Edge Blade, so those are where you have to go: on the big dune, in the nook behind CLIP's wall, on top of
 * the climbing wall, behind the truck.
 */
const RANGE_COURSE: RangeSpot[] = [
  { pos: { x: 36, y: 1.3, z: 27 } }, // by the board
  { pos: { x: 8, y: 2.9, z: 25 }, blade: true }, // on the big dune
  { pos: { x: 3, y: 1.3, z: 39 }, blade: true }, // in the nook: dash through CLIP's wall
  { pos: { x: 25, y: 6.4, z: 31 } }, // over the anchor in the dunes
  { pos: { x: 3, y: 1.3, z: 4 } }, // the west back corner, behind the hold
  { pos: { x: 45, y: 6.4, z: 29 } }, // over the inlet's first anchor
  { pos: { x: 45, y: 1.6, z: 36 } }, // under the striped ceiling over the inlet
  { pos: { x: 45, y: 6.4, z: 43 } }, // over the inlet's far anchor
  { pos: { x: 56, y: 7.2, z: 30 }, blade: true }, // on top of the climbing wall: climb it
  { pos: { x: 55, y: 2.2, z: 40 } }, // under the striped ceiling on the sand
  { pos: { x: 58, y: 1.3, z: 3 }, blade: true }, // behind Rivet's tow truck
  { pos: { x: 31, y: -0.4, z: 50 } }, // out in the shallows
];

/** The hold's inside (the walls' inner faces and the ceiling), round its middle: src/render/haulerInside.ts dresses it. */
export const HAULER_HOLD = {
  halfX: 7,
  halfZ: 9,
  ceiling: CEILING,
  bench: { x: -4, z: -2, top: 1 },
  ramp: { halfX: 5, depth: 2 }, // the open back
};

/** What's solid of the hold's and the camp's dressing, with this about it (src/game/dressing.ts). */
const dressed = (...parts: string[]) => ['base', ...parts].flatMap((k) => dressing(`home:${k}`));

const built = buildGridLevel(HAULER_SOURCE);
export const HAULER = {
  ...built,
  dressing: dressed(),
  range: RANGE_COURSE,
  // The hold's dressing: hull, portholes, the cab, the ramp (only to look at; nothing solid)
  // ...and round the beach, the sand going on and the sea (src/render/shore.ts)
  props: [...(built.props ?? []), { id: 'hold', pos: { x: 31, y: 0, z: 11 }, yaw: 0 }, { id: 'surround:62:46:58', pos: { x: 0, y: 0, z: 0 }, yaw: 0 }],
};

/** The light on the beach as the story goes on (src/game/home.ts). */
const LIGHTS: Record<Exclude<HomeLight, 'day'>, Partial<Theme>> = {
  // Late sun, low over the sea
  gold: { skyTop: '#4a6ac8', skyHorizon: '#ffd0a0', fog: '#f0c8a8', sun: { colour: '#ffc078', intensity: 2.7, from: [-22, 15, 26] }, ambient: { sky: '#c8c0e8', ground: '#a08060', intensity: 0.95 } },
  // Near the edge: a big moon, and the camp's own lights
  night: { skyTop: '#0a1030', skyHorizon: '#2a3a78', fog: '#1c2650', water: '#1a6a98', sun: { colour: '#a8c0ff', intensity: 1.25, from: [18, 26, 20] }, ambient: { sky: '#6a80d0', ground: '#3a3a58', intensity: 0.85 } },
  // The first morning
  dawn: { skyTop: '#5a9af0', skyHorizon: '#ffe0d0', fog: '#ffdcd0', sun: { colour: '#ffdcb0', intensity: 2.9, from: [20, 14, 24] }, ambient: { sky: '#e0d8ff', ground: '#c0a080', intensity: 1.0 } },
};

/** Where Pip can fit: all of them somewhere you can see it from without the Clip Dash. */
const HIDES = [
  { x: 3, y: 1, z: 3.2 }, // round the back, west
  { x: 3, y: 1, z: 29.4 }, // behind the dunes
  { x: 9, y: 1, z: 37.6 }, // by the nook's back wall
  { x: 3, y: 1, z: 45.4 }, // and past it, by the water
  { x: 50.6, y: 1.1, z: 5.6 }, // behind the truck
  { x: 59, y: 1, z: 20 }, // under the far bank
  { x: 38.8, y: 1, z: 31 }, // behind the boulders
  { x: 57, y: 7, z: 30 }, // on top of the climbing wall
  { x: 57.4, y: 1.4, z: 40 }, // under the striped ceiling
  { x: 31, y: 0.7, z: 52 }, // out in the shallows
  { x: 37.2, y: 1.4, z: 2.8 }, // in the hold, up by the parts
  { x: 45, y: 1, z: 47 }, // where the inlet meets the sea
];

/** Home, as it is after `done` (src/game/home.ts): who's there, what they've brought, what time it is. */
/** CULL, after: sat at the edge of the water, looking at it. */
export const CULL_SITS = { x: 40.6, z: 43.4 };
/** The Sketchbook, on its easel: where CULL can see the sea past it. */
export const BOOK_AT = { x: 37.6, z: 40.6, yaw: 0.5 };
/** Dot's card table, out from her stall. */
export const CARDS_AT = { x: 25.4, z: 32.6, yaw: 0.3 };
/** ...what of it's in your way: the table, the two crates, the sign's post. */
const CARDS_SOLID: Box[] = ([[0, 0, 0.62, 0.93], [0, 1.2, 0.27, 0.52], [0, -1.2, 0.27, 0.52], [-1.25, 0, 0.07, 2.9]] as const).map(([x, z, r, tall]) => {
  const c = Math.cos(CARDS_AT.yaw), n = Math.sin(CARDS_AT.yaw), at = { x: CARDS_AT.x + x * c + z * n, z: CARDS_AT.z - x * n + z * c };
  return { min: { x: at.x - r, y: 0, z: at.z - r }, max: { x: at.x + r, y: tall, z: at.z + r } };
});
export function haulerNow(done: readonly string[]): Level {
  const cull = done.includes('mission9');
  const light = homeLight(done), who = neighboursHome(done);
  return {
    ...HAULER,
    dressing: [...dressed(...who, ...(cull ? ['dawn'] : [])), ...CARDS_SOLID],
    theme: light === 'day' ? HAULER.theme : { ...HAULER.theme!, ...LIGHTS[light] },
    npcs: [...(HAULER.npcs ?? []), ...who.map((id) => { const { x, z, yaw } = NEIGHBOURS[id].at; return { id, pos: { x, y: id === 'mayor' ? 0.5 : 0, z }, yaw }; })],
    interacts: [...(HAULER.interacts ?? []), { id: 'radio', pos: { x: 24.36, y: 0, z: 12.6 }, yaw: 0 }, { id: 'seek', pos: { x: 37.6, y: 0, z: 23.2 }, yaw: Math.PI }, { id: 'cards', pos: { x: CARDS_AT.x, y: 0, z: CARDS_AT.z }, yaw: CARDS_AT.yaw }, ...(cull ? [{ id: 'cull', pos: { x: CULL_SITS.x, y: 0, z: CULL_SITS.z }, yaw: 0 }, { id: 'sketchbook', pos: { x: BOOK_AT.x, y: 0, z: BOOK_AT.z }, yaw: BOOK_AT.yaw }] : [])],
    props: [...(cull ? [{ id: 'little-cull', pos: { x: CULL_SITS.x, y: 0, z: CULL_SITS.z }, yaw: Math.PI }] : []), ...HAULER.props.filter((p) => p.id !== 'hold'), { id: `hold:${light}`, pos: { x: 31, y: 0, z: 11 }, yaw: 0 }, { id: `camp:${light}:${who.join('+')}`, pos: { x: 0, y: 0, z: 0 }, yaw: 0 }],
    home: { hides: HIDES, ball: { x: 29, y: 0.5, z: 28 }, bounds: { x0: 0.5, z0: 0.5, x1: 61.5, z1: 57 } },
  };
}
