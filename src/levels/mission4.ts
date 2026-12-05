// MISSION 4: LINE OF SIGHT (docs/story.md). RAY's tower, at the head of a canyon city. Read it bottom to
// top, a district at a time, north up the canyon:
//  - The market, where you come in. RAY can't see this far from its tower, so it's put up relays:
//    spotters, lens masts sweeping the street (see src/game/spotter.ts). Seen by one, RAY fires down its
//    beam, and the machines sleeping near it wake (the alarm). Right under a mast is safe; and they break.
//  - The rail yard: lanes of freight cars, two spotters watching the way through.
//  - The bridge over the gorge. Halfway over, RAY turns its own gaze on the bridge and shoots it out (the
//    SPAN group): down into the gorge, and up the rock steps on its far side.
//  - The old town: tall houses, narrow streets, more masts.
//  - The plaza under the tower, swept by RAY's own gaze (the `gaze` route, 1-6). It can't see straight
//    down: the ground right round the tower is safe.
//  - Round the back and up the ledges on the tower's north face (a spotter on the rim sweeps them), onto
//    the roof, and RAY. The roof's a solar crown: four mirrors that feed it sunlight (its shots come back
//    off them) and two pillars (cover; its shots break them).
// Lines: MISSION4 in src/story/script.ts.
import { type BlockSpec, type GridLevelSource, buildGridLevel } from '../game/gridLevel';
import type { Level } from '../game/level';
import { COVER, SPAN } from '../game/sim';

/** How high the tower is (its roof). */
export const TOWER_TOP = 16;
/** Each ledge up the back is this much higher than the last. */
const STEP = 2.4;
/** The gorge's floor, under the bridge. */
export const GORGE = -9;

// Everything stands on solid rock to the gorge's depth (so nothing's hollow under the street)
const DEEP = -12;
const street: BlockSpec[] = [{ kind: 'floor', bottom: DEEP, top: 0 }];
const ledge = (n: number): BlockSpec[] => [...street, { kind: 'platform', bottom: n * STEP - 0.4, top: n * STEP }];
const tower: BlockSpec[] = [{ kind: 'block', bottom: DEEP, top: TOWER_TOP }];
const gorge: BlockSpec[] = [{ kind: 'wall', bottom: DEEP, top: GORGE }]; // red rock, so it reads as a drop
const rock = (top: number): BlockSpec[] => [{ kind: 'wall', bottom: DEEP, top }];
// The bridge: its deck, over the gorge (the deck first: it's what you stand on)
const deck = (group?: string): BlockSpec[] => [{ kind: 'platform', bottom: -0.6, top: 0, ...(group ? { group } : {}) }, ...gorge];

export const MISSION4_SOURCE: GridLevelSource = {
  name: 'LINE OF SIGHT',
  theme: {
    skyTop: '#e8a040',
    skyHorizon: '#ffe0b0', // a hot afternoon
    fog: '#e8c89a',
    fogNear: 30,
    fogFar: 190,
    floor: '#b08a60', // dusty street
    wall: '#a0583a', // the canyon's red rock
    platform: '#d8b040', // the ledges
    block: '#c8b8a0', // sandstone buildings; the tower
    water: '#2aa8c0',
  },
  cell: 2,
  killY: -20,
  spawnYaw: 0,
  doorHeight: 4,
  doorThickness: 0.6,
  terrain: {
    '#': [{ kind: 'wall', bottom: DEEP, top: 26 }], // the canyon walls
    '.': street,
    B: [{ kind: 'block', bottom: DEEP, top: 5 }], // buildings: real cover
    L: [{ kind: 'block', bottom: DEEP, top: 8.5 }], // the old town's tall houses
    x: [{ kind: 'block', bottom: DEEP, top: 2.2 }], // crates
    w: [{ kind: 'block', bottom: DEEP, top: 1.4 }], // low walls: only if you keep low
    r: [{ kind: 'block', bottom: DEEP, top: 2.6 }], // freight cars
    T: tower,
    c: [...tower, { kind: 'block', bottom: TOWER_TOP, top: TOWER_TOP + 2, group: `${COVER}#` }], // pillars on the roof
    a: ledge(1),
    b: ledge(2),
    d: ledge(3),
    e: ledge(4),
    f: ledge(5),
    g: ledge(6),
    o: gorge,
    q: rock(GORGE + 1.8), // rubble in the gorge
    i: rock(GORGE + 2.2), // the rock steps up out of it
    j: rock(GORGE + 4.4),
    l: rock(GORGE + 6.6),
    '=': deck(),
    '~': deck(SPAN), // the part RAY shoots out
  },
  things: {
    // CULL's newer machines (see src/game/enemies.ts)
    Q: { on: '.', enemy: 'sentry' },
    Z: { on: '.', enemy: 'rammer' },
    m: { on: '.', enemy: 'mine', height: 2 },
    S: { on: '.', spawn: true },
    M: { on: '.', checkpoint: true },
    C: { on: '.', checkpoint: true },
    '+': { on: '.', checkpoint: true },
    O: { on: '.', checkpoint: true },
    N: { on: 'o', checkpoint: true },
    K: { on: 'T', checkpoint: true },
    R: { on: 'T', boss: 'ray' },
    // Where RAY's gaze runs before the fight, there and back (it stares a while at the held ones)
    '1': { on: '.', gaze: 1 },
    '2': { on: '.', gaze: 2, hold: true },
    '3': { on: '.', gaze: 3 },
    '4': { on: '.', gaze: 4, hold: true },
    '5': { on: '.', gaze: 5 },
    '6': { on: '.', gaze: 6, hold: true },
    // RAY's spotters: all of them watch the way you come (south), but for the one on the rim
    V: { on: '.', enemy: 'spotter', look: Math.PI, arc: 2.4, reach: 10 },
    U: { on: '.', enemy: 'spotter', look: Math.PI, arc: 2.6, reach: 12 },
    W: { on: '.', enemy: 'spotter', look: Math.PI, arc: 2.6, reach: 12 },
    X: { on: '.', enemy: 'spotter', look: Math.PI, arc: 2.2, reach: 9 },
    Y: { on: '.', enemy: 'spotter', look: Math.PI, arc: 2.2, reach: 10 },
    // ...which looks down the tower's north face, at the ledges
    A: { on: '#', enemy: 'spotter', height: 14, look: Math.PI, arc: 2.2, reach: 4, aim: 9 }, // tall, to see over the rim
    // Asleep until a spotter (or RAY) sees you near them: the alarm
    J: { on: '.', enemy: 'hopper', alarm: true },
    I: { on: '.', enemy: 'rammer', alarm: true },
    E: { on: '.', enemy: 'drone', height: 3, alarm: true },
    // The alarm calls in a bomber over the old town, and a warden in the rail yard
    D: { on: '.', enemy: 'bomber', alarm: true },
    F: { on: '.', enemy: 'warden', alarm: true },
    H: { on: '.', enemy: 'hopper' },
    G: { on: '.', enemy: 'drone', height: 3 },
    k: { on: '.', pickup: 'small' },
    P: { on: '.', pickup: 'big' },
    n: { on: '.', note: 'rays' },
    // Down in the gorge
    h: { on: 'o', enemy: 'hopper' },
    '?': { on: 'o', enemy: 'mine', height: 2 },
    $: { on: 'o', pickup: 'big' },
    // Story triggers
    '!': { on: '.', trigger: 'relay' },
    '%': { on: '.', trigger: 'yard' },
    '^': { on: '=', trigger: 'bridge' },
    '&': { on: 'o', trigger: 'gorge' },
    '*': { on: '.', trigger: 'oldtown' },
    v: { on: '.', trigger: 'canyon' },
    u: { on: '.', trigger: 'cover' },
    t: { on: '.', trigger: 'base' },
    y: { on: '.', trigger: 'climb' },
  },
  rows: [
    // RAY's tower
    '##########A##########',
    '##.....gfedba....####', // ledges up the tower's north face
    '##.....gfedbayC..####',
    '##.....KTTTTT.yy.####', // the roof: RAY's
    '##.....TTTTTT....####', // its mirrors stand one in from each corner (src/game/ray.ts)
    '##.....TTTTcT....####', // two pillars, one each side
    '##.....TcTTTT....####',
    '##.....TTTTTT....####',
    '##.....TTRTTT....####', // its perch, on the rim
    '##.......n...P...####', // right under it: it can't see straight down
    '##ttttttttttttttt####',
    // The plaza, under RAY's own gaze
    '##.....5......Q..####',
    '##.BB..m..ww..BB.####',
    '##.BB....J....BB.####',
    '##......xx....6..####',
    '##.ww.4.......xx.####',
    '##.....BBB.......####',
    '##.....BBB.E.ww..####',
    '##.x....3....xH..####',
    '##.BBB.....Z.....####',
    '##.BBBM....BB....####',
    '##....k.J..BB.2..####',
    '##..ww...1...ww..####',
    '##uuuuuuuuuuuuuuu####',
    '##.BB.....G...BB.####',
    '##.BB...xx....BB.####',
    '##.......H.......####',
    '##vvvvvvvvvvvvvvv####',
    '##...............####',
    // The old town
    '#LLL..BB.....BB..LLL#',
    '#LLL..BB..m..BB..LLL#',
    '#.......E...........#',
    '#..xx.....LLL....x..#',
    '#.BB......LLL..J....#',
    '#.BB..X...LLL.......#',
    '#...D....G.......BB.#',
    '#LL..ww......ww..BB.#',
    '#LL.....LLLLL.......#',
    '#...k...LLLLL...J..k#',
    '#..J....LLLLL..m....#',
    '#.....Y.......x.....#',
    '#BBB..........x..BBB#',
    '#BBB..LL...LL....BBB#',
    '#.....LL.I.LL.......#',
    '#..H..........G.....#',
    '#......w.....w......#',
    '#LLL...........P.LLL#',
    '#LLL.***********.LLL#',
    '#LLL......O......LLL#',
    // The gorge, and the bridge over it (RAY shoots the far part out: ~)
    '#..x.............x..#',
    '#lllooooo~~~ooooolll#',
    '#jjjoqooo~~~oooqojjj#',
    '#iiioh?oo~~~oo?hoiii#',
    '#oqoooooo~~~oooooqoo#',
    '#&&&&&&&&~~~&&&&&&&&#',
    '#oooooooo~~~oooo$ooo#',
    '#ooqooooN===oooooqoo#',
    '#oooooooo^^^oooooooo#',
    '#oooooooo===oooooooo#',
    // The rail yard
    '#...................#',
    '#.rr..rr..I..rr..rr.#',
    '#.rr..rr.....rr..rr.#',
    '#.rr..rr..W..rr.....#',
    '#.rr.........rr..rr.#',
    '#.....rr..E..rr..rr.#',
    '#..k..rr.....rr..rr.#',
    '#.rr..rr.....I...rr.#',
    '#.rr.....x.......rr.#',
    '#.rr..rr.x.F.rr.....#',
    '#.....rr.....rr..rr.#',
    '#.rr..rr..U..rr..rr.#',
    '#.rr.........rr..rr.#',
    '#.rr..rr..J..rr.....#',
    '#.....rr.....rr..rr.#',
    '#.rr..rr..E....P.rr.#',
    '#%%%%%%%%%%%%%%%%%%%#',
    '#.........+.........#',
    // The market, where you come in
    '#...................#',
    '#.BB..xx.....xx..BB.#',
    '#.BB.............BB.#',
    '#......ww...J.......#',
    '#..x........V.....x.#',
    '#.ww....xx......ww..#',
    '#.......xx..........#',
    '#.BB..............BB#',
    '#.BB...w...w.....BB.#',
    '#!!!!!!!!!!!!!!!!!!!#',
    '#..x..............x.#',
    '#.........S.........#',
    '#...................#',
    '#####################',
  ],
};

export const MISSION4: Level = {
  ...buildGridLevel(MISSION4_SOURCE),
  // The canyon's walls are the backs of the city's houses; more of it up on the rims
  scenery: { seed: 4, housesFrom: 4.5, trim: '#f0dcb4', wireEvery: 11, birds: 14, dust: '#fff0c8' },
};
