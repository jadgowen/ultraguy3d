// What's round the rail yard (CONTINUITY): not platforms adrift over a canyon of town, but the viaduct the yard
// was built on, culled. You're up on it; most of it's gone.
//  - Both sides: the viaduct's other lines, a deck on brick arches down to the street, rails along it, a
//    parapet, wagons left standing, masts with wires along them, here and there a span culled out (stubs of
//    it left at both ends). Past them, goods sheds.
//  - Under the way: the piers and arches of its own line, where the deck was: some still bridged, some broken
//    off short.
//  - Over it: signal gantries across the whole width, their signals hanging, lit red or green.
// Nothing solid: it keeps clear of the level's own blocks (out past the widest of them, wherever you are).
import * as THREE from 'three';
import type { Block } from '../game/level';

export interface ViaductPlan {
  /** How far out from the middle (x = 0) the other lines start, at least. */
  clear: number;
  /** The street, far below. */
  street: number;
}

const SLICE = 10;
const DECK = -0.4;
const WIDE = 9;
const GANTRY_Y = 22;

export function buildViaduct(root: THREE.Object3D, lo: THREE.Vector3, hi: THREE.Vector3, plan: ViaductPlan, rand: () => number, blocks: readonly Block[]): void {
  const parts: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const lamps: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const o = new THREE.Object3D();
  const put = (x: number, y: number, z: number, sx: number, sy: number, sz: number, colour: string, rotZ = 0, into = parts) => {
    o.position.set(x, y, z);
    o.rotation.set(0, 0, rotZ);
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    into.push({ m: o.matrix.clone(), c: new THREE.Color(colour).offsetHSL(0, 0, into === parts ? (rand() - 0.5) * 0.05 : 0) });
  };
  /** A box from (x0,y0,z0) to (x1,y1,z1). */
  const span = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, colour: string) =>
    put((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0), Math.abs(y1 - y0), Math.abs(z1 - z0), colour);
  const brick = () => (rand() < 0.5 ? '#7a4034' : '#8a4a3a');
  const street = plan.street;
  const wires: number[] = [];

  /** How far out the level reaches, either side, along this slice (its floors and walls, not what hangs under). */
  const reach = (z0: number, z1: number) => {
    let r = 0;
    for (const b of blocks) {
      if (b.max.z < z0 || b.min.z > z1 || b.max.y < -3 || b.min.y > 20) continue;
      r = Math.max(r, Math.abs(b.min.x), Math.abs(b.max.x));
    }
    return r;
  };

  const start = hi.z + 10, end = lo.z - 10;
  let n = 0;
  for (let z1 = start; z1 > end; z1 -= SLICE, n++) {
    const z0 = z1 - SLICE, zm = (z0 + z1) / 2;
    const r = reach(z0, z1);
    const inner = Math.max(plan.clear, r + 3);
    const open = r < 20; // (not beside the roundhouse: its walls close it in)

    // Under the way: its own line's piers, and the arch between them, or what's left
    for (const x of [-6, 6]) span(x - 0.8, street, z1 - 0.8, x + 0.8, rand() < 0.3 ? -4 - rand() * 6 : -3, z1 + 0.8, brick());
    if (rand() < 0.6) span(-6.8, -4.6, z0 + 0.8, 6.8, -3, z1 - 0.8, '#7a5a4a');
    else span(-6.8, -4.6, z1 - 0.8 - (1 + rand() * 3), 6.8, -3, z1 - 0.8, '#7a5a4a'); // (broken off short)

    if (!open) continue;
    for (const side of [-1, 1]) {
      const x0 = side * inner, x1 = side * (inner + WIDE);
      const at = (k: number) => side * (inner + k); // (k metres out from its inner edge)
      const culled = rand() < 0.16;
      // The arches: piers at the slice's ends, the arch's crown between
      for (const zp of [z1 - 0.8, z0 + 0.8]) span(at(0.6), street, zp - 0.8, at(WIDE - 0.6), DECK - 1, zp + 0.8, brick());
      if (!culled) {
        span(at(0.6), -4.2, z0 + 1.6, at(WIDE - 0.6), DECK - 1, z1 - 1.6, '#7a4a3c');
        // The deck, its rails, the parapet
        span(x0, DECK - 1, z0, x1, DECK, z1, '#6a6058');
        for (const k of [3, 4.4]) span(at(k) - 0.08, DECK, z0, at(k) + 0.08, DECK + 0.16, z1, '#3a3438');
        span(at(WIDE - 0.4), DECK, z0, at(WIDE), DECK + 1.1, z1, brick());
        // A wagon left standing
        if (rand() < 0.3) {
          const zc = zm + (rand() - 0.5) * 2;
          span(at(2.2), DECK + 0.5, zc - 6, at(5.2), DECK + 4.3, zc + 6, ['#8a4a3a', '#6a5040', '#4a5a6a', '#8a6a3a'][Math.floor(rand() * 4)]);
          span(at(2.4), DECK, zc - 5, at(5), DECK + 0.5, zc + 5, '#2a2428');
        }
      } else {
        // Culled out: a stub of deck at either end, its edge ragged
        for (const [za, zb] of [[z1 - 1.2 - rand() * 2, z1], [z0, z0 + 1.2 + rand() * 2]]) span(x0, DECK - 1, za, x1, DECK, zb, '#6a6058');
      }
      // A mast on the parapet, its arm out over the rails; the wire on to the next
      const mx = at(WIDE - 0.7);
      span(mx - 0.15, DECK, z1 - 0.15, mx + 0.15, DECK + 8, z1 + 0.15, '#4a4048');
      span(Math.min(mx, at(3.7)), DECK + 7.4, z1 - 0.1, Math.max(mx, at(3.7)), DECK + 7.6, z1 + 0.1, '#4a4048');
      if (!culled) wires.push(at(3.7), DECK + 7.3, z1, at(3.7), DECK + 7.3, z0);
      // Past it, now and then, a goods shed: walls, a pitched roof
      if (rand() < 0.45) {
        const sx0 = at(WIDE + 2), sx1 = at(WIDE + 10), sm = (sx0 + sx1) / 2;
        span(sx0, street, z0 + 0.5, sx1, DECK + 5, z1 - 0.5, brick());
        for (const s of [-1, 1]) put(sm + s * 2.1, DECK + 6.2, zm, 4.9, 0.4, SLICE - 0.6, '#5a4a48', s * 0.45);
      }
    }

    // Over it all, every few slices: a signal gantry, its signals hanging, lit
    if (n % 4 === 2) {
      const w = inner + WIDE + 0.5;
      for (const s of [-1, 1]) span(s * w - 0.5, DECK, z1 - 0.5, s * w + 0.5, GANTRY_Y + 1, z1 + 0.5, '#4a4048');
      span(-w, GANTRY_Y, z1 - 0.6, w, GANTRY_Y + 1, z1 + 0.6, '#4a4048');
      span(-w, GANTRY_Y + 1.6, z1 - 0.15, w, GANTRY_Y + 1.8, z1 + 0.15, '#4a4048');
      for (const sx of [-8, -3, 3, 8]) {
        span(sx - 0.4, GANTRY_Y - 1.8, z1 - 0.3, sx + 0.4, GANTRY_Y, z1 + 0.3, '#1e1a1e');
        put(sx, GANTRY_Y - 0.6, z1 + 0.32, 0.4, 0.4, 0.06, rand() < 0.6 ? '#ff4030' : '#40ff70', 0, lamps);
      }
    }
  }

  const box = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true }), parts.length);
  parts.forEach((p, k) => {
    mesh.setMatrixAt(k, p.m);
    mesh.setColorAt(k, p.c);
  });
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  root.add(mesh);

  if (lamps.length) {
    const lit = new THREE.InstancedMesh(box, new THREE.MeshBasicMaterial({ color: '#ffffff' }), lamps.length);
    lamps.forEach((p, k) => {
      lit.setMatrixAt(k, p.m);
      lit.setColorAt(k, p.c);
    });
    lit.frustumCulled = false;
    root.add(lit);
  }

  const wireLines = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(wires, 3)),
    new THREE.LineBasicMaterial({ color: '#2a2228', transparent: true, opacity: 0.7 }),
  );
  wireLines.frustumCulled = false;
  root.add(wireLines);
}
