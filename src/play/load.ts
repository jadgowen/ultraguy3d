// A level, loaded: its rooms, its machines, its boss, its weather (everything here is that level's, and goes with it).
import * as THREE from 'three';
import { type MusicName } from '../audio';
import { Sim } from '../game/sim';
import { DEFAULT_THEME, type Level, type Theme } from '../game/level';
import { MISSIONS, BOSS_THEMES, CHAPTERS, type Chapter } from '../levels';
import { Ending } from './ending';
import { WalkerToys } from '../render/walkerToys';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { StrikeMeshes, TideMesh, VoltMesh } from '../render/boss';
import { EnemyMeshes, PickupMeshes } from '../render/effects';
import { HeavyFx } from '../render/heavy';
import { MinibossField, WallFx } from '../render/miniboss';
import { ChampionMeshes } from '../render/champion';
import { CoreMeshes, FaceMesh } from '../render/face';
import { AnchorMeshes, RayMesh } from '../render/ray';
import { FogMesh } from '../render/fog';
import { Marsh } from '../render/marsh';
import { NormalMesh } from '../render/normal';
import { ChamberDressing } from '../render/chamber';
import { WeightMeshes } from '../render/weights';
import { Plunge } from '../render/plunge';
import { SquareDressing } from '../render/gridsquare';
import { CutCity } from '../render/cutcity';
import { GridCuts, SliceMeshes } from '../render/slices';
import { RoomMeshes } from '../render/turn';
import { ClipMesh, EdgeFront } from '../render/clip';
import { IslandDressing } from '../render/island';
import { SheetMeshes } from '../render/sheets';
import { MeshBossMesh } from '../render/meshboss';
import { CubeMeshes, DepthMesh, ViewportMeshes } from '../render/depth';
import { CHUTES as DEPTH_CHUTES, HALL as DEPTH_HALL, WORKS } from '../levels/depthworks';
import { WorksDressing } from '../render/works';
import { UnfoldMeshes } from '../render/unfold';
import { Stills } from '../render/stills';
import { lightAll } from '../render/quick';
import { SortHall } from '../render/sorthall';
import { VIEWPORT } from '../game/viewport';
import { WebMesh } from '../render/web';
import { CosmosMeshes } from '../render/cosmos';
import { CullMesh, PipBuddy } from '../render/cull';
import { VoidMeshes } from '../render/cullArena';
import { RangeMeshes } from '../render/range';
import { DriftMeshes } from '../render/drifts';
import { ScaleMesh } from '../render/scale';
import { ProportionMeshes } from '../render/proportion';
import { type Boss, createBoss } from '../game/boss';
import { PenroseMesh } from '../render/penrose';
import { VantageMeshes } from '../render/vantage';
import { IllusionMeshes } from '../render/illusion';
import { SplineMesh } from '../render/spline';
import { RailMeshes } from '../render/rails';
import { BlastMarks, NightLine } from '../render/nightline';
import { MiniMeshes } from '../render/minicity';
import { trophiesUp } from '../game/home';
import { HomeToys } from '../render/homeToys';
import { haulerNow } from '../levels/hauler';
import { type Rush, patched } from '../game/gauntlet';
import { type Fighter, boutLevel, chapterOf, toBoss } from '../levels/bouts';
import { type Run, carryIn, runLevels } from '../game/survival';
import { ExMeshes } from '../render/ex';
import { SketchbookMeshes } from '../render/sketchbook';
import { StoryMeshes } from '../render/story';
import { type Scenery, buildScenery } from '../render/scenery';
import { DoorMeshes, GoalMesh, buildWorld, disposeTree, mistSky, skyLight, screenTexture, waterSeenFrom } from '../render/world';
import { type Line } from '../story/script';
import { Lighthouse } from '../render/lighthouse';
import { EdgeMesh } from '../render/edge';
import { VertexMesh } from '../render/vertex';
import { TowerDressing } from '../render/tower';
import { SpringTown } from '../render/springtown';
import { DomeDressing } from '../render/faceDome';
import { Undersea, deepAir } from '../render/undersea';
import { SpikeMeshes } from '../render/spikes';
import { type ToolId, HELD_TOOLS } from '../game/tools';
import { storeSave } from '../save';
import { arm, camera, debris, dialogue, feel, finale, hud, particles, portraits, renderer, save, scene, sharpness, sound, veil } from './stage';
import { lastCard } from './flow';
import { homeBase, pipTaken } from './home';
import { dress } from './bench';
import { setFlight } from './fly';

export let beamT: number | null = null;
/** He's gone up the beam out (the flash has gone off). */
export let beamedOut = false;

/**
 * Rivet fitting what you brought home: his lines (`t` null), then the part forges onto you (`t` counting:
 * the action waits), seen from beside you both.
 */
export let fit: { tool: ToolId; t: number | null; wide: THREE.Vector3; wideLook: THREE.Vector3; cam: THREE.Vector3; look: THREE.Vector3 } | null = null;

/** The top of whatever's under a point (for where a bomb will land), or null. */
export function floorUnder(x: number, y: number, z: number): number | null {
  let top: number | null = null;
  for (const b of sim.solids) if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.max.y <= y + 0.01 && (top === null || b.max.y > top)) top = b.max.y;
  return top;
}

// --- The stage: its sim and everything drawn for it ---
/** Nothing much: what's loaded behind the title screen, till a chapter is. */
export const NOWHERE: Level = { name: '', blocks: [{ kind: 'floor', min: { x: -4, y: -1, z: -4 }, max: { x: 4, y: 0, z: 4 } }], spawn: { x: 0, y: 0, z: 0 }, spawnYaw: 0, killY: -20, checkpoints: [], enemies: [], pickups: [], doors: [], water: [], goal: null, boss: null };
export let stage: { level: Level; music: MusicName } = { level: NOWHERE, music: 'title' };
/** Which chapter of the story (null: none yet, at the title). */
export let chapter: Chapter | null = null;

/** This mission's boss's own music (its two phases), or the shared one. */
export const bossTheme = (): MusicName => (chapter && BOSS_THEMES[chapter]) || 'boss';
export let storyMeshes!: StoryMeshes;
/** The end of Act 1: the Hauler isn't here yet, is flying in, or is down with its ramp out. */
export let hauler: 'away' | 'coming' | 'here' = 'away';

/** This mission's been done before (played again from the Hauler's table): no welcome-back lines after. */
export let replaying = false;

/** The end of it all, while it's on (src/play/ending.ts). */
export let theEnd: Ending | null = null;
export let vertexMesh!: VertexMesh;
/** Mission 1: VERTEX's water tower, dressed (its roof, windows, walls). */
export let tower: TowerDressing | null = null;

/** Mission 1: its coils, its sign, its skylight, its beam (src/render/springtown.ts). */
export let springTown: SpringTown | null = null;

/** Mission 3: FACE's dome, dressed (its force field, plates, pylons). */
export let dome: DomeDressing | null = null;

/** Mission 3's caves: the rock, FACE's skins, LURE, all that lives there. */
export let undersea: Undersea | null = null;

/** FACE's cinematic: how many of its panels have locked into place (a click each). */
export let faceLocked = 0;

/** Mission 5: FOG's marsh, dressed (what's drawn and what isn't, its lanterns, the ferry, the bell, over the top of it). */
export let marsh: Marsh | null = null;

/** The air, now: how far you see, its colour, how much of the sky it takes, how fast it changes (airFog). */
const AIR = { near: 45, far: 140, colour: new THREE.Color(), sky: 0, rate: 0.8 };
const WHITE_FOG = new THREE.Color('#dfe7e2'), EVENING = new THREE.Color('#e0a890'), DAWN = new THREE.Color('#f0c8a0');
/** How far the sky's washed out by FOG's mist (0 .. 1). */
let whiteK = 0;
let skyMesh: THREE.Mesh | null = null;
export let edgeMesh!: EdgeMesh;
/** Shots EDGE has turned (a hint after a few). */
export let edgeParries = 0;
export let normalGlances = 0;
/** Shots off VERTEX's shut shell (Rivet says something after a few). */
export let vertexGlances = 0;

/** Mission 2: lines already said (the hold, EDGE at half health). */
export const said = new Set<string>();
export const rampage = { n: 0, t: 0 };
export let sim!: Sim;
export let stageRoot: THREE.Group | null = null;
export let followSun!: (focus: THREE.Vector3) => void;
export let doorMeshes!: DoorMeshes;
export let goalMesh: GoalMesh | null = null;
export let scenery: Scenery | null = null;
export let enemyMeshes!: EnemyMeshes;
export let heavyFx!: HeavyFx;
export let miniField: MinibossField | null = null;
export let champMeshes: ChampionMeshes | null = null;
export let wallFx: WallFx | null = null;
export let pickupMeshes!: PickupMeshes;
export let voltMesh!: VoltMesh;
export let strikeMeshes!: StrikeMeshes;
export let tideMesh!: TideMesh;
export let faceMesh!: FaceMesh;
export let coreMeshes!: CoreMeshes;
export let rayMesh!: RayMesh;
export let anchorMeshes!: AnchorMeshes;
export let fogMesh!: FogMesh;
export let normalMesh!: NormalMesh;
export let scaleMesh!: ScaleMesh;
/** SCALE's town: what's been stretched, the express, the hammers; and SCALE itself, looking in over the rim at you. */
export let proportion: ProportionMeshes | null = null;
export let watcher: { mesh: ScaleMesh; b: Boss; up: number; side: number } | null = null;
export let penroseMesh!: PenroseMesh;
export let vantageMeshes: VantageMeshes | null = null;
export let illusionMeshes: IllusionMeshes | null = null;
/** VANTAGE, over the road that folds up (not the one you fight). */
export let overRoad: { mesh: PenroseMesh; b: Boss; up: number; chase: boolean } | null = null;
export let splineMesh!: SplineMesh;
export let railMeshes: RailMeshes | null = null;
/** The night line's lamps and barrier lights (a grind run), and chasers' bombs' warning rings. */
export let nightLine: NightLine | null = null;
export let blastMarks: BlastMarks | null = null;
export let miniMeshes: MiniMeshes | null = null;
/** SCALE's town: the walker's beam and what it's holding and thrown, and CULL's drop-ships. */
export let walkerToys: WalkerToys | null = null;

/** Mission 6: NORMAL's room, dressed (its wells and spike banks, its rings away from it, the edge lights). */
export let chamber: ChamberDressing | null = null;

/** ...its weights and their plates, all through the mission; and the well you both fall down at the end. */
export let weightMeshes: WeightMeshes | null = null;
export let plunge: Plunge | null = null;
export let works: WorksDressing | null = null;
export let unfoldMeshes: UnfoldMeshes | null = null;
export let stills: Stills | null = null;
/** Frames till every shader's made ready (its lights have to be on first). */
export let warming = 0;
export let sortHall: SortHall | null = null;
export let lighthouse: Lighthouse | null = null;
/** Mission 2: the city (and it coming apart), EDGE's cuts across the way, his square, and his grid on it. */
export let cutCity: CutCity | null = null;
export let sliceMeshes: SliceMeshes | null = null;
export let square: SquareDressing | null = null;
export let gridCuts: GridCuts | null = null;
export let roomMeshes!: RoomMeshes;
export let clipMesh!: ClipMesh;
export let edgeFront!: EdgeFront;
/** Mission 7: round CLIP's island (the edge of the world past it); its sheets, and what they cut. */
export let island: IslandDressing | null = null;
export let sheetMeshes: SheetMeshes | null = null;
/** A sheet's handle was hit: how high it rings (each hit on the run, a bit higher). */
export let shoveRing = 0;
export let meshBossMesh!: MeshBossMesh;
/** Mission 8: the back of the world, all of it wire (src/render/web.ts). */
export let webMesh: WebMesh | null = null;

/** Mission 8: the Depth Works (the viewports and the views through them, the cubes and plates, DEPTH). */
export let viewportMeshes: ViewportMeshes | null = null;
export let cubeMeshes: CubeMeshes | null = null;
export let depthMesh!: DepthMesh;
export let cullMesh!: CullMesh;
/** The way to CULL: the stars, its panels, its picture, its shutter, the pieces of everywhere (Mission 9). */
export let cosmosMeshes: CosmosMeshes | null = null;
export let pipBuddy!: PipBuddy;
/** CULL's arena (Mission 9): its tiles moving, flickering, going; the void round it. */
export let arenaMeshes: VoidMeshes | null = null;

/** CULL's cinematic: where the camera was when it started (it hands back from there), and you. */
export let cine: { from: THREE.Vector3; yaw: number; pitch: number } | null = null;
export let rangeMeshes: RangeMeshes | null = null;
/** NORMAL's gravity bands, on Mission 6's walkways. */
export let driftMeshes: DriftMeshes | null = null;

/** Island tiles shaking before they fall (CLIP's fight), and until when. */
export const shaking = new Map<string, number>();

/** Your eyes were under water last frame. */
export let wasUnder = false;

/** The loaded hero model (the fall's UltraGuy is a copy of it). */
export let heroGltf: GLTF | null = null;

/** A bout from the Sketchbook (src/play/bout.ts), if that's what this is. None of it's the story: nothing here's written down
 *  as done, or where you're up to. */
export interface Bout {
  who: Fighter | null;
  ex: boolean;
  /** Fighting it, this long; hit, this many times. */
  t: number;
  hits: number;
  /** SURVIVAL: how it's going. (null: one boss, and that's it.) */
  run: Run | null;
  /** BOSS RUSH: how that's going (src/game/gauntlet.ts). */
  rush?: Rush | null;
  /** It's over: only the page to look at. */
  over: boolean;
}
export let bout: Bout | null = null;

/** Straight to a boss, or (nobody) SURVIVAL's ring. */
export function loadBout(b: Bout): void {
  bout = b;
  const who = b.who, id: Chapter = who ? chapterOf(who) : 'sketchbook', level = who && who !== 'skybox' ? boutLevel(who, b.ex) : CHAPTERS[id].level;
  chapter = id;
  replaying = true;
  hauler = 'away';
  build({ level, music: bossTheme() }, new Sim(level, Math.random, [], { tools: save.tools, notes: save.notes, upgrades: save.upgrades, levels: b.run ? runLevels(b.run, save.levels) : { ...save.levels }, bolts: false }));
  dialogue.muted = true;
  sim.exMode = b.ex;
  if (who && who !== 'skybox') toBoss(sim, who);
  if (b.run) {
    carryIn(b.run, sim);
    sim.blastK = 1 - 0.25 * (b.run.have.sharp ?? 0);
  }
  if (b.rush) sim.hp = patched(b.rush, sim.maxHp);
  exMeshes = new ExMeshes(stageRoot!, MISSIONS.find((m) => m.id === id)?.colour ?? '#ff4a4a');
  sketchbook = who ? null : new SketchbookMeshes(stageRoot!);
  setFlight(who === 'skybox', b.ex ? 'ex' : 'plain');
}
/** What EX draws; and the ring, dressed (its pencils, what's in the air to pick). */
export let exMeshes: ExMeshes | null = null;
export let sketchbook: SketchbookMeshes | null = null;

/** A chapter of the story: no boss weapons or tools yet (they're won in the missions). */
export function loadChapter(id: Chapter): void {
  if (id === 'hub') id = homeBase();
  bout = null;
  dialogue.muted = false;
  chapter = id;
  if (id !== 'finish') replaying = (id.startsWith('mission') || id === 'sortie') && save.done.includes(id);
  hauler = 'away';
  save.chapter = id;
  storeSave(save);
  // (Home's as it is by now: src/game/home.ts)
  const level = id === 'hauler' ? haulerNow(save.done) : CHAPTERS[id].level;
  build({ ...CHAPTERS[id], level }, new Sim(level, Math.random, [], { tools: save.tools.filter((t) => (!save.fitting.includes(t) || HELD_TOOLS.includes(t))), notes: save.notes, upgrades: save.upgrades, levels: save.levels, bolts: true }));
  setFlight(id === 'sortie');
  // Back from the Works: Rivet's Viewport Gun on his bench
  storyMeshes.setCup(save.cards.cups > 0);
  if (id === 'hauler') storyMeshes.setBenchGun(save.done.includes('depthworks'));
  if (id === 'hauler' && pipTaken()) {
    // The fog took Pip: its dock's empty until you bring it home
    sim.away.add('pip');
    storyMeshes.setPip(false);
  }
}

/** VERTEX, leading you on (Mission 1, before the fight: src/game/springs.ts has where it is), facing you. */
export function updateLead(time: number): void {
  const s = sim.springs;
  if (!s || (sim.boss && sim.boss.mode !== 'dormant')) return; // in the fight, vertexMesh.sync draws it
  if (s.away) return vertexMesh.lead(null, 0, 0, false, time);
  const p = sim.player.pos, yaw = Math.atan2(-(p.x - s.pos.x), -(p.z - s.pos.z));
  // Waiting: little bounces on the spot
  const waiting = !s.air && s.beam === 'idle' && !s.spec.stands[s.stand].stomps;
  const hop = waiting ? Math.abs(Math.sin(time * 3.2)) * 0.7 : 0;
  const squash = waiting && hop < 0.05 ? Math.max(s.squash, 0.6) : s.squash;
  vertexMesh.lead({ x: s.pos.x, y: s.pos.y + hop, z: s.pos.z }, yaw, squash, !!s.air || hop > 0.05, time);
}

let reflected: THREE.WebGLRenderTarget | null = null;
/** Metal and polish have this stage's sky in them. */
function reflectSky(theme: Theme): void {
  reflected?.dispose();
  reflected = skyLight(renderer, theme);
  scene.environment = reflected.texture;
  scene.environmentIntensity = 0.38;
}

export function build(info: { level: Level; music: MusicName }, s: Sim): void {
  if (stageRoot) {
    scene.remove(stageRoot);
    disposeTree(stageRoot);
  }
  stage = info;
  sim = s;
  dialogue.clear();
  sim.restartAfterClear = false; // a clear takes you home
  exMeshes = sketchbook = null;
  const root = (stageRoot = new THREE.Group());
  stills = new Stills(root);
  scene.add(root);
  followSun = buildWorld(root, scene, info.level);
  reflectSky(info.level.theme ?? DEFAULT_THEME);
  skyMesh = root.getObjectByName('sky') as THREE.Mesh | undefined ?? null;
  if (skyMesh && info.level.cosmos) skyMesh.visible = false; // (the stars instead)
  whiteK = 0;
  doorMeshes = new DoorMeshes(root, info.level.doors);
  goalMesh = info.level.goal ? new GoalMesh(root, info.level.goal) : null;
  scenery = info.level.scenery ? buildScenery(root, info.level, info.level.scenery) : null;
  enemyMeshes = new EnemyMeshes(root);
  heavyFx = new HeavyFx(root);
  champMeshes = sim.champ ? new ChampionMeshes(root, sim.champ) : null;
  miniField = info.level.miniboss ? new MinibossField(root, info.level.miniboss) : null;
  wallFx = info.level.miniboss?.wall ? new WallFx(root, info.level.miniboss) : null;
  enemyMeshes.build(sim.enemies);
  feel.clear();
  debris.clear();
  pickupMeshes = new PickupMeshes(root);
  voltMesh = new VoltMesh(root);
  strikeMeshes = new StrikeMeshes(root);
  tideMesh = new TideMesh(root);
  storyMeshes = new StoryMeshes(root, info.level);
  vertexMesh = new VertexMesh(root);
  tower = info.level.boss?.kind === 'vertex' ? new TowerDressing(root) : null;
  springTown = info.level.springs ? new SpringTown(root, sim) : null;
  edgeMesh = new EdgeMesh(root);
  faceMesh = new FaceMesh(root);
  dome = info.level.boss?.kind === 'face' ? new DomeDressing(root, info.level.boss.pos) : null;
  undersea = info.level.deep && info.level.caves ? new Undersea(root, info.level, info.level.caves) : null;
  faceLocked = 0;
  coreMeshes = new CoreMeshes(root, sim.cores);
  new SpikeMeshes(root, info.level.spikes ?? []);
  rayMesh = new RayMesh(root, info.level.boss?.kind === 'ray');
  anchorMeshes = new AnchorMeshes(root, info.level.anchors ?? []);
  fogMesh = new FogMesh(root);
  marsh = info.level.glow ? new Marsh(root, info.level) : null;
  normalMesh = new NormalMesh(root);
  lighthouse = info.level.watch ? new Lighthouse(root, info.level) : null;
  cutCity = info.level.sweep ? new CutCity(root, info.level) : null;
  sliceMeshes = info.level.slices ? new SliceMeshes(root, info.level.slices) : null;
  square = info.level.boss?.square ? new SquareDressing(root, info.level.boss.square) : null;
  gridCuts = info.level.boss?.square ? new GridCuts(root) : null;
  roomMeshes = new RoomMeshes(root, sim.rooms);
  unfoldMeshes = sim.unfold ? new UnfoldMeshes(root, info.level, sim.unfold, scenery?.nodes ?? new Map(), storyMeshes.props) : null;
  chamber = info.level.boss?.kind === 'normal' && info.level.boss.room ? new ChamberDressing(root, info.level.boss.room, roomMeshes.pivotOf(sim.rooms, info.level.boss.room.id)) : null;
  plunge = chamber ? new Plunge(root) : null;
  weightMeshes = info.level.weights ? new WeightMeshes(root, sim.weights, sim.plates, (id) => roomMeshes.pivotOf(sim.rooms, id)) : null;
  clipMesh = new ClipMesh(root);
  edgeFront = new EdgeFront(root, info.level.sorter ? ['rgba(200,232,255,0.9)', 'rgba(255,255,255,0.5)'] : undefined);
  island = info.level.boss?.kind === 'clip' ? new IslandDressing(root, info.level.boss.pos) : null;
  sheetMeshes = info.level.sheets ? new SheetMeshes(root, info.level.blocks, sim.sheetsNow()) : null;
  finale.clear();
  meshBossMesh = new MeshBossMesh(root, info.level.boss?.kind === 'mesh' ? heroGltf : null);
  webMesh = info.level.web ? new WebMesh(root, sim) : null;
  viewportMeshes?.dispose();
  viewportMeshes = sim.viewports ? new ViewportMeshes(root) : null;
  works = info.level.boss?.kind === 'depth' ? new WorksDressing(root, WORKS, info.level.blocks, info.level.fields ?? []) : null;
  sortHall = info.level.sorter ? new SortHall(root, WORKS.sort, info.level.sorter, info.level.movers ?? [], sortScreen()) : null;
  cubeMeshes = sim.viewports ? new CubeMeshes(root, sim.cubes, info.level.plates ?? [], info.level.boss?.kind === 'depth' ? DEPTH_CHUTES : [], DEPTH_HALL.y + DEPTH_HALL.h) : null;
  depthMesh = new DepthMesh(root);
  cullMesh = new CullMesh(root);
  if (info.level.boss?.kind === 'cull') cullMesh.snap(renderer);
  cosmosMeshes = info.level.cosmos ? new CosmosMeshes(root, info.level) : null;
  pipBuddy = new PipBuddy(root);
  arenaMeshes = sim.arena ? new VoidMeshes(root, sim.arena) : null;
  cine = null;
  sound.goTo(chapter);
  theEnd?.dispose();
  portraits.small = info.level === CHAPTERS.finish.level || save.done.includes('mission9') && chapter === 'hauler';
  document.body.classList.toggle('ending', info.level === CHAPTERS.finish.level);
  theEnd = info.level === CHAPTERS.finish.level ? new Ending({
    root, sim: s, dialogue, hud, sound, particles,
    pip: (on) => storyMeshes.setPip(on),
    white: (k) => { veil.style.background = '#fff'; veil.style.opacity = String(k); },
    noted: () => { if (!save.notes.includes('finish')) save.notes.push('finish'); storeSave(save); },
    card: lastCard,
  }) : null;
  rangeMeshes = info.level.range ? new RangeMeshes(root, info.level) : null;
  homeToys = info.level.home ? new HomeToys(root) : null;
  storyMeshes.trophies?.show(trophiesUp(save));
  hanging = null;
  station = 'hub';
  seekHold = 0;
  driftMeshes = info.level.drifts ? new DriftMeshes(root, info.level.drifts) : null;
  scaleMesh = new ScaleMesh(root);
  proportion?.dispose();
  proportion = info.level.proportion ? new ProportionMeshes(root, info.level.proportion) : null;
  watcher = null;
  if (info.level.proportion) {
    // (a SCALE that isn't the fight's: only something to look up at)
    const b = createBoss({ kind: 'scale', pos: { x: 0, y: 0, z: 0 }, arena: [] });
    b.mode = 'idle';
    watcher = { mesh: new ScaleMesh(root, false), b, up: 0, side: -1 };
  }
  penroseMesh = new PenroseMesh(root);
  splineMesh?.dispose();
  splineMesh = new SplineMesh(root);
  railMeshes?.dispose();
  railMeshes = info.level.rails ? new RailMeshes(root, info.level.rails) : null;
  nightLine?.dispose();
  nightLine = info.level.grindRun ? new NightLine(root, info.level.blocks, info.level.grindRun.hazards) : null;
  blastMarks?.dispose();
  blastMarks = new BlastMarks(root);
  vantageMeshes?.dispose();
  illusionMeshes?.dispose();
  illusionMeshes = info.level.illusions ? new IllusionMeshes(root, info.level.illusions) : null;
  overRoad = null;
  if (info.level.illusions) {
    const b = createBoss({ kind: 'vantage', pos: { x: 0, y: 0, z: 0 }, arena: [] });
    b.mode = 'idle';
    overRoad = { mesh: new PenroseMesh(root), b, up: 0, chase: false };
  }
  vantageMeshes = info.level.vantages || info.level.gazes ? new VantageMeshes(root, info.level.vantages ?? [], info.level.gazes) : null;
  miniMeshes?.dispose();
  miniMeshes = info.level.minis ? new MiniMeshes(root, info.level.minis) : null;
  rampage.n = 0;
  rampage.t = 0;
  walkerToys?.dispose();
  walkerToys = info.level.minis ? new WalkerToys(root) : null;
  shaking.clear();
  wasUnder = false;
  document.body.classList.remove('underwater'); // (the last chapter may have ended under water)
  const air = airFog();
  scene.fog = new THREE.Fog((info.level.theme ?? DEFAULT_THEME).fog, air.near, air.far);
  said.clear();
  edgeParries = 0;
  normalGlances = 0;
  vertexGlances = 0;
  dress('buster');
  if (sim.viewports) arm.setColors('#e8ecef', VIEWPORT.colours[0]); // (Rivet's Viewport Gun)
  started = false;
  beamT = null;
  beamedOut = false;
  fit = null;
  hud.setReady(false);
  lightAll(scene);
  sharpness.fresh();
  warming = 3;
}

export let started = false;

/** Hanging what you've brought home: one, then the next a moment after (null: none going up). */
export let hanging: number | null = null;

/** Home's own things, each frame: trophies going up, hide and seek, the ball. */
export let homeToys: HomeToys | null = null;
export let station = 'hub';
export let seekHold = 0;

/** Says something on the radio, the first time only. Returns whether it did. */
export function sayOnce(id: string, lines: Line[]): boolean {
  if (said.has(id)) return false;
  said.add(id);
  dialogue.radio(lines, true);
  return true;
}

/** The panels on the Depth Works' cranes: the same pale grid as the ones on its walls. */
function sortScreen(): THREE.Material {
  const map = screenTexture();
  return new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.32, roughness: 0.7 });
}

/** How far you see in the open air: the stage's fog. */
function airFog(): typeof AIR {
  const theme = sim.level.theme ?? DEFAULT_THEME, g = sim.glow, b = sim.boss, f = b?.fog;
  // (The page is seen from a long way off: the air's clear up to it)
  const off = sim.unfold && sim.unfold.mode !== 'open' ? Math.max(0, camera.position.z - sim.player.pos.z - 6) : 0;
  AIR.near = (theme.fogNear ?? 45) + off;
  AIR.far = (theme.fogFar ?? 140) + off;
  AIR.colour.set(theme.fog);
  AIR.sky = 0;
  AIR.rate = 0.8;
  if (undersea && !sim.cinema) {
    const a = deepAir(camera.position, false);
    AIR.near = a.near;
    AIR.far = a.far;
    AIR.colour.copy(a.colour);
    AIR.rate = 3;
  }
  if (!g) return AIR;
  // FOG's marsh: you see as far as your light goes
  AIR.sky = 1;
  AIR.rate = 2;
  if (b && f && b.mode !== 'dormant') {
    if (b.mode === 'dying' || b.mode === 'dead') { AIR.near = 40; AIR.far = 260; AIR.colour.copy(DAWN); AIR.sky = 0; AIR.rate = 0.5; } // It lifts
    else if (f.act === 2) { AIR.near = 14; AIR.far = 95; AIR.sky = 0.55; } // (It's breathed it all in)
    else if (f.act === 3) { AIR.near = 1; AIR.far = 20; AIR.colour.copy(WHITE_FOG); }
    else { AIR.near = 3; AIR.far = sim.cinema ? 46 : 32; }
    if (f.breath < -0.2) AIR.far *= 0.6;
  } else if (marsh && marsh.above > 0.5) { AIR.near = 60; AIR.far = 420; AIR.colour.copy(EVENING); AIR.sky = 0; }
  else { AIR.near = g.lit ? 3 : 1; AIR.far = (g.lit ? 27 : 13) * (1 - 0.35 * g.dark); }
  return AIR;
}

/** With your eyes under water, the world goes blue and close. */
export function underwater(under: boolean, dt: number): void {
  const theme = sim.level.theme ?? DEFAULT_THEME;
  if (under !== wasUnder) {
    wasUnder = under;
    document.body.classList.toggle('underwater', under);
    waterSeenFrom(under);
    const air = airFog();
    // (A deeper shade of the water's colour: things fade into blue depth, not a bright cyan wash)
    scene.fog = under ? new THREE.Fog(new THREE.Color(theme.water).lerp(new THREE.Color('#062a40'), 0.45), 2, 42) : new THREE.Fog(air.colour, air.near, air.far);
  }
  const fog = scene.fog;
  undersea?.light(camera.position, under);
  if (undersea && under && fog instanceof THREE.Fog) {
    // The deep: how far you see, and its colour, by which cave you're in
    const a = deepAir(camera.position, true), k = Math.min(1, dt * 3);
    fog.near += (a.near - fog.near) * k;
    fog.far += (a.far - fog.far) * k;
    fog.color.lerp(a.colour, k);
  }
  // In the air, the fog eases to where it should be
  if (!under && fog instanceof THREE.Fog) {
    const air = airFog();
    const k = Math.min(1, dt * air.rate);
    fog.near += (air.near - fog.near) * k;
    fog.far += (air.far - fog.far) * k;
    fog.color.lerp(air.colour, k);
    // (The sky ignores the fog: wash it out too)
    whiteK += (air.sky - whiteK) * k;
    if (skyMesh) mistSky(skyMesh, whiteK, fog.color);
  }
}

// (Changed from elsewhere)
export function setStarted(to: typeof started): typeof started { return (started = to); }
export function setBeamT(to: typeof beamT): typeof beamT { return (beamT = to); }
export function setHanging(to: typeof hanging): typeof hanging { return (hanging = to); }
export function setSeekHold(to: typeof seekHold): typeof seekHold { return (seekHold = to); }
export function setFit(to: typeof fit): typeof fit { return (fit = to); }
export function setStation(to: typeof station): typeof station { return (station = to); }
export function setHauler(to: typeof hauler): typeof hauler { return (hauler = to); }
export function setHeroGltf(to: typeof heroGltf): typeof heroGltf { return (heroGltf = to); }
export function setCine(to: typeof cine): typeof cine { return (cine = to); }
export function setBeamedOut(to: typeof beamedOut): typeof beamedOut { return (beamedOut = to); }
export function setShoveRing(to: typeof shoveRing): typeof shoveRing { return (shoveRing = to); }
export function setFaceLocked(to: typeof faceLocked): typeof faceLocked { return (faceLocked = to); }
export function setWarming(to: typeof warming): typeof warming { return (warming = to); }
export function setVertexGlances(to: typeof vertexGlances): typeof vertexGlances { return (vertexGlances = to); }
export function setNormalGlances(to: typeof normalGlances): typeof normalGlances { return (normalGlances = to); }
export function setEdgeParries(to: typeof edgeParries): typeof edgeParries { return (edgeParries = to); }
