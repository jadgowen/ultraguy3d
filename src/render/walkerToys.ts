// SCALE's town, the walker's toys and CULL's: the car (or tree) its beam has hold of, the ones it's thrown,
// the beam, the outline on what it would pick up, and CULL's drop-ships (black, white trim, red eyes) with the
// red beam they bring their machines down in.
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import type { MiniSpec } from '../game/minicity';
import { type Dropship, DROPSHIP } from '../game/dropship';
import { flick, throb } from './calm';

/** A car or a tree, as the town draws them (src/render/minicity.ts), in a group of its own. */
function toy(spec: MiniSpec): THREE.Group {
  const g = new THREE.Group();
  const box = (w: number, h: number, d: number, colour: string, y: number, z = 0, shiny = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: colour, roughness: shiny ? 0.3 : 0.8, metalness: shiny ? 0.3 : 0 }));
    m.position.set(0, y + h / 2, z);
    g.add(m);
  };
  const { w, d, h } = spec;
  if (spec.kind === 'tree') {
    box(0.16, h * 0.45, 0.16, '#6a4a30', 0);
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: spec.colour, roughness: 0.9, flatShading: true }));
    crown.scale.set(w, h * 0.68, d);
    crown.position.y = h * 0.35 + h * 0.34;
    g.add(crown);
  } else {
    box(w, h * 0.5, d, spec.colour, 0.06, 0, true);
    box(w * 0.9, h * 0.42, d * 0.55, '#2a3444', h * 0.5 + 0.06, -d * 0.05);
    box(w * 1.04, 0.12, d * 0.85, '#141418', 0);
  }
  // (Held by its middle)
  for (const c of g.children) c.position.y -= h / 2;
  return g;
}

function disposeTree(o: THREE.Object3D): void {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    m.geometry?.dispose();
    (m.material as THREE.Material | undefined)?.dispose?.();
  });
  o.removeFromParent();
}

export class WalkerToys {
  private readonly root = new THREE.Group();
  private carried: { spec: MiniSpec; mesh: THREE.Group } | null = null;
  private readonly thrown = new Map<object, THREE.Group>();
  private readonly beam: THREE.Mesh;
  private readonly outline: THREE.LineSegments;
  private readonly ships = new Map<Dropship, { g: THREE.Group; hull: THREE.MeshStandardMaterial; beam: THREE.Mesh; eyes: THREE.MeshBasicMaterial }>();

  constructor(parent: THREE.Object3D) {
    parent.add(this.root);
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.4, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.beam.visible = false;
    this.outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)),
      new THREE.LineBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0.9, depthTest: false }),
    );
    this.outline.renderOrder = 5;
    this.outline.visible = false;
    this.root.add(this.beam, this.outline);
  }

  /** What the next salvo of rockets is for: a bracket on each, turning as it takes hold. */
  private readonly marked: THREE.Sprite[] = [];
  marks(at: readonly { x: number; y: number; z: number }[], time: number): void {
    while (this.marked.length < at.length) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: bracket(), color: '#ff8a30', transparent: true, depthTest: false, depthWrite: false, fog: false }));
      m.renderOrder = 7;
      m.visible = false;
      this.marked.push(m);
      this.root.add(m);
    }
    this.marked.forEach((m, i) => {
      const p = at[i];
      if (!p) { m.visible = false; return; }
      if (!m.visible) m.userData.since = time;
      const k = Math.min(1, (time - m.userData.since) / 0.18);
      m.visible = true;
      m.position.set(p.x, p.y, p.z);
      m.scale.setScalar(2.2 + (1 - k) * 3);
      m.material.rotation = (1 - k) * 1.2;
      m.material.opacity = 0.35 + k * 0.5;
    });
  }

  /**
   * Each frame: `target`, what the beam would pick up (outlined); `carried`, what it has (pulled in along the
   * beam from `from` as `k` goes 0 to 1), held at `hold`; `thrown`, in the air; `arm`, where the beam comes from.
   */
  sync(
    target: MiniSpec | null,
    carried: { spec: MiniSpec; k: number; from: Vec3 } | null,
    hold: Vec3,
    arm: Vec3,
    thrown: readonly { spec: MiniSpec; pos: Vec3; vel: Vec3; spin: number }[],
    ships: readonly Dropship[],
    time: number,
  ): void {
    // What it'd pick up: outlined, pulsing
    this.outline.visible = !!target;
    if (target) {
      const s = 1.15 + Math.sin(time * 8) * 0.05;
      this.outline.position.set(target.pos.x, target.pos.y + target.h / 2, target.pos.z);
      this.outline.scale.set(target.w * s, target.h * s, target.d * s);
      this.outline.rotation.y = target.turn ? Math.PI / 2 : 0;
    }
    // What it has
    if (carried?.spec !== this.carried?.spec) {
      if (this.carried) {
        // (Thrown: it goes on as one of those; let go of here)
        disposeTree(this.carried.mesh);
        this.carried = null;
      }
      if (carried) {
        const mesh = toy(carried.spec);
        this.root.add(mesh);
        this.carried = { spec: carried.spec, mesh };
      }
    }
    if (carried && this.carried) {
      const k = 1 - (1 - carried.k) ** 3;
      const m = this.carried.mesh;
      m.position.set(carried.from.x + (hold.x - carried.from.x) * k, carried.from.y + (hold.y - carried.from.y) * k, carried.from.z + (hold.z - carried.from.z) * k);
      m.rotation.set(Math.sin(time * 2.3) * 0.15, time * 0.8, Math.sin(time * 1.7) * 0.12);
      // Bigger the closer it comes (it's a toy: up close it reads)
      m.scale.setScalar(1 + k);
      // The beam, from the arm to it
      const to = m.position;
      const dx = to.x - arm.x, dy = to.y - arm.y, dz = to.z - arm.z;
      const l = Math.hypot(dx, dy, dz);
      this.beam.visible = true;
      this.beam.position.set(arm.x, arm.y, arm.z);
      this.beam.lookAt(to.x, to.y, to.z);
      this.beam.scale.set(1 + Math.sin(time * 30) * 0.15, 1 + Math.sin(time * 30) * 0.15, l);
      (this.beam.material as THREE.MeshBasicMaterial).opacity = carried.k < 1 ? 0.7 : 0.25 + Math.sin(time * 12) * 0.08;
    } else this.beam.visible = false;
    // Thrown, tumbling
    const live = new Set<object>(thrown);
    for (const [key, mesh] of this.thrown) {
      if (!live.has(key)) {
        disposeTree(mesh);
        this.thrown.delete(key);
      }
    }
    for (const t of thrown) {
      let mesh = this.thrown.get(t);
      if (!mesh) {
        mesh = toy(t.spec);
        mesh.scale.setScalar(2);
        this.root.add(mesh);
        this.thrown.set(t, mesh);
      }
      mesh.position.set(t.pos.x, t.pos.y, t.pos.z);
      mesh.rotation.set(t.spin, t.spin * 0.6, 0);
    }
    this.syncShips(ships, time);
  }

  private syncShips(ships: readonly Dropship[], time: number): void {
    const live = new Set(ships);
    for (const [d, s] of this.ships) {
      if (!live.has(d)) {
        disposeTree(s.g);
        this.ships.delete(d);
      }
    }
    for (const d of ships) {
      let s = this.ships.get(d);
      if (!s) {
        s = this.buildShip();
        this.ships.set(d, s);
      }
      s.g.position.set(d.pos.x, d.pos.y, d.pos.z);
      s.g.rotation.set(0, d.yaw, 0);
      s.g.rotateZ(Math.sin(d.roll) * 0.9 + (d.mode === 'falling' ? d.roll : 0));
      s.hull.emissive.set(d.flash > 0 ? '#ffffff' : d.mode === 'falling' ? '#ff4010' : '#000000');
      s.hull.emissiveIntensity = d.flash > 0 ? 1 : d.mode === 'falling' ? 0.22 + throb(time, 30) * 0.12 : 0;
      // Its eyes: red, and flickering when it's hurt
      const hurt = 1 - d.hp / DROPSHIP.hp;
      s.eyes.color.setRGB(1, 0.16, 0.22).multiplyScalar(flick(hurt * 0.4) ? 0.2 : 1);
      // The beam it brings them down in
      s.beam.visible = d.mode === 'drop' && d.dropped < d.spec.kinds.length;
      if (s.beam.visible) {
        const len = d.pos.y - d.spec.at.y;
        s.beam.scale.set(1 + Math.sin(time * 20) * 0.08, len, 1 + Math.sin(time * 20) * 0.08);
        (s.beam.material as THREE.MeshBasicMaterial).opacity = 0.22 + Math.sin(time * 9) * 0.06;
      }
    }
  }

  private buildShip() {
    const g = new THREE.Group();
    const hull = new THREE.MeshStandardMaterial({ color: '#0e0e16', roughness: 0.35, metalness: 0.5, emissive: '#000000' });
    const trim = new THREE.MeshStandardMaterial({ color: '#f4f4ff', roughness: 0.4 });
    const eyes = new THREE.MeshBasicMaterial({ color: '#ff2a3a' });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      g.add(m);
      return m;
    };
    // A long black body (its nose to -z), wings, two engine pods, a white stripe, a red eye in its nose
    add(new THREE.BoxGeometry(2.6, 1.6, 7), hull, 0, 0, 0);
    add(new THREE.BoxGeometry(1.8, 1.1, 2), hull, 0, 0.2, -4.2);
    add(new THREE.BoxGeometry(9, 0.3, 2.4), hull, 0, 0.1, 0.8);
    add(new THREE.BoxGeometry(2.7, 0.2, 7.1), trim, 0, 0.6, 0);
    for (const x of [-4.2, 4.2]) {
      add(new THREE.CylinderGeometry(0.7, 0.7, 2.8, 10).rotateX(Math.PI / 2), hull, x, 0, 1);
      add(new THREE.CircleGeometry(0.6, 10), eyes, x, 0, 2.42);
    }
    add(new THREE.BoxGeometry(1.4, 0.3, 0.08), eyes, 0, 0.25, -5.22);
    // The hatch under it, lit
    add(new THREE.BoxGeometry(1.6, 0.1, 2.2), eyes, 0, -0.82, 0.4);
    const beam = add(
      new THREE.CylinderGeometry(0.8, 2.6, 1, 16, 1, true).translate(0, -0.5, 0),
      new THREE.MeshBasicMaterial({ color: '#ff3a4a', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      0, -0.8, 0.4,
    );
    beam.visible = false;
    this.root.add(g);
    return { g, hull, beam, eyes };
  }

  dispose(): void {
    for (const s of this.ships.values()) disposeTree(s.g);
    for (const m of this.thrown.values()) disposeTree(m);
    if (this.carried) disposeTree(this.carried.mesh);
    disposeTree(this.root);
  }
}

let bracketTex: THREE.CanvasTexture | null = null;
/** Four corners of a square, and a dot. */
function bracket(): THREE.CanvasTexture {
  if (bracketTex) return bracketTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.strokeStyle = g.fillStyle = '#ffffff';
  g.lineWidth = 7;
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    g.beginPath();
    g.moveTo(64 + x * 50, 64 + y * 24);
    g.lineTo(64 + x * 50, 64 + y * 50);
    g.lineTo(64 + x * 24, 64 + y * 50);
    g.stroke();
  }
  g.fillRect(60, 60, 8, 8);
  return (bracketTex = new THREE.CanvasTexture(c));
}
