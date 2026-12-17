// SCALE's shrunken town, drawn (src/game/minicity.ts has its boxes): pastel houses with red and brown roofs,
// shops with striped awnings, grey office blocks and glass skyscrapers with rows of windows, round trees, little
// cars, a train, a church with a steeple, a fountain, a bandstand, a station. Hundreds of them, so they're drawn
// as instances (one draw for every house's walls, one for every roof...); a thing that goes is scaled to nothing.
import * as THREE from 'three';
import { type MiniFall, type MiniSpec, TOPPLE, miniFall } from '../game/minicity';

const DUST_MAX = 420;
const CHUNK_MAX = 360;

/** A unit box, its foot at the origin. */
const unitBox = () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);

/** A roof: a triangular prism, its ridge along x, 1 wide, 1 deep, 1 high, its foot at the origin. */
function prism(): THREE.BufferGeometry {
  const A = [-0.5, 0, -0.5], B = [-0.5, 0, 0.5], C = [-0.5, 1, 0], D = [0.5, 0, -0.5], E = [0.5, 0, 0.5], F = [0.5, 1, 0];
  const tris = [A, C, B, D, E, F, A, D, F, A, F, C, B, C, F, B, F, E, A, B, E, A, E, D];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return g;
}

/** Rows of windows on a wall: `cols` across, `rows` up, some of them lit. */
function windows(cols: number, rows: number, glass: string, lit: string): THREE.CanvasTexture {
  const n = 256, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, n, n);
  const cw = n / cols, rh = n / rows;
  let s = 7;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    s = (s * 9301 + 49297) % 233280;
    g.fillStyle = s / 233280 < 0.22 ? lit : glass;
    g.fillRect(i * cw + cw * 0.18, j * rh + rh * 0.22, cw * 0.64, rh * 0.56);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A billboard by the road: Rivet's own advert, of course. */
function billboard(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f2b233';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#1a1a1a';
  for (let x = -128; x < 256; x += 28) {
    g.beginPath();
    g.moveTo(x, 128);
    g.lineTo(x + 14, 128);
    g.lineTo(x + 46, 104);
    g.lineTo(x + 32, 104);
    g.fill();
  }
  g.fillStyle = '#1a1a1a';
  g.font = 'bold 40px sans-serif';
  g.textAlign = 'center';
  g.fillText("RIVET'S SCRAP", 128, 50);
  g.font = 'bold 22px sans-serif';
  g.fillText('WE BUY ANYTHING', 128, 84);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A soft round cloud of dust: thick in the middle, wisps at the edge. */
function puffTexture(): THREE.CanvasTexture {
  const n = 64, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  for (let k = 0; k < 7; k++) {
    // A few overlapping blobs, so it isn't a perfect disc
    const x = n / 2 + Math.cos(k * 2.4) * (k ? 9 : 0), y = n / 2 + Math.sin(k * 2.4) * (k ? 9 : 0), r = k ? 18 : 26;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.25)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A ground-level puff of dust, or a lump of rubble flung off something coming down. */
interface Mote { pos: THREE.Vector3; vel: THREE.Vector3; life: number; max: number; size: number; spin: THREE.Vector3; rot: THREE.Euler; c: THREE.Color; floor: number }

/** Something of the town on its way down (see `collapse`). */
interface Fall {
  group: string;
  style: MiniFall;
  t: number;
  dur: number;
  foot: THREE.Vector3;
  h: number;
  /** Its half-size, across and along (for where the dust comes from). */
  hx: number;
  hz: number;
  colours: THREE.Color[];
  /** sink: the way it leans as it goes; topple: the way it falls. */
  dir: THREE.Vector3;
  landed: boolean;
  puff: number;
  /** The ground it stood on (rubble lands there). */
  ground: number;
}

/** Something hitting the ground hard, for main.ts to shake the camera and thump: where, and how big. */
export interface Thud { at: THREE.Vector3; size: number }

interface Part {
  geo: THREE.BufferGeometry;
  mat: THREE.Material | THREE.Material[];
  list: { m: THREE.Matrix4; c: THREE.Color; group?: string }[];
}

export class MiniMeshes {
  private readonly root = new THREE.Group();
  private readonly parts = new Map<string, Part>();
  /** Each group's instances: which mesh, which one, and its matrix (to put back). */
  private readonly groups = new Map<string, { mesh: THREE.InstancedMesh; i: number; m: THREE.Matrix4; c: THREE.Color }[]>();
  private readonly mats: THREE.Material[] = [];
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly specs = new Map<string, MiniSpec>();
  private readonly falls = new Map<string, Fall>();
  /** Dust and rubble, drawn as instances (one draw each). */
  private readonly dust: THREE.InstancedMesh;
  private readonly chunks: THREE.InstancedMesh;
  private readonly dusts: Mote[] = [];
  private readonly lumps: Mote[] = [];
  /** Which way the camera's looking (the dust faces it). */
  private readonly facing = new THREE.Quaternion();

  constructor(scene: THREE.Object3D, minis: readonly MiniSpec[]) {
    scene.add(this.root);
    for (const m of minis) if (m.group) this.specs.set(m.group, m);
    // (Soft round clouds, turned to face the camera every frame)
    this.dust = new THREE.InstancedMesh(
      this.geo(new THREE.PlaneGeometry(2, 2)),
      this.mat(new THREE.MeshBasicMaterial({ color: '#ffffff', map: puffTexture(), transparent: true, opacity: 0.8, depthWrite: false, fog: true })),
      DUST_MAX,
    );
    this.chunks = new THREE.InstancedMesh(this.geo(new THREE.BoxGeometry(1, 1, 1)), this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 })), CHUNK_MAX);
    for (const m of [this.dust, this.chunks]) {
      m.count = 0;
      m.frustumCulled = false;
      m.setColorAt(0, new THREE.Color('#ffffff'));
      this.root.add(m);
    }
    this.chunks.castShadow = true;
    const plain = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }));
    const shiny = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0.3 }));
    const roofMat = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide }));
    const leaf = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true }));
    const office = windows(4, 6, '#5a6878', '#ffe6a0');
    const tower = windows(5, 14, '#3a5a80', '#fff0c0');
    const officeWall = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', map: office, roughness: 0.6 }));
    const towerWall = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', map: tower, roughness: 0.25, metalness: 0.4 }));
    const top = this.mat(new THREE.MeshStandardMaterial({ color: '#8a8e96', roughness: 0.9 }));
    const aptWall = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', map: windows(5, 8, '#4a5868', '#ffd890'), roughness: 0.7 }));
    const boardMat = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', map: billboard(), roughness: 0.6 }));
    const box = unitBox();
    this.geos.push(box);
    this.part('apt', box, [aptWall, aptWall, top, top, aptWall, aptWall]);
    this.part('board', box, [plain, plain, plain, plain, boardMat, boardMat]);
    this.part('dome', this.geo(new THREE.SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), roofMat);
    this.part('box', box, plain);
    this.part('shiny', box, shiny);
    this.part('office', box, [officeWall, officeWall, top, top, officeWall, officeWall]);
    this.part('tower', box, [towerWall, towerWall, top, top, towerWall, towerWall]);
    this.part('roof', this.geo(prism()), roofMat);
    this.part('crown', this.geo(new THREE.IcosahedronGeometry(0.5, 0).translate(0, 0.5, 0)), leaf);
    this.part('cone', this.geo(new THREE.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0)), roofMat);
    this.part('cyl', this.geo(new THREE.CylinderGeometry(0.5, 0.5, 1, 14).translate(0, 0.5, 0)), plain);

    const q = new THREE.Quaternion(), e = new THREE.Euler();
    for (const s of minis) {
      const turn = (s.turn ? Math.PI / 2 : 0) + (s.flip ? Math.PI : 0);
      const at = new THREE.Vector3(s.pos.x, s.pos.y, s.pos.z);
      /** A part of it: `local` offset (before turning), size, colour, a turn of its own. */
      const add = (part: string, local: [number, number, number], size: [number, number, number], colour: string, spin = 0) => {
        e.set(0, turn + spin, 0);
        q.setFromEuler(e);
        const off = new THREE.Vector3(...local).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, 0)));
        const m = new THREE.Matrix4().compose(at.clone().add(off), q.clone(), new THREE.Vector3(...size));
        this.parts.get(part)!.list.push({ m, c: new THREE.Color(colour), group: s.group });
      };
      const { w, d, h } = s;
      const roof = s.roof ?? '#b84a3a';
      switch (s.kind) {
        case 'house':
          add('box', [0, 0, 0], [w, h * 0.62, d], s.colour);
          add('roof', [0, h * 0.62, 0], [w * 1.08, h * 0.38, d * 1.1], roof);
          add('box', [w * 0.25, h * 0.62, -d * 0.15], [w * 0.12, h * 0.3, w * 0.12], '#8a5a4a'); // a chimney
          add('box', [0, 0, d / 2], [w * 0.18, h * 0.32, 0.02], '#5a3a2a'); // a door
          break;
        case 'shop':
          add('box', [0, 0, 0], [w, h, d], s.colour);
          add('box', [0, h * 0.52, d / 2 + 0.08], [w * 0.96, 0.05, 0.22], roof); // its awning
          add('box', [0, h * 0.1, d / 2 + 0.005], [w * 0.8, h * 0.36, 0.02], '#9ac0d8'); // its window
          add('box', [0, h, 0], [w * 1.02, 0.06, d * 1.02], '#e8e0d0');
          break;
        case 'office':
          add('office', [0, 0, 0], [w, h, d], s.colour);
          add('box', [w * 0.2, h, d * 0.1], [w * 0.3, 0.2, d * 0.3], '#9aa0a8'); // plant on the roof
          break;
        case 'tower':
          add('tower', [0, 0, 0], [w, h, d], s.colour);
          add('box', [0, h, 0], [w * 0.6, 0.35, d * 0.6], '#8a9098');
          add('box', [0, h + 0.35, 0], [0.06, 0.9, 0.06], '#d8d8e0'); // its aerial
          break;
        case 'tree':
          add('cyl', [0, 0, 0], [0.16, h * 0.45, 0.16], '#6a4a30');
          add('crown', [0, h * 0.35, 0], [w, h * 0.68, d], s.colour, (s.pos.x * 7.3 + s.pos.z) % 3);
          break;
        case 'car':
          add('shiny', [0, 0.06, 0], [w, h * 0.5, d], s.colour);
          add('box', [0, h * 0.5, -d * 0.05], [w * 0.9, h * 0.42, d * 0.55], '#2a3444');
          add('box', [0, 0, 0], [w * 1.04, 0.12, d * 0.85], '#141418'); // its wheels, as a strip
          break;
        case 'train':
          add('shiny', [0, 0.08, 0], [w, h * 0.85, d], s.colour);
          add('box', [0, h * 0.93, 0], [w * 0.96, h * 0.08, d * 0.9], '#3a3e46');
          add('box', [0, h * 0.4, d / 2 + 0.005], [w * 0.86, h * 0.2, 0.02], '#ffe8a0');
          add('box', [0, h * 0.4, -d / 2 - 0.005], [w * 0.86, h * 0.2, 0.02], '#ffe8a0');
          add('box', [0, 0, 0], [w * 0.9, 0.1, d * 0.7], '#141418');
          break;
        case 'station':
          add('box', [0, 0, 0], [w, h * 0.7, d], s.colour);
          add('roof', [0, h * 0.7, 0], [w * 1.1, h * 0.3, d * 1.3], roof);
          add('box', [0, h * 0.7, d * 0.5], [w * 0.2, 0.4, 0.05], '#f4f0e0'); // its clock
          break;
        case 'church':
          add('box', [0, 0, -d * 0.1], [w, h * 0.45, d * 0.8], s.colour);
          add('roof', [0, h * 0.45, -d * 0.1], [d * 0.8 * 1.05, h * 0.22, w * 1.1], roof, Math.PI / 2);
          add('box', [0, 0, d * 0.35], [Math.min(w, d) * 0.6, h * 0.72, Math.min(w, d) * 0.6], s.colour);
          add('cone', [0, h * 0.72, d * 0.35], [Math.min(w, d) * 0.75, h * 0.28, Math.min(w, d) * 0.75], roof);
          break;
        case 'fountain':
          add('cyl', [0, 0, 0], [w, h * 0.4, d], '#c8c4bc');
          add('cyl', [0, h * 0.38, 0], [w * 0.86, 0.03, d * 0.86], '#4ac0e8');
          add('cyl', [0, 0, 0], [w * 0.18, h, d * 0.18], '#c8c4bc');
          add('cyl', [0, h, 0], [w * 0.4, 0.06, d * 0.4], '#c8c4bc');
          break;
        case 'apartment': {
          // A block of flats: rows of windows, a balcony slab every floor across the front, a rim round the roof
          add('apt', [0, 0, 0], [w, h, d], s.colour);
          const floors = Math.max(3, Math.round(h / 0.55));
          for (let k = 1; k < floors; k++) add('box', [0, (h * k) / floors - 0.04, d / 2 + 0.1], [w * 0.92, 0.06, 0.22], '#e8e4dc');
          add('box', [0, h, 0], [w * 1.04, 0.14, d * 1.04], '#9a9ea6');
          add('box', [-w * 0.25, h, 0], [w * 0.2, 0.35, d * 0.3], '#7a7e86'); // the lift's housing
          break;
        }
        case 'factory': {
          // A shed with a saw-tooth roof, a loading door, and a striped chimney at one end
          const sh = h * 0.55;
          add('box', [0, 0, 0], [w, sh * 0.7, d], s.colour);
          for (let k = 0; k < 3; k++) add('roof', [0, sh * 0.7, -d / 2 + (d / 3) * (k + 0.5)], [w, sh * 0.3, d / 3], roof, Math.PI);
          add('box', [-w * 0.15, 0, d / 2 + 0.01], [w * 0.3, sh * 0.5, 0.03], '#5a6068');
          add('cyl', [w * 0.3, 0, 0], [0.55, h * 0.85, 0.55], '#b8b0a8');
          add('cyl', [w * 0.3, h * 0.85, 0], [0.58, h * 0.08, 0.58], '#d83a30');
          add('cyl', [w * 0.3, h * 0.93, 0], [0.55, h * 0.07, 0.55], '#f4f0e8');
          break;
        }
        case 'fuel':
          // A fat white tank with a red band, a ladder up the side, pipes at its foot
          add('cyl', [0, 0, 0], [w, h, d], '#f0f0ec');
          add('cyl', [0, h * 0.55, 0], [w * 1.02, h * 0.16, d * 1.02], '#d83a30');
          add('dome', [0, h, 0], [w, h * 0.22, d], '#e0e0dc');
          add('box', [w * 0.5, 0, 0], [0.06, h * 1.05, 0.22], '#6a6e76');
          add('box', [0, 0.1, d * 0.55], [w * 0.7, 0.12, 0.12], '#8a8e96');
          break;
        case 'silo':
          add('cyl', [0, 0, 0], [w, h * 0.85, d], s.colour);
          add('dome', [0, h * 0.85, 0], [w, h * 0.3, d], roof);
          add('cyl', [0, h * 0.3, 0], [w * 1.02, 0.06, d * 1.02], '#7a7e86');
          add('cyl', [0, h * 0.6, 0], [w * 1.02, 0.06, d * 1.02], '#7a7e86');
          break;
        case 'crane': {
          // A tower crane: a yellow mast, the jib out one way and the counter-jib (and its weights) the other,
          // the cab at the top, a hook on its cable
          add('box', [0, 0, 0], [0.5, 0.2, 0.5], '#6a6e76');
          add('box', [0, 0.2, 0], [0.34, h - 0.2, 0.34], '#f2b233');
          for (let y = 0.6; y < h - 0.3; y += 0.6) add('box', [0, y, 0], [0.4, 0.05, 0.4], '#1a1a1a');
          add('box', [0, h - 0.35, 0.25], [0.4, 0.35, 0.3], '#e8e4dc'); // the cab
          add('box', [0, h, -w * 0.3], [0.22, 0.22, w * 1.0], '#f2b233'); // the jib
          add('box', [0, h, w * 0.35], [0.22, 0.18, w * 0.3], '#f2b233'); // the counter-jib
          add('box', [0, h - 0.3, w * 0.45], [0.36, 0.34, 0.4], '#7a7e86'); // its weights
          add('box', [0, h + 0.22, 0], [0.12, 0.8, 0.12], '#f2b233');
          add('box', [0, h * 0.55, -w * 0.62], [0.02, h * 0.45, 0.02], '#2a2a2a'); // the cable
          add('box', [0, h * 0.5, -w * 0.62], [0.16, 0.12, 0.16], '#d83a30'); // the hook
          break;
        }
        case 'billboard':
          for (const sx of [-0.35, 0.35]) add('box', [sx * w, 0, 0], [0.12, h * 0.5, 0.12], '#6a6e76');
          add('board', [0, h * 0.45, 0], [w, h * 0.55, d], '#ffffff');
          add('box', [0, h * 0.45 - 0.05, 0], [w * 1.02, 0.05, d * 2.5], '#4a4e56'); // its walkway
          break;
        case 'bandstand':
          add('cyl', [0, 0, 0], [w, h * 0.15, d], '#e8e0d0');
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            add('cyl', [Math.sin(a) * w * 0.42, h * 0.15, Math.cos(a) * d * 0.42], [0.06, h * 0.5, 0.06], '#f4f4f0');
          }
          add('cone', [0, h * 0.65, 0], [w * 1.1, h * 0.35, d * 1.1], roof);
          break;
      }
    }
    // Into instanced meshes
    for (const p of this.parts.values()) {
      if (!p.list.length) continue;
      const mesh = new THREE.InstancedMesh(p.geo, p.mat, p.list.length);
      p.list.forEach((x, i) => {
        mesh.setMatrixAt(i, x.m);
        mesh.setColorAt(i, x.c);
        if (x.group) this.groups.set(x.group, [...(this.groups.get(x.group) ?? []), { mesh, i, m: x.m, c: x.c }]);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      mesh.frustumCulled = false; // (spread over the whole town)
      this.root.add(mesh);
    }
  }

  private part(key: string, geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[]): void {
    this.parts.set(key, { geo, mat, list: [] });
  }
  private mat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }
  private geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  /**
   * A thing's coming down (walked through, stomped, shot down), and how (miniFall): squashed flat, sunk into its
   * own dust, or toppled `fall` (the way it goes over, from the sim). Ends as gone()'s rubble.
   */
  collapse(group: string, fall?: { x: number; z: number }): void {
    const s = this.specs.get(group);
    if (!s || this.falls.has(group)) return;
    const style = miniFall(s.kind);
    const hx = (s.turn ? s.d : s.w) / 2, hz = (s.turn ? s.w : s.d) / 2;
    const colours = [new THREE.Color(s.colour), new THREE.Color(s.roof ?? '#8a8e96'), new THREE.Color('#d8c8b0'), new THREE.Color('#8a8e96')];
    const a = Math.random() * Math.PI * 2;
    const dir = style === 'topple' && fall ? new THREE.Vector3(fall.x, 0, fall.z) : new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const dur = style === 'squash' ? 0.22 + s.h * 0.08 : style === 'sink' ? 1.1 + s.h * 0.22 : TOPPLE.shake + TOPPLE.fall(s.h) + 0.7;
    const f: Fall = { group, style, t: 0, dur, foot: new THREE.Vector3(s.pos.x, s.pos.y, s.pos.z), h: s.h, hx, hz, colours, dir, landed: false, puff: 0, ground: s.pos.y };
    this.falls.set(group, f);
    // Straight off: a jolt of dust round its foot, bits off it
    this.dustRing(f, style === 'squash' ? 6 : 10, style === 'squash' ? 0.35 : 0.6);
    this.fling(f, style === 'squash' ? 5 + Math.round(s.h * 4) : 6, s.h * (style === 'squash' ? 0.5 : 0.9));
  }

  /** Dust round its foot (`n` puffs, each about `size`). */
  private dustRing(f: Fall, n: number, size: number): void {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const at = f.foot.clone().add(new THREE.Vector3(Math.cos(a) * (f.hx + 0.1), 0.15 + Math.random() * 0.3, Math.sin(a) * (f.hz + 0.1)));
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(1.2 + Math.random() * 2.2);
      this.puffAt(at, out.setY(0.4 + Math.random() * 0.8), size * (0.7 + Math.random() * 0.6), 1.4 + Math.random() * 1.2);
    }
  }

  /** A puff of dust. */
  private puffAt(at: THREE.Vector3, vel: THREE.Vector3, size: number, life: number): void {
    if (this.dusts.length >= DUST_MAX) this.dusts.shift();
    const g = 0.72 + Math.random() * 0.2;
    this.dusts.push({ pos: at.clone(), vel, life, max: life, size: size * 1.3, spin: new THREE.Vector3(), rot: new THREE.Euler(Math.random(), Math.random(), 0), c: new THREE.Color(g, g * 0.93, g * 0.84), floor: 0 });
  }

  /** Lumps of it flung off, from up to `top` high. */
  private fling(f: Fall, n: number, top: number): void {
    for (let k = 0; k < n; k++) {
      if (this.lumps.length >= CHUNK_MAX) this.lumps.shift();
      const a = Math.random() * Math.PI * 2;
      const at = f.foot.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2 * f.hx, Math.random() * top, (Math.random() - 0.5) * 2 * f.hz));
      const vel = new THREE.Vector3(Math.cos(a) * (1.5 + Math.random() * 3), 2 + Math.random() * 4, Math.sin(a) * (1.5 + Math.random() * 3));
      const c = f.colours[Math.floor(Math.random() * f.colours.length)].clone();
      const size = 0.08 + Math.random() * 0.16 * Math.min(2, 0.6 + f.h * 0.3);
      this.lumps.push({ pos: at, vel, life: 1.6 + Math.random() * 0.8, max: 2.4, size, spin: new THREE.Vector3(Math.random() * 10, Math.random() * 10, Math.random() * 10), rot: new THREE.Euler(), c, floor: f.ground });
    }
  }

  /** Puts a transform on every instance of a group: `t` (world) after its own. */
  private pose(group: string, t: THREE.Matrix4): void {
    const tmp = new THREE.Matrix4();
    for (const { mesh, i, m } of this.groups.get(group) ?? []) {
      mesh.setMatrixAt(i, tmp.multiplyMatrices(t, m));
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Moves everything on: what's coming down, its dust and its rubble. Returns the thuds (something big landing,
   * a block sinking out of sight) for main.ts to feel.
   */
  update(dt: number, facing?: THREE.Quaternion): Thud[] {
    if (facing) this.facing.copy(facing);
    const thuds: Thud[] = [];
    const T = new THREE.Matrix4(), a = new THREE.Matrix4(), b = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (const f of [...this.falls.values()]) {
      f.t += dt;
      const p = Math.min(1, f.t / f.dur);
      const shakeX = () => (Math.random() - 0.5) * 0.12, shakeZ = () => (Math.random() - 0.5) * 0.12;
      if (f.style === 'squash') {
        // Down flat, bulging out as it goes
        const e = p * p, sxz = 1 + 0.25 * Math.sin(Math.PI * p);
        T.makeTranslation(f.foot.x, f.foot.y, f.foot.z)
          .multiply(a.makeScale(sxz, Math.max(0.05, 1 - 0.95 * e), sxz))
          .multiply(b.makeTranslation(-f.foot.x, -f.foot.y, -f.foot.z));
      } else if (f.style === 'sink') {
        // A shudder; then down into the ground, faster and faster, leaning, in its own dust
        const pre = 0.28, k = Math.max(0, (f.t - pre) / (f.dur - pre)), e = k * k;
        const axis = new THREE.Vector3(f.dir.z, 0, -f.dir.x);
        q.setFromAxisAngle(axis, e * 0.16);
        T.makeTranslation(f.foot.x + shakeX() * (1 - k * 0.5), f.foot.y - f.h * 1.05 * e, f.foot.z + shakeZ() * (1 - k * 0.5))
          .multiply(a.makeRotationFromQuaternion(q))
          .multiply(b.makeTranslation(-f.foot.x, -f.foot.y, -f.foot.z));
        f.puff -= dt;
        if (k > 0 && f.puff <= 0) {
          // Billowing out round its foot as it goes, and bits off its top
          f.puff = 0.05;
          this.dustRing(f, 2, 0.45 + f.h * 0.12);
          if (Math.random() < 0.6) this.fling(f, 1, f.h * (1 - e));
        }
        if (p >= 1) thuds.push({ at: f.foot.clone(), size: f.h * 0.5 });
      } else {
        // Topple: a shudder; then over about its foot's far edge, faster and faster; it lands (a thud, a line of
        // dust its length); then it sinks away into the dust
        const fallT = TOPPLE.fall(f.h), k = Math.max(0, Math.min(1, (f.t - TOPPLE.shake) / fallT));
        const edge = Math.abs(f.dir.x) * f.hx + Math.abs(f.dir.z) * f.hz;
        const pivot = f.foot.clone().addScaledVector(f.dir, edge);
        const axis = new THREE.Vector3(f.dir.z, 0, -f.dir.x);
        q.setFromAxisAngle(axis, (Math.PI / 2) * k * k);
        const after = Math.max(0, f.t - TOPPLE.shake - fallT), sink = (after / 0.7) ** 2 * (edge * 2 + 0.3);
        const sx = k === 0 ? shakeX() : 0, sz = k === 0 ? shakeZ() : 0;
        T.makeTranslation(pivot.x + sx, pivot.y - sink, pivot.z + sz)
          .multiply(a.makeRotationFromQuaternion(q))
          .multiply(b.makeTranslation(-pivot.x, -pivot.y, -pivot.z));
        if (k >= 1 && !f.landed) {
          f.landed = true;
          const len = f.h;
          for (let d = edge; d < edge + len; d += 0.6) {
            const at = pivot.clone().addScaledVector(f.dir, d - edge + 0.3).setY(0.2);
            for (let j = 0; j < 2; j++) {
              const side = new THREE.Vector3(f.dir.z, 0, -f.dir.x).multiplyScalar((Math.random() - 0.5) * 6);
              this.puffAt(at.clone().add(new THREE.Vector3((Math.random() - 0.5), 0, (Math.random() - 0.5))), side.setY(1 + Math.random() * 1.5), 0.6 + Math.random() * 0.5, 1.6 + Math.random() * 1.2);
            }
            const ff = { ...f, foot: at, hx: 0.5, hz: 0.5 };
            this.fling(ff, 2, 0.4);
          }
          thuds.push({ at: pivot.clone().addScaledVector(f.dir, len / 2), size: f.h });
        }
        if (k > 0 && k < 1) {
          // Bits shaken off it on the way over
          f.puff -= dt;
          if (f.puff <= 0) {
            f.puff = 0.07;
            const top = pivot.clone().add(up.clone().multiplyScalar(f.h).applyQuaternion(q));
            this.fling({ ...f, foot: top.setY(Math.max(0.2, top.y - 0.5)), hx: 0.4, hz: 0.4 }, 1, 0.4);
          }
        }
      }
      this.pose(f.group, T);
      if (p >= 1) {
        this.falls.delete(f.group);
        this.gone(f.group);
        if (f.style !== 'squash') this.dustRing(f, 8, 0.5 + f.h * 0.1);
      }
    }
    this.moveMotes(dt);
    return thuds;
  }

  private moveMotes(dt: number): void {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), spin = new THREE.Quaternion(), fwd = new THREE.Vector3(0, 0, 1);
    let n = 0;
    for (let i = this.dusts.length - 1; i >= 0; i--) {
      const d = this.dusts[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.dusts.splice(i, 1);
        continue;
      }
      d.pos.addScaledVector(d.vel, dt);
      d.vel.multiplyScalar(1 - dt * 1.6);
      d.vel.y += dt * 0.25; // (it drifts up)
      const t = 1 - d.life / d.max;
      // Swells, then thins away to nothing
      s.setScalar(d.size * (0.7 + t * 1.8) * Math.min(1, (d.life / d.max) * 2.5));
      // (facing the camera, turned a little about the way it looks, so no two look alike)
      q.copy(this.facing).multiply(spin.setFromAxisAngle(fwd, d.rot.x * 6));
      m.compose(d.pos, q, s);
      this.dust.setMatrixAt(n, m);
      this.dust.setColorAt(n, d.c);
      n++;
    }
    this.dust.count = n;
    this.dust.instanceMatrix.needsUpdate = true;
    if (this.dust.instanceColor) this.dust.instanceColor.needsUpdate = true;
    n = 0;
    for (let i = this.lumps.length - 1; i >= 0; i--) {
      const c = this.lumps[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.lumps.splice(i, 1);
        continue;
      }
      c.vel.y -= 18 * dt;
      c.pos.addScaledVector(c.vel, dt);
      if (c.pos.y < c.floor + c.size / 2) {
        // Bounces once or twice, and lies there
        c.pos.y = c.floor + c.size / 2;
        c.vel.y = Math.abs(c.vel.y) < 1.2 ? 0 : -c.vel.y * 0.3;
        c.vel.x *= 0.5;
        c.vel.z *= 0.5;
        c.spin.multiplyScalar(0.4);
      }
      c.rot.x += c.spin.x * dt;
      c.rot.y += c.spin.y * dt;
      c.rot.z += c.spin.z * dt;
      s.setScalar(c.size * Math.min(1, c.life / 0.4));
      m.compose(c.pos, q.setFromEuler(c.rot), s);
      this.chunks.setMatrixAt(n, m);
      this.chunks.setColorAt(n, c.c);
      n++;
    }
    this.chunks.count = n;
    this.chunks.instanceMatrix.needsUpdate = true;
    if (this.chunks.instanceColor) this.chunks.instanceColor.needsUpdate = true;
  }

  /** A thing's gone (walked through, stomped, shot down): flattened, a dark smear of rubble where it stood. */
  gone(group: string): void {
    this.falls.delete(group);
    const flat = new THREE.Matrix4().makeScale(1.12, 0.05, 1.12);
    const dark = new THREE.Color();
    for (const { mesh, i, m, c } of this.groups.get(group) ?? []) {
      // (Squashed down onto the ground, and spread a little: about its own foot)
      const at = new THREE.Vector3().setFromMatrixPosition(m);
      const y0 = this.specs.get(group)?.pos.y ?? 0; // (down onto the ground it stood on: a hill's, a terrace's)
      const toFoot = new THREE.Matrix4().makeTranslation(-at.x, -y0, -at.z), back = new THREE.Matrix4().makeTranslation(at.x, y0, at.z);
      mesh.setMatrixAt(i, back.clone().multiply(flat).multiply(toFoot).multiply(m));
      mesh.setColorAt(i, dark.copy(c).multiplyScalar(0.5));
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** A thing's picked up (the walker's beam): gone from where it stood, nothing left. */
  lift(group: string): void {
    const none = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const { mesh, i } of this.groups.get(group) ?? []) {
      mesh.setMatrixAt(i, none);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  restore(group: string): void {
    this.falls.delete(group);
    for (const { mesh, i, m, c } of this.groups.get(group) ?? []) {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const o of this.root.children) (o as THREE.InstancedMesh).dispose?.();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) {
      (m as THREE.MeshStandardMaterial).map?.dispose();
      m.dispose();
    }
  }
}
