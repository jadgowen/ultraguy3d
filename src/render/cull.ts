// CULL, drawn: the camera's own view, given a body. A frustum of white lines, its wide end toward you and
// dark inside, a lens at its narrow end that glows as it winds up, thin lines down to the floor. Glimpsed
// at the edge of your view it's faint and jittery; doing something, it's solid; caught, its faces fill in
// grey and flicker (it's being seen); beaten, they fill in warm, all of it, and stay.
// Also: its shine on the polished floor (always there, even when it isn't), and Pip, over your shoulder,
// pointing its light at it.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { CULL, cullCommitted, cullShown } from '../game/cull';

const WARM = new THREE.Color('#ffd8a0');
const BLACK = new THREE.Color('#06060a');
const GREY = new THREE.Color('#8a8a96');

export class CullMesh {
  private readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly lineMat = new THREE.LineBasicMaterial({ color: '#f4f4ff', transparent: true });
  private readonly faceMat = new THREE.MeshStandardMaterial({ color: '#06060a', emissive: '#000000', roughness: 0.6, transparent: true, side: THREE.DoubleSide });
  private readonly lensMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true });
  private readonly lens: THREE.Mesh;
  private readonly light = new THREE.PointLight('#ffffff', 0, 12);
  private readonly shine: THREE.Group;
  /** Its reflection in the polished floor: dark, where the floor's light. */
  private readonly shineMat = new THREE.MeshBasicMaterial({ color: '#0c0c14', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });

  constructor(scene: THREE.Object3D) {
    // The frustum: a four-sided cone, cut off, lying along the way it looks (its wide end at -Z, toward you)
    const len = 2.4;
    const geo = new THREE.CylinderGeometry(0.35, 1.35, len, 4, 1, true);
    geo.rotateY(Math.PI / 4);
    geo.rotateX(-Math.PI / 2); // the wide end (bottom) toward -Z
    const faces = new THREE.Mesh(geo, this.faceMat);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.35, 1.35, len, 4, 1, false).rotateY(Math.PI / 4).rotateX(-Math.PI / 2)), this.lineMat);
    // Lines from the lens out past the open end: the view, reaching
    const reach: number[] = [];
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) reach.push(x * 0.25, y * 0.25, len / 2, x * 1.6, y * 1.6, -len / 2 - 0.8);
    const rays = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(reach, 3)), this.lineMat);
    this.lens = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 10), this.lensMat);
    this.lens.position.z = len / 2 + 0.1;
    const frustum = new THREE.Group();
    frustum.add(faces, edges, rays, this.lens);
    frustum.position.y = CULL.centreY;
    frustum.scale.setScalar(1.35); // it fills the view a little
    // Thin lines down to the floor: it stands on nothing much
    const legs: number[] = [];
    for (const [x, z] of [[-0.7, -0.6], [0.7, -0.6], [-0.4, 0.8], [0.4, 0.8]]) legs.push(x * 0.5, CULL.centreY - 0.5, z * 0.5, x, 0, z);
    const stands = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(legs, 3)), this.lineMat);
    this.body.add(frustum, stands);
    this.light.position.set(0, CULL.centreY, 0);
    this.root.add(this.body, this.light);
    this.root.visible = false;
    scene.add(this.root);

    // Its shine on the floor: a square outline and a dim fill, turning slowly
    this.shine = new THREE.Group();
    const square = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.5, 4, 1), this.shineMat);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(1.2, 4), this.shineMat);
    fill.scale.setScalar(0.98);
    this.shine.add(square, fill);
    this.shine.rotation.x = -Math.PI / 2;
    this.shine.visible = false;
    scene.add(this.shine);
  }

  sync(b: Boss | null, time: number): void {
    const c = b?.cull;
    if (!b || !c || b.mode === 'dormant' || b.mode === 'dead') {
      this.root.visible = this.shine.visible = false;
      return;
    }
    // Its shine, whenever it's anywhere at all
    this.shine.visible = b.fade > 0.02 || b.mode !== 'warpOut';
    this.shine.position.set(b.pos.x, b.pos.y + 0.03, b.pos.z);
    this.shine.rotation.z = time * 0.6;
    this.shineMat.opacity = 0.32 + 0.08 * Math.sin(time * 3) + b.charge * 0.25;

    const shown = cullShown(b) && b.fade > 0.01;
    this.root.visible = shown;
    if (!shown) {
      this.light.intensity = 0;
      return;
    }
    this.root.position.set(b.pos.x, b.pos.y, b.pos.z);
    this.root.rotation.y = b.yaw;
    const committed = cullCommitted(b);
    const dying = b.mode === 'dying';
    // Glimpsed: faint and jittery. Doing something (or beaten): there
    const glimpse = !committed && !dying && b.mode !== 'intro';
    const alpha = (glimpse ? 0.55 : 1) * b.fade;
    this.body.position.set(glimpse ? (Math.random() - 0.5) * 0.12 : 0, Math.sin(time * 2) * 0.08, 0);
    this.lineMat.opacity = alpha * (glimpse && Math.random() < 0.15 ? 0.2 : 1);
    this.faceMat.opacity = alpha * 0.92;
    // Its faces: dark; grey and flickering when caught (seen); warm when it's beaten, filling in
    if (dying) {
      const k = Math.min(1, b.t / (CULL.dyingTime * 0.7));
      this.faceMat.color.copy(BLACK).lerp(WARM, k);
      this.faceMat.emissive.copy(WARM).multiplyScalar(0.35 * k);
      this.lineMat.color.set('#ffffff').lerp(WARM, k);
    } else if (b.mode === 'dazed') {
      const on = Math.floor(time * 14) % 2 === 0;
      this.faceMat.color.copy(on ? GREY : BLACK);
      this.faceMat.emissive.set('#000000');
      this.lineMat.color.set('#ffffff');
    } else {
      this.faceMat.color.copy(BLACK);
      this.faceMat.emissive.set(b.flash > 0 ? '#ffffff' : '#000000');
      this.lineMat.color.set('#f4f4ff');
    }
    // The lens: white, going red as it winds up; it pulses fast before a strike
    const strike = b.mode === 'strike';
    this.lensMat.color.set('#ffffff').lerp(new THREE.Color('#ff2a3a'), b.charge);
    this.lensMat.opacity = alpha;
    const pulse = strike ? 1 + Math.sin(time * 40) * 0.2 : 1;
    this.lens.scale.setScalar((1 + b.charge * 0.8) * pulse);
    this.light.color.copy(this.lensMat.color);
    this.light.intensity = (2 + b.charge * 10) * alpha;
  }
}

/**
 * Pip, over your shoulder for the last mission, watching your back: its light points at CULL whenever it
 * can see it and you can't.
 */
export class PipBuddy {
  private readonly root = new THREE.Group();
  private readonly beam: THREE.Mesh;
  private readonly beamMat = new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly eye = new THREE.MeshBasicMaterial({ color: '#ff4a3a' });
  private readonly pos = new THREE.Vector3();
  private placed = false;

  constructor(scene: THREE.Object3D) {
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10), new THREE.MeshStandardMaterial({ color: '#e8eef4', roughness: 0.4, metalness: 0.3 }));
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 6), this.eye);
    eye.position.z = -0.14;
    const geo = new THREE.CylinderGeometry(0.01, 0.12, 1, 8, 1, true);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -0.5);
    this.beam = new THREE.Mesh(geo, this.beamMat);
    this.root.add(shell, eye, this.beam);
    this.root.visible = false;
    scene.add(this.root);
  }

  /**
   * `on`: Pip's with you. `feet`, `yaw`: where you are and look. `target`: CULL, if Pip's pointing at it
   * (null: it looks where you look, the other way: watching your back).
   */
  sync(on: boolean, feet: Vec3, yaw: number, target: Vec3 | null, time: number, dt: number): void {
    this.root.visible = on;
    if (!on) {
      this.placed = false;
      return;
    }
    // Over your left shoulder, a little behind, bobbing
    const want = new THREE.Vector3(feet.x - Math.cos(yaw) * 0.7 + Math.sin(yaw) * 0.5, feet.y + 2.1 + Math.sin(time * 2.4) * 0.08, feet.z + Math.sin(yaw) * 0.7 + Math.cos(yaw) * 0.5);
    if (!this.placed) this.pos.copy(want);
    this.pos.lerp(want, Math.min(1, dt * 8));
    this.placed = true;
    this.root.position.copy(this.pos);
    const look = target ? new THREE.Vector3(target.x, target.y, target.z) : new THREE.Vector3(this.pos.x + Math.sin(yaw) * 5, this.pos.y, this.pos.z + Math.cos(yaw) * 5);
    this.root.lookAt(look);
    this.root.rotateY(Math.PI); // its eye is at -Z
    this.beam.visible = !!target;
    if (target) {
      this.beam.scale.set(1, 1, this.pos.distanceTo(look));
      this.beamMat.opacity = 0.35 + Math.sin(time * 12) * 0.15;
    }
    this.eye.color.set(target ? (Math.floor(time * 8) % 2 ? '#ff4a3a' : '#ffffff') : '#ff4a3a');
  }
}
