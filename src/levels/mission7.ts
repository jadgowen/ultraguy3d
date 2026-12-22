// MISSION 7: NEAR PLANE (docs/story.md). The last town before the edge of the world; and the edge has come apart into
// sheets (src/game/sheets.ts), thin as glass, sliding through what's left. This side of one, the world. That side, the
// world not drawn: wireframe, or nothing. All of it is about which side of the sheet you're on:
//  - THE TOWN: a sheet sweeps up and down the high street, through the houses. The bridge over the hole in the street is
//    only there on the undrawn side: go while the sheet's behind you. Up the fallen house, onto the roofs.
//  - THE ROOFS: a sheet swings side to side; the roofs are drawn, not drawn, drawn, not drawn. Across it at every jump.
//    Over the ravine on the Ray Line.
//  - THE ROAD THAT ISN'T: there's no road. There's a sheet with a handle on it. Shoot the handle, and the sheet's
//    shoved along and the road draws itself out behind it. Stop, and it creeps back.
//  - THE CLOCK TOWER: the same, lying flat: shove it up the tower, and climb what it draws. A power line down from the top.
//  - Z-FIGHT: a car park, and two things after the same bit of it.
//  - THE EDGE ITSELF: it comes on, from behind, cutting the world away (src/game/collapse.ts). Run: under CLIP's wall,
//    over the stones, through a swinging sheet, over another wall, through a tunnel; and then, with the edge at your back,
//    another road that isn't: shoot your way out between the near plane and the far.
//  - CLIP's island (src/game/clip.ts), and the scraps north of it, that aren't there till CLIP runs.
// Lines: MISSION7 in src/story/script.ts.
import type { Box, Vec3 } from '../game/collision';
import type { EnemySpawn } from '../game/enemies';
import type { Block, BlockKind, Checkpoint, Level, Trigger } from '../game/level';
import type { SheetSpec } from '../game/sheets';
import { CLIP, LAST, RUN, RUN_HALF } from '../game/clip';
import { CLIP_WALL } from '../game/sim';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});
const block = (kind: BlockKind, b: Box, extra: Partial<Block> = {}): Block => ({ kind, ...b, ...extra });
/** A slab of walkway, its top at `top`, from z0 to z1. */
const deck = (x0: number, x1: number, z0: number, z1: number, top: number, kind: BlockKind = 'platform') => block(kind, box(x0, top - 1, z0, x1, top, z1));
/** Under a scrap of the world, the rock it was torn off with, narrowing to a point (deeper, `deep`). */
function underside(b: Block, deep = 1): Block[] {
  const out: Block[] = [], { group, sheets } = b;
  let { x: x0, z: z0 } = b.min, { x: x1, z: z1 } = b.max, y = b.min.y;
  for (const drop of [1.2, 1.7, 2.3].map((d) => d * deep)) {
    const inX = Math.min(0.9, (x1 - x0) / 5), inZ = Math.min(0.9, (z1 - z0) / 5);
    x0 += inX; x1 -= inX; z0 += inZ; z1 -= inZ;
    out.push(block('block', box(x0, y - drop, z0, x1, y, z1), { look: 'rock', ...(group ? { group } : {}), ...(sheets ? { sheets } : {}) }));
    y -= drop;
  }
  return out;
}
/** A slab of the world, dressed, with its rock under it. */
const scrap = (b: Block, look: NonNullable<Block['look']>, deep = 1): Block[] => { const top = { ...b, look }; return [top, ...underside(top, deep)]; };
/** Cut by this sheet: there on its drawn side... */
const cut = (id: string | string[], ...bs: Block[]): Block[] => bs.map((b) => ({ ...b, sheets: Array.isArray(id) ? id : [id] }));
/** ...or only on the other: a piece of the wireframe. */
const wire = (id: string, ...bs: Box[]): Block[] => bs.map((b) => ({ kind: 'platform', min: b.min, max: b.max, sheets: [id], undrawn: true }));
const slab = (x0: number, x1: number, z0: number, z1: number, top: number, thick = 0.4) => box(x0, top - thick, z0, x1, top, z1);

/** The upper level (after the cliff) is this high. */
export const HIGH = 6;

/** The high street: the hole in it, and the bridge that isn't drawn. */
export const HOLE = { z0: 151.5, z1: 138.5 };
/** The roofs, south to north: [from z, to z, drawn?]. */
export const ROOFS: [number, number, boolean][] = [[89.6, 84.4, true], [82, 76.8, false], [74.4, 69.2, true], [66.8, 61.6, false]];
export const ROOF = 6.5;
export const PILLAR = box(-3, -25, 31, 3, 6, 39);
export const RAVINE_ANCHOR: Vec3 = { x: 0, y: 10.5, z: 35 };
/** The road that isn't: from its near end to its far. */
export const ROAD = { z0: 4, z1: -52 };
/** The clock tower: its middle, its face, its landings (round and round, stairs from each to the next), its top. */
export const TOWER = { x: 0, z: -88, half: 4.5, top: HIGH + 20, rise: 1.25 };
const RING: [number, number][] = [[-2, 6], [2, 6], [6, 6], [6, 2], [6, -2], [6, -6], [2, -6], [-2, -6], [-6, -6], [-6, -2], [-6, 2], [-6, 6]];
export const STEPS: Vec3[] = Array.from({ length: 15 }, (_, i) => ({ x: TOWER.x + RING[i % 12][0], y: HIGH + TOWER.rise * (i + 1), z: TOWER.z + RING[i % 12][1] }));
/** Half as wide as a landing is. */
const LANDING = 1.45;
/** The stairs, two treads a flight: up from the square to the first landing, between each and the next, and on to the top. */
export const TREADS: Box[] = [...STEPS.map((q, i): [Vec3, { x: number; z: number }, number] => {
  const p = STEPS[i - 1];
  return p ? [p, { x: Math.sign(q.x - p.x), z: Math.sign(q.z - p.z) }, 0.55] : [{ x: q.x - 4.5, y: HIGH, z: q.z }, { x: 1, z: 0 }, 0.8];
}), [STEPS[14], { x: 0, z: -1 }, 1] as [Vec3, { x: number; z: number }, number]].flatMap(([p, d, deep]) => [1, 2].map((k) => {
  const at = LANDING + deep * (k - 0.5), x = p.x + d.x * at, z = p.z + d.z * at, y = p.y + (TOWER.rise * k) / 3, hx = d.x ? deep / 2 : LANDING, hz = d.z ? deep / 2 : LANDING;
  return box(x - hx, y - 0.5, z - hz, x + hx, y, z + hz);
}));
/** The power line down from the top of it. */
export const WIRE_DOWN: Vec3[] = [
  { x: 0, y: TOWER.top + 0.5, z: -92 }, { x: 0, y: TOWER.top - 0.2, z: -97 }, { x: 2.5, y: TOWER.top - 3, z: -105 }, { x: 4.5, y: 19, z: -113 },
  { x: 3, y: 15.5, z: -121 }, { x: -1.5, y: 12.8, z: -129 }, { x: -3, y: 10.6, z: -137 }, { x: -1, y: 8.8, z: -144 }, { x: 0, y: 7.7, z: -150 },
];
/** The car park, where Z-FIGHT is. */
export const PARK: Vec3 = { x: 0, y: HIGH, z: -164 };
/** Where the edge starts, and where it stops: the south side of the landing before the island. */
export const EDGE_START = -158;
export const EDGE_END = -331;
/** CLIP's walls: glitch barriers, hidden until their trigger. */
export const WALLS = {
  /** Across the road, with a gap under it to slide through. */
  slide: box(-4, HIGH + 0.95, -188.4, 4, HIGH + 5, -188),
  /** Across the deck, too high to jump: swing over it on the Ray Line. */
  swing: box(-4.6, HIGH, -253.4, 4.6, HIGH + 4, -253),
};
export const SWING_ANCHOR: Vec3 = { x: 0, y: HIGH + 8.5, z: -258.5 };
/** The run's swinging sheet: [from z, to z, drawn?]. */
export const WEAVE: [number, number, boolean][] = [[-224.4, -229.2, true], [-231.4, -236.2, false], [-238.4, -243.2, true]];
/** The tunnel, through a scrap of hillside: a car wrecked across half of it, a lorry across all of it with a gap under. */
export const TUNNEL = { z0: -264, z1: -290, roof: HIGH + 4.5, lorry: box(-4, HIGH + 0.95, -281, 4, HIGH + 4.5, -278) };
/** The last road that isn't, between the near plane and the far. */
export const OUT = { z0: -295, z1: -331 };
/** The island's middle. */
export const ISLAND: Vec3 = { x: 0, y: HIGH, z: -359 };
const H = CLIP.half, IZ = ISLAND.z;

export const SHEETS: SheetSpec[] = [
  { id: 'town', axis: 'z', sign: 1, from: 132, to: 160, sweep: { over: 3.4, rest: 2.4 }, area: box(-13, -2, 126, 13, 14, 164) },
  { id: 'roofs', axis: 'x', sign: 1, from: -2.9, to: 2.9, sweep: { over: 2.6, rest: 0.9 }, area: box(-6, 1, 60.5, 6, 14, 91) },
  { id: 'road', axis: 'z', sign: 1, from: 2.6, to: ROAD.z1 - 0.5, push: { step: 0.85, back: 1.1 }, area: box(-8, -2, ROAD.z1, 8, 7, ROAD.z0) },
  { id: 'tower', axis: 'y', sign: -1, from: HIGH + 1.6, to: TOWER.top - 0.4, push: { step: 0.5, back: 0.55 }, round: { x: TOWER.x, z: TOWER.z, r: 8.9 }, area: box(-9, HIGH, TOWER.z - 9, 9, TOWER.top, TOWER.z + 9) },
  { id: 'ride', axis: 'z', sign: 1, from: -102, to: -140, sweep: { over: 4.2, rest: 0.5 }, area: box(-20, 2, -142, 20, 30, -100) },
  { id: 'weave', axis: 'x', sign: -1, from: -2.5, to: 2.5, sweep: { over: 2, rest: 0.8 }, area: box(-5, HIGH - 2, -244.4, 5, HIGH + 7, -223) },
  { id: 'out', axis: 'z', sign: 1, from: -297, to: OUT.z1 - 0.5, push: { step: 0.95, back: 1.5 }, area: box(-7, HIGH - 2, OUT.z1, 7, HIGH + 7, OUT.z0) },
];

/** A house: from `bottom` (the street, or deep down) to its roof. */
const house = (x0: number, x1: number, z0: number, z1: number, top: number, bottom = -1) => block('block', box(x0, bottom, z0, x1, top, z1));
/** The town's houses down each side of the street, south to north: [from z, to z, roof]. */
const WEST: [number, number, number][] = [[168, 158, 7], [158, 146, 9.5], [146, 138, 6], [138, 126, 8.5], [126, 116, 7], [116, 110, 10]];
const EAST: [number, number, number][] = [[168, 160, 8], [160, 150, 6.5], [150, 140, 10], [140, 130, 7], [130, 118, 9], [118, 110, 7.5]];
/** One each side: drawn; and past the sheet, the frame of it (a bit off: nobody's checked it). */
const street = ([a, b, top]: [number, number, number], x0: number, x1: number): Block[] =>
  b < 164 && a > 130 ? [...cut('town', house(x0, x1, b, a, top)), ...wire('town', box(x0, -1, b + 0.3, x1, top + 0.8, a - 0.3))] : [house(x0, x1, b, a, top)];

const TOWN_PROPS = [
  { id: 'fountain', pos: { x: 0, y: 0, z: 180 }, yaw: 0 },
  { id: 'cart:3:3', pos: { x: 3, y: 0, z: 159.5 }, yaw: 0 },
  { id: 'crates:3:3:2', pos: { x: -3, y: 0, z: 131 }, yaw: 0 },
  { id: 'crates:2:2:1', pos: { x: 3.4, y: 0, z: 122 }, yaw: 0 },
];

/** Bits of the town hanging either side of the power line: drawn one side of the sheet, frames the other. */
const HANGING: [number, number, number, number, number, number][] = [
  [-13, 17, -106, 6, 5, 7], [14, 14, -111, 7, 6, 6], [-12, 10, -119, 7, 7, 6], [13, 8, -126, 6, 5, 8], [-14, 6, -133, 8, 6, 6], [13, 4, -139, 7, 6, 5],
];

/** The island: drawn, one square slab of the last square there was; under any of it that isn't, stepping stones of wire. */
const ISLE = ['near', 'far'];
const pads = (id: string) => wire(id, ...[-2, -1, 0, 1, 2].flatMap((i) => [-2, -1, 0, 1, 2].map((j) => slab(i * 5.3 - 1.9, i * 5.3 + 1.9, IZ + j * 5.3 - 1.9, IZ + j * 5.3 + 1.9, HIGH, 0.35))));

const blocks: Block[] = [
  // 0. The last town before the edge. Its square (where you come in) and the rock it stands on (a hole through it)
  block('wall', box(-16, -9, HOLE.z0, 16, -1, 200)),
  block('wall', box(-16, -9, 104, 16, -1, HOLE.z1)),
  { ...deck(-12, 12, 168, 196, 0, 'floor'), look: 'paving' },
  house(-16, 16, 196, 200, 9),
  house(-16, -12, 168, 182, 8),
  house(-16, -12, 182, 196, 10),
  house(12, 16, 168, 180, 7),
  house(12, 16, 180, 196, 9),
  block('block', box(-2, 0, 178, 2, 1, 182), { unseen: true }), // the fountain (drawn: TOWN_PROPS)
  // The high street, north out of the square: a sheet up and down it, and a hole in it
  { ...deck(-5, 5, HOLE.z0, 168, 0, 'floor'), look: 'cobbles' },
  { ...deck(-5, 5, 110, HOLE.z1, 0, 'floor'), look: 'cobbles' },
  ...wire('town', slab(-2.6, 2.6, HOLE.z1, HOLE.z0, 0)),
  ...wire('town', box(-2.9, -0.4, HOLE.z1, -2.6, 0.9, HOLE.z0), box(2.6, -0.4, HOLE.z1, 2.9, 0.9, HOLE.z0)),
  ...WEST.flatMap((q) => street(q, -12, -5)),
  ...EAST.flatMap((q) => street(q, 5, 12)),
  block('block', box(1.5, 0, 158, 4.5, 1.2, 161), { unseen: true }), // a cart
  block('block', box(-4.5, 0, 129.5, -1.5, 2.2, 132.5), { unseen: true }), // crates
  block('block', box(2.4, 0, 121, 4.4, 1.1, 123), { unseen: true }),
  block('block', box(-5, 0, 115.5, 5, 1.2, 116.1), { look: 'rock' }), // a low wall across: jump it
  // The street's end: a house fallen across it. Up its striped front, onto the roofs
  house(-12, 12, 104, 110, ROOF),
  block('wall', box(-3, 0, 110, 3, ROOF, 110.4), { grip: true }),
  // The roofs: houses standing up out of nothing; every other one isn't drawn
  house(-5, 5, 92, 102, ROOF, -25),
  block('block', box(2.6, ROOF, 98, 3.8, ROOF + 1.6, 99.2)),
  ...ROOFS.flatMap(([a, b, drawn], i) => (drawn
    ? cut('roofs', house(-5, 5, b, a, ROOF, -25), block('block', box(3.2, ROOF, b + 0.4, 4.4, ROOF + 1.5, b + 1.6)))
    : wire('roofs', slab(-5, 5, b, a, ROOF, 0.5), box(-4.6, ROOF - 9 - i, b + 0.4, 4.6, ROOF - 0.5, a - 0.4)))),
  house(-4.5, 4.5, 52, 59.4, ROOF - 0.5, -25),
  // The ravine: too far to jump. A pillar with an anchor over it (Ray Line), then down to the last of the road
  { ...PILLAR, kind: 'block', look: 'rock' },
  ...scrap(deck(-7, 7, ROAD.z0, 25, 0, 'floor'), 'paving', 1.6),

  // 1. The road that isn't: drawn as far as you've shoved the sheet
  ...cut('road',
    ...scrap(deck(-3, 3, -14, ROAD.z0, 0), 'cobbles'),
    ...scrap(deck(-0.5, 5.5, -28, -14, 0), 'cobbles'),
    ...scrap(deck(-3.5, 2.5, -39, -31, 0), 'cobbles'),
    ...scrap(deck(-3, 3, ROAD.z1, -39, 0), 'cobbles'),
    block('block', box(-0.5, 0, -22.4, 5.5, 1.1, -21.8), { look: 'cobbles' }),
    // (what was along it: drawn as it goes by)
    house(-8, -4, -9, -2, 5, -6), house(7, 11, -20, -12, 6.5, -6), house(-9, -5, -29, -20, 4.5, -6), house(4.5, 9, -44, -35, 7, -6), house(-9, -5, -50, -40, 6, -6)),
  ...wire('road', box(-8, -6, -9, -4, 5.6, -2), box(7, -6, -20, 11, 7, -12), box(-9, -6, -29, -5, 5, -20), box(4.5, -6, -44, 9, 7.6, -35), box(-9, -6, -50, -5, 6.6, -40)),
  ...scrap(deck(-4, 4, -60, ROAD.z1, 0, 'floor'), 'paving'),
  // 2. The climb: a striped cliff, then the upper deck, and the clock tower's square
  block('wall', box(-3, -1, -64, 3, HIGH, -60), { grip: true }),
  ...scrap(deck(-3.5, 3.5, -78, -64, HIGH, 'floor'), 'rock', 1.6),
  ...scrap(deck(-9, 9, TOWER.z - 9, -78, HIGH, 'floor'), 'paving', 1.8),
  ...cut('tower',
    block('block', box(-TOWER.half, HIGH, TOWER.z - TOWER.half, TOWER.half, TOWER.top - 0.6, TOWER.z + TOWER.half), { look: 'cobbles' }),
    ...STEPS.map((s) => block('platform', box(s.x - LANDING, s.y - 0.5, s.z - LANDING, s.x + LANDING, s.y, s.z + LANDING), { look: 'planks' })),
    ...TREADS.map((b) => block('platform', b, { look: 'planks' }))),
  ...wire('tower', box(-TOWER.half - 0.1, HIGH, TOWER.z - TOWER.half - 0.1, TOWER.half + 0.1, TOWER.top - 0.6, TOWER.z + TOWER.half + 0.1)),
  { ...deck(-TOWER.half - 0.1, TOWER.half + 0.1, TOWER.z - TOWER.half - 0.1, TOWER.z + TOWER.half + 0.1, TOWER.top, 'floor'), look: 'planks' },
  ...[-1, 1].flatMap((x) => [-1, 1].map((z) => block('block', box(x * 4.5, TOWER.top, TOWER.z + z * 4.5, x * 3.9, TOWER.top + 3.4, TOWER.z + z * 3.9), { look: 'cobbles' }))),
  block('block', box(-5, TOWER.top + 3.4, TOWER.z - 5, 5, TOWER.top + 4, TOWER.z + 5), { look: 'planks' }),
  // Bits of the town hanging by the power line down
  ...HANGING.flatMap(([x, y, z, w, h, d]) => { const b = box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2); return [...cut('ride', block('block', b)), ...wire('ride', b)]; }),

  // 3. The car park: a landing, room for a fight; gun posts off the sides
  ...scrap(deck(-5, 5, -156, -148, HIGH, 'floor'), 'paving'),
  ...scrap(deck(-8, 8, -172, -156, HIGH), 'asphalt', 1.5),
  { ...deck(-13, -10, -167, -161, HIGH + 2), look: 'rust' },
  { ...deck(10, 13, -167, -161, HIGH + 2), look: 'rust' },

  // 4. The run, with the edge behind you. The road out, and CLIP's first wall
  ...scrap(deck(-3.5, 3.5, -193, -172, HIGH, 'floor'), 'cobbles'),
  block('wall', WALLS.slide, { glitch: true, group: `${CLIP_WALL}0` }),
  // Stepping stones over nothing: boulders
  ...scrap(deck(-2.2, 2.2, -199.5, -195.5, HIGH), 'rock', 0.6),
  ...scrap(deck(0.8, 5, -206, -202, HIGH + 0.6), 'rock', 0.6),
  ...scrap(deck(-3.2, 1.2, -212, -208.2, HIGH), 'rock', 0.6),
  // The swinging sheet: drawn, not drawn, drawn
  ...scrap(deck(-4, 4, -222.4, -214.4, HIGH, 'floor'), 'concrete'),
  ...WEAVE.flatMap(([a, b, drawn]) => (drawn ? cut('weave', ...scrap(deck(-4.6, 4.6, b, a, HIGH), 'concrete', 0.7)) : wire('weave', slab(-4.6, 4.6, b, a, HIGH, 0.5), box(-3.5, HIGH - 4, b + 0.6, 3.5, HIGH - 0.5, a - 0.6)))),
  // A deck, and CLIP's second wall
  ...scrap(deck(-4.6, 4.6, -262, -245.4, HIGH, 'floor'), 'concrete', 1.2),
  block('wall', WALLS.swing, { glitch: true, group: `${CLIP_WALL}1` }),
  // The tunnel: its road (on the hillside it's on), the hill over it, its mouths; a wreck, the lorry
  ...scrap(deck(-4, 4, OUT.z0, -262, HIGH, 'floor'), 'asphalt', 2),
  ...[-1, 1].flatMap((sx) => [
    block('block', box(sx * 4, HIGH - 3, TUNNEL.z1 + 1, sx * 13, HIGH + 3, TUNNEL.z0 - 1), { look: 'rock' }),
    block('block', box(sx * 4, HIGH + 3, TUNNEL.z1 + 3, sx * 10, HIGH + 6, TUNNEL.z0 - 3), { look: 'mud' }),
  ]),
  block('block', box(-4, TUNNEL.roof, TUNNEL.z1, 4, HIGH + 6, TUNNEL.z0), { look: 'rock' }),
  block('block', box(-7, HIGH + 6, TUNNEL.z1 + 5, 7, HIGH + 8, TUNNEL.z0 - 5), { look: 'leaves' }),
  ...[TUNNEL.z0, TUNNEL.z1 - 0.6].map((z) => block('block', box(-5, TUNNEL.roof - 0.5, z, 5, TUNNEL.roof + 0.6, z + 0.6), { look: 'concrete' })),
  block('block', box(-4, HIGH, -273, 0.5, HIGH + 1.4, -270), { look: 'rust' }), // the wreck
  block('block', TUNNEL.lorry, { look: 'boxcar' }),
  // The last road that isn't, with the edge at your back
  ...cut('out',
    ...scrap(deck(-3, 3, -309, OUT.z0, HIGH), 'cobbles'),
    ...scrap(deck(-0.5, 5.5, -320, -309, HIGH), 'cobbles'),
    ...scrap(deck(-3, 3, OUT.z1, -320, HIGH), 'cobbles'),
    house(-8, -4.5, -312, -303, HIGH + 5, HIGH - 6), house(7, 11, -324, -314, HIGH + 6, HIGH - 6)),
  ...wire('out', box(-8, HIGH - 6, -312, -4.5, HIGH + 5.6, -303), box(7, HIGH - 6, -324, 11, HIGH + 6.6, -314)),
  // The landing (the edge stops at its south side), then the island
  ...scrap(deck(-4.5, 4.5, IZ + H + 3, EDGE_END, HIGH, 'floor'), 'paving', 1.2),
  ...cut(ISLE, ...scrap(deck(-H, H, IZ - H, IZ + H, HIGH, 'floor'), 'paving', 2.6),
    // (what's left of the square: broken walls, two along, two across)
    ...[[-8.2, -8.6, 1.6, 0.3], [8.2, 8.6, 1.6, 0.3], [-8.6, 8.2, 0.3, 1.6], [8.6, -8.2, 0.3, 1.6]].map(([x, z, w, d]) => block('block', box(x - w, HIGH, IZ + z - d, x + w, HIGH + 2.2, IZ + z + d), { look: 'cobbles' }))),
  ...pads('near'),
  ...pads('far'),
  // 5. North of it, the scraps CLIP pastes to run on, and the walls it leaves across them
  ...RUN.flatMap((r, i): Block[] => [
    ...scrap({ ...deck(r.x - RUN_HALF, r.x + RUN_HALF, IZ + r.z1, IZ + r.z0, HIGH, i % 2 ? 'platform' : 'floor'), group: `${LAST}${i}` }, (['paving', 'cobbles', 'concrete', 'planks', 'rock', 'cobbles', 'paving'] as const)[i], 0.9),
    ...r.walls.map((z) => block('wall', box(r.x - RUN_HALF - 0.6, HIGH, IZ + z - 0.2, r.x + RUN_HALF + 0.6, HIGH + 7, IZ + z + 0.2), { glitch: true, group: `${LAST}${i}` })),
  ]),
];

const area = (x0: number, x1: number, z0: number, z1: number, top: number): Box => box(x0, top - 1, z0, x1, top + 3, z1);
const at = (z: number, y: number, x = 0) => ({ x, y, z });
const checkpoints: Checkpoint[] = [
  { area: area(-6, 6, 104, 110, ROOF), spawn: at(107, ROOF), yaw: 0 },
  { area: area(-4.5, 4.5, 52, 59.4, ROOF - 0.5), spawn: at(56.5, ROOF - 0.5), yaw: 0 },
  { area: area(-7, 7, ROAD.z0, 25, 0), spawn: at(16, 0), yaw: 0 },
  { area: area(-3.5, 3.5, -78, -64, HIGH), spawn: at(-70, HIGH), yaw: 0 },
  { area: area(-4.5, 4.5, TOWER.z - 4.5, TOWER.z + 4.5, TOWER.top), spawn: at(TOWER.z + 1.5, TOWER.top), yaw: 0 },
  { area: area(-5, 5, -156, -148, HIGH), spawn: at(-151, HIGH), yaw: 0 },
  { area: area(-3.5, 3.5, -178, -172.5, HIGH), spawn: at(-175, HIGH), yaw: 0 },
  { area: area(-4, 4, -222.4, -214.4, HIGH), spawn: at(-216.5, HIGH), yaw: 0 },
  { area: area(-4.6, 4.6, -262, -255, HIGH), spawn: at(-259, HIGH), yaw: 0 },
  { area: area(-4, 4, OUT.z0, TUNNEL.z1, HIGH), spawn: at(-292.5, HIGH), yaw: 0 },
  { area: area(-4.5, 4.5, IZ + H + 3, EDGE_END, HIGH), spawn: at(-335, HIGH), yaw: 0 },
];

const enemies: EnemySpawn[] = [
  // The town
  { kind: 'drone', pos: { x: -2, y: 4, z: 136 } },
  { kind: 'hopper', pos: { x: 2, y: 0.6, z: 126 } },
  { kind: 'splitter', pos: { x: 0, y: 0.65, z: 119 } },
  { kind: 'drone', pos: { x: 2, y: 10, z: 79 } },
  { kind: 'drone', pos: { x: 4, y: 9, z: 44 } },
  // Off the road that isn't
  { kind: 'drone', pos: { x: -4, y: 5, z: -16 } },
  { kind: 'mine', pos: { x: -1.5, y: 2.6, z: -34 } },
  { kind: 'drone', pos: { x: 4, y: 5, z: -44 } },
  // The tower: a gun in its square, drones round it
  { kind: 'sentry', pos: { x: -7, y: HIGH + 0.6, z: -82 } },
  { kind: 'drone', pos: { x: 9.5, y: HIGH + 9, z: -92 } },
  { kind: 'drone', pos: { x: -9.5, y: HIGH + 15, z: -84 } },
  // The car park (Z-FIGHT has it to itself)
  { kind: 'sentry', pos: { x: -11.5, y: HIGH + 2.6, z: -164 } },
  { kind: 'sentry', pos: { x: 11.5, y: HIGH + 2.6, z: -164 } },
  // The run
  { kind: 'drone', pos: { x: 3, y: HIGH + 4, z: -205 } },
  { kind: 'mine', pos: { x: -2.5, y: HIGH + 2.5, z: -218 } },
  { kind: 'drone', pos: { x: 0, y: HIGH + 5, z: -240 } },
  { kind: 'burrower', pos: { x: 2, y: HIGH + 0.55, z: -268 } },
  { kind: 'rammer', pos: { x: 0, y: HIGH + 0.6, z: -286 } },
  { kind: 'drone', pos: { x: -4, y: HIGH + 5, z: -318 } },
];

const trigger = (id: string, ...areas: Box[]): Trigger => ({ id, areas });

export const MISSION7: Level = {
  name: 'NEAR PLANE',
  theme: {
    skyTop: '#04040c',
    skyHorizon: '#3a2458', // the edge: nothing, going violet
    fog: '#1c1430',
    fogNear: 50,
    fogFar: 190,
    floor: '#4a5068',
    wall: '#3a4a6a',
    platform: '#d0d860',
    block: '#5a6080',
    water: '#2aa8c0',
  },
  blocks,
  spawn: { x: 0, y: 0, z: 190 },
  spawnYaw: 0,
  killY: -14,
  checkpoints,
  enemies,
  pickups: [
    { pos: { x: -3, y: 2.7, z: 131 }, big: false }, // on the crates
    { pos: { x: -3, y: ROOF + 0.5, z: 96 }, big: false },
    { pos: { x: 3, y: 0.5, z: 12 }, big: false },
    { pos: { x: 4.5, y: 0.5, z: -25 }, big: false },
    { pos: { x: 0, y: 0.5, z: -57 }, big: false },
    { pos: { x: 7, y: HIGH + 0.5, z: -94 }, big: false },
    { pos: { x: 3, y: TOWER.top + 0.5, z: -88 }, big: true },
    { pos: { x: 3, y: HIGH + 0.5, z: -153 }, big: false },
    { pos: { x: 0, y: HIGH + 0.5, z: -174 }, big: true },
    { pos: { x: 3, y: HIGH + 0.5, z: -218 }, big: false },
    { pos: { x: 3, y: HIGH + 0.5, z: -260 }, big: false },
    { pos: { x: -2, y: HIGH + 1.9, z: -271.5 }, big: false }, // on the wreck
    { pos: { x: 2, y: HIGH + 0.5, z: -340 }, big: true },
  ],
  doors: [],
  water: [],
  goal: null,
  boss: { kind: 'clip', pos: { ...ISLAND }, arena: [{ ...ISLAND }] },
  collapse: { start: EDGE_START, end: EDGE_END, trigger: 'edge', speed: 5 },
  sheets: SHEETS,
  rails: [{ points: WIRE_DOWN }],
  anchors: [RAVINE_ANCHOR, SWING_ANCHOR],
  triggers: [
    trigger('town', area(-6, 6, 160, 172, 0)),
    trigger('across', area(-5, 5, 128, 138.4, 0)),
    trigger('climb', area(-5, 5, 110, 114, 0)),
    trigger('roofs', area(-5, 5, 92, 100, ROOF)),
    trigger('ravine', area(-4.5, 4.5, 52, 58, ROOF - 0.5)),
    trigger('road', area(-7, 7, ROAD.z0, 20, 0)),
    trigger('tower', area(-3.5, 3.5, -76, -68, HIGH)),
    trigger('ride', area(-4.5, 4.5, TOWER.z - 4.5, TOWER.z + 4.5, TOWER.top)),
    trigger('edge', area(-3.5, 3.5, -183, -178, HIGH)),
    trigger(`${CLIP_WALL}0`, area(-3.5, 3.5, -184.5, -180.5, HIGH)),
    trigger('weave', area(-4, 4, -222.4, -214.4, HIGH)),
    trigger(`${CLIP_WALL}1`, area(-4.6, 4.6, -250, -245.4, HIGH)),
    trigger('tunnel', area(-4, 4, -266, -262, HIGH)),
    trigger('far', area(-4, 4, OUT.z0, -290.5, HIGH)),
    trigger('island', area(-4.5, 4.5, IZ + H + 3, EDGE_END, HIGH)),
  ],
  notes: [{ id: 'nearplane', pos: { x: -7.4, y: HIGH + 1.1, z: -94.5 }, yaw: 0 }],
  // The town's houses get windows; dust in the air goes violet out here; round it all, the world coming
  // apart, and past that, the world not drawn yet
  scenery: { seed: 7, housesFrom: 4.5, wallsFrom: 99, skyline: false, mesas: false, birds: 0, debris: 70, trim: '#c8c0d8', dust: '#c8a0ff', edge: { clear: 18, wire: '#a070ff' } },
  props: TOWN_PROPS,
};
