// The bosses in 3D. VOLT, the Tesla Knight: navy armour, lightning-bolt antennae, coil hands, and a
// battery in his chest that fills as he charges to cast; plus his lightning marks and bolts.
// TIDE, the Leviathan: a sea-green serpent whose coils follow his head, with glowing eyes; plus
// the lights that show where he'll lunge.
import * as THREE from 'three';
import { type Boss, VOLT } from '../game/boss';
import { TIDE, lungeLights, tideSegments } from '../game/tide';
import { beat } from './calm';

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

  constructor(scene: THREE.Object3D) {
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
    if (!b || b.kind !== 'volt' || b.mode === 'dormant' || b.mode === 'dead') {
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
    for (const a of this.antennae) a.visible = b.charge < 0.5 || beat(time, 30) % 2 === 0;

    // Idle breathing; shaking apart while he dies
    this.body.position.y = Math.sin(time * 2.5) * 0.03;
    if (b.mode === 'dying') {
      this.body.position.x = (Math.random() - 0.5) * 0.15;
      this.body.position.z = (Math.random() - 0.5) * 0.15;
      for (const m of this.mats) m.mat.opacity = beat(time, 16) % 2 ? 1 : 0.3;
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

  constructor(scene: THREE.Object3D, slots = 6) {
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

export class TideMesh {
  private readonly head = new THREE.Group();
  private readonly jaw: THREE.Mesh;
  private readonly coils: THREE.Group[] = [];
  private readonly mats: { mat: THREE.MeshStandardMaterial; color: THREE.Color }[] = [];
  private readonly lights: THREE.Sprite[] = [];

  constructor(scene: THREE.Object3D) {
    const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.1, ...extra });
      this.mats.push({ mat: m, color: new THREE.Color(color) });
      return m;
    };
    const scale = mat('#1f8f8a');
    const scaleDark = mat('#14605e');
    const belly = mat('#bff0d8');
    const fin = mat('#7fd4c0', { side: THREE.DoubleSide });
    const eye = new THREE.MeshStandardMaterial({ color: '#7fffd4', emissive: '#40ffc0', emissiveIntensity: 1.6 });

    // Head: a long snout facing -Z, a jaw that drops when he spits, glowing eyes, a crest
    const skull = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.9, 2.0), scale);
    skull.position.set(0, 0.15, -0.2);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.9), scale);
    snout.position.set(0, 0.05, -1.5);
    this.jaw = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 1.8), belly);
    this.jaw.position.set(0, -0.35, -0.9);
    for (const x of [-0.45, 0.45]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), eye);
      e.position.set(x, 0.45, -0.9);
      this.head.add(e);
    }
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.2, 4), fin);
    crest.position.set(0, 0.9, 0.2);
    crest.rotation.x = -0.6;
    this.head.add(skull, snout, this.jaw, crest);
    this.head.traverse((o) => { o.castShadow = true; });
    scene.add(this.head);

    // Coils, thinning toward a tail fin
    for (let i = 0; i < TIDE.segments; i++) {
      const g = new THREE.Group();
      const r = TIDE.segmentRadius * (1 - (i / TIDE.segments) * 0.45);
      const body = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), i % 2 ? scaleDark : scale);
      const under = new THREE.Mesh(new THREE.SphereGeometry(r * 0.8, 12, 8), belly);
      under.position.y = -r * 0.3;
      const spine = new THREE.Mesh(new THREE.ConeGeometry(r * 0.35, r * 1.2, 4), fin);
      spine.position.y = r * 1.05;
      g.add(body, under, spine);
      if (i === TIDE.segments - 1) {
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.4, 3), fin);
        tail.rotation.x = Math.PI / 2;
        tail.position.z = 0.9;
        g.add(tail);
      }
      g.traverse((o) => { o.castShadow = true; });
      scene.add(g);
      this.coils.push(g);
    }

    // Where he'll lunge: a line of sea-green lights on the water
    const glow = new THREE.SpriteMaterial({ map: glowDot(), color: '#7fffd4', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (let i = 0; i < 12; i++) {
      const sp = new THREE.Sprite(glow);
      sp.visible = false;
      scene.add(sp);
      this.lights.push(sp);
    }
    this.setVisible(false);
  }

  private setVisible(on: boolean): void {
    this.head.visible = on;
    for (const c of this.coils) c.visible = on;
  }

  sync(b: Boss | null, time: number): void {
    const lights = b ? lungeLights(b, this.lights.length) : [];
    this.lights.forEach((sp, i) => {
      const p = lights[i];
      sp.visible = !!p;
      if (!p) return;
      sp.position.set(p.x, p.y, p.z);
      // A ripple running along the line toward where he'll go
      sp.scale.setScalar(1.4 + 0.8 * Math.max(0, Math.sin(time * 12 - i * 0.7)));
    });

    if (!b || !b.tide || b.mode === 'dormant' || b.mode === 'dead') {
      this.setVisible(false);
      return;
    }
    this.setVisible(!(b.mode === 'dying' && beat(time, 16) % 2 === 0));
    this.head.position.set(b.pos.x, b.pos.y, b.pos.z);
    this.head.rotation.y = b.yaw;
    // Jaw opens when he rears up to spit
    this.jaw.rotation.x = b.mode === 'surface' ? 0.35 + Math.sin(time * 8) * 0.1 : 0;

    const segs = tideSegments(b);
    let ahead = b.pos;
    this.coils.forEach((c, i) => {
      const p = segs[i];
      c.position.set(p.x, p.y + Math.sin(time * 3 + i * 0.8) * 0.05, p.z);
      // Each coil faces the one in front, so the fins and tail line up
      c.lookAt(ahead.x, ahead.y, ahead.z);
      c.rotateY(Math.PI);
      ahead = p;
    });

    const white = b.flash > 0;
    for (const m of this.mats) {
      m.mat.color.copy(white ? WHITE : m.color);
      m.mat.emissive.set(white ? '#ffffff' : '#000000');
    }
  }
}

function glowDot(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(160,255,220,0.7)');
  grad.addColorStop(1, 'rgba(0,255,180,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
