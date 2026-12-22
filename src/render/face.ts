// FACE, drawn: a dark, armoured core with a calm white mask for a face, gyro rings turning round it and
// fins behind, inside a turning shell of big hexagonal panels. Each panel is a honeycomb, like CLIP's
// walls: a faint plate with a field of little hex cells over it, light rippling through them, a bright rim.
//  - broken panels are gone (a gap you can see through); they flicker back in as they regrow, filling out;
//  - the ones about to fly glow white; fortified, the whole shell goes gold, locked, and spins faster;
//  - burst open, the core sags and its rings tumble;
//  - scanning, its eyes open into a lens and draw a beam along the floor: a thin red line first, then a
//    sheet of light from its eyes to the floor, sweeping (cut off by whatever's in its way);
//  - its cinematic: its bare core, dark-eyed, while its panels fly in from the walls one by one, swirling
//    in to their places; the shell seals with a flash and its eyes light;
//  - its pods: little domes on three legs, latched onto the walls with an eye that glows before each shot;
//    anchors, bigger and gold, tethered to it by a beam.
//  - rolling, its shell's drawn in tight to a ball, hot, turning over as it comes; and at the last, THE MASK: its panels
//    up in the shape of a face, its core in the mouth of it, and the wall of cells it sends down the hall.
// Its pulses run out along the floor as rings. Also the reef's shield cores: little glowing hex crystals.
import * as THREE from 'three';
import { type Finish, ball as sphere, ballPlate, chamfer, drumPlate, hose, paint, parts, plate, rod, turned, wear } from './armour';
import type { Boss } from '../game/boss';
import type { Box, Vec3 } from '../game/collision';
import { FACE, type FaceState, faceCentre, panelBuilt, panelWorld } from '../game/face';
import { VERTEX } from '../game/vertex';
import { CORE } from '../game/sim';
import { PYLON_CORE } from '../game/gridLevel';
import { beat, flick, throb } from './calm';

const PYLON_CRYSTAL = PYLON_CORE.crystal;

const CYAN = '#5fe0ff';
const RINGS = 3;
const UP = new THREE.Vector3(0, 1, 0);
const C_DIM = new THREE.Color('#0a4a60');
const C_BRIGHT = new THREE.Color('#bff8ff');
const C_GOLD_DIM = new THREE.Color('#6a4a08');
const C_GOLD = new THREE.Color('#ffe08a');
const C_WHITE = new THREE.Color('#ffffff');
const C_HOT_DIM = new THREE.Color('#7a1a10');
const C_HOT = new THREE.Color('#ffc09a');
const BLACK = new THREE.Color('#000000');
/** A honeycomb cell's radius. */
const CELL = 0.2;
const PODS = 12;

/** Hex cell centres (flat-topped) filling a flat-topped hexagon of radius `r`, in its plane (x, z). */
function cellsIn(r: number): [number, number][] {
  const out: [number, number][] = [];
  const across = 1.5 * CELL, up = Math.sqrt(3) * CELL;
  const inHex = (x: number, z: number) => {
    // A flat-topped hexagon: |z| ≤ √3/2 r, and |x|·√3/2 + |z|/2 ≤ √3/2 r
    const h = (Math.sqrt(3) / 2) * r;
    return Math.abs(z) <= h && Math.abs(x) * (Math.sqrt(3) / 2) + Math.abs(z) / 2 <= h;
  };
  const n = Math.ceil(r / across) + 1;
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x = i * across, z = j * up + (i % 2 ? up / 2 : 0);
      if (inHex(x, z) && inHex(x * 1.12, z * 1.12)) out.push([x, z]);
    }
  }
  return out;
}

/** Where a 2D ray from (x, z) along (dx, dz) first meets one of the boxes (at height y), up to `max`. */
function rayReach(x: number, z: number, dx: number, dz: number, y: number, max: number, boxes: readonly Box[]): number {
  let best = max;
  for (const b of boxes) {
    if (y < b.min.y || y > b.max.y) continue;
    let t0 = 0, t1 = best;
    for (const [o, d, lo, hi] of [[x, dx, b.min.x, b.max.x], [z, dz, b.min.z, b.max.z]] as const) {
      if (Math.abs(d) < 1e-6) {
        if (o < lo || o > hi) {
          t0 = 1;
          t1 = 0;
        }
        continue;
      }
      let a = (lo - o) / d, c = (hi - o) / d;
      if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, c);
    }
    if (t0 <= t1 && t0 > 0.5) best = Math.min(best, t0);
  }
  return best;
}

interface PodMesh {
  g: THREE.Group;
  eye: THREE.Mesh;
  eyeMat: THREE.MeshBasicMaterial;
  tether: THREE.Mesh;
}

export class FaceMesh {
  private readonly root = new THREE.Group();
  private readonly shell = new THREE.Group();
  private readonly core = new THREE.Group();
  private readonly coreMat = new THREE.MeshStandardMaterial({ color: '#142a34', emissive: '#0a5a70', emissiveIntensity: 0.8, metalness: 0.75, roughness: 0.3, flatShading: true });
  private readonly armourMat = paint('#aebdc6', { metal: 0.45, rough: 0.7, worn: 0.7 });
  private readonly glowMat = new THREE.MeshBasicMaterial({ color: CYAN, toneMapped: false });
  private readonly eyeMat = new THREE.MeshBasicMaterial({ color: CYAN, toneMapped: false });
  private readonly ringMat = paint('#66757e', { metal: 0.8, rough: 0.7, worn: 0.4, emissive: CYAN, emissiveIntensity: 0.16 });
  private readonly gyros: THREE.Group[] = [];
  private readonly eyes: THREE.Mesh[] = [];
  private readonly lens: THREE.Mesh;
  private readonly baseMat = new THREE.MeshBasicMaterial({ color: '#2aa8d0', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  private readonly baseNearMat = new THREE.MeshBasicMaterial({ color: '#2aa8d0', transparent: true, opacity: 0.03, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  private readonly primedMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  private readonly rimMat = new THREE.LineBasicMaterial({ color: '#bff4ff', transparent: true, opacity: 0.95, toneMapped: false });
  private readonly rimNearMat = new THREE.LineBasicMaterial({ color: '#bff4ff', transparent: true, opacity: 0.3, toneMapped: false });
  private readonly light = new THREE.PointLight(CYAN, 6, 16);
  private panels: { base: THREE.Mesh; rim: THREE.LineSegments }[] = [];
  /** Every panel's honeycomb, as one set of instances: cells × panels. */
  private cellRings: THREE.InstancedMesh | null = null;
  private cellFills: THREE.InstancedMesh | null = null;
  private cells: [number, number][] = [];
  private readonly rings: THREE.Mesh[] = [];
  private readonly pods: PodMesh[] = [];
  private readonly podBody = paint('#2a3a44', { metal: 0.7 });
  private readonly podShell = paint('#9ab8c4', { metal: 0.4, emissive: '#0a5a70', emissiveIntensity: 0.4 });
  private readonly anchorShell = paint('#d8a838', { metal: 0.4, emissive: '#8a5a00', emissiveIntensity: 0.6 });
  private readonly tetherMat = new THREE.MeshBasicMaterial({ color: '#ffd060', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  /** The scan: its sheet of light (eye to floor) and its line on the floor, per beam. */
  private readonly beams: { sheet: THREE.Mesh; line: THREE.Mesh }[] = [];
  private readonly sheetMat = new THREE.MeshBasicMaterial({ color: '#9af0ff', transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  private readonly warnMat = new THREE.MeshBasicMaterial({ color: '#ff3a6a', transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  private readonly lineMat = new THREE.MeshBasicMaterial({ color: '#e8ffff', transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  private readonly scene: THREE.Object3D;
  /** The mask: where each panel goes in it, its eyes, the lips round its mouth; the wall it sends; the way through it, lit. */
  private spots: THREE.Vector3[] = [];
  private readonly maskEyes: THREE.Mesh[] = [];
  private readonly lips: THREE.Mesh;
  private readonly press: THREE.Mesh;
  private readonly lane: THREE.Mesh;
  private readonly pressMat: THREE.ShaderMaterial;
  private readonly hotMat = new THREE.MeshBasicMaterial({ color: '#ff5a3a', transparent: true, opacity: 0.9, side: THREE.DoubleSide, toneMapped: false });
  private readonly laneMat = new THREE.MeshBasicMaterial({ color: '#7affc8', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private flashT = 99;
  private tumble = 0;
  private lastT = 0;

  constructor(scene: THREE.Object3D) {
    this.scene = scene;
    // The core: a faceted dark ball, plated over with armour, glowing seams between
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(FACE.core, 1), this.coreMat);
    ball.castShadow = true;
    this.core.add(ball);
    const seams = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(FACE.core * 1.01, 1)), new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.55, toneMapped: false }));
    this.core.add(seams);
    // Its head: armour over that, plate over plate: a crown, cheeks, a jaw; a fan of vanes round the back like a collar;
    // and its face, a hexagon of white plates round a brow, two slits, and a lens between that opens to scan
    const C = FACE.core, mats: Finish = { armour: this.armourMat, white: paint('#dfe9ee', { metal: 0.15, rough: 0.6, worn: 0.45 }), glow: this.glowMat };
    for (const m of Object.values(wear(this.core, parts('faceHead', (f) => {
      f.put('armour', ballPlate(C * 1.05, C * 1.05, C * 1.05, -178, 178, 58, 88, 0.05, 0.02, 34, 5)).put('armour', ballPlate(C * 1.05, C * 1.05, C * 1.05, -178, 178, -88, -58, 0.05, 0.02, 34, 5)).put('frame', turned([[0.1, 0], [0.3, 0], [0.34, 0.06], [0.2, 0.12], [0.16, 0.24], [0.1, 0.24]], 20), 0, C * 1.03, 0);
      for (let i = 0; i < 7; i++) { const a = 72 + i * 36; f.put('armour', ballPlate(C * 1.05, C * 1.05, C * 1.05, a - 16, a + 16, 14, 54, 0.05, 0.02, 6, 6)).put('armour', ballPlate(C * 1.05, C * 1.05, C * 1.05, a - 16, a + 16, -54, -22, 0.05, 0.02, 6, 5)); }
      f.put('frame', drumPlate(C * 1.08, C * 1.08, 44, 316, -0.1, 0.1, 0.08, 0.02, 44, 2), 0, -0.06, 0);
      for (let i = 0; i < 20; i++) { const a = 0.85 + i * 0.241; f.put('steel', chamfer(0.09, 0.14, 0.07, 0.015), Math.sin(a) * C * 1.13, -0.06, -Math.cos(a) * C * 1.13, 0, -a, 0); }
      for (let i = 0; i < 8; i++) f.at(0, 0, 0, () => f.put('armour', plate([[-0.24, -0.5], [0.16, -0.36], [0.34, 0.5], [0.14, 0.72], [-0.12, 0.42]], 0.045, 0.016), 0, 0.14, C * 1.24, 0, -Math.PI / 2, 0).put('glow', new THREE.BoxGeometry(0.02, 0.34, 0.02), 0, 0.56, C * 1.5, 0.2).put('steel', chamfer(0.09, 0.24, 0.16, 0.02), 0, -0.1, C * 1.1), 0, -1.22 + i * 0.349, 0);
      f.at(0, 0, -C * 0.86, () => {
        const hex = (q: number): [number, number][] => [0, 1, 2, 3, 4, 5].map((k) => [Math.cos((k * Math.PI) / 3) * q, Math.sin((k * Math.PI) / 3) * q]);
        f.put('frame', plate(hex(0.84), 0.14, 0.03), 0, 0, 0.02).put('glow', plate(hex(0.79), 0.02, 0.004), 0, 0, -0.06).put('dark', plate(hex(0.68), 0.03, 0.006), 0, 0, -0.075);
        for (let k = 0; k < 6; k++) f.at(0, 0, 0, () => f.put('white', plate([[-0.34, 0.45], [0.34, 0.45], [0.42, 0.665], [-0.42, 0.665]], 0.09, 0.025), 0, 0, -0.09).put('chrome', rod(0.018, 0.03, 8), 0.27, 0.58, -0.14, Math.PI / 2), 0, 0, (k * Math.PI) / 3);
        // (cheeks in from either side, a nose guard down to the lens, a mouth of slats)
        f.twice(() => f.put('white', plate([[0.1, 0.24], [0.52, 0.34], [0.6, 0.16], [0.13, 0.2]], 0.1, 0.02), 0, 0.03, -0.12).put('white', plate([[0.24, 0.02], [0.62, 0.05], [0.42, -0.36], [0.26, -0.3]], 0.08, 0.02), 0, 0, -0.11).put('steel', chamfer(0.03, 0.2, 0.03, 0.008), 0.07, -0.42, -0.1).put('steel', chamfer(0.03, 0.17, 0.03, 0.008), 0.15, -0.41, -0.1));
        f.put('white', plate([[-0.08, 0.36], [0.08, 0.36], [0.05, 0.1], [-0.05, 0.1]], 0.12, 0.02), 0, 0.04, -0.13).put('steel', turned([[0.14, -0.05], [0.21, -0.05], [0.23, 0], [0.21, 0.05], [0.16, 0.05]], 24), 0, -0.12, -0.12, -Math.PI / 2);
      });
      f.twice(() => f.put('rubber', hose([[C * 0.75, -0.5, -0.5], [C * 1.05, -0.62, -0.2], [C * 0.95, -0.55, 0.45]], 0.04, 14)));
    }, 0.5), mats))) m.castShadow = true;
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.05), this.eyeMat);
      eye.position.set(s * 0.33, 0.11, -FACE.core * 0.86 - 0.12);
      eye.rotation.z = s * -0.12;
      this.core.add(eye);
      this.eyes.push(eye);
    }
    this.lens = new THREE.Mesh(new THREE.CircleGeometry(0.14, 24), this.eyeMat);
    this.lens.position.set(0, -0.12, -FACE.core * 0.86 - 0.15);
    this.lens.rotation.y = Math.PI;
    this.core.add(this.lens);
    // Gyro rings: three, each turning on its own axis
    [1.45, 1.7, 1.95].forEach((r, i) => {
      const g = new THREE.Group();
      const R = FACE.core * r;
      wear(g, parts(`faceGyro${i}`, (f) => {
        f.put('ring', turned([[R - 0.05, -0.05], [R + 0.02, -0.07], [R + 0.05, -0.05], [R + 0.03, 0], [R + 0.05, 0.05], [R + 0.02, 0.07], [R - 0.05, 0.05]], 88), 0, 0, 0, Math.PI / 2);
        for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + i; f.at(Math.cos(a) * R, Math.sin(a) * R, 0, () => f.put('ring', chamfer(0.17, 0.3, 0.22, 0.04)).put('glow', new THREE.BoxGeometry(0.03, 0.17, 0.23), 0.02, 0, 0).put('steel', rod(0.05, 0.27, 12), 0, 0, 0, Math.PI / 2), 0, 0, a); }
        for (let k = 0; k < 36; k++) { const a = (k / 36) * Math.PI * 2; f.put('steel', new THREE.BoxGeometry(0.02, 0.035, 0.1), Math.cos(a) * (R - 0.055), Math.sin(a) * (R - 0.055), 0, 0, 0, a); }
      }, 0.5), { ring: this.ringMat, glow: this.glowMat });
      this.gyros.push(g);
      this.root.add(g);
    });
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.CircleGeometry(1.05, 6).scale(1.25, 0.55, 1), this.hotMat);
      e.position.set(s * 2.9, 2.9, 0.35);
      this.maskEyes.push(e);
      this.root.add(e);
    }
    this.lips = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.1, 6), this.hotMat);
    this.lips.position.z = 0.5;
    this.root.add(this.lips);
    this.pressMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uT: { value: 0 }, uGap: { value: new THREE.Vector3(0, FACE.mask.gap.half, FACE.mask.gap.high) }, uK: { value: 1 } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform float uT, uK; uniform vec3 uGap;
        float hexEdge(vec2 p, out vec2 id) { vec2 r = vec2(1.0, 1.7320508), h = r * 0.5; vec2 a = mod(p, r) - h, b = mod(p - h, r) - h; vec2 g = dot(a, a) < dot(b, b) ? a : b; id = p - g; g = abs(g); return 0.5 - max(dot(g, normalize(r)), g.x); }
        void main() {
          vec2 id; float e = hexEdge(vP / 0.9, id);
          vec2 c = vec2(vP.x - uGap.x, vP.y - uGap.z * 0.5) / vec2(uGap.y, uGap.z * 0.56);
          float m = max(abs(c.x) * 0.92 + abs(c.y) * 0.3, abs(c.y));
          if (m < 1.0) discard;
          float line = smoothstep(0.1, 0.02, e), wave = 0.5 + 0.5 * sin(id.y * 1.2 - uT * 9.0 + id.x * 0.4), rim = smoothstep(1.14, 1.0, m);
          vec3 col = vec3(1.0, 0.32, 0.2) * (0.22 + wave * 0.3 + line * 0.8) + vec3(0.5, 1.0, 0.8) * rim * 1.4;
          gl_FragColor = vec4(col, (0.5 + line * 0.4 + rim) * uK);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.press = new THREE.Mesh(new THREE.PlaneGeometry(28, 12).translate(0, 6, 0), this.pressMat);
    this.press.renderOrder = 3;
    this.lane = new THREE.Mesh(new THREE.PlaneGeometry(FACE.mask.gap.half * 2, 1).rotateX(-Math.PI / 2), this.laneMat);
    this.press.visible = this.lane.visible = this.lips.visible = false;
    scene.add(this.press, this.lane);
    this.root.add(this.core, this.shell, this.light);
    this.root.visible = false;
    scene.add(this.root);
    for (let i = 0; i < RINGS; i++) {
      const r = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 1, 64),
        new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      r.rotation.x = -Math.PI / 2;
      r.visible = false;
      this.rings.push(r);
      scene.add(r);
    }
    for (let i = 0; i < 2; i++) {
      const sheet = new THREE.Mesh(new THREE.BufferGeometry(), this.sheetMat);
      sheet.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
      sheet.frustumCulled = false;
      const line = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.lineMat);
      line.frustumCulled = false;
      sheet.visible = line.visible = false;
      scene.add(sheet, line);
      this.beams.push({ sheet, line });
    }
  }

  /** A shot rang off the shell. */
  flash(_at: Vec3): void {
    this.flashT = 0;
  }

  /** One hexagonal panel per panel of the shell (rebuilt when the count changes: a core it salvaged). */
  private fit(n: number): void {
    if (this.panels.length === n) return;
    for (const p of this.panels) {
      this.shell.remove(p.base, p.rim);
      p.base.geometry.dispose();
      p.rim.geometry.dispose();
    }
    for (const m of [this.cellRings, this.cellFills]) {
      if (!m) continue;
      this.shell.remove(m);
      m.geometry.dispose();
      m.dispose();
    }
    this.panels = [];
    // As wide as the patch of shell each one covers (a little overlap so it reads as a closed shell)
    const r = FACE.shell * Math.sin(Math.acos(1 - 2 / n)) * 1.05;
    for (let i = 0; i < n; i++) {
      const geo = new THREE.CylinderGeometry(r, r, 0.06, 6);
      const base = new THREE.Mesh(geo, this.baseMat);
      const rim = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(r * 1.01, r * 1.01, 0.1, 6)), this.rimMat);
      this.shell.add(base, rim);
      this.panels.push({ base, rim });
    }
    // Its place in the mask: hexes, edge to edge, as near the middle of the face as they'll go; none over its eyes or its mouth
    const at: THREE.Vector3[] = [];
    for (let i = -6; i <= 6; i++) for (let j = -5; j <= 6; j++) {
      const s = r * 0.97, q = new THREE.Vector3(i * 1.5 * s, j * Math.sqrt(3) * s + (i % 2 ? (Math.sqrt(3) / 2) * s : 0) + 0.4, 0);
      if (Math.hypot(q.x, q.y) < 1.5 + r * 0.45 || Math.hypot((Math.abs(q.x) - 2.9) / 1.25, (q.y - 2.9) / 0.8) < 0.75 || q.y < -3.4 + r * 0.6) continue;
      at.push(q);
    }
    this.spots = at.sort((a, b) => Math.hypot(a.x * 0.85, a.y - 1.2) - Math.hypot(b.x * 0.85, b.y - 1.2)).slice(0, n);
    // The honeycomb over each: flat-topped cells in the panel's plane (its corners point along x, as the
    // cylinder's do)
    this.cells = cellsIn(r * 0.96).map(([x, z]) => [x, z]);
    const count = this.cells.length * n;
    const add = THREE.AdditiveBlending;
    this.cellRings = new THREE.InstancedMesh(new THREE.RingGeometry(CELL * 0.72, CELL * 0.92, 6, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, blending: add, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), count);
    this.cellFills = new THREE.InstancedMesh(new THREE.CircleGeometry(CELL * 0.7, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, blending: add, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), count);
    for (const m of [this.cellRings, this.cellFills]) {
      m.frustumCulled = false;
      m.renderOrder = 2;
      m.setColorAt(0, C_DIM);
      this.shell.add(m);
    }
  }

  private podMesh(i: number): PodMesh {
    let p = this.pods[i];
    if (p) return p;
    const g = new THREE.Group();
    // Built facing +y (its normal), then turned onto the wall
    const shape = parts('facePod', (f) => {
      f.round(5, () => f.put('shell', ballPlate(0.34, 0.3, 0.34, -32, 32, 4, 62, 0.045, 0.014, 6, 5), 0, 0.12, 0));
      f.put('body', turned([[0, 0], [0.42, 0], [0.44, 0.03], [0.4, 0.1], [0.3, 0.14], [0.27, 0.3], [0, 0.34]], 24)).put('steel', turned([[0.1, 0.34], [0.16, 0.36], [0.17, 0.42], [0.13, 0.46], [0.1, 0.42]], 20));
      f.round(3, () => f.at(0, 0.03, -0.38, () => f.put('body', chamfer(0.1, 0.09, 0.34, 0.025, { tx: 0.7 }), 0, 0, -0.12, -0.35).put('steel', rod(0.045, 0.14, 10), 0, 0.02, 0.02, 0, 0, Math.PI / 2).put('steel', turned([[0, -0.2], [0.014, -0.16], [0.04, 0], [0, 0.02]], 8), 0, -0.05, -0.27, 0.2).put('glow', sphere(0.022, 8), 0, 0.055, -0.2)));
    }, 0.4), worn = wear(g, shape, { shell: this.podShell, body: this.podBody, glow: this.glowMat });
    g.userData.shell = worn.shell;
    const eyeMat = new THREE.MeshBasicMaterial({ color: CYAN, toneMapped: false });
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), eyeMat);
    eye.position.y = 0.42;
    g.add(eye);
    const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6, 1, true), this.tetherMat);
    tether.visible = false;
    tether.frustumCulled = false;
    this.scene.add(g, tether);
    p = { g, eye, eyeMat, tether };
    this.pods[i] = p;
    return p;
  }

  private syncPods(f: FaceState, centre: THREE.Vector3, time: number): void {
    const live = f.pods.filter((p) => p.alive).slice(0, PODS);
    const q = new THREE.Quaternion();
    for (let i = 0; i < Math.max(this.pods.length, live.length); i++) {
      const pod = live[i];
      if (!pod) {
        if (this.pods[i]) this.pods[i].g.visible = this.pods[i].tether.visible = false;
        continue;
      }
      const m = this.podMesh(i);
      m.g.visible = true;
      m.g.position.set(pod.pos.x, pod.pos.y, pod.pos.z);
      const n = f.sites[pod.site].normal;
      if (pod.state === 'flying') {
        // Tumbling through the air
        m.g.rotation.set(time * 9 + i, time * 7, 0);
      } else {
        q.setFromUnitVectors(UP, new THREE.Vector3(n.x, n.y, n.z));
        m.g.quaternion.copy(q);
      }
      m.g.scale.setScalar(pod.anchor ? 1.7 : 1);
      (m.g.userData.shell as THREE.Mesh).material = pod.anchor ? this.anchorShell : this.podShell;
      // Its eye: dim while it warms up, bright when live, white and blinking before a shot
      const aiming = pod.telegraph > 0 && beat(time, 18) % 2 === 0;
      m.eyeMat.color.set(pod.anchor ? '#ffd060' : aiming ? '#ffffff' : pod.state === 'warm' ? '#1a5a70' : '#ff4a6a');
      m.eye.scale.setScalar(aiming ? 1.5 : 1);
      // Anchors: a beam back to it
      m.tether.visible = pod.anchor && pod.state !== 'flying';
      if (m.tether.visible) {
        const a = new THREE.Vector3(pod.pos.x, pod.pos.y, pod.pos.z);
        const d = centre.clone().sub(a);
        const len = d.length();
        m.tether.position.copy(a).addScaledVector(d, 0.5);
        m.tether.quaternion.setFromUnitVectors(UP, d.normalize());
        m.tether.scale.set(1 + Math.sin(time * 20 + i) * 0.4, len, 1 + Math.sin(time * 20 + i) * 0.4);
      }
    }
  }

  /** `eye`: where the camera is (the near side of the shell fades as it comes close). `solids`: what cuts its scan off. */
  sync(b: Boss | null, time: number, eye?: THREE.Vector3, solids: readonly Box[] = []): void {
    const f = b?.face;
    for (const r of this.rings) r.visible = false;
    for (const bm of this.beams) bm.sheet.visible = bm.line.visible = false;
    this.press.visible = this.lane.visible = false;
    if (!b || !f || b.mode === 'dead') {
      this.root.visible = false;
      for (const p of this.pods) p.g.visible = p.tether.visible = false;
      return;
    }
    this.root.visible = true;
    this.fit(f.panels.length);
    const c = faceCentre(b);
    this.root.position.set(c.x, c.y, c.z);
    this.flashT += 1 / 60;
    const dying = b.mode === 'dying';
    const burst = b.mode === 'dazed';
    const fort = f.fortified, mk = f.mask, hotK = mk > 0 || (b.mode === 'roll' && b.t > 0.2);
    // The core turns to face you, and bobs; burst open, it lolls
    this.core.rotation.set(burst ? Math.sin(time * 2.2) * 0.35 + 0.3 : 0, b.yaw, burst ? Math.sin(time * 1.7) * 0.25 : 0);
    this.core.position.y = Math.sin(time * 1.3) * 0.15;
    this.core.visible = true;
    const hot = b.mode === 'pulse' || b.mode === 'deploy';
    this.coreMat.emissiveIntensity = hot ? 1.6 + throb(time, 30) * 0.4 : burst ? 1.2 + Math.sin(time * 8) * 0.5 : 0.8;
    this.coreMat.emissive.set(fort ? '#7a5000' : hotK ? '#a02010' : '#0a5a70');
    this.ringMat.emissive.set(fort ? '#ffb030' : hotK ? '#ff5a3a' : CYAN);
    this.light.color.set(fort ? '#ffc040' : hotK ? '#ff7a4a' : CYAN);
    this.light.intensity = b.mode === 'dormant' ? 3 : burst ? 9 : 6;
    // The gyros: steady, faster fortified, tumbling when it's burst
    this.tumble += (burst ? 1 : 0) - this.tumble * 0.05;
    this.gyros.forEach((g, i) => {
      const s = (fort ? 2.2 : 1) * (0.6 + i * 0.35);
      g.position.copy(this.core.position);
      g.rotation.set(time * s * (i === 1 ? -1 : 1) + i, time * s * 0.7 + i * 2, i * 0.8 + (burst ? Math.sin(time * 5 + i) * 0.6 : 0));
    });
    // Scanning: the eyes narrow, the lens opens wide and bright
    const scanning = b.mode === 'scan';
    const warn = scanning && b.t < FACE.scanWarn;
    for (const e of this.eyes) e.scale.set(1, scanning ? 0.5 : burst ? 0.4 : 1, 1);
    this.lens.scale.setScalar(scanning ? 1.6 + (warn ? Math.sin(time * 40) * 0.3 : 0) : 0.6);
    this.eyeMat.color.set(warn ? '#ff4a7a' : scanning ? '#ffffff' : fort ? '#ffd060' : CYAN);
    // Its cinematic: dark-eyed and dim till its shell seals (with a flash)
    const cine = f.cinematic && b.mode === 'intro';
    if (cine && b.t < FACE.cine.sealAt) {
      this.eyeMat.color.set('#0c2a34');
      this.light.intensity = 1.5;
      this.coreMat.emissiveIntensity = 0.25;
    }
    if (cine && this.lastT < FACE.cine.sealAt && b.t >= FACE.cine.sealAt) this.flashT = 0;
    this.lastT = b.t;

    // Drawn in to a ball, and turning over as it goes
    const ball = f.tucked;
    this.shell.scale.setScalar(mk > 0 ? 1 : 1 - (1 - (FACE.roll.radius * 1.02) / FACE.shell) * ball);
    this.shell.quaternion.setFromAxisAngle(new THREE.Vector3(f.roll.axis.x, 0, f.roll.axis.z), mk > 0 ? 0 : (f.roll.far / FACE.roll.radius) * (ball > 0.05 ? 1 : 0));
    for (const g of this.gyros) g.visible = mk < 0.3 && ball < 0.5;
    // The mask: its eyes come on, its mouth
    const angry = b.mode === 'press' && f.press && b.t < FACE.mask.warn;
    for (const [i, e] of this.maskEyes.entries()) {
      e.visible = mk > 0.8 && !dying;
      e.rotation.z = (i ? 1 : -1) * (angry ? 0.42 : 0.22);
      e.scale.y = b.mode === 'shout' ? 1.3 : angry ? 0.6 : Math.sin(time * 0.9) > 0.985 ? 0.1 : 0.9;
    }
    this.lips.visible = mk > 0.8 && !dying;
    this.lips.scale.set(1 + f.mouth * 0.12, 0.35 + f.mouth * 0.75, 1);
    this.hotMat.color.set(angry ? '#ffffff' : '#ff6a3a');
    if (mk > 0.5) this.core.scale.setScalar(0.35 + f.mouth * 0.9);
    else this.core.scale.setScalar(1);
    const w = f.press;
    if (w) {
      this.press.visible = this.lane.visible = true;
      const forming = Math.min(1, b.t / FACE.mask.warn);
      this.press.position.set(f.base.x, f.floorY, w.z);
      this.press.scale.y = 0.02 + 0.98 * forming * forming;
      this.pressMat.uniforms.uT.value = time;
      (this.pressMat.uniforms.uGap.value as THREE.Vector3).x = w.x - f.base.x;
      const z1 = f.hall.max.z + 3, long = Math.max(0.1, z1 - w.z);
      this.lane.position.set(w.x, f.floorY + 0.05, w.z + long / 2);
      this.lane.scale.z = long;
      this.laneMat.opacity = 0.2 + 0.18 * Math.abs(Math.sin(time * 9));
    }

    const q = new THREE.Quaternion();
    // How close the camera is: from 3 m off the shell (nothing) to inside it (all of it faint)
    const toEye = eye ? new THREE.Vector3(eye.x - c.x, eye.y - c.y, eye.z - c.z) : null;
    const eyeDist = toEye?.length() ?? 99;
    const close = Math.min(1, Math.max(0, (FACE.shell + 3 - eyeDist) / 3));
    toEye?.normalize();
    const flash = Math.max(0, 1 - this.flashT * 6);
    const rings = this.cellRings!, fills = this.cellFills!;
    const cellM = new THREE.Matrix4(), panelM = new THREE.Matrix4(), out = new THREE.Matrix4();
    const lay = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    const col = new THREE.Color(), fillCol = new THREE.Color();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const dim = fort ? C_GOLD_DIM : hotK ? C_HOT_DIM : C_DIM, bright = fort ? C_GOLD : hotK ? C_HOT : C_BRIGHT;
    this.rimMat.color.set(fort ? '#ffe08a' : hotK ? '#ffb08a' : '#bff4ff');
    this.rimNearMat.color.copy(this.rimMat.color);
    this.baseMat.color.set(fort ? '#d0901a' : hotK ? '#d0401a' : '#2aa8d0');
    this.baseMat.opacity = fort ? 0.18 : 0.12 + flash * 0.25;
    const nc = this.cells.length;
    f.panels.forEach((p, i) => {
      const { base, rim } = this.panels[i];
      const regrowing = p.regrow > 0;
      // Back in the last second of growing: flickering, filling out
      const back = regrowing && p.regrow < 0.8;
      // The cinematic: flying in from the walls, swirling into place
      const built = cine ? panelBuilt(f, b.t, i, f.panels.length) : 1;
      const shown = built > 0 && (!regrowing || (back && beat(time, 20) % 2 === 0));
      base.visible = rim.visible = shown;
      if (!shown) {
        for (let k = 0; k < nc; k++) {
          rings.setMatrixAt(i * nc + k, zero);
          fills.setMatrixAt(i * nc + k, zero);
        }
        return;
      }
      const w = panelWorld(f, p);
      const d = new THREE.Vector3(w.x, w.y, w.z);
      const e = built * built * (3 - 2 * built);
      if (built < 1) d.applyAxisAngle(UP, (1 - e) * 1.4);
      q.setFromUnitVectors(UP, d);
      const grow = Math.max(0.2, back ? 1 - p.regrow / 0.8 : 1) * (0.5 + e * 0.5);
      for (const o of [base, rim]) {
        o.position.copy(d).multiplyScalar(FACE.shell + (1 - e) * 10);
        o.quaternion.copy(q);
        o.scale.setScalar(grow);
      }
      if (mk > 0) {
        // Over to its place in the mask, one after another
        const k = Math.max(0, Math.min(1, mk * 1.6 - (i / f.panels.length) * 0.6)), at = this.spots[i] ?? this.spots[this.spots.length - 1], flat = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(0, 0, 1));
        // (A breath going through it; a shout blows it back)
        const sway = Math.sin(time * 1.6 + at.x * 0.5 + at.y * 0.4) * 0.12 - f.mouth * 0.25 * Math.abs(at.x) * 0.2;
        for (const o of [base, rim]) {
          o.position.lerp(new THREE.Vector3(at.x, at.y, sway - Math.abs(at.x) * 0.12), k);
          o.quaternion.slerp(flat, k);
        }
        q.copy(base.quaternion);
      }
      panelM.compose(base.position, q, new THREE.Vector3(grow, grow, grow));
      // Facing the camera (or all round it, from inside), and the camera close: faint
      const near = mk === 0 && toEye !== null && close > 0 && (eyeDist < FACE.shell + 0.3 || d.dot(toEye) > 0.55 - close * 0.4);
      const primed = p.primed && beat(time, 16) % 2 === 0;
      base.material = primed ? this.primedMat : near ? this.baseNearMat : this.baseMat;
      rim.material = near ? this.rimNearMat : this.rimMat;
      const cracked = p.hp < FACE.panelHp; // one hit in: half its cells out
      for (let k = 0; k < nc; k++) {
        const [x, z] = this.cells[k];
        const idx = i * nc + k;
        if (cracked && (k * 7 + i) % 3 === 0) {
          rings.setMatrixAt(idx, zero);
          fills.setMatrixAt(idx, zero);
          continue;
        }
        cellM.makeTranslation(x, 0.05, z).multiply(lay);
        out.multiplyMatrices(panelM, cellM);
        rings.setMatrixAt(idx, out);
        fills.setMatrixAt(idx, out);
        // A band of light running up the shell, and a slower shimmer across each panel
        const wy = d.y * FACE.shell + z * 0.3;
        const wave = Math.max(0, Math.sin(time * 2.6 - wy * 1.3 - x * 0.6));
        const shimmer = 0.5 + 0.5 * Math.sin(time * 1.3 + x * 3.1 + z * 2.7 + i);
        const kk = Math.min(1, 0.3 + wave * wave * 0.6 + shimmer * 0.15 + flash * 0.6);
        if (primed) col.copy(C_WHITE), fillCol.copy(C_WHITE).multiplyScalar(0.6);
        else {
          col.copy(dim).lerp(bright, kk);
          fillCol.copy(dim).multiplyScalar(0.35 + wave * 0.8);
        }
        if (near) col.multiplyScalar(0.25), fillCol.lerp(BLACK, 0.85);
        rings.setColorAt(idx, col);
        fills.setColorAt(idx, fillCol);
      }
    });
    rings.instanceMatrix.needsUpdate = fills.instanceMatrix.needsUpdate = true;
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    if (fills.instanceColor) fills.instanceColor.needsUpdate = true;

    f.waves.slice(0, RINGS).forEach((w, i) => {
      const m = this.rings[i];
      m.visible = true;
      m.position.set(w.centre.x, w.centre.y + 0.06, w.centre.z);
      m.geometry.dispose();
      m.geometry = new THREE.RingGeometry(Math.max(0, w.r - VERTEX.waveBand), w.r + VERTEX.waveBand, 64);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - w.r / FACE.pulseReach);
    });

    // The scan: from its lens down to the floor, then out along it to whatever's in the way
    if (scanning && f.scan) {
      const lens = new THREE.Vector3();
      this.lens.getWorldPosition(lens);
      for (let k = 0; k < f.scan.beams && k < this.beams.length; k++) {
        const a = f.scan.angle + (k * Math.PI * 2) / f.scan.beams;
        const dx = Math.cos(a), dz = Math.sin(a);
        const y = f.floorY + 0.5;
        const len = rayReach(f.home.x, f.home.z, dx, dz, y, FACE.scanReach, solids);
        const { sheet, line } = this.beams[k];
        line.visible = true;
        line.material = warn ? this.warnMat : this.lineMat;
        line.position.set(f.home.x + dx * len * 0.5, f.floorY + 0.04, f.home.z + dz * len * 0.5);
        line.rotation.set(-Math.PI / 2, 0, -a);
        line.scale.set(len, warn ? 0.08 + Math.abs(Math.sin(time * 30)) * 0.06 : 0.45, 1);
        this.warnMat.opacity = 0.5 + 0.4 * Math.abs(throb(time, 18));
        if (!warn) {
          sheet.visible = true;
          const pos = sheet.geometry.getAttribute('position') as THREE.BufferAttribute;
          pos.setXYZ(0, lens.x, lens.y, lens.z);
          pos.setXYZ(1, f.home.x + dx * 0.8, f.floorY + 0.05, f.home.z + dz * 0.8);
          pos.setXYZ(2, f.home.x + dx * len, f.floorY + 0.05, f.home.z + dz * len);
          pos.needsUpdate = true;
          sheet.geometry.computeBoundingSphere();
          this.sheetMat.opacity = 0.18 + throb(time, 25) * 0.05;
        }
      }
    }
    this.syncPods(f, new THREE.Vector3(c.x, c.y + this.core.position.y, c.z), time);
  }
}

/**
 * Mission 3's power pylons, FACE's power (src/game/gridLevel.ts PYLON_CORE): fixed to the reef (a floor, or hanging
 * from a ceiling), each one a hex plinth clamped down, a column with strips of light up it, and at its top a caged
 * crystal, rings of light turning round it, arcs crackling between the cage's claws and it. Five thick cables arc
 * out from its plinth and down into the rock through clamps, pulses of light running down them: into the reef, to
 * FACE. Hit, it flashes white and cracks; the more cracked, the more it shakes and flickers. Down, its crystal's
 * gone, its strips a dying red, its cables dark. Its light stays in the scene, turned down to nothing (hiding a
 * light makes three.js recompile every lit material at once: a stall).
 */
interface PylonParts {
  g: THREE.Group;
  top: THREE.Group;
  crystal: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  heart: THREE.Mesh;
  halos: THREE.Mesh[];
  stripMat: THREE.MeshStandardMaterial;
  tipMat: THREE.MeshBasicMaterial;
  cracks: THREE.LineSegments[];
  arcs: THREE.LineSegments;
  arcPts: Float32Array;
  arcAt: number;
  beads: { m: THREE.Mesh; curve: THREE.CatmullRomCurve3; t: number }[];
  beadMat: THREE.MeshBasicMaterial;
  prongTips: THREE.Vector3[];
  stub: THREE.Mesh;
  light: THREE.PointLight;
  up: number;
}

const ARC_SEGS = 5;

export class CoreMeshes {
  private readonly pylons: PylonParts[] = [];

  constructor(scene: THREE.Object3D, cores: readonly { pos: Vec3; base?: Vec3 }[]) {
    const steel = new THREE.MeshStandardMaterial({ color: '#3a4450', metalness: 0.85, roughness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: '#1c2228', metalness: 0.7, roughness: 0.45 });
    const cableMat = new THREE.MeshStandardMaterial({ color: '#262c33', metalness: 0.75, roughness: 0.35 });
    const hazard = new THREE.MeshStandardMaterial({ color: '#e8b020', metalness: 0.3, roughness: 0.5 });
    const crackMat = new THREE.LineBasicMaterial({ color: '#ffffff' });
    cores.forEach((c, n) => {
      const base = c.base ?? { x: c.pos.x, y: c.pos.y - PYLON_CRYSTAL, z: c.pos.z };
      const up = c.pos.y >= base.y ? 1 : -1;
      const g = new THREE.Group();
      g.position.set(base.x, base.y, base.z);
      if (up < 0) g.rotation.x = Math.PI; // (hanging from a ceiling)
      g.rotation.y = n * 0.7;
      // The plinth, clamped down: a hex slab, a band of light round it, four clamps
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.15, 0.4, 6), dark);
      plinth.position.y = 0.2;
      g.add(plinth);
      const stripMat = new THREE.MeshStandardMaterial({ color: CYAN, emissive: CYAN, emissiveIntensity: 1.6 });
      const band = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.045, 6, 6), stripMat);
      band.rotation.x = Math.PI / 2;
      band.rotation.z = Math.PI / 6;
      band.position.y = 0.38;
      g.add(band);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.3), hazard);
        clamp.position.set(Math.cos(a) * 1.1, 0.08, Math.sin(a) * 1.1);
        clamp.rotation.y = -a;
        g.add(clamp);
      }
      // The column: tapering, strips of light up its faces
      const column = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.5, 6), steel);
      column.position.y = 1.15;
      g.add(column);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.2, 0.04), stripMat);
        strip.position.set(Math.cos(a) * 0.43, 1.15, Math.sin(a) * 0.43);
        strip.rotation.y = -a + Math.PI / 2;
        strip.rotation.z = Math.cos(a) * 0.06;
        g.add(strip);
      }
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.5, 0.2, 6), dark);
      collar.position.y = 1.95;
      g.add(collar);
      // The cage: four claws up round the crystal, bending in at the top, glowing at their tips
      const top = new THREE.Group();
      g.add(top);
      const tipMat = new THREE.MeshBasicMaterial({ color: '#bff4ff' });
      const prongTips: THREE.Vector3[] = [];
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const o = (r: number, y: number) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
        const curve = new THREE.CatmullRomCurve3([o(0.5, 1.98), o(0.85, 2.3), o(0.82, 2.85), o(0.42, 3.25)]);
        top.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.07, 6), steel));
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), tipMat);
        tip.position.copy(o(0.42, 3.25));
        top.add(tip);
        prongTips.push(o(0.42, 3.25));
      }
      // The crystal: tall, faceted, bright; a white-hot heart in it; rings of light turning round it
      const crystalMat = new THREE.MeshStandardMaterial({ color: '#9ff0ff', emissive: CYAN, emissiveIntensity: 2.2, metalness: 0.2, roughness: 0.08, transparent: true, opacity: 0.92 });
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), crystalMat);
      crystal.scale.set(1, 1.5, 1);
      crystal.position.y = PYLON_CRYSTAL;
      top.add(crystal);
      const heart = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      heart.position.y = PYLON_CRYSTAL;
      top.add(heart);
      const halos: THREE.Mesh[] = [];
      const haloMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false });
      for (let k = 0; k < 2; k++) {
        const h = new THREE.Mesh(new THREE.TorusGeometry(0.95 + k * 0.18, 0.035, 6, 32), haloMat);
        h.position.y = PYLON_CRYSTAL;
        top.add(h);
        halos.push(h);
      }
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.55, 6), steel);
      spike.position.y = 3.55;
      top.add(spike);
      const spikeTip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), tipMat);
      spikeTip.position.y = 3.85;
      top.add(spikeTip);
      // Its cracks (shown as it takes hits): jagged lines over the crystal
      const cracks: THREE.LineSegments[] = [];
      for (let k = 0; k < 4; k++) {
        const pts: THREE.Vector3[] = [];
        for (let f = 0; f < 3; f++) {
          const a = ((k * 3 + f * 2 + n) / 8) * Math.PI * 2;
          let y = PYLON_CRYSTAL + 0.55, x = Math.cos(a) * 0.2, z = Math.sin(a) * 0.2;
          for (let step = 0; step < 5; step++) {
            const a2 = a + (((step + k) % 3) - 1) * 0.3;
            const y2 = y - 0.22;
            const w = 0.52 * (1 - Math.abs(y2 - PYLON_CRYSTAL) / 0.78) + 0.02;
            const p2 = new THREE.Vector3(Math.cos(a2) * w, y2, Math.sin(a2) * w);
            pts.push(new THREE.Vector3(x, y, z), p2);
            ({ x, y, z } = p2);
          }
        }
        const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), crackMat);
        line.visible = false;
        top.add(line);
        cracks.push(line);
      }
      // Arcs: crackling between the claws' tips and the crystal (redrawn every so often)
      const arcPts = new Float32Array(4 * ARC_SEGS * 2 * 3);
      const arcGeo = new THREE.BufferGeometry();
      arcGeo.setAttribute('position', new THREE.BufferAttribute(arcPts, 3));
      const arcs = new THREE.LineSegments(arcGeo, new THREE.LineBasicMaterial({ color: '#dffaff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }));
      arcs.frustumCulled = false;
      top.add(arcs);
      // What's left when it's down: a jagged stub of crystal in the collar
      const stub = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshStandardMaterial({ color: '#1a2a30', emissive: '#3a0a0a', emissiveIntensity: 0.6, roughness: 0.6 }));
      stub.scale.set(1, 0.7, 1);
      stub.position.y = 2.1;
      stub.visible = false;
      g.add(stub);
      // The cables: five, thick, arcing out of the plinth and down into the rock through clamps; pulses down them
      const beadMat = new THREE.MeshBasicMaterial({ color: '#bff8ff' });
      const beads: PylonParts['beads'] = [];
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + 0.3;
        const o = (r: number, y: number) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
        const curve = new THREE.CatmullRomCurve3([o(0.55, 0.55), o(1.15, 0.75), o(1.75, 0.5), o(2.15, 0.05), o(2.35, -0.7)]);
        g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.13, 7), cableMat));
        // Bands along it (its armour), and the clamp where it goes into the rock
        for (const t of [0.22, 0.42, 0.62]) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.04, 6, 10), steel);
          ring.position.copy(curve.getPoint(t));
          ring.lookAt(ring.position.clone().add(curve.getTangent(t)));
          g.add(ring);
        }
        const into = curve.getPoint(0.86);
        const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.18, 8), hazard);
        clamp.position.set(into.x, 0.06, into.z);
        g.add(clamp);
        for (let b = 0; b < 2; b++) {
          const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), beadMat);
          g.add(m);
          beads.push({ m, curve, t: (b * 0.5 + k * 0.17) % 1 });
        }
      }
      g.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
      });
      const light = new THREE.PointLight(CYAN, 3, 10);
      scene.add(g, light);
      this.pylons.push({ g, top, crystal, crystalMat, heart, halos, stripMat, tipMat, cracks, arcs, arcPts, arcAt: 0, beads, beadMat, prongTips, stub, light, up });
    });
  }

  sync(cores: readonly { pos: Vec3; state: string; hp?: number; flash?: number }[], time: number): void {
    cores.forEach((c, i) => {
      const m = this.pylons[i];
      if (!m) return;
      const here = c.state === 'here';
      const hp = c.hp ?? CORE.hp, flash = c.flash ?? 0;
      const hurt = here ? 1 - hp / CORE.hp : 1;
      // Standing: its crystal turning (faster, and shaking, the more it's cracked), rings round it
      for (const o of [m.crystal, m.heart, m.arcs, ...m.halos]) o.visible = here;
      m.stub.visible = !here;
      const shake = here && hurt > 0 ? Math.sin(time * 45 + i) * 0.04 * hurt : 0;
      m.top.position.x = shake;
      m.crystal.rotation.y = time * (0.8 + hurt * 2) + i;
      m.crystal.position.y = PYLON_CRYSTAL + Math.sin(time * 1.6 + i) * 0.06;
      m.heart.scale.setScalar(1 + Math.sin(time * 6 + i) * 0.15);
      m.halos[0].rotation.set(Math.PI / 2 + Math.sin(time * 0.9 + i) * 0.5, time * 1.3, 0);
      m.halos[1].rotation.set(Math.PI / 2 + Math.cos(time * 0.7 + i) * 0.6, -time * 1.1, 0.4);
      m.cracks.forEach((line, k) => (line.visible = here && k < Math.ceil(hurt * m.cracks.length)));
      m.crystalMat.emissive.set(flash > 0 ? '#ffffff' : CYAN);
      m.crystalMat.emissiveIntensity = flash > 0 ? 4 : 2.2 - hurt * 0.9 + (hurt > 0 ? Math.sin(time * 19 + i) * 0.5 * hurt : 0);
      // Its strips: cyan, pulsing up; down, a dying red flicker
      m.stripMat.color.set(here ? CYAN : '#ff3a2a');
      m.stripMat.emissive.set(here ? CYAN : '#ff2a1a');
      m.stripMat.emissiveIntensity = here ? 1.4 + Math.sin(time * 4 + i) * 0.4 : flick(0.08) ? 1.2 : 0.15;
      m.tipMat.color.set(here ? '#bff4ff' : '#2a3036');
      // Arcs: a few at a time, redrawn every so often
      if (here && time - m.arcAt > 0.07) {
        m.arcAt = time;
        const a = m.arcPts;
        a.fill(0);
        let w = 0;
        for (const [k, tip] of m.prongTips.entries()) {
          if (Math.random() < 0.45 - hurt * 0.2 && k !== Math.floor(time * 3) % 4) continue;
          const to = new THREE.Vector3(tip.x * 0.15, PYLON_CRYSTAL + (Math.random() - 0.3) * 0.5, tip.z * 0.15);
          let prev = tip.clone();
          for (let s = 1; s <= ARC_SEGS; s++) {
            const p = tip.clone().lerp(to, s / ARC_SEGS);
            if (s < ARC_SEGS) p.add(new THREE.Vector3((Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.25));
            a.set([prev.x, prev.y, prev.z, p.x, p.y, p.z], w);
            w += 6;
            prev = p;
          }
        }
        (m.arcs.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      }
      // Its power, pulsing down the cables into the reef (stopped once it's down)
      for (const b of m.beads) {
        b.m.visible = here;
        if (!here) continue;
        const t = (time * 0.55 + b.t) % 1;
        b.m.position.copy(b.curve.getPoint(Math.min(0.9, t)));
        b.m.scale.setScalar(t > 0.85 ? Math.max(0.1, (0.95 - t) * 10) : 1);
      }
      // Its light, on its crystal: off (not hidden) once it's down
      const lp = m.crystal.getWorldPosition(new THREE.Vector3());
      m.light.position.copy(lp);
      m.light.intensity = here ? 3 * (1 - hurt * 0.4) + (flash > 0 ? 4 : 0) + Math.sin(time * 5 + i) * 0.3 : 0;
    });
  }
}
