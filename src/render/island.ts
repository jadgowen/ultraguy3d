// CLIP's island at the edge of the world, dressed (Mission 7):
//  - Each tile's edges glow faintly mint. A tile in the grid's checkerboard lights up red, flashing faster
//    as it comes due; it's gone while it's out (its edges with it), and comes back with a flash.
//  - Below, nothing: a grid far down, drifting. Beyond the island, the edge of the world itself: a wall of
//    glitching grid, its bands slipping sideways now and then.
//  - Bits of the world that didn't make it drift round the island, slowly turning: cubes in magenta and
//    black squares (a texture that's missing).
import * as THREE from 'three';
import { CLIP, type ClipState } from '../game/clip';
import type { Vec3 } from '../game/collision';
import { MAGENTA, MINT } from './clip';

function gridTex(line: string, size = 64, repeat = 1): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.fillStyle = line;
  g.fillRect(0, 0, size, 2);
  g.fillRect(0, 0, 2, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.NearestFilter;
  tex.repeat.set(repeat, repeat);
  return tex;
}

function missingTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 16;
  const g = c.getContext('2d')!;
  for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
    g.fillStyle = (x + y) % 2 ? '#0a0a0e' : '#ff30c8';
    g.fillRect(x * 8, y * 8, 8, 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

interface TileRig {
  group: string;
  edges: THREE.LineSegments;
  edgeMat: THREE.LineBasicMaterial;
  glow: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
  /** A flash as it comes back. */
  flash: number;
  wasOut: boolean;
}

const DEBRIS = 60;
const BANDS = 6;

export class IslandDressing {
  private readonly tiles: TileRig[] = [];
  private readonly floorTex: THREE.CanvasTexture;
  private readonly wallTex: THREE.CanvasTexture;
  private readonly wallMat: THREE.MeshBasicMaterial;
  private readonly bands: { m: THREE.Mesh; x: number; t: number }[] = [];
  private readonly debris: THREE.InstancedMesh;
  private readonly spin: { r: number; a: number; y: number; s: number; w: number; size: number; rx: number; ry: number }[] = [];
  private readonly mid: Vec3;
  private readonly dummy = new THREE.Object3D();

  constructor(scene: THREE.Object3D, tiles: readonly Vec3[], floorY: number) {
    const h = CLIP.tileHalf;
    const xs = tiles.map((t) => t.x), zs = tiles.map((t) => t.z);
    this.mid = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: floorY, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
    const glowGeo = new THREE.PlaneGeometry(h * 2 - 0.12, h * 2 - 0.12);
    glowGeo.rotateX(-Math.PI / 2);
    const rect = new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-h, 0, -h, h, 0, -h, h, 0, -h, h, 0, h, h, 0, h, -h, 0, h, -h, 0, h, -h, 0, -h].map((v, i) => (i % 3 === 1 ? v : v * 0.98)), 3),
    );
    tiles.forEach((t, i) => {
      const edgeMat = new THREE.LineBasicMaterial({ color: MINT, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
      const edges = new THREE.LineSegments(rect, edgeMat);
      edges.position.set(t.x, t.y + 0.03, t.z);
      const glowMat = new THREE.MeshBasicMaterial({ color: '#ff3050', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
      const glow = new THREE.Mesh(glowGeo, glowMat);
      glow.position.set(t.x, t.y + 0.04, t.z);
      scene.add(edges, glow);
      this.tiles.push({ group: `tile${i}`, edges, edgeMat, glow, glowMat, flash: 0, wasOut: false });
    });
    // Nothing, far below: a grid, drifting
    this.floorTex = gridTex('rgba(64,255,208,0.55)', 64, 60);
    const below = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 400),
      new THREE.MeshBasicMaterial({ map: this.floorTex, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    below.rotation.x = -Math.PI / 2;
    below.position.set(this.mid.x, floorY - 45, this.mid.z - 40);
    scene.add(below);
    // The edge of the world, past the island
    const edgeZ = Math.min(...zs) - h - 7;
    this.wallTex = gridTex('rgba(64,255,208,0.9)', 64, 1);
    this.wallTex.repeat.set(36, 24);
    this.wallMat = new THREE.MeshBasicMaterial({ map: this.wallTex, transparent: true, opacity: 0.4, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(180, 120), this.wallMat);
    wall.position.set(this.mid.x, floorY - 10, edgeZ);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(180, 120), new THREE.MeshBasicMaterial({ color: '#05030c', side: THREE.DoubleSide, fog: false }));
    dark.position.set(this.mid.x, floorY - 10, edgeZ - 0.3);
    scene.add(wall, dark);
    // Bands of it slipping sideways
    for (let i = 0; i < BANDS; i++) {
      const tex = gridTex(i % 2 ? 'rgba(255,64,192,0.9)' : 'rgba(64,255,208,0.9)', 64, 1);
      tex.repeat.set(36, 0.6 + Math.random());
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(180, 1 + Math.random() * 3),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
      );
      m.position.set(this.mid.x, floorY - 8 + Math.random() * 30, edgeZ + 0.1);
      scene.add(m);
      this.bands.push({ m, x: 0, t: Math.random() * 3 });
    }
    // Bits of the world drifting round
    this.debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ map: missingTex() }), DEBRIS);
    this.debris.frustumCulled = false;
    for (let i = 0; i < DEBRIS; i++) {
      this.spin.push({
        r: 30 + Math.random() * 26, // (out past the islets)
        a: Math.random() * Math.PI * 2,
        y: floorY - 18 + Math.random() * 26,
        s: (Math.random() < 0.5 ? -1 : 1) * (0.02 + Math.random() * 0.05),
        w: 0.3 + Math.random() * 0.8,
        size: 0.3 + Math.random() * 1.4,
        rx: Math.random() * 6,
        ry: Math.random() * 6,
      });
    }
    scene.add(this.debris);
  }

  sync(c: ClipState | null, time: number, dt: number): void {
    // The tiles: lit for the grid, gone while they're out, a flash coming back
    this.tiles.forEach((r, i) => {
      const t = c?.tiles[i];
      const gone = !!t && t.state === 'gone';
      const out = !!t && t.out > 0;
      r.edges.visible = !gone && !out;
      if (r.wasOut && !out && !gone) r.flash = 1;
      r.wasOut = out;
      r.flash = Math.max(0, r.flash - dt * 2.5);
      const warn = t?.warn ?? 0;
      let glow = 0;
      if (warn > 0) {
        const due = 1 - warn / CLIP.gridWarn;
        const rate = 4 + due * 14;
        glow = 0.25 + due * 0.35 + (Math.sin(time * rate * Math.PI) > 0 ? 0.25 : 0);
        r.glowMat.color.set('#ff3050');
        r.edgeMat.color.set('#ff3050');
      } else if (r.flash > 0) {
        glow = r.flash * 0.6;
        r.glowMat.color.set(MINT);
        r.edgeMat.color.set(MINT);
      } else {
        r.edgeMat.color.set(t?.state === 'shaking' ? MAGENTA : MINT);
      }
      r.glow.visible = glow > 0.01 && !gone && !out;
      r.glowMat.opacity = glow;
      r.edgeMat.opacity = warn > 0 ? 0.9 : 0.25 + Math.sin(time * 1.5 + i) * 0.08 + (t?.state === 'shaking' ? 0.4 : 0);
    });
    // Nothing drifting below; the edge glitching
    this.floorTex.offset.set((time * 0.02) % 1, (time * 0.05) % 1);
    this.wallTex.offset.set((time * 0.1) % 1, Math.floor(time * 12) % 9 === 0 ? Math.random() : this.wallTex.offset.y);
    this.wallMat.opacity = 0.35 + Math.sin(time * 7) * 0.05 + (Math.random() < 0.03 ? 0.25 : 0);
    for (const b of this.bands) {
      b.t -= dt;
      if (b.t <= 0) {
        b.t = 0.5 + Math.random() * 2.5;
        b.x = (Math.random() - 0.5) * 6;
      }
      b.m.position.x += (this.mid.x + b.x - b.m.position.x) * Math.min(1, dt * 30);
      (b.m.material as THREE.MeshBasicMaterial).opacity = 0.35 + (Math.random() < 0.05 ? 0.5 : 0);
    }
    // The bits of the world going round
    this.spin.forEach((s, i) => {
      const a = s.a + time * s.s;
      this.dummy.position.set(this.mid.x + Math.sin(a) * s.r, s.y + Math.sin(time * s.w + i) * 0.8, this.mid.z + Math.cos(a) * s.r);
      this.dummy.rotation.set(s.rx + time * s.w * 0.3, s.ry + time * s.w * 0.2, 0);
      this.dummy.scale.setScalar(s.size);
      this.dummy.updateMatrix();
      this.debris.setMatrixAt(i, this.dummy.matrix);
    });
    this.debris.instanceMatrix.needsUpdate = true;
  }
}
