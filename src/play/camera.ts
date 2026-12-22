// Where it's all seen from: over his shoulder, side on, down his sights, and the end of a cinematic back into any of them.
import * as THREE from 'three';
import { BOOM, firstHit, placeBoom } from '../game/camera';
import { rotatePoint } from '../game/turn';
import { EYE_HEIGHT, eyeHeight } from '../game/player';
import { DEATH_TIME } from '../game/sim';
import { RAY } from '../game/ray';
import { FOG } from '../game/fog';
import { NORMAL } from '../game/normal';
import { CLIP } from '../game/clip';
import { SIDE } from '../render/unfold';
import { UNFOLD } from '../game/unfold';
import { DEPTH } from '../game/depth';
import { MESH } from '../game/meshboss';
import { VOID } from '../game/cullArena';
import { FULL } from '../game/cullFull';
import { PENROSE } from '../game/penrose';
import { SCALE } from '../game/scale';
import { WALKER as WALKER_SPEC } from '../game/walker';
import { EDGE } from '../game/edge';
import { FACE } from '../game/face';
import { VERTEX } from '../game/vertex';
import { FINALE, HAND_BACK } from '../game/finale';
import { calm } from '../render/calm';
import { AIM, CLIP_DASH_FOV, FIT_WELD, camera, finale, settings, speedLines, view } from './stage';
import { cine, fit, setCine, sim } from './load';
import { playing } from './flow';
import { REPAIR, repair } from './bench';
import { cineShot, riseShot } from './shots';

/** Aim held this frame; and how far in it's gone (0..1). */
export let aimHeld = false;
export let aimK = 0;
const fitLook = new THREE.Vector3();
const cineLook = new THREE.Vector3();
/** The view's shake now, as far as OPTIONS lets it. */
const jolt = (k: number) => (view.shake > 0 ? view.shake * k * calm.shake : 0);

// The eye drops smoothly into a slide and back up, and the view widens a little for speed.
let eyeY: number = EYE_HEIGHT;
export let fov = settings.fov;

/** Third person: how far the camera ended up from his head (he's hidden when it's very close). */
export let boomDistance: number = BOOM.back;

export function setNear(n: number): void {
  if (Math.abs(camera.near - n) < 1e-4) return;
  camera.near = n;
  camera.updateProjectionMatrix();
}

const cineEnd = (): number => (sim.boss?.mode === 'transform' ? FULL.rise.time : sim.boss?.vertex ? VERTEX.cine.end : sim.boss?.face ? FACE.cine.end : sim.boss?.fog ? FOG.cine.end : sim.boss?.mesh ? MESH.cine.end : sim.boss?.clip ? CLIP.cine.end : sim.boss?.normal ? NORMAL.cine.end : sim.boss?.ray ? RAY.cine.end : sim.boss?.edge ? EDGE.cine.end : sim.boss?.depth ? DEPTH.cine.end : sim.boss?.scale ? SCALE.introTime : sim.boss?.penrose ? PENROSE.introTime : VOID.cine.end);
/** How far the camera's come in from the side of the page (0: side on; 1: your own view). */
export let sideK = 1;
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

export function placeCamera(dt: number): void {
  const p = sim.player;
  // CULL's cinematic: you stand and look where it says
  const film = sim.finale;
  if (sim.cinema || film) {
    const was = cine ?? setCine({ from: camera.position.clone(), yaw: p.yaw, pitch: p.pitch })!;
    p.yaw = was.yaw;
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
  view.dashKick = Math.max(0, view.dashKick - dt * CLIP_DASH_FOV * 2.5);
  const thrown = sim.springs?.ride;
  if (thrown && playing) {
    // Up in the air off a coil: the view stays thrown wide, the wind goes by
    view.dashKick = Math.max(view.dashKick, thrown.time > 2.4 ? 15 : 9);
    if (Math.floor(thrown.t * 5) !== Math.floor((thrown.t - dt) * 5)) speedLines.burst(0.6);
  }
  aimK += ((playing && aimHeld ? 1 : 0) - aimK) * Math.min(1, dt * AIM.ease);
  document.body.classList.toggle('aiming', aimK > 0.5);
  const targetFov = (p.slide > 0 ? settings.fov + 7 : settings.fov) * (1 - (1 - AIM.zoom) * aimK) + view.dashKick;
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
  } else if (cine) setCine(null);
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

// (Changed from elsewhere)
export function setAimHeld(to: typeof aimHeld): typeof aimHeld { return (aimHeld = to); }
