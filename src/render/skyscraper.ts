// RAY's tower, dressed inside (Mission 4): rows of light panels on the ceilings, so a floor reads as a room
// and not as open night (no light reaches the underside of a slab). A panel goes only where there's slab
// over it (not over the stairwells, the atrium, the holes). Each floor's panels belong to the floor above's
// slab, and go when CULL deletes that floor.
import * as THREE from 'three';
import type { Level } from '../game/level';

export interface SkyscraperSpec {
  /** Floor to floor, and how many. */
  storey: number;
  floors: number;
  /** The slabs' thickness (a ceiling is this far under the floor above). */
  slab: number;
  /** The inside of the tower: where panels can go. */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** The floors' groups: `${prefix}${n}`. */
  prefix: string;
}

const EVERY = 4;

export class SkyscraperDressing {
  private readonly byGroup = new Map<string, THREE.InstancedMesh>();

  constructor(scene: THREE.Object3D, level: Level, spec: SkyscraperSpec) {
    const geo = new THREE.BoxGeometry(1.4, 0.06, 0.7);
    const mat = new THREE.MeshBasicMaterial({ color: '#fff4d8' });
    const rim = new THREE.MeshStandardMaterial({ color: '#8a8478', roughness: 0.6 });
    const rimGeo = new THREE.BoxGeometry(1.6, 0.04, 0.9);
    const dummy = new THREE.Object3D();
    for (let n = 1; n < spec.floors; n++) {
      const group = `${spec.prefix}${n}`;
      const y = n * spec.storey - spec.slab;
      const slabs = level.blocks.filter((b) => b.group === group && Math.abs(b.min.y - y) < 0.01);
      const spots: THREE.Vector3[] = [];
      for (let x = spec.x0 + EVERY / 2; x < spec.x1; x += EVERY) {
        for (let z = spec.z0 + EVERY / 2; z < spec.z1; z += EVERY) {
          const over = slabs.some((b) => x - 0.8 > b.min.x && x + 0.8 < b.max.x && z - 0.45 > b.min.z && z + 0.45 < b.max.z);
          if (over) spots.push(new THREE.Vector3(x, y - 0.04, z));
        }
      }
      if (!spots.length) continue;
      const lamps = new THREE.InstancedMesh(geo, mat, spots.length);
      const rims = new THREE.InstancedMesh(rimGeo, rim, spots.length);
      spots.forEach((p, i) => {
        dummy.position.copy(p);
        dummy.updateMatrix();
        lamps.setMatrixAt(i, dummy.matrix);
        dummy.position.y += 0.02;
        dummy.updateMatrix();
        rims.setMatrixAt(i, dummy.matrix);
      });
      lamps.add(rims); // (both in world terms: the lamps sit at the origin)
      scene.add(lamps);
      this.byGroup.set(group, lamps);
    }
  }

  /** A floor's gone: its ceiling lights with it. */
  culled(group: string): void {
    const m = this.byGroup.get(group);
    if (m) m.visible = false;
  }

  restored(group: string): void {
    const m = this.byGroup.get(group);
    if (m) m.visible = true;
  }
}
