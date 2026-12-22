// Scenery: what makes a stage a place and not blocks floating in a big empty sky. None of it is solid
// (it's never where you can walk: it hugs the walls, hangs overhead, or stands outside the stage), and it's
// all built from the level's own blocks, so it fits whatever the map is.
//  - Facades: the tall walls round the stage become the backs of houses: rows of windows (some shuttered),
//    stone bands between the floors, doors and awnings at the street, a balcony here and there, banners.
//  - Wires strung across from wall to wall, high up, with washing and flags on them, swaying.
//  - A skyline past the rims (more of the city, up on the canyon's edge), and mesas far out in the haze.
//  - Birds wheeling high over it, and dust drifting in the light round you.
// Level.scenery says which (src/game/level.ts). Drawn with instancing: a handful of draw calls in all.
import * as THREE from 'three';
import { type ReefSpot, reefLife } from './reef';
import { buildCoast } from './coast';
import { buildBog } from './bog';
import { buildFortress } from './fortress';
import { buildEdge } from './worldedge';
import { buildViaduct } from './viaduct';
import { buildCountryside } from './countryside';
import { buildEscher } from './escher';
import { Box3 } from 'three';
import { type Block, type Current, type Level, type SceneryPlan, type Theme, currentOn } from '../game/level';
import { COLLAPSE_PLANE } from './world';

/** A small seeded random (so a stage looks the same every time). */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CLOTH = ['#c84a3a', '#e8b040', '#3a8ac0', '#d86a8a', '#6aa84a', '#f0e8d0', '#8a5ac0', '#e87830'];

/** Instances of one shape in one material, gathered up and then made into one InstancedMesh. */
class Batch {
  readonly mats: THREE.Matrix4[] = [];
  readonly colours: THREE.Color[] = [];
  constructor(readonly geo: THREE.BufferGeometry, readonly mat: THREE.Material, readonly tinted = false) {}
  add(o: THREE.Object3D, colour?: string | THREE.Color): void {
    o.updateMatrix();
    this.mats.push(o.matrix.clone());
    this.colours.push(new THREE.Color(colour ?? '#ffffff'));
  }
  build(root: THREE.Object3D, shadows = false): THREE.InstancedMesh | null {
    if (!this.mats.length) return null;
    const m = new THREE.InstancedMesh(this.geo, this.mat, this.mats.length);
    this.mats.forEach((x, i) => m.setMatrixAt(i, x));
    if (this.tinted) this.colours.forEach((c, i) => m.setColorAt(i, c));
    m.castShadow = shadows;
    m.receiveShadow = true;
    m.frustumCulled = false; // spread over the whole stage: its bounds would be wrong
    root.add(m);
    return m;
  }
}

interface Face {
  /** A point on the wall's face, at the street. */
  x: number;
  z: number;
  /** Out of the wall. */
  nx: number;
  nz: number;
  /** Where the facade starts (the street, or the top of what's built against it) and the wall's top. */
  y0: number;
  y1: number;
  /** On the canyon's walls (not a house in the street): wires go across between these. */
  tall: boolean;
  /** A roof's side, standing up out of nothing: no doors (nothing to walk in from). */
  bare?: boolean;
  /** The group of the block it's on: it goes when that's deleted. */
  group?: string;
}

/** What scenery returns: called every frame. */
export interface Scenery {
  update(time: number, eye: THREE.Vector3): void;
  /** A group was deleted, or came back: its windows go with it. */
  /** Each group's own bits (windows, doors, sills). */
  nodes: ReadonlyMap<string, THREE.Object3D>;
  culled(group: string): void;
  restored(group: string): void;
}

export function buildScenery(root: THREE.Object3D, level: Level, plan: SceneryPlan): Scenery {
  const theme = level.theme as Theme;
  const rand = seeded(plan.seed ?? 7);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const blocks = level.blocks;
  const solidAt = (x: number, y: number, z: number) =>
    blocks.some((b) => x > b.min.x && x < b.max.x && y > b.min.y && y < b.max.y && z > b.min.z && z < b.max.z);
  /** The street under a point: the highest top at or below `y` there (null: nothing). */
  const groundAt = (x: number, z: number, y: number): number | null => {
    let best: number | null = null;
    for (const b of blocks) if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && b.max.y <= y && (best === null || b.max.y > best)) best = b.max.y;
    return best;
  };

  // The tall walls, and their faces that look onto the stage, a column (2 m) at a time
  const tall = blocks.filter((b) => b.kind === 'wall' && !(b.unseen && level.unfold) && b.max.y >= (plan.wallsFrom ?? 18));
  // ...and the houses in the street (the tower too), if this stage has them
  const houses = plan.housesFrom === undefined ? [] : blocks.filter((b) => b.kind === 'block' && !b.group && !b.sheets && b.max.y >= plan.housesFrom! && b.max.y <= (plan.housesTo ?? Infinity));
  // ...and the buildings whose roofs the stage is (Mission 1)
  const roofs = plan.roofsFrom === undefined ? [] : blocks.filter((b) => b.kind === 'floor' && b.max.y - b.min.y >= plan.roofsFrom!);
  const faces: Face[] = [];
  const STEP = 2;
  /** A tall wall's side this short is the end of it (the side of a way through): left plain. */
  const SHORT_END = 3;
  for (const w of [...tall, ...houses, ...roofs]) {
    const isRoof = roofs.includes(w);
    const isTall = tall.includes(w);
    const room = isTall ? 6 : 2.5; // how much wall it needs to be worth a facade
    const sides: [number, number, number, number, 'x' | 'z'][] = [
      [w.max.x, 0, 1, 0, 'z'], [w.min.x, 0, -1, 0, 'z'], [0, w.max.z, 0, 1, 'x'], [0, w.min.z, 0, -1, 'x'],
    ];
    for (const [fx, fz, nx, nz, along] of sides) {
      const lo = along === 'z' ? w.min.z : w.min.x, hi = along === 'z' ? w.max.z : w.max.x;
      // A tall wall's short end (the side of a way through it): plain, no facade (its
      // doors, awnings and shutters would hang out into the way, and a washing line would go across it)
      if (isTall && hi - lo < SHORT_END) continue;
      for (let s = lo + STEP / 2; s < hi; s += STEP) {
        const x = along === 'z' ? fx : s, z = along === 'z' ? s : fz;
        const ox = x + nx * 0.5, oz = z + nz * 0.5;
        // (Standing up out of nothing: windows a good way down it)
        const g = groundAt(ox, oz, w.max.y - 2) ?? Math.max(w.min.y, w.max.y - 14);
        if (g > w.max.y - room) continue;
        // Above whatever's built against it
        let y0 = g;
        while (y0 < w.max.y - room && solidAt(ox, y0 + 0.3, oz)) y0 += 0.5;
        // (A side up against another block all the way up, like two roofs side by side, isn't a facade: its
        // trim would end up inside the other one, its top flush with the roof, the two flickering through)
        if (y0 > w.max.y - room || solidAt(ox, y0 + 0.3, oz)) continue;
        if (plan.clear?.some((r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1)) continue;
        faces.push({ x, z, nx, nz, y0, y1: w.max.y, tall: isTall, ...(isRoof ? { bare: true } : {}), ...(w.group ? { group: w.group } : {}) });
      }
    }
  }

  const box = new THREE.BoxGeometry(1, 1, 1);
  const stone = new THREE.MeshStandardMaterial({ color: plan.trim ?? '#ecdcbc', roughness: 0.9 });
  const pane = new THREE.MeshStandardMaterial({ color: '#2a2234', roughness: 0.25, metalness: 0.3, emissive: '#1a1020', emissiveIntensity: 0.3 });
  const doorMat = new THREE.MeshStandardMaterial({ color: '#3a2418', roughness: 0.8 });
  const tint = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 });
  const cloth = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide });
  // A set of batches for each group (a deleted roof takes its windows with it); '' is everything else
  // (Evening: lit windows, warm, each its own shade)
  const glowing = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const WARM = ['#ffd890', '#ffc070', '#ffe8b0', '#ffb860', '#f0e0ff'];
  const sets = new Map<string, { windows: Batch; trims: Batch; doors: Batch; coloured: Batch; lit: Batch }>();
  const setFor = (g = '') => {
    let k = sets.get(g);
    if (!k) sets.set(g, (k = { windows: new Batch(box, pane), trims: new Batch(box, stone), doors: new Batch(box, doorMat), coloured: new Batch(box, tint, true), lit: new Batch(box, glowing, true) }));
    return k;
  };
  let windows: Batch, trims: Batch, doors: Batch, coloured: Batch, lit: Batch;
  const o = new THREE.Object3D();
  /** Places `o` on a face: `across` along the wall, `up` from y, `out` from the wall, sized w x h x d. */
  const onFace = (f: Face, across: number, y: number, out: number, w: number, h: number, d: number, tilt = 0) => {
    const ax = -f.nz, az = f.nx; // along the wall
    o.position.set(f.x + ax * across + f.nx * out, y, f.z + az * across + f.nz * out);
    o.rotation.set(tilt, Math.atan2(f.nx, f.nz), 0, 'YXZ');
    o.scale.set(w, h, d);
  };

  const FLOOR = 3.2;
  faces.forEach((f, i) => {
    ({ windows, trims, doors, coloured, lit } = setFor(f.group));
    const shutter = pick(CLOTH);
    // Street level: a door, every few columns, with an awning over some of them
    if (!f.bare && i % 3 === 0 && rand() < 0.7) {
      onFace(f, 0, f.y0 + 1.1, 0.04, 1.1, 2.2, 0.1);
      doors.add(o);
      onFace(f, 0, f.y0 + 2.3, 0.08, 1.4, 0.2, 0.2);
      trims.add(o);
      if (rand() < 0.6) {
        onFace(f, 0, f.y0 + 2.9, 0.6, 1.9, 0.08, 1.2, 0.35);
        coloured.add(o, pick(CLOTH));
      }
    }
    // Floors of windows, stone bands between
    for (let y = f.y0 + FLOOR, n = 1; y < f.y1 - 1.5; y += FLOOR, n++) {
      if (n % 2 === 0) {
        onFace(f, 0, y - 0.9, 0.1, STEP + 0.02, 0.22, 0.22);
        trims.add(o);
      }
      if (rand() < 0.22) continue; // blank wall
      onFace(f, 0, y + 0.3, 0.03, 0.8, 1.2, 0.1);
      if (plan.litWindows && rand() < plan.litWindows) lit.add(o, pick(WARM));
      else windows.add(o);
      onFace(f, 0, y - 0.35, 0.1, 1.05, 0.12, 0.22); // the sill
      trims.add(o);
      if (rand() < 0.35) {
        // Shutters, open
        for (const s of [-1, 1]) {
          onFace(f, s * 0.62, y + 0.3, 0.06, 0.4, 1.2, 0.05);
          coloured.add(o, shutter);
        }
      }
      if (n <= 4 && rand() < 0.1) {
        // A balcony, and its rail
        onFace(f, 0, y - 0.45, 0.5, 1.8, 0.15, 1);
        trims.add(o);
        onFace(f, 0, y - 0.1, 0.98, 1.8, 0.55, 0.05);
        coloured.add(o, '#6a4a3a');
      }
    }
    // A cornice along the top (just outside the wall, so its top doesn't fight the roof's)
    onFace(f, 0, f.y1 - 0.16, 0.16, STEP + 0.02, 0.3, 0.3);
    trims.add(o);
    // A banner down the wall, now and then
    if (rand() < 0.06 && f.y1 - f.y0 > 12) {
      onFace(f, 0, f.y0 + 9, 0.12, 1.1, 5, 0.04);
      coloured.add(o, pick(CLOTH));
    }
  });
  // The world's edge cuts these too (Mission 7)
  if (level.collapse) for (const m of [stone, pane, doorMat, tint, cloth]) { m.clippingPlanes = [COLLAPSE_PLANE]; m.clipShadows = true; }
  const groupNodes = new Map<string, THREE.Object3D>();
  for (const [g, k] of sets) {
    const node = g ? new THREE.Group() : root;
    if (g) {
      root.add(node);
      groupNodes.set(g, node);
    }
    for (const b of [k.windows, k.trims, k.doors, k.coloured, k.lit]) b.build(node);
  }

  // Wires across, wall to wall, high up, with washing and flags on them
  const westward = faces.filter((f) => f.tall && f.nx === 1), eastward = faces.filter((f) => f.tall && f.nx === -1);
  const wire: number[] = [];
  const flagBase: { m: THREE.Matrix4; phase: number }[] = [];
  const flags = new Batch(new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0), cloth, true);
  let lastZ = -Infinity;
  if (plan.wireEvery !== 0) for (const a of [...westward].sort((p, q) => p.z - q.z)) {
    if (Math.abs(a.z - lastZ) < (plan.wireEvery ?? 12)) continue;
    const b = eastward.find((q) => Math.abs(q.z - a.z) < 0.01);
    if (!b) continue;
    // (Not across a gate kept clear)
    if (plan.clear?.some((r) => a.z >= r.z0 && a.z <= r.z1 && a.x <= r.x1 && b.x >= r.x0)) continue;
    // High up the walls (on low ones, nearer their tops), and well over anyone's head
    const top = Math.min(a.y1, b.y1), base = Math.max(a.y0, b.y0);
    const h = top - Math.min(6, (top - base) * 0.25) - rand() * Math.min(8, (top - base) * 0.2);
    const span = b.x - a.x;
    // Nothing in the way (the tower...)
    let clear = h > base + 4.5;
    for (let k = 1; k < 10 && clear; k++) if (solidAt(a.x + (span * k) / 10, h - 1.5, a.z)) clear = false;
    if (!clear) continue;
    lastZ = a.z;
    const sag = span * 0.05;
    const at = (t: number) => new THREE.Vector3(a.x + span * t, h - sag * 4 * t * (1 - t), a.z);
    const N = 12;
    for (let k = 0; k < N; k++) {
      const p = at(k / N), q = at((k + 1) / N);
      wire.push(p.x, p.y, p.z, q.x, q.y, q.z);
    }
    for (let t = 0.08; t < 0.92; t += 0.06) {
      if (rand() < 0.4) continue;
      const p = at(t);
      const w = 0.4 + rand() * 0.5, hh = 0.5 + rand() * 0.6;
      o.position.copy(p);
      o.rotation.set(0, 0, 0);
      o.scale.set(w, hh, 1);
      o.updateMatrix();
      flagBase.push({ m: o.matrix.clone(), phase: rand() * 6 });
      flags.add(o, pick(CLOTH));
    }
  }
  if (wire.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
    root.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#2a2020', clippingPlanes: level.collapse ? [COLLAPSE_PLANE] : null })));
  }
  const flagMesh = flags.build(root);

  // The stage's bounds: the city carries on past them, and mesas stand far out
  const lo = new THREE.Vector3(Infinity, 0, Infinity), hi = new THREE.Vector3(-Infinity, 0, -Infinity);
  for (const b of blocks) {
    lo.x = Math.min(lo.x, b.min.x); lo.z = Math.min(lo.z, b.min.z);
    hi.x = Math.max(hi.x, b.max.x); hi.z = Math.max(hi.z, b.max.z);
  }
  if (plan.frame) {
    lo.set(plan.frame.x0, 0, plan.frame.z0);
    hi.set(plan.frame.x1, 0, plan.frame.z1);
  }
  const rim = Math.max(...tall.map((b: Block) => b.max.y), 0);
  const skyline = new Batch(box, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }), true);
  const skyWin = new Batch(box, pane);
  const town = [theme.block, plan.trim ?? '#ecdcbc', '#d8b890', '#c89a70', '#b8a890'];
  const DOWN = 60; // they go a long way down (no bottoms showing over nothing)
  const wet = (z: number, d: number) => !!plan.river && z + d / 2 > plan.river.z0 - 4 && z - d / 2 < plan.river.z1 + 4;
  const tower = (x: number, z: number, w: number, d: number, h: number) => {
    if (wet(z, d)) return; // not in the river
    o.position.set(x, rim - 2 + (h - DOWN) / 2, z);
    o.rotation.set(0, 0, 0);
    o.scale.set(w, h + DOWN, d);
    skyline.add(o, pick(town));
    // A few dark window rows on it
    for (let y = rim + 2; y < rim - 2 + h - 1; y += 3.2) {
      for (const [sx, sz, fw, fd] of [[0, d / 2, w * 0.8, 0.1], [0, -d / 2, w * 0.8, 0.1], [w / 2, 0, 0.1, d * 0.8], [-w / 2, 0, 0.1, d * 0.8]]) {
        if (rand() < 0.3) continue;
        o.position.set(x + sx, y, z + sz);
        o.scale.set(fw, 0.9, fd);
        skyWin.add(o);
      }
    }
  };
  const BAND = 40; // how deep the city goes back from the rim
  if (plan.skyline !== false) for (let z = lo.z - BAND; z < hi.z + BAND; z += 7 + rand() * 6) {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        if (rand() < 0.25) continue;
        const w = 5 + rand() * 8, d = 5 + rand() * 7;
        const x = side < 0 ? lo.x - 4 - w / 2 - k * 13 - rand() * 4 : hi.x + 4 + w / 2 + k * 13 + rand() * 4;
        tower(x, z, w, d, 4 + rand() * (k === 0 ? 14 : 30) + k * 6);
      }
    }
  }
  if (plan.skyline !== false) for (let x = lo.x - BAND; x < hi.x + BAND; x += 8 + rand() * 6) {
    for (const end of [lo.z - 6 - rand() * 20, hi.z + 6 + rand() * 20]) {
      if (rand() < 0.3) continue;
      tower(x, end, 6 + rand() * 8, 6 + rand() * 8, 6 + rand() * 30);
    }
  }
  skyline.build(root, true);
  skyWin.build(root);

  if (plan.city) buildCity(root, plan.city.alley, lo, hi, plan.street?.y ?? -20, town, rand, box, pane, plan.city.lift ?? 0, (z0, z1) => wet((z0 + z1) / 2, z1 - z0));

  const mesaMat = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 1, flatShading: true });
  const mesas = new Batch(new THREE.CylinderGeometry(0.75, 1, 1, 7), mesaMat);
  const mid = new THREE.Vector3((lo.x + hi.x) / 2, 0, (lo.z + hi.z) / 2);
  for (let i = 0; i < (plan.mesas === false ? 0 : 14); i++) {
    const a = (i / 14) * Math.PI * 2 + rand() * 0.3;
    const r = 200 + rand() * 90;
    const rad = 25 + rand() * 45, h = 50 + rand() * 70;
    let x = mid.x + Math.cos(a) * r;
    const z = mid.z + Math.sin(a) * r;
    // (a long stage reaches out past the ring: one that would stand over it goes out to the side instead)
    const halfX = (hi.x - lo.x) / 2;
    if (z > lo.z - rad - 10 && z < hi.z + rad + 10 && Math.abs(x - mid.x) < halfX + rad + 10) x = mid.x + (x < mid.x ? -1 : 1) * (halfX + rad + 60 + rand() * 40);
    o.position.set(x, h / 2 - 10, z);
    o.rotation.set(0, rand() * 3, 0);
    o.scale.set(rad, h, rad);
    mesas.add(o);
  }
  mesas.build(root);

  // Smokestacks among the skyline, smoking
  const puffs: { s: THREE.Sprite; base: THREE.Vector3; phase: number }[] = [];
  if (plan.stacks) {
    const brick = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.95 });
    const band = new THREE.MeshStandardMaterial({ color: '#d84a3a', roughness: 0.7 });
    const stackGeo = new THREE.CylinderGeometry(0.8, 1, 1, 12);
    const stacks = new Batch(stackGeo, brick), bands = new Batch(stackGeo, band);
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,0.8)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    const smoke = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: '#d8ccc0', transparent: true, depthWrite: false, opacity: 0.5 });
    for (let i = 0; i < plan.stacks; i++) {
      const side = i % 2 ? -1 : 1;
      const x = side < 0 ? lo.x - 14 - rand() * 50 : hi.x + 14 + rand() * 50;
      const z = lo.z + rand() * (hi.z - lo.z);
      const r = 1.6 + rand() * 1.2, tall = rim + 25 + rand() * 25;
      o.position.set(x, tall / 2 - 10, z);
      o.rotation.set(0, 0, 0);
      o.scale.set(r, tall + 20, r);
      stacks.add(o);
      o.position.set(x, tall - 4, z);
      o.scale.set(r * 0.86, 2.2, r * 0.86);
      bands.add(o);
      for (let k = 0; k < 6; k++) {
        const s = new THREE.Sprite(smoke.clone()); // each fades on its own
        root.add(s);
        puffs.push({ s, base: new THREE.Vector3(x, tall, z), phase: k / 6 + rand() * 0.1 });
      }
    }
    stacks.build(root, true);
    bands.build(root);
  }

  // Steel columns under a building's girders, down to the street (going with them when they go)
  for (const girders of plan.girders === undefined ? [] : [plan.girders].flat()) {
    const node = new THREE.Group();
    root.add(node);
    groupNodes.set(girders, node);
    const steel = new Batch(box, new THREE.MeshStandardMaterial({ color: '#c8502a', roughness: 0.6, metalness: 0.4 }));
    const down = plan.street?.y ?? -40;
    const seen = new Set<string>();
    for (const b of blocks.filter((k) => k.group === girders)) {
      // A column every other cell along it (at the cell's corners), and a cross brace on some
      for (let x = b.min.x; x <= b.max.x + 0.01; x += 4) {
        for (let z = b.min.z; z <= b.max.z + 0.01; z += 4) {
          const k = `${Math.round(x)},${Math.round(z)}`;
          if (seen.has(k)) continue;
          seen.add(k);
          const h = b.min.y - down;
          o.position.set(x, down + h / 2, z);
          o.rotation.set(0, 0, 0);
          o.scale.set(0.35, h, 0.35);
          steel.add(o);
        }
      }
      // Floors of the building-to-be: a beam along it every few metres down
      const long = b.max.x - b.min.x > b.max.z - b.min.z;
      for (let y = b.min.y - 4; y > down + 2; y -= 4) {
        o.position.set((b.min.x + b.max.x) / 2, y, (b.min.z + b.max.z) / 2);
        o.scale.set(long ? b.max.x - b.min.x : 0.3, 0.35, long ? 0.3 : b.max.z - b.min.z);
        steel.add(o);
      }
    }
    steel.build(node, true);
  }

  // The street, far below
  if (plan.street) {
    const street = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: plan.street.colour, roughness: 1 }));
    street.rotation.x = -Math.PI / 2;
    street.position.set((lo.x + hi.x) / 2, plan.street.y, (lo.z + hi.z) / 2);
    root.add(street);
  }

  // A river, down where there's nothing
  if (plan.river) {
    const w = plan.river;
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(900, w.z1 - w.z0 + 4),
      new THREE.MeshStandardMaterial({ color: w.colour, roughness: 0.15, metalness: 0.4 }),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set((lo.x + hi.x) / 2, w.y, (w.z0 + w.z1) / 2);
    root.add(water);
  }

  // The open sea, all round the stage out to the horizon (a hole where the stage is: it has its own water)
  if (plan.sea) {
    const R = 1500;
    const shape = new THREE.Shape([new THREE.Vector2(-R, -R), new THREE.Vector2(R, -R), new THREE.Vector2(R, R), new THREE.Vector2(-R, R)]);
    // (The shape's y is the world's -z: it's laid flat by turning it about x)
    shape.holes.push(new THREE.Path([new THREE.Vector2(lo.x, -lo.z), new THREE.Vector2(lo.x, -hi.z), new THREE.Vector2(hi.x, -hi.z), new THREE.Vector2(hi.x, -lo.z)]));
    const d = plan.dry;
    if (d) shape.holes.push(new THREE.Path([new THREE.Vector2(d.x0, -d.z0), new THREE.Vector2(d.x0, -d.z1), new THREE.Vector2(d.x1, -d.z1), new THREE.Vector2(d.x1, -d.z0)]));
    const sea = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: plan.sea.colour, roughness: 0.2, metalness: 0.3 }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = plan.sea.y;
    root.add(sea);
  }

  const coast = plan.coast ? buildCoast(root, lo, hi, plan.coast, rand) : null;
  if (plan.bog) buildBog(root, lo, hi, plan.bog, rand);
  if (plan.fortress) buildFortress(root, lo, hi, plan.fortress, rand);
  if (plan.edge) buildEdge(root, lo, hi, plan.edge, rand);
  if (plan.viaduct) buildViaduct(root, lo, hi, plan.viaduct, rand, level.blocks);
  // (It goes on over the places SCALE takes you to, off to either side: it isn't there while you're in one)
  const country = new THREE.Group();
  root.add(country);
  if (plan.countryside) buildCountryside(country, plan.countryside, rand);
  if (plan.escher) buildEscher(root, plan.escher, rand, level.blocks, level.vantages ?? []);

  // Chunks of the world adrift in the void round the stage, turning slowly, keeping clear of the way through
  const drift: { m: THREE.Matrix4; at: THREE.Vector3; spin: THREE.Vector3; size: THREE.Vector3; phase: number }[] = [];
  const debrisMats = [theme.floor, theme.wall, theme.block].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }));
  const debrisMeshes: THREE.InstancedMesh[] = [];
  if (plan.debris) {
    const per = Math.ceil(plan.debris / debrisMats.length);
    for (const mat of debrisMats) {
      const m = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat, per);
      m.frustumCulled = false;
      debrisMeshes.push(m);
      root.add(m);
    }
    for (let i = 0; i < per * debrisMats.length; i++) {
      // Off to the sides of the stage, above and below its level
      const side = rand() < 0.5 ? -1 : 1;
      const x = side * (24 + rand() * 60);
      const at = new THREE.Vector3(x, -25 + rand() * 50, lo.z + rand() * (hi.z - lo.z));
      const s = 0.6 + rand() * (Math.abs(x) > 40 ? 6 : 2.5);
      drift.push({ m: new THREE.Matrix4(), at, spin: new THREE.Vector3(rand(), rand(), rand()).multiplyScalar(0.3), size: new THREE.Vector3(s, s * (0.5 + rand()), s * (0.6 + rand() * 0.8)), phase: rand() * 7 });
    }
  }

  // Reed beds: stalks all over them (so they read as reeds and not boxes), and tufts in the shallows. Kept
  // trim: a fringe over the tops, not a second forest, and low tufts in the water (they were clutter)
  if (plan.reeds) {
    const stalks = new Batch(new THREE.CylinderGeometry(0.015, 0.06, 1, 4).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }), true);
    const base = new THREE.Color(plan.reeds.colour);
    const shade = () => base.clone().offsetHSL((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.16);
    const stalk = (x: number, y: number, z: number, h: number, tilt = 0.35) => {
      o.position.set(x, y, z);
      o.rotation.set((rand() - 0.5) * tilt, rand() * 6, (rand() - 0.5) * tilt);
      o.scale.set(1, h, 1);
      stalks.add(o, shade());
    };
    for (const b of blocks.filter((k) => k.kind === 'block' && Math.abs(k.max.y - plan.reeds!.top) < 0.01)) {
      const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
      // Out of the top...
      for (let i = 0; i < (w * d) / 0.6; i++) stalk(b.min.x + rand() * w, b.max.y - 0.8, b.min.z + rand() * d, 1 + rand() * 0.6);
      // ...and up its sides, from the water
      const g = groundAt((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2, b.min.y + 3) ?? b.min.y;
      for (const [x0, z0, x1, z1, nx, nz] of [[b.min.x, b.min.z, b.max.x, b.min.z, 0, -1], [b.min.x, b.max.z, b.max.x, b.max.z, 0, 1], [b.min.x, b.min.z, b.min.x, b.max.z, -1, 0], [b.max.x, b.min.z, b.max.x, b.max.z, 1, 0]]) {
        const len = Math.hypot(x1 - x0, z1 - z0);
        for (let i = 0; i < len * 5; i++) {
          const t = rand();
          stalk(x0 + (x1 - x0) * t + nx * (0.03 + rand() * 0.08), g, z0 + (z1 - z0) * t + nz * (0.03 + rand() * 0.08), b.max.y - g + rand() * 0.4, 0.06); // (upright: tall ones leaning out crossed the paths)
        }
      }
    }
    // Tufts in the shallow water (where it's shallow: wading depth)
    for (const w of level.water) {
      const floor = groundAt((w.min.x + w.max.x) / 2, (w.min.z + w.max.z) / 2, w.min.y + 0.01);
      if (floor === null || w.max.y - floor > 1.5) continue;
      const sx = w.max.x - w.min.x, sz = w.max.z - w.min.z;
      for (let i = 0; i < (sx * sz) / 40; i++) {
        const x = w.min.x + rand() * sx, z = w.min.z + rand() * sz;
        const top = w.max.y - floor; // (just breaking the surface)
        for (let k = 0; k < 3; k++) stalk(x + (rand() - 0.5) * 0.4, floor, z + (rand() - 0.5) * 0.4, top + 0.25 + rand() * 0.35);
      }
    }
    stalks.build(root);
  }

  // Dead trees: bare branches out of their tops, a crooked spike or two
  if (plan.snags !== undefined) {
    const bark = new Batch(box, new THREE.MeshStandardMaterial({ color: new THREE.Color(theme.block).multiplyScalar(0.8), roughness: 1, flatShading: true }));
    for (const b of blocks.filter((k) => k.kind === 'block' && Math.abs(k.max.y - plan.snags!) < 0.01)) {
      for (let x = b.min.x + 1; x < b.max.x; x += 2) {
        for (let z = b.min.z + 1; z < b.max.z; z += 2) {
          // A spike up out of the top
          o.position.set(x + (rand() - 0.5), b.max.y + 1.2, z + (rand() - 0.5));
          o.rotation.set((rand() - 0.5) * 0.5, rand() * 3, (rand() - 0.5) * 0.5);
          o.scale.set(0.35, 2.6 + rand() * 2, 0.35);
          bark.add(o);
          // Branches reaching out, up and over
          for (let k = 0; k < 3; k++) {
            const a = rand() * Math.PI * 2, len = 1.6 + rand() * 2.4;
            const y = b.max.y - 0.5 - rand() * 3;
            o.position.set(x + Math.sin(a) * (0.9 + len * 0.4), y + len * 0.25, z + Math.cos(a) * (0.9 + len * 0.4));
            o.rotation.set(0, a, 0, 'YXZ');
            o.rotateX(-0.55 - rand() * 0.4);
            o.scale.set(0.18, 0.18, len);
            bark.add(o);
          }
        }
      }
    }
    bark.build(root, true);
  }

  // Kelp, swaying up off the floor where the water's deep; bubbles rising; the currents, streaming
  const kelp: { m: THREE.Matrix4; phase: number }[] = [];
  let kelpMesh: THREE.InstancedMesh | null = null;
  const bubbles: { x: number; z: number; y0: number; y1: number; phase: number }[] = [];
  const streaks: { box: Box3; push: THREE.Vector3; seed: THREE.Vector3 }[] = [];
  let bubbleGeo: THREE.BufferGeometry | null = null, streakGeo: THREE.BufferGeometry | null = null, ventGeo: THREE.BufferGeometry | null = null;
  const vented: { c: Current; x: number; z: number; y0: number; y1: number; phase: number }[] = [];
  if (plan.kelp) {
    const deepWater = level.water.filter((w) => {
      const floor = groundAt((w.min.x + w.max.x) / 2, (w.min.z + w.max.z) / 2, w.min.y + 0.01);
      return floor !== null && w.max.y - floor > 3;
    });
    const fronds = new Batch(new THREE.PlaneGeometry(0.35, 1, 1, 4).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide }), true);
    const base = new THREE.Color(plan.kelp);
    for (const w of deepWater) {
      const sx = w.max.x - w.min.x, sz = w.max.z - w.min.z;
      const floor = groundAt((w.min.x + w.max.x) / 2, (w.min.z + w.max.z) / 2, w.min.y + 0.01)!;
      for (let i = 0; i < (sx * sz) / 14; i++) {
        const x = w.min.x + rand() * sx, z = w.min.z + rand() * sz;
        const h = Math.min(w.max.y - floor - 0.6, 1.5 + rand() * 3.5);
        o.position.set(x, floor, z);
        o.rotation.set(0, rand() * 3, 0);
        o.scale.set(1, h, 1);
        o.updateMatrix();
        kelp.push({ m: o.matrix.clone(), phase: rand() * 6 });
        fronds.add(o, base.clone().offsetHSL((rand() - 0.5) * 0.06, 0, (rand() - 0.5) * 0.2));
      }
      for (let i = 0; i < (sx * sz) / 60; i++) bubbles.push({ x: w.min.x + rand() * sx, z: w.min.z + rand() * sz, y0: floor, y1: w.max.y, phase: rand() });
    }
    kelpMesh = fronds.build(root);
    // Round, soft dots (not squares)
    const dot = document.createElement('canvas');
    dot.width = dot.height = 32;
    const dc = dot.getContext('2d')!;
    const grad = dc.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.6)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    dc.fillStyle = grad;
    dc.fillRect(0, 0, 32, 32);
    const dotMap = new THREE.CanvasTexture(dot);
    const pts = (n: number, colour: string, size: number, opacity: number) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const m = new THREE.Points(g, new THREE.PointsMaterial({ color: colour, size, map: dotMap, transparent: true, opacity, depthWrite: false }));
      m.frustumCulled = false;
      root.add(m);
      return g;
    };
    if (bubbles.length) bubbleGeo = pts(bubbles.length, '#e8ffff', 0.12, 0.7);
    for (const c of level.currents ?? []) {
      const b = c.box;
      if (c.push.y > 0) continue; // a vent: its own bubbles (below)
      const n = Math.ceil(((b.max.x - b.min.x) * (b.max.z - b.min.z)) / 1.2);
      for (let i = 0; i < n; i++) streaks.push({ box: new Box3(new THREE.Vector3(b.min.x, b.min.y, b.min.z), new THREE.Vector3(b.max.x, b.max.y, b.max.z)), push: new THREE.Vector3(c.push.x, c.push.y, c.push.z), seed: new THREE.Vector3(rand(), rand(), rand()) });
    }
    if (streaks.length) streakGeo = pts(streaks.length, '#f0ffff', 0.2, 0.8);
    // The vents: a chimney of rock at the bottom of each, glowing in its mouth, and a column of bubbles
    // rushing up out of it while it's on
    const chimneys = new Batch(new THREE.CylinderGeometry(0.45, 0.95, 1, 7, 1, true), new THREE.MeshStandardMaterial({ color: '#4a4440', roughness: 1, flatShading: true, side: THREE.DoubleSide }));
    const mouths = new Batch(new THREE.CircleGeometry(0.45, 7).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ff8a3a', emissive: '#ff6a1a', emissiveIntensity: 1.6 }));
    for (const c of level.currents ?? []) {
      if (c.push.y <= 0) continue;
      const b = c.box, x = (b.min.x + b.max.x) / 2, z = (b.min.z + b.max.z) / 2;
      o.rotation.set(0, rand() * 3, 0);
      o.position.set(x, b.min.y + 0.6, z);
      o.scale.set(1, 1.2, 1);
      chimneys.add(o);
      o.position.set(x, b.min.y + 1.15, z);
      o.scale.set(1, 1, 1);
      mouths.add(o);
      for (let i = 0; i < 26; i++) vented.push({ c, x: x + (rand() - 0.5) * 1.4, z: z + (rand() - 0.5) * 1.4, y0: b.min.y + 1.2, y1: b.max.y, phase: rand() });
    }
    chimneys.build(root);
    mouths.build(root);
    if (vented.length) ventGeo = pts(vented.length, '#ffffff', 0.32, 0.85);
  }

  // The reef's life over every patch of sea floor that isn't too deep to see (not the trench's spikes)
  let reef: { update(time: number): void } | null = null;
  if (plan.reef) {
    const spots: ReefSpot[] = [];
    for (const w of level.water) {
      const floor = groundAt((w.min.x + w.max.x) / 2, (w.min.z + w.max.z) / 2, w.min.y + 0.01);
      if (floor === null || w.max.y - floor < 1 || Math.abs(floor - w.min.y) > 0.05 || w.max.y - floor > 9) continue;
      spots.push({ min: { x: w.min.x, z: w.min.z }, max: { x: w.max.x, z: w.max.z }, floor, top: w.max.y });
    }
    reef = reefLife(root, spots, rand);
  }

  // Cubes hanging far out, turning slowly: more rooms, out in the distance
  const cubes: { at: THREE.Vector3; size: number; axis: THREE.Vector3; speed: number; phase: number }[] = [];
  let cubeMesh: THREE.InstancedMesh | null = null;
  if (plan.cubes) {
    const mat = new THREE.MeshStandardMaterial({ color: theme.wall, roughness: 0.85, flatShading: true });
    if (level.collapse) mat.clippingPlanes = [COLLAPSE_PLANE];
    cubeMesh = new THREE.InstancedMesh(box, mat, plan.cubes);
    cubeMesh.frustumCulled = false;
    root.add(cubeMesh);
    const mid = new THREE.Vector3((lo.x + hi.x) / 2, 0, (lo.z + hi.z) / 2);
    const reach = Math.max(hi.x - lo.x, hi.z - lo.z) / 2;
    for (let i = 0; i < plan.cubes; i++) {
      const a = rand() * Math.PI * 2, r = reach * 0.6 + 60 + rand() * 180;
      cubes.push({
        at: new THREE.Vector3(mid.x + Math.cos(a) * r, -25 + rand() * 80, mid.z + Math.sin(a) * r),
        size: 8 + rand() * 18,
        axis: rand() < 0.5 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1),
        speed: (0.04 + rand() * 0.08) * (rand() < 0.5 ? -1 : 1),
        phase: rand() * 6,
      });
    }
  }

  // Birds, wheeling high over it all
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.25, -0.7, 0.1, -0.15, 0, 0, -0.1, 0, 0, 0.25, 0, 0, -0.1, 0.7, 0.1, -0.15], 3));
  birdGeo.computeVertexNormals();
  const birdMat = new THREE.MeshBasicMaterial({ color: '#3a2a28', side: THREE.DoubleSide });
  const birds: { m: THREE.Mesh; c: THREE.Vector3; r: number; speed: number; phase: number }[] = [];
  for (let i = 0; i < (plan.birds ?? 12); i++) {
    const m = new THREE.Mesh(birdGeo, birdMat);
    const c = new THREE.Vector3(lo.x + rand() * (hi.x - lo.x), rim + 10 + rand() * 18, lo.z + rand() * (hi.z - lo.z));
    birds.push({ m, c, r: 8 + rand() * 20, speed: (0.25 + rand() * 0.2) * (rand() < 0.5 ? 1 : -1), phase: rand() * 7 });
    root.add(m);
  }

  // Dust in the air round you, catching the light
  const DUST = 260, SIZE = 24;
  const dustPos = new Float32Array(DUST * 3);
  const dustSeed = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST * 3; i++) dustSeed[i] = rand();
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: plan.dust ?? '#fff0d0', size: 0.07, transparent: true, opacity: 0.55, depthWrite: false }));
  dust.frustumCulled = false;
  dust.visible = !level.deep; // (the caves have their own: src/render/undersea.ts)
  root.add(dust);

  const sway = new THREE.Matrix4(), turn = new THREE.Matrix4();
  const q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3();
  return {
    nodes: groupNodes,
    culled(group) {
      const n = groupNodes.get(group);
      if (n) n.visible = false;
    },
    restored(group) {
      const n = groupNodes.get(group);
      if (n) n.visible = true;
    },
    update(time, eye) {
      for (const p of puffs) {
        // Up and drifting off, growing and fading, round again
        const k = (time * 0.08 + p.phase) % 1;
        p.s.position.set(p.base.x + k * 10, p.base.y + k * 16, p.base.z + k * 4);
        p.s.scale.setScalar(3 + k * 10);
        p.s.material.opacity = 0.5 * (1 - k);
      }
      drift.forEach((d, i) => {
        e.set(d.spin.x * time + d.phase, d.spin.y * time, d.spin.z * time);
        q.setFromEuler(e);
        pos.set(d.at.x, d.at.y + Math.sin(time * 0.3 + d.phase) * 1.2, d.at.z);
        d.m.compose(pos, q, d.size);
        debrisMeshes[i % debrisMeshes.length].setMatrixAt(Math.floor(i / debrisMeshes.length), d.m);
      });
      for (const m of debrisMeshes) m.instanceMatrix.needsUpdate = true;
      if (flagMesh) {
        flagBase.forEach((f, i) => {
          turn.makeRotationX(Math.sin(time * 2.2 + f.phase) * 0.35 + 0.15);
          sway.multiplyMatrices(f.m, turn);
          flagMesh.setMatrixAt(i, sway);
        });
        flagMesh.instanceMatrix.needsUpdate = true;
      }
      for (const b of birds) {
        const a = time * b.speed + b.phase;
        b.m.position.set(b.c.x + Math.cos(a) * b.r, b.c.y + Math.sin(a * 2.3) * 1.5, b.c.z + Math.sin(a) * b.r);
        b.m.rotation.set(0, -a + (b.speed > 0 ? 0 : Math.PI), Math.sign(b.speed) * 0.3);
        b.m.scale.set(1.4, 1 + Math.sin(time * 9 + b.phase) * 1.6, 1.4); // flapping
      }
      if (cubeMesh) {
        cubes.forEach((c, i) => {
          q.setFromAxisAngle(c.axis, c.phase + time * c.speed);
          pos.set(c.size, c.size, c.size);
          sway.compose(c.at, q, pos);
          cubeMesh!.setMatrixAt(i, sway);
        });
        cubeMesh.instanceMatrix.needsUpdate = true;
      }
      reef?.update(time);
      coast?.update(time);
      country.visible = Math.abs(eye.x) < 300;
      if (kelpMesh) {
        kelp.forEach((k, i) => {
          turn.makeRotationZ(Math.sin(time * 0.9 + k.phase) * 0.18);
          sway.multiplyMatrices(k.m, turn);
          kelpMesh!.setMatrixAt(i, sway);
        });
        kelpMesh.instanceMatrix.needsUpdate = true;
      }
      if (bubbleGeo) {
        const a = bubbleGeo.attributes.position as THREE.BufferAttribute;
        bubbles.forEach((b, i) => {
          const k = (time * 0.12 + b.phase) % 1;
          a.setXYZ(i, b.x + Math.sin(time * 2 + i) * 0.15, b.y0 + k * (b.y1 - b.y0), b.z);
        });
        a.needsUpdate = true;
      }
      if (streakGeo) {
        const a = streakGeo.attributes.position as THREE.BufferAttribute;
        streaks.forEach((s, i) => {
          const b = s.box, w = b.max.x - b.min.x, d = b.max.z - b.min.z;
          // Carried along with the current, round again at its end
          const fx = (((s.seed.x * w + s.push.x * time) % w) + w) % w, fz = (((s.seed.z * d + s.push.z * time) % d) + d) % d;
          a.setXYZ(i, b.min.x + fx, b.min.y + 0.3 + s.seed.y * (b.max.y - b.min.y - 0.6), b.min.z + fz);
        });
        a.needsUpdate = true;
      }
      if (ventGeo) {
        const a = ventGeo.attributes.position as THREE.BufferAttribute;
        vented.forEach((v, i) => {
          // Rushing up while it's on; off, gone (parked far below)
          if (!currentOn(v.c, time)) return a.setXYZ(i, v.x, -999, v.z);
          const k = (time * 0.75 + v.phase) % 1;
          a.setXYZ(i, v.x + Math.sin(time * 5 + i) * 0.12 * k, v.y0 + k * (v.y1 - v.y0), v.z);
        });
        a.needsUpdate = true;
      }
      // Each mote drifts in a box round you, wrapping round its edges
      for (let i = 0; i < DUST; i++) {
        const k = i * 3;
        const wrap = (v: number) => ((v % SIZE) + SIZE) % SIZE - SIZE / 2;
        dustPos[k] = eye.x + wrap(dustSeed[k] * SIZE + time * 0.3 - eye.x);
        dustPos[k + 1] = eye.y + wrap(dustSeed[k + 1] * SIZE + Math.sin(time * 0.5 + i) * 0.6 - eye.y) * 0.4;
        dustPos[k + 2] = eye.z + wrap(dustSeed[k + 2] * SIZE + time * 0.15 - eye.z);
      }
      dustGeo.attributes.position.needsUpdate = true;
    },
  };
}

/**
 * The city close round a stage (SceneryPlan.city): rings of blocks out from it, each ring taller, and the
 * ends closed off. The first ring is across an alley from the stage, its roofs about level with it: water
 * tanks, air conditioners, parapets, so looking across you see rooftops like your own, not a plain far below.
 */
function buildCity(root: THREE.Object3D, alley: number, lo: THREE.Vector3, hi: THREE.Vector3, street: number, town: readonly string[], rand: () => number, box: THREE.BoxGeometry, pane: THREE.Material, lift = 0, wet: (z0: number, z1: number) => boolean = () => false): void {
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  const o = new THREE.Object3D();
  const body = new Batch(box, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }), true);
  const wins = new Batch(box, pane);
  const trim = new Batch(box, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }), true);
  const kit = new Batch(box, new THREE.MeshStandardMaterial({ color: '#9aa2ac', roughness: 0.6, metalness: 0.4 }));
  const tankMat = new THREE.MeshStandardMaterial({ color: '#7a5a40', roughness: 0.9 });
  const tanks = new Batch(new THREE.CylinderGeometry(1, 1, 1, 12), tankMat);
  const tankRoofs = new Batch(new THREE.ConeGeometry(1.1, 1, 12), tankMat);
  const legs = new Batch(box, new THREE.MeshStandardMaterial({ color: '#3a3a40', roughness: 0.7 }));
  const base = street - 6;

  /** A block: x0..x1 by z0..z1, its roof at `top`. Windows down its faces; a parapet; things on the roof. */
  const block = (x0: number, x1: number, z0: number, z1: number, top: number, dressed: boolean) => {
    if (wet(z0, z1)) return; // (not in a river)
    top += lift;
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const colour = pick(town);
    o.rotation.set(0, 0, 0);
    o.position.set(cx, (top + base) / 2, cz);
    o.scale.set(w, top - base, d);
    body.add(o, colour);
    // Window rows, a floor every 3.2 m, on each face
    for (let y = top - 2; y > street + 1; y -= 3.2) {
      for (const [fx, fz, fw, fd] of [[cx, z0, w * 0.82, 0.12], [cx, z1, w * 0.82, 0.12], [x0, cz, 0.12, d * 0.82], [x1, cz, 0.12, d * 0.82]] as const) {
        if (rand() < 0.15) continue;
        o.position.set(fx, y, fz);
        o.scale.set(fw, 1.1, fd);
        wins.add(o);
      }
    }
    // A stone band round the top, and the parapet
    const lip = '#d8d0c0';
    for (const [fx, fz, fw, fd] of [[cx, z0, w + 0.3, 0.3], [cx, z1, w + 0.3, 0.3], [x0, cz, 0.3, d + 0.3], [x1, cz, 0.3, d + 0.3]] as const) {
      o.position.set(fx, top + 0.35, fz);
      o.scale.set(fw, 0.7, fd);
      trim.add(o, lip);
    }
    if (!dressed) return;
    // On the roof: air conditioners, a stair hut, and often a water tank up on legs
    const n = 1 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      const s = 1 + rand() * 1.6;
      o.position.set(x0 + 1.5 + rand() * (w - 3), top + s * 0.4, z0 + 1.5 + rand() * (d - 3));
      o.scale.set(s, s * 0.8, s * 1.2);
      kit.add(o);
    }
    if (rand() < 0.5) {
      o.position.set(x0 + 2 + rand() * (w - 4), top + 1.4, z0 + 2 + rand() * (d - 4));
      o.scale.set(2.4, 2.8, 2.4);
      body.add(o, pick(town));
    }
    if (rand() < 0.45 && w > 6 && d > 6) {
      const tx = x0 + 3 + rand() * (w - 6), tz = z0 + 3 + rand() * (d - 6), r = 1.3 + rand() * 0.6, h = 2.6 + rand(), lift = 2.2;
      for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        o.position.set(tx + lx * r * 0.6, top + lift / 2, tz + lz * r * 0.6);
        o.scale.set(0.18, lift, 0.18);
        legs.add(o);
      }
      o.position.set(tx, top + lift + h / 2, tz);
      o.scale.set(r, h, r);
      tanks.add(o);
      o.position.set(tx, top + lift + h + 0.4, tz);
      o.scale.set(r, 0.8, r);
      tankRoofs.add(o);
    }
  };

  /** A row of blocks along z, from x `from` outward (`side` -1 or 1), `wide` deep, roofs between lo and hi. */
  const row = (from: number, side: number, wide: number, low: number, high: number, z0: number, z1: number, dressed: boolean) => {
    for (let z = z0; z < z1; ) {
      const d = 8 + rand() * 9;
      const w = wide * (0.7 + rand() * 0.3);
      const xa = from, xb = from + side * w;
      block(Math.min(xa, xb), Math.max(xa, xb), z, z + d, low + rand() * (high - low), dressed);
      z += d + 2.5 + rand() * 2.5; // (a gap between: an alley's worth)
    }
  };
  /** The same across x, at an end of the stage (`side` -1: past its north end, 1: its south). */
  const across = (from: number, side: number, deep: number, low: number, high: number, x0: number, x1: number, dressed: boolean) => {
    for (let x = x0; x < x1; ) {
      const w = 8 + rand() * 9;
      const d = deep * (0.7 + rand() * 0.3);
      const za = from, zb = from + side * d;
      block(x, x + w, Math.min(za, zb), Math.max(za, zb), low + rand() * (high - low), dressed);
      x += w + 2.5 + rand() * 2.5;
    }
  };

  const z0 = lo.z - 70, z1 = hi.z + 70;
  // Across the alley: rooftops about level with the stage's, some a storey or two under, some over
  row(lo.x - alley, -1, 14, -6, 9, lo.z - 10, hi.z + 10, true);
  row(hi.x + alley, 1, 14, -6, 9, lo.z - 10, hi.z + 10, true);
  // Behind them, taller; behind those, the towers
  row(lo.x - alley - 18, -1, 16, 8, 26, z0, z1, true);
  row(hi.x + alley + 18, 1, 16, 8, 26, z0, z1, true);
  row(lo.x - alley - 38, -1, 22, 22, 60, z0, z1, false);
  row(hi.x + alley + 38, 1, 22, 22, 60, z0, z1, false);
  // The ends closed off: blocks across a street past each, then towers behind
  const xa = lo.x - alley - 60, xb = hi.x + alley + 60;
  across(lo.z - alley - 4, -1, 16, 6, 24, xa, xb, true);
  across(hi.z + alley + 4, 1, 16, 2, 20, xa, xb, true);
  across(lo.z - alley - 26, -1, 22, 24, 62, xa, xb, false);
  across(hi.z + alley + 26, 1, 22, 22, 56, xa, xb, false);

  body.build(root, true);
  wins.build(root);
  trim.build(root);
  kit.build(root, true);
  tanks.build(root, true);
  tankRoofs.build(root, true);
  legs.build(root);
}
