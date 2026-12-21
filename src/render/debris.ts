// A machine destroyed breaks into its own parts: the biggest pieces of its model fly off spinning, bounce
// on the floor, settle and shrink away; smoke rises, and a scorch mark is left on the ground to fade.
import * as THREE from 'three';

interface Piece {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  life: number;
  floor: number | null;
  size: number;
  scale: THREE.Vector3;
}

interface Puff {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  life: number;
  max: number;
  size: number;
}

interface Scorch {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
}

const PIECE_LIFE = 2.6;
const MAX_PIECES = 90;
const smokeGeo = new THREE.IcosahedronGeometry(1, 1);
const scorchTex = (() => {
  let t: THREE.CanvasTexture | null = null;
  return () => {
    if (t) return t;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(10,8,6,0.9)');
    grad.addColorStop(0.5, 'rgba(20,16,12,0.6)');
    grad.addColorStop(1, 'rgba(20,16,12,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    // A few streaks out from the middle
    g.strokeStyle = 'rgba(10,8,6,0.5)';
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + k;
      g.lineWidth = 1 + (k % 3);
      g.beginPath();
      g.moveTo(32, 32);
      g.lineTo(32 + Math.cos(a) * (18 + (k % 4) * 3), 32 + Math.sin(a) * (18 + (k % 4) * 3));
      g.stroke();
    }
    t = new THREE.CanvasTexture(c);
    return t;
  };
})();
const scorchGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

export class Debris {
  private readonly pieces: Piece[] = [];
  private readonly puffs: Puff[] = [];
  private readonly scorches: Scorch[] = [];

  constructor(private readonly scene: THREE.Scene) {}

  /**
   * Breaks a model up where it is. `root`: the machine's model (its world transform as it was);
   * `floor`: the ground under it (null: none, e.g. over water or the void). `push`: thrown this way too (m/s:
   * away from what killed it).
   */
  shatter(root: THREE.Object3D, floor: number | null, white: Set<THREE.Material>, palette: Map<THREE.Material, THREE.Color>, push?: { x: number; y: number; z: number }): void {
    root.updateMatrixWorld(true);
    const centre = new THREE.Vector3().setFromMatrixPosition(root.matrixWorld);
    // The biggest parts, the ones you'd recognise
    const meshes: { mesh: THREE.Mesh; size: number }[] = [];
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.visible || !(o.material instanceof THREE.MeshStandardMaterial)) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const s = new THREE.Vector3();
      o.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), s);
      const size = o.geometry.boundingSphere!.radius * Math.max(s.x, s.y, s.z);
      if (size > 0.05 && size < 1.4) meshes.push({ mesh: o, size });
    });
    meshes.sort((a, b) => b.size - a.size);
    const take = meshes.slice(0, 12);
    for (const { mesh, size } of take) {
      const src = mesh.material as THREE.MeshStandardMaterial;
      let mat: THREE.Material = src;
      if (white.has(src)) {
        // A part that flashes white when hit: give it back its own colour
        const m = src.clone();
        m.color.copy(palette.get(src) ?? src.color);
        m.emissive.set('#000000');
        mat = m;
      }
      const piece = new THREE.Mesh(mesh.geometry, mat);
      mesh.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale);
      piece.castShadow = true;
      this.scene.add(piece);
      const out = piece.position.clone().sub(centre);
      if (out.lengthSq() < 1e-4) out.set(Math.random() - 0.5, 0.5, Math.random() - 0.5);
      out.normalize();
      const speed = 3 + Math.random() * 3.5;
      const vel = out.multiplyScalar(speed).add(new THREE.Vector3((Math.random() - 0.5) * 2, 3 + Math.random() * 3, (Math.random() - 0.5) * 2));
      if (push) vel.add(new THREE.Vector3(push.x, push.y, push.z).multiplyScalar(0.7 + Math.random() * 0.6));
      const spin = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14 / Math.max(0.3, size * 2));
      this.pieces.push({ mesh: piece, vel, spin, life: PIECE_LIFE * (0.8 + Math.random() * 0.4), floor, size, scale: piece.scale.clone() });
    }
    while (this.pieces.length > MAX_PIECES) this.remove(this.pieces.shift()!);
    // Smoke, rising
    for (let k = 0; k < 7; k++) {
      const mat = new THREE.MeshBasicMaterial({ color: k % 3 ? '#3a3a40' : '#6a6a70', transparent: true, opacity: 0.55, depthWrite: false });
      const mesh = new THREE.Mesh(smokeGeo, mat);
      mesh.position.copy(centre).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, Math.random() * 0.4, (Math.random() - 0.5) * 0.6));
      const size = 0.25 + Math.random() * 0.2;
      mesh.scale.setScalar(size);
      this.scene.add(mesh);
      const max = 1.1 + Math.random() * 0.8;
      this.puffs.push({ mesh, mat, vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.2 + Math.random(), (Math.random() - 0.5) * 0.8), life: max, max, size });
    }
    // A scorch mark, if it went up near the ground
    if (floor !== null && centre.y - floor < 3) {
      const mat = new THREE.MeshBasicMaterial({ map: scorchTex(), transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
      const mesh = new THREE.Mesh(scorchGeo, mat);
      mesh.position.set(centre.x, floor + 0.02, centre.z);
      mesh.rotation.y = Math.random() * Math.PI * 2;
      mesh.scale.setScalar(1.6 + Math.random() * 0.6);
      this.scene.add(mesh);
      this.scorches.push({ mesh, mat, life: 8 });
      while (this.scorches.length > 16) {
        const s = this.scorches.shift()!;
        this.scene.remove(s.mesh);
        s.mat.dispose();
      }
    }
  }

  private remove(p: Piece): void {
    this.scene.remove(p.mesh);
  }

  update(dt: number): void {
    for (let i = this.pieces.length - 1; i >= 0; i--) {
      const p = this.pieces[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.remove(p);
        this.pieces.splice(i, 1);
        continue;
      }
      p.vel.y -= 22 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.spin.x * dt;
      p.mesh.rotation.y += p.spin.y * dt;
      p.mesh.rotation.z += p.spin.z * dt;
      // Bounces on the floor, losing most of it, and settles
      const rest = p.floor !== null ? p.floor + Math.min(0.15, p.size * 0.4) : null;
      if (rest !== null && p.mesh.position.y < rest && p.vel.y < 0) {
        p.mesh.position.y = rest;
        p.vel.y = Math.abs(p.vel.y) < 1.5 ? 0 : -p.vel.y * 0.35;
        p.vel.x *= 0.6;
        p.vel.z *= 0.6;
        p.spin.multiplyScalar(0.5);
      }
      // Shrinks away at the end
      const k = Math.min(1, p.life / 0.5);
      p.mesh.scale.copy(p.scale).multiplyScalar(k);
    }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mat.dispose();
        this.puffs.splice(i, 1);
        continue;
      }
      const t = 1 - p.life / p.max;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(1 - dt * 0.8);
      p.mesh.scale.setScalar(p.size * (1 + t * 2.2));
      p.mat.opacity = 0.55 * (1 - t);
    }
    for (let i = this.scorches.length - 1; i >= 0; i--) {
      const s = this.scorches[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.mat.dispose();
        this.scorches.splice(i, 1);
        continue;
      }
      s.mat.opacity = 0.85 * Math.min(1, s.life / 2);
    }
  }

  /** Clears everything (a new level). */
  clear(): void {
    for (const p of this.pieces) this.remove(p);
    for (const p of this.puffs) this.scene.remove(p.mesh);
    for (const s of this.scorches) this.scene.remove(s.mesh);
    this.pieces.length = this.puffs.length = this.scorches.length = 0;
  }
}
