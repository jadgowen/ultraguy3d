// CLIP, drawn: a lanky figure made of slices that don't quite line up (legs that taper to nothing: it
// hovers; long arms ending in points), mint, with magenta and blue echoes either side of every slice. When
// it flickers out it's a faint, jumping ghost; stalled it shakes itself apart; beaten, its slices drift off.
//  - Behind its sheet, where nothing's drawn, it's only its own wireframe, and so are its copies (magenta); in the
//    world, it's solid, with a selection box round it.
//  - Its echo: a ring on the floor and a wireframe of you at each marker, going from mint to red as it comes due.
//  - Its walls of glitch, and its cage: honeycomb, magenta and locked, or mint (and you can dash through it).
//  - Its cinematic: it renders in a slice at a time from the head down, its selection box flickering
//    round it; copies itself out in a ring; snaps back.
// Also the edge of the world (Mission 7): a wall of glitching grid where the collapse has got to, and CLIP
// showing up for a moment when it leaves a wall across your way.
import * as THREE from 'three';
import { chamfer, paint, parts, plate, turned, wear } from './armour';
import type { Boss } from '../game/boss';
import { CLIP, clipDrawn } from '../game/clip';
import type { CollapseState } from '../game/collapse';
import type { Vec3 } from '../game/collision';
import { hexMaterial } from './sheets';
import { beat, flick, noise } from './calm';

export const MINT = '#40ffd0';
export const MAGENTA = '#ff40c0';
const BLUE = '#40a0ff';
/** Its body's slices, bottom to top: [height, width, depth]. */
const BODY: [number, number, number][] = [
  [0.22, 0.1, 0.1],
  [0.42, 0.18, 0.16],
  [0.62, 0.28, 0.22],
  [0.82, 0.4, 0.28],
  [1.0, 0.5, 0.3],
  [1.18, 0.44, 0.3],
  [1.36, 0.62, 0.36],
  [1.54, 0.78, 0.4],
  [1.72, 0.96, 0.42],
  [1.9, 0.2, 0.2], // its neck
  [2.06, 0.42, 0.42], // its head
  [2.24, 0.46, 0.44],
  [2.42, 0.34, 0.36],
];
const HEAD = 11;
/** Each arm's slices, top down (from the shoulder): [drop, width]. The last's a long point. */
const ARM: [number, number][] = [
  [0, 0.2],
  [0.2, 0.17],
  [0.4, 0.15],
  [0.6, 0.13],
  [0.8, 0.11],
];
const SLICE_H = 0.15;

interface Slice {
  g: THREE.Group;
  base: THREE.Vector3;
  /** Its order rendering in (0: first, the top of its head). */
  rank: number;
}

/** One CLIP: itself, or one of its copies (the colours the other way round). */
class Figure {
  readonly root = new THREE.Group();
  private readonly slices: Slice[] = [];
  private readonly arms: THREE.Group[] = [];
  private readonly core: THREE.MeshStandardMaterial;
  /** What's between its plates (the real one's only: its copies are all one colour). */
  private readonly dark: THREE.MeshStandardMaterial;
  private readonly echoA: THREE.MeshBasicMaterial;
  private readonly echoB: THREE.MeshBasicMaterial;
  private readonly eyes: THREE.MeshBasicMaterial;
  private readonly cage = new THREE.Group();
  private readonly cageMat = new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 0.18, gapSize: 0.1, transparent: true });
  private readonly handleMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true });

  private wired = false;

  constructor(scene: THREE.Object3D, copy: boolean) {
    this.core = paint(copy ? '#b02a86' : '#2fae90', { metal: 0.45, rough: 0.6, worn: 0.35, emissive: copy ? MAGENTA : MINT, emissiveIntensity: 0.38, transparent: true });
    this.dark = copy ? this.core : paint('#12202a', { metal: 0.7, rough: 0.7, worn: 0.3, transparent: true });
    this.echoA = new THREE.MeshBasicMaterial({ color: copy ? MINT : MAGENTA, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.echoB = new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.eyes = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true });
    const mats = { core: this.core, dark: this.dark, lit: this.core };
    // A slice of it: a dark board, a plate over its front and its back, one down each side, all bevelled; a rib of contacts
    const slice = (w: number, d: number) => {
      const g = new THREE.Group(), a = new THREE.Group();
      const geo = new THREE.BoxGeometry(w, SLICE_H, d);
      wear(a, parts(`clip${w},${d}`, (f) => {
        const h = SLICE_H;
        f.put('dark', chamfer(w * 0.86, h * 1.15, d * 0.8, 0.02)).put('core', chamfer(w, h * 0.62, d, 0.03, { tx: 0.92, tz: 0.9 }), 0, 0.012, 0).put('core', chamfer(w * 0.55, h * 0.8, d * 0.22, 0.02), 0, 0, -d * 0.46).put('core', chamfer(w * 0.34, h * 0.9, d * 0.24, 0.02), 0, 0, d * 0.48);
        if (w > 0.35) f.twice(() => f.put('dark', new THREE.BoxGeometry(w * 0.1, h * 0.3, 0.012), w * 0.36, 0.01, -d * 0.49).put('core', chamfer(0.04, h * 0.95, d * 0.5, 0.012), w * 0.49, 0, 0));
      }, 0.3), mats);
      const b = new THREE.Mesh(geo, this.echoA);
      const c = new THREE.Mesh(geo, this.echoB);
      b.position.x = 0.06;
      c.position.x = -0.06;
      g.add(a, b, c);
      return g;
    };
    const n = BODY.length + ARM.length;
    BODY.forEach(([y, w, d], i) => {
      const g = slice(w, d);
      g.position.y = y;
      if (i === HEAD) {
        for (const x of [-0.11, 0.11]) {
          const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.02), this.eyes);
          eye.position.set(x, 0.01, -0.23);
          g.add(eye);
        }
        // (a hood of plates round it, a jaw, a crest: src/render/armour.ts)
        const hood = new THREE.Group();
        wear(hood, parts('clipHood', (f) => {
          f.put('core', plate([[-0.25, 0.1], [0.25, 0.1], [0.2, 0.28], [0.07, 0.34], [-0.07, 0.34], [-0.2, 0.28]], 0.06, 0.02), 0, 0, -0.24, 0.2).put('dark', chamfer(0.44, 0.14, 0.05, 0.015), 0, 0.01, -0.21);
          f.twice(() => f.put('core', plate([[-0.16, -0.3], [0.1, -0.22], [0.2, 0.12], [0.05, 0.3], [-0.16, 0.2]], 0.045, 0.015), 0.255, 0, 0, 0, Math.PI / 2, 0).put('core', chamfer(0.05, 0.16, 0.05, 0.012), 0.13, -0.17, -0.23, 0, 0, 0.35).put('core', plate([[0, 0], [0.16, 0], [0.34, 0.14], [0.05, 0.1]], 0.03, 0.01), 0.09, 0.24, 0.0, 0, -1.35, 0));
          f.put('core', turned([[0, 0.1], [0.05, 0.08], [0.07, 0], [0, 0]].reverse() as [number, number][], 8), 0, -0.26, -0.2);
        }, 0.3), mats);
        g.add(hood);
        // A scanline across its face
        const scan = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.012, 0.02), this.eyes);
        scan.position.set(0, -0.05, -0.23);
        g.add(scan);
      }
      this.root.add(g);
      this.slices.push({ g, base: g.position.clone(), rank: Math.round(((BODY.length - 1 - i) / (BODY.length - 1)) * (n - 1)) });
    });
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.58, 1.72, 0);
      ARM.forEach(([drop, w], i) => {
        const g = slice(w, w);
        g.position.y = -drop;
        arm.add(g);
        this.slices.push({ g, base: g.position.clone(), rank: 3 + i * 2 });
      });
      // Its point
      const tip = new THREE.Group();
      wear(tip, parts('clipBlade', (f) => {
        f.put('dark', chamfer(0.12, 0.12, 0.12, 0.025), 0, -0.98, 0).put('core', plate([[-0.045, 0], [0.05, 0.02], [0.02, -0.62], [-0.005, -0.72], [-0.06, -0.3]], 0.035, 0.012), 0, -1.0, 0, 0, Math.PI / 2, 0);
        f.twice(() => f.put('core', plate([[-0.025, 0], [0.025, 0], [0.012, -0.32], [-0.004, -0.38]], 0.025, 0.008), 0.055, -0.99, -0.02, 0.12, Math.PI / 2, 0.18));
      }, 0.3), mats);
      arm.add(tip);
      this.arms.push(arm);
      this.root.add(arm);
    }
    // Its selection box: dashed edges, and a handle on each corner
    const box = new THREE.BoxGeometry(1.7, 3, 1.3);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(box), this.cageMat);
    edges.computeLineDistances();
    this.cage.add(edges);
    for (const x of [-0.85, 0.85]) for (const y of [-1.5, 1.5]) for (const z of [-0.65, 0.65]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), this.handleMat);
      h.position.set(x, y, z);
      this.cage.add(h);
    }
    this.cage.position.y = 1.35;
    this.cage.visible = false;
    this.root.add(this.cage);
    this.root.visible = false;
    scene.add(this.root);
  }

  hide(): void {
    this.root.visible = false;
  }

  /** Only the frame of it (it's not in the drawn world). */
  wire(on: boolean): void {
    this.core.wireframe = this.echoA.wireframe = this.echoB.wireframe = this.wired = on;
  }

  /**
   * `jitter`: how far its slices slide about; `spread`: coming apart (0 to 1+); `build`: how much of it's
   * rendered in (0 to 1, from the top of its head down); `raise`: its arms up and out (0 to 1); `cage`: its
   * selection box (0 to 1).
   */
  set(o: { pos: Vec3; yaw: number; alpha: number; jitter: number; spread?: number; build?: number; raise?: number; cage?: number; time: number; bob?: boolean }): void {
    const { pos, yaw, alpha, jitter, time } = o;
    const spread = o.spread ?? 0, build = o.build ?? 1, raise = o.raise ?? 0, cage = o.cage ?? 0;
    this.root.visible = alpha > 0.01;
    if (!this.root.visible) return;
    const bob = o.bob === false ? 0 : Math.sin(time * 3 + pos.x) * 0.08;
    this.root.position.set(pos.x, pos.y + 0.15 + bob, pos.z);
    this.root.rotation.y = yaw;
    const rnd = (k: number) => (Math.random() - 0.5) * 2 * k;
    const n = BODY.length + ARM.length;
    const shown = build * n;
    this.slices.forEach((s, i) => {
      const on = s.rank < shown;
      s.g.visible = on;
      if (!on) return;
      // Just rendered in: it jumps about before it settles
      const fresh = shown - s.rank < 1.5 && build < 1 ? 4 : 1;
      const big = Math.random() < 0.06 ? 3 : 1;
      s.g.position.set(
        s.base.x + rnd(jitter * big * fresh) + Math.sin(i * 2.1) * spread * 3,
        s.base.y + i * spread * 0.3,
        s.base.z + rnd(jitter * 0.5) + Math.cos(i * 1.7) * spread * 3,
      );
      s.g.children[1].position.x = 0.06 + rnd(jitter * 0.6) + spread * 0.3;
      s.g.children[2].position.x = -0.06 + rnd(jitter * 0.6) - spread * 0.3;
    });
    this.arms.forEach((a, i) => {
      const side = i === 0 ? -1 : 1;
      a.rotation.z = side * (0.12 + raise * 1.1) + Math.sin(time * 2 + i) * 0.05;
      a.rotation.x = -raise * 0.5;
    });
    this.core.opacity = this.dark.opacity = alpha;
    // (as lines, its other colours washed it out to white: the real one's mint, a copy's magenta, and you should see which)
    this.echoA.opacity = alpha * (this.wired ? 0.08 : 0.7);
    this.echoB.opacity = alpha * (this.wired ? 0.08 : 0.5);
    this.eyes.opacity = alpha;
    this.cage.visible = cage > 0.01;
    if (this.cage.visible) {
      this.cageMat.opacity = cage;
      this.handleMat.opacity = cage;
      (this.cageMat as unknown as { dashOffset: number }).dashOffset = -time * 0.6;
      this.cage.rotation.y = Math.sin(time * 0.7) * 0.05;
    }
  }
}

/** Its copies (and the cinematic's) at most. */
const COPIES = 8;
/** Echo markers at most. */
const ECHOES = 20;
/** Walls of glitch crossing at once, at most. */
const WALLS = 3;

interface Marker {
  g: THREE.Group;
  ring: THREE.MeshBasicMaterial;
  ghost: THREE.MeshBasicMaterial;
}

export class ClipMesh {
  private readonly me: Figure;
  private readonly copies: Figure[] = [];
  private readonly light = new THREE.PointLight(MINT, 0, 9);
  private readonly markers: Marker[] = [];
  private readonly walls: { g: THREE.Group; mat: THREE.ShaderMaterial; edge: THREE.LineBasicMaterial }[] = [];
  private readonly cell = new THREE.Group();
  private readonly cellMat = hexMaterial();
  private readonly cellEdge = new THREE.LineBasicMaterial({ color: MINT, transparent: true, toneMapped: false });
  private readonly locks: THREE.Mesh[] = [];
  /** Its cage, just broken (it flies apart). */
  private burst = 0;
  /** Showing up during the run (by a wall it left): where, and since when. */
  private cameoAt: Vec3 | null = null;
  private cameoT = 0;

  constructor(scene: THREE.Object3D) {
    this.me = new Figure(scene, false);
    for (let i = 0; i < COPIES; i++) {
      this.copies.push(new Figure(scene, true));
    }
    // (The light stays in the scene: dark when there's nothing to light)
    scene.add(this.light);
    const ringGeo = new THREE.RingGeometry(0.95, 1.25, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ghostGeo = new THREE.CapsuleGeometry(0.32, 1.0, 3, 8);
    for (let i = 0; i < ECHOES; i++) {
      const g = new THREE.Group();
      const ring = new THREE.MeshBasicMaterial({ color: MINT, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      const ghost = new THREE.MeshBasicMaterial({ color: MINT, transparent: true, wireframe: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const r = new THREE.Mesh(ringGeo, ring);
      r.position.y = 0.05;
      const gh = new THREE.Mesh(ghostGeo, ghost);
      gh.position.y = 0.85;
      g.add(r, gh);
      g.visible = false;
      scene.add(g);
      this.markers.push({ g, ring, ghost });
    }
    // Its walls: a pane of honeycomb right across the island, edged
    const W = CLIP.half * 2 + 1, T = CLIP.wall.high, pane = new THREE.PlaneGeometry(W, T), edge = new THREE.EdgesGeometry(new THREE.BoxGeometry(W, T, CLIP.wall.thick));
    for (let i = 0; i < WALLS; i++) {
      const mat = hexMaterial(), g = new THREE.Group(), e = new THREE.LineBasicMaterial({ color: MAGENTA, transparent: true, toneMapped: false });
      mat.uniforms.uHalf.value.set(W / 2, T / 2);
      mat.uniforms.uColour.value.set(MAGENTA);
      mat.uniforms.uOther.value.set('#ffffff');
      for (const z of [-0.5, 0.5]) { const m = new THREE.Mesh(pane, mat); m.position.set(0, T / 2, z * CLIP.wall.thick); m.renderOrder = 4; g.add(m); }
      const l = new THREE.LineSegments(edge, e);
      l.position.y = T / 2;
      g.add(l);
      g.visible = false;
      scene.add(g);
      this.walls.push({ g, mat, edge: e });
    }
    // Its cage, and the locks on it
    const H = CLIP.cage.half * 2, Y = CLIP.cage.high;
    this.cellMat.uniforms.uHalf.value.set(H / 2, Y / 2);
    for (let i = 0; i < 4; i++) {
      const side = new THREE.Mesh(new THREE.PlaneGeometry(H, Y), this.cellMat), a = (i * Math.PI) / 2;
      side.position.set(Math.sin(a) * H / 2, Y / 2, Math.cos(a) * H / 2);
      side.rotation.y = a;
      side.renderOrder = 4;
      this.cell.add(side);
    }
    const cage = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(H, Y, H)), this.cellEdge);
    cage.position.y = Y / 2;
    this.cell.add(cage);
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(CLIP.cage.half * 1.62, 0.09, 6, 4).rotateX(Math.PI / 2).rotateY(0), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
      ring.position.y = 1.2 + i * 1.6;
      this.locks.push(ring);
      this.cell.add(ring);
    }
    this.cell.visible = false;
    scene.add(this.cell);
  }

  /** For its radio card: itself, whole. */
  portrait(): THREE.Object3D {
    this.me.set({ pos: { x: 0, y: 0, z: 0 }, yaw: 0, alpha: 1, jitter: 0, raise: 0.2, time: 0, bob: false });
    return this.me.root;
  }

  /** Its cage was broken into. */
  broken(): void {
    this.burst = 1;
  }

  /** CLIP comes through here for a moment (it's left a wall across your way). */
  cameo(at: Vec3, time: number): void {
    this.cameoAt = { ...at };
    this.cameoT = time;
  }

  sync(b: Boss | null, time: number, look: Vec3): void {
    const c = b?.clip ?? null;
    const fighting = !!c && b!.mode !== 'dormant' && b!.mode !== 'dead';
    const since = time - this.cameoT;
    const cameo = !fighting && this.cameoAt && since < 1.8;
    this.light.intensity = 0;
    for (const m of this.markers) m.g.visible = false;
    for (const w of this.walls) w.g.visible = false;
    this.burst = Math.max(0, this.burst - 1 / 40);
    if (!this.burst) this.cell.visible = false;
    if (!fighting) {
      for (const f of this.copies) f.hide();
      if (!cameo) {
        this.me.hide();
        return;
      }
      const pos = this.cameoAt!;
      const alpha = Math.min(1, since / 0.2, (1.8 - since) / 0.4);
      this.me.set({ pos, yaw: Math.atan2(-(look.x - pos.x), -(look.z - pos.z)), alpha, jitter: 0.08 + (since > 1.3 ? 0.3 : 0), time });
      this.light.position.set(pos.x, pos.y + 1.4, pos.z);
      this.light.intensity = 6 * alpha;
      return;
    }
    const boss = b!;
    const k = c!;
    let alpha = boss.fade, jitter = 0.04, spread = 0, build = 1, raise = 0, cage = 0;
    const cine = boss.mode === 'intro' && k.cinematic;
    const C = CLIP.cine;
    if (cine) {
      const t = boss.t;
      build = Math.max(0, Math.min(1, (t - C.build[0]) / (C.build[1] - C.build[0])));
      alpha = build > 0 ? 1 : 0;
      jitter = build < 1 ? 0.1 : 0.05;
      // Its selection box flickers round it as it finishes; its arms go up as it copies itself
      if (t > C.build[1] - 0.3 && t < C.splitAt) cage = Math.random() < 0.6 ? 0.8 : 0;
      if (t >= C.splitAt - 0.4 && t < C.mergeAt) raise = Math.min(1, (t - C.splitAt + 0.4) / 0.4);
      if (t >= C.mergeAt - 0.35 && t < C.mergeAt + 0.3) jitter = 0.3;
    }
    const here = cine || k.act === 0 || clipDrawn(boss, boss.pos);
    if (boss.mode === 'phase') {
      jitter = 0.3;
      alpha = Math.random() < 0.25 ? 0 : 0.3; // a ghost that won't hold still
    } else if (!here) {
      alpha *= 0.8;
      jitter = 0.05;
    }
    if (boss.mode === 'dazed') {
      jitter = 0.3;
      cage = 1;
    }
    if (boss.mode === 'fumble') jitter = 0.4;
    if (boss.mode === 'heave' || boss.mode === 'burst' || boss.mode === 'dash' || boss.mode === 'echo') {
      jitter = 0.04 + boss.charge * 0.14;
      raise = boss.mode === 'heave' ? 0.4 + boss.charge * 0.7 : boss.mode === 'echo' ? 0.8 : boss.charge * 0.4;
    }
    if (boss.mode === 'tear') {
      jitter = 0.16;
      raise = 1.1;
    }
    if (k.cage) raise = Math.max(raise, 0.5);
    if (boss.mode === 'dying') {
      const d = Math.min(1, boss.t / CLIP.dyingTime);
      spread = d * 1.6;
      alpha = 1 - d * d;
      jitter = 0.2 + d * 0.3;
    }
    if (boss.flash > 0) alpha = 1;
    this.me.wire(!here);
    this.me.set({ pos: boss.pos, yaw: boss.yaw, alpha, jitter, spread, build, raise, cage, time });
    this.light.position.set(boss.pos.x, boss.pos.y + 1.4, boss.pos.z);
    this.light.intensity = (here ? 7 : 2) * alpha + boss.charge * 8;

    // Its copies: the cinematic's ring of them, or the fight's
    if (cine) {
      const t = boss.t;
      const out = Math.max(0, Math.min(1, (t - C.splitAt) / 0.6));
      const back = Math.max(0, Math.min(1, (t - (C.mergeAt - 0.35)) / 0.35));
      const r = 7 * (out * out * (3 - 2 * out)) * (1 - back * back);
      const on = t >= C.splitAt && t < C.mergeAt;
      const toYou = Math.atan2(look.x - boss.pos.x, look.z - boss.pos.z);
      this.copies.forEach((f, i) => {
        if (!on || i >= 4) return f.hide();
        const a = toYou + ((i + 0.5) / 4) * Math.PI * 2;
        const p = { x: boss.pos.x + Math.sin(a) * r, y: boss.pos.y, z: boss.pos.z + Math.cos(a) * r };
        f.wire(false);
        f.set({ pos: p, yaw: Math.atan2(-(look.x - p.x), -(look.z - p.z)), alpha: 0.85, jitter: out < 1 || back > 0 ? 0.3 : 0.06, raise: 0.5, time });
      });
      return;
    }
    // Behind the sheets: only frames of it
    this.copies.forEach((f, i) => {
      const q = k.copies[i];
      if (!q?.alive) return f.hide();
      f.wire(true);
      f.set({ pos: q.pos, yaw: q.yaw, alpha: 0.75, jitter: 0.05 + q.charge * 0.14, raise: q.charge * 0.7, time });
    });
    // Its walls, coming
    k.walls.forEach((w, i) => {
      const r = this.walls[i];
      if (!r) return;
      const wait = Math.max(0, 1 - w.t / CLIP.wall.warn);
      r.g.visible = true;
      r.g.position.set(w.axis === 'x' ? w.at : k.centre.x, k.floorY + 0.02, w.axis === 'z' ? w.at : k.centre.z);
      r.g.rotation.y = w.axis === 'x' ? Math.PI / 2 : 0;
      r.g.scale.y = 1 - wait * wait;
      r.mat.uniforms.uTime.value = time;
      r.mat.uniforms.uAlpha.value = w.passed ? 0.3 : w.hit ? 0.25 : 0.95;
      r.edge.opacity = w.passed || w.hit ? 0.3 : 1;
    });
    // Its cage: locked, it's magenta, with a band round it a lock; open to the dash, mint
    const at = k.cage;
    if (at || this.burst > 0) {
      if (at) { this.cell.position.set(at.x, at.y + 0.02, at.z); this.burst = 0; }
      const shut = !!at && k.locks > 0, out = this.burst > 0 ? 1 - this.burst : 0;
      this.cell.visible = true;
      this.cell.scale.set(1 + out * 1.6, 1 + out * 0.4, 1 + out * 1.6);
      this.cellMat.uniforms.uTime.value = time;
      this.cellMat.uniforms.uAlpha.value = (1 - out) * (shut ? 1 : 0.75 + Math.sin(time * 9) * 0.25);
      this.cellMat.uniforms.uColour.value.set(shut ? MAGENTA : MINT);
      this.cellMat.uniforms.uOther.value.set(shut ? '#ffffff' : MAGENTA);
      this.cellEdge.color.set(shut ? MAGENTA : '#c0fff0');
      this.cellEdge.opacity = 1 - out;
      this.locks.forEach((l, i) => {
        l.visible = !!at && i < k.locks;
        l.rotation.y = Math.PI / 4;
        l.scale.setScalar(1 + Math.sin(time * 6 + i) * 0.02);
      });
    }
    // Its echo's markers
    k.echoes.forEach((e, i) => {
      const m = this.markers[i];
      if (!m) return;
      m.g.visible = true;
      m.g.position.set(e.pos.x, e.pos.y, e.pos.z);
      const due = Math.max(0, Math.min(1, 1 - e.t / CLIP.echo.warn));
      const blink = e.t < 0.3 && beat(time, 20) % 2 === 0;
      m.ring.color.set(due > 0.6 ? '#ff3050' : MINT);
      m.ghost.color.set(due > 0.6 ? '#ff3050' : MINT);
      m.ring.opacity = 0.25 + due * 0.6 + (blink ? 0.3 : 0);
      m.ghost.opacity = 0.15 + due * 0.4;
      m.g.scale.setScalar((CLIP.echo.radius / 1.25) * (0.7 + due * 0.3));
    });
  }
}

/** A grid texture that's mostly see-through: the edge of everything. */
function gridTexture(lines = 'rgba(64,255,208,0.9)', bits = 'rgba(255,64,192,0.5)'): THREE.Texture {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, s, s);
  g.fillStyle = lines;
  g.fillRect(0, 0, s, 2);
  g.fillRect(0, 0, 2, s);
  g.fillStyle = bits;
  for (let i = 0; i < 6; i++) g.fillRect(Math.floor(Math.random() * s), Math.floor(Math.random() * s), 6, 2);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.repeat.set(40, 20);
  return tex;
}

/** The collapse's front: a wall of glitching grid across the world, where it's got to. */
export class EdgeFront {
  private readonly mesh: THREE.Mesh;
  private readonly mat: THREE.MeshBasicMaterial;
  private readonly dark: THREE.Mesh;

  constructor(scene: THREE.Object3D, tint?: [string, string]) {
    this.mat = new THREE.MeshBasicMaterial({ map: gridTexture(...(tint ?? [])), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(160, 80), this.mat);
    // Behind it, nothing: a dark veil, so what's been cut reads as gone
    this.dark = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 80),
      new THREE.MeshBasicMaterial({ color: '#06040e', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, fog: false }),
    );
    this.mesh.visible = this.dark.visible = false;
    scene.add(this.mesh, this.dark);
  }

  sync(c: CollapseState | null, time: number, focus: Vec3): void {
    const on = !!c?.on;
    this.mesh.visible = this.dark.visible = on;
    if (!on) return;
    this.mesh.position.set(focus.x, focus.y, c!.z);
    this.dark.position.set(focus.x, focus.y, c!.z + 0.05);
    const map = this.mat.map!;
    // (Being looked at: it holds its breath)
    if (c!.held) { this.mat.opacity += (0.22 - this.mat.opacity) * 0.1; return; }
    map.offset.set((time * 0.7) % 1, beat(time, 12) % 7 === 0 ? noise() : map.offset.y);
    this.mat.opacity = 0.45 + Math.sin(time * 9) * 0.1 + (flick(0.05) ? 0.3 : 0);
  }
}
