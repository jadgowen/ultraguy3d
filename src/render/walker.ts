// Rivet's walker, drawn (src/game/walker.ts): RV-01, built out of the Hauler's scrap in Rivet's orange with
// teal running lights. A chamfered wedge of a hull with a glass canopy (UltraGuy in the seat), a rotary cannon
// on each arm (six barrels that spin up when you fire, and glow with a long burst), a railgun along its spine
// (its coils fill teal as it reloads; it kicks back when it fires), a missile pod on each shoulder, exhaust
// stacks, an aerial, headlamps; two armoured backward-kneed legs with hydraulic rams that work as they bend,
// and three-toed clawed feet. The legs turn after the hull (it swings round on them), it sways as it walks,
// hops (the legs tuck, thrusters under it flare; boosting, they roar), dashes (it leans into it, flames out of
// its back), dives (legs straight down under it) and stomps (a leg lifts and comes down). In first person, the
// cockpit's frame round the view: struts up its sides, the canopy's rim along the top, the dash along the
// bottom with the cannon's and the stomp's lights, and the tips of the arm cannons in the bottom corners.
// Also the stomp's shockwave: a ring of amber light across the ground out to exactly what the stomp hits.
import * as THREE from 'three';
import { WALKER, type WalkerState } from '../game/walker';
import { chamfer, hose, paint, parts, plate, rod, turned, wear } from './armour';

const ORANGE = '#f28c28';
const TEAL = '#2ab8b0';
const GUNMETAL = '#3a3f47';

const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);
/** The shortest way round from angle a to b. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// --- Textures ----------------------------------------------------------------------------------------

let textures: { plate: THREE.CanvasTexture; hazard: THREE.CanvasTexture; decal: THREE.CanvasTexture } | null = null;

/** Rivet's armour: each face a plate, a panel line round it, rivets at its corners, scuffs and wear. */
function plateTexture(): THREE.CanvasTexture {
  const n = 128;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, n, n);
  // A little unevenness in the paint
  for (let i = 0; i < 260; i++) {
    const v = 225 + Math.floor(Math.random() * 30);
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.random() * n, Math.random() * n, 2 + Math.random() * 6, 2 + Math.random() * 6);
  }
  // The panel line, and a second panel split across it
  g.strokeStyle = 'rgba(40,30,25,0.75)';
  g.lineWidth = 3;
  g.strokeRect(4, 4, n - 8, n - 8);
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(4, n * 0.62);
  g.lineTo(n - 4, n * 0.62);
  g.stroke();
  // Rivets
  g.fillStyle = 'rgba(60,45,35,0.9)';
  for (const [x, y] of [[11, 11], [n - 11, 11], [11, n - 11], [n - 11, n - 11], [n / 2, 11], [n / 2, n - 11]]) {
    g.beginPath();
    g.arc(x, y, 2.6, 0, Math.PI * 2);
    g.fill();
  }
  // Scuffs: bare metal showing through at the edges, scratches
  g.fillStyle = 'rgba(120,120,125,0.55)';
  for (let i = 0; i < 14; i++) {
    const edge = Math.random() < 0.5;
    const x = edge ? (Math.random() < 0.5 ? 5 : n - 12) : Math.random() * n;
    const y = edge ? Math.random() * n : (Math.random() < 0.5 ? 5 : n - 9);
    g.fillRect(x, y, 3 + Math.random() * 7, 2 + Math.random() * 4);
  }
  g.strokeStyle = 'rgba(70,60,55,0.35)';
  g.lineWidth = 1;
  for (let i = 0; i < 10; i++) {
    const x = Math.random() * n, y = Math.random() * n;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 10);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Black and yellow stripes. */
function hazardTexture(): THREE.CanvasTexture {
  const n = 64;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f2c230';
  g.fillRect(0, 0, n, n);
  g.fillStyle = '#16161a';
  for (let k = -n; k < n * 2; k += 22) {
    g.beginPath();
    g.moveTo(k, 0);
    g.lineTo(k + 11, 0);
    g.lineTo(k + 11 - n, n);
    g.lineTo(k - n, n);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Its number, stencilled on: RV-01, and Rivet's teal bar under it. */
function decalTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1a1a1e';
  g.font = 'bold 72px Impact, "Arial Black", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('RV-01', 128, 54);
  g.fillStyle = TEAL;
  g.fillRect(40, 96, 176, 12);
  g.fillStyle = '#1a1a1e';
  g.fillRect(40, 112, 120, 5);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function tex() {
  textures ??= { plate: plateTexture(), hazard: hazardTexture(), decal: decalTexture() };
  return textures;
}

/** A shape in the side view (points: forward, up), stood up and given `width` across (x), edges chamfered. */
function sideShape(points: [number, number][], width: number, bevel = 0.05): THREE.BufferGeometry {
  const s = new THREE.Shape();
  points.forEach(([f, y], i) => (i ? s.lineTo(f, y) : s.moveTo(f, y)));
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 });
  // (The shape's x is forward: -z. Its extrusion runs across.)
  geo.rotateY(Math.PI / 2);
  geo.translate(-(width - bevel * 2) / 2, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

interface Leg {
  hip: THREE.Group;
  knee: THREE.Group;
  ankle: THREE.Group;
  /** The hydraulic ram: its cylinder (on the thigh) and its rod (on the shin), set each frame. */
  ram: THREE.Mesh;
  rod: THREE.Mesh;
}

interface Gun {
  /** The arm (pitches with the aim), the barrel cluster (spins), its kick, and the flash at its mouth. */
  arm: THREE.Group;
  spin: THREE.Group;
  flash: THREE.Mesh;
}

/** How long a stomp's shockwave takes to run out to its reach and fade. */
export const STOMP_WAVE_TIME = 0.5;

/** Bright at the bottom, fading out to the top (the shockwave's wall). */
function fadeUpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 64, 0, 0);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 64);
  return new THREE.CanvasTexture(c);
}

/**
 * The stomp's shockwave, in the world (seen in first person too): a band of amber light across the ground and a
 * low wall of it, running out from its feet to exactly how far the stomp reaches (what's inside the ring got
 * hit), fast at first, then fading as it gets there.
 */
class StompWaves {
  private readonly waves: { band: THREE.Mesh; wall: THREE.Mesh; bandMat: THREE.MeshBasicMaterial; wallMat: THREE.MeshBasicMaterial; t: number; radius: number; heavy: boolean }[] = [];

  constructor(scene: THREE.Object3D) {
    // A unit ring (the band's inner edge most of the way in) and a unit open cylinder, scaled to the wave
    const band = new THREE.RingGeometry(0.86, 1, 72).rotateX(-Math.PI / 2);
    const wall = new THREE.CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, 0.5, 0);
    const fade = fadeUpTexture();
    for (let i = 0; i < 3; i++) {
      const bandMat = new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 });
      const wallMat = new THREE.MeshBasicMaterial({ color: '#ffd890', map: fade, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const w = { band: new THREE.Mesh(band, bandMat), wall: new THREE.Mesh(wall, wallMat), bandMat, wallMat, t: 1, radius: 1, heavy: false };
      w.band.visible = w.wall.visible = false;
      w.band.renderOrder = w.wall.renderOrder = 2;
      scene.add(w.band, w.wall);
      this.waves.push(w);
    }
  }

  start(at: { x: number; y: number; z: number }, radius: number, heavy: boolean): void {
    // (the oldest one goes, if they're all running)
    const w = this.waves.reduce((a, b) => (b.t > a.t ? b : a));
    w.t = 0;
    w.radius = radius;
    w.heavy = heavy;
    w.band.position.set(at.x, at.y + 0.06, at.z);
    w.wall.position.set(at.x, at.y, at.z);
  }

  update(dt: number): void {
    for (const w of this.waves) {
      w.t = Math.min(1, w.t + dt / STOMP_WAVE_TIME);
      const on = w.t < 1;
      w.band.visible = w.wall.visible = on;
      if (!on) continue;
      // Out fast, easing in to its reach; it fades the whole way, most at the end
      const r = Math.max(0.05, w.radius * (1 - Math.pow(1 - w.t, 3)));
      const fade = 1 - w.t * w.t;
      w.band.scale.set(r, 1, r);
      w.wall.scale.set(r, (w.heavy ? 1.6 : 1.1) * (1 - w.t * 0.5), r);
      w.bandMat.opacity = 0.95 * fade;
      w.wallMat.opacity = (w.heavy ? 0.85 : 0.65) * fade;
    }
  }
}

export interface WalkerPose {
  pos: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
  speed: number;
  grounded: boolean;
  vy: number;
  state: WalkerState;
  /** Fire's held (the arm cannons spin up). */
  firing?: boolean;
}

/** Ram anchors: on the thigh (hip space), and on the shin (knee space). */
const RAM_TOP = new THREE.Vector3(0, -0.25, -0.18);
const RAM_LOW = new THREE.Vector3(0, -0.85, -0.12);

export class WalkerModel {
  readonly root = new THREE.Group();
  private readonly pod = new THREE.Group();
  /** The legs, turned on their own (they follow the hull round). */
  private readonly base = new THREE.Group();
  private readonly legs: Leg[] = [];
  private readonly guns: Gun[] = [];
  private readonly flames: THREE.Mesh[] = [];
  private readonly flameMat = new THREE.MeshBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly cannon = new THREE.Group();
  private readonly cannonSlide = new THREE.Group();
  private readonly coilMats: THREE.MeshStandardMaterial[] = [];
  private readonly cannonFlash: THREE.Mesh;
  private readonly reloadMat = new THREE.MeshBasicMaterial({ color: '#40ff90' });
  private readonly tubeMat = new THREE.MeshBasicMaterial({ color: '#ffb040' });
  private readonly barrelMat = new THREE.MeshStandardMaterial({ color: '#2a2e34', roughness: 0.35, metalness: 0.8, emissive: '#ff5a10', emissiveIntensity: 0 });
  private readonly flashMat = new THREE.MeshBasicMaterial({ color: '#ffd890', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly beaconMat = new THREE.MeshBasicMaterial({ color: '#ff3040' });
  private readonly racks: THREE.Group[] = [];
  private readonly backFlames: THREE.Mesh[] = [];
  private readonly backMat = new THREE.MeshBasicMaterial({ color: '#ffb060', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  /** The reactor in its back: a teal core that pulses (harder as it works), and the nozzles' inner glow. */
  private readonly coreMat = new THREE.MeshBasicMaterial({ color: '#5ff4ea' });
  private readonly nozzleMat = new THREE.MeshBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly stackMat = new THREE.MeshBasicMaterial({ color: '#ff7a30', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  private boost = 0;
  private dash = 0;
  private dive = 0;
  private phase = 0;
  private stomp = 0;
  private hop = 0;
  private time = 0;
  /** Which way the legs face (world yaw), and how fast the hull's turning (a step to turn). */
  private legYaw: number | null = null;
  private lastYaw = 0;
  /** The arm cannons: how fast they spin, how hot (a long burst), their kick; the railgun's; the pods'. */
  private spinRate = 0;
  private spinAngle = 0;
  private heat = 0;
  private gunKick = 0;
  private recoil = 0;
  private podKick = [0, 0];
  private gunFlash = 0;

  private readonly waves: StompWaves;

  constructor(scene: THREE.Object3D) {
    scene.add(this.root);
    this.root.visible = false;
    this.waves = new StompWaves(scene);
    this.root.add(this.base);
    const T = tex();
const orange = paint(ORANGE, { metal: 0.25, rough: 0.8, worn: 0.6 });
    const teal = paint('#1d8e88', { metal: 0.4, rough: 0.7, worn: 0.6 });
    const glowTeal = new THREE.MeshBasicMaterial({ color: '#5ff4ea' });
    const gun = paint(GUNMETAL, { metal: 0.8, rough: 0.7, worn: 0.6 });
    const dark = paint('#1a1d22', { metal: 0.6, worn: 0.4 });
    const chrome = new THREE.MeshStandardMaterial({ color: '#d8dce4', roughness: 0.15, metalness: 0.95 });
    const hazard = new THREE.MeshStandardMaterial({ map: T.hazard, roughness: 0.55, metalness: 0.2 });
    const lamp = new THREE.MeshBasicMaterial({ color: '#fff4d8' });
    const glass = new THREE.MeshStandardMaterial({ color: '#9fe8ff', roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });
    const decal = new THREE.MeshStandardMaterial({ map: T.decal, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

    const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
      const k = new THREE.Mesh(geo, m);
      k.position.set(x, y, z);
      k.castShadow = true;
      parent.add(k);
      return k;
    };
    const box = (w: number, h: number, d: number, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) => mesh(m === hazard || Math.min(w, h, d) < 0.045 ? new THREE.BoxGeometry(w, h, d) : chamfer(w, h, d, Math.min(w, h, d) * 0.18), m, parent, x, y, z);
    /** A cylinder lying along z (a barrel, a tube). */
    const tubeZ = (r0: number, r1: number, len: number, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0, seg = 12) => {
      const k = mesh(new THREE.CylinderGeometry(r0, r1, len, seg), m, parent, x, y, z);
      k.rotation.x = Math.PI / 2;
      return k;
    };
    /** A cylinder lying along x (a joint). */
    const jointX = (r: number, len: number, m: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
      const k = mesh(new THREE.CylinderGeometry(r, r, len, 14), m, parent, x, y, z);
      k.rotation.z = Math.PI / 2;
      return k;
    };

    // --- The hull (its middle at y 3.15 standing): a wedge, nose forward, a raised spine behind the cockpit
    this.root.add(this.pod);
    this.pod.position.y = 3.15;
    const P = this.pod;
    // The lower hull: chin sloping up to the nose, the cockpit's floor, the bulkhead behind it, the back
    mesh(sideShape([[-1.05, -0.72], [0.7, -0.72], [1.18, -0.28], [1.12, 0.02], [0.12, 0.02], [0.02, 0.82], [-0.85, 0.86], [-1.12, 0.48]], 2.15, 0.07), orange, P);
    // The belly plate, the keel under it
    mesh(sideShape([[-0.95, -0.72], [0.62, -0.72], [0.5, -0.92], [-0.8, -0.92]], 1.7, 0.04), gun, P);
    // Cheek armour, angled out over the sides
    for (const s of [-1, 1]) {
      const cheek = mesh(sideShape([[-0.9, -0.55], [0.75, -0.55], [1.02, -0.15], [0.85, 0.3], [-0.7, 0.42]], 0.16, 0.03), orange, P, s * 1.12, 0, 0);
      cheek.rotation.z = s * -0.1;
      // Its number
      const num = mesh(new THREE.PlaneGeometry(0.8, 0.4), decal, P, s * 1.215, -0.12, 0.05);
      num.rotation.y = s * Math.PI / 2;
      num.rotation.z = s * -0.1;
      // A teal running light along it
      box(0.04, 0.05, 1.3, glowTeal, P, s * 1.2, 0.3, 0.05);
    }
    // The canopy: glass over the cockpit, its frame
    mesh(sideShape([[1.1, 0.02], [0.52, 0.7], [0.14, 0.76], [0.14, 0.02]], 1.62, 0.02), glass, P);
    for (const x of [-0.8, 0, 0.8]) {
      const strut = box(0.06, 0.88, 0.06, x === 0 ? dark : teal, P, x, 0.37, -0.81);
      strut.rotation.x = 0.7;
    }
    box(1.7, 0.07, 0.42, dark, P, 0, 0.74, -0.33);
    // The nose: a teal visor slit, headlamps under it, a hazard-striped chin bar
    box(1.5, 0.08, 0.06, glowTeal, P, 0, -0.08, -1.16);
    for (const s of [-1, 1]) {
      tubeZ(0.11, 0.13, 0.12, dark, P, s * 0.6, -0.36, -1.08);
      const l = mesh(new THREE.CircleGeometry(0.09, 12), lamp, P, s * 0.6, -0.36, -1.15);
      l.rotation.y = Math.PI;
    }
    box(1.4, 0.12, 0.1, hazard, P, 0, -0.62, -0.9);
    // UltraGuy in the seat: helmet, visor, shoulders, behind the glass
    const pilot = new THREE.Group();
    mesh(new THREE.SphereGeometry(0.24, 16, 12), new THREE.MeshStandardMaterial({ color: '#ffb050', roughness: 0.3, metalness: 0.2 }), pilot, 0, 0.32, 0);
    const visor = mesh(new THREE.SphereGeometry(0.2, 16, 8, Math.PI * 0.7, Math.PI * 0.6, Math.PI * 0.35, Math.PI * 0.3), new THREE.MeshBasicMaterial({ color: '#40e0ff' }), pilot, 0, 0.32, 0);
    visor.rotation.y = Math.PI;
    box(0.66, 0.28, 0.34, new THREE.MeshStandardMaterial({ color: '#3a6ad0', roughness: 0.5, metalness: 0.2 }), pilot, 0, 0.08, 0);
    box(0.7, 0.5, 0.12, dark, pilot, 0, 0.2, 0.25); // (the seat's back)
    pilot.position.set(0, 0.02, -0.5);
    P.add(pilot);
    // Vents along the spine, exhaust stacks on its back (a glow in their mouths), an aerial with a beacon
    for (let k = 0; k < 4; k++) box(0.9, 0.04, 0.08, dark, P, 0, 0.88, -0.1 - k * -0.18 + 0.05);
    for (const s of [-1, 1]) {
      const stack = tubeZ(0.11, 0.14, 0.7, gun, P, s * 0.62, 0.72, 1.02);
      stack.rotation.x = Math.PI / 2 - 0.9;
      const mouth = mesh(new THREE.CircleGeometry(0.09, 10), this.stackMat, P, s * 0.62, 0.99, 1.24);
      mouth.rotation.x = -Math.PI / 2 + 0.68;
    }
    const aerial = mesh(new THREE.CylinderGeometry(0.015, 0.025, 1.4, 6), chrome, P, -0.82, 1.5, 0.55);
    aerial.rotation.x = 0.15;
    mesh(new THREE.SphereGeometry(0.05, 8, 6), this.beaconMat, P, -0.82, 2.2, 0.66);

    // --- The railgun along its spine: a breech, two rails, coils round them that fill teal as it reloads
    this.cannon.position.set(0.32, 1.02, 0.25);
    P.add(this.cannon);
    this.cannon.add(this.cannonSlide);
    const C = this.cannonSlide;
    mesh(sideShape([[-0.75, -0.25], [0.35, -0.25], [0.45, 0], [0.35, 0.25], [-0.6, 0.25], [-0.75, 0.1]], 0.56, 0.04), orange, C);
    box(0.58, 0.08, 0.5, hazard, C, 0, 0.26, 0.25);
    box(0.12, 0.1, 0.16, this.reloadMat, C, 0, 0.3, 0.6);
    for (const s of [-1, 1]) box(0.09, 0.26, 2.3, gun, C, s * 0.13, 0, -1.4);
    box(0.17, 0.06, 2.2, dark, C, 0, -0.1, -1.35);
    for (let k = 0; k < 4; k++) {
      const m = new THREE.MeshStandardMaterial({ color: '#1e5a58', roughness: 0.3, metalness: 0.6, emissive: TEAL, emissiveIntensity: 0 });
      this.coilMats.push(m);
      const coil = mesh(new THREE.TorusGeometry(0.24, 0.055, 8, 16), m, C, 0, 0, -0.75 - k * 0.42);
      coil.rotation.y = 0;
    }
    tubeZ(0.2, 0.2, 0.16, gun, C, 0, 0, -2.5);
    this.cannonFlash = mesh(new THREE.ConeGeometry(0.35, 1.2, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#9ff4ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), C, 0, 0, -3.1);
    this.cannonFlash.rotation.x = -Math.PI / 2;

    // What a hand's been over: bolted plates, hoses, handles, a step up to the seat, the Hauler's boosters strapped on
    wear(P, parts('rvHull', (f) => {
      f.twice(() => {
        f.put('orange', plate([[-0.8, -0.42], [0.55, -0.42], [0.8, -0.12], [0.62, 0.2], [-0.62, 0.3]], 0.07, 0.025), 1.2, 0, 0, 0, -Math.PI / 2, 0.1).bolts([[0.3, -0.55], [0.55, -0.55], [0.8, -0.55]], -0.92, 0.026);
        f.put('steel', hose([[0.7, -0.5, 1.1], [0.95, -0.75, 0.7], [0.9, -0.8, 0.1], [0.7, -0.7, -0.3]], 0.05, 18)).put('dark', hose([[0.35, 0.75, 1.3], [0.75, 0.95, 1.1], [1.0, 0.85, 0.6]], 0.055, 16)).put('steel', hose([[0.92, 0.5, -0.2], [0.98, 0.62, 0], [0.98, 0.62, 0.3], [0.92, 0.5, 0.45]], 0.022, 12));
        // The boosters: a cowl, a ring, a nozzle, where the pack's flames come from
        f.at(0.62, -0.2, 1.0, () => f.put('orange', turned([[0.26, 0], [0.33, 0], [0.37, 0.08], [0.37, 0.3], [0.33, 0.36], [0.26, 0.36]], 24)).put('steel', turned([[0.2, 0.34], [0.3, 0.34], [0.34, 0.42], [0.29, 0.66], [0.25, 0.66], [0.22, 0.44]], 24)).round(8, () => f.put('dark', chamfer(0.05, 0.3, 0.05, 0.012), 0, 0.17, -0.37)), Math.PI / 2);
        f.put('dark', chamfer(0.3, 0.14, 0.34, 0.03), 0.5, 0.95, 0.45).put('steel', rod(0.04, 0.7, 10), 0.45, 0.94, 0.95, 0, 0, Math.PI / 2);
      });
      f.at(0, 0.62, 0.7, () => f.grille(0.7, 0.3, 5), -Math.PI / 2).put('steel', chamfer(0.5, 0.05, 0.16, 0.015), 0, -0.86, -0.66).put('orange', chamfer(1.5, 0.1, 0.3, 0.03), 0, 0.7, 1.18, 0.2);
    }, 0.55), { orange, dark });

    // --- The missile pods: one on each shoulder, a grid of tubes in its face, a hazard band, armour lid
    for (const s of [-1, 1]) {
      const rack = new THREE.Group();
      mesh(sideShape([[-0.5, -0.32], [0.48, -0.32], [0.48, 0.3], [-0.35, 0.36], [-0.5, 0.2]], 0.72, 0.04), orange, rack);
      box(0.66, 0.58, 0.04, dark, rack, 0, -0.01, -0.5);
      const cols = s < 0 ? [-0.2, 0, 0.2] : [-0.2, 0, 0.2];
      for (const x of cols) {
        for (const y of [0.13, -0.13]) {
          tubeZ(0.075, 0.075, 0.06, this.tubeMat, rack, x, y, -0.52, 10);
          tubeZ(0.09, 0.09, 0.05, gun, rack, x, y, -0.5, 10);
        }
      }
      box(0.74, 0.1, 0.5, hazard, rack, 0, 0.3, 0.1);
      box(0.06, 0.4, 0.9, teal, rack, s * 0.38, 0, 0);
      rack.position.set(s * 1.02, 1.08, 0.3);
      this.racks.push(rack);
      P.add(rack);
    }

    // --- The arms: a shoulder joint, an armoured upper arm, and a rotary cannon on each
    for (const s of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(s * 1.32, -0.2, -0.2);
      P.add(arm);
      jointX(0.24, 0.3, gun, arm);
      // A pauldron over the shoulder: an angled plate, a teal edge, a hazard strip
      const pauldron = new THREE.Group();
      pauldron.position.set(s * 0.05, 0.3, 0.05);
      pauldron.rotation.z = s * -0.38;
      arm.add(pauldron);
      mesh(sideShape([[-0.55, -0.08], [0.6, -0.08], [0.7, 0.05], [0.5, 0.2], [-0.45, 0.22]], 0.62, 0.04), orange, pauldron);
      box(0.64, 0.05, 1.0, glowTeal, pauldron, 0, -0.08, -0.02).scale.set(1, 1, 1.12);
      box(0.2, 0.05, 0.9, hazard, pauldron, s * 0.15, 0.23, 0);
      mesh(sideShape([[-0.35, -0.3], [0.3, -0.3], [0.4, 0.05], [0.1, 0.32], [-0.3, 0.28]], 0.36, 0.04), orange, arm, s * 0.06, -0.05, 0);
      // The gun: a housing, an ammo drum outboard, the barrel cluster turning in a front collar
      tubeZ(0.26, 0.28, 0.75, gun, arm, s * 0.03, -0.28, -0.35, 16);
      box(0.3, 0.34, 0.42, orange, arm, s * 0.3, -0.28, -0.15);
      box(0.31, 0.08, 0.43, hazard, arm, s * 0.3, -0.12, -0.15);
      tubeZ(0.22, 0.22, 0.12, teal, arm, s * 0.03, -0.28, -0.76, 16);
      const spin = new THREE.Group();
      spin.position.set(s * 0.03, -0.28, -0.8);
      arm.add(spin);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        tubeZ(0.045, 0.045, 1.0, this.barrelMat, spin, Math.cos(a) * 0.12, Math.sin(a) * 0.12, -0.5, 8);
      }
      tubeZ(0.19, 0.19, 0.06, gun, spin, 0, 0, -0.62);
      tubeZ(0.19, 0.19, 0.08, dark, spin, 0, 0, -0.98);
      const flash = mesh(new THREE.ConeGeometry(0.22, 0.7, 8, 1, true), this.flashMat, arm, s * 0.03, -0.28, -2.15);
      flash.rotation.x = -Math.PI / 2;
      this.guns.push({ arm, spin, flash });
    }

    // --- Its back (what you see most of it): an engine pack with the reactor's core glowing in a ring,
    // cooling fins either side of it, a hazard band, the number, and tail lights at the bottom corners
    box(1.36, 0.6, 0.38, gun, P, 0, 0.36, 1.26);
    box(1.3, 0.1, 0.4, hazard, P, 0, 0.03, 1.27);
    const ring = mesh(new THREE.TorusGeometry(0.21, 0.05, 8, 20), dark, P, 0, 0.38, 1.46);
    ring.rotation.y = 0;
    const core = mesh(new THREE.CircleGeometry(0.19, 20), this.coreMat, P, 0, 0.38, 1.452);
    core.rotation.y = 0;
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) box(0.035, 0.46, 0.08, dark, P, s * (0.3 + k * 0.075), 0.38, 1.46);
    const back = mesh(new THREE.PlaneGeometry(0.7, 0.35), decal, P, 0, -0.5, 1.15);
    back.rotation.y = 0;
    for (const s of [-1, 1]) box(0.26, 0.08, 0.04, new THREE.MeshBasicMaterial({ color: '#ff3a2a' }), P, s * 0.82, -0.6, 1.15);

    // --- Thrusters: on its back (the dash), and under it
    for (const s of [-1, 1]) {
      tubeZ(0.24, 0.3, 0.36, dark, P, s * 0.62, -0.2, 1.17);
      tubeZ(0.26, 0.26, 0.06, teal, P, s * 0.62, -0.2, 1.33);
      const glow = mesh(new THREE.CircleGeometry(0.2, 14), this.nozzleMat, P, s * 0.62, -0.2, 1.355);
      glow.rotation.y = 0;
      const flame = mesh(new THREE.ConeGeometry(0.26, 1.4, 10), this.backMat, P, s * 0.62, -0.2, 1.9);
      flame.rotation.x = Math.PI / 2;
      this.backFlames.push(flame);
    }
    for (const s of [-1, 1]) {
      mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.3, 10), dark, P, s * 0.55, -1.0, 0.45);
      const flame = mesh(new THREE.ConeGeometry(0.25, 1.1, 10), this.flameMat, P, s * 0.55, -1.7, 0.45);
      flame.rotation.x = Math.PI;
      this.flames.push(flame);
    }

    // --- The legs: a hip under armour, an armoured thigh back, a knee with a cap, the shin forward with a
    // hazard plate down it, a ram across the knee, and a foot of three clawed toes and a spur
    for (const s of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(s * 1.02, 2.42, 0);
      jointX(0.4, 0.6, gun, hip);
      const skirt = mesh(sideShape([[-0.45, -0.3], [0.45, -0.3], [0.5, 0.15], [0.2, 0.42], [-0.4, 0.3]], 0.14, 0.03), orange, hip, s * 0.32, 0, 0);
      skirt.rotation.z = s * -0.08;
      box(0.46, 1.3, 0.5, gun, hip, 0, -0.65, 0);
      mesh(sideShape([[0.05, -1.05], [0.36, -0.95], [0.42, -0.2], [0.12, 0.08], [-0.05, -0.1]], 0.36, 0.05), orange, hip, 0, 0, 0);
      // Its number, on the outside of the thigh
      const num = mesh(new THREE.PlaneGeometry(0.5, 0.25), decal, hip, s * 0.235, -0.55, 0);
      num.rotation.y = s * Math.PI / 2;
      box(0.04, 0.7, 0.05, glowTeal, hip, s * 0.32, -0.6, -0.14);
      const knee = new THREE.Group();
      knee.position.y = -1.3;
      hip.add(knee);
      jointX(0.3, 0.58, teal, knee);
      mesh(sideShape([[-0.36, -0.22], [0.05, -0.36], [0.4, -0.12], [0.34, 0.24], [-0.16, 0.34]], 0.5, 0.04), orange, knee, 0, 0, 0.14);
      box(0.4, 1.2, 0.44, gun, knee, 0, -0.6, 0);
      mesh(sideShape([[-0.4, -0.85], [-0.2, -0.9], [-0.2, -0.3], [-0.32, -0.2]], 0.3, 0.03), orange, knee, 0, 0, 0); // (a calf guard)
      box(0.05, 0.5, 0.04, glowTeal, knee, s * 0.21, -0.6, 0.05);
      box(0.34, 0.8, 0.05, hazard, knee, 0, -0.62, -0.235);
      // The ram: its cylinder and its rod, laid between the anchors each frame
      const ram = mesh(new THREE.CylinderGeometry(0.085, 0.085, 1, 10).translate(0, 0.5, 0), teal, hip);
      const rod = mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8).translate(0, 0.5, 0), chrome, hip);
      ram.userData.side = rod.userData.side = s;
      const ankle = new THREE.Group();
      ankle.position.y = -1.2;
      knee.add(ankle);
      jointX(0.2, 0.5, gun, ankle);
      box(0.6, 0.22, 0.6, dark, ankle, 0, -0.01, 0);
      for (const a of [-0.38, 0, 0.38]) {
        const toe = new THREE.Group();
        toe.position.set(Math.sin(a) * 0.12, -0.02, -0.15);
        toe.rotation.y = a;
        ankle.add(toe);
        box(0.28, 0.18, 0.82, orange, toe, 0, 0, -0.41);
        const claw = mesh(new THREE.ConeGeometry(0.1, 0.34, 4), gun, toe, 0, -0.03, -0.96);
        claw.rotation.x = -Math.PI / 2;
      }
      const spur = box(0.16, 0.14, 0.5, dark, ankle, 0, -0.04, 0.38);
      spur.rotation.x = -0.15;
      this.base.add(hip);
      this.legs.push({ hip, knee, ankle, ram, rod });
    }
  }

  /** It stomped: a leg's lifted and slammed. */
  stomped(): void {
    this.stomp = 1;
  }

  /** The stomp's shockwave, out from `at` to `radius` (how far it hits); `heavy`: down out of a dive. */
  shockwave(at: { x: number; y: number; z: number }, radius: number, heavy = false): void {
    this.waves.start(at, radius, heavy);
  }

  /** Its arm cannons fired (a pair of bolts): they kick, and flash. */
  fired(): void {
    this.gunKick = 1;
    this.gunFlash = 0.06;
  }

  /** The railgun fired: it slams back, and flashes teal. */
  cannonFired(): void {
    this.recoil = 1;
    this.gunKick = 0;
    this.gunFlash = 0;
  }

  /** A missile off a pod (`side`: -1 left, 1 right): the pod jolts. */
  rocketFired(side: number): void {
    this.podKick[side < 0 ? 0 : 1] = 1;
  }

  update(dt: number, p: WalkerPose | null, shown: boolean): void {
    this.waves.update(dt); // (in first person too)
    this.root.visible = shown && !!p;
    if (!p) return;
    this.time += dt;
    this.root.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.root.rotation.y = p.yaw;
    // The legs come round after the hull (turning in place, they step)
    if (this.legYaw === null) this.legYaw = p.yaw;
    const turn = Math.abs(wrap(p.yaw - this.lastYaw)) / Math.max(dt, 1e-4);
    this.lastYaw = p.yaw;
    this.legYaw += wrap(p.yaw - this.legYaw) * (1 - Math.exp(-5 * dt));
    this.base.rotation.y = wrap(this.legYaw - p.yaw);
    const k = Math.min(1, p.speed / WALKER.runSpeed);
    const stepping = Math.max(k, Math.min(1, turn * 0.35) * 0.6);
    if (p.grounded) this.phase += dt * (1.2 + p.speed * 0.9 + Math.min(3, turn) * 0.8);
    this.stomp = Math.max(0, this.stomp - dt * 2.2);
    this.hop = damp(this.hop, p.grounded ? 0 : 1, 10, dt);
    this.boost = damp(this.boost, p.state.boosting ? 1 : 0, 14, dt);
    this.dash = damp(this.dash, p.state.dashing > 0 ? 1 : 0, 16, dt);
    this.dive = damp(this.dive, p.state.diving ? 1 : 0, 14, dt);
    // Legs: swing opposite each other; the knee bends back; tucked in the air
    this.legs.forEach((leg, i) => {
      const s = Math.sin(this.phase + i * Math.PI);
      let swing = s * 0.45 * stepping;
      let bend = 0.55 + Math.max(0, -Math.cos(this.phase + i * Math.PI)) * 0.5 * stepping;
      // The stomp: the right leg up, then down hard
      if (i === 1 && this.stomp > 0) {
        const t = 1 - this.stomp;
        const up = t < 0.55 ? Math.sin((t / 0.55) * Math.PI * 0.5) : Math.max(0, 1 - (t - 0.55) * 8);
        swing = -0.7 * up;
        bend = 0.55 + up * 0.9;
      }
      swing -= this.hop * 0.4 * (1 - this.dive);
      bend += this.hop * 0.5 * (1 - this.dive) - this.dive * 0.4; // (diving: legs straight down under it)
      swing += this.dash * 0.35; // (dashing: they trail)
      leg.hip.rotation.x = -0.35 + swing;
      leg.knee.rotation.x = bend;
      leg.ankle.rotation.x = -(leg.hip.rotation.x + leg.knee.rotation.x); // the foot stays flat
      // The ram, from the thigh to the shin, across the knee (it telescopes as the knee bends)
      const side = leg.ram.userData.side as number;
      const top = RAM_TOP.clone().setX(side * 0.31);
      const low = RAM_LOW.clone().setX(side * 0.26).applyAxisAngle(X_AXIS, leg.knee.rotation.x).add(leg.knee.position);
      const dir = low.clone().sub(top);
      const len = dir.length();
      dir.normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, dir);
      leg.ram.position.copy(top);
      leg.ram.quaternion.copy(q);
      leg.ram.scale.set(1, len * 0.58, 1);
      leg.rod.position.copy(top);
      leg.rod.quaternion.copy(q);
      leg.rod.scale.set(1, len, 1);
    });
    // The hull: bobs and sways as it walks, breathes standing, leans into speed, pitches a little with the aim
    const breathe = Math.sin(this.time * 1.6) * 0.025 * (1 - k);
    this.pod.position.y = 3.15 - Math.abs(Math.sin(this.phase)) * 0.12 * stepping - this.hop * 0.15 + breathe;
    this.pod.rotation.x = damp(this.pod.rotation.x, -0.06 * k + p.pitch * 0.15 - this.dash * 0.18 + this.dive * 0.12, 6, dt);
    this.pod.rotation.z = damp(this.pod.rotation.z, Math.sin(this.phase) * 0.04 * stepping, 10, dt);
    // The arm cannons: aimed, spun up while fire's held, hot with a long burst, kicked by each pair
    this.spinRate = damp(this.spinRate, p.firing ? 32 : 0, p.firing ? 8 : 1.6, dt);
    this.spinAngle += this.spinRate * dt;
    this.heat = p.firing ? Math.min(1, this.heat + dt * 0.35) : Math.max(0, this.heat - dt * 0.25);
    this.barrelMat.emissiveIntensity = this.heat * this.heat * 0.9;
    this.gunKick = Math.max(0, this.gunKick - dt * 14);
    this.gunFlash = Math.max(0, this.gunFlash - dt);
    this.flashMat.opacity = this.gunFlash > 0 ? 0.9 : 0;
    this.guns.forEach((g, i) => {
      g.arm.rotation.x = damp(g.arm.rotation.x, p.pitch * 0.85 - this.pod.rotation.x * 0.5, 14, dt);
      g.spin.rotation.z = this.spinAngle * (i ? 1 : -1);
      g.spin.position.z = -0.8 + this.gunKick * 0.08;
      g.flash.scale.setScalar(0.7 + Math.random() * 0.6);
      g.flash.rotation.y = Math.random() * Math.PI;
    });
    // The railgun: aimed, its coils filling as it reloads (bright when it's ready), its kick
    this.cannon.rotation.x = p.pitch * 0.85;
    const ready = 1 - p.state.reload / WALKER.reload;
    this.coilMats.forEach((m, i) => {
      const lit = ready >= 1 ? 1.4 + Math.sin(this.time * 6 + i) * 0.3 : ready * 4 > i ? 0.8 : 0.05;
      m.emissiveIntensity = lit;
    });
    this.recoil = Math.max(0, this.recoil - dt * 3.2);
    this.cannonSlide.position.z = Math.sin(Math.min(1, this.recoil) * Math.PI * 0.5) ** 2 * 0.45;
    (this.cannonFlash.material as THREE.MeshBasicMaterial).opacity = this.recoil > 0.8 ? (this.recoil - 0.8) * 5 : 0;
    this.cannonFlash.scale.setScalar(1 + (1 - this.recoil) * 2);
    // The pods: tilted up with the aim, jolted as each fires
    this.racks.forEach((r, i) => {
      this.podKick[i] = Math.max(0, this.podKick[i] - dt * 8);
      r.rotation.x = Math.max(0, p.pitch) * 0.6 + this.podKick[i] * 0.12;
      r.position.z = 0.3 + this.podKick[i] * 0.1;
    });
    // Thrusters: flaring in the air
    this.flameMat.opacity = Math.max(this.hop * (1 - this.dive), this.boost) * (0.6 + Math.random() * 0.3);
    for (const f of this.flames) {
      f.scale.y = 0.6 + this.hop * (0.7 + Math.random() * 0.4) + this.boost * (1.6 + Math.random() * 0.8);
      f.scale.x = f.scale.z = 1 + this.boost * 0.5;
      f.position.y = -1.15 - 0.55 * f.scale.y;
    }
    this.backMat.opacity = this.dash * (0.7 + Math.random() * 0.3);
    for (const f of this.backFlames) {
      f.scale.y = 0.3 + this.dash * (1 + Math.random() * 0.5);
      f.position.z = 1.3 + 0.7 * f.scale.y;
    }
    // The reactor pulses (faster and brighter working hard); the nozzles idle a soft blue, flare dashing
    const work = Math.max(k, this.boost, this.dash, p.firing ? 0.7 : 0);
    const pulse = 0.55 + 0.45 * Math.sin(this.time * (2.5 + work * 6));
    this.coreMat.color.setRGB(0.25 + pulse * 0.25 + work * 0.3, 0.75 + pulse * 0.2, 0.72 + pulse * 0.2);
    this.nozzleMat.opacity = 0.3 + work * 0.3 + this.dash * 0.4;
    // The stacks glow harder the harder it's working; the beacon blinks
    this.stackMat.opacity = 0.35 + k * 0.25 + this.boost * 0.4 + Math.random() * 0.1;
    this.beaconMat.color.set(this.time % 1.2 < 0.15 ? '#ff3040' : '#401014');
    // The missile tubes: lit when loaded
    this.tubeMat.color.set(p.state.rockets > 0 ? '#5a3020' : '#ffb040');
    // The railgun's lamp: green loaded, red reloading
    this.reloadMat.color.set(p.state.reload > 0 ? '#ff5040' : '#40ff90');
  }
}

const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);


/** The cockpit round the first-person view (on the camera). */
export class Cockpit {
  readonly root = new THREE.Group();
  private readonly cannonMat = new THREE.MeshBasicMaterial({ color: '#40ff90' });
  private readonly stompMat = new THREE.MeshBasicMaterial({ color: '#ffb040' });
  private readonly cannonBar: THREE.Mesh;
  private readonly stompBar: THREE.Mesh;
  private bob = 0;
  /** The tips of the arm cannons, in the bottom corners: they spin while fire's held. */
  private readonly spins: THREE.Group[] = [];
  private spinRate = 0;
  private kick = 0;

  constructor(camera: THREE.Camera) {
    camera.add(this.root);
    this.root.visible = false;
    const frame = new THREE.MeshBasicMaterial({ color: '#c86a1a' });
    const dark = new THREE.MeshBasicMaterial({ color: '#1e2228' });
    const teal = new THREE.MeshBasicMaterial({ color: TEAL });
    const bar = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, rz = 0) => {
      const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      k.position.set(x, y, z);
      k.rotation.z = rz;
      k.renderOrder = 10;
      this.root.add(k);
      return k;
    };
    // Struts up the sides (angled in), the canopy's rim along the top, the dash along the bottom
    bar(0.022, 0.9, 0.02, frame, -0.64, 0.02, -0.6, 0.12);
    bar(0.022, 0.9, 0.02, frame, 0.64, 0.02, -0.6, -0.12);
    bar(1.5, 0.022, 0.02, frame, 0, 0.43, -0.6);
    bar(1.8, 0.12, 0.2, dark, 0, -0.4, -0.62);
    bar(1.8, 0.012, 0.012, teal, 0, -0.335, -0.52);
    // The dash's lights: the cannon (green when loaded), the stomp (amber when ready)
    bar(0.26, 0.04, 0.01, dark, -0.22, -0.36, -0.5);
    bar(0.26, 0.04, 0.01, dark, 0.22, -0.36, -0.5);
    this.cannonBar = bar(0.24, 0.025, 0.012, this.cannonMat, 0.22, -0.36, -0.495);
    this.stompBar = bar(0.24, 0.025, 0.012, this.stompMat, -0.22, -0.36, -0.495);
    // The arm cannons' barrels, poking into the bottom corners of the view
    const gun = new THREE.MeshBasicMaterial({ color: '#2a2e34' });
    const rim = new THREE.MeshBasicMaterial({ color: '#4a525c' });
    for (const s of [-1, 1]) {
      const spin = new THREE.Group();
      spin.position.set(s * 0.5, -0.33, -0.72);
      spin.rotation.y = s * 0.12;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 6), gun);
        b.rotation.x = Math.PI / 2;
        b.position.set(Math.cos(a) * 0.05, Math.sin(a) * 0.05, -0.2);
        b.renderOrder = 10;
        spin.add(b);
      }
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 12), rim);
      collar.rotation.x = Math.PI / 2;
      collar.position.z = -0.38;
      collar.renderOrder = 10;
      spin.add(collar);
      this.root.add(spin);
      this.spins.push(spin);
    }
    this.root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) m.depthTest = false;
    });
  }

  /** The arm cannons fired: they kick. */
  fired(): void {
    this.kick = 1;
  }

  update(dt: number, state: WalkerState | null, shown: boolean, speed: number, firing = false): void {
    this.root.visible = shown && !!state;
    if (!state) return;
    this.spinRate = damp(this.spinRate, firing ? 32 : 0, firing ? 8 : 1.6, dt);
    this.kick = Math.max(0, this.kick - dt * 14);
    this.spins.forEach((g, i) => {
      g.rotation.z += this.spinRate * dt * (i ? 1 : -1);
      g.position.z = -0.72 + this.kick * 0.02;
    });
    this.bob += dt * (1.2 + speed * 0.9);
    this.root.position.y = -Math.abs(Math.sin(this.bob)) * 0.012 * Math.min(1, speed / WALKER.runSpeed);
    const c = 1 - state.reload / WALKER.reload, s = 1 - state.stomp / WALKER.stomp.reload;
    this.cannonBar.scale.x = Math.max(0.02, c);
    this.cannonBar.position.x = 0.22 - 0.12 * (1 - c);
    this.cannonMat.color.set(c >= 1 ? '#40ff90' : '#ff5040');
    this.stompBar.scale.x = Math.max(0.02, s);
    this.stompBar.position.x = -0.22 - 0.12 * (1 - s);
    this.stompMat.color.set(s >= 1 ? '#ffb040' : '#806040');
  }
}
