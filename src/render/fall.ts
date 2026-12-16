// The fall (after CULL's ambush, src/flight/ambush.ts): the UltraGlider's gone, and UltraGuy is thrown clear of
// it, dark, not answering, falling through nothing. Bits of the glider tumble away; Pip's bubble is flung off into
// the dark; a long way down, past the last loose bits of unfinished world, there's nothing at all. Then a little
// teal light, a long way off, coming closer: Pip. It finds him, holds on, and Rivet's beacon pulls them both home.
// Its own scene, drawn instead of the flight's; the game (src/main.ts) says the lines on FALL's cues.
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FALL_LINES, type Line } from '../story/script';
import { type PipRig, animatePip, pip } from './characters';
import { Particles } from './effects';
import { HeroModel } from './hero';

export const FALL = {
  /** Seconds in all; when Pip's light shows, when it reaches him, when the beacon takes them. */
  total: 42,
  pipSeen: 26,
  pipThere: 31,
  beam: 37.5,
  /** When each of the lines goes (Rivet, calling; then Pip). */
  cues: [
    { at: 3.5, id: 'call' },
    { at: 8.5, id: 'nothing' },
    { at: 13.5, id: 'pip' },
    { at: 18, id: 'floor' },
    { at: 22.5, id: 'please' },
    { at: 26.5, id: 'bwee' },
    { at: 31, id: 'found' },
    { at: 34, id: 'hold' },
  ] as { at: number; id: string }[],
};

/** The lines of the fall, for a cue. */
export function fallLines(id: string): Line[] {
  return FALL_LINES[id] ?? [];
}

const DIM: [string, string] = ['#3e3a3c', '#58524f']; // his suit, lights out
const GLIDER = ['#f28c28', '#ffc070', '#7d8396', '#2b2540', '#5ef0c8'];
const smooth = (k: number) => {
  const c = Math.max(0, Math.min(1, k));
  return c * c * (3 - 2 * c);
};

export class FallScene {
  readonly scene = new THREE.Scene();
  private readonly tumble = new THREE.Group();
  private readonly hero: HeroModel;
  private readonly bits: { mesh: THREE.Mesh; vel: THREE.Vector3; spin: THREE.Vector3 }[] = [];
  private readonly bubble: THREE.Mesh;
  /** Loose bits of world, streaming up past him as he falls: fewer and fewer. */
  private readonly drift: { mesh: THREE.Group; mats: { m: THREE.Material & { opacity: number }; base: number }[]; y0: number; at: number }[] = [];
  /** Specks of dust streaming up past him: the only way to tell he's falling, out here. */
  private readonly dust: THREE.Points;
  private readonly dustMat = new THREE.PointsMaterial({ color: '#9aa6d0', size: 0.06, transparent: true, opacity: 0.8, depthWrite: false });
  private readonly pip: PipRig;
  private readonly pipLight = new THREE.PointLight('#5ef0c8', 0, 14, 1.5);
  private readonly pipGlow: THREE.Mesh;
  private readonly beam: THREE.Mesh;
  private readonly beamMat = new THREE.MeshBasicMaterial({ color: '#9ff8e0', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly rim = new THREE.DirectionalLight('#8a9cff', 0.9);
  private readonly key = new THREE.PointLight('#ffb070', 0, 20, 1.6);
  private readonly fog = new THREE.FogExp2('#05050c', 0.035);
  private readonly sparks: Particles;
  private t = 0;
  private bursted = false;

  constructor(gltf: GLTF | null) {
    this.scene.background = new THREE.Color('#05050c');
    this.scene.fog = this.fog;
    this.scene.add(new THREE.HemisphereLight('#4a5070', '#05050c', 0.55));
    this.rim.position.set(-4, 6, -3);
    this.scene.add(this.rim, this.key, this.tumble);
    this.hero = new HeroModel(this.tumble);
    if (gltf) this.hero.useModel({ ...gltf, scene: cloneSkinned(gltf.scene) as THREE.Group });
    this.hero.setColors(...DIM);
    this.sparks = new Particles(this.scene);
    // The glider, in pieces: a wing, a fin, the canopy, bits
    const rand = mulberry(7);
    for (let i = 0; i < 16; i++) {
      const big = i < 4;
      const geo = big ? new THREE.BoxGeometry(1.6 + rand(), 0.12, 0.7 + rand() * 0.5) : new THREE.BoxGeometry(0.2 + rand() * 0.4, 0.1 + rand() * 0.3, 0.2 + rand() * 0.4);
      const mat = new THREE.MeshStandardMaterial({ color: GLIDER[i % GLIDER.length], roughness: 0.5, metalness: 0.4, flatShading: true, emissive: i % 5 === 4 ? '#2aa088' : '#000000' });
      const mesh = new THREE.Mesh(geo, mat);
      const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.3, rand() - 0.5).normalize();
      this.bits.push({ mesh, vel: dir.multiplyScalar(1.2 + rand() * 2.2), spin: new THREE.Vector3(rand() * 4 - 2, rand() * 4 - 2, rand() * 4 - 2) });
      this.scene.add(mesh);
    }
    // Pip's bubble, flung off the other way
    this.bubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 16, 12),
      new THREE.MeshStandardMaterial({ color: '#9ff8e0', transparent: true, opacity: 0.5, emissive: '#2aa088', emissiveIntensity: 1 }),
    );
    this.scene.add(this.bubble);
    // Loose bits of world, unfinished: grey triangles, a grid tile, an edge
    for (let i = 0; i < 70; i++) {
      const pts: THREE.Vector3[] = [];
      const s = 0.8 + rand() * 2.6;
      const n = 1 + Math.floor(rand() * 3);
      for (let k = 0; k < n; k++) {
        const a = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(s * 2);
        const b = a.clone().add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(s * 1.5));
        const c = a.clone().add(new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(s * 1.5));
        pts.push(a, b, c);
      }
      const pink = rand() < 0.15;
      const face = new THREE.MeshBasicMaterial({ color: pink ? '#a03a88' : '#5a6078', transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
      const edge = new THREE.LineBasicMaterial({ color: pink ? '#ff6ad8' : '#b0b8d8', transparent: true, opacity: 0.9 });
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mesh = new THREE.Group();
      mesh.add(new THREE.Mesh(geo, face), new THREE.LineSegments(new THREE.EdgesGeometry(geo), edge));
      const r = 4 + rand() * 16, a = rand() * Math.PI * 2;
      mesh.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      // (each passes him once, rushing up: fewer and fewer, and none at all after the twenty-second second)
      this.drift.push({ mesh, mats: [{ m: face, base: 0.5 }, { m: edge, base: 0.9 }], y0: -26 - rand() * 14, at: 22 * Math.sqrt(rand()) - 2 });
      this.scene.add(mesh);
    }
    {
      const n = 500;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]] = [(rand() - 0.5) * 30, (rand() - 0.5) * 30, (rand() - 0.5) * 30];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.dust = new THREE.Points(geo, this.dustMat);
      this.dust.frustumCulled = false;
      this.scene.add(this.dust);
    }
    // Pip, and its light
    this.pip = pip();
    this.pip.root.scale.setScalar(1.1);
    this.scene.add(this.pip.root);
    this.pipGlow = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: '#7dffd8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.pipGlow);
    this.scene.add(this.pipLight);
    // Rivet's beacon: a column of light round the two of them
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 60, 24, 1, true), this.beamMat);
    this.scene.add(this.beam);
  }

  /** Seconds in. */
  get time(): number {
    return this.t;
  }

  get done(): boolean {
    return this.t >= FALL.total;
  }

  /** How white the screen is (the glider going, at the start; the beacon, at the end). */
  get white(): number {
    const start = 1 - smooth(this.t / 1.6);
    const end = smooth((this.t - (FALL.beam + 2.2)) / 1.6);
    return Math.max(start, end);
  }

  frame(dt: number, camera: THREE.PerspectiveCamera): void {
    const t = (this.t += dt);
    const time = t;
    if (!this.bursted) {
      this.bursted = true;
      for (let i = 0; i < 3; i++) this.sparks.burst({ x: 0, y: 0, z: 0 }, ['#ff6a20', '#ffb040', '#ffffff', '#2b2540'], 50, 6 + i * 4, 0.12, 1.6, 0);
    }
    // Him: limp, turning slowly over and over (faster at first, from the blast)
    const held = smooth((t - FALL.pipThere) / 2); // (Pip's got him: he steadies)
    const spin = (0.9 * Math.exp(-t * 0.25) + 0.22) * (1 - held * 0.85);
    this.tumble.rotation.x += spin * dt;
    this.tumble.rotation.z = Math.sin(t * 0.21) * 0.7;
    this.tumble.rotation.y = t * 0.08;
    this.hero.update(dt, {
      pos: { x: 0, y: -0.9, z: 0 },
      yaw: 0,
      pitch: 0,
      speed: 0,
      grounded: false,
      vy: -30,
      sliding: false,
      chargeLevel: 0,
      charge: 0,
      downFor: 5,
      shown: true,
      time,
    }, true);
    // (His suit sparks now and then, early on: then nothing)
    if (t < 9 && Math.random() < dt * 2.5 * (1 - t / 9)) this.sparks.burst({ x: (Math.random() - 0.5) * 0.6, y: (Math.random() - 0.5) * 0.8, z: (Math.random() - 0.5) * 0.6 }, ['#ffffff', '#ffb040'], 6, 2.5, 0.04, 0.3, 0);
    this.key.intensity = 6 * Math.exp(-t * 0.6); // the glider burning, going away
    // The glider's bits, going away from him, into the dark
    for (const b of this.bits) {
      b.mesh.position.copy(b.vel).multiplyScalar(t * (1 - Math.min(0.5, t * 0.01)));
      b.mesh.position.y += t * 0.35; // (he's heavier: he falls away from them)
      b.mesh.rotation.set(b.spin.x * t, b.spin.y * t, b.spin.z * t);
    }
    this.bubble.position.set(t * 3.2, t * 1.2 + Math.sin(t * 2) * 0.2, -t * 2.4);
    // Loose bits of world, rushing up past him (he's falling); none past the twentieth second
    for (const d of this.drift) {
      const k = t - d.at;
      d.mesh.visible = k > 0 && k < 5;
      if (d.mesh.visible) {
        d.mesh.position.y = d.y0 + k * 16;
        d.mesh.rotation.set(k * 0.3, k * 0.2, 0);
        const f = Math.min(1, k * 2) * Math.min(1, (5 - k) * 2) * (1 - Math.max(0, d.at) / 26);
        for (const m of d.mats) m.m.opacity = m.base * f;
      }
    }
    // The dust: rushing up past him; slower and thinner as Pip takes hold, and gone up the beam
    const rush = 16 * (1 - held * 0.7);
    const arr = this.dust.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < arr.count; i++) {
      let y = arr.getY(i) + rush * dt;
      if (y > 15) y -= 30;
      arr.setY(i, y);
    }
    arr.needsUpdate = true;
    this.dustMat.opacity = 0.75 - smooth(t / 24) * 0.45 + held * 0.1;
    // Darker and darker, the longer he falls; a little light back with Pip
    const dark = smooth(t / 20);
    this.rim.intensity = 0.9 - dark * 0.55 + held * 0.4;
    this.fog.density = 0.035 + dark * 0.02;
    // Pip: a speck far below, growing, then here, beside him, holding on
    const seen = smooth((t - FALL.pipSeen) / 1.5);
    const come = smooth((t - FALL.pipSeen) / (FALL.pipThere - FALL.pipSeen));
    const far = new THREE.Vector3(9, -40, -12);
    const near = new THREE.Vector3(1.3, 0.8, 0.8);
    const at = far.lerp(near, come);
    at.y += Math.sin(t * 3) * 0.08 * held;
    this.pip.root.visible = seen > 0;
    this.pip.root.position.copy(at);
    this.pip.root.lookAt(come < 1 ? new THREE.Vector3(0, 0, 0) : camera.position);
    animatePip(this.pip, t, dt, { talking: t > FALL.pipThere - 0.5 && t < FALL.pipThere + 2 });
    this.pipGlow.position.copy(at);
    const gm = this.pipGlow.material as THREE.MeshBasicMaterial;
    gm.opacity = seen * (0.55 + Math.sin(t * 6) * 0.15) * (1 - held * 0.6);
    this.pipGlow.scale.setScalar(1 + (1 - come) * 2);
    this.pipLight.position.copy(at);
    this.pipLight.intensity = seen * (3 + held * 3);
    // The beacon: a column of light round them, and up
    const beam = smooth((t - FALL.beam) / 1.8);
    this.beam.visible = beam > 0;
    this.beamMat.opacity = beam * (0.26 + Math.sin(t * 20) * 0.05);
    this.beam.scale.set(0.3 + beam * 0.7, 1, 0.3 + beam * 0.7);
    if (beam > 0 && Math.random() < dt * 30) this.sparks.burst({ x: (Math.random() - 0.5) * 2, y: -3 + Math.random() * 4, z: (Math.random() - 0.5) * 2 }, ['#9ff8e0', '#ffffff'], 3, 1.5, 0.05, 0.8, -6);
    this.sparks.update(dt);
    // The camera: close on him at first, then pulling back and back, till he's small in all that nothing;
    // in again with Pip; and looking up the beam as it takes them
    const out = smooth(t / 22) * (1 - smooth((t - FALL.pipSeen - 1) / 5));
    const dist = 3.4 + out * 9;
    const a = t * 0.12 + 0.6;
    const lift = 1.2 + out * 4 - beam * 2;
    camera.position.set(Math.sin(a) * dist, lift, Math.cos(a) * dist);
    camera.lookAt(0, -out * 1.5 + beam * 1.2, 0);
    if (camera.fov !== 55) {
      camera.fov = 55;
      camera.updateProjectionMatrix();
    }
  }

  dispose(): void {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
    });
  }
}

function mulberry(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
