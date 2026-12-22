// The Ultra Gun's look: the shots themselves: a laser bolt (a hot yellow streak along its flight, a short
// glow behind it), and the Ultra Blast, big and blue, its rings spinning, sparks circling it, a long tail
// behind. (And a swirl of motes drawn into a muzzle, from when it charged: unused for now.)
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import { CHARGE, SHOT } from '../game/shots';
import { beat } from './calm';

/** A soft round glow: white in the middle, `rgb` round it, gone at the edge. */
function glow(rgb: string, mid = 0.6): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, `rgba(${rgb},${mid})`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const additive = { blending: THREE.AdditiveBlending, depthWrite: false, transparent: true } as const;

// --- The charge -------------------------------------------------------------------------------------

/** Charging shows from this much held (a tap is just a shot). */
export const CHARGE_SHOWS = 0.15;
/** A swirl's full (seconds held). */
const SWIRL_FULL = 1.4;

export interface Mote {
  /** Distance from the muzzle, angle round the barrel, and how far off the barrel's plane. */
  r: number;
  a: number;
  tilt: number;
  /** Each mote's own pace (0.6..1.4), so they don't arrive in step. */
  pace: number;
}

/**
 * The motes as numbers (no drawing): each spirals in toward the muzzle, faster as it gets close,
 * and starts again at the edge when it arrives. More of them, quicker, the fuller the charge.
 */
export class Motes {
  readonly list: Mote[] = [];
  /** How many are out (the rest are dark). */
  active = 0;

  constructor(readonly count: number, readonly radius: number, private readonly rand: () => number = Math.random) {
    for (let i = 0; i < count; i++) {
      const m = this.spawn();
      m.r = radius * (0.15 + 0.85 * rand()); // spread out to start with, not all at the edge
      this.list.push(m);
    }
  }

  private spawn(): Mote {
    const r = this.rand;
    return { r: this.radius * (0.8 + 0.2 * r()), a: r() * Math.PI * 2, tilt: (r() - 0.5) * 1.6, pace: 0.6 + 0.8 * r() };
  }

  /** `fill`: 0 just started, 1 fully charged. */
  step(dt: number, fill: number): void {
    const R = this.radius;
    this.active = Math.round(this.count * (0.35 + 0.65 * fill));
    const inward = R * (1.1 + 2.6 * fill);
    const spin = 2.5 + 8 * fill;
    for (let i = 0; i < this.count; i++) {
      const m = this.list[i];
      m.r -= inward * m.pace * dt;
      m.a += spin * m.pace * dt * Math.min(5, R / Math.max(m.r, R * 0.05)); // a whirlpool: quicker near the middle
      if (m.r <= R * 0.06) Object.assign(m, this.spawn());
    }
  }

  /** Where a mote is, round the muzzle (the barrel along z). */
  static where(m: Mote, out: { x: number; y: number; z: number }): void {
    const flat = Math.cos(m.tilt);
    out.x = Math.cos(m.a) * m.r * flat;
    out.y = Math.sin(m.a) * m.r * flat;
    out.z = Math.sin(m.tilt) * m.r * 0.7;
  }

  /** How bright a mote is: it fades in at the edge and dims as it reaches the middle. */
  brightness(m: Mote): number {
    const t = 1 - m.r / this.radius; // 0 at the edge, 1 at the muzzle
    return Math.min(1, t / 0.2) * Math.min(1, (1 - t) / 0.15 + 0.25);
  }
}

const CHARGE_COLOURS = {
  starting: new THREE.Color('#8fd0ff'),
  half: new THREE.Color('#4aa8ff'),
  full: [new THREE.Color('#bff4ff'), new THREE.Color('#5fb4ff'), new THREE.Color('#ffffff'), new THREE.Color('#7fffd4')],
};

/** The charge drawn: motes swirling in, and a glow at the muzzle that swells as it fills. */
export class ChargeSwirl {
  readonly root = new THREE.Group();
  private readonly motes: Motes;
  private readonly points: THREE.Points;
  private readonly positions: Float32Array;
  private readonly colours: Float32Array;
  private readonly core: THREE.Sprite;
  private readonly coreMat: THREE.SpriteMaterial;
  private readonly p = { x: 0, y: 0, z: 0 };
  private readonly c = new THREE.Color();

  /** `radius`: how far out the motes start; `size`: a mote; `coreSize`: the glow when full. */
  constructor(radius: number, size: number, private readonly coreSize: number, count = 56, onTop = false) {
    this.motes = new Motes(count, radius);
    this.positions = new Float32Array(count * 3);
    this.colours = new Float32Array(count * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.colours, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: glow('255,255,255', 0.8), vertexColors: true, ...additive }));
    this.points.frustumCulled = false;
    this.coreMat = new THREE.SpriteMaterial({ map: glow('90,180,255', 0.7), color: '#9fd8ff', ...additive, depthTest: !onTop });
    this.core = new THREE.Sprite(this.coreMat);
    this.root.add(this.points, this.core);
    this.root.visible = false;
  }

  /** `held`: seconds the trigger's been held; `level`: 0, 1 or 2. */
  update(dt: number, held: number, level: number, time: number): void {
    const on = held >= CHARGE_SHOWS;
    this.root.visible = on;
    if (!on) return;
    const fill = Math.min(1, (held - CHARGE_SHOWS) / (SWIRL_FULL - CHARGE_SHOWS));
    this.motes.step(dt, fill);
    const pos = this.positions, col = this.colours;
    for (let i = 0; i < this.motes.count; i++) {
      const m = this.motes.list[i];
      Motes.where(m, this.p);
      pos[i * 3] = this.p.x;
      pos[i * 3 + 1] = this.p.y;
      pos[i * 3 + 2] = this.p.z;
      if (i >= this.motes.active) {
        this.c.setRGB(0, 0, 0);
      } else {
        if (level >= 2) this.c.copy(CHARGE_COLOURS.full[(i + beat(time, 12)) % CHARGE_COLOURS.full.length]);
        else if (level === 1) this.c.copy(CHARGE_COLOURS.half).lerp(CHARGE_COLOURS.full[2], (i % 4) * 0.12);
        else this.c.copy(CHARGE_COLOURS.starting);
        this.c.multiplyScalar(this.motes.brightness(m) * (0.55 + 0.45 * fill));
      }
      col[i * 3] = this.c.r;
      col[i * 3 + 1] = this.c.g;
      col[i * 3 + 2] = this.c.b;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    // The glow at the muzzle: swells with the charge, throbs once it's ready
    const throb = level >= 2 ? 1 + Math.sin(time * 38) * 0.18 : level === 1 ? 1 + Math.sin(time * 22) * 0.1 : 1;
    this.core.scale.setScalar(this.coreSize * (0.25 + 0.75 * fill) * throb);
    this.coreMat.color.set(level >= 2 ? '#d8f6ff' : '#7fc4ff');
    this.coreMat.opacity = 0.55 + 0.45 * fill;
  }
}

// --- The shots ------------------------------------------------------------------------------------

/** Each charge level's look: sizes are metres; `trail` sprites spaced `gap` apart; rings and sparks round it. */
export const BLAST_LOOK = [
  { halo: 0.55, pulse: 0.1, trail: 2, gap: 0.35, rings: 0, sparks: 0, ringR: 0, sparkR: 0 },
  { halo: 1.6, pulse: 0.14, trail: 5, gap: 0.26, rings: 1, sparks: 3, ringR: 0.34, sparkR: 0.36 },
  { halo: 3.0, pulse: 0.16, trail: 7, gap: 0.4, rings: 2, sparks: 6, ringR: 0.6, sparkR: 0.62 },
] as const;

/** How many of a shot's trail sprites show, after it's flown `travelled` metres (none behind the muzzle). */
export function trailShown(level: number, travelled: number): number {
  const look = BLAST_LOOK[level] ?? BLAST_LOOK[0];
  return Math.max(0, Math.min(look.trail, Math.floor(travelled / look.gap)));
}

interface BlastSlot {
  root: THREE.Group;
  /** Turned along the flight and spun round it: the rings and sparks. */
  spin: THREE.Group;
  core: THREE.Mesh;
  halo: THREE.Sprite;
  trail: THREE.Sprite[];
  rings: THREE.Mesh[];
  sparks: THREE.Sprite[];
  /** Its own halo per level (each spins on its own). */
  haloMats: THREE.SpriteMaterial[];
  level: number;
}

type FlyingShot = { pos: Vec3; vel: Vec3; level: number; life: number; size?: number; burst?: boolean; seek?: boolean };

const Z = new THREE.Vector3(0, 0, 1);
/** A laser bolt's streak, metres. */
const BOLT_LENGTH = 0.9;

/** The player's shots, one reusable set of meshes per slot, dressed for the shot's charge level. */
export class BlastMeshes {
  private readonly slots: BlastSlot[] = [];
  private readonly cores: THREE.MeshBasicMaterial[];
  private readonly halos: THREE.SpriteMaterial[];
  /** By level, then by place along the trail (fainter further back). */
  private readonly trails: THREE.SpriteMaterial[][];
  private readonly sparkMat: THREE.SpriteMaterial;
  private readonly dir = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();

  constructor(scene: THREE.Object3D, slots = SHOT.maxOnScreen + 6) {
    const yellow = glow('255,220,90', 0.65);
    const blue = glow('70,160,255', 0.75);
    const deep = glow('40,120,255', 0.85);
    // (and a fourth look: an OVERDRIVE bolt, red-hot, homing)
    const hot = glow('255,70,40', 0.8);
    this.cores = ['#fff7b0', '#e4f6ff', '#ffffff', '#ffe8d8'].map((color) => new THREE.MeshBasicMaterial({ color }));
    this.halos = [yellow, blue, deep, hot].map((map) => new THREE.SpriteMaterial({ map, ...additive }));
    this.trails = [yellow, blue, deep, hot].map((map, l) =>
      Array.from({ length: BLAST_LOOK[Math.min(l, 2)].trail }, (_, k) => new THREE.SpriteMaterial({ map, ...additive, opacity: 0.7 * (1 - k / BLAST_LOOK[Math.min(l, 2)].trail) })),
    );
    this.sparkMat = new THREE.SpriteMaterial({ map: glow('180,230,255', 0.9), ...additive });
    const ringMat = new THREE.MeshBasicMaterial({ color: '#6fc0ff', ...additive, opacity: 0.8, side: THREE.DoubleSide });
    const sphere = new THREE.SphereGeometry(1, 14, 10);
    const torus = new THREE.TorusGeometry(1, 0.06, 6, 36);
    const most = BLAST_LOOK[2];
    for (let i = 0; i < slots; i++) {
      const root = new THREE.Group();
      const spin = new THREE.Group();
      const core = new THREE.Mesh(sphere, this.cores[0]);
      const haloMats = this.halos.map((m) => m.clone());
      const halo = new THREE.Sprite(haloMats[0]);
      const trail = Array.from({ length: most.trail }, () => new THREE.Sprite(this.trails[0][0]));
      const rings = Array.from({ length: most.rings }, (_, k) => {
        const ring = new THREE.Mesh(torus, ringMat);
        ring.rotation.x = k * 0.9; // the second one tilted across the first
        return ring;
      });
      const sparks = Array.from({ length: most.sparks }, () => new THREE.Sprite(this.sparkMat));
      const ringHolders = rings.map((ring) => new THREE.Group().add(ring));
      spin.add(...ringHolders, ...sparks);
      root.add(core, halo, ...trail, spin);
      root.visible = false;
      scene.add(root);
      this.slots.push({ root, spin, core, halo, trail, rings, sparks, haloMats, level: -1 });
    }
  }

  sync(shots: readonly FlyingShot[], time: number): void {
    this.slots.forEach((slot, i) => {
      const s = shots[i];
      slot.root.visible = !!s;
      if (!s) return;
      const level = Math.max(0, Math.min(2, s.level));
      const look = BLAST_LOOK[level];
      const dressed = s.seek && level === 0 ? 3 : level;
      if (slot.level !== dressed) this.dress(slot, dressed);
      slot.root.position.set(s.pos.x, s.pos.y, s.pos.z);
      // Bigger (the walker's shell); and a shell that'll burst crackles, its glow jumping about
      slot.root.scale.setScalar(s.size ?? 1);
      const phase = time + i * 0.37;
      const pulse = 1 + Math.sin(phase * (level ? 26 : 48)) * look.pulse + (s.burst ? (Math.random() - 0.5) * 0.35 : 0);
      slot.halo.scale.setScalar(look.halo * pulse);
      slot.halo.material.rotation = phase * 3;
      // The tail: back along the flight, shrinking, never back past the muzzle
      this.dir.set(s.vel.x, s.vel.y, s.vel.z).normalize();
      const travelled = (SHOT.life - s.life) * Math.hypot(s.vel.x, s.vel.y, s.vel.z);
      if (level === 0) {
        // A bolt: a streak along its flight (no longer than it's flown), its back end trailing
        const r = CHARGE.radius[0] * 0.7;
        const len = Math.min(BOLT_LENGTH, travelled + 0.05);
        slot.core.quaternion.setFromUnitVectors(Z, this.dir);
        slot.core.scale.set(r, r, len / 2);
        slot.core.position.copy(this.dir).multiplyScalar(-len / 2 + r);
      } else {
        slot.core.quaternion.identity();
        slot.core.position.set(0, 0, 0);
        slot.core.scale.setScalar(CHARGE.radius[level] * 0.85 * pulse);
      }
      const shown = trailShown(level, travelled);
      slot.trail.forEach((t, k) => {
        t.visible = k < shown;
        if (!t.visible) return;
        t.position.copy(this.dir).multiplyScalar(-(k + 1) * look.gap);
        t.scale.setScalar(look.halo * 0.7 * (1 - (k + 1) / (look.trail + 1)) * (1 + Math.sin(phase * 30 - k) * 0.1));
      });
      // Rings round the flight, spinning; sparks circling them
      if (look.rings || look.sparks) {
        slot.spin.quaternion.setFromUnitVectors(Z, this.dir).multiply(this.q.setFromAxisAngle(Z, phase * 9));
        slot.rings.forEach((ring, k) => {
          ring.visible = k < look.rings;
          ring.parent!.rotation.z = k ? -phase * 14 : 0;
          ring.scale.setScalar(look.ringR * (1 + Math.sin(phase * 20 + k * 2) * 0.12));
        });
        slot.sparks.forEach((sp, k) => {
          sp.visible = k < look.sparks;
          if (!sp.visible) return;
          const a = (k / look.sparks) * Math.PI * 2 + phase * 6;
          const r = look.sparkR * (1 + Math.sin(phase * 17 + k) * 0.15);
          sp.position.set(Math.cos(a) * r, Math.sin(a) * r, Math.sin(phase * 11 + k * 1.7) * r * 0.4);
          sp.scale.setScalar(level === 2 ? 0.3 : 0.2);
        });
      }
    });
  }

  /** `level`: its look (3: an OVERDRIVE bolt, drawn as a bolt but red-hot). */
  private dress(slot: BlastSlot, level: number): void {
    slot.level = level;
    slot.core.material = this.cores[level];
    slot.halo.material = slot.haloMats[level];
    slot.trail.forEach((t, k) => { t.material = this.trails[level][Math.min(k, this.trails[level].length - 1)]; });
    const look = BLAST_LOOK[level === 3 ? 0 : level];
    slot.spin.visible = look.rings + look.sparks > 0;
  }
}

// --- Shots that do nothing ----------------------------------------------------------------------

/** Where a shot glances off: mirrored about the surface (out from the boss's middle), and a little off true. */
export function glance(dir: Vec3, at: Vec3, centre: Vec3, jitter: () => number = Math.random): Vec3 {
  let nx = at.x - centre.x, ny = at.y - centre.y, nz = at.z - centre.z;
  const nl = Math.hypot(nx, ny, nz) || 1;
  nx /= nl; ny /= nl; nz /= nl;
  const dl = Math.hypot(dir.x, dir.y, dir.z) || 1;
  const dx = dir.x / dl, dy = dir.y / dl, dz = dir.z / dl;
  const k = 2 * (dx * nx + dy * ny + dz * nz);
  const r = { x: dx - k * nx + (jitter() - 0.5) * 0.5, y: dy - k * ny + 0.25 + (jitter() - 0.5) * 0.3, z: dz - k * nz + (jitter() - 0.5) * 0.5 };
  const rl = Math.hypot(r.x, r.y, r.z) || 1;
  return { x: r.x / rl, y: r.y / rl, z: r.z / rl };
}

interface Glancing {
  pellet: THREE.Sprite;
  puff: THREE.Sprite;
  vel: THREE.Vector3;
  t: number;
  size: number;
}

/**
 * A shot that hit a boss where it can't be hurt: it glances off, dimming as it goes, and where it struck
 * there's a soft ring of a puff. So you can tell it isn't the place to shoot.
 */
export class Ricochets {
  static readonly LIFE = 0.4;
  private readonly list: Glancing[] = [];
  private next = 0;

  constructor(scene: THREE.Object3D, slots = 10) {
    const pelletMap = glow('255,230,140', 0.6);
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.05)');
    grad.addColorStop(0.78, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const ringMap = new THREE.CanvasTexture(c);
    for (let i = 0; i < slots; i++) {
      const pellet = new THREE.Sprite(new THREE.SpriteMaterial({ map: pelletMap, ...additive }));
      const puff = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringMap, color: '#dfe6f0', ...additive }));
      pellet.visible = puff.visible = false;
      scene.add(pellet, puff);
      this.list.push({ pellet, puff, vel: new THREE.Vector3(), t: 99, size: 1 });
    }
  }

  /** A shot of `power` (its damage: a charged one's bigger) glanced off at `at`, going `dir`, off a boss centred at `centre`. */
  spawn(at: Vec3, dir: Vec3, centre: Vec3, power = 1): void {
    const r = this.list[this.next];
    this.next = (this.next + 1) % this.list.length;
    const out = glance(dir, at, centre);
    const speed = 13 + Math.random() * 4;
    r.vel.set(out.x * speed, out.y * speed, out.z * speed);
    r.t = 0;
    r.size = power >= 4 ? 2.2 : power >= 2 ? 1.5 : 1;
    r.pellet.position.set(at.x, at.y, at.z);
    r.puff.position.set(at.x, at.y, at.z);
    (r.pellet.material as THREE.SpriteMaterial).color.set(power >= 2 ? '#9fd0ff' : '#fff0b0');
  }

  update(dt: number): void {
    for (const r of this.list) {
      r.t += dt;
      const k = r.t / Ricochets.LIFE;
      const on = k < 1;
      r.pellet.visible = r.puff.visible = on;
      if (!on) continue;
      r.vel.y -= 14 * dt;
      r.pellet.position.addScaledVector(r.vel, dt);
      r.pellet.scale.setScalar(0.55 * r.size * (1 - k * 0.6));
      (r.pellet.material as THREE.SpriteMaterial).opacity = 1 - k;
      const pk = Math.min(1, r.t / 0.25);
      r.puff.scale.setScalar(r.size * (0.3 + 0.9 * (1 - (1 - pk) ** 2)));
      (r.puff.material as THREE.SpriteMaterial).opacity = 0.8 * (1 - pk);
    }
  }
}
