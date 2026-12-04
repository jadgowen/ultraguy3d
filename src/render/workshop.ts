// The backface of Rivet's workshop, dressed for MESH: the floor drawn as the triangles it's made of (faint,
// brightening in a ripple whenever MESH changes shape or a row of it goes up), the columns' edges glowing,
// and the trophy board on the far wall: a frame, and a hook and a plate for each lieutenant's piece, lit in
// its colour once that piece is back on it.
import * as THREE from 'three';
import type { Box, Vec3 } from '../game/collision';
import { FORMS } from '../game/meshboss';
import { MESH_COLOURS } from './meshboss';

export class WorkshopDressing {
  private readonly gridMat = new THREE.LineBasicMaterial({ color: '#b8bcff', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly columnMat = new THREE.LineBasicMaterial({ color: '#d8dcff', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly plates: THREE.MeshStandardMaterial[] = [];
  private pulse = 0;

  constructor(scene: THREE.Object3D, arena: { x0: number; x1: number; z0: number; z1: number }, floorY: number, columns: readonly Box[], trophies: readonly Vec3[], board: Box) {
    // The floor's triangles (2 m squares, each cut corner to corner)
    const pts: number[] = [];
    const y = floorY + 0.02;
    for (let x = arena.x0; x <= arena.x1; x += 2) pts.push(x, y, arena.z0, x, y, arena.z1);
    for (let z = arena.z0; z <= arena.z1; z += 2) pts.push(arena.x0, y, z, arena.x1, y, z);
    for (let x = arena.x0; x < arena.x1; x += 2) {
      for (let z = arena.z0; z < arena.z1; z += 2) {
        if (((x - arena.x0) / 2 + (z - arena.z0) / 2) % 2 === 0) pts.push(x, y, z, x + 2, y, z + 2);
        else pts.push(x + 2, y, z, x, y, z + 2);
      }
    }
    const grid = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)), this.gridMat);
    grid.frustumCulled = false;
    scene.add(grid);
    // The columns' edges
    for (const c of columns) {
      const w = c.max.x - c.min.x, h = c.max.y - c.min.y, d = c.max.z - c.min.z;
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.04, h + 0.04, d + 0.04)), this.columnMat);
      e.position.set((c.min.x + c.max.x) / 2, (c.min.y + c.max.y) / 2, (c.min.z + c.max.z) / 2);
      scene.add(e);
    }
    // The trophy board: a frame round it, a hook and a plate for each piece
    const bw = board.max.x - board.min.x, bh = board.max.y - board.min.y;
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(bw + 0.2, bh + 0.2, 0.4)), new THREE.LineBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.6 }));
    frame.position.set((board.min.x + board.max.x) / 2, (board.min.y + board.max.y) / 2, board.max.z);
    scene.add(frame);
    const hookMat = new THREE.MeshStandardMaterial({ color: '#4a4a54', metalness: 0.8, roughness: 0.3 });
    trophies.forEach((t, i) => {
      const plate = new THREE.MeshStandardMaterial({ color: '#30303a', emissive: MESH_COLOURS[FORMS[i]], emissiveIntensity: 0, roughness: 0.6 });
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 0.06), plate);
      p.position.set(t.x, t.y - 1.1, board.max.z + 0.03);
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 6, 12, Math.PI), hookMat);
      hook.position.set(t.x, t.y + 0.45, board.max.z + 0.12);
      hook.rotation.z = Math.PI;
      scene.add(p, hook);
      this.plates.push(plate);
    });
  }

  /** A ripple through the floor's lines (it changed shape; the floor's going up). */
  ripple(): void {
    this.pulse = 1;
  }

  /** `back`: the pieces on the wall (lit plates), in FORMS order. */
  sync(back: readonly string[], time: number, dt: number): void {
    this.pulse = Math.max(0, this.pulse - dt * 1.5);
    this.gridMat.opacity = 0.1 + this.pulse * 0.35 + Math.sin(time * 0.8) * 0.02;
    this.columnMat.opacity = 0.4 + Math.sin(time * 1.3) * 0.1;
    FORMS.forEach((f, i) => {
      const plate = this.plates[i];
      if (plate) plate.emissiveIntensity += ((back.includes(f) ? 0.9 : 0) - plate.emissiveIntensity) * Math.min(1, dt * 3);
    });
  }
}
