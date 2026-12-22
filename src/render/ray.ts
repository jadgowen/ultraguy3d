// RAY, drawn: a great eye, floating. A ball of dark glass with a gold iris and a pupil that narrows as it finds you;
// two heavy brass lids that shut over it (shut, shots glance off); two gimbal rings turning round it, slow, then
// fast; and round its back a corona of petals, folded while it's calm, open like a sunflower when it's white hot.
// Its line, when it stares: thin and gold, following you; red and still when it's about to fire. Its arms of light,
// its reflections (the same eye, pale, see-through), its last sun. In the dark, the cone of light ahead of it
// (render/lighthouse.ts draws light, stopped by what's in its way). Also the Ray Line (your grapple: a yellow line
// from your hand to the anchor) and the anchors themselves (spinning rings of light).
import * as THREE from 'three';
import { type Finish, ball, ballPlate, chamfer, paint, parts, plate, rod, turned, wear } from './armour';
import type { Boss } from '../game/boss';
import type { Box, Vec3 } from '../game/collision';
import type { LinePull } from '../game/line';
import { RAY, rayCones } from '../game/ray';
import type { Sight } from '../game/watch';
import { LightCone } from './lightcone';
import { beat } from './calm';

const GOLD = '#ffcf3a';
const UP = new THREE.Vector3(0, 1, 0);
const PETALS = 12;

/** A unit cylinder along Y, to stretch between two points. */
export function shaft(colour: string, opacity: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
  );
  m.visible = false;
  return m;
}

export function stretch(m: THREE.Mesh, a: Vec3, b: Vec3, r: number): void {
  const d = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
  const len = d.length();
  if (len < 1e-4) {
    m.visible = false;
    return;
  }
  m.visible = true;
  m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  m.scale.set(r, len, r);
}

/** The reticle: a ring with four ticks pointing in. */
function reticleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(64, 64, 50, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 8;
  for (const [x0, y0, x1, y1] of [[64, 4, 64, 34], [64, 94, 64, 124], [4, 64, 34, 64], [94, 64, 124, 64]]) {
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
  return new THREE.CanvasTexture(c);
}

/** The Ray Line's cord: how thick it's drawn taut (m), how much thicker it shoots out, how fast (s) it settles,
 *  and how much it thrums while it pulls. */
export const LINE_CORD = { width: 0.035, shot: 0.05, settle: 0.15, thrum: 0.006 };
/** The cord's radius `since` s after it fired (thrumming, at `time`, while it pulls). */
export function cordWidth(since: number, pulling: boolean, time: number): number {
  return LINE_CORD.width + LINE_CORD.shot * Math.max(0, 1 - since / LINE_CORD.settle) + (pulling ? LINE_CORD.thrum * Math.sin(time * 60) : 0);
}

/** An eye's parts, to move: which way it looks is -z. */
export interface EyeParts {
  root: THREE.Group;
  lids: [THREE.Object3D, THREE.Object3D];
  iris: THREE.MeshStandardMaterial;
  pupil: THREE.Mesh;
  rings: [THREE.Object3D, THREE.Object3D];
  petals: THREE.Object3D[];
  petalMat: THREE.MeshStandardMaterial;
}
/** Builds one, its ball `r` across from the middle. `ghost`: a reflection (all of it pale and see-through). */
export function buildEye(r: number, ghost = false): EyeParts {
  const root = new THREE.Group();
  const see = ghost ? { transparent: true, opacity: 0.38, depthWrite: false } : {};
  const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: ghost ? '#c8d8ff' : color, ...o, ...see });
  const brass = ghost ? std('') : paint('#a87f2e', { metal: 0.85, rough: 0.65, worn: 0.35, bump: 0.6 }), dark = std('#14131c', { metalness: 0.4, roughness: 0.12 }), sand = ghost ? std('') : paint('#c9b48c', { metal: 0.3, rough: 0.7, worn: 0.7 });
  const steel = ghost ? brass : paint('#6d727a', { metal: 0.85, rough: 0.65, worn: 0.5 });
  // (every part of it a metre across, and it's `r`: a reflection has nothing on it but its one pale finish)
  const make = (p: THREE.Object3D, key: string, f: Parameters<typeof parts>[1], more: Finish = {}): THREE.Object3D => {
    const g = new THREE.Group(), mats: Finish = { brass, sand, steel, dark, ...more };
    if (ghost) for (const k of ['chrome', 'frame', 'rubber', 'glass']) mats[k] = brass;
    for (const m of Object.values(wear(g, parts(key, f, 0.6), mats))) m.castShadow = !ghost;
    g.scale.setScalar(r);
    p.add(g);
    return g;
  };
  const put = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = !ghost;
    p.add(o);
    return o;
  };
  put(root, new THREE.SphereGeometry(r * 0.9, 40, 28), dark);
  // The iris: a shallow cap on its front, spokes in it, a bright rim; the pupil, black, in the middle
  const iris = std(GOLD, { emissive: ghost ? '#a8c0ff' : GOLD, emissiveIntensity: 1.2, roughness: 0.25 });
  put(root, new THREE.SphereGeometry(r * 0.915, 40, 10, 0, Math.PI * 2, 0, 0.62).rotateX(-Math.PI / 2), iris);
  make(root, 'rayIris', (f) => {
    const q = 0.915 * Math.sin(0.62), z = 0.915 * Math.cos(0.62);
    f.put('brass', turned([[q - 0.02, z - 0.04], [q + 0.1, z - 0.08], [q + 0.11, z - 0.02], [q + 0.03, z + 0.05], [q - 0.01, z + 0.05]], 56), 0, 0, 0, -Math.PI / 2);
    // (two rows of slats out from the pupil, and a ring of teeth round them)
    for (let i = 0; i < 36; i++) f.at(0, 0, 0, () => f.put(i % 3 ? 'brass' : 'steel', new THREE.BoxGeometry(0.014, i % 3 ? 0.2 : 0.27, 0.016), 0, 0.37, -0.862, 0.4).put('steel', chamfer(0.035, 0.05, 0.03, 0.006), 0, q + 0.05, -z + 0.0), 0, 0, (i / 36) * Math.PI * 2);
    f.put('steel', turned([[0.245, 0.9], [0.27, 0.905], [0.265, 0.925], [0.25, 0.925]], 40), 0, 0, 0, -Math.PI / 2);
  });
  const pupil = put(root, new THREE.SphereGeometry(r * 0.935, 28, 6, 0, Math.PI * 2, 0, 0.26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#05040a', ...see }));
  // Lids: half a shell each, hinged across the middle, a thick lip where they meet
  const lid = (up: 1 | -1): THREE.Object3D => {
    const h = new THREE.Group();
    make(h, 'rayLid', (f) => {
      // Half a shell: a lining, eight long plates over it from front to back, brass between, a heavy lip, a brow
      f.put('dark', new THREE.SphereGeometry(0.985, 36, 14, 0, Math.PI, 0, Math.PI).rotateX(-Math.PI / 2));
      for (let i = 0; i < 9; i++) { const a = (i / 9) * 360; f.put('sand', ballPlate(1.0, 1.0, 1.0, a - 18.6, a + 18.6, 5, 46, 0.045, 0.016, 7, 7)).put('sand', ballPlate(1.0, 1.0, 1.0, a - 18.6, a + 18.6, 48, 74, 0.045, 0.016, 6, 5)); }
      f.put('brass', turned([[0, 1.0], [0.27, 0.955], [0.29, 0.98], [0.2, 1.04], [0.12, 1.05], [0.1, 1.11], [0, 1.12]].reverse() as [number, number][], 28));
      f.put('brass', turned([[0.96, 0.0], [1.06, 0.0], [1.08, 0.03], [1.05, 0.075], [0.97, 0.075]], 64));
      for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; f.put('steel', chamfer(0.05, 0.05, 0.06, 0.01), Math.sin(a) * 1.075, 0.035, -Math.cos(a) * 1.075, 0, -a, 0); }
      f.put('brass', plate([[-0.5, 0], [0.5, 0], [0.36, 0.1], [0.12, 0.17], [-0.12, 0.17], [-0.36, 0.1]], 0.12, 0.03), 0, 0.06, -1.03, -0.12);
    });
    if (up < 0) h.children[0].rotation.z = Math.PI;
    root.add(h);
    return h;
  };
  const lids: [THREE.Object3D, THREE.Object3D] = [lid(1), lid(-1)];
  // Hinges either side
  make(root, 'rayHinge', (f) => f.twice(() => { f.put('brass', turned([[0, -0.12], [0.2, -0.12], [0.23, -0.08], [0.23, 0.04], [0.17, 0.08], [0.15, 0.14], [0, 0.14]], 28), 1.08, 0, 0, 0, 0, -Math.PI / 2).put('steel', rod(0.08, 0.36, 16), 1.12, 0, 0, 0, 0, Math.PI / 2); f.round(1, () => { for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; f.put('chrome', rod(0.018, 0.04, 6), 1.17, Math.cos(a) * 0.19, Math.sin(a) * 0.19, 0, 0, Math.PI / 2); } }); }));
  // The gimbal: two rings, studs round them
  const ring = (R: number, w: number): THREE.Object3D => {
    const g = new THREE.Group();
    const q = R / r, k = w / r;
    make(g, `rayRing${q.toFixed(2)}`, (f) => {
      f.put('brass', turned([[q - k, -k * 0.9], [q + k * 0.6, -k * 1.3], [q + k, -k * 0.9], [q + k * 0.6, 0], [q + k, k * 0.9], [q + k * 0.6, k * 1.3], [q - k, k * 0.9]], 96), 0, 0, 0, Math.PI / 2);
      for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; f.put('steel', new THREE.BoxGeometry(0.012, 0.03, k * 1.6), Math.cos(a) * (q - k), Math.sin(a) * (q - k), 0, 0, 0, a); }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; f.at(Math.cos(a) * q, Math.sin(a) * q, 0, () => f.put(i % 3 ? 'sand' : 'lit', chamfer(k * 2.6, k * 2.8, k * 3.4, k * 0.5)).put('chrome', ball(k * 0.5, 8), k * 1.4, 0, 0), 0, 0, a); }
    }, { lit: iris });
    root.add(g);
    return g;
  };
  const rings: [THREE.Object3D, THREE.Object3D] = [ring(r * 1.3, r * 0.05), ring(r * 1.5, r * 0.04)];
  // The corona
  const petalMat = ghost ? std('', { side: THREE.DoubleSide }) : paint('#cfb878', { metal: 0.85, rough: 0.5, worn: 0.3, bump: 0.6, emissive: GOLD, emissiveIntensity: 0 });
  const petals: THREE.Object3D[] = [];
  for (let i = 0; i < PETALS; i++) {
    const g = new THREE.Group(), h = new THREE.Group();
    g.rotation.z = (i / PETALS) * Math.PI * 2;
    h.position.set(0, r * 0.75, r * 0.62);
    make(h, 'rayPetal', (f) => {
      // A long leaf of mirror, two plates and a spine, on a knuckle
      f.put('leaf', plate([[-0.14, 0.05], [0, 0.0], [0, 1.12], [-0.13, 0.82], [-0.2, 0.5]], 0.03, 0.012), -0.012, 0, 0, 0, 0.12, 0).put('leaf', plate([[0.14, 0.05], [0.2, 0.5], [0.13, 0.82], [0, 1.12], [0, 0.0]], 0.03, 0.012), 0.012, 0, 0, 0, -0.12, 0);
      f.put('brass', chamfer(0.04, 0.95, 0.05, 0.012, { tx: 0.4 }), 0, 0.5, 0.01).put('steel', rod(0.05, 0.3, 14), 0, 0, 0, 0, 0, Math.PI / 2).put('brass', chamfer(0.24, 0.1, 0.09, 0.02), 0, 0.08, 0);
    }, { leaf: petalMat });
    g.add(h);
    root.add(g);
    petals.push(h);
  }
  return { root, lids, iris, pupil, rings, petals, petalMat };
}
/** Moves one: its lids `open` 0..1, its pupil (1: wide), its petals out 0..1, its rings turned. */
export function moveEye(e: EyeParts, open: number, pupil: number, petals: number, turn: number): void {
  e.lids[0].rotation.x = open * 1.05;
  e.lids[1].rotation.x = -open * 1.05;
  e.pupil.scale.set(pupil, pupil, 1);
  for (const p of e.petals) p.rotation.x = 1.35 - petals * 1.5;
  e.rings[0].rotation.set(turn, turn * 0.6, 0);
  e.rings[1].rotation.set(turn * 0.45 + 1.1, 0, turn * 0.7);
}

/** Its colour, by act (white hot, at the end). */
const ACT = ['#ffcf3a', '#ffcf3a', '#fff2d0'];

export class RayMesh {
  private readonly root = new THREE.Group();
  private readonly eye: EyeParts;
  private readonly ghosts: EyeParts[] = [];
  private readonly light = new THREE.PointLight(GOLD, 0, 22, 1.6);
  private readonly beam = shaft('#fff2b0', 0.3);
  private readonly beamCore = shaft('#ffffff', 0.9);
  private readonly flash = shaft('#ffffff', 0.95);
  private readonly cord = shaft(GOLD, 0.9);
  private readonly arms: [THREE.Mesh, THREE.Mesh, THREE.Mesh][] = [];
  private readonly reticle: THREE.Mesh;
  private readonly reticleMat: THREE.MeshBasicMaterial;
  private readonly halo: THREE.Mesh;
  private readonly haloMat: THREE.MeshBasicMaterial;
  private readonly sun = new THREE.Group();
  private readonly cones: LightCone[] = [];
  private snipeFrom: Vec3 | null = null;
  private snipeTo: Vec3 | null = null;
  private flashT = 99;
  private lineTo: Vec3 | null = null;
  private lineT = 0;
  private turn = 0;
  private open = 1;
  private petals = 0;
  private pupil = 1;

  /** `lit`: this is its fight (its light, its reflections and all). */
  constructor(scene: THREE.Object3D, lit = false) {
    this.eye = buildEye(RAY.radius);
    moveEye(this.eye, 0.9, 1, 0.55, 0.5);
    this.root.add(this.eye.root);
    this.root.visible = false;
    this.reticleMat = new THREE.MeshBasicMaterial({ map: reticleTexture(), color: '#ff4a2a', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    this.reticle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.reticleMat);
    this.reticle.visible = false;
    this.reticle.renderOrder = 6;
    this.haloMat = new THREE.MeshBasicMaterial({ map: haloTexture(), color: GOLD, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.haloMat);
    this.halo.visible = false;
    scene.add(this.root, this.beam, this.beamCore, this.flash, this.cord, this.reticle, this.halo);
    if (!lit) return;
    scene.add(this.light);
    for (let i = 0; i < RAY.hunt.copies; i++) {
      const g = buildEye(RAY.radius, true);
      g.root.visible = false;
      scene.add(g.root);
      this.ghosts.push(g);
    }
    for (let i = 0; i <= RAY.hunt.copies; i++) this.cones.push(new LightCone(scene));
    for (let i = 0; i < 3; i++) {
      const a: [THREE.Mesh, THREE.Mesh, THREE.Mesh] = [shaft('#ff8a3a', 0.28), shaft('#ffe0a0', 0.85), shaft('#ffb040', 0.35)];
      scene.add(...a);
      this.arms.push(a);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(RAY.last.radius * 0.7, 24, 18), new THREE.MeshBasicMaterial({ color: '#fffbe8', fog: false }));
    for (const [k, o] of [[1.25, 0.4], [1.8, 0.18]]) this.sun.add(new THREE.Mesh(new THREE.SphereGeometry(RAY.last.radius * k, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })));
    this.sun.add(core);
    this.sun.visible = false;
    scene.add(this.sun);
  }

  /** It fired: a flash along the line. */
  snipe(from: Vec3, to: Vec3): void {
    this.snipeFrom = { ...from };
    this.snipeTo = { ...to };
    this.flashT = 0;
  }
  /** The Ray Line went out to here (null: let go). */
  line(_from: Vec3 | null, to: Vec3 | null): void {
    this.lineTo = to ? { ...to } : null;
    this.lineT = 0;
  }

  sync(b: Boss | null, time: number, pull: LinePull | null, eye: Vec3, from: Vec3 | null = null, camera?: THREE.Camera, room?: { sight(a: Vec3, b: Vec3): Sight; solids: readonly Box[] }): void {
    const dt = 1 / 60;
    // The Ray Line: from just under your eye (or, in third person, his knuckles) to the anchor (while it
    // pulls), or a quick flick out and back (a yank)
    this.lineT += dt;
    const to = pull?.to ?? (this.lineTo && this.lineT < 0.18 ? this.lineTo : null);
    // It goes out thick and settles to a taut cord (thrumming a little while it pulls)
    const thick = cordWidth(this.lineT, !!pull, time);
    if (to) stretch(this.cord, from ?? { x: eye.x, y: eye.y - 0.35, z: eye.z }, to, thick);
    else this.cord.visible = false;
    this.flashT += dt;
    if (this.snipeFrom && this.snipeTo && this.flashT < 0.25) stretch(this.flash, this.snipeFrom, this.snipeTo, 0.16 * (1 - this.flashT / 0.25) + 0.02);
    else this.flash.visible = false;

    const r = b?.ray;
    const on = !!b && !!r && b.mode !== 'dead' && b.mode !== 'dormant' && !(b.mode === 'intro' && b.introFill === 0);
    this.root.visible = this.halo.visible = on;
    this.beam.visible = this.beamCore.visible = this.reticle.visible = this.sun.visible = false;
    for (const a of this.arms) for (const m of a) m.visible = false;
    if (!on) {
      for (const g of this.ghosts) g.root.visible = false;
      for (const c of this.cones) c.hide();
      this.light.intensity = 0;
      return;
    }
    const down = b.mode === 'dazed', hot = r.act === 3 ? 1 : 0, dying = b.mode === 'dying' ? Math.min(1, b.t / RAY.dyingTime) : 0;
    this.open += (r.lid * (down ? 0.75 + Math.sin(time * 9) * 0.12 : 1) - this.open) * 0.35;
    const wide = b.mode === 'arms' || b.mode === 'suns' || b.mode === 'flash' || b.mode === 'last' || (b.mode === 'phase' && b.t > 1);
    this.petals += ((down ? 0.25 : wide ? 1 : 0.35 + hot * 0.45) - this.petals) * 0.08;
    const tight = b.mode === 'gaze' ? (r.stage === 'aim' ? 0.45 : 0.75) : down ? 1.35 : 1;
    this.pupil += (tight - this.pupil) * 0.2;
    this.turn += dt * (down ? 0.2 : b.mode === 'arms' ? 4 : 0.7 + r.act * 0.5 + (wide ? 2 : 0)) * (1 + dying * 8);
    moveEye(this.eye, this.open, this.pupil, this.petals, this.turn);
    const e = this.eye.root, shake = down ? 0.05 : dying > 0 ? 0.12 : b.flash > 0 ? 0.06 : 0;
    this.root.position.set(b.pos.x + (Math.random() - 0.5) * shake, b.pos.y + (Math.random() - 0.5) * shake, b.pos.z + (Math.random() - 0.5) * shake);
    this.root.scale.setScalar(Math.max(0.01, b.fade) * (1 - (dying > 0.85 ? (dying - 0.85) / 0.15 : 0)));
    e.rotation.set(r.pitch, b.yaw, down ? Math.sin(time * 3) * 0.25 : 0, 'YXZ');
    const col = new THREE.Color(ACT[r.act - 1]);
    if (b.mode === 'gaze' && r.stage === 'aim') col.set('#ff3a1a');
    this.eye.iris.color.copy(col);
    this.eye.iris.emissive.copy(col);
    this.eye.iris.emissiveIntensity = (b.flash > 0 ? 4 : 1 + hot) * (down ? 0.4 + 0.3 * Math.abs(Math.sin(time * 14)) : 1) + dying * 5;
    this.eye.petalMat.emissiveIntensity = this.petals * (0.3 + hot * 0.7) + dying * 3;
    // Its glow, and the light it throws
    let glow = 0.35 + this.open * 0.5 + hot * 0.4;
    if (b.mode === 'flash') { const w = RAY.flash.warn[r.act - 1]; glow = 0.4 + (b.t / w) * 3; }
    if (b.mode === 'phase' && r.act !== 2) glow = 1.5;
    if (r.dark && b.mode !== 'flash') glow *= 0.5;
    this.halo.position.copy(this.root.position);
    this.halo.scale.setScalar((5 + glow * 3) * b.fade);
    if (camera) this.halo.quaternion.copy(camera.quaternion);
    this.haloMat.color.copy(col);
    this.haloMat.opacity = Math.min(0.9, 0.18 + glow * 0.16) * b.fade;
    this.light.position.copy(this.root.position);
    this.light.color.copy(col);
    this.light.intensity = glow * 26 * b.fade;

    // Its line
    if ((b.mode === 'gaze' && r.stage !== 'again') || (b.mode === 'intro' && r.cinematic && b.t > RAY.cine.find[0] && b.t < RAY.cine.fire)) {
      const aim = r.stage === 'aim' || (b.mode === 'intro' && b.t > RAY.cine.find[1]);
      const f = { x: -Math.sin(b.yaw) * RAY.radius, z: -Math.cos(b.yaw) * RAY.radius }, start = { x: b.pos.x + f.x, y: b.pos.y, z: b.pos.z + f.z };
      const d = Math.hypot(r.gaze.x - start.x, r.gaze.y - start.y, r.gaze.z - start.z) || 1;
      // On past where it lands, to whatever stops it (short of your own eye, or it'd fill your view)
      const g = { x: start.x + ((r.gaze.x - start.x) / d) * (d + 30), y: start.y + ((r.gaze.y - start.y) / d) * (d + 30), z: start.z + ((r.gaze.z - start.z) / d) * (d + 30) };
      const s = room?.sight(start, g);
      const near = Math.hypot(r.gaze.x - eye.x, r.gaze.y - eye.y, r.gaze.z - eye.z) < 1.4, q = Math.max(0.2, (d - 1.5) / d);
      const end = near ? { x: start.x + (r.gaze.x - start.x) * q, y: start.y + (r.gaze.y - start.y) * q, z: start.z + (r.gaze.z - start.z) * q } : s && !s.clear ? s.at : g;
      const strobe = beat(time, 30) % 2 === 0;
      (this.beam.material as THREE.MeshBasicMaterial).color.set(aim ? '#ff3a1a' : '#ffcf3a');
      (this.beam.material as THREE.MeshBasicMaterial).opacity = aim ? 0.7 : 0.35;
      (this.beamCore.material as THREE.MeshBasicMaterial).color.set(aim && strobe ? '#ffffff' : aim ? '#ff8a6a' : '#fff2c0');
      stretch(this.beam, start, end, aim ? 0.16 : 0.09);
      stretch(this.beamCore, start, end, aim ? 0.05 : 0.025);
      this.reticle.visible = true;
      this.reticle.position.set(r.gaze.x, r.gaze.y, r.gaze.z);
      if (camera) this.reticle.quaternion.copy(camera.quaternion);
      this.reticle.rotateZ(aim ? 0 : time * 2);
      this.reticle.scale.setScalar(aim ? 1 : 2.4 - Math.min(1, r.st / 1.2) * 1.2);
      this.reticleMat.color.set(aim && strobe ? '#ffffff' : aim ? '#ff3a1a' : '#ffcf3a');
      this.reticleMat.opacity = aim ? 1 : 0.55;
    }
    // Its arms: a floor-line under each, so you can see where it is; thin, till they're real
    r.arms.forEach((m, i) => {
      const a = this.arms[i];
      if (!a) return;
      const y = r.floorY + m.y, L = RAY.arms.length, dir = { x: Math.sin(m.a), z: Math.cos(m.a) };
      const p = { x: r.mid.x + dir.x * 0.6, y, z: r.mid.z + dir.z * 0.6 }, q = { x: r.mid.x + dir.x * L, y, z: r.mid.z + dir.z * L };
      const high = m.y > 1;
      (a[0].material as THREE.MeshBasicMaterial).color.set(high ? '#ff4a6a' : '#ff9a3a');
      (a[1].material as THREE.MeshBasicMaterial).color.set(high ? '#ffc8d8' : '#fff0c0');
      stretch(a[0], p, q, r.armsUp ? 0.05 : 0.26);
      stretch(a[1], p, q, r.armsUp ? 0.02 : 0.11);
      stretch(a[2], { ...p, y: r.floorY + 0.03 }, { ...q, y: r.floorY + 0.03 }, 0.05);
      (a[2].material as THREE.MeshBasicMaterial).opacity = r.armsUp ? 0.2 : 0.45;
    });
    // In the dark: the cones, its own and its reflections'
    const cones = rayCones(b);
    this.cones.forEach((c, i) => {
      if (cones[i] && room) c.set(cones[i], room.solids, r.seen > 0.05 ? new THREE.Color('#ffe0a0').lerp(new THREE.Color('#ff3a1a'), r.seen) : new THREE.Color(i ? '#8fb4ff' : '#ffe0a0'), i ? 0.75 : 1);
      else c.hide();
    });
    this.ghosts.forEach((g, i) => {
      const k = r.copies[i];
      g.root.visible = !!k?.alive && (b.mode === 'hunt' || b.mode === 'fade');
      if (!g.root.visible) return;
      g.root.position.set(k.pos.x, k.pos.y + Math.sin(time * 1.7 + i) * 0.12, k.pos.z);
      g.root.rotation.set(-0.15, k.yaw, 0, 'YXZ');
      g.root.scale.setScalar(b.mode === 'fade' ? b.fade : 1);
      moveEye(g, 0.9, 1, 0.35, time + i * 2);
    });
    if (r.sun) {
      this.sun.visible = true;
      this.sun.position.set(r.sun.pos.x, r.sun.pos.y, r.sun.pos.z);
      this.sun.scale.setScalar(Math.min(1, r.sun.t * 4 + 0.2) * (1 + Math.sin(time * 20) * 0.06));
    }
  }
}

/** A soft round glow. */
export function haloTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/**
 * The Ray Line's anchors (round 175: big, to be seen from far off): two rings of light crossing, turning, a
 * glowing core in them, a soft glow round the lot, breathing; its own light.
 */
export class AnchorMeshes {
  private readonly rings: { g: THREE.Group; inner: THREE.Mesh; glow: THREE.Mesh }[] = [];
  /** The lock (round 177): a reticle closing on the hook the Ray Line's locked onto, turned to face you. */
  private readonly lock: THREE.Mesh;
  private readonly lockMat: THREE.MeshBasicMaterial;
  private locked = -1;
  private lockedAt = 0;

  constructor(scene: THREE.Object3D, anchors: readonly Vec3[]) {
    const mat = new THREE.MeshBasicMaterial({ color: GOLD });
    const thin = new THREE.MeshBasicMaterial({ color: '#fff2b0' });
    const core = new THREE.MeshStandardMaterial({ color: '#fff2b0', emissive: GOLD, emissiveIntensity: 2 });
    const glowMat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
    const outer = new THREE.TorusGeometry(0.85, 0.1, 10, 36);
    const innerGeo = new THREE.TorusGeometry(0.6, 0.06, 8, 30);
    const coreGeo = new THREE.SphereGeometry(0.26, 14, 10);
    const glowGeo = new THREE.SphereGeometry(1.25, 18, 12);
    for (const a of anchors) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(outer, mat));
      const inner = new THREE.Mesh(innerGeo, thin);
      g.add(inner);
      g.add(new THREE.Mesh(coreGeo, core));
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.renderOrder = 4;
      g.add(glow);
      g.add(new THREE.PointLight(GOLD, 3, 9));
      g.position.set(a.x, a.y, a.z);
      scene.add(g);
      this.rings.push({ g, inner, glow });
    }
    this.lockMat = new THREE.MeshBasicMaterial({ map: reticleTexture(), color: '#fff0a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false });
    this.lock = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.lockMat);
    this.lock.visible = false;
    this.lock.renderOrder = 6;
    scene.add(this.lock);
  }

  /** `locked`: the hook the Ray Line would take now (-1: none); `eye`: where you're looking from. */
  sync(time: number, locked = -1, eye?: Vec3): void {
    if (locked !== this.locked) {
      this.locked = locked;
      this.lockedAt = time;
    }
    this.rings.forEach(({ g, inner, glow }, i) => {
      g.rotation.y = time * 1.5 + i;
      g.rotation.x = Math.sin(time + i) * 0.3;
      inner.rotation.x = Math.PI / 2 + time * 2.1;
      glow.scale.setScalar((1 + Math.sin(time * 3 + i) * 0.12) * (i === locked ? 1.45 : 1));
    });
    const r = this.rings[locked];
    this.lock.visible = !!r && !!eye;
    if (!r || !eye) return;
    // It snaps in from wide to tight as it locks, then turns slowly
    const k = Math.min(1, (time - this.lockedAt) / 0.18);
    this.lock.position.copy(r.g.position);
    this.lock.lookAt(eye.x, eye.y, eye.z);
    this.lock.rotateZ(time * 1.5);
    this.lock.scale.setScalar(4.2 - k * 1.6 + Math.sin(time * 9) * 0.08);
    this.lockMat.opacity = 0.55 + k * 0.45;
  }
}
