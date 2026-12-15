// The UltraGlider: what Rivet built out of the Hauler's spare parts to get you across the void. UltraGuy's
// colours: an orange fuselage with a gunmetal nose, a mint canopy with him in it (and Pip in the bubble
// behind, along for the ride), a broad delta wing with its tips bent down, a laser pod on each tip, one fin,
// and two engines that burn mint. Its air brakes stand up off the wing when you brake.
// It faces -z; about 5.6 m across and 5.4 m long.
import * as THREE from 'three';
import { pip, type PipRig } from '../characters';

const ORANGE = '#f28c28';
const LIGHT = '#ffc070';
const PLUM = '#2b2540';
const MINT = '#5ef0c8';

export interface GliderPose {
  pos: { x: number; y: number; z: number };
  /** Its heading (radians round y, 0 is -z), bank (round z) and pitch (round x). */
  yaw: number;
  bank: number;
  pitch: number;
  /** -1 braking, 0, 1 boosting. */
  thrust: number;
  /** Blinking after a hit. */
  shown: boolean;
  /** Seconds since it crashed (0 flying). */
  crashed: number;
  /** A laser out of which wingtip (1 right, -1 left) this frame, or 0. */
  fired: number;
}

export class GliderModel {
  readonly root = new THREE.Group();
  /** Banks and rolls inside the root (which only turns). */
  private readonly body = new THREE.Group();
  private readonly flames: THREE.Mesh[] = [];
  private readonly flameMat: THREE.MeshBasicMaterial;
  private readonly brakes: THREE.Mesh[] = [];
  private readonly muzzles: THREE.Mesh[] = [];
  private readonly nozzleMat: THREE.MeshStandardMaterial;
  private readonly pip: PipRig;
  private flick = [0, 0];
  private t = 0;

  constructor(parent: THREE.Object3D) {
    parent.add(this.root);
    this.root.add(this.body);
    const orange = new THREE.MeshStandardMaterial({ color: ORANGE, roughness: 0.45, metalness: 0.25, flatShading: true });
    const light = new THREE.MeshStandardMaterial({ color: LIGHT, roughness: 0.4, metalness: 0.3, flatShading: true });
    const metal = new THREE.MeshStandardMaterial({ color: '#7d8396', roughness: 0.35, metalness: 0.6, flatShading: true, side: THREE.DoubleSide });
    const plum = new THREE.MeshStandardMaterial({ color: PLUM, roughness: 0.6, flatShading: true });
    const glass = new THREE.MeshStandardMaterial({ color: '#9ff8e0', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.45, emissive: '#1a6a5a', emissiveIntensity: 0.4 });
    this.nozzleMat = new THREE.MeshStandardMaterial({ color: '#1a2a28', emissive: MINT, emissiveIntensity: 1.6 });
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, to: THREE.Object3D = this.body): THREE.Mesh => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      to.add(mesh);
      return mesh;
    };

    // The fuselage: a long eight-sided body, its nose a gunmetal cone
    add(new THREE.CylinderGeometry(0.42, 0.62, 3.4, 8).rotateX(Math.PI / 2), orange, 0, 0, 0.2);
    add(new THREE.ConeGeometry(0.42, 1.5, 8).rotateX(-Math.PI / 2), metal, 0, 0, -2.2);
    add(new THREE.SphereGeometry(0.1, 8, 6), this.nozzleMat, 0, 0, -2.95); // (its nose light)
    // A plum stripe down its back
    add(new THREE.BoxGeometry(0.24, 0.06, 3.0), plum, 0, 0.55, 0.3);
    // The canopy, and him in it
    add(new THREE.SphereGeometry(0.5, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.9, 0.8, 1.8), glass, 0, 0.35, -0.6);
    const head = add(new THREE.SphereGeometry(0.27, 12, 10), orange, 0, 0.55, -0.45);
    add(new THREE.BoxGeometry(0.4, 0.12, 0.1), new THREE.MeshStandardMaterial({ color: MINT, emissive: '#2aa088', emissiveIntensity: 1.2 }), 0, 0.02, -0.25, head);
    // Pip, in the bubble behind
    add(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 1), glass, 0, 0.4, 0.75);
    this.pip = pip();
    this.pip.root.scale.setScalar(0.55);
    this.pip.root.position.set(0, 0.45, 0.75);
    this.body.add(this.pip.root);

    // The wing: a broad delta, swept back, its tips bent down; an orange edge along the front
    const wing = new THREE.Shape();
    wing.moveTo(0, -1.3);
    wing.lineTo(2.4, 0.9);
    wing.lineTo(2.4, 1.55);
    wing.lineTo(0, 1.6);
    const wingGeo = new THREE.ExtrudeGeometry(wing, { depth: 0.1, bevelEnabled: false }).rotateX(Math.PI / 2);
    for (const side of [1, -1]) {
      add(wingGeo.clone().scale(side, 1, 1), metal, side * 0.45, -0.05, 0);
      // Leading edge
      const edge = add(new THREE.BoxGeometry(0.12, 0.13, 3.25), orange, side * 1.65, -0.02, -0.2);
      edge.rotation.y = side * 0.83;
      // Tips bent down, and the laser pods on them
      const tip = add(new THREE.BoxGeometry(0.08, 0.9, 0.75).translate(0, -0.45, 0), light, side * 2.85, 0, 1.22);
      tip.rotation.z = side * 0.35;
      add(new THREE.CylinderGeometry(0.14, 0.16, 1.6, 8).rotateX(Math.PI / 2), plum, side * 2.85, 0.02, 0.5);
      add(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6).rotateX(Math.PI / 2), metal, side * 2.85, 0.02, -0.55);
      this.muzzles.push(add(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#c8fff0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), side * 2.85, 0.02, -0.9));
      // An air brake, flat on the wing till you brake
      const brake = add(new THREE.BoxGeometry(0.8, 0.05, 0.45).translate(0, 0, 0.22), plum, side * 1.4, 0.06, 0.8);
      this.brakes.push(brake);
      // The engine, under the wing's root
      add(new THREE.CylinderGeometry(0.3, 0.34, 1.7, 10).rotateX(Math.PI / 2), metal, side * 0.85, -0.2, 1.4);
      add(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 10).rotateX(Math.PI / 2), this.nozzleMat, side * 0.85, -0.2, 2.27);
      add(new THREE.BoxGeometry(0.1, 0.42, 0.8), orange, side * 0.85, 0.12, 1.2); // its pylon
    }
    // One fin, swept, orange with a light tip
    const fin = new THREE.Shape();
    fin.moveTo(0, 0);
    fin.lineTo(1.3, 0);
    fin.lineTo(1.4, 1.1);
    fin.lineTo(1.0, 1.15);
    add(new THREE.ExtrudeGeometry(fin, { depth: 0.08, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.04, 0, 0), orange, 0, 0.35, 0.6);
    add(new THREE.BoxGeometry(0.1, 0.1, 0.45), light, 0, 1.47, 1.82);
    // Flames
    this.flameMat = new THREE.MeshBasicMaterial({ color: MINT, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const side of [1, -1]) {
      const f = add(new THREE.ConeGeometry(0.22, 1, 10).rotateX(Math.PI / 2).translate(0, 0, 0.5), this.flameMat, side * 0.85, -0.2, 2.3);
      this.flames.push(f);
    }
    this.body.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = false;
    });
  }

  /** Where its two engines' nozzles are, in the world (for the trails). */
  engines(left: THREE.Vector3, right: THREE.Vector3): void {
    this.root.updateMatrixWorld(true);
    this.body.localToWorld(left.set(-0.85, -0.2, 2.35));
    this.body.localToWorld(right.set(0.85, -0.2, 2.35));
  }

  update(dt: number, p: GliderPose): void {
    this.t += dt;
    this.root.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.root.rotation.set(0, p.yaw, 0);
    this.body.rotation.set(p.pitch, 0, p.bank, 'YXZ');
    // Crashed: tumbling, smoking down
    if (p.crashed > 0) {
      this.body.rotation.set(p.pitch - p.crashed * 1.2, p.crashed * 2, p.bank + p.crashed * 7, 'YXZ');
    }
    this.root.visible = p.shown;
    // The flames: long boosting, stubby braking, a flicker always
    const len = (p.crashed > 0 ? 0.2 : p.thrust > 0 ? 3.2 : p.thrust < 0 ? 0.5 : 1.4) * (0.85 + Math.random() * 0.3);
    for (const f of this.flames) f.scale.set(1, 1, f.scale.z + (len - f.scale.z) * Math.min(1, dt * 12));
    this.flameMat.color.set(p.thrust > 0 ? '#c8fff8' : MINT);
    this.nozzleMat.emissiveIntensity = p.thrust > 0 ? 3 : 1.6;
    for (const b of this.brakes) b.rotation.x += ((p.thrust < 0 ? -1.1 : 0) - b.rotation.x) * Math.min(1, dt * 10);
    // The muzzle flash, on the wingtip that fired
    if (p.fired) this.flick[p.fired > 0 ? 0 : 1] = 1;
    this.muzzles.forEach((m, i) => {
      this.flick[i] = Math.max(0, this.flick[i] - dt * 14);
      (m.material as THREE.MeshBasicMaterial).opacity = this.flick[i];
      m.scale.setScalar(0.6 + this.flick[i]);
    });
    // Pip looks about
    this.pip.body.rotation.y = Math.sin(this.t * 0.7) * 0.6;
    this.pip.body.position.y = Math.sin(this.t * 6) * 0.03;
  }
}
