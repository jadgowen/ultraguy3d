// What never moves, drawn together. A street's hundreds of window frames, sills, rivets and bolts are each a mesh of
// their own, which is the easy way to build them and the slow way to draw them: the machine spends longer being told
// about each than drawing it. So once a stage is up and has settled, whatever's stood still is copied into a few big
// meshes (one for each look a material has, for each patch of ground, so what's off screen is still left out), and those are drawn
// in its place.
// Nobody has to say what's still. The parts stay where they were, just not drawn; and every frame each is looked at.
// If one has moved (or what it hangs from has), changed what it's made of or been taken away, it's dropped from the big mesh and drawn itself again
// from then on. If it's been hidden, its place in the big mesh is blanked till it's back. So nothing else in the game
// has to know. While a frame's being drawn, what's in the big meshes isn't in the tree at all (`update`, then `rest`), so
// the renderer has nothing to walk through.
import * as THREE from 'three';

export const STILLS = {
  /** Frames a stage gets to settle before what's still is gathered. */
  settle: 10,
  /** A patch of ground (m): one big mesh each. */
  patch: 44,
  /** The most corners a part has (a big one's a draw well spent), and the fewest parts worth putting together. */
  corners: 6000,
  fewest: 3,
  /** Hidden and shown this often, it's something that blinks: it draws itself. */
  blinks: 4,
};
/** The layer nothing looks at. */
const ASIDE = 1 << 30;
/** What a corner may have, to be put with others. (Machines' plating has more; but they move about anyway.) */
const KEEP = ['position', 'normal', 'uv', 'color'];

interface Part {
  mesh: THREE.Mesh;
  mask: number;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  version: number;
  /** Its material, if it's one of several alike drawn as one (null: it's the very one it's drawn with, so what happens to
   *  it just shows). */
  paint: Seen | null;
  /** Its place in the big mesh's index: from, and how many. */
  from: number;
  count: number;
  index: Uint32Array;
  shown: boolean;
  blinks: number;
  /** Which node it is (`Stills.nodes`). */
  node: number;
  out: boolean;
}
interface Batch { mesh: THREE.Mesh; material: THREE.Material; index: THREE.BufferAttribute; parts: Part[]; live: number }
/** A part, or something over one: where it hung, and how, when they were gathered. */
interface Node { o: THREE.Object3D; parent: THREE.Object3D | null; up: number; seen: boolean; still: boolean; kids: number; last: THREE.Object3D | undefined; x: number; y: number; z: number; a: number; b: number; c: number; d: number; sx: number; sy: number; sz: number }

/** What a material looks like, all of it: two that say the same can be drawn as one. (One with a shader of its own, besides
 *  the weather on every surface, is only like itself.) */
function look(m: THREE.Material): string {
  const own = Object.hasOwn(m, 'onBeforeCompile'), key = m.customProgramCacheKey();
  if (own && !key.startsWith('weather')) return m.uuid;
  const out = [m.type, own ? key : ''];
  for (const [k, v] of Object.entries(m)) {
    if (k === 'uuid' || k === 'name' || k === 'id' || k === 'version' || k === 'userData' || k.startsWith('_') || typeof v === 'function') continue;
    if (v === null || typeof v !== 'object') { out.push(`${k}${v}`); continue; }
    if ((v as THREE.Texture).isTexture) out.push(k + (v as THREE.Texture).uuid);
    else if ((v as THREE.Color).isColor || (v as THREE.Vector2).isVector2 || (v as THREE.Euler).isEuler) out.push(k + (v as THREE.Color).toArray().join());
    else if (k !== 'defines') return m.uuid;
  }
  return out.join('|');
}
type Lit = THREE.MeshStandardMaterial;
/** What the game changes about one as it goes: watched, so if one of several alike changes, it's let go. */
interface Seen { m: Lit; version: number; r: number; g: number; b: number; er: number; eg: number; eb: number; glow: number; opacity: number; map: THREE.Texture | null; rough: number; metal: number; same: boolean }
const note = (m: Lit): Seen => ({ m, version: m.version, r: m.color?.r, g: m.color?.g, b: m.color?.b, er: m.emissive?.r, eg: m.emissive?.g, eb: m.emissive?.b, glow: m.emissiveIntensity, opacity: m.opacity, map: m.map, rough: m.roughness, metal: m.metalness, same: true });
const asWas = (s: Seen): boolean => {
  const m = s.m, c = m.color, e = m.emissive;
  return m.version === s.version && m.visible && !m.transparent && m.opacity === s.opacity && m.map === s.map && m.emissiveIntensity === s.glow && m.roughness === s.rough && m.metalness === s.metal
    && (!c || (c.r === s.r && c.g === s.g && c.b === s.b)) && (!e || (e.r === s.er && e.g === s.eg && e.b === s.eb));
};

/** Whether a mesh could be drawn as part of a bigger one. */
function plain(o: THREE.Object3D): o is THREE.Mesh<THREE.BufferGeometry, THREE.Material> {
  const m = o as THREE.Mesh & { isSkinnedMesh?: boolean; isInstancedMesh?: boolean; isBatchedMesh?: boolean };
  if (!m.isMesh || m.isSkinnedMesh || m.isInstancedMesh || m.isBatchedMesh || Array.isArray(m.material) || m.userData.alone) return false;
  const k = m.material, g = m.geometry;
  if (k.transparent || (k as THREE.ShaderMaterial).isShaderMaterial || k.userData.local || m.customDepthMaterial) return false;
  if (Object.hasOwn(m, 'onBeforeRender')) return false;
  if (Object.keys(g.morphAttributes).length || g.drawRange.count !== Infinity || g.drawRange.start !== 0) return false;
  const p = g.attributes.position;
  if (!p || p.count > STILLS.corners || Object.keys(g.attributes).some((a) => !KEEP.includes(a))) return false;
  return Object.values(g.attributes).every((a) => (a as THREE.BufferAttribute).isBufferAttribute && !((a as THREE.BufferAttribute).usage === THREE.DynamicDrawUsage));
}

export class Stills {
  private frame = 0;
  private readonly batches: Batch[] = [];
  /** Every node over a part, those above first: its parent's place in the list, and whether it can be seen. */
  private readonly nodes: Node[] = [];
  /** What the renderer needn't walk: nothing in it but parts that are drawn for. And what each hangs from: its children, all
   *  of them and only the rest. */
  private readonly aside = new Set<THREE.Object3D>();
  private hung: { o: THREE.Object3D; all: THREE.Object3D[]; rest: THREE.Object3D[] }[] = [];
  private changed = false;
  private readonly paints = new Map<THREE.Material, Seen>();
  private first: Map<THREE.Mesh, Float64Array> | null = null;

  constructor(private readonly root: THREE.Object3D) {}

  /** How many parts are being drawn for, by how many meshes. */
  get tally(): { parts: number; meshes: number } {
    return { parts: this.batches.reduce((n, b) => n + b.live, 0), meshes: this.batches.filter((b) => b.live).length };
  }

  /** Before every frame's drawn. */
  update(): void {
    this.frame++;
    if (this.frame === 2) {
      this.first = new Map();
      this.root.updateWorldMatrix(true, true); // (hidden or not: src/render/quick.ts leaves those out)
      this.root.traverse((o) => { if (plain(o)) this.first!.set(o, new Float64Array(o.matrixWorld.elements)); });
    } else if (this.frame === STILLS.settle) this.gather();
    else if (this.frame > STILLS.settle) this.check();
    if (this.changed) this.setAside();
    for (const h of this.hung) {
      h.all = h.o.children;
      h.rest.length = 0;
      for (const c of h.all) if (!this.aside.has(c)) h.rest.push(c);
      h.o.children = h.rest;
    }
  }

  /** After it's drawn: everything back where the game left it. */
  rest(): void {
    for (const h of this.hung) h.o.children = h.all;
  }

  private setAside(): void {
    this.changed = false;
    this.aside.clear();
    for (const n of this.nodes) { n.kids = n.o.children.length; n.last = n.o.children[n.kids - 1]; }
    const parts = new Set<THREE.Object3D>();
    for (const b of this.batches) for (const p of b.parts) if (!p.out) parts.add(p.mesh);
    const known = new Set(this.nodes.map((n) => n.o)), from = new Set<THREE.Object3D>();
    const idle = (o: THREE.Object3D): boolean => {
      const kids = o.children.filter((c) => idle(c));
      const mine = known.has(o) && (parts.has(o) || o.type === 'Group' || o.type === 'Object3D') && kids.length === o.children.length;
      if (!mine && kids.length) { for (const c of kids) this.aside.add(c); from.add(o); }
      return mine;
    };
    idle(this.root);
    this.hung = [...from].map((o) => ({ o, all: o.children, rest: [] }));
  }

  private gather(): void {
    const looks = new Map<THREE.Material, string>();
    const lookOf = (m: THREE.Material) => { let l = looks.get(m); if (l === undefined) looks.set(m, (l = look(m))); return l; };
    const sets = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>();
    this.root.updateWorldMatrix(true, true); // (hidden or not: src/render/quick.ts leaves those out)
    this.root.traverse((o) => {
      if (!plain(o)) return;
      const was = this.first!.get(o), e = o.matrixWorld.elements;
      for (let u: THREE.Object3D | null = o; u && u !== this.root; u = u.parent) if (!u.matrixAutoUpdate) return; // (it's placed by hand)
      if (!was || e.some((v, i) => Math.abs(v - was[i]) > 1e-5)) return;
      const g = o.geometry, x = Math.round(e[12] / STILLS.patch), z = Math.round(e[14] / STILLS.patch);
      const key = [lookOf(o.material), o.castShadow, o.receiveShadow, o.renderOrder, o.frustumCulled, o.layers.mask, x, z, Object.entries(g.attributes).map(([k, a]) => k + a.itemSize).sort()].join();
      const l = sets.get(key);
      if (l) l.push(o);
      else sets.set(key, [o]);
    });
    this.first = null;
    looks.clear();
    const known = new Map<THREE.Object3D, number>();
    const node = (o: THREE.Object3D): number => {
      const at = known.get(o);
      if (at !== undefined) return at;
      const up = o === this.root || !o.parent ? -1 : node(o.parent), { position: p, quaternion: q, scale: s } = o;
      this.nodes.push({ o, parent: o.parent, up, seen: true, still: true, kids: 0, last: undefined, x: p.x, y: p.y, z: p.z, a: q.x, b: q.y, c: q.z, d: q.w, sx: s.x, sy: s.y, sz: s.z });
      known.set(o, this.nodes.length - 1);
      return this.nodes.length - 1;
    };
    for (const list of sets.values()) if (list.length >= STILLS.fewest) this.batches.push(this.join(list, node));
    this.changed = true;
    this.check();
  }

  private join(list: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[], node: (o: THREE.Object3D) => number): Batch {
    const names = Object.keys(list[0].geometry.attributes), like = list[0], several = list.some((m) => m.material !== like.material);
    // (Several alike: a copy of theirs, that's nobody's to change)
    let material: THREE.Material = like.material;
    if (several) {
      material = like.material.clone();
      material.onBeforeCompile = like.material.onBeforeCompile;
      material.customProgramCacheKey = like.material.customProgramCacheKey;
    }
    const paint = (m: THREE.Material): Seen | null => {
      if (!several) return null;
      let p = this.paints.get(m);
      if (!p) this.paints.set(m, (p = note(m as Lit)));
      return p;
    };
    let corners = 0, faces = 0;
    for (const m of list) { const g = m.geometry; corners += g.attributes.position.count; faces += g.index ? g.index.count : g.attributes.position.count; }
    const data = new Map(names.map((n) => [n, new Float32Array(corners * like.geometry.attributes[n].itemSize)]));
    const index = new Uint32Array(faces), parts: Part[] = [];
    const v = new THREE.Vector3(), turn = new THREE.Matrix3();
    let base = 0, from = 0;
    for (const mesh of list) {
      const g = mesh.geometry, w = mesh.matrixWorld, p = g.attributes.position, flip = w.determinant() < 0;
      turn.getNormalMatrix(w);
      for (const n of names) {
        const a = g.attributes[n], out = data.get(n)!, size = a.itemSize;
        if (n === 'position' || n === 'normal') for (let k = 0; k < a.count; k++) {
          v.fromBufferAttribute(a, k);
          if (n === 'position') v.applyMatrix4(w); else v.applyMatrix3(turn).normalize();
          out[(base + k) * 3] = v.x; out[(base + k) * 3 + 1] = v.y; out[(base + k) * 3 + 2] = v.z;
        } else for (let k = 0; k < a.count; k++) for (let c = 0; c < size; c++) out[(base + k) * size + c] = a.getComponent(k, c);
      }
      const count = g.index ? g.index.count : p.count, mine = index.subarray(from, from + count);
      for (let k = 0; k < count; k++) mine[k] = base + (g.index ? g.index.getX(k) : k);
      if (flip) for (let k = 0; k + 2 < count; k += 3) { const t = mine[k + 1]; mine[k + 1] = mine[k + 2]; mine[k + 2] = t; }
      parts.push({ mesh, mask: mesh.layers.mask, geometry: g, material: mesh.material, version: (p as THREE.BufferAttribute).version, paint: paint(mesh.material), from, count, index: mine.slice(), shown: true, blinks: 0, node: node(mesh), out: false });
      mesh.layers.mask = ASIDE;
      base += p.count;
      from += count;
    }
    const g = new THREE.BufferGeometry();
    for (const n of names) g.setAttribute(n, new THREE.BufferAttribute(data.get(n)!, like.geometry.attributes[n].itemSize));
    const ix = new THREE.BufferAttribute(index, 1);
    g.setIndex(ix);
    const mesh = new THREE.Mesh(g, material);
    mesh.name = 'stills';
    mesh.castShadow = like.castShadow;
    mesh.receiveShadow = like.receiveShadow;
    mesh.renderOrder = like.renderOrder;
    mesh.frustumCulled = like.frustumCulled;
    mesh.layers.mask = parts[0].mask;
    mesh.matrixAutoUpdate = false;
    // (Where the root is, undone: the parts are placed in the world already)
    mesh.matrix.copy(this.root.matrixWorld).invert();
    this.root.add(mesh);
    return { mesh, material, index: ix, parts, live: parts.length };
  }

  private blank(b: Batch, p: Part, shown: boolean): void {
    if (p.shown === shown) return;
    p.shown = shown;
    const a = b.index.array as Uint32Array;
    if (shown) a.set(p.index, p.from);
    else a.fill(0, p.from, p.from + p.count);
    b.index.addUpdateRange(p.from, p.count);
    b.index.needsUpdate = true;
  }

  /** It's on its own again. */
  private drop(b: Batch, p: Part): void {
    this.blank(b, p, false);
    p.out = true;
    p.mesh.layers.mask = p.mask;
    b.live--;
    this.changed = true;
    if (!b.live) b.mesh.visible = false;
  }

  private check(): void {
    for (const n of this.nodes) {
      const up = n.up < 0 ? null : this.nodes[n.up], { position: p, quaternion: q, scale: s } = n.o;
      n.still = (!up || up.still) && n.o.parent === n.parent && p.x === n.x && p.y === n.y && p.z === n.z && q.x === n.a && q.y === n.b && q.z === n.c && q.w === n.d && s.x === n.sx && s.y === n.sy && s.z === n.sz;
      n.seen = (!up || up.seen) && n.o.visible;
      if (n.o.children.length !== n.kids || n.o.children[n.kids - 1] !== n.last) this.changed = true; // (something's been hung on it, or taken off)
    }
    for (const p of this.paints.values()) p.same = p.same && asWas(p);
    for (const b of this.batches) {
      if (!b.live) continue;
      const gone = b.material.transparent;
      for (const p of b.parts) {
        if (p.out) continue;
        const m = p.mesh, n = this.nodes[p.node];
        let still = !gone && n.still && (!p.paint || p.paint.same) && m.material === p.material && m.geometry === p.geometry && (p.geometry.attributes.position as THREE.BufferAttribute).version === p.version && m.layers.mask === ASIDE && m.castShadow === b.mesh.castShadow;
        if (still && n.seen !== p.shown && ++p.blinks > STILLS.blinks) still = false;
        if (!still) this.drop(b, p);
        else this.blank(b, p, n.seen);
      }
    }
  }
}
