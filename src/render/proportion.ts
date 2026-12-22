// OUT OF PROPORTION's own things, drawn (src/game/proportion.ts has the rules): the blocks with SCALE's handles on
// them, stretching (their fronts stretch with them: that's the joke), each with its handle, a cube of its axis's
// colour with an arrow through it; the express, a toy train at its full size, with a tunnel for it in the rock at
// each side and its lamp down the line before it comes; SCALE's hammers, their shadows first; the green handle that
// grows you back; and act 3's country, with its hills no higher than your chest, its clouds round your waist and an
// aeroplane or two that wishes you'd mind.
import * as THREE from 'three';
import { chamfer, hoop, paint, parts, rod, turned, wear } from './armour';
import type { Vec3 } from '../game/collision';
import { type Axis, EXPRESS, type Express, HAMMER, type Hammer, type ProportionSpec, type Stretch, hammerHeight, stretchHandle, stretchLive, stretchWay } from '../game/proportion';
import { type ScaleRing, SCALE } from '../game/scale';
import { ShockRing } from './shockring';
import { glowTexture } from './web';
import { throb } from './calm';

export const AXIS_COLOUR: Record<Axis, string> = { x: '#ff4040', y: '#40e060', z: '#4080ff' };

/** A little row of shops (or a stand's seats, or a road), on a canvas, to be pulled out of shape. */
function face(kind: 'shops' | 'seats' | 'road' | 'slab'): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  if (kind === 'shops') {
    g.fillStyle = '#c86a4a'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#a85038';
    for (let y = 0; y < 256; y += 12) for (let x = (y / 12) % 2 ? 0 : 14; x < 256; x += 28) g.fillRect(x, y, 26, 10);
    for (let y = 18; y < 150; y += 62) for (let x = 20; x < 240; x += 58) { g.fillStyle = '#f4ead8'; g.fillRect(x - 4, y - 4, 42, 50); g.fillStyle = '#4a6a88'; g.fillRect(x, y, 34, 42); g.fillStyle = '#ffe6a0'; if ((x + y) % 3) g.fillRect(x, y, 34, 42); g.fillStyle = '#f4ead8'; g.fillRect(x + 15, y, 4, 42); }
    g.fillStyle = '#f2f0e8'; g.fillRect(0, 160, 256, 10);
    for (let x = 0; x < 256; x += 32) { g.fillStyle = (x / 32) % 2 ? '#ffffff' : '#d83a30'; g.fillRect(x, 170, 32, 20); }
    g.fillStyle = '#9ac0d8'; g.fillRect(14, 196, 228, 60);
  } else if (kind === 'seats') {
    g.fillStyle = '#d8d8d4'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 16) for (let x = 0; x < 256; x += 8) { g.fillStyle = (x > 100 && x < 156) !== ((y / 16) % 8 < 2) ? '#f4f4f0' : '#c8302a'; g.fillRect(x + 1, y + 3, 6, 10); }
  } else if (kind === 'road') {
    g.fillStyle = '#4a4e56'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#f0f0e8'; g.fillRect(8, 0, 6, 256); g.fillRect(242, 0, 6, 256);
    for (let y = 0; y < 256; y += 64) g.fillRect(124, y + 10, 8, 38);
  } else {
    g.fillStyle = '#c8c4b8'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#8a867c'; g.lineWidth = 4;
    for (let y = 0; y <= 256; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); for (let x = (y / 64) % 2 ? 0 : 42; x <= 256; x += 84) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke(); } }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A handle: a cube of its colour on a short arrow each way along its axis, and a glow round it. */
class Gizmo {
  readonly root = new THREE.Group();
  private readonly mat: THREE.MeshStandardMaterial;
  private readonly glow: THREE.Sprite;
  private readonly arrows: THREE.Mesh[] = [];
  private bump = 0;
  constructor(axis: Axis, size: number, map: THREE.Texture) {
    const colour = AXIS_COLOUR[axis];
    this.mat = new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.8, roughness: 0.35 });
    const cube = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), this.mat);
    cube.castShadow = true;
    const dir = new THREE.Vector3(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0);
    for (const s of [1, -1]) {
      const a = new THREE.Mesh(new THREE.ConeGeometry(size * 0.38, size * 0.7, 4), this.mat);
      a.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().multiplyScalar(s));
      a.userData.at = dir.clone().multiplyScalar(s * size * 1.15);
      this.arrows.push(a);
      this.root.add(a);
    }
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: colour, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.glow.scale.setScalar(size * 4);
    this.root.add(cube, this.glow);
  }
  hit(): void { this.bump = 1; }
  update(at: Vec3, live: boolean, time: number, dt: number): void {
    this.root.visible = live;
    if (!live) return;
    this.bump = Math.max(0, this.bump - dt * 6);
    this.root.position.set(at.x, at.y, at.z);
    this.root.scale.setScalar(1 + Math.sin(time * 4) * 0.05 + this.bump * 0.35);
    this.mat.emissiveIntensity = 0.75 + Math.sin(time * 4) * 0.2 + this.bump * 2;
    for (const a of this.arrows) a.position.copy(a.userData.at as THREE.Vector3).multiplyScalar(1 + 0.12 * Math.sin(time * 5));
  }
}

const flat = (colour: string, opacity: number) => new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });

/** SCALE's three handles as hammers: each a cube the size of a house on an arm that goes up out of sight, and its shadow. */
/** One of SCALE's handles, a metre a side: a solid block in its axis's colour, steel at its corners, a face to hit with. */
export function handleBlock(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  for (const m of Object.values(wear(g, parts('scaleHandle', (f) => {
    f.put('frame', chamfer(0.9, 0.9, 0.9, 0.06));
    for (const [rx, rz] of [[0, 0], [Math.PI / 2, 0], [Math.PI, 0], [-Math.PI / 2, 0], [0, Math.PI / 2], [0, -Math.PI / 2]] as const) f.at(0, 0, 0, () => {
      f.put('axis', chamfer(0.72, 0.09, 0.72, 0.03, { tx: 0.86, tz: 0.86 }), 0, 0.452, 0).put('axis', chamfer(0.36, 0.05, 0.36, 0.02, { tx: 0.8, tz: 0.8 }), 0, 0.5, 0).put('steel', hoop(0.12, 0.014, 24), 0, 0.522, 0, Math.PI / 2);
      f.round(4, () => f.put('chrome', rod(0.026, 0.04, 6), 0.28, 0.5, 0.28).put('dark', new THREE.BoxGeometry(0.16, 0.012, 0.022), 0, 0.499, 0.255).put('dark', new THREE.BoxGeometry(0.16, 0.012, 0.022), 0, 0.499, 0.215));
    }, rx, 0, rz);
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) f.put('steel', chamfer(0.2, 0.2, 0.2, 0.055), x * 0.4, y * 0.4, z * 0.4);
  }, 0.5), { axis: mat }))) m.castShadow = true;
  return g;
}
/** An arm of it, a metre long up from its foot, a metre across: a ram's rod in sleeves, pipes down it. */
export function armRod(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  for (const m of Object.values(wear(g, parts('scaleRod', (f) => {
    f.put('steel', rod(0.36, 1, 20), 0, 0.5, 0);
    for (let i = 0; i < 4; i++) f.put('axis', turned([[0.36, -0.06], [0.48, -0.055], [0.5, -0.04], [0.5, 0.04], [0.48, 0.055], [0.36, 0.06]], 20), 0, 0.125 + i * 0.25, 0);
    f.round(3, () => f.put('rubber', rod(0.05, 1, 8), 0, 0.5, -0.41));
  }, 0.5), { axis: mat }))) m.castShadow = true;
  return g;
}

export class HammerMeshes {
  private readonly root = new THREE.Group();
  private readonly each: { axis: Axis; head: THREE.Group; mat: THREE.MeshStandardMaterial; arm: THREE.Group; shade: THREE.Mesh; shadeMat: THREE.MeshBasicMaterial; rim: THREE.Mesh; rimMat: THREE.MeshBasicMaterial }[];
  constructor(scene: THREE.Object3D) {
    scene.add(this.root);
    const size = HAMMER.half * 2, disc = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), ring = new THREE.RingGeometry(0.93, 1, 56).rotateX(-Math.PI / 2);
    this.each = (['x', 'y', 'z'] as const).map((axis) => {
      const colour = AXIS_COLOUR[axis], mat = paint(colour, { rough: 0.7, metal: 0.3, worn: 0.9, emissive: colour, emissiveIntensity: 0.3 });
      const head = handleBlock(mat);
      head.scale.setScalar(size);
      const arm = armRod(mat);
      const shadeMat = flat('#100810', 0.5), rimMat = flat(colour, 0.9);
      const shade = new THREE.Mesh(disc, shadeMat), rim = new THREE.Mesh(ring, rimMat);
      this.root.add(head, arm, shade, rim);
      return { axis, head, mat, arm, shade, shadeMat, rim, rimMat };
    });
  }
  /** `from`: where their arms go up to (SCALE's middle), or straight up. */
  sync(hammers: readonly Hammer[], from: Vec3 | null, time: number, flash = 0): void {
    for (const e of this.each) {
      const h = hammers.find((q) => q.axis === e.axis), on = !!h && h.phase !== 'up';
      e.head.visible = e.arm.visible = on;
      e.shade.visible = e.rim.visible = !!h && (h.phase === 'aim' || h.phase === 'fall');
      if (!h || !on) continue;
      const y = h.at.y + hammerHeight(h) + HAMMER.half, sunk = h.phase === 'down' ? 0.5 : 0;
      const shiver = h.phase === 'down' && h.t > 0.25 ? Math.sin(time * 40) * 0.06 : 0;
      e.head.position.set(h.at.x + shiver, y - sunk, h.at.z);
      const top = from ? new THREE.Vector3(from.x, from.y, from.z) : new THREE.Vector3(h.at.x, y + 60, h.at.z - 40);
      const d = top.clone().sub(e.head.position), l = d.length();
      e.arm.position.copy(e.head.position);
      e.arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      e.arm.scale.set(2.2, l, 2.2);
      e.mat.emissiveIntensity = h.phase === 'down' ? 0.7 + 0.3 * Math.sin(time * 9) + flash * 6 : 0.3;
      const k = h.phase === 'aim' ? Math.min(1, h.t / HAMMER.aim) : 1, locked = h.phase === 'fall' || h.t > HAMMER.aim - HAMMER.lock;
      e.shade.position.set(h.at.x, h.at.y + 0.07, h.at.z);
      e.rim.position.set(h.at.x, h.at.y + 0.09, h.at.z);
      e.shade.scale.setScalar(HAMMER.reach * (0.3 + 0.7 * k));
      e.rim.scale.setScalar(HAMMER.reach * (locked ? 1 : 1.9 - 0.9 * k));
      e.shadeMat.opacity = 0.2 + 0.45 * k;
      e.rimMat.opacity = locked ? 0.6 + 0.4 * throb(time, 40) : 0.8;
    }
  }
}

/** The engine, its nose to +x. */
function engine(): THREE.Group {
  const g = new THREE.Group(), L = EXPRESS.length, W = EXPRESS.half * 2, H = EXPRESS.height;
  const red = new THREE.MeshStandardMaterial({ color: '#c8302a', roughness: 0.3, metalness: 0.3 }), black = new THREE.MeshStandardMaterial({ color: '#1c1e24', roughness: 0.5, metalness: 0.4 });
  const brass = new THREE.MeshStandardMaterial({ color: '#f2c84a', roughness: 0.25, metalness: 0.7 }), lamp = new THREE.MeshBasicMaterial({ color: '#fff6d0' });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); q.castShadow = true; g.add(q); return q; };
  add(new THREE.CylinderGeometry(1.25, 1.25, L * 0.62, 20), red, L * 0.14, 2.35, 0, 0, Math.PI / 2);
  for (const x of [-0.8, 1.2, 3.2]) add(new THREE.CylinderGeometry(1.29, 1.29, 0.16, 20), brass, x, 2.35, 0, 0, Math.PI / 2);
  add(new THREE.CylinderGeometry(1.1, 1.25, 0.4, 20), black, L * 0.47, 2.35, 0, 0, -Math.PI / 2);
  add(new THREE.BoxGeometry(L * 0.27, H * 0.72, W * 0.96), red, -L * 0.33, H * 0.55, 0);
  add(new THREE.BoxGeometry(L * 0.31, 0.24, W * 1.06), black, -L * 0.33, H * 0.94, 0);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(1.1, 0.9, 0.05), lamp, -L * 0.33, H * 0.7, s * W * 0.485);
  add(new THREE.CylinderGeometry(0.42, 0.3, 1.3, 14), black, L * 0.34, 4.1, 0);
  add(new THREE.CylinderGeometry(0.52, 0.42, 0.3, 14), brass, L * 0.34, 4.75, 0);
  add(new THREE.SphereGeometry(0.42, 14, 8), brass, L * 0.08, 3.6, 0);
  add(new THREE.BoxGeometry(L * 0.96, 0.4, W * 0.9), black, 0, 0.95, 0);
  add(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 16), lamp, L * 0.51, 3.3, 0, 0, Math.PI / 2);
  // The cowcatcher; and wheels, with a rod along them
  add(new THREE.ConeGeometry(1.5, 1.4, 4), brass, L * 0.52, 0.65, 0, Math.PI / 4, -Math.PI / 2);
  for (const s of [-1, 1]) {
    for (const x of [-3.2, -1.2, 0.8, 2.8]) { const w = add(new THREE.CylinderGeometry(0.72, 0.72, 0.18, 18), black, x, 0.72, s * W * 0.48, Math.PI / 2); w.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 0.1), brass)); w.userData.wheel = true; }
    add(new THREE.BoxGeometry(6.4, 0.14, 0.1), brass, -0.2, 0.72, s * W * 0.55);
  }
  return g;
}
function carriage(k: number): THREE.Group {
  const g = new THREE.Group(), L = EXPRESS.length, W = EXPRESS.half * 2, H = EXPRESS.height;
  const body = new THREE.MeshStandardMaterial({ color: k % 2 ? '#2a5a9a' : '#2a7a5a', roughness: 0.35, metalness: 0.2 }), cream = new THREE.MeshStandardMaterial({ color: '#f4ead0', roughness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1c1e24' }), lit = new THREE.MeshBasicMaterial({ color: '#ffe6a0' });
  const add = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = true; g.add(q); };
  add(L * 0.94, H * 0.36, W * 0.94, body, 0, H * 0.36, 0);
  add(L * 0.94, H * 0.32, W * 0.92, cream, 0, H * 0.7, 0);
  add(L * 0.97, 0.3, W, dark, 0, H * 0.9, 0);
  add(L * 0.86, 0.6, W * 0.7, dark, 0, 0.5, 0);
  for (const s of [-1, 1]) for (let x = -3; x <= 3; x += 1.5) add(1, 0.95, 0.06, lit, x, H * 0.7, s * W * 0.47);
  return g;
}

export class ProportionMeshes {
  readonly root = new THREE.Group();
  readonly hammers: HammerMeshes;
  private readonly map = glowTexture();
  private readonly blocks = new Map<string, { mesh: THREE.Mesh; gizmo: Gizmo }>();
  private readonly train = new THREE.Group();
  private readonly cars: THREE.Group[] = [];
  private readonly lampLine: THREE.Mesh;
  private readonly lampMat: THREE.MeshBasicMaterial;
  private readonly grow: Gizmo | null = null;
  private readonly beam: THREE.Mesh | null = null;
  private readonly country = new THREE.Group();
  private readonly clouds: THREE.Sprite[] = [];
  private readonly planes: THREE.Group[] = [];

  constructor(scene: THREE.Object3D, private readonly spec: ProportionSpec) {
    scene.add(this.root);
    const maps = { shops: face('shops'), seats: face('seats'), road: face('road'), slab: face('slab') };
    for (const s of spec.stretches) {
      const look = s.kind === 'bridge' ? 'road' : s.kind === 'gate' ? 'seats' : s.kind === 'lift' ? 'slab' : s.id.startsWith('pitch') ? 'seats' : 'shops';
      const map = look === 'seats' && s.kind === 'gate' ? maps.seats.clone() : maps[look];
      if (map !== maps[look]) { map.wrapS = THREE.RepeatWrapping; map.repeat.set(4, 1); }
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ map, roughness: 0.75 }));
      m.castShadow = m.receiveShadow = true;
      const gizmo = new Gizmo(s.axis, 1.1, this.map);
      this.root.add(m, gizmo.root);
      this.blocks.set(s.id, { mesh: m, gizmo });
    }
    // The express, its line lit by its lamp, and a tunnel each side
    this.cars.push(engine(), ...Array.from({ length: EXPRESS.cars - 1 }, (_, k) => carriage(k)));
    this.train.add(...this.cars);
    this.root.add(this.train);
    this.lampMat = flat('#ffe8a0', 0);
    this.lampLine = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.lampMat);
    this.root.add(this.lampLine);
    const x = spec.express;
    if (x) {
      const stone = new THREE.MeshStandardMaterial({ color: '#8a8078', roughness: 0.9 }), dark = new THREE.MeshBasicMaterial({ color: '#050508' }), steel = new THREE.MeshStandardMaterial({ color: '#a8b0b8', metalness: 0.8, roughness: 0.3 }), wood = new THREE.MeshStandardMaterial({ color: '#5a4636', roughness: 0.9 });
      for (const s of [-1, 1]) {
        const px = s < 0 ? x.x0 : x.x1, hole = new THREE.Shape();
        hole.moveTo(-2.5, 0); hole.lineTo(2.5, 0); hole.lineTo(2.5, 3.6); hole.absarc(0, 3.6, 2.5, 0, Math.PI, false); hole.lineTo(-2.5, 0);
        const m = new THREE.Mesh(new THREE.ShapeGeometry(hole), dark);
        m.position.set(px - s * 0.06, x.y, x.z);
        m.rotation.y = -s * Math.PI / 2;
        const arch = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.4, 6, 18, Math.PI), stone);
        arch.position.set(px - s * 0.1, x.y + 3.6, x.z);
        arch.rotation.y = Math.PI / 2;
        this.root.add(m, arch);
        for (const e of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.8, 3.6, 0.8), stone); post.position.set(px - s * 0.1, x.y + 1.8, x.z + e * 2.75); this.root.add(post); }
        const rail = new THREE.Mesh(new THREE.BoxGeometry(x.x1 - x.x0, 0.14, 0.14), steel);
        rail.position.set((x.x0 + x.x1) / 2, x.y + 0.1, x.z + s * 1.1);
        this.root.add(rail);
      }
      const ties = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.08, 3), wood, 48), q = new THREE.Matrix4();
      for (let i = 0; i < 48; i++) ties.setMatrixAt(i, q.makeTranslation(x.x0 + 0.7 + i * 1.5, x.y + 0.04, x.z));
      this.root.add(ties);
    }
    this.hammers = new HammerMeshes(this.root);
    if (spec.shrink) {
      this.grow = new Gizmo('y', 3.2, this.map);
      this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.6, 60, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#40e060', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      const h = spec.shrink.handle;
      this.beam.position.set(h.x, 30, h.z);
      this.root.add(this.grow.root, this.beam);
    }
    if (spec.giant) this.build(spec.giant.centre);
    this.root.add(this.country);
  }

  /** Act 3's edges: hills to your chest, snow on the far ones, clouds at your waist, aeroplanes. */
  private build(c: Vec3): void {
    const green = [0, 1, 2].map((i) => new THREE.MeshStandardMaterial({ color: ['#5a9a48', '#4a8a50', '#6aa850'][i], roughness: 1, flatShading: true })), rock = new THREE.MeshStandardMaterial({ color: '#8a90a8', roughness: 1, flatShading: true }), snow = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.8, flatShading: true });
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2 + Math.sin(i * 7) * 0.05, d = 46 + ((i * 37) % 30), m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), green[i % 3]);
      m.scale.set(7 + (i % 4) * 2, 1.4 + (i % 5) * 0.5, 7 + (i % 3) * 2.5);
      m.position.set(c.x + Math.sin(a) * d, -0.3, c.z + Math.cos(a) * d);
      m.receiveShadow = true;
      this.country.add(m);
    }
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, d = 98 + ((i * 29) % 34), h = 9 + ((i * 13) % 9), m = new THREE.Mesh(new THREE.ConeGeometry(9 + (i % 4) * 2, h, 6), rock), cap = new THREE.Mesh(new THREE.ConeGeometry((9 + (i % 4) * 2) * 0.36, h * 0.36, 6), snow);
      m.position.set(c.x + Math.sin(a) * d, h / 2, c.z + Math.cos(a) * d);
      m.rotation.y = i;
      cap.position.y = h * 0.325;
      m.add(cap);
      this.country.add(m);
    }
    for (let i = 0; i < 26; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }));
      const a = i * 2.4, d = 26 + ((i * 17) % 40);
      s.position.set(c.x + Math.sin(a) * d, 3.4 + (i % 5) * 0.8, c.z + Math.cos(a) * d);
      s.scale.set(11 + (i % 4) * 4, 3 + (i % 3), 1);
      s.userData = { a, d, v: 0.01 + (i % 5) * 0.003, c };
      this.clouds.push(s);
      this.country.add(s);
    }
    const white = new THREE.MeshStandardMaterial({ color: '#f4f8ff', roughness: 0.4 });
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Group(), add = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), white); m.position.set(x, y, z); p.add(m); };
      add(0.16, 0.16, 1.1); add(1.3, 0.04, 0.24, 0, 0, -0.05); add(0.44, 0.03, 0.14, 0, 0.05, 0.48); add(0.03, 0.26, 0.16, 0, 0.16, 0.48);
      p.userData = { r: 19 + i * 6, y: 5.6 + i * 1.3, v: 0.32 - i * 0.05, at: i * 2.1, c };
      this.planes.push(p);
      this.country.add(p);
    }
  }

  private readonly shocks: ShockRing[] = [];
  /** The rings the street's hammers send out. */
  rings(rings: readonly ScaleRing[], time: number): void {
    while (this.shocks.length < Math.min(4, rings.length)) this.shocks.push(new ShockRing(this.root));
    this.shocks.forEach((g, i) => {
      const w = rings[i];
      if (w) g.show(w.centre, Math.max(w.r, w.from ?? 0), SCALE.huge.ring.max, 0.9, time);
      else g.hide();
    });
  }

  /** A handle's been hit (`s`), or the big green one. */
  bump(id: string | null): void {
    if (id === null) this.grow?.hit();
    else this.blocks.get(id)?.gizmo.hit();
  }

  sync(stretches: readonly Stretch[], express: Express | null, hammers: readonly Hammer[], you: Vec3, small: boolean, time: number, dt: number): void {
    for (const s of stretches) {
      const k = this.blocks.get(s.spec.id);
      if (!k) continue;
      const b = s.box, shake = s.state === 'warn' ? Math.sin(time * 60) * 0.06 : 0;
      k.mesh.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2 + shake);
      k.mesh.scale.set(Math.max(0.01, b.max.x - b.min.x), Math.max(0.01, b.max.y - b.min.y), Math.max(0.01, b.max.z - b.min.z));
      const at = stretchHandle(s);
      if (s.state === 'warn') at[s.spec.axis] += stretchWay(s.spec) * 0.15 * Math.sin(time * 30);
      k.gizmo.update(at, stretchLive(s), time, dt);
    }
    // The express
    const run = express?.state === 'run';
    this.train.visible = run;
    this.lampMat.opacity = 0;
    if (express && run) {
      const e = express, L = EXPRESS.length;
      this.cars.forEach((c, i) => {
        const x = e.x - e.dir * (i + 0.5) * L;
        c.visible = x > e.spec.x0 - L * 0.45 && x < e.spec.x1 + L * 0.45;
        c.position.set(x, e.spec.y + 0.12 + Math.abs(Math.sin(time * 22 + i)) * 0.05, e.spec.z);
        c.rotation.y = e.dir > 0 ? 0 : Math.PI;
      });
      for (const w of this.cars[0].children) if (w.userData.wheel) w.rotation.y += dt * 40;
    }
    if (express && (run || express.state === 'warn')) {
      const e = express, k = e.state === 'warn' ? Math.min(1, e.t / EXPRESS.warn) : 1;
      this.lampLine.position.set((e.spec.x0 + e.spec.x1) / 2, e.spec.y + 0.13, e.spec.z);
      this.lampLine.scale.set(e.spec.x1 - e.spec.x0, 1, EXPRESS.half * 2);
      this.lampMat.color.set(e.state === 'warn' ? '#ff6a30' : '#ffe8a0');
      this.lampMat.opacity = 0.16 + 0.4 * k * (0.6 + 0.4 * throb(time, 20));
    }
    this.hammers.sync(small ? hammers : [], null, time);
    const w = this.spec.shrink;
    if (w && this.grow && this.beam) {
      this.grow.update(w.handle, small, time, dt);
      this.beam.visible = small;
      this.beam.scale.x = this.beam.scale.z = 1 + 0.1 * Math.sin(time * 3);
    }
    const g = this.spec.giant;
    this.country.visible = !!g && Math.hypot(you.x - g.centre.x, you.z - g.centre.z) < 150;
    if (this.country.visible) {
      for (const s of this.clouds) { const u = s.userData, a = u.a + time * u.v; s.position.x = u.c.x + Math.sin(a) * u.d; s.position.z = u.c.z + Math.cos(a) * u.d; }
      for (const p of this.planes) { const u = p.userData, a = u.at + time * u.v; p.position.set(u.c.x + Math.sin(a) * u.r, u.y + Math.sin(time + u.at) * 0.3, u.c.z + Math.cos(a) * u.r); p.rotation.y = a - Math.PI / 2; p.rotation.z = -0.25; }
    }
  }

  dispose(): void {
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const k of Array.isArray(m.material) ? m.material : m.material ? [m.material] : []) { (k as THREE.MeshStandardMaterial).map?.dispose(); k.dispose(); }
    });
    this.root.removeFromParent();
  }
}
