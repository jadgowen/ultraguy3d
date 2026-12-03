// PROLOGUE: THE UNFOLDING (docs/story.md). Downtown, the first game's opening street, the morning it got
// deeper. Read it bottom to top: you start outside Black Jared's QUIK MART and head north to Rivet's
// workshop. Crates to jump, the first of CULL's machines, a beam to slide under. (Black Jared himself
// you meet later, in Mission 2.) Then, past the cull line, everything behind you (the street, the buildings, the store) is
// deleted the moment you're not looking, and the street ahead has been eaten: a bridge that's only
// there while you look at it crosses the gap, to Rivet's: a garage cut into the end of the street, its
// door rolled up, its sign over it, the lights on inside. Lines and hints: src/story/script.ts.
import { type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { BlockSpec } from '../game/gridLevel';

const BUILDING = 12;
/** How tall Rivet's garage door is. */
const GARAGE = 4;
const street = (group?: string): BlockSpec[] => [{ kind: 'floor', bottom: -3, top: 0, group }];
const sidewalk = (group?: string): BlockSpec[] => [{ kind: 'block', bottom: -3, top: 0, group }];
const building = (group?: string): BlockSpec[] => [{ kind: 'wall', bottom: -14, top: BUILDING, group }];
const G = 'street'; // the cull group: everything south of the cull line

export const PROLOGUE_SOURCE: GridLevelSource = {
  name: 'DOWNTOWN',
  theme: {
    skyTop: '#3a8ae8',
    skyHorizon: '#ffd8a8', // a fresh morning
    fog: '#e8d8c8',
    floor: '#4a4e5a', // asphalt
    wall: '#a85a48', // brick
    platform: '#f2b233',
    block: '#b8bcc4', // sidewalk
    water: '#2aa8c0',
  },
  cell: 2,
  killY: -14,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    // North of the cull line: stays
    '.': street(),
    s: sidewalk(),
    '#': building(),
    ' ': [], // the eaten street
    W: [{ kind: 'platform', bottom: -0.6, top: 0, watched: true }], // only there while you look at it
    G: [...street(), { kind: 'wall', bottom: GARAGE, top: BUILDING }], // Rivet's garage bay, under the building
    // South of the cull line: deleted when you're not looking
    ',': street(G),
    ';': sidewalk(G),
    '%': building(G),
    X: [{ kind: 'block', bottom: -3, top: 1, group: G }], // crates
    V: [...street(G), { kind: 'platform', bottom: 1, top: 3, group: G }], // a scaffold beam to slide under
  },
  things: {
    S: { on: ',', spawn: true },
    C: { on: '.', checkpoint: true },
    h: { on: ',', enemy: 'hopper' },
    d: { on: ',', enemy: 'drone' },
    q: { on: ',', prop: 'quikmart' }, // its front faces up the street
    n: { on: 's', note: 'fronts' },
    // Story triggers (src/story/script.ts)
    '2': { on: ',', trigger: 'jump' },
    '3': { on: ',', trigger: 'shoot' },
    '4': { on: ',', trigger: 'slide' },
    '6': { on: '.', trigger: 'cull' },
    '7': { on: '.', trigger: 'bridge' },
    '8': { on: '.', trigger: 'workshop' },
    g: { on: 'G', prop: 'garage' }, // its door, sign and lights
    A: { on: 'G', trigger: 'arrive' }, // through the garage door: the Prologue ends
  },
  rows: [
    '###########', // Rivet's workshop
    '####AAA####', // inside
    '####GgG####', // the garage door, open
    '##s88888s##',
    '##s.....s##',
    '##s.....s##',
    '##s.....s##',
    '##  WWW  ##', // the eaten street, and the bridge you have to watch
    '##  WWW  ##',
    '##  WWW  ##',
    '##  WWW  ##',
    '##  WWW  ##',
    '##s77777s##',
    '##s.....s##',
    '##s.....n##', // a developer note
    '##s.....s##',
    '##s66666s##', // the cull line
    '#.s..C..s##', // an alley
    '#.s.....s##',
    '##s.....s##',
    '%%;,,,,,;%%', // everything from here back gets culled
    '%%;,,,,,;%%',
    '%%;,,,,,;%%',
    '%%;,,,,,;%%',
    '%%;,h,d,;%%',
    '%%;,,,,,;%%',
    '%%;VVVVV;%%', // slide under
    '%%;44444;%%',
    '%%;,,,,,;%%',
    '%%;,h,,,;%%',
    '%%;,,,d,;%%',
    '%%;33333;%%', // the first machines
    '%%;,,,,,;%%',
    '%%XXXXXXX%%', // crates: jump
    '%%;22222;%%',
    '%%;,,,,,;%%',
    '%%;,,S,,;%%',
    '%%;,,q,,;%%', // QUIK MART, behind you
    '%%%%%%%%%%%',
  ],
};

export const PROLOGUE = buildGridLevel(PROLOGUE_SOURCE);
