// RAY, drawn: a tall tripod with a long barrel for a neck and a single great lens on top, in sandstone
// and brass. Its gaze is a beam you can see: a pale shaft from the lens to where it's looking (and a spot
// of light where it lands) that turns red and thickens as it locks on. Its shot is a flash of white along
// the line. Its lens opens (glows) only while it aims. Also the Ray Line (your grapple: a yellow line
// from your hand to the anchor) and the anchors themselves (spinning rings of light).
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import type { LinePull } from '../game/line';
import { RAY, rayEye, rayOpen } from '../game/ray';

const GOLD = '#ffcf3a';
const UP = new THREE.Vector3(0, 1, 0);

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

export class RayMesh {
  private readonly root = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly lensMat = new THREE.MeshStandardMaterial({ color: '#3a2a10', emissive: GOLD, emissiveIntensity: 0.3, metalness: 0.2, roughness: 0.05 });
  private readonly beam = shaft('#fff2b0', 0.22);
  private readonly spot: THREE.Mesh;
  private readonly flash = shaft('#ffffff', 0.95);
  private readonly cord = shaft(GOLD, 0.9);
  private readonly light = new THREE.PointLight(GOLD, 4, 10);
  private flashT = 99;
  private snipeFrom: Vec3 | null = null;
  private snipeTo: Vec3 | null = null;
  private lineTo: Vec3 | null = null;

  constructor(scene: THREE.Object3D) {
    const sand = new THREE.MeshStandardMaterial({ color: '#d8c8a8', metalness: 0.3, roughness: 0.5 });
    const brass = new THREE.MeshStandardMaterial({ color: '#b08a3a', metalness: 0.9, roughness: 0.3 });
    // Three long legs, splayed
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.7, 6), brass);
      leg.position.set(Math.sin(a) * 0.45, 0.8, Math.cos(a) * 0.45);
      leg.rotation.set(Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35);
      leg.castShadow = true;
      this.root.add(leg);
    }
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.6, 8), sand);
    body.position.y = 1.65;
    body.castShadow = true;
    this.root.add(body);
    // The head: a drum, a long hood and the lens, looking along -Z
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.7, 12), sand);
    drum.rotation.x = Math.PI / 2;
    drum.castShadow = true;
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.5, 12, 1, true), brass);
    hood.rotation.x = Math.PI / 2;
    hood.position.z = -0.55;
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), this.lensMat);
    lens.scale.z = 0.4;
    lens.position.z = -0.38;
    this.head.add(drum, hood, lens);
    this.head.position.y = RAY.eyeHeight;
    this.root.add(this.head, this.light);
    this.light.position.set(0, RAY.eyeHeight, -0.8);
    this.root.visible = false;
    this.spot = new THREE.Mesh(
      new THREE.CircleGeometry(1, 24),
      new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.spot.rotation.x = -Math.PI / 2;
    this.spot.visible = false;
    scene.add(this.root, this.beam, this.spot, this.flash, this.cord);
  }

  /** It fired: a flash along the line. */
  snipe(from: Vec3, to: Vec3): void {
    this.snipeFrom = { ...from };
    this.snipeTo = { ...to };
    this.flashT = 0;
  }

  /** The Ray Line went out to here (null: let go). */
  line(_from: Vec3 | null, to: Vec3 | null): void {
    this.lineTo = to ? { ...to } : null;
    this.lineT = 0;
  }

  private lineT = 0;

  sync(b: Boss | null, time: number, pull: LinePull | null, eye: Vec3, from: Vec3 | null = null): void {
    // The Ray Line: from just under your eye (or, in third person, his knuckles) to the anchor (while it
    // pulls), or a quick flick out and back (a yank)
    this.lineT += 1 / 60;
    const to = pull?.to ?? (this.lineTo && this.lineT < 0.18 ? this.lineTo : null);
    if (to) stretch(this.cord, from ?? { x: eye.x, y: eye.y - 0.35, z: eye.z }, to, 0.03);
    else this.cord.visible = false;

    const r = b?.ray;
    this.flashT += 1 / 60;
    if (this.snipeFrom && this.snipeTo && this.flashT < 0.25) {
      stretch(this.flash, this.snipeFrom, this.snipeTo, 0.12 * (1 - this.flashT / 0.25) + 0.02);
    } else this.flash.visible = false;
    if (!b || !r || b.mode === 'dead') {
      this.root.visible = this.beam.visible = this.spot.visible = false;
      return;
    }
    this.root.visible = b.mode !== 'dying' || Math.floor(time * 12) % 2 === 0;
    this.root.position.set(b.pos.x, b.pos.y, b.pos.z);
    this.root.rotation.y = b.yaw;
    // The head tips to look where the gaze is
    const e = rayEye(b);
    const flat = Math.hypot(r.gaze.x - e.x, r.gaze.z - e.z);
    this.head.rotation.x = Math.atan2(r.gaze.y - e.y, flat);
    const open = rayOpen(b) || (b.mode === 'dormant' && r.look !== 'sweep');
    this.lensMat.emissiveIntensity = open ? 2.2 + Math.sin(time * 30) * 0.4 : 0.35;
    this.light.intensity = open ? 8 : 3;
    const watching = (b.mode === 'dormant' || b.mode === 'idle') && r.look !== 'cool';
    if (!watching) {
      this.beam.visible = this.spot.visible = false;
      return;
    }
    // The beam: pale while it sweeps, red and thickening as it locks on
    const lock = r.look === 'lock';
    const k = lock ? Math.min(1, r.lookT / 1.2) : 0;
    const mat = this.beam.material as THREE.MeshBasicMaterial;
    mat.color.set(lock ? '#ff4a2a' : '#fff2b0');
    mat.opacity = lock ? 0.35 + k * 0.4 + (Math.floor(time * (8 + k * 20)) % 2) * 0.15 : 0.22;
    // Locked on, it stops just short of you (or it would fill your view)
    let end = r.gaze;
    if (lock) {
      const d = Math.hypot(r.gaze.x - e.x, r.gaze.y - e.y, r.gaze.z - e.z) || 1;
      const k2 = Math.max(0, (d - 1.6) / d);
      end = { x: e.x + (r.gaze.x - e.x) * k2, y: e.y + (r.gaze.y - e.y) * k2, z: e.z + (r.gaze.z - e.z) * k2 };
    }
    stretch(this.beam, e, end, lock ? 0.05 + k * 0.08 : 0.09);
    this.spot.visible = !lock;
    this.spot.position.set(r.gaze.x, r.gaze.y + 0.03, r.gaze.z);
    this.spot.scale.setScalar(lock ? 0.5 : RAY.spot * 0.8);
    (this.spot.material as THREE.MeshBasicMaterial).color.set(lock ? '#ff4a2a' : '#fff2b0');
  }
}

/** The Ray Line's anchors: rings of light, turning. */
export class AnchorMeshes {
  private readonly rings: THREE.Group[] = [];

  constructor(scene: THREE.Object3D, anchors: readonly Vec3[]) {
    const mat = new THREE.MeshBasicMaterial({ color: GOLD });
    const core = new THREE.MeshStandardMaterial({ color: '#fff2b0', emissive: GOLD, emissiveIntensity: 1.5 });
    for (const a of anchors) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.06, 8, 24), mat));
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), core));
      g.add(new THREE.PointLight(GOLD, 2, 5));
      g.position.set(a.x, a.y, a.z);
      scene.add(g);
      this.rings.push(g);
    }
  }

  sync(time: number): void {
    this.rings.forEach((g, i) => {
      g.rotation.y = time * 1.5 + i;
      g.rotation.x = Math.sin(time + i) * 0.3;
    });
  }
}
