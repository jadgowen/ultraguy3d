// POINT OF VIEW's second half, drawn (src/game/illusion.ts): the Studio's painted toy blocks (with, while you hold
// one, a frame on the floor where it'd land) and the marks that want one (a ghost of how big); the Life Class's
// wooden mannequins, a new pose every time you look back, and the discs they pose on; the glass, a pane in a gilt
// frame, and its stones; and the road down out of the sky, flipping up and away behind you a slab at a time, with the
// rings where VANTAGE's strikes are coming down.
import * as THREE from 'three';
import type { Box, Vec3 } from '../game/collision';
import { FOLD, GLASS, type IllusionSpec, MODEL, type Model, type Toy } from '../game/illusion';
import type { Sim } from '../game/sim';
import { throb } from './calm';

const EDGE = '#a87890', ROSE = '#ff8ab8', WOOD = ['#d8a468', '#c08848', '#8a5a30'];

/** A toy block's side: a painted border and a letter. */
function toyFace(colour: string, mark: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff6e8';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = colour;
  g.lineWidth = 30;
  g.strokeRect(15, 15, 226, 226);
  g.fillStyle = colour;
  g.font = 'bold 150px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(mark, 128, 138);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** How a mannequin holds itself: arms (out, forward, elbow), each side; legs (forward, knee), each side; its lean, its head's tilt. */
type Pose = { al: [number, number, number]; ar: [number, number, number]; ll: [number, number]; lr: [number, number]; lean: number; head: number };
const POSES: Pose[] = [
  { al: [0.1, 0.05, 0.1], ar: [0.1, 0.05, 0.1], ll: [0, 0], lr: [0, 0], lean: 0, head: 0 },
  { al: [0.15, 1.5, 0.2], ar: [0.15, 1.35, 0.3], ll: [0.7, 0.5], lr: [-0.6, 0.3], lean: 0.25, head: 0.15 },
  { al: [0.2, -0.7, 0.6], ar: [0.35, 2.5, 0.3], ll: [-0.6, 0.6], lr: [0.6, 0.2], lean: 0.15, head: -0.3 },
  { al: [1.4, 0.2, 1.2], ar: [1.2, 0.3, 1.3], ll: [0.5, 0.9], lr: [-0.3, 0.1], lean: 0.35, head: 0.4 },
  { al: [0.2, 1.7, 1.4], ar: [0.1, -0.5, 0.4], ll: [-0.7, 0.9], lr: [0.8, 0.7], lean: 0.3, head: 0 },
  { al: [0.1, 1.9, 0], ar: [0.1, 1.9, 0], ll: [0.3, 0.2], lr: [-0.5, 0.4], lean: 0.1, head: -0.35 },
];
/** On its mark: a dancer; a thinker; an archer. */
const SET: Pose[] = [
  { al: [2.6, 0.2, 0.5], ar: [1.5, 0.3, 0.3], ll: [0, 0], lr: [-1.1, 0.7], lean: 0.15, head: -0.3 },
  { al: [1.55, 0.1, 0], ar: [1.4, 0.6, 2], ll: [0.4, 0.2], lr: [-0.4, 0], lean: -0.05, head: 0.1 },
];

class Mannequin {
  readonly root = new THREE.Group();
  private readonly spine = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly arms: { s: THREE.Group; e: THREE.Group }[] = [];
  private readonly legs: { h: THREE.Group; k: THREE.Group }[] = [];

  constructor(mats: THREE.Material[], geo: { ball: THREE.BufferGeometry; limb: THREE.BufferGeometry }) {
    const put = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, y: number, s: [number, number, number], x = 0) => {
      const q = new THREE.Mesh(g, m);
      q.position.set(x, y, 0);
      q.scale.set(...s);
      q.castShadow = true;
      p.add(q);
    };
    this.root.add(this.spine);
    this.spine.position.y = 0.92;
    put(this.spine, geo.ball, mats[0], 0, [0.17, 0.13, 0.13]);
    put(this.spine, geo.ball, mats[2], 0.14, [0.08, 0.08, 0.08]);
    put(this.spine, geo.ball, mats[0], 0.4, [0.21, 0.25, 0.15]);
    put(this.spine, geo.ball, mats[2], 0.66, [0.055, 0.07, 0.055]);
    this.head.position.y = 0.7;
    this.spine.add(this.head);
    put(this.head, geo.ball, mats[0], 0.13, [0.105, 0.155, 0.12]);
    for (const x of [-1, 1]) {
      const s = new THREE.Group(), e = new THREE.Group(), h = new THREE.Group(), k = new THREE.Group();
      s.position.set(x * 0.24, 0.54, 0);
      e.position.y = -0.3;
      put(s, geo.ball, mats[2], 0, [0.065, 0.065, 0.065]);
      put(s, geo.limb, mats[1], -0.16, [0.05, 0.26, 0.05]);
      put(e, geo.ball, mats[2], 0, [0.05, 0.05, 0.05]);
      put(e, geo.limb, mats[1], -0.15, [0.042, 0.25, 0.042]);
      put(e, geo.ball, mats[0], -0.32, [0.035, 0.075, 0.055]);
      s.add(e);
      this.spine.add(s);
      this.arms.push({ s, e });
      h.position.set(x * 0.1, 0.88, 0);
      k.position.y = -0.43;
      put(h, geo.ball, mats[2], 0, [0.075, 0.075, 0.075]);
      put(h, geo.limb, mats[1], -0.21, [0.065, 0.36, 0.065]);
      put(k, geo.ball, mats[2], 0, [0.058, 0.058, 0.058]);
      put(k, geo.limb, mats[1], -0.2, [0.05, 0.34, 0.05]);
      put(k, geo.ball, mats[0], -0.415, [0.055, 0.035, 0.12]);
      h.add(k);
      this.root.add(h);
      this.legs.push({ h, k });
    }
  }

  pose(q: Pose): void {
    this.spine.rotation.x = -q.lean;
    this.head.rotation.set(q.lean * 0.6, 0, q.head);
    [q.al, q.ar].forEach((a, i) => {
      this.arms[i].s.rotation.set(a[1], 0, (i ? 1 : -1) * a[0]);
      this.arms[i].e.rotation.x = a[2];
    });
    [q.ll, q.lr].forEach((l, i) => {
      this.legs[i].h.rotation.x = l[0];
      this.legs[i].k.rotation.x = -l[1];
    });
  }
}

export class IllusionMeshes {
  private readonly root = new THREE.Group();
  private readonly cube = new THREE.BoxGeometry(1, 1, 1);
  private readonly edges = new THREE.EdgesGeometry(this.cube);
  private readonly ball = new THREE.SphereGeometry(1, 16, 12);
  private readonly limb = new THREE.CylinderGeometry(1, 0.8, 1, 10);
  private readonly flat = new THREE.RingGeometry(0.88, 1, 48);
  private readonly disc = new THREE.CylinderGeometry(1, 1.06, 0.08, 40);
  private readonly tall = new THREE.CylinderGeometry(1, 1, 30, 24, 1, true);
  private readonly made: { dispose(): void }[] = [this.cube, this.edges, this.ball, this.limb, this.flat, this.disc, this.tall];
  private readonly toys: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[];
  private readonly land: THREE.LineSegments;
  private readonly drop: THREE.LineSegments;
  private readonly wants: { ghost: THREE.LineSegments; pad: THREE.Mesh; mat: THREE.MeshBasicMaterial; box: Box; size: number }[];
  private readonly models: Mannequin[];
  private readonly discs: { mat: THREE.MeshStandardMaterial; ring: THREE.MeshBasicMaterial }[];
  private readonly frame = new THREE.Group();
  private readonly pane: THREE.MeshBasicMaterial;
  private readonly stones: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; k: number }[];
  private readonly road: { hinge: THREE.Group; t: number }[];
  private readonly strikes: { ring: THREE.Mesh; column: THREE.Mesh }[];
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly columnMat: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Object3D, private readonly spec: IllusionSpec) {
    scene.add(this.root);
    const own = <T extends { dispose(): void }>(q: T): T => { this.made.push(q); return q; };
    const line = own(new THREE.LineBasicMaterial({ color: EDGE }));
    const glow = own(new THREE.LineBasicMaterial({ color: ROSE, transparent: true, opacity: 0.9, depthTest: false }));
    this.toys = spec.toys.map((t, i) => {
      const mat = own(new THREE.MeshStandardMaterial({ map: own(toyFace(t.colour, 'ABC'[i % 3])), roughness: 0.5, emissive: t.colour, emissiveIntensity: 0.06 }));
      const mesh = new THREE.Mesh(this.cube, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      this.root.add(mesh);
      return { mesh, mat };
    });
    this.land = new THREE.LineSegments(this.edges, glow);
    this.drop = new THREE.LineSegments(this.edges, glow);
    this.land.renderOrder = this.drop.renderOrder = 5;
    this.root.add(this.land, this.drop);
    this.wants = spec.marks.map((m) => {
      const mat = own(new THREE.MeshBasicMaterial({ color: ROSE, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
      const pad = new THREE.Mesh(this.flat, mat);
      pad.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
      pad.position.set((m.box.min.x + m.box.max.x) / 2, m.box.max.y + 0.05, (m.box.min.z + m.box.max.z) / 2);
      pad.scale.setScalar((m.box.max.x - m.box.min.x) / 2);
      const ghost = new THREE.LineSegments(this.edges, own(new THREE.LineBasicMaterial({ color: ROSE, transparent: true, opacity: 0.7 })));
      ghost.position.copy(pad.position).setY(m.box.max.y + m.size / 2);
      ghost.scale.setScalar(m.size);
      this.root.add(pad, ghost);
      return { ghost, pad, mat, box: m.box, size: m.size };
    });
    // Mannequins, and where they pose
    const wood = WOOD.map((c, i) => own(new THREE.MeshStandardMaterial({ color: c, roughness: 0.45 + i * 0.1 })));
    this.models = spec.models.map(() => {
      const m = new Mannequin(wood, { ball: this.ball, limb: this.limb });
      this.root.add(m.root);
      return m;
    });
    this.discs = spec.poses.map((k) => {
      const mat = own(new THREE.MeshStandardMaterial({ color: '#f8e8d8', roughness: 0.6, emissive: ROSE, emissiveIntensity: 0.1 }));
      const ring = own(new THREE.MeshBasicMaterial({ color: ROSE, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }));
      const d = new THREE.Mesh(this.disc, mat), r = new THREE.Mesh(this.flat, ring);
      d.position.set(k.at.x, k.at.y + 0.01, k.at.z);
      d.scale.set(MODEL.mark, 0.6, MODEL.mark);
      d.receiveShadow = true;
      r.position.set(k.at.x, k.at.y + 0.05, k.at.z);
      r.rotation.x = -Math.PI / 2;
      r.scale.setScalar(MODEL.mark * 1.25);
      this.root.add(d, r);
      return { mat, ring };
    });
    // The glass: a gilt frame, and what you can see of the pane
    const gilt = own(new THREE.MeshStandardMaterial({ color: '#e0b050', roughness: 0.35, metalness: 0.5, emissive: '#e0a030', emissiveIntensity: 0.25 }));
    const bar = (w: number, h: number, x: number, y: number) => {
      const m = new THREE.Mesh(this.cube, gilt);
      m.scale.set(w, h, 0.22);
      m.position.set(x, y, 0);
      m.castShadow = true;
      this.frame.add(m);
    };
    const { w, h } = GLASS;
    bar(w + 0.5, 0.25, 0, h / 2 + 0.12);
    bar(w + 0.5, 0.25, 0, -h / 2 - 0.12);
    bar(0.25, h, w / 2 + 0.12, 0);
    bar(0.25, h, -w / 2 - 0.12, 0);
    this.pane = own(new THREE.MeshBasicMaterial({ color: '#bfe8ff', transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }));
    const sheet = new THREE.Mesh(this.cube, this.pane);
    sheet.scale.set(w, h, 0.02);
    this.frame.add(sheet);
    this.root.add(this.frame);
    this.stones = spec.glass.stones.map((b) => {
      const mat = own(new THREE.MeshStandardMaterial({ color: '#c8ecff', roughness: 0.3, emissive: '#80c8f0', emissiveIntensity: 0.25, transparent: true }));
      const mesh = new THREE.Mesh(this.cube, mat);
      fit(mesh, b);
      mesh.add(new THREE.LineSegments(this.edges, line));
      this.root.add(mesh);
      return { mesh, mat, k: 0 };
    });
    // The road, a slab at a time, each on a hinge along its far edge
    const slab = own(new THREE.MeshStandardMaterial({ color: '#f4c8b8', roughness: 0.6 })), under = own(new THREE.MeshStandardMaterial({ color: '#c890b0', roughness: 0.6 }));
    this.road = spec.fold.pieces.map((b, i) => {
      const hinge = new THREE.Group(), m = new THREE.Mesh(this.cube, i % 2 ? slab : under);
      hinge.position.set((b.min.x + b.max.x) / 2, b.max.y, b.min.z);
      m.scale.set(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
      m.position.set(0, -m.scale.y / 2, m.scale.z / 2);
      m.receiveShadow = m.castShadow = true;
      m.add(new THREE.LineSegments(this.edges, line));
      hinge.add(m);
      this.root.add(hinge);
      return { hinge, t: 0 };
    });
    this.ringMat = own(new THREE.MeshBasicMaterial({ color: '#ff4070', transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    this.columnMat = own(new THREE.MeshBasicMaterial({ color: '#ff6a98', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.strikes = spec.fold.strikes.map((at) => {
      const ring = new THREE.Mesh(this.flat, this.ringMat), column = new THREE.Mesh(this.tall, this.columnMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(at.x, at.y + 0.07, at.z);
      column.position.set(at.x, at.y + 15, at.z);
      column.scale.set(FOLD.strike.radius, 1, FOLD.strike.radius);
      this.root.add(ring, column);
      return { ring, column };
    });
  }

  sync(sim: Sim, dt: number): void {
    const time = sim.time;
    let held: Toy | null = null;
    sim.toys.forEach((t, i) => {
      const q = this.toys[i];
      if (!q) return;
      if (t.held) held = t;
      fit(q.mesh, t.box);
      q.mat.emissiveIntensity = t.held ? 0.18 + 0.06 * Math.sin(time * 6) : 0.06;
      q.mesh.castShadow = !t.held;
    });
    // Where it'd come down: a frame round it, and one on whatever's under it
    this.land.visible = this.drop.visible = false;
    if (held) {
      const t = held as Toy, b = t.box;
      this.drop.visible = t.fits;
      fit(this.drop, b);
      this.drop.scale.multiplyScalar(1.015);
      let top = -Infinity;
      for (const s of sim.solids) if (s.max.x > b.min.x && s.min.x < b.max.x && s.max.z > b.min.z && s.min.z < b.max.z && s.max.y <= b.min.y + 0.05) top = Math.max(top, s.max.y);
      if (t.fits && top > b.min.y - 40) {
        this.land.visible = true;
        this.land.position.set((b.min.x + b.max.x) / 2, top + 0.03, (b.min.z + b.max.z) / 2);
        this.land.scale.set(t.size, 0.02, t.size);
      }
    }
    this.wants.forEach((k, i) => {
      const done = sim.marksSet[i];
      k.ghost.visible = !done;
      k.mat.opacity = done ? 0.25 : 0.55 + 0.25 * Math.sin(time * 3);
    });
    sim.models.forEach((m, i) => this.model(m, this.models[i], i));
    this.discs.forEach((d, i) => {
      const at = this.spec.poses[i].at, on = sim.models.find((m) => !m.set && m.held > 0 && Math.hypot(m.pos.x - at.x, m.pos.z - at.z) < MODEL.mark);
      const k = sim.posed[i] ? 1 : on ? on.held / MODEL.pose : 0;
      d.mat.emissiveIntensity = 0.1 + k * 0.6;
      d.ring.opacity = sim.posed[i] ? 0.2 : 0.55 + 0.25 * Math.sin(time * 3) + k * 0.2;
    });
    const g = sim.glass;
    if (g) {
      this.frame.position.set(g.pos.x, g.pos.y + Math.sin(time * 1.3) * 0.05, g.pos.z);
      this.frame.rotation.z = Math.sin(time * 0.9) * 0.015;
      this.pane.opacity = 0.1 + 0.04 * Math.sin(time * 2);
      this.stones.forEach((s, i) => {
        const left = g.left[i];
        s.k += ((left > 0 ? 1 : 0) - s.k) * (1 - Math.exp(-(left > 0 ? 16 : 9) * dt));
        s.mesh.visible = s.k > 0.02;
        // (on its way out, it flickers: be off it)
        s.mat.opacity = s.k * (left > 0 && left < 0.8 ? 0.55 + 0.35 * throb(time, 30) : 0.95);
        s.mat.emissiveIntensity = left > 0 && left < 0.8 ? 0.6 : 0.25;
        s.mesh.castShadow = left > 0;
      });
    }
    const f = sim.fold;
    if (f) {
      this.road.forEach((r, i) => {
        const gone = i < f.gone, b = this.spec.fold.pieces[i];
        r.t = gone ? Math.min(1, r.t + dt / 0.75) : 0;
        r.hinge.visible = r.t < 1;
        const e = r.t * r.t * (3 - 2 * r.t);
        r.hinge.rotation.x = -e * 2.9;
        r.hinge.scale.setScalar(1 - e * 0.5);
        // (about to go: it shivers)
        const soon = f.on && !gone ? Math.max(0, 1 - (f.z - b.min.z) / 5) : 0;
        r.hinge.rotation.z = Math.sin(time * 38 + i) * 0.012 * Math.min(1, soon);
      });
      f.strikes.forEach((s, i) => {
        const q = this.strikes[i], t = s.t;
        q.ring.visible = t !== null && t > 0;
        q.column.visible = t !== null && t <= 0 && t > -FOLD.strike.show;
        if (q.ring.visible) q.ring.scale.setScalar(FOLD.strike.radius * (0.35 + 0.65 * (t! / FOLD.strike.warn)));
        if (q.column.visible) this.columnMat.opacity = 0.42 * (1 + t! / FOLD.strike.show);
      });
    }
  }

  private model(m: Model, q: Mannequin | undefined, i: number): void {
    if (!q) return;
    q.root.position.set(m.pos.x, m.pos.y + (m.set ? 0.04 : 0), m.pos.z);
    q.root.rotation.y = m.yaw;
    // (never the same twice: a new way of standing every stride, and every time you look back)
    q.pose(m.set ? SET[i % SET.length] : !m.awake ? POSES[0] : POSES[1 + ((Math.floor(m.stride / 1.1) + m.pose * 2 + i) % (POSES.length - 1))]);
  }

  /** Where a toy that's held has got to (for its sparkle). */
  static middle(b: Box): Vec3 {
    return { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 };
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const q of this.made) q.dispose();
  }
}

function fit(m: THREE.Object3D, b: Box): void {
  m.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
  m.scale.set(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
}
