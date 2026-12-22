// The back of the world, drawn (Mission 8): it's wire (src/game/web.ts). Sheets of triangles, every line of them lit,
// that move as the sim has them move; points to shoot, the faces they fill, knit walls and their loose threads; the
// pins and their hoods; streets half remembered that throw themselves up as you come; and all round and under it, the
// rest of the wire, going on for ever in the dark.
import * as THREE from 'three';
import type { Box, Vec3 } from '../game/collision';
import type { Sim } from '../game/sim';
import { WEB, clothHeight, faceLeft, pinOpen } from '../game/web';

const FOG = /* glsl */ `
  float far(float d) { return 1.0 - smoothstep(46.0, 185.0, d); }
`;
/** Wire: a dark face, its edges lit (lines a pixel or so wide however far off), and red where it's dangerous. */
export function wireMaterial(o: { line?: string; face?: string; opacity?: number; cut?: boolean } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { line: { value: new THREE.Color(o.line ?? '#7f93ff') }, face: { value: new THREE.Color(o.face ?? '#0c0f26') }, opacity: { value: o.opacity ?? 0.86 }, hot: { value: new THREE.Color('#ff2f5e') }, glow: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute vec3 bary; attribute float heat; attribute float fill;
      varying vec3 vB; varying float vH; varying float vF; varying vec3 vP; varying float vD;
      void main() { vB = bary; vH = heat; vF = fill; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vec4 v = viewMatrix * w; vD = -v.z; gl_Position = projectionMatrix * v; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 line, face, hot; uniform float opacity, glow;
      varying vec3 vB; varying float vH; varying float vF; varying vec3 vP; varying float vD;
      ${FOG}
      void main() {
        float m = min(vB.x, min(vB.y, vB.z));
        if (m * 3.0 < 1.0 - vF - 0.001) discard;
        vec3 d = vB / max(fwidth(vB), vec3(0.00001));
        float e = min(d.x, min(d.y, d.z));
        float l = 1.0 - smoothstep(0.7, 1.9, e);
        float soft = pow(max(1.0 - m * 3.0, 0.0001), 7.0);
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
        float lit = 0.55 + 0.45 * abs(n.y) + 0.5 * abs(n.z);
        float h = clamp(vH, 0.0, 1.0), k = far(vD);
        vec3 c = mix(face * lit, hot * 0.35, h * 0.8);
        c += mix(line, hot * 1.5, h) * (l * 0.95 + soft * 0.14) * glow;
        c += line * (1.0 - vF) * 1.6;
        gl_FragColor = vec4(c * mix(0.15, 1.0, k), mix(opacity, 1.0, l) * k);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    side: THREE.DoubleSide,
  });
}

/** Loose triangles, ready for wire (each corner its own). */
export function wireGeometry(triangles: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = triangles * 3, b = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) b[i * 3 + (i % 3)] = 1;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('bary', new THREE.BufferAttribute(b, 3));
  g.setAttribute('heat', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('fill', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1).setUsage(THREE.DynamicDrawUsage));
  return g;
}

/** A sheet of it over a stretch of floor, its height (and how hot it is) asked for at every corner. */
export class WireSheet {
  readonly mesh: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  private readonly nx: number;
  private readonly nz: number;
  private readonly y: Float32Array;
  private readonly h: Float32Array;
  constructor(root: THREE.Object3D, private readonly b: { x0: number; x1: number; z0: number; z1: number }, cell: number, colours: Parameters<typeof wireMaterial>[0] = {}) {
    this.nx = Math.max(1, Math.round((b.x1 - b.x0) / cell));
    this.nz = Math.max(1, Math.round((b.z1 - b.z0) / cell));
    this.y = new Float32Array((this.nx + 1) * (this.nz + 1));
    this.h = new Float32Array(this.y.length);
    this.mat = wireMaterial(colours);
    this.mesh = new THREE.Mesh(wireGeometry(this.nx * this.nz * 2), this.mat);
    this.mesh.frustumCulled = false;
    root.add(this.mesh);
  }
  update(height: (x: number, z: number) => number, heat: (x: number, z: number, y: number) => number): void {
    const { nx, nz, b, y, h } = this, sx = (b.x1 - b.x0) / nx, sz = (b.z1 - b.z0) / nz;
    for (let j = 0, k = 0; j <= nz; j++) for (let i = 0; i <= nx; i++, k++) {
      const x = b.x0 + i * sx, z = b.z0 + j * sz;
      y[k] = height(x, z);
      h[k] = heat(x, z, y[k]);
    }
    const g = this.mesh.geometry, P = g.getAttribute('position') as THREE.BufferAttribute, H = g.getAttribute('heat') as THREE.BufferAttribute;
    const p = P.array as Float32Array, q = H.array as Float32Array;
    let n = 0;
    const put = (i: number, j: number) => {
      const k = j * (nx + 1) + i;
      p[n * 3] = b.x0 + i * sx;
      p[n * 3 + 1] = y[k];
      p[n * 3 + 2] = b.z0 + j * sz;
      q[n++] = h[k];
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if ((i + j) % 2) { put(i, j); put(i, j + 1); put(i + 1, j + 1); put(i, j); put(i + 1, j + 1); put(i + 1, j); }
      else { put(i, j); put(i, j + 1); put(i + 1, j); put(i + 1, j); put(i, j + 1); put(i + 1, j + 1); }
    }
    P.needsUpdate = true;
    H.needsUpdate = true;
  }
}

/** A soft round glow. */
export function glowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.18, 'rgba(255,255,255,0.75)');
  r.addColorStop(0.45, 'rgba(255,255,255,0.18)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
export const additive = (colour: string, opacity = 1) => new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });

interface Knot { at: THREE.Vector3; sprite: THREE.Sprite; gem: THREE.Mesh }

export class WebMesh {
  private readonly sheets: WireSheet[] = [];
  private readonly strips: { mesh: THREE.Mesh; lines: THREE.LineSegments; knots: Knot[] }[] = [];
  private readonly knits: { mesh: THREE.Mesh; thread: THREE.Line; knot: Knot; loops: Float32Array }[] = [];
  private readonly pins: { knot: Knot; hood: THREE.Mesh; string: THREE.Line; open: number }[] = [];
  private readonly sketch: THREE.LineSegments | null;
  private readonly tex = glowTexture();
  private readonly gemGeo = new THREE.OctahedronGeometry(0.34);
  private readonly wakeLight = new THREE.PointLight('#ff2f5e', 0, 14, 1.6);
  private readonly landscape: THREE.ShaderMaterial;

  constructor(private readonly root: THREE.Object3D, sim: Sim) {
    const w = sim.web!;
    for (const c of w.spec.cloths) this.sheets.push(new WireSheet(root, c, 1.7));
    for (const s of w.spec.strips) {
      const n = s.points.length;
      const mesh = new THREE.Mesh(wireGeometry(n - 2), wireMaterial({ line: '#8ff0ff', face: '#123050', opacity: 0.92 }));
      const P = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < n - 2; i++) for (let k = 0; k < 3; k++) P.setXYZ(i * 3 + k, s.points[i + k].x, s.points[i + k].y, s.points[i + k].z);
      mesh.frustumCulled = false;
      const pts: number[] = [];
      for (let i = 0; i < n; i++) for (const d of [1, 2]) if (i + d < n) pts.push(...[s.points[i], s.points[i + d]].flatMap((q) => [q.x, q.y, q.z]));
      const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), additive('#6f86ff', 0.35));
      lines.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pts.length), 3));
      (lines.material as THREE.LineBasicMaterial).vertexColors = true;
      (lines.material as THREE.LineBasicMaterial).color.set('#ffffff');
      (lines.material as THREE.LineBasicMaterial).opacity = 1;
      root.add(mesh, lines);
      this.strips.push({ mesh, lines, knots: s.points.map((p) => this.knot(p)) });
    }
    for (const k of w.spec.knits) this.knits.push(this.knit(k.box, k.thread));
    for (const p of w.spec.hunter?.pins ?? []) {
      const hood = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 0), new THREE.MeshStandardMaterial({ color: '#3a3f60', roughness: 0.4, metalness: 0.6, flatShading: true }));
      hood.add(new THREE.LineSegments(new THREE.EdgesGeometry(hood.geometry), additive('#9fb0ff', 0.9)));
      hood.position.set(p.x, p.y, p.z);
      const string = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(p.x, p.y, p.z), new THREE.Vector3(p.x * 0.8, p.y + 60, p.z)]), additive('#ffc24a', 0.7));
      root.add(hood, string);
      this.pins.push({ knot: this.knot(p, 1.4), hood, string, open: 0 });
    }
    root.add(this.wakeLight);
    this.sketch = w.spec.sketch ? this.streets(w.spec.sketch) : null;
    this.landscape = this.distance();
  }

  private knot(p: Vec3, size = 1): Knot {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, color: '#ffc24a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    sprite.position.set(p.x, p.y, p.z);
    sprite.scale.setScalar(2.4 * size);
    const gem = new THREE.Mesh(this.gemGeo, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    gem.position.copy(sprite.position);
    gem.scale.setScalar(size);
    this.root.add(sprite, gem);
    return { at: sprite.position.clone(), sprite, gem };
  }

  /** A knit wall: rows and rows of loops, on a dark cloth. */
  private knit(b: Box, thread: Vec3): WebMesh['knits'][number] {
    const cell = 0.75, nx = Math.round((b.max.x - b.min.x) / cell), ny = Math.round((b.max.y - b.min.y) / cell);
    const g = wireGeometry(nx * ny * 2), P = g.getAttribute('position') as THREE.BufferAttribute, order = new Float32Array(nx * ny * 6);
    let n = 0;
    const sx = (b.max.x - b.min.x) / nx, sy = (b.max.y - b.min.y) / ny, z = b.max.z;
    // It goes a row at a time from the top, each the other way from the last
    const put = (i: number, j: number, ci: number, cj: number) => {
      P.setXYZ(n, b.min.x + i * sx, b.min.y + j * sy, z + ((i + j) % 2 ? 0.12 : -0.05));
      order[n++] = (ny - 1 - cj + (cj % 2 ? ci / nx : 1 - ci / nx)) / ny;
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      put(i, j, i, j); put(i + 1, j, i, j); put(i + 1, j + 1, i, j);
      put(i, j, i, j); put(i + 1, j + 1, i, j); put(i, j + 1, i, j);
    }
    const mesh = new THREE.Mesh(g, wireMaterial({ line: '#c0a0ff', face: '#1a1236', opacity: 0.97 }));
    mesh.frustumCulled = false;
    const line = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3)), additive('#ffc24a'));
    line.frustumCulled = false;
    this.root.add(mesh, line);
    return { mesh, thread: line, knot: this.knot(thread, 1.3), loops: order };
  }

  /** Streets, in lines, that aren't there till you're near: each corner knows how high it goes. */
  private streets(boxes: readonly Box[]): THREE.LineSegments {
    const pos: number[] = [], foot: number[] = [], mid: number[] = [];
    const seg = (b: Box, a: [number, number, number], c: [number, number, number]) => {
      pos.push(...a, ...c);
      foot.push(b.min.y, b.min.y);
      mid.push((b.min.z + b.max.z) / 2, (b.min.z + b.max.z) / 2);
    };
    for (const b of boxes) {
      const { min: m, max: M } = b, near = m.x > 0 ? m.x : M.x;
      for (const y of [m.y, M.y]) { seg(b, [m.x, y, m.z], [M.x, y, m.z]); seg(b, [m.x, y, M.z], [M.x, y, M.z]); seg(b, [m.x, y, m.z], [m.x, y, M.z]); seg(b, [M.x, y, m.z], [M.x, y, M.z]); }
      for (const x of [m.x, M.x]) for (const z of [m.z, M.z]) seg(b, [x, m.y, z], [x, M.y, z]);
      seg(b, [near, m.y, m.z], [near, M.y, M.z]);
      // Its windows, on the side to you
      for (let y = m.y + 9; y < M.y - 1.5; y += 2.6) for (let z = m.z + 1; z < M.z - 1.2; z += 2.1) {
        seg(b, [near, y, z], [near, y + 1.3, z]); seg(b, [near, y + 1.3, z], [near, y + 1.3, z + 1.1]); seg(b, [near, y + 1.3, z + 1.1], [near, y, z + 1.1]); seg(b, [near, y, z + 1.1], [near, y, z]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('foot', new THREE.Float32BufferAttribute(foot, 1));
    g.setAttribute('mid', new THREE.Float32BufferAttribute(mid, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { you: { value: 1e4 }, t: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float foot, mid; uniform float you, t; varying float vK; varying float vD;
        void main() {
          float k = smoothstep(46.0, 14.0, you - mid) ;
          k = you < mid ? 1.0 : k;
          vK = k;
          float up = k * k * (3.0 - 2.0 * k);
          float over = sin(min(k, 1.0) * 3.14159) * 0.12;
          vec3 p = position;
          p.y = foot + (p.y - foot) * (up + over);
          p.x += sin(p.y * 1.3 + t * 9.0) * (1.0 - k) * 0.7;
          vec4 v = viewMatrix * vec4(p, 1.0);
          vD = -v.z;
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: /* glsl */ `
        varying float vK; varying float vD; ${FOG}
        void main() {
          gl_FragColor = vec4(mix(vec3(1.0, 0.75, 0.35), vec3(0.42, 0.52, 1.0), vK) * step(0.01, vK) * far(vD) * 0.8, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const o = new THREE.LineSegments(g, m);
    o.frustumCulled = false;
    this.root.add(o);
    return o;
  }

  /** The rest of it: the wire going on under everything, a long way down, and loose points adrift in the dark. */
  private distance(): THREE.ShaderMaterial {
    const m = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      vertexShader: /* glsl */ `
        uniform float t; varying vec2 vW; varying float vH; varying float vD;
        void main() {
          vec3 p = position;
          float h = sin(p.x * 0.031 + t * 0.21) * 7.0 + sin(p.z * 0.043 - t * 0.27) * 6.0 + sin((p.x + p.z) * 0.081 + t * 0.4) * 2.2;
          p.y += h; vH = h / 15.0; vW = p.xz;
          vec4 v = modelViewMatrix * vec4(p, 1.0); vD = length(v.xyz);
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vW; varying float vH; varying float vD;
        float grid(float c) { float d = abs(fract(c - 0.5) - 0.5) / max(fwidth(c), 0.00001); return 1.0 - smoothstep(0.6, 1.7, d); }
        void main() {
          vec2 q = vW / 9.0;
          float l = max(max(grid(q.x), grid(q.y)), grid(q.x + q.y));
          float k = (1.0 - smoothstep(70.0, 330.0, vD));
          vec3 c = mix(vec3(0.16, 0.14, 0.5), vec3(0.3, 0.62, 1.0), clamp(vH + 0.5, 0.0, 1.0));
          gl_FragColor = vec4(c * (l * 0.62 + 0.03) * k, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const land = new THREE.Mesh(new THREE.PlaneGeometry(760, 1100, 84, 122).rotateX(-Math.PI / 2).translate(0, -58, -250), m);
    land.frustumCulled = false;
    land.renderOrder = -5;
    const n = 900, p = new Float32Array(n * 3);
    let r = 7;
    const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2, d = 45 + rand() * 170;
      p.set([Math.cos(a) * d, -45 + rand() * 130, 20 - rand() * 560], i * 3);
    }
    const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)), new THREE.PointsMaterial({ color: '#9db0ff', size: 0.9, map: this.tex, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    dust.frustumCulled = false;
    this.root.add(land, dust);
    return m;
  }

  private set(k: Knot, on: 'shoot' | 'lit' | 'off', time: number, i: number): void {
    k.sprite.visible = k.gem.visible = on !== 'off';
    if (on === 'off') return;
    const c = on === 'shoot' ? '#ffb02e' : '#6fe8ff', beat = on === 'shoot' ? 1 + 0.25 * Math.sin(time * 6 + i) : 0.55;
    k.sprite.material.color.set(c);
    k.sprite.scale.setScalar(2.6 * beat * (k.gem.scale.x || 1));
    (k.gem.material as THREE.MeshBasicMaterial).color.set(on === 'shoot' ? '#ffe2a0' : '#c8f8ff');
    k.gem.rotation.set(time * 1.3 + i, time * 1.7, 0);
  }

  sync(sim: Sim, dt: number): void {
    const w = sim.web, p = sim.player.pos;
    if (!w) return;
    this.landscape.uniforms.t.value += dt;
    const h = w.hunter;
    w.spec.cloths.forEach((c, i) => {
      const s = this.sheets[i], near = p.z < c.z1 + 90 && p.z > c.z0 - 50 && w.on.has(c.id);
      s.mesh.visible = near;
      if (!near) return;
      const hunted = h && w.spec.hunter!.cloth === c.id && h.a > 0.02;
      s.update((x, z) => clothHeight(w, c, x, z), (x, z) => {
        if (!hunted) return 0;
        const d = Math.hypot(x - h.x, z - h.z);
        if (h.mode === 'mark') return d < WEB.hunter.r + 0.9 ? 0.55 + 0.45 * Math.sin(sim.time * 26) : 0;
        return Math.exp(-((d / 3.4) ** 2)) * (h.mode === 'up' ? 1.2 : 0.62) * h.a;
      });
    });
    this.wakeLight.intensity = h ? h.a * (h.mode === 'mark' || h.mode === 'up' ? 90 : 25) : 0;
    if (h) this.wakeLight.position.set(h.x, (w.spec.cloths.find((c) => c.id === w.spec.hunter!.cloth)!.y) + 1, h.z);

    w.strips.forEach((s, i) => {
      const o = this.strips[i], q = s.spec.points, near = p.z < q[0].z + 80 && p.z > q[q.length - 1].z - 40;
      o.mesh.visible = o.lines.visible = near;
      const self = s.spec.self !== undefined;
      const F = o.mesh.geometry.getAttribute('fill') as THREE.BufferAttribute, H = o.mesh.geometry.getAttribute('heat') as THREE.BufferAttribute;
      if (near) {
        s.faces.forEach((f, k) => {
          const left = faceLeft(w, s, k), fill = f < 0 ? -1 : Math.min(1, (w.t - f) / WEB.fill), hot = left < WEB.shiver ? 0.5 + 0.5 * Math.sin(w.t * 34) : 0;
          for (let c = 0; c < 3; c++) { F.setX(k * 3 + c, fill); H.setX(k * 3 + c, hot); }
        });
        F.needsUpdate = H.needsUpdate = true;
        // Its lines: faint till their points are lit (one that fills itself in: not there at all)
        const C = o.lines.geometry.getAttribute('color') as THREE.BufferAttribute;
        let n = 0;
        for (let a = 0; a < q.length; a++) for (const d of [1, 2]) if (a + d < q.length) for (const e of [a, a + d]) {
          const on = s.lit[e] >= 0, v = on ? 0.9 : self && !s.spec.shoot?.includes(e) ? 0.03 : 0.16;
          C.setXYZ(n++, v * 0.5, v * 0.75, v);
        }
        C.needsUpdate = true;
      }
      o.knots.forEach((k, j) => this.set(k, !near || (self && s.lit[j] < 0 && !s.spec.shoot?.includes(j)) ? 'off' : s.lit[j] >= 0 ? 'lit' : 'shoot', sim.time, j));
    });

    w.knits.forEach((k, i) => {
      const o = this.knits[i], u = k.pulled < 0 ? 0 : k.pulled / WEB.unravel, near = Math.abs(p.z - k.spec.thread.z) < 80;
      o.mesh.visible = near && u < 1;
      const F = o.mesh.geometry.getAttribute('fill') as THREE.BufferAttribute;
      if (o.mesh.visible && k.pulled >= 0) {
        for (let n = 0; n < o.loops.length; n++) F.setX(n, o.loops[n] < u ? -1 : 1);
        F.needsUpdate = true;
      }
      // The thread: hanging off it in a curl; pulled, a line of it flying out over your shoulder
      o.thread.visible = near && u < 1.4;
      const T = o.thread.geometry.getAttribute('position') as THREE.BufferAttribute, t = k.spec.thread, b = k.spec.box;
      const row = b.max.y - Math.min(1, u) * (b.max.y - b.min.y), side = t.x + Math.sin(u * 40) * (b.max.x - 1) * Math.min(1, u * 9);
      for (let n = 0; n < 24; n++) {
        const e = n / 23;
        if (k.pulled < 0) T.setXYZ(n, t.x + Math.sin(e * 9 + sim.time * 2) * 0.35 * e, t.y + 2.2 * (1 - e) , t.z + 0.12 + e * 0.3);
        else T.setXYZ(n, side + (p.x - side) * e, row + (p.y + 1.2 - row) * e + Math.sin(e * 14 - sim.time * 40) * 0.5 * Math.sin(e * Math.PI), b.max.z + (p.z - b.max.z) * e);
      }
      T.needsUpdate = true;
      this.set(o.knot, near && k.pulled < 0 ? 'shoot' : 'off', sim.time, i);
    });

    this.pins.forEach((o, i) => {
      const gone = w.pins[i], open = pinOpen(w, i), near = Math.abs(p.z - o.knot.at.z) < 100;
      o.open += ((open ? 1 : 0) - o.open) * Math.min(1, dt * 7);
      o.hood.visible = near && !gone;
      o.hood.scale.setScalar(1 + o.open * 0.9);
      (o.hood.material as THREE.MeshStandardMaterial).transparent = true;
      (o.hood.material as THREE.MeshStandardMaterial).opacity = 1 - o.open;
      (o.hood.material as THREE.MeshStandardMaterial).depthWrite = o.open < 0.5;
      o.hood.rotation.set(sim.time * 0.7, sim.time, 0);
      o.string.visible = near && !gone;
      this.set(o.knot, near && !gone && o.open > 0.1 ? 'shoot' : 'off', sim.time, i);
    });
    if (this.sketch) {
      const m = this.sketch.material as THREE.ShaderMaterial;
      this.sketch.visible = p.z < -350;
      m.uniforms.you.value = p.z + (w.dropped >= 0 ? 0 : 1e4);
      m.uniforms.t.value = sim.time;
    }
  }
}
