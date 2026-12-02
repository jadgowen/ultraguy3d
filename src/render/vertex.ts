// VERTEX, drawn: a faceted lime ball with a glowing point at every corner and one bright eye, sitting on
// a big coil spring that squashes when it lands. Also its shockwaves (rings running out along the floor)
// and, while it hangs before a slam, its shadow where it'll come down. The same ball leads you over the
// rooftops before the fight (lead()).
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { VERTEX } from '../game/vertex';

const LIME = '#c8f040';
const WAVES = 4;

export class VertexMesh {
  private readonly root = new THREE.Group();
  private readonly ball = new THREE.Group();
  private readonly shell: THREE.Mesh;
  private readonly shellMat: THREE.MeshStandardMaterial;
  private readonly spring: THREE.Mesh;
  private readonly eye: THREE.Mesh;
  private readonly light = new THREE.PointLight(LIME, 6, 9);
  private readonly shadow: THREE.Group;
  private readonly waves: THREE.Mesh[] = [];
  private flashing = false;

  constructor(scene: THREE.Object3D) {
    const r = VERTEX.radius;
    const geo = new THREE.IcosahedronGeometry(r, 1);
    this.shellMat = new THREE.MeshStandardMaterial({ color: LIME, flatShading: true, metalness: 0.5, roughness: 0.3, emissive: '#000000' });
    this.shell = new THREE.Mesh(geo, this.shellMat);
    this.shell.castShadow = true;
    this.ball.add(this.shell);
    // A glowing point at every corner: it's made of them
    const pts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: '#f8ffd0' }), 64);
    const seen = new Set<string>();
    const p = geo.getAttribute('position');
    const m = new THREE.Matrix4();
    let n = 0;
    for (let i = 0; i < p.count && n < 64; i++) {
      const key = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      m.makeTranslation(p.getX(i), p.getY(i), p.getZ(i));
      pts.setMatrixAt(n++, m);
    }
    pts.count = n;
    this.ball.add(pts);
    // The eye: one bright point
    this.eye = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    this.eye.position.set(0, 0.15, -r * 0.92);
    const iris = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.32, 20), new THREE.MeshBasicMaterial({ color: '#1a2a08', side: THREE.DoubleSide }));
    iris.position.set(0, 0.15, -r * 0.95);
    this.ball.add(this.eye, iris);
    // The spring
    const coil = new THREE.CatmullRomCurve3(
      Array.from({ length: 49 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2 * 4;
        return new THREE.Vector3(Math.cos(a) * 0.42, i / 48, Math.sin(a) * 0.42);
      }),
    );
    this.spring = new THREE.Mesh(new THREE.TubeGeometry(coil, 160, 0.07, 6), new THREE.MeshStandardMaterial({ color: '#9aa3ad', metalness: 0.9, roughness: 0.25 }));
    this.spring.castShadow = true;
    this.root.add(this.ball, this.spring, this.light);

    // Its shadow before a slam: a dark disc with a red edge
    this.shadow = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.45, depthWrite: false }));
    const edge = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.4, 32), new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.9, depthWrite: false }));
    for (const o of [disc, edge]) o.rotation.x = -Math.PI / 2;
    this.shadow.add(disc, edge);
    this.shadow.visible = false;

    for (let i = 0; i < WAVES; i++) {
      const w = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 1, 64),
        new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      w.rotation.x = -Math.PI / 2;
      w.visible = false;
      this.waves.push(w);
      scene.add(w);
    }
    this.root.visible = false;
    scene.add(this.root, this.shadow);
  }

  /** Pose the ball: feet on `pos`, squashed by `squash` (0..1), facing `yaw`. */
  private pose(pos: Vec3, yaw: number, squash: number, airborne: boolean): void {
    const r = VERTEX.radius;
    // The spring stretches out under it in the air and squashes flat on landing
    const springLen = airborne ? VERTEX.spring + 0.3 : VERTEX.spring - squash * 0.38;
    this.root.position.set(pos.x, pos.y, pos.z);
    this.root.rotation.y = yaw;
    this.spring.scale.set(1, Math.max(0.12, springLen), 1);
    const sy = 1 - squash * 0.3, sxz = 1 + squash * 0.18;
    this.ball.scale.set(sxz, sy, sxz);
    this.ball.position.y = Math.max(0.12, springLen) + r * sy;
  }

  /** Before the fight: the ball sits on a roof, bouncing on the spot, or hops between roofs (lead). */
  lead(pos: Vec3 | null, yaw: number, squash: number, airborne: boolean, time: number): void {
    this.root.visible = pos !== null;
    this.shadow.visible = false;
    if (!pos) return;
    this.pose(pos, yaw, squash, airborne);
    this.shellMat.emissive.set('#000000');
    this.eye.scale.setScalar(1 + Math.sin(time * 6) * 0.1);
  }

  sync(b: Boss | null, time: number): void {
    const v = b?.vertex;
    for (const w of this.waves) w.visible = false;
    if (!b || !v || b.mode === 'dormant' || b.mode === 'dead') {
      if (b?.vertex) this.root.visible = false;
      this.shadow.visible = false;
      return;
    }
    this.root.visible = true;
    const airborne = b.mode === 'bounce' && b.pos.y > v.floorY + 0.05;
    const slamHanging = b.mode === 'slam' && v.vel.y === 0 && b.t > 0.05;
    this.pose(b.pos, b.yaw, v.squash, airborne || slamHanging || b.mode === 'intro');
    // Hit: flashes white. Dying: flickers and shrinks to a single point.
    const flash = b.flash > 0;
    if (flash !== this.flashing) {
      this.flashing = flash;
      this.shellMat.emissive.set(flash ? '#ffffff' : '#000000');
    }
    if (b.mode === 'dying') {
      const k = Math.max(0.02, 1 - b.t / 2.4);
      this.ball.scale.multiplyScalar(k);
      this.spring.visible = k > 0.5;
      this.root.visible = Math.floor(time * 20) % 2 === 0 || k < 0.3;
    } else this.spring.visible = true;
    // Crack: shaking, glowing hot
    if (b.mode === 'crack') {
      this.root.position.x += (Math.random() - 0.5) * 0.12;
      this.root.position.z += (Math.random() - 0.5) * 0.12;
      this.shellMat.emissive.set('#5a7a10');
    }
    this.light.intensity = b.mode === 'crack' ? 14 : 6;
    this.shadow.visible = b.mode === 'slam' && v.vel.y === 0;
    if (this.shadow.visible) {
      this.shadow.position.set(v.target.x, v.floorY + 0.04, v.target.z);
      const pulse = 1 + Math.sin(time * 18) * 0.06;
      this.shadow.scale.setScalar(pulse);
    }
    v.waves.slice(0, WAVES).forEach((w, i) => {
      const m = this.waves[i];
      m.visible = true;
      m.position.set(w.centre.x, w.centre.y + 0.06, w.centre.z);
      // As wide as the band that hurts
      m.geometry.dispose();
      m.geometry = new THREE.RingGeometry(Math.max(0, w.r - VERTEX.waveBand), w.r + VERTEX.waveBand, 64);
      (m.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - w.r / VERTEX.waveReach);
    });
  }
}
