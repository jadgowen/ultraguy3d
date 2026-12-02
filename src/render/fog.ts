// FOG, drawn: a heap of slow-turning mist with a darker core and two pale eyes, and Pip's red light inside
// it. Hidden, it isn't drawn at all: only the rings it leaves on the water, and Pip's light blinking out
// through the fog with each beep (far brighter before the fight, from across the marsh, so you can follow it).
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { FOG } from '../game/fog';

const RINGS = 24;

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

export class FogMesh {
  private readonly root = new THREE.Group();
  private readonly puffs: { mesh: THREE.Mesh; base: THREE.Vector3; speed: number; phase: number }[] = [];
  private readonly mistMat = new THREE.MeshStandardMaterial({ color: '#dfe8e2', transparent: true, opacity: 0.6, roughness: 1, depthWrite: false });
  private readonly coreMat = new THREE.MeshStandardMaterial({ color: '#4a5450', transparent: true, opacity: 0.9, roughness: 0.9 });
  private readonly eyeMat = new THREE.MeshBasicMaterial({ color: '#e8fff0', transparent: true });
  private readonly pipMat = new THREE.MeshBasicMaterial({ color: '#ff4a3a' });
  private readonly pip: THREE.Mesh;
  /** Pip's light, seen through the fog (it ignores the fog). */
  private readonly beacon: THREE.Sprite;
  private readonly rings: THREE.Mesh[] = [];
  private blink = 9;
  private urgent = false;

  constructor(scene: THREE.Object3D) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const r = i === 0 ? 0 : 0.75;
      const base = new THREE.Vector3(Math.sin(a) * r, FOG.centreY + (i % 3 - 1) * 0.5, Math.cos(a) * r);
      const m = new THREE.Mesh(new THREE.SphereGeometry(i === 0 ? 1.1 : 0.75 + (i % 3) * 0.12, 12, 10), this.mistMat);
      m.position.copy(base);
      this.root.add(m);
      this.puffs.push({ mesh: m, base, speed: 0.6 + (i % 4) * 0.25, phase: i * 1.7 });
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), this.coreMat);
    core.position.y = FOG.centreY + 0.15;
    this.root.add(core);
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), this.eyeMat);
      eye.scale.set(1.4, 0.6, 0.6);
      eye.position.set(side * 0.24, FOG.centreY + 0.35, -0.6);
      this.root.add(eye);
    }
    // Pip, curled up inside it
    this.pip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), this.pipMat);
    this.pip.position.y = FOG.centreY - 0.1;
    this.root.add(this.pip);
    this.root.visible = false;
    this.beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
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
  beep(urgent: boolean): void {
    this.blink = 0;
    this.urgent = urgent;
  }

  sync(b: Boss | null, time: number, dt: number, eye: Vec3): void {
    const f = b?.fog;
    this.blink += dt;
    if (!b || !f || b.mode === 'dead') {
      this.root.visible = this.beacon.visible = false;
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
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k);
    });
    // Its body, as much of it as is up
    const shown = f.shown;
    this.root.visible = shown > 0.02 && (b.mode !== 'dying' || Math.floor(time * 12) % 2 === 0);
    this.root.position.set(b.pos.x, b.pos.y - (1 - shown) * 2.2, b.pos.z);
    this.root.rotation.y = b.yaw;
    this.mistMat.opacity = 0.55 * shown;
    this.coreMat.opacity = 0.9 * shown;
    this.eyeMat.opacity = shown;
    this.coreMat.emissive.set(b.flash > 0 ? '#ffffff' : '#000000');
    for (const p of this.puffs) {
      const s = time * p.speed + p.phase;
      p.mesh.position.set(p.base.x + Math.sin(s) * 0.25, p.base.y + Math.sin(s * 1.3) * 0.18, p.base.z + Math.cos(s) * 0.25);
      p.mesh.scale.setScalar(1 + Math.sin(s * 0.7) * 0.12);
    }
    // Pip's light: a blink with each beep, seen through the fog. Before the fight it's a beacon across the marsh.
    const on = this.blink < (this.urgent ? 0.12 : 0.22);
    this.pipMat.color.set(on ? '#ffd0c8' : '#ff4a3a');
    this.beacon.visible = on;
    if (on) {
      const c = { x: b.pos.x, y: b.pos.y + FOG.centreY + (shown < 0.5 ? 0.4 : 0), z: b.pos.z };
      const d = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z);
      // Asleep: big enough to see from anywhere. In the fight: a small flash where it is.
      const size = b.mode === 'dormant' ? Math.max(1.5, d * 0.06) : 0.9;
      this.beacon.position.set(c.x, c.y, c.z);
      this.beacon.scale.setScalar(size * (1 - this.blink / 0.3));
      this.beacon.material.opacity = b.mode === 'dormant' ? 0.9 : 0.6;
    }
  }
}
