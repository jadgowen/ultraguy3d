// The three special kinds of wall, each with a look of its own (src/render/world.ts builds them):
//   GRIP (the Gravity Boots hold to it): violet climbing panels, knurled, their seams glowing, studded
//     with climbing holds, a lit strip up every corner.
//   BREAKABLE (a barricade: shoot it down): stacked slabs, cracked, the cracks glowing orange (brighter
//     with every hit it takes), bound with hazard-striped steel bands.
//   GLITCH (CLIP's walls: the Clip Dash goes through): no solid face at all, a honeycomb of hexagons
//     over a faint volume, light rippling up through it, cells flicking to magenta, its edges outlined.
// The detail goes on as children of the block's own mesh, so it hides and shows with it.
import * as THREE from 'three';
import type { Block } from '../game/level';

// --- Textures ---

function pixelTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/** A grip panel, a metre square: a raised plate, knurled, two violet stripes across it, a dark seam round it. */
function gripPanel(glow: boolean): THREE.CanvasTexture {
  return pixelTex(32, (g, s) => {
    g.fillStyle = glow ? '#000000' : '#4e3488';
    g.fillRect(0, 0, s, s);
    if (!glow) {
      g.fillStyle = '#5e42a0';
      g.fillRect(2, 2, s - 4, s - 4);
      // Knurling: a grid of raised dots
      for (let y = 4; y < s - 3; y += 3) for (let x = 4 + ((y / 3) % 2); x < s - 3; x += 3) {
        g.fillStyle = '#7a5cc0';
        g.fillRect(x, y, 1, 1);
        g.fillStyle = '#3e2870';
        g.fillRect(x, y + 1, 1, 1);
      }
    }
    // The stripes (the ones on his boots)
    g.fillStyle = glow ? '#4a2a80' : '#c8a0ff';
    for (const o of [6, 14]) {
      g.beginPath();
      g.moveTo(o, s - 2); g.lineTo(o + 4, s - 2); g.lineTo(o + 4 + 12, 2); g.lineTo(o + 12, 2);
      g.fill();
    }
    // The seam round the panel, and its bolts
    g.fillStyle = glow ? '#b080ff' : '#24154a';
    g.fillRect(0, 0, s, 1);
    g.fillRect(0, 0, 1, s);
    g.fillStyle = glow ? '#000000' : '#d8c8ff';
    for (const [x, y] of [[3, 3], [s - 4, 3], [3, s - 4], [s - 4, s - 4]]) g.fillRect(x, y, 1, 1);
  });
}

/** Cracked slabs, two metres square (four of them, staggered): the cracks in the colour map, and lit in the glow map. */
function slabs(glow: boolean): THREE.CanvasTexture {
  return pixelTex(64, (g, s) => {
    let seed = 7;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    if (!glow) {
      g.fillStyle = '#8c8678';
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 260; i++) {
        g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.1)';
        g.fillRect(Math.floor(r() * s), Math.floor(r() * s), 1 + Math.floor(r() * 2), 1);
      }
      // The joints between slabs (the upper row shifted half a slab)
      g.fillStyle = '#4a463e';
      g.fillRect(0, 0, s, 1);
      g.fillRect(0, s / 2, s, 1);
      g.fillRect(0, 0, 1, s / 2);
      g.fillRect(s / 2, 0, 1, s / 2);
      g.fillRect(s / 4, s / 2, 1, s / 2);
      g.fillRect((s * 3) / 4, s / 2, 1, s / 2);
      g.fillStyle = '#aaa496';
      g.fillRect(0, 1, s, 1);
      g.fillRect(0, s / 2 + 1, s, 1);
    } else {
      g.fillStyle = '#000000';
      g.fillRect(0, 0, s, s);
    }
    // The cracks: jagged runs from a corner or an edge, branching
    seed = 31;
    const crack = (x: number, y: number, dx: number, dy: number, n: number) => {
      for (let i = 0; i < n; i++) {
        g.fillStyle = glow ? (i % 3 ? '#ff6a10' : '#ffc040') : '#1e1a14';
        g.fillRect(Math.floor(x) & (s - 1), Math.floor(y) & (s - 1), glow ? 1 : 2, glow ? 1 : 2);
        x += dx + (r() - 0.5) * 1.6;
        y += dy + (r() - 0.5) * 1.6;
        if (r() < 0.08) crack(x, y, dy, -dx, Math.floor(n / 3));
      }
    };
    crack(3, 4, 0.9, 0.7, 34);
    crack(60, 30, -0.8, 0.5, 28);
    crack(20, 62, 0.4, -0.9, 22);
    crack(44, 36, 0.7, 0.6, 18);
  });
}

function hazard(): THREE.CanvasTexture {
  return pixelTex(16, (g, s) => {
    g.fillStyle = '#1a1a1a';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#f2b233';
    for (let i = -s; i < s * 2; i += 8) {
      g.beginPath();
      g.moveTo(i, 0); g.lineTo(i + 4, 0); g.lineTo(i + 4 - s, s); g.lineTo(i - s, s);
      g.fill();
    }
  });
}

// --- A box's faces ---

interface Face {
  /** Its middle, in the block's frame (the block's middle is the origin). */
  at: THREE.Vector3;
  /** Across it, up it, and out of it. */
  u: THREE.Vector3;
  v: THREE.Vector3;
  n: THREE.Vector3;
  w: number;
  h: number;
}

function faces(size: THREE.Vector3, which: ('side' | 'top' | 'bottom')[]): Face[] {
  const { x: w, y: h, z: d } = size;
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const out: Face[] = [];
  if (which.includes('side')) {
    out.push(
      { at: V(w / 2, 0, 0), u: V(0, 0, -1), v: V(0, 1, 0), n: V(1, 0, 0), w: d, h },
      { at: V(-w / 2, 0, 0), u: V(0, 0, 1), v: V(0, 1, 0), n: V(-1, 0, 0), w: d, h },
      { at: V(0, 0, d / 2), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1), w, h },
      { at: V(0, 0, -d / 2), u: V(-1, 0, 0), v: V(0, 1, 0), n: V(0, 0, -1), w, h },
    );
  }
  if (which.includes('top')) out.push({ at: V(0, h / 2, 0), u: V(1, 0, 0), v: V(0, 0, -1), n: V(0, 1, 0), w, h: d });
  if (which.includes('bottom')) out.push({ at: V(0, -h / 2, 0), u: V(1, 0, 0), v: V(0, 0, 1), n: V(0, -1, 0), w, h: d });
  return out;
}

function sizeOf(b: Block): THREE.Vector3 {
  return new THREE.Vector3(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
}

const mid = (b: Block) => new THREE.Vector3((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);

// --- What's on the stage now (for animating) ---

interface HexSet {
  rings: THREE.InstancedMesh;
  fills: THREE.InstancedMesh;
  /** Each cell's place in the world (x, y, z), and how long it's still glitched for. */
  at: Float32Array;
  glitch: Float32Array;
}
interface Barricade {
  block: Block;
  mat: THREE.MeshStandardMaterial;
  hurt: number;
}
let hexSets: HexSet[] = [];
let barricades: Barricade[] = [];
let lastTime = 0;

/** A new stage: forget the last one's walls. */
export function resetWalls(): void {
  hexSets = [];
  barricades = [];
}

// --- Grip ---

/** The grip walls' material (one for the stage): panels, their seams and stripes glowing faintly. */
export function gripMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: gripPanel(false), emissive: '#ffffff', emissiveMap: gripPanel(true), emissiveIntensity: 0.55, roughness: 0.55, metalness: 0.2,
  });
}

const HOLD_COLOURS = ['#c8a0ff', '#ff6ad8', '#8a5aff', '#e0d0ff', '#ffb040'].map((c) => new THREE.Color(c));

/** Climbing holds over a grip block's sides and underside, and a lit strip up each corner. */
export function gripDetail(block: Block, clip: THREE.Plane[] | null): THREE.Object3D {
  const g = new THREE.Group();
  const size = sizeOf(block);
  const holdGeo = new THREE.IcosahedronGeometry(0.11, 0);
  holdGeo.scale(1, 0.75, 0.45);
  holdGeo.translate(0, 0, 0.03);
  const holdMat = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.5, emissive: '#2a0a50', emissiveIntensity: 0.6 });
  const corner = new THREE.MeshStandardMaterial({ color: '#c8a0ff', emissive: '#a070ff', emissiveIntensity: 1.6 });
  if (clip) for (const m of [holdMat, corner]) { m.clippingPlanes = clip; m.clipShadows = true; }
  // Where the holds go: a jittered grid on every side, and under it (to hang from)
  let seed = Math.floor(Math.abs(block.min.x * 73 + block.min.z * 31 + block.min.y * 7)) + 1;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const places: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), turn = new THREE.Quaternion(), p = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const STEP = 0.75;
  for (const f of faces(size, ['side', 'bottom'])) {
    const nu = Math.floor(f.w / STEP), nv = Math.floor(f.h / STEP);
    if (nu < 1 || nv < 1) continue;
    q.setFromRotationMatrix(m.makeBasis(f.u, f.v, f.n));
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      if (r() < 0.2) continue;
      const a = -f.w / 2 + (i + 0.5 + (r() - 0.5) * 0.6) * (f.w / nu);
      const b = -f.h / 2 + (j + 0.5 + (r() - 0.5) * 0.6) * (f.h / nv);
      p.copy(f.at).addScaledVector(f.u, a).addScaledVector(f.v, b);
      // (none under the ground it stands in)
      if (p.y + (block.min.y + block.max.y) / 2 < 0.25 && f.n.y === 0 && block.min.y < 0) continue;
      turn.setFromAxisAngle(f.n, r() * Math.PI * 2).multiply(q);
      places.push(new THREE.Matrix4().compose(p.clone(), turn.clone(), one.clone().multiplyScalar(0.8 + r() * 0.6)));
    }
  }
  if (places.length) {
    const holds = new THREE.InstancedMesh(holdGeo, holdMat, places.length);
    places.forEach((pm, i) => {
      holds.setMatrixAt(i, pm);
      holds.setColorAt(i, HOLD_COLOURS[Math.floor(r() * HOLD_COLOURS.length)]);
    });
    holds.castShadow = false;
    holds.receiveShadow = true;
    g.add(holds);
  }
  // The corners: a lit strip up each
  const strip = new THREE.BoxGeometry(0.07, size.y, 0.07);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = new THREE.Mesh(strip, corner);
    c.position.set(sx * (size.x / 2 + 0.005), 0, sz * (size.z / 2 + 0.005));
    g.add(c);
  }
  return g;
}

// --- Breakable ---

let slabMaps: { map: THREE.Texture; glow: THREE.Texture } | null = null;

/** A barricade's own material (its cracks glow brighter as it's hurt). */
export function barricadeMaterial(block: Block, clip: THREE.Plane[] | null): THREE.MeshStandardMaterial {
  if (!slabMaps) slabMaps = { map: slabs(false), glow: slabs(true) };
  // (each stage's are freed with it: make them again for the next)
  const map = slabMaps.map.clone(), glow = slabMaps.glow.clone();
  for (const t of [map, glow]) {
    t.repeat.set(0.5, 0.5);
    t.needsUpdate = true;
  }
  const mat = new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: glow, emissiveIntensity: 0.4, roughness: 0.9 });
  if (clip) { mat.clippingPlanes = clip; mat.clipShadows = true; }
  barricades.push({ block, mat, hurt: 0 });
  return mat;
}

/** Hazard-striped steel bands round a barricade, bolted. */
export function barricadeDetail(block: Block, clip: THREE.Plane[] | null): THREE.Object3D {
  const g = new THREE.Group();
  const size = sizeOf(block);
  const tex = hazard();
  const band = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, metalness: 0.5 });
  const bolt = new THREE.MeshStandardMaterial({ color: '#c8ccd2', metalness: 0.8, roughness: 0.3 });
  if (clip) for (const m of [band, bolt]) { m.clippingPlanes = clip; m.clipShadows = true; }
  const H = 0.2, OUT = 0.05;
  const heights = size.y > 1.4 ? [-size.y / 2 + 0.45, size.y / 2 - 0.45] : [0];
  for (const y of heights) {
    const geo = new THREE.BoxGeometry(size.x + OUT * 2, H, size.z + OUT * 2);
    // Stripes about three a metre, whatever the face's length
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) {
      const face = Math.floor(i / 4);
      const len = face < 2 ? size.z : size.x;
      uv.setXY(i, uv.getX(i) * len * 2, uv.getY(i) * (face === 2 || face === 3 ? len * 2 : 0.4));
    }
    const mesh = new THREE.Mesh(geo, band);
    mesh.position.y = y;
    mesh.castShadow = true;
    g.add(mesh);
    // Bolts along it, both long sides
    const long = size.x >= size.z ? 'x' : 'z';
    const L = long === 'x' ? size.x : size.z;
    const n = Math.max(2, Math.floor(L / 0.8));
    const boltGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8);
    boltGeo.rotateX(Math.PI / 2);
    const bolts = new THREE.InstancedMesh(boltGeo, bolt, n * 2);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const a = -L / 2 + (i + 0.5) * (L / n);
      if (long === 'x') m.makeTranslation(a, y, s * (size.z / 2 + OUT + 0.012));
      else m.makeRotationY(Math.PI / 2).setPosition(s * (size.x / 2 + OUT + 0.012), y, a);
      bolts.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), m);
    }
    g.add(bolts);
  }
  return g;
}

/** A barricade took a hit here: its cracks flare, and stay brighter. */
export function chipWall(at: { x: number; y: number; z: number }): void {
  const e = 0.3;
  for (const b of barricades) {
    const k = b.block;
    if (at.x > k.min.x - e && at.x < k.max.x + e && at.y > k.min.y - e && at.y < k.max.y + e && at.z > k.min.z - e && at.z < k.max.z + e) {
      b.hurt = Math.min(1, b.hurt + 0.16);
      b.mat.userData.flash = 1;
    }
  }
}

// --- Glitch ---

const MINT_DIM = new THREE.Color('#0c6a58');
const MINT = new THREE.Color('#8affe8');
const MAGENTA = new THREE.Color('#ff40c0');

/** CLIP's wall as a honeycomb: hexagon cells over every side and its top, its edges outlined. */
export function hexWall(block: Block, clip: THREE.Plane[] | null): THREE.Object3D {
  const g = new THREE.Group();
  const size = sizeOf(block);
  const centre = mid(block);
  const R = 0.3; // a cell's radius (flat-topped): 1.5R apart across, √3R up
  const across = 1.5 * R, up = Math.sqrt(3) * R;
  const places: THREE.Matrix4[] = [];
  const at: number[] = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  for (const f of faces(size, ['side', 'top'])) {
    const cols = Math.floor((f.w - 2 * R) / across) + 1;
    const rows = Math.floor((f.h - up) / up) + 1;
    if (f.w < 2 * R || f.h < up) continue;
    q.setFromRotationMatrix(m.makeBasis(f.u, f.v, f.n));
    const u0 = -((cols - 1) * across) / 2, v0 = -((rows - 1) * up) / 2;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows + 1; j++) {
      const a = u0 + i * across;
      const b = v0 + j * up - (i % 2 ? up / 2 : 0);
      if (b < -f.h / 2 + up / 2 - 1e-3 || b > f.h / 2 - up / 2 + 1e-3) continue;
      p.copy(f.at).addScaledVector(f.u, a).addScaledVector(f.v, b).addScaledVector(f.n, 0.01);
      places.push(new THREE.Matrix4().compose(p.clone(), q.clone(), one));
      at.push(p.x + centre.x, p.y + centre.y, p.z + centre.z);
    }
  }
  // Only the sides turned to you (the far ones, seen through, made it a muddle)
  const ringMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, toneMapped: false });
  const fillMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, toneMapped: false });
  const edgeMat = new THREE.LineBasicMaterial({ color: '#8affe8', transparent: true, opacity: 0.9, toneMapped: false });
  if (clip) for (const mm of [ringMat, fillMat, edgeMat]) mm.clippingPlanes = clip;
  if (places.length) {
    const rings = new THREE.InstancedMesh(new THREE.RingGeometry(R * 0.8, R * 0.94, 6, 1), ringMat, places.length);
    const fills = new THREE.InstancedMesh(new THREE.CircleGeometry(R * 0.78, 6), fillMat, places.length);
    places.forEach((pm, i) => {
      rings.setMatrixAt(i, pm);
      fills.setMatrixAt(i, pm);
      rings.setColorAt(i, MINT);
      fills.setColorAt(i, MINT_DIM);
    });
    for (const im of [rings, fills]) {
      im.castShadow = im.receiveShadow = false;
      im.renderOrder = 2;
      im.frustumCulled = false; // (its box is the hexes' at first: fine, but they're small and many)
    }
    g.add(fills, rings);
    hexSets.push({ rings, fills, at: new Float32Array(at), glitch: new Float32Array(places.length) });
  }
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x + 0.02, size.y + 0.02, size.z + 0.02)), edgeMat);
  g.add(edges);
  return g;
}

// --- Each frame ---

const tmp = new THREE.Color();

/** Ripples the honeycombs, glitches cells now and then, and breathes the barricades' cracks. */
export function animateWalls(time: number): void {
  const dt = Math.min(0.1, Math.max(0, time - lastTime));
  lastTime = time;
  for (const s of hexSets) {
    if (!s.rings.parent?.parent?.visible) continue; // (hidden with its block: no need)
    const n = s.glitch.length;
    // A few cells glitch at a time
    if (Math.random() < 0.6) s.glitch[Math.floor(Math.random() * n)] = 0.08 + Math.random() * 0.25;
    for (let i = 0; i < n; i++) {
      const x = s.at[i * 3], y = s.at[i * 3 + 1], z = s.at[i * 3 + 2];
      // A band of light running up through it, and a slower shimmer across
      const wave = Math.max(0, Math.sin(time * 2.6 - y * 1.4 - (x + z) * 0.25));
      const shimmer = 0.5 + 0.5 * Math.sin(time * 1.3 + x * 2.1 + z * 1.7 + y * 0.9);
      const k = 0.35 + wave * wave * 0.65 + shimmer * 0.15;
      if (s.glitch[i] > 0) {
        s.glitch[i] -= dt;
        s.rings.setColorAt(i, MAGENTA);
        s.fills.setColorAt(i, tmp.copy(MAGENTA).multiplyScalar(0.7));
      } else {
        s.rings.setColorAt(i, tmp.copy(MINT_DIM).lerp(MINT, Math.min(1, k)));
        s.fills.setColorAt(i, tmp.copy(MINT_DIM).multiplyScalar(0.4 + wave * 0.9));
      }
    }
    s.rings.instanceColor!.needsUpdate = true;
    s.fills.instanceColor!.needsUpdate = true;
  }
  for (const b of barricades) {
    const flash = (b.mat.userData.flash as number | undefined) ?? 0;
    b.mat.userData.flash = Math.max(0, flash - dt * 4);
    const breathe = 0.5 + 0.5 * Math.sin(time * (2 + b.hurt * 6));
    b.mat.emissiveIntensity = 0.3 + b.hurt * 1.3 + breathe * (0.15 + b.hurt * 0.6) + flash * 2;
  }
}
