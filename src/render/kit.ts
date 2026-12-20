// Ultraguy's kit: what each tool he's taken from the bosses adds to his armour, and how he moves when he
// uses it. Built in code and fixed to his bones, so it works on the rigged model and the simple one alike.
//
// The armour, a piece per tool, in the tool's colour:
//   SPRING BOOTS   a bigger pair over his own: chunky soles with a lit edge, armoured shells with rounded lime
//                  toe caps, ankle cuffs, shin guards, heel nozzles (they flare when he double jumps)
//   EDGE BLADE     a bigger Ultra Blaster: a housing round the barrel and an emitter at its mouth, where
//                  the plasma blade comes out when he cuts
//   AEGIS SHELL    FACE's hex panels on his shoulders, chest and back: lit as the shell is full
//   RAY LINE       a reel on his left forearm and an emitter on his knuckles: the line leaves from there
//   SCAN VISOR     a lens over his right eye and an antenna; a scan sweeps across his visor now and then
//   GRAVITY BOOTS  violet ankle bands and stripes down his boots (the stripes the grip walls have)
//   CLIP DASH      mint trim on his chest and belt, glitching now and then
//
// And the moves, posed in code over whatever clip is playing: the plasma blade's three cuts (the cannon
// arm swings it), its wind-up and lunge; pointing the Ray Line; climbing a grip wall and hanging from a grip ceiling; the Clip Dash's
// tuck and afterimages; the shell flashing when it takes a hit; a new piece forging onto him.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { BLADE } from '../game/blade';
import { type ToolId, TOOLS } from '../game/tools';
import { PlasmaBlade } from './plasma';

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

/** Ultraguy v3 (art/blender/make_v3.py), turned into the game's frame: Blender (x, y, z) is (-x, z, y) here. */
export const RIG_MARKS: Landmarks = {
  head: { x: 0, y: 1.6, z: 0.005 },
  headR: 0.115,
  visorY: 1.607,
  visorHalfW: 0.09,
  visorH: 0.05,
  visorZ: -0.113,
  visorR: 0.11,
  chest: { x: 0, y: 1.3, z: -0.008 },
  chestSize: [0.375, 0.26, 0.21],
  shoulder: { x: 0.243, y: 1.41, z: 0 },
  foreArmL: { x: -0.247, y: 0.98, z: 0 },
  fistL: { x: -0.251, y: 0.815, z: -0.002 },
  muzzle: { x: 0.25, y: 0.595, z: 0 },
  barrel: { x: 0.247, y: 0.79, z: 0 },
  barrelR: 0.087,
  boot: { x: -0.1, y: 0.08, z: -0.05 },
  bootSize: [0.125, 0.16, 0.29],
  ankleY: 0.21,
  belt: { x: 0, y: 0.964, z: 0 },
  beltSize: [0.28, 0.2],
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
}

/** How long a cut's arm sweep takes, and how long the arm holds there after. */
const CUT = { sweep: 0.26, hold: 0.3, out: 0.15 };
/** Each cut: the cannon arm's direction at the start and end (his space), and his shoulders' turn. */
const CUTS: { from: THREE.Vector3; to: THREE.Vector3; twist: [number, number]; lean: number }[] = [
  // All three level, across in front of him: cleaves
  { from: v(0.95, 0.2, 0.1), to: v(-0.7, 0.05, -0.7), twist: [-0.45, 0.5], lean: 0 }, // right to left
  { from: v(-0.75, 0.2, -0.55), to: v(0.95, 0.05, -0.3), twist: [0.45, -0.5], lean: 0 }, // and back
  { from: v(1, 0.25, 0.4), to: v(-0.95, 0, -0.35), twist: [-0.6, 0.65], lean: 0.25 }, // and a wide one, all his weight in it
];
const FORGE_TIME = 0.7;
const GHOSTS = 3;
const GHOST_GAP = 0.045; // seconds between afterimages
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
      g.root.visible = !!snap && Math.random() > 0.1; // they flicker, like CLIP
      if (!snap) return;
      g.nodes.forEach((o, k) => {
        if (k >= this.src.length) return;
        o.position.fromArray(snap.data, k * 7);
        o.quaternion.fromArray(snap.data, k * 7 + 3);
        if (k > 0) o.visible = snap.vis[k] === 1 && !(o as THREE.LineSegments).isLineSegments;
      });
      g.root.position.x += i % 2 ? 0.04 : -0.04; // a little out of line
      g.mat.opacity = 0.42 * Math.min(1, fade) * (1 - i * 0.22);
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
  /** The Spring Boots' soles (they squash as he lands) and heel thrusters (they kick as he jumps). */
  private readonly soles: THREE.Object3D[] = [];
  private readonly thrusters: THREE.Object3D[] = [];
  private readonly bootArmour = new THREE.MeshStandardMaterial({ color: '#dfe5ee', roughness: 0.3, metalness: 0.55 });
  private readonly bootDark = new THREE.MeshStandardMaterial({ color: '#3a3f4a', roughness: 0.45, metalness: 0.6 });
  private readonly bootGlow = new THREE.MeshStandardMaterial({ color: TOOLS.springBoots.colour, emissive: TOOLS.springBoots.colour, emissiveIntensity: 1.2, roughness: 0.4 });
  private readonly shellPanels: THREE.MeshStandardMaterial[] = [];
  private readonly plasma = new PlasmaBlade(1.05, 0.045);
  private readonly spool: THREE.Object3D;
  private readonly emitter: THREE.Object3D;
  private readonly scanBar: THREE.Mesh;
  private readonly scanMat: THREE.MeshBasicMaterial;
  private readonly lensMat: THREE.MeshStandardMaterial;
  private readonly antennaTip: THREE.MeshStandardMaterial;
  private readonly trims: THREE.Object3D[] = [];
  private readonly trimMat: THREE.MeshStandardMaterial;
  /** How far forward the visor's front is, across it. */
  private readonly visorFront: (x: number) => number;
  // In the world, around him
  private readonly bubble: THREE.LineSegments;
  private readonly bubbleMat: THREE.LineBasicMaterial;
  private readonly ring: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private afterimages: Afterimages | null = null;

  private state: KitState = NO_KIT;
  private time = 0;
  private coilT = 9;
  private coilAmp = 0;
  private wasGrounded = true;
  private bubbleT = 9;
  private bubbleBroke = false;
  private shellFullT = 9;
  private ringT = 9;
  private flickTo: V3 | null = null;
  private flickT = 9;
  private spin = 0;
  // Each move's weight, eased in and out
  private w = { cut: 0, lunge: 0, wind: 0, line: 0, climb: 0, hang: 0, dash: 0, sweep: 0 };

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
    const steel = new THREE.MeshStandardMaterial({ color: '#c8ccd8', roughness: 0.25, metalness: 0.8 });

    // Tips the moves point limbs by: the left fist, the muzzle, the boots
    const tip = (anchor: THREE.Object3D, at: V3) => {
      const o = new THREE.Object3D();
      o.position.set(at.x, at.y, at.z);
      return mount(anchor, o);
    };
    const { boot, bootSize: [bw, bh, bd] } = m;
    this.tipL = tip(bones.foreArmL, m.fistL);
    this.tipR = tip(bones.foreArmR, m.muzzle);
    this.kneeL = tip(bones.shinL, { x: boot.x, y: boot.y, z: boot.z });
    this.kneeR = tip(bones.shinR, { x: -boot.x, y: boot.y, z: boot.z });

    for (const side of [1, -1]) {
      const x = boot.x * side; // left boot (x < 0), then the right
      const shin = side > 0 ? bones.shinL : bones.shinR;
      const out = Math.sign(x); // the boot's outer side

      // SPRING BOOTS: a new pair, bigger, over his own: a chunky sole with a lit edge, an armoured shell with
      // a rounded toe, a cuff round the ankle, a shin guard up to the knee, and a nozzle in the heel that
      // flares as he jumps off the air (VERTEX's spring, built in)
      const lime = this.mats.get('springBoots')!;
      const sw = bw * 1.08, sd = bd * 1.2; // the shell's width and length
      const soleH = Math.max(0.05, bh * 0.3);
      const shellH = Math.max(m.ankleY, boot.y + bh / 2) + 0.03 - soleH; // up past the top of his own
      const sole = new THREE.Group();
      sole.add(
        box(sw + 0.02, soleH, sd + 0.03, this.bootDark, 0, soleH / 2, 0),
        box(sw + 0.03, 0.012, sd + 0.04, this.bootGlow, 0, soleH * 0.55, 0), // the lit edge
      );
      this.soles.push(sole);
      piece('springBoots', shin, { x, y: 0, z: boot.z }, sole); // its underside on the ground
      // The shell: the back part a block, the front rounded over the toes
      // (a rounded toe: half an oval lying across him, the shell's full height, centred at its foot)
      const R = sd * 0.42;
      const half = (h: number, d: number, w: number, from: number, len: number, mat: THREE.Material) => {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, w, 24, 1, false, from, len), mat);
        c.rotation.z = Math.PI / 2;
        c.scale.set(h, 1, d);
        c.position.set(0, -shellH / 2, -sd / 2 + R);
        return c;
      };
      piece('springBoots', shin, { x, y: soleH + shellH / 2, z: boot.z },
        box(sw, shellH, sd - R, this.bootArmour, 0, 0, R / 2),
        half(shellH, R, sw, Math.PI / 2, Math.PI, this.bootArmour),
        half(shellH + 0.012, R + 0.012, sw * 0.72, Math.PI * 0.62, Math.PI * 0.36, lime), // the toe cap
        box(sw + 0.008, 0.03, sd * 0.6, lime, 0, shellH * 0.05, sd * 0.18), // a stripe down each side
      );
      // The cuff round his ankle, and the guard up his shin
      const top = soleH + shellH;
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(sw * 0.62, sw * 0.66, 0.08, 16), this.bootArmour);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(sw * 0.67, sw * 0.67, 0.022, 16), lime);
      band.position.y = 0.012;
      piece('springBoots', shin, { x, y: top + 0.02, z: boot.z + bd * 0.08 }, cuff, band);
      const guardH = 0.22;
      const guard = box(sw * 0.7, guardH, 0.045, this.bootArmour);
      const stripe = box(0.03, guardH * 0.8, 0.05, lime, 0, -0.01, -0.005);
      const lip = box(sw * 0.8, 0.03, 0.06, this.bootDark, 0, guardH / 2, 0.005);
      const shield = new THREE.Group();
      shield.add(guard, stripe, lip);
      shield.rotation.x = 0.1;
      piece('springBoots', shin, { x, y: top + guardH / 2, z: boot.z - bd * 0.2 }, shield);
      // The heel: a nozzle, its glowing core facing back
      const heel = new THREE.Group();
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.068, 0.07, 14), this.bootDark);
      pod.rotation.x = Math.PI / 2;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.02, 14), this.bootGlow);
      core.rotation.x = Math.PI / 2;
      core.position.z = 0.03;
      heel.add(pod, core);
      piece('springBoots', shin, { x, y: soleH + shellH * 0.45, z: boot.z + sd / 2 + 0.03 }, heel);
      this.thrusters.push(heel);

      // GRAVITY BOOTS: a band round the ankle, stripes down the outside
      const g = this.mats.get('gravityBoots')!;
      piece('gravityBoots', shin, { x, y: m.ankleY, z: boot.z * 0.5 },
        box(bw * 1.08 + 0.03, 0.045, Math.min(bd * 0.7, bw * 1.08 + 0.03), g),
        box(0.012, bh * 0.55, 0.035, g, out * (bw * 0.54 + 0.012), -bh * 0.45, -0.06),
        box(0.012, bh * 0.55, 0.035, g, out * (bw * 0.54 + 0.012), -bh * 0.45, 0.06));
    }

    // EDGE BLADE: the Ultra Blaster gets bigger: a housing round the barrel with glowing vents, and an
    // emitter collar with prongs at its mouth, where the plasma blade comes out
    const [cw, ch, cd] = m.chestSize;
    const back = m.chest.z + cd / 2;
    const front = m.chest.z - cd / 2;
    const br = m.barrelR;
    const gunmetal = new THREE.MeshStandardMaterial({ color: '#4a4652', roughness: 0.3, metalness: 0.8 });
    const edge = this.mats.get('edgeBlade')!;
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(br * 1.32, br * 1.4, br * 2.2, 16), gunmetal);
    const vents = [0, 1, 2, 3].map((i) => {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      return box(br * 0.22, br * 1.7, br * 0.22, edge, Math.cos(a) * br * 1.36, 0, Math.sin(a) * br * 1.36);
    });
    piece('edgeBlade', bones.foreArmR, { x: m.barrel.x, y: m.barrel.y + br * 0.4, z: m.barrel.z }, housing, ...vents);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(br * 1.05, br * 0.22, 8, 20), edge);
    collar.rotation.x = Math.PI / 2;
    const prongs = [0, 1, 2].map((i) => {
      const a = (i / 3) * Math.PI * 2;
      return box(br * 0.25, br * 0.9, br * 0.25, gunmetal, Math.cos(a) * br * 1.05, -br * 0.4, Math.sin(a) * br * 1.05);
    });
    piece('edgeBlade', bones.foreArmR, { x: m.muzzle.x, y: m.muzzle.y + br * 0.3, z: m.muzzle.z }, collar, ...prongs);
    this.plasma.root.rotation.x = Math.PI; // out of the muzzle, along the arm
    piece('edgeBlade', bones.foreArmR, { x: m.muzzle.x, y: m.muzzle.y, z: m.muzzle.z }, this.plasma.root);

    // AEGIS SHELL: hex panels on the shoulders, either side of the chest gem, and on the back
    const panel = (anchor: THREE.Object3D, at: V3, rx: number, rz: number, r = 0.1) => {
      const mat = toolMat('aegisShell', 0.8);
      this.shellPanels.push(mat);
      const h = hex(r, 0.03, mat);
      h.rotation.set(rx, 0, rz);
      const rim = new THREE.LineSegments(new THREE.EdgesGeometry(h.geometry), new THREE.LineBasicMaterial({ color: '#d8f8ff' }));
      rim.rotation.copy(h.rotation);
      piece('aegisShell', anchor, at, h, rim);
    };
    const sh = m.shoulder;
    panel(bones.upperArmR, { x: sh.x + 0.07, y: sh.y + 0.1, z: sh.z }, 0, -0.85, 0.11);
    panel(bones.upperArmL, { x: -sh.x - 0.07, y: sh.y + 0.1, z: sh.z }, 0, 0.85, 0.11);
    for (const s of [1, -1]) {
      panel(bones.spine, { x: s * cw * 0.3, y: m.chest.y + ch * 0.12, z: front - 0.012 }, Math.PI / 2, 0, 0.075);
      panel(bones.spine, { x: s * cw * 0.24, y: m.chest.y - ch * 0.05, z: back + 0.012 }, Math.PI / 2, 0, 0.085);
    }

    // RAY LINE: a reel on the left forearm, an emitter on the knuckles
    const ray = this.mats.get('rayLine')!;
    const reel = new THREE.Group();
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 14), dark);
    const flangeGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.015, 14);
    const f1 = new THREE.Mesh(flangeGeo, ray), f2 = new THREE.Mesh(flangeGeo, ray);
    f1.position.y = 0.04;
    f2.position.y = -0.04;
    const spoke = box(0.16, 0.02, 0.02, ray, 0, 0.045, 0);
    reel.add(drum, f1, f2, spoke);
    reel.rotation.z = Math.PI / 2; // its axle along his arm's side
    this.spool = reel;
    piece('rayLine', bones.foreArmL, { x: m.foreArmL.x - 0.1, y: m.foreArmL.y + 0.02, z: m.foreArmL.z }, reel);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff3c0', emissive: TOOLS.rayLine.colour, emissiveIntensity: 1.5 }));
    this.emitter = piece('rayLine', bones.foreArmL, { x: m.fistL.x, y: m.fistL.y - 0.075, z: m.fistL.z - 0.04 }, lens);

    // SCAN VISOR: a lens over the right eye, an antenna, a scan line across the visor
    const visorFront = (x: number) => (m.visorR ? m.head.z - Math.sqrt(Math.max(0, m.visorR ** 2 - x ** 2)) : m.visorZ);
    const eyeX = m.visorHalfW * 0.42;
    this.lensMat = new THREE.MeshStandardMaterial({ color: '#e8fff4', emissive: TOOLS.scanVisor.colour, emissiveIntensity: 1, transparent: true, opacity: 0.9 });
    const monocle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.03, 16), this.lensMat);
    monocle.rotation.x = Math.PI / 2;
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 18), this.mats.get('scanVisor')!);
    piece('scanVisor', bones.head, { x: eyeX, y: m.visorY + 0.01, z: visorFront(eyeX) - 0.02 }, monocle, frame);
    this.antennaTip = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: TOOLS.scanVisor.colour, emissiveIntensity: 2 });
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), steel);
    mast.position.y = 0.14;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), this.antennaTip);
    bulb.position.y = 0.29;
    const antenna = new THREE.Group();
    antenna.add(mast, bulb);
    antenna.rotation.set(0.35, 0, -0.25);
    piece('scanVisor', bones.head, { x: m.head.x + m.headR * 0.95, y: m.head.y - 0.02, z: m.head.z + 0.04 }, antenna);
    this.scanMat = new THREE.MeshBasicMaterial({ color: TOOLS.scanVisor.colour, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.scanBar = new THREE.Mesh(new THREE.BoxGeometry(0.025, m.visorH, 0.01), this.scanMat);
    piece('scanVisor', bones.head, { x: 0, y: m.visorY, z: 0 }, this.scanBar);
    this.visorFront = visorFront;

    // CLIP DASH: mint trim down the chest's front corners and along the belt
    this.trimMat = toolMat('clipDash', 1.2);
    for (const s of [1, -1]) this.trims.push(piece('clipDash', bones.spine, { x: s * (cw / 2 - 0.03), y: m.chest.y, z: front - 0.008 }, box(0.025, ch * 0.9, 0.012, this.trimMat)));
    this.trims.push(piece('clipDash', bones.hips, { x: 0, y: m.belt.y + 0.03, z: m.belt.z - m.beltSize[1] / 2 - 0.008 }, box(m.beltSize[0] * 0.85, 0.018, 0.012, this.trimMat)));

    // Around him: the shell's flash, and the Spring Boots' ring
    this.bubbleMat = new THREE.LineBasicMaterial({ color: TOOLS.aegisShell.colour, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.bubble = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.95, 1)), this.bubbleMat);
    this.bubble.visible = false;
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

  /** A tool just taken: its piece forges onto him. */
  forge(tool: ToolId): void {
    this.forging.set(tool, 0);
  }

  airJump(): void {
    this.coilT = 0;
    this.coilAmp = 1;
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

  /** Where the Ray Line leaves him (the emitter on his knuckles), or null if he hasn't got it. */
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
        else {
          this.forging.set(tool, f + dt);
          scale = Math.max(0.01, easeOutBack(Math.min(1, k * 1.6)));
        }
      }
      for (const h of list) {
        h.visible = has;
        h.scale.setScalar(scale);
      }
      const mat = this.mats.get(tool)!;
      mat.emissiveIntensity = 0.4 + (f !== undefined ? 3 * (1 - f / FORGE_TIME) : 0);
    }

    // Spring Boots: the soles squash on landing, the heel thrusters kick and flare on a double jump
    if (p.grounded && !this.wasGrounded) {
      this.coilT = 0;
      this.coilAmp = 0.5;
    }
    this.wasGrounded = p.grounded;
    this.coilT += dt;
    const bounce = this.coilAmp * Math.exp(-this.coilT * 9) * Math.cos(this.coilT * 26);
    for (const c of this.soles) c.scale.y = Math.max(0.6, 1 - 0.3 * bounce);
    const kick = this.coilAmp * Math.exp(-this.coilT * 7);
    for (const c of this.thrusters) c.scale.setScalar(1 + 0.35 * Math.max(0, kick));
    this.bootGlow.emissiveIntensity = 1.2 + 0.25 * Math.sin(t * 4) + 4 * Math.max(0, kick);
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
    this.bubble.visible = visible && this.bubbleT < 0.35 && s.tools.has('aegisShell');
    if (this.bubble.visible) {
      const k = this.bubbleT / 0.35;
      this.bubble.position.set(this.root.position.x, this.root.position.y + this.m.chest.y, this.root.position.z);
      this.bubble.rotation.y = t * 2;
      this.bubble.scale.setScalar(this.bubbleBroke ? 1 + k * 0.8 : 0.9 + k * 0.2);
      this.bubbleMat.color.set(this.bubbleBroke ? '#ff6a7a' : TOOLS.aegisShell.colour);
      this.bubbleMat.opacity = (this.bubbleBroke ? Math.floor(t * 30) % 2 : 1) * (1 - k);
    }

    // Edge Blade: the plasma ignites for a cut, a wind-up or a lunge, hottest mid-cut and fully charged
    const b = s.blade;
    const sweeping = !!b && (b.sweep ?? 0) > 0;
    const cutting = !!b && (b.since < CUT.sweep + CUT.hold || b.lunge > 0 || b.held > 0.12 || sweeping);
    const heat = b ? Math.max(b.since < CUT.sweep ? 1 : 0, b.lunge > 0 || sweeping ? 1 : 0, Math.min(1, b.held / 0.6)) : 0;
    this.plasma.update(dt, cutting && s.tools.has('edgeBlade'), heat, t);

    // Ray Line: the reel spins while it pulls
    this.flickT += dt;
    const pulling = !!s.lineTo || this.flickT < 0.25;
    this.spin += dt * (pulling ? 30 : 0);
    this.spool.rotation.y = this.spin;

    // Scan Visor: the lens breathes, the antenna blinks, a scan sweeps the visor every few seconds
    this.lensMat.emissiveIntensity = 0.9 + Math.sin(t * 3) * 0.35;
    this.antennaTip.emissiveIntensity = Math.floor(t * 1.5) % 2 ? 2.5 : 0.3;
    const sweep = (t % 3.2) / 0.8;
    this.scanBar.visible = sweep < 1;
    if (sweep < 1) {
      const x = (sweep * 2 - 1) * this.m.visorHalfW;
      this.scanBar.position.set(x, 0, this.visorFront(x) - 0.006);
      this.scanBar.rotation.y = this.m.visorR ? Math.asin(Math.max(-1, Math.min(1, x / this.m.visorR))) * -1 : 0;
      this.scanMat.opacity = Math.sin(sweep * Math.PI) * 0.9;
    }

    // Clip Dash: all through a dash the trim glitches, flickering magenta and shaking loose. At rest it only
    // flickers, a blink every few seconds (shaking then read as the whole suit jittering)
    const dashing = s.dash > 0;
    const glitch = dashing || (t * 0.25) % 1 < 0.03;
    this.trimMat.color.set(glitch && Math.floor(t * 30) % 2 ? MAGENTA : MINT);
    this.trimMat.emissive.copy(this.trimMat.color);
    this.trims.forEach((tr, i) => {
      tr.position.x = dashing ? (Math.random() - 0.5) * 0.05 : 0;
      tr.position.y = dashing && i === 2 ? (Math.random() - 0.5) * 0.03 : 0;
    });

    // The moves' weights
    const r = (on: boolean, inRate: number, outRate: number, x: number) => approach(x, on ? 1 : 0, on ? inRate : outRate, dt);
    const w = this.w;
    const cutK = b ? b.since : 99;
    w.cut = b && b.lunge <= 0 ? (cutK < CUT.sweep + CUT.hold ? 1 : Math.max(0, 1 - (cutK - CUT.sweep - CUT.hold) / CUT.out)) : 0;
    w.lunge = r(!!b && b.lunge > 0, 25, 6, w.lunge);
    w.wind = b && b.lunge <= 0 && b.held > 0.12 ? Math.min(1, (b.held - 0.12) / 0.3) : approach(w.wind, 0, 8, dt);
    w.line = r(pulling && s.tools.has('rayLine'), 20, 5, w.line);
    w.climb = r(s.grip === 'climb', 10, 5, w.climb);
    w.hang = r(s.grip === 'hang', 10, 5, w.hang);
    w.dash = r(s.dash > 0, 30, 6, w.dash);
    w.sweep = r(sweeping, 30, 8, w.sweep);
    if (p.down) for (const k of Object.keys(w) as (keyof typeof w)[]) w[k] = 0;

    this.afterimages?.update(t, visible && s.dash > 0);
  }

  /** Poses him for what he's doing with his tools, over the clip. Call after the clips (and the aim). */
  pose(p: KitPose): void {
    const w = this.w;
    if (!Object.values(w).some((x) => x > 0.001)) return;
    const { root, bones } = this;
    const b = this.state.blade;
    // The sword dash: he spins right round through it, once (the clips have set his facing: this turns him on from there)
    if (w.sweep > 0) {
      const k = b && (b.sweep ?? 0) > 0 ? 1 - (b.sweep ?? 0) / BLADE.sweepTime : 1;
      root.rotation.y += ease(k) * Math.PI * 2;
      root.updateMatrixWorld(true);
    }
    const yawQ = root.getWorldQuaternion(new THREE.Quaternion());
    const dir = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).normalize().applyQuaternion(yawQ);
    const up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3(1, 0, 0);
    const t = this.time;
    const free = 1 - p.aimWeight; // the cannon arm is left to the aim while he fires

    // The body first: leaning and turning, which carries the limbs with it
    let twist = 0, lean = 0;
    if (b && w.cut > 0) {
      const cut = CUTS[Math.min(2, b.combo)];
      const k = ease(Math.min(1, b.since / CUT.sweep));
      twist += (cut.twist[0] + (cut.twist[1] - cut.twist[0]) * k) * w.cut;
      lean += cut.lean * k * w.cut;
    }
    twist += -0.5 * w.wind + 0.35 * w.lunge;
    lean += 0.45 * w.lunge + 0.65 * w.dash + 0.08 * w.climb + 0.2 * w.sweep;
    turnAbout(bones.spine, root, up, twist);
    turnAbout(bones.hips, root, side, -lean);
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
    // The blade arm (the cannon's): the cut's sweep, the wind-up, the lunge. Last, so it wins over the aim
    if (b && w.cut > 0) {
      const cut = CUTS[Math.min(2, b.combo)];
      const k = ease(Math.min(1, b.since / CUT.sweep));
      const d = cut.from.clone().lerp(cut.to, k);
      pointLimb(bones.upperArmR, this.tipR, dir(d.x, d.y, d.z), w.cut);
    }
    pointLimb(bones.upperArmR, this.tipR, dir(0.6, 0.35, 0.75), w.wind);
    pointLimb(bones.upperArmR, this.tipR, dir(0.05, 0.05, -1), w.lunge);
    // The sword dash: the blade arm straight out to the side as he spins (so it sweeps right round him), the other out for balance
    if (w.sweep > 0) {
      pointLimb(bones.upperArmR, this.tipR, dir(1, 0.02, -0.15), w.sweep);
      pointLimb(bones.upperArmL, this.tipL, dir(-0.9, 0.3, 0.25), w.sweep * (1 - w.line));
    }
    // The lunge's stride: the blade side forward
    if (w.lunge > 0) {
      pointLimb(bones.thighR, this.kneeR, dir(0, -0.6, -0.8), w.lunge);
      pointLimb(bones.thighL, this.kneeL, dir(0, -0.7, 0.7), w.lunge);
    }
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
    return { tipL: this.tipL, tipR: this.tipR, kneeL: this.kneeL, kneeR: this.kneeR, plasma: this.plasma, afterimages: this.afterimages };
  }
}
