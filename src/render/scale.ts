// SCALE, drawn: a scale gizmo come to life. A pale cube with a single eye on its front, and three arms out of
// it like an editor's scale handles: red out to its right (X), green straight up (Y), blue out in front (Z),
// each ending in a solid cube of its colour, the handle. Everything about it is drawn at its size (1 small,
// SCALE.big at full height).
// Its tells:
//  - a slam: it rises, its arms drawing in, then drops; the ring rolls out from it (a low wall of fire, as every
//    shockwave that hurts is: src/render/shockring.ts);
//  - a sweep: it drops to its chin, its red arm runs out along the ground, and round it comes;
//  - the lance: a blue line on the ground to where you are; bright, it's made up its mind; then the arm's down it;
//  - a volley: the blue arm draws back, its handle glowing white, then it flings its cubes;
//  - act 2: it stands over the houses, and its handles come down as hammers (src/render/proportion.ts);
//  - act 3: tall as a tower, a long orange shadow where it'll land, and over it goes; or wide as a street, a red
//    band the way it's coming;
//  - a handle hit: it flashes white and shakes; broken, the arm snaps off to a stub, sparking;
//  - open (small; or stuck, in act 3): its arms pull in, its cube's seams glow, its eye wide open and red;
//  - act 4: a cube you could lose down a drain, and an arrow over it so you don't.
// Also its cubes in flight: small at first, growing as they fly (that's what it does to things).
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { EnemyShot } from '../game/enemies';
import { AXES, type Axis, SCALE, handlePos, scaleCentre, scaleOpen } from '../game/scale';
import { type Finish, ball, chamfer, paint, parts, plate, rod, turned, wear } from './armour';
import { HammerMeshes, armRod, handleBlock } from './proportion';
import { ShockRing } from './shockring';
import { throb } from './calm';

const AXIS_COLOUR: Record<Axis, string> = { x: '#ff4040', y: '#40e060', z: '#4080ff' };
const PALE = '#e8ecf4';
const CUBES = 12;

const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);

/** Where each arm points in its own terms (z: out in front, which is -z). */
const DIR: Record<Axis, THREE.Vector3> = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, -1) };

interface Arm {
  pivot: THREE.Group;
  shaft: THREE.Group;
  handle: THREE.Group;
  mat: THREE.MeshStandardMaterial;
  stub: THREE.Group;
  reach: number;
}

/** Its cube's faces: pale panels, ruled along every edge like a draughtsman's rule (it knows exactly how big it is). */
function ruled(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#e4e8f0'; g.fillRect(60, 60, 392, 392);
  g.strokeStyle = '#b8c0d0'; g.lineWidth = 5; g.strokeRect(60, 60, 392, 392);
  g.beginPath(); g.moveTo(60, 60); g.lineTo(0, 0); g.moveTo(452, 60); g.lineTo(512, 0); g.moveTo(60, 452); g.lineTo(0, 512); g.moveTo(452, 452); g.lineTo(512, 512); g.stroke();
  g.fillStyle = '#5a6478';
  for (let i = 0; i <= 32; i++) {
    const at = 16 + i * 15, l = i % 8 === 0 ? 34 : i % 4 === 0 ? 24 : 13;
    g.fillRect(at - 2, 0, 4, l); g.fillRect(at - 2, 512 - l, 4, l); g.fillRect(0, at - 2, l, 4); g.fillRect(512 - l, at - 2, l, 4);
  }
  g.font = 'bold 34px monospace';
  g.fillText('1 : 1', 338, 436);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class ScaleMesh {
  readonly root = new THREE.Group();
  /** At its size, turned to its yaw. */
  private readonly body = new THREE.Group();
  private readonly coreMat = paint(PALE, { rough: 0.75, metal: 0.2, worn: 0.6, bump: 0.6, emissive: '#ffffff', emissiveIntensity: 0 });
  private readonly faceMat = new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.25, emissive: '#ffffff', emissiveIntensity: 0 });
  private readonly seamMat = new THREE.MeshBasicMaterial({ color: '#ffa040', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly pupilMat = new THREE.MeshBasicMaterial({ color: '#ffe8a0' });
  private readonly pupil: THREE.Object3D;
  private readonly arms = {} as Record<Axis, Arm>;
  private readonly light = new THREE.PointLight('#ffb070', 0, 30, 1.6);
  private readonly rings: ShockRing[] = [];
  /** Tips the whole of it over (act 3); its yaw's inside. */
  private readonly tilt = new THREE.Group();
  private readonly hammers: HammerMeshes;
  /** The blue arm, out along its line; and where it (or the red arm, or the fall, or the wall) is going to be. */
  private readonly lance: THREE.Group;
  private readonly lanceHead: THREE.Group;
  private readonly mark: THREE.Mesh;
  private readonly markMat = new THREE.MeshBasicMaterial({ color: '#4080ff', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  /** Stretched: a handle on each end of it. */
  private readonly caps: THREE.Group[] = [];
  private readonly capMat = paint('#40e060', { rough: 0.7, emissive: '#40e060', emissiveIntensity: 0.6 });
  private readonly arrow: THREE.Mesh;
  private thud = 0;
  private readonly cubes: THREE.Mesh[] = [];
  private readonly world = new THREE.Group();
  private shake = 0;
  private spark = 0;

  /** `lit`: with its own light (the one that watches over the rim does without). */
  constructor(scene: THREE.Object3D, lit = true) {
    scene.add(this.root, this.world);
    this.root.visible = false;
    this.root.add(this.tilt);
    if (lit) this.root.add(this.light);
    this.tilt.add(this.body);
    this.hammers = new HammerMeshes(this.world);
    const blue = paint(AXIS_COLOUR.z, { rough: 0.7, emissive: AXIS_COLOUR.z, emissiveIntensity: 0.6 });
    this.lance = armRod(blue);
    this.lanceHead = handleBlock(blue);
    this.lanceHead.scale.setScalar(3.1);
    this.mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), this.markMat);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.1, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ff5a3a', depthTest: false, transparent: true }));
    this.arrow.renderOrder = 6;
    this.world.add(this.lance, this.lanceHead, this.mark, this.arrow);
    for (let i = 0; i < 2; i++) {
      const c = handleBlock(this.capMat);
      c.scale.setScalar(3);
      this.caps.push(c);
      this.tilt.add(c);
    }
    // The cube: a frame of beams and corner castings round six faces, each ruled along its edges and sunk in; seams that
    // glow round them when it's open; and an eye, a lens behind a slot
    this.faceMat.map = ruled();
    const mats: Finish = { pale: this.coreMat };
    for (const m of Object.values(wear(this.body, parts('scaleCube', (f) => {
      const sides: [number, number][] = [[0, 0], [0, Math.PI / 2], [0, Math.PI], [0, -Math.PI / 2], [Math.PI / 2, 0], [-Math.PI / 2, 0]];
      f.put('dark', new THREE.BoxGeometry(1.8, 1.8, 1.8));
      sides.forEach(([rx, ry], i) => f.at(0, 0, 0, () => {
        for (let k = 0; k < 4; k++) f.at(0, 0, 0, () => {
          f.put('pale', chamfer(1.36, 0.22, 0.2, 0.045), 0, 0.89, -0.91).put('steel', chamfer(0.5, 0.07, 0.05, 0.02), 0, 0.86, -1.0);
          for (const x of [-0.5, 0.5]) f.put('chrome', rod(0.028, 0.03, 6), x, 0.89, -1.012, Math.PI / 2);
          f.put('pale', plate([[-0.13, -0.13], [0.13, -0.13], [0.13, 0.13], [-0.13, 0.13]], 0.05, 0.02), 0.56, 0.56, -0.96, 0, 0, Math.PI / 4);
        }, 0, 0, (k * Math.PI) / 2);
        // (where an arm goes in: its right, its top, its front)
        if (i === 3 || i === 4 || i === 0) f.put('steel', turned([[0.2, -0.04], [0.42, -0.04], [0.45, 0], [0.42, 0.08], [0.3, 0.12], [0.2, 0.12]], 28), 0, i ? 0 : -0.45, -0.95, -Math.PI / 2, 0, 0, i ? 1 : 0.8);
        if (i === 2) { f.put('frame', chamfer(1.1, 0.9, 0.12, 0.04), 0, 0, -0.98).grille(0.8, 0.6, 7, 0, 0, -1.05); }
      }, rx, ry));
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) f.put('steel', chamfer(0.34, 0.34, 0.34, 0.08), x * 0.85, y * 0.85, z * 0.85).put('pale', ball(0.075, 10), x * 0.985, y * 0.985, z * 0.985);
      // The eye's socket
      f.put('frame', plate([[-0.76, -0.3], [0.76, -0.3], [0.82, 0], [0.76, 0.42], [-0.76, 0.42], [-0.82, 0]], 0.12, 0.03), 0, 0.4, -1.0).put('pale', chamfer(1.5, 0.12, 0.16, 0.04, { tx: 0.9 }), 0, 0.86, -1.08).put('dark', chamfer(1.3, 0.5, 0.06, 0.02), 0, 0.44, -1.05);
      f.twice(() => f.put('steel', chamfer(0.12, 0.56, 0.1, 0.03), 0.7, 0.43, -1.07));
    }, 0.5), mats))) m.castShadow = true;
    const ruler = new THREE.PlaneGeometry(1.62, 1.62).rotateY(Math.PI).translate(0, 0, -0.93);
    for (const [rx, ry] of [[0, Math.PI / 2], [0, Math.PI], [0, -Math.PI / 2], [0, 0], [Math.PI / 2, 0], [-Math.PI / 2, 0]]) { const m = new THREE.Mesh(ruler, this.faceMat); m.rotation.set(rx, ry, 0); this.body.add(m); }
    const seams = new THREE.Mesh(new THREE.BoxGeometry(2.06, 2.06, 2.06), this.seamMat);
    this.body.add(seams);
    this.pupil = new THREE.Group();
    wear(this.pupil, parts('scalePupil', (f) => f.put('steel', turned([[0.2, -0.04], [0.25, -0.04], [0.26, 0.03], [0.22, 0.05], [0.19, 0.02]], 28), 0, 0, 0, -Math.PI / 2).put('pupil', new THREE.CircleGeometry(0.2, 28).rotateY(Math.PI), 0, 0, 0.0).put('dark', new THREE.RingGeometry(0.07, 0.1, 24).rotateY(Math.PI), 0, 0, -0.008), 0.5), { pupil: this.pupilMat });
    this.pupil.position.set(0, 0.43, -1.1);
    this.body.add(this.pupil);
    // Three arms and their handles
    for (const a of AXES) {
      const pivot = new THREE.Group();
      const mat = paint(AXIS_COLOUR[a], { rough: 0.7, metal: 0.3, worn: 0.9, emissive: AXIS_COLOUR[a], emissiveIntensity: 0.35 });
      const shaft = new THREE.Group(), rodded = armRod(mat), handle = handleBlock(mat), stub = new THREE.Group();
      rodded.scale.set(0.36, SCALE.arm, 0.36);
      rodded.position.y = -SCALE.arm / 2;
      shaft.add(rodded);
      handle.scale.setScalar(SCALE.handle * 2);
      // (snapped off: a torn sleeve, wires)
      wear(stub, parts('scaleStub', (f) => { f.put('steel', turned([[0.1, -0.3], [0.2, -0.3], [0.2, 0.1], [0.13, 0.16], [0.1, 0.1]], 9)); f.round(5, (i) => f.bar('rubber', [0.06, 0.05, 0], [0.1 + 0.03 * i, 0.3 + (i % 3) * 0.08, 0.02 * i], 0.014)); }, 0.5));
      // Lay each along its axis from the cube's face
      const d = DIR[a];
      const reach = SCALE.core + SCALE.arm;
      shaft.position.copy(d).multiplyScalar(SCALE.core + SCALE.arm / 2);
      stub.position.copy(d).multiplyScalar(SCALE.core + 0.3);
      handle.position.copy(d).multiplyScalar(reach);
      if (a === 'x') {
        shaft.rotation.z = Math.PI / 2;
        stub.rotation.z = -Math.PI / 2;
      }
      if (a === 'z') {
        shaft.rotation.x = Math.PI / 2;
        stub.rotation.x = -Math.PI / 2;
      }
      stub.visible = false;
      pivot.add(shaft, handle, stub);
      this.body.add(pivot);
      this.arms[a] = { pivot, shaft, handle, mat, stub, reach };
    }
    // Its rings (a few at once)
    for (let i = 0; i < 6; i++) this.rings.push(new ShockRing(this.world));
    // Its cubes in flight
    const cubeGeo = chamfer(1, 1, 1, 0.09);
    for (let i = 0; i < CUBES; i++) {
      const m = new THREE.Mesh(cubeGeo, paint(AXIS_COLOUR[AXES[i % 3]], { rough: 0.7, emissive: AXIS_COLOUR[AXES[i % 3]], emissiveIntensity: 0.4 }));
      m.visible = false;
      m.castShadow = true;
      this.world.add(m);
      this.cubes.push(m);
    }
  }

  /** A handle broke: a jolt. */
  jolt(): void {
    this.shake = 0.5;
    this.spark = 1;
  }
  /** Something of it's just landed (or been knocked): a smaller one. */
  thump(): void {
    this.thud = 1;
  }

  sync(b: Boss | null, time: number, dt: number, shots: readonly EnemyShot[]): void {
    const s = b?.scale;
    // Cubes in flight (they grow as they go)
    const mine = s ? shots.filter((k) => k.look === 'block') : [];
    this.cubes.forEach((m, i) => {
      const k = mine[i];
      m.visible = !!k;
      if (!k) return;
      const age = Math.max(0, 1 - k.life / 2.4);
      m.position.set(k.pos.x, k.pos.y, k.pos.z);
      m.scale.setScalar(0.5 + age * 1.6);
      m.rotation.set(time * 3 + i, time * 2.3 + i * 0.7, 0);
    });
    if (!b || !s || b.mode === 'dormant' || b.mode === 'dead') {
      this.root.visible = false;
      this.rings.forEach((r) => r.hide());
      this.light.intensity = 0;
      this.lance.visible = this.lanceHead.visible = this.mark.visible = this.arrow.visible = false;
      this.hammers.sync([], null, time);
      return;
    }
    this.root.visible = true;
    this.shake = damp(this.shake, 0, 6, dt);
    this.spark = damp(this.spark, 0, 3, dt);
    const size = s.size;
    const jx = (Math.random() - 0.5) * this.shake * 0.3 * size, jz = (Math.random() - 0.5) * this.shake * 0.3 * size;
    this.thud = damp(this.thud, 0, 5, dt);
    this.root.position.set(b.pos.x + jx, b.pos.y + s.lift * 1.2 * size - this.thud * 0.2, b.pos.z + jz);
    // Out of proportion (act 3): tall, or wide, about its foot
    const G = SCALE.giant, half = SCALE.core * size;
    const tall = 1 + s.tall * (G.topple.length / (2 * half) - 1), wide = 1 + s.wide * (G.wall.half / half - 1);
    const squash = 1 + s.wide * ((G.wall.high * 1.15) / (2 * half) - 1), thin = 1 + s.wide * (G.wall.thick / half - 1);
    const pulled = Math.max(s.tall, s.wide);
    // (over it goes: up turned toward the way it's falling)
    if (s.topple) {
      const swing = s.over * Math.PI * 0.5;
      this.tilt.quaternion.setFromAxisAngle(new THREE.Vector3(s.topple.z, 0, -s.topple.x), swing);
      this.tilt.position.y = Math.sin(swing) * half; // (it lies on its side, not through the ground)
    } else {
      this.tilt.quaternion.identity();
      this.tilt.position.y = 0;
    }
    const float = SCALE.float * size * (1 - s.low) + s.low;
    this.body.position.y = float + (half * tall * squash - float) * pulled;
    // Dashing: it leans in
    const lean = b.mode === 'dash' ? 0.35 : 0;
    this.body.rotation.order = 'YXZ';
    this.body.rotation.x = damp(this.body.rotation.x, -lean, 10, dt);
    this.body.rotation.y = b.mode === 'dying' ? time * 6 : b.yaw;
    this.body.scale.set(size * wide, size * tall * squash, size * thin);
    this.caps.forEach((c, i) => {
      c.visible = pulled > 0.15;
      if (!c.visible) return;
      const e = i ? -1 : 1;
      if (s.wide > 0) c.position.set(Math.cos(b.yaw) * e * half * wide, this.body.position.y, -Math.sin(b.yaw) * e * half * wide);
      else c.position.set(0, i ? -10 : 2 * half * tall + 1, 0);
      this.capMat.color.set(s.wide > 0 ? AXIS_COLOUR.x : AXIS_COLOUR.y);
      this.capMat.emissive.copy(this.capMat.color);
    });
    // Arms: drawn in as it rises to slam, or shrinks; the blue one draws back for a volley; the red one runs out
    // for a sweep. (Act 2, they're hammers; stretched, they're the handles on its ends)
    const open = scaleOpen(b) && (s.act !== 3 || s.stuck);
    const pull = Math.max(s.lift * 0.35, open && s.act !== 3 ? 0.25 : 0);
    const out = (s.reach * (SCALE.sweep.reach - (SCALE.arm + SCALE.core) * size)) / size;
    for (const a of AXES) {
      const arm = this.arms[a];
      const gone = s.handles[a] <= 0;
      arm.pivot.visible = s.act !== 2 && pulled < 0.15 && !(a === 'z' && !!s.lance && s.lance.k > 0);
      arm.shaft.visible = arm.handle.visible = !gone;
      arm.stub.visible = gone;
      const back = a === 'z' && !s.lance ? s.wind * 0.6 : 0;
      arm.pivot.position.copy(DIR[a]).multiplyScalar(-(pull + back) * SCALE.arm * 0.5);
      if (a === 'x') {
        arm.handle.position.x = arm.reach + out;
        arm.shaft.scale.y = 1 + out / SCALE.arm;
        arm.shaft.position.x = SCALE.core + (SCALE.arm + out) / 2;
      }
      const hot = a === 'z' ? s.wind : a === 'x' ? s.reach * 0.8 : 0;
      arm.mat.emissiveIntensity = 0.35 + hot * 1.2 + (b.flash > 0 ? 1.5 : 0) + Math.sin(time * 5 + AXES.indexOf(a)) * 0.1;
    }
    this.hammers.sync(s.hammers, s.act === 2 ? scaleCentre(b) : null, time, b.flash > 0 ? 1 : 0);
    // The blue arm down its line
    const l = s.lance, c = scaleCentre(b);
    this.lance.visible = this.lanceHead.visible = !!l && l.k > 0;
    if (l && l.k > 0) {
      const tip = handlePos(b, 'z'), from = new THREE.Vector3(c.x, c.y, c.z), to = new THREE.Vector3(tip.x, tip.y, tip.z), d = to.clone().sub(from), n = d.length() || 1;
      this.lance.position.copy(from);
      this.lance.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      this.lance.scale.set(1.3, n, 1.3);
      this.lanceHead.position.copy(to);
      this.lanceHead.rotation.y = b.yaw;
    }
    // Where it's going to be: the lance's line, the red arm's, the tower's shadow, the wall's way
    const mark = (colour: string, opacity: number, x: number, z: number, dx: number, dz: number, long: number, across: number) => {
      this.mark.visible = true;
      this.markMat.color.set(colour);
      this.markMat.opacity = opacity;
      this.mark.position.set(x, s.floorY + 0.08, z);
      this.mark.rotation.y = Math.atan2(dx, dz);
      this.mark.scale.set(across, 1, long);
    };
    this.mark.visible = false;
    if (l && l.k < 1 && b.mode === 'lunge') {
      const dx = l.to.x - c.x, dz = l.to.z - c.z, d = Math.hypot(dx, dz);
      mark(l.locked ? '#a0c8ff' : AXIS_COLOUR.z, l.locked ? 0.75 : 0.4, c.x, c.z, dx, dz, d, SCALE.lance.wide * 2 * (l.locked ? 1 : 0.4));
    } else if (b.mode === 'sweep' && s.reach > 0) mark(AXIS_COLOUR.x, 0.45 * s.reach, b.pos.x, b.pos.z, Math.cos(b.yaw), -Math.sin(b.yaw), SCALE.sweep.reach, 2.6);
    else if (s.topple && s.over < 1) mark('#ff7a20', 0.4 + 0.25 * throb(time, 26), b.pos.x, b.pos.z, s.topple.x, s.topple.z, G.topple.length, G.topple.half * 2);
    else if (b.mode === 'press' && s.wide > 0 && !s.stuck) mark('#ff3020', 0.22 + 0.14 * throb(time, 22), b.pos.x, b.pos.z, s.way.x, s.way.z, Math.max(1, 58 - ((b.pos.x - (s.min.x + s.max.x) / 2) * s.way.x + (b.pos.z - (s.min.z + s.max.z) / 2) * s.way.z + 29)), G.wall.half * 2);
    // Act 4: here it is
    this.arrow.visible = s.act === 4 && b.mode === 'hunt';
    this.arrow.position.set(b.pos.x, s.floorY + 2.1 + Math.sin(time * 7) * 0.25, b.pos.z);
    this.arrow.rotation.y = time * 3;
    // Its cube: white flash when hit; seams and eye blaze when it's open
    this.faceMat.emissiveIntensity = this.coreMat.emissiveIntensity = b.flash > 0 ? 0.9 : open ? 0.15 + 0.1 * Math.sin(time * 12) : 0;
    this.seamMat.opacity = open ? 0.35 + 0.25 * Math.sin(time * 10) : this.spark * 0.6;
    this.pupilMat.color.set(open ? '#ff4030' : '#ffe8a0');
    this.pupil.scale.setScalar(open ? 1.5 : 1);
    this.pupil.position.x = Math.sin(time * 0.9) * 0.18;
    this.light.position.set(0, SCALE.float * size, 0);
    this.light.intensity = s.act === 2 ? 0 : open ? 6 : 2 + this.spark * 8;
    this.light.distance = 12 + size * 6;
    // Its rings
    this.rings.forEach((g, i) => {
      const w = s.rings[i];
      if (!w || w.r <= 0) return g.hide();
      g.show(w.centre, w.r, s.act === 2 ? SCALE.huge.ring.max : SCALE.slam.ringMax, 0.9, time, { x0: s.min.x - 1, x1: s.max.x + 1, z0: s.min.z - 1, z1: s.max.z + 1 });
    });
  }
}
