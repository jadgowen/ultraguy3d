// The backface of Rivet's workshop, dressed for MESH: the floor drawn as the triangles it's made of (faint,
// brightening in a ripple whenever MESH changes shape or a row of it goes up), the columns' edges glowing,
// and the trophy board on the far wall: a frame, and a hook and a plate for each lieutenant's piece, lit in
// its colour once that piece is back on it. Down each side, CULL's gallery: a raised walk with glowing edges, and
// a glass case on it for each lieutenant with a token of them inside (VERTEX's ball, EDGE's blade, FACE's hex,
// RAY's lens, NORMAL's arrow, CLIP's slices) and a banner in their colour over it on the wall; the case of the
// shape MESH is in flares. A cool light over each gallery.
import * as THREE from 'three';
import type { Box, Vec3 } from '../game/collision';
import { FORMS, type MeshShape } from '../game/meshboss';
import { MESH_COLOURS } from './meshboss';

export class WorkshopDressing {
  private readonly gridMat = new THREE.LineBasicMaterial({ color: '#b8bcff', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly columnMat = new THREE.LineBasicMaterial({ color: '#d8dcff', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly plates: THREE.MeshStandardMaterial[] = [];
  private readonly tokens: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; glass: THREE.MeshBasicMaterial; banner: THREE.MeshStandardMaterial; y: number }[] = [];
  private readonly galleryMat = new THREE.LineBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  private pulse = 0;

  constructor(
    scene: THREE.Object3D,
    arena: { x0: number; x1: number; z0: number; z1: number },
    floorY: number,
    columns: readonly Box[],
    trophies: readonly Vec3[],
    board: Box,
    galleries: readonly Box[] = [],
    cases: readonly Vec3[] = [],
    hallX: { x0: number; x1: number } = arena,
  ) {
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
    // The galleries' edges, and a light over each
    for (const g of galleries) {
      const w = g.max.x - g.min.x, h = g.max.y - g.min.y, d = g.max.z - g.min.z;
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w + 0.04, h + 0.04, d + 0.04)), this.galleryMat);
      e.position.set((g.min.x + g.max.x) / 2, (g.min.y + g.max.y) / 2, (g.min.z + g.max.z) / 2);
      scene.add(e);
    }
    for (const side of [-1, 1]) {
      const light = new THREE.PointLight('#c8d8ff', 14, 24, 1.6);
      light.position.set(side < 0 ? hallX.x0 + 1.5 : hallX.x1 - 1.5, floorY + 7, (arena.z0 + arena.z1) / 2);
      scene.add(light);
    }
    // The cases: a plinth's glass top, a token inside, a banner over it on the wall
    const glassGeo = new THREE.BoxGeometry(1.1, 0.9, 1.1);
    cases.forEach((c, i) => {
      const form = FORMS[i];
      if (!form) return;
      const colour = MESH_COLOURS[form];
      const glass = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.12, depthWrite: false });
      const g = new THREE.Mesh(glassGeo, glass);
      g.position.set(c.x, c.y + 1.1 + 0.45, c.z);
      const ge = new THREE.LineSegments(new THREE.EdgesGeometry(glassGeo), new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: 0.7 }));
      ge.position.copy(g.position);
      const mat = new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.4 });
      const token = new THREE.Mesh(tokenGeometry(form), mat);
      token.position.set(c.x, c.y + 1.1 + 0.45, c.z);
      // The banner: on the wall behind, tall, in their colour
      const wallX = c.x < 0 ? hallX.x0 + 0.02 : hallX.x1 - 0.02;
      const banner = new THREE.MeshStandardMaterial({ color: '#202028', emissive: colour, emissiveIntensity: 0.35, side: THREE.DoubleSide, roughness: 0.9 });
      const bn = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 4.2), banner);
      bn.position.set(wallX, c.y + 4.4, c.z);
      bn.rotation.y = c.x < 0 ? Math.PI / 2 : -Math.PI / 2;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 6), hookMat);
      rod.rotation.x = Math.PI / 2;
      rod.position.set(wallX + (c.x < 0 ? 0.1 : -0.1), c.y + 6.55, c.z);
      const glyph = new THREE.Mesh(tokenGeometry(form), new THREE.MeshBasicMaterial({ color: colour }));
      glyph.scale.setScalar(1.4);
      glyph.position.set(wallX + (c.x < 0 ? 0.12 : -0.12), c.y + 5.2, c.z);
      scene.add(g, ge, token, bn, rod, glyph);
      this.tokens.push({ mesh: token, mat, glass, banner, y: token.position.y });
    });
  }

  /** A ripple through the floor's lines (it changed shape; the floor's going up). */
  ripple(): void {
    this.pulse = 1;
  }

  /** `back`: the pieces on the wall (lit plates), in FORMS order; `form`: the shape MESH is in (its case flares). */
  sync(back: readonly string[], time: number, dt: number, form: MeshShape | null = null): void {
    this.galleryMat.opacity = 0.35 + Math.sin(time * 1.1) * 0.1;
    FORMS.forEach((f, i) => {
      const t = this.tokens[i];
      if (!t) return;
      const hot = f === form ? 1 : 0;
      t.mesh.rotation.y = time * (0.6 + hot * 2.4) + i;
      t.mesh.position.y = t.y + Math.sin(time * 1.5 + i) * 0.06;
      t.mat.emissiveIntensity += ((back.includes(f) ? 0.15 : 0.6 + hot * 2.2) - t.mat.emissiveIntensity) * Math.min(1, dt * 5);
      t.glass.opacity = 0.1 + hot * 0.2;
      t.banner.emissiveIntensity += ((back.includes(f) ? 0.08 : 0.3 + hot * 0.9 + Math.sin(time * 9) * 0.1 * hot) - t.banner.emissiveIntensity) * Math.min(1, dt * 5);
    });
    this.pulse = Math.max(0, this.pulse - dt * 1.5);
    this.gridMat.opacity = 0.1 + this.pulse * 0.35 + Math.sin(time * 0.8) * 0.02;
    this.columnMat.opacity = 0.4 + Math.sin(time * 1.3) * 0.1;
    FORMS.forEach((f, i) => {
      const plate = this.plates[i];
      if (plate) plate.emissiveIntensity += ((back.includes(f) ? 0.9 : 0) - plate.emissiveIntensity) * Math.min(1, dt * 3);
    });
  }
}

/** A token of each lieutenant, small enough for a case. */
function tokenGeometry(form: string): THREE.BufferGeometry {
  switch (form) {
    case 'vertex':
      return new THREE.IcosahedronGeometry(0.26, 0);
    case 'edge':
      return new THREE.BoxGeometry(0.06, 0.6, 0.16);
    case 'face':
      return new THREE.CylinderGeometry(0.28, 0.28, 0.1, 6).rotateX(Math.PI / 2);
    case 'ray':
      return new THREE.TorusGeometry(0.2, 0.06, 8, 18);
    case 'normal':
      return new THREE.ConeGeometry(0.18, 0.55, 8);
    default:
      // CLIP: a stack of slices, slipped
      return new THREE.BoxGeometry(0.42, 0.42, 0.42, 1, 3, 1).applyMatrix4(new THREE.Matrix4().makeShear(0.35, 0, 0, 0, 0, 0));
  }
}
