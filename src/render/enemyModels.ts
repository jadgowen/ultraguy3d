// What the machines' models have in common: what a model is, the role each kind plays and the rim of colour that shows it,
// the simple shapes and materials the stages' own machines are built of (src/render/kinModels.ts), and two things that
// aren't armoured: CULL's hollows, which are only lines, and a bomber's bombs. The armoured ones are in machines.ts.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { type Enemy } from '../game/enemies';
import { beat } from './calm';

export interface Flash {
  mat: THREE.MeshStandardMaterial;
  color: THREE.Color;
}

export interface EnemyModel {
  root: THREE.Group;
  /** Materials that flash white when hit. */
  flashMats: Flash[];
  /** Parts that shouldn't cast shadows (light beams). */
  noShadow?: THREE.Object3D[];
  /** Moves its parts each frame (`eye`: the camera). */
  animate: (e: Enemy, time: number, i: number, eye: THREE.Vector3) => void;
}

export function flashable(color: string, extra: THREE.MeshStandardMaterialParameters = {}): Flash {
  const mat = new THREE.MeshStandardMaterial({ color, ...extra });
  return { mat, color: new THREE.Color(color) };
}

// --- roles: what each kind of machine does, shown as a rim of colour round its shell -----------------------

/** Each machine's role, readable at a glance (as in Overwatch): its rim light shows it whatever the lighting. */
export const ROLES = {
  /** Shoots you: keep moving. */
  shooter: { colour: '#ff3b30', kinds: ['drone', 'sentry', 'bomber', 'wisp', 'tank'] },
  /** Comes at you: back off, or meet it. */
  charger: { colour: '#ff9a1f', kinds: ['hopper', 'rammer', 'burrower', 'splitter', 'ripsaw', 'moth', 'stutter', 'crane'] },
  /** Shielded: get round it. */
  guard: { colour: '#3ad8ff', kinds: ['warden', 'jack', 'moon', 'hatch'] },
  /** Armoured, and it holds ground: aim for its head or its back; jump its beam and its slam. */
  heavy: { colour: '#ff6a1f', kinds: ['heavy', 'eye'] },
  /** Blows up: keep clear, or shoot it from afar. */
  hazard: { colour: '#ffe23a', kinds: ['mine', 'puffer', 'needle', 'thumper'] },
  /** Calls the others, or carries things off: get it first. */
  support: { colour: '#c27bff', kinds: ['collector'] },
  /** CULL's: deleted, back as a wireframe. Only moves while you aren't looking. */
  hollow: { colour: '#b06cff', kinds: ['hollow'] },
} as const satisfies Record<string, { colour: string; kinds: readonly Enemy['kind'][] }>;

export type Role = keyof typeof ROLES;

export function roleOf(kind: Enemy['kind']): Role {
  for (const [role, r] of Object.entries(ROLES) as [Role, (typeof ROLES)[Role]][]) if ((r.kinds as readonly string[]).includes(kind)) return role;
  return 'shooter';
}

/** How strong the rim is: its edge-on glow. (A line of it, not a coat: the paint has to show.) */
export const RIM = { strength: 0.75, power: 4.2 };

/** Gives a machine's shell its role's rim: a glow where it turns away from you, so its outline reads. */
export function roleRim(mat: THREE.MeshStandardMaterial, kind: Enemy['kind']): void {
  const colour = new THREE.Color(ROLES[roleOf(kind)].colour);
  mat.userData.rim = colour;
  rimLight(mat, colour);
}
/** A rim of light round anything, where it turns away from you. */
export function rimLight(mat: THREE.MeshStandardMaterial, colour: THREE.Color, strength = RIM.strength, power = RIM.power): void {
  const paint = mat.onBeforeCompile, key = mat.customProgramCacheKey(); // (its paint's own shader, if it has one, goes first)
  mat.onBeforeCompile = (shader, r) => {
    paint.call(mat, shader, r);
    shader.uniforms.rimColour = { value: colour };
    shader.uniforms.rimStrength = { value: strength };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rimColour;\nuniform float rimStrength;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float rimEdge = 1.0 - max(0.0, dot(nonPerturbedNormal, normalize(vViewPosition)));
        totalEmissiveRadiance += rimColour * pow(rimEdge, ${power.toFixed(2)}) * rimStrength;`,
      );
  };
  mat.customProgramCacheKey = () => `role-rim${power}|${key}`;
}

// --- shared bits ---------------------------------------------------------------------------------------

const geos = new Map<string, THREE.BufferGeometry>();
export function geo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geos.get(key);
  if (!g) geos.set(key, (g = make()));
  return g as T;
}

const mats = new Map<string, THREE.Material>();
export function std(color: string, extra: THREE.MeshStandardMaterialParameters = {}, key = ''): THREE.MeshStandardMaterial {
  const k = `${color}|${key}|${JSON.stringify(extra)}`;
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra })));
  return m as THREE.MeshStandardMaterial;
}
export const STEEL = () => std('#8a929c', { metalness: 0.75, roughness: 0.32 });
export const DARK = () => std('#2a2e36', { metalness: 0.6, roughness: 0.45 });
export const RUBBER = () => std('#1a1b1f', { roughness: 0.85 });

export function add(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function group(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

export const box = (w: number, h: number, d: number) => geo(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
export const rbox = (w: number, h: number, d: number, r: number) => geo(`rbox${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r));
export const cyl = (rt: number, rb: number, h: number, n = 12) => geo(`cyl${rt},${rb},${h},${n}`, () => new THREE.CylinderGeometry(rt, rb, h, n));
export const sph = (r: number, w = 16, h = 12) => geo(`sph${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h));

/** A coil spring along +Y, `h` tall, centred. */
class Helix extends THREE.Curve<THREE.Vector3> {
  constructor(private readonly r: number, private readonly h: number, private readonly turns: number) {
    super();
  }
  override getPoint(t: number, out = new THREE.Vector3()): THREE.Vector3 {
    const a = t * this.turns * Math.PI * 2;
    return out.set(Math.cos(a) * this.r, (t - 0.5) * this.h, Math.sin(a) * this.r);
  }
}
export const spring = (r: number, h: number, turns: number, wire: number) =>
  geo(`spring${r},${h},${turns},${wire}`, () => new THREE.TubeGeometry(new Helix(r, h, turns), turns * 12, wire, 5, false));

/** A square bar from one point to another. */
export function strut(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, w: number, m: THREE.Material): THREE.Mesh {
  const d = b.clone().sub(a);
  const mesh = add(parent, box(w, 1, w), m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  mesh.scale.y = d.length();
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return mesh;
}

/** A ring of bolt heads on a face (in the XY plane at z), for plates. */
export function bolts(parent: THREE.Object3D, pts: [number, number][], z: number, r = 0.025): void {
  const g = geo(`bolt${r}`, () => new THREE.CylinderGeometry(r, r, 0.02, 6).rotateX(Math.PI / 2));
  for (const [x, y] of pts) add(parent, g, STEEL(), x, y, z);
}

/** Hazard stripes, for rams and collars. */
const hazardTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 16;
    const g = c.getContext('2d')!;
    g.fillStyle = '#f0c020';
    g.fillRect(0, 0, 64, 16);
    g.fillStyle = '#1a1a1a';
    for (let x = -16; x < 80; x += 16) {
      g.beginPath();
      g.moveTo(x, 16);
      g.lineTo(x + 8, 16);
      g.lineTo(x + 16, 0);
      g.lineTo(x + 8, 0);
      g.fill();
    }
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    return t;
  };
})();
export const HAZARD = () => {
  const k = 'hazard';
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ map: hazardTex(), roughness: 0.6 })));
  return m as THREE.MeshStandardMaterial;
};

/** Blink helper: on for `on` of every `period` seconds. */
export const blink = (time: number, period: number, on: number, off = 0) => ((time + off) % period) < on;

// --- hollow (CULL's) -----------------------------------------------------------------------------------

/** A hollow: a machine CULL deleted, back as its own wireframe (a hopper's shape, in violet light), a faint
 *  ghost of its shell inside, a heart that beats. Watched, it locks still and burns bright; unwatched, it
 *  jitters, its lines doubling, as it comes. */
export function hollowModel(): EnemyModel {
  const root = new THREE.Group();
  const body = group(root, 0, 0, 0);
  const lineMat = new THREE.LineBasicMaterial({ color: '#c89cff', transparent: true, opacity: 0.95 });
  const ghostMat = new THREE.LineBasicMaterial({ color: '#7a3cff', transparent: true, opacity: 0.4 });
  const wire = (g: THREE.BufferGeometry, m: THREE.LineBasicMaterial, x: number, y: number, z: number) => {
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(g, 20), m);
    l.position.set(x, y, z);
    body.add(l);
    return l;
  };
  wire(rbox(0.9, 0.62, 0.82, 0.12), lineMat, 0, 0.1, 0);
  wire(new THREE.BoxGeometry(0.6, 0.1, 0.5), lineMat, 0, 0.43, 0.04);
  wire(new THREE.BoxGeometry(0.84, 0.2, 0.1), lineMat, 0, 0.18, -0.39);
  for (const x of [-0.25, 0.25]) {
    wire(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), lineMat, x, -0.35, 0);
    wire(new THREE.BoxGeometry(0.24, 0.08, 0.3), lineMat, x, -0.58, -0.03);
  }
  // Its double: the same lines, a little off, flickering as it moves
  const ghost = wire(rbox(0.9, 0.62, 0.82, 0.12), ghostMat, 0, 0.1, 0);
  // A faint shell (what flashes when hit), its heart, its eye
  const shell = flashable('#2a1250', { transparent: true, opacity: 0.18, emissive: new THREE.Color('#3a1a70'), depthWrite: false });
  add(body, rbox(0.86, 0.58, 0.78, 0.11), shell.mat, 0, 0.1, 0);
  const heartMat = new THREE.MeshBasicMaterial({ color: '#e0c0ff' });
  const heart = add(body, sph(0.11, 12, 8), heartMat, 0, 0.1, 0);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff5ae0' });
  const eye = add(body, box(0.18, 0.06, 0.02), eyeMat, 0, 0.18, -0.45);
  return {
    root,
    flashMats: [shell],
    noShadow: [body],
    animate(e, time, i) {
      root.rotation.y = e.yaw;
      const still = e.state === 'stunned';
      // Watched: dead still, bright. Not: jittering, doubled, dimmer, coming.
      const j = still ? 0 : 0.05;
      body.position.set((Math.random() - 0.5) * j, Math.sin(time * 2 + i) * 0.04, (Math.random() - 0.5) * j);
      ghost.visible = !still;
      ghost.position.set(0.06 * Math.sin(time * 31 + i), 0.1, 0.06 * Math.cos(time * 27 + i));
      lineMat.opacity = still ? 1 : 0.55 + 0.35 * Math.abs(Math.sin(time * 13 + i));
      lineMat.color.set(still ? '#f0e0ff' : '#b080ff');
      heart.scale.setScalar(1 + 0.25 * Math.max(0, Math.sin(time * (still ? 2 : 7) + i)));
      eyeMat.color.set(still ? '#ffffff' : '#ff5ae0');
      eye.scale.x = still ? 1.2 : 1;
    },
  };
}

/** A bomber's bomb, falling: dark, finned, its light blinking. One reusable mesh per slot. */
export class BombMeshes {
  private readonly pool: THREE.Group[] = [];
  private readonly lights: THREE.MeshBasicMaterial[] = [];
  private readonly marks: THREE.Mesh[] = [];

  constructor(scene: THREE.Scene, slots: number) {
    const markMat = new THREE.MeshBasicMaterial({ color: '#ff3030', transparent: true, opacity: 0.35, depthWrite: false });
    for (let k = 0; k < slots; k++) {
      const g = new THREE.Group();
      add(g, sph(0.14, 12, 10), std('#20242a', { metalness: 0.6, roughness: 0.35 })).scale.set(1, 1.4, 1);
      for (let f = 0; f < 4; f++) {
        const fin = add(g, box(0.02, 0.12, 0.12), DARK(), 0, 0.2, 0);
        fin.rotation.y = (f / 4) * Math.PI;
      }
      const light = new THREE.MeshBasicMaterial({ color: '#ff3030' });
      add(g, sph(0.035, 8, 6), light, 0, -0.04, -0.13);
      g.visible = false;
      scene.add(g);
      this.pool.push(g);
      this.lights.push(light);
      // A red ring where it'll land
      const mark = new THREE.Mesh(geo('bombMark', () => new THREE.RingGeometry(0.7, 0.9, 28).rotateX(-Math.PI / 2)), markMat);
      mark.visible = false;
      scene.add(mark);
      this.marks.push(mark);
    }
  }

  /** `floor`: the height of the ground under a point (or null if there's none). */
  sync(bombs: readonly { pos: { x: number; y: number; z: number }; vel: { y: number }; mark?: { x: number; y: number; z: number } }[], time: number, floor: (x: number, y: number, z: number) => number | null): void {
    this.pool.forEach((g, k) => {
      const b = bombs[k];
      g.visible = !!b;
      this.marks[k].visible = false;
      if (!b) return;
      g.position.set(b.pos.x, b.pos.y, b.pos.z);
      g.rotation.y = time * 3;
      this.lights[k].color.set(beat(time, 12) % 2 ? '#ff3030' : '#401010');
      const y = b.mark ? b.mark.y - 0.1 : floor(b.pos.x, b.pos.y, b.pos.z);
      if (y !== null) {
        const m = this.marks[k];
        m.visible = true;
        m.position.set(b.mark?.x ?? b.pos.x, y + 0.03, b.mark?.z ?? b.pos.z); // (lobbed: where it's coming down)
        const close = Math.max(0, Math.min(1, 1 - (b.pos.y - y) / 8));
        m.scale.setScalar(2.6 * (1.1 - close * 0.3) / 0.9);
      }
    });
  }
}
