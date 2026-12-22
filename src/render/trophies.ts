// The trophy wall (src/game/home.ts): a board with a space for a piece of each boss, CULL's in the middle, and what you've
// hung there so far. The last one up has the light on it. (+Z is out from the wall.)
import * as THREE from 'three';
import { TROPHIES, type Trophy } from '../game/home';

const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });
const lit = (color: string, k = 1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4 });
function put(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, turn: [number, number, number] = [0, 0, 0]): THREE.Mesh {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.rotation.set(...turn);
  g.add(o);
  return o;
}
class Helix extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly turns: number, private readonly r: number, private readonly h: number) { super(); }
  override getPoint(t: number, v = new THREE.Vector3()): THREE.Vector3 {
    const a = t * this.turns * Math.PI * 2;
    return v.set(Math.cos(a) * this.r, (t - 0.5) * this.h, Math.sin(a) * this.r);
  }
}
/** A jar, for the ones that won't keep still. */
function jar(g: THREE.Object3D): void {
  put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.22, 18, 1, true), new THREE.MeshStandardMaterial({ color: '#cfeaff', transparent: true, opacity: 0.25, roughness: 0.05, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false }));
  put(g, new THREE.CylinderGeometry(0.085, 0.085, 0.04, 18), std('#b08a50', { metalness: 0.6 }), 0, 0.13, 0);
  put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.015, 18), std('#b08a50', { metalness: 0.6 }), 0, -0.11, 0);
}
type Live = (t: number) => void;

/** One, about 0.34 m across, round its middle. */
const MAKE: Record<Trophy['of'], (g: THREE.Group) => Live | void> = {
  VERTEX: (g) => {
    put(g, new THREE.TubeGeometry(new Helix(4, 0.08, 0.26), 90, 0.017, 7), std('#c8f040', { metalness: 0.5, roughness: 0.3 }), 0, 0, 0.02, [0, 0, 0.35]);
  },
  EDGE: (g) => {
    const s = new THREE.Shape([[-0.13, -0.12], [0.05, -0.15], [0.15, 0.13], [0.02, 0.07], [-0.03, 0.15], [-0.08, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)));
    put(g, new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }), std('#e8eef4', { metalness: 0.9, roughness: 0.12 }));
    put(g, new THREE.BoxGeometry(0.012, 0.3, 0.012), lit('#ff5a6a', 1.6), 0.105, -0.01, 0.03, [0, 0, -0.34]);
  },
  FACE: (g) => {
    put(g, new THREE.CylinderGeometry(0.16, 0.16, 0.035, 6), std('#1c5a6a', { metalness: 0.6, roughness: 0.3 }), 0, 0, 0, [Math.PI / 2, 0, 0]);
    put(g, new THREE.CylinderGeometry(0.115, 0.115, 0.045, 6), lit('#5fe0ff', 0.9), 0, 0, 0.006, [Math.PI / 2, 0, 0]);
  },
  DEPTH: (g) => {
    const a = put(g, new THREE.TorusGeometry(0.14, 0.02, 10, 36), std('#e8ecef', { metalness: 0.7, roughness: 0.2 }));
    const b = put(g, new THREE.TorusGeometry(0.095, 0.014, 10, 30), lit('#5cff9a', 1.2)), c = put(g, new THREE.TorusGeometry(0.055, 0.012, 10, 26), lit('#ff5cc8', 1.2));
    return (t) => { b.position.z = 0.06 + Math.sin(t * 0.9) * 0.05; c.position.z = 0.06 - Math.sin(t * 0.9) * 0.05; a.rotation.z = t * 0.2; };
  },
  RAY: (g) => {
    put(g, new THREE.TorusGeometry(0.14, 0.022, 10, 36), std('#c8902a', { metalness: 0.8, roughness: 0.25 }));
    put(g, new THREE.SphereGeometry(0.2, 24, 12, 0, Math.PI * 2, 0, 0.72), new THREE.MeshStandardMaterial({ color: '#ffe08a', transparent: true, opacity: 0.6, roughness: 0.05, metalness: 0.3 }), 0, 0, -0.13, [Math.PI / 2, 0, 0]);
    const dark = std('#3a2a10');
    for (const [x, y, l, r] of [[0.02, 0.03, 0.17, 0.6], [-0.05, -0.02, 0.12, -0.7], [0.05, -0.05, 0.1, 0.1]]) put(g, new THREE.BoxGeometry(0.007, l, 0.006), dark, x, y, 0.066, [0, 0, r]);
  },
  SPLINE: (g) => {
    const c = new THREE.CatmullRomCurve3([[-0.16, -0.08, 0], [-0.06, 0.12, 0.05], [0.05, -0.06, 0.02], [0.02, 0.05, 0.09], [0.12, 0.11, 0.04], [0.16, -0.02, 0.02]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    const m = put(g, new THREE.TubeGeometry(c, 60, 0.014, 7), lit('#7af0ff', 0.9));
    for (const p of [0, 1]) put(g, new THREE.OctahedronGeometry(0.03), lit('#ffd23f', 0.8), ...(c.getPoint(p).toArray() as [number, number, number]));
    return (t) => { m.rotation.z = Math.sin(t * 1.4) * 0.05; };
  },
  FOG: (g) => {
    jar(g);
    const m = new THREE.MeshStandardMaterial({ color: '#d8e8e0', emissive: '#8ab8a0', emissiveIntensity: 0.4, transparent: true, opacity: 0.6, depthWrite: false, roughness: 1 });
    const puffs = [0, 1, 2, 3].map(() => put(g, new THREE.SphereGeometry(0.05, 10, 8), m));
    return (t) => puffs.forEach((p, i) => { p.position.set(Math.cos(t * 0.7 + i * 1.7) * 0.035, Math.sin(t * 0.5 + i * 2.1) * 0.055, Math.sin(t * 0.9 + i) * 0.03); });
  },
  NORMAL: (g) => {
    const m = std('#8ab8ff', { metalness: 0.4, roughness: 0.3 }), a = new THREE.Group();
    put(a, new THREE.CylinderGeometry(0.028, 0.028, 0.2, 12), m, 0, -0.04, 0);
    put(a, new THREE.ConeGeometry(0.075, 0.13, 16), lit('#b080ff', 0.6), 0, 0.12, 0);
    a.rotation.z = -Math.PI / 2;
    g.add(a);
    for (const x of [-0.1, 0.02]) put(g, new THREE.CylinderGeometry(0.016, 0.016, 0.03, 6), std('#c8ccd2', { metalness: 0.9 }), x, 0, 0.035, [Math.PI / 2, 0, 0]);
  },
  SCALE: (g) => {
    // (Too big for its hook, and for its space)
    put(g, new THREE.BoxGeometry(0.42, 0.07, 0.07), std('#e8402e', { roughness: 0.3 }), 0, 0.02, 0.05, [0, 0, 0.12]);
    for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.11, 0.11, 0.11), std('#f4f0e8', { roughness: 0.35 }), s * 0.22, 0.02 + s * 0.027, 0.05, [0, 0, 0.12]);
  },
  CLIP: (g) => {
    jar(g);
    const m = lit('#40ffd0', 1.6), f = put(g, new THREE.TetrahedronGeometry(0.06), m);
    return (t) => {
      const n = Math.floor(t * 2.3);
      f.position.set(Math.sin(n * 12.9) * 0.07, Math.sin(n * 7.3) * 0.1, Math.sin(n * 3.1) * 0.07);
      f.rotation.set(n, n * 2, 0);
      f.visible = n % 5 !== 0;
    };
  },
  VANTAGE: (g) => {
    const m = std('#f4b8d8', { roughness: 0.4 });
    put(g, new THREE.BoxGeometry(0.28, 0.05, 0.05), m, 0, -0.1, 0.02);
    put(g, new THREE.BoxGeometry(0.05, 0.28, 0.05), std('#c87aa8'), 0.115, 0.03, 0.02);
    put(g, new THREE.BoxGeometry(0.05, 0.05, 0.24), std('#fff0f8'), 0.115, 0.145, 0.13);
  },
  MESH: (g) => {
    const p: THREE.Vector3[] = [];
    for (let i = 0; i < 60; i++) p.push(new THREE.Vector3(Math.cos(i * 0.9) * (0.05 + (i % 7) * 0.006), -0.09 + i * 0.003, Math.sin(i * 0.9) * (0.05 + (i % 5) * 0.006)));
    p.push(new THREE.Vector3(0.12, 0.05, 0.05), new THREE.Vector3(0.15, -0.1, 0.03));
    put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 260, 0.005, 4), lit('#ff9a40', 0.8));
    for (const y of [-0.12, 0.12]) put(g, new THREE.CylinderGeometry(0.095, 0.095, 0.025, 18), std('#26305a'), 0, y, 0);
  },
  SKYBOX: (g) => {
    const f = put(g, new THREE.BoxGeometry(0.25, 0.25, 0.05), std('#2a4a8a'), 0, 0, 0);
    f.name = 'frame';
    put(g, new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ color: '#8cc8ff' }), 0, 0, 0.027);
    const cloud = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const cs = [0, 1, 2].map((i) => put(g, new THREE.CircleGeometry(0.03 + i * 0.006, 14), cloud, 0, 0.03 - i * 0.045, 0.029 + i * 0.001));
    return (t) => cs.forEach((c, i) => { c.position.x = ((t * 0.012 * (i + 1) + i * 0.06) % 0.15) - 0.075; });
  },
  CULL: (g) => {
    // Pip's photo: a bit crooked, a thumb (a fin) over one corner. White, one eye, looking straight at you
    const p = new THREE.Group();
    p.rotation.z = -0.05;
    g.add(p);
    put(p, new THREE.BoxGeometry(0.4, 0.46, 0.012), std('#fbf8f0', { roughness: 0.8 }));
    put(p, new THREE.PlaneGeometry(0.34, 0.32), new THREE.MeshBasicMaterial({ color: '#1a1e30' }), 0, 0.035, 0.008);
    put(p, new THREE.CircleGeometry(0.1, 5), new THREE.MeshBasicMaterial({ color: '#f4f6fa' }), 0, 0.02, 0.0095);
    put(p, new THREE.CircleGeometry(0.035, 20), new THREE.MeshBasicMaterial({ color: '#16161e' }), 0, 0.03, 0.0105);
    put(p, new THREE.CircleGeometry(0.012, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 0.012, 0.042, 0.0115);
    put(p, new THREE.CircleGeometry(0.06, 16), new THREE.MeshBasicMaterial({ color: '#4ab8a8' }), 0.15, -0.1, 0.0105);
  },
};

/** Where each goes: five along the top, two either side of CULL's, and four along the bottom. */
export function spaceOf(i: number): { x: number; y: number } {
  if (i === TROPHIES.length - 1) return { x: 0, y: 0 };
  if (i < 5) return { x: -1.04 + i * 0.52, y: 0.56 };
  if (i < 9) return { x: [-1.04, -0.55, 0.55, 1.04][i - 5], y: 0.02 };
  return { x: -0.84 + (i - 9) * 0.56, y: -0.54 };
}

export class TrophyWall {
  readonly root = new THREE.Group();
  private readonly pieces: { g: THREE.Group; live: Live | void; up: number }[];
  private readonly beam: THREE.Mesh;
  private readonly glow = new THREE.PointLight('#ffe0a0', 0, 3.2, 1.6);
  private last = -1;

  constructor() {
    const oak = std('#5a3a28', { roughness: 0.8 }), dark = std('#2a1a12', { roughness: 0.9 }), brass = std('#c9a060', { metalness: 0.8, roughness: 0.3 });
    put(this.root, new THREE.BoxGeometry(2.7, 1.8, 0.07), oak);
    for (const s of [-1, 1]) {
      put(this.root, new THREE.BoxGeometry(2.84, 0.08, 0.13), dark, 0, s * 0.9, 0.02);
      put(this.root, new THREE.BoxGeometry(0.08, 1.88, 0.13), dark, s * 1.38, 0, 0.02);
    }
    // A strip lamp over it
    put(this.root, new THREE.BoxGeometry(1.8, 0.05, 0.1), brass, 0, 1.02, 0.2);
    put(this.root, new THREE.BoxGeometry(1.7, 0.02, 0.06), lit('#ffe8b8', 1.6), 0, 0.985, 0.2);
    this.pieces = TROPHIES.map((t, i) => {
      const { x, y } = spaceOf(i), mid = t.of === 'CULL';
      // The space: a dark round, a hook, its name on a little brass plate
      put(this.root, mid ? new THREE.BoxGeometry(0.52, 0.52, 0.02) : new THREE.CylinderGeometry(0.2, 0.2, 0.02, 28), dark, x, y, 0.036, mid ? [0, 0, 0] : [Math.PI / 2, 0, 0]);
      put(this.root, new THREE.CylinderGeometry(0.01, 0.01, 0.06, 8), brass, x, y + 0.02, 0.06, [Math.PI / 2, 0, 0]);
      put(this.root, new THREE.BoxGeometry(0.2, 0.04, 0.012), brass, x, y - (mid ? 0.3 : 0.24), 0.042);
      const g = new THREE.Group();
      g.position.set(x, y, 0.12);
      const live = MAKE[t.of](g);
      g.traverse((o) => { o.castShadow = true; });
      g.visible = false;
      this.root.add(g);
      return { g, live, up: 0 };
    });
    this.beam = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.9, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe0a0', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.beam.visible = false;
    this.root.add(this.beam, this.glow);
  }

  /** What's up. `just`: that one's going up now (it swings on its hook a bit). */
  show(up: readonly Trophy[], just?: Trophy): void {
    const was = this.last;
    this.last = -1;
    TROPHIES.forEach((t, i) => {
      const on = up.includes(t);
      this.pieces[i].g.visible = on;
      if (on) this.last = i;
    });
    if (just) {
      this.last = TROPHIES.indexOf(just);
      this.pieces[this.last].up = 1.4;
    }
    if (this.last !== was && this.last >= 0) {
      const { x, y } = spaceOf(this.last);
      this.beam.position.set(x, y + 0.42, 0.2);
      this.glow.position.set(x, y + 0.1, 0.8);
    }
    this.beam.visible = this.last >= 0;
    this.glow.intensity = this.last >= 0 ? 1.6 : 0;
  }
  /** Where the one with the light on it is, in the world. */
  at(out: THREE.Vector3): THREE.Vector3 {
    return this.root.localToWorld(out.copy(this.pieces[Math.max(0, this.last)].g.position));
  }

  update(t: number, dt: number): void {
    for (const p of this.pieces) {
      if (!p.g.visible) continue;
      p.live?.(t);
      if (p.up <= 0) continue;
      p.up = Math.max(0, p.up - dt);
      const k = p.up / 1.4;
      p.g.rotation.z = Math.sin((1 - k) * 22) * 0.5 * k * k;
      p.g.scale.setScalar(1 + 0.8 * k ** 6);
      p.g.position.z = 0.12 + 0.5 * k ** 6;
    }
  }
}
