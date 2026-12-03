// THE HAULER: the home base from Act 2 on (docs/story.md). Rivet's huge flying repair rig, set down on
// a beach by the sea (where Mission 3's sunken reef is). Inside: Rivet, Pip, the mission table, the trophy
// wall and the notes board, saved from the workshop. Out of the open back: the sand, the sea, and Black
// Jared's food truck parked beside it. Lines: HAULER in src/story/script.ts.
import { type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { RangeSpot } from '../game/range';

const CEILING = 4.6;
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
    o: [{ kind: 'platform', bottom: -3, top: 0 }], // the beach
    g: [{ kind: 'wall', bottom: -3, top: 6, grip: true }], // Rivet's practice wall for the Gravity Boots
    G: [{ kind: 'platform', bottom: -3, top: 0 }, { kind: 'wall', bottom: 3.1, top: 3.6, grip: true }], // ...and a ceiling to hang from
    // One of CLIP's walls, for the Clip Dash (hidden until Mission 7's done: no trigger of its name fires)
    x: [{ kind: 'platform', bottom: -3, top: 0 }, { kind: 'wall', bottom: 0, top: 3.4, glitch: true, group: 'clipwallBeach' }],
    w: [{ kind: 'platform', bottom: -3, top: -1.4 }, { kind: 'water', bottom: -1.4, top: -0.3 }], // the shallows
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
    R: { on: 'o', interact: 'range' }, // the range's board
  },
  rows: [
    'ooo#########ooo', // the cab, up front
    'ooo#lW...Nl#ooo', // the trophy wall, the notes board
    'ooo#.......#ooo',
    'ooo#.r.....#ooo', // Rivet, at his bench
    'ooo#.b...m.#ooo', // Rivet's bench, the mission table
    'ooo#.......#ooo',
    'ooo#l..p..l#ooo', // Pip
    'ooo#.......#ooo',
    'ooo#...S...#ooo',
    'ooo#.......#ooo',
    'ooo##.....##ooo', // the open back
    'oooooooRooooooo', // the range's board, at the foot of the ramp
    'oooootoooojoooo', // Black Jared's truck
    'oxxxooooooooooo', // CLIP's wall, to dash through
    'oAooooGGGoooAgg', // a striped wall and ceiling, for the Gravity Boots
    'wwwwwwwwwwwwwww', // the sea
    'wwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwww',
  ],
};

/**
 * The range: ten targets around the beach's practice pieces. Plain ones break to a shot; armoured ones
 * (blade) only to the Edge Blade, so one's on top of the striped wall: climb it.
 */
const RANGE_COURSE: RangeSpot[] = [
  { pos: { x: 18, y: 1.3, z: 25 } }, // by the board (not behind it)
  { pos: { x: 9, y: 1.2, z: 23 }, blade: true },
  { pos: { x: 5, y: 1.3, z: 29.3 } }, // behind CLIP's wall: dash through it
  { pos: { x: 3, y: 6.4, z: 29 } }, // over the first anchor
  { pos: { x: 15, y: 2.4, z: 29.3 } }, // under the striped ceiling
  { pos: { x: 28, y: 7, z: 29 }, blade: true }, // on top of the striped wall: climb it
  { pos: { x: 25, y: 6.4, z: 29 } }, // over the second anchor
  { pos: { x: 21, y: -0.4, z: 33 } }, // out in the shallows
  { pos: { x: 1, y: 1.2, z: 23 }, blade: true },
  { pos: { x: 29, y: 1.2, z: 23 } },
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
  props: [...(built.props ?? []), { id: 'hold', pos: { x: 15, y: 0, z: 11 }, yaw: 0 }],
};
