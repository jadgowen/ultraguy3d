// Spikes at the bottom of a pit (the level's `spikes`): a bed of rusted steel spikes, close-set, each a
// little different, on a dark plate, so a fall in reads as a fall onto something.
import * as THREE from 'three';
import type { Box } from '../game/collision';

const GAP = 0.55;

export class SpikeMeshes {
  constructor(scene: THREE.Object3D, beds: readonly Box[]) {
    if (!beds.length) return;
    const places: THREE.Matrix4[] = [];
    // A steady scatter (the same every time): a hash of where it is
    const jitter = (x: number, z: number, k: number) => {
      const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
      return s - Math.floor(s);
    };
    const plateMat = new THREE.MeshStandardMaterial({ color: '#2a2622', metalness: 0.6, roughness: 0.7 });
    for (const b of beds) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(b.max.x - b.min.x, 0.15, b.max.z - b.min.z), plateMat);
      plate.position.set((b.min.x + b.max.x) / 2, b.min.y + 0.075, (b.min.z + b.max.z) / 2);
      plate.receiveShadow = true;
      scene.add(plate);
      const h = b.max.y - b.min.y;
      for (let x = b.min.x + GAP / 2; x < b.max.x; x += GAP) {
        for (let z = b.min.z + GAP / 2; z < b.max.z; z += GAP) {
          const px = x + (jitter(x, z, 1) - 0.5) * GAP * 0.5, pz = z + (jitter(x, z, 2) - 0.5) * GAP * 0.5;
          const tall = h * (0.7 + jitter(x, z, 3) * 0.4);
          const lean = new THREE.Euler((jitter(x, z, 4) - 0.5) * 0.25, jitter(x, z, 5) * Math.PI, (jitter(x, z, 6) - 0.5) * 0.25);
          places.push(new THREE.Matrix4().compose(new THREE.Vector3(px, b.min.y + 0.1 + tall / 2, pz), new THREE.Quaternion().setFromEuler(lean), new THREE.Vector3(1, tall, 1)));
        }
      }
    }
    const spikes = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.16, 1, 5),
      new THREE.MeshStandardMaterial({ color: '#c8c0b0', metalness: 0.7, roughness: 0.3, emissive: '#4a2418', emissiveIntensity: 0.4 }),
      places.length,
    );
    places.forEach((m, i) => spikes.setMatrixAt(i, m));
    spikes.castShadow = true;
    spikes.frustumCulled = false;
    scene.add(spikes);
  }
}
