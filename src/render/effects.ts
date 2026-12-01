// Shot pellets, drone meshes, and particle bursts.
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import { SHOT } from '../game/shots';
import type { TargetState } from '../game/targets';

function glowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,220,1)');
  grad.addColorStop(0.3, 'rgba(255,230,100,0.6)');
  grad.addColorStop(1, 'rgba(255,200,50,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** One reusable mesh per shot slot. */
export class ShotMeshes {
  private readonly pool: THREE.Group[] = [];

  constructor(scene: THREE.Scene) {
    const core = new THREE.MeshBasicMaterial({ color: '#fff7b0' });
    const geo = new THREE.SphereGeometry(SHOT.radius, 12, 8);
    const halo = new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (let i = 0; i < SHOT.maxOnScreen + 2; i++) {
      const g = new THREE.Group();
      const s = new THREE.Sprite(halo);
      s.scale.setScalar(0.75);
      g.add(new THREE.Mesh(geo, core), s);
      g.visible = false;
      scene.add(g);
      this.pool.push(g);
    }
  }

  sync(shots: readonly { pos: Vec3 }[]): void {
    this.pool.forEach((g, i) => {
      const s = shots[i];
      g.visible = !!s;
      if (s) g.position.set(s.pos.x, s.pos.y, s.pos.z);
    });
  }
}

/** Hovering practice drones: red shell, a big eye that watches you, a spinning ring. */
export class DroneMeshes {
  private readonly drones: { root: THREE.Group; ring: THREE.Mesh; shell: THREE.MeshStandardMaterial }[] = [];

  constructor(scene: THREE.Scene, count: number) {
    const shellGeo = new THREE.IcosahedronGeometry(0.5, 1);
    const eyeGeo = new THREE.SphereGeometry(0.22, 16, 12);
    const pupilGeo = new THREE.SphereGeometry(0.1, 12, 8);
    const ringGeo = new THREE.TorusGeometry(0.72, 0.05, 6, 24);
    const eyeMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: '#101020' });
    const ringMat = new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#6a4b00', roughness: 0.4 });
    for (let i = 0; i < count; i++) {
      const shell = new THREE.MeshStandardMaterial({ color: '#e0503a', flatShading: true, roughness: 0.55, emissive: '#000000' });
      const root = new THREE.Group();
      const body = new THREE.Mesh(shellGeo, shell);
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.z = 0.36;
      const pupil = new THREE.Mesh(pupilGeo, pupilMat);
      pupil.position.z = 0.53;
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      root.add(body, eye, pupil, ring);
      root.traverse((o) => { o.castShadow = true; });
      scene.add(root);
      this.drones.push({ root, ring, shell });
    }
  }

  sync(targets: readonly TargetState[], eye: THREE.Vector3, time: number): void {
    targets.forEach((t, i) => {
      const d = this.drones[i];
      d.root.visible = t.alive;
      if (!t.alive) return;
      d.root.position.set(t.pos.x, t.pos.y, t.pos.z);
      d.root.lookAt(eye);
      d.root.scale.setScalar(Math.min(1, t.age * 4) || 0.001);
      d.ring.rotation.z = time * 2 + i;
      d.ring.rotation.y = Math.sin(time * 1.3 + i) * 0.3;
      d.shell.emissive.set(t.flash > 0 ? '#ffffff' : '#000000');
      d.shell.color.set(t.flash > 0 ? '#ffffff' : '#e0503a');
    });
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
