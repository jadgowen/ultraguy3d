// CULL's machines, built in detail, each with its own animation (src/render/effects.ts EnemyMeshes runs it).
//   DRONE: a red sphere with a steel waist band, a big eye in a dark socket (its iris glows before it fires),
//     side thruster pods glowing underneath, an antenna whose tip blinks, and the gold ring spinning round it.
//   HOPPER: a green rounded box-bot, a visor band round its front with a red eye that scans, a hatch and vents
//     on top, and two legs: a piston, a coil spring, a toed foot. Squashes landing, stretches in the air.
//   SENTRY: a gun post on a jointed tripod, a hazard collar, an armoured turret with a four-barrel cluster
//     that spins up as the lens glows, and fires; an ammo drum on its side.
//   RAMMER: an orange bull bot: armour plates, a striped ram with bolts, big curved horns, a visor slit, two
//     exhaust stacks that glow as it winds up, four jointed legs that trot.
//   WARDEN (new): a heavy navy walker behind a tall curved riot shield with a cyan rim and a view slit; a
//     baton in the other hand. Winding up, the shield draws back; the bash thrusts it out; then it hangs open
//     (shield swung aside) with the red core in its chest showing.
//   BOMBER (new): a wide olive flying hull, two ducted fans on pylons, a tail fin, nav lights; bay doors under
//     it open (and a bomb shows) as it's about to drop. Banks as it turns.
//   SPLITTER (new): a big ball of two violet halves round a glowing seam (where it'll split), an eye in each,
//     rolling at you; the seam burns brighter as it's hurt. Its pieces: one small half-ball each.
//   BURROWER (new): a drill-nosed mole bot (a fluted spinning drill, ribbed body, two digging claws, lamp eyes)
//     and the mound of broken ground it pushes along under the floor; it bursts up out of it, and sinks back.
// All face -Z. Shared geometry and fixed materials are made once; the parts that flash white are per machine.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { type Enemy, SPLITTER } from '../game/enemies';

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
  shooter: { colour: '#ff3b30', kinds: ['drone', 'sentry', 'bomber'] },
  /** Comes at you: back off, or meet it. */
  charger: { colour: '#ff9a1f', kinds: ['hopper', 'rammer', 'burrower', 'splitter'] },
  /** Shielded: get round it. */
  guard: { colour: '#3ad8ff', kinds: ['warden'] },
  /** Armoured, and it holds ground: aim for its head or its back; jump its beam and its slam. */
  heavy: { colour: '#ff6a1f', kinds: ['heavy', 'eye'] },
  /** Blows up: keep clear, or shoot it from afar. */
  hazard: { colour: '#ffe23a', kinds: ['mine'] },
  /** Calls the others, or carries things off: get it first. */
  support: { colour: '#c27bff', kinds: ['spotter', 'collector'] },
  /** CULL's: deleted, back as a wireframe. Only moves while you aren't looking. */
  hollow: { colour: '#b06cff', kinds: ['hollow'] },
} as const satisfies Record<string, { colour: string; kinds: readonly Enemy['kind'][] }>;

export type Role = keyof typeof ROLES;

export function roleOf(kind: Enemy['kind']): Role {
  for (const [role, r] of Object.entries(ROLES) as [Role, (typeof ROLES)[Role]][]) if ((r.kinds as readonly string[]).includes(kind)) return role;
  return 'shooter';
}

/** How strong the rim is: its edge-on glow. */
export const RIM = { strength: 1.5, power: 2.6 };

/** Gives a machine's shell its role's rim: a glow where it turns away from you, so its outline reads. */
export function roleRim(mat: THREE.MeshStandardMaterial, kind: Enemy['kind']): void {
  const colour = new THREE.Color(ROLES[roleOf(kind)].colour);
  mat.userData.rim = colour;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.rimColour = { value: colour };
    shader.uniforms.rimStrength = { value: RIM.strength };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rimColour;\nuniform float rimStrength;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float rimEdge = 1.0 - max(0.0, dot(normalize(normal), normalize(vViewPosition)));
        totalEmissiveRadiance += rimColour * pow(rimEdge, ${RIM.power.toFixed(2)}) * rimStrength;`,
      );
  };
  mat.customProgramCacheKey = () => 'role-rim';
}

// --- shared bits ---------------------------------------------------------------------------------------

const geos = new Map<string, THREE.BufferGeometry>();
function geo<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let g = geos.get(key);
  if (!g) geos.set(key, (g = make()));
  return g as T;
}

const mats = new Map<string, THREE.Material>();
function std(color: string, extra: THREE.MeshStandardMaterialParameters = {}, key = ''): THREE.MeshStandardMaterial {
  const k = `${color}|${key}|${JSON.stringify(extra)}`;
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra })));
  return m as THREE.MeshStandardMaterial;
}
const STEEL = () => std('#8a929c', { metalness: 0.75, roughness: 0.32 });
const DARK = () => std('#2a2e36', { metalness: 0.6, roughness: 0.45 });
const RUBBER = () => std('#1a1b1f', { roughness: 0.85 });

function add(parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function group(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

const box = (w: number, h: number, d: number) => geo(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d));
const rbox = (w: number, h: number, d: number, r: number) => geo(`rbox${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, r));
const cyl = (rt: number, rb: number, h: number, n = 12) => geo(`cyl${rt},${rb},${h},${n}`, () => new THREE.CylinderGeometry(rt, rb, h, n));
const sph = (r: number, w = 16, h = 12) => geo(`sph${r},${w},${h}`, () => new THREE.SphereGeometry(r, w, h));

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
const spring = (r: number, h: number, turns: number, wire: number) =>
  geo(`spring${r},${h},${turns},${wire}`, () => new THREE.TubeGeometry(new Helix(r, h, turns), turns * 12, wire, 5, false));

/** A square bar from one point to another. */
function strut(parent: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, w: number, m: THREE.Material): THREE.Mesh {
  const d = b.clone().sub(a);
  const mesh = add(parent, box(w, 1, w), m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  mesh.scale.y = d.length();
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return mesh;
}

/** A ring of bolt heads on a face (in the XY plane at z), for plates. */
function bolts(parent: THREE.Object3D, pts: [number, number][], z: number, r = 0.025): void {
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
const HAZARD = () => {
  const k = 'hazard';
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ map: hazardTex(), roughness: 0.6 })));
  return m as THREE.MeshStandardMaterial;
};

/** Blink helper: on for `on` of every `period` seconds. */
const blink = (time: number, period: number, on: number, off = 0) => ((time + off) % period) < on;

/** Seconds since this model last animated (for things that build up: rolls, spins). */
function clock() {
  let last = -1;
  return (time: number) => {
    const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, time - last));
    last = time;
    return dt;
  };
}

// --- drone ---------------------------------------------------------------------------------------------

export function droneModel(): EnemyModel {
  const shell = flashable('#d8463a', { metalness: 0.35, roughness: 0.38 });
  const root = new THREE.Group();
  const body = group(root);
  add(body, sph(0.46, 20, 14), shell.mat);
  // Panel lines: two thin dark rings round it, and the steel waist band
  const band = add(body, geo('droneBand', () => new THREE.TorusGeometry(0.47, 0.045, 8, 32)), STEEL());
  band.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) {
    const l = add(body, geo('droneLine', () => new THREE.TorusGeometry(0.39, 0.012, 4, 28)), DARK(), 0, s * 0.26, 0);
    l.rotation.x = Math.PI / 2;
  }
  // The eye: a dark socket, a white eye, a glowing iris, the pupil
  const socket = add(body, geo('droneSocket', () => new THREE.CylinderGeometry(0.27, 0.3, 0.16, 24, 1, true).rotateX(Math.PI / 2)), DARK(), 0, 0.02, -0.4);
  socket.material = std('#15171c', { metalness: 0.5, roughness: 0.6, side: THREE.DoubleSide }, 'socket');
  add(body, sph(0.24, 20, 14), std('#f4f4f0', { roughness: 0.15 }), 0, 0.02, -0.3);
  const irisMat = new THREE.MeshStandardMaterial({ color: '#ff8a3a', emissive: '#ff5020', emissiveIntensity: 0.4 });
  const iris = add(body, geo('droneIris', () => new THREE.CircleGeometry(0.12, 24)), irisMat, 0, 0.02, -0.541);
  iris.rotation.y = Math.PI;
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#101020' });
  const pupil = add(body, geo('dronePupil', () => new THREE.CircleGeometry(0.055, 16)), pupilMat, 0, 0.02, -0.543);
  pupil.rotation.y = Math.PI;
  // Thruster pods either side, glowing underneath
  const jet = new THREE.MeshBasicMaterial({ color: '#6ad8ff' });
  const jets: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const pod = group(body, s * 0.5, -0.05, 0.05);
    add(pod, cyl(0.1, 0.12, 0.3, 12), STEEL());
    add(pod, cyl(0.125, 0.125, 0.05, 12), DARK(), 0, 0.12, 0);
    jets.push(add(pod, cyl(0.07, 0.03, 0.12, 10), jet, 0, -0.2, 0));
  }
  // Antenna on top, its tip blinking
  add(body, cyl(0.012, 0.012, 0.28, 5), STEEL(), 0.08, 0.56, 0.08);
  const tipMat = new THREE.MeshBasicMaterial({ color: '#ff3040' });
  add(body, sph(0.035, 8, 6), tipMat, 0.08, 0.71, 0.08);
  // A vent cone underneath
  add(body, cyl(0.16, 0.06, 0.14, 10), DARK(), 0, -0.48, 0);
  // The gold ring, with little nodes on it
  const ring = group(root);
  const r = add(ring, geo('droneRing', () => new THREE.TorusGeometry(0.74, 0.04, 6, 40)), std('#ffd23f', { emissive: '#6a4b00', metalness: 0.6, roughness: 0.3 }));
  r.rotation.x = Math.PI / 2;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    add(ring, box(0.1, 0.1, 0.1), DARK(), Math.cos(a) * 0.74, 0, Math.sin(a) * 0.74).rotation.y = -a;
  }
  return {
    root,
    flashMats: [shell],
    animate(e, time, i, eye) {
      // Watch the player (models face -Z: look away from the eye and flip)
      root.lookAt(2 * e.pos.x - eye.x, 2 * e.pos.y - eye.y, 2 * e.pos.z - eye.z);
      ring.rotation.y = time * 2 + i;
      ring.rotation.x = Math.sin(time * 1.3 + i) * 0.15;
      const glowing = e.telegraph > 0;
      const strobe = Math.floor(time * 20) % 2 === 1;
      irisMat.emissiveIntensity = glowing ? (strobe ? 3 : 1.5) : 0.4;
      irisMat.emissive.set(glowing ? '#ff2060' : '#ff5020');
      pupilMat.color.set(glowing && strobe ? '#ffffff' : '#101020');
      pupil.scale.setScalar(glowing ? 0.6 : 1);
      for (const [k, j] of jets.entries()) j.scale.y = 0.8 + Math.sin(time * 37 + k * 2 + i) * 0.25;
      tipMat.color.set(blink(time, 1.2, 0.15, i * 0.3) ? '#ff3040' : '#401014');
    },
  };
}

// --- hopper --------------------------------------------------------------------------------------------

export function hopperModel(): EnemyModel {
  const shell = flashable('#4caf50', { roughness: 0.42, metalness: 0.15 });
  const trim = flashable('#2e7d32', { roughness: 0.55 });
  const root = new THREE.Group();
  const body = group(root, 0, 0.1, 0);
  add(body, rbox(0.9, 0.62, 0.82, 0.12), shell.mat);
  // The hatch on top, with bolts and two vents
  const hatch = add(body, rbox(0.6, 0.1, 0.5, 0.04), trim.mat, 0, 0.33, 0.04);
  hatch.rotation.x = 0;
  for (const [x, z] of [[-0.24, -0.17], [0.24, -0.17], [-0.24, 0.25], [0.24, 0.25]]) add(body, cyl(0.025, 0.025, 0.03, 6), STEEL(), x, 0.39, z);
  for (const x of [-0.12, 0.12]) {
    const v = group(body, x, 0.385, 0.12);
    for (let k = 0; k < 3; k++) add(v, box(0.14, 0.02, 0.025), DARK(), 0, 0, (k - 1) * 0.05);
  }
  // The visor band round the front, and its eye, scanning
  add(body, rbox(0.84, 0.2, 0.1, 0.04), RUBBER(), 0, 0.08, -0.39);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff3b3b' });
  const eye = add(body, box(0.14, 0.06, 0.02), eyeMat, 0, 0.08, -0.45);
  const glare = add(body, box(0.3, 0.02, 0.015), new THREE.MeshBasicMaterial({ color: '#ff8080', transparent: true, opacity: 0.35 }), 0, 0.08, -0.448);
  // Cheek lights and side vents
  for (const s of [-1, 1]) {
    add(body, cyl(0.06, 0.06, 0.04, 10).clone().rotateZ(Math.PI / 2), STEEL(), s * 0.46, 0.05, 0.05);
    for (let k = 0; k < 3; k++) add(body, box(0.02, 0.03, 0.22), DARK(), s * 0.455, -0.1 + k * 0.07, -0.12);
  }
  // A stubby antenna
  add(body, cyl(0.01, 0.015, 0.22, 5), STEEL(), -0.3, 0.5, 0.25);
  const tipMat = new THREE.MeshBasicMaterial({ color: '#d0ff60' });
  add(body, sph(0.03, 8, 6), tipMat, -0.3, 0.62, 0.25);
  // The legs: a piston into a coil spring onto a toed foot
  const legs = group(root, 0, -0.15, 0);
  for (const x of [-0.25, 0.25]) {
    const leg = group(legs, x, 0, 0);
    add(leg, cyl(0.07, 0.07, 0.1, 10), DARK(), 0, 0.05, 0);
    add(leg, cyl(0.03, 0.03, 0.26, 8), STEEL(), 0, -0.1, 0);
    add(leg, spring(0.075, 0.24, 5, 0.016), std('#c8ccd2', { metalness: 0.8, roughness: 0.25 }), 0, -0.12, 0);
    const foot = group(leg, 0, -0.27, -0.03);
    add(foot, rbox(0.24, 0.08, 0.3, 0.03), trim.mat);
    for (const t of [-0.07, 0.07]) add(foot, rbox(0.07, 0.06, 0.1, 0.02), RUBBER(), t, -0.01, -0.18);
  }
  return {
    root,
    flashMats: [shell, trim],
    animate(e, time, i) {
      root.rotation.y = e.yaw;
      // Squash on the ground, stretch in the air
      const s = e.grounded ? 1 : 1 + Math.min(0.25, Math.abs(e.vel.y) * 0.03);
      body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
      legs.scale.y = e.grounded ? 1 : 1.6;
      // The eye scans side to side; locked on (aware), it holds the middle and burns brighter
      const scan = e.aware ? Math.sin(time * 9 + i) * 0.05 : Math.sin(time * 2.2 + i) * 0.3;
      eye.position.x = scan;
      glare.position.x = scan;
      eyeMat.color.set(e.aware ? '#ff2020' : '#c05050');
      tipMat.color.set(blink(time, 0.9, 0.12, i * 0.2) ? '#d0ff60' : '#304010');
    },
  };
}

// --- sentry --------------------------------------------------------------------------------------------

export function sentryModel(): EnemyModel {
  const shell = flashable('#6a7480', { metalness: 0.6, roughness: 0.32 });
  const armour = flashable('#4a525c', { metalness: 0.55, roughness: 0.4 });
  const root = new THREE.Group();
  // The tripod: each leg a strut up and out to a knee, then down to a foot pad on the ground
  const legs = group(root);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 6;
    const at = (r: number, y: number) => new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const hip = at(0.14, -0.2), knee = at(0.42, -0.16), foot = at(0.52, -0.53);
    strut(legs, hip, knee, 0.08, DARK());
    strut(legs, knee, foot, 0.07, STEEL());
    add(legs, sph(0.055, 8, 6), STEEL(), knee.x, knee.y, knee.z);
    add(legs, cyl(0.1, 0.12, 0.04, 8), RUBBER(), foot.x, -0.56, foot.z);
  }
  // The column and its hazard collar
  add(root, cyl(0.16, 0.2, 0.34, 12), DARK(), 0, -0.2, 0);
  const collar = add(root, geo('sentryCollar', () => new THREE.CylinderGeometry(0.22, 0.22, 0.08, 20, 1, true)), HAZARD(), 0, -0.12, 0);
  collar.material = HAZARD();
  // The turret: an armoured drum with side plates
  const body = group(root, 0, 0.12, 0);
  add(body, cyl(0.38, 0.44, 0.36, 14), shell.mat);
  add(body, geo('sentryDome', () => new THREE.SphereGeometry(0.38, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), shell.mat, 0, 0.18, 0);
  for (const s of [-1, 1]) {
    const plate = add(body, rbox(0.1, 0.34, 0.6, 0.03), armour.mat, s * 0.42, 0.04, -0.02);
    plate.rotation.z = s * 0.12;
    bolts(plate, [[0, 0.12], [0, -0.12]], -0.31);
  }
  // Ammo drum, and a sensor stub on top
  const drum = add(body, cyl(0.15, 0.15, 0.16, 14).clone().rotateZ(Math.PI / 2), std('#8a6a2a', { metalness: 0.6, roughness: 0.4 }), 0.56, 0, 0.1);
  drum.rotation.y = 0;
  add(body, box(0.12, 0.08, 0.16), DARK(), -0.12, 0.52, 0.05);
  const blinkMat = new THREE.MeshBasicMaterial({ color: '#40ff80' });
  add(body, sph(0.025, 8, 6), blinkMat, -0.12, 0.57, -0.03);
  // The barrel cluster (spins up), a shroud round it, and the lens in the middle
  const mount = group(body, 0, 0.04, -0.36);
  add(mount, cyl(0.17, 0.2, 0.16, 14).clone().rotateX(Math.PI / 2), DARK(), 0, 0, 0);
  const spin = group(mount, 0, 0, -0.25);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    add(spin, cyl(0.035, 0.035, 0.46, 8).clone().rotateX(Math.PI / 2), STEEL(), Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0);
  }
  add(spin, cyl(0.13, 0.13, 0.04, 12).clone().rotateX(Math.PI / 2), DARK(), 0, 0, -0.18);
  add(spin, cyl(0.13, 0.13, 0.04, 12).clone().rotateX(Math.PI / 2), DARK(), 0, 0, 0.08);
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#203040' });
  add(spin, cyl(0.04, 0.04, 0.47, 8).clone().rotateX(Math.PI / 2), pupilMat, 0, 0, 0);
  const flashMat = new THREE.MeshBasicMaterial({ color: '#ffe080', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const muzzle = add(mount, geo('sentryFlash', () => new THREE.ConeGeometry(0.16, 0.36, 8).rotateX(-Math.PI / 2)), flashMat, 0, 0, -0.68);
  const ck = clock();
  let lastBurst = 0;
  let kick = 0;
  let spinV = 0;
  return {
    root,
    flashMats: [shell, armour],
    animate(e, time, i) {
      const dt = ck(time);
      body.rotation.y = e.yaw;
      const winding = e.telegraph > 0;
      const firing = (e.burst ?? 0) > 0;
      // Spins up as it winds, fast through the burst, winds down after
      const want = firing ? 30 : winding ? 18 : 0;
      spinV += (want - spinV) * Math.min(1, dt * 4);
      spin.rotation.z += spinV * dt;
      if ((e.burst ?? 0) < lastBurst) kick = 1; // a shot went
      lastBurst = e.burst ?? 0;
      kick = Math.max(0, kick - dt * 9);
      mount.position.z = -0.36 + kick * 0.08;
      flashMat.opacity = kick * 0.9;
      muzzle.scale.setScalar(0.6 + kick * 0.6);
      pupilMat.color.set(winding || firing ? (Math.floor(time * 20) % 2 ? '#ff2060' : '#ffffff') : '#203040');
      blinkMat.color.set(e.aware ? (blink(time, 0.4, 0.2) ? '#ff3030' : '#401010') : blink(time, 1.5, 0.15, i) ? '#40ff80' : '#103018');
    },
  };
}

// --- rammer --------------------------------------------------------------------------------------------

export function rammerModel(): EnemyModel {
  const shell = flashable('#e07020', { roughness: 0.42, metalness: 0.25 });
  const plate = flashable('#b85818', { roughness: 0.5, metalness: 0.3 });
  const root = new THREE.Group();
  const body = group(root);
  add(body, rbox(1.0, 0.66, 1.1, 0.12), shell.mat);
  // Armour on the back and shoulders
  add(body, rbox(0.84, 0.1, 0.7, 0.04), plate.mat, 0, 0.36, 0.12);
  for (const s of [-1, 1]) {
    const sh = add(body, rbox(0.14, 0.42, 0.5, 0.05), plate.mat, s * 0.54, 0.06, -0.18);
    sh.rotation.z = s * -0.1;
    bolts(sh, [[0, 0.12], [0, -0.12]], -0.26);
    // Shoulder pistons
    const p = add(body, cyl(0.04, 0.04, 0.4, 8), STEEL(), s * 0.42, -0.12, -0.42);
    p.rotation.x = 0.6;
  }
  // The ram: a striped plate with a steel frame and bolts
  const ram = group(body, 0, -0.06, -0.64);
  add(ram, box(1.12, 0.52, 0.12), STEEL());
  const stripes = add(ram, box(0.96, 0.36, 0.02), HAZARD(), 0, 0, -0.07);
  stripes.material = HAZARD();
  bolts(ram, [[-0.5, 0.2], [0.5, 0.2], [-0.5, -0.2], [0.5, -0.2], [0, 0.22], [0, -0.22]], -0.07, 0.03);
  // The head unit, its visor slit
  add(body, rbox(0.56, 0.24, 0.2, 0.05), DARK(), 0, 0.26, -0.5);
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#ff3b3b' });
  add(body, box(0.42, 0.06, 0.02), pupilMat, 0, 0.26, -0.605);
  // Horns: curving out and forward
  const hornMat = std('#efe8da', { roughness: 0.3 });
  for (const s of [-1, 1]) {
    const h = group(body, s * 0.4, 0.3, -0.5);
    const base = add(h, cyl(0.1, 0.12, 0.14, 8), DARK());
    base.rotation.z = s * 1.2;
    const a = add(h, geo('hornA', () => new THREE.ConeGeometry(0.09, 0.32, 8).translate(0, 0.16, 0)), hornMat, s * 0.06, 0, 0);
    a.rotation.set(-0.5, 0, s * -1.0);
    const b = add(h, geo('hornB', () => new THREE.ConeGeometry(0.06, 0.26, 8).translate(0, 0.13, 0)), hornMat, s * 0.28, 0.16, -0.1);
    b.rotation.set(-1.1, 0, s * -0.2);
  }
  // Exhaust stacks on its back (they glow and puff as it winds up)
  const fumeMat = new THREE.MeshBasicMaterial({ color: '#ff8030', transparent: true, opacity: 0.2 });
  const fumes: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    add(body, cyl(0.07, 0.08, 0.34, 10), DARK(), s * 0.26, 0.48, 0.38);
    add(body, cyl(0.085, 0.085, 0.04, 10), STEEL(), s * 0.26, 0.64, 0.38);
    fumes.push(add(body, cyl(0.05, 0.05, 0.02, 8), fumeMat, s * 0.26, 0.66, 0.38));
  }
  // Four jointed legs that trot
  const legs = group(root);
  const legParts: THREE.Group[] = [];
  for (const [x, z] of [[-0.36, -0.34], [0.36, -0.34], [-0.36, 0.34], [0.36, 0.34]]) {
    const hip = group(legs, x, -0.3, z);
    add(hip, sph(0.1, 10, 8), STEEL());
    add(hip, box(0.16, 0.22, 0.16), DARK(), 0, -0.1, 0);
    const knee = group(hip, 0, -0.2, 0);
    add(knee, box(0.13, 0.12, 0.13), STEEL(), 0, -0.04, 0);
    add(knee, rbox(0.2, 0.08, 0.24, 0.03), RUBBER(), 0, -0.12, -0.02);
    legParts.push(hip);
  }
  const ck = clock();
  let gait = 0;
  return {
    root,
    flashMats: [shell, plate],
    animate(e, time, i) {
      const dt = ck(time);
      root.rotation.y = e.yaw;
      const st = e.state ?? 'idle';
      const speed = Math.hypot(e.vel.x, e.vel.z);
      // Wind-up: rocks back, scraping; charging: head down; stunned: wobbling, eye dark
      body.rotation.x = st === 'wind' ? 0.18 + Math.sin(time * 30) * 0.05 : st === 'charge' ? -0.22 : 0;
      body.rotation.z = st === 'stunned' ? Math.sin(time * 12) * 0.15 : 0;
      pupilMat.color.set(st === 'stunned' ? (blink(time, 0.5, 0.1) ? '#ff3b3b' : '#202020') : st === 'wind' ? '#ffffff' : '#ff3b3b');
      gait += dt * (st === 'charge' ? 22 : speed > 0.1 ? 10 : 0);
      if (st === 'wind') gait += dt * 16; // paws the ground
      legParts.forEach((l, k) => {
        const ph = gait + (k === 0 || k === 3 ? 0 : Math.PI);
        l.rotation.x = st === 'stunned' ? 0.3 : Math.sin(ph) * (st === 'charge' ? 0.6 : 0.35);
      });
      root.position.y += st === 'charge' ? Math.abs(Math.sin(gait)) * 0.06 : 0;
      const hot = st === 'wind' ? 1 : st === 'charge' ? 0.7 : 0.15;
      fumeMat.opacity = hot * (0.5 + Math.sin(time * 40 + i) * 0.3);
      fumeMat.color.set(st === 'stunned' ? '#606060' : '#ff8030');
      for (const f of fumes) f.scale.set(1 + hot * 0.6, 1 + hot * 12 * (0.6 + Math.sin(time * 25 + f.position.x * 9) * 0.4), 1 + hot * 0.6);
    },
  };
}

// --- warden --------------------------------------------------------------------------------------------

export function wardenModel(): EnemyModel {
  const shell = flashable('#2c3a5a', { metalness: 0.55, roughness: 0.38 });
  const shieldFlash = flashable('#5a6878', { metalness: 0.7, roughness: 0.3 });
  const root = new THREE.Group();
  const body = group(root, 0, 0, 0);
  // Legs: thick thighs, knee guards, boots
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const hip = group(body, s * 0.22, -0.2, 0.05);
    add(hip, rbox(0.22, 0.34, 0.26, 0.05), shell.mat, 0, -0.14, 0);
    add(hip, rbox(0.2, 0.12, 0.08, 0.03), STEEL(), 0, -0.32, -0.13);
    add(hip, box(0.14, 0.2, 0.14), DARK(), 0, -0.4, 0);
    add(hip, rbox(0.24, 0.1, 0.36, 0.03), RUBBER(), 0, -0.53, -0.04);
    legs.push(hip);
  }
  // Torso, belt, chest core (shows when the shield's aside)
  const torso = group(body, 0, 0.18, 0);
  add(torso, rbox(0.7, 0.56, 0.46, 0.1), shell.mat);
  add(torso, box(0.62, 0.08, 0.42), DARK(), 0, -0.3, 0);
  const coreMat = new THREE.MeshStandardMaterial({ color: '#ff3040', emissive: '#ff2030', emissiveIntensity: 1 });
  const core = add(torso, sph(0.1, 14, 10), coreMat, 0, 0.04, -0.21);
  add(torso, geo('wardenCoreRim', () => new THREE.TorusGeometry(0.12, 0.025, 6, 20)), STEEL(), 0, 0.04, -0.23);
  // Shoulders and the head: a rounded helm with a cyan eye slit, above the shield
  for (const s of [-1, 1]) add(torso, rbox(0.26, 0.18, 0.34, 0.06), STEEL(), s * 0.43, 0.24, 0);
  const head = group(torso, 0, 0.46, -0.02);
  add(head, rbox(0.34, 0.28, 0.34, 0.1), shell.mat);
  add(head, box(0.28, 0.07, 0.04), RUBBER(), 0, 0.02, -0.17);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#40e8ff' });
  const eye = add(head, box(0.1, 0.035, 0.02), eyeMat, 0, 0.02, -0.19);
  add(head, box(0.04, 0.12, 0.2), STEEL(), 0, 0.18, 0.02);
  // The baton arm (right): a short club with a glowing tip
  const baton = group(torso, 0.48, 0.12, -0.05);
  add(baton, rbox(0.16, 0.38, 0.16, 0.05), shell.mat, 0, -0.18, 0);
  const club = group(baton, 0, -0.38, -0.05);
  add(club, cyl(0.04, 0.05, 0.5, 8), DARK(), 0, 0, -0.1).rotation.x = Math.PI / 2 - 0.4;
  const batonGlow = new THREE.MeshBasicMaterial({ color: '#40e8ff' });
  add(club, sph(0.06, 10, 8), batonGlow, 0, 0.1, -0.33);
  // The shield arm (left) and the shield: a tall curved slab, a cyan rim, a view slit, chevrons
  const arm = group(torso, -0.46, 0.12, -0.08);
  add(arm, rbox(0.16, 0.36, 0.16, 0.05), shell.mat, 0, -0.16, -0.08);
  const shield = group(body, 0, -0.08, -0.52);
  const face = geo('wardenShield', () => {
    const g = new THREE.CylinderGeometry(1.1, 1.1, 1.3, 16, 1, true, Math.PI - 0.5, 1.0);
    g.translate(0, 0, 1.1);
    return g;
  });
  const slab = add(shield, face, shieldFlash.mat);
  slab.material = shieldFlash.mat;
  shieldFlash.mat.side = THREE.DoubleSide;
  const rimMat = new THREE.MeshBasicMaterial({ color: '#40e8ff' });
  const rimGeo = geo('wardenRim', () => {
    const pts: THREE.Vector3[] = [];
    const a0 = Math.PI - 0.5, a1 = Math.PI + 0.5;
    const at = (a: number, y: number) => new THREE.Vector3(Math.sin(a) * 1.1, y, Math.cos(a) * 1.1 + 1.1);
    for (let k = 0; k <= 12; k++) pts.push(at(a0 + (k / 12) * (a1 - a0), 0.65));
    pts.push(at(a1, -0.65));
    for (let k = 12; k >= 0; k--) pts.push(at(a0 + (k / 12) * (a1 - a0), -0.65));
    pts.push(at(a0, 0.65));
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.01), 60, 0.025, 5, false);
  });
  add(shield, rimGeo, rimMat);
  // View slit near the top (dark glass), and chevrons
  add(shield, box(0.4, 0.07, 0.03), std('#0a1018', { roughness: 0.1, metalness: 0.8 }), 0, 0.42, -0.03);
  for (let k = 0; k < 3; k++) {
    for (const s of [-1, 1]) {
      const c = add(shield, box(0.26, 0.05, 0.02), HAZARD(), s * 0.1, -0.1 - k * 0.14, -0.03);
      c.rotation.z = s * 0.5;
    }
  }
  bolts(shield, [[-0.42, 0.55], [0.42, 0.55], [-0.42, -0.55], [0.42, -0.55]], -0.035, 0.03);
  const ck = clock();
  let walkPh = 0;
  let open = 0;
  return {
    root,
    flashMats: [shell, shieldFlash],
    animate(e, time, i) {
      const dt = ck(time);
      root.rotation.y = e.yaw;
      const st = e.state ?? 'idle';
      const moving = Math.hypot(e.vel.x, e.vel.z) > 0.1;
      walkPh += dt * (st === 'bash' ? 18 : moving ? 6 : 0);
      legs.forEach((l, k) => (l.rotation.x = Math.sin(walkPh + k * Math.PI) * (moving ? 0.4 : 0)));
      body.position.y = moving ? Math.abs(Math.sin(walkPh)) * 0.03 : 0;
      // The shield: braced; drawn back in the wind-up; thrust out in the bash; swung aside when open
      const wantOpen = st === 'open' ? 1 : 0;
      open += (wantOpen - open) * Math.min(1, dt * 8);
      const z = (st === 'wind' ? -0.36 : st === 'bash' ? -0.78 : -0.52) + open * 0.3;
      shield.position.z += (z - shield.position.z) * Math.min(1, dt * (st === 'bash' ? 30 : 10));
      // (open: hung off its left arm, edge on, down by its side)
      shield.position.x = -open * 0.62;
      shield.position.y = -0.08 - open * 0.18;
      shield.rotation.y = open * 1.45;
      shield.rotation.z = open * 0.2;
      torso.rotation.x = st === 'wind' ? -0.12 : st === 'bash' ? 0.15 : open * 0.12;
      club.rotation.x = st === 'wind' ? -0.8 : 0;
      // The rim pulses, cool; in the wind-up it burns white; open, it's dark and the core glows
      const pulse = 0.7 + Math.sin(time * 4 + i) * 0.3;
      rimMat.color.set(st === 'open' ? '#203a44' : st === 'wind' ? (blink(time, 0.1, 0.05) ? '#ffffff' : '#40e8ff') : '#40e8ff').multiplyScalar(st === 'idle' ? pulse : 1);
      coreMat.emissiveIntensity = 0.6 + open * (2 + Math.sin(time * 14) * 0.8);
      core.scale.setScalar(1 + open * 0.3);
      eyeMat.color.set(st === 'wind' || st === 'bash' ? '#ffffff' : '#40e8ff');
      eye.scale.x = e.aware ? 1 : 0.6;
      batonGlow.color.set(blink(time, 0.3, 0.15, i) ? '#40e8ff' : '#a0f4ff');
    },
  };
}

// --- bomber --------------------------------------------------------------------------------------------

export function bomberModel(): EnemyModel {
  const shell = flashable('#5a6640', { metalness: 0.35, roughness: 0.45 });
  const root = new THREE.Group();
  const body = group(root);
  // The hull: a long flattened capsule, a yellow stripe, a nose cap
  const hull = add(body, geo('bomberHull', () => new THREE.CapsuleGeometry(0.34, 0.7, 6, 16).rotateX(Math.PI / 2)), shell.mat);
  hull.scale.set(1.15, 0.72, 1);
  const stripe = add(body, geo('bomberStripe', () => new THREE.TorusGeometry(0.395, 0.03, 6, 28)), std('#f0c020', { roughness: 0.5 }), 0, 0, -0.18);
  stripe.scale.set(1, 0.72, 1);
  add(body, sph(0.2, 14, 10), DARK(), 0, -0.02, -0.62).scale.set(1, 0.8, 0.6);
  // A camera eye under the nose, looking down and ahead
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff5030' });
  add(body, sph(0.09, 12, 8), std('#101216', { roughness: 0.2 }), 0, -0.2, -0.42);
  add(body, sph(0.05, 10, 8), eyeMat, 0, -0.24, -0.47);
  // Tail fin and tailplanes
  add(body, rbox(0.04, 0.36, 0.3, 0.015), shell.mat, 0, 0.3, 0.52).rotation.x = -0.35;
  for (const s of [-1, 1]) add(body, rbox(0.34, 0.03, 0.2, 0.01), shell.mat, s * 0.26, 0.05, 0.58);
  // Pylons out to two ducted fans
  const blades: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    add(body, rbox(0.46, 0.05, 0.22, 0.02), DARK(), s * 0.48, 0.02, -0.02);
    const fan = group(body, s * 0.84, 0.04, -0.02);
    const duct = add(fan, geo('bomberDuct', () => new THREE.CylinderGeometry(0.28, 0.25, 0.16, 20, 1, true)), shell.mat);
    duct.material = shell.mat;
    shell.mat.side = THREE.DoubleSide;
    add(fan, geo('bomberLip', () => new THREE.TorusGeometry(0.28, 0.025, 6, 24).rotateX(Math.PI / 2)), STEEL(), 0, 0.08, 0);
    add(fan, cyl(0.05, 0.05, 0.1, 10), DARK());
    const b = group(fan);
    for (let k = 0; k < 3; k++) {
      const bl = add(b, box(0.48, 0.012, 0.07), std('#c8ccd2', { metalness: 0.7, roughness: 0.3 }));
      bl.rotation.y = (k / 3) * Math.PI;
      bl.rotation.x = 0.3;
    }
    blades.push(b);
    // Nav light on the duct's outer side
    add(fan, sph(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: s < 0 ? '#ff3030' : '#30ff60' }), s * 0.3, 0, 0);
  }
  // The bay: two doors under the belly that swing open, a bomb inside
  const bay = group(body, 0, -0.25, 0.05);
  const doors: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const hinge = group(bay, s * 0.16, 0, 0);
    add(hinge, box(0.16, 0.025, 0.42), DARK(), -s * 0.08, 0, 0);
    doors.push(hinge);
  }
  const bomb = group(bay, 0, 0.02, 0);
  add(bomb, sph(0.12, 12, 10), std('#20242a', { metalness: 0.6, roughness: 0.35 })).scale.set(1, 1, 1.4);
  const bombLight = new THREE.MeshBasicMaterial({ color: '#ff3030' });
  add(bomb, sph(0.03, 8, 6), bombLight, 0, -0.1, -0.1);
  const ck = clock();
  let bank = 0;
  return {
    root,
    flashMats: [shell],
    animate(e, time, i) {
      const dt = ck(time);
      root.rotation.y = e.yaw;
      // Banks into turns (sideways speed relative to its heading), noses down a touch flying
      const fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw);
      const side = e.vel.x * -fz + e.vel.z * fx;
      const fwd = e.vel.x * fx + e.vel.z * fz;
      bank += (Math.max(-0.5, Math.min(0.5, -side * 0.12)) - bank) * Math.min(1, dt * 4);
      body.rotation.z = bank + Math.sin(time * 1.1 + i) * 0.04;
      body.rotation.x = -Math.min(0.25, fwd * 0.05);
      for (const [k, b] of blades.entries()) b.rotation.y += dt * (28 + k * 3);
      // About to drop: the bay opens, the bomb shows, blinking
      const arming = e.telegraph > 0;
      const want = arming ? 1.3 : 0;
      for (const [k, d] of doors.entries()) d.rotation.z += ((k ? -want : want) - d.rotation.z) * Math.min(1, dt * 12);
      bomb.visible = arming || e.timer < 0.4;
      bomb.position.y = arming ? -0.06 : 0.02;
      bombLight.color.set(blink(time, arming ? 0.12 : 0.6, arming ? 0.06 : 0.1) ? '#ff3030' : '#401010');
      eyeMat.color.set(e.aware ? '#ff3020' : '#ffa030');
    },
  };
}

// --- splitter ------------------------------------------------------------------------------------------

export function splitterModel(e: Enemy): EnemyModel {
  const small = !!e.small;
  const r = small ? SPLITTER.small.radius : SPLITTER.radius;
  const shell = flashable('#7a3ad0', { metalness: 0.3, roughness: 0.3 });
  const root = new THREE.Group();
  const roll = group(root); // turns as it rolls
  const body = group(roll);
  const seamMat = new THREE.MeshStandardMaterial({ color: '#ff60e0', emissive: '#ff40d0', emissiveIntensity: 1.2 });
  const eyes: THREE.Mesh[] = [];
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#fff0a0' });
  const half = geo(`splitHalf${r}`, () => new THREE.SphereGeometry(r, 20, 14, 0, Math.PI)); // the +Z half
  const band = geo(`splitBand${r}`, () => new THREE.TorusGeometry(r * 0.87, r * 0.035, 5, 28).rotateY(Math.PI / 2));
  const eye = (x: number) => {
    const ball = add(body, sph(r * 0.24, 12, 10), std('#1a1020', { roughness: 0.2 }), x, r * 0.25, -r * 0.82);
    add(ball, sph(r * 0.12, 10, 8), eyeMat, 0, 0, -r * 0.16);
    eyes.push(ball);
  };
  if (small) {
    // A piece: one half, its round side forward, the cut face capped and glowing at its back
    add(body, half, shell.mat).rotation.y = Math.PI;
    add(body, geo(`splitCap${r}`, () => new THREE.CircleGeometry(r * 0.98, 20)), seamMat, 0, 0, 0.001);
    add(body, geo(`splitRim${r}`, () => new THREE.TorusGeometry(r * 0.98, r * 0.06, 5, 24)), DARK(), 0, 0, 0.01);
    eye(0);
  } else {
    // Two halves a hair apart either side of the seam, each banded, each with its eye
    for (const s of [-1, 1]) {
      add(body, half, shell.mat, s * r * 0.03, 0, 0).rotation.y = (s * Math.PI) / 2;
      add(body, band, DARK(), s * r * 0.5, 0, 0);
      eye(s * r * 0.42);
    }
    // The seam: a glowing ring where it'll split, with cracks running out of it
    add(body, geo(`splitSeam${r}`, () => new THREE.TorusGeometry(r * 0.99, r * 0.05, 6, 32)), seamMat).rotation.y = Math.PI / 2;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      for (const s of [-1, 1]) {
        const c = add(body, box(r * 0.25, r * 0.03, r * 0.03), seamMat, s * r * 0.12, Math.sin(a) * r * 0.97, Math.cos(a) * r * 0.97);
        c.rotation.x = -a;
        c.rotation.y = s * 0.4;
      }
    }
  }
  const ck = clock();
  let spin = 0;
  return {
    root,
    flashMats: [shell],
    animate(e2, time, i) {
      const dt = ck(time);
      root.rotation.y = e2.yaw;
      // Rolls forward as it moves (the eyes keep coming back round to the top)
      const v = Math.hypot(e2.vel.x, e2.vel.z);
      spin += (v / r) * dt;
      // Sways the roll so the eyes mostly face you: rock forward and back instead of a full turn
      roll.rotation.x = -Math.sin(spin) * 0.5;
      // Squash landing, stretch in the air
      const s = e2.grounded ? 1 - Math.abs(Math.sin(time * 6 + i)) * 0.06 : 1 + Math.min(0.25, Math.abs(e2.vel.y) * 0.03);
      body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
      // Hurt: the seam burns brighter and flickers
      const hurt = 1 - e2.hp / (small ? SPLITTER.small.hp : SPLITTER.hp);
      seamMat.emissiveIntensity = 1 + hurt * 2.5 + (hurt > 0.4 && Math.floor(time * 18) % 2 ? 1 : 0);
      for (const [k, eye] of eyes.entries()) eye.scale.y = blink(time, 3.1, 0.12, i + k * 0.07) ? 0.15 : 1;
    },
  };
}

// --- burrower ------------------------------------------------------------------------------------------

export function burrowerModel(): EnemyModel {
  const shell = flashable('#b06a2a', { metalness: 0.45, roughness: 0.42 });
  const root = new THREE.Group();
  // The mound it pushes along under the floor (its foot is at the floor)
  const mound = group(root, 0, -0.5, 0);
  const earth = std('#5c4a38', { roughness: 0.95, flatShading: true });
  const rock = std('#7a7068', { roughness: 0.9, flatShading: true });
  add(mound, geo('burrowMound', () => {
    const g = new THREE.SphereGeometry(0.7, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = g.getAttribute('position');
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), z = p.getZ(k);
      const n = 1 + Math.sin(x * 9 + z * 5) * 0.12 + Math.cos(z * 11 - x * 3) * 0.08;
      p.setXYZ(k, x * n, p.getY(k) * 0.45 * n, z * n);
    }
    g.computeVertexNormals();
    return g;
  }), earth);
  const chunks: THREE.Mesh[] = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2 + k;
    const c = add(mound, geo(`burrowRock${k % 3}`, () => new THREE.DodecahedronGeometry(0.08 + (k % 3) * 0.04, 0)), rock, Math.cos(a) * 0.62, 0.04, Math.sin(a) * 0.62);
    c.rotation.set(k, k * 2, 0);
    chunks.push(c);
  }
  // The machine: drill nose, ribbed body, claws, lamp eyes
  const bot = group(root);
  const lift = group(bot); // rises out of the ground
  add(lift, rbox(0.82, 0.7, 0.8, 0.18), shell.mat, 0, -0.05, 0.12);
  for (let k = 0; k < 3; k++) {
    const rib = add(lift, geo('burrowRib', () => new THREE.TorusGeometry(0.44, 0.04, 6, 24)), DARK(), 0, -0.05, 0.3 - k * 0.2);
    rib.scale.set(1, 0.85, 1);
  }
  // Back plates
  for (let k = 0; k < 3; k++) add(lift, rbox(0.5 - k * 0.08, 0.06, 0.24, 0.02), std('#8a4e1e', { metalness: 0.5, roughness: 0.45 }), 0, 0.3 - k * 0.02, 0.36 - k * 0.22).rotation.x = -0.15;
  // The drill: a fluted cone with a spiral ridge, spinning
  const drill = group(lift, 0, 0.02, -0.38);
  add(drill, geo('burrowDrill', () => new THREE.ConeGeometry(0.3, 0.62, 16).rotateX(-Math.PI / 2).translate(0, 0, -0.31)), STEEL());
  add(drill, geo('burrowFlute', () => {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 40; k++) {
      const t = k / 40;
      const a = t * Math.PI * 6;
      const rr = 0.3 * (1 - t) + 0.01;
      pts.push(new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, -t * 0.62));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.025, 5, false);
  }), std('#d8dce2', { metalness: 0.85, roughness: 0.2 }));
  add(drill, cyl(0.32, 0.32, 0.08, 16).clone().rotateX(Math.PI / 2), DARK(), 0, 0, 0.02);
  // Lamp eyes either side of the drill
  const lampMat = new THREE.MeshBasicMaterial({ color: '#ffd040' });
  for (const s of [-1, 1]) {
    add(lift, cyl(0.08, 0.08, 0.06, 12).clone().rotateX(Math.PI / 2), DARK(), s * 0.3, 0.2, -0.3);
    add(lift, geo('burrowLamp', () => new THREE.CircleGeometry(0.06, 12).rotateY(Math.PI)), lampMat, s * 0.3, 0.2, -0.335);
  }
  // Digging claws, three talons each
  const claws: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const c = group(lift, s * 0.44, -0.22, -0.22);
    add(c, rbox(0.16, 0.16, 0.28, 0.04), shell.mat);
    for (let k = 0; k < 3; k++) {
      const t = add(c, geo('burrowTalon', () => new THREE.ConeGeometry(0.035, 0.2, 6).rotateX(-Math.PI / 2 - 0.5)), std('#d8dce2', { metalness: 0.8, roughness: 0.25 }), (k - 1) * 0.05, -0.08, -0.18);
      t.rotation.z = (k - 1) * 0.2;
    }
    claws.push(c);
  }
  const ck = clock();
  let spin = 0;
  let rise = 0;
  return {
    root,
    flashMats: [shell],
    animate(e, time, i) {
      const dt = ck(time);
      root.rotation.y = e.yaw;
      const st = e.state ?? 'under';
      // How far out of the ground it is: 0 under, 1 up
      const want = st === 'up' ? 1 : st === 'sink' ? 0 : st === 'rise' ? 0.05 : 0;
      rise += (want - rise) * Math.min(1, dt * (st === 'up' ? 16 : 8));
      bot.visible = rise > 0.02;
      lift.position.y = -1.15 * (1 - rise);
      lift.rotation.x = (1 - rise) * -0.5;
      // The mound: it moves with it, churning; the ground shakes as it's about to come up; a ring of
      // broken ground round it while it's up
      const digging = st === 'under' && Math.hypot(e.vel.x, e.vel.z) > 0.1;
      const shaking = st === 'rise';
      mound.scale.set(1 + rise * 0.3, (st === 'under' ? 0.8 : 1) * (1 - rise * 0.55) + (shaking ? Math.abs(Math.sin(time * 40)) * 0.35 : 0), 1 + rise * 0.3);
      mound.position.x = shaking ? Math.sin(time * 70 + i) * 0.05 : 0;
      mound.rotation.y = digging ? time * 2 : 0;
      for (const [k, c] of chunks.entries()) {
        c.position.y = 0.04 + (digging || shaking ? Math.abs(Math.sin(time * 14 + k * 1.7)) * (shaking ? 0.3 : 0.12) : 0);
        c.rotation.x += dt * (digging ? 4 : 0);
      }
      spin += dt * (st === 'up' ? 6 : st === 'rise' || st === 'sink' ? 30 : 0);
      drill.rotation.z = spin;
      claws.forEach((c, k) => (c.rotation.x = st === 'up' ? Math.sin(time * 5 + k * Math.PI) * 0.35 : -0.6));
      lampMat.color.set(st === 'up' ? (blink(time, 0.5, 0.25, i) ? '#ffd040' : '#ff8020') : '#ffd040');
    },
  };
}

// --- collector -----------------------------------------------------------------------------------------

/** FACE's collector: a sleek cyan fish drone, a glowing hex on its back, flapping fins, a shrouded prop, and a claw that clenches as it closes on a core. */
export function collectorModel(): EnemyModel {
  const shell = flashable('#2ab0d0', { metalness: 0.55, roughness: 0.28 });
  const belly = flashable('#dff4f8', { metalness: 0.2, roughness: 0.4 });
  const root = new THREE.Group();
  const body = group(root);
  // A streamlined hull: a lathe, fat at the head, tapering to the tail (along Z)
  const hullGeo = geo('collectorHull', () => {
    const pts: THREE.Vector2[] = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      pts.push(new THREE.Vector2(Math.sin(Math.PI * Math.pow(t, 0.75)) * 0.36 + 0.001, -0.55 + t * 1.15));
    }
    return new THREE.LatheGeometry(pts, 20).rotateX(-Math.PI / 2);
  });
  const hull = add(body, hullGeo, shell.mat);
  hull.scale.set(1, 0.78, 1);
  const under = add(body, hullGeo, belly.mat, 0, -0.03, 0);
  under.scale.set(0.9, 0.62, 0.96);
  // The hex on its back, glowing, in a dark ring
  add(body, cyl(0.2, 0.22, 0.05, 6), DARK(), 0, 0.25, 0.02);
  const hexMat = new THREE.MeshBasicMaterial({ color: '#9ff4ff' });
  add(body, cyl(0.15, 0.15, 0.06, 6), hexMat, 0, 0.26, 0.02);
  // The eye: a dark lens with a magenta pupil
  add(body, sph(0.12, 14, 10), std('#0a1418', { roughness: 0.1, metalness: 0.6 }), 0, 0.06, -0.48);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff3b9a' });
  add(body, sph(0.055, 10, 8), eyeMat, 0, 0.07, -0.58);
  // Side fins (they flap) and a dorsal fin
  const fins: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const f = group(body, s * 0.3, -0.04, -0.05);
    const fin = add(f, geo('collectorFin', () => {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.lineTo(0.34, -0.06);
      sh.lineTo(0.3, 0.14);
      sh.lineTo(0, 0.22);
      return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
    }), shell.mat);
    fin.scale.x = s;
    fins.push(f);
  }
  shell.mat.side = THREE.DoubleSide;
  add(body, rbox(0.03, 0.18, 0.3, 0.01), shell.mat, 0, 0.3, 0.28).rotation.x = -0.4;
  // The tail: a shroud with a prop spinning in it
  const tail = group(body, 0, 0, 0.66);
  add(tail, geo('collectorShroud', () => new THREE.TorusGeometry(0.15, 0.03, 6, 18)), STEEL());
  const prop = group(tail);
  for (let k = 0; k < 3; k++) add(prop, box(0.25, 0.02, 0.05), std('#c8ccd2', { metalness: 0.7 })).rotation.z = (k / 3) * Math.PI;
  add(tail, cyl(0.04, 0.06, 0.12, 8).clone().rotateX(Math.PI / 2), DARK(), 0, 0, -0.06);
  // The claw under its chin: two jaws on a wrist
  const claw = group(root, 0, -0.24, -0.34);
  add(claw, cyl(0.05, 0.05, 0.12, 8), DARK());
  const jaws: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const j = group(claw, s * 0.05, -0.05, 0);
    add(j, box(0.035, 0.2, 0.05), STEEL(), 0, -0.1, 0);
    add(j, box(0.08, 0.035, 0.05), STEEL(), -s * 0.03, -0.2, 0);
    jaws.push(j);
  }
  const ck = clock();
  let spin = 0;
  return {
    root,
    flashMats: [shell, belly],
    animate(e, time, i) {
      const dt = ck(time);
      root.rotation.y = e.yaw;
      body.rotation.z = Math.sin(time * 6 + i) * 0.15; // swimming
      body.position.y = Math.sin(time * 3 + i) * 0.03;
      fins.forEach((f, k) => (f.rotation.z = (k ? -1 : 1) * Math.sin(time * 9 + i) * 0.45));
      spin += dt * 30;
      prop.rotation.z = spin;
      const clench = 0.5 + Math.sin(time * 5 + i) * 0.5;
      jaws.forEach((j, k) => (j.rotation.z = (k ? -1 : 1) * (0.15 + clench * 0.35)));
      hexMat.color.set(blink(time, 1.6, 0.8, i) ? '#9ff4ff' : '#5fd0e8');
    },
  };
}

// --- seeker mine ---------------------------------------------------------------------------------------

/** A seeker mine: a dark ball with seams and studded spikes, a light on top and a ring of lights round it that chase faster as the fuse runs. */
export function mineModel(): EnemyModel {
  const shell = flashable('#2a2a30', { metalness: 0.7, roughness: 0.3 });
  const root = new THREE.Group();
  const body = group(root);
  add(body, sph(0.34, 18, 14), shell.mat);
  const band = add(body, geo('mineBand', () => new THREE.TorusGeometry(0.345, 0.035, 6, 28)), std('#ffb020', { metalness: 0.4, roughness: 0.4 }));
  band.rotation.x = Math.PI / 2;
  // Spikes on the icosahedron's corners: a stud and a cone with a bright tip
  const ico = new THREE.IcosahedronGeometry(1, 0).getAttribute('position');
  const seen = new Set<string>();
  const stud = cyl(0.05, 0.06, 0.06, 8), spike = geo('mineSpike', () => new THREE.ConeGeometry(0.045, 0.2, 6));
  for (let k = 0; k < ico.count; k++) {
    const v = new THREE.Vector3(ico.getX(k), ico.getY(k), ico.getZ(k)).normalize();
    const key = v.toArray().map((n) => n.toFixed(2)).join();
    if (seen.has(key) || v.y > 0.9) continue;
    seen.add(key);
    const g = group(body);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
    add(g, stud, DARK(), 0, 0.35, 0);
    add(g, spike, STEEL(), 0, 0.47, 0);
  }
  // The light on top, in a little cage
  const topMat = new THREE.MeshBasicMaterial({ color: '#ff2020' });
  add(body, cyl(0.09, 0.1, 0.06, 10), DARK(), 0, 0.35, 0);
  add(body, sph(0.07, 10, 8), topMat, 0, 0.4, 0);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    add(body, box(0.015, 0.1, 0.015), STEEL(), Math.cos(a) * 0.08, 0.42, Math.sin(a) * 0.08);
  }
  // A ring of small lights round the band
  const ring: THREE.MeshBasicMaterial[] = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const m = new THREE.MeshBasicMaterial({ color: '#400000' });
    add(body, sph(0.025, 6, 5), m, Math.cos(a) * 0.37, 0, Math.sin(a) * 0.37);
    ring.push(m);
  }
  // A small thruster glow underneath
  const jet = new THREE.MeshBasicMaterial({ color: '#ff9040', transparent: true, opacity: 0.6 });
  add(root, cyl(0.06, 0.02, 0.14, 8), jet, 0, -0.44, 0);
  return {
    root,
    flashMats: [shell],
    animate(e, time, i) {
      body.rotation.y = time * 1.5 + i;
      body.rotation.x = Math.sin(time * 0.7 + i) * 0.3;
      const fuse = e.telegraph > 0;
      topMat.color.set(Math.floor(time * (fuse ? 24 : 3)) % 2 ? '#ff2020' : '#400000');
      const lit = Math.floor(time * (fuse ? 40 : e.aware ? 10 : 3)) % ring.length;
      ring.forEach((m, k) => m.color.set(k === lit || (fuse && k === (lit + 4) % ring.length) ? '#ff3030' : '#400000'));
      body.scale.setScalar(fuse ? 1 + Math.sin(time * 40) * 0.08 : 1);
      jet.opacity = e.aware ? 0.5 + Math.sin(time * 30 + i) * 0.3 : 0.2;
    },
  };
}

// --- spotter -------------------------------------------------------------------------------------------

const UP = new THREE.Vector3(0, 1, 0);
const tmpV = new THREE.Vector3();

/**
 * RAY's spotter (Mission 4): a lattice mast up from the street (three rods, scaled to reach it) on a
 * footing, a sandstone-and-brass head with one lens in a hood and iris blades round it, fins, a little
 * dish; and its beam: pale while it sweeps, red and thickening as it locks on.
 */
export function spotterModel(): EnemyModel {
  const shell = flashable('#d8c8a8', { metalness: 0.3, roughness: 0.5 });
  const brass = std('#b08a3a', { metalness: 0.9, roughness: 0.3 });
  const root = new THREE.Group();
  const mast = group(root); // a unit tall, from the lens down (scaled to the street)
  const rod = geo('spotterRod', () => new THREE.CylinderGeometry(0.025, 0.035, 1, 5).translate(0, -0.5, 0));
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    add(mast, rod, brass, Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1);
  }
  add(mast, geo('spotterCore', () => new THREE.CylinderGeometry(0.03, 0.03, 1, 5).translate(0, -0.5, 0)), DARK());
  const footing = group(root);
  add(footing, cyl(0.24, 0.3, 0.12, 10), std('#8a7a60', { roughness: 0.8 }), 0, 0.06, 0);
  add(footing, cyl(0.14, 0.16, 0.2, 8), brass, 0, 0.2, 0);
  const collar = add(root, cyl(0.16, 0.12, 0.14, 10), brass, 0, -0.38, 0);
  collar.castShadow = true;
  const body = group(root);
  add(body, cyl(0.34, 0.34, 0.55, 16).clone().rotateX(Math.PI / 2), shell.mat);
  for (const z of [-0.2, 0.2]) add(body, geo('spotterBand', () => new THREE.TorusGeometry(0.345, 0.025, 6, 24)), brass, 0, 0, z);
  const hood = add(body, geo('spotterHood', () => new THREE.CylinderGeometry(0.27, 0.3, 0.35, 16, 1, true).rotateX(Math.PI / 2)), brass, 0, 0, -0.42);
  hood.material = std('#b08a3a', { metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide }, 'hood');
  // Iris blades round the lens
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const b = add(body, box(0.12, 0.05, 0.02), DARK(), Math.cos(a) * 0.2, Math.sin(a) * 0.2, -0.33);
    b.rotation.z = a + 0.6;
  }
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#ffcf3a' });
  const pupil = add(body, sph(0.17, 14, 10), pupilMat, 0, 0, -0.3);
  pupil.scale.z = 0.4;
  // Fins and a small dish on its back
  add(body, rbox(0.04, 0.42, 0.36, 0.015), brass, 0, 0.36, 0.12);
  for (const s of [-1, 1]) add(body, rbox(0.3, 0.04, 0.26, 0.015), brass, s * 0.4, 0, 0.16);
  const dish = add(body, geo('spotterDish', () => new THREE.SphereGeometry(0.16, 12, 6, 0, Math.PI * 2, 0, 0.9)), std('#e8e0d0', { side: THREE.DoubleSide }, 'dish'), 0, 0.12, 0.36);
  dish.rotation.x = -Math.PI / 2 - 0.4;
  const beam = new THREE.Mesh(
    geo('spotterBeam', () => new THREE.CylinderGeometry(1, 1, 1, 8, 1, true)),
    new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  const spot = new THREE.Mesh(
    geo('spotterSpot', () => new THREE.CircleGeometry(1, 24)),
    new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  spot.rotation.x = -Math.PI / 2;
  root.add(beam, spot);
  return {
    root,
    flashMats: [shell],
    noShadow: [beam, spot],
    animate(e, time) {
      const s = e.spot;
      if (!s) return;
      const h = Math.max(0.1, e.pos.y - s.ground);
      mast.scale.y = h;
      footing.position.y = -h;
      const dx = s.gaze.x - e.pos.x, dy = s.gaze.y - e.pos.y, dz = s.gaze.z - e.pos.z;
      body.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0, 'YXZ');
      const lock = s.look === 'lock';
      const k = lock ? Math.min(1, s.lookT / 1.4) : 0;
      const strobe = Math.floor(time * (8 + k * 20)) % 2 === 1;
      pupilMat.color.set(lock ? (strobe ? '#ff4a2a' : '#ffffff') : s.look === 'cool' ? '#5a4010' : '#ffcf3a');
      pupil.scale.setScalar(lock ? 1 - k * 0.3 : 1);
      pupil.scale.z = 0.4;
      beam.visible = s.look !== 'cool';
      spot.visible = s.look === 'sweep';
      if (beam.visible) {
        tmpV.set(dx, dy, dz);
        const len = tmpV.length();
        const end = lock ? Math.max(0.1, len - 1.4) : len;
        tmpV.normalize();
        beam.position.copy(tmpV).multiplyScalar(end / 2);
        beam.quaternion.setFromUnitVectors(UP, tmpV);
        const r = lock ? 0.04 + k * 0.07 : 0.07;
        beam.scale.set(r, end, r);
        const mat = beam.material as THREE.MeshBasicMaterial;
        mat.color.set(lock ? '#ff4a2a' : '#fff2b0');
        mat.opacity = lock ? 0.35 + k * 0.4 + (strobe ? 0.15 : 0) : 0.22;
      }
      spot.position.set(dx, dy + 0.04, dz);
      spot.scale.setScalar(2);
    },
  };
}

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

// --- heavy ---------------------------------------------------------------------------------------------

/**
 * HEAVY: nearly three metres of gunmetal siege walker: thick legs with hazard-striped shins, a barrel chest
 * with an orange vent grille, shoulder armour like slabs, two huge fists on long arms, a squat head with one
 * big round eye, a hip cannon (the beam's), and on its back a caged core that glows orange (its weak point).
 * Aiming, its eye burns white-hot; lifting, its fists go up over its head; slammed, they're down on the floor
 * and the core blazes, vented (open).
 */
export function heavyModel(): EnemyModel {
  const shell = flashable('#4a4f58', { metalness: 0.6, roughness: 0.4 });
  const plate = flashable('#6a5a48', { metalness: 0.5, roughness: 0.45 });
  const root = new THREE.Group();
  const body = group(root, 0, 0, 0);
  // Legs (feet at -1.4)
  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const hip = group(body, s * 0.42, -0.35, 0);
    add(hip, rbox(0.42, 0.5, 0.46, 0.08), shell.mat, 0, -0.2, 0);
    const shin = add(hip, rbox(0.36, 0.42, 0.4, 0.06), HAZARD(), 0, -0.62, -0.02);
    shin.scale.z = 0.95;
    add(hip, rbox(0.3, 0.1, 0.12, 0.03), STEEL(), 0, -0.45, -0.24);
    add(hip, rbox(0.5, 0.16, 0.66, 0.05), RUBBER(), 0, -0.97, -0.08);
    legs.push(hip);
  }
  // Torso: a barrel chest, a vent grille, a belt with the hip cannon
  const torso = group(body, 0, 0.35, 0);
  add(torso, rbox(1.3, 1.0, 0.95, 0.18), shell.mat);
  add(torso, rbox(1.0, 0.5, 0.1, 0.04), plate.mat, 0, 0.12, -0.48);
  const ventMat = new THREE.MeshStandardMaterial({ color: '#2a1a10', emissive: '#ff6a1f', emissiveIntensity: 0.6 });
  for (let k = 0; k < 4; k++) add(torso, box(0.7, 0.05, 0.04), ventMat, 0, -0.12 - k * 0.08, -0.5);
  add(torso, box(1.15, 0.16, 0.9), DARK(), 0, -0.56, 0);
  const cannon = group(body, 0.3, -0.8, -0.55);
  add(cannon, cyl(0.12, 0.14, 0.4, 10), DARK(), 0, 0, 0).rotation.x = Math.PI / 2;
  const muzzleMat = new THREE.MeshBasicMaterial({ color: '#ff4020' });
  add(cannon, sph(0.08, 10, 8), muzzleMat, 0, 0, -0.22);
  // The core, on its back, in a cage
  const coreMat = new THREE.MeshStandardMaterial({ color: '#ffb040', emissive: '#ff7a1f', emissiveIntensity: 1.2 });
  const core = add(torso, sph(0.22, 16, 12), coreMat, 0, 0.05, 0.5);
  for (const a of [0, 1, 2, 3]) {
    const bar = add(torso, box(0.04, 0.5, 0.04), STEEL(), Math.cos((a * Math.PI) / 2) * 0.22, 0.05, 0.56);
    bar.rotation.z = (a * Math.PI) / 4;
  }
  add(torso, geo('heavyCoreRim', () => new THREE.TorusGeometry(0.28, 0.05, 8, 24)), STEEL(), 0, 0.05, 0.5);
  // Shoulders: armour slabs, with exhaust stacks
  for (const s of [-1, 1]) {
    add(torso, rbox(0.5, 0.34, 0.8, 0.08), plate.mat, s * 0.82, 0.42, 0);
    add(torso, cyl(0.07, 0.08, 0.36, 8), DARK(), s * 0.55, 0.72, 0.3);
  }
  // The head: squat, one big round eye
  const head = group(torso, 0, 0.66, -0.1);
  add(head, rbox(0.56, 0.36, 0.5, 0.1), shell.mat);
  add(head, cyl(0.17, 0.17, 0.08, 18), RUBBER(), 0, 0, -0.26).rotation.x = Math.PI / 2;
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff5a1f' });
  const eye = add(head, sph(0.12, 14, 10), eyeMat, 0, 0, -0.27);
  eye.scale.z = 0.4;
  // Arms and fists
  const arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const sh = group(torso, s * 0.88, 0.3, -0.05);
    add(sh, rbox(0.3, 0.6, 0.3, 0.08), shell.mat, 0, -0.3, 0);
    const fore = group(sh, 0, -0.62, 0);
    add(fore, rbox(0.34, 0.5, 0.34, 0.08), plate.mat, 0, -0.22, 0);
    add(fore, rbox(0.46, 0.4, 0.46, 0.1), DARK(), 0, -0.6, 0);
    bolts(fore, [[-0.14, -0.5], [0.14, -0.5], [-0.14, -0.7], [0.14, -0.7]], -0.235, 0.03);
    arms.push(sh);
  }
  const ck = clock();
  let walkPh = 0;
  let lift = 0;
  let vent = 0;
  return {
    root,
    flashMats: [shell, plate],
    animate(e, time, i) {
      const dt = ck(time);
      root.rotation.y = e.yaw;
      const st = e.state ?? 'idle';
      const moving = Math.hypot(e.vel.x, e.vel.z) > 0.1;
      walkPh += dt * (moving ? 4 : 0);
      legs.forEach((l, k) => (l.rotation.x = Math.sin(walkPh + k * Math.PI) * (moving ? 0.35 : 0)));
      body.position.y = moving ? Math.abs(Math.sin(walkPh)) * 0.06 : 0;
      // Fists: up over its head lifting; down on the floor in the slam (open)
      const wantLift = st === 'lift' ? 1 : st === 'open' ? -1 : 0;
      lift += (wantLift - lift) * Math.min(1, dt * (st === 'open' ? 25 : 5));
      for (const [k, a] of arms.entries()) {
        a.rotation.x = lift > 0 ? -lift * 2.6 : -lift * 0.6;
        a.rotation.z = (k ? -1 : 1) * (lift > 0 ? lift * 0.25 : 0.08);
        if (!lift && moving) a.rotation.x = Math.sin(walkPh + k * Math.PI) * 0.25;
      }
      torso.rotation.x = st === 'open' ? 0.35 : st === 'lift' ? -0.15 * lift : 0;
      // Turned at the beam as it sweeps (the cannon's on its hip)
      cannon.rotation.y = e.beamYaw !== undefined ? e.beamYaw - e.yaw : 0;
      // Its eye: dull orange; aiming, it burns up to white-hot
      const aim = st === 'aim' ? Math.min(1, 1 - e.timer / 1.0) : st === 'sweep' ? 1 : 0;
      eyeMat.color.set('#ff5a1f').lerp(WHITE_HOT, aim);
      eye.scale.setScalar(1 + aim * 0.35);
      eye.scale.z = 0.4;
      muzzleMat.color.set(st === 'sweep' ? '#ffffff' : st === 'aim' ? (blink(time, 0.1, 0.05) ? '#ffffff' : '#ff4020') : '#ff4020');
      // The core glows; vented (open after a slam), it blazes and the chest vents with it
      vent += ((st === 'open' ? 1 : 0) - vent) * Math.min(1, dt * 8);
      coreMat.emissiveIntensity = 1 + Math.sin(time * 3 + i) * 0.25 + vent * (2.5 + Math.sin(time * 18) * 0.8);
      core.scale.setScalar(1 + vent * 0.3);
      ventMat.emissiveIntensity = 0.6 + vent * 2.5;
    },
  };
}
const WHITE_HOT = new THREE.Color('#ffffff');

/**
 * A wall machine's eye (round 173): set in an armoured socket in the wall, behind two blast shutters. Opening, the
 * shutters part and it glows up, flickering; open, they're wide and it's white-hot, its pupil on you; shut, a dull
 * red slit between the shutters. Faces local -z (yaw turns it to the field).
 */
export function eyeModel(): EnemyModel {
  const shell = flashable('#3c4048', { metalness: 0.65, roughness: 0.38 });
  const root = new THREE.Group();
  const socket = add(root, geo('eyeRing', () => new THREE.TorusGeometry(1.2, 0.26, 10, 28)), shell.mat, 0, 0, -0.1);
  socket.castShadow = true;
  add(root, geo('eyeBack', () => new THREE.CylinderGeometry(1.25, 1.25, 0.6, 24).rotateX(Math.PI / 2)), DARK(), 0, 0, 0.2);
  // Bolts round the socket
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    add(root, geo('eyeBolt', () => new THREE.CylinderGeometry(0.09, 0.09, 0.12, 6).rotateX(Math.PI / 2)), STEEL(), Math.cos(a) * 1.2, Math.sin(a) * 1.2, -0.38);
  }
  const irisMat = new THREE.MeshStandardMaterial({ color: '#ff5a1f', emissive: '#ff3a10', emissiveIntensity: 0.4, roughness: 0.3 });
  const iris = add(root, sph(0.82, 20, 14), irisMat, 0, 0, 0);
  const pupil = add(root, sph(0.3, 12, 8), new THREE.MeshBasicMaterial({ color: '#1a0500' }), 0, 0, -0.62);
  pupil.scale.z = 0.4;
  const haloMat = new THREE.MeshBasicMaterial({ color: '#ff7a30', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const halo = add(root, geo('eyeHalo', () => new THREE.RingGeometry(0.85, 1.6, 32)), haloMat, 0, 0, -0.45);
  halo.rotation.y = Math.PI;
  // The shutters: hazard-striped plates over its face
  const lids: THREE.Mesh[] = [];
  for (const s of [1, -1]) {
    const lid = add(root, rbox(2.3, 1.12, 0.3, 0.06), HAZARD(), 0, s * 0.56, -0.92);
    add(lid, box(2.1, 0.08, 0.05), STEEL(), 0, -s * 0.5, -0.17);
    lid.castShadow = true;
    lids.push(lid);
  }
  const local = new THREE.Vector3();
  let open = 0, last = 0;
  return {
    root,
    flashMats: [shell],
    noShadow: [halo],
    animate(e, time, i, eye) {
      const dt = Math.min(0.1, Math.max(0, time - last));
      last = time;
      root.rotation.y = e.yaw;
      const st = e.state;
      const want = st === 'sweep' ? 1 : st === 'aim' ? 0.75 : 0;
      open += (want - open) * Math.min(1, dt * (want > open ? 9 : 14));
      lids[0].position.y = 0.56 + open * 1.05;
      lids[1].position.y = -0.56 - open * 1.05;
      // Hot: a flicker opening, white open, a dull ember shut
      const hot = st === 'sweep' ? 1 : st === 'aim' ? (blink(time, 0.12, 0.06) ? 0.8 : 0.35) : 0.1;
      irisMat.emissive.set('#ff3a10').lerp(WHITE_HOT, st === 'sweep' ? 0.55 : 0);
      irisMat.emissiveIntensity = 0.4 + hot * 2.6 + (st === 'sweep' ? Math.sin(time * 30 + i) * 0.3 : 0);
      haloMat.opacity = hot * 0.6 * open;
      iris.scale.setScalar(1 + (st === 'sweep' ? Math.sin(time * 14) * 0.03 : 0));
      // The pupil on you (the camera), as far as its socket lets it
      local.copy(eye);
      root.worldToLocal(local);
      local.normalize();
      pupil.position.set(local.x * 0.45, local.y * 0.45, -0.62);
      pupil.visible = open > 0.3;
    },
  };
}

export const MODELS: Partial<Record<Enemy['kind'], (e: Enemy) => EnemyModel>> = {
  heavy: heavyModel,
  eye: eyeModel,
  hollow: hollowModel,
  drone: droneModel,
  hopper: hopperModel,
  sentry: sentryModel,
  rammer: rammerModel,
  warden: wardenModel,
  bomber: bomberModel,
  splitter: splitterModel,
  burrower: burrowerModel,
  collector: collectorModel,
  mine: mineModel,
  spotter: spotterModel,
};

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
  sync(bombs: readonly { pos: { x: number; y: number; z: number }; vel: { y: number } }[], time: number, floor: (x: number, y: number, z: number) => number | null): void {
    this.pool.forEach((g, k) => {
      const b = bombs[k];
      g.visible = !!b;
      this.marks[k].visible = false;
      if (!b) return;
      g.position.set(b.pos.x, b.pos.y, b.pos.z);
      g.rotation.y = time * 3;
      this.lights[k].color.set(Math.floor(time * 12) % 2 ? '#ff3030' : '#401010');
      const y = floor(b.pos.x, b.pos.y, b.pos.z);
      if (y !== null) {
        const m = this.marks[k];
        m.visible = true;
        m.position.set(b.pos.x, y + 0.03, b.pos.z);
        const close = Math.max(0, Math.min(1, 1 - (b.pos.y - y) / 8));
        m.scale.setScalar(2.6 * (1.1 - close * 0.3) / 0.9);
      }
    });
  }
}
