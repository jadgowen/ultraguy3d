// THE HAULER: the home base from Act 2 on (docs/story.md). Rivet's huge walking repair rig, knelt down on
// a beach by the sea (where Mission 3's sunken reef is). Inside: Rivet, Pip, the mission table, the trophy
// wall and the notes board, saved from the workshop. Out of the open back: the sand, the sea, and Black
// Jared's food truck parked beside it. Lines: HAULER in src/story/script.ts.
import { type GridLevelSource, buildGridLevel } from '../game/gridLevel';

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
    'ooooooooooooooo',
    'oooootoooojoooo', // Black Jared's truck
    'oxxxooooooooooo', // CLIP's wall, to dash through
    'oAooooGGGoooAgg', // a striped wall and ceiling, for the Gravity Boots
    'wwwwwwwwwwwwwww', // the sea
    'wwwwwwwwwwwwwww',
    'wwwwwwwwwwwwwww',
  ],
};

export const HAULER = buildGridLevel(HAULER_SOURCE);
