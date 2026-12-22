// SPLINE, drawn (src/game/spline.ts), the way a curve's drawn in an editor. Its head: a control point (a bright
// diamond, an eye in it, a ring round it) with its two handles out either side on thin lines. Its body: one smooth
// glowing tube, winding away over the rails (straight down one when it charges; bent into corners when it's kinked;
// along the last line, all of it). The circuit: three rails of light in a figure of eight, ties across them, its control
// points and their handles hanging round it; a rail in danger glows hot, an erased piece flickers out. What it draws:
// knots, lashes, beams. Its own line: gold, gold nodes on it, arrows across to it where you get on.
import * as THREE from 'three';
import { ball, chamfer, paint, parts, plate, rod, turned, wear } from './armour';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { GRIND } from '../game/grind';
import { throb } from './calm';
import {
  LAP, SLANES, SPLINE, type SplineState, beamOn, beamWarning, chargeSpan, handleAt, handleUp, laneOff, lineShape, splineOpen, trackFrame, trackPoint,
} from '../game/spline';

/** Its colour, each phase; the last line's gold like its own lines. */
const PHASE = ['#6fe8ff', '#a78bff', '#ffffff', '#ffe28a'].map((c) => new THREE.Color(c));
const DANGER = new THREE.Color('#ff2f6e');
const GOLD = new THREE.Color('#ffd23f');
const RINGS = 72;
const SIDES = 8;
const TIE = 6;
const POLES = 14;
const V = (p: Vec3) => new THREE.Vector3(p.x, p.y, p.z);

export class SplineMesh {
  readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  // Its head
  private readonly head = new THREE.Group();
  private readonly core = new THREE.Group();
  private readonly eye: THREE.Mesh;
  private readonly halo: THREE.Mesh;
  private readonly target: THREE.Mesh;
  private readonly coreMat = this.mat(paint('#dce8f4', { metal: 0.35, rough: 0.6, worn: 0.5, emissive: '#6fe8ff', emissiveIntensity: 0.18 }));
  private readonly wire = this.mat(new THREE.MeshBasicMaterial({ color: '#6fe8ff' }));
  private readonly eyeMat = this.mat(new THREE.MeshBasicMaterial({ color: '#ff2f6e' }));
  private readonly knobs: THREE.Mesh[] = [];
  private readonly knobMats: THREE.MeshBasicMaterial[] = [];
  private readonly sticks: THREE.Mesh[] = [];
  private readonly light = new THREE.PointLight('#6fe8ff', 0, 45, 1.5);
  // Its body: a tube, its rings placed each frame. Each ring's place is kept relative to you, and eases to where it should be
  private readonly body: THREE.Mesh;
  private readonly bodyMat = this.mat(new THREE.MeshStandardMaterial({ color: '#16203c', emissive: '#6fe8ff', emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.5 }));
  private readonly bodyPos = new Float32Array(RINGS * SIDES * 3);
  private readonly bodyNor = new Float32Array(RINGS * SIDES * 3);
  private readonly rel = Array.from({ length: RINGS }, () => ({ d: 0, lat: 0, up: 8 }));
  private fresh = true;
  // The circuit
  private track: { key: SplineState['route']; group: THREE.Group; rails: THREE.InstancedMesh; tops: THREE.InstancedMesh; ties: THREE.InstancedMesh; spurs: THREE.Group; poles: THREE.Group; at: { s: number; lane: number; m: THREE.Matrix4 }[]; hidden: Uint8Array } | null = null;
  private readonly unit = this.geo(new THREE.BoxGeometry(1, 1, 1));
  private readonly steel = this.mat(new THREE.MeshStandardMaterial({ color: '#dfe9ff', roughness: 0.25, metalness: 0.7, emissive: '#1c4a66', emissiveIntensity: 0.5 }));
  private readonly topMat = this.mat(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  private readonly tieMat = this.mat(new THREE.MeshBasicMaterial({ color: '#2a7f9c', transparent: true, opacity: 0.5 }));
  // What it's drawn
  private readonly hazards = new THREE.Group();
  private readonly knotGeo = this.geo(new THREE.TorusKnotGeometry(0.72, 0.21, 72, 8, 2, 3));
  private readonly hot = this.mat(new THREE.MeshStandardMaterial({ color: '#ff5a90', emissive: DANGER, emissiveIntensity: 1.1, roughness: 0.3, metalness: 0.2 }));
  private readonly highMat = this.mat(new THREE.MeshStandardMaterial({ color: '#ffb05a', emissive: '#ff7a10', emissiveIntensity: 1, roughness: 0.3, metalness: 0.2 }));
  private readonly knots: THREE.Mesh[] = [];
  private readonly lows: THREE.Group[] = [];
  private readonly highs: THREE.Group[] = [];
  private readonly beams: THREE.InstancedMesh;
  private readonly beamMat = this.mat(new THREE.MeshBasicMaterial({ color: DANGER, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  // Its own line
  private line: THREE.Mesh | null = null;
  private lineKey = '';
  private readonly lineMat = this.mat(new THREE.MeshStandardMaterial({ color: '#fff3c0', emissive: GOLD, emissiveIntensity: 1, roughness: 0.2, metalness: 0.4 }));
  private readonly nodes: THREE.Group[] = [];
  private readonly gold = this.mat(new THREE.MeshBasicMaterial({ color: GOLD }));
  private readonly arrows: THREE.Mesh[] = [];
  private readonly tmp = new THREE.Object3D();
  private readonly colour = new THREE.Color();
  private readonly tint = new THREE.Color('#6fe8ff');

  constructor(scene: THREE.Object3D) {
    scene.add(this.root);
    this.root.visible = false;
    this.root.add(this.light, this.head, this.hazards);
    // (an octahedron still: eight plates of white armour on a dark frame, jointed along its edges, a node at each corner; its
    // eye's a lamp in a stepped socket, like the front of an engine)
    for (const m of Object.values(wear(this.core, parts('splineHead', (f) => {
      const R = 1.5, q = R / Math.sqrt(3), a = (R * Math.SQRT2) / Math.sqrt(3);
      f.put('frame', new THREE.OctahedronGeometry(1.36, 0)).put('line', new THREE.OctahedronGeometry(1.39, 0));
      for (let i = 0; i < 8; i++) {
        const n = new THREE.Vector3(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1).normalize(), up = new THREE.Vector3(0, i & 2 ? R : -R, 0).sub(n.clone().multiplyScalar(q)).normalize(), e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, n), up, n), 'ZYX');
        f.at(n.x * q, n.y * q, n.z * q, () => {
          const tri = (k: number, y0 = -0.5, y1 = 1): [number, number][] => { const w = (y: number) => ((1 - y) / 1.5) * a * k * 0.866; return y1 > 0.9 ? [[-w(y0), y0 * a * k], [w(y0), y0 * a * k], [0.06, y1 * a * k], [-0.06, y1 * a * k]] : [[-w(y0), y0 * a * k], [w(y0), y0 * a * k], [w(y1), y1 * a * k], [-w(y1), y1 * a * k]]; };
          f.put('white', plate(tri(0.9, -0.5, 0.05), 0.12, 0.04)).put('white', plate(tri(0.9, 0.1, 1), 0.12, 0.04)).put('steel', plate(tri(0.42, -0.4, 0.05), 0.1, 0.02), 0, -0.05, 0.06);
          for (const x of [-0.6, 0.6]) f.put('chrome', rod(0.035, 0.05, 8), x, -0.42, 0.07, Math.PI / 2);
        }, e.x, e.y, e.z);
      }
      for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, -1]] as const) f.put('steel', chamfer(0.34, 0.34, 0.34, 0.09), x * 1.46, y * 1.46, z * 1.46).put('line', ball(0.12, 10), x * 1.66, y * 1.66, z * 1.66);
      f.at(0, 0, 1.0, () => { f.put('steel', turned([[0.5, -0.3], [0.78, -0.2], [0.84, 0], [0.76, 0.14], [0.68, 0.18], [0.62, 0.12], [0.56, -0.1]], 36), 0, 0, 0, Math.PI / 2); f.round(10, () => f.put('chrome', rod(0.035, 0.05, 8), 0, 0.76, 0.16, Math.PI / 2)); });
      f.twice(() => f.put('white', plate([[0, -0.16], [1.5, 0.35], [1.7, 0.62], [0.2, 0.2]], 0.08, 0.03), 0.9, 0.5, -0.5, 0, 0.5, 0.1));
    }, 0.5), { white: this.coreMat, line: this.wire }))) m.castShadow = true;
    this.eye = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.5, 16, 12)), this.eyeMat);
    this.eye.position.z = 1.05;
    this.halo = new THREE.Mesh(this.geo(new THREE.TorusGeometry(2.1, 0.05, 6, 48)), this.wire);
    this.target = new THREE.Mesh(this.geo(new THREE.TorusGeometry(2.7, 0.09, 6, 4)), this.gold);
    this.head.add(this.core, this.eye, this.halo, this.target);
    const knob = this.geo(new THREE.OctahedronGeometry(0.72, 0));
    for (let i = 0; i < 2; i++) {
      const m = this.mat(new THREE.MeshBasicMaterial({ color: GOLD }));
      this.knobMats.push(m);
      const k = new THREE.Mesh(knob, m), s = new THREE.Mesh(this.unit, this.wire);
      this.knobs.push(k);
      this.sticks.push(s);
      this.root.add(k, s);
    }
    const g = this.geo(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(this.bodyPos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(this.bodyNor, 3).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i + 1 < RINGS; i++) for (let j = 0; j < SIDES; j++) {
      const a = i * SIDES + j, b = i * SIDES + ((j + 1) % SIDES), c = a + SIDES, d = b + SIDES;
      idx.push(a, b, c, b, d, c);
    }
    g.setIndex(idx);
    this.body = new THREE.Mesh(g, this.bodyMat);
    this.bodyMat.side = THREE.DoubleSide;
    this.body.frustumCulled = false;
    this.root.add(this.body);
    this.beams = new THREE.InstancedMesh(this.unit, this.beamMat, 90);
    this.beams.frustumCulled = false;
    this.beams.renderOrder = 5;
    this.hazards.add(this.beams);
    const node = this.geo(new THREE.OctahedronGeometry(0.85, 0)), arm = this.geo(new THREE.BoxGeometry(0.07, 0.07, 4.4)), dot = this.geo(new THREE.SphereGeometry(0.2, 8, 6));
    for (let i = 0; i < SPLINE.last.nodes.length; i++) {
      const n = new THREE.Group();
      n.add(new THREE.Mesh(node, this.gold), new THREE.Mesh(arm, this.gold));
      for (const z of [-2.2, 2.2]) {
        const d = new THREE.Mesh(dot, this.gold);
        d.position.z = z;
        n.add(d);
      }
      this.nodes.push(n);
      this.hazards.add(n);
    }
    const cone = this.geo(new THREE.ConeGeometry(0.42, 1.1, 4));
    for (let i = 0; i < 6; i++) {
      const a = new THREE.Mesh(cone, this.gold);
      this.arrows.push(a);
      this.hazards.add(a);
    }
  }

  sync(b: Boss | null, time: number): void {
    const s = b?.spline;
    if (!b || !s || b.mode === 'dormant') {
      this.root.visible = false;
      this.fresh = true;
      return;
    }
    this.root.visible = true;
    const gone = b.mode === 'dead', dying = b.mode === 'dying';
    this.tint.lerp(PHASE[s.phase], 0.06);
    this.syncTrack(b, s, time);
    this.syncHead(b, s, time);
    this.syncBody(b, s, time);
    this.syncHazards(s, time);
    this.syncLine(s, time);
    if (gone) this.head.visible = this.body.visible = false;
    if (dying) {
      this.core.scale.setScalar(Math.max(0.01, 1 - b.t / SPLINE.dyingTime));
      this.head.rotation.z = b.t * 9;
    }
  }

  /** Its head on its own, for its headshot on the radio (src/render/portraits.ts). */
  portrait(): THREE.Object3D {
    for (const o of this.root.children) o.visible = o === this.head;
    this.target.visible = false;
    this.root.visible = true;
    return this.root;
  }

  // ---- The circuit --------------------------------------------------------------------------------------------------

  private build(s: SplineState): NonNullable<SplineMesh['track']> {
    if (this.track) this.track.group.removeFromParent();
    const group = new THREE.Group();
    const at: { s: number; lane: number; m: THREE.Matrix4 }[] = [];
    const n = s.lanes[0].points.length - 1, R = GRIND.radius;
    const o = this.tmp;
    const place = (a: Vec3, c: Vec3, down: number) => {
      const A = V(a), C = V(c);
      o.position.copy(A).add(C).multiplyScalar(0.5);
      o.position.y -= down;
      o.scale.set(1, 1, A.distanceTo(C) + 0.08);
      o.lookAt(C.setY(C.y - down));
      o.updateMatrix();
      return o.matrix.clone();
    };
    // (in order along it, so it can be drawn a bit at a time)
    for (let i = 0; i < n; i++) s.lanes.forEach((r, lane) => at.push({ s: ((i + 0.5) / n) * LAP, lane, m: place(r.points[i], r.points[i + 1], R - 0.05) }));
    const tube = this.geo(new THREE.CylinderGeometry(R, R, 1, 10, 1, true).rotateX(Math.PI / 2));
    const strip = this.geo(new THREE.BoxGeometry(0.17, 0.05, 1).translate(0, R, 0));
    const make = (g: THREE.BufferGeometry, m: THREE.Material, count: number) => {
      const mesh = new THREE.InstancedMesh(g, m, count);
      mesh.frustumCulled = false;
      group.add(mesh);
      return mesh;
    };
    const rails = make(tube, this.steel, at.length), tops = make(strip, this.topMat, at.length);
    at.forEach((k, i) => {
      rails.setMatrixAt(i, k.m);
      tops.setMatrixAt(i, k.m);
      tops.setColorAt(i, this.tint);
    });
    const count = Math.floor(LAP / TIE), ties = make(this.unit, this.tieMat, count);
    for (let i = 0; i < count; i++) {
      const f = trackFrame(s, i * TIE);
      o.position.set(f.at.x, f.at.y - 0.45, f.at.z);
      o.rotation.set(0, Math.atan2(-f.f.x, -f.f.z), 0);
      o.scale.set(SPLINE.lane * 2 + 1.2, 0.06, 0.16);
      o.updateMatrix();
      ties.setMatrixAt(i, o.matrix);
    }
    // The spurs, off the roundhouse
    const spurs = new THREE.Group();
    for (const r of s.spurs ?? []) {
      const curve = new THREE.CatmullRomCurve3(r.points.map((p) => new THREE.Vector3(p.x, p.y - R + 0.05, p.z)));
      spurs.add(new THREE.Mesh(this.geo(new THREE.TubeGeometry(curve, 60, R, 10)), this.steel));
      const glow = new THREE.CatmullRomCurve3(r.points.map((p) => new THREE.Vector3(p.x, p.y + 0.03, p.z)));
      spurs.add(new THREE.Mesh(this.geo(new THREE.TubeGeometry(glow, 60, 0.07, 5)), this.wire));
    }
    group.add(spurs);
    // Its control points, and their handles, hanging round it
    const poles = new THREE.Group();
    const big = this.geo(new THREE.OctahedronGeometry(1.1, 0)), small = this.geo(new THREE.SphereGeometry(0.4, 10, 8));
    for (let i = 0; i < POLES; i++) {
      const x = ((i + 0.5) / POLES) * LAP, side = i % 2 ? 1 : -1;
      const f = trackFrame(s, x), p = trackPoint(s, x, side * 12.5, 2.5);
      const g = new THREE.Group();
      g.position.set(p.x, p.y, p.z);
      g.rotation.y = Math.atan2(-f.f.x, -f.f.z);
      const bar = new THREE.Mesh(this.unit, this.wire);
      bar.scale.set(0.07, 0.07, 18);
      g.add(new THREE.Mesh(big, this.wire), bar);
      for (const z of [-9, 9]) {
        const d = new THREE.Mesh(small, this.wire);
        d.position.z = z;
        g.add(d);
      }
      poles.add(g);
    }
    group.add(poles);
    this.root.add(group);
    this.track = { key: s.route, group, rails, tops, ties, spurs, poles, at, hidden: new Uint8Array(at.length) };
    return this.track;
  }

  private syncTrack(b: Boss, s: SplineState, time: number): void {
    const t = this.track?.key === s.route ? this.track : this.build(s);
    const shown = Math.floor((t.at.length / 3) * s.drawn) * 3;
    t.rails.count = t.tops.count = shown;
    t.ties.count = Math.floor((LAP / TIE) * s.drawn);
    t.spurs.visible = !!s.spurs && s.drawn > 0.02;
    t.poles.children.forEach((g, i) => (g.visible = s.drawn > (i + 1) / POLES));
    // Danger along a rail ahead: a beam's, the charge's. A piece about to be erased flickers; erased, it's gone
    const hot = [0, 0, 0];
    for (const h of s.hazards) if (h.kind === 'beam' && h.t >= 0) for (const l of h.lanes) hot[l + 1] = beamOn(h) ? 1 : 0.35 + 0.65 * Math.abs(Math.sin(h.t * 16));
    if (s.charge && s.charge.stage !== 'back') hot[s.charge.lane + 1] = 0.35 + 0.65 * Math.abs(Math.sin(time * 14));
    const here = ((s.ps % LAP) + LAP) % LAP;
    let moved = false;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < shown; i++) {
      const k = t.at[i];
      const d = ((k.s - here + LAP / 4 + LAP) % LAP) - LAP / 4; // (how far ahead: a quarter of a lap behind, at most)
      let hide = 0, warn = 0;
      for (const h of s.hazards) {
        if (h.kind !== 'gap' || !h.lanes.includes(SLANES[k.lane]) || s.ps + d < h.from || s.ps + d > h.to) continue;
        warn = 1;
        if (h.t >= SPLINE.gap.warn || Math.sin(time * 40 + k.s) > 0.75 - h.t) hide = 1;
      }
      if (t.hidden[i] !== hide) {
        t.hidden[i] = hide;
        t.rails.setMatrixAt(i, hide ? zero : k.m);
        t.tops.setMatrixAt(i, hide ? zero : k.m);
        moved = true;
      }
      // (a pulse runs on ahead along the rails: which way it's going, and how fast)
      const pulse = 0.55 + 0.45 * Math.max(0, Math.sin(k.s * 0.16 - time * 9)) ** 4;
      this.colour.copy(b.mode === 'dying' ? GOLD : this.tint).multiplyScalar(pulse);
      const red = Math.max(warn, d > -10 && d < 100 ? hot[k.lane] : 0);
      if (red) this.colour.lerp(DANGER, red);
      t.tops.setColorAt(i, this.colour);
    }
    if (moved) t.rails.instanceMatrix.needsUpdate = t.tops.instanceMatrix.needsUpdate = true;
    if (t.tops.instanceColor) t.tops.instanceColor.needsUpdate = true;
    this.tieMat.color.copy(this.tint).multiplyScalar(0.45);
    this.wire.color.copy(this.tint);
  }

  // ---- SPLINE ---------------------------------------------------------------------------------------------------------

  private syncHead(b: Boss, s: SplineState, time: number): void {
    const open = splineOpen(b), charging = !!chargeSpan(s), flash = b.flash > 0;
    this.head.visible = true;
    this.head.position.set(s.head.x, s.head.y, s.head.z);
    const you = trackPoint(s, s.ps, s.lat, s.up + 1.5);
    this.head.lookAt(you.x, you.y, you.z);
    this.head.scale.setScalar(charging ? 1.6 : 1);
    this.core.scale.set(1, 1 + 0.06 * Math.sin(time * 5), 1);
    this.core.rotation.z = open ? time * 7 : Math.sin(time * 2) * 0.15;
    this.coreMat.color.copy(open ? DANGER : PHASE[2]);
    this.coreMat.emissive.copy(open ? DANGER : this.tint);
    this.coreMat.emissiveIntensity = flash ? 1.6 : open ? 0.5 + 0.3 * throb(time, 18) : 0.7;
    this.eye.scale.setScalar(open ? 1.15 + 0.15 * Math.sin(time * 18) : charging ? 1.6 : 1);
    this.eyeMat.color.copy(open ? GOLD : DANGER);
    this.halo.rotation.set(time * 1.3, time * 0.9, 0);
    this.halo.visible = !open;
    this.target.visible = open;
    this.target.rotation.z = time * 2.4;
    this.target.scale.setScalar(1 + 0.12 * Math.sin(time * 12));
    this.light.position.copy(this.head.position);
    this.light.color.copy(open || charging ? DANGER : this.tint);
    this.light.intensity = b.mode === 'dead' ? 0 : flash ? 60 : open ? 18 : 40;
    // Its handles: out either side on their lines (over the rails they're burning), gold while they're there to shoot
    const at = V(s.head);
    for (const i of [0, 1] as const) {
      const on = s.handles[i] > 0 && s.act !== 'kink' && b.mode !== 'dying' && b.mode !== 'dead' && s.act !== 'last' && !charging;
      const p = V(handleAt(s, i));
      this.knobs[i].visible = this.sticks[i].visible = on;
      this.knobs[i].position.copy(p);
      this.knobs[i].rotation.y = time * 3 * (i ? 1 : -1);
      const burning = s.hazards.some((h) => h.kind === 'beam' && (beamWarning(h) || beamOn(h)));
      this.knobMats[i].color.copy(burning ? DANGER : handleUp(b, i) ? GOLD : this.tint);
      this.knobs[i].scale.setScalar((0.75 + 0.35 * (s.handles[i] / SPLINE.handle.hp)) * (flash ? 1.2 : 1));
      const st = this.sticks[i];
      st.position.copy(at).add(p).multiplyScalar(0.5);
      st.scale.set(0.09, 0.09, Math.max(0.01, at.distanceTo(p)));
      st.lookAt(p);
    }
  }

  /** Where a bit of its body should be (`k`: 0 at its head, 1 its tail), along from you, across, over. */
  private bodyWants(b: Boss, s: SplineState, k: number, time: number): { d: number; lat: number; up: number } {
    if (b.mode === 'intro' && s.drawn < 1) return { d: s.hd - k * 70, lat: Math.sin(k * 16 - time * 5) * 1.6 * Math.min(1, k * 6), up: s.hup + Math.cos(k * 16 - time * 5) * 1.2 * k };
    const span = chargeSpan(s);
    if (span || s.charge?.stage === 'mark2') {
      const way = s.charge!.stage === 'run' ? 1 : -1;
      return { d: s.hd + way * k * SPLINE.charge.body, lat: s.hlat + Math.sin(k * 9 - time * 12) * 0.35 * k, up: s.hup + Math.cos(k * 9 - time * 12) * 0.35 * k };
    }
    if (s.line && (s.act === 'draw' || s.act === 'last')) {
      // Along its line, behind its head (the last one: under all of the end of it)
      const len = s.line.last ? SPLINE.last.len : SPLINE.line.len, u = Math.max(0, s.line.drawn * len - k * (s.line.last ? 110 : 60));
      const q = lineShape(s.line.side, s.line.last, u), w = Math.sin(u * 0.4 - time * 6) * 0.5;
      return { d: s.line.s0 + u - s.ps, lat: q.lat + w, up: q.up - 0.95 + (k < 0.05 ? (s.hup - q.up + 0.95) * (1 - k * 20) : 0) };
    }
    if (s.act === 'kink') {
      // Bent into corners
      const z = (k * 7) % 2;
      return { d: s.hd + 1 + k * 15, lat: s.hlat + (z < 1 ? z * 2 - 1 : 3 - z * 2) * 3 * Math.min(1, k * 7), up: s.hup + k * 6 + (Math.floor(k * 7) % 2) * 0.9 };
    }
    // Winding away over the rails ahead (well over them: you can see what's on them)
    const a = k * 11 - time * 1.8, r = 3.4 * Math.min(1, k * 5) * (1 - 0.3 * k);
    return { d: s.hd + 0.5 + k * 48, lat: s.hlat * (1 - k) + Math.cos(a) * r * 1.5, up: s.hup + (4.4 + Math.sin(a) * r * 0.7) * Math.min(1, k * 5) };
  }

  private syncBody(b: Boss, s: SplineState, time: number): void {
    this.body.visible = true;
    this.bodyMat.emissive.copy(s.act === 'kink' || chargeSpan(s) ? DANGER : this.tint);
    this.bodyMat.emissiveIntensity = b.flash > 0 ? 2.5 : 0.6;
    const quick = b.mode === 'intro' ? 0.6 : chargeSpan(s) ? 0.5 : 0.14;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < RINGS; i++) {
      const k = i / (RINGS - 1), w = this.bodyWants(b, s, k, time), r = this.rel[i];
      const e = this.fresh ? 1 : i === 0 ? 1 : quick;
      if (b.mode === 'dying') {
        // Let go: it straightens, spreads and falls
        r.up += (Math.sin(i * 7.3) * 0.12 - 0.02 * b.t * b.t) * 1;
        r.lat += Math.cos(i * 4.1) * 0.12;
        r.d -= (s.speed / 60) * 0.98;
      } else {
        r.d += (w.d - r.d) * e;
        r.lat += (w.lat - r.lat) * e;
        r.up += (w.up - r.up) * e;
      }
      pts.push(V(trackPoint(s, s.ps + r.d, r.lat, r.up)));
    }
    this.fresh = false;
    const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), U = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < RINGS; i++) {
      T.copy(pts[Math.min(RINGS - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]);
      if (T.lengthSq() < 1e-6) T.set(0, 0, 1);
      T.normalize();
      N.crossVectors(T, U);
      if (N.lengthSq() < 1e-4) N.set(1, 0, 0);
      N.normalize();
      B.crossVectors(T, N);
      const k = i / (RINGS - 1);
      let rad = ((s.act === 'last' ? 0.4 : 0.62) * (1 - k * 0.85) + 0.05) * (1 + 0.12 * Math.sin(k * 60 - time * 10));
      if (b.mode === 'dying') rad *= Math.max(0, 1 - b.t / (SPLINE.dyingTime * 0.8));
      for (let j = 0; j < SIDES; j++) {
        const a = (j / SIDES) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), o = (i * SIDES + j) * 3;
        const nx = N.x * c + B.x * q, ny = N.y * c + B.y * q, nz = N.z * c + B.z * q;
        this.bodyPos[o] = pts[i].x + nx * rad;
        this.bodyPos[o + 1] = pts[i].y + ny * rad;
        this.bodyPos[o + 2] = pts[i].z + nz * rad;
        this.bodyNor[o] = nx;
        this.bodyNor[o + 1] = ny;
        this.bodyNor[o + 2] = nz;
      }
    }
    this.body.geometry.attributes.position.needsUpdate = true;
    this.body.geometry.attributes.normal.needsUpdate = true;
  }

  // ---- What it draws --------------------------------------------------------------------------------------------------

  /** A lash: bars across, a diamond on each end. */
  private lash(high: boolean): THREE.Group {
    const g = new THREE.Group(), L = high ? SPLINE.high : SPLINE.low, m = high ? this.highMat : this.hot;
    const w = SPLINE.lane * 2 + 3.4, bars = high ? 3 : 1;
    for (let i = 0; i < bars; i++) {
      const bar = new THREE.Mesh(this.unit, m), t = (L.to - L.from) / bars;
      bar.scale.set(w, t * (high ? 0.55 : 0.8), 0.35);
      bar.position.y = L.from + t * (i + 0.5);
      g.add(bar);
    }
    for (const x of [-w / 2, w / 2]) {
      const d = new THREE.Mesh(this.unit, m);
      d.scale.setScalar(0.8);
      d.rotation.set(Math.PI / 4, 0, Math.PI / 4);
      d.position.set(x, (L.from + L.to) / 2, 0);
      g.add(d);
    }
    this.hazards.add(g);
    return g;
  }

  private syncHazards(s: SplineState, time: number): void {
    let k = 0;
    const used = [0, 0];
    const pop = (t: number) => Math.min(1, t / SPLINE.grow) * (t < SPLINE.grow * 1.6 ? 1.15 : 1);
    const bar = (high: boolean, p: Vec3, yaw: number, size: number, narrow: boolean) => {
      const list = high ? this.highs : this.lows, i = used[high ? 1 : 0]++;
      const g = (list[i] ??= this.lash(high));
      g.visible = true;
      g.position.set(p.x, p.y, p.z);
      g.rotation.y = yaw;
      g.scale.set(size * (narrow ? 0.45 : 1), 1, 1);
    };
    for (const h of s.hazards) {
      if (h.kind === 'knot') {
        const m = (this.knots[k] ??= (() => {
          const n = new THREE.Mesh(this.knotGeo, this.hot);
          this.hazards.add(n);
          return n;
        })());
        k++;
        const p = trackPoint(s, h.s, laneOff(h.lane), 0.95);
        m.visible = true;
        m.position.set(p.x, p.y, p.z);
        m.rotation.set(time * 1.4, time * 1.9 + h.s, 0);
        m.scale.setScalar(pop(h.t) * (0.8 + 0.2 * (h.hp / SPLINE.knot.hp)));
      } else if (h.kind === 'lash') {
        const f = trackFrame(s, h.s);
        bar(h.high, f.at, Math.atan2(-f.f.x, -f.f.z), pop(h.t), false);
      }
    }
    if (s.line && s.rail && s.line.drawn >= 1) for (const l of s.line.lashes) {
      const f = trackFrame(s, s.line.s0 + 100); // (near enough which way it runs; the exact way, from its own points)
      const i = s.path.reduce((a, p, j) => (Math.hypot(p.x - l.pos.x, p.z - l.pos.z) < Math.hypot(s.path[a].x - l.pos.x, s.path[a].z - l.pos.z) ? j : a), 0);
      const a = s.path[Math.max(0, i - 1)], c = s.path[Math.min(s.path.length - 1, i + 1)];
      const yaw = a && c ? Math.atan2(-(c.x - a.x), -(c.z - a.z)) : Math.atan2(-f.f.x, -f.f.z);
      bar(l.high, l.pos, yaw, 1, true);
    }
    for (let i = k; i < this.knots.length; i++) this.knots[i].visible = false;
    this.lows.forEach((g, i) => i >= used[0] && (g.visible = false));
    this.highs.forEach((g, i) => i >= used[1] && (g.visible = false));
    // The beams: down the length of two rails, from its handles to behind you
    let n = 0;
    const o = this.tmp;
    const beam = s.hazards.find((h) => h.kind === 'beam' && h.t >= 0);
    if (beam?.kind === 'beam') {
      const on = beamOn(beam);
      this.beamMat.opacity = on ? 0.24 : 0.12 + 0.12 * Math.sin(beam.t * 30);
      for (const l of beam.lanes) for (let x = -14; x < s.hd && n < 90; x += 2) {
        const f = trackFrame(s, s.ps + x + 1), p = trackPoint(s, s.ps + x + 1, laneOff(l), on ? 1.4 : 0.12);
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(0, Math.atan2(-f.f.x, -f.f.z), 0);
        o.scale.set(on ? 1.3 + 0.5 * Math.sin(time * 50 + x) : 2.2, on ? 2.5 : 0.04, 2.02);
        o.updateMatrix();
        this.beams.setMatrixAt(n++, o.matrix);
      }
    }
    this.beams.count = n;
    this.beams.visible = n > 0;
    this.beams.instanceMatrix.needsUpdate = true;
  }

  private syncLine(s: SplineState, time: number): void {
    const L = s.line, pts = L && s.rail ? s.rail.points : null;
    const key = pts && L ? `${L.s0}:${pts.length}` : '';
    if (key !== this.lineKey) {
      this.lineKey = key;
      if (this.line) {
        this.line.geometry.dispose();
        this.line.removeFromParent();
        this.line = null;
      }
      if (pts && pts.length >= 2) {
        const r = GRIND.radius * 1.3;
        const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, p.y - (r - 0.05), p.z)));
        this.line = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(4, pts.length * 2), r, 8), this.lineMat);
        this.hazards.add(this.line);
      }
    }
    this.lineMat.emissiveIntensity = 0.9 + 0.3 * Math.sin(time * 8);
    this.nodes.forEach((g, i) => {
      const n = s.nodes[i];
      g.visible = !!n && !!L && n.alive && L.drawn * (L.last ? SPLINE.last : SPLINE.line).len >= (L.last ? SPLINE.last : SPLINE.line).nodes[i];
      if (!g.visible) return;
      g.position.set(n.pos.x, n.pos.y + 1.1, n.pos.z);
      const f = trackFrame(s, L!.s0 + (L!.last ? SPLINE.last : SPLINE.line).nodes[i]);
      g.rotation.y = Math.atan2(-f.f.x, -f.f.z);
      g.children[0].rotation.y = time * 3 + i;
      g.scale.setScalar(1 + 0.12 * Math.sin(time * 7 + i));
    });
    // Arrows, across from the outer rail to where you get on
    this.arrows.forEach((a, i) => {
      a.visible = !!L && !L.ridden && L.drawn > 0.3;
      if (!a.visible) return;
      const x = L!.s0 + 4 + i * 7, f = trackFrame(s, x);
      const p = trackPoint(s, x, L!.side * (4.6 + 1.0 * ((time * 1.8 + i * 0.12) % 1)), 0.7);
      a.position.set(p.x, p.y, p.z);
      a.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(f.r.x * L!.side, 0, f.r.z * L!.side));
    });
  }

  private geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }
  private mat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }
  dispose(): void {
    this.root.removeFromParent();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.line?.geometry.dispose();
  }
}
