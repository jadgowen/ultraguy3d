// PROLOGUE: THE UNFOLDING (docs/story.md). Downtown, the first game's opening street, the morning it got
// deeper. Read it bottom to top: you start outside Black Jared's QUIK MART and head north to Rivet's
// workshop. Crates to jump, the first of CULL's machines, a beam to slide under. (Black Jared himself
// you meet later, in Mission 2.) Then, past the cull line, everything behind you (the street, the buildings, the store) is
// deleted the moment you're not looking, and the street ahead has been eaten: a bridge that's only
// there while you look at it crosses the gap, to Rivet's: a garage cut into the end of the street, its
// door rolled up, its sign over it, the lights on inside. Lines and hints: src/story/script.ts.
// The street is furnished (src/render/downtown.ts): lampposts with banners, hydrants, bins, a newsbox, shop
// signs, a parked car you can climb on, the crates as shipping crates, the centre line, a crosswalk and a
// traffic light at the cull line, planters by Rivet's door.
import { type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { BlockSpec } from '../game/gridLevel';
import type { Level } from '../game/level';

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
    // Early: a low gold sun from the east, over the roofs, the street half in their long shadows
    sun: { colour: '#ffd6a0', intensity: 2.8, from: [30, 19, 12] },
    ambient: { sky: '#c4dcff', ground: '#6a5050', intensity: 1.0 },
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
    // A parked car: its bonnet (K) and, behind, its cabin (c), to climb on
    K: [...street(G), { kind: 'block', bottom: 0, top: 1.1, group: G }],
    c: [...street(G), { kind: 'block', bottom: 0, top: 1.1, group: G }, { kind: 'block', bottom: 1.1, top: 1.9, group: G }],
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
    // The street's furniture (src/render/downtown.ts): L/J lampposts (left/right pavement), Y hydrant, B bin,
    // N newsbox, F scaffold, k the car, x crates, m the centre line; north of the cull line, l/j lampposts,
    // H hydrant, p planters, z the crosswalk, T the traffic light, D a dumpster; shop signs D1-D4 as E/I/O/U
    L: { on: ';', prop: 'lamppost', yaw: Math.PI / 2 },
    J: { on: ';', prop: 'lamppost', yaw: -Math.PI / 2 },
    Y: { on: ';', prop: 'hydrant', yaw: -Math.PI / 2 },
    B: { on: ';', prop: 'bin', yaw: Math.PI / 2 },
    N: { on: ';', prop: 'newsbox', yaw: Math.PI / 2 },
    F: { on: ';', prop: 'scaffold' },
    k: { on: 'c', prop: 'car' },
    x: { on: 'X', prop: 'crate' },
    m: { on: ',', prop: 'dash' },
    E: { on: ';', prop: 'blade:DONUTS:#d8508a', yaw: Math.PI / 2 },
    I: { on: ';', prop: 'blade:BOOKS:#2a6a5a', yaw: -Math.PI / 2 },
    O: { on: ';', prop: 'blade:ARCADE:#5a3ac0', yaw: Math.PI / 2 },
    U: { on: ';', prop: 'blade:LAUNDRY:#2a7ac8', yaw: -Math.PI / 2 },
    l: { on: 's', prop: 'lamppost', yaw: Math.PI / 2 },
    j: { on: 's', prop: 'lamppost', yaw: -Math.PI / 2 },
    H: { on: 's', prop: 'hydrant', yaw: -Math.PI / 2 },
    p: { on: 's', prop: 'planter' },
    z: { on: '.', prop: 'zebra' },
    T: { on: 's', prop: 'signal', yaw: -Math.PI / 2 },
    D: { on: '.', prop: 'dumpster', yaw: Math.PI / 2 },
    M: { on: ',', prop: 'manhole' },
    Q: { on: ';', prop: 'cafe', yaw: Math.PI / 2 },
    P: { on: ';', prop: 'busstop', yaw: -Math.PI / 2 },
    R: { on: 'W', prop: 'gap' }, // the eaten street's edges, dressed (src/render/downtown.ts)
    A: { on: 'G', trigger: 'arrive' }, // through the garage door: the Prologue ends
  },
  rows: [
    '###########', // Rivet's workshop
    '####AAA####', // inside
    '####GgG####', // the garage door, open
    '##s88888s##',
    '##p.....p##', // planters by the door
    '##l.....j##',
    '##s.....s##',
    '##  WWW  ##', // the eaten street, and the bridge you have to watch
    '##  WWW  ##',
    '##  WRW  ##',
    '##  WWW  ##',
    '##  WWW  ##',
    '##s77777s##',
    '##s.....s##',
    '##l.....n##', // a developer note
    '##s.....s##',
    '##s66666s##', // the cull line
    '#Ds..C..H##', // an alley
    '#.s.....s##',
    '##szzzzzT##', // a crosswalk, and its light
    '%%;,,,,,;%%', // everything from here back gets culled
    '%%L,,m,,J%%',
    '%%E,,,,,;%%',
    '%%Q,,m,,U%%', // a café
    '%%;,h,d,Y%%',
    '%%;,,m,,P%%', // a bus stop
    '%%FVVVVVF%%', // slide under
    '%%;44444;%%',
    '%%L,,m,,J%%',
    '%%O,hM,,;%%',
    '%%N,,m,dI%%',
    '%%;33333;%%', // the first machines
    '%%;M,m,,B%%',
    '%%xxxxxxx%%', // crates: jump
    '%%;22222;%%',
    '%%L,,,,KJ%%', // a parked car
    '%%Y,,S,k;%%',
    '%%;,,q,,;%%', // QUIK MART, behind you
    '%%%%%%%%%%%',
  ],
};

export const PROLOGUE: Level = {
  ...buildGridLevel(PROLOGUE_SOURCE),
  // Shop and flat fronts up the street, wires and washing over it, the city round it, pigeons, morning dust
  scenery: { seed: 12, wallsFrom: 10, trim: '#e8d8c0', wireEvery: 8, birds: 12, mesas: false, dust: '#fff0d8' },
};
