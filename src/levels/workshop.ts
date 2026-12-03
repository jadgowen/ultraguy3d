// RIVET'S WORKSHOP: the home base (docs/story.md). Walk around between missions: talk to Rivet and Pip,
// check the mission table, the trophy wall and the notes board (the Creator's developer notes you've
// found). Lines: HUB in src/story/script.ts.
import { type GridLevelSource, buildGridLevel } from '../game/gridLevel';

const CEILING = 5.5;
const room = [
  { kind: 'floor' as const, bottom: -1, top: 0 },
  { kind: 'wall' as const, bottom: CEILING, top: CEILING + 0.5 },
];

export const WORKSHOP_SOURCE: GridLevelSource = {
  name: "RIVET'S WORKSHOP",
  theme: {
    skyTop: '#1a2440',
    skyHorizon: '#3a2a30',
    fog: '#2a2028',
    floor: '#767a80', // sealed concrete
    wall: '#4a7a78', // teal, Rivet's colour
    platform: '#f2b233',
    block: '#58606a', // steel workbenches
    water: '#2aa8c0',
  },
  cell: 2,
  killY: -10,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    '.': room,
    '#': [{ kind: 'wall', bottom: -1, top: CEILING + 0.5 }],
    B: [{ kind: 'block', bottom: -1, top: 1.0 }, room[1]], // a workbench (things on it sit on top)
  },
  things: {
    S: { on: '.', spawn: true },
    r: { on: '.', npc: 'rivet', yaw: Math.PI }, // facing you as you come in
    p: { on: '.', npc: 'pip', yaw: Math.PI },
    m: { on: 'B', interact: 'table' },
    w: { on: '.', interact: 'wall' },
    o: { on: '.', interact: 'notes' },
    l: { on: '.', prop: 'lamp' },
  },
  rows: [
    '#########',
    '#lw...ol#', // the trophy wall, the notes board
    '#.......#',
    '#.r.....#', // Rivet, at his bench
    '#.B...m.#', // the mission table
    '#.......#',
    '#l..p..l#', // Pip
    '#.......#',
    '#...S...#',
    '#########', // the garage door, shut
  ],
};

/** The room's inside (the walls' inner faces and the ceiling), round its middle: src/render/shop.ts dresses it. */
export const WORKSHOP_ROOM = { halfX: 7, halfZ: 8, ceiling: CEILING, bench: { x: -4, z: -1, top: 1 } };

const built = buildGridLevel(WORKSHOP_SOURCE);
export const WORKSHOP = {
  ...built,
  // The shop's dressing: walls, windows, ceiling, racks, the maintenance bay (only to look at; nothing solid)
  props: [...(built.props ?? []), { id: 'shop', pos: { x: 9, y: 0, z: 10 }, yaw: 0 }],
};
