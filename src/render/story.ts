// The story's things, drawn from primitives until they get Blender models: Rivet, Pip, Black Jared's
// food truck, the QUIK MART, the Creator's notes, the workshop's lamps, table, trophy wall and notes
// board. Plus CULL's effects on the world: ground that's only there while you look at it, and whole
// streets that get deleted, leaving only a faint outline of where they were.
import * as THREE from 'three';
import type { Block, Level, Placed } from '../game/level';
import type { Box, Vec3 } from '../game/collision';
import type { WatchState } from '../game/culling';

const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const glow = (color: string) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2 });

function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Text on a canvas, for signs. */
function signTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function signText(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string): void {
  g.font = `bold ${size}px "Press Start 2P", monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, x, y);
}

// --- Characters ---

/** Rivet: a stout teal robot mechanic, red cap, cream apron with a bolt on it, round amber lenses, an antenna with a nut. */
function rivet(): { root: THREE.Group; head: THREE.Group } {
  const root = new THREE.Group();
  const teal = mat('#3aa0a0', { metalness: 0.3 });
  const dark = mat('#226a64', { metalness: 0.3 });
  for (const x of [-0.2, 0.2]) {
    add(root, new THREE.CylinderGeometry(0.12, 0.14, 0.4, 10), dark, x, 0.2, 0);
    add(root, new THREE.BoxGeometry(0.24, 0.1, 0.34), dark, x, 0.05, -0.05);
  }
  add(root, new THREE.CylinderGeometry(0.42, 0.48, 0.8, 18), teal, 0, 0.8, 0);
  // The apron, and its bolt badge
  add(root, new THREE.BoxGeometry(0.62, 0.72, 0.04), mat('#f0e6c8', { roughness: 0.9 }), 0, 0.78, -0.46);
  const bolt = add(root, new THREE.CylinderGeometry(0.08, 0.08, 0.03, 6), mat('#ffd23f', { metalness: 0.6, roughness: 0.3 }), 0, 0.95, -0.49);
  bolt.rotation.x = Math.PI / 2;
  // Arms
  for (const s of [-1, 1]) {
    const arm = add(root, new THREE.CylinderGeometry(0.09, 0.1, 0.6, 10), teal, s * 0.55, 0.85, 0);
    arm.rotation.z = s * 0.25;
    add(root, new THREE.SphereGeometry(0.13, 12, 8), dark, s * 0.63, 0.53, 0);
  }
  const head = new THREE.Group();
  head.position.y = 1.45;
  root.add(head);
  add(head, new THREE.BoxGeometry(0.62, 0.46, 0.52), teal, 0, 0, 0);
  for (const x of [-0.15, 0.15]) {
    const rim = add(head, new THREE.TorusGeometry(0.1, 0.025, 8, 18), dark, x, 0.02, -0.27);
    rim.castShadow = false;
    const lens = add(head, new THREE.CircleGeometry(0.09, 18), glow('#ffb030'), x, 0.02, -0.265);
    lens.rotation.y = Math.PI;
  }
  add(head, new THREE.BoxGeometry(0.3, 0.05, 0.02), dark, 0, -0.14, -0.265); // mouth grille
  // The cap
  const cap = add(head, new THREE.SphereGeometry(0.34, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#d83a3a'), 0, 0.2, 0);
  cap.scale.set(1, 0.6, 0.9);
  add(head, new THREE.BoxGeometry(0.5, 0.03, 0.26), mat('#b82a2a'), 0, 0.22, -0.36);
  // The antenna and its nut
  add(head, new THREE.CylinderGeometry(0.015, 0.015, 0.36, 6), dark, 0.1, 0.55, 0.05);
  add(head, new THREE.CylinderGeometry(0.06, 0.06, 0.05, 6), mat('#9aa3ad', { metalness: 0.8, roughness: 0.3 }), 0.1, 0.74, 0.05);
  return { root, head };
}

/** Pip: a round teal drone, fins either side, a little thruster. */
function pip(): { root: THREE.Group; body: THREE.Group; fins: THREE.Mesh[]; spark: THREE.Mesh } {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  add(body, new THREE.SphereGeometry(0.26, 20, 14), mat('#4ab8a8', { metalness: 0.2, roughness: 0.4 }));
  const face = add(body, new THREE.CircleGeometry(0.16, 20), glow('#9af0e0'), 0, 0.02, -0.255);
  face.rotation.y = Math.PI;
  for (const x of [-0.06, 0.06]) {
    const eye = add(body, new THREE.CircleGeometry(0.03, 10), new THREE.MeshBasicMaterial({ color: '#14302c' }), x, 0.04, -0.258);
    eye.rotation.y = Math.PI;
  }
  const fins: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.24, 0.04, 0);
    body.add(pivot);
    const fin = add(pivot, new THREE.BoxGeometry(0.22, 0.03, 0.16), mat('#226a64'), s * 0.11, 0, 0);
    fins.push(fin);
  }
  const spark = add(body, new THREE.ConeGeometry(0.06, 0.18, 8), new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.8 }), 0, -0.32, 0);
  spark.rotation.x = Math.PI;
  spark.castShadow = false;
  return { root, body, fins, spark };
}

// --- Props ---

/** Black Jared's food truck: black, a yellow stripe, a serving hatch and a sign on both sides. Faces -Z. */
export function truck(): THREE.Group {
  const root = new THREE.Group();
  const black = mat('#1e1e24', { metalness: 0.5, roughness: 0.35 });
  add(root, new THREE.BoxGeometry(2.0, 2.1, 3.2), black, 0, 1.55, 0.5); // the kitchen
  add(root, new THREE.BoxGeometry(2.0, 1.5, 1.3), black, 0, 1.25, -1.7); // the cab
  const glass = mat('#8fc8e8', { metalness: 0.6, roughness: 0.1 });
  add(root, new THREE.BoxGeometry(1.8, 0.6, 0.05), glass, 0, 1.6, -2.36);
  add(root, new THREE.BoxGeometry(2.04, 0.18, 4.6), mat('#ffd23f'), 0, 0.85, -0.15); // the stripe
  const tex = signTexture(256, 96, (g, w, h) => {
    g.fillStyle = '#111';
    g.fillRect(0, 0, w, h);
    signText(g, "BLACK JARED'S", w / 2, h * 0.36, 20, '#ffd23f');
    signText(g, 'HOT DOGS', w / 2, h * 0.74, 16, '#ff5a3c');
  });
  for (const s of [-1, 1]) {
    const sign = add(root, new THREE.PlaneGeometry(2.6, 0.9), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.5 }), s * 1.02, 2.2, 0.5);
    sign.rotation.y = s * Math.PI / 2;
    // The serving hatch, and its awning
    add(root, new THREE.BoxGeometry(0.03, 0.7, 1.6), mat('#ffe9b0', { emissive: '#ffb84a', emissiveIntensity: 0.5 }), s * 1.0, 1.35, 0.6);
    const awning = add(root, new THREE.BoxGeometry(0.6, 0.04, 1.8), mat('#ff5a3c'), s * 1.25, 1.78, 0.6);
    awning.rotation.z = s * -0.3;
  }
  const tyre = mat('#111', { roughness: 0.9 });
  for (const x of [-0.9, 0.9]) {
    for (const z of [-1.6, 1.4]) {
      const w = add(root, new THREE.CylinderGeometry(0.42, 0.42, 0.3, 16), tyre, x, 0.42, z);
      w.rotation.z = Math.PI / 2;
    }
  }
  // A hot dog on the roof
  const bun = add(root, new THREE.CapsuleGeometry(0.28, 1.2, 6, 12), mat('#e0a050'), 0, 2.9, 0.5);
  bun.rotation.x = Math.PI / 2;
  const dog = add(root, new THREE.CapsuleGeometry(0.16, 1.6, 6, 12), mat('#c0402a'), 0, 3.08, 0.5);
  dog.rotation.x = Math.PI / 2;
  return root;
}

// --- The Hauler ---

const UP = new THREE.Vector3(0, 1, 0);

/** A rod from a to b (a unit cylinder stretched and turned to fit). */
function strut(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
  const d = b.clone().sub(a);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.scale.set(1, Math.max(0.001, d.length()), 1);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
}

/**
 * Rivet's Hauler: a huge teal repair rig on four long legs. The body is a hollow shell (you walk in at the
 * open back: it faces -Z, the back at +Z), the cab windows up front, his name down the sides, exhaust stacks
 * and a light bar on the roof. It walks in from far off over the rooftops, then kneels where it's placed.
 */
class HaulerRig {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly legs: { thigh: THREE.Mesh; shin: THREE.Mesh; foot: THREE.Mesh; side: number; z: number; phase: number }[] = [];
  private t = -1;
  static readonly WALK = 6;
  static readonly KNEEL = 2.6;
  static readonly HIGH = 14;
  static readonly FROM = 55;

  constructor() {
    const teal = mat('#2aa8a0', { metalness: 0.5, roughness: 0.35 });
    const dark = mat('#2a3038', { metalness: 0.6, roughness: 0.4 });
    const steel = mat('#9aa3ad', { metalness: 0.85, roughness: 0.25 });
    const W = 3.1, L = 5, H = 4.9;
    const b = this.body;
    add(b, new THREE.BoxGeometry(W * 2, 1, L * 2), dark, 0, -0.95, 0); // the belly, under the deck
    add(b, new THREE.BoxGeometry(W * 2 + 0.2, 0.35, L * 2 + 0.2), teal, 0, H - 0.1, 0); // the roof
    for (const sx of [-1, 1]) add(b, new THREE.BoxGeometry(0.2, H, L * 2), teal, sx * (W - 0.1), H / 2 - 0.2, 0); // the sides
    add(b, new THREE.BoxGeometry(W * 2, H, 0.2), teal, 0, H / 2 - 0.2, -L + 0.1); // the front wall
    // The cab: a snout out front with a wide window
    add(b, new THREE.BoxGeometry(W * 2 - 0.6, 2.4, 2), teal, 0, H - 1.6, -L - 1);
    add(b, new THREE.BoxGeometry(W * 2 - 0.9, 1.0, 0.05), mat('#8fe0f0', { emissive: '#2a6a7a', metalness: 0.6, roughness: 0.1 }), 0, H - 1.3, -L - 2.02);
    // The open back: a frame, and warm light from inside
    add(b, new THREE.BoxGeometry(W * 2 + 0.2, 0.6, 0.3), mat('#f2b233'), 0, H - 0.5, L);
    for (const sx of [-1, 1]) add(b, new THREE.BoxGeometry(0.3, H, 0.3), mat('#f2b233'), sx * W, H / 2 - 0.2, L);
    const inside = new THREE.PointLight('#ffc888', 30, 14, 1.4);
    inside.position.set(0, H - 1, 0);
    b.add(inside);
    // Its name, down both sides
    const tex = signTexture(512, 96, (g, w, h) => {
      g.fillStyle = '#1e3a40';
      g.fillRect(0, 0, w, h);
      signText(g, "RIVET'S HAULER", w / 2, h / 2, 34, '#f2b233');
    });
    for (const sx of [-1, 1]) {
      const sign = add(b, new THREE.PlaneGeometry(7, 1.3), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.35 }), sx * (W + 0.02), H - 1.3, 0);
      sign.rotation.y = sx * Math.PI / 2;
    }
    // On the roof: exhaust stacks, a crane, an orange light bar
    for (const sx of [-1.8, -1.2]) add(b, new THREE.CylinderGeometry(0.18, 0.2, 1.8, 10), steel, sx, H + 0.9, -L + 1.5);
    add(b, new THREE.BoxGeometry(2.4, 0.2, 0.4), mat('#ff8a20', { emissive: '#ff6a00', emissiveIntensity: 1.2 }), 0, H + 0.2, -L - 0.4);
    const boom = add(b, new THREE.BoxGeometry(0.3, 0.3, 6), steel, 1.6, H + 1.2, 0.5);
    boom.rotation.x = 0.25;
    // Four long legs: a thigh and a shin each, and a big foot
    const rod = new THREE.CylinderGeometry(0.32, 0.26, 1, 10);
    for (const side of [-1, 1]) {
      for (const z of [-3.2, 3.2]) {
        const thigh = add(this.root, rod, steel);
        const shin = add(this.root, rod, dark);
        const foot = add(this.root, new THREE.CylinderGeometry(0.7, 0.9, 0.4, 12), teal);
        this.legs.push({ thigh, shin, foot, side, z, phase: side * z > 0 ? 0 : Math.PI });
      }
    }
    this.root.add(b);
    this.root.visible = false;
  }

  /** Starts it walking in. */
  arrive(): void {
    if (this.t < 0) this.t = 0;
  }

  /** It's walking or kneeling (not there yet). */
  get moving(): boolean {
    return this.t >= 0 && this.t < HaulerRig.WALK + HaulerRig.KNEEL;
  }

  /** Already where it's going (skips the walk). */
  park(): void {
    this.t = HaulerRig.WALK + HaulerRig.KNEEL;
    this.update(0, 0);
  }

  update(dt: number, time: number): void {
    if (this.t < 0) return;
    this.root.visible = true;
    this.t += dt;
    const walk = Math.min(1, this.t / HaulerRig.WALK);
    const kneel = Math.max(0, Math.min(1, (this.t - HaulerRig.WALK) / HaulerRig.KNEEL));
    const ease = (k: number) => k * k * (3 - 2 * k);
    // From far off (-Z), high over the rooftops, to here; then down
    const back = (1 - ease(walk)) * HaulerRig.FROM;
    const high = HaulerRig.HIGH * (1 - ease(kneel));
    const stride = walk < 1 ? back : 0;
    this.body.position.set(0, high + (walk < 1 ? Math.abs(Math.sin(stride * 0.6)) * 0.4 : 0), -back);
    this.body.rotation.z = walk < 1 ? Math.sin(stride * 0.3) * 0.03 : 0;
    for (const l of this.legs) {
      const hip = new THREE.Vector3(l.side * 3.3, this.body.position.y + 1.4, this.body.position.z + l.z);
      // Walking: feet on the ground under the body, stepping. Knelt: down in the hole, knees up high.
      const step = walk < 1 ? Math.sin(stride * 0.6 + l.phase) : 0;
      const lift = walk < 1 ? Math.max(0, Math.cos(stride * 0.6 + l.phase)) * 1.5 : 0;
      const groundY = -6 * ease(kneel);
      const foot = new THREE.Vector3(l.side * (5 - 1.5 * kneel), groundY + lift, hip.z + step * 2);
      const knee = hip.clone().lerp(foot, 0.5);
      knee.x += l.side * (2.2 + kneel * 1.2);
      knee.y += 1 + kneel * 3;
      strut(l.thigh, hip, knee);
      strut(l.shin, knee, foot);
      l.foot.position.copy(foot);
    }
    void time;
  }
}

/** The QUIK MART's front: a lit sign, a striped awning, glass doors. Faces -Z, against the wall behind it. */
function quikmart(): THREE.Group {
  const root = new THREE.Group();
  const tex = signTexture(256, 64, (g, w, h) => {
    g.fillStyle = '#1a3a8a';
    g.fillRect(0, 0, w, h);
    signText(g, 'QUIK MART', w / 2, h / 2, 26, '#ffffff');
  });
  add(root, new THREE.BoxGeometry(5, 1.1, 0.2), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.6 }), 0, 4.2, 0.9);
  const stripes = signTexture(64, 8, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#ffffff' : '#d83a3a';
      g.fillRect((i * w) / 8, 0, w / 8, h);
    }
  });
  const awning = add(root, new THREE.BoxGeometry(5.6, 0.08, 1.4), new THREE.MeshStandardMaterial({ map: stripes }), 0, 3.3, 0.4);
  awning.rotation.x = -0.25;
  add(root, new THREE.BoxGeometry(4.4, 2.6, 0.1), mat('#9fd8ff', { metalness: 0.5, roughness: 0.1, emissive: '#305070', emissiveIntensity: 0.5 }), 0, 1.3, 0.95);
  add(root, new THREE.BoxGeometry(0.1, 2.6, 0.14), mat('#ddd'), 0, 1.3, 0.92);
  return root;
}

/**
 * Rivet's garage, as you come up the street to it: placed in the middle of its bay (its opening 1 m in
 * front, +Z, under a 4 m lintel; the back wall 3 m behind). The roll-up door half up, RIVET'S over it,
 * the lights on inside: a workbench, a pegboard of tools, a hanging lamp; hazard stripes on the sill.
 */
function garage(): THREE.Group {
  const root = new THREE.Group();
  const sign = signTexture(256, 64, (g, w, h) => {
    g.fillStyle = '#1c3a3a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3aa0a0';
    g.lineWidth = 4;
    g.strokeRect(3, 3, w - 6, h - 6);
    signText(g, "RIVET'S", w / 2, h * 0.42, 28, '#ff6a5a');
    signText(g, 'REPAIRS · TOWING', w / 2, h * 0.8, 11, '#bff4ff');
  });
  add(root, new THREE.BoxGeometry(5, 1.25, 0.16), new THREE.MeshStandardMaterial({ map: sign, emissive: '#ffffff', emissiveMap: sign, emissiveIntensity: 0.55 }), 0, 5.1, 1.1);
  // The roll-up door, most of the way up, and its rails down the jambs
  const slats = signTexture(16, 64, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#8a8f98' : '#a8adb5';
      g.fillRect(0, (i * h) / 8, w, h / 8);
    }
  });
  add(root, new THREE.BoxGeometry(5.9, 0.9, 0.08), new THREE.MeshStandardMaterial({ map: slats, metalness: 0.5, roughness: 0.5 }), 0, 3.55, 0.9);
  for (const x of [-2.95, 2.95]) add(root, new THREE.BoxGeometry(0.1, 4, 0.14), mat('#5a5e66', { metalness: 0.6 }), x, 2, 0.9);
  // Hazard stripes along the sill
  const hazard = signTexture(64, 8, (g, _w, h) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? '#1a1a1a' : '#f2b233';
      g.beginPath();
      g.moveTo(i * 4 - 4, h);
      g.lineTo(i * 4, 0);
      g.lineTo(i * 4 + 4, 0);
      g.lineTo(i * 4, h);
      g.fill();
    }
  });
  add(root, new THREE.BoxGeometry(5.8, 0.03, 0.35), new THREE.MeshStandardMaterial({ map: hazard }), 0, 0.02, 0.8);
  // Inside: a workbench, a pegboard of tools over it, and a hanging lamp
  add(root, new THREE.BoxGeometry(3, 0.12, 0.9), mat('#7a5a3a'), -0.9, 0.95, -2.45);
  for (const x of [-2.25, 0.45]) add(root, new THREE.BoxGeometry(0.1, 0.9, 0.8), mat('#4a4e56'), x, 0.45, -2.45);
  add(root, new THREE.BoxGeometry(3.4, 1.5, 0.06), mat('#c8a878', { emissive: '#3a2810', emissiveIntensity: 0.6 }), -0.9, 2.1, -2.95);
  for (let i = 0; i < 5; i++) add(root, new THREE.BoxGeometry(0.08, 0.5 + (i % 2) * 0.25, 0.05), mat(['#ff6a5a', '#3aa0a0', '#d8d8e0'][i % 3], { metalness: 0.4 }), -2.2 + i * 0.6, 2.1, -2.9);
  add(root, new THREE.BoxGeometry(1.1, 0.8, 0.8), mat('#c83a3a'), 1.9, 0.4, -2.5); // a tool chest
  add(root, new THREE.CylinderGeometry(0.01, 0.01, 0.6, 4), mat('#222'), 0, 3.7, -1.2);
  const shade = add(root, new THREE.ConeGeometry(0.3, 0.25, 16, 1, true), mat('#2f5f5a', { side: THREE.DoubleSide }), 0, 3.3, -1.2);
  shade.castShadow = false;
  add(root, new THREE.SphereGeometry(0.09, 10, 8), glow('#ffd8a0'), 0, 3.2, -1.2);
  const light = new THREE.PointLight('#ffc888', 16, 9, 1.6);
  light.position.set(0, 3.05, -1.2);
  root.add(light);
  return root;
}

/** One of the Creator's notes: a page that floats and turns, glowing. */
function notePage(): THREE.Group {
  const root = new THREE.Group();
  const tex = signTexture(64, 80, (g, w, h) => {
    g.fillStyle = '#fffbe8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7a8aa8';
    for (let y = 14; y < h - 6; y += 8) g.fillRect(8, y, w - 16 - ((y * 7) % 13), 2);
    signText(g, 'C', w - 12, h - 10, 10, '#d83a3a');
  });
  add(root, new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.4 }));
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.46, 32),
    new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.7;
  root.add(ring, new THREE.PointLight('#ffe9a0', 2, 4));
  return root;
}

/** A hanging workshop lamp (at the ceiling over where it's placed). */
function lamp(): THREE.Group {
  const root = new THREE.Group();
  add(root, new THREE.CylinderGeometry(0.01, 0.01, 0.9, 4), mat('#222'), 0, 5.05, 0);
  const shade = add(root, new THREE.ConeGeometry(0.35, 0.3, 16, 1, true), mat('#2f5f5a', { side: THREE.DoubleSide }), 0, 4.5, 0);
  shade.castShadow = false;
  add(root, new THREE.SphereGeometry(0.1, 10, 8), glow('#ffd8a0'), 0, 4.38, 0);
  const light = new THREE.PointLight('#ffc888', 14, 12, 1.6);
  light.position.y = 4.25;
  root.add(light);
  return root;
}

/** The mission table's hologram: a little city turning over the bench. */
function missionTable(): { root: THREE.Group; holo: THREE.Group } {
  const root = new THREE.Group();
  add(root, new THREE.CylinderGeometry(0.6, 0.6, 0.04, 32), glow('#2a6a80'), 0, 0.03, 0);
  const holo = new THREE.Group();
  holo.position.y = 0.1;
  const lines = new THREE.LineBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0.8 });
  for (let i = 0; i < 9; i++) {
    const h = 0.12 + ((i * 37) % 7) * 0.06;
    const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.14, h, 0.14)), lines);
    box.position.set(((i % 3) - 1) * 0.22, h / 2, (Math.floor(i / 3) - 1) * 0.22);
    holo.add(box);
  }
  root.add(holo, new THREE.PointLight('#7fe8ff', 3, 4));
  return { root, holo };
}

/** A board on the wall behind (+Z is away from the wall): the trophy wall or the notes board. */
function wallBoard(kind: 'wall' | 'notes'): THREE.Group {
  const root = new THREE.Group();
  if (kind === 'wall') {
    add(root, new THREE.BoxGeometry(1.9, 1.3, 0.08), mat('#5a3a28', { roughness: 0.8 }), 0, 2.1, 0);
    const slot = mat('#2a1a12');
    for (let i = 0; i < 8; i++) {
      const s = add(root, new THREE.CylinderGeometry(0.14, 0.14, 0.04, 16), slot, -0.66 + (i % 4) * 0.44, 2.35 - Math.floor(i / 4) * 0.5, 0.05);
      s.rotation.x = Math.PI / 2;
    }
  } else {
    add(root, new THREE.BoxGeometry(1.6, 1.1, 0.06), mat('#b88a58', { roughness: 1 }), 0, 2.1, 0);
    add(root, new THREE.BoxGeometry(1.7, 1.2, 0.04), mat('#5a3a28'), 0, 2.1, -0.02);
  }
  return root;
}

// --- The lot ---

export interface StoryView {
  /** Seconds since the stage began. */
  time: number;
  dt: number;
  /** Where the player is (characters turn to look at him). */
  player: Vec3;
  /** The sim's watched ground. */
  watch: ReadonlyMap<Block, WatchState>;
  notesTaken: ReadonlySet<string>;
}

/** The story's meshes on a stage, kept in step with the sim. Everything goes under `root` (disposed with the stage). */
export class StoryMeshes {
  private readonly heads: { head: THREE.Object3D; at: Vec3 }[] = [];
  private readonly pips: (ReturnType<typeof pip> & { at: Vec3 })[] = [];
  private readonly notes = new Map<string, THREE.Group>();
  private readonly holos: THREE.Group[] = [];
  private readonly watched = new Map<Block, { solid: THREE.Mesh; ghost: THREE.LineSegments; mat: THREE.MeshStandardMaterial }>();
  private readonly grouped = new Map<string, THREE.Mesh[]>();
  private readonly props: { obj: THREE.Object3D; pos: Vec3 }[] = [];
  private truckObj: THREE.Group | null = null;
  private hauler: HaulerRig | null = null;
  private truckPath: { from: Vec3; to: Vec3[]; t: number } | null = null;
  private readonly outlineMat = new THREE.LineBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0, depthWrite: false });
  private outlines: THREE.LineSegments[] = [];
  private readonly outlinesOf = new Map<string, THREE.LineSegments[]>();
  /** Seconds since the last cull, for the outline's fade in. */
  private sinceCull = 0;

  constructor(private readonly root: THREE.Object3D, level: Level) {
    // The world's blocks, tagged by buildWorld
    root.traverse((o) => {
      const block = o.userData.block as Block | undefined;
      if (!block || !(o instanceof THREE.Mesh)) return;
      if (block.watched) {
        const m = (o.material as THREE.MeshStandardMaterial).clone();
        m.transparent = true;
        o.material = m;
        const ghost = new THREE.LineSegments(
          new THREE.EdgesGeometry(o.geometry),
          new THREE.LineBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0.45 }),
        );
        ghost.position.copy(o.position);
        ghost.visible = false;
        root.add(ghost);
        this.watched.set(block, { solid: o, ghost, mat: m });
      }
      if (block.group) {
        const list = this.grouped.get(block.group) ?? [];
        list.push(o);
        this.grouped.set(block.group, list);
      }
    });

    const place = (obj: THREE.Object3D, p: Placed) => {
      obj.position.set(p.pos.x, p.pos.y, p.pos.z);
      obj.rotation.y = p.yaw;
      root.add(obj);
      return obj;
    };
    for (const n of level.npcs ?? []) {
      if (n.id === 'rivet') {
        const r = rivet();
        place(r.root, n);
        this.heads.push({ head: r.head, at: { x: n.pos.x, y: n.pos.y + 1.45, z: n.pos.z } });
      } else if (n.id === 'pip') {
        const p = pip();
        place(p.root, n);
        this.pips.push({ ...p, at: n.pos });
      }
    }
    for (const p of level.props ?? []) {
      if (p.id === 'truck') this.truckObj = place(truck(), p) as THREE.Group;
      else if (p.id === 'quikmart') this.props.push({ obj: place(quikmart(), p), pos: p.pos });
      else if (p.id === 'lamp') place(lamp(), p);
      else if (p.id === 'garage') place(garage(), p);
      else if (p.id === 'hauler') {
        this.hauler = new HaulerRig();
        place(this.hauler.root, p);
      }
    }
    for (const n of level.notes ?? []) this.notes.set(n.id, place(notePage(), n) as THREE.Group);
    for (const it of level.interacts ?? []) {
      if (it.id === 'table') {
        const t = missionTable();
        place(t.root, it);
        this.holos.push(t.holo);
      } else if (it.id === 'wall' || it.id === 'notes') {
        // Against the wall north of it
        const b = place(wallBoard(it.id), { ...it, yaw: 0 });
        b.position.z -= 0.9;
      }
    }
  }

  /** Black Jared drives off: up the street to `to` (a path of points), facing where he's going. */
  truckEscape(to: Vec3[]): void {
    if (!this.truckObj || this.truckPath) return;
    this.truckPath = { from: this.truckObj.position.clone(), to, t: 0 };
  }

  /** Rivet's Hauler walks in over the rooftops and kneels. */
  haulerArrive(): void {
    this.hauler?.arrive();
  }

  /** ...already knelt down (coming back to the chapter later). */
  haulerParked(): void {
    this.hauler?.park();
  }

  /** It's on its way (not knelt down yet). */
  get haulerMoving(): boolean {
    return this.hauler?.moving ?? false;
  }

  /** How far the truck has to go still (0 when parked, or when there's no truck). */
  get truckDriving(): boolean {
    return this.truckPath !== null && this.truckPath.t < 1;
  }

  /** A cull group is deleted: its meshes go; a faint outline of where it was stays. */
  culled(group: string, boxes: readonly Box[]): void {
    for (const m of this.grouped.get(group) ?? []) m.visible = false;
    const over = (q: Vec3) => boxes.some((b) => q.x > b.min.x && q.x < b.max.x && q.z > b.min.z && q.z < b.max.z);
    for (const p of this.props) if (over(p.pos)) p.obj.visible = false;
    if (this.truckObj && !this.truckPath && over(this.truckObj.position)) this.truckObj.visible = false;
    for (const b of boxes) {
      const size = new THREE.Vector3(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
      const line = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z)), this.outlineMat);
      line.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
      this.root.add(line);
      this.outlines.push(line);
      this.outlinesOf.set(group, [...(this.outlinesOf.get(group) ?? []), line]);
    }
    this.sinceCull = 0;
  }

  /** Shakes a group's meshes (an island tile about to fall); 0 puts them back. */
  jiggle(group: string, amount: number): void {
    for (const m of this.grouped.get(group) ?? []) {
      const base = (m.userData.base as THREE.Vector3 | undefined) ?? (m.userData.base = m.position.clone());
      m.position.set(base.x + (Math.random() - 0.5) * amount, base.y + (Math.random() - 0.5) * amount * 0.5, base.z + (Math.random() - 0.5) * amount);
    }
  }

  /** A group is gone without a trace (a barricade shot down, a cut in the bridge). */
  gone(group: string): void {
    for (const m of this.grouped.get(group) ?? []) m.visible = false;
  }

  /** A deleted group is back (trying VERTEX's fight again): its meshes return, its outline goes. */
  restore(group: string): void {
    for (const m of this.grouped.get(group) ?? []) m.visible = true;
    for (const line of this.outlinesOf.get(group) ?? []) {
      line.removeFromParent();
      line.geometry.dispose();
      this.outlines = this.outlines.filter((l) => l !== line);
    }
    this.outlinesOf.delete(group);
  }

  /** Pip is here, or not (taken by the fog). */
  setPip(shown: boolean): void {
    for (const p of this.pips) p.root.visible = shown;
  }

  update(v: StoryView): void {
    const t = v.time;
    // Characters look at you when you're near
    for (const h of this.heads) {
      const dx = v.player.x - h.at.x, dz = v.player.z - h.at.z;
      const near = Math.hypot(dx, dz) < 6;
      const parentYaw = h.head.parent!.rotation.y;
      let want = near ? Math.atan2(-dx, -dz) - parentYaw : Math.sin(t * 0.4) * 0.3;
      want = Math.atan2(Math.sin(want), Math.cos(want));
      want = Math.max(-1.1, Math.min(1.1, want));
      h.head.rotation.y += (want - h.head.rotation.y) * Math.min(1, v.dt * 4);
      h.head.position.y = 1.45 + Math.sin(t * 1.8) * 0.015;
    }
    for (const p of this.pips) {
      p.body.position.y = 1.2 + Math.sin(t * 2.4) * 0.12;
      const dx = v.player.x - p.at.x, dz = v.player.z - p.at.z;
      const want = Math.atan2(-dx, -dz) - p.root.rotation.y;
      p.body.rotation.y += (Math.atan2(Math.sin(want - p.body.rotation.y), Math.cos(want - p.body.rotation.y))) * Math.min(1, v.dt * 3);
      p.body.rotation.z = Math.sin(t * 1.3) * 0.12;
      p.fins.forEach((f, i) => (f.parent!.rotation.z = (i ? -1 : 1) * Math.sin(t * 18) * 0.5));
      p.spark.scale.y = 0.7 + Math.random() * 0.6;
    }
    for (const [id, n] of this.notes) {
      n.visible = !v.notesTaken.has(id);
      n.rotation.y = t * 1.6;
      n.children[0].position.y = Math.sin(t * 2.2) * 0.08;
    }
    for (const h of this.holos) h.rotation.y = t * 0.5;
    this.hauler?.update(v.dt, t);

    // Watched ground: solid while seen, a flicker as it goes, then only a wireframe
    for (const [b, w] of this.watched) {
      const s = v.watch.get(b);
      if (!s) continue;
      w.solid.visible = s.solid;
      w.ghost.visible = !s.solid;
      const fading = s.solid && !s.seen;
      w.mat.opacity = fading ? 0.4 + 0.4 * Math.abs(Math.sin(t * 40)) : 1;
      w.mat.emissive.set(fading ? '#3fa8c8' : '#000000');
    }

    // Where the street was: an outline that glows up, then settles faint
    if (this.outlines.length) {
      this.sinceCull += v.dt;
      this.outlineMat.opacity = this.sinceCull < 0.6 ? this.sinceCull / 0.6 : Math.max(0.12, 0.6 - (this.sinceCull - 0.6) * 0.2);
    }

    // The truck drives its path, about 6 m/s
    const tp = this.truckPath;
    if (tp && this.truckObj && tp.t < 1) {
      const pts = [tp.from, ...tp.to];
      let total = 0;
      for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      // Ease in and out
      tp.t = Math.min(1, tp.t + (v.dt * 6) / Math.max(total, 0.01));
      const e = tp.t < 0.5 ? 2 * tp.t * tp.t : 1 - 2 * (1 - tp.t) * (1 - tp.t);
      let d = e * total;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        if (d <= len || i === pts.length - 1) {
          const k = len ? Math.min(1, d / len) : 1;
          this.truckObj.position.set(a.x + (b.x - a.x) * k, a.y, a.z + (b.z - a.z) * k);
          const want = Math.atan2(-(b.x - a.x), -(b.z - a.z));
          const r = this.truckObj.rotation;
          r.y += Math.atan2(Math.sin(want - r.y), Math.cos(want - r.y)) * Math.min(1, v.dt * 5);
          break;
        }
        d -= len;
      }
    }
  }
}
