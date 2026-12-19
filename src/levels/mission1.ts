// MISSION 1: SPRING LOADED (docs/story.md). Downtown's rooftops, a chase. Read it bottom to top: you
// start on roof 1; VERTEX waits on the roof ahead and bounces on as you come (its marks, vertex0-6).
// Each time you reach a new roof, the one before last is deleted when you're not looking (so a
// checkpoint sits at the start of each). The way:
//  - Roof 1, a jump, roof 2 (air conditioners for cover).
//  - The roof garden: hedges in rows (a maze to weave, cover from the drones), hoppers among them.
//  - The girders: a building going up, just its steel. Beams a step wide, a turn, a gap to jump along a
//    beam, a hopper and a drone on them. Then planks you have to watch, onto roof 3.
//  - Roof 3: a billboard across it (slide under).
//  - The skybridge, roof 3's building to the tall one's: a walkway between steel rails, on columns down to
//    the street, drones either side, and a span missing in the middle to jump.
//  - The tall roof: a wall up to its upper deck, and steps up it at one end; then a leap off the top,
//    across a gap and down onto roof 4.
//  - Roof 4, and the sign roof: the steel of an old rooftop sign standing in rows across it (cover,
//    and a slalom), the last of the machines; more planks, and the water tower: VERTEX drops in from the top and the fight starts. The tower's
//    a big one (its floor 24 m across, a ledge round it with crates to climb on), room for VERTEX to ricochet
//    along the floor and spring off the walls. The floor stays all fight.
// Lines: MISSION1 in src/story/script.ts. The chase's beats: CHASE, below (main.ts runs them).
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { Level } from '../game/level';

const TOWER = 16;
/** The roof garden's hedges: a jump clears them. */
export const HEDGE = 1;
/** The skybridge's rails. */
const RAIL = 1.1;
/** The sign roof's steel: too tall to jump. */
export const SIGN = 3.4;
/** The tall roof's upper deck, and each step up to it. */
export const TALL_TOP = 4.8;
const STEP = 1.2;
const roof = (group?: string): BlockSpec[] => [{ kind: 'floor', bottom: -20, top: 0, group, look: 'gravel' }];
/** An air-conditioning unit: cover, and a step up (drawn as a prop: DRESSED). */
const ac = (group: string): BlockSpec[] => [...roof(group), { kind: 'block', bottom: 0, top: 1.2, group, unseen: true }];

export const MISSION1_SOURCE: GridLevelSource = {
  name: 'SPRING LOADED',
  theme: {
    skyTop: '#2a7ae0',
    skyHorizon: '#ffe0b0',
    fog: '#e8dcc8',
    floor: '#6a6e78', // tar and gravel
    wall: '#8a5a40', // the tower's old planks
    platform: '#f2b233',
    block: '#a8b0bc', // air conditioners, crates
    water: '#2aa8c0',
  },
  cell: 2,
  killY: -18,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    ' ': [], // the street, far below
    '1': roof('roof1'),
    '2': roof('roof2'),
    '3': roof('roof3'),
    '4': roof('roof4'),
    '.': roof(), // the tower's roof: stays
    m: ac('roof2'),
    o: ac('roof3'),
    u: ac('roof4'),
    v: [...roof('roof3'), { kind: 'platform', bottom: 1, top: 3, group: 'roof3', unseen: true }], // a billboard: slide under
    '=': [{ kind: 'platform', bottom: -0.5, top: 0, group: 'girders', look: 'girder' }], // the girders: steel, a step wide
    L: roof('tall'),
    '(': [{ kind: 'floor', bottom: -20, top: STEP, group: 'tall', look: 'gravel' }], // steps up to the upper deck
    ')': [{ kind: 'floor', bottom: -20, top: STEP * 2, group: 'tall', look: 'gravel' }],
    '{': [{ kind: 'floor', bottom: -20, top: STEP * 3, group: 'tall', look: 'gravel' }],
    '}': [{ kind: 'floor', bottom: -20, top: TALL_TOP, group: 'tall', look: 'gravel' }], // the upper deck
    W: [{ kind: 'platform', bottom: -0.5, top: 0, watched: true, look: 'planks' }], // planks you have to watch
    // The roof garden: paving, and hedges a jump high
    p: [{ kind: 'floor', bottom: -20, top: 0, group: 'garden', look: 'paving' }],
    B: [{ kind: 'floor', bottom: -20, top: 0, group: 'garden', look: 'paving' }, { kind: 'block', bottom: 0, top: HEDGE, group: 'garden', look: 'leaves' }],
    // The skybridge: its walkway, and its rails
    l: [{ kind: 'floor', bottom: -1.2, top: 0, group: 'bridge', look: 'concrete' }],
    '|': [{ kind: 'floor', bottom: -1.2, top: 0, group: 'bridge', look: 'concrete' }, { kind: 'block', bottom: 0, top: RAIL, group: 'bridge', look: 'girder' }],
    // The sign roof: the old sign's steel, standing too tall to hop
    e: roof('neon'),
    P: [...roof('neon'), { kind: 'block', bottom: 0, top: SIGN, group: 'neon', unseen: true }], // (drawn as the sign's legs: DRESSING)
    // The water tower
    '#': [{ kind: 'wall', bottom: -20, top: TOWER, look: 'planks' }],
    d: [...roof(), { kind: 'wall', bottom: 4, top: TOWER, look: 'planks' }], // its doorway
    R: roof(), // the ledge round the inside
    '[': [...roof(), { kind: 'block', bottom: 0, top: 1.4 }], // crates on the ledge
    ']': [...roof(), { kind: 'block', bottom: 0, top: 2.8 }],
    F: roof(), // the tower floor
  },
  things: {
    S: { on: '1', spawn: true },
    N: { on: '2', checkpoint: true },
    M: { on: '3', checkpoint: true },
    T: { on: '4', checkpoint: true },
    C: { on: '.', checkpoint: true },
    x: { on: '1', enemy: 'hopper' },
    H: { on: '2', enemy: 'hopper' },
    G: { on: '2', enemy: 'drone' },
    J: { on: '3', enemy: 'hopper' },
    I: { on: '3', enemy: 'drone' },
    Y: { on: '4', enemy: 'hopper' },
    Z: { on: '4', enemy: 'drone' },
    k: { on: '3', pickup: 'small' },
    K: { on: '.', pickup: 'big' },
    n: { on: '4', note: 'points' },
    D: { on: 'd', door: true },
    V: { on: 'F', boss: 'vertex' },
    // The girders, and the tall roof
    i: { on: '=', enemy: 'drone' },
    h: { on: '=', enemy: 'hopper' },
    E: { on: '=', checkpoint: true },
    X: { on: 'L', enemy: 'hopper' },
    O: { on: '}', enemy: 'drone' },
    j: { on: 'L', pickup: 'small' },
    Q: { on: 'L', checkpoint: true },
    // The roof garden
    '-': { on: 'p', trigger: 'garden' },
    '+': { on: 'p', checkpoint: true },
    A: { on: 'p', enemy: 'hopper' },
    z: { on: 'p', enemy: 'drone' },
    $: { on: 'p', pickup: 'small' },
    // The skybridge
    t: { on: 'l', trigger: 'bridge' },
    '<': { on: 'l', checkpoint: true },
    '>': { on: 'l', enemy: 'drone' },
    '^': { on: 'l', enemy: 'hopper' },
    // The sign roof
    q: { on: 'e', trigger: 'neon' },
    U: { on: 'e', checkpoint: true },
    y: { on: 'e', enemy: 'hopper' },
    w: { on: 'e', enemy: 'drone' },
    '~': { on: 'e', pickup: 'small' },
    // Where VERTEX waits, roof by roof
    '5': { on: '1', prop: 'vertex0' },
    '6': { on: '2', prop: 'vertex1' },
    '0': { on: 'p', prop: 'vertex2' },
    '!': { on: '=', prop: 'vertex3' },
    '7': { on: '3', prop: 'vertex4' },
    '&': { on: 'l', prop: 'vertex5' },
    '@': { on: '}', prop: 'vertex6' },
    '8': { on: '4', prop: 'vertex7' },
    '%': { on: 'e', prop: 'vertex8' },
    '9': { on: '.', prop: 'vertex9' },
    // Story triggers: reaching each roof
    a: { on: '1', trigger: 'hop1' },
    b: { on: '2', trigger: 'roof2' },
    r: { on: '=', trigger: 'girders' },
    c: { on: '3', trigger: 'roof3' },
    s: { on: 'L', trigger: 'tall' },
    f: { on: '4', trigger: 'roof4' },
    g: { on: '.', trigger: 'tower' },
  },
  rows: [
    '  ################ ',
    '  #][RRRRRRRRRR[]# ',
    '  #[FFFFFFFFFFFF[# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #]FFFFFFFFFFFF]# ',
    '  #RFFFFFVFFFFFFR# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #]FFFFFFFFFFFF]# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #RFFFFFFFFFFFFR# ',
    '  #[FFFFFFFFFFFF[# ',
    '  #][RRRRRRRRRR[]# ',
    '  #######DD####### ',
    '    ...........    ',
    '    ...C...K...    ',
    '    ....9......    ',
    '    ...........    ',
    '    ggggggggggg    ',
    '        WWW        ',
    '        WWW        ',
    '    eeeee%eeeee    ',
    '    eewee~eeyee    ',
    '    PPePPePPePP    ',
    '    eeyeeeeeeee    ',
    '    eePePPPePee    ',
    '    eeeeeeeewee    ',
    '    eeeeeUeeeee    ',
    '    qqqqqqqqqqq    ',
    '                   ',
    '    444484444u4    ',
    '    4u44444n444    ',
    '    444Z444Y444    ',
    '    4444444444u    ',
    '    44Y44444444    ',
    '    44444T44444    ',
    '    fffffffffff    ',
    '                   ',
    '                   ',
    '    }}}}}}}}}}}    ',
    '    }}}}}@}}}}}    ',
    '    }}}O}}}}}}}    ',
    '    LLLLLLL{{{L    ',
    '    LLLXLLL)))L    ',
    '    LLLLLLL(((L    ',
    '    LLLkLLLLLLL    ',
    '    LLLLLQLLLLL    ',
    '    sssssssssss    ',
    '       |lll|       ',
    '       |l&l|       ',
    '       |l>l|       ',
    '       |lll|       ',
    '                   ',
    '       |lll|       ',
    '       |l^l|       ',
    '       |lll|       ',
    '       |l>l|       ',
    '       |l<l|       ',
    '       ttttt       ',
    '    33337333333    ',
    '    3o3333333o3    ',
    '    vvvvvvvvvvv    ',
    '    333J33I3333    ',
    '    3333k333333    ',
    '    33333M33333    ',
    '    ccccccccccc    ',
    '        WWW        ',
    '        WWW        ',
    '        WWW        ',
    '        ===        ',
    '        =i=        ',
    '        =          ',
    '        =          ',
    '        ==h===     ',
    '                   ',
    '             =     ',
    '             =     ',
    '         == ===    ',
    '         =         ',
    '         !         ',
    '         =         ',
    '       =====       ',
    '       ==E==       ',
    '       rrrrr       ',
    '                   ',
    '    ppppp0ppppp    ',
    '    pBBBppBBBpp    ',
    '    ppAppppppzp    ',
    '    ppBBBpBB$Bp    ',
    '    pAppppppzpp    ',
    '    BBpBBBBBpBB    ',
    '    ppppp+ppppp    ',
    '    -----------    ',
    '                   ',
    '    22226222222    ',
    '    2m222222m22    ',
    '    222G22H2222    ',
    '    22H22222G22    ',
    '    2222m222222    ',
    '    22222N22222    ',
    '    bbbbbbbbbbb    ',
    '                   ',
    '    11115111111    ',
    '    11111111111    ',
    '    aaaaaaaaaaa    ',
    '    111x1111111    ',
    '    11111111111    ',
    '    11111S11111    ',
    '    11111111111    ',
  ],
};

/** The water tower, from its walls on the map: inside faces (x0..x1, z0..z1), its top, its doorway. */
export const TOWER_HALL = (() => {
  const { rows, cell } = MISSION1_SOURCE;
  const walls: { r: number; c: number }[] = [];
  rows.forEach((row, r) => [...row].forEach((ch, c) => (ch === '#' || ch === 'D') && walls.push({ r, c })));
  const r0 = Math.min(...walls.map((w) => w.r)), r1 = Math.max(...walls.map((w) => w.r));
  const c0 = Math.min(...walls.map((w) => w.c)), c1 = Math.max(...walls.map((w) => w.c));
  const door = walls.filter((w) => rows[w.r][w.c] === 'D');
  return {
    x0: (c0 + 1) * cell, x1: c1 * cell, z0: (r0 + 1) * cell, z1: r1 * cell,
    /** Outside faces. */
    outer: { x0: c0 * cell, x1: (c1 + 1) * cell, z0: r0 * cell, z1: (r1 + 1) * cell },
    top: TOWER,
    door: { x0: Math.min(...door.map((d) => d.c)) * cell, x1: (Math.max(...door.map((d) => d.c)) + 1) * cell, top: 4 },
  };
})();

/**
 * The chase, by story trigger: where VERTEX bounces on to (a mark; null: up and into its tower), and the
 * roof that's deleted once you're not looking (the one before last).
 */
export const CHASE: Record<string, [string | null, string | null]> = {
  hop1: ['vertex1', null],
  roof2: ['vertex2', 'roof1'],
  garden: ['vertex3', 'roof2'],
  girders: ['vertex4', 'garden'],
  roof3: ['vertex5', 'girders'],
  bridge: ['vertex6', 'roof3'],
  tall: ['vertex7', 'bridge'],
  roof4: ['vertex8', 'tall'],
  neon: ['vertex9', 'roof4'],
  tower: [null, 'neon'],
};

const built = buildGridLevel(MISSION1_SOURCE);
/** The roofs' things drawn as props: the air conditioners on their blocks, the billboard across roof 3, and
 *  clutter by the roofs' edges (vents, dishes, aerials, hatches: not solid, kept off the way). */
const at = (r: number, c: number, y = 0) => ({ x: (c + 0.5) * MISSION1_SOURCE.cell, y, z: (r + 0.5) * MISSION1_SOURCE.cell });
const rowOf = (ch: string) => MISSION1_SOURCE.rows.findIndex((row) => row.includes(ch));
const DRESSING = (() => {
  const out: { id: string; pos: { x: number; y: number; z: number }; yaw: number }[] = [];
  MISSION1_SOURCE.rows.forEach((row, r) => [...row].forEach((ch, c) => 'mou'.includes(ch) && ch !== ' ' && out.push({ id: 'aircon', pos: at(r, c), yaw: ((r + c) % 4) * (Math.PI / 2) })));
  const v = rowOf('v'), vs = [...MISSION1_SOURCE.rows[v]].flatMap((ch, c) => (ch === 'v' ? [c] : []));
  const mid = (Math.min(...vs) + Math.max(...vs) + 1) / 2;
  out.push({ id: `billboard:${vs.length * MISSION1_SOURCE.cell}`, pos: { x: mid * MISSION1_SOURCE.cell, y: 0, z: (v + 0.5) * MISSION1_SOURCE.cell }, yaw: 0 });
  // The sign roof's two old signs, on their legs (Black Jared's store, and a soda), lit
  const signs = [['FIZZ  FIZZ', '#3ad8ff'], ['QUIK MART', '#ff3a8a']]; // (QUIK MART the nearer: the first you see)
  MISSION1_SOURCE.rows.forEach((row, r) => {
    if (!row.includes('P')) return;
    const [label, colour] = signs.shift() ?? signs[0] ?? ['OPEN', '#ffd23f'];
    out.push({ id: `neonsign:${label}:${row.slice(4, 15)}:${SIGN}:${colour}`, pos: { x: 9.5 * MISSION1_SOURCE.cell, y: 0, z: (r + 0.5) * MISSION1_SOURCE.cell }, yaw: 0 });
  });
  // Clutter on the outermost columns of each roof (4 and 14), a roof at a time
  const clutter = ['roof:vent', 'roof:dish', 'roof:aerial', 'roof:hatch'];
  let k = 0;
  MISSION1_SOURCE.rows.forEach((row, r) => {
    for (const c of [4, 14]) {
      if (!'1234Lpe'.includes(row[c] ?? ' ') || row[c] === ' ' || (r + c) % 3) continue;
      out.push({ id: clutter[k++ % clutter.length], pos: at(r, c), yaw: 0 });
    }
  });
  return out;
})();

export const MISSION1: Level = {
  ...built,
  props: [...(built.props ?? []), ...DRESSING],
  // Downtown: windows down the roofs' sides (going with them when they're deleted), the city all round,
  // the street far below, pigeons
  scenery: { seed: 1, roofsFrom: 10, girders: ['girders', 'bridge'], city: { alley: 6 }, skyline: false, trim: '#d8d0c0', mesas: false, birds: 10, street: { y: -20, colour: '#4a4e58' } },
};
