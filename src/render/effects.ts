// Shot pellets, drone meshes, and particle bursts.
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import { ENEMY_SHOT, type Enemy, WARP_IN } from '../game/enemies';
import { PICKUP, type Pickup } from '../game/pickups';
import { RING, type SparkRing, sparkPositions } from '../game/ring';
import { SHOT } from '../game/shots';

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

/** Glowing pellets, one reusable mesh per slot. */
export class PelletMeshes {
  private readonly pool: THREE.Group[] = [];

  constructor(scene: THREE.Scene, slots: number, radius: number, core: string, glow: [string, string, string], haloSize: number) {
    const coreMat = new THREE.MeshBasicMaterial({ color: core });
    const geo = new THREE.SphereGeometry(radius, 12, 8);
    const halo = new THREE.SpriteMaterial({ map: glowTexture(...glow), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (let i = 0; i < slots; i++) {
      const g = new THREE.Group();
      const s = new THREE.Sprite(halo);
      s.scale.setScalar(haloSize);
      g.add(new THREE.Mesh(geo, coreMat), s);
      g.visible = false;
      scene.add(g);
      this.pool.push(g);
    }
  }

  /** `scale` sizes each pellet (charged shots are bigger). */
  sync(shots: readonly { pos: Vec3 }[], scale?: (s: { pos: Vec3 }) => number): void {
    this.pool.forEach((g, i) => {
      const s = shots[i];
      g.visible = !!s;
      if (!s) return;
      g.position.set(s.pos.x, s.pos.y, s.pos.z);
      g.scale.setScalar(scale ? scale(s) : 1);
    });
  }
}

export const playerPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, SHOT.maxOnScreen + 6, SHOT.radius, '#fff7b0', ['rgba(255,255,220,1)', 'rgba(255,230,100,0.6)', 'rgba(255,200,50,0)'], 0.75);
export const enemyPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 24, ENEMY_SHOT.radius, '#ffd0f0', ['rgba(255,230,255,1)', 'rgba(255,60,160,0.7)', 'rgba(255,0,100,0)'], 1.1);
/** Tide's bubbles. */
export const bubblePellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 16, 0.3, '#e8fbff', ['rgba(255,255,255,0.9)', 'rgba(150,230,255,0.5)', 'rgba(60,180,255,0)'], 1.2);
/** Your Bubble Bombs. */
export const bubbleBombs = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 4, 0.28, '#d8f0ff', ['rgba(255,255,255,0.9)', 'rgba(90,176,240,0.6)', 'rgba(40,120,220,0)'], 1.0);
/** Volt's electric orbs. */
export const orbPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 16, 0.22, '#ffffff', ['rgba(255,255,255,1)', 'rgba(255,240,90,0.75)', 'rgba(120,200,255,0)'], 1.4);

/** FOG's spit: balls of mist with a sickly glow, so you can see them coming out of the grey. */
export const mistPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 12, 0.32, '#f0fff4', ['rgba(255,255,255,0.95)', 'rgba(120,255,190,0.7)', 'rgba(40,120,90,0)'], 1.6);

/** NORMAL's arrows: violet bolts. */
export const arrowPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 12, 0.2, '#f0e0ff', ['rgba(255,255,255,1)', 'rgba(176,128,255,0.75)', 'rgba(90,40,200,0)'], 1.3);

/** CLIP's glitch shots: mint and magenta, through walls. */
export const glitchPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 12, 0.22, '#e0fff4', ['rgba(255,255,255,1)', 'rgba(64,255,208,0.75)', 'rgba(255,64,192,0)'], 1.4);

/** CULL's shots: a hole in the world, rimmed white and red. */
export const voidPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 12, 0.24, '#120a18', ['rgba(255,255,255,1)', 'rgba(255,60,80,0.7)', 'rgba(40,0,20,0)'], 1.5);

/** FACE's panels, thrown as shards: cyan hexagons of light. */
export const shardPellets = (scene: THREE.Scene) =>
  new PelletMeshes(scene, 12, 0.26, '#e0fbff', ['rgba(255,255,255,1)', 'rgba(90,224,255,0.75)', 'rgba(40,140,255,0)'], 1.5);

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

interface EnemyMesh {
  root: THREE.Group;
  /** Materials that flash white when hit. */
  flashMats: { mat: THREE.MeshStandardMaterial; color: THREE.Color }[];
  ring?: THREE.Mesh;
  pupil?: THREE.Mesh;
  pupilMat?: THREE.MeshBasicMaterial;
  legs?: THREE.Group;
  body?: THREE.Group;
  /** Spotter: its mast (scaled to reach the street), its beam and the spot where it lands. */
  mast?: THREE.Mesh;
  beam?: THREE.Mesh;
  spot?: THREE.Mesh;
}

function flashable(color: string, extra: THREE.MeshStandardMaterialParameters = {}) {
  const mat = new THREE.MeshStandardMaterial({ color, ...extra });
  return { mat, color: new THREE.Color(color) };
}

/** Hovering drone: red shell, a big eye that watches you and glows before it fires, a spinning ring. */
function droneMesh(): EnemyMesh {
  const shell = flashable('#e0503a', { flatShading: true, roughness: 0.55 });
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), shell.mat);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 }));
  eye.position.z = -0.36;
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#101020' });
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), pupilMat);
  pupil.position.z = -0.53;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.05, 6, 24), new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#6a4b00', roughness: 0.4 }));
  ring.rotation.x = Math.PI / 2;
  root.add(body, eye, pupil, ring);
  return { root, flashMats: [shell], ring, pupil, pupilMat };
}

/** Hopper: a squat green box-bot with a visor slit and two spring legs. */
function hopperMesh(): EnemyMesh {
  const shell = flashable('#4caf50', { roughness: 0.5, metalness: 0.1 });
  const trim = flashable('#2e7d32', { roughness: 0.6 });
  const root = new THREE.Group();
  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.8), shell.mat);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.6), trim.mat);
  top.position.y = 0.36;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.05), new THREE.MeshBasicMaterial({ color: '#111' }));
  visor.position.set(0, 0.08, -0.41);
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: '#ff3b3b' }));
  slit.position.set(0, 0.08, -0.44);
  body.add(torso, top, visor, slit);
  body.position.y = 0.1;
  const legs = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: '#9aa3ad', metalness: 0.5, roughness: 0.4 });
  for (const x of [-0.25, 0.25]) {
    const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 8), legMat);
    spring.position.set(x, -0.15, 0);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.32), trim.mat);
    foot.position.set(x, -0.3, -0.04);
    legs.add(spring, foot);
  }
  legs.position.y = -0.15;
  root.add(body, legs);
  return { root, flashMats: [shell, trim], legs, body };
}

/** Collector: a sleek cyan fish-like drone with a grabbing claw and a glowing hex on its back. */
function collectorMesh(): EnemyMesh {
  const shell = flashable('#2ab0d0', { metalness: 0.6, roughness: 0.3 });
  const root = new THREE.Group();
  const body = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), shell.mat);
  hull.scale.set(0.8, 0.6, 1.4);
  const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 6), new THREE.MeshBasicMaterial({ color: '#9ff4ff' }));
  hex.position.y = 0.24;
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3b9a' }));
  eye.position.set(0, 0.05, -0.52);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 4), shell.mat);
  tail.rotation.x = -Math.PI / 2;
  tail.position.z = 0.72;
  body.add(hull, hex, eye, tail);
  const legs = new THREE.Group(); // the claw, under its chin
  const clawMat = new THREE.MeshStandardMaterial({ color: '#9aa3ad', metalness: 0.7, roughness: 0.3 });
  for (const x of [-0.12, 0.12]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), clawMat);
    c.position.set(x, -0.3, -0.35);
    c.rotation.z = x > 0 ? -0.3 : 0.3;
    legs.add(c);
  }
  root.add(body, legs);
  return { root, flashMats: [shell], legs, body };
}

/** Sentry: a squat steel gun post on a tripod, a turret on top with a lens that glows before a burst. */
function sentryMesh(): EnemyMesh {
  const shell = flashable('#6a7480', { metalness: 0.6, roughness: 0.35 });
  const root = new THREE.Group();
  const legs = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: '#3a3f48', metalness: 0.6, roughness: 0.5 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.6, 0.1), legMat);
    leg.position.set(Math.cos(a) * 0.35, -0.35, Math.sin(a) * 0.35);
    leg.rotation.set(Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
    legs.add(leg);
  }
  const body = new THREE.Group(); // the turret, which turns to you
  const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.5, 8), shell.mat);
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.6), legMat);
  barrel.position.set(0, 0.05, -0.5);
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#203040' });
  const pupil = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 12), pupilMat);
  pupil.rotation.x = Math.PI / 2;
  pupil.position.set(0, 0.05, -0.81);
  body.add(dome, barrel, pupil);
  body.position.y = 0.1;
  root.add(legs, body);
  return { root, flashMats: [shell], body, legs, pupil, pupilMat };
}

/**
 * Spotter (Mission 4): RAY's relay. A slim lattice mast up from the street, a sandstone-and-brass head
 * with one lens, like a small RAY, and its beam: pale while it sweeps, red and thickening as it locks on.
 */
function spotterMesh(): EnemyMesh {
  const shell = flashable('#d8c8a8', { metalness: 0.3, roughness: 0.5 });
  const brass = new THREE.MeshStandardMaterial({ color: '#b08a3a', metalness: 0.9, roughness: 0.3 });
  const root = new THREE.Group();
  // The mast: a unit tall, from the lens down (scaled to the street in sync)
  const mastGeo = new THREE.CylinderGeometry(0.07, 0.12, 1, 6);
  mastGeo.translate(0, -0.5, 0);
  const mast = new THREE.Mesh(mastGeo, brass);
  const body = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.55, 10), shell.mat);
  drum.rotation.x = Math.PI / 2;
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.35, 10, 1, true), brass);
  hood.rotation.x = Math.PI / 2;
  hood.position.z = -0.42;
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#ffcf3a' });
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), pupilMat);
  pupil.scale.z = 0.4;
  pupil.position.z = -0.3;
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.5, 0.4), brass);
  fin.position.set(0, 0.35, 0.1);
  body.add(drum, hood, pupil, fin);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  const spot = new THREE.Mesh(
    new THREE.CircleGeometry(1, 24),
    new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  spot.rotation.x = -Math.PI / 2;
  beam.castShadow = spot.castShadow = false;
  root.add(mast, body, beam, spot);
  return { root, flashMats: [shell], body, pupil, pupilMat, mast, beam, spot };
}

const UP = new THREE.Vector3(0, 1, 0);
const tmpV = new THREE.Vector3();

/** Rammer: a heavy orange bull bot, low and wide, with a steel ram on its head and stubby legs. */
function rammerMesh(): EnemyMesh {
  const shell = flashable('#e07020', { roughness: 0.5, metalness: 0.2 });
  const root = new THREE.Group();
  const body = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 1.1), shell.mat);
  const ram = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.25), new THREE.MeshStandardMaterial({ color: '#b8c0c8', metalness: 0.9, roughness: 0.2 }));
  ram.position.set(0, -0.05, -0.65);
  const hornMat = new THREE.MeshStandardMaterial({ color: '#f0f0f0', roughness: 0.3 });
  for (const x of [-0.42, 0.42]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 6), hornMat);
    horn.position.set(x, 0.3, -0.6);
    horn.rotation.x = -Math.PI / 3;
    body.add(horn);
  }
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#ff3b3b' });
  const pupil = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.04), pupilMat);
  pupil.position.set(0, 0.2, -0.56);
  body.add(hull, ram, pupil);
  const legs = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: '#3a3f48', metalness: 0.5, roughness: 0.5 });
  for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.2), legMat);
    leg.position.set(x, -0.45, z);
    legs.add(leg);
  }
  root.add(body, legs);
  return { root, flashMats: [shell], body, legs, pupil, pupilMat };
}

/** Seeker mine: a black ball covered in spikes, with a light that blinks faster as the fuse runs. */
function mineMesh(): EnemyMesh {
  const shell = flashable('#2a2a30', { metalness: 0.7, roughness: 0.3 });
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 0), shell.mat));
  const spikeMat = new THREE.MeshStandardMaterial({ color: '#9aa3ad', metalness: 0.8, roughness: 0.3 });
  const ico = new THREE.IcosahedronGeometry(0.35, 0).getAttribute('position');
  const seen = new Set<string>();
  for (let i = 0; i < ico.count; i++) {
    const v = new THREE.Vector3(ico.getX(i), ico.getY(i), ico.getZ(i));
    const k = v.toArray().map((n) => n.toFixed(2)).join();
    if (seen.has(k)) continue;
    seen.add(k);
    const s = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.25, 5), spikeMat);
    s.position.copy(v.clone().multiplyScalar(1.15));
    s.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize());
    body.add(s);
  }
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#ff2020' });
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), pupilMat);
  pupil.position.y = 0.36;
  body.add(pupil);
  root.add(body);
  return { root, flashMats: [shell], body, pupil, pupilMat };
}

const MESHES: Record<Enemy['kind'], () => EnemyMesh> = {
  drone: droneMesh, hopper: hopperMesh, collector: collectorMesh, sentry: sentryMesh, rammer: rammerMesh, mine: mineMesh, spotter: spotterMesh,
};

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

export class EnemyMeshes {
  private readonly meshes: EnemyMesh[] = [];
  private readonly warps: (WarpFx | null)[] = [];

  constructor(private readonly scene: THREE.Object3D) {}

  /** Rebuilds the meshes for a fresh set of enemies (level start, respawn). */
  build(enemies: readonly Enemy[]): void {
    for (const m of this.meshes) this.scene.remove(m.root);
    for (const w of this.warps) if (w) this.scene.remove(w.root);
    this.meshes.length = 0;
    this.warps.length = 0;
    for (const e of enemies) {
      const m = MESHES[e.kind]();
      m.root.traverse((o) => { o.castShadow = o !== m.beam && o !== m.spot; });
      this.scene.add(m.root);
      this.meshes.push(m);
      const w = e.spawned && (e.warp ?? 0) > 0 ? new WarpFx() : null;
      if (w) this.scene.add(w.root);
      this.warps.push(w);
    }
  }

  sync(enemies: readonly Enemy[], eye: THREE.Vector3, time: number): void {
    enemies.forEach((e, i) => {
      const m = this.meshes[i];
      if (!m) return;
      const warp = e.warp ?? 0;
      const fx = this.warps[i];
      if (fx) fx.root.visible = e.alive && warp > 0;
      m.root.visible = e.alive;
      if (!e.alive) return;
      m.root.position.set(e.pos.x, e.pos.y, e.pos.z);
      for (const f of m.flashMats) {
        f.mat.color.copy(e.flash > 0 ? WHITE : f.color);
        f.mat.emissive.set(e.flash > 0 ? '#ffffff' : '#000000');
      }
      // Warping in: nothing at first but the column; then a sliver of it that fills out, flickering
      m.root.scale.setScalar(1);
      if (warp > 0) {
        const k = 1 - warp / WARP_IN;
        fx?.update(k, e.pos, e.kind === 'drone' || e.kind === 'collector' || e.kind === 'mine' ? 1.2 : 0, time);
        const f = Math.max(0, (k - 0.35) / 0.65);
        m.root.visible = f > 0 && !(f < 0.75 && Math.floor(time * 34 + i) % 3 === 0);
        m.root.scale.set(0.15 + 0.85 * f * f, 0.25 + 0.75 * f, 0.15 + 0.85 * f * f);
        for (const fm of m.flashMats) fm.mat.emissive.copy(WARP_COLOUR).multiplyScalar(1 - f);
      }
      // Dazed (just yanked in on the Ray Line): it shudders and flickers yellow
      if (e.dazed && e.dazed > 0) {
        m.root.position.x += Math.sin(time * 90 + i) * 0.07;
        m.root.position.y += Math.sin(time * 70 + i * 2) * 0.04;
        m.root.position.z += Math.cos(time * 80 + i) * 0.07;
        if (e.flash <= 0 && Math.floor(time * 30) % 2) for (const f of m.flashMats) f.mat.emissive.set('#c8a020');
      }
      if (e.kind === 'drone') {
        // Watch the player; models face -Z, so look away from the eye and flip.
        m.root.lookAt(2 * e.pos.x - eye.x, 2 * e.pos.y - eye.y, 2 * e.pos.z - eye.z);
        m.ring!.rotation.z = time * 2 + i;
        const glow = e.telegraph > 0;
        m.pupilMat!.color.set(glow ? (Math.floor(time * 20) % 2 ? '#ff2060' : '#ffffff') : '#101020');
        m.pupil!.scale.setScalar(glow ? 1.5 : 1);
      } else if (e.kind === 'sentry') {
        m.body!.rotation.y = e.yaw;
        const glow = e.telegraph > 0 || (e.burst ?? 0) > 0;
        m.pupilMat!.color.set(glow ? (Math.floor(time * 20) % 2 ? '#ff2060' : '#ffffff') : '#203040');
      } else if (e.kind === 'rammer') {
        m.root.rotation.y = e.yaw;
        const st = e.state ?? 'idle';
        // Wind-up: rocks back, scraping; charging: head down; stunned: wobbling, eye out
        m.body!.rotation.x = st === 'wind' ? 0.2 + Math.sin(time * 30) * 0.05 : st === 'charge' ? -0.25 : 0;
        m.body!.rotation.z = st === 'stunned' ? Math.sin(time * 12) * 0.15 : 0;
        m.pupilMat!.color.set(st === 'stunned' ? '#303030' : st === 'wind' ? '#ffffff' : '#ff3b3b');
        m.legs!.position.y = st === 'charge' || (st === 'idle' && Math.hypot(e.vel.x, e.vel.z) > 0.1) ? Math.abs(Math.sin(time * 18)) * 0.08 : 0;
      } else if (e.kind === 'spotter' && e.spot) {
        const s = e.spot;
        m.mast!.scale.y = Math.max(0.1, e.pos.y - s.ground);
        // The head looks where the beam goes (models face -Z)
        const dx = s.gaze.x - e.pos.x, dy = s.gaze.y - e.pos.y, dz = s.gaze.z - e.pos.z;
        m.body!.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(-dx, -dz), 0, 'YXZ');
        const lock = s.look === 'lock';
        const k = lock ? Math.min(1, s.lookT / 1.4) : 0;
        m.pupilMat!.color.set(lock ? (Math.floor(time * (8 + k * 20)) % 2 ? '#ff4a2a' : '#ffffff') : s.look === 'cool' ? '#5a4010' : '#ffcf3a');
        const beam = m.beam!, spot = m.spot!;
        beam.visible = s.look !== 'cool';
        spot.visible = s.look === 'sweep';
        if (beam.visible) {
          // In the head's frame (the root isn't turned): from the lens to where it lands, short of you if locked
          tmpV.set(dx, dy, dz);
          const len = tmpV.length();
          const end = lock ? Math.max(0.1, len - 1.4) : len;
          tmpV.normalize();
          beam.position.copy(tmpV).multiplyScalar(end / 2);
          beam.quaternion.setFromUnitVectors(UP, tmpV);
          const r = lock ? 0.04 + k * 0.07 : 0.07;
          beam.scale.set(r, end, r);
          const mat = beam.material as THREE.MeshBasicMaterial;
          mat.color.set(lock ? '#ff4a2a' : '#fff2b0');
          mat.opacity = lock ? 0.35 + k * 0.4 + (Math.floor(time * (8 + k * 20)) % 2) * 0.15 : 0.22;
        }
        spot.position.set(dx, dy + 0.04, dz);
        spot.scale.setScalar(2);
      } else if (e.kind === 'mine') {
        m.body!.rotation.y = time * 1.5 + i;
        m.body!.rotation.x = time * 0.7;
        const fuse = e.telegraph > 0;
        m.pupilMat!.color.set(Math.floor(time * (fuse ? 24 : 3)) % 2 ? '#ff2020' : '#400000');
        m.body!.scale.setScalar(fuse ? 1 + Math.sin(time * 40) * 0.08 : 1);
      } else if (e.kind === 'collector') {
        m.root.rotation.y = e.yaw;
        m.body!.rotation.z = Math.sin(time * 6 + i) * 0.2; // swimming
        m.legs!.scale.y = 1 + Math.sin(time * 9 + i) * 0.25;
      } else {
        m.root.rotation.y = e.yaw;
        // Squash on the ground, stretch in the air.
        const s = e.grounded ? 1 : 1 + Math.min(0.25, Math.abs(e.vel.y) * 0.03);
        m.body!.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
        m.legs!.scale.y = e.grounded ? 1 : 1.6;
      }
    });
  }
}

const WHITE = new THREE.Color('#ffffff');

/** Health capsules: white with a red (small) or gold (big) band, spinning and bobbing. */
export class PickupMeshes {
  private readonly map = new Map<Pickup, THREE.Group>();
  private readonly shell = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#555555', roughness: 0.3 });
  private readonly bandSmall = new THREE.MeshStandardMaterial({ color: '#ff3b3b', emissive: '#801010' });
  private readonly bandBig = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#806000' });
  private readonly bandWeapon = new THREE.MeshStandardMaterial({ color: '#3aa0ff', emissive: '#103a80' });

  constructor(private readonly scene: THREE.Object3D) {}

  private readonly brass = new THREE.MeshStandardMaterial({ color: '#d8b050', emissive: '#4a3810', roughness: 0.35, metalness: 0.8 });

  /** Bolts: a hex nut on a short threaded shank, brass, one (or a big handful: three) spinning together. */
  private bolts(p: Pickup): THREE.Group {
    const g = new THREE.Group();
    const n = p.big ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const b = new THREE.Group();
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 6), this.brass);
      const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8), this.brass);
      shank.position.y = -0.14;
      b.add(head, shank);
      const a = (i / n) * Math.PI * 2;
      if (n > 1) b.position.set(Math.cos(a) * 0.14, Math.sin(a * 2) * 0.05, Math.sin(a) * 0.14);
      b.rotation.set(0.5 + i, 0, 0.4 * i);
      g.add(b);
    }
    g.traverse((o) => { o.castShadow = true; });
    this.scene.add(g);
    return g;
  }

  private make(p: Pickup): THREE.Group {
    if (p.kind === 'bolt') return this.bolts(p);
    const s = p.big ? 1.5 : 1;
    const g = new THREE.Group();
    const caps = new THREE.Mesh(new THREE.CapsuleGeometry(0.13 * s, 0.18 * s, 4, 12), this.shell);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * s, 0.14 * s, 0.1 * s, 16), p.kind === 'weapon' ? this.bandWeapon : p.big ? this.bandBig : this.bandSmall);
    g.add(caps, band);
    g.rotation.z = 0.5;
    g.traverse((o) => { o.castShadow = true; });
    this.scene.add(g);
    return g;
  }

  sync(pickups: readonly Pickup[], time: number): void {
    const live = new Set(pickups);
    for (const [p, g] of this.map) if (!live.has(p)) { this.scene.remove(g); this.map.delete(p); }
    for (const p of pickups) {
      let g = this.map.get(p);
      if (!g) { g = this.make(p); this.map.set(p, g); }
      g.position.set(p.pos.x, p.pos.y + (p.grounded ? Math.sin(time * 3 + p.pos.x) * 0.06 + 0.05 : 0), p.pos.z);
      g.rotation.y = time * 2;
      g.visible = p.life > PICKUP.blinkAt || Math.floor(time * 12) % 2 === 0;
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
