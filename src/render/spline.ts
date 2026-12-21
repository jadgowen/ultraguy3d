// SPLINE, drawn (src/game/spline.ts): a serpent of a curve. Its head is a control point: a bright diamond with its
// two handles sticking out either side on thin lines (the way a curve's drawn in an editor), its body a smooth
// glowing tube through where it's been. Its rail: a cyan tube along what it's laid, with its control nodes on it
// (spinning diamonds, their handles out along the rail); it flickers before it goes.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { SPLINE, railFading } from '../game/spline';
import { GRIND } from '../game/grind';

const CYAN = '#7af0ff';
const WHITE = '#ffffff';
const SEGS = 30;

export class SplineMesh {
  readonly root = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly headMat = new THREE.MeshStandardMaterial({ color: WHITE, emissive: CYAN, emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.4 });
  private readonly bodyMat = new THREE.MeshStandardMaterial({ color: '#2a3a68', emissive: CYAN, emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.5 });
  private readonly beads: THREE.Mesh[] = [];
  private readonly light = new THREE.PointLight(CYAN, 0, 30, 1.6);
  private readonly world = new THREE.Group();
  private railMesh: THREE.Mesh | null = null;
  private railKey = '';
  private readonly railMat = new THREE.MeshStandardMaterial({ color: '#d8f8ff', emissive: CYAN, emissiveIntensity: 0.8, roughness: 0.2, metalness: 0.6, transparent: true, opacity: 1 });
  private readonly nodes: THREE.Group[] = [];
  private readonly nodeMat = new THREE.MeshBasicMaterial({ color: '#ffe060' });
  /** A ring round the rail's low end: get on here. */
  private readonly start = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.07, 8, 32), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 }));

  constructor(scene: THREE.Object3D) {
    scene.add(this.root, this.world);
    this.root.visible = false;
    this.root.add(this.light);
    // The head: a diamond and its two handles
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), this.headMat);
    diamond.castShadow = true;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), new THREE.MeshBasicMaterial({ color: '#ff5080' }));
    eye.position.z = -0.85;
    this.head.add(diamond, eye);
    const arm = new THREE.MeshBasicMaterial({ color: CYAN });
    for (const s of [-1, 1]) {
      const stick = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.06), arm);
      stick.position.x = s * 1.9;
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), arm);
      knob.position.x = s * 3.2;
      this.head.add(stick, knob);
    }
    this.root.add(this.head);
    // The body: beads along its trail, getting smaller toward its tail
    for (let i = 0; i < SEGS; i++) {
      const k = 1 - i / SEGS;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.75 * (0.35 + 0.65 * k), 12, 8), this.bodyMat);
      m.castShadow = true;
      this.root.add(m);
      this.beads.push(m);
    }
    this.start.visible = false;
    this.world.add(this.start);
    for (let i = 0; i < SPLINE.nodes.length; i++) {
      const g = new THREE.Group();
      const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), this.nodeMat);
      const handles = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 2.4), this.nodeMat);
      g.add(d, handles);
      g.visible = false;
      this.world.add(g);
      this.nodes.push(g);
    }
  }

  sync(b: Boss | null, time: number): void {
    const s = b?.spline;
    if (!b || !s || b.mode === 'dormant' || b.mode === 'dead') {
      this.root.visible = false;
      this.setRail(null);
      this.nodes.forEach((n) => (n.visible = false));
      this.start.visible = false;
      this.light.intensity = 0;
      return;
    }
    this.root.visible = true;
    this.head.position.set(s.head.x, s.head.y, s.head.z);
    // Facing the way it's going
    const prev = s.trail[1] ?? s.trail[0];
    if (prev) {
      const dx = s.head.x - prev.x, dz = s.head.z - prev.z;
      if (Math.hypot(dx, dz) > 0.01) this.head.rotation.y = Math.atan2(-dx, -dz);
    }
    this.head.rotation.z = Math.sin(time * 3) * 0.2;
    this.headMat.emissiveIntensity = b.flash > 0 ? 2 : 0.6;
    this.beads.forEach((m, i) => {
      const p = s.trail[Math.min(s.trail.length - 1, i + 1)] ?? s.head;
      m.position.set(p.x, p.y + Math.sin(time * 4 + i * 0.5) * 0.08, p.z);
      m.visible = s.trail.length > 0;
    });
    this.light.position.set(s.head.x, s.head.y, s.head.z);
    this.light.intensity = 3 + (b.flash > 0 ? 6 : 0);
    // Its rail
    this.setRail(s.rail ? s.rail.points : null);
    const fading = railFading(s);
    this.railMat.opacity = fading ? 0.35 + 0.65 * Math.abs(Math.sin(time * 14)) : 1;
    const p0 = s.rail?.points[0];
    this.start.visible = !!p0 && b.mode !== 'rain' && s.nodes.some((n) => n.alive);
    if (p0) {
      const p1 = s.rail!.points[1] ?? p0;
      this.start.position.set(p0.x, p0.y, p0.z);
      this.start.lookAt(p1.x, p1.y, p1.z);
      this.start.scale.setScalar(1 + 0.25 * Math.sin(time * 6));
    }
    this.nodes.forEach((g, i) => {
      const n = s.nodes[i];
      g.visible = !!n && n.alive;
      if (!n) return;
      g.position.set(n.pos.x, n.pos.y + 0.15, n.pos.z);
      g.rotation.y = time * 2 + i;
    });
  }

  /** Its rail's tube, rebuilt when it changes (it grows as it's laid). */
  private setRail(points: { x: number; y: number; z: number }[] | null): void {
    const key = points ? `${points.length}:${points.at(-1)!.x.toFixed(2)},${points.at(-1)!.z.toFixed(2)}` : '';
    if (key === this.railKey) return;
    this.railKey = key;
    if (this.railMesh) {
      this.railMesh.geometry.dispose();
      this.railMesh.removeFromParent();
      this.railMesh = null;
    }
    if (!points || points.length < 2) return;
    // (thick, as the yard's are: its top's the line you ride)
    const r = GRIND.radius * 1.1;
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p.x, p.y - (r - 0.05), p.z)));
    this.railMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(4, points.length * 3), r, 12, false), this.railMat);
    this.world.add(this.railMesh);
  }
}
