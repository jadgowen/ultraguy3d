// CULL's arena, drawn (src/game/cullArena.ts). Its tiles are level blocks, drawn by world.ts like any other;
// this moves those meshes with them, gives each a keel underneath (a dark spike with a light at its tip: a
// platform adrift), flickers them red before they go, dissolves them when they're culled (or tumbles them
// into the dark, the ones that drop for good), and raises them when they come back. Plus the void itself,
// once the walls are gone: a grid far below, a great ring of light round everything, pillars of light in the
// distance, all turning slowly. CULL's zaps: an amber selection box drawn round a tile, filling in from the
// middle, its corners ticking in; then a column of light up off it.
import * as THREE from 'three';
import type { Block } from '../game/level';
import { FIELD_MIDDLE, VOID, type VoidState, type VoidTile } from '../game/cullArena';

const RED = new THREE.Color('#ff2a3a');
const AMBER = '#ffb020';

interface TileView {
  tile: VoidTile;
  mesh: THREE.Mesh;
  warn: THREE.Mesh;
  tip: THREE.Mesh;
  zap: THREE.Group;
  zapFill: THREE.Mesh;
  zapBeam: THREE.Mesh;
  /** What it was last frame (solid?), and seconds into its fall or dissolve (-1: neither). */
  was: boolean;
  going: number;
  fall: THREE.Vector3;
  spin: THREE.Vector3;
}

export class VoidMeshes {
  private readonly views: TileView[] = [];
  private readonly warnMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly keelMat = new THREE.MeshStandardMaterial({ color: '#2a2a34', roughness: 0.5, metalness: 0.6, flatShading: true });
  private readonly tipMat = new THREE.MeshBasicMaterial({ color: '#d8dcff' });
  private readonly zapLineMat = new THREE.LineBasicMaterial({ color: AMBER, transparent: true, opacity: 1 });
  private readonly zapFillMat = new THREE.MeshBasicMaterial({ color: AMBER, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly zapBeamMat = new THREE.MeshBasicMaterial({ color: '#ffe0a0', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly void = new THREE.Group();
  private readonly voidMats: { m: THREE.Material & { opacity: number }; base: number }[] = [];
  private readonly ring: THREE.Group;
  private shown = 0;

  constructor(root: THREE.Object3D, private readonly arena: VoidState) {
    const byBlock = new Map<Block, VoidTile>(arena.tiles.map((t) => [t.block, t]));
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      const t = m.isMesh ? byBlock.get(m.userData.block as Block) : undefined;
      if (!t) return;
      // Built at the hall's size: scaled as the tile shrinks
      const keel = new THREE.Mesh(new THREE.ConeGeometry(VOID.pitch * 0.42, 2.4, 4, 1), this.keelMat);
      keel.rotation.set(Math.PI, Math.PI / 4, 0);
      keel.position.y = -0.5 - 1.2;
      keel.scale.set(1, 1, 1);
      keel.visible = false;
      const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), this.tipMat);
      tip.position.y = -0.5 - 2.5;
      tip.visible = false;
      const warn = new THREE.Mesh(new THREE.BoxGeometry(VOID.pitch + 0.12, 1.12, VOID.pitch + 0.12), this.warnMat);
      warn.visible = false;
      // The zap: a selection box on top, its fill, the column of light
      const zap = new THREE.Group();
      const top = 0.5 + 0.04;
      const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(VOID.pitch - 0.1, 0.02, VOID.pitch - 0.1)), this.zapLineMat);
      frame.position.y = top;
      const zapFill = new THREE.Mesh(new THREE.PlaneGeometry(VOID.pitch - 0.2, VOID.pitch - 0.2), this.zapFillMat);
      zapFill.rotation.x = -Math.PI / 2;
      zapFill.position.y = top + 0.01;
      const zapBeam = new THREE.Mesh(new THREE.BoxGeometry(VOID.pitch * 0.9, 7, VOID.pitch * 0.9), this.zapBeamMat);
      zapBeam.position.y = top + 3.5;
      zap.add(frame, zapFill, zapBeam);
      zap.visible = false;
      m.add(keel, tip, warn, zap);
      m.userData.keel = keel;
      this.views.push({ tile: t, mesh: m, warn, tip, zap, zapFill, zapBeam, was: true, going: -1, fall: new THREE.Vector3(), spin: new THREE.Vector3() });
    });

    // The void: a grid far below, a great ring of light round it all, pillars in the distance
    const fade = <T extends THREE.Material & { opacity: number }>(m: T): T => {
      m.transparent = true;
      this.voidMats.push({ m, base: m.opacity });
      m.opacity = 0;
      return m;
    };
    const grid = new THREE.GridHelper(600, 120, '#6a6a90', '#2a2a40');
    fade(grid.material as THREE.LineBasicMaterial).opacity = 0;
    this.voidMats[this.voidMats.length - 1].base = 0.5;
    grid.position.set(FIELD_MIDDLE.x, VOID.top - 34, FIELD_MIDDLE.z);
    this.void.add(grid);
    this.ring = new THREE.Group();
    const ringMat = fade(new THREE.MeshBasicMaterial({ color: '#e8ecff', opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    const big = new THREE.Mesh(new THREE.TorusGeometry(70, 0.25, 6, 160), ringMat);
    big.rotation.x = Math.PI / 2;
    this.ring.add(big);
    const big2 = new THREE.Mesh(new THREE.TorusGeometry(92, 0.18, 6, 160), ringMat);
    big2.rotation.set(Math.PI / 2 + 0.25, 0.1, 0);
    this.ring.add(big2);
    // Tick marks round the near ring, like a lens's focus scale
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.3, i % 6 ? 1.5 : 4, 0.3), ringMat);
      tick.position.set(Math.cos(a) * 70, 0, Math.sin(a) * 70);
      this.ring.add(tick);
    }
    this.ring.position.set(FIELD_MIDDLE.x, VOID.top - 6, FIELD_MIDDLE.z);
    this.void.add(this.ring);
    const pillarMat = fade(new THREE.MeshBasicMaterial({ color: '#c8ccff', opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2;
      const r = 110 + (i % 3) * 25;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 260, 1.2), pillarMat);
      pillar.position.set(FIELD_MIDDLE.x + Math.cos(a) * r, VOID.top, FIELD_MIDDLE.z + Math.sin(a) * r);
      this.void.add(pillar);
    }
    this.void.visible = false;
    root.add(this.void);
  }

  /** `walls`: how far the walls have gone (0..1: the void shows through as they go). */
  sync(time: number, dt: number, walls: number): void {
    const v = this.arena;
    // The void fades in as the walls go
    this.shown = Math.min(1, Math.max(this.shown - dt, v.broken ? 1 : walls));
    this.void.visible = this.shown > 0.01;
    for (const f of this.voidMats) f.m.opacity = f.base * this.shown;
    this.ring.rotation.y = time * 0.02;
    const apart = v.broken || walls >= 1;
    for (const w of this.views) {
      const t = w.tile;
      const m = w.mesh;
      const b = t.block;
      const solid = t.state !== 'gone';
      const cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2, cz = (b.min.z + b.max.z) / 2;
      const s = t.size / VOID.pitch;
      (m.userData.keel as THREE.Mesh).visible = w.tip.visible = apart || t.size < VOID.pitch - 0.01;
      // Culled just now: tumble away (dropped for good), or dissolve
      if (w.was && !solid) {
        w.going = 0;
        const out = t.dropped || t.ringed;
        w.fall.set((Math.random() - 0.5) * 2, out ? -2 : 0, (Math.random() - 0.5) * 2);
        w.spin.set((Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2);
      }
      w.was = solid;
      if (!solid) {
        if (w.going < 0) {
          m.visible = false;
          continue;
        }
        w.going += dt;
        const out = t.dropped || t.ringed;
        const life = out ? 2.2 : 0.4;
        if (w.going >= life) {
          w.going = -1;
          m.visible = false;
          continue;
        }
        m.visible = true;
        if (out) {
          // Falling, turning over, into the dark
          w.fall.y -= dt * 14;
          m.position.x += w.fall.x * dt;
          m.position.y += w.fall.y * dt;
          m.position.z += w.fall.z * dt;
          m.rotation.x += w.spin.x * dt;
          m.rotation.z += w.spin.z * dt;
        } else {
          // Dissolving: flat, flickering, gone
          const k = 1 - w.going / life;
          m.visible = Math.random() < 0.3 + k * 0.7;
          m.scale.set(s * (1 + (1 - k) * 0.2), k, s * (1 + (1 - k) * 0.2));
        }
        w.warn.visible = false;
        w.zap.visible = false;
        continue;
      }
      w.going = -1;
      m.visible = true;
      m.rotation.set(0, 0, 0);
      m.position.set(cx, cy, cz);
      m.scale.set(s, 1, s);
      // Coming back: rising up out of the dark, growing
      if (t.state === 'back') {
        const k = Math.min(1, t.t / VOID.backTime);
        const e = 1 - (1 - k) * (1 - k);
        m.position.y = cy - (1 - e) * 4;
        m.scale.set(s * (0.3 + 0.7 * e), 1, s * (0.3 + 0.7 * e));
      }
      // About to go: flickering red, faster as it gets close
      if (t.state === 'warn') {
        w.warn.visible = true;
        const rate = 6 + t.t * 14;
        this.warnMat.opacity = 0.55;
        w.warn.visible = Math.sin(time * rate) > -0.2;
        m.position.x += (Math.random() - 0.5) * 0.06 * t.t;
        m.position.z += (Math.random() - 0.5) * 0.06 * t.t;
      } else w.warn.visible = false;
      // Selected to be zapped: the box fills in, ticking faster; then the burn
      w.zap.visible = t.zap >= 0;
      if (t.zap >= 0) {
        const k = Math.min(1, t.zap / VOID.zap.warn);
        const burning = t.zap >= VOID.zap.warn;
        w.zapFill.scale.setScalar(burning ? 1 : 0.05 + k * 0.95);
        this.zapFillMat.opacity = burning ? 0.8 : 0.25 + 0.2 * Math.sin(time * (8 + k * 20));
        this.zapLineMat.opacity = Math.sin(time * (10 + k * 30)) > -0.3 ? 1 : 0.3;
        w.zapBeam.visible = burning;
        if (burning) {
          const b2 = (t.zap - VOID.zap.warn) / VOID.zap.burn;
          w.zapBeam.scale.set(1 - b2 * 0.6, 0.3 + Math.min(1, b2 * 4) * 0.7, 1 - b2 * 0.6);
          this.zapBeamMat.opacity = 0.8 * (1 - b2);
        }
      }
      w.tip.scale.setScalar(1 + Math.sin(time * 3 + t.bob) * 0.25);
    }
  }
}
