// CLIP, drawn: a lanky figure made of slices that don't quite line up (legs that taper to nothing: it
// hovers; long arms ending in points), mint, with magenta and blue echoes either side of every slice. When
// it flickers out it's a faint, jumping ghost; stalled it shakes itself apart; beaten, its slices drift off.
//  - Split, it's up in a selection box (white edges, a handle on each corner) with a line out to each of its
//    copies: the copies are it with its colours the other way round (magenta, mint echoes). A copy popped
//    comes apart in a moment.
//  - Its echo: a ring on the floor and a wireframe of you at each marker, going from mint to red as it
//    comes due. The merge's shockwave: a ring across the floor.
//  - Its cinematic: it renders in a slice at a time from the head down, its selection box flickering
//    round it; copies itself out in a ring; snaps back.
// Also the edge of the world (Mission 7): a wall of glitching grid where the collapse has got to, and CLIP
// showing up for a moment when it leaves a wall across your way.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { CLIP, type ClipCopy } from '../game/clip';
import type { CollapseState } from '../game/collapse';
import type { Vec3 } from '../game/collision';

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
  private readonly core: THREE.MeshBasicMaterial;
  private readonly echoA: THREE.MeshBasicMaterial;
  private readonly echoB: THREE.MeshBasicMaterial;
  private readonly eyes: THREE.MeshBasicMaterial;
  private readonly cage = new THREE.Group();
  private readonly cageMat = new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 0.18, gapSize: 0.1, transparent: true });
  private readonly handleMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true });

  constructor(scene: THREE.Object3D, copy: boolean) {
    this.core = new THREE.MeshBasicMaterial({ color: copy ? MAGENTA : MINT, transparent: true });
    this.echoA = new THREE.MeshBasicMaterial({ color: copy ? MINT : MAGENTA, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.echoB = new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.eyes = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true });
    const slice = (w: number, d: number) => {
      const g = new THREE.Group();
      const geo = new THREE.BoxGeometry(w, SLICE_H, d);
      const a = new THREE.Mesh(geo, this.core);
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
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.6, 4), this.core);
      tip.position.y = -1.25;
      tip.rotation.x = Math.PI;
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
    this.core.opacity = alpha;
    this.echoA.opacity = alpha * 0.7;
    this.echoB.opacity = alpha * 0.5;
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
const COPIES = 5;
/** Echo markers at most. */
const ECHOES = 20;

interface Marker {
  g: THREE.Group;
  ring: THREE.MeshBasicMaterial;
  ghost: THREE.MeshBasicMaterial;
}

export class ClipMesh {
  private readonly me: Figure;
  private readonly copies: Figure[] = [];
  /** How far each copy's come apart since it was popped (or -1). */
  private readonly popped: number[] = [];
  private readonly last: (ClipCopy | null)[] = [];
  private readonly light = new THREE.PointLight(MINT, 0, 9);
  private readonly markers: Marker[] = [];
  private readonly shocks: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private readonly tethers: THREE.LineSegments;
  private readonly tetherMat = new THREE.LineDashedMaterial({ color: '#ffffff', dashSize: 0.3, gapSize: 0.2, transparent: true, opacity: 0.5, depthWrite: false });
  /** Showing up during the run (by a wall it left): where, and since when. */
  private cameoAt: Vec3 | null = null;
  private cameoT = 0;

  constructor(scene: THREE.Object3D) {
    this.me = new Figure(scene, false);
    for (let i = 0; i < COPIES; i++) {
      this.copies.push(new Figure(scene, true));
      this.popped.push(-1);
      this.last.push(null);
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
    const shockGeo = new THREE.RingGeometry(0.9, 1, 64);
    shockGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: MAGENTA, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      const m = new THREE.Mesh(shockGeo, mat);
      m.visible = false;
      scene.add(m);
      this.shocks.push({ m, mat });
    }
    this.tethers = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(COPIES * 6), 3)), this.tetherMat);
    this.tethers.frustumCulled = false;
    this.tethers.visible = false;
    scene.add(this.tethers);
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
    this.tethers.visible = false;
    for (const m of this.markers) m.g.visible = false;
    for (const s of this.shocks) s.m.visible = false;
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
    if (boss.mode === 'phase') {
      jitter = 0.3;
      alpha = Math.random() < 0.25 ? 0 : 0.3; // a ghost that won't hold still
    }
    if (boss.mode === 'dazed') jitter = 0.35;
    if (boss.mode === 'burst' || boss.mode === 'dash' || boss.mode === 'echo' || boss.mode === 'grid') {
      jitter = 0.04 + boss.charge * 0.12;
      raise = boss.mode === 'grid' || boss.mode === 'echo' ? 0.8 : boss.charge * 0.4;
    }
    if (boss.mode === 'split') {
      cage = 1;
      raise = 0.6;
      jitter = 0.06;
    }
    if (boss.mode === 'merge') {
      jitter = 0.4;
      raise = 1 - Math.min(1, boss.t / CLIP.mergeTime);
    }
    if (boss.mode === 'dying') {
      const d = Math.min(1, boss.t / CLIP.dyingTime);
      spread = d;
      alpha = 1 - d;
      jitter = 0.2;
    }
    if (boss.flash > 0) alpha = 1;
    this.me.set({ pos: boss.pos, yaw: boss.yaw, alpha, jitter, spread, build, raise, cage, time });
    this.light.position.set(boss.pos.x, boss.pos.y + 1.4, boss.pos.z);
    this.light.intensity = 6 * alpha + boss.charge * 8;

    // Its copies: the cinematic's ring of them, or the fight's
    if (cine) {
      const t = boss.t;
      const out = Math.max(0, Math.min(1, (t - C.splitAt) / 0.6));
      const back = Math.max(0, Math.min(1, (t - (C.mergeAt - 0.35)) / 0.35));
      const r = 5.5 * (out * out * (3 - 2 * out)) * (1 - back * back);
      const on = t >= C.splitAt && t < C.mergeAt;
      const toYou = Math.atan2(look.x - boss.pos.x, look.z - boss.pos.z);
      this.copies.forEach((f, i) => {
        if (!on || i >= 4) return f.hide();
        const a = toYou + ((i + 0.5) / 4) * Math.PI * 2;
        const p = { x: boss.pos.x + Math.sin(a) * r, y: boss.pos.y, z: boss.pos.z + Math.cos(a) * r };
        f.set({ pos: p, yaw: Math.atan2(-(look.x - p.x), -(look.z - p.z)), alpha: 0.85, jitter: out < 1 || back > 0 ? 0.3 : 0.06, raise: 0.5, time });
      });
      return;
    }
    const centre = { x: boss.pos.x, y: boss.pos.y + CLIP.centreY, z: boss.pos.z };
    const pos = this.tethers.geometry.getAttribute('position') as THREE.BufferAttribute;
    let lines = 0;
    this.copies.forEach((f, i) => {
      const q = k.copies[i] ?? null;
      if (q !== this.last[i]) {
        this.last[i] = q;
        this.popped[i] = -1;
      }
      if (!q) return f.hide();
      if (!q.alive) {
        // Popped: it comes apart in a moment
        if (this.popped[i] < 0) this.popped[i] = 0;
        this.popped[i] += 1 / 60;
        const d = this.popped[i] / 0.35;
        if (d >= 1 || boss.mode !== 'split') return f.hide();
        return f.set({ pos: q.pos, yaw: q.yaw, alpha: 1 - d, jitter: 0.3, spread: d * 0.5, time });
      }
      this.popped[i] = -1;
      const flying = q.act === 'fly';
      f.set({ pos: q.pos, yaw: q.yaw, alpha: flying ? 0.55 : 0.9, jitter: flying ? 0.35 : 0.05 + q.charge * 0.12, raise: q.act === 'aim' ? q.charge * 0.6 : q.act === 'dash' ? 0.3 : 0, time });
      pos.setXYZ(lines * 2, centre.x, centre.y, centre.z);
      pos.setXYZ(lines * 2 + 1, q.pos.x, q.pos.y + CLIP.centreY, q.pos.z);
      lines++;
    });
    if (lines && boss.mode === 'split') {
      for (let i = lines * 2; i < COPIES * 2; i++) pos.setXYZ(i, centre.x, centre.y, centre.z);
      pos.needsUpdate = true;
      this.tethers.computeLineDistances();
      this.tethers.visible = true;
      this.tetherMat.opacity = 0.3 + Math.random() * 0.25;
    }
    // Its echo's markers
    k.echoes.forEach((e, i) => {
      const m = this.markers[i];
      if (!m || e.popped) return;
      m.g.visible = true;
      m.g.position.set(e.pos.x, e.pos.y, e.pos.z);
      const due = Math.max(0, Math.min(1, 1 - e.t / CLIP.echoWarn));
      const blink = e.t < 0.3 && Math.floor(time * 20) % 2 === 0;
      m.ring.color.set(due > 0.6 ? '#ff3050' : MINT);
      m.ghost.color.set(due > 0.6 ? '#ff3050' : MINT);
      m.ring.opacity = 0.25 + due * 0.6 + (blink ? 0.3 : 0);
      m.ghost.opacity = 0.15 + due * 0.4;
      m.g.scale.setScalar((CLIP.echoRadius / 1.25) * (0.7 + due * 0.3));
    });
    // The merge's shockwave
    k.shocks.forEach((s, i) => {
      const r = this.shocks[i];
      if (!r) return;
      r.m.visible = true;
      r.m.position.set(s.centre.x, s.centre.y + 0.08, s.centre.z);
      r.m.scale.set(s.r, 1, s.r);
      r.mat.opacity = Math.max(0, 1 - s.r / CLIP.shockReach);
    });
  }
}

/** A grid texture that's mostly see-through: the edge of everything. */
function gridTexture(): THREE.Texture {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, s, s);
  g.fillStyle = 'rgba(64,255,208,0.9)';
  g.fillRect(0, 0, s, 2);
  g.fillRect(0, 0, 2, s);
  g.fillStyle = 'rgba(255,64,192,0.5)';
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

  constructor(scene: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: gridTexture(), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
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
    map.offset.set((time * 0.7) % 1, Math.floor(time * 12) % 7 === 0 ? Math.random() : map.offset.y);
    this.mat.opacity = 0.45 + Math.sin(time * 9) * 0.1 + (Math.random() < 0.05 ? 0.3 : 0);
  }
}
