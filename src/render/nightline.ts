// The night line, drawn round its blocks (src/levels/nightline.ts): a lamp on each of its bents' legs (warm, so the
// rails catch the light), red warning lights blinking on its barriers (and a glowing stripe across each, so you see
// them coming in the dark); and, on any stage, a chaser's bomb's warning ring on the rail where it'll burst.
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import type { Block } from '../game/level';

const LAMP = '#ffc870';
const WARN = '#ff3a2a';

export class NightLine {
  private readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly blinks: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Object3D, blocks: readonly Block[]) {
    scene.add(this.root);
    const lampMat = this.mat(new THREE.MeshBasicMaterial({ color: LAMP }));
    const haloMat = this.mat(new THREE.MeshBasicMaterial({ color: LAMP, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
    const poleMat = this.mat(new THREE.MeshStandardMaterial({ color: '#3a4058', roughness: 0.6, metalness: 0.7 }));
    this.blinks = this.mat(new THREE.MeshBasicMaterial({ color: WARN })) as THREE.MeshBasicMaterial;
    const stripe = this.mat(new THREE.MeshBasicMaterial({ color: '#ff8a20' }));
    const head = this.geo(new THREE.SphereGeometry(0.22, 10, 8));
    const halo = this.geo(new THREE.SphereGeometry(0.9, 12, 8));
    const pole = this.geo(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6));
    const blink = this.geo(new THREE.BoxGeometry(0.22, 0.14, 0.22));
    for (const b of blocks) {
      // A bent's leg (a girder wall, tall and thin): a lamp on a pole off its top
      if (b.kind === 'wall' && b.look === 'girder' && b.max.y - b.min.y > 10 && b.max.x - b.min.x < 1.2) {
        const x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2;
        const p = new THREE.Mesh(pole, poleMat);
        p.position.set(x, b.max.y + 1.1, z);
        const h = new THREE.Mesh(head, lampMat);
        h.position.set(x, b.max.y + 2.3, z);
        const g = new THREE.Mesh(halo, haloMat);
        g.position.copy(h.position);
        g.renderOrder = 4;
        this.root.add(p, h, g);
      }
      if (!b.crash) continue;
      // A barrier: a glowing stripe along its face, warning lights on its top corners
      const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
      const s = new THREE.Mesh(this.geo(new THREE.BoxGeometry(w + 0.04, 0.12, d + 0.04)), stripe);
      s.position.set((b.min.x + b.max.x) / 2, b.max.y - 0.2, (b.min.z + b.max.z) / 2);
      this.root.add(s);
      for (const x of [b.min.x + 0.15, b.max.x - 0.15]) {
        const k = new THREE.Mesh(blink, this.blinks);
        k.position.set(x, b.max.y + 0.07, (b.min.z + b.max.z) / 2);
        this.root.add(k);
      }
    }
  }

  sync(time: number): void {
    this.blinks.color.set(Math.sin(time * 7) > 0 ? WARN : '#5a1010');
  }

  private geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }
  private mat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
  }
}

/** A chaser's bomb, coming down: a red ring on the rail where it'll burst, tightening as it falls. */
export class BlastMarks {
  private readonly rings: THREE.Mesh[] = [];
  private readonly geo = new THREE.RingGeometry(1.7, 2.4, 32);
  private readonly mat = new THREE.MeshBasicMaterial({ color: WARN, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });

  constructor(private readonly scene: THREE.Object3D) {}

  sync(marks: readonly { mark?: Vec3; life: number }[], time: number): void {
    const list = marks.filter((m) => m.mark);
    while (this.rings.length < list.length) {
      const r = new THREE.Mesh(this.geo, this.mat);
      r.rotation.x = -Math.PI / 2;
      r.renderOrder = 5;
      this.scene.add(r);
      this.rings.push(r);
    }
    this.rings.forEach((r, i) => {
      const m = list[i];
      r.visible = !!m;
      if (!m) return;
      r.position.set(m.mark!.x, m.mark!.y + 0.15, m.mark!.z);
      r.scale.setScalar(0.55 + Math.min(1, m.life) * 0.6 + Math.sin(time * 18) * 0.05);
    });
  }

  dispose(): void {
    for (const r of this.rings) r.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
  }
}
