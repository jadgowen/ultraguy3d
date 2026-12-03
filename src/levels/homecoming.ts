// THE END OF ACT 1 (docs/story.md): home from Mission 2, up the street to Rivet's workshop, at dusk. Read it
// bottom to top. The workshop isn't there: it's been cut cleanly out of the world (the 'workshop' group,
// deleted as the chapter starts, so only its outline is left over a hole). At the edge of the hole,
// Rivet's voice on the radio: he made it out, in the Hauler. The Hauler flies in over the rooftops and
// sets down in the hole where the workshop stood; its ramp comes down (the 'ramp' group, hidden until then),
// and walking aboard ends Act 1. Lines: HOMECOMING in src/story/script.ts.
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';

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
  },
  things: {
    S: { on: '.', spawn: true },
    C: { on: '.', checkpoint: true },
    t: { on: '.', prop: 'truck' },
    H: { on: 'i', prop: 'hauler' },
    n: { on: 's', note: 'backs' },
    a: { on: '.', trigger: 'look' },
    e: { on: '.', trigger: 'edge' },
    b: { on: 'i', trigger: 'board' },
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
    '##s.......s##',
    '##s...C...s##',
    '##s.......s##',
    '##s.......s##',
    '##s.......s##',
    '##saaaaaaas##', // you can see it from here
    '##s.......s##',
    '##s.......n##', // a developer note
    '##s.......s##',
    '##s.t.....s##', // Black Jared's truck
    '##s.......s##',
    '##s.......s##',
    '##s...S...s##',
    '##s.......s##',
    '#############',
  ],
};

export const HOMECOMING = buildGridLevel(HOMECOMING_SOURCE);
