// The machines over the void (src/flight/flight.ts), their shots, your lasers and Ultra Blasts.
//  - dart: a small black wedge with swept fins and a red eye down its nose.
//  - kite: an amber diamond inside a spinning square frame.
//  - spinner: three white blades round a red hub, turning.
//  - pylon: a squat gun on a collar, its barrel following you.
//  - panel: a slab of SKYBOX's sky, flung end over end.
import * as THREE from 'three';
import type { Craft, FlightSim, FlyerKind } from '../../flight/flight';
import { skyTexture } from './sky';

const DARK = new THREE.MeshStandardMaterial({ color: '#23252f', roughness: 0.4, metalness: 0.6, flatShading: true });
const STEEL = new THREE.MeshStandardMaterial({ color: '#9aa0b0', roughness: 0.35, metalness: 0.6, flatShading: true });
const WHITE = new THREE.MeshStandardMaterial({ color: '#e8eaf0', roughness: 0.4, metalness: 0.2, flatShading: true });
const AMBER = new THREE.MeshStandardMaterial({ color: '#ffb22a', roughness: 0.4, metalness: 0.3, flatShading: true, emissive: '#5a3000', emissiveIntensity: 0.4 });
const EYE = new THREE.MeshBasicMaterial({ color: '#ff3a5a' });

function part(to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  to.add(mesh);
  return mesh;
}

interface CraftModel {
  root: THREE.Group;
  /** What turns (the kite's frame, the spinner's blades, the pylon's gun, the panel). */
  spin: THREE.Object3D;
  /** Its materials to flash white when hit. */
  flashes: THREE.MeshStandardMaterial[];
}

function build(kind: FlyerKind): CraftModel {
  const root = new THREE.Group();
  const spin = new THREE.Group();
  root.add(spin);
  const own = (m: THREE.MeshStandardMaterial) => m.clone();
  if (kind === 'dart') {
    // Faces +z (toward you, mostly): a wedge, swept fins, the eye at its nose
    const hull = own(DARK);
    const wedge = new THREE.ConeGeometry(0.9, 3, 4).rotateX(Math.PI / 2).scale(1.3, 0.45, 1);
    part(spin, wedge, hull);
    for (const s of [1, -1]) {
      const fin = part(spin, new THREE.BoxGeometry(1.6, 0.08, 1.1), hull, s * 1.1, 0, -0.7);
      fin.rotation.y = s * 0.5;
      part(spin, new THREE.BoxGeometry(0.1, 0.5, 0.8), EYE, s * 1.75, 0.15, -1.0);
    }
    part(spin, new THREE.SphereGeometry(0.28, 8, 6), EYE, 0, 0.12, 1.1);
    return { root, spin, flashes: [hull] };
  }
  if (kind === 'kite') {
    const body = own(AMBER);
    part(root, new THREE.OctahedronGeometry(1.2).scale(1, 1.4, 0.7), body);
    part(root, new THREE.SphereGeometry(0.35, 8, 6), EYE, 0, 0, 0.75);
    const frame = own(DARK);
    for (let i = 0; i < 4; i++) {
      const bar = part(spin, new THREE.BoxGeometry(3.4, 0.18, 0.18), frame);
      const a = (i * Math.PI) / 2;
      bar.position.set(Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0);
      bar.rotation.z = a + Math.PI / 2;
    }
    return { root, spin, flashes: [body, frame] };
  }
  if (kind === 'spinner') {
    const blade = own(WHITE);
    part(root, new THREE.SphereGeometry(0.6, 10, 8), EYE);
    part(root, new THREE.TorusGeometry(0.75, 0.12, 6, 16), own(DARK));
    for (let i = 0; i < 3; i++) {
      const b = part(spin, new THREE.BoxGeometry(0.5, 2.2, 0.12).translate(0, 1.4, 0), blade);
      b.rotation.z = (i * Math.PI * 2) / 3;
      b.rotation.y = 0.3;
    }
    return { root, spin, flashes: [blade] };
  }
  if (kind === 'pylon') {
    const hull = own(DARK);
    part(root, new THREE.CylinderGeometry(1.4, 1.7, 0.8, 8), own(STEEL), 0, -0.6, 0);
    part(spin, new THREE.SphereGeometry(1.1, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), hull);
    part(spin, new THREE.CylinderGeometry(0.2, 0.26, 2.4, 8).rotateX(Math.PI / 2).translate(0, 0, 1.4), hull, 0.4, 0.2, 0);
    part(spin, new THREE.CylinderGeometry(0.2, 0.26, 2.4, 8).rotateX(Math.PI / 2).translate(0, 0, 1.4), hull, -0.4, 0.2, 0);
    part(spin, new THREE.SphereGeometry(0.3, 8, 6), EYE, 0, 0.5, 0.85);
    return { root, spin, flashes: [hull] };
  }
  // A panel of sky
  const sky = new THREE.MeshStandardMaterial({ map: skyTexture('day'), roughness: 0.9, emissive: '#ffffff', emissiveMap: skyTexture('day'), emissiveIntensity: 0.5, side: THREE.DoubleSide });
  part(spin, new THREE.BoxGeometry(6.4, 6.4, 0.4), sky);
  const rim = own(WHITE);
  part(spin, new THREE.BoxGeometry(6.8, 0.3, 0.5), rim, 0, 3.3, 0);
  part(spin, new THREE.BoxGeometry(6.8, 0.3, 0.5), rim, 0, -3.3, 0);
  return { root, spin, flashes: [rim] };
}

const tmp = new THREE.Vector3();

export class CraftMeshes {
  private readonly live = new Map<number, CraftModel & { kind: FlyerKind }>();
  private readonly pool = new Map<FlyerKind, CraftModel[]>();

  constructor(private readonly parent: THREE.Object3D) {}

  sync(crafts: readonly Craft[], you: THREE.Vector3, time: number, dt: number): void {
    const seen = new Set<number>();
    for (const c of crafts) {
      if (!c.alive) continue;
      seen.add(c.id);
      let m = this.live.get(c.id);
      if (!m) {
        const spare = this.pool.get(c.kind)?.pop();
        m = { ...(spare ?? build(c.kind)), kind: c.kind };
        this.parent.add(m.root);
        this.live.set(c.id, m);
      }
      m.root.position.set(c.pos.x, c.pos.y, c.pos.z);
      for (const f of m.flashes) f.emissive.setScalar(c.flash * 0.9);
      if (c.kind === 'dart') {
        // Nose along its way, banked into its turns
        tmp.set(c.pos.x + c.heading.x, c.pos.y + c.heading.y, c.pos.z + c.heading.z);
        m.root.lookAt(tmp);
        m.spin.rotation.z = Math.sin(time * 2.2 + c.seed) * 0.6;
      } else if (c.kind === 'kite') {
        m.root.lookAt(you);
        m.spin.rotation.z += dt * 3;
      } else if (c.kind === 'spinner') {
        m.root.lookAt(you);
        m.spin.rotation.z += dt * 7;
      } else if (c.kind === 'pylon') {
        // Its gun follows you round
        m.spin.lookAt(you);
        m.spin.rotation.x = Math.min(0.5, m.spin.rotation.x);
      } else {
        m.spin.rotation.x += dt * 2.6;
        m.spin.rotation.y += dt * 1.1;
      }
    }
    for (const [id, m] of this.live) {
      if (seen.has(id)) continue;
      this.parent.remove(m.root);
      this.live.delete(id);
      const list = this.pool.get(m.kind) ?? [];
      list.push(m);
      this.pool.set(m.kind, list);
    }
  }

  clear(): void {
    this.sync([], new THREE.Vector3(), 0, 0);
  }
}

/** Your lasers (mint streaks), Ultra Blasts (orange stars, trailing), their shots (red beads). */
export class ShotMeshes {
  private readonly bolts: THREE.InstancedMesh;
  private readonly shots: THREE.InstancedMesh;
  private readonly turned: THREE.InstancedMesh;
  private readonly missiles: THREE.Mesh[] = [];
  private readonly missileGeo = new THREE.OctahedronGeometry(0.7);
  private readonly missileMat = new THREE.MeshBasicMaterial({ color: '#ffb040' });
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly fwd = new THREE.Vector3(0, 0, 1);
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly p = new THREE.Vector3();

  constructor(private readonly parent: THREE.Object3D) {
    const glow = (c: string) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
    this.bolts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 0.22, 4.5), glow('#7dffd8'), 96);
    this.shots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 8, 6), glow('#ff4a6a'), 128);
    this.turned = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 8, 6), glow('#9fffe8'), 64);
    for (const i of [this.bolts, this.shots, this.turned]) {
      i.frustumCulled = false;
      i.count = 0;
      parent.add(i);
    }
  }

  sync(sim: FlightSim, time: number): void {
    let n = 0;
    for (const b of sim.bolts) {
      if (n >= 96) break;
      this.v.set(b.vel.x, b.vel.y, b.vel.z).normalize();
      this.q.setFromUnitVectors(this.fwd, this.v);
      this.m.compose(this.p.set(b.pos.x, b.pos.y, b.pos.z), this.q, this.s.set(1, 1, 1));
      this.bolts.setMatrixAt(n++, this.m);
    }
    this.bolts.count = n;
    this.bolts.instanceMatrix.needsUpdate = true;
    let a = 0, t = 0;
    for (const s of sim.shots) {
      const pulse = 1 + Math.sin(time * 30 + s.pos.x) * 0.2;
      this.m.compose(this.p.set(s.pos.x, s.pos.y, s.pos.z), this.q.identity(), this.s.setScalar(pulse));
      if (s.turned && t < 64) this.turned.setMatrixAt(t++, this.m);
      else if (!s.turned && a < 128) this.shots.setMatrixAt(a++, this.m);
    }
    this.shots.count = a;
    this.turned.count = t;
    this.shots.instanceMatrix.needsUpdate = true;
    this.turned.instanceMatrix.needsUpdate = true;
    while (this.missiles.length < sim.missiles.length) {
      const mesh = new THREE.Mesh(this.missileGeo, this.missileMat);
      this.parent.add(mesh);
      this.missiles.push(mesh);
    }
    this.missiles.forEach((mesh, i) => {
      const ms = sim.missiles[i];
      mesh.visible = !!ms;
      if (!ms) return;
      mesh.position.set(ms.pos.x, ms.pos.y, ms.pos.z);
      mesh.rotation.set(time * 9, time * 7, 0);
    });
  }
}
