// VERTEX, drawn: a ball of twenty lime plates (an icosahedron; each its own piece of armour, three petals round a hub on a
// dark frame, seams between) with a joint and a light at every corner, one bright eye in a socket on the front plate, and inside, the point it really is: a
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
import { type Finish, ball, chamfer, hoop, hose, paint, parts, pipe, plate, rod, turned, wear } from './armour';
import { ShockRing } from './shockring';
import { throb } from './calm';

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
  private readonly joints: THREE.InstancedMesh;
  private readonly nodeDirs: THREE.Vector3[] = [];
  private readonly core: THREE.Mesh;
  private readonly inner: THREE.Mesh;
  private readonly coreMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  private readonly halo: THREE.Mesh;
  private readonly haloMat = new THREE.MeshBasicMaterial({ color: '#e8ff9a', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly eye: THREE.Group;
  private readonly spring: THREE.Mesh;
  private readonly foot: THREE.Group;
  private readonly collar: THREE.Group;
  private readonly light = new THREE.PointLight(LIME, 6, 10);
  private readonly shadow: THREE.Group;
  private readonly waves: ShockRing[] = [];
  private readonly legs: THREE.Mesh[] = [];
  private readonly beams: THREE.Mesh[] = [];
  private readonly beamMat = new THREE.MeshBasicMaterial({ color: HOT, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly dir = new THREE.Vector3();
  private readonly legMat = new THREE.MeshBasicMaterial({ color: HOT, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly m4 = new THREE.Matrix4();
  private readonly q4 = new THREE.Quaternion();
  private flashing = false;
  /** 0..1: its spring tucked up inside (rolling on a ricochet). */
  private tuck = 0;
  private last = -1;

  constructor(scene: THREE.Object3D) {
    const r = VERTEX.radius;
    this.plateMat = paint('#93bf1e', { metal: 0.35, rough: 0.75, worn: 0.8 });
    const mats: Finish = { shell: this.plateMat };
    this.seamMat = new THREE.MeshBasicMaterial({ color: '#1a2408' });
    mats.seam = this.seamMat;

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

    // (a face: from its middle to a corner, and to the middle of a side)
    const R = r * 0.607, side = R / 2, turnTo = (a: number, q: number): [number, number] => [Math.cos(a) * q, Math.sin(a) * q];
    const facePlate = (eyed: boolean) => parts(eyed ? 'vertexEye' : 'vertexFace', (f) => {
      const tri = (q: number) => [0, 1, 2].flatMap((i) => [turnTo((i * 2 * Math.PI) / 3 - 0.07, q), turnTo((i * 2 * Math.PI) / 3 + 0.07, q)]);
      f.put('frame', plate(tri(R * 0.93), 0.09, 0.02), 0, 0, -0.09).put('seam', plate(tri(R * 0.8), 0.02, 0.004), 0, 0, -0.035);
      for (let i = 0; i < 3; i++) f.at(0, 0, 0, () => {
        // A petal: out to its corner, bevelled deep, a second plate and a vent on it, bolts down its edges
        const q = eyed ? 0.38 : 0.2, w = side * 0.88;
        f.put('shell', plate([[q * 0.9, 0], turnTo(0.75, eyed ? 0.36 : 0.22), [w * 0.62, w * 0.98], [R * 0.86, 0.045], [R * 0.86, -0.045], [w * 0.62, -w * 0.98], turnTo(-0.75, eyed ? 0.36 : 0.22)], 0.08, 0.026), 0, 0, 0);
        f.put('shell', plate([[R * 0.44, 0.1], [R * 0.72, 0.045], [R * 0.72, -0.045], [R * 0.44, -0.1]], 0.05, 0.016), 0, 0, 0.04).put('dark', new THREE.BoxGeometry(0.02, 0.1, 0.01), R * 0.52, 0, 0.066).put('dark', new THREE.BoxGeometry(0.02, 0.075, 0.01), R * 0.57, 0, 0.066);
        for (const y of [-1, 1]) f.put('steel', rod(0.018, 0.03, 8), w * 0.66, y * w * 0.72, 0.045, Math.PI / 2);
      }, 0, 0, (i * 2 * Math.PI) / 3);
      if (eyed) f.put('steel', turned([[0.24, -0.06], [0.36, -0.06], [0.37, 0.05], [0.34, 0.1], [0.3, 0.12], [0.285, 0.1], [0.27, 0.0]], 36), 0, 0, 0.02, Math.PI / 2).round(8, () => f.put('chrome', rod(0.016, 0.03, 8), 0, 0.33, 0.12, Math.PI / 2)).put('dark', new THREE.CircleGeometry(0.29, 32), 0, 0, 0.01);
      else f.put('steel', turned([[0, 0.07], [0.07, 0.07], [0.09, 0.05], [0.13, 0.04], [0.15, 0.01], [0.15, -0.04], [0, -0.04]].reverse() as [number, number][], 6), 0, 0, 0.02, Math.PI / 2).put('seam', rod(0.045, 0.02, 12), 0, 0, 0.094, Math.PI / 2);
    });
    let eyePlate: THREE.Group | null = null;
    for (const f of faces) {
      const c = centroid(f);
      const n = c.clone().normalize();
      const u = f.a.clone().sub(c).normalize();
      const w = new THREE.Vector3().crossVectors(n, u);
      const plate = new THREE.Group();
      for (const m of Object.values(wear(plate, facePlate(f === best), mats))) m.castShadow = true;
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
    this.inner = inner;
    // (and round it, what works it: coils, and struts out to the corners)
    wear(this.roll, parts('vertexWorks', (f) => {
      for (const [x, z] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) f.put('steel', hoop(r * 0.74, 0.035, 44), 0, 0, 0, x, 0, z);
      for (let i = 0; i < 12; i++) { const a = i * 2.4, y = 1 - (i + 0.5) / 6, q = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q); f.bar('frame', d.clone().multiplyScalar(r * 0.7).toArray() as [number, number, number], d.multiplyScalar(r * 0.84).toArray() as [number, number, number], 0.06, 10); }
    }), mats);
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
    this.nodes = new THREE.InstancedMesh(ball(0.05, 12), new THREE.MeshBasicMaterial({ color: '#f8ffd0' }), this.nodeDirs.length);
    this.joints = new THREE.InstancedMesh(turned([[0.045, 0.06], [0.1, 0.02], [0.13, -0.04], [0.12, -0.12], [0, -0.12]].reverse() as [number, number][], 10), paint('#7d848d', { metal: 0.85, rough: 0.7 }), this.nodeDirs.length);
    this.roll.add(this.nodes, this.joints);
    // The core: the point it is
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), this.coreMat);
    this.halo = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), this.haloMat);
    this.roll.add(this.core, this.halo);
    // The eye, on the front plate
    this.eye = new THREE.Group();
    const iris = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.235, 40, 1), new THREE.MeshBasicMaterial({ color: '#f6ffd8' }));
    const lash = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.215, 40), new THREE.MeshBasicMaterial({ color: '#5a7a10' })), pupil = new THREE.Mesh(new THREE.CircleGeometry(0.03, 16), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    lash.position.z = 0.004;
    this.eye.add(iris, lash, pupil);
    this.eye.position.z = 0.05;
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.4, 28, 10, 0, Math.PI * 2, 0, 0.8).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d8ffa0', roughness: 0.03, metalness: 0.2, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 2.5 }));
    lens.position.z = -0.17;
    eyePlate!.children[0].add(lens);
    eyePlate!.children[0].add(this.eye);
    this.ball.add(this.roll);

    // The spring: a heavy coil, a collar up into the ball, a foot plate with bolts
    const coil = new THREE.CatmullRomCurve3(
      Array.from({ length: 61 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2 * 5;
        return new THREE.Vector3(Math.cos(a) * 0.4, i / 60, Math.sin(a) * 0.4);
      }),
    );
    this.spring = new THREE.Mesh(new THREE.TubeGeometry(coil, 220, 0.075, 10), paint('#a4acb6', { metal: 0.9, rough: 0.6, worn: 0.3, bump: 0.2 }));
    this.spring.castShadow = true;
    this.foot = new THREE.Group();
    for (const m of Object.values(wear(this.foot, parts('vertexFoot', (f) => {
      f.put('frame', turned([[0, 0.02], [0.6, 0.02], [0.66, 0.05], [0.64, 0.1], [0.5, 0.13], [0.48, 0.17], [0.3, 0.17], [0.28, 0.22], [0, 0.22]], 36)).put('steel', pipe(0.5, 0.05, 0.05, 36), 0, 0.15, 0);
      f.round(6, () => f.put('shell', chamfer(0.3, 0.12, 0.34, 0.04, { tx: 0.6, tz: 0.55, sz: 0.06 }), 0, 0.08, -0.62).put('rubber', chamfer(0.28, 0.05, 0.3, 0.015), 0, 0.025, -0.64).put('chrome', rod(0.035, 0.05, 6), 0, 0.17, -0.42));
    }), mats))) m.castShadow = true;
    this.collar = new THREE.Group();
    wear(this.collar, parts('vertexCollar', (f) => {
      f.put('frame', turned([[0.3, -0.12], [0.5, -0.12], [0.54, -0.08], [0.52, 0], [0.4, 0.06], [0.36, 0.14], [0.3, 0.14]], 36));
      f.round(8, () => f.put('steel', chamfer(0.1, 0.12, 0.08, 0.02), 0, -0.05, -0.51)).put('rubber', hose([[0.3, -0.1, -0.2], [0.44, -0.3, -0.2], [0.3, -0.5, 0]], 0.02, 10));
    }), mats);
    this.root.add(this.ball, this.spring, this.foot, this.collar, this.light);

    // Its shadow before a slam: a dark disc with a red edge
    this.shadow = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.45, depthWrite: false }));
    const edge = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.4, 32), new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.9, depthWrite: false }));
    for (const o of [disc, edge]) o.rotation.x = -Math.PI / 2;
    this.shadow.add(disc, edge);
    this.shadow.visible = false;

    for (let i = 0; i < WAVES; i++) this.waves.push(new ShockRing(scene));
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
      this.m4.makeRotationFromQuaternion(this.q4.setFromUnitVectors(this.up, d)).setPosition(d.x * r * (0.95 + open * 0.72), d.y * r * (0.95 + open * 0.72), d.z * r * (0.95 + open * 0.72));
      this.joints.setMatrixAt(i, this.m4);
    }
    this.nodes.instanceMatrix.needsUpdate = this.joints.instanceMatrix.needsUpdate = true;
    // The core: blazing when it's open
    this.inner.scale.setScalar(1 - Math.min(1, open * 1.6) * 0.7);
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
    for (const w of this.waves) w.hide();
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
      // (winding itself up, and going off: src/render/finale.ts)
      this.roll.scale.setScalar(1);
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
      const pulse = 1 + throb(time, 18) * 0.06;
      this.shadow.scale.setScalar(pulse);
    }
    // (As wide as the band that hurts)
    v.waves.slice(0, WAVES).forEach((w, i) => this.waves[i].show(w.centre, w.r, VERTEX.waveReach, VERTEX.waveBand, time));
    // The ricochet's line, leg by leg, on the floor (the first from where it is now)
    if (b.mode === 'dash' && v.path.length > 1) {
      const pts = [{ x: b.pos.x, z: b.pos.z }, ...v.path.slice(1)];
      const winding = b.charge > 0;
      this.legMat.opacity = winding ? 0.35 + 0.45 * b.charge * (0.75 + 0.25 * throb(time, 30)) : 0.25;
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
      const glow = winding ? 0.3 + 0.5 * b.charge * (0.75 + 0.25 * throb(time, 30)) : 0.5;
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
