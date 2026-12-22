// A whale. Off the coast there's a whole one, as big as a street: it comes up out of the sea beside you, hangs
// there running with water, and goes back in. Out in the void there's another, and all it ever got was its mesh:
// it swims over you slowly, a thing of lines, with nothing round it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Its body along z (nose at -z, 30 m of it): a ring of points at each station, a throat paler and grooved. */
function body(): THREE.BufferGeometry {
  const N = 34, M = 22, pos: number[] = [], col: number[] = [], idx: number[] = [];
  const back = new THREE.Color('#2c4250'), belly = new THREE.Color('#cfd6d4'), c = new THREE.Color();
  for (let i = 0; i <= N; i++) {
    const u = i / N, z = -15 + u * 30;
    // (blunt at the nose, deepest a third of the way back, thin at the tail)
    const r = 3.5 * Math.pow(Math.sin(Math.min(1, u * 1.9 + 0.04) * Math.PI * 0.5), 0.6) * (u < 0.38 ? 1 : 1 - Math.pow((u - 0.38) / 0.62, 1.25) * 0.93);
    for (let k = 0; k <= M; k++) {
      const a = (k / M) * Math.PI * 2, s = Math.sin(a), y = Math.cos(a);
      const under = Math.max(0, -y), groove = u < 0.5 ? under * 0.07 * Math.sin(a * 34) * (1 - u * 2) : 0;
      pos.push(s * r * 1.04 * (1 + groove), y * r * (y > 0 ? 0.86 : 0.95) * (1 + groove) + 0.7 * u * u, z);
      c.copy(back).lerp(belly, THREE.MathUtils.smoothstep(under, 0.28 + u * 0.4, 0.62 + u * 0.4)).multiplyScalar(0.92 + 0.16 * Math.sin(i * 7.3 + k * 3.1));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const a = i * (M + 1) + k, b = a + M + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A flipper or half a fluke: a swept blade, root at the origin, out along +x. */
function blade(len: number, wide: number, sweep: number, color: string): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], N = 9, c = new THREE.Color(color);
  for (let i = 0; i <= N; i++) {
    const u = i / N, w = wide * Math.pow(1 - u, 0.55) * (0.75 + 0.5 * Math.sin(Math.min(1, u * 2) * Math.PI)), z = sweep * u * u, t = 0.28 * (1 - u) + 0.03;
    for (const [dz, dy] of [[-w * 0.4, 0], [0, t], [w * 0.6, 0], [0, -t]]) { pos.push(u * len, dy, z + dz); col.push(c.r, c.g, c.b); }
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); idx.push(a, a + 4, b, b, a + 4, b + 4); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export class Whale {
  readonly root = new THREE.Group();
  private readonly tail = new THREE.Group();
  private readonly fins: THREE.Object3D[] = [];

  constructor(wire: boolean) {
    const mat = wire
      ? new THREE.MeshBasicMaterial({ color: '#7fdcf8', wireframe: true, transparent: true, opacity: 0.4, depthWrite: false })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.05, side: THREE.DoubleSide });
    this.root.add(new THREE.Mesh(body(), mat));
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(blade(7.5, 2.6, 3.4, '#3a5464').scale(s, 1, 1), mat);
      f.position.set(s * 2.9, -1.2, -6);
      this.root.add(f);
      this.fins.push(f);
    }
    const fluke = mergeGeometries([blade(5.4, 3, 2.6, '#2c4250'), blade(5.4, 3, 2.6, '#2c4250').scale(-1, 1, 1)])!;
    const fm = new THREE.Mesh(fluke, mat);
    this.tail.position.set(0, 0.9, 14.6);
    this.tail.add(fm);
    this.root.add(this.tail);
    if (!wire) {
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshStandardMaterial({ color: '#0a0c10', roughness: 0.1 }));
        eye.position.set(s * 3.1, 0.1, -10.6);
        this.root.add(eye);
      }
    }
  }

  /** Swimming: the tail beating, the fins rowing slowly. */
  swim(time: number, hard = 1): void {
    this.tail.rotation.x = Math.sin(time * 1.6) * 0.35 * hard;
    this.fins.forEach((f, i) => (f.rotation.z = (i ? 1 : -1) * (0.35 + Math.sin(time * 1.1) * 0.3) * -1));
  }
}
