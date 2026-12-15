// FOG, drawn: a hooded wraith of mist, taller than you, made of soft drifting puffs: a cowl with a hollow
// dark face and two pale eyes, broad shoulders of fog, a body that trails away into the water, and two
// long arms of mist that sway (and reach for you when it lunges). In its chest, a cage of pale ribs, and
// Pip curled up inside it, its red light blinking out through the fog with each beep.
//  - hidden, it isn't drawn: only the rings it leaves on the water, and Pip's light blinking (far brighter
//    before the fight, from across the marsh, so you can follow it);
//  - in a lantern's light it shows as a dark shape (its silhouette);
//  - once Pip fights back, Pip's light stays on: a steady glow through the fog, wherever it is.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { FOG } from '../game/fog';
import { type PipRig, animatePip, pip } from './characters';

const RINGS = 24;
const MIST = new THREE.Color('#dfe8e2');
const SHADOW = new THREE.Color('#1c2420');

/** A soft round glow, for Pip's light. */
function glowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,90,70,0.9)');
  grad.addColorStop(1, 'rgba(255,40,30,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Pip's light as you see it through the fog: red all the way in (it has to show on white, in a whiteout). */
function beaconTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,200,190,1)');
  grad.addColorStop(0.18, 'rgba(255,60,45,1)');
  grad.addColorStop(0.45, 'rgba(240,40,30,0.45)');
  grad.addColorStop(1, 'rgba(220,30,20,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** A puff of mist: a soft blob, lumpy at the edge. */
export function puffTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const r = 18 + (i % 3) * 7;
    const x = 64 + Math.cos(a) * r * 0.9, y = 64 + Math.sin(a) * r * 0.9;
    const grad = g.createRadialGradient(x, y, 0, x, y, 34);
    grad.addColorStop(0, 'rgba(255,255,255,0.32)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  }
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 60);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.4)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

interface Puff {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  /** Where it sits on the body (its frame: -z is its front). */
  base: THREE.Vector3;
  size: number;
  speed: number;
  phase: number;
  /** How dark it is (the inside of it: the face, the chest). */
  dark: number;
  /** An arm (0 left, 1 right), and how far along it (0 shoulder .. 1 tip); null: the body. */
  arm: { side: number; k: number } | null;
}

export class FogMesh {
  private readonly root = new THREE.Group();
  private readonly puffs: Puff[] = [];
  private readonly eyeMat = new THREE.SpriteMaterial({ map: glowTexture(), color: '#e8fff0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly eyes: THREE.Sprite[] = [];
  private readonly ribMat = new THREE.MeshBasicMaterial({ color: '#e8f4ec', transparent: true, opacity: 0.5, depthWrite: false });
  private readonly cage = new THREE.Group();
  private readonly pipRig: PipRig;
  private readonly pipLight = new THREE.PointLight('#ff4a3a', 0, 6);
  /** Pip's light, seen through the fog (it ignores the fog). */
  private readonly beacon: THREE.Sprite;
  private readonly rings: THREE.Mesh[] = [];
  private blink = 9;
  /** The last beep was on guard: Pip's light dim. */
  private dim = false;
  private urgent = false;

  constructor(scene: THREE.Object3D) {
    const tex = puffTexture();
    const add = (base: THREE.Vector3, size: number, dark: number, arm: Puff['arm'] = null) => {
      const mat = new THREE.SpriteMaterial({ map: tex, color: MIST.clone(), transparent: true, depthWrite: false, opacity: 0.6 });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.setScalar(size);
      this.root.add(sprite);
      const i = this.puffs.length;
      this.puffs.push({ sprite, mat, base, size, speed: 0.5 + (i % 5) * 0.18, phase: i * 1.37, dark, arm });
    };
    // The body: trailing up out of the water, widening to the shoulders
    for (let i = 0; i < 12; i++) {
      const y = 0.1 + i * 0.22;
      const w = 0.35 + Math.min(1, i / 9) * 0.55;
      const a = i * 2.4;
      add(new THREE.Vector3(Math.sin(a) * w * 0.6, y, Math.cos(a) * w * 0.4 + 0.1), 1.1 + w * 0.8, i > 5 && i < 10 ? 0.35 : 0);
    }
    // Shoulders, broad
    for (const s of [-1, 1]) for (const k of [0.6, 1.0]) add(new THREE.Vector3(s * k, 2.45, 0.1), 1.3, 0.1);
    // The cowl: round the head, and over it, hanging forward
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(new THREE.Vector3(Math.sin(a) * 0.55, 3.05 + Math.cos(a) * 0.2, Math.cos(a) * 0.45 + 0.15), 1.0, 0.15);
    }
    add(new THREE.Vector3(0, 3.55, -0.05), 1.2, 0.1);
    add(new THREE.Vector3(0, 3.35, -0.45), 0.9, 0.1); // the peak, forward
    // Its face: a hollow, dark
    add(new THREE.Vector3(0, 3.0, -0.42), 0.85, 1);
    // Its chest, darker (Pip's in there)
    add(new THREE.Vector3(0, FOG.centreY + 0.3, -0.2), 1.2, 0.7);
    // Two arms of mist, long, from the shoulders
    for (const side of [0, 1]) for (let j = 0; j < 8; j++) add(new THREE.Vector3(), 0.9 - j * 0.07, 0.05, { side, k: j / 7 });
    // Its eyes: two pale glows, slanted
    for (const s of [-1, 1]) {
      const e = new THREE.Sprite(this.eyeMat);
      e.scale.set(0.34, 0.16, 1);
      e.position.set(s * 0.2, 3.05, -0.75);
      this.root.add(e);
      this.eyes.push(e);
    }
    // The cage: pale ribs round its chest, curving up from a spine at its back
    for (let i = 0; i < 5; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.62 - Math.abs(i - 2) * 0.06, 0.035, 5, 16, Math.PI * 1.35), this.ribMat);
      rib.position.set(0, FOG.centreY - 0.25 + i * 0.22, -0.05);
      rib.rotation.set(Math.PI / 2, 0, Math.PI * 0.82);
      this.cage.add(rib);
    }
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 1.3, 5), this.ribMat);
    spine.position.set(0, FOG.centreY + 0.2, 0.55);
    this.cage.add(spine);
    this.root.add(this.cage);
    // Pip, curled up inside it
    this.pipRig = pip();
    this.pipRig.root.scale.setScalar(0.45);
    this.pipRig.root.position.set(0, FOG.centreY + 0.15, -0.1);
    // (Its light stays in the scene, turned down when FOG's under: hiding a light recompiles every material)
    this.root.add(this.pipRig.root);
    scene.add(this.pipLight);
    this.root.visible = false;
    this.beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: beaconTexture(), transparent: true, depthWrite: false, depthTest: false, fog: false }));
    this.beacon.visible = false;
    const ringMat = new THREE.MeshBasicMaterial({ color: '#e8f4ec', transparent: true, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < RINGS; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32), ringMat.clone());
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      this.rings.push(ring);
      scene.add(ring);
    }
    scene.add(this.root, this.beacon);
  }

  /** Pip beeped: its light blinks. */
  beep(urgent: boolean, dim = false): void {
    this.blink = 0;
    this.urgent = urgent;
    this.dim = dim;
  }

  sync(b: Boss | null, time: number, dt: number, eye: Vec3): void {
    const f = b?.fog;
    this.blink += dt;
    if (!b || !f || b.mode === 'dead') {
      this.root.visible = this.beacon.visible = false;
      this.pipLight.intensity = 0;
      for (const r of this.rings) r.visible = false;
      return;
    }
    // The rings it leaves on the water
    this.rings.forEach((ring, i) => {
      const r = f.ripples[i];
      ring.visible = !!r;
      if (!r) return;
      const k = r.age / FOG.rippleLife;
      ring.position.set(r.pos.x, r.pos.y + 0.03, r.pos.z);
      ring.scale.setScalar(0.3 + k * 1.8);
      (ring.material as THREE.MeshBasicMaterial).opacity = (f.wary > 0 ? 0.3 : 0.55) * (1 - k);
    });
    // Its body, as much of it as is up (in a lantern's light, a dark shape)
    const shown = f.shown;
    const shape = f.inLight && b.mode === 'idle';
    this.root.visible = shown > 0.02 && (b.mode !== 'dying' || Math.floor(time * 12) % 2 === 0);
    this.root.position.set(b.pos.x, b.pos.y - (1 - shown) * 2.6, b.pos.z);
    this.root.rotation.y = b.yaw;
    const lunging = b.mode === 'lunge' || b.mode === 'surface';
    const flash = b.flash > 0;
    for (const p of this.puffs) {
      const s = time * p.speed + p.phase;
      if (p.arm) {
        // Arms: from the shoulder, out and down, swaying; reaching forward in a lunge
        const side = p.arm.side ? 1 : -1;
        const k = p.arm.k;
        const reach = lunging ? 1 : 0;
        const sway = Math.sin(time * 1.4 + p.arm.side * 2 + k * 2.2) * 0.35 * k;
        p.sprite.position.set(
          side * (0.95 + k * (0.7 - reach * 0.4)) + sway * 0.4,
          2.35 - k * (1.7 - reach * 1.2) + Math.sin(s) * 0.08,
          -k * (0.4 + reach * 1.8) + sway,
        );
      } else {
        p.sprite.position.set(p.base.x + Math.sin(s) * 0.12, p.base.y + Math.sin(s * 1.3) * 0.1, p.base.z + Math.cos(s) * 0.12);
      }
      p.sprite.scale.setScalar(p.size * (1 + Math.sin(s * 0.7) * 0.1));
      p.mat.rotation = s * 0.2;
      // Pale mist; darker inside; all dark as a silhouette; white when hit
      p.mat.color.copy(MIST).lerp(SHADOW, shape ? 0.85 : p.dark * 0.75);
      if (flash) p.mat.color.set('#ffffff');
      p.mat.opacity = (shape ? 0.75 : 0.5 + p.dark * 0.3) * Math.min(1, shown * (shape ? 2.6 : 1));
    }
    this.eyeMat.opacity = shape ? 0.5 : shown;
    this.ribMat.opacity = shape ? 0 : 0.5 * shown;
    this.cage.rotation.y = Math.sin(time * 0.8) * 0.1;
    // Pip inside: its light blinks with each beep (steady once it's fighting)
    const on = this.blink < (this.urgent ? 0.12 : 0.22);
    const fights = f.pipFights && b.mode !== 'dying';
    animatePip(this.pipRig, time, dt, { talking: on || fights });
    this.pipRig.root.rotation.z = fights ? Math.sin(time * 18) * 0.25 : 0; // struggling
    this.pipRig.spark.scale.y = on || fights ? 1.4 : 0.6;
    // On guard (after it sank): dim, so you know shots won't reach it
    const dim = f.wary > 0 && this.dim;
    this.pipLight.intensity = this.root.visible ? (on ? (dim ? 1.2 : 4) : fights ? 2.5 : 0.6) * shown : 0;
    this.pipLight.position.set(b.pos.x, this.root.position.y + FOG.centreY + 0.15, b.pos.z);
    this.beacon.visible = on || fights;
    if (this.beacon.visible) {
      const c = { x: b.pos.x, y: b.pos.y + FOG.centreY + (shown < 0.5 ? 0.4 : 0), z: b.pos.z };
      const d = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z);
      // Asleep: big enough to see from anywhere. In the fight: a small flash where it is. Fighting: a steady glow.
      const pulse = fights && !on ? 0.75 + Math.sin(time * 6) * 0.15 : 1 - this.blink / 0.3;
      const size = b.mode === 'dormant' ? Math.max(1.5, d * 0.06) : f.white > 0 ? Math.max(1.8, d * 0.06) : fights ? Math.max(1.1, d * 0.03) : 0.9;
      this.beacon.position.set(c.x, c.y, c.z);
      this.beacon.scale.setScalar(size * Math.max(0.2, pulse));
      this.beacon.material.opacity = (b.mode === 'dormant' || f.white > 0 ? 0.9 : fights ? 0.7 : 0.6) * (f.wary > 0 ? 0.35 : 1);
    }
  }
}
