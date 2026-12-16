// THE HAULER: the home base from Act 2 on (docs/story.md). Rivet's huge flying repair rig, set down on
// a beach by the sea (where Mission 3's sunken reef is). Inside: Rivet, Pip, the mission table, the trophy
// wall and the notes board, saved from the workshop. Out of the open back: a wide beach (Black Jared's food
// truck parked beside the hold) laid out as the range: dunes and a nook behind CLIP's wall to the west, open
// sand down the middle, and to the east a tidal inlet with the Ray Line's anchors and a striped ceiling over
// it, and the Gravity Boots' climbing wall past it. A bank of rock round the back and sides; the sea in
// front. Lines: HAULER in src/story/script.ts.
import { type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { RangeSpot } from '../game/range';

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
    j: { on: 'o', interact: 'jared' },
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
  rows: [
    '!!!!!!!!!!!#########!!!!!!!!!!!', // the cab, up front; a bank of rock round the beach
    '!oooooooooo#lW...Nl#oooooooooo!', // the trophy wall, the notes board
    '!oo(ooooooo#.......#oooooo(ooo!',
    '!oooooooooo#.r.....#oooooooooo!', // Rivet, at his bench
    '!oooooooooo#.b...m.#ootoooojoo!', // Rivet's bench, the mission table; Black Jared's truck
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
  { pos: { x: 58, y: 1.3, z: 3 }, blade: true }, // behind Black Jared's truck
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

const built = buildGridLevel(HAULER_SOURCE);
export const HAULER = {
  ...built,
  range: RANGE_COURSE,
  // The hold's dressing: hull, portholes, the cab, the ramp (only to look at; nothing solid)
  // ...and round the beach, the sand going on and the sea (src/render/shore.ts)
  props: [...(built.props ?? []), { id: 'hold', pos: { x: 31, y: 0, z: 11 }, yaw: 0 }, { id: 'surround:62:46:58', pos: { x: 0, y: 0, z: 0 }, yaw: 0 }],
};
