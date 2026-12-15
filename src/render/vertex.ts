// VERTEX, drawn: a ball of twenty lime plates (an icosahedron, each plate its own piece, dark seams between)
// with a light at every corner, one bright eye on the front plate, and inside, the point it really is: a
// white-hot core. Its shell opens like a flower when it's stuck, dizzy or knocked down (the plates lift off
// and tilt back, the core blazes); it glows red at the seams as it winds up. It sits on a heavy coil spring
// with a foot plate, which squashes when it lands; it rolls when it ricochets.
// Also: its shockwaves (rings running out along the floor), its shadow before a slam (and before a bank comes
// down), the line a ricochet will take (on the floor, off the walls, red), a bank's springs (red beams in the
// air, wall to wall, their shadows on the floor), and the same ball leading you over the rooftops (lead()).
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { VERTEX, tucked, vertexOpen } from '../game/vertex';

const LIME = new THREE.Color('#c8f040');
const HOT = new THREE.Color('#ff3b2a');
const WAVES = 6;
const LEGS = 8;

interface Plate {
  pivot: THREE.Group;
  normal: THREE.Vector3;
  /** Lower plates (round the spring) barely move. */
  give: number;
}

export class VertexMesh {
  private readonly root = new THREE.Group();
  private readonly ball = new THREE.Group();
  private readonly roll = new THREE.Group();
  private readonly plates: Plate[] = [];
  private readonly plateMat: THREE.MeshStandardMaterial;
  private readonly seamMat: THREE.MeshBasicMaterial;
  private readonly nodes: THREE.InstancedMesh;
  private readonly nodeDirs: THREE.Vector3[] = [];
  private readonly core: THREE.Mesh;
  private readonly coreMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  private readonly halo: THREE.Mesh;
  private readonly haloMat = new THREE.MeshBasicMaterial({ color: '#e8ff9a', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly eye: THREE.Group;
  private readonly spring: THREE.Mesh;
  private readonly foot: THREE.Group;
  private readonly collar: THREE.Mesh;
  private readonly light = new THREE.PointLight(LIME, 6, 10);
  private readonly shadow: THREE.Group;
  private readonly waves: THREE.Mesh[] = [];
  private readonly legs: THREE.Mesh[] = [];
  private readonly beams: THREE.Mesh[] = [];
  private readonly beamMat = new THREE.MeshBasicMaterial({ color: HOT, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly dir = new THREE.Vector3();
  private readonly legMat = new THREE.MeshBasicMaterial({ color: HOT, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly m4 = new THREE.Matrix4();
  private flashing = false;
  /** 0..1: its spring tucked up inside (rolling on a ricochet). */
  private tuck = 0;
  private last = -1;

  constructor(scene: THREE.Object3D) {
    const r = VERTEX.radius;
    this.plateMat = new THREE.MeshStandardMaterial({ color: LIME, flatShading: true, metalness: 0.45, roughness: 0.32, emissive: '#000000' });
    this.seamMat = new THREE.MeshBasicMaterial({ color: '#1a2408' });

    // The shell: an icosahedron, turned so one plate faces front (a little up), each face a plate
    const ico = new THREE.IcosahedronGeometry(r, 0).toNonIndexed();
    const pos = ico.getAttribute('position');
    const faces: { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3 }[] = [];
    for (let i = 0; i < pos.count; i += 3) {
      faces.push({ a: new THREE.Vector3().fromBufferAttribute(pos, i), b: new THREE.Vector3().fromBufferAttribute(pos, i + 1), c: new THREE.Vector3().fromBufferAttribute(pos, i + 2) });
    }
    const centroid = (f: (typeof faces)[number]) => f.a.clone().add(f.b).add(f.c).divideScalar(3);
    const front = new THREE.Vector3(0, 0.25, -1).normalize();
    const best = faces.reduce((x, f) => (centroid(f).normalize().dot(front) > centroid(x).normalize().dot(front) ? f : x));
    const turn = new THREE.Quaternion().setFromUnitVectors(centroid(best).normalize(), front);
    for (const f of faces) for (const p of [f.a, f.b, f.c]) p.applyQuaternion(turn);

    const depth = 0.12;
    let eyePlate: THREE.Group | null = null;
    for (const f of faces) {
      const c = centroid(f);
      const n = c.clone().normalize();
      const u = f.a.clone().sub(c).normalize();
      const w = new THREE.Vector3().crossVectors(n, u);
      const flat = (p: THREE.Vector3) => {
        const d = p.clone().sub(c).multiplyScalar(0.9); // (a seam's width short of the corners)
        return new THREE.Vector2(d.dot(u), d.dot(w));
      };
      const shape = new THREE.Shape([flat(f.a), flat(f.b), flat(f.c)]);
      const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.03, bevelSegments: 1 });
      geo.translate(0, 0, -depth);
      const plate = new THREE.Mesh(geo, this.plateMat);
      plate.castShadow = true;
      const pivot = new THREE.Group();
      pivot.position.copy(c);
      pivot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, w, n));
      pivot.add(plate);
      this.roll.add(pivot);
      this.plates.push({ pivot, normal: n, give: n.y < -0.55 ? 0.15 : 1 });
      if (f === best) eyePlate = pivot;
    }
    // The dark inside, seen between the plates
    const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.72, 1), this.seamMat);
    this.roll.add(inner);
    // A light at every corner
    const corners = new THREE.IcosahedronGeometry(r, 0);
    const cp = corners.getAttribute('position');
    const seen = new Set<string>();
    for (let i = 0; i < cp.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(cp, i).applyQuaternion(turn);
      const key = `${v.x.toFixed(2)},${v.y.toFixed(2)},${v.z.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      this.nodeDirs.push(v.normalize());
    }
    this.nodes = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshBasicMaterial({ color: '#f8ffd0' }), this.nodeDirs.length);
    this.roll.add(this.nodes);
    // The core: the point it is
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), this.coreMat);
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), this.haloMat);
    this.roll.add(this.core, this.halo);
    // The eye, on the front plate
    this.eye = new THREE.Group();
    const white = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    const iris = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.29, 24), new THREE.MeshBasicMaterial({ color: '#1a2a08' }));
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.07, 12), new THREE.MeshBasicMaterial({ color: '#0a1004' }));
    white.position.z = iris.position.z = 0.03;
    pupil.position.z = 0.035;
    this.eye.add(white, iris, pupil);
    eyePlate!.children[0].add(this.eye);
    this.ball.add(this.roll);

    // The spring: a heavy coil, a collar up into the ball, a foot plate with bolts
    const coil = new THREE.CatmullRomCurve3(
      Array.from({ length: 61 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2 * 5;
        return new THREE.Vector3(Math.cos(a) * 0.4, i / 60, Math.sin(a) * 0.4);
      }),
    );
    const steel = new THREE.MeshStandardMaterial({ color: '#9aa3ad', metalness: 0.9, roughness: 0.25 });
    this.spring = new THREE.Mesh(new THREE.TubeGeometry(coil, 200, 0.075, 6), steel);
    this.spring.castShadow = true;
    this.foot = new THREE.Group();
    const plateGeo = new THREE.CylinderGeometry(0.6, 0.68, 0.1, 6);
    const footPlate = new THREE.Mesh(plateGeo, new THREE.MeshStandardMaterial({ color: '#3a4048', metalness: 0.7, roughness: 0.4, flatShading: true }));
    footPlate.position.y = 0.05;
    this.foot.add(footPlate);
    for (let i = 0; i < 6; i++) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 6), steel);
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      bolt.position.set(Math.cos(a) * 0.5, 0.12, Math.sin(a) * 0.5);
      this.foot.add(bolt);
    }
    this.collar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 0.18, 6), new THREE.MeshStandardMaterial({ color: '#3a4048', metalness: 0.7, roughness: 0.4, flatShading: true }));
    this.root.add(this.ball, this.spring, this.foot, this.collar, this.light);

    // Its shadow before a slam: a dark disc with a red edge
    this.shadow = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.45, depthWrite: false }));
    const edge = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.4, 32), new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.9, depthWrite: false }));
    for (const o of [disc, edge]) o.rotation.x = -Math.PI / 2;
    this.shadow.add(disc, edge);
    this.shadow.visible = false;

    for (let i = 0; i < WAVES; i++) {
      const w = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 1, 64),
        new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      w.rotation.x = -Math.PI / 2;
      w.visible = false;
      this.waves.push(w);
      scene.add(w);
    }
    // A ricochet's line: a strip on the floor per leg
    for (let i = 0; i < LEGS; i++) {
      const leg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.legMat);
      leg.visible = false;
      this.legs.push(leg);
      scene.add(leg);
      // A bank's spring: a beam through the air
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 8, 1, true), this.beamMat);
      beam.visible = false;
      this.beams.push(beam);
      scene.add(beam);
    }
    this.root.visible = false;
    scene.add(this.root, this.shadow);
  }

  /** Pose the ball: feet on `pos`, squashed by `squash` (0..1), facing `yaw`, its shell `open` (0..1). */
  private pose(pos: Vec3, yaw: number, squash: number, airborne: boolean, open: number, spin: number, time: number): void {
    const r = VERTEX.radius;
    // The spring stretches out under it in the air and squashes flat on landing
    const springLen = Math.max(0.12, airborne ? VERTEX.spring + 0.3 : VERTEX.spring - squash * 0.38) * (1 - this.tuck);
    this.root.position.set(pos.x, pos.y, pos.z);
    this.root.rotation.y = yaw;
    this.spring.scale.set(1 - this.tuck * 0.6, Math.max(0.01, springLen), 1 - this.tuck * 0.6);
    this.spring.visible = this.collar.visible = this.tuck < 0.95;
    this.foot.visible = this.tuck < 0.5 && (!airborne || springLen > 0.5);
    // (rolling, it isn't squashed: it's round)
    const sq = squash * (1 - this.tuck);
    const sy = 1 - sq * 0.3, sxz = 1 + sq * 0.18;
    this.ball.scale.set(sxz, sy, sxz);
    this.ball.position.y = springLen + r * sy;
    this.collar.position.y = springLen + 0.05;
    this.roll.rotation.x = -spin;
    // The shell, opening: each plate lifts off and tips back
    for (const p of this.plates) {
      const k = open * p.give;
      p.pivot.position.copy(p.normal).multiplyScalar(r * (0.81 + 0.5 * k));
      p.pivot.children[0].rotation.x = k * 0.3;
      p.pivot.children[0].position.z = Math.sin(time * 7 + p.normal.x * 5) * 0.03 * k;
    }
    for (let i = 0; i < this.nodeDirs.length; i++) {
      const d = this.nodeDirs[i];
      this.m4.makeTranslation(d.x * r * (1 + open * 0.75), d.y * r * (1 + open * 0.75), d.z * r * (1 + open * 0.75));
      this.nodes.setMatrixAt(i, this.m4);
    }
    this.nodes.instanceMatrix.needsUpdate = true;
    // The core: blazing when it's open
    const beat = 1 + Math.sin(time * 9) * 0.12;
    this.core.scale.setScalar((1 + open * 0.6) * beat);
    this.halo.scale.setScalar((0.6 + open * 0.9) * beat);
    this.haloMat.opacity = 0.12 + open * 0.5;
  }

  /** Before the fight: the ball sits on a roof, bouncing on the spot, or hops between roofs (lead). */
  lead(pos: Vec3 | null, yaw: number, squash: number, airborne: boolean, time: number): void {
    this.root.visible = pos !== null;
    this.shadow.visible = false;
    if (!pos) return;
    this.tuck = 0;
    this.pose(pos, yaw, squash, airborne, 0, 0, time);
    this.plateMat.emissive.set('#000000');
    this.eye.scale.setScalar(1 + Math.sin(time * 6) * 0.1);
  }

  sync(b: Boss | null, time: number): void {
    const v = b?.vertex;
    for (const w of this.waves) w.visible = false;
    for (const l of this.legs) l.visible = false;
    for (const l of this.beams) l.visible = false;
    if (!b || !v || b.mode === 'dormant' || b.mode === 'dead') {
      if (b?.vertex) this.root.visible = false;
      this.shadow.visible = false;
      return;
    }
    this.root.visible = true;
    const dt = this.last < 0 ? 1 / 60 : Math.min(0.1, Math.max(0, time - this.last));
    this.last = time;
    // On a ricochet it pulls its spring up inside, and rolls; out it comes again after
    this.tuck += ((tucked(b) ? 1 : 0) - this.tuck) * Math.min(1, dt * (tucked(b) ? 10 : 6));
    const above = b.pos.y > v.floorY + 0.05;
    const airborne = (b.mode === 'bounce' || b.mode === 'burst' || b.mode === 'dive') && above;
    const slamHanging = b.mode === 'slam' && v.vel.y === 0 && b.t > 0.05;
    this.pose(b.pos, b.yaw, v.squash, airborne || slamHanging || b.mode === 'intro', v.open, v.spin, time);
    // The eye: shut to a slit while it's open (the core's looking instead); wide as it winds up
    this.eye.scale.set(1, vertexOpen(b) ? 0.15 : 1 + b.charge * 0.3, 1);
    // Hit: flashes white. Winding up (a ricochet, the flare), cracking: hot at the seams
    const flash = b.flash > 0;
    const hot = b.charge;
    if (flash) {
      this.plateMat.emissive.set('#ffffff');
      this.flashing = true;
    } else if (this.flashing || hot > 0 || this.plateMat.emissive.r > 0) {
      this.flashing = false;
      this.plateMat.emissive.copy(HOT).multiplyScalar(hot * 0.55);
    }
    this.seamMat.color.set('#1a2408').lerp(HOT, hot);
    this.coreMat.color.set('#ffffff').lerp(HOT, hot * 0.6);
    this.light.color.copy(LIME).lerp(HOT, hot);
    if (b.mode === 'dying') {
      // Its plates fall away, and it shrinks to a single point
      const k = Math.max(0.02, 1 - b.t / 2.4);
      this.roll.scale.setScalar(k);
      this.spring.visible = this.foot.visible = this.collar.visible = k > 0.5;
      this.root.visible = Math.floor(time * 20) % 2 === 0 || k < 0.3;
    } else {
      this.roll.scale.setScalar(1);
    }
    // Winding up (the flare, a ricochet, a bank): shaking
    if ((b.mode === 'burst' && !above && b.charge < 1) || ((b.mode === 'dash' || b.mode === 'bank') && b.charge > 0)) {
      const s = 0.05 + b.charge * 0.06;
      this.root.position.x += (Math.random() - 0.5) * s;
      this.root.position.z += (Math.random() - 0.5) * s;
    }
    // Dizzy: wobbling
    if (b.mode === 'dazed') this.ball.rotation.z = Math.sin(time * 6) * 0.25;
    else this.ball.rotation.z = 0;
    this.light.intensity = 5 + v.open * 9 + hot * 6;

    // Its shadow: hanging for a slam; on the last wall of a bank (and coming down off it)
    this.shadow.visible = (b.mode === 'slam' && v.vel.y === 0) || (b.mode === 'bank' && v.leg > v.walls && v.path.length > 0);
    if (this.shadow.visible) {
      this.shadow.position.set(v.target.x, v.floorY + 0.04, v.target.z);
      const pulse = 1 + Math.sin(time * 18) * 0.06;
      this.shadow.scale.setScalar(pulse);
    }
    v.waves.slice(0, WAVES).forEach((w, i) => {
      const m = this.waves[i];
      m.visible = true;
      m.position.set(w.centre.x, w.centre.y + 0.06, w.centre.z);
      // As wide as the band that hurts
      m.geometry.dispose();
      m.geometry = new THREE.RingGeometry(Math.max(0, w.r - VERTEX.waveBand), w.r + VERTEX.waveBand, 96);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - w.r / VERTEX.waveReach);
    });
    // The ricochet's line, leg by leg, on the floor (the first from where it is now)
    if (b.mode === 'dash' && v.path.length > 1) {
      const pts = [{ x: b.pos.x, z: b.pos.z }, ...v.path.slice(1)];
      const winding = b.charge > 0;
      this.legMat.opacity = winding ? 0.35 + 0.45 * b.charge * (0.75 + 0.25 * Math.sin(time * 30)) : 0.25;
      for (let i = 0; i < Math.min(LEGS, pts.length - 1); i++) {
        const a = pts[i], c = pts[i + 1];
        const dx = c.x - a.x, dz = c.z - a.z;
        const len = Math.hypot(dx, dz);
        if (len < 0.05) continue;
        const leg = this.legs[i];
        leg.visible = true;
        leg.position.set((a.x + c.x) / 2, v.floorY + 0.05 + i * 0.002, (a.z + c.z) / 2);
        leg.rotation.set(-Math.PI / 2, 0, -Math.atan2(dz, dx));
        leg.scale.set(len, VERTEX.radius * 1.6, 1);
      }
    }
    // A bank's springs: beams through the air, wall to wall (at the height of its middle), each with its
    // shadow on the floor; the ones it's done go
    if (b.mode === 'bank' && v.path.length > 1 && v.leg <= v.walls) {
      const winding = b.charge > 0;
      const pts = winding ? v.path : [b.pos, ...v.path.slice(v.leg)];
      const glow = winding ? 0.3 + 0.5 * b.charge * (0.75 + 0.25 * Math.sin(time * 30)) : 0.5;
      this.beamMat.opacity = glow;
      this.legMat.opacity = glow * 0.5;
      const r = VERTEX.radius;
      for (let i = 0; i < Math.min(LEGS, pts.length - 1); i++) {
        const a = pts[i], c = pts[i + 1];
        this.dir.set(c.x - a.x, c.y - a.y, c.z - a.z);
        const len = this.dir.length();
        if (len < 0.05) continue;
        const beam = this.beams[i];
        beam.visible = true;
        beam.position.set((a.x + c.x) / 2, (a.y + c.y) / 2 + r, (a.z + c.z) / 2);
        beam.quaternion.setFromUnitVectors(this.up, this.dir.divideScalar(len));
        beam.scale.set(1 + (winding ? 0 : 0.6), len, 1 + (winding ? 0 : 0.6));
        const flat = Math.hypot(c.x - a.x, c.z - a.z);
        if (flat < 0.05) continue;
        const leg = this.legs[i];
        leg.visible = true;
        leg.position.set((a.x + c.x) / 2, v.floorY + 0.05 + i * 0.002, (a.z + c.z) / 2);
        leg.rotation.set(-Math.PI / 2, 0, -Math.atan2(c.z - a.z, c.x - a.x));
        leg.scale.set(flat, 0.6, 1);
      }
    }
  }
}
