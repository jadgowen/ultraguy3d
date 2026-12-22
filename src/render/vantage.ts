// VANTAGE's world, drawn (src/game/vantage.ts): the bridges' pieces, hanging scattered through the sky till
// you see them from the eye, then sliding back along your line of sight into place (keeping exactly the
// shape you see: forced perspective); and the eyes painted on the floor where you stand to see them. Watched
// stones (pale blue) and shy ones (rose): solid stone while they're there, a faint outline when they're not.
import * as THREE from 'three';
import { type GazeSpec, type VantageSpec, pieceAt } from '../game/vantage';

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
  /** Watched and shy stones: each one's mesh, and how solid it looks now (eased). */
  private readonly stones: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; edge: THREE.LineBasicMaterial; k: number }[][] = [];

  constructor(scene: THREE.Object3D, specs: readonly VantageSpec[], private readonly gazes: readonly GazeSpec[] = []) {
    scene.add(this.root);
    for (const g of gazes) {
      const colour = g.shy ? '#f0a0c8' : '#a8d8f8';
      this.stones.push(g.stones.map((b) => {
        const mat = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.5, emissive: colour, emissiveIntensity: 0.15, transparent: true, opacity: 1 });
        const edge = new THREE.LineBasicMaterial({ color: g.shy ? '#b04880' : '#3a78b0', transparent: true, opacity: 1 });
        const mesh = new THREE.Mesh(this.geo, mat);
        mesh.add(new THREE.LineSegments(this.edgeGeo, edge));
        mesh.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
        mesh.scale.set(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
        mesh.receiveShadow = true;
        this.root.add(mesh);
        return { mesh, mat, edge, k: g.shy ? 1 : 0 };
      }));
    }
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

  /** `t`: each bridge's progress (-1 scattered, 0..1 sliding into place); `gaze`: each stone there or not. */
  sync(t: readonly number[], time: number, gaze: readonly (readonly boolean[])[] = [], dt = 0, tiled = false): void {
    this.stones.forEach((row, g) => row.forEach((st, i) => {
      // (its court's tiles: only in their act)
      if (this.gazes[g].act) {
        st.mesh.visible = tiled;
        if (!tiled) return;
      }
      const on = gaze[g]?.[i] ?? false;
      st.k = on ? 1 : Math.max(0, st.k - dt * 6);
      if (on && st.k < 1) st.k = 1;
      // There: solid stone. Not there: a ghost of its outline, so you know where it would be
      st.mat.opacity = 0.08 + 0.92 * st.k;
      st.mat.depthWrite = st.k > 0.5;
      st.edge.opacity = 0.35 + 0.65 * st.k;
      st.mesh.castShadow = st.k > 0.5;
    }));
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
    for (const row of this.stones) for (const st of row) {
      st.mat.dispose();
      st.edge.dispose();
    }
  }
}
