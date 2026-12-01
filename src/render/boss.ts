// VOLT, the Tesla Knight, in 3D: navy armour, lightning-bolt antennae, coil hands, and a battery
// in his chest that fills as he charges to cast. Plus his lightning marks and bolts.
import * as THREE from 'three';
import { type Boss, VOLT } from '../game/boss';

function boltShape(): THREE.Shape {
  // A zig-zag lightning bolt, about 0.5 m tall
  const s = new THREE.Shape();
  const pts: [number, number][] = [[0, 0], [0.12, 0.22], [0.04, 0.24], [0.16, 0.5], [-0.02, 0.2], [0.07, 0.18]];
  s.moveTo(...pts[0]);
  for (const p of pts.slice(1)) s.lineTo(...p);
  s.closePath();
  return s;
}

export class VoltMesh {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly batteryFill: THREE.Mesh;
  private readonly glow: THREE.PointLight;
  private readonly mats: { mat: THREE.MeshStandardMaterial; color: THREE.Color }[] = [];
  private readonly antennae: THREE.Mesh[] = [];

  constructor(scene: THREE.Scene) {
    const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => {
      const m = new THREE.MeshStandardMaterial({ color, transparent: true, ...extra });
      this.mats.push({ mat: m, color: new THREE.Color(color) });
      return m;
    };
    const navy = mat('#1f2a5c', { roughness: 0.45, metalness: 0.4 });
    const navyLight = mat('#3a4fa0', { roughness: 0.4, metalness: 0.4 });
    const dark = mat('#11152b', { roughness: 0.7 });
    const gold = mat('#f8e040', { emissive: '#6a5200', roughness: 0.3, metalness: 0.6 });
    const visor = mat('#7ff6ff', { emissive: '#2aa8c0' });
    const fill = mat('#fff27a', { emissive: '#ffd000', emissiveIntensity: 1.5 });

    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      return mesh;
    };

    // Legs and hips
    for (const x of [-0.25, 0.25]) {
      this.body.add(box(0.3, 0.8, 0.36, navy, x, 0.4, 0));
      this.body.add(box(0.36, 0.18, 0.5, navyLight, x, 0.09, -0.06)); // boots
    }
    this.body.add(box(0.8, 0.25, 0.45, dark, 0, 0.9, 0));
    // Torso, and the battery in his chest
    this.body.add(box(1.0, 0.95, 0.6, navy, 0, 1.5, 0));
    this.body.add(box(1.2, 0.3, 0.66, navyLight, 0, 1.95, 0)); // shoulders
    this.body.add(box(0.36, 0.56, 0.08, dark, 0, 1.5, -0.32)); // battery frame
    this.batteryFill = box(0.26, 0.46, 0.04, fill, 0, 1.27, -0.37);
    this.batteryFill.geometry.translate(0, 0.23, 0); // grows up from its base
    this.body.add(this.batteryFill);
    // Head: helmet, visor, two lightning-bolt antennae
    this.body.add(box(0.5, 0.42, 0.5, navyLight, 0, 2.32, 0));
    this.body.add(box(0.42, 0.1, 0.04, visor, 0, 2.3, -0.26));
    const boltGeo = new THREE.ExtrudeGeometry(boltShape(), { depth: 0.05, bevelEnabled: false });
    for (const side of [-1, 1]) {
      const a = new THREE.Mesh(boltGeo, gold);
      a.position.set(side * 0.22, 2.5, 0);
      a.scale.set(-side, 1, 1);
      a.rotation.z = side * -0.35;
      this.antennae.push(a);
      this.body.add(a);
    }
    // Arms with coil hands; the right one rises to cast
    for (const [arm, side] of [[this.armR, 1], [this.armL, -1]] as const) {
      arm.position.set(side * 0.68, 1.95, 0);
      arm.add(box(0.26, 0.7, 0.3, navy, 0, -0.35, 0));
      for (let i = 0; i < 3; i++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.045, 8, 16), gold);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = -0.78 - i * 0.1;
        arm.add(coil);
      }
      this.body.add(arm);
    }

    this.glow = new THREE.PointLight('#ffe866', 0, 6);
    this.glow.position.set(0, 1.6, -0.6);
    this.body.add(this.glow);
    this.root.add(this.body);
    this.root.visible = false;
    scene.add(this.root);
  }

  sync(b: Boss | null, time: number): void {
    if (!b || b.mode === 'dormant' || b.mode === 'dead') {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;
    this.root.position.set(b.pos.x, b.pos.y, b.pos.z);
    this.root.rotation.y = b.yaw;

    // Warping: thins out and stretches up as he fades.
    const f = b.fade;
    this.body.scale.set(0.2 + 0.8 * f, 1 + (1 - f) * 0.8, 0.2 + 0.8 * f);
    const white = b.flash > 0;
    for (const m of this.mats) {
      m.mat.opacity = f;
      m.mat.color.copy(white ? WHITE : m.color);
    }

    // Battery and casting arm
    this.batteryFill.scale.y = Math.max(0.02, b.charge);
    this.glow.intensity = b.charge * 6;
    const casting = b.mode === 'orbs' || b.mode === 'strike';
    const target = casting ? 2.6 * Math.min(1, b.charge * 1.5) : 0; // forward and up
    this.armR.rotation.x += (target - this.armR.rotation.x) * 0.2;
    this.armL.rotation.x = Math.sin(time * 2) * 0.08;
    for (const a of this.antennae) a.visible = b.charge < 0.5 || Math.floor(time * 30) % 2 === 0;

    // Idle breathing; shaking apart while he dies
    this.body.position.y = Math.sin(time * 2.5) * 0.03;
    if (b.mode === 'dying') {
      this.body.position.x = (Math.random() - 0.5) * 0.15;
      this.body.position.z = (Math.random() - 0.5) * 0.15;
      for (const m of this.mats) m.mat.opacity = Math.floor(time * 16) % 2 ? 1 : 0.3;
    } else {
      this.body.position.x = this.body.position.z = 0;
    }
  }
}

const WHITE = new THREE.Color('#ffffff');

/** Glowing rings on the floor where lightning will fall, and the bolts themselves. */
export class StrikeMeshes {
  private readonly marks: THREE.Mesh[] = [];
  private readonly bolts: THREE.Group[] = [];

  constructor(scene: THREE.Scene, slots = 6) {
    const markMat = () => new THREE.MeshBasicMaterial({ color: '#fff27a', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const core = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const outer = new THREE.MeshBasicMaterial({ color: '#9fd8ff', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < slots; i++) {
      const mark = new THREE.Mesh(new THREE.RingGeometry(VOLT.strikeRadius - 0.25, VOLT.strikeRadius, 32), markMat());
      mark.rotation.x = -Math.PI / 2;
      mark.visible = false;
      scene.add(mark);
      this.marks.push(mark);
      const bolt = new THREE.Group();
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 30, 6), core);
      const o = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 30, 12, 1, true), outer);
      c.position.y = o.position.y = 15;
      bolt.add(c, o);
      bolt.visible = false;
      scene.add(bolt);
      this.bolts.push(bolt);
    }
  }

  sync(b: Boss | null, time: number): void {
    const strikes = b?.strikes ?? [];
    this.marks.forEach((m, i) => {
      const s = strikes[i];
      m.visible = !!s && s.warn > 0;
      const bolt = this.bolts[i];
      bolt.visible = !!s && s.warn <= 0;
      if (!s) return;
      m.position.set(s.pos.x, s.pos.y + 0.03, s.pos.z);
      // Pulses faster as it's about to fall
      const urgency = 1 - Math.max(0, s.warn) / VOLT.strikeWarn[0];
      (m.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.5 * Math.abs(Math.sin(time * (6 + urgency * 20)));
      m.scale.setScalar(1 - urgency * 0.2);
      bolt.position.set(s.pos.x, s.pos.y, s.pos.z);
      bolt.scale.set(0.6 + Math.random() * 0.8, 1, 0.6 + Math.random() * 0.8);
    });
  }
}
