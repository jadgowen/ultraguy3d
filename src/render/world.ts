// Turns level data into lit, textured meshes, plus sky and sun.
import * as THREE from 'three';
import type { Block, BlockKind, DoorSpec, Level } from '../game/level';

/** Chunky 16px tiles, one per metre, nearest-filtered for a retro look. */
function tileTexture(base: string, line: string, light: string, style: 'grid' | 'brick' | 'hazard' | 'panel'): THREE.Texture {
  const s = 16;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  if (style === 'hazard') {
    g.fillStyle = line;
    for (let i = -s; i < s * 2; i += 8) {
      g.beginPath();
      g.moveTo(i, 0); g.lineTo(i + 4, 0); g.lineTo(i + 4 - s, s); g.lineTo(i - s, s);
      g.fill();
    }
  }
  if (style === 'brick') {
    g.fillStyle = line;
    g.fillRect(0, 7, s, 1);
    g.fillRect(0, 15, s, 1);
    g.fillRect(7, 0, 1, 7);
    g.fillRect(15, 8, 1, 7);
    g.fillStyle = light;
    g.fillRect(0, 0, s, 1);
    g.fillRect(0, 8, s, 1);
  }
  if (style === 'grid' || style === 'panel') {
    g.fillStyle = line;
    g.fillRect(0, s - 1, s, 1);
    g.fillRect(s - 1, 0, 1, s);
    g.fillStyle = light;
    g.fillRect(0, 0, s - 1, 1);
    g.fillRect(0, 0, 1, s - 1);
    if (style === 'panel') {
      g.fillStyle = line;
      for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12]]) g.fillRect(x, y, 1, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const MATERIALS: Record<BlockKind, () => THREE.Material> = {
  floor: () => new THREE.MeshStandardMaterial({ map: tileTexture('#5b6b8c', '#38445e', '#7d8db0', 'grid'), roughness: 0.9 }),
  wall: () => new THREE.MeshStandardMaterial({ map: tileTexture('#2f8f9d', '#1c5b66', '#4fb3c0', 'brick'), roughness: 0.85 }),
  platform: () => new THREE.MeshStandardMaterial({ map: tileTexture('#f2b233', '#3a2c12', '#ffd36b', 'hazard'), roughness: 0.7 }),
  block: () => new THREE.MeshStandardMaterial({ map: tileTexture('#c9cfd8', '#7c8594', '#eef2f7', 'panel'), roughness: 0.6, metalness: 0.2 }),
};

/** A box whose UVs come from world position, so tiles line up across neighbouring blocks. */
function blockMesh(block: Block, material: THREE.Material): THREE.Mesh {
  const w = block.max.x - block.min.x, h = block.max.y - block.min.y, d = block.max.z - block.min.z;
  const cx = (block.min.x + block.max.x) / 2, cy = (block.min.y + block.max.y) / 2, cz = (block.min.z + block.max.z) / 2;
  const geo = new THREE.BoxGeometry(w, h, d);
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  // BoxGeometry faces, 4 vertices each: +x, -x, +y, -y, +z, -z
  for (let i = 0; i < pos.count; i++) {
    const face = Math.floor(i / 4);
    const x = pos.getX(i) + cx, y = pos.getY(i) + cy, z = pos.getZ(i) + cz;
    if (face < 2) uv.setXY(i, z, y);
    else if (face < 4) uv.setXY(i, x, z);
    else uv.setXY(i, x, y);
  }
  uv.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, cy, cz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function skyDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(400, 32, 16);
  const top = new THREE.Color('#2a6fdb'), horizon = new THREE.Color('#9fd8ff'), below = new THREE.Color('#10183a');
  const colors: number[] = [];
  const p = geo.getAttribute('position');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / 400;
    if (t >= 0) c.copy(horizon).lerp(top, Math.pow(t, 0.6));
    else c.copy(horizon).lerp(below, Math.min(1, -t * 4));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false });
  return new THREE.Mesh(geo, mat);
}

/** Builds the static world. Returns a function that keeps the sun's shadow box around the player. */
export function buildWorld(scene: THREE.Scene, level: Level): (focus: THREE.Vector3) => void {
  scene.add(skyDome());
  scene.fog = new THREE.Fog('#9fd8ff', 45, 140);

  const hemi = new THREE.HemisphereLight('#cfe8ff', '#3a3550', 1.1);
  hemi.layers.enableAll();
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff4dc', 2.2);
  const SUN_OFFSET = new THREE.Vector3(18, 30, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 100;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.layers.enableAll();
  scene.add(sun, sun.target);

  const mats = Object.fromEntries(Object.entries(MATERIALS).map(([k, make]) => [k, make()])) as Record<BlockKind, THREE.Material>;
  for (const block of level.blocks) scene.add(blockMesh(block, mats[block.kind]));

  // Snap to whole metres so the shadows don't shimmer as you move.
  return (focus) => {
    const fx = Math.round(focus.x), fz = Math.round(focus.z);
    sun.target.position.set(fx, 0, fz);
    sun.position.set(fx + SUN_OFFSET.x, SUN_OFFSET.y, fz + SUN_OFFSET.z);
  };
}

/** Shutter doors: striped steel that rolls up into the lintel. */
export class DoorMeshes {
  private readonly meshes: THREE.Mesh[] = [];

  constructor(scene: THREE.Scene, doors: readonly DoorSpec[]) {
    const tex = shutterTexture();
    for (const d of doors) {
      const { min, max } = d.box;
      const w = max.x - min.x, h = max.y - min.y, depth = max.z - min.z;
      const t = tex.clone();
      t.needsUpdate = true;
      t.repeat.set(Math.max(w, depth) / 2, h / 2);
      const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.6 });
      const geo = new THREE.BoxGeometry(w, h, depth);
      geo.translate(0, h / 2, 0); // origin on the bottom face, so scaling shrinks it upward from there
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      this.meshes.push(mesh);
    }
  }

  sync(doors: readonly { spec: DoorSpec; open: number }[]): void {
    doors.forEach((d, i) => {
      const m = this.meshes[i];
      const { min, max } = d.spec.box;
      const h = max.y - min.y;
      const left = 1 - d.open;
      m.visible = left > 0.001;
      // Shrinks toward the lintel: its bottom edge rises.
      m.scale.y = Math.max(0.001, left);
      m.position.set((min.x + max.x) / 2, max.y - h * left, (min.z + max.z) / 2);
    });
  }
}

function shutterTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d')!;
  g.fillStyle = '#9aa3ad';
  g.fillRect(0, 0, 16, 16);
  for (let y = 0; y < 16; y += 4) {
    g.fillStyle = '#d6dde5';
    g.fillRect(0, y, 16, 1);
    g.fillStyle = '#5a636e';
    g.fillRect(0, y + 3, 16, 1);
  }
  g.fillStyle = '#ffd23f';
  g.fillRect(7, 0, 2, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The stage's goal: a spinning gold crystal in a column of light. */
export class GoalMesh {
  private readonly root = new THREE.Group();
  private readonly crystal: THREE.Mesh;

  constructor(scene: THREE.Scene, at: { x: number; y: number; z: number }) {
    this.crystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#a06800', flatShading: true, metalness: 0.3, roughness: 0.3 }),
    );
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 0.9, 12, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    beam.position.y = 4.8;
    const light = new THREE.PointLight('#ffd23f', 8, 10);
    this.crystal.castShadow = true;
    this.root.add(this.crystal, beam, light);
    this.root.position.set(at.x, at.y, at.z);
    scene.add(this.root);
  }

  update(time: number): void {
    this.crystal.rotation.y = time * 1.5;
    this.crystal.position.y = Math.sin(time * 2) * 0.15;
  }
}
