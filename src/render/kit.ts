// Ultraguy's kit: what each tool he's taken from the bosses adds to him, and how he moves when he uses it.
// Built in code and fixed to his bones, so it works on the rigged model and the simple one alike.
//
// What he wears, a piece per tool, in the tool's colour (where a tool shows at all):
//   EDGE BLADE     a hilt in his left fist. Dark until he cuts: then the blade of light comes out of it
//   AEGIS SHELL    FACE's hex panels, two on his chestplate and four on his back: lit as the shell is full
//   RAY LINE       an emitter on top of his left wrist: the line leaves from there
//   GRAVITY BOOTS  violet ankle bands and stripes down his boots (the stripes the grip walls have)
// The Vertex Boots and the Clip Dash wear nothing: the double jump lights his boots lime for a moment (and a ring
// on the air under him), the dash leaves its afterimages.
//
// And the moves, posed in code over whatever clip is playing: the blade's three cuts (two diagonals, then an
// overhead), its wind-up and lunge, the sword dash; pointing the Ray Line; climbing a grip wall and hanging
// from a grip ceiling; the Clip Dash's tuck and afterimages; the shell flashing when it takes a hit; a new piece
// forging onto him.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BLADE } from '../game/blade';
import { type ToolId, TOOLS } from '../game/tools';
import { PlasmaBlade } from './plasma';
import { flick } from './calm';

type V3 = { x: number; y: number; z: number };
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/**
 * Where his parts are, in his own space: metres, feet at the origin, facing -Z, +X his right. The kit's
 * pieces are placed by these, so each model says where its helmet, chest, boots and so on are.
 */
export interface Landmarks {
  /** Helmet centre and radius. */
  head: V3;
  headR: number;
  /** The visor: its height, how wide and tall it is, how far forward its middle is, and its curve (0: flat). */
  visorY: number;
  visorHalfW: number;
  visorH: number;
  visorZ: number;
  visorR: number;
  /** Chest plate: centre and size [w, h, d]. */
  chest: V3;
  chestSize: [number, number, number];
  /** Right shoulder pad (the left mirrors it). */
  shoulder: V3;
  /** Left forearm's middle, and the left fist. */
  foreArmL: V3;
  fistL: V3;
  /** The cannon's mouth, and its barrel (middle, radius). */
  muzzle: V3;
  barrel: V3;
  barrelR: number;
  /** Left boot: centre and size [w, h, d] (the right mirrors it); the top of the boot. */
  boot: V3;
  bootSize: [number, number, number];
  ankleY: number;
  /** Belt: centre and [w, d]. */
  belt: V3;
  beltSize: [number, number];
}

/** Ultraguy as VANGUARD (art/blender/concepts/vanguard.py), turned into the game's frame: Blender (x, y, z) is (-x, z, y) here. */
export const RIG_MARKS: Landmarks = {
  head: { x: 0, y: 1.6, z: 0.003 },
  headR: 0.125,
  visorY: 1.612,
  visorHalfW: 0.11,
  visorH: 0.017,
  visorZ: -0.13,
  visorR: 0.13,
  chest: { x: 0, y: 1.275, z: -0.015 },
  chestSize: [0.5, 0.35, 0.3],
  shoulder: { x: 0.353, y: 1.455, z: 0 },
  foreArmL: { x: -0.318, y: 1.0, z: 0 },
  fistL: { x: -0.322, y: 0.83, z: -0.004 },
  muzzle: { x: 0.32, y: 0.6, z: 0 },
  barrel: { x: 0.32, y: 0.735, z: 0 },
  barrelR: 0.095,
  boot: { x: -0.115, y: 0.065, z: -0.06 },
  bootSize: [0.165, 0.16, 0.32],
  ankleY: 0.22,
  belt: { x: 0, y: 0.957, z: 0 },
  beltSize: [0.335, 0.24],
};

/** The bones (or groups) the kit hangs off and poses. */
export interface KitBones {
  hips: THREE.Object3D;
  spine: THREE.Object3D;
  head: THREE.Object3D;
  upperArmL: THREE.Object3D;
  foreArmL: THREE.Object3D;
  upperArmR: THREE.Object3D;
  foreArmR: THREE.Object3D;
  thighL: THREE.Object3D;
  shinL: THREE.Object3D;
  thighR: THREE.Object3D;
  shinR: THREE.Object3D;
}

/** What he's doing with his tools this frame (from the sim). */
export interface KitState {
  tools: ReadonlySet<ToolId>;
  /** The Aegis Shell, 0..1. */
  shell: number;
  grip: 'climb' | 'hang' | null;
  /** Where the Ray Line is pulling him to (null: it isn't). */
  lineTo: V3 | null;
  /** Seconds of Clip Dash left. */
  dash: number;
  /** The Edge Blade: since its last cut, which cut, held for, lunge left, sword dash left. */
  blade: { since: number; combo: number; held: number; lunge: number; sweep?: number } | null;
}

export const NO_KIT: KitState = { tools: new Set(), shell: 0, grip: null, lineTo: null, dash: 0, blade: null };

/** The rest of his state the moves need. */
export interface KitPose {
  time: number;
  grounded: boolean;
  speed: number;
  down: boolean;
  /** 0..1: how far the cannon arm is aiming (the moves leave it to the aim). */
  aimWeight: number;
  /** Sliding (down on his hip): a sword dash from there is a low sweep, not a spin. */
  sliding?: boolean;
}

/** The sword dash from a slide: the blade swept flat and low (just off the floor) from behind his left, across
 *  in front of him, round to behind his right; angles from straight ahead toward his right. His arm reaches as
 *  far round as it goes and his chest twists for the rest. */
export const LOW_SWEEP = { from: -2.4, to: 2.1, armFrom: -1.6, armTo: 1.15, twist: 0.85 };

/**
 * The blade's three cuts, as EDGE fights: each a short wind-up to where it starts, one fast clean stroke, a held
 * finish, then back. Set by where the blade points (`blade`) and where the sword arm points (`arm`), from and to,
 * in his space (+X his right, +Y up, -Z ahead). His shoulders turn (`twist`) and he leans (`lean`) into it.
 *   1  from high on his right, down across him to low on his left
 *   2  from high on his left, down across to low on his right
 *   3  overhead: up and back over his head, then straight down in front of him, all his weight in it (and a
 *      wave of light flies off it: src/render/slashWave.ts)
 */
export interface Cut {
  wind: number;
  slash: number;
  hold: number;
  arm: [THREE.Vector3, THREE.Vector3];
  blade: [THREE.Vector3, THREE.Vector3];
  twist: [number, number];
  lean: [number, number];
}
export const CUTS: Cut[] = [
  { wind: 0.06, slash: 0.09, hold: 0.21, arm: [v(0.3, 0.6, -0.75), v(-0.8, -0.45, -0.4)], blade: [v(0.45, 0.85, -0.25), v(-0.7, -0.55, -0.45)], twist: [-0.75, 0.62], lean: [-0.06, 0.28] },
  { wind: 0.06, slash: 0.09, hold: 0.21, arm: [v(-0.75, 0.6, -0.35), v(0.3, -0.45, -0.85)], blade: [v(-0.55, 0.8, -0.2), v(0.55, -0.6, -0.6)], twist: [0.8, -0.62], lean: [-0.06, 0.28] },
  { wind: 0.12, slash: 0.1, hold: 0.33, arm: [v(-0.12, 1, 0.12), v(-0.08, -0.3, -0.95)], blade: [v(0, 0.5, 0.9), v(0, -0.5, -0.88)], twist: [0.15, 0], lean: [-0.3, 0.62] },
];
/** How far his weight drops into a cut as it lands (m): as far as the step in lets him, boots on the floor. */
export const CUT_DROP = { diagonal: 0.025, overhead: 0.045 };
/** How long after its hold a cut takes to hand him back to the clips. */
export const CUT_OUT = 0.16;
/** The blade at rest in his hand, hilt only: pointing ahead and a little down, the way the fist holds it. */
export const HILT_REST = v(0, -0.3, -1).normalize();
export const cutLength = (c: Cut) => c.wind + c.slash + c.hold;
/** Where cut `c` is, `t` seconds in: the blade's and arm's directions, and how far through the stroke it is. */
export function cutPose(c: Cut, t: number, start: THREE.Vector3): { blade: THREE.Vector3; arm: THREE.Vector3; k: number } {
  const slerpDir = (a: THREE.Vector3, b: THREE.Vector3, k: number) => {
    const q = new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
    return a.clone().normalize().applyQuaternion(new THREE.Quaternion().slerp(q, k));
  };
  if (t < c.wind) {
    const k = ease(t / c.wind);
    return { blade: slerpDir(start, c.blade[0], k), arm: c.arm[0].clone().normalize(), k: 0 };
  }
  const k = Math.min(1, (t - c.wind) / c.slash);
  const s = k * k * (3 - 2 * k); // fast through the middle, as a cut is
  return { blade: slerpDir(c.blade[0], c.blade[1], s), arm: c.arm[0].clone().lerp(c.arm[1], s).normalize(), k: s };
}

/** What's being forged onto him, a frame on. One with nothing to show is done when its time's up: gone, and not put
 *  back (put back while it's being gone through, it comes round again, for ever, and the game stops). */
export function stepForging(forging: Map<ToolId, number>, dt: number, shows: (tool: ToolId) => boolean): void {
  for (const [tool, f] of [...forging]) {
    if (f >= FORGE_TIME && !shows(tool)) forging.delete(tool);
    else forging.set(tool, f + dt);
  }
}

/**
 * The blade's trail: a ribbon of light from its hilt to its tip over the last few hundredths of a second, so a
 * cut leaves a sweep behind it (the motion blur EDGE's own blade has), fading as it goes.
 */
export class SwordTrail {
  static readonly LIFE = 0.17;
  readonly mesh: THREE.Mesh;
  private readonly geo = new THREE.BufferGeometry();
  private samples: { t: number; a: THREE.Vector3; b: THREE.Vector3 }[] = [];
  private static readonly MAX = 48;

  constructor(colour: string) {
    const pos = new Float32Array(SwordTrail.MAX * 2 * 3);
    const col = new Float32Array(SwordTrail.MAX * 2 * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const idx: number[] = [];
    for (let i = 0; i < SwordTrail.MAX - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    this.geo.setIndex(idx);
    this.geo.setDrawRange(0, 0);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    mat.userData.colour = new THREE.Color(colour);
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.visible = false;
  }

  /** Adds where the blade is now (`a` its base, `b` its tip, in the world), if it's lit; drops old samples. */
  update(time: number, lit: boolean, a: THREE.Vector3, b: THREE.Vector3): void {
    if (lit) {
      // (in-between samples on a fast stroke, so the sweep's a curve, not a fan of straight slices)
      const last = this.samples[this.samples.length - 1];
      if (last && last.t < time) {
        const gap = Math.max(last.b.distanceTo(b), last.a.distanceTo(a));
        const n = Math.min(4, Math.floor(gap / 0.12));
        for (let i = 1; i <= n; i++) {
          const k = i / (n + 1);
          const tipDir = last.b.clone().sub(last.a).lerp(b.clone().sub(a), k);
          const base = last.a.clone().lerp(a, k);
          this.samples.push({ t: last.t + (time - last.t) * k, a: base, b: base.clone().add(tipDir.setLength(last.b.distanceTo(last.a) * (1 - k) + b.distanceTo(a) * k)) });
        }
      }
      this.samples.push({ t: time, a: a.clone(), b: b.clone() });
    }
    this.samples = this.samples.filter((s) => time - s.t < SwordTrail.LIFE).slice(-SwordTrail.MAX);
    const n = this.samples.length;
    this.mesh.visible = n > 1;
    if (n < 2) return;
    const pos = this.geo.getAttribute('position') as THREE.BufferAttribute;
    const col = this.geo.getAttribute('color') as THREE.BufferAttribute;
    const c = (this.mesh.material as THREE.MeshBasicMaterial).userData.colour as THREE.Color;
    const white = new THREE.Color('#ffffff');
    this.samples.forEach((s, i) => {
      const age = (time - s.t) / SwordTrail.LIFE; // 0 new, 1 gone
      const f = (1 - age) ** 1.6 * 0.85;
      // (the tip's edge white-hot, the hilt's end only faintly lit)
      const tip = c.clone().lerp(white, 0.5 * (1 - age)).multiplyScalar(f);
      const base = c.clone().multiplyScalar(f * 0.25);
      pos.setXYZ(i * 2, s.a.x, s.a.y, s.a.z);
      pos.setXYZ(i * 2 + 1, s.b.x, s.b.y, s.b.z);
      col.setXYZ(i * 2, base.r, base.g, base.b);
      col.setXYZ(i * 2 + 1, tip.r, tip.g, tip.b);
    });
    pos.needsUpdate = true;
    col.needsUpdate = true;
    this.geo.setDrawRange(0, (n - 1) * 6);
    this.geo.computeBoundingSphere();
  }

  get showing(): boolean {
    return this.mesh.visible;
  }
}

const FORGE_TIME = 0.7;
/** The Aegis Shell's flash as it takes a hit: how long (s), how far it overshoots as it slams out, how far it
 *  bursts when it breaks, and how bright its skin glows. */
export const SHELL_FLASH = { time: 0.45, punch: 0.32, burst: 1.1, fill: 0.35 };
const GHOSTS = 5;
const GHOST_GAP = 0.035; // seconds between afterimages
const MINT = '#40ffd0';
const MAGENTA = '#ff40c0';

const ease = (k: number) => 1 - (1 - k) ** 3;
const approach = (x: number, to: number, rate: number, dt: number) => (x < to ? Math.min(to, x + rate * dt) : Math.max(to, x - rate * dt));
function easeOutBack(k: number): number {
  const c = 1.9;
  return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
}

function toolMat(tool: ToolId, intensity = 0.4): THREE.MeshStandardMaterial {
  const c = TOOLS[tool].colour;
  return new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: intensity, roughness: 0.35, metalness: 0.4 });
}

function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  return mesh;
}

const hex = (r: number, depth: number, m: THREE.Material) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, depth, 6), m);

/**
 * Points a limb (`upper`, measured from it to `tip`) along `want` (a world direction), blended in by
 * `weight`. The rest of the limb comes along as the clip has it.
 */
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
const va = new THREE.Vector3(), vb = new THREE.Vector3();
export function pointLimb(upper: THREE.Object3D, tip: THREE.Object3D, want: THREE.Vector3, weight: number): void {
  if (weight <= 0.001 || !upper.parent) return;
  const from = upper.getWorldPosition(va);
  const now = tip.getWorldPosition(vb).sub(from).normalize();
  const turn = qa.setFromUnitVectors(now, want.clone().normalize());
  const world = upper.getWorldQuaternion(qb);
  const parent = upper.parent.getWorldQuaternion(qc).invert();
  const aimed = parent.multiply(turn.multiply(world));
  upper.quaternion.slerp(aimed, Math.min(1, weight));
  upper.updateMatrixWorld(true);
}

/** Turns a part about one of his own axes (his space, not its own), by `angle`. */
function turnAbout(obj: THREE.Object3D, root: THREE.Object3D, axis: THREE.Vector3, angle: number): void {
  if (Math.abs(angle) < 1e-4 || !obj.parent) return;
  const rootQ = root.getWorldQuaternion(new THREE.Quaternion());
  const parentQ = obj.parent.getWorldQuaternion(new THREE.Quaternion());
  const turn = new THREE.Quaternion().setFromAxisAngle(axis.clone().applyQuaternion(rootQ), angle);
  obj.quaternion.premultiply(parentQ.clone().invert().multiply(turn).multiply(parentQ));
  obj.updateMatrixWorld(true);
}

/** See-through copies of him trailing behind the Clip Dash. */
class Afterimages {
  private readonly ghosts: { root: THREE.Object3D; nodes: THREE.Object3D[]; mat: THREE.MeshBasicMaterial }[] = [];
  private readonly src: THREE.Object3D[] = [];
  private history: { t: number; data: Float32Array; vis: Uint8Array }[] = [];
  private lastActive = -99;

  constructor(source: THREE.Object3D, scene: THREE.Object3D) {
    source.traverse((o) => this.src.push(o));
    for (let i = 0; i < GHOSTS; i++) {
      const root = SkeletonUtils.clone(source);
      const mat = new THREE.MeshBasicMaterial({ color: i % 2 ? MAGENTA : MINT, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false });
      const nodes: THREE.Object3D[] = [];
      root.traverse((o) => {
        nodes.push(o);
        o.castShadow = false;
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) mesh.material = mat;
        if ((o as THREE.LineSegments).isLineSegments) o.visible = false;
      });
      root.visible = false;
      scene.add(root);
      this.ghosts.push({ root, nodes, mat });
    }
  }

  /** True while there's something to show. */
  get showing(): boolean {
    return this.ghosts.some((g) => g.root.visible);
  }

  update(time: number, active: boolean): void {
    if (active) {
      this.lastActive = time;
      const data = new Float32Array(this.src.length * 7);
      const vis = new Uint8Array(this.src.length);
      this.src.forEach((o, i) => {
        o.position.toArray(data, i * 7);
        o.quaternion.toArray(data, i * 7 + 3);
        vis[i] = o.visible ? 1 : 0;
      });
      this.history.push({ t: time, data, vis });
      if (this.history.length > 40) this.history.shift();
    }
    const fade = 1 - (time - this.lastActive) / 0.25;
    if (fade <= 0) {
      this.history = [];
      for (const g of this.ghosts) g.root.visible = false;
      return;
    }
    this.ghosts.forEach((g, i) => {
      const at = time - (i + 1) * GHOST_GAP;
      let snap = null;
      for (const h of this.history) if (h.t <= at) snap = h;
      g.root.visible = !!snap && !flick(0.1); // they flicker, like CLIP
      if (!snap) return;
      g.nodes.forEach((o, k) => {
        if (k >= this.src.length) return;
        o.position.fromArray(snap.data, k * 7);
        o.quaternion.fromArray(snap.data, k * 7 + 3);
        if (k > 0) o.visible = snap.vis[k] === 1 && !(o as THREE.LineSegments).isLineSegments;
      });
      g.root.position.x += i % 2 ? 0.04 : -0.04; // a little out of line
      g.mat.opacity = 0.5 * Math.min(1, fade) * (1 - i * 0.16);
    });
  }
}

export class HeroKit {
  /** Each tool's pieces (wrappers: shown when he has it, scaled when it forges on). */
  private readonly pieces = new Map<ToolId, THREE.Object3D[]>();
  private readonly mats = new Map<ToolId, THREE.MeshStandardMaterial>();
  private readonly forging = new Map<ToolId, number>();
  /** Parts posed by the moves: put back to rest each frame before the clips (or the simple model) pose him. */
  private readonly rest = new Map<THREE.Object3D, THREE.Quaternion>();
  private readonly tipL: THREE.Object3D;
  private readonly tipR: THREE.Object3D;
  private readonly kneeL: THREE.Object3D;
  private readonly kneeR: THREE.Object3D;
  private readonly shellPanels: THREE.MeshStandardMaterial[] = [];
  /** The Edge Blade: the hilt in his left fist (turned by the cuts), the blade out of it, its trail. */
  private readonly hilt: THREE.Object3D;
  private readonly hiltRest: THREE.Quaternion;
  private readonly hiltGlow: THREE.MeshStandardMaterial;
  private readonly plasma = new PlasmaBlade(1.0, 0.045);
  private readonly bladeTip = new THREE.Object3D();
  readonly trail = new SwordTrail(TOOLS.edgeBlade.colour);
  /** Where the blade was pointing as the last cut ended (the next one winds up from there). */
  private lastBlade = HILT_REST.clone();
  private lastCombo = -1;
  private readonly spool: THREE.Object3D;
  private readonly emitter: THREE.Object3D;
  // In the world, around him
  private readonly bubble: THREE.LineSegments;
  private readonly bubbleMat: THREE.LineBasicMaterial;
  private readonly bubbleFill: THREE.Mesh;
  private readonly bubbleFillMat: THREE.MeshBasicMaterial;
  private readonly ring: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private afterimages: Afterimages | null = null;

  private state: KitState = NO_KIT;
  private time = 0;
  private bubbleT = 9;
  private bubbleBroke = false;
  private shellFullT = 9;
  private ringT = 9;
  /** A Clip Dash being fitted: a flicker of its afterimages, for show. */
  private glitchT = 9;
  private flickTo: V3 | null = null;
  private flickT = 9;
  private spin = 0;
  // Each move's weight, eased in and out
  private w = { cut: 0, lunge: 0, wind: 0, line: 0, climb: 0, hang: 0, dash: 0, sweep: 0 };
  /** The sword dash under way started from a slide (a low sweep), and where its blade is (for the tests). */
  private lowSweep = false;
  private wasSweeping = false;
  sweepAngle = 0;

  constructor(
    private readonly root: THREE.Object3D,
    private readonly bones: KitBones,
    private readonly m: Landmarks,
    private readonly scene: THREE.Object3D,
  ) {
    root.updateMatrixWorld(true);
    const rootInv = root.matrixWorld.clone().invert();
    /** Fixes `obj` (placed in his space) to `anchor`, where it is in his rest pose. */
    const mount = (anchor: THREE.Object3D, obj: THREE.Object3D) => {
      const anchorInv = rootInv.clone().multiply(anchor.matrixWorld).invert();
      obj.updateMatrix();
      obj.matrix.premultiply(anchorInv);
      obj.matrix.decompose(obj.position, obj.quaternion, obj.scale);
      anchor.add(obj);
      return obj;
    };
    /** A tool's piece: a wrapper at `at` (his space), its contents relative to that. */
    const piece = (tool: ToolId, anchor: THREE.Object3D, at: V3, ...parts: THREE.Object3D[]) => {
      const holder = new THREE.Group();
      holder.position.set(at.x, at.y, at.z);
      const inner = new THREE.Group();
      inner.add(...parts);
      holder.add(inner);
      mount(anchor, holder);
      holder.visible = false;
      if (!this.pieces.has(tool)) this.pieces.set(tool, []);
      this.pieces.get(tool)!.push(holder);
      return inner;
    };
    for (const t of Object.keys(TOOLS) as ToolId[]) this.mats.set(t, toolMat(t));
    const dark = new THREE.MeshStandardMaterial({ color: '#2b2540', roughness: 0.6 });
    const gunmetal = new THREE.MeshStandardMaterial({ color: '#4a4652', roughness: 0.3, metalness: 0.8 });
    const steel = new THREE.MeshStandardMaterial({ color: '#c8ccd8', roughness: 0.25, metalness: 0.8 });

    // Tips the moves point limbs by: the left fist, the muzzle, the boots
    const tip = (anchor: THREE.Object3D, at: V3) => {
      const o = new THREE.Object3D();
      o.position.set(at.x, at.y, at.z);
      return mount(anchor, o);
    };
    const { boot, bootSize: [bw] } = m;
    this.tipL = tip(bones.foreArmL, m.fistL);
    this.tipR = tip(bones.foreArmR, m.muzzle);
    this.kneeL = tip(bones.shinL, { x: boot.x, y: boot.y, z: boot.z });
    this.kneeR = tip(bones.shinR, { x: -boot.x, y: boot.y, z: boot.z });

    // GRAVITY BOOTS: a thin band hugging each boot's shaft, and a stripe down its outside
    for (const side of [1, -1]) {
      const x = boot.x * side; // left boot (x < 0), then the right
      const shin = side > 0 ? bones.shinL : bones.shinR;
      const out = Math.sign(x); // the boot's outer side
      const g = this.mats.get('gravityBoots')!;
      piece('gravityBoots', shin, { x, y: m.ankleY - 0.06, z: 0 },
        box(bw * 1.1, 0.028, 0.215, g), // (the shaft: 0.2 deep)
        box(0.01, 0.11, 0.03, g, out * (bw * 0.55 + 0.004), -0.07, 0));
    }

    // EDGE BLADE: a hilt in his left fist, the grip through it, a guard, an emitter at its head where the blade
    // comes out (along the hilt's +Y), a pommel behind
    const edge = this.mats.get('edgeBlade')!;
    this.hiltGlow = new THREE.MeshStandardMaterial({ color: '#ffd0d4', emissive: TOOLS.edgeBlade.colour, emissiveIntensity: 0.6, roughness: 0.3 });
    const cyl = (r0: number, r1: number, h: number, mat: THREE.Material, y: number) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 14), mat);
      c.position.y = y;
      return c;
    };
    const hilt = new THREE.Group();
    hilt.add(
      cyl(0.019, 0.019, 0.2, dark, 0), // the grip, through his fist
      cyl(0.026, 0.022, 0.035, gunmetal, -0.115), // the pommel
      box(0.09, 0.022, 0.045, gunmetal, 0, 0.098, 0), // the guard
      box(0.1, 0.008, 0.05, edge, 0, 0.098, 0),
      cyl(0.024, 0.028, 0.05, steel, 0.135), // the emitter
      cyl(0.017, 0.017, 0.012, this.hiltGlow, 0.163),
    );
    this.plasma.root.position.y = 0.165;
    this.bladeTip.position.y = 0.165 + 1.0;
    hilt.add(this.plasma.root, this.bladeTip);
    hilt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), HILT_REST);
    piece('edgeBlade', bones.foreArmL, m.fistL, hilt);
    this.hilt = hilt;
    this.hiltRest = hilt.quaternion.clone();
    scene.add(this.trail.mesh);

    // AEGIS SHELL: FACE's hex panels: two on his chestplate either side of its middle, four on his back (on the
    // pack, round its core)
    const [cw, ch, cd] = m.chestSize;
    const front = m.chest.z - cd / 2;
    const back = m.chest.z + cd / 2;
    const panel = (at: V3, rx: number, rz: number, r: number) => {
      const mat = toolMat('aegisShell', 0.8);
      this.shellPanels.push(mat);
      const h = hex(r, 0.022, mat);
      h.rotation.set(rx, 0, rz);
      const rim = new THREE.LineSegments(new THREE.EdgesGeometry(h.geometry), new THREE.LineBasicMaterial({ color: '#d8f8ff' }));
      rim.rotation.copy(h.rotation);
      piece('aegisShell', bones.spine, at, h, rim);
    };
    for (const s of [1, -1]) panel({ x: s * cw * 0.38, y: m.chest.y + ch * 0.16, z: front + 0.015 }, Math.PI / 2, s * 0.55, 0.06);
    for (const [x, y] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) panel({ x: x * cw * 0.18, y: m.chest.y + y * ch * 0.26, z: back + 0.115 }, Math.PI / 2, 0, 0.045);

    // RAY LINE: an emitter on top of his left wrist, its lens looking out past his knuckles; a little reel in it
    // that spins as the line pulls
    const ray = this.mats.get('rayLine')!;
    const wristY = m.fistL.y + 0.11;
    const housing = box(0.035, 0.12, 0.07, gunmetal);
    const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 12), ray);
    reel.rotation.z = Math.PI / 2;
    reel.position.set(-0.02, 0.015, 0);
    this.spool = reel;
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.03, 12), gunmetal);
    nozzle.position.y = -0.07;
    piece('rayLine', bones.foreArmL, { x: m.foreArmL.x - 0.1, y: wristY, z: m.fistL.z }, housing, reel, nozzle);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff3c0', emissive: TOOLS.rayLine.colour, emissiveIntensity: 1.5 }));
    this.emitter = piece('rayLine', bones.foreArmL, { x: m.foreArmL.x - 0.1, y: wristY - 0.09, z: m.fistL.z }, lens);

    // Around him: the shell's flash, and the double jump's ring on the air
    this.bubbleMat = new THREE.LineBasicMaterial({ color: TOOLS.aegisShell.colour, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.bubble = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.05, 1)), this.bubbleMat);
    this.bubble.visible = false;
    // ...and its skin: a glow filling the cage, brightest at the flash
    this.bubbleFillMat = new THREE.MeshBasicMaterial({ color: TOOLS.aegisShell.colour, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.bubbleFill = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 2), this.bubbleFillMat);
    this.bubble.add(this.bubbleFill);
    this.ringMat = new THREE.MeshBasicMaterial({ color: TOOLS.springBoots.colour, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 32), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    scene.add(this.bubble, this.ring);

    for (const b of [bones.hips, bones.spine, bones.upperArmL, bones.upperArmR, bones.thighL, bones.thighR]) this.rest.set(b, b.quaternion.clone());
  }

  /** The Clip Dash's afterimages, copied from him as he is now (call once he's fully built). */
  makeAfterimages(): void {
    this.afterimages = new Afterimages(this.root, this.scene);
  }

  /** Puts the posed parts back to rest (before the clips or the simple model pose him). */
  restPose(): void {
    for (const [o, q] of this.rest) o.quaternion.copy(q);
  }

  /** A tool just taken: its piece forges onto him (the Clip Dash, which shows nothing, flickers its afterimages). */
  forge(tool: ToolId): void {
    this.forging.set(tool, 0);
    if (tool === 'clipDash') this.glitchT = 0;
  }

  airJump(): void {
    this.ringT = 0;
    this.ring.position.set(this.root.position.x, this.root.position.y + 0.05, this.root.position.z);
  }

  shellHit(broke: boolean): void {
    this.bubbleT = 0;
    this.bubbleBroke = broke;
  }

  shellFull(): void {
    this.shellFullT = 0;
  }

  /** The Ray Line flicked out to here and back (a yank, or nothing to grab). */
  lineFlick(to: V3): void {
    this.flickTo = { ...to };
    this.flickT = 0;
  }

  /** Where the Ray Line leaves him (the emitter on his wrist), or null if he hasn't got it. */
  reelPoint(): THREE.Vector3 | null {
    if (!this.state.tools.has('rayLine') || !this.root.visible) return null;
    this.root.updateMatrixWorld(true);
    return this.emitter.getWorldPosition(new THREE.Vector3());
  }

  /** The Clip Dash's flicker: he's not quite there. */
  get flickering(): boolean {
    return this.state.dash > 0 && Math.random() < 0.3;
  }

  /** Shows his tools' pieces and animates them. Call before the clips pose him. */
  update(dt: number, s: KitState, p: KitPose, visible: boolean): void {
    this.state = s;
    this.time = p.time;
    const t = p.time;
    for (const [tool, list] of this.pieces) {
      const has = s.tools.has(tool);
      const f = this.forging.get(tool);
      let scale = 1;
      if (f !== undefined) {
        const k = f / FORGE_TIME;
        if (k >= 1) this.forging.delete(tool);
        else scale = Math.max(0.01, easeOutBack(Math.min(1, k * 1.6)));
      }
      for (const h of list) {
        h.visible = has;
        h.scale.setScalar(scale);
      }
    }
    stepForging(this.forging, dt, (tool) => this.pieces.has(tool));
    for (const [tool, mat] of this.mats) {
      const f = this.forging.get(tool);
      mat.emissiveIntensity = 0.4 + (f !== undefined ? 3 * Math.max(0, 1 - f / FORGE_TIME) : 0);
    }

    // The double jump's ring, spreading on the air under him
    this.ringT += dt;
    this.ring.visible = visible && this.ringT < 0.3;
    if (this.ring.visible) {
      const k = this.ringT / 0.3;
      this.ring.scale.setScalar(0.3 + k * 1.1);
      this.ringMat.opacity = 0.8 * (1 - k);
    }

    // Aegis Shell: a panel lit for each part of the shell that's full; a flash when it takes a hit
    const lit = Math.ceil(s.shell * this.shellPanels.length - 1e-6);
    this.shellFullT += dt;
    const full = this.shellFullT < 0.4 ? 2.5 * (1 - this.shellFullT / 0.4) : 0;
    this.shellPanels.forEach((mat, i) => {
      const on = i < lit;
      mat.color.set(on ? TOOLS.aegisShell.colour : '#26323c');
      mat.emissiveIntensity = on ? 0.7 + Math.sin(t * 3 + i) * 0.15 + full : 0.03;
    });
    this.bubbleT += dt;
    const B = SHELL_FLASH;
    this.bubble.visible = visible && this.bubbleT < B.time && s.tools.has('aegisShell');
    if (this.bubble.visible) {
      const k = this.bubbleT / B.time;
      this.bubble.position.set(this.root.position.x, this.root.position.y + this.m.chest.y, this.root.position.z);
      this.bubble.rotation.y = t * 2;
      // Held: it slams out round him at once, overshooting, and rings back in. Broken: it bursts outward, flickering
      const ring = 1 + B.punch * Math.exp(-k * 5) * Math.cos(k * 10);
      this.bubble.scale.setScalar(this.bubbleBroke ? 1 + k * B.burst : ring);
      const colour = this.bubbleBroke ? '#ff6a7a' : TOOLS.aegisShell.colour;
      this.bubbleMat.color.set(colour);
      this.bubbleFillMat.color.set(colour);
      const fade = (this.bubbleBroke ? Math.floor(t * 30) % 2 : 1) * (1 - k);
      this.bubbleMat.opacity = fade;
      this.bubbleFillMat.opacity = B.fill * fade * (1 - k);
    }

    // Edge Blade: the blade comes out of the hilt for a cut (from the wind-up to the end of its finish), a charge
    // or a lunge, hottest in the stroke itself
    const b = s.blade;
    const cut = b ? CUTS[Math.min(2, b.combo)] : CUTS[0];
    const sweeping = !!b && (b.sweep ?? 0) > 0;
    const cutting = !!b && (b.since < cutLength(cut) || b.lunge > 0 || b.held > 0.12 || sweeping);
    const stroke = !!b && b.since < cut.wind + cut.slash + 0.04;
    const heat = b ? Math.max(stroke ? 1 : 0, b.lunge > 0 || sweeping ? 1 : 0, Math.min(1, b.held / 0.6)) : 0;
    this.plasma.update(dt, cutting && s.tools.has('edgeBlade') && !p.down, heat, t);
    this.hiltGlow.emissiveIntensity = this.plasma.lit ? 2.5 : 0.6 + Math.sin(t * 2) * 0.2;

    // Ray Line: the reel spins while it pulls
    this.flickT += dt;
    const pulling = !!s.lineTo || this.flickT < 0.25;
    this.spin += dt * (pulling ? 30 : 0);
    this.spool.rotation.x = this.spin;

    // The moves' weights
    const r = (on: boolean, inRate: number, outRate: number, x: number) => approach(x, on ? 1 : 0, on ? inRate : outRate, dt);
    const w = this.w;
    const len = cutLength(cut);
    w.cut = b && b.lunge <= 0 ? (b.since < len ? 1 : Math.max(0, 1 - (b.since - len) / CUT_OUT)) : 0;
    w.lunge = r(!!b && b.lunge > 0, 25, 6, w.lunge);
    w.wind = b && b.lunge <= 0 && b.held > 0.12 ? Math.min(1, (b.held - 0.12) / 0.3) : approach(w.wind, 0, 8, dt);
    w.line = r(pulling && s.tools.has('rayLine'), 20, 5, w.line);
    w.climb = r(s.grip === 'climb', 10, 5, w.climb);
    w.hang = r(s.grip === 'hang', 10, 5, w.hang);
    w.dash = r(s.dash > 0, 30, 6, w.dash);
    if (sweeping && !this.wasSweeping) this.lowSweep = !!p.sliding;
    this.wasSweeping = sweeping;
    w.sweep = r(sweeping, 30, 8, w.sweep);
    if (p.down) for (const k of Object.keys(w) as (keyof typeof w)[]) w[k] = 0;

    this.glitchT += dt;
    this.afterimages?.update(t, visible && (s.dash > 0 || this.glitchT < 0.5));
  }

  /** Turns the hilt so its blade points along `want` (a world direction), blended in by `weight`. */
  private aimHilt(want: THREE.Vector3, weight: number): void {
    if (weight <= 0.001 || !this.hilt.parent) return;
    const parent = this.hilt.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    const world = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), want.clone().normalize());
    this.hilt.quaternion.slerp(parent.multiply(world), Math.min(1, weight));
    this.hilt.updateMatrixWorld(true);
  }

  /** Poses him for what he's doing with his tools, over the clip. Call after the clips (and the aim). */
  pose(p: KitPose): void {
    this.hilt.quaternion.copy(this.hiltRest);
    this.posing(p);
    // The blade's trail follows where it is now
    this.root.updateMatrixWorld(true);
    const base = this.plasma.root.getWorldPosition(new THREE.Vector3());
    const tipAt = this.bladeTip.getWorldPosition(new THREE.Vector3());
    this.trail.update(this.time, this.plasma.lit && this.root.visible, base, tipAt);
  }

  private posing(p: KitPose): void {
    const w = this.w;
    if (!Object.values(w).some((x) => x > 0.001)) return;
    const { root, bones } = this;
    const b = this.state.blade;
    // The sword dash: in the air, he spins right round through it, once (the clips have set his facing: this turns
    // him on from there); from a slide he stays facing ahead and sweeps the blade round him low (below)
    const low = this.lowSweep;
    const sweepK = b && (b.sweep ?? 0) > 0 ? 1 - (b.sweep ?? 0) / BLADE.sweepTime : 1;
    if (w.sweep > 0 && !low) {
      const k = b && (b.sweep ?? 0) > 0 ? 1 - (b.sweep ?? 0) / BLADE.sweepTime : 1;
      root.rotation.y -= ease(k) * Math.PI * 2; // (blade side leading: his left)
      root.updateMatrixWorld(true);
    }
    const yawQ = root.getWorldQuaternion(new THREE.Quaternion());
    const dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize().applyQuaternion(yawQ);
    const toWorld = (d: THREE.Vector3) => d.clone().normalize().applyQuaternion(yawQ);
    const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0);
    const t = this.time;
    const free = 1 - p.aimWeight; // the cannon arm is left to the aim while he fires

    // Which cut, and where it is
    let cutAt: { blade: THREE.Vector3; arm: THREE.Vector3; k: number } | null = null;
    let cut = CUTS[0];
    if (b && w.cut > 0) {
      cut = CUTS[Math.min(2, b.combo)];
      if (b.combo !== this.lastCombo || b.since < 0.02) {
        // A new cut: it winds up from wherever the blade is
        if (b.combo !== this.lastCombo) this.lastCombo = b.combo;
      }
      cutAt = cutPose(cut, b.since, this.lastBlade);
    } else {
      this.lastCombo = -1;
    }

    // The body first: leaning and turning, which carries the limbs with it
    let twist = 0, lean = 0;
    if (cutAt) {
      twist += (cut.twist[0] + (cut.twist[1] - cut.twist[0]) * cutAt.k) * w.cut;
      lean += (cut.lean[0] + (cut.lean[1] - cut.lean[0]) * cutAt.k) * w.cut;
    }
    twist += 0.5 * w.wind - 0.35 * w.lunge;
    lean += 0.45 * w.lunge + 0.65 * w.dash + 0.08 * w.climb + (low ? 0 : 0.2 * w.sweep);
    // The low sweep: fast round, easing out at the end; the arm goes as far round as it reaches, the chest the rest
    const L = LOW_SWEEP;
    const sweepAt = L.from + (L.to - L.from) * (1 - (1 - Math.min(1, sweepK * 1.5)) ** 3);
    const armAt = Math.max(L.armFrom, Math.min(L.armTo, sweepAt));
    if (low && w.sweep > 0) {
      this.sweepAngle = sweepAt;
      twist -= (sweepAt - armAt) * L.twist * w.sweep; // (into it: turning right as it goes right)
    }
    turnAbout(bones.spine, root, up, twist);
    turnAbout(bones.hips, root, side, -lean);
    // His weight drops into a cut as it lands (with the step in, below): a little for the diagonals, more for
    // the overhead
    if (cutAt && b) root.position.y -= (b.combo === 2 ? CUT_DROP.overhead : CUT_DROP.diagonal) * cutAt.k * w.cut;
    root.updateMatrixWorld(true);

    // The Ray Line: the left fist points where it goes
    const to = this.state.lineTo ?? (this.flickT < 0.25 ? this.flickTo : null);
    if (to && w.line > 0) {
      const shoulder = bones.upperArmL.getWorldPosition(new THREE.Vector3());
      pointLimb(bones.upperArmL, this.tipL, new THREE.Vector3(to.x, to.y, to.z).sub(shoulder).normalize(), w.line);
    }

    // Climbing: hand over hand, knees coming up in turn
    if (w.climb > 0) {
      const s = Math.sin(t * 9);
      pointLimb(bones.upperArmL, this.tipL, dir(-0.25, 0.75 + 0.35 * s, -0.55), w.climb * (1 - w.line));
      pointLimb(bones.upperArmR, this.tipR, dir(0.25, 0.75 - 0.35 * s, -0.55), w.climb * free);
      pointLimb(bones.thighL, this.kneeL, dir(0, -1, -0.15 - 0.6 * Math.max(0, s)), w.climb);
      pointLimb(bones.thighR, this.kneeR, dir(0, -1, -0.15 - 0.6 * Math.max(0, -s)), w.climb);
    }
    // Hanging: arms up to the ceiling, legs swinging under him (more as he moves)
    if (w.hang > 0) {
      const amp = 0.15 + Math.min(1, p.speed / 4) * 0.35;
      const s = Math.sin(t * (p.speed > 0.5 ? 7 : 2));
      pointLimb(bones.upperArmL, this.tipL, dir(-0.35, 1, 0.05), w.hang * (1 - w.line));
      pointLimb(bones.upperArmR, this.tipR, dir(0.35, 1, 0.05), w.hang * free);
      pointLimb(bones.thighL, this.kneeL, dir(0, -1, amp * s), w.hang);
      pointLimb(bones.thighR, this.kneeR, dir(0, -1, -amp * s), w.hang);
    }
    // The Clip Dash: tucked flat, arms and legs streaming behind
    if (w.dash > 0) {
      pointLimb(bones.upperArmL, this.tipL, dir(-0.35, -0.35, 0.85), w.dash * (1 - w.line));
      pointLimb(bones.upperArmR, this.tipR, dir(0.1, -0.05, -1), w.dash * free);
      pointLimb(bones.thighL, this.kneeL, dir(-0.05, -0.45, 0.9), w.dash);
      pointLimb(bones.thighR, this.kneeR, dir(0.05, -0.6, 0.8), w.dash);
    }

    // The sword arm (his left): the cut, the wind-up for a lunge, the lunge, the sword dash. Last, so it wins
    if (cutAt) {
      pointLimb(bones.upperArmL, this.tipL, toWorld(cutAt.arm), w.cut);
      // The cannon arm down and back out of the way, for balance
      pointLimb(bones.upperArmR, this.tipR, dir(0.45, -0.8, 0.35), w.cut * 0.6 * free);
      // A step in with his left foot as each comes down (a long one for the overhead), knees bent under him
      if (b) {
        const k = cutAt.k * w.cut * (b.combo === 2 ? 1 : 0.7);
        pointLimb(bones.thighL, this.kneeL, dir(0, -0.85, -0.5), k);
        pointLimb(bones.thighR, this.kneeR, dir(0, -0.9, 0.42), k);
      }
    }
    pointLimb(bones.upperArmL, this.tipL, dir(-0.55, 0.15, 0.8), w.wind); // cocked back, blade behind him
    pointLimb(bones.upperArmL, this.tipL, dir(-0.05, 0.05, -1), w.lunge);
    if (w.sweep > 0 && !low) {
      pointLimb(bones.upperArmL, this.tipL, dir(-1, 0.02, -0.15), w.sweep);
      pointLimb(bones.upperArmR, this.tipR, dir(0.9, 0.3, 0.25), w.sweep * free);
    }
    if (w.sweep > 0 && low) {
      // His sword arm reaching out low the way the blade goes; the cannon up ahead out of its way
      pointLimb(bones.upperArmL, this.tipL, dir(Math.sin(armAt), -0.4, -Math.cos(armAt)), w.sweep);
      pointLimb(bones.upperArmR, this.tipR, dir(0.3, 0.45, -0.85), w.sweep * free);
    }
    if (w.lunge > 0) {
      pointLimb(bones.thighL, this.kneeL, dir(0, -0.6, -0.8), w.lunge);
      pointLimb(bones.thighR, this.kneeR, dir(0, -0.7, 0.7), w.lunge);
    }
    // And the hilt in his hand, turned so the blade points where the move wants it
    root.updateMatrixWorld(true);
    if (cutAt) {
      this.aimHilt(toWorld(cutAt.blade), w.cut);
      if (b && b.since >= cut.wind + cut.slash) this.lastBlade.copy(cutAt.blade);
    }
    this.aimHilt(dir(-0.15, 0.25, 1), w.wind);
    this.aimHilt(dir(0, 0, -1), w.lunge);
    this.aimHilt(low ? dir(Math.sin(sweepAt), -0.1, -Math.cos(sweepAt)) : dir(-1, 0.05, -0.1), w.sweep);
    if (w.cut < 0.01) this.lastBlade.copy(HILT_REST);
  }

  /** For tests: how far each move is blended in. */
  get weights(): Readonly<HeroKit['w']> {
    return this.w;
  }

  /** For tests: whether a tool's pieces are showing. */
  showing(tool: ToolId): boolean {
    return this.pieces.get(tool)?.some((h) => h.visible) ?? false;
  }

  /** For tests: the parts the moves point. */
  get limbs() {
    return { tipL: this.tipL, tipR: this.tipR, kneeL: this.kneeL, kneeR: this.kneeR, plasma: this.plasma, afterimages: this.afterimages, bubble: this.bubble, hilt: this.hilt, trail: this.trail, bladeTip: this.bladeTip };
  }
}
