// Arcs of lightning: a jagged line from one point to another that crackles (its kinks jump about every frame)
// and fades. The walker's shell bursting throws one into each thing it hits (src/main.ts, 'shellBurst').
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';

const KINKS = 9;
const LIFE = 0.35;

interface Arc {
  line: THREE.Line;
  glow: THREE.Line;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
}

interface Dome {
  mesh: THREE.Mesh;
  shell: THREE.LineSegments;
  radius: number;
  t: number;
}

const DOME_LIFE = 0.45;

export class Arcs {
  private readonly arcs: Arc[] = [];
  private next = 0;
  /** A burst's dome: a ball of light swelling to its reach in a moment, a crackling cage of lines round it. */
  private readonly domes: Dome[] = [];
  private nextDome = 0;

  constructor(scene: THREE.Object3D, count = 40) {
    for (let i = 0; i < 4; i++) {
      const mesh = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1, 2),
        new THREE.MeshBasicMaterial({ color: '#9fe0ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      const shell = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1, 1)),
        new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      mesh.visible = shell.visible = false;
      scene.add(mesh, shell);
      this.domes.push({ mesh, shell, radius: 1, t: DOME_LIFE });
    }
    for (let i = 0; i < count; i++) {
      const make = (colour: string, opacity: number) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((KINKS + 1) * 3), 3));
        const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
        line.frustumCulled = false;
        line.visible = false;
        scene.add(line);
        return line;
      };
      this.arcs.push({ line: make('#ffffff', 1), glow: make('#7fd8ff', 0.6), from: new THREE.Vector3(), to: new THREE.Vector3(), t: LIFE });
    }
  }

  /** A burst at `at`, reaching `radius`. */
  dome(at: Vec3, radius: number): void {
    const d = this.domes[this.nextDome];
    this.nextDome = (this.nextDome + 1) % this.domes.length;
    d.mesh.position.set(at.x, at.y, at.z);
    d.shell.position.set(at.x, at.y, at.z);
    d.radius = radius;
    d.t = 0;
  }

  /** An arc from `a` to `b`. */
  strike(a: Vec3, b: Vec3): void {
    const arc = this.arcs[this.next];
    this.next = (this.next + 1) % this.arcs.length;
    arc.from.set(a.x, a.y, a.z);
    arc.to.set(b.x, b.y, b.z);
    arc.t = 0;
  }

  update(dt: number): void {
    for (const d of this.domes) {
      d.t += dt;
      const on = d.t < DOME_LIFE;
      d.mesh.visible = d.shell.visible = on;
      if (!on) continue;
      const k = d.t / DOME_LIFE;
      // Out to its reach fast, then it hangs there fading; the cage jitters
      const r = d.radius * (1 - (1 - Math.min(1, k * 3)) ** 3);
      d.mesh.scale.setScalar(r * 0.92);
      d.shell.scale.setScalar(r * (1 + (Math.random() - 0.5) * 0.06));
      d.shell.rotation.set(Math.random() * 6, Math.random() * 6, 0);
      (d.mesh.material as THREE.MeshBasicMaterial).opacity = 0.45 * (1 - k) ** 1.5;
      (d.shell.material as THREE.LineBasicMaterial).opacity = 0.9 * (1 - k);
    }
    for (const arc of this.arcs) {
      arc.t += dt;
      const on = arc.t < LIFE;
      arc.line.visible = arc.glow.visible = on;
      if (!on) continue;
      // Kinks off the straight line, biggest in the middle, new ones every frame: it crackles
      const len = arc.from.distanceTo(arc.to);
      const jag = Math.min(1.4, len * 0.14);
      for (const [line, spread] of [[arc.line, 1], [arc.glow, 1.3]] as const) {
        const pos = line.geometry.attributes.position as THREE.BufferAttribute;
        for (let k = 0; k <= KINKS; k++) {
          const f = k / KINKS;
          const off = k === 0 || k === KINKS ? 0 : jag * spread * Math.sin(f * Math.PI);
          pos.setXYZ(
            k,
            arc.from.x + (arc.to.x - arc.from.x) * f + (Math.random() - 0.5) * off,
            arc.from.y + (arc.to.y - arc.from.y) * f + (Math.random() - 0.5) * off,
            arc.from.z + (arc.to.z - arc.from.z) * f + (Math.random() - 0.5) * off,
          );
        }
        pos.needsUpdate = true;
        (line.material as THREE.LineBasicMaterial).opacity = (line === arc.line ? 1 : 0.6) * (1 - arc.t / LIFE);
      }
    }
  }
}
