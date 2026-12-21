// RAY, drawn: a tall solar sniper on three long jointed legs, in sandstone and brass. Its hull is an
// observatory drum with a dome on top, coolant rings round it that glow hotter as it fires, and on its back a
// great silvered dish (a sun collector) that blazes when it drinks the sun. A telescopic neck; for a head, a
// long telescope: a ribbed tube, a flared hood, a lens behind an iris of brass blades (shut, shots glance
// off; open, it's aiming or venting: hit it), and round the hood a corona of twelve mirror petals, folded
// forward like a bud while it hunts, fanned out like a sunflower when it aims or drinks the sun. Rangefinder
// arms, antennae, vents on its sides that open and steam after a shot. Blinded by its own shot, its lens is
// cracked and smoking and its head hangs; burned by the sun at its feet, its legs glow. Its legs find their
// footing as it braces to aim, draws itself up at half health, tucks in for a leap, and buckle when it's beaten.
// Its gaze is a beam you can see: a pale shaft from the lens to where it's looking (and a spot of light
// where it lands) that turns red as it locks on (a reticle closing on you), and stops dead, flashing
// white, when it commits. Behind a mirror, the beam stops on the mirror. Its shot is a flash of white along
// the line. Its flares: glowing canisters lobbed in an arc, a ring where each will land. Also the Ray Line
// (your grapple: a yellow line from your hand to the anchor) and the anchors themselves (spinning rings of light).
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import type { LinePull } from '../game/line';
import { RAY, hopTime, rayOpen } from '../game/ray';

const GOLD = '#ffcf3a';
const UP = new THREE.Vector3(0, 1, 0);
const BLADES = 7;
const PETALS = 12;
const PUFFS = 10;
const FLARES = 3;
/** Its legs: thigh and shin, and how far out from the middle its feet stand. */
const THIGH = 1.0;
const SHIN = 1.65;

/** A unit cylinder along Y, to stretch between two points. */
function shaft(colour: string, opacity: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
  );
  m.visible = false;
  return m;
}

function stretch(m: THREE.Mesh, a: Vec3, b: Vec3, r: number): void {
  const d = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z);
  const len = d.length();
  if (len < 1e-4) {
    m.visible = false;
    return;
  }
  m.visible = true;
  m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  m.scale.set(r, len, r);
}

function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  parent.add(mesh);
  return mesh;
}

/** A segment of leg: a mesh along +Y from 0 to 1, stretched from one joint to the next. */
function place(o: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3): void {
  const d = b.clone().sub(a);
  o.position.copy(a);
  o.quaternion.setFromUnitVectors(UP, d.clone().normalize());
  o.scale.set(1, d.length(), 1);
}

interface Leg {
  /** Its direction out from the middle. */
  out: THREE.Vector3;
  thigh: THREE.Group;
  shin: THREE.Group;
  knee: THREE.Mesh;
  foot: THREE.Group;
}

/** A soft round glow, for puffs of steam and the lens's blast. */
function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** The reticle: a ring with four ticks pointing in. */
function reticleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(64, 64, 50, 0, Math.PI * 2);
  g.stroke();
  g.lineWidth = 8;
  for (const [x0, y0, x1, y1] of [[64, 4, 64, 34], [64, 94, 64, 124], [4, 64, 34, 64], [94, 64, 124, 64]]) {
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  }
  return new THREE.CanvasTexture(c);
}

/** Cracks across its lens (its own shot, come back). */
function crackTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.lineCap = 'round';
  const crack = (x: number, y: number, a: number, len: number, w: number, depth: number): void => {
    if (depth > 3 || len < 6) return;
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x2, y2);
    g.stroke();
    crack(x2, y2, a + 0.5, len * 0.6, w * 0.7, depth + 1);
    crack(x2, y2, a - 0.45, len * 0.55, w * 0.7, depth + 1);
  };
  for (let i = 0; i < 7; i++) crack(70, 58, (i / 7) * Math.PI * 2 + 0.3, 30, 3, 0);
  g.lineWidth = 2;
  g.beginPath();
  g.arc(70, 58, 12, 0, Math.PI * 2);
  g.stroke();
  return new THREE.CanvasTexture(c);
}

/** The Ray Line's cord: how thick it's drawn taut (m), how much thicker it shoots out, how fast (s) it settles,
 *  and how much it thrums while it pulls. */
export const LINE_CORD = { width: 0.035, shot: 0.05, settle: 0.15, thrum: 0.006 };
/** The cord's radius `since` s after it fired (thrumming, at `time`, while it pulls). */
export function cordWidth(since: number, pulling: boolean, time: number): number {
  return LINE_CORD.width + LINE_CORD.shot * Math.max(0, 1 - since / LINE_CORD.settle) + (pulling ? LINE_CORD.thrum * Math.sin(time * 60) : 0);
}

export class RayMesh {
  private readonly root = new THREE.Group();
  private readonly hull = new THREE.Group();
  private readonly neck: THREE.Mesh;
  private readonly neckIn: THREE.Mesh;
  private readonly head = new THREE.Group();
  private readonly lensMat = new THREE.MeshStandardMaterial({ color: '#3a2a10', emissive: GOLD, emissiveIntensity: 0.3, metalness: 0.2, roughness: 0.05 });
  private readonly coilMat = new THREE.MeshStandardMaterial({ color: '#4a3010', emissive: '#ff8a3a', emissiveIntensity: 0.3, roughness: 0.4 });
  private readonly sandMat = new THREE.MeshStandardMaterial({ color: '#d8c8a8', metalness: 0.25, roughness: 0.5 });
  private readonly brassMat = new THREE.MeshStandardMaterial({ color: '#b08a3a', metalness: 0.85, roughness: 0.3 });
  private readonly lens: THREE.Mesh;
  private readonly blades: THREE.Group[] = [];
  /** The corona: mirror petals round the hood, each on a hinge. */
  private readonly petals: THREE.Group[] = [];
  private readonly petalMat = new THREE.MeshStandardMaterial({ color: '#e8f0f8', metalness: 1, roughness: 0.06, emissive: GOLD, emissiveIntensity: 0, side: THREE.DoubleSide });
  private readonly dishMat = new THREE.MeshStandardMaterial({ color: '#e8eef4', metalness: 1, roughness: 0.08, emissive: GOLD, emissiveIntensity: 0, side: THREE.DoubleSide });
  private readonly crack: THREE.Mesh;
  private readonly crackMat: THREE.MeshBasicMaterial;
  private readonly legGlow = new THREE.MeshStandardMaterial({ color: '#b08a3a', metalness: 0.85, roughness: 0.3, emissive: '#ff4a10', emissiveIntensity: 0 });
  private corona = 0;
  private sunGlow = 0;
  private smokeT = 0;
  private readonly vents: THREE.Group[] = [];
  private readonly legs: Leg[] = [];
  private readonly beam = shaft('#fff2b0', 0.22);
  private readonly spot: THREE.Mesh;
  private readonly flash = shaft('#ffffff', 0.95);
  private readonly cord = shaft(GOLD, 0.9);
  private readonly light = new THREE.PointLight(GOLD, 4, 10);
  private readonly reticle: THREE.Mesh;
  private readonly reticleMat: THREE.MeshBasicMaterial;
  private readonly puffs: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; vel: THREE.Vector3; life: number }[] = [];
  private readonly blast: THREE.Mesh;
  private readonly blastMat: THREE.MeshBasicMaterial;
  private readonly flareCans: THREE.Mesh[] = [];
  private readonly flareMarks: THREE.Mesh[] = [];
  private readonly flareMarkMat = new THREE.MeshBasicMaterial({ color: '#ff8a3a', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly muzzle: THREE.Mesh;
  private readonly muzzleMat: THREE.MeshBasicMaterial;
  private flashT = 99;
  private commitT = 99;
  private pulseT = 99;
  private puffT = 0;
  private flashing = false;
  private snipeFrom: Vec3 | null = null;
  private snipeTo: Vec3 | null = null;
  private lineTo: Vec3 | null = null;
  private lineT = 0;
  /** Its stance, eased: hull height, how far out its feet are, and its iris (0 shut, 1 open). */
  private hullY = 1.4;
  private reach = 1.7;
  private iris = 0;
  private vent = 0;
  private heat = 0;
  private readonly lensWorld = new THREE.Vector3();

  /** `lit`: RAY's in this level (its light goes in the scene; elsewhere there's no light at all). */
  constructor(scene: THREE.Object3D, lit = false) {
    const sand = this.sandMat, brass = this.brassMat;
    const dark = new THREE.MeshStandardMaterial({ color: '#3a3026', metalness: 0.5, roughness: 0.6 });
    const glow = new THREE.MeshBasicMaterial({ color: GOLD });

    // The hull: an observatory drum, brass-banded, coolant rings round it, a dome on top with a slit
    const drum = part(this.hull, new THREE.CylinderGeometry(0.44, 0.36, 0.55, 8), sand, 0, 0.1, 0);
    drum.rotation.y = Math.PI / 8;
    for (const [y, r] of [[0.38, 0.46], [-0.18, 0.38]] as const) part(this.hull, new THREE.CylinderGeometry(r, r, 0.06, 8), brass, 0, y, 0).rotation.y = Math.PI / 8;
    const dome = part(this.hull, new THREE.SphereGeometry(0.42, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), sand, 0, 0.4, 0);
    dome.scale.y = 0.55;
    part(this.hull, new THREE.BoxGeometry(0.1, 0.24, 0.62), dark, 0, 0.5, 0.05, false); // the slit the neck rises out of
    part(this.hull, new THREE.CylinderGeometry(0.26, 0.2, 0.18, 12), dark, 0, -0.27, 0); // where the legs meet
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      part(this.hull, new THREE.SphereGeometry(0.03, 6, 4), brass, Math.sin(a) * 0.42, 0.3, Math.cos(a) * 0.42, false);
    }
    for (const y of [-0.02, 0.1, 0.22]) part(this.hull, new THREE.TorusGeometry(0.43 - y * 0.15, 0.022, 6, 24), this.coilMat, 0, y, 0, false).rotation.x = Math.PI / 2;
    // The dish on its back: a silvered sun collector, a collector rod at its focus
    const dishPts: THREE.Vector2[] = [];
    for (let k = 0; k <= 10; k++) {
      const x = 0.05 + (k / 10) * 0.7;
      dishPts.push(new THREE.Vector2(x, x * x * 0.55));
    }
    const dish = new THREE.Group();
    dish.position.set(0, 0.55, 0.42);
    dish.rotation.x = -0.75; // tipped back, up at the sky
    part(dish, new THREE.LatheGeometry(dishPts, 24), this.dishMat);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const rib = part(dish, new THREE.BoxGeometry(0.025, 0.02, 0.7), brass, Math.sin(a) * 0.4, 0.1, Math.cos(a) * 0.4, false);
      rib.rotation.y = a;
      rib.rotation.x = -0.3;
      rib.position.set(Math.sin(a) * 0.38, 0.1, Math.cos(a) * 0.38);
    }
    part(dish, new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6), brass, 0, 0.2, 0, false);
    part(dish, new THREE.SphereGeometry(0.06, 10, 8), glow, 0, 0.42, 0, false);
    part(dish, new THREE.CylinderGeometry(0.08, 0.1, 0.12, 10), dark, 0, 0, 0);
    this.hull.add(dish);
    // The telescopic neck: an outer sleeve on the hull, an inner one sliding up out of it
    this.neck = part(this.hull, new THREE.CylinderGeometry(0.13, 0.15, 1, 10), brass);
    this.neckIn = part(this.hull, new THREE.CylinderGeometry(0.09, 0.09, 1, 10), sand);
    this.root.add(this.hull);

    // Three long legs, one behind and two in front: a hydraulic ram along each thigh, a gold ring at each knee
    for (const a of [Math.PI, Math.PI / 3, -Math.PI / 3]) {
      const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
      const thigh = new THREE.Group();
      part(thigh, new THREE.CylinderGeometry(0.07, 0.1, 1, 8).translate(0, 0.5, 0), sand);
      part(thigh, new THREE.CylinderGeometry(0.035, 0.035, 0.75, 6).translate(0, 0.45, 0), this.legGlow, 0.1, 0, 0);
      part(thigh, new THREE.CylinderGeometry(0.05, 0.05, 0.3, 6).translate(0, 0.2, 0), dark, 0.1, 0, 0, false);
      const shin = new THREE.Group();
      part(shin, new THREE.CylinderGeometry(0.075, 0.04, 1, 8).translate(0, 0.5, 0), this.legGlow);
      part(shin, new THREE.CylinderGeometry(0.1, 0.085, 0.42, 8).translate(0, 0.22, 0), sand); // an armour sleeve near the knee
      part(shin, new THREE.BoxGeometry(0.04, 0.3, 0.16).translate(0, 0.6, 0), brass, 0, 0, 0.07, false); // a fin down the front
      const knee = part(this.root, new THREE.SphereGeometry(0.11, 10, 8), dark);
      part(knee, new THREE.TorusGeometry(0.13, 0.025, 6, 16), glow, 0, 0, 0, false).rotation.x = Math.PI / 2;
      const foot = new THREE.Group();
      const claw = part(foot, new THREE.ConeGeometry(0.09, 0.28, 6), dark, 0, 0.1, 0);
      claw.rotation.x = Math.PI;
      for (let k = 0; k < 3; k++) {
        const toe = part(foot, new THREE.ConeGeometry(0.035, 0.26, 4), this.legGlow, 0, 0.03, 0);
        const ta = (k / 3) * Math.PI * 2;
        toe.rotation.set(Math.PI / 2 + 0.35, ta, 0, 'YXZ');
        toe.position.set(Math.sin(ta) * 0.08, 0.02, Math.cos(ta) * 0.08);
      }
      part(this.root, new THREE.SphereGeometry(0.09, 8, 6), brass).name = 'hip';
      this.root.add(thigh, shin, foot);
      this.legs.push({ out, thigh, shin, knee, foot });
    }

    // The head: the telescope, looking along -Z
    const tube = part(this.head, new THREE.CylinderGeometry(0.3, 0.33, 1.0, 16, 1, true), sand, 0, 0, -0.05);
    tube.rotation.x = Math.PI / 2;
    const back = part(this.head, new THREE.CylinderGeometry(0.33, 0.24, 0.25, 16), sand, 0, 0, 0.55);
    back.rotation.x = Math.PI / 2;
    const eyepiece = part(this.head, new THREE.CylinderGeometry(0.08, 0.1, 0.22, 10), dark, 0, 0.05, 0.75);
    eyepiece.rotation.x = Math.PI / 2;
    for (const z of [-0.35, 0.05, 0.4]) {
      const ring = part(this.head, new THREE.TorusGeometry(0.33, 0.035, 8, 24), brass, 0, 0, z);
      ring.scale.z = 1;
    }
    const hood = part(this.head, new THREE.CylinderGeometry(0.4, 0.31, 0.3, 16, 1, true), brass, 0, 0, -0.68);
    hood.rotation.x = Math.PI / 2;
    (hood.material as THREE.Material).side = THREE.DoubleSide;
    this.lens = part(this.head, new THREE.SphereGeometry(0.29, 18, 12), this.lensMat, 0, 0, -0.5);
    this.lens.scale.z = 0.35;
    // The iris: brass blades over the lens, sliding out to open
    const bladeMat = new THREE.MeshStandardMaterial({ color: '#4a3a22', metalness: 0.6, roughness: 0.55, side: THREE.DoubleSide });
    const bladeGeo = new THREE.CircleGeometry(0.3, 6, 0, ((Math.PI * 2) / BLADES) * 1.5);
    for (let i = 0; i < BLADES; i++) {
      const pivot = new THREE.Group();
      pivot.position.z = -0.635;
      pivot.rotation.z = (i / BLADES) * Math.PI * 2;
      const blade = part(pivot, bladeGeo, bladeMat, 0, 0, i * 0.002, false);
      blade.rotation.y = Math.PI; // facing out (-Z)
      this.head.add(pivot);
      this.blades.push(pivot);
    }
    // The corona: mirror petals round the hood, on hinges (folded forward like a bud; fanned out to aim)
    const petalGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.07, 0, 0, 0.07, 0, 0, 0.13, 0.42, 0, -0.07, 0, 0, 0.13, 0.42, 0, -0.13, 0.42, 0], 3));
    petalGeo.computeVertexNormals();
    for (let i = 0; i < PETALS; i++) {
      const hinge = new THREE.Group();
      hinge.position.z = -0.78;
      hinge.rotation.z = (i / PETALS) * Math.PI * 2;
      const leaf = new THREE.Group();
      leaf.position.y = 0.4;
      part(leaf, petalGeo, this.petalMat, 0, 0, 0, false);
      part(leaf, new THREE.BoxGeometry(0.02, 0.42, 0.02).translate(0, 0.21, -0.01), brass, 0, 0, 0, false); // its spine
      hinge.add(leaf);
      this.head.add(hinge);
      this.petals.push(leaf);
    }
    // Cracks across the lens (shown when its own shot comes back)
    this.crackMat = new THREE.MeshBasicMaterial({ map: crackTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    this.crack = part(this.head, new THREE.CircleGeometry(0.3, 24), this.crackMat, 0, 0, -0.64, false);
    this.crack.rotation.y = Math.PI;
    this.crack.visible = false;
    // Rangefinder arms either side, each with a small glowing eye
    for (const s of [-1, 1]) {
      const arm = part(this.head, new THREE.BoxGeometry(0.4, 0.06, 0.12), brass, s * 0.42, 0.12, -0.1);
      arm.rotation.z = s * 0.15;
      const pod = part(this.head, new THREE.CylinderGeometry(0.07, 0.07, 0.24, 10), dark, s * 0.62, 0.15, -0.15);
      pod.rotation.x = Math.PI / 2;
      part(this.head, new THREE.CircleGeometry(0.05, 10), glow, s * 0.62, 0.15, -0.271, false).rotation.y = Math.PI;
    }
    // Vents on its sides: flaps that swing open to let the heat out
    for (const s of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(s * 0.31, 0.1, 0.15);
      part(hinge, new THREE.BoxGeometry(0.03, 0.16, 0.36), brass, s * 0.015, 0.08, 0);
      part(this.head, new THREE.BoxGeometry(0.02, 0.14, 0.3), this.coilMat, s * 0.305, 0.05, 0.15, false); // the hot grille under it
      this.head.add(hinge);
      this.vents.push(hinge);
    }
    // A crest of antennae
    for (const [x, h] of [[-0.08, 0.45], [0.08, 0.3]] as const) {
      part(this.head, new THREE.CylinderGeometry(0.012, 0.012, h, 4), dark, x, 0.3 + h / 2, 0.3, false);
      part(this.head, new THREE.SphereGeometry(0.03, 6, 4), glow, x, 0.3 + h, 0.3, false);
    }
    this.root.add(this.head);
    if (lit) scene.add(this.light);
    this.root.visible = false;

    this.spot = new THREE.Mesh(
      new THREE.CircleGeometry(1, 24),
      new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.spot.rotation.x = -Math.PI / 2;
    this.spot.visible = false;
    this.reticleMat = new THREE.MeshBasicMaterial({ map: reticleTexture(), color: '#ff4a2a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false });
    this.reticle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.reticleMat);
    this.reticle.visible = false;
    this.reticle.renderOrder = 5;
    const glowTex = glowTexture();
    for (let i = 0; i < PUFFS; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: glowTex, color: '#f0e8dc', transparent: true, opacity: 0, depthWrite: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      m.visible = false;
      scene.add(m);
      this.puffs.push({ m, mat, vel: new THREE.Vector3(), life: 0 });
    }
    this.blastMat = new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.blast = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), this.blastMat);
    this.blast.visible = false;
    this.muzzleMat = new THREE.MeshBasicMaterial({ map: glowTex, color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.muzzle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.muzzleMat);
    this.muzzle.visible = false;
    const canMat = new THREE.MeshBasicMaterial({ color: '#ffb060' });
    const markGeo = new THREE.RingGeometry(RAY.flareRadius - 0.1, RAY.flareRadius, 40).rotateX(-Math.PI / 2);
    for (let i = 0; i < FLARES; i++) {
      const can = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.2, 4, 8), canMat);
      can.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff8a3a', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })));
      can.visible = false;
      const mark = new THREE.Mesh(markGeo, this.flareMarkMat);
      mark.visible = false;
      scene.add(can, mark);
      this.flareCans.push(can);
      this.flareMarks.push(mark);
    }
    scene.add(this.root, this.beam, this.spot, this.flash, this.cord, this.reticle, this.blast, this.muzzle);
    this.stance(0, 0);
  }

  /** It fired: a flash along the line. */
  snipe(from: Vec3, to: Vec3): void {
    this.snipeFrom = { ...from };
    this.snipeTo = { ...to };
    this.flashT = 0;
  }

  /** It committed: the beam stops dead. */
  commit(): void {
    this.commitT = 0;
  }

  /** Its lens flared (the blast round it, or drawing itself up). */
  pulse(): void {
    this.pulseT = 0;
  }

  /** The Ray Line went out to here (null: let go). */
  line(_from: Vec3 | null, to: Vec3 | null): void {
    this.lineTo = to ? { ...to } : null;
    this.lineT = 0;
  }

  /** Puts its legs, hull and neck where its stance says: feet `drop` below the ground (in the air), tucked by `tuck`. */
  private stance(lift: number, tuck: number): void {
    const hip = this.hullY - 0.27;
    this.hull.position.y = this.hullY;
    // Neck: from the top of the hull to the head
    const top = 0.4, to = RAY.eyeHeight - this.hullY - 0.25;
    const len = Math.max(0.1, to - top);
    this.neck.scale.y = Math.min(len, 0.5);
    this.neck.position.y = top + this.neck.scale.y / 2;
    this.neckIn.scale.y = len;
    this.neckIn.position.y = top + len / 2;
    this.head.position.y = RAY.eyeHeight;
    const hips = this.root.children.filter((c) => c.name === 'hip');
    this.legs.forEach((l, i) => {
      const H = l.out.clone().multiplyScalar(0.22).setY(hip);
      const reach = this.reach * (1 - tuck * 0.5);
      const F = l.out.clone().multiplyScalar(reach).setY(-lift + tuck * (hip - 1.4));
      const d = F.clone().sub(H);
      const span = Math.min(d.length(), THIGH + SHIN - 0.01);
      const dir = d.clone().normalize();
      // The knee bends up and out, in the plane of the leg
      const cosA = (THIGH * THIGH + span * span - SHIN * SHIN) / (2 * THIGH * span);
      const a = Math.acos(Math.max(-1, Math.min(1, cosA)));
      const side = new THREE.Vector3().crossVectors(dir, UP).normalize();
      // (of the two ways it could bend, the one that keeps the knee up)
      const K1 = H.clone().add(dir.clone().applyAxisAngle(side, -a).multiplyScalar(THIGH));
      const K2 = H.clone().add(dir.clone().applyAxisAngle(side, a).multiplyScalar(THIGH));
      const K = K1.y >= K2.y ? K1 : K2;
      const Fr = H.clone().add(dir.multiplyScalar(span));
      place(l.thigh, H, K);
      place(l.shin, K, Fr);
      l.knee.position.copy(K);
      l.foot.position.copy(Fr);
      hips[i]?.position.copy(H);
    });
  }

  private puff(at: THREE.Vector3, vel: THREE.Vector3): void {
    const p = this.puffs.find((q) => q.life <= 0);
    if (!p) return;
    p.life = 1;
    p.m.position.copy(at);
    p.vel.copy(vel);
    p.m.visible = true;
  }

  sync(b: Boss | null, time: number, pull: LinePull | null, eye: Vec3, from: Vec3 | null = null, camera?: THREE.Camera): void {
    const dt = 1 / 60;
    // The Ray Line: from just under your eye (or, in third person, his knuckles) to the anchor (while it
    // pulls), or a quick flick out and back (a yank)
    this.lineT += dt;
    const to = pull?.to ?? (this.lineTo && this.lineT < 0.18 ? this.lineTo : null);
    // It goes out thick and settles to a taut cord (thrumming a little while it pulls)
    const thick = cordWidth(this.lineT, !!pull, time);
    if (to) stretch(this.cord, from ?? { x: eye.x, y: eye.y - 0.35, z: eye.z }, to, thick);
    else this.cord.visible = false;

    const r = b?.ray;
    this.flashT += dt;
    this.commitT += dt;
    this.pulseT += dt;
    if (this.snipeFrom && this.snipeTo && this.flashT < 0.25) {
      stretch(this.flash, this.snipeFrom, this.snipeTo, 0.14 * (1 - this.flashT / 0.25) + 0.02);
      this.muzzle.visible = true;
      this.muzzle.position.set(this.snipeFrom.x, this.snipeFrom.y, this.snipeFrom.z);
      this.muzzle.scale.setScalar(1.6 * (1 - this.flashT / 0.25) + 0.3);
      this.muzzleMat.opacity = 1 - this.flashT / 0.25;
      this.muzzle.quaternion.copy(camera?.quaternion ?? new THREE.Quaternion());
    } else {
      this.flash.visible = false;
      this.muzzle.visible = false;
    }
    // Steam, rising and spreading
    for (const p of this.puffs) {
      if (p.life <= 0) continue;
      p.life -= dt / 1.1;
      p.m.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(1 - dt * 1.5);
      p.vel.y += dt * 1.2;
      p.m.scale.setScalar(0.25 + (1 - p.life) * 0.7);
      p.mat.opacity = Math.max(0, p.life) * 0.5;
      if (camera) p.m.quaternion.copy(camera.quaternion);
      if (p.life <= 0) p.m.visible = false;
    }
    for (const c of this.flareCans) c.visible = false;
    for (const m of this.flareMarks) m.visible = false;
    this.reticle.visible = false;
    if (!b || !r || b.mode === 'dead') {
      this.root.visible = this.beam.visible = this.spot.visible = this.blast.visible = false;
      this.light.intensity = 0; // (kept in the scene: see the lights rule in README)
      return;
    }
    const C = RAY.cine;
    const cine = b.mode === 'intro' && r.cinematic;
    const drinking = (cine && b.t >= C.drink[0] && b.t < C.drink[1] + 0.3) || (b.mode === 'focus');
    const dazed = b.mode === 'dazed';
    this.root.visible = b.mode !== 'dying' || b.t < 1 || Math.floor(time * 12) % 2 === 0;
    this.root.position.set(b.pos.x, b.pos.y, b.pos.z);
    this.root.rotation.y = b.yaw;

    // Its stance
    const aiming = b.mode === 'idle' && (r.look === 'lock' || r.look === 'aim');
    let wantY = r.raged ? 1.6 : 1.4, wantReach = r.raged ? 1.6 : 1.7, lift = 0, tuck = 0;
    if (aiming) {
      wantY -= 0.2; // braced
      wantReach += 0.2;
    }
    if (b.mode === 'pulse') wantY = 1.0 + Math.min(1, b.t / RAY.pulseWarn) * 0.1;
    if (b.mode === 'phase') wantY = b.t < 0.8 ? 1.05 : 1.75;
    if (b.mode === 'dying') {
      wantY = Math.max(0.6, 1.4 - b.t * 0.6);
      wantReach = 2.0;
    }
    if (b.mode === 'hop') {
      const k = Math.min(1, b.t / hopTime(r));
      tuck = Math.sin(k * Math.PI);
      lift = 0;
    }
    if (b.mode === 'intro' && !cine) wantY = 1.4 + Math.sin(Math.min(1, b.t / 0.8) * Math.PI) * 0.25;
    if (drinking) wantY = (r.raged ? 1.6 : 1.4) + 0.15; // up on its toes, to the sun
    if (dazed) {
      // Staggering: low, legs splayed, swaying
      wantY = 1.05 + Math.sin(time * 5) * 0.06;
      wantReach = 2.0;
    }
    const ease = 1 - Math.exp(-dt * (b.mode === 'phase' || b.mode === 'pulse' ? 14 : 8));
    this.hullY += (wantY - this.hullY) * ease;
    this.reach += (wantReach - this.reach) * ease;
    this.stance(lift, tuck);
    this.hull.rotation.z = b.mode === 'dying' ? Math.min(0.25, b.t * 0.15) : dazed ? Math.sin(time * 3.2) * 0.12 : 0;
    this.hull.rotation.x = dazed ? Math.sin(time * 2.1) * 0.06 : 0;

    // The head tips to look where the gaze is (from its lens)
    this.root.updateMatrixWorld(true);
    const e = new THREE.Vector3(b.pos.x, b.pos.y + RAY.eyeHeight, b.pos.z);
    const flat = Math.hypot(r.gaze.x - e.x, r.gaze.z - e.z);
    let pitch = Math.atan2(r.gaze.y - e.y, flat);
    if (b.mode === 'dying') pitch = -Math.min(0.9, b.t * 0.6);
    if (dazed) pitch = -0.7 + Math.sin(time * 4) * 0.15;
    this.head.rotation.x += (pitch - this.head.rotation.x) * (b.mode === 'dying' || dazed ? 0.1 : 0.5);
    this.head.rotation.z = b.mode === 'dying' ? Math.min(0.4, b.t * 0.25) : dazed ? Math.sin(time * 6) * 0.25 : 0;
    this.head.updateMatrixWorld(true);
    this.lens.getWorldPosition(this.lensWorld);
    this.lensWorld.add(new THREE.Vector3(0, 0, -0.12).applyQuaternion(this.head.getWorldQuaternion(new THREE.Quaternion())));

    // Its iris: open while it aims and vents; its vents and coils with the heat of a shot
    const open = rayOpen(b) || (b.mode === 'dormant' && r.look !== 'sweep') || (cine && r.look !== 'sweep') || drinking;
    const flare = b.mode === 'pulse' || (b.mode === 'phase' && b.t > 0.6);
    this.iris += ((open || flare ? 1 : 0) - this.iris) * (1 - Math.exp(-dt * 14));
    this.blades.forEach((p, i) => {
      const bl = p.children[0];
      const out = this.iris * 0.2;
      bl.position.set(Math.cos(0.67) * out, Math.sin(0.67) * out, i * 0.002);
      bl.scale.setScalar(1 - this.iris * 0.55);
      p.rotation.z = (i / BLADES) * Math.PI * 2 + this.iris * 0.5;
    });
    const venting = b.mode === 'idle' && r.look === 'cool';
    this.vent += ((venting ? 1 : 0) - this.vent) * (1 - Math.exp(-dt * 10));
    this.vents.forEach((v, i) => (v.rotation.z = (i ? -1 : 1) * this.vent * 1.1));
    this.heat = venting ? Math.max(0, 1 - r.lookT / RAY.cool[0]) : aiming ? Math.min(1, r.lookT / RAY.lockTime[0]) * 0.6 : Math.max(0, this.heat - dt * 0.5);
    this.coilMat.emissive.set(this.heat > 0.5 ? '#ff3a1a' : '#ff8a3a');
    this.coilMat.emissiveIntensity = 0.3 + this.heat * 2.2;
    if (venting) {
      this.puffT -= dt;
      if (this.puffT <= 0) {
        this.puffT = 0.07;
        for (const [i, v] of this.vents.entries()) {
          const at = v.getWorldPosition(new THREE.Vector3());
          const side = new THREE.Vector3(i ? -1 : 1, 0.6, 0.2).applyQuaternion(this.head.getWorldQuaternion(new THREE.Quaternion()));
          this.puff(at, side.multiplyScalar(1.4 + Math.random()));
        }
      }
    }
    // The corona: fanned out to aim or drink the sun, folded to hunt; the dish and petals blaze with the sun
    const fan = drinking || b.mode === 'phase' || b.mode === 'pulse' ? 1 : open && !dazed ? 0.75 : dazed ? 0.35 : 0;
    this.corona += (fan - this.corona) * (1 - Math.exp(-dt * 8));
    this.petals.forEach((p, i) => {
      // Folded: tipped forward (a bud round the lens); fanned: flat out, a sun round its eye
      p.rotation.x = -1.15 + this.corona * 1.05 + (dazed ? Math.sin(time * 9 + i) * 0.12 : 0);
    });
    this.sunGlow += ((drinking ? 1 : 0) - this.sunGlow) * (1 - Math.exp(-dt * 4));
    this.petalMat.emissiveIntensity = this.sunGlow * 1.6 + (open ? 0.15 : 0);
    this.dishMat.emissiveIntensity = this.sunGlow * 2.2 + 0.05;
    // Blinded by its own shot: a cracked, smoking lens; burned by the sun: its legs glowing
    const cracked = dazed && r.blindBy === 'mirror';
    this.crack.visible = cracked;
    this.crackMat.opacity = cracked ? 0.85 : 0;
    const burnt = dazed && r.blindBy === 'sun' ? Math.max(0, 1 - b.t / r.blindTime) : 0;
    this.legGlow.emissiveIntensity = burnt * 2.5;
    if (dazed) {
      this.smokeT -= dt;
      if (this.smokeT <= 0) {
        this.smokeT = 0.09;
        const at = cracked ? this.lensWorld.clone() : this.root.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 0.2, (Math.random() - 0.5) * 2));
        this.puff(at, new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.2 + Math.random(), (Math.random() - 0.5) * 0.6));
      }
    }
    const lensGlow = flare ? 4 : drinking ? 5 : cracked ? 0.6 + Math.random() * 1.2 : open ? 2.2 + Math.sin(time * 30) * 0.4 : 0.35;
    this.lensMat.emissive.set(flare || drinking ? '#ffffff' : cracked ? '#ff8a3a' : GOLD);
    this.lensMat.emissiveIntensity = lensGlow;
    this.light.position.copy(this.lensWorld);
    this.light.intensity = !this.root.visible ? 0 : flare ? 14 : drinking ? 10 : open ? 8 : 0.8;

    // Hit flash
    const hit = b.flash > 0;
    if (hit !== this.flashing) {
      this.flashing = hit;
      for (const m of [this.sandMat, this.brassMat]) m.emissive.set(hit ? '#ffffff' : '#000000');
    }

    // The blast round it
    if (this.pulseT < 0.4) {
      this.blast.visible = true;
      this.blast.position.set(b.pos.x, b.pos.y + 1.2, b.pos.z);
      this.blast.scale.setScalar(0.5 + (this.pulseT / 0.4) * RAY.pulseRadius);
      this.blastMat.opacity = 0.6 * (1 - this.pulseT / 0.4);
    } else this.blast.visible = false;

    // Flares in the air, and where they'll burst
    r.flares.slice(0, FLARES).forEach((f, i) => {
      const k = f.t / RAY.flareTime;
      const can = this.flareCans[i];
      can.visible = true;
      can.position.set(f.from.x + (f.to.x - f.from.x) * k, f.from.y + (f.to.y - f.from.y) * k + Math.sin(k * Math.PI) * 4, f.from.z + (f.to.z - f.from.z) * k);
      can.rotation.set(time * 9, time * 5, 0);
      const m = this.flareMarks[i];
      m.visible = true;
      m.position.set(f.to.x, f.to.y + 0.05, f.to.z);
      m.scale.setScalar(Math.max(0.15, 1 - k * 0.85));
    });
    this.flareMarkMat.opacity = 0.45 + 0.4 * Math.abs(Math.sin(time * 14));

    const watching = (b.mode === 'dormant' || b.mode === 'idle' || cine) && r.look !== 'cool' && !(cine && b.t >= C.drink[0] && b.t < C.turn[0]);
    if (!watching) {
      this.beam.visible = this.spot.visible = false;
      return;
    }
    // The beam: pale while it sweeps, red as it locks on, flashing white once it's committed
    const lock = r.look === 'lock' || r.look === 'aim';
    const aim = r.look === 'aim';
    const k = lock ? Math.min(1, r.lookT / RAY.lockTime[0]) : 0;
    const mat = this.beam.material as THREE.MeshBasicMaterial;
    const strobe = Math.floor(time * 30) % 2 === 0;
    mat.color.set(aim ? (strobe ? '#ffffff' : '#ff4a2a') : lock ? '#ff4a2a' : '#fff2b0');
    mat.opacity = aim ? 0.85 : lock ? 0.35 + k * 0.4 + (Math.floor(time * (8 + k * 20)) % 2) * 0.15 : 0.22;
    const lw = this.lensWorld;
    const start = { x: lw.x, y: lw.y, z: lw.z };
    // Locked on, it stops just short of you (or it would fill your view)
    let end = r.gaze;
    if (lock && r.glassAt) end = r.glassAt; // it sees you in a mirror: the beam stops on it
    else if (lock) {
      const d = Math.hypot(r.gaze.x - start.x, r.gaze.y - start.y, r.gaze.z - start.z) || 1;
      const k2 = Math.max(0, (d - 1.6) / d);
      end = { x: start.x + (r.gaze.x - start.x) * k2, y: start.y + (r.gaze.y - start.y) * k2, z: start.z + (r.gaze.z - start.z) * k2 };
    }
    stretch(this.beam, start, end, aim ? 0.04 : lock ? 0.05 + k * 0.08 : 0.09);
    this.spot.visible = !lock;
    this.spot.position.set(r.gaze.x, r.gaze.y + 0.03, r.gaze.z);
    this.spot.scale.setScalar(RAY.spot * 0.8);
    (this.spot.material as THREE.MeshBasicMaterial).color.set('#fff2b0');
    // The reticle closing on you (in the fight)
    if (lock && (b.mode === 'idle' || cine)) {
      this.reticle.visible = true;
      this.reticle.position.set(r.gaze.x, r.gaze.y, r.gaze.z);
      this.reticle.lookAt(start.x, start.y, start.z);
      if (!aim) this.reticle.rotateZ(time * 2);
      this.reticle.scale.setScalar(aim ? 0.9 : 2.6 - k * 1.6);
      this.reticleMat.color.set(aim && strobe ? '#ffffff' : '#ff4a2a');
      this.reticleMat.opacity = aim ? 1 : 0.5 + k * 0.4;
    }
  }
}

/**
 * The Ray Line's anchors (round 175: big, to be seen from far off): two rings of light crossing, turning, a
 * glowing core in them, a soft glow round the lot, breathing; its own light.
 */
export class AnchorMeshes {
  private readonly rings: { g: THREE.Group; inner: THREE.Mesh; glow: THREE.Mesh }[] = [];
  /** The lock (round 177): a reticle closing on the hook the Ray Line's locked onto, turned to face you. */
  private readonly lock: THREE.Mesh;
  private readonly lockMat: THREE.MeshBasicMaterial;
  private locked = -1;
  private lockedAt = 0;

  constructor(scene: THREE.Object3D, anchors: readonly Vec3[]) {
    const mat = new THREE.MeshBasicMaterial({ color: GOLD });
    const thin = new THREE.MeshBasicMaterial({ color: '#fff2b0' });
    const core = new THREE.MeshStandardMaterial({ color: '#fff2b0', emissive: GOLD, emissiveIntensity: 2 });
    const glowMat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
    const outer = new THREE.TorusGeometry(0.85, 0.1, 10, 36);
    const innerGeo = new THREE.TorusGeometry(0.6, 0.06, 8, 30);
    const coreGeo = new THREE.SphereGeometry(0.26, 14, 10);
    const glowGeo = new THREE.SphereGeometry(1.25, 18, 12);
    for (const a of anchors) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(outer, mat));
      const inner = new THREE.Mesh(innerGeo, thin);
      g.add(inner);
      g.add(new THREE.Mesh(coreGeo, core));
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.renderOrder = 4;
      g.add(glow);
      g.add(new THREE.PointLight(GOLD, 3, 9));
      g.position.set(a.x, a.y, a.z);
      scene.add(g);
      this.rings.push({ g, inner, glow });
    }
    this.lockMat = new THREE.MeshBasicMaterial({ map: reticleTexture(), color: '#fff0a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false });
    this.lock = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.lockMat);
    this.lock.visible = false;
    this.lock.renderOrder = 6;
    scene.add(this.lock);
  }

  /** `locked`: the hook the Ray Line would take now (-1: none); `eye`: where you're looking from. */
  sync(time: number, locked = -1, eye?: Vec3): void {
    if (locked !== this.locked) {
      this.locked = locked;
      this.lockedAt = time;
    }
    this.rings.forEach(({ g, inner, glow }, i) => {
      g.rotation.y = time * 1.5 + i;
      g.rotation.x = Math.sin(time + i) * 0.3;
      inner.rotation.x = Math.PI / 2 + time * 2.1;
      glow.scale.setScalar((1 + Math.sin(time * 3 + i) * 0.12) * (i === locked ? 1.45 : 1));
    });
    const r = this.rings[locked];
    this.lock.visible = !!r && !!eye;
    if (!r || !eye) return;
    // It snaps in from wide to tight as it locks, then turns slowly
    const k = Math.min(1, (time - this.lockedAt) / 0.18);
    this.lock.position.copy(r.g.position);
    this.lock.lookAt(eye.x, eye.y, eye.z);
    this.lock.rotateZ(time * 1.5);
    this.lock.scale.setScalar(4.2 - k * 1.6 + Math.sin(time * 9) * 0.08);
    this.lockMat.opacity = 0.55 + k * 0.45;
  }
}
