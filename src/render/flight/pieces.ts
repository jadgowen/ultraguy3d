// Bits and pieces of the finished world, small enough to carry off: a cottage on its square of green, a tree, a
// street lamp on its cobbles, a length of railway, the top of the clock tower, a flight of steps. They're what
// the Collector has in its hold (src/render/flight/ship.ts), and what's adrift in the void
// (src/render/flight/world.ts): the world CULL took apart. Each is one geometry with its colours in it, a few
// metres across, standing on y 0, its underside torn.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chamfer, plate, rod, turned } from '../armour';

/** Gathers shapes, each in a colour, into one. */
export class Pile {
  private readonly list: THREE.BufferGeometry[] = [];
  private readonly c = new THREE.Color();
  add(color: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    const o = g.index ? g.toNonIndexed() : g.clone();
    o.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k);
    const n = o.getAttribute('position').count, col = new Float32Array(n * 3);
    this.c.set(color);
    for (let i = 0; i < n; i++) this.c.toArray(col, i * 3);
    o.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.list.push(o);
    return this;
  }
  done(): THREE.BufferGeometry {
    return mergeGeometries(this.list)!;
  }
}

/** A square of ground, torn out: `top` its colour, earth and rock hanging under it. */
function sod(p: Pile, top: string, w: number, d: number): void {
  p.add(top, chamfer(w, 0.5, d, 0.12), 0, -0.25, 0).add('#6a4c34', chamfer(w * 0.94, 0.9, d * 0.94, 0.2, { tx: 0.92, tz: 0.92 }), 0, -0.9, 0);
  let s = 3;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9; i++) {
    const h = 1 + r() * 2.4;
    p.add(i % 2 ? '#5c5048' : '#75675a', new THREE.ConeGeometry(0.7 + r() * 0.9, h, 5).rotateX(Math.PI), (r() - 0.5) * w * 0.7, -1.2 - h / 2, (r() - 0.5) * d * 0.7, 0, r() * 3, 0);
  }
}

const made: THREE.BufferGeometry[] = [];
/** All six (made once): cottage, tree, lamp, rails, clock, steps. */
export function pieces(): readonly THREE.BufferGeometry[] {
  if (made.length) return made;
  {
    const p = new Pile();
    sod(p, '#5f9a44', 8, 7);
    p.add('#e8dcc4', chamfer(4.6, 2.8, 3.8, 0.06), 0, 1.4, 0).add('#8a5a3c', chamfer(4.8, 0.3, 4, 0.05), 0, 0.15, 0);
    for (const s of [-1, 1]) p.add('#b5482e', chamfer(5.4, 0.22, 2.9, 0.05), 0, 3.65, s * 1.1, s * 0.72);
    p.add('#e8dcc4', plate([[-1.9, 0], [1.9, 0], [0, 1.65]], 4.5, 0.02), 0, 2.8, 0, 0, Math.PI / 2).add('#8f4a38', chamfer(0.7, 1.8, 0.7, 0.06), 1.4, 4.4, 0.6).add('#3a2c26', chamfer(0.9, 0.2, 0.9, 0.04), 1.4, 5.35, 0.6);
    p.add('#4a6a8a', chamfer(0.9, 1.8, 0.12, 0.03), -0.2, 0.9, 1.93);
    for (const x of [-1.5, 1.3]) p.add('#fff0b0', chamfer(0.8, 0.8, 0.1, 0.02), x, 1.6, 1.92).add('#f4f0e6', chamfer(1.0, 0.12, 0.2, 0.02), x, 1.14, 1.95).add('#f4f0e6', chamfer(0.08, 0.8, 0.14, 0.01), x, 1.6, 1.93);
    for (let i = 0; i < 7; i++) p.add('#f4f0e6', chamfer(0.1, 0.8, 0.06, 0.02), -3.7 + i * 0.45, 0.4, 3.2);
    p.add('#3f7a34', new THREE.IcosahedronGeometry(1, 1), 3, 0.7, 2.2).add('#4a8a3c', new THREE.IcosahedronGeometry(0.7, 1), 2.2, 0.5, 2.8);
    made.push(p.done());
  }
  {
    const p = new Pile();
    sod(p, '#659f48', 5, 5);
    p.add('#6b4a30', rod(0.45, 3.4, 9, 0.28), 0, 1.6, 0).add('#6b4a30', rod(0.16, 1.7, 7, 0.1), 0.6, 2.7, 0.1, 0, 0, -0.9);
    for (const [x, y, z, r, c] of [[0, 4.6, 0, 1.9, '#4c8c3a'], [1.3, 3.9, 0.4, 1.2, '#5a9c44'], [-1.2, 4.0, -0.4, 1.3, '#427d33'], [0.2, 5.8, 0.3, 1.3, '#68ac4e'], [-0.3, 4.0, 1.2, 1.1, '#5a9c44']] as const) p.add(c, new THREE.IcosahedronGeometry(r, 2), x, y, z);
    made.push(p.done());
  }
  {
    const p = new Pile();
    sod(p, '#8a8890', 4.4, 4.4);
    for (let i = 0; i < 25; i++) p.add(i % 3 ? '#9a98a0' : '#7c7a84', chamfer(0.8, 0.14, 0.8, 0.05), ((i % 5) - 2) * 0.86, 0.04, (Math.floor(i / 5) - 2) * 0.86);
    p.add('#23282e', turned([[0, 0], [0.4, 0], [0.42, 0.3], [0.2, 0.5], [0.12, 0.9], [0.1, 4], [0.2, 4.1], [0.2, 4.2], [0, 4.2]], 12)).add('#ffeaa0', turned([[0, 0], [0.24, 0], [0.36, 0.8], [0, 0.8]], 8), 0, 4.2, 0).add('#23282e', turned([[0, 0], [0.5, 0], [0.12, 0.5], [0, 0.7]], 8), 0, 5, 0);
    p.add('#8a5a34', chamfer(1.8, 0.12, 0.6, 0.03), 0.4, 0.7, 1.4).add('#8a5a34', chamfer(1.8, 0.5, 0.1, 0.03), 0.4, 1.15, 1.7).add('#23282e', chamfer(0.1, 0.7, 0.5, 0.02), -0.3, 0.35, 1.4).add('#23282e', chamfer(0.1, 0.7, 0.5, 0.02), 1.1, 0.35, 1.4);
    made.push(p.done());
  }
  {
    const p = new Pile();
    sod(p, '#7d7468', 4.6, 11);
    for (let i = 0; i < 12; i++) p.add('#5d432e', chamfer(3.4, 0.22, 0.5, 0.04), (i % 2) * 0.06, 0.12, -5.4 + i * 0.98);
    for (const s of [-1, 1]) p.add('#a4a8b0', chamfer(0.12, 0.26, 12.6, 0.03), s * 1.1, 0.36, 0, 0.0, s * 0.012);
    p.add('#2c3036', rod(0.09, 4.4, 8), 2, 2.2, 3).add('#d8dce2', chamfer(1.5, 0.5, 0.1, 0.04), 1.5, 4.1, 3, 0, 0, -0.35).add('#ff5a4a', new THREE.SphereGeometry(0.22, 10, 8), 2.1, 3.3, 3.1);
    made.push(p.done());
  }
  {
    const p = new Pile();
    // (the clock tower, broken off below its clock)
    p.add('#c9b592', chamfer(4.4, 7, 4.4, 0.14), 0, 3.5, 0).add('#a8926e', chamfer(4.9, 0.5, 4.9, 0.12), 0, 7.1, 0).add('#a8926e', chamfer(4.8, 0.4, 4.8, 0.1), 0, 1.4, 0);
    for (let i = 0; i < 8; i++) p.add('#9c8a6c', new THREE.ConeGeometry(0.9, 1.8, 5).rotateX(Math.PI), Math.cos(i * 0.785) * 1.4, -0.7, Math.sin(i * 0.785) * 1.4);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2, x = Math.sin(a), z = Math.cos(a);
      p.add('#f6f0dc', new THREE.CylinderGeometry(1.5, 1.5, 0.12, 28).rotateX(Math.PI / 2), x * 2.22, 4.4, z * 2.22, 0, a).add('#3a2e24', new THREE.TorusGeometry(1.5, 0.14, 8, 28), x * 2.24, 4.4, z * 2.24, 0, a);
      p.add('#1c1814', chamfer(0.12, 1.1, 0.06, 0.02), x * 2.32 + z * 0.0, 4.85, z * 2.32, 0, a).add('#1c1814', chamfer(0.12, 0.8, 0.06, 0.02), x * 2.32 + z * 0.3, 4.2, z * 2.32 - x * 0.3, 0, a, 1.1);
      p.add('#c9b592', chamfer(0.6, 2, 0.6, 0.06), (k < 2 ? 1 : -1) * 1.8, 8.3, (k % 3 ? 1 : -1) * 1.8);
    }
    p.add('#c8963c', turned([[0, 0], [0.9, 0], [0.7, 0.5], [0.5, 1.1], [0, 1.2]], 16), 0, 7.7, 0).add('#4a7a6a', new THREE.ConeGeometry(3.7, 3.6, 4, 1).rotateY(Math.PI / 4), 0, 11.1, 0).add('#d8b050', rod(0.08, 1.8, 6), 0, 13.6, 0);
    made.push(p.done());
  }
  {
    const p = new Pile();
    for (let i = 0; i < 9; i++) p.add(i % 2 ? '#b0a48e' : '#beb29c', chamfer(4, 0.5 + i * 0.06, 1.1, 0.07), 0, i * 0.5, -i * 0.95);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) p.add('#d8ccb4', chamfer(0.36, 1.2, 0.36, 0.05), s * 1.8, i * 1 + 0.9, -i * 1.9);
    p.add('#8a7e6a', new THREE.ConeGeometry(2.2, 4, 6).rotateX(Math.PI), 0, -1.4, -3.6).add('#7c7060', new THREE.ConeGeometry(1.5, 3, 5).rotateX(Math.PI), 0.3, -1.2, -1);
    made.push(p.done());
  }
  return made;
}

/** What they're made of (their colours are in them). */
export const pieceMat = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.8, flatShading: false, ...o });
