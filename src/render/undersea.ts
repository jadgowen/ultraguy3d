// What's in Mission 3's caves (the rock itself: src/render/cavern.ts; what it does: src/game/deep.ts): FACE's skins over
// the tunnels and the cables that feed them, its gate; the slipstreams; the columns of sea standing in its dry hall, and
// the flood coming up in it; LURE; and the life down there: crystals and glow-worms (where the lamps are), jellyfish, fish,
// weed, daylight coming down in shafts, a drowned submarine, and the snow that's always falling in deep water.
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import { alongTrack, track } from '../game/deep';
import type { CaveSpec, Level } from '../game/level';
import type { Sim } from '../game/sim';
import { CATHEDRAL, GATE_HALL, HOLE, SUB, WELL } from '../levels/mission3';
import { Cavern, caveLight } from './cavern';
import { daylight } from './world';

const v3 = (p: Vec3) => new THREE.Vector3(p.x, p.y, p.z);

/** The water (and the air in the dry hall) by how far in you are: how far you see, its colour, how much daylight there is. */
export interface DeepAir { near: number; far: number; colour: THREE.Color; sun: number; sky: number }
const ZONES: { z0: number; z1: number; wet: [number, number, string]; air: [number, number, string]; sun: number; sky: number }[] = [
  { z0: 432, z1: 999, wet: [3, 70, '#12607c'], air: [45, 220, '#c8ecf4'], sun: 0.8, sky: 0.9 },
  { z0: 366, z1: 432, wet: [5, 92, '#093248'], air: [10, 80, '#15465a'], sun: 0.3, sky: 0.75 },
  { z0: 312, z1: 366, wet: [3, 56, '#082a48'], air: [10, 80, '#15465a'], sun: 0.1, sky: 0.7 },
  { z0: 266, z1: 312, wet: [3, 60, '#0c4260'], air: [12, 95, '#173e50'], sun: 0.35, sky: 0.85 },
  { z0: 212, z1: 266, wet: [1, 34, '#010a10'], air: [1, 34, '#010a10'], sun: 0, sky: 0.22 },
  { z0: 142, z1: 212, wet: [2, 46, '#06222e'], air: [2, 46, '#06222e'], sun: 0, sky: 0.5 },
  { z0: 48, z1: 142, wet: [5, 90, '#082e40'], air: [10, 80, '#15465a'], sun: 0.2, sky: 0.75 },
  { z0: -99, z1: 48, wet: [2, 42, '#1c5a72'], air: [30, 200, '#a8dcec'], sun: 1, sky: 1 },
];
const AIR: DeepAir = { near: 3, far: 60, colour: new THREE.Color(), sun: 1, sky: 1 };
export function deepAir(at: Vec3, wet: boolean): DeepAir {
  const z = ZONES.find((q) => at.z >= q.z0 && at.z < q.z1) ?? ZONES[0], [near, far, colour] = wet ? z.wet : z.air;
  AIR.near = near;
  AIR.far = far;
  AIR.colour.set(colour);
  // (Down the hole, it goes as you go)
  const down = z === ZONES[0] ? Math.max(0, Math.min(1, (-at.y - 2) / 34)) : 0;
  AIR.sun = z.sun * (1 - down * 0.7);
  AIR.sky = z.sky * (1 - down * 0.25);
  if (down > 0) AIR.colour.lerp(new THREE.Color('#0c3f58'), down);
  return AIR;
}

const OUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
const HEX = `
float hexEdge(vec2 p, out vec2 id) {
  vec2 r = vec2(1.0, 1.7320508), h = r * 0.5;
  vec2 a = mod(p, r) - h, b = mod(p - h, r) - h;
  vec2 g = dot(a, a) < dot(b, b) ? a : b;
  id = p - g;
  g = abs(g);
  return 0.5 - max(dot(g, normalize(r)), g.x);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5453); }`;

/** One of FACE's surfaces, stretched across a tunnel: hexes, each going in its own time when it lets go. */
function skinMaterial(colour: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uOpen: { value: 0 }, uHit: { value: 0 }, uC: { value: new THREE.Color(colour) } },
    vertexShader: 'varying vec3 vP; varying float vD; void main() { vP = position; vec4 m = modelViewMatrix * vec4(position, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 vP; varying float vD; uniform float uT, uOpen, uHit; uniform vec3 uC; ${HEX}
      void main() {
        vec2 id; float e = hexEdge(vP.xy / 1.5, id), h = hash(id);
        if (h < uOpen * 1.15 - 0.1) discard;
        float line = smoothstep(0.09, 0.02, e), wave = 0.5 + 0.5 * sin(length(id) * 1.6 - uT * 2.4);
        float crack = step(h, uHit) * (0.6 + 0.4 * sin(uT * 22.0 + h * 40.0));
        float going = smoothstep(0.2, 0.0, h - uOpen * 1.15 + 0.1) * step(0.001, uOpen);
        vec3 c = uC * (0.16 + wave * 0.16 + line * 0.75) + vec3(1.0, 0.35, 0.1) * crack * 0.7 + vec3(1.0) * going;
        gl_FragColor = vec4(c, (0.42 + line * 0.5 + crack * 0.3) * smoothstep(82.0, 55.0, vD));
        ${OUT}
      }`,
  });
}

/** Water standing on its own: see-through, moving, brighter at its edges; and its top. */
function seaMaterial(opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uO: { value: opacity } },
    vertexShader: 'varying vec3 vP, vN, vV; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP, vN, vV; uniform float uT, uO;
      void main() {
        vec2 p = abs(vN.y) > 0.5 ? vP.xz : vec2(vP.x + vP.z, vP.y - uT * 1.4);
        float s = 0.0; vec2 q = p * 0.9;
        for (int i = 0; i < 3; i++) { float f = float(i); q += vec2(sin(q.y * 1.4 + uT + f), cos(q.x * 1.2 - uT * 0.8 + f)) * 0.6; s += 1.0 / (0.15 + abs(sin(q.x + f) + cos(q.y))); }
        s = clamp(s * 0.1 - 0.2, 0.0, 1.0);
        float rim = pow(max(0.0001, 1.0 - abs(dot(normalize(vN), vV))), 2.0);
        gl_FragColor = vec4(vec3(0.06, 0.36, 0.46) + vec3(0.35, 0.7, 0.75) * (s * 0.55 + rim * 0.35), (uO + s * 0.25 + rim * 0.25) * smoothstep(0.6, 5.0, distance(vP, cameraPosition)));
        ${OUT}
      }`,
  });
}

/** Water pouring in through the roof and the walls of the dry hall. */
function pourMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uK: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vU; uniform float uT, uK;
      float n(vec2 p) { return fract(sin(dot(floor(p), vec2(12.98, 78.23))) * 43758.5); }
      void main() {
        float a = n(vec2(vU.x * 26.0, vU.y * 9.0 + uT * 11.0)) * 0.5 + n(vec2(vU.x * 60.0, vU.y * 16.0 + uT * 17.0)) * 0.5;
        gl_FragColor = vec4(mix(vec3(0.2, 0.6, 0.7), vec3(0.85, 1.0, 1.0), a), uK * (0.35 + a * 0.5));
        ${OUT}
      }`,
  });
}

/** LURE: mostly mouth. Its nose is +z; it's built about a metre and a half to the metre of its radius. */
export class LureModel {
  readonly root = new THREE.Group();
  readonly light = new THREE.Group();
  private readonly jaw = new THREE.Group();
  private readonly tail = new THREE.Group();
  private readonly fins: THREE.Mesh[] = [];
  private readonly stalk: THREE.InstancedMesh;
  private readonly brow = new THREE.Object3D();
  private readonly tip = new THREE.Object3D();
  private readonly bulb: THREE.MeshBasicMaterial;
  private readonly halo: THREE.SpriteMaterial;
  private readonly crystal: THREE.Mesh;
  private readonly eye: THREE.MeshBasicMaterial;
  private readonly lids: THREE.Mesh[] = [];
  private readonly tooth: THREE.MeshStandardMaterial;
  private readonly spots = new THREE.MeshBasicMaterial({ color: '#4affd0' });
  private gape = 0;
  private readonly to = new THREE.Vector3();

  constructor(parent: THREE.Object3D) {
    const skin = new THREE.MeshStandardMaterial({ color: '#3c3444', roughness: 0.75, flatShading: true, emissive: '#101a20', emissiveIntensity: 1 });
    const belly = new THREE.MeshStandardMaterial({ color: '#5a4a50', roughness: 0.8, flatShading: true, emissive: '#1a1216' });
    const gum = new THREE.MeshStandardMaterial({ color: '#7a2030', emissive: '#4a0c18', emissiveIntensity: 1.2, roughness: 0.5, side: THREE.DoubleSide });
    const tooth = this.tooth = new THREE.MeshStandardMaterial({ color: '#e8f0d8', emissive: '#7a9a6a', emissiveIntensity: 0.5, roughness: 0.3 });
    // The body: fat, lumpy, tapering to a tail
    const pts = [[0, -5.6], [0.5, -5.2], [1.0, -4], [1.9, -2.4], [2.7, -0.6], [3.0, 0.9], [2.8, 2.1]].map(([r, y]) => new THREE.Vector2(r, y));
    const body = new THREE.LatheGeometry(pts, 14).rotateX(Math.PI / 2);
    const bp = body.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i++) {
      const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), k = 1 + Math.sin(x * 3.1 + z * 2.3) * Math.cos(y * 2.7 + z) * 0.07;
      bp.setXYZ(i, x * k * 0.92, y * k, z);
    }
    body.computeVertexNormals();
    this.root.add(new THREE.Mesh(body, skin));
    // The head's top half, and the roof of its mouth
    const half = (r: number, up: boolean, mat: THREE.Material) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 7, 0, Math.PI * 2, up ? 0 : Math.PI / 2, Math.PI / 2), mat);
      m.scale.set(0.95, 0.85, 1);
      return m;
    };
    const top = half(3, true, skin);
    top.position.z = 1.4;
    const roof = new THREE.Mesh(new THREE.CircleGeometry(2.8, 20).rotateX(Math.PI / 2), gum);
    roof.position.set(0, 0.02, 1.4);
    this.root.add(top, roof);
    this.jaw.position.set(0, 0, -0.4);
    const under = half(3.1, false, belly);
    under.position.z = 1.8;
    const tongue = new THREE.Mesh(new THREE.CircleGeometry(2.85, 20).rotateX(-Math.PI / 2), gum);
    tongue.position.set(0, -0.02, 1.8);
    this.jaw.add(under, tongue);
    this.root.add(this.jaw);
    for (let i = 0; i < 15; i++) {
      const a = Math.PI * (0.06 + (i / 14) * 0.88), long = 0.7 + ((i * 7) % 5) * 0.22;
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.14, long, 5), tooth);
      t.position.set(Math.cos(a) * 2.7, long / 2 - 0.05, 1.8 + Math.sin(a) * 2.85);
      t.rotation.x = 0.2;
      this.jaw.add(t);
      if (i % 2) continue;
      const u = new THREE.Mesh(new THREE.ConeGeometry(0.12, long * 0.8, 5).rotateX(Math.PI), tooth);
      u.position.set(Math.cos(a + 0.1) * 2.6, -long * 0.4, 1.4 + Math.sin(a + 0.1) * 2.75);
      this.root.add(u);
    }
    // Eyes: small for it, and set too far back
    this.eye = new THREE.MeshBasicMaterial({ color: '#d8ffb0' });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), this.eye);
      e.position.set(s * 2.0, 1.5, 2.6);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: '#06080a' }));
      pupil.position.set(s * 2.18, 1.55, 2.92);
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), skin);
      lid.position.copy(e.position);
      this.lids.push(lid);
      this.root.add(e, pupil, lid);
    }
    // Fins, a tail, spines down its back; and a line of dim lights along each side
    const fin = (w: number, h: number) => {
      const s = new THREE.Shape([new THREE.Vector2(0, -h * 0.3), new THREE.Vector2(w, -h * 0.6), new THREE.Vector2(w * 0.8, 0), new THREE.Vector2(w, h * 0.6), new THREE.Vector2(0, h * 0.3)]);
      return new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshStandardMaterial({ color: '#4a3e54', emissive: '#142a30', side: THREE.DoubleSide, roughness: 0.7, flatShading: true }));
    };
    for (const s of [-1, 1]) {
      const f = fin(2.4, 2.2);
      f.position.set(s * 2.5, -0.5, -0.4);
      f.scale.x = s;
      this.fins.push(f);
      this.root.add(f);
      for (let i = 0; i < 6; i++) {
        const d = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), this.spots);
        const z = 0.8 - i * 0.95, r = 2.9 - Math.max(0, i - 0.4) * 0.43;
        d.position.set(s * r * 0.95, 0.25, z);
        this.root.add(d);
      }
    }
    this.tail.position.z = -5.2;
    const t = fin(3, 3.6);
    t.rotation.y = Math.PI / 2;
    this.tail.add(t);
    this.root.add(this.tail);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.5 - i * 0.15, 4), skin);
      sp.position.set(0, 3.0 - i * i * 0.07, 0.6 - i * 0.8);
      sp.rotation.x = -0.6;
      this.root.add(sp);
    }
    this.brow.position.set(0, 2.5, 2.2);
    this.tip.position.set(0, 3.6, 6.2);
    this.root.add(this.brow, this.tip);
    this.stalk = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 6, 5), skin, 26);
    this.stalk.frustumCulled = false;
    this.bulb = new THREE.MeshBasicMaterial({ color: '#dffcff' });
    this.crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), this.bulb);
    this.crystal.scale.y = 1.5;
    this.halo = new THREE.SpriteMaterial({ map: glow(), color: '#5fe0ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const halo = new THREE.Sprite(this.halo);
    halo.scale.setScalar(5);
    this.light.add(this.crystal, halo);
    parent.add(this.root, this.stalk, this.light);
  }

  sync(sim: Sim, time: number, dt: number): void {
    const l = sim.deep!.lure!, spec = sim.deep!.spec.lure!, asleep = l.mode === 'sleep';
    this.root.position.set(l.pos.x, l.pos.y, l.pos.z);
    this.to.set(l.pos.x + l.dir.x, l.pos.y + l.dir.y, l.pos.z + l.dir.z);
    this.root.lookAt(this.to);
    const wild = l.mode === 'charge' || l.mode === 'chase', stuck = l.mode === 'stuck';
    if (l.mode === 'aim') this.root.position.x += Math.sin(time * 60) * 0.08;
    if (l.mode === 'stun') this.root.rotateZ(Math.sin(time * 7) * 0.25);
    if (stuck) this.root.rotateZ(Math.sin(time * 9) * 0.12);
    // Its jaw: shut asleep; hanging open; wide as it goes for you, and snapping
    const want = asleep ? 0 : l.mode === 'aim' || l.mode === 'charge' ? 0.75 : l.mode === 'wake' ? 0.8 * Math.min(1, l.t / 0.5) : l.mode === 'chase' ? 0.42 + Math.sin(time * 9) * 0.22 : stuck ? 0.3 + Math.sin(time * 5) * 0.15 : 0.25;
    this.gape += (want - this.gape) * Math.min(1, dt * 12);
    this.jaw.rotation.x = this.gape;
    const beat = asleep ? 0.8 : wild ? 11 : stuck ? 14 : 4;
    this.tail.rotation.y = Math.sin(time * beat) * (wild || stuck ? 0.6 : 0.3);
    this.fins.forEach((f, i) => (f.rotation.z = (i ? 1 : -1) * (0.2 + Math.sin(time * beat * 0.7 + i) * 0.35)));
    // (Asleep, there's nothing to see but the light)
    for (const q of this.lids) q.visible = asleep;
    this.tooth.emissiveIntensity = asleep ? 0 : 0.5;
    this.spots.color.set(asleep ? '#020608' : '#4affd0');
    this.eye.color.set(l.mode === 'aim' || l.mode === 'charge' ? '#ff6a3a' : '#d8ffb0');
    // The light: held out where it lies, just like a pylon's; once it's up, over its nose, and not a bit like one
    this.root.updateMatrixWorld();
    const tip = asleep ? new THREE.Vector3(spec.bait.x, spec.bait.y, spec.bait.z) : this.tip.getWorldPosition(new THREE.Vector3());
    if (asleep) tip.y += Math.sin(time * 1.1) * 0.12;
    this.light.position.lerp(tip, asleep ? 1 : Math.min(1, dt * 14));
    this.crystal.rotation.y = time * 1.4;
    const hot = l.mode === 'aim' || l.mode === 'charge';
    this.bulb.color.set(asleep ? '#dffcff' : hot ? '#ffd0a0' : '#f4ffd0');
    this.light.children[1].scale.setScalar(asleep ? 5 : hot ? 13 : 7);
    this.halo.color.set(asleep ? '#5fe0ff' : hot ? '#ff5a1a' : '#c8ff4a');
    const from = this.brow.getWorldPosition(new THREE.Vector3()), mid = from.clone().lerp(this.light.position, 0.45);
    mid.y += asleep ? 3 : 2.2;
    const m = new THREE.Matrix4(), q = new THREE.Vector3();
    for (let i = 0; i < 26; i++) {
      const t = i / 25, u = 1 - t;
      q.set(0, 0, 0).addScaledVector(from, u * u).addScaledVector(mid, 2 * u * t).addScaledVector(this.light.position, t * t);
      const s = 1 - t * 0.6;
      m.makeScale(s, s, s).setPosition(q);
      this.stalk.setMatrixAt(i, m);
    }
    this.stalk.instanceMatrix.needsUpdate = true;
  }
  /** The colour its light throws on the rock. */
  get glow(): THREE.Color { return this.halo.color; }
}

let glowMap: THREE.CanvasTexture | null = null;
function glow(): THREE.CanvasTexture {
  if (glowMap) return glowMap;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return (glowMap = new THREE.CanvasTexture(c));
}

function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class Undersea {
  private readonly cavern: Cavern;
  private readonly skins: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial; cable: THREE.MeshBasicMaterial; open: number }[] = [];
  private readonly gate: { mesh: THREE.Mesh; mat: THREE.ShaderMaterial };
  private readonly columns: { mesh: THREE.Mesh; top: number }[] = [];
  private readonly sea = seaMaterial(0.42);
  private readonly pour = pourMaterial();
  private readonly pours: THREE.Mesh[] = [];
  private readonly rising: THREE.Mesh;
  private readonly wall: THREE.Mesh;
  private readonly lure: LureModel;
  private readonly streaks: { geo: THREE.BufferGeometry; pts: Float32Array; dir: Float32Array; n: number; len: number; speed: number; seed: Float32Array; mesh: THREE.LineSegments; z0: number; z1: number }[] = [];
  private readonly jelly: { mesh: THREE.InstancedMesh; legs: THREE.InstancedMesh; at: THREE.Vector3[]; phase: number[]; size: number[] };
  private readonly fish: { mesh: THREE.InstancedMesh; schools: { at: THREE.Vector3; r: number; n: number; speed: number }[] };
  private readonly snow: THREE.Points;
  private readonly snowAt: Float32Array;
  private readonly sway = { value: 0 };
  private readonly shafts: THREE.ShaderMaterial;
  private hit = 0;

  constructor(private readonly root: THREE.Object3D, level: Level, private readonly caves: CaveSpec) {
    const deep = level.deep!, rand = seeded(11);
    this.cavern = new Cavern(root, caves, -0.3);
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, order = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = order;
      root.add(m);
      return m;
    };
    // FACE's skins, and the cables to them
    const pane = (b: { min: Vec3; max: Vec3 }, mat: THREE.ShaderMaterial, over = 2.5) => add(new THREE.PlaneGeometry(b.max.x - b.min.x + over * 2, b.max.y - b.min.y + over * 2).translate((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2), mat, 3);
    for (const s of deep.skins) {
      const mat = skinMaterial('#5fe0ff'), cable = new THREE.MeshBasicMaterial({ color: '#5fe0ff' });
      const curve = new THREE.CatmullRomCurve3(s.cable.map(v3), false, 'catmullrom', 0.2);
      add(new THREE.TubeGeometry(curve, 50, 0.22, 6), new THREE.MeshStandardMaterial({ color: '#20282e', roughness: 0.5, metalness: 0.6 }));
      const beads = new THREE.InstancedMesh(new THREE.TorusGeometry(0.26, 0.07, 5, 8), cable, 27);
      curve.getSpacedPoints(26).forEach((p, i) => beads.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)));
      root.add(beads);
      this.skins.push({ mesh: pane(s.box, mat), mat, cable, open: 0 });
    }
    const gm = skinMaterial('#ffb84a');
    this.gate = { mat: gm, mesh: pane(deep.lure!.gate.box, gm) };
    // The dry hall: columns of sea; what comes up in it, and in at it
    for (const c of deep.columns) {
      const h = c.max.y - c.min.y;
      this.columns.push({ top: c.max.y, mesh: add(new THREE.BoxGeometry(c.max.x - c.min.x, h, c.max.z - c.min.z).translate((c.min.x + c.max.x) / 2, c.min.y + h / 2, (c.min.z + c.max.z) / 2), this.sea, 2) });
    }
    const w = WELL;
    this.rising = add(new THREE.PlaneGeometry(w.max.x - w.min.x + 5, w.max.z - w.min.z + 5).rotateX(-Math.PI / 2).translate((w.min.x + w.max.x) / 2, 0, (w.min.z + w.max.z) / 2), this.sea, 2);
    for (const [x, z, r, top] of [[15, 312, 3.4, -18], [32, 309, 1.6, -5], [-4, 309, 1.6, -5], [26, 292, 2.2, -5], [8, 290, 1.4, -5]]) {
      const m = add(new THREE.CylinderGeometry(r * 0.8, r, top - w.min.y, 12, 1, true).translate(x, (top + w.min.y) / 2, z), this.pour, 3);
      this.pours.push(m);
    }
    // (The sea standing in the mouth of the slipstream)
    this.wall = add(new THREE.PlaneGeometry(16, 16).translate(15, -20, w.max.z + 0.05), this.sea, 2);
    this.submarine();
    // The slipstreams: the water, streaking by
    deep.streams.forEach((s) => {
      const t = { spec: s, pts: [] as number[], dir: [] as number[] };
      const line = track(s.path);
      const n = Math.ceil(line.length / 0.5);
      for (let i = 0; i <= n; i++) {
        const a = alongTrack(line, (i / n) * line.length);
        t.pts.push(a.pos.x, a.pos.y, a.pos.z);
        t.dir.push(a.dir.x, a.dir.y, a.dir.z);
      }
      const many = s.speed > 6 ? 420 : 160, geo = new THREE.BufferGeometry(), seed = new Float32Array(many * 3);
      for (let i = 0; i < many; i++) {
        const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * s.r * 1.05;
        seed.set([rand(), Math.cos(a) * r, Math.sin(a) * r], i * 3);
      }
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(many * 6), 3));
      const mesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#9af0ff', transparent: true, opacity: s.speed > 6 ? 0.55 : 0.28, blending: THREE.AdditiveBlending, depthWrite: false }));
      mesh.frustumCulled = false;
      root.add(mesh);
      const zs = s.path.map((p) => p.z);
      this.streaks.push({ geo, pts: new Float32Array(t.pts), dir: new Float32Array(t.dir), n, len: line.length, speed: s.speed, seed, mesh, z0: Math.min(...zs), z1: Math.max(...zs) });
    });
    this.lure = new LureModel(root);
    this.crystals(rand);
    this.weed(rand);
    // Jellyfish: bells opening and closing, legs trailing
    const bells: THREE.Vector3[] = [];
    for (const [b, n] of [[CATHEDRAL, 16], [GATE_HALL, 13], [HOLE, 4]] as const) for (let i = 0; i < n; i++) {
      const p = new THREE.Vector3(b.min.x + 3 + rand() * (b.max.x - b.min.x - 6), b.min.y + 9 + rand() * (b.max.y - b.min.y - 13), b.min.z + 4 + rand() * (b.max.z - b.min.z - 8));
      if (!caves.solids.some((s) => p.x > s.min.x - 2 && p.x < s.max.x + 2 && p.z > s.min.z - 2 && p.z < s.max.z + 2)) bells.push(p);
    }
    const jm = (o: number) => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const legs = new THREE.CylinderGeometry(0.5, 0.12, 2.4, 7, 1, true).translate(0, -1.2, 0);
    this.jelly = { mesh: new THREE.InstancedMesh(new THREE.SphereGeometry(0.8, 12, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), jm(0.5), bells.length), legs: new THREE.InstancedMesh(legs, jm(0.16), bells.length), at: bells, phase: bells.map(() => rand() * 6), size: bells.map(() => 0.5 + rand() * 1) };
    bells.forEach((_, i) => {
      const c = new THREE.Color(['#ff6ac0', '#6ac8ff', '#a47aff', '#5affd0'][Math.floor(rand() * 4)]);
      this.jelly.mesh.setColorAt(i, c);
      this.jelly.legs.setColorAt(i, c);
    });
    this.jelly.mesh.frustumCulled = this.jelly.legs.frustumCulled = false;
    root.add(this.jelly.mesh, this.jelly.legs);
    // Fish, in schools, round and round
    const schools = [[15, -14, 447, 5, 40], [15, -28, 400, 13, 60], [28, -20, 384, 7, 36], [0, -18, 420, 7, 36], [15, -20, 98, 14, 60], [30, -26, 112, 6, 30]].map(([x, y, z, r, n], i) => ({ at: new THREE.Vector3(x, y, z), r, n, speed: (i % 2 ? -1 : 1) * (0.35 + rand() * 0.25) }));
    const total = schools.reduce((s, q) => s + q.n, 0);
    const fg = new THREE.ConeGeometry(0.11, 0.55, 4).rotateX(Math.PI / 2).scale(0.5, 1.4, 1);
    this.fish = { schools, mesh: new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0.4, flatShading: true, emissive: '#1a4a5a' }), total) };
    for (let i = 0; i < total; i++) this.fish.mesh.setColorAt(i, new THREE.Color(['#c8f0ff', '#ffd27a', '#9ae0ff'][i % 3]));
    this.fish.mesh.frustumCulled = false;
    root.add(this.fish.mesh);
    // Daylight, coming down
    this.shafts = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: this.sway },
      vertexShader: 'varying vec2 vU; varying vec3 vN, vV; void main() { vU = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
      fragmentShader: `varying vec2 vU; varying vec3 vN, vV; uniform float uT; void main() { float s = 0.6 + 0.4 * sin(vU.x * 38.0 + uT * 0.5) * sin(vU.x * 17.0 - uT * 0.3); float f = abs(dot(normalize(vN), vV)); gl_FragColor = vec4(vec3(0.45, 0.85, 0.95) * s * pow(max(vU.y, 0.0001), 1.3) * f * f * 0.3, 1.0);
${OUT}
}`,
    });
    for (const [x, y, z, r0, r1, h, lean] of [[15, -1, 447, 5, 6, 40, 0], [14, -12, 402, 1.6, 6, 30, 0.16], [36, -12, 382, 1.1, 4.5, 30, -0.12], [-8, -12, 382, 1, 4, 30, 0.1], [22, -12, 420, 0.8, 3.5, 30, 0.14], [15, -4, 104, 1.4, 6, 32, -0.12], [-6, -4, 84, 1, 4, 32, 0.1]]) {
      const m = add(new THREE.CylinderGeometry(r0, r1, h, 20, 1, true).translate(0, -h / 2, 0), this.shafts, 4);
      m.position.set(x, y, z);
      m.rotation.z = lean;
    }
    // Snow
    const N = 520;
    this.snowAt = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) this.snowAt[i] = rand() * 30;
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#bfe8f0', size: 0.055, map: glow(), transparent: true, opacity: 0.6, depthWrite: false }));
    this.snow.frustumCulled = false;
    root.add(this.snow);
  }

  /** Crystals and glow-worms on the rock round each lamp: what the light's coming from. */
  private crystals(rand: () => number): void {
    const ray = new THREE.Raycaster(), spikes: { p: THREE.Vector3; n: THREE.Vector3; c: string; len: number; w: number }[] = [];
    this.root.updateMatrixWorld(true);
    for (const m of this.cavern.meshes) m.updateMatrixWorld(true);
    for (const l of this.caves.lamps) {
      const worm = l.colour === '#4affc0';
      if (!['#4affc0', '#4aa8ff', '#ff5aa8', '#ff8a3a', '#9a6aff'].includes(l.colour)) continue;
      for (let i = 0; i < 5; i++) {
        const d = new THREE.Vector3(rand() - 0.5, worm ? 0.35 + rand() * 0.5 : (rand() - 0.6), rand() - 0.5).normalize();
        ray.set(v3(l.at), d);
        ray.far = l.reach;
        const h = ray.intersectObjects(this.cavern.meshes, false)[0];
        if (!h) continue;
        for (let k = 0; k < (worm ? 7 : 4); k++) {
          if (worm) spikes.push({ p: h.point.clone().add(new THREE.Vector3((rand() - 0.5) * 2.4, 0.3, (rand() - 0.5) * 2.4)), n: new THREE.Vector3(0, -1, 0), c: l.colour, len: 0.7 + rand() * 2.2, w: 0.035 });
          else spikes.push({ p: h.point.clone().addScaledVector(d, 0.3), n: d.clone().negate().add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(1.1)).normalize(), c: l.colour, len: 0.6 + rand() * 1.5, w: 0.16 + rand() * 0.14 });
        }
      }
    }
    const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0).translate(0, 0.8, 0), new THREE.MeshBasicMaterial({ color: '#ffffff' }), spikes.length);
    const o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0);
    spikes.forEach((s, i) => {
      o.position.copy(s.p);
      o.quaternion.setFromUnitVectors(up, s.n);
      o.scale.set(s.w, s.len / 1.8, s.w);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, new THREE.Color(s.c).lerp(new THREE.Color('#ffffff'), s.w < 0.05 ? 0.15 : 0.1 + rand() * 0.25).multiplyScalar(s.w < 0.05 ? 0.9 : 0.7));
    });
    mesh.frustumCulled = false;
    this.root.add(mesh);
  }

  /** Weed on the floors of the big caves. */
  private weed(rand: () => number): void {
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uS = this.sway;
      s.vertexShader = `uniform float uS;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = instanceMatrix[3].x + instanceMatrix[3].z; transformed.x += sin(uS * 1.1 + ph + position.y * 2.5) * position.y * position.y * 0.9; transformed.z += cos(uS * 0.8 + ph + position.y * 2.0) * position.y * position.y * 0.5;');
    };
    const spots: { p: THREE.Vector3; h: number }[] = [];
    for (const [b, n] of [[CATHEDRAL, 420], [GATE_HALL, 420], [HOLE, 50]] as const) for (let i = 0; i < n; i++) {
      const p = new THREE.Vector3(b.min.x + rand() * (b.max.x - b.min.x), b.min.y, b.min.z + rand() * (b.max.z - b.min.z));
      // In drifts, not evenly; off the rock and the wreck
      if (Math.sin(p.x * 0.35) + Math.cos(p.z * 0.31) < 0.1) continue;
      if (this.caves.solids.some((s) => p.x > s.min.x - 0.3 && p.x < s.max.x + 0.3 && p.z > s.min.z - 0.3 && p.z < s.max.z + 0.3 && s.min.y < p.y + 1)) continue;
      if (b === CATHEDRAL && p.x > SUB.x0 - 2 && p.x < SUB.x1 + 3 && p.z > SUB.z0 - 1 && p.z < SUB.z1 + 1) continue;
      spots.push({ p, h: 1.4 + rand() * 4 });
    }
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 1, 1, 5).translate(0, 0.5, 0), mat, spots.length), o = new THREE.Object3D(), c = new THREE.Color();
    spots.forEach((s, i) => {
      o.position.copy(s.p);
      o.rotation.y = rand() * 3;
      o.scale.set(0.7 + rand() * 0.6, s.h, 1);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      caveLight(this.caves, s.p.clone().setY(s.p.y + 1), c);
      mesh.setColorAt(i, new THREE.Color(['#5aa84a', '#7a9a3a', '#3a9a6a'][i % 3]).multiply(c).multiplyScalar(0.9));
    });
    mesh.frustumCulled = false;
    this.root.add(mesh);
  }

  /** She was somebody's. Her bow's gone; there's a light on inside. */
  private submarine(): void {
    const g = new THREE.Group(), len = SUB.x1 - SUB.x0, h = SUB.high;
    const hull = new THREE.MeshStandardMaterial({ color: '#6a5244', roughness: 0.8, metalness: 0.3, flatShading: true, side: THREE.DoubleSide, emissive: '#0c1216' });
    const dark = new THREE.MeshStandardMaterial({ color: '#33302e', roughness: 0.8, metalness: 0.4, flatShading: true, emissive: '#080c10' });
    const round = (w: number, y0: number, y1: number, r: number) => {
      const s = new THREE.Shape();
      s.moveTo(-w + r * 0.4, y0).lineTo(w - r * 0.4, y0).quadraticCurveTo(w, y0, w, y0 + r * 0.6).lineTo(w, y1 - r).quadraticCurveTo(w, y1, w - r, y1).lineTo(-w + r, y1).quadraticCurveTo(-w, y1, -w, y1 - r).lineTo(-w, y0 + r * 0.6).quadraticCurveTo(-w, y0, -w + r * 0.4, y0);
      return s;
    };
    const wide = (SUB.z1 - SUB.z0) / 2, shell = round(wide + 0.45, 0.02, h + 0.1, 2.4);
    shell.holes.push(round(wide - 0.62, 0.06, h - 0.62, 1));
    const tube = new THREE.ExtrudeGeometry(shell, { depth: len, bevelEnabled: false, curveSegments: 6, steps: 8 });
    // Bent, a bit, all along her
    const p = tube.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > h - 0.3) p.setY(i, p.getY(i) + Math.max(0, Math.sin(p.getZ(i) * 1.7) * 0.12));
    tube.computeVertexNormals();
    g.add(new THREE.Mesh(tube, hull));
    for (let i = 0; i < 9; i++) {
      const rib = round(wide + 0.55, 0.02, h + 0.2, 2.4);
      rib.holes.push(round(wide - 0.7, 0.05, h - 0.72, 1));
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(rib, { depth: 0.22, bevelEnabled: false, curveSegments: 6 }), dark);
      m.position.z = 1.2 + i * 2.6;
      g.add(m);
    }
    // (Those run along +z; turned to lie along x, her stern to the west)
    g.rotation.y = Math.PI / 2;
    g.position.set(SUB.x0, SUB.y, (SUB.z0 + SUB.z1) / 2);
    this.root.add(g);
    const put = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, SUB.y + y, z);
      m.rotation.z = rz;
      this.root.add(m);
      return m;
    };
    const mid = (SUB.z0 + SUB.z1) / 2;
    put(new THREE.CylinderGeometry(0.5, 3.4, 5, 10).scale(0.95, 1, 1.1), hull, SUB.x0 - 2.3, 3.2, mid, Math.PI / 2);
    for (let i = 0; i < 4; i++) put(new THREE.BoxGeometry(0.2, 2.6, 0.7), dark, SUB.x0 - 5, 3.2, mid).rotation.x = (i / 4) * Math.PI * 2 + 0.3;
    put(new THREE.CylinderGeometry(1.8, 2.3, 3.5, 12).scale(1.2, 1, 0.8), hull, 0.5, h + 1.7, mid);
    put(new THREE.CylinderGeometry(0.12, 0.12, 3, 6), dark, 1, h + 4.6, mid, 0.18);
    put(new THREE.CylinderGeometry(0.1, 0.1, 2, 6), dark, -0.2, h + 4.2, mid, -0.3);
    // Torn plates where her bow was; portholes with a light still in them
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI, m = put(new THREE.ConeGeometry(0.7, 2 + (i % 3), 3).rotateZ(-Math.PI / 2), hull, SUB.x1 + 0.7, 0.6 + Math.sin(a) * (h - 0.8), mid - Math.cos(a) * (wide + 0.1));
      m.rotation.y = Math.cos(a) * 0.4;
    }
    const lit = new THREE.MeshBasicMaterial({ color: '#ffd890' });
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) put(new THREE.CircleGeometry(0.34, 12), lit, SUB.x0 + 3 + i * 3.6, 3.9, mid + s * (wide + 0.47)).rotation.y = s > 0 ? 0 : Math.PI;
  }

  /** The gate's been hit. */
  struck(): void {
    this.hit = 1;
  }

  sync(sim: Sim, dt: number, camera: THREE.Camera, under: boolean): void {
    const d = sim.deep, time = sim.time, cam = camera.position;
    if (!d) return;
    this.sway.value = time;
    this.cavern.update(time);
    this.sea.uniforms.uT.value = this.pour.uniforms.uT.value = time;
    d.spec.skins.forEach((_, i) => {
      const k = this.skins[i];
      k.open = d.open[i] ? Math.min(1, k.open + dt * 0.8) : 0;
      k.mat.uniforms.uT.value = time;
      k.mat.uniforms.uOpen.value = k.open;
      k.mesh.visible = k.open < 1;
      if (d.open[i]) k.cable.color.set('#14323a');
      else k.cable.color.set('#5fe0ff').multiplyScalar(0.7 + 0.3 * Math.sin(time * 5));
    });
    const lure = d.lure!;
    this.hit = Math.max(0, this.hit - dt * 1.5);
    this.gate.mesh.visible = !sim.culled.has(d.spec.lure!.gate.group);
    this.gate.mat.uniforms.uT.value = time;
    this.gate.mat.uniforms.uHit.value = Math.min(0.9, lure.hits * 0.24 + this.hit * 0.4);
    // The dry hall
    const f = d.flood, full = f !== null && f >= WELL.max.y;
    for (const c of this.columns) c.mesh.visible = f === null || f < c.top;
    this.wall.visible = f === null || f < -14;
    this.rising.visible = f !== null && !full;
    if (f !== null) this.rising.position.y = f + Math.sin(time * 3) * 0.08;
    this.pour.uniforms.uK.value = f !== null && !full ? 0.6 : 0;
    for (const p of this.pours) p.visible = f !== null && !full;
    this.lure.sync(sim, time, dt);
    // The lamps on the rock: a little of your own where it's dark; and its
    const dark = cam.z < 268 && cam.z > 129;
    this.cavern.lampA.value.set(cam.x, cam.y, cam.z, dark ? 13 : 0.01);
    const lp = this.lure.light.position, near = Math.abs(lp.z - cam.z) < 90;
    this.cavern.lampB.value.set(lp.x, lp.y, lp.z, near ? (lure.mode === 'sleep' ? 9 : 17) : 0.01);
    this.cavern.colourB.value.copy(this.lure.glow);
    // Streaks
    for (const s of this.streaks) {
      const on = (s.mesh.visible = cam.z < s.z1 + 50 && cam.z > s.z0 - 50);
      if (!on) continue;
      const a = s.geo.attributes.position as THREE.BufferAttribute, q = a.array as Float32Array, tail = Math.min(2.4, s.speed * 0.16);
      for (let i = 0; i < a.count / 2; i++) {
        const u = (s.seed[i * 3] * s.len + time * s.speed * (1.1 + (i % 5) * 0.12)) % s.len, k = Math.min(s.n, Math.round((u / s.len) * s.n)) * 3;
        const dx = s.dir[k], dy = s.dir[k + 1], dz = s.dir[k + 2], l = Math.hypot(dx, dz) || 1, ox = s.seed[i * 3 + 1], oy = s.seed[i * 3 + 2];
        const x = s.pts[k] + (dz / l) * ox, y = s.pts[k + 1] + oy, z = s.pts[k + 2] - (dx / l) * ox;
        q[i * 6] = x; q[i * 6 + 1] = y; q[i * 6 + 2] = z;
        q[i * 6 + 3] = x - dx * tail; q[i * 6 + 4] = y - dy * tail; q[i * 6 + 5] = z - dz * tail;
      }
      a.needsUpdate = true;
    }
    const o = new THREE.Object3D();
    this.jelly.at.forEach((p, i) => {
      const ph = this.jelly.phase[i], b = time * 1.6 + ph, sq = 0.5 + 0.5 * Math.sin(b), s = this.jelly.size[i];
      o.position.set(p.x + Math.sin(time * 0.2 + ph) * 1.5, p.y + Math.sin(b - 0.8) * 0.35 + Math.sin(time * 0.13 + ph) * 1.5, p.z + Math.cos(time * 0.17 + ph) * 1.5);
      o.rotation.set(Math.sin(time * 0.3 + ph) * 0.25, 0, Math.cos(time * 0.27 + ph) * 0.25);
      o.scale.set(s * (0.85 + sq * 0.3), s * (1.15 - sq * 0.35), s * (0.85 + sq * 0.3));
      o.updateMatrix();
      this.jelly.mesh.setMatrixAt(i, o.matrix);
      this.jelly.legs.setMatrixAt(i, o.matrix);
    });
    this.jelly.mesh.instanceMatrix.needsUpdate = this.jelly.legs.instanceMatrix.needsUpdate = true;
    let n = 0;
    for (const s of this.fish.schools) for (let i = 0; i < s.n; i++, n++) {
      const a = time * s.speed + (i / s.n) * 2.2, r = s.r + Math.sin(i * 2.7 + time * 0.8) * 1.2, y = Math.sin(i * 1.9) * 1.6 + Math.sin(time * 0.5 + a) * 1.5;
      o.position.set(s.at.x + Math.cos(a) * r, s.at.y + y, s.at.z + Math.sin(a) * r);
      o.rotation.set(0, -a + (s.speed > 0 ? 0 : Math.PI) + Math.sin(time * 9 + i) * 0.18, 0);
      o.scale.setScalar(0.8 + (i % 4) * 0.14);
      o.updateMatrix();
      this.fish.mesh.setMatrixAt(n, o.matrix);
    }
    this.fish.mesh.instanceMatrix.needsUpdate = true;
    // Snow, falling, wherever you are
    this.snow.visible = under;
    if (under) {
      const a = this.snow.geometry.attributes.position as THREE.BufferAttribute, q = a.array as Float32Array, push = d.push;
      for (let i = 0; i < a.count; i++) {
        this.snowAt[i * 3 + 1] -= dt * (0.18 + (i % 7) * 0.05);
        if (push) {
          this.snowAt[i * 3] += push.x * dt * 1.3;
          this.snowAt[i * 3 + 1] += push.y * dt * 1.3;
          this.snowAt[i * 3 + 2] += push.z * dt * 1.3;
        }
        for (const [k, c] of [[0, cam.x], [1, cam.y], [2, cam.z]] as const) q[i * 3 + k] = c + ((((this.snowAt[i * 3 + k] - c) % 30) + 45) % 30) - 15;
      }
      a.needsUpdate = true;
    }
  }

  /** The daylight that gets to you. */
  light(at: Vec3, wet: boolean): void {
    const a = deepAir(at, wet);
    daylight(a.sun, a.sky);
  }
}
