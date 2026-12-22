// A heavy's attacks, drawn (src/game/enemies.ts HEAVY): its beam, a hot white-orange bar from its hip cannon to the
// first wall, knee high, with a line scorched over the floor under it as it sweeps; aiming, a thin flickering
// sight line where the sweep will start. Its slams' rings: a band of orange light running out over the floor.
import * as THREE from 'three';
import { type Enemy, HEAVY, heavyBeamFrom } from '../game/enemies';
import { beat, throb } from './calm';

const BEAM_CORE = new THREE.MeshBasicMaterial({ color: '#fff4e0', transparent: true, opacity: 0.95, depthWrite: false });
const BEAM_GLOW = new THREE.MeshBasicMaterial({ color: '#ff6a1f', transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
const SIGHT = new THREE.MeshBasicMaterial({ color: '#ff4020', transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
const RING = new THREE.MeshBasicMaterial({ color: '#ff8a3a', transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });

interface Fx {
  beam: THREE.Group;
  sight: THREE.Mesh;
  rings: THREE.Mesh[];
}

export class HeavyFx {
  private readonly fx = new Map<Enemy, Fx>();
  private readonly bar = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.5);
  private readonly band = new THREE.CylinderGeometry(1, 1, HEAVY.slam.height, 48, 1, true).translate(0, HEAVY.slam.height / 2, 0);

  constructor(private readonly scene: THREE.Object3D) {}

  sync(enemies: readonly Enemy[], time: number): void {
    const seen = new Set<Enemy>();
    for (const e of enemies) {
      if (e.kind !== 'heavy') continue;
      seen.add(e);
      const f = this.fx.get(e) ?? this.make(e);
      const live = e.alive;
      // The beam
      const sweeping = live && e.state === 'sweep' && e.beamYaw !== undefined;
      f.beam.visible = sweeping;
      if (sweeping) {
        const o = heavyBeamFrom(e);
        f.beam.position.set(o.x, o.y, o.z);
        f.beam.rotation.set(0, e.beamYaw!, 0);
        const len = e.beamLen ?? HEAVY.beam.range;
        const flick = 1 + throb(time, 60) * 0.15;
        f.beam.children[0].scale.set(0.06 * flick, 0.06 * flick, len);
        f.beam.children[1].scale.set(0.22 * flick, 0.22 * flick, len);
        f.beam.children[2].scale.set(0.5, 1, len);
        f.beam.children[2].position.y = -HEAVY.beam.height + 0.02;
      }
      // Aiming: the sight line, flickering, where the sweep will start (straight at you, near enough)
      const aiming = live && e.state === 'aim';
      f.sight.visible = aiming && beat(time, 20) % 2 === 0;
      if (aiming) {
        const o = heavyBeamFrom(e);
        f.sight.position.set(o.x, o.y, o.z);
        f.sight.rotation.set(0, e.yaw, 0);
        f.sight.scale.set(0.02, 0.02, HEAVY.beam.range);
      }
      // The rings
      const rings = e.rings ?? [];
      while (f.rings.length < rings.length) {
        const m = new THREE.Mesh(this.band, RING.clone());
        this.scene.add(m);
        f.rings.push(m);
      }
      f.rings.forEach((m, k) => {
        const r = rings[k];
        m.visible = !!r;
        if (!r) return;
        m.position.set(r.x, r.y + 0.02, r.z);
        m.scale.set(r.r, 1, r.r);
        (m.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - r.r / HEAVY.slam.reach) + 0.1;
      });
    }
    for (const [e, f] of this.fx) {
      if (seen.has(e)) continue;
      this.scene.remove(f.beam, f.sight, ...f.rings);
      this.fx.delete(e);
    }
  }

  private make(e: Enemy): Fx {
    const beam = new THREE.Group();
    beam.add(new THREE.Mesh(this.bar, BEAM_CORE), new THREE.Mesh(this.bar, BEAM_GLOW));
    const scorch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5), SIGHT);
    beam.add(scorch);
    beam.visible = false;
    const sight = new THREE.Mesh(this.bar, SIGHT);
    sight.visible = false;
    this.scene.add(beam, sight);
    const f = { beam, sight, rings: [] };
    this.fx.set(e, f);
    return f;
  }
}
