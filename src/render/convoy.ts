// Rivet's convoy, drawn (Mission 2): his teal tow truck with its crane arm in front, Black Jared's food
// truck behind. Both flash when hit, and their wheels turn as they drive.
import * as THREE from 'three';
import type { Convoy } from '../game/convoy';
import { truck } from './story';

const mat = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3, ...o });

function box(parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Rivet's tow truck: a teal cab, a flatbed, the crane arm and its hook, an orange light bar. Faces -Z. */
function towTruck(): THREE.Group {
  const root = new THREE.Group();
  const teal = mat('#2aa8a0', { metalness: 0.4, roughness: 0.4 });
  const steel = mat('#9aa3ad', { metalness: 0.8, roughness: 0.3 });
  box(root, 2.0, 1.7, 1.6, teal, 0, 1.35, -1.5); // the cab
  box(root, 1.8, 0.55, 0.05, mat('#8fc8e8', { metalness: 0.6, roughness: 0.1 }), 0, 1.7, -2.31); // windscreen
  box(root, 2.0, 0.5, 3.0, teal, 0, 0.75, 0.8); // the bed
  box(root, 2.06, 0.14, 4.7, mat('#f2b233'), 0, 0.95, -0.15); // a stripe
  // The crane: a post and an arm reaching back, a hook on a chain
  box(root, 0.3, 1.6, 0.3, steel, 0, 1.8, 0.4);
  const arm = box(root, 0.22, 0.22, 2.4, steel, 0, 2.45, 1.4);
  arm.rotation.x = -0.35;
  box(root, 0.04, 0.8, 0.04, mat('#333'), 0, 1.75, 2.45);
  box(root, 0.25, 0.25, 0.1, steel, 0, 1.3, 2.45);
  // The light bar on the roof
  box(root, 1.4, 0.16, 0.3, mat('#ff8a20', { emissive: '#ff6a00', emissiveIntensity: 1.2 }), 0, 2.28, -1.5);
  const tyre = mat('#111', { roughness: 0.9, metalness: 0 });
  for (const x of [-0.9, 0.9]) {
    for (const z of [-1.5, 1.4]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16), tyre);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.42, z);
      w.name = 'wheel';
      root.add(w);
    }
  }
  return root;
}

export class ConvoyMeshes {
  private readonly trucks: THREE.Group[];
  /** Each truck's own materials (for the hit flash). */
  private readonly mats: THREE.MeshStandardMaterial[][];
  private flashing = false;
  private readonly rolled: number[] = [0, 0];
  private readonly last: THREE.Vector3[] = [new THREE.Vector3(), new THREE.Vector3()];

  constructor(root: THREE.Object3D) {
    this.trucks = [towTruck(), truck()];
    this.mats = this.trucks.map((t) => {
      const list: THREE.MeshStandardMaterial[] = [];
      t.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial)) return;
        o.material = o.material.clone();
        list.push(o.material);
        o.castShadow = true;
      });
      return list;
    });
    for (const t of this.trucks) {
      t.visible = false;
      root.add(t);
    }
  }

  sync(c: Convoy | null, time: number): void {
    if (!c) {
      for (const t of this.trucks) t.visible = false;
      return;
    }
    c.vehicles.forEach((v, i) => {
      const t = this.trucks[i];
      t.visible = true;
      t.position.set(v.pos.x, v.pos.y, v.pos.z);
      t.rotation.y = v.yaw;
      // The wheels roll as far as it moved; a little bounce while driving
      const moved = t.position.distanceTo(this.last[i]);
      this.last[i].copy(t.position);
      if (moved < 1) this.rolled[i] += moved / 0.42;
      t.traverse((o) => {
        if (o.name === 'wheel') o.rotation.x = this.rolled[i];
      });
      t.position.y += c.moving ? Math.abs(Math.sin(time * 9 + i)) * 0.04 : 0;
    });
    const flash = c.flash > 0;
    if (flash !== this.flashing) {
      this.flashing = flash;
      for (const list of this.mats) for (const m of list) m.emissive.set(flash ? '#ff4030' : '#000000');
      if (!flash) this.restoreGlow();
    }
  }

  /** Lights that glow on their own glow again after a flash. */
  private restoreGlow(): void {
    for (const list of this.mats) {
      for (const m of list) {
        const c = m.color.getHexString();
        if (c === 'ff8a20') m.emissive.set('#ff6a00');
        if (c === 'ffe9b0') m.emissive.set('#ffb84a');
        if (m.map) m.emissive.set('#ffffff');
      }
    }
  }
}
