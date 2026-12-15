// Turns level data into lit, textured meshes, plus sky, sun and water, in the stage's colours.
// Everything goes under one root object, so a stage can be taken down for the next (disposeTree).
import * as THREE from 'three';
import { type Block, type BlockKind, DEFAULT_THEME, type DoorSpec, type Level, type Theme } from '../game/level';
import { animateWalls, barricadeDetail, barricadeMaterial, gripDetail, gripMaterial, hexWall, resetWalls } from './walls';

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

/**
 * The world's edge (Mission 7): everything south of this plane is cut away. Its constant is where the
 * collapse has got to (main moves it each frame); it's far off on stages without one.
 */
export const COLLAPSE_PLANE = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6);

/** CLIP's walls: a faint mint volume under their honeycomb (src/render/walls.ts), flickering (main calls glitchFlicker each frame). */
let glitchMat: THREE.MeshStandardMaterial | null = null;
export function glitchFlicker(time: number): void {
  animateWalls(time);
  if (!glitchMat) return;
  glitchMat.opacity = 0.1 + Math.sin(time * 23) * 0.03 + (Math.random() < 0.04 ? 0.12 : 0);
  glitchMat.emissiveIntensity = 0.8 + Math.random() * 0.6;
  if (glitchMat.map) glitchMat.map.offset.y = Math.floor(time * 10) % 5 === 0 ? Math.random() : glitchMat.map.offset.y;
}

/** The water: its material (main makes it fainter with your eyes under it, where the fog does the work). */
const WATER_OPACITY = 0.4;
let waterMat: THREE.MeshStandardMaterial | null = null;
export function waterSeenFrom(under: boolean): void {
  if (waterMat) waterMat.opacity = under ? 0.16 : WATER_OPACITY;
}

type Rect = [number, number, number, number]; // a0, a1, b0, b1

/** What's left of a rectangle with another cut out of it (up to four pieces). */
function cut(r: Rect, c: Rect): Rect[] {
  const [a0, a1, b0, b1] = r;
  if (c[0] >= a1 || c[1] <= a0 || c[2] >= b1 || c[3] <= b0) return [r];
  const out: Rect[] = [];
  const ca0 = Math.max(a0, c[0]), ca1 = Math.min(a1, c[1]);
  if (c[0] > a0) out.push([a0, c[0], b0, b1]);
  if (c[1] < a1) out.push([c[1], a1, b0, b1]);
  if (c[2] > b0) out.push([ca0, ca1, b0, c[2]]);
  if (c[3] < b1) out.push([ca0, ca1, c[3], b1]);
  return out.filter((q) => q[1] - q[0] > 1e-4 && q[3] - q[2] > 1e-4);
}

/**
 * The outside of all the water: every face of every volume, less the parts with more water or solid rock
 * just past them. Rock that can go (a cull group, a barricade) and CLIP's see-through walls don't count.
 */
export function waterSkin(water: readonly { min: Vec3Like; max: Vec3Like }[], blocks: readonly Block[]): THREE.BufferGeometry {
  const solid = blocks.filter((b) => !b.group && !b.glitch && !b.breakable);
  const all = [...water, ...solid];
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [];
  const AX = ['x', 'y', 'z'] as const;
  for (const w of water) {
    for (let axis = 0; axis < 3; axis++) {
      const k = AX[axis], a = AX[(axis + 1) % 3], b = AX[(axis + 2) % 3];
      for (const sgn of [-1, 1]) {
        const p = sgn > 0 ? w.max[k] : w.min[k];
        let rects: Rect[] = [[w.min[a], w.max[a], w.min[b], w.max[b]]];
        for (const o of all) {
          if (o === w) continue;
          // Is it just past this face?
          const past = sgn > 0 ? o.min[k] <= p + 1e-4 && o.max[k] >= p + 0.01 : o.max[k] >= p - 1e-4 && o.min[k] <= p - 0.01;
          if (!past) continue;
          const c: Rect = [o.min[a], o.max[a], o.min[b], o.max[b]];
          rects = rects.flatMap((r) => cut(r, c));
          if (!rects.length) break;
        }
        for (const [a0, a1, b0, b1] of rects) {
          const corner = (av: number, bv: number) => {
            const v = { x: 0, y: 0, z: 0 };
            v[k] = p;
            v[a] = av;
            v[b] = bv;
            pos.push(v.x, v.y, v.z);
            nrm.push(axis === 0 ? sgn : 0, axis === 1 ? sgn : 0, axis === 2 ? sgn : 0);
            uv.push(av, bv);
          };
          // Two triangles, wound to face outward
          const quad: [number, number][] = sgn > 0 ? [[a0, b0], [a1, b0], [a1, b1], [a0, b0], [a1, b1], [a0, b1]] : [[a0, b0], [a1, b1], [a1, b0], [a0, b0], [a0, b1], [a1, b1]];
          for (const [av, bv] of quad) corner(av, bv);
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  return geo;
}

type Vec3Like = { x: number; y: number; z: number };

/** A colour made darker (k < 0) or lighter (k > 0), for tile lines and highlights. */
function shade(css: string, k: number): string {
  const c = new THREE.Color(css);
  return `#${(k < 0 ? c.lerp(new THREE.Color('#000000'), -k) : c.lerp(new THREE.Color('#ffffff'), k)).getHexString()}`;
}

/** The textured materials for a theme's four kinds of block. */
export function materials(t: Theme): Record<BlockKind, THREE.Material> {
  return {
    floor: new THREE.MeshStandardMaterial({ map: tileTexture(t.floor, shade(t.floor, -0.35), shade(t.floor, 0.25), 'grid'), roughness: 0.9 }),
    wall: new THREE.MeshStandardMaterial({ map: tileTexture(t.wall, shade(t.wall, -0.35), shade(t.wall, 0.25), 'brick'), roughness: 0.85 }),
    platform: new THREE.MeshStandardMaterial({ map: tileTexture(t.platform, shade(t.platform, -0.75), shade(t.platform, 0.3), 'hazard'), roughness: 0.7 }),
    block: new THREE.MeshStandardMaterial({ map: tileTexture(t.block, shade(t.block, -0.35), shade(t.block, 0.4), 'panel'), roughness: 0.6, metalness: 0.2 }),
  };
}

/** Frees a stage's GPU memory: every geometry, material and texture under `root`. */
export function disposeTree(root: THREE.Object3D): void {
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
      mat.dispose();
    }
  });
}

/** A screen panel's face: pale, a fine grid, each half metre a square with a lit edge (it tiles every metre). */
function screenTexture(): THREE.CanvasTexture {
  const n = 128;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c9cec8';
  g.fillRect(0, 0, n, n);
  for (const [x, y] of [[0, 0], [n / 2, 0], [0, n / 2], [n / 2, n / 2]]) {
    g.fillStyle = (x + y) % n === 0 ? '#d6dbd4' : '#cfd4cd';
    g.fillRect(x + 2, y + 2, n / 2 - 4, n / 2 - 4);
  }
  g.strokeStyle = '#9aa29a';
  g.lineWidth = 2;
  for (const v of [1, n / 2]) {
    g.beginPath();
    g.moveTo(v, 0);
    g.lineTo(v, n);
    g.moveTo(0, v);
    g.lineTo(n, v);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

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

export function skyDome(t: Theme): THREE.Mesh {
  const geo = new THREE.SphereGeometry(400, 32, 16);
  const top = new THREE.Color(t.skyTop), horizon = new THREE.Color(t.skyHorizon), below = new THREE.Color('#10183a');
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
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'sky';
  mesh.userData.base = colors;
  mesh.userData.mist = 0;
  return mesh;
}

/** Washes the sky out towards `colour` (FOG's whiteout: the mist closes in overhead too). `k`: 0 clear .. 1 gone. */
export function mistSky(sky: THREE.Mesh, k: number, colour: THREE.Color): void {
  if (Math.abs(sky.userData.mist - k) < 0.002) return;
  sky.userData.mist = k;
  const base = sky.userData.base as number[];
  const attr = sky.geometry.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < attr.count; i++) {
    attr.setXYZ(i, base[i * 3] + (colour.r - base[i * 3]) * k, base[i * 3 + 1] + (colour.g - base[i * 3 + 1]) * k, base[i * 3 + 2] + (colour.b - base[i * 3 + 2]) * k);
  }
  attr.needsUpdate = true;
}

/**
 * Builds the static world under `root` (fog goes on `scene`). Returns a function that keeps the
 * sun's shadow box around the player.
 */
export function buildWorld(root: THREE.Object3D, scene: THREE.Scene, level: Level): (focus: THREE.Vector3) => void {
  const theme = level.theme ?? DEFAULT_THEME;
  // The sky goes where you go (a long stage would run out past its edge)
  const sky = skyDome(theme);
  root.add(sky);
  scene.fog = new THREE.Fog(theme.fog, theme.fogNear ?? 45, theme.fogFar ?? 140);

  const hemi = new THREE.HemisphereLight('#cfe8ff', '#3a3550', 1.1);
  hemi.layers.enableAll();
  root.add(hemi);

  const sun = new THREE.DirectionalLight('#fff4dc', 2.2);
  const SUN_OFFSET = new THREE.Vector3(18, 30, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -36; sc.right = 36; sc.top = 36; sc.bottom = -36; sc.near = 1; sc.far = 100;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.layers.enableAll();
  root.add(sun, sun.target);

  const mats = materials(theme);
  resetWalls();
  // What the Gravity Boots hold to: violet climbing panels (their holds are added per block, below)
  const grip = gripMaterial();
  glitchMat = new THREE.MeshStandardMaterial({
    color: '#18a080', transparent: true, opacity: 0.1, emissive: '#40ffd0', emissiveIntensity: 0.9, depthWrite: false, side: THREE.DoubleSide,
  });
  // The edge of the world cuts all of it (but not the sky)
  COLLAPSE_PLANE.constant = 1e6;
  if (level.collapse) {
    for (const m of [...Object.values(mats), grip, glitchMat]) {
      m.clippingPlanes = [COLLAPSE_PLANE];
      m.clipShadows = true;
    }
  }
  // The backface: no textures, flat shading, and every edge drawn
  if (theme.untextured) {
    for (const k of Object.keys(mats) as BlockKind[]) {
      const old = mats[k] as THREE.MeshStandardMaterial;
      old.map?.dispose();
      mats[k] = new THREE.MeshStandardMaterial({ color: theme[k], roughness: 1, flatShading: true });
    }
  }
  const edgeMat = new THREE.LineBasicMaterial({ color: '#d8dcff', transparent: true, opacity: 0.4 });
  const clip = level.collapse ? [COLLAPSE_PLANE] : null;
  // The Depth Works (Mission 8): pale gridded screen panels the Viewport Gun takes, and glass
  const screenMat = level.blocks.some((b) => b.screen) ? new THREE.MeshStandardMaterial({ map: screenTexture(), emissive: '#ffffff', emissiveMap: screenTexture(), emissiveIntensity: 0.18, roughness: 0.7 }) : null;
  const glassMat = level.blocks.some((b) => b.glass)
    ? new THREE.MeshStandardMaterial({ color: '#a8e0ff', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.3, depthWrite: false, side: THREE.DoubleSide })
    : null;
  const glassEdge = new THREE.LineBasicMaterial({ color: '#cfefff', transparent: true, opacity: 0.55 });
  for (const block of level.blocks) {
    if (block.unseen) continue;
    const mesh = blockMesh(block, block.glass && glassMat ? glassMat : block.screen && screenMat ? screenMat : block.glitch ? glitchMat : block.grip ? grip : block.breakable ? barricadeMaterial(block, clip) : mats[block.kind]);
    if (block.glass) {
      mesh.castShadow = false;
      mesh.renderOrder = 2;
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), glassEdge));
    }
    if (block.glitch) {
      mesh.castShadow = false;
      mesh.add(hexWall(block, clip));
    } else if (block.grip) mesh.add(gripDetail(block, clip));
    else if (block.breakable) mesh.add(barricadeDetail(block, clip));
    if (theme.untextured && !block.glitch) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), edgeMat));
    mesh.userData.block = block; // CULL's effects find their blocks by this (src/render/story.ts)
    root.add(mesh);
  }

  // Water: one see-through skin over all of it, only where it meets the open (drawn after the solid world).
  // (Each volume used to be its own box: under water you looked through every face where two met, and
  // where one sat on the sea floor or against rock its face flickered against the rock's.)
  waterMat = new THREE.MeshStandardMaterial({
    color: theme.water, transparent: true, opacity: WATER_OPACITY, depthWrite: false, side: THREE.DoubleSide, roughness: 0.15, metalness: 0.1,
  });
  if (level.collapse) waterMat.clippingPlanes = [COLLAPSE_PLANE];
  if (level.water.length) {
    const skin = new THREE.Mesh(waterSkin(level.water, level.blocks), waterMat);
    skin.renderOrder = 1;
    root.add(skin);
  }

  // Snap to whole metres so the shadows don't shimmer as you move.
  return (focus) => {
    const fx = Math.round(focus.x), fz = Math.round(focus.z);
    sky.position.set(focus.x, 0, focus.z);
    sun.target.position.set(fx, 0, fz);
    sun.position.set(fx + SUN_OFFSET.x, SUN_OFFSET.y, fz + SUN_OFFSET.z);
  };
}

/** Shutter doors: striped steel that rolls up into the lintel. */
export class DoorMeshes {
  private readonly meshes: THREE.Mesh[] = [];

  constructor(scene: THREE.Object3D, doors: readonly DoorSpec[]) {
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

  constructor(scene: THREE.Object3D, at: { x: number; y: number; z: number }) {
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
