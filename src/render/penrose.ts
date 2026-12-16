// VANTAGE, drawn (src/game/penrose.ts): an impossible triangle hanging over its court. Three square bars end to
// end, one along each axis, each face a different pale tone (light on top, mid on one side, deep on the
// other, like the drawing), so from along its diagonal it reads as the triangle that can't be. In the
// middle of it, its core: dim and hard to see when it's not whole; whole, a bright eye opens there.
// Also its eye on the floor (a ring with an eye in it, where you stand to see it whole: brighter when you're
// on it), and its strikes on it (a shrinking ring, then a column of light).
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { PENROSE, penroseCentre, penroseCorners, penroseEye, penroseMid } from '../game/penrose';

const TONES = ['#fde8f0', '#e8b8d0', '#b088b8'];
const GLOW = '#ff8ab8';

const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);

function eyeRing(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.translate(64, 64);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(0, 0, 58, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(-40, 0);
  g.quadraticCurveTo(0, -34, 40, 0);
  g.quadraticCurveTo(0, 34, -40, 0);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(0, 0, 12, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class PenroseMesh {
  readonly root = new THREE.Group();
  /** Turned to its yaw, at its middle. */
  private readonly body = new THREE.Group();
  private readonly mats: THREE.MeshStandardMaterial[] = [];
  private readonly core: THREE.Mesh;
  private readonly coreMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.3 });
  private readonly halo: THREE.Mesh;
  private readonly haloMat = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly light = new THREE.PointLight(GLOW, 0, 40, 1.5);
  private readonly world = new THREE.Group();
  private readonly eye: THREE.Mesh;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly marks: { ring: THREE.Mesh; column: THREE.Mesh }[] = [];
  private readonly markMat = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly columnMat = new THREE.MeshBasicMaterial({ color: '#fff0f8', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  private whole = 0;

  constructor(scene: THREE.Object3D) {
    scene.add(this.root, this.world);
    this.root.visible = false;
    this.root.add(this.body, this.light);
    // Its bars: from corner to corner, each a square bar its thickness, ends overlapping at the corners
    const k = penroseCorners(), T = PENROSE.thick;
    for (let i = 0; i < 3; i++) {
      const a = k[i], b = k[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) + T;
      const axis = i; // x, then y, then z
      const size = [T, T, T];
      size[axis] = len;
      // Each face its own tone: the six faces of a box are +x -x +y -y +z -z
      const faces = [0, 1, 2, 3, 4, 5].map((f) => {
        const tone = f === 2 ? TONES[0] : f === 0 || f === 1 ? TONES[1] : TONES[2];
        const m = new THREE.MeshStandardMaterial({ color: tone, roughness: 0.55, emissive: GLOW, emissiveIntensity: 0 });
        this.mats.push(m);
        return m;
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), faces);
      bar.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      bar.castShadow = true;
      bar.add(new THREE.LineSegments(new THREE.EdgesGeometry(bar.geometry), new THREE.LineBasicMaterial({ color: '#805878' })));
      this.body.add(bar);
    }
    // Its core: in the middle of the triangle you see when it's whole
    this.core = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 14), this.coreMat);
    this.root.add(this.core);
    this.halo = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.8, 32), this.haloMat);
    this.root.add(this.halo);
    // Its eye on the floor
    this.eyeMat = new THREE.MeshBasicMaterial({ map: eyeRing(), color: GLOW, transparent: true, opacity: 0.6, depthWrite: false });
    this.eye = new THREE.Mesh(new THREE.PlaneGeometry(PENROSE.strike.radius * 1.6, PENROSE.strike.radius * 1.6), this.eyeMat);
    this.eye.rotation.x = -Math.PI / 2;
    this.world.add(this.eye);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), this.markMat);
      ring.rotation.x = -Math.PI / 2;
      const column = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 30, 24, 1, true), this.columnMat);
      ring.visible = column.visible = false;
      this.world.add(ring, column);
      this.marks.push({ ring, column });
    }
  }

  sync(b: Boss | null, time: number, dt: number, feet: { x: number; z: number } | null): void {
    const s = b?.penrose;
    if (!b || !s || b.mode === 'dormant' || b.mode === 'dead') {
      this.root.visible = false;
      this.world.visible = false;
      this.light.intensity = 0;
      return;
    }
    this.root.visible = true;
    this.world.visible = true;
    const m = penroseMid(b);
    this.root.position.set(0, 0, 0);
    this.body.position.set(m.x, m.y, m.z);
    this.body.rotation.y = s.yaw;
    // The intro: it builds itself out of nothing (grows)
    const grow = b.mode === 'intro' ? Math.min(1, b.t / (PENROSE.introTime * 0.7)) : b.mode === 'dying' ? Math.max(0.05, 1 - b.t / PENROSE.dyingTime) : 1;
    this.body.scale.setScalar(grow);
    this.whole = damp(this.whole, s.whole ? 1 : 0, 8, dt);
    const flash = b.flash > 0 ? 1 : 0;
    for (const mat of this.mats) mat.emissiveIntensity = this.whole * 0.25 + flash * 0.6;
    const c = penroseCentre(b);
    this.core.position.set(c.x, c.y, c.z);
    this.core.scale.setScalar(grow * (0.7 + this.whole * 0.5));
    this.coreMat.color.set(s.whole ? '#ffffff' : '#d8c0d8');
    this.coreMat.opacity = 0.25 + this.whole * 0.75;
    this.halo.position.copy(this.core.position);
    this.halo.lookAt(this.core.position.x, this.core.position.y - 1, this.core.position.z + 0.0001);
    this.haloMat.opacity = this.whole * (0.5 + 0.3 * Math.sin(time * 8));
    this.halo.scale.setScalar(1 + 0.15 * Math.sin(time * 6));
    this.light.position.copy(this.core.position);
    this.light.intensity = 1 + this.whole * 8 + flash * 6;
    // Its eye on the floor (not while it's turning)
    const e = penroseEye(b);
    this.eye.position.set(e.x, e.y + 0.04, e.z);
    this.eye.rotation.z = -s.yaw;
    const near = feet ? Math.hypot(feet.x - e.x, feet.z - e.z) < PENROSE.strike.radius : false;
    this.eyeMat.opacity = b.mode === 'reorient' || b.mode === 'intro' ? 0.12 : near ? 0.95 : 0.55 + 0.15 * Math.sin(time * 3);
    // Its strikes
    this.marks.forEach((k, i) => {
      const mk = s.marks[i];
      k.ring.visible = !!mk && mk.warn > 0;
      k.column.visible = !!mk && mk.warn <= 0;
      if (!mk) return;
      const r = PENROSE.strike.radius;
      k.ring.position.set(mk.pos.x, mk.pos.y + 0.06, mk.pos.z);
      k.ring.scale.setScalar(r * (0.3 + 0.7 * Math.max(0, mk.warn / PENROSE.strike.warn)) + 0.0001);
      k.column.position.set(mk.pos.x, mk.pos.y + 15, mk.pos.z);
      k.column.scale.set(r, 1, r);
      this.columnMat.opacity = Math.max(0, Math.min(0.8, mk.show * 1.5));
    });
  }
}
