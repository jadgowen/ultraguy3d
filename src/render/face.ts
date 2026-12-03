// FACE, drawn: a small dark core with a flat, calm mask for a face, inside a turning shell of glowing
// hexagonal panels. Broken panels are gone (a gap you can see through), they flicker back in as they
// regrow, and the ones about to fly glow white. Its pulses run out along the floor as rings. Also the
// reef's shield cores: little glowing hex crystals, bobbing where they lie.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { FACE, panelWorld } from '../game/face';
import { VERTEX } from '../game/vertex';

const CYAN = '#5fe0ff';
const RINGS = 3;
const UP = new THREE.Vector3(0, 1, 0);

export class FaceMesh {
  private readonly root = new THREE.Group();
  private readonly core = new THREE.Group();
  private readonly coreMat = new THREE.MeshStandardMaterial({ color: '#16303a', emissive: '#0a5a70', emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.3 });
  private readonly panelMat = new THREE.MeshStandardMaterial({
    color: CYAN,
    emissive: CYAN,
    emissiveIntensity: 0.6,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  /** The panels between you and its core, when you're close: faint, so they don't wall off your view. */
  private readonly nearMat = new THREE.MeshStandardMaterial({
    color: CYAN, emissive: CYAN, emissiveIntensity: 0.6, transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false,
  });
  private readonly nearRimMat = new THREE.LineBasicMaterial({ color: '#bff4ff', transparent: true, opacity: 0.35 });
  private readonly primedMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  private readonly rimMat = new THREE.LineBasicMaterial({ color: '#bff4ff', transparent: true, opacity: 0.9 });
  private readonly light = new THREE.PointLight(CYAN, 6, 14);
  private panels: { mesh: THREE.Mesh; rim: THREE.LineSegments }[] = [];
  private readonly rings: THREE.Mesh[] = [];
  private flashT = 99;

  constructor(scene: THREE.Object3D) {
    // The core, and its face: a flat hexagonal mask with two slit eyes, always turned to you
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(FACE.core, 1), this.coreMat);
    ball.castShadow = true;
    this.core.add(ball);
    const mask = new THREE.Mesh(
      new THREE.CylinderGeometry(FACE.core * 0.8, FACE.core * 0.8, 0.12, 6),
      new THREE.MeshStandardMaterial({ color: '#e8f4f8', metalness: 0.3, roughness: 0.2 }),
    );
    mask.rotation.x = Math.PI / 2;
    mask.position.z = -FACE.core * 0.78;
    this.core.add(mask);
    const eyeMat = new THREE.MeshBasicMaterial({ color: CYAN });
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.07, 0.05), eyeMat);
      eye.position.set(s * 0.3, 0.12, -FACE.core * 0.86);
      this.core.add(eye);
    }
    this.root.add(this.core, this.light);
    this.root.visible = false;
    scene.add(this.root);
    for (let i = 0; i < RINGS; i++) {
      const r = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 1, 64),
        new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      r.rotation.x = -Math.PI / 2;
      r.visible = false;
      this.rings.push(r);
      scene.add(r);
    }
  }

  /** A shot rang off the shell. */
  flash(_at: Vec3): void {
    this.flashT = 0;
  }

  /** One hexagonal panel per panel of the shell (rebuilt when the count changes: a core it salvaged). */
  private fit(n: number): void {
    if (this.panels.length === n) return;
    for (const p of this.panels) {
      this.root.remove(p.mesh, p.rim);
      p.mesh.geometry.dispose();
      p.rim.geometry.dispose();
    }
    this.panels = [];
    // As wide as the patch of shell each one covers (a little overlap so it reads as a closed shell)
    const r = FACE.shell * Math.sin(Math.acos(1 - 2 / n)) * 1.05;
    for (let i = 0; i < n; i++) {
      const geo = new THREE.CylinderGeometry(r, r, 0.08, 6);
      const mesh = new THREE.Mesh(geo, this.panelMat);
      const rim = new THREE.LineSegments(new THREE.EdgesGeometry(geo), this.rimMat);
      this.root.add(mesh, rim);
      this.panels.push({ mesh, rim });
    }
  }

  /** `eye`: where the camera is (the near side of the shell fades as it comes close). */
  sync(b: Boss | null, time: number, eye?: THREE.Vector3): void {
    const f = b?.face;
    for (const r of this.rings) r.visible = false;
    if (!b || !f || b.mode === 'dead') {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;
    this.fit(f.panels.length);
    this.root.position.set(f.home.x, f.home.y, f.home.z);
    this.flashT += 1 / 60;
    const dying = b.mode === 'dying';
    // The core turns to face you, and bobs
    this.core.rotation.y = b.yaw;
    this.core.position.y = Math.sin(time * 1.3) * 0.15;
    const blink = dying ? Math.random() < 0.5 : true;
    this.core.visible = blink;
    this.coreMat.emissiveIntensity = b.mode === 'pulse' ? 1.6 + Math.sin(time * 30) * 0.4 : 0.8;
    this.panelMat.emissiveIntensity = (b.mode === 'pulse' ? 1.4 : 0.6) + Math.max(0, 1 - this.flashT * 6) * 1.2;
    this.light.intensity = b.mode === 'dormant' ? 3 : 6;
    const q = new THREE.Quaternion();
    // How close the camera is: from 3 m off the shell (nothing) to inside it (all of it faint)
    const toEye = eye ? new THREE.Vector3(eye.x - f.home.x, eye.y - f.home.y, eye.z - f.home.z) : null;
    const eyeDist = toEye?.length() ?? 99;
    const close = Math.min(1, Math.max(0, (FACE.shell + 3 - eyeDist) / 3));
    toEye?.normalize();
    this.nearMat.emissiveIntensity = this.panelMat.emissiveIntensity;
    f.panels.forEach((p, i) => {
      const { mesh, rim } = this.panels[i];
      const regrowing = p.regrow > 0 && p.regrow < 99;
      // Back in the last second of growing: flickering, filling out
      const back = regrowing && p.regrow < 0.8;
      const shown = p.regrow === 0 || (back && Math.floor(time * 20) % 2 === 0);
      mesh.visible = rim.visible = shown;
      if (!shown) return;
      const w = panelWorld(f, p);
      const d = new THREE.Vector3(w.x, w.y, w.z);
      q.setFromUnitVectors(UP, d);
      const grow = back ? 1 - p.regrow / 0.8 : 1;
      for (const o of [mesh, rim]) {
        o.position.copy(d).multiplyScalar(FACE.shell);
        o.quaternion.copy(q);
        o.scale.setScalar(Math.max(0.2, grow));
      }
      // Facing the camera (or all round it, from inside), and the camera close: faint
      const near = toEye !== null && close > 0 && (eyeDist < FACE.shell + 0.3 || d.dot(toEye) > 0.55 - close * 0.4);
      mesh.material = p.primed && Math.floor(time * 16) % 2 === 0 ? this.primedMat : near ? this.nearMat : this.panelMat;
      rim.material = near ? this.nearRimMat : this.rimMat;
    });
    f.waves.slice(0, RINGS).forEach((w, i) => {
      const m = this.rings[i];
      m.visible = true;
      m.position.set(w.centre.x, w.centre.y + 0.06, w.centre.z);
      m.geometry.dispose();
      m.geometry = new THREE.RingGeometry(Math.max(0, w.r - VERTEX.waveBand), w.r + VERTEX.waveBand, 64);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - w.r / FACE.pulseReach);
    });
  }
}

/** The shield cores lying about the reef. */
export class CoreMeshes {
  private readonly meshes: THREE.Group[] = [];

  constructor(scene: THREE.Object3D, cores: readonly { pos: Vec3 }[]) {
    const glow = new THREE.MeshStandardMaterial({ color: CYAN, emissive: CYAN, emissiveIntensity: 1.2, metalness: 0.3, roughness: 0.2 });
    const frame = new THREE.MeshStandardMaterial({ color: '#2a3a44', metalness: 0.8, roughness: 0.3 });
    for (const c of cores) {
      const g = new THREE.Group();
      const crystal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 6), glow);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 6), frame);
      top.position.y = 0.28;
      const bottom = top.clone();
      bottom.position.y = -0.28;
      const light = new THREE.PointLight(CYAN, 2.5, 6);
      g.add(crystal, top, bottom, light);
      g.position.set(c.pos.x, c.pos.y, c.pos.z);
      scene.add(g);
      this.meshes.push(g);
    }
  }

  sync(cores: readonly { pos: Vec3; state: string }[], time: number): void {
    cores.forEach((c, i) => {
      const g = this.meshes[i];
      if (!g) return;
      g.visible = c.state === 'here';
      g.position.y = c.pos.y + Math.sin(time * 2 + i) * 0.12;
      g.rotation.y = time * 0.9 + i;
    });
  }
}
