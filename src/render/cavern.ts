// Caves, drawn (Mission 3; the rock you bump into is src/game/cave.ts's boxes). One skin over the inside of every hollow,
// got by walking a grid through them (surface nets), then roughened: the walls and the roofs pushed back into the rock in
// lumps and ledges, never out of it, so nothing you can see is in your way; floors are left as they are. All of its light
// is worked out once and put in its colours: a little everywhere by place, and the lamps (glow-worms, vents, daylight down
// the hole), so a cave can be as dark as it likes for nothing. Over that, light off the water, moving.
import * as THREE from 'three';
import type { Box } from '../game/collision';
import type { CaveSpec } from '../game/level';

const CELL = 1, CHUNK = 32, PAD = 3;

/** Smooth noise, -1 to 1. */
export function noise3(x: number, y: number, z: number): number {
  const h = (i: number, j: number, k: number) => {
    let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  const e = (t: number) => t * t * (3 - 2 * t), u = e(x - i), v = e(y - j), w = e(z - k);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(h(i, j, k), h(i + 1, j, k), u), l(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), l(l(h(i, j, k + 1), h(i + 1, j, k + 1), u), l(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w);
}

/** How far outside a box a point is (negative: inside). */
function boxDist(b: Box, x: number, y: number, z: number): number {
  const dx = Math.max(b.min.x - x, x - b.max.x), dy = Math.max(b.min.y - y, y - b.max.y), dz = Math.max(b.min.z - z, z - b.max.z);
  const o = Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0));
  return o > 0 ? o : Math.max(dx, dy, dz);
}

/** The light at a place on the rock (its normal there). */
function lit(spec: CaveSpec, lamps: CaveSpec['lamps'], p: THREE.Vector3, n: THREE.Vector3, out: THREE.Color, tmp: THREE.Color): THREE.Color {
  const day = spec.day.find((d) => boxDist(d.box, p.x, p.y, p.z) <= 0)?.k ?? 0.1;
  const k = day * (0.75 + n.y * 0.35);
  out.setRGB(k * 0.72, k * 0.95, k * 1.1);
  for (const l of lamps) {
    const dx = l.at.x - p.x, dy = l.at.y - p.y, dz = l.at.z - p.z, d = Math.hypot(dx, dy, dz);
    if (d >= l.reach) continue;
    const f = 1 - d / l.reach, face = Math.max(0.12, (dx * n.x + dy * n.y + dz * n.z) / (d || 1));
    tmp.set(l.colour);
    out.addScaledVector(tmp, f * f * (0.35 + face) * (l.power ?? 1) * 1.9);
  }
  return out;
}
declare module 'three' { interface Color { addScaledVector(c: THREE.Color, k: number): THREE.Color } }
THREE.Color.prototype.addScaledVector = function (c, k) {
  this.r += c.r * k;
  this.g += c.g * k;
  this.b += c.b * k;
  return this;
};

function rockTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  for (let y = 0; y < 64; y += 2) for (let x = 0; x < 64; x += 2) {
    const a = (x / 64) * Math.PI * 2, b = (y / 64) * Math.PI * 2;
    const n = noise3(Math.cos(a) * 2.2 + 9, Math.sin(a) * 2.2 + Math.cos(b) * 3.2, Math.sin(b) * 3.2) * 0.5 + noise3(Math.cos(a) * 6, Math.sin(a) * 6 + Math.cos(b) * 7, Math.sin(b) * 7 + 5) * 0.4;
    const q = Math.round((0.74 + n * 0.3) * 9) / 9;
    const s = Math.max(0.35, Math.min(1, q)) * 255;
    g.fillStyle = `rgb(${s},${s},${s})`;
    g.fillRect(x, y, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Cavern {
  private readonly time = { value: 0 };
  /** Two lamps that move: yours, and LURE's (xyz, and how far it reaches). */
  readonly lampA = { value: new THREE.Vector4(0, 0, 0, 0) };
  readonly lampB = { value: new THREE.Vector4(0, 0, 0, 0) };
  readonly colourB = { value: new THREE.Color('#d8ff6a') };
  readonly meshes: THREE.Mesh[] = [];
  readonly mat: THREE.MeshBasicMaterial;

  constructor(root: THREE.Object3D, private readonly spec: CaveSpec, surface: number) {
    this.mat = new THREE.MeshBasicMaterial({ vertexColors: true, map: rockTexture() });
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uT: this.time, uA: this.lampA, uB: this.lampB, uBc: this.colourB });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;\nuniform float uT;\nuniform vec4 uA;\nuniform vec4 uB;\nuniform vec3 uBc;').replace('#include <color_fragment>', `#include <color_fragment>
        vec2 cp = vW.xz * 0.55 + vW.y * 0.22; float cs = 0.0;
        for (int i = 0; i < 3; i++) { float f = float(i); cp += vec2(sin(cp.y * 1.3 + uT * 0.7 + f * 1.7), cos(cp.x * 1.2 - uT * 0.6 + f)) * 0.7; cs += 1.0 / (0.12 + abs(sin(cp.x + f) + cos(cp.y))); }
        cs = clamp(cs * 0.12 - 0.25, 0.0, 1.6);
        vec3 bare = texture2D(map, vMapUv).rgb * vec3(0.26, 0.33, 0.38);
        vec3 fn = normalize(cross(dFdx(vW), dFdy(vW)));
        float la = max(0.0, 1.0 - distance(vW, uA.xyz) / max(uA.w, 0.01)), lb = max(0.0, 1.0 - distance(vW, uB.xyz) / max(uB.w, 0.01));
        diffuseColor.rgb += bare * la * la * (0.4 + abs(dot(fn, normalize(uA.xyz - vW)))) * vec3(0.45, 0.6, 0.66);
        diffuseColor.rgb += bare * uBc * lb * lb * (0.4 + abs(dot(fn, normalize(uB.xyz - vW)))) * 2.6;
        diffuseColor.rgb *= 1.0 + cs * 0.55 * step(vW.y, ${surface.toFixed(2)});`);
    };
    let z0 = Infinity, z1 = -Infinity;
    for (const h of spec.hollows) {
      z0 = Math.min(z0, h.min.z);
      z1 = Math.max(z1, h.max.z);
    }
    for (let z = Math.floor(z0) - 1; z < z1 + 1; z += CHUNK) {
      const geo = this.chunk(z, Math.min(z + CHUNK, Math.ceil(z1) + 1));
      if (!geo) continue;
      const m = new THREE.Mesh(geo, this.mat);
      m.matrixAutoUpdate = false;
      this.meshes.push(m);
      root.add(m);
    }
  }

  /** The rock's skin between two depths. */
  private inVoid(p: THREE.Vector3): boolean {
    return this.spec.voids.some((b) => boxDist(b, p.x, p.y, p.z) < -0.02);
  }

  private chunk(za: number, zb: number): THREE.BufferGeometry | null {
    const near = (b: Box) => b.max.z > za - PAD && b.min.z < zb + PAD;
    const holes = this.spec.hollows.filter(near), solids = this.spec.solids.filter(near), lamps = this.spec.lamps.filter((l) => l.at.z + l.reach > za && l.at.z - l.reach < zb);
    if (!holes.length) return null;
    const x0 = Math.floor(Math.min(...holes.map((h) => h.min.x))) - 2, x1 = Math.ceil(Math.max(...holes.map((h) => h.max.x))) + 2;
    const y0 = Math.floor(Math.min(...holes.map((h) => h.min.y))) - 2, y1 = Math.ceil(Math.max(...holes.map((h) => h.max.y))) + 2;
    const nx = x1 - x0 + 1, ny = y1 - y0 + 1, nz = zb - za + 3; // (a layer past each end, to join on to the next chunk)
    const at = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
    // (The grid's set off by a little under half a cell: what's built on whole metres comes out square on them)
    const OFF = 0.5;
    const f = new Float32Array(nx * ny * nz);
    for (let k = 0; k < nz; k++) {
      const z = za - 1 + k * CELL + OFF, H = holes.filter((h) => z > h.min.z - 2 && z < h.max.z + 2), S = solids.filter((s) => z > s.min.z - 2 && z < s.max.z + 2);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const x = x0 + i + OFF, y = y0 + j + OFF;
        let d = 9;
        for (const h of H) d = Math.min(d, boxDist(h, x, y, z));
        for (const s of S) d = Math.max(d, -boxDist(s, x, y, z));
        f[at(i, j, k)] = d;
      }
    }
    // A corner for every cell the skin goes through
    const idx = new Int32Array(nx * ny * nz).fill(-1);
    const verts: THREE.Vector3[] = [];
    const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const v = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => f[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]);
      const n = v.reduce((s, q) => s + (q < 0 ? 1 : 0), 0);
      if (n === 0 || n === 8) continue;
      let sx = 0, sy = 0, sz = 0, m = 0;
      for (const [a, b] of E) {
        if (v[a] < 0 === v[b] < 0) continue;
        const t = v[a] / (v[a] - v[b]);
        sx += (a & 1) + ((b & 1) - (a & 1)) * t;
        sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
        sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
        m++;
      }
      idx[at(i, j, k)] = verts.length;
      verts.push(new THREE.Vector3(x0 + i + OFF + sx / m, y0 + j + OFF + sy / m, za - 1 + k + OFF + sz / m));
    }
    const quads: number[][] = [], gone = verts.map((p) => this.inVoid(p));
    const face = (a: number, b: number, c: number, d: number, flip: boolean) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if ([a, b, c, d].every((q) => gone[q])) return;
      quads.push(flip ? [a, d, c, b] : [a, b, c, d]);
    };
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const s = f[at(i, j, k)] < 0;
      if (k < nz - 1 && k >= 1) {
        if (s !== f[at(i + 1, j, k)] < 0) face(idx[at(i, j - 1, k - 1)], idx[at(i, j, k - 1)], idx[at(i, j, k)], idx[at(i, j - 1, k)], s);
        if (s !== f[at(i, j + 1, k)] < 0) face(idx[at(i - 1, j, k - 1)], idx[at(i - 1, j, k)], idx[at(i, j, k)], idx[at(i, j, k - 1)], s);
        if (k < nz - 2 && s !== f[at(i, j, k + 1)] < 0) face(idx[at(i - 1, j - 1, k)], idx[at(i, j - 1, k)], idx[at(i, j, k)], idx[at(i - 1, j, k)], s);
      }
    }
    // Each corner pushed back into the rock, lumpily (a floor's isn't); then lit
    const normal = verts.map(() => new THREE.Vector3());
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    for (const q of quads) {
      e1.subVectors(verts[q[2]], verts[q[0]]);
      e2.subVectors(verts[q[3]], verts[q[1]]);
      e1.cross(e2);
      for (const c of q) normal[c].add(e1);
    }
    verts.forEach((p, i) => {
      const n = normal[i].normalize(); // (points into the hollow)
      const floor = Math.max(0, Math.min(1, (n.y - 0.25) / 0.4));
      const lump = 0.5 + 0.5 * noise3(p.x * 0.17, p.y * 0.21, p.z * 0.17), bit = 0.5 + 0.5 * noise3(p.x * 0.55 + 7, p.y * 0.8, p.z * 0.55), strata = Math.max(0, Math.sin(p.y * 1.7 + lump * 5)) * 0.3;
      p.addScaledVector(n, -(1 - floor) * (0.05 + lump * lump * 1.5 + bit * 0.7 + strata));
    });
    if (!quads.length) return null;
    const pos = new Float32Array(quads.length * 18), uv = new Float32Array(quads.length * 12), col = new Float32Array(quads.length * 18);
    const n = new THREE.Vector3(), c = new THREE.Color(), t = new THREE.Color(), base = new THREE.Color(), shade = verts.map((p, i) => lit(this.spec, lamps, p, normal[i], new THREE.Color(), t));
    let w = 0;
    for (const q of quads) for (const [a, b, d] of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
      const A = verts[a], B = verts[b], D = verts[d];
      n.crossVectors(e1.subVectors(B, A), e2.subVectors(D, A)).normalize();
      const up = Math.abs(n.y) > 0.6, side = Math.abs(n.x) > Math.abs(n.z);
      // Sand on the floors; bare rock, banded, up the walls
      base.set(n.y > 0.7 ? '#c8b48a' : '#7c93a0').offsetHSL(noise3(A.x * 0.09, A.y * 0.2, A.z * 0.09) * 0.03, 0, noise3(A.x * 0.4, A.y * 0.9, A.z * 0.4) * 0.07);
      const facet = 0.8 + 0.3 * n.y + 0.14 * n.x;
      for (const i of [a, b, d]) {
        const p = verts[i];
        pos.set([p.x, p.y, p.z], w * 3);
        uv.set(up ? [p.x / 4.5, p.z / 4.5] : side ? [p.z / 4.5, p.y / 4.5] : [p.x / 4.5, p.y / 4.5], w * 2);
        c.copy(shade[i]).multiply(base).multiplyScalar(facet);
        col.set([c.r, c.g, c.b], w * 3);
        w++;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeBoundingSphere();
    return g;
  }

  update(time: number): void {
    this.time.value = time;
  }
}

/** The light at a place, for things that aren't the rock. */
export function caveLight(spec: CaveSpec, p: THREE.Vector3, out: THREE.Color): THREE.Color {
  return lit(spec, spec.lamps, p, new THREE.Vector3(0, 0.4, 0), out, new THREE.Color());
}
