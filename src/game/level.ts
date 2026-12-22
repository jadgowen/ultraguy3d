// The test level: an arena with steps and a ledge, then a pit run over floating platforms.
// Plain data; src/render/world.ts turns it into meshes. Y is up, the arena's north door faces -Z.
import type { RunHazard } from './runHazards';
import type { Box, Vec3 } from './collision';
import type { BossSpawn } from './boss';
import type { EnemyKind, EnemySpawn } from './enemies';
import type { ChampSpec } from './champion';
import type { MinibossSpec } from './miniboss';
import type { RoomSpec, SwitchSpec, PadSpec } from './turn';
import type { CollapseSpec } from './collapse';
import type { SweepSpec } from './sweep';
import type { SliceSpec } from './slices';
import type { DriftSpec } from './drift';
import type { RangeSpot } from './range';
import type { PlateSpec } from './viewport';
import type { UnfoldSpec } from './unfold';
import type { SorterSpec } from './sorter';
import type { ProportionSpec } from './proportion';
import type { MiniSpec } from './minicity';
import type { DropshipSpec } from './dropship';
import type { IllusionSpec } from './illusion';
import type { GazeSpec, LoopSpec, VantageSpec } from './vantage';
import type { Rail } from './grind';
import type { MoverSpec, WatchSpec } from './watch';
import type { GlowSpec } from './glow';
import type { SheetSpec } from './sheets';
import type { SpringSpec } from './springs';
import type { DeepSpec } from './deep';
import type { WebSpec } from './web';
import type { CosmosSpec } from './cosmos';
import type { TipSpec, WeightPlate, WeightSpec } from './weights';

export type BlockKind = 'floor' | 'wall' | 'platform' | 'block';

export interface Block extends Box {
  kind: BlockKind;
  /** Culled ground: there only while UltraGuy is looking at it (CULL's doing). */
  watched?: boolean;
  /** Only there while there's light on it (Mission 5: src/game/glow.ts). */
  drawn?: boolean;
  /** A named group the story can delete on cue (a street culled out of the world). */
  group?: string;
  /** Breakable (a barricade): shots knock this much off it, and at 0 its group is gone. */
  breakable?: number;
  /** The Gravity Boots grip it: climb it as a wall, hang from it as a ceiling. */
  grip?: boolean;
  /** Part of a turning room (its id): it turns with the room (src/game/turn.ts). */
  room?: string;
  /** Cut by these of CLIP's sheets (src/game/sheets.ts): there only on their drawn side; or, `undrawn`, only on the
   *  other (a piece of the wireframe under the world). */
  sheets?: string[];
  undrawn?: boolean;
  /** A glitch barrier (CLIP's walls): solid, but the Clip Dash goes through it. */
  glitch?: boolean;
  /** A screen panel (Mission 8): the Viewport Gun's viewports go on it (src/game/viewport.ts). */
  screen?: boolean;
  /** ...and in the middle of it, wherever on it you aim. */
  snap?: boolean;
  /** A sorting belt (the Depth Works): it carries whatever stands on its top along at this velocity (m/s). */
  belt?: { x: number; z: number };
  /** A loose slab (Mission 2): it goes a moment after you're on it, and is back a while later (src/game/slices.ts). */
  loose?: boolean;
  /** Glass (Mission 8): solid to you, but you see through it, and the Viewport Gun's shots go through it. */
  glass?: boolean;
  /** Not drawn (something else draws it: DEPTH's tower). */
  unseen?: boolean;
  /** A barrier over a rail (a grind run's): grind into it and you crash through it (hurt, and slowed). */
  crash?: boolean;
  /** Drawn as this natural surface, not its kind's tiles (src/render/surfaces.ts). */
  look?: 'sand' | 'coral' | 'rock' | 'rust' | 'asphalt' | 'paving' | 'marble' | 'gravel' | 'boxcar' | 'girder' | 'planks' | 'mud' | 'bark' | 'reeds' | 'cobbles' | 'carpet' | 'fabric' | 'wood' | 'rack' | 'leaves' | 'concrete' | 'lab' | 'plate' | 'hazard';
  /** ...in this colour, if not its usual. */
  tone?: string;
}

/** A story trigger: walking into any of its areas fires it, once. */
export interface Trigger {
  id: string;
  areas: Box[];
}

/** Something placed by id: a thing to talk to or use, a developer note, a character, a prop. */
export interface Placed<K extends string = string> {
  id: K;
  pos: Vec3;
  /** Facing (0 faces -Z, up the map). */
  yaw: number;
}

export interface Checkpoint {
  /** Stand on the ground inside this box to reach the checkpoint. */
  area: Box | null;
  spawn: Vec3;
  yaw: number;
}

export interface PickupSpawn {
  /** Centre of the pickup. */
  pos: Vec3;
  big: boolean;
}

/** A shutter door. `axis` is the way you walk through it (the door is thin along it). */
export interface DoorSpec {
  box: Box;
  axis: 'x' | 'z';
}

/** How a stage looks: sky, fog and block colours (CSS colours). */
export interface Theme {
  skyTop: string;
  skyHorizon: string;
  fog: string;
  /** Where the fog starts and where you can't see past it (metres; default 45 and 140). */
  fogNear?: number;
  fogFar?: number;
  floor: string;
  wall: string;
  platform: string;
  block: string;
  water: string;
  /** The backface (Mission 8): flat grey, no textures, every edge drawn. */
  untextured?: boolean;
  /** ...in this (bright), if not the usual faint grey. */
  edges?: string;
  /** The sun, if not the usual high white noon: its colour, strength, and where it is from you (x, y, z). */
  sun?: { colour: string; intensity: number; from: [number, number, number] };
  /** Natural surfaces in place of the tiles: sand underfoot, rock for the walls (src/render/surfaces.ts). */
  surfaces?: { floor?: 'sand'; wall?: 'rock' };
  /** The sky's and the ground's light, if not the usual. */
  ambient?: { sky: string; ground: string; intensity: number };
}

export const DEFAULT_THEME: Theme = {
  skyTop: '#2a6fdb',
  skyHorizon: '#9fd8ff',
  fog: '#9fd8ff',
  floor: '#5b6b8c',
  wall: '#2f8f9d',
  platform: '#f2b233',
  block: '#c9cfd8',
  water: '#2aa8c0',
};

/** Hollows in the rock (src/game/cave.ts), and what lights them. */
export interface CaveSpec {
  hollows: Box[];
  /** Where the level's drawn some other way (the beach's map, the dome's): no cave rock. */
  voids: Box[];
  /** Rock left standing in them. */
  solids: Box[];
  lamps: { at: Vec3; colour: string; reach: number; power?: number }[];
  /** How bright it is with no lamp near, by place: the first box you're in counts (0 black, 1 day). */
  day: { box: Box; k: number }[];
}

/** Scenery round a stage (src/render/scenery.ts): nothing solid, all built from its blocks. */
export interface SceneryPlan {
  seed?: number;
  /** Walls at least this high get facades (default 18). */
  wallsFrom?: number;
  /** Buildings (blocks) at least this high get facades too (none, if not given). */
  housesFrom?: number;
  /** ...and no higher than this. */
  housesTo?: number;
  /** Floors at least this deep are buildings' roofs: windows down their sides (with them, when a roof's deleted). */
  roofsFrom?: number;
  /** The stone of window sills, bands and doorways. */
  trim?: string;
  /** Where the walls are left plain (no facade, no wires across): round a gate, so nothing crowds it. */
  clear?: { x0: number; x1: number; z0: number; z1: number }[];
  /** About how far apart the wires across are (m). */
  wireEvery?: number;
  birds?: number;
  /** More of the city past the stage's edges, and mesas far out (both on unless false). */
  skyline?: boolean;
  mesas?: boolean;
  /** Factory smokestacks among the skyline (how many), smoking. */
  stacks?: number;
  /** A river across the stage, this far down, under where there's nothing (Mission 2's, under the bridge). */
  river?: { y: number; colour: string; z0: number; z1: number };
  /** Chunks of the world drifting about in the void round the stage (how many). */
  debris?: number;
  /** The colour of the dust in the air. */
  dust?: string;
  /** Evening: about this share of the windows are lit (warm), the rest dark. */
  litWindows?: number;
  /** Reeds: the blocks this high are reed beds (stalks all over them), and tufts in the shallow water. */
  reeds?: { top: number; colour: string };
  /** The blocks this high are dead trees: bare branches out of their tops. */
  snags?: number;
  /** This group's platforms are a building's steel going up: columns under them down to the street. */
  girders?: string | string[];
  /**
   * A close-packed city round the stage instead of the far skyline (Mission 1's rooftops): the blocks next
   * door across an alley this wide, their roofs about level with the stage's (some under, some over), taller
   * blocks behind them, towers behind those, and the ends closed off, so the stage is in the city, not
   * floating over a plain.
   */
  city?: { alley: number; lift?: number };
  /** Big cubes hanging far out round the stage (how many), turning slowly: more rooms like these. */
  cubes?: number;
  /** The street, far below everything, this high. */
  street?: { y: number; colour: string };
  /** What the sea and the coast go round, if not the whole stage (Mission 3: its beach, not the caves under it). */
  frame?: { x0: number; x1: number; z0: number; z1: number };
  /** ...and another hole in the sea (its dome). */
  dry?: { x0: number; x1: number; z0: number; z1: number };
  /** The open sea, out to the horizon all round the stage (not over it), at this height. */
  sea?: { y: number; colour: string };
  /** A rocky coast round the stage (Mission 3's reef): crags along its walls, islands, headlands (src/render/coast.ts). */
  coast?: { shore: number };
  /** More marsh round the stage (Mission 5's): its water out to the horizon, dead trees crowding the walls,
   *  hummocks and dead forest out past them (src/render/bog.ts). */
  bog?: { y: number; water: string };
  /** NORMAL's fortress round the way through (Mission 6's): towers out of the cloud both sides and at both
   *  ends, beams over, the rooms hung from them on chains (src/render/fortress.ts). */
  fortress?: { clear: number; hangs: { x: number; y: number; z: number }[] };
  /** The edge of the world round the way through (Mission 7's): torn-off scraps of the world near, and past
   *  them the world not drawn yet, in wireframe (src/render/worldedge.ts). */
  edge?: { clear: number; wire: string };
  /** The camera's view round the way, from the inside (Mission 9's): frames widening away from the eye, lines
   *  from it through their corners, the depth buffer's slices between (src/render/viewframe.ts). */
  view?: { clear: number; widen: number };
  /** The viaduct a stage is up on, culled (the rail yard's): its other lines both sides out past the stage, its
   *  arches under the way, signal gantries over (src/render/viaduct.ts). */
  viaduct?: { clear: number; street: number };
  /** The world a hole was scooped out of, full size, round its rim (the walker's town: src/render/countryside.ts):
   *  the rim's height, the hole's half-width and its ends. */
  countryside?: { rim: number; half: number; z0: number; z1: number };
  /** VANTAGE's world round its stage: a cloud sea below, impossible towers, arches and stairs round about
   *  (src/render/escher.ts): the clouds' height, and how near and far from the way through they stand. */
  escher?: { clouds: number; near: number; far: number };
  /** Kelp swaying up off the floor where the water's deep (this colour), and bubbles rising. */
  kelp?: string;
  /** The reef's life on the sea floor: coral, anemones, starfish, schools of fish, shafts of light (src/render/reef.ts). */
  reef?: boolean;
}

export interface Level {
  name: string;
  theme?: Theme;
  blocks: Block[];
  spawn: Vec3;
  spawnYaw: number;
  /** Fall below this and you've fallen in a pit. */
  killY: number;
  /** Falling this far (from where you last stood, or the top of your jump) is a pit too: off a tower. */
  fallFar?: number;
  checkpoints: Checkpoint[];
  enemies: EnemySpawn[];
  pickups: PickupSpawn[];
  doors: DoorSpec[];
  /** Water: you can go in it, and jump higher and fall slower there. */
  water: Box[];
  /** Touch it to clear the stage (stages without a boss). */
  goal: Vec3 | null;
  /** Wakes when the door to its room locks behind you. Beat it to clear the stage. */
  boss: BossSpawn | null;
  /** Story triggers (see src/story/). */
  triggers?: Trigger[];
  /** Things to use: walk up, look at them, press the use button. */
  interacts?: Placed[];
  /** The Creator's developer notes, to collect. */
  notes?: Placed[];
  /** Characters standing around (Rivet, Pip...). */
  npcs?: Placed[];
  /** Home (src/game/home.ts): where Pip hides, and where the beach ball starts. */
  home?: { hides: Vec3[]; ball: Vec3; bounds: { x0: number; z0: number; x1: number; z1: number } };
  /** Furniture and the like: only drawn, but solid to you (src/game/dressing.ts). */
  dressing?: Box[];
  /** Scenery the story moves (Rivet's Hauler, his tow truck...). */
  props?: Placed[];
  /** Where enemies come from (FACE's collectors, from the deep). */
  spawners?: Vec3[];
  /**
   * Mission 3's power pylons (FACE's power): each one's `base` (where it's fixed, on a floor or hanging from a
   * ceiling) and `pos` (its crystal's middle, what you shoot: above its base, or below it if it hangs).
   */
  cores?: { pos: Vec3; base: Vec3 }[];
  /** RAY's tower (Mission 4): its lights, what patrols it, its great eye, its burning beam (src/game/watch.ts). */
  watch?: WatchSpec;
  /** FOG's marsh (Mission 5): lanterns, embers, lures, the dark, the chase (src/game/glow.ts). */
  glow?: GlowSpec;
  /** Things on tracks: lifts, cradles (src/game/watch.ts). */
  movers?: MoverSpec[];
  /** What the Ray Line can pull you to. */
  anchors?: Vec3[];
  /** The anchors swing you (on a rope) instead of pulling you to them (the rail yard). */
  swingAnchors?: boolean;
  /**
   * A grind run (the night line, src/levels/nightline.ts): rails all the way. Grinding's never slower than `min`
   * (you catch a rail at `catch` at least); the camera swings round behind you as you ride; falling, you're
   * drawn toward the rail under you; the Ray Line finds a hook ahead of you without your aiming at it.
   */
  grindRun?: { min: number; catch: number; hazards?: RunHazard[] };
  /** Turning rooms (Mission 6), and the switches on their walls that turn them. */
  rooms?: RoomSpec[];
  switches?: SwitchSpec[];
  /** Gravity pads on turning rooms' faces (Mission 6). */
  pads?: PadSpec[];
  /** NORMAL's weights, the plates they press, and the rooms it tips over with you in them (Mission 6: src/game/weights.ts). */
  weights?: WeightSpec[];
  weightPlates?: WeightPlate[];
  tips?: TipSpec[];
  /** The world's edge, collapsing toward you (Mission 7). */
  collapse?: CollapseSpec;
  /** CLIP's sheets, and what they cut (Mission 7). */
  sheets?: SheetSpec[];
  /** VERTEX's springs, its chase, and the city it brings down (Mission 1: src/game/springs.ts). */
  springs?: SpringSpec;
  /** The deep: slipstreams, FACE's skins, the flood, LURE; and you can swim (Mission 3: src/game/deep.ts). */
  deep?: DeepSpec;
  /** Mission 8's wire: cloths, strips of faces, knit walls (src/game/web.ts). */
  web?: WebSpec;
  /** Caves cut in the rock, for src/render/cavern.ts to draw: the hollows, what stands in them, the lights. */
  caves?: CaveSpec;
  /** The cut: the city sliced away behind you, a section at a time (Mission 2: src/game/sweep.ts). */
  sweep?: SweepSpec;
  /** EDGE's cuts across the way (Mission 2: src/game/slices.ts). */
  slices?: SliceSpec[];
  /** NORMAL's gravity bands, out on its walkways (Mission 6: src/game/drift.ts). */
  drifts?: DriftSpec[];
  /** The range's targets (the Hauler's beach): a board (an interact called 'range') starts them. */
  range?: RangeSpot[];
  /** Houses on the walls, a skyline past them, birds... */
  scenery?: SceneryPlan;
  /** Currents in the water (Mission 3): in one of these boxes, in the water, you're carried along. One that
   *  pushes up (a vent) lifts you; one with a `pulse` is only on for `on` seconds out of every `every`. */
  currents?: Current[];
  /** Spikes (the bottom of a pit): touch them and it's as if you fell. */
  spikes?: Box[];
  /** The Viewport Gun's in your hand instead of the blaster (Mission 8): fire and the blast button put up its
   *  two viewports. */
  viewports?: boolean;
  /** You're in Rivet's walker (src/game/walker.ts): big, slow, armoured, a cannon and a stomp, no tools. */
  walker?: boolean;
  /** A town shrunk to a toy (SCALE's): src/render/minicity.ts draws it; its boxes are unseen blocks. */
  minis?: MiniSpec[];
  /** What's been (or can be) made bigger in SCALE's town (src/game/proportion.ts). */
  proportion?: ProportionSpec;
  /** CULL's drop-ships (SCALE's town): walk into a place and one brings a wave (src/game/dropship.ts). */
  dropships?: DropshipSpec[];
  /** Machines bigger than they are anywhere else (SCALE's town, where you're a walker): how many times, by kind. */
  grown?: Partial<Record<EnemyKind, number>>;
  /** VANTAGE's world: bridges that are only there from one spot (forced perspective), and halls that loop. */
  vantages?: VantageSpec[];
  loops?: LoopSpec[];
  /** Watched (and shy) stones: there or not by where you look (src/game/vantage.ts). */
  gazes?: GazeSpec[];
  /** ...and its second half: toys, models, the endless stair, the glass, the fold (src/game/illusion.ts). */
  illusions?: IllusionSpec;
  /** The set being struck, out among the stars (Mission 9: src/game/cosmos.ts). */
  cosmos?: CosmosSpec;
  /** Rails to grind (the rail yard): land on one from the air (src/game/grind.ts). */
  rails?: Rail[];
  /** Cubes to carry about (their middles), and plates that open gates (src/game/viewport.ts). */
  cubes?: Vec3[];
  plates?: PlateSpec[];
  /** Scrub fields (the Depth Works): walk through one and your viewports are wiped; a cube can't get through
   *  one (it's taken back where it came from). Viewports go over them. */
  fields?: Box[];
  /** Sorting light, its eyes, and gates guarded by machines (the Depth Works: src/game/sorter.ts). */
  sorter?: SorterSpec;
  /** The Prologue: a page that folds open into a street (src/game/unfold.ts). */
  unfold?: UnfoldSpec;
  /** Its miniboss (src/game/miniboss.ts): a ringed fight of waves between you and its boss. */
  miniboss?: MinibossSpec;
  /** Its champion (src/game/champion.ts): one big thing of its own, between you and its boss. */
  champion?: ChampSpec;
}

const b = (kind: BlockKind, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Block => ({
  kind,
  min: { x: Math.min(x0, x1), y: Math.min(y0, y1), z: Math.min(z0, z1) },
  max: { x: Math.max(x0, x1), y: Math.max(y0, y1), z: Math.max(z0, z1) },
});

export const TEST_LEVEL: Level = {
  name: 'PROVING GROUND',
  spawn: { x: 0, y: 0, z: 8 },
  spawnYaw: 0,
  killY: -14,
  blocks: [
    // Arena
    b('floor', -12, -1, -12, 12, 0, 12),
    b('wall', -13, -1, -13, -12, 6, 13),
    b('wall', 12, -1, -13, 13, 6, 13),
    b('wall', -12, -1, 12, 12, 6, 13),
    b('wall', -12, -1, -13, -2, 6, -12), // north wall, left of the door
    b('wall', 2, -1, -13, 12, 6, -12), // north wall, right of the door
    b('wall', -2, 4, -13, 2, 6, -12), // over the door

    // Cover blocks
    b('block', -6, 0, -2, -4, 2, 0),
    b('block', -3, 0, 4, -1, 1, 6),
    b('block', 3, 0, -6, 5, 1.2, -4),

    // Steps up to the east ledge
    b('platform', 6, 0, 5, 9, 0.8, 8),
    b('platform', 9, 0, 5, 12, 1.6, 8),
    b('platform', 9, 0, 2, 12, 2.4, 5),
    b('block', 9, 0, -10, 12, 2.4, 2), // the ledge

    // Pit run: walls down into the dark, platforms over nothing
    b('wall', -6, -12, -42, -5, 6, -13),
    b('wall', 5, -12, -42, 6, 6, -13),
    b('platform', -1.5, -0.6, -16, 1.5, 0, -13.5),
    b('platform', -4, 0.2, -20.5, -1, 0.8, -18),
    b('platform', 1, 1.0, -25, 4, 1.6, -22.5),
    b('platform', -1.5, 0.4, -29.5, 1.5, 1.0, -27),

    // Landing on the far side
    b('floor', -5, -1, -42, 5, 0, -31.5),
    b('wall', -6, -1, -43, 6, 6, -42),
    b('block', -1, 0, -38, 1, 1.5, -36),
  ],
  checkpoints: [
    { area: { min: { x: -5, y: -1, z: -42 }, max: { x: 5, y: 1, z: -31.5 } }, spawn: { x: 0, y: 0, z: -33 }, yaw: 0 },
  ],
  enemies: [
    // Arena
    { kind: 'drone', pos: { x: 0, y: 3, z: -6 } },
    { kind: 'drone', pos: { x: 10, y: 4.6, z: -5 } },
    { kind: 'hopper', pos: { x: -7, y: 0.6, z: -7 } },
    { kind: 'hopper', pos: { x: 6, y: 0.6, z: -1 } },
    // Pit run: shot at while you jump
    { kind: 'drone', pos: { x: 0, y: 4, z: -22 } },
    { kind: 'drone', pos: { x: 2.5, y: 4.2, z: -29 } },
    // Far side
    { kind: 'hopper', pos: { x: -3, y: 0.6, z: -38.5 } },
    { kind: 'hopper', pos: { x: 3, y: 0.6, z: -39 } },
    { kind: 'drone', pos: { x: 0, y: 3.6, z: -40.5 } },
  ],
  pickups: [
    { pos: { x: 10.5, y: 2.75, z: -9 }, big: true }, // reward for climbing to the ledge
    { pos: { x: -5, y: 2.3, z: -1 }, big: false }, // on the cover block
    { pos: { x: 0, y: 1.8, z: -37 }, big: false }, // far side, on the block
  ],
  doors: [],
  water: [],
  goal: null,
  boss: null,
};

/** A current in the water (Mission 3's, and its vents). */
export interface Current {
  box: Box;
  push: Vec3;
  pulse?: { every: number; on: number; at: number };
}

/** Is this current running at this time? */
export function currentOn(c: Current, time: number): boolean {
  if (!c.pulse) return true;
  const k = (((time + c.pulse.at) % c.pulse.every) + c.pulse.every) % c.pulse.every;
  return k < c.pulse.on;
}
