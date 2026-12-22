// SUNKEN REEF, Tide's stage: the other of the first two. Not in the game any more; the tests swim in it. Read it bottom to top: you start on the beach at S.
// Beach -> a flooded hall (underwater: you jump higher and fall slower, which is how you get up to
// the ledge, or climb the coral) -> drop across platforms over a pit -> a corridor with a duct to
// slide under -> the shutter -> TIDE's pool, with a walkway round it and an island in the middle.
import { type GridLevelSource, buildGridLevel } from '../../src/game/gridLevel';

const floor = (top: number) => [{ kind: 'floor' as const, bottom: -3, top }];
const platform = (top: number) => [{ kind: 'platform' as const, bottom: top - 0.6, top }];
const WALL_TOP = 7;
const HALL_WATER = 5.5; // the flooded hall is underwater up to here

export const STAGE2_SOURCE: GridLevelSource = {
  name: 'SUNKEN REEF',
  theme: {
    skyTop: '#1f8fb0',
    skyHorizon: '#bff0e8',
    fog: '#a8e6dc',
    floor: '#d8c48a', // sand
    wall: '#2a7f86', // reef rock
    platform: '#ff7f50', // coral
    block: '#e07ab0', // pink coral
    water: '#1fa0c8',
  },
  cell: 2,
  killY: -14,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    '.': floor(0),
    '5': floor(4), // the high ledge
    '#': [{ kind: 'wall', bottom: -14, top: WALL_TOP }],
    ' ': [], // pit
    o: [{ kind: 'block', bottom: -3, top: 1.6 }], // coral clump
    '~': [...floor(0), { kind: 'water', bottom: 0, top: HALL_WATER }], // the flooded hall
    O: [{ kind: 'block', bottom: -3, top: 2.4 }, { kind: 'water', bottom: 2.4, top: HALL_WATER }], // coral pillar, under water
    a: platform(0.8),
    c: platform(2.4),
    e: platform(3.2),
    n: [...floor(0), { kind: 'wall', bottom: 3.6, top: WALL_TOP }], // corridor with a ceiling
    v: [...floor(0), { kind: 'block', bottom: 1, top: WALL_TOP }], // low duct: slide under it
    L: [...floor(0), { kind: 'wall', bottom: 4, top: WALL_TOP }], // doorway
    R: floor(0), // walkway round Tide's pool, and the island (level with the doorway)
    P: [...floor(-2.4), { kind: 'water', bottom: -2.4, top: -0.3 }], // Tide's pool
  },
  things: {
    S: { on: '.', spawn: true },
    C: { on: '.', checkpoint: true },
    D: { on: 'L', door: true },
    T: { on: 'P', boss: 'tide' },
    h: { on: '.', enemy: 'hopper' },
    j: { on: 'n', enemy: 'hopper' },
    u: { on: '~', enemy: 'hopper' },
    d: { on: '.', enemy: 'drone' },
    w: { on: '~', enemy: 'drone', height: 3 }, // drifting in the water
    q: { on: '5', enemy: 'drone' },
    p: { on: ' ', enemy: 'drone', height: 4.5 },
    k: { on: '.', pickup: 'small' },
    K: { on: '5', pickup: 'big' },
  },
  rows: [
    '##################', // TIDE's pool
    '#RRRRRRRRRRRRRRRR#',
    '#RPPPPPPPPPPPPPPR#',
    '#RPPPTPPPPPPPPPPR#',
    '#RPPPPPPPPPPPPPPR#',
    '#RPPPPPPRRPPPPPPR#',
    '#RPPPPPPRRPPPPPPR#',
    '#RPPPPPPPPPPPPPPR#',
    '#RPPPPPPPPPPPPPPR#',
    '#RPPPPPPPPPPPPPPR#',
    '#RRRRRRRRRRRRRRRR#',
    '########DD########', // the shutter
    '######..C...######',
    '######...k..######',
    '######nnnnnn######', // corridor
    '######nnjnnn######',
    '######vvvvvv######', // slide under
    '######nnnnjn######',
    '######......######',
    '##....C.......h.##', // landing
    '##..h...........##',
    '##              ##', // pit, high to low
    '##     aa       ##',
    '##           p  ##',
    '##        cc    ##',
    '##              ##',
    '##     ee       ##',
    '##555555555555K5##', // the high ledge
    '##5555q555555555##',
    '##55555555555555##',
    '##~~~~~~~~~~~~~~##', // the flooded hall
    '##~~O~~~~~~~~O~~##',
    '##~~~~~~w~~~~~~~##',
    '##~u~~~~~~~~~O~~##',
    '##~~~O~~~~~~~~u~##',
    '##~~~~~~~~~~~~~~##',
    '##~~~~~~~~~~~~~~##',
    '##..............##', // beach
    '##..o.......o...##',
    '##......d.......##',
    '##..h...........##',
    '##..........k...##',
    '##......S.......##',
    '##################',
  ],
};

export const STAGE2 = buildGridLevel(STAGE2_SOURCE);
