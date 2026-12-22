// The whole game state and one fixed step of it. Pure logic: main.ts feeds it input,
// draws what it holds, and plays the events it reports.
// What each part of a step does is in src/game/sim/ (functions of a Sim): machines, bosses, champs, weapons, rails, rooms,
// tricks, town, weather, works, story. (What's in here without `private` may still only be for them.)
import { FINALE, SKIP_AFTER } from './finale';
import { ALL_TOOLS, type ToolId } from './tools';
import { type Champ, champSolids, createChamp, resetChamp } from './champion';
import { type MinibossSpec, fieldPosts, inField as inMiniField } from './miniboss';
import { type Blow, airborne, takeBlow } from './react';
import { type BladeState, createBlade, type SlashWave } from './blade';
import { edgeParried } from './edge';
import { type SweepState, createSweep } from './sweep';
import { type SliceNow } from './slices';
import { type Pod, createFace, popPod } from './face';
import { raySunned } from './ray';
import { type MoverSpec, type Sight, WATCH, type SeenState, createSeen, moverAt } from './watch';
import { LINE, type LinePull, clearLine, hookLock, lineTarget } from './line';
import { type Boss, bossCentre, bossDef, bossRadius, createBoss, damageBoss, tangible } from './boss';
import { type GlowState, createGlow, resetGlow } from './glow';
import { HALL_NET, linedUp } from './normal';
import { type PlateState, type TipSpec, type Weight, createPlate, createWeight, weightSolid } from './weights';
import { type Grip, gripStep } from './boots';
import { type CollapseState, clipBox, createCollapse, resetCollapse } from './collapse';
import { type ClipDashState, createClipDash, phasing, stepClipDash, tryClipDash } from './clipdash';
import { LAST, cageBox } from './clip';
import { type Sheet, createSheet, cutBlock, resetSheet } from './sheets';
import { meshCentre, meshLoose } from './meshboss';
import { type ClothSpec, WEB, type WebState, createWeb, looseThreads, webWalls } from './web';
import { COSMOS, type CosmosState } from './cosmos';
import { FIELD_MIDDLE, type VoidState, type VoidTile, breakAtOnce, createVoid, isVoidLevel, resetHall, tileSolid } from './cullArena';
import { type RoomState, SEAL, TURN, type Turn, createRoom, inRoomNow, startTurn, turnEase } from './turn';
import { type Box, type Vec3, bodyBox, boxesOverlap, moveAndCollide, rayVsBox, v3 } from './collision';
import { type Door, createDoor, doorSolid, stepDoor } from './doors';
import { RULES, type Rules, hitTakes } from './difficulty';
import { type Enemy, type EnemyShot, EYE, HEAVY, eyeOpen, splitPieces, createEnemy, damageEnemy } from './enemies';
import { type Dressing, dressingNow, dressingOf } from './dressing';
import type { Block, Checkpoint, Level } from './level';
import { currentOn } from './level';
import { edgesLit, isEdge } from './cullFull';
import { type Pickup, healAmount, placedPickup, rollDrop, stepPickup, touchesPlayer } from './pickups';
import { type DriftSpec, driftAt } from './drift';
import { type DeepState, resetDeep } from './deep';
import { SPRINGS, type SpringState, resetSprings } from './springs';
import { BALL, type BallState, type SeekState, createBall, createSeek, startSeek } from './home';
import { RANGE, type RangeState, createRange, startRange, stepRange } from './range';
import { BOLTS, type Levels, NO_LEVELS, type TrackId, UPGRADE, type UpgradeId, boltValue, lifeAt, plated, powerAt, rollBolts, shellAt } from './upgrades';
import { type PlayerState, type StepEvents, TUNING, type Tuning, bodyOf, createPlayer, eyeHeight, lookDir, stepPlayer, wishDir } from './player';
import { type WatchState, createWatch } from './culling';
import { type BubbleBomb } from './bubble';
import { type SparkRing } from './ring';
import { BLAST, CHARGE, type Hittable, type Shot, assistTarget, stepShot } from './shots';
import { CRIT, type Lockable, OVERDRIVE, isCrit, steer } from './overdrive';
import { type Arsenal, MAX_ENERGY, type WeaponId, createArsenal, cycled, energyOf, neediest } from './weapons';
import { type UnfoldState, createUnfold, fellProp, flatInput, unfolded } from './unfold';
import { FOCUS, type LightPath } from './sorter';
import { type Cube, type ViewportState, beltUnder, createCube, createViewports, cubeBox, inField } from './viewport';
import { FUEL, type MiniSpec, miniFall, toppleTime } from './minicity';
import { DROPSHIP, type Dropship, hitDropship, shipUp } from './dropship';
import { type Rocket, WALKER, type WalkerState, createWalker, walkerHit } from './walker';
import { type GrindState, type Rail, tryCatch } from './grind';
import { type RunHazard } from './runHazards';
import { SPLINE, splineRails } from './spline';
import type { ExState } from './ex';
import { PENROSE, penroseInReach } from './penrose';
import { type Fold, type Glass, type Model, type Toy, createFold, createGlass, createModel, toyAt } from './illusion';
import { type ScaleRing } from './scale';
import { type Express, type Hammer, type Resizing, SHRINK, type Stretch, resizeAt } from './proportion';
import {
  CLEAR_TIME, CLIP_WALL, COLLECTORS, CORE, COVER, DEATH_TIME, GOAL_REACH, HEAL_TICK, INVULN_TIME, KNOCKBACK, MAX_HP, MUZZLE_OFFSET,
  PIT_DAMAGE, RUN, SHELL, THIRD_ARM,
} from './sim/numbers';
import { type SimEvent, type SimInput } from './sim/events';
import { checkPads, hitSwitch, holdFall, resetRooms, switchList, updateRooms, updateWeights, wholeHall } from './sim/rooms';
import { backOnCircuit, bendJump, crashes, leanDown, leaveRail, railMagnet, rideRail, stepHazards } from './sim/rails';
import { hitPicture, standingOn, startCosmos, startVantage, stepVantage, toyRoom, updateCosmos } from './sim/tricks';
import {
  backOnIsland, chipBarricade, dropHealth, foldEnemies, notCaught, rewindSweep, startDeep, startSprings, stepMovers, updateCollapse,
  updateCulling, updateDeep, updateGlow, updateLoose, updateSheets, updateSlices, updateSprings, updateSweep, updateUnfold, updateWatch,
  updateWeb, wirePlate,
} from './sim/weather';
import { focused, gateOpen, stepCubes, stepSorter, throughViewports } from './sim/works';
import { endOverdrive, fireLine, handleFire, pullLine, updateBlade, updateBubbles, updateRing } from './sim/weapons';
import { quietProportion, rocketLocks, shellBurst, startProportion, stepResize, updateWalker, walkerMoves } from './sim/town';
import { freshWall, stepChampion, stepMini, wallEyes } from './sim/champs';
import { bossExtras, bossStep } from './sim/bosses';
import { backOnSquare, blowMine, hitRangeTarget, punt, standingCheckpoint, stepArena, updateCores, updateHome, updateShell, updateStory } from './sim/story';
import { stepMachines } from './sim/machines';

export type { SimEvent, SimInput } from './sim/events';
export { CLEAR_TIME, CLIP_WALL, COLLECTORS, CORE, COVER, DEATH_TIME, INVULN_TIME, KNOCKBACK, MAX_HP, MUZZLE_OFFSET, PIT_DAMAGE, RUN, SHELL, THIRD_ARM, VICTORY_TIME } from './sim/numbers';
export { ALL_TOOLS, type ToolId };

export class Sim {
  player: PlayerState;
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  enemyShots: EnemyShot[] = [];
  /** A broken splitter's pieces, joining at the next step (so hit indices this step stay right). */
  pieces: Enemy[] = [];
  pickups: Pickup[] = [];
  /** The range's targets and clock, if this place has one (src/game/range.ts). */
  readonly range: RangeState | null;
  /** Hide and seek with Pip, and the beach ball, at home (src/game/home.ts). */
  readonly seek: SeekState | null;
  readonly ball: BallState | null;
  /** The gravity band you're in (Mission 6), if any. */
  drift: DriftSpec | null = null;
  /** Mission 1: the coils, VERTEX leading you on, its shockwaves (src/game/springs.ts). */
  springs: SpringState | null = null;
  /** Mission 3: the caves (src/game/deep.ts), and all the water there is now (the flood's too). */
  deep: DeepState | null = null;
  water: Box[] = [];
  /** Rivet's upgrades, fitted (src/game/upgrades.ts). */
  readonly upgrades: Set<UpgradeId>;
  /** Machines drop bolts (the story). */
  readonly boltDrops: boolean;
  /** The player's movement, with the High Kick' higher double jump if fitted. */
  tuning: Tuning = TUNING;
  doors: Door[] = [];
  /** Furniture, people: solid to you alone (src/game/dressing.ts). */
  readonly dressing: Dressing[];
  boss: Boss | null = null;
  ring: SparkRing | null = null;
  bubbles: BubbleBomb[] = [];
  arsenal: Arsenal;
  hp = MAX_HP;
  /** What Rivet's levelled up (src/game/upgrades.ts): more life, more shell, a harder hit. */
  levels: Levels = { ...NO_LEVELS };
  get maxHp(): number { return lifeAt(this.levels.armour, MAX_HP); }
  get maxShell(): number { return shellAt(this.levels.shield, SHELL.max); }
  get power(): number { return powerAt(this.levels.damage) * this.rules.dealt; }
  /** How hard it is (src/game/difficulty.ts): the file's, and it can change as you play. */
  rules: Rules = RULES.normal;
  /** A boss as CULL's drawn it since (src/game/ex.ts): whether this is one, and what it's drawn. */
  exMode = false;
  ex: ExState | null = null;
  /** Goes down and gets straight back up, this many times (SURVIVAL's sticky tape). */
  spare = 0;
  /** The Ultra Blast's wait, times this (its sharpener). */
  blastK = 1;
  /** This many more of them at a time can go for you (SURVIVAL, as it goes on). */
  bolder = 0;
  /** Health still to tick in from capsules. */
  healing = 0;
  invuln = 0;
  /** >0 while the death sequence plays. */
  dying = 0;
  /** >0 while STAGE CLEAR shows. */
  winning = 0;
  checkpoint: Checkpoint;
  time = 0;
  /** Reported since the last drain(). */
  events: SimEvent[] = [];
  fireCooldown = 0;
  /** Third-person view: shots come from Ultraguy's arm and aim along the camera's line. */
  thirdPerson = false;
  /** Where the third-person camera is (set by main each frame). */
  viewOrigin: Vec3 | null = null;
  /** After STAGE CLEAR: start the stage over (true), or report 'stageDone' and stop (false). */
  restartAfterClear = true;
  /** The stage is over and the game has moved on: nothing steps any more. */
  finished = false;
  /** Aim assist (phones): radians off the crosshair a target can be and still pull your shots. 0 = off. */
  aimAssist = 0;
  /** OVERDRIVE's meter, 0..1 (full: ready); seconds of it left while it's on; what it's locked on to. */
  ultra = 0;
  overdrive = 0;
  lock: Lockable | null = null;
  lockLost = 0;
  /** The blaster's heat, 0..1; overheated (locked out till it's cooled all the way). */
  heat = 0;
  overheated = false;
  /** Seconds since the last bolt (it starts cooling a moment after). */
  sinceBolt = 0;
  /** Seconds till the Ultra Blast can fire again. */
  blastWait = 0;
  private healTimer = 0;
  private cleared = false;
  solidsNow: Box[] = [];
  /** Tools he has (the Vertex Boots give the double jump). */
  readonly tools: Set<ToolId>;
  /** Watched ground's state, by block. */
  readonly watch = new Map<Block, WatchState>();
  /** Cull groups deleted from the world. */
  readonly culled = new Set<string>();
  /** Groups to delete the moment nobody's looking at them. */
  readonly cullPending = new Set<string>();
  /** Story triggers already fired. */
  readonly fired = new Set<string>();
  /** Developer notes picked up (here or in an earlier play). */
  readonly notesTaken: Set<string>;
  /** Characters who aren't here right now (Pip, taken by the fog): nothing to talk to. */
  readonly away = new Set<string>();
  /** What the use button would use right now (null: nothing in reach). */
  useTarget: string | null = null;
  /** The Viewport Gun's viewports (Mission 8; null: you've the blaster), cubes, and which plates are down. */
  viewports: ViewportState | null = null;
  cubes: Cube[] = [];
  plateDown: boolean[] = [];
  /** The sorting light's paths now, how charged each eye is, gates an eye or a cleared room has opened for good. */
  lights: LightPath[] = [];
  eyes: number[] = [];
  readonly openGates = new Set<string>();
  /** Focus: seconds left, and whether it's on. */
  focus: { left: number; on: boolean } = { left: FOCUS.time, on: false };
  burnWait = 0;
  /** How hard you last came down. */
  landed = 0;
  /** Plates that latch, once pressed: their gates stay open. */
  latched = new Set<number>();
  /** CULL's sweep, on a level deleted behind you on the clock (Mission 2). */
  sweep: SweepState | null = null;
  /** Barricades' health, by group. */
  readonly barricades = new Map<string, number>();
  /** The Edge Blade. */
  readonly blade: BladeState = createBlade();
  /** The third cut's waves of light, in flight (src/render/slashWave.ts draws them); and the next, about to go. */
  readonly slashWaves: SlashWave[] = [];
  waveIn = 0;
  /** The Ray Line, while it's pulling you. */
  line: LinePull | null = null;
  lineCooldown = 0;
  /**
   * Mission 3's shield cores: still lying there, shot to pieces (FACE can't have it), or taken by FACE. Breaking
   * them is up to you: any left can be taken, and each one taken thickens its shell. (Kept through a retry.)
   */
  readonly cores: { pos: Vec3; base: Vec3; state: 'here' | 'broken' | 'lost'; hp: number; flash: number }[];
  collectorTimer: number = COLLECTORS.first;
  /** The Aegis Shell's armour, and seconds until it starts refilling. */
  shell = 0;
  shellWait = 0;
  shellTick = 0;
  /** Turning rooms (Mission 6): their boxes, switches and turns so far. */
  readonly rooms: RoomState[] = [];
  /** A room turning now with you (and NORMAL) inside: where you were when it started. */
  carry: { room: RoomState; chest: Vec3 | null; byYou: boolean; pad?: { from: Vec3; to: Vec3; tip?: boolean } } | null = null;
  /** NORMAL's weights, their plates, and the rooms it tips (src/game/weights.ts). */
  readonly weights: Weight[] = [];
  readonly plates: PlateState[] = [];
  readonly tips: { spec: TipSpec; t: number; done: boolean }[] = [];
  /** NORMAL's hall: the Gravity Boots, dropped on the floor (half beaten), till you pick them up. */
  boots: Vec3 | null = null;
  /** What the Gravity Boots are doing (null: nothing). */
  grip: Grip = null;
  /** The world's edge, on a level where it collapses (Mission 7). */
  collapse: CollapseState | null = null;
  /** The Prologue, flat and then not (src/game/unfold.ts). */
  unfold: UnfoldState | null = null;
  /** Machines whose bit of street isn't up yet. */
  folded: Enemy[] = [];
  /** The wire (Mission 8), the cloth you're on of it, and how fast it's rising under you. */
  web: WebState | null = null;
  onCloth: ClothSpec | null = null;
  /** CLIP's sheets across the stage (its own two, on its island, are its). */
  sheets: Sheet[] = [];
  /** The Clip Dash. */
  readonly clipDash: ClipDashState = createClipDash();
  /** Glitch barriers standing now (the Clip Dash goes through them). */
  private glitchNow: Box[] = [];
  /** CULL's arena (Mission 9): the hall, and then the field of tiles it breaks into. */
  readonly arena: VoidState | null = null;
  private readonly arenaTiles = new Map<Block, VoidTile>();

  constructor(
    readonly level: Level,
    readonly rng: () => number = Math.random,
    /** Boss weapons already won (from the save). */
    weapons: readonly WeaponId[] = [],
    /** Tools he has (default: everything so far) and notes already found. */
    opts: { tools?: readonly ToolId[]; notes?: readonly string[]; upgrades?: readonly UpgradeId[]; levels?: Readonly<Levels>; bolts?: boolean } = {},
  ) {
    this.dressing = dressingOf(level);
    // In the walker you've none of your own kit: it's the walker's guns and feet
    this.tools = new Set(level.walker ? [] : opts.tools ?? ALL_TOOLS);
    this.upgrades = new Set(opts.upgrades ?? []);
    this.levels = { ...NO_LEVELS, ...opts.levels };
    this.hp = this.maxHp;
    this.boltDrops = opts.bolts ?? false;
    this.retune();
    this.range = level.range ? createRange(level.range) : null;
    this.seek = level.home ? createSeek(level.home.hides) : null;
    this.ball = level.home ? createBall(level.home.ball) : null;
    this.notesTaken = new Set(opts.notes ?? []);
    this.cores = (level.cores ?? []).map((k) => ({ pos: { ...k.pos }, base: { ...k.base }, state: 'here' as 'here' | 'broken' | 'lost', hp: CORE.hp, flash: 0 }));
    this.shell = this.tools.has('aegisShell') ? this.maxShell : 0;
    for (const b of level.blocks) if (b.watched) this.watch.set(b, createWatch());
    this.arsenal = createArsenal(weapons);
    this.checkpoint = { area: null, spawn: level.spawn, yaw: level.spawnYaw };
    this.player = createPlayer(level.spawn, level.spawnYaw);
    if (level.walker) {
      this.walker = createWalker();
      this.player.big = { body: WALKER.body, eye: WALKER.eye, chest: WALKER.chest };
    }
    // Each turning room owns copies of its blocks (it turns them in place; the level stays as built)
    for (const spec of level.rooms ?? []) {
      const own = level.blocks.filter((b) => b.room === spec.id).map((b) => ({ ...b, min: { ...b.min }, max: { ...b.max } }));
      this.rooms.push(createRoom(spec, own, level.switches ?? [], level.pads ?? []));
    }
    this.weights.push(...(level.weights ?? []).map(createWeight));
    this.plates.push(...(level.weightPlates ?? []).map(createPlate));
    this.tips.push(...(level.tips ?? []).map((spec) => ({ spec, t: -1, done: false })));
    startVantage(this);
    this.collapse = level.collapse ? createCollapse(level.collapse) : null;
    this.unfold = level.unfold ? createUnfold(level.unfold) : null;
    this.sheets = (level.sheets ?? []).map((q) => createSheet(q));
    this.sweep = level.sweep ? createSweep(level.sweep) : null;
    startSprings(this);
    startDeep(this);
    this.web = level.web ? createWeb(level.web) : null;
    if (level.viewports) this.viewports = createViewports();
    this.watching = level.watch ? createSeen(level.watch) : null;
    this.glow = level.glow ? createGlow(level.glow) : null;
    this.drawnBlocks = level.blocks.filter((b) => b.drawn);
    this.movers = (level.movers ?? []).map((spec) => ({ spec, at: spec.ferry ? 0 : moverAt(spec, 0), boxes: spec.boxes.map((b) => ({ ...b, min: { ...b.min }, max: { ...b.max } })) }));
    if (isVoidLevel(level.blocks)) {
      this.arena = createVoid(level.blocks);
      for (const t of this.arena.tiles) this.arenaTiles.set(t.block, t);
    }
    startProportion(this);
    startCosmos(this);
    this.resetActors();
  }

  /** NORMAL tips a room over with you in it: it goes round you (`time` seconds), and then you fall. */
  tipRoom(r: RoomState, turn: Turn, time: number): boolean {
    const p = this.player;
    if (!this.turnable(r) || !startTurn(r, turn.axis, turn.dir, time, { ...this.chest() })) return false;
    this.carry = { room: r, chest: null, byYou: false, pad: { from: { ...p.pos }, to: { ...p.pos }, tip: true } };
    p.vel = v3();
    this.line = null;
    this.grip = null;
    this.updateSolids();
    this.emit({ type: 'turnStart', room: r.spec.id, byYou: false, pad: false });
    return true;
  }

  /** Are a room's pads lit? (NORMAL puts its hall's out, half beaten.) */
  padsLive(r: RoomState): boolean {
    const b = this.boss;
    return this.turnable(r) && !(b?.normal?.room.id === r.spec.id && (b.normal.act >= 3 || b.mode === 'dormant' || b.mode === 'dying' || b.mode === 'dead'));
  }
  /** Which way to go to bring one of its weights down on NORMAL, as they lie. */
  get lined(): { dir: Vec3; i: number }[] {
    const b = this.boss;
    return b?.normal && !b.normal.turning ? linedUp(b, this.weights.map((w) => (w.spec.room === b.normal!.room.id && w.state === 'rest' ? w : { pos: { x: 1e6, y: 0, z: 1e6 }, half: 1 }))) : [];
  }
  /** Falling, with NORMAL under you: held in the air at one height (it's everything else that's going up). */
  get plunging(): boolean {
    const b = this.boss;
    return b?.normal?.act === 4 && this.culled.has(HALL_NET);
  }

  /** Has this room been got through (it stays as it is from then on)? */
  solved(r: RoomState): boolean {
    return !!r.spec.solvedBy && this.fired.has(r.spec.solvedBy);
  }

  /** Can this room be turned now? */
  turnable(r: RoomState): boolean {
    return !r.turning && r.cool <= 0 && !this.solved(r);
  }

  /** How far through its turn a room is (0..1, eased), or 0 if it isn't turning. */
  turnProgress(r: RoomState): number {
    return r.turning ? turnEase(r.turning.t / r.turning.time) : 0;
  }

  /** Turns a room (a switch shot, or NORMAL's doing). Anyone inside goes round with it. */
  turnRoom(r: RoomState, t: Turn, byYou: boolean): boolean {
    if (!this.turnable(r) || !startTurn(r, t.axis, t.dir)) return false;
    const chest = this.chest();
    this.carry = { room: r, chest: inRoomNow(r, chest, 1) ? chest : null, byYou };
    if (this.carry.chest) {
      this.player.vel = v3();
      this.line = null;
    }
    this.updateSolids();
    this.emit({ type: 'turnStart', room: r.spec.id, byYou });
    return true;
  }

  /** Is a pad's turn going on (the room tipping round you)? */
  get padTurning(): boolean {
    return !!this.carry?.pad;
  }

  /** What a player hit at this index in hittables() is. */
  hitTarget(index: number, damage: number, weapon: WeaponId, at: Vec3, dir?: Vec3, crit = false): 'killed' | 'other' {
    const n = this.enemies.length;
    if (index < n) return this.hitEnemy(this.enemies[index], damage, at, dir, crit) === 'killed' ? 'killed' : 'other';
    if (index === n) {
      if (this.boss) this.hitBoss(damage, weapon, at, dir);
      return 'other';
    }
    const sw = index - n - 1;
    const switches = switchList(this).length;
    const targets = this.range?.targets.length ?? 0;
    if (sw < switches) hitSwitch(this, sw, at);
    else if (sw < switches + targets) hitRangeTarget(this, sw - switches, false, at);
    else {
      const extras = bossExtras(this);
      const i = sw - switches - targets;
      if (i < extras.length) return extras[i].hit(damage * this.power) ? 'killed' : 'other';
      const core = this.cores[i - extras.length];
      if (core) return this.hitCore(core, damage, at) ? 'killed' : 'other';
      const ship = this.dropships[i - extras.length - this.cores.length];
      if (ship) {
        this.emit({ type: 'enemyHit', at, dmg: damage, key: ship });
        this.chargeUltra(damage * OVERDRIVE.perDamage);
        if (!hitDropship(ship, damage)) return 'other';
        this.emit({ type: 'dropshipDown', at: { ...ship.pos } });
        if (this.boltDrops) this.emit({ type: 'boltsGot', n: 6, at: { ...ship.pos } });
        return 'killed';
      }
      if (this.ball && i === extras.length + this.cores.length + this.dropships.length) punt(this, dir ?? { x: at.x - this.player.pos.x, y: 0, z: at.z - this.player.pos.z }, BALL.shot);
    }
    return 'other';
  }

  /** The board: the count starts (then the range's targets come up and the clock starts: 'rangeGo'). */
  startRange(): void {
    if (!this.range) return;
    startRange(this.range);
    this.emit({ type: 'rangeStart', n: this.range.targets.length });
  }

  /** The bell: your eyes shut, a count, and Pip's somewhere. */
  startSeek(): void {
    if (!this.seek) return;
    startSeek(this.seek, this.player.pos, this.rng);
    this.emit({ type: 'seek', cue: 'start', at: { ...this.player.pos }, found: 0, time: 0 });
  }

  /** Level blocks plus whatever part of each door is shut right now. */
  get solids(): readonly Box[] {
    return this.solidsNow;
  }

  updateSolids(): void {
    const keep = (b: Block) => {
      if (b.crash) return false; // (a barrier on a rail: you crash through it, it doesn't stop you: crashes())
      if (b.group && this.culled.has(b.group)) return false;
      if (b.group && this.unfold && !unfolded(this.unfold, b.group)) return false;
      if (b.watched && !this.watch.get(b)!.solid) return false;
      if (b.drawn && !this.drawnNow.has(b)) return false;
      if (this.cosmos && b.group && this.cosmosRoad.has(b.group) && !this.cosmos.road.has(b.group)) return false;
      if (b.group && this.champ?.gone.has(b.group)) return false;
      const t = this.arenaTiles.get(b);
      return !t || tileSolid(t);
    };
    const sheets = this.sheetsNow(), body = sheets.size ? bodyBox(this.player.pos, bodyOf(this.player)) : null;
    this.solidsNow = this.level.blocks.filter((b) => !b.room && keep(b));
    // A turning room's walls aren't there while it turns (you go round with it)
    for (const r of this.rooms) if (!r.turning) for (const b of r.boxes as Block[]) if (keep(b)) this.solidsNow.push(b);
    for (const d of this.doors) {
      const b = doorSolid(d);
      if (b) this.solidsNow.push(b);
    }
    // NORMAL's weights, at rest (or held up)
    for (const w of this.weights) if (weightSolid(w) && !this.rooms.some((r) => r.turning && r.spec.id === w.spec.room)) this.solidsNow.push(w.box);
    // Toys and mannequins (moved in place: updateIllusion)
    for (const t of this.toys) if (!t.held) this.solidsNow.push(t.box);
    for (const m of this.models) this.solidsNow.push(m.box);
    // What moves (its boxes are moved in place: stepMovers)
    for (const m of this.movers) this.solidsNow.push(...m.boxes);
    // What's been stretched (moved in place: updateProportion)
    for (const s of this.stretches) this.solidsNow.push(s.box);
    // CULL's pictures of itself
    for (const q of this.boss?.cull?.pictures ?? []) if (!q.gone && !q.real) this.solidsNow.push(q.box);
    // A miniboss's field, while it's up
    if (this.mini?.state === 'on') this.solidsNow.push(...this.mini.posts);
    // Its wall, till it's beaten
    if (this.mini?.wall && this.mini.state !== 'done') this.solidsNow.push(this.mini.wall.slab);
    // A champion: the way on barred till it's down
    if (this.champ) this.solidsNow.push(...champSolids(this.champ));
    // CLIP's sheets: what they cut, as it is now (nothing's ever drawn where you're standing: it waits till you're out)
    if (body) {
      this.solidsNow = this.solidsNow.map((b) => ((b as Block).sheets ? cutBlock(sheets, b as Block) : b)).filter((b): b is Box => !!b && !((b as Block).sheets && boxesOverlap(body, b)));
      const cage = this.boss?.clip ? cageBox(this.boss) : null;
      if (cage) this.solidsNow.push(cage);
    }
    // The wire's walls, till their threads are pulled
    if (this.web) this.solidsNow.push(...webWalls(this.web));
    // The world's edge: nothing south of it
    const c = this.collapse;
    if (c?.on) this.solidsNow = this.solidsNow.map((b) => clipBox(c, b)).filter((b): b is Box => !!b);
    this.glitchNow = this.solidsNow.filter((b) => (b as Block).glitch);
  }

  /** A boss's cinematic is playing: CULL's (the first time you walk into its hall), VERTEX's (the first
   *  time into its tower), FACE's (the first time into its dome), FOG's (the first time into its grove). */
  get cinema(): boolean {
    const b = this.boss;
    return !!b && ((b.mode === 'transform' && !!b.cull) || (b.mode === 'intro' && (!!b.cull?.cinematic || !!b.vertex?.cinematic || !!b.face?.cinematic || !!b.fog?.cinematic || !!b.mesh?.cinematic || !!b.clip?.cinematic || !!b.normal?.cinematic || !!b.ray?.cinematic || !!b.edge?.cinematic || !!b.depth?.cinematic || !!b.scale?.cinematic || !!b.penrose?.cinematic || !!b.spline?.cinematic)));
  }
  /** A boss coming apart, filmed (src/game/finale.ts): you stand and watch, and nothing can hurt you. */
  get finale(): boolean {
    const b = this.boss;
    return !!b && b.mode === 'dying' && b.kind in FINALE;
  }
  /** Rivet's walker, if you're in it (null otherwise). */
  walker: WalkerState | null = null;
  /** How far you've got in CULL's fight (you come back to that); in through its lens. */
  cullAct: 1 | 2 | 3 = 1;
  cullIn = false;
  /** Its shoulder rockets in the air. */
  rockets: Rocket[] = [];
  /** SCALE's cinematic has played. */
  scaleSeen = false;
  /** VANTAGE's cinematic has played. */
  vantageSeen = false;
  /** SPLINE's cinematic has played. */
  splineSeen = false;
  /** On a rail (grinding), or null. */
  grind: GrindState | null = null;
  /** The rail you last came off, and how long till it'll catch you again. */
  lastRail: Rail | null = null;
  railWait = 0;
  /** A lane hop in the air (planHop): the rail it's taking you to, how long it's been, how long it takes. */
  hop: { rail: Rail; t: number; time: number } | null = null;
  /** The hook the Ray Line's locked onto (sticky: src/game/line.ts hookLock), and a press waiting for a lock. */
  private hookHeld: Vec3 | null = null;
  lineBuffer = 0;
  /** A grind run's rules (Level.grindRun): on the way, not once its boss is up (its fight has its own). */
  get runRules(): Level['grindRun'] {
    const b = this.boss;
    if (b?.spline && b.mode !== 'dormant') return SPLINE.run; // (SPLINE's fight's a run of its own, on its circuit)
    return b && b.mode !== 'dormant' ? undefined : this.level.grindRun;
  }
  /** A grind run's barriers (Block.crash): not solid, but you crash going through them. */
  get crashBlocks(): readonly Block[] {
    return (this.crashList ??= this.level.blocks.filter((b) => b.crash));
  }
  private crashList: Block[] | undefined;
  /** Each vantage bridge: how far its pieces are into place (0..1), or -1 while they're still scattered. */
  vantageT: number[] = [];
  /** Seconds till VANTAGE's magma can burn you again. */
  magmaWait = 0;
  /** Each watched (or shy) stone: there now; and how long its gaze has been wrong (it goes after a moment). */
  gazeOn: boolean[][] = [];
  gazeWrong: number[][] = [];
  /** The vantage pad you're standing on (-1: none). */
  onVantage = -1;
  /** Loop halls you've walked out of (backwards), and how many times you've gone round. */
  readonly loopsPassed = new Set<number>();
  loopCount = 0;
  /** VERTEX's cinematic has played (a retry goes straight to the fight). */
  vertexSeen = false;
  /** FACE's cinematic has played. */
  faceSeen = false;
  /** FOG's cinematic has played. */
  fogSeen = false;
  /** MESH's cinematic has played. */
  meshSeen = false;
  /** DEPTH's cinematic has played. */
  depthSeen = false;
  /** CLIP's cinematic has played. */
  clipSeen = false;
  /** NORMAL's cinematic has played. */
  normalSeen = false;
  /** RAY's cinematic has played. */
  raySeen = false;
  /** RAY's tower: what's lit, and how seen you are (null elsewhere). */
  watching: SeenState | null = null;
  /** FOG's marsh: its lanterns, and how far the dark has you (null elsewhere). */
  glow: GlowState | null = null;
  /** What's drawn just now (Block.drawn). */
  readonly drawnNow = new Set<Block>();
  drawnBlocks: Block[] = [];
  /** Things on tracks: where each is along its own (0..1), and its boxes now. (A ferry: how long it's been waiting to go.) */
  movers: { spec: MoverSpec; at: number; boxes: Box[]; held?: number }[] = [];
  /** EDGE's cinematic has played. */
  edgeSeen = false;
  /** How many times EDGE has been shorted. */
  shorts = 0;

  get enemiesLeft(): number {
    return this.enemies.filter((e) => e.alive || e.waiting).length;
  }

  /** The highest you've been since you last stood on something (Level.fallFar). */
  fallTop = -Infinity;

  /** Something saw you near `at`: the machines asleep near it wake up. */
  raiseAlarm(at: Vec3): void {
    const woke: Vec3[] = [];
    for (const e of this.enemies) {
      if (!e.waiting || Math.hypot(e.spawn.x - at.x, e.spawn.z - at.z) > WATCH.alarm || Math.abs(e.spawn.y - at.y) > WATCH.floor) continue;
      e.waiting = false;
      e.alive = true;
      e.aware = true;
      woke.push({ ...e.pos });
    }
    this.emit({ type: 'alarm', at: { ...at }, woke });
  }

  eye(): Vec3 {
    const p = this.player.pos;
    return { x: p.x, y: p.y + eyeHeight(this.player), z: p.z };
  }

  /** Point enemies aim at (low while you slide). */
  chest(): Vec3 {
    const p = this.player.pos;
    if (this.player.big) return { x: p.x, y: p.y + this.player.big.chest, z: p.z };
    return { x: p.x, y: p.y + (this.player.slide > 0 ? 0.5 : 1.1), z: p.z };
  }

  drain(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  emit(e: SimEvent): void {
    this.events.push(e);
  }

  private resetActors(): void {
    this.enemies = this.level.enemies.map((s, i) => createEnemy(s, i * 1.7));
    foldEnemies(this);
    // A miniboss you went down in: all as it was (its field down, its machines gone)
    const mini = this.mini;
    if (mini?.state === 'on') {
      mini.state = 'waiting';
      mini.wave = -1;
    }
    if (mini && mini.state !== 'done' && mini.wall) mini.wall = freshWall(mini.spec);
    if (mini) this.updateSolids();
    if (this.champ && this.champ.state !== 'done') {
      resetChamp(this.champ);
      this.updateSolids();
    }
    // CULL's ships go, and come again (the town's machines are all back, so are its waves)
    this.dropships = [];
    quietProportion(this);
    this.shipsSent.clear();
    this.carried = null;
    this.thrown = [];
    this.falling = [];
    this.fuelling = [];
    this.pieces = [];
    this.pickups = this.level.pickups.map((p) => placedPickup(p.pos, p.big));
    this.doors = this.level.doors.map(createDoor);
    // The Viewport Gun's cubes, back where they started; gates shut but the ones latched open
    this.cubes = (this.level.cubes ?? []).map(createCube);
    if (this.viewports) this.viewports.ports = [null, null];
    this.plateDown = (this.level.plates ?? []).map((_, i) => this.latched.has(i));
    for (const gate of this.gates) {
      if (gateOpen(this, gate)) {
        if (!this.culled.has(gate)) this.cullGroup(gate, 'hidden');
      } else if (this.culled.has(gate)) this.restoreGroup(gate);
    }
    // RAY's tower: its watchers back on their rounds
    if (this.watching) this.watching = createSeen(this.watching.spec, this.watching);
    // A fresh go at RAY gets its room's cover back
    for (const g of [...this.culled]) {
      if (!g.startsWith(COVER)) continue;
      this.culled.delete(g);
      this.emit({ type: 'restored', group: g });
    }
    // ...and CLIP's last run isn't there till it runs (nor the edge past where it stopped)
    for (const g of new Set(this.level.blocks.map((b) => b.group).filter((g): g is string => !!g?.startsWith(LAST)))) if (!this.culled.has(g)) this.cullGroup(g, 'hidden');
    if (this.collapse && this.level.collapse && this.level.boss?.kind === 'clip') this.collapse.spec = this.level.collapse;
    // ...Mission 2's vending machines (but not where the cut's been), and EDGE's square
    for (const g of [...this.culled]) {
      const cutAway = this.sweep && this.sweep.spec.sections.findIndex((k) => k.groups.includes(g)) >= 0 && this.sweep.spec.sections.findIndex((k) => k.groups.includes(g)) < this.sweep.i;
      if (!(g.startsWith('vend') && !cutAway) && !g.startsWith('sq')) continue;
      this.culled.delete(g);
      this.barricades.delete(g);
      this.emit({ type: 'restored', group: g });
    }
    // CLIP's walls aren't there until it puts them there
    for (const g of new Set(this.level.blocks.map((b) => b.group).filter((g): g is string => !!g && g.startsWith(CLIP_WALL)))) {
      if (!this.fired.has(g)) this.cullGroup(g, 'hidden');
    }
    // Barricades still standing are whole again
    for (const b of this.level.blocks) if (b.breakable && b.group && !this.culled.has(b.group)) this.barricades.set(b.group, b.breakable);
    // Nothing comes back on ground that's been deleted
    const gone = this.level.blocks.filter((b) => b.group && this.culled.has(b.group));
    const over = (q: Vec3) => gone.some((b) => q.x > b.min.x && q.x < b.max.x && q.z > b.min.z && q.z < b.max.z);
    for (const e of this.enemies) if (over(e.pos)) e.alive = false;
    this.pickups = this.pickups.filter((k) => !over(k.pos));
    // Rooms not got through yet are as they were; NORMAL's door is open again
    wholeHall(this);
    resetRooms(this, true);
    // CULL's arena: once it's broken it stays broken (you don't sit through it twice); the fight starts over
    if (this.arena?.broken) breakAtOnce(this.arena);
    if (!this.culled.has(SEAL) && this.level.blocks.some((b) => b.group === SEAL)) this.cullGroup(SEAL, 'hidden');
    this.boss = this.level.boss ? createBoss(this.level.boss, this.coresStanding + this.coresLost) : null;
    // CULL's hollows go with it; beaten once, it's straight back to its final form
    this.enemies = this.enemies.filter((e) => e.kind !== 'hollow');
    if (this.boss?.cull) Object.assign(this.boss.cull, { resume: this.cullAct, inLens: this.cullIn });
    this.boots = null;
    this.ex = null;
    this.updateSolids();
    this.line = null;
    this.collectorTimer = COLLECTORS.first;
    this.ring = null;
    this.bubbles = [];
    this.heat = 0;
    this.overheated = false;
    this.overdrive = 0;
    this.lock = null;
    this.blastWait = 0;
    this.shots = [];
    this.enemyShots = [];
    this.cleared = false;
  }

  /** Seconds before the Ray Line can fire again. */
  get lineWait(): number {
    return this.lineCooldown;
  }

  get coresBroken(): number {
    return this.cores.filter((c) => c.state === 'broken').length;
  }

  get coresLost(): number {
    return this.cores.filter((c) => c.state === 'lost').length;
  }

  /** Mission 3: the power pylons still up (each one feeds FACE two more panels). */
  get coresStanding(): number {
    return this.cores.filter((c) => c.state === 'here').length;
  }

  /**
   * What player shots and the ring can hit: enemies, then the boss (last). `aiming`: for aim assist, which
   * leaves out FOG hidden in its mist (finding it is the point).
   */
  hittables(): Hittable[] {
    // A burrower under the floor isn't there to hit (its place in the list is kept)
    const list: Hittable[] = this.enemies.map((e) => (e.under ? { pos: e.pos, radius: 0, alive: false } : e));
    const b = this.boss;
    // The boss's place is kept even without one: the switches come after it
    if (b) list.push({ pos: bossCentre(b), radius: bossRadius(b), alive: tangible(b) });
    else list.push({ pos: v3(0, -1e4, 0), radius: 0, alive: false });
    for (const { room, sw } of switchList(this)) list.push({ pos: sw.pos, radius: TURN.switchRadius, alive: this.turnable(room) });
    // The range's targets come last
    for (const t of this.range?.targets ?? []) list.push({ pos: t.pos, radius: RANGE.radius, alive: t.up });
    // The boss's extras after them (FACE's pods, FOG's lanterns)
    for (const x of bossExtras(this)) list.push({ pos: x.pos, radius: x.radius, alive: x.alive });
    // Mission 3's shield cores last
    for (const c of this.cores) list.push({ pos: c.pos, radius: CORE.radius, alive: c.state === 'here' });
    // CULL's drop-ships after everything
    for (const d of this.dropships) list.push({ pos: d.pos, radius: DROPSHIP.radius, alive: shipUp(d) });
    if (this.ball) list.push({ pos: this.ball.pos, radius: BALL.radius, alive: true });
    return list;
  }

  equip(id: WeaponId): void {
    const a = this.arsenal;
    if (!a.owned.includes(id) || a.equipped === id) return;
    a.equipped = id;
    if (this.ring) this.emit({ type: 'ringGone', at: { ...this.ring.pos } });
    this.ring = null;
    this.emit({ type: 'weaponSwitched', id });
  }

  cycleWeapon(step: number): void {
    this.equip(cycled(this.arsenal, step));
  }

  /** Damage from the player's weapons to an enemy. */
  hitEnemy(e: Enemy, damage: number, at: Vec3, dir?: Vec3, crit = false, blow?: Blow): 'hit' | 'killed' | 'ignored' {
    // A heavy's armoured: only its head and back (a CRIT) take it all; after a slam it's open, all of it a CRIT
    if (e.kind === 'heavy') {
      if (e.state === 'open') crit = true;
      if (!crit) damage *= HEAVY.armour;
    }
    // A wall's eye, shut: it glances off
    if (e.kind === 'eye' && !eyeOpen(e)) {
      this.emit({ type: 'guarded', at, shield: true });
      return 'ignored';
    }
    if (crit) damage *= CRIT.mult;
    // Which way the hit came (a warden's shield takes it from in front): the shot's way, else from you
    const c = this.chest();
    const way = dir ?? { x: e.pos.x - c.x, y: 0, z: e.pos.z - c.z };
    const real = damage * this.power, r = damageEnemy(e, real, way);
    if (r === 'guarded') {
      this.emit({ type: 'guarded', at, shield: true });
      return 'ignored';
    }
    if (r === 'ignored') return r;
    this.chargeUltra(damage * OVERDRIVE.perDamage);
    this.emit({ type: 'enemyHit', at, dmg: real, crit, key: e });
    if (r !== 'killed') {
      // It reels, is knocked back, launched, spiked (src/game/react.ts)
      const was = airborne(e);
      const how = takeBlow(e, blow ?? (damage >= BLAST.damage ? 'blast' : 'bolt'), way, damage);
      if (how.launched) this.emit({ type: 'launched', at: { ...e.pos } });
      else if (how.staggered && !was && !airborne(e)) this.emit({ type: 'staggered', at: { ...e.pos }, key: e });
      if (was && blow !== 'spike' && airborne(e)) this.emit({ type: 'juggled', at: { ...e.pos } });
      return r;
    }
    this.emit({ type: 'enemyKilled', at: { ...e.pos }, kind: e.kind, crit, big: damage >= BLAST.damage });
    blowMine(this, e);
    this.pieces.push(...splitPieces(e));
    const drop = rollDrop(e.pos, this.rng, this.arsenal.owned.length > 1);
    if (drop) this.pickups.push(drop);
    if (this.boltDrops) {
      // Straight into your pocket (no drop to chase, or to lose off the edge)
      const n = rollBolts(this.rng);
      if (n) this.emit({ type: 'boltsGot', n, at: { x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z } });
    }
    return r;
  }

  /**
   * Things of the boss's you can shoot that aren't the boss: FACE's pods (one shot pops one), FOG's
   * lanterns (a shot lights one). Always the same list, in the same order, for a step (hittables() indexes it).
   */
  bossExtras() { return bossExtras(this); }

  /** One of FACE's pods took a hit: one's enough. */
  hitPod(pod: Pod): boolean {
    const f = this.boss?.face;
    if (!f || !pod.alive) return false;
    popPod(pod);
    this.emit({ type: 'podPopped', at: { ...pod.pos }, anchor: pod.anchor, left: f.pods.filter((q) => q.alive && q.anchor === pod.anchor).length });
    return true;
  }

  /** Damage from the player's weapons to the boss. */
  hitBoss(damage: number, weapon: WeaponId, at: Vec3, dir?: Vec3): void {
    const b = this.boss!;
    const wasDown = b.mode === 'dive';
    const mode = b.mode;
    const r = damageBoss(b, damage, weapon, at, dir, this.player.pos, this.power);
    if (r === 'ignored') return;
    if (b.vertex && b.mode === 'dive' && !wasDown) this.emit({ type: 'vertexKnocked', at: bossCentre(b) });
    if (r === 'panel') this.emit({ type: 'panelHit', at });
    if (r === 'broke') this.emit({ type: 'panelBroke', at });
    if (r === 'guarded') {
      if (b.edge) edgeParried(b); // (keep it up and he takes his stance)
      this.emit({ type: 'guarded', at, dir, power: damage });
    }
    if (r === 'deflected') this.emit({ type: 'deflected', at, dir, power: damage });
    if (r === 'hit' || r === 'weak' || r === 'killed') this.chargeUltra(damage * OVERDRIVE.perDamage);
    if (r === 'hit' || r === 'weak') this.emit({ type: 'bossHit', at, weak: r === 'weak', dmg: damage * this.power });
    if (b.ray && b.mode === 'dazed' && (mode === 'gaze' || mode === 'hunt')) this.emit({ type: 'ray', what: mode === 'gaze' ? 'blink' : 'ambush', at: bossCentre(b) });
    if (r === 'risen') {
      // CULL doesn't fall: it rises
      this.enemyShots = [];
      for (const e of this.enemies) if (e.kind === 'hollow') e.alive = false;
      if (this.grind) leaveRail(this, false);
      this.cullAct = 3;
      this.emit({ type: 'cullRises', at: bossCentre(b) });
    }
    if (r === 'killed') {
      this.enemyShots = [];
      this.emit({ type: 'bossDefeated', at: bossCentre(b), name: bossDef(b).name, boss: b.kind });
      if (this.boltDrops) this.emit({ type: 'boltsGot', n: BOLTS.boss, at: bossCentre(b) });
    }
  }

  /** Every rail there is now: the level's, and SPLINE's (while it's up). */
  rails(): Rail[] {
    const all = this.level.rails ?? [];
    const own = this.culledRails.size ? all.filter((r) => !this.culledRails.has(r)) : all;
    // SPLINE's fight: its circuit (and its own line), and nothing else
    if (this.boss?.spline && this.boss.mode !== 'dormant') return splineRails(this.boss);
    const full = this.boss?.cull?.full;
    // CULL's final form: its frame's four edges (lit: not while it's dazed, beaten or you're dying)
    if (full && edgesLit(full) && this.boss!.mode === 'idle') return [...own, ...full.edges];
    return own;
  }

  /** A grind run's moving hazards (src/game/runHazards.ts): when each woke (trains, culled rails); which trains have
   *  already hit you (they're past you); which rails are culled (gone). Back as they were when you come back. */
  readonly hazardWoke = new Map<RunHazard, number>();
  readonly hazardSpent = new Set<RunHazard>();
  readonly culledRails = new Set<Rail>();

  /** How far your view's been tipped with SPLINE's line (radians), on top of where you look. */
  lean = 0;

  /** VANTAGE's world, as it's found: its bridges in bits, its watched stones gone (nobody's looking yet) and its shy
   *  ones there; its toys, its mannequins, its glass, its fold. */
  /** The set being struck (Mission 9), if this is it. */
  cosmos: CosmosState | null = null;
  cosmosRoad = new Map<string, Vec3>();

  /** The glass and the fold, as they start (you've gone back to before them). */
  freshRun(): void {
    const q = this.level.illusions;
    if (!q) return;
    for (const t of this.toys) t.held = false;
    this.tileOut.clear();
    if (this.culled.has('courtFloor')) this.restoreGroup('courtFloor');
    // Mannequins not on their marks go back to theirs
    this.models = this.models.map((m) => (m.set ? m : createModel(m.spec)));
    this.glass = createGlass(q.glass);
    q.glass.stones.forEach((_, i) => this.cullGroup(`${q.glass.group}${i}`, 'hidden'));
    this.fold = createFold(q.fold);
    q.fold.pieces.forEach((_, i) => { if (this.culled.has(`${q.fold.group}${i}`)) this.restoreGroup(`${q.fold.group}${i}`); });
    (this.level.vantages ?? []).forEach((v, i) => {
      if (!v.quick) return;
      this.vantageT[i] = -1;
      this.cullGroup(v.group, 'hidden');
      if (v.opens && this.culled.has(v.opens)) this.restoreGroup(v.opens);
    });
    this.updateSolids();
  }

  toys: Toy[] = [];
  models: Model[] = [];
  glass: Glass | null = null;
  fold: Fold | null = null;
  /** Which marks have their toy, and which have their mannequin. */
  marksSet: boolean[] = [];
  posed: boolean[] = [];
  /** Times round the endless stair. */
  stairs = 0;
  /** Tiles of VANTAGE's court knocked out: seconds till each can be there again. */
  readonly tileOut = new Map<string, number>();
  /** The act of VANTAGE's fight you've got to: a fresh go starts there. */
  vantageAct: 1 | 2 | 3 | 4 = 1;
  get heldToy(): Toy | null { return this.toys.find((t) => t.held) ?? null; }
  /** VANTAGE, in your hand. */
  get handful(): boolean { return this.boss?.penrose?.away?.held != null && this.boss.mode === 'away'; }
  /** VANTAGE's court is in tiles. */
  get tiled(): boolean { const b = this.boss; return !!b?.penrose && b.penrose.act === 3 && !b.penrose.shift && (b.mode === 'idle' || b.mode === 'volley' || b.mode === 'reorient'); }

  /** What the use button would do here to something that's as big as it looks. */
  get illusionUse(): 'grab' | 'drop' | 'tooBig' | 'pick' | 'dash' | null {
    if (!this.toys.length || this.cinema || this.dying > 0) return null;
    if (this.heldToy) return 'drop';
    if (this.handful) return this.boss!.penrose!.away!.held! > 0.5 ? 'dash' : null;
    const eye = this.eye(), look = lookDir(this.player.yaw, this.player.pitch);
    if (this.boss?.penrose && penroseInReach(this.boss, eye, look)) return 'pick';
    if (!toyRoom(this)) return null;
    const t = toyAt(this.toys, eye, look, this.solids);
    return !t || standingOn(this, t.toy) ? null : t.tooBig ? 'tooBig' : 'grab';
  }

  /** Whether there's ground (that hasn't been deleted) under a point, to stand on. */
  groundUnder(q: Vec3): boolean {
    return this.solidsNow.some((b) => q.x > b.min.x && q.x < b.max.x && q.z > b.min.z && q.z < b.max.z && b.max.y <= q.y + 0.6 && b.max.y > this.level.killY);
  }

  placeAtCheckpoint(): void {
    if (!this.collapse?.on && !this.level.grindRun) standingCheckpoint(this); // (the collapse puts its own floor back, below; a grind run's are over rails)
    const cp = this.checkpoint;
    const p = this.player;
    p.pos = { ...cp.spawn };
    p.vel = v3();
    this.grind = null;
    this.hop = null;
    this.lean = 0;
    this.hazardWoke.clear();
    this.hazardSpent.clear();
    this.culledRails.clear();
    p.yaw = cp.yaw;
    p.pitch = 0;
    p.stun = 0;
    if (this.springs) resetSprings(this.springs);
    if (this.deep) resetDeep(this.deep, p.pos);
    if (this.web?.hunter && this.web.hunter.mode !== 'gone' && this.web.hunter.mode !== 'sleep') Object.assign(this.web.hunter, { mode: 'stalk', t: 0, x: p.pos.x, z: p.pos.z - 14, a: 0 });
    if (this.glow) resetGlow(this.glow);
    for (const c of this.cubes) c.held = false;
    this.freshRun();
    if (this.collapse?.on) {
      resetCollapse(this.collapse, cp.spawn.z);
      this.updateSolids();
    }
    if (this.sheets.length) {
      for (const q of this.sheets) resetSheet(q);
      this.updateSolids();
    }
  }

  /** Takes damage unless blinking. `from` is where the hit came from, for knockback. */
  /** `light`: it's light (being caught in RAY's tower): it goes straight through the shell. */
  hurt(amount: number, from: Vec3 | null, ignoreInvuln = false, light = false): void {
    if (this.dying > 0 || this.finale) return;
    if (this.invuln > 0 && !ignoreInvuln) return;
    if (this.upgrades.has('plating')) amount = plated(amount, this.maxHp);
    amount = hitTakes(amount, this.maxHp, this.rules.taken);
    if (this.walker) amount = walkerHit(amount); // its armour takes the most of it
    // The Aegis Shell takes what it can first
    if (this.tools.has('aegisShell') && !light) {
      this.shellWait = this.upgrades.has('aegisCells') ? UPGRADE.shellWait : SHELL.wait;
      if (this.shell > 0) {
        const took = Math.min(this.shell, amount);
        this.shell -= took;
        amount -= took;
        this.emit({ type: 'shellHit', amount: took, broke: this.shell === 0 });
      }
    }
    this.hp = Math.max(0, this.hp - amount);
    this.invuln = INVULN_TIME;
    if (amount > 0) {
      this.healing = 0;
      this.emit({ type: 'hurt', amount, ...(from ? { from: { ...from } } : {}) });
      this.chargeUltra(amount * OVERDRIVE.perHurt);
    }
    const p = this.player;
    // (a grind run: no shove, ever: it could turn you round, back down the line or off it)
    if (from && !this.runRules) {
      let dx = p.pos.x - from.x, dz = p.pos.z - from.z;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      p.vel.x = dx * KNOCKBACK.speed;
      p.vel.z = dz * KNOCKBACK.speed;
      p.vel.y = Math.max(p.vel.y, KNOCKBACK.lift);
      p.grounded = false;
      p.jumping = false;
      p.stun = KNOCKBACK.stun;
    }
    if (this.hp === 0 && this.spare > 0) {
      this.spare--;
      this.hp = Math.ceil(this.maxHp / 2);
      this.invuln = 2.5;
      this.emit({ type: 'spared', at: this.chest() });
    }
    if (this.hp === 0) {
      endOverdrive(this);
      this.dying = DEATH_TIME;
      this.emit({ type: 'died', at: this.chest() });
    }
  }

  private respawnAfterDeath(): void {
    rewindSweep(this);
    this.hp = this.maxHp;
    if (this.tools.has('aegisShell')) this.shell = this.maxShell;
    this.healing = 0;
    this.invuln = INVULN_TIME;
    this.resetActors();
    this.placeAtCheckpoint();
    this.emit({ type: 'respawned' });
  }

  /** Deletes a cull group from the world the moment nothing of it is in view (now, if it isn't). */
  cullWhenUnseen(group: string): void {
    if (!this.culled.has(group)) this.cullPending.add(group);
  }

  restoreGroup(group: string): void {
    if (!this.culled.delete(group)) return;
    this.emit({ type: 'restored', group });
    this.updateSolids();
  }

  /** Sets the cut going (from the mission's opening). */
  startSweep(): void {
    const w = this.sweep;
    if (!w || w.on) return;
    w.on = true;
    this.emit({ type: 'sweepStart' });
  }

  /** Loose slabs: a moment after you're on one, it goes; a while later it's back. By group: how long you've been
   *  on it (> 0), or how long till it's back (< 0). */
  readonly looseAt = new Map<string, number>();
  looseBlocks: Block[] | undefined;
  /** What last hurt you in RAY's fight (for the bots' reckoning). */
  hurtBy = '';

  /** What each of the level's slices is doing now (src/render/slices.ts draws them). */
  readonly sliceNow: SliceNow[] = [];

  /** Deletes a cull group from the world now. 'broken': shot down (a barricade). */
  cullGroup(group: string, how: 'culled' | 'broken' | 'hidden' | 'lifted' | 'cut' = 'culled', at?: Vec3): void {
    if (this.culled.has(group)) return;
    this.cullPending.delete(group);
    this.culled.add(group);
    const boxes = this.level.blocks.filter((b) => b.group === group);
    if (how === 'broken' && this.unfold && group === this.unfold.spec.prop.brace) {
      fellProp(this.unfold);
      this.emit({ type: 'unfold', what: 'timber', at: { ...boxes[0].max } });
    }
    // Whatever stood on it goes with it
    const over = (q: Vec3) => boxes.some((b) => q.x > b.min.x && q.x < b.max.x && q.z > b.min.z && q.z < b.max.z);
    for (const e of this.enemies) if (e.alive && over(e.pos)) e.alive = false;
    this.pickups = this.pickups.filter((k) => !over(k.pos));
    if (how === 'broken') {
      // SCALE's town: a tall thin thing falls over, away from you (and
      // lands on whatever's that way); a fuel tank goes up
      const m = this.level.minis?.find((k) => k.group === group);
      let fall: { x: number; z: number } | undefined;
      if (m && miniFall(m.kind) === 'topple') {
        const dx = m.pos.x - this.player.pos.x, dz = m.pos.z - this.player.pos.z, l = Math.hypot(dx, dz);
        fall = l > 0.01 ? { x: dx / l, z: dz / l } : { x: 0, z: -1 };
        this.falling.push({ spec: m, dir: fall, t: toppleTime(m.h) });
      }
      if (m?.kind === 'fuel') this.fuelling.push({ at: { x: m.pos.x, y: m.pos.y + m.h * 0.5, z: m.pos.z }, t: FUEL.delay });
      this.emit({ type: 'broken', group, at: at ?? { ...boxes[0].min }, boxes, ...(fall ? { fall } : {}) });
      // A vending machine: what's in it
      if (group.startsWith('vend') && boxes[0]) dropHealth(this, { x: (boxes[0].min.x + boxes[0].max.x) / 2, y: boxes[0].min.y + 1, z: (boxes[0].min.z + boxes[0].max.z) / 2 });
    }
    else if (how === 'hidden') this.emit({ type: 'hidden', group });
    else if (how === 'lifted') this.emit({ type: 'lifted', group });
    else if (how === 'cut') this.emit({ type: 'cut', group, boxes });
    else this.emit({ type: 'culled', group, boxes });
    this.updateSolids();
  }

  /** The sheets there are, by name: the stage's, and CLIP's own two. */
  sheetsNow(): Map<string, Sheet> {
    const all = [...this.sheets, ...(this.boss?.clip?.sheets ?? [])];
    return new Map(all.map((s) => [s.spec.id, s]));
  }

  /** The whole stage again from the start (after STAGE CLEAR, or from the pause menu). */
  restartStage(): void {
    this.fired.clear();
    if (this.arena) {
      resetHall(this.arena);
      for (const g of this.arena.walls) if (this.culled.has(g)) this.emit({ type: 'restored', group: g });
    }
    this.barricades.clear();
    this.culled.clear();
    this.cullPending.clear();
    for (const w of this.watch.values()) Object.assign(w, createWatch());
    this.dying = 0;
    this.winning = 0;
    for (const w of this.arsenal.owned) this.arsenal.energy[w] = MAX_ENERGY;
    this.checkpoint = { area: null, spawn: this.level.spawn, yaw: this.level.spawnYaw };
    this.hp = this.maxHp;
    this.healing = 0;
    this.invuln = 0;
    this.collapse = this.level.collapse ? createCollapse(this.level.collapse) : null;
    this.unfold = this.level.unfold ? createUnfold(this.level.unfold) : null;
    this.sweep = this.level.sweep ? createSweep(this.level.sweep) : null;
    this.glow = this.level.glow ? createGlow(this.level.glow) : null;
    this.looseAt.clear();
    startSprings(this);
    this.web = this.level.web ? createWeb(this.level.web) : null;
    startDeep(this);
    // (From the start again: the miniboss is there to beat again too)
    if (this.mini?.state === 'done') this.mini.state = 'waiting';
    if (this.champ) resetChamp(this.champ);
    this.scaleAct = 1;
    this.vantageAct = 1;
    startVantage(this);
    startProportion(this);
    startCosmos(this);
    this.resetActors();
    this.placeAtCheckpoint();
    this.emit({ type: 'respawned' });
    this.emit({ type: 'restarted' }); // after, so its banner wins
  }

  /**
   * Where aiming starts. First person: your eye. Third person: the point on the camera's line level
   * with Ultraguy's head, so the crosshair picks what's in front of him, never something between
   * him and the camera.
   */
  aimFrom(): Vec3 {
    const head = this.eye();
    const cam = this.viewOrigin;
    if (!this.thirdPerson || !cam) return head;
    const look = lookDir(this.player.yaw, this.player.pitch);
    const k = (head.x - cam.x) * look.x + (head.y - cam.y) * look.y + (head.z - cam.z) * look.z;
    return { x: cam.x + look.x * k, y: cam.y + look.y * k, z: cam.z + look.z * k };
  }

  /** The walker's railgun's mouth: along its spine, over the cockpit, a little right of middle. */
  railMuzzle(): Vec3 {
    const { yaw, pitch } = this.player;
    const look = lookDir(yaw, pitch), e = this.eye();
    return { x: e.x + Math.cos(yaw) * 0.32 + look.x * 2.3, y: e.y + 0.57 + look.y * 2.3, z: e.z - Math.sin(yaw) * 0.32 + look.z * 2.3 };
  }

  /** `side`: in the walker, which arm's cannon (1 right, -1 left). */
  muzzle(side = 1): Vec3 {
    const { yaw, pitch } = this.player;
    if (this.walker) {
      // The walker's rotary cannons, on its arms either side of the cockpit (src/render/walker.ts): their tips
      const look = lookDir(yaw, pitch);
      const e = this.eye();
      return { x: e.x + Math.cos(yaw) * 1.35 * side + look.x * 2, y: e.y - 0.9 + look.y * 2, z: e.z - Math.sin(yaw) * 1.35 * side + look.z * 2 };
    }
    if (this.thirdPerson) {
      // His arm cannon: from his right shoulder, reaching along the aim.
      const look = lookDir(yaw, pitch);
      const p = this.player.pos;
      const sh = { x: p.x + Math.cos(yaw) * THIRD_ARM.side, y: p.y + eyeHeight(this.player) - THIRD_ARM.below, z: p.z - Math.sin(yaw) * THIRD_ARM.side };
      return { x: sh.x + look.x * THIRD_ARM.reach, y: sh.y + look.y * THIRD_ARM.reach, z: sh.z + look.z * THIRD_ARM.reach };
    }
    const o = MUZZLE_OFFSET;
    // view space -> world: pitch about X, then yaw about Y (camera order YXZ)
    const cp = Math.cos(pitch), sp = Math.sin(pitch), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const y1 = o.y * cp - o.z * sp;
    const z1 = o.y * sp + o.z * cp;
    const eye = this.eye();
    return { x: eye.x + o.x * cy + z1 * sy, y: eye.y + y1, z: eye.z - o.x * sy + z1 * cy };
  }

  /** The Ultra Blast's cooldown, 0..1 (1: ready). */
  get blastReady(): number {
    return 1 - this.blastWait / this.blastCooldown;
  }

  /** The Ultra Blast's cooldown (shorter with the Charge Coil). */
  get blastCooldown(): number {
    if (this.walker) return WALKER.reload; // the walker's cannon
    return (BLAST.cooldown * this.blastK) / (this.upgrades.has('chargeCoil') ? UPGRADE.chargeRate : 1);
  }

  /** The top of the water at this spot (or the spot's own height if it's dry). */
  waterSurfaceAt(at: Vec3): number {
    const w = this.water.find((b) => at.x > b.min.x && at.x < b.max.x && at.z > b.min.z && at.z < b.max.z);
    return w ? w.max.y : at.y;
  }

  /** Where you're aiming: straight along your view, or (with aim assist) at the target near the crosshair. */
  aim(): Vec3 {
    const look = lookDir(this.player.yaw, this.player.pitch);
    if (this.aimAssist <= 0) return look;
    return assistTarget(this.aimFrom(), look, this.aimAssist, this.solids, this.hittables()) ?? look;
  }

  /** Is a target near the crosshair? (Phones slow looking over one, so it's easier to stay on.) */
  onTarget(maxAngle: number): boolean {
    return assistTarget(this.aimFrom(), lookDir(this.player.yaw, this.player.pitch), maxAngle, this.solids, this.hittables()) !== null;
  }

  /** OVERDRIVE's meter fills (not while it's on). Full: 'ultraReady'. */
  chargeUltra(by: number): void {
    if (this.overdrive > 0 || this.ultra >= 1 || by <= 0) return;
    this.ultra = Math.min(1, this.ultra + by);
    if (this.ultra >= 1) this.emit({ type: 'ultraReady' });
  }

  /** Can it go into overdrive now? (Not between missions, not in a cutscene, not with the Viewport Gun.) */
  get canOverdrive(): boolean {
    return this.ultra >= 1 && this.overdrive <= 0 && !this.cinema && !this.viewports && this.dying <= 0;
  }

  /** Both viewports gone (DEPTH flushes them). */
  clearViewports(): void {
    if (!this.viewports || (!this.viewports.ports[0] && !this.viewports.ports[1])) return;
    this.viewports.ports = [null, null];
    this.emit({ type: 'viewportsCleared' });
  }

  /** The cube you're carrying, if any. */
  get heldCube(): Cube | null {
    return this.cubes.find((c) => c.held) ?? null;
  }

  /** Every gate there is: opened by plates, by an eye, or by a room's guards going. */
  get gates(): Set<string> {
    const s = this.level.sorter;
    return new Set([...(this.level.plates ?? []).map((pl) => pl.gate), ...(s?.eyes ?? []).map((e) => e.gate), ...(s?.guards ?? []).map((g) => g.gate)]);
  }

  /** The Ray Line: at the anchor or machine nearest your aim. */
  /** What the Ray Line would grab if fired now: an anchor (by index), then a small machine after them; -1 for nothing. */
  /** Rivet fits an upgrade (at his bench: it works at once). */
  /** A tool Rivet's just fitted: it works from now on. */
  fitTool(id: ToolId): void {
    this.tools.add(id);
    if (id === 'aegisShell') this.shell = this.maxShell;
    this.retune();
  }

  /** A level up, at the bench: at once, and filled. */
  levelUp(id: TrackId): void {
    this.levels[id]++;
    this.hp = this.maxHp;
    if (this.tools.has('aegisShell')) this.shell = this.maxShell;
  }

  fit(id: UpgradeId): void {
    this.upgrades.add(id);
    this.retune();
  }

  retune(): void {
    this.tuning = this.upgrades.has('springCoils') && this.tools.has('springBoots') ? { ...TUNING, airJumpSpeed: UPGRADE.airJumpSpeed } : TUNING;
    if (this.level.viewports || this.level.rails) this.tuning = { ...this.tuning, airKeep: true, soar: this.level.viewports ? 0.5 : 1 }; // (the Viewport Gun's flings, flying off rails)
    if (this.cosmos?.light) this.tuning = { ...this.tuning, gravity: this.tuning.gravity * COSMOS.pull, maxFall: this.tuning.maxFall * 0.6, airKeep: true };
    if (this.level.deep) this.tuning = { ...this.tuning, swim: true, airKeep: true };
    if (this.level.walker) {
      // Rivet's walker: heavy (slow to get going, slow to stop), a short hop, steps up kerbs
      const W = WALKER;
      this.tuning = { ...this.tuning, runSpeed: W.runSpeed, groundAccel: W.groundAccel, groundDecel: W.groundDecel, airAccel: W.airAccel, jumpSpeed: W.jumpSpeed, stepUp: W.stepUp, airJumps: 0, maxFall: W.dive.speed + 2 };
    }
  }

  /** How far the Ray Line reaches (further with the Long Line). */
  get lineRange(): number {
    return this.upgrades.has('longLine') ? UPGRADE.lineRange : LINE.range;
  }

  lineAim(): number {
    if (!this.tools.has('rayLine')) return -1;
    const anchors = this.level.anchors ?? [];
    const small = this.enemies.filter((e) => e.alive && !e.under);
    const points = [...anchors, ...small.map((e) => ({ x: e.pos.x, y: e.pos.y + 0.5, z: e.pos.z }))];
    const b = this.boss;
    points.push(b && meshLoose(b) ? meshCentre(b) : { x: 0, y: -1e4, z: 0 }); // MESH's loose end
    if (this.web) for (const k of looseThreads(this.web)) points.push(k.spec.thread); // a knit wall's
    const eye0 = this.eye(), look = lookDir(this.player.yaw, this.player.pitch);
    // A machine (or MESH's shard) right in your sights first; then a hook: locked (sticky), or the wide cone
    const i = lineTarget(eye0, look, points, this.solids, this.lineRange);
    if (i >= anchors.length) return i;
    const chest = this.chest().y;
    const above = this.level.swingAnchors ? (a: Vec3) => a.y > chest + LINE.swingAbove : undefined;
    const h = hookLock(eye0, look, anchors, this.solids, this.lineRange, this.hookHeld, above);
    this.hookHeld = h >= 0 ? anchors[h] : null;
    if (h >= 0 || !this.runRules) return h >= 0 ? h : i;
    // A grind run: the nearest hook out ahead of you, aimed at or not
    const eye = this.eye(), f = { x: -Math.sin(this.player.yaw), z: -Math.cos(this.player.yaw) };
    let best = -1, bestD = Infinity;
    anchors.forEach((a, k) => {
      const d = { x: a.x - eye.x, y: a.y - eye.y, z: a.z - eye.z };
      const l = Math.hypot(d.x, d.y, d.z), fl = Math.hypot(d.x, d.z) || 1;
      if (l > this.lineRange || (d.x * f.x + d.z * f.z) / fl < RUN.hookCone || l >= bestD || (above && !above(a)) || !clearLine(eye, a, this.solids)) return;
      best = k;
      bestD = l;
    });
    return best;
  }

  /** What's on the line between two points: nothing, or the first solid (and the cover group, if it breaks). */
  sight(a: Vec3, b: Vec3): Sight {
    const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const len = Math.hypot(d.x, d.y, d.z);
    if (len < 1e-6) return { clear: true };
    const dir = { x: d.x / len, y: d.y / len, z: d.z / len };
    let best = Infinity;
    let hit: Box | null = null;
    for (const s of this.solids) {
      const t = rayVsBox(a, dir, s, len);
      if (t !== null && t < best && t < len - 0.05) {
        best = t;
        hit = s;
      }
    }
    if (!hit) return { clear: true };
    const at = { x: a.x + dir.x * best, y: a.y + dir.y * best, z: a.z + dir.z * best };
    const g = (hit as Block).group;
    return g?.startsWith(COVER) ? { clear: false, at, group: g } : { clear: false, at };
  }

  /** A shot (or a cut) at a shield core: it cracks, and after enough it's in pieces, no use to FACE. */
  hitCore(c: Sim['cores'][number], damage: number, at: Vec3): boolean {
    if (c.state !== 'here') return false;
    c.hp -= Math.max(1, damage);
    c.flash = CORE.flash;
    if (c.hp > 0) {
      this.emit({ type: 'coreHit', at, left: c.hp });
      return false;
    }
    c.state = 'broken';
    this.emit({ type: 'coreBroken', at: { ...c.pos }, broken: this.coresBroken, total: this.cores.length, index: this.cores.indexOf(c) });
    // One less feeding FACE: its shell's two panels thinner (while it's still asleep: awake, it has what it has)
    const b = this.boss;
    if (b?.face && b.mode === 'dormant' && this.level.boss) b.face = createFace(this.level.boss, this.coresStanding + this.coresLost);
    return true;
  }

  /** The town's things with handles on, the express, SCALE's hammers in the street you're small in (src/game/proportion.ts). */
  stretches: Stretch[] = [];
  express: Express | null = null;
  hammers: Hammer[] = [];
  /** The rings each hammer sends out, in the street. */
  hammerRings: ScaleRing[] = [];
  hammerWait = 0;
  hammerNext = 0;
  /** The walker, on its way to another size (you wait); and how much of the handle that grows you back is left. */
  resizing: Resizing | null = null;
  growLeft = SHRINK.hp;
  /** How far you've got with SCALE (a try starts at the act you went down in). */
  scaleAct: 1 | 2 | 3 = 1;

  /** How big the walker looks (1: its own size). */
  get sized(): number {
    return this.resizing ? resizeAt(this.resizing) : 1;
  }
  /** In the street, small. */
  get small(): boolean {
    const h = this.level.proportion?.shrink?.hammers, p = this.player.pos;
    return !!h && p.x > h.min.x - 40 && p.x < h.max.x + 40 && p.z > h.min.z - 40 && p.z < h.max.z + 40;
  }

  /** CULL's drop-ships about (src/game/dropship.ts), and which of the level's have been sent (this life). */
  dropships: Dropship[] = [];
  shipsSent = new Set<number>();

  /** The walker's beam: what it's picked up (being pulled in, `t` of WALKER.grab.pull, from `from`). */
  carried: { spec: MiniSpec; t: number; from: Vec3 } | null = null;
  /** ...and what it's thrown, in the air. */
  thrown: { spec: MiniSpec; pos: Vec3; vel: Vec3; spin: number }[] = [];

  /** SCALE's town: towers (and cranes) on their way over, and the time till each lands; fuel tanks about to go. */
  falling: { spec: MiniSpec; dir: { x: number; z: number }; t: number }[] = [];
  fuelling: { at: Vec3; t: number }[] = [];

  /** Where the walker holds what it's carrying: up off its right shoulder, a little out in front (in sight). */
  carryPoint(): Vec3 {
    const p = this.player.pos, y = this.player.yaw;
    const fx = -Math.sin(y), fz = -Math.cos(y);
    return { x: p.x + fx * 1.2 - fz * 1.9, y: p.y + WALKER.eye + 2.1, z: p.z + fz * 1.2 + fx * 1.9 };
  }

  /** What the beam would pick up now: the car (or tree) nearest the crosshair, in reach. */
  grabTarget(): MiniSpec | null {
    if (!this.walker || this.carried || !this.level.minis) return null;
    const G = WALKER.grab;
    const e = this.aimFrom(), look = lookDir(this.player.yaw, this.player.pitch);
    let best: MiniSpec | null = null, bestA = G.cone;
    for (const m of this.level.minis) {
      if ((m.kind !== 'car' && m.kind !== 'tree') || m.h > 1.6 || !m.group || this.culled.has(m.group)) continue;
      const dx = m.pos.x - e.x, dy = m.pos.y + m.h / 2 - e.y, dz = m.pos.z - e.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > G.reach || d < 1) continue;
      // (How far off the crosshair, with a little allowance for how small it is far off)
      const a = Math.acos(Math.min(1, (dx * look.x + dy * look.y + dz * look.z) / d)) - 0.6 / d;
      if (a < bestA) {
        bestA = a;
        best = m;
      }
    }
    return best;
  }

  /** What the use button does in the walker now: pick something up, throw it, or nothing. */
  get walkerUse(): 'grab' | 'throw' | null {
    if (!this.walker || this.cinema || this.dying > 0) return null;
    if (this.carried) return this.carried.t >= WALKER.grab.pull ? 'throw' : null;
    return this.grabTarget() ? 'grab' : null;
  }

  /** The shrunken town's small things, and the blocks they're made of (worked out once). */
  crushable: Block[] | null = null;

  /** What it's run down lately, and when. */
  ranDown = new Map<Enemy, number>();
  /** The marks to draw: what the next salvo's for (none while they're reloading, or outside the walker). */
  get rocketMarks(): Vec3[] {
    if (!this.walker || this.cinema || this.dying > 0 || this.walker.rockets > 0) return [];
    const h = this.hittables();
    return rocketLocks(this).map((i) => h[i].pos);
  }
  salvoLocks: number[] = [];

  /** The stage's champion (src/game/champion.ts), if it has one. */
  private champState?: Champ | null;
  get champ(): Champ | null {
    if (this.champState === undefined) this.champState = this.level.champion ? createChamp(this.level.champion) : null;
    return this.champState;
  }
  /** Whatever stands between you and the boss: on now; done with (or there isn't one). */
  get midOn(): boolean {
    return this.mini?.state === 'on' || this.champ?.state === 'on' || this.champ?.state === 'dying';
  }
  get midOver(): boolean {
    return (!this.mini || this.mini.state === 'done') && (!this.champ || this.champ.state === 'done');
  }

  /** The stage's miniboss, if it has one: waiting for you, on (its field up), done. */
  private miniState?: {
    spec: MinibossSpec; state: 'waiting' | 'on' | 'done'; wave: number; next: number; posts: Box[]; most: number;
    /** Its wall (if it has one): whose turn, where that turn's got to, how long left of it; its slab and lanes. */
    wall: { turn: number; phase: 'gap' | 'warn' | 'open' | 'close'; t: number; eyes: number; slab: Box; lanes: Box[] } | null;
  } | null;
  get mini() {
    if (this.miniState === undefined) {
      const spec = this.level.miniboss;
      this.miniState = spec ? { spec, state: 'waiting', wave: -1, next: 0, posts: fieldPosts(spec), most: 0, wall: spec.wall ? freshWall(spec) : null } : null;
    }
    return this.miniState;
  }

  /** The lane the wall's burning now (its index), or -1. */
  wallLane(): number {
    const w = this.mini?.wall;
    if (!w || this.mini!.state !== 'on' || w.phase !== 'open') return -1;
    return wallEyes(this)[w.turn]?.alive ? w.turn : -1;
  }

  /** The miniboss's bar: its name and wave, and what's left of the wave in there (null: not on). */
  miniBar(): { name: string; hp: number; max: number } | null {
    const c = this.champ;
    if (c && (c.state === 'on' || c.state === 'dying')) return { name: c.spec.name, hp: c.hp, max: c.max };
    const m = this.mini;
    if (!m || m.state !== 'on' || (m.wave < 0 && !m.wall)) return null;
    const s = m.spec;
    // A wall: its eyes' life (all of it, from the start)
    if (m.wall) {
      const eyes = wallEyes(this);
      const hp = eyes.reduce((t, e) => t + (e.alive ? Math.max(0, e.hp) : 0), 0);
      const left = eyes.filter((e) => e.alive).length;
      return { name: left === 0 ? s.name : `${s.name} · ${left === 1 ? 'LAST EYE' : `${left} EYES`}`, hp, max: eyes.length * EYE.hp };
    }
    let hp = 0;
    for (const e of this.enemies) {
      if ((e.alive || (e.warp ?? 0) > 0) && inMiniField(s, e.pos.x, e.pos.z, 0.5) && e.pos.y - s.at.y < 12 && e.pos.y - s.at.y > -4) hp += Math.max(0, e.hp);
    }
    m.most = Math.max(m.most, hp);
    return { name: `${s.name} · ${m.wave + 1 >= s.waves.length ? 'LAST WAVE' : `WAVE ${m.wave + 1} OF ${s.waves.length}`}`, hp, max: m.most };
  }

  /** The highest floor at (x, z) no higher than `top`, with room to stand on it (null: none). */
  floorAt(x: number, z: number, top: number): number | null {
    let best: number | null = null;
    for (const b of this.solids) {
      if (x <= b.min.x || x >= b.max.x || z <= b.min.z || z >= b.max.z) continue;
      if (b.max.y <= top && (best === null || b.max.y > best)) best = b.max.y;
    }
    if (best === null) return null;
    const f = best;
    const blocked = this.solids.some((b) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.min.y < f + 2 && b.max.y > f + 0.3);
    return blocked ? null : f;
  }

  step(input: SimInput, dt: number): void {
    dt = focused(this, input, dt);
    this.time += dt;
    if (this.pieces.length) {
      this.enemies.push(...this.pieces);
      this.emit({ type: 'split', at: { ...this.pieces[0].pos } });
      this.pieces = [];
    }

    if (this.dying > 0) {
      this.dying -= dt;
      if (this.dying <= 0) {
        this.dying = 0;
        this.respawnAfterDeath();
      }
      return;
    }
    if (this.finished) return;
    if (this.winning > 0) {
      this.winning -= dt;
      if (this.winning <= 0) {
        this.winning = 0;
        if (this.restartAfterClear) this.restartStage();
        else {
          this.finished = true;
          this.emit({ type: 'stageDone' });
        }
      }
      return;
    }

    this.invuln = Math.max(0, this.invuln - dt);
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    const p = this.player;
    // A cinematic: you stand and watch (nothing can hurt you while it talks)
    if (this.finale && (input.jumpPressed || input.firePressed) && this.boss!.t > SKIP_AFTER) this.boss!.t = Math.max(this.boss!.t, FINALE[this.boss!.kind]!.time); // (seen it)
    if (this.unfold?.mode === 'flat') input = flatInput(this.unfold, input);
    if (this.cinema || this.finale || this.resizing || this.unfold?.mode === 'fold') {
      input = { moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false, firePressed: false, fireHeld: false, slidePressed: false };
      this.invuln = Math.max(this.invuln, 0.2);
    }
    if (stepResize(this, dt)) { if (this.resizing) this.player.vel = v3(); }
    if (this.walker) input = walkerMoves(this, input, dt); // (it doesn't slide: it dashes; and its boosters, its dive)
    stepArena(this, dt);
    stepMovers(this, dt);
    stepMini(this, dt);
    stepChampion(this, dt);
    const solids = this.solids;

    // Player (or the Ray Line pulling him)
    this.lineCooldown = Math.max(0, this.lineCooldown - dt);
    if (this.lineBuffer > 0 && !input.linePressed) {
      // A press waiting for a lock: fire once there's one (or when it runs out, the flick that misses)
      this.lineBuffer = Math.max(0, this.lineBuffer - dt);
      if (this.line) this.lineBuffer = 0;
      else if (this.lineAim() >= 0 || this.lineBuffer === 0) {
        this.lineBuffer = Math.max(this.lineBuffer, 1e-9);
        fireLine(this);
        this.lineBuffer = 0;
      }
    }
    if (input.linePressed) fireLine(this);
    const carried = !!this.carry?.chest || !!this.carry?.pad;
    const still = { jumped: false, airJumped: false, landed: false, landSpeed: 0, slid: false, splash: null, stroked: false, jetted: false };
    // The Clip Dash: slide in mid-air. Glitch barriers aren't there for you while it lasts.
    if (!carried && !this.line && this.tools.has('clipDash') && tryClipDash(this.clipDash, p, input)) this.emit({ type: 'clipDash', at: { ...p.pos } });
    let mine = phasing(this.clipDash) && this.glitchNow.length ? solids.filter((b) => !(b as Block).glitch) : solids;
    if (this.cubes.length) mine = [...mine, ...this.cubes.filter((c) => !c.held && c.away <= 0).map(cubeBox)];
    if (this.dressing.length) mine = [...mine, ...dressingNow(this.dressing, bodyBox(p.pos, bodyOf(p)), solids, this.movers, this.mini?.state !== 'done')];
    const wire = (this.web || this.boss?.mesh) && !carried ? wirePlate(this, dt) : null;
    if (wire) mine = [...mine, wire.plate];
    const before = { ...p.pos };
    const rails = this.rails();
    if (this.grind && !rails.includes(this.grind.rail)) leaveRail(this, false); // (its rail's gone from under you)
    const grinding = !!this.grind && !carried && !this.line;
    // (a lane hop: the stick's no say till you're down)
    const held = this.hop ? { ...input, moveX: 0, moveZ: 0 } : input;
    // Thrown by a coil: the throw's its own, the stick only leans on it
    const ride = this.springs?.ride ?? null;
    if (ride) {
      p.stun = 0;
      p.slide = 0;
      const w = wishDir(p.yaw, input.moveX, input.moveZ);
      p.vel.x = ride.vx + w.x * SPRINGS.lean;
      p.vel.z = ride.vz + w.z * SPRINGS.lean;
    }
    const ev: StepEvents = grinding ? rideRail(this, input, dt) : carried ? still : this.line ? pullLine(this, input, dt) : stepPlayer(p, ride ? { ...held, moveX: 0, moveZ: 0, jumpHeld: false, jumpPressed: false } : held, dt, mine, ride ? { ...this.tuning, airAccel: 0 } : this.tuning, this.water);
    if (ev.stroked) this.emit({ type: 'swim', what: 'kick', at: { ...p.pos } });
    if (ev.jetted) this.emit({ type: 'swim', what: 'jet', at: { ...p.pos } });
    if (ev.jumped && wire && wire.lift > 0) p.vel.y += Math.min(WEB.lift, wire.lift); // (off the front of a swell: up you go)
    updateWeb(this, dt);
    if (this.deep && !carried && !this.line) updateDeep(this, dt, mine);
    if (ride) {
      ride.t += dt;
      if (p.grounded || ride.t > ride.time + 2 || (Math.abs(p.vel.x) + Math.abs(p.vel.z) < 0.01 && Math.abs(ride.vx) + Math.abs(ride.vz) > 1)) {
        this.springs!.ride = null;
        if (p.grounded) {
          // (You land on your feet: no sliding on off the far edge)
          const k = Math.min(1, SPRINGS.land / (Math.hypot(p.vel.x, p.vel.z) || 1));
          p.vel.x *= k;
          p.vel.z *= k;
          this.emit({ type: 'coil', what: 'down', at: { ...p.pos } });
        }
      }
    }
    if (this.hop) {
      this.hop.t += dt;
      if (this.hop.t > this.hop.time + RUN.hopLate || p.grounded || this.line) this.hop = null;
    }
    const bending = this.runRules && !this.grind && !this.hop && !this.line && !p.grounded && bendJump(this, rails, input, dt);
    if (this.runRules && !bending && !this.grind && !this.hop && !this.line && !p.grounded && p.vel.y < 0) railMagnet(this, rails, dt);
    leanDown(this, dt);
    crashes(this);
    stepHazards(this);
    // Coming down onto a rail: on you get
    this.railWait = Math.max(0, this.railWait - dt);
    if (!this.grind && !p.grounded && !carried && (!this.line || this.line.swing) && !this.cinema && rails.length) {
      const g = (this.hop && tryCatch([this.hop.rail], p.pos, p.vel, p.yaw, null, 0)) || tryCatch(rails, p.pos, p.vel, p.yaw, this.lastRail, this.railWait);
      const run = this.runRules;
      if (g && run) {
        g.min = run.min;
        g.speed = Math.max(g.speed, run.catch);
        // (and always on along the line: never back down it, however you came down on the rail. A grind run's rails
        // are laid the way it goes)
        g.dir = 1;
      }
      if (g && this.line) {
        // Swung onto a rail: the line lets go
        this.line = null;
        this.emit({ type: 'lineEnd' });
      }
      if (g && isEdge(this.boss?.cull?.full, g.rail)) g.dir = 1; // (CULL's edges: they only go one way, up to its lens)
      if (g) {
        this.grind = g;
        this.hop = null;
        p.slide = 0;
        p.dash = 0;
        p.airJumps = p.maxAirJumps;
        this.emit({ type: 'grindStart', at: { ...p.pos }, laid: !!g.rail.laid });
      }
    }
    if (this.level.vantages || this.level.loops || this.level.gazes) stepVantage(this, before, dt);
    if (this.viewports && !carried && !this.line) throughViewports(this, input, ev, dt);
    // A sorting belt carries you along on it; a scrub field wipes your viewports as you go through
    if (!carried && !this.line && p.grounded) {
      const belt = beltUnder(bodyBox(p.pos, bodyOf(p)), solids);
      if (belt) moveAndCollide(p.pos, bodyOf(p), { x: belt.x * dt, y: 0, z: belt.z * dt }, mine);
    }
    const fields = this.level.fields;
    if (fields && this.viewports && inField(bodyBox(p.pos, bodyOf(p)), fields)) {
      if (this.viewports.ports[0] || this.viewports.ports[1]) {
        this.viewports.ports = [null, null];
        this.emit({ type: 'fieldScrub', at: { ...p.pos } });
      }
    }
    stepClipDash(this.clipDash, p, dt, this.glitchNow);
    if (this.plunging) holdFall(this, dt);
    // A current (Mission 3) carries you along while you're in it, in the water
    if (!carried && !this.line && p.inWater && this.level.currents) {
      const c = this.level.currents.find((k) => { const b = k.box; return p.pos.x > b.min.x && p.pos.x < b.max.x && p.pos.z > b.min.z && p.pos.z < b.max.z && p.pos.y + 0.9 > b.min.y && p.pos.y < b.max.y && currentOn(k, this.time); });
      // A vent lifts you (like a lift band); a current carries you along
      if (c && c.push.y > 0) {
        p.vel.y = Math.max(p.vel.y, c.push.y);
        p.grounded = false;
      } else if (c) moveAndCollide(p.pos, bodyOf(p), { x: c.push.x * dt, y: c.push.y * dt, z: c.push.z * dt }, mine);
    }
    // NORMAL's gravity bands (Mission 6's walkways): lit, they push you along them, or lift you up them
    const drift = !carried && !this.line && !this.cinema && this.level.drifts ? driftAt(this.level.drifts, p.pos, this.time) : null;
    if (drift) {
      if (drift.push.y > 0) {
        p.vel.y = Math.max(p.vel.y, drift.push.y);
        p.grounded = false;
      }
      moveAndCollide(p.pos, bodyOf(p), { x: drift.push.x * dt, y: 0, z: drift.push.z * dt }, mine);
    }
    if (drift !== this.drift && drift) this.emit({ type: 'drift', at: { ...p.pos }, lift: drift.push.y > 0 });
    this.drift = drift;
    // The Gravity Boots: up grip walls, and hanging from grip ceilings
    const grip = !carried && !this.line && this.tools.has('gravityBoots') ? gripStep(p, input, dt, solids as readonly Block[]) : null;
    // Gravity pads (Mission 6's rooms)
    if (!carried && !this.cinema) checkPads(this, input);
    if (grip && grip !== this.grip) this.emit({ type: 'grip', how: grip });
    this.grip = grip;
    if (ev.splash) this.emit({ type: 'splash', at: { x: p.pos.x, y: this.waterSurfaceAt(p.pos), z: p.pos.z } });
    if (ev.slid) this.emit({ type: 'slide' });
    if (ev.jumped) this.emit({ type: 'jump' });
    if (ev.airJumped) this.emit({ type: 'airJump', at: { ...p.pos } });
    if (ev.landed) this.landed = ev.landSpeed;
    if (ev.landed) this.emit({ type: 'land', speed: ev.landSpeed });

    if (p.grounded || (this.grind && this.level.grindRun) || (this.deep && p.inWater)) { // (a grind run's checkpoints are over its rails)
      for (const cp of this.level.checkpoints) {
        const a = cp.area;
        if (cp === this.checkpoint || !a) continue;
        if (p.pos.x > a.min.x && p.pos.x < a.max.x && p.pos.y > a.min.y && p.pos.y < a.max.y && p.pos.z > a.min.z && p.pos.z < a.max.z) {
          this.checkpoint = cp;
          this.emit({ type: 'checkpoint' });
          notCaught(this);
        }
      }
    }

    this.player.maxAirJumps = this.tools.has('springBoots') ? 1 : 0;
    updateCulling(this, dt);
    updateUnfold(this, dt);
    updateStory(this, input);
    if (updateCollapse(this, dt)) return;

    // Doors
    let doorsMoved = false;
    this.doors.forEach((d, index) => {
      const before = d.open;
      const ev = stepDoor(d, dt, p.pos);
      if (d.open !== before) doorsMoved = true;
      if (ev === 'opening') this.emit({ type: 'doorOpening', index });
      if (ev === 'closing') this.emit({ type: 'doorClosing', index });
      if (ev === 'locked') this.emit({ type: 'doorLocked', index });
    });
    if (doorsMoved) this.updateSolids();

    const goal = this.level.goal;
    if (goal) {
      const c = this.chest();
      if (Math.hypot(c.x - goal.x, c.y - goal.y, c.z - goal.z) < GOAL_REACH) {
        this.winning = CLEAR_TIME;
        p.vel = v3();
        this.emit({ type: 'stageClear' });
        return;
      }
    }

    const spiked = (this.level.spikes ?? []).some((k) => p.pos.x > k.min.x && p.pos.x < k.max.x && p.pos.z > k.min.z && p.pos.z < k.max.z && p.pos.y < k.max.y && p.pos.y > k.min.y - 1);
    this.fallTop = p.grounded || this.carry || this.boss?.normal?.act === 4 ? p.pos.y : Math.max(this.fallTop, p.pos.y);
    const fell = this.level.fallFar !== undefined && this.fallTop - p.pos.y > this.level.fallFar;
    const lens = this.boss?.cull?.full?.inside, outOfLens = !!lens && p.pos.y < lens.floor - 5;
    if (p.pos.y < this.level.killY || spiked || fell || outOfLens) {
      this.fallTop = -Infinity;
      this.emit(spiked ? { type: 'spiked', at: { ...p.pos } } : { type: 'pit' });
      this.hurt(this.boss?.penrose?.act === 3 && this.boss.mode !== 'dormant' ? PENROSE.tiles.fall : PIT_DAMAGE, null, true);
      // Fell out of a turning room: it's back as it was, so you can get in again
      if (this.rooms.length) resetRooms(this, false);
      // Caught by CULL's sweep (or just fell): the way from your checkpoint on is there again, the clock reset
      rewindSweep(this);
      const sb = this.boss;
      if (sb?.spline && sb.mode !== 'dormant' && sb.spline.act !== 'wait') backOnCircuit(this, sb);
      else if (sb?.edge?.split && sb.mode !== 'dormant') backOnSquare(this, sb);
      else if (sb?.penrose && sb.mode !== 'dormant') {
        // Down through its tiles (or off the edge): back up on the rim, the side you fell from
        const q = this.player, dx = q.pos.x - sb.pos.x, dz = q.pos.z - sb.pos.z, k = 24.4 / Math.max(0.5, Math.abs(dx), Math.abs(dz));
        q.pos = { x: sb.pos.x + Math.max(-24.4, Math.min(24.4, dx * k)), y: sb.pos.y + 0.05, z: sb.pos.z + Math.max(-24.4, Math.min(24.4, dz * k)) };
        q.vel = v3();
        q.stun = 0;
        q.yaw = Math.atan2(q.pos.x - sb.pos.x, q.pos.z - sb.pos.z);
        q.pitch = -0.5;
        this.line = null;
        this.invuln = INVULN_TIME * 1.5;
      }
      else if (outOfLens) {
        p.pos = { x: FIELD_MIDDLE.x, y: lens!.floor + 0.05, z: FIELD_MIDDLE.z + 3 };
        p.vel = v3();
        this.invuln = INVULN_TIME * 1.5;
      }
      else if (sb?.clip && sb.clip.act > 0) backOnIsland(this, sb);
      else if (sb?.ray && sb.mode !== 'dormant') this.player.pos = { x: sb.spawn.x, y: sb.spawn.y + 0.1, z: sb.spawn.z + 9 };
      else if (this.champ?.state === 'on') {
        // Off a champion's ground: back on it, on the side you came in
        const c = this.champ.spec;
        p.pos = { x: c.at.x, y: c.at.y + 0.05, z: c.ground.z1 - 1.6 };
        p.vel = v3();
        p.yaw = 0;
        this.invuln = INVULN_TIME * 1.5;
      }
      else this.placeAtCheckpoint();
      if (this.dying > 0) return;
    }

    handleFire(this, input, dt);
    if (this.cubes.length || this.level.sorter) stepCubes(this, dt);
    stepSorter(this, dt);

    // Player shots
    const targets = this.hittables();
    const homing = this.overdrive > 0 && this.lock?.alive ? this.lock.pos : null;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i];
      if (homing && shot.seek) shot.vel = steer(shot.vel, shot.pos, homing, dt);
      const hit = stepShot(shot, dt, solids, targets);
      if (!hit) continue;
      const n = this.enemies.length;
      const onBoss = hit.kind === 'target' && hit.index === n;
      const damage = CHARGE.damage[shot.level] * (shot.power ? (onBoss ? shot.power.boss : shot.power.other) : 1);
      // On a machine's top, or in its back: a CRIT
      const foe = hit.kind === 'target' && hit.index < n ? this.enemies[hit.index] : null;
      const crit = !!foe && isCrit(hit.point, shot.vel, foe.pos, foe.radius, foe.yaw);
      if (shot.burst) {
        // The walker's shell: whatever it hit takes the shell, then everything round it the burst
        this.shots.splice(i, 1);
        if (hit.kind === 'target') this.hitTarget(hit.index, damage, 'buster', hit.point, shot.vel, crit);
        shellBurst(this, hit.point);
        continue;
      }
      if (onBoss && shot.parried && this.boss?.ray && raySunned(this.boss)) {
        this.shots.splice(i, 1);
        this.emit({ type: 'ray', what: 'sunBack', at: bossCentre(this.boss) });
        this.emit({ type: 'bossHit', at: hit.point, weak: true });
        continue;
      }
      let pierce = false;
      if (hit.kind === 'wall' && hitPicture(this, hit.point)) { this.shots.splice(i, 1); continue; }
      if (hit.kind === 'wall' && !chipBarricade(this, hit.point, damage)) this.emit({ type: 'shotWall', at: hit.point });
      // A full charge blasts straight through anything it destroys.
      if (hit.kind === 'target') pierce = this.hitTarget(hit.index, damage, 'buster', hit.point, shot.vel, crit) === 'killed' && shot.level === 2;
      if (!pierce) this.shots.splice(i, 1);
    }
    updateRing(this, dt);
    updateBubbles(this, dt);
    if (this.walker) updateWalker(this, input, dt);
    else updateBlade(this, input, dt);
    updateCosmos(this, dt);
    updateSweep(this, dt);
    updateSprings(this, dt);
    updateLoose(this, dt);
    updateSlices(this);
    updateWatch(this, input, dt);
    if (updateGlow(this, dt)) return;
    updateShell(this, dt);
    if (this.range) {
      const was = this.range.t;
      if (stepRange(this.range, dt)) this.emit({ type: 'rangeOut' });
      else if (this.range.running && was < 0 && this.range.t >= 0) this.emit({ type: 'rangeGo' });
    }
    if (this.level.home) updateHome(this, dt);
    updateCores(this, dt);
    updateRooms(this, dt);
    updateWeights(this, dt);
    if (this.sheets.length) updateSheets(this, dt);

    // Boss
    const b = this.boss;
    if (b && bossStep(this, b, p, dt, solids)) return;

    // Enemies
    // Only so many shooters wind up at once: those already at it hold turns; the rest wait theirs
    stepMachines(this, p, input, solids, dt);

    // Pickups
    const box = bodyBox(p.pos, bodyOf(p));
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const k = this.pickups[i];
      if (!stepPickup(k, dt, solids, this.level.killY)) {
        this.pickups.splice(i, 1);
        continue;
      }
      if (this.upgrades.has('pipMagnet') && this.dying === 0) {
        // Pip pulls it in: straight at your chest, through anything
        const c = this.chest();
        const dx = c.x - k.pos.x, dy = c.y - k.pos.y, dz = c.z - k.pos.z;
        const d = Math.hypot(dx, dy, dz);
        if (d < UPGRADE.magnetRange && d > 0.01) {
          const step = Math.min(d, UPGRADE.magnetSpeed * dt) / d;
          k.pos.x += dx * step; k.pos.y += dy * step; k.pos.z += dz * step;
          k.grounded = true; // no falling while it's pulled
          k.vel.y = 0;
        }
      }
      if (this.dying === 0 && touchesPlayer(k, box)) {
        this.pickups.splice(i, 1);
        if (k.kind === 'bolt') {
          this.emit({ type: 'boltsGot', n: boltValue(k), at: { ...k.pos } });
          continue;
        }
        this.emit({ type: 'pickup', at: k.pos, big: k.big, kind: k.kind });
        if (k.kind === 'health') this.healing += healAmount(k);
        else {
          const a = this.arsenal;
          const w = a.equipped !== 'buster' && energyOf(a) < MAX_ENERGY ? a.equipped : neediest(a);
          if (w) a.energy[w] = Math.min(MAX_ENERGY, energyOf(a, w) + healAmount(k));
        }
      }
    }

    // Health ticks in a bar at a time
    if (this.healing > 0) {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.healTimer = HEAL_TICK;
        if (this.hp < this.maxHp) this.hp++;
        this.healing = this.hp < this.maxHp ? this.healing - 1 : 0;
      }
    }

    if (!this.cleared && this.enemiesLeft === 0 && this.enemies.length > 0) {
      this.cleared = true;
      this.emit({ type: 'cleared' });
    }
  }
}
