// Levels drawn as text: a top-down map, one character per cell, north (-Z) at the top.
// A legend says what each character is: columns of blocks (floor, walls, floating platforms,
// ceilings) or things standing on another cell (enemies, pickups, spawn, checkpoint, door, goal).
// buildGridLevel turns the map into a Level, merging matching cells into as few boxes as it can.
import type { Box, Vec3 } from './collision';
import type { BossKind, BossSpawn } from './boss';
import type { EnemyKind, EnemySpawn } from './enemies';
import type { Block, BlockKind, Checkpoint, DoorSpec, Level, PathPoint, PickupSpawn, Placed, Theme, Trigger } from './level';

/** One box in a cell's column, from `bottom` to `top` metres. 'water' isn't solid: you swim in it. */
export interface BlockSpec {
  kind: BlockKind | 'water';
  bottom: number;
  top: number;
  /** Culled ground: there only while looked at. */
  watched?: boolean;
  /** A group the story can delete on cue. Ending in '#': one group per row (the '#' becomes the row). */
  group?: string;
  /** Breakable, with this much health (its group goes when it breaks). */
  breakable?: number;
  /** The Gravity Boots grip it (climb it, hang from it). */
  grip?: boolean;
  /** A glitch barrier: the Clip Dash goes through it. */
  glitch?: boolean;
  /** Solid but not drawn (an edge to the stage that something else is drawn for). */
  unseen?: boolean;
  /** Drawn as this natural surface (coral, rock, rusted plate), not its kind's tiles. */
  look?: 'sand' | 'coral' | 'rock' | 'rust' | 'asphalt' | 'paving' | 'marble' | 'gravel' | 'boxcar' | 'girder' | 'planks' | 'mud' | 'bark' | 'reeds' | 'cobbles' | 'carpet' | 'fabric' | 'wood' | 'rack' | 'leaves' | 'concrete';
}

/** A terrain cell: the boxes in its column. The first one is what you stand on. None is a pit. */
export type CellSpec = BlockSpec[];

/** Something placed on top of another cell (`on`, a terrain character). */
export type ThingSpec =
  /**
   * An enemy. `alarm`: asleep until a spotter nearby sees you. A spotter's `height` is its lens over the
   * street (`aim`: how high, in the world, its beam lands, if not on the street under it); `look` where the middle of its sweep points (0: up the map, turning anticlockwise seen from
   * above, so PI/2 is west), `arc` how wide it sweeps, `reach` how far out its beam lands.
   */
  | { on: string; enemy: EnemyKind; height?: number; alarm?: boolean; look?: number; arc?: number; reach?: number; aim?: number }
  | { on: string; pickup: 'small' | 'big' }
  | { on: string; spawn: true }
  | { on: string; checkpoint: true }
  | { on: string; door: true }
  | { on: string; goal: true }
  | { on: string; boss: BossKind }
  /** A story trigger: cells with the same id make one trigger. */
  | { on: string; trigger: string }
  /** Something to use (Rivet, the mission table...). yaw: which way it faces, 0 = up the map. */
  | { on: string; interact: string; yaw?: number }
  | { on: string; note: string }
  | { on: string; npc: string; yaw?: number }
  | { on: string; prop: string; yaw?: number; /** Moved off the cell's centre this far (metres, x and z). */ shift?: [number, number] }
  /** Enemy waves fly in from here, this high. */
  | { on: string; spawner: true; height?: number }
  /** A power pylon (Mission 3): on the floor, or hanging from the ceiling (`hang`) over it. */
  | { on: string; core: true; hang?: boolean }
  /** A point on RAY's gaze route (numbered in order); `hold`: it stares here a while. */
  | { on: string; gaze: number; hold?: boolean }
  /** Something the Ray Line can pull you to, this high over the terrain. */
  | { on: string; anchor: true; height?: number }
  /** RAY: a perch (in order: the first is where it starts), or one of its mirrors. */
  | { on: string; perch: number }
  | { on: string; mirror: true }
  /** RAY: where you stand for its cinematic. */
  | { on: string; stand: true }
  /** EDGE: the bed of one of the foundry's drop hammers. */
  | { on: string; hammer: true };

export interface GridLevelSource {
  name: string;
  theme?: Theme;
  /** Cell size in metres. */
  cell: number;
  killY: number;
  /** 0 faces north (up the map). */
  spawnYaw: number;
  doorHeight: number;
  doorThickness: number;
  terrain: Record<string, CellSpec>;
  things: Record<string, ThingSpec>;
  rows: string[];
  /** One piece of a level built from several (stackLevels): it needs no spawn of its own. */
  part?: boolean;
}

const DEFAULT_DRONE_HEIGHT = 3;

/**
 * A power pylon's size (Mission 3; drawn by src/render/face.ts PylonMeshes): its crystal's middle this far from its
 * base, its column (a solid) this wide and this tall. Its cables run out over the surface it's fixed to.
 */
export const PYLON_CORE = { crystal: 2.4, column: 0.9, columnHeight: 1.5, height: 3.4 };
/** Bombers fly higher: over the rooftops, where you have to look up for them. */
const DEFAULT_BOMBER_HEIGHT = 6;
const DEFAULT_SPOTTER_HEIGHT = 7;
const CHECKPOINT_REACH = 2; // cells around a checkpoint that count as reaching it

/** Height you stand at on this terrain (0 over a pit, for things that float). */
function standTop(spec: CellSpec): number {
  return spec.length ? spec[0].top : 0;
}

interface Rect {
  r0: number;
  c0: number;
  r1: number; // exclusive
  c1: number;
}

/** Greedy merge: covers the marked cells with as few rectangles as it can (rows first, then down). */
export function mergeCells(mask: boolean[][]): Rect[] {
  const rows = mask.length, cols = rows ? mask[0].length : 0;
  const used = mask.map((row) => row.map(() => false));
  const free = (r: number, c: number) => mask[r][c] && !used[r][c];
  const rects: Rect[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!free(r, c)) continue;
      let c1 = c + 1;
      while (c1 < cols && free(r, c1)) c1++;
      let r1 = r + 1;
      while (r1 < rows) {
        let ok = true;
        for (let k = c; k < c1 && ok; k++) ok = free(r1, k);
        if (!ok) break;
        r1++;
      }
      for (let rr = r; rr < r1; rr++) for (let k = c; k < c1; k++) used[rr][k] = true;
      rects.push({ r0: r, c0: c, r1, c1 });
    }
  }
  return rects;
}

export function buildGridLevel(src: GridLevelSource): Level {
  const { rows, cell } = src;
  if (!rows.length) throw new Error(`${src.name}: no rows`);
  const width = rows[0].length;
  rows.forEach((row, r) => {
    if (row.length !== width) throw new Error(`${src.name}: row ${r} is ${row.length} wide, expected ${width}`);
  });

  // Each cell's terrain (what's under a thing) and the things themselves.
  const terrainAt: string[][] = [];
  const things: { r: number; c: number; spec: ThingSpec }[] = [];
  rows.forEach((row, r) => {
    terrainAt.push(
      [...row].map((ch, c) => {
        if (ch in src.terrain) return ch;
        const t = src.things[ch];
        if (!t) throw new Error(`${src.name}: unknown character '${ch}' at row ${r}, column ${c}`);
        if (!(t.on in src.terrain)) throw new Error(`${src.name}: '${ch}' stands on unknown terrain '${t.on}'`);
        things.push({ r, c, spec: t });
        return t.on;
      }),
    );
  });

  const centre = (r: number, c: number, y: number): Vec3 => ({ x: (c + 0.5) * cell, y, z: (r + 0.5) * cell });
  const topAt = (r: number, c: number) => standTop(src.terrain[terrainAt[r][c]]);

  // Terrain: one mask per distinct box, merged.
  const byKey = new Map<string, { spec: BlockSpec; mask: boolean[][] }>();
  terrainAt.forEach((row, r) =>
    row.forEach((ch, c) => {
      for (const spec of src.terrain[ch]) {
        // Watched ground comes in one piece per row, so it goes a piece at a time
        const group = spec.group?.endsWith('#') ? `${spec.group.slice(0, -1)}${r}` : spec.group;
        const key = `${spec.kind}|${spec.bottom}|${spec.top}|${spec.watched ? `w${r}` : ''}|${group ?? ''}|${spec.breakable ?? ''}|${spec.grip ? 'g' : ''}|${spec.glitch ? 'x' : ''}|${spec.unseen ? 'u' : ''}|${spec.look ?? ''}`;
        let entry = byKey.get(key);
        if (!entry) {
          entry = { spec: { ...spec, group }, mask: rows.map(() => Array<boolean>(width).fill(false)) };
          byKey.set(key, entry);
        }
        entry.mask[r][c] = true;
      }
    }),
  );
  const blocks: Block[] = [];
  const water: Box[] = [];
  for (const { spec, mask } of byKey.values()) {
    for (const q of mergeCells(mask)) {
      const min = { x: q.c0 * cell, y: spec.bottom, z: q.r0 * cell };
      const max = { x: q.c1 * cell, y: spec.top, z: q.r1 * cell };
      if (spec.kind === 'water') water.push({ min, max });
      else {
        const block: Block = { kind: spec.kind, min, max };
        if (spec.watched) block.watched = true;
        if (spec.group) block.group = spec.group;
        if (spec.grip) block.grip = true;
        if (spec.glitch) block.glitch = true;
        if (spec.unseen) block.unseen = true;
        if (spec.look) block.look = spec.look;
        if (spec.breakable) block.breakable = spec.breakable;
        blocks.push(block);
      }
    }
  }

  let spawn: Vec3 | null = null;
  const enemies: EnemySpawn[] = [];
  const pickups: PickupSpawn[] = [];
  const checkpoints: Checkpoint[] = [];
  let goal: Vec3 | null = null;
  let bossAt: { r: number; c: number; kind: BossKind } | null = null;
  const triggers = new Map<string, Box[]>();
  const interacts: Placed[] = [];
  const notes: Placed[] = [];
  const npcs: Placed[] = [];
  const props: Placed[] = [];
  const spawners: Vec3[] = [];
  const cores: { pos: Vec3; base: Vec3 }[] = [];
  const gaze: { n: number; point: PathPoint }[] = [];
  const anchors: Vec3[] = [];
  const perches: { n: number; at: Vec3 }[] = [];
  const mirrors: Vec3[] = [];
  let stand: Vec3 | null = null;
  const hammers: Vec3[] = [];
  const doorMask = rows.map(() => Array<boolean>(width).fill(false));

  for (const { r, c, spec } of things) {
    const top = topAt(r, c);
    if ('enemy' in spec) {
      const y =
        spec.enemy === 'spotter' ? top + (spec.height ?? DEFAULT_SPOTTER_HEIGHT)
        : spec.enemy === 'drone' || spec.enemy === 'mine' ? top + (spec.height ?? DEFAULT_DRONE_HEIGHT)
        : spec.enemy === 'bomber' ? top + (spec.height ?? DEFAULT_BOMBER_HEIGHT)
        : spec.enemy === 'warden' ? top + 0.8
        : spec.enemy === 'splitter' ? top + 0.65
        : top + 0.55;
      const e: EnemySpawn = { kind: spec.enemy, pos: centre(r, c, y) };
      if (spec.alarm) e.alarm = true;
      if (spec.enemy === 'spotter') {
        e.ground = spec.aim ?? top;
        if (spec.look !== undefined) e.look = spec.look;
        if (spec.arc !== undefined) e.arc = spec.arc;
        if (spec.reach !== undefined) e.reach = spec.reach;
      }
      enemies.push(e);
    } else if ('pickup' in spec) {
      const big = spec.pickup === 'big';
      pickups.push({ pos: centre(r, c, top + (big ? 0.35 : 0.25)), big });
    } else if ('spawn' in spec) {
      if (spawn) throw new Error(`${src.name}: more than one spawn`);
      spawn = centre(r, c, top);
    } else if ('checkpoint' in spec) {
      const reach = CHECKPOINT_REACH * cell;
      const area: Box = {
        min: { x: c * cell - reach, y: top - 1, z: r * cell - reach },
        max: { x: (c + 1) * cell + reach, y: top + 3, z: (r + 1) * cell + reach },
      };
      checkpoints.push({ area, spawn: centre(r, c, top), yaw: src.spawnYaw });
    } else if ('door' in spec) {
      doorMask[r][c] = true;
    } else if ('goal' in spec) {
      goal = centre(r, c, top + 1.2);
    } else if ('boss' in spec) {
      if (bossAt) throw new Error(`${src.name}: more than one boss`);
      bossAt = { r, c, kind: spec.boss };
    } else if ('trigger' in spec) {
      const area: Box = { min: { x: c * cell, y: top - 1, z: r * cell }, max: { x: (c + 1) * cell, y: top + 4, z: (r + 1) * cell } };
      triggers.set(spec.trigger, [...(triggers.get(spec.trigger) ?? []), area]);
    } else if ('interact' in spec) {
      interacts.push({ id: spec.interact, pos: centre(r, c, top), yaw: spec.yaw ?? 0 });
    } else if ('note' in spec) {
      notes.push({ id: spec.note, pos: centre(r, c, top + 0.9), yaw: 0 });
    } else if ('npc' in spec) {
      npcs.push({ id: spec.npc, pos: centre(r, c, top), yaw: spec.yaw ?? 0 });
    } else if ('prop' in spec) {
      const pos = centre(r, c, top);
      if (spec.shift) {
        pos.x += spec.shift[0];
        pos.z += spec.shift[1];
      }
      props.push({ id: spec.prop, pos, yaw: spec.yaw ?? 0 });
    } else if ('core' in spec) {
      // Fixed to its floor (or to the ceiling over it): its crystal up off it, its column a solid
      const roof = spec.hang ? Math.min(...src.terrain[spec.on].filter((b) => b.bottom > top + 1).map((b) => b.bottom)) : NaN;
      if (spec.hang && !Number.isFinite(roof)) throw new Error(`${src.name}: a hanging pylon with no ceiling at ${r},${c}`);
      const base = centre(r, c, spec.hang ? roof : top);
      const up = spec.hang ? -1 : 1;
      cores.push({ base, pos: { ...base, y: base.y + up * PYLON_CORE.crystal } });
      const h = PYLON_CORE.column / 2, y0 = base.y, y1 = base.y + up * PYLON_CORE.columnHeight;
      blocks.push({ kind: 'block', unseen: true, min: { x: base.x - h, y: Math.min(y0, y1), z: base.z - h }, max: { x: base.x + h, y: Math.max(y0, y1), z: base.z + h } });
    } else if ('gaze' in spec) {
      gaze.push({ n: spec.gaze, point: { pos: centre(r, c, top + 1), hold: !!spec.hold } });
    } else if ('perch' in spec) {
      perches.push({ n: spec.perch, at: centre(r, c, top) });
    } else if ('mirror' in spec) {
      mirrors.push(centre(r, c, top));
    } else if ('stand' in spec) {
      stand = centre(r, c, top);
    } else if ('hammer' in spec) {
      hammers.push(centre(r, c, top));
    } else if ('anchor' in spec) {
      anchors.push(centre(r, c, top + (spec.height ?? 3)));
    } else if ('spawner' in spec) {
      spawners.push(centre(r, c, top + (spec.height ?? DEFAULT_DRONE_HEIGHT)));
    }
  }
  if (!spawn && !src.part) throw new Error(`${src.name}: no spawn`);

  const doors: DoorSpec[] = mergeCells(doorMask).map((q) => {
    const top = topAt(q.r0, q.c0);
    const half = src.doorThickness / 2;
    const wide = q.c1 - q.c0 >= q.r1 - q.r0; // spans across X, so you walk through along Z
    const cx = ((q.c0 + q.c1) / 2) * cell, cz = ((q.r0 + q.r1) / 2) * cell;
    return wide
      ? { axis: 'z' as const, box: { min: { x: q.c0 * cell, y: top, z: cz - half }, max: { x: q.c1 * cell, y: top + src.doorHeight, z: cz + half } } }
      : { axis: 'x' as const, box: { min: { x: cx - half, y: top, z: q.r0 * cell }, max: { x: cx + half, y: top + src.doorHeight, z: q.r1 * cell } } };
  });

  let boss: BossSpawn | null = null;
  if (bossAt) {
    // The boss's room: every cell you can walk to from the boss without going through a door,
    // a wall or a pit. He warps between its floor cells of the same height as his.
    const home = terrainAt[bossAt.r][bossAt.c];
    const passable = (r: number, c: number) => {
      if (doorMask[r][c]) return false;
      const spec = src.terrain[terrainAt[r][c]];
      return spec.length > 0 && spec[0].top < standTop(src.terrain[home]) + 2;
    };
    const seen = rows.map(() => Array<boolean>(width).fill(false));
    const queue: [number, number][] = [[bossAt.r, bossAt.c]];
    seen[bossAt.r][bossAt.c] = true;
    const arena: Vec3[] = [];
    while (queue.length) {
      const [r, c] = queue.shift()!;
      if (terrainAt[r][c] === home) arena.push(centre(r, c, topAt(r, c)));
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nr = r + dr, nc = c + dc;
        if (nr < 0 || nc < 0 || nr >= rows.length || nc >= width || seen[nr][nc] || !passable(nr, nc)) continue;
        seen[nr][nc] = true;
        queue.push([nr, nc]);
      }
    }
    // A boss in water (Tide) sits at its surface; one on land, on the floor. FACE, underwater, on the floor too.
    const wet = bossAt.kind === 'face' ? undefined : src.terrain[home].find((b) => b.kind === 'water');
    boss = { kind: bossAt.kind, pos: centre(bossAt.r, bossAt.c, wet ? wet.top : topAt(bossAt.r, bossAt.c)), arena };
    if (perches.length) boss.perches = perches.sort((a, b) => a.n - b.n).map((p) => p.at);
    if (mirrors.length) boss.mirrors = mirrors;
    if (stand) boss.stand = stand;
    if (hammers.length) boss.hammers = hammers;
  }

  return { name: src.name, theme: src.theme, blocks, spawn: spawn ?? { x: 0, y: 0, z: 0 }, spawnYaw: src.spawnYaw, killY: src.killY, checkpoints, enemies, pickups, doors, water, goal, boss,
    triggers: [...triggers].map(([id, areas]): Trigger => ({ id, areas })), interacts, notes, npcs, props,
    ...(spawners.length ? { spawners } : {}),
    ...(cores.length ? { cores } : {}),
    ...(gaze.length ? { gaze: gaze.sort((a, b) => a.n - b.n).map((p) => p.point) } : {}),
    ...(anchors.length ? { anchors } : {}) };
}

/** A level moved up (or down) by `dy`: everything in it. */
export function raiseLevel(l: Level, dy: number): Level {
  const up = (p: Vec3): Vec3 => ({ ...p, y: p.y + dy });
  const box = <T extends Box>(b: T): T => ({ ...b, min: up(b.min), max: up(b.max) });
  return {
    ...l,
    blocks: l.blocks.map(box),
    spawn: up(l.spawn),
    checkpoints: l.checkpoints.map((c) => ({ ...c, area: c.area && box(c.area), spawn: up(c.spawn) })),
    enemies: l.enemies.map((e) => ({ ...e, pos: up(e.pos), ...(e.ground !== undefined ? { ground: e.ground + dy } : {}) })),
    pickups: l.pickups.map((p) => ({ ...p, pos: up(p.pos) })),
    doors: l.doors.map((d) => ({ ...d, box: box(d.box) })),
    water: l.water.map(box),
    goal: l.goal && up(l.goal),
    boss: l.boss && {
      ...l.boss,
      pos: up(l.boss.pos),
      arena: l.boss.arena.map(up),
      ...(l.boss.perches ? { perches: l.boss.perches.map(up) } : {}),
      ...(l.boss.mirrors ? { mirrors: l.boss.mirrors.map(up) } : {}),
      ...(l.boss.stand ? { stand: up(l.boss.stand) } : {}),
      ...(l.boss.hammers ? { hammers: l.boss.hammers.map(up) } : {}),
    },
    triggers: l.triggers?.map((t) => ({ ...t, areas: t.areas.map(box) })),
    interacts: l.interacts?.map((p) => ({ ...p, pos: up(p.pos) })),
    notes: l.notes?.map((p) => ({ ...p, pos: up(p.pos) })),
    npcs: l.npcs?.map((p) => ({ ...p, pos: up(p.pos) })),
    props: l.props?.map((p) => ({ ...p, pos: up(p.pos) })),
    gaze: l.gaze?.map((p) => ({ ...p, pos: up(p.pos) })),
    anchors: l.anchors?.map(up),
  };
}

/** Levels laid on top of each other (a tower's floors): the first one's name, theme, spawn and kill height. */
export function stackLevels(levels: Level[]): Level {
  const [first] = levels;
  const all = <T,>(f: (l: Level) => T[] | undefined): T[] => levels.flatMap((l) => f(l) ?? []);
  const bosses = levels.filter((l) => l.boss);
  if (bosses.length > 1) throw new Error(`${first.name}: more than one boss`);
  return {
    ...first,
    blocks: all((l) => l.blocks),
    checkpoints: all((l) => l.checkpoints),
    enemies: all((l) => l.enemies),
    pickups: all((l) => l.pickups),
    doors: all((l) => l.doors),
    water: all((l) => l.water),
    goal: levels.find((l) => l.goal)?.goal ?? null,
    boss: bosses[0]?.boss ?? null,
    triggers: all((l) => l.triggers),
    interacts: all((l) => l.interacts),
    notes: all((l) => l.notes),
    npcs: all((l) => l.npcs),
    props: all((l) => l.props),
    gaze: all((l) => l.gaze),
    anchors: all((l) => l.anchors),
  };
}
