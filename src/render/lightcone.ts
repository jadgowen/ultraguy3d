// A cone of light, drawn as light goes: rays out from the lens, each stopping at the first thing in its way, a sheet of
// faint glow hung between them and a bright patch where they land. So what's in shadow is in shadow: what you see is
// what it sees (src/game/watch.ts asks the sim's `sight`, of the same solids).
import * as THREE from 'three';
import { type Box, rayVsBox } from '../game/collision';
import type { Cone } from '../game/watch';

const RIM = 28;
/** Rings of rays: how far out in the cone each is (1: its edge). */
const RINGS = [1, 0.66, 0.33];

export class LightCone {
  private readonly air: THREE.Mesh;
  private readonly pool: THREE.Mesh;
  private readonly airPos: THREE.BufferAttribute;
  private readonly airCol: THREE.BufferAttribute;
  private readonly poolPos: THREE.BufferAttribute;
  private readonly airMat: THREE.MeshBasicMaterial;
  private readonly poolMat: THREE.MeshBasicMaterial;
  private readonly ends = new Float32Array((RIM * RINGS.length + 1) * 3);

  constructor(scene: THREE.Object3D) {
    const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false };
    // The air: for each ring, a fan from the lens
    const airGeo = new THREE.BufferGeometry(), n = RIM * RINGS.length * 3;
    airGeo.setAttribute('position', (this.airPos = new THREE.BufferAttribute(new Float32Array(n * 3), 3)));
    airGeo.setAttribute('color', (this.airCol = new THREE.BufferAttribute(new Float32Array(n * 3), 3)));
    this.airMat = new THREE.MeshBasicMaterial({ ...add, vertexColors: true, opacity: 0.16 });
    this.air = new THREE.Mesh(airGeo, this.airMat);
    // Where it lands
    const poolGeo = new THREE.BufferGeometry(), m = RIM * ((RINGS.length - 1) * 2 + 1) * 3;
    poolGeo.setAttribute('position', (this.poolPos = new THREE.BufferAttribute(new Float32Array(m * 3), 3)));
    this.poolMat = new THREE.MeshBasicMaterial({ ...add, opacity: 0.34 });
    this.pool = new THREE.Mesh(poolGeo, this.poolMat);
    for (const o of [this.air, this.pool]) { o.frustumCulled = false; o.visible = false; o.renderOrder = 3; scene.add(o); }
  }
  hide(): void {
    this.air.visible = this.pool.visible = false;
  }
  set(c: Cone, solids: readonly Box[], colour: THREE.Color, strength = 1): void {
    this.air.visible = this.pool.visible = true;
    this.airMat.color.copy(colour);
    this.poolMat.color.copy(colour);
    this.airMat.opacity = 0.16 * strength;
    this.poolMat.opacity = 0.34 * strength;
    const ax = new THREE.Vector3(c.axis.x, c.axis.y, c.axis.z), u = new THREE.Vector3(0, 1, 0).cross(ax);
    if (u.lengthSq() < 1e-4) u.set(1, 0, 0);
    u.normalize();
    const w = new THREE.Vector3().crossVectors(ax, u), L = c.length, d = new THREE.Vector3();
    // (Only what's in reach of the cone: there are a lot of rays)
    const wide = L * Math.tan(c.half) + 0.1, lo = (k: 'x' | 'y' | 'z') => Math.min(c.lens[k], c.lens[k] + c.axis[k] * L - wide), hi = (k: 'x' | 'y' | 'z') => Math.max(c.lens[k], c.lens[k] + c.axis[k] * L + wide);
    const x0 = lo('x'), x1 = hi('x'), y0 = lo('y'), y1 = hi('y'), z0 = lo('z'), z1 = hi('z');
    const near = solids.filter((b) => b.max.x > x0 && b.min.x < x1 && b.max.y > y0 && b.min.y < y1 && b.max.z > z0 && b.min.z < z1);
    const cast = (i: number, off: number, a: number) => {
      const t = Math.tan(c.half * off);
      d.copy(ax).addScaledVector(u, Math.cos(a) * t).addScaledVector(w, Math.sin(a) * t).normalize();
      let t1 = L;
      for (const b of near) { const q = rayVsBox(c.lens, d, b, t1); if (q !== null && q < t1) t1 = q; }
      // (Off the surface a little, back toward the lens)
      this.ends[i * 3] = c.lens.x + d.x * (t1 - 0.06);
      this.ends[i * 3 + 1] = c.lens.y + d.y * (t1 - 0.06) + 0.02;
      this.ends[i * 3 + 2] = c.lens.z + d.z * (t1 - 0.06);
      return t1 === L;
    };
    const free: boolean[] = [];
    RINGS.forEach((off, k) => { for (let i = 0; i < RIM; i++) free[k * RIM + i] = cast(k * RIM + i, off, (i / RIM) * Math.PI * 2); });
    const mid = RIM * RINGS.length;
    free[mid] = cast(mid, 0, 0);
    let p = 0, q = 0;
    const P = this.airPos.array as Float32Array, C = this.airCol.array as Float32Array, F = this.poolPos.array as Float32Array, E = this.ends;
    const point = (i: number, fade: number) => { P[p] = i < 0 ? c.lens.x : E[i * 3]; P[p + 1] = i < 0 ? c.lens.y : E[i * 3 + 1]; P[p + 2] = i < 0 ? c.lens.z : E[i * 3 + 2]; C[p] = C[p + 1] = C[p + 2] = fade; p += 3; };
    const tri = (i: number, j: number, k: number) => {
      // (A patch only where its corners land together: not stretched across an edge)
      const far = (a: number, b: number) => Math.hypot(E[a * 3] - E[b * 3], E[a * 3 + 1] - E[b * 3 + 1], E[a * 3 + 2] - E[b * 3 + 2]) > L * 0.24;
      const skip = free[i] || free[j] || free[k] || far(i, j) || far(j, k) || far(i, k);
      for (const n of [i, j, k]) { const m = skip ? i : n; F[q++] = E[m * 3]; F[q++] = E[m * 3 + 1]; F[q++] = E[m * 3 + 2]; }
    };
    for (let k = 0; k < RINGS.length; k++) for (let i = 0; i < RIM; i++) {
      const a = k * RIM + i, b = k * RIM + ((i + 1) % RIM);
      point(-1, 1); point(a, 0.25); point(b, 0.25);
      if (k + 1 < RINGS.length) { tri(a, b, a + RIM); tri(b, b + RIM, a + RIM); }
      else tri(a, b, mid);
    }
    this.airPos.needsUpdate = this.airCol.needsUpdate = this.poolPos.needsUpdate = true;
  }
}
