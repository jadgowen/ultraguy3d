// MISSION 3: SURFACE TENSION (docs/story.md). A dive, off the Hauler's beach: down a blue hole and through the caves under
// the reef to FACE's dome. It's under water all the way (you can swim: src/game/player.ts) till FACE's own door.
//  - The beach, the shallows, and in the middle of them THE BLUE HOLE: forty metres straight down, daylight at the top.
//  - THE CATHEDRAL: a cavern the size of one, columns, shafts of light, a submarine that never came home. Its way out's
//    closed with one of FACE's skins, fed by the pylon up on the broken column. An air pocket in its side.
//  - THE SLIPSTREAM: the sea rushing down a winding tunnel, and you with it, out through a wall of standing water into
//  - THE DRY WELL: a hall FACE has pushed the sea out of. The water stands up round it, and in columns: swim up one, out
//    of the side of it, onto a ledge. (No miniboss: LURE's the one that's after you, all the way down.) The pylon at the top holds the sea back; shoot
//    it, and in it all comes, and carries you up to the way out.
//  - THE BLACK: no light but one, and it isn't a pylon. It's LURE's. All the way down the tunnels it comes after you.
//  - THE GATE: FACE's front door, too thick to shoot. But LURE can't stop.
//  - Up a flooded shaft to a dry landing, down to FACE's dome: pumped dry, a hall of hex plates, corner platforms, four
//    pylons to hide behind, walls its pods latch onto.
// Seven power pylons, FACE's power. Two of them (the Cathedral's, the Dry Well's) are the way on; the rest are off the
// way, and each one still standing when FACE wakes adds two panels to its shell.
// The dome and the beach are text maps; the caves between are hollows cut in solid rock (src/game/cave.ts): nothing's open
// that isn't one of them. Lines: MISSION3 in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import { bx, carve, fillWater } from '../game/cave';
import { type DeepSpec, alongTrack, track } from '../game/deep';
import type { EnemyKind, EnemySpawn } from '../game/enemies';
import { type BlockSpec, type GridLevelSource, PYLON_CORE, STAIR, buildGridLevel, easedTops } from '../game/gridLevel';
import type { Block, CaveSpec, Checkpoint, Level, PickupSpawn, Placed, Trigger } from '../game/level';
import type { PodSite } from '../game/face';

const v = (x: number, y: number, z: number): Vec3 => ({ x, y, z });

/** The sea's surface, all the way out. */
export const SURFACE = -0.3;
/** FACE's dome: its dry floor, and how tall its pylons are. */
export const DOME_FLOOR = -8;
export const PYLON = 5;
/** The dome's rows (the doorway's the last). */
export const DOME_ROWS = 15;
/** How high the walls go (unseen over the water): nothing gets over them. */
const SEAL = 40;
/** The tunnel into the dome: headroom over its floor. */
const HEAD = 4.5;
/** A cell of the tunnel: its floor, its roof, and the sea in it (`wet`: on the sea's side of the landing). */
const tunnel = (floor: number, wet = false): BlockSpec[] => [
  { kind: 'floor', bottom: wet ? -40 : floor - 2, top: floor }, // (the sea's side goes all the way down: no swimming in under it)
  ...(wet ? [{ kind: 'water' as const, bottom: floor, top: SURFACE }] : []),
  { kind: 'wall', bottom: floor + HEAD, top: 6 },
];

const THEME: NonNullable<Level['theme']> = {
  skyTop: '#2a8ae8',
  skyHorizon: '#c8f0ff',
  fog: '#1c5a72', // the Dry Well's air (under the water it's the water's own colour)
  fogNear: 30,
  fogFar: 150,
  floor: '#d8c088', // sand
  wall: '#3a5a6a', // reef rock
  platform: '#e86a8a', // coral
  block: '#e07050',
  water: '#2aa8c0',
  surfaces: { floor: 'sand', wall: 'rock' },
};
const MAP = { cell: 2, killY: -90, spawnYaw: 0, doorHeight: 4, doorThickness: 0.6, theme: THEME };

/** FACE's dome and the tunnel up out of the sea to it (z 0 to 48). */
export const MISSION3_SOURCE: GridLevelSource = {
  ...MAP,
  name: 'SURFACE TENSION',
  terrain: {
    '#': [{ kind: 'wall', bottom: -40, top: 6 }, { kind: 'wall', bottom: 6, top: SEAL, unseen: true }],
    d: [{ kind: 'floor', bottom: -8, top: -6 }, { kind: 'wall', bottom: -2, top: 6 }], // the dome's doorway (dry)
    // Dry at the bottom by the door, steps up to a landing over the waterline, and down the far side into the sea
    '0': tunnel(-6),
    '1': tunnel(-4.5),
    '2': tunnel(-3),
    '3': tunnel(-1.5),
    '^': tunnel(0),
    '7': tunnel(-1.2, true),
    '4': tunnel(-2.4, true),
    '5': tunnel(-3.6, true),
    '6': tunnel(-4.8, true),
    // The dome, pumped dry: its floor, the corner platforms and the steps up to them, the landing inside the doorway
    // and the steps down from it, and its pylons
    f: [{ kind: 'floor', bottom: -10, top: DOME_FLOOR }],
    L: [{ kind: 'platform', bottom: -10, top: -5 }],
    l: [{ kind: 'platform', bottom: -10, top: -6.5 }],
    ':': [{ kind: 'platform', bottom: -10, top: -7 }],
    _: [{ kind: 'floor', bottom: -10, top: -6 }],
    Y: [{ kind: 'block', bottom: -10, top: DOME_FLOOR + PYLON }],
  },
  things: {
    S: { on: '^', spawn: true }, // (the maps each want one: the beach's is the one you start at)
    D: { on: 'd', door: true },
    F: { on: 'f', boss: 'face' },
  },
  // (Stairs, all of it: the tunnel's floor comes up to each rise, the dome's steps go down to its floor)
  ease: [{ cells: '01237456', by: 'raise' }, { cells: 'Ll:_', by: 'lower' }],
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
    '######^S^######',
    '######777######',
    '######444######',
    '######555######',
    '######666######',
  ],
};

// --- The beach, the shallows, and the hole in them ---
const SHORE = 434;
const BEACH_SOURCE: GridLevelSource = {
  ...MAP,
  name: 'THE BEACH',
  terrain: {
    '#': [{ kind: 'wall', bottom: -4, top: 6 }, { kind: 'wall', bottom: 6, top: SEAL, unseen: true }],
    '.': [{ kind: 'floor', bottom: -4, top: 0 }],
    s: [{ kind: 'floor', bottom: -4, top: -2 }, { kind: 'water', bottom: -2, top: SURFACE }],
    O: [{ kind: 'water', bottom: -4, top: SURFACE }], // the hole
    '!': [{ kind: 'wall', bottom: -4, top: 1.2 }, { kind: 'wall', bottom: 1.2, top: SEAL, unseen: true }], // the bank at the back
  },
  things: {
    S: { on: '.', spawn: true },
    '(': { on: '.', prop: 'palm' },
    ')': { on: '.', prop: 'umbrella' },
    '*': { on: '.', prop: 'crabs' },
    '+': { on: '.', prop: 'boulders' },
    '-': { on: '.', prop: 'driftwood' },
    '/': { on: '.', prop: 'foam:26' },
    '&': { on: '!', prop: 'spit' },
    '$': { on: '!', prop: 'hauler-parked', yaw: Math.PI },
    '?': { on: '!', prop: 'boulders' },
    v: { on: 's', trigger: 'reef' },
  },
  rows: [
    '###############',
    '#sssssssssssss#',
    '#sssssssssssss#',
    '#ssssOOOOOssss#',
    '#sssOOOOOOOsss#',
    '#sssOOOOOOOsss#',
    '#sssOOOOOOOsss#',
    '#sssOOOOOOOsss#',
    '#sssOOOOOOOsss#',
    '#ssssOOOOOssss#',
    '#sssssssssssss#',
    '#sssssssssssss#',
    '#vvvvvvvvvvvvv#',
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
  const out: { r: number; c: number; top: number }[] = [], n = src.cell / STAIR.tread, eased = easedTops(src);
  for (let r = 0; r < (DOME_ROWS - 1) * n; r++) {
    for (let c = 0; c < src.rows[0].length * n; c++) {
      const ch = src.rows[Math.floor(r / n)][Math.floor(c / n)];
      if (!'fLl:_F'.includes(ch)) continue;
      out.push({ r, c, top: eased[r][c] ?? src.terrain[src.things[ch]?.on ?? ch][0].top });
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


// --- The caves ---
/** The blue hole: from the shallows' floor to the bottom. */
export const HOLE = bx(8, 22, -42, -4, SHORE + 6, SHORE + 20);
export const CATHEDRAL = bx(-12, 42, -42, -12, 372, 430);
/** Its air pocket: a bay in the west wall, dry over its shelf. */
export const POCKET = bx(-19, -12, -34, -28, 390, 408);
/** The hall FACE holds dry, its ledges, and the columns of sea standing in it. */
export const WELL = bx(-7, 37, -40, -5, 272, 312);
export const LEDGES = [bx(-7, 1, -30, -28, 281, 306), bx(-7, 22, -20, -18, 272, 281), bx(22, 37, -12, -10, 272, 288)];
export const COLUMNS = [bx(1, 5, -40, -26.6, 294, 298), bx(-6, -2, -28, -16.6, 281, 285), bx(18, 22, -18, -8.6, 273, 277)];
export const BLACK = bx(-17, 45, -46, -20, 215, 262);
export const GATE_HALL = bx(-12, 42, -36, -4, 62, 128);
/** FACE's front door: its skin, over the way out of the last hall. */
export const GATE = bx(8, 22, -18, -6, 60, 61);
/** The slipstream, and the tunnels LURE hunts you down. */
export const SLIP: Vec3[] = [v(15, -30, 369), v(15, -30, 362), v(27, -29, 352), v(27, -23, 340), v(8, -26, 330), v(6, -21, 322), v(13, -20, 313), v(16, -20, 304)];
export const RUN: Vec3[] = [v(15, -36, 219), v(16, -35, 208), v(31, -30, 196), v(30, -38, 183), v(8, -40, 171), v(2, -29, 158), v(17, -21, 145), v(15, -20, 126)];
/** A tunnel along a path, `half` each way. */
const bore = (path: Vec3[], half: number, step = 3): Box[] => {
  const t = track(path), out: Box[] = [];
  for (let s = 0; s <= t.length + step; s += step) {
    const p = alongTrack(t, s).pos, x = Math.round(p.x), y = Math.round(p.y), z = Math.round(p.z);
    out.push(bx(x - half, x + half, y - half, y + half, z - 3, z + 3));
  }
  return out;
};
const HOLLOWS: Box[] = [
  HOLE, bx(3, 27, -42, -30, 427, 456), // the hole, and its foot
  bx(22, 32, -25, -17, SHORE + 9, SHORE + 17), // a hollow in its side
  CATHEDRAL, bx(-19, -11, -42, -28, 390, 408), bx(10, 20, -35, -25, 361, 373),
  ...bore(SLIP.slice(1), 5), bx(31, 45, -35, -25, 339, 351), // (the slipstream, and a side cave off its bend)
  WELL, bx(10, 18, -14, -6, 261, 273), bx(9, 19, -30, -6, 252, 263),
  BLACK, ...bore(RUN, 6),
  GATE_HALL, bx(41, 54, -36, -28, 97, 109), bx(8, 22, -18, -6, 58, 63), bx(10, 20, -18, SURFACE, 48, 59),
];
/** Rock left standing: columns, ledges. */
const STANDING: Box[] = [
  // The Cathedral's: two to the roof, one broken off (the pylon's on it), a stump
  bx(-3, 3, -42, -12, 408, 414), bx(27, 33, -42, -12, 412, 418), bx(24, 31, -42, -27, 386, 393), bx(3, 9, -42, -12, 380, 386), bx(35, 42, -42, -34, 395, 405),
  bx(-19, -14, -42, -34, 390, 408), // the air pocket's shelf
  ...LEDGES,
  bx(6, 11, -46, -20, 238, 243), bx(27, 32, -46, -20, 244, 249), bx(-6, -1, -46, -20, 224, 229), // the Black's
  bx(-3, 3, -36, -4, 92, 98), bx(28, 34, -36, -4, 86, 92), bx(12, 18, -36, -28, 78, 84), // the last hall's
];
const DOME_BOX = bx(0, 30, -60, 60, -4, 48), BEACH_BOX = bx(0, 30, -4, 60, SHORE, SHORE + 60);
const rock = carve([...HOLLOWS], [DOME_BOX, BEACH_BOX]);
const blocks: Block[] = [
  ...rock.map((b): Block => ({ kind: 'wall', ...b, unseen: true, look: 'rock' })),
  ...STANDING.map((b): Block => ({ kind: 'block', ...b, unseen: true, look: 'rock' })),
];
/** The submarine: its hull, open where her bow was. */
export const SUB = { x0: -9, x1: 14, y: -42, high: 6.4, z0: 394.5, z1: 401.5 };
{
  const s = SUB, h = (b: Box) => blocks.push({ kind: 'wall', ...b, unseen: true, look: 'rust' });
  h(bx(s.x0, s.x1, s.y + s.high - 0.6, s.y + s.high, s.z0, s.z1));
  h(bx(s.x0, s.x1, s.y, s.y + s.high - 0.6, s.z0, s.z0 + 0.6));
  h(bx(s.x0, s.x1, s.y, s.y + s.high - 0.6, s.z1 - 0.6, s.z1));
  h(bx(s.x0 - 0.6, s.x0, s.y, s.y + s.high, s.z0, s.z1));
  h(bx(-2, 3, s.y + s.high, s.y + s.high + 3.4, s.z0 + 1.6, s.z1 - 1.6)); // her tower
}
/** FACE's skins: shut till the pylon that feeds them is down. The gate takes something heavier. */
const SKINS = [
  { core: 1, group: 'skin1', box: bx(10, 20, -35, -25, 370, 370.6), cable: [v(27.5, -27, 389.5), v(27.5, -41.7, 386), v(20, -41.7, 380), v(20.4, -35, 372.4), v(20, -30, 371)] },
  { core: 4, group: 'skin2', box: bx(10, 18, -14, -6, 269, 269.6), cable: [v(31, -10, 280), v(26, -9.8, 273), v(21, -8, 272.3), v(18, -10, 271)] },
];
for (const k of SKINS) blocks.push({ kind: 'wall', ...k.box, unseen: true, group: k.group });
blocks.push({ kind: 'wall', ...GATE, unseen: true, group: 'gate' });

// --- The pylons: in this order (src/game/deep.ts goes by it) ---
const PYLONS: { base: Vec3; hang?: boolean }[] = [
  { base: v(28, -25, SHORE + 13) }, // in the side of the blue hole
  { base: v(27.5, -27, 389.5) }, // the Cathedral's: skin1
  { base: v(-5.5, SUB.y, 398) }, // in the submarine
  { base: v(41, -35, 345) }, // off the slipstream
  { base: v(31, -10, 280) }, // the Dry Well's: the flood
  { base: v(38, -20, 222), hang: true }, // on the Black's ceiling: a real one
  { base: v(49, -36, 103) }, // off the last hall
];
const cores = PYLONS.map(({ base, hang }) => {
  const up = hang ? -1 : 1, P = PYLON_CORE;
  blocks.push({ kind: 'block', unseen: true, ...bx(base.x - P.column / 2, base.x + P.column / 2, base.y, base.y + up * P.columnHeight, base.z - P.column / 2, base.z + P.column / 2) });
  return { base, pos: v(base.x, base.y + up * P.crystal, base.z) };
});

// --- Who's down there ---
const enemies: EnemySpawn[] = [];
const foe = (kind: EnemyKind, x: number, y: number, z: number) => enemies.push({ kind, pos: v(x, y, z) });
const checkpoints: Checkpoint[] = [], pickups: PickupSpawn[] = [], triggers: Trigger[] = [];
const save = (area: Box, spawn: Vec3, yaw = 0) => checkpoints.push({ area, spawn, yaw });
const health = (x: number, y: number, z: number, big = false) => pickups.push({ pos: v(x, y + 0.6, z), big });
const cue = (id: string, ...areas: Box[]) => triggers.push({ id, areas });

cue('hole', bx(8, 22, -12, -2.2, SHORE + 6, SHORE + 20));
foe('drone', 12, -16, SHORE + 10);
health(25, -25, SHORE + 11);
save(bx(3, 27, -43, -30, 427, 456), v(15, -41.95, 433));
cue('cathedral', bx(-12, 42, -42, -12, 404, 428));
foe('hopper', 8, -42, 421); foe('hopper', 21, -42, 409); foe('hopper', 33, -42, 408); foe('sentry', 38.5, -34, 400);
foe('drone', 14, -30, 404); foe('drone', 34, -24, 398); foe('drone', 0, -26, 392); foe('mine', 18, -33, 396); foe('mine', 12, -28, 386);
health(-16.5, -34, 395, true); health(12, -42, 392); health(37, -42, 378);
cue('skin', bx(4, 26, -42, -22, 373, 380));
cue('pocket', bx(-19, -13, -35, -28, 390, 408));
save(bx(10, 20, -36, -25, 366, 369.5), v(15, -34.95, 368.5));
cue('slip', bx(9, 21, -36, -24, 358, 369));
foe('mine', 30, -26, 350); foe('mine', 24, -26, 337); foe('mine', 4, -24, 327); foe('drone', 38, -30, 343);
health(36, -35, 348);

save(bx(-7, 37, -41, -37, 296, 312), v(15, -39.95, 307));
cue('well', bx(-7, 37, -41, -20, 272, 312));
health(33, -40, 308, true); health(-4, -40, 276); health(-4, -28, 302);
foe('drone', -2, -22, 296); foe('hopper', 8, -18, 276); foe('drone', 12, -12, 280); foe('hopper', 26, -10, 285);
save(bx(-7, 17, -18.5, -14, 272, 281), v(12, -17.95, 277), Math.PI);
cue('column', bx(-7, 6, -41, -36, 288, 302));

save(bx(9, 19, -31, -6, 252, 264), v(14, -45.95, 250));
cue('black', bx(9, 19, -26, -6, 252, 266));
cue('bait', bx(-13, 4, -46, -28, 238, 260), bx(-17, 45, -46, -20, 215, 232));
health(40, -46, 256, true); health(-14, -46, 218);

save(bx(-12, 42, -36, -4, 104, 124), v(8, -35.95, 112));
cue('hall', bx(-12, 42, -36, -4, 62, 122));
health(-9, -36, 124, true); health(38, -36, 68, true); health(-9, -36, 66); health(38, -36, 122);
cue('dome', bx(10, 20, -18, 1, 40, 57));
save(bx(10, 20, -18, 3, 36, 57), v(15, 0.05, 39));

/** Lights in the rock: glow-worms, vents, daylight down the hole. */
const lamp = (x: number, y: number, z: number, colour: string, reach: number, power = 1) => ({ at: v(x, y, z), colour, reach, power });
const WORM = '#4affc0', BLUE = '#4aa8ff', ROSE = '#ff5aa8', EMBER = '#ff8a3a', VIOLET = '#9a6aff';
const along = (path: Vec3[], every: number, colours: string[], off: number, reach: number) => {
  const t = track(path), out: CaveSpec['lamps'] = [];
  for (let s = every / 2, i = 0; s < t.length; s += every, i++) {
    const { pos } = alongTrack(t, s), a = i * 2.4;
    out.push(lamp(pos.x + Math.cos(a) * off, pos.y + Math.sin(a) * off, pos.z, colours[i % colours.length], reach));
  }
  return out;
};
const caves: CaveSpec = {
  // (Drawn on past where they meet the maps, and cut off there: src/render/cavern.ts)
  hollows: [...HOLLOWS, bx(8, 22, -42, 6, SHORE + 6, SHORE + 20), bx(12, 18, -4.8, SURFACE, 40, 60)],
  voids: [bx(-40, 70, -4, 40, SHORE, SHORE + 80), bx(-40, 70, -60, 60, -60, 48)],
  solids: STANDING,
  lamps: [
    lamp(15, -2, SHORE + 13, '#d8fff4', 46, 1.7), lamp(27, -18, SHORE + 13, WORM, 13),
    lamp(8, -40, 424, WORM, 15), lamp(-8, -40, 416, ROSE, 14), lamp(38, -40, 414, VIOLET, 16), lamp(30, -28, 390, '#5fe0ff', 15), lamp(-6, -38, 392, WORM, 13),
    lamp(14, -14, 402, '#bff4ff', 30, 1.5), lamp(36, -14, 382, '#bff4ff', 24, 1.1), lamp(-8, -14, 380, '#bff4ff', 20), lamp(15, -30, 374, '#5fe0ff', 13), lamp(-17, -29, 399, '#ffd89a', 14, 1.4), lamp(38, -40, 376, ROSE, 13),
    ...along(SLIP, 9, [BLUE, WORM, BLUE, VIOLET], 4.4, 13), lamp(41, -32, 345, '#5fe0ff', 14),
    lamp(15, -38, 292, '#5fe0ff', 26, 1.1), lamp(30, -8, 280, '#5fe0ff', 18), lamp(-4, -26, 292, BLUE, 15), lamp(-2, -14, 275, BLUE, 15), lamp(33, -38, 276, EMBER, 13), lamp(15, -10, 270, '#5fe0ff', 12), lamp(14, -8, 262, BLUE, 12),
    lamp(38, -23, 222, '#5fe0ff', 10, 0.8), lamp(-12, -45, 220, VIOLET, 7, 0.6),
    ...along(RUN, 10, [WORM, WORM, EMBER], 5.2, 13),
    lamp(-9, -34, 120, WORM, 15), lamp(38, -34, 118, VIOLET, 16), lamp(15, -12, 63, '#5fe0ff', 30, 1.6), lamp(-9, -34, 70, ROSE, 15), lamp(39, -33, 72, WORM, 15), lamp(49, -33, 103, '#5fe0ff', 13), lamp(15, -6, 108, BLUE, 18),
    lamp(15, -3, 52, '#bff4ff', 16, 1.2),
  ],
  day: [{ box: bx(-20, 60, -60, 10, 212, 268), k: 0.02 }, { box: bx(-20, 60, -60, 10, 427, 470), k: 0.3 }, { box: bx(-20, 60, -60, 10, 366, 432), k: 0.17 }, { box: bx(-20, 60, -60, 10, 270, 314), k: 0.24 }, { box: bx(-20, 60, -60, 10, 40, 129), k: 0.15 }, { box: bx(-99, 99, -99, 99, -99, 999), k: 0.09 }],
};

/** LURE: where it lies, the light it holds out, the way it comes after you, and where it turns at the end. */
export const LAIR = v(-9, -41, 253);
export const BAIT = v(-3.5, -37.5, 246);
const deep: DeepSpec = {
  streams: [{ path: SLIP, r: 4.6, speed: 11 }, { path: RUN.slice(1), r: 5.6, speed: 3.6 }],
  skins: SKINS,
  flood: { core: 4, room: WELL },
  columns: COLUMNS,
  lure: { lair: LAIR, bait: BAIT, wakes: 'bait', path: [v(4, -38, 236), ...RUN], hall: GATE_HALL, perch: v(15, -14, 119), gate: { group: 'gate', box: GATE } },
};

const DOME = buildGridLevel(MISSION3_SOURCE);
const BEACH = (() => {
  const b = buildGridLevel(BEACH_SOURCE);
  const move = <T extends Vec3>(p: T): T => ({ ...p, z: p.z + SHORE });
  const box = <T extends Box>(q: T): T => ({ ...q, min: move(q.min), max: move(q.max) });
  return { blocks: b.blocks.map(box), water: b.water.map(box), spawn: move(b.spawn), props: (b.props ?? []).map((p): Placed => ({ ...p, pos: move(p.pos) })), triggers: (b.triggers ?? []).map((t) => ({ ...t, areas: t.areas.map(box) })) };
})();

/** The dome's pylons, on its floor. */
const PILLARS = MISSION3_SOURCE.rows.flatMap((row, r) => [...row].flatMap((ch, c) => (ch === 'Y' ? [v((c + 0.5) * 2, DOME_FLOOR, (r + 0.5) * 2)] : [])));

export const MISSION3: Level = {
  ...DOME,
  blocks: [...DOME.blocks, ...BEACH.blocks, ...blocks],
  spawn: BEACH.spawn,
  spawnYaw: 0,
  water: [...DOME.water, ...BEACH.water, ...fillWater(HOLLOWS, SURFACE, [WELL, POCKET], COLUMNS)],
  checkpoints,
  enemies,
  pickups,
  triggers: [...BEACH.triggers, ...triggers],
  props: BEACH.props,
  notes: [{ id: 'faces', pos: v(-16.5, -33, 403), yaw: Math.PI / 2 }],
  cores,
  deep,
  caves,
  boss: DOME.boss ? { ...DOME.boss, sites: podSites(MISSION3_SOURCE), pillars: PILLARS, hall: bx(4, 26, DOME_FLOOR, 6, 6, 24) } : null,
  scenery: {
    seed: 3,
    wallsFrom: 99,
    skyline: false,
    mesas: false,
    birds: 6,
    reef: true,
    sea: { y: SURFACE, colour: '#2a98b8' },
    dry: { x0: 0, x1: 30, z0: 0, z1: 48 },
    frame: { x0: 0, x1: 30, z0: SHORE, z1: SHORE + BEACH_SOURCE.rows.length * 2 },
    coast: { shore: SHORE + BEACH_SOURCE.rows.findIndex((r) => r.includes('/')) * 2 },
  },
};
