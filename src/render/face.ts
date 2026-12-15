// FACE, drawn: a dark, armoured core with a calm white mask for a face, gyro rings turning round it and
// fins behind, inside a turning shell of big hexagonal panels. Each panel is a honeycomb, like CLIP's
// walls: a faint plate with a field of little hex cells over it, light rippling through them, a bright rim.
//  - broken panels are gone (a gap you can see through); they flicker back in as they regrow, filling out;
//  - the ones about to fly glow white; fortified, the whole shell goes gold, locked, and spins faster;
//  - burst open, the core sags and its rings tumble;
//  - scanning, its eyes open into a lens and draw a beam along the floor: a thin red line first, then a
//    sheet of light from its eyes to the floor, sweeping (cut off by whatever's in its way);
//  - its cinematic: its bare core, dark-eyed, while its panels fly in from the walls one by one, swirling
//    in to their places; the shell seals with a flash and its eyes light;
//  - its pods: little domes on three legs, latched onto the walls with an eye that glows before each shot;
//    anchors, bigger and gold, tethered to it by a beam.
// Its pulses run out along the floor as rings. Also the reef's shield cores: little glowing hex crystals.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Box, Vec3 } from '../game/collision';
import { FACE, type FaceState, faceCentre, panelBuilt, panelWorld } from '../game/face';
import { VERTEX } from '../game/vertex';
import { CORE } from '../game/sim';

const CYAN = '#5fe0ff';
const RINGS = 3;
const UP = new THREE.Vector3(0, 1, 0);
const C_DIM = new THREE.Color('#0a4a60');
const C_BRIGHT = new THREE.Color('#bff8ff');
const C_GOLD_DIM = new THREE.Color('#6a4a08');
const C_GOLD = new THREE.Color('#ffe08a');
const C_WHITE = new THREE.Color('#ffffff');
const BLACK = new THREE.Color('#000000');
/** A honeycomb cell's radius. */
const CELL = 0.2;
const PODS = 12;

/** Hex cell centres (flat-topped) filling a flat-topped hexagon of radius `r`, in its plane (x, z). */
function cellsIn(r: number): [number, number][] {
  const out: [number, number][] = [];
  const across = 1.5 * CELL, up = Math.sqrt(3) * CELL;
  const inHex = (x: number, z: number) => {
    // A flat-topped hexagon: |z| ≤ √3/2 r, and |x|·√3/2 + |z|/2 ≤ √3/2 r
    const h = (Math.sqrt(3) / 2) * r;
    return Math.abs(z) <= h && Math.abs(x) * (Math.sqrt(3) / 2) + Math.abs(z) / 2 <= h;
  };
  const n = Math.ceil(r / across) + 1;
  for (let i = -n; i <= n; i++) {
    for (let j = -n; j <= n; j++) {
      const x = i * across, z = j * up + (i % 2 ? up / 2 : 0);
      if (inHex(x, z) && inHex(x * 1.12, z * 1.12)) out.push([x, z]);
    }
  }
  return out;
}

/** Where a 2D ray from (x, z) along (dx, dz) first meets one of the boxes (at height y), up to `max`. */
function rayReach(x: number, z: number, dx: number, dz: number, y: number, max: number, boxes: readonly Box[]): number {
  let best = max;
  for (const b of boxes) {
    if (y < b.min.y || y > b.max.y) continue;
    let t0 = 0, t1 = best;
    for (const [o, d, lo, hi] of [[x, dx, b.min.x, b.max.x], [z, dz, b.min.z, b.max.z]] as const) {
      if (Math.abs(d) < 1e-6) {
        if (o < lo || o > hi) {
          t0 = 1;
          t1 = 0;
        }
        continue;
      }
      let a = (lo - o) / d, c = (hi - o) / d;
      if (a > c) [a, c] = [c, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, c);
    }
    if (t0 <= t1 && t0 > 0.5) best = Math.min(best, t0);
  }
  return best;
}

interface PodMesh {
  g: THREE.Group;
  eye: THREE.Mesh;
  eyeMat: THREE.MeshBasicMaterial;
  tether: THREE.Mesh;
}

export class FaceMesh {
  private readonly root = new THREE.Group();
  private readonly shell = new THREE.Group();
  private readonly core = new THREE.Group();
  private readonly coreMat = new THREE.MeshStandardMaterial({ color: '#142a34', emissive: '#0a5a70', emissiveIntensity: 0.8, metalness: 0.75, roughness: 0.3, flatShading: true });
  private readonly armourMat = new THREE.MeshStandardMaterial({ color: '#c8d8e0', metalness: 0.7, roughness: 0.25 });
  private readonly glowMat = new THREE.MeshBasicMaterial({ color: CYAN, toneMapped: false });
  private readonly eyeMat = new THREE.MeshBasicMaterial({ color: CYAN, toneMapped: false });
  private readonly ringMat = new THREE.MeshStandardMaterial({ color: '#7a8a94', emissive: CYAN, emissiveIntensity: 0.4, metalness: 0.85, roughness: 0.25 });
  private readonly gyros: THREE.Group[] = [];
  private readonly eyes: THREE.Mesh[] = [];
  private readonly lens: THREE.Mesh;
  private readonly baseMat = new THREE.MeshBasicMaterial({ color: '#2aa8d0', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  private readonly baseNearMat = new THREE.MeshBasicMaterial({ color: '#2aa8d0', transparent: true, opacity: 0.03, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  private readonly primedMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  private readonly rimMat = new THREE.LineBasicMaterial({ color: '#bff4ff', transparent: true, opacity: 0.95, toneMapped: false });
  private readonly rimNearMat = new THREE.LineBasicMaterial({ color: '#bff4ff', transparent: true, opacity: 0.3, toneMapped: false });
  private readonly light = new THREE.PointLight(CYAN, 6, 16);
  private panels: { base: THREE.Mesh; rim: THREE.LineSegments }[] = [];
  /** Every panel's honeycomb, as one set of instances: cells × panels. */
  private cellRings: THREE.InstancedMesh | null = null;
  private cellFills: THREE.InstancedMesh | null = null;
  private cells: [number, number][] = [];
  private readonly rings: THREE.Mesh[] = [];
  private readonly pods: PodMesh[] = [];
  private readonly podBody = new THREE.MeshStandardMaterial({ color: '#2a3a44', metalness: 0.8, roughness: 0.3 });
  private readonly podShell = new THREE.MeshStandardMaterial({ color: '#9ab8c4', emissive: '#0a5a70', emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.3 });
  private readonly anchorShell = new THREE.MeshStandardMaterial({ color: '#d8b050', emissive: '#8a5a00', emissiveIntensity: 0.8, metalness: 0.7, roughness: 0.3 });
  private readonly tetherMat = new THREE.MeshBasicMaterial({ color: '#ffd060', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  /** The scan: its sheet of light (eye to floor) and its line on the floor, per beam. */
  private readonly beams: { sheet: THREE.Mesh; line: THREE.Mesh }[] = [];
  private readonly sheetMat = new THREE.MeshBasicMaterial({ color: '#9af0ff', transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  private readonly warnMat = new THREE.MeshBasicMaterial({ color: '#ff3a6a', transparent: true, opacity: 0.8, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  private readonly lineMat = new THREE.MeshBasicMaterial({ color: '#e8ffff', transparent: true, opacity: 0.95, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  private readonly scene: THREE.Object3D;
  private flashT = 99;
  private tumble = 0;
  private lastT = 0;

  constructor(scene: THREE.Object3D) {
    this.scene = scene;
    // The core: a faceted dark ball, plated over with armour, glowing seams between
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(FACE.core, 1), this.coreMat);
    ball.castShadow = true;
    this.core.add(ball);
    const seams = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(FACE.core * 1.01, 1)), new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.55, toneMapped: false }));
    this.core.add(seams);
    // Armour caps, top and bottom, and a band round its middle
    for (const s of [1, -1]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(FACE.core * 1.06, 18, 6, 0, Math.PI * 2, 0, Math.PI * 0.28), this.armourMat);
      if (s < 0) cap.rotation.x = Math.PI;
      this.core.add(cap);
    }
    const band = new THREE.Mesh(new THREE.TorusGeometry(FACE.core * 1.04, 0.06, 6, 36), this.armourMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = -0.38;
    this.core.add(band);
    // Fins round the back of its head, like a collar
    for (let i = 0; i < 6; i++) {
      const a = -1.1 + (i / 5) * 2.2; // round the back (+z: it looks down -z)
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.5), this.armourMat);
      fin.position.set(Math.sin(a) * FACE.core * 1.02, 0.1, Math.cos(a) * FACE.core * 1.02);
      fin.rotation.set(0.35, a, 0);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.4), this.glowMat);
      tip.position.y = 0.48;
      fin.add(tip);
      this.core.add(fin);
    }
    // Its face: a flat hexagonal mask with a brow, two slit eyes, a lens between them that opens to scan
    const mask = new THREE.Mesh(new THREE.CylinderGeometry(FACE.core * 0.8, FACE.core * 0.72, 0.16, 6), new THREE.MeshStandardMaterial({ color: '#eef6fa', metalness: 0.3, roughness: 0.2 }));
    mask.rotation.x = Math.PI / 2;
    mask.rotation.y = Math.PI / 6;
    mask.position.z = -FACE.core * 0.8;
    this.core.add(mask);
    const maskRim = new THREE.LineSegments(new THREE.EdgesGeometry(mask.geometry), new THREE.LineBasicMaterial({ color: CYAN, toneMapped: false }));
    maskRim.rotation.copy(mask.rotation);
    maskRim.position.copy(mask.position);
    this.core.add(maskRim);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.08), this.armourMat);
    brow.position.set(0, 0.3, -FACE.core * 0.9);
    this.core.add(brow);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.05), this.eyeMat);
      eye.position.set(s * 0.3, 0.12, -FACE.core * 0.9);
      eye.rotation.z = s * -0.12;
      this.core.add(eye);
      this.eyes.push(eye);
    }
    this.lens = new THREE.Mesh(new THREE.CircleGeometry(0.16, 6), this.eyeMat);
    this.lens.position.set(0, -0.12, -FACE.core * 0.9 - 0.02);
    this.lens.rotation.y = Math.PI;
    this.core.add(this.lens);
    // Gyro rings: three, each turning on its own axis
    [1.45, 1.7, 1.95].forEach((r, i) => {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(FACE.core * r, 0.045, 6, 48), this.ringMat);
      g.add(ring);
      // Studs on it
      for (let k = 0; k < 4; k++) {
        const stud = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), this.glowMat);
        const a = (k / 4) * Math.PI * 2 + i;
        stud.position.set(Math.cos(a) * FACE.core * r, Math.sin(a) * FACE.core * r, 0);
        g.add(stud);
      }
      this.gyros.push(g);
      this.root.add(g);
    });
    this.root.add(this.core, this.shell, this.light);
    this.root.visible = false;
    scene.add(this.root);
    for (let i = 0; i < RINGS; i++) {
      const r = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 1, 64),
        new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      r.rotation.x = -Math.PI / 2;
      r.visible = false;
      this.rings.push(r);
      scene.add(r);
    }
    for (let i = 0; i < 2; i++) {
      const sheet = new THREE.Mesh(new THREE.BufferGeometry(), this.sheetMat);
      sheet.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
      sheet.frustumCulled = false;
      const line = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.lineMat);
      line.frustumCulled = false;
      sheet.visible = line.visible = false;
      scene.add(sheet, line);
      this.beams.push({ sheet, line });
    }
  }

  /** A shot rang off the shell. */
  flash(_at: Vec3): void {
    this.flashT = 0;
  }

  /** One hexagonal panel per panel of the shell (rebuilt when the count changes: a core it salvaged). */
  private fit(n: number): void {
    if (this.panels.length === n) return;
    for (const p of this.panels) {
      this.shell.remove(p.base, p.rim);
      p.base.geometry.dispose();
      p.rim.geometry.dispose();
    }
    for (const m of [this.cellRings, this.cellFills]) {
      if (!m) continue;
      this.shell.remove(m);
      m.geometry.dispose();
      m.dispose();
    }
    this.panels = [];
    // As wide as the patch of shell each one covers (a little overlap so it reads as a closed shell)
    const r = FACE.shell * Math.sin(Math.acos(1 - 2 / n)) * 1.05;
    for (let i = 0; i < n; i++) {
      const geo = new THREE.CylinderGeometry(r, r, 0.06, 6);
      const base = new THREE.Mesh(geo, this.baseMat);
      const rim = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(r * 1.01, r * 1.01, 0.1, 6)), this.rimMat);
      this.shell.add(base, rim);
      this.panels.push({ base, rim });
    }
    // The honeycomb over each: flat-topped cells in the panel's plane (its corners point along x, as the
    // cylinder's do)
    this.cells = cellsIn(r * 0.96).map(([x, z]) => [x, z]);
    const count = this.cells.length * n;
    const add = THREE.AdditiveBlending;
    this.cellRings = new THREE.InstancedMesh(new THREE.RingGeometry(CELL * 0.72, CELL * 0.92, 6, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, blending: add, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), count);
    this.cellFills = new THREE.InstancedMesh(new THREE.CircleGeometry(CELL * 0.7, 6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.35, blending: add, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), count);
    for (const m of [this.cellRings, this.cellFills]) {
      m.frustumCulled = false;
      m.renderOrder = 2;
      m.setColorAt(0, C_DIM);
      this.shell.add(m);
    }
  }

  private podMesh(i: number): PodMesh {
    let p = this.pods[i];
    if (p) return p;
    const g = new THREE.Group();
    // Built facing +y (its normal), then turned onto the wall
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.podShell);
    body.position.y = 0.12;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.12, 6), this.podBody);
    base.position.y = 0.06;
    g.add(body, base);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.55, 5), this.podBody);
      leg.position.set(Math.cos(a) * 0.4, -0.02, Math.sin(a) * 0.4);
      leg.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), this.glowMat);
      foot.position.y = -0.27;
      leg.add(foot);
      g.add(leg);
    }
    const eyeMat = new THREE.MeshBasicMaterial({ color: CYAN, toneMapped: false });
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), eyeMat);
    eye.position.y = 0.42;
    g.add(eye);
    const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6, 1, true), this.tetherMat);
    tether.visible = false;
    tether.frustumCulled = false;
    this.scene.add(g, tether);
    p = { g, eye, eyeMat, tether };
    this.pods[i] = p;
    return p;
  }

  private syncPods(f: FaceState, centre: THREE.Vector3, time: number): void {
    const live = f.pods.filter((p) => p.alive).slice(0, PODS);
    const q = new THREE.Quaternion();
    for (let i = 0; i < Math.max(this.pods.length, live.length); i++) {
      const pod = live[i];
      if (!pod) {
        if (this.pods[i]) this.pods[i].g.visible = this.pods[i].tether.visible = false;
        continue;
      }
      const m = this.podMesh(i);
      m.g.visible = true;
      m.g.position.set(pod.pos.x, pod.pos.y, pod.pos.z);
      const n = f.sites[pod.site].normal;
      if (pod.state === 'flying') {
        // Tumbling through the air
        m.g.rotation.set(time * 9 + i, time * 7, 0);
      } else {
        q.setFromUnitVectors(UP, new THREE.Vector3(n.x, n.y, n.z));
        m.g.quaternion.copy(q);
      }
      m.g.scale.setScalar(pod.anchor ? 1.7 : 1);
      (m.g.children[0] as THREE.Mesh).material = pod.anchor ? this.anchorShell : this.podShell;
      // Its eye: dim while it warms up, bright when live, white and blinking before a shot
      const aiming = pod.telegraph > 0 && Math.floor(time * 18) % 2 === 0;
      m.eyeMat.color.set(pod.anchor ? '#ffd060' : aiming ? '#ffffff' : pod.state === 'warm' ? '#1a5a70' : '#ff4a6a');
      m.eye.scale.setScalar(aiming ? 1.5 : 1);
      // Anchors: a beam back to it
      m.tether.visible = pod.anchor && pod.state !== 'flying';
      if (m.tether.visible) {
        const a = new THREE.Vector3(pod.pos.x, pod.pos.y, pod.pos.z);
        const d = centre.clone().sub(a);
        const len = d.length();
        m.tether.position.copy(a).addScaledVector(d, 0.5);
        m.tether.quaternion.setFromUnitVectors(UP, d.normalize());
        m.tether.scale.set(1 + Math.sin(time * 20 + i) * 0.4, len, 1 + Math.sin(time * 20 + i) * 0.4);
      }
    }
  }

  /** `eye`: where the camera is (the near side of the shell fades as it comes close). `solids`: what cuts its scan off. */
  sync(b: Boss | null, time: number, eye?: THREE.Vector3, solids: readonly Box[] = []): void {
    const f = b?.face;
    for (const r of this.rings) r.visible = false;
    for (const bm of this.beams) bm.sheet.visible = bm.line.visible = false;
    if (!b || !f || b.mode === 'dead') {
      this.root.visible = false;
      for (const p of this.pods) p.g.visible = p.tether.visible = false;
      return;
    }
    this.root.visible = true;
    this.fit(f.panels.length);
    const c = faceCentre(b);
    this.root.position.set(c.x, c.y, c.z);
    this.flashT += 1 / 60;
    const dying = b.mode === 'dying';
    const burst = b.mode === 'dazed';
    const fort = f.fortified;
    // The core turns to face you, and bobs; burst open, it lolls
    this.core.rotation.set(burst ? Math.sin(time * 2.2) * 0.35 + 0.3 : 0, b.yaw, burst ? Math.sin(time * 1.7) * 0.25 : 0);
    this.core.position.y = Math.sin(time * 1.3) * 0.15;
    this.core.visible = dying ? Math.random() < 0.5 : true;
    const hot = b.mode === 'pulse' || b.mode === 'deploy';
    this.coreMat.emissiveIntensity = hot ? 1.6 + Math.sin(time * 30) * 0.4 : burst ? 1.2 + Math.sin(time * 8) * 0.5 : 0.8;
    this.coreMat.emissive.set(fort ? '#7a5000' : '#0a5a70');
    this.ringMat.emissive.set(fort ? '#ffb030' : CYAN);
    this.light.color.set(fort ? '#ffc040' : CYAN);
    this.light.intensity = b.mode === 'dormant' ? 3 : burst ? 9 : 6;
    // The gyros: steady, faster fortified, tumbling when it's burst
    this.tumble += (burst ? 1 : 0) - this.tumble * 0.05;
    this.gyros.forEach((g, i) => {
      const s = (fort ? 2.2 : 1) * (0.6 + i * 0.35);
      g.position.copy(this.core.position);
      g.rotation.set(time * s * (i === 1 ? -1 : 1) + i, time * s * 0.7 + i * 2, i * 0.8 + (burst ? Math.sin(time * 5 + i) * 0.6 : 0));
    });
    // Scanning: the eyes narrow, the lens opens wide and bright
    const scanning = b.mode === 'scan';
    const warn = scanning && b.t < FACE.scanWarn;
    for (const e of this.eyes) e.scale.set(1, scanning ? 0.5 : burst ? 0.4 : 1, 1);
    this.lens.scale.setScalar(scanning ? 1.6 + (warn ? Math.sin(time * 40) * 0.3 : 0) : 0.6);
    this.eyeMat.color.set(warn ? '#ff4a7a' : scanning ? '#ffffff' : fort ? '#ffd060' : CYAN);
    // Its cinematic: dark-eyed and dim till its shell seals (with a flash)
    const cine = f.cinematic && b.mode === 'intro';
    if (cine && b.t < FACE.cine.sealAt) {
      this.eyeMat.color.set('#0c2a34');
      this.light.intensity = 1.5;
      this.coreMat.emissiveIntensity = 0.25;
    }
    if (cine && this.lastT < FACE.cine.sealAt && b.t >= FACE.cine.sealAt) this.flashT = 0;
    this.lastT = b.t;

    const q = new THREE.Quaternion();
    // How close the camera is: from 3 m off the shell (nothing) to inside it (all of it faint)
    const toEye = eye ? new THREE.Vector3(eye.x - c.x, eye.y - c.y, eye.z - c.z) : null;
    const eyeDist = toEye?.length() ?? 99;
    const close = Math.min(1, Math.max(0, (FACE.shell + 3 - eyeDist) / 3));
    toEye?.normalize();
    const flash = Math.max(0, 1 - this.flashT * 6);
    const rings = this.cellRings!, fills = this.cellFills!;
    const cellM = new THREE.Matrix4(), panelM = new THREE.Matrix4(), out = new THREE.Matrix4();
    const lay = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    const col = new THREE.Color(), fillCol = new THREE.Color();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const dim = fort ? C_GOLD_DIM : C_DIM, bright = fort ? C_GOLD : C_BRIGHT;
    this.rimMat.color.set(fort ? '#ffe08a' : '#bff4ff');
    this.rimNearMat.color.copy(this.rimMat.color);
    this.baseMat.color.set(fort ? '#d0901a' : '#2aa8d0');
    this.baseMat.opacity = fort ? 0.18 : 0.12 + flash * 0.25;
    const nc = this.cells.length;
    f.panels.forEach((p, i) => {
      const { base, rim } = this.panels[i];
      const regrowing = p.regrow > 0;
      // Back in the last second of growing: flickering, filling out
      const back = regrowing && p.regrow < 0.8;
      // The cinematic: flying in from the walls, swirling into place
      const built = cine ? panelBuilt(f, b.t, i, f.panels.length) : 1;
      const shown = built > 0 && (!regrowing || (back && Math.floor(time * 20) % 2 === 0));
      base.visible = rim.visible = shown;
      if (!shown) {
        for (let k = 0; k < nc; k++) {
          rings.setMatrixAt(i * nc + k, zero);
          fills.setMatrixAt(i * nc + k, zero);
        }
        return;
      }
      const w = panelWorld(f, p);
      const d = new THREE.Vector3(w.x, w.y, w.z);
      const e = built * built * (3 - 2 * built);
      if (built < 1) d.applyAxisAngle(UP, (1 - e) * 1.4);
      q.setFromUnitVectors(UP, d);
      const grow = Math.max(0.2, back ? 1 - p.regrow / 0.8 : 1) * (0.5 + e * 0.5);
      for (const o of [base, rim]) {
        o.position.copy(d).multiplyScalar(FACE.shell + (1 - e) * 10);
        o.quaternion.copy(q);
        o.scale.setScalar(grow);
      }
      panelM.compose(base.position, q, new THREE.Vector3(grow, grow, grow));
      // Facing the camera (or all round it, from inside), and the camera close: faint
      const near = toEye !== null && close > 0 && (eyeDist < FACE.shell + 0.3 || d.dot(toEye) > 0.55 - close * 0.4);
      const primed = p.primed && Math.floor(time * 16) % 2 === 0;
      base.material = primed ? this.primedMat : near ? this.baseNearMat : this.baseMat;
      rim.material = near ? this.rimNearMat : this.rimMat;
      const cracked = p.hp < FACE.panelHp; // one hit in: half its cells out
      for (let k = 0; k < nc; k++) {
        const [x, z] = this.cells[k];
        const idx = i * nc + k;
        if (cracked && (k * 7 + i) % 3 === 0) {
          rings.setMatrixAt(idx, zero);
          fills.setMatrixAt(idx, zero);
          continue;
        }
        cellM.makeTranslation(x, 0.05, z).multiply(lay);
        out.multiplyMatrices(panelM, cellM);
        rings.setMatrixAt(idx, out);
        fills.setMatrixAt(idx, out);
        // A band of light running up the shell, and a slower shimmer across each panel
        const wy = d.y * FACE.shell + z * 0.3;
        const wave = Math.max(0, Math.sin(time * 2.6 - wy * 1.3 - x * 0.6));
        const shimmer = 0.5 + 0.5 * Math.sin(time * 1.3 + x * 3.1 + z * 2.7 + i);
        const kk = Math.min(1, 0.3 + wave * wave * 0.6 + shimmer * 0.15 + flash * 0.6);
        if (primed) col.copy(C_WHITE), fillCol.copy(C_WHITE).multiplyScalar(0.6);
        else {
          col.copy(dim).lerp(bright, kk);
          fillCol.copy(dim).multiplyScalar(0.35 + wave * 0.8);
        }
        if (near) col.multiplyScalar(0.25), fillCol.lerp(BLACK, 0.85);
        rings.setColorAt(idx, col);
        fills.setColorAt(idx, fillCol);
      }
    });
    rings.instanceMatrix.needsUpdate = fills.instanceMatrix.needsUpdate = true;
    if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    if (fills.instanceColor) fills.instanceColor.needsUpdate = true;

    f.waves.slice(0, RINGS).forEach((w, i) => {
      const m = this.rings[i];
      m.visible = true;
      m.position.set(w.centre.x, w.centre.y + 0.06, w.centre.z);
      m.geometry.dispose();
      m.geometry = new THREE.RingGeometry(Math.max(0, w.r - VERTEX.waveBand), w.r + VERTEX.waveBand, 64);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - w.r / FACE.pulseReach);
    });

    // The scan: from its lens down to the floor, then out along it to whatever's in the way
    if (scanning && f.scan) {
      const lens = new THREE.Vector3();
      this.lens.getWorldPosition(lens);
      for (let k = 0; k < f.scan.beams && k < this.beams.length; k++) {
        const a = f.scan.angle + (k * Math.PI * 2) / f.scan.beams;
        const dx = Math.cos(a), dz = Math.sin(a);
        const y = f.floorY + 0.5;
        const len = rayReach(f.home.x, f.home.z, dx, dz, y, FACE.scanReach, solids);
        const { sheet, line } = this.beams[k];
        line.visible = true;
        line.material = warn ? this.warnMat : this.lineMat;
        line.position.set(f.home.x + dx * len * 0.5, f.floorY + 0.04, f.home.z + dz * len * 0.5);
        line.rotation.set(-Math.PI / 2, 0, -a);
        line.scale.set(len, warn ? 0.08 + Math.abs(Math.sin(time * 30)) * 0.06 : 0.45, 1);
        this.warnMat.opacity = 0.5 + 0.4 * Math.abs(Math.sin(time * 18));
        if (!warn) {
          sheet.visible = true;
          const pos = sheet.geometry.getAttribute('position') as THREE.BufferAttribute;
          pos.setXYZ(0, lens.x, lens.y, lens.z);
          pos.setXYZ(1, f.home.x + dx * 0.8, f.floorY + 0.05, f.home.z + dz * 0.8);
          pos.setXYZ(2, f.home.x + dx * len, f.floorY + 0.05, f.home.z + dz * len);
          pos.needsUpdate = true;
          sheet.geometry.computeBoundingSphere();
          this.sheetMat.opacity = 0.18 + Math.sin(time * 25) * 0.05;
        }
      }
    }
    this.syncPods(f, new THREE.Vector3(c.x, c.y + this.core.position.y, c.z), time);
  }
}

/**
 * The shield cores lying about the reef. Each one's light stays in the scene when it's picked up, turned
 * down to nothing: hiding a light changes how many there are, and three.js then recompiles every lit
 * material at once (a stall of half a second or so, right as you grab one).
 */
/**
 * Mission 3's shield cores: a glowing hexagonal crystal in a dark frame, bobbing and turning. You shoot them to
 * pieces (CORE.hp hits): each hit flashes it white and cracks it more (lines of light across it), dims it, and
 * sets it shaking; broken or taken, it's gone (its light's off).
 */
export class CoreMeshes {
  private readonly cores: { g: THREE.Group; crystal: THREE.MeshStandardMaterial; cracks: THREE.LineSegments[]; light: THREE.PointLight }[] = [];

  constructor(scene: THREE.Object3D, cores: readonly { pos: Vec3 }[]) {
    const frame = new THREE.MeshStandardMaterial({ color: '#2a3a44', metalness: 0.8, roughness: 0.3 });
    const crackMat = new THREE.LineBasicMaterial({ color: '#ffffff' });
    cores.forEach((c, n) => {
      const g = new THREE.Group();
      const glow = new THREE.MeshStandardMaterial({ color: CYAN, emissive: CYAN, emissiveIntensity: 1.2, metalness: 0.3, roughness: 0.2 });
      const crystal = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.5, 6), glow);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 6), frame);
      top.position.y = 0.28;
      const bottom = top.clone();
      bottom.position.y = -0.28;
      g.add(crystal, top, bottom);
      // Its cracks, one set for each hit it's taken (shown as it takes them): jagged lines over its faces
      const cracks: THREE.LineSegments[] = [];
      for (let k = 0; k < 3; k++) {
        const pts: THREE.Vector3[] = [];
        for (let f = 0; f < 3; f++) {
          const a = ((k * 2 + f * 2 + n) / 6) * Math.PI * 2;
          let y = 0.22, x = Math.cos(a) * 0.33, z = Math.sin(a) * 0.33;
          for (let step = 0; step < 4; step++) {
            const a2 = a + (((step + k) % 3) - 1) * 0.25;
            const y2 = y - 0.11;
            const p2 = new THREE.Vector3(Math.cos(a2) * 0.33, y2, Math.sin(a2) * 0.33);
            pts.push(new THREE.Vector3(x, y, z), p2);
            ({ x, y, z } = p2);
          }
        }
        const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), crackMat);
        line.visible = false;
        g.add(line);
        cracks.push(line);
      }
      g.position.set(c.pos.x, c.pos.y, c.pos.z);
      const light = new THREE.PointLight(CYAN, 2.5, 6);
      light.position.copy(g.position);
      scene.add(g, light);
      this.cores.push({ g, crystal: glow, cracks, light });
    });
  }

  sync(cores: readonly { pos: Vec3; state: string; hp?: number; flash?: number }[], time: number): void {
    cores.forEach((c, i) => {
      const m = this.cores[i];
      if (!m) return;
      const here = c.state === 'here';
      m.g.visible = here;
      const hp = c.hp ?? CORE.hp, flash = c.flash ?? 0;
      const hurt = 1 - hp / CORE.hp;
      const shake = hurt > 0 ? Math.sin(time * 40 + i) * 0.03 * hurt : 0;
      m.g.position.set(c.pos.x + shake, c.pos.y + Math.sin(time * 2 + i) * 0.12, c.pos.z);
      m.g.rotation.y = time * (0.9 + hurt * 1.5) + i;
      m.cracks.forEach((line, k) => (line.visible = k < CORE.hp - hp));
      // White when hit; dimmer and flickering the more it's cracked
      m.crystal.emissive.set(flash > 0 ? '#ffffff' : CYAN);
      m.crystal.emissiveIntensity = flash > 0 ? 2.4 : 1.2 - hurt * 0.5 + (hurt > 0 ? Math.sin(time * 17 + i) * 0.25 * hurt : 0);
      m.light.intensity = here ? 2.5 * (1 - hurt * 0.4) + (flash > 0 ? 3 : 0) : 0;
      m.light.position.copy(m.g.position);
    });
  }
}
