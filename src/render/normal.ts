// NORMAL, drawn: a surface normal come to life, huge (drawn NORMAL.scale times its model's size), its head
// up near the ceiling of its hall. It stands on a heavy hex base, a slab of
// armour with a core in its middle under six plates; out of that rises its arrow, a segmented shaft with
// light in the joints and armour down its back, and on top a big four-sided arrowhead with a slit of an eye
// and a glowing tip. Its head is on a hinge: it swings round to point at what it means, at you for a volley,
// along a strip of floor for a band (and that's the way down there next).
// Its tells:
//  - a volley: its head's tip and eye heat up from violet to gold, and it leans back; it kicks as it fires;
//  - a band: its head swings round to point along the strip, the eye's slit gold;
//  - a slam: its base glows hot, plate by plate, and it crouches; it hops and comes down on it;
//  - pointing at a wall: its whole arrow leans that way, gold from tip to base (that's down, next);
//  - its hall turning: round it goes with it, stuck to what was the floor; then it hangs off the wall, straining;
//  - off its feet (a weight, or its own plumb): it lies along the floor, its base's plates thrown open, its core
//    blazing, the armour down its back split and glowing;
//  - falling: under you, its head up at you, all of it lit and open.
// Also its shockwave, the floor rippling out from a slam.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { NORMAL, normalOpen } from '../game/normal';
import type { RoomState } from '../game/turn';
import { type Finish, ball, chamfer, hose, paint, parts, plate, rod, turned, wear } from './armour';
import { turnNow } from './turn';
import { beat } from './calm';

const VIOLET = '#b080ff';
const YELLOW = '#ffe060';
const HOT = '#ff8a3a';
const WAVES = 2;
/** The shaft's segments (base of each), each this long; then the head. */
const SEGS = [0.9, 1.75, 2.6];
const SEG_LEN = 0.75;
const HEAD_Y = 3.55;
const HEAD_LEN = 1.6;
const HEAD_R = 1.05;
const BACK = 4;

const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);
const Y = new THREE.Vector3(0, 1, 0);

export class NormalMesh {
  readonly root = new THREE.Group();
  /** Pivots at its base: turned to its up (and its yaw), squashed and leant. */
  private readonly body = new THREE.Group();
  private readonly lean = new THREE.Group();
  private readonly hull: THREE.MeshStandardMaterial;
  private readonly dark: THREE.MeshStandardMaterial;
  private readonly glow: THREE.MeshBasicMaterial;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly coreMat: THREE.MeshBasicMaterial;
  private readonly baseGlow: THREE.MeshBasicMaterial;
  private readonly backMat: THREE.MeshBasicMaterial;
  /** On its hinge at the top of the shaft. */
  private readonly head = new THREE.Group();
  private readonly tip: THREE.Mesh;
  private readonly core: THREE.Mesh;
  private readonly plates: THREE.Group[] = [];
  private readonly backs: THREE.Group[] = [];
  private readonly fins: THREE.Group[] = [];
  private readonly joints: THREE.Mesh[] = [];
  private readonly light: THREE.PointLight;
  private readonly waves: THREE.Group[] = [];
  private readonly pose = { squash: 1, lean: 0, open: 0, back: 0, heat: 0, lift: 0 };
  private readonly aim = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();
  private last = 0;
  private kick = 0;
  private slam = 0;
  private flash = 0;
  private yaw = 0;
  private going = false;
  private readonly held = new THREE.Quaternion();

  constructor(scene: THREE.Object3D) {
    this.hull = paint('#6d4cc0', { metal: 0.4, rough: 0.7, worn: 0.8 });
    this.dark = paint('#2a2340', { metal: 0.7, rough: 0.75, worn: 0.5 });
    this.glow = new THREE.MeshBasicMaterial({ color: VIOLET });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: VIOLET });
    this.coreMat = new THREE.MeshBasicMaterial({ color: VIOLET });
    this.baseGlow = new THREE.MeshBasicMaterial({ color: VIOLET });
    this.backMat = new THREE.MeshBasicMaterial({ color: '#3a2a60' });
    const mats: Finish = { hull: this.hull, frame: this.dark, glow: this.glow, eye: this.eyeMat, base: this.baseGlow, back: this.backMat };

    // The base: a heavy hex casting, stepped, lit round the rim, clamps at its corners, the core in a well under six plates
    wear(this.body, parts('normalBase', (f) => {
      f.put('frame', turned([[0.62, 0.0], [1.62, 0.0], [1.7, 0.06], [1.66, 0.2], [1.5, 0.26], [1.5, 0.36], [1.42, 0.5], [0.7, 0.5], [0.62, 0.4]], 6), 0, 0, 0, 0, Math.PI / 6).put('frame', rod(0.7, 0.12, 24), 0, 0.12, 0);
      f.put('base', turned([[1.4, 0.28], [1.53, 0.28], [1.53, 0.34], [1.4, 0.34]], 6), 0, 0, 0, 0, Math.PI / 6);
      f.round(6, () => {
        f.put('hull', chamfer(0.62, 0.3, 0.34, 0.07, { tx: 0.7, tz: 0.6, sz: 0.05 }), 0, 0.15, -1.52).put('chrome', rod(0.05, 0.08, 8), -0.2, 0.32, -1.46).put('chrome', rod(0.05, 0.08, 8), 0.2, 0.32, -1.46);
        f.at(0, 0, 0, () => { f.put('steel', rod(0.1, 0.4, 14), 0, 0.2, -1.62).put('steel', chamfer(0.5, 0.1, 0.24, 0.03), 0, 0.05, -1.68).piston([0, 0.42, -1.3], [0, 0.3, -1.62], 0.05); }, 0, Math.PI / 6, 0);
      });
      f.round(12, () => f.put('steel', chamfer(0.09, 0.16, 0.12, 0.02), 0, 0.44, -0.66));
    }, 0.6), mats);
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), this.coreMat);
    this.core.position.y = 0.55;
    this.body.add(this.core);
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      g.rotation.y = (i / 6) * Math.PI * 2;
      const hinge = new THREE.Group();
      hinge.position.set(0, 0.5, 1.15);
      wear(hinge, parts('normalPetal', (f) => {
        f.put('frame', plate([[-0.62, 0], [0.62, 0], [0.2, -0.98], [-0.2, -0.98]], 0.1, 0.02), 0, 0.03, 0, -Math.PI / 2, 0, 0, [1, -1, 1]);
        f.put('hull', plate([[-0.55, -0.06], [0.55, -0.06], [0.36, -0.5], [-0.36, -0.5]], 0.09, 0.03), 0, 0.12, 0, -Math.PI / 2, 0, 0, [1, -1, 1]).put('hull', plate([[-0.31, -0.56], [0.31, -0.56], [0.15, -0.92], [-0.15, -0.92]], 0.09, 0.03), 0, 0.12, 0, -Math.PI / 2, 0, 0, [1, -1, 1]);
        f.put('base', new THREE.BoxGeometry(0.44, 0.03, 0.03), 0, 0.13, -0.53).put('steel', rod(0.05, 1.0, 12), 0, 0.02, 0.02, 0, 0, Math.PI / 2);
        for (const x of [-0.36, 0.36]) f.put('chrome', rod(0.03, 0.05, 8), x, 0.17, -0.16);
      }, 0.6), mats);
      g.add(hinge);
      this.body.add(g);
      this.plates.push(hinge);
    }
    this.body.add(this.lean);

    // The shaft: segments, light in the joints
    for (const y of SEGS) {
      const seg = new THREE.Group();
      seg.position.y = y;
      wear(seg, parts('normalSegment', (f) => {
        f.put('frame', turned([[0, 0], [0.33, 0], [0.38, 0.04], [0.38, 0.13], [0.33, 0.18], [0.22, 0.2], [0.2, SEG_LEN - 0.06], [0.25, SEG_LEN], [0, SEG_LEN]], 24));
        f.round(4, () => f.put('hull', chamfer(0.3, SEG_LEN * 0.68, 0.12, 0.04, { tx: 0.8, tz: 0.7, sz: 0.03 }), 0, SEG_LEN * 0.57, -0.23).put('steel', rod(0.022, SEG_LEN * 0.8, 8), 0.19, SEG_LEN * 0.55, -0.19), Math.PI / 4);
        f.round(8, () => f.put('chrome', rod(0.022, 0.04, 6), 0, 0.085, -0.385, Math.PI / 2));
      }, 0.6), mats);
      const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 8), this.glow);
      joint.position.y = y + SEG_LEN + 0.05;
      this.lean.add(seg, joint);
      this.joints.push(joint);
    }
    // Armour down its back (+x): plates that split open on hinges, glowing underneath
    const under = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 0.5), this.backMat);
    under.position.set(0.27, 2.2, 0);
    this.lean.add(under);
    for (let i = 0; i < BACK; i++) {
      for (const side of [-1, 1]) {
        const hinge = new THREE.Group();
        hinge.position.set(0.3, 1.0 + i * 0.65 + 0.3, side * 0.28);
        wear(hinge, parts('normalBack', (f) => f.put('hull', chamfer(0.13, 0.56, 0.3, 0.035), 0.05, 0, 0).put('hull', chamfer(0.08, 0.3, 0.18, 0.025), 0.12, 0.05, 0).put('steel', chamfer(0.05, 0.05, 0.2, 0.012), 0.12, -0.19, 0), 0.6), mats);
        for (const o of hinge.children) o.position.z = -side * 0.15;
        hinge.userData.side = side;
        this.lean.add(hinge);
        this.backs.push(hinge);
      }
    }

    // Fins at the foot of the shaft
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      g.rotation.y = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const pivot = new THREE.Group();
      pivot.position.set(0.25, 1.2, 0);
      wear(pivot, parts('normalFin', (f) => f.put('hull', plate([[0, -0.15], [0.9, -0.6], [0.94, -0.42], [0.72, 0.05], [0.08, 0.9]], 0.1, 0.03)).put('frame', plate([[0.1, -0.08], [0.62, -0.34], [0.5, 0.02], [0.12, 0.5]], 0.15, 0.02)).put('glow', new THREE.BoxGeometry(0.02, 0.42, 0.16), 0.3, 0.02, 0, 0, 0, 0.6).put('steel', chamfer(0.12, 0.3, 0.2, 0.03), 0.9, -0.5, 0), 0.6), mats);
      g.add(pivot);
      this.lean.add(g);
      this.fins.push(pivot);
    }

    // The head, on its hinge: a collar, a four-sided arrowhead with a lit edge, a slit of an eye, a tip
    this.head.position.y = HEAD_Y;
    const slope = Math.atan2(HEAD_R * Math.SQRT1_2, HEAD_LEN), side = HEAD_R * Math.SQRT1_2;
    wear(this.head, parts('normalHead', (f) => {
      f.put('steel', ball(0.36, 20)).put('frame', turned([[0.34, 0.0], [0.6, 0.02], [0.86, 0.12], [1.0, 0.2], [0.98, 0.29], [0.4, 0.29]], 8), 0, 0, 0, 0, Math.PI / 8).put('glow', turned([[0.8, 0.13], [0.89, 0.115], [0.91, 0.14], [0.8, 0.16]], 8), 0, 0, 0, 0, Math.PI / 8);
      // Four faces, each three plates over a dark core, a glow in the joints between; edges of steel up its corners
      f.put('frame', new THREE.ConeGeometry(HEAD_R * 0.94, HEAD_LEN * 0.96, 4, 1).rotateY(Math.PI / 4), 0, 0.28 + HEAD_LEN * 0.48, 0).put('glow', new THREE.ConeGeometry(HEAD_R * 0.955, HEAD_LEN * 0.7, 4, 1).rotateY(Math.PI / 4), 0, 0.3 + HEAD_LEN * 0.36, 0);
      const long = Math.hypot(side, HEAD_LEN);
      f.round(4, (i) => f.at(0, 0.28, -side, () => {
        const w = (t: number) => side * (1 - t) - 0.035;
        const row = (t0: number, t1: number, d: number) => f.put('hull', plate([[-w(t0), t0 * long], [w(t0), t0 * long], [w(t1), t1 * long], [-w(t1), t1 * long]], d, 0.028), 0, 0, -0.01);
        if (i) { row(0.01, 0.3, 0.09); row(0.325, 0.6, 0.11); f.put('steel', chamfer(0.5, 0.06, 0.06, 0.015), 0, 0.2, -0.07); for (const x of [-0.42, 0.42]) f.put('chrome', rod(0.03, 0.04, 8), x, 0.12, -0.06, Math.PI / 2); }
        // (the front: a brow over a slit, a jaw)
        else { row(0.01, 0.17, 0.1); row(0.36, 0.6, 0.13); f.put('frame', chamfer(1.0, 0.12, 0.1, 0.03), 0, 0.33, -0.02).put('eye', new THREE.BoxGeometry(0.86, 0.1, 0.05), 0, 0.42, -0.03).put('steel', chamfer(1.04, 0.09, 0.16, 0.03), 0, 0.53, -0.07).put('steel', chamfer(0.4, 0.06, 0.08, 0.02), 0, 0.16, -0.07); }
        row(0.625, 0.93, 0.08);
        f.put('steel', chamfer(0.07, long * 0.96, 0.09, 0.02), side * 0.5, long * 0.5, 0.0, 0, 0, Math.atan2(side, long) * 0.98);
      }, slope, 0, 0));
      f.put('steel', turned([[0.1, -0.1], [0.16, -0.08], [0.12, 0.05], [0.05, 0.12]], 12), 0, 0.28 + HEAD_LEN, 0);
      f.put('rubber', hose([[0.2, -0.4, 0.2], [0.42, -0.1, 0.4], [0.34, 0.2, 0.5]], 0.04, 12)).put('rubber', hose([[-0.2, -0.4, 0.2], [-0.42, -0.1, 0.4], [-0.34, 0.2, 0.5]], 0.04, 12));
    }, 0.6), mats);
    this.tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), this.eyeMat);
    this.tip.position.y = 0.28 + HEAD_LEN + 0.18;
    this.head.add(this.tip);
    this.lean.add(this.head);

    this.body.traverse((o) => { o.castShadow = (o as THREE.Mesh).isMesh && (o as THREE.Mesh).material !== this.glow; });
    // (Its light stays in the scene, dark when it's not there: never hidden)
    this.light = new THREE.PointLight(VIOLET, 0, 26);
    scene.add(this.light);
    this.root.add(this.body);
    this.root.visible = false;
    scene.add(this.root);

    // The floor rippling out from a slam: a low glowing wall, growing
    for (let i = 0; i < WAVES; i++) {
      const g = new THREE.Group();
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(1, 1, 0.55, 64, 1, true),
        new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.6, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      band.position.y = 0.27;
      const edge = new THREE.Mesh(
        new THREE.TorusGeometry(1, 0.02, 4, 96),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      edge.rotation.x = Math.PI / 2;
      edge.position.y = 0.55;
      g.add(band, edge);
      g.visible = false;
      scene.add(g);
      this.waves.push(g);
    }
  }

  /** It came down from a slam. */
  landed(): void {
    this.slam = 1;
  }

  /** Knocked off its base. */
  thrown(): void {
    this.slam = 0.6;
  }

  /** A volley's gone. */
  fire(): void {
    this.kick = 1;
  }

  /** Half beaten: a flare of light. */
  flare(): void {
    this.flash = 1;
  }

  /** `hall`: its room, and how far through a turn it is (0..1): it goes round with it. */
  sync(b: Boss | null, time: number, hall?: RoomState, k = 0): void {
    const dt = Math.min(0.1, Math.max(0, time - this.last));
    this.last = time;
    const n = b?.normal ?? null;
    for (const w of this.waves) w.visible = false;
    if (!b || !n || b.mode === 'dormant' || (b.mode === 'dead' && b.t > 1.5)) {
      this.root.visible = this.root.userData.seen = false;
      this.light.intensity = 0;
      return;
    }
    this.root.visible = true;
    const m = b.mode;
    const p = this.pose;
    const dazed = m === 'dazed';
    const stuck = dazed || (n.act === 4 && normalOpen(b)), falling = n.act === 4;
    // Its pose
    p.squash = damp(p.squash, m === 'slam' && b.t < NORMAL.slamWind ? 0.86 : 1, 10, dt);
    p.lean = damp(p.lean, m === 'volley' && b.charge < 1 ? -0.18 * b.charge : m === 'lunge' ? -0.1 : 0, 10, dt);
    p.open = damp(p.open, stuck ? 1 : 0, stuck ? 14 : 5, dt);
    p.back = damp(p.back, stuck ? 1 : 0, 9, dt);
    const pointing = m === 'point' || (m === 'intro' && !!n.point);
    const heat = pointing ? 1 : m === 'volley' || m === 'wave' || m === 'lunge' ? b.charge : m === 'slam' ? 0.4 : 0;
    p.heat = damp(p.heat, heat, 12, dt);
    p.lift = damp(p.lift, dazed && Math.abs(n.up.y) < 0.5 ? NORMAL.lying : 0, 8, dt);
    this.kick = Math.max(0, this.kick - dt * 4);
    this.slam = Math.max(0, this.slam - dt * 2.5);
    this.flash = Math.max(0, this.flash - dt * 1.5);

    // Where, and which way up: up its `up`, turned to its yaw; round with its hall as that turns
    this.yaw = n.act === 3 || falling ? damp(this.yaw, 0, 4, dt) : b.yaw;
    const up = new THREE.Vector3(n.up.x, n.up.y, n.up.z).normalize();
    this.turn.setFromUnitVectors(Y, up).multiply(new THREE.Quaternion().setFromAxisAngle(Y, this.yaw));
    this.root.position.set(b.pos.x, b.pos.y + p.lift, b.pos.z);
    const going = hall && turnNow(hall, k);
    if (going) {
      if (!this.going) this.held.copy(this.body.quaternion);
      this.root.position.applyMatrix4(going);
      const q = new THREE.Quaternion().setFromRotationMatrix(going);
      this.body.quaternion.copy(q).multiply(this.held);
      up.applyQuaternion(q);
    } else if (!this.root.userData.seen) this.body.quaternion.copy(this.turn);
    else this.body.quaternion.slerp(this.turn, 1 - Math.exp(-(dazed ? 9 : 16) * dt));
    this.going = !!going;
    this.root.userData.seen = true;
    // Left hanging: straining to stay on, more as it goes
    if (m === 'hang') this.root.position.x += Math.sin(time * 60) * 0.06 * Math.min(1, b.t);
    if (m === 'dying') {
      // Shuddering, tumbling away (its up goes round: src/game/normal.ts)
      this.root.position.x += (Math.random() - 0.5) * 0.1;
    }
    const S = NORMAL.scale;
    this.body.scale.set(S * (1 + (1 - p.squash) * 0.6), S * p.squash * (1 - this.slam * 0.12), S * (1 + (1 - p.squash) * 0.6));
    this.lean.rotation.x = p.lean + this.kick * 0.22;

    // Its head, swung round to point along its aim (in the world)
    this.lean.updateWorldMatrix(true, false);
    const inv = new THREE.Quaternion();
    this.lean.getWorldQuaternion(inv).invert();
    const want = new THREE.Vector3(n.aim.x, n.aim.y, n.aim.z).normalize().applyQuaternion(inv);
    // (not back through its own shaft)
    if (want.y < -0.2) want.y = -0.2;
    want.normalize();
    const target = new THREE.Quaternion().setFromUnitVectors(Y, want);
    if (dazed || m === 'dying' || going) target.identity();
    this.aim.slerp(target, 1 - Math.exp(-(m === 'wave' || pointing ? 14 : 7) * dt));
    this.head.quaternion.copy(this.aim);

    // Its base's plates: thrown open when it's stuck, the core blazing; glowing hot before a slam
    const shake = stuck ? Math.sin(time * 40) * 0.04 : 0;
    this.plates.forEach((h, i) => (h.rotation.x = p.open * (2.3 + (i % 2) * 0.25) + shake)); // (folded right over, outward)
    const slamHeat = m === 'slam' ? Math.min(1, b.t / NORMAL.slamWind) : 0;
    this.baseGlow.color.set(VIOLET).lerp(new THREE.Color(HOT), slamHeat);
    if (slamHeat > 0.6 && beat(time, 16) % 2) this.baseGlow.color.set('#ffffff');
    this.core.visible = true;
    this.coreMat.color.set(stuck ? (beat(time, 10) % 2 ? '#ffffff' : YELLOW) : VIOLET);
    this.core.scale.setScalar(stuck ? 1.2 + Math.sin(time * 14) * 0.12 : 0.8);
    this.core.position.y = 0.55 + p.open * 0.35; // (up out of its well)
    this.core.rotation.set(time * 1.3, time * 2, 0);
    // Its back: split open while it's off its feet
    for (const h of this.backs) h.rotation.x = 0, h.rotation.y = (h.userData.side as number) * p.back * 1.2;
    this.backMat.color.set('#3a2a60').lerp(new THREE.Color(Math.floor(time * 6) % 2 ? YELLOW : '#ffffff'), p.back);
    // Fins: out when it's ready to fire, spread when it's open
    this.fins.forEach((f, i) => (f.rotation.z = 0.15 + p.heat * 0.4 + p.back * 0.3 + Math.sin(time * 2 + i) * 0.04));
    // Its eye and tip: violet, heating to gold as it winds up
    this.eyeMat.color.set(VIOLET).lerp(new THREE.Color(YELLOW), Math.max(p.heat, m === 'wave' || pointing ? 1 : 0));
    this.tip.scale.setScalar(1 + p.heat * 0.9 + Math.sin(time * 9) * 0.06 * p.heat);
    this.joints.forEach((j, i) => (j.visible = !dazed || Math.floor(time * 8 + i) % 2 === 0));
    this.glow.color.set(pointing ? YELLOW : VIOLET);
    const hit = b.flash > 0;
    this.hull.emissive.set(hit ? '#ffffff' : this.flash > 0 ? YELLOW : '#000000');
    this.hull.emissiveIntensity = hit ? 0.8 : this.flash * 0.8;
    this.light.position.copy(this.root.position).addScaledVector(up, 2.4 * S);
    this.light.color.set(stuck || p.back > 0.5 ? YELLOW : VIOLET);
    this.light.intensity = m === 'dead' ? 0 : 14 + p.heat * 20 + (stuck ? 28 : 0) + (pointing ? 24 : 0) + this.flash * 40;

    // Its shockwaves
    n.waves.forEach((w, i) => {
      const g = this.waves[i];
      if (!g) return;
      g.visible = true;
      g.position.set(w.centre.x, w.centre.y, w.centre.z);
      g.scale.set(w.r, 1, w.r);
      const fade = 1 - w.r / NORMAL.waveReach;
      ((g.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.6 * fade;
    });
  }
}
