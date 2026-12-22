// Armour: what CULL's machines (and its lieutenants) are built out of. Real machines are plates bolted over a dark frame,
// with bevelled edges worn to bare metal, seams, pistons, hoses and glass; so that's what there is here to build with.
//   A Forge collects shapes into slots (shell, trim, frame, steel, rubber, glass, glow, decal...), wherever they're put.
//   `parts` keeps what a forge made, by name, all of one slot joined into one shape: a machine with three hundred pieces is
//   a dozen things to draw, and the second one costs nothing to make.
//   `wear` puts a set of parts on something, a material to each slot.
// The paint (`painted`) is one worn, panelled surface (src/render/surfaces.ts `armour`), scratched and chipped, laid over
// every piece square on (`Forge` works its uvs out), with the bevels (each vertex's `edge`) worn bright.
import * as THREE from 'three';
import { armourMaps } from './surfaces';
import type { Flash } from './enemyModels';

type V3 = readonly [number, number, number];
const UP = new THREE.Vector3(0, 1, 0);

// --- Shapes ------------------------------------------------------------------------------------------------

/** Triangles (each its own three corners), flat or with normals given, and how much of an edge each is. */
class Tris {
  readonly p: number[] = [];
  readonly n: number[] = [];
  readonly e: number[] = [];
  /** A flat triangle. */
  tri(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, edge = 0): void {
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    if (n.lengthSq() < 1e-14) return;
    n.normalize();
    for (const v of [a, b, c]) { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.e.push(edge); }
  }
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, edge = 0): void { this.tri(a, b, c, edge); this.tri(a, c, d, edge); }
  smooth(v: readonly THREE.Vector3[], n: readonly THREE.Vector3[]): void {
    if (v[0].distanceToSquared(v[1]) < 1e-12 || v[1].distanceToSquared(v[2]) < 1e-12 || v[0].distanceToSquared(v[2]) < 1e-12) return;
    v.forEach((q, i) => { this.p.push(q.x, q.y, q.z); this.n.push(n[i].x, n[i].y, n[i].z); this.e.push(0); });
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('edge', new THREE.Float32BufferAttribute(this.e, 1));
    return g;
  }
}

/** How a chamfered block's top (and front) is drawn in or slid over: `tx`, `tz` scale its top, `sx`, `sz` slide it, `fx`, `fy` scale its front (-z). */
export interface Taper { tx?: number; tz?: number; sx?: number; sz?: number; fx?: number; fy?: number }

/** A block with its edges planed off by `c`. */
export function chamfer(w: number, h: number, d: number, c = 0.03, t: Taper = {}): THREE.BufferGeometry {
  const g = new Tris(), k = Math.min(c, w * 0.45, h * 0.45, d * 0.45), H = [w / 2, h / 2, d / 2];
  // The corner of (sx, sy, sz) on the face that looks along axis `a`: out at the full half on `a`, in by k on the others
  const at = (a: number, s: readonly number[]) => {
    const v = [0, 1, 2].map((i) => s[i] * (H[i] - (i === a ? 0 : k))), up = v[1] / h + 0.5, fr = 0.5 - v[2] / d;
    v[0] *= 1 + ((t.tx ?? 1) - 1) * up;
    v[2] *= 1 + ((t.tz ?? 1) - 1) * up;
    v[0] *= 1 + ((t.fx ?? 1) - 1) * fr;
    v[1] *= 1 + ((t.fy ?? 1) - 1) * fr;
    return new THREE.Vector3(v[0] + (t.sx ?? 0) * up, v[1], v[2] + (t.sz ?? 0) * up);
  };
  const out = (a: THREE.Vector3, b: THREE.Vector3, c2: THREE.Vector3, d2: THREE.Vector3 | null, way: THREE.Vector3, edge: number) => {
    const n = b.clone().sub(a).cross(c2.clone().sub(a));
    if (n.dot(way) >= 0) { if (d2) g.quad(a, b, c2, d2, edge); else g.tri(a, b, c2, edge); } else if (d2) g.quad(a, d2, c2, b, edge); else g.tri(a, c2, b, edge);
  };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const b = (a + 1) % 3, e = (a + 2) % 3, S = (p: number, q: number) => { const v = [0, 0, 0]; v[a] = s; v[b] = p; v[e] = q; return v; };
    const way = new THREE.Vector3().setComponent(a, s);
    out(at(a, S(-1, -1)), at(a, S(1, -1)), at(a, S(1, 1)), at(a, S(-1, 1)), way, 0);
    // (each edge once: this face's with the next axis's)
    for (const q of [-1, 1]) { const m = S(q, -1), n2 = S(q, 1), w2 = new THREE.Vector3().setComponent(a, s).setComponent(b, q); out(at(a, m), at(a, n2), at(b, n2), at(b, m), w2, 1); }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const s = [x, y, z]; out(at(0, s), at(1, s), at(2, s), null, new THREE.Vector3(x, y, z), 1); }
  return g.geometry();
}

/** A flat plate cut to an outline (x, y), `d` thick (toward -z is its face), its edges bevelled by `b`. */
export function plate(outline: readonly (readonly [number, number])[], d: number, b = 0.015): THREE.BufferGeometry {
  const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - b * 2), bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -d / 2 + b);
  const n = g.getAttribute('normal'), e = new Float32Array(n.count);
  for (let i = 0; i < n.count; i++) { const z = Math.abs(n.getZ(i)); e[i] = z > 0.2 && z < 0.95 ? 1 : 0; }
  g.setAttribute('edge', new THREE.BufferAttribute(e, 1));
  return g;
}

/**
 * A bent plate: `at(u, v)` is its outer face (u, v in 0..1); it's `thick` deep, its edges bevelled by `b`. For shoulder
 * armour, hulls, helmets, shields: anything curved that's still a plate, with a side to it.
 */
export function slab(at: (u: number, v: number) => THREE.Vector3, nu: number, nv: number, thick: number, b = 0.015): THREE.BufferGeometry {
  const g = new Tris(), h = 1e-3;
  const lu = at(0, 0.5).distanceTo(at(0.5, 0.5)) + at(0.5, 0.5).distanceTo(at(1, 0.5)), lv = at(0.5, 0).distanceTo(at(0.5, 0.5)) + at(0.5, 0.5).distanceTo(at(0.5, 1));
  const bu = Math.min(0.4, b / Math.max(1e-6, lu)), bv = Math.min(0.4, b / Math.max(1e-6, lv));
  const norm = (u: number, v: number): THREE.Vector3 => {
    const u0 = Math.max(0, u - h), u1 = Math.min(1, u + h), v0 = Math.max(0, v - h), v1 = Math.min(1, v + h);
    const n = at(u1, v).sub(at(u0, v)).cross(at(u, v1).sub(at(u, v0)));
    return n.lengthSq() < 1e-16 ? norm(u < 0.5 ? u + 0.01 : u - 0.01, v < 0.5 ? v + 0.01 : v - 0.01) : n.normalize();
  };
  const off = (u: number, v: number, d: number) => at(u, v).addScaledVector(norm(u, v), -d);
  for (const [d, back] of [[0, false], [thick, true]] as const) {
    const P: THREE.Vector3[][] = [], N: THREE.Vector3[][] = [];
    for (let i = 0; i <= nu; i++) { P[i] = []; N[i] = []; for (let j = 0; j <= nv; j++) { const i2 = back ? 0 : bu, j2 = back ? 0 : bv, u = i2 + (i / nu) * (1 - i2 * 2), v = j2 + (j / nv) * (1 - j2 * 2); P[i][j] = off(u, v, d); N[i][j] = norm(u, v).multiplyScalar(back ? -1 : 1); } }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      for (const t of back ? [[0, 2, 1], [0, 3, 2]] : [[0, 1, 2], [0, 2, 3]]) g.smooth(t.map((k) => P[q[k][0]][q[k][1]]), t.map((k) => N[q[k][0]][q[k][1]]));
    }
  }
  // Round the rim: the bevel, then the side
  const rim: [number, number][] = [];
  for (let i = 0; i < nu; i++) rim.push([i / nu, 0]);
  for (let j = 0; j < nv; j++) rim.push([1, j / nv]);
  for (let i = nu; i > 0; i--) rim.push([i / nu, 1]);
  for (let j = nv; j > 0; j--) rim.push([0, j / nv]);
  const inn = ([u, v]: [number, number]) => off(bu + u * (1 - bu * 2), bv + v * (1 - bv * 2), 0);
  for (let i = 0; i < rim.length; i++) {
    const a = rim[i], c = rim[(i + 1) % rim.length];
    g.quad(inn(c), inn(a), off(a[0], a[1], b), off(c[0], c[1], b), 1);
    g.quad(off(c[0], c[1], b), off(a[0], a[1], b), off(a[0], a[1], thick), off(c[0], c[1], thick), 0);
  }
  return g.geometry();
}

const deg = Math.PI / 180;
/** Part of a ball (squashed to rx, ry, rz) as a plate: azimuth a0..a1 (0 is ahead, -z; + is right, +x), height h0..h1, in degrees. */
export const ballPlate = (rx: number, ry: number, rz: number, a0: number, a1: number, h0: number, h1: number, thick = 0.04, b = 0.015, nu = 10, nv = 6) => slab((u, v) => {
  const a = (a0 + (a1 - a0) * u) * deg, h = (h0 + (h1 - h0) * v) * deg;
  return new THREE.Vector3(Math.sin(a) * Math.cos(h) * rx, Math.sin(h) * ry, -Math.cos(a) * Math.cos(h) * rz);
}, nu, nv, thick, b);
/** Part of an upright drum as a plate: radius r0 at the bottom, r1 at the top, y0..y1. */
export const drumPlate = (r0: number, r1: number, a0: number, a1: number, y0: number, y1: number, thick = 0.04, b = 0.015, nu = 10, nv = 2) => slab((u, v) => {
  const a = (a0 + (a1 - a0) * u) * deg, r = r0 + (r1 - r0) * v;
  return new THREE.Vector3(Math.sin(a) * r, y0 + (y1 - y0) * v, -Math.cos(a) * r);
}, nu, nv, thick, b);

/** A turned shape about y from [radius, y] points, its corners crisp and bright. */
export function turned(pts: readonly (readonly [number, number])[], n = 24): THREE.BufferGeometry {
  const g = new Tris();
  for (let k = 0; k < pts.length - 1; k++) {
    const [r0, y0] = pts[k], [r1, y1] = pts[k + 1], len = Math.hypot(r1 - r0, y1 - y0), sl = Math.abs(r1 - r0) > 0.004 && Math.abs(y1 - y0) > 0.004 && len < 0.05 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, c = ((i + 1) / n) * Math.PI * 2;
      const P = (r: number, y: number, q: number) => new THREE.Vector3(Math.cos(q) * r, y, Math.sin(q) * r), N = (q: number) => new THREE.Vector3(Math.cos(q) * (y1 - y0), -(r1 - r0), Math.sin(q) * (y1 - y0)).normalize();
      const from = g.e.length;
      g.smooth([P(r0, y0, a), P(r1, y1, a), P(r1, y1, c)], [N(a), N(a), N(c)]);
      g.smooth([P(r0, y0, a), P(r1, y1, c), P(r0, y0, c)], [N(a), N(c), N(c)]);
      if (sl) for (let j = from; j < g.e.length; j++) g.e[j] = 1;
    }
  }
  return g.geometry();
}
/** A rod with its ends bevelled, along y. */
export const rod = (r: number, h: number, n = 12, r1 = r) => { const c = Math.min(r, r1) * 0.18; return turned([[0, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [r1, h / 2 - c], [r1 - c, h / 2], [0, h / 2]], n); };
/** A pipe: a rod with a hole down it (muzzles, exhausts, sockets). `w` is how thick its wall is. */
export const pipe = (r: number, h: number, w: number, n = 16) => { const c = w * 0.3; return turned([[r - w, h / 2 - w], [r - w, -h / 2 + c], [r - w + c, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [r, h / 2 - c], [r - c, h / 2], [r - w + c, h / 2], [r - w, h / 2 - c], [r - w, -h / 2 + w]], n); };
export const ball = (r: number, n = 14) => new THREE.SphereGeometry(r, n, Math.max(6, Math.round(n * 0.7)));
export const hoop = (r: number, w: number, n = 32) => new THREE.TorusGeometry(r, w, 8, n);
/** A hose through some points. */
export const hose = (pts: readonly V3[], r: number, n = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 6);

// --- Putting them together -----------------------------------------------------------------------------------

export type Parts = readonly (readonly [string, THREE.BufferGeometry])[];

export class Forge {
  private readonly slots = new Map<string, { p: number[]; n: number[]; u: number[]; e: number[] }>();
  private readonly stack: THREE.Matrix4[] = [new THREE.Matrix4()];
  private count = 0;
  /** How many metres of paint to a metre: 1 for a machine your size; less, and its panels are bigger. */
  constructor(private readonly grain = 1) {}

  /** Puts a shape in a slot, at a place, turned (radians, x then y then z), scaled. */
  put(slot: string, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s: number | V3 = 1): this {
    const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    const m = this.stack[this.stack.length - 1].clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZYX')), sc));
    const q = g.index ? g.toNonIndexed() : g, pos = q.getAttribute('position'), nor = q.getAttribute('normal'), uv = q.getAttribute('uv'), edge = q.getAttribute('edge') as THREE.BufferAttribute | undefined;
    let o = this.slots.get(slot);
    if (!o) this.slots.set(slot, (o = { p: [], n: [], u: [], e: [] }));
    const nm = new THREE.Matrix3().getNormalMatrix(m), flip = m.determinant() < 0, keep = slot === 'decal' || slot === 'hazard';
    const i0 = ++this.count, ou = (Math.sin(i0 * 12.9898) * 43758.5453) % 1, ov = (Math.sin(i0 * 78.233) * 43758.5453) % 1;
    const V = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], M = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < pos.count; i += 3) {
      const f = new THREE.Vector3();
      for (let k = 0; k < 3; k++) { V[k].fromBufferAttribute(pos, i + k).applyMatrix4(m); M[k].fromBufferAttribute(nor, i + k).applyMatrix3(nm).normalize(); f.add(M[k]); }
      const ax = Math.abs(f.x), ay = Math.abs(f.y), az = Math.abs(f.z);
      for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
        const v = V[k], n = M[k];
        o.p.push(v.x, v.y, v.z);
        o.n.push(n.x, n.y, n.z);
        o.e.push(edge ? edge.getX(i + k) : 0);
        if (keep && uv) o.u.push(uv.getX(i + k), uv.getY(i + k));
        // (laid on square: from whichever side it faces most)
        else if (ax >= ay && ax >= az) o.u.push(v.z * this.grain + ou, v.y * this.grain + ov);
        else if (ay >= az) o.u.push(v.x * this.grain + ou, v.z * this.grain + ov);
        else o.u.push(v.x * this.grain + ou, v.y * this.grain + ov);
      }
    }
    return this;
  }

  /** Everything `f` puts, from a place of its own. */
  at(x: number, y: number, z: number, f: () => void, rx = 0, ry = 0, rz = 0, s: number | V3 = 1): this {
    const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZYX')), sc)));
    f();
    this.stack.pop();
    return this;
  }

  /** What `f` puts, and its mirror image across x. */
  twice(f: () => void): this {
    f();
    return this.at(0, 0, 0, f, 0, 0, 0, [-1, 1, 1]);
  }

  /** What `f` puts, `n` times round y (`f` is told which). */
  round(n: number, f: (i: number) => void, from = 0): this {
    for (let i = 0; i < n; i++) this.at(0, 0, 0, () => f(i), 0, from + (i / n) * Math.PI * 2, 0);
    return this;
  }

  /** A bar from one point to another. */
  bar(slot: string, a: V3, b: V3, r: number, n = 8, r1 = r): this {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), 'ZYX'), m = p.add(q).multiplyScalar(0.5);
    return this.put(slot, rod(r, d.length(), n, r1), m.x, m.y, m.z, e.x, e.y, e.z);
  }

  /** A piston: a dark sleeve from `a`, a bright rod out of it to `b`. */
  piston(a: V3, b: V3, r: number): this {
    const m: V3 = [a[0] + (b[0] - a[0]) * 0.56, a[1] + (b[1] - a[1]) * 0.56, a[2] + (b[2] - a[2]) * 0.56];
    this.bar('frame', a, m, r);
    this.bar('chrome', m, b, r * 0.58);
    return this.put('frame', ball(r * 1.15, 8), ...a).put('frame', ball(r * 0.95, 8), ...b);
  }

  /** Bolt heads on a face looking along -z. */
  bolts(pts: readonly (readonly [number, number])[], z: number, r = 0.016): this {
    for (const [x, y] of pts) this.put('steel', new THREE.CylinderGeometry(r * 0.8, r, r * 0.7, 6), x, y, z, -Math.PI / 2);
    return this;
  }

  /** A grille of `n` slats looking along -z, dark behind. */
  grille(w: number, h: number, n: number, x = 0, y = 0, z = 0, behind = 'dark'): this {
    this.put(behind, new THREE.BoxGeometry(w, h, 0.02), x, y, z + 0.012);
    for (let i = 0; i < n; i++) this.put('frame', new THREE.BoxGeometry(w, (h / n) * 0.5, 0.03), x, y - h / 2 + ((i + 0.5) / n) * h, z - 0.006, 0.6);
    return this;
  }

  /** A mark stencilled on (STENCILS), `w` across, looking along -z. */
  mark(id: Stencil, w: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): this {
    const [u, v, s, t] = STENCILS[id], g = new THREE.PlaneGeometry(w, (w * t) / s).rotateY(Math.PI), a = g.getAttribute('uv');
    for (let i = 0; i < a.count; i++) a.setXY(i, (u + a.getX(i) * s) / ATLAS, 1 - (v + (1 - a.getY(i)) * t) / ATLAS);
    return this.put('decal', g, x, y, z, rx, ry, rz);
  }

  done(): Parts {
    return [...this.slots].map(([slot, o]) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(o.u, 2));
      g.setAttribute('edge', new THREE.Float32BufferAttribute(o.e, 1));
      return [slot, g] as const;
    });
  }
}

const made = new Map<string, Parts>();
/** What a forge makes, worked out once and kept by its name. */
export function parts(key: string, make: (f: Forge) => void, grain = 1): Parts {
  let p = made.get(key);
  if (!p) {
    const f = new Forge(grain);
    make(f);
    made.set(key, (p = f.done()));
  }
  return p;
}

export type Finish = Record<string, THREE.Material>;
/** Puts parts on something, a material to each slot (the usual ones, for a slot `mats` hasn't got). */
export function wear(parent: THREE.Object3D, p: Parts, mats: Finish = {}): Record<string, THREE.Mesh> {
  const out: Record<string, THREE.Mesh> = {};
  for (const [slot, g] of p) {
    const mat = mats[slot] ?? usual(slot), m = new THREE.Mesh(g, mat);
    m.name = slot;
    out[slot] = m;
    parent.add(m);
  }
  return out;
}

// --- What it's painted with -----------------------------------------------------------------------------------

/** The paint's shader: chips and worn edges down to bare metal. `much`: how worn. */
function worn(mat: THREE.MeshStandardMaterial, much: number): void {
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float edge;\nvarying float vEdge;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = edge;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vEdge;\nfloat bare = 0.0;')
      .replace('#include <map_fragment>', `vec4 paint = texture2D(map, vMapUv);
  float scuff = texture2D(map, vMapUv * 3.3 + 0.31).r - 0.62;
  bare = clamp(paint.a * ${much.toFixed(2)} + vEdge * (0.35 + 0.65 * smoothstep(0.0, 0.2, scuff)) * ${(0.7 * much).toFixed(2)}, 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb * paint.rgb, vec3(0.4, 0.41, 0.43), bare);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.34, bare);')
      // (a little light of its own, so it still reads with its back to the sun)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * 0.16;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.92, bare);');
  };
  mat.customProgramCacheKey = () => `worn${much}`;
}

/** Worn paint (or, with `metal`, bare plate) in a colour. */
export function paint(color: string, o: { rough?: number; metal?: number; worn?: number; bump?: number } & THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const { rough = 1, metal = 0.25, worn: much = 1, bump = 1, ...extra } = o, m = armourMaps();
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(1.45), map: m.map, normalMap: m.normal, normalScale: new THREE.Vector2(bump, bump), roughnessMap: m.rough, roughness: rough, metalness: metal, envMapIntensity: 1.9, ...extra });
  worn(mat, much);
  return mat;
}
/** Worn paint that flashes white when it's hit. */
export function painted(color: string, o: Parameters<typeof paint>[1] = {}): Flash {
  const mat = paint(color, o);
  return { mat, color: mat.color.clone() };
}

const kept = new Map<string, THREE.Material>();
const keep = (key: string, make: () => THREE.Material): THREE.Material => { let m = kept.get(key); if (!m) kept.set(key, (m = make())); return m; };
/** The materials that are the same on every machine. */
function usual(slot: string): THREE.Material {
  return keep(slot, () => {
    switch (slot) {
      case 'frame': return paint('#30343b', { metal: 0.6, rough: 0.9, worn: 0.55 });
      case 'steel': return paint('#7d848d', { metal: 0.85, rough: 0.75, worn: 0.8 });
      case 'chrome': return new THREE.MeshStandardMaterial({ color: '#d4d8de', metalness: 1, roughness: 0.16 });
      case 'rubber': return new THREE.MeshStandardMaterial({ color: '#131417', roughness: 0.82 });
      case 'dark': return new THREE.MeshStandardMaterial({ color: '#08090b', roughness: 0.9 });
      case 'brass': return paint('#a8823e', { metal: 0.9, rough: 0.7, worn: 0.4 });
      case 'bone': return paint('#d8d0bc', { metal: 0.1, rough: 0.85, worn: 0.35 });
      case 'glass': return new THREE.MeshStandardMaterial({ color: '#05070a', roughness: 0.06, metalness: 0.4, envMapIntensity: 1.6 });
      case 'clear': return new THREE.MeshStandardMaterial({ color: '#9fc4d8', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.22, depthWrite: false });
      case 'decal': return new THREE.MeshStandardMaterial({ map: stencils(), transparent: true, roughness: 0.7, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      default: return new THREE.MeshBasicMaterial({ color: '#ff5030' });
    }
  });
}

/** Something that glows: a machine's own, so it can change. */
export const lamp = (color: string, o = 1) => new THREE.MeshBasicMaterial({ color, transparent: o < 1, opacity: o, depthWrite: o >= 1 });
/** Light in the air: a halo, a flash. */
export const haze = (color: string, o = 0.5) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
/** A jet's light: brightest where it comes out, gone at its tip (`plume` shapes it). */
export const flame = (color: string, o = 0.5) => { const m = haze(color, o); m.vertexColors = true; return m; };
/** A jet's shape: from the origin down (-y), `r0` across where it comes out, `r1` at its tip, `h` long. */
export function plume(r0: number, r1: number, h: number, n = 14): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r0, r1, h, n, 5, true).translate(0, -h / 2, 0), p = g.getAttribute('position'), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = (1 + p.getY(i) / h) ** 2; c.fill(k, i * 3, i * 3 + 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

// --- Stencils ---------------------------------------------------------------------------------------------------

/** One sheet of marks: x, y, width, height on it. */
const ATLAS = 512;
const STENCILS = {
  cull: [0, 0, 256, 80], eye: [256, 0, 80, 80], seven: [336, 0, 88, 80], nine: [424, 0, 88, 80], warn: [0, 80, 256, 56], step: [256, 80, 256, 56],
  stripes: [0, 144, 512, 64], code: [0, 216, 256, 48], arrow: [256, 216, 96, 96], bars: [352, 216, 160, 48], tri: [0, 272, 96, 96], unit: [96, 272, 160, 96], chev: [256, 320, 256, 96],
} as const satisfies Record<string, V3 | readonly [number, number, number, number]>;
export type Stencil = keyof typeof STENCILS;
let sheet: THREE.Texture | null = null;
function stencils(): THREE.Texture | null {
  if (sheet || typeof document === 'undefined') return sheet;
  const c = document.createElement('canvas');
  c.width = c.height = ATLAS;
  const g = c.getContext('2d')!, white = 'rgba(232,230,220,0.9)', put = (id: Stencil, f: (w: number, h: number) => void) => { const [x, y, w, h] = STENCILS[id]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.fillStyle = g.strokeStyle = white; f(w, h); g.restore(); };
  const word = (s: string, w: number, h: number, k = 0.8) => { g.font = `900 ${h * k}px "Arial Narrow", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, w / 2, h / 2 + 2, w * 0.96); };
  put('cull', (w, h) => word('CULL', w, h, 0.95));
  // CULL's mark: an eye with a line through it
  put('eye', (w, h) => { g.lineWidth = 7; g.beginPath(); g.moveTo(6, h / 2); g.quadraticCurveTo(w / 2, 4, w - 6, h / 2); g.quadraticCurveTo(w / 2, h - 4, 6, h / 2); g.stroke(); g.beginPath(); g.arc(w / 2, h / 2, 11, 0, 7); g.fill(); g.beginPath(); g.moveTo(12, h - 8); g.lineTo(w - 12, 8); g.stroke(); });
  put('seven', (w, h) => word('07', w, h, 1));
  put('nine', (w, h) => word('09', w, h, 1));
  put('warn', (w, h) => { g.fillStyle = '#e8b020'; word('WARNING', w, h, 0.8); });
  put('step', (w, h) => { g.fillStyle = '#d8402c'; word('NO STEP', w, h, 0.7); });
  put('stripes', (w, h) => { g.fillStyle = '#d8a01c'; g.fillRect(0, 0, w, h); g.fillStyle = '#141416'; for (let x = -h; x < w; x += h) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h / 2, h); g.lineTo(x + h * 1.5, 0); g.lineTo(x + h, 0); g.fill(); } });
  put('code', (w, h) => { for (let x = 0, i = 0; x < w; i++) { const n = 2 + ((i * 7) % 5) * 2; if (i % 2) g.fillRect(x, 4, n, h - 18); x += n; } g.font = '700 12px monospace'; g.fillText('C-0011 // PART 1 OF 1', 4, h - 3, w - 8); });
  put('arrow', (w, h) => { g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w - 10, h / 2); g.lineTo(w * 0.64, h / 2); g.lineTo(w * 0.64, h - 6); g.lineTo(w * 0.36, h - 6); g.lineTo(w * 0.36, h / 2); g.lineTo(10, h / 2); g.fill(); });
  put('bars', (_w, h) => { for (let i = 0; i < 4; i++) g.fillRect(6 + i * 40, 4, 24, h - 8); });
  put('tri', (w, h) => { g.strokeStyle = '#e8b020'; g.fillStyle = '#e8b020'; g.lineWidth = 9; g.lineJoin = 'round'; g.beginPath(); g.moveTo(w / 2, 10); g.lineTo(w - 9, h - 14); g.lineTo(9, h - 14); g.closePath(); g.stroke(); g.fillRect(w / 2 - 5, 36, 10, 26); g.fillRect(w / 2 - 5, 67, 10, 9); });
  put('unit', (w) => { g.font = '900 34px "Arial Narrow", Impact, sans-serif'; g.fillText('UNIT', 6, 36, w - 12); g.font = '900 52px "Arial Narrow", Impact, sans-serif'; g.fillText('0451', 6, 86, w - 12); });
  put('chev', (_w, h) => { g.lineWidth = 20; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(14 + i * 60, 10); g.lineTo(52 + i * 60, h / 2); g.lineTo(14 + i * 60, h - 10); g.stroke(); } });
  // Rubbed off here and there
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) { const q = Math.sin(i * 91.7) * 1e4, r = Math.sin(i * 47.3) * 1e4; g.globalAlpha = 0.5; g.fillRect((q - Math.floor(q)) * ATLAS, (r - Math.floor(r)) * ATLAS, 1 + (i % 5), 1 + (i % 3)); }
  sheet = new THREE.CanvasTexture(c);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.anisotropy = 4;
  return sheet;
}

// --- Limbs -----------------------------------------------------------------------------------------------------

/**
 * Bends a two-boned leg so its foot is at (y, z) from its hip: the thigh `a` long, the shin `b`. `way` 1: its knee goes
 * forward (yours); -1: back (a bird's). The foot (if there's one) is kept flat, plus `toe`.
 */
export function bend(hip: THREE.Object3D, knee: THREE.Object3D, foot: THREE.Object3D | null, y: number, z: number, a: number, b: number, way: 1 | -1 = 1, toe = 0): void {
  const d = Math.min(a + b - 1e-3, Math.max(Math.abs(a - b) + 1e-3, Math.hypot(y, z))), to = Math.atan2(-z, -y);
  const h = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)))), k = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b))));
  hip.rotation.x = to + way * h;
  knee.rotation.x = -way * k;
  if (foot) foot.rotation.x = -(hip.rotation.x + knee.rotation.x) + toe;
}

/** Where a foot is in its step at `ph` (radians): back along the ground, then up and forward. `z` (-: ahead), `y` up. */
export function step(ph: number, stride: number, lift: number): { y: number; z: number } {
  const t = ((ph % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  if (t < Math.PI) return { y: 0, z: -stride + (2 * stride * t) / Math.PI };
  const k = (t - Math.PI) / Math.PI, e = k * k * (3 - 2 * k);
  return { y: Math.sin(k * Math.PI) * lift, z: stride - 2 * stride * e };
}
