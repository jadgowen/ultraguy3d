// EDGE, drawn: a tall, lean duellist in crimson, white and gold. Jointed legs in a fencer's stance, long
// coat-tail plates, layered pauldrons, a fan of blade-fins on his back, a narrow helm with a slit visor
// and a swept crest, and a long curved sword with a glowing edge. His poses blend from one to the next
// (on guard, the wind-up and sweep of each cut of a combo, the crouch and lunge, the flung wave held high
// or low, the leap and slam, staggered, flaring up). A gem in his chest shows when he's open: dim red on
// guard, bright gold when a hit will land; a faint shimmer in front of him shows his guard, and flashes
// when it turns a shot.
// A long crimson scarf streams from his collar (out behind him when he moves or leaps), and his blade's
// flat carries the grid of the world's edge, glowing faintly red. A machine: shorted, he jerks and goes dark;
// at half health he switches off where he stands, and on again; his fins leave his back and hunt you. His
// counter stance (blade level, his guard blazing all round him); the dash in; a feint (a white flash, pulled
// back). Also what he does to the floor: the line he'll lunge along, the streak he leaves, his bits' lines;
// his crescent waves; where he'll land, and the shockwave rings. (His pylons: gridsquare.ts; his grid: slices.ts.)
import * as THREE from 'three';
import { type Finish, ballPlate, chamfer, hose, paint, parts, plate as slice, rod, turned, wear } from './armour';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Boss } from '../game/boss';
import { EDGE, edgeOpen, edgeWinding, waveBand } from '../game/edge';
import { beat, throb } from './calm';

const RED = '#ff5a6a';
const GOLD = '#ffd23f';
const WAVES = 6;
const RINGS = 3;

type V = THREE.Vector3;
const v = (x: number, y: number, z: number): V => new THREE.Vector3(x, y, z).normalize();
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  parent.add(mesh);
  return mesh;
}

function joint(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

const rbox = (w: number, h: number, d: number, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, r);

/** A long blade shape along +Y from the origin, `w` wide, its edge on +X curving to the point. */
function bladeShape(len: number, w: number, curve: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-w * 0.45, 0);
  s.lineTo(w * 0.55, 0);
  s.quadraticCurveTo(w * 0.55 + curve, len * 0.55, 0, len);
  s.quadraticCurveTo(-w * 0.45 + curve * 0.7, len * 0.5, -w * 0.45, 0);
  return s;
}

/** Just the edge of that blade: a thin strip along its +X side. */
function edgeShape(len: number, w: number, curve: number, t: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(w * 0.55 - t, 0);
  s.lineTo(w * 0.55 + t * 0.4, 0);
  s.quadraticCurveTo(w * 0.55 + curve + t * 0.4, len * 0.55, 0, len + t);
  s.quadraticCurveTo(w * 0.55 + curve - t, len * 0.55, w * 0.55 - t, 0);
  return s;
}

const extrude = (s: THREE.Shape, depth: number, bevel = 0.008) =>
  new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 12 }).translate(0, 0, -depth / 2);

/** The sword: hilt at the origin, blade along +Y, its edge facing +X. */
function sword(steel: THREE.Material, flat: THREE.Material, dark: THREE.Material, gold: THREE.Material, glow: THREE.Material, aura: THREE.Material): { root: THREE.Group; aura: THREE.Mesh } {
  const g = new THREE.Group();
  const L = 2.0;
  // Grip, wrapped, with a pommel
  part(g, new THREE.CylinderGeometry(0.032, 0.036, 0.34, 8), dark, 0, -0.1, 0);
  for (const y of [-0.22, -0.12, -0.02]) part(g, new THREE.CylinderGeometry(0.04, 0.04, 0.025, 8), gold, 0, y, 0);
  part(g, new THREE.OctahedronGeometry(0.06), gold, 0, -0.31, 0);
  // The guard: a disc and swept quillons
  part(g, new THREE.CylinderGeometry(0.09, 0.09, 0.035, 12), gold, 0, 0.08, 0);
  for (const s of [-1, 1]) {
    const q = part(g, new THREE.ConeGeometry(0.03, 0.26, 5), steel, s * 0.15, 0.1, 0);
    q.rotation.z = -s * (Math.PI / 2 - 0.35);
  }
  const blade = part(g, extrude(bladeShape(L, 0.13, 0.07), 0.022), flat, 0, 0.1, 0);
  blade.name = 'blade';
  part(g, extrude(edgeShape(L, 0.13, 0.07, 0.022), 0.03, 0), glow, 0, 0.1, 0, false);
  // The fuller: a dark groove up the flat
  part(g, new THREE.BoxGeometry(0.025, L * 0.6, 0.026), dark, -0.015, 0.1 + L * 0.32, 0, false);
  // An aura round it, at half health
  const a = part(g, extrude(bladeShape(L * 1.06, 0.3, 0.1), 0.08, 0), aura, 0, 0.04, 0, false);
  a.visible = false;
  return { root: g, aura: a };
}

/** The world's edge, on his blade's flat: a fine grid, glowing (an emissive map). */
function gridTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 2;
  g.strokeRect(1, 1, 62, 62);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 6, 6);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(16, 16);
  return t;
}

/** His scarf: crimson, a gold stripe down each edge, a darker hem at the tail. */
function scarfTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#a0182c';
  g.fillRect(0, 0, 32, 128);
  g.fillStyle = '#d8b060';
  g.fillRect(0, 0, 3, 128);
  g.fillRect(29, 0, 3, 128);
  g.fillStyle = '#5a0c18';
  g.fillRect(0, 112, 32, 16);
  for (let y = 116; y < 128; y += 4) {
    g.fillStyle = '#ff5a6a';
    g.fillRect(4, y, 24, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const SCARF_N = 16;

/** A ribbon: SCARF_N segments, two vertices across each; positions filled in each frame. */
function ribbonGeometry(): THREE.BufferGeometry {
  const pos = new Float32Array((SCARF_N + 1) * 2 * 3);
  const uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= SCARF_N; i++) {
    uv.push(0, 1 - i / SCARF_N, 1, 1 - i / SCARF_N);
    if (i < SCARF_N) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo;
}

/** A soft-edged strip texture: chevrons pointing up the strip (for the lunge line). */
function chevronTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, 'rgba(255,90,106,0)');
  grad.addColorStop(0.2, 'rgba(255,90,106,0.35)');
  grad.addColorStop(0.5, 'rgba(255,90,106,0.5)');
  grad.addColorStop(0.8, 'rgba(255,90,106,0.35)');
  grad.addColorStop(1, 'rgba(255,90,106,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(255,230,230,0.95)';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(10, 46);
  g.lineTo(32, 20);
  g.lineTo(54, 46);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** His guard's shimmer: fine bright lines across, fading out at the top, bottom and sides. */
function shimmerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  const img = g.createImageData(64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const u = x / 63, w = y / 63;
      const fade = Math.sin(u * Math.PI) * Math.sin(w * Math.PI) ** 1.5;
      const lines = y % 6 < 2 ? 1 : 0.25;
      const i = (y * 64 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = 255 * fade * lines;
    }
  }
  g.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
}

/** Bright at the bottom, fading out to the top (the shockwave's wall). */
function fadeUpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 64, 0, 0);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 64);
  return new THREE.CanvasTexture(c);
}

/** A crescent's glow: bright along the middle of its band, fading to its tips and edges. */
function crescentTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const g = c.getContext('2d')!;
  const img = g.createImageData(128, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 128; x++) {
      const u = x / 127, w = y / 31;
      const ends = Math.sin(u * Math.PI) ** 0.6;
      const band = Math.exp(-((w - 0.5) ** 2) / 0.05);
      const core = Math.exp(-((w - 0.5) ** 2) / 0.006);
      const i = (y * 128 + x) * 4;
      img.data[i] = 255;
      img.data[i + 1] = 90 + 165 * core;
      img.data[i + 2] = 106 + 149 * core;
      img.data[i + 3] = 255 * Math.min(1, ends * (band * 0.8 + core));
    }
  }
  g.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
}

/** A curved band of light: bowed forward (+Z) in the middle, `w` across, 1 tall (from y 0). */
function crescentGeometry(w: number): THREE.BufferGeometry {
  const n = 24;
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const x = (u - 0.5) * w;
    const z = 0.7 * (1 - (2 * u - 1) ** 2);
    pos.push(x, 0, z, x, 1, z);
    uv.push(u, 0, u, 1);
    if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo;
}

/** Where his joints are: blended toward each frame's target. Directions are in his torso's space. */
interface Pose {
  /** Lean forward (radians), twist (front turned to his left, +), how far he's dropped. */
  lean: number;
  twist: number;
  crouch: number;
  /** Legs: swung forward (+) at the hip, bent at the knee. */
  hipR: number;
  hipL: number;
  kneeR: number;
  kneeL: number;
  /** The sword arm: which way the upper arm points, the elbow's bend, which way the blade points. */
  armR: V;
  elbowR: number;
  blade: V;
  armL: V;
  elbowL: number;
  /** Head tipped forward (+). */
  head: number;
}

const pose = (p: Partial<Pose>): Pose => ({
  lean: 0.08, twist: 0.4, crouch: 0.08, hipR: 0.35, hipL: -0.3, kneeR: 0.3, kneeL: 0.45,
  armR: v(0.25, -0.45, -0.85), elbowR: 0.5, blade: v(-0.2, 0.75, -0.6),
  armL: v(-0.5, -0.3, 0.6), elbowL: 1.4, head: 0,
  ...p,
});

const GUARD = pose({});

/** A horizontal cut's sweep: the blade's angle round from his right (+) to his left (-). */
function sweep(a: number, lift = -0.05): Partial<Pose> {
  return {
    armR: v(Math.sin(a) * 0.8, -0.15, -Math.cos(a)), elbowR: 0.12,
    blade: v(Math.sin(a), lift, -Math.cos(a)),
    twist: -a * 0.45, lean: 0.25, crouch: 0.16, hipR: 0.6, hipL: -0.45, kneeR: 0.55, kneeL: 0.5,
  };
}

/** The overhead cut, from straight up (0) to down in front (about 2.2). */
function chop(a: number): Partial<Pose> {
  return {
    armR: v(0.1, Math.cos(a) * 0.9, -Math.sin(a)), elbowR: 0.15,
    blade: v(0, Math.cos(a + 0.2), -Math.sin(a + 0.2)),
    armL: v(-0.1, Math.cos(a) * 0.8, -Math.sin(a)), elbowL: 0.4,
    twist: 0.05, lean: 0.1 + a * 0.15, crouch: 0.1 + a * 0.08, hipR: 0.7, hipL: -0.5, kneeR: 0.7, kneeL: 0.4,
  };
}

/** Wound up for cut k of a combo. */
function windup(k: number): Pose {
  if (k === 0) return pose({ armR: v(0.75, 0.35, 0.45), elbowR: 1.1, blade: v(0.55, 0.25, 0.8), twist: -0.55, lean: 0.05, crouch: 0.14 });
  if (k === 1) return pose({ armR: v(-0.55, 0.2, -0.5), elbowR: 1.3, blade: v(-0.85, 0.3, 0.35), twist: 0.9, lean: 0.12, crouch: 0.14 });
  return pose({ ...chop(-0.5), crouch: 0.2 });
}

/** The pose through cut k, `t` of the way through. */
function cutting(k: number, t: number): Pose {
  const e = 1 - (1 - Math.min(1, t)) ** 2;
  if (k === 0) return pose(sweep(1.5 - e * 3.1));
  if (k === 1) return pose(sweep(-1.5 + e * 3.1, 0.1));
  return pose(chop(e * 2.3));
}

function lerpPose(a: Pose, b: Pose, k: number): void {
  const n = ['lean', 'twist', 'crouch', 'hipR', 'hipL', 'kneeR', 'kneeL', 'elbowR', 'elbowL', 'head'] as const;
  for (const key of n) a[key] += (b[key] - a[key]) * k;
  for (const key of ['armR', 'blade', 'armL'] as const) a[key].lerp(b[key], k).normalize();
}

const copyPose = (p: Pose): Pose => ({ ...p, armR: p.armR.clone(), blade: p.blade.clone(), armL: p.armL.clone() });

export class EdgeMesh {
  private readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly pelvis: THREE.Group;
  private readonly torso: THREE.Group;
  private readonly neck: THREE.Group;
  private readonly hips: Record<'R' | 'L', THREE.Group> = {} as never;
  private readonly knees: Record<'R' | 'L', THREE.Group> = {} as never;
  private readonly shoulders: Record<'R' | 'L', THREE.Group> = {} as never;
  private readonly elbows: Record<'R' | 'L', THREE.Group> = {} as never;
  private readonly hand: THREE.Group;
  private readonly sword: THREE.Group;
  private readonly aura: THREE.Mesh;
  private readonly glowMat = new THREE.MeshBasicMaterial({ color: RED });
  private readonly auraMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly shellMat = paint('#8c1a2c', { metal: 0.55, rough: 0.55, worn: 0.3, bump: 0.4 });
  private readonly whiteMat = paint('#c9ccd4', { metal: 0.3, rough: 0.55, worn: 0.3, bump: 0.4 });
  private readonly coreMat = new THREE.MeshStandardMaterial({ color: '#40141c', emissive: RED, emissiveIntensity: 0.6, metalness: 0.2, roughness: 0.2 });
  private readonly visor: THREE.Mesh;
  private readonly core: THREE.Mesh;
  private readonly fins: THREE.Mesh[] = [];
  private readonly light = new THREE.PointLight(RED, 5, 8);
  /** His scarf's two tails (long, short), and how hard it's streaming. */
  private readonly scarves: { mesh: THREE.Mesh; len: number; w: number; side: number; phase: number }[] = [];
  private flow = 0;
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly bladeMat = new THREE.MeshStandardMaterial({ color: '#e4eaf2', metalness: 0.55, roughness: 0.2, emissive: RED, emissiveMap: gridTexture(), emissiveIntensity: 0.45 });
  private readonly guard: THREE.Mesh;
  private readonly guardMat = new THREE.MeshBasicMaterial({ color: RED, map: shimmerTexture(), transparent: true, opacity: 0.1, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly stars: THREE.Group;
  // On the bridge
  private readonly waves: THREE.Mesh[] = [];
  private readonly waveMat: THREE.MeshBasicMaterial;
  private readonly line: THREE.Mesh;
  private readonly lineMat: THREE.MeshBasicMaterial;
  private readonly streak: THREE.Mesh;
  private readonly streakMat = new THREE.MeshBasicMaterial({ color: '#ffb0b8', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  private readonly mark: THREE.Group;
  private readonly markMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  private readonly rings: THREE.Mesh[] = [];
  private readonly ringMat = new THREE.MeshBasicMaterial({ color: '#ff8a96', map: fadeUpTexture(), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  private readonly arc: SlashArc;

  private readonly cur = copyPose(GUARD);
  private flashing = false;
  private slashT = 99;
  private slashK = 0;
  private parryT = 99;
  private brokeT = 99;
  private lungeT = 99;
  private feintT = 99;
  /** His afterimages: the line each will cut along (flashing while it waits), its streak as it cuts. */
  /** His fins, off his back and hunting you; the line each will go down; the one he's reading you with. */
  private readonly bits: { root: THREE.Group; edge: THREE.MeshBasicMaterial; line: THREE.Mesh; lineMat: THREE.MeshBasicMaterial }[] = [];
  private streakFrom = new THREE.Vector3();
  private streakTo = new THREE.Vector3();
  private lastPos = new THREE.Vector3();
  private stride = 0;

  constructor(scene: THREE.Object3D) {
    const shell = this.shellMat, white = this.whiteMat;
    const dark = paint('#1d1826', { metal: 0.6, rough: 0.7, worn: 0.4, bump: 0.5 });
    const gold = paint('#b8903e', { metal: 0.9, rough: 0.5, worn: 0.2, bump: 0.3 });
    const steel = paint('#a8afba', { metal: 0.85, rough: 0.45, worn: 0.2, bump: 0.2 });
    // His armour over all that: plate on plate, riveted, with what works it showing between
    const mats: Finish = { shell, white, dark, gold, steel, glow: this.glowMat, frame: dark };
    const armour = (to: THREE.Object3D, key: string, f: Parameters<typeof parts>[1], flip = 1) => { const g = new THREE.Group(); for (const m of Object.values(wear(g, parts(key, f, 0.35), mats))) m.castShadow = true; g.scale.x = flip; to.add(g); };

    // Legs: hip pivots under the pelvis, thigh and shin, pointed sabatons
    this.pelvis = joint(this.body, 0, 1.15, 0);
    for (const [s, k] of [[1, 'R'], [-1, 'L']] as const) {
      const hip = joint(this.pelvis, s * 0.16, 0, 0);
      part(hip, new THREE.SphereGeometry(0.09, 10, 8), dark);
      part(hip, new THREE.CylinderGeometry(0.085, 0.06, 0.52, 8), dark, 0, -0.28, 0);
      const plate = part(hip, rbox(0.06, 0.4, 0.16, 0.02), shell, s * 0.07, -0.24, 0);
      plate.rotation.z = s * 0.06;
      const knee = joint(hip, 0, -0.56, 0);
      part(knee, new THREE.SphereGeometry(0.07, 10, 8), shell);
      const cop = part(knee, new THREE.ConeGeometry(0.06, 0.16, 4), white, 0, 0.02, -0.07);
      cop.rotation.x = -Math.PI / 2;
      part(knee, new THREE.CylinderGeometry(0.06, 0.045, 0.5, 8), dark, 0, -0.27, 0);
      part(knee, rbox(0.12, 0.42, 0.05, 0.02), white, 0, -0.25, -0.055); // shin guard
      const foot = joint(knee, 0, -0.55, 0);
      part(foot, rbox(0.13, 0.07, 0.26, 0.025), shell, 0, -0.01, -0.04);
      const toe = part(foot, new THREE.ConeGeometry(0.06, 0.2, 4), shell, 0, -0.01, -0.24);
      toe.rotation.x = -Math.PI / 2;
      toe.scale.y = 0.6;
      part(foot, new THREE.BoxGeometry(0.03, 0.08, 0.1), gold, 0, 0.0, 0.12); // a spur
      armour(hip, 'edgeThigh', (f) => {
        f.put('shell', ballPlate(0.115, 0.3, 0.12, 10, 170, -42, 40, 0.018, 0.006, 10, 7), 0, -0.24, 0).put('white', ballPlate(0.105, 0.26, 0.125, -58, 6, -38, 34, 0.016, 0.006, 7, 7), 0, -0.26, 0).put('gold', slice([[-0.02, -0.12], [0.02, -0.12], [0.03, 0.08], [0, 0.13], [-0.03, 0.08]], 0.014, 0.004), 0, -0.22, -0.13);
        f.piston([0.02, -0.06, 0.08], [0, -0.46, 0.06], 0.016);
      }, s);
      armour(knee, 'edgeShin', (f) => {
        f.put('shell', ballPlate(0.095, 0.11, 0.1, -75, 75, -40, 60, 0.018, 0.006, 9, 6), 0, 0.01, -0.01).put('gold', turned([[0, -0.015], [0.03, -0.015], [0.034, 0], [0.02, 0.012], [0, 0.012]], 14), 0.09, 0, 0, 0, 0, -Math.PI / 2).put('gold', turned([[0, -0.015], [0.03, -0.015], [0.034, 0], [0.02, 0.012], [0, 0.012]], 14), -0.09, 0, 0, 0, 0, Math.PI / 2);
        f.put('white', ballPlate(0.095, 0.34, 0.1, -66, 66, -46, 34, 0.018, 0.007, 10, 8), 0, -0.27, 0.01).put('shell', chamfer(0.026, 0.34, 0.03, 0.008, { tz: 0.5 }), 0, -0.24, -0.1).put('shell', ballPlate(0.085, 0.3, 0.1, 110, 250, -40, 30, 0.016, 0.006, 8, 6), 0, -0.24, 0.0);
        for (const y of [-0.12, -0.4]) f.put('gold', turned([[0.07, -0.012], [0.09, -0.012], [0.095, 0], [0.09, 0.012], [0.07, 0.012]], 20), 0, y, 0.004);
      }, s);
      this.hips[k] = hip;
      this.knees[k] = knee;
    }
    // Coat tails: long plates hanging from the belt, behind and at the sides
    part(this.pelvis, new THREE.CylinderGeometry(0.2, 0.22, 0.14, 10), shell, 0, 0.02, 0);
    part(this.pelvis, new THREE.CylinderGeometry(0.21, 0.21, 0.04, 10), gold, 0, 0.09, 0);
    for (const [x, z, ry, len] of [[0.13, 0.13, 0.4, 0.72], [-0.13, 0.13, -0.4, 0.72], [0.22, -0.02, 1.4, 0.4], [-0.22, -0.02, -1.4, 0.4]] as const) {
      const t = part(this.pelvis, rbox(0.16, len, 0.03, 0.012), shell, x, -len / 2, z);
      t.rotation.set(0.15, ry, 0);
      const trim = part(this.pelvis, new THREE.BoxGeometry(0.16, 0.025, 0.035), gold, x, -len + 0.02, z + 0.02);
      trim.rotation.set(0.15, ry, 0);
    }

    // Torso: a narrow waist, banded, a tapered cuirass with a white breastplate and the gem
    this.torso = joint(this.pelvis, 0, 0.05, 0);
    part(this.torso, new THREE.CylinderGeometry(0.12, 0.15, 0.32, 10), dark, 0, 0.18, 0);
    for (const [y, r] of [[0.14, 0.16], [0.27, 0.15]] as const) {
      const band = part(this.torso, new THREE.CylinderGeometry(r, r * 1.05, 0.07, 14), white, 0, y, 0);
      band.scale.z = 0.8;
    }
    // The cuirass: rounded, a white plastron over its front
    const profile = [[0.13, 0.34], [0.2, 0.44], [0.29, 0.62], [0.33, 0.76], [0.3, 0.86], [0.2, 0.92], [0.1, 0.94]].map(([r, y]) => new THREE.Vector2(r, y));
    const chest = part(this.torso, new THREE.LatheGeometry(profile, 18), shell);
    chest.scale.z = 0.66;
    const front = profile.slice(1, 5).map((p) => new THREE.Vector2(p.x * 1.05 + 0.004, p.y));
    const plate = part(this.torso, new THREE.LatheGeometry(front, 12, Math.PI - 0.8, 1.6), white);
    plate.scale.z = 0.68;
    this.core = part(this.torso, new THREE.IcosahedronGeometry(0.065, 0), this.coreMat, 0, 0.64, -0.215);
    part(this.torso, new THREE.TorusGeometry(0.085, 0.016, 6, 14), gold, 0, 0.64, -0.205);
    for (const s of [-1, 1]) {
      const l = part(this.torso, new THREE.BoxGeometry(0.02, 0.2, 0.02), this.glowMat, s * 0.12, 0.5, -0.19, false);
      l.rotation.z = s * 0.35;
    }
    part(this.torso, new THREE.CylinderGeometry(0.13, 0.17, 0.09, 10), gold, 0, 0.92, 0); // the collar
    armour(this.torso, 'edgeChest', (f) => {
      // The breastplate in four, a keel down it, ribs of plate below, a gorget; and down his back, a spine
      f.twice(() => {
        f.put('white', slice([[0.02, -0.13], [0.16, -0.1], [0.24, 0.04], [0.2, 0.13], [0.03, 0.1]], 0.03, 0.01), 0.0, 0.74, -0.205, -0.12, Math.PI - 0.32, 0).put('shell', slice([[0.03, -0.02], [0.19, 0.0], [0.23, 0.1], [0.06, 0.07]], 0.028, 0.009), 0.0, 0.83, -0.2, -0.5, Math.PI - 0.32, 0);
        for (let i = 0; i < 3; i++) f.put(i % 2 ? 'shell' : 'white', slice([[0.02, -0.02], [0.14 - i * 0.014, 0.0], [0.15 - i * 0.014, 0.045], [0.02, 0.035]], 0.022, 0.007), 0, 0.53 - i * 0.052, -0.175 + i * 0.014, 0.1, Math.PI - 0.38, 0);
        f.put('dark', new THREE.BoxGeometry(0.05, 0.008, 0.01), 0.14, 0.77, -0.2, 0, 0.32, 0.2).put('dark', new THREE.BoxGeometry(0.05, 0.008, 0.01), 0.14, 0.75, -0.2, 0, 0.32, 0.2).put('gold', rod(0.01, 0.02, 8), 0.2, 0.69, -0.17, Math.PI / 2);
        f.put('frame', hose([[0.1, 0.36, 0.12], [0.18, 0.24, 0.1], [0.12, 0.08, 0.12]], 0.014, 12));
      });
      f.put('gold', chamfer(0.03, 0.22, 0.03, 0.008, { tx: 0.5 }), 0, 0.8, -0.225, -0.18);
      for (let i = 0; i < 8; i++) f.put('steel', chamfer(0.07 - i * 0.003, 0.045, 0.05, 0.01, { tz: 0.6 }), 0, 0.86 - i * 0.085, 0.215 - Math.abs(i - 2) * 0.012, -0.2);
    });
    armour(this.pelvis, 'edgeHips', (f) => {
      f.put('gold', slice([[-0.05, 0], [0, -0.05], [0.05, 0], [0, 0.05]], 0.03, 0.01), 0, 0.06, -0.22).put('white', slice([[-0.05, 0.02], [0.05, 0.02], [0.06, -0.16], [0, -0.3], [-0.06, -0.16]], 0.022, 0.008), 0, 0, -0.21, 0.08).put('glow', new THREE.BoxGeometry(0.008, 0.12, 0.01), 0, -0.11, -0.232, 0.08);
      f.twice(() => { for (let i = 0; i < 3; i++) f.put(i % 2 ? 'white' : 'shell', slice([[-0.055, 0], [0.055, 0], [0.065, -0.1], [0, -0.135], [-0.065, -0.1]], 0.02, 0.007), 0.13 + i * 0.008, 0.01 - i * 0.075, -0.17 - i * 0.004, 0.12, -0.55, 0.08); });
    });
    // A fan of blade-fins on his back
    for (const [a, len] of [[-0.75, 0.5], [-0.26, 0.7], [0.26, 0.7], [0.75, 0.5]] as const) {
      const f = part(this.torso, extrude(bladeShape(len, 0.11, 0.03), 0.02), shell, Math.sin(a) * 0.1, 0.62, 0.17);
      f.rotation.set(0.95, 0, -a);
      const fe = part(this.torso, extrude(edgeShape(len, 0.11, 0.03, 0.016), 0.026, 0), this.glowMat, Math.sin(a) * 0.1, 0.62, 0.17, false);
      fe.rotation.copy(f.rotation);
      this.fins.push(f, fe);
    }

    // Head: a narrow helm, a white faceplate with a slit visor, a swept crest
    this.neck = joint(this.torso, 0, 0.98, 0);
    part(this.neck, new THREE.CylinderGeometry(0.06, 0.08, 0.12, 8), dark, 0, 0.02, 0);
    const helm = part(this.neck, new THREE.SphereGeometry(0.13, 14, 12), shell, 0, 0.21, 0.01);
    helm.scale.set(0.9, 1.2, 1.12);
    // The faceplate: a white mask over the front of the helm, coming to a point at the chin
    const mask = part(this.neck, new THREE.SphereGeometry(0.135, 14, 10, Math.PI * 1.5 - 0.95, 1.9, 0.5, 1.6), white, 0, 0.21, 0.01);
    mask.scale.set(0.92, 1.22, 1.15);
    const chin = part(this.neck, new THREE.ConeGeometry(0.05, 0.12, 4), white, 0, 0.06, -0.1);
    chin.rotation.set(Math.PI + 0.4, Math.PI / 4, 0);
    part(this.neck, new THREE.BoxGeometry(0.17, 0.032, 0.02), dark, 0, 0.235, -0.145, false);
    this.visor = part(this.neck, new THREE.BoxGeometry(0.15, 0.014, 0.012), this.glowMat, 0, 0.235, -0.152, false);
    for (const s of [-1, 1]) {
      const fin = part(this.neck, new THREE.ConeGeometry(0.035, 0.22, 4), white, s * 0.13, 0.24, 0.04);
      fin.rotation.set(0.9, 0, -s * 0.5);
    }
    armour(this.neck, 'edgeHelm', (f) => {
      f.twice(() => {
        f.put('shell', slice([[-0.11, -0.12], [0.03, -0.17], [0.11, -0.02], [0.06, 0.1], [-0.1, 0.08]], 0.016, 0.006), 0.125, 0.18, 0.0, 0, Math.PI / 2, 0).put('white', slice([[0.0, 0.02], [0.1, 0.045], [0.115, 0.01], [0.02, -0.02]], 0.02, 0.006), 0.0, 0.265, -0.155, 0.1, Math.PI - 0.5, 0);
        f.put('gold', turned([[0, -0.01], [0.03, -0.01], [0.034, 0.004], [0.018, 0.016], [0, 0.016]], 16), 0.135, 0.21, 0.02, 0, 0, -Math.PI / 2);
        for (let i = 0; i < 4; i++) f.put('dark', new THREE.BoxGeometry(0.006, 0.045, 0.01), 0.022 + i * 0.016, 0.13, -0.152 + i * 0.008, 0.2);
      });
      f.put('shell', chamfer(0.03, 0.2, 0.05, 0.01), 0, 0.33, -0.08, -0.5);
    });
    const crest = part(this.neck, extrude(bladeShape(0.55, 0.09, 0.05), 0.02), shell, 0, 0.3, -0.06);
    crest.rotation.set(1.1, Math.PI / 2, 0);
    const crestEdge = part(this.neck, extrude(edgeShape(0.55, 0.09, 0.05, 0.015), 0.026, 0), this.glowMat, 0, 0.3, -0.06, false);
    crestEdge.rotation.copy(crest.rotation);

    // Arms: pivots at the shoulder, upper arm down (-Y), an elbow, a gauntleted forearm, a fist
    for (const [s, k] of [[1, 'R'], [-1, 'L']] as const) {
      const sh = joint(this.torso, s * 0.4, 0.8, 0);
      // Layered pauldrons over the shoulder (the left, the off hand, bigger)
      const big = k === 'L' ? 1.2 : 1;
      for (let i = 0; i < 2; i++) {
        const p = part(this.torso, new THREE.SphereGeometry(0.15 * big - i * 0.02, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), i ? white : shell, s * (0.42 + i * 0.05), 0.84 - i * 0.07, 0);
        p.scale.set(1.15, 0.7, 1.15);
        p.rotation.z = -s * (0.45 + i * 0.25);
      }
      const trim = part(this.torso, new THREE.TorusGeometry(0.15 * big, 0.012, 6, 18), gold, s * 0.42, 0.84, 0);
      trim.rotation.set(Math.PI / 2, 0, -s * 0.45, 'ZYX');
      trim.scale.set(1.15, 1.15, 1);
      armour(this.torso, `edgePauldron${k}`, (f) => f.at(0.42, 0.84, 0, () => {
        // Four lames, each under the last, gold at their edges, a ridge up the top one
        for (let i = 0; i < 4; i++) { const q = (0.165 - i * 0.008) * big; f.put(i % 2 ? 'white' : 'shell', ballPlate(q * 1.2, q * 0.86, q * 1.2, -8, 188, 44 - i * 26, 80 - i * 26 - (i ? 6 : 0), 0.018, 0.006, 16, 4), i * 0.012, -i * 0.03, 0); }
        f.put('gold', slice([[-0.02, 0], [0.02, 0], [0.035, 0.13 * big], [0, 0.17 * big], [-0.035, 0.13 * big]], 0.02, 0.006), 0.12 * big, 0.06, 0, 0, Math.PI / 2, 0.9).put('steel', turned([[0, 0], [0.03, 0], [0.034, 0.012], [0.018, 0.028], [0, 0.03]], 14), 0.05, 0.13 * big, 0, 0, 0, -0.3);
      }, 0, 0, -0.35), s);
      armour(sh, 'edgeUpper', (f) => { f.put('white', ballPlate(0.082, 0.2, 0.085, -30, 210, -40, 40, 0.016, 0.006, 12, 6), 0, -0.2, 0); f.piston([-0.02, -0.06, 0.06], [-0.01, -0.33, 0.055], 0.013); }, s);
      part(sh, new THREE.SphereGeometry(0.075, 10, 8), dark);
      part(sh, new THREE.CylinderGeometry(0.06, 0.05, 0.34, 8), dark, 0, -0.19, 0);
      const el = joint(sh, 0, -0.38, 0);
      part(el, new THREE.SphereGeometry(0.055, 10, 8), shell);
      part(el, new THREE.CylinderGeometry(0.075, 0.055, 0.3, 8), white, 0, -0.17, 0); // the gauntlet
      const vamb = part(el, new THREE.ConeGeometry(0.04, 0.22, 4), shell, s * 0.07, -0.14, 0.02);
      vamb.rotation.z = s * 0.25;
      part(el, rbox(0.09, 0.1, 0.1, 0.025), dark, 0, -0.36, 0); // the fist
      armour(el, 'edgeFore', (f) => {
        f.put('shell', ballPlate(0.095, 0.24, 0.095, 20, 200, -48, 36, 0.018, 0.007, 11, 7), 0, -0.17, 0).put('gold', turned([[0.06, -0.012], [0.085, -0.012], [0.09, 0], [0.085, 0.012], [0.06, 0.012]], 20), 0, -0.3, 0).put('glow', new THREE.BoxGeometry(0.01, 0.13, 0.012), 0.103, -0.15, -0.02);
        for (let i = 0; i < 4; i++) f.put('steel', chamfer(0.021, 0.075, 0.034, 0.006), -0.036 + i * 0.024, -0.385, -0.05, 0.25);
        f.put('white', chamfer(0.1, 0.07, 0.03, 0.01), 0, -0.34, -0.055).put('steel', chamfer(0.026, 0.08, 0.035, 0.007), -0.055, -0.36, -0.02, 0.3, 0, 0.3);
      }, s);
      this.shoulders[k] = sh;
      this.elbows[k] = el;
    }
    this.hand = joint(this.elbows.R, 0, -0.37, 0);
    const sw = sword(steel, this.bladeMat, dark, gold, this.glowMat, this.auraMat);
    this.sword = sw.root;
    this.aura = sw.aura;
    this.hand.add(this.sword);

    // His guard: a faint shimmer of an arc in front of him
    const g = EDGE.guardAngle;
    this.guard = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.5, 24, 1, true, Math.PI - g, 2 * g), this.guardMat);
    this.guard.position.y = 1.3;
    this.root.add(this.guard);
    // Stars round his head when he's staggered
    this.stars = joint(this.neck, 0, 0.45, 0);
    for (let i = 0; i < 4; i++) {
      const st = part(this.stars, new THREE.OctahedronGeometry(0.06), new THREE.MeshBasicMaterial({ color: i % 2 ? GOLD : '#ffffff' }), Math.cos((i / 4) * Math.PI * 2) * 0.28, 0, Math.sin((i / 4) * Math.PI * 2) * 0.28, false);
      st.scale.y = 1.6;
    }
    // His scarf: wound at the collar, two tails streaming behind
    const scarfMat = new THREE.MeshStandardMaterial({ map: scarfTexture(), metalness: 0.1, roughness: 0.7, side: THREE.DoubleSide });
    const wrap = part(this.torso, new THREE.TorusGeometry(0.15, 0.05, 8, 16), scarfMat, 0, 0.9, 0.01);
    wrap.rotation.x = Math.PI / 2 + 0.15;
    wrap.scale.set(1, 0.82, 1);
    for (const [len, w, side, phase] of [[1.7, 0.2, 0.05, 0], [1.05, 0.15, -0.07, 1.7]] as const) {
      const mesh = part(this.torso, ribbonGeometry(), scarfMat, 0, 0, 0);
      mesh.frustumCulled = false;
      this.scarves.push({ mesh, len, w, side, phase });
    }
    // (His light stays in the scene, never hidden: off is intensity 0)
    scene.add(this.light);
    this.root.add(this.body);
    this.root.visible = false;
    scene.add(this.root);

    // His waves: crescents of light skimming the deck
    this.waveMat = new THREE.MeshBasicMaterial({ map: crescentTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const cg = crescentGeometry(EDGE.waveWidth);
    for (let i = 0; i < WAVES; i++) {
      const m = new THREE.Mesh(cg, this.waveMat);
      m.visible = false;
      m.frustumCulled = false;
      scene.add(m);
      this.waves.push(m);
    }
    // The line he'll lunge along, and the streak he leaves
    this.lineMat = new THREE.MeshBasicMaterial({ map: chevronTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2 });
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.line = new THREE.Mesh(flat, this.lineMat);
    this.line.visible = false;
    scene.add(this.line);
    this.streak = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), this.streakMat);
    this.streak.visible = false;
    scene.add(this.streak);
    // Where he'll land
    this.mark = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(EDGE.slamRadius - 0.12, EDGE.slamRadius, 48).rotateX(-Math.PI / 2);
    this.mark.add(new THREE.Mesh(ringGeo, this.markMat));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(EDGE.slamRadius, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.15, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.mark.add(disc);
    const inner = new THREE.Mesh(ringGeo, this.markMat);
    inner.name = 'inner';
    this.mark.add(inner);
    this.mark.visible = false;
    scene.add(this.mark);
    // Shockwave rings: a low wall of light rolling out
    const wall = new THREE.CylinderGeometry(1, 1, EDGE.ringHigh, 48, 1, true).translate(0, EDGE.ringHigh / 2, 0);
    for (let i = 0; i < RINGS; i++) {
      const m = new THREE.Mesh(wall, this.ringMat);
      m.visible = false;
      scene.add(m);
      this.rings.push(m);
    }
    this.arc = new SlashArc(scene);
    for (let i = 0; i < EDGE.bits.count; i++) {
      const o = new THREE.Group();
      const f = new THREE.Mesh(extrude(bladeShape(1.05, 0.2, 0.05), 0.04), this.shellMat);
      const edge = new THREE.MeshBasicMaterial({ color: RED });
      const fe = new THREE.Mesh(extrude(edgeShape(1.05, 0.2, 0.05, 0.035), 0.05, 0), edge);
      // (Its point forward, -Z)
      for (const m of [f, fe]) {
        m.rotation.x = -Math.PI / 2;
        m.position.z = 0.5;
        o.add(m);
      }
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), this.auraMat);
      o.add(halo);
      const lineMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1), lineMat);
      o.visible = line.visible = false;
      scene.add(o, line);
      this.bits.push({ root: o, edge, line, lineMat });
    }
  }

  /** A feint: the edge flashes white, as if to cut. */
  feint(): void {
    this.feintT = 0;
  }

  /** A cut of his combo starts (0, 1; 2 the big one): the blade sweeps, leaving an arc. */
  slash(combo: number): void {
    this.slashT = 0;
    this.slashK = combo;
    const b = this.root;
    const at = { x: b.position.x, y: b.position.y + 1.45, z: b.position.z };
    this.arc.swing(at, b.rotation.y, combo === 0 ? 0 : combo === 1 ? 1 : 2, combo === 2 ? -0.5 : 0, 1.3);
  }

  /** He lunges: a streak along the line. */
  lunge(): void {
    this.lungeT = 0;
    this.streakFrom.copy(this.root.position);
    this.streakTo.copy(this.root.position);
  }

  /** A shot glanced off his guard. */
  parry(): void {
    this.parryT = 0;
  }

  /** A full charge knocked his guard aside. */
  broke(): void {
    this.brokeT = 0;
  }

  /** What he's doing now, as a pose to blend toward (and whether to go straight there). */
  private target(b: Boss, time: number): { p: Pose; rate: number } {
    const e = b.edge!;
    const half = e.raged;
    const at = <T,>(pair: readonly T[]) => pair[half ? 1 : 0];
    switch (b.mode) {
      case 'caught': {
        // Shorted: down on his knees, blade dropped to the floor, every joint jerking as it goes through him; then
        // slumped, dead weight; then stirring
        const k = Math.max(0, 1 - b.t / 1.3), j = Math.sin(time * 61) * 0.22 * k, q = Math.sin(time * 47) * 0.18 * k;
        const wake = Math.max(0, b.t - at(EDGE.pylon.down) + 0.6) / 0.6;
        return { p: pose({ crouch: 0.72 - wake * 0.3, lean: 0.75 + j - k * 0.9 - wake * 0.3, twist: q, hipR: 1.5, hipL: 1.4, kneeR: 2.2, kneeL: 2.1, armR: v(0.45 + q, -0.85, -0.1), elbowR: 0.2 + k * 0.6, blade: v(0.75, -0.35, -0.5), armL: v(-0.45 - q, -0.85, 0.05), elbowL: 0.25 + k * 0.6, head: 0.85 - k * 1.3 + j - wake * 0.7 }), rate: k > 0 ? 40 : 7 };
      }
      case 'grid':
        // The blade's point to the ground, both hands on it, head down: measuring. Then flung wide as they cut
        if (e.stage === 0 && b.t < at(EDGE.grid.warn) - 0.05) return { p: pose({ crouch: 0.18, lean: 0.25, twist: 0, hipR: 0.35, hipL: -0.3, kneeR: 0.5, kneeL: 0.5, armR: v(0.05, -0.75, -0.65), elbowR: 0.2, blade: v(0, -1, -0.08), armL: v(-0.05, -0.75, -0.65), elbowL: 0.2, head: 0.35 }), rate: 12 };
        if (e.stage === 0) return { p: pose({ crouch: 0.1, lean: -0.1, twist: 0.4, armR: v(0.95, 0.1, -0.2), elbowR: 0.05, blade: v(0.9, 0.2, -0.2), armL: v(-0.95, 0.1, -0.2), elbowL: 0.05, head: -0.15 }), rate: 34 };
        return { p: pose({ crouch: 0.22, lean: 0.35, twist: 0.2, armR: v(0.5, -0.8, -0.1), elbowR: 0.2, blade: v(0.5, -0.7, -0.4), armL: v(-0.4, -0.85, 0), elbowL: 0.2, head: 0.3 }), rate: 7 };
      case 'bits':
        // An arm flung up: go
        return { p: pose({ crouch: 0.1, lean: -0.15, twist: -0.3, hipR: 0.3, hipL: -0.3, kneeR: 0.3, kneeL: 0.3, armR: v(0.5, -0.7, 0.3), elbowR: 0.3, blade: v(0.5, -0.6, 0.6), armL: v(-0.25, 0.95, -0.35), elbowL: 0.05, head: -0.2 }), rate: 16 };
      case 'siphon':
        if (e.stage === 0) return { p: pose({ crouch: 0, lean: 0.25, twist: 0.2, hipR: 1.3, hipL: 1.0, kneeR: 1.9, kneeL: 1.7, armR: v(0.7, 0.2, 0.3), elbowR: 0.3, blade: v(0.6, -0.4, 0.6), armL: v(-0.5, 0.3, -0.7), elbowL: 0.1 }), rate: 16 };
        // One hand flat to the pylon, his head back, drinking it in
        return { p: pose({ crouch: 0.12, lean: 0.12, twist: 0.35, hipR: 0.3, hipL: -0.35, kneeR: 0.4, kneeL: 0.3, armR: v(0.55, -0.8, 0.2), elbowR: 0.15, blade: v(0.45, -0.75, 0.45), armL: v(-0.1, 0.15 + Math.sin(time * 30) * 0.02, -1), elbowL: 0.05, head: -0.35 }), rate: 12 };
      case 'counter':
        // His stance: low, the blade held level at you, quite still. Then straight through you; then over-extended
        if (e.stage === 0) return { p: pose({ crouch: 0.4, lean: 0.15, twist: 0.5, hipR: 0.7, hipL: -0.5, kneeR: 1.1, kneeL: 0.8, armR: v(0.3, 0.05, -0.95), elbowR: 0.5, blade: v(-0.15, 0.02, -1), armL: v(-0.5, -0.6, 0.4), elbowL: 0.4, head: 0.05 }), rate: 10 };
        if (e.stage === 1) return { p: pose({ crouch: 0.3, lean: 0.55, twist: 0.6, hipR: 1.1, hipL: -0.9, kneeR: 0.6, kneeL: 0.1, armR: v(0.05, -0.05, -1), elbowR: 0, blade: v(0, 0, -1), armL: v(-0.6, 0.1, 0.8), elbowL: 0.2 }), rate: 40 };
        return { p: pose({ crouch: 0.1, lean: -0.1, twist: -0.2, armR: v(0.6, -0.8, 0.1), elbowR: 0.3, blade: v(0.5, -0.8, 0.2), head: -0.1 }), rate: 8 };
      case 'dash':
        if (e.stage === 0) return { p: pose({ crouch: 0.45, lean: 0.5, twist: 0.3, hipR: 0.9, hipL: -0.4, kneeR: 1.4, kneeL: 1.0, armR: v(0.6, -0.5, 0.6), elbowR: 0.4, blade: v(0.5, -0.3, 0.8), armL: v(-0.4, -0.5, -0.6), elbowL: 0.3 }), rate: 20 };
        return { p: pose({ crouch: 0.35, lean: 0.7, twist: 0.3, hipR: 1.2, hipL: -0.8, kneeR: 0.7, kneeL: 0.2, armR: v(0.6, -0.4, 0.7), elbowR: 0.3, blade: v(0.5, -0.2, 0.85), armL: v(-0.5, -0.2, -0.8), elbowL: 0.2 }), rate: 40 };
      case 'hop':
        return b.t < 0.15
          ? { p: pose({ crouch: 0.4, lean: 0.3, hipR: 0.9, hipL: 0.6, kneeR: 1.4, kneeL: 1.2 }), rate: 30 }
          : { p: pose({ crouch: 0, lean: 0.2, twist: 0.2, hipR: 1.3, hipL: 1.0, kneeR: 1.9, kneeL: 1.7, armR: v(0.7, 0.2, 0.3), elbowR: 0.3, blade: v(0.6, -0.4, 0.6), armL: v(-0.8, 0.3, 0.2), elbowL: 0.2 }), rate: 14 };
      case 'intro': {
        if (e.cinematic) return this.cinePose(b);
        // Drops in (legs tucked), lands crouched, rises, and salutes: blade upright before his face
        if (b.t < 0.6) return { p: pose({ hipR: 1.2, hipL: 0.9, kneeR: 1.8, kneeL: 1.6, armR: v(0.6, 0.3, 0.2), blade: v(0.3, 0.9, 0.3), crouch: 0 }), rate: 30 };
        if (b.t < 1.0) return { p: pose({ crouch: 0.45, lean: 0.4, hipR: 1.0, hipL: -0.2, kneeR: 1.4, kneeL: 1.5, armR: v(0.7, -0.6, -0.1), blade: v(0.5, -0.7, 0.4), elbowR: 0.2 }), rate: 30 };
        if (b.t < 1.7) return { p: pose({ crouch: 0, lean: -0.05, twist: 0, hipR: 0.05, hipL: -0.05, kneeR: 0.05, kneeL: 0.05, armR: v(0.15, -0.5, -0.85), elbowR: 1.9, blade: v(0, 1, -0.05), armL: v(-0.3, -1, 0.1), elbowL: 0.1 }), rate: 9 };
        return { p: GUARD, rate: 8 };
      }
      case 'idle':
        return { p: pose({ blade: v(-0.2 + Math.sin(time * 1.7) * 0.05, 0.75, -0.6), head: 0.05 }), rate: 10 };
      case 'slash': {
        const warn = at(EDGE.slashWarn);
        if (b.t < warn) return { p: windup(0), rate: 14 };
        const k = this.slashK;
        if (this.slashT < EDGE.slashActive + 0.04) return { p: cutting(k, this.slashT / EDGE.slashActive), rate: 60 };
        if (k + 1 < e.combo) return { p: windup(k + 1), rate: 22 };
        // Done: blade down, open
        return { p: pose({ ...(k === 2 ? chop(2.3) : sweep(k === 0 ? -1.5 : 1.5)), lean: 0.3, crouch: 0.2, elbowR: 0.4, armR: v(k === 1 ? 0.6 : -0.4, -0.8, -0.3), blade: v(k === 1 ? 0.4 : -0.5, -0.6, -0.5) }), rate: 6 };
      }
      case 'lunge':
        if (e.stage === 0)
          return { p: pose({ crouch: 0.35, lean: 0.35, twist: 0.7, hipR: 0.7, hipL: -0.6, kneeR: 1.1, kneeL: 0.7, armR: v(0.5, -0.4, 0.75), elbowR: 1.3, blade: v(0.05, 0.05, -1), armL: v(-0.2, -0.2, -1), elbowL: 0.3 }), rate: 12 };
        if (e.stage === 1)
          return { p: pose({ crouch: 0.3, lean: 0.55, twist: 0.6, hipR: 1.1, hipL: -0.9, kneeR: 0.6, kneeL: 0.1, armR: v(0.05, -0.05, -1), elbowR: 0, blade: v(0, 0, -1), armL: v(-0.6, 0.1, 0.8), elbowL: 0.2 }), rate: 40 };
        // Over-extended, his back to you
        return { p: pose({ crouch: 0.3, lean: 0.45, twist: 0.4, hipR: 1.0, hipL: -0.7, kneeR: 0.8, kneeL: 0.3, armR: v(0.1, -0.6, -0.8), elbowR: 0.1, blade: v(0.1, -0.5, -0.85), armL: v(-0.7, -0.4, 0.5), elbowL: 0.4 }), rate: 7 };
      case 'wave': {
        const warn = at(EDGE.waveWarn);
        if (b.t < warn)
          return e.low
            ? { p: pose({ crouch: 0.35, lean: 0.3, twist: -0.6, hipR: 0.5, hipL: -0.5, kneeR: 1.0, kneeL: 0.8, armR: v(0.8, -0.55, 0.2), elbowR: 0.2, blade: v(0.7, -0.6, 0.4) }), rate: 12 }
            : { p: pose({ crouch: 0.05, lean: -0.05, twist: -0.6, armR: v(0.6, 0.75, 0.3), elbowR: 0.6, blade: v(0.75, 0.35, 0.55) }), rate: 12 };
        const y = e.low ? -0.35 : 0.05;
        return { p: pose({ ...sweep(-1.4, y), crouch: e.low ? 0.35 : 0.15, lean: 0.25 }), rate: b.t < warn + 0.15 ? 40 : 6 };
      }
      case 'slam':
        if (e.stage === 0) return { p: pose({ crouch: 0.45, lean: 0.35, hipR: 0.8, hipL: 0.5, kneeR: 1.5, kneeL: 1.3, armR: v(0.2, 0.95, 0.2), elbowR: 0.3, blade: v(0, 0.5, 0.85), armL: v(-0.3, -0.7, -0.4) }), rate: 16 };
        if (e.stage === 1) return { p: pose({ crouch: 0, lean: 0.1, twist: 0, hipR: 1.1, hipL: 0.9, kneeR: 1.7, kneeL: 1.6, armR: v(0.1, 1, 0.15), elbowR: 0.2, blade: v(0, 0.7, 0.7), armL: v(-0.1, 1, 0.1), elbowL: 0.3 }), rate: 10 };
        // Stuck: his blade in the deck
        return { p: pose({ crouch: 0.55, lean: 0.6, twist: 0.1, hipR: 1.2, hipL: -0.3, kneeR: 1.6, kneeL: 1.3, armR: v(0.05, -0.75, -0.65), elbowR: 0.1, blade: v(0, -1, -0.25), armL: v(-0.1, -0.8, -0.6), elbowL: 0.1, head: 0.3 }), rate: 30 };
      case 'dazed': {
        const wob = Math.sin(time * 9) * 0.15;
        return { p: pose({ lean: -0.3 + wob * 0.5, twist: -0.3 + wob, crouch: 0.15, hipR: 0.1, hipL: -0.4, kneeR: 0.5, kneeL: 0.3, armR: v(1, 0.3, 0.45), elbowR: 0.3, blade: v(0.6, -0.55, 0.6), armL: v(-0.9, 0.2, 0.3), elbowL: 0.6, head: -0.4 }), rate: 12 };
      }
      case 'phase':
        // He shuts down where he stands: his head drops, his arms drop
        if (b.t < EDGE.shift.up) return { p: pose({ crouch: 0.3, lean: 0.7, twist: 0, hipR: 0.35, hipL: 0.1, kneeR: 0.8, kneeL: 0.6, armR: v(0.15, -0.98, -0.1), elbowR: 0.05, blade: v(0.2, -0.95, -0.2), armL: v(-0.15, -0.98, -0.1), elbowL: 0.05, head: 1.0 }), rate: 5 };
        // Up again, all at once; and round, the blade out at arm's length
        if (b.t < EDGE.shift.cut) return { p: pose({ crouch: 0.15, lean: 0.05, twist: 0.5, hipR: 0.4, hipL: -0.4, kneeR: 0.4, kneeL: 0.4, armR: v(1, 0.05, -0.05), elbowR: 0, blade: v(1, 0.02, -0.05), armL: v(-0.9, 0.1, 0.3), elbowL: 0.1, head: -0.1 }), rate: 30 };
        // ...and stands there while everything round him goes
        return { p: pose({ crouch: 0.02, lean: -0.08, twist: 0.1, armR: v(0.5, -0.85, 0), elbowR: 0.05, blade: v(0.5, -0.8, -0.3), armL: v(-0.4, -0.9, 0), elbowL: 0.05, head: -0.12 }), rate: 5 };
      case 'dying':
        // Down on one knee, his blade planted
        return { p: pose({ crouch: 0.6, lean: 0.45, twist: 0.1, hipR: 1.4, hipL: -0.4, kneeR: 1.5, kneeL: 1.7, armR: v(0.2, -0.6, -0.75), elbowR: 0.2, blade: v(0.05, -1, -0.1), armL: v(-0.3, -1, 0.1), elbowL: 0.1, head: 0.6 }), rate: 5 };
      default:
        return { p: GUARD, rate: 10 };
    }
  }

  /** His scarf, streaming: back and down at rest, out behind him (and rippling harder) as he moves. */
  private scarf(time: number, speed: number, up: number): void {
    this.flow += (Math.min(1, speed / 6 + Math.abs(up) / 5) - this.flow) * 0.12;
    const f = this.flow;
    for (const sc of this.scarves) {
      const pos = (sc.mesh.geometry.getAttribute('position') as THREE.BufferAttribute);
      const a = pos.array as Float32Array;
      // From the back of the collar, out behind (+Z) and down; more out than down as it streams
      let x = sc.side, y = 0.88, z = 0.12;
      const seg = sc.len / SCARF_N;
      for (let i = 0; i <= SCARF_N; i++) {
        const k = i / SCARF_N;
        const wave = Math.sin(time * (5 + f * 7) - k * 6 + sc.phase) * (0.15 + f * 0.25) * k;
        const droop = 1 - f * 0.85;
        const dirY = -(0.35 + 0.6 * droop * k) + (up < 0 ? -up * 0.05 : 0);
        const dirZ = 0.55 + f * 0.6 - droop * k * 0.3;
        const l = Math.hypot(dirY, dirZ) || 1;
        if (i > 0) {
          y += (dirY / l) * seg;
          z += (dirZ / l) * seg;
          x += wave * seg * 0.8;
        }
        const half = sc.w * (1 - k * 0.25) / 2;
        const tw = wave * 0.6;
        a.set([x - half * Math.cos(tw), y + wave * 0.08, z + half * Math.sin(tw)], i * 6);
        a.set([x + half * Math.cos(tw), y - wave * 0.08, z - half * Math.sin(tw)], i * 6 + 3);
      }
      pos.needsUpdate = true;
      sc.mesh.geometry.computeVertexNormals();
    }
  }

  /** The first time: up on a roof over the square at ease, the blade on his shoulder; crouches; leaps down; lands;
   *  draws his blade (down out of the air, high over his head); stands at ease as the building he was on slides
   *  in half behind him; salutes. */
  private cinePose(b: Boss): { p: Pose; rate: number } {
    const C = EDGE.cine;
    const t = b.t;
    if (t < C.leap[0] - 0.5) return { p: pose({ crouch: 0.02, lean: -0.08, twist: 0.1, hipR: 0.15, hipL: -0.15, kneeR: 0.1, kneeL: 0.1, armR: v(0.45, 0.7, 0.3), elbowR: 1.6, blade: v(0.2, -0.3, 0.95), armL: v(-0.25, -1, 0), elbowL: 0.1, head: 0.35 }), rate: 4 };
    if (t < C.leap[0]) return { p: pose({ crouch: 0.45, lean: 0.4, hipR: 1.0, hipL: 0.6, kneeR: 1.5, kneeL: 1.3, armR: v(0.6, -0.3, 0.6), elbowR: 0.4, blade: v(0.4, -0.2, 0.9), armL: v(-0.4, -0.6, -0.6), elbowL: 0.3, head: 0.3 }), rate: 10 };
    if (t < C.leap[1]) return { p: pose({ crouch: 0, lean: 0.25, twist: 0, hipR: 1.2, hipL: 0.9, kneeR: 1.8, kneeL: 1.6, armR: v(0.6, 0.3, 0.2), elbowR: 0.3, blade: v(0.3, 0.6, 0.6), armL: v(-0.6, 0.2, -0.6), elbowL: 0.3 }), rate: 12 };
    if (t < C.leap[1] + 0.5) return { p: pose({ crouch: 0.55, lean: 0.5, hipR: 1.1, hipL: -0.3, kneeR: 1.6, kneeL: 1.6, armR: v(0.6, -0.6, 0.2), elbowR: 0.2, blade: v(0.5, -0.8, 0.2), armL: v(-0.8, -0.2, 0.3), elbowL: 0.2, head: 0.3 }), rate: 30 };
    if (t < C.draw[0]) return { p: pose({ crouch: 0.05, lean: 0, armR: v(0.3, -0.95, 0), elbowR: 0.1, blade: v(0.2, -1, 0), armL: v(-0.3, -0.95, 0), elbowL: 0.1, head: 0 }), rate: 5 };
    if (t < (C.draw[0] + C.draw[1]) / 2) return { p: pose({ crouch: 0, lean: -0.15, twist: 0, armR: v(0.1, 1, 0.05), elbowR: 0.05, blade: v(0, 1, 0), armL: v(-0.3, -0.95, 0), elbowL: 0.1, head: -0.45 }), rate: 6 };
    if (t < C.draw[1]) return { p: pose({ crouch: 0.2, lean: 0.1, twist: 0.3, armR: v(0.7, -0.3, -0.6), elbowR: 0.2, blade: v(0.6, -0.3, -0.7), armL: v(-0.4, -0.7, 0.3), elbowL: 0.3 }), rate: 14 };
    if (t < C.salute) return { p: pose({ crouch: 0.05, lean: 0, twist: 0.15, armR: v(0.5, -0.7, -0.2), elbowR: 0.3, blade: v(0.5, -0.5, -0.7), head: -0.05 }), rate: 5 };
    if (t < C.end - 0.9) return { p: pose({ crouch: 0, lean: -0.05, twist: 0, hipR: 0.05, hipL: -0.05, kneeR: 0.05, kneeL: 0.05, armR: v(0.15, -0.5, -0.85), elbowR: 1.9, blade: v(0, 1, -0.05), armL: v(-0.3, -1, 0.1), elbowL: 0.1 }), rate: 9 };
    return { p: GUARD, rate: 8 };
  }

  /** His lights are out (shut down at half health; or dead weight, once a short's gone through him). */
  private off(b: Boss): boolean {
    if (b.mode === 'phase') return b.t < EDGE.shift.up;
    return b.mode === 'caught' && (b.t > 1.3 ? b.t < 2.6 : Math.random() < 0.4);
  }

  /** Puts the joints where the pose says. */
  private apply(p: Pose): void {
    this.pelvis.position.y = 1.15 - p.crouch;
    this.torso.rotation.set(-p.lean, p.twist, 0, 'YXZ');
    this.pelvis.rotation.y = -p.twist * 0.35; // the hips turn a little with him
    this.hips.R.rotation.set(p.hipR, 0, 0.06);
    this.hips.L.rotation.set(p.hipL, 0, -0.06);
    this.knees.R.rotation.x = -p.kneeR;
    this.knees.L.rotation.x = -p.kneeL;
    // Feet kept level-ish on the deck
    (this.knees.R.children.at(-1) as THREE.Object3D).rotation.x = p.kneeR - p.hipR;
    (this.knees.L.children.at(-1) as THREE.Object3D).rotation.x = p.kneeL - p.hipL;
    this.neck.rotation.x = -p.head + p.lean * 0.5;
    this.shoulders.R.quaternion.setFromUnitVectors(DOWN, p.armR);
    this.shoulders.L.quaternion.setFromUnitVectors(DOWN, p.armL);
    this.elbows.R.rotation.x = p.elbowR;
    this.elbows.L.rotation.x = p.elbowL;
    // The blade points where the pose says, whatever the arm's doing
    const handQ = this.shoulders.R.quaternion.clone().multiply(this.elbows.R.quaternion);
    this.sword.quaternion.copy(handQ.invert().multiply(new THREE.Quaternion().setFromUnitVectors(UP, p.blade)));
  }

  sync(b: Boss | null, time: number): void {
    const e = b?.edge;
    const dt = 1 / 60;
    this.arc.update(dt);
    for (const w of this.waves) w.visible = false;
    for (const r of this.rings) r.visible = false;
    this.line.visible = false;
    this.mark.visible = false;
    for (const k of this.bits) k.root.visible = k.line.visible = false;
    this.lungeT += dt;
    this.feintT += dt;
    this.streak.visible = false;
    if (!b || !e || b.mode === 'dormant' || b.mode === 'dead') {
      this.root.visible = false;
      this.light.intensity = 0;
      return;
    }
    this.slashT += dt;
    this.parryT += dt;
    this.brokeT += dt;
    this.root.visible = true;
    this.root.position.set(b.pos.x, b.pos.y, b.pos.z);
    this.root.rotation.set(0, b.yaw, 0);
    const half = e.raged;
    const at = <T,>(pair: readonly T[]) => pair[half ? 1 : 0];

    // The pose, blended
    const { p, rate } = this.target(b, time);
    const want = copyPose(p);
    if (b.mode === 'idle') {
      // Circling: a stride while he moves
      const moved = Math.hypot(b.pos.x - this.lastPos.x, b.pos.z - this.lastPos.z) / dt;
      const k = Math.min(1, moved / 3);
      this.stride += moved * dt * 3.2;
      want.hipR += Math.sin(this.stride) * 0.45 * k;
      want.hipL -= Math.sin(this.stride) * 0.45 * k;
      want.kneeR += Math.max(0, Math.cos(this.stride)) * 0.5 * k;
      want.kneeL += Math.max(0, -Math.cos(this.stride)) * 0.5 * k;
      want.crouch += Math.abs(Math.sin(this.stride)) * 0.03 * k;
    }
    if (this.parryT < 0.18) {
      // The blade snaps across to turn the shot
      const k = 1 - this.parryT / 0.18;
      want.blade.add(new THREE.Vector3(-0.5 * k, 0.2 * k, 0)).normalize();
      want.twist += 0.15 * k;
    }
    lerpPose(this.cur, want, 1 - Math.exp(-rate * dt));
    this.apply(this.cur);
    const speed = Math.hypot(b.pos.x - this.lastPos.x, b.pos.z - this.lastPos.z) / dt;
    const rise = (b.pos.y - this.lastPos.y) / dt;
    this.scarf(time, Math.min(12, speed), Math.max(-12, Math.min(12, rise)));
    this.lastPos.set(b.pos.x, b.pos.y, b.pos.z);

    // In the air: the intro drop
    if (b.mode === 'intro' && !e.cinematic) this.root.position.y += Math.max(0, 1 - b.t / 0.6) * 10;
    // The blade's not in his hand until he draws it, the first time (it comes down out of the air)
    const C = EDGE.cine;
    const drawing = b.mode === 'intro' && e.cinematic && b.t >= C.leap[1] + 0.5 && b.t < (C.draw[0] + C.draw[1]) / 2;
    this.sword.visible = !(b.mode === 'intro' && e.cinematic && b.t >= C.leap[1] + 0.5 && b.t < C.draw[0] + 0.6);
    if (drawing && this.sword.visible) this.sword.scale.setScalar(Math.min(1, (b.t - C.draw[0] - 0.6) / 0.3 + 0.2));
    else this.sword.scale.setScalar(1);
    this.root.visible = true; // (in two, at the end: src/render/finale.ts)

    // Hit flash
    const flash = b.flash > 0;
    if (flash !== this.flashing) {
      this.flashing = flash;
      for (const m of [this.shellMat, this.whiteMat]) m.emissive.set(flash ? '#ffffff' : '#000000');
    }
    // Wind-ups: the edge flickers white. Open: the gem burns gold. Half health: brighter, and an aura.
    const winding = edgeWinding(b) || this.feintT < 0.18;
    const stance = b.mode === 'counter' && e.stage === 0;
    const open = edgeOpen(b);
    this.glowMat.color.set(winding && beat(time, 16) % 2 === 0 ? '#ffffff' : this.off(b) ? '#301018' : b.mode === 'phase' ? '#ffffff' : RED);
    this.coreMat.emissive.set(open ? GOLD : RED);
    this.coreMat.emissiveIntensity = open ? 1.6 + Math.sin(time * 14) * 0.6 : 0.5;
    this.core.scale.setScalar(open ? 1.35 : 1);
    this.core.rotation.y = time * 2;
    this.light.color.set(open ? GOLD : RED);
    this.light.intensity = !this.root.visible || this.off(b) ? 0 : winding ? 12 : open ? 8 : half ? 7 : 4;
    this.light.position.set(b.pos.x - Math.sin(b.yaw) * 0.6, b.pos.y + 2, b.pos.z - Math.cos(b.yaw) * 0.6);
    this.bladeMat.emissiveIntensity = (open ? 0.25 : half ? 0.8 : 0.45) + Math.sin(time * 6) * 0.1;
    this.visor.scale.x = half ? 1.3 : 1;
    this.aura.visible = half;
    this.auraMat.opacity = 0.22 + Math.sin(time * 10) * 0.08;
    // His guard: a faint shimmer in front, flashing as it turns a shot; gone when he's open
    const guarding = !open && b.mode !== 'dying' && b.mode !== 'intro';
    this.guardMat.opacity = (b.mode === 'phase' && b.t > EDGE.shift.up) || stance ? 0.35 + throb(time, 20) * 0.12 : Math.max(e.braced > 0 ? 0.16 : 0, (1 - this.parryT / 0.25) * 0.7);
    // (Braced against another blast: his guard stays up where you can see it, paler)
    this.guardMat.color.set(e.braced > 0 && !stance ? '#ffd8dc' : RED);
    this.guard.visible = guarding && this.guardMat.opacity > 0.01;
    this.guard.scale.set(1, 1, 1);
    if (b.mode === 'phase' || stance) this.guard.scale.set(1.05, 1, 1.05);
    // Stars when he's staggered
    this.stars.visible = b.mode === 'dazed';
    this.stars.rotation.y = time * 6;
    if (this.brokeT < 0.3) this.body.position.x = Math.sin(this.brokeT * 60) * 0.05 * (1 - this.brokeT / 0.3);
    else this.body.position.x = 0;

    // The line he'll lunge along: chevrons running toward the far end, brighter as it locks
    if (b.mode === 'lunge' && e.stage === 0) {
      const dx = e.to.x - b.pos.x, dz = e.to.z - b.pos.z;
      const len = Math.hypot(dx, dz);
      if (len > 0.2) {
        this.line.visible = true;
        this.line.position.set((b.pos.x + e.to.x) / 2, e.floorY + 0.04, (b.pos.z + e.to.z) / 2);
        this.line.rotation.set(0, Math.atan2(-dx, -dz), 0);
        this.line.scale.set(EDGE.lungeWidth * 2, 1, len);
        this.lineMat.map!.repeat.set(1, len / 1.6);
        this.lineMat.map!.offset.y = -time * 3;
        const locked = b.t >= at(EDGE.lungeWarn) - EDGE.lungeLock;
        this.lineMat.opacity = locked ? 0.7 + 0.3 * Math.abs(throb(time, 30)) : 0.45;
        this.lineMat.color.set(locked ? '#ffffff' : RED);
      }
    }
    // The streak he leaves (a lunge, a dash in, a riposte)
    if ((b.mode === 'lunge' || b.mode === 'dash' || b.mode === 'counter') && e.stage === 1) {
      this.streakTo.set(b.pos.x, b.pos.y, b.pos.z);
      this.lungeT = 0;
    }
    if (this.lungeT < 0.5) {
      const dx = this.streakTo.x - this.streakFrom.x, dz = this.streakTo.z - this.streakFrom.z;
      const len = Math.hypot(dx, dz);
      if (len > 0.3) {
        this.streak.visible = true;
        this.streak.position.set((this.streakFrom.x + this.streakTo.x) / 2, e.floorY + 0.4, (this.streakFrom.z + this.streakTo.z) / 2);
        this.streak.rotation.set(0, Math.atan2(-dz, dx), 0);
        this.streak.scale.set(len, 1.6, 1);
        this.streakMat.opacity = 0.55 * (1 - this.lungeT / 0.5);
      }
    }
    // His bits: over his shoulders; aiming (a line to where it'll go: it goes white, then so does it); stuck
    e.bits.slice(0, this.bits.length).forEach((k, i) => {
      const o = this.bits[i];
      o.root.visible = k.state !== 'gone' && k.state !== 'broken' && (k.state !== 'stuck' || k.t < EDGE.bits.stuck - 0.6 || beat(time, 16) % 2 === 0);
      if (!o.root.visible) return;
      o.root.position.set(k.pos.x, k.pos.y, k.pos.z);
      const locked = k.state === 'aim' && k.t > EDGE.bits.aim - EDGE.bits.lock;
      if (k.state === 'wait') o.root.rotation.set(1.2, b.yaw, (i - 1.5) * 0.5);
      else o.root.lookAt(k.pos.x * 2 - k.to.x, k.pos.y * 2 - (k.to.y + 0.5), k.pos.z * 2 - k.to.z);
      if (k.state === 'stuck') o.root.rotation.set(-1.1, i, 0);
      o.edge.color.set(k.state === 'stuck' ? GOLD : locked ? '#ffffff' : RED);
      if (k.state !== 'aim') return;
      const from = this.tmpA.set(k.pos.x, k.pos.y, k.pos.z), to = this.tmpB.set(k.to.x, k.to.y + 0.1, k.to.z);
      o.line.visible = true;
      o.line.position.copy(from).add(to).multiplyScalar(0.5);
      o.line.lookAt(to);
      o.line.scale.set(locked ? 1.8 : 1, locked ? 1.8 : 1, from.distanceTo(to));
      o.lineMat.color.set(locked ? '#ffffff' : RED);
      o.lineMat.opacity = locked ? 0.9 : 0.25 + 0.4 * (k.t / EDGE.bits.aim);
    });
    const off = e.bits.some((k) => k.state !== 'gone' && k.state !== 'broken');
    for (const f of this.fins) f.visible = !off;
    // Where he'll land: a ring closing in on the spot
    if (b.mode === 'slam' && e.stage === 1) {
      const k = Math.min(1, b.t / at(EDGE.slamAir));
      this.mark.visible = true;
      this.mark.position.set(e.to.x, e.floorY + 0.05, e.to.z);
      const inner = this.mark.getObjectByName('inner')!;
      inner.scale.setScalar(Math.max(0.05, 1 - k));
      this.markMat.opacity = 0.5 + 0.4 * Math.abs(Math.sin(time * (10 + k * 20)));
    }
    // Shockwave rings
    e.rings.slice(0, RINGS).forEach((r, i) => {
      const m = this.rings[i];
      m.visible = true;
      m.position.set(r.centre.x, r.centre.y, r.centre.z);
      m.scale.set(r.r, 1, r.r);
    });
    this.ringMat.opacity = 0.75;
    if (e.rings.length) this.ringMat.opacity = Math.max(0.2, 0.85 * (1 - e.rings[0].r / EDGE.ringReach));
    // His waves, skimming the deck
    e.waves.slice(0, WAVES).forEach((w, i) => {
      const m = this.waves[i];
      const [lo, hi] = waveBand(w);
      m.visible = true;
      m.position.set(w.pos.x, w.pos.y + lo, w.pos.z);
      m.rotation.set(0, Math.atan2(w.dir.x, w.dir.z), 0);
      m.scale.set(1, hi - lo, 1);
    });
    this.waveMat.opacity = 1;
  }
}

/**
 * The Edge Blade's cut, in either view: a level arc of light in front of him that the blade sweeps
 * out across (brightest just behind its edge, white-hot at the tip), and that hangs in the air along
 * the path a moment after, fading. The third cut, and the lunge, wider and brighter.
 */
export class SlashArc {
  /** Seconds the blade takes to cross, and the afterglow after. */
  static readonly SWEEP = 0.16;
  static readonly LINGER = 0.45;
  private readonly mesh: THREE.Mesh;
  private readonly mat: THREE.ShaderMaterial;
  private t = 9;

  constructor(scene: THREE.Object3D) {
    // A flat fan out in front (-Z), level: u runs across it left to right, v from the inside out
    const steps = 40, spread = 2.5, r0 = 1.4, r1 = 2.7; // where the blade runs: a crescent, not a fan
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = (u - 0.5) * spread;
      for (const [r, v] of [[r0, 0], [r1, 1]] as const) {
        pos.push(Math.sin(a) * r, 0, -Math.cos(a) * r);
        uv.push(u, v);
      }
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uHead: { value: 0 }, uFade: { value: 0 }, uDir: { value: 1 }, uPower: { value: 1 }, uColor: { value: new THREE.Color('#ff5a6a') } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform float uHead, uFade, uDir, uPower;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float u = uDir > 0.0 ? 1.0 - vUv.x : vUv.x;   // where along the sweep (0: where it started)
          float behind = uHead - u;
          if (behind < 0.0) discard;                      // the blade hasn't got there yet
          float wake = exp(-behind * 5.0);                // bright just behind the edge
          float band = smoothstep(0.0, 0.6, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y)); // soft inside, crisp out
          float hot = smoothstep(0.72, 0.9, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y)) * wake;
          float ends = smoothstep(0.0, 0.06, u) * smoothstep(0.0, 0.04, uHead - u + 0.04);
          float a = (0.4 + 1.0 * wake) * band * ends * (1.0 - uFade) * uPower;
          vec3 c = mix(uColor, vec3(1.0, 0.95, 0.95), clamp(hot * 1.4, 0.0, 1.0));
          gl_FragColor = vec4(c * a, a);
        }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.rotation.order = 'YXZ';
    scene.add(this.mesh);
  }

  /**
   * A cut from `at` (where it's swung from), facing `yaw`; combo 1 goes left to right, 2 is the big one.
   * `tilt` lifts its far edge (in first person, so you see it face on, not edge on); `roll`, if given, turns it
   * about the way he faces to match the cut (a diagonal; straight down, for the overhead).
   */
  swing(at: { x: number; y: number; z: number }, yaw: number, combo: number, tilt = 0, size = 1, roll?: number): void {
    this.t = 0;
    const big = combo >= 2;
    this.mat.uniforms.uDir.value = combo === 1 ? -1 : 1;
    this.mat.uniforms.uPower.value = big ? 1.25 : 0.9;
    this.mesh.position.set(at.x, at.y, at.z);
    // Level, with a little roll the way the cut goes
    this.mesh.rotation.set(tilt, yaw, roll ?? (big ? 0 : combo === 1 ? -0.12 : 0.12));
    const k = size * (big ? 1.2 : 1);
    this.mesh.scale.set(k, k, k);
  }

  update(dt: number): void {
    this.t += dt;
    const done = SlashArc.SWEEP + SlashArc.LINGER;
    this.mesh.visible = this.t < done;
    if (!this.mesh.visible) return;
    const head = Math.min(1, this.t / SlashArc.SWEEP);
    this.mat.uniforms.uHead.value = 1 - (1 - head) ** 2; // fast out, easing at the end
    this.mat.uniforms.uFade.value = this.t < SlashArc.SWEEP ? 0 : (this.t - SlashArc.SWEEP) / SlashArc.LINGER;
  }
}
