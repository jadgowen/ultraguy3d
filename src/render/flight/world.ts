// The course, to look at (src/flight/course.ts):
//  - the coast: a sea to the horizon, cliffs along both sides with grass on top, a lighthouse or two, the
//    arches and sea stacks in the lane. It ends in a straight edge: past it, the world's not painted.
//  - the backface: a flat grey floor ruled in squares, blank grey blocks either side, some in the
//    magenta-and-black check of a texture that never loaded, some only their edges, never filled in;
//    the towers, walkways and gates in the lane (gates in hazard stripes).
//  - the void: nothing under you, slabs of world adrift all round, and frames across the lane, lit.
//  - the rings: mint hoops that put shield back.
import * as THREE from 'three';
import { BOSS_D, LEGS, RINGS, RING_RADIUS, SOLIDS, type Solid, railX } from '../../flight/course';

const COAST_END = LEGS[1].d;
const BACK_END = LEGS[2].d;

function seeded(seed: number): () => number {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

const seaTex = () =>
  canvasTex(128, 128, (g) => {
    g.fillStyle = '#2a78b8';
    g.fillRect(0, 0, 128, 128);
    const r = seeded(9);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(200,240,255,${0.15 + r() * 0.3})`;
      g.fillRect(r() * 128, r() * 128, 6 + r() * 14, 1.5);
    }
  });

const gridTex = () =>
  canvasTex(128, 128, (g) => {
    g.fillStyle = '#6c6e78';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#8c8e98';
    g.lineWidth = 2;
    g.strokeRect(1, 1, 126, 126);
    g.strokeStyle = '#7a7c86';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(64, 0);
    g.lineTo(64, 128);
    g.moveTo(0, 64);
    g.lineTo(128, 64);
    g.stroke();
  });

/** The check of a texture that never loaded. */
const checkTex = () =>
  canvasTex(64, 64, (g) => {
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 2; x++) {
        g.fillStyle = (x + y) % 2 ? '#101010' : '#ff00dc';
        g.fillRect(x * 32, y * 32, 32, 32);
      }
  });

const windowTex = () =>
  canvasTex(64, 64, (g) => {
    g.fillStyle = '#7e818c';
    g.fillRect(0, 0, 64, 64);
    const r = seeded(4);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        g.fillStyle = r() < 0.25 ? '#e8e4b0' : '#3c3f4a';
        g.fillRect(x * 16 + 3, y * 16 + 4, 10, 8);
      }
  });

const hazardTex = () =>
  canvasTex(64, 64, (g) => {
    g.fillStyle = '#1e1f26';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#ffc020';
    for (let i = -64; i < 128; i += 32) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 16, 0);
      g.lineTo(i + 16 - 64, 64);
      g.lineTo(i - 64, 64);
      g.fill();
    }
  });

/** A box mesh whose texture repeats once every `tile` metres on each face. */
function tiledBox(sx: number, sy: number, sz: number, tile: number): THREE.BoxGeometry {
  const geo = new THREE.BoxGeometry(sx, sy, sz);
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  // Faces: +x, -x (z by y), +y, -y (x by z), +z, -z (x by y); 4 verts each
  const dims: [number, number][] = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]];
  for (let f = 0; f < 6; f++)
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
    }
  return geo;
}

export class CourseScenery {
  readonly root = new THREE.Group();
  private readonly sea: THREE.Mesh;
  private readonly seaTexture: THREE.Texture;
  private readonly rings: THREE.Group[] = [];
  private readonly drift: { mesh: THREE.InstancedMesh; d0: number[]; ox: number[]; oy: number[]; s: number[]; spin: THREE.Euler[] };
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly sc = new THREE.Vector3();

  constructor(parent: THREE.Object3D) {
    parent.add(this.root);
    const r = seeded(21);
    const flat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...extra });

    // --- The coast ---
    this.seaTexture = seaTex();
    this.seaTexture.repeat.set(70, 50);
    const seaLen = COAST_END + 400;
    this.sea = new THREE.Mesh(new THREE.PlaneGeometry(1400, seaLen).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: this.seaTexture, roughness: 0.3, metalness: 0.2, color: '#ffffff' }));
    this.sea.position.set(0, 0, -(seaLen / 2 - 400));
    this.root.add(this.sea);
    // The edge where it stops: a sheer grey drop, ruled, under the last of the sea
    const grid = gridTex();
    grid.repeat.set(140, 30);
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(1400, 300), new THREE.MeshStandardMaterial({ map: grid, roughness: 0.9 }));
    edge.position.set(0, -150, -COAST_END);
    this.root.add(edge);
    // Cliffs along both sides, grass on top
    const rock = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), flat('#ffffff'), 520);
    const grass = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), flat('#ffffff'), 520);
    let nr = 0, ng = 0;
    const col = new THREE.Color();
    const put = (inst: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, rot: number, c: string, jitter: number) => {
      this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(new THREE.Euler(0, rot, 0)), this.sc.set(sx, sy, sz));
      inst.setMatrixAt(i, this.m);
      inst.setColorAt(i, col.set(c).offsetHSL(0, 0, (r() - 0.5) * jitter));
    };
    for (let d = -300; d < COAST_END - 20; d += 9 + r() * 8) {
      for (const side of [-1, 1]) {
        if (nr >= 518) break;
        const ox = side * (34 + r() * 40);
        const w = 10 + r() * 16, h = 12 + r() * 38, dz = 10 + r() * 14;
        const x = railX(d) + ox;
        put(rock, nr++, x, h / 2 - 4, -d, w, h, dz, r() * 0.6, '#8a7462', 0.12);
        if (r() < 0.7 && ng < 518) put(grass, ng++, x, h - 3.5, -d, w * 0.96, 1.2, dz * 0.96, 0, '#5a9a40', 0.1);
      }
    }
    rock.count = nr;
    grass.count = ng;
    this.root.add(rock, grass);
    // Lighthouses
    for (const [d, side] of [[560, -1], [1300, 1], [1880, -1]] as const) {
      const g = new THREE.Group();
      const x = railX(d) + side * 46;
      g.position.set(x, 28, -d);
      for (let i = 0; i < 4; i++) {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(1.6 - i * 0.15, 1.75 - i * 0.15, 3, 10), flat(i % 2 ? '#d83a3a' : '#f4f4f0'));
        seg.position.y = 1.5 + i * 3;
        g.add(seg);
      }
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.8, 10), new THREE.MeshBasicMaterial({ color: '#fff3b0' }));
      lamp.position.y = 13;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.6, 10), flat('#3a3a44'));
      cap.position.y = 14.7;
      const base = new THREE.Mesh(new THREE.BoxGeometry(14, 30, 14), flat('#8a7462'));
      base.position.y = -15;
      const top = new THREE.Mesh(new THREE.BoxGeometry(14.4, 1.2, 14.4), flat('#5a9a40'));
      top.position.y = -0.4;
      g.add(lamp, cap, base, top);
      this.root.add(g);
    }

    // --- The backface ---
    const floorTex = gridTex();
    floorTex.repeat.set(120, (BACK_END - COAST_END + 200) / 10);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1200, BACK_END - COAST_END).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 }));
    floor.position.set(0, 0, -(COAST_END + BACK_END) / 2);
    this.root.add(floor);
    const drop = new THREE.Mesh(new THREE.PlaneGeometry(1200, 300), new THREE.MeshStandardMaterial({ map: grid, roughness: 0.9, side: THREE.DoubleSide }));
    drop.position.set(0, -150, -BACK_END);
    this.root.add(drop);
    const grey = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), flat('#ffffff', { roughness: 0.95 }), 420);
    const check = checkTex();
    check.repeat.set(3, 6);
    const missing = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: check }), 80);
    const edgesPos: number[] = [];
    let ngy = 0, nm = 0;
    const box = new THREE.BoxGeometry(1, 1, 1);
    const unit = new THREE.EdgesGeometry(box).getAttribute('position') as THREE.BufferAttribute;
    for (let d = COAST_END + 20; d < BACK_END - 10; d += 10 + r() * 10) {
      for (const side of [-1, 1]) {
        const ox = side * (28 + r() * 70);
        const w = 10 + r() * 14, h = 20 + r() * 90, dz = 10 + r() * 14;
        const x = railX(d) + ox;
        const roll = r();
        if (roll < 0.1) {
          // Only its edges: never filled in
          for (let i = 0; i < unit.count; i++) edgesPos.push(x + unit.getX(i) * w, h / 2 + unit.getY(i) * h, -d + unit.getZ(i) * dz);
        } else if (roll < 0.25 && nm < 80) {
          this.m.compose(this.v.set(x, h / 2, -d), this.q.identity(), this.sc.set(w, h, dz));
          missing.setMatrixAt(nm++, this.m);
        } else if (ngy < 420) put(grey, ngy++, x, h / 2, -d, w, h, dz, 0, '#8a8d96', 0.16);
      }
    }
    grey.count = ngy;
    missing.count = nm;
    const lines = new THREE.BufferGeometry();
    lines.setAttribute('position', new THREE.Float32BufferAttribute(edgesPos, 3));
    this.root.add(grey, missing, new THREE.LineSegments(lines, new THREE.LineBasicMaterial({ color: '#d8f0ff' })));

    // --- The void: slabs adrift, all round (a field that keeps up with you) ---
    const slabMat = flat('#ffffff', { roughness: 0.7 });
    const n = 140;
    const drift = { mesh: new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), slabMat, n), d0: [] as number[], ox: [] as number[], oy: [] as number[], s: [] as number[], spin: [] as THREE.Euler[] };
    for (let i = 0; i < n; i++) {
      drift.d0.push(r() * 700);
      const side = r() < 0.5 ? -1 : 1;
      drift.ox.push(side * (30 + r() * 140));
      drift.oy.push(-60 + r() * 140);
      drift.s.push(3 + r() * 14);
      drift.spin.push(new THREE.Euler(r() * 6, r() * 6, r() * 6));
      drift.mesh.setColorAt(i, col.set(r() < 0.2 ? '#5a4a80' : '#6a6c7a').offsetHSL(0, 0, (r() - 0.5) * 0.2));
    }
    drift.mesh.frustumCulled = false;
    this.drift = drift;
    this.root.add(drift.mesh);
    // Frames across the lane, lit
    const frameMat = new THREE.MeshBasicMaterial({ color: '#b080ff' });
    for (let d = BACK_END + 120; d < BOSS_D - 100; d += 160) {
      const g = new THREE.Group();
      g.position.set(railX(d), 12, -d);
      g.rotation.z = (d / 160) * 0.3;
      for (const [x, y, w, h] of [[0, 21, 46, 0.8], [0, -21, 46, 0.8], [23, 0, 0.8, 42.8], [-23, 0, 0.8, 42.8]]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.8), frameMat);
        bar.position.set(x, y, 0);
        g.add(bar);
      }
      this.root.add(g);
    }

    // --- In the lane ---
    const looks: Record<Solid['look'], THREE.Material> = {
      rock: flat('#7a6a5a'),
      arch: flat('#8a7462'),
      stack: flat('#7e6c5c'),
      tower: new THREE.MeshStandardMaterial({ map: windowTex(), roughness: 0.8 }),
      walk: flat('#5a6070', { metalness: 0.4 }),
      gate: new THREE.MeshStandardMaterial({ map: hazardTex(), roughness: 0.7 }),
      slab: flat('#6a6c78'),
    };
    const glowEdge = new THREE.LineBasicMaterial({ color: '#e8f4ff' });
    for (const s of SOLIDS) {
      const sx = s.max.x - s.min.x, sy = s.max.y - s.min.y, sz = s.max.z - s.min.z;
      const tile = s.look === 'tower' ? 8 : s.look === 'gate' ? 4 : 1e9;
      const geo = tile < 1e9 ? tiledBox(sx, sy, sz, tile) : new THREE.BoxGeometry(sx, sy, sz);
      const mesh = new THREE.Mesh(geo, looks[s.look]);
      mesh.position.set((s.min.x + s.max.x) / 2, (s.min.y + s.max.y) / 2, (s.min.z + s.max.z) / 2);
      this.root.add(mesh);
      if (s.look === 'stack') {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(sx * 1.04, 1, sz * 1.04), flat('#5a9a40'));
        cap.position.set(mesh.position.x, s.max.y, mesh.position.z);
        this.root.add(cap);
      }
      if (s.look === 'slab') {
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(sx, sy, sz)), glowEdge);
        e.position.copy(mesh.position);
        this.root.add(e);
      }
      if (s.look === 'walk') {
        // Its rails: orange, along both edges
        for (const dz of [-sz / 2 + 0.2, sz / 2 - 0.2]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.3, 0.2), flat('#f28c28'));
          rail.position.set(mesh.position.x, s.max.y + 1, mesh.position.z + dz);
          this.root.add(rail);
        }
      }
    }

    // --- Rings ---
    const ringMat = new THREE.MeshStandardMaterial({ color: '#c8fff0', emissive: '#40e0b0', emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.2 });
    const discMat = new THREE.MeshBasicMaterial({ color: '#5ef0c8', transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
    for (const ring of RINGS) {
      const g = new THREE.Group();
      g.position.set(railX(ring.d) + ring.ox, ring.oy, -ring.d);
      g.add(new THREE.Mesh(new THREE.TorusGeometry(RING_RADIUS - 0.3, 0.32, 8, 32), ringMat));
      g.add(new THREE.Mesh(new THREE.CircleGeometry(RING_RADIUS - 0.4, 24), discMat));
      this.rings.push(g);
      this.root.add(g);
    }
  }

  /** `taken`: the rings gone through. `d`: where the camera is along the course. */
  update(time: number, d: number, taken: ReadonlySet<number>): void {
    this.seaTexture.offset.set(Math.sin(time * 0.2) * 0.3, time * 0.05);
    this.sea.visible = d < COAST_END + 300;
    this.rings.forEach((g, i) => {
      g.visible = !taken.has(i);
      g.rotation.z = time * 0.8 + i;
    });
    // The drift: only out in the void
    const D = this.drift;
    D.mesh.visible = d > BACK_END - 300;
    if (!D.mesh.visible) return;
    for (let i = 0; i < D.d0.length; i++) {
      const span = 700;
      const at = d - 120 + ((((D.d0[i] - d) % span) + span) % span);
      const e = D.spin[i];
      this.q.setFromEuler(new THREE.Euler(e.x + time * 0.05 * ((i % 5) - 2), e.y + time * 0.04, e.z));
      const s = D.s[i];
      this.m.compose(this.v.set(railX(at) + D.ox[i], D.oy[i], -at), this.q, this.sc.set(s, s * 0.35, s * 0.8));
      D.mesh.setMatrixAt(i, this.m);
    }
    D.mesh.instanceMatrix.needsUpdate = true;
  }
}
