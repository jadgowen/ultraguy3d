// Mission 1, dressed (src/levels/mission1.ts, src/game/springs.ts). Two colours run through it: lime is a spring, and
// good for you; red is a shockwave, and isn't.
//  - The coils: a fat steel spring on a plate, a lime light standing on it, and (from near) the way it'll throw you,
//    dotted through the air. It squashes under you, and rings after it's thrown you.
//  - The FIZZ sign: sixteen metres of it, up on the roof's edge, then down flat across the gap, face up.
//  - The long roof's paving, that jumps as each shockwave goes under it; the shockwaves (src/render/shockring.ts);
//    and cracks wherever VERTEX comes down hard.
//  - The skylight, and it coming in; the atrium under it. The gantry and the load on its hook. The beam, tipping.
//  - The old tank up on its legs, and the traffic, far below.
import * as THREE from 'three';
import { SPRINGS, type SpringState, throwOf, fallTime } from '../game/springs';
import type { Sim } from '../game/sim';
import { VERTEX } from '../game/vertex';
import { ATRIUM, BEAM, LOAD, LONG, SIGN, STREET_Y, TANK } from '../levels/mission1';
import { ShockRing } from './shockring';

const LIME = '#c8ff3a';
const RED = '#ff4a1f';
const WAVES = 6;
const CRACKS = 10;
const SHARDS = 420;
const DOTS = 22;
const CARS = 64;

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const std = (color: string, more: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...more });
const glow = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

function mesh(root: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = !(mat as THREE.MeshBasicMaterial).isMeshBasicMaterial;
  root.add(m);
  return m;
}
const block = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** A helix, `h` tall, wound `turns` times. */
function helix(r: number, h: number, turns: number, thick: number): THREE.TubeGeometry {
  const pts = Array.from({ length: turns * 16 + 1 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * r, (i / (turns * 16)) * h, Math.sin(a) * r);
  });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 24, thick, 8);
}

/** A length of lattice (a crane's), along z, `s` square. */
function lattice(len: number, s: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  for (const x of [-1, 1]) for (const y of [-1, 1]) mesh(g, block(0.18, 0.18, len), mat, (x * s) / 2, (y * s) / 2, 0);
  const n = Math.max(2, Math.round(len / (s * 1.4)));
  const step = len / n, brace = new THREE.InstancedMesh(block(0.1, 0.1, 1), mat, n * 4);
  const o = new THREE.Object3D();
  let k = 0;
  for (let i = 0; i < n; i++) for (const f of [0, 1, 2, 3]) {
    const z = -len / 2 + (i + 0.5) * step, up = i % 2 ? 1 : -1;
    o.position.set(f < 2 ? (f ? s / 2 : -s / 2) : 0, f < 2 ? 0 : f === 2 ? s / 2 : -s / 2, z);
    o.lookAt(o.position.x + (f < 2 ? 0 : up * s), o.position.y + (f < 2 ? up * s : 0), z + step);
    o.scale.set(1, 1, Math.hypot(s, step));
    o.updateMatrix();
    brace.setMatrixAt(k++, o.matrix);
  }
  g.add(brace);
  return g;
}

interface CoilMesh { root: THREE.Group; spring: THREE.Object3D; top: THREE.Object3D; light: THREE.Mesh; lightMat: THREE.MeshBasicMaterial; dots: THREE.InstancedMesh; dotMat: THREE.MeshBasicMaterial; path: THREE.Vector3[] }

export class SpringTown {
  private readonly coils: CoilMesh[] = [];
  private readonly rings: ShockRing[] = [];
  private readonly cracks: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number }[] = [];
  private nextCrack = 0;
  private readonly sign = new THREE.Group();
  private readonly signLit: THREE.MeshBasicMaterial;
  private readonly tiles: THREE.InstancedMesh;
  private readonly tileAt: { x: number; z: number }[] = [];
  private tilesFlat = false;
  private readonly glass = new THREE.Group();
  private readonly shards: THREE.InstancedMesh;
  private readonly shard: { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; s: number }[] = [];
  private shardT = -1;
  private readonly beam = new THREE.Group();
  private readonly beamEnd: THREE.MeshBasicMaterial;
  private readonly beamHit: THREE.MeshBasicMaterial;
  private readonly load = new THREE.Group();
  private readonly trolley: THREE.Group;
  private readonly cables: THREE.Mesh[] = [];
  private readonly cars: THREE.InstancedMesh;
  private readonly carAt: { x: number; z: number; v: number }[] = [];
  private readonly o = new THREE.Object3D();

  constructor(root: THREE.Object3D, sim: Sim) {
    const spec = sim.level.springs!;
    const steel = std('#5c6672', { metalness: 0.8, roughness: 0.3 }), dark = std('#23282f', { metalness: 0.6, roughness: 0.5 });
    const chrome = std('#dfe8ee', { metalness: 0.95, roughness: 0.16 }), lime = std('#a6e02a', { emissive: '#7fb81a', emissiveIntensity: 0.5, roughness: 0.4 });

    // --- The coils ---
    const spring = helix(0.62, 0.62, 3, 0.1);
    const chevron = new THREE.Shape([new THREE.Vector2(-0.5, -0.1), new THREE.Vector2(0, 0.3), new THREE.Vector2(0.5, -0.1), new THREE.Vector2(0.5, -0.38), new THREE.Vector2(0, 0.02), new THREE.Vector2(-0.5, -0.38)]);
    for (const c of spec.coils) {
      const g = new THREE.Group();
      g.position.set(c.at.x, c.at.y, c.at.z);
      const s = new THREE.Group(), top = new THREE.Group();
      if (!c.beam) {
        mesh(g, new THREE.CylinderGeometry(1.05, 1.15, 0.1, 32), dark, 0, 0.05, 0);
        mesh(g, new THREE.TorusGeometry(1.08, 0.05, 8, 40).rotateX(Math.PI / 2), lime, 0, 0.1, 0);
        const w = mesh(s, spring, chrome);
        w.castShadow = false;
        g.add(s);
        mesh(top, new THREE.CylinderGeometry(0.82, 0.82, 0.09, 32), steel);
        mesh(top, new THREE.TorusGeometry(0.8, 0.045, 8, 36).rotateX(Math.PI / 2), lime);
      }
      // Which way it throws: chevrons on its plate
      const yaw = Math.atan2(-(c.to.x - c.at.x), -(c.to.z - c.at.z));
      for (const k of [0.32, -0.12]) {
        const m = mesh(top, new THREE.ShapeGeometry(chevron).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: LIME, side: THREE.DoubleSide }), 0, 0.055, 0);
        m.position.set(-Math.sin(yaw) * k, 0.055, -Math.cos(yaw) * k);
        m.rotation.y = yaw;
      }
      g.add(top);
      const lightMat = glow(LIME, 0.2);
      lightMat.map = canvas(4, 64, (q) => {
        const gr = q.createLinearGradient(0, 0, 0, 64);
        gr.addColorStop(0, '#000');
        gr.addColorStop(1, '#fff');
        q.fillStyle = gr;
        q.fillRect(0, 0, 4, 64);
      });
      const light = mesh(g, new THREE.CylinderGeometry(1.0, 0.85, 5, 28, 1, true), lightMat, 0, 2.7, 0);
      light.renderOrder = 2;
      root.add(g);
      // The way through the air
      const th = throwOf(c), path: THREE.Vector3[] = [];
      const upT = th.vy / SPRINGS.gravity, apex = c.at.y + (th.vy * th.vy) / (2 * SPRINGS.gravity);
      for (let i = 0; i < DOTS; i++) {
        const t = ((i + 0.5) / DOTS) * th.time;
        let y = c.at.y + th.vy * Math.min(t, upT) - 0.5 * SPRINGS.gravity * Math.min(t, upT) ** 2;
        if (t > upT) {
          // (falling: how far in this long, never faster than you fall)
          let lo = 0, hi = apex - c.to.y;
          for (let k = 0; k < 24; k++) { const mid = (lo + hi) / 2; if (fallTime(mid) < t - upT) lo = mid; else hi = mid; }
          y = apex - lo;
        }
        path.push(new THREE.Vector3(c.at.x + th.vx * t, y + 0.9, c.at.z + th.vz * t));
      }
      const dotMat = glow(LIME, 0);
      const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), dotMat, DOTS);
      dots.frustumCulled = false;
      root.add(dots);
      this.coils.push({ root: g, spring: s, top, light, lightMat, dots, dotMat, path });
    }

    // --- Shockwaves, cracks ---
    for (let i = 0; i < WAVES; i++) this.rings.push(new ShockRing(root));
    const crack = canvas(256, 256, (g) => {
      g.clearRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(12,10,10,0.95)';
      g.lineCap = 'round';
      const line = (x: number, y: number, a: number, len: number, w: number) => {
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(x, y);
        for (let k = 0; k < len; k += 14) {
          a += (Math.random() - 0.5) * 0.9;
          x += Math.cos(a) * 14;
          y += Math.sin(a) * 14;
          g.lineTo(x, y);
          if (w > 2 && Math.random() < 0.3) {
            g.stroke();
            line(x, y, a + (Math.random() < 0.5 ? 0.8 : -0.8), len * 0.4, w * 0.5);
            g.lineWidth = w;
            g.beginPath();
            g.moveTo(x, y);
          }
        }
        g.stroke();
      };
      for (let i = 0; i < 11; i++) line(128, 128, (i / 11) * Math.PI * 2, 85, 5);
      const gr = g.createRadialGradient(128, 128, 4, 128, 128, 60);
      gr.addColorStop(0, 'rgba(10,8,8,0.8)');
      gr.addColorStop(1, 'rgba(10,8,8,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 256, 256);
    });
    for (let i = 0; i < CRACKS; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: crack, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2 });
      const m = mesh(root, new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), mat);
      m.visible = false;
      m.renderOrder = 1;
      this.cracks.push({ mesh: m, mat, t: 0 });
    }

    // --- The sign ---
    const H = SIGN.z - SIGN.far, W = SIGN.half * 2;
    const face = canvas(512, Math.round((512 * H) / W), (g) => {
      const h = g.canvas.height;
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#0f3f9a');
      gr.addColorStop(0.55, '#d8264a');
      gr.addColorStop(1, '#ff7a2a');
      g.fillStyle = gr;
      g.fillRect(0, 0, 512, h);
      // Rays out from behind the bottle
      g.save();
      g.translate(256, h * 0.56);
      for (let i = 0; i < 18; i++) {
        g.rotate((Math.PI * 2) / 18);
        g.fillStyle = 'rgba(255,220,120,0.16)';
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(700, -60);
        g.lineTo(700, 60);
        g.fill();
      }
      g.restore();
      g.textAlign = 'center';
      g.lineJoin = 'round';
      const text = (s: string, y: number, size: number, fill: string, edge: string) => {
        g.font = `900 ${size}px "Arial Black", Arial, sans-serif`;
        g.lineWidth = size * 0.16;
        g.strokeStyle = edge;
        g.strokeText(s, 256, y, 470);
        g.fillStyle = fill;
        g.fillText(s, 256, y, 470);
      };
      text('FIZZ', h * 0.2, 170, '#fff6d8', '#3a0a1a');
      text("IT'S GOT", h * 0.86, 76, '#ffffff', '#3a0a1a');
      text('BOUNCE!', h * 0.955, 92, '#c8ff3a', '#17300a');
      // The bottle
      g.fillStyle = '#7a2410';
      g.strokeStyle = '#ffffff';
      g.lineWidth = 9;
      const y0 = h * 0.28, y1 = h * 0.76;
      g.beginPath();
      g.moveTo(226, y0 + 20);
      g.lineTo(226, y0 + 110);
      g.quadraticCurveTo(178, y0 + 170, 178, y0 + 230);
      g.lineTo(178, y1 - 20);
      g.quadraticCurveTo(178, y1, 200, y1);
      g.lineTo(312, y1);
      g.quadraticCurveTo(334, y1, 334, y1 - 20);
      g.lineTo(334, y0 + 230);
      g.quadraticCurveTo(334, y0 + 170, 286, y0 + 110);
      g.lineTo(286, y0 + 20);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = '#ffd23f';
      g.fillRect(218, y0, 76, 26);
      g.fillStyle = '#fff6d8';
      g.fillRect(180, y0 + 260, 152, 90);
      g.fillStyle = '#d8264a';
      g.font = '900 50px "Arial Black", Arial, sans-serif';
      g.fillText('FIZZ', 256, y0 + 322, 140);
      g.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 40; i++) {
        g.beginPath();
        g.arc(150 + ((i * 67) % 215), y0 - 30 + ((i * 113) % (h * 0.5)), 3 + (i % 5) * 1.6, 0, 7);
        g.fill();
      }
    });
    this.sign.position.set(0, LONG.y, SIGN.z);
    const board = mesh(this.sign, block(W, H, SIGN.thick), [dark, dark, dark, dark, std('#ffffff', { map: face, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.1, roughness: 0.6 }), dark] as unknown as THREE.Material, 0, H / 2, -SIGN.thick / 2);
    board.castShadow = board.receiveShadow = true;
    this.signLit = new THREE.MeshBasicMaterial({ color: '#ffe08a' });
    // Bulbs all round its edge
    const n = 60, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 8, 6), this.signLit, n);
    for (let i = 0; i < n; i++) {
      let d = (i / n) * 2 * (W + H), x = 0, y = 0;
      if (d < W) { x = d; y = 0; } else if ((d -= W) < H) { x = W; y = d; } else if ((d -= H) < W) { x = W - d; y = H; } else { x = 0; y = H - (d - W); }
      this.o.position.set((x - W / 2) * 0.97, H / 2 + (y - H / 2) * 0.985, 0.02);
      this.o.rotation.set(0, 0, 0);
      this.o.scale.setScalar(1);
      this.o.updateMatrix();
      bulbs.setMatrixAt(i, this.o.matrix);
    }
    this.sign.add(bulbs);
    for (const x of [-3.6, 0, 3.6]) { const l = lattice(H, 0.7, steel); l.rotation.x = Math.PI / 2; l.position.set(x, H / 2, -SIGN.thick - 0.4); this.sign.add(l); }
    root.add(this.sign);

    // --- The long roof's paving ---
    const pitch = 1.75, nx = Math.round((LONG.x1 - LONG.x0) / pitch), nz = Math.round((LONG.z1 - LONG.z0) / pitch);
    this.tiles = new THREE.InstancedMesh(block(pitch - 0.07, 0.2, pitch - 0.07), std('#8a8e98', { roughness: 0.95 }), nx * nz);
    const shade = new THREE.Color();
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      this.tiles.setColorAt(this.tileAt.length, shade.setScalar(0.78 + ((i * 7 + j * 13) % 5) * 0.055));
      this.tileAt.push({ x: LONG.x0 + (i + 0.5) * pitch, z: LONG.z0 + (j + 0.5) * pitch });
    }
    this.tiles.receiveShadow = true;
    this.tiles.frustumCulled = false;
    root.add(this.tiles);

    // --- The skylight ---
    const A = ATRIUM, gw = A.x1 - A.x0, gd = A.z1 - A.z0, cx = (A.x0 + A.x1) / 2, cz = (A.z0 + A.z1) / 2;
    const paneMat = std('#9fd8ea', { transparent: true, opacity: 0.42, roughness: 0.06, metalness: 0.2, side: THREE.DoubleSide });
    mesh(this.glass, block(gw, 0.08, gd), paneMat, cx, A.glass - 0.06, cz).castShadow = false;
    const white = std('#e8ecec', { metalness: 0.4 });
    for (let x = A.x0; x <= A.x1 + 0.01; x += gw / 6) mesh(this.glass, block(0.22, 0.3, gd), white, x, A.glass - 0.17, cz);
    for (let z = A.z0; z <= A.z1 + 0.01; z += gd / 10) mesh(this.glass, block(gw, 0.3, 0.22), white, cx, A.glass - 0.171, z);
    root.add(this.glass);
    this.shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.42).scale(1, 0.18, 1), std('#c4ecf6', { transparent: true, opacity: 0.75, roughness: 0.05, metalness: 0.3, emissive: '#7fc8dc', emissiveIntensity: 0.25 }), SHARDS);
    this.shards.frustumCulled = false;
    this.shards.visible = false;
    root.add(this.shards);
    for (let i = 0; i < SHARDS; i++) this.shard.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1 });

    // --- The atrium: a ring let into its floor, trees in pots, lit edges to its balconies, banners down its walls ---
    const brass = std('#c89a4a', { metalness: 0.8, roughness: 0.3 });
    for (const r of [2.2, 5.4]) { const m = mesh(root, new THREE.RingGeometry(r, r + 0.18, 64).rotateX(-Math.PI / 2), brass, 0, A.floor + 0.015, -186); m.castShadow = false; }
    const pot = std('#e4ded0'), leaf = std('#4f9a4a', { roughness: 0.9 }), trunk = std('#6a4a30');
    for (const [x, z] of [[-10, -169.6], [10, -169.6], [10, -205], [-10, -205]]) {
      mesh(root, new THREE.CylinderGeometry(0.7, 0.5, 0.9, 16), pot, x, A.floor + 0.45, z);
      mesh(root, new THREE.CylinderGeometry(0.07, 0.1, 2, 6), trunk, x, A.floor + 1.8, z);
      for (const [dx, dy, dz, s] of [[0, 3.2, 0, 0.9], [0.4, 2.7, 0.3, 0.65], [-0.45, 2.8, -0.2, 0.7]]) mesh(root, new THREE.IcosahedronGeometry(s, 1), leaf, x + dx, A.floor + dy, z + dz);
    }
    const strip = new THREE.MeshBasicMaterial({ color: '#fff2c4' });
    for (const [x0, x1, z0, z1, y] of [[5.45, 5.5, -204, -174, A.low], [-5, -4.95, -196, -176, A.high], [-5, 3, -172.55, -172.5, A.low]]) mesh(root, block(Math.max(0.06, x1 - x0), 0.1, Math.max(0.06, z1 - z0)), strip, (x0 + x1) / 2, y - 0.25, (z0 + z1) / 2);
    const banner = (a: string, b: string, word: string) => canvas(128, 512, (g) => {
      g.fillStyle = a;
      g.fillRect(0, 0, 128, 512);
      g.fillStyle = b;
      g.fillRect(10, 10, 108, 6);
      g.fillRect(10, 496, 108, 6);
      g.translate(64, 256);
      g.rotate(Math.PI / 2);
      g.font = '900 78px "Arial Black", Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(word, 0, 4, 450);
    });
    const cloth = [banner('#1d4a8a', '#fff2c4', 'MERIDIAN'), banner('#d8543a', '#fff2c4', 'OPEN SKY')];
    for (const [x, y, z, r, k] of [[A.x1 - 0.06, 1.5, -178, -1, 0], [A.x1 - 0.06, 1.5, -196, -1, 1], [A.x0 + 0.06, 5.8, -178, 1, 1], [A.x0 + 0.06, 5.8, -196, 1, 0]]) {
      const m = mesh(root, new THREE.PlaneGeometry(2.6, 9), std('#ffffff', { map: cloth[k], roughness: 0.9 }), x, y, z);
      m.rotation.y = (r * Math.PI) / 2;
    }

    // --- The gantry, and the load on its hook ---
    const crane = std('#f0a818', { metalness: 0.4, roughness: 0.45 });
    const top = 47, z0 = -249.5, z1 = -289.5;
    for (const z of [z0, z1]) {
      for (const x of [-8, 8]) { const l = lattice(top - STREET_Y, 1.3, crane); l.rotation.x = Math.PI / 2; l.position.set(x, (top + STREET_Y) / 2, z); root.add(l); }
      const l = lattice(17.3, 1.1, crane);
      l.rotation.y = Math.PI / 2;
      l.position.set(0, top, z);
      root.add(l);
    }
    const rail = lattice(z0 - z1 + 6, 1.5, crane);
    rail.position.set(0, top - 1.4, (z0 + z1) / 2);
    root.add(rail);
    this.trolley = new THREE.Group();
    mesh(this.trolley, block(2.4, 0.7, 2.4), dark);
    for (const x of [-0.8, 0.8]) for (const z of [-0.8, 0.8]) mesh(this.trolley, new THREE.CylinderGeometry(0.25, 0.25, 0.2, 14).rotateZ(Math.PI / 2), steel, x, 0.45, z);
    root.add(this.trolley);
    const L = LOAD.half;
    const hazard = canvas(128, 32, (g) => {
      g.fillStyle = '#f2c230';
      g.fillRect(0, 0, 128, 32);
      g.fillStyle = '#17171b';
      for (let x = -32; x < 128; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 32); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); }
    });
    hazard.wrapS = THREE.RepeatWrapping;
    hazard.repeat.x = 2;
    mesh(this.load, block(L * 2, 0.16, L * 2), std('#a07a4c', { roughness: 0.9 }), 0, -0.08, 0);
    mesh(this.load, block(L * 2 + 0.06, 0.4, L * 2 + 0.06), std('#ffffff', { map: hazard }), 0, -0.4, 0);
    for (const x of [-1, 1]) mesh(this.load, block(0.3, 0.35, L * 2 + 0.8), steel, x * 1.5, -0.75, 0);
    root.add(this.load);
    for (let i = 0; i < 4; i++) { const m = mesh(root, new THREE.CylinderGeometry(0.035, 0.035, 1, 6).translate(0, 0.5, 0), dark); m.castShadow = false; this.cables.push(m); }

    // --- The beam ---
    const red = std('#b8402c', { metalness: 0.4, roughness: 0.5 }), len = BEAM.near - BEAM.far;
    mesh(this.beam, block(1.8, 0.14, len), red, 0, 0, 0);
    mesh(this.beam, block(1.8, 0.14, len), red, 0, -0.6, 0);
    mesh(this.beam, block(0.2, 0.6, len), red, 0, -0.3, 0);
    for (let z = -len / 2 + 1; z < len / 2; z += 2) for (const x of [-0.45, 0.45]) mesh(this.beam, block(0.7, 0.5, 0.08), red, x, -0.3, z);
    this.beamEnd = new THREE.MeshBasicMaterial({ color: LIME });
    this.beamHit = new THREE.MeshBasicMaterial({ color: RED });
    mesh(this.beam, new THREE.RingGeometry(0.62, 0.8, 36).rotateX(-Math.PI / 2), this.beamEnd, 0, 0.09, len / 2 - 0.9);
    for (const a of [0.78, -0.78]) mesh(this.beam, block(0.22, 0.03, 1.6), this.beamHit, 0, 0.09, -len / 2 + 0.9).rotation.y = a;
    root.add(this.beam);
    const wedge = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 1.9, 3).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), dark);
    wedge.position.set(0, BEAM.y + 0.5, BEAM.pivot);
    wedge.castShadow = true;
    root.add(wedge);

    // What holds the top deck up: a few big columns, cross-braced
    for (const x of [-7.5, 7.5]) for (const z of [-323, -337.5, -352]) mesh(root, block(0.7, BEAM.y - 0.8 - STREET_Y, 0.7), red, x, (BEAM.y - 0.8 + STREET_Y) / 2, z);
    for (const y of [20, 8, -4, -16]) {
      for (const z of [-323, -337.5, -352]) mesh(root, block(15, 0.5, 0.4), red, 0, y, z);
      for (const x of [-7.5, 7.5]) mesh(root, block(0.4, 0.5, 29), red, x, y, -337.5);
    }

    // --- The old tank, up on its legs ---
    const wood = std('#7c5638', { roughness: 0.95 });
    mesh(root, new THREE.CylinderGeometry(2.05, 2.15, 3.4, 20), wood, TANK.x, TANK.y - 2.1, TANK.z);
    for (const y of [-0.9, -2.1, -3.3]) mesh(root, new THREE.TorusGeometry(2.13, 0.05, 6, 28).rotateX(Math.PI / 2), dark, TANK.x, TANK.y + y, TANK.z);
    mesh(root, block(TANK.half * 2, 0.3, TANK.half * 2), std('#93704c', { roughness: 0.9 }), TANK.x, TANK.y - 0.15, TANK.z);
    for (const x of [-1.5, 1.5]) for (const z of [-1.5, 1.5]) mesh(root, block(0.22, 3.4, 0.22), dark, TANK.x + x, TANK.y - 5.4, TANK.z + z);

    // --- The avenue you go over, and the wide one under the last throw: lanes, and the traffic ---
    const road = std('#3a3d44', { roughness: 1 }), paint = new THREE.MeshBasicMaterial({ color: '#d8d4c4' });
    for (const [z, d] of [[-55, 24], [-377, 38]]) {
      mesh(root, new THREE.PlaneGeometry(400, d).rotateX(-Math.PI / 2), road, 0, STREET_Y + 0.05, z).castShadow = false;
      const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(4, 0.35).rotateX(-Math.PI / 2), paint, 120);
      for (let i = 0; i < 120; i++) { this.o.position.set((i % 40) * 10 - 200, STREET_Y + 0.08, z + (Math.floor(i / 40) - 1) * (d / 4)); this.o.rotation.set(0, 0, 0); this.o.scale.setScalar(1); this.o.updateMatrix(); dash.setMatrixAt(i, this.o.matrix); }
      dash.frustumCulled = false;
      root.add(dash);
    }
    this.cars = new THREE.InstancedMesh(block(4.4, 1.5, 2), std('#ffffff', { roughness: 0.35, metalness: 0.3 }), CARS);
    const paints = ['#f2c230', '#f2c230', '#d84a3a', '#3a6ad8', '#e8e8ea', '#2a2e36', '#4aa86a'];
    for (let i = 0; i < CARS; i++) {
      const wide = i % 2, lane = Math.floor(i / 2) % 4, way = lane < 2 ? 1 : -1, d = wide ? 38 : 24;
      this.carAt.push({ x: ((i * 37) % 320) - 160, z: (wide ? -377 : -55) + (lane - 1.5) * (d / 4), v: way * (9 + (i % 5) * 1.5) });
      this.cars.setColorAt(i, new THREE.Color(paints[i % paints.length]));
    }
    this.cars.frustumCulled = false;
    root.add(this.cars);
  }

  /** VERTEX came down hard here: cracks. */
  crack(at: { x: number; y: number; z: number }, size = 1): void {
    const c = this.cracks[this.nextCrack++ % CRACKS];
    c.t = 14;
    c.mesh.position.set(at.x, at.y + 0.03, at.z);
    c.mesh.rotation.y = Math.random() * 6.3;
    c.mesh.scale.setScalar(size);
  }

  /** The skylight comes in, from here. */
  shatter(at: { x: number; y: number; z: number }): void {
    this.shardT = 0;
    const A = ATRIUM;
    for (const k of this.shard) {
      k.p.set(A.x0 + Math.random() * (A.x1 - A.x0), A.glass, A.z0 + Math.random() * (A.z1 - A.z0));
      const dx = k.p.x - at.x, dz = k.p.z - at.z, d = Math.hypot(dx, dz) + 0.5;
      k.v.set((dx / d) * 9 / (1 + d * 0.2), 5 / (1 + d * 0.25) - Math.random() * 3, (dz / d) * 9 / (1 + d * 0.2));
      k.w.set(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6);
      k.r.set(Math.random() * 6, Math.random() * 6, 0);
      k.s = 0.5 + Math.random() * 1.6;
    }
  }

  sync(sim: Sim, dt: number, eye: { x: number; y: number; z: number }): void {
    const s = sim.springs as SpringState, time = sim.time, o = this.o, culled = sim.culled;
    // Coils
    s.spec.coils.forEach((c, i) => {
      const m = this.coils[i], t = s.coils[i], d = Math.hypot(eye.x - c.at.x, eye.y - c.at.y, eye.z - c.at.z);
      m.root.visible = d < 170 && !(sim.boss && sim.boss.mode !== 'dormant');
      let h = 1;
      if (t < 0) h = 1 - 0.75 * (1 + t / SPRINGS.squash);
      else if (t < 1.4) h = 1 + Math.cos(t * 26) * 1.3 * Math.exp(-t * 3.6);
      m.spring.position.y = 0.1;
      m.spring.scale.y = Math.max(0.15, h);
      m.top.position.y = c.beam ? 0.12 : 0.1 + 0.62 * Math.max(0.15, h) + 0.05;
      m.lightMat.opacity = (0.3 + 0.1 * Math.sin(time * 4 + i)) * Math.min(1, Math.max(0, (d - 1.5) / 4));
      // (from near, its way through the air: running along it)
      const near = s.ride ? 0 : Math.min(1, Math.max(0, (30 - d) / 8)) * Math.min(1, d / 2.5);
      m.dots.visible = m.root.visible && near > 0.01;
      m.dotMat.opacity = 0.85 * near;
      if (m.dots.visible) {
        m.path.forEach((p, k) => {
          const run = 0.5 + 0.5 * Math.sin(k * 0.55 - time * 7);
          o.position.copy(p);
          o.rotation.set(0, 0, 0);
          o.scale.setScalar(0.07 + 0.1 * run * run);
          o.updateMatrix();
          m.dots.setMatrixAt(k, o.matrix);
        });
        m.dots.instanceMatrix.needsUpdate = true;
      }
    });
    // Its shockwaves, and the paving that jumps with them
    this.rings.forEach((r, i) => {
      const w = s.waves[i];
      if (w) r.show(w.centre, w.r, SPRINGS.wave.reach, VERTEX.waveBand, time, w.floor);
      else r.hide();
    });
    this.tiles.visible = !culled.has('r4');
    if (this.tiles.visible && (s.waves.length || !this.tilesFlat)) {
      this.tilesFlat = !s.waves.length;
      this.tileAt.forEach((t, i) => {
        let up = 0;
        for (const w of s.waves) {
          const q = Math.hypot(t.x - w.centre.x, t.z - w.centre.z) - w.r;
          if (q > -3 && q < 1) up = Math.max(up, q > 0 ? 1 - q : 1 + q / 3);
        }
        o.position.set(t.x, LONG.y - 0.085 + up * 0.3, t.z);
        o.rotation.set(up * 0.12 * (i % 2 ? 1 : -1), 0, up * 0.1 * (i % 3 ? 1 : -1));
        o.scale.setScalar(1);
        o.updateMatrix();
        this.tiles.setMatrixAt(i, o.matrix);
      });
      this.tiles.instanceMatrix.needsUpdate = true;
    }
    for (const c of this.cracks) {
      c.t = Math.max(0, c.t - dt);
      c.mesh.visible = c.t > 0;
      c.mat.opacity = Math.min(0.9, c.t / 3);
    }
    // The sign: up; leaning out, and over; down with a bounce
    const k = s.topple < 0 ? 0 : Math.min(1, s.topple / SPRINGS.topple);
    this.sign.rotation.x = -(Math.PI / 2) * k * k * k;
    this.sign.visible = !culled.has('signDown') || s.topple < SPRINGS.topple;
    this.signLit.color.set(k >= 1 ? '#6a5a3a' : Math.floor(time * 3) % 2 ? '#ffe08a' : '#ffb84a');
    // The skylight
    this.glass.visible = !culled.has('glass');
    this.shards.visible = this.shardT >= 0 && this.shardT < 9;
    if (this.shards.visible) {
      this.shardT += dt;
      this.shard.forEach((q, i) => {
        if (q.p.y > ATRIUM.floor + 0.06) {
          q.v.y -= 26 * dt;
          q.p.addScaledVector(q.v, dt);
          q.r.x += q.w.x * dt;
          q.r.y += q.w.y * dt;
          if (q.p.y <= ATRIUM.floor + 0.06) { q.p.y = ATRIUM.floor + 0.05; q.r.x = q.r.z = 0; }
        }
        o.position.copy(q.p);
        o.rotation.copy(q.r);
        o.scale.setScalar(q.s * Math.min(1, Math.max(0, 9 - this.shardT)));
        o.updateMatrix();
        this.shards.setMatrixAt(i, o.matrix);
      });
      this.shards.instanceMatrix.needsUpdate = true;
    }
    // The load, its trolley and its cables
    const m = sim.movers[0];
    if (m) {
      const b = m.boxes[0], x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2;
      this.load.position.set(x, b.max.y, z);
      this.trolley.position.set(x, 44.6, z);
      this.cables.forEach((c, i) => {
        const cx = x + (i % 2 ? 1 : -1) * (LOAD.half - 0.1), cz = z + (i < 2 ? 1 : -1) * (LOAD.half - 0.1);
        c.position.set(cx, b.max.y - 0.1, cz);
        const to = new THREE.Vector3(x + (i % 2 ? 0.6 : -0.6) - cx, 44.4 - b.max.y, z + (i < 2 ? 0.6 : -0.6) - cz);
        c.scale.set(1, to.length(), 1);
        c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.normalize());
      });
    }
    // The beam: your end down; then its
    const lean = Math.asin(BEAM.rise / (BEAM.near - BEAM.far));
    this.beam.rotation.x = lean * (1 - 2 * s.tip);
    this.beam.position.set(0, BEAM.y + 0.25 + BEAM.rise / 2, BEAM.pivot);
    const pulse = 0.65 + 0.35 * Math.sin(time * 6);
    this.beamEnd.color.set(LIME).multiplyScalar(pulse);
    this.beamHit.color.set(RED).multiplyScalar(s.beam === 'up' ? 1 : 0.6);
    // Traffic
    this.carAt.forEach((c, i) => {
      c.x += c.v * dt;
      if (c.x > 170) c.x -= 340;
      if (c.x < -170) c.x += 340;
      o.position.set(c.x, STREET_Y + 0.9, c.z);
      o.rotation.set(0, 0, 0);
      o.scale.set(1, 1, 1);
      o.updateMatrix();
      this.cars.setMatrixAt(i, o.matrix);
    });
    this.cars.instanceMatrix.needsUpdate = true;
  }
}
