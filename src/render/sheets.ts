// CLIP's sheets (Mission 7: src/game/sheets.ts), drawn.
//  - The sheet: a pane of glowing grid across the way, rows of it slipping, bright at its edges; hit its handle and a
//    ring goes out over it.
//  - What it cuts: the drawn world stops dead at it, filled in magenta where it's been cut through (so a house is a
//    solid slice, not a hollow box); past it, the frame of what isn't drawn: what you can stand on in mint, the rest violet.
//  - Its handle: like the one on a thing you've picked out to move: a white box on it, an arrow the way it goes.
// The clipping planes here are shared by everything a sheet cuts: move one, and the lot goes with it.
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import type { Block } from '../game/level';
import type { Sheet } from '../game/sheets';
import { COLLAPSE_PLANE } from './world';

const MINT = '#40ffd0', MAGENTA = '#ff40c0';

/** A sheet's two planes: what's kept on its drawn side, and on the other. */
const planes = new Map<string, { drawn: THREE.Plane; undrawn: THREE.Plane }>();
export function sheetPlane(id: string, undrawn: boolean): THREE.Plane {
  let p = planes.get(id);
  if (!p) {
    p = { drawn: new THREE.Plane(new THREE.Vector3(0, 0, 1), 1e6), undrawn: new THREE.Plane(new THREE.Vector3(0, 0, -1), -1e6) };
    planes.set(id, p);
  }
  return undrawn ? p.undrawn : p.drawn;
}
/** A block's planes: its sheets', and the world's edge. */
export const cutPlanes = (b: Block): THREE.Plane[] => [COLLAPSE_PLANE, ...(b.sheets ?? []).map((id) => sheetPlane(id, !!b.undrawn))];

/** Windows for the houses a sheet goes through (the others get proper facades: src/render/scenery.ts): a storey every
 *  three metres, a window every two and a bit, a few of them lit. */
let house: THREE.CanvasTexture | null = null;
export function houseTexture(): THREE.CanvasTexture {
  if (house) return house;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#6a6788';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},${Math.random() * 0.06})`; g.fillRect(Math.random() * 256, Math.random() * 256, 3 + Math.random() * 9, 2); }
  for (let y = 0; y < 2; y++) {
    g.fillStyle = '#c8c0d8'; g.fillRect(0, y * 128 + 118, 256, 6);
    for (let x = 0; x < 2; x++) {
      const px = x * 128 + 36, py = y * 128 + 28, lit = x === 1 && y === 0;
      g.fillStyle = '#c8c0d8'; g.fillRect(px - 7, py - 7, 70, 82);
      g.fillStyle = lit ? '#ffd890' : '#1c1a34'; g.fillRect(px, py, 56, 68);
      g.fillStyle = '#c8c0d8'; g.fillRect(px + 26, py, 4, 68); g.fillRect(px, py + 30, 56, 4);
      g.fillStyle = '#a49cbc'; g.fillRect(px - 11, py + 72, 78, 8);
    }
  }
  house = new THREE.CanvasTexture(c);
  house.colorSpace = THREE.SRGBColorSpace;
  house.wrapS = house.wrapT = THREE.RepeatWrapping;
  house.repeat.set(1 / 5, 1 / 6);
  house.anisotropy = 4;
  return house;
}

/** Boxes, as one mesh (and as the lines of their edges). */
function boxes(list: readonly { min: Vec3; max: Vec3 }[]): { solid: THREE.BufferGeometry; lines: THREE.BufferGeometry } {
  const pos: number[] = [], at: number[] = [], line: number[] = [];
  const one = new THREE.BoxGeometry(1, 1, 1), edges = new THREE.EdgesGeometry(one), p = one.getAttribute('position'), idx = one.getIndex()!, e = edges.getAttribute('position');
  for (const b of list) {
    const s = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z], m = [(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2], n = pos.length / 3;
    for (let i = 0; i < p.count; i++) pos.push(p.getX(i) * s[0] + m[0], p.getY(i) * s[1] + m[1], p.getZ(i) * s[2] + m[2]);
    for (let i = 0; i < idx.count; i++) at.push(idx.getX(i) + n);
    for (let i = 0; i < e.count; i++) line.push(e.getX(i) * s[0] + m[0], e.getY(i) * s[1] + m[1], e.getZ(i) * s[2] + m[2]);
    // A slab to stand on has a grid on it, so you can see how far off it is
    if (s[1] <= 0.6) {
      const y = b.max.y + 0.01;
      for (let x = Math.ceil(b.min.x + 0.2); x < b.max.x - 0.1; x++) line.push(x, y, b.min.z, x, y, b.max.z);
      for (let z = Math.ceil(b.min.z + 0.2); z < b.max.z - 0.1; z++) line.push(b.min.x, y, z, b.max.x, y, z);
    }
  }
  const solid = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  solid.setIndex(at);
  return { solid, lines: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(line, 3)) };
}

const VERT = /* glsl */ `
  varying vec2 vP; varying vec3 vW;
  void main() { vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = /* glsl */ `
  uniform float uTime, uHit, uAlpha; uniform vec2 uHalf, uHandle; uniform vec3 uColour, uOther;
  varying vec2 vP; varying vec3 vW;
  float h(float n) { return fract(sin(n * 91.7) * 4371.3); }
  float line(float v, float w) { float f = abs(fract(v) - 0.5); float a = fwidth(v) * 0.8 + w; return smoothstep(0.5 - a, 0.5, f); }
  void main() {
    vec2 p = vP;
    float row = floor(p.y * 2.5), tick = floor(uTime * 9.0);
    float slip = step(0.94, h(row + tick * 13.0));
    p.x += slip * (h(row * 3.0 + tick) - 0.5) * 1.6;
    float grid = max(line(p.x, 0.012), line(p.y, 0.012));
    float fine = max(line(p.x * 4.0, 0.02), line(p.y * 4.0, 0.02)) * 0.12;
    vec2 e = uHalf - abs(vP);
    float close = smoothstep(0.4, 4.0, distance(vW, cameraPosition));
    float rim = smoothstep(0.16, 0.0, min(e.x, e.y)) * mix(0.15, 1.0, close);
    float scan = pow(max(0.0, sin(vP.y * 0.9 - uTime * 2.2)), 12.0) * 0.3;
    float d = distance(vP, uHandle), ring = uHit * smoothstep(0.7, 0.0, abs(d - (1.0 - uHit) * 9.0));
    float halo = exp(-d * 0.55) * (0.22 + uHit * 0.6);
    float a = (0.055 + grid * 0.42 + fine + scan * 0.5 + slip * 0.16 + halo + ring * 0.8) * mix(0.25, 1.0, close) + rim * 1.1;
    vec3 c = mix(uColour, uOther, slip * 0.8 + ring * 0.4);
    gl_FragColor = vec4(c * (1.0 + rim * 0.8), a * uAlpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

interface Rig {
  pane: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  handle: THREE.Group;
  box: THREE.Mesh;
  arrow: THREE.Group;
  frame: THREE.Group;
  things: THREE.Object3D[];
  alpha: number;
  axis: string;
}

export class SheetMeshes {
  private readonly rigs = new Map<string, Rig>();

  constructor(root: THREE.Object3D, blocks: readonly Block[], sheets: ReadonlyMap<string, Sheet>) {
    for (const [id, s] of sheets) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uHit: { value: 0 }, uAlpha: { value: 0 }, uHalf: { value: new THREE.Vector2(1, 1) }, uHandle: { value: new THREE.Vector2() }, uColour: { value: new THREE.Color((s.spec.id === 'far' || s.spec.id === 'out') ? MAGENTA : MINT) }, uOther: { value: new THREE.Color((s.spec.id === 'far' || s.spec.id === 'out') ? MINT : MAGENTA) } },
      });
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      pane.renderOrder = 4;
      pane.frustumCulled = false;
      // Its handle: a box, brackets round it, an arrow through it the way it goes
      const handle = new THREE.Group(), white = new THREE.MeshBasicMaterial({ color: '#ffffff' }), colour = new THREE.MeshBasicMaterial({ color: (s.spec.id === 'far' || s.spec.id === 'out') ? MAGENTA : MINT });
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), white);
      const arrow = new THREE.Group(), shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.75), colour), tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 12).rotateX(-Math.PI / 2).translate(0, 0, -1.45), colour);
      arrow.add(shaft, tip);
      const frame = new THREE.Group(), bar = new THREE.BoxGeometry(0.3, 0.05, 0.05);
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const v of [0, 1]) {
        const b = new THREE.Mesh(bar, colour);
        b.position.set(x * (v ? 0.62 : 0.5), y * (v ? 0.5 : 0.62), 0);
        if (v) b.rotation.z = Math.PI / 2;
        frame.add(b);
      }
      handle.add(box, arrow, frame);
      root.add(pane, handle);
      const things: THREE.Object3D[] = [];
      // The cut faces: the insides of what's drawn, filled in flat
      const drawn = blocks.filter((b) => b.sheets?.[0] === id && !b.undrawn && !b.unseen);
      if (drawn.length) {
        const cap = new THREE.MeshBasicMaterial({ color: '#8a1c78', side: THREE.BackSide, clippingPlanes: cutPlanes(drawn[0]) });
        const m = new THREE.Mesh(boxes(drawn).solid, cap);
        m.frustumCulled = false;
        things.push(m);
      }
      const wires = blocks.filter((b) => b.undrawn && b.sheets?.[0] === id);
      for (const walk of [true, false]) {
        const some = wires.filter((b) => (b.max.y - b.min.y <= 0.6) === walk);
        if (!some.length) continue;
        const g = boxes(some), clip = cutPlanes(some[0]);
        const fill = new THREE.MeshBasicMaterial({ color: walk ? '#0e5a52' : '#2a1450', transparent: true, opacity: walk ? 0.62 : 0.2, depthWrite: walk, side: THREE.DoubleSide, clippingPlanes: clip, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
        const line = new THREE.LineBasicMaterial({ color: walk ? MINT : '#b070ff', transparent: true, opacity: walk ? 1 : 0.85, clippingPlanes: clip, toneMapped: false });
        const f = new THREE.Mesh(g.solid, fill), l = new THREE.LineSegments(g.lines, line);
        f.frustumCulled = l.frustumCulled = false;
        f.renderOrder = 2;
        l.renderOrder = 3;
        things.push(f, l);
      }
      for (const t of things) root.add(t);
      this.rigs.set(id, { pane, mat, handle, box, arrow, frame, things, alpha: 0, axis: '' });
    }
  }

  /** `live`: whether this one's handle can be shot now. */
  sync(sheets: ReadonlyMap<string, Sheet>, time: number, dt: number, eye: Vec3, live: (s: Sheet) => boolean): void {
    for (const [id, r] of this.rigs) {
      const s = sheets.get(id);
      const on = !!s?.on, a = s?.spec.area;
      const far = !!a && Math.max(a.min.z - eye.z, eye.z - a.max.z) > 170;
      r.alpha += ((on ? 1 : 0) - r.alpha) * Math.min(1, dt * 8);
      const show = !!s && !far && (on || r.alpha > 0.02);
      r.pane.visible = show;
      for (const t of r.things) t.visible = !far;
      const P = planes.get(id);
      if (s && P) {
        // (one that's off cuts nothing: everything's drawn)
        const n = s.sign, at = on ? s.at : -n * 1e6;
        P.drawn.normal.set(s.axis === 'x' ? n : 0, s.axis === 'y' ? n : 0, s.axis === 'z' ? n : 0);
        P.drawn.constant = -n * at;
        P.undrawn.normal.copy(P.drawn.normal).negate();
        P.undrawn.constant = n * at;
      }
      r.handle.visible = show && !!s && !!s.spec.push && live(s);
      if (!show || !s || !a) continue;
      const cx = (a.min.x + a.max.x) / 2, cy = (a.min.y + a.max.y) / 2, cz = (a.min.z + a.max.z) / 2;
      const w = s.axis === 'x' ? a.max.z - a.min.z : a.max.x - a.min.x, h = s.axis === 'y' ? a.max.z - a.min.z : a.max.y - a.min.y;
      if (r.axis !== s.axis) {
        r.axis = s.axis;
        const g = r.pane.geometry;
        r.pane.geometry = new THREE.PlaneGeometry(w, h);
        g.dispose();
        r.pane.rotation.set(s.axis === 'y' ? -Math.PI / 2 : 0, s.axis === 'x' ? Math.PI / 2 : 0, 0);
        r.mat.uniforms.uHalf.value.set(w / 2, h / 2);
      }
      r.pane.position.set(s.axis === 'x' ? s.at : cx, s.axis === 'y' ? s.at : cy, s.axis === 'z' ? s.at : cz);
      const u = r.mat.uniforms;
      u.uTime.value = time;
      u.uHit.value = s.hit;
      u.uAlpha.value = r.alpha * (s.spec.push ? 1 : 0.85);
      const hd = s.handle;
      if (s.axis === 'x') u.uHandle.value.set(cz - hd.z, hd.y - cy);
      else if (s.axis === 'y') u.uHandle.value.set(hd.x - cx, cz - hd.z);
      else u.uHandle.value.set(hd.x - cx, hd.y - cy);
      if (!s.spec.push) u.uHandle.value.set(1e4, 1e4);
      r.handle.position.set(hd.x, hd.y, hd.z);
      r.handle.scale.setScalar(1.15 + s.hit * 0.45 + Math.sin(time * 5) * 0.05);
      // Its arrow points out into what isn't drawn
      const n = -s.sign;
      r.arrow.rotation.set(s.axis === 'y' ? (n > 0 ? Math.PI / 2 : -Math.PI / 2) : 0, s.axis === 'x' ? (n > 0 ? -Math.PI / 2 : Math.PI / 2) : s.axis === 'z' && n > 0 ? Math.PI : 0, 0);
      r.arrow.position.set(0, 0, 0);
      r.frame.lookAt(eye.x, eye.y, eye.z);
      r.box.rotation.y = r.box.rotation.x = time * 0.8;
    }
  }
}

/** The honeycomb of CLIP's glitch, on one flat pane so many metres across: for what moves (its walls, its cage). */
export function hexMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 1 }, uHalf: { value: new THREE.Vector2(1, 1) }, uColour: { value: new THREE.Color(MINT) }, uOther: { value: new THREE.Color(MAGENTA) } },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      uniform float uTime, uAlpha; uniform vec2 uHalf; uniform vec3 uColour, uOther; varying vec2 vP; varying vec3 vW;
      float h(vec2 n) { return fract(sin(dot(n, vec2(12.98, 78.23))) * 43758.5); }
      vec4 hex(vec2 p) { const vec2 s = vec2(1.0, 1.7320508); vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5; vec4 q = vec4(p - c.xy * s, p - (c.zw + 0.5) * s); return dot(q.xy, q.xy) < dot(q.zw, q.zw) ? vec4(q.xy, c.xy) : vec4(q.zw, c.zw + 0.5); }
      void main() {
        vec4 c = hex(vP * 1.7);
        vec2 q = abs(c.xy);
        float d = 0.5 - max(dot(q, vec2(0.5, 0.8660254)), q.x);
        float ring = smoothstep(0.0, 0.03, d) * smoothstep(0.13, 0.06, d);
        float wave = pow(max(0.0, sin(uTime * 3.0 - vP.y * 1.3 + vP.x * 0.2)), 3.0);
        float bad = step(0.95, h(c.zw + floor(uTime * 7.0)));
        vec2 e = uHalf - abs(vP);
        float rim = smoothstep(0.14, 0.0, min(e.x, e.y));
        float a = ring * (0.55 + wave * 0.6) + 0.08 + wave * 0.1 + bad * 0.35 + rim;
        gl_FragColor = vec4(mix(uColour, uOther, bad) * (1.0 + rim * 0.6), a * uAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
