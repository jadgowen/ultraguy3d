// Downtown's street furniture (the Prologue, src/levels/prologue.ts): what makes the first street a street and
// not a corridor. None of it is solid but the car and the crates, whose meshes wrap the blocks the map puts
// there (so what you see is what you stand on). Each is a prop the map places (`prop: 'lamppost'` and so on);
// their front is +Z (turned by the thing's yaw), and they stand on the street at y 0.
//  - lamppost: a dark green post at the kerb, a swan-neck arm out over the street, a lantern, a banner.
//  - hydrant, bin, newsbox, planter, bench: on the pavement.
//  - car: a little hatchback parked at the kerb, its bonnet north (-Z, two metres on), its colour by place.
//  - crate: a wooden shipping crate, two metres square, a metre high, stencilled.
//  - dash, zebra: road paint (a centre-line dash; a crosswalk's two bars on one cell).
//  - signal: a traffic light at the corner, its arm over the street, its lamps facing +X (down the street).
//  - dumpster, scaffold (poles and a SIDEWALK CLOSED board).
//  - blade:TEXT:colour: a shop's sign, out from the wall behind it (-Z) over the pavement, read from up and
//    down the street.
//  - manhole: a cover in the road, steam curling up out of it.
//  - cafe: a table under a striped umbrella, two chairs, cups. busstop: a shelter (its back to the wall, -Z),
//    a bench, a poster, the stop's sign at the kerb.
//  - gap: the eaten street, dressed (placed in its middle; it's GAP big): both cut faces show the road's
//    layers (asphalt, base, soil, a pipe, a cable) and under them its unfinished wireframe, ragged; glitching
//    pixels along both edges, some falling away; cables hanging off.
//  - lamppost-lit: the same at dusk, its lantern on, a pool of light round it.
//  - cut: where CULL cut Rivet's workshop out (the homecoming), placed three metres short of the cut, its
//    middle: the street's cut face, clean as glass, a line of light along it, motes rising off it; and what
//    was left on the street: half the RIVET'S sign, half a tool chest, slats of the garage door, tools.
// One with `userData.update(t, dt)` moves (the story meshes run it each frame).
import * as THREE from 'three';

const mats = new Map<string, THREE.MeshStandardMaterial>();
/** One material per look (shared by every prop). */
const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial => {
  const key = color + JSON.stringify(extra);
  let m = mats.get(key);
  if (!m) mats.set(key, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra })));
  return m;
};
const lit = (color: string, k = 1.2) => mat(color, { emissive: color, emissiveIntensity: k });

function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

const texs = new Map<string, THREE.CanvasTexture>();
function tex(key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  let t = texs.get(key);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texs.set(key, t);
  return t;
}

function text(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string): void {
  g.font = `bold ${size}px "Press Start 2P", monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(s, x, y);
}

/** A small hash of where a prop is, for its colour and its little differences. */
const hashOf = (x: number, z: number) => {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

const POST = '#24433a';
const BANNERS = ['#d84a3a', '#3a8ac0', '#e8b040'];

function lamppost(h: number, on = false): THREE.Group {
  const root = new THREE.Group();
  const post = mat(POST, { metalness: 0.5, roughness: 0.45 });
  add(root, new THREE.CylinderGeometry(0.2, 0.26, 0.5, 10), post, 0, 0.25, 0.55);
  add(root, new THREE.CylinderGeometry(0.08, 0.11, 4.6, 10), post, 0, 2.5, 0.55);
  add(root, new THREE.TorusGeometry(0.12, 0.03, 6, 12).rotateX(Math.PI / 2), post, 0, 1.2, 0.55);
  // The swan neck: a quarter circle over to the lantern
  const neck = add(root, new THREE.CylinderGeometry(0.05, 0.06, 0.9, 6), post, 0, 5.1, 0.8);
  neck.rotation.x = 0.85;
  add(root, new THREE.CylinderGeometry(0.05, 0.05, 0.8, 6).rotateX(Math.PI / 2), post, 0, 5.4, 1.45);
  add(root, new THREE.CylinderGeometry(0.06, 0.32, 0.3, 8), post, 0, 5.3, 1.85);
  add(root, new THREE.CylinderGeometry(0.2, 0.14, 0.32, 8), lit(on ? '#ffd890' : '#fff0c0', on ? 2.4 : 0.9), 0, 5.02, 1.85);
  if (on) {
    const light = new THREE.PointLight('#ffc070', 14, 13, 1.5);
    light.position.set(0, 4.7, 1.85);
    root.add(light);
    root.userData.lamp = light; // (it flickers as the Hauler comes over: src/render/story.ts)
    // A glow round the lantern
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color: '#ffc070', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.set(0, 4.95, 1.85);
    halo.scale.setScalar(1.6);
    root.add(halo);
  }
  // A banner on its own little arm, a colour per lamp
  const c = BANNERS[Math.floor(h * BANNERS.length)];
  const banner = tex(`banner${c}`, 32, 96, (g, w, hh) => {
    g.fillStyle = c;
    g.fillRect(0, 0, w, hh);
    g.fillStyle = '#fff6e0';
    g.fillRect(4, 8, w - 8, 3);
    g.fillRect(4, hh - 11, w - 8, 3);
    g.beginPath();
    g.arc(w / 2, hh / 2, 8, 0, Math.PI * 2);
    g.fill();
  });
  add(root, new THREE.CylinderGeometry(0.02, 0.02, 0.6, 4).rotateX(Math.PI / 2), post, 0, 3.9, 0.85);
  const flag = add(root, new THREE.PlaneGeometry(0.5, 1.3), new THREE.MeshStandardMaterial({ map: banner, side: THREE.DoubleSide, roughness: 0.9 }), 0, 3.25, 0.88);
  flag.rotation.y = Math.PI / 2;
  return root;
}

function hydrant(): THREE.Group {
  const root = new THREE.Group();
  const red = mat('#c8302a', { roughness: 0.4, metalness: 0.2 });
  add(root, new THREE.CylinderGeometry(0.2, 0.22, 0.12, 10), red, 0, 0.06, 0.3);
  add(root, new THREE.CylinderGeometry(0.15, 0.17, 0.55, 10), red, 0, 0.4, 0.3);
  add(root, new THREE.CylinderGeometry(0.19, 0.19, 0.06, 10), red, 0, 0.68, 0.3);
  add(root, new THREE.SphereGeometry(0.15, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), red, 0, 0.7, 0.3);
  add(root, new THREE.CylinderGeometry(0.03, 0.04, 0.08, 6), mat('#d8c040', { metalness: 0.6 }), 0, 0.86, 0.3);
  for (const s of [-1, 1]) add(root, new THREE.CylinderGeometry(0.06, 0.06, 0.14, 8).rotateZ(Math.PI / 2), red, s * 0.2, 0.5, 0.3);
  add(root, new THREE.CylinderGeometry(0.08, 0.08, 0.1, 8).rotateX(Math.PI / 2), red, 0, 0.5, 0.48);
  return root;
}

function bin(): THREE.Group {
  const root = new THREE.Group();
  const green = mat('#2f5a40', { metalness: 0.4, roughness: 0.5 });
  add(root, new THREE.CylinderGeometry(0.3, 0.26, 0.95, 12, 1, true), mat('#2f5a40', { metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide }), 0, 0.48, 0.2);
  add(root, new THREE.CylinderGeometry(0.33, 0.33, 0.08, 12), green, 0, 0.98, 0.2);
  add(root, new THREE.SphereGeometry(0.33, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1), green, 0, 1.0, 0.2);
  for (const y of [0.3, 0.7]) add(root, new THREE.TorusGeometry(0.29, 0.02, 4, 16).rotateX(Math.PI / 2), mat('#c8b060', { metalness: 0.6 }), 0, y, 0.2);
  add(root, new THREE.SphereGeometry(0.16, 8, 6), mat('#e8e0d0', { roughness: 0.9 }), 0.12, 1.05, 0.25); // a bag, poking out
  return root;
}

function newsbox(): THREE.Group {
  const root = new THREE.Group();
  const blue = mat('#2a5aa8', { roughness: 0.4, metalness: 0.3 });
  for (const x of [-0.22, 0.22]) add(root, new THREE.BoxGeometry(0.05, 0.45, 0.05), mat('#333'), x, 0.22, 0.4);
  add(root, new THREE.BoxGeometry(0.55, 0.7, 0.45), blue, 0, 0.8, 0.4);
  add(root, new THREE.BoxGeometry(0.58, 0.06, 0.48), blue, 0, 1.18, 0.4);
  const paper = tex('daily', 96, 64, (g, w, h) => {
    g.fillStyle = '#f4f0e4';
    g.fillRect(0, 0, w, h);
    text(g, 'THE DAILY', w / 2, 11, 8, '#222');
    g.fillStyle = '#888';
    for (let y = 22; y < h - 6; y += 6) g.fillRect(6, y, w - 12 - ((y * 5) % 20), 2);
    text(g, 'DEEPER?', w / 2, h - 8, 7, '#c83a3a');
  });
  add(root, new THREE.PlaneGeometry(0.42, 0.3), new THREE.MeshStandardMaterial({ map: paper, roughness: 0.7 }), 0, 0.9, 0.63);
  return root;
}

function planter(h: number): THREE.Group {
  const root = new THREE.Group();
  add(root, new THREE.BoxGeometry(1.1, 0.55, 0.7), mat('#b8ad9c', { roughness: 0.9 }), 0, 0.28, 0.1);
  add(root, new THREE.BoxGeometry(1.0, 0.04, 0.6), mat('#4a3424', { roughness: 1 }), 0, 0.55, 0.1);
  const leaf = mat('#3e8a3a', { roughness: 0.8, flatShading: true });
  for (let i = 0; i < 3; i++) add(root, new THREE.IcosahedronGeometry(0.22 + ((h * 7 + i) % 1) * 0.08, 0), leaf, -0.32 + i * 0.32, 0.72, 0.1);
  const flowers = ['#ff6a8a', '#ffd23f', '#ffffff'];
  for (let i = 0; i < 6; i++) add(root, new THREE.SphereGeometry(0.05, 6, 4), mat(flowers[i % 3]), -0.4 + i * 0.16, 0.86 + (i % 2) * 0.08, 0.1 + ((i % 3) - 1) * 0.15);
  return root;
}

function bench(): THREE.Group {
  const root = new THREE.Group();
  const wood = mat('#9a6a3a', { roughness: 0.8 });
  const iron = mat('#2a2e34', { metalness: 0.6, roughness: 0.4 });
  for (const x of [-0.75, 0.75]) {
    add(root, new THREE.BoxGeometry(0.06, 0.45, 0.5), iron, x, 0.22, 0);
    add(root, new THREE.BoxGeometry(0.06, 0.5, 0.06), iron, x, 0.7, -0.22);
  }
  for (let i = 0; i < 3; i++) add(root, new THREE.BoxGeometry(1.8, 0.05, 0.13), wood, 0, 0.46, 0.17 - i * 0.16);
  for (let i = 0; i < 2; i++) add(root, new THREE.BoxGeometry(1.8, 0.12, 0.04), wood, 0, 0.68 + i * 0.18, -0.25);
  return root;
}

const CARS = ['#d8402e', '#3a7ad8', '#f2c230', '#5ab88a', '#e8e4dc'];

/** A hatchback over a 2 x 4 m footprint: its body over both cells (0..1.1 m), its cabin over the back one. */
function car(h: number): THREE.Group {
  const root = new THREE.Group();
  const paint = mat(CARS[Math.floor(h * CARS.length)], { metalness: 0.5, roughness: 0.28 });
  const glass = mat('#1e2a38', { metalness: 0.8, roughness: 0.1 });
  const trim = mat('#22252a', { roughness: 0.6 });
  // (Its origin is the back cell's centre; the bonnet is the cell north, -Z)
  const body = add(root, new THREE.BoxGeometry(2.08, 0.72, 4.08), paint, 0, 0.74, -1);
  body.castShadow = true;
  add(root, new THREE.BoxGeometry(2.1, 0.38, 4.1), trim, 0, 0.2, -1); // the sills and bumpers, dark
  // The cabin: it's what you stand on, up top (to 1.9 m), over the back cell; its glass all round
  add(root, new THREE.BoxGeometry(2.04, 0.82, 2.04), paint, 0, 1.5, 0);
  add(root, new THREE.BoxGeometry(2.06, 0.5, 1.5), glass, 0, 1.52, -0.05);
  add(root, new THREE.BoxGeometry(1.7, 0.5, 2.06), glass, 0, 1.52, 0);
  add(root, new THREE.BoxGeometry(2.06, 0.06, 2.06), trim, 0, 1.92, 0); // a roof rail
  // Wheels, lights, a plate
  for (const [x, z] of [[-0.9, -2.3], [0.9, -2.3], [-0.9, 0.3], [0.9, 0.3]]) {
    add(root, new THREE.CylinderGeometry(0.36, 0.36, 0.28, 14).rotateZ(Math.PI / 2), trim, x, 0.36, z);
    add(root, new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10).rotateZ(Math.PI / 2), mat('#b8bcc4', { metalness: 0.8, roughness: 0.3 }), x, 0.36, z);
  }
  for (const x of [-0.7, 0.7]) {
    add(root, new THREE.BoxGeometry(0.4, 0.16, 0.05), lit('#fff4d0', 0.6), x, 0.85, -3.06);
    add(root, new THREE.BoxGeometry(0.34, 0.16, 0.05), lit('#e8302a', 0.5), x, 0.9, 1.06);
  }
  add(root, new THREE.BoxGeometry(0.6, 0.15, 0.03), mat('#f4f0e4'), 0, 0.42, 1.07);
  return root;
}

function crate(h: number): THREE.Group {
  const root = new THREE.Group();
  const woods = ['#b8874a', '#a87a42', '#c4965a'];
  const wood = woods[Math.floor(h * woods.length)];
  const side = tex(`crate${wood}`, 128, 64, (g, w, hh) => {
    g.fillStyle = wood;
    g.fillRect(0, 0, w, hh);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < hh; y += 16) g.fillRect(0, y, w, 2);
    g.fillStyle = 'rgba(60,30,10,0.6)';
    g.fillRect(0, 0, w, 6);
    g.fillRect(0, hh - 6, w, 6);
    g.fillRect(0, 0, 6, hh);
    g.fillRect(w - 6, 0, 6, hh);
    g.save();
    g.translate(w / 2, hh / 2);
    g.rotate(Math.atan2(hh, w));
    g.fillRect(-w * 0.6, -3, w * 1.2, 6);
    g.restore();
    text(g, 'FRAGILE', w / 2, hh / 2, 10, 'rgba(40,20,10,0.7)');
  });
  const m = new THREE.MeshStandardMaterial({ map: side, roughness: 0.85 });
  const top = mat(wood, { roughness: 0.85 });
  // Faces: +x -x +y -y +z -z
  add(root, new THREE.BoxGeometry(2.04, 1.03, 2.04), [m, m, top, top, m, m] as unknown as THREE.Material, 0, 0.515, 0);
  return root;
}

function dash(): THREE.Group {
  const root = new THREE.Group();
  const m = add(root, new THREE.PlaneGeometry(0.16, 1.2), mat('#f2d040', { roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0.012, 0);
  m.rotation.x = -Math.PI / 2;
  m.castShadow = false;
  return root;
}

function zebra(): THREE.Group {
  const root = new THREE.Group();
  for (const x of [-0.5, 0.5]) {
    const m = add(root, new THREE.PlaneGeometry(0.55, 1.7), mat('#f4f2ec', { roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), x, 0.012, 0);
    m.rotation.x = -Math.PI / 2;
    m.castShadow = false;
  }
  return root;
}

/** A traffic light at the kerb: its post, an arm over the street (+X), three lamps on it facing +Z. */
function signal(): THREE.Group {
  const root = new THREE.Group();
  const post = mat('#3a3e44', { metalness: 0.6, roughness: 0.4 });
  add(root, new THREE.CylinderGeometry(0.1, 0.13, 5.2, 10), post, -0.6, 2.6, 0);
  add(root, new THREE.CylinderGeometry(0.06, 0.06, 4, 8).rotateZ(Math.PI / 2), post, 1.4, 5.0, 0);
  for (const x of [-0.6, 2.6]) {
    const head = new THREE.Group();
    head.position.set(x, x < 0 ? 3.2 : 4.4, 0.18);
    root.add(head);
    add(head, new THREE.BoxGeometry(0.4, 1.15, 0.3), mat('#1e2024', { roughness: 0.5 }));
    const lamps = ['#3a1010', '#3a3010', '#3aff7a'];
    lamps.forEach((c, i) => {
      add(head, new THREE.CircleGeometry(0.13, 14), i === 2 ? lit(c, 1.6) : mat(c), 0, 0.34 - i * 0.34, 0.16);
      add(head, new THREE.BoxGeometry(0.32, 0.04, 0.16), mat('#1e2024'), 0, 0.46 - i * 0.34, 0.22);
    });
  }
  // A crossing button on the post
  add(root, new THREE.BoxGeometry(0.16, 0.24, 0.1), mat('#e8c030'), -0.6, 1.1, 0.12);
  return root;
}

function dumpster(): THREE.Group {
  const root = new THREE.Group();
  const green = mat('#2e6a4a', { metalness: 0.4, roughness: 0.55 });
  add(root, new THREE.BoxGeometry(1.4, 1.1, 1.8), green, 0, 0.65, 0);
  for (const z of [-0.45, 0.45]) {
    const lid = add(root, new THREE.BoxGeometry(1.46, 0.06, 0.88), mat('#22262a'), 0, 1.24, z);
    lid.rotation.x = z > 0 ? -0.12 : 0;
  }
  for (const [x, z] of [[-0.55, -0.75], [0.55, -0.75], [-0.55, 0.75], [0.55, 0.75]]) add(root, new THREE.SphereGeometry(0.07, 6, 4), mat('#222'), x, 0.07, z);
  add(root, new THREE.BoxGeometry(0.5, 0.35, 0.4), mat('#c8a878', { roughness: 0.9 }), 0.2, 1.4, 0.3); // a box on top
  return root;
}

function scaffold(): THREE.Group {
  const root = new THREE.Group();
  const pipe = mat('#8a9098', { metalness: 0.7, roughness: 0.35 });
  for (const z of [-0.9, 0.9]) {
    add(root, new THREE.CylinderGeometry(0.05, 0.05, 3.4, 6), pipe, 0.6, 1.7, z);
    add(root, new THREE.CylinderGeometry(0.05, 0.05, 3.4, 6), pipe, -0.6, 1.7, z);
  }
  for (const y of [1.0, 3.0]) {
    add(root, new THREE.CylinderGeometry(0.04, 0.04, 1.8, 6).rotateX(Math.PI / 2), pipe, 0.6, y, 0);
    add(root, new THREE.CylinderGeometry(0.04, 0.04, 1.8, 6).rotateX(Math.PI / 2), pipe, -0.6, y, 0);
  }
  add(root, new THREE.BoxGeometry(1.4, 0.06, 2.0), mat('#a87a42', { roughness: 0.9 }), 0, 3.05, 0);
  const board = tex('closed', 128, 64, (g, w, h) => {
    g.fillStyle = '#f4f0e4';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d83a3a';
    g.fillRect(0, 0, w, 8);
    g.fillRect(0, h - 8, w, 8);
    text(g, 'SIDEWALK', w / 2, h * 0.38, 11, '#222');
    text(g, 'CLOSED', w / 2, h * 0.66, 11, '#d83a3a');
  });
  const b = add(root, new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardMaterial({ map: board, side: THREE.DoubleSide }), 0.64, 1.25, 0);
  b.rotation.y = Math.PI / 2;
  return root;
}

/** A shop's projecting sign: a bracket out of the wall behind (-Z), a board both sides, lit. */
function blade(label: string, colour: string): THREE.Group {
  const root = new THREE.Group();
  const iron = mat('#2a2e34', { metalness: 0.6 });
  add(root, new THREE.BoxGeometry(0.05, 0.05, 1.1), iron, 0, 3.9, -0.45);
  add(root, new THREE.BoxGeometry(0.03, 0.4, 0.03), iron, 0, 3.7, -0.95);
  const board = tex(`blade${label}${colour}`, 64, 160, (g, w, h) => {
    g.fillStyle = colour;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#fff6e0';
    g.lineWidth = 3;
    g.strokeRect(4, 4, w - 8, h - 8);
    const letters = label.split('');
    const step = (h - 24) / letters.length;
    letters.forEach((ch, i) => text(g, ch, w / 2, 14 + step * (i + 0.5), Math.min(22, step * 0.8), '#fff6e0'));
  });
  const m = new THREE.MeshStandardMaterial({ map: board, emissive: '#ffffff', emissiveMap: board, emissiveIntensity: 0.35, side: THREE.DoubleSide });
  const sign = add(root, new THREE.PlaneGeometry(0.62, 1.55), m, 0, 3.05, -0.4);
  sign.rotation.y = Math.PI / 2;
  sign.position.x = 0.04;
  const back = add(root, new THREE.PlaneGeometry(0.62, 1.55), m, -0.04, 3.05, -0.4);
  back.rotation.y = -Math.PI / 2;
  return root;
}

/** A lobby's planter, 2 m square and 0.9 high (it wraps a block that size): stone, soil, a little tree and ferns. */
function tub(h: number): THREE.Group {
  const root = new THREE.Group();
  const stone = mat('#d8d2c6', { roughness: 0.5 });
  add(root, new THREE.BoxGeometry(2, 0.82, 2), stone, 0, 0.41, 0);
  add(root, new THREE.BoxGeometry(2.08, 0.08, 2.08), mat('#c4bcae', { roughness: 0.4 }), 0, 0.86, 0);
  add(root, new THREE.BoxGeometry(1.8, 0.04, 1.8), mat('#3a2a1c', { roughness: 1 }), 0, 0.9, 0);
  const trunk = mat('#6a4a30', { roughness: 0.9 });
  add(root, new THREE.CylinderGeometry(0.06, 0.09, 1.6, 6), trunk, 0, 1.7, 0);
  const leaf = mat(h < 0.5 ? '#3e8a3a' : '#4a9a48', { roughness: 0.8, flatShading: true });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + h * 6;
    add(root, new THREE.IcosahedronGeometry(0.42 - (i % 2) * 0.1, 0), leaf, Math.cos(a) * 0.32, 2.55 + (i % 3) * 0.18, Math.sin(a) * 0.32);
  }
  const fern = mat('#2e7a3a', { side: THREE.DoubleSide, flatShading: true });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const f = add(root, new THREE.ConeGeometry(0.12, 0.6, 3), fern, Math.cos(a) * 0.65, 1.1, Math.sin(a) * 0.65);
    f.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
  }
  return root;
}

/** A canopy over a building's doors (on the wall at local z 0, out toward +Z): its name lit along its front. */
function canopy(label: string): THREE.Group {
  const root = new THREE.Group();
  const steel = mat('#2a2e34', { metalness: 0.7, roughness: 0.35 });
  const W = 7.4, D = 3;
  add(root, new THREE.BoxGeometry(W, 0.28, D), steel, 0, 3.9, D / 2);
  add(root, new THREE.BoxGeometry(W - 0.2, 0.02, D - 0.2), lit('#fff4d8', 0.9), 0, 3.75, D / 2); // lit underneath
  for (const x of [-W / 2 + 0.3, W / 2 - 0.3]) {
    const rod = add(root, new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), steel, x, 5.0, D / 2);
    rod.rotation.x = 0.95;
  }
  const board = tex(`canopy${label}`, 512, 48, (g, w, h) => {
    g.fillStyle = '#16181c';
    g.fillRect(0, 0, w, h);
    text(g, label, w / 2, h / 2 + 2, 30, '#ffe6a8');
  });
  const face = new THREE.MeshStandardMaterial({ map: board, emissive: '#ffffff', emissiveMap: board, emissiveIntensity: 0.9 });
  add(root, new THREE.PlaneGeometry(W, 0.28 * 0.9), face, 0, 3.9, D + 0.005);
  // A steel frame round the doorway (6 m, open)
  for (const x of [-3.06, 3.06]) add(root, new THREE.BoxGeometry(0.14, 3.5, 0.16), steel, x, 1.75, 0.06);
  add(root, new THREE.BoxGeometry(6.26, 0.14, 0.16), steel, 0, 3.5, 0.06);
  // A mat at the door
  const doormat = add(root, new THREE.PlaneGeometry(4, 1.2), mat('#2a2a30', { roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0.012, 0.8);
  doormat.rotation.x = -Math.PI / 2;
  doormat.castShadow = false;
  return root;
}

/** Steel drums on a pallet (2 m square, 1.2 high: it wraps that block): three or four, a colour each, some dented. */
function drums(h: number): THREE.Group {
  const root = new THREE.Group();
  add(root, new THREE.BoxGeometry(1.9, 0.14, 1.9), mat('#9a7a50', { roughness: 1 }), 0, 0.07, 0);
  for (const x of [-0.7, 0, 0.7]) add(root, new THREE.BoxGeometry(0.12, 0.1, 1.9), mat('#7a5a38', { roughness: 1 }), x, 0.19, 0);
  const COLOURS = ['#2a6ab8', '#c83a2a', '#3a8a4a', '#e8b030', '#5a5a62'];
  const spots = [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]];
  const n = 3 + Math.floor(h * 2);
  for (let i = 0; i < n; i++) {
    const [x, z] = spots[(i + Math.floor(h * 4)) % 4];
    const c = COLOURS[Math.floor((h * 7 + i * 0.37) * 10) % COLOURS.length];
    const paint = mat(c, { metalness: 0.4, roughness: 0.5 });
    const d = add(root, new THREE.CylinderGeometry(0.4, 0.4, 0.95, 14), paint, x, 0.715, z);
    d.rotation.z = ((h * 13 + i) % 1 - 0.5) * 0.05;
    for (const y of [0.45, 0.98]) add(root, new THREE.TorusGeometry(0.405, 0.025, 4, 16).rotateX(Math.PI / 2), mat('#2a2a2e', { metalness: 0.6 }), x, y, z);
    add(root, new THREE.CylinderGeometry(0.37, 0.37, 0.02, 14), mat('#3a3a40', { metalness: 0.6 }), x, 1.2, z);
    add(root, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 8), mat('#d8d8d8'), x + 0.18, 1.22, z + 0.1);
  }
  return root;
}

/**
 * A works gate's frame, `w` wide and `h` tall, its front to +Z: steel posts either side (against the wall's face,
 * not in the way) and a deep lintel across the top in hazard stripes, a lamp under it either side, FOUNDRY on a
 * plate over it.
 */
function gateFrame(w: number, h: number): THREE.Group {
  const root = new THREE.Group();
  const steel = mat('#3a4048', { roughness: 0.5, metalness: 0.6 });
  const P = 0.5; // the posts' size
  for (const s of [-1, 1]) {
    add(root, new THREE.BoxGeometry(P, h, P), steel, s * (w / 2 + P / 2), h / 2, P / 2 - 0.1);
    // A lamp under the lintel, lit
    add(root, new THREE.BoxGeometry(0.35, 0.18, 0.3), mat('#fff2c0', { emissive: '#ffd080', emissiveIntensity: 1.6 }), s * (w / 2 - 0.4), h - 1.0, 0.35);
  }
  const stripes = tex('gatestripes', 128, 16, (g, tw, th) => {
    g.fillStyle = '#1a1a1e';
    g.fillRect(0, 0, tw, th);
    g.fillStyle = '#f2b233';
    for (let x = -th; x < tw + th; x += th * 2) {
      g.beginPath();
      g.moveTo(x, th);
      g.lineTo(x + th, 0);
      g.lineTo(x + th * 2, 0);
      g.lineTo(x + th, th);
      g.fill();
    }
  });
  stripes.wrapS = THREE.RepeatWrapping;
  stripes.repeat.set(Math.max(1, Math.round((w + 2 * P) / 3)), 1);
  const lintelW = w + 2 * P, lintelH = 0.8;
  add(root, new THREE.BoxGeometry(lintelW, lintelH, P + 0.2), steel, 0, h - lintelH / 2, P / 2);
  add(root, new THREE.PlaneGeometry(lintelW, lintelH * 0.8), mat('#ffffff', { map: stripes, roughness: 0.7 }), 0, h - lintelH / 2, P + 0.21);
  // The plate over it
  const plate = tex('gateplate', 256, 48, (g, tw, th) => {
    g.fillStyle = '#2a2e34';
    g.fillRect(0, 0, tw, th);
    g.strokeStyle = '#8a8e94';
    g.lineWidth = 4;
    g.strokeRect(2, 2, tw - 4, th - 4);
    text(g, 'FOUNDRY', tw / 2, th / 2, 22, '#f2e8d8');
  });
  add(root, new THREE.BoxGeometry(4.2, 0.85, 0.12), steel, 0, h + 0.5, 0.25);
  add(root, new THREE.PlaneGeometry(4, 0.75), mat('#ffffff', { map: plate, roughness: 0.6 }), 0, h + 0.5, 0.32);
  return root;
}

/** A market stall (2 m square; its counter 1.2 high, as the block it wraps): crates of fruit on the counter, a striped awning over it. */
function stall(h: number): THREE.Group {
  const root = new THREE.Group();
  const wood = mat('#9a6a40', { roughness: 0.9 });
  add(root, new THREE.BoxGeometry(1.95, 1.1, 1.4), wood, 0, 0.55, 0.25);
  add(root, new THREE.BoxGeometry(2.0, 0.08, 1.95), mat('#7a5232', { roughness: 0.9 }), 0, 1.16, 0);
  const STRIPES = [['#d83a3a', '#fff4e0'], ['#2a8ac8', '#fff4e0'], ['#3a9a4a', '#fff4e0'], ['#e8a030', '#fff4e0']][Math.floor(h * 4)];
  const awning = tex(`awning${STRIPES[0]}`, 64, 8, (g, w, hh) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = STRIPES[i % 2];
      g.fillRect((i * w) / 8, 0, w / 8, hh);
    }
  });
  for (const x of [-0.95, 0.95]) for (const z of [-0.95, 0.95]) add(root, new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), wood, x, 1.3 + 0.0, z);
  const roof = add(root, new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshStandardMaterial({ map: awning, side: THREE.DoubleSide, roughness: 0.8 }), 0, 2.65, -0.05);
  roof.rotation.x = -Math.PI / 2 + 0.22;
  // A scalloped edge along the front
  for (let i = 0; i < 6; i++) {
    const flap = add(root, new THREE.CircleGeometry(0.2, 8, Math.PI, Math.PI), mat(STRIPES[i % 2], { side: THREE.DoubleSide }), -0.95 + 0.38 * i + 0.19, 2.43, 1.1);
    flap.castShadow = false;
  }
  // Crates of fruit on the counter
  const FRUIT = ['#e83a2a', '#ffa030', '#ffe040', '#6ac83a', '#8a3ab8'];
  for (let k = 0; k < 3; k++) {
    const x = -0.6 + k * 0.6;
    add(root, new THREE.BoxGeometry(0.5, 0.18, 0.5), mat('#c8a070', { roughness: 1 }), x, 1.29, 0.4);
    const fruit = mat(FRUIT[Math.floor(h * 10 + k) % FRUIT.length], { roughness: 0.5 });
    for (let f = 0; f < 6; f++) add(root, new THREE.SphereGeometry(0.08, 8, 6), fruit, x - 0.15 + (f % 3) * 0.15, 1.42, 0.3 + Math.floor(f / 3) * 0.18);
  }
  return root;
}

/** A rooftop air-conditioning unit, 2 m square and 1.2 high (it wraps that block): louvred sides, a fan on top turning. */
function aircon(h: number): THREE.Group {
  const root = new THREE.Group();
  const body = mat('#c8ccd0', { metalness: 0.5, roughness: 0.45 });
  add(root, new THREE.BoxGeometry(1.94, 1.14, 1.94), body, 0, 0.6, 0);
  add(root, new THREE.BoxGeometry(2.0, 0.08, 2.0), mat('#9aa0a8', { metalness: 0.5 }), 0, 0.04, 0);
  const louvres = tex('louvres', 32, 32, (g, w, hh) => {
    g.fillStyle = '#b8bcc4';
    g.fillRect(0, 0, w, hh);
    for (let y = 2; y < hh - 2; y += 3) {
      g.fillStyle = '#6a7078';
      g.fillRect(2, y, w - 4, 1);
    }
  });
  const side = new THREE.MeshStandardMaterial({ map: louvres, metalness: 0.4, roughness: 0.5 });
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const panel = add(root, new THREE.PlaneGeometry(1.6, 0.8), side, Math.sin(a) * 0.975, 0.6, Math.cos(a) * 0.975);
    panel.rotation.y = a;
    panel.castShadow = false;
  }
  // The fan: a grille ring, blades turning under it
  add(root, new THREE.CylinderGeometry(0.72, 0.72, 0.06, 20, 1, true), mat('#3a3e44', { metalness: 0.6, side: THREE.DoubleSide }), 0, 1.2, 0);
  add(root, new THREE.CircleGeometry(0.7, 20).rotateX(-Math.PI / 2), mat('#1a1c20'), 0, 1.175, 0);
  const fan = new THREE.Group();
  fan.position.set(0, 1.19, 0);
  root.add(fan);
  for (let i = 0; i < 4; i++) {
    const blade = add(fan, new THREE.BoxGeometry(0.6, 0.02, 0.16), mat('#8a9098', { metalness: 0.6 }), 0.32, 0, 0);
    blade.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), (i * Math.PI) / 2);
    blade.rotation.set(0.35, (i * Math.PI) / 2, 0);
  }
  add(fan, new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10), mat('#2a2e34'), 0, 0, 0);
  for (let i = 0; i < 6; i++) add(root, new THREE.BoxGeometry(1.44, 0.02, 0.02), mat('#5a5e66', { metalness: 0.6 }), 0, 1.24, -0.6 + i * 0.24);
  // A pipe down its side, into the roof
  add(root, new THREE.CylinderGeometry(0.07, 0.07, 1.0, 8), mat('#6a7078', { metalness: 0.6 }), 1.05, 0.5, 0.5);
  const speed = 6 + h * 4;
  root.userData.update = (t: number) => (fan.rotation.y = t * speed);
  return root;
}

/** A billboard across a roof, WIDTH long (the 2 m deep block from 1 m to 3 m up you slide under): its advert on the front (+Z), a steel frame behind, lamps along the top. */
function billboard(width: number): THREE.Group {
  const root = new THREE.Group();
  const steel = mat('#3a3e44', { metalness: 0.6, roughness: 0.5 });
  // The frame: a box of steel the depth of the block (its underside what you slide under)
  add(root, new THREE.BoxGeometry(width, 0.16, 1.96), steel, 0, 1.08, 0);
  add(root, new THREE.BoxGeometry(width, 1.84, 0.1), steel, 0, 2.0, -0.9);
  for (let x = -width / 2 + 1; x <= width / 2 - 1; x += 3) {
    add(root, new THREE.BoxGeometry(0.12, 1.84, 1.8), steel, x, 2.0, 0);
    add(root, new THREE.BoxGeometry(0.14, 1.0, 0.14), steel, x, 0.5, -0.8); // legs down to the roof (at the back)
  }
  const ad = tex(`billboard${width}`, 512, 48, (g, w, hh) => {
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#ff5a3a');
    grad.addColorStop(0.5, '#ffb03a');
    grad.addColorStop(1, '#ff5a8a');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, hh);
    // Bubbles
    g.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 30; i++) {
      g.beginPath();
      g.arc((i * 97) % w, (i * 31) % hh, 1.5 + (i % 4), 0, Math.PI * 2);
      g.fill();
    }
    text(g, 'FIZZ', w * 0.2, hh / 2 + 2, 38, '#ffffff');
    text(g, 'NOW WITH MORE FIZZ', w * 0.62, hh / 2 + 2, 22, '#2a1a40');
    // A bottle
    g.fillStyle = '#2a8a4a';
    g.fillRect(w * 0.36, 10, 14, 34);
    g.fillRect(w * 0.36 + 4, 3, 6, 9);
  });
  const face = new THREE.MeshStandardMaterial({ map: ad, roughness: 0.6 });
  add(root, new THREE.PlaneGeometry(width - 0.1, 1.8), face, 0, 2.05, 0.99);
  add(root, new THREE.BoxGeometry(width, 0.1, 0.12), mat('#e8e4dc'), 0, 2.98, 0.98);
  add(root, new THREE.BoxGeometry(width, 0.1, 0.12), mat('#e8e4dc'), 0, 1.12, 0.98);
  for (let x = -width / 2 + 2; x <= width / 2 - 2; x += 4) {
    const arm = add(root, new THREE.BoxGeometry(0.05, 0.05, 0.5), steel, x, 3.15, 1.15);
    arm.rotation.x = -0.3;
    add(root, new THREE.BoxGeometry(0.3, 0.1, 0.18), lit('#fff4d0', 0.6), x, 3.2, 1.4);
  }
  return root;
}

/**
 * An old rooftop sign (Mission 1's sign roof): steel lattice legs where `pattern` has a 'P' (a 2 m cell
 * each, the row centred on the prop), standing `legs` high, and the sign across the top, its neon letters
 * still lit (they glow: bright enough to bloom), a tube or two out. The legs are the solid part (blocks).
 */
function neonSign(label: string, pattern: string, legs: number, colour: string): THREE.Group {
  const root = new THREE.Group();
  const steel = mat('#4a4248', { metalness: 0.6, roughness: 0.55 });
  const rust = mat('#8a4a30', { roughness: 0.8 });
  const n = pattern.length, width = n * 2;
  [...pattern].forEach((ch, i) => {
    if (ch !== 'P') return;
    const x = (i - (n - 1) / 2) * 2;
    // Four uprights and cross braces: a lattice leg
    for (const [dx, dz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) add(root, new THREE.BoxGeometry(0.16, legs, 0.16), steel, x + dx, legs / 2, dz);
    // Rungs round it, and a diagonal across each face between them (zigzagging up)
    const gap = legs / 3, span = 1.6, diag = Math.hypot(span, gap), lean = Math.atan2(gap, span);
    for (let k = 0; k < 3; k++) {
      const y = k * gap;
      for (const dz of [-0.8, 0.8]) add(root, new THREE.BoxGeometry(span, 0.08, 0.08), rust, x, y + gap, dz);
      for (const dx of [-0.8, 0.8]) add(root, new THREE.BoxGeometry(0.08, 0.08, span), rust, x + dx, y + gap, 0);
      const flip = k % 2 ? 1 : -1;
      for (const dz of [-0.8, 0.8]) add(root, new THREE.BoxGeometry(diag, 0.07, 0.07), rust, x, y + gap / 2, dz).rotation.z = flip * lean;
      for (const dx of [-0.8, 0.8]) add(root, new THREE.BoxGeometry(0.07, 0.07, diag), rust, x + dx, y + gap / 2, 0).rotation.x = flip * lean;
    }
  });
  // The sign: a long box on the legs, its face to the south (where you come from), letters in neon
  const H = 3.2;
  add(root, new THREE.BoxGeometry(width, H, 0.5), mat('#1e1a24', { roughness: 0.8 }), 0, legs + H / 2, 0);
  add(root, new THREE.BoxGeometry(width + 0.2, 0.2, 0.7), steel, 0, legs + H, 0);
  add(root, new THREE.BoxGeometry(width + 0.2, 0.2, 0.7), steel, 0, legs, 0);
  const face = tex(`neon:${label}:${colour}`, 1024, 128, (g, w, h) => {
    g.fillStyle = '#1e1a24';
    g.fillRect(0, 0, w, h);
    g.shadowColor = colour;
    g.shadowBlur = 18;
    g.font = `bold 86px "Press Start 2P", monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.strokeStyle = colour;
    g.lineWidth = 5;
    g.strokeText(label, w / 2, h / 2 + 4);
    g.shadowBlur = 0;
    g.fillStyle = '#2a1a2a';
    g.fillText(label, w / 2, h / 2 + 4);
  });
  const glow = new THREE.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: '#ffffff', emissiveIntensity: 1.15, roughness: 0.5 });
  for (const side of [1, -1]) {
    const plane = add(root, new THREE.PlaneGeometry(width - 0.4, H - 0.5), glow, 0, legs + H / 2, side * 0.26);
    if (side < 0) plane.rotation.y = Math.PI;
  }
  return root;
}

/**
 * A gas holder (Mission 2's gasworks): the round tank, its rings of rivets, a walkway round its crown, and the
 * steel guide frame round it, a column at each corner of its square (the block it stands on is square).
 */
function gasholder(size: number, tall: number): THREE.Group {
  const root = new THREE.Group();
  const r = size / 2 - 0.4;
  const shell = mat('#6a7a70', { roughness: 0.8, metalness: 0.3 });
  const rib = mat('#4a5650', { roughness: 0.7, metalness: 0.4 });
  const frame = mat('#a8442a', { roughness: 0.6, metalness: 0.4 });
  add(root, new THREE.CylinderGeometry(r, r, tall * 0.82, 28), shell, 0, tall * 0.41, 0);
  add(root, new THREE.CylinderGeometry(r * 0.96, r, 1.2, 28), rib, 0, tall * 0.82 + 0.6, 0); // the crown
  for (let y = 2; y < tall * 0.82; y += 2.6) add(root, new THREE.CylinderGeometry(r + 0.06, r + 0.06, 0.18, 28), rib, 0, y, 0);
  // The guide frame: a column at each corner, rings of girders round them at three heights
  const c = size / 2 - 0.25;
  for (const [x, z] of [[-c, -c], [c, -c], [-c, c], [c, c], [0, -c], [0, c], [-c, 0], [c, 0]]) add(root, new THREE.BoxGeometry(0.4, tall, 0.4), frame, x, tall / 2, z);
  for (const y of [tall * 0.35, tall * 0.68, tall - 0.2]) {
    for (const z of [-c, c]) add(root, new THREE.BoxGeometry(size - 0.1, 0.3, 0.3), frame, 0, y, z);
    for (const x of [-c, c]) add(root, new THREE.BoxGeometry(0.3, 0.3, size - 0.1), frame, x, y, 0);
  }
  // A ladder up its side (facing south, the way you come)
  for (let y = 0.4; y < tall * 0.82; y += 0.5) add(root, new THREE.BoxGeometry(0.6, 0.06, 0.06), rib, 0, y, r + 0.15);
  return root;
}

/**
 * A shed in Mission 2's yard of sheds (its block is the solid part; this is how it looks): corrugated sides,
 * roller doors, a lip round the flat roof you run along, skylights and vents up there.
 */
function shed(w: number, d: number, h: number): THREE.Group {
  const root = new THREE.Group();
  const ribs = tex('shedribs', 64, 64, (g, tw, th) => {
    g.fillStyle = '#6a8090';
    g.fillRect(0, 0, tw, th);
    for (let x = 0; x < tw; x += 8) {
      g.fillStyle = '#56697a';
      g.fillRect(x, 0, 3, th);
      g.fillStyle = '#7e94a4';
      g.fillRect(x + 4, 0, 2, th);
    }
  });
  const side = (len: number) => {
    const t = ribs.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(len / 1.2, 1);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, metalness: 0.35 });
  };
  const e = 0.02;
  for (const z of [-d / 2 - e, d / 2 + e]) add(root, new THREE.PlaneGeometry(w, h), side(w), 0, h / 2, z).rotation.y = z < 0 ? Math.PI : 0;
  for (const x of [-w / 2 - e, w / 2 + e]) add(root, new THREE.PlaneGeometry(d, h), side(d), x, h / 2, 0).rotation.y = x < 0 ? -Math.PI / 2 : Math.PI / 2;
  // Roller doors on the long sides, each with a hazard stripe over it
  const door = mat('#8a8e94', { roughness: 0.5, metalness: 0.5 });
  const stripe = mat('#f2b233', { roughness: 0.7 });
  for (let x = -w / 2 + 4; x <= w / 2 - 4; x += 8) {
    for (const z of [-1, 1]) {
      add(root, new THREE.BoxGeometry(3.2, 2.4, 0.08), door, x, 1.2, z * (d / 2 + 0.05));
      add(root, new THREE.BoxGeometry(3.4, 0.22, 0.1), stripe, x, 2.55, z * (d / 2 + 0.06));
    }
  }
  // The roof's lip, low enough to step over, and skylights and vents (flush and small: nothing to trip on)
  const lip = mat('#3e4a54', { roughness: 0.6, metalness: 0.4 });
  for (const z of [-d / 2, d / 2]) add(root, new THREE.BoxGeometry(w + 0.1, 0.16, 0.16), lip, 0, h + 0.08, z);
  for (const x of [-w / 2, w / 2]) add(root, new THREE.BoxGeometry(0.16, 0.16, d + 0.1), lip, x, h + 0.08, 0);
  const glass = mat('#a8d0e0', { roughness: 0.2, metalness: 0.6 });
  for (let x = -w / 2 + 3; x <= w / 2 - 3; x += 6) add(root, new THREE.BoxGeometry(2.2, 0.03, d * 0.5), glass, x, h + 0.015, 0);
  return root;
}

/** Rooftop clutter: a vent stack, a satellite dish, an aerial, a hatch (small, by the roof's edge). */
function rooftop(kind: string, h: number): THREE.Group {
  const root = new THREE.Group();
  const metal = mat('#a8aeb6', { metalness: 0.6, roughness: 0.4 });
  if (kind === 'vent') {
    add(root, new THREE.CylinderGeometry(0.14, 0.14, 0.9, 10), metal, 0, 0.45, 0);
    add(root, new THREE.ConeGeometry(0.26, 0.2, 10), metal, 0, 1.0, 0);
    add(root, new THREE.CylinderGeometry(0.1, 0.1, 0.6, 8), metal, 0.45, 0.3, 0.2);
  } else if (kind === 'dish') {
    add(root, new THREE.CylinderGeometry(0.04, 0.05, 0.9, 6), metal, 0, 0.45, 0);
    const dish = add(root, new THREE.SphereGeometry(0.45, 14, 6, 0, Math.PI * 2, 0, 0.9), mat('#e8e8e4', { side: THREE.DoubleSide, roughness: 0.5 }), 0, 1.0, 0);
    dish.rotation.x = -1.0;
    add(root, new THREE.CylinderGeometry(0.015, 0.015, 0.5, 4), metal, 0, 1.1, 0.25).rotation.x = -1.0;
  } else if (kind === 'aerial') {
    add(root, new THREE.CylinderGeometry(0.03, 0.03, 2.6, 6), metal, 0, 1.3, 0);
    for (let i = 0; i < 4; i++) add(root, new THREE.BoxGeometry(0.9 - i * 0.15, 0.02, 0.02), metal, 0, 1.9 + i * 0.22, 0);
  } else {
    add(root, new THREE.BoxGeometry(1.0, 0.35, 1.0), mat('#7a7e86', { metalness: 0.4 }), 0, 0.17, 0);
    const lid = add(root, new THREE.BoxGeometry(1.0, 0.06, 1.0), mat('#5a5e66', { metalness: 0.5 }), 0, 0.38, 0);
    lid.rotation.x = h > 0.5 ? 0.0 : -0.1;
  }
  root.rotation.y = h * Math.PI * 2;
  return root;
}

/** A town fountain, 4 m across and 1 m high (it wraps that block): a stone basin, water in it, a column with a bowl, water falling. */
function fountain(): THREE.Group {
  const root = new THREE.Group();
  const stone = mat('#a8a49a', { roughness: 0.8, flatShading: true });
  add(root, new THREE.CylinderGeometry(2.0, 2.05, 1.0, 8), stone, 0, 0.5, 0);
  add(root, new THREE.CylinderGeometry(2.08, 2.08, 0.1, 8), mat('#bcb8ae', { roughness: 0.7, flatShading: true }), 0, 1.0, 0);
  const water = new THREE.MeshStandardMaterial({ color: '#4ab8d8', emissive: '#1a6a8a', emissiveIntensity: 0.4, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 });
  add(root, new THREE.CylinderGeometry(1.75, 1.75, 0.04, 8), water, 0, 0.92, 0);
  add(root, new THREE.CylinderGeometry(0.22, 0.3, 1.6, 8), stone, 0, 1.6, 0);
  add(root, new THREE.CylinderGeometry(0.7, 0.3, 0.25, 10), stone, 0, 2.45, 0);
  add(root, new THREE.CylinderGeometry(0.62, 0.62, 0.03, 10), water, 0, 2.56, 0);
  add(root, new THREE.SphereGeometry(0.12, 8, 6), stone, 0, 2.75, 0);
  // Water falling off the bowl's lip into the basin: a ring of drops, round and round
  const drop = new THREE.MeshBasicMaterial({ color: '#c8f0ff', transparent: true, opacity: 0.8 });
  const drops: THREE.Mesh[] = [];
  for (let i = 0; i < 24; i++) {
    const d = add(root, new THREE.SphereGeometry(0.05, 5, 4).scale(1, 2.5, 1), drop);
    d.castShadow = false;
    drops.push(d);
  }
  root.userData.update = (t: number) => {
    drops.forEach((d, i) => {
      const a = (i / drops.length) * Math.PI * 2;
      const k = (t * 1.3 + (i % 3) / 3) % 1;
      const r = 0.68 + k * 0.25;
      d.position.set(Math.cos(a) * r, 2.45 - k * k * 1.5, Math.sin(a) * r);
    });
  };
  return root;
}

/** A market cart, W by D and 1.2 high (its bed's what you stand on): planks, two big wheels, shafts, sacks. */
function cart(w: number, d: number): THREE.Group {
  const root = new THREE.Group();
  const wood = mat('#8a6040', { roughness: 0.9 });
  const dark = mat('#5a3a22', { roughness: 0.9 });
  add(root, new THREE.BoxGeometry(w, 0.18, d - 0.6), wood, 0, 1.1, -0.2);
  for (const x of [-w / 2 + 0.05, w / 2 - 0.05]) add(root, new THREE.BoxGeometry(0.1, 0.35, d - 0.6), dark, x, 1.32, -0.2);
  for (const x of [-w / 2 - 0.08, w / 2 + 0.08]) {
    const wheel = add(root, new THREE.TorusGeometry(0.55, 0.07, 6, 14).rotateY(Math.PI / 2), dark, x, 0.6, 0.1);
    wheel.rotation.x = 0.3;
    for (let k = 0; k < 4; k++) {
      const spoke = add(root, new THREE.BoxGeometry(0.05, 1.05, 0.05), wood, x, 0.6, 0.1);
      spoke.rotation.x = (k * Math.PI) / 4;
    }
  }
  add(root, new THREE.CylinderGeometry(0.05, 0.05, w + 0.3, 6).rotateZ(Math.PI / 2), dark, 0, 0.6, 0.1);
  for (const x of [-0.5, 0.5]) {
    const shaft = add(root, new THREE.BoxGeometry(0.08, 0.08, 1.6), wood, x, 0.75, d / 2 + 0.2);
    shaft.rotation.x = 0.35;
  }
  add(root, new THREE.BoxGeometry(0.3, 0.6, 0.3), dark, 0, 0.6, -d / 2 + 0.6); // a prop leg
  const sack = mat('#c8b48a', { roughness: 1, flatShading: true });
  for (const [x, z] of [[-0.6, -0.6], [0.5, -0.3], [-0.1, 0.4]]) add(root, new THREE.SphereGeometry(0.4, 7, 5).scale(1, 0.7, 0.8), sack, x, 1.42, z - 0.2);
  return root;
}

/** Crates stacked W by D, LAYERS high (each layer 1.1 m): planked, banded, stencilled. */
function crates(w: number, d: number, layers: number): THREE.Group {
  const root = new THREE.Group();
  const nx = Math.max(1, Math.round(w / 1.5)), nz = Math.max(1, Math.round(d / 1.5));
  const sx = w / nx, sz = d / nz;
  const WOODS = ['#b8874a', '#a87a42', '#c4965a', '#9a6a3a'];
  let k = 0;
  for (let l = 0; l < layers; l++)
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const x = -w / 2 + sx * (i + 0.5), z = -d / 2 + sz * (j + 0.5), y = l * 1.1 + 0.55;
        const c = add(root, new THREE.BoxGeometry(sx - 0.04, 1.08, sz - 0.04), mat(WOODS[k++ % WOODS.length], { roughness: 0.9 }), x, y, z);
        c.rotation.y = ((k * 0.37) % 1 - 0.5) * 0.04;
        add(root, new THREE.BoxGeometry(sx, 0.08, sz), mat('#5a4030', { roughness: 0.9 }), x, y + 0.36, z);
        add(root, new THREE.BoxGeometry(sx, 0.08, sz), mat('#5a4030', { roughness: 0.9 }), x, y - 0.36, z);
      }
  return root;
}

/** A soft round puff, for steam. */
const puff = () =>
  tex('puff', 64, 64, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,0.9)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, w, h);
  });

function manhole(h: number): THREE.Group {
  const root = new THREE.Group();
  const cover = tex('manhole', 64, 64, (g, w, hh) => {
    g.fillStyle = '#2a2c30';
    g.beginPath();
    g.arc(w / 2, hh / 2, w / 2 - 1, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#4a4c52';
    g.lineWidth = 2;
    for (let r = 8; r < w / 2 - 2; r += 6) {
      g.beginPath();
      g.arc(w / 2, hh / 2, r, 0, Math.PI * 2);
      g.stroke();
    }
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.moveTo(w / 2, hh / 2);
      g.lineTo(w / 2 + Math.cos((i * Math.PI) / 4) * (w / 2 - 3), hh / 2 + Math.sin((i * Math.PI) / 4) * (w / 2 - 3));
      g.stroke();
    }
  });
  const disc = add(root, new THREE.CircleGeometry(0.42, 24), new THREE.MeshStandardMaterial({ map: cover, transparent: true, metalness: 0.6, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0.013, 0);
  disc.rotation.x = -Math.PI / 2;
  disc.castShadow = false;
  // Steam: puffs rising, growing, drifting, fading, one after another
  const puffs: { s: THREE.Sprite; t: number; dx: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color: '#f0f0f4', transparent: true, depthWrite: false, opacity: 0 }));
    root.add(s);
    puffs.push({ s, t: i / 7 + h, dx: (((i * 37) % 11) / 11 - 0.5) * 0.6 });
  }
  root.userData.update = (_t: number, dt: number) => {
    for (const p of puffs) {
      p.t = (p.t + dt / 3.2) % 1;
      const k = p.t;
      p.s.position.set(p.dx * k + Math.sin(k * 5 + p.dx * 9) * 0.15, 0.2 + k * 2.6, 0);
      p.s.scale.setScalar(0.5 + k * 1.6);
      (p.s.material as THREE.SpriteMaterial).opacity = Math.sin(k * Math.PI) * 0.45;
    }
  };
  return root;
}

function cafe(h: number): THREE.Group {
  const root = new THREE.Group();
  const iron = mat('#2a2e34', { metalness: 0.6, roughness: 0.4 });
  add(root, new THREE.CylinderGeometry(0.04, 0.04, 0.72, 6), iron, 0, 0.36, 0.1);
  add(root, new THREE.CylinderGeometry(0.25, 0.25, 0.03, 10), iron, 0, 0.02, 0.1);
  add(root, new THREE.CylinderGeometry(0.38, 0.38, 0.04, 18), mat('#f0ece4', { roughness: 0.4 }), 0, 0.74, 0.1);
  // Cups and a plate
  add(root, new THREE.CylinderGeometry(0.05, 0.04, 0.08, 10), mat('#ffffff'), 0.12, 0.8, 0.05);
  add(root, new THREE.CylinderGeometry(0.05, 0.04, 0.08, 10), mat('#d8508a'), -0.14, 0.8, 0.18);
  add(root, new THREE.CylinderGeometry(0.11, 0.1, 0.015, 14), mat('#ffffff'), 0.02, 0.77, 0.25);
  add(root, new THREE.TorusGeometry(0.05, 0.022, 6, 12).rotateX(Math.PI / 2), mat('#c8864a'), 0.02, 0.8, 0.25); // a donut
  for (const z of [-0.55, 0.75]) {
    const chair = new THREE.Group();
    chair.position.set(0, 0, z);
    chair.rotation.y = z < 0 ? 0 : Math.PI;
    root.add(chair);
    add(chair, new THREE.BoxGeometry(0.4, 0.04, 0.4), mat('#d8508a', { roughness: 0.5 }), 0, 0.46, 0);
    add(chair, new THREE.BoxGeometry(0.4, 0.4, 0.04), mat('#d8508a', { roughness: 0.5 }), 0, 0.68, -0.19);
    for (const [x, zz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) add(chair, new THREE.CylinderGeometry(0.015, 0.015, 0.46, 4), iron, x, 0.23, zz);
  }
  // The umbrella: a pole and a striped canopy
  add(root, new THREE.CylinderGeometry(0.025, 0.025, 2.3, 6), iron, 0, 1.15, 0.1);
  const stripes = tex('umbrella', 128, 16, (g, w, hh) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? '#fff6e0' : '#d8508a';
      g.fillRect((i * w) / 16, 0, w / 16, hh);
    }
  });
  add(root, new THREE.ConeGeometry(1.15, 0.45, 16, 1, true), new THREE.MeshStandardMaterial({ map: stripes, side: THREE.DoubleSide, roughness: 0.8 }), 0, 2.3, 0.1);
  void h;
  return root;
}

function busstop(): THREE.Group {
  const root = new THREE.Group();
  const frame = mat('#3a3e44', { metalness: 0.6, roughness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: '#bfe4ff', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.3, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, z] of [[-1.4, -0.7], [1.4, -0.7], [-1.4, 0.55], [1.4, 0.55]]) add(root, new THREE.BoxGeometry(0.06, 2.4, 0.06), frame, x, 1.2, z);
  add(root, new THREE.BoxGeometry(3.0, 0.08, 1.45), frame, 0, 2.42, -0.07);
  const back = add(root, new THREE.PlaneGeometry(2.8, 1.9), glass, 0, 1.25, -0.72);
  back.castShadow = false;
  // A side panel: an advert, lit
  const ad = tex('ad', 96, 160, (g, w, hh) => {
    const gr = g.createLinearGradient(0, 0, 0, hh);
    gr.addColorStop(0, '#ff8a3a');
    gr.addColorStop(1, '#d8306a');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, hh);
    g.fillStyle = '#fff6e0';
    g.beginPath();
    g.ellipse(w / 2, hh * 0.45, 16, 34, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#d8306a';
    g.fillRect(w / 2 - 12, hh * 0.4, 24, 10);
    text(g, 'FIZZ', w / 2, 20, 14, '#fff6e0');
    text(g, 'NOW', w / 2, hh - 30, 10, '#fff6e0');
    text(g, 'DEEPER', w / 2, hh - 14, 9, '#fff6e0');
  });
  const panel = add(root, new THREE.PlaneGeometry(1.15, 1.9), new THREE.MeshStandardMaterial({ map: ad, emissive: '#ffffff', emissiveMap: ad, emissiveIntensity: 0.4, side: THREE.DoubleSide }), -1.4, 1.25, -0.08);
  panel.rotation.y = Math.PI / 2;
  // The bench in it
  add(root, new THREE.BoxGeometry(2.2, 0.06, 0.38), mat('#9a6a3a', { roughness: 0.8 }), 0, 0.48, -0.45);
  for (const x of [-0.9, 0.9]) add(root, new THREE.BoxGeometry(0.06, 0.48, 0.3), frame, x, 0.24, -0.45);
  // The stop's sign, at the kerb
  add(root, new THREE.CylinderGeometry(0.04, 0.04, 2.8, 6), frame, 1.6, 1.4, 0.75);
  const sign = tex('busstop', 64, 64, (g, w, hh) => {
    g.fillStyle = '#2a7ac8';
    g.beginPath();
    g.arc(w / 2, hh / 2, w / 2 - 1, 0, Math.PI * 2);
    g.fill();
    text(g, 'BUS', w / 2, hh * 0.38, 11, '#ffffff');
    text(g, '8', w / 2, hh * 0.68, 14, '#ffd23f');
  });
  const disc = add(root, new THREE.CircleGeometry(0.32, 20), new THREE.MeshStandardMaterial({ map: sign, side: THREE.DoubleSide }), 1.6, 2.65, 0.75);
  disc.rotation.y = Math.PI / 2;
  return root;
}

/** The eaten street's size (x across, z along), for the `gap` prop: placed in its middle. */
export const GAP = { x: 14, z: 10 };

function gap(): THREE.Group {
  const root = new THREE.Group();
  const W = GAP.x, D = 6;
  // A cut face: the road's layers, then its unfinished underside, wireframe, ragged at the bottom
  const face = tex('cutface', 512, 220, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const m = h / D; // pixels a metre
    const band = (y0: number, y1: number, c: string) => {
      g.fillStyle = c;
      g.fillRect(0, y0 * m, w, (y1 - y0) * m);
    };
    band(0, 0.25, '#2e3036'); // asphalt
    band(0.25, 0.7, '#7a7468'); // the base
    band(0.7, 2.3, '#6a4a34'); // soil
    band(2.3, 3.0, '#4e3828');
    // Stones in it
    for (let i = 0; i < 140; i++) {
      g.fillStyle = ['#8a8070', '#5a4030', '#9a8a78'][i % 3];
      const x = (i * 73) % w, y = (0.3 + ((i * 37) % 100) / 100 * 2.6) * m;
      g.fillRect(x, y, 3 + (i % 4), 2 + (i % 3));
    }
    // A pipe, cut through, and a cable
    for (const [px, r, c] of [[0.22, 0.32, '#5a6a78'], [0.68, 0.16, '#d86a2a']] as const) {
      g.fillStyle = c;
      g.beginPath();
      g.arc(px * w, 1.5 * m, r * m, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#111';
      g.beginPath();
      g.arc(px * w, 1.5 * m, r * m * 0.65, 0, Math.PI * 2);
      g.fill();
    }
    // Below: nothing finished, a wireframe grid, ragged, fading
    g.strokeStyle = 'rgba(127,232,255,0.7)';
    g.lineWidth = 1.5;
    for (let x = 0; x <= w; x += m / 2) {
      g.beginPath();
      g.moveTo(x, 3 * m);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = 3 * m; y <= h; y += m / 2) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    // Ragged: cut away under the soil in steps (pixels), deeper and shallower
    g.globalCompositeOperation = 'destination-out';
    const step = m / 4;
    for (let x = 0; x < w; x += step) {
      const deep = 3 * m + (Math.sin(x * 0.05) * 0.5 + 0.5) * 2.4 * m * (0.4 + ((x * 13) % 7) / 10);
      g.fillRect(x, deep, step, h);
    }
    g.fillStyle = (() => {
      const f = g.createLinearGradient(0, 3 * m, 0, h);
      f.addColorStop(0, 'rgba(0,0,0,0)');
      f.addColorStop(1, 'rgba(0,0,0,0.9)');
      return f;
    })();
    g.fillRect(0, 3 * m, w, h);
    g.globalCompositeOperation = 'source-over';
  });
  const faceMat = new THREE.MeshStandardMaterial({ map: face, transparent: true, alphaTest: 0.05, roughness: 0.95, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.32 });
  for (const s of [-1, 1]) {
    const f = add(root, new THREE.PlaneGeometry(W, D), faceMat, 0, -D / 2 - 0.001, s * (GAP.z / 2 - 0.01));
    f.rotation.y = s < 0 ? 0 : Math.PI;
    f.castShadow = false;
  }
  // Pixels along both edges, flickering; some breaking off and falling
  const N = 70;
  const pix = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), N);
  pix.frustumCulled = false;
  const cols = ['#ff4ad8', '#4af0ff', '#ffffff', '#a0ff6a', '#2e3036', '#6a4a34'];
  const bits = Array.from({ length: N }, (_, i) => ({
    x: (((i * 97) % 1000) / 1000 - 0.5) * W,
    side: i % 2 ? 1 : -1,
    size: 0.15 + ((i * 31) % 10) / 30,
    falls: i % 3 === 0,
    t: ((i * 53) % 100) / 100,
    speed: 0.25 + ((i * 17) % 10) / 25,
  }));
  bits.forEach((_b, i) => pix.setColorAt(i, new THREE.Color(cols[i % cols.length])));
  root.add(pix);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), e = new THREE.Euler();
  // Cables hanging off the edges, swaying
  const cables: THREE.Mesh[] = [];
  for (const [x, s, len] of [[-4.5, -1, 3.2], [2.8, -1, 2.2], [-1.5, 1, 2.8], [5.2, 1, 3.6]] as const) {
    const c = add(root, new THREE.CylinderGeometry(0.03, 0.03, len, 5).translate(0, -len / 2, 0), mat(x < 0 ? '#d86a2a' : '#222'), x, -1.5, s * (GAP.z / 2 - 0.05));
    c.userData.s = s;
    cables.push(c);
  }
  root.userData.update = (t: number, dt: number) => {
    bits.forEach((b, i) => {
      let y = 0.02 - b.size / 2 + ((i * 7) % 5) * -0.08;
      let z = b.side * (GAP.z / 2 + b.size * 0.3);
      let s = b.size;
      if (b.falls) {
        b.t = (b.t + dt * b.speed * 0.4) % 1;
        y -= b.t * b.t * 14;
        z -= b.side * b.t * 0.8;
        s *= 1 - b.t * 0.7;
      }
      const flick = Math.sin(t * (6 + (i % 5) * 3) + i) > -0.6 ? 1 : 0;
      v.set(b.x, y, z);
      q.setFromEuler(e.set(t * (b.falls ? 2 : 0) + i, i, 0));
      m4.compose(v, q, sc.setScalar(s * flick + 0.0001));
      pix.setMatrixAt(i, m4);
    });
    pix.instanceMatrix.needsUpdate = true;
    for (const c of cables) c.rotation.x = Math.sin(t * 0.9 + c.position.x) * 0.12 - (c.userData.s as number) * 0.1;
    face.offset.x = Math.sin(t * 13) > 0.97 ? 0.004 : 0; // a glitch now and then
  };
  return root;
}

/** Where the workshop was cut out: its clean cut face, the light along it, and what was left on the street. */
function cut(): THREE.Group {
  const root = new THREE.Group();
  const W = 18, EDGE = -3;
  // The cut face: the street's layers, but sheared clean, glassy, with a faint grid in it
  const face = tex('cleancut', 512, 96, (g, w, h) => {
    const m = h / 3;
    for (const [y0, y1, c] of [[0, 0.25, '#30343c'], [0.25, 0.7, '#6a6a70'], [0.7, 3, '#5a4a44']] as const) {
      g.fillStyle = c;
      g.fillRect(0, y0 * m, w, (y1 - y0) * m);
    }
    g.strokeStyle = 'rgba(127,232,255,0.35)';
    g.lineWidth = 1;
    for (let x = 0; x <= w; x += m / 2) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
    for (let y = 0; y <= h; y += m / 2) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
  });
  const f = add(root, new THREE.PlaneGeometry(W, 3), new THREE.MeshStandardMaterial({ map: face, metalness: 0.5, roughness: 0.15, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.2 }), 0, -1.5, EDGE - 0.005);
  f.rotation.y = Math.PI;
  f.castShadow = false;
  // The line of light along the cut, and under it, down the face's top
  const seamMat = new THREE.MeshBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0.9 });
  add(root, new THREE.BoxGeometry(W, 0.06, 0.1), seamMat, 0, 0.03, EDGE).castShadow = false;
  add(root, new THREE.BoxGeometry(W, 0.05, 0.08), seamMat, 0, -3, EDGE).castShadow = false;
  // A glow on the street along it
  const glowTex = tex('edgeglow', 8, 64, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(127,232,255,0.9)');
    gr.addColorStop(1, 'rgba(127,232,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 });
  const glowPlane = add(root, new THREE.PlaneGeometry(W, 1.4), glowMat, 0, 0.02, EDGE + 0.7);
  glowPlane.rotation.x = -Math.PI / 2;
  glowPlane.castShadow = false;
  // Motes, rising off it
  const motes: { s: THREE.Sprite; t: number; x: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff(), color: '#7fe8ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    root.add(sp);
    motes.push({ s: sp, t: i / 16, x: (((i * 71) % 100) / 100 - 0.5) * W });
  }
  // What was left on the street, cut through where the line ran: half the RIVET'S sign...
  const sign = tex('halfsign', 256, 64, (g, w, h) => {
    g.fillStyle = '#1c3a3a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3aa0a0';
    g.lineWidth = 4;
    g.strokeRect(3, 3, w + 10, h - 6);
    text(g, "RIVET'S", w, h * 0.42, 28, '#ff6a5a');
    text(g, 'REPAIRS · TOWING', w, h * 0.8, 11, '#bff4ff');
  });
  const half = new THREE.Group();
  half.position.set(-3.5, 0.08, EDGE + 0.9);
  half.rotation.set(-1.35, 0.35, 0.08);
  root.add(half);
  add(half, new THREE.BoxGeometry(2.5, 1.25, 0.16), new THREE.MeshStandardMaterial({ map: sign, emissive: '#ffffff', emissiveMap: sign, emissiveIntensity: 0.7 }), 0, 0, 0);
  add(half, new THREE.BoxGeometry(0.03, 1.25, 0.17), seamMat, 1.26, 0, 0).castShadow = false; // its cut end
  // ...half the tool chest, its drawers showing, cut clean...
  const chest = new THREE.Group();
  chest.position.set(4.2, 0, EDGE + 0.6);
  chest.rotation.y = -0.4;
  root.add(chest);
  add(chest, new THREE.BoxGeometry(0.55, 0.8, 0.8), mat('#c83a3a', { metalness: 0.3, roughness: 0.4 }), 0, 0.4, 0);
  for (let i = 0; i < 3; i++) add(chest, new THREE.BoxGeometry(0.02, 0.18, 0.7), mat('#d8d8e0', { metalness: 0.8 }), 0.29, 0.2 + i * 0.24, 0);
  add(chest, new THREE.PlaneGeometry(0.8, 0.8), mat('#7fe8ff', { emissive: '#7fe8ff', emissiveIntensity: 0.8 }), -0.28, 0.4, 0).rotation.y = -Math.PI / 2;
  // ...slats of the garage door, and tools
  const slat = mat('#a8adb5', { metalness: 0.5, roughness: 0.5 });
  for (let i = 0; i < 4; i++) {
    const sl = add(root, new THREE.BoxGeometry(1.8 - i * 0.3, 0.04, 0.22), slat, 0.6 + i * 0.35, 0.03 + i * 0.01, EDGE + 1.2 + i * 0.5);
    sl.rotation.y = 0.3 - i * 0.25;
  }
  const steel = mat('#c8ccd4', { metalness: 0.9, roughness: 0.25 });
  for (let i = 0; i < 6; i++) {
    const tool = new THREE.Group();
    tool.position.set(-6 + i * 2.1 + ((i * 37) % 10) / 10, 0.03, EDGE + 1.6 + ((i * 53) % 20) / 10);
    tool.rotation.y = i * 1.7;
    root.add(tool);
    add(tool, new THREE.BoxGeometry(0.06, 0.04, 0.45), i % 2 ? steel : mat('#ff6a5a'), 0, 0, 0);
    add(tool, new THREE.TorusGeometry(0.07, 0.02, 4, 8, Math.PI * 1.5).rotateX(Math.PI / 2), steel, 0, 0, 0.27);
  }
  root.userData.update = (t: number, dt: number) => {
    seamMat.opacity = 0.65 + 0.35 * Math.sin(t * 3);
    glowMat.opacity = 0.55 + 0.25 * Math.sin(t * 3);
    for (const mo of motes) {
      mo.t = (mo.t + dt / 4) % 1;
      mo.s.position.set(mo.x + Math.sin(mo.t * 6 + mo.x) * 0.3, mo.t * 4, EDGE - 0.2);
      mo.s.scale.setScalar(0.3 + mo.t * 0.2);
      (mo.s.material as THREE.SpriteMaterial).opacity = Math.sin(mo.t * Math.PI) * 0.8;
    }
  };
  return root;
}

/** The furniture for a prop id, or null if it's not one of these. `at` is where it is (for its colour). */
export function streetProp(id: string, at: { x: number; z: number }): THREE.Group | null {
  const h = hashOf(at.x, at.z);
  switch (id) {
    case 'lamppost': return lamppost(h);
    case 'lamppost-lit': return lamppost(h, true);
    case 'cut': return cut();
    case 'hydrant': return hydrant();
    case 'bin': return bin();
    case 'newsbox': return newsbox();
    case 'planter': return planter(h);
    case 'bench': return bench();
    case 'car': return car(h);
    case 'crate': return crate(h);
    case 'dash': return dash();
    case 'zebra': return zebra();
    case 'signal': return signal();
    case 'dumpster': return dumpster();
    case 'scaffold': return scaffold();
    case 'manhole': return manhole(h);
    case 'cafe': return cafe(h);
    case 'busstop': return busstop();
    case 'gap': return gap();
  }
  if (id === 'tub') return tub(h);
  if (id === 'drums') return drums(h);
  if (id === 'aircon') return aircon(h);
  if (id === 'fountain') return fountain();
  if (id.startsWith('cart:')) {
    const [, w, d] = id.split(':').map(Number);
    return cart(w, d);
  }
  if (id.startsWith('crates:')) {
    const [, w, d, l] = id.split(':').map(Number);
    return crates(w, d, l);
  }
  if (id.startsWith('billboard:')) return billboard(Number(id.slice(10)));
  if (id.startsWith('shed:')) {
    const [, w, d, h] = id.split(':').map(Number);
    return shed(w, d, h);
  }
  if (id.startsWith('gateframe:')) {
    const [, w, h] = id.split(':').map(Number);
    return gateFrame(w, h);
  }
  if (id.startsWith('gasholder:')) {
    const [, size, tall] = id.split(':').map(Number);
    return gasholder(size, tall);
  }
  if (id.startsWith('neonsign:')) {
    const [, label, pattern, legs, colour] = id.split(':');
    return neonSign(label, pattern, Number(legs), colour);
  }
  if (id.startsWith('roof:')) return rooftop(id.slice(5), h);
  if (id === 'stall') return stall(h);
  if (id.startsWith('canopy:')) return canopy(id.slice(7));
  if (id.startsWith('blade:')) {
    const [, label, colour] = id.split(':');
    return blade(label, colour ?? '#c83a3a');
  }
  return null;
}

/** Props that stand on the street whatever's under them (the car and the crates wrap their blocks). */
export const ON_STREET = new Set(['car', 'crate']);
