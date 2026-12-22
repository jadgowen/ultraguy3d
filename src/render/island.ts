// CLIP's island at the edge of the world, dressed (Mission 7):
//  - Below, nothing: a grid far down, drifting. Beyond the island (and past the last of the scraps CLIP runs out
//    on), the edge of the world itself: a wall of glitching grid, its bands slipping sideways now and then.
//  - Bits of the world that didn't make it drift round the island, slowly turning: cubes in magenta and
//    black squares (a texture that's missing).
import * as THREE from 'three';
import { RUN } from '../game/clip';
import type { Vec3 } from '../game/collision';
import { beat, flick, noise } from './calm';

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

/** Bright in the middle, fading to nothing by the sides and the top: no edge to the edge of the world. */
function fadeTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!, d = g.createRadialGradient(64, 64, 20, 64, 64, 63);
  d.addColorStop(0, '#fff');
  d.addColorStop(1, '#000');
  g.fillStyle = d;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const DEBRIS = 60;
const BANDS = 6;

export class IslandDressing {
  private readonly floorTex: THREE.CanvasTexture;
  private readonly wallTex: THREE.CanvasTexture;
  private readonly wallMat: THREE.MeshBasicMaterial;
  private readonly bands: { m: THREE.Mesh; x: number; t: number }[] = [];
  private readonly debris: THREE.InstancedMesh;
  private readonly spin: { r: number; a: number; y: number; s: number; w: number; size: number; rx: number; ry: number }[] = [];
  private readonly mid: Vec3;
  private readonly dummy = new THREE.Object3D();

  constructor(scene: THREE.Object3D, mid: Vec3) {
    const floorY = mid.y;
    this.mid = { ...mid };
    // Nothing, far below: a grid, drifting
    this.floorTex = gridTex('rgba(64,255,208,0.55)', 64, 60);
    const below = new THREE.Mesh(
      new THREE.PlaneGeometry(460, 460),
      new THREE.MeshBasicMaterial({ map: this.floorTex, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    below.rotation.x = -Math.PI / 2;
    below.position.set(this.mid.x, floorY - 45, this.mid.z - 40);
    scene.add(below);
    // The edge of the world, past the island
    const edgeZ = mid.z + RUN[RUN.length - 1].z1 - 9;
    this.wallTex = gridTex('rgba(64,255,208,0.9)', 64, 1);
    this.wallTex.repeat.set(84, 44);
    const fade = fadeTex();
    this.wallMat = new THREE.MeshBasicMaterial({ map: this.wallTex, alphaMap: fade, transparent: true, opacity: 0.4, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(420, 220), this.wallMat);
    wall.position.set(this.mid.x, floorY - 10, edgeZ);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(420, 220), new THREE.MeshBasicMaterial({ color: '#05030c', alphaMap: fade, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    dark.position.set(this.mid.x, floorY - 10, edgeZ - 0.3);
    dark.renderOrder = -2;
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
        r: 26 + Math.random() * 40, // (out past the island)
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

  sync(time: number, dt: number): void {
    // Nothing drifting below; the edge glitching
    this.floorTex.offset.set((time * 0.02) % 1, (time * 0.05) % 1);
    this.wallTex.offset.set((time * 0.1) % 1, beat(time, 12) % 9 === 0 ? noise() : this.wallTex.offset.y);
    this.wallMat.opacity = 0.35 + Math.sin(time * 7) * 0.05 + (flick(0.03) ? 0.25 : 0);
    for (const b of this.bands) {
      b.t -= dt;
      if (b.t <= 0) {
        b.t = 0.5 + Math.random() * 2.5;
        b.x = (Math.random() - 0.5) * 6;
      }
      b.m.position.x += (this.mid.x + b.x - b.m.position.x) * Math.min(1, dt * 30);
      (b.m.material as THREE.MeshBasicMaterial).opacity = 0.35 + (flick(0.05) ? 0.5 : 0);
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
