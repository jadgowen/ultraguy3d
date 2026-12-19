// What's round FOG's marsh (Mission 5): not a box of bark walls over nothing, but more marsh, as far as the
// fog lets you see. Marsh water out to the horizon (a hole where the stage is: it has its own), and in it:
//  - dead trees crowding the stage's walls all down both sides and across both ends, taller than the walls
//    and leaning, so the walls' tops aren't a straight edge (none reaches in past the wall's own thickness);
//  - hummocks out past them: low mounds of mud, grass on top, a dead tree or a clump of reeds on some;
//  - a dead forest behind it all, thinning out into the fog.
import * as THREE from 'three';

export interface BogPlan {
  /** The water's surface. */
  y: number;
  /** The marsh water's colour (out past the stage). */
  water: string;
}

export function buildBog(root: THREE.Object3D, lo: THREE.Vector3, hi: THREE.Vector3, plan: BogPlan, rand: () => number): void {
  const o = new THREE.Object3D();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true });
  // Trunks a bit narrower at the top; branches the same; mounds lumpy domes
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.55, 1, 6, 1).translate(0, 0.5, 0);
  const limbGeo = new THREE.CylinderGeometry(0.06, 0.16, 1, 4, 1).translate(0, 0.5, 0);
  const moundGeo = new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  const reedGeo = new THREE.ConeGeometry(0.5, 1, 5, 1, true).translate(0, 0.5, 0);
  const lists = new Map<THREE.BufferGeometry, { m: THREE.Matrix4; c: THREE.Color }[]>([[trunkGeo, []], [limbGeo, []], [moundGeo, []], [reedGeo, []]]);
  const BARK = ['#2e322a', '#383a30', '#26281f', '#3a3428'];
  const MUD = ['#4a4632', '#524a34', '#3e3e2c'];
  const GRASS = ['#5a6a3a', '#66703e', '#4e5e34'];
  const REED = ['#7a8a4a', '#6e7c44', '#8a8a52'];
  const pick = (a: string[]) => a[Math.floor(rand() * a.length)];
  const put = (g: THREE.BufferGeometry, colour: string) => {
    o.updateMatrix();
    lists.get(g)!.push({ m: o.matrix.clone(), c: new THREE.Color(colour).offsetHSL(0, 0, (rand() - 0.5) * 0.05) });
  };
  const BOTTOM = plan.y - 3; // (under the water: it hides it)

  /** A dead tree: a leaning trunk out of the water at x z, so tall, a few bare limbs up it. */
  const tree = (x: number, z: number, h: number, r = 1, base = BOTTOM) => {
    const lean = 0.08 + rand() * 0.12, a = rand() * Math.PI * 2;
    o.position.set(x, base, z);
    o.rotation.set(Math.cos(a) * lean, rand() * 3, Math.sin(a) * lean);
    o.scale.set(r, h - base, r);
    put(trunkGeo, pick(BARK));
    const trunk = o.matrix.clone();
    const at = new THREE.Vector3();
    for (let k = 0; k < 2 + Math.floor(rand() * 3); k++) {
      const len = (1.5 + rand() * 3) * r;
      at.set(0, 0.55 + rand() * 0.4, 0).applyMatrix4(trunk); // (a point up the trunk, as it leans)
      o.position.copy(at);
      o.rotation.set(0, rand() * Math.PI * 2, 0, 'YXZ');
      o.rotateX(0.7 + rand() * 0.6);
      o.scale.set(r, len, r);
      put(limbGeo, pick(BARK));
    }
  };
  /** A hummock: a low mound of mud in the water, grass on its crown. */
  const hummock = (x: number, z: number, rad: number) => {
    const h = 0.6 + rand() * 1.2;
    o.position.set(x, plan.y - 0.3, z);
    o.rotation.set(0, rand() * 3, 0);
    o.scale.set(rad, h + 0.3, rad * (0.6 + rand() * 0.5));
    put(moundGeo, pick(MUD));
    o.position.set(x, plan.y - 0.1, z);
    o.scale.set(rad * 0.75, h + 0.25, rad * 0.5);
    put(moundGeo, pick(GRASS));
    return plan.y + h;
  };
  /** A clump of reeds: a few tall cones, tight together. */
  const reeds = (x: number, z: number, h: number) => {
    for (let k = 0; k < 3 + Math.floor(rand() * 3); k++) {
      o.position.set(x + (rand() - 0.5) * 1.6, plan.y - 0.2, z + (rand() - 0.5) * 1.6);
      o.rotation.set((rand() - 0.5) * 0.2, rand() * 3, (rand() - 0.5) * 0.2);
      const s = 0.5 + rand() * 0.5;
      o.scale.set(s, h * (0.7 + rand() * 0.5), s);
      put(reedGeo, pick(REED));
    }
  };

  // The marsh water, out to the horizon
  const R = 1500;
  const shape = new THREE.Shape([new THREE.Vector2(-R, -R), new THREE.Vector2(R, -R), new THREE.Vector2(R, R), new THREE.Vector2(-R, R)]);
  shape.holes.push(new THREE.Path([new THREE.Vector2(lo.x, -lo.z), new THREE.Vector2(lo.x, -hi.z), new THREE.Vector2(hi.x, -hi.z), new THREE.Vector2(hi.x, -lo.z)]));
  const water = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: plan.water, roughness: 0.3, metalness: 0.2 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = plan.y - 0.02;
  root.add(water);

  const WALL = 2; // the stage's walls are a cell thick
  // Crowding the walls: down both sides...
  for (let z = lo.z - 4; z < hi.z + 4; z += 1.4 + rand() * 1.8) {
    for (const side of [-1, 1]) {
      const r = 1 + rand() * 0.8;
      const edge = side < 0 ? lo.x + WALL * 0.4 : hi.x - WALL * 0.4;
      tree(edge + side * (0.9 * r + rand() * 1.5), z, 13 + rand() * 9, r);
      if (rand() < 0.6) tree(edge + side * (4 + rand() * 6), z + (rand() - 0.5) * 2, 11 + rand() * 12, 0.8 + rand() * 0.8);
    }
  }
  // ...and across both ends
  for (let x = lo.x - 4; x < hi.x + 4; x += 1.4 + rand() * 1.8) {
    for (const [edge, side] of [[lo.z + WALL * 0.4, -1], [hi.z - WALL * 0.4, 1]] as const) {
      const r = 1 + rand() * 0.8;
      tree(x, edge + side * (0.9 * r + rand() * 1.5), 13 + rand() * 9, r);
      if (rand() < 0.6) tree(x + (rand() - 0.5) * 2, edge + side * (4 + rand() * 6), 11 + rand() * 12, 0.8 + rand() * 0.8);
    }
  }
  // Out past them: hummocks, with a tree or reeds on some, and dead forest, thinning out
  const cx = (lo.x + hi.x) / 2, cz = (lo.z + hi.z) / 2;
  const hx = (hi.x - lo.x) / 2, hz = (hi.z - lo.z) / 2;
  /** How far out of the stage's box a point is. */
  const out = (x: number, z: number) => Math.max(Math.abs(x - cx) - hx, Math.abs(z - cz) - hz);
  for (let i = 0; i < 900; i++) {
    const x = cx + (rand() - 0.5) * (2 * hx + 180), z = cz + (rand() - 0.5) * (2 * hz + 180);
    const d = out(x, z);
    if (d < 11) continue;
    // (thicker near, thinner far)
    if (rand() > 1.2 - d / 90) {
      if (rand() < 0.55) tree(x, z, 9 + rand() * 14, 0.8 + rand() * 0.9);
      else {
        const top = hummock(x, z, 2 + rand() * 4);
        if (rand() < 0.4) tree(x + (rand() - 0.5), z + (rand() - 0.5), top + 6 + rand() * 8, 0.6 + rand() * 0.5, top - 0.5);
        else if (rand() < 0.6) reeds(x, z, 2 + rand() * 2);
      }
    }
  }

  for (const [g, list] of lists) {
    if (!list.length) continue;
    const m = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach((e, k) => {
      m.setMatrixAt(k, e.m);
      m.setColorAt(k, e.c);
    });
    m.receiveShadow = true;
    m.frustumCulled = false;
    root.add(m);
  }
}
