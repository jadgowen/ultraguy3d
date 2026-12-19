// What's round VANTAGE's stage (POINT OF VIEW): not an empty pastel sky, but the rest of its world, all of it
// only true from somewhere else. Close in round the way through, never in it:
//  - A sea of cloud below, so the drop's into something (it's still a long way down).
//  - Towers standing up out of the cloud, stairs winding round them and stopping in mid-air.
//  - The same towers upside down, hanging from nothing over them; arches, some the right way up, some not.
//  - Flights of stairs going up walls, along ceilings that aren't there, round corners into themselves.
// Nothing solid: it keeps clear of the level's own blocks, and out of every eye's line of sight (a bridge's
// pieces hang a long way out along it).
import * as THREE from 'three';
import type { Block } from '../game/level';
import { type VantageSpec, bridgeMiddle } from '../game/vantage';

export interface EscherPlan {
  /** The cloud sea's height. */
  clouds: number;
  /** How close to the way through anything stands (and how far out it goes). */
  near: number;
  far: number;
}

const STONE = ['#f0e8dc', '#e8d0c0', '#d8c8e8', '#f4c8b8', '#e0d8ec', '#f2dcd0'];
const CLOUD = '#fbeef0';

export function buildEscher(root: THREE.Object3D, plan: EscherPlan, rand: () => number, blocks: readonly Block[], vantages: readonly VantageSpec[] = []): void {
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const between = (a: number, b: number) => a + (b - a) * rand();
  const parts: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const puffs: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const o = new THREE.Object3D();
  /** A box, centred, turned (ry about the vertical, then rz about its length), into `into`. */
  const put = (x: number, y: number, z: number, sx: number, sy: number, sz: number, colour: string, ry = 0, into = parts) => {
    o.position.set(x, y, z);
    o.rotation.set(0, ry, 0);
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    into.push({ m: o.matrix.clone(), c: new THREE.Color(colour).offsetHSL(0, 0, (rand() - 0.5) * 0.04) });
  };
  /** Within a frame: everything a structure adds goes through this, so it can be stood on its side or its head. */
  const frame = new THREE.Matrix4();
  const putIn = (x: number, y: number, z: number, sx: number, sy: number, sz: number, colour: string, ry = 0) => {
    put(x, y, z, sx, sy, sz, colour, ry);
    const last = parts[parts.length - 1];
    last.m.premultiply(frame);
  };

  // The way through: the level's floors, platforms and walls (what's hung far below doesn't count)
  const solid = blocks.filter((b) => b.max.y > plan.clouds + 5);
  let lo = new THREE.Vector2(Infinity, Infinity), hi = new THREE.Vector2(-Infinity, -Infinity);
  for (const b of solid) {
    lo = new THREE.Vector2(Math.min(lo.x, b.min.x), Math.min(lo.y, b.min.z));
    hi = new THREE.Vector2(Math.max(hi.x, b.max.x), Math.max(hi.y, b.max.z));
  }
  /** How far a point is from the nearest of it, across the ground. */
  const away = (x: number, z: number) => {
    let d = Infinity;
    for (const b of solid) {
      const dx = Math.max(b.min.x - x, 0, x - b.max.x), dz = Math.max(b.min.z - z, 0, z - b.max.z);
      d = Math.min(d, Math.hypot(dx, dz));
    }
    return d;
  };

  // Each eye's line of sight, out past its farthest piece
  const sights = vantages.map((v) => {
    const m = bridgeMiddle(v), k = Math.max(...v.depth, 1) * 1.2;
    return { ax: v.eye.x, az: v.eye.z, bx: v.eye.x + (m.x - v.eye.x) * k, bz: v.eye.z + (m.z - v.eye.z) * k };
  });
  const inSight = (x: number, z: number) => sights.some((l) => {
    const dx = l.bx - l.ax, dz = l.bz - l.az, len = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - l.ax) * dx + (z - l.az) * dz) / len));
    return Math.hypot(x - (l.ax + dx * t), z - (l.az + dz * t)) < 24;
  });

  // The cloud sea: a floor of it, out to the horizon, and puffs heaped on it
  const R = 1500;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2), new THREE.MeshStandardMaterial({ color: CLOUD, roughness: 1, emissive: CLOUD, emissiveIntensity: 0.25 }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.set((lo.x + hi.x) / 2, plan.clouds, (lo.y + hi.y) / 2);
  root.add(sea);
  for (let i = 0; i < 220; i++) {
    const x = between(lo.x - plan.far, hi.x + plan.far), z = between(lo.y - plan.far, hi.y + plan.far);
    const r = between(8, 22);
    put(x, plan.clouds + r * 0.15, z, r * between(1.2, 2), r * 0.45, r * between(1, 1.6), CLOUD, rand() * 3, puffs);
  }

  // A tower: a shaft from the clouds to `top`, a cap, and a stair winding round it (a step every so far),
  // stopping short; in its frame (so it can hang upside down)
  const tower = (x: number, z: number, top: number, w: number) => {
    const colour = pick(STONE);
    const base = plan.clouds - 4;
    putIn(x, (base + top) / 2, z, w, top - base, w, colour);
    putIn(x, top + 0.6, z, w + 1.6, 1.2, w + 1.6, pick(STONE));
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) putIn(x + dx * (w / 2 + 0.5), top + 2, z + dz * (w / 2 + 0.5), 0.9, 1.6, 0.9, colour);
    // The stair round it: up from somewhere below, a quarter turn at a time, stopping in mid-air
    const r = w / 2 + 1.4, steps = 8 + Math.floor(rand() * 30), from = top - steps * 0.45 - between(0, 6);
    const start = rand() * Math.PI * 2;
    for (let k = 0; k < steps; k++) {
      const a = start + k * 0.32;
      putIn(x + Math.cos(a) * r, from + k * 0.45, z + Math.sin(a) * r, 2.2, 0.35, 1.2, pick(STONE), -a);
    }
  };
  // An arch: two piers and a lintel
  const arch = (x: number, z: number, y: number, w: number, h: number, ry: number) => {
    const colour = pick(STONE), c = Math.cos(ry), s = Math.sin(ry);
    for (const side of [-1, 1]) putIn(x + c * side * w / 2, y + h / 2, z - s * side * w / 2, 1.6, h, 1.6, colour, ry);
    putIn(x, y + h + 0.8, z, w + 1.6, 1.6, 1.8, colour, ry);
  };
  // A flight of stairs, `n` steps, up along its own x
  const flight = (x: number, y: number, z: number, n: number, ry: number) => {
    const colour = pick(STONE), c = Math.cos(ry), s = Math.sin(ry);
    for (let k = 0; k < n; k++) putIn(x + c * k * 0.8, y + k * 0.5 - 0.25 * k, z - s * k * 0.8, 0.8, 0.5 + 0.5 * k, 3, colour, ry);
    putIn(x + c * (n + 0.5) * 0.8, y + n * 0.5 - 0.5, z - s * (n + 0.5) * 0.8, 2.4, 0.5, 3, colour, ry);
  };

  const set = (m: THREE.Matrix4) => frame.copy(m);
  const ident = new THREE.Matrix4();
  let placed = 0;
  for (let tries = 0; tries < 2000 && placed < 120; tries++) {
    const x = between(lo.x - plan.far, hi.x + plan.far), z = between(lo.y - plan.far, hi.y + plan.far);
    const d = away(x, z);
    if (d < plan.near || d > plan.far || inSight(x, z)) continue;
    placed++;
    const kind = rand();
    if (kind < 0.4) {
      // Up out of the clouds
      set(ident);
      tower(x, z, between(-6, 45), between(5, 11));
    } else if (kind < 0.6) {
      // Upside down, hung from the sky: built the right way up, then turned over about its own top
      const top = between(-10, 20), hang = between(45, 70);
      set(new THREE.Matrix4().makeTranslation(0, top + hang, 0).multiply(new THREE.Matrix4().makeRotationX(Math.PI)).multiply(new THREE.Matrix4().makeTranslation(0, -top, 0)));
      tower(x, -z, top, between(4, 9));
      // (turning about x flips z: so build it at -z, and it lands at z)
    } else if (kind < 0.8) {
      // An arch, the right way up on a slab in the air, or on its side, or on its head
      const y = between(-5, 35), ry = rand() * Math.PI;
      const turn = pick([0, Math.PI / 2, Math.PI]);
      set(new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(turn)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z)));
      putIn(x, y - 0.5, z, between(10, 16), 1, between(6, 10), pick(STONE), ry);
      arch(x, z, y, between(5, 8), between(6, 10), ry);
    } else {
      // Stairs, on a slab, its slab turned on its side or upside down (they go up the wall, along the ceiling)
      const y = between(-5, 40), ry = rand() * Math.PI * 2;
      const turn = pick([Math.PI / 2, -Math.PI / 2, Math.PI, 0]);
      set(new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationX(turn)).multiply(new THREE.Matrix4().makeTranslation(-x, -y, -z)));
      putIn(x, y - 0.75, z, 18, 1, 8, pick(STONE), ry);
      flight(x - Math.cos(ry) * 6, y, z + Math.sin(ry) * 6, 8 + Math.floor(rand() * 6), ry);
    }
  }

  for (const [list, mat] of [
    [parts, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8 })],
    [puffs, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: CLOUD, emissiveIntensity: 0.2, flatShading: true })],
  ] as const) {
    if (!list.length) continue;
    const geo = list === puffs ? new THREE.DodecahedronGeometry(1, 1) : new THREE.BoxGeometry(1, 1, 1);
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((p, i) => { m.setMatrixAt(i, p.m); m.setColorAt(i, p.c); });
    m.frustumCulled = false;
    m.receiveShadow = true;
    root.add(m);
  }
}
