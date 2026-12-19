// The beach (Mission 3, SURFACE TENSION, where the Hauler's set down): props the map places, like Downtown's
// (src/render/downtown.ts). Front +Z, turned by the thing's yaw; they stand at the cell's top.
//  - palm: a leaning, ringed trunk, a crown of drooping fronds, coconuts; it sways.
//  - umbrella: a striped beach umbrella over a towel, a bucket and spade.
//  - crabs: two little red crabs scuttling sideways about the cell, now and then stopping.
//  - foam:WIDTH: the surf along the shoreline (the cell's north edge, -Z), WIDTH metres of it, washing in and out.
//  - boulders: a few rounded rocks, piled.
//  - driftwood: a bleached log and a branch.
//  - spit: the sand going on behind the beach (+Z, past the rocks at its back), wide, out to the sea: dunes,
//    grass, palms on it (the Hauler's parked on it: the 'hauler-parked' prop, src/render/story.ts).
//  - surround:WIDTH:SHORE:END: what's round the Hauler's beach (placed at the map's corner, x 0 z 0; the beach
//    WIDTH metres across, its shore at z SHORE, its shallows ending at z END): the sand going on past the rock
//    banks behind and to the sides (dunes, grass, palms), and the sea out to the horizon in front.
// One with `userData.update(t, dt)` moves (the story meshes run it each frame).
import * as THREE from 'three';
import { WATER_OPACITY, naturalTexture } from './world';

const mats = new Map<string, THREE.MeshStandardMaterial>();
const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => {
  const key = color + JSON.stringify(extra);
  let m = mats.get(key);
  if (!m) mats.set(key, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra })));
  return m;
};

function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const hashOf = (x: number, z: number) => {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

const TRUNK = '#8a6a4a', FROND = '#3a9a4a', FROND_DARK = '#2a7a3a';

/** A frond along +Z, `len` long: wide at the stem, tapering, folded in a V down its middle, drooping. */
function frondGeo(len: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(2, 1, 4, 8);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const w = pos.getX(i), a = pos.getY(i) + 0.5;
    const half = 0.5 * (1 - a * 0.75) * Math.sin(Math.PI * Math.min(1, a * 1.6 + 0.25));
    pos.setXYZ(i, w * half, a * 0.9 - a * a * 2.1 - Math.abs(w) * 0.22, a * len);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A palm: its trunk in rings, leaning, and a crown of fronds that droop; `update` sways it. */
export function palm(h: number, height = 6): THREE.Group {
  const root = new THREE.Group();
  const sway = new THREE.Group();
  root.add(sway);
  const lean = 0.18 + h * 0.2;
  const rings = 9;
  let x = 0, y = 0;
  for (let i = 0; i < rings; i++) {
    const seg = height / rings;
    const r = 0.22 - i * 0.012;
    const ring = add(sway, new THREE.CylinderGeometry(r, r + 0.04, seg * 1.02, 7), mat(i % 2 ? TRUNK : '#7a5a3c', { flatShading: true }), x, y + seg / 2, 0);
    ring.rotation.z = -lean * (i / rings);
    x += Math.sin(lean * (i / rings)) * seg;
    y += Math.cos(lean * (i / rings)) * seg;
  }
  const crown = new THREE.Group();
  crown.position.set(x, y, 0);
  sway.add(crown);
  for (let i = 0; i < 9; i++) {
    const frond = new THREE.Group();
    frond.rotation.y = (i / 9) * Math.PI * 2 + h;
    crown.add(frond);
    add(frond, frondGeo(2.4 + ((h * 7 + i) % 1) * 0.6), mat(i % 2 ? FROND_DARK : FROND, { side: THREE.DoubleSide, flatShading: true }));
    frond.rotation.x = -0.15 + (i % 3) * 0.12;
  }
  for (let i = 0; i < 3; i++) add(crown, new THREE.SphereGeometry(0.14, 8, 6), mat('#5a3a20'), Math.cos(i * 2.1) * 0.2, -0.15, Math.sin(i * 2.1) * 0.2);
  root.rotation.y = h * Math.PI * 2;
  root.userData.update = (t: number) => {
    sway.rotation.z = Math.sin(t * 0.8 + h * 9) * 0.025;
    crown.rotation.x = Math.sin(t * 1.3 + h * 5) * 0.06;
  };
  return root;
}

function umbrella(): THREE.Group {
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.rotation.z = 0.18;
  root.add(tilt);
  add(tilt, new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), mat('#e8e4dc'), 0, 1.2, 0);
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 8;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 12; i++) {
    g.fillStyle = i % 2 ? '#ffffff' : '#2a8ac8';
    g.fillRect((i * 128) / 12, 0, 128 / 12, 8);
  }
  const stripes = new THREE.CanvasTexture(c);
  stripes.colorSpace = THREE.SRGBColorSpace;
  add(tilt, new THREE.ConeGeometry(1.4, 0.5, 12, 1, true), new THREE.MeshStandardMaterial({ map: stripes, side: THREE.DoubleSide, roughness: 0.8 }), 0, 2.35, 0);
  // A towel under it, a bucket and spade
  const towel = add(root, new THREE.BoxGeometry(0.9, 0.02, 1.8), mat('#ff6a5a', { roughness: 1 }), 0.6, 0.01, 0.4);
  towel.rotation.y = 0.2;
  add(root, new THREE.BoxGeometry(0.85, 0.021, 0.12), mat('#ffd23f', { roughness: 1 }), 0.62, 0.012, -0.15).rotation.y = 0.2;
  add(root, new THREE.CylinderGeometry(0.16, 0.12, 0.25, 10), mat('#ffd23f'), -0.7, 0.125, 0.6);
  const spade = add(root, new THREE.BoxGeometry(0.04, 0.5, 0.04), mat('#d83a3a'), -0.45, 0.22, 0.75);
  spade.rotation.z = 0.5;
  return root;
}

function crab(): { root: THREE.Group; legs: THREE.Mesh[] } {
  const root = new THREE.Group();
  const red = mat('#e04a2a', { roughness: 0.5 });
  add(root, new THREE.SphereGeometry(0.16, 10, 6).scale(1.3, 0.55, 1), red, 0, 0.12, 0);
  for (const s of [-1, 1]) {
    add(root, new THREE.SphereGeometry(0.03, 6, 4), mat('#111'), s * 0.06, 0.22, 0.12);
    const claw = add(root, new THREE.SphereGeometry(0.07, 6, 4).scale(1.3, 0.8, 1), red, s * 0.24, 0.12, 0.12);
    claw.rotation.y = s * 0.4;
  }
  const legs: THREE.Mesh[] = [];
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const leg = add(root, new THREE.BoxGeometry(0.16, 0.02, 0.02), red, s * 0.24, 0.06, -0.08 + i * 0.08);
      leg.rotation.z = s * -0.5;
      legs.push(leg);
    }
  return { root, legs };
}

function crabs(h: number): THREE.Group {
  const root = new THREE.Group();
  const two = [crab(), crab()];
  for (const c of two) root.add(c.root);
  root.userData.update = (t: number) => {
    two.forEach((c, i) => {
      // Sideways, back and forth, stopping now and then
      const p = t * 0.6 + h * 10 + i * 3.3;
      const go = Math.sin(p * 0.7) > -0.3;
      const x = Math.sin(p) * 1.6;
      c.root.position.set(x, 0, -0.4 + i * 0.9);
      c.root.rotation.y = i * 0.7;
      for (const [k, leg] of c.legs.entries()) leg.rotation.x = go ? Math.sin(t * 22 + k) * 0.5 : 0;
    });
  };
  return root;
}

function foam(width: number): THREE.Group {
  const root = new THREE.Group();
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 16;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 16);
  for (let x = 0; x < 128; x++) {
    const edge = 6 + Math.round(Math.sin(x * 0.3) * 2 + Math.sin(x * 0.11) * 2);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.fillRect(x, edge, 1, 3);
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.fillRect(x, edge + 3, 1, 16 - edge - 3);
    if (x % 5 === 0) g.fillRect(x, edge - 2, 1, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(width / 4, 1);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(width, 1.4), m);
  strip.rotation.x = -Math.PI / 2;
  root.add(strip);
  // Washing in and out over the shoreline (the cell's north edge)
  root.userData.update = (t: number) => {
    const k = Math.sin(t * 0.9);
    strip.position.set(0, 0.02, -1 - 0.35 + k * 0.45);
    tex.offset.x = t * 0.02;
    m.opacity = 0.75 + 0.25 * k;
  };
  return root;
}

function boulders(h: number): THREE.Group {
  const root = new THREE.Group();
  const rock = mat('#6a7a80', { flatShading: true, roughness: 0.9 });
  const n = 3 + Math.floor(h * 3);
  for (let i = 0; i < n; i++) {
    const r = 0.35 + ((h * 13 + i * 0.37) % 1) * 0.45;
    const b = add(root, new THREE.DodecahedronGeometry(r, 0), rock, Math.cos(i * 2.4) * 0.7, r * 0.6, Math.sin(i * 2.4) * 0.6);
    b.rotation.set(i, i * 2, 0);
    b.scale.y = 0.7;
  }
  return root;
}

function driftwood(): THREE.Group {
  const root = new THREE.Group();
  const wood = mat('#c8b89a', { roughness: 1, flatShading: true });
  const log = add(root, new THREE.CylinderGeometry(0.16, 0.2, 2.4, 7).rotateZ(Math.PI / 2), wood, 0, 0.16, 0);
  log.rotation.y = 0.4;
  const branch = add(root, new THREE.CylinderGeometry(0.05, 0.08, 1.0, 5).rotateZ(Math.PI / 2), wood, 0.5, 0.2, 0.45);
  branch.rotation.y = -0.6;
  return root;
}

/** The sand going on behind the beach: wide, dunes, grass, palms, out to the water. */
function spit(): THREE.Group {
  const root = new THREE.Group();
  const sandTex = naturalTexture('sand', '#d8c088').clone();
  sandTex.needsUpdate = true;
  sandTex.repeat.set(40, 20);
  const sand = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.95 });
  const W = 120, D = 70;
  const ground = add(root, new THREE.PlaneGeometry(W, D), sand, 0, 0.0, 1 + D / 2);
  ground.rotation.x = -Math.PI / 2;
  ground.castShadow = false;
  // Dunes: low rounded humps, grass on them
  const grass = mat('#7aa84a', { side: THREE.DoubleSide, flatShading: true });
  for (let i = 0; i < 9; i++) {
    const x = -50 + i * 12 + ((i * 37) % 7), z = 34 + ((i * 53) % 14);
    const dune = add(root, new THREE.SphereGeometry(5 + (i % 3) * 2, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), sand, x, -0.5, z);
    dune.scale.set(1.4, 0.35, 1);
    for (let k = 0; k < 6; k++) {
      const tuft = add(root, new THREE.ConeGeometry(0.25, 0.9, 4, 1, true), grass, x + Math.cos(k * 1.7) * 3, 1.6 - (k % 3) * 0.4, z + Math.sin(k * 1.7) * 2);
      tuft.rotation.z = (k % 2 ? 1 : -1) * 0.2;
    }
  }
  // Palms along it, off to the sides (the middle is where the Hauler is)
  for (const [x, z, s] of [[-14, 6, 6.5], [-19, 14, 7.5], [-26, 9, 6], [15, 5, 7], [21, 13, 6.5], [28, 7, 8], [-9, 26, 7], [12, 28, 6]] as const) {
    const p = palm(hashOf(x, z), s);
    p.position.set(x, 0, z);
    root.add(p);
    const upd = p.userData.update as (t: number) => void;
    const prev = root.userData.update as ((t: number, dt: number) => void) | undefined;
    root.userData.update = (t: number, dt: number) => {
      prev?.(t, dt);
      upd(t);
    };
  }
  for (const [x, z] of [[-8, 4], [9, 9], [-20, 22], [24, 20]] as const) {
    const b = boulders(hashOf(x, z));
    b.position.set(x, 0, z);
    b.scale.setScalar(1.6);
    root.add(b);
  }
  return root;
}

function surround(width: number, shore: number, end: number): THREE.Group {
  const root = new THREE.Group();
  const sandTex = naturalTexture('sand', '#d8c088').clone();
  sandTex.needsUpdate = true;
  sandTex.wrapS = sandTex.wrapT = THREE.RepeatWrapping;
  const sand = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.95 });
  const R = 220; // how far it all goes
  const flat = (m: THREE.Material, x0: number, z0: number, x1: number, z1: number, y: number, tex?: THREE.Texture) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    if (tex) {
      // World-scaled sand: two metres a tile
      const uv = g.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (x1 - x0) / 2, uv.getY(i) * (z1 - z0) / 2);
    }
    const p = add(root, g, m, (x0 + x1) / 2, y, (z0 + z1) / 2);
    p.rotation.x = -Math.PI / 2;
    p.castShadow = false;
    return p;
  };
  // The sand: behind the bank, and off both sides down to the shore
  flat(sand, -R, -R, width + R, 0, 0.3, sandTex);
  flat(sand, -R, 0, 0, shore, 0.3, sandTex);
  flat(sand, width, 0, width + R, shore, 0.3, sandTex);
  // The sea: off the sides past the shore, and out in front past the shallows, like the shallows' own water
  // (see-through, at their surface); under it a floor that goes from sand to the deep blue out to sea
  const sea = new THREE.MeshStandardMaterial({ color: '#2aa8c0', transparent: true, opacity: WATER_OPACITY, depthWrite: false, roughness: 0.15, metalness: 0.1 });
  flat(sea, -R, shore, 0, end, -0.3);
  flat(sea, width, shore, width + R, end, -0.3);
  flat(sea, -R, end, width + R, end + R * 1.5, -0.3);
  const floorGeo = new THREE.PlaneGeometry(width + 2 * R, end + R * 1.5 - shore, 1, 60);
  const shallow = new THREE.Color('#c8b080'), deep = new THREE.Color('#0e4a62');
  const cols: number[] = [];
  const pos = floorGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    // (y runs north up the plane: it's the far end, out to sea, once it's laid down)
    const z = shore + (end + R * 1.5 - shore) / 2 - pos.getY(i);
    const k = Math.min(1, Math.max(0, (z - end + 4) / 60));
    const c = shallow.clone().lerp(deep, k * k * (3 - 2 * k));
    cols.push(c.r, c.g, c.b);
  }
  floorGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const floor = add(root, floorGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), width / 2, -1.45, (shore + end + R * 1.5) / 2);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  // Dunes with grass, and palms, on the sand round it (none close: the bank's in front of them)
  const grass = mat('#7aa84a', { side: THREE.DoubleSide, flatShading: true });
  const spots: [number, number][] = [];
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + ((i * 37) % 11) * 0.03;
    const r = 34 + ((i * 53) % 30);
    const x = width / 2 + Math.cos(a) * (width / 2 + r - 26), z = shore / 2 - Math.sin(a) * (shore / 2 + r - 20);
    if (z > shore - 4) continue; // not in the sea
    if (x > -6 && x < width + 6 && z > -6) continue; // not on the beach
    spots.push([x, z]);
  }
  spots.forEach(([x, z], i) => {
    const dune = add(root, new THREE.SphereGeometry(5 + (i % 3) * 2.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), sand, x, -0.3, z);
    dune.scale.set(1.5, 0.3 + (i % 4) * 0.06, 1);
    for (let k = 0; k < 5; k++) {
      const tuft = add(root, new THREE.ConeGeometry(0.3, 1, 4, 1, true), grass, x + Math.cos(k * 1.7 + i) * 3.5, 1.4 - (k % 3) * 0.3, z + Math.sin(k * 1.7 + i) * 2.2);
      tuft.rotation.z = (k % 2 ? 1 : -1) * 0.2;
    }
    if (i % 2 === 0) {
      const p = palm(hashOf(x, z), 6 + (i % 3));
      p.position.set(x + 6, 0.3, z - 3);
      root.add(p);
      const upd = p.userData.update as (t: number) => void;
      const prev = root.userData.update as ((t: number, dt: number) => void) | undefined;
      root.userData.update = (t: number, dt: number) => {
        prev?.(t, dt);
        upd(t);
      };
    }
  });
  return root;
}

/** The beach's prop for an id, or null if it's not one of these. */
export function shoreProp(id: string, at: { x: number; z: number }): THREE.Group | null {
  const h = hashOf(at.x, at.z);
  switch (id) {
    case 'palm': return palm(h);
    case 'umbrella': return umbrella();
    case 'crabs': return crabs(h);
    case 'boulders': return boulders(h);
    case 'driftwood': return driftwood();
    case 'spit': return spit();
  }
  if (id.startsWith('foam:')) return foam(Number(id.slice(5)));
  if (id.startsWith('surround:')) {
    const [w, s, e] = id.slice(9).split(':').map(Number);
    return surround(w, s, e);
  }
  return null;
}
