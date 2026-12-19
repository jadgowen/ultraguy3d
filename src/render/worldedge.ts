// What's round the edge of the world (Mission 7): not a road over an empty void, but the world coming
// apart round it, and past that, the world not drawn yet.
//  - Near, both sides of the way, scraps of the world torn off and hanging, tilted: a slab of ground (grass,
//    earth, the rock it tore off with under it), and on it what was there: houses, trees, a lamp post, a bit
//    of fence. None comes in nearer than `clear` metres from the middle of the way.
//  - Further out, past the near plane: the world as it would be if anything drew it. Houses and hills in
//    violet wireframe, a wireframe ground under it all, far below.
import * as THREE from 'three';

export interface EdgePlan {
  /** How far out from the middle (x = 0) nothing stands. */
  clear: number;
  /** The wireframe's colour. */
  wire: string;
}

export function buildEdge(root: THREE.Object3D, lo: THREE.Vector3, hi: THREE.Vector3, plan: EdgePlan, rand: () => number): void {
  const box = new THREE.BoxGeometry(1, 1, 1);
  const roofGeo = new THREE.CylinderGeometry(0, 0.75, 1, 4, 1).rotateY(Math.PI / 4); // a hipped roof, unit
  const coneGeo = new THREE.ConeGeometry(0.5, 1, 6);
  const rockGeo = new THREE.ConeGeometry(0.5, 1, 7).rotateX(Math.PI); // point down
  const lists = new Map<THREE.BufferGeometry, { m: THREE.Matrix4; c: THREE.Color }[]>([[box, []], [roofGeo, []], [coneGeo, []], [rockGeo, []]]);
  const o = new THREE.Object3D();
  const GRASS = ['#4a6a3a', '#56743e', '#3e5a34'];
  const EARTH = ['#5a4a3a', '#4e4032'];
  const ROCK = ['#4a4a5a', '#3e4050', '#55556a'];
  const WALLS = ['#c8c0d8', '#b8b0c4', '#d8ccc0', '#a8a0b8'];
  const ROOFS = ['#7a4a4a', '#5a4a6a', '#6a5a4a'];
  const pick = (a: string[]) => a[Math.floor(rand() * a.length)];
  /** Put a piece in a scrap's frame: its local place and size, under the scrap's own turn. */
  const put = (frame: THREE.Matrix4, g: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, colour: string, ry = 0) => {
    o.position.set(x, y, z);
    o.rotation.set(0, ry, 0);
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    lists.get(g)!.push({ m: frame.clone().multiply(o.matrix), c: new THREE.Color(colour).offsetHSL(0, 0, (rand() - 0.5) * 0.05) });
  };

  /** A scrap of the world: so wide and deep, its top's middle at x y z, tilted. */
  const scrap = (x: number, y: number, z: number, w: number, d: number) => {
    const frame = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 0.5, rand() * Math.PI * 2, (rand() - 0.5) * 0.5)),
      new THREE.Vector3(1, 1, 1),
    );
    put(frame, box, 0, -0.3, 0, w, 0.6, d, pick(GRASS));
    put(frame, box, 0, -1.2, 0, w * 0.97, 1.2, d * 0.97, pick(EARTH));
    put(frame, rockGeo, 0, -1.8 - Math.max(w, d) * 0.4, 0, w * 1.1, Math.max(w, d) * 0.8, d * 1.1, pick(ROCK));
    // What stood on it
    const n = Math.floor((w * d) / 30);
    for (let k = 0; k < n; k++) {
      const px = (rand() - 0.5) * (w - 3), pz = (rand() - 0.5) * (d - 3);
      const r = rand();
      if (r < 0.35 && w > 6 && d > 6) {
        const hw = 3 + rand() * 3, hd = 3 + rand() * 3, hh = 2.5 + rand() * 3, ry = rand() * Math.PI;
        put(frame, box, px, hh / 2, pz, hw, hh, hd, pick(WALLS), ry);
        put(frame, roofGeo, px, hh + 0.9, pz, hw * 0.95, 1.8, hd * 0.95, pick(ROOFS), ry);
      } else if (r < 0.75) {
        const th = 3 + rand() * 4;
        put(frame, box, px, th * 0.25, pz, 0.3, th * 0.5, 0.3, '#4a3a2a');
        put(frame, coneGeo, px, th * 0.65, pz, th * 0.5, th * 0.8, th * 0.5, pick(GRASS));
      } else if (r < 0.88) {
        put(frame, box, px, 2, pz, 0.15, 4, 0.15, '#3a3a44'); // a lamp post
        put(frame, box, px, 4, pz, 0.5, 0.2, 0.5, '#ffe0a0');
      } else {
        const len = 3 + rand() * 4, ry = rand() * Math.PI;
        put(frame, box, px, 0.5, pz, len, 1, 0.12, '#8a7a5a', ry); // a bit of fence
      }
    }
  };

  const C = plan.clear;
  // Near: both sides, all the way along, thick near the way and thinning out
  for (let z = hi.z + 20; z > lo.z - 40; z -= 7 + rand() * 9) {
    for (const side of [-1, 1]) {
      if (rand() < 0.15) continue;
      const w = 8 + rand() * 16, d = 8 + rand() * 16;
      const out = C + w * 0.75 + rand() * 18;
      scrap(side * out, -8 + rand() * 18, z + (rand() - 0.5) * 6, w, d);
      if (rand() < 0.5) scrap(side * (out + 20 + rand() * 25), -15 + rand() * 30, z + (rand() - 0.5) * 10, 10 + rand() * 20, 10 + rand() * 20);
    }
  }
  // Behind the island, a few big ones: the last of the world's edge
  for (let k = 0; k < 6; k++) scrap((rand() - 0.5) * 120, -12 + rand() * 20, lo.z - 30 - rand() * 50, 16 + rand() * 20, 16 + rand() * 20);

  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true });
  for (const [g, list] of lists) {
    if (!list.length) continue;
    const m = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach((e, k) => {
      m.setMatrixAt(k, e.m);
      m.setColorAt(k, e.c);
    });
    m.frustumCulled = false;
    m.receiveShadow = true;
    root.add(m);
  }

  // Past the near plane: the world in wireframe. Houses and hills, and a ground grid under them
  const wire = new THREE.LineBasicMaterial({ color: plan.wire, transparent: true, opacity: 0.55, fog: true });
  const pts: number[] = [];
  const edges = (g: THREE.BufferGeometry, m: THREE.Matrix4) => {
    const e = new THREE.EdgesGeometry(g);
    const p = e.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      pts.push(v.x, v.y, v.z);
    }
    e.dispose();
  };
  const GROUND = -34;
  const house = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const roof = new THREE.CylinderGeometry(0, 0.75, 1, 4, 1).rotateY(Math.PI / 4).translate(0, 0.5, 0);
  const hill = new THREE.SphereGeometry(1, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let z = hi.z + 120; z > lo.z - 160; z -= 14 + rand() * 12) {
    for (const side of [-1, 1]) {
      // Hills, far
      const hx = side * (C + 90 + rand() * 120);
      edges(hill, new THREE.Matrix4().compose(new THREE.Vector3(hx, GROUND, z), new THREE.Quaternion(), new THREE.Vector3(30 + rand() * 40, 14 + rand() * 30, 30 + rand() * 40)));
      // Houses, in rows along wireframe streets
      for (let k = 0; k < 2; k++) {
        if (rand() < 0.3) continue;
        const x = side * (C + 55 + rand() * 50), zz = z + (rand() - 0.5) * 10;
        const w = 6 + rand() * 6, d = 6 + rand() * 6, h = 4 + rand() * 6, ry = rand() < 0.5 ? 0 : Math.PI / 2;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0));
        edges(house, new THREE.Matrix4().compose(new THREE.Vector3(x, GROUND, zz), q, new THREE.Vector3(w, h, d)));
        edges(roof, new THREE.Matrix4().compose(new THREE.Vector3(x, GROUND + h, zz), q, new THREE.Vector3(w, 2.5, d)));
      }
    }
  }
  const lines = new THREE.BufferGeometry();
  lines.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  root.add(new THREE.LineSegments(lines, wire));
  const grid = new THREE.GridHelper(900, 90, plan.wire, plan.wire);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.35;
  grid.position.set(0, GROUND, (lo.z + hi.z) / 2);
  root.add(grid);
}
