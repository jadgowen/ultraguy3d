// The range, drawn: round red-and-white targets that turn to face you (armoured ones have a thick steel
// rim), faint where they'll come up while the range isn't running, and popping up when it starts; and the
// board at the foot of the ramp, with the times to beat (bronze, silver, gold), and the best and its medal.
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import type { Level } from '../game/level';
import { RANGE, type RangeState, medalFor } from '../game/range';

const RED = new THREE.MeshStandardMaterial({ color: '#e83a3a', emissive: '#401010', roughness: 0.5 });
const WHITE = new THREE.MeshStandardMaterial({ color: '#f4f0e8', emissive: '#202020', roughness: 0.5 });
const STEEL = new THREE.MeshStandardMaterial({ color: '#9aa3ad', metalness: 0.8, roughness: 0.3 });
const GHOST = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, depthWrite: false });

export class RangeMeshes {
  private readonly targets: { g: THREE.Group; face: THREE.Group; ghost: THREE.Mesh; was: boolean; pop: number }[] = [];
  private readonly boardTex: THREE.CanvasTexture;
  private readonly canvas = document.createElement('canvas');
  private shownBest: number | null | undefined;

  constructor(root: THREE.Object3D, level: Level) {
    const r = RANGE.radius;
    for (const spot of level.range ?? []) {
      const g = new THREE.Group();
      g.position.set(spot.pos.x, spot.pos.y, spot.pos.z);
      const face = new THREE.Group();
      // Rings, outside in: red, white, red, white, a red bull (each a little in front of the last)
      [1, 0.8, 0.6, 0.4, 0.2].forEach((k, i) => {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(r * k, 24), i % 2 ? WHITE : RED);
        disc.position.z = 0.02 + i * 0.004;
        face.add(disc);
      });
      const back = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.04, 24), WHITE);
      back.rotation.x = Math.PI / 2;
      face.add(back);
      if (spot.blade) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.07, 8, 24), STEEL);
        rim.position.z = 0.03;
        face.add(rim);
      }
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), STEEL);
      stand.position.y = -r - 0.3;
      face.add(stand);
      face.traverse((o) => { o.castShadow = true; });
      const ghost = new THREE.Mesh(new THREE.CircleGeometry(r, 24), GHOST);
      g.add(face, ghost);
      root.add(g);
      this.targets.push({ g, face, ghost, was: false, pop: 1 });
    }

    // The board: a post and a sign, at the range's interact
    this.canvas.width = 512;
    this.canvas.height = 256;
    this.boardTex = new THREE.CanvasTexture(this.canvas);
    this.boardTex.colorSpace = THREE.SRGBColorSpace;
    const at = level.interacts?.find((i) => i.id === 'range')?.pos;
    if (at) {
      const board = new THREE.Group();
      const sign = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 0.06), [STEEL, STEEL, STEEL, STEEL, new THREE.MeshBasicMaterial({ map: this.boardTex }), STEEL]);
      sign.position.y = 1.95;
      board.add(sign);
      for (const x of [-0.95, 0.95]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.1), STEEL);
        post.position.set(x, 0.75, -0.02);
        board.add(post);
      }
      board.position.set(at.x, at.y, at.z);
      // Facing back up the ramp, toward the Hauler
      board.rotation.y = Math.PI;
      board.traverse((o) => { o.castShadow = true; });
      root.add(board);
    }
    this.drawBoard(null);
  }

  private drawBoard(best: number | null): void {
    const c = this.canvas.getContext('2d');
    if (!c) return;
    c.fillStyle = '#1a2440';
    c.fillRect(0, 0, 512, 256);
    c.strokeStyle = '#e83a3a';
    c.lineWidth = 14;
    c.strokeRect(7, 7, 498, 242);
    c.textAlign = 'center';
    c.fillStyle = '#ffd23f';
    c.font = 'bold 64px monospace';
    c.fillText('THE RANGE', 256, 80);
    // The times to beat, bronze to gold, each ticked once it's had
    const have = medalFor(best);
    const order = [...RANGE.medals].reverse();
    c.font = 'bold 30px monospace';
    order.forEach((m, i) => {
      const x = 96 + i * 160;
      const got = have !== null && m.time >= have.time;
      c.fillStyle = m.colour;
      c.globalAlpha = got ? 1 : 0.55;
      c.beginPath();
      c.arc(x - 44, 138, 12, 0, Math.PI * 2);
      if (got) c.fill();
      else {
        c.lineWidth = 4;
        c.strokeStyle = m.colour;
        c.stroke();
      }
      c.textAlign = 'left';
      c.fillText(`${m.time}s`, x - 24, 149);
    });
    c.globalAlpha = 1;
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    c.font = 'bold 34px monospace';
    c.fillText(best === null ? 'NO BEST TIME YET' : `BEST ${best.toFixed(2)}s${have ? ` · ${have.name}` : ''}`, 256, 212);
    this.boardTex.needsUpdate = true;
  }

  /** `eye`: where you're looking from (the targets turn to you). */
  sync(r: RangeState | null, best: number | null, eye: Vec3, dt: number): void {
    if (best !== this.shownBest) {
      this.shownBest = best;
      this.drawBoard(best);
    }
    if (!r) return;
    r.targets.forEach((t, i) => {
      const m = this.targets[i];
      if (!m) return;
      if (t.up && !m.was) m.pop = -i * 0.05; // up they come, one after another
      m.was = t.up;
      m.pop = Math.min(1, m.pop + dt * 4);
      const k = Math.max(0, m.pop);
      m.face.visible = t.up;
      m.face.scale.setScalar(t.up ? 0.2 + 0.8 * k * k * (3 - 2 * k) : 1);
      m.ghost.visible = !r.running; // where they'll be
      m.g.lookAt(eye.x, m.g.position.y, eye.z);
    });
  }
}
