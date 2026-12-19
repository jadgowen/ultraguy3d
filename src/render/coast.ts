// What's round the reef (Mission 3): not an open sea with a stone box out in it, but a channel through a
// rocky coast. Three bands of rock coming up out of the sea:
//  - crags hugging the reef's walls all along both sides and across the far end, higher than the walls and
//    ragged, so their tops aren't a straight edge (each reaches no further in than the wall's own thickness);
//  - islands out past them: clusters of rock, green on top, a palm or two on the low ones;
//  - headlands far out, tall, all round but behind the beach (the sand and the Hauler are there).
// The beach is a cove: the crags carry on down both sides of it to the bank at its back.
import * as THREE from 'three';
import { palm } from './shore';

export interface CoastPlan {
  /** The beach's shoreline (z): the stage runs north of it (-z), the beach south. */
  shore: number;
}

/** A rough lump of rock: an icosahedron with its corners pushed in and out (the same for shared corners). */
function lump(seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const h = Math.sin(v.x * 12.9898 * seed + v.y * 78.233 + v.z * 37.719) * 43758.5453;
    const k = 0.78 + (h - Math.floor(h)) * 0.4;
    // Flatter underneath and sheerer at the sides than a ball
    pos.setXYZ(i, v.x * k * (v.y > 0.6 ? 0.85 : 1), v.y * k, v.z * k * (v.y > 0.6 ? 0.85 : 1));
  }
  g.computeVertexNormals();
  return g;
}

export function buildCoast(root: THREE.Object3D, lo: THREE.Vector3, hi: THREE.Vector3, plan: CoastPlan, rand: () => number): { update(time: number): void } {
  const geos = [lump(1), lump(2.3), lump(3.7)];
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true });
  const lists: { m: THREE.Matrix4; c: THREE.Color }[][] = geos.map(() => []);
  const o = new THREE.Object3D();
  const ROCK = ['#4a5e68', '#56686e', '#3e5058', '#5e6a66', '#6a6a5e'];
  const GREEN = ['#4a8a3a', '#5a9a42', '#3e7a34'];
  const pick = (a: string[]) => a[Math.floor(rand() * a.length)];
  const BOTTOM = -16; // well under the sea (which hides it)
  /** A crag: centred at x z, so wide each way, its top this high. */
  const crag = (x: number, z: number, rx: number, rz: number, top: number, colour = pick(ROCK), bottom = BOTTOM) => {
    o.position.set(x, (top + bottom) / 2, z);
    o.rotation.set(0, rand() * Math.PI * 2, 0);
    o.scale.set(rx, (top - bottom) / 2, rz);
    o.updateMatrix();
    lists[Math.floor(rand() * geos.length)].push({ m: o.matrix.clone(), c: new THREE.Color(colour).offsetHSL(0, 0, (rand() - 0.5) * 0.06) });
  };
  /** Green on top of one: a flattened lump sat on its crown. */
  const cap = (x: number, z: number, r: number, top: number) => crag(x, z, r * 0.55, r * 0.55, top + r * 0.1, pick(GREEN), top - r * 0.45);
  const palms: THREE.Group[] = [];
  const addPalm = (x: number, y: number, z: number) => {
    const p = palm(rand(), 5 + rand() * 2.5);
    p.position.set(x, y, z);
    root.add(p);
    palms.push(p);
  };
  const WALL = 2; // the reef's walls are a cell thick: a crag reaches no further in than that
  const north = lo.z, south = hi.z;

  // Hugging the walls: down both sides, and across the far end
  for (let z = north - 3; z < south + 1; z += 2.2 + rand() * 2.2) {
    for (const side of [-1, 1]) {
      // (A lump's corners stand out up to 1.18 of its size, and it's turned any way: set it back that far)
      const r = 2.4 + rand() * 2.2;
      const edge = side < 0 ? lo.x + WALL * 0.9 : hi.x - WALL * 0.9;
      const top = 6.5 + rand() * (z > plan.shore ? 3 : 5.5);
      crag(edge + side * 1.2 * r, z, r, r * (0.6 + rand() * 0.4), top);
      // A second, lower one behind, now and then
      if (rand() < 0.5) crag(edge + side * (r * 2 + 1.5 + rand() * 2), z + (rand() - 0.5) * 3, 2.5 + rand() * 2.5, 2.5 + rand() * 2, 3 + rand() * 6);
    }
  }
  for (let x = lo.x - 3; x < hi.x + 4; x += 2.4 + rand() * 2) {
    const r = 2.4 + rand() * 2.2;
    crag(x, north + WALL * 0.9 - 1.2 * r, r * (0.6 + rand() * 0.4), r, 7 + rand() * 6);
  }

  // Islands out past them (none off the beach's back)
  for (let z = north - 70; z < plan.shore - 6; z += 10 + rand() * 9) {
    for (const side of [-1, 1]) {
      if (rand() < 0.2) continue;
      const d = 12 + rand() * 36;
      const cx = side < 0 ? lo.x - d : hi.x + d, cz = z + (rand() - 0.5) * 6;
      const n = 2 + Math.floor(rand() * 4);
      const tall = 3 + rand() * (d > 30 ? 16 : 9);
      for (let k = 0; k < n; k++) {
        const r = 3 + rand() * 5;
        const x = cx + (rand() - 0.5) * 10, zz = cz + (rand() - 0.5) * 10;
        const top = tall * (k === 0 ? 1 : 0.45 + rand() * 0.45);
        crag(x, zz, r, r * (0.7 + rand() * 0.5), top);
        if (top > 4 && r > 4) cap(x, zz, r, top);
        if (k === 0 && top < 9 && r > 4 && rand() < 0.6) addPalm(x + (rand() - 0.5), top - 0.2, zz + (rand() - 0.5));
      }
    }
  }
  // Sea stacks: tall, thin, here and there between
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const d = 8 + rand() * 30;
    const r = 1.5 + rand() * 1.5;
    crag(side < 0 ? lo.x - d : hi.x + d, north - 30 + rand() * (plan.shore - north + 20), r, r, 8 + rand() * 12);
  }

  // Headlands far out: both sides, and the far end, all but behind the beach
  const head = (x: number, z: number, big: number) => {
    const r = 16 + rand() * big, top = 18 + rand() * 26;
    crag(x, z, r, r * (0.8 + rand() * 0.5), top);
    cap(x, z, r, top);
  };
  for (let z = north - 160; z < south + 20; z += 14 + rand() * 12) {
    head(lo.x - 70 - rand() * 50, z, 20);
    head(hi.x + 70 + rand() * 50, z, 20);
  }
  for (let x = lo.x - 170; x < hi.x + 170; x += 18 + rand() * 14) head(x, north - 80 - rand() * 60, 22);
  // The beach a cove: headlands either side of it, near
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const x = side < 0 ? lo.x - 12 - k * 7 - rand() * 4 : hi.x + 12 + k * 7 + rand() * 4;
      const z = plan.shore - 6 + rand() * (south - plan.shore + 6);
      const r = 5 + rand() * 4, top = 5 + rand() * 7;
      crag(x, z, r, r, top);
      cap(x, z, r, top);
    }
  }

  geos.forEach((g, i) => {
    const list = lists[i];
    if (!list.length) return;
    const m = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach((e, k) => {
      m.setMatrixAt(k, e.m);
      m.setColorAt(k, e.c);
    });
    m.castShadow = false;
    m.receiveShadow = true;
    m.frustumCulled = false;
    root.add(m);
  });
  return {
    update(time: number) {
      for (const p of palms) (p.userData.update as ((t: number) => void) | undefined)?.(time);
    },
  };
}
