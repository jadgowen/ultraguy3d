// The course, to look at (src/flight/course.ts):
//  - the coast: a sea to the horizon, cliffs along both sides with grass on top, a lighthouse or two, the
//    arches and sea stacks in the lane. It ends in a straight edge: past it, the world's not painted.
//  - the backface: a flat grey floor ruled in squares, blank grey blocks either side, some in the
//    magenta-and-black check of a texture that never loaded, some only their edges, never filled in;
//    the towers, walkways and gates in the lane (gates in hazard stripes).
//  - the pipeline: a long square tunnel under the backface, dark panels with lit seams, a lit rib every few
//    metres going by, its stages painted big on its walls (VERTEX, RASTER, FRAGMENT, OUTPUT); its pistons
//    slide out of the walls (amber-edged, striped), its raster bars glow, its gates are striped.
//  - the void: nothing under you, slabs of world adrift all round, and frames across the lane, lit.
//  - the rings: mint hoops that put shield back.
import * as THREE from 'three';
import { BOSS_D, BOX, LEGS, PIPE, RINGS, RING_RADIUS, SOLIDS, type Solid, moveOff, railSlope, railX } from '../../flight/course';

const COAST_END = LEGS[1].d;
const BACK_END = LEGS[2].d;
/** The tunnel's walls, floor and ceiling (just outside the box), and where the void starts. */
const TUNNEL = { x: BOX.x + 1.3, lo: BOX.yLo - 0.8, hi: BOX.yHi + 1.5 };
const VOID_START = PIPE.d1;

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

/** The pipeline's panels: dark, ruled, a lit seam along the middle and rivets. */
const panelTex = () =>
  canvasTex(128, 128, (g) => {
    g.fillStyle = '#1a1d28';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#2c3142';
    g.lineWidth = 3;
    g.strokeRect(2, 2, 124, 124);
    g.strokeRect(10, 10, 108, 108);
    g.fillStyle = '#3cf0ff';
    g.fillRect(0, 62, 128, 4);
    g.fillStyle = 'rgba(60,240,255,0.25)';
    g.fillRect(0, 56, 128, 16);
    g.fillStyle = '#4a5066';
    for (const [x, y] of [[16, 16], [112, 16], [16, 112], [112, 112]]) {
      g.beginPath();
      g.arc(x, y, 3, 0, Math.PI * 2);
      g.fill();
    }
  });

/** A piston's sides: grey steel, amber-and-black bands at its working end. */
const pistonTex = () =>
  canvasTex(128, 64, (g) => {
    g.fillStyle = '#5a5e6c';
    g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#6a6e7c';
    for (let x = 0; x < 128; x += 16) g.fillRect(x, 0, 2, 64);
    g.fillStyle = '#1e1f26';
    g.fillRect(0, 0, 128, 14);
    g.fillStyle = '#ffb020';
    for (let i = -14; i < 128; i += 14) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 7, 0);
      g.lineTo(i + 21, 14);
      g.lineTo(i + 14, 14);
      g.fill();
    }
  });

/** A stage's name, big, for the tunnel's wall. */
function labelTex(text: string, color: string): THREE.CanvasTexture {
  return canvasTex(512, 128, (g) => {
    g.clearRect(0, 0, 512, 128);
    g.font = 'bold 92px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.shadowColor = color;
    g.shadowBlur = 18;
    g.fillText(text, 256, 68);
  }, false);
}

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
  private readonly euler = new THREE.Euler();
  /** The pipeline's moving solids: their meshes (and edges), and where they're put. */
  private readonly moving: { s: Solid; objs: THREE.Object3D[]; base: THREE.Vector3[] }[] = [];
  private readonly ribMat: THREE.MeshBasicMaterial;
  private readonly barMat: THREE.MeshStandardMaterial;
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
    // The backface ends in a wall, and in it the mouth of the pipeline
    const wallMat = new THREE.MeshStandardMaterial({ map: (() => { const t = gridTex(); t.repeat.set(60, 12); return t; })(), roughness: 0.9, side: THREE.DoubleSide });
    {
      const x = railX(BACK_END), W = 600, T = 140;
      const mouth: [number, number, number, number][] = [
        [-W, x - TUNNEL.x, -40, T],
        [x + TUNNEL.x, W, -40, T],
        [x - TUNNEL.x, x + TUNNEL.x, -40, TUNNEL.lo],
        [x - TUNNEL.x, x + TUNNEL.x, TUNNEL.hi, T],
      ];
      for (const [x0, x1, y0, y1] of mouth) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), wallMat);
        m.position.set((x0 + x1) / 2, (y0 + y1) / 2, -BACK_END);
        this.root.add(m);
      }
      // A lit frame round the mouth
      const lit = new THREE.MeshBasicMaterial({ color: '#3cf0ff' });
      for (const [w, h, px, py] of [[TUNNEL.x * 2 + 2, 1, 0, TUNNEL.hi + 0.5], [TUNNEL.x * 2 + 2, 1, 0, TUNNEL.lo - 0.5], [1, TUNNEL.hi - TUNNEL.lo + 2, -TUNNEL.x - 0.5, (TUNNEL.hi + TUNNEL.lo) / 2], [1, TUNNEL.hi - TUNNEL.lo + 2, TUNNEL.x + 0.5, (TUNNEL.hi + TUNNEL.lo) / 2]] as const) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.6), lit);
        b.position.set(x + px, py, -BACK_END + 0.3);
        this.root.add(b);
      }
    }
    // Out of the far end, the void: the sheer ruled drop under the tunnel's end
    const drop = new THREE.Mesh(new THREE.PlaneGeometry(1200, 300), new THREE.MeshStandardMaterial({ map: grid, roughness: 0.9, side: THREE.DoubleSide }));
    drop.position.set(0, -150 + TUNNEL.lo, -VOID_START);
    this.root.add(drop);

    // --- The pipeline: the tunnel, instanced (walls, floor, ceiling and ribs, a segment at a time) ---
    {
      const SEG = 12;
      const n = Math.ceil((PIPE.d1 - PIPE.d0) / SEG);
      const panel = panelTex();
      panel.repeat.set(SEG / 8, 1);
      const sideH = TUNNEL.hi - TUNNEL.lo, wide = TUNNEL.x * 2;
      const sideMat = new THREE.MeshStandardMaterial({ map: panel, roughness: 0.6, metalness: 0.4, emissive: '#ffffff', emissiveMap: panel, emissiveIntensity: 0.35 });
      const flatPanel = panelTex();
      flatPanel.repeat.set(wide / 8, SEG / 8);
      const flatMat = new THREE.MeshStandardMaterial({ map: flatPanel, roughness: 0.6, metalness: 0.4, emissive: '#ffffff', emissiveMap: flatPanel, emissiveIntensity: 0.25 });
      const walls = new THREE.InstancedMesh(new THREE.PlaneGeometry(SEG + 0.05, sideH), sideMat, n * 2);
      const flats = new THREE.InstancedMesh(new THREE.PlaneGeometry(wide, SEG + 0.05), flatMat, n * 2);
      this.ribMat = new THREE.MeshBasicMaterial({ color: '#3cf0ff' });
      const ribs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.ribMat, n * 4);
      const e = new THREE.Euler();
      let nw = 0, nf = 0, nr = 0;
      for (let i = 0; i < n; i++) {
        const d = PIPE.d0 + (i + 0.5) * SEG, x = railX(d), yaw = -Math.atan(railSlope(d));
        const mid = (TUNNEL.hi + TUNNEL.lo) / 2;
        for (const side of [-1, 1]) {
          this.m.compose(this.v.set(x + side * TUNNEL.x, mid, -d), this.q.setFromEuler(e.set(0, yaw - side * (Math.PI / 2), 0)), this.sc.set(1, 1, 1));
          walls.setMatrixAt(nw++, this.m);
        }
        this.m.compose(this.v.set(x, TUNNEL.lo, -d), this.q.setFromEuler(e.set(-Math.PI / 2, yaw, 0, 'YXZ')), this.sc.set(1, 1, 1));
        flats.setMatrixAt(nf++, this.m);
        this.m.compose(this.v.set(x, TUNNEL.hi, -d), this.q.setFromEuler(e.set(Math.PI / 2, yaw, 0, 'YXZ')), this.sc.set(1, 1, 1));
        flats.setMatrixAt(nf++, this.m);
        // A lit rib every other segment: a square ring round the tunnel
        if (i % 2 === 0) {
          const rd = PIPE.d0 + i * SEG, rx = railX(rd);
          for (const [px, py, sx, sy] of [[0, TUNNEL.hi - 0.15, wide, 0.3], [0, TUNNEL.lo + 0.15, wide, 0.3], [-TUNNEL.x + 0.15, mid, 0.3, sideH], [TUNNEL.x - 0.15, mid, 0.3, sideH]] as const) {
            this.m.compose(this.v.set(rx + px, py, -rd), this.q.setFromEuler(e.set(0, yaw, 0)), this.sc.set(sx, sy, 0.3));
            ribs.setMatrixAt(nr++, this.m);
          }
        }
      }
      walls.count = nw;
      flats.count = nf;
      ribs.count = nr;
      this.root.add(walls, flats, ribs);
      // Its stages, painted big on both walls
      const stages: [number, string, string][] = [[4060, 'VERTEX', '#3cf0ff'], [4600, 'RASTER', '#ff6ad8'], [5000, 'FRAGMENT', '#ffb040'], [5330, 'OUTPUT', '#7dffa8']];
      for (const [d, text, color] of stages)
        for (const side of [-1, 1]) {
          const label = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), new THREE.MeshBasicMaterial({ map: labelTex(text, color), transparent: true, depthWrite: false }));
          label.position.set(railX(d + 20) + side * (TUNNEL.x - 0.1), 14, -(d + 20));
          label.rotation.y = -side * (Math.PI / 2);
          this.root.add(label);
        }
    }
    this.barMat = new THREE.MeshStandardMaterial({ color: '#ff6ad8', emissive: '#ff3ac8', emissiveIntensity: 1.6, roughness: 0.3 });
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
    for (let d = VOID_START + 120; d < BOSS_D - 100; d += 160) {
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
      piston: new THREE.MeshStandardMaterial({ map: pistonTex(), roughness: 0.45, metalness: 0.6 }),
      bar: this.barMat,
    };
    const amberEdge = new THREE.LineBasicMaterial({ color: '#ffb020' });
    const glowEdge = new THREE.LineBasicMaterial({ color: '#e8f4ff' });
    for (const s of SOLIDS) {
      const sx = s.max.x - s.min.x, sy = s.max.y - s.min.y, sz = s.max.z - s.min.z;
      const tile = s.look === 'tower' ? 8 : s.look === 'gate' ? 4 : s.look === 'piston' ? 6 : 1e9;
      const geo = tile < 1e9 ? tiledBox(sx, sy, sz, tile) : new THREE.BoxGeometry(sx, sy, sz);
      const mesh = new THREE.Mesh(geo, looks[s.look]);
      mesh.position.set((s.min.x + s.max.x) / 2, (s.min.y + s.max.y) / 2, (s.min.z + s.max.z) / 2);
      this.root.add(mesh);
      const objs: THREE.Object3D[] = [mesh];
      if (s.look === 'piston' || (s.look === 'gate' && s.move)) {
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(sx, sy, sz)), amberEdge);
        e.position.copy(mesh.position);
        this.root.add(e);
        objs.push(e);
      }
      if (s.move) this.moving.push({ s, objs, base: objs.map((o) => o.position.clone()) });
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
  update(time: number, d: number, taken: ReadonlySet<number>, simTime = time): void {
    // The pipeline's moving solids, where they are now (only near the tunnel)
    if (d > PIPE.d0 - 300 && d < PIPE.d1 + 50)
      for (const mv of this.moving) {
        const o = moveOff(mv.s, simTime);
        mv.objs.forEach((obj, i) => {
          obj.position.copy(mv.base[i]);
          if (mv.s.move!.axis === 'x') obj.position.x += o;
          else obj.position.y += o;
        });
      }
    this.barMat.emissiveIntensity = 1.4 + 0.5 * Math.sin(time * 9);
    this.ribMat.color.setHSL(0.52, 0.9, 0.38 + 0.06 * Math.sin(time * 3));
    this.seaTexture.offset.set(Math.sin(time * 0.2) * 0.3, time * 0.05);
    this.sea.visible = d < COAST_END + 300;
    this.rings.forEach((g, i) => {
      g.visible = !taken.has(i);
      g.rotation.z = time * 0.8 + i;
    });
    // The drift: only out in the void
    const D = this.drift;
    D.mesh.visible = d > VOID_START - 300;
    if (!D.mesh.visible) return;
    for (let i = 0; i < D.d0.length; i++) {
      const span = 700;
      const at = d - 120 + ((((D.d0[i] - d) % span) + span) % span);
      const e = D.spin[i];
      this.q.setFromEuler(this.euler.set(e.x + time * 0.05 * ((i % 5) - 2), e.y + time * 0.04, e.z));
      const s = D.s[i];
      this.m.compose(this.v.set(railX(at) + D.ox[i], D.oy[i], -at), this.q, this.sc.set(s, s * 0.35, s * 0.8));
      D.mesh.setMatrixAt(i, this.m);
    }
    D.mesh.instanceMatrix.needsUpdate = true;
  }
}
