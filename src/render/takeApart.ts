// Taking something apart: whatever's drawn under a root, as it stands this moment, baked into one mesh cut into pieces,
// and every piece sent on its way by the shader: burst, dropped, blown off by the wind, wound in to a point and let go,
// drawn out along a thread, each face off the way it faces, or cut clean in two. (The bosses' ends: src/render/finale.ts.)
import * as THREE from 'three';

export interface Apart {
  /** How big a piece, metres. */
  piece: number;
  /** Straight out from the middle, m/s; and along the way each piece faces. */
  burst?: number;
  splay?: number;
  /** How soon that slows (1/s); and how hard they fall (minus: they rise). */
  drag?: number;
  gravity?: number;
  /** Where they stop falling (world y). */
  floor?: number;
  /** Turns, rad/s. */
  spin?: number;
  /** Round the middle, rad/s. */
  swirl?: number;
  /** A steady push, m/s². */
  wind?: [number, number, number];
  /** It goes in a wave: which way it travels, and seconds a metre. */
  wave?: [number, number, number, number];
  /** Or raggedly: up to this many seconds late. */
  ragged?: number;
  /** All drawn in to the middle first, this long. */
  suck?: number;
  /** Drawn out along a line: which way, and how long. */
  thread?: [number, number, number, number];
  /** Jumping sideways in slices. */
  glitch?: number;
  /** How long a piece lasts, and takes to go. */
  life: number;
  fade?: number;
  /** Lit from inside: this much more. */
  glow?: number;
}

interface Baked { geo: THREE.BufferGeometry; tris: number }

const MOST = 80_000;
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Everything solid under `roots` (lights, sprites, lines and glows aside), about `mid`, cut into pieces. */
export function bake(roots: readonly THREE.Object3D[], mid: THREE.Vector3, piece: number): Baked {
  const pos: number[] = [], col: number[] = [], emi: number[] = [], key: string[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), base = new THREE.Color(), glow = new THREE.Color(), m4 = new THREE.Matrix4();
  let tris = 0;
  const put = (p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3, deep: number) => {
    if (tris >= MOST) return;
    // (A big flat face is cut down to size first)
    const l0 = p.distanceTo(q), l1 = q.distanceTo(r), l2 = r.distanceTo(p), most = Math.max(l0, l1, l2);
    if (deep < 5 && most > piece * 1.7) {
      const k = 0.4 + rnd(tris + deep * 7 + most) * 0.2;
      if (most === l0) { const h = p.clone().lerp(q, k); put(p, h, r, deep + 1); put(h, q, r, deep + 1); }
      else if (most === l1) { const h = q.clone().lerp(r, k); put(p, q, h, deep + 1); put(p, h, r, deep + 1); }
      else { const h = r.clone().lerp(p, k); put(p, q, h, deep + 1); put(h, q, r, deep + 1); }
      return;
    }
    tris++;
    for (const v of [p, q, r]) { pos.push(v.x, v.y, v.z); col.push(base.r, base.g, base.b); emi.push(glow.r, glow.g, glow.b); }
    key.push([(p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3, (p.z + q.z + r.z) / 3].map((v) => Math.floor(v / piece)).join());
  };
  const paint = (m: THREE.Material): boolean => {
    const s = m as THREE.MeshStandardMaterial & { uniforms?: Record<string, { value: unknown }> };
    if (!m.visible || (m.transparent && (m.opacity < 0.3 || m.blending === THREE.AdditiveBlending))) return false;
    const own = s.color ?? Object.values(s.uniforms ?? {}).map((u) => u.value).find((v): v is THREE.Color => v instanceof THREE.Color);
    base.copy(own ?? base.set('#141a38'));
    glow.setRGB(0, 0, 0);
    if ((m as THREE.MeshBasicMaterial).isMeshBasicMaterial || s.uniforms) { glow.copy(base); base.setRGB(0, 0, 0); }
    else if (s.emissive) glow.copy(s.emissive).multiplyScalar(s.emissiveIntensity ?? 1);
    return true;
  };
  const one = (o: THREE.Mesh, m: THREE.Matrix4) => {
    const g = o.geometry, idx = g.index, n = idx ? idx.count : g.getAttribute('position')?.count ?? 0, mats = Array.isArray(o.material) ? o.material : [o.material];
    const parts = mats.length > 1 && g.groups.length ? g.groups : [{ start: 0, count: n, materialIndex: 0 }];
    for (const part of parts) {
      if (!paint(mats[part.materialIndex ?? 0] ?? mats[0])) continue;
      const end = Math.min(n, part.start + part.count, Number.isFinite(g.drawRange.count) ? g.drawRange.start + g.drawRange.count : n);
      for (let i = part.start; i + 2 < end; i += 3) {
        for (const [j, v] of [a, b, c].entries()) o.getVertexPosition(idx ? idx.getX(i + j) : i + j, v).applyMatrix4(m).sub(mid);
        if (Number.isFinite(a.x + b.y + c.z)) put(a.clone(), b.clone(), c.clone(), 0);
      }
    }
  };
  const walk = (o: THREE.Object3D) => {
    if (!o.visible) return;
    const mesh = o as THREE.Mesh, many = o as THREE.InstancedMesh;
    if (many.isInstancedMesh) for (let i = 0; i < Math.min(many.count, 400); i++) { many.getMatrixAt(i, m4); one(many, m4.clone().premultiply(o.matrixWorld)); }
    else if (mesh.isMesh) one(mesh, o.matrixWorld);
    for (const k of o.children) walk(k);
  };
  for (const r of roots) { r.updateWorldMatrix(true, true); walk(r); }

  // Pieces: whatever falls in the same box moves as one
  const cells = new Map<string, { x: number; y: number; z: number; nx: number; ny: number; nz: number; n: number; s: number }>();
  const n = new THREE.Vector3();
  for (let t = 0; t < tris; t++) {
    const q = t * 9;
    a.fromArray(pos, q); b.fromArray(pos, q + 3); c.fromArray(pos, q + 6);
    n.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    let e = cells.get(key[t]);
    if (!e) cells.set(key[t], (e = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, n: 0, s: cells.size }));
    e.x += (a.x + b.x + c.x) / 3; e.y += (a.y + b.y + c.y) / 3; e.z += (a.z + b.z + c.z) / 3; e.nx += n.x; e.ny += n.y; e.nz += n.z; e.n++;
  }
  const mids = new Float32Array(tris * 9), seeds = new Float32Array(tris * 9), ways = new Float32Array(tris * 9);
  for (let t = 0; t < tris; t++) {
    const e = cells.get(key[t])!, l = Math.hypot(e.nx, e.ny, e.nz) || 1;
    for (let j = 0; j < 3; j++) {
      const i = t * 9 + j * 3;
      mids.set([e.x / e.n, e.y / e.n, e.z / e.n], i);
      seeds.set([rnd(e.s), rnd(e.s + 0.37), rnd(e.s + 0.71)], i);
      ways.set([e.nx / l, e.ny / l, e.nz / l], i);
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, d] of [['position', pos], ['color', col], ['aGlow', emi], ['aMid', mids], ['aSeed', seeds], ['aWay', ways]] as const) geo.setAttribute(name, new THREE.BufferAttribute(d instanceof Float32Array ? d : new Float32Array(d), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(ways, 3)); // (flat shaded: it only has to be there)
  return { geo, tris };
}

const MOVE = /* glsl */ `
  float t0 = max(0.0, uT - uSuck);
  float lt = max(0.0, t0 - max(0.0, dot(aMid, uWave.xyz) - uWaveFrom) * uWave.w - aSeed.x * uRagged);
  vec3 c = aMid, l = position - aMid;
  if (uSuck > 0.0) {
    float k = smoothstep(0.0, uSuck, uT);
    float out0 = smoothstep(0.0, 0.25, lt);
    c *= 1.0 - k * 0.9;
    l *= mix(1.0 - k * 0.75, 1.0, out0);
  }
  float run = (1.0 - exp(-uDrag * lt)) / uDrag;
  vec3 dir = normalize(aMid * vec3(1.0, 0.8, 1.0) + (aSeed - 0.5) * 1.4 + vec3(0.0, 0.01, 0.0));
  c += (dir * uBurst * (0.35 + aSeed.y) + aWay * uSplay * (0.6 + aSeed.z * 0.6)) * run + uWind * 0.5 * lt * lt * (0.6 + aSeed.y * 0.8);
  float sw = uSwirl * lt * (0.5 + aSeed.z);
  c.xz = mat2(cos(sw), sin(sw), -sin(sw), cos(sw)) * c.xz;
  c.y -= 0.5 * uGrav * lt * lt * (0.75 + aSeed.x * 0.5);
  if (uThread.w > 0.0) { float k = smoothstep(0.0, 1.3, lt); c = mix(c, uThread.xyz * (aSeed.y - 0.5) * uThread.w, k); l *= 1.0 - k * 0.85; }
  if (uGlitch > 0.0) { float row = fract(sin(floor(aMid.y * 3.0) * 12.9 + floor(uT * 18.0) * 78.2) * 43758.5); if (row > 0.55) c.x += (row - 0.75) * uGlitch * 4.0; }
  if (uGrav > 0.0) c.y = max(c.y, uFloor + 0.05 + aSeed.z * 0.06);
  float turn = min(lt, 1.6) * uSpin * (0.3 + aSeed.x);
  vec3 ax = normalize(aSeed - 0.5 + vec3(0.001));
  l = l * cos(turn) + cross(ax, l) * sin(turn) + ax * dot(ax, l) * (1.0 - cos(turn));
  l *= 1.0 - smoothstep(uLife, uLife + uFade, lt);
  vec3 transformed = c + l;
  vHere = position;
  vGlow = aGlow * (uGlow + 1.0);
`;

/** Something in pieces: half of it, if it was cut (`side` 1 or -1 of the plane through its middle). */
export class Pieces {
  readonly mesh: THREE.Mesh;
  private readonly u: Record<string, { value: unknown }>;
  t = 0;

  constructor(private readonly scene: THREE.Object3D, geo: THREE.BufferGeometry, mid: THREE.Vector3, how: Apart, cut?: { way: THREE.Vector3; side: 1 | -1 }) {
    this.u = {
      uT: { value: 0 }, uSuck: { value: 0 }, uWave: { value: new THREE.Vector4() }, uWaveFrom: { value: 0 }, uRagged: { value: 0 }, uDrag: { value: 1 }, uBurst: { value: 0 }, uSplay: { value: 0 }, uWind: { value: new THREE.Vector3() }, uSwirl: { value: 0 },
      uGrav: { value: 0 }, uThread: { value: new THREE.Vector4() }, uGlitch: { value: 0 }, uFloor: { value: -1e3 }, uSpin: { value: 0 }, uLife: { value: 9 }, uFade: { value: 1 }, uGlow: { value: 0 }, uCut: { value: cut?.way ?? new THREE.Vector3() }, uSide: { value: cut?.side ?? 0 },
    };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.15 });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 aMid; attribute vec3 aSeed; attribute vec3 aWay; attribute vec3 aGlow; varying vec3 vHere; varying vec3 vGlow;
        uniform float uT, uSuck, uWaveFrom, uRagged, uDrag, uBurst, uSplay, uSwirl, uGrav, uGlitch, uFloor, uSpin, uLife, uFade, uGlow; uniform vec4 uWave, uThread; uniform vec3 uWind;`)
        .replace('#include <begin_vertex>', MOVE);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHere; varying vec3 vGlow; uniform vec3 uCut; uniform float uSide;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (dot(vHere, uCut) * uSide < 0.0) discard;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow;');
    };
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.copy(mid);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    scene.add(this.mesh);
    this.go(how, false);
  }

  /** How it comes apart, from now (`started`: false: it hangs together till `go` again). */
  go(how: Apart, started = true): void {
    const u = this.u, w = how.wave ?? [0, 1, 0, 0], p = this.mesh.geometry.getAttribute('aMid') as THREE.BufferAttribute;
    this.t = started ? 1e-4 : 0;
    let from = Infinity;
    if (w[3]) for (let i = 0; i < p.count; i += 3) from = Math.min(from, p.getX(i) * w[0] + p.getY(i) * w[1] + p.getZ(i) * w[2]);
    (u.uWave.value as THREE.Vector4).set(...w);
    u.uWaveFrom.value = Number.isFinite(from) ? from : 0;
    u.uRagged.value = how.ragged ?? 0;
    u.uSuck.value = how.suck ?? 0;
    u.uDrag.value = Math.max(0.01, how.drag ?? 1);
    u.uBurst.value = how.burst ?? 0;
    u.uSplay.value = how.splay ?? 0;
    (u.uWind.value as THREE.Vector3).set(...(how.wind ?? [0, 0, 0]));
    u.uSwirl.value = how.swirl ?? 0;
    u.uGrav.value = how.gravity ?? 0;
    u.uFloor.value = (how.floor ?? -1e4) - this.mesh.position.y;
    (u.uThread.value as THREE.Vector4).set(...(how.thread ?? [0, 0, 0, 0]));
    u.uGlitch.value = how.glitch ?? 0;
    u.uSpin.value = how.spin ?? 0;
    u.uLife.value = how.life;
    u.uFade.value = how.fade ?? 0.8;
    u.uGlow.value = how.glow ?? 0;
  }

  update(dt: number): void {
    if (this.t > 0) this.t += dt;
    this.u.uT.value = this.t;
  }

  dispose(): void {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
