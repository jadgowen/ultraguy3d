// Ultraguy 3D: run, jump and shoot through the test level.
import * as THREE from 'three';
import { STAGE1 } from './levels/stage1';
import { applyLook } from './game/player';
import { CLEAR_TIME, DEATH_TIME, Sim } from './game/sim';
import { Hud } from './hud';
import { type FrameInput, Input } from './input';
import { EnemyMeshes, Particles, PickupMeshes, enemyPellets, playerPellets } from './render/effects';
import { ArmCannon, VIEW_LAYER } from './render/viewmodel';
import { DoorMeshes, GoalMesh, buildWorld } from './render/world';

const STEP = 1 / 120;
const MOUSE_SENSITIVITY = 0.0022;

const sim = new Sim(STAGE1);

// --- Three.js setup ---
const container = document.getElementById('game')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = false;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, 1, 0.05, 500);
camera.rotation.order = 'YXZ';
scene.add(camera);
const followSun = buildWorld(scene, sim.level);
const doorMeshes = new DoorMeshes(scene, sim.level.doors);
const goalMesh = sim.level.goal ? new GoalMesh(scene, sim.level.goal) : null;

function resize(): void {
  const w = container.clientWidth, h = container.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const input = new Input(renderer.domElement);
const hud = new Hud();
const arm = new ArmCannon(camera);
const shotMeshes = playerPellets(scene);
const enemyShotMeshes = enemyPellets(scene);
const enemyMeshes = new EnemyMeshes(scene);
const pickupMeshes = new PickupMeshes(scene);
const particles = new Particles(scene);
enemyMeshes.build(sim.enemies);

// A click always starts play. Where the pointer can be locked the mouse looks around freely;
// where it can't (some embedded browsers), dragging looks instead.
let playing = false;
let introduced = false;
function setPlaying(on: boolean): void {
  if (on && !introduced) {
    introduced = true;
    hud.say(sim.level.name, 2.2);
  }
  playing = on;
  input.active = on;
  hud.showOverlay(!on);
}
document.getElementById('overlay')!.addEventListener('click', () => {
  setPlaying(true);
  input.requestLock();
});
input.onLockChange = (locked) => {
  if (!locked) setPlaying(false); // Esc released the lock: pause
};
input.onPause = () => setPlaying(false);

// --- What the simulation reports, shown ---
const SPARK = ['#fff7b0', '#ffd23f'];
const PINK = ['#ffd0f0', '#ff3b9a'];

function present(): void {
  for (const ev of sim.drain()) {
    switch (ev.type) {
      case 'fire': arm.fire(); break;
      case 'land': if (ev.speed > 6) arm.land(ev.speed); break;
      case 'shotWall': particles.burst(ev.at, SPARK, 5, 4, 0.05, 0.25, 6); break;
      case 'enemyHit': particles.burst(ev.at, ['#ffffff', '#fff7b0'], 6, 5, 0.06, 0.2, 4); break;
      case 'enemyKilled':
        particles.burst(ev.at, ev.kind === 'drone' ? ['#e0503a', '#ffd23f', '#ffffff', '#1a2440'] : ['#4caf50', '#2e7d32', '#9aa3ad', '#ffffff'], 24, 9, 0.12, 0.7);
        break;
      case 'enemyFire': particles.burst(ev.at, PINK, 4, 2, 0.05, 0.2, 0); break;
      case 'enemyShotWall': particles.burst(ev.at, PINK, 5, 3, 0.05, 0.25, 6); break;
      case 'hurt': hud.flashHurt(); break;
      case 'pit': hud.say('FELL!', 1); break;
      case 'died':
        hud.say('DOWN!', DEATH_TIME);
        particles.burst(ev.at, ['#5fb4ff', '#2a6fdb', '#ffffff'], 40, 6, 0.15, 1.4, 0);
        break;
      case 'respawned':
        enemyMeshes.build(sim.enemies);
        hud.say('READY', 1.2);
        break;
      case 'pickup': particles.burst(ev.at, ev.big ? ['#ffd23f', '#ffffff'] : ['#ff3b3b', '#ffffff'], 10, 3, 0.05, 0.4, -2); break;
      case 'checkpoint': hud.say('CHECKPOINT', 1.2); break;
      case 'cleared': hud.say('ALL ENEMIES DOWN!', 3); break;
      case 'doorLocked': hud.say('SEALED IN', 1.5); break;
      case 'stageClear':
        hud.say('STAGE CLEAR!', CLEAR_TIME);
        if (sim.level.goal) particles.burst(sim.level.goal, ['#ffd23f', '#ffffff', '#fff3b0'], 60, 8, 0.12, 2, 2);
        break;
      case 'restarted': hud.say(sim.level.name, 2.2); break;
      case 'doorOpening':
      case 'doorClosing':
        break;
    }
  }
}

function placeCamera(): void {
  const eye = sim.eye();
  const p = sim.player;
  // Dying: sink to the floor and tip over.
  const t = sim.dying > 0 ? 1 - sim.dying / DEATH_TIME : 0;
  const sink = Math.min(1, t * 3);
  camera.position.set(eye.x, eye.y - sink * 1.15, eye.z);
  camera.rotation.set(p.pitch * (1 - sink), p.yaw, sink * 0.5);
  camera.updateMatrixWorld();
}

// --- Fixed-step simulation ---
// Presses are held until a step uses them: at high refresh rates some frames run no step.
let pendingJump = false;
let pendingFire = false;
let last = performance.now();
let acc = 0;

// Dev-only hook for poking at the game from the console or a test browser.
const debug = { input: null as Partial<FrameInput> | null };
if (import.meta.env.DEV) {
  Object.assign(window, { __ug: { sim, debug, start: () => setPlaying(true) } });
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  hud.tick(dt);

  if (playing) {
    const f = { ...input.read(), ...(debug.input ?? {}) };
    if (sim.dying === 0) applyLook(sim.player, f.lookX, f.lookY, MOUSE_SENSITIVITY);
    pendingJump ||= f.jumpPressed;
    pendingFire ||= f.firePressed;
    acc += dt;
    while (acc >= STEP) {
      sim.step({ moveX: f.moveX, moveZ: f.moveZ, jumpHeld: f.jumpHeld, jumpPressed: pendingJump, firePressed: pendingFire }, STEP);
      pendingJump = pendingFire = false;
      acc -= STEP;
    }
    if (debug.input) debug.input = { ...debug.input, jumpPressed: false, firePressed: false };
  } else {
    input.read(); // drop anything typed while paused
    acc = 0;
  }
  present();

  hud.setHealth(sim.hp);
  hud.setEnemies(sim.enemiesLeft, sim.enemies.length);
  placeCamera();
  const p = sim.player;
  arm.update(playing ? dt : 0, Math.hypot(p.vel.x, p.vel.z), p.grounded);
  // Blink while invulnerable after a hit, like the 2D game.
  arm.root.visible = sim.dying === 0 && (sim.invuln === 0 || Math.floor(sim.time * 15) % 2 === 0);
  particles.update(dt);
  shotMeshes.sync(sim.shots);
  enemyShotMeshes.sync(sim.enemyShots);
  enemyMeshes.sync(sim.enemies, camera.position, sim.time);
  pickupMeshes.sync(sim.pickups, sim.time);
  doorMeshes.sync(sim.doors);
  goalMesh?.update(sim.time);
  followSun(camera.position);

  // World first, then the arm on a cleared depth buffer so it never sinks into walls.
  renderer.clear();
  camera.layers.set(0);
  renderer.render(scene, camera);
  renderer.clearDepth();
  camera.layers.set(VIEW_LAYER);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
