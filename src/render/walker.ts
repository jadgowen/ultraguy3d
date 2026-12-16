// Rivet's walker, drawn (src/game/walker.ts): two backward-kneed legs under a cockpit pod, built out of the
// Hauler's scrap in Rivet's orange with teal stripes; a glass front with UltraGuy in it; a twin gun pod
// under each side of the cockpit (an arm's cannon each), the cannon on its right shoulder, and a rocket pod on
// each shoulder. It walks (the legs swing and the pod bobs with its speed), hops (the legs tuck, thrusters
// under it flare; boosting, they roar), dashes (it leans into it, flames out of its back), dives (legs down
// straight under it), and stomps (a leg lifts and comes down). In first person, the cockpit's frame round the view: struts up its sides, the canopy's rim along
// the top, and the dash along the bottom with the cannon's and the stomp's lights.
import * as THREE from 'three';
import { WALKER, type WalkerState } from '../game/walker';

const ORANGE = '#f28c28';
const TEAL = '#2ab8b0';
const STEEL = '#4a5058';

const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);
const std = (color: string, roughness = 0.5, metalness = 0.3) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

interface Leg {
  hip: THREE.Group;
  knee: THREE.Group;
  ankle: THREE.Group;
}

export interface WalkerPose {
  pos: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
  speed: number;
  grounded: boolean;
  vy: number;
  state: WalkerState;
}

export class WalkerModel {
  readonly root = new THREE.Group();
  private readonly pod = new THREE.Group();
  private readonly legs: Leg[] = [];
  private readonly flames: THREE.Mesh[] = [];
  private readonly flameMat = new THREE.MeshBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly cannon = new THREE.Group();
  private readonly reloadMat = new THREE.MeshBasicMaterial({ color: '#40ff90' });
  private readonly tubeMat = new THREE.MeshBasicMaterial({ color: '#ffb040' });
  private readonly racks: THREE.Group[] = [];
  private readonly backFlames: THREE.Mesh[] = [];
  private readonly backMat = new THREE.MeshBasicMaterial({ color: '#ffb060', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  private boost = 0;
  private dash = 0;
  private dive = 0;
  private phase = 0;
  private stomp = 0;
  private hop = 0;

  constructor(scene: THREE.Object3D) {
    scene.add(this.root);
    this.root.visible = false;
    const orange = std(ORANGE, 0.45, 0.25), teal = std(TEAL, 0.4, 0.3), steel = std(STEEL, 0.5, 0.6), dark = std('#1e2228', 0.7, 0.4);
    const glass = new THREE.MeshStandardMaterial({ color: '#9fe8ff', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.35 });
    const box = (w: number, h: number, d: number, m: THREE.Material) => {
      const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      k.castShadow = true;
      return k;
    };
    // The pod (its middle at y 3.2 when standing)
    this.root.add(this.pod);
    this.pod.position.y = 3.15;
    const hull = box(2.1, 1.4, 2.0, orange);
    const belly = box(1.8, 0.4, 1.7, steel);
    belly.position.y = -0.85;
    const roof = box(1.9, 0.25, 1.6, orange);
    roof.position.set(0, 0.8, 0.15);
    const stripeL = box(0.08, 0.3, 2.02, teal);
    stripeL.position.set(-1.06, 0.2, 0);
    const stripeR = stripeL.clone();
    stripeR.position.x = 1.06;
    const canopy = box(1.6, 0.9, 0.08, glass);
    canopy.position.set(0, 0.2, -1.02);
    const rim = box(1.75, 0.12, 0.12, teal);
    rim.position.set(0, 0.7, -1.02);
    this.pod.add(hull, belly, roof, stripeL, stripeR, canopy, rim);
    // UltraGuy in the seat: his helmet and shoulders behind the glass
    const pilot = new THREE.Group();
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), std('#ffb050', 0.3, 0.2));
    helmet.position.y = 0.3;
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 8, Math.PI * 0.7, Math.PI * 0.6, Math.PI * 0.35, Math.PI * 0.3), new THREE.MeshBasicMaterial({ color: '#40e0ff' }));
    visor.position.y = 0.3;
    visor.rotation.y = Math.PI;
    const shoulders = box(0.7, 0.3, 0.35, std('#3a6ad0', 0.5, 0.2));
    pilot.add(helmet, visor, shoulders);
    pilot.position.set(0, 0, -0.45);
    this.pod.add(pilot);
    // Gun pods under each side, the cannon on the right shoulder
    for (const s of [-1, 1]) {
      const podGun = new THREE.Group();
      const mount = box(0.45, 0.45, 0.9, steel);
      podGun.add(mount);
      for (const k of [-0.1, 0.1]) {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 8), dark);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(k, 0, -0.8);
        podGun.add(barrel);
      }
      podGun.position.set(s * 1.2, -0.5, -0.4);
      this.pod.add(podGun);
    }
    const breech = box(0.6, 0.6, 1.1, steel);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 1.6, 12), dark);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = -1.2;
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.25, 12), teal);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.z = -2;
    const lamp = box(0.18, 0.08, 0.18, this.reloadMat);
    lamp.position.set(0, 0.34, 0.3);
    this.cannon.add(breech, barrel, muzzle, lamp);
    this.cannon.position.set(1.05, 0.9, 0.1);
    this.pod.add(this.cannon);
    // The rocket pods: a box on each shoulder, a grid of tubes in its face (the right one behind the cannon)
    const tube = new THREE.CylinderGeometry(0.09, 0.09, 0.1, 8);
    for (const s of [-1, 1]) {
      const rack = new THREE.Group();
      const shell = box(0.62, 0.5, 0.8, orange);
      const face = box(0.56, 0.44, 0.04, dark);
      face.position.z = -0.41;
      rack.add(shell, face);
      for (const [x, y] of [[-0.14, 0.1], [0.14, 0.1], [-0.14, -0.1], [0.14, -0.1]]) {
        const t = new THREE.Mesh(tube, this.tubeMat);
        t.rotation.x = Math.PI / 2;
        t.position.set(x, y, -0.43);
        rack.add(t);
      }
      const band = box(0.64, 0.08, 0.82, teal);
      band.position.y = 0.18;
      rack.add(band);
      rack.position.set(s * (s > 0 ? 1.1 : 0.85), 1.05 + (s > 0 ? 0.45 : 0), 0.35);
      this.racks.push(rack);
      this.pod.add(rack);
    }
    // Back thrusters (the dash): a nozzle each side of its back
    for (const s of [-1, 1]) {
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.3, 10), dark);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(s * 0.6, -0.1, 1.1);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.4, 10), this.backMat);
      flame.rotation.x = Math.PI / 2;
      flame.position.set(s * 0.6, -0.1, 1.85);
      this.pod.add(nozzle, flame);
      this.backFlames.push(flame);
    }
    // Thrusters under it
    for (const s of [-1, 1]) {
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.3, 10), dark);
      nozzle.position.set(s * 0.55, -1.15, 0.5);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.25, 1.1, 10), this.flameMat);
      flame.rotation.x = Math.PI;
      flame.position.set(s * 0.55, -1.85, 0.5);
      this.pod.add(nozzle, flame);
      this.flames.push(flame);
    }
    // The legs: hip, thigh down and forward, knee back (a bird's), shin down and back, a wide foot
    for (const s of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(s * 0.95, 2.3, 0);
      const thigh = box(0.4, 1.3, 0.5, orange);
      thigh.position.y = -0.65;
      const hipJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 12), steel);
      hipJoint.rotation.z = Math.PI / 2;
      hip.add(thigh, hipJoint);
      const knee = new THREE.Group();
      knee.position.y = -1.3;
      const kneeJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.46, 12), teal);
      kneeJoint.rotation.z = Math.PI / 2;
      const shin = box(0.32, 1.2, 0.4, steel);
      shin.position.y = -0.6;
      const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 8), std('#c8ccd4', 0.2, 0.9));
      piston.position.set(0, -0.5, 0.28);
      knee.add(kneeJoint, shin, piston);
      hip.add(knee);
      const ankle = new THREE.Group();
      ankle.position.y = -1.2;
      const foot = box(0.8, 0.22, 1.3, dark);
      foot.position.set(0, -0.11, -0.15);
      const toe = box(0.8, 0.15, 0.3, orange);
      toe.position.set(0, -0.08, -0.85);
      ankle.add(foot, toe);
      knee.add(ankle);
      this.root.add(hip);
      this.legs.push({ hip, knee, ankle });
    }
  }

  /** It stomped: a leg's lifted and slammed. */
  stomped(): void {
    this.stomp = 1;
  }

  update(dt: number, p: WalkerPose | null, shown: boolean): void {
    this.root.visible = shown && !!p;
    if (!p) return;
    this.root.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.root.rotation.y = p.yaw;
    const k = Math.min(1, p.speed / WALKER.runSpeed);
    if (p.grounded) this.phase += dt * (1.2 + p.speed * 0.9);
    this.stomp = Math.max(0, this.stomp - dt * 2.2);
    this.hop = damp(this.hop, p.grounded ? 0 : 1, 10, dt);
    this.boost = damp(this.boost, p.state.boosting ? 1 : 0, 14, dt);
    this.dash = damp(this.dash, p.state.dashing > 0 ? 1 : 0, 16, dt);
    this.dive = damp(this.dive, p.state.diving ? 1 : 0, 14, dt);
    // Legs: swing opposite each other; the knee bends back; tucked in the air
    this.legs.forEach((leg, i) => {
      const s = Math.sin(this.phase + i * Math.PI);
      let swing = s * 0.45 * k;
      let bend = 0.55 + Math.max(0, -Math.cos(this.phase + i * Math.PI)) * 0.5 * k;
      // The stomp: the right leg up, then down hard
      if (i === 1 && this.stomp > 0) {
        const t = 1 - this.stomp;
        const up = t < 0.55 ? Math.sin((t / 0.55) * Math.PI * 0.5) : Math.max(0, 1 - (t - 0.55) * 8);
        swing = -0.7 * up;
        bend = 0.55 + up * 0.9;
      }
      swing -= this.hop * 0.4 * (1 - this.dive);
      bend += this.hop * 0.5 * (1 - this.dive) - this.dive * 0.4; // (diving: legs straight down under it)
      swing += this.dash * 0.35; // (dashing: they trail)
      leg.hip.rotation.x = -0.35 + swing;
      leg.knee.rotation.x = bend;
      leg.ankle.rotation.x = -(leg.hip.rotation.x + leg.knee.rotation.x); // the foot stays flat
    });
    // The pod: bobs as it walks, leans into speed, pitches a little with the aim
    this.pod.position.y = 3.15 - Math.abs(Math.sin(this.phase)) * 0.12 * k - this.hop * 0.15;
    this.pod.rotation.x = damp(this.pod.rotation.x, -0.06 * k + p.pitch * 0.15 - this.dash * 0.18 + this.dive * 0.12, 6, dt);
    for (const r of this.racks) r.rotation.x = Math.max(0, p.pitch) * 0.6;
    this.cannon.rotation.x = p.pitch * 0.85;
    // Thrusters: flaring in the air
    this.flameMat.opacity = Math.max(this.hop * (1 - this.dive), this.boost) * (0.6 + Math.random() * 0.3);
    for (const f of this.flames) {
      f.scale.y = 0.6 + this.hop * (0.7 + Math.random() * 0.4) + this.boost * (1.6 + Math.random() * 0.8);
      f.scale.x = f.scale.z = 1 + this.boost * 0.5;
      f.position.y = -1.3 - 0.55 * f.scale.y;
    }
    this.backMat.opacity = this.dash * (0.7 + Math.random() * 0.3);
    for (const f of this.backFlames) {
      f.scale.y = 0.3 + this.dash * (1 + Math.random() * 0.5);
      f.position.z = 1.25 + 0.7 * f.scale.y;
    }
    // The rocket tubes: lit when loaded
    this.tubeMat.color.set(p.state.rockets > 0 ? '#5a3020' : '#ffb040');
    // The cannon's lamp: green loaded, red reloading
    this.reloadMat.color.set(p.state.reload > 0 ? '#ff5040' : '#40ff90');
  }
}

/** The cockpit round the first-person view (on the camera). */
export class Cockpit {
  readonly root = new THREE.Group();
  private readonly cannonMat = new THREE.MeshBasicMaterial({ color: '#40ff90' });
  private readonly stompMat = new THREE.MeshBasicMaterial({ color: '#ffb040' });
  private readonly cannonBar: THREE.Mesh;
  private readonly stompBar: THREE.Mesh;
  private bob = 0;

  constructor(camera: THREE.Camera) {
    camera.add(this.root);
    this.root.visible = false;
    const frame = new THREE.MeshBasicMaterial({ color: '#c86a1a' });
    const dark = new THREE.MeshBasicMaterial({ color: '#1e2228' });
    const teal = new THREE.MeshBasicMaterial({ color: TEAL });
    const bar = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, rz = 0) => {
      const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      k.position.set(x, y, z);
      k.rotation.z = rz;
      k.renderOrder = 10;
      this.root.add(k);
      return k;
    };
    // Struts up the sides (angled in), the canopy's rim along the top, the dash along the bottom
    bar(0.022, 0.9, 0.02, frame, -0.64, 0.02, -0.6, 0.12);
    bar(0.022, 0.9, 0.02, frame, 0.64, 0.02, -0.6, -0.12);
    bar(1.5, 0.022, 0.02, frame, 0, 0.43, -0.6);
    bar(1.8, 0.12, 0.2, dark, 0, -0.4, -0.62);
    bar(1.8, 0.012, 0.012, teal, 0, -0.335, -0.52);
    // The dash's lights: the cannon (green when loaded), the stomp (amber when ready)
    bar(0.26, 0.04, 0.01, dark, -0.22, -0.36, -0.5);
    bar(0.26, 0.04, 0.01, dark, 0.22, -0.36, -0.5);
    this.cannonBar = bar(0.24, 0.025, 0.012, this.cannonMat, 0.22, -0.36, -0.495);
    this.stompBar = bar(0.24, 0.025, 0.012, this.stompMat, -0.22, -0.36, -0.495);
    this.root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) m.depthTest = false;
    });
  }

  update(dt: number, state: WalkerState | null, shown: boolean, speed: number): void {
    this.root.visible = shown && !!state;
    if (!state) return;
    this.bob += dt * (1.2 + speed * 0.9);
    this.root.position.y = -Math.abs(Math.sin(this.bob)) * 0.012 * Math.min(1, speed / WALKER.runSpeed);
    const c = 1 - state.reload / WALKER.reload, s = 1 - state.stomp / WALKER.stomp.reload;
    this.cannonBar.scale.x = Math.max(0.02, c);
    this.cannonBar.position.x = 0.22 - 0.12 * (1 - c);
    this.cannonMat.color.set(c >= 1 ? '#40ff90' : '#ff5040');
    this.stompBar.scale.x = Math.max(0.02, s);
    this.stompBar.position.x = -0.22 - 0.12 * (1 - s);
    this.stompMat.color.set(s >= 1 ? '#ffb040' : '#806040');
  }
}
