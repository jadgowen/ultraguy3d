// The Hauler's hold, dressed as the inside of a flying repair rig: the bare grid room (src/levels/hauler.ts)
// gets riveted hull plating over steel panels, hull ribs up the walls and across the ceiling, portholes
// down both sides looking out on the coast, the cab up front (a wide windscreen over the sea, a console of
// screens, a turning radar, throttles), pipes and LED strips overhead, tread-plate decking, Rivet's bench,
// pegboard and tool chest brought over from the workshop, a wall of monitors by the mission table, a parts
// rack, crew lockers, crates under a cargo net, and at the open back the ramp: hazard stripes, hydraulic
// rams and two amber beacons turning. After the Depth Works, Rivet's Viewport Gun on the bench, propped on a
// sorting cube, its two rings glowing (shown by setBenchGun in src/render/story.ts). Nothing here is solid: it all sits against the walls, the ceiling
// and the corners, clear of where you walk.
import * as THREE from 'three';
import {
  type M,
  benchDressing,
  blueprintTexture,
  box,
  canvasTex,
  cladWall,
  column,
  crateTexture,
  cyl,
  hazardTexture,
  lit,
  partsRack,
  pegboard,
  plane,
  rng,
  screenTexture,
  std,
  toolChest,
  uvs,
  wainscotTexture,
  wallFrame,
} from './shop';

/** The hold's inside, round the prop's origin (its middle, on the floor). */
export interface HoldRoom {
  halfX: number;
  halfZ: number;
  ceiling: number;
  /** Rivet's bench: its middle and its top (a 2 m square). */
  bench: { x: number; z: number; top: number };
  /** The open back: its half width, and how far the ramp runs out past the back wall. */
  ramp: { halfX: number; depth: number };
}

// --- Textures ---

/** Out of the windows: a bright coast. Sky, clouds, a far headland, the sea, a strip of beach. */
function coastTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 256, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, '#2f7ee0');
    sky.addColorStop(1, '#c8f0ff');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const r = rng(41);
    // Clouds: soft lumps
    for (let i = 0; i < 14; i++) {
      const cx = r() * w, cy = 20 + r() * 90, s = 14 + r() * 26;
      g.fillStyle = `rgba(255,255,255,${0.55 + r() * 0.35})`;
      for (let k = 0; k < 5; k++) {
        g.beginPath();
        g.ellipse(cx + (k - 2) * s * 0.7, cy + Math.sin(k * 1.7) * s * 0.2, s, s * 0.55, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    // A headland, far off, blue with distance
    g.fillStyle = '#8ab8c8';
    g.beginPath();
    g.moveTo(0, h * 0.62);
    for (let x = 0; x <= w * 0.45; x += 8) g.lineTo(x, h * 0.62 - Math.max(0, Math.sin((x / w) * Math.PI * 2.2) * 26 + Math.sin(x * 0.05) * 4));
    g.lineTo(w * 0.45, h * 0.62);
    g.fill();
    // The sea, glittering
    const sea = g.createLinearGradient(0, h * 0.62, 0, h * 0.82);
    sea.addColorStop(0, '#3ab0d0');
    sea.addColorStop(1, '#1f86a8');
    g.fillStyle = sea;
    g.fillRect(0, h * 0.62, w, h * 0.2);
    for (let i = 0; i < 120; i++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.4})`;
      g.fillRect(r() * w, h * 0.63 + r() * h * 0.18, 4 + r() * 14, 1);
    }
    // Surf, and the beach
    g.fillStyle = '#e8fbff';
    g.fillRect(0, h * 0.82, w, 3);
    g.fillStyle = '#e6cf98';
    g.fillRect(0, h * 0.82 + 3, w, h);
  });
}

/** The upper hull: Rivet's teal, plates a metre high, rows of rivets down every seam, worn. */
function hullTexture(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#3a7472';
    g.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + r() * 0.04})`;
      g.fillRect(r() * w, r() * h, 6 + r() * 30, 2 + r() * 6);
    }
    // Plate seams: across the middle and up one side (a staggered pattern from tile to tile)
    g.fillStyle = '#1f4644';
    g.fillRect(0, h / 2 - 1, w, 2);
    g.fillRect(0, h - 2, w, 2);
    g.fillRect(w / 2 - 1, 0, 2, h / 2);
    g.fillRect(0, h / 2, 2, h / 2);
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(0, h / 2 + 1, w, 1);
    g.fillRect(0, 0, w, 1);
    // Rivets along them
    const rivet = (x: number, y: number) => {
      g.fillStyle = '#244e4c';
      g.beginPath();
      g.arc(x + 0.6, y + 0.6, 2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#7ab0ac';
      g.beginPath();
      g.arc(x - 0.4, y - 0.4, 1.3, 0, Math.PI * 2);
      g.fill();
    };
    for (let x = 4; x < w; x += 8) {
      rivet(x, h / 2 - 5);
      rivet(x, h / 2 + 5);
      rivet(x, 5);
      rivet(x, h - 6);
    }
    for (let y = 9; y < h / 2 - 6; y += 8) {
      rivet(w / 2 - 6, y);
      rivet(w / 2 + 6, y);
    }
    for (let y = h / 2 + 9; y < h - 6; y += 8) {
      rivet(6, y);
      rivet(w - 5, y);
    }
  }, true);
}

/** The deck: diamond tread plate, a seam every 2 m (one tile), scuffed bright where feet go. */
function treadTexture(): THREE.CanvasTexture {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#6c727c';
    g.fillRect(0, 0, w, h);
    const r = rng(13);
    for (let i = 0; i < 50; i++) {
      g.fillStyle = `rgba(${r() < 0.6 ? '0,0,0' : '255,255,255'},${0.03 + r() * 0.05})`;
      g.beginPath();
      g.ellipse(r() * w, r() * h, 10 + r() * 30, 6 + r() * 16, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    // The raised bars, alternating
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) {
      const a = ((x + y) / 16) % 2 ? 0.7 : -0.7;
      g.save();
      g.translate(x + 8, y + 8);
      g.rotate(a);
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(-5, -0.5, 10, 3);
      g.fillStyle = 'rgba(255,255,255,0.22)';
      g.fillRect(-5, -1.5, 10, 2);
      g.restore();
    }
    g.fillStyle = '#3c4048';
    g.fillRect(0, 0, w, 3);
    g.fillRect(0, 0, 3, h);
    g.fillStyle = '#9aa0a8';
    for (const [x, y] of [[8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8], [w / 2, 8], [8, h / 2]]) {
      g.beginPath();
      g.arc(x, y, 2.5, 0, Math.PI * 2);
      g.fill();
    }
  }, true);
}

/** The ceiling: dark panels between the ribs, a vent grille here and there. */
function ceilingTexture(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#2a3036';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#1a1e22';
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, w - 3, h - 3);
    g.strokeStyle = '#3a424a';
    g.lineWidth = 1;
    g.strokeRect(5.5, 5.5, w - 11, h - 11);
    g.fillStyle = '#1a1e22';
    for (let y = 40; y < 88; y += 6) g.fillRect(40, y, 48, 3);
  }, true);
}

/** Stencilled on the bulkhead over the windscreen. */
function stencilTexture(): THREE.CanvasTexture {
  return canvasTex(512, 64, (g, w, h) => {
    g.fillStyle = '#e8b230';
    g.font = 'bold 34px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText("RIVET'S HAULER · RIG 01", w / 2, h / 2 + 2);
    // Worn: flecks of the paint gone
    const r = rng(29);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 200; i++) g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2);
  });
}

/** The radar's face: rings, a cross, blips (the sweep turns over it). */
function radarTexture(): THREE.CanvasTexture {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#04140c';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(80,255,140,0.55)';
    g.lineWidth = 2;
    for (const rr of [40, 80, 120]) {
      g.beginPath();
      g.arc(w / 2, h / 2, rr, 0, Math.PI * 2);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(w / 2, 4);
    g.lineTo(w / 2, h - 4);
    g.moveTo(4, h / 2);
    g.lineTo(w - 4, h / 2);
    g.stroke();
    g.fillStyle = '#9affc0';
    for (const [x, y] of [[170, 70], [86, 160], [190, 180]]) {
      g.beginPath();
      g.arc(x, y, 5, 0, Math.PI * 2);
      g.fill();
    }
  });
}

/** A cargo net: knotted rope in diamonds, see-through between. */
function netTexture(): THREE.CanvasTexture {
  const t = canvasTex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#d8c89a';
    g.lineWidth = 4;
    for (let k = -w; k < w * 2; k += 32) {
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + h, h);
      g.moveTo(k, 0);
      g.lineTo(k - h, h);
      g.stroke();
    }
  }, true);
  return t;
}

// --- Pieces ---

/** A round porthole in a wall frame: a view of the coast (a slice of it), glass, a thick bolted ring. */
function porthole(wall: THREE.Object3D, u: number, y: number, rad: number, coast: THREE.Texture, slice: number, ring: M, bolt: M, glass: M): void {
  const view = new THREE.Mesh(uvs(new THREE.CircleGeometry(rad, 28), 0.09, 0.55, slice, 0.3), new THREE.MeshBasicMaterial({ map: coast }));
  view.position.set(u, y, 0.03);
  wall.add(view);
  const pane = new THREE.Mesh(new THREE.CircleGeometry(rad, 28), glass);
  pane.position.set(u, y, 0.06);
  wall.add(pane);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.05, 0.07, 10, 32), ring);
  frame.position.set(u, y, 0.07);
  wall.add(frame);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    cyl(wall, 0.02, 0.02, 0.04, bolt, u + Math.cos(a) * (rad + 0.05), y + Math.sin(a) * (rad + 0.05), 0.15, 8).rotation.x = Math.PI / 2;
  }
}

/** A hull rib against a wall, floor to ceiling, with a knee bracket up where it meets the ceiling beam. */
function rib(wall: THREE.Object3D, u: number, C: number, m: M): void {
  box(wall, 0.3, C, 0.16, m, u, C / 2, 0.08);
  box(wall, 0.36, 0.1, 0.24, m, u, 0.05, 0.12); // its foot
  const knee = box(wall, 0.12, 1.0, 0.14, m, u, C - 0.5, 0.36);
  knee.rotation.x = Math.PI / 4;
}

/** A row of crew lockers, `n` of them, their doors facing +z (out from the wall), numbered. */
function lockers(n: number): THREE.Group {
  const root = new THREE.Group();
  const W = 0.66, H = 1.95, D = 0.5;
  const body = std('#4a5560', { metalness: 0.5, roughness: 0.45 });
  const door = std('#5a7e86', { metalness: 0.45, roughness: 0.4 });
  const slot = std('#1a1e22');
  const handle = std('#c8ccd2', { metalness: 0.85, roughness: 0.25 });
  box(root, n * W + 0.06, H, D, body, 0, H / 2, D / 2);
  box(root, n * W + 0.1, 0.06, D + 0.04, body, 0, H + 0.03, D / 2);
  for (let i = 0; i < n; i++) {
    const x = -(n * W) / 2 + W * (i + 0.5);
    box(root, W - 0.05, H - 0.1, 0.02, door, x, H / 2, D + 0.01);
    for (let k = 0; k < 4; k++) box(root, W * 0.55, 0.02, 0.01, slot, x, H - 0.25 - k * 0.06, D + 0.025);
    box(root, 0.03, 0.18, 0.04, handle, x + W / 2 - 0.1, H / 2, D + 0.035);
    const tag = canvasTex(64, 32, (g, w, h) => {
      g.fillStyle = '#e8e4d8';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#2a2a2a';
      g.font = 'bold 22px monospace';
      g.textAlign = 'center';
      g.fillText(String(i + 1).padStart(2, '0'), w / 2, h / 2 + 8);
    });
    plane(root, 0.16, 0.08, new THREE.MeshStandardMaterial({ map: tag, roughness: 0.9 }), x, H - 0.55, D + 0.025);
  }
  return root;
}

/** Three gas bottles chained to a wall (along local x, against z = 0). */
function gasBottles(steelLight: M): THREE.Group {
  const root = new THREE.Group();
  for (const [i, col] of ['#2f7a3a', '#8a929a', '#3a5a9a'].entries()) {
    const x = (i - 1) * 0.3;
    const m = std(col, { metalness: 0.4, roughness: 0.4 });
    cyl(root, 0.13, 0.13, 1.25, m, x, 0.625, 0.18);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), m);
    dome.position.set(x, 1.25, 0.18);
    root.add(dome);
    cyl(root, 0.04, 0.05, 0.14, steelLight, x, 1.42, 0.18, 10);
  }
  box(root, 1.0, 0.04, 0.04, steelLight, 0, 0.95, 0.33);
  return root;
}

// --- The hold ---

/** The whole dressing, round the hold's middle. `update` runs the radar, the screens, the lights and the beacons. */
/** Rivet's Viewport Gun, put down: a pale body, a barrel, a grip, two rings at the muzzle (green, magenta),
 *  lying on one of the Works' sorting cubes. Its rings' materials, to pulse. */
function benchGun(): { root: THREE.Group; rings: THREE.MeshStandardMaterial[] } {
  const g = new THREE.Group();
  // The cube: dark, its edges amber
  const cubeMat = std('#2a2e36', { metalness: 0.4, roughness: 0.5 });
  box(g, 0.3, 0.3, 0.3, cubeMat, 0, 0.15, 0);
  const edge = lit('#ffa030', 0.9);
  for (const [w, h, d, x, y, z] of [
    [0.31, 0.02, 0.02, 0, 0.3, 0.15], [0.31, 0.02, 0.02, 0, 0.3, -0.15], [0.02, 0.02, 0.31, 0.15, 0.3, 0], [0.02, 0.02, 0.31, -0.15, 0.3, 0],
    [0.02, 0.3, 0.02, 0.15, 0.15, 0.15], [0.02, 0.3, 0.02, -0.15, 0.15, 0.15], [0.02, 0.3, 0.02, 0.15, 0.15, -0.15], [0.02, 0.3, 0.02, -0.15, 0.15, -0.15],
  ] as const) box(g, w, h, d, edge, x, y, z);
  // The gun, lying on it, pointing along x
  const gun = new THREE.Group();
  gun.position.set(0.02, 0.38, 0);
  gun.rotation.y = 0.5;
  g.add(gun);
  const shell = std('#e8ecef', { metalness: 0.3, roughness: 0.35 });
  const dark = std('#2a3038', { metalness: 0.5, roughness: 0.4 });
  box(gun, 0.36, 0.1, 0.12, shell, 0, 0, 0);
  box(gun, 0.08, 0.14, 0.06, dark, -0.1, -0.1, 0).rotation.z = 0.35; // the grip
  cyl(gun, 0.035, 0.04, 0.2, dark, 0.26, 0.01, 0, 10).rotation.z = Math.PI / 2;
  const rings: THREE.MeshStandardMaterial[] = [];
  for (const [x, col] of [[0.3, '#5cff9a'], [0.37, '#ff5cc8']] as const) {
    const m = std(col, { emissive: col, emissiveIntensity: 1.2 });
    rings.push(m);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 8, 20), m);
    r.position.set(x, 0.01, 0);
    r.rotation.y = Math.PI / 2;
    gun.add(r);
  }
  box(gun, 0.1, 0.02, 0.13, lit('#9adfff', 0.8), -0.02, 0.06, 0); // its readout
  return { root: g, rings };
}

/** `outside`: the light on what's through its windows. */
export function haulerHold(room: HoldRoom, outside = '#ffffff'): { root: THREE.Group; update: (t: number, dt: number) => void; gun: THREE.Object3D } {
  const root = new THREE.Group();
  const { halfX: X, halfZ: Z, ceiling: C } = room;
  const RX = room.ramp.halfX, RD = room.ramp.depth;
  const steel = std('#3a424c', { metalness: 0.6, roughness: 0.4 });
  const steelLight = std('#6a747e', { metalness: 0.6, roughness: 0.35 });
  const ribMat = std('#2e5a58', { metalness: 0.55, roughness: 0.45 });
  const yellow = std('#e8b230', { roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: '#a8d8ff', transparent: true, opacity: 0.16, metalness: 0.9, roughness: 0.05, depthWrite: false });
  const coast = coastTexture();
  const hull = hullTexture();
  const wains = wainscotTexture();
  const hazard = hazardTexture();
  const print = blueprintTexture();

  // Walls: steel panels to a yellow bumper rail, riveted hull plating above
  const north = wallFrame(root, 0, -Z, 0);
  const south = wallFrame(root, 0, Z, Math.PI); // along it: -x
  const west = wallFrame(root, -X, 0, Math.PI / 2); // along it: -z
  const east = wallFrame(root, X, 0, -Math.PI / 2); // along it: +z
  cladWall(north, X * 2, C, hull, wains, yellow);
  cladWall(south, X * 2, C, hull, wains, yellow, [[-RX, RX]]);
  cladWall(west, Z * 2, C, hull, wains, yellow);
  cladWall(east, Z * 2, C, hull, wains, yellow);
  // ...and the ramp's sides, out past the back wall
  const rampL = wallFrame(root, -RX, Z + RD / 2, Math.PI / 2);
  const rampR = wallFrame(root, RX, Z + RD / 2, -Math.PI / 2);
  cladWall(rampL, RD, C, hull, wains, yellow);
  cladWall(rampR, RD, C, hull, wains, yellow);
  for (const [x, z] of [[-X, -Z], [X, -Z], [-X, Z], [X, Z]]) {
    box(root, 0.3, C, 0.3, ribMat, x - Math.sign(x) * 0.15, C / 2, z - Math.sign(z) * 0.15);
  }

  // Hull ribs: up both walls and across the ceiling
  const RIBS = [-6.5, -4, 0, 3, 7.6];
  for (const z of RIBS) {
    rib(west, -z, C, ribMat);
    rib(east, z, C, ribMat);
    box(root, X * 2, 0.24, 0.3, ribMat, 0, C - 0.12, z);
    box(root, X * 2, 0.04, 0.34, steel, 0, C - 0.26, z); // its lower flange
  }

  // Portholes down both sides, between the ribs, high (over the racks and lockers)
  const bolt = std('#c8ccd2', { metalness: 0.85, roughness: 0.25 });
  const PORTS = [-5.25, -2, 1.5, 5.3];
  for (const [i, z] of PORTS.entries()) {
    porthole(west, -z, 3.3, 0.36, coast, 0.1 + i * 0.12, steel, bolt, glass);
    porthole(east, z, 3.3, 0.36, coast, 0.55 + i * 0.1, steel, bolt, glass);
  }

  // Ceiling: dark panels, LED strips down it, pipes along both sides on brackets
  const ceilTex = ceilingTexture();
  const ceil = new THREE.Mesh(uvs(new THREE.PlaneGeometry(X * 2, Z * 2 + RD), X, (Z * 2 + RD) / 2), new THREE.MeshStandardMaterial({ map: ceilTex, roughness: 0.8, metalness: 0.3 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, C - 0.02, RD / 2);
  root.add(ceil);
  const led = lit('#eaf6ff', 1.6);
  for (const x of [-2.6, 2.6]) {
    box(root, 0.3, 0.04, Z * 2 - 0.6, std('#c8ccd2', { metalness: 0.5 }), x, C - 0.04, 0);
    box(root, 0.22, 0.02, Z * 2 - 0.8, led, x, C - 0.07, 0);
  }
  for (const [s, x0] of [[-1, -5.3], [1, 5.3]] as const) {
    for (const [k, col, rr] of [[0, '#d8501a', 0.09], [1, '#e8b230', 0.06], [2, '#3a6ad8', 0.05]] as const) {
      const pipe = cyl(root, rr, rr, Z * 2, std(col, { metalness: 0.5, roughness: 0.4 }), x0 + s * k * 0.26, C - 0.45, 0, 12);
      pipe.rotation.x = Math.PI / 2;
    }
    for (const z of RIBS) box(root, 0.8, 0.04, 0.06, steel, x0 + s * 0.26, C - 0.56, z);
    for (const z of RIBS) box(root, 0.04, 0.3, 0.06, steel, x0 + s * 0.26, C - 0.4, z);
  }

  // Deck: tread plate over the whole hold and out down the ramp
  const deck = new THREE.Mesh(
    uvs(new THREE.PlaneGeometry(X * 2, Z * 2), X, Z),
    new THREE.MeshStandardMaterial({ map: treadTexture(), roughness: 0.55, metalness: 0.45, polygonOffset: true, polygonOffsetFactor: -1 }),
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = 0.004;
  deck.receiveShadow = true;
  root.add(deck);
  const ramp = new THREE.Mesh(uvs(new THREE.PlaneGeometry(RX * 2, RD), RX, RD / 2), deck.material);
  ramp.rotation.x = -Math.PI / 2;
  ramp.position.set(0, 0.004, Z + RD / 2);
  ramp.receiveShadow = true;
  root.add(ramp);
  const hazFloor = new THREE.MeshStandardMaterial({ map: hazard, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
  const stripe = (x: number, z: number, len: number, along: 'x' | 'z', wdt = 0.2) => {
    const p = new THREE.Mesh(uvs(new THREE.PlaneGeometry(len, wdt), len * 2, 1), hazFloor);
    p.rotation.set(-Math.PI / 2, 0, along === 'z' ? Math.PI / 2 : 0);
    p.position.set(x, 0.008, z);
    p.receiveShadow = true;
    root.add(p);
  };
  stripe(0, Z + RD - 0.2, RX * 2, 'x', 0.36); // the ramp's lip
  for (const s of [-1, 1]) stripe(s * (RX - 0.12), Z + RD / 2, RD, 'z');
  const paint = new THREE.MeshStandardMaterial({ color: '#e8b830', roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const x of [-1.6, 1.6]) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 7), paint);
    l.rotation.x = -Math.PI / 2;
    l.position.set(x, 0.008, 4.5);
    root.add(l);
  }

  // The cab: a wide windscreen over the coast, a console of screens under it, the rig's name over it
  const W = 4.6, WY = 1.3, WH = 2.3;
  {
    const view = new THREE.Mesh(uvs(new THREE.PlaneGeometry(W, WH), 0.42, 1, 0.3, 0), new THREE.MeshBasicMaterial({ map: coast }));
    view.position.set(0, WY + WH / 2, 0.04);
    north.add(view);
    plane(north, W, WH, glass, 0, WY + WH / 2, 0.09);
    const t = 0.14;
    box(north, W + t * 2, t, 0.2, steel, 0, WY + WH + t / 2, 0.1);
    box(north, W + t * 2, t, 0.2, steel, 0, WY - t / 2, 0.1);
    for (const s of [-1, 1]) {
      box(north, t, WH, 0.2, steel, s * (W / 2 + t / 2), WY + WH / 2, 0.1);
      box(north, 0.08, WH, 0.12, steel, s * (W / 6), WY + WH / 2, 0.1); // the mullions: three panes
      const corner = box(north, 0.5, 0.14, 0.2, steel, s * (W / 2 - 0.16), WY + WH - 0.16, 0.1); // chamfered top corners
      corner.rotation.z = -s * Math.PI / 4;
    }
    // A wiper, parked
    const wiper = box(north, 1.3, 0.03, 0.03, std('#1a1a1a'), -0.9, WY + 0.25, 0.13);
    wiper.rotation.z = 0.25;
    const name = plane(north, 3.4, 0.42, new THREE.MeshStandardMaterial({ map: stencilTexture(), transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }), 0, C - 0.45, 0.03);
    name.receiveShadow = false;
  }
  const consoleAt = new THREE.Group();
  consoleAt.position.set(0, 0, -Z);
  root.add(consoleAt);
  const dash = std('#22282e', { metalness: 0.5, roughness: 0.45 });
  box(consoleAt, W, 0.9, 0.55, dash, 0, 0.45, 0.3);
  box(consoleAt, W + 0.06, 0.04, 0.6, steel, 0, 0.92, 0.32);
  // Its front: a lit strip, panels with vents
  box(consoleAt, W - 0.2, 0.025, 0.01, lit('#3fc8e8', 1.2), 0, 0.8, 0.58);
  for (let k = 0; k < 4; k++) {
    const x = -W / 2 + (W / 4) * (k + 0.5);
    box(consoleAt, W / 4 - 0.1, 0.6, 0.01, std('#2c343c', { metalness: 0.5, roughness: 0.4 }), x, 0.4, 0.58);
    for (let v = 0; v < 5; v++) box(consoleAt, 0.5, 0.025, 0.012, std('#14181c'), x, 0.2 + v * 0.06, 0.585);
  }
  const slope = new THREE.Group();
  slope.position.set(0, 0.94, 0.36);
  slope.rotation.x = -0.95;
  consoleAt.add(slope);
  box(slope, W, 0.5, 0.05, dash, 0, 0.25, -0.03);
  // Its screens: the radar in the middle, readouts either side
  const radar = new THREE.Mesh(new THREE.CircleGeometry(0.2, 32), new THREE.MeshBasicMaterial({ map: radarTexture() }));
  radar.position.set(0, 0.25, 0.005);
  slope.add(radar);
  const sweepMat = new THREE.MeshBasicMaterial({ color: '#5aff9a', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
  const sweep = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16, 0, 0.7), sweepMat);
  sweep.position.set(0, 0.25, 0.008);
  slope.add(sweep);
  const radarRim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.015, 6, 32), steelLight);
  radarRim.position.set(0, 0.25, 0.01);
  slope.add(radarRim);
  /** The screens of code: they scroll. */
  const screens: THREE.CanvasTexture[] = [];
  for (const [x, kind] of [[-0.75, 'graph'], [0.75, 'code'], [-1.6, 'diag']] as const) {
    const tex = screenTexture(kind);
    if (kind === 'code') screens.push(tex);
    box(slope, 0.66, 0.4, 0.03, std('#111418'), x, 0.25, 0);
    plane(slope, 0.6, 0.34, new THREE.MeshBasicMaterial({ map: tex }), x, 0.25, 0.017);
  }
  // Rows of buttons, blinking
  const btnOn = [lit('#3fff8a', 2), lit('#ffb02a', 2), lit('#ff4a3a', 2), lit('#3fc8ff', 2)];
  const btnOff = std('#2a3036');
  const buttons: THREE.Mesh[] = [];
  for (let row = 0; row < 3; row++) for (let k = 0; k < 6; k++) {
    buttons.push(box(slope, 0.05, 0.035, 0.02, btnOff, 1.3 + k * 0.1, 0.12 + row * 0.12, 0.01));
  }
  // The throttles, on the flat in front, and a grab rail
  for (const [i, x] of [-0.35, -0.2].entries()) {
    const lever = cyl(consoleAt, 0.015, 0.015, 0.32, steelLight, x, 1.08, 0.42, 8);
    lever.rotation.x = -0.3 - i * 0.25;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), std(i ? '#d83a3a' : '#1a1a1a'));
    knob.position.set(x, 1.23, 0.42 - Math.sin(0.3 + i * 0.25) * 0.16);
    consoleAt.add(knob);
  }
  box(consoleAt, 0.3, 0.04, 0.18, steel, -0.27, 0.95, 0.42);
  const rail = cyl(consoleAt, 0.02, 0.02, W - 0.2, steelLight, 0, 0.98, 0.64, 8);
  rail.rotation.z = Math.PI / 2;
  // The console's glow on the bulkhead
  const consoleLight = new THREE.PointLight('#7fe8ff', 1.5, 4, 1.6);
  consoleLight.position.set(0, 1.4, -Z + 0.9);
  root.add(consoleLight);

  // West wall, by Rivet's bench: his pegboard and tool chest, brought over from the workshop
  pegboard(west, -room.bench.z, steel);
  const chest = toolChest(steel, steelLight);
  chest.position.set(-X + 0.36, 0, room.bench.z - 0.2);
  root.add(chest);
  const bench = benchDressing(steel, steelLight, print);
  bench.position.set(room.bench.x, room.bench.top, room.bench.z);
  root.add(bench);
  // ...and after the Works, the Viewport Gun on it (hidden till then)
  const vg = benchGun();
  vg.root.position.set(-0.45, 0.05, 0.4);
  vg.root.rotation.y = 0.3;
  vg.root.visible = false;
  bench.add(vg.root);

  // West wall, up front: gas bottles; further back: the crew lockers
  const bottles = gasBottles(steelLight);
  bottles.position.set(-X, 0, -7.3);
  bottles.rotation.y = Math.PI / 2;
  root.add(bottles);
  const locks = lockers(5);
  locks.position.set(-X + 0.02, 0, 5.55);
  locks.rotation.y = Math.PI / 2;
  root.add(locks);

  // East wall, up front: the parts rack; by the mission table, a bank of monitors on arms
  const parts = partsRack(3.2);
  parts.position.set(-6.25, 0, 0.03);
  east.add(parts);
  for (const [i, kind] of (['diag', 'graph', 'code'] as const).entries()) {
    const tex = screenTexture(kind);
    if (kind === 'code') screens.push(tex);
    const mon = new THREE.Group();
    mon.position.set(-2 + (i - 1) * 0.95, 2.15, 0.32);
    mon.rotation.y = (1 - i) * 0.18;
    east.add(mon);
    box(mon, 0.86, 0.54, 0.04, std('#111418'), 0, 0, 0);
    plane(mon, 0.8, 0.48, new THREE.MeshBasicMaterial({ map: tex }), 0, 0, 0.022);
    box(mon, 0.08, 0.08, 0.3, steel, 0, 0, -0.17); // its arm
  }
  box(east, 3.1, 0.1, 0.05, steel, -2, 2.15, 0.04); // the arms' rail

  // East wall, further back: crates under a cargo net, strapped down
  const crate = (x: number, y: number, z: number, s: number, label: string, yaw: number) => {
    const m = new THREE.MeshStandardMaterial({ map: crateTexture(label), roughness: 0.95 });
    box(root, s, s, s, m, x, y + s / 2, z).rotation.y = yaw;
  };
  crate(X - 0.55, 0, 3.9, 0.9, 'BOLTS', 0.04);
  crate(X - 0.55, 0, 4.85, 0.9, 'SPARES', -0.03);
  crate(X - 0.5, 0.9, 4.4, 0.8, 'RATIONS', 0.08);
  crate(X - 0.5, 0, 5.85, 0.8, 'CABLE', -0.06);
  crate(X - 0.45, 0, 6.85, 0.6, 'FRAGILE', 0.15); // (out from under the net)
  const net = new THREE.MeshStandardMaterial({ map: netTexture(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 });
  const netFace = new THREE.Mesh(uvs(new THREE.PlaneGeometry(2.6, 1.9), 2.6, 1.9), net);
  netFace.rotation.y = -Math.PI / 2;
  netFace.position.set(X - 1.03, 0.95, 4.85);
  root.add(netFace);
  const netTop = new THREE.Mesh(uvs(new THREE.PlaneGeometry(1.0, 2.6), 1.0, 2.6), net);
  netTop.rotation.x = -Math.PI / 2;
  netTop.position.set(X - 0.52, 1.72, 4.85);
  root.add(netTop);
  for (const z of [3.6, 6.1]) {
    box(root, 0.06, 0.06, 0.1, steelLight, X - 1.05, 0.05, z); // the tie-down rings in the deck
    box(east, 0.12, 0.12, 0.1, steelLight, z, 1.9, 0.06);
  }
  for (const z of [4.2, 5.5]) {
    const strap = box(root, 0.05, 1.9, 0.08, yellow, X - 1.06, 0.95, z);
    strap.rotation.x = z < 5 ? 0.12 : -0.12;
  }

  // Back corners: gas bottles by the east, a fire extinguisher and a breaker panel on the back wall
  const bottles2 = gasBottles(steelLight);
  bottles2.position.set(X - 0.9, 0, Z);
  bottles2.rotation.y = Math.PI;
  root.add(bottles2);
  // (along the back wall u = -x: these are on the west side of the opening)
  cyl(south, 0.09, 0.09, 0.5, std('#d8201a', { roughness: 0.35 }), RX + 0.6, 0.75, 0.14, 14);
  cyl(south, 0.03, 0.04, 0.1, std('#222'), RX + 0.6, 1.05, 0.14, 8);
  plane(south, 0.3, 0.3, new THREE.MeshStandardMaterial({ color: '#d8201a', emissive: '#801010', emissiveIntensity: 0.4 }), RX + 0.6, 1.55, 0.03);
  box(south, 0.7, 0.9, 0.14, std('#9aa2aa', { metalness: 0.5 }), X - 0.7, 2.2, 0.08);
  box(south, 0.04, 0.12, 0.02, std('#ffd23f'), X - 0.7, 2.55, 0.16);
  crate(-X + 0.5, 0, Z - 0.75, 0.8, 'PARTS', 0.1);

  // The ramp: a striped header over the opening, hydraulic rams down its sides, an amber beacon either side
  const header = new THREE.Mesh(uvs(new THREE.BoxGeometry(RX * 2, 0.36, 0.3), RX * 4, 1), new THREE.MeshStandardMaterial({ map: hazard, roughness: 0.6 }));
  header.position.set(0, C - 0.18, Z + RD - 0.15);
  root.add(header);
  for (const s of [-1, 1]) {
    const x = s * (RX - 0.16);
    const from = new THREE.Vector3(x, 0.3, Z + RD - 0.3), to = new THREE.Vector3(x, C - 0.5, Z + 0.4);
    const d = to.clone().sub(from);
    const outer = cyl(root, 0.09, 0.09, d.length() * 0.55, std('#2a2e34', { metalness: 0.6 }), 0, 0, 0, 12);
    outer.position.copy(from).addScaledVector(d, 0.275);
    outer.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    const rod = cyl(root, 0.045, 0.045, d.length() * 0.5, std('#e0e4ea', { metalness: 0.9, roughness: 0.15 }), 0, 0, 0, 10);
    rod.position.copy(from).addScaledVector(d, 0.75);
    rod.quaternion.copy(outer.quaternion);
    box(root, 0.1, 0.2, 0.2, steel, x, from.y, from.z);
    box(root, 0.1, 0.2, 0.2, steel, x, to.y, to.z);
  }
  const beacons: { lamp: THREE.Mesh; reflector: THREE.Object3D; light: THREE.PointLight }[] = [];
  for (const s of [-1, 1]) {
    const at = new THREE.Vector3(s * (RX - 0.35), C - 0.5, Z + RD - 0.25);
    cyl(root, 0.11, 0.12, 0.06, steel, at.x, at.y - 0.03, at.z, 14);
    const lampMesh = cyl(root, 0.09, 0.1, 0.16, lit('#ffa020', 2.2), at.x, at.y + 0.08, at.z, 14);
    const reflector = new THREE.Group();
    reflector.position.set(at.x, at.y + 0.08, at.z);
    root.add(reflector);
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 0.14),
      new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    beam.position.x = 0.6;
    reflector.add(beam);
    const light = new THREE.PointLight('#ffa030', 0, 5, 1.6);
    light.position.copy(at);
    root.add(light);
    beacons.push({ lamp: lampMesh, reflector, light });
  }

  // A column either side of the opening, where the ramp's hinged
  for (const s of [-1, 1]) column(wallFrame(root, s * RX, Z, Math.PI), 0, C, ribMat);

  const update = (t: number) => {
    sweep.rotation.z = -t * 1.6;
    for (let i = 0; i < buttons.length; i++) {
      const on = Math.sin(t * (0.9 + (i % 5) * 0.7) + i * 1.7) > 0.1;
      buttons[i].material = on ? btnOn[i % 4] : btnOff;
    }
    for (const [i, s] of screens.entries()) s.offset.y = (t * (0.1 + i * 0.03)) % 1;
    for (const [i, b] of beacons.entries()) {
      b.reflector.rotation.y = t * 4 + i * Math.PI;
      const flash = 0.5 + 0.5 * Math.sin(t * 8 + i * Math.PI);
      b.light.intensity = flash * 3;
      (b.lamp.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.2 + flash * 1.4;
    }
    consoleLight.intensity = 1.3 + Math.sin(t * 2.3) * 0.2;
    vg.rings.forEach((m, i) => (m.emissiveIntensity = 0.9 + 0.5 * Math.sin(t * 2.4 + i * Math.PI)));
  };
  root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (m?.map === coast) m.color.set(outside); });
  return { root, update, gun: vg.root };
}
