// The double jump's kick off the air: under his boots a ring of light bursts out flat (two: a bright thin one
// racing out, a softer wide one behind it) and a short jet of light fires down from where his feet were. In
// the Spring Boots' lime, as his boots flash. The sword dash borrows it: a ring of the blade's red, no jet.
import * as THREE from 'three';

/** Seconds the burst lasts, and how far its rings reach (m). */
export const AIR_BURST = { time: 0.4, reach: 2.4, jetTime: 0.22, jetLength: 1.3 };

const COLOUR = '#b8ff3a';

interface Burst {
  rings: THREE.Mesh[];
  ringMats: THREE.MeshBasicMaterial[];
  jet: THREE.Mesh;
  jetMat: THREE.MeshBasicMaterial;
  t: number;
  reach: number;
  withJet: boolean;
}

/** How a burst looks: its colour, how far its rings reach (m), and whether it fires a jet down. */
export interface BurstLook {
  colour?: string;
  reach?: number;
  jet?: boolean;
  /** Stood upright, facing along this heading (radians, as atan2(x, z)), not flat: a ring he bursts through. */
  facing?: number;
}

export class AirBursts {
  private readonly bursts: Burst[] = [];

  constructor(scene: THREE.Object3D) {
    const thin = new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2);
    const wide = new THREE.RingGeometry(0.55, 1, 64).rotateX(-Math.PI / 2);
    // A cone with its point up at his feet, opening downwards (a unit long), so it scales to the jet
    const jet = new THREE.ConeGeometry(0.22, 1, 24, 1, true).rotateX(Math.PI).translate(0, -0.5, 0);
    const mat = (o: number) => new THREE.MeshBasicMaterial({ color: COLOUR, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const ringMats = [mat(0), mat(0)];
      const rings = [new THREE.Mesh(thin, ringMats[0]), new THREE.Mesh(wide, ringMats[1])];
      const jetMat = mat(0);
      const b: Burst = { rings, ringMats, jet: new THREE.Mesh(jet, jetMat), jetMat, t: 1, reach: AIR_BURST.reach, withJet: true };
      for (const m of [...rings, b.jet]) {
        m.visible = false;
        m.renderOrder = 2;
        scene.add(m);
      }
      this.bursts.push(b);
    }
  }

  /** At his feet, as he kicks off (or, looking otherwise, round him as he cuts). */
  start(at: { x: number; y: number; z: number }, look: BurstLook = {}): void {
    const b = this.bursts.reduce((a, c) => (c.t > a.t ? c : a)); // (the oldest goes, if they're all running)
    b.t = 0;
    b.reach = look.reach ?? AIR_BURST.reach;
    b.withJet = look.jet ?? true;
    for (const m of [...b.ringMats, b.jetMat]) m.color.set(look.colour ?? COLOUR);
    for (const r of b.rings) r.rotation.set(look.facing === undefined ? 0 : Math.PI / 2, look.facing ?? 0, 0, 'YXZ');
    for (const m of [...b.rings, b.jet]) m.position.set(at.x, at.y, at.z);
  }

  /** Whether any is showing (for tests). */
  get showing(): boolean {
    return this.bursts.some((b) => b.t < 1);
  }

  update(dt: number): void {
    for (const b of this.bursts) {
      b.t = Math.min(1, b.t + dt / AIR_BURST.time);
      const on = b.t < 1;
      for (const m of [...b.rings, b.jet]) m.visible = on;
      if (!on) continue;
      const out = 1 - Math.pow(1 - b.t, 3); // (fast out, easing to its reach)
      const fade = 1 - b.t * b.t;
      b.rings[0].scale.setScalar(Math.max(0.05, b.reach * out));
      b.rings[1].scale.setScalar(Math.max(0.05, b.reach * 0.7 * Math.min(1, out * 1.15)));
      b.ringMats[0].opacity = 1 * fade;
      b.ringMats[1].opacity = 0.35 * fade;
      // The jet: shot down at once, thinning and fading quicker
      const j = Math.min(1, (b.t * AIR_BURST.time) / AIR_BURST.jetTime);
      b.jet.visible = b.withJet && j < 1;
      b.jet.scale.set(1 - j * 0.6, AIR_BURST.jetLength * (0.4 + 0.6 * Math.sqrt(j)), 1 - j * 0.6);
      b.jetMat.opacity = 0.75 * (1 - j);
    }
  }
}
