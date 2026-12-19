// MISSION 3: SURFACE TENSION (docs/story.md). A salvage dive, off the Hauler's beach. Read it bottom to
// top, in from the beach:
//  - Down into the shallows, and over the drop into the deep.
//  - The sunken harbour: a basin deeper than a jump, sea mines over it, a pier across it (a gap, and a jog
//    round a sunken patrol boat) or the east quay past its gun posts.
//  - The old sea wall, the defences the cores came from: through its breach, past its gun posts (still
//    firing), and up its tower for the core on top.
//  - The current: it runs west across the reef, hard, into a sinkhole, spikes at its bottom. Rocks to shelter
//    behind (there's no current in their lee), and a core on one of them, out in the middle.
//  - The vents: a chasm, spikes at its bottom, and vents in it that carry you up while they're on (a wave
//    runs across them) and let you sink while they're off; rock ledges to rest on.
//  - The deep reef: coral pillars, a high ledge, a sunken wreck.
//  - The tunnel through the reef ridge: a ceiling over you, dark, and a core at the end of a side passage.
//  - The drowned village, out of the tunnel: roofless cottages (lofts in them), a square, a gun up the church
//    tower.
//  - Across the trench on stepping-stones (spikes at the bottom: don't fall in), to FACE's dome: a tunnel
//    into the reef wall whose floor steps up out of the sea, a dry landing over the waterline, and dry steps
//    down the far side to the dome's door. It's pumped the dome dry: a hall of hex plates. Platforms in its corners,
//    four pylons on the floor to hide behind, and walls its pods latch onto.
// Seven shield cores lie about the reef ('core' things). Breaking them is optional: shoot one (CORE.hp hits)
// and it's in pieces; FACE's collectors swim in from the deep (the spawners) and take any you've left. Each
// one they take adds two panels to FACE's shell.
// Lines: MISSION3 in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { Level } from '../game/level';
import type { PodSite } from '../game/face';

/** The sea's surface, all the way out. */
export const SURFACE = -0.3;
/** The current: which way it runs, and how hard (m/s). You wade at about 6. */
export const CURRENT: Vec3 = { x: -4, y: 0, z: 0 };
/** How far behind a rock (downstream, in cells) its lee goes. */
const LEE = 2;
/** The sea wall's top, out of the water; the tower's, under it. */
export const SEA_WALL_TOP = 1.5;
export const TOWER_TOP = -1.5;
/** FACE's dome: its dry floor, and how tall its pylons are. */
export const DOME_FLOOR = -8;
export const PYLON = 5;
/** The dome's rows (the doorway's the last). */
export const DOME_ROWS = 15;
/** The trench and the sinkhole: their bottom, and how tall the spikes on it are. */
export const PIT_FLOOR = -13;
export const SPIKE = 1.2;
/** The tunnel into the dome: headroom over its floor. */
const HEAD = 4.5;
/** A cell of the tunnel: its floor, its roof, and the sea in it (`wet`: on the sea's side of the landing). */
const tunnel = (floor: number, wet = false): BlockSpec[] => [
  { kind: 'floor', bottom: floor - 2, top: floor },
  ...(wet ? [{ kind: 'water' as const, bottom: floor, top: SURFACE }] : []),
  { kind: 'wall', bottom: floor + HEAD, top: 6 },
];
/** The harbour: its basin's floor (the quays are the reef's height), and the sunken boat's deck rail. */
export const BASIN = -10;
const HULL = -5;
/** The vents: how fast they lift you, and their beat (on this long, every so often; a wave runs across them). */
export const VENT = { lift: 6.5, every: 3.6, on: 2.2 };
/** The drowned village: its cottages' walls (the roofs long gone), the lofts in them, the church tower. */
export const COTTAGE = -1.5;
const LOFT = -2.5;
export const STEEPLE = 5;
const sea = (floor: number, bottom = floor - 2): BlockSpec[] => [
  { kind: 'floor', bottom, top: floor },
  { kind: 'water', bottom: floor, top: SURFACE },
];

export const MISSION3_SOURCE: GridLevelSource = {
  name: 'SURFACE TENSION',
  theme: {
    skyTop: '#2a8ae8',
    skyHorizon: '#c8f0ff',
    fog: '#3aa8c0', // under the water, mostly
    floor: '#d8c088', // sand
    wall: '#3a5a6a', // reef rock
    platform: '#e86a8a', // coral
    block: '#e07050', // coral heads; the wreck
    water: '#2aa8c0',
    surfaces: { floor: 'sand', wall: 'rock' }, // sand underfoot, the reef's rock (not tiles)
  },
  cell: 2,
  killY: -16,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    '#': [{ kind: 'wall', bottom: -30, top: 6 }], // the reef's walls
    '.': [{ kind: 'floor', bottom: -3, top: 0 }], // the beach
    s: sea(-2), // the shallows
    r: sea(-6, PIT_FLOOR - 2), // the deep reef (solid down to the pits' bottoms: none goes under it from a vent or the basin)
    p: [{ kind: 'block', bottom: -8, top: -3, look: 'coral' }, { kind: 'water', bottom: -3, top: SURFACE }], // coral pillars
    P: [{ kind: 'block', bottom: -8, top: -1, look: 'coral' }, { kind: 'water', bottom: -1, top: SURFACE }], // the high ledge
    h: [...sea(-6), { kind: 'wall', bottom: -6, top: -2.5, look: 'rust' }], // the wreck's hull
    '~': [{ kind: 'floor', bottom: PIT_FLOOR - 2, top: PIT_FLOOR }, { kind: 'water', bottom: PIT_FLOOR, top: SURFACE }], // the trench: spikes at the bottom
    '=': [{ kind: 'platform', bottom: -6.6, top: -6, look: 'coral' }, { kind: 'water', bottom: -6, top: SURFACE }], // stepping-stones (coral tables)
    d: [{ kind: 'floor', bottom: -8, top: -6 }, { kind: 'wall', bottom: -2, top: 6 }], // the dome's doorway (dry)
    // The tunnel to it: dry at the bottom by the door, steps up to a landing over the waterline, and down
    // the far side into the sea (sea-side digits are wet)
    '0': tunnel(-6),
    '1': tunnel(-4.5),
    '2': tunnel(-3),
    '3': tunnel(-1.5),
    '^': tunnel(0),
    '7': tunnel(-1.2, true),
    '4': tunnel(-2.4, true),
    '5': tunnel(-3.6, true),
    '6': tunnel(-4.8, true),
    // FACE's dome, pumped dry: its floor, the corner platforms and the steps up to them, the landing inside
    // the doorway and the steps down from it, and its pylons
    f: [{ kind: 'floor', bottom: -10, top: DOME_FLOOR }],
    L: [{ kind: 'platform', bottom: -10, top: -5 }],
    l: [{ kind: 'platform', bottom: -10, top: -6.5 }],
    ':': [{ kind: 'platform', bottom: -10, top: -7 }],
    _: [{ kind: 'floor', bottom: -10, top: -6 }],
    Y: [{ kind: 'block', bottom: -10, top: DOME_FLOOR + PYLON }],
    W: [{ kind: 'wall', bottom: -8, top: SEA_WALL_TOP }], // the old sea wall
    B: [...sea(-6), { kind: 'block', bottom: -6, top: -4.8, look: 'rock' }], // rubble in its breach
    T: [{ kind: 'block', bottom: -8, top: TOWER_TOP, look: 'rock' }, { kind: 'water', bottom: TOWER_TOP, top: SURFACE }], // its tower
    q: sea(-6), // the current runs over these
    x: [{ kind: 'wall', bottom: -8, top: -2.5 }, { kind: 'water', bottom: -2.5, top: SURFACE }], // rocks in the current
    m: [...sea(-6), { kind: 'wall', bottom: -3, top: 6 }], // the tunnel: its roof
    // The back of the beach: a low bank of rock (and over it, unseen, the stage's edge); past it, more sand
    // and the Hauler (src/render/shore.ts)
    '!': [{ kind: 'wall', bottom: -3, top: 1.2 }, { kind: 'wall', bottom: 1.2, top: 8, unseen: true }],
    // The harbour: its quays, its basin (deeper than the reef), the pier over it, the sunken patrol boat
    ',': [{ kind: 'floor', bottom: BASIN - 2, top: -6, look: 'concrete' }, { kind: 'water', bottom: -6, top: SURFACE }],
    '%': sea(BASIN),
    ';': [...sea(BASIN), { kind: 'platform', bottom: -6.5, top: -6, look: 'planks' }],
    '|': [...sea(BASIN), { kind: 'wall', bottom: BASIN, top: HULL, look: 'rust' }],
    // The vents: down in a chasm like the trench (but no spikes where a vent is), and rock ledges in it
    '@': sea(PIT_FLOOR),
    '"': [{ kind: 'block', bottom: PIT_FLOOR - 2, top: -2, look: 'rock' }, { kind: 'water', bottom: -2, top: SURFACE }],
    // The drowned village: its lanes, its cottages' walls, their lofts, the church tower
    '<': [{ kind: 'floor', bottom: -8, top: -6, look: 'cobbles' }, { kind: 'water', bottom: -6, top: SURFACE }],
    '>': [{ kind: 'wall', bottom: -8, top: COTTAGE, look: 'cobbles' }, { kind: 'water', bottom: COTTAGE, top: SURFACE }],
    // (the loft first: what's put on it stands on it, not on the lane under it)
    '{': [{ kind: 'platform', bottom: LOFT - 0.5, top: LOFT, look: 'planks' }, { kind: 'floor', bottom: -8, top: -6, look: 'cobbles' }, { kind: 'water', bottom: -6, top: SURFACE }],
    '}': [{ kind: 'wall', bottom: -8, top: STEEPLE, look: 'cobbles' }],
  },
  things: {
    S: { on: '.', spawn: true },
    // The beach (src/render/shore.ts): palms, an umbrella, crabs, boulders, driftwood, the surf; past its back,
    // the sand going on and the Hauler, set down
    '(': { on: '.', prop: 'palm' },
    ')': { on: '.', prop: 'umbrella' },
    '*': { on: '.', prop: 'crabs' },
    '+': { on: '.', prop: 'boulders' },
    '-': { on: '.', prop: 'driftwood' },
    '/': { on: '.', prop: 'foam:26' },
    '&': { on: '!', prop: 'spit' },
    '$': { on: '!', prop: 'hauler-parked', yaw: Math.PI },
    '?': { on: '!', prop: 'boulders' },
    C: { on: 'r', checkpoint: true },
    M: { on: 'r', checkpoint: true },
    N: { on: 'r', checkpoint: true },
    // The shield cores
    a: { on: 's', core: true },
    b: { on: 'p', core: true },
    e: { on: 'P', core: true },
    g: { on: 'r', core: true }, // in the wreck
    c: { on: '=', core: true }, // out over the trench
    j: { on: 'T', core: true }, // on top of the sea wall's tower
    i: { on: 'x', core: true }, // on a rock out in the current
    z: { on: 'm', core: true }, // at the end of the tunnel's side passage
    E: { on: 'r', checkpoint: true },
    Z: { on: 'W', enemy: 'sentry' }, // the old defences' gun posts
    J: { on: 'm', enemy: 'hopper' },
    // FACE's collectors swim in from here
    o: { on: 'r', spawner: true, height: 2 },
    H: { on: 'r', enemy: 'hopper' },
    G: { on: 'r', enemy: 'drone', height: 3 },
    k: { on: 'r', pickup: 'small' },
    K: { on: 'r', pickup: 'big' },
    n: { on: 'r', note: 'faces' },
    D: { on: 'd', door: true },
    F: { on: 'f', boss: 'face' },
    // Story triggers
    v: { on: 's', trigger: 'reef' },
    u: { on: 'r', trigger: 'deep' },
    U: { on: 'r', trigger: 'seawall' },
    V: { on: 'r', trigger: 'current' },
    X: { on: 'r', trigger: 'tunnel' },
    w: { on: 'r', trigger: 'wreck' },
    t: { on: 'r', trigger: 'trench' },
    y: { on: 'r', trigger: 'dome' },
    // The harbour
    α: { on: ',', trigger: 'harbour' },
    β: { on: ',', checkpoint: true },
    γ: { on: '%', enemy: 'mine', height: 4 }, // sea mines, over the basin, level with the pier
    δ: { on: ',', enemy: 'sentry' }, // on the east quay
    ε: { on: '%', pickup: 'big' }, // in the sunken boat
    ζ: { on: ',', prop: 'drums' },
    η: { on: ',', pickup: 'small' },
    θ: { on: '%', enemy: 'drone', height: 6 },
    // The vents
    ι: { on: 'r', trigger: 'vents' },
    κ: { on: 'r', checkpoint: true },
    λ: { on: '"', enemy: 'drone', height: 1.5 },
    μ: { on: '"', enemy: 'hopper' },
    ν: { on: '"', pickup: 'small' },
    // The drowned village
    ξ: { on: '<', trigger: 'village' },
    π: { on: '<', checkpoint: true },
    ρ: { on: '<', enemy: 'hopper' },
    σ: { on: '<', enemy: 'splitter' },
    τ: { on: '}', enemy: 'sentry' }, // up the church tower, out of the water
    υ: { on: '<', enemy: 'drone', height: 4 },
    φ: { on: '{', pickup: 'small' },
    χ: { on: '{', pickup: 'big' },
    ψ: { on: '<', enemy: 'burrower' },
  },
  rows: [
    '###############',
    '###LLfffffLL###',
    '##LLLlffflLLL##',
    '#LLlfffffffflL#',
    '#Llffffffffffl#',
    '#fffYfffffYfff#',
    '#fffffffffffff#',
    '#ffffffFffffff#',
    '#fffffffffffff#',
    '#fffYfffffYfff#',
    '#Llffffffffffl#',
    '#LLlfffffffflL#',
    '##LLLl:::lLLL##',
    '###LL_____LL###',
    '######DDD######',
    '######000######',
    '######111######',
    '######222######',
    '######333######',
    '######^^^######',
    '######777######',
    '######444######',
    '######555######',
    '######666######',
    '#orrrryyyrrrro#',
    '#rrrrrrNrrrKrr#',
    '#rrrrrrrrrrrrr#',
    '#~~~~~~~~~~~~~#',
    '#~~~~===~~~~~~#',
    '#~~~~~~~~~~~~~#',
    '#~~~~===~~~=c~#',
    '#~~~~~~~~~~~~~#',
    '#rrrtttttttrrr#',
    '#rrrrrrrrrrrrr#',
    '#<<<<<<<<<<<<<#', // the drowned village: cottages (no roofs), lofts, the church tower (its gun still up top), the square
    '#>>>><<<<<>>>>#',
    '#>{{><}}}<>{{>#',
    '#>{φ<<}}}<<{{>#',
    '#>>>><}τ}<>>>>#',
    '#<ρ<<<<<<<<σ<<#',
    '#<<<ψ<<<<<<<ρ<#',
    '#>>>><<<<>>>>>#',
    '#>{{<<<υ<<{{{>#',
    '#>{χ><<<<>{φ{>#',
    '#>>>><<<<>>>>>#',
    '#<<<<<<π<<<<<<#',
    '#ξξξξξξξξξξξξξ#',
    '######<<#######',
    '######mm#######',
    '######mm#######',
    '##zmmmmmmmm####',
    '##mm#####mm####',
    '#########mm####',
    '#########mJ####',
    '#########mm####',
    '#rrrrrrrrrrrrr#',
    '#XXXXXXXXXXXXX#',
    '#rrrrrrMrrrGrr#',
    '#rrrrrrrrhhhhh#',
    '#rprrrrrrhrrgh#',
    '#rpPerrrrhrrrh#',
    '#rppprHrrhhrhh#',
    '#rrbpprrrwwwrr#',
    '#rrrrrrrrrrrro#',
    '#nrrrrCrrrrHkr#',
    '#rrrrrrrrrrrrr#',
    '#rr~~@@~~~@@rr#', // the vents: a chasm (spikes) with vents (bubbling up, on and off) and rock ledges
    '#~~~~@~~~~~@~~#',
    '#~@@~@~"ν~~@~~#',
    '#~@~~@@λ"~@@~~#',
    '#~@~~~~~~~@~~~#',
    '#""~~~@@@@@~~~#',
    '#""~~~@~~~~~@@#',
    '#~@~~~@~~~~~@"#',
    '#~@@@"μ~~~@@@λ#',
    '#~~~@""~~~@~~~#',
    '#rrr@~~~~~@rrr#',
    '#rrrrrκrrrrrrr#',
    '#ιιιιιιιιιιιιι#',
    '#rrrrrrrrrrrrr#',
    '#rrrrrrrrrrrrr#',
    '#~~qqqqqqqqqqq#',
    '#~~qqxxqqqxxqq#',
    '#~~qqqqqqqqqqq#',
    '#~~qqqqxiqqqqo#',
    '#~~qqqqqqqqqqq#',
    '#~~qxxqqqqqxxq#',
    '#~~qqqqqqqqqqq#',
    '#VVVVVVVVVVVVV#',
    '#rrrkrrErrrrrr#',
    '#rrrrrrrrrrrGr#',
    '#WWWWWBBBWWWWW#',
    '#WWZWWrrrWWWZW#',
    '#rrTjrrrrrrrrr#',
    '#rrTTrrrrrHrrr#',
    '#rrrrrrrrrrrrr#',
    '#UUUUUUUUUUUUU#',
    '#,,,,,,,,,,,,,#', // the harbour: its north quay
    '#,ζ,,,,,,,,ζ,,#',
    '#%%%;%%%%%%%,,#', // its basin (deep), a pier across it, the east quay
    '#%γ%;%%%%%%%,δ#',
    '#%%%;;;%|||%,,#', // a sunken patrol boat, open at the stern
    '#%%%%%;%|ε|%,,#',
    '#%γ%%%;%|%|γ,,#',
    '#%%%;;;%|%|%,,#',
    '#%%%;%%%|%|%,δ#',
    '#%%%;%%γ%%%%,,#',
    '#%γ%%%%%%%θ%,,#',
    '#%%%;%%%%%%%,,#', // its basin (deep), a pier across it, the east quay
    '#,,,;,,η,,,,,,#',
    '#ααααααβαααααα#', // the harbour: its south quay
    '#rrrrrrrrrrrrr#',
    '#uuuuuuuuuuuuu#',
    '#sssssssssssss#',
    '#sssssssssssss#',
    '#sssssssssssss#',
    '#vvvvvvvvvvvvv#',
    '#(...../.....(#', // the surf along the shoreline; palms at the ends
    '#..*.......-..#',
    '#......S......#',
    '#.+......)....#', // an umbrella
    '#(.....*.....+#',
    '#!?!!!&$!!!?!!#', // a low bank of rock; past it, the sand going on and the Hauler
  ],
};

/**
 * The spikes: along the bottom of the trench and the sinkhole (every '~' cell), a box per run of them in
 * a row. Touch them and it's as if you fell.
 */
export function spikeBeds(src: GridLevelSource): Box[] {
  const out: Box[] = [];
  const C = src.cell;
  src.rows.forEach((row, r) => {
    let from = -1;
    for (let c = 0; c <= row.length; c++) {
      const on = row[c] === '~';
      if (on && from < 0) from = c;
      if (!on && from >= 0) {
        out.push({ min: { x: from * C, y: PIT_FLOOR, z: r * C }, max: { x: c * C, y: PIT_FLOOR + SPIKE, z: (r + 1) * C } });
        from = -1;
      }
    }
  });
  return out;
}

/** Where the current runs: over every 'q' cell, but for the lee of a rock (the cells just downstream of one). */
function currents(src: GridLevelSource): { box: Box; push: Vec3 }[] {
  const out: { box: Box; push: Vec3 }[] = [];
  const rock = (ch: string | undefined) => ch === 'x' || src.things[ch ?? '']?.on === 'x';
  const dir = Math.sign(CURRENT.x); // which way along the row it runs
  src.rows.forEach((row, r) => {
    let from = -1;
    for (let c = 0; c <= row.length; c++) {
      const lee = Array.from({ length: LEE }, (_, k) => row[c - dir * (k + 1)]).some(rock);
      const on = c < row.length && row[c] === 'q' && !lee;
      if (on && from < 0) from = c;
      if (!on && from >= 0) {
        out.push({ box: { min: { x: from * src.cell, y: -6, z: r * src.cell }, max: { x: c * src.cell, y: SURFACE, z: (r + 1) * src.cell } }, push: { ...CURRENT } });
        from = -1;
      }
    }
  });
  return [...out, ...vents(src)];
}

/**
 * The vents ('@'): each lifts you up from the chasm's bottom to the surface while it's on; off, you sink. They
 * come on in a wave across the chasm (from the west, and from the south).
 */
export function vents(src: GridLevelSource): { box: Box; push: Vec3; pulse: { every: number; on: number; at: number } }[] {
  const out: { box: Box; push: Vec3; pulse: { every: number; on: number; at: number } }[] = [];
  const C = src.cell;
  src.rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] !== '@') continue;
      const at = (c * 0.32 + (src.rows.length - r) * 0.22) % VENT.every;
      out.push({ box: { min: { x: c * C, y: PIT_FLOOR, z: r * C }, max: { x: (c + 1) * C, y: SURFACE, z: (r + 1) * C } }, push: { x: 0, y: VENT.lift, z: 0 }, pulse: { every: VENT.every, on: VENT.on, at } });
    }
  });
  return out;
}

/** A face of the dome's walls or pylons turned to its hall: its middle (on the face, at the floor), which way it faces, the hall's floor in front of it. */
export interface DomeFace {
  x: number;
  z: number;
  normal: Vec3;
  /** The floor in front of it. */
  floor: number;
  pylon: boolean;
}

/** The faces of the dome's walls and pylons that look onto its hall (not the doorway's). */
export function domeFaces(src: GridLevelSource = MISSION3_SOURCE): DomeFace[] {
  const out: DomeFace[] = [];
  const C = src.cell;
  const inside = (r: number, c: number) => r >= 0 && r < DOME_ROWS - 1 && 'fLl:_F'.includes(src.rows[r]?.[c] ?? '#');
  for (let r = 0; r < DOME_ROWS; r++) {
    for (let c = 0; c < src.rows[r].length; c++) {
      const ch = src.rows[r][c];
      if (ch !== '#' && ch !== 'Y') continue;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!inside(r + dr, c + dc)) continue;
        const near = src.rows[r + dr][c + dc];
        const floor = src.terrain[src.things[near]?.on ?? near][0].top;
        out.push({ x: (c + 0.5 + dc * 0.5) * C, z: (r + 0.5 + dr * 0.5) * C, normal: { x: dc, y: 0, z: dr }, floor, pylon: ch === 'Y' });
      }
    }
  }
  return out;
}

/** The dome's cells you can stand in: where, and how high their tops are (floor, steps, platforms). */
export function domeCells(src: GridLevelSource = MISSION3_SOURCE): { r: number; c: number; top: number }[] {
  const out: { r: number; c: number; top: number }[] = [];
  for (let r = 0; r < DOME_ROWS - 1; r++) {
    for (let c = 0; c < src.rows[r].length; c++) {
      const ch = src.rows[r][c];
      if (!'fLl:_F'.includes(ch)) continue;
      out.push({ r, c, top: src.terrain[src.things[ch]?.on ?? ch][0].top });
    }
  }
  return out;
}

/**
 * Where FACE's pods can latch: the dome's walls (every face of one next to the hall, low and high), and
 * its pylons' sides. Each faces into the room.
 */
export function podSites(src: GridLevelSource): PodSite[] {
  const out: PodSite[] = [];
  const lift = 0.3; // stands off the face
  for (const f of domeFaces(src)) {
    const at = (y: number) => ({ x: f.x + f.normal.x * lift, y, z: f.z + f.normal.z * lift });
    const normal = { ...f.normal };
    if (f.pylon) {
      out.push({ pos: at(DOME_FLOOR + PYLON - 1.6), normal });
      continue;
    }
    out.push({ pos: at(Math.max(f.floor + 2.6, DOME_FLOOR + 3)), normal });
    // High up (the anchors go up here): every other one, along the walls
    if ((Math.floor(f.x / 2) + Math.floor(f.z / 2)) % 2 === 0) out.push({ pos: at(f.floor + 6.5), normal, high: true });
  }
  return out;
}

const BUILT = buildGridLevel(MISSION3_SOURCE);

export const MISSION3: Level = {
  ...BUILT,
  boss: BUILT.boss ? { ...BUILT.boss, sites: podSites(MISSION3_SOURCE) } : null,
  spikes: spikeBeds(MISSION3_SOURCE),
  currents: currents(MISSION3_SOURCE),
  // Kelp and bubbles on the reef, the current streaming, the vents bubbling; the sea out to the horizon round
  // it, and a rocky coast in it: crags along the walls, islands, headlands
  scenery: {
    seed: 3,
    wallsFrom: 99,
    skyline: false,
    mesas: false,
    birds: 6,
    dust: '#d8fff8',
    kelp: '#3a8a4a',
    reef: true,
    sea: { y: SURFACE, colour: '#2a98b8' },
    coast: { shore: MISSION3_SOURCE.rows.findIndex((r) => r.includes('/')) * MISSION3_SOURCE.cell },
  },
};
