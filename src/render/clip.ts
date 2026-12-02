// CLIP, drawn: a figure made of slices that don't quite line up, in mint and magenta, hovering. When it
// flickers out it's a faint, jumping ghost; stalled after a streak it shakes itself apart; beaten, its slices
// drift off in every direction. Also the edge of the world (Mission 7): a wall of glitching grid where the
// collapse has got to, and CLIP showing up for a moment when it leaves a wall across your way.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { CLIP } from '../game/clip';
import type { CollapseState } from '../game/collapse';
import type { Vec3 } from '../game/collision';

const MINT = '#40ffd0';
const MAGENTA = '#ff40c0';
/** Its slices, bottom to top: [height, width, depth]. It tapers to nothing at the bottom: it hovers. */
const SLICES: [number, number, number][] = [
  [0.35, 0.18, 0.18],
  [0.7, 0.4, 0.3],
  [1.05, 0.6, 0.4],
  [1.4, 0.8, 0.45],
  [1.75, 0.7, 0.42],
  [2.15, 0.5, 0.5], // its head
];

export class ClipMesh {
  private readonly root = new THREE.Group();
  private readonly slices: THREE.Group[] = [];
  private readonly mats: THREE.MeshBasicMaterial[] = [];
  private readonly light = new THREE.PointLight(MINT, 6, 9);
  /** Showing up during the run (by a wall it left): where, and since when. */
  private cameoAt: Vec3 | null = null;
  private cameoT = 0;

  constructor(scene: THREE.Object3D) {
    const core = new THREE.MeshBasicMaterial({ color: MINT, transparent: true });
    const echoA = new THREE.MeshBasicMaterial({ color: MAGENTA, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const echoB = new THREE.MeshBasicMaterial({ color: '#40a0ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const eyes = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true });
    this.mats.push(core, echoA, echoB, eyes);
    SLICES.forEach(([y, w, d], i) => {
      const g = new THREE.Group();
      g.position.y = y;
      const geo = new THREE.BoxGeometry(w, 0.3, d);
      const a = new THREE.Mesh(geo, core);
      const b = new THREE.Mesh(geo, echoA);
      const c = new THREE.Mesh(geo, echoB);
      b.position.x = 0.06;
      c.position.x = -0.06;
      g.add(a, b, c);
      if (i === SLICES.length - 1) {
        for (const x of [-0.12, 0.12]) {
          const eye = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.02), eyes);
          eye.position.set(x, 0.03, -0.26);
          g.add(eye);
        }
      }
      this.slices.push(g);
      this.root.add(g);
    });
    this.root.add(this.light);
    this.root.visible = false;
    scene.add(this.root);
  }

  /** CLIP comes through here for a moment (it's left a wall across your way). */
  cameo(at: Vec3, time: number): void {
    this.cameoAt = { ...at };
    this.cameoT = time;
  }

  sync(b: Boss | null, time: number, look: Vec3): void {
    const fighting = !!b?.clip && b.mode !== 'dormant' && b.mode !== 'dead';
    const since = time - this.cameoT;
    const cameo = !fighting && this.cameoAt && since < 1.8;
    this.root.visible = fighting || !!cameo;
    if (!this.root.visible) return;
    const rnd = (k: number) => (Math.random() - 0.5) * 2 * k;
    let pos: Vec3, yaw: number, alpha: number, jitter: number, spread = 0;
    if (cameo) {
      pos = this.cameoAt!;
      yaw = Math.atan2(-(look.x - pos.x), -(look.z - pos.z));
      alpha = Math.min(1, since / 0.2, (1.8 - since) / 0.4);
      jitter = 0.08 + (since > 1.3 ? 0.3 : 0);
    } else {
      const boss = b!;
      pos = boss.pos;
      yaw = boss.yaw;
      alpha = boss.fade;
      jitter = 0.04;
      if (boss.mode === 'phase') {
        jitter = 0.3;
        alpha = Math.random() < 0.25 ? 0 : 0.3; // a ghost that won't hold still
      }
      if (boss.mode === 'dazed') jitter = 0.35;
      if (boss.mode === 'burst' || boss.mode === 'dash') jitter = 0.04 + boss.charge * 0.12;
      if (boss.mode === 'dying') {
        const k = Math.min(1, boss.t / CLIP.dyingTime);
        spread = k * 3;
        alpha = 1 - k;
        jitter = 0.2;
      }
      if (boss.flash > 0) alpha = 1;
    }
    const bob = Math.sin(time * 3) * 0.08;
    this.root.position.set(pos.x, pos.y + 0.2 + bob, pos.z);
    this.root.rotation.y = yaw;
    this.slices.forEach((s, i) => {
      // Slices slide about, now and then a lot
      const big = Math.random() < 0.06 ? 3 : 1;
      s.position.x = rnd(jitter * big) + Math.sin(i * 2.1) * spread;
      s.position.z = rnd(jitter * 0.5) + Math.cos(i * 1.7) * spread;
      s.position.y = SLICES[i][0] + i * spread * 0.4;
      s.children[1].position.x = 0.06 + rnd(jitter * 0.6);
      s.children[2].position.x = -0.06 + rnd(jitter * 0.6);
    });
    this.mats[0].opacity = alpha;
    this.mats[1].opacity = alpha * 0.7;
    this.mats[2].opacity = alpha * 0.5;
    this.mats[3].opacity = alpha;
    this.light.intensity = 6 * alpha + (b?.charge ?? 0) * 8;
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
