// THE END OF ACT 1 (docs/story.md): home from Mission 2, up the street to Rivet's workshop, at dusk. Read it
// bottom to top. The workshop isn't there: it's been cut cleanly out of the world (the 'workshop' group,
// deleted as the chapter starts, so only its outline is left over a hole). At the edge of the hole,
// Rivet's voice on the radio: he made it out, in the Hauler. The Hauler flies in over the rooftops and
// sets down in the hole where the workshop stood; its ramp comes down (the 'ramp' group, hidden until then),
// and walking aboard ends Act 1. Lines: HOMECOMING in src/story/script.ts.
// Dusk on the street (the Prologue's, further up): the sun going down behind where the workshop was, lit
// windows, the lamps on, a parked car, shop signs, wires; at the edge, the clean cut CULL left and what's
// left of the workshop on the street (src/render/downtown.ts).
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { Level } from '../game/level';

/** What CULL cut out: the workshop's walls and floor. */
export const WORKSHOP_GROUP = 'workshop';
/** The Hauler's ramp and floor: there once it's knelt down. */
export const RAMP_GROUP = 'ramp';

const street: BlockSpec[] = [{ kind: 'floor', bottom: -3, top: 0 }];
const sidewalk: BlockSpec[] = [{ kind: 'block', bottom: -3, top: 0 }];

export const HOMECOMING_SOURCE: GridLevelSource = {
  name: 'HOME',
  theme: {
    skyTop: '#2a1a4a',
    skyHorizon: '#ff8a5a', // dusk
    fog: '#a86a6a',
    floor: '#3a3e4a',
    wall: '#8a4a40',
    platform: '#5a8a88', // the Hauler's ramp: Rivet's teal
    block: '#9a9ca4',
    water: '#2aa8c0',
    // The sun going down behind the hole, low and red; the sky's light violet
    sun: { colour: '#ff9058', intensity: 2.0, from: [-8, 9, -30] },
    ambient: { sky: '#9080c8', ground: '#4a3040', intensity: 0.85 },
  },
  cell: 2,
  killY: -14,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    ' ': [],
    '.': street,
    s: sidewalk,
    '#': [{ kind: 'wall', bottom: -14, top: 12 }],
    // The workshop, as it was: cut out as you arrive
    '%': [{ kind: 'wall', bottom: -1, top: 6, group: WORKSHOP_GROUP }],
    _: [{ kind: 'floor', bottom: -1, top: 0, group: WORKSHOP_GROUP }],
    // The Hauler's ramp and its floor
    R: [{ kind: 'platform', bottom: -0.4, top: 0, group: RAMP_GROUP }],
    i: [{ kind: 'platform', bottom: -0.4, top: 0, group: RAMP_GROUP }],
    // A parked car: its bonnet (K) and its cabin (c), to climb on
    K: [...street, { kind: 'block', bottom: 0, top: 1.1 }],
    c: [...street, { kind: 'block', bottom: 0, top: 1.1 }, { kind: 'block', bottom: 1.1, top: 1.9 }],
  },
  things: {
    S: { on: '.', spawn: true },
    C: { on: '.', checkpoint: true },
    t: { on: '.', prop: 'truck-lit' }, // its lights left on
    H: { on: 'i', prop: 'hauler' },
    n: { on: 's', note: 'backs' },
    a: { on: '.', trigger: 'look' },
    e: { on: '.', trigger: 'edge' },
    b: { on: 'i', trigger: 'board' },
    // The street's furniture (src/render/downtown.ts)
    X: { on: '.', prop: 'cut' },
    l: { on: 's', prop: 'lamppost-lit', yaw: Math.PI / 2 },
    j: { on: 's', prop: 'lamppost-lit', yaw: -Math.PI / 2 },
    m: { on: '.', prop: 'dash' },
    k: { on: 'c', prop: 'car' },
    Y: { on: 's', prop: 'hydrant', yaw: Math.PI / 2 },
    B: { on: 's', prop: 'bin', yaw: -Math.PI / 2 },
    N: { on: 's', prop: 'newsbox', yaw: -Math.PI / 2 },
    M: { on: '.', prop: 'manhole' },
    E: { on: 's', prop: 'blade:PIZZA:#d8402e', yaw: Math.PI / 2 },
    I: { on: 's', prop: 'blade:TAILOR:#5a3ac0', yaw: -Math.PI / 2 },
    O: { on: 's', prop: 'blade:HARDWARE:#2a6a5a', yaw: Math.PI / 2 },
    U: { on: 's', prop: 'blade:CINEMA:#c8862a', yaw: -Math.PI / 2 },
    p: { on: 's', prop: 'planter' },
  },
  rows: [
    '##%%%%%%%%%##', // where the workshop was
    '##%__iii__%##', // the Hauler sets down here, facing away from you
    '##%__iii__%##',
    '##%__iHi__%##',
    '##%__bbb__%##', // aboard: the end of Act 1
    '##%__iii__%##',
    '##%__RRR__%##', // its ramp
    '##%%%RRR%%%##', // the garage door
    '##seeeeeees##', // the edge
    '##p...X...p##', // the cut, and what's left on the street
    '##s...C...s##',
    '##l...m...j##',
    '##E......Ks##', // a parked car
    '##s...m..kI##',
    '##saaaaaaas##', // you can see it from here
    '##l...m...j##',
    '##s.......n##', // a developer note
    '##O...m...B##',
    '##s.t.....s##', // Rivet's tow truck
    '##Y...m.M.U##',
    '##l.......j##',
    '##s...S...N##',
    '##s.......s##',
    '#############',
  ],
};

const built = buildGridLevel(HOMECOMING_SOURCE);
export const HOMECOMING: Level = {
  ...built,
  // DOT, at the edge, and the last of the street, looking at it (src/render/camp.ts)
  npcs: [{ id: 'dot', pos: { x: 7.2, y: 0, z: 20.6 }, yaw: -0.5 }],
  props: [...(built.props ?? []), ...([[17.4, 19.6, 0.35], [5, 27.4, -1.3], [21, 32.6, 1.4], [5.2, 38.6, -2.2], [20.8, 43.4, 2.4]] as const).map(([x, z, yaw], i) => ({ id: `watcher:${i + 1}`, pos: { x, y: 0, z }, yaw }))],
  // Fronts with their windows lit, wires and washing, the city round it, a few birds going home, warm dust
  scenery: { seed: 21, wallsFrom: 10, trim: '#d8c0a8', wireEvery: 8, birds: 6, mesas: false, dust: '#ffb880', litWindows: 0.45 },
};
