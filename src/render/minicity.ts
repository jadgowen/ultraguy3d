// SCALE's shrunken town, drawn (src/game/minicity.ts has its boxes): pastel houses with red and brown roofs,
// shops with striped awnings, grey office blocks and glass skyscrapers with rows of windows, round trees, little
// cars, a train, a church with a steeple, a fountain, a bandstand, a station. Hundreds of them, so they're drawn
// as instances (one draw for every house's walls, one for every roof...); a thing that goes is scaled to nothing.
import * as THREE from 'three';
import type { MiniSpec } from '../game/minicity';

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

  constructor(scene: THREE.Object3D, minis: readonly MiniSpec[]) {
    scene.add(this.root);
    const plain = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 }));
    const shiny = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, metalness: 0.3 }));
    const roofMat = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide }));
    const leaf = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true }));
    const office = windows(4, 6, '#5a6878', '#ffe6a0');
    const tower = windows(5, 14, '#3a5a80', '#fff0c0');
    const officeWall = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', map: office, roughness: 0.6 }));
    const towerWall = this.mat(new THREE.MeshStandardMaterial({ color: '#ffffff', map: tower, roughness: 0.25, metalness: 0.4 }));
    const top = this.mat(new THREE.MeshStandardMaterial({ color: '#8a8e96', roughness: 0.9 }));
    const box = unitBox();
    this.geos.push(box);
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

  /** A thing's gone (walked through, stomped, shot down): flattened, a dark smear of rubble where it stood. */
  gone(group: string): void {
    const flat = new THREE.Matrix4().makeScale(1.12, 0.05, 1.12);
    const dark = new THREE.Color();
    for (const { mesh, i, m, c } of this.groups.get(group) ?? []) {
      // (Squashed down onto the ground, and spread a little: about its own foot)
      const at = new THREE.Vector3().setFromMatrixPosition(m);
      const toFoot = new THREE.Matrix4().makeTranslation(-at.x, 0, -at.z), back = new THREE.Matrix4().makeTranslation(at.x, 0, at.z);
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
