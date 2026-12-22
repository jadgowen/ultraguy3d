// The UltraGlider: what Rivet built out of the Hauler's spare parts to get you across the void. UltraGuy's
// colours: an orange fuselage with a gunmetal nose, a mint canopy with him in it (and Pip in the bubble
// behind, along for the ride), a broad delta wing with its tips bent down, a laser pod on each tip, one fin,
// and two engines that burn mint. Its air brakes stand up off the wing when you brake.
// It faces -z; about 5.6 m across and 5.4 m long.
import * as THREE from 'three';
import { chamfer, hose, paint, parts, plate, rod, turned, wear } from '../armour';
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
    const orange = paint(ORANGE, { metal: 0.25, rough: 0.75, worn: 0.45 }), light = paint(LIGHT, { metal: 0.3, rough: 0.7, worn: 0.4 }), metal = paint('#6d7384', { metal: 0.7, rough: 0.75, worn: 0.5 }), plum = paint(PLUM, { metal: 0.4, rough: 0.8, worn: 0.4 });
    const glass = new THREE.MeshStandardMaterial({ color: '#9ff8e0', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.45, emissive: '#1a6a5a', emissiveIntensity: 0.4 });
    this.nozzleMat = new THREE.MeshStandardMaterial({ color: '#1a2a28', emissive: MINT, emissiveIntensity: 1.6 });
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, to: THREE.Object3D = this.body): THREE.Mesh => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      to.add(mesh);
      return mesh;
    };

    // Its frame and its skin: a long keel, orange plate over gunmetal, a needle of a nose with an intake under it,
    // broad swept wings in panels with their tips bent down, a gun on each, two fat engines slung under the roots
    wear(this.body, parts('glider', (f) => {
      const F = Math.PI / 2;
      f.put('metal', chamfer(0.86, 0.72, 4.0, 0.16, { tz: 0.96 }), 0, -0.06, 0.4).put('metal', turned([[0, 0], [0.4, 0], [0.33, 0.7], [0.2, 1.3], [0.09, 1.75], [0.05, 2.3], [0, 2.3]], 18), 0, -0.02, -1.55, -F);
      f.put('plum', turned([[0.41, 0], [0.44, 0.04], [0.42, 0.22], [0.38, 0.24]], 20), 0, -0.02, -1.5, -F).put('dark', chamfer(0.5, 0.2, 0.7, 0.06), 0, -0.46, -0.95).put('orange', chamfer(0.66, 0.1, 1.1, 0.04), 0, -0.6, -0.7, 0.05);
      // (its back: a spine, panels falling away either side)
      f.put('plum', chamfer(0.22, 0.1, 1.5, 0.03), 0, 0.44, 1.55).put('dark', chamfer(0.3, 0.05, 1.0, 0.02), 0, 0.46, 1.5);
      f.twice(() => {
        f.put('orange', plate([[0.02, 1.9], [0.24, 1.7], [0.46, 0.4], [0.5, -2.3], [0.16, -2.4], [0.08, -0.2]], 0.1, 0.03), 0.0, 0.3, 0.05, -F, 0, -0.5).put('orange', chamfer(0.12, 0.42, 2.6, 0.04, { tz: 0.9 }), 0.46, -0.04, 0.7).put('light', chamfer(0.05, 0.1, 2.0, 0.02), 0.54, 0.04, 0.6);
        f.put('orange', plate([[0.02, 1.5], [0.2, 1.2], [0.36, 0], [0.02, 0]], 0.08, 0.025), 0, 0.2, -1.45, -F, 0, -0.42);
        // Wing: panels over a spar, a gap between each, an orange leading edge, flaps
        f.put('metal', plate([[0.35, 1.35], [2.95, -0.95], [2.95, -1.5], [0.35, -1.75]], 0.09, 0.03), 0, -0.06, 0, -F, 0, 0);
        for (const [a, b] of [[0.62, 1.3], [1.38, 2.05], [2.13, 2.78]]) { const y = (x: number) => 1.12 - (x - 0.35) * 0.885; f.put('light', plate([[a, y(a) - 0.16], [b, y(b) - 0.16], [b, -1.08], [a, -1.16]], 0.06, 0.02), 0, 0.02, 0, -F, 0, 0).put('dark', plate([[a, -1.2], [b, -1.12], [b, -1.42], [a, -1.56]], 0.07, 0.02), 0, -0.0, 0, -F, 0, 0); }
        f.put('orange', chamfer(0.2, 0.2, 3.5, 0.06), 1.66, -0.05, -0.24, 0, 0.847, 0).put('plum', plate([[1.0, 0.3], [1.22, 0.1], [1.22, -1.02], [1.0, -1.05]], 0.1, 0.02), 0, 0.02, 0, -F, 0, 0);
        for (let i = 0; i < 4; i++) f.put('steel', rod(0.022, 0.03, 6), 0.75 + i * 0.6, 0.06, 0.95 - i * 0.02);
        // Its tip, bent down, and its gun
        f.put('orange', plate([[-0.42, 0], [0.5, 0], [0.62, -1.0], [0.1, -1.02]], 0.08, 0.03), 2.98, 0.0, 1.2, 0, -F, 0.0).put('light', plate([[0.3, -0.7], [0.58, -0.7], [0.63, -1.06], [0.24, -1.08]], 0.1, 0.02), 2.98, 0, 1.2, 0, -F, 0);
        f.put('plum', turned([[0, -0.9], [0.12, -0.9], [0.19, -0.7], [0.2, 0.5], [0.13, 0.7], [0, 0.7]], 16), 2.95, 0.04, 0.55, -F).put('steel', turned([[0, 0], [0.09, 0], [0.09, 0.5], [0.06, 0.52], [0.06, 0.95], [0.1, 0.97], [0.1, 1.15], [0.05, 1.15], [0.04, 0.9], [0, 0.9]], 12), 2.95, 0.04, -0.12, -F).put('light', chamfer(0.44, 0.06, 0.5, 0.02), 2.95, 0.04, 0.5);
        // The engine: a cowl, a ring, a nozzle of petals, pipes into it
        f.put('metal', turned([[0, -0.95], [0.24, -0.95], [0.34, -0.7], [0.36, 0.5], [0.3, 0.86], [0, 0.86]], 22), 0.85, -0.24, 1.35, F).put('orange', turned([[0.35, -0.5], [0.41, -0.46], [0.42, 0.1], [0.36, 0.16]], 22), 0.85, -0.24, 1.35, F).put('dark', turned([[0.2, 0], [0.3, 0], [0.33, 0.05], [0.27, 0.34], [0.22, 0.34], [0.24, 0.06]], 18), 0.85, -0.24, 2.18, F);
        for (let i = 0; i < 10; i++) f.at(0.85, -0.24, 2.3, () => f.put('steel', chamfer(0.13, 0.03, 0.36, 0.01), 0, 0.31, 0, 0.14), 0, 0, (i * Math.PI) / 5);
        f.put('orange', chamfer(0.12, 0.34, 1.0, 0.04), 0.85, 0.1, 1.25).put('dark', hose([[0.5, -0.2, 0.4], [0.7, -0.44, 0.7], [0.85, -0.5, 1.2]], 0.035, 12)).put('dark', chamfer(0.36, 0.3, 0.1, 0.04), 0.85, -0.24, 0.42);
        // A small canted fin either side of the tail
        f.put('orange', plate([[-0.3, 0], [0.5, 0], [0.75, 0.75], [0.4, 0.8]], 0.06, 0.02), 0.42, 0.2, 1.75, 0, -F, -0.5);
      });
      // The big fin
      f.put('orange', plate([[-0.7, 0], [0.75, 0], [1.05, 1.2], [0.62, 1.25]], 0.1, 0.03), 0, 0.42, 1.35, 0, -F, 0).put('light', plate([[0.52, 1.0], [0.98, 1.0], [1.08, 1.32], [0.66, 1.34]], 0.13, 0.03), 0, 0.42, 1.35, 0, -F, 0).put('plum', plate([[0.55, 0.12], [0.76, 0.12], [0.98, 0.94], [0.78, 0.94]], 0.12, 0.02), 0, 0.42, 1.35, 0, -F, 0);
      f.put('metal', chamfer(0.7, 0.5, 0.3, 0.1), 0, -0.04, 2.45).put('steel', turned([[0.38, 0], [0.42, 0.02], [0.42, 0.06], [0.36, 0.08]], 24), 0, 0.42, 0.75).put('metal', chamfer(0.5, 0.12, 0.1, 0.03), 0, 0.42, 0.32);
    }, 1.1), { orange, light, metal, plum });
    add(new THREE.SphereGeometry(0.06, 10, 8), this.nozzleMat, 0, -0.02, -3.86); // (its nose light)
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

    for (const side of [1, -1]) {
      this.muzzles.push(add(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshBasicMaterial({ color: '#c8fff0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), side * 2.95, 0.04, -1.3));
      // An air brake, flat on the wing till you brake
      this.brakes.push(add(chamfer(0.7, 0.05, 0.4, 0.015).translate(0, 0, 0.2), light, side * 1.72, 0.1, 0.62));
      add(new THREE.CylinderGeometry(0.21, 0.21, 0.06, 16).rotateX(Math.PI / 2), this.nozzleMat, side * 0.85, -0.24, 2.24);
    }
    // Flames
    this.flameMat = new THREE.MeshBasicMaterial({ color: MINT, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const side of [1, -1]) {
      const f = add(new THREE.ConeGeometry(0.22, 1, 10).rotateX(Math.PI / 2).translate(0, 0, 0.5), this.flameMat, side * 0.85, -0.24, 2.36);
      this.flames.push(f);
    }
    this.body.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = false;
    });
  }

  /** Where its two engines' nozzles are, in the world (for the trails). */
  engines(left: THREE.Vector3, right: THREE.Vector3): void {
    this.root.updateMatrixWorld(true);
    this.body.localToWorld(left.set(-0.85, -0.24, 2.5));
    this.body.localToWorld(right.set(0.85, -0.24, 2.5));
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
