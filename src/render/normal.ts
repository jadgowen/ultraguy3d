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
import { turnNow } from './turn';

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

function fin(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.15);
  s.lineTo(0.9, -0.6);
  s.lineTo(0.72, 0.03);
  s.lineTo(0.08, 0.9);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
  g.translate(0, 0, -0.04);
  return g;
}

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
    this.hull = new THREE.MeshStandardMaterial({ color: '#8a68d8', metalness: 0.55, roughness: 0.3, emissive: '#000000', flatShading: true });
    this.dark = new THREE.MeshStandardMaterial({ color: '#251c3c', metalness: 0.75, roughness: 0.4, emissive: '#000000', flatShading: true });
    this.glow = new THREE.MeshBasicMaterial({ color: VIOLET });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: VIOLET });
    this.coreMat = new THREE.MeshBasicMaterial({ color: VIOLET });
    this.baseGlow = new THREE.MeshBasicMaterial({ color: VIOLET });
    this.backMat = new THREE.MeshBasicMaterial({ color: '#3a2a60' });
    const edgeMat = new THREE.LineBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.9 });

    // The base: a heavy hex slab, lit round the rim, the core in a well in its middle under six plates
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.7, 0.5, 6), this.dark);
    slab.position.y = 0.25;
    const rim = new THREE.LineSegments(new THREE.EdgesGeometry(slab.geometry), edgeMat);
    rim.position.copy(slab.position);
    const inlay = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.05, 4, 6), this.baseGlow);
    inlay.rotation.x = Math.PI / 2;
    inlay.rotation.z = Math.PI / 6;
    inlay.position.y = 0.38;
    this.body.add(slab, rim, inlay);
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), this.coreMat);
    this.core.position.y = 0.55;
    this.body.add(this.core);
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      g.rotation.y = (i / 6) * Math.PI * 2;
      const hinge = new THREE.Group();
      hinge.position.set(0, 0.5, 1.15);
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 1.0), this.hull);
      p.position.set(0, 0.08, -0.5);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.12), this.baseGlow);
      stripe.position.set(0, 0.17, -0.8);
      hinge.add(p, stripe);
      g.add(hinge);
      this.body.add(g);
      this.plates.push(hinge);
    }
    this.body.add(this.lean);

    // The shaft: segments, light in the joints
    for (const y of SEGS) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, SEG_LEN, 8), this.hull);
      seg.position.y = y + SEG_LEN / 2;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 8), this.dark);
      band.position.y = y + 0.08;
      const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 8), this.glow);
      joint.position.y = y + SEG_LEN + 0.05;
      this.lean.add(seg, band, joint);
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
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 0.3), this.hull);
        p.position.set(0.04, 0, -side * 0.15);
        hinge.add(p);
        hinge.userData.side = side;
        this.lean.add(hinge);
        this.backs.push(hinge);
      }
    }

    // Fins at the foot of the shaft
    const finGeo = fin();
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      g.rotation.y = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const pivot = new THREE.Group();
      pivot.position.set(0.25, 1.2, 0);
      const f = new THREE.Mesh(finGeo, this.hull);
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(finGeo, 30), edgeMat);
      pivot.add(f, edge);
      g.add(pivot);
      this.lean.add(g);
      this.fins.push(pivot);
    }

    // The head, on its hinge: a collar, a four-sided arrowhead with a lit edge, a slit of an eye, a tip
    this.head.position.y = HEAD_Y;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 8), this.dark);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.55, 0.26, 8), this.dark);
    collar.position.y = 0.15;
    const collarGlow = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.04, 6, 8), this.glow);
    collarGlow.rotation.x = Math.PI / 2;
    collarGlow.position.y = 0.27;
    const headGeo = new THREE.ConeGeometry(HEAD_R, HEAD_LEN, 4, 1);
    headGeo.rotateY(Math.PI / 4);
    const arrow = new THREE.Mesh(headGeo, this.hull);
    arrow.position.y = 0.28 + HEAD_LEN / 2;
    const arrowEdge = new THREE.LineSegments(new THREE.EdgesGeometry(headGeo), edgeMat);
    arrowEdge.position.copy(arrow.position);
    const slope = Math.atan2(HEAD_R * Math.SQRT1_2, HEAD_LEN);
    const eh = 0.4;
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.13, 0.04), this.eyeMat);
    eye.position.set(0, 0.28 + eh, -(HEAD_R * Math.SQRT1_2) * (1 - eh / HEAD_LEN) - 0.015);
    eye.rotation.x = -slope;
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.07), this.dark);
    brow.position.set(0, 0.28 + eh + 0.15, -(HEAD_R * Math.SQRT1_2) * (1 - (eh + 0.15) / HEAD_LEN) - 0.012);
    brow.rotation.x = -slope;
    this.tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.17), this.eyeMat);
    this.tip.position.y = 0.28 + HEAD_LEN + 0.18;
    this.head.add(ball, collar, collarGlow, arrow, arrowEdge, eye, brow, this.tip);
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
    if (slamHeat > 0.6 && Math.floor(time * 16) % 2) this.baseGlow.color.set('#ffffff');
    this.core.visible = true;
    this.coreMat.color.set(stuck ? (Math.floor(time * 10) % 2 ? '#ffffff' : YELLOW) : VIOLET);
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
