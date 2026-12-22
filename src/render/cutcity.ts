// Mission 2's city, drawn (src/levels/mission2.ts), and cut up (src/game/sweep.ts): the buildings along the way
// (offices, brick, glass; the sun low on them, lights coming on), more of them out behind those to the skyline,
// the vending machines; and what's under it all, once it's gone: the world's own grid, glowing, a long way down.
// The cut itself is a curtain of red light coming up the way after you. What it's been through comes apart as it
// falls: every building in slabs, sheared along clean slanting lines, sliding off each other and tumbling away.
// The boxes to stand on (roads, roofs) are drawn by src/render/world.ts; the same goes for them when they're cut.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Box } from '../game/collision';
import type { Block, Level } from '../game/level';
import { type SweepState, along, wayAt } from '../game/sweep';
import { beat } from './calm';

const CUT = '#ff3048';
/** A tile of windows covers this many metres. */
const TILE = 12;
/** How many slabs can be falling at once, how long each falls, and how fast it goes. */
const SLABS = 190;
const FALL = 3.2;
const GRAVITY = 15;
/** The grid under the world. */
const UNDER = -46;

type Style = 'office' | 'brick' | 'glass';
const STYLES: Style[] = ['office', 'brick', 'glass'];

let seed = 1;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** A face of a building: windows, floor by floor. The second canvas is what's lit. */
function facade(style: Style): { map: THREE.CanvasTexture; glow: THREE.CanvasTexture } {
  const S = 256;
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = S;
    return { c, g: c.getContext('2d')! };
  };
  const a = make(), e = make();
  const wall = { office: '#b9a79f', brick: '#8f5347', glass: '#3f4a63' }[style];
  a.g.fillStyle = wall;
  a.g.fillRect(0, 0, S, S);
  e.g.fillStyle = '#000';
  e.g.fillRect(0, 0, S, S);
  if (style === 'brick') {
    for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 16) {
      a.g.fillStyle = `rgba(${rand() < 0.5 ? '40,10,10' : '255,200,170'},${rand() * 0.14})`;
      a.g.fillRect(x + ((y / 8) % 2) * 8, y, 15, 7);
    }
  }
  const nx = style === 'glass' ? 8 : 4, ny = 4;
  const w = S / nx, h = S / ny;
  for (let j = 0; j < ny; j++) {
    // Each floor's edge
    a.g.fillStyle = style === 'glass' ? '#262d40' : 'rgba(40,20,30,0.35)';
    a.g.fillRect(0, j * h, S, style === 'glass' ? 6 : 5);
    for (let i = 0; i < nx; i++) {
      const pad = style === 'glass' ? 2 : 12, top = style === 'glass' ? 6 : 16, hh = h - top - (style === 'glass' ? 2 : 14);
      const lit = rand() < 0.2;
      const gr = a.g.createLinearGradient(0, j * h, 0, (j + 1) * h);
      gr.addColorStop(0, style === 'glass' ? '#c98a86' : '#6b5568');
      gr.addColorStop(1, style === 'glass' ? '#4a4f74' : '#2c2638');
      a.g.fillStyle = gr;
      a.g.fillRect(i * w + pad, j * h + top, w - pad * 2, hh);
      if (lit) {
        e.g.fillStyle = rand() < 0.75 ? '#ffc27a' : '#cfe4ff';
        e.g.fillRect(i * w + pad, j * h + top, w - pad * 2, hh);
      }
      if (style !== 'glass') {
        a.g.fillStyle = 'rgba(255,235,215,0.55)';
        a.g.fillRect(i * w + pad - 3, j * h + top + hh, w - pad * 2 + 6, 4);
        a.g.fillStyle = 'rgba(30,16,26,0.7)';
        a.g.fillRect(i * w + w / 2 - 1, j * h + top, 2, hh);
      }
    }
  }
  const tex = (c: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  return { map: tex(a.c), glow: tex(e.c) };
}

/** Boxes as one mesh: sides tiled in metres (`up`: heights measured from there), plain tops and undersides. */
function boxes(list: readonly { box: Box; tint: THREE.Color }[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  const roof = new THREE.Color();
  for (const { box: { min: p, max: q }, tint } of list) {
    const X = q.x - p.x, Y = q.y - p.y, Z = q.z - p.z;
    roof.copy(tint).multiplyScalar(0.8);
    const face = (o: number[], u: number[], w: number[], n: number[], su: number, u0: number, v0: number, v1: number, c: THREE.Color) => {
      const k = pos.length / 3;
      for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        pos.push(o[0] + u[0] * a + w[0] * b, o[1] + u[1] * a + w[1] * b, o[2] + u[2] * a + w[2] * b);
        nor.push(...n);
        uv.push((u0 + a * su) / TILE, (v0 + b * (v1 - v0)) / TILE);
        col.push(c.r, c.g, c.b);
      }
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    face([p.x, p.y, q.z], [X, 0, 0], [0, Y, 0], [0, 0, 1], X, p.x, p.y, q.y, tint);
    face([q.x, p.y, p.z], [-X, 0, 0], [0, Y, 0], [0, 0, -1], X, p.x, p.y, q.y, tint);
    face([q.x, p.y, q.z], [0, 0, -Z], [0, Y, 0], [1, 0, 0], Z, p.z, p.y, q.y, tint);
    face([p.x, p.y, p.z], [0, 0, Z], [0, Y, 0], [-1, 0, 0], Z, p.z, p.y, q.y, tint);
    // (Tops and undersides take one spot of the wall between windows: plain)
    face([p.x, q.y, q.z], [X, 0, 0], [0, 0, -Z], [0, 1, 0], 0, 0.1, 0.35, 0.35, roof);
    face([p.x, p.y, p.z], [X, 0, 0], [0, 0, Z], [0, -1, 0], 0, 0.1, 0.35, 0.35, roof);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

/** A vending machine: a lit front, its rows of bottles, a slot. Faces +Z. */
function vending(): THREE.Group {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#d8263a';
  g.fillRect(0, 0, 64, 128);
  g.fillStyle = '#fff6e6';
  g.fillRect(6, 8, 52, 70);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
    g.fillStyle = ['#3ac46a', '#2a8ae0', '#f0a020', '#e04060'][(i + j * 2) % 4];
    g.fillRect(9 + i * 8, 12 + j * 17, 6, 12);
  }
  g.fillStyle = '#ffffff';
  g.fillRect(26, 88, 12, 4);
  g.fillRect(30, 84, 4, 12);
  g.fillStyle = '#2a0a12';
  g.fillRect(10, 104, 44, 14);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const body = new THREE.MeshStandardMaterial({ color: '#c02036', roughness: 0.5, metalness: 0.2 });
  const front = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.9, roughness: 0.4 });
  const o = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1.9, 0.94), [body, body, body, body, front, front]);
  m.castShadow = true;
  o.add(m);
  return o;
}

const CARS = ['#d8d2c8', '#b8323a', '#2f6fa8', '#e0a030', '#4a8a6a', '#6a5a8a'];
/** A car (1.9 wide, 4.2 long, 1.3 high; faces -Z), parked where its driver left it. A taxi has its light on. */
function car(colour: string, taxi: boolean): THREE.Group {
  const paint = new THREE.MeshStandardMaterial({ color: taxi ? '#f0b428' : colour, roughness: 0.35, metalness: 0.35 });
  const glass = new THREE.MeshStandardMaterial({ color: '#2a3448', roughness: 0.1, metalness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1a1a20', roughness: 0.8 });
  const o = new THREE.Group();
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const k = new THREE.Mesh(g, m);
    k.position.set(x, y, z);
    k.castShadow = true;
    o.add(k);
    return k;
  };
  add(new RoundedBoxGeometry(1.9, 0.56, 4.2, 3, 0.16), paint, 0, 0.56, 0);
  add(new RoundedBoxGeometry(1.62, 0.52, 2.2, 3, 0.18), glass, 0, 1.0, 0.2);
  add(new RoundedBoxGeometry(1.5, 0.1, 1.7, 2, 0.05), paint, 0, 1.25, 0.2);
  for (const x of [-0.82, 0.82]) for (const z of [-1.3, 1.3]) add(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14).rotateZ(Math.PI / 2), dark, x, 0.34, z);
  const front = new THREE.MeshBasicMaterial({ color: '#ffe8b8' }), back = new THREE.MeshBasicMaterial({ color: '#ff3a30' });
  for (const x of [-0.65, 0.65]) {
    add(new THREE.BoxGeometry(0.36, 0.14, 0.05), front, x, 0.64, -2.09);
    add(new THREE.BoxGeometry(0.36, 0.12, 0.05), back, x, 0.66, 2.09);
  }
  if (taxi) add(new THREE.BoxGeometry(0.6, 0.16, 0.24), front, 0, 1.33, 0.2);
  return o;
}

interface Slab {
  mesh: THREE.Mesh;
  edge: THREE.Mesh;
  t: number;
  wait: number;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  /** A scrap of it that doesn't fall: it hangs there, turning, this long. */
  drift: number;
}

export class CutCity {
  private readonly root = new THREE.Group();
  private readonly mats: Record<Style, THREE.MeshStandardMaterial>;
  private readonly plain = new Map<string, THREE.MeshStandardMaterial>();
  /** What's in each group (its buildings, its machine), and how to take a building apart. */
  private readonly groups = new Map<string, THREE.Object3D[]>();
  private readonly styleOf = new Map<Box, { style: Style; tint: THREE.Color }>();
  private readonly far = new Map<string, { box: Box; tint: THREE.Color; style: Style }[]>();
  private readonly slabs: Slab[] = [];
  private readonly curtain: THREE.Mesh;
  private readonly curtainMat: THREE.ShaderMaterial;
  private readonly foot: THREE.Mesh;
  private readonly under: THREE.Mesh;
  private readonly underMat: THREE.ShaderMaterial;
  private readonly edgeMat = new THREE.MeshBasicMaterial({ color: CUT, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly shaking = new Map<string, number>();

  constructor(scene: THREE.Object3D, level: Level) {
    scene.add(this.root);
    seed = 41;
    this.mats = Object.fromEntries(STYLES.map((s) => {
      const { map, glow } = facade(s);
      return [s, new THREE.MeshStandardMaterial({ map, emissiveMap: glow, emissive: '#ffffff', emissiveIntensity: 0.85, vertexColors: true, roughness: s === 'glass' ? 0.25 : 0.85, metalness: s === 'glass' ? 0.35 : 0 })];
    })) as unknown as Record<Style, THREE.MeshStandardMaterial>;

    const spec = level.sweep!;
    const byGroup = new Map<string, { box: Box; style: Style; tint: THREE.Color }[]>();
    const put = (group: string, box: Box) => {
      const style = STYLES[Math.floor(rand() * 3)];
      const tint = new THREE.Color().setHSL(0.03 + rand() * 0.07, 0.1 + rand() * 0.25, 0.72 + rand() * 0.22);
      this.styleOf.set(box, { style, tint });
      const list = byGroup.get(group) ?? [];
      list.push({ box, style, tint });
      byGroup.set(group, list);
    };
    for (const b of level.blocks) {
      if (!b.unseen || !b.group) continue;
      if (b.breakable) {
        const o = vending();
        o.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
        // Its front to the road
        const q = wayAt(spec, along(spec, o.position)), dx = q.x - o.position.x, dz = q.z - o.position.z;
        o.rotation.y = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? Math.PI / 2 : -Math.PI / 2) : dz > 0 ? 0 : Math.PI;
        this.root.add(o);
        this.groups.set(b.group, [o]);
      } else if (b.look === 'boxcar') {
        const long = b.max.z - b.min.z > b.max.x - b.min.x;
        const o = car(CARS[Math.floor(rand() * CARS.length)], rand() < 0.3);
        o.position.set((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2);
        o.rotation.y = (long ? 0 : Math.PI / 2) + (rand() < 0.5 ? Math.PI : 0);
        this.root.add(o);
        this.groups.set(b.group, [...(this.groups.get(b.group) ?? []), o]);
      } else if (b.kind === 'wall' && /^(c\d|sq)/.test(b.group)) put(b.group, b);
    }
    // The rest of the city, out past the buildings you can touch: each goes with the stretch of the way it's by
    const near = level.blocks.filter((b) => b.kind === 'wall' && b.unseen);
    const xs = spec.path.map((p) => p.x), zs = spec.path.map((p) => p.z);
    for (let x = Math.min(...xs) - 96; x <= Math.max(...xs) + 96; x += 19) {
      for (let z = Math.min(...zs) - 96; z <= Math.max(...zs) + 60; z += 19) {
        const cx = x + (rand() - 0.5) * 4, cz = z + (rand() - 0.5) * 4, w = 6 + rand() * 2.5, d = 6 + rand() * 2.5;
        if (rand() < 0.12) continue;
        const box = { min: { x: cx - w, y: -26, z: cz - d }, max: { x: cx + w, y: 16 + rand() * rand() * 62, z: cz + d } };
        const m = 2.5;
        if (near.some((b) => box.min.x < b.max.x + m && box.max.x > b.min.x - m && box.min.z < b.max.z + m && box.max.z > b.min.z - m)) continue;
        // (Not on the way itself)
        const s = along(spec, { x: cx, z: cz }), q = wayAt(spec, s);
        if (Math.hypot(q.x - cx, q.z - cz) < 17) continue;
        const end = spec.sections[spec.sections.length - 1].s1;
        const k = spec.sections.find((c) => s < c.s1);
        put(k && s < end - 24 ? k.groups[0] : 'sqCity', box);
        const { style, tint } = this.styleOf.get(box)!;
        const group = k && s < end - 24 ? k.groups[0] : 'sqCity';
        this.far.set(group, [...(this.far.get(group) ?? []), { box, style, tint }]);
      }
    }
    for (const [group, list] of byGroup) {
      for (const style of STYLES) {
        const some = list.filter((b) => b.style === style);
        if (!some.length) continue;
        const mesh = new THREE.Mesh(boxes(some), this.mats[style]);
        mesh.castShadow = mesh.receiveShadow = true;
        this.root.add(mesh);
        this.groups.set(group, [...(this.groups.get(group) ?? []), mesh]);
      }
    }

    // Slabs, for what's falling
    const unit = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < SLABS; i++) {
      const mesh = new THREE.Mesh(unit, this.mats.office);
      const edge = new THREE.Mesh(unit, this.edgeMat);
      mesh.visible = false;
      mesh.add(edge);
      this.root.add(mesh);
      this.slabs.push({ mesh, edge, t: 99, wait: 0, vel: new THREE.Vector3(), spin: new THREE.Vector3(), drift: 0 });
    }

    // The cut: a curtain of light across everything
    this.curtainMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPower: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform float uTime, uPower;
        varying vec2 vUv;
        float h(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
        void main() {
          vec2 m = vUv * vec2(150.0, 110.0);
          float up = 1.0 - vUv.y;
          float side = smoothstep(0.0, 0.12, vUv.x) * smoothstep(0.0, 0.12, 1.0 - vUv.x);
          vec2 cell = floor(m / 1.6);
          float bits = step(0.955, h(cell + floor(uTime * 9.0) * vec2(0.0, 1.0)));
          float scan = 0.5 + 0.5 * sin(m.y * 2.2 - uTime * 16.0);
          float line = smoothstep(0.93, 1.0, abs(fract(m.x / 5.0) - 0.5) * 2.0);
          float a = (0.17 + 0.08 * scan + 0.4 * line + 0.6 * bits) * (0.25 + 0.75 * up * up) * side * uPower;
          gl_FragColor = vec4(vec3(1.0, 0.16, 0.24) * a + vec3(0.7, 0.6, 0.6) * bits * a, a);
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    });
    this.curtain = new THREE.Mesh(new THREE.PlaneGeometry(150, 110), this.curtainMat);
    this.curtain.renderOrder = 6;
    this.foot = new THREE.Mesh(new THREE.BoxGeometry(150, 0.12, 0.3), new THREE.MeshBasicMaterial({ color: '#ffb0b8', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.root.add(this.curtain, this.foot);

    // Under the world: its grid, going on for ever
    this.underMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uAt: { value: new THREE.Vector2() }, uFog: { value: new THREE.Color(level.theme?.fog ?? '#000000') } },
      vertexShader: 'varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `
        uniform float uTime; uniform vec2 uAt; uniform vec3 uFog;
        varying vec3 vP;
        float grid(vec2 p, float w) { vec2 g = abs(fract(p - 0.5) - 0.5) / (fwidth(p) * w); return 1.0 - min(min(g.x, g.y), 1.0); }
        void main() {
          float d = distance(vP.xz, uAt);
          float a = grid(vP.xz / 6.0, 1.3) * 0.5 + grid(vP.xz / 30.0, 2.2);
          float pulse = smoothstep(0.96, 1.0, sin((vP.x + vP.z) * 0.05 - uTime * 1.4));
          vec3 deep = vec3(0.045, 0.02, 0.075);
          vec3 c = deep + vec3(1.0, 0.24, 0.36) * a * (0.55 + pulse);
          gl_FragColor = vec4(mix(c, uFog, smoothstep(70.0, 230.0, d)), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.under = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), this.underMat);
    this.under.position.y = UNDER;
    this.root.add(this.under);
  }

  /** A group's put back (or taken away) at once. */
  show(group: string, on: boolean): void {
    for (const o of this.groups.get(group) ?? []) {
      o.visible = on;
      o.position.setY(o.userData.y ?? o.position.y);
    }
    if (on) this.shaking.delete(group);
  }

  /** It trembles (till it goes, or it's put back). */
  tremble(group: string): void {
    this.shaking.set(group, 1);
  }

  /** Sliced: its pieces come apart and fall. `from`: what cut it came from here (pieces go in turn from there). */
  cut(group: string, list: readonly Block[], from: { x: number; z: number }): void {
    this.show(group, false);
    this.shaking.delete(group);
    const near = list.filter((b) => !b.breakable).map((b) => ({ box: b as Box, block: b }));
    const all: { box: Box; block?: Block }[] = [...near, ...(this.far.get(group) ?? [])];
    // (Everything near at hand; what's far off, only the biggest of it)
    all.sort((m, n) => dist(m.box, from) - dist(n.box, from));
    for (const { box, block } of all.slice(0, 26)) this.split(box, block, from);
  }

  private split(box: Box, block: Block | undefined, from: { x: number; z: number }): void {
    const X = box.max.x - box.min.x, Z = box.max.z - box.min.z;
    const y0 = Math.max(box.min.y, -14), Y = box.max.y - y0;
    const how = this.styleOf.get(box) ?? (block && this.styleOf.get(block));
    // A building in three or four, sheared the same way; a slab of road in one
    const n = Y > 9 ? 3 + (Math.random() < 0.5 ? 1 : 0) : 1;
    const lean = new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
    const delay = Math.min(0.9, dist(box, from) / 50) + Math.random() * 0.12;
    for (let i = 0; i < n; i++) {
      const s = this.free();
      const h = Y / n;
      s.t = 0;
      s.wait = delay + (n - 1 - i) * 0.13; // the top goes first
      s.mesh.visible = true;
      s.mesh.material = how ? this.plainOf(`#${new THREE.Color({ office: '#a08e8c', brick: '#80483e', glass: '#454e6a' }[how.style]).multiply(how.tint).getHexString()}`) : this.plainOf(block?.look === 'asphalt' ? '#4c4c54' : block?.look === 'marble' ? '#d8d4cc' : block?.look === 'hazard' ? '#d09a30' : block?.look === 'boxcar' ? '#b8323a' : '#a89f94');
      s.mesh.position.set((box.min.x + box.max.x) / 2, y0 + h * (i + 0.5), (box.min.z + box.max.z) / 2);
      s.mesh.rotation.set(0, 0, 0);
      s.mesh.scale.set(X * 0.995, h * 0.995, Z * 0.995);
      s.edge.scale.set(1.012, Math.min(0.5, 0.16 / h), 1.012);
      s.edge.position.y = 0.5;
      const slide = n > 1 ? 2.2 + i * 1.7 : 0.8;
      s.vel.set(lean.x * slide, n > 1 ? 0 : -1, lean.z * slide);
      const tip = n > 1 ? 0.16 + i * 0.1 : 0.35;
      s.spin.set(lean.z * tip + (Math.random() - 0.5) * 0.1, 0, -lean.x * tip + (Math.random() - 0.5) * 0.1);
      if (i === 0 && n > 1) this.scraps(box, s.mesh.material as THREE.Material, delay);
    }
  }

  /** The slab that's been done with longest. */
  private free(): Slab {
    const s = this.slabs.reduce((m, k) => (k.t - k.wait - k.drift > m.t - m.wait - m.drift ? k : m));
    s.drift = 0;
    return s;
  }

  /** Scraps of a building left hanging where it was. */
  private scraps(box: Box, mat: THREE.Material, wait: number): void {
    for (let i = 0; i < 2; i++) {
      const s = this.free();
      const w = 0.6 + Math.random() * 2.2, h = 0.5 + Math.random() * 2;
      s.t = 0;
      s.wait = wait + 0.4;
      s.drift = 11 + Math.random() * 5;
      s.mesh.material = mat;
      s.mesh.visible = false;
      s.mesh.scale.set(w, h, 0.6 + Math.random() * 1.6);
      s.edge.scale.set(1.03, 0.12, 1.03);
      s.edge.position.y = 0.5;
      s.mesh.position.set(box.min.x + Math.random() * (box.max.x - box.min.x), 1 + Math.random() * Math.min(26, box.max.y), box.min.z + Math.random() * (box.max.z - box.min.z));
      s.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      s.vel.set((Math.random() - 0.5) * 0.5, 0.15 + Math.random() * 0.3, (Math.random() - 0.5) * 0.5);
      s.spin.set((Math.random() - 0.5) * 0.7, 0, (Math.random() - 0.5) * 0.7);
    }
  }

  private plainOf(colour: string): THREE.MeshStandardMaterial {
    let m = this.plain.get(colour);
    if (!m) this.plain.set(colour, (m = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.85 })));
    return m;
  }

  /** `at`: the camera. */
  sync(time: number, dt: number, w: SweepState | null, at: { x: number; z: number }): void {
    // The grid below goes where you go
    this.under.position.set(at.x, UNDER, at.z);
    this.underMat.uniforms.uTime.value = time;
    this.underMat.uniforms.uAt.value.set(at.x, at.z);
    const on = !!w?.on && w.s < (w.spec.sections[w.spec.sections.length - 1]?.s1 ?? 0) - 2;
    this.curtain.visible = this.foot.visible = on;
    if (on) {
      const q = wayAt(w.spec, w.s), a = Math.atan2(q.dx, q.dz);
      this.curtain.position.set(q.x, 30, q.z);
      this.curtain.rotation.y = a;
      this.foot.position.set(q.x, 0.2, q.z);
      this.foot.rotation.y = a;
      this.curtainMat.uniforms.uTime.value = time;
      this.curtainMat.uniforms.uPower.value = w.held ? 0.5 : w.wait > 0 ? 0.7 : 1;
    }
    for (const g of this.shaking.keys()) {
      for (const o of this.groups.get(g) ?? []) {
        o.userData.y ??= o.position.y;
        o.position.y = o.userData.y + (Math.random() - 0.5) * 0.16;
      }
    }
    for (const s of this.slabs) {
      if (s.t >= (s.drift || FALL) + s.wait) {
        s.mesh.visible = false;
        continue;
      }
      s.t += dt;
      const t = s.t - s.wait;
      if (t <= 0) continue;
      if (s.drift) {
        // (Out of nothing, and back into it)
        s.mesh.visible = true;
        s.edge.visible = true;
        s.mesh.position.addScaledVector(s.vel, dt);
        s.mesh.rotation.x += s.spin.x * dt;
        s.mesh.rotation.z += s.spin.z * dt;
        if (t > s.drift - 0.8) s.mesh.visible = beat(time, 14) % 2 === 0;
        continue;
      }
      // Sliding off first (along the cut), then away
      const drop = Math.max(0, t - 0.22);
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.position.y -= GRAVITY * drop * dt;
      s.mesh.rotation.x += s.spin.x * dt * Math.min(2, 0.3 + drop * 1.6);
      s.mesh.rotation.z += s.spin.z * dt * Math.min(2, 0.3 + drop * 1.6);
      s.edge.visible = t < 1.4;
    }
  }
}

const dist = (b: Box, p: { x: number; z: number }) => Math.hypot((b.min.x + b.max.x) / 2 - p.x, (b.min.z + b.max.z) / 2 - p.z);
