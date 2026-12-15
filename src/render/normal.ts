// NORMAL, drawn: a surface normal come to life. It stands on its own little hex of floor (hovering a hand's
// width off the real one), and out of the middle of that rises its arrow: a segmented shaft with light in the
// joints, three fins for arms, and a big four-sided arrowhead for a head, a slit of an eye on its face and a
// glowing tip. Four gyro rings turn round its middle (its sense of which way is up). Its core sits at the foot
// of the shaft, behind three clamps that only open when it's off its feet or stuck: that's when it glows.
// Poses: it leans back for a volley and kicks forward as it fires; points its head at the ceiling for its
// rain; hops and stamps for its spikes; flips over to the ceiling for its dive, hangs head down, and lands
// head first, stuck, base up, core open; tilts its head at the wall it's going to turn into the floor, rings
// spinning up; topples over, dazed. Also its effects: the lit wall, spike lines, rain marks, the dive's
// mark, and the floor rippling out from where it lands.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { NORMAL, normalCentre, normalTurnWall } from '../game/normal';

const VIOLET = '#b080ff';
const YELLOW = '#ffe060';
const RED = '#ff3b5a';
const SPIKES = 30;
const DROPS = 8;
const WAVES = 2;
/** Where the shaft's segments sit (base of each), and how long each is. */
const SEGS = [0.62, 1.22, 1.82];
const SEG_LEN = 0.52;
const HEAD_Y = 2.42;
const HEAD_LEN = 1.1;
const HEAD_R = 0.74;

const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);

function fin(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.1);
  s.lineTo(0.62, -0.42);
  s.lineTo(0.5, 0.02);
  s.lineTo(0.06, 0.62);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  g.translate(0, 0, -0.025);
  return g;
}

export class NormalMesh {
  private readonly root = new THREE.Group();
  /** Pivots at its base: the pose (lean, flip, topple) turns this. */
  private readonly body = new THREE.Group();
  private readonly hull: THREE.MeshStandardMaterial;
  private readonly dark: THREE.MeshStandardMaterial;
  private readonly glow: THREE.MeshBasicMaterial;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly coreMat: THREE.MeshBasicMaterial;
  private readonly head = new THREE.Group();
  private readonly tip: THREE.Mesh;
  private readonly core: THREE.Mesh;
  private readonly clamps: THREE.Group[] = [];
  private readonly fins: THREE.Group[] = [];
  private readonly joints: THREE.Mesh[] = [];
  private readonly rings: THREE.Group[] = [];
  private readonly light: THREE.PointLight;
  private readonly thrusters: THREE.Mesh[] = [];
  // Effects, in the world
  private readonly spikes: THREE.Group[] = [];
  private readonly drops: THREE.Group[] = [];
  private readonly waves: THREE.Group[] = [];
  private readonly wall = new THREE.Group();
  private readonly wallMat: THREE.MeshBasicMaterial;
  private readonly diveMark = new THREE.Group();
  /** Where it went into the floor: a cracked crater. */
  private readonly crater = new THREE.Group();
  private readonly beam: THREE.Mesh;
  // Smoothed pose
  private readonly pose = { rx: 0, rz: 0, y: 0, spread: 0.2, open: 0, spin: 0.6, ringTilt: 0, squash: 1 };
  private ringAngle = 0;
  private last = 0;
  private kick = 0;
  private slam = 0;
  private tumble = 0;
  private flash = 0;
  private wasFired = false;

  constructor(scene: THREE.Object3D) {
    this.hull = new THREE.MeshStandardMaterial({ color: '#8a68d8', metalness: 0.5, roughness: 0.3, emissive: '#000000', flatShading: true });
    this.dark = new THREE.MeshStandardMaterial({ color: '#251c3c', metalness: 0.75, roughness: 0.4, emissive: '#000000', flatShading: true });
    this.glow = new THREE.MeshBasicMaterial({ color: VIOLET });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: YELLOW });
    this.coreMat = new THREE.MeshBasicMaterial({ color: VIOLET });
    const edgeMat = new THREE.LineBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.9 });

    // Its hex of floor, hovering, lit round the rim, with thrusters under it
    const tile = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.2, 6), this.dark);
    tile.position.y = 0.26;
    const rim = new THREE.LineSegments(new THREE.EdgesGeometry(tile.geometry), edgeMat);
    rim.position.copy(tile.position);
    const inlay = new THREE.Mesh(new THREE.RingGeometry(0.58, 0.68, 6), this.glow);
    inlay.rotation.x = -Math.PI / 2;
    inlay.position.y = 0.365;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.06, 6), this.hull);
    plate.position.y = 0.39;
    this.body.add(tile, rim, inlay, plate);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.08, 0.1, 8), new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
      t.position.set(Math.cos(a) * 0.62, 0.12, Math.sin(a) * 0.62);
      this.body.add(t);
      this.thrusters.push(t);
    }

    // Its core, at the foot of the shaft, behind three clamps
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), this.coreMat);
    this.core.position.y = 0.55;
    this.body.add(this.core);
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      g.rotation.y = (i / 3) * Math.PI * 2;
      const hinge = new THREE.Group();
      hinge.position.set(0, 0.42, 0.06);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.3, 3, 1, true, -Math.PI / 3, (Math.PI * 2) / 3), this.hull);
      c.material = this.hull;
      c.position.set(0, 0.15, -0.06);
      (c.material as THREE.Material).side = THREE.DoubleSide;
      hinge.add(c);
      g.add(hinge);
      this.body.add(g);
      this.clamps.push(hinge);
    }

    // The shaft: segments, light in the joints
    for (const y of SEGS) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, SEG_LEN, 8), this.hull);
      seg.position.y = y + SEG_LEN / 2;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.09, 8), this.dark);
      band.position.y = y + 0.06;
      const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 8), this.glow);
      joint.position.y = y + SEG_LEN + 0.04;
      this.body.add(seg, band, joint);
      this.joints.push(joint);
    }

    // Fins for arms, at the foot of the shaft
    const finGeo = fin();
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      g.rotation.y = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const pivot = new THREE.Group();
      pivot.position.set(0.16, 0.95, 0);
      pivot.scale.setScalar(1.3);
      const f = new THREE.Mesh(finGeo, this.hull);
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(finGeo, 30), edgeMat);
      pivot.add(f, edge);
      g.add(pivot);
      this.body.add(g);
      this.fins.push(pivot);
    }

    // The head: a collar, a four-sided arrowhead with a lit edge, a slit of an eye, a glowing tip
    this.head.position.y = HEAD_Y;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.4, 0.18, 8), this.dark);
    collar.position.y = 0.02;
    const collarGlow = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.03, 6, 8), this.glow);
    collarGlow.rotation.x = Math.PI / 2;
    collarGlow.position.y = 0.1;
    const headGeo = new THREE.ConeGeometry(HEAD_R, HEAD_LEN, 4, 1);
    headGeo.rotateY(Math.PI / 4);
    const arrow = new THREE.Mesh(headGeo, this.hull);
    arrow.position.y = 0.1 + HEAD_LEN / 2;
    const arrowEdge = new THREE.LineSegments(new THREE.EdgesGeometry(headGeo), edgeMat);
    arrowEdge.position.copy(arrow.position);
    // The eye, on its front face (-z), lying along the slope
    const slope = Math.atan2(HEAD_R * Math.SQRT1_2, HEAD_LEN);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.03), this.eyeMat);
    const eh = 0.26;
    eye.position.set(0, 0.1 + eh, -(HEAD_R * Math.SQRT1_2) * (1 - eh / HEAD_LEN) - 0.012);
    eye.rotation.x = -slope;
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.05), this.dark);
    brow.position.set(0, 0.1 + eh + 0.1, -(HEAD_R * Math.SQRT1_2) * (1 - (eh + 0.1) / HEAD_LEN) - 0.01);
    brow.rotation.x = -slope;
    this.tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), this.eyeMat);
    this.tip.position.y = 0.1 + HEAD_LEN + 0.12;
    this.head.add(collar, collarGlow, arrow, arrowEdge, eye, brow, this.tip);
    this.body.add(this.head);

    // Gyro rings round its middle (four: one for each of its hall's wells)
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      g.position.y = 1.55;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05 + i * 0.16, 0.025, 6, 64), this.glow);
      const bead = new THREE.Mesh(new THREE.OctahedronGeometry(0.08), this.eyeMat);
      bead.position.x = 1.05 + i * 0.16;
      const bead2 = bead.clone();
      bead2.position.x = -bead.position.x;
      ring.add(bead, bead2);
      g.add(ring);
      this.body.add(g);
      this.rings.push(g);
    }

    this.body.traverse((o) => { o.castShadow = (o as THREE.Mesh).isMesh && (o as THREE.Mesh).material !== this.glow; });
    // (Its light stays in the scene, dark when it's not there: never hidden)
    this.light = new THREE.PointLight(VIOLET, 0, 9);
    scene.add(this.light);
    this.root.add(this.body);
    this.root.visible = false;
    scene.add(this.root);

    // Spike line marks: a red ring, then a cluster of spikes
    const spikeMat = new THREE.MeshStandardMaterial({ color: '#d8c8ff', metalness: 0.8, roughness: 0.2, emissive: '#402080', flatShading: true });
    const spikeGeo = new THREE.ConeGeometry(0.2, NORMAL.spikeHeight, 5);
    const markGeo = new THREE.RingGeometry(NORMAL.spikeRadius - 0.14, NORMAL.spikeRadius, 6);
    for (let i = 0; i < SPIKES; i++) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      ring.name = 'ring';
      const cl = new THREE.Group();
      cl.name = 'spikes';
      for (let k = 0; k < 4; k++) {
        const a = (k / 3) * Math.PI * 2, r = k === 0 ? 0 : NORMAL.spikeRadius * 0.55;
        const s = new THREE.Mesh(spikeGeo, spikeMat);
        s.position.set(Math.cos(a) * r, NORMAL.spikeHeight / 2, Math.sin(a) * r);
        s.scale.setScalar(k === 0 ? 1.2 : 0.8);
        s.position.y *= s.scale.y;
        cl.add(s);
      }
      g.add(ring, cl);
      g.visible = false;
      scene.add(g);
      this.spikes.push(g);
    }

    // Rain marks: a target, its inner ring closing in as the arrow comes
    for (let i = 0; i < DROPS; i++) {
      const g = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
      const outer = new THREE.Mesh(new THREE.RingGeometry(NORMAL.rainRadius - 0.1, NORMAL.rainRadius, 32), mat);
      const inner = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32), new THREE.MeshBasicMaterial({ color: YELLOW, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
      inner.name = 'inner';
      const cross = new THREE.Mesh(new THREE.PlaneGeometry(NORMAL.rainRadius * 1.6, 0.06), mat);
      const cross2 = cross.clone();
      cross2.rotation.z = Math.PI / 2;
      const flat = new THREE.Group();
      flat.rotation.x = -Math.PI / 2;
      flat.position.y = 0.05;
      flat.add(outer, inner, cross, cross2);
      g.add(flat);
      g.visible = false;
      scene.add(g);
      this.drops.push(g);
    }

    // The floor rippling out from where it lands: a low glowing wall, growing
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

    // The wall it'll turn into the floor: a big lit hex, an arrow coming out of it
    this.wallMat = new THREE.MeshBasicMaterial({ color: YELLOW, transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const hex = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.75, 6), this.wallMat);
    const hexIn = new THREE.Mesh(new THREE.RingGeometry(1.3, 1.45, 6), this.wallMat);
    hexIn.name = 'in';
    const fill = new THREE.Mesh(new THREE.CircleGeometry(2.4, 6), new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.18, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    const out = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 4), this.wallMat);
    out.rotation.x = Math.PI / 2;
    out.position.z = 0.9;
    out.name = 'out';
    this.wall.add(fill, hex, hexIn, out);
    this.wall.visible = false;
    scene.add(this.wall);

    // A beam from its head to that wall
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1, 6, 1, true),
      new THREE.MeshBasicMaterial({ color: YELLOW, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.beam.visible = false;
    scene.add(this.beam);

    // Its dive: the spot it'll come down on
    const dm = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
    const dOuter = new THREE.Mesh(new THREE.RingGeometry(NORMAL.diveRadius - 0.12, NORMAL.diveRadius, 6), dm);
    const dInner = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 6), dm);
    dInner.name = 'inner';
    const dFlat = new THREE.Group();
    dFlat.rotation.x = -Math.PI / 2;
    dFlat.position.y = 0.05;
    dFlat.add(dOuter, dInner);
    this.diveMark.add(dFlat);
    this.diveMark.visible = false;
    scene.add(this.diveMark);

    const pit = new THREE.Mesh(new THREE.CircleGeometry(1.1, 6), new THREE.MeshBasicMaterial({ color: '#120a20', transparent: true, opacity: 0.85, depthWrite: false }));
    const crackMat = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const flat = new THREE.Group();
    flat.rotation.x = -Math.PI / 2;
    flat.position.y = 0.03;
    flat.add(pit, new THREE.Mesh(new THREE.RingGeometry(1.0, 1.12, 6), crackMat));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + (i % 2) * 0.3, len = 1.2 + (i % 3) * 0.6;
      const c = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.07), crackMat);
      c.position.set(Math.cos(a) * (1 + len / 2), Math.sin(a) * (1 + len / 2), 0.001);
      c.rotation.z = a;
      flat.add(c);
    }
    this.crater.add(flat);
    this.crater.visible = false;
    scene.add(this.crater);
  }

  /** It came down head first. */
  landed(): void {
    this.slam = 1;
  }

  /** You turned the room on it mid-thought: thrown. */
  thrown(): void {
    this.tumble = 1;
  }

  /** It fired up at the ceiling. */
  fire(): void {
    this.kick = 1;
  }

  /** It flared up (half health). */
  flare(): void {
    this.flash = 1;
  }

  sync(b: Boss | null, time: number): void {
    const dt = Math.max(0, Math.min(0.1, time - this.last));
    this.last = time;
    const n = b?.normal;
    for (const m of this.spikes) m.visible = false;
    for (const m of this.drops) m.visible = false;
    for (const w of this.waves) w.visible = false;
    this.wall.visible = false;
    this.beam.visible = false;
    this.diveMark.visible = false;
    this.crater.visible = false;
    if (!b || !n || b.mode === 'dead') {
      this.root.visible = false;
      this.light.intensity = 0;
      return;
    }
    this.root.visible = true;
    this.root.position.set(b.pos.x, b.pos.y, b.pos.z);
    const held = b.mode === 'pulled' || b.mode === 'pinned';
    const well = held ? n.wells[n.pin] : null;
    if (well) {
      // Laid along its pull, base to the wall; tumbling on the way
      const up = new THREE.Vector3(well.normal.x, well.normal.y, well.normal.z);
      const lie = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
      const stand = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, b.yaw, 0));
      const k = b.mode === 'pulled' ? Math.min(1, b.t / NORMAL.pullTime) : 1;
      this.root.quaternion.copy(stand).slerp(lie, k);
      if (b.mode === 'pulled') this.root.rotateOnWorldAxis(up, b.t * 14);
    } else this.root.rotation.set(0, b.yaw, 0);
    // Its rings: on it when they're home (the room's dressing draws them away from it)
    n.wells.forEach((w, i) => {
      const r = this.rings[i];
      if (r) r.visible = w.ring.state === 'home' && w.ring.t >= NORMAL.ringFly;
    });

    this.kick = Math.max(0, this.kick - dt * 4);
    this.slam = Math.max(0, this.slam - dt * 3);
    this.tumble = Math.max(0, this.tumble - dt * 1.5);
    this.flash = Math.max(0, this.flash - dt * 2);
    if (n.fired && !this.wasFired && b.mode === 'volley') this.kick = 1;
    this.wasFired = n.fired;

    // What it's doing, as a pose to ease toward
    const want = { rx: 0, rz: 0, y: 0, spread: 0.25, open: 0, spin: 0.6, ringTilt: 0.25, squash: 1 };
    const m = b.mode;
    const bob = Math.sin(time * 2.2) * 0.06;
    let rate = 10;
    const wallDir = m === 'reorient' ? normalTurnWall(n) : null;
    switch (m) {
      case 'intro':
      case 'idle':
        want.y = bob;
        want.rx = Math.sin(time * 1.3) * 0.04;
        want.rz = Math.sin(time * 1.7) * 0.04;
        break;
      case 'volley':
        // Leans back, then kicks forward as it fires (forward is -z: a negative turn about x)
        want.rx = n.fired ? -0.22 * this.kick : 0.3 * b.charge;
        want.spread = 0.25 + b.charge * 0.6;
        want.y = bob;
        break;
      case 'rain':
        // Head back to the ceiling, fins wide, a crouch, then up it fires
        want.rx = 0.5 * b.charge;
        want.spread = n.fired ? 1.1 : b.charge * 1.1;
        want.squash = n.fired ? 1 + this.kick * 0.12 : 1 - b.charge * 0.12;
        break;
      case 'strike':
        // A hop up, then a stamp
        want.y = n.fired ? 0 : Math.sin(b.charge * Math.PI * 0.5) * 0.7;
        want.spread = n.fired ? -0.6 : 0.9;
        want.squash = n.fired ? 0.86 : 1.05;
        rate = n.fired ? 30 : 10;
        break;
      case 'dive': {
        // Flips head down on the way up; hangs; drops
        const k = Math.min(1, b.t / NORMAL.diveRise);
        want.rx = n.inverted ? Math.PI : Math.PI * k * k;
        want.spread = n.fall > 0 ? -0.9 : 0.6;
        want.spin = 3;
        want.squash = n.fall > 0 ? 1.12 : 1;
        rate = 16;
        break;
      }
      case 'stuck':
        // Head in the floor, base up, core open; it wriggles harder as it's about to pull out
        want.rx = Math.PI;
        want.y = NORMAL.height - 0.6 + Math.sin(time * 30) * 0.03 * this.slam;
        want.rz = Math.sin(time * 9) * (0.05 + Math.max(0, b.t - 1.6) * 0.12);
        want.open = 1;
        want.spread = -0.5 + Math.sin(time * 7) * 0.3;
        want.spin = 0.2;
        want.ringTilt = 1.2;
        want.squash = 1 - this.slam * 0.12;
        rate = 25;
        break;
      case 'reorient': {
        // Head tilted at the wall that'll be the floor; rings spinning up
        if (wallDir) {
          const c = Math.cos(-b.yaw), s = Math.sin(-b.yaw);
          const lx = wallDir.x * c + wallDir.z * s, lz = -wallDir.x * s + wallDir.z * c;
          const a = 0.55 * Math.min(1, b.t * 2);
          want.rx = a * lz;
          want.rz = -a * lx;
        }
        want.spread = 0.6 + Math.sin(time * 12) * 0.1 * b.charge;
        want.spin = 1 + b.charge * 14;
        want.ringTilt = 0.25 + b.charge * 1.2;
        want.y = 0.15 + bob;
        break;
      }
      case 'phase':
        want.spread = 1.3;
        want.spin = 18;
        want.ringTilt = Math.PI / 2;
        want.y = 0.4 + Math.sin(time * 40) * 0.03;
        want.rx = 0.2;
        break;
      case 'fortify':
        // Braced: crouched, fins dug in, clamps shut, all of it gold
        want.squash = 0.84;
        want.spread = -0.95;
        want.y = -0.12;
        want.spin = 0.2;
        want.ringTilt = 0;
        want.rz = Math.sin(time * 40) * 0.015;
        rate = 20;
        break;
      case 'pulled':
        want.spread = 1.4;
        want.spin = 10;
        rate = 20;
        break;
      case 'pinned':
        // On the spikes, writhing, core open
        want.open = 1;
        want.spread = -0.4 + Math.sin(time * 9) * 0.5;
        want.rx = Math.sin(time * 7) * 0.08;
        want.rz = Math.sin(time * 11) * 0.06;
        want.squash = 0.92;
        rate = 18;
        break;
      case 'dazed':
        // Toppled over, rings loose, core open
        want.rz = Math.PI / 2 - 0.08 + Math.sin(time * 6) * 0.08;
        want.y = 0.95;
        want.open = 1;
        want.spread = -0.2 + Math.sin(time * 5) * 0.4;
        want.spin = 0.4 + this.tumble * 8;
        want.ringTilt = 1.0 + Math.sin(time * 2) * 0.5;
        rate = 6;
        break;
      case 'dying':
        want.rz = Math.sin(time * 25) * 0.1;
        want.open = 1;
        want.spin = 12;
        want.spread = 1.4;
        break;
    }
    const p = this.pose;
    p.rx = damp(p.rx, want.rx, rate, dt);
    p.rz = damp(p.rz, want.rz, rate, dt);
    p.y = damp(p.y, want.y, rate, dt);
    p.spread = damp(p.spread, want.spread, 12, dt);
    p.open = damp(p.open, want.open, 8, dt);
    p.spin = damp(p.spin, want.spin, 3, dt);
    p.ringTilt = damp(p.ringTilt, want.ringTilt, 5, dt);
    p.squash = damp(p.squash, want.squash, 14, dt);
    if (dt === 0 || m === 'intro') Object.assign(p, want);

    this.body.rotation.set(p.rx, 0, p.rz);
    this.body.position.y = p.y;
    this.body.scale.set(1 / Math.sqrt(p.squash), p.squash, 1 / Math.sqrt(p.squash));
    for (const f of this.fins) f.rotation.z = p.spread * 0.7 - 0.25;
    for (const c of this.clamps) c.rotation.x = -p.open * 1.1;
    this.ringAngle += p.spin * dt;
    this.rings[0].rotation.set(p.ringTilt, this.ringAngle, 0);
    this.rings[1].rotation.set(-p.ringTilt * 0.7, -this.ringAngle * 1.3, p.ringTilt * 0.5);
    this.rings[2].rotation.set(p.ringTilt * 0.5 + Math.PI / 2, this.ringAngle * 0.8, -p.ringTilt * 0.4);
    this.rings[3].rotation.set(-p.ringTilt * 0.4, -this.ringAngle * 0.7, Math.PI / 2 + p.ringTilt * 0.6);
    this.head.rotation.y = m === 'reorient' ? Math.sin(time * 20) * 0.04 * b.charge : 0;
    this.thrusters.forEach((t, i) => {
      t.visible = m !== 'stuck' && m !== 'dazed';
      t.scale.y = 1 + Math.sin(time * 30 + i * 2) * 0.3;
    });

    // Colours: hit flash, open core, wind-ups
    const open = m === 'dazed' || m === 'pinned';
    const blink = Math.floor(time * 8) % 2 === 0;
    this.hull.emissive.set(b.flash > 0 ? '#ffffff' : this.flash > 0 ? '#5a3a9a' : '#000000');
    this.hull.emissiveIntensity = b.flash > 0 ? 1 : this.flash;
    this.coreMat.color.set(open ? (blink ? YELLOW : '#ffffff') : '#7a50c0');
    this.core.rotation.y = time * (open ? 4 : 1);
    this.core.scale.setScalar(open ? 1.15 + Math.sin(time * 14) * 0.12 : 0.9);
    const hot = m === 'reorient' || m === 'phase' || (b.charge > 0 && m !== 'dive');
    this.glow.color.set(this.flash > 0.5 ? '#ffffff' : m === 'fortify' ? YELLOW : hot && blink && b.charge > 0.7 ? YELLOW : VIOLET);
    this.eyeMat.color.set(m === 'dazed' ? (blink ? '#806020' : YELLOW) : hot ? '#fff6c0' : YELLOW);
    this.tip.scale.setScalar(1 + (m === 'volley' || m === 'rain' ? b.charge * 0.8 : 0) + this.kick * 0.8);
    this.joints.forEach((j, i) => j.scale.setScalar(1 + Math.max(0, Math.sin(time * 6 - i * 0.9)) * 0.25));
    this.light.color.set(open || m === 'fortify' ? YELLOW : VIOLET);
    this.light.intensity = b.mode === 'dormant' ? 2 : open ? 7 : 4 + b.charge * 4 + this.flash * 8;
    {
      const c = normalCentre(b);
      this.light.position.set(c.x, m === 'stuck' ? b.pos.y + NORMAL.height - 1.2 : c.y - 0.2, c.z);
    }

    if (m === 'intro' && !n.cinematic) {
      const k = Math.min(1, b.t / 0.9);
      this.root.scale.setScalar(k);
      this.root.position.y += (1 - k) * -1.5;
    } else if (m === 'dying') {
      const k = Math.max(0.02, 1 - b.t / NORMAL.dyingTime);
      this.root.scale.set(k, 1 + (1 - k) * 0.4, k); // thins to a line: a normal with no surface
      this.root.visible = Math.floor(time * 20) % 2 === 0 || k < 0.3;
    } else this.root.scale.setScalar(1);

    // The wall it's going to turn into the floor, and a beam to it from its head
    if (wallDir) {
      const r = n.room;
      const at = new THREE.Vector3(r.centre.x + wallDir.x * (r.half - 0.06), r.centre.y + wallDir.y * (r.half - 0.06), r.centre.z + wallDir.z * (r.half - 0.06));
      this.wall.visible = true;
      this.wall.position.copy(at);
      this.wall.lookAt(r.centre.x, r.centre.y, r.centre.z);
      const k = b.charge;
      this.wallMat.opacity = 0.35 + 0.55 * (Math.floor(time * (4 + k * 14)) % 2 ? 1 : 0.5);
      const inner = this.wall.getObjectByName('in')!;
      inner.scale.setScalar(1 + k * 0.6);
      const out = this.wall.getObjectByName('out')!;
      out.position.z = 0.6 + Math.sin(time * 6) * 0.25;
      this.root.updateMatrixWorld(true);
      const from = this.tip.getWorldPosition(new THREE.Vector3());
      const d = at.clone().sub(from);
      this.beam.visible = true;
      this.beam.position.copy(from).addScaledVector(d, 0.5);
      this.beam.scale.set(1 + k * 1.5, d.length(), 1 + k * 1.5);
      this.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      (this.beam.material as THREE.MeshBasicMaterial).opacity = 0.15 + k * 0.45;
    }

    if (m === 'stuck') {
      this.crater.visible = true;
      this.crater.position.set(b.pos.x, b.pos.y, b.pos.z);
      this.crater.scale.setScalar(Math.min(1, 0.6 + b.t * 3));
    }

    // Its dive's mark on the floor, while it hangs, closing in
    if (m === 'dive' && n.inverted) {
      const hang = b.hp <= NORMAL.hp / 2 ? NORMAL.diveHang[1] : NORMAL.diveHang[0];
      const k = n.fall > 0 ? 0 : Math.max(0, 1 - (b.t - NORMAL.diveRise) / hang);
      this.diveMark.visible = true;
      this.diveMark.position.set(n.diveAt.x, n.diveAt.y, n.diveAt.z);
      this.diveMark.rotation.y = time * 2;
      this.diveMark.getObjectByName('inner')!.scale.setScalar(Math.max(0.15, k) * (NORMAL.diveRadius - 0.1));
    }

    n.spikes.slice(0, SPIKES).forEach((s, i) => {
      const g = this.spikes[i];
      g.visible = true;
      g.position.set(s.pos.x, s.pos.y, s.pos.z);
      const ring = g.getObjectByName('ring')!;
      const cl = g.getObjectByName('spikes')!;
      ring.visible = s.warn > 0 && (s.warn > 0.3 || Math.floor(time * 16) % 2 === 0);
      cl.visible = s.up > 0;
      cl.scale.y = s.up > 0 ? Math.min(1, (NORMAL.spikeUp - s.up) / 0.06 + 0.2) * Math.min(1, s.up / 0.12) : 0.01;
    });
    n.drops.slice(0, DROPS).forEach((d, i) => {
      const g = this.drops[i];
      g.visible = true;
      g.position.set(d.pos.x, d.pos.y, d.pos.z);
      g.rotation.y = time * 1.5 + i;
      const k = Math.max(0, Math.min(1, d.warn / NORMAL.rainWarn));
      g.getObjectByName('inner')!.scale.setScalar(Math.max(0.1, k) * NORMAL.rainRadius * 1.6 + 0.05);
    });
    n.waves.slice(0, WAVES).forEach((w, i) => {
      const g = this.waves[i];
      g.visible = true;
      g.position.set(w.centre.x, w.centre.y, w.centre.z);
      g.scale.set(w.r, 1, w.r);
      const f = 1 - w.r / NORMAL.waveReach;
      ((g.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.6 * f;
      ((g.children[1] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.9 * f;
    });
  }
}
