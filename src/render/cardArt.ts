// The pictures on FLIPSIDE's cards (src/game/cards.ts): everybody's own model, stood for its photograph. Not part of the
// game: it's run once, whenever a card or a model changes, and what it makes is kept as public/cards.webp (docs/boss-polish.md, round 216
// says how). One square each, in the order of CARD_IDS, nothing behind them: the card's colour is whoever's got it.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CARDS, CARD_IDS, type CardId, SHEET } from '../game/cards';
import { type Champ, type ChampKind, createChamp } from '../game/champion';
import { type Enemy, createEnemy } from '../game/enemies';
import { type KinKind, freshKin } from '../game/kin';
import { NEIGHBOUR_IDS } from '../game/home';
import type { Sim } from '../game/sim';
import { createWalker } from '../game/walker';
import { CHAMPIONS } from '../levels/champions';
import { MINIBOSSES } from '../levels/minibosses';
import { ChampionMeshes } from './champion';
import { ClipMesh } from './clip';
import { CullMesh } from './cull';
import { DepthMesh } from './depth';
import { EdgeMesh } from './edge';
import { FaceMesh } from './face';
import { SkyboxMesh } from './flight/skybox';
import { Whale } from './flight/whale';
import { FogMesh } from './fog';
import { HeroModel } from './hero';
import { KIN_MODELS } from './kinModels';
import { MODELS } from './machines';
import { WallFx } from './miniboss';
import { HERO_FILE } from './modelContract';
import { loadModel } from './models';
import { neighbour } from './neighbours';
import { NormalMesh } from './normal';
import { PenroseMesh } from './penrose';
import { bossRoot, shownBox, wireHead } from './portraits';
import { RayMesh } from './ray';
import { ScaleMesh } from './scale';
import { SplineMesh } from './spline';
import { pip, rivet, truck } from './story';
import { LureModel } from './undersea';
import { VertexMesh } from './vertex';
import { WalkerModel } from './walker';
import { disposeTree } from './world';

interface Pose {
  build: (scene: THREE.Scene) => THREE.Object3D | Promise<THREE.Object3D>;
  /** How much of it, from the top down; turned this far from straight on; seen from this much above; this much closer. */
  top?: number;
  turn?: number;
  rise?: number;
  near?: number;
  /** Seen along this instead, from a long way off. */
  along?: [number, number, number];
}
/** Rings on the floor, and the like: they aren't part of anybody. */
function justThem(root: THREE.Object3D): void {
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && (m.material as THREE.Material).blending === THREE.AdditiveBlending && (/Ring|Plane/.test(m.geometry.type) || (m.material as THREE.Material).opacity < 0.12)) m.visible = false; });
}

const machine = (kind: Enemy['kind'], o: Partial<Pose> = {}, set: Partial<Enemy> = {}): Pose => ({
  build: () => {
    const e = Object.assign(createEnemy({ kind, pos: { x: 0, y: 0, z: 0 } } as never), { yaw: 0 }, set);
    const m = ({ ...MODELS, ...KIN_MODELS } as Record<string, (e: Enemy) => { root: THREE.Group; animate: (e: Enemy, t: number, i: number, eye: THREE.Vector3) => void }>)[kind](e);
    for (let t = 0; t < 1.3; t += 1 / 30) m.animate(e, t, 0, new THREE.Vector3(0, 1, -6));
    justThem(m.root);
    return m.root;
  },
  turn: 0.55, rise: 0.22, ...o,
});
/** One of the stages' own, in the middle of something. */
const kin = (kind: KinKind, mode: string, n = 0): Partial<Enemy> => ({ k: { ...freshKin(kind, 1), mode, t: 1, n } });
const champ = (kind: ChampKind, o: Partial<Pose> = {}, set?: (c: Champ) => void, part?: (root: THREE.Object3D, c: Champ) => THREE.Object3D): Pose => ({
  build: (scene) => {
    const spec = Object.values(CHAMPIONS).find((c) => c.kind === kind)!;
    const c = createChamp({ ...spec, way: [], shut: [] });
    set?.(c);
    const m = new ChampionMeshes(scene, c);
    for (let t = 0; t < 1.2; t += 1 / 30) m.update(1 / 30, t, new THREE.Vector3(spec.at.x, spec.at.y + 3, spec.at.z - 12));
    const root = (m as unknown as { model: { root: THREE.Object3D } }).model.root;
    // (Just the part of it asked for: not what it hangs from, or what it's standing on)
    const it = part?.(root, c);
    if (it) for (const q of root.children) q.visible = q === it;
    return it ?? root;
  },
  turn: 0.5, rise: 0.16, ...o,
});
/** Whichever part of it's where it is. */
const itself = (root: THREE.Object3D, c: Champ): THREE.Object3D => root.children.find((q) => q.children.length > 2 && Math.hypot(q.position.x - c.pos.x, q.position.y - c.pos.y, q.position.z - c.pos.z) < 0.5)!;

const POSES: Partial<Record<CardId, Pose>> = {
  ...(Object.fromEntries((['collector', 'hopper', 'drone', 'mine', 'jack', 'tank', 'sentry', 'moth', 'wisp', 'hollow', 'eye', 'puffer', 'splitter', 'burrower', 'bomber', 'crane', 'stutter', 'ripsaw', 'needle', 'rammer', 'warden', 'hatch', 'thumper', 'heavy', 'moon', 'strider'] as const).map((k) => [k, machine(k)])) as Partial<Record<CardId, Pose>>),
  ...(Object.fromEntries((['wrecker', 'snips', 'index', 'windup', 'stamp', 'ringer', 'zfight', 'tessellate', 'bobbin', 'cursor'] as const).map((k) => [k, champ(k)])) as Partial<Record<CardId, Pose>>),
  ...(Object.fromEntries(NEIGHBOUR_IDS.map((id) => [id, { build: () => neighbour(id).root, turn: 0.35, top: 0.78 }])) as Partial<Record<CardId, Pose>>),
  jack: machine('jack', { rise: 0.1 }, { k: { ...freshKin('jack', 1), mode: 'open', t: 0.2, n: 1.7, dir: { x: 0, y: 1, z: 0 }, from: { x: 0, y: 0.1, z: 0 } } }),
  wisp: machine('wisp', {}, kin('wisp', 'lit')),
  burrower: machine('burrower', {}, { state: 'up' } as Partial<Enemy>),
  wrecker: champ('wrecker', { turn: 0.4 }, undefined, itself),
  stamp: champ('stamp', { rise: 0.05 }, undefined, itself),
  zfight: champ('zfight', { turn: 0.2 }, (c) => c.zfight!.two.forEach((e, i) => { e.pos = { ...c.pos, x: c.pos.x + (i ? 0.75 : -0.75), z: c.pos.z + (i ? 0.4 : 0) }; e.yaw = i ? -0.3 : 0.3; })),
  tessellate: champ('tessellate', { rise: 0.9, turn: 0.6 }, (c) => { c.state = 'on'; c.parts[0].open = true; }, (root) => root.children.find((q) => q.type === 'Group')!),
  bulwark: {
    build: (scene) => {
      const spec = Object.values(MINIBOSSES).find((m) => m.wall)!, at = new THREE.Group();
      const fx = new WallFx(at, spec) as unknown as { slab: THREE.Group };
      const g = new THREE.Group();
      g.add(fx.slab);
      for (const e of spec.wall!.eyes) {
        const o = createEnemy({ kind: 'eye', pos: { x: 0, y: 0, z: 0 } } as never), m = MODELS.eye!(o);
        m.animate(o, 1, 0, new THREE.Vector3());
        m.root.position.set(e.x, spec.at.y + e.up, spec.wall!.z + spec.wall!.face * 1.6);
        m.root.rotation.y = Math.PI;
        g.add(m.root);
      }
      g.rotation.y = Math.PI;
      const all = new THREE.Group();
      all.add(g);
      scene.add(all);
      return all;
    },
    turn: 0.45, rise: 0.1,
  },
  lure: {
    build: (scene) => {
      const l = new LureModel(scene), light = l.light;
      const lure = { pos: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: -1 }, mode: 'aim', t: 1, hits: 0 };
      for (let i = 0; i < 60; i++) l.sync({ deep: { lure, spec: { lure: { bait: { x: 0, y: 0, z: 0 } } } } } as unknown as Sim, i / 30, 1 / 30);
      const g = new THREE.Group();
      scene.add(g);
      const all = [...scene.children].filter((c) => c !== g);
      for (const o of all) g.add(o);
      void light;
      return g;
    },
    turn: 0.75, rise: 0.12,
  },
  walker: {
    build: (scene) => {
      const w = new WalkerModel(scene);
      for (let i = 0; i < 30; i++) w.update(1 / 30, { pos: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, speed: 0, grounded: true, vy: 0, state: createWalker(), firing: false } as never, true);
      return w.root;
    },
    turn: 0.5,
  },
  hauler: { build: () => truck(true), turn: 0.7, rise: 0.22 },
  whale: { build: () => { const w = new Whale(false); w.swim(1); return w.root; }, turn: 0.6, rise: 0.3 },
  vertex: { build: (s) => bossRoot(new VertexMesh(s)), rise: 0.15 },
  edge: { build: (s) => bossRoot(new EdgeMesh(s)), turn: 0.3 },
  face: { build: (s) => { const f = bossRoot(new FaceMesh(s)), m = f.children.filter((c) => (c as THREE.Mesh).isMesh); for (const c of m) c.visible = false; return f; }, turn: 0.35 },
  normal: { build: (s) => bossRoot(new NormalMesh(s)), turn: 0.6 },
  fog: { build: (s) => new FogMesh(s).portrait() },
  depth: { build: (s) => bossRoot(new DepthMesh(s)), turn: 0.4 },
  ray: { build: (s) => bossRoot(new RayMesh(s)), turn: 0.4 },
  spline: { build: (s) => new SplineMesh(s).portrait(), turn: 0.35 },
  scale: { build: (s) => bossRoot(new ScaleMesh(s)), turn: 0.5 },
  clip: { build: (s) => new ClipMesh(s).portrait(), turn: 0.35, top: 0.8 },
  vantage: { build: (s) => bossRoot(new PenroseMesh(s)), along: [-1, -1, -1], near: 1.1 },
  mesh: { build: () => wireHead(), turn: 0.35 },
  skybox: { build: (s) => bossRoot(new SkyboxMesh(s)), turn: 0.6 },
  cull: { build: (s) => bossRoot(new CullMesh(s)), turn: 0.5, near: 1.15 },
  pip: { build: () => pip().root, turn: 0.3 },
  rivet: { build: () => rivet().root, turn: 0.35, top: 0.7 },
  ultraguy: {
    build: async (scene) => {
      const h = new HeroModel(scene), gltf = await loadModel(HERO_FILE);
      if (gltf) h.useModel(gltf);
      for (let i = 0; i < 40; i++) h.update(1 / 30, { pos: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0.05, speed: 0, grounded: true, vy: 0, sliding: false, chargeLevel: 0, charge: 0, downFor: 0, shown: true, time: i / 30 }, true);
      const g = new THREE.Group();
      for (const o of [...scene.children]) g.add(o);
      scene.add(g);
      return g;
    },
    turn: 0.5, top: 0.72,
  },
};

/** Takes one's picture, `size` px square, onto a canvas. */
async function shoot(r: THREE.WebGLRenderer, room: THREE.Texture, id: CardId, size: number): Promise<HTMLCanvasElement> {
  const p = POSES[id]!, scene = new THREE.Scene(), model = await p.build(scene);
  scene.environment = room;
  scene.environmentIntensity = 0.45;
  let top: THREE.Object3D = model;
  while (top.parent && top.parent !== scene) top = top.parent;
  if (!top.parent) scene.add(top);
  // Nobody but them
  for (const o of scene.children) if (o !== top) o.visible = false;
  scene.updateMatrixWorld(true);
  const box = shownBox(model), whole = box.getSize(new THREE.Vector3());
  box.min.y = box.max.y - whole.y * (p.top ?? 1);
  const centre = box.getCenter(new THREE.Vector3()), dim = box.getSize(new THREE.Vector3()), turn = p.turn ?? 0.45;
  const fov = 26, radius = Math.max(0.05, Math.max(Math.hypot(dim.x * Math.cos(turn), dim.z * Math.sin(turn)), dim.y) / 2);
  const dist = (radius / Math.tan(THREE.MathUtils.degToRad(fov / 2))) * 1.12 + Math.min(dim.x, dim.z) / 2;
  const camera = new THREE.PerspectiveCamera(p.top ? fov / (p.near ?? 1) : fov * 1.3, 1, dist / 100, dist * 10);
  camera.position.set(centre.x - Math.sin(turn) * dist, centre.y + dist * (p.rise ?? 0.12), centre.z - Math.cos(turn) * dist);
  if (p.along) {
    const far = new THREE.Vector3(...p.along).normalize().multiplyScalar(dist * 40);
    camera.position.copy(centre).add(far);
    camera.fov /= 40;
    camera.near = dist * 30;
    camera.far = dist * 50;
    camera.updateProjectionMatrix();
  }
  camera.lookAt(centre);
  const from = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(camera.quaternion).multiplyScalar(dist).add(centre);
  const lamp = (colour: string, k: number, at: THREE.Vector3) => { const l = new THREE.DirectionalLight(colour, k); l.position.copy(at); l.target.position.copy(centre); scene.add(l, l.target); };
  scene.add(new THREE.HemisphereLight('#ffffff', '#2a3050', 1.1));
  lamp('#fff2dc', 3, from(-0.6, 0.8, 1));
  lamp(CARDS[id].colour, 4.5, from(1, 0.5, -0.8));
  lamp('#a8c8ff', 1.6, from(-1, 0.1, -0.7));
  const big = size * 2, target = new THREE.WebGLRenderTarget(big, big, { colorSpace: THREE.SRGBColorSpace, samples: 4 });
  const clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), shadows = r.shadowMap.enabled;
  r.shadowMap.enabled = false;
  r.setRenderTarget(target);
  r.setClearColor('#000000', 0);
  r.clear();
  r.render(scene, camera);
  const px = new Uint8Array(big * big * 4);
  r.readRenderTargetPixels(target, 0, 0, big, big, px);
  // Looked at: how much of the picture they take up; then taken again, so that they fill it. (Only part of them asked for:
  // that's framed already)
  if (!p.top) {
    let x0 = big, x1 = 0, y0 = big, y1 = 0;
    for (let y = 0; y < big; y++) for (let x = 0; x < big; x++) if (px[(y * big + x) * 4 + 3] > 150) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, big - 1 - y); y1 = Math.max(y1, big - 1 - y); }
    if (x1 > x0) {
      const side = Math.max(x1 - x0, y1 - y0) * 1.07 / (p.near ?? 1);
      camera.setViewOffset(big, big, (x0 + x1 - side) / 2, (y0 + y1 - side) / 2, side, side);
      r.setRenderTarget(null);
      r.setRenderTarget(target);
      r.clear();
      r.render(scene, camera);
      r.readRenderTargetPixels(target, 0, 0, big, big, px);
    }
  }
  r.setRenderTarget(null);
  r.setClearColor(clear, alpha);
  r.shadowMap.enabled = shadows;
  target.dispose();
  disposeTree(top);
  const full = document.createElement('canvas');
  full.width = full.height = big;
  const g = full.getContext('2d')!, img = g.createImageData(big, big);
  for (let y = 0; y < big; y++) img.data.set(px.subarray((big - 1 - y) * big * 4, (big - y) * big * 4), y * big * 4);
  // (Light that only adds has no alpha of its own: it's as solid as it is bright)
  // And a glow doesn't stop dead at the edge of the picture
  for (let i = 0; i < img.data.length; i += 4) {
    const a = Math.max(img.data[i + 3], img.data[i], img.data[i + 1], img.data[i + 2]), x = (i / 4) % big, y = Math.floor(i / 4 / big);
    img.data[i + 3] = a > 235 ? a : a * Math.min(1, Math.min(x, y, big - 1 - x, big - 1 - y) / (big * 0.16));
  }
  g.putImageData(img, 0, 0);
  const small = document.createElement('canvas');
  small.width = small.height = size;
  const s = small.getContext('2d')!;
  s.imageSmoothingQuality = 'high';
  s.drawImage(full, 0, 0, size, size);
  return small;
}

/** All of them (or some), on one sheet. */
export async function cardSheet(r: THREE.WebGLRenderer, ids: readonly CardId[] = CARD_IDS, across = SHEET.across, size = SHEET.size, say?: (id: CardId, err: unknown) => void): Promise<HTMLCanvasElement> {
  const pm = new THREE.PMREMGenerator(r), room = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const c = document.createElement('canvas');
  c.width = across * size;
  c.height = Math.ceil(ids.length / across) * size;
  const g = c.getContext('2d')!;
  for (const [i, id] of ids.entries()) {
    try { g.drawImage(await shoot(r, room, id, size), (i % across) * size, Math.floor(i / across) * size); } catch (err) { say?.(id, err); }
  }
  pm.dispose();
  return c;
}
