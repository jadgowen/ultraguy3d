// What's round the way through the back of everything (Mission 8): not grey chunks adrift in a void, but
// the back of the world, like the back of a stage set. Every edge showing.
//  - Both sides, all the way: flats (the world's walls, seen from behind: plain grey boards, nothing
//    painted on this side), in ranks, taller further out, each propped on a brace or two down to a
//    weight on the back of the world's floor, a long grey ledge under them. None nearer than `clear`.
//  - Overhead: the world's underside, a grey ceiling with its grid showing. The upside-down copies of
//    places hang from it, and rods come down from it to the copies that hang lower (`hangs`).
//  - Across both ends, a last rank of flats, so there's no looking out.
import * as THREE from 'three';

export interface BackfacePlan {
  /** How far out from the middle (x = 0) nothing stands. */
  clear: number;
  /** The ceiling's height. */
  ceiling: number;
  /** The tops of things hung lower: a rod from each up to the ceiling. */
  hangs: { x: number; y: number; z: number }[];
}

const GREYS = ['#6c6c76', '#74747e', '#62626c', '#7e7e88', '#5a5a64'];
const FLOOR_Y = -16;

export function buildBackface(root: THREE.Object3D, lo: THREE.Vector3, hi: THREE.Vector3, plan: BackfacePlan, rand: () => number): void {
  const parts: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const o = new THREE.Object3D();
  const pick = () => GREYS[Math.floor(rand() * GREYS.length)];
  /** A box: its middle, its size, turned about y (and x, for a brace). */
  const put = (x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, rx = 0, rz = 0, colour = pick()) => {
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, rz, 'YXZ');
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    parts.push({ m: o.matrix.clone(), c: new THREE.Color(colour).offsetHSL(0, 0, (rand() - 0.5) * 0.04) });
  };

  /** A flat: so wide (along z) and tall, standing on the floor at x z, its face to the way (side -1 or 1:
   *  which side it's on), with a brace (two, if it's wide) behind it down to a weight. */
  const flat = (side: number, x: number, z: number, w: number, h: number) => {
    const ry = (rand() - 0.5) * 0.12;
    put(x, FLOOR_Y + h / 2, z, 0.5, h, w, ry);
    // its frame round the back: a rail top and bottom, a stile each end, a toggle across the middle
    const bx = x + side * 0.4;
    put(bx, FLOOR_Y + h - 0.3, z, 0.3, 0.6, w, ry, 0, 0, '#86868f');
    put(bx, FLOOR_Y + 0.3, z, 0.3, 0.6, w, ry, 0, 0, '#86868f');
    put(bx, FLOOR_Y + h * 0.5, z, 0.3, 0.5, w, ry, 0, 0, '#86868f');
    for (const e of [-1, 1]) put(bx, FLOOR_Y + h / 2, z + e * (w / 2 - 0.3), 0.3, h, 0.6, ry, 0, 0, '#86868f');
    // the braces: from two-thirds up the back, out and down to the floor, a weight on each foot
    for (const dz of w > 8 ? [-w / 4, w / 4] : [0]) {
      const top = FLOOR_Y + h * 0.66, out = h * 0.45;
      const len = Math.hypot(out, top - FLOOR_Y);
      put(x + side * (out / 2 + 0.4), (top + FLOOR_Y) / 2, z + dz, 0.35, len, 0.35, 0, 0, side * Math.atan2(out, top - FLOOR_Y), '#8a8a94');
      put(x + side * (out + 0.4), FLOOR_Y + 0.4, z + dz, 1.4, 0.8, 1, 0, 0, 0, '#4a4a52');
    }
  };

  const z0 = hi.z + 30, z1 = lo.z - 30;
  for (const side of [-1, 1]) {
    // The back of the floor, under them
    put(side * (plan.clear + 30), FLOOR_Y - 1, (z0 + z1) / 2, 60, 2, z0 - z1, 0, 0, 0, '#4e4e58');
    // Three ranks of flats, each further out, taller and wider than the one in front
    for (const [rank, out, hmin, hvar, wmin] of [[0, 0, 18, 10, 6], [1, 9, 28, 14, 9], [2, 22, 44, 20, 14]] as const) {
      for (let z = z0 - rand() * 6; z > z1; ) {
        const w = wmin + rand() * 6;
        // (the near rank leaves gaps, to see the ranks behind; the far one none)
        if (rank === 2 || rand() < 0.8) flat(side, side * (plan.clear + out + rand() * 3), z - w / 2, w, hmin + rand() * hvar);
        z -= w + (rank === 2 ? -0.5 : rand() * 3);
      }
    }
  }
  // Across both ends
  for (const z of [z0 + 6, z1 - 6]) {
    const dir = z > 0 ? 1 : -1;
    for (let x = -plan.clear - 30; x < plan.clear + 30; x += 12) {
      const h = 40 + rand() * 16;
      put(x + 6, FLOOR_Y + h / 2, z, 12.5, h, 0.5, (rand() - 0.5) * 0.06);
      put(x + 6, (FLOOR_Y + h * 0.66 + FLOOR_Y) / 2, z + dir * h * 0.2, 0.35, h * 0.75, 0.35, 0, -dir * 0.55, 0, '#8a8a94');
    }
  }
  // The ceiling: the world's underside
  const span = 2 * (plan.clear + 60);
  put(0, plan.ceiling + 1, (z0 + z1) / 2, span, 2, z0 - z1 + 40, 0, 0, 0, '#3e3e48');
  // Rods down from it to what hangs lower
  for (const h of plan.hangs) {
    for (const dx of [-2, 2]) put(h.x + dx, (plan.ceiling + h.y) / 2, h.z, 0.25, plan.ceiling - h.y, 0.25, 0, 0, 0, '#9a9aa4');
  }

  const box = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true });
  const mesh = new THREE.InstancedMesh(box, mat, parts.length);
  parts.forEach((p, k) => {
    mesh.setMatrixAt(k, p.m);
    mesh.setColorAt(k, p.c);
  });
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  root.add(mesh);

  // Every edge showing: each box's edges as lines, and the ceiling's grid
  const edge = new THREE.EdgesGeometry(box).getAttribute('position');
  const pts = new Float32Array(parts.length * edge.count * 3);
  const v = new THREE.Vector3();
  parts.forEach((p, k) => {
    for (let i = 0; i < edge.count; i++) {
      v.fromBufferAttribute(edge, i).applyMatrix4(p.m);
      pts.set([v.x, v.y, v.z], (k * edge.count + i) * 3);
    }
  });
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const lineMat = new THREE.LineBasicMaterial({ color: '#c4c4d4', transparent: true, opacity: 0.4 });
  const edges = new THREE.LineSegments(lines, lineMat);
  edges.frustumCulled = false;
  root.add(edges);
  const grid = new THREE.GridHelper(Math.max(span, z0 - z1 + 40), 60, '#8a8a9a', '#8a8a9a');
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.3;
  grid.position.set(0, plan.ceiling - 0.05, (z0 + z1) / 2);
  root.add(grid);
}
