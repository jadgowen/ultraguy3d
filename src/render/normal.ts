// NORMAL, drawn: a flat violet panel (a surface) standing on edge, with its normal growing out of the top:
// a big glowing arrow, pointing whichever way it says is up. Thrown off its feet (dazed), it lies on its
// back, wobbling, its arrow along the floor and flashing. Also its spike marks (red rings on the floor, then a
// cluster of spikes) and its shockwaves (rings along the floor).
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { NORMAL } from '../game/normal';

const VIOLET = '#b080ff';
const SPIKES = 4;
const WAVES = 3;

export class NormalMesh {
  private readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly panelMat: THREE.MeshStandardMaterial;
  private readonly arrowMat: THREE.MeshBasicMaterial;
  private readonly marks: THREE.Group[] = [];
  private readonly waves: THREE.Mesh[] = [];

  constructor(scene: THREE.Object3D) {
    this.panelMat = new THREE.MeshStandardMaterial({ color: '#5a3a9a', metalness: 0.5, roughness: 0.3, emissive: '#000000', flatShading: true });
    this.arrowMat = new THREE.MeshBasicMaterial({ color: VIOLET });
    // The panel: a thick hexagon on edge, with a face on it
    const panel = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.3, 6), this.panelMat);
    panel.rotation.x = Math.PI / 2;
    panel.position.y = 1.2;
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 0.05), new THREE.MeshBasicMaterial({ color: '#ffe060' }));
    eye.position.set(0, 1.35, -0.18);
    const feet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.25, 0.6), new THREE.MeshStandardMaterial({ color: '#2a2040', metalness: 0.7, roughness: 0.4 }));
    feet.position.y = 0.12;
    // The normal: a shaft and a head, up out of the top
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.0, 8), this.arrowMat);
    shaft.position.y = 2.6;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.5, 8), this.arrowMat);
    head.position.y = 3.3;
    this.body.add(panel, eye, feet, shaft, head);
    this.body.traverse((o) => { o.castShadow = true; });
    this.root.add(this.body, new THREE.PointLight(VIOLET, 6, 8));
    this.root.visible = false;
    scene.add(this.root);

    for (let i = 0; i < SPIKES; i++) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(NORMAL.spikeRadius - 0.15, NORMAL.spikeRadius, 32),
        new THREE.MeshBasicMaterial({ color: '#ff3b5a', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      ring.name = 'ring';
      const spikes = new THREE.Group();
      spikes.name = 'spikes';
      const mat = new THREE.MeshStandardMaterial({ color: '#d8c8ff', metalness: 0.8, roughness: 0.2, emissive: '#402080' });
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2, r = k === 0 ? 0 : NORMAL.spikeRadius * (k % 2 ? 0.45 : 0.8);
        const s = new THREE.Mesh(new THREE.ConeGeometry(0.22, NORMAL.spikeHeight, 6), mat);
        s.position.set(Math.cos(a) * r, NORMAL.spikeHeight / 2, Math.sin(a) * r);
        spikes.add(s);
      }
      g.add(ring, spikes);
      g.visible = false;
      scene.add(g);
      this.marks.push(g);
    }
    for (let i = 0; i < WAVES; i++) {
      const w = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 1, 64),
        new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      w.rotation.x = -Math.PI / 2;
      w.visible = false;
      scene.add(w);
      this.waves.push(w);
    }
  }

  sync(b: Boss | null, time: number): void {
    const n = b?.normal;
    for (const m of this.marks) m.visible = false;
    for (const w of this.waves) w.visible = false;
    if (!b || !n || b.mode === 'dormant' || b.mode === 'dead') {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;
    this.root.position.set(b.pos.x, b.pos.y, b.pos.z);
    this.root.rotation.y = b.yaw;
    // Dazed: on its back, wobbling. Winding up: leaning back.
    const dazed = b.mode === 'dazed';
    this.body.rotation.x = dazed ? -Math.PI / 2 + Math.sin(time * 9) * 0.12 : -b.charge * 0.35;
    this.body.position.y = dazed ? 0.3 : 0;
    this.body.position.z = dazed ? 1.2 : 0;
    this.panelMat.emissive.set(b.flash > 0 ? '#ffffff' : dazed ? '#301060' : '#000000');
    this.arrowMat.color.set(dazed ? (Math.floor(time * 8) % 2 ? '#ffffff' : VIOLET) : b.charge > 0 ? '#ffe060' : VIOLET);
    if (b.mode === 'intro') this.root.scale.setScalar(Math.min(1, b.t / 0.8));
    else if (b.mode === 'dying') {
      const k = Math.max(0.02, 1 - b.t / NORMAL.dyingTime);
      this.root.scale.set(k, 1, k); // flattens to a line, edge-on
      this.root.visible = Math.floor(time * 20) % 2 === 0 || k < 0.3;
    } else this.root.scale.setScalar(1);

    n.spikes.slice(0, SPIKES).forEach((s, i) => {
      const g = this.marks[i];
      g.visible = true;
      g.position.set(s.pos.x, s.pos.y, s.pos.z);
      const ring = g.getObjectByName('ring')!;
      const spikes = g.getObjectByName('spikes')!;
      ring.visible = s.warn > 0 && Math.floor(time * 10) % 2 === 0 ? true : s.warn > 0;
      ring.scale.setScalar(1 + Math.sin(time * 14) * 0.04);
      spikes.visible = s.up > 0;
      spikes.scale.y = s.up > 0 ? Math.min(1, (NORMAL.spikeUp - s.up) / 0.08 + 0.2) : 0.01;
    });
    n.waves.slice(0, WAVES).forEach((w, i) => {
      const m = this.waves[i];
      m.visible = true;
      m.position.set(w.centre.x, w.centre.y + 0.06, w.centre.z);
      m.geometry.dispose();
      m.geometry = new THREE.RingGeometry(Math.max(0, w.r - 0.7), w.r + 0.7, 64);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - w.r / NORMAL.waveReach);
    });
  }
}
