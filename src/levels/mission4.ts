// MISSION 4: LINE OF SIGHT (docs/story.md). RAY's tower: a skyscraper downtown, and you go up it from the
// inside, floor by floor, on its stairs. Each floor's stairs come up in a different corner, so you cross every
// floor. RAY can't see through floors, so it's put up relays: spotters, lens masts sweeping a beam you can see
// (see src/game/spotter.ts). Seen by one, RAY fires down its beam, and the machines sleeping near it wake (the
// alarm). Right under a mast is safe; and they break. The way, bottom to top (each floor 6 m):
//  0. THE STREET and THE LOBBY. A street between the towers to the lobby's doors (a spotter on the roof of the
//     tower across the street sweeps it); the lobby: a reception desk, columns, planters.
//     Stairs, north-west.
//  1. THE TRADING FLOOR. The lifts' core in the middle of the north half, rows of desks south of it, and two
//     spotters hung from the ceiling: one off the core, sweeping the desks, one down the east side, looking
//     up it at the stairs. Across the front of the core, or through the desks. Stairs, north-east.
//  2. THE OFFICES. Rows of cubicles (cover, if you keep low) and meeting rooms; windows down both sides, and a
//     spotter on the roof of the tower across the alley to the east, looking in through them. Stairs, north-west.
//  3. THE SERVER FLOOR. Rows of racks, aisles between them; no windows; a spotter hung from the ceiling at the
//     north end, sweeping down the aisles; mines. Stairs, south-west.
//  4. THE ATRIUM. A garden under a hole up through the next floor: trees, benches, and a spotter on the
//     balcony above sweeping it. Across it, corner to corner. Stairs, north-east.
//  5. THE BALCONY. A ring round the atrium, broken in places (jump the gaps), past the spotter. Stairs,
//     south-west. Behind you, CULL starts deleting the floors below.
//  6. THE GUTTED FLOOR. Open to the sky on the south and the east (its walls gone), split wall to wall
//     where the slab's fallen in: planks across it you have to watch (or a double jump); a spotter on a
//     crane outside. Stairs, south-east.
//  7. THE LEDGE. The ceiling's come down inside: the stairs up are in a room you can't get to from these. So
//     out of a smashed window onto the ledge round the outside of the tower, up the east side and along the
//     north (gaps to jump, a window cleaner's cradle hung low in one), past spotters on the roofs next door,
//     and in at a smashed window on the north side. A fall is a long way. Stairs, north-west.
//  8. THE PLANT ROOM. The tower's machinery: chillers, the fan's housing, pipes along the floor to hop, a
//     spotter hung over the floor with mines in it; or up the steps onto the catwalk over it all, past a gun
//     on it. Stairs, south-east.
//  9. THE TOP FLOOR: RAY's, the whole top of the tower, open to the sky (a parapet round it). A mezzanine
//     along the north side (RAY starts up there), a stepped dais in the middle, gantries east and west, and
//     eight mirrors across it, all turned to face it (its shots come back off them). Pillars (cover; its shots
//     break them) and planters.
// The floors are painted in code onto 1 m cells (Floor, below), built one by one and stacked (stackLevels).
// Lines: MISSION4 in src/story/script.ts. The floors CULL deletes, and when: FLOOR_CULLS.
import { type BlockSpec, type CellSpec, type GridLevelSource, type ThingSpec, buildGridLevel, raiseLevel, stackLevels } from '../game/gridLevel';
import type { Level } from '../game/level';
import { COVER } from '../game/sim';

/** How high each floor is (floor to floor). */
export const STOREY = 6;
/** The floors, from the street. */
export const FLOORS = 10;
/** RAY's floor (the top). */
export const TOP_FLOOR = FLOORS - 1;
export const TOWER_TOP = TOP_FLOOR * STOREY;
/** Each stair step's rise (16 to a floor: two flights of 8, a landing between). */
export const STEP = STOREY / 16;
/** The tower's outside walls, on the map (cells: 1 m): columns and rows, inclusive. */
export const TOWER = { x0: 6, x1: 37, z0: 6, z1: 37 };
const W = 46;

export const SLAB = 0.4;
const slab: BlockSpec = { kind: 'floor', bottom: -SLAB, top: 0 };
const wallTo = (top: number, kind: BlockSpec['kind'] = 'wall'): BlockSpec => ({ kind, bottom: -SLAB, top });
/** Floor to ceiling. */
const FULL = STOREY - SLAB;

/** A floor's map, painted a rectangle at a time; each distinct column of blocks or thing gets its own character. */
class Floor {
  readonly cells: string[][];
  private readonly terrain: Record<string, CellSpec> = { ' ': [] };
  private readonly things: Record<string, ThingSpec> = {};
  private readonly keys = new Map<string, string>();
  private next = 0x100;

  constructor(
    readonly n: number,
    rows: number,
    private readonly group: string,
  ) {
    this.cells = Array.from({ length: rows }, () => Array<string>(W).fill(' '));
  }

  private char(key: string): string {
    let c = this.keys.get(key);
    if (!c) {
      c = String.fromCharCode(this.next++);
      this.keys.set(key, c);
    }
    return c;
  }

  /** The column of blocks at these cells (x: column, z: row; inclusive). Every block is this floor's (CULL
   *  deletes it whole), unless it says otherwise (`group: undefined`: the city round the tower). */
  fill(x0: number, z0: number, x1: number, z1: number, spec: CellSpec): this {
    const specs = spec.map((s) => ('group' in s ? s : { ...s, group: this.group }));
    const c = this.char(`t${JSON.stringify(specs)}`);
    this.terrain[c] = specs;
    for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.cells[z][x] = c;
    return this;
  }

  /** Something on the cell (on whatever's there now). */
  put(x: number, z: number, thing: Record<string, unknown>): this {
    const on = this.terrainAt(x, z);
    const spec = { on, ...thing } as ThingSpec;
    const c = this.char(`h${JSON.stringify(spec)}`);
    this.things[c] = spec;
    this.cells[z][x] = c;
    return this;
  }

  private terrainAt(x: number, z: number): string {
    const c = this.cells[z][x];
    return c in this.terrain ? c : (this.things[c] as { on: string }).on;
  }

  source(name: string, extra: Partial<GridLevelSource> = {}): GridLevelSource {
    return {
      name,
      cell: 1,
      killY: -20,
      spawnYaw: 0,
      doorHeight: 4,
      doorThickness: 0.6,
      terrain: this.terrain,
      things: this.things,
      rows: this.cells.map((r) => r.join('')),
      part: true,
      ...extra,
    };
  }
}

/** The outside walls: windows (a sill, a band of open window, a lintel) or solid. */
const windows: CellSpec = [wallTo(1.0), { kind: 'wall', bottom: 3.4, top: FULL }];
function shell(f: Floor, sides: { n?: CellSpec | null; s?: CellSpec | null; e?: CellSpec | null; w?: CellSpec | null }, floor: CellSpec = [slab]): void {
  f.fill(TOWER.x0, TOWER.z0, TOWER.x1, TOWER.z1, floor);
  const { x0, x1, z0, z1 } = TOWER;
  if (sides.n) f.fill(x0, z0, x1, z0, sides.n);
  if (sides.s) f.fill(x0, z1, x1, z1, sides.s);
  if (sides.w) f.fill(x0, z0, x0, z1, sides.w);
  if (sides.e) f.fill(x1, z0, x1, z1, sides.e);
  // The corners stand to the ceiling whatever's between them
  for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) f.fill(x, z, x, z, [wallTo(FULL)]);
}

/** A stairwell's corner (its west column, north row): flight A climbs north up columns c, c+1 (rows r+9 up to
 *  r+2), a landing across rows r, r+1, flight B climbs south down columns c+2, c+3 (rows r+2 to r+9), out
 *  onto the floor above at row r+10. */
export interface Stair {
  c: number;
  r: number;
}
export const STAIRS = {
  ne: { c: 31, r: 8 },
  nw: { c: 9, r: 8 },
  sw: { c: 9, r: 24 },
  se: { c: 31, r: 24 },
} satisfies Record<string, Stair>;

/** The stairs up from `f`: the flights and their well's walls; the way in is from the south, on the west side. */
function stairsUp(f: Floor, s: Stair): void {
  const { c, r } = s;
  f.fill(c - 1, r - 1, c + 4, r - 1, [wallTo(FULL)]);
  f.fill(c - 1, r - 1, c - 1, r + 10, [wallTo(FULL)]);
  f.fill(c + 4, r - 1, c + 4, r + 10, [wallTo(FULL)]);
  f.fill(c + 2, r + 10, c + 3, r + 10, [wallTo(FULL)]);
  for (let i = 0; i < 8; i++) f.fill(c, r + 9 - i, c + 1, r + 9 - i, [{ kind: 'floor', bottom: -SLAB, top: (i + 1) * STEP }]);
  f.fill(c, r, c + 3, r + 1, [{ kind: 'floor', bottom: -SLAB, top: 8 * STEP }]);
  for (let i = 0; i < 8; i++) f.fill(c + 2, r + 2 + i, c + 3, r + 2 + i, [{ kind: 'floor', bottom: -SLAB, top: (9 + i) * STEP }]);
}

/** The stairs coming up into `f` from below: a hole over them, a rail round it, out to the south on the east side. */
function stairsIn(f: Floor, s: Stair, rail: CellSpec = [wallTo(1.1)]): void {
  const { c, r } = s;
  f.fill(c, r, c + 3, r + 9, []);
  f.fill(c - 1, r - 1, c + 4, r - 1, rail);
  f.fill(c - 1, r - 1, c - 1, r + 10, rail);
  f.fill(c + 4, r - 1, c + 4, r + 10, rail);
  f.fill(c, r + 10, c + 1, r + 10, rail);
}

/** Where you come out at the top of a flight (the floor above's cell just south of it). */
export const stairTop = (s: Stair) => ({ x: s.c + 3, z: s.r + 10 });
/** Where you go in at the bottom (on the floor below). */
export const stairFoot = (s: Stair) => ({ x: s.c + 1, z: s.r + 10 });

const low = (top = 1.3, look?: BlockSpec['look'], floor: BlockSpec = slab): CellSpec => [floor, { kind: 'block', bottom: 0, top, ...(look ? { look } : {}) }];
const tall = (top: number, look?: BlockSpec['look'], floor: BlockSpec = slab): CellSpec => [floor, { kind: 'block', bottom: 0, top, ...(look ? { look } : {}) }];
/** The floors' own floors: carpet in the offices, a raised floor's tiles by the servers (the default), paving in the atrium. */
const carpet: BlockSpec = { ...slab, look: 'carpet' };
const paved: BlockSpec = { ...slab, look: 'paving' };
/** The gutted floor's slab, its finish gone. */
const bare: BlockSpec = { ...slab, look: 'concrete' };
const pillar = (group?: string, look?: BlockSpec['look'], floor: BlockSpec = slab): CellSpec => [floor, { kind: 'block', bottom: 0, top: FULL, ...(group ? { group } : {}), ...(look ? { look } : {}) }];

// RAY's spotters: `look` is where the middle of its sweep points (0: north, PI/2: west, PI: south).
const spotter = (look: number, arc: number, reach: number, height: number, aim?: number) => ({ enemy: 'spotter', look, arc, reach, height, ...(aim !== undefined ? { aim } : {}) });

/** 0: the street, and the lobby. */
function ground(n: number): Floor {
  const f = new Floor(n, 64, `lvl${n}`);
  // The street, south of the tower (and the alleys round it); the towers either side of it, and across it
  f.fill(TOWER.x0 - 2, 0, TOWER.x1 + 2, 61, [{ kind: 'floor', bottom: -14, top: 0, look: 'paving' }]);
  // The road down the middle of it, asphalt (the pavements either side and along the tower's front, paving)
  f.fill(6, TOWER.z1 + 3, 37, 61, [{ kind: 'floor', bottom: -14, top: 0, look: 'asphalt' }]);
  f.fill(0, 0, 3, 63, [{ kind: 'block', bottom: -14, top: 52, group: undefined }]);
  f.fill(40, 0, 45, 30, [{ kind: 'block', bottom: -14, top: 2 * STOREY + 3, group: undefined }]); // across the alley: the spotter on its roof looks in at the offices
  f.fill(40, 31, 45, 63, [{ kind: 'block', bottom: -14, top: 7, group: undefined }]);
  f.fill(4, 62, 39, 63, [{ kind: 'block', bottom: -14, top: 20, group: undefined }]);
  shell(f, { n: windows, w: windows, e: windows, s: [wallTo(FULL)] }, [{ ...slab, look: 'marble' }]);
  f.fill(19, TOWER.z1, 24, TOWER.z1, [{ ...slab, look: 'marble' }]); // the lobby's doors
  // Cars parked down the street (cover): solid the shape they're drawn (a bonnet to 1.1 m, the cabin to 1.9),
  // the car itself a prop (src/render/downtown.ts). `nose`: which way the bonnet points.
  const bonnet: CellSpec = [slab, { kind: 'block', bottom: 0, top: 1.1, unseen: true }];
  const cabin: CellSpec = [slab, { kind: 'block', bottom: 0, top: 1.9, unseen: true }];
  const car = (x: number, z: number, nose: 'n' | 's' | 'w' | 'e') => {
    const along = nose === 'n' || nose === 's';
    if (along) {
      f.fill(x, z, x + 1, z + 1, nose === 'n' ? bonnet : cabin);
      f.fill(x, z + 2, x + 1, z + 3, nose === 'n' ? cabin : bonnet);
    } else {
      f.fill(x, z, x + 1, z + 1, nose === 'w' ? bonnet : cabin);
      f.fill(x + 2, z, x + 3, z + 1, nose === 'w' ? cabin : bonnet);
    }
    // (Its origin's its cabin's middle: the cell to the cabin's north-west, moved half a cell)
    const yaw = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[nose];
    const [cx, cz] = { n: [x, z + 2], s: [x, z], w: [x + 2, z], e: [x, z] }[nose];
    f.put(cx, cz, { prop: 'car', yaw, shift: [0.5, 0.5] });
  };
  car(10, 44, 'n');
  car(30, 47, 's');
  car(16, 52, 's');
  car(27, 55, 'n');
  car(9, 57, 'n');
  car(20, 49, 'w');
  car(34, 52, 'e');
  // The street's furniture: lamps along both pavements, a hydrant, bins, a news box; the road's centre line
  for (const z of [42, 50, 58]) f.put(4, z, { prop: 'lamppost', yaw: Math.PI / 2 });
  for (const z of [46, 55]) f.put(39, z, { prop: 'lamppost', yaw: -Math.PI / 2 });
  f.put(5, 48, { prop: 'hydrant', yaw: Math.PI / 2 });
  f.put(38, 43, { prop: 'bin', yaw: -Math.PI / 2 });
  f.put(5, 53, { prop: 'bin', yaw: Math.PI / 2 });
  f.put(38, 58, { prop: 'newsbox', yaw: -Math.PI / 2 });
  for (const z of [41, 44, 51, 57, 60]) f.put(21, z, { prop: 'dash', shift: [0.5, 0] });
  // Over the doors, the tower's name
  f.put(21, TOWER.z1 + 1, { prop: 'canopy:LUMEN TOWER', shift: [0.5, -0.5] });
  // The lobby: marble; columns, a reception desk, planters (a tree in each)
  const marble = (top: number, kind: BlockSpec['kind'] = 'block'): CellSpec => [{ ...slab, look: 'marble' }, { kind, bottom: 0, top, look: 'marble' }];
  for (const x of [12, 19, 24, 31]) for (const z of [14, 22, 30]) if (!(x === 12 && z === 14)) f.fill(x, z, x, z, marble(FULL));
  f.fill(16, 26, 27, 26, marble(1.1));
  for (const [x, z] of [[9, 33], [33, 33], [33, 19]]) {
    f.fill(x, z, x + 1, z + 1, [{ ...slab, look: 'marble' }, { kind: 'block', bottom: 0, top: 0.9, unseen: true }]);
    f.put(x, z, { prop: 'tub', shift: [0.5, 0.5] });
  }
  stairsUp(f, STAIRS.nw);
  // On the roof across the street, sweeping it; on the roof across the alley, looking in at the offices'
  // east windows (low, to see in under the lintels); asleep round the lobby
  f.put(41, 50, spotter(Math.PI / 2, 1.9, 13, 1.5, 0));
  f.put(41, 21, spotter(Math.PI / 2, 1.0, 13.5, 0.6, 2 * STOREY));
  f.put(17, 31, { enemy: 'hopper', alarm: true });
  f.put(27, 31, { enemy: 'hopper', alarm: true });
  f.put(22, 20, { enemy: 'rammer', alarm: true });
  f.put(14, 40, { enemy: 'hopper' });
  f.put(31, 42, { enemy: 'drone', height: 3 });
  f.put(22, 46, { enemy: 'sentry' });
  f.put(12, 50, { pickup: 'small' });
  f.put(33, 23, { pickup: 'small' });
  f.put(22, 58, { spawn: true });
  f.put(22, 34, { checkpoint: true });
  for (let x = 8; x <= 36; x++) f.put(x, 54, { trigger: 'street' });
  for (let x = 19; x <= 24; x++) f.put(x, 35, { trigger: 'lobby' });
  return f;
}

/** 2: the offices. */
function offices(n: number): Floor {
  const f = new Floor(n, 40, `lvl${n}`);
  shell(f, { n: windows, s: windows, w: windows, e: windows }, [carpet]);
  stairsIn(f, STAIRS.ne);
  // Cubicles: rows of low partitions (fabric on aluminium), west half
  const partition = low(1.3, 'fabric', carpet);
  for (const z of [12, 16, 20, 24, 28, 32]) {
    if (z >= 20) f.fill(9, z, 14, z, partition); // (clear of the stairwell, north-west)
    f.fill(17, z, 22, z, partition);
    for (const x of z >= 20 ? [9, 14, 17, 22] : [17, 22]) f.fill(x, z, x, z + 2, partition);
  }
  // Meeting rooms, east: walls to the ceiling, a door each
  for (const z0 of [25, 31]) {
    f.fill(26, z0, 34, z0, [wallTo(FULL)]);
    f.fill(26, z0, 26, z0 + 5, [wallTo(FULL)]);
    f.fill(26, z0 + 2, 26, z0 + 3, [carpet]);
    f.fill(29, z0 + 2, 31, z0 + 3, low(0.8, 'wood', carpet)); // the table
  }
  stairsUp(f, STAIRS.nw);
  f.put(20, 18, { enemy: 'sentry' });
  f.put(12, 30, { enemy: 'sentry' });
  f.put(30, 14, { enemy: 'drone', height: 2.5 });
  f.put(15, 10, { enemy: 'drone', height: 2.5 });
  f.put(24, 30, { enemy: 'hopper', alarm: true });
  f.put(24, 34, { enemy: 'rammer', alarm: true });
  f.put(30, 28, { pickup: 'big' }); // (in a meeting room)
  f.put(19, 26, { note: 'rays' });
  const top = stairTop(STAIRS.ne);
  f.put(top.x, top.z + 1, { checkpoint: true });
  for (const x of [top.x - 1, top.x]) f.put(x, top.z, { trigger: 'offices' });
  return f;
}

/** 1: the trading floor. */
function trading(n: number): Floor {
  const f = new Floor(n, 40, `lvl${n}`);
  shell(f, { n: windows, s: windows, w: windows, e: windows }, [carpet]);
  stairsIn(f, STAIRS.nw);
  // The core (the lifts, the washrooms), to the ceiling, in the middle of the north half
  f.fill(15, 7, 28, 21, [{ kind: 'wall', bottom: -SLAB, top: FULL, look: 'marble' }]);
  // Rows of desks south of it, each a long bench of screens (hop them, or keep low behind them); a way
  // down the middle and round the ends
  for (const z of [24, 28, 32]) {
    f.fill(9, z, 19, z, low(1.1, 'wood', carpet));
    f.fill(23, z, 33, z, low(1.1, 'wood', carpet));
  }
  stairsUp(f, STAIRS.ne);
  // Hung from the ceiling: off the core's front, sweeping the desks; and down the east side, looking up it
  f.fill(21, 22, 21, 22, [carpet, { kind: 'block', bottom: 4.6, top: FULL }]);
  f.put(21, 23, spotter(Math.PI, 2.0, 11, 4.4, 0));
  f.fill(35, 32, 35, 32, [carpet, { kind: 'block', bottom: 4.6, top: FULL }]);
  f.put(35, 31, spotter(0, 0.3, 9, 4.4, 0));
  f.put(12, 30, { enemy: 'sentry' });
  f.put(26, 34, { enemy: 'sentry' });
  f.put(17, 26, { enemy: 'hopper', alarm: true });
  f.put(30, 26, { enemy: 'hopper', alarm: true });
  f.put(8, 35, { enemy: 'rammer', alarm: true });
  f.put(33, 21, { enemy: 'drone', height: 2.5 });
  f.put(22, 35, { pickup: 'small' });
  f.put(35, 35, { pickup: 'small' });
  const top = stairTop(STAIRS.nw);
  f.put(top.x, top.z + 1, { checkpoint: true });
  for (const x of [top.x - 1, top.x]) f.put(x, top.z, { trigger: 'trading' });
  return f;
}

/** 3: the server floor. */
function servers(n: number): Floor {
  const f = new Floor(n, 40, `lvl${n}`);
  shell(f, { n: [wallTo(FULL)], s: [wallTo(FULL)], w: [wallTo(FULL)], e: [wallTo(FULL)] });
  stairsIn(f, STAIRS.nw);
  // Racks: long rows north to south, a way across the middle
  for (const x of [16, 19, 22, 25, 28, 31]) {
    f.fill(x, 9, x, 18, tall(2.3, 'rack'));
    f.fill(x, 22, x, 33, tall(2.3, 'rack'));
  }
  // Cooling units along the west wall
  for (const z of [22, 27]) f.fill(7, z, 8, z + 2, tall(1.6));
  stairsUp(f, STAIRS.sw);
  // Hung from the ceiling at the north end, sweeping down the aisles
  f.fill(23, 7, 23, 7, [slab, { kind: 'block', bottom: 4.6, top: FULL }]);
  f.put(23, 8, spotter(Math.PI, 1.1, 18, 4.4, 0));
  for (const [x, z] of [[20, 14], [26, 27], [17, 30]]) f.put(x, z, { enemy: 'mine', height: 1.5 });
  f.put(29, 20, { enemy: 'drone', height: 3 });
  f.put(14, 26, { enemy: 'hopper', alarm: true });
  f.put(33, 30, { enemy: 'hopper', alarm: true });
  f.put(34, 12, { pickup: 'small' });
  const top = stairTop(STAIRS.nw);
  f.put(top.x, top.z + 1, { checkpoint: true });
  for (const x of [top.x - 1, top.x]) f.put(x, top.z, { trigger: 'servers' });
  return f;
}

/** The atrium: the hole up through floor 4, over floor 3's garden. */
export const ATRIUM = { x0: 14, x1: 29, z0: 13, z1: 29 };

/** 4: the atrium's garden. */
function atrium(n: number): Floor {
  const f = new Floor(n, 40, `lvl${n}`);
  shell(f, { n: windows, s: windows, w: windows, e: windows }, [paved]);
  stairsIn(f, STAIRS.sw);
  // Trees (a trunk, a canopy of leaves you can stand on), benches, beds
  for (const [x, z] of [[17, 16], [26, 15], [21, 21], [16, 26], [27, 25]]) {
    f.fill(x, z, x, z, [paved, { kind: 'block', bottom: 0, top: 3.2, look: 'bark' }]);
    f.fill(x - 1, z - 1, x + 1, z + 1, [paved, { kind: 'platform', bottom: 3.2, top: 3.7, look: 'leaves' }]);
    f.fill(x, z, x, z, [paved, { kind: 'block', bottom: 0, top: 3.7, look: 'bark' }]);
  }
  for (const [x, z, w, d] of [[19, 13, 3, 0], [23, 28, 3, 0], [13, 20, 0, 2], [30, 21, 0, 2]]) f.fill(x, z, x + w, z + d, low(0.6, 'wood', paved));
  for (const [x, z] of [[11, 14], [32, 32]]) f.fill(x, z, x + 2, z + 1, low(1.0, 'leaves', paved)); // (hedges)
  stairsUp(f, STAIRS.ne);
  f.put(19, 24, { enemy: 'hopper', alarm: true });
  f.put(25, 19, { enemy: 'hopper', alarm: true });
  f.put(29, 29, { enemy: 'rammer', alarm: true });
  f.put(22, 17, { enemy: 'drone', height: 4 });
  f.put(24, 31, { pickup: 'small' });
  f.put(21, 21, { pickup: 'big' }); // up on the middle tree
  const top = stairTop(STAIRS.sw);
  f.put(top.x, top.z + 1, { checkpoint: true });
  for (const x of [top.x - 1, top.x]) f.put(x, top.z, { trigger: 'atrium' });
  return f;
}

/** 5: the balcony round the atrium. */
function balcony(n: number): Floor {
  const f = new Floor(n, 40, `lvl${n}`);
  shell(f, { n: windows, s: windows, w: windows, e: windows }, [carpet]);
  const A = ATRIUM;
  // The hole, a rail round it
  f.fill(A.x0 - 1, A.z0 - 1, A.x1 + 1, A.z1 + 1, [wallTo(1.1)]);
  f.fill(A.x0, A.z0, A.x1, A.z1, []);
  stairsIn(f, STAIRS.ne);
  // The balcony's broken: gaps to jump, west and south
  f.fill(7, 16, 13, 18, []);
  f.fill(17, 31, 19, 36, []);
  stairsUp(f, STAIRS.sw);
  // On the balcony's north side, looking down into the atrium
  f.put(21, 10, spotter(Math.PI, 1.0, 13, 1.4, -STOREY));
  f.put(10, 11, { enemy: 'sentry' });
  f.put(33, 31, { enemy: 'drone', height: 3 });
  f.put(9, 27, { enemy: 'hopper' });
  f.put(25, 33, { enemy: 'bomber', height: 4, alarm: true });
  f.put(35, 11, { pickup: 'small' });
  const top = stairTop(STAIRS.ne);
  f.put(top.x, top.z + 1, { checkpoint: true });
  for (const x of [top.x - 1, top.x]) f.put(x, top.z, { trigger: 'balcony' });
  return f;
}

/** 6: the gutted floor. */
function gutted(n: number): Floor {
  const f = new Floor(n, 48, `lvl${n}`);
  // No walls south or east: open to the sky; girders stand where they were
  shell(f, { n: windows, w: windows, s: null, e: null }, [bare]);
  for (let x = TOWER.x0; x <= TOWER.x1; x += 5) f.fill(x, TOWER.z1, x, TOWER.z1, pillar(undefined, 'girder', bare));
  for (let z = TOWER.z0; z <= TOWER.z1; z += 5) f.fill(TOWER.x1, z, TOWER.x1, z, pillar(undefined, 'girder', bare));
  stairsIn(f, STAIRS.sw);
  // The floor's split, wall to wall, the slab fallen in: planks across the middle of the gap you have to
  // watch (or a double jump); a hole beside it; a gap to jump on the south side; rubble
  f.fill(17, TOWER.z0 + 1, 21, TOWER.z1, []);
  f.fill(17, 22, 21, 23, [{ kind: 'platform', bottom: -0.3, top: 0, watched: true, look: 'planks' }]);
  f.fill(22, 12, 28, 18, []);
  f.fill(26, 29, 27, TOWER.z1, []);
  for (const [x, z, h] of [[14, 30, 1.2], [24, 23, 0.8], [31, 18, 1.4], [12, 22, 1.0]]) f.fill(x, z, x + 1, z + 1, low(h, 'rock', bare)); // rubble
  stairsUp(f, STAIRS.se);
  // A crane outside, a spotter on its jib, sweeping the south side
  f.fill(41, 42, 42, 43, [{ kind: 'block', bottom: -40, top: 9, group: 'crane', look: 'girder' }]);
  f.put(41, 42, spotter(1.15, 0.3, 20, 1.2, 0));
  f.put(23, 30, { enemy: 'drone', height: 3 });
  f.put(30, 33, { enemy: 'hopper', alarm: true });
  f.put(15, 14, { enemy: 'sentry' });
  f.put(29, 10, { enemy: 'bomber', height: 5 });
  f.put(13, 31, { pickup: 'small' });
  const top = stairTop(STAIRS.sw);
  f.put(top.x, top.z + 1, { checkpoint: true });
  for (const x of [top.x - 1, top.x]) f.put(x, top.z, { trigger: 'gutted' });
  return f;
}

/** The ledge round the outside of floor 7: up the east side (columns), along the north (rows). */
export const LEDGE = { x0: 38, x1: 39, z0: 4, z1: 5 };
/** The window cleaner's cradle, hung in a gap in the north ledge (columns), this far under the ledge. */
export const CRADLE = { x0: 26, x1: 28, drop: 1.0 };

/** 7: the ledge. */
function ledge(n: number): Floor {
  const f = new Floor(n, 40, `lvl${n}`);
  const solid: CellSpec = [wallTo(FULL)];
  shell(f, { n: solid, s: solid, w: solid, e: solid }, [bare]);
  stairsIn(f, STAIRS.se);
  // The ceiling's down: rubble to the ceiling round the stairs you come up, a hole through to the floor
  // below south-west, and the stairs up walled off in the north-west
  const rubble: CellSpec = [{ kind: 'wall', bottom: -SLAB, top: FULL, look: 'rock' }];
  f.fill(7, 23, 24, 36, []);
  f.fill(25, 7, 25, 36, rubble);
  f.fill(7, 22, 24, 22, rubble);
  f.fill(26, 7, 36, 20, rubble);
  stairsUp(f, STAIRS.nw);
  // Smashed windows: out on the east side, by the stairs; back in on the north
  f.fill(TOWER.x1, 35, TOWER.x1, 36, [bare]);
  f.fill(15, TOWER.z0, 16, TOWER.z0, [bare]);
  // The ledge: a cornice two cells wide, no rail; gaps where it's broken off, and the cradle hung in one
  const L = LEDGE;
  const sill: CellSpec = [{ kind: 'floor', bottom: -0.7, top: 0, look: 'concrete' }];
  f.fill(L.x0, L.z0, L.x1, TOWER.z1 - 1, sill);
  f.fill(TOWER.x0 + 2, L.z0, L.x1, L.z1, sill);
  f.fill(L.x0, 26, L.x1, 27, []);
  f.fill(L.x0, 13, L.x1, 14, []);
  f.fill(18, L.z0, 19, L.z1, []);
  f.fill(CRADLE.x0, L.z0, CRADLE.x1, L.z1, [{ kind: 'platform', bottom: -CRADLE.drop - 0.3, top: -CRADLE.drop, look: 'girder', group: `lvl${n}` }]);
  // The roofs next door, a spotter on each: east, looking across at the ledge; north, the same
  f.fill(42, 16, 45, 25, [{ kind: 'block', bottom: -9 * STOREY, top: 1.5, group: undefined }]);
  f.put(43, 20, spotter(Math.PI / 2, 1.2, 4.5, 1.2, 0));
  f.fill(30, 0, 36, 1, [{ kind: 'block', bottom: -9 * STOREY, top: 1.5, group: undefined }]);
  f.put(33, 0, spotter(Math.PI, 1.2, 4.5, 1.2, 0));
  // Out there: drones, a bomber; in the room with the stairs up, things asleep
  f.put(38, 30, { enemy: 'drone', height: 2 });
  f.put(22, 4, { enemy: 'drone', height: 2 });
  f.put(39, 8, { enemy: 'bomber', height: 4, alarm: true });
  f.put(20, 12, { enemy: 'hopper', alarm: true });
  f.put(15, 18, { enemy: 'rammer', alarm: true });
  f.put(22, 9, { pickup: 'big' });
  f.put(39, 20, { pickup: 'small' });
  const top = stairTop(STAIRS.se);
  f.put(top.x, top.z + 1, { checkpoint: true });
  for (const x of [top.x - 1, top.x]) f.put(x, top.z, { trigger: 'ledge' });
  return f;
}

/** The plant room's catwalk: how high, and where it runs (along a row from the west, then down a column). */
export const CATWALK = { top: 2.6, x0: 18, x1: 29, z0: 19, z1: 33 };

/** 8: the plant room. */
function plant(n: number): Floor {
  const f = new Floor(n, 40, `lvl${n}`);
  shell(f, { n: [wallTo(FULL)], s: windows, w: [wallTo(FULL)], e: windows }, [bare]);
  stairsIn(f, STAIRS.nw);
  // Pipes along the floor (hop them), chillers, the fan's housing
  const pipe = low(0.8, 'rust', bare);
  f.fill(14, 21, 27, 21, pipe);
  f.fill(24, 7, 24, 16, pipe);
  f.fill(7, 25, 12, 25, pipe);
  for (const [x0, z0, x1, z1] of [[15, 9, 17, 12], [25, 9, 28, 12], [8, 27, 11, 31], [13, 25, 16, 28]]) f.fill(x0, z0, x1, z1, tall(3.0, 'girder', bare));
  f.fill(19, 15, 22, 18, tall(4.2, 'rack', bare));
  // The catwalk: steps up at its west end, along, down the east side, steps down at its south end
  const C = CATWALK;
  // (the walkway first: what's put on it stands on it, not on the floor under it)
  const walkway: CellSpec = [{ kind: 'platform', bottom: C.top - 0.4, top: C.top, look: 'girder' }, bare];
  f.fill(14, C.z0, 15, C.z0 + 1, low(0.9, 'girder', bare));
  f.fill(16, C.z0, 17, C.z0 + 1, low(1.75, 'girder', bare));
  f.fill(C.x0, C.z0, C.x1, C.z0 + 1, walkway);
  f.fill(C.x1 - 1, C.z0 + 2, C.x1, C.z1, walkway);
  f.fill(C.x1 - 1, C.z1 + 1, C.x1, C.z1 + 1, low(1.75, 'girder', bare));
  f.fill(C.x1 - 1, C.z1 + 2, C.x1, C.z1 + 2, low(0.9, 'girder', bare));
  stairsUp(f, STAIRS.se);
  // Hung over the floor, sweeping it; mines down there; a gun on the catwalk
  f.fill(21, 23, 21, 23, [bare, { kind: 'block', bottom: 4.6, top: FULL }]);
  f.put(21, 24, spotter(Math.PI, 1.2, 9, 4.4, 0));
  for (const [x, z] of [[17, 23], [23, 28], [12, 34]]) f.put(x, z, { enemy: 'mine', height: 1.5 });
  f.put(C.x1, 27, { enemy: 'sentry' });
  f.put(20, 31, { enemy: 'hopper', alarm: true });
  f.put(33, 20, { enemy: 'hopper', alarm: true });
  f.put(25, 35, { enemy: 'rammer', alarm: true });
  f.put(30, 12, { enemy: 'drone', height: 3 });
  f.put(20, C.z0, { pickup: 'big' }); // (up on the catwalk)
  f.put(34, 9, { pickup: 'small' });
  const top = stairTop(STAIRS.nw);
  f.put(top.x, top.z + 1, { checkpoint: true });
  for (const x of [top.x - 1, top.x]) f.put(x, top.z, { trigger: 'plant' });
  return f;
}

/** RAY's floor: where its eight mirrors stand (columns, rows). */
export const MIRRORS: [number, number][] = [
  [21, 17], [15, 16], [28, 16], [11, 24],
  [28, 22], [13, 30], [17, 31], [27, 31],
];
/** Its mezzanine (the north side, a wall behind it), the dais in the middle (four steps up). */
export const MEZZANINE = { x0: 12, x1: 31, z0: 7, z1: 12, top: 3, wall: 7.5 };
export const DAIS = { x0: 16, x1: 27, z0: 18, z1: 28 };

/** 9: the top floor. */
function top(n: number): Floor {
  const f = new Floor(n, 40, `lvl${n}`);
  // Open to the sky: a parapet round the edge, a column at each corner
  shell(f, { n: [wallTo(1.0)], s: [wallTo(1.0)], w: [wallTo(1.0)], e: [wallTo(1.0)] }, [paved]);
  for (const [x, z] of [[TOWER.x0, TOWER.z0], [TOWER.x1, TOWER.z0], [TOWER.x0, TOWER.z1], [TOWER.x1, TOWER.z1]]) f.fill(x, z, x, z, [wallTo(4)]);
  stairsIn(f, STAIRS.se, [wallTo(1.0)]);
  const stone = (top: number): BlockSpec => ({ kind: 'floor', bottom: -SLAB, top, look: 'marble' });
  // The mezzanine, a rail along its front, and steps down off it at each end
  const M = MEZZANINE;
  f.fill(M.x0, M.z0, M.x1, M.z1, [stone(M.top)]);
  f.fill(M.x0, TOWER.z0, M.x1, TOWER.z0, [wallTo(M.wall)]);
  f.fill(M.x0, M.z1, M.x1, M.z1, [stone(M.top), { kind: 'wall', bottom: M.top, top: M.top + 0.8 }]);
  for (const x of [M.x0, M.x1 - 1]) {
    f.fill(x, M.z1, x + 1, M.z1, [stone(M.top)]);
    for (let i = 0; i < 8; i++) f.fill(x, M.z1 + 1 + i, x + 1, M.z1 + 1 + i, [stone(M.top - (i + 1) * STEP)]);
  }
  // The dais: stepped, four steps up all round
  const D = DAIS;
  for (let i = 0; i < 4; i++) f.fill(D.x0 + i, D.z0 + i, D.x1 - i, D.z1 - i, [stone((i + 1) * STEP)]);
  // Gantries (it leaps onto them; you can't get up)
  f.fill(7, 20, 9, 24, [{ kind: 'block', bottom: -SLAB, top: 2.6, look: 'girder' }]);
  f.fill(34, 13, 36, 17, [{ kind: 'block', bottom: -SLAB, top: 2.6, look: 'girder' }]);
  // Pillars (its shots break them) and planters
  let g = 0;
  for (const [x, z] of [[13, 19], [29, 19], [22, 30], [9, 31], [25, 15], [20, 34]]) f.fill(x, z, x + 1, z + 1, [paved, { kind: 'block', bottom: 0, top: 2.6, group: `${COVER}${g++}`, look: 'marble' }]);
  for (const [x, z, w, d] of [[12, 27, 2, 0], [29, 27, 2, 0], [11, 34, 3, 0], [24, 36, 3, 0], [7, 14, 0, 2]]) f.fill(x, z, x + w, z + d, low(1.1, 'leaves', paved)); // (hedges)
  // RAY: on its mezzanine to start, then the dais, the gantries, the south parapet's middle
  f.put(21, 11, { perch: 0 }); // (at the rail, to see down over it)
  f.put(21, 22, { perch: 1 });
  f.put(8, 22, { perch: 2 });
  f.put(35, 15, { perch: 3 });
  f.put(25, 35, { perch: 4 });
  for (const [x, z] of MIRRORS) f.put(x, z, { mirror: true });
  f.put(21, 31, { boss: 'ray' });
  f.put(25, 31, { stand: true }); // (you, for its cinematic: out on the floor, between a pillar and a mirror)
  // Before you're up, its gaze runs over the floor, held a moment at the head of the stairs
  f.put(14, 30, { gaze: 0, hold: true });
  f.put(30, 30, { gaze: 1 });
  f.put(33, 35, { gaze: 2, hold: true });
  const t = stairTop(STAIRS.se);
  f.put(t.x, t.z + 1, { checkpoint: true });
  return f;
}

/** RAY's floor, dressed (src/render/crown.ts): the sundial on top of the dais, the brass sun on the wall
 *  behind the mezzanine. */
export const CROWN_LAYOUT = {
  dial: { x: (DAIS.x0 + DAIS.x1 + 1) / 2, y: TOWER_TOP + 4 * STEP, z: (DAIS.z0 + DAIS.z1 + 1) / 2, r: 2.2 },
  emblem: { x: (MEZZANINE.x0 + MEZZANINE.x1 + 1) / 2, y: TOWER_TOP + MEZZANINE.top + 2.4, z: TOWER.z0 + 1 },
};

/** Its ceilings' lights (src/render/skyscraper.ts). */
export const SKYSCRAPER = { storey: STOREY, floors: FLOORS, slab: SLAB, x0: TOWER.x0 + 1, x1: TOWER.x1, z0: TOWER.z0 + 1, z1: TOWER.z1, prefix: 'lvl' };

const FLOOR_PLANS = [ground, trading, offices, servers, atrium, balcony, gutted, ledge, plant, top];

/** The story triggers that send CULL after the floors below: deleted there and then (two floors down and
 *  more, so you'd only see them go out of a window). */
export const FLOOR_CULLS: Record<string, string[]> = {
  balcony: ['lvl0', 'lvl1', 'lvl2'],
  gutted: ['lvl3', 'lvl4'],
  ledge: ['lvl5'],
  plant: ['lvl6'],
};

export const MISSION4_THEME = {
  skyTop: '#e8a040',
  skyHorizon: '#ffe0b0', // a hot afternoon
  fog: '#e8c89a',
  fogNear: 40,
  fogFar: 220,
  floor: '#8c8478', // polished stone
  wall: '#c9c2b4', // concrete
  platform: '#d8b040',
  block: '#b8b0a4',
  water: '#2aa8c0',
};

export const MISSION4_FLOORS: GridLevelSource[] = FLOOR_PLANS.map((plan, n) =>
  plan(n).source(n === 0 ? 'LINE OF SIGHT' : `LINE OF SIGHT ${n}`, n === 0 ? { part: false, theme: MISSION4_THEME, killY: -20 } : {}),
);

export const MISSION4: Level = {
  ...stackLevels(MISSION4_FLOORS.map((src, n) => raiseLevel(buildGridLevel(src), n * STOREY))),
  fallFar: 10, // (off the tower, or down two floors: back to the last checkpoint)
  // Downtown: the city close all round (blocks across the alleys, taller ones behind, towers over the top of
  // this one), down to the street everywhere (no floating), birds, dust in the sun
  // (no facades on the tower's own walls: wallsFrom past the top of it)
  scenery: {
    seed: 4,
    wallsFrom: 999,
    housesFrom: 6.5,
    trim: '#f0dcb4',
    birds: 14,
    dust: '#fff0c8',
    mesas: false,
    skyline: false,
    city: { alley: 5, lift: 20 },
    street: { y: -0.05, colour: '#6a6660' },
  },
};
