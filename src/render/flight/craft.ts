// The machines over the void (src/flight/flight.ts), their shots, your lasers and Ultra Blasts.
//  - dart: a small black wedge with swept fins and a red eye down its nose.
//  - kite: an amber diamond inside a spinning square frame.
//  - spinner: three white blades round a red hub, turning.
//  - pylon: a squat gun on a collar, its barrel following you.
//  - panel: a slab of SKYBOX's sky, flung end over end.
//  - strip: a link in a snake of triangles: a glowing prism, its colour running down the line (cyan to pink).
//  - seeker: a dark spiked ball with four fins, its red light pulsing faster as it nears you.
//  - carrier: a long gunmetal ship, plated, its hangar lit amber under its nose, two engines burning.
import * as THREE from 'three';
import { type Craft, type FlightSim, type FlyerKind, GLIDER } from '../../flight/flight';
import { skyTexture } from './sky';

const DARK = new THREE.MeshStandardMaterial({ color: '#23252f', roughness: 0.4, metalness: 0.6, flatShading: true });
const STEEL = new THREE.MeshStandardMaterial({ color: '#9aa0b0', roughness: 0.35, metalness: 0.6, flatShading: true });
const WHITE = new THREE.MeshStandardMaterial({ color: '#e8eaf0', roughness: 0.4, metalness: 0.2, flatShading: true });
const AMBER = new THREE.MeshStandardMaterial({ color: '#ffb22a', roughness: 0.4, metalness: 0.3, flatShading: true, emissive: '#5a3000', emissiveIntensity: 0.4 });
const EYE = new THREE.MeshBasicMaterial({ color: '#ff3a5a' });
const GLOW = (c: string) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
const ENGINE = GLOW('#ff7a30');
const ENGINE_BLUE = GLOW('#8ad8ff');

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
  /** What pulses (a seeker's light, engines). */
  pulse?: THREE.Object3D[];
  /** Its own colour, to set (a strip's link). */
  tint?: THREE.MeshStandardMaterial;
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
    // A ridge down its back, and its engine burning at the tail
    part(spin, new THREE.BoxGeometry(0.12, 0.25, 2.2), own(STEEL), 0, 0.3, -0.2);
    const flame = part(spin, new THREE.ConeGeometry(0.32, 1.2, 8).rotateX(-Math.PI / 2), ENGINE, 0, 0, -2.0);
    return { root, spin, flashes: [hull], pulse: [flame] };
  }
  if (kind === 'strip') {
    // A link: a three-sided prism, glowing, its edges lit
    const body = new THREE.MeshStandardMaterial({ color: '#3cf0ff', emissive: '#3cf0ff', emissiveIntensity: 0.8, roughness: 0.3, metalness: 0.2, flatShading: true });
    const prism = new THREE.CylinderGeometry(1.3, 1.3, 0.7, 3).rotateX(Math.PI / 2);
    part(spin, prism, body);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(prism), new THREE.LineBasicMaterial({ color: '#ffffff' }));
    spin.add(edges);
    part(spin, new THREE.SphereGeometry(0.3, 8, 6), EYE, 0, 0, 0.4);
    return { root, spin, flashes: [body], tint: body };
  }
  if (kind === 'seeker') {
    const hull = own(DARK);
    part(root, new THREE.IcosahedronGeometry(0.9, 0), hull);
    for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const spike = part(spin, new THREE.ConeGeometry(0.22, 0.8, 5), own(STEEL), x * 1.05, y * 1.05, z * 1.05);
      spike.lookAt(x * 3, y * 3, z * 3);
      spike.rotateX(Math.PI / 2);
    }
    for (let i = 0; i < 4; i++) {
      const fin = part(root, new THREE.BoxGeometry(0.06, 0.9, 0.7), hull, 0, 0, -0.9);
      fin.rotation.z = (i * Math.PI) / 2;
      fin.position.set(Math.cos((i * Math.PI) / 2) * 0.55, Math.sin((i * Math.PI) / 2) * 0.55, -0.9);
    }
    const light = part(root, new THREE.SphereGeometry(0.45, 10, 8), GLOW('#ff3a3a'), 0, 0, 0.75);
    return { root, spin, flashes: [hull], pulse: [light] };
  }
  if (kind === 'carrier') {
    const hull = new THREE.MeshStandardMaterial({ color: '#8a90a6', roughness: 0.35, metalness: 0.5, flatShading: true, emissive: '#1a2030', emissiveIntensity: 1 });
    const plate = own(STEEL);
    // Its body: long and flat, nose toward you (+z), plated, a bridge on its back
    part(root, new THREE.BoxGeometry(4.4, 1.6, 9), hull);
    part(root, new THREE.CylinderGeometry(0, 2.2, 3.2, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).scale(1.4, 0.55, 1), hull, 0, 0, 6.1);
    part(root, new THREE.BoxGeometry(2, 1, 3), plate, 0, 1.2, -1.5);
    part(root, new THREE.BoxGeometry(1.4, 0.3, 0.5), GLOW('#ffd060'), 0, 1.45, -0.1);
    for (const sx of [-1, 1]) {
      // Wings, engine pods, a stripe
      const wing = part(root, new THREE.BoxGeometry(3.6, 0.3, 4), hull, sx * 3.6, -0.2, -2);
      wing.rotation.z = sx * -0.12;
      part(root, new THREE.CylinderGeometry(0.75, 0.9, 4.4, 10).rotateX(Math.PI / 2), plate, sx * 4.4, -0.3, -2.4);
      part(root, new THREE.CylinderGeometry(0.62, 0.62, 0.2, 10).rotateX(Math.PI / 2), ENGINE_BLUE, sx * 4.4, -0.3, -4.65);
      part(root, new THREE.BoxGeometry(0.25, 0.08, 7), GLOW('#ff3a5a'), sx * 2.25, 0.82, 0);
    }
    // Its hangar: a lit mouth under its nose, where the darts come out
    const bay = part(root, new THREE.BoxGeometry(2.6, 0.9, 0.2), GLOW('#ffb040'), 0, -0.5, 4.55);
    part(root, new THREE.SphereGeometry(0.4, 8, 6), EYE, 0, 0.3, 7.5);
    // Its engines' long flames (they pulse)
    const flames = [-1, 1].map((sx) => part(root, new THREE.ConeGeometry(0.55, 3, 10).rotateX(-Math.PI / 2).translate(0, 0, -1.5), ENGINE_BLUE, sx * 4.4, -0.3, -4.7));
    // Running lights on its wingtips, and it's big: half as big again
    for (const sx of [-1, 1]) part(root, new THREE.SphereGeometry(0.35, 8, 6), GLOW(sx < 0 ? '#ff3a5a' : '#5ef0c8'), sx * 5.4, 0.1, -2);
    root.scale.setScalar(1.5);
    return { root, spin, flashes: [hull], pulse: [bay, ...flames] };
  }
  if (kind === 'kite') {
    const body = own(AMBER);
    part(root, new THREE.OctahedronGeometry(1.2).scale(1, 1.4, 0.7), body);
    part(root, new THREE.SphereGeometry(0.35, 8, 6), EYE, 0, 0, 0.75);
    const halo = part(root, new THREE.RingGeometry(1.5, 1.7, 24), GLOW('#ffb22a'));
    const frame = own(DARK);
    for (let i = 0; i < 4; i++) {
      const bar = part(spin, new THREE.BoxGeometry(3.4, 0.18, 0.18), frame);
      const a = (i * Math.PI) / 2;
      bar.position.set(Math.cos(a) * 1.7, Math.sin(a) * 1.7, 0);
      bar.rotation.z = a + Math.PI / 2;
    }
    return { root, spin, flashes: [body, frame], pulse: [halo] };
  }
  if (kind === 'spinner') {
    const blade = own(WHITE);
    part(root, new THREE.SphereGeometry(0.6, 10, 8), EYE);
    part(root, new THREE.TorusGeometry(0.75, 0.12, 6, 16), own(DARK));
    const edge = GLOW('#ff3a5a');
    for (let i = 0; i < 3; i++) {
      const b = part(spin, new THREE.BoxGeometry(0.5, 2.2, 0.12).translate(0, 1.4, 0), blade);
      b.rotation.z = (i * Math.PI * 2) / 3;
      b.rotation.y = 0.3;
      // Its cutting edge, lit
      const e = part(spin, new THREE.BoxGeometry(0.08, 2.0, 0.16).translate(0.27, 1.5, 0), edge);
      e.rotation.copy(b.rotation);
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
const WHITE_C = new THREE.Color('#ffffff');

export class CraftMeshes {
  private readonly live = new Map<number, CraftModel & { kind: FlyerKind }>();
  private readonly pool = new Map<FlyerKind, CraftModel[]>();

  constructor(private readonly parent: THREE.Object3D) {}

  private readonly seen = new Set<number>();
  private readonly col = new THREE.Color();

  /** Builds one of every kind (put away), so none is built mid-flight. */
  warm(kinds: readonly FlyerKind[]): THREE.Object3D[] {
    return kinds.map((k) => {
      const m = build(k);
      const list = this.pool.get(k) ?? [];
      list.push(m);
      this.pool.set(k, list);
      return m.root;
    });
  }

  /** `ahead`: seconds since the sim's last step (each is drawn where it'll be by now). */
  sync(crafts: readonly Craft[], you: THREE.Vector3, time: number, dt: number, ahead = 0): void {
    const seen = this.seen;
    seen.clear();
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
      m.root.position.set(c.pos.x + c.vel.x * ahead, c.pos.y + c.vel.y * ahead, c.pos.z + c.vel.z * ahead);
      if (m.tint) {
        // A strip's links run cyan to pink down the line; white when hit
        const k = (c.id % 8) / 7;
        m.tint.color.copy(this.col.setHSL(0.52 + k * 0.36, 1, 0.55));
        m.tint.emissive.copy(this.col).lerp(WHITE_C, c.flash);
      } else for (const f of m.flashes) f.emissive.setScalar(c.flash * 0.9);
      if (m.pulse) {
        const near = Math.max(0, 1 - Math.abs(c.pos.z - you.z) / 120);
        const k = c.kind === 'seeker' ? 0.75 + 0.35 * Math.sin(time * (8 + near * 22)) : 0.85 + 0.25 * Math.sin(time * 30 + c.seed);
        for (const p of m.pulse) p.scale.setScalar(k);
      }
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
      } else if (c.kind === 'strip') {
        // Pointing the way it's going, spinning about it
        tmp.set(m.root.position.x + c.heading.x, m.root.position.y + c.heading.y, m.root.position.z + c.heading.z);
        m.root.lookAt(tmp);
        m.spin.rotation.z = time * 4 + c.seed;
      } else if (c.kind === 'seeker') {
        m.root.lookAt(you);
        m.spin.rotation.z += dt * 5;
      } else if (c.kind === 'carrier') {
        // Nose to you, rolling gently
        tmp.set(m.root.position.x, m.root.position.y, m.root.position.z + 10);
        m.root.lookAt(tmp);
        m.root.rotateZ(Math.sin(time * 0.6 + c.seed) * 0.12);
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
  private readonly missileGeo = new THREE.OctahedronGeometry(1.5);
  private readonly missileMat = new THREE.MeshBasicMaterial({ color: '#ffb040' });
  private readonly haloGeo = new THREE.SphereGeometry(2.6, 14, 10);
  private readonly haloMat = new THREE.MeshBasicMaterial({ color: '#ff8a20', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false });
  /** Its fireballs, hanging where they burst: a hot core and a wider glow. */
  private readonly fires: { core: THREE.Mesh; glow: THREE.Mesh; cm: THREE.MeshBasicMaterial; gm: THREE.MeshBasicMaterial }[] = [];
  private readonly fireGeo = new THREE.IcosahedronGeometry(1, 2);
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

  sync(sim: FlightSim, time: number, ahead = 0): void {
    let n = 0;
    for (const b of sim.bolts) {
      if (n >= 96) break;
      this.v.set(b.vel.x, b.vel.y, b.vel.z).normalize();
      this.q.setFromUnitVectors(this.fwd, this.v);
      this.m.compose(this.p.set(b.pos.x + b.vel.x * ahead, b.pos.y + b.vel.y * ahead, b.pos.z + b.vel.z * ahead), this.q, this.s.set(1, 1, 1));
      this.bolts.setMatrixAt(n++, this.m);
    }
    this.bolts.count = n;
    this.bolts.instanceMatrix.needsUpdate = true;
    let a = 0, t = 0;
    for (const s of sim.shots) {
      const pulse = 1 + Math.sin(time * 30 + s.pos.x) * 0.2;
      this.m.compose(this.p.set(s.pos.x + s.vel.x * ahead, s.pos.y + s.vel.y * ahead, s.pos.z + s.vel.z * ahead), this.q.identity(), this.s.setScalar(pulse));
      if (s.turned && t < 64) this.turned.setMatrixAt(t++, this.m);
      else if (!s.turned && a < 128) this.shots.setMatrixAt(a++, this.m);
    }
    this.shots.count = a;
    this.turned.count = t;
    this.shots.instanceMatrix.needsUpdate = true;
    this.turned.instanceMatrix.needsUpdate = true;
    while (this.missiles.length < sim.missiles.length) {
      const mesh = new THREE.Mesh(this.missileGeo, this.missileMat);
      mesh.add(new THREE.Mesh(this.haloGeo, this.haloMat));
      this.parent.add(mesh);
      this.missiles.push(mesh);
    }
    this.missiles.forEach((mesh, i) => {
      const ms = sim.missiles[i];
      mesh.visible = !!ms;
      if (!ms) return;
      mesh.position.set(ms.pos.x + ms.vel.x * ahead, ms.pos.y + ms.vel.y * ahead, ms.pos.z + ms.vel.z * ahead);
      mesh.rotation.set(time * 9, time * 7, 0);
      mesh.scale.setScalar(ms.small ? 0.45 : 1); // (a volley's: small)
      mesh.children[0].scale.setScalar(1 + Math.sin(time * 40) * 0.15);
    });
    // The fireballs: swelling out, then guttering, shrinking and fading as they go
    const B = GLIDER.blast;
    while (this.fires.length < sim.fireballs.length) {
      const cm = new THREE.MeshBasicMaterial({ color: '#ffe080', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const gm = new THREE.MeshBasicMaterial({ color: '#ff6a10', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const core = new THREE.Mesh(this.fireGeo, cm), glow = new THREE.Mesh(this.fireGeo, gm);
      this.parent.add(core, glow);
      this.fires.push({ core, glow, cm, gm });
    }
    this.fires.forEach((f, i) => {
      const fb = sim.fireballs[i];
      f.core.visible = f.glow.visible = !!fb;
      if (!fb) return;
      const k = fb.t / B.linger;
      const r = B.fire * (1 - 0.35 * k) * Math.min(1, 0.4 + fb.t * 6);
      const flick = 1 + Math.sin(time * 23 + i) * 0.06;
      f.glow.position.set(fb.pos.x, fb.pos.y, fb.pos.z);
      f.core.position.copy(f.glow.position);
      f.glow.scale.setScalar(r * flick);
      f.core.scale.setScalar(r * 0.55 * flick);
      f.glow.rotation.set(time * 0.7, time, 0);
      f.core.rotation.set(-time, time * 0.5, 0);
      f.gm.opacity = 0.42 * (1 - k);
      f.cm.opacity = 0.75 * (1 - k * k);
    });
  }
}
