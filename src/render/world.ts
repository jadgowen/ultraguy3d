// Turns level data into lit, textured meshes, plus sky and sun.
import * as THREE from 'three';
import type { Block, BlockKind, Level } from '../game/level';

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

export function buildWorld(scene: THREE.Scene, level: Level): void {
  scene.add(skyDome());
  scene.fog = new THREE.Fog('#9fd8ff', 45, 140);

  const hemi = new THREE.HemisphereLight('#cfe8ff', '#3a3550', 1.1);
  hemi.layers.enableAll();
  scene.add(hemi);

  const sun = new THREE.DirectionalLight('#fff4dc', 2.2);
  sun.position.set(18, 30, 10);
  sun.target.position.set(0, 0, -15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 100;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.layers.enableAll();
  scene.add(sun, sun.target);

  const mats = Object.fromEntries(Object.entries(MATERIALS).map(([k, make]) => [k, make()])) as Record<BlockKind, THREE.Material>;
  for (const block of level.blocks) scene.add(blockMesh(block, mats[block.kind]));
}
