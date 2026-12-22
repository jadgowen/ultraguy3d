// Shot pellets, drone meshes, and particle bursts.
import { KIN_MODELS } from './kinModels';
import { KIN_WALKS, kinOf } from '../game/kin';
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import { ENEMY_SHOT, type Enemy, WARP_IN, sizeOf } from '../game/enemies';
import { PICKUP, type Pickup } from '../game/pickups';
import { RING, type SparkRing, sparkPositions } from '../game/ring';
import { SHOT } from '../game/shots';
import type { Debris } from './debris';
import { type EnemyModel, roleRim } from './enemyModels';
import { MODELS } from './machines';
import { beat } from './calm';

function glowTexture(inner: string, mid: string, outer: string): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.3, mid);
  grad.addColorStop(1, outer);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Glowing pellets, one reusable mesh per slot. Enemy shots (`trail`) also stretch along the way they fly,
 * so you can read where they're going, and leave a short fading trail of glow behind them.
 */
export class PelletMeshes {
  private readonly pool: { g: THREE.Group; core: THREE.Mesh; trail: THREE.Sprite[] }[] = [];

  constructor(scene: THREE.Scene, slots: number, radius: number, core: string, glow: [string, string, string], haloSize: number, opts: { trail?: number; stretch?: number } = {}) {
    const coreMat = new THREE.MeshBasicMaterial({ color: core });
    const geo = new THREE.SphereGeometry(radius, 12, 8);
    const tex = glowTexture(...glow);
    const halo = new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    const n = opts.trail ?? 0;
    const trailMats = Array.from({ length: n }, (_, k) => new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 * (1 - k / n) }));
    this.stretch = opts.stretch ?? 0;
    this.trailGap = radius * 1.6;
    for (let i = 0; i < slots; i++) {
      const g = new THREE.Group();
      const s = new THREE.Sprite(halo);
      s.scale.setScalar(haloSize);
      const c = new THREE.Mesh(geo, coreMat);
      g.add(c, s);
      const trail: THREE.Sprite[] = [];
      for (let k = 0; k < n; k++) {
        const t = new THREE.Sprite(trailMats[k]);
        t.scale.setScalar(haloSize * 0.7 * (1 - k / (n + 1)));
        g.add(t);
        trail.push(t);
      }
      g.visible = false;
      scene.add(g);
      this.pool.push({ g, core: c, trail });
    }
  }

  private readonly stretch: number;
  private readonly trailGap: number;

  /** `scale` sizes each pellet (charged shots are bigger). */
  sync(shots: readonly { pos: Vec3; vel?: Vec3 }[], scale?: (s: { pos: Vec3 }) => number): void {
    this.pool.forEach(({ g, core, trail }, i) => {
      const s = shots[i];
      g.visible = !!s;
      if (!s) return;
      g.position.set(s.pos.x, s.pos.y, s.pos.z);
      g.scale.setScalar(scale ? scale(s) : 1);
      if (!s.vel || (!this.stretch && !trail.length)) return;
      tmpDir.set(s.vel.x, s.vel.y, s.vel.z);
      const speed = tmpDir.length();
      if (speed < 1e-3) return;
      tmpDir.divideScalar(speed);
      if (this.stretch) {
        core.quaternion.setFromUnitVectors(Z, tmpDir);
        core.scale.set(1, 1, 1 + this.stretch);
      }
      trail.forEach((t, k) => t.position.copy(tmpDir).multiplyScalar(-(k + 1) * this.trailGap * (0.6 + Math.min(1, speed / 15))));
    });
  }
}
const tmpDir = new THREE.Vector3();

/** Each enemy shot's colour, for where it hits. */
export const SHOT_COLOURS: Record<string, string> = {
  pellet: '#ff3c9a', orb: '#fff05a', bubble: '#78dcff', shard: '#5ae0ff', mist: '#78ffbe', arrow: '#b080ff', glitch: '#40ffd0', void: '#ff3c50', bomb: '#ffb040',
};

/** Where a shot hits a wall: a quick bright flash and a ring of its colour spreading out. */
export class ImpactFlashes {
  private readonly pool: { g: THREE.Group; flash: THREE.SpriteMaterial; ring: THREE.MeshBasicMaterial; ringMesh: THREE.Mesh; t: number }[] = [];
  private next = 0;

  constructor(scene: THREE.Scene, slots = 16) {
    const tex = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.5)', 'rgba(255,255,255,0)');
    const ringGeo = new THREE.RingGeometry(0.7, 1, 24);
    for (let i = 0; i < slots; i++) {
      const g = new THREE.Group();
      const flash = new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
      const ring = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const ringMesh = new THREE.Mesh(ringGeo, ring);
      g.add(new THREE.Sprite(flash), ringMesh);
      g.visible = false;
      scene.add(g);
      this.pool.push({ g, flash, ring, ringMesh, t: 1 });
    }
  }

  /** `dir`: which way the shot was going (the ring lies flat on what it hit, facing back along it). */
  spawn(at: Vec3, colour: string, dir?: Vec3): void {
    const p = this.pool[this.next++ % this.pool.length];
    p.t = 0;
    p.g.visible = true;
    tmpDir.set(dir?.x ?? 0, dir?.y ?? -1, dir?.z ?? 0).normalize();
    // The axis it hit square on: the biggest part of its way (walls and floors are axis-aligned boxes)
    const ax = Math.abs(tmpDir.x), ay = Math.abs(tmpDir.y), az = Math.abs(tmpDir.z);
    const n = ax >= ay && ax >= az ? new THREE.Vector3(-Math.sign(tmpDir.x), 0, 0) : ay >= az ? new THREE.Vector3(0, -Math.sign(tmpDir.y), 0) : new THREE.Vector3(0, 0, -Math.sign(tmpDir.z));
    p.g.position.set(at.x + n.x * 0.04, at.y + n.y * 0.04, at.z + n.z * 0.04);
    const toward = p.g.position.clone().add(n);
    p.flash.color.set(colour).lerp(WHITE_C, 0.4);
    p.ring.color.set(colour);
    p.ringMesh.lookAt(toward);
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.g.visible) continue;
      p.t += dt / 0.28;
      if (p.t >= 1) {
        p.g.visible = false;
        continue;
      }
      const k = p.t;
      (p.g.children[0] as THREE.Sprite).scale.setScalar(0.9 * (1 - k) + 0.2);
      p.flash.opacity = 1 - k;
      p.ringMesh.scale.setScalar(0.15 + k * 0.7);
      p.ring.opacity = 0.9 * (1 - k);
    }
  }
}
const WHITE_C = new THREE.Color('#ffffff');
const Z = new THREE.Vector3(0, 0, 1);

export const playerPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, SHOT.maxOnScreen + 6, SHOT.radius, '#fff7b0', ['rgba(255,255,220,1)', 'rgba(255,230,100,0.6)', 'rgba(255,200,50,0)'], 0.75);
export const enemyPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 24, ENEMY_SHOT.radius, '#ffd0f0', ['rgba(255,230,255,1)', 'rgba(255,60,160,0.7)', 'rgba(255,0,100,0)'], 1.1, { trail: 5, stretch: 0.9 });
/** Tide's bubbles. */
export const bubblePellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 16, 0.3, '#e8fbff', ['rgba(255,255,255,0.9)', 'rgba(150,230,255,0.5)', 'rgba(60,180,255,0)'], 1.2);
/** Your Bubble Bombs. */
export const bubbleBombs = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 4, 0.28, '#d8f0ff', ['rgba(255,255,255,0.9)', 'rgba(90,176,240,0.6)', 'rgba(40,120,220,0)'], 1.0);
/** Volt's electric orbs. */
export const orbPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 16, 0.22, '#ffffff', ['rgba(255,255,255,1)', 'rgba(255,240,90,0.75)', 'rgba(120,200,255,0)'], 1.4, { trail: 5, stretch: 0.4 });

/** FOG's spit: balls of mist with a sickly glow, so you can see them coming out of the grey. */
export const mistPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 12, 0.32, '#f0fff4', ['rgba(255,255,255,0.95)', 'rgba(120,255,190,0.7)', 'rgba(40,120,90,0)'], 1.6, { trail: 3, stretch: 0.3 });

/** NORMAL's arrows: violet bolts. */
export const arrowPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 12, 0.2, '#f0e0ff', ['rgba(255,255,255,1)', 'rgba(176,128,255,0.75)', 'rgba(90,40,200,0)'], 1.3, { trail: 5, stretch: 2.2 });

/** CLIP's glitch shots: mint and magenta, through walls. */
export const glitchPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 12, 0.22, '#e0fff4', ['rgba(255,255,255,1)', 'rgba(64,255,208,0.75)', 'rgba(255,64,192,0)'], 1.4, { trail: 5, stretch: 1 });

/** CULL's shots: a hole in the world, rimmed white and red. */
export const voidPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 12, 0.24, '#120a18', ['rgba(255,255,255,1)', 'rgba(255,60,80,0.7)', 'rgba(40,0,20,0)'], 1.5, { trail: 5, stretch: 0.6 });

/** FACE's panels, thrown as shards: cyan hexagons of light. */
export const shardPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 12, 0.26, '#e0fbff', ['rgba(255,255,255,1)', 'rgba(90,224,255,0.75)', 'rgba(40,140,255,0)'], 1.5, { trail: 5, stretch: 1.4 });

/** Rivet's walker's rockets: a hot white nose and an orange tail of exhaust. */
export const rocketPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 16, 0.16, '#fff4d0', ['rgba(255,255,255,1)', 'rgba(255,150,40,0.8)', 'rgba(255,60,0,0)'], 1.3, { trail: 6, stretch: 1.6 });

/** The Spark Ring: six sparks circling (or flying) with a faint ring between them. */
export class RingMeshes {
  private readonly sparks: PelletMeshes;
  private readonly hoop: THREE.Mesh;

  constructor(scene: THREE.Scene) {
    this.sparks = new PelletMeshes(scene, RING.sparks, 0.09, '#fffbc8', ['rgba(255,255,230,1)', 'rgba(248,224,64,0.8)', 'rgba(184,154,16,0)'], 0.6);
    this.hoop = new THREE.Mesh(
      new THREE.TorusGeometry(RING.radius, 0.02, 4, 48),
      new THREE.MeshBasicMaterial({ color: '#f8e040', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.hoop.rotation.x = Math.PI / 2;
    this.hoop.visible = false;
    scene.add(this.hoop);
  }

  sync(ring: SparkRing | null): void {
    this.sparks.sync(ring ? sparkPositions(ring).map((pos) => ({ pos })) : []);
    this.hoop.visible = !!ring;
    if (ring) this.hoop.position.set(ring.pos.x, ring.pos.y, ring.pos.z);
  }
}

type EnemyMesh = EnemyModel;


const MESHES = { ...MODELS, ...KIN_MODELS } as Record<Enemy['kind'], (e: Enemy) => EnemyMesh>;

const KIN_FLIES = (k: string) => !!kinOf(k) && !KIN_WALKS(k);
const WARP_COLOUR = new THREE.Color('#ff3b9a');
const warpColumnGeo = (() => {
  const g = new THREE.CylinderGeometry(0.85, 0.85, 3.6, 28, 1, true);
  g.translate(0, 1.8, 0); // (from its foot up)
  return g;
})();
const warpRingGeo = new THREE.RingGeometry(0.6, 0.8, 40);

/**
 * A spawned enemy warping in (src/game/enemies.ts WARP_IN): a column of CULL's magenta light with bands
 * running down it and a ring under it, brightening; then the enemy forms inside it, a thin flickering
 * sliver that fills out to full size, glowing magenta, as the column fades.
 */
class WarpFx {
  readonly root = new THREE.Group();
  private readonly mat: THREE.ShaderMaterial;
  private readonly ring: THREE.Mesh;
  private readonly ringMat = new THREE.MeshBasicMaterial({ color: '#ff7ac0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

  constructor() {
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPower: { value: 0 }, uColor: { value: WARP_COLOUR } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform float uTime, uPower;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float bands = pow(0.5 + 0.5 * sin((vUv.y * 4.0 + uTime * 4.0) * 6.2832), 3.0);
          float threads = 0.85 + 0.15 * sin(vUv.x * 6.2832 * 12.0 - uTime * 3.0);
          float ends = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
          float a = (0.3 + 0.55 * bands) * threads * ends * uPower;
          gl_FragColor = vec4(mix(uColor, vec3(1.0), bands * 0.5) * a, a);
        }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const column = new THREE.Mesh(warpColumnGeo, this.mat);
    column.frustumCulled = false;
    this.ring = new THREE.Mesh(warpRingGeo, this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.03;
    this.root.add(column, this.ring);
  }

  /** `k` 0..1 through the warp; `foot`, how far below `at` its foot is (what flies has it under it). */
  update(k: number, at: Vec3, foot: number, time: number): void {
    this.root.position.set(at.x, at.y - foot, at.z);
    this.mat.uniforms.uTime.value = time;
    this.mat.uniforms.uPower.value = k < 0.4 ? k / 0.4 : Math.max(0, (1 - k) / 0.6);
    this.ringMat.opacity = Math.min(1, k * 3) * (1 - k);
    this.ring.scale.setScalar(0.6 + k * 0.8);
  }
}

/** A part this small for how far off it is (its radius over the distance: about a pixel) isn't drawn. */
const SPECK = 0.0022;
/** A machine's parts, the biggest first, and how many of them are being drawn: the rivets go first as it gets farther off. */
class Specks {
  private readonly parts: { o: THREE.Object3D; r: number; mask: number }[] = [];
  private shown: number;
  constructor(root: THREE.Object3D) {
    root.updateWorldMatrix(true, true);
    const size = new THREE.Vector3();
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || !m.geometry.attributes.position) return;
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      m.getWorldScale(size);
      this.parts.push({ o, r: m.geometry.boundingSphere!.radius * Math.max(size.x, size.y, size.z), mask: o.layers.mask });
    });
    this.parts.sort((a, b) => b.r - a.r);
    this.shown = this.parts.length;
  }
  /** From `far` off (0: all of them). */
  at(far: number): void {
    const least = far * SPECK, p = this.parts;
    // (a little slack one way, so none flickers in and out at the edge)
    while (this.shown > 0 && p[this.shown - 1].r < least) p[--this.shown].o.layers.mask = 0;
    while (this.shown < p.length && p[this.shown].r > least * 1.1) p[this.shown].o.layers.mask = p[this.shown++].mask;
  }
}

export class EnemyMeshes {
  /** Each machine's model (and its warp-in column, if it warped in), by the machine. */
  private readonly models = new Map<Enemy, { m: EnemyMesh; fx: WarpFx | null; specks: Specks }>();
  private last: readonly Enemy[] = [];
  private lastLength = -1;

  constructor(private readonly scene: THREE.Object3D) {}

  /**
   * Brings the models up to date with the machines there are: a model for each new one, the old ones kept, and
   * those whose machine has gone taken out and freed. (A spawn used to rebuild every machine's model: in the
   * walker's town, 76 of them, a stutter every drop-ship.) `sync` does this by itself when the list changes.
   */
  build(enemies: readonly Enemy[]): void {
    this.last = enemies;
    this.lastLength = enemies.length;
    const now = new Set(enemies);
    const gone: EnemyMesh[] = [];
    for (const [e, k] of this.models) {
      if (now.has(e)) continue;
      this.scene.remove(k.m.root);
      if (k.fx) this.scene.remove(k.fx.root);
      gone.push(k.m);
      this.models.delete(e);
    }
    for (const e of enemies) if (!this.models.has(e)) this.add(e);
    if (gone.length) this.free(gone);
  }

  private add(e: Enemy): { m: EnemyMesh; fx: WarpFx | null; specks: Specks } {
    const m = MESHES[e.kind](e);
    m.root.traverse((o) => { o.castShadow = !m.noShadow?.includes(o); });
    for (const f of m.flashMats) roleRim(f.mat, e.kind); // (its role, in a rim of colour)
    this.scene.add(m.root);
    const fx = e.spawned && (e.warp ?? 0) > 0 ? new WarpFx() : null;
    if (fx) this.scene.add(fx.root);
    const k = { m, fx, specks: new Specks(m.root) };
    this.models.set(e, k);
    return k;
  }

  /** Frees what the gone models used on the GPU, and nothing a model still here shares. */
  private free(gone: EnemyMesh[]): void {
    const kept = new Set<unknown>();
    for (const { m } of this.models.values()) m.root.traverse((o) => {
      const x = o as THREE.Mesh;
      kept.add(x.geometry);
      for (const mat of Array.isArray(x.material) ? x.material : [x.material]) kept.add(mat);
    });
    for (const m of gone) m.root.traverse((o) => {
      const x = o as THREE.Mesh;
      if (x.geometry && !kept.has(x.geometry) && x.geometry !== warpColumnGeo && x.geometry !== warpRingGeo) x.geometry.dispose();
      for (const mat of Array.isArray(x.material) ? x.material : x.material ? [x.material] : []) if (!kept.has(mat)) mat.dispose();
    });
  }

  /** The model of the machine that was at `at` (just destroyed), to break up (src/render/debris.ts). */
  shatter(at: Vec3, kind: Enemy['kind'], debris: Debris, floor: number | null, push?: Vec3): void {
    const e = this.last.find((k) => k.kind === kind && Math.hypot(k.pos.x - at.x, k.pos.y - at.y, k.pos.z - at.z) < 0.05);
    const k = e && this.models.get(e), m = k?.m;
    if (!m) return;
    k!.specks.at(0); // (all of it, to break up)
    const white = new Set<THREE.Material>(m.flashMats.map((f) => f.mat));
    const palette = new Map<THREE.Material, THREE.Color>(m.flashMats.map((f) => [f.mat, f.color]));
    debris.shatter(m.root, floor, white, palette, push);
  }

  /** `far`: past this from the eye (the fog's far end) a machine isn't drawn: it'd only be a fog-coloured shape. */
  sync(enemies: readonly Enemy[], eye: THREE.Vector3, time: number, far = Infinity): void {
    if (enemies !== this.last || enemies.length !== this.lastLength) this.build(enemies);
    enemies.forEach((e, i) => {
      const k = this.models.get(e) ?? this.add(e);
      const m = k.m;
      const fx = k.fx;
      // Out past the fog: nothing to see (its radius, and a little, of slack)
      const off = Math.hypot(e.pos.x - eye.x, e.pos.y - eye.y, e.pos.z - eye.z), out = off > far + 4;
      const warp = e.warp ?? 0;
      if (fx) fx.root.visible = e.alive && warp > 0;
      m.root.visible = e.alive && !out;
      if (!e.alive) return;
      if (out) {
        if (fx) fx.root.visible = false;
        return;
      }
      k.specks.at(off / sizeOf(e.kind));
      m.root.position.set(e.pos.x, e.pos.y, e.pos.z);
      for (const f of m.flashMats) {
        f.mat.color.copy(e.flash > 0 ? WHITE : f.color);
        f.mat.emissive.set(e.flash > 0 ? '#ffffff' : '#000000');
      }
      // Warping in: nothing at first but the column; then a sliver of it that fills out, flickering
      const size = sizeOf(e.kind);
      m.root.scale.setScalar(size);
      if (warp > 0) {
        const k = 1 - warp / WARP_IN;
        fx?.update(k, e.pos, (KIN_FLIES(e.kind)) || e.kind === 'drone' || e.kind === 'collector' || e.kind === 'mine' || e.kind === 'bomber' ? 1.2 : e.kind === 'warden' ? 0.75 * size : e.kind === 'heavy' ? 1.4 : 0, time);
        const f = Math.max(0, (k - 0.35) / 0.65);
        m.root.visible = f > 0 && !(f < 0.75 && beat(time + i / 34, 34) % 3 === 0);
        m.root.scale.set((0.15 + 0.85 * f * f) * size, (0.25 + 0.75 * f) * size, (0.15 + 0.85 * f * f) * size);
        for (const fm of m.flashMats) fm.mat.emissive.copy(WARP_COLOUR).multiplyScalar(1 - f);
      }
      // Dazed (just yanked in on the Ray Line): it shudders and flickers yellow
      if (e.dazed && e.dazed > 0) {
        m.root.position.x += Math.sin(time * 90 + i) * 0.07;
        m.root.position.y += Math.sin(time * 70 + i * 2) * 0.04;
        m.root.position.z += Math.cos(time * 80 + i) * 0.07;
        if (e.flash <= 0 && beat(time, 30) % 2) for (const f of m.flashMats) f.mat.emissive.set('#c8a020');
      }
      m.animate(e, time, i, eye);
      // Reeling from a hit: it rocks back and shudders; up in the air, it tumbles
      const reel = e.stagger ?? 0;
      if (reel > 0 || (e.air ?? 0) > 0) {
        const k = Math.min(1, reel / 0.25);
        const up = (e.air ?? 0) > 0;
        m.root.rotation.x = up ? -0.6 + Math.sin(time * 9 + i) * 0.3 : -0.3 * k;
        m.root.rotation.z = Math.sin(time * 45 + i) * 0.14 * k;
        m.root.userData.reeled = true;
      } else if (m.root.userData.reeled) {
        m.root.rotation.x = m.root.rotation.z = 0;
        m.root.userData.reeled = false;
      }
    });
  }
}

const WHITE = new THREE.Color('#ffffff');

/**
 * Pickups. Health and energy capsules: a pearly shell with steel end caps, a glowing band round the middle
 * (red: small health, gold: big, blue: weapon energy) with a lit core inside, a soft halo in its colour that
 * pulses, and a ring of light on the ground under it. Bolts: brass nuts on threaded shanks, glinting.
 * They spin and bob; a dropped one blinks before it goes.
 */
export class PickupMeshes {
  private readonly map = new Map<Pickup, { g: THREE.Group; spin: THREE.Group; halo?: THREE.Sprite; ring?: THREE.Mesh; glint?: THREE.Sprite }>();
  private readonly shell = new THREE.MeshStandardMaterial({ color: '#f4f6f8', emissive: '#3a3e44', roughness: 0.18, metalness: 0.1 });
  private readonly cap = new THREE.MeshStandardMaterial({ color: '#9aa3ad', metalness: 0.85, roughness: 0.25 });
  private readonly brass = new THREE.MeshStandardMaterial({ color: '#d8b050', emissive: '#4a3810', roughness: 0.3, metalness: 0.85 });
  private readonly looks = {
    small: { band: '#ff3b3b', glow: ['rgba(255,255,255,1)', 'rgba(255,80,80,0.6)', 'rgba(255,40,40,0)'] },
    big: { band: '#ffd23f', glow: ['rgba(255,255,255,1)', 'rgba(255,210,60,0.6)', 'rgba(255,180,0,0)'] },
    weapon: { band: '#3aa0ff', glow: ['rgba(255,255,255,1)', 'rgba(60,160,255,0.6)', 'rgba(30,100,255,0)'] },
  } as const;
  private readonly bandMats = new Map<string, THREE.MeshStandardMaterial>();
  private readonly haloMats = new Map<string, THREE.SpriteMaterial>();
  private readonly ringMats = new Map<string, THREE.MeshBasicMaterial>();
  private readonly glintMat = new THREE.SpriteMaterial({ map: glowTexture('rgba(255,255,255,1)', 'rgba(255,240,200,0.5)', 'rgba(255,220,150,0)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  private readonly ringGeo = new THREE.RingGeometry(0.22, 0.32, 28).rotateX(-Math.PI / 2);

  constructor(private readonly scene: THREE.Object3D) {}

  private look(key: keyof PickupMeshes['looks']) {
    const l = this.looks[key];
    let band = this.bandMats.get(key);
    if (!band) this.bandMats.set(key, (band = new THREE.MeshStandardMaterial({ color: l.band, emissive: l.band, emissiveIntensity: 0.9, roughness: 0.3 })));
    let halo = this.haloMats.get(key);
    if (!halo) this.haloMats.set(key, (halo = new THREE.SpriteMaterial({ map: glowTexture(...(l.glow as unknown as [string, string, string])), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 })));
    let ring = this.ringMats.get(key);
    if (!ring) this.ringMats.set(key, (ring = new THREE.MeshBasicMaterial({ color: l.band, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })));
    return { band, halo, ring };
  }

  /** Bolts: a hex nut on a short threaded shank, brass, one (or a big handful: three) spinning together, and a glint. */
  private bolts(p: Pickup) {
    const g = new THREE.Group();
    const spin = new THREE.Group();
    g.add(spin);
    const n = p.big ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const b = new THREE.Group();
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 6), this.brass);
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.085, 10), this.cap);
      const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8), this.brass);
      shank.position.y = -0.14;
      b.add(head, hole, shank);
      // Threads
      for (let k = 0; k < 4; k++) {
        const t = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 4, 10), this.brass);
        t.rotation.x = Math.PI / 2;
        t.position.y = -0.07 - k * 0.045;
        b.add(t);
      }
      const a = (i / n) * Math.PI * 2;
      if (n > 1) b.position.set(Math.cos(a) * 0.14, Math.sin(a * 2) * 0.05, Math.sin(a) * 0.14);
      b.rotation.set(0.5 + i, 0, 0.4 * i);
      spin.add(b);
    }
    const glint = new THREE.Sprite(this.glintMat);
    glint.scale.setScalar(0.3);
    g.add(glint);
    g.traverse((o) => { o.castShadow = o !== glint; });
    this.scene.add(g);
    return { g, spin, glint };
  }

  private make(p: Pickup) {
    if (p.kind === 'bolt') return this.bolts(p);
    const s = p.big ? 1.5 : 1;
    const key = p.kind === 'weapon' ? 'weapon' : p.big ? 'big' : 'small';
    const { band, halo, ring } = this.look(key);
    const g = new THREE.Group();
    const spin = new THREE.Group();
    g.add(spin);
    spin.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.13 * s, 0.18 * s, 6, 16), this.shell));
    for (const y of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.12 * s, 0.05 * s, 16), this.cap);
      c.position.y = y * 0.19 * s;
      spin.add(c);
    }
    spin.add(new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.14 * s, 0.1 * s, 20), band));
    // A plus on the band (health), or a bolt of lightning's zigzag (energy): two little bars
    const mark = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    for (const r of p.kind === 'weapon' ? [0.6, -0.6] : [0, Math.PI / 2]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.02 * s, 0.07 * s, 0.01), mark);
      bar.position.z = 0.142 * s;
      bar.rotation.z = r;
      spin.add(bar);
    }
    spin.rotation.z = 0.5;
    const h = new THREE.Sprite(halo);
    h.scale.setScalar(0.8 * s);
    g.add(h);
    const rg = new THREE.Mesh(this.ringGeo, ring);
    rg.scale.setScalar(s);
    g.add(rg);
    g.traverse((o) => { o.castShadow = o !== h && o !== rg; });
    this.scene.add(g);
    return { g, spin, halo: h, ring: rg };
  }

  sync(pickups: readonly Pickup[], time: number): void {
    const live = new Set(pickups);
    for (const [p, v] of this.map) if (!live.has(p)) { this.scene.remove(v.g); this.map.delete(p); }
    for (const p of pickups) {
      let v = this.map.get(p);
      if (!v) { v = this.make(p); this.map.set(p, v); }
      const bob = p.grounded ? Math.sin(time * 3 + p.pos.x) * 0.06 + 0.05 : 0;
      v.g.position.set(p.pos.x, p.pos.y + bob, p.pos.z);
      v.spin.rotation.y = time * 2;
      v.g.visible = p.life > PICKUP.blinkAt || beat(time, 12) % 2 === 0;
      const pulse = 0.5 + Math.sin(time * 4 + p.pos.z) * 0.5;
      if (v.halo) v.halo.scale.setScalar((p.big ? 1.2 : 0.8) * (0.9 + pulse * 0.2));
      if (v.ring) {
        // On the ground under it (it bobs above)
        v.ring.visible = p.grounded;
        v.ring.position.y = -bob - (p.big ? 0.33 : 0.22);
        v.ring.scale.setScalar((p.big ? 1.5 : 1) * (1 + pulse * 0.15));
      }
      if (v.glint) {
        // A glint now and then, as it turns to the light
        const k = Math.max(0, Math.sin(time * 2 + p.pos.x * 3)) ** 12;
        v.glint.scale.setScalar(0.05 + k * 0.45);
        v.glint.position.set(0.06, 0.05, 0.06);
      }
    }
  }
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

export class Particles {
  private readonly list: Particle[] = [];
  private readonly geo = new THREE.BoxGeometry(1, 1, 1);
  private readonly mats = new Map<string, THREE.MeshBasicMaterial>();

  constructor(private readonly scene: THREE.Scene) {}

  private mat(color: string): THREE.MeshBasicMaterial {
    let m = this.mats.get(color);
    if (!m) { m = new THREE.MeshBasicMaterial({ color }); this.mats.set(color, m); }
    return m;
  }

  burst(at: Vec3, colors: string[], count: number, speed: number, size: number, life: number, gravity = 14): void {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.geo, this.mat(colors[i % colors.length]));
      mesh.position.set(at.x, at.y, at.z);
      mesh.scale.setScalar(size * (0.6 + Math.random() * 0.8));
      mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).normalize();
      v.multiplyScalar(speed * (0.5 + Math.random() * 0.7));
      this.scene.add(mesh);
      const l = life * (0.7 + Math.random() * 0.6);
      this.list.push({ mesh, vel: v, life: l, maxLife: l, gravity });
    }
  }

  /** One particle, flying off with this velocity (a spark off a skid). */
  spray(at: Vec3, vel: Vec3, color: string, size: number, life: number, gravity = 14): void {
    const mesh = new THREE.Mesh(this.geo, this.mat(color));
    mesh.position.set(at.x, at.y, at.z);
    mesh.scale.setScalar(size * (0.6 + Math.random() * 0.8));
    this.scene.add(mesh);
    const l = life * (0.7 + Math.random() * 0.6);
    this.list.push({ mesh, vel: new THREE.Vector3(vel.x, vel.y, vel.z), life: l, maxLife: l, gravity });
  }

  update(dt: number): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.list.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 8;
      p.mesh.rotation.y += dt * 6;
      const s = p.mesh.scale.x * (0.4 + 0.6 * (p.life / p.maxLife)) / (0.4 + 0.6 * ((p.life + dt) / p.maxLife));
      p.mesh.scale.setScalar(s);
    }
  }
}
