// NORMAL's gravity bands, drawn (Mission 6's walkways: src/game/drift.ts). Each is a faint violet volume of
// air; under a band that pushes along, a strip of chevrons on the deck pointing the way it pushes and
// running that way; up a lift, chevrons up all four sides, running up, and a ring at its foot. Lit: bright,
// the chevrons running; about to come on: flickering; dark: hardly there, so you can see it's waiting.
import * as THREE from 'three';
import { type DriftSpec, driftState } from '../game/drift';
import { beat } from './calm';

const VIOLET = '#b07aff';

/** A chevron, pointing up the texture (+v), on clear. */
function chevrons(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(12, 44);
  g.lineTo(32, 22);
  g.lineTo(52, 44);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Band {
  spec: DriftSpec;
  arrows: THREE.MeshBasicMaterial;
  tex: THREE.Texture;
  air: THREE.MeshBasicMaterial;
  speed: number;
  glow: number;
}

export class DriftMeshes {
  private readonly bands: Band[] = [];

  constructor(root: THREE.Object3D, drifts: readonly DriftSpec[]) {
    const base = chevrons();
    for (const d of drifts) {
      const b = d.box;
      const w = b.max.x - b.min.x, h = b.max.y - b.min.y, dz = b.max.z - b.min.z;
      const tex = base.clone();
      tex.needsUpdate = true;
      const arrows = new THREE.MeshBasicMaterial({ map: tex, color: VIOLET, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const air = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const g = new THREE.Group();
      g.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
      root.add(g);
      const lift = d.push.y > 0;
      if (lift) {
        // Up all four sides, and a ring at the walkway's level (where you step in): the column's foot
        tex.repeat.set(Math.max(1, Math.round(w / 1.2)), Math.round(h / 1.2));
        for (const [x, z, yaw, len] of [[0, dz / 2, 0, w], [0, -dz / 2, Math.PI, w], [w / 2, 0, Math.PI / 2, dz], [-w / 2, 0, -Math.PI / 2, dz]] as const) {
          const side = new THREE.Mesh(new THREE.PlaneGeometry(len, h), arrows);
          side.position.set(x, 0, z);
          side.rotation.y = yaw;
          g.add(side);
        }
        const ring = new THREE.Mesh(new THREE.RingGeometry(Math.min(w, dz) / 2 - 0.25, Math.min(w, dz) / 2, 4, 1), air);
        ring.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
        ring.scale.setScalar(Math.SQRT2);
        ring.position.y = -h / 2 + (0 - b.min.y) + 0.05;
        g.add(ring);
      } else {
        // On the deck under it (the band's floor, or the walkway's), pointing the way it pushes
        const along = Math.abs(d.push.x) > Math.abs(d.push.z) ? w : dz;
        const across = along === w ? dz : w;
        tex.repeat.set(Math.max(1, Math.round(across / 1.5)), Math.round(along / 1.5));
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(across, along), arrows);
        strip.rotation.order = 'YXZ';
        strip.rotation.y = Math.atan2(-d.push.x, -d.push.z);
        strip.rotation.x = -Math.PI / 2;
        strip.position.y = -h / 2 + Math.max(0, -b.min.y) + 0.03;
        g.add(strip);
        const vol = new THREE.Mesh(new THREE.BoxGeometry(w, h, dz), air);
        g.add(vol);
      }
      const speed = Math.hypot(d.push.x, d.push.y, d.push.z);
      this.bands.push({ spec: d, arrows, tex, air, speed, glow: 0 });
    }
  }

  sync(time: number, dt: number): void {
    for (const b of this.bands) {
      const s = driftState(b.spec, time);
      const want = s === 'on' ? 1 : s === 'warn' ? (beat(time, 12) % 2 ? 0.7 : 0.15) : 0.08;
      b.glow += (want - b.glow) * Math.min(1, dt * (s === 'warn' ? 30 : 8));
      b.arrows.opacity = 0.15 + b.glow * 0.7;
      b.air.opacity = b.spec.push.y > 0 ? 0.25 + b.glow * 0.35 : b.glow * 0.03;
      // The chevrons run the way it pushes (only while lit)
      if (s === 'on') b.tex.offset.y -= (b.speed / 1.5) * dt;
    }
  }
}
