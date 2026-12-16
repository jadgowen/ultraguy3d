// VANTAGE's world, drawn (src/game/vantage.ts): the bridges' pieces, hanging scattered through the sky till
// you see them from the eye, then sliding back along your line of sight into place (keeping exactly the
// shape you see: forced perspective); and the eyes painted on the floor where you stand to see them.
import * as THREE from 'three';
import { type VantageSpec, pieceAt } from '../game/vantage';

const STONE = '#f4c8b8';
const EDGE = '#a87890';

function eyeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.translate(64, 64);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(0, 0, 58, 0, Math.PI * 2);
  g.stroke();
  // An eye: the lids, the iris, the pupil
  g.beginPath();
  g.moveTo(-46, 0);
  g.quadraticCurveTo(0, -42, 46, 0);
  g.quadraticCurveTo(0, 42, -46, 0);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(0, 0, 15, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Bridge {
  spec: VantageSpec;
  pieces: THREE.Mesh[];
  pad: THREE.Mesh;
  padMat: THREE.MeshBasicMaterial;
}

export class VantageMeshes {
  private readonly root = new THREE.Group();
  private readonly bridges: Bridge[] = [];
  private readonly geo = new THREE.BoxGeometry(1, 1, 1);
  private readonly edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
  private readonly mat = new THREE.MeshStandardMaterial({ color: STONE, roughness: 0.6 });
  private readonly edgeMat = new THREE.LineBasicMaterial({ color: EDGE });
  private readonly tex = eyeTexture();

  constructor(scene: THREE.Object3D, specs: readonly VantageSpec[]) {
    scene.add(this.root);
    for (const spec of specs) {
      const pieces = spec.bridge.map(() => {
        const m = new THREE.Mesh(this.geo, this.mat);
        m.receiveShadow = true;
        m.add(new THREE.LineSegments(this.edgeGeo, this.edgeMat));
        this.root.add(m);
        return m;
      });
      const padMat = new THREE.MeshBasicMaterial({ map: this.tex, color: '#ff8ab8', transparent: true, opacity: 0.8, depthWrite: false });
      const w = Math.max(spec.pad.max.x - spec.pad.min.x, spec.pad.max.z - spec.pad.min.z) * 1.1;
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, w), padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set((spec.pad.min.x + spec.pad.max.x) / 2, spec.pad.max.y + 0.03, (spec.pad.min.z + spec.pad.max.z) / 2);
      this.root.add(pad);
      this.bridges.push({ spec, pieces, pad, padMat });
    }
  }

  /** `t`: each bridge's progress (-1 scattered, 0..1 sliding into place); `on`: the pad you're on. */
  sync(t: readonly number[], time: number): void {
    this.bridges.forEach((b, i) => {
      const k = Math.max(0, t[i] ?? -1);
      b.pieces.forEach((m, j) => {
        const box = pieceAt(b.spec, j, k);
        m.position.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2);
        m.scale.set(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z);
        // Scattered, they bob a hair (they're not anything yet); in place, still
        if (t[i] < 0) m.position.y += Math.sin(time * 0.9 + j * 1.7) * 0.012 * m.scale.x;
        // (No shadows till they're real: a shadow on the floor would give it away)
        m.castShadow = t[i] >= 1;
      });
      // The eye: glowing while there's something to see from it; spent once it's seen
      b.padMat.opacity = t[i] < 0 ? 0.55 + 0.3 * Math.sin(time * 2.5) : 0.18;
    });
  }

  dispose(): void {
    this.root.removeFromParent();
    this.geo.dispose();
    this.edgeGeo.dispose();
    this.mat.dispose();
    this.edgeMat.dispose();
    this.tex.dispose();
    for (const b of this.bridges) {
      b.pad.geometry.dispose();
      b.padMat.dispose();
    }
  }
}
