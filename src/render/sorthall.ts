// The Depth Works' tricks and its great hall, drawn (Mission 4; src/game/sorter.ts, src/levels/depthworks.ts).
//   The Sort: the whole world going by on belts, over, under and either side of the way across: houses, trees, buses,
//     lamp posts, pale at the near end to black at the far one, the way CULL's machines see it (a depth map). Great
//     sorting plates turning on the walls. Light along every edge you can stand on, legs down into the dark.
//   Frames: hoops of light on the air, one after another, along each fling: which way, and how far.
//   Cranes: the panels that move, each hung off a rail by a carriage.
//   Light: a lamp in the wall, the beam wherever it goes (your viewports bend it), and the eyes that want it: an iris
//     that opens as it charges, green once it has.
//   DEPTH's own light: a thin line while it's making up its mind, then the whole beam.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Box, Vec3 } from '../game/collision';
import type { SorterSpec } from '../game/sorter';
import type { MoverSpec } from '../game/watch';
import { chamfer, haze, lamp, paint, parts, rod, turned, wear } from './armour';
import { COLLAPSE_PLANE } from './world';

export interface SortLayout {
  hall: { z0: number; z1: number; half: number; floor: number; top: number };
  /** Where you can stand in it: edges lit, legs under. */
  decks: Box[];
  /** ...and lit edges with nothing else to them. */
  edges: Box[];
  /** The crane's lamps: lit green while it's over somewhere to stand. */
  signal: { mover: number; over: Vec3; land: Box };
  /** Walls across the hall that its belts go through (z, z). */
  walls: [number, number][];
  /** The cube's belt: where it comes out of the wall, how wide, how high. */
  mouth: { x: number; y: number; z: number; wide: number; high: number };
  /** Hoops of light on the air: from, to, how many, how big; each along `from` to `to`, sagging by `drop`. */
  flights: { from: Vec3; to: Vec3; n: number; w: number; h: number; drop: number }[];
}

type Path = { a: Vec3; b: Vec3 }[];

/** A beam: straight lengths of light, a core and a glow round it. */
class Beam {
  readonly root = new THREE.Group();
  private readonly core: THREE.MeshBasicMaterial;
  private readonly glow: THREE.MeshBasicMaterial;
  private readonly segs: THREE.Group[] = [];
  private readonly splash: THREE.Mesh;
  private static readonly tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);

  constructor(parent: THREE.Object3D, core: string, glow: string) {
    this.core = lamp(core, 0.95);
    this.glow = haze(glow, 0.3);
    this.splash = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), haze(glow, 0.7));
    this.root.add(this.splash);
    parent.add(this.root);
  }

  sync(path: Path | null, wide: number, time: number): void {
    this.root.visible = !!path?.length;
    if (!path?.length) return;
    while (this.segs.length < path.length) {
      const g = new THREE.Group();
      const c = new THREE.Mesh(Beam.tube, this.core), h = new THREE.Mesh(Beam.tube, this.glow);
      g.add(c, h);
      this.root.add(g);
      this.segs.push(g);
    }
    const w = wide * (1 + 0.12 * Math.sin(time * 31));
    this.segs.forEach((g, i) => {
      const s = path[i];
      g.visible = !!s;
      if (!s) return;
      g.position.set(s.a.x, s.a.y, s.a.z);
      g.lookAt(s.b.x, s.b.y, s.b.z);
      const l = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y, s.b.z - s.a.z);
      g.children[0].scale.set(w * 0.4, w * 0.4, l);
      g.children[1].scale.set(w * 1.5, w * 1.5, l);
    });
    const e = path[path.length - 1].b;
    this.splash.position.set(e.x, e.y, e.z);
    this.splash.scale.setScalar((0.4 + wide * 3) * (0.8 + 0.3 * Math.sin(time * 23)));
  }
}

const b3 = (w: number, h: number, d: number, x = 0, y = 0, z = 0, ry = 0) => new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z).toNonIndexed();
const cone = (r: number, h: number, n: number, y: number, r1 = 0) => new THREE.CylinderGeometry(r1, r, h, n).translate(0, y, 0).toNonIndexed();
/** The things being sorted, simply made: there are hundreds. Each stands on y 0. */
const THINGS: (() => THREE.BufferGeometry)[] = [
  // A house: walls, a roof, a chimney, a step
  () => mergeGeometries([b3(4, 2.8, 3.4, 0, 1.4), new THREE.CylinderGeometry(0.1, 3.05, 1.7, 4).rotateY(Math.PI / 4).scale(1.02, 1, 0.9).translate(0, 3.6, 0).toNonIndexed(), b3(0.5, 1.4, 0.5, 1.1, 4), b3(1, 1.7, 0.2, 0, 0.85, 1.75), b3(0.8, 0.8, 0.16, -1.25, 1.7, 1.75), b3(0.8, 0.8, 0.16, 1.25, 1.7, 1.75)])!,
  // A tree: a trunk, three tiers
  () => mergeGeometries([cone(0.28, 1.4, 6, 0.7, 0.2), cone(1.7, 1.9, 7, 2.1), cone(1.35, 1.7, 7, 3.2), cone(0.95, 1.5, 7, 4.2)])!,
  // A bus: a body, its windows proud, wheels
  () => mergeGeometries([b3(5.6, 1.9, 1.9, 0, 1.45), b3(5.2, 0.7, 2.0, 0, 1.85), b3(5.3, 0.16, 1.7, 0, 2.48), ...[-1.8, 1.8].map((x) => new THREE.CylinderGeometry(0.48, 0.48, 2.1, 12).rotateX(Math.PI / 2).translate(x, 0.48, 0).toNonIndexed())])!,
  // A water tower: legs, a drum, a cap
  () => mergeGeometries([...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => b3(0.18, 3, 0.18, x, 1.5, z)), cone(1.5, 1.9, 10, 3.9, 1.5), cone(1.65, 0.8, 10, 5.2)])!,
  // A lamp post, and its bench
  () => mergeGeometries([cone(0.1, 3.6, 6, 1.8, 0.07), b3(1, 0.12, 0.2, 0.45, 3.6), b3(0.4, 0.2, 0.3, 0.85, 3.5), b3(1.6, 0.12, 0.5, -0.6, 0.5, 0.7), b3(1.6, 0.5, 0.1, -0.6, 0.8, 0.95), b3(0.1, 0.5, 0.4, -1.2, 0.25, 0.7), b3(0.1, 0.5, 0.4, 0, 0.25, 0.7)])!,
  // A rock with a flag in it
  () => mergeGeometries([new THREE.IcosahedronGeometry(1.4, 0).scale(1.2, 0.8, 1).translate(0, 0.9, 0), cone(0.05, 2, 5, 2.6, 0.05), b3(0.9, 0.5, 0.04, 0.45, 3.3)])!,
];
/** The biggest that'll go through a hatch: across the belt, and up. */
const HATCH = { wide: 4.5, high: 4.8 };
/** How far past a wall they go before they're back at the other end (out of sight, all of them). */
const OUT = 4.5;
const SIZES = THINGS.map((make) => { const g = make(); g.computeBoundingBox(); const s = g.boundingBox!.getSize(new THREE.Vector3()); g.dispose(); return s; });
const TINTS = ['#ffd9b0', '#c4ecc0', '#ffc9a0', '#cfe4ff', '#fff2c0', '#e4dcf4'];

interface BeltRun { x: number; y: number; z: number; along: 'x' | 'z'; len: number; speed: number; wide: number; things: { mesh: THREE.InstancedMesh; i: number; at: number; turn: number; size: number }[] }

export class SortHall {
  private readonly root = new THREE.Group();
  private readonly belts: BeltRun[] = [];
  private readonly wheels: { g: THREE.Object3D; speed: number }[] = [];
  private readonly cranes: { g: THREE.Group; spec: MoverSpec; home: Vec3 }[] = [];
  private readonly go: { lamps: THREE.MeshBasicMaterial; arrow: THREE.Object3D; pad: THREE.MeshBasicMaterial };
  private readonly frames: { mats: THREE.MeshBasicMaterial[] }[] = [];
  private readonly beams: Beam[];
  private readonly eyes: { lid: THREE.Group; blades: THREE.Object3D[]; mat: THREE.MeshBasicMaterial; glow: THREE.MeshBasicMaterial; at: number }[] = [];
  private readonly depthBeam: Beam;
  private readonly depthLine: Beam;
  private readonly things: THREE.Group = new THREE.Group();
  private readonly L: SortLayout;

  constructor(scene: THREE.Object3D, L: SortLayout, spec: SorterSpec, movers: readonly MoverSpec[], screenMat: THREE.Material | null) {
    this.L = L;
    scene.add(this.root);
    this.root.add(this.things);
    this.dressHall();
    this.dressDecks();
    for (const f of L.flights) this.flight(f);
    for (const m of movers) this.crane(m, screenMat);
    this.go = this.signal();
    // The lamps in the wall, and the eyes
    for (const l of spec.lights) {
      const g = new THREE.Group();
      g.position.set(l.from.x, l.from.y, l.from.z);
      g.lookAt(l.from.x + l.dir.x, l.from.y + l.dir.y, l.from.z + l.dir.z);
      wear(g, parts('sortLamp', (f) => {
        f.put('hull', turned([[0.2, -0.1], [0.62, -0.1], [0.62, 0.12], [0.46, 0.34], [0.3, 0.4], [0.24, 0.3]], 28), 0, 0, 0, Math.PI / 2);
        f.round(8, () => f.put('chrome', rod(0.035, 0.06, 6), 0, 0.54, 0.13, Math.PI / 2));
      }), { hull: paint('#c58a24', { metal: 0.4, worn: 0.6 }) });
      g.add(new THREE.Mesh(new THREE.CircleGeometry(0.26, 24).translate(0, 0, 0.32), lamp('#fff6d0')));
      this.root.add(g);
    }
    this.beams = spec.lights.map(() => new Beam(this.root, '#fffbe4', '#ffc850'));
    for (const e of spec.eyes) {
      const g = new THREE.Group();
      g.position.set(e.at.x, e.at.y, e.at.z);
      // (It looks out of whichever wall it's nearest: the far one, or the side)
      if (Math.abs(e.at.x) > 10) g.rotation.y = e.at.x < 0 ? Math.PI / 2 : -Math.PI / 2;
      const r = e.radius;
      wear(g, parts(`sortEye${r}`, (f) => {
        f.put('hull', turned([[r * 0.8, -0.7], [r * 1.5, -0.7], [r * 1.5, -0.3], [r * 1.25, 0.05], [r * 1.05, 0.12], [r * 0.95, -0.1]], 36), 0, 0, 0, Math.PI / 2);
        f.round(12, () => f.put('chrome', rod(0.04, 0.08, 6), 0, r * 1.37, -0.22, Math.PI / 2));
        f.put('dark', new THREE.CircleGeometry(r, 32), 0, 0, -0.5);
      }), { hull: paint('#59626e', { metal: 0.6, worn: 0.5 }) });
      const mat = lamp('#ffb030'), glow = haze('#ffb030', 0.25);
      g.add(new THREE.Mesh(new THREE.SphereGeometry(r * 0.62, 24, 14).translate(0, 0, -0.35), mat), new THREE.Mesh(new THREE.RingGeometry(r * 1.5, r * 1.75, 40), glow));
      const lid = new THREE.Group(), blades: THREE.Object3D[] = [], steel = paint('#2c323a', { metal: 0.7, worn: 0.4 });
      for (let i = 0; i < 8; i++) {
        const arm = new THREE.Group(), b = new THREE.Mesh(new THREE.CircleGeometry(r * 0.62, 3), steel);
        b.position.y = r * 0.55;
        arm.rotation.z = (i / 8) * Math.PI * 2;
        arm.position.z = 0.02 + i * 0.004;
        arm.add(b);
        lid.add(arm);
        blades.push(b);
      }
      g.add(lid);
      this.root.add(g);
      this.eyes.push({ lid, blades, mat, glow, at: 0 });
    }
    this.depthBeam = new Beam(this.root, '#ffffff', '#ff9a3a');
    this.depthLine = new Beam(this.root, '#ff5a3a', '#ff3a2a');
    // (The far plane takes it all)
    this.root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) m.clippingPlanes = [COLLAPSE_PLANE];
    });
  }

  private box(b: Box, mat: THREE.Material): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), mat);
    m.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
    this.root.add(m);
    return m;
  }

  /** The Sort: belts all through it, ribs and turning plates down its walls. */
  private dressHall(): void {
    const H = this.L.hall, mid = (H.z0 + H.z1) / 2, long = H.z0 - H.z1;
    const runs: Omit<BeltRun, 'things'>[] = [];
    // Along it, either side and under; across it, over and under
    for (const s of [-1, 1]) for (const [x, y, sp] of [[19, 8, 2.6], [25, -4, -3.4], [20, -17, 4.2], [26, 16, -2.2], [12, -36, 3]] as const) runs.push({ x: s * x, y, z: mid, along: 'z', len: long, speed: sp * s, wide: 5 });
    [[-58, 23], [-72, -29.6], [-88, 24], [-101, -24], [-116, 25], [-127, -28], [-141, 23], [-172, 22]].forEach(([z, y], i) => runs.push({ x: 0, y, z, along: 'x', len: H.half * 2, speed: (i % 2 ? 1 : -1) * (3 + (i % 3)), wide: 5 }));
    const slab = paint('#20242a', { metal: 0.6, worn: 0.4 }), rail = paint('#c58a24', { metal: 0.4, worn: 0.6 }), strut = paint('#2c323a', { metal: 0.6, worn: 0.4 });
    const bars: THREE.Matrix4[] = [], q = new THREE.Quaternion(), put = (x: number, y: number, z: number, w: number, h: number, d: number) => bars.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(w, h, d)));
    const counts = THINGS.map(() => 0);
    let k = 0;
    const plan = runs.map((r) => {
      const list: { kind: number; at: number; turn: number; size: number }[] = [];
      for (let at = 2 + (k % 3); at < r.len + 2 * OUT - 4; at += 6.2 + ((k * 7) % 5)) {
        k++;
        const kind = (k * 5 + (k >> 2)) % THINGS.length;
        counts[kind]++;
        // (Square to the belt, its long side along it, and no bigger than the hatches it's to go through)
        const s = SIZES[kind], quarter = (k * 13) % 4, long = s.x > HATCH.wide || s.z > HATCH.wide, side = long ? (s.x > s.z) === (r.along === 'x') : quarter % 2 === 0;
        const size = Math.min(0.75 + ((k * 3) % 4) * 0.12, HATCH.high / s.y, HATCH.wide / (side === (r.along === 'x') ? s.z : s.x));
        list.push({ kind, at, turn: (side ? 0 : Math.PI / 2) + (quarter > 1 ? Math.PI : 0), size });
      }
      return list;
    });
    const meshes = THINGS.map((make, i) => {
      const m = new THREE.InstancedMesh(make(), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, flatShading: true }), Math.max(1, counts[i]));
      m.frustumCulled = false;
      this.things.add(m);
      return m;
    });
    const used = THINGS.map(() => 0);
    runs.forEach((r, n) => {
      const x = r.along === 'x';
      this.box({ min: { x: r.x - (x ? r.len : r.wide) / 2, y: r.y - 0.5, z: r.z - (x ? r.wide : r.len) / 2 }, max: { x: r.x + (x ? r.len : r.wide) / 2, y: r.y, z: r.z + (x ? r.wide : r.len) / 2 } }, slab);
      for (const s of [-1, 1]) {
        const o = (s * r.wide) / 2;
        this.box({ min: { x: r.x - (x ? r.len / 2 : 0.12) + (x ? 0 : o), y: r.y - 0.1, z: r.z - (x ? 0.12 : r.len / 2) + (x ? o : 0) }, max: { x: r.x + (x ? r.len / 2 : 0.12) + (x ? 0 : o), y: r.y + 0.25, z: r.z + (x ? 0.12 : r.len / 2) + (x ? o : 0) } }, rail);
      }
      // Hung from the roof, or stood in the dark
      for (let a = -r.len / 2 + 8; a < r.len / 2; a += 18) for (const s of [-1, 1]) {
        const px = x ? r.x + a : r.x + (s * r.wide) / 2, pz = x ? r.z + (s * r.wide) / 2 : r.z + a, up = r.y > 0;
        const y0 = up ? r.y - 0.5 : H.floor, y1 = up ? H.top : r.y - 0.5;
        // (Not down through another belt, and what's on it)
        if (runs.some((o) => o !== r && Math.abs(px - o.x) < (o.along === 'x' ? o.len : o.wide) / 2 + 0.3 && Math.abs(pz - o.z) < (o.along === 'x' ? o.wide : o.len) / 2 + 0.3 && o.y + 5 > y0 && o.y - 0.5 < y1)) continue;
        put(px, (y0 + y1) / 2, pz, 0.22, y1 - y0, 0.22);
      }
      const run: BeltRun = { ...r, things: plan[n].map((t) => ({ mesh: meshes[t.kind], i: used[t.kind]++, at: t.at, turn: t.turn, size: t.size })) };
      this.belts.push(run);
    });
    this.hatches(runs);
    // Ribs down the walls
    for (let z = H.z0 - 8; z > H.z1; z -= 14) for (const s of [-1, 1]) put(s * (H.half - 0.4), (H.floor + H.top) / 2, z, 0.9, H.top - H.floor, 1.4);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), strut, bars.length);
    bars.forEach((m, i) => im.setMatrixAt(i, m));
    im.frustumCulled = false;
    this.root.add(im);
    // The sorting plates: great toothed wheels on the walls, pale to black as they go
    const wheel = parts('sortWheel', (f) => {
      f.put('grey', turned([[1.2, -0.3], [5.4, -0.3], [5.7, -0.1], [5.7, 0.1], [5.4, 0.3], [1.2, 0.3], [0.9, 0.1], [0.9, -0.1]], 40));
      f.round(24, () => f.put('grey', chamfer(0.7, 0.5, 0.7, 0.08), 0, 0, -5.9));
      f.round(6, () => f.put('frame', chamfer(0.7, 0.75, 3.4, 0.1), 0, 0, -3.3));
      f.put('steel', rod(1, 1.2, 20));
    });
    [[-1, -66, -8, 0.16], [1, -94, 10, -0.1], [-1, -118, 6, -0.2], [1, -140, -12, 0.14], [-1, -170, -6, 0.1], [1, -178, 12, -0.16]].forEach(([s, z, y, sp]) => {
      const g = new THREE.Group(), turn = new THREE.Group(), t = (H.z0 - z) / long, c = 0.62 * (1 - t) + 0.03;
      wear(turn, wheel, { grey: paint(`#${new THREE.Color(c, c, c * 1.06).getHexString()}`, { metal: 0.4, worn: 0.6 }) });
      g.add(turn);
      g.position.set(s * (H.half - 1.1), y, z);
      g.rotation.z = Math.PI / 2;
      this.root.add(g);
      this.wheels.push({ g: turn, speed: sp });
    });
    const tint = new THREE.Color(), dark = new THREE.Color('#050608');
    for (const r of this.belts) for (const t of r.things) {
      const z = r.along === 'x' ? r.z : r.z + r.len / 2 - t.at, k2 = Math.min(1, Math.max(0, (H.z0 - z) / long));
      t.mesh.setColorAt(t.i, tint.set(TINTS[THINGS.length ? this.kindOf(t.mesh) : 0]).lerp(dark, Math.pow(k2, 0.75)));
    }
  }
  private kindOf(m: THREE.InstancedMesh): number {
    return Math.max(0, this.things.children.indexOf(m));
  }

  /** A hatch wherever a belt meets a wall: a frame proud of it, dark inside, rubber strips hanging in the top of it. */
  private hatches(runs: readonly Omit<BeltRun, 'things'>[]): void {
    const H = this.L.hall, frame: THREE.BufferGeometry[] = [], dark: THREE.BufferGeometry[] = [], strips: THREE.BufferGeometry[] = [];
    // `out`: which way it faces, along the belt
    const hatch = (r: Pick<BeltRun, 'x' | 'y' | 'z' | 'along' | 'wide'>, at: number, out: 1 | -1, h = 5.3) => {
      const w = r.wide + 0.3, hang = h * 0.32, put = (list: THREE.BufferGeometry[], u: number, y: number, d: number, su: number, sy: number, sd: number) => {
        const g = r.along === 'z' ? new THREE.BoxGeometry(su, sy, sd).translate(r.x + u, r.y + y, at + out * d) : new THREE.BoxGeometry(sd, sy, su).translate(at + out * d, r.y + y, r.z + u);
        list.push(g);
      };
      put(dark, 0, h / 2 - 0.3, 0.02, w, h + 0.6, 0.04);
      for (const s of [-1, 1]) put(frame, s * (w / 2 + 0.17), h / 2 - 0.3, 0.3, 0.34, h + 1.3, 0.6);
      put(frame, 0, h + 0.17, 0.3, w + 0.68, 0.34, 0.6);
      put(frame, 0, -0.75, 0.3, w + 0.68, 0.34, 0.6);
      for (let i = 0; i < 9; i++) put(strips, (i - 4) * (w / 9), h - hang / 2 + (i % 3) * 0.07, 0.34 + (i % 2) * 0.05, w / 9 - 0.05, hang, 0.03);
    };
    for (const r of runs) {
      if (r.along === 'x') { hatch(r, r.x - H.half, 1); hatch(r, r.x + H.half, -1); continue; }
      hatch(r, H.z0, -1);
      hatch(r, H.z1, 1);
      for (const [a, b] of this.L.walls) { hatch(r, Math.max(a, b), 1); hatch(r, Math.min(a, b), -1); }
    }
    const M = this.L.mouth;
    hatch({ ...M, along: 'z' }, M.z, -1, M.high);
    const add = (g: THREE.BufferGeometry[], m: THREE.Material) => this.root.add(new THREE.Mesh(mergeGeometries(g)!, m));
    add(frame, paint('#c58a24', { metal: 0.4, worn: 0.6 }));
    add(dark, new THREE.MeshBasicMaterial({ color: '#040506' }));
    add(strips, new THREE.MeshStandardMaterial({ color: '#15181c', roughness: 0.6 }));
  }

  /** The crane's lamps, on it and over where you walk in; an arrow down at that; and a square of light where you'll come down. */
  private signal(): SortHall['go'] {
    const S = this.L.signal, lamps = lamp('#ff9a3a'), bar = (p: THREE.Object3D, x: number, y: number, z: number) => {
      for (const s of [-1, 0, 1]) p.add(new THREE.Mesh(new THREE.BoxGeometry(1, 0.26, 0.2).translate(x + s * 1.3, y, z), lamps));
    };
    bar(this.root, S.over.x, S.over.y + 0.25, S.over.z);
    const c = this.cranes[S.mover], b = c.spec.boxes[0];
    bar(c.g, 0, (b.max.y - b.min.y) / 2 + 0.36, 0.3);
    const tip = new THREE.Shape([new THREE.Vector2(0, -0.8), new THREE.Vector2(0.8, 0.1), new THREE.Vector2(0.3, 0.1), new THREE.Vector2(0.3, 0.9), new THREE.Vector2(-0.3, 0.9), new THREE.Vector2(-0.3, 0.1), new THREE.Vector2(-0.8, 0.1)]);
    const arrow = new THREE.Mesh(new THREE.ShapeGeometry(tip), lamp('#5cff9a'));
    arrow.position.set(S.over.x, S.over.y + 1.5, S.over.z);
    this.root.add(arrow);
    const pad = haze('#9adfff', 0.22), { min: p, max: q } = S.land, y = q.y + 0.03, t = 0.14;
    for (const [x0, z0, x1, z1] of [[p.x, p.z, q.x, p.z + t], [p.x, q.z - t, q.x, q.z], [p.x, p.z, p.x + t, q.z], [q.x - t, p.z, q.x, q.z]]) this.box({ min: { x: x0, y: y - 0.02, z: z0 }, max: { x: x1, y, z: z1 } }, pad);
    return { lamps, arrow, pad };
  }

  /** What you stand on: a line of light round its edge, legs down into the dark. */
  private dressDecks(): void {
    const edge = lamp('#9adfff', 0.9), leg = paint('#262b32', { metal: 0.6, worn: 0.4 }), H = this.L.hall;
    for (const d of [...this.L.decks, ...this.L.edges]) {
      const { min: a, max: b } = d, y = b.y, t = 0.07;
      for (const e of [
        { min: { x: a.x, y: y - 0.18, z: a.z - t }, max: { x: b.x, y: y - 0.06, z: a.z } },
        { min: { x: a.x, y: y - 0.18, z: b.z }, max: { x: b.x, y: y - 0.06, z: b.z + t } },
        { min: { x: a.x - t, y: y - 0.18, z: a.z }, max: { x: a.x, y: y - 0.06, z: b.z } },
        { min: { x: b.x, y: y - 0.18, z: a.z }, max: { x: b.x + t, y: y - 0.06, z: b.z } },
      ]) this.box(e, edge);
      if (this.L.decks.includes(d) && y > -26) for (const x of [a.x + 1, b.x - 1]) for (const z of [a.z + 1, b.z - 1]) this.box({ min: { x: x - 0.3, y: Math.min(H.floor, y - 30), z: z - 0.3 }, max: { x: x + 0.3, y: a.y, z: z + 0.3 } }, leg);
    }
  }

  /** Hoops of light on the air. */
  private flight(f: SortLayout['flights'][number]): void {
    const mats: THREE.MeshBasicMaterial[] = [];
    const t = 0.05;
    for (let i = 0; i < f.n; i++) {
      const k = (i + 0.6) / f.n, mat = haze('#9adfff', 0.2);
      const g = new THREE.Group();
      g.position.set(f.from.x + (f.to.x - f.from.x) * k, f.from.y - f.drop * k * k, f.from.z + (f.to.z - f.from.z) * k);
      for (const [w, h, x, y] of [[f.w, t, 0, f.h / 2], [f.w, t, 0, -f.h / 2], [t, f.h, -f.w / 2, 0], [t, f.h, f.w / 2, 0]]) g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, t).translate(x, y, 0), mat));
      this.root.add(g);
      mats.push(mat);
    }
    this.frames.push({ mats });
  }

  /** A panel on a crane: the panel, its bezel, the rail over it and the arms it hangs by. */
  private crane(spec: MoverSpec, screenMat: THREE.Material | null): void {
    const b = spec.boxes[0], g = new THREE.Group(), w = { x: b.max.x - b.min.x, y: b.max.y - b.min.y, z: b.max.z - b.min.z };
    const home = { x: (b.min.x + b.max.x) / 2, y: (b.min.y + b.max.y) / 2, z: (b.min.z + b.max.z) / 2 };
    const steel = paint('#15181c', { metal: 0.6, worn: 0.4 }), yellow = paint('#c58a24', { metal: 0.4, worn: 0.6 });
    const thin = w.x < w.z ? 'x' : 'z', across = thin === 'x' ? w.z : w.x;
    const part = (l: number, h: number, d: number, u: number, y: number, mat: THREE.Material) => {
      const m = new THREE.Mesh(thin === 'x' ? new THREE.BoxGeometry(d, h, l) : new THREE.BoxGeometry(l, h, d), mat);
      m.position.set(thin === 'x' ? 0 : u, y, thin === 'x' ? u : 0);
      g.add(m);
    };
    const p = new THREE.Mesh(new THREE.BoxGeometry(w.x, w.y, w.z), screenMat ?? lamp('#dfe6ee'));
    g.add(p);
    for (const s of [-1, 1]) {
      part(0.14, w.y + 0.28, 0.3, (s * (across + 0.14)) / 2, 0, steel);
      part(across + 0.28, 0.14, 0.3, 0, (s * (w.y + 0.14)) / 2, steel);
      part(0.16, 1.6, 0.16, s * across * 0.3, w.y / 2 + 0.9, yellow);
    }
    part(across * 0.8, 0.5, 0.7, 0, w.y / 2 + 1.7, yellow);
    // Its rail, the length of its run (not moving)
    const y = home.y + w.y / 2 + 2.1, x1 = home.x + spec.by.x, z1 = home.z + spec.by.z;
    this.box({ min: { x: Math.min(home.x, x1) - 1.2, y, z: Math.min(home.z, z1) - 1.2 }, max: { x: Math.max(home.x, x1) + 1.2, y: y + 0.35, z: Math.max(home.z, z1) + 1.2 } }, steel).scale.set(spec.by.x ? 1 : 0.2, 1, spec.by.z ? 1 : 0.2);
    this.root.add(g);
    this.cranes.push({ g, spec, home });
  }

  sync(time: number, dt: number, s: { movers: readonly { at: number }[]; lights: readonly { segs: Path; eye: number }[]; eyes: readonly number[]; near: Vec3; depth: { path: Path | null; lit: boolean } | null }): void {
    const H = this.L.hall;
    // (The Sort only turns while you're somewhere you can see it)
    const seen = s.near.z < H.z0 + 14 && s.near.z > H.z1 - 12;
    this.things.visible = seen;
    if (seen) {
      const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3();
      for (const r of this.belts) for (const t of r.things) {
        // (In at one wall and out at the other: round again from behind it, where there's nobody to see)
        const l = r.len + 2 * OUT, at = (((t.at + time * r.speed) % l) + l) % l - l / 2;
        p.set(r.along === 'x' ? r.x + at : r.x, r.y, r.along === 'x' ? r.z : r.z - at);
        t.mesh.setMatrixAt(t.i, m.compose(p, q.setFromAxisAngle(up, t.turn), sc.setScalar(t.size)));
      }
      for (const c of this.things.children) (c as THREE.InstancedMesh).instanceMatrix.needsUpdate = true;
      for (const w of this.wheels) w.g.rotation.y += w.speed * dt;
    }
    this.frames.forEach((f) => f.mats.forEach((mat, i) => (mat.opacity = 0.1 + 0.45 * Math.pow(Math.max(0, Math.sin(time * 4 - i * 0.7)), 6))));
    this.cranes.forEach((c, i) => {
      const k = s.movers[i]?.at ?? 0;
      c.g.position.set(c.home.x + c.spec.by.x * k, c.home.y + c.spec.by.y * k, c.home.z + c.spec.by.z * k);
    });
    // The crane's lamps: amber, and green (with an arrow, for anybody who can't tell) once there's floor under it
    const over = (s.movers[this.L.signal.mover]?.at ?? 0) > 0.93, blink = 0.75 + 0.25 * Math.sin(time * 9);
    this.go.lamps.color.set(over ? '#5cff9a' : '#ff9a3a').multiplyScalar(over ? blink : 0.55);
    this.go.arrow.visible = over;
    this.go.arrow.position.y = this.L.signal.over.y + 1.5 + Math.sin(time * 6) * 0.15;
    this.go.pad.color.set(over ? '#5cff9a' : '#9adfff');
    this.go.pad.opacity = over ? blink * 0.8 : 0.22;
    this.beams.forEach((b, i) => b.sync(s.lights[i]?.segs ?? null, 0.16, time));
    this.eyes.forEach((e, i) => {
      const k = s.eyes[i] ?? 0;
      e.at += (k - e.at) * Math.min(1, dt * 12);
      const done = k >= 1, c = done ? '#5cff9a' : '#ffb030';
      e.mat.color.set(c);
      e.glow.color.set(c);
      e.glow.opacity = done ? 0.7 : 0.18 + 0.14 * Math.sin(time * 4) + e.at * 0.5;
      e.blades.forEach((b) => { b.rotation.z = e.at * 1.2; b.position.y = 0.4 + e.at * 0.62; });
      e.lid.rotation.z = e.at * 0.8;
    });
    this.depthLine.sync(s.depth && !s.depth.lit ? s.depth.path : null, 0.03, time);
    this.depthBeam.sync(s.depth?.lit ? s.depth.path : null, 0.34, time);
  }
}
