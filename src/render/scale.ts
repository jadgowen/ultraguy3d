// SCALE, drawn: a scale gizmo come to life. A pale cube with a single eye on its front, and three arms out of
// it like an editor's scale handles: red out to its right (X), green straight up (Y), blue out in front (Z),
// each ending in a solid cube of its colour, the handle. Everything about it is drawn at its size (1 small,
// SCALE.big at full height).
// Its tells:
//  - a slam: it rises, its arms drawing in, then drops; the ring of shock rolls out from it across the street
//    (a band of orange light along the ground, a wall of shimmer over it: hop it);
//  - a volley: the blue arm draws back, its handle glowing white, then it flings its cubes;
//  - a handle hit: it flashes white and shakes; broken, the arm snaps off to a stub, sparking;
//  - shrinking (open): its arms pull in, its cube's seams glow, its eye wide open and red;
//  - dashing: it leans into it, trails behind it.
// Also its cubes in flight: small at first, growing as they fly (that's what it does to things).
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { EnemyShot } from '../game/enemies';
import { AXES, type Axis, SCALE, scaleOpen } from '../game/scale';

const AXIS_COLOUR: Record<Axis, string> = { x: '#ff4040', y: '#40e060', z: '#4080ff' };
const PALE = '#e8ecf4';
const RING = '#ffa040';
const CUBES = 12;

const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);

/** Where each arm points in its own terms (z: out in front, which is -z). */
const DIR: Record<Axis, THREE.Vector3> = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, -1) };

interface Arm {
  pivot: THREE.Group;
  shaft: THREE.Mesh;
  handle: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  stub: THREE.Mesh;
  reach: number;
}

export class ScaleMesh {
  readonly root = new THREE.Group();
  /** At its size, turned to its yaw. */
  private readonly body = new THREE.Group();
  private readonly core: THREE.Mesh;
  private readonly coreMat = new THREE.MeshStandardMaterial({ color: PALE, roughness: 0.35, metalness: 0.2, emissive: '#ffffff', emissiveIntensity: 0 });
  private readonly seamMat = new THREE.MeshBasicMaterial({ color: '#ffa040', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly eyeMat = new THREE.MeshBasicMaterial({ color: '#202838' });
  private readonly pupilMat = new THREE.MeshBasicMaterial({ color: '#ffe8a0' });
  private readonly pupil: THREE.Mesh;
  private readonly arms = {} as Record<Axis, Arm>;
  private readonly light = new THREE.PointLight('#ffb070', 0, 30, 1.6);
  private readonly rings: THREE.Group[] = [];
  private readonly ringMat = new THREE.MeshBasicMaterial({ color: RING, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly wallMat = new THREE.MeshBasicMaterial({ color: '#ffd8a0', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly cubes: THREE.Mesh[] = [];
  private readonly world = new THREE.Group();
  private shake = 0;
  private spark = 0;

  constructor(scene: THREE.Object3D) {
    scene.add(this.root, this.world);
    this.root.visible = false;
    this.root.add(this.body, this.light);
    // The cube: bevelled with a glowing seam round each edge when it's open
    this.core = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), this.coreMat);
    this.core.castShadow = true;
    this.body.add(this.core);
    const seams = new THREE.Mesh(new THREE.BoxGeometry(2.06, 2.06, 2.06), this.seamMat);
    this.body.add(seams);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.02, 2.02, 2.02)), new THREE.LineBasicMaterial({ color: '#8890a0' }));
    this.body.add(edge);
    // Its eye: a dark square on the front, a bright pupil that tracks
    const eye = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.8), this.eyeMat);
    eye.position.set(0, 0.15, -1.015);
    eye.rotation.y = Math.PI;
    this.body.add(eye);
    this.pupil = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), this.pupilMat);
    this.pupil.position.set(0, 0.15, -1.03);
    this.pupil.rotation.y = Math.PI;
    this.body.add(this.pupil);
    // Three arms and their handles
    for (const a of AXES) {
      const pivot = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: AXIS_COLOUR[a], roughness: 0.4, metalness: 0.3, emissive: AXIS_COLOUR[a], emissiveIntensity: 0.35 });
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, SCALE.arm, 10), mat);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(SCALE.handle * 2, SCALE.handle * 2, SCALE.handle * 2), mat);
      handle.castShadow = true;
      const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.12, 0.6, 8), new THREE.MeshStandardMaterial({ color: '#505868', roughness: 0.7 }));
      // Lay each along its axis from the cube's face
      const d = DIR[a];
      const reach = SCALE.core + SCALE.arm;
      shaft.position.copy(d).multiplyScalar(SCALE.core + SCALE.arm / 2);
      stub.position.copy(d).multiplyScalar(SCALE.core + 0.3);
      handle.position.copy(d).multiplyScalar(reach);
      if (a === 'x') {
        shaft.rotation.z = Math.PI / 2;
        stub.rotation.z = -Math.PI / 2;
      }
      if (a === 'z') {
        shaft.rotation.x = Math.PI / 2;
        stub.rotation.x = -Math.PI / 2;
      }
      stub.visible = false;
      pivot.add(shaft, handle, stub);
      this.body.add(pivot);
      this.arms[a] = { pivot, shaft, handle, mat, stub, reach };
    }
    // Its rings (a few at once)
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const band = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 64), this.ringMat);
      band.rotation.x = -Math.PI / 2;
      band.position.y = 0.06;
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true), this.wallMat);
      wall.position.y = 0.5;
      g.add(band, wall);
      g.visible = false;
      this.world.add(g);
      this.rings.push(g);
    }
    // Its cubes in flight
    const cubeGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < CUBES; i++) {
      const m = new THREE.Mesh(cubeGeo, new THREE.MeshStandardMaterial({ color: AXIS_COLOUR[AXES[i % 3]], roughness: 0.4, emissive: AXIS_COLOUR[AXES[i % 3]], emissiveIntensity: 0.4 }));
      m.visible = false;
      m.castShadow = true;
      this.world.add(m);
      this.cubes.push(m);
    }
  }

  /** A handle broke: a jolt. */
  jolt(): void {
    this.shake = 0.5;
    this.spark = 1;
  }

  sync(b: Boss | null, time: number, dt: number, shots: readonly EnemyShot[]): void {
    const s = b?.scale;
    // Cubes in flight (they grow as they go)
    const mine = s ? shots.filter((k) => k.look === 'block') : [];
    this.cubes.forEach((m, i) => {
      const k = mine[i];
      m.visible = !!k;
      if (!k) return;
      const age = Math.max(0, 1 - k.life / 2.4);
      m.position.set(k.pos.x, k.pos.y, k.pos.z);
      m.scale.setScalar(0.5 + age * 1.6);
      m.rotation.set(time * 3 + i, time * 2.3 + i * 0.7, 0);
    });
    if (!b || !s || b.mode === 'dormant' || b.mode === 'dead') {
      this.root.visible = false;
      this.rings.forEach((r) => (r.visible = false));
      this.light.intensity = 0;
      return;
    }
    this.root.visible = true;
    this.shake = damp(this.shake, 0, 6, dt);
    this.spark = damp(this.spark, 0, 3, dt);
    const size = s.size;
    const jx = (Math.random() - 0.5) * this.shake * 0.3 * size, jz = (Math.random() - 0.5) * this.shake * 0.3 * size;
    this.root.position.set(b.pos.x + jx, b.pos.y + s.lift * 1.2 * size, b.pos.z + jz);
    this.root.rotation.y = b.yaw;
    this.body.position.y = SCALE.float * size;
    // Dashing: it leans in
    const lean = b.mode === 'dash' ? 0.35 : 0;
    this.body.rotation.x = damp(this.body.rotation.x, -lean, 10, dt);
    this.body.rotation.y = b.mode === 'dying' ? time * 6 : 0;
    this.body.scale.setScalar(size);
    // Arms: drawn in as it rises to slam, or shrinks; the blue one draws back for a volley
    const open = scaleOpen(b);
    const pull = Math.max(s.lift * 0.35, open ? 0.25 : 0);
    for (const a of AXES) {
      const arm = this.arms[a];
      const gone = s.handles[a] <= 0;
      arm.shaft.visible = arm.handle.visible = !gone;
      arm.stub.visible = gone;
      const back = a === 'z' ? s.wind * 0.6 : 0;
      arm.pivot.position.copy(DIR[a]).multiplyScalar(-(pull + back) * SCALE.arm * 0.5);
      const hot = a === 'z' ? s.wind : 0;
      arm.mat.emissiveIntensity = 0.35 + hot * 1.2 + (b.flash > 0 ? 1.5 : 0) + Math.sin(time * 5 + AXES.indexOf(a)) * 0.1;
    }
    // Its cube: white flash when hit; seams and eye blaze when it's open
    this.coreMat.emissiveIntensity = b.flash > 0 ? 0.9 : open ? 0.15 + 0.1 * Math.sin(time * 12) : 0;
    this.seamMat.opacity = open ? 0.35 + 0.25 * Math.sin(time * 10) : this.spark * 0.6;
    this.pupilMat.color.set(open ? '#ff4030' : '#ffe8a0');
    this.pupil.scale.setScalar(open ? 1.5 : 1);
    this.pupil.position.x = Math.sin(time * 0.9) * 0.18;
    this.light.position.set(0, SCALE.float * size, 0);
    this.light.intensity = open ? 6 : 2 + this.spark * 8;
    this.light.distance = 12 + size * 6;
    // Its rings: a band of light on the ground and a wall of shimmer, rolling out
    this.rings.forEach((g, i) => {
      const w = s.rings[i];
      g.visible = !!w;
      if (!w) return;
      g.position.set(w.centre.x, w.centre.y, w.centre.z);
      g.scale.set(w.r, 1.2, w.r);
      const fade = 1 - w.r / SCALE.slam.ringMax;
      (g.children[0] as THREE.Mesh).scale.setScalar(1);
      this.ringMat.opacity = 0.9 * fade;
      this.wallMat.opacity = 0.3 * fade;
    });
  }
}
