// The credits: the backface being finished. The camera drifts back along Mission 9, from where you came in
// to the middle of everything, and ahead of it, one at a time, every grey block takes on a real surface
// (bricks, tiles, stripes), its drawn edges go, and the sky behind turns to day. By the time the credits
// end it's a real place, with UltraGuy standing in the middle of it.
import * as THREE from 'three';
import type { Block } from '../game/level';
import { DEFAULT_THEME, type Theme } from '../game/level';
import type { Vec3 } from '../game/collision';
import { materials, skyDome } from './world';

/** A warm morning over the finished world. */
const MORNING: Theme = { ...DEFAULT_THEME, skyTop: '#3a7fe0', skyHorizon: '#ffd8a8', fog: '#f0d8c0' };

interface Piece {
  mesh: THREE.Mesh;
  block: Block;
  /** The camera's way along (0..1) at which it's finished. */
  at: number;
  done: boolean;
  /** Seconds since it was finished (for its little pop). */
  age: number;
}

export class Finishing {
  private readonly pieces: Piece[] = [];
  private readonly mats = materials(DEFAULT_THEME);
  private readonly sky: THREE.Mesh;
  private readonly skyMat: THREE.MeshBasicMaterial;
  private readonly fogFrom: THREE.Color;
  private readonly fogTo = new THREE.Color(MORNING.fog);
  private readonly light = new THREE.HemisphereLight('#fff0d8', '#6a5a48', 0);
  private t = 0;
  /** The stars (src/render/cosmos.ts), going out as it gets light. */
  private stars: THREE.ShaderMaterial | null = null;
  /** The camera's own field of view, to zoom from (and for main to put back). */
  private baseFov = 0;
  private readonly to: Vec3;
  /** The backface's own materials, swapped out (freed with the rest at the end). */
  private readonly old = new Set<THREE.Material>();

  /**
   * `root`: the stage (its block meshes carry userData.block). `from`: where the camera starts; it drifts
   * (looking along the way, a little down) to above and behind `focus` (UltraGuy), then turns slowly round
   * him. `duration`: seconds to get there.
   */
  constructor(
    root: THREE.Object3D,
    private readonly scene: THREE.Scene,
    private readonly from: Vec3,
    private readonly focus: Vec3,
    private readonly duration = 40,
  ) {
    this.to = { x: focus.x, y: focus.y + 12, z: focus.z + 11 }; // over the arena's walls
    const to = this.to;
    const span = Math.max(1, from.z - to.z);
    this.stars = ((root.getObjectByName('stars') as THREE.Mesh | undefined)?.material as THREE.ShaderMaterial | undefined) ?? null;
    root.traverse((o) => {
      const block = o.userData.block as Block | undefined;
      if (!block || block.glitch || !(o as THREE.Mesh).isMesh) return;
      const z = (block.min.z + block.max.z) / 2;
      // Finished a little ahead of the camera, so you see it happen; a little out of order, as if by hand
      const at = Math.max(0, Math.min(1, (from.z - z) / span - 0.22 + Math.random() * 0.06));
      this.pieces.push({ mesh: o as THREE.Mesh, block, at, done: false, age: 0 });
    });
    // Day, coming in behind the backface's dark sky (it draws behind everything solid)
    this.sky = skyDome(MORNING);
    this.skyMat = this.sky.material as THREE.MeshBasicMaterial;
    this.skyMat.transparent = true;
    this.skyMat.opacity = 0;
    this.sky.scale.setScalar(0.95);
    root.add(this.sky, this.light);
    this.fogFrom = (scene.fog as THREE.Fog | null)?.color.clone() ?? new THREE.Color('#000000');
  }

  /** How far along (0..1), eased. */
  private get k(): number {
    const x = Math.min(1, this.t / this.duration);
    return x * x * (3 - 2 * x);
  }

  /** Moves things on; returns the middles of the blocks finished just now (for sparks). */
  update(dt: number): Vec3[] {
    this.t += dt;
    const k = this.k;
    const out: Vec3[] = [];
    for (const p of this.pieces) {
      if (!p.done && k >= p.at) {
        p.done = true;
        p.mesh.visible = true; // (what was deleted is back)
        p.mesh.scale.setScalar(1);
        p.mesh.rotation.set(0, 0, 0);
        p.mesh.position.set((p.block.min.x + p.block.max.x) / 2, (p.block.min.y + p.block.max.y) / 2, (p.block.min.z + p.block.max.z) / 2);
        this.old.add(p.mesh.material as THREE.Material);
        p.mesh.material = this.mats[p.block.grip ? 'wall' : p.block.kind];
        for (const c of p.mesh.children) if ((c as THREE.LineSegments).isLineSegments) c.visible = false;
        out.push({ x: (p.block.min.x + p.block.max.x) / 2, y: p.block.max.y, z: (p.block.min.z + p.block.max.z) / 2 });
      }
      if (p.done && p.age < 0.5) {
        p.age += dt;
        // A little pop as it's finished: in, then settled
        const s = 1 + Math.sin(Math.min(1, p.age / 0.5) * Math.PI) * 0.06;
        p.mesh.scale.setScalar(s);
      }
    }
    const day = Math.min(1, Math.max(0, (k - 0.15) / 0.7));
    this.skyMat.opacity = day;
    if (this.stars) this.stars.uniforms.k.value = 1 - day;
    this.light.intensity = day * 1.2;
    const fog = this.scene.fog as THREE.Fog | null;
    if (fog) {
      fog.color.copy(this.fogFrom).lerp(this.fogTo, day);
      fog.far = 140 + day * 120;
    }
    return out;
  }

  /** The camera: drifting along, then turning slowly above the middle of everything once it's there. */
  place(camera: THREE.PerspectiveCamera): void {
    const k = this.k;
    const a = this.from, b = this.to, f = this.focus;
    const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k;
    const after = Math.max(0, this.t - this.duration);
    if (after > 0) {
      // Round him, slowly, the finished place behind
      const turn = after * 0.08;
      camera.position.set(f.x + Math.sin(turn) * 11, b.y, f.z + Math.cos(turn) * 11);
      // In on him: it stays up over the walls and zooms instead
      if (!this.baseFov) this.baseFov = camera.fov;
      const zoom = Math.min(1, after / 6);
      camera.fov = this.baseFov + (42 - this.baseFov) * zoom * zoom * (3 - 2 * zoom);
      camera.updateProjectionMatrix();
    } else camera.position.set(x + Math.sin(this.t * 0.2) * 1.5 * (1 - k), y, z);
    // Looking along the way at first, then down at him as it gets there
    const ahead = new THREE.Vector3(x, y - 6, z - 16);
    const him = new THREE.Vector3(f.x, f.y + 1.5, f.z);
    camera.lookAt(ahead.lerp(him, Math.max(0, (k - 0.6) / 0.4)));
    camera.updateMatrixWorld();
  }

  dispose(): void {
    // The meshes and the sky go with the stage; the materials it no longer holds go here
    for (const m of this.old) m.dispose();
    for (const m of Object.values(this.mats)) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
      m.dispose();
    }
  }
}
