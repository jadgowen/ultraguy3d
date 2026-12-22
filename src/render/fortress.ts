// What's round NORMAL's rooms (Mission 6): not a thin chain of walkways over an empty sea of cloud, but the
// fortress they hang in. Towers come up out of the cloud down both sides of the way through (near ones a
// street's width off, taller ones behind, a third row far out), and across both ends; beams span the way
// overhead from tower to tower, and the rooms hang from them on chains. NORMAL's violet, gold bands, a few
// windows lit. None of it comes in nearer than `clear` metres from the middle of the way through.
import * as THREE from 'three';

export interface FortressPlan {
  /** How far out from the middle (x = 0) nothing stands. */
  clear: number;
  /** The rooms' tops (where their chains hang from): x, top, z. */
  hangs: { x: number; y: number; z: number }[];
}

export function buildFortress(root: THREE.Object3D, lo: THREE.Vector3, hi: THREE.Vector3, plan: FortressPlan, rand: () => number): void {
  const o = new THREE.Object3D();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const list: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const glow: THREE.Matrix4[] = [];
  const STONE = ['#5a4c88', '#4a3e78', '#3a3858', '#6a5a98', '#443c66'];
  const GOLD = '#d8c070';
  const pick = (a: string[]) => a[Math.floor(rand() * a.length)];
  const BASE = -125; // (down in the cloud: it hides where they stand)
  const put = (x: number, y0: number, z: number, w: number, y1: number, d: number, colour: string, ry = 0) => {
    o.position.set(x, (y0 + y1) / 2, z);
    o.rotation.set(0, ry, 0);
    o.scale.set(w, y1 - y0, d);
    o.updateMatrix();
    list.push({ m: o.matrix.clone(), c: new THREE.Color(colour).offsetHSL(0, 0, (rand() - 0.5) * 0.05) });
  };
  /** A tower: its shaft, a gold band or two round it, a cap, windows lit down one face. */
  const tower = (x: number, z: number, w: number, d: number, top: number) => {
    const colour = pick(STONE);
    put(x, BASE, z, w, top, d, colour);
    for (let y = top - 6 - rand() * 4; y > -80; y -= 14 + rand() * 10) put(x, y, z, w + 0.6, y + 0.8, d + 0.6, GOLD);
    put(x, top, z, w * 0.7, top + 2 + rand() * 3, d * 0.7, colour);
    if (rand() < 0.3) put(x, top + 2, z, 0.4, top + 9 + rand() * 6, 0.4, GOLD); // a spire
    // Windows, down the face toward the way through
    const face = x < 0 ? 1 : -1;
    for (let y = top - 4; y > top - 70 && y > -60; y -= 3.5) {
      if (rand() < 0.55) continue;
      o.position.set(x + face * (w / 2 + 0.05), y, z + (rand() - 0.5) * d * 0.5);
      o.rotation.set(0, 0, 0);
      o.scale.set(0.1, 1.4, Math.min(d * 0.25, 1.4));
      o.updateMatrix();
      glow.push(o.matrix.clone());
    }
  };
  const C = plan.clear;
  const z0 = lo.z - 60, z1 = hi.z + 60;
  const beams: { z: number; y: number; xl: number; xr: number }[] = [];
  for (let z = z0; z < z1; z += 11 + rand() * 7) {
    // The near row: a street's width off, both sides, and a beam over between them now and then
    const xl = -C - 3 - rand() * 6, xr = C + 3 + rand() * 6;
    const wl = 5 + rand() * 5, wr = 5 + rand() * 5;
    const tl = 18 + rand() * 30, tr = 18 + rand() * 30;
    tower(xl - wl / 2, z, wl, 5 + rand() * 6, tl);
    tower(xr + wr / 2, z + (rand() - 0.5) * 4, wr, 5 + rand() * 6, tr);
    if (rand() < 0.45) beams.push({ z, y: Math.min(tl, tr) - 4 - rand() * 6, xl, xr });
    // Behind them, taller; and far out, a third row
    for (const side of [-1, 1]) {
      if (rand() < 0.8) tower(side * (C + 22 + rand() * 18), z + (rand() - 0.5) * 8, 7 + rand() * 9, 7 + rand() * 9, 30 + rand() * 50);
      if (rand() < 0.6) tower(side * (C + 55 + rand() * 60), z + (rand() - 0.5) * 10, 10 + rand() * 16, 10 + rand() * 16, 40 + rand() * 70);
    }
  }
  // Across both ends: behind the drop ship's pad, and past NORMAL's hall
  for (const [z, dir] of [[hi.z + 45, 1], [lo.z - 35, -1]] as const) {
    for (let x = -C - 40; x < C + 40; x += 9 + rand() * 6) {
      tower(x, z + dir * rand() * 20, 7 + rand() * 7, 7 + rand() * 7, 25 + rand() * 55);
    }
  }
  // Beams over the way through (none low enough to be in it: over the rooms' tops)
  for (const b of beams) {
    const y = Math.max(b.y, 22);
    put((b.xl + b.xr) / 2, y, b.z, b.xr - b.xl + 2, y + 1.6, 2.2, pick(STONE));
    put((b.xl + b.xr) / 2, y - 0.2, b.z, b.xr - b.xl + 2.4, y + 0.1, 2.5, GOLD);
  }
  // The rooms, hung on chains from a beam over each
  for (const h of plan.hangs) {
    const y = h.y + 14 + rand() * 6;
    put(h.x, y, h.z, 2 * C + 16, y + 2, 2.4, pick(STONE));
    put(h.x, y - 0.2, h.z, 2 * C + 16.4, y + 0.1, 2.7, GOLD);
    for (const dx of [-3.5, 3.5]) {
      // A chain: links turned alternately
      for (let cy = h.y + 0.5; cy < y; cy += 0.9) {
        o.position.set(h.x + dx, cy, h.z);
        o.rotation.set(0, Math.round((cy - h.y) / 0.9) % 2 ? Math.PI / 2 : 0, 0);
        o.scale.set(0.5, 0.8, 0.12);
        o.updateMatrix();
        list.push({ m: o.matrix.clone(), c: new THREE.Color('#2a2440') });
      }
    }
  }

  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, metalness: 0.1, flatShading: true });
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((e, k) => {
    m.setMatrixAt(k, e.m);
    m.setColorAt(k, e.c);
  });
  m.frustumCulled = false;
  m.receiveShadow = true;
  root.add(m);
  if (glow.length) {
    const g = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#ffb8e8' }), glow.length);
    glow.forEach((mx, k) => g.setMatrixAt(k, mx));
    g.frustumCulled = false;
    root.add(g);
  }
}
