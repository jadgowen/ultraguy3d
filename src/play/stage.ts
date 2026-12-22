// What it's all played on: the renderer and the camera, the scene, the sound, the HUD, him, and everything that's always
// about (sparks, shots, rings). Made once, as the page loads; what a level brings with it is in src/play/load.ts.
import * as THREE from 'three';
import { Sound } from '../audio';
import { Dialogue } from '../dialogue';
import { Portraits } from '../render/portraits';
import { TitleScene } from '../render/title';
import { Hud } from '../hud';
import { Feel } from '../feel';
import { type FrameInput, Input } from '../input';
import { Arcs } from '../render/arcs';
import { FlightHud } from '../flightHud';
import {
  ImpactFlashes, Particles, RingMeshes, bubbleBombs, rocketPellets, bubblePellets, enemyPellets, arrowPellets, glitchPellets, mistPellets,
  voidPellets, orbPellets, shardPellets,
} from '../render/effects';
import { BombMeshes } from '../render/enemyModels';
import { Debris } from '../render/debris';
import { Sharpness } from '../render/sharp';
import { Lamps, quickTree } from '../render/quick';
import { Cockpit, WalkerModel } from '../render/walker';
import { HeroModel } from '../render/hero';
import { ArmCannon } from '../render/viewmodel';
import { PostFx } from '../render/post';
import { SpeedLines } from '../render/speedLines';
import { BlastMeshes, ChargeSwirl, Ricochets } from '../render/blasts';
import { BeamIn } from '../render/beam';
import { type AbilityId } from '../game/abilities';
import { SlashArc } from '../render/edge';
import { SlashWaves } from '../render/slashWave';
import { AirBursts } from '../render/airBurst';
import { Finale } from '../render/finale';
import { keysFor, padKindOf, padName } from '../keys';
import { loadSave } from '../save';
import { helpHud } from '../render/colours';
import { loadSettings } from '../settings';
import { calm } from '../render/calm';

/** What the view and the clock are doing about it: a shake, a freeze, a kick of the field of view, a white-out. Anything may knock them. */
export const view = {
  shake: 0,
  hitStop: 0,
  dashKick: 0,
  /** RAY's flash, still in your eyes. */
  rayWhite: 0,
};

export const STEP = 1 / 120;
/**
 * Aiming (hold Tab, or the pad's LT): the view closes in (the field of view to `zoom` of itself; in third person
 * the camera in to `boom` of its distance, over the shoulder), turning slows to `turn`, and on a pad the aim
 * assist reaches `assist` times as far. `ease`: how fast it goes in and out (per second).
 */
export const AIM = { zoom: 0.72, boom: 0.5, turn: 0.55, assist: 1.6, ease: 12 } as const;
export const WEAK_HIT_STOP = 0.1; // a weakness hit freezes the action this long, like the 2D game

/** Phones and tablets (a finger, and no mouse): not supported. The title screen says so, and they get a lighter renderer. */
const touchDevice = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
export const settings = loadSettings();
export const save = loadSave();

// --- Three.js setup ---
const container = document.getElementById('game')!;
// (The canvas is smoothed only if the world's drawn straight to it: else that's paid for twice. Post does its own.)
export const renderer = new THREE.WebGLRenderer({ antialias: !settings.bloom && !settings.outlines && settings.colours === 'off' });
const FINE = Math.min(devicePixelRatio, touchDevice ? 1.5 : 2);
renderer.setPixelRatio(FINE);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false; // (once a frame: `frame` asks for them; not again for the arm, or each portal's view)
quickTree();
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = false;
renderer.localClippingEnabled = true; // the world's edge (Mission 7)
container.appendChild(renderer.domElement);

export const scene = new THREE.Scene();
new Lamps(scene);
export const camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.05, 500);
camera.rotation.order = 'YXZ';
scene.add(camera);

/** Bloom and outlines (src/render/post.ts), each switchable in OPTIONS. */
export const post = new PostFx(renderer);

/** Draws a frame through the post-processing. */
/** OPTIONS' comforts: what blinks, the HUD's colours, and its shakes. */
export function comfort(): void {
  calm.on = settings.calm;
  calm.shake = settings.shake / 10;
  document.body.classList.toggle('calm', settings.calm);
  document.body.classList.toggle('still', settings.shake === 0);
  helpHud(settings.colours);
}

comfort();
export const comforts = () => ({ help: settings.colours, dim: settings.calm });
export const drawFrame = (world: () => void, overlay?: () => void) => post.present(world, camera, { bloom: settings.bloom && !rowsNow, outlines: settings.outlines && !rowsNow, ...comforts() }, overlay);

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
export let rowsNow = 0;

/** And if it can't keep up, fewer pixels than it'd like (AUTO RESOLUTION). */
export const sharpness = new Sharpness();
export let partNow = 1;
export function setRows(rows: number, part = 1): void {
  if (rows === rowsNow && part === partNow) return;
  rowsNow = rows;
  partNow = part;
  renderer.setPixelRatio(rows ? Math.min(FINE, rows / Math.max(1, container.clientHeight)) : FINE * part);
  renderer.domElement.style.imageRendering = rows ? 'pixelated' : '';
  post.resize();
}

export const input = new Input(renderer.domElement, () => settings.keys, () => settings.pad);
export const hud = new Hud();
/** Hitmarkers, damage numbers, OVERDRIVE's meter and lock (src/feel.ts). */
export const feel = new Feel();
export const arm = new ArmCannon(camera); // first person
/** Streaks round the edge of the view at speed (src/render/speedLines.ts). */
export const speedLines = new SpeedLines(container);
export const hero = new HeroModel(scene); // third person
export const walkerModel = new WalkerModel(scene); // Rivet's walker (third person)
export const cockpit = new Cockpit(camera); // ...and its cockpit (first person)
export const slashArc = new SlashArc(scene); // the Edge Blade's cut, in either view
export const slashWaves = new SlashWaves(scene); // its third cut's wave of light, flying on
export const airBursts = new AirBursts(scene); // the double jump's ring of light, kicked off the air
/** The keys (or pad buttons) for each action slot, as you'd press them now. */
export function abilityKeys(): Partial<Record<AbilityId, string>> {
  if (input.padActive) {
    const kind = padKindOf(input.padDevice?.id);
    const pad = (a: 'fire' | 'blast' | 'blade' | 'line' | 'slide') => (settings.pad[a][0] ? padName(settings.pad[a][0], kind) : '');
    return { blaster: pad('fire'), blast: pad('blast'), blade: pad('blade'), line: pad('line'), dash: pad('slide'), rockets: pad('blade'), stomp: pad('line') };
  }
  const first = (k: string) => k.split(' / ')[0];
  return { blaster: 'LMB', blast: 'RMB', blade: first(keysFor(settings.keys, 'blade')), line: first(keysFor(settings.keys, 'line')), dash: first(keysFor(settings.keys, 'slide')), rockets: first(keysFor(settings.keys, 'blade')), stomp: first(keysFor(settings.keys, 'line')) };
}

// Shots, bubbles and sparks are shared by every stage.
export const shotMeshes = new BlastMeshes(scene);

/** Shots that hit a boss where they can't hurt it, glancing off. */
export const ricochets = new Ricochets(scene);

/** Beaming in at a mission's start: seconds into it, or null. */
export const beam = new BeamIn(scene);

/** The fitting: welding for this long, then it's on; then a moment to look at it. */
export const FIT_WELD = 0.9, FIT_SHOW = 2.4;

/** The charge's swirl in third person, at his cannon's mouth. */
export const heroSwirl = new ChargeSwirl(0.6, 0.08, 1.0);

scene.add(heroSwirl.root);
export const heroMuzzle = new THREE.Vector3();
export const enemyShotMeshes = enemyPellets(scene);
export const orbMeshes = orbPellets(scene);
export const bubbleMeshes = bubblePellets(scene);
/** The bosses' ends (src/render/finale.ts). */
export const finale = new Finale(scene);
export const shardMeshes = shardPellets(scene);
export const rocketMeshes = rocketPellets(scene); // Rivet's walker's rockets
export const mistMeshes = mistPellets(scene);
export const arrowMeshes = arrowPellets(scene);
export const glitchMeshes = glitchPellets(scene);
export const voidMeshes = voidPellets(scene);
export const droppedBombs = new BombMeshes(scene, 12);
export const bombMeshes = bubbleBombs(scene);
export const ringMeshes = new RingMeshes(scene);
export const particles = new Particles(scene);
export const debris = new Debris(scene);
export const impacts = new ImpactFlashes(scene);
/** Lightning: the walker's shell bursting arcs into what's round it. */
export const arcs = new Arcs(scene);
export const sound = new Sound();
export const dialogue = new Dialogue();
// Headshots on the dialogue cards: everyone's made ahead of time, on the title screen
export const portraits = new Portraits(renderer);

dialogue.faces = (who) => portraits.get(who);
portraits.warm();
/** What's behind the title screen. */
export const titleScene = new TitleScene();

sound.setVolumes(settings.music, settings.sfx);
document.body.classList.toggle('phone', touchDevice);
/** The muzzle you see: the arm's in first person, his in third. */
export const muzzleAt = new THREE.Vector3();

/** White (the fall) or black (the repair) over everything. */
export const veil = document.getElementById('veil')!;
export const flightHud = new FlightHud();
export const ZAP = ['#ffffff', '#fff27a', '#9fd8ff'];
export const WATER = ['#ffffff', '#bff0ff', '#5fd0f0'];
/** And the view, thrown wider by this many degrees as he goes, easing back. */
export const CLIP_DASH_FOV = 12;

/** The blade biting: a freeze this long (s), so a cut lands with weight. */
export const BLADE_HIT_STOP = 0.045;

// Dev-only hook for poking at the game from the console or a test browser.
export const debug = { input: null as Partial<FrameInput> | null };
