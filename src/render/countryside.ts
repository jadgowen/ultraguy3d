// What's round SCALE's hole (OUT OF PROPORTION): not a tray of town adrift in a haze, but the world it was
// scooped out of, full size. Down in the hole she's four metres tall and the houses come up to her ankles; up
// here a house is twice her height and an oak five times.
//  - The land, flat out to the horizon at the rim's height: fields (grass, wheat, ploughed), hedgerows round
//    them. Where it was cut, a lip of turf over the rock and a band of soil, roots hanging out of it.
//  - Oaks and poplars, their crowns well up over the rim; cows in the fields by the edge.
//  - The roads that ran into the town, full size, cut off at the edge, cars left at the end of each; houses
//    along them, the nearest right by the edge.
//  - Two lines of pylons striding across the land, and across the hole, their wires sagging over it.
//  - The next village's church past the far end, its spire over everything.
// Nothing solid: it's all up over the rim, where the walker can't go.
import * as THREE from 'three';

export interface CountrysidePlan {
  /** The rim's height (the land's). */
  rim: number;
  /** The hole: its half-width, its ends. */
  half: number;
  z0: number;
  z1: number;
}

const GRASS = '#6a9a48';
const LEAVES = ['#3e7232', '#4a8238', '#56883c', '#3a6a34'];
const FIELDS = ['#7aa850', '#c8b060', '#8a6a48', '#88b058', '#b8a858'];
const WALLS = ['#e8dcc8', '#d8c0a0', '#c8a888', '#f0e8dc', '#b87a5a'];
const ROOFS = ['#6a4a40', '#5a5a62', '#8a4a38', '#4a4a50'];
const CARS = ['#d83a30', '#3a6ad0', '#f0f0f0', '#30343c', '#40a060'];

export function buildCountryside(root: THREE.Object3D, plan: CountrysidePlan, rand: () => number): void {
  const y0 = plan.rim;
  const W = plan.half + 6; // (the rock's outer edge, either side)
  const N = plan.z1 - 6, S = plan.z0 + 6; // (and at the ends)
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const between = (a: number, b: number) => a + (b - a) * rand();
  /** Clear of the hole (and its rock) by `r`. */
  const clear = (x: number, z: number, r: number) => Math.abs(x) > W + r || z < N - r || z > S + r;

  const o = new THREE.Object3D();
  const batches = new Map<THREE.BufferGeometry, { m: THREE.Matrix4; c: THREE.Color }[]>();
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const blobGeo = new THREE.DodecahedronGeometry(1, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.75, 1, 1, 7);
  const pyramidGeo = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4);
  const put = (geo: THREE.BufferGeometry, x: number, y: number, z: number, sx: number, sy: number, sz: number, colour: string, ry = 0, rx = 0) => {
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, 0);
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    if (!batches.has(geo)) batches.set(geo, []);
    batches.get(geo)!.push({ m: o.matrix.clone(), c: new THREE.Color(colour).offsetHSL(0, 0, (rand() - 0.5) * 0.06) });
  };
  /** A box standing on the land (or on `base`), centred at x, z. */
  const block = (x: number, z: number, w: number, h: number, d: number, colour: string, base = y0, ry = 0) => put(boxGeo, x, base + h / 2, z, w, h, d, colour, ry);

  // The land, out to the horizon (a hole where the hole is)
  const R = 1500;
  const shape = new THREE.Shape([new THREE.Vector2(-R, -R), new THREE.Vector2(R, -R), new THREE.Vector2(R, R), new THREE.Vector2(-R, R)]);
  shape.holes.push(new THREE.Path([new THREE.Vector2(-W, -S), new THREE.Vector2(-W, -N), new THREE.Vector2(W, -N), new THREE.Vector2(W, -S)]));
  const land = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: GRASS, roughness: 1 }));
  land.rotation.x = -Math.PI / 2;
  land.position.y = y0 + 0.4;
  root.add(land);

  // Where it was cut: turf over the rock (a lip of it hanging over the edge), a band of soil, roots
  const H = plan.half;
  const lip = (x0: number, z0: number, x1: number, z1: number) => put(boxGeo, (x0 + x1) / 2, y0 + 0.2, (z0 + z1) / 2, Math.abs(x1 - x0), 0.4, Math.abs(z1 - z0), GRASS);
  lip(-W, plan.z1 - 6, -H + 0.5, plan.z0 + 6);
  lip(H - 0.5, plan.z1 - 6, W, plan.z0 + 6);
  lip(-H, plan.z0 - 0.5, H, plan.z0 + 6);
  lip(-H, plan.z1 - 6, H, plan.z1 + 0.5);
  const SOIL = 1.6;
  put(boxGeo, -H + 0.04, y0 - SOIL / 2, (plan.z0 + plan.z1) / 2, 0.1, SOIL, plan.z0 - plan.z1, '#5a3e2a');
  put(boxGeo, H - 0.04, y0 - SOIL / 2, (plan.z0 + plan.z1) / 2, 0.1, SOIL, plan.z0 - plan.z1, '#5a3e2a');
  put(boxGeo, 0, y0 - SOIL / 2, plan.z0 - 0.04, H * 2, SOIL, 0.1, '#5a3e2a');
  put(boxGeo, 0, y0 - SOIL / 2, plan.z1 + 0.04, H * 2, SOIL, 0.1, '#5a3e2a');
  const root_ = (x: number, z: number) => {
    const len = between(1, 4);
    put(boxGeo, x, y0 - SOIL * 0.4 - len / 2, z, 0.14, len, 0.14, '#4a3424', 0, (rand() - 0.5) * 0.3);
  };
  for (let z = plan.z1 + 1; z < plan.z0 - 1; z += between(1.2, 3)) { root_(-H + 0.12, z); root_(H - 0.12, z); }
  for (let x = -H + 1; x < H - 1; x += between(1.2, 3)) { root_(x, plan.z0 - 0.12); root_(x, plan.z1 + 0.12); }

  // Fields: big patches of colour over the land, hedgerows round them (the land's cut through, so are they)
  const FIELD = 60;
  for (let fx = -6; fx < 6; fx++) {
    for (let fz = Math.floor((N - 360) / FIELD); fz < Math.ceil((S + 360) / FIELD); fz++) {
      const x0 = fx * FIELD + 6, z0 = fz * FIELD;
      const xs = [x0, x0 + FIELD], zs = [z0, z0 + FIELD];
      // (cut to the hole's edge: the bits either side of it)
      const pieces: [number, number, number, number][] = [];
      const cutX = (a: number, b: number) => {
        if (b <= -W || a >= W) return [[a, b]];
        const out: [number, number][] = [];
        if (a < -W) out.push([a, -W]);
        if (b > W) out.push([W, b]);
        return out;
      };
      const crosses = zs[1] > N && zs[0] < S;
      for (const [a, b] of crosses ? cutX(xs[0], xs[1]) : [[xs[0], xs[1]]]) pieces.push([a, zs[0], b, zs[1]]);
      for (const [a, za, b, zb] of pieces) {
        if (b - a < 4) continue;
        put(boxGeo, (a + b) / 2, y0 + 0.43, (za + zb) / 2, b - a - 3, 0.06, zb - za - 3, pick(FIELDS));
        // Hedges: along its south and west sides, a gap or two
        for (const [hx0, hz0, hx1, hz1] of [[a, za, b, za], [a, za, a, zb]] as const) {
          const len = Math.hypot(hx1 - hx0, hz1 - hz0);
          for (let t = 0; t < len; t += 6) {
            if (rand() < 0.12) continue;
            const f = (t + 3) / len;
            const hx = hx0 + (hx1 - hx0) * f, hz = hz0 + (hz1 - hz0) * f;
            if (!clear(hx, hz, 1.5)) continue;
            block(hx, hz, hx1 === hx0 ? 2.2 : 6.4, between(2.2, 3), hx1 === hx0 ? 6.4 : 2.2, pick(LEAVES), y0 + 0.4);
            if (rand() < 0.06) tree(hx, hz);
          }
        }
      }
    }
  }

  // Trees: oaks (round crowns), poplars (tall thin ones), thickest near the edge
  function tree(x: number, z: number) {
    if (rand() < 0.3) {
      const h = between(18, 26);
      put(trunkGeo, x, y0 + 3, z, 0.7, 6, 0.7, '#5a4030');
      put(blobGeo, x, y0 + h / 2 + 2, z, 2.6, h / 2, 2.6, pick(LEAVES));
      return;
    }
    const h = between(7, 11), r = between(5, 8);
    put(trunkGeo, x, y0 + h / 2, z, between(0.9, 1.3), h, between(0.9, 1.3), '#5a4030');
    for (let k = 0; k < 4; k++) put(blobGeo, x + between(-r, r) * 0.45, y0 + h + between(0, r * 0.7), z + between(-r, r) * 0.45, r * between(0.7, 1), r * between(0.6, 0.85), r * between(0.7, 1), pick(LEAVES), rand() * 3);
  }
  for (let i = 0; i < 260; i++) {
    const side = rand();
    const out = 8 + Math.pow(rand(), 1.6) * 170;
    let x: number, z: number;
    if (side < 0.6) { x = (rand() < 0.5 ? -1 : 1) * (W + out); z = between(N - 40, S + 40); }
    else { x = between(-W - 60, W + 60); z = rand() < 0.5 ? N - out : S + out; }
    if (Math.abs(x) < 16 && (z > S || z < N)) continue; // (not on the roads)
    if (clear(x, z, 6)) tree(x, z);
  }

  // The roads into town, cut off at the edge, cars left at the end; houses along them
  const ROAD = 4.5;
  for (const dir of [1, -1]) {
    const from = dir > 0 ? plan.z0 - 0.4 : plan.z1 + 0.4, len = 420;
    put(boxGeo, 0, y0 + 0.46, from + (dir * len) / 2, ROAD * 2, 0.08, len, '#3a3c42');
    for (let t = 3; t < len; t += 9) put(boxGeo, 0, y0 + 0.51, from + dir * t, 0.25, 0.02, 4, '#f0f0e8');
    // Cars: stopped short of the edge, one with its nose over it
    for (const [x, t, nose] of [[-2.2, 1.5, true], [2.2, 9, false], [-2.2, 16, false], [2.4, 30, false]] as const) {
      const c = pick(CARS), cz = from + dir * t;
      put(boxGeo, x, y0 + 0.4 + 0.45 + 0.25, cz, 1.8, 0.9, 4.4, c, 0, nose ? -dir * 0.08 : 0);
      put(boxGeo, x, y0 + 0.4 + 1.15 + 0.25, cz + dir * 0.3, 1.6, 0.7, 2.4, '#2a3038');
    }
    // A sign by the road
    block(ROAD + 1.5, from + dir * 12, 0.15, 2.4, 0.15, '#a0a4a8', y0 + 0.4);
    block(ROAD + 1.5, from + dir * 12, 1.4, 1, 0.08, '#e8e8e0', y0 + 2.6);
    // Houses: both sides, a garden in front, the nearest by the edge
    for (let t = 6; t < len - 20; t += between(14, 20)) {
      for (const side of [-1, 1]) {
        if (rand() < 0.15) continue;
        const x = side * between(15, 19), z = from + dir * t;
        const w = between(8, 10), d = between(8, 11), h = between(5, 6.5);
        block(x, z, w, h, d, pick(WALLS), y0 + 0.4);
        // (a gable roof: a box turned 45 degrees along the house)
        const r = w / Math.SQRT2;
        put(boxGeo, x, y0 + 0.4 + h, z, r, r, d + 0.6, pick(ROOFS), 0, 0);
        const last = batches.get(boxGeo)!.at(-1)!;
        last.m.multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 4));
        block(x + side * (w / 2 - 1.5), z + between(-2, 2), 1, 2, 1, '#8a4a3a', y0 + 0.4 + h + 1.5); // (chimney)
        // A hedge along the front garden
        block(side * 8, z, 1, 1.2, d + 4, pick(LEAVES), y0 + 0.4);
      }
    }
  }

  // Cows, by the edge (white, black patches)
  for (let i = 0; i < 18; i++) {
    const x = (rand() < 0.5 ? -1 : 1) * (W + between(4, 40)), z = between(N, S);
    const ry = rand() * Math.PI * 2;
    const dx = Math.sin(ry), dz = Math.cos(ry);
    block(x, z, 0.9, 1.4, 2.4, '#f4f0e8', y0 + 0.4 + 0.8, ry);
    block(x + dx * 0.3, z + dz * 0.3, 0.95, 0.7, 0.9, '#2a2420', y0 + 0.4 + 1.5, ry);
    block(x + dx * 1.45, z + dz * 1.45, 0.6, 0.7, 0.7, '#f4f0e8', y0 + 0.4 + 1.6, ry);
    for (const [lx, lz] of [[-0.3, -0.9], [0.3, -0.9], [-0.3, 0.9], [0.3, 0.9]]) block(x + lx * Math.cos(ry) + lz * dx, z - lx * Math.sin(ry) + lz * dz, 0.22, 0.8, 0.22, '#e8e0d4', y0 + 0.4, ry);
  }

  // The next village's church, past the far end: its spire over everything
  {
    const cx = 34, cz = N - 70;
    block(cx, cz, 12, 13, 30, '#c8c0b0', y0 + 0.4);
    put(boxGeo, cx, y0 + 0.4 + 13, cz, 12 / Math.SQRT2, 12 / Math.SQRT2, 30.4, '#4a4a52');
    batches.get(boxGeo)!.at(-1)!.m.multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 4));
    block(cx, cz + 18, 9, 30, 9, '#c8c0b0', y0 + 0.4);
    put(pyramidGeo, cx, y0 + 0.4 + 30 + 13, cz + 18, 9.4, 26, 9.4, '#4a4a52');
    block(cx, cz + 22.6, 3, 4, 0.2, '#e8e0c8', y0 + 22); // (its clock)
  }

  // The pylons: two lines across the land and the hole, every 90 m; their wires sagging between
  const lattice: number[] = [], wires: number[] = [];
  const seg = (a: THREE.Vector3, b: THREE.Vector3, into = lattice) => into.push(a.x, a.y, a.z, b.x, b.y, b.z);
  const PH = 38, ARMS = [26, 33], REACH = 7;
  const pylon = (x: number, z: number) => {
    const base = y0 + 0.4;
    const at = (h: number, sx: number, sz: number) => {
      const half = 4.5 - (3.7 * h) / PH;
      return new THREE.Vector3(x + sx * half, base + h, z + sz * half);
    };
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const levels = [0, 6, 12, 18, 24, 30, PH];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = corners[i], [bx, bz] = corners[(i + 1) % 4];
      for (let l = 0; l < levels.length - 1; l++) {
        const h0 = levels[l], h1 = levels[l + 1];
        seg(at(h0, ax, az), at(h1, ax, az));
        seg(at(h0, ax, az), at(h1, bx, bz));
        seg(at(h0, bx, bz), at(h1, ax, az));
        seg(at(h1, ax, az), at(h1, bx, bz));
      }
    }
    seg(at(PH, 0, 0).setY(base + PH), new THREE.Vector3(x, base + PH + 4, z));
    for (const h of ARMS) {
      const y = base + h;
      for (const s of [-1, 1]) {
        seg(new THREE.Vector3(x, y, z), new THREE.Vector3(x + s * REACH, y, z));
        seg(new THREE.Vector3(x + s * REACH, y, z), new THREE.Vector3(x + s * 1.5, y - 3, z));
      }
    }
    return [ARMS[0], ARMS[1]].flatMap((h) => [-1, 1].map((s) => new THREE.Vector3(x + s * REACH, base + h - 1.5, z)));
  };
  /** A wire from a to b, sagging `sag` in the middle. */
  const wire = (a: THREE.Vector3, b: THREE.Vector3, sag: number) => {
    const n = 16;
    let prev = a.clone();
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const p = a.clone().lerp(b, t);
      p.y -= sag * 4 * t * (1 - t);
      seg(prev, p, wires);
      prev = p;
    }
  };
  for (const lineZ of [140, -20]) {
    // (the line runs east to west across the hole; the pylons along it either side, none in the hole)
    const xs: number[] = [];
    for (let x = W + 26; x < 600; x += 90) xs.push(x);
    const all = [...xs.map((x) => -x).reverse(), ...xs];
    const tips = all.map((x) => pylon(x, lineZ));
    for (let i = 0; i + 1 < all.length; i++) {
      const span = all[i + 1] - all[i];
      for (let k = 0; k < 4; k++) wire(tips[i][k], tips[i + 1][k], span > 100 ? 14 : 6);
    }
  }
  const lineMat = (c: string) => new THREE.LineBasicMaterial({ color: c });
  for (const [pts, c] of [[lattice, '#7a8088'], [wires, '#2a2a30']] as const) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    root.add(new THREE.LineSegments(g, lineMat(c)));
  }

  // All of it, one mesh to a shape
  for (const [geo, parts] of batches) {
    const flat = geo === blobGeo;
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: flat }), parts.length);
    parts.forEach((p, i) => { m.setMatrixAt(i, p.m); m.setColorAt(i, p.c); });
    m.frustumCulled = false;
    m.receiveShadow = true;
    root.add(m);
  }
}
