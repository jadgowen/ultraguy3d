// Ultraguy 3D, Round 1: a room to run, jump and shoot in.
import * as THREE from 'three';
import { type Vec3, v3 } from './game/collision';
import { TEST_LEVEL } from './game/level';
import { EYE_HEIGHT, applyLook, createPlayer, lookDir, stepPlayer } from './game/player';
import { SHOT, type Shot, aimFromMuzzle, createShot, stepShot } from './game/shots';
import { createTarget, hitTarget, stepTarget } from './game/targets';
import { Hud, MAX_HP } from './hud';
import { type FrameInput, Input } from './input';
import { DroneMeshes, Particles, ShotMeshes } from './render/effects';
import { ArmCannon, VIEW_LAYER } from './render/viewmodel';
import { buildWorld } from './render/world';

const STEP = 1 / 120;
const MOUSE_SENSITIVITY = 0.0022;
const PIT_DAMAGE = 7;

const level = TEST_LEVEL;
const solids = level.blocks;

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
buildWorld(scene, level);

function resize(): void {
  const w = container.clientWidth, h = container.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// --- Game state ---
const player = createPlayer(level.spawn, level.spawnYaw);
const targets = level.targets.map((p, i) => createTarget(p, i * 1.3));
const shots: Shot[] = [];
let hp = MAX_HP;
let popped = 0;
let fireCooldown = 0;
let checkpoint: Vec3 = { ...level.spawn };
let time = 0;
let playing = false;

const input = new Input(renderer.domElement);
const hud = new Hud();
const arm = new ArmCannon(camera);
const shotMeshes = new ShotMeshes(scene);
const drones = new DroneMeshes(scene, targets.length);
const particles = new Particles(scene);

hud.setHealth(hp);
hud.setScore(popped);

// A click always starts play. Where the pointer can be locked the mouse looks around freely;
// where it can't (some embedded browsers), dragging looks instead.
function setPlaying(on: boolean): void {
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

// --- Helpers ---
const tmp = new THREE.Vector3();

function eyePos(): Vec3 {
  return { x: player.pos.x, y: player.pos.y + EYE_HEIGHT, z: player.pos.z };
}

function placeCamera(): void {
  const e = eyePos();
  camera.position.set(e.x, e.y, e.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  camera.updateMatrixWorld();
}

function respawn(at: Vec3): void {
  player.pos = { ...at };
  player.vel = v3();
  player.yaw = level.spawnYaw;
  player.pitch = 0;
}

function hurt(amount: number): void {
  hp = Math.max(0, hp - amount);
  hud.flashHurt();
  if (hp === 0) {
    hud.say('DOWN! TRY AGAIN');
    hp = MAX_HP;
    checkpoint = { ...level.spawn };
    respawn(checkpoint);
  }
  hud.setHealth(hp);
}

function fire(): void {
  if (fireCooldown > 0 || shots.length >= SHOT.maxOnScreen) return;
  placeCamera();
  const eye = eyePos();
  const m = arm.muzzleWorld(tmp);
  let muzzle: Vec3 = { x: m.x, y: m.y, z: m.z };
  // Hugging a wall? The muzzle may be inside it: fire from the eye instead.
  const look = lookDir(player.yaw, player.pitch);
  if (solids.some((s) => muzzle.x > s.min.x && muzzle.x < s.max.x && muzzle.y > s.min.y && muzzle.y < s.max.y && muzzle.z > s.min.z && muzzle.z < s.max.z)) {
    muzzle = eye;
  }
  shots.push(createShot(muzzle, aimFromMuzzle(eye, look, muzzle, solids, targets)));
  fireCooldown = SHOT.cooldown;
  arm.fire();
}

// --- Fixed-step simulation ---
// Presses are held until a step uses them: at high refresh rates some frames run no step.
let pendingJump = false;
let pendingFire = false;

function step(f: FrameInput): void {
  time += STEP;
  fireCooldown = Math.max(0, fireCooldown - STEP);

  const ev = stepPlayer(
    player,
    { moveX: f.moveX, moveZ: f.moveZ, jumpHeld: f.jumpHeld, jumpPressed: pendingJump },
    STEP,
    solids,
  );
  if (ev.landed && ev.landSpeed > 6) arm.land(ev.landSpeed);
  if (player.grounded && player.pos.z < -31) checkpoint = { x: 0, y: 0, z: -33 };

  if (player.pos.y < level.killY) {
    respawn(checkpoint);
    hurt(PIT_DAMAGE);
  }

  pendingJump = false;
  if (pendingFire) fire();
  pendingFire = false;

  for (let i = shots.length - 1; i >= 0; i--) {
    const hit = stepShot(shots[i], STEP, solids, targets);
    if (!hit) continue;
    shots.splice(i, 1);
    if (hit.kind === 'wall') particles.burst(hit.point, ['#fff7b0', '#ffd23f'], 5, 4, 0.05, 0.25, 6);
    if (hit.kind === 'target') {
      const t = targets[hit.index];
      const r = hitTarget(t, SHOT.damage);
      particles.burst(hit.point, ['#ffffff', '#fff7b0'], 6, 5, 0.06, 0.2, 4);
      if (r === 'destroyed') {
        popped++;
        hud.setScore(popped);
        particles.burst(t.pos, ['#e0503a', '#ffd23f', '#ffffff', '#1a2440'], 22, 9, 0.12, 0.7);
      }
    }
  }

  for (const t of targets) if (stepTarget(t, STEP, time)) particles.burst(t.pos, ['#9fd8ff', '#ffffff'], 10, 3, 0.06, 0.4, 0);
}

// --- Frame loop ---
let last = performance.now();
let acc = 0;

// Dev-only hook for poking at the game from the console or a test browser.
const debug = { input: null as Partial<FrameInput> | null };
if (import.meta.env.DEV) {
  Object.assign(window, {
    __ug: {
      player, targets, shots, debug,
      start: () => setPlaying(true),
      get hp() { return hp; },
      get popped() { return popped; },
    },
  });
}

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  hud.tick(dt);

  if (playing) {
    const f = { ...input.read(), ...(debug.input ?? {}) };
    applyLook(player, f.lookX, f.lookY, MOUSE_SENSITIVITY);
    pendingJump ||= f.jumpPressed;
    pendingFire ||= f.firePressed;
    acc += dt;
    while (acc >= STEP) {
      step(f);
      acc -= STEP;
    }
    if (debug.input) debug.input = { ...debug.input, jumpPressed: false, firePressed: false };
  } else {
    input.read(); // drop anything typed while paused
    acc = 0;
  }

  placeCamera();
  arm.update(playing ? dt : 0, Math.hypot(player.vel.x, player.vel.z), player.grounded);
  particles.update(dt);
  shotMeshes.sync(shots);
  drones.sync(targets, camera.position, time);

  // World first, then the arm on a cleared depth buffer so it never sinks into walls.
  renderer.clear();
  camera.layers.set(0);
  renderer.render(scene, camera);
  renderer.clearDepth();
  camera.layers.set(VIEW_LAYER);
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
