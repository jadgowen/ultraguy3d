// FOG's grove, dressed: six lanterns on crooked posts round the pond, and low banks of mist drifting over
// the water.
//  - A lantern, unlit: a dark iron cage on its post. Shot, it lights: a flame, a warm light on the water,
//    and a glow you can see across the grove, through the fog (and the mist round it burns off).
//  - When FOG comes to snuff one, its flame gutters and shrinks, then goes out.
//  - The mist banks thin out in a lantern's light, and in a whiteout they close in, thick, everywhere.
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import { FOG, type FogState } from '../game/fog';
import { puffTexture } from './fog';

const BANKS = 44;
const IRON = new THREE.MeshLambertMaterial({ color: '#2a2a26' });
const WOOD = new THREE.MeshLambertMaterial({ color: '#4a3a2a' });

function glow(inner: string, outer: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.3, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

interface LanternRig {
  pos: Vec3;
  glass: THREE.MeshBasicMaterial;
  flame: THREE.Sprite;
  halo: THREE.Sprite;
  pool: THREE.Mesh;
  light: THREE.PointLight;
  /** How lit it looks (eases in and out). */
  k: number;
}

interface Bank {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  base: THREE.Vector3;
  size: number;
  speed: number;
  phase: number;
  /** How much of it's showing (eases: thins in the light, thickens in a whiteout). */
  k: number;
}

export class GroveDressing {
  private readonly lanterns: LanternRig[] = [];
  private readonly banks: Bank[] = [];
  /** How far into a whiteout it looks. */
  private white = 0;

  constructor(scene: THREE.Object3D, spots: Vec3[], surface: number) {
    const flameTex = glow('rgba(255,255,230,1)', 'rgba(255,170,60,0.8)');
    const haloTex = glow('rgba(255,210,140,0.7)', 'rgba(255,150,60,0.25)');
    const poolTex = glow('rgba(255,200,120,0.5)', 'rgba(255,160,80,0.2)');
    for (const pos of spots) {
      const g = new THREE.Group();
      g.position.set(pos.x, 0, pos.z);
      // The post, leaning a little, and an arm out over the water to hang it from
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, pos.y + 1, 6), WOOD);
      post.position.set(0, (pos.y + 1) / 2 - 0.2, 0.35);
      post.rotation.x = 0.06;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.55), WOOD);
      arm.position.set(0, pos.y + 0.65, 0.12);
      const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.25, 4), IRON);
      hook.position.set(0, pos.y + 0.5, -0.1);
      g.add(post, arm, hook);
      // The lantern: an iron cage, its glass, a cap
      const lamp = new THREE.Group();
      lamp.position.set(0, pos.y, -0.1);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), IRON);
        bar.position.set(x * 0.2, 0, z * 0.2);
        lamp.add(bar);
      }
      const glass = new THREE.MeshBasicMaterial({ color: '#3a3a30', transparent: true, opacity: 0.6 });
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.5, 0.36), glass);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 4), IRON);
      cap.position.y = 0.42;
      cap.rotation.y = Math.PI / 4;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.46), IRON);
      base.position.y = -0.3;
      lamp.add(pane, cap, base);
      g.add(lamp);
      scene.add(g);
      // Its flame, its glow (seen from across the grove, through the fog), and the light it throws
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      flame.position.set(pos.x, pos.y, pos.z - 0.1);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
      halo.position.copy(flame.position);
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(FOG.lantern.light * 2, FOG.lantern.light * 2),
        new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }),
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(pos.x, surface + 0.05, pos.z);
      const light = new THREE.PointLight('#ffb060', 0, FOG.lantern.light * 1.6, 1.4);
      light.position.set(pos.x, pos.y + 0.2, pos.z);
      scene.add(flame, halo, pool, light);
      this.lanterns.push({ pos, glass, flame, halo, pool, light, k: 0 });
    }
    // The mist banks: low over the water, between the lanterns
    const box = new THREE.Box3();
    for (const p of spots) box.expandByPoint(new THREE.Vector3(p.x, 0, p.z));
    box.expandByScalar(1);
    const tex = puffTexture();
    for (let i = 0; i < BANKS; i++) {
      const r = (n: number) => (Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1;
      const u = Math.abs(r(1)), v = Math.abs(r(2));
      const mat = new THREE.SpriteMaterial({ map: tex, color: '#e4ece6', transparent: true, depthWrite: false, opacity: 0 });
      const sprite = new THREE.Sprite(mat);
      const base = new THREE.Vector3(box.min.x + u * (box.max.x - box.min.x), surface + 0.4 + Math.abs(r(3)) * 1.2, box.min.z + v * (box.max.z - box.min.z));
      const size = 3.5 + Math.abs(r(4)) * 3;
      sprite.position.copy(base);
      sprite.scale.set(size * 1.6, size * 0.7, 1);
      scene.add(sprite);
      this.banks.push({ sprite, mat, base, size, speed: 0.1 + Math.abs(r(5)) * 0.15, phase: i * 2.1, k: 0 });
    }
  }

  /** `f`: FOG, if it's here and alive (the lanterns go by it; with no fight on, they stay as they are). */
  sync(f: FogState | null, time: number, dt: number): void {
    const ease = Math.min(1, dt * 6);
    const lits: Vec3[] = [];
    // In a whiteout even the lanterns' glow is lost in it (only Pip's light shows)
    const white = f && (f.white > 0 || f.breathing > 0) ? 1 : 0;
    this.white += (white - this.white) * Math.min(1, dt * 2);
    const seen = 1 - this.white * 0.9;
    this.lanterns.forEach((l, i) => {
      const s = f?.lanterns[i];
      const on = !!s?.lit;
      if (on) lits.push(l.pos);
      l.k += ((on ? 1 : 0) - l.k) * ease;
      // Guttering while FOG snuffs it: smaller, flickering hard
      const gutter = s && s.snuff > 0 ? s.snuff / FOG.lantern.snuff : 1;
      const flicker = 0.9 + Math.sin(time * 23 + i * 3) * 0.05 + Math.sin(time * 37 + i) * 0.05 + (gutter < 1 ? Math.sin(time * 60 + i) * 0.3 * (1 - gutter) : 0);
      const k = l.k * (0.25 + gutter * 0.75) * flicker;
      l.flame.visible = l.halo.visible = l.pool.visible = l.k > 0.02;
      l.flame.scale.set(0.3 * k + 0.02, 0.42 * k + 0.02, 1);
      l.halo.scale.setScalar(2.6 * k);
      (l.halo.material as THREE.SpriteMaterial).opacity = 0.8 * k * seen;
      (l.pool.material as THREE.MeshBasicMaterial).opacity = 0.55 * k * seen;
      l.light.intensity = 7 * k;
      l.glass.color.set(l.k > 0.5 ? '#ffd890' : '#3a3a30');
    });
    // The mist: thin in a lantern's light, thick in a whiteout
    for (const b of this.banks) {
      const x = b.base.x + Math.sin(time * b.speed + b.phase) * 2.5;
      const z = b.base.z + Math.cos(time * b.speed * 0.7 + b.phase) * 1.5;
      b.sprite.position.set(x, b.base.y + Math.sin(time * 0.3 + b.phase) * 0.2, z);
      const lit = lits.some((p) => Math.hypot(p.x - x, p.z - z) < FOG.lantern.light);
      const want = white ? 0.85 : lit ? 0.05 : 0.38;
      b.k += (want - b.k) * Math.min(1, dt * (white ? 1.5 : 2.5));
      b.mat.opacity = b.k;
      b.mat.rotation = Math.sin(time * 0.1 + b.phase) * 0.3;
      const grow = 1 + white * 0.5;
      b.sprite.scale.set(b.size * 1.6 * grow, b.size * 0.7 * grow, 1);
    }
  }
}
