// Ultraguy 3D: the title, then the story's chapters. Runs the sim at a fixed step and shows
// what it reports. Each stage's meshes live under one root, taken down when you leave it.
import * as THREE from 'three';
import { type MusicName, Sound } from './audio';
import { Dialogue } from './dialogue';
import { Portraits } from './render/portraits';
import { TitleScene } from './render/title';
import { BOOM, firstHit, placeBoom } from './game/camera';
import { railHeading } from './game/grind';
import { rotatePoint } from './game/turn';
import { applyLook, eyeHeight, inWater, lookDir } from './game/player';
import type { ChampKind } from './game/champion';
import { CLEAR_TIME, CORE, DEATH_TIME, Sim, type SimEvent, VICTORY_TIME } from './game/sim';
import { WEAPONS, type WeaponId } from './game/weapons';
import { DEFAULT_THEME, type Level, type Theme } from './game/level';
import { hitAngle, Hud } from './hud';
import { Feel } from './feel';
import { OVERDRIVE } from './game/overdrive';
import { type FrameInput, Input } from './input';
import { MISSIONS, BOSS_THEMES, CHAPTERS, type Chapter } from './levels';
import { Ending } from './play/ending';
import { soundscape } from './play/soundscape';
import { CULL_NOW } from './story/ending';
import { BOSS_D, LEGS } from './flight/course';
import { FLIGHT_STEP, type FlightEvent, FlightSim, GLIDER, GUNS } from './flight/flight';
import { FlightView } from './render/flight/view';
import { FALL, FallScene, fallLines } from './render/fall';
import { skinLook } from './render/skins';
import { Arcs } from './render/arcs';
import { WalkerToys } from './render/walkerToys';
import { WALKER as WALKER_GAME } from './game/walker';
import { SKINS, type SkinId, skinState } from './game/skins';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { AMBUSH } from './flight/ambush';
import { FlightHud } from './flightHud';
import { Menus } from './menu';
import { StrikeMeshes, TideMesh, VoltMesh } from './render/boss';
import { EnemyMeshes, ImpactFlashes, Particles, SHOT_COLOURS, PickupMeshes, RingMeshes, bubbleBombs, rocketPellets, bubblePellets, enemyPellets, arrowPellets, glitchPellets, mistPellets, voidPellets, orbPellets, shardPellets } from './render/effects';
import { BombMeshes } from './render/enemyModels';
import { HeavyFx } from './render/heavy';
import { MinibossField, WallFx } from './render/miniboss';
import { ChampionMeshes } from './render/champion';
import { Debris } from './render/debris';
import { CoreMeshes, FaceMesh } from './render/face';
import { AnchorMeshes, RayMesh } from './render/ray';
import { RAY, type RayCue } from './game/ray';
import { FogMesh } from './render/fog';
import { Marsh } from './render/marsh';
import { FOG, type FogCue } from './game/fog';
import type { GlowCue } from './game/glow';
import { NormalMesh } from './render/normal';
import { ChamberDressing } from './render/chamber';
import { WeightMeshes } from './render/weights';
import { Plunge } from './render/plunge';
import { SquareDressing } from './render/gridsquare';
import { CutCity } from './render/cutcity';
import { GridCuts, SliceMeshes } from './render/slices';
import { CINE_WALL, NORMAL, locksLeft } from './game/normal';
import { RoomMeshes } from './render/turn';
import { ClipMesh, EdgeFront, MAGENTA as CLIP_MAGENTA, MINT as CLIP_MINT } from './render/clip';
import { IslandDressing } from './render/island';
import { SheetMeshes } from './render/sheets';
import { CLIP, handleLive } from './game/clip';
import { MESH_COLOURS, MeshBossMesh } from './render/meshboss';
import { CubeMeshes, DepthMesh, ViewportMeshes } from './render/depth';
import { CHUTES as DEPTH_CHUTES, HALL as DEPTH_HALL, WORKS } from './levels/depthworks';
import { WorksDressing } from './render/works';
import { SHARPEN, SIDE, UnfoldMeshes } from './render/unfold';
import { Sharpness } from './render/sharp';
import { Stills } from './render/stills';
import { Lamps, lightAll, quickTree } from './render/quick';
import { UNFOLD } from './game/unfold';
import { CULL_GROUPS } from './levels/prologue';
import { SortHall } from './render/sorthall';
import { FOCUS } from './game/sorter';
import { VIEWPORT, aimViewport } from './game/viewport';
import { DEPTH, depthAct } from './game/depth';
import { WebMesh } from './render/web';
import { MESH, type MeshCue } from './game/meshboss';

import { CosmosMeshes } from './render/cosmos';
import { CullMesh, PipBuddy } from './render/cull';
import { VoidMeshes } from './render/cullArena';
import { FIELD_MIDDLE, VOID, WALL_GROUP } from './game/cullArena';
import { FULL } from './game/cullFull';
import { RangeMeshes } from './render/range';
import { DriftMeshes } from './render/drifts';
import { ScaleMesh } from './render/scale';
import { AXIS_COLOUR, ProportionMeshes } from './render/proportion';
import { type Boss, createBoss } from './game/boss';
import { EXPRESS, stretchHandle } from './game/proportion';
import { PenroseMesh } from './render/penrose';
import { VantageMeshes } from './render/vantage';
import { IllusionMeshes } from './render/illusion';
import { SplineMesh } from './render/spline';
import { RailMeshes } from './render/rails';
import { BlastMarks, NightLine } from './render/nightline';
import { SPLINE, type SplineEvent } from './game/spline';
import { PENROSE, penroseEye } from './game/penrose';
import { SCALE } from './game/scale';
import { missionNumber, nextMission, renumber } from './story/order';
import { MiniMeshes } from './render/minicity';
import { Cockpit, WalkerModel } from './render/walker';
import { WALKER as WALKER_SPEC } from './game/walker';
import { BALL, NEIGHBOUR_IDS, type NeighbourId, SEEK, STATIONS, TROPHIES, hangTrophy, nextSeek, nextStation, seekMedal, trophiesToHang, trophiesUp } from './game/home';
import { HomeToys } from './render/homeToys';
import { haulerNow } from './levels/hauler';
import { NEIGHBOUR_LINES, PIP_NOW, RIVET_NOW, SEEK_LINES, WATCHERS } from './story/home';
import { RANGE, bestOf, medalFor, nextMedal } from './game/range';
import { BOSS_DEFS, bossCentre, phase2 } from './game/boss';
import { CULL } from './game/cull';
import { HeroModel } from './render/hero';
import { HERO_FILE } from './render/modelContract';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadModel } from './render/models';
import { ArmCannon, VIEW_LAYER } from './render/viewmodel';
import { PostFx } from './render/post';
import { SPEED_LINES, SpeedLines } from './render/speedLines';
import { BlastMeshes, ChargeSwirl, Ricochets } from './render/blasts';
import { BeamIn } from './render/beam';
import { BEAM_TOTAL, beamHolds, beamOutAt, beamsIn, beamsOut, heroFormed, heroStays } from './game/beamin';
import { type AbilityId, abilityViews } from './game/abilities';
import { StoryMeshes } from './render/story';
import { type Scenery, buildScenery } from './render/scenery';
import { COLLAPSE_PLANE, DoorMeshes, GoalMesh, buildWorld, disposeTree, mistSky, skyLight, glitchFlicker, screenTexture, waterSeenFrom } from './render/world';
import { chipWall } from './render/walls';
import { ACT2_CRAWL, ACT3_CRAWL, ACT4_CRAWL, CORE_BROKEN, CRAWL, FIT, HAULER, HINTS, HOMECOMING, HUB, type Line, DEPTHWORKS, CHAMPS, MISSION1, MISSION2, MISSION3, MISSION4, MISSION5, MISSION6, MISSION7, MISSION8, MISSION9, SORTIE, WALKER, VANTAGE, RAILYARD, MACHINES, NOTES, OVERDRIVE_LINES, PROLOGUE } from './story/script';
import { RAMP_GROUP, WORKSHOP_GROUP } from './levels/homecoming';
import { Lighthouse } from './render/lighthouse';
import { SeenHud } from './seenHud';
import { SWEEP, wayAt } from './game/sweep';
import { EdgeMesh, SlashArc } from './render/edge';
import { SlashWaves } from './render/slashWave';
import { AirBursts } from './render/airBurst';
import { EDGE } from './game/edge';
import { VertexMesh } from './render/vertex';
import { SIGN } from './levels/mission1';
import { TowerDressing } from './render/tower';
import { SpringTown } from './render/springtown';
import { DomeDressing } from './render/faceDome';
import { Undersea, deepAir } from './render/undersea';
import { SpikeMeshes } from './render/spikes';
import { FACE, domePower, panelBuilt } from './game/face';
import { VERTEX } from './game/vertex';
import { TOOLS, type ToolId, HELD_TOOLS } from './game/tools';
import { FINALE, HAND_BACK } from './game/finale';
import { Finale, type FinaleCue, STYLE } from './render/finale';
import { UPGRADES, canBuy, canLevel, levelPrice } from './game/upgrades';
import { PAD_BUTTONS, keysFor, padKindOf, padName } from './keys';
import type { Vec3 } from './game/collision';
import { SLOTS, type Slot, currentSlot, emptySave, loadSave, pickSlot, storeSave } from './save';
import { type Difficulty, RULES } from './game/difficulty';
import { helpHud } from './render/colours';
import { frameDue, loadSettings, mouseSensitivity, padTurnRate, storeSettings } from './settings';
import { rumble, setRumble } from './gamepad';
import { beat, calm } from './render/calm';

const STEP = 1 / 120;
/**
 * Aiming (hold Tab, or the pad's LT): the view closes in (the field of view to `zoom` of itself; in third person
 * the camera in to `boom` of its distance, over the shoulder), turning slows to `turn`, and on a pad the aim
 * assist reaches `assist` times as far. `ease`: how fast it goes in and out (per second).
 */
const AIM = { zoom: 0.72, boom: 0.5, turn: 0.55, assist: 1.6, ease: 12 } as const;
/** Aim held this frame; and how far in it's gone (0..1). */
let aimHeld = false;
let aimK = 0;
const AIM_ASSIST = 0.07; // radians (about 4 degrees) a target can be off the crosshair and still pull shots
const AIM_FRICTION = { angle: 0.12, factor: 0.55 }; // looking slows to this over a target
const WEAK_HIT_STOP = 0.1; // a weakness hit freezes the action this long, like the 2D game
/** A kill freezes it a beat too (a CRIT or a blast's, longer); not again for a moment, so a rampage doesn't stutter. */
const KILL_STOP = { plain: 0.035, big: 0.06, walker: 0.025, gap: 0.22 };

/** Phones and tablets (a finger, and no mouse): not supported. The title screen says so, and they get a lighter renderer. */
const touchDevice = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
const settings = loadSettings();
const save = loadSave();

// --- Three.js setup ---
const container = document.getElementById('game')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
const FINE = Math.min(devicePixelRatio, touchDevice ? 1.5 : 2);
renderer.setPixelRatio(FINE);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false; // (once a frame: `frame` asks for them; not again for the arm, or each portal's view)
quickTree();
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = false;
renderer.localClippingEnabled = true; // the world's edge (Mission 7)
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
new Lamps(scene);
const camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.05, 500);
camera.rotation.order = 'YXZ';
scene.add(camera);

/** Bloom and outlines (src/render/post.ts), each switchable in OPTIONS. */
const post = new PostFx(renderer);
/** Draws a frame through the post-processing. */
/** OPTIONS' comforts: what blinks, the HUD's colours, and its shakes. */
function comfort(): void {
  calm.on = settings.calm;
  calm.shake = settings.shake / 10;
  document.body.classList.toggle('calm', settings.calm);
  document.body.classList.toggle('still', settings.shake === 0);
  helpHud(settings.colours);
}
comfort();
const comforts = () => ({ help: settings.colours, dim: settings.calm });
const drawFrame = (world: () => void, overlay?: () => void) => post.present(world, camera, { bloom: settings.bloom && !rowsNow, outlines: settings.outlines && !rowsNow, ...comforts() }, overlay);

function resize(): void {
  const w = container.clientWidth, h = container.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  post.resize();
}
addEventListener('resize', resize);
resize();
/** The page is drawn in big pixels, and sharpens as it folds (the Prologue: src/render/unfold.ts). 0: as fine as it goes. */
let rowsNow = 0;
/** And if it can't keep up, fewer pixels than it'd like (AUTO RESOLUTION). */
const sharpness = new Sharpness();
let partNow = 1;
function setRows(rows: number, part = 1): void {
  if (rows === rowsNow && part === partNow) return;
  rowsNow = rows;
  partNow = part;
  renderer.setPixelRatio(rows ? Math.min(FINE, rows / Math.max(1, container.clientHeight)) : FINE * part);
  renderer.domElement.style.imageRendering = rows ? 'pixelated' : '';
  post.resize();
}


const input = new Input(renderer.domElement, () => settings.keys, () => settings.pad);
const hud = new Hud();
/** Hitmarkers, damage numbers, OVERDRIVE's meter and lock (src/feel.ts). */
const feel = new Feel();
const arm = new ArmCannon(camera); // first person
/** Streaks round the edge of the view at speed (src/render/speedLines.ts). */
const speedLines = new SpeedLines(container);
/** Venting in third person: steam off the barrel, a puff every so often. */
let steamWait = 0;
const steamAt = new THREE.Vector3();
const hero = new HeroModel(scene); // third person
const walkerModel = new WalkerModel(scene); // Rivet's walker (third person)
const cockpit = new Cockpit(camera); // ...and its cockpit (first person)
/** Fire held this frame (the walker's arm cannons spin up). */
let fireHeldNow = false;
const slashArc = new SlashArc(scene); // the Edge Blade's cut, in either view
const slashWaves = new SlashWaves(scene); // its third cut's wave of light, flying on
const airBursts = new AirBursts(scene); // the double jump's ring of light, kicked off the air
/** The keys (or pad buttons) for each action slot, as you'd press them now. */
function abilityKeys(): Partial<Record<AbilityId, string>> {
  if (input.padActive) {
    const kind = padKindOf(input.padDevice?.id);
    const pad = (a: 'fire' | 'blast' | 'blade' | 'line' | 'slide') => (settings.pad[a][0] ? padName(settings.pad[a][0], kind) : '');
    return { blaster: pad('fire'), blast: pad('blast'), blade: pad('blade'), line: pad('line'), dash: pad('slide'), rockets: pad('blade'), stomp: pad('line') };
  }
  const first = (k: string) => k.split(' / ')[0];
  return { blaster: 'LMB', blast: 'RMB', blade: first(keysFor(settings.keys, 'blade')), line: first(keysFor(settings.keys, 'line')), dash: first(keysFor(settings.keys, 'slide')), rockets: first(keysFor(settings.keys, 'blade')), stomp: first(keysFor(settings.keys, 'line')) };
}

/** In a stage (the action slots show): playing, or paused over it. */
const inStageNow = () => mode === 'playing' || mode === 'paused' || mode === 'missions' || mode === 'bench';

/** Where a cut sweeps from: his chest in third person; in first, a little under your eye, so you see it go across. */
const slashFrom = () => (settings.thirdPerson ? sim.chest() : { x: camera.position.x, y: camera.position.y - 0.3, z: camera.position.z });
/** ...and in first person turned up to face you, with where you look. */
/** How each cut's sweep of light is turned (src/render/kit.ts has the cuts): the two diagonals, the overhead. */
const CUT_ROLL = [0.75, -0.75, Math.PI / 2];
const slashTilt = () => (settings.thirdPerson ? 0 : sim.player.pitch + 0.22);
// Shots, bubbles and sparks are shared by every stage.
const shotMeshes = new BlastMeshes(scene);
/** Shots that hit a boss where they can't hurt it, glancing off. */
const ricochets = new Ricochets(scene);
/** Beaming in at a mission's start: seconds into it, or null. */
const beam = new BeamIn(scene);
let beamT: number | null = null;
/** Coming home from a mission: he beams in there too. */
let beamHome = false;
/** He's gone up the beam out (the flash has gone off). */
let beamedOut = false;
/**
 * Rivet fitting what you brought home: his lines (`t` null), then the part forges onto you (`t` counting:
 * the action waits), seen from beside you both.
 */
let fit: { tool: ToolId; t: number | null; wide: THREE.Vector3; wideLook: THREE.Vector3; cam: THREE.Vector3; look: THREE.Vector3 } | null = null;
const fitLook = new THREE.Vector3();
/** What's said once he's done (welcome-home lines that waited for him). */
let afterFit: Line[] = [];
/** The fitting: welding for this long, then it's on; then a moment to look at it. */
const FIT_WELD = 0.9, FIT_SHOW = 2.4;
/** Where each tool goes on him (height, m): the fitting looks there. */
const FIT_FOCUS: Record<ToolId, number> = { springBoots: 0.2, gravityBoots: 0.25, edgeBlade: 0.85, aegisShell: 1.3, rayLine: 0.95, clipDash: 1.0 };
/** The charge's swirl in third person, at his cannon's mouth. */
const heroSwirl = new ChargeSwirl(0.6, 0.08, 1.0);
scene.add(heroSwirl.root);
const heroMuzzle = new THREE.Vector3();
const enemyShotMeshes = enemyPellets(scene);
const orbMeshes = orbPellets(scene);
const bubbleMeshes = bubblePellets(scene);
/** The bosses' ends (src/render/finale.ts). */
const finale = new Finale(scene);
const shardMeshes = shardPellets(scene);
const rocketMeshes = rocketPellets(scene); // Rivet's walker's rockets
const mistMeshes = mistPellets(scene);
const arrowMeshes = arrowPellets(scene);
const glitchMeshes = glitchPellets(scene);
const voidMeshes = voidPellets(scene);
const droppedBombs = new BombMeshes(scene, 12);
/** The top of whatever's under a point (for where a bomb will land), or null. */
function floorUnder(x: number, y: number, z: number): number | null {
  let top: number | null = null;
  for (const b of sim.solids) if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.max.y <= y + 0.01 && (top === null || b.max.y > top)) top = b.max.y;
  return top;
}
/** What each machine breaks into when it's destroyed. */
const DEBRIS: Partial<Record<string, string[]>> = {
  drone: ['#e0503a', '#ffd23f', '#ffffff', '#1a2440'],
  sentry: ['#6a7480', '#f0c020', '#ffffff', '#2a2e36'],
  rammer: ['#e07020', '#f0c020', '#b8c0c8', '#2a2e36'],
  warden: ['#2c3a5a', '#40e8ff', '#ff3040', '#ffffff'],
  bomber: ['#5a6640', '#f0c020', '#ff5030', '#ffffff'],
  splitter: ['#7a3ad0', '#ff60e0', '#ffffff', '#2a2e36'],
  burrower: ['#b06a2a', '#5c4a38', '#d8dce2', '#ffd040'],
  heavy: ['#4a4f58', '#ff6a1f', '#ffd23f', '#6a5a48'],
  eye: ['#3c4048', '#ff5a1f', '#ffffff', '#ffb000'],
};
const bombMeshes = bubbleBombs(scene);
const ringMeshes = new RingMeshes(scene);
const particles = new Particles(scene);
const debris = new Debris(scene);
const impacts = new ImpactFlashes(scene);
/** Lightning: the walker's shell bursting arcs into what's round it. */
const arcs = new Arcs(scene);
const sound = new Sound();
const dialogue = new Dialogue();
// Headshots on the dialogue cards: everyone's made ahead of time, on the title screen
const portraits = new Portraits(renderer);
dialogue.faces = (who) => portraits.get(who);
portraits.warm();
/** What's behind the title screen. */
const titleScene = new TitleScene();
sound.setVolumes(settings.music, settings.sfx);
document.body.classList.toggle('phone', touchDevice);

// --- The stage: its sim and everything drawn for it ---
/** Nothing much: what's loaded behind the title screen, till a chapter is. */
const NOWHERE: Level = { name: '', blocks: [{ kind: 'floor', min: { x: -4, y: -1, z: -4 }, max: { x: 4, y: 0, z: 4 } }], spawn: { x: 0, y: 0, z: 0 }, spawnYaw: 0, killY: -20, checkpoints: [], enemies: [], pickups: [], doors: [], water: [], goal: null, boss: null };
let stage: { level: Level; music: MusicName } = { level: NOWHERE, music: 'title' };
/** Which chapter of the story (null: none yet, at the title). */
let chapter: Chapter | null = null;
/** This mission's boss's own music (its two phases), or the shared one. */
const bossTheme = (): MusicName => (chapter && BOSS_THEMES[chapter]) || 'boss';
let storyMeshes!: StoryMeshes;
/** The end of Act 1: the Hauler isn't here yet, is flying in, or is down with its ramp out. */
let hauler: 'away' | 'coming' | 'here' = 'away';
/** It said "not yet" to you walking aboard early. */
let toldNotYet = false;
/** Seconds to the Hauler's engines' next roar. */
let engine = 0;
/** The Hauler's belly (where its dust comes from), and the time to its next puff. */
const haulerBelly = new THREE.Vector3();
let dustWait = 0;
/** Just came through the workshop door (Rivet and Pip say hello). */
let arriving: Chapter | null = null;
/** This mission's been done before (played again from the Hauler's table): no welcome-back lines after. */
let replaying = false;
/** The end of it all, while it's on (src/play/ending.ts). */
let theEnd: Ending | null = null;
let vertexMesh!: VertexMesh;
/** Mission 1: VERTEX's water tower, dressed (its roof, windows, walls). */
let tower: TowerDressing | null = null;
/** Mission 1: its coils, its sign, its skylight, its beam (src/render/springtown.ts). */
let springTown: SpringTown | null = null;
/** Mission 3: FACE's dome, dressed (its force field, plates, pylons). */
let dome: DomeDressing | null = null;
/** Mission 3's caves: the rock, FACE's skins, LURE, all that lives there. */
let undersea: Undersea | null = null;
/** FACE's cinematic: how many of its panels have locked into place (a click each). */
let faceLocked = 0;
/** Mission 5: FOG's marsh, dressed (what's drawn and what isn't, its lanterns, the ferry, the bell, over the top of it). */
let marsh: Marsh | null = null;
/** The air, now: how far you see, its colour, how much of the sky it takes, how fast it changes (airFog). */
const AIR = { near: 45, far: 140, colour: new THREE.Color(), sky: 0, rate: 0.8 };
const WHITE_FOG = new THREE.Color('#dfe7e2'), EVENING = new THREE.Color('#e0a890'), DAWN = new THREE.Color('#f0c8a0');
/** How far the sky's washed out by FOG's mist (0 .. 1). */
let whiteK = 0;
let skyMesh: THREE.Mesh | null = null;
let edgeMesh!: EdgeMesh;
/** Shots EDGE has turned (a hint after a few). */
let edgeParries = 0;
let normalGlances = 0;
/** Shots off VERTEX's shut shell (Rivet says something after a few). */
let vertexGlances = 0;
/** Mission 2: lines already said (the hold, EDGE at half health). */
const said = new Set<string>();
/** SCALE's town: a rampage, things brought down one on the heels of the last (how many; time left to keep it going). */
const RAMPAGE_WINDOW = 2.2;
const rampage = { n: 0, t: 0 };
let sim!: Sim;
let stageRoot: THREE.Group | null = null;
let followSun!: (focus: THREE.Vector3) => void;
let doorMeshes!: DoorMeshes;
let goalMesh: GoalMesh | null = null;
let scenery: Scenery | null = null;
let enemyMeshes!: EnemyMeshes;
let heavyFx!: HeavyFx;
let miniField: MinibossField | null = null;
let champMeshes: ChampionMeshes | null = null;
let wallFx: WallFx | null = null;
let pickupMeshes!: PickupMeshes;
let voltMesh!: VoltMesh;
let strikeMeshes!: StrikeMeshes;
let tideMesh!: TideMesh;
let faceMesh!: FaceMesh;
let coreMeshes!: CoreMeshes;
let rayMesh!: RayMesh;
let anchorMeshes!: AnchorMeshes;
let fogMesh!: FogMesh;
let normalMesh!: NormalMesh;
let scaleMesh!: ScaleMesh;
/** SCALE's town: what's been stretched, the express, the hammers; and SCALE itself, looking in over the rim at you. */
let proportion: ProportionMeshes | null = null;
let watcher: { mesh: ScaleMesh; b: Boss; up: number; side: number } | null = null;
let penroseMesh!: PenroseMesh;
let vantageMeshes: VantageMeshes | null = null;
let illusionMeshes: IllusionMeshes | null = null;
/** VANTAGE, over the road that folds up (not the one you fight). */
let overRoad: { mesh: PenroseMesh; b: Boss; up: number; chase: boolean } | null = null;
let splineMesh!: SplineMesh;
let railMeshes: RailMeshes | null = null;
/** The night line's lamps and barrier lights (a grind run), and chasers' bombs' warning rings. */
let nightLine: NightLine | null = null;
let blastMarks: BlastMarks | null = null;
let miniMeshes: MiniMeshes | null = null;
/** SCALE's town: the walker's beam and what it's holding and thrown, and CULL's drop-ships. */
let walkerToys: WalkerToys | null = null;
/** Mission 6: NORMAL's room, dressed (its wells and spike banks, its rings away from it, the edge lights). */
let chamber: ChamberDressing | null = null;
/** ...its weights and their plates, all through the mission; and the well you both fall down at the end. */
let weightMeshes: WeightMeshes | null = null;
let plunge: Plunge | null = null;
let works: WorksDressing | null = null;
let unfoldMeshes: UnfoldMeshes | null = null;
let stills: Stills | null = null;
/** Frames till every shader's made ready (its lights have to be on first). */
let warming = 0;
let sortHall: SortHall | null = null;
let lighthouse: Lighthouse | null = null;
const seenHud = new SeenHud(), darkHud = new SeenHud(['#b8d0c8', '#e8f4ec', '#ff6a5a'], '#dfe8e2');
/** Mission 2: the city (and it coming apart), EDGE's cuts across the way, his square, and his grid on it. */
let cutCity: CutCity | null = null;
let sliceMeshes: SliceMeshes | null = null;
let square: SquareDressing | null = null;
let gridCuts: GridCuts | null = null;
let roomMeshes!: RoomMeshes;
let clipMesh!: ClipMesh;
let edgeFront!: EdgeFront;
/** Mission 7: round CLIP's island (the edge of the world past it); its sheets, and what they cut. */
let island: IslandDressing | null = null;
let sheetMeshes: SheetMeshes | null = null;
/** A sheet's handle was hit: how high it rings (each hit on the run, a bit higher). */
let shoveRing = 0;
let meshBossMesh!: MeshBossMesh;
/** Mission 8: the back of the world, all of it wire (src/render/web.ts). */
let webMesh: WebMesh | null = null;
/** Mission 8: the Depth Works (the viewports and the views through them, the cubes and plates, DEPTH). */
let viewportMeshes: ViewportMeshes | null = null;
let cubeMeshes: CubeMeshes | null = null;
/** The broken Ultra Gun's smoke and sparks, in third person: till the next of each. */
/** The range's count (the number last shown) and how long its clock stays up after a run. */
let rangeCount = 0;
let rangeHold = 0;
let brokenSmoke = 0;
let brokenSpark = 1;
/** The muzzle you see: the arm's in first person, his in third. */
const muzzleAt = new THREE.Vector3();
function gunMuzzle(): THREE.Vector3 {
  return settings.thirdPerson ? hero.muzzleWorld(muzzleAt) : arm.muzzleWorld(muzzleAt);
}
let depthMesh!: DepthMesh;
let cullMesh!: CullMesh;
/** The way to CULL: the stars, its panels, its picture, its shutter, the pieces of everywhere (Mission 9). */
let cosmosMeshes: CosmosMeshes | null = null;
let pipBuddy!: PipBuddy;
/** CULL's arena (Mission 9): its tiles moving, flickering, going; the void round it. */
let arenaMeshes: VoidMeshes | null = null;
/** CULL's cinematic: where the camera was when it started (it hands back from there), and you. */
let cine: { from: THREE.Vector3; yaw: number; pitch: number } | null = null;
const cineLook = new THREE.Vector3();
let rangeMeshes: RangeMeshes | null = null;
/** NORMAL's gravity bands, on Mission 6's walkways. */
let driftMeshes: DriftMeshes | null = null;
/** Island tiles shaking before they fall (CLIP's fight), and until when. */
const shaking = new Map<string, number>();
/** Your eyes were under water last frame. */
let wasUnder = false;
/** The sortie: the UltraGlider's flight, run instead of the sim on foot (src/flight/). */
let flight: { sim: FlightSim; view: FlightView; acc: number; roll: boolean; blast: boolean; wonAt: number | null; crashes: number; fall: FallScene | null; cue: number } | null = null;
/** The loaded hero model (the fall's UltraGuy is a copy of it). */
let heroGltf: GLTF | null = null;
/** Home after CULL's ambush: dark on the floor by Rivet's bench while he brings the suit back (t: seconds in, once he's started). */
let repair: { t: number | null; wide: THREE.Vector3; wideLook: THREE.Vector3; cam: THREE.Vector3; look: THREE.Vector3 } | null = null;
/** White (the fall) or black (the repair) over everything. */
const veil = document.getElementById('veil')!;
const flightHud = new FlightHud();

/** Where home is: the workshop in Act 1; after Mission 2, the way home (where it's gone); then the Hauler. */
function homeBase(): Chapter {
  if (!save.done.includes('mission2')) return 'hub';
  return save.done.includes('homecoming') ? 'hauler' : 'homecoming';
}

/** A chapter of the story: no boss weapons or tools yet (they're won in the missions). */
function loadChapter(id: Chapter): void {
  if (id === 'hub') id = homeBase();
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
  if (id === 'hauler') storyMeshes.setBenchGun(save.done.includes('depthworks'));
  if (id === 'hauler' && pipTaken()) {
    // The fog took Pip: its dock's empty until you bring it home
    sim.away.add('pip');
    storyMeshes.setPip(false);
  }
}

/** Between Missions 4 and 5: the fog came into the Hauler and took Pip. */
function pipTaken(): boolean {
  return save.met.includes('pipTaken') && save.done.includes('mission4') && !save.done.includes('mission5');
}

/** VERTEX, leading you on (Mission 1, before the fight: src/game/springs.ts has where it is), facing you. */
function updateLead(time: number): void {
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

function build(info: { level: Level; music: MusicName }, s: Sim): void {
  if (stageRoot) {
    scene.remove(stageRoot);
    disposeTree(stageRoot);
  }
  stage = info;
  sim = s;
  dialogue.clear();
  sim.restartAfterClear = false; // a clear takes you home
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

// --- Title, playing, paused ---
type Mode = 'title' | 'playing' | 'paused' | 'crawl' | 'missions' | 'bench';
let mode: Mode = 'title';
let started = false;
let playing = false;

function setMode(m: Mode): void {
  if (m === 'title') titleScene.begin(save.skin);
  mode = m;
  playing = m === 'playing';
  input.active = playing;
  document.body.classList.toggle('on-title', m === 'title' || m === 'crawl');
  document.body.classList.toggle('paused', m === 'paused' || m === 'missions' || m === 'bench');
  if (m === 'missions') menus.showMissions();
  else if (m === 'bench') menus.showBench(save.bolts, save.upgrades, save.levels, save.tools, suits());
  else menus.show(m === 'title' ? 'title' : m === 'paused' ? 'pause' : null);
  if (m === 'title') menus.setContinue(save.chapter !== null, save.chapter ? CHAPTERS[save.chapter].level.name : '');
  if (m === 'paused') menus.setPlace(sim.level.name);
}

/** Starts or resumes play. Called from a click or tap, which is what lets audio, pointer lock and fullscreen start. */
function play(): void {
  sound.start();
  input.requestLock();
  if (!started) {
    started = true;
    hud.say(sim.level.name, 2.2);
    sound.music(stage.music);
    sound.prefetch(bossTheme()); // (ready for the fight)
    sound.play('ready');
    beginChapter();
    // A mission: READY, and he beams in, before anything moves
    if (beamsIn(chapter) || beamHome) {
      beamT = 0;
      hud.setReady(true);
    }
    beamHome = false;
  }
  setMode('playing');
}

function pause(): void {
  if (mode !== 'playing') return;
  setMode('paused');
  if (document.pointerLockElement) document.exitPointerLock();
}

/** The trophy wall: what's on it, and how many spaces are left. */
function trophyWall(): Line[] {
  const got = trophiesUp(save).map((t) => t.what), left = TROPHIES.length - got.length;
  if (!left) return HAULER.wall9;
  const list = got.length > 1 ? `${got.slice(0, -1).join(', ')}, and ${got[got.length - 1]}` : got[0] ?? 'nothing yet';
  return [
    { who: 'WALL', text: `THE TROPHY WALL. ${list[0].toUpperCase()}${list.slice(1)}.` },
    { who: 'WALL', text: left === 1 ? 'One space to go: the one in the middle.' : `${left} spaces to go, counting the one in the middle.` },
  ];
}

/** Hanging what you've brought home: one, then the next a moment after (null: none going up). */
let hanging: number | null = null;
function hangNext(): void {
  const t = hangTrophy(save);
  if (!t) {
    hanging = null;
    return;
  }
  storeSave(save);
  storyMeshes.trophies?.show(trophiesUp(save), t);
  const at = storyMeshes.trophies!.at(new THREE.Vector3());
  particles.burst(at, ['#ffe0a0', '#ffffff', MISSIONS.find((m) => m.id === t.by)?.colour ?? '#ffd23f'], 26, 2.4, 0.04, 0.8, 2);
  sound.synth('clang', { volume: 0.4, rate: 1.5 });
  sound.play('checkpoint', { volume: 0.55 });
  const left = trophiesToHang(save).length;
  hanging = left ? 0.5 : null;
  if (left) return;
  const up = trophiesUp(save).length;
  hud.note(up === TROPHIES.length ? 'THE WALL IS FULL' : `${up} OF ${TROPHIES.length} ON THE WALL`, t.what, 4, '#ffd23f');
}

/** Home's own things, each frame: trophies going up, hide and seek, the ball. */
let homeToys: HomeToys | null = null;
let station = 'hub';
let seekHold = 0;
let seekCount = 0;
function updateHomeToys(dt: number): void {
  if (hanging !== null && (hanging -= dt) <= 0) hangNext();
  seekHold = Math.max(0, seekHold - dt);
  const s = sim.seek;
  if (s?.running && s.t < 0) {
    const n = Math.ceil(-s.t);
    if (n < seekCount) {
      seekCount = n;
      hud.say(String(n), 0.9);
      sound.play('select', { volume: 0.5, rate: 0.9 });
    }
  }
  document.body.classList.toggle('eyes-shut', !!s?.running && s.t < 0 && mode === 'playing');
  homeToys?.update(dt, sim.ball, s, camera.position);
}

/** Hide and seek: what's just happened. */
function seekCue(ev: Extract<SimEvent, { type: 'seek' }>, ear: Vec3): void {
  const near = { at: ev.at, listener: ear, facing: sim.player.yaw };
  switch (ev.cue) {
    case 'start':
      seekCount = SEEK.count + 1;
      storyMeshes.setPip(false);
      sim.away.add('pip');
      break;
    case 'go':
      hud.say('READY OR NOT!', 1.4);
      hud.note('FIND PIP', `look right at it, ${SEEK.finds} times · listen for it`, 5, '#9af0e0');
      break;
    case 'chirp':
      sound.play('pip_chirp', { volume: 1, reach: 26, ...near });
      break;
    case 'found':
    case 'done':
      particles.burst(ev.at, ['#9af0e0', '#ffffff', '#ffd23f'], 26, 5, 0.07, 0.6, 2);
      sound.play('pip_startle', { volume: 0.8 });
      sound.play('checkpoint', { volume: 0.6, rate: 0.9 + ev.found * 0.08 });
      homeToys?.found(ev.at);
      if (ev.cue === 'found') hud.say(['', 'THERE!', 'THERE YOU ARE!', 'GOT YOU!', 'ONE MORE!'][ev.found] ?? 'THERE!', 1.2);
      break;
    case 'out':
      hud.say('TIME', 2);
      break;
  }
  if (ev.cue !== 'done' && ev.cue !== 'out') return;
  storyMeshes.setPip(true);
  sim.away.delete('pip');
  seekHold = 5;
  if (ev.cue === 'out') return;
  const { best, record } = bestOf(save.seekBest, ev.time), got = seekMedal(ev.time);
  save.seekBest = best;
  let pay = earnOnce('seekClear') ? SEEK.firstClear : 0;
  for (const m of SEEK.medals) if (got && m.time >= got.time && earnOnce(`seek-${m.id}`)) pay += m.bolts;
  save.bolts += pay;
  storeSave(save);
  hud.say(`${ev.time.toFixed(2)}s`, 3);
  hud.note(got ? `FOUND YOU · ${got.name}` : 'FOUND YOU', `${record ? 'A NEW BEST' : `BEST ${best.toFixed(2)}s`}${pay ? ` · +${pay} BOLTS` : ''}`, 5, got?.colour ?? '#9af0e0');
  dialogue.radio(SEEK_LINES.won);
}
/** The first time only. (For what's paid once.) */
function earnOnce(id: string): boolean {
  if (save.met.includes(id)) return false;
  save.met.push(id);
  return true;
}

/** The beach ball: a pat, a bounce, a splash; and how long it's been up. */
function ballCue(ev: Extract<SimEvent, { type: 'ball' }>, ear: Vec3): void {
  const near = { at: ev.at, listener: ear, facing: sim.player.yaw };
  if (ev.cue === 'touch') {
    sound.play('punchBlock', { volume: 0.5, rate: 1.5 + Math.min(12, ev.n) * 0.05, ...near });
    if (ev.n < 3) return;
    hud.say(`KEEP IT UP ×${ev.n}`, 1.1);
    for (const m of BALL.marks) {
      if (ev.n !== m.n || !earnOnce(`ball-${m.n}`)) continue;
      save.bolts += m.bolts;
      storeSave(save);
      hud.note(`${m.n} IN A ROW`, `+${m.bolts} BOLTS`, 4, '#ffd23f');
      sound.play('checkpoint', { volume: 0.7 });
    }
    return;
  }
  if (ev.cue === 'splash') {
    sound.play('splash', { volume: 0.6, ...near });
    particles.burst(ev.at, WATER, 14, 4, 0.07, 0.5, 6);
  } else sound.play('land', { volume: 0.35, rate: 1.5, ...near });
  if (ev.n >= 3 && ev.n > save.ballBest) {
    save.ballBest = ev.n;
    storeSave(save);
    hud.note(`×${ev.n}`, 'your best yet', 2.4, '#ffd23f');
  }
}

/** The last mission done, in story order (or HOMECOMING): what Rivet and Pip have on their minds. */
function latest(): string {
  const m = [...MISSIONS].reverse().find((x) => save.done.includes(x.id) && x.id !== 'mission1' && x.id !== 'mission2');
  return m?.id ?? 'homecoming';
}

/** Says something on the radio, the first time only. Returns whether it did. */
function sayOnce(id: string, lines: Line[]): boolean {
  if (said.has(id)) return false;
  said.add(id);
  dialogue.radio(lines, true);
  return true;
}

/** The first lines of a chapter. */
function beginChapter(): void {
  if (chapter === 'prologue') {
    dialogue.radio(PROLOGUE.start);
    hud.note(...HINTS.start, 6, '#9fd8ff');
  } else if (chapter === 'mission1') {
    dialogue.radio(MISSION1.start);
    hud.note(`MISSION ${missionNumber('mission1')}`, 'after VERTEX. Step on the coils it leaves; jump the red shockwaves', 6, '#c8f040');
  } else if (chapter === 'mission2') {
    dialogue.radio(MISSION2.start);
    hud.note(`MISSION ${missionNumber('mission2')}`, 'stay ahead of the cut', 4, '#ff5a6a');
    sim.startSweep();
  } else if (chapter === 'mission3') {
    dialogue.radio(MISSION3.start);
    hud.note(`MISSION ${missionNumber('mission3')}`, 'down through the sea caves to its dome · every power pylon you break thins its shell', 4, '#5fe0ff');
  } else if (chapter === 'mission4') {
    dialogue.radio(MISSION4.start);
    hud.note(`MISSION ${missionNumber('mission4')}`, "go up in the dark: stay out of the light", 4, '#ffcf3a');
  } else if (chapter === 'mission5') {
    dialogue.radio(MISSION5.start);
    hud.note(`MISSION ${missionNumber('mission5')}`, 'find Pip: shoot a lantern to light it, and stay in the light', 6, '#b8f0d8');
  } else if (chapter === 'mission6') {
    dialogue.radio(MISSION6.start);
    hud.note(`MISSION ${missionNumber('mission6')}`, 'walk into a gold pad on a wall: that wall is down, and everything loose falls', 6, '#b080ff');
  } else if (chapter === 'walker') {
    dialogue.radio(WALKER.start);
    hud.note(`MISSION ${missionNumber('walker')}`, `fire: its guns · ${keysFor(settings.keys, 'blast')}: the cannon · ${keysFor(settings.keys, 'blade')} / R1: ROCKETS · ${keysFor(settings.keys, 'line')} / L1: STOMP (in the air: DIVE) · hold ${keysFor(settings.keys, 'jump')}: BOOST · ${keysFor(settings.keys, 'slide')}: DASH (hold: SKATE) · ${keysFor(settings.keys, 'use')} / Y: GRAB a car, again: THROW it`, 9, '#ff8a3a');
  } else if (chapter === 'railyard') {
    dialogue.radio(RAILYARD.start);
    hud.note(`MISSION ${missionNumber('railyard')}`, `jump onto a rail · ${keysFor(settings.keys, 'jump')} + stick left/right: hop rails · ${keysFor(settings.keys, 'jump')}: jump · ${keysFor(settings.keys, 'slide')}: kneel & boost · ${keysFor(settings.keys, 'line')}: swing`, 7, '#7af0ff');
  } else if (chapter === 'vantage') {
    dialogue.radio(VANTAGE.start);
    hud.note(`MISSION ${missionNumber('vantage')}`, 'some things are only true from one place', 5, '#f4b8d8');
  } else if (chapter === 'mission7') {
    dialogue.radio(MISSION7.start);
    hud.note(`MISSION ${missionNumber('mission7')}`, "what isn't drawn isn't there: mind which side of the sheet you're on", 5, '#40ffd0');
  } else if (chapter === 'depthworks') {
    dialogue.radio(DEPTHWORKS.start);
    hud.note(`MISSION ${missionNumber('depthworks')}`, 'fire: the green viewport · blast: the magenta one · only on the pale panels', 6, '#9adfff');
  } else if (chapter === 'mission8') {
    dialogue.radio(MISSION8.start);
    hud.note(`MISSION ${missionNumber('mission8')}`, 'through the crack, and behind everything · nothing back here but wire', 5, '#9fb0ff');
  } else if (chapter === 'sortie') {
    dialogue.radio(SORTIE.start);
    hud.note(`MISSION ${missionNumber('sortie')}`, 'across the void, the long way round', 5, '#8cc8ff');
  } else if (chapter === 'mission9') {
    dialogue.radio(MISSION9.start);
    hud.note(`MISSION ${missionNumber('mission9')}`, 'the middle of everything', 5, '#ffffff');
  } else if (chapter === 'homecoming') {
    // The workshop's been cut out of the world; the Hauler's ramp isn't down yet
    sim.cullGroup(WORKSHOP_GROUP);
    sim.cullGroup(RAMP_GROUP, 'hidden');
    toldNotYet = false;
    arriving = null;
    dialogue.radio(HOMECOMING.start);
    hud.note('HOME', 'back to the workshop', 4, '#ffb070');
  } else if (chapter === 'hauler') {
    // (Back from a boss with something of theirs: Rivet fits it first, and says the rest after)
    welcome(arriving === 'homecoming' ? HAULER.arrive : arriving === 'mission3' ? HAULER.back3 : arriving === 'mission4' ? HAULER.back4 : arriving === 'mission6' ? HAULER.back6 : arriving === 'mission7' ? HAULER.back7 : arriving === 'mission5' ? HAULER.back5 : arriving === 'depthworks' ? HAULER.backDepth : arriving === 'mission8' ? HAULER.back8 : arriving === 'walker' ? HAULER.backWalker : arriving === 'vantage' ? HAULER.backVantage : arriving === 'railyard' ? HAULER.backRail : arriving === 'mission9' ? HAULER.back9 : []);
    if (arriving === 'sortie') startRepair();
    arriving = null;
    // CLIP's wall on the beach, once you can dash through it
    if (save.done.includes('mission7')) sim.restoreGroup('clipwallBeach');
    if (!save.met.includes('hauler')) hud.note('THE HAULER', `the new home base · talk to Rivet with ${useKey()}`, 5, '#2aa8a0');
  } else if (chapter === 'hub') {
    welcome(arriving === 'prologue' ? HUB.arrive : []);
    if (arriving === 'sortie') startRepair();
    arriving = null;
    if (!save.met.includes('rivet')) hud.note("RIVET'S WORKSHOP", `walk up to Rivet and press ${useKey()} to talk`, 5, '#9fd8ff');
  }
}

/** Home: the welcome-back lines, or, with something to see to at the bench, he stands by Rivet and the lines wait for it. */
function welcome(lines: Line[]): void {
  if (!save.fitting.length) {
    if (lines.length) dialogue.radio(lines);
    return;
  }
  afterFit = lines;
  const rivet = sim.level.npcs?.find((n) => n.id === 'rivet');
  if (!rivet) return;
  // Beside his bench (it's in front of him), facing him
  const p = sim.player;
  p.pos = { x: rivet.pos.x + 2.6, y: rivet.pos.y, z: rivet.pos.z + 1.2 };
  p.vel = { x: 0, y: 0, z: 0 };
  p.yaw = Math.atan2(2.6, 1.2);
  p.pitch = 0;
  p.grounded = true; // (stood on the floor: the action waits through the fitting, so nothing else would say so)
}

/** Rivet's fitting starts, once he's home, here and nothing else is going on. */
function startFit(): void {
  if (fit || !save.fitting.length || !playing || dialogue.talking || beamT !== null) return;
  if (chapter !== 'hub' && chapter !== 'hauler') return;
  const tool = save.fitting[0];
  const p = sim.player;
  const rivet = sim.level.npcs?.find((n) => n.id === 'rivet')?.pos ?? { x: p.pos.x - Math.sin(p.yaw) * 2.8, y: p.pos.y, z: p.pos.z - Math.cos(p.yaw) * 2.8 };
  // From beside the two of them while Rivet talks; then in close on the part while he fits it
  const dx = rivet.x - p.pos.x, dz = rivet.z - p.pos.z;
  const len = Math.hypot(dx, dz) || 1;
  const side = { x: -dz / len, z: dx / len }; // (to his right, as he faces Rivet)
  const h = FIT_FOCUS[tool];
  const wideOff = len * 0.6 + 1.9;
  const wide = new THREE.Vector3(p.pos.x + dx * 0.5 + side.x * wideOff, p.pos.y + 1.6, p.pos.z + dz * 0.5 + side.z * wideOff);
  const wideLook = new THREE.Vector3(p.pos.x + dx * 0.5, p.pos.y + 0.95, p.pos.z + dz * 0.5);
  const near = h < 0.6 ? 1.6 : 1.9;
  const cam = new THREE.Vector3(p.pos.x + dx * 0.2 + side.x * near, p.pos.y + h + 0.5, p.pos.z + dz * 0.2 + side.z * near);
  const look = new THREE.Vector3(p.pos.x + dx * 0.05, p.pos.y + h, p.pos.z + dz * 0.05);
  fit = { tool, t: null, wide, wideLook, cam, look };
  dialogue.talk(FIT[tool].before, () => {
    if (fit) fit.t = 0;
  });
}

/** The fitting's welding and showing: the action waits. At the end of the welding it's on. */
function stepFit(dt: number): void {
  if (!fit || fit.t === null) return;
  const before = fit.t;
  fit.t += dt;
  const { tool } = fit;
  const p = sim.player.pos;
  const at = { x: p.x, y: p.y + FIT_FOCUS[tool], z: p.z };
  if (fit.t < FIT_WELD && Math.floor(fit.t / 0.12) !== Math.floor(before / 0.12)) {
    // Rivet's welding it on
    particles.burst({ x: at.x + (Math.random() - 0.5) * 0.4, y: at.y + (Math.random() - 0.5) * 0.25, z: at.z + (Math.random() - 0.5) * 0.4 }, ['#ffffff', '#fff3b0', '#ffb040'], 8, 3, 0.04, 0.35, 6);
    sound.play('hit', { volume: 0.35, rate: 1.6 + Math.random() * 0.4 });
  }
  if (before < FIT_WELD && fit.t >= FIT_WELD) {
    // On
    save.fitting = save.fitting.filter((x) => x !== tool);
    storeSave(save);
    sim.fitTool(tool);
    hero.forge(tool);
    const t = TOOLS[tool];
    particles.burst(at, ['#ffffff', t.colour], 40, 5, 0.08, 0.6, 2);
    sound.play('checkpoint', { volume: 0.8 });
    sound.play('zap', { volume: 0.5, rate: 1.4 });
    hud.say(HELD_TOOLS.includes(tool) ? `${t.name}: MADE TO FIT` : `${t.name} FITTED`, 2.5);
  }
  if (fit.t >= FIT_SHOW) {
    fit = null;
    const t = TOOLS[tool];
    hud.note(t.blurb.toUpperCase(), toolHow(tool), 8, t.colour);
    dialogue.radio([...FIT[tool].after, ...afterFit]);
    afterFit = [];
  }
}

/** How a tool's used, for the note when it's fitted. */
function toolHow(id: ToolId): string {
  if (id === 'rayLine') return `${keysFor(settings.keys, 'line')}, middle mouse or pad LB at a glowing anchor: it pulls you there (or swings you, in the rail yard). At a small machine: it yanks it to you`;
  if (id === 'clipDash') return `in mid-air, press slide (${keysFor(settings.keys, 'slide')}, pad ${padName(settings.pad.slide[0] ?? 'B', padKindOf(input.padDevice?.id))}): a dash that shots and glitch walls go through`;
  if (id === 'edgeBlade') return `${keysFor(settings.keys, 'blade')}, a mouse side button or pad RB: tap to swing · hold to lunge · swing mid-slide: a sword dash that sends shots back`;
  return TOOLS[id].how;
}

/** The opening crawl, then the Prologue. */
function newGame(slot: Slot, difficulty: Difficulty): void {
  openFile(slot);
  // From the very start: everything won in the story goes (the range's best time and the settings stay)
  Object.assign(save, { ...emptySave(), difficulty, rangeBest: save.rangeBest, seekBest: save.seekBest, ballBest: save.ballBest, skins: save.skins, skin: save.skin });
  storeSave(save);
  sound.music(null);
  setMode('crawl');
  dialogue.crawl(CRAWL, () => {
    loadChapter('prologue');
    play();
  });
}

/** Puts a file on the table: what's played from now on is it. */
function openFile(slot: Slot): void {
  if (slot === currentSlot()) return;
  pickSlot(slot);
  Object.assign(save, emptySave(), loadSave(slot));
  dress(sim.arsenal.equipped); // (its suit)
}

function continueGame(slot?: Slot): void {
  if (slot) openFile(slot);
  loadChapter(save.chapter ?? 'prologue');
  play();
  curtain();
}

/** The title goes to black for a moment, and the game comes up out of it. */
function curtain(): void {
  const el = document.getElementById('curtain')!;
  el.classList.remove('go');
  void el.offsetWidth;
  el.classList.add('go');
}

/** What to press to talk or use, on what you're playing with. */
function useKey(): string {
  return input.padActive ? 'Y' : keysFor(settings.keys, 'use').split(' / ')[0];
}

const USE_LABELS: Record<string, string> = {
  page: 'TURN IT OVER',
  home: 'TAKE US HOME',
  cull: 'SIT WITH CULL',
  rivet: 'TALK TO RIVET',
  pip: 'TALK TO PIP',
  table: 'MISSION TABLE',
  bench: "RIVET'S BENCH",
  radio: 'THE RADIO',
  seek: 'RING FOR HIDE AND SEEK',
  ...Object.fromEntries(NEIGHBOUR_IDS.map((id) => [id, `TALK TO ${NEIGHBOUR_LINES[id].name}`])),
  range: 'START THE RANGE',
  wall: 'TROPHY WALL',
  notes: 'NOTES BOARD',
  truck: "RIVET'S TOW TRUCK",
};

/** Pressed the use button at something in the workshop. */
function interact(id: string): void {
  const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
  let lines: Line[];
  if (id === 'page') return theEnd?.read();
  if (id === 'home') return theEnd?.skip();
  if ((NEIGHBOUR_IDS as readonly string[]).includes(id)) {
    const n = NEIGHBOUR_LINES[id as NeighbourId];
    if (chapter === 'homecoming') lines = WATCHERS[earnOnce('watchers') ? 0 : 1];
    else if (earnOnce(`met-${id}`)) lines = n.first;
    else lines = pick(save.done.includes('mission9') ? n.end : [...n.again, ...(n.later && save.done.includes(n.later.by) ? n.later.lines : [])]);
    storeSave(save);
  } else if (id === 'cull') {
    lines = pick(CULL_NOW);
  } else if (id === 'radio') {
    const s = nextStation(save.done, station);
    station = s.music;
    storyMeshes.toys.get('radio')!.userData.station = STATIONS.indexOf(s);
    sound.play('glitch', { volume: 0.25, rate: 1.6 });
    sound.music(s.music);
    hud.note(s.name, s.sub, 3.5, '#ffb040');
    return;
  } else if (id === 'seek') {
    if (sim.seek?.running || pipTaken()) return;
    storyMeshes.toys.get('seek')!.userData.ring = 1.6;
    sound.synth('clang', { volume: 0.6, rate: 1.8 });
    if (earnOnce('seek')) {
      storeSave(save);
      dialogue.talk(SEEK_LINES.first, () => sim.startSeek());
    } else sim.startSeek();
    return;
  } else if (id === 'wall') {
    if (trophiesToHang(save).length) {
      if (hanging === null) hangNext();
      return;
    }
    lines = chapter === 'hub' && !trophiesUp(save).length ? HUB.wall : trophyWall();
  } else if (id === 'rivet') {
    if (chapter === 'hauler') {
      const now = RIVET_NOW[latest()];
      lines = !save.met.includes('hauler') ? HAULER.rivetFirst : now && earnOnce(`rivet-${latest()}`) ? now : pick(now ? [...HAULER.rivet, now, now] : HAULER.rivet);
      if (!save.met.includes('hauler')) {
        save.met.push('hauler');
        }
      storeSave(save);
      sound.play('select', { volume: 0.4 });
      dialogue.talk(lines);
      return;
    }
    const again = save.done.includes('mission1') ? HUB.rivetAfter : HUB.rivetAgain;
    lines = save.met.includes('rivet') ? pick(again) : HUB.rivetFirst;
    if (!save.met.includes('rivet')) {
      save.met.push('rivet');
      storeSave(save);
    }
  } else if (id === 'pip') {
    const now = chapter === 'hauler' ? PIP_NOW[latest()] : undefined, all = chapter === 'hauler' ? (save.done.includes('mission5') ? HAULER.pipBack : HAULER.pip) : HUB.pip;
    lines = now && earnOnce(`pip-${latest()}`) ? now : pick(now ? [...all, now] : all);
  }
  else if (id === 'truck') lines = pick(HAULER.truck);
  else if (id === 'table' && chapter === 'hauler') {
    // (The Depth Works comes before RAY: a save that's already past RAY skips it, and it's on the missions list)
    // (In story order, src/story/order.ts: a save past where a new mission goes is offered it first)
    const next = nextMission(save.done);
    if (!next) {
      // Everything's done: every mission, to play again
      dialogue.talk(renumber(HAULER.tableDone, 'mission9'), () => {
        if (document.pointerLockElement) document.exitPointerLock();
        setMode('missions');
      });
      return;
    }
    else if (next === 'mission8') {
      // Act 4 starts on black
      sound.play('select', { volume: 0.4 });
      dialogue.talk(renumber(HAULER.table8, 'mission8'), () => startAct4());
      return;
    }
    else if (next === 'mission5') {
      sound.play('select', { volume: 0.4 });
      if (pipTaken()) {
        // Seen it already: straight to the marsh
        dialogue.talk(renumber([HAULER.table5[0], HAULER.taken[3]], 'mission5'), () => endAct2());
        return;
      }
      dialogue.talk(renumber(HAULER.table5, 'mission5'), () => {
        // The fog comes in the back, and Pip's gone
        const at = sim.level.npcs?.find((n) => n.id === 'pip')?.pos;
        if (at) {
          const c = { x: at.x, y: at.y + 1.2, z: at.z };
          particles.burst(c, ['#d8e0da', '#b0bcb0', '#ffffff', '#ff4a3a'], 50, 4, 0.2, 1.6, -1);
          sound.play('pip_startle', { volume: 0.9, at: c, listener: camera.position });
        }
        sound.play('wind', { volume: 0.9 });
        storyMeshes.setPip(false);
        sim.away.add('pip');
        if (!save.met.includes('pipTaken')) save.met.push('pipTaken');
        storeSave(save);
        shake = Math.max(shake, 0.3);
        dialogue.talk(HAULER.taken, () => endAct2());
      });
      return;
    } else {
      sound.play('select', { volume: 0.4 });
      const brief = next === 'mission3' ? HAULER.table : next === 'mission4' ? HAULER.table4 : next === 'mission6' ? HAULER.table6 : next === 'sortie' ? HAULER.tableSortie : next === 'mission9' ? HAULER.table9 : next === 'depthworks' ? HAULER.tableDepth : next === 'walker' ? HAULER.tableWalker : next === 'vantage' ? HAULER.tableVantage : next === 'railyard' ? HAULER.tableRail : HAULER.table7;
      dialogue.talk(renumber(brief, next), () => {
        loadChapter(next);
        play();
      });
      return;
    }
  }
  else if (id === 'table') {
    if (!save.done.includes('mission1')) {
      // The mission starts when the briefing ends
      sound.play('select', { volume: 0.4 });
      dialogue.talk(HUB.table, () => {
        loadChapter('mission1');
        play();
      });
      return;
    }
    if (!save.done.includes('mission2')) {
      sound.play('select', { volume: 0.4 });
      dialogue.talk(HUB.table2, () => {
        loadChapter('mission2');
        play();
      });
      return;
    }
    lines = HUB.tableDone;
  }
  else if (id === 'range') {
    sim.startRange();
    return;
  }
  else if (id === 'bench') {
    // Bolts into upgrades: Rivet says how the first time, then it's straight to the bench
    const open = () => {
      if (document.pointerLockElement) document.exitPointerLock();
      setMode('bench');
    };
    if (!save.met.includes('bench')) {
      save.met.push('bench');
      storeSave(save);
      dialogue.talk(HAULER.bench, open);
    } else open();
    return;
  }
  else if (id === 'notes') {
    lines = save.notes.length
      ? save.notes.filter((n) => NOTES[n]).map((n) => ({ who: 'NOTE' as const, text: `${NOTES[n].title}: ${NOTES[n].text}` }))
      : HUB.notesNone;
  } else return;
  sound.play('select', { volume: 0.4 });
  dialogue.talk(lines);
}

/** SPLINE's fight, as it goes: how each thing it does sounds and shows, what to do about it (the first time or two),
 *  and what Rivet makes of it. */
function splineEvent(what: SplineEvent, at: Vec3): void {
  const jump = keysFor(settings.keys, 'jump'), kneel = keysFor(settings.keys, 'slide');
  /** Rivet, once. */
  const once = (id: string) => {
    if (said.has(`sp-${id}`)) return;
    said.add(`sp-${id}`);
    if (RAILYARD[id]) dialogue.radio(RAILYARD[id], true);
  };
  /** What to do, the first `times` times. */
  const hint = (id: string, title: string, sub: string, colour: string, times = 2) => {
    for (let i = 0; i < times; i++) {
      if (said.has(`sph-${id}${i}`)) continue;
      said.add(`sph-${id}${i}`);
      hud.note(title, sub, 2, colour);
      return;
    }
  };
  const RED = '#ff5a8a', GOLDEN = '#ffd23f';
  switch (what) {
    case 'drawn':
      sound.play('checkpoint', { volume: 0.7, rate: 0.7 });
      particles.burst(at, ['#6fe8ff', '#ffffff'], 40, 10, 0.12, 1, 0);
      shake = Math.max(shake, 0.25);
      break;
    case 'aboard':
      once('aboard');
      hint('handles', 'SHOOT ITS HANDLES', 'the gold ones · off, it has to draw its line', GOLDEN, 1);
      break;
    case 'knots':
      sound.play('whoosh', { volume: 0.6, rate: 1.4 });
      hint('knots', 'KNOTS', `stick to a side + ${jump}: hop to the clear rail · or shoot them`, RED);
      break;
    case 'lash':
      sound.play('whoosh', { volume: 0.7, rate: 0.9 });
      hint('lash', 'LASHES', `low: ${jump} · high: kneel, ${kneel}`, RED);
      break;
    case 'beamWarn':
      sound.play('zap', { volume: 0.5, rate: 1.5 });
      hint('beam', 'TWO RAILS BURN', 'be on the third', RED);
      break;
    case 'beam':
      sound.synth('cullzap', { volume: 0.7 });
      shake = Math.max(shake, 0.12);
      break;
    case 'erase':
      sound.synth('cullzap', { volume: 0.6 });
      sound.play('glitch', { volume: 0.5, rate: 1.2 });
      hint('erase', 'RAILS ERASED', `off the ones that flicker · all three: ${jump}`, RED);
      break;
    case 'charge':
      sound.synth('horn', { volume: 0.9 });
      hint('charge', "IT'S COMING DOWN YOUR RAIL", 'off it!', RED);
      once('charge');
      break;
    case 'overtake':
      sound.synth('horn', { volume: 0.9 });
      hint('overtake', 'BEHIND YOU!', 'off the red rail!', RED);
      break;
    case 'pass':
      sound.play('whoosh', { volume: 1, rate: 0.6 });
      shake = Math.max(shake, 0.4);
      rumble(input.padDevice, 260, 0.7, 0.7);
      break;
    case 'bare':
      sound.play('weakHit');
      hint('bare', 'NO HANDLES', 'it has to draw its line', GOLDEN, 1);
      break;
    case 'laid':
      sound.play('select', { volume: 0.8, rate: 1.2 });
      if (sim.boss?.spline?.line?.last) hud.note('THE LAST LINE', 'ride it, all the way through', 2.6, GOLDEN);
      else hint('line', 'ITS LINE!', 'hop out to the gold rail · ride it through the nodes', GOLDEN, 3);
      once(sim.boss?.spline?.line?.last ? 'lastLine' : 'laid');
      break;
    case 'missed':
      sound.play('glitch', { volume: 0.4, rate: 0.8 });
      once('missed');
      break;
    case 'faded':
      sound.play('whoosh', { volume: 0.5, rate: 1.2 });
      break;
    case 'kink':
      sound.play('explode', { volume: 0.7, rate: 1.2 });
      sound.play('weakHit');
      hitStop = Math.max(hitStop, 0.06);
      shake = Math.max(shake, 0.35);
      airBursts.start(at, { colour: '#ff2f6e', reach: 6, jet: false });
      particles.burst(at, ['#ff2f6e', '#ffffff', '#ffd23f'], 50, 11, 0.13, 0.9, 2);
      hud.note('KINKED!', 'give it everything', 2.2, GOLDEN);
      once('kink');
      break;
    case 'unkink':
      sound.play('glitch', { volume: 0.5, rate: 1.4 });
      break;
    case 'phase':
    case 'last':
      sound.play('explode', { volume: 0.9, rate: 0.8 });
      sound.play('glitch', { volume: 0.7, rate: 0.6 });
      hitStop = Math.max(hitStop, 0.08);
      shake = Math.max(shake, 0.5);
      rumble(input.padDevice, 400, 0.9, 0.7);
      for (let i = 0; i < 3; i++) particles.burst(at, ['#ffffff', '#6fe8ff', '#ff2f6e'], 26, 6 + i * 5, 0.13, 1.2, 0);
      dialogue.radio(what === 'last' ? RAILYARD.last : sim.boss!.spline!.phase === 1 ? RAILYARD.phase2 : RAILYARD.phase3, true);
      break;
  }
}

/** The panels on the Depth Works' cranes: the same pale grid as the ones on its walls. */
function sortScreen(): THREE.Material {
  const map = screenTexture();
  return new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.32, roughness: 0.7 });
}

/** The Depth Works' tricks: sent back, dropped, lit up, burnt (src/game/sorter.ts). */
function sorterCue(what: Extract<SimEvent, { type: 'sorter' }>['what'], at: Vec3, ear: Vec3): void {
  const near = { at, listener: ear, facing: sim.player.yaw };
  /** Said the first time only. */
  const first = (id: string) => {
    if (said.has(`sorter-${id}`) || !DEPTHWORKS[id]) return;
    said.add(`sorter-${id}`);
    dialogue.radio(DEPTHWORKS[id], true);
  };
  switch (what) {
    case 'returned':
      sound.play('deflect', { volume: 0.7, rate: 1.4, ...near });
      particles.burst(at, ['#ff5cc8', '#5cff9a', '#ffffff'], 14, 5, 0.06, 0.35, 0);
      first('returned');
      break;
    case 'tossed':
      sound.play('whoosh', { volume: 0.8, rate: 0.8, ...near });
      particles.burst(at, ['#ff5cc8', '#ffffff'], 14, 4, 0.06, 0.4, 0);
      break;
    case 'crashed':
      sound.play('punchBlock', { volume: 0.8, rate: 0.7, ...near });
      particles.burst(at, ['#c9cfd8', '#ffb040', '#ffffff'], 20, 6, 0.08, 0.5, 4);
      shake = Math.max(shake, 0.15);
      break;
    case 'eye':
      hud.say('SORTED', 1.4);
      sound.play('checkpoint', { volume: 0.8, rate: 0.8 });
      particles.burst(at, ['#5cff9a', '#ffffff'], 36, 6, 0.08, 0.8, 0);
      break;
    case 'guards':
      sound.play('checkpoint', { volume: 0.7 });
      first('cleared');
      break;
    case 'burnt':
      sound.play('zap', { volume: 0.7, rate: 0.5 });
      particles.burst(at, ['#fff6d0', '#ffb040'], 14, 4, 0.05, 0.4, 0);
      break;
    case 'focus':
      sound.play('whoosh', { volume: 0.35, rate: 0.4 });
      break;
    case 'gone':
      sound.play('glitch', { volume: 0.4, rate: 1.4 });
      break;
  }
}

/** The Prologue's story beats, as he walks into them. */
function storyTrigger(id: string): void {
  if (chapter === 'mission1') return missionTrigger(id);
  if (chapter === 'homecoming') return homecomingTrigger(id);
  if (chapter === 'railyard') {
    const lines = RAILYARD[id];
    if (lines) dialogue.radio(lines);
    return;
  }
  if (chapter === 'vantage') {
    const lines = VANTAGE[id];
    if (lines) dialogue.radio(lines);
    return;
  }
  if (chapter === 'walker') {
    const lines = WALKER[id];
    if (lines) dialogue.radio(lines);
    return;
  }
  if (chapter === 'depthworks') {
    const lines = DEPTHWORKS[id];
    if (id === 'fall') hud.note('FOCUS', 'in the air, hold AIM: everything slows, and you can put a viewport up as you go', 7, '#ffd24a');
    if (id === 'gun') hud.note('VIEWPORT GUN', 'walk into one, out of the other · it keeps your speed', 5, '#9adfff');
    else if (lines) dialogue.radio(lines);
    return;
  }
  if (chapter === 'mission2' || chapter === 'mission3' || chapter === 'mission4' || chapter === 'mission5' || chapter === 'mission6' || chapter === 'mission7' || chapter === 'mission8' || chapter === 'mission9') {
    const lines = (chapter === 'mission2' ? MISSION2 : chapter === 'mission3' ? MISSION3 : chapter === 'mission4' ? MISSION4 : chapter === 'mission5' ? MISSION5 : chapter === 'mission6' ? MISSION6 : chapter === 'mission7' ? MISSION7 : chapter === 'mission8' ? MISSION8 : MISSION9)[id];
    // On the run there's no time to wait: what's happening now cuts in
    if (lines) dialogue.radio(lines, chapter === 'mission7' && id !== 'edge');
    return;
  }
  if (chapter !== 'prologue') return;
  const hint = HINTS[id];
  if (hint) hud.note(...hint, 5, '#9fd8ff');
  if (id === 'cull') {
    // The street goes the moment you're not looking
    for (const g of CULL_GROUPS) sim.cullWhenUnseen(g);
    return;
  }
  if (id === 'arrive') {
    arriving = 'prologue';
    started = false;
    loadChapter('hub');
    play();
    return;
  }
  const lines = PROLOGUE[id];
  if (lines) dialogue.radio(lines);
}

/** Mission 1's beats (VERTEX goes on by the same triggers: src/game/springs.ts). */
function missionTrigger(id: string): void {
  const lines = MISSION1[id];
  // (Past the first roofs it all goes by quickly: what's said is about where you are now)
  if (lines) dialogue.radio(lines, id !== 'hop1' && id !== 'roof2');
}

/** The way home: the workshop's gone; Rivet calls; the Hauler flies in; aboard, Act 1 ends. */
function homecomingTrigger(id: string): void {
  if (id === 'look') dialogue.radio(HOMECOMING.look);
  if (id === 'edge') {
    dialogue.talk(HOMECOMING.edge, () => {
      hauler = 'coming';
      storyMeshes.haulerArrive();
      dialogue.radio(HOMECOMING.arrive);
    });
  }
  if (id === 'board') {
    if (hauler !== 'here') {
      // Jumped aboard before it's parked: it'll fire again once it is
      if (!toldNotYet) dialogue.radio(HOMECOMING.notYet);
      toldNotYet = true;
      return;
    }
    endAct1();
  }
}

/** Aboard the Hauler: Act 1 is over. A card on black, then the new home base. */
function endAct1(): void {
  if (!save.done.includes('homecoming')) save.done.push('homecoming');
  save.chapter = 'hauler';
  storeSave(save);
  dialogue.clear();
  sound.music(null);
  setMode('crawl');
  if (document.pointerLockElement) document.exitPointerLock();
  dialogue.crawl(ACT2_CRAWL, () => {
    arriving = 'homecoming';
    loadChapter('hauler');
    play();
  });
}

/** Pip's gone into the fog: Act 2 is over. A card on black, then the marsh. */
function endAct2(): void {
  dialogue.clear();
  sound.music(null);
  setMode('crawl');
  if (document.pointerLockElement) document.exitPointerLock();
  dialogue.crawl(ACT3_CRAWL, () => {
    loadChapter('mission5');
    play();
  });
}

/** Act 3 is over: a card on black, then the backface. */
function startAct4(): void {
  dialogue.clear();
  sound.music(null);
  setMode('crawl');
  if (document.pointerLockElement) document.exitPointerLock();
  dialogue.crawl(ACT4_CRAWL, () => {
    loadChapter('mission8');
    play();
  });
}

/** CULL is seen. Out of its lens, and into the white place where it was all drawn (src/play/ending.ts). */
function ending(): void {
  loadChapter('finish');
  play();
}

/** The last card: what Pip took, and who finished what. Then home. */
function lastCard(photo: string, you: number, cull: number, all: number): void {
  setMode('crawl');
  if (document.pointerLockElement) document.exitPointerLock();
  const el = document.getElementById('crawl')!, none = you + cull === all;
  el.classList.add('over');
  dialogue.crawl([
    `<span class="photo"><img src="${photo}" alt="" /><i>all of us. front and back.</i></span>`,
    'THE END',
    `<small>FINISHED BY YOU ${you}${cull ? ` · BY CULL ${cull}` : ''}${none ? ' · NOTHING MISSED' : ''}</small>`,
  ], () => {
    el.classList.remove('over');
    goHome();
  }, 'PRESS TO GO HOME');
}
function goHome(): void {
  arriving = replaying ? null : 'mission9';
  loadChapter('hub');
  play();
}

/** Out to the title screen. */
function toTitle(): void {
  if (document.pointerLockElement) document.exitPointerLock();
  dialogue.clear();
  feel.clear();
  sound.music('title');
  setMode('title');
}

build(stage, new Sim(NOWHERE));
const menus = new Menus(document.getElementById('menu')!, settings, {
  start: newGame,
  continueGame,
  files: () => SLOTS.map((slot) => {
    const s = slot === currentSlot() ? save : loadSave(slot);
    return { slot, where: s.chapter ? CHAPTERS[s.chapter].level.name : null, done: s.done.length, difficulty: s.difficulty, current: slot === currentSlot() };
  }),
  difficulty: () => save.difficulty,
  setDifficulty: (d) => {
    save.difficulty = d;
    storeSave(save);
  },
  buy: (id) => {
    if (canBuy(id, save.bolts, save.upgrades, save.tools) !== 'ok') return;
    save.bolts -= UPGRADES[id].price;
    save.upgrades.push(id);
    storeSave(save);
    sim.fit(id); // at once: try it on the beach
    sound.play('checkpoint', { volume: 0.7 });
    menus.showBench(save.bolts, save.upgrades, save.levels, save.tools, suits(), id);
  },
  level: (id) => {
    if (canLevel(id, save.levels[id], save.bolts, save.tools) !== 'ok') return;
    save.bolts -= levelPrice(save.levels[id]);
    save.levels[id]++;
    storeSave(save);
    sim.levelUp(id); // (its own count: it was given a copy)
    sound.play('checkpoint', { volume: 0.7 });
    sound.play('ready', { volume: 0.5, rate: 0.8 + save.levels[id] * 0.12 }); // (higher, the higher you've gone)
    menus.showBench(save.bolts, save.upgrades, save.levels, save.tools, suits(), id);
  },
  suit: (id) => {
    const state = skinState(id, save.bolts, save.skins, save.skin);
    if (state === 'wearing' || state === 'short') return;
    if (state === 'ok') {
      save.bolts -= SKINS[id].price;
      save.skins.push(id);
      sound.play('checkpoint', { volume: 0.7 });
    } else sound.synth('pop');
    save.skin = id;
    storeSave(save);
    dress(sim.arsenal.equipped); // on at once: he's standing right there
    menus.showBench(save.bolts, save.upgrades, save.levels, save.tools, suits(), id);
  },
  pickMission: (id) => {
    dialogue.clear();
    loadChapter(id as Chapter);
    play();
  },
  resume: play,
  restart: () => {
    if (chapter) loadChapter(chapter);
    play();
  },
  quit: toTitle,
  sound: (kind) => (kind === 'move' ? sound.play('select', { volume: 0.16, rate: 1.7 }) : sound.play('select', { volume: 0.4, rate: 1.15 })),
  settingsChanged: (s) => {
    storeSettings(s);
    sound.setVolumes(s.music, s.sfx);
    comfort();
  },
  capture: (on) => {
    input.capturing = on;
  },
  eraseSave: () => {
    Object.assign(save, emptySave(), { difficulty: save.difficulty, rangeBest: save.rangeBest, seekBest: save.seekBest, ballBest: save.ballBest, skins: save.skins, skin: save.skin });
    storeSave(save);
    menus.setContinue(false);
    sim.equip('buster');
    sim.arsenal.owned = ['buster'];
  },
});
setMode('title');

// Ultraguy's model for third person. ?model=simple in the address keeps the simple one.
if (new URLSearchParams(location.search).get('model') !== 'simple') {
  menus.setLoading(true);
  void loadModel(HERO_FILE).then((gltf) => {
    if (gltf) {
      hero.useModel(gltf);
      // His own studio light to reflect (a soft room, made once)
      const pmrem = new THREE.PMREMGenerator(renderer);
      const room = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      hero.setEnvironment(room);
      titleScene.useModel(gltf, room);
      pmrem.dispose();
    }
    heroGltf = gltf;
    if (gltf && sim.boss?.kind === 'mesh') meshBossMesh.useModel(gltf); // (the stage was up before he was)
    menus.setLoading(false);
  });
}

// Audio can only start after a click or tap: the first one on the menus starts the title music.
document.getElementById('menu')!.addEventListener('pointerdown', () => {
  sound.start();
  if (mode === 'title') sound.music('title');
});
addEventListener('keydown', () => {
  if (mode !== 'title') return;
  sound.start();
  sound.music('title');
});

// The crawl: a click or a key press shows it all, then begins
document.getElementById('crawl')!.addEventListener('pointerdown', () => dialogue.advance());
addEventListener('keydown', (e) => {
  if (mode === 'crawl' && !e.repeat && e.code !== 'Escape') dialogue.advance();
  if ((mode === 'missions' || mode === 'bench') && e.code === 'Escape') play();
});

input.onLockChange = (locked) => {
  if (!locked) pause(); // Esc released the lock
};
input.onPause = pause;

// --- What the simulation reports, shown ---
const SPARK = ['#fff7b0', '#ffd23f'];
const PINK = ['#ffd0f0', '#ff3b9a'];
const ZAP = ['#ffffff', '#fff27a', '#9fd8ff'];
const WATER = ['#ffffff', '#bff0ff', '#5fd0f0'];
let shake = 0;
/** The view's shake now, as far as OPTIONS lets it. */
const jolt = (k: number) => (shake > 0 ? shake * k * calm.shake : 0);
let hitStop = 0;
/** What a boss is drawn with. (Their meshes keep it to themselves.) */
function bossRoots(b: Boss): THREE.Object3D[] {
  const of = (m: unknown, ...keys: string[]) => keys.map((k) => k.split('.').reduce((o: unknown, q) => (o as Record<string, unknown>)?.[q], m)).filter((o): o is THREE.Object3D => o instanceof THREE.Object3D);
  switch (b.kind) {
    case 'vertex': return of(vertexMesh, 'root');
    case 'edge': return of(edgeMesh, 'root');
    case 'face': return of(faceMesh, 'root');
    case 'ray': return of(rayMesh, 'root');
    case 'normal': return of(normalMesh, 'root');
    case 'clip': return of(clipMesh, 'me.root');
    case 'mesh': return of(meshBossMesh, 'body', 'heartGem');
    case 'scale': return of(scaleMesh, 'root');
    case 'vantage': return of(penroseMesh, 'body', 'core', 'halo');
    case 'cull': return b.cull?.full?.stage === 'inside' ? of(cullMesh, 'lensRoom.root') : of(cullMesh, 'root', 'fullRoot');
    default: return [];
  }
}

/** A boss's end, seen and heard: things going inside it; the cut; and off it goes. */
function finaleCue(what: FinaleCue, at: Vec3): void {
  const b = sim.boss!, c = STYLE[b.kind]!.colours, big = STYLE[b.kind]!.far / 9;
  const near = () => ({ x: at.x + (Math.random() - 0.5) * 3 * big, y: at.y + (Math.random() - 0.5) * 3 * big, z: at.z + (Math.random() - 0.5) * 3 * big });
  switch (what) {
    case 'start':
      hitStop = Math.max(hitStop, 0.14);
      particles.burst(at, c, 40, 9 * big + 3, 0.12, 0.9, 1);
      sound.play('explode', { volume: 0.8, rate: 1.3 });
      sound.music(null);
      shake = Math.max(shake, 0.5);
      rumble(input.padDevice, 350, 0.9, 1);
      break;
    case 'crack': {
      if (b.kind === 'fog' || b.kind === 'depth' || b.kind === 'edge') break; // (EDGE: not a sound)
      const q = near(), t = b.t / FINALE[b.kind]!.breakAt;
      particles.burst(q, c, 12, 5 + 3 * big, 0.09, 0.5, b.kind === 'cull' ? 0 : 4);
      if (b.kind === 'vertex') sound.play('jump', { volume: 0.7, rate: 0.6 + t * 1.1 });
      else if (b.kind === 'clip' || b.kind === 'mesh') sound.play('glitch', { volume: 0.55, rate: 0.7 + t * 0.8 });
      else if (b.kind === 'vantage') sound.play('select', { volume: 0.8, rate: 0.6 + t });
      else if (b.kind === 'cull') sound.synth('clang', { volume: 0.4 + t * 0.3 });
      else sound.play('explode', { volume: 0.3 + t * 0.25, rate: 1.5 - t * 0.4 });
      shake = Math.max(shake, 0.12 + t * 0.22);
      rumble(input.padDevice, 70, 0.3 * t, 0.5 * t);
      break;
    }
    case 'cut':
      rayWhite = Math.max(rayWhite, 0.55);
      sound.play('whoosh', { volume: 1, rate: 1.9 });
      sound.synth('clang', { volume: 0.7 });
      hitStop = Math.max(hitStop, 0.22);
      break;
    case 'break':
      if (b.kind === 'depth') break; // (it's got its own)
      if (b.kind === 'fog') { sound.play('wind', { volume: 1, rate: 0.7 }); particles.burst(at, c, 60, 12, 0.14, 2.4, -1); break; }
      hitStop = Math.max(hitStop, 0.06);
      if (b.kind === 'edge') { sound.play('wind', { volume: 0.9, rate: 1.2 }); particles.burst(at, c, 50, 5, 0.08, 1.8, 0.5); break; }
      if (b.kind === 'face') sound.play('chargeShot', { volume: 0.9, rate: 0.7 });
      if (b.kind === 'mesh' || b.kind === 'vantage') sound.synth('whistle', { volume: 0.7 });
      if (b.kind === 'ray') rayWhite = Math.max(rayWhite, 0.7);
      if (b.kind === 'cull') { rayWhite = Math.max(rayWhite, 0.85); sound.play('crumble', { volume: 1, rate: 0.6 }); }
      // (FACE: in, first: it goes when it's all the way in)
      window.setTimeout(() => {
        if (!sim.finale && sim.boss?.mode !== 'dead') return;
        bossBlow(at, { power: 1.2, colour: c[0], ring: b.kind !== 'cull' });
        particles.burst(at, c, 70, 9 + 5 * big, 0.14, 1.6, b.kind === 'ray' || b.kind === 'cull' ? -1 : 3);
        airBursts.start(at, { colour: c[1], reach: 7 * big + 2, jet: false });
        sound.play('explode', { volume: 1, rate: 0.55 });
        sound.synth('erupt', { volume: 0.7 });
        shake = Math.max(shake, 0.8);
        rumble(input.padDevice, 700, 1, 1);
      }, b.kind === 'face' ? 640 : 0);
      break;
    case 'name':
      if (b.kind === 'cull') hud.say('SEEN', 3);
      else hud.say(`${BOSS_DEFS[b.kind].name} DEFEATED`, 2.6);
      break;
  }
}
/** Sparks off the floor while he slides: this many a second (and the part of the next one due). */
const SLIDE_SPARKS = 70;
/** The Clip Dash's rings, upright across his path where he left: no jet. */
const CLIP_DASH_BURST = { reach: 1.9, jet: false };
/** And the view, thrown wider by this many degrees as he goes, easing back. */
const CLIP_DASH_FOV = 12;
/** Which note the next point you light plays (they go up). */
let webNote = 0;
/** What MESH does, seen and heard. */
function meshCue(what: MeshCue, at: { x: number; y: number; z: number }, ear: THREE.Vector3): void {
  const near = Math.max(0, 1 - Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z) / 45), m = sim.boss!.mesh!, tint = MESH_COLOURS[m.form];
  const once = (id: string) => { if (chapter === 'mission8' && !said.has(`mesh-${id}`)) { said.add(`mesh-${id}`); dialogue.radio(MISSION8[id], true); } };
  const boom = (colours: string[], n: number, k: number) => { particles.burst({ ...at, y: at.y + 0.3 }, colours, n, 11, 0.13, 0.8, 6); shake = Math.max(shake, k * (0.4 + near)); };
  const from = { at, listener: ear, reach: 45 };
  switch (what) {
    case 'mark': sound.synth('whistle', { volume: 0.7, rate: 0.4, ...from }); rumble(input.padDevice, 300, 0.4, 0.8); once('under'); break;
    case 'up': boom(['#ff3b5a', '#ffffff', '#7f93ff', tint], 60, 0.4); sound.play('explode', { volume: 0.9, rate: 0.7, ...from }); break;
    case 'shape': boom([tint, '#ffffff'], 26, 0.12); sound.play('glitch', { volume: 0.8, rate: 0.7 + Math.random() * 0.5 }); break;
    case 'thorns': sound.play('whoosh', { volume: 0.8, rate: 1.1, ...from }); once('vertex'); break;
    case 'land': bossBlow(at, { power: m.act === 2 ? 1 : 0.8, colour: '#ff5a1f', ring: false }); sound.play('punch', { volume: 1, rate: m.act === 2 ? 0.35 : 0.6, ...from }); break;
    case 'line': sound.play('chargeShot', { volume: 0.7, rate: 1.4, ...from }); once('edge'); break;
    case 'lunge': sound.play('whoosh', { volume: 1, rate: 0.7, ...from }); break;
    case 'look': sound.synth('whistle', { volume: 0.5, rate: 0.9, ...from }); once('ray'); break;
    case 'shot': sound.play('zap', { volume: 0.7, rate: 0.9, ...from }); break;
    case 'stuck': sound.play('glitch', { volume: 0.5, rate: 1.4, ...from }); break;
    case 'under': sound.play('door', { volume: 0.7, rate: 0.6, ...from }); break;
    case 'drain':
      sound.play('crumble', { volume: 1, rate: 0.4 });
      sound.synth('bay', { volume: 0.8, rate: 0.4, ...from });
      hud.note('THE PLUGHOLE', 'run up out of it · shoot the heart', 2.6, '#ff5a7a');
      once('drain');
      break;
    case 'maw': boom(['#ff3b5a', '#ffffff'], 50, 0.6); sound.play('punch', { volume: 1, rate: 0.5 }); break;
    case 'gather':
      sound.play('crumble', { volume: 1, rate: 0.35 });
      sound.play('whoosh', { volume: 1, rate: 0.3 });
      shake = Math.max(shake, 0.5);
      hitStop = WEAK_HIT_STOP;
      dialogue.radio(MISSION8.gather, true);
      break;
    case 'stands':
      sound.synth('bay', { volume: 1, rate: 0.3, ...from });
      shake = Math.max(shake, 0.6);
      rumble(input.padDevice, 900, 0.9, 0.7);
      hud.note('MESH IS YOU', 'your buster · your boots · your blade', 4, '#9fb0ff');
      break;
    case 'step': sound.play('punch', { volume: 0.5 + near * 0.4, rate: 0.3, ...from }); shake = Math.max(shake, 0.12 * near); break;
    case 'aim': sound.play('chargeShot', { volume: 0.9, rate: 0.45, ...from }); once('buster'); break;
    case 'beam': sound.play('explode', { volume: 1, rate: 0.8 }); sound.play('zap', { volume: 1, rate: 0.4 }); shake = Math.max(shake, 0.45); break;
    case 'crouch': sound.play('door', { volume: 0.9, rate: 0.4, ...from }); once('boots'); break;
    case 'raise': sound.synth('whistle', { volume: 0.7, rate: 0.6, ...from }); once('blade'); break;
    case 'sweep': sound.play('whoosh', { volume: 1, rate: 0.45 }); break;
    case 'tired': sound.play('land', { volume: 0.8, rate: 0.5, ...from }); once('tired'); break;
    case 'net':
      boom(['#8fa6ff', '#ffffff', '#ffb02e'], 90, 0.5);
      sound.play('crumble', { volume: 1, rate: 0.6 });
      sound.play('glitch', { volume: 1, rate: 0.4 });
      hitStop = WEAK_HIT_STOP;
      dialogue.radio(MISSION8.net, true);
      break;
    case 'closed': hud.note('THE LOOSE END', 'Ray Line it · pull', 3.4, '#ffc24a'); break;
    case 'pull': {
      boom(['#ffc24a', '#ffffff', '#8fa6ff'], 70, 0.6);
      sound.play('weakHit');
      sound.play('whoosh', { volume: 1, rate: 1.2 });
      hitStop = WEAK_HIT_STOP;
      hud.say(m.pulls >= 2 ? 'ONCE MORE!' : 'PULL!', 1.6);
      if (m.pulls >= 2) once('last');
      break;
    }
    case 'needle': sound.synth('whistle', { volume: 0.3, rate: 1.6, ...from }); break;
    case 'stitch': sound.play('punchBlock', { volume: 0.7, rate: 1.4, ...from }); particles.burst({ ...at, y: at.y + 0.1 }, ['#dfe6ff', '#ff3b4a'], 12, 6, 0.08, 0.4, 6); shake = Math.max(shake, 0.12 * near); break;
  }
}

let dashKick = 0;
/**
 * A boss's heavy blows (slams, landings, bursts, strikes), and how hard each lands (1: the heaviest) in the boss's
 * colour. On top of each one's own effects: see bossBlow.
 */
const BOSS_BLOWS: Partial<Record<SimEvent['type'], { power: number; colour: string; ring?: boolean }>> = {
  // (VERTEX's shockwave is its own ring, and the only one: its ordinary hops land with none, so a ring always means jump)
  vertexWave: { power: 0.8, colour: '#ff5a1f', ring: false },
  edgeSlam: { power: 1, colour: '#ff5a6a' }, edgeLunge: { power: 0.6, colour: '#ff5a6a' }, edgeSlash: { power: 0.45, colour: '#ff5a6a' },
  faceBurst: { power: 1, colour: '#5fe0ff' },
   depthBurst: { power: 1, colour: '#5fb4ff' }, depthColumn: { power: 0.7, colour: '#5fb4ff' },
  scaleSlam: { power: 1, colour: '#ffd23f' },
  echoStrike: { power: 0.8, colour: '#ffffff' }, floorCracked: { power: 1, colour: '#ffffff' },
};
/** How far off a boss's blow is still felt (m, at full power), and the freeze when one lands right by you (s). */
const BLOW = { range: 20, stop: 0.05 };

/** A boss's blow lands at `at`: a shockwave ring out flat over the floor in its colour, dust thrown up, a deep boom
 *  and a thump; close by (more, the closer and heavier), the view jolted and kicked wide, a rumble, and right by you
 *  a beat of freeze. */
function bossBlow(at: Vec3, b: { power: number; colour: string; ring?: boolean }): void {
  const floor = floorUnder(at.x, at.y + 0.5, at.z) ?? at.y;
  const ground = { x: at.x, y: floor + 0.06, z: at.z };
  if (b.ring !== false) airBursts.start(ground, { colour: b.colour, reach: 3 + 4 * b.power, jet: false });
  particles.burst(ground, ['#c9d2dc', '#9aa6b4', b.colour], Math.round(10 + 16 * b.power), 5 + 4 * b.power, 0.08, 0.5, 6);
  const c = sim.chest();
  const near = Math.max(0, 1 - Math.hypot(c.x - at.x, c.y - at.y, c.z - at.z) / (BLOW.range * (0.5 + 0.5 * b.power)));
  sound.play('explode', { volume: 0.25 + 0.3 * b.power, rate: 0.55, at, listener: camera.position });
  if (near <= 0) return;
  sound.play('land', { volume: 0.5 * b.power * near, rate: 0.5 });
  shake = Math.max(shake, 0.35 * b.power * near);
  dashKick = Math.max(dashKick, 4 * b.power * near);
  rumble(input.padDevice, Math.round(120 + 220 * b.power * near), 0.8 * b.power * near, 0.6 * b.power * near);
  if (near > 0.75 && b.power >= 0.9) hitStop = Math.max(hitStop, BLOW.stop);
}
/** Getting hit: a hit this big (damage) or more gets the most of it; the freeze (s) and how hard he's thrown back
 *  (the hurt clip's weight) for a small one. */
const HURT_FEEL = { big: 4, stop: 0.06, flinch: 1.4 };
/** An enemy going up: its shockwave ring's reach (m), how many embers, how loud the boom, how hard its parts are
 *  thrown away from you (m/s); a big or critical kill's, and how far it kicks the view out (degrees). */
const KILL_BLAST = { plain: { ring: 1.6, embers: 10, boom: 0.3, throw: 4 }, big: { ring: 2.6, embers: 20, boom: 0.55, throw: 7 }, fov: 3 };
/** Hitting a boss: what counts as a heavy hit (damage: a charged shot's, a cut's), the instant it stops things for
 *  (s); a weakness hit's ring (m) and how far it kicks the view out (degrees). */
const BOSS_HIT = { heavy: 2, heavyStop: 0.04, weakRing: 2.2, weakFov: 5 };
/** Into OVERDRIVE: everything stops this long (s), its shockwave reaches this far (m), the view's thrown this
 *  much wider (degrees). */
const OD_BURST = { stop: 0.14, reach: 6, fov: 14 };
/** The Aegis Shell breaking: a hitch in time this long (s). */
const SHELL_BREAK_STOP = 0.06;
/** The Ray Line biting: its ring's reach (m), the view widened as it pulls you (degrees), the hitch as it yanks a
 *  machine (s). */
const LINE_BITE = { reach: 1.5, fov: 8, yankStop: 0.05 };
/** The sword dash's ring of light round him: the blade's red, wide, no jet. */
const SWORD_DASH_BURST = { colour: '#ff5a6a', reach: 3, jet: false };
let slideSparks = 0;
/** The blade biting: a freeze this long (s), so a cut lands with weight. */
const BLADE_HIT_STOP = 0.045;
let killStopWait = 0;
/** OVERDRIVE's lines: said once a session (the first time it's ready, the first time it's on). */
const odSaid = new Set<string>();

/** OVERDRIVE's key, as the player knows it (the pad's button with a pad; nothing on a phone: it's a button there). */
function ultraKey(): string {
  if (input.padActive) return settings.pad.ultra[0] ? padName(settings.pad.ultra[0], padKindOf(input.padDevice?.id)) : '';
  return keysFor(settings.keys, 'ultra').split(' / ')[0];
}

/** A kill's freeze-frame, kick and rumble. */
function killFeel(big: boolean): void {
  if (killStopWait <= 0) {
    hitStop = Math.max(hitStop, sim.walker ? KILL_STOP.walker : big ? KILL_STOP.big : KILL_STOP.plain);
    killStopWait = KILL_STOP.gap;
  }
  shake = Math.max(shake, big ? 0.12 : 0.06);
  rumble(input.padDevice, big ? 140 : 90, big ? 0.6 : 0.4, big ? 0.5 : 0.3);
}

/** The first time one of CULL's newer machines notices you, Rivet says how to beat it (once a save). */
function machineTips(): void {
  if (!chapter || dialogue.talking) return;
  const c = sim.chest();
  for (const e of sim.enemies) {
    if (!e.alive || !e.aware || !MACHINES[e.kind] || save.met.includes(`machine:${e.kind}`)) continue;
    if (Math.hypot(e.pos.x - c.x, e.pos.z - c.z) > 24) continue;
    save.met.push(`machine:${e.kind}`);
    storeSave(save);
    dialogue.radio(MACHINES[e.kind]!);
    return;
  }
}

/** What each machine was doing last frame, for its sounds (a warden's bash, a burrower coming up...). */
const machineWas = new WeakMap<object, { state?: string; telegraph: number; dig: number }>();
const bombsHeard = new WeakSet<object>();

/** The stages' own machines (src/game/kin.ts): what each does, heard, and a bit of it seen. */
function kinCue(ev: { kind: string; what: string; at: Vec3 }): void {
  const at = ev.at, o = { at, listener: camera.position };
  const puff = (c: string[], n: number, v = 4, size = 0.07) => particles.burst({ x: at.x, y: at.y - 0.4, z: at.z }, c, n, v, size, 0.5, 8);
  switch (`${ev.kind} ${ev.what}`) {
    case 'jack wind': sound.play('ready', { volume: 0.5, rate: 1.7, ...o }); break;
    case 'jack pop': sound.synth('pop', { volume: 1, ...o }); sound.play('jump', { volume: 0.7, rate: 0.7, ...o }); particles.burst({ x: at.x, y: at.y + 0.5, z: at.z }, ['#ffcf3a', '#2a5ac8', '#d8364a', '#ffffff'], 16, 6, 0.08, 0.7, 9); break;
    case 'jack shut': sound.play('door', { volume: 0.4, rate: 2, ...o }); break;
    case 'jack hop': case 'thumper drop': sound.play('whoosh', { volume: ev.what === 'drop' ? 0.8 : 0.2, rate: ev.what === 'drop' ? 0.6 : 1.4, ...o }); break;
    case 'ripsaw wind': sound.play('chargeShot', { volume: 0.55, rate: 1.5, ...o }); break;
    case 'ripsaw cut': sound.play('zap', { volume: 0.6, rate: 0.5, ...o }); puff(['#ffb040', '#ffffff', '#ff7a20'], 16, 7, 0.05); break;
    case 'ripsaw clang': case 'ripsaw jam': sound.synth('clang', { volume: 0.7, ...o }); puff(['#ffb040', '#ffffff'], 14, 6, 0.05); break;
    case 'puffer wind': sound.play('bubble', { volume: 0.8, rate: 0.6, ...o }); break;
    case 'puffer burst': sound.synth('pop', { volume: 1, ...o }); particles.burst(at, ['#ffffff', '#bfe8ff', '#e8a23a'], 18, 5, 0.08, 0.6, 1); break;
    case 'moth wind': case 'crane wind': sound.play('select', { volume: 0.5, rate: ev.kind === 'moth' ? 2 : 1.3, ...o }); break;
    case 'moth dive': case 'crane dart': case 'needle sew': case 'moon throw': sound.play('whoosh', { volume: 0.7, rate: ev.kind === 'needle' ? 1.7 : 1.2, ...o }); break;
    case 'crane stick': sound.play('punchBlock', { volume: 0.5, rate: 1.6, ...o }); puff(['#ffffff', '#f0a8c0'], 8, 3); break;
    case 'wisp out': case 'wisp lit': sound.play('select', { volume: 0.35, rate: ev.what === 'lit' ? 0.7 : 0.45, ...o }); particles.burst(at, ['#4affb0', '#a8ffdc'], 12, 2, 0.06, 0.6, -1); break;
    case 'wisp wind': case 'needle wind': case 'moon wind': sound.play('chargeShot', { volume: 0.4, rate: 1.3, ...o }); break;
    case 'thumper wind': case 'tank wind': sound.play('ready', { volume: 0.6, rate: ev.kind === 'tank' ? 1.3 : 0.5, ...o }); break;
    case 'thumper slam': bossBlow(at, { power: 0.45, colour: '#b080ff' }); puff(['#6a6478', '#9a94a8', '#e0b040'], 18, 6, 0.1); break;
    case 'hatch wind': if (!said.has('hatch')) { said.add('hatch'); dialogue.radio(DEPTHWORKS.hatch); } sound.play('ready', { volume: 0.5, rate: 0.8, ...o }); sound.play('glitch', { volume: 0.3, rate: 0.6, ...o }); break;
    case 'hatch punch': sound.synth('pop', { volume: 0.8, ...o }); sound.play('whoosh', { volume: 0.9, rate: 0.8, ...o }); break;
    case 'hatch caught': sound.synth('clang', { volume: 0.6, ...o }); break;
    case 'hatch shut': sound.play('door', { volume: 0.4, rate: 1.7, ...o }); break;
    case 'stutter mark': sound.play('glitch', { volume: 0.35, rate: 1.4, ...o }); break;
    case 'stutter snap': sound.play('glitch', { volume: 0.7, rate: 0.8, ...o }); particles.burst(at, ['#30ffd0', '#ff40c0'], 12, 5, 0.09, 0.35, 0); break;
    case 'strider wind': if (!said.has('strider')) { said.add('strider'); dialogue.radio(WALKER.strider); } sound.play('ready', { volume: 0.9, rate: 0.7, ...o }); break;
    case 'strider dodge': case 'strider blade': sound.play('whoosh', { volume: 0.9, rate: ev.what === 'blade' ? 0.6 : 0.95, ...o }); puff(['#ff8a50', '#ffffff', '#d8c8a8'], 14, 5, 0.14); if (ev.what === 'blade') sound.play('zap', { volume: 0.6, rate: 0.6, ...o }); break;
    case 'strider leap': sound.play('jump', { volume: 0.8, rate: 0.5, ...o }); break;
    case 'strider missiles': sound.play('chargeShot', { volume: 0.7, rate: 1.5, ...o }); sound.play('whoosh', { volume: 0.8, rate: 1.4, ...o }); break;
    case 'strider vent': sound.play('whoosh', { volume: 0.7, rate: 2.1, ...o }); sound.play('door', { volume: 0.5, rate: 0.7, ...o }); particles.burst({ x: at.x, y: at.y + 1.2, z: at.z }, ['#ffffff', '#d8dce4', '#ff9a50'], 22, 4, 0.22, 0.9, -2); break;
    case 'tank fire': sound.play('explode', { volume: 0.35, rate: 1.9, ...o }); particles.burst({ x: at.x, y: at.y + 0.8, z: at.z }, ['#ffffff', '#c8c8c8', '#ffcf3a'], 10, 3, 0.1, 0.5, -1); break;
    case 'needle tight': sound.play('zap', { volume: 0.4, rate: 1.8, ...o }); break;
    case 'moon plates': sound.synth('clang', { volume: 0.4, ...o }); break;
  }
}

/** The newer machines' sounds, from what they're doing (src/audio.ts synth). */
function machineSounds(): void {
  if (!playing) return;
  const ear = camera.position;
  for (const e of sim.enemies) {
    if (!e.alive || (e.kind !== 'warden' && e.kind !== 'bomber' && e.kind !== 'burrower')) continue;
    const was = machineWas.get(e) ?? { state: e.state, telegraph: 0, dig: 0 };
    const at = e.pos;
    if (e.kind === 'warden' && e.state === 'bash' && was.state !== 'bash') sound.synth('bash', { volume: 0.8, at, listener: ear });
    if (e.kind === 'bomber' && e.telegraph > 0 && was.telegraph <= 0) sound.synth('bay', { volume: 0.7, at, listener: ear, reach: 12 });
    if (e.kind === 'burrower') {
      if (e.state === 'rise' && was.state !== 'rise') sound.synth('rumble', { volume: 1, at, listener: ear, reach: 10 });
      if (e.state === 'up' && was.state !== 'up') {
        sound.synth('erupt', { volume: 0.9, at, listener: ear });
        particles.burst({ x: at.x, y: at.y - 0.3, z: at.z }, ['#5c4a38', '#7a7068', '#3a2e22'], 22, 6, 0.12, 0.7, 14);
      }
      // Digging: a rumble now and then, under the floor
      const digging = e.state === 'under' && Math.hypot(e.vel.x, e.vel.z) > 0.1;
      was.dig = digging ? was.dig - 1 / 60 : 0;
      if (digging && was.dig <= 0) {
        was.dig = 0.65;
        sound.synth('rumble', { volume: 0.45, at, listener: ear, reach: 7 });
      }
    }
    was.state = e.state;
    was.telegraph = e.telegraph;
    machineWas.set(e, was);
  }
  for (const s of sim.enemyShots) {
    if (s.look !== 'bomb' || bombsHeard.has(s)) continue;
    bombsHeard.add(s);
    sound.synth('whistle', { volume: 0.8, at: s.pos, listener: ear, reach: 14 });
  }
}

function present(): void {
  machineTips();
  machineSounds();
  const events = sim.drain();
  const gotWeapon = events.some((e) => e.type === 'weaponGot' || e.type === 'toolGot');
  const chargeShot = events.find((e) => e.type === 'chargeShot') as { level: number } | undefined;
  const charged = !!chargeShot;
  const ear = camera.position;
  for (const ev of events) {
    const blow = BOSS_BLOWS[ev.type];
    if (blow && 'at' in ev && ev.at) bossBlow(ev.at, blow);
    switch (ev.type) {
      case 'fire':
        if (sim.walker && !events.some((e) => e.type === 'chargeShot')) {
          walkerModel.fired();
          cockpit.fired();
        }
        arm.fire(chargeShot?.level ?? 0);
        if (!charged) hero.fire();
        if (!charged && sim.arsenal.equipped === 'buster') {
          const od = sim.overdrive > 0;
          sound.play('shoot', { volume: od ? 0.4 : 0.32, rate: od ? 1.55 + Math.random() * 0.1 : 1.15 + Math.random() * 0.15 + sim.heat * 0.2 });
          // Each bolt: a spit of sparks off the muzzle, a tick in the hands, a nudge of the view (in overdrive,
          // heavier)
          particles.burst(sim.muzzle(), ['#fff6a0', '#ffffff', '#ffd23f'], 4, 3, 0.035, 0.12, 0);
          rumble(input.padDevice, 40, od ? 0.25 : 0.06, od ? 0.45 : 0.2 + sim.heat * 0.2);
          shake = Math.max(shake, od ? 0.04 : 0.02);
        }
        if (sim.arsenal.equipped === 'bubble') sound.play('bubble', { volume: 0.6 });
        break;
      case 'chargeShot':
        if (ev.level === 2) rumble(input.padDevice, 120, 0.5, 0.3);
        if (sim.walker && ev.level === 2) walkerModel.cannonFired();
        hero.fire(ev.level);
        sound.play('chargeShot', { volume: ev.level === 2 ? 1 : 0.7, rate: ev.level === 2 ? 0.9 : 1.15 });
        // A blast off the muzzle (a full charge: a bigger one, a boom under it and the view knocked)
        particles.burst(sim.muzzle(), ev.level === 2 ? ['#ffffff', '#7fffd4', '#ffd23f', '#5fb4ff'] : ['#ffffff', '#5fb4ff', '#9fd8ff'], ev.level === 2 ? 22 : 12, ev.level === 2 ? 7 : 5, 0.06, 0.3, 0);
        sound.play('punch', { volume: ev.level === 2 ? 0.55 : 0.35, rate: 0.6 });
        if (ev.level === 2) sound.play('explode', { volume: 0.35, rate: 1.5 });
        if (ev.level !== 2) rumble(input.padDevice, 80, 0.3, 0.3);
        shake = Math.max(shake, ev.level === 2 ? 0.2 : 0.07);
        break;
      case 'overheat':
        // Too hot: a hiss and a clunk; it vents
        sound.play('glitch', { volume: 0.5, rate: 0.6 });
        sound.play('punchBlock', { volume: 0.5, rate: 0.7 });
        particles.burst(sim.muzzle(), ['#ff6a1a', '#ffffff', '#888888'], 10, 2, 0.05, 0.5, -2);
        break;
      case 'vented': sound.play('select', { volume: 0.3, rate: 1.4 }); break;
      case 'ultraReady':
        sound.play('ready', { volume: 0.6, rate: 0.9 });
        sound.play('chargeShot', { volume: 0.35, rate: 1.6 });
        rumble(input.padDevice, 120, 0.2, 0.7);
        hud.note('OVERDRIVE READY', ultraKey() ? `press ${ultraKey()}` : 'the ULTRA button', 2.2, '#ff4a3a');
        if (!odSaid.has('ready')) {
          odSaid.add('ready');
          dialogue.radio(OVERDRIVE_LINES.ready);
        }
        break;
      case 'overdrive':
        // Into overdrive: a roar, a kick, the screen goes red at the edges
        sound.play('chargeShot', { volume: 1, rate: 0.6 });
        sound.play('zap', { volume: 0.7, rate: 0.8 });
        sound.play('explode', { volume: 0.4, rate: 1.6 });
        // ...and it bursts out of him: everything stops for a beat; a flash, the rim slamming in; he drops into a
        // braced crouch, fist thrown down; a red shockwave tears out flat round his boots and a gold one round
        // his chest, a pillar of light down through him; sparks every way; a boom under the roar; the view
        // thrown wide and settling; a long hard rumble
        {
          const c = sim.chest(), p = sim.player.pos;
          hitStop = Math.max(hitStop, OD_BURST.stop);
          feel.overdriveBurst();
          hero.land(14);
          airBursts.start({ x: p.x, y: p.y + 0.08, z: p.z }, { colour: '#ff4a3a', reach: OD_BURST.reach, jet: false });
          airBursts.start(c, { colour: '#ffd23f', reach: OD_BURST.reach * 0.55, jet: true });
          particles.burst(c, ['#ff4a3a', '#ffd23f', '#ffffff'], 60, 11, 0.1, 0.6, 0);
          particles.burst({ x: p.x, y: p.y + 0.1, z: p.z }, ['#ff4a3a', '#ff9a3a', '#c9d2dc'], 24, 6, 0.08, 0.5, 4);
          sound.play('land', { volume: 0.7, rate: 0.6 });
          sound.play('punch', { volume: 0.6, rate: 0.5 });
          dashKick = Math.max(dashKick, OD_BURST.fov);
          speedLines.burst(1);
        }
        shake = Math.max(shake, 0.38);
        rumble(input.padDevice, 600, 1, 1);
        arm.land(14);
        hud.say('OVERDRIVE!', 1.2);
        if (!odSaid.has('first')) {
          odSaid.add('first');
          dialogue.radio(OVERDRIVE_LINES.first, true);
        }
        break;
      case 'locked':
        feel.setLock(ev.at, true);
        sound.play('select', { volume: 0.55, rate: 2.2 });
        sound.play('zap', { volume: 0.25, rate: 2.4 });
        rumble(input.padDevice, 60, 0.15, 0.6);
        break;
      case 'overdriveEnd':
        feel.setLock(null);
        sound.play('glitch', { volume: 0.35, rate: 1.2 });
        sound.play('select', { volume: 0.3, rate: 0.9 });
        rumble(input.padDevice, 120, 0.3, 0.2);
        break;
      case 'blastReady': sound.play('ready', { volume: 0.35, rate: 1.3 }); break;
      case 'blastWait': sound.play('punchBlock', { volume: 0.25, rate: 1.6 }); break;
      case 'jump': {
        // A leap: the floor kicks up under him (dust out round his boots) and a thump under the whoosh
        const at = sim.player.pos;
        particles.burst({ x: at.x, y: at.y + 0.05, z: at.z }, ['#c9d2dc', '#9aa6b4', '#ffffff'], 12, 3.2, 0.05, 0.3, 6);
        sound.play('jump', { volume: 0.4 });
        sound.play('land', { volume: 0.22, rate: 1.4 });
        rumble(input.padDevice, 40, 0.15, 0.1);
        break;
      }
      case 'airJump':
        hero.airJump();
        // He kicks off the air: a ring of lime light bursts out under his boots, a jet of it fires down, a
        // spray of sparks; a sharp whoosh over a deep thump, the view jolts, a rumble
        airBursts.start(ev.at);
        particles.burst(ev.at, ['#b8ff3a', '#ffffff', '#e8ffb0'], 20, 5, 0.06, 0.35, -1);
        sound.play('jump', { volume: 0.45, rate: 1.35 });
        sound.play('land', { volume: 0.3, rate: 0.75 });
        shake = Math.max(shake, 0.06);
        rumble(input.padDevice, 70, 0.25, 0.35);
        break;
      case 'land': {
        hero.land(ev.speed);
        if (ev.speed > 6) {
          arm.land(ev.speed);
          // The floor takes it: dust out round his boots, a thud (deeper the harder), the view jolts, a rumble;
          // down from a long drop, a heavier one, and a ring of dust
          const k = Math.min(1, (ev.speed - 6) / 12);
          const at = sim.player.pos;
          particles.burst({ x: at.x, y: at.y + 0.05, z: at.z }, ['#c9d2dc', '#9aa6b4', '#ffffff'], 8 + Math.round(k * 14), 2.5 + k * 3, 0.05 + k * 0.03, 0.3 + k * 0.15, 6);
          sound.play('land', { volume: Math.min(0.75, 0.3 + k * 0.45), rate: 1 - k * 0.25 });
          if (k > 0.5) sound.play('punchBlock', { volume: 0.25 * k, rate: 0.55 });
          shake = Math.max(shake, 0.03 + k * 0.12);
          rumble(input.padDevice, 60 + Math.round(k * 90), 0.2 + k * 0.4, 0.15 + k * 0.3);
        }
        break;
      }
      case 'slide': {
        // He drops into it: a burst of dust off the floor, a thump as he hits his hip under the whoosh, the view
        // jolts, the speed lines kick, a rumble (sparks fly off the floor behind him while it lasts: below)
        const at = sim.player.pos;
        particles.burst({ x: at.x, y: at.y + 0.05, z: at.z }, ['#c9d2dc', '#9aa6b4', '#ffffff'], 12, 3, 0.05, 0.3, 6);
        sound.play('whoosh', { volume: 0.6, rate: 1.1 });
        sound.play('land', { volume: 0.3, rate: 1.25 });
        shake = Math.max(shake, 0.05);
        speedLines.burst(0.6);
        rumble(input.padDevice, 120, 0.35, 0.2);
        break;
      }
      case 'shotWall': particles.burst(ev.at, SPARK, 5, 4, 0.05, 0.25, 6); break;
      case 'enemyHit':
        particles.burst(ev.at, ev.crit ? ['#ffd23f', '#ffffff', '#f28c28'] : ['#ffffff', '#fff7b0'], ev.crit ? 10 : 6, ev.crit ? 7 : 5, 0.06, 0.2, 4);
        sound.play('hit', { volume: 0.5, at: ev.at, listener: ear });
        if (ev.dmg !== undefined) {
          feel.hit(ev.crit ? 'crit' : 'hit');
          if (settings.damageNumbers) feel.number(ev.at, ev.dmg, !!ev.crit, ev.key, sim.overdrive > 0);
          if (ev.crit) {
            // A CRIT: a bright ding over the hit, and a buzz
            sound.play('weakHit', { volume: 0.28, rate: 1.7 + Math.random() * 0.1 });
            rumble(input.padDevice, 50, 0.1, 0.45);
          } else rumble(input.padDevice, 30, 0.04, 0.2);
        }
        break;
      case 'enemyKilled':
        // The kill: a red X, a thump and a ding, a freeze-frame
        feel.hit('kill');
        sound.play('punch', { volume: 0.45, rate: 1.35 + Math.random() * 0.1 });
        sound.play('select', { volume: 0.35, rate: ev.crit ? 2 : 1.7 });
        killFeel(!!ev.crit || !!ev.big);
        particles.burst(ev.at, DEBRIS[ev.kind] ?? ['#4caf50', '#2e7d32', '#9aa3ad', '#ffffff'], 16, 9, 0.1, 0.6);
        {
          // It goes up: a fireball's flash, a shockwave ring out flat from it, embers rising, a boom under the
          // crack; its parts thrown away from you (a big or critical kill: all of it bigger, the view kicked)
          const big = !!ev.crit || !!ev.big;
          const K = big ? KILL_BLAST.big : KILL_BLAST.plain;
          const c = sim.chest();
          const away = { x: ev.at.x - c.x, z: ev.at.z - c.z };
          const l = Math.hypot(away.x, away.z) || 1;
          impacts.spawn(ev.at, '#ffb040');
          if (big) impacts.spawn(ev.at, '#ffffff');
          airBursts.start(ev.at, { colour: '#ff8a3a', reach: K.ring, jet: false });
          particles.burst(ev.at, ['#ffd23f', '#ff8a3a', '#ff4a1a'], K.embers, 4, 0.05, 0.9, -3);
          sound.play('explode', { volume: K.boom, rate: 1.5 + Math.random() * 0.3, at: ev.at, listener: ear });
          if (big) dashKick = Math.max(dashKick, KILL_BLAST.fov);
          // It breaks into its own parts
          enemyMeshes.shatter(ev.at, ev.kind, debris, floorUnder(ev.at.x, ev.at.y, ev.at.z), { x: (away.x / l) * K.throw, y: K.throw * 0.3, z: (away.z / l) * K.throw });
        }
        sound.play('enemyDie', { volume: 0.8, at: ev.at, listener: ear });
        // A heavy coming down: a boss's blow
        if (ev.kind === 'heavy') bossBlow(ev.at, { power: 0.9, colour: '#ff6a1f' });
        if (ev.kind === 'eye') bossBlow(ev.at, { power: 1, colour: '#ff5a1f' });
        break;
      case 'enemyFire':
        particles.burst(ev.at, PINK, 4, 2, 0.05, 0.2, 0);
        sound.play('enemyShot', { volume: 0.6, at: ev.at, listener: ear });
        break;
      case 'enemyShotWall': {
        const colour = SHOT_COLOURS[ev.look ?? 'pellet'] ?? '#ff3c9a';
        particles.burst(ev.at, [colour, '#ffffff'], 7, 4, 0.05, 0.25, 8);
        impacts.spawn(ev.at, colour, ev.dir);
        break;
      }
      case 'hurt': {
        // Hit: everything stops for an instant, he's thrown back hard, sparks and a flash off him, a deep punch
        // under the hurt sound, the view and the gauge jolted, a red crescent showing where it came from, a hard
        // rumble (all of it more for a bigger hit)
        const k = Math.min(1, ev.amount / HURT_FEEL.big);
        const c = sim.chest(), p = sim.player;
        rumble(input.padDevice, 200 + 150 * k, 0.8, 0.5 + 0.4 * k);
        hero.hurt(HURT_FEEL.flinch + k * 0.4);
        hud.flashHurt();
        hud.hitFrom(ev.from ? hitAngle(p.yaw, p.pos, ev.from) : null);
        hitStop = Math.max(hitStop, HURT_FEEL.stop + k * 0.04);
        shake = Math.max(shake, 0.18 + 0.12 * k);
        particles.burst(c, ['#ff3a2a', '#ffffff', '#ffb040'], 14 + Math.round(10 * k), 6, 0.07, 0.3, 4);
        impacts.spawn(c, '#ff3a2a');
        sound.play('hurt', { volume: 0.75 });
        sound.play('punch', { volume: 0.5 + 0.2 * k, rate: 0.55 });
        break;
      }
      case 'pit': hud.say('FELL!', 1); break;
      case 'spiked':
        hud.say('SPIKES!', 1);
        hud.flashHurt();
        particles.burst(ev.at, ['#ffffff', '#c8d0d8', '#ff5a5a'], 14, 5, 0.06, 0.4, 0);
        sound.play('hurt', { volume: 0.8, rate: 0.9 });
        break;
      case 'died':
        rumble(input.padDevice, 450, 1, 1);
        hud.say('DOWN!', DEATH_TIME);
        particles.burst(ev.at, ['#ffc070', '#f28c28', '#ffffff'], 40, 6, 0.15, 1.4, 0); // him, in pieces
        sound.music(null);
        sound.play('die');
        break;
      case 'respawned':
        enemyMeshes.build(sim.enemies);
        hud.say('READY', 1.2);
        if (chapter !== 'prologue' || !sim.culled.size) sound.music(stage.music); // the Prologue's music went with the street
        sound.play('ready', { volume: 0.6 });
        // Mission 2: caught by the sweep (or anything else on the way): the clock's started again
        if (chapter === 'mission2' && sim.sweep?.on && !sim.sweep.held && !said.has('sweepLost')) {
          said.add('sweepLost');
          dialogue.radio(MISSION2.lost, true);
        }
        break;
      case 'pickup': {
        const colors = ev.kind === 'weapon' ? ['#3aa0ff', '#ffffff'] : ev.big ? ['#ffd23f', '#ffffff'] : ['#ff3b3b', '#ffffff'];
        particles.burst(ev.at, colors, 10, 3, 0.05, 0.4, -2);
        sound.play('pickup', { volume: 0.6 });
        break;
      }
      case 'checkpoint':
        hud.say('CHECKPOINT', 1.2);
        sound.play('checkpoint', { volume: 0.6 });
        break;
      case 'cleared': if (!chapter) hud.say('ALL ENEMIES DOWN!', 3); break;
      case 'doorLocked': hud.say('SEALED IN', 1.5); break;
      case 'stageClear':
        if (chapter === 'depthworks') {
          // Nothing to take from DEPTH but the focus: the Ultra Gun works again (Rivet fits it at home)
          if (!save.done.includes('depthworks')) save.done.push('depthworks');
          save.chapter = 'hub';
          storeSave(save);
          dialogue.radio(DEPTHWORKS.won);
        }
        if (chapter === 'mission5') {
          // Nothing to take from FOG: Pip back is the prize
          if (!save.done.includes('mission5')) save.done.push('mission5');
          save.chapter = 'hub';
          storeSave(save);
          dialogue.radio(MISSION5.won);
        }
        if (chapter === 'mission8') {
          // Nothing to take from MESH: the mission's done, and the way to CULL is open
          if (!save.done.includes('mission8')) save.done.push('mission8');
          save.chapter = 'hub';
          storeSave(save);
          dialogue.radio(MISSION8.won);
        }
        if (chapter === 'railyard') {
          // Nothing to take from SPLINE but a curl of it for the wall
          if (!save.done.includes('railyard')) save.done.push('railyard');
          save.chapter = 'hub';
          storeSave(save);
          dialogue.radio(RAILYARD.won);
        }
        if (chapter === 'vantage') {
          // Nothing to take from VANTAGE: the world's in one piece again, from everywhere
          if (!save.done.includes('vantage')) save.done.push('vantage');
          save.chapter = 'hub';
          storeSave(save);
          dialogue.radio(VANTAGE.won);
        }
        if (chapter === 'walker') {
          // Nothing to take from SCALE but a handle for the wall, and the town its own size again
          if (!save.done.includes('walker')) save.done.push('walker');
          save.chapter = 'hub';
          storeSave(save);
          dialogue.radio(WALKER.won);
        }
        if (chapter === 'mission9') {
          // The end: nothing to take from CULL. It's seen, and that's all it needed
          if (!save.done.includes('mission9')) save.done.push('mission9');
          save.chapter = 'hub';
          storeSave(save);
        }
        if (!gotWeapon) hud.say('MISSION COMPLETE!', CLEAR_TIME);
        if (sim.level.goal) particles.burst(sim.level.goal, ['#ffd23f', '#ffffff', '#fff3b0'], 60, 8, 0.12, 2, 2);
        sound.music('victory');
        break;
      case 'restarted': hud.say(sim.level.name, 2.2); break;
      case 'doorOpening':
      case 'doorClosing':
        sound.play('door', { volume: 0.7 });
        break;
      case 'bossIntro':
        hud.say(ev.name, 2.2);
        // CULL, the first time: its cinematic (its own music, timed to it); after that, the fight
        // VERTEX, the first time: quiet till it lands
        // FACE, the first time: quiet till its shell seals
        // FOG, the first time: quiet till it sinks back under
        // MESH, the first time: quiet till it's up out of the floor
        sound.music(chapter === 'mission9' ? (sim.cinema ? 'cullrise' : 'finalboss') : (chapter === 'mission1' || chapter === 'mission2' || chapter === 'mission3' || chapter === 'mission4' || chapter === 'mission5' || chapter === 'mission6' || chapter === 'mission7' || chapter === 'depthworks' || chapter === 'mission8' || chapter === 'walker' || chapter === 'vantage' || chapter === 'railyard') && sim.cinema ? null : bossTheme());
        if (chapter === 'railyard' && !sim.cinema) dialogue.radio(RAILYARD.retry, true);
        if (chapter === 'vantage' && !sim.cinema) dialogue.radio(VANTAGE.retry, true);
        if (chapter === 'walker' && !sim.cinema) dialogue.radio(WALKER.retry, true);
        if (chapter === 'depthworks' && !sim.cinema) dialogue.radio(DEPTHWORKS.retry, true);
        if (chapter === 'mission1' && !sim.cinema) dialogue.radio(MISSION1.again, true);
        if (chapter === 'mission2' && !sim.cinema) dialogue.radio(MISSION2.retry, true);
        if (chapter === 'mission3' && !sim.cinema) dialogue.radio(MISSION3.retry, true);
        if (chapter === 'mission4' && !sim.cinema) dialogue.radio(MISSION4.retry, true);
        if (chapter === 'mission5' && !sim.cinema) dialogue.radio(MISSION5.retry, true);
        if (chapter === 'mission6' && !sim.cinema) dialogue.radio(MISSION6.retry, true);
        if (chapter === 'mission7' && !sim.cinema) dialogue.radio(MISSION7.retry, true);
        if (chapter === 'mission8' && !sim.cinema) dialogue.radio(MISSION8.retry, true);
        if (chapter === 'mission9' && !sim.cinema) dialogue.radio(MISSION9.again, true);
        break;
      case 'bossHit':
        feel.hit(ev.weak ? 'crit' : 'hit');
        if (settings.damageNumbers && ev.dmg !== undefined) feel.number(ev.at, ev.dmg, ev.weak, sim.boss, sim.overdrive > 0);
        {
          // Every hit: a flash and a ring on it, facing back the way the hit came, and the boss's bar jolts. A
          // heavy one (a charged shot, a cut) also stops things for an instant, with a deep punch; a weakness hit
          // hardest of all: a long freeze, a gold ring bursting out of it, the view kicked
          const heavy = (ev.dmg ?? 0) >= BOSS_HIT.heavy;
          const c = sim.chest();
          const dir = { x: ev.at.x - c.x, y: ev.at.y - c.y, z: ev.at.z - c.z };
          impacts.spawn(ev.at, ev.weak ? '#fff27a' : '#fff7b0', dir);
          hud.bossHit(ev.weak ? 2 : heavy ? 1 : 0);
          rumble(input.padDevice, ev.weak ? 160 : heavy ? 90 : 40, ev.weak ? 0.8 : heavy ? 0.4 : 0.1, ev.weak ? 0.8 : heavy ? 0.5 : 0.3);
          if (ev.weak) {
            particles.burst(ev.at, ['#ffffff', '#fff27a', '#7fffd4'], 30, 10, 0.1, 0.45, 2);
            impacts.spawn(ev.at, '#ffffff', dir);
            airBursts.start(ev.at, { colour: '#fff27a', reach: BOSS_HIT.weakRing, jet: false, facing: Math.atan2(dir.x, dir.z) });
            sound.play('weakHit');
            sound.play('punch', { volume: 0.6, rate: 0.6 });
            shake = Math.max(shake, 0.4);
            dashKick = Math.max(dashKick, BOSS_HIT.weakFov);
            hitStop = Math.max(hitStop, WEAK_HIT_STOP);
          } else if (heavy) {
            particles.burst(ev.at, ['#ffffff', '#fff7b0', '#ffb040'], 16, 8, 0.08, 0.3, 4);
            sound.play('hit', { volume: 0.8 });
            sound.play('punch', { volume: 0.45, rate: 0.75 });
            shake = Math.max(shake, 0.09);
            hitStop = Math.max(hitStop, BOSS_HIT.heavyStop);
          } else {
            particles.burst(ev.at, ['#ffffff', '#fff7b0', '#3a4fa0'], 10, 6, 0.07, 0.25, 4);
            sound.play('hit', { volume: 0.7 });
            shake = Math.max(shake, 0.02);
          }
        }
        break;
      case 'deflected':
        if (sim.boss?.cull?.full?.stage === 'rails' && chapter === 'mission9' && !said.has('glance')) {
          said.add('glance');
          dialogue.radio(MISSION9.glance);
        }
        if (sim.boss?.vertex && chapter === 'mission1' && !said.has('vertexShell') && ++vertexGlances >= 4) {
          said.add('vertexShell');
          dialogue.radio(MISSION1.shell);
        }
        if (sim.boss?.normal && chapter === 'mission6') {
          // Glancing off: drop something on it
          if (sim.boss.normal.act <= 2 && !said.has('normalHint') && ++normalGlances >= 8) {
            said.add('normalHint');
            dialogue.radio(MISSION6.hint);
          }
        }
        if (ev.dir && sim.boss) ricochets.spawn(ev.at, ev.dir, bossCentre(sim.boss), ev.power);
        particles.burst(ev.at, ['#ffffff', '#c9cfd8'], 4, 7, 0.04, 0.15, 0);
        sound.play('deflect', { volume: 0.5 });
        break;
      case 'bossDefeated':
        storeSave(save);
        if (ev.boss === 'cull') {
          // CULL doesn't explode. It's seen, all of it, and it's still there
          particles.burst(ev.at, ['#ffffff', '#ffd8a0', '#f4f4ff'], 40, 3, 0.1, 2.5, -1);
          sound.music(null);
          sound.play('checkpoint', { volume: 0.6, rate: 0.6 });
          dialogue.radio(MISSION9.won, true);
          break;
        }
        if (ev.boss in FINALE && ev.boss !== 'depth') break; // (its end's a film: finaleCue)
        if (ev.boss !== 'depth') hud.say(`${ev.name} DEFEATED`, 2.4);
        if (ev.boss === 'depth') {
          // DEPTH comes apart by itself (depthBurst, depthShed, depthDown): first it shudders, its eye going out
          sound.music(null);
          sound.play('glitch', { volume: 0.8, rate: 0.6 });
          sound.synth('clang', { volume: 0.5 });
          shake = 0.4;
          break;
        }
        // Rings of energy bursting outward, like the 2D game's boss explosions
        for (let i = 0; i < 4; i++) particles.burst(ev.at, ['#ffffff', '#f8e040', '#3a4fa0', '#9fd8ff'], 24, 4 + i * 3, 0.14, 2.2, 0);
        shake = 0.6;
        sound.music(null);
        sound.play('explode');
        break;
      case 'switchHit':
        particles.burst(ev.at, ['#ffe060', '#ffffff', '#b080ff'], 16, 5, 0.07, 0.4, 0);
        sound.play('checkpoint', { volume: 0.6, rate: 0.8, at: ev.at, listener: ear });
        break;
      case 'turnStart':
        if (ev.pad) {
          // A gravity pad: a quick lurch, the room tipping round you
          sound.play('door', { volume: 0.45, rate: 1.5 });
          sound.play('jump', { volume: 0.5, rate: 0.7 });
          rumble(input.padDevice, 250, 0.2, 0.35);
          shake = Math.max(shake, 0.06);
          break;
        }
        // The whole room grinds round: a long rumble and a shake
        sound.play('crumble', { volume: 0.8, rate: 0.6 });
        sound.play('door', { volume: 0.6, rate: 0.5 });
        rumble(input.padDevice, 900, 0.3, 0.5);
        shake = Math.max(shake, 0.2);
        break;
      case 'turnEnd':
        if (ev.pad) {
          sound.play('land', { volume: 0.5, rate: 0.9 });
          break;
        }
        sound.play('land', { volume: 0.8, rate: 0.6 });
        shake = Math.max(shake, 0.3);
        break;
      case 'spikeMarked': particles.burst({ ...ev.at, y: ev.at.y + 0.1 }, ['#ff3b5a', '#ffffff'], 6, 2, 0.05, 0.3, 0); break;
      case 'spikes':
        particles.burst({ ...ev.at, y: ev.at.y + 0.3 }, ['#d8c8ff', '#ffffff', '#b080ff'], 16, 6, 0.08, 0.4, 8);
        sound.play('punchBlock', { volume: 0.8, rate: 1.3, at: ev.at, listener: ear });
        break;
      case 'grindStart':
        // On a rail: a clank, sparks
        sound.play('land', { volume: 0.7, rate: 1.6 });
        sound.synth('clang', { volume: 0.25 });
        particles.burst(ev.at, ['#fff4c0', '#ffb040', '#ffffff'], 18, 5, 0.06, 0.4, 8);
        break;
      case 'grindBoost':
        // Kneeling low for a boost: a roar of sparks, a whoosh
        sound.play('whoosh', { volume: 0.8, rate: 1.6 });
        sound.synth('clang', { volume: 0.2 });
        particles.burst(ev.at, ['#ffffff', '#ffe060', '#ff8a20'], 30, 7, 0.07, 0.5, 6);
        if (!said.has('sboost')) {
          said.add('sboost');
          hud.note('BOOST!', '', 0.8, '#ffe060');
        }
        break;
      case 'railHop':
        // Across to another rail: a whoosh, sparks off the one you left
        sound.play('whoosh', { volume: 0.55, rate: 1.5 });
        particles.burst(ev.at, ['#fff4c0', '#7af0ff', '#ffffff'], 12, 4, 0.05, 0.3, 6);
        break;
      case 'trainComing':
        // An oncoming train set off down its rail at you: its horn
        sound.synth('horn', { volume: 0.9 });
        if (!said.has('strain')) {
          said.add('strain');
          hud.note('TRAIN! OFF ITS RAIL', '', 1.6, '#ffd23f');
        }
        break;
      case 'railCulling':
        sound.synth('cullzap', { volume: 0.6 });
        particles.burst(ev.at, ['#ff3a2a', '#ffffff', '#7af0ff'], 14, 4, 0.05, 0.4, 4);
        break;
      case 'railCrash':
        // Through a barrier: a smash, splinters, a jolt
        sound.play('crumble', { volume: 0.9, rate: 1.1 });
        sound.synth('clang', { volume: 0.35 });
        particles.burst(ev.at, ['#ffd23f', '#1a1a1a', '#ffffff', '#ff8a20'], 34, 8, 0.1, 0.7, 10);
        shake = Math.max(shake, 0.35);
        if (!said.has('scrash')) {
          said.add('scrash');
          hud.note('CRASH!', 'hop round them · jump the low beams · boost under the high ones', 2.4, '#ff8a20');
        }
        break;
      case 'swingStart':
        sound.play('whoosh', { volume: 0.6, rate: 0.9 });
        if (!said.has('sswing')) {
          said.add('sswing');
          hud.note('SWING', `${keysFor(settings.keys, 'jump')}: let go`, 2, '#ffe060');
        }
        break;
      case 'grindEnd':
        if (ev.time > 1.5 && !sim.level.grindRun) hud.note(`GRIND ${ev.time.toFixed(1)}s`, '', 1.2, '#7af0ff'); // (a grind run's all grinding)
        if (ev.jumped) sound.play('whoosh', { volume: 0.5, rate: 1.3 });
        break;
      case 'nodeBroken':
        sound.play('crumble', { volume: 0.9, rate: 1.2 });
        sound.play('checkpoint', { volume: 0.5, rate: 1.5 });
        particles.burst(ev.at, ['#ffe060', '#7af0ff', '#ffffff'], 40, 9, 0.1, 0.8, 2);
        if (!said.has('snode')) {
          said.add('snode');
          dialogue.radio(RAILYARD.node, true);
        }
        break;
      case 'splineShot':
        particles.burst(ev.at, ev.what === 'knot' ? ['#ff2f6e', '#ffffff'] : ['#ffd23f', '#ffffff'], ev.off ? 34 : 5, ev.off ? 9 : 4, ev.off ? 0.12 : 0.06, ev.off ? 0.7 : 0.25, 4);
        sound.play(ev.off ? 'crumble' : 'hit', { volume: ev.off ? 0.8 : 0.6, rate: ev.off ? 1.4 : 1.3 });
        if (ev.off) {
          hitStop = Math.max(hitStop, 0.03);
          shake = Math.max(shake, 0.12);
        }
        break;
      case 'spline':
        splineEvent(ev.what, ev.at);
        break;
      case 'vantagePad':
        if (!said.has(`vpad${ev.index}`)) {
          said.add(`vpad${ev.index}`);
          hud.note('THE EYE', 'look across from here', 3, '#ff8ab8');
        }
        sound.play('select', { volume: 0.4, rate: 0.8 });
        break;
      case 'vantageAligned':
        // It lines up: a chime, a shimmer along it, and it's real
        sound.play('checkpoint', { volume: 0.8, rate: 1.2 });
        sound.play('whoosh', { volume: 0.6, rate: 0.7 });
        particles.burst(ev.at, ['#ffffff', '#ff8ab8', '#fde8f0'], 40, 6, 0.12, 1.2, -1);
        if (ev.index >= 6) break; // (on the run: no time to talk)
        dialogue.radio([VANTAGE.aligned, VANTAGE.aligned2, VANTAGE.aligned3, VANTAGE.aligned4, VANTAGE.aligned5, VANTAGE.aligned6][ev.index] ?? VANTAGE.aligned2, true);
        break;
      case 'gazeStone':
        // A stone comes (a soft chime) or goes (a breath)
        sound.play(ev.on ? 'select' : 'whoosh', { volume: ev.on ? 0.18 : 0.2, rate: ev.on ? (ev.shy ? 1.1 : 1.5) : 1.8, at: ev.at, listener: ear });
        if (ev.on) particles.burst(ev.at, ev.shy ? ['#ffffff', '#f0a0c8'] : ['#ffffff', '#a8d8f8'], 5, 1.5, 0.06, 0.4, -1);
        break;
      case 'magma':
        // Its beam melts the stone
        particles.burst({ ...ev.at, y: ev.at.y + 0.2 }, ['#fff2a0', '#ff9a20', '#d83010', '#3a2228'], 40, 7, 0.12, 0.8, 9);
        sound.play('explode', { volume: 0.5, rate: 0.7, at: ev.at, listener: ear });
        if (!said.has('vmagma')) {
          said.add('vmagma');
          dialogue.radio(VANTAGE.magma, true);
        }
        break;
      case 'magmaBurn':
        particles.burst(ev.at, ['#fff2a0', '#ff9a20', '#d83010'], 16, 4, 0.08, 0.5, 6);
        sound.play('splash', { volume: 0.5, rate: 1.6 });
        break;
      case 'looped':
        sound.play('glitch', { volume: 0.25, rate: 1.8 });
        if (ev.n === 1) dialogue.radio(VANTAGE.loop1, true);
        if (ev.n === 3) dialogue.radio(VANTAGE.loop3, true);
        break;
      case 'loopThrough':
        sound.play('door', { volume: 0.8 });
        sound.play('checkpoint', { volume: 0.6, rate: 0.9 });
        dialogue.radio(ev.index === 1 ? VANTAGE.through2 : VANTAGE.through, true);
        break;
      case 'vantageWhole':
        if (ev.whole) {
          sound.play('select', { volume: 0.7, rate: 1.4 });
          if (!said.has('vwhole')) {
            said.add('vwhole');
            dialogue.radio(VANTAGE.whole, true);
          }
        }
        break;
      case 'vantageTurned':
        sound.play('whoosh', { volume: 0.7, rate: 0.6 });
        if (!said.has('vturned')) {
          said.add('vturned');
          dialogue.radio(VANTAGE.turned, true);
        }
        break;
      case 'crushed':
        // Through a house (or three): a crunch
        sound.play('crumble', { volume: Math.min(1, 0.45 + ev.n * 0.15), rate: 1.3 + Math.random() * 0.3 });
        break;
      case 'stomp': {
        // Rivet's walker comes down on its foot: a shockwave out to what it reaches, a ring of dust and a thump
        walkerModel.stomped();
        walkerModel.shockwave(ev.at, ev.radius, ev.heavy);
        particles.burst({ ...ev.at, y: ev.at.y + 0.2 }, ['#d8c8a8', '#ffffff', '#ffb040'], 36, 9, 0.12, 0.5, 4);
        sound.play('land', { volume: 1, rate: 0.55 });
        sound.synth('clang', { volume: 0.5 });
        shake = Math.max(shake, ev.heavy ? 0.5 : 0.35);
        rumble(input.padDevice, 300, 0.8, 0.6);
        break;
      }
      case 'walkerBoost':
        sound.play('whoosh', { volume: 0.5, rate: 0.6 });
        break;
      case 'walkerDash':
        // Boosters sideways: a roar and a kick of dust, and the view stretches
        dashKick = Math.max(dashKick, 12);
        sound.play('whoosh', { volume: 0.9, rate: 0.75 });
        particles.burst({ ...ev.at, y: ev.at.y + 0.4 }, ['#d8c8a8', '#7fe8ff', '#ffffff'], 18, 5, 0.12, 0.4, 3);
        rumble(input.padDevice, 160, 0.5, 0.3);
        break;
      case 'walkerRam':
        // Straight through it
        particles.burst(ev.at, ['#ffffff', '#ffb040', '#8a8e96', '#3a3f47'], 30, 11, 0.16, 0.6, 8);
        sound.synth('clang', { volume: 0.9 });
        sound.play('land', { volume: 0.8, rate: 0.6 });
        shake = Math.max(shake, 0.3);
        dashKick = Math.max(dashKick, 5);
        rumble(input.padDevice, 180, 0.9, 0.7);
        break;
      case 'toy': case 'model': case 'stair': case 'glass': case 'fold': case 'tileOut': case 'whooshed': case 'vantageCue': illusionCue(ev, ear); break;
      case 'stretch': case 'express': case 'hammer': case 'resize': case 'growHandle': case 'scaleCue': proportionCue(ev, ear); break;
      case 'scalePunted':
        // Knocked flying: a clang off its cube and a trail of dust
        particles.burst(ev.at, ['#ffffff', '#ff5a3a', '#3a8aff', '#5ad05a'], 30, 10, 0.14, 0.6, 3);
        sound.synth('clang', { volume: 0.9 });
        sound.play('whoosh', { volume: 0.7, rate: 0.6 });
        rumble(input.padDevice, 200, 0.6, 0.9);
        break;
      case 'walkerDive':
        sound.play('whoosh', { volume: 0.9, rate: 0.5 });
        break;
      case 'diveHit':
        // Down on SCALE with the whole weight of it
        particles.burst(ev.at, ['#ffffff', '#ffb040', '#ff5a3a'], 30, 9, 0.12, 0.5, 6);
        sound.play('land', { volume: 1, rate: 0.5 });
        sound.synth('clang', { volume: 0.7 });
        shake = Math.max(shake, 0.45);
        rumble(input.padDevice, 300, 1, 0.8);
        break;
      case 'rocketLaunch':
        // Off the pods, one after another: a kick in the hands with every one
        walkerModel.rocketFired(ev.side);
        sound.play('whoosh', { volume: 0.55, rate: 1.3 + Math.random() * 0.3 });
        sound.play('chargeShot', { volume: 0.25, rate: 1.8 + Math.random() * 0.3 });
        particles.burst(ev.at, ['#ffffff', '#ffb040', '#a8a0a0', '#5a5050'], 12, 3.5, 0.16, 0.5, -1);
        shake = Math.max(shake, 0.1);
        rumble(input.padDevice, 70, 0.35, 0.7);
        break;
      case 'shellBurst': {
        // The walker's shell: an electric explosion, a white-blue flash, sparks every way, and lightning into
        // everything it caught
        const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
        const near = Math.max(0.35, 1 - d / 60);
        particles.burst(ev.at, ['#ffffff', '#e4f6ff', '#9fe0ff', '#5fb4ff', '#b080ff'], 80, 22, 0.22, 0.6, 0);
        particles.burst(ev.at, ['#ffffff', '#7fd8ff'], 40, 8, 0.5, 0.35, 0);
        impacts.spawn(ev.at, '#9fe0ff');
        impacts.spawn(ev.at, '#ffffff');
        arcs.dome(ev.at, WALKER_SPEC.shell.burst);
        for (let k = 0; k < 10; k++) {
          // Arcs out into the air too, so it crackles even when it caught nothing
          const a = Math.random() * Math.PI * 2, r = WALKER_SPEC.shell.burst * (0.5 + Math.random() * 0.5);
          arcs.strike(ev.at, { x: ev.at.x + Math.cos(a) * r, y: ev.at.y + Math.random() * 3, z: ev.at.z + Math.sin(a) * r });
        }
        for (const to of ev.arcs) arcs.strike(ev.at, to);
        sound.play('zap', { volume: 0.9, rate: 0.6 + Math.random() * 0.15, at: ev.at, listener: ear });
        sound.play('explode', { volume: 0.55, rate: 1.4, at: ev.at, listener: ear });
        shake = Math.max(shake, 0.25 * near);
        rumble(input.padDevice, 160, 0.7 * near, 0.9 * near);
        break;
      }
      case 'lifted':
        miniMeshes?.lift(ev.group);
        break;
      case 'grabbed':
        // The beam takes hold: it's torn up off the road, a puff of dust and a hum
        particles.burst(ev.at, ['#d8c8a8', '#7fe8ff', '#ffffff'], 18, 4, 0.1, 0.4, 3);
        sound.play('zap', { volume: 0.6, rate: 1.6 });
        sound.play('whoosh', { volume: 0.5, rate: 1.4 });
        rumble(input.padDevice, 90, 0.2, 0.5);
        if (!said.has('grab')) {
          said.add('grab');
          dialogue.radio(WALKER.grab);
        }
        break;
      case 'thrown':
        sound.play('whoosh', { volume: 0.9, rate: 0.7 });
        rumble(input.padDevice, 120, 0.5, 0.3);
        break;
      case 'toppled': {
        // A tower (or a crane) down across the town: a long crash, a shudder through the ground
        const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
        const near = Math.max(0.3, 1 - d / 70);
        sound.play('explode', { volume: 0.9, rate: 0.5, at: ev.at, listener: ear });
        sound.play('crumble', { volume: 1, rate: 0.55, at: ev.at, listener: ear });
        sound.play('land', { volume: 1, rate: 0.4 });
        shake = Math.max(shake, 0.5 * near);
        rumble(input.padDevice, 450, 0.9 * near, 0.7 * near);
        if (ev.n >= 2) hud.note(`DOMINO ×${ev.n + 1}`, 'it took the neighbours with it', 2, '#ffb040');
        if (!said.has('timber')) {
          said.add('timber');
          dialogue.radio(WALKER.timber);
        } else if (ev.n >= 3 && !said.has('domino')) {
          said.add('domino');
          dialogue.radio(WALKER.domino);
        }
        break;
      }
      case 'fuelBoom': {
        // A fuel tank goes up: a fireball, black smoke, a ring of flame along the ground
        const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
        const near = Math.max(0.3, 1 - d / 60);
        particles.burst(ev.at, ['#ffffff', '#fff0a0', '#ffd040', '#ff7a20', '#ff4a10'], 90, 16, 0.4, 0.9, -2);
        particles.burst({ ...ev.at, y: 0.3 }, ['#ff7a20', '#ffd040', '#ff4a10'], 40, 12, 0.25, 0.5, 0);
        particles.burst(ev.at, ['#1a1616', '#3a3434', '#5a5050'], 40, 5, 0.7, 2, -3);
        impacts.spawn(ev.at, '#ffb040');
        impacts.spawn({ ...ev.at, y: ev.at.y + 1 }, '#ffffff');
        sound.play('explode', { volume: 1, rate: 0.75 + Math.random() * 0.15, at: ev.at, listener: ear });
        shake = Math.max(shake, 0.4 * near);
        rumble(input.padDevice, 260, 0.9 * near, 1 * near);
        if (!said.has('fuel')) {
          said.add('fuel');
          dialogue.radio(WALKER.fuel);
        }
        break;
      }
      case 'smashed': {
        // A car (or a tree) landing hard: a fireball for a car, splinters for a tree; and bits of it
        const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
        const near = Math.max(0.35, 1 - d / 60);
        if (ev.kind === 'car') {
          particles.burst(ev.at, ['#ffffff', '#fff0a0', '#ffd040', '#ff7a20', '#ff4a10'], 60, 14, 0.3, 0.7, 4);
          particles.burst(ev.at, ['#3a3434', '#5a5050'], 24, 5, 0.5, 1.2, -2);
        }
        particles.burst(ev.at, [ev.colour, ev.colour, '#141418', '#d8c8a8'], 36, 10, 0.12, 0.9, 8);
        impacts.spawn(ev.at, '#ffb040');
        sound.play('explode', { volume: 0.8, rate: 0.9 + Math.random() * 0.2, at: ev.at, listener: ear });
        sound.play('crumble', { volume: 0.6, at: ev.at, listener: ear });
        shake = Math.max(shake, 0.3 * near);
        rumble(input.padDevice, 200, 0.9 * near, 0.6 * near);
        break;
      }
      case 'dropshipIn':
        // CULL's drop-ship over the rim: a roar, and Rivet (the first time each)
        sound.play('wind', { volume: 0.7, rate: 0.5 });
        sound.synth('bay', { volume: 0.6 });
        if (!said.has(`ship${ev.n}`)) {
          said.add(`ship${ev.n}`);
          dialogue.radio(WALKER[`dropship${ev.n}`] ?? WALKER.dropship1);
        }
        break;
      case 'shipDrop':
        // A machine beamed down: a red column, a flash on the ground (and its model: it's a new machine)
        enemyMeshes.build(sim.enemies);
        particles.burst(ev.at, ['#ff2a3a', '#ffffff', '#ff8a9a'], 24, 6, 0.12, 0.5, 2);
        impacts.spawn(ev.at, '#ff2a3a');
        sound.play('glitch', { volume: 0.5, rate: 0.7, at: ev.at, listener: ear });
        break;
      case 'dropshipDown':
        // Shot down: it bursts into flame and drops
        particles.burst(ev.at, ['#ffffff', '#ffd040', '#ff7a20', '#ff2a3a'], 70, 14, 0.35, 0.8, 0);
        particles.burst(ev.at, ['#0e0e16', '#3a3434'], 30, 6, 0.6, 1.4, -2);
        sound.play('explode', { volume: 1, rate: 0.7, at: ev.at, listener: ear });
        shake = Math.max(shake, 0.25);
        if (!said.has('shipDown')) {
          said.add('shipDown');
          dialogue.radio(WALKER.shipDown);
        }
        break;
      case 'dropshipCrash': {
        // Down on the town: the biggest bang there is here
        const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
        const near = Math.max(0.4, 1 - d / 70);
        particles.burst(ev.at, ['#ffffff', '#fff0a0', '#ffd040', '#ff7a20', '#ff4a10'], 120, 22, 0.45, 1.1, 4);
        particles.burst(ev.at, ['#0e0e16', '#3a3434', '#5a5050'], 60, 8, 0.7, 2, -2);
        particles.burst({ ...ev.at, y: ev.at.y + 0.3 }, ['#d8c8a8', '#ffb040'], 60, 28, 0.16, 0.6, 2);
        impacts.spawn(ev.at, '#ffb040');
        impacts.spawn(ev.at, '#ffffff');
        sound.play('explode', { volume: 1, rate: 0.5, at: ev.at, listener: ear });
        sound.play('crumble', { volume: 0.9, rate: 0.7, at: ev.at, listener: ear });
        shake = Math.max(shake, 0.6 * near);
        rumble(input.padDevice, 450, near, near);
        break;
      }
      case 'rocketBlast': {
        // A RECKONING: a fireball, smoke, a flash and a ring of dust off the ground; felt in the hands
        const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
        const near = Math.max(0.35, 1 - d / 60);
        particles.burst(ev.at, ['#ffffff', '#fff0a0', '#ffd040', '#ff7a20', '#ff4a10'], 70, 16, 0.32, 0.8, 4);
        particles.burst(ev.at, ['#5a5050', '#3a3434', '#8a7a70'], 30, 6, 0.55, 1.4, -2);
        particles.burst({ ...ev.at, y: ev.at.y + 0.2 }, ['#d8c8a8', '#ffb040'], 40, 20, 0.14, 0.45, 2);
        impacts.spawn(ev.at, '#ffb040');
        sound.play('explode', { volume: 0.75, rate: 0.8 + Math.random() * 0.25, at: ev.at, listener: ear });
        shake = Math.max(shake, 0.35 * near);
        rumble(input.padDevice, 220, 0.95 * near, 0.6 * near);
        break;
      }
      case 'scaleSlam': {
        const d = Math.hypot(sim.player.pos.x - ev.at.x, sim.player.pos.z - ev.at.z);
        particles.burst({ ...ev.at, y: ev.at.y + 0.3 }, ['#ffa040', '#ffffff', '#d8c8a8'], 40, 12, 0.15, 0.6, 3);
        sound.play('explode', { volume: 0.8, rate: 0.6, at: ev.at, listener: ear });
        sound.play('land', { volume: 1, rate: 0.4 });
        shake = Math.max(shake, 0.5 * Math.max(0.3, 1 - d / 40));
        rumble(input.padDevice, 500, 0.8, 0.8);
        if (!said.has('scaleRing')) {
          said.add('scaleRing');
          dialogue.radio(WALKER.ring);
        }
        break;
      }
      case 'handleHit':
        particles.burst(ev.at, ['#ffffff', ev.axis === 'x' ? '#ff4040' : ev.axis === 'y' ? '#40e060' : '#4080ff'], 6, 5, 0.06, 0.25, 2);
        sound.play('hit', { volume: 0.7, rate: 1.2 });
        if (!said.has('scalePlan')) {
          said.add('scalePlan');
          dialogue.radio(WALKER.plan, true);
        }
        break;
      case 'handleBroke': {
        const colour = ev.axis === 'x' ? '#ff4040' : ev.axis === 'y' ? '#40e060' : '#4080ff';
        particles.burst(ev.at, ['#ffffff', colour, colour, '#fff27a'], 40, 10, 0.16, 1.2, 6);
        scaleMesh.jolt();
        sound.play('weakHit');
        sound.play('explode', { volume: 0.7, rate: 1.3, at: ev.at, listener: ear });
        hitStop = WEAK_HIT_STOP;
        shake = Math.max(shake, 0.4);
        break;
      }
      case 'scaleShrink':
        sound.play('glitch', { volume: 0.7, rate: 1.6 });
        sound.play('whoosh', { volume: 0.7, rate: 1.4 });
        if (ev.left === 0 || !said.has('scaleShrink')) dialogue.radio(ev.left === 0 ? WALKER.last : WALKER.shrink, true);
        said.add('scaleShrink');
        break;
      case 'scaleGrow':
        sound.play('whoosh', { volume: 0.8, rate: 0.5 });
        sound.play('glitch', { volume: 0.5, rate: 0.5 });
        shake = Math.max(shake, 0.25);
        if (!said.has('scaleGrow')) {
          said.add('scaleGrow');
          dialogue.radio(WALKER.grow, true);
        }
        break;
      case 'scaleDash':
        sound.play('whoosh', { volume: 0.6, rate: 1.1, at: ev.at, listener: ear });
        break;
      case 'normal': normalCue(ev, ear); break;
      case 'weight': weightCue(ev, ear); break;
      case 'tipping':
        if (ev.now) { sound.synth('rumble', { volume: 1 }); shake = Math.max(shake, 0.4); }
        else { sound.play('door', { volume: 1, rate: 0.6 }); sound.synth('horn', { volume: 0.4 }); hud.say('THAT END IS DOWN', 1.6); shake = Math.max(shake, 0.2); }
        if (!ev.now && chapter === 'mission6' && !said.has('tipping')) { said.add('tipping'); dialogue.radio(MISSION6.tipping, true); }
        break;
      case 'bootsGot':
        particles.burst({ ...ev.at, y: ev.at.y + 1 }, ['#ffe060', '#ffffff', '#b080ff'], 36, 7, 0.09, 0.6, 0);
        sound.play('checkpoint', { volume: 0.9 });
        hud.say('GRAVITY BOOTS', 2);
        if (chapter === 'mission6' && !said.has('boots')) {
          said.add('boots');
          dialogue.radio(MISSION6.boots, true);
        }
        break;
      case 'mineBoom': {
        particles.burst(ev.at, ['#ffffff', '#ffd23f', '#ff5a3c', '#2a2a30'], 30, 8, 0.12, 0.6, 4);
        sound.play('explode', { volume: 0.8, at: ev.at, listener: ear });
        const c = sim.chest();
        if (Math.hypot(c.x - ev.at.x, c.y - ev.at.y, c.z - ev.at.z) < 8) shake = Math.max(shake, 0.3);
        break;
      }
      case 'grip':
        sound.play('punchBlock', { volume: 0.3, rate: ev.how === 'hang' ? 1.6 : 1.3 });
        break;
      case 'clipDash': {
        // He blinks forward: a ring of CLIP's mint and one of its magenta burst out upright where he left, across
        // his path, a glitch and a crack under the whoosh, the view jolted and widened, the speed lines thrown
        // out, a hard rumble (and his afterimages strung out behind him: the kit)
        const at = { ...ev.at, y: ev.at.y + 0.9 };
        const facing = Math.atan2(sim.player.dashVel.x, sim.player.dashVel.z);
        airBursts.start(at, { ...CLIP_DASH_BURST, colour: '#40ffd0', facing });
        airBursts.start(at, { ...CLIP_DASH_BURST, colour: '#ff40c0', reach: CLIP_DASH_BURST.reach * 0.65, facing });
        particles.burst(at, ['#40ffd0', '#ff40c0', '#ffffff'], 26, 6, 0.06, 0.3, 0);
        sound.play('glitch', { volume: 0.6, rate: 1.4 });
        sound.play('whoosh', { volume: 0.55, rate: 1.3 });
        sound.play('whoosh', { volume: 0.45, rate: 0.65 });
        sound.play('zap', { volume: 0.3, rate: 0.9 });
        shake = Math.max(shake, 0.07);
        dashKick = CLIP_DASH_FOV;
        speedLines.burst(1);
        rumble(input.padDevice, 150, 0.45, 0.6);
        break;
      }
      case 'unfold': unfoldCue(ev, ear); break;
      case 'collapseStart':
        sound.play('crumble', { volume: 0.9, rate: 0.5 });
        sound.play('glitch', { volume: 0.7, rate: 0.6 });
        shake = Math.max(shake, 0.35);
        hud.say('RUN!', 1.6);
        break;
      case 'caught':
        sound.play('glitch', { volume: 0.9, rate: 0.5 });
        hud.say('CUT AWAY', 1.6);
        if ((chapter === 'mission7' || chapter === 'mission8' || chapter === 'depthworks') && !said.has('caught')) {
          said.add('caught');
          dialogue.radio((chapter === 'depthworks' ? DEPTHWORKS : chapter === 'mission7' ? MISSION7 : MISSION8).caught, true);
        }
        break;
      case 'clipWall':
        clipMesh.cameo({ x: ev.at.x + 1.5, y: ev.at.y < 1.5 ? ev.at.y - 0.95 : ev.at.y, z: ev.at.z + 0.6 }, sim.time);
        particles.burst({ x: ev.at.x, y: ev.at.y + 2, z: ev.at.z }, ['#40ffd0', '#ff40c0', '#ffffff'], 40, 7, 0.1, 0.7, 0);
        sound.play('glitch', { volume: 1, at: ev.at, listener: ear });
        shake = Math.max(shake, 0.2);
        break;
      case 'clip': clipCue(ev, ear); break;
      case 'sheet':
        if (ev.what === 'end') {
          sound.synth('clang', { volume: 0.6, at: ev.at, listener: ear });
          particles.burst(ev.at, [CLIP_MINT, '#ffffff'], 24, 7, 0.08, 0.5, 0);
        } else {
          shoveRing = Math.min(1, shoveRing + 0.06);
          sound.play('select', { volume: 0.35, rate: 0.8 + shoveRing * 0.9, at: ev.at, listener: ear });
          particles.burst(ev.at, [CLIP_MINT, '#ffffff'], 4, 5, 0.06, 0.25, 0);
        }
        break;
      case 'clipFlicker':
        sound.play('glitch', { volume: ev.out ? 0.6 : 0.4, rate: ev.out ? 1.2 : 0.9, at: ev.at, listener: ear });
        if (!ev.out) particles.burst(ev.at, ['#40ffd0', '#ff40c0'], 12, 4, 0.06, 0.3, 0);
        break;
      case 'cull': cullCue(ev.what, ev.at, ear); break;
      case 'cosmos': cosmosCue(ev.what, ev.at, ear); break;
      case 'hollowCalled':
        enemyMeshes.build(sim.enemies); // (a new machine: its model)
        particles.burst(ev.at, ['#c89cff', '#7a3cff', '#ffffff'], 16, 3, 0.06, 0.5, 0);
        sound.play('glitch', { volume: 0.5, rate: 0.45, at: ev.at, listener: ear, facing: sim.player.yaw });
        if (!said.has('hollows')) {
          said.add('hollows');
          dialogue.radio(MISSION9.hollows, true);
        }
        break;
      case 'cullRises':
        // It doesn't fall
        particles.burst(ev.at, ['#ffffff', '#ff2a3a', '#06060a'], 50, 7, 0.12, 0.8, 0);
        sound.music(null);
        sound.play('glitch', { volume: 1, rate: 0.4 });
        sound.synth('clang', { volume: 0.6 });
        shake = Math.max(shake, 0.6);
        hitStop = WEAK_HIT_STOP * 2;
        dialogue.radio(MISSION9.rise, true);
        break;
      case 'cullBeat':
        if (ev.beat === 'cores') {
          sound.play('chargeShot', { volume: 0.8, rate: 0.4 });
          dialogue.radio(MISSION9.cores, true);
        } else if (ev.beat === 'unfold') {
          sound.play('crumble', { volume: 1, rate: 0.4 });
          shake = Math.max(shake, 0.5);
          dialogue.radio(MISSION9.unfold, true);
        } else {
          particles.burst(ev.at, ['#ffffff', '#f4f4ff', '#ff2a3a'], 60, 10, 0.12, 1.2, 0);
          sound.play('zap', { volume: 1, rate: 0.35 });
          shake = Math.max(shake, 0.7);
          dialogue.radio(MISSION9.open, true);
        }
        break;
      case 'fullView':
        sound.music('finalboss');
        if (!said.has('fullView')) {
          said.add('fullView');
          dialogue.radio(MISSION9.fullView, true);
        } else dialogue.radio(MISSION9.fullAgain, true);
        break;
      case 'cullFramed':
        sound.play('select', { volume: 0.7, rate: 0.6 });
        if (!said.has('framed')) {
          said.add('framed');
          dialogue.radio(MISSION9.framed, true);
        }
        break;
      case 'cullCaptured':
        particles.burst(ev.at, ['#ffffff', '#ff2a3a'], 30, 6, 0.1, 0.5, 0);
        sound.play('punch', { volume: 1, rate: 0.5 });
        shake = Math.max(shake, 0.5);
        hitStop = WEAK_HIT_STOP;
        hud.note('CAPTURED', 'KEEP OUT OF ITS FRAME', 1.1, '#ff2a3a');
        if (!said.has('captured')) {
          said.add('captured');
          dialogue.radio(MISSION9.captured, true);
        }
        break;
      case 'lensHit':
        particles.burst(ev.at, ['#ffffff', '#ff2a3a', '#f4f4ff', '#06060a'], 70, 10, 0.14, 1, 0);
        sound.play('punchBlock', { volume: 1, rate: 0.5 });
        sound.play('glitch', { volume: 0.9, rate: 0.5 });
        shake = Math.max(shake, 0.8);
        hitStop = WEAK_HIT_STOP * 2;
        sayOnce(ev.left > CULL.hp / 2 ? 'lens1' : 'lens2', ev.left > CULL.hp / 2 ? MISSION9.lens1 : MISSION9.lens2);
        break;
      case 'cullEcho': {
        // One of its lieutenants, played back
        const name = ev.kind.toUpperCase();
        particles.burst(ev.at, ['#ffffff', '#ff2a3a', ECHO_COLOURS[ev.kind]], 40, 6, 0.1, 0.6, 0);
        sound.play('glitch', { volume: 0.9, rate: 0.55 });
        sound.play('chargeShot', { volume: 0.6, rate: 0.7 });
        hud.note(`ECHO: ${name}`, ev.kind === 'depth' ? 'KEEP MOVING' : 'JUMP IT', 1.4, ECHO_COLOURS[ev.kind]);
        const key = ev.kind === 'depth' ? 'echoDepth' : ev.kind === 'edge' ? 'echoEdge' : 'echoVertex';
        if (!said.has(key)) {
          said.add(key);
          dialogue.radio(MISSION9[key], true);
        }
        break;
      }
      case 'echoStrike':
        particles.burst(ev.at, ['#ffffff', ECHO_COLOURS[ev.kind]], 24, 6, 0.1, 0.5, 2);
        sound.play(ev.kind === 'depth' ? 'zap' : 'punchBlock', { volume: 0.7, rate: ev.kind === 'depth' ? 0.8 : 0.5, at: ev.at, listener: ear, facing: sim.player.yaw });
        if (ev.kind === 'vertex') shake = Math.max(shake, 0.4);
        break;
      case 'tileWarn':
        sound.play('glitch', { volume: 0.3, rate: 1.4, at: ev.at, listener: ear, facing: sim.player.yaw });
        break;
      case 'tileGone':
        particles.burst(ev.at, ['#ffffff', '#ff2a3a', '#06060a'], 14, 4, 0.12, 0.6, -2);
        sound.play('whoosh', { volume: 0.5, rate: 0.6, at: ev.at, listener: ear, facing: sim.player.yaw });
        break;
      case 'tileBack':
        particles.burst(ev.at, ['#d8dcff', '#ffffff'], 8, 3, 0.08, 0.4, 2);
        sound.play('zap', { volume: 0.25, rate: 1.6, at: ev.at, listener: ear, facing: sim.player.yaw });
        break;
      case 'tileDropped':
        particles.burst(ev.at, ['#ffffff', '#5c5c68', '#06060a'], 16, 5, 0.15, 0.9, -6);
        sound.play('crumble', { volume: 0.6, rate: 0.6, at: ev.at, listener: ear });
        break;
      case 'tileShift':
        sound.synth('rumble', { volume: 0.7, at: ev.at, listener: ear });
        shake = Math.max(shake, 0.15);
        if (!said.has('shuffle')) {
          said.add('shuffle');
          dialogue.radio(MISSION9.shuffle, true);
        }
        break;
      case 'floorCracked':
        // The floor comes apart: every seam at once
        sound.play('explode', { volume: 0.9, rate: 0.5 });
        sound.synth('rumble', { volume: 1 });
        shake = Math.max(shake, 0.6);
        break;
      case 'tileZapMarked':
        sound.play('glitch', { volume: 0.45, rate: 1.9, at: ev.at, listener: ear, facing: sim.player.yaw });
        if (chapter === 'mission9' && !said.has('zap')) {
          said.add('zap');
          dialogue.radio(MISSION9.zap, true);
        }
        break;
      case 'tileZapped':
        particles.burst({ ...ev.at, y: ev.at.y + 0.3 }, ['#ffb020', '#ffe0a0', '#ffffff'], 18, 7, 0.1, 0.45, 6);
        sound.play('zap', { volume: 0.7, rate: 0.7, at: ev.at, listener: ear, facing: sim.player.yaw });
        break;
      case 'tileZapHit':
        shake = Math.max(shake, 0.25);
        if (chapter === 'mission9' && !said.has('zapHit')) {
          said.add('zapHit');
          dialogue.radio(MISSION9.zapHit, true);
        }
        break;
      case 'ringFormed':
        sound.synth('erupt', { volume: 0.9 });
        shake = Math.max(shake, 0.4);
        if (!said.has('ring')) {
          said.add('ring');
          dialogue.radio(MISSION9.ring, true);
        }
        break;
      case 'web': {
        const near = Math.max(0, 1 - Math.hypot(ev.at.x - ear.x, ev.at.y - ear.y, ev.at.z - ear.z) / 40);
        const once = (id: string, lines: (typeof MISSION8)[string]) => { if (!said.has(`web-${id}`)) { said.add(`web-${id}`); dialogue.radio(lines, true); } };
        if (ev.what === 'lit') {
          particles.burst(ev.at, ['#ffc24a', '#ffffff', '#8ff0ff'], 18, 6, 0.09, 0.5, 0);
          sound.play('pickup', { volume: 0.7, rate: 1.5 + (webNote++ % 6) * 0.13 });
        } else if (ev.what === 'filled') {
          particles.burst(ev.at, ['#8ff0ff', '#5a7cff', '#ffffff'], 14, 5, 0.08, 0.45, 0);
          sound.play('door', { volume: 0.25 + near * 0.35, rate: 1.7 });
        } else if (ev.what === 'undone') {
          particles.burst(ev.at, ['#ff3b5a', '#8ff0ff'], 16, 6, 0.08, 0.5, 5);
          sound.play('glitch', { volume: 0.2 + near * 0.4, rate: 1.6 });
        } else if (ev.what === 'pulled') {
          sound.play('whoosh', { volume: 1, rate: 1.4 });
          sound.play('glitch', { volume: 0.7, rate: 0.8 });
          hud.say('UNRAVELLED!', 1.4);
          shake = Math.max(shake, 0.25);
        } else if (ev.what === 'unravelled') sound.play('crumble', { volume: 0.7, rate: 1.6 });
        else if (ev.what === 'wake') {
          sound.synth('bay', { volume: 0.9, rate: 0.4, at: ev.at, listener: ear, reach: 60 });
          shake = Math.max(shake, 0.35);
          rumble(input.padDevice, 600, 0.7, 0.5);
          hud.note("IT'S UNDER YOU", 'three pins hold the sheet up · shoot them out', 4, '#ff5a7a');
          dialogue.radio(MISSION8.awake, true);
          sound.music('chase');
        } else if (ev.what === 'mark') {
          sound.synth('whistle', { volume: 0.6, rate: 0.4, at: ev.at, listener: ear, reach: 40 });
          rumble(input.padDevice, 300, 0.4, 0.8);
        } else if (ev.what === 'burst') {
          particles.burst(ev.at, ['#ff3b5a', '#ffffff', '#7f93ff'], 50, 12, 0.12, 0.8, 8);
          sound.play('explode', { volume: 0.9, rate: 0.7, at: ev.at, listener: ear, reach: 40 });
          shake = Math.max(shake, 0.2 + near * 0.35);
        } else if (ev.what === 'pin') {
          const left = sim.web!.pins.filter((q) => !q).length;
          particles.burst(ev.at, ['#ffc24a', '#ffffff'], 40, 9, 0.12, 0.8, 4);
          sound.play('explode', { volume: 0.8, rate: 1.3 });
          sound.play('whoosh', { volume: 0.8, rate: 0.7 });
          shake = Math.max(shake, 0.35);
          hud.say(left ? `${left} PIN${left > 1 ? 'S' : ''} LEFT` : 'THAT WAS THE LAST ONE · ONTO THE SHEET', left ? 1.6 : 3);
          if (!left) dialogue.radio(MISSION8.loose, true);
        } else if (ev.what === 'drop') {
          sound.play('crumble', { volume: 1, rate: 0.5 });
          sound.play('whoosh', { volume: 1, rate: 0.3 });
          sound.synth('bay', { volume: 1, rate: 0.35, at: ev.at, listener: ear, reach: 80 });
          shake = Math.max(shake, 0.6);
          rumble(input.padDevice, 1600, 0.7, 0.6);
          hud.say('HOLD ON', 2.4);
        } else if (ev.what === 'down') {
          sound.play('punch', { volume: 1, rate: 0.4 });
          shake = Math.max(shake, 0.5);
          dialogue.radio(MISSION8.down, true);
          sound.music('backface');
        }
        if (ev.what === 'undone') once('undone', MISSION8.undone);
        break;
      }
      case 'mesh': meshCue(ev.what, ev.at, ear); break;
      case 'viewportPlaced': {
        const c = VIEWPORT.colours[ev.id];
        // The shot: the arm kicks and flashes its colour, a bolt and a spiral to the panel, a ring opens there
        arm.fire(0, c);
        hero.fire();
        viewportMeshes?.shot(gunMuzzle(), ev.port.at, c, ev.port.n);
        particles.burst(ev.port.at, [c, '#ffffff'], 14, 3, 0.05, 0.35, 0);
        sound.play('zap', { volume: 0.45, rate: ev.id === 0 ? 1.5 : 1.2, at: ev.port.at, listener: ear, facing: sim.player.yaw });
        break;
      }
      case 'viewportFizzle':
        arm.fire(0, VIEWPORT.colours[ev.id]);
        hero.fire();
        if (ev.at) viewportMeshes?.shot(gunMuzzle(), ev.at, '#9aa0a8', null);
        if (ev.at) particles.burst(ev.at, ['#9aa0a8', '#ffffff'], 6, 2, 0.04, 0.25, 2);
        sound.play('deflect', { volume: 0.35, rate: 0.7 });
        break;
      case 'viewportThrough':
        sound.play('whoosh', { volume: Math.min(1, 0.4 + ev.speed / 30), rate: 1.3 });
        particles.burst(ev.at, [VIEWPORT.colours[1 - ev.from], '#ffffff'], 10, 3, 0.04, 0.3, 0);
        break;
      case 'viewportsCleared':
        sound.play('glitch', { volume: 0.6, rate: 1.4 });
        break;
      case 'cubeGrab':
        sound.play('select', { volume: 0.35, rate: 0.8 });
        break;
      case 'cubeDrop':
        sound.play('select', { volume: 0.3, rate: 0.6 });
        break;
      case 'cubeThrough':
        sound.play('whoosh', { volume: 0.45, rate: 1.6, at: ev.at, listener: ear, facing: sim.player.yaw });
        break;
      case 'cubeLand':
        sound.play('land', { volume: Math.min(0.8, ev.speed / 20), rate: 0.8, at: ev.at, listener: ear, facing: sim.player.yaw });
        break;
      case 'cubeLost':
      case 'cubeChute':
        sound.play('land', { volume: 0.5, rate: 0.7, at: ev.at, listener: ear, facing: sim.player.yaw, reach: 14 });
        break;
      case 'plateDown':
        sound.play('checkpoint', { volume: 0.5, rate: 1.3, at: ev.at, listener: ear });
        particles.burst({ ...ev.at, y: ev.at.y + 0.2 }, ['#7dffb0', '#ffffff'], 12, 2, 0.04, 0.4, -1);
        break;
      case 'plateUp':
        sound.play('select', { volume: 0.3, rate: 0.6, at: ev.at, listener: ear });
        break;
      case 'gateOpen':
        sound.play('door', { volume: 0.6 });
        break;
      case 'gateShut':
        sound.play('door', { volume: 0.5, rate: 0.8 });
        break;
      case 'depthShrug':
        sound.play('land', { volume: 0.8, rate: 0.6 });
        shake = Math.max(shake, 0.25);
        particles.burst(ev.at, ['#9adfff', '#ffffff', '#3a3f48'], 16, 4, 0.06, 0.5, 6);
        if (ev.slow) hud.say('TOO SLOW', 1.2);
        if (ev.slow || !said.has('depthShrug')) dialogue.radio(ev.slow ? DEPTHWORKS.slow : DEPTHWORKS.shrug, true);
        said.add('depthShrug');
        break;
      case 'fieldScrub':
        works?.scrub(ev.at);
        sound.play('glitch', { volume: 0.5, rate: 1.6 });
        particles.burst({ ...ev.at, y: ev.at.y + 1 }, ['#ff6a5a', '#ffffff'], 16, 3, 0.04, 0.4, 0);
        hud.note('SCRUBBED', 'the field wiped your viewports', 2, '#ff8a7a');
        break;
      case 'cubeScrubbed':
        works?.scrub(ev.at);
        sound.play('glitch', { volume: 0.55, rate: 1.1, at: ev.at, listener: ear });
        particles.burst(ev.at, ['#ff6a5a', '#ffe040', '#ffffff'], 20, 3, 0.05, 0.5, 0);
        particles.burst(ev.home, ['#ffa030', '#ffffff'], 12, 2, 0.05, 0.4, 0);
        break;
      case 'depthWindup':
        sound.synth('rumble', { volume: 0.6 });
        break;
      case 'depthRing':
        sound.play('whoosh', { volume: 0.8, rate: 0.5 });
        if (!said.has('depthRing')) {
          said.add('depthRing');
          dialogue.radio(DEPTHWORKS.ring, true);
        }
        break;
      case 'depthMarked':
        sound.play('glitch', { volume: 0.45, rate: 1.7, at: ev.at, listener: ear, facing: sim.player.yaw });
        if (!said.has('depthMarked')) {
          said.add('depthMarked');
          dialogue.radio(DEPTHWORKS.marked, true);
        }
        break;
      case 'depthColumn':
        particles.burst({ ...ev.at, y: ev.at.y + 0.3 }, ['#dff6ff', '#9adfff', '#ffffff'], 16, 6, 0.1, 0.4, 6);
        sound.play('zap', { volume: 0.6, rate: 0.6, at: ev.at, listener: ear, facing: sim.player.yaw });
        break;
      case 'depthOpened':
        sound.play('door', { volume: 0.8, rate: 0.7 });
        hud.say(sim.boss && depthAct(sim.boss) === 3 ? 'WIDE OPEN' : 'HATCH OPEN', 1.4);
        if (sim.boss && depthAct(sim.boss) === 3) {
          if (!said.has('depthWide')) dialogue.radio(DEPTHWORKS.wide, true);
          said.add('depthWide');
        } else if (!said.has('depthOpened')) {
          said.add('depthOpened');
          dialogue.radio(DEPTHWORKS.opened, true);
        }
        break;
      case 'depthShut':
        sound.play('door', { volume: 0.6, rate: 0.9 });
        break;
      case 'depthFlush':
        hud.say('Z-FIGHT', 1.6);
        shake = Math.max(shake, 0.25);
        if (!said.has('depthFlush')) {
          said.add('depthFlush');
          dialogue.radio(DEPTHWORKS.flush, true);
        }
        break;
      case 'depthHit':
        particles.burst(ev.at, ['#ffc040', '#ffffff', '#9adfff'], 30, 7, 0.12, 0.7, 2);
        sound.play('weakHit');
        sound.play('explode', { volume: 0.6, rate: 1.2 });
        shake = Math.max(shake, 0.5);
        rumble(input.padDevice, 300, 0.8, 0.5);
        if (ev.left > 0 && !said.has(`depthHit${ev.left}`)) {
          said.add(`depthHit${ev.left}`);
          dialogue.radio(ev.left === 4 ? DEPTHWORKS.actTwo : ev.left === 2 ? DEPTHWORKS.actThree : ev.left === 1 ? DEPTHWORKS.last : ev.left === 3 ? DEPTHWORKS.half : DEPTHWORKS.hit, true);
        }
        break;
      case 'depthLight':
        if (ev.what === 'aim') {
          sound.play('chargeShot', { volume: 0.6, rate: 0.6, at: ev.at, listener: ear });
          if (!said.has('depthLight')) dialogue.radio(DEPTHWORKS.lit, true);
          said.add('depthLight');
        } else if (ev.what === 'lit') {
          sound.play('zap', { volume: 0.9, rate: 0.5, at: ev.at, listener: ear });
          sound.synth('rumble', { volume: 0.7 });
          shake = Math.max(shake, 0.2);
        } else {
          sound.play('glitch', { volume: 0.9, rate: 0.6 });
          particles.burst(ev.at, ['#ffb040', '#ffffff', '#ff7a2a'], 40, 9, 0.12, 0.8, 2);
        }
        break;
      case 'depthDived':
        hud.say('DIRECT HIT', 1.4);
        sound.synth('clang', { volume: 0.9 });
        particles.burst(ev.at, ['#ffc040', '#ffffff', '#ff7a2a'], 50, 12, 0.14, 0.9, 6);
        shake = Math.max(shake, 0.8);
        break;
      case 'sorter': sorterCue(ev.what, ev.at, ear); break;
      case 'depthPlate':
        // The cinematic: a plate up out of the floor into its place
        sound.play('door', { volume: 0.55, rate: 0.6 + ev.i * 0.08, at: ev.at, listener: ear });
        particles.burst(ev.at, ['#9adfff', '#ffffff'], 8, 3, 0.05, 0.35, 0);
        shake = Math.max(shake, 0.08);
        break;
      case 'depthLid':
        sound.play('punchBlock', { volume: 0.8, rate: 0.6, at: ev.at, listener: ear });
        sound.synth('clang', { volume: 0.6 });
        shake = Math.max(shake, 0.2);
        break;
      case 'depthEye':
        sound.play('chargeShot', { volume: 0.5, rate: 0.7 });
        particles.burst(ev.at, ['#dff6ff', '#ffffff'], 14, 3, 0.06, 0.4, 0);
        break;
      case 'depthSorted':
        sound.play('glitch', { volume: 0.5, rate: 1.7, at: ev.at, listener: ear });
        break;
      case 'depthBurst':
        // Broken: its armour bursts off the top
        particles.burst(ev.at, ['#ffc040', '#ffffff', '#9adfff'], 40, 8, 0.14, 1.2, 1);
        sound.play('explode', { volume: 0.8, rate: 0.9 });
        shake = Math.max(shake, 0.6);
        rumble(input.padDevice, 400, 0.7, 0.6);
        break;
      case 'depthShed':
        // ...and a plate thrown off, top first, down the scale
        particles.burst(ev.at, ['#9adfff', '#ffffff', '#5a6470'], 14, 5, 0.08, 0.6, 1);
        sound.play('punchBlock', { volume: 0.7, rate: 1.3 - ev.i * 0.08, at: ev.at, listener: ear });
        shake = Math.max(shake, 0.2);
        break;
      case 'depthDown':
        // The last of it down: one great crash, a ring of dust across the floor
        for (let i = 0; i < 3; i++) particles.burst({ ...ev.at, y: ev.at.y + 0.5 }, ['#ffffff', '#9adfff', '#8a929c'], 30, 4 + i * 4, 0.16, 1.6, 0);
        sound.play('explode');
        sound.play('crumble', { volume: 0.8, rate: 0.7 });
        shake = Math.max(shake, 0.8);
        rumble(input.padDevice, 700, 1, 0.8);
        break;
      case 'depthClang':
        sound.play(ev.slow ? 'land' : 'punchBlock', { volume: 0.7, at: ev.at, listener: ear, facing: sim.player.yaw });
        if (!ev.slow) particles.burst(ev.at, ['#ffffff', '#c9cfd8'], 8, 4, 0.05, 0.25, 4);
        if (!said.has('depthClang')) {
          said.add('depthClang');
          dialogue.radio(DEPTHWORKS.clang, true);
        }
        break;
      case 'strikeMarked': particles.burst({ ...ev.at, y: ev.at.y + 0.1 }, ZAP, 6, 2, 0.05, 0.3, 0); break;
      case 'bolt': {
        particles.burst({ ...ev.at, y: ev.at.y + 0.2 }, ZAP, 18, 7, 0.08, 0.5, 6);
        const p = sim.player.pos;
        if (Math.hypot(p.x - ev.at.x, p.z - ev.at.z) < 8) shake = Math.max(shake, 0.25);
        sound.play('zap', { at: ev.at, listener: ear });
        break;
      }
      case 'weaponGot': {
        const w = WEAPONS[ev.id];
        hud.say(`YOU GOT ${w.name}`, VICTORY_TIME);
        hud.note(w.blurb.toUpperCase(), '', VICTORY_TIME, w.light);
        break;
      }
      case 'weaponSwitched': {
        const w = WEAPONS[ev.id];
        dress(ev.id);
        hud.note(w.name, w.blurb, 1.4, w.light);
        sound.play('select', { volume: 0.5 });
        break;
      }
      case 'noEnergy': hud.note('NO ENERGY', '', 0.8, '#ff5a3c'); break;
      case 'ringUp': sound.play('zap', { volume: 0.6 }); break;
      case 'ringThrown': sound.play('whoosh', { volume: 0.6 }); break;
      case 'ringGone': particles.burst(ev.at, SPARK, 8, 4, 0.05, 0.3, 4); break;
      case 'splash':
        particles.burst(ev.at, WATER, 14, 4, 0.07, 0.5, 8);
        sound.play('splash', { volume: 0.5 });
        break;
      case 'swim': {
        const jet = ev.what === 'jet', at = { x: ev.at.x, y: ev.at.y + 0.6, z: ev.at.z };
        particles.burst(at, WATER, jet ? 26 : 5, jet ? 5 : 1.6, jet ? 0.08 : 0.06, jet ? 0.7 : 0.6, -3);
        sound.play(jet ? 'whoosh' : 'bubble', { volume: jet ? 0.65 : 0.22, rate: jet ? 0.7 : 0.75 + Math.random() * 0.2 });
        if (jet) {
          dashKick = Math.max(dashKick, 9);
          speedLines.burst(0.7);
          rumble(input.padDevice, 120, 0.3, 0.5);
        }
        break;
      }
      case 'skin':
        // One of FACE's, letting go: hexes, and the dark behind it
        particles.burst(ev.at, ['#5fe0ff', '#bff4ff', '#ffffff'], 60, 9, 0.12, 1, 0);
        sound.play('crumble', { volume: 0.9, rate: 1.5, at: ev.at, listener: ear, reach: 30 });
        sound.play('glitch', { volume: 0.5, rate: 1.3 });
        if (ev.group === 'skin1') dialogue.radio(MISSION3.opened, true);
        break;
      case 'deep': {
        const near = Math.max(0, 1 - Math.hypot(ev.at.x - ear.x, ev.at.y - ear.y, ev.at.z - ear.z) / 50);
        if (ev.what === 'wake') {
          sound.synth('bay', { volume: 1, rate: 0.5, at: ev.at, listener: ear, reach: 30 });
          sound.play('die', { volume: 0.7, rate: 0.35 });
          shake = Math.max(shake, 0.5);
          rumble(input.padDevice, 700, 0.9, 0.7);
          hud.note('LURE', 'that was never a pylon · swim', 3, '#c8ff4a');
          dialogue.radio(MISSION3.lure, true);
        } else if (ev.what === 'bite') {
          sound.play('punch', { volume: 1, rate: 0.6 });
          shake = Math.max(shake, 0.5);
          rumble(input.padDevice, 300, 1, 0.7);
        } else if (ev.what === 'hall') dialogue.radio(MISSION3.charge, true);
        else if (ev.what === 'aim') sound.synth('whistle', { volume: 0.5, rate: 0.5, at: ev.at, listener: ear, reach: 40 });
        else if (ev.what === 'charge') {
          sound.synth('bay', { volume: 1, rate: 0.8, at: ev.at, listener: ear, reach: 40 });
          sound.play('whoosh', { volume: 1, rate: 0.4 });
        } else if (ev.what === 'miss' || ev.what === 'gate') {
          const gate = ev.what === 'gate';
          particles.burst(ev.at, gate ? ['#ffb84a', '#ffe8b0', '#ffffff'] : ['#7c93a0', '#c8b48a', '#ffffff'], 50, 10, 0.14, 0.9, 2);
          sound.play('explode', { volume: 1, rate: gate ? 0.6 : 0.45, at: ev.at, listener: ear, reach: 40 });
          if (gate) {
            sound.play('crumble', { volume: 0.9, rate: 1.3 });
            undersea?.struck();
            hud.say(sim.deep!.lure!.hits === 1 ? "THE GATE'S CRACKED" : 'ONE MORE', 1.6);
          } else if (!said.has('miss')) {
            said.add('miss');
            dialogue.radio(MISSION3.miss, true);
          }
          shake = Math.max(shake, 0.2 + near * 0.5);
          rumble(input.padDevice, 350, 0.9, 0.5);
        } else if (ev.what === 'stuck') {
          particles.burst(ev.at, ['#ffb84a', '#ffe8b0', '#5fe0ff', '#ffffff'], 120, 14, 0.16, 1.4, 2);
          sound.play('explode', { volume: 1, rate: 0.4 });
          sound.play('crumble', { volume: 1, rate: 0.8 });
          shake = Math.max(shake, 0.8);
          hitStop = Math.max(hitStop, 0.08);
          rumble(input.padDevice, 600, 1, 0.8);
          dialogue.radio(MISSION3.stuck, true);
        } else if (ev.what === 'flood') {
          sound.synth('rumble', { volume: 1 });
          sound.play('splash', { volume: 1, rate: 0.35 });
          shake = Math.max(shake, 0.6);
          rumble(input.padDevice, 900, 0.8, 0.6);
          dialogue.radio(MISSION3.flood, true);
        } else if (ev.what === 'full') sound.play('splash', { volume: 0.8, rate: 0.5 });
        break;
      }
      case 'bubbleBurst':
        particles.burst(ev.at, WATER, 12, 5, 0.07, 0.35, 0);
        sound.play('bubble', { volume: 0.7, rate: 0.8, at: ev.at, listener: ear });
        break;
      case 'rangeStart':
        // The count: 3, 2, 1 (the rest in the frame), then GO
        rangeCount = RANGE.countdown;
        rangeHold = 0;
        hud.say(String(rangeCount), 0.9);
        sound.play('select', { volume: 0.6 });
        if (!save.met.includes('range')) {
          save.met.push('range');
          storeSave(save);
          hud.note('THE RANGE', `break all ${ev.n} targets, quick as you can · the steel-rimmed ones only to the Edge Blade · beat ${RANGE.medals.map((m) => `${m.name.toLowerCase()} ${m.time}s`).reverse().join(', ')}`, 7, '#e83a3a');
        }
        break;
      case 'coil': {
        if (ev.what === 'press') {
          sound.synth('clang', { volume: 0.35, at: ev.at, listener: ear });
          break;
        }
        if (ev.what === 'down') {
          // Down again, from a long way up
          particles.burst(ev.at, ['#c9d2dc', '#9aa6b4', '#ffffff'], 26, 6, 0.09, 0.5, 5);
          sound.play('land', { volume: 0.9, rate: 0.7 });
          shake = Math.max(shake, 0.28);
          rumble(input.padDevice, 220, 0.8, 0.5);
          break;
        }
        // Thrown: lime off the coil, a kick wide, the wind (and off the beam, all of it more)
        const big = ev.what === 'fling';
        airBursts.start({ x: ev.at.x, y: ev.at.y + 0.3, z: ev.at.z }, { colour: '#c8ff3a', reach: big ? 5 : 3 });
        particles.burst(ev.at, ['#c8ff3a', '#f4ffd8', '#ffffff'], big ? 50 : 26, big ? 12 : 8, 0.09, 0.6, 4);
        sound.play('jump', { volume: 1, rate: big ? 0.45 : 0.6 });
        sound.play('whoosh', { volume: big ? 1 : 0.7, rate: big ? 0.5 : 0.8 });
        dashKick = Math.max(dashKick, big ? 20 : 12);
        speedLines.burst(1);
        shake = Math.max(shake, big ? 0.35 : 0.14);
        rumble(input.padDevice, big ? 400 : 200, 0.7, 0.9);
        break;
      }
      case 'chase': {
        // VERTEX, on ahead of you
        const far = Math.hypot(ev.at.x - ear.x, ev.at.y - ear.y, ev.at.z - ear.z), near = Math.max(0, 1 - far / 45);
        if (ev.what === 'hop') sound.play('jump', { volume: 0.7, rate: 0.55, at: ev.at, listener: ear });
        else if (ev.what === 'land') {
          sound.play('land', { volume: 0.7, rate: 0.8, at: ev.at, listener: ear });
          particles.burst(ev.at, ['#c9d2dc', '#9aa3ad'], 10, 4, 0.07, 0.4, 3);
          springTown?.crack(ev.at, 0.6);
        } else if (ev.what === 'stomp' || ev.what === 'heavy') {
          const heavy = ev.what === 'heavy';
          particles.burst(ev.at, heavy ? ['#c9d2dc', '#8a8e98', '#ffffff'] : ['#ff5a1f', '#ffb03a', '#c9d2dc'], heavy ? 40 : 18, heavy ? 10 : 7, 0.1, 0.7, 5);
          sound.play('explode', { volume: heavy ? 0.9 : 0.55, rate: heavy ? 0.6 : 0.8, at: ev.at, listener: ear });
          if (!heavy) sound.synth('erupt', { volume: 0.3, at: ev.at, listener: ear });
          shake = Math.max(shake, (heavy ? 0.45 : 0.22) * near);
          rumble(input.padDevice, 200, near * 0.8, near * 0.5);
          springTown?.crack(ev.at, 1.2);
        } else if (ev.what === 'topple') {
          sound.synth('clang', { volume: 0.9, at: ev.at, listener: ear });
          sound.play('crumble', { volume: 0.8, rate: 0.5 });
          dialogue.radio(MISSION1.topple, true);
        } else {
          // The sign's down: all sixteen metres of it, flat
          sound.play('explode', { volume: 1, rate: 0.5 });
          sound.play('crumble', { volume: 0.9, rate: 0.7 });
          for (const z of [SIGN.z - 3, SIGN.z - 8, SIGN.far + 1]) for (const x of [-SIGN.half, SIGN.half]) particles.burst({ x, y: 4, z }, ['#c9d2dc', '#9aa6b4', '#ffe08a'], 18, 6, 0.12, 0.8, 4);
          shake = Math.max(shake, 0.5);
          rumble(input.padDevice, 400, 0.9, 0.6);
          hitStop = Math.max(hitStop, 0.05);
        }
        break;
      }
      case 'drift':
        // Caught by a gravity band: a whoosh, a puff of violet
        sound.play('whoosh', { volume: 0.6, rate: ev.lift ? 0.7 : 1 });
        particles.burst(ev.at, ['#b07aff', '#e0c8ff'], 10, 3, 0.06, 0.4, 2);
        break;
      case 'rangeGo':
        hud.say('GO!', 1);
        sound.play('ready', { volume: 0.8 });
        break;
      case 'rangeHit':
        particles.burst(ev.at, ['#e83a3a', '#f4f0e8', '#ffd23f'], 14, 5, 0.07, 0.4, 8);
        sound.play('enemyDie', { volume: 0.5, rate: 1.3, at: ev.at, listener: ear });
        break;
      case 'rangeDone': {
        const { best, record } = bestOf(save.rangeBest, ev.time);
        save.rangeBest = best;
        let extra = record ? 'A NEW BEST' : `BEST ${best.toFixed(2)}s`;
        let pay = 0;
        if (!save.met.includes('rangeClear')) {
          // The first clear: Rivet's bolts
          save.met.push('rangeClear');
          pay += RANGE.firstClear;
        }
        // Each time beaten the first time pays too (beating silver pays bronze's, if it's not been had)
        const got = medalFor(ev.time);
        for (const m of RANGE.medals) {
          if (!got || m.time < got.time || save.met.includes(`range-${m.id}`)) continue;
          save.met.push(`range-${m.id}`);
          pay += m.bolts;
        }
        if (pay) {
          save.bolts += pay;
          extra += ` · +${pay} BOLTS`;
        }
        storeSave(save);
        rangeHold = 5; // the clock stays up a while, stopped
        hud.say(`${ev.time.toFixed(2)}s`, 3);
        hud.note(got ? `RANGE CLEAR · ${got.name}` : 'RANGE CLEAR', extra, 5, got?.colour ?? '#ffd23f');
        sound.play('checkpoint', { volume: 0.8 });
        break;
      }
      case 'seek':
        seekCue(ev, ear);
        break;
      case 'ball':
        ballCue(ev, ear);
        break;
      case 'rangeOut':
        rangeHold = 3;
        hud.say('TIME', 2);
        sound.play('die', { volume: 0.4 });
        break;
      case 'boltsGot':
        // Bolts for Rivet's bench (kept at once: a retry doesn't lose them)
        save.bolts += ev.n;
        storeSave(save);
        sound.play('pickup', { volume: 0.35, rate: 1.6 + Math.random() * 0.2 });
        particles.burst(ev.at, ['#e8c060', '#fff6c0'], ev.n > 3 ? 24 : 5, 2.5, 0.05, 0.4, 4);
        break;
      case 'stageDone':
        if (chapter === 'mission9') {
          ending();
          break;
        }
        if (chapter === 'mission1' || chapter === 'mission2' || chapter === 'mission3' || chapter === 'mission4' || chapter === 'mission5' || chapter === 'mission6' || chapter === 'mission7' || chapter === 'depthworks' || chapter === 'mission8' || chapter === 'walker' || chapter === 'vantage' || chapter === 'railyard') {
          arriving = replaying ? null : chapter;
          beamHome = true; // (he beamed out: he beams in)
          loadChapter('hub');
          play();
        } else toTitle();
        break;
      case 'toolGot': {
        const t = TOOLS[ev.id];
        // Yours, but Rivet fits it back home (a mission played again has nothing new)
        if (!save.tools.includes(ev.id)) {
          save.tools.push(ev.id);
          if (chapter) save.fitting.push(ev.id);
        }
        if (chapter && !save.done.includes(chapter)) save.done.push(chapter);
        save.chapter = 'hub';
        storeSave(save);
        if (!chapter) hero.forge(ev.id);
        hud.say(HELD_TOOLS.includes(ev.id) ? `${t.name}: YOURS TO KEEP` : `YOU GOT ${t.name}`, VICTORY_TIME);
        hud.note(t.blurb.toUpperCase(), chapter && !HELD_TOOLS.includes(ev.id) ? 'take it home: Rivet will fit it' : toolHow(ev.id), VICTORY_TIME, t.colour);
        dialogue.radio(chapter === 'mission7' ? MISSION7.won : chapter === 'mission6' ? MISSION6.won : chapter === 'mission5' ? MISSION5.won : chapter === 'mission4' ? MISSION4.won : chapter === 'mission3' ? MISSION3.won : chapter === 'mission2' ? MISSION2.won : MISSION1.won);
        if (ev.id === 'aegisShell') hud.setShell(sim.shell);
        break;
      }
      case 'broken': {
        storyMeshes.gone(ev.group);
        cutCity?.show(ev.group, false);
        miniMeshes?.collapse(ev.group, ev.fall);
        if (chapter === 'walker') {
          // A rampage: everything brought down close on the heels of the last
          rampage.n++;
          rampage.t = RAMPAGE_WINDOW;
        }
        if (ev.group === 'glass') {
          // The skylight, all of it, and the floor out from under you
          springTown?.shatter(ev.at);
          for (let k = 0; k < 5; k++) sound.play('crumble', { volume: 0.8, rate: 1.3 + k * 0.15 });
          sound.play('whoosh', { volume: 0.8, rate: 0.5 });
          shake = Math.max(shake, 0.6);
          hitStop = Math.max(hitStop, 0.07);
          dashKick = Math.max(dashKick, 14);
          dialogue.radio(MISSION1.glass, true);
        }
        const b = ev.boxes[0];
        const mid = b ? { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 } : ev.at;
        for (const box of ev.boxes) {
          // (SCALE's town: dust and brick, more for a bigger building)
          if (chapter === 'walker') particles.burst({ x: (box.min.x + box.max.x) / 2, y: box.max.y * 0.6, z: (box.min.z + box.max.z) / 2 }, ['#d8c8b0', '#b84a3a', '#f4ead8', '#8a8e96'], Math.min(40, 8 + Math.round((box.max.y - box.min.y) * 6)), 4 + (box.max.y - box.min.y), 0.08, 0.7, 6);
          else particles.burst({ x: (box.min.x + box.max.x) / 2, y: box.max.y * 0.6, z: (box.min.z + box.max.z) / 2 }, ['#f2b233', '#1a1a1a', '#ffffff', '#9aa3ad'], 30, 8, 0.14, 1, 0);
        }
        shake = Math.max(shake, 0.3);
        sound.play('explode', { volume: 0.8, at: mid, listener: ear });
        sound.play('crumble', { volume: 0.7, at: mid, listener: ear });
        break;
      }
      case 'chipped':
        chipWall(ev.at);
        particles.burst(ev.at, ['#f2b233', '#1a1a1a', '#ffffff'], 6, 4, 0.06, 0.3, 6);
        sound.play('punchBlock', { volume: 0.35, at: ev.at, listener: ear });
        break;
      case 'sweepWarn':
        // The next stretch of it trembles: it's about to go
        sound.synth('rumble', { volume: 0.5 });
        for (const g of ev.groups) {
          shaking.set(g, sim.time + SWEEP.warn + 0.5);
          cutCity?.tremble(g);
        }
        if (!said.has('sweepWarn')) {
          said.add('sweepWarn');
          dialogue.radio(MISSION2.warn, true);
        }
        break;
      case 'sweepGone': {
        // Nearer, louder: a slice you feel, then it all coming down
        const near = Math.max(0.25, 1 - (sim.sweep?.gap ?? 40) / 45);
        sound.play('whoosh', { volume: 0.5 + near * 0.4, rate: 0.35 });
        sound.play('crumble', { volume: 0.35 + near * 0.6, rate: 0.55 });
        shake = Math.max(shake, 0.06 + near * 0.26);
        rumble(input.padDevice, 300, near * 0.6, near * 0.4);
        break;
      }
      case 'cut': {
        // Sliced through: off it slides (from where it was cut)
        storyMeshes.gone(ev.group);
        const w = sim.sweep;
        const at = w && !ev.group.startsWith('sq') ? wayAt(w.spec, w.s) : sim.player.pos;
        cutCity?.cut(ev.group, ev.boxes, at);
        shaking.delete(ev.group);
        const b = ev.boxes[0];
        if (b?.loose) {
          const mid = { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 };
          particles.burst(mid, ['#ff3048', '#c8b8a8', '#ffffff'], 16, 4, 0.09, 0.6, 8);
          sound.play('crumble', { volume: 0.6, rate: 1.2, at: mid, listener: ear });
        }
        break;
      }
      case 'looseShake':
        shaking.set(ev.group, sim.time + 1);
        particles.burst(ev.at, ['#ff3048', '#ffffff'], 8, 3, 0.05, 0.3, 4);
        sound.play('punchBlock', { volume: 0.6, rate: 0.7, at: ev.at, listener: ear });
        break;
      case 'slice':
        sound.play('whoosh', { volume: 0.7, rate: ev.runs ? 0.55 : 0.85, at: ev.at, listener: ear });
        if (!ev.runs) sound.synth('clang', { volume: 0.25, at: ev.at, listener: ear });
        break;
      case 'coreHit':
        particles.burst(ev.at, ['#5fe0ff', '#ffffff'], 8, 4, 0.06, 0.3, 0);
        sound.play('deflect', { volume: 0.6, rate: 1.5 + (CORE.hp - ev.left) * 0.15, at: ev.at, listener: ear });
        break;
      case 'coreBroken':
        // Shattered: crystal flying, a flash, a crack of glass
        particles.burst(ev.at, ['#5fe0ff', '#ffffff', '#bff4ff', '#2a3a44'], 40, 7, 0.1, 0.9, 2);
        impacts.spawn(ev.at, '#5fe0ff');
        sound.play('crumble', { volume: 0.8, rate: 1.4, at: ev.at, listener: ear });
        sound.play('glitch', { volume: 0.4, rate: 1.6 });
        shake = Math.max(shake, 0.15);
        hud.say(`PYLON DOWN ${ev.broken}/${ev.total}`, 1.4);
        if (sim.deep?.spec.skins.some((k) => k.core === ev.index)) break; // (what it was holding shut says more)
        dialogue.radio(sim.coresStanding === 0 && sim.coresLost === 0 ? MISSION3.all : CORE_BROKEN[Math.floor(Math.random() * CORE_BROKEN.length)]);
        break;
      case 'coreLost':
        particles.burst(ev.at, ['#5fe0ff', '#1a2440', '#ffffff'], 16, 4, 0.08, 0.5, 0);
        sound.play('enemyDie', { volume: 0.7, rate: 1.3, at: ev.at, listener: ear });
        hud.say('A CORE WAS TAKEN', 1.6);
        dialogue.radio(MISSION3.lost);
        break;
      case 'panelHit':
        particles.burst(ev.at, ['#5fe0ff', '#ffffff'], 6, 4, 0.05, 0.2, 0);
        sound.play('deflect', { volume: 0.45, rate: 1.3, at: ev.at, listener: ear });
        faceMesh.flash(ev.at);
        break;
      case 'panelBroke':
        particles.burst(ev.at, ['#5fe0ff', '#bff4ff', '#ffffff'], 18, 7, 0.08, 0.5, 2);
        sound.play('punchBlock', { volume: 0.7, rate: 1.2, at: ev.at, listener: ear });
        if (!said.has('hint')) {
          said.add('hint');
          dialogue.radio(MISSION3.hint);
        }
        break;
      case 'podLaunch':
        particles.burst(ev.from, ['#5fe0ff', '#ffffff'], 6, 5, 0.06, 0.3, 0);
        sound.play('whoosh', { volume: 0.5, rate: 1.4, at: ev.from, listener: ear });
        break;
      case 'podLatched':
        particles.burst(ev.at, ['#5fe0ff', '#9ab8c4'], 8, 3, 0.05, 0.3, 0);
        sound.play('land', { volume: 0.5, rate: 1.6, at: ev.at, listener: ear });
        if (!said.has('pods') && !sim.boss?.face?.fortified) {
          said.add('pods');
          dialogue.radio(MISSION3.pods, true);
        }
        break;
      case 'podAim':
        sound.play('ready', { volume: 0.35, rate: 1.8, at: ev.at, listener: ear });
        break;
      case 'podPopped':
        particles.burst(ev.at, ev.anchor ? ['#ffd060', '#ffffff', '#8a5a00'] : ['#5fe0ff', '#ffffff', '#2a3a44'], ev.anchor ? 22 : 12, ev.anchor ? 6 : 4, 0.07, 0.5, 2);
        sound.play(ev.anchor ? 'explode' : 'enemyDie', { volume: ev.anchor ? 0.7 : 0.55, rate: ev.anchor ? 1.2 : 1.5, at: ev.at, listener: ear });
        if (ev.anchor && ev.left > 0) hud.say(`${ev.left} ANCHOR${ev.left > 1 ? 'S' : ''} LEFT`, 1.2);
        break;
      case 'faceFortify':
        particles.burst(ev.at, ['#ffd060', '#ffffff'], 30, 7, 0.08, 0.6, 0);
        sound.play('glitch', { volume: 0.7, rate: 0.7, at: ev.at, listener: ear });
        shake = Math.max(shake, 0.25);
        hud.note('FORTIFIED', 'shoot down its anchors', 2, '#ffd060');
        if (!said.has('fortify')) {
          said.add('fortify');
          dialogue.radio([...MISSION3.half, ...MISSION3.anchors], true);
        } else dialogue.radio(MISSION3.again, true);
        break;
      case 'faceBurst':
        particles.burst(ev.at, ['#ffd060', '#5fe0ff', '#ffffff'], 50, 10, 0.1, 0.8, 3);
        sound.play('explode', { volume: 0.9, rate: 0.8, at: ev.at, listener: ear });
        shake = Math.max(shake, 0.5);
        hud.note('EXPOSED', '', 1.4, '#5fe0ff');
        if (!said.has('burst')) {
          said.add('burst');
          dialogue.radio(MISSION3.burst, true);
        }
        break;
      case 'faceCue': {
        const w = ev.what, hot = ['#ff5a3a', '#ffb08a', '#ffffff'];
        if (w === 'tuck') {
          sound.synth('clang', { volume: 0.7, rate: 0.6, at: ev.at, listener: ear, reach: 20 });
          if (!said.has('roll')) {
            said.add('roll');
            dialogue.radio(MISSION3.roll, true);
          }
        } else if (w === 'roll') sound.synth('rumble', { volume: 0.8, at: ev.at, listener: ear, reach: 20 });
        else if (w === 'bounce') {
          particles.burst(ev.at, hot, 18, 7, 0.09, 0.5, 4);
          sound.play('land', { volume: 1, rate: 0.5, at: ev.at, listener: ear, reach: 20 });
          shake = Math.max(shake, 0.25);
        } else if (w === 'crack') {
          particles.burst(ev.at, ['#5fe0ff', '#bff4ff', '#ffffff'], 70, 12, 0.13, 1, 4);
          sound.play('crumble', { volume: 1, rate: 0.8 });
          sound.synth('clang', { volume: 0.9 });
          shake = Math.max(shake, 0.6);
          hitStop = Math.max(hitStop, 0.07);
          rumble(input.padDevice, 350, 0.9, 0.7);
          hud.note('CRACKED OPEN', '', 1.4, '#5fe0ff');
          if (!said.has('cracked')) {
            said.add('cracked');
            dialogue.radio(MISSION3.cracked, true);
          }
        } else if (w === 'mask') {
          sound.play('glitch', { volume: 0.9, rate: 0.5 });
          sound.synth('rumble', { volume: 1 });
          particles.burst(ev.at, hot, 60, 12, 0.12, 1, 0);
          shake = Math.max(shake, 0.4);
          dialogue.radio(MISSION3.mask, true);
        } else if (w === 'made') {
          sound.synth('horn', { volume: 0.8, rate: 0.6 });
          shake = Math.max(shake, 0.5);
          hud.note('THE MASK', 'through the gap · then its mouth', 2.6, '#ff6a3a');
        } else if (w === 'aim') sound.play('ready', { volume: 0.7, rate: 0.6 });
        else if (w === 'press') sound.play('whoosh', { volume: 1, rate: 0.45 });
        else if (w === 'pressed') {
          sound.play('whoosh', { volume: 0.7, rate: 1.5 });
          speedLines.burst(0.5);
        } else if (w === 'shout') {
          sound.synth('bay', { volume: 0.9, rate: 0.9, at: ev.at, listener: ear, reach: 30 });
          shake = Math.max(shake, 0.35);
          if (!said.has('shout')) {
            said.add('shout');
            dialogue.radio(MISSION3.shout, true);
          }
        } else if (w === 'fan') sound.play('enemyShot', { volume: 0.9, rate: 0.6, at: ev.at, listener: ear, reach: 20 });
        else sound.synth('clang', { volume: 0.5, rate: 0.7, at: ev.at, listener: ear, reach: 20 });
        break;
      }
      case 'faceScan':
        sound.play('ready', { volume: 0.6, rate: 0.7, at: ev.at, listener: ear });
        if (!said.has('scan')) {
          said.add('scan');
          dialogue.radio(MISSION3.scan, true);
        }
        break;
      case 'faceSweep':
        sound.play('zap', { volume: 0.7, rate: 1.4, at: ev.at, listener: ear });
        break;
      case 'faceScanHit':
        particles.burst(ev.at, ['#e8ffff', '#5fe0ff'], 12, 5, 0.06, 0.4, 0);
        break;
      case 'facePulse':
        particles.burst(ev.at, ['#5fe0ff', '#ffffff'], 20, 6, 0.08, 0.4, 0);
        sound.play('zap', { volume: 0.7, rate: 0.6, at: ev.at, listener: ear });
        shake = Math.max(shake, 0.15);
        break;
      case 'shellHit': {
        hud.flashHurt();
        sound.play(ev.broke ? 'punchBlock' : 'deflect', { volume: 0.6, rate: 1.4 });
        hero.shellHit(ev.broke);
        // It takes it: a ring of the shell's light bursts out round him, sparks thrown off it, a deep clang under
        // the deflect, a jolt. It breaks: shards of it fly, a crash, a hitch in time, a harder jolt and rumble
        const c = sim.chest();
        if (ev.broke) {
          hud.note('SHELL DOWN', '', 0.8, '#5fe0ff');
          particles.burst(c, ['#ff6a7a', '#5fe0ff', '#ffffff'], 30, 7, 0.08, 0.5, 8);
          sound.play('crumble', { volume: 0.5, rate: 1.6 });
          sound.play('glitch', { volume: 0.35, rate: 1.2 });
          hitStop = Math.max(hitStop, SHELL_BREAK_STOP);
          shake = Math.max(shake, 0.14);
          rumble(input.padDevice, 220, 0.8, 0.6);
        } else {
          airBursts.start(c, { colour: TOOLS.aegisShell.colour, reach: 2, jet: false });
          particles.burst(c, [TOOLS.aegisShell.colour, '#ffffff'], 14, 5, 0.05, 0.25, 0);
          sound.play('punchBlock', { volume: 0.4, rate: 0.75 });
          shake = Math.max(shake, 0.06);
          rumble(input.padDevice, 90, 0.3, 0.4);
        }
        break;
      }
      case 'shellFull':
        // Whole again: a ring of its light sweeps up round him, a chime with a hum under it
        hero.shellFull();
        airBursts.start({ ...sim.player.pos, y: sim.player.pos.y + 0.1 }, { colour: TOOLS.aegisShell.colour, reach: 1.6, jet: false });
        sound.play('checkpoint', { volume: 0.4, rate: 1.4 });
        sound.play('chargeShot', { volume: 0.2, rate: 1.7 });
        rumble(input.padDevice, 60, 0.1, 0.2);
        break;
      case 'spotted':
        sound.play('select', { volume: 0.9, rate: 0.6 });
        rumble(input.padDevice, 120, 0.4, 0.2);
        if (!said.has('spotted')) {
          said.add('spotted');
          dialogue.radio(MISSION4.spotted);
        }
        break;
      case 'alarm':
        if (!ev.woke.length) break;
        sound.play('zap', { volume: 0.8, rate: 0.35 });
        sound.play('select', { volume: 0.7, rate: 0.45 });
        hud.say('ALARM!', 1.2);
        for (const at of ev.woke) particles.burst(at, ['#ff3b3b', '#ffcf3a', '#ffffff'], 14, 5, 0.08, 0.5, 2);
        if (!said.has('alarm')) {
          said.add('alarm');
          dialogue.radio(MISSION4.alarm, true);
        }
        break;
      case 'unseen':
        if (!said.has('unseen') && said.has('spotted')) {
          said.add('unseen');
          dialogue.radio(MISSION4.unseen);
        }
        break;
      case 'snipe':
        rayMesh.snipe(ev.from, ev.to);
        particles.burst(ev.to, ['#ffffff', '#ffcf3a', '#ff8a3a'], 16, 7, 0.08, 0.4, 2);
        rayWhite = Math.max(rayWhite, ev.hit ? 0.3 : 0);
        sound.play('zap', { volume: 1, rate: 0.5 });
        sound.play('chargeShot', { volume: 0.7, rate: 0.7, at: ev.from, listener: ear });
        shake = Math.max(shake, ev.hit ? 0.4 : 0.15);
        if (ev.hit && !said.has('hit')) {
          said.add('hit');
          dialogue.radio(MISSION4.hit);
        }
        break;
      case 'greatEye':
        if (ev.what === 'shut') { sound.play('door', { volume: 0.35, rate: 0.8 }); break; }
        if (ev.what === 'open') {
          sound.play('chargeShot', { volume: 0.9, rate: 0.4 });
          sound.play('wind', { volume: 0.5, rate: 1.7 });
          shake = Math.max(shake, 0.12);
        } else sound.play('select', { volume: 0.8, rate: 0.7 + 0.3 * (sim.watching?.eye?.ticks ?? 1) });
        break;
      case 'watcherHeard':
        sound.play('select', { volume: 0.8, rate: 0.9, at: ev.at, listener: ear });
        break;
      case 'watcherBroke':
        particles.burst(ev.at, ['#ffcf3a', '#ff5a3a', '#b08a3a', '#ffffff'], 34, 6, 0.1, 0.7, 6);
        impacts.spawn(ev.at, '#ffcf3a');
        sound.play('explode', { volume: 0.7, rate: 1.3, at: ev.at, listener: ear });
        sound.synth('clang', { volume: 0.7, at: ev.at, listener: ear });
        if (!ev.burnt) hitStop = Math.max(hitStop, 0.06);
        break;
      case 'fuseOut':
        particles.burst(ev.at, ['#ffffff', '#ffcf3a', '#9fd8ff'], 26, 6, 0.07, 0.6, 5);
        sound.play('zap', { volume: 0.9, rate: 0.6, at: ev.at, listener: ear });
        sound.play('door', { volume: 0.7, rate: 0.5 });
        hud.note('LIGHTS OUT', 'for a little while', 2, '#9fc4ff');
        sayOnce('fuseOut', MISSION4.fuseOut);
        break;
      case 'fuseBack':
        sound.play('zap', { volume: 0.5, rate: 1.3 });
        break;
      case 'mirrorTurned':
        sound.synth('clang', { volume: 0.5, at: ev.at, listener: ear });
        sound.play('door', { volume: 0.5, rate: 1.7, at: ev.at, listener: ear });
        particles.burst(ev.at, ['#ffffff', '#dfe8ff'], 8, 3, 0.06, 0.4, 0);
        break;
      case 'beamHome':
        particles.burst(ev.at, ['#ffffff', '#ffcf3a', '#ff8a3a'], 40, 6, 0.09, 0.8, 0);
        sound.play('checkpoint', { volume: 0.7, rate: 1.2 });
        sound.play('door', { volume: 0.9, rate: 0.6 });
        shake = Math.max(shake, 0.15);
        sayOnce('beamHome', MISSION4.beamHome);
        break;
      case 'beamBurn':
        particles.burst(ev.at, ['#fff4c8', '#ffcf3a', '#ff8a3a'], 16, 5, 0.07, 0.4, 0);
        sound.play('zap', { volume: 0.8, rate: 1.7 });
        break;
      case 'ghost':
        hud.note('UNSEEN', 'nothing caught you since the last checkpoint', 2.2, '#9fc4ff');
        sound.play('checkpoint', { volume: 0.35, rate: 1.6 });
        break;
      case 'ray':
        rayCue(ev.what, ev.at, ear);
        break;
      case 'lineFired':
        rayMesh.line(ev.from, ev.to);
        if (ev.miss || ev.yank) hero.lineFlick(ev.to);
        sound.play('whoosh', { volume: 0.8, rate: 1.4 });
        if (ev.miss) {
          particles.burst(ev.to, ['#ffcf3a', '#ffffff'], 6, 3, 0.05, 0.2, 0);
          if (!said.has('lineMiss')) {
            said.add('lineMiss');
            hud.note('NOTHING TO GRAB', 'aim at a glowing anchor or a small machine: the crosshair turns gold', 2.5, TOOLS.rayLine.colour);
          }
        } else {
          // It bites: a ring of gold bursts out where it struck, facing back along the line, sparks, a crack
          // and a punch; it pulls you (the view widens and the speed lines kick) or it yanks the machine (a jolt
          // and a hitch in time)
          sound.play('zap', { volume: 0.45, rate: 1.6 });
          sound.play('punch', { volume: ev.yank ? 0.6 : 0.35, rate: ev.yank ? 0.8 : 1.2 });
          const facing = Math.atan2(ev.to.x - ev.from.x, ev.to.z - ev.from.z);
          airBursts.start(ev.to, { colour: TOOLS.rayLine.colour, reach: LINE_BITE.reach, jet: false, facing });
          particles.burst(ev.to, ['#ffcf3a', '#ffffff', '#fff2a8'], 14, 5, 0.05, 0.25, 0);
          if (ev.yank) {
            hitStop = Math.max(hitStop, LINE_BITE.yankStop);
            shake = Math.max(shake, 0.08);
            rumble(input.padDevice, 120, 0.5, 0.6);
          } else {
            dashKick = Math.max(dashKick, LINE_BITE.fov);
            speedLines.burst(0.7);
            shake = Math.max(shake, 0.04);
            rumble(input.padDevice, 140, 0.25, 0.45);
          }
        }
        break;
      case 'lineEnd': rayMesh.line(null, null); break;
      case 'pipBeep':
        // Pip, from inside FOG: you find it by ear (and by its light, blinking through the fog)
        fogMesh.beep(ev.urgent);
        sound.play('pip_chirp', { volume: ev.urgent ? 1.6 : ev.dim ? 0.7 : 1.4, rate: ev.urgent ? 1.5 : ev.dim ? 0.85 : 1.15, at: ev.at, listener: ear, facing: sim.player.yaw, reach: 14 });
        break;
      case 'fog': fogCue(ev.what, ev.at, ear); break;
      case 'glow': glowCue(ev.what, ev.at, ear); break;
      case 'lanternLit':
        particles.burst(ev.at, ['#fff3b0', '#ffb060', '#ffffff'], 14, 4, 0.07, 0.5, -2);
        sound.play('zap', { volume: 0.5, rate: 0.7, at: ev.at, listener: ear });
        sound.play('checkpoint', { volume: 0.35, rate: 0.8 + ev.lit * 0.08 });
        break;
      case 'split':
        // A splitter broke in two: its pieces need meshes
        enemyMeshes.build(sim.enemies);
        particles.burst(ev.at, ['#ff60e0', '#7a3ad0', '#ffffff'], 18, 6, 0.08, 0.4);
        sound.synth('pop', { volume: 0.9, at: ev.at, listener: ear });
        break;
      case 'bombBoom': {
        particles.burst(ev.at, ['#ffffff', '#ffd23f', '#ff5a3c', '#3a3a30'], 26, 7, 0.12, 0.55, 4);
        sound.play('explode', { volume: 0.7, rate: 1.15, at: ev.at, listener: ear });
        const c = sim.chest();
        if (Math.hypot(c.x - ev.at.x, c.y - ev.at.y, c.z - ev.at.z) < 7) shake = Math.max(shake, 0.25);
        break;
      }
      case 'spawned':
        // It warps in (src/render/effects.ts WarpFx draws the column, and it forming inside)
        enemyMeshes.build(sim.enemies);
        particles.burst(ev.at, ['#ff3b9a', '#ffffff'], 10, 3, 0.06, 0.3, 0);
        sound.play('glitch', { volume: 0.45, rate: 1.4, at: ev.at, listener: ear });
        break;
      case 'edgeSlash':
        sound.play('whoosh', { volume: 0.8, rate: 0.8 + ev.combo * 0.12, at: ev.at, listener: ear });
        edgeMesh.slash(ev.combo);
        break;
      case 'edgeWave':
        particles.burst(ev.at, ['#ff5a6a', '#ffffff'], 12, 5, 0.06, 0.3, 0);
        sound.play('whoosh', { volume: 0.9, rate: ev.low ? 0.5 : 0.65, at: ev.at, listener: ear });
        break;
      case 'edgeLunge':
        sound.play('whoosh', { volume: 1, rate: 0.45, at: ev.at, listener: ear });
        particles.burst(ev.at, ['#ff5a6a', '#ffffff'], 10, 4, 0.06, 0.3, 4);
        edgeMesh.lunge();
        break;
      case 'edgeLeap':
        sound.play('whoosh', { volume: 0.7, rate: 0.4, at: ev.at, listener: ear });
        particles.burst(ev.at, ['#4a4e58', '#ff5a6a'], 14, 4, 0.08, 0.5, 6);
        break;
      case 'edgeSlam':
      case 'edgePhase': {
        const slam = ev.type === 'edgeSlam';
        particles.burst(ev.at, ['#ff5a6a', '#ffffff', '#4a4e58'], slam ? 30 : 20, 6, 0.1, 0.7, 8);
        sound.synth(slam ? 'bash' : 'erupt', { volume: 0.9, at: ev.at, listener: ear });
        const c = sim.player.pos;
        if (Math.hypot(c.x - ev.at.x, c.z - ev.at.z) < 12) shake = Math.max(shake, slam ? 0.4 : 0.3);
        rumble(input.padDevice, 220, 0.6, 0.5);
        break;
      }
      case 'edgeFeint':
        edgeMesh.feint();
        sound.play('whoosh', { volume: 0.4, rate: 1.6, at: ev.at, listener: ear });
        break;
      case 'edgeDash':
        sound.play('whoosh', { volume: 1, rate: 0.55, at: ev.at, listener: ear });
        particles.burst(ev.at, ['#4a4e58', '#ff5a6a', '#ffffff'], 12, 5, 0.07, 0.4, 4);
        edgeMesh.lunge();
        break;
      case 'edgeCounter':
        sound.synth('clang', { volume: 0.5, at: ev.at, listener: ear });
        sound.play('glitch', { volume: 0.4, rate: 1.8, at: ev.at, listener: ear });
        if (!said.has('edgeCounter')) {
          said.add('edgeCounter');
          dialogue.radio(MISSION2.counter, true);
        }
        break;
      case 'edgeRiposte':
        sound.synth('clang', { volume: 1, at: ev.at, listener: ear });
        sound.play('whoosh', { volume: 1, rate: 0.4, at: ev.at, listener: ear });
        particles.burst(ev.at, ['#ffffff', '#ff5a6a'], 16, 7, 0.06, 0.3, 0);
        edgeMesh.lunge();
        if (!said.has('edgeRiposte')) {
          said.add('edgeRiposte');
          dialogue.radio(MISSION2.riposte, true);
        }
        break;
      case 'edgeRead':
        sound.play('glitch', { volume: 0.5, rate: 2, at: ev.at, listener: ear });
        sayOnce('edgeRead', MISSION2.read);
        break;
      case 'edgeGrid':
        sound.play('chargeShot', { volume: 0.6, rate: 0.5, at: ev.at, listener: ear });
        sayOnce('edgeGrid', MISSION2.grid);
        break;
      case 'edgeGridCut':
        sound.play('whoosh', { volume: 1, rate: 0.7 });
        sound.synth('clang', { volume: 0.7 });
        shake = Math.max(shake, 0.18);
        rumble(input.padDevice, 120, 0.4, 0.5);
        break;
      case 'edgeBits':
        sound.play('whoosh', { volume: 0.8, rate: 1.3, at: ev.at, listener: ear });
        particles.burst({ ...ev.at, y: ev.at.y + 2 }, ['#ff5a6a', '#ffffff'], 16, 6, 0.06, 0.4, 0);
        sayOnce('edgeBits', MISSION2.bits);
        break;
      case 'bitFly':
        sound.play('whoosh', { volume: 0.6, rate: 1.7, at: ev.at, listener: ear });
        break;
      case 'bitBroke':
        particles.burst(ev.at, ['#ff5a6a', '#ffffff', '#ffd23f'], 22, 7, 0.07, 0.5, 6);
        sound.play('explode', { volume: 0.5, rate: 1.7, at: ev.at, listener: ear });
        break;
      case 'edgeSiphon':
        sound.synth('rumble', { volume: 0.6, at: ev.at, listener: ear });
        sayOnce('edgeSiphon', MISSION2.siphon);
        break;
      case 'edgeShorted': {
        // The whole city's current, through him: a flash, arcs off him to the ground all round, everything stops
        const chest = { ...ev.at, y: ev.at.y + 1.4 };
        const from = sim.boss?.edge?.pylons[ev.pylon]?.breaker ?? chest;
        for (let i = 0; i < 6; i++) arcs.strike(from, { x: chest.x + (Math.random() - 0.5), y: chest.y + (Math.random() - 0.5) * 1.6, z: chest.z + (Math.random() - 0.5) });
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * Math.PI * 2, d = 2 + Math.random() * 2.5;
          arcs.strike(chest, { x: chest.x + Math.cos(a) * d, y: ev.at.y + 0.05, z: chest.z + Math.sin(a) * d });
        }
        arcs.dome(chest, 3.4);
        particles.burst(chest, ['#5fe8ff', '#ffffff', '#ffd23f', '#ff5a6a'], 50, 9, 0.08, 0.9, 6);
        sound.play('zap', { volume: 1, rate: 0.6 });
        sound.synth('erupt', { volume: 0.8, at: ev.at, listener: ear });
        shake = Math.max(shake, 0.5);
        hitStop = Math.max(hitStop, BLADE_HIT_STOP * 2);
        rumble(input.padDevice, 420, 0.9, 0.8);
        if (sim.boss && sim.boss.mode !== 'dying') {
          hud.note('SHORTED!', '', 1.2, '#5fe8ff');
          if (!sayOnce('edgeShorted', MISSION2.shorted) && ev.breaker) sayOnce('edgeShorted2', MISSION2.shorted2);
        }
        break;
      }
      case 'edgeReboot':
        sound.play('ready', { volume: 0.6, rate: 0.6, at: ev.at, listener: ear });
        sound.play('whoosh', { volume: 0.6, rate: 0.7, at: ev.at, listener: ear });
        break;
      case 'edgeDown':
        // Off, like a light. Quiet
        sound.play('glitch', { volume: 1, rate: 0.4 });
        sound.music(null);
        particles.burst({ ...ev.at, y: ev.at.y + 1.6 }, ['#ff5a6a', '#ffffff'], 14, 3, 0.05, 0.6, 6);
        sayOnce('half', MISSION2.half);
        break;
      case 'edgeRoof':
        // The cinematic: the roof behind him slides off, and he doesn't look
        sound.play('whoosh', { volume: 0.9, rate: 0.4 });
        sound.play('crumble', { volume: 0.9, rate: 0.6 });
        shake = Math.max(shake, 0.25);
        break;
      case 'edgeSplit':
        // One cut, all the way round: the horizon goes
        sound.play('whoosh', { volume: 1, rate: 0.3 });
        sound.synth('clang', { volume: 1 });
        sound.play('crumble', { volume: 1, rate: 0.45 });
        sound.synth('rumble', { volume: 1 });
        sound.music(bossTheme());
        shake = Math.max(shake, 0.8);
        hitStop = Math.max(hitStop, BLADE_HIT_STOP * 2);
        rumble(input.padDevice, 900, 1, 0.8);
        sayOnce('edgeSplit', MISSION2.split);
        break;
      case 'breaker':
        particles.burst(ev.at, ['#ffc21a', '#ffffff'], 16, 5, 0.06, 0.4, 0);
        sound.play('door', { volume: 0.9, rate: 1.4, at: ev.at, listener: ear });
        sound.synth('horn', { volume: 0.25, at: ev.at, listener: ear });
        sayOnce('edgeArmed', MISSION2.armed);
        break;
      case 'breakerDead':
        particles.burst(ev.at, ['#8a7a88', '#ffffff'], 5, 3, 0.04, 0.2, 0);
        sound.play('punchBlock', { volume: 0.5, at: ev.at, listener: ear });
        break;
      case 'islandLive':
        sound.play('zap', { volume: 0.9, rate: 0.8, at: ev.at, listener: ear });
        arcs.dome({ ...ev.at, y: ev.at.y + 4.5 }, 2.2);
        shake = Math.max(shake, ev.onYou ? 0.4 : 0.15);
        if (ev.onYou) sayOnce('edgeOnYou', MISSION2.onYou);
        break;
      case 'pylonLive':
        sound.play('ready', { volume: 0.4, rate: 1.2, at: ev.at, listener: ear });
        particles.burst({ ...ev.at, y: ev.at.y + 4 }, ['#5fe8ff', '#ffffff'], 12, 3, 0.05, 0.5, 0);
        break;
      case 'edgeEvaded':
        particles.burst(ev.at, ['#ff5a6a', '#ffffff'], 10, 5, 0.05, 0.3, 0);
        sound.play('whoosh', { volume: 0.8, at: ev.at, listener: ear });
        if (!said.has('edgeEvaded')) {
          said.add('edgeEvaded');
          dialogue.radio(MISSION2.evaded, true);
        }
        break;
      case 'edgeBroke':
        // An Ultra Blast knocks his guard aside
        particles.burst(ev.at, ['#ffffff', '#ffd23f', '#ff5a6a'], 22, 8, 0.07, 0.4, 2);
        sound.synth('clang', { volume: 1, at: ev.at, listener: ear });
        edgeMesh.broke();
        shake = Math.max(shake, 0.2);
        break;
      case 'guarded':
        if (ev.shield) {
          // Off a warden's shield (or a watcher's shutter)
          if (sim.watching && sim.watching.watchers.some((k) => k.alive && Math.hypot(k.pos.x - ev.at.x, k.pos.z - ev.at.z) < 1)) sayOnce('watcher', MISSION4.watcher);
          particles.burst(ev.at, ['#ffffff', '#40e8ff'], 8, 7, 0.05, 0.2, 0);
          sound.synth('clang', { volume: 0.8, at: ev.at, listener: ear });
          break;
        }
        if (ev.dir && sim.boss) ricochets.spawn(ev.at, ev.dir, bossCentre(sim.boss), ev.power);
        particles.burst(ev.at, ['#ffffff', sim.boss?.ray ? '#ffcf3a' : '#ff5a6a'], 6, 7, 0.05, 0.18, 0);
        sound.play(sim.boss?.ray ? 'deflect' : 'punchBlock', { volume: 0.6, at: ev.at, listener: ear });
        if (sim.boss?.edge) {
          edgeMesh.parry();
          if (!said.has('edgeHint') && ++edgeParries >= 4) {
            said.add('edgeHint');
            dialogue.radio(MISSION2.hint);
          }
        }
        if (sim.boss?.ray && !said.has('lensHint')) {
          said.add('lensHint');
          dialogue.radio(MISSION4.hint);
        }
        break;
      case 'swing':
        arm.swing(ev.combo);
        // Its sweep of light, turned to match the cut: down from his right, down from his left, straight down
        slashArc.swing(slashFrom(), sim.player.yaw, ev.combo, slashTilt(), settings.thirdPerson ? 0.85 : 0.7, CUT_ROLL[Math.min(2, ev.combo)]);
        // A sharp whoosh over a heavy one, a jolt and a buzz: harder for the overhead
        sound.play('whoosh', { volume: 0.55, rate: 1.3 + ev.combo * 0.15 });
        sound.play('whoosh', { volume: 0.4, rate: 0.7 });
        shake = Math.max(shake, ev.combo >= 2 ? 0.07 : 0.035);
        rumble(input.padDevice, 50, 0.15, ev.combo >= 2 ? 0.45 : 0.3);
        break;
      case 'slashWave':
        // The overhead comes down and throws its wave: a crack, a hum, a kick
        sound.play('zap', { volume: 0.55, rate: 0.7 });
        sound.play('whoosh', { volume: 0.9, rate: 0.75 });
        particles.burst(ev.at, ['#ffffff', '#ff5a6a', '#ffd0d0'], 14, 5, 0.05, 0.3, 0);
        shake = Math.max(shake, 0.12);
        rumble(input.padDevice, 140, 0.5, 0.7);
        break;
      case 'slashWaveEnd':
        particles.burst(ev.at, ['#ffffff', '#ff5a6a', '#ff9aa4'], ev.wall ? 16 : 6, ev.wall ? 6 : 3, 0.05, 0.3, 0);
        if (ev.wall) sound.play('punch', { volume: 0.5, rate: 1.3 });
        break;
      case 'lunge':
        slashArc.swing(slashFrom(), sim.player.yaw, 2, slashTilt(), settings.thirdPerson ? 1 : 0.7);
        sound.play('whoosh', { volume: 0.8, rate: 0.9 });
        break;
      case 'swordDash':
        // Cutting through a slide or dash: the big cut, wide and flat, and a sharper whoosh. From a slide it's low,
        // just off the floor where the blade sweeps, left round to right
        arm.swing(2);
        if (sim.player.slide > 0 && settings.thirdPerson) {
          const p = sim.player.pos;
          slashArc.swing({ x: p.x, y: p.y + 0.42, z: p.z }, sim.player.yaw, 1, 0, 0.8, 0);
        } else slashArc.swing(slashFrom(), sim.player.yaw, 2, slashTilt(), settings.thirdPerson ? 1.25 : 0.9);
        sound.play('whoosh', { volume: 0.85, rate: 1.15 });
        sound.play('zap', { volume: 0.3, rate: 1.6 });
        // And its force: a ring of the blade's red bursting out flat round him at the height it cuts, a spray of
        // red sparks flung out round him, a heavy whoosh and a punch under it, the view jolted, the speed lines
        // kicked, a hard rumble
        {
          const p = sim.player.pos;
          const low = sim.player.slide > 0;
          const at = { x: p.x, y: p.y + (low ? 0.42 : 1.0), z: p.z };
          airBursts.start(at, SWORD_DASH_BURST);
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2 + Math.random() * 0.3;
            const s = 5 + Math.random() * 3;
            particles.spray(at, { x: Math.sin(a) * s, y: 0.5 + Math.random() * 1.5, z: Math.cos(a) * s }, Math.random() < 0.6 ? '#ff5a6a' : '#ffffff', 0.05, 0.3, 6);
          }
          sound.play('whoosh', { volume: 0.55, rate: 0.6 });
          sound.play('punch', { volume: 0.4, rate: 0.7 });
          shake = Math.max(shake, 0.09);
          speedLines.burst(0.8);
          rumble(input.padDevice, 160, 0.55, 0.7);
        }
        break;
      case 'bladeReady':
        arm.bladeReady();
        sound.play('select', { volume: 0.25, rate: 0.8 });
        break;
      case 'bladeHit':
        // The blade bites: everything stops for an instant, a spray of sparks, a crack over the punch, a jolt
        particles.burst(ev.at, ['#ffffff', '#ff5a6a', '#ffd0d0'], 18, 8, 0.07, 0.3, 2);
        sound.play('punch', { volume: 0.8 });
        sound.play('zap', { volume: 0.3, rate: 1.8 });
        hitStop = Math.max(hitStop, BLADE_HIT_STOP);
        shake = Math.max(shake, 0.07);
        rumble(input.padDevice, 60, 0.35, 0.5);
        break;
      case 'parried':
        particles.burst(ev.at, ['#ffffff', '#ff5a6a', '#fff27a'], 16, 8, 0.05, 0.3, 0);
        sound.play('deflect', { volume: 0.8, rate: 1.4 });
        sound.play('zap', { volume: 0.35, rate: 2.2 });
        hitStop = Math.max(hitStop, BLADE_HIT_STOP * 1.5);
        shake = Math.max(shake, 0.08);
        rumble(input.padDevice, 80, 0.5, 0.7);
        hud.note('PARRY!', ev.back ? 'RETURN TO SENDER' : '', 0.7, '#ff5a6a');
        break;
      // The miniboss: the field slams up round you; a wave warping in; all of it down
      case 'miniStart':
        hud.say(ev.name, 2.4);
        hud.note('MINIBOSS', sim.mini?.wall ? 'shoot its eyes while they\'re open · keep out of the burning lane' : 'clear every wave', 2.8, '#ff8a3a');
        sound.play('door', { volume: 0.9, rate: 0.6 });
        sound.synth('rumble', { volume: 1, at: ev.at, listener: camera.position, reach: 30 });
        shake = Math.max(shake, 0.25);
        rumble(input.padDevice, 300, 0.7, 0.5);
        break;
      case 'miniWave':
        if (ev.n > 1) hud.note(ev.n === ev.of ? 'LAST WAVE' : `WAVE ${ev.n} OF ${ev.of}`, '', 1.6, '#ff8a3a');
        sound.play('glitch', { volume: 0.6, rate: 0.7 });
        break;
      case 'miniDone':
        hud.say(`${ev.name}: CLEARED`, 2.4);
        sound.play('checkpoint', { volume: 0.9 });
        sound.play('door', { volume: 0.6, rate: 0.8 });
        break;
      case 'champ': champCue(ev, ear); break;
      // A wall machine: an eye opening (its lane warns), burning its lane, shutting; beaten, coming down
      case 'wallEye':
        if (ev.what === 'open') {
          sound.play('door', { volume: 0.5, rate: 1.4, at: ev.at, listener: camera.position });
          sound.play('chargeShot', { volume: 0.5, rate: 0.7, at: ev.at, listener: camera.position });
        } else if (ev.what === 'beam') {
          sound.play('zap', { volume: 0.9, rate: 0.4, at: ev.at, listener: camera.position });
          shake = Math.max(shake, 0.12);
        } else sound.play('door', { volume: 0.4, rate: 1.8, at: ev.at, listener: camera.position });
        break;
      case 'wallDown':
        sound.synth('rumble', { volume: 1, at: ev.at, listener: camera.position, reach: 40 });
        bossBlow(ev.at, { power: 1, colour: '#ff7a2a' });
        shake = Math.max(shake, 0.5);
        rumble(input.padDevice, 900, 0.8, 0.7);
        break;
      // A heavy: its eye burning, its beam, its fists up, the slam
      case 'heavy':
        if (ev.what === 'aim') sound.play('chargeShot', { volume: 0.6, rate: 0.6, at: ev.at, listener: camera.position });
        else if (ev.what === 'sweep') sound.play('zap', { volume: 0.8, rate: 0.5, at: ev.at, listener: camera.position });
        else if (ev.what === 'lift') sound.synth('bash', { volume: 0.7, at: ev.at, listener: camera.position });
        else bossBlow(ev.at, { power: 0.75, colour: '#ff6a1f' });
        break;
      case 'kin': kinCue(ev); break;
      // Machines taking a hit (src/game/react.ts)
      case 'staggered':
        particles.burst(ev.at, ['#ffffff', '#ffd23f'], 5, 4, 0.04, 0.2, 2);
        sound.play('punchBlock', { volume: 0.35, rate: 1.5, at: ev.at, listener: camera.position });
        break;
      case 'launched':
        particles.burst(ev.at, ['#ffffff', '#ff5a6a', '#c9d2dc'], 10, 5, 0.06, 0.3, 4);
        sound.play('whoosh', { volume: 0.6, rate: 1.3 });
        sound.play('punch', { volume: 0.5, rate: 0.9 });
        hitStop = Math.max(hitStop, BLADE_HIT_STOP);
        break;
      case 'dodged':
        particles.burst(ev.at, ['#ffd23f', '#ff8a3a', '#ffffff'], 6, 3, 0.04, 0.25, 0);
        sound.play('whoosh', { volume: 0.4, rate: 1.8, at: ev.at, listener: camera.position });
        break;
      case 'juggled':
        sound.play('punch', { volume: 0.3, rate: 1.6, at: ev.at, listener: camera.position });
        break;
      case 'pinned': {
        particles.burst(ev.at, ['#c9d2dc', '#9aa6b4', '#ffd23f'], 14, 5, 0.08, 0.4, 6);
        sound.play('land', { volume: 0.7, rate: 0.7, at: ev.at, listener: camera.position });
        sound.play('punchBlock', { volume: 0.6, rate: 0.8, at: ev.at, listener: camera.position });
        shake = Math.max(shake, 0.12);
        hitStop = Math.max(hitStop, BLADE_HIT_STOP);
        hud.note('PINNED!', '', 0.5, '#ffd23f');
        break;
      }
      case 'slammed': {
        const floor = floorUnder(ev.at.x, ev.at.y + 0.5, ev.at.z) ?? ev.at.y;
        airBursts.start({ x: ev.at.x, y: floor + 0.06, z: ev.at.z }, { colour: '#ff5a6a', reach: 3, jet: false });
        particles.burst(ev.at, ['#c9d2dc', '#9aa6b4', '#ff5a6a'], 16, 6, 0.08, 0.45, 6);
        sound.play('explode', { volume: 0.45, rate: 0.8, at: ev.at, listener: camera.position });
        shake = Math.max(shake, 0.2);
        hitStop = Math.max(hitStop, BLADE_HIT_STOP * 1.5);
        rumble(input.padDevice, 120, 0.6, 0.5);
        hud.note('SPIKED!', '', 0.6, '#ff5a6a');
        break;
      }
      case 'restored':
        miniMeshes?.restore(ev.group);
        cutCity?.show(ev.group, true);
        storyMeshes.restore(ev.group);
        scenery?.restored(ev.group);
        storyMeshes.jiggle(ev.group, 0);
        shaking.delete(ev.group);
        break;
      case 'hidden':
        storyMeshes.gone(ev.group);
        miniMeshes?.gone(ev.group);
        break;
      case 'vertexLand': {
        const p = sim.player.pos;
        const d = Math.hypot(p.x - ev.at.x, p.z - ev.at.z);
        if (d < 10) shake = Math.max(shake, 0.18 * (1 - d / 10));
        particles.burst(ev.at, ['#c9d2dc', '#9aa3ad'], 8, 3, 0.06, 0.3, 0); // (a puff of dust, no more: it isn't the shockwave)
        sound.play('land', { volume: 0.8, rate: 0.7, at: ev.at, listener: ear });
        break;
      }
      case 'vertexWave':
        shake = Math.max(shake, 0.3);
        rumble(input.padDevice, 200, 0.6, 0.6);
        particles.burst(ev.at, ['#ff5a1f', '#ffb03a', '#fff2c8'], 24, 9, 0.1, 0.5, 2);
        sound.play('explode', { volume: 0.6, rate: 1.3 });
        sound.synth('erupt', { volume: 0.35, at: ev.at, listener: ear });
        break;
      case 'vertexOpen':
        // Its shell opens: the plates lift off, the core blazes
        particles.burst(ev.at, ['#f8ffd0', '#c8f040', '#ffffff'], 14, 4, 0.06, 0.4, 0);
        sound.play('select', { volume: 0.6, rate: 0.6, at: ev.at, listener: ear });
        if (chapter === 'mission1' && !said.has('vertexOpen')) {
          said.add('vertexOpen');
          dialogue.radio(MISSION1.open, true);
        }
        break;
      case 'vertexAim':
        sound.play('zap', { volume: 0.5, rate: 0.6, at: ev.at, listener: ear, facing: sim.player.yaw });
        if (chapter === 'mission1' && !said.has('vertexAim')) {
          said.add('vertexAim');
          dialogue.radio(MISSION1.aim, true);
        }
        break;
      case 'vertexLaunch':
        sound.play('jump', { volume: 0.9, rate: 0.5, at: ev.at, listener: ear });
        particles.burst(ev.at, ['#c8f040', '#9aa3ad'], 10, 5, 0.06, 0.3, 0);
        break;
      case 'vertexRebound': {
        const p = sim.player.pos;
        const d = Math.hypot(p.x - ev.at.x, p.z - ev.at.z);
        shake = Math.max(shake, 0.25 * Math.max(0, 1 - d / 16));
        particles.burst(ev.at, ['#c8f040', '#ffffff', '#8a5a40'], 16, 6, 0.08, 0.4, 0);
        sound.play('land', { volume: 1, rate: 0.55, at: ev.at, listener: ear });
        break;
      }
      case 'vertexKnocked':
        shake = Math.max(shake, 0.3);
        particles.burst(ev.at, ['#ffffff', '#c8f040'], 24, 7, 0.08, 0.4, 0);
        sound.play('explode', { volume: 0.5, rate: 1.6, at: ev.at, listener: ear });
        if (chapter === 'mission1' && !said.has('vertexKnocked')) {
          said.add('vertexKnocked');
          dialogue.radio(MISSION1.knocked, true);
        }
        break;
      case 'vertexFlare':
        if (chapter === 'mission1' && !said.has('vertexFlare')) {
          said.add('vertexFlare');
          dialogue.radio(MISSION1.flare, true);
        }
        break;
      case 'vertexPinball':
        // Two thirds: round all four walls
        shake = Math.max(shake, 0.35);
        rumble(input.padDevice, 300, 0.8, 0.8);
        particles.burst(ev.at, ['#ff3b2a', '#c8f040', '#ffffff'], 30, 8, 0.1, 0.6, 0);
        sound.play('explode', { volume: 0.5, rate: 0.8 });
        if (chapter === 'mission1') dialogue.radio(MISSION1.pinball);
        break;
      case 'vertexCamp':
        sound.play('zap', { volume: 0.4, rate: 1.4, at: ev.at, listener: ear });
        if (chapter === 'mission1' && !said.has('vertexCamp')) {
          said.add('vertexCamp');
          dialogue.radio(MISSION1.camp, true);
        }
        break;
      case 'trigger': storyTrigger(ev.id); break;
      case 'interact': interact(ev.id); break;
      case 'note': {
        const n = NOTES[ev.id];
        if (!save.notes.includes(ev.id)) save.notes.push(ev.id);
        storeSave(save);
        particles.burst(sim.player.pos, ['#ffd23f', '#ffffff'], 16, 3, 0.05, 0.6, -2);
        sound.play('pickup', { volume: 0.7 });
        // Read it: the action waits until you put it down
        if (n) dialogue.read(n.title, n.text, 'THE CREATOR LEFT THIS · READ IT AGAIN ON THE NOTES BOARD');
        else hud.note('DEV NOTE', 'the Creator left this · read it again on the notes board', 4);
        break;
      }
      case 'culled':
        storyMeshes.culled(ev.group, ev.boxes);
        scenery?.culled(ev.group);
        if (ev.group.startsWith(WALL_GROUP)) {
          // CULL's hall: a panel of wall goes, in a burst of the cubes it was made of
          for (const b of ev.boxes) {
            for (let k = 0; k < 4; k++) {
              const at = { x: b.min.x + (b.max.x - b.min.x) * Math.random(), y: b.min.y + (b.max.y - b.min.y) * (k + Math.random()) / 4, z: b.min.z + (b.max.z - b.min.z) * Math.random() };
              particles.burst(at, ['#ffffff', '#5c5c68', '#06060a', '#d8dcff'], 6, 7, 0.18, 1.1, -4);
            }
            const mid = { x: (b.min.x + b.max.x) / 2, y: b.min.y + 3, z: (b.min.z + b.max.z) / 2 };
            sound.play('glitch', { volume: 0.55, rate: 0.5 + Math.random() * 0.3, at: mid, listener: ear });
            sound.play('crumble', { volume: 0.45, rate: 0.7, at: mid, listener: ear });
          }
          shake = Math.max(shake, 0.12);
        }
        if (shaking.delete(ev.group)) {
          // An island tile falls away into nothing
          const b = ev.boxes[0];
          const at = b ? { x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 } : sim.player.pos;
          particles.burst(at, ['#4a5068', '#40ffd0', '#1c1430', '#ffffff'], 26, 5, 0.12, 0.9, -6);
          sound.play('crumble', { volume: 0.8, at, listener: ear });
        }
        if (chapter === 'prologue' && !said.has('culled')) {
          said.add('culled');
          sound.music(null); // the music goes with it
          sound.play('zap', { volume: 0.4, rate: 0.5 });
          dialogue.radio([...PROLOGUE.cull, ...PROLOGUE.culled]);
        }
        break;
      case 'blocked':
        particles.burst(ev.at, ['#fffbc8', '#ff3b9a'], 6, 4, 0.05, 0.2, 0);
        sound.play('deflect', { volume: 0.4 });
        break;
    }
  }
}

// The eye drops smoothly into a slide and back up, and the view widens a little for speed.
let eyeY = eyeHeight(sim.player);
let fov = settings.fov;

/** Third person: how far the camera ended up from his head (he's hidden when it's very close). */
let boomDistance: number = BOOM.back;

function setNear(n: number): void {
  if (Math.abs(camera.near - n) < 1e-4) return;
  camera.near = n;
  camera.updateProjectionMatrix();
}

/**
 * CULL's cinematic, filmed: over your shoulder as it shows itself; wide and circling as the walls go; low
 * across the floor as it breaks apart; in close on its lens for its last words; then back to you. Each shot
 * crossfades into the next. `t`: seconds into it. Null once it's handing back (the last stretch).
 */
/** How long the cinematic that's playing runs. */
/** FULL VIEW's echoes: each lieutenant's colour. */
const ECHO_COLOURS = { depth: '#9adfff', edge: '#ff5ae0', vertex: '#7cff6a' } as const;

/** What CULL does, seen and heard (src/game/cull.ts). */
function cullCue(what: Extract<SimEvent, { type: 'cull' }>['what'], at: Vec3, ear: Vec3): void {
  const from = { at, listener: ear, facing: sim.player.yaw }, WHITE = ['#ffffff', '#8ab0ff', '#3a4ae0'];
  switch (what) {
    case 'throw':
      particles.burst(at, WHITE, 16, 6, 0.12, 0.6, 0);
      sound.play('whoosh', { volume: 1, rate: 0.45, ...from, reach: 40 });
      sound.synth('clang', { volume: 0.4 });
      if ((sim.boss?.cull?.panels.length ?? 0) > 1) sayOnce('cross', MISSION9.cross);
      break;
    case 'by': sound.play('whoosh', { volume: 0.9, rate: 0.7 }); shake = Math.max(shake, 0.15); break;
    case 'panelHit':
      particles.burst(at, [...WHITE, '#ff2a3a'], 30, 8, 0.12, 0.6, 4);
      sound.play('punch', { volume: 1, rate: 0.6 });
      sound.play('crumble', { volume: 0.8, rate: 1.3 });
      shake = Math.max(shake, 0.45);
      break;
    case 'bare':
      hud.note('NOTHING ON!', 'HIT IT', 1.4, '#8ab0ff');
      particles.burst(at, WHITE, 40, 8, 0.12, 0.8, 2);
      sound.play('pip_startle', { volume: 0.7, rate: 1.1 });
      sound.play('glitch', { volume: 0.9, rate: 0.7, ...from });
      sayOnce('bare', MISSION9.bare);
      break;
    case 'armour':
      sound.synth('clang', { volume: 0.7 });
      sound.play('chargeShot', { volume: 0.5, rate: 0.6, ...from });
      if (said.has('bare')) sayOnce('armour', MISSION9.armour);
      break;
    case 'volley': sound.play('select', { volume: 0.6, rate: 0.7, ...from }); break;
    case 'second':
      sound.play('glitch', { volume: 1, rate: 0.4 });
      hud.say('THE PICTURES', 1.8);
      shake = Math.max(shake, 0.35);
      sayOnce('second', MISSION9.second);
      break;
    case 'split':
      for (const q of sim.boss?.cull?.pictures ?? []) particles.burst({ x: q.at.x, y: q.at.y + 2, z: q.at.z }, ['#ffffff', '#8a8a96'], 10, 3, 0.08, 0.4, 0);
      sound.play('glitch', { volume: 0.9, rate: 0.8 });
      sound.play('select', { volume: 0.8, rate: 0.5 });
      sayOnce('split', MISSION9.split);
      break;
    case 'caught':
      particles.burst(at, ['#ffffff', '#8a8a96', '#ff2a3a'], 40, 8, 0.11, 0.6, 0);
      sound.play('punchBlock', { volume: 1, rate: 0.6 });
      hud.note('GOT IT!', '', 0.9, '#ffffff');
      shake = Math.max(shake, 0.4);
      hitStop = WEAK_HIT_STOP;
      sayOnce('caught', MISSION9.caught);
      break;
    case 'wrong':
      particles.burst(at, ['#ffffff', '#c8d0ff', '#ff2a3a'], 50, 9, 0.12, 0.6, 1);
      sound.play('explode', { volume: 0.8, rate: 1.3, ...from });
      sound.play('glitch', { volume: 0.7, rate: 1.4 });
      sayOnce('wrong', MISSION9.wrong);
      break;
    case 'flashWarn':
      hud.note('SMILE', 'GET BEHIND SOMETHING', 1.5, '#ff2a3a');
      sound.play('chargeShot', { volume: 1, rate: 0.5 });
      sound.synth('whistle', { volume: 0.4 });
      sayOnce('flashWarn', MISSION9.flashWarn);
      break;
    case 'flash':
      rayWhite = 0.95;
      sound.play('zap', { volume: 1, rate: 0.4 });
      sound.play('explode', { volume: 0.7, rate: 0.6 });
      shake = Math.max(shake, 0.4);
      break;
    case 'burnt': sound.play('punch', { volume: 1, rate: 0.5 }); shake = Math.max(shake, 0.6); sayOnce('burnt', MISSION9.burnt); break;
    case 'sheltered': hud.note('SPENT!', 'HIT IT', 1, '#8ab0ff'); sayOnce('sheltered', MISSION9.sheltered); break;
    case 'inside':
      rayWhite = 1;
      hud.say('IN THROUGH THE LENS', 2.4);
      sound.play('whoosh', { volume: 1, rate: 0.35 });
      sound.play('glitch', { volume: 1, rate: 0.3 });
      shake = Math.max(shake, 0.6);
      sayOnce('inside', MISSION9.inside);
      break;
    case 'irisWarn': sound.play('deflect', { volume: 0.9, rate: 0.4 }); sound.synth('whistle', { volume: 0.35 }); if (!said.has('irisNote')) { said.add('irisNote'); hud.note('ITS IRIS', 'GET TO THE MIDDLE', 1.6, '#ff3a4a'); } break;
    case 'iris': particles.burst(at, ['#ff2a3a', '#ffffff'], 20, 6, 0.1, 0.5, 2); sound.play('punch', { volume: 0.9, rate: 0.8 }); shake = Math.max(shake, 0.35); break;
  }
}

/** The set, being struck (src/game/cosmos.ts). */
/** What each champion's colours are, for its bits. */
const CHAMP_BITS: Record<ChampKind, string[]> = {
  wrecker: ['#ffb020', '#4a4e56', '#ff6a20'], snips: ['#c8d0da', '#d02838', '#ffffff'], index: ['#f2e4c4', '#5a1c22', '#e0b040'], ringer: ['#a8783a', '#ffd890', '#a8e0ea'], zfight: ['#30e8ff', '#ff40d0', '#ffffff'],
  windup: ['#2f9aa0', '#d8402c', '#f0b830'], tessellate: ['#f4ecdc', '#2a2838', '#ffc030'], bobbin: ['#8a90ff', '#e0e4ff', '#ff4a6a'], cursor: ['#ffffff', '#4a90ff', '#0a0a10'], stamp: ['#ff3a4a', '#8a5a34', '#e8c070'],
};
/** A champion: it starts, what it's doing (heard, mostly), its soft part showing, the end of it. */
function champCue(ev: Extract<SimEvent, { type: 'champ' }>, ear: Vec3): void {
  const c = sim.champ!, at = ev.at, from = { at, listener: ear, facing: sim.player.yaw, reach: 45 }, bits = CHAMP_BITS[ev.kind], lines = CHAMPS[ev.kind];
  const thump = (power: number, ring = false) => bossBlow(at, { power, colour: bits[0], ring });
  switch (ev.what) {
    case 'start':
      hud.say(c.spec.name, 2.4);
      hud.note('MINIBOSS', c.spec.hint, 4.2, '#ff8a3a');
      sound.synth('horn', { volume: 0.8, rate: 0.8 });
      sound.synth('rumble', { volume: 1, ...from });
      shake = Math.max(shake, 0.25);
      rumble(input.padDevice, 300, 0.7, 0.5);
      dialogue.radio(lines.start, true);
      break;
    case 'open':
      sound.play('ready', { volume: 0.9, rate: 1.3 });
      hud.note('NOW!', '', 0.9, '#ffd23f');
      sayOnce(`champ-${ev.kind}`, lines.open);
      break;
    case 'dead':
      sound.play('explode', { volume: 1, rate: 0.6 });
      sound.synth('clang', { volume: 0.9 });
      particles.burst(at, bits, 60, 9, 0.2, 1.2, 6);
      hitStop = Math.max(hitStop, WEAK_HIT_STOP * 1.5);
      shake = Math.max(shake, 0.5);
      rumble(input.padDevice, 900, 0.9, 0.8);
      break;
    case 'done':
      hud.say(`${c.spec.name}: DONE FOR`, 2.4);
      thump(1, true);
      particles.burst(at, [...bits, '#ffffff'], 160, 13, 0.26, 1.8, 7);
      sound.play('explode', { volume: 1, rate: 0.45 });
      sound.play('checkpoint', { volume: 0.9 });
      shake = Math.max(shake, 0.6);
      dialogue.radio(lines.done, true);
      break;
    // Heavy things landing
    case 'wall': case 'floor': thump(1); sound.play('explode', { volume: 0.8, rate: 0.5, ...from }); sound.synth(ev.kind === 'ringer' ? 'bash' : 'clang', { volume: 0.9, ...from }); break;
    case 'stab': case 'stomp': case 'click': thump(0.7); sound.play('punch', { volume: 1, rate: 0.5, ...from }); break;
    case 'step': thump(ev.kind === 'windup' ? 0.35 : 0.15); sound.synth('clang', { volume: 0.45, rate: 0.7, ...from }); break;
    case 'clash': sound.synth('clang', { volume: 1, rate: 1.6, ...from }); sound.play('deflect', { volume: 0.9, rate: 0.6, ...from }); thump(0.4); break;
    case 'clap': thump(0.8); sound.play('door', { volume: 1, rate: 0.5, ...from }); particles.burst(at, ['#f2e4c4', '#e8d8b0'], 30, 6, 0.2, 1.4, 2); break;
    case 'punch': thump(0.5); sound.play('punchBlock', { volume: 1, rate: 0.6, ...from }); break;
    case 'delete': particles.burst(at, ['#4a90ff', '#ffffff'], 50, 8, 0.2, 0.7, -2); sound.play('glitch', { volume: 1, rate: 0.5, ...from }); break;
    case 'met': particles.burst(at, bits, 40, 8, 0.14, 0.7, 2); sound.synth('cullzap', { volume: 0.8, ...from }); hitStop = Math.max(hitStop, 0.08); shake = Math.max(shake, 0.3); break;
    case 'trip': particles.burst(at, bits, 40, 8, 0.12, 0.9, 5); sound.synth('bash', { volume: 0.9, ...from }); shake = Math.max(shake, 0.25); break;
    // Its tolling
    case 'toll': sound.synth('clang', { volume: 0.9, rate: 0.35, ...from }); sound.synth('horn', { volume: 0.35, rate: 0.5, ...from }); break;
    // About to
    case 'wind': case 'wide': case 'over': case 'aim': case 'poise': case 'off': case 'gape': case 'guns': sound.play('chargeShot', { volume: 0.6, rate: 0.8, ...from }); break;
    case 'swing': case 'leap': case 'snip': case 'spin': case 'fall': case 'roll': case 'dive': case 'dash': case 'window': sound.play('whoosh', { volume: 1, rate: 0.6, ...from }); break;
    case 'page': sound.play('whoosh', { volume: 0.6, rate: 1.8, ...from }); break;
    case 'read-ripples': hud.note('RIPPLES', 'jump', 1.3, '#f2e4c4'); sound.play('select', { volume: 0.6, rate: 0.7 }); break;
    case 'read-columns': hud.note('COLUMNS', 'keep moving', 1.3, '#f2e4c4'); sound.play('select', { volume: 0.6, rate: 0.7 }); break;
    case 'read-type': hud.note('TYPE', 'stand in the gap', 1.3, '#f2e4c4'); sound.play('select', { volume: 0.6, rate: 0.7 }); break;
    case 'ripple': case 'type': sound.play('shoot', { volume: 0.7, rate: 0.5, ...from }); break;
    case 'columns': sound.play('crumble', { volume: 0.7, rate: 0.7, ...from }); break;
    case 'throw': case 'shot': sound.play('enemyShot', { volume: 0.7, rate: ev.kind === 'zfight' ? 1.4 : 0.8, ...from }); break;
    case 'zap': sound.play('zap', { volume: 0.8, rate: 1.3 }); break;
    case 'drag': case 'grab': sound.play('select', { volume: 0.8, rate: 1.2 }); break;
    case 'selected': hud.note('SELECTED', 'get out of the box', 1, '#4a90ff'); sound.play('hurt', { volume: 0.4, rate: 2 }); break;
    case 'busy': hud.note('NOT RESPONDING', '', 1.2, '#ffcf70'); sound.play('glitch', { volume: 0.8, rate: 0.5, ...from }); break;
    case 'stop': if (ev.kind === 'windup') sound.synth('whistle', { volume: 0.5, rate: 0.5, ...from }); else sound.play('land', { volume: 0.8, rate: 0.7, ...from }); break;
    case 'free': case 'wake': case 'rise': case 'down': case 'settle': case 'split': sound.play('door', { volume: 0.7, rate: 0.7, ...from }); break;
    case 'left': hud.note(c.spec.name, 'settles back down', 1.6, '#9aa6b4'); break;
  }
}

function cosmosCue(what: Extract<SimEvent, { type: 'cosmos' }>['what'], at: Vec3, ear: Vec3): void {
  const from = { at, listener: ear, facing: sim.player.yaw }, WHITE = ['#ffffff', '#8ab0ff', '#3a4ae0'];
  switch (what) {
    case 'span': sound.play('select', { volume: 0.7, rate: 0.7 }); sound.synth('clang', { volume: 0.4 }); break;
    case 'panel': sound.play('whoosh', { volume: 0.7, rate: 0.5, ...from, reach: 34 }); break;
    case 'by': sound.play('whoosh', { volume: 0.7, rate: 0.8 }); break;
    case 'hit':
      particles.burst(at, [...WHITE, '#ff2a3a'], 26, 7, 0.12, 0.6, 4);
      sound.play('punch', { volume: 1, rate: 0.6 });
      shake = Math.max(shake, 0.4);
      break;
    case 'rolling': hud.note('ROLLING', 'STAY IN THE PICTURE', 1.6, '#ff2a3a'); sound.play('ready', { volume: 0.8, rate: 0.8 }); sound.music('chase'); break;
    case 'arrived': hud.say('CUT!', 1.4); sound.play('checkpoint', { volume: 0.8 }); sound.music('cullwalk'); sayOnce('arrived', MISSION9.arrived); break;
    case 'warn': sound.play('chargeShot', { volume: 0.8, rate: 0.55, ...from, reach: 70 }); break;
    case 'open': sound.play('zap', { volume: 1, rate: 0.4, ...from, reach: 80 }); shake = Math.max(shake, 0.2); rayWhite = Math.max(rayWhite, 0.1); break;
    case 'burnt': particles.burst(at, ['#fff4d8', '#ff8a3a', '#ffffff'], 26, 6, 0.1, 0.6, -2); sound.play('punch', { volume: 0.9, rate: 0.7 }); rayWhite = Math.max(rayWhite, 0.45); shake = Math.max(shake, 0.35); break;
    case 'out':
      hud.say('LIGHTS OUT', 1.8);
      particles.burst(at, ['#fff4d8', '#ff8a3a', '#c8a050'], 90, 14, 0.2, 1.4, 5);
      sound.play('explode', { volume: 1, rate: 0.6 });
      sound.play('crumble', { volume: 0.9, rate: 0.6 });
      shake = Math.max(shake, 0.6);
      sayOnce('shutterOut', MISSION9.shutterOut);
      break;
    case 'light': sound.play('bubble', { volume: 0.7, rate: 0.4 }); break;
    case 'heavy': sound.play('land', { volume: 0.7, rate: 0.6 }); break;
  }
}

/** The stare: the screen whiting out as CULL's light goes. */
const stareWhite = (() => {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;z-index:5;';
  document.body.appendChild(d);
  return d;
})();
/** RAY's flash, still in your eyes. */
let rayWhite = 0;

/** What the marsh does: its lanterns, its embers, its lures, the dark, the bell, and what comes when it's rung. */
function glowCue(what: GlowCue, at: Vec3, ear: Vec3): void {
  const from = { at, listener: ear, facing: sim.player.yaw, reach: 16 }, AMBER = ['#fff3b0', '#ffb060', '#ffffff'], PALE = ['#ffffff', '#d8e8e0', '#9fb8a8'];
  switch (what) {
    case 'lit':
      particles.burst(at, AMBER, 18, 4, 0.07, 0.5, -2);
      sound.play('zap', { volume: 0.5, rate: 0.7, ...from });
      sound.play('checkpoint', { volume: 0.35, rate: 0.85 });
      sayOnce('marshLit', MISSION5.lit);
      break;
    case 'low': sound.play('wind', { volume: 0.35, rate: 1.5, ...from }); sayOnce('marshLow', MISSION5.low); break;
    case 'out': particles.burst(at, ['#8a8a80', '#d8e8e0'], 10, 2, 0.08, 0.8, -1); sound.play('bubble', { volume: 0.6, rate: 0.5, ...from }); break;
    case 'ember':
      particles.burst(at, AMBER, 26, 4, 0.07, 0.6, -3);
      sound.play('checkpoint', { volume: 0.5, rate: 1.4 });
      sound.play('zap', { volume: 0.4, rate: 0.5 });
      sayOnce('ember', MISSION5.ember);
      break;
    case 'emberOut': particles.burst(at, ['#8a8a80', '#ffb060'], 10, 2, 0.06, 0.6, -1); sound.play('bubble', { volume: 0.6, rate: 0.6 }); break;
    case 'bite':
      particles.burst(at, [...PALE, '#96ffd7'], 34, 7, 0.12, 0.7, 2);
      sound.play('punch', { volume: 1, rate: 0.6 });
      sound.play('wind', { volume: 1, rate: 1.5 });
      shake = Math.max(shake, 0.4);
      sayOnce('lureBite', MISSION5.bite);
      break;
    case 'pop': particles.burst(at, ['#96ffd7', '#ffffff', '#3cc8aa'], 24, 6, 0.09, 0.6, 1); sound.synth('pop', { volume: 0.9, at, listener: ear }); break;
    case 'half': sound.play('wind', { volume: 0.7, rate: 0.55 }); sayOnce('dark', MISSION5.dark); break;
    case 'taken':
      particles.burst(at, PALE, 30, 5, 0.12, 0.7, 0);
      sound.play('wind', { volume: 1, rate: 1.3 });
      sound.play('punch', { volume: 0.8, rate: 0.5 });
      shake = Math.max(shake, 0.4);
      break;
    case 'bell':
      hud.say('THE BELL', 2);
      for (const [r, v] of [[0.32, 1], [0.48, 0.6], [0.64, 0.4]]) sound.play('checkpoint', { volume: v, rate: r });
      sound.synth('clang', { volume: 0.8 });
      airBursts.start(at, { colour: '#ffd890', reach: 16, jet: false });
      shake = Math.max(shake, 0.3);
      sayOnce('bell', MISSION5.bell);
      break;
    case 'chase':
      hud.say('RUN!', 1.6);
      sound.play('wind', { volume: 1, rate: 0.4 });
      sound.synth('horn', { volume: 0.6 });
      shake = Math.max(shake, 0.35);
      sayOnce('chase', MISSION5.chase);
      break;
    case 'caught': particles.burst(at, PALE, 40, 7, 0.14, 0.8, 0); sound.play('punch', { volume: 1, rate: 0.5 }); shake = Math.max(shake, 0.5); break;
    case 'away': sound.play('wind', { volume: 0.7, rate: 0.7 }); sayOnce('away', MISSION5.away); break;
  }
}

/** What FOG does in its grove. */
function fogCue(what: FogCue, at: Vec3, ear: Vec3): void {
  const from = { at, listener: ear, facing: sim.player.yaw, reach: 18 }, PALE = ['#ffffff', '#d8e8e0', '#9fb8a8'];
  switch (what) {
    case 'warn': sound.play('wind', { volume: 0.8, rate: 1.6, ...from }); sayOnce('fogRush', MISSION5.rush); break;
    case 'rush': sound.play('whoosh', { volume: 1, rate: 0.6, ...from }); break;
    case 'snuffing': sound.play('wind', { volume: 0.6, rate: 0.7, ...from }); sayOnce('fogSnuff', MISSION5.snuff); break;
    case 'snuffed': case 'lampOut': particles.burst(at, ['#8a8a80', '#d8e8e0'], 10, 2, 0.08, 0.8, -1); sound.play('bubble', { volume: 0.6, rate: 0.5, ...from }); break;
    case 'mist': sound.play('wind', { volume: 0.7, rate: 1.1, ...from }); break;
    case 'solid':
      // In the light: there it is
      particles.burst({ x: at.x, y: at.y + 1.6, z: at.z }, ['#ffffff', '#ffb060'], 12, 3, 0.07, 0.4, 0);
      sound.play('select', { volume: 0.5, rate: 0.6, ...from });
      break;
    case 'down':
      hud.say('GOT IT!', 1);
      particles.burst(at, [...PALE, '#ff4a3a'], 34, 7, 0.1, 0.7, 2);
      sound.play('weakHit', { volume: 1, rate: 0.7 });
      sound.play('pip_startle', { volume: 0.7, ...from });
      hitStop = Math.max(hitStop, 0.09);
      shake = Math.max(shake, 0.3);
      break;
    case 'act2': sound.play('wind', { volume: 1, rate: 0.35 }); dialogue.radio(MISSION5.act2, true); shake = Math.max(shake, 0.4); break;
    case 'risen':
      sound.synth('rumble', { volume: 1 });
      sound.synth('horn', { volume: 0.7 });
      particles.burst(at, PALE, 60, 12, 0.25, 1.4, -2);
      shake = Math.max(shake, 0.7);
      rumble(input.padDevice, 700, 0.8, 0.6);
      break;
    case 'over': sound.play('whoosh', { volume: 0.7, rate: 0.4, ...from }); sayOnce('fogHands', MISSION5.hands); break;
    case 'slam': bossBlow(at, { power: 1, colour: '#e8f4ec' }); break;
    case 'handUp': sound.play('whoosh', { volume: 0.5, rate: 0.5, ...from }); break;
    case 'handBroke':
      particles.burst(at, [...PALE, '#ffb060'], 44, 9, 0.14, 0.9, 3);
      sound.play('explode', { volume: 0.7, rate: 0.8, ...from });
      hitStop = Math.max(hitStop, 0.08);
      shake = Math.max(shake, 0.35);
      break;
    case 'slump':
      hud.say("IT'S DOWN!", 1.6);
      sound.synth('rumble', { volume: 1 });
      sound.play('pip_startle', { volume: 1 });
      shake = Math.max(shake, 0.6);
      sayOnce('fogSlump', MISSION5.slump);
      break;
    case 'sweepWarn': hud.say('JUMP IT', 1.1); sound.play('wind', { volume: 0.8, rate: 0.8 }); break;
    case 'sweep': sound.play('whoosh', { volume: 1, rate: 0.35 }); shake = Math.max(shake, 0.2); break;
    case 'in': hud.say('BEHIND A STONE!', 1.4); sound.play('wind', { volume: 1, rate: 0.45 }); sayOnce('fogGale', MISSION5.gale); break;
    case 'gale': sound.play('wind', { volume: 1, rate: 0.9 }); sound.synth('rumble', { volume: 0.7 }); shake = Math.max(shake, 0.35); break;
    case 'galeEnd': sound.play('wind', { volume: 0.4, rate: 1.4 }); break;
    case 'act3': sound.play('wind', { volume: 1, rate: 0.5 }); sound.play('pip_startle', { volume: 1.2 }); dialogue.radio(MISSION5.act3, true); break;
    case 'shape': sound.play('whoosh', { volume: 0.7, rate: 0.9, ...from }); break;
    case 'shapePop': particles.burst(at, ['#9fb0b0', '#dfe8e2', '#6f7f80'], 26, 6, 0.1, 0.6, 1); sound.synth('pop', { volume: 0.8, at, listener: ear }); sayOnce('fogShape', MISSION5.shape); break;
    case 'bite':
      hud.say('PIP BIT IT!', 1.4);
      particles.burst(at, ['#ff4a3a', '#ffffff', '#ffb0a0'], 34, 7, 0.09, 0.7, 0);
      sound.play('pip_startle', { volume: 1.3, ...from });
      sound.play('weakHit', { volume: 1, rate: 0.8 });
      hitStop = Math.max(hitStop, 0.08);
      break;
    case 'last': hud.say('CATCH IT!', 1.8); sound.play('wind', { volume: 1, rate: 1.4 }); dialogue.radio(MISSION5.last, true); break;
    case 'freed':
      hud.say('GOT YOU!', 2);
      particles.burst(at, ['#ff4a3a', '#ffffff', '#9af0e0', '#ffd890'], 70, 10, 0.12, 1.2, 1);
      airBursts.start(at, { colour: '#ffffff', reach: 14, jet: false });
      sound.play('explode', { volume: 0.7, rate: 0.5 });
      sound.play('pip_startle', { volume: 1.4 });
      hitStop = Math.max(hitStop, 0.16);
      shake = Math.max(shake, 0.6);
      rumble(input.padDevice, 500, 0.9, 0.7);
      break;
    case 'rise': particles.burst(at, PALE, 40, 6, 0.12, 0.9, -3); sound.play('wind', { volume: 0.8, rate: 0.5 }); shake = Math.max(shake, 0.25); break;
    case 'gone': particles.burst(at, PALE, 14, 3, 0.1, 0.6, -1); sound.play('wind', { volume: 0.5, rate: 1, ...from }); break;
  }
}

/** RAY did something (src/game/ray.ts): how it sounds, what you see, what Rivet makes of it the first time. */
function rayCue(what: RayCue, at: Vec3, ear: Vec3): void {
  const from = { at, listener: ear };
  const GOLDS = ['#ffffff', '#ffcf3a', '#ff8a3a'];
  switch (what) {
    case 'rise': sound.play('wind', { volume: 0.8, rate: 0.6 }); sound.play('chargeShot', { volume: 0.6, rate: 0.25 }); break;
    case 'open': sound.play('door', { volume: 0.7, rate: 0.7, ...from }); sound.play('select', { volume: 0.6, rate: 0.5, ...from }); break;
    case 'lock': sound.play('select', { volume: 1, rate: 1.7, ...from }); break;
    case 'blink':
      hud.say('IT BLINKED!', 1);
      particles.burst(at, GOLDS, 30, 7, 0.1, 0.6, 3);
      sound.play('weakHit', { volume: 1, rate: 0.7, ...from });
      hitStop = Math.max(hitStop, 0.09);
      shake = Math.max(shake, 0.3);
      break;
    case 'arms': sound.play('chargeShot', { volume: 0.9, rate: 0.4, ...from }); sayOnce('rayArms', MISSION4.arms); break;
    case 'armsEnd': sound.play('door', { volume: 0.5, rate: 0.9, ...from }); break;
    case 'tick':
      sound.play('select', { volume: 1, rate: 0.7 + 0.35 * (sim.boss?.ray?.ticks ?? 1) });
      if (sim.boss?.ray?.ticks === 1) hud.say('LOOK AWAY!', 1.4);
      sayOnce('rayFlash', MISSION4.flash);
      break;
    case 'flash':
      sound.play('zap', { volume: 1, rate: 0.35 });
      sound.play('explode', { volume: 0.7, rate: 1.6, ...from });
      particles.burst(at, ['#ffffff', '#fff6d8'], 50, 14, 0.1, 0.5, 0);
      rayWhite = Math.max(rayWhite, 0.35);
      shake = Math.max(shake, 0.3);
      break;
    case 'dazzled': rayWhite = 1; sayOnce('rayDazzled', MISSION4.dazzled); break;
    case 'looked': break;
    case 'sun': sound.play('chargeShot', { volume: 0.7, rate: 1.1, ...from }); if (sim.tools.has('edgeBlade')) sayOnce('raySuns', MISSION4.suns); break;
    case 'sunBack':
      particles.burst(at, GOLDS, 46, 9, 0.12, 0.8, 2);
      sound.play('explode', { volume: 1, rate: 0.8, ...from });
      sound.play('weakHit', { volume: 1, rate: 0.6, ...from });
      hud.say('RIGHT IN THE EYE!', 1.1);
      hitStop = Math.max(hitStop, 0.12);
      shake = Math.max(shake, 0.45);
      rumble(input.padDevice, 260, 0.6, 0.6);
      break;
    case 'act2': sound.play('chargeShot', { volume: 1, rate: 0.3 }); sound.play('glitch', { volume: 0.6, rate: 0.5 }); shake = Math.max(shake, 0.3); dialogue.radio(said.has('rayAct2') ? MISSION4.act2.slice(0, 1) : MISSION4.act2, true); said.add('rayAct2'); break;
    case 'dark': sound.play('door', { volume: 1, rate: 0.4 }); sound.play('zap', { volume: 0.8, rate: 0.3 }); hud.note('LIGHTS OUT', 'stay out of its light · get close behind it · hit it hard', 4, '#9fc4ff'); break;
    case 'act3': sound.play('chargeShot', { volume: 1, rate: 0.3 }); shake = Math.max(shake, 0.4); dialogue.radio(MISSION4.act3, true); break;
    case 'light': rayWhite = 0.7; sound.play('explode', { volume: 1, rate: 0.6 }); hud.say('WHITE HOT', 1.4); shake = Math.max(shake, 0.5); break;
    case 'hunt': case 'copies': break;
    case 'fade': sound.play('whoosh', { volume: 0.6, rate: 0.6, ...from }); particles.burst(at, ['#ffcf3a', '#9fc4ff'], 16, 3, 0.07, 0.6, 0); break;
    case 'seen': sound.play('zap', { volume: 0.8, rate: 0.5 }); hud.say('SEEN!', 0.9); sayOnce('raySeen', MISSION4.seen); break;
    case 'ambush':
      hud.say('AMBUSH!', 1.1);
      particles.burst(at, GOLDS, 46, 9, 0.12, 0.7, 2);
      sound.play('weakHit', { volume: 1, rate: 0.55, ...from });
      sound.play('punch', { volume: 1, rate: 0.6 });
      hitStop = Math.max(hitStop, 0.13);
      shake = Math.max(shake, 0.4);
      rumble(input.padDevice, 260, 0.7, 0.6);
      sayOnce('rayAmbush', MISSION4.ambush);
      break;
    case 'pop': sound.synth('pop', { volume: 0.9, ...from }); particles.burst(at, ['#c8d8ff', '#ffffff'], 26, 5, 0.09, 0.6, 0); hud.say('JUST A REFLECTION', 0.9); break;
    case 'last': sound.play('chargeShot', { volume: 1, rate: 0.22 }); hud.note('SEND IT BACK', sim.tools.has('edgeBlade') ? 'swing the Edge Blade as it reaches you' : 'an Ultra Blast as it reaches you', 5, '#ffcf3a'); dialogue.radio(MISSION4.last, true); break;
    case 'lastSun': sound.play('chargeShot', { volume: 1, rate: 0.6, ...from }); break;
    case 'lastSent':
      particles.burst(at, GOLDS, 34, 9, 0.1, 0.5, 0);
      sound.play('deflect', { volume: 1, rate: 0.8 + 0.2 * (sim.boss?.ray?.sent ?? 1) });
      sound.synth('clang', { volume: 1 });
      hitStop = Math.max(hitStop, 0.1);
      shake = Math.max(shake, 0.3);
      rumble(input.padDevice, 160, 0.6, 0.7);
      break;
    case 'lastBack': sound.play('deflect', { volume: 0.9, rate: 0.6, ...from }); break;
    case 'lastHit': particles.burst(at, GOLDS, 40, 8, 0.12, 0.6, 0); sound.play('explode', { volume: 0.8 }); break;
  }
}

function syncWhiteout(dt: number): void {
  rayWhite = Math.max(0, rayWhite - dt * (rayWhite > 0.6 ? 0.45 : 0.9));
  const white = rayWhite;
  stareWhite.style.opacity = white < 0.005 ? '0' : white.toFixed(3);
}

const cineEnd = (): number => (sim.boss?.mode === 'transform' ? FULL.rise.time : sim.boss?.vertex ? VERTEX.cine.end : sim.boss?.face ? FACE.cine.end : sim.boss?.fog ? FOG.cine.end : sim.boss?.mesh ? MESH.cine.end : sim.boss?.clip ? CLIP.cine.end : sim.boss?.normal ? NORMAL.cine.end : sim.boss?.ray ? RAY.cine.end : sim.boss?.edge ? EDGE.cine.end : sim.boss?.depth ? DEPTH.cine.end : sim.boss?.scale ? SCALE.introTime : sim.boss?.penrose ? PENROSE.introTime : VOID.cine.end);

/** CULL rising (its transformation): low on you, it glitching over you; wide as it climbs over the middle
 *  and the cores come in from everywhere; under it, looking up, as it unfolds; then its eye, opening, on you. */
function riseShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } {
  const b = sim.boss!;
  const R = FULL.rise;
  const c = bossCentre(b);
  const it = new THREE.Vector3(c.x, c.y, c.z);
  const p = sim.player.pos;
  const you = new THREE.Vector3(p.x, p.y + 1.4, p.z);
  const mid = new THREE.Vector3(FIELD_MIDDLE.x, VOID.top, FIELD_MIDDLE.z);
  const k = (a: number, z: number) => {
    const q = Math.min(1, Math.max(0, (t - a) / (z - a)));
    return q * q * (3 - 2 * q);
  };
  if (t < R.cores) {
    // Low, behind you: it, glitching, starting to go up
    const toIt = it.clone().sub(you).setY(0).normalize();
    const side = new THREE.Vector3(-toIt.z, 0, toIt.x);
    return { pos: you.clone().addScaledVector(toIt, -2.2).addScaledVector(side, 1.1).setY(p.y + 0.6), look: it };
  }
  if (t < R.unfold) {
    // Wide, from out over the void, turning: the cores coming in from all round
    const e = k(R.cores, R.unfold);
    const a = 0.8 + e * 0.9;
    return { pos: mid.clone().add(new THREE.Vector3(Math.sin(a) * 30, 6 + e * 6, Math.cos(a) * 30)), look: it.clone().lerp(mid, 0.25) };
  }
  if (t < R.open) {
    // Underneath, looking up as it unfolds over you
    const e = k(R.unfold, R.open);
    return { pos: mid.clone().add(new THREE.Vector3(4, 1.6, 6)), look: it.clone().add(new THREE.Vector3(0, -2 + e * 2, 0)) };
  }
  // Its eye, opening, from you: in, slowly
  const e = k(R.open, R.time);
  return { pos: you.clone().lerp(it, 0.1 + e * 0.15), look: it };
}

function cineShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  if (b.vertex) return vertexShot(t);
  if (b.face) return faceShot(t);
  if (b.fog) return fogShot(t);
  if (b.mesh) return meshShot(t);
  if (b.scale) return scaleShot(t);
  if (b.penrose) return penroseShot(t);
  if (b.clip) return clipShot(t);
  if (b.normal) return normalShot(t);
  if (b.ray) return rayShot(t);
  if (b.edge) return edgeShot(t);
  if (b.depth) return depthShot(t);
  const c = bossCentre(b);
  const cull = new THREE.Vector3(c.x, c.y, c.z);
  const hall = new THREE.Vector3(b.spawn.x, VOID.top + 4, b.spawn.z);
  const you = cine!;
  const p = sim.player.pos;
  const fwd = new THREE.Vector3(-Math.sin(you.yaw), 0, -Math.cos(you.yaw));
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const shots: [number, () => { pos: THREE.Vector3; look: THREE.Vector3 }][] = [
    [0, () => {
      // Beside you, three-quarters on: you, and it, across the hall
      const e = k(0, 3.2);
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      const pos = new THREE.Vector3(p.x, p.y + 1.7 + e * 0.5, p.z).addScaledVector(right, 2.8 - e * 0.4).addScaledVector(fwd, 1.2 + e * 1.0);
      return { pos, look: new THREE.Vector3(p.x, p.y + 1.6, p.z).lerp(cull, 0.7) };
    }],
    [3.2, () => {
      // Inside, high in a front corner, turning to watch the walls go round the room
      const e = k(3.2, 6.8);
      const a = 0.55 - e * 1.1;
      return { pos: hall.clone().add(new THREE.Vector3(Math.sin(a) * 11.5, 7.5 + e * 3, Math.cos(a) * 11.5)), look: hall.clone().add(new THREE.Vector3(-Math.sin(a) * 6, 3, -Math.cos(a) * 6)) };
    }],
    [6.8, () => {
      const e = k(6.8, 10.8);
      const a = 2.5 - e * 0.7;
      return { pos: hall.clone().add(new THREE.Vector3(Math.sin(a) * (17 + e * 8), -2.2 + e * 12, Math.cos(a) * (17 + e * 8))), look: hall.clone().setY(VOID.top + 2 + e * 2) };
    }],
    [10.8, () => {
      const e = k(10.8, 13);
      const toYou = new THREE.Vector3(p.x - c.x, 0, p.z - c.z).normalize();
      return { pos: cull.clone().addScaledVector(toYou, 6.5 - e * 3).add(new THREE.Vector3(0, 0.6 - e * 0.3, 0)), look: cull };
    }],
  ];
  if (t >= VOID.cine.end - 1.5) return null;
  return crossfade(t, shots);
}

/** The shot for `t` from a list of shots by start time, crossfading into each over its first 0.7 s. */
/** The Prologue: the page folds, and the street comes up (src/game/unfold.ts). */
function unfoldCue(ev: Extract<SimEvent, { type: 'unfold' }>, ear: Vec3): void {
  const from = { at: ev.at, listener: ear, facing: sim.player.yaw, reach: 60 }, paper = ['#f4ecdc', '#e8d8c0', '#6aa8e8', '#a85a48'];
  switch (ev.what) {
    case 'fold':
      sound.music(null);
      sound.play('glitch', { volume: 0.6, rate: 0.6 });
      sound.synth('rumble', { volume: 0.9 });
      sound.play('whoosh', { volume: 0.9, rate: 0.35 });
      shake = Math.max(shake, 0.4);
      rumble(input.padDevice, 900, 0.5, 0.7);
      dialogue.radio(PROLOGUE.fold, true);
      break;
    case 'open':
      sound.music('prologue');
      hud.say('THE UNFOLDING', 2.6);
      sound.play('ready', { volume: 0.7, rate: 0.8 });
      break;
    case 'section':
      sound.play('door', { volume: 0.7, rate: 0.55, ...from });
      sound.play('whoosh', { volume: 0.7, rate: 0.7, ...from });
      sound.play('land', { volume: 0.8, rate: 0.6, ...from });
      shake = Math.max(shake, 0.14);
      for (const x of [-6, 0, 6]) particles.burst({ x, y: 0.4, z: ev.at.z }, paper, 14, 5, 0.14, 0.9, 5);
      break;
    case 'timber':
      sound.play('crumble', { volume: 1, rate: 0.6 });
      sound.play('whoosh', { volume: 1, rate: 0.4 });
      dialogue.radio(PROLOGUE.timber, true);
      break;
    case 'down':
      sound.play('explode', { volume: 1, rate: 0.5 });
      sound.play('land', { volume: 1, rate: 0.5 });
      shake = Math.max(shake, 0.55);
      rumble(input.padDevice, 350, 0.9, 0.6);
      for (const x of [-6, -3, 0, 3, 6]) for (const z of [-28, -34, -40]) particles.burst({ x, y: 0.2, z }, ['#e8d8c0', '#c8b494', '#ffffff'], 9, 5, 0.2, 1.1, 2);
      break;
    case 'plate': sound.play('select', { volume: 0.7, rate: 0.6 }); sound.play('door', { volume: 0.7, rate: 0.5 }); break;
    case 'shutter': sound.play('ready', { volume: 0.8, rate: 1.1 }); sound.play('door', { volume: 1, rate: 0.9 }); hud.note("IT'S UP", 'go!', 1.4, '#5aff8a'); break;
  }
}
/** How far the camera's come in from the side of the page (0: side on; 1: your own view). */
let sideK = 1;
let sideAhead = 0;
/** The page is seen side on, from a long way off, through a narrow lens (so it's flat). As it folds the lens widens and the
 *  camera comes in, down behind you. */
function sideCamera(dt: number): void {
  const u = sim.unfold;
  if (!u || u.mode === 'open') {
    if (sideK < 1) { sideK = 1; fov = camera.fov; }
    return;
  }
  const smooth = (q: number) => { const e = Math.max(0, Math.min(1, q)); return e * e * (3 - 2 * e); };
  sideK = u.mode === 'flat' ? 0 : smooth((u.t - 1.1) / (UNFOLD.fold - 1.2));
  sideAhead += (u.face * SIDE.ahead - sideAhead) * Math.min(1, dt * 2.5);
  const p = sim.player.pos, k = sideK, yours = camera.position, half = (d: number) => Math.tan((d * Math.PI) / 360);
  const lens = SIDE.fov + (settings.fov - SIDE.fov) * k * k, near = Math.max(0.05, yours.z - p.z);
  const tall = SIDE.tall + (2 * half(settings.fov) * near - SIDE.tall) * k, d = tall / (2 * half(lens));
  const j = jolt(0.3);
  camera.position.set(p.x + sideAhead * (1 - k) + (yours.x - p.x) * k + (Math.random() - 0.5) * j, SIDE.up + (yours.y - SIDE.up) * k + (Math.random() - 0.5) * j, p.z + d);
  camera.quaternion.slerpQuaternions(new THREE.Quaternion(), camera.quaternion.clone(), k);
  camera.fov = lens;
  camera.near = Math.max(0.05, d - 12);
  camera.updateProjectionMatrix();
}

function crossfade(t: number, shots: [number, () => { pos: THREE.Vector3; look: THREE.Vector3 }][]): { pos: THREE.Vector3; look: THREE.Vector3 } {
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  let i = 0;
  while (i + 1 < shots.length && t >= shots[i + 1][0]) i++;
  const now = shots[i][1]();
  // Crossfade from the last shot over its first moments
  const blend = i > 0 ? k(shots[i][0], shots[i][0] + 0.7) : 1;
  if (blend >= 1) return now;
  const before = shots[i - 1][1]();
  const e = blend * blend * (3 - 2 * blend);
  return { pos: before.pos.lerp(now.pos, e), look: before.look.lerp(now.look, e) };
}

/**
 * VERTEX's cinematic, filmed: over your shoulder into the quiet tower, tilting up to the light at the
 * hatch; from the floor, looking up at it perched on the rim; wide from the side as it drops and lands; in
 * close as it opens up and talks; then back to you.
 */
function vertexShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  const v = b.vertex!;
  const c = VERTEX.cine;
  if (t >= c.end - 1.5) return null;
  const vc = bossCentre(b);
  const ball = new THREE.Vector3(vc.x, vc.y, vc.z);
  const mid = new THREE.Vector3((v.min.x + v.max.x) / 2, v.floorY, (v.min.z + v.max.z) / 2);
  const hatch = mid.clone().setY(v.floorY + c.hatch);
  const you = cine!;
  const p = sim.player.pos;
  const fwd = new THREE.Vector3(-Math.sin(you.yaw), 0, -Math.cos(you.yaw));
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      // Over your shoulder, into the tower; tilting up to the light at the hatch
      const e = ease(k(0.3, 2.6));
      const pos = new THREE.Vector3(p.x, p.y + 2.2 + e * 0.6, p.z).addScaledVector(fwd, -2.6 + e * 0.8).add(new THREE.Vector3(-fwd.z * 0.9, 0, fwd.x * 0.9));
      return { pos, look: mid.clone().setY(v.floorY + 2.5).lerp(hatch, e * 0.85) };
    }],
    [c.peekAt + 0.1, () => {
      // Up under the roof, close, looking up at it on the rim
      const e = k(c.peekAt, c.dropAt);
      return { pos: hatch.clone().add(new THREE.Vector3(-3 - e * 0.6, -4.8 + e * 0.4, 4.2 + e * 0.6)), look: ball.clone().lerp(hatch, 0.2) };
    }],
    [c.dropAt + 0.15, () => {
      // Wide, from the side, high, following it down; then the landing
      const e = ease(k(c.dropAt, c.showFrom));
      return { pos: mid.clone().add(new THREE.Vector3(12 - e * 2, 6.5 - e * 3, 9 - e * 1)), look: ball.clone().lerp(mid.clone().setY(v.floorY + 1.5), 0.3) };
    }],
    [c.showFrom - 0.5, () => {
      // In close, from where you are: it opens up, and talks
      const e = ease(k(c.showFrom - 0.5, c.end - 1.5));
      const toYou = new THREE.Vector3(p.x - vc.x, 0, p.z - vc.z).normalize();
      return { pos: ball.clone().addScaledVector(toYou, 6.8 - e * 2.4).add(new THREE.Vector3(0, 0.5 - e * 0.2, 0)), look: ball };
    }],
  ]);
}

/**
 * FACE's cinematic, filmed: over your shoulder from the doorway, its bare core hanging in the dark hall;
 * low by a pylon, tilting up as the pylons light and the field rolls on overhead; circling it close as its
 * panels fly in; in close from your side as its shell seals and it talks; then back to you.
 */
function faceShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  const f = b.face!;
  const c = FACE.cine;
  if (t >= c.end - 1.5) return null;
  const fc = bossCentre(b);
  const core = new THREE.Vector3(fc.x, fc.y, fc.z);
  const floor = f.floorY;
  const you = cine!;
  const p = sim.player.pos;
  const fwd = new THREE.Vector3(-Math.sin(you.yaw), 0, -Math.cos(you.yaw));
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  const toYou = new THREE.Vector3(p.x - fc.x, 0, p.z - fc.z).normalize();
  const side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  return crossfade(t, [
    [0, () => {
      // Just ahead of you on the landing (behind is the doorway's water): the dark hall, its bare core in the middle
      const e = ease(k(0, c.powerFrom));
      const pos = new THREE.Vector3(p.x, p.y + 2.4 - e * 0.4, p.z).addScaledVector(fwd, 0.4 + e * 1.6).addScaledVector(new THREE.Vector3(-fwd.z, 0, fwd.x), 0.8);
      return { pos, look: core.clone().setY(core.y - 0.5) };
    }],
    [c.powerFrom, () => {
      // Low, by a pylon to the side of it, tilting up as the field comes on
      const e = ease(k(c.powerFrom, c.buildFrom));
      const pylon = core.clone().addScaledVector(toYou, 4).addScaledVector(side, -6).setY(floor);
      const pos = pylon.clone().addScaledVector(toYou, 4.5).addScaledVector(side, 3.2 - e * 0.8).setY(floor + 1.4);
      const up = core.clone().setY(9);
      return { pos, look: pylon.clone().setY(floor + 5.4).lerp(up, e * 0.4) };
    }],
    [c.buildFrom - 0.2, () => {
      // Circling it, close, as its panels fly in
      const e = k(c.buildFrom - 0.2, c.sealAt);
      const a = -0.9 + e * 1.5;
      const dir = toYou.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
      return { pos: core.clone().addScaledVector(dir, 10 - e * 1.5).add(new THREE.Vector3(0, 2.2 - e * 1.6, 0)), look: core };
    }],
    [c.sealAt - 0.1, () => {
      // In close, from your side: sealed, eyes lit, talking
      const e = ease(k(c.sealAt, c.end - 1.5));
      return { pos: core.clone().addScaledVector(toYou, 8.4 - e * 2).add(new THREE.Vector3(0, 0.3, 0)), look: core };
    }],
  ]);
}

/**
 * FOG's cinematic, filmed: over your shoulder at the grove, every lantern lit; backing away
 * before it as it comes across the grove, a paleness in the dark, the lanterns going out behind it; low in front of you,
 * looking up as it stands up out of the mist, Pip glowing in its chest; in close on its hood as it talks;
 * back over your shoulder as it sinks into the mist; then back to you.
 */
function fogShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  const f = b.fog!;
  const c = FOG.cine;
  if (t >= c.end - 1.5) return null;
  const you = cine!;
  const p = sim.player.pos;
  const y0 = f.floorY;
  const fwd = new THREE.Vector3(-Math.sin(you.yaw), 0, -Math.cos(you.yaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const from = new THREE.Vector3(f.cineFrom.x, y0, f.cineFrom.z);
  const to = new THREE.Vector3(f.cineTo.x, y0, f.cineTo.z);
  const trail = to.clone().sub(from).setY(0).normalize();
  const across = new THREE.Vector3(-trail.z, 0, trail.x);
  const toYou = new THREE.Vector3(p.x - to.x, 0, p.z - to.z).normalize();
  const side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      // Over your shoulder: the grove, every lantern lit, the far side of it
      const e = ease(k(0, c.trailFrom));
      const pos = new THREE.Vector3(p.x, p.y + 2.3, p.z).addScaledVector(fwd, -1.6 + e * 0.8).addScaledVector(right, 0.9);
      return { pos, look: from.clone().setY(y0 + 1.2 - e * 0.6) };
    }],
    [c.trailFrom - 0.3, () => {
      // Backing away before it as it comes, over the stones, the lanterns going out behind it
      const e = ease(k(c.trailFrom, c.trailTo));
      const at = from.clone().lerp(to, e);
      const pos = at.clone().addScaledVector(across, 3.4).addScaledVector(trail, 6.5 - e * 2).setY(y0 + 4.6);
      return { pos, look: at.clone().setY(y0 + 1.8) };
    }],
    [c.riseAt - 0.4, () => {
      // Low, in front of you, looking up as it stands up out of the mist
      const e = ease(k(c.riseAt, c.riseAt + 1.6));
      const pos = to.clone().addScaledVector(toYou, 3.3).addScaledVector(side, 1.3).setY(y0 + 0.7);
      return { pos, look: to.clone().setY(y0 + 0.8 + e * 1.6) };
    }],
    [c.riseAt + 1.9, () => {
      // In close on its hood as it talks, then down to Pip in its chest
      const e = ease(k(c.riseAt + 1.9, c.sinkAt));
      const pos = to.clone().addScaledVector(toYou, 2.9 - e * 0.4).addScaledVector(side, 0.5).setY(y0 + 2.9 - e * 0.6);
      return { pos, look: to.clone().setY(y0 + 3 - e * 1.2) };
    }],
    [c.sinkAt - 0.1, () => {
      // Back over your shoulder as it sinks into the mist
      const e = ease(k(c.sinkAt, c.end - 1.5));
      const pos = new THREE.Vector3(p.x, p.y + 2.2, p.z).addScaledVector(toYou, 1.4 - e * 0.4).addScaledVector(side, 0.8);
      return { pos, look: to.clone().setY(y0 + 1.6 - e * 0.8) };
    }],
  ]);
}

/**
 * DEPTH's cinematic, filmed: over your shoulder at the empty seam in the floor; low at its foot, looking up as
 * the plates stack, rising with them; high over the top as its armour closes; in close on its eye as it opens;
 * from behind you as it sorts you (the column beside you); then back to you.
 */
function depthShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  const c = DEPTH.cine;
  if (t >= c.end - 1.5) return null;
  const you = cine!;
  const p = sim.player.pos;
  const base = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z);
  const eye = base.clone().setY(b.pos.y + DEPTH.centreY);
  const top = base.clone().setY(b.pos.y + DEPTH.height);
  const fwd = new THREE.Vector3(-Math.sin(you.yaw), 0, -Math.cos(you.yaw));
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const toYou = new THREE.Vector3(p.x - base.x, 0, p.z - base.z).normalize();
  const side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  const stacked = c.stackFrom + (DEPTH.plates - 1) * c.stackEvery + c.rise;
  return crossfade(t, [
    [0, () => {
      // Over your shoulder: the seam of light in the floor, and nothing on it
      const e = ease(k(0, c.stackFrom + 0.6));
      const pos = new THREE.Vector3(p.x, p.y + 2.2, p.z).addScaledVector(fwd, -1.4 + e * 1.2).addScaledVector(right, 0.8);
      return { pos, look: base.clone().setY(b.pos.y + 0.5 + e * 1.5) };
    }],
    [c.stackFrom + 0.4, () => {
      // Low by its foot, looking up as it stacks, rising with it
      const e = ease(k(c.stackFrom + 0.4, stacked));
      const pos = base.clone().addScaledVector(toYou, 6).addScaledVector(side, 3.5 - e * 2).setY(b.pos.y + 0.6 + e * 3);
      return { pos, look: base.clone().setY(b.pos.y + 1 + e * (DEPTH.height - 2)) };
    }],
    [c.lidAt - 0.3, () => {
      // High over the top: the armour closing
      const e = ease(k(c.lidAt - 0.3, c.eyeAt));
      const pos = top.clone().addScaledVector(toYou, 4.5 - e).addScaledVector(side, -2 + e).add(new THREE.Vector3(0, 4 - e, 0));
      return { pos, look: top };
    }],
    [c.eyeAt - 0.2, () => {
      // In close on its eye as it opens and finds you
      const e = ease(k(c.eyeAt - 0.2, c.sortAt));
      const dir = toYou.clone().addScaledVector(side, 0.35 - e * 0.35).normalize();
      return { pos: eye.clone().addScaledVector(dir, DEPTH.half * 1.5 + 5.5 - e * 1.5).add(new THREE.Vector3(0, 0.4, 0)), look: eye };
    }],
    [c.sortAt - 0.4, () => {
      // Behind you and up: the column beside you, the tower over you both
      const e = ease(k(c.sortAt - 0.4, c.end - 1.5));
      const pos = new THREE.Vector3(p.x, p.y + 3.5 + e, p.z).addScaledVector(toYou, 4.5 + e).addScaledVector(side, 1.5);
      return { pos, look: new THREE.Vector3(p.x, p.y + 1, p.z).lerp(eye, 0.45) };
    }],
  ]);
}

/**
 * MESH's cinematic, filmed: over your shoulder at a hall with nobody in it; low over the floor as it humps up and
 * something stands up out of it; round it as it tries on all six; in close as it talks; and high up, looking down
 * on you, very small, as it goes back under you.
 */
function scaleShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!, end = SCALE.introTime;
  if (t >= end - 0.9) return null;
  // Down on the paving with something the size of a mouse, and you a tower behind it; then side on, as it comes up
  // past your knees, your guns, your roof; then over your shoulder, and it hasn't stopped
  const p = sim.player.pos, at = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z), you = new THREE.Vector3(p.x, p.y, p.z);
  const toYou = you.clone().sub(at).setY(0).normalize(), side = new THREE.Vector3(-toYou.z, 0, toYou.x), size = b.scale!.size;
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a))), ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => ({ pos: at.clone().addScaledVector(toYou, -2.6 - size * 1.5 + k(0, 2.2) * 0.4).addScaledVector(side, 0.5).setY(b.pos.y + 0.55 + size * 0.4), look: at.clone().addScaledVector(toYou, 6).setY(b.pos.y + 1.4) })],
    [2.1, () => { const e = ease(k(2.1, 4.4)); return { pos: at.clone().lerp(you, 0.5).addScaledVector(side, 15 + e * 9).setY(b.pos.y + 2.4 + e * 2.4), look: at.clone().lerp(you, 0.5 - e * 0.22).setY(b.pos.y + 1.6 + e * 4) }; }],
    [4.3, () => { const e = ease(k(4.3, end - 0.9)); return { pos: you.clone().addScaledVector(toYou, 5 + e * 1.5).addScaledVector(side, -2.6).setY(p.y + 3), look: at.clone().setY(b.pos.y + 5 + e * 3) }; }],
  ]);
}

/** VANTAGE builds itself: from right under it, looking up; round the side of it, where it doesn't meet; and down
 *  its own eye's line, where it does. */
function penroseShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!, end = PENROSE.introTime;
  if (t >= end - 0.9) return null;
  const c = bossCentre(b), it = new THREE.Vector3(c.x, c.y, c.z), e = penroseEye(b), p = sim.player.pos;
  const eye = new THREE.Vector3(e.x, e.y + 1.55, e.z), away = eye.clone().sub(it).setY(0).normalize(), side = new THREE.Vector3(-away.z, 0, away.x);
  const k = (a: number, z: number) => { const q = Math.min(1, Math.max(0, (t - a) / (z - a))); return q * q * (3 - 2 * q); };
  return crossfade(t, [
    [0, () => ({ pos: new THREE.Vector3(p.x, p.y + 0.5, p.z).lerp(it.clone().setY(p.y + 0.5), 0.35 + 0.1 * k(0, 1.7)), look: it })],
    [1.6, () => { const a = k(1.6, 3.3); return { pos: it.clone().addScaledVector(side, 17 - a * 3).addScaledVector(away, -6 + a * 12).setY(it.y + 1.5 - a * 5), look: it }; }],
    [3.1, () => ({ pos: eye.clone().lerp(it, 0.02 + 0.12 * k(3.1, end - 0.9)), look: it })],
  ]);
}

function meshShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!, m = b.mesh!, c = MESH.cine;
  if (t >= c.end - 1.2) return null;
  const p = sim.player.pos, you = cine!, floor = m.floorY;
  const centre = new THREE.Vector3(m.home.x, floor + 3.4, m.home.z);
  const fwd = new THREE.Vector3(-Math.sin(you.yaw), 0, -Math.cos(you.yaw)), right = new THREE.Vector3(-fwd.z, 0, fwd.x);
  const toYou = new THREE.Vector3(p.x - centre.x, 0, p.z - centre.z).normalize(), side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a))), ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      const e = ease(k(0, c.rise));
      return { pos: new THREE.Vector3(p.x, p.y + 2.4, p.z).addScaledVector(fwd, -2 + e).addScaledVector(right, 1), look: centre.clone().setY(floor + 1.2) };
    }],
    [c.rise - 0.4, () => {
      const e = ease(k(c.rise - 0.4, c.shapes));
      return { pos: centre.clone().addScaledVector(toYou, 9.5 - e * 1.5).addScaledVector(side, 3).setY(floor + 1.5), look: centre.clone().setY(floor + 1.6 + e * 2) };
    }],
    [c.shapes - 0.1, () => {
      const e = k(c.shapes, c.talk), a = 0.35 - e * 1.5;
      return { pos: centre.clone().addScaledVector(toYou, Math.cos(a) * 8.5).addScaledVector(side, Math.sin(a) * 8.5).setY(floor + 2.6 + e), look: centre.clone().setY(floor + 3.6) };
    }],
    [c.talk - 0.1, () => {
      const e = ease(k(c.talk, c.sink));
      return { pos: centre.clone().addScaledVector(toYou, 10.5 - e * 2).addScaledVector(side, -1.2).setY(floor + 2.4), look: centre.clone().setY(floor + 4) };
    }],
    [c.sink - 0.2, () => {
      const e = ease(k(c.sink, c.end - 1.2)), you3 = new THREE.Vector3(p.x, p.y + 1, p.z);
      return { pos: you3.clone().addScaledVector(toYou, 5 - e * 1.5).setY(floor + 11 - e * 5), look: you3.lerp(centre, 0.45 - e * 0.2) };
    }],
  ]);
}

/**
 * CLIP's cinematic, filmed: over your shoulder at the empty middle of the island; low, looking up at it as
 * it renders in from the head down; in close on its face as it talks; up high and wide as it copies itself
 * in a ring round you; in front as they snap back together; from the side as it brings the sheet down between you; then back to you.
 */
function clipShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  const c = CLIP.cine;
  if (t >= c.end - 1.5) return null;
  const p = sim.player.pos;
  const home = b.clip!.home;
  const centre = new THREE.Vector3(home.x, home.y + CLIP.centreY, home.z);
  const head = centre.clone().setY(home.y + 2.2);
  const toYou = new THREE.Vector3(p.x - home.x, 0, p.z - home.z).normalize();
  const side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      // Over your shoulder, high: the empty middle of the island, the edge of the world past it
      const e = ease(k(0, c.build[0] + 0.6));
      const pos = new THREE.Vector3(p.x, p.y + 3.6 - e * 1.5, p.z).addScaledVector(toYou, 2.6 - e * 1.8).addScaledVector(side, 0.9);
      return { pos, look: centre.clone().setY(home.y + 1.6 + e * 0.6) };
    }],
    [c.build[0] + 0.4, () => {
      // Low in front, looking up at it as it renders in, head first
      const e = ease(k(c.build[0] + 0.4, c.build[1] + 0.4));
      const pos = centre.clone().addScaledVector(toYou, 4.2 - e * 0.8).addScaledVector(side, 1.2 - e * 0.6).setY(home.y + 0.4);
      return { pos, look: head.clone().setY(head.y - e * 0.8) };
    }],
    [c.build[1] + 0.4, () => {
      // In close on its face as it talks
      const e = ease(k(c.build[1] + 0.4, c.splitAt));
      return { pos: head.clone().addScaledVector(toYou, 2.6 - e * 0.5).addScaledVector(side, -0.4), look: head.clone().setY(head.y - 0.15) };
    }],
    [c.splitAt - 0.1, () => {
      // Up high and wide: the ring of it round you, the whole island under it
      const e = ease(k(c.splitAt - 0.1, c.mergeAt - 0.4));
      const a = 0.5 + e * 0.6;
      const dir = toYou.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a));
      return { pos: centre.clone().addScaledVector(dir, 17 - e * 4).setY(home.y + 12 - e * 4), look: centre.clone().lerp(new THREE.Vector3(p.x, p.y, p.z), 0.35) };
    }],
    [c.mergeAt - 0.35, () => {
      // In front, as they snap back into it
      const e = ease(k(c.mergeAt - 0.35, c.settle));
      return { pos: centre.clone().addScaledVector(toYou, 6 - e * 1.6).addScaledVector(side, 1.4).setY(home.y + 1.5), look: centre.clone().setY(centre.y + 0.4) };
    }],
    [c.settle - 0.15, () => {
      // Off to one side, along the sheet as it comes down between you: the world this side, and the lines that side
      const e = ease(k(c.settle - 0.15, c.end - 1.5));
      return { pos: centre.clone().addScaledVector(side, 9.5 - e * 1.5).addScaledVector(toYou, 7.5).setY(home.y + 4.6 - e), look: centre.clone().addScaledVector(toYou, 1.6) };
    }],
  ]);
}

/**
 * NORMAL's cinematic, filmed: low behind you by the door, the dark hall, its lights coming on; over its shoulder as it
 * points at a wall; back in a corner, wide, as the whole hall goes over, weights and all, and it points again and
 * back it goes; in close on its head as it points at you.
 */
function normalShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!, n = b.normal!, C = NORMAL.cine;
  if (t >= C.end - 1.5) return null;
  const r = n.room, floor = r.centre.y - r.half, p = sim.player.pos;
  const it = new THREE.Vector3(r.centre.x, floor + NORMAL.centreY, b.spawn.z), head = it.clone().setY(floor + NORMAL.height - 0.8);
  const w = new THREE.Vector3(CINE_WALL.x, 0, CINE_WALL.z);
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      const e = ease(k(0, C.point));
      return { pos: new THREE.Vector3(r.centre.x + 2.2 - e, floor + 1 + e * 0.6, r.centre.z + r.half - 1.4), look: it.clone().setY(floor + 5 + e * 3) };
    }],
    [C.point - 0.1, () => {
      const e = ease(k(C.point, C.tip));
      return { pos: head.clone().addScaledVector(w, -7 + e).add(new THREE.Vector3(0, 2.2, 6)), look: head.clone().addScaledVector(w, 8).setY(head.y - 1.5) };
    }],
    [C.tip - 0.15, () => {
      // The middle of the hall stays put; everything goes round it
      const e = ease(k(C.tip, C.you));
      return { pos: new THREE.Vector3(r.centre.x - 2 + e * 4, r.centre.y + 2.5 - e * 2, r.centre.z + r.half - 1.2), look: new THREE.Vector3(r.centre.x, r.centre.y - 2, r.centre.z - 3) };
    }],
    [C.you - 0.2, () => {
      const e = ease(k(C.you, C.end - 1.5)), toYou = new THREE.Vector3(p.x - it.x, 0, p.z - it.z).normalize(), side = new THREE.Vector3(-toYou.z, 0, toYou.x);
      return { pos: head.clone().addScaledVector(toYou, 9 - e * 1.5).addScaledVector(side, 3.5).setY(head.y - 2 + e * 0.6), look: head.clone().setY(head.y - 1.5) };
    }],
  ]);
}

/** What NORMAL's doing: heard, seen, and Rivet on it the first time. */
/** What CLIP does (src/game/clip.ts): how it looks, sounds and feels, and what's said about it the first time. */
function clipCue(ev: Extract<SimEvent, { type: 'clip' }>, ear: Vec3): void {
  const at = ev.at, here = { at, listener: ear }, say = (key: string) => {
    if (chapter !== 'mission7' || said.has(key)) return;
    said.add(key);
    dialogue.radio(MISSION7[key], true);
  };
  const jolt = (k: number, ms = 300) => { shake = Math.max(shake, k); rumble(input.padDevice, ms, k, Math.min(1, k * 1.4)); };
  const G = [CLIP_MINT, CLIP_MAGENTA, '#ffffff'], act = sim.boss?.clip?.act ?? 0;
  switch (ev.what) {
    case 'split':
      sound.play('glitch', { volume: 1, rate: 0.7, ...here });
      sound.play('select', { volume: 0.6, rate: 0.5 });
      particles.burst(at, G, 40, 9, 0.09, 0.6, 0);
      jolt(0.2);
      break;
    case 'merge':
      sound.play('explode', { volume: 0.7, rate: 0.9 });
      particles.burst(at, G, 50, 10, 0.12, 0.7, 0);
      jolt(0.35);
      break;
    case 'sheet':
      sound.synth('bash', { volume: 1, ...here });
      sound.play('glitch', { volume: 1, rate: 0.4 });
      for (let i = -3; i <= 3; i++) particles.burst({ x: at.x + i * 3, y: at.y - 1.3, z: at.z }, G, 10, 6, 0.09, 0.6, 0);
      jolt(0.5, 400);
      sound.music(bossTheme());
      break;
    case 'round':
      sound.play('whoosh', { volume: 0.9, rate: 0.6 });
      sound.play('glitch', { volume: 0.7, rate: 0.8 });
      break;
    case 'copies': say('copies'); break;
    case 'deleted':
      particles.burst(at, [CLIP_MAGENTA, '#ffffff'], 30, 8, 0.09, 0.5, 0);
      sound.play('glitch', { volume: 0.9, rate: 1.5, ...here });
      sound.synth('pop', { volume: 0.7, ...here });
      hud.say('DELETED', 0.8);
      break;
    case 'caught':
      // The world goes over it: it's here
      particles.burst(at, G, 60, 12, 0.12, 0.7, 0);
      sound.synth('clang', { volume: 1, ...here });
      sound.play('weakHit', { volume: 1 });
      sound.play('glitch', { volume: 1, rate: 0.5, ...here });
      hitStop = WEAK_HIT_STOP;
      jolt(0.45);
      hud.say('DRAWN', 1.2);
      say('caught1');
      break;
    case 'wiped':
      sound.play('explode', { volume: 0.9, rate: 0.5 });
      sound.play('glitch', { volume: 1, rate: 0.35 });
      jolt(0.8, 500);
      hud.say('WIPED', 1.4);
      say('wiped');
      break;
    case 'heave':
      sound.synth('whistle', { volume: 0.6, ...here });
      sound.play('glitch', { volume: 0.6, rate: 0.6, ...here });
      say('heave');
      break;
    case 'heaved': sound.play('whoosh', { volume: 1, rate: 0.5 }); sound.synth('rumble', { volume: 0.8 }); jolt(0.3); break;
    case 'fumble':
      particles.burst(at, G, 24, 8, 0.09, 0.5, 0);
      sound.play('deflect', { volume: 0.9, ...here });
      hud.say('IT SLIPPED', 1);
      break;
    case 'flicker': break; // (clipFlicker)
    case 'streak':
      sound.play('whoosh', { volume: 0.9, rate: 0.8, ...here });
      sound.play('glitch', { volume: 0.6, rate: 1.6, ...here });
      say('streak');
      break;
    case 'echo':
      sound.play('glitch', { volume: 0.8, rate: 0.5 });
      sound.play('whoosh', { volume: 0.5, rate: 0.5 });
      say('echo');
      break;
    case 'pop':
      particles.burst({ ...at, y: at.y + 0.6 }, [CLIP_MINT, '#ff3050'], 8, 4, 0.07, 0.35, 0);
      sound.play('zap', { volume: 0.35, rate: 1.6, ...here });
      break;
    case 'tear':
      sound.synth('horn', { volume: 0.9 });
      sound.play('glitch', { volume: 1, rate: 0.35 });
      jolt(0.4, 900);
      say('half');
      break;
    case 'shut': sound.synth('bash', { volume: 1 }); jolt(0.6, 500); break;
    case 'gift':
      // A piece of it comes off in his hand
      particles.burst(at, G, 90, 15, 0.13, 0.9, 0);
      airBursts.start(at, { colour: CLIP_MINT, reach: 9, jet: false });
      airBursts.start(at, { colour: CLIP_MAGENTA, reach: 6, jet: false });
      sound.play('explode', { volume: 1, rate: 0.8 });
      sound.play('weakHit', { volume: 1 });
      sound.play('glitch', { volume: 1, rate: 1.4 });
      hitStop = WEAK_HIT_STOP * 2;
      jolt(0.9, 600);
      hud.say('CLIP DASH', 2.4);
      hud.note(TOOLS.clipDash.blurb.toUpperCase(), toolHow('clipDash'), 8, TOOLS.clipDash.colour);
      say('gift');
      break;
    case 'free': break;
    case 'cage':
      sound.play('door', { volume: 0.9, rate: 1.4, ...here });
      sound.play('glitch', { volume: 0.7, rate: 0.9, ...here });
      particles.burst(at, G, 26, 6, 0.08, 0.5, 0);
      say('cage');
      break;
    case 'wall': sound.play('whoosh', { volume: 1, rate: 0.45, ...here }); sound.synth('rumble', { volume: 0.4, ...here }); break;
    case 'wallHit': sound.synth('bash', { volume: 1 }); particles.burst(at, G, 26, 8, 0.09, 0.5, 0); jolt(0.5); say('wallHit'); break;
    case 'wallThrough':
      particles.burst(at, [CLIP_MINT, '#ffffff'], 30, 9, 0.08, 0.5, 0);
      sound.synth('pop', { volume: 0.8 });
      hud.say('THROUGH', 0.8);
      break;
    case 'unlock':
      sound.synth('clang', { volume: 1, ...here });
      sound.play('door', { volume: 0.8, rate: 1.8, ...here });
      particles.burst(at, G, 40, 9, 0.1, 0.6, 0);
      hud.say('ITS CAGE IS OPEN', 1.6);
      say('unlock');
      break;
    case 'breach':
      clipMesh.broken();
      particles.burst(at, G, 80, 14, 0.13, 0.8, 0);
      sound.play('explode', { volume: 1, rate: act === 4 ? 0.5 : 0.8, ...here });
      sound.play('weakHit', { volume: 1 });
      sound.synth('clang', { volume: 1, ...here });
      hitStop = WEAK_HIT_STOP * (act === 4 ? 3 : 1.5);
      jolt(act === 4 ? 1 : 0.6, 500);
      if (act < 4) hud.say('GOT YOU', 1.2);
      break;
    case 'run': say('run'); sound.play('crumble', { volume: 1, rate: 0.5 }); jolt(0.5, 900); break;
    case 'paste':
      particles.burst({ ...at, y: at.y + 0.3 }, G, 40, 9, 0.12, 0.6, 0);
      sound.play('land', { volume: 1, rate: 0.7, ...here });
      sound.play('glitch', { volume: 0.7, rate: 1.1, ...here });
      break;
    case 'corner': hud.say('NOWHERE LEFT', 1.6); say('corner'); sound.synth('horn', { volume: 0.6, ...here }); break;
  }
}

function normalCue(ev: Extract<SimEvent, { type: 'normal' }>, ear: Vec3): void {
  const at = ev.at, here = { at, listener: ear }, say = (key: string) => {
    if (chapter !== 'mission6' || said.has(key)) return;
    said.add(key);
    dialogue.radio(MISSION6[key], true);
  };
  const jolt = (k: number, ms = 300) => { shake = Math.max(shake, k); rumble(input.padDevice, ms, k, Math.min(1, k * 1.4)); };
  const V = ['#b080ff', '#ffffff', '#ffe060'];
  switch (ev.what) {
    case 'volley':
      particles.burst(at, V, 14, 6, 0.07, 0.35, 0);
      sound.play('zap', { volume: 0.8, rate: 1.3, ...here });
      normalMesh.fire();
      break;
    case 'slam': case 'land':
      particles.burst({ ...at, y: at.y + 0.2 }, ['#b080ff', '#ffffff', '#ff8a3a'], 40, 10, 0.11, 0.6, 6);
      sound.synth('bash', { volume: 1, ...here });
      sound.play('punch', { volume: 1, rate: 0.5, ...here });
      normalMesh.landed();
      jolt(0.5, 350);
      say('slam');
      break;
    case 'cinePoint': case 'point':
      sound.synth('horn', { volume: 0.7, ...here });
      sound.play('select', { volume: 0.7, rate: 0.5 });
      if (ev.what === 'point') hud.say('THAT WAY IS DOWN', 1.2);
      break;
    case 'crushed':
      particles.burst(at, V, 60, 13, 0.13, 0.7, 6);
      particles.burst(at, ['#4a4660', '#8a859c'], 30, 9, 0.18, 0.9, 12);
      sound.synth('clang', { volume: 1, ...here });
      sound.play('weakHit', { volume: 1 });
      sound.play('crumble', { volume: 0.8, rate: 0.6, ...here });
      hitStop = WEAK_HIT_STOP * 1.5;
      normalMesh.thrown();
      jolt(0.7, 450);
      hud.say('FLATTENED', 1.4);
      say('crushed');
      break;
    case 'up':
      sound.play('land', { volume: 1, rate: 0.6, ...here });
      particles.burst({ ...at, y: at.y + 0.3 }, V, 20, 6, 0.08, 0.4, 6);
      break;
    case 'act2':
      normalMesh.flare();
      sound.synth('rumble', { volume: 1, ...here });
      jolt(0.35);
      say('act2');
      break;
    case 'boots':
      normalMesh.flare();
      particles.burst(at, V, 50, 11, 0.1, 0.7, 0);
      sound.synth('rumble', { volume: 1, ...here });
      sound.play('door', { volume: 1, rate: 0.4 });
      jolt(0.45, 600);
      say('half');
      break;
    case 'gone': particles.burst(at, ['#4a4660', '#8a859c', '#b080ff'], 24, 7, 0.16, 0.7, 6); sound.synth('pop', { volume: 0.6, ...here }); break;
    case 'band': sound.synth('whistle', { volume: 0.8, ...here }); say('pulled'); break;
    case 'pull': sound.play('whoosh', { volume: 1, rate: 0.6 }); jolt(0.15); break;
    case 'lockHit': particles.burst(at, ['#ffd050', '#ffffff'], 8, 5, 0.06, 0.3, 6); sound.play('hit', { volume: 0.6, rate: 1.2, ...here }); break;
    case 'lockShut': sound.play('deflect', { volume: 0.5, ...here }); say('lockShut'); break;
    case 'lock': {
      const left = sim.boss ? locksLeft(sim.boss) : 0;
      particles.burst(at, ['#ffd050', '#ffffff', '#c89a40'], 40, 9, 0.11, 0.7, 8);
      sound.synth('clang', { volume: 1, ...here });
      sound.play('weakHit', { volume: 1 });
      hitStop = WEAK_HIT_STOP;
      normalMesh.thrown();
      jolt(0.5);
      hud.say(left ? `${left} LOCK${left > 1 ? 'S' : ''} LEFT` : 'LOOK OUT BELOW', 1.6);
      say('lock');
      if (left === 1) say('plumb');
      break;
    }
    case 'crash':
      particles.burst(at, ['#b080ff', '#ffffff', '#c89a40', '#4a4660'], 120, 20, 0.2, 1.1, 4);
      sound.play('explode', { volume: 1, rate: 0.6 });
      sound.play('crumble', { volume: 1, rate: 0.5 });
      sound.synth('rumble', { volume: 1 });
      hitStop = WEAK_HIT_STOP * 2;
      jolt(1, 900);
      say('crash');
      break;
    case 'lunge': sound.synth('horn', { volume: 0.8, ...here }); say('lunge'); break;
    case 'rock': particles.burst(at, ['#7a6aa8', '#ffffff'], 26, 8, 0.14, 0.5, 4); sound.play('crumble', { volume: 0.9, rate: 1.2, ...here }); jolt(0.4); break;
    case 'ground': sound.play('whoosh', { volume: 1, rate: 0.5 }); particles.burst(at, ['#ffffff', '#d8c8ff'], 40, 9, 0.1, 0.8, 0); break;
    case 'jolt': break;
  }
}

/** NORMAL's weights: a clamp about to go, let go, landing, through glass, on you; their plates, their gates. */
function weightCue(ev: Extract<SimEvent, { type: 'weight' }>, ear: Vec3): void {
  const at = ev.at, here = { at, listener: ear }, far = Math.hypot(at.x - ear.x, at.y - ear.y, at.z - ear.z);
  const near = Math.max(0, 1 - far / 34);
  switch (ev.what) {
    case 'warn': sound.synth('whistle', { volume: 0.5, ...here }); break;
    case 'let': sound.play('door', { volume: 0.7, rate: 1.6, ...here }); break;
    case 'thud': {
      const k = Math.min(1, (ev.speed ?? 10) / 24);
      sound.synth('bash', { volume: k, ...here });
      sound.play('land', { volume: k, rate: 0.45, ...here });
      particles.burst({ ...at, y: at.y + 0.1 }, ['#a89ac8', '#d8d0e8', '#6d6880'], Math.round(10 + k * 24), 4 + k * 7, 0.12, 0.6, 3);
      shake = Math.max(shake, 0.55 * k * near);
      if (near > 0.3) rumble(input.padDevice, 200, 0.6 * k * near, 0.5 * k);
      break;
    }
    case 'smash': {
      sound.play('crumble', { volume: 0.7, rate: 1.7, ...here });
      sound.synth('clang', { volume: 0.7, ...here });
      sound.play('zap', { volume: 0.35, rate: 2, ...here });
      shake = Math.max(shake, 0.4 * near);
      for (const b of ev.boxes ?? []) for (let i = 0; i < 7; i++) particles.burst({ x: b.min.x + Math.random() * (b.max.x - b.min.x), y: b.max.y, z: b.min.z + Math.random() * (b.max.z - b.min.z) }, ['#d8f4ff', '#ffffff', '#a0d0ff', '#c8b0ff'], 9, 5, 0.1, 0.9, 12);
      break;
    }
    case 'hit': break;
    case 'plate': sound.play('checkpoint', { volume: 0.7, rate: 0.8 }); particles.burst(at, ['#ffd050', '#ffffff'], 20, 6, 0.09, 0.5, 2); break;
    case 'gate': sound.play('door', { volume: 1, rate: 0.7, ...here }); hud.say('THE WAY IS OPEN', 1.5); particles.burst(at, ['#ffd050', '#ffffff', '#b080ff'], 40, 6, 0.12, 0.8, 2); break;
  }
}

/**
 * RAY's cinematic, filmed: low behind you, across its lantern room, the night, and it comes up out of the clouds over
 * the far edge like a moon; in close on it as its lid opens; over your shoulder as it comes in and its line finds
 * you; in on its eye as it fires one past your head; then back to you.
 */
function rayShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!, C = RAY.cine;
  if (t >= C.end - 1.5) return null;
  const p = sim.player.pos, floor = b.ray!.floorY;
  const it = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z);
  const toYou = new THREE.Vector3(p.x - it.x, 0, p.z - it.z).normalize();
  const side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      const e = ease(k(0, C.rise[1]));
      return { pos: new THREE.Vector3(p.x + 2.6 - e, floor + 1 + e * 0.5, p.z + 3.4 - e * 1.4), look: new THREE.Vector3(0, floor + 2 + e * 2.6, -24) };
    }],
    [C.rise[1] + 0.25, () => {
      const e = ease(k(C.rise[1], C.over[0]));
      return { pos: it.clone().addScaledVector(toYou, 6.2 - e * 1.6).addScaledVector(side, 1.6 - e).setY(it.y - 0.7), look: it.clone() };
    }],
    [C.over[0] + 0.1, () => {
      const e = ease(k(C.over[0], C.fire - 1));
      return { pos: new THREE.Vector3(p.x, p.y + 1.7 - e * 0.3, p.z).addScaledVector(toYou, 2.8).addScaledVector(side, 1), look: it.clone().setY(it.y - 0.3) };
    }],
    [C.fire - 1, () => {
      const e = ease(k(C.fire - 1, C.end - 1.5));
      return { pos: it.clone().addScaledVector(toYou, 4.4 - e * 0.8).addScaledVector(side, -1.2).setY(it.y - 0.3), look: it.clone() };
    }],
  ]);
}

/**
 * EDGE's cinematic, filmed: low from the avenue, across the square, him small up on a roof with the sun behind
 * the city; under him, looking up; from the side as he leaps down; in close as he draws his blade down out of
 * the air; over your shoulder as the building he was stood on slides in half behind him and he doesn't look; in
 * close on his salute; then back to you.
 */
function edgeShot(t: number): { pos: THREE.Vector3; look: THREE.Vector3 } | null {
  const b = sim.boss!;
  const e = b.edge!;
  const C = EDGE.cine;
  if (t >= C.end - 1.5) return null;
  const y = e.floorY;
  const p = sim.player.pos;
  const him = new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z);
  const head = him.clone().setY(b.pos.y + 1.7);
  const toYou = new THREE.Vector3(p.x - him.x, 0, p.z - him.z).normalize();
  const side = new THREE.Vector3(-toYou.z, 0, toYou.x);
  const roof = e.perch ?? b.spawn;
  const k = (a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
  const ease = (x: number) => x * x * (3 - 2 * x);
  return crossfade(t, [
    [0, () => {
      // Low by the way in, across the square and its pylons to him, up on the roof
      const q = ease(k(0, 2.6));
      return { pos: new THREE.Vector3(p.x + 3.5, y + 1.0 + q * 1.4, p.z + 3 - q * 4), look: head.clone().setY(head.y - 3 + q * 2) };
    }],
    [2.2, () => {
      // Under him, looking up
      const q = ease(k(2.2, C.leap[0]));
      return { pos: new THREE.Vector3(roof.x + 4.5 - q, roof.y - 4, roof.z + 8 - q), look: head.clone() };
    }],
    [C.leap[0] - 0.1, () => {
      // From the side: the leap down
      const q = ease(k(C.leap[0], C.leap[1]));
      return { pos: new THREE.Vector3(e.min.x + 2, y + 4 - q * 2, b.spawn.z + 4 + q * 2), look: him.clone().setY(him.y + 1) };
    }],
    [C.leap[1] + 0.35, () => {
      // In close and low: he stands, raises a hand, and the blade comes down out of the air into it
      const q = ease(k(C.leap[1] + 0.4, C.draw[1]));
      return { pos: head.clone().addScaledVector(toYou, 3.2 - q * 0.6).addScaledVector(side, 1.2).setY(head.y - 0.9), look: head.clone().setY(head.y + 0.6 - q * 0.6) };
    }],
    [C.slice - 0.6, () => {
      // Over your shoulder: the building behind him comes apart; he doesn't so much as look
      const q = ease(k(C.slice - 0.6, C.salute));
      return { pos: new THREE.Vector3(p.x, 0, p.z).addScaledVector(toYou, 3.0 - q * 0.6).addScaledVector(side, -1.5).setY(p.y + 1.6 - q * 0.3), look: head.clone().setY(head.y + 2.6) };
    }],
    [C.salute - 0.1, () => {
      // In close, low, on his salute
      const q = ease(k(C.salute, C.end - 1.5));
      return { pos: head.clone().addScaledVector(toYou, 2.4 - q * 0.5).addScaledVector(side, 0.7).setY(head.y - 0.35), look: head.clone().setY(head.y + 0.05) };
    }],
  ]);
}

/** SCALE, over the rim of its town: it comes up over one side or the other, big as a hill, and watches you go by.
 *  In the street where you're small it's at the far end, over the rooftops. It ducks for its own fight. */
function watchOver(dt: number): void {
  if (!watcher) return;
  const w = watcher, p = sim.player.pos, s = w.b.scale!, fighting = !!sim.boss && sim.boss.mode !== 'dormant';
  const town = Math.abs(p.x) < 60, on = !fighting && (sim.small || (town && p.z < 330 && p.z > -50));
  w.up += ((on ? 1 : 0) - w.up) * (1 - Math.exp(-1.6 * dt));
  if (w.up < 0.02) { w.mesh.sync(null, sim.time, dt, []); w.side = Math.sin(p.z * 0.013) > 0 ? 1 : -1; return; }
  const size = sim.small ? 20 : 11;
  s.size += (size - s.size) * (sim.small ? 1 : 1 - Math.exp(-3 * dt));
  if (sim.small) Object.assign(w.b.pos, { x: p.x * 0.4 + 600 * 0.6, y: -4, z: sim.level.proportion!.shrink!.hammers.min.z - 58 });
  else {
    // (down behind the rim, across to the other side, and up again)
    const want = Math.sin(p.z * 0.013) > 0 ? 1 : -1;
    if (want !== w.side) { w.up -= dt * 2.6; if (w.up < 0.05) w.side = want; }
    w.b.pos.x = w.side * 53;
    w.b.pos.z += (p.z - 30 - w.b.pos.z) * (Math.abs(p.z - 30 - w.b.pos.z) > 60 ? 1 : 1 - Math.exp(-1.2 * dt));
    w.b.pos.y = -38 + 44 * w.up + Math.sin(sim.time * 0.9) * 0.6;
  }
  w.b.yaw = Math.atan2(-(p.x - w.b.pos.x), -(p.z - w.b.pos.z)) + 0.55; // (a little aside, so its blue arm's not across its eye)
  w.b.flash = sim.stretches.some((q) => q.spec.kind === 'gate' && q.state === 'out') ? 0.1 : 0;
  w.mesh.sync(w.b, sim.time, dt, []);
}

/** VANTAGE over the road, ahead of you, turning; it's gone before you're down. */
function watchRoad(dt: number): void {
  const w = overRoad, f = sim.fold;
  if (!w || !f) return;
  const p = sim.player.pos, on = f.on && p.z > f.spec.end + 14;
  if (w.chase !== f.on && !f.on && f.gone < f.spec.pieces.length) sound.music('vantage'); // (you fell: back to the top of it, and its peace)
  w.chase = f.on;
  w.up += ((on ? 1 : 0) - w.up) * (1 - Math.exp(-2 * dt));
  if (w.up < 0.02) return w.mesh.sync(null, sim.time, dt, null);
  const z = p.z - 30, lag = Math.abs(w.b.pos.z - z) > 50 ? 1 : 1 - Math.exp(-2.5 * dt);
  w.b.pos.x = f.spec.pieces[0].min.x + 3.5 + Math.sin(sim.time * 0.6) * 5;
  w.b.pos.z += (z - w.b.pos.z) * lag;
  w.b.pos.y += (p.y + 1 + (1 - w.up) * 40 - w.b.pos.y) * (lag === 1 ? 1 : 1 - Math.exp(-3 * dt));
  w.b.penrose!.yaw += dt * (0.9 + (f.strikes.some((s) => s.t !== null && s.t > 0) ? 3 : 0));
  w.b.flash = f.strikes.some((s) => s.t !== null && s.t <= 0 && s.t > -0.15) ? 0.1 : 0;
  w.mesh.sync(w.b, sim.time, dt, null, null, true);
}

/** POINT OF VIEW's second half, and VANTAGE's acts: what they sound, look and feel like, and what's said. */
function illusionCue(ev: SimEvent, ear: THREE.Vector3): void {
  const once = (id: string) => { if (VANTAGE[id] && !said.has(`il-${id}`)) { said.add(`il-${id}`); dialogue.radio(VANTAGE[id], true); } };
  const PINK = ['#ffffff', '#ff8ab8', '#fde8f0'];
  if (ev.type === 'toy') {
    const deep = Math.max(0.4, 1.7 - Math.log2(Math.max(0.3, ev.size) + 1) * 0.5); // (the bigger, the deeper)
    switch (ev.what) {
      case 'grab': sound.play('select', { volume: 0.6, rate: deep }); particles.burst(ev.at, PINK, 8, 2, 0.05, 0.4, 0); once('toyGrab'); break;
      case 'drop': sound.play('whoosh', { volume: 0.4, rate: deep }); break;
      case 'nowhere': sound.play('deflect', { volume: 0.5, rate: 0.6 }); hud.say('NO ROOM THERE', 0.9); break;
      case 'tooBig': sound.play('deflect', { volume: 0.5, rate: 0.6 }); hud.say('TOO BIG FROM HERE: GET FURTHER AWAY', 1.6); break;
      case 'land': {
        sound.play('land', { volume: Math.min(1, 0.3 + ev.size * 0.15), rate: deep });
        if (ev.size > 1.8) { shake = Math.max(shake, Math.min(0.5, ev.size * 0.07)); sound.synth('bash', { volume: Math.min(0.8, ev.size * 0.12) }); }
        particles.burst({ ...ev.at, y: ev.at.y - ev.size / 2 }, ['#ffffff', '#e8d8d0'], Math.round(6 + ev.size * 5), 2 + ev.size, 0.1, 0.6, 2);
        break;
      }
      case 'lost': sound.synth('pop', { volume: 0.6 }); particles.burst(ev.at, PINK, 20, 4, 0.08, 0.6, 1); hud.say("IT'S BACK WHERE IT WAS", 1.2); break;
      case 'light': sound.play('deflect', { volume: 0.6, rate: 0.6 }); hud.note('TOO LIGHT', 'it wants something bigger on it', 2.5, '#ff8ab8'); once('toyLight'); break;
      case 'set':
        sound.play('checkpoint', { volume: 0.9, rate: 0.9 });
        sound.synth('rumble', { volume: 0.7 });
        shake = Math.max(shake, 0.4);
        particles.burst(ev.at, PINK, 60, 9, 0.14, 1.1, 2);
        once('toySet');
    }
  } else if (ev.type === 'model') {
    if (ev.what === 'step') sound.play('land', { volume: 0.45, rate: 2.4 + Math.random() * 0.3, at: ev.at, listener: ear });
    else if (ev.what === 'woke') { sound.play('door', { volume: 0.4, rate: 2, at: ev.at, listener: ear }); once('modelWoke'); }
    else if (ev.what === 'still') sound.play('land', { volume: 0.35, rate: 2.2, at: ev.at, listener: ear });
    else if (ev.what === 'touch') { sound.synth('bash', { volume: 0.7 }); shake = Math.max(shake, 0.4); rumble(input.padDevice, 200, 0.7, 0.7); once('modelTouch'); }
    else if (ev.what === 'set') { sound.play('checkpoint', { volume: 0.7, rate: 1.3 }); particles.burst({ ...ev.at, y: ev.at.y + 1 }, PINK, 30, 4, 0.1, 1, -1); hud.say('POSED', 1); once('modelSet'); }
    else { sound.play('door', { volume: 1, rate: 0.7 }); sound.synth('rumble', { volume: 0.5 }); once('modelGate'); }
  } else if (ev.type === 'stair') {
    if (ev.out) { sound.play('checkpoint', { volume: 0.8, rate: 0.9 }); hud.say('OUT!', 1); once('stairOut'); }
    else { sound.play('glitch', { volume: 0.25, rate: 1.8 }); if (ev.n === 1) once('stair1'); if (ev.n === 3) once('stair3'); }
  } else if (ev.type === 'glass') {
    if (ev.what === 'start') { sound.play('whoosh', { volume: 0.7, rate: 0.8 }); hud.note('THROUGH THE GLASS', "it's there once you've seen it. keep up", 3, '#a8d8f8'); }
    else if (ev.what === 'on') { sound.play('select', { volume: 0.3, rate: 1.7, at: ev.at, listener: ear }); particles.burst(ev.at, ['#ffffff', '#c8ecff'], 6, 1.6, 0.06, 0.4, -1); }
    else sound.play('whoosh', { volume: 0.2, rate: 2, at: ev.at, listener: ear });
  } else if (ev.type === 'fold') {
    const d = Math.hypot(ev.at.x - sim.player.pos.x, ev.at.z - sim.player.pos.z);
    if (ev.what === 'start') { sound.synth('rumble', { volume: 1 }); sound.music('chase'); shake = Math.max(shake, 0.6); hud.note('RUN', "it's folding up behind you", 2.5, '#ff4070'); once('foldStart'); }
    else if (ev.what === 'piece') { const k = Math.max(0, 1 - d / 30); sound.play('land', { volume: 0.8 * k, rate: 0.55 }); sound.play('whoosh', { volume: 0.4 * k, rate: 0.6 }); shake = Math.max(shake, 0.3 * k); particles.burst(ev.at, ['#f4c8b8', '#ffffff', '#c890b0'], 8, 4, 0.12, 0.7, 5); }
    else if (ev.what === 'aim') sound.synth('whistle', { volume: 0.35 });
    else if (ev.what === 'fell') { sound.play('explode', { volume: 0.7, rate: 1.1, at: ev.at, listener: ear }); shake = Math.max(shake, 0.35); particles.burst(ev.at, PINK, 30, 9, 0.12, 0.6, 4); }
    else if (ev.what === 'end') { sound.music('vantage'); once('foldEnd'); }
  } else if (ev.type === 'tileOut') {
    sound.play('crumble', { volume: 0.8, rate: 1.2 });
    particles.burst(ev.at, ['#a8d8f8', '#ffffff', '#3a78b0'], 34, 8, 0.14, 0.8, 9);
  } else if (ev.type === 'whooshed') {
    sound.play('whoosh', { volume: 1, rate: 1.1 });
  } else if (ev.type === 'vantageCue') {
    switch (ev.what) {
      case 'scatter':
        sound.play('glitch', { volume: 0.6, rate: 0.8 });
        sound.play('whoosh', { volume: 1, rate: 0.6 });
        particles.burst(ev.at, PINK, 50, 14, 0.16, 0.9, 0);
        if (!said.has('il-act2')) hud.note('IN BITS', 'three eyes. from one of them, it all lines up', 4, '#ff8ab8');
        once('act2');
        break;
      case 'wrong': sound.play('deflect', { volume: 0.7, rate: 0.5 }); hud.say('NOT FROM HERE', 1); break;
      case 'snap':
        sound.synth('clang', { volume: 1 });
        sound.play('weakHit');
        hitStop = Math.max(hitStop, 0.09);
        shake = Math.max(shake, 0.5);
        particles.burst(ev.at, PINK, 70, 12, 0.16, 1, 2);
        airBursts.start(ev.at, { colour: '#ff8ab8', reach: 7, jet: false });
        hud.say("IT'S TOGETHER! SHOOT IT!", 1.6);
        once('snap');
        break;
      case 'floor':
        sound.synth('rumble', { volume: 1 });
        shake = Math.max(shake, 0.7);
        hud.note("DON'T LOOK DOWN", '(at the pink ones.) blue: eyes on them. pink: eyes off them', 5, '#f0a0c8');
        once('act3');
        break;
      case 'away':
        sound.synth('rumble', { volume: 1 });
        sound.play('whoosh', { volume: 1, rate: 0.4 });
        hud.note("IT'S RUNNING", "it's getting smaller. isn't it?", 4, '#ff8ab8');
        once('act4');
        break;
      case 'small': sound.play('select', { volume: 0.9, rate: 1.6 }); hud.note("IT'S TINY", `look at it, and pick it up`, 5, '#ffffff'); once('small'); break;
      case 'taken': sound.synth('pop', { volume: 1 }); sound.play('select', { volume: 0.8, rate: 2 }); hitStop = Math.max(hitStop, 0.12); once('taken'); break;
      case 'dashed':
        sound.synth('clang', { volume: 1 });
        sound.play('explode', { volume: 1, rate: 1.3 });
        particles.burst(ev.at, [...PINK, '#b088b8'], 120, 13, 0.14, 1.4, 9);
        airBursts.start(ev.at, { colour: '#ff8ab8', reach: 6, jet: false });
        shake = Math.max(shake, 0.9);
        hitStop = Math.max(hitStop, 0.14);
        rumble(input.padDevice, 500, 1, 1);
    }
  }
}

/** What the town's handles, the express, the hammers and SCALE's own moves sound, look and feel like. */
function proportionCue(ev: SimEvent, ear: THREE.Vector3): void {
  const once = (id: string, lines = WALKER[id]) => { if (lines && !said.has(`prop-${id}`)) { said.add(`prop-${id}`); dialogue.radio(lines, true); } };
  const near = (at: { x: number; z: number }, reach: number) => Math.max(0, 1 - Math.hypot(sim.player.pos.x - at.x, sim.player.pos.z - at.z) / reach);
  if (ev.type === 'stretch') {
    const colour = AXIS_COLOUR[ev.axis];
    switch (ev.what) {
      case 'hit': sound.play('hit', { volume: 0.6, rate: 1.3 }); particles.burst(ev.at, ['#ffffff', colour], 5, 4, 0.06, 0.25, 2); proportion?.bump(sim.stretches.find((q) => stretchHandle(q).x === ev.at.x && stretchHandle(q).z === ev.at.z)?.spec.id ?? ''); break;
      case 'out':
        particles.burst(ev.at, ['#ffffff', colour, colour], 26, 9, 0.12, 0.6, 3);
        sound.play('whoosh', { volume: 1, rate: ev.kind === 'ram' ? 1.2 : 0.6 });
        sound.synth(ev.kind === 'ram' ? 'clang' : 'rumble', { volume: 0.7 });
        shake = Math.max(shake, 0.3);
        once(ev.kind);
        break;
      case 'pulled':
        sound.synth('rumble', { volume: 1 });
        sound.play('whoosh', { volume: 1, rate: 0.4 });
        shake = Math.max(shake, 0.6);
        rumble(input.padDevice, 500, 0.8, 0.5);
        once('gate');
        break;
      case 'squash':
        particles.burst(ev.at, ['#ffffff', colour, colour, '#c8302a'], 40, 12, 0.14, 0.9, 5);
        sound.play('weakHit');
        hitStop = Math.max(hitStop, 0.09);
        once('squash');
        break;
      case 'jam': particles.burst(ev.at, ['#ffffff', colour, '#ffd23f'], 30, 9, 0.12, 0.7, 5); sound.synth('clang', { volume: 0.9 }); sound.play('explode', { volume: 0.5, rate: 1.4, at: ev.at, listener: ear }); once('jam'); break;
      case 'warn': sound.play('door', { volume: 0.45 * near(ev.at, 34), rate: 1.5 }); once('press'); break;
      case 'press': break;
      case 'shut': {
        const k = near(ev.at, ev.kind === 'gate' ? 60 : 26);
        if (k <= 0) break;
        sound.play('land', { volume: k, rate: 0.6 });
        sound.synth('clang', { volume: 0.5 * k });
        shake = Math.max(shake, 0.35 * k);
        particles.burst({ ...ev.at, y: ev.at.y - 0.6 }, ['#d8c8a8', '#ffffff'], 14, 7, 0.12, 0.5, 4);
      }
    }
  } else if (ev.type === 'express') {
    if (ev.what === 'warn') { sound.synth('whistle', { volume: 1 }); sound.synth('horn', { volume: 0.6 }); hud.say('TRAIN!', 0.9); once('express'); }
    else if (ev.what === 'go') { sound.synth('rumble', { volume: 1 }); sound.play('whoosh', { volume: 0.9, rate: 0.5 }); shake = Math.max(shake, 0.4 * near({ x: sim.player.pos.x, z: ev.at.z }, 45)); }
    else if (ev.what === 'hit') { sound.synth('horn', { volume: 0.9 }); sound.synth('clang', { volume: 1 }); shake = Math.max(shake, 0.9); hitStop = Math.max(hitStop, 0.1); rumble(input.padDevice, 500, 1, 1); }
    else {
      for (let i = -2; i <= 2; i++) particles.burst({ x: ev.at.x + i * 4, y: ev.at.y, z: ev.at.z }, ['#ffffff', '#ffd23f', '#ff7a3a', '#c8302a', '#2a2a30'], 50, 15, 0.22, 1.3, 8);
      airBursts.start(ev.at, { colour: '#ff8a3a', reach: EXPRESS.blast, jet: false });
      sound.play('explode', { volume: 1, rate: 0.5 });
      sound.synth('erupt', { volume: 1 });
      sound.play('crumble', { volume: 1, rate: 0.6 });
      shake = Math.max(shake, 1);
      hitStop = Math.max(hitStop, 0.14);
      rumble(input.padDevice, 900, 1, 1);
      hud.say('END OF THE LINE', 1.6);
      once('wreck');
    }
  } else if (ev.type === 'hammer') {
    if (ev.what === 'aim') { sound.play('wind', { volume: 0.5, rate: 0.7 }); once('hammer'); return; }
    const k = Math.max(0.2, near(ev.at, 45));
    particles.burst({ ...ev.at, y: 0.6 }, ['#d8c8a8', '#ffffff', AXIS_COLOUR[ev.axis]], 46, 16, 0.2, 0.8, 5);
    sound.play('explode', { volume: k, rate: 0.45 });
    sound.play('land', { volume: k, rate: 0.35 });
    shake = Math.max(shake, 0.95 * k);
    rumble(input.padDevice, 400, k, k);
  } else if (ev.type === 'growHandle') { proportion?.bump(null); sound.play('hit', { volume: 0.7, rate: 0.9 }); }
  else if (ev.type === 'resize') {
    const up = ev.what === 'back' || ev.what === 'giant';
    if (!ev.done) {
      sound.play('glitch', { volume: 0.9, rate: up ? 0.5 : 1.7 });
      sound.play('whoosh', { volume: 1, rate: up ? 0.4 : 1.8 });
      if (up) sound.synth('rumble', { volume: 1 });
      particles.burst(sim.chest(), [AXIS_COLOUR.x, AXIS_COLOUR.y, AXIS_COLOUR.z, '#ffffff'], 60, up ? 14 : 6, 0.14, 1.2, 0);
      rumble(input.padDevice, 1400, 0.5, 0.5);
      if (ev.what === 'shrunk') dialogue.radio(WALKER.shrunk, true);
      if (ev.what === 'small') dialogue.radio(WALKER.act2, true);
      if (ev.what === 'giant') dialogue.radio(WALKER.act3, true);
      return;
    }
    hud.flashBeam();
    // (nothing flying across from the last place; your eye's its own height again)
    sound.play('land', { volume: 1, rate: up ? 0.4 : 1 });
    shake = Math.max(shake, up ? 0.9 : 0.4);
    if (ev.what === 'shrunk') { hud.note('SMALL', "a fifth of the size. mind the pavement", 3, AXIS_COLOUR.y); dialogue.radio(WALKER.street, false); }
    if (ev.what === 'back') { hud.note('BACK TO SIZE', 'and out through the roofs', 2.4, AXIS_COLOUR.y); sound.play('explode', { volume: 0.9, rate: 0.6 }); dialogue.radio(WALKER.back, true); }
    if (ev.what === 'small') hud.note('ACT 2 · TOO SMALL', 'its handles come down on you: break them while they\'re stuck', 4, AXIS_COLOUR.x);
    if (ev.what === 'giant') hud.note('ACT 3 · TOO BIG', 'both of you. hit it when it\'s stuck', 4, AXIS_COLOUR.z);
  } else if (ev.type === 'scaleCue') {
    switch (ev.what) {
      case 'sweep': sound.play('land', { volume: 0.9, rate: 0.45 }); sound.play('wind', { volume: 0.9, rate: 0.6 }); shake = Math.max(shake, 0.25); once('sweep'); break;
      case 'swing': sound.play('whoosh', { volume: 1, rate: 0.45 }); break;
      case 'lance': sound.play('wind', { volume: 0.8, rate: 1.3 }); once('lance'); break;
      case 'thrust':
        sound.synth('clang', { volume: 0.9 });
        sound.play('explode', { volume: 0.6, rate: 1.3, at: ev.at, listener: ear });
        particles.burst(ev.at, ['#ffffff', AXIS_COLOUR.z, '#d8c8a8'], 30, 10, 0.14, 0.6, 5);
        shake = Math.max(shake, 0.45);
        break;
      case 'aim': sound.play('wind', { volume: 0.7, rate: 0.6 }); break;
      case 'tall': sound.play('whoosh', { volume: 0.9, rate: 0.5 }); once('tall'); break;
      case 'fall': sound.synth('whistle', { volume: 0.7 }); break;
      case 'fallen': {
        const b = sim.boss!, w = b.scale!.topple;
        if (w) for (let i = 1; i < 7; i++) for (const s of [-1, 1]) particles.burst({ x: b.pos.x + w.x * i * 5 - w.z * s * 3.6, y: 0.4, z: b.pos.z + w.z * i * 5 + w.x * s * 3.6 }, ['#d8c8a8', '#ffffff', '#8ac070'], 12, 10, 0.18, 0.8, 4);
        sound.play('explode', { volume: 1, rate: 0.4 });
        sound.synth('erupt', { volume: 0.8 });
        shake = Math.max(shake, 1);
        hitStop = Math.max(hitStop, 0.06);
        rumble(input.padDevice, 600, 1, 1);
        scaleMesh.thump();
        once('stuck');
        break;
      }
      case 'wide': sound.play('whoosh', { volume: 0.9, rate: 0.7 }); once('wide'); break;
      case 'charge': sound.synth('horn', { volume: 0.9 }); sound.synth('rumble', { volume: 1 }); break;
      case 'crash': sound.synth('clang', { volume: 1 }); sound.play('explode', { volume: 0.9, rate: 0.5 }); shake = Math.max(shake, 0.7); scaleMesh.jolt(); break;
      case 'speck': sound.synth('pop', { volume: 1 }); hud.note('ACT 4 · TREAD ON IT', '', 3, '#ffd23f'); dialogue.radio(WALKER.speck, true); break;
    }
  }
}

function placeCamera(dt: number): void {
  const p = sim.player;
  // CULL's cinematic: you stand and look where it says
  const film = sim.finale;
  if (sim.cinema || film) {
    if (!cine) cine = { from: camera.position.clone(), yaw: p.yaw, pitch: p.pitch };
    p.yaw = cine.yaw;
    p.pitch = 0;
  }
  const shot = film ? finale.shot(sim.boss!, sim.boss!.t, p.pos, eyeHeight(p), sim.solids) : sim.cinema ? (sim.boss!.mode === 'transform' ? riseShot(sim.boss!.t) : cineShot(sim.boss!.t)) : null;
  if (shot) {
    setNear(BOOM.near);
    const j = jolt(0.2);
    camera.position.copy(shot.pos).add(new THREE.Vector3((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, 0));
    camera.lookAt(shot.look);
    cine!.from.copy(camera.position);
    cineLook.copy(shot.look);
    camera.updateMatrixWorld();
    return;
  }
  if (repair) {
    // Rivet bringing him back: from beside the two of them, in close on him as the lights come on
    setNear(BOOM.near);
    const k = repair.t === null ? 0 : Math.min(1, repair.t / REPAIR.up);
    const e = k * k * (3 - 2 * k);
    camera.position.lerpVectors(repair.wide, repair.cam, e);
    camera.lookAt(fitLook.lerpVectors(repair.wideLook, repair.look, e));
    camera.updateMatrixWorld();
    return;
  }
  if (fit) {
    // Rivet's fitting something: beside the two of you, on the part
    setNear(BOOM.near);
    const k = fit.t === null ? 0 : Math.min(1, fit.t / FIT_WELD);
    const e = k * k * (3 - 2 * k);
    camera.position.lerpVectors(fit.wide, fit.cam, e);
    camera.lookAt(fitLook.lerpVectors(fit.wideLook, fit.look, e));
    camera.updateMatrixWorld();
    return;
  }
  eyeY += (eyeHeight(p) - eyeY) * Math.min(1, dt * 18);
  dashKick = Math.max(0, dashKick - dt * CLIP_DASH_FOV * 2.5);
  const thrown = sim.springs?.ride;
  if (thrown && playing) {
    // Up in the air off a coil: the view stays thrown wide, the wind goes by
    dashKick = Math.max(dashKick, thrown.time > 2.4 ? 15 : 9);
    if (Math.floor(thrown.t * 5) !== Math.floor((thrown.t - dt) * 5)) speedLines.burst(0.6);
  }
  aimK += ((playing && aimHeld ? 1 : 0) - aimK) * Math.min(1, dt * AIM.ease);
  document.body.classList.toggle('aiming', aimK > 0.5);
  const targetFov = (p.slide > 0 ? settings.fov + 7 : settings.fov) * (1 - (1 - AIM.zoom) * aimK) + dashKick;
  if (Math.abs(targetFov - fov) > 0.05) {
    fov += (targetFov - fov) * Math.min(1, dt * 12);
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  const sized = sim.sized; // (the walker, on its way to another size)
  const eye = { x: p.pos.x, y: p.pos.y + eyeY * sized, z: p.pos.z };
  const j = jolt(0.15);
  const jx = (Math.random() - 0.5) * j, jy = (Math.random() - 0.5) * j;
  if (settings.thirdPerson) {
    // Over his shoulder, at the same distance whatever's behind him: walls between are cut away (the near
    // plane), floors and ceilings move it up or down. (He topples when beaten; the camera stays.)
    // (In the walker: from over its roof, so it's not in front of what you're aiming at)
    const boom = placeBoom(sim.walker ? { ...eye, y: eye.y + 0.9 * sized } : eye, p.yaw, p.pitch, settings.leftShoulder ? -1 : 1, sim.solids, sim.walker ? WALKER_SPEC.boom * sized : 1, 1 - (1 - AIM.boom) * aimK);
    boomDistance = boom.distance;
    camera.position.set(boom.pos.x + jx, boom.pos.y + jy, boom.pos.z);
    camera.rotation.set(p.pitch, p.yaw, 0);
    setNear(boom.near);
    // A gravity pad's turn: the room tips round him (its boxes aren't solid while it does), its faces
    // swinging through where the camera is. Find where they are now (turn the camera's line back into the
    // room as it was), and cut away whatever's between the camera and him, as for a wall
    const tipping = sim.padTurning ? sim.rooms.find((r) => r.turning?.pivot) : undefined;
    if (tipping?.turning?.pivot) {
      const t = tipping.turning, x = tipping.turning.pivot;
      const a = -(t.dir * Math.PI * sim.turnProgress(tipping)) / 2;
      const hit = firstHit(rotatePoint(eye, x, t.axis, a), rotatePoint(boom.pos, x, t.axis, a), tipping.boxes);
      const len = boom.distance;
      if (hit !== null) setNear(Math.max(boom.near, Math.min(len * (1 - hit) + 0.05, len - BOOM.keep)));
    }
  } else {
    setNear(BOOM.near);
    // Dying: sink to the floor and tip over.
    const t = sim.dying > 0 ? 1 - sim.dying / DEATH_TIME : 0;
    const sink = Math.min(1, t * 3);
    camera.position.set(eye.x + jx, eye.y - sink * 1.15 + jy, eye.z);
    camera.rotation.set(p.pitch * (1 - sink), p.yaw, sink * 0.5);
  }
  // CULL's cinematic, handing back: from its last shot to your own view
  if (cine && (sim.cinema || film)) {
    const k = film ? Math.min(1, Math.max(0, (sim.boss!.t - (FINALE[sim.boss!.kind]!.time - HAND_BACK)) / (HAND_BACK - 0.05))) : Math.min(1, Math.max(0, (sim.boss!.t - (cineEnd() - 1.5)) / 1.4));
    const e = k * k * (3 - 2 * k);
    const want = camera.quaternion.clone();
    const to = camera.position.clone();
    camera.position.copy(cine.from).lerp(to, e);
    camera.lookAt(cineLook);
    camera.quaternion.slerp(want, e);
  } else if (cine) cine = null;
  // NORMAL's last lock gone: up in a corner of its hall, to see the plumb come down on it
  const N = sim.boss?.normal;
  if (N && sim.dying <= 0 && (sim.boss!.mode === 'plumb' || (N.act === 4 && N.fallT < 0.35))) {
    const c = N.room.centre, f = c.y - N.room.half;
    camera.position.set(c.x - 10 + jx * 2, f + 8.5 + jy * 2, c.z + 10);
    camera.lookAt(c.x, f + 7.5, c.z);
    setNear(BOOM.near);
  }
  sideCamera(dt);
  camera.updateMatrixWorld();
}

// --- Fixed-step simulation ---
// Presses are held until a step uses them: at high refresh rates some frames run no step.
let pendingJump = false;
let pendingFire = false;
let pendingBlast = false;
let pendingSlide = false;
let pendingUse = false;
let pendingMelee = false;
let pendingLine = false;
let pendingUltra = false;

/** Into the UltraGlider (the sortie), or out of it. */
function setFlight(on: boolean): void {
  if (on && !flight) {
    flight = { sim: new FlightSim(), view: new FlightView(), acc: 0, roll: false, blast: false, wonAt: null, crashes: 0, fall: null, cue: 0 };
    // Every shader made now, before take-off: nothing stutters the first time it shows
    flight.view.warm(renderer, camera);
    flightHud.setLegs(LEGS.filter((l) => l.d < BOSS_D).map((l) => ({ name: l.name, at: l.d / BOSS_D })).concat([{ name: 'SKYBOX', at: 1 }]));
  } else if (!on && flight) {
    flight.view.dispose();
    flight.fall?.dispose();
    veil.style.opacity = '0';
    document.body.classList.remove('cinema');
    flight = null;
    hud.setBoss(null);
    camera.fov = fov;
    camera.far = 500;
    camera.updateProjectionMatrix();
  }
  if (on && flight) {
    flight.sim = new FlightSim();
    flight.acc = 0;
    flight.wonAt = null;
    flight.crashes = 0;
    flight.fall?.dispose();
    flight.fall = null;
    flight.cue = 0;
    if (stageRoot) stageRoot.visible = false;
  }
  flightHud.show(on);
  input.bladeOnPad = on || input.bladeOnPad;
  document.body.classList.toggle('blade', on);
}

/** A frame of the flight: input, steps, what happened, the HUD, and the picture. */
function flightFrame(dt: number): void {
  const fl = flight!;
  const fs = fl.sim;
  if (fl.fall) return fallFrame(dt);
  fs.rules = RULES[save.difficulty];
  if (playing) dialogue.tick(dt);
  const talking = playing && dialogue.talking;
  document.body.classList.toggle('talking', talking);
  if (playing && talking) {
    const f = input.read(dt, padTurnRate(settings));
    if (f.pausePressed) pause();
    if (f.jumpPressed || f.firePressed || f.usePressed || input.padFrame?.pressed.has('A')) dialogue.advance();
    fl.acc = 0;
  } else if (playing) {
    const f = { ...input.read(dt, padTurnRate(settings)), ...(debug.input ?? {}) };
    if (f.pausePressed) pause();
    if (f.mutePressed) hud.note(sound.toggleMute() ? 'SOUND OFF' : 'SOUND ON', `${keysFor(settings.keys, 'mute')} to toggle`, 1);
    fl.roll ||= f.jumpPressed;
    fl.blast ||= f.blastPressed;
    // The mouse flies it too: a nudge, a metre for every 30 pixels (up is up, unless you've inverted it)
    const flip = settings.invertY ? -1 : 1;
    const steps = Math.max(1, Math.floor((fl.acc + dt) / FLIGHT_STEP));
    const nx = (f.lookX * 0.035) / steps;
    const ny = (-(f.lookY * 0.035) * flip) / steps;
    // The pad's right stick steers as well as the left
    const sx = Math.max(-1, Math.min(1, f.moveX + (f.padLookX ? Math.sign(f.padLookX) * Math.min(1, Math.abs(f.padLookX) * 30) : 0)));
    const sy = Math.max(-1, Math.min(1, f.moveZ - (f.padLookY ? Math.sign(f.padLookY) * Math.min(1, Math.abs(f.padLookY) * 30) * flip : 0)));
    fl.acc += dt;
    while (fl.acc >= FLIGHT_STEP) {
      fs.step({ steerX: sx, steerY: sy, nudgeX: nx, nudgeY: ny, fireHeld: f.fireHeld, blastPressed: fl.blast, blastHeld: f.blastHeld, rollPressed: fl.roll, boostHeld: f.slideHeld, brakeHeld: f.meleeHeld }, FLIGHT_STEP);
      fl.roll = fl.blast = false;
      fl.acc -= FLIGHT_STEP;
    }
    if (debug.input) debug.input = { ...debug.input, jumpPressed: false, firePressed: false, blastPressed: false };
  } else {
    menuInput(dt);
    fl.acc = 0;
  }
  const events = fs.drain();
  fl.view.events(events, fs);
  for (const e of events) flightEvent(e);
  // CULL's ambush: Rivet sees it going badly
  const am = fs.ambush;
  if (am?.arrived && playing && am.down <= 0) {
    if (am.t > AMBUSH.calm + 7 && !said.has('cullArmy')) {
      said.add('cullArmy');
      dialogue.radio(SORTIE.cullArmy);
    }
    if (fs.glider.shield < GLIDER.shield * 0.45 && !said.has('cullShield')) {
      said.add('cullShield');
      dialogue.radio(SORTIE.cullShield, true);
    }
  }
  // Won: a moment flying on into the open, then home (but past SKYBOX there's CULL: the fall goes home instead)
  if (fl.wonAt !== null && playing && !fs.ambush) {
    fl.wonAt += dt;
    if (fl.wonAt >= 7) {
      if (!save.done.includes('sortie')) save.done.push('sortie');
      save.bolts += fs.hits;
      save.chapter = 'hub';
      storeSave(save);
      arriving = replaying ? null : 'sortie';
      loadChapter('hub');
      play();
      return;
    }
  }
  const g = fs.glider;
  flightHud.set({ shield: g.shield, max: GLIDER.shield, meter: g.meter, spent: g.spent, hits: fs.hits, ace: fs.ace, blastReady: g.blastWait <= 0 });
  flightHud.progress(g.d / BOSS_D, fs.chain, playing ? dt : 0);
  const bar = fs.bossBar();
  // SKYBOX unfolded into its net: its last stand, and its music's
  if (fs.boss?.phase === 'net') sound.lastPhase();
  // (CULL's bar: full, and it stays full)
  const heart = fs.heartBar();
  hud.setBoss(bar ? { name: 'SKYBOX', ...bar } : heart ? { name: 'THE COLLECTOR', ...heart } : am?.arrived && am.down <= 0 ? { name: 'CULL', hp: 1, max: 1 } : null);
  // (Drawn where things will be by now, between the sim's steps: smooth whatever the screen's rate)
  fl.view.frame(fs, playing ? dt : 0, fs.time, camera, playing && !talking ? fl.acc : 0);
  // The glider's boost: its cruise is no lines, its full boost is all of them
  const flown = SPEED_LINES.from + ((g.speed - 36) / 20) * (SPEED_LINES.full - SPEED_LINES.from);
  speedLines.update(dt, flown, playing && !talking && settings.speedLines);
  drawFrame(() => {
    renderer.clear();
    camera.layers.set(0);
    renderer.render(fl.view.scene, camera);
  });
}

/** The fall, after CULL's ambush: the lines on their cues; home at the end, where Rivet brings him back. */
function fallFrame(dt: number): void {
  const fl = flight!;
  const fall = fl.fall!;
  if (playing) {
    dialogue.tick(dt);
    const f = input.read(dt, padTurnRate(settings));
    if (f.pausePressed) pause();
    fall.frame(dt, camera);
    while (fl.cue < FALL.cues.length && fall.time >= FALL.cues[fl.cue].at) dialogue.radio(fallLines(FALL.cues[fl.cue++].id), true);
    if (fall.time >= FALL.beam && fall.time - dt < FALL.beam) {
      sound.play('chargeShot', { volume: 0.8, rate: 0.5 });
      sound.play('zap', { volume: 0.7, rate: 0.6 });
    }
  } else menuInput(dt);
  veil.style.background = '#ffffff';
  veil.style.opacity = String(fall.white);
  document.body.classList.toggle('talking', playing && dialogue.talking);
  if (fall.done && playing) {
    const fs = fl.sim;
    if (!save.done.includes('sortie')) save.done.push('sortie');
    save.bolts += fs.hits;
    save.chapter = 'hub';
    storeSave(save);
    arriving = 'sortie';
    dialogue.clear();
    loadChapter('hub');
    play();
    return;
  }
  drawFrame(() => {
    renderer.clear();
    camera.layers.set(0);
    renderer.render(fall.scene, camera);
  });
}

/**
 * His colours: with the Ultra Gun in hand, the suit he's wearing (src/game/skins.ts); another weapon paints
 * him its own, the classic way.
 */
function suits(): { owned: SkinId[]; wearing: SkinId } {
  return { owned: save.skins, wearing: save.skin };
}

function dress(weapon: WeaponId): void {
  if (weapon === 'buster') {
    const look = skinLook(save.skin);
    hero.setColors(look.main, look.light, look);
    arm.setColors(look.main, look.light, look);
  } else {
    const w = WEAPONS[weapon];
    hero.setColors(w.main, w.light);
    arm.setColors(w.main, w.light);
  }
}

/** Home from the fall: he's on the floor by Rivet's bench, dark; Rivet talks, then works, then he's back. */
function startRepair(): void {
  const rivet = sim.level.npcs?.find((n) => n.id === 'rivet');
  const p = sim.player;
  if (rivet) {
    p.pos = { x: rivet.pos.x + 2.4, y: rivet.pos.y, z: rivet.pos.z + 1.1 };
    p.yaw = Math.atan2(2.4, 1.1);
  }
  p.vel = { x: 0, y: 0, z: 0 };
  p.pitch = 0;
  p.grounded = true;
  const to = rivet?.pos ?? { x: p.pos.x - Math.sin(p.yaw) * 2.6, y: p.pos.y, z: p.pos.z - Math.cos(p.yaw) * 2.6 };
  const dx = to.x - p.pos.x, dz = to.z - p.pos.z;
  const len = Math.hypot(dx, dz) || 1;
  const side = { x: -dz / len, z: dx / len };
  const wide = new THREE.Vector3(p.pos.x + dx * 0.5 + side.x * (len * 0.7 + 2.4), p.pos.y + 2.2, p.pos.z + dz * 0.5 + side.z * (len * 0.7 + 2.4));
  const wideLook = new THREE.Vector3(p.pos.x + dx * 0.4, p.pos.y + 0.5, p.pos.z + dz * 0.4);
  const cam = new THREE.Vector3(p.pos.x + side.x * 1.7, p.pos.y + 1.5, p.pos.z + side.z * 1.7);
  const look = new THREE.Vector3(p.pos.x - Math.sin(p.yaw) * 0.6, p.pos.y + 0.3, p.pos.z - Math.cos(p.yaw) * 0.6);
  repair = { t: null, wide, wideLook, cam, look };
  hero.setColors('#3e3a3c', '#58524f');
  veil.style.background = '#000000';
  veil.style.opacity = '1';
  dialogue.talk(HAULER.repair, () => {
    if (repair) repair.t = 0;
  });
}

const REPAIR = { weld: 4.2, up: 4.6, end: 7 };

/** Rivet bringing the suit back: sparks, a boot count, then the lights come on and he's up. */
function stepRepair(dt: number): void {
  if (!repair) return;
  if (repair.t === null) return;
  const before = repair.t;
  repair.t += dt;
  const t = repair.t;
  const p = sim.player.pos;
  const at = { x: p.x - Math.sin(sim.player.yaw) * 0.5, y: p.y + 0.3, z: p.z - Math.cos(sim.player.yaw) * 0.5 };
  if (t < REPAIR.weld && Math.floor(t / 0.1) !== Math.floor(before / 0.1)) {
    particles.burst({ x: at.x + (Math.random() - 0.5) * 0.5, y: at.y + Math.random() * 0.2, z: at.z + (Math.random() - 0.5) * 0.5 }, ['#ffffff', '#fff3b0', '#ffb040', '#5ef0c8'], 8, 3, 0.04, 0.35, 6);
    sound.play('hit', { volume: 0.3, rate: 1.5 + Math.random() * 0.5 });
  }
  for (const [k, n] of [[0.2, 1], [1.4, 23], [2.6, 71], [3.8, 100]] as const)
    if (before < k && t >= k) {
      hud.note('REBOOTING', `ULTRA SUIT ${n}%`, 1.4, n === 100 ? '#5ef0c8' : '#ffb040');
      sound.play('select', { volume: 0.4, rate: 0.8 + n / 100 });
    }
  if (before < REPAIR.up && t >= REPAIR.up) {
    // Lights on
    const w = WEAPONS[sim.arsenal.equipped];
    dress(sim.arsenal.equipped);
    hud.flashBeam();
    particles.burst({ x: p.x, y: p.y + 1, z: p.z }, ['#ffffff', '#5ef0c8', w.light], 40, 5, 0.08, 0.6, 2);
    sound.play('checkpoint', { volume: 0.9 });
    sound.play('zap', { volume: 0.6, rate: 1.2 });
    hud.say('ONLINE', 2);
  }
  if (t >= REPAIR.end) {
    repair = null;
    dialogue.radio(HAULER.repaired);
  }
}

/** What happened in the flight: sounds, lines, notes. */
function flightEvent(e: FlightEvent): void {
  const fl = flight!;
  const ear = camera.position;
  const say = (lines: Line[] | undefined, now = false) => lines && dialogue.radio(lines, now);
  switch (e.type) {
    case 'fire': sound.play('shoot', { volume: 0.18, rate: 1.5 + Math.random() * 0.15 }); break;
    case 'blast': sound.play('chargeShot', { volume: 0.55, rate: 1.3 }); break;
    case 'boom': sound.play('explode', { volume: e.small ? 0.35 : 0.6, rate: e.small ? 1.35 : 1, at: e.at, listener: ear }); break;
    // Lock-on: a rising tick per target painted; the volley, a rush of launches
    case 'lock': sound.play('select', { volume: 0.5, rate: 1.1 + e.n * 0.12 }); break;
    case 'volley':
      sound.play('chargeShot', { volume: 0.5, rate: 1.6 });
      sound.play('whoosh', { volume: 0.6, rate: 1.5 });
      rumble(input.padDevice, 160, 0.4, 0.3);
      break;
    // A near miss: a whoosh past, a thrum, the meter back
    case 'nearMiss':
      sound.play('whoosh', { volume: 0.75, rate: 1.7 });
      hud.say('NEAR MISS +BOOST', 0.7);
      rumble(input.padDevice, 90, 0.2, 0.35);
      break;
    case 'roll': sound.play('whoosh', { volume: 0.7, rate: 1.2 }); break;
    case 'boost': sound.play('whoosh', { volume: 0.6, rate: 0.6 }); break;
    case 'craftHit': case 'bossHit': sound.play('hit', { volume: 0.35, rate: 1.3 }); break;
    case 'craftKilled':
      sound.play('enemyDie', { volume: 0.6, at: e.at, listener: ear });
      sound.play('explode', { volume: 0.35, rate: 1.4, at: e.at, listener: ear });
      break;
    case 'enemyFire': sound.play('enemyShot', { volume: 0.3, at: e.at, listener: ear }); break;
    case 'deflect': sound.play('deflect', { volume: 0.7 }); break;
    case 'clank': sound.play('punchBlock', { volume: 0.25, rate: 1.4 }); break;
    case 'hurt':
      sound.play('hurt', { volume: 0.8 });
      flightHud.hurt();
      break;
    case 'scrape': sound.play('crumble', { volume: 0.6, rate: 1.4 }); break;
    case 'ring':
      sound.play('pickup', { volume: 0.7, rate: 1.3 });
      hud.say('+SHIELD', 0.8);
      break;
    // Rings do your guns good: every third one, they're up a step
    case 'guns':
      hud.say(e.gun >= GUNS.top ? 'LASERS: HYPER!' : 'LASERS: TWIN!', 1.4);
      sound.play('checkpoint', { volume: 0.7, rate: 1.3 });
      if (!said.has('guns')) { said.add('guns'); say(SORTIE.guns); }
      break;
    case 'shipDown':
      hud.say('COLLECTOR DOWN!', 2.2);
      sound.play('explode', { volume: 1, rate: 0.5 });
      sound.play('crumble', { volume: 0.9, rate: 0.5 });
      rumble(input.padDevice, 700, 0.8, 0.8);
      say(SORTIE.shipDown, true);
      break;
    case 'cue': say(SORTIE[e.id]); break;
    case 'leg': hud.note(e.name, '', 2.5, '#8cc8ff'); break;
    case 'crashed':
      fl.crashes++;
      sound.play('die', { volume: 0.9 });
      sound.play('explode', { volume: 0.9, rate: 0.7 });
      say(SORTIE.crash, true);
      break;
    case 'respawned': hud.note(LEGS[fl.sim.leg].name, 'go again', 2, '#8cc8ff'); break;
    case 'ace':
      hud.say('ACE!', 2.5);
      sound.play('checkpoint', { volume: 0.8 });
      say(SORTIE.ace);
      break;
    case 'skyboxIntro':
      hud.say('SKYBOX', 2.2);
      sound.music('boss_skybox');
      if (!said.has('skyIntro')) {
        said.add('skyIntro');
        say([...SORTIE.intro, ...SORTIE.tiles], true);
      }
      break;
    case 'tileOpen': sound.play('door', { volume: 0.5, rate: 1.6 }); break;
    case 'tileBroken': sound.play('explode', { volume: 0.8, rate: 0.9 }); break;
    case 'faceFalls':
      sound.play('crumble', { volume: 1, rate: 0.6 });
      say(SORTIE.falls, true);
      break;
    case 'coreOpen': if (!said.has('skyCore')) { said.add('skyCore'); say(SORTIE.core); } break;
    case 'horizon': sound.play('zap', { volume: 0.6, rate: 0.55 }); break;
    case 'chain': sound.play('pickup', { volume: 0.35, rate: 0.9 + Math.min(12, e.n) * 0.08 }); break;
    case 'chainEnd':
      flightHud.chainDone(e.n, e.bonus);
      sound.play('checkpoint', { volume: 0.45, rate: 1.4 });
      break;
    case 'stripClear':
      hud.say(`STRIP! +${e.bonus}`, 1.2);
      sound.play('checkpoint', { volume: 0.6, rate: 1.2 });
      break;
    case 'seeker':
      sound.play('select', { volume: 0.5, rate: 1.8, at: e.at, listener: camera.position });
      if (!said.has('seeker')) {
        said.add('seeker');
        say(SORTIE.seeker);
      }
      break;
    case 'swatted': sound.play('deflect', { volume: 0.8, rate: 0.8 }); break;
    case 'launch': sound.play('door', { volume: 0.5, rate: 1.4, at: e.at, listener: camera.position }); break;
    case 'sunOut':
      sound.play('explode', { volume: 1, rate: 0.7 });
      sound.play('glitch', { volume: 0.8, rate: 0.6 });
      say(SORTIE.sunOut, true);
      break;
    case 'netOpen': if (!said.has('skyNet')) { said.add('skyNet'); say(SORTIE.net); } break;
    case 'starHop': sound.play('select', { volume: 0.25, rate: 2.2 }); break;
    case 'netWind':
      sound.play('chargeShot', { volume: 0.6, rate: 0.6 });
      if (!said.has('netWind')) { said.add('netWind'); say(SORTIE.netWind); }
      break;
    case 'netRush': sound.play('whoosh', { volume: 1, rate: 0.5 }); break;
    case 'netPast':
      sound.play(e.hit ? 'crumble' : 'whoosh', { volume: 0.9, rate: e.hit ? 0.8 : 0.8 });
      if (e.hit && !said.has('netHit')) { said.add('netHit'); say(SORTIE.netHit); }
      break;
    case 'netHalf': say(SORTIE.netHalf, true); break;
    case 'horizonHit': sound.play('glitch', { volume: 0.7 }); break;
    case 'skyboxHalf': say(SORTIE.half, true); break;
    case 'skyboxDown':
      sound.play('explode', { volume: 1, rate: 0.6 });
      say(SORTIE.down, true);
      break;
    case 'skyboxGone':
      sound.play('explode', { volume: 1, rate: 0.5 });
      sound.music('victory');
      break;
    case 'cullArrives':
      if (!said.has('cullCame')) {
        said.add('cullCame');
        hud.say('CULL', 2.5);
        sound.music('finalboss');
        sound.play('glitch', { volume: 1, rate: 0.5 });
        say(SORTIE.cull, true);
      } else sound.play('glitch', { volume: 0.5, rate: 1.4, at: e.at, listener: ear });
      break;
    case 'cullBlink':
      sound.play('glitch', { volume: 0.6, rate: 1.8, at: e.at, listener: ear });
      if (e.hit && !said.has('cullBlink')) {
        said.add('cullBlink');
        say(SORTIE.cullBlink);
      }
      break;
    case 'cullFire': sound.play('zap', { volume: 0.45, rate: 0.7, at: e.at, listener: ear }); break;
    case 'cullSelect':
      sound.play('select', { volume: 1, rate: 0.6 });
      hud.note('SELECTED', '', 3, '#ff3a3a');
      say(SORTIE.cullSelect, true);
      break;
    case 'shotDown':
      sound.music(null);
      sound.play('die', { volume: 1 });
      sound.play('explode', { volume: 1, rate: 0.5 });
      sound.play('crumble', { volume: 0.8, rate: 0.6 });
      hud.setBoss(null);
      say(SORTIE.shotDown, true);
      break;
    case 'fallen':
      // Thrown clear, falling: the fall takes over
      fl.fall = new FallScene(heroGltf);
      fl.cue = 0;
      flightHud.show(false);
      hud.setBoss(null);
      document.body.classList.add('cinema');
      sound.play('explode', { volume: 0.8, rate: 0.4 });
      break;
    case 'won':
      fl.wonAt = 0;
      hud.say('MISSION COMPLETE!', 4);
      hud.note('HITS', String(fl.sim.hits), 4, fl.sim.ace ? '#ffd23f' : '#8cc8ff');
      say(SORTIE.won);
      break;
  }
}

/** Not playing: the menus, by pad (and anything typed is dropped). */
function menuInput(dt: number): void {
  input.read(dt); // drop anything typed while paused
  // Pads in the menus: D-pad or stick to move, A to choose, B to go back, Start to start or resume
  const pp = input.padFrame?.pressed;
  menus.setPadKind(input.padKind);
  if (pp?.size && menus.listeningPad) {
    // CONTROLS is waiting for a pad button: this press is it
    const b = PAD_BUTTONS.find((x) => pp.has(x));
    if (b) menus.padButton(b);
  } else if (pp?.size) {
    if (pp.has('menuUp')) menus.navigate('up');
    if (pp.has('menuDown')) menus.navigate('down');
    if (pp.has('menuLeft')) menus.navigate('left');
    if (pp.has('menuRight')) menus.navigate('right');
    if (mode === 'crawl') {
      if (pp.has('A') || pp.has('START')) dialogue.advance();
    } else if (pp.has('A')) menus.activate();
    if (pp.has('B')) menus.back();
    if (pp.has('START')) {
      if (mode === 'paused' || mode === 'missions' || mode === 'bench') play();
      else if (mode === 'title') menus.activate();
    }
  }
}
let last = performance.now();
let acc = 0;
/**
 * Where he was a step ago, to draw him in between: the sim steps at 120 a second and a frame takes two one
 * time and three the next, so drawn just where the last step left him, a run (and the camera on it) judders.
 * `blend.at`: how far into the next step this frame is (0..1).
 */
const stepFrom = { x: 0, y: 0, z: 0 };
/** ...how far that step turned your view (a rail's bend), and where SPLINE was: they're drawn in between too. */
const stepView = { yaw: 0, pitch: 0, ps: 0, head: { x: 0, y: 0, z: 0 } };
const blend = { at: 1 };
/** Nothing's moving: he's drawn just where he is. */
function holdStep(): void {
  Object.assign(stepFrom, { x: sim.player.pos.x, y: sim.player.pos.y, z: sim.player.pos.z });
  stepView.yaw = stepView.pitch = 0;
  if (sim.boss?.spline) Object.assign(stepView, { ps: sim.boss.spline.ps, head: { ...sim.boss.spline.head } });
}

// Dev-only hook for poking at the game from the console or a test browser.
const debug = { input: null as Partial<FrameInput> | null };
if (import.meta.env.DEV) {
  Object.assign(window, {
    __ug: {
      get stills() { return stills; },
      get sim() { return sim; }, // the current stage's (it changes when you pick another)
      debug, get end() { return theEnd; }, renderer, scene, sound, settings, save, hero, post, start: play, pause, loadChapter, dialogue, toTitle, titleScene, setMode, get flight() { return flight; },
    },
  });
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
function underwater(under: boolean, dt: number): void {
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

function frame(now: number): void {
  requestAnimationFrame(frame);
  // The frame-rate cap (OPTIONS): this refresh is skipped unless a frame's due (dt runs from the last one drawn)
  if (!frameDue(settings.frameCap, now, last)) return;
  const dt = Math.min(0.1, (now - last) / 1000), went = (now - last) / 1000;
  last = now;
  if (mode === 'playing' && !document.hidden) setRows(rowsNow, settings.autoRes ? sharpness.frame(went, 1 / (settings.frameCap || 60)) : 1);
  renderer.shadowMap.needsUpdate = true;
  hud.tick(dt);
  soundscape(sound, sim, { mode, flying: !!flight, underwater: wasUnder, talking: dialogue.up });
  const page = mode !== 'title' && !flight ? sim.unfold : null;
  setRows(!page || page.mode === 'open' ? 0 : page.mode === 'flat' ? SHARPEN[0][1] : SHARPEN.filter(([t]) => page.t >= t).pop()![1], partNow);
  document.body.classList.toggle('page', !!page && page.mode !== 'open');
  // A pad plugged in: its options show (and on a phone, the title screen's notice goes: play on with the pad)
  document.body.classList.toggle('pad', !!navigator.getGamepads?.().some((g) => !!g));
  if (mode === 'title') {
    // The title: its own scene, and nothing of the game's
    menuInput(dt);
    acc = 0;
    holdStep();
    speedLines.update(dt, 0, false);
    titleScene.update(dt, camera.aspect);
    post.present(() => titleScene.render(renderer), titleScene.camera, { bloom: settings.bloom, outlines: false, ...comforts() });
    return;
  }
  if (flight) {
    flightFrame(dt);
    return;
  }
  if (playing) dialogue.tick(dt);
  const talking = playing && dialogue.talking;
  document.body.classList.toggle('talking', talking);
  document.body.classList.toggle('fitting', !!fit || !!repair || !!theEnd?.film);
  // Home from the fall: out of the black as Rivet starts talking
  if (repair && playing) veil.style.opacity = String(Math.max(0, Number(veil.style.opacity || 0) - dt * 0.45));
  input.useAvailable = playing && !talking && (sim.useTarget !== null || sim.walkerUse !== null || sim.illusionUse !== null);

  if (playing && talking) {
    // A conversation: the action waits; any press moves it on
    const f = { ...input.read(dt, padTurnRate(settings)), ...(debug.input ?? {}) };
    if (f.pausePressed) pause();
    if (f.jumpPressed || f.firePressed || f.usePressed || input.padFrame?.pressed.has('A')) dialogue.advance();
    if (debug.input) debug.input = { ...debug.input, jumpPressed: false, firePressed: false, usePressed: false };
    aimHeld = false;
    acc = 0;
    holdStep(); // (held: drawn where he is)
  } else if (playing) {
    const f = { ...input.read(dt, padTurnRate(settings)), ...(debug.input ?? {}) };
    if (f.pausePressed) pause();
    // Aiming: the view closes in (cameraFrame), turning steadies, a pad's assist reaches further
    aimHeld = !!f.aimHeld && sim.dying === 0 && !sim.cinema && !sim.finale;
    const steady = 1 - (1 - AIM.turn) * aimK;
    // Pads: shots bend toward a target near the crosshair, and looking slows over one.
    const assist = input.padActive && settings.aimAssist;
    sim.aimAssist = assist ? AIM_ASSIST * (1 + (AIM.assist - 1) * aimK) : 0;
    if (sim.dying === 0 && !(sim.unfold && sim.unfold.mode !== 'open')) {
      const flip = settings.invertY ? -1 : 1;
      applyLook(sim.player, f.lookX, f.lookY * flip, mouseSensitivity(settings) * steady);
      const slow = (assist && sim.onTarget(AIM_FRICTION.angle) ? AIM_FRICTION.factor : 1) * steady;
      // The right stick: already in radians for this frame
      if (f.padLookX || f.padLookY) applyLook(sim.player, f.padLookX, f.padLookY * flip, slow);
    }
    if (f.mutePressed) hud.note(sound.toggleMute() ? 'SOUND OFF' : 'SOUND ON', `${keysFor(settings.keys, 'mute')} to toggle`, 1);
    if (f.viewPressed) {
      settings.thirdPerson = !settings.thirdPerson;
      storeSettings(settings);
      hud.note(settings.thirdPerson ? 'THIRD PERSON' : 'FIRST PERSON', `${keysFor(settings.keys, 'view')} to switch`, 1);
    }
    if (f.shoulderPressed && settings.thirdPerson) {
      settings.leftShoulder = !settings.leftShoulder;
      storeSettings(settings);
    }
    pendingJump ||= f.jumpPressed;
    pendingFire ||= f.firePressed;
    pendingBlast ||= f.blastPressed;
    pendingSlide ||= f.slidePressed;
    pendingUse ||= f.usePressed;
    pendingMelee ||= f.meleePressed;
    pendingLine ||= f.linePressed;
    pendingUltra ||= f.ultraPressed;
    if (f.inspectPressed && !settings.thirdPerson) arm.inspect();
    // Beaming in: look round all you like, but nothing moves until he's here
    if (beamT !== null) {
      const before = beamT;
      beamT += dt;
      if (!heroFormed(before) && heroFormed(beamT)) {
        hud.setReady(false);
        hud.flashBeam();
        sound.play('zap', { volume: 0.5, rate: 1.7 });
        arm.land(12);
      }
      if (beamT >= BEAM_TOTAL) beamT = null;
    }
    // Home with something to fit: Rivet does it now
    startFit();
    stepFit(dt);
    stepRepair(dt);
    // Held while he beams in (and while Rivet fits him); a weakness hit freezes the action for a moment.
    if ((beamT !== null && beamHolds(beamT)) || fit || repair || theEnd?.film) {
      acc = 0;
      holdStep(); // (held: drawn where he is)
      pendingJump = pendingFire = pendingBlast = pendingSlide = pendingUse = pendingMelee = pendingLine = pendingUltra = false;
    } else if (hitStop > 0) hitStop -= dt;
    else acc += dt;
    killStopWait = Math.max(0, killStopWait - dt);
    while (acc >= STEP) {
      stepFrom.x = sim.player.pos.x;
      stepFrom.y = sim.player.pos.y;
      stepFrom.z = sim.player.pos.z;
      stepView.yaw = sim.player.yaw;
      stepView.pitch = sim.player.pitch;
      if (sim.boss?.spline) Object.assign(stepView, { ps: sim.boss.spline.ps, head: { ...sim.boss.spline.head } });
      sim.step(
        { moveX: f.moveX, moveZ: f.moveZ, jumpHeld: f.jumpHeld, jumpPressed: pendingJump, firePressed: pendingFire, blastPressed: pendingBlast, fireHeld: (fireHeldNow = f.fireHeld), slidePressed: pendingSlide, slideHeld: f.slideHeld, usePressed: pendingUse, meleePressed: pendingMelee, meleeHeld: f.meleeHeld, linePressed: pendingLine, ultraPressed: pendingUltra, aimHeld },
        STEP,
      );
      stepView.yaw = sim.player.yaw - stepView.yaw;
      stepView.pitch = sim.player.pitch - stepView.pitch;
      pendingJump = pendingFire = pendingBlast = pendingSlide = pendingUse = pendingMelee = pendingLine = pendingUltra = false;
      acc -= STEP;
    }
    if (debug.input) debug.input = { ...debug.input, jumpPressed: false, firePressed: false, usePressed: false };
  } else {
    menuInput(dt);
    acc = 0;
    holdStep(); // (held: drawn where he is)
  }
  present();
  shake = Math.max(0, shake - dt);

  hud.setMost(sim.maxHp, sim.maxShell);
  hud.setHealth(sim.hp);
  hud.setShell(sim.tools.has('aegisShell') ? sim.shell : null);
  hud.setFuel(sim.walker ? sim.walker.fuel : null);
  hud.setWeapon(sim.arsenal);
  hud.setAbilities(
    inStageNow() ? abilityViews({ tools: sim.tools, equipped: sim.arsenal.equipped, heat: sim.heat, overheated: sim.overheated, blastWait: sim.blastWait, blastCooldown: sim.blastCooldown, blade: sim.blade, lineWait: sim.lineWait, lining: !!sim.line, dashUsed: sim.clipDash.used, grounded: sim.player.grounded, walker: sim.walker ? { rockets: sim.walker.rockets, salvo: sim.walker.salvo, stomp: sim.walker.stomp } : null }) : [],
    abilityKeys(),
  );
  const b = sim.boss;
  const bossMax = b ? BOSS_DEFS[b.kind].hp : 1;
  // Its last phase: its music turns too (only a boss's own: src/audio.ts lastPhase)
  if (b && b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'dying' && b.mode !== 'dead' && phase2(b)) sound.lastPhase();
  const mini = sim.miniBar();
  hud.setBoss(!b || b.mode === 'dormant' || b.mode === 'dead' ? mini : { name: b.cull?.full || b.mode === 'transform' ? 'CULL, FULL VIEW' : BOSS_DEFS[b.kind].name, hp: b.mode === 'intro' ? b.introFill * b.hp : b.hp, max: bossMax });
  hud.setEnemies(sim.enemiesLeft, chapter ? 0 : sim.enemies.length); // the story doesn't count
  hud.setBolts(chapter ? save.bolts : null, chapter === 'hauler', dt);
  if (sim.viewports) {
    const v = sim.viewports;
    const aim = aimViewport(sim.aimFrom(), lookDir(sim.player.yaw, sim.player.pitch), sim.solids, null);
    hud.setPorts({ up: [!!v.ports[0], !!v.ports[1]], can: aim.ok, focus: sim.focus.left / FOCUS.time, slow: sim.focus.on });
  } else hud.setPorts(null);
  const range = sim.range;
  // The range's clock: up while it runs (the count ticking down first), and a while after
  rangeHold = Math.max(0, rangeHold - dt);
  if (range?.running && range.t < 0) {
    const n = Math.ceil(-range.t);
    if (n < rangeCount && n > 0) {
      rangeCount = n;
      hud.say(String(n), 0.9);
      sound.play('select', { volume: 0.6, rate: 1 + (RANGE.countdown - n) * 0.12 });
    }
  }
  hud.setClock(range && chapter === 'hauler' && (range.running || rangeHold > 0) && !sim.cinema ? {
    time: range.t,
    late: range.running && range.t > RANGE.limit - 10,
    broken: range.broken,
    total: range.targets.length,
    beat: nextMedal(save.rangeBest),
    best: save.rangeBest,
  } : null);
  if (sim.seek && (sim.seek.running || seekHold > 0) && !range?.running && !sim.cinema) hud.setClock({ time: sim.seek.t, late: sim.seek.t > SEEK.limit - 10, broken: sim.seek.found, total: SEEK.finds, beat: nextSeek(save.seekBest), best: save.seekBest, what: 'FOUND' });
  updateHomeToys(playing ? dt : 0);
  rangeMeshes?.sync(range, save.rangeBest, camera.position, dt);
  // The cut: how far behind you it is (flashing when it's right there)
  if (sim.sweep?.on) {
    const w = sim.sweep, gap = Math.max(0, Math.round(w.gap));
    const shown = !w.held && w.wait <= 0 && (!sim.boss || sim.boss.mode === 'dormant');
    hud.setScore(shown && (gap > 14 || Math.floor(sim.time * 7) % 2 === 0) ? `THE CUT  ${gap} m` : '');
  }
  // How seen you are: by RAY's lights on the way up; by RAY itself, in the dark
  {
    const w = sim.watching, b = sim.boss, hunt = b?.ray && b.mode === 'hunt' ? b.ray.seen : null;
    const up = w && (!b || b.mode === 'dormant') && sim.dying <= 0 ? w.seen : null;
    seenHud.set(sim.cinema ? null : hunt ?? up, hunt !== null ? hunt > 0.02 : !!w?.lit, dt);
    // How far the dark has you, in the marsh
    const g = sim.glow;
    darkHud.set(g && !sim.cinema && sim.dying <= 0 ? g.dark : null, !!g && !g.lit && g.dark > 0, dt);
  }
  if (chapter === 'walker' && sim.level.minis) {
    // SCALE's town: a rampage
    if (rampage.t > 0) {
      rampage.t -= dt;
      if (rampage.t <= 0) {
        // It's over: how big it got
        if (rampage.n >= 8 && !sim.cinema) {
          hud.note(`RAMPAGE ×${rampage.n}`, 'all in one go', 2.4, '#ff5a3a');
          sound.play('ready', { volume: 0.5, rate: 0.8 });
          if (rampage.n >= 20 && !said.has('rampage')) {
            said.add('rampage');
            dialogue.radio(WALKER.rampage);
          }
        }
        rampage.n = 0;
      }
    }
    hud.setScore(rampage.t > 0 && rampage.n >= 3 ? `RAMPAGE ×${rampage.n}` : '');
  }
  if (sim.cores.length) hud.setScore(`PYLONS DOWN ${sim.coresBroken}/${sim.cores.length}${sim.coresStanding ? ` · FACE POWERED BY ${sim.coresStanding}` : ''}`);
  // The Edge Blade: on pads, RB swings it; on phones, a CUT button
  const hasBlade = sim.tools.has('edgeBlade');
  // (In Rivet's walker: RB its rockets, LB its stomp)
  input.bladeOnPad = hasBlade || !!sim.walker;
  input.lineOnPad = sim.tools.has('rayLine') || !!sim.walker;
  document.body.classList.toggle('line', sim.tools.has('rayLine'));
  // The crosshair turns gold when the Ray Line has something to grab
  document.body.classList.toggle('line-ready', sim.tools.has('rayLine') && playing && sim.lineAim() >= 0);
  slashArc.update(playing ? dt : 0);
  slashWaves.update(sim.slashWaves, camera, performance.now() / 1000);
  airBursts.update(playing ? dt : 0);
  // Sparks shed off a wave as it flies
  if (playing) for (const w of sim.slashWaves) if (Math.random() < dt * 40) particles.burst({ x: w.pos.x, y: w.pos.y + (Math.random() - 0.5) * 2, z: w.pos.z }, ['#ffffff', '#ff5a6a'], 2, 1.5, 0.04, 0.25, 0);
  document.body.classList.toggle('blade', hasBlade);
  // From here it's drawing: he's drawn in between his last two steps (not across a teleport: a respawn, a
  // viewport, the end of a beam-in), and put back where the sim has him once the frame's drawn
  const here = sim.player.pos;
  const real = { x: here.x, y: here.y, z: here.z };
  const back = { yaw: 0, pitch: 0 };
  blend.at = Math.min(1, acc / STEP);
  const between = playing && Math.hypot(real.x - stepFrom.x, real.y - stepFrom.y, real.z - stepFrom.z) < 3;
  if (between) {
    const k = blend.at;
    here.x = stepFrom.x + (real.x - stepFrom.x) * k;
    here.y = stepFrom.y + (real.y - stepFrom.y) * k;
    here.z = stepFrom.z + (real.z - stepFrom.z) * k;
    // (a turn that big in one step isn't a turn: he's been put somewhere)
    if (Math.abs(stepView.yaw) < 0.1) back.yaw = stepView.yaw * (1 - k);
    if (Math.abs(stepView.pitch) < 0.1) back.pitch = stepView.pitch * (1 - k);
    sim.player.yaw -= back.yaw;
    sim.player.pitch -= back.pitch;
  }
  placeCamera(dt);
  if (theEnd) {
    theEnd.update(mode === 'paused' ? 0 : dt, camera, scene.fog as THREE.Fog | null);
    setNear(BOOM.near);
    theEnd?.place(camera);
  }
  // The blaster's heat, on its barrel
  arm.setOverdrive(sim.overdrive > 0);
  arm.setHeat(sim.heat, sim.overheated, sim.time, playing ? dt : 0);
  hero.setHeat(sim.heat, sim.overheated, sim.overdrive > 0, sim.time);
  if (playing && settings.thirdPerson && sim.overheated && !sim.walker) {
    steamWait -= dt;
    if (steamWait <= 0) {
      steamWait = 0.07;
      hero.muzzleWorld(steamAt);
      particles.burst({ x: steamAt.x, y: steamAt.y + 0.08, z: steamAt.z }, ['#f2f4f8', '#d6dae2'], 2, 1.1, 0.07, 0.55, -2.5);
    }
  }
  // Sliding: sparks spray off the floor behind him where his hip and boot scrape it (on the ground, not in water)
  if (playing && sim.player.slide > 0 && sim.player.grounded && !sim.player.inWater) {
    slideSparks += dt * SLIDE_SPARKS;
    const p = sim.player;
    const back = { x: -p.slideDir.x, z: -p.slideDir.z };
    for (; slideSparks >= 1; slideSparks--)
      particles.spray({ x: p.pos.x + back.x * 0.2 + (Math.random() - 0.5) * 0.3, y: p.pos.y + 0.04, z: p.pos.z + back.z * 0.2 + (Math.random() - 0.5) * 0.3 }, { x: back.x * 3 + (Math.random() - 0.5) * 2, y: 1.5 + Math.random() * 2.5, z: back.z * 3 + (Math.random() - 0.5) * 2 }, Math.random() < 0.7 ? '#ffb347' : '#fff3c4', 0.055, 0.3, 12);
  } else slideSparks = 0;
  {
    // Speed lines: running is none; a slide a few; a dash, a lunge, a long fall, the walker's boost, plenty
    const v = sim.player.vel; // (in the walker, the walker's)
    const fast = Math.hypot(v.x, v.z) * (sim.walker ? 1.25 : 1) + Math.max(0, -v.y - 9) * 0.7;
    speedLines.update(dt, fast, playing && !sim.cinema && !sim.finale && !sim.dying && settings.speedLines);
  }
  // FACE's last flash went back down the Ultra Gun's barrel: it smokes from FACE's end till Rivet fits the Viewport Gun
  const gunBroken =
    (chapter === 'mission3' && sim.boss?.mode === 'dead') ||
    (chapter === 'hauler' && save.done.includes('mission3') && !save.done.includes('depthworks') && !save.done.includes('mission4'));
  arm.setBroken(gunBroken);
  // ...and in third person, off his: a grey puff every so often, rising; a spark now and then
  if (gunBroken && settings.thirdPerson && playing && sim.dying === 0) {
    brokenSmoke -= dt;
    brokenSpark -= dt;
    if (brokenSmoke <= 0) {
      brokenSmoke = 0.14 + Math.random() * 0.14;
      const at = hero.muzzleWorld(muzzleAt);
      particles.burst({ x: at.x, y: at.y + 0.05, z: at.z }, ['#5a5a5e', '#7a7a80', '#9a9aa0'], 1, 0.25, 0.14, 1.6, -1.2);
    }
    if (brokenSpark <= 0) {
      brokenSpark = 1.2 + Math.random() * 2.2;
      particles.burst(hero.muzzleWorld(muzzleAt), ['#ffd060', '#ffffff', '#7fc8ff'], 5, 2.2, 0.04, 0.25, 6);
    }
  }
  const p = sim.player;
  arm.setBlade(hasBlade, sim.blade);
  arm.update(playing ? dt : 0, Math.hypot(p.vel.x, p.vel.z), p.grounded, p.vel.x * Math.cos(p.yaw) - p.vel.z * Math.sin(p.yaw), Math.hypot(p.vel.x, p.vel.z) < 0.3 && !fireHeldNow && !talking);
  // Blink while invulnerable after a hit, like the 2D game.
  const inStage = mode === 'playing' || mode === 'paused' || mode === 'missions' || mode === 'bench';
  const blinkOn = sim.finale || (sim.invuln === 0 || beat(sim.time, 15) % 2 === 0);
  // Beaming out, the win's last moments: he goes up the beam, and home
  const outT = inStage && beamsOut(chapter) ? beamOutAt(sim.winning) : null;
  const gone = outT !== null && !heroStays(outT);
  if (gone && !beamedOut) {
    beamedOut = true;
    hud.flashBeam();
    sound.play('zap', { volume: 0.5, rate: 1.2 });
    sound.play('whoosh', { volume: 0.6, rate: 1.3 });
  }
  const formed = (beamT === null || heroFormed(beamT)) && !gone;
  const onPage = !!sim.unfold && sim.unfold.mode !== 'open'; // (seen from the side, whichever view you're in)
  arm.shown = inStage && !settings.thirdPerson && !onPage && sim.dying === 0 && blinkOn && formed && !fit && !repair && !sim.cinema && !sim.finale && !sim.walker && !theEnd?.film;
  // Rivet's walker: drawn round you in third person, its cockpit round the view in first
  const inWalker = inStage && !!sim.walker && formed;
  walkerModel.update(playing ? dt : 0, sim.walker ? { pos: p.pos, yaw: p.yaw, pitch: p.pitch, speed: Math.hypot(p.vel.x, p.vel.z), grounded: p.grounded, vy: p.vel.y, state: sim.walker, firing: playing && fireHeldNow } : null, inWalker && ((settings.thirdPerson && boomDistance > BOOM.hideAt) || sim.cinema) && blinkOn);
  walkerModel.root.scale.setScalar(sim.sized);
  cockpit.update(playing ? dt : 0, sim.walker, inWalker && !settings.thirdPerson && !sim.cinema && !sim.finale && sim.dying === 0, Math.hypot(p.vel.x, p.vel.z), playing && fireHeldNow);
  if (outT !== null) beam.out(outT, sim.player.pos, performance.now() / 1000);
  else beam.update(inStage ? beamT : null, sim.player.pos, performance.now() / 1000);
  hero.update(playing || theEnd?.film ? dt : 0, {
    pos: p.pos,
    yaw: p.yaw,
    pitch: p.pitch,
    speed: fit || sim.grind ? 0 : Math.hypot(p.vel.x, p.vel.z), // (on a rail: stood still on it, riding)
    move: { x: p.vel.x, z: p.vel.z },
    grind: sim.grind ? { yaw: railHeading(sim.grind.rail, sim.grind.s) + (sim.grind.dir < 0 ? Math.PI : 0), crouch: (sim.grind.boost ?? 0) > 0 ? 1 : 0.3 } : undefined,
    grounded: p.grounded || !!fit || !!sim.grind, // (standing for Rivet, whatever the paused sim last said)
    vy: fit || sim.grind ? 0 : p.vel.y,
    sliding: p.slide > 0,
    chargeLevel: 0,
    charge: 0,
    downFor: sim.dying > 0 ? DEATH_TIME - sim.dying : repair && (repair.t === null || repair.t < REPAIR.up) ? 5 : 0, // (dark on the floor, till Rivet's done)
    shown: blinkOn,
    time: sim.time - (1 - blend.at) * STEP, // (in between steps, as he's drawn)
    kit: {
      tools: save.fitting.length ? new Set([...sim.tools].filter((t) => (!save.fitting.includes(t) || HELD_TOOLS.includes(t)))) : sim.tools, // (not on him till Rivet's fitted it)
      shell: sim.tools.has('aegisShell') ? sim.shell / sim.maxShell : 0,
      grip: sim.grip,
      lineTo: sim.line?.to ?? null,
      dash: sim.clipDash.t,
      blade: hasBlade ? sim.blade : null,
    },
  }, (inStage && !sim.walker && ((settings.thirdPerson && boomDistance > BOOM.hideAt) || !!fit || !!repair || sim.cinema || sim.finale || !!theEnd?.film || (onPage && (settings.thirdPerson || sideK < 0.85))) && formed) || !!theEnd?.film); // (and he's in the walker's cockpit, in it)
  // The sim aims along the camera's line in third person
  sim.rules = RULES[save.difficulty];
  sim.thirdPerson = settings.thirdPerson && !onPage;
  hero.flatten(unfoldMeshes?.thick ?? 1);
  if (sim.unfold) unfoldMeshes?.sync(sim.unfold, sim.time, sim.culled);
  // What's coming up the street behind you: how far, and if it's stopped
  if (sim.collapse?.spec.shy && sim.collapse.on) {
    const c = sim.collapse, gap = Math.round(c.z - sim.player.pos.z);
    hud.setScore(c.z <= c.spec.end ? '' : c.held ? `STOPPED  ${gap} m` : gap > 14 || Math.floor(sim.time * 7) % 2 === 0 ? `BEHIND YOU  ${gap} m` : '');
  }
  sim.viewOrigin = settings.thirdPerson ? { x: camera.position.x, y: camera.position.y, z: camera.position.z } : null;
  particles.update(dt);
  debris.update(dt);
  for (const t of miniMeshes?.update(dt, camera.quaternion) ?? []) {
    // Something big of the town's hit the ground (or sunk out of sight): felt, more the nearer and bigger
    const d = Math.hypot(t.at.x - sim.player.pos.x, t.at.z - sim.player.pos.z);
    const k = Math.min(1, t.size / 6) * Math.max(0, 1 - d / 60);
    shake = Math.max(shake, 0.35 * k);
    if (k > 0.05) sound.play('land', { volume: 0.4 + 0.6 * k, rate: 0.45 + Math.random() * 0.1 });
  }
  impacts.update(dt);
  arcs.update(dt);
  if (walkerToys) {
    walkerToys.marks(playing && !dialogue.talking ? sim.rocketMarks : [], sim.time);
    const c = sim.carried;
    walkerToys.sync(
      playing && !dialogue.talking ? sim.grabTarget() : null,
      c ? { spec: c.spec, k: c.t / WALKER_GAME.grab.pull, from: c.from } : null,
      sim.carryPoint(),
      sim.muzzle(1),
      sim.thrown,
      sim.dropships,
      sim.time,
    );
  }
  shotMeshes.sync(sim.shots, sim.time);
  ricochets.update(playing ? dt : 0);
  // The charge in third person: the same swirl, bigger, at his cannon's mouth, turned the way he aims
  const swirlOn = inStage && settings.thirdPerson && boomDistance > BOOM.hideAt && sim.dying === 0;
  if (swirlOn) {
    heroSwirl.root.position.copy(hero.muzzleWorld(heroMuzzle));
    heroSwirl.root.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
  }
  heroSwirl.update(playing ? dt : 0, 0, 0, sim.time);
  enemyShotMeshes.sync(sim.enemyShots.filter((s) => !s.look || s.look === 'pellet'), (s) => (s as { size?: number }).size ?? 1);
  nightLine?.sync(sim.time, sim.hazardWoke, railMeshes ?? undefined);
  blastMarks?.sync(sim.enemyShots, sim.time);
  orbMeshes.sync(sim.enemyShots.filter((s) => s.look === 'orb'));
  bubbleMeshes.sync(sim.enemyShots.filter((s) => s.look === 'bubble'));
  shardMeshes.sync(sim.enemyShots.filter((s) => s.look === 'shard'));
  rocketMeshes.sync(sim.rockets);
  for (const r of sim.rockets) if (Math.random() < 0.5) particles.burst(r.pos, ['#a8a0a0', '#ff9a30'], 1, 0.6, 0.12, 0.45, -1);
  mistMeshes.sync(sim.enemyShots.filter((s) => s.look === 'mist'));
  arrowMeshes.sync(sim.enemyShots.filter((s) => s.look === 'arrow'));
  glitchMeshes.sync(sim.enemyShots.filter((s) => s.look === 'glitch'));
  voidMeshes.sync(sim.enemyShots.filter((s) => s.look === 'void'));
  droppedBombs.sync(sim.enemyShots.filter((s) => s.look === 'bomb'), sim.time, floorUnder);
  clipMesh.sync(sim.boss, sim.time, camera.position);
  island?.sync(sim.time, dt);
  shoveRing = Math.max(0, shoveRing - dt * 0.7);
  sheetMeshes?.sync(sim.sheetsNow(), sim.time, dt, camera.position, (q) => {
    const c = sim.boss?.clip, i = c ? c.sheets.indexOf(q) : -1;
    return i < 0 || handleLive(sim.boss!, i as 0 | 1);
  });
  meshBossMesh.sync(sim.boss, sim.time, playing ? dt : 0);
  webMesh?.sync(sim, playing ? dt : 0);
  cullMesh.sync(sim.boss, sim.time, sim.player.pos);
  syncWhiteout(dt);
  viewportMeshes?.sync(sim.viewports, sim.time, playing ? dt : 0);
  cubeMeshes?.sync(sim.cubes, sim.plateDown, sim.time, playing ? dt : 0, sim.heldCube ? gunMuzzle() : null);
  depthMesh.sync(sim.boss, sim.time, playing ? dt : 0);
  {
    // Pip, with you for the last mission: keeping an eye on CULL, wherever it's got to
    const b = sim.boss;
    const c = b?.cull && b.fade > 0.3 && b.mode !== 'dormant' && b.mode !== 'intro' && b.mode !== 'pictures' && b.mode !== 'flash' && b.mode !== 'dying' && b.mode !== 'dead' ? bossCentre(b) : null;
    pipBuddy.sync(chapter === 'mission9' && inStage && sim.dying === 0, sim.player.pos, sim.player.yaw, c, sim.time, playing ? dt : 0);
  }
  cosmosMeshes?.sync(sim, camera.position, playing ? dt : 0);
  edgeFront.sync(sim.collapse, sim.time, sim.player.pos);
  COLLAPSE_PLANE.constant = sim.collapse?.on ? sim.collapse.z : 1e6;
  glitchFlicker(sim.time);
  for (const [g, until] of shaking) storyMeshes.jiggle(g, sim.time < until ? 0.18 : 0);
  {
    const hall = sim.boss?.normal ? sim.rooms.find((r) => r.spec.id === sim.boss!.normal!.room.id) : undefined;
    normalMesh.sync(sim.boss, sim.time, hall, hall ? sim.turnProgress(hall) : 0);
  }
  scaleMesh.sync(sim.boss, sim.time, playing ? dt : 0, sim.enemyShots);
  if (proportion) {
    proportion.sync(sim.stretches, sim.express, sim.hammers, p.pos, sim.small, sim.time, playing ? dt : 0);
    proportion.rings(sim.hammerRings, sim.time);
  }
  watchOver(playing ? dt : 0);
  if (sim.boss?.penrose) {
    const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    penroseMesh.sync(sim.boss, sim.time, playing ? dt : 0, sim.player.pos, { eye: camera.position, look, right: new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion) });
  } else penroseMesh.sync(null, sim.time, 0, null);
  vantageMeshes?.sync(sim.vantageT, sim.time, sim.gazeOn, playing ? dt : 0, sim.tiled);
  illusionMeshes?.sync(sim, playing ? dt : 0);
  watchRoad(playing ? dt : 0);
  const coil = sim.boss?.spline;
  if (coil && between && Math.hypot(coil.head.x - stepView.head.x, coil.head.z - stepView.head.z) < 1.5 && Math.abs(coil.ps - stepView.ps) < 1.5) {
    const { ps, head } = coil, k = blend.at, from = stepView.head;
    coil.ps = stepView.ps + (ps - stepView.ps) * k;
    coil.head = { x: from.x + (head.x - from.x) * k, y: from.y + (head.y - from.y) * k, z: from.z + (head.z - from.z) * k };
    splineMesh.sync(sim.boss, sim.time);
    Object.assign(coil, { ps, head });
  } else splineMesh.sync(sim.boss, sim.time);
  railMeshes?.present(!sim.boss?.spline || sim.boss.mode === 'dormant');
  // Grinding: sparks off your boots, more the faster you go
  if (playing && sim.grind && Math.random() < Math.min(1, sim.grind.speed / 14)) {
    const f = sim.player.pos;
    particles.burst({ x: f.x, y: f.y - 0.05, z: f.z }, ['#fff4c0', '#ffb040', '#ff7a20'], 3, 3.5, 0.05, 0.3, 10);
  }
  driftMeshes?.sync(sim.time, playing ? dt : 0);
  const lined = chamber ? sim.lined : [];
  chamber?.sync(sim.boss, sim.boots, sim.time, sim.player.pos, lined.map((q) => ({ dir: q.dir, from: sim.weights[q.i].pos })));
  plunge?.sync(sim.boss?.normal ?? null, sim.plunging && sim.dying <= 0, sim.boss?.mode === 'dying' && sim.boss.t > NORMAL.ground - 0.6, sim.time, playing ? dt : 0);
  weightMeshes?.sync(sim, sim.time, playing ? dt : 0, sim.player.pos);
  works?.sync(
    sim.time,
    playing ? dt : 0,
    (gate) => !sim.culled.has(gate),
    sim.boss?.depth && sim.boss.mode !== 'dormant' && sim.boss.mode !== 'dead' && sim.boss.mode !== 'dying' && !sim.cinema ? { i: sim.boss.depth.hatch, open: sim.boss.mode === 'stuck', act: depthAct(sim.boss) } : null,
  );
  sortHall?.sync(sim.time, playing ? dt : 0, { movers: sim.movers, lights: sim.lights, eyes: sim.eyes, near: camera.position, depth: sim.boss?.depth?.beam ? { path: sim.boss.depth.beam.path?.segs ?? null, lit: sim.boss.depth.beam.lit } : null });
  lighthouse?.sync(sim, sim.time, playing ? dt : 0, camera);
  cutCity?.sync(sim.time, playing ? dt : 0, sim.sweep, camera.position);
  springTown?.sync(sim, playing ? dt : 0, camera.position);
  undersea?.sync(sim, playing ? dt : 0, camera, wasUnder);
  sliceMeshes?.sync(sim.sliceNow, sim.time);
  square?.sync(sim.boss, sim.time, playing ? dt : 0, arcs, sim.player.pos);
  gridCuts?.sync(sim.boss?.mode !== 'dormant' ? sim.boss?.edge : null, sim.time);
  roomMeshes.sync(sim.rooms, (r) => (r.pads.length ? sim.padsLive(r) : sim.turnable(r)), (r) => sim.turnProgress(r), sim.time, lined.map((q) => q.dir));
  fogMesh.sync(sim.boss, sim.time, playing ? dt : 0, camera.position, sim.glow?.chase?.on ? sim.glow.chase.at : null);
  marsh?.sync(sim, sim.time, playing ? dt : 0, camera);
  faceMesh.sync(sim.boss, sim.time, camera.position, sim.solids);
  dome?.sync(sim.time, !!sim.boss?.face?.fortified, domePower(sim.boss));
  coreMeshes.sync(sim.cores, sim.time);
  rayMesh.sync(sim.boss, sim.time, sim.line, sim.eye(), settings.thirdPerson ? hero.reelPoint() : null, camera, sim);
  {
    // The hook the Ray Line's locked onto: a reticle on it
    const aim = sim.tools.has('rayLine') && playing && !sim.line ? sim.lineAim() : -1;
    anchorMeshes.sync(sim.time, aim < (sim.level.anchors?.length ?? 0) ? aim : -1, sim.eye());
  }
  bombMeshes.sync(sim.bubbles);
  tideMesh.sync(sim.boss, sim.time);
  ringMeshes.sync(sim.ring);
  voltMesh.sync(sim.boss, sim.time);
  strikeMeshes.sync(sim.boss, sim.time);
  enemyMeshes.sync(sim.enemies, camera.position, sim.time, scene.fog instanceof THREE.Fog ? scene.fog.far : Infinity); // (past the fog: not drawn)
  heavyFx.sync(sim.enemies, sim.time);
  champMeshes?.update(dt, sim.time, camera.position);
  miniField?.update(sim.mini?.state === 'on', dt, sim.time);
  if (wallFx && sim.mini) wallFx.update(sim.mini.state, sim.mini.wall, sim.wallLane(), dt, sim.time);
  setRumble(settings.vibration);
  {
    const showUltra = inStageNow() && chapter !== 'hub' && chapter !== 'hauler' && !sim.viewports && !sim.cinema && !sim.finale;
    const odLeft = sim.overdrive > 0 ? sim.overdrive / OVERDRIVE.time : null;
    feel.setUltra(showUltra, sim.ultra, odLeft);
    hud.setUltra(showUltra, sim.ultra, odLeft, ultraKey());
  }
  if (sim.overdrive > 0 && sim.lock) feel.setLock(sim.lock.pos);
  else feel.setLock(null);
  feel.update(dt, camera, settings.damageNumbers);
  pickupMeshes.sync(sim.pickups, sim.time);
  doorMeshes.sync(sim.doors);
  vertexMesh.sync(sim.boss, sim.time);
  tower?.sync(sim.time);
  edgeMesh.sync(sim.boss, sim.time);
  if (playing && sim.finale && sim.boss!.fog && sim.boss!.t > 1.3 && sim.boss!.t < 4.4) {
    // FOG, going on the wind
    const c = bossCentre(sim.boss!);
    particles.burst({ x: c.x + (Math.random() - 0.5) * 7, y: c.y + (Math.random() - 0.4) * 8, z: c.z + (Math.random() - 0.5) * 4 }, ['#e8f4ee', '#ffe8c0', '#ffffff'], 4, 2.4, 0.16, 1.8, -1.2);
  }
  {
    const b = sim.boss, on = !!b && inStage, c = b ? bossCentre(b) : p.pos;
    finale.update(on ? b : null, b && sim.finale ? b.t : null, playing ? dt : 0, on ? bossRoots(b) : [], b?.mesh ? { x: b.mesh.home.x, y: b.mesh.slabY + 4, z: b.mesh.home.z } : b?.cull?.full?.stage === 'inside' ? { x: b.pos.x, y: sim.player.pos.y + 7, z: b.pos.z } : c, sim.player.pos, floorUnder(c.x, c.y, c.z) ?? sim.player.pos.y, finaleCue);
  }
  if (chapter === 'mission6') {
    const b = sim.boss;
    if (b?.normal && sim.cinema) {
      // NORMAL's cinematic: a line to each beat; the music as it points at you
      const C = NORMAL.cine;
      [C.lights[0] + 0.4, C.point + 0.1, C.back + 0.1, C.you].forEach((at, i) => {
        if (b.t >= at && !said.has(`ncine${i}`)) {
          said.add(`ncine${i}`);
          dialogue.radio([MISSION6.intro[i]], true);
        }
      });
      if (b.t >= C.you && !said.has('ncineMusic')) {
        said.add('ncineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('ncine0') && !said.has('ncineEnd')) {
      said.add('ncineEnd');
      dialogue.radio(MISSION6.plan, true);
    }
  }
  document.body.classList.toggle('film', sim.finale);
  document.body.classList.toggle('cinema', sim.cinema || sim.finale || !!repair);
  if (arenaMeshes && sim.arena) {
    const b = sim.boss;
    const walls = sim.cinema && b ? Math.min(1, Math.max(0, (b.t - VOID.cine.wallsFrom) / (VOID.cine.wallsTo - VOID.cine.wallsFrom))) : sim.arena.broken ? 1 : 0;
    arenaMeshes.sync(sim.time, playing ? dt : 0, walls);
  }
  if (chapter === 'mission1' && sim.boss?.vertex) {
    // VERTEX's cinematic: its lines, one to a beat; the music comes in as it lands
    const b = sim.boss;
    if (sim.cinema) {
      [0.4, 3.2, 7.3, 8.6].forEach((at, i) => {
        if (b.t >= at && !said.has(`vcine${i}`)) {
          said.add(`vcine${i}`);
          dialogue.radio([MISSION1.cine[i]], true);
        }
      });
      if (b.vertex!.landedAt > 0 && !said.has('vcineLand')) {
        said.add('vcineLand');
        sound.music(bossTheme());
      }
    }
  }
  if (chapter === 'mission3' && sim.boss?.face) {
    // FACE's cinematic: its lines, one to a beat; the music comes in as its shell seals
    const b = sim.boss;
    if (sim.cinema) {
      [0.5, 2.9, 5.6, FACE.cine.sealAt + 0.2].forEach((at, i) => {
        if (b.t >= at && !said.has(`fcine${i}`)) {
          said.add(`fcine${i}`);
          dialogue.radio([MISSION3.intro[i]], true);
        }
      });
      if (b.t >= FACE.cine.sealAt && !said.has('fcineSeal')) {
        said.add('fcineSeal');
        sound.music(bossTheme());
        sound.play('glitch', { volume: 0.8, rate: 0.6 });
        shake = Math.max(shake, 0.3);
        particles.burst(bossCentre(b), ['#5fe0ff', '#bff4ff', '#ffffff'], 40, 8, 0.1, 0.6, 0);
      }
      // Each panel as it locks into place: a click
      const f = b.face!;
      const locked = f.panels.filter((_, i) => panelBuilt(f, b.t, i, f.panels.length) >= 1).length;
      if (locked > faceLocked) {
        faceLocked = locked;
        sound.play('deflect', { volume: 0.3, rate: 1.6 + locked * 0.02 });
      }
      if (b.t >= FACE.cine.powerFrom && !said.has('fcinePower')) {
        said.add('fcinePower');
        sound.play('zap', { volume: 0.6, rate: 0.5 });
      }
    }
  }
  if (chapter === 'mission9' && sim.boss) {
    // CULL's cinematic: its lines, one to a beat; then the fight's music, and Rivet
    const b = sim.boss;
    if (sim.cinema) {
      [0.4, 3.3, 6.9, 9.9, 11.6].forEach((at, i) => {
        if (b.t >= at && !said.has(`cine${i}`)) {
          said.add(`cine${i}`);
          dialogue.radio([MISSION9.cine[i]], true);
        }
      });
    } else if (said.has('cine0') && !said.has('cineEnd')) {
      said.add('cineEnd');
      sound.music('finalboss');
      dialogue.radio(MISSION9.afterCine, true);
    }
  }
  if (chapter === 'mission9' && sim.boss?.cull?.full?.stage === 'inside' && sim.boss.hp < FULL.lastThird / 2 && sim.boss.mode === 'idle') sayOnce('insideHalf', MISSION9.insideHalf);
  if (chapter === 'railyard' && sim.boss?.spline) {
    const b = sim.boss;
    if (sim.cinema) {
      // SPLINE's cinematic: it draws its infinity over the city, out from the roundhouse's open end and back
      [0.3, 2.4, 4.7].forEach((at, i) => {
        if (b.t >= at && !said.has(`scine${i}`)) {
          said.add(`scine${i}`);
          dialogue.radio([RAILYARD.intro[i]], true);
          sound.play('whoosh', { volume: 0.6, rate: 0.7 + i * 0.25 });
        }
      });
      if (b.t >= SPLINE.introTime - 0.4 && !said.has('scineMusic')) {
        said.add('scineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('scine0') && !said.has('scineEnd')) {
      said.add('scineEnd');
      dialogue.radio(RAILYARD.plan, true);
      hud.note('GET ON', "run off the end, onto a rail", 3, '#6fe8ff');
    }
  }
  if (chapter === 'vantage' && sim.boss?.penrose) {
    const b = sim.boss;
    if (sim.cinema) {
      // VANTAGE's cinematic: it builds itself, turning, a line to each bar
      [0.5, 2.0, 3.5].forEach((at, i) => {
        if (b.t >= at && !said.has(`vcine${i}`)) {
          said.add(`vcine${i}`);
          dialogue.radio([VANTAGE.intro[i]], true);
          sound.play('select', { volume: 0.6, rate: 0.6 + i * 0.2 });
        }
      });
      if (b.t >= PENROSE.introTime - 0.4 && !said.has('vcineMusic')) {
        said.add('vcineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('vcine0') && !said.has('vcineEnd')) {
      said.add('vcineEnd');
      dialogue.radio(VANTAGE.plan, true);
    }
    if (b.penrose!.act === 3 && b.mode !== 'dying' && b.mode !== 'dead' && !said.has('vhalf')) {
      said.add('vhalf');
      dialogue.radio(VANTAGE.half, true);
    }
    if (b.penrose!.marks.length && !said.has('vstrike')) {
      said.add('vstrike');
      dialogue.radio(VANTAGE.strike, true);
    }
  }
  if (chapter === 'walker' && sim.boss?.scale) {
    const b = sim.boss;
    if (sim.cinema) {
      // SCALE's cinematic: it grows itself up out of the paving, a line to each size
      [0.6, 2.4, 4.5].forEach((at, i) => {
        if (b.t >= at && !said.has(`scine${i}`)) {
          said.add(`scine${i}`);
          dialogue.radio([WALKER.intro[i]], true);
          shake = Math.max(shake, 0.12 + i * 0.1);
          sound.play('whoosh', { volume: 0.6, rate: 0.8 - i * 0.15 });
        }
      });
      if (b.t >= SCALE.introTime - 0.4 && !said.has('scineMusic')) {
        said.add('scineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('scine0') && !said.has('scineEnd')) {
      said.add('scineEnd');
      dialogue.radio(WALKER.plan, true);
      said.add('scalePlan');
    }
  }
  if (chapter === 'depthworks' && sim.boss?.depth) {
    const b = sim.boss;
    if (sim.cinema) {
      // DEPTH's cinematic: a line to each beat; the music once it's sorted you
      const c = DEPTH.cine;
      [0.6, c.eyeAt + 0.3, c.sortAt + 0.4].forEach((at, i) => {
        if (b.t >= at && !said.has(`dcine${i}`)) {
          said.add(`dcine${i}`);
          dialogue.radio([DEPTHWORKS.intro[i]], true);
        }
      });
      if (b.t >= c.sortAt && !said.has('dcineMusic')) {
        said.add('dcineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('dcine0') && !said.has('dcineEnd')) {
      said.add('dcineEnd');
      dialogue.radio(DEPTHWORKS.plan, true);
    }
  }
  if (chapter === 'mission8' && sim.boss?.mesh) {
    const b = sim.boss;
    if (sim.cinema) {
      // MESH's cinematic: a line to each beat; the music as it's whole
      const c = MESH.cine;
      [0.3, c.rise + 0.4, c.shapes + 1.2, c.talk].forEach((at, i) => {
        if (b.t >= at && !said.has(`mcine${i}`)) {
          said.add(`mcine${i}`);
          dialogue.radio([MISSION8.intro[i]], true);
        }
      });
      if (b.t >= c.talk && !said.has('mcineWhole')) {
        said.add('mcineWhole');
        sound.music(bossTheme());
      }
    } else if (said.has('mcine0') && !said.has('mcineEnd')) {
      said.add('mcineEnd');
      dialogue.radio(MISSION8.plan, true);
    }
  }
  if (chapter === 'mission7') {
    const b = sim.boss;
    if (b?.clip && sim.cinema) {
      // CLIP's cinematic: a line to each beat
      const C = CLIP.cine;
      [C.build[1] + 0.3, C.splitAt + 0.3, C.mergeAt + 0.3].forEach((at, i) => {
        if (b.t >= at && !said.has(`ccine${i}`)) {
          said.add(`ccine${i}`);
          dialogue.radio([MISSION7.intro[i]], true);
        }
      });
    } else if (said.has('ccine0') && !said.has('ccineEnd')) {
      said.add('ccineEnd');
      dialogue.radio(MISSION7.plan, true);
    }
    // The Clip Dash leaves a trail
    if (playing && sim.clipDash.t > 0) particles.burst({ x: sim.player.pos.x, y: sim.player.pos.y + 0.9, z: sim.player.pos.z }, ['#40ffd0', '#ff40c0'], 2, 1, 0.05, 0.25, 0);
  }
  if (chapter === 'mission5' && sim.boss?.fog) {
    // FOG's cinematic: its lines, one to a beat; the music comes in as it sinks, and Rivet points at the lanterns
    const b = sim.boss;
    if (sim.cinema) {
      [0.6, 3.0, FOG.cine.riseAt + 0.8, FOG.cine.riseAt + 2.4].forEach((at, i) => {
        if (b.t >= at && !said.has(`gcine${i}`)) {
          said.add(`gcine${i}`);
          dialogue.radio([MISSION5.intro[i]], true);
        }
      });
      if (b.t >= FOG.cine.sinkAt && !said.has('gcineSink')) {
        said.add('gcineSink');
        sound.music(bossTheme());
      }
    } else if (said.has('gcine0') && !said.has('gcineEnd')) {
      said.add('gcineEnd');
      dialogue.radio(MISSION5.relight, true);
    }
  }
  if (chapter === 'mission4') {
    const b = sim.boss;
    if (b?.ray && sim.cinema) {
      // RAY's cinematic: a line as it opens, as it comes in, as its line finds you
      const C = RAY.cine;
      [C.open[0] + 0.3, C.over[0] + 0.4, C.find[1] + 0.1].forEach((at, i) => {
        if (b.t >= at && !said.has(`ycine${i}`)) {
          said.add(`ycine${i}`);
          dialogue.radio([MISSION4.intro[i]], true);
        }
      });
      if (b.t >= C.fire && !said.has('ycineMusic')) {
        said.add('ycineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('ycine0') && !said.has('ycineEnd')) {
      said.add('ycineEnd');
      dialogue.radio(MISSION4.plan, true);
    }
  }
  if (chapter === 'mission2') {
    const b = sim.boss;
    if (b?.edge && sim.cinema) {
      // EDGE's cinematic: up on the roof, a line; one as he draws; he salutes
      const C = EDGE.cine;
      [0.6, C.draw[0], C.salute + 0.3].forEach((at, i) => {
        if (b.t >= at && !said.has(`ecine${i}`)) {
          said.add(`ecine${i}`);
          dialogue.radio([MISSION2.intro[i]], true);
        }
      });
      if (b.t >= 0.1 && !said.has('ecineCreak')) {
        said.add('ecineCreak');
        sound.play('wind', { volume: 0.6, rate: 0.6 });
      }
      if (b.t >= C.leap[0] && !said.has('ecineLeap')) {
        said.add('ecineLeap');
        sound.play('whoosh', { volume: 0.9, rate: 0.6 });
      }
      if (b.t >= C.draw[0] + 0.6 && !said.has('ecineDraw')) {
        // The blade, down out of the air: a sliver of the world's edge
        said.add('ecineDraw');
        particles.burst({ x: b.pos.x, y: b.pos.y + 3.2, z: b.pos.z }, ['#ff5a6a', '#ffffff', '#40ffd0'], 30, 4, 0.06, 0.6, -2);
        sound.play('glitch', { volume: 0.9, rate: 0.7 });
        sound.synth('clang', { volume: 0.7 });
      }
      if (b.t >= C.salute && !said.has('ecineMusic')) {
        said.add('ecineMusic');
        sound.music(bossTheme());
      }
    } else if (said.has('ecine0') && !said.has('ecineEnd')) {
      said.add('ecineEnd');
      dialogue.radio(MISSION2.plan, true);
    }
  }
  updateLead(sim.time);
  storyMeshes.update({ time: sim.time, dt: playing ? dt : 0, player: sim.player.pos, watch: sim.watch, notesTaken: sim.notesTaken, faceHim: !!fit || !!repair, speaking: dialogue.speaking });
  if (chapter === 'homecoming' && hauler === 'coming' && storyMeshes.haulerMoving) {
    // Its engines: a low roar, and the air shaking as it comes down
    engine -= dt;
    if (engine <= 0) {
      engine = 0.7;
      shake = Math.max(shake, 0.08);
      sound.play('wind', { volume: 0.8, rate: 0.45 });
      sound.play('whoosh', { volume: 0.35, rate: 0.35 });
    }
    // Its jets kick up the dust as it comes down low
    const high = storyMeshes.haulerAt(haulerBelly);
    if (high !== null && high < 9) {
      dustWait -= dt;
      if (dustWait <= 0) {
        dustWait = 0.06;
        const r = 2 + Math.random() * 5, a = Math.random() * Math.PI * 2;
        particles.burst({ x: haulerBelly.x + Math.cos(a) * r, y: 0.2, z: haulerBelly.z + Math.sin(a) * r }, ['#8a7a6a', '#a89888', '#6a5a50', '#7fe8ff'], 6, 4 + (9 - high), 0.18, 0.9, -1);
      }
    }
  }
  if (chapter === 'homecoming' && hauler === 'coming' && !storyMeshes.haulerMoving) {
    // Set down, the engines cut: its ramp is there to walk up
    hauler = 'here';
    sim.restoreGroup(RAMP_GROUP);
    sim.fired.delete('board');
    shake = Math.max(shake, 0.4);
    // A ring of dust out from under it as it sets down
    if (storyMeshes.haulerAt(haulerBelly) !== null)
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2;
        particles.burst({ x: haulerBelly.x + Math.cos(a) * 6.5, y: 0.3, z: haulerBelly.z + Math.sin(a) * 6.5 }, ['#8a7a6a', '#a89888', '#6a5a50'], 5, 6, 0.25, 1.3, -0.5);
      }
    sound.play('land', { volume: 1, rate: 0.5 });
    sound.play('door', { volume: 0.8 });
    dialogue.radio(HOMECOMING.ramp);
  }
  const walkerUse = input.useAvailable ? sim.walkerUse : null;
  const toyUse = input.useAvailable ? sim.illusionUse : null;
  hud.setUse(useKey(), toyUse ? { grab: 'PICK IT UP', drop: 'PUT IT THERE', tooBig: 'TOO BIG FROM HERE', pick: 'PICK IT UP', dash: 'THROW IT DOWN' }[toyUse] : walkerUse ? (walkerUse === 'grab' ? 'GRAB' : 'THROW') : input.useAvailable && sim.useTarget ? (sim.useTarget === 'wall' && trophiesToHang(save).length ? 'HANG IT UP' : USE_LABELS[sim.useTarget] ?? 'USE') : null);
  goalMesh?.update(sim.time);
  scenery?.update(sim.time, camera.position);
  followSun(camera.position);
  underwater(inWater(camera.position.x, camera.position.y, camera.position.z, sim.water), dt);

  // World first, then the arm on a cleared depth buffer so it never sinks into walls.
  if (warming > 0 && --warming === 0) post.warm(scene, camera, !settings.bloom && !settings.outlines && settings.colours === 'off');
  stills?.update();
  viewportMeshes?.renderViews(renderer, scene, camera, sim.viewports);
  drawFrame(
    () => {
      renderer.clear();
      camera.layers.set(0);
      renderer.render(scene, camera);
    },
    // (Only if there's an arm to see; and everything's where it was a moment ago)
    arm.shown ? () => {
      camera.layers.set(VIEW_LAYER);
      scene.matrixWorldAutoUpdate = false;
      renderer.render(scene, camera);
      scene.matrixWorldAutoUpdate = true;
    } : undefined,
  );
  theEnd?.shoot(renderer.domElement);

  stills?.rest();
  if (between) {
    Object.assign(here, real);
    sim.player.yaw += back.yaw;
    sim.player.pitch += back.pitch;
  }
}
requestAnimationFrame(frame);
