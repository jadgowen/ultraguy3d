// MESH, drawn: wire (src/game/meshboss.ts). Under the sheet, a hump of it lit red; up out of it, a body of a hundred
// and twenty points and the lines between them that flows from one of the six to the next. As you: UltraGuy's own
// model, five times over, every triangle of it showing. As a net: a dome of wire, closing in, with one end loose.
// Also what it does: thorns running over the sheet, the line it'll come down, the buster's lane, the blade at your
// ankles, the ring where it'll land, needles, and at the end all of it going up one thread.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { Boss } from '../game/boss';
import { MESH, type MeshShape, drainK, meshCentre, meshFloor, meshLoose, meshMuzzle } from '../game/meshboss';
import { HeroRig } from './animator';
import { ShockRing } from './shockring';
import { WireSheet, additive, glowTexture } from './web';
import { throb } from './calm';

export const MESH_COLOURS: Record<MeshShape, string> = {
  vertex: '#c8f040', edge: '#ff5a4a', face: '#5fe0ff', ray: '#ffcf3a', normal: '#b080ff', clip: '#40ffd0', bare: '#c8d0ff',
};
const U = 12, V = 10, N = U * V, TAU = Math.PI * 2, RINGS = 4, NEEDLES = 5;
/** How big its body is against the shapes' own size. */
const BODY = 1.25;

/** Where point (u, v) of the sheet sits, being `form` (its own frame: feet at 0, -z its front). */
function shapePoint(form: MeshShape, i: number, j: number, time: number, out: THREE.Vector3): THREE.Vector3 {
  const u = i / U, v = j / (V - 1);
  const th = u * TAU;
  switch (form) {
    case 'vertex': {
      // A ball, on a squat spring (the bottom rows)
      if (j < 2) return out.set(Math.cos(th * 3 + j) * 0.35, 0.1 + j * 0.25, Math.sin(th * 3 + j) * 0.35);
      const ph = ((j - 2) / (V - 3)) * Math.PI;
      const r = 1.15;
      return out.set(Math.sin(ph) * Math.cos(th) * r, 1.75 - Math.cos(ph) * r, Math.sin(ph) * Math.sin(th) * r);
    }
    case 'edge': {
      // A fencer: a narrow body, and three columns pulled out into a long blade held out in front
      if (i < 3) {
        const k = v;
        const side = (i - 1) * 0.07;
        return out.set(0.55 + side + k * 0.2, 1.8 + k * 0.25 + Math.abs(side) * 0.5, -0.4 - k * 2.4);
      }
      const r = 0.42 + Math.sin(v * Math.PI) * 0.2 - (v > 0.8 ? (v - 0.8) * 1.2 : 0);
      return out.set(Math.cos(th) * r, 0.1 + v * 2.9, Math.sin(th) * r * 0.8);
    }
    case 'face': {
      // A hexagonal shell round its middle
      const ph = 0.15 + v * (Math.PI - 0.3);
      const sector = TAU / 6;
      const hex = Math.cos(sector / 2) / Math.cos((((th % sector) + sector) % sector) - sector / 2);
      const r = 1.55 * hex;
      return out.set(Math.sin(ph) * Math.cos(th) * r, 1.6 - Math.cos(ph) * 1.45, Math.sin(ph) * Math.sin(th) * r);
    }
    case 'ray': {
      if (j < 5) {
        // Three long legs
        const leg = Math.floor(i / 4), w = (i % 4) / 4;
        const a = leg * (TAU / 3) + Math.PI / 6;
        const k = j / 4;
        const hip = 0.3, foot = 1.5;
        const r = hip + (foot - hip) * (1 - k);
        const tube = 0.12 * (1 - k * 0.4);
        return out.set(Math.cos(a) * r + Math.cos(w * TAU) * tube, 2 * k + Math.sin(w * TAU) * tube, Math.sin(a) * r);
      }
      // A telescope head, pointing at you, with a wide lens
      const k = (j - 5) / (V - 6);
      const r = 0.32 + (k > 0.75 ? (k - 0.75) * 1.6 : 0);
      return out.set(Math.cos(th) * r, 2.3 + Math.sin(th) * r, 0.7 - k * 1.8);
    }
    case 'normal': {
      // An arrow, pointing up: a shaft, then a wide head
      const y = v * 3.3;
      const r = y < 2 ? 0.24 : 0.85 * (1 - (y - 2) / 1.3);
      return out.set(Math.cos(th) * Math.max(0.02, r), y, Math.sin(th) * Math.max(0.02, r));
    }
    case 'clip': {
      // Slices that don't line up, slipping
      const band = Math.min(3, Math.floor(v * 4));
      const slip = Math.sin(time * 7 + band * 2.1) * 0.35 * (Math.sin(time * 1.7 + band) > 0.3 ? 1 : 0.2);
      const sq = 0.85 / Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th)));
      return out.set(Math.cos(th) * sq + slip, 0.3 + band * 0.75 + (v * 4 - band) * 0.55, Math.sin(th) * sq * 0.7);
    }
    case 'bare': {
      // A knot of nothing: a ragged ball that won't hold still
      const ph = (j / (V - 1)) * Math.PI;
      const r = 0.9 + Math.sin(i * 1.7 + j * 2.3 + time * 9) * 0.3 + (((i * 7 + j * 3) % 5) === 0 ? 0.5 : 0);
      return out.set(Math.sin(ph) * Math.cos(th) * r, 1.6 - Math.cos(ph) * r, Math.sin(ph) * Math.sin(th) * r);
    }
  }
}


/** UltraGuy as wire: dark, a net of lit lines drawn all over him (by where he's made of, so it moves as he does). */
class WireGuy {
  readonly group = new THREE.Group();
  readonly rig: HeroRig;
  readonly u = { wire: { value: new THREE.Color('#8fa6ff') }, power: { value: 1 }, cell: { value: 10 } };
  constructor(gltf: GLTF) {
    this.rig = new HeroRig({ ...gltf, scene: cloneSkinned(gltf.scene) as THREE.Group });
    const skin = new THREE.MeshStandardMaterial({ color: '#10163a', roughness: 0.5, metalness: 0.4, emissive: '#1c2a80', emissiveIntensity: 0.3 });
    skin.onBeforeCompile = (o) => {
      Object.assign(o.uniforms, this.u);
      o.vertexShader = o.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMade;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMade = position;');
      o.fragmentShader = o.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vMade; uniform vec3 wire; uniform float power, cell;
        float strand(float c) { float w = max(fwidth(c), 0.00001); return (1.0 - smoothstep(0.7, 1.9, abs(fract(c - 0.5) - 0.5) / w)) * (1.0 - smoothstep(0.25, 0.6, w)); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 q = vMade * cell;
        float l = max(strand(q.y), max(strand(q.x + q.z + q.y * 0.5), strand(q.x + q.z - q.y * 0.5)));
        totalEmissiveRadiance += wire * l * power;`);
    };
    const box = new THREE.Box3(), found: THREE.Mesh[] = [];
    this.rig.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) found.push(o as THREE.Mesh); });
    for (const m of found) {
      // (what comes and goes, flashes and a shell, isn't him: only what's solid)
      if ([m.material].flat().some((k) => (k as THREE.Material).transparent)) { m.visible = false; continue; }
      m.material = skin;
      m.castShadow = true;
      if ((m as THREE.SkinnedMesh).isSkinnedMesh) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox!); }
    }
    const tall = box.isEmpty() ? 1.8 : Math.max(box.max.x - box.min.x, box.max.y - box.min.y, box.max.z - box.min.z);
    this.u.cell.value = 17 / tall;
    this.group.add(this.rig.root);
    this.group.scale.setScalar(MESH.you.height / 1.8);
  }
}

/** What it's been, one after another; and where it stands for it: over the middle of its floor. */
const ENDS: MeshShape[] = ['vertex', 'edge', 'ray'];
export const meshEnd = (b: Boss) => new THREE.Vector3(b.mesh!.home.x, b.mesh!.slabY + 0.6, b.mesh!.home.z);

export class MeshBossMesh {
  private readonly body = new THREE.Group();
  private readonly pos = new Float32Array(N * 3);
  private readonly have = new Float32Array(N * 3);
  private readonly edgeMat = additive('#ffffff', 0.95);
  private readonly faceMat = new THREE.MeshStandardMaterial({ color: '#1a2150', roughness: 0.6, flatShading: true, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
  private readonly pointMat: THREE.PointsMaterial;
  private readonly geo = new THREE.BufferGeometry();
  private readonly heart: THREE.Sprite;
  private readonly heartGem: THREE.Mesh;
  private readonly light = new THREE.PointLight('#ffffff', 0, 26, 1.5);
  private sheet: WireSheet | null = null;
  private guy: WireGuy | null = null;
  private readonly rings: ShockRing[] = [];
  private readonly lane: THREE.Mesh;
  private readonly beam: THREE.Mesh;
  private readonly blade: THREE.Mesh;
  private readonly rod: THREE.Mesh;
  private readonly target: THREE.Mesh;
  private readonly dome: THREE.LineSegments;
  private readonly domeEnd: number;
  private readonly thread: THREE.Line;
  private readonly needles: { mark: THREE.Mesh; pin: THREE.Mesh }[] = [];
  private readonly funnel: THREE.Points;
  private pit: WireSheet | null = null;
  private readonly tmp = new THREE.Vector3();
  private readonly col = new THREE.Color();
  private slump = 0;
  private lastStep: string = '';

  constructor(private readonly scene: THREE.Object3D, gltf: GLTF | null = null) {
    const tex = glowTexture(), edges: number[] = [], faces: number[] = [];
    const at = (i: number, j: number) => j * U + (((i % U) + U) % U);
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
      edges.push(at(i, j), at(i + 1, j));
      if (j < V - 1) {
        edges.push(at(i, j), at(i, j + 1), at(i, j), at(i + 1, j + 1));
        faces.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
      }
    }
    const attr = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', attr).setIndex(edges);
    const fg = new THREE.BufferGeometry().setAttribute('position', attr).setIndex(faces);
    this.pointMat = new THREE.PointsMaterial({ color: '#ffffff', size: 0.34, map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    for (const o of [new THREE.Mesh(fg, this.faceMat), new THREE.LineSegments(this.geo, this.edgeMat), new THREE.Points(this.geo, this.pointMat)]) { o.frustumCulled = false; this.body.add(o); }
    this.body.scale.setScalar(BODY);
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) shapePoint('vertex', i, j, 0, this.tmp).toArray(this.have, (j * U + i) * 3);
    this.heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#ffb02e', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
    this.heartGem = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color: '#fff0c0' }));
    scene.add(this.body, this.heart, this.heartGem, this.light);
    for (let i = 0; i < RINGS; i++) this.rings.push(new ShockRing(scene));

    const flat = (w: number) => new THREE.PlaneGeometry(w, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    this.lane = new THREE.Mesh(flat(1), new THREE.ShaderMaterial({
      uniforms: { k: { value: 0 }, t: { value: 0 }, lit: { value: 0 }, colour: { value: new THREE.Color('#ff3b4a') } },
      vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform float k, t, lit; uniform vec3 colour; varying vec2 vU;
        void main() {
          float e = smoothstep(0.42, 0.5, abs(vU.x - 0.5));
          float fill = step(abs(vU.x - 0.5) * 2.0, k);
          float dash = step(0.5, fract(vU.y * 14.0 + t * 3.0));
          gl_FragColor = vec4(colour * (0.08 + fill * 0.22 + e * 1.1 + dash * 0.08) + vec3(1.4, 2.0, 2.6) * lit * (1.0 - smoothstep(0.3, 0.5, abs(vU.x - 0.5))), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: '#bfe4ff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    // The blade: a wedge of light laid out from its feet, brightest at its leading edge
    this.blade = new THREE.Mesh(new THREE.CircleGeometry(1, 40, 0, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { a: { value: 0.6 }, k: { value: 1 } },
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform float a, k; varying vec3 vP;
        void main() {
          float r = length(vP.xz), w = atan(-vP.z, vP.x);
          float lead = smoothstep(0.0, 1.0, w);
          float edge = smoothstep(0.93, 0.995, w);
          gl_FragColor = vec4((vec3(0.25, 0.5, 1.0) * max(lead, 0.0) * 0.5 + vec3(1.6, 2.2, 3.0) * edge) * smoothstep(0.04, 0.1, r) * k, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    this.rod = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.2, 1, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: '#d8f0ff' }));
    this.target = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b4a', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
    // The net: a dome of it, wound from the floor up in one line (so it can come undone in one)
    const d: number[] = [], A = 26, B = 9;
    const pt = (i: number, j: number) => { const f = (j / B) * Math.PI * 0.5, a = ((i + (j % 2) / 2) / A) * TAU; return [Math.cos(a) * Math.cos(f), Math.sin(f), Math.sin(a) * Math.cos(f)]; };
    for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) d.push(...pt(i, j), ...pt(i + 1, j), ...pt(i, j), ...pt(i, j + 1), ...pt(i + (j % 2), j), ...pt(i, j + 1), ...pt(i + (j % 2 ? 1 : 0), j), ...pt(i + (j % 2 ? 1 : 0) + (j % 2 ? 0 : -1), j + 1));
    this.dome = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(d, 3)), additive('#8fa6ff', 0.9));
    this.domeEnd = d.length / 3;
    this.thread = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3)), additive('#ffc24a'));
    for (const o of [this.lane, this.beam, this.blade, this.rod, this.target, this.dome, this.thread]) { o.frustumCulled = false; o.visible = false; scene.add(o); }
    for (let i = 0; i < NEEDLES; i++) {
      const mark = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b4a', transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      mark.scale.setScalar(MESH.net.r);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.01, 9, 6).translate(0, 4.5, 0), new THREE.MeshStandardMaterial({ color: '#dfe6ff', metalness: 0.9, roughness: 0.2, emissive: '#5a70ff', emissiveIntensity: 0.5 }));
      mark.visible = pin.visible = false;
      scene.add(mark, pin);
      this.needles.push({ mark, pin });
    }
    this.funnel = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(120 * 3), 3)), new THREE.PointsMaterial({ color: '#ff5a7a', size: 0.5, map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.funnel.frustumCulled = false;
    this.funnel.visible = false;
    scene.add(this.funnel);
    this.body.visible = this.heart.visible = this.heartGem.visible = false;
    if (gltf) this.useModel(gltf);
  }

  /** THE LOOM: the pit's floor in wire, and the warp: threads up every wall and over your head to where they meet. */
  private loom(home: { x: number; y: number; z: number }, floor: number): void {
    const H = MESH.half, x0 = home.x - H, x1 = home.x + H, z0 = home.z - H, z1 = home.z + H;
    this.pit = new WireSheet(this.scene, { x0, x1, z0, z1 }, 3.5, { line: '#4a5cc8', face: '#0b0e26', opacity: 1 });
    this.pit.update(() => floor + 0.03, () => 0);
    const pos: number[] = [], col: number[] = [], top = home.y + 15, cx = home.x, cz = home.z;
    const a = new THREE.Color('#2a35a8'), z = new THREE.Color('#a88cff'), n = 30;
    const line = (p: number[], q: number[], c0: THREE.Color, c1: THREE.Color, k0: number, k1: number) => { pos.push(...p, ...q); col.push(c0.r * k0, c0.g * k0, c0.b * k0, c1.r * k1, c1.g * k1, c1.b * k1); };
    for (let i = 0; i <= n; i++) {
      const e = i / n, x = x0 + (x1 - x0) * e, w = z0 + (z1 - z0) * e, k = i % 5 ? 0.45 : 1;
      for (const [px, pz] of [[x, z0 + 0.12], [x, z1 - 0.12], [x0 + 0.12, w], [x1 - 0.12, w]]) {
        line([px, floor, pz], [px, top, pz], a, z, k * 0.35, k);
        line([px, top, pz], [cx + (px - cx) * 0.12, top + 17, cz + (pz - cz) * 0.12], z, z, k, k * 0.12);
      }
    }
    const warp = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.Float32BufferAttribute(col, 3)), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    warp.frustumCulled = false;
    this.scene.add(warp);
  }

  /** UltraGuy's model, for when it's him. */
  useModel(gltf: GLTF): void {
    if (this.guy) return;
    this.guy = new WireGuy(gltf);
    this.guy.group.visible = false;
    this.scene.add(this.guy.group);
  }

  sync(b: Boss | null, time: number, dt: number): void {
    const m = b?.mesh;
    if (!b || !m) return;
    const dying = b.mode === 'dying', dead = b.mode === 'dead', gone = dying || dead;
    // Its floor: the sheet over the pit
    const H = MESH.half;
    this.sheet ??= new WireSheet(this.scene, { x0: m.home.x - H, x1: m.home.x + H, z0: m.home.z - H, z1: m.home.z + H }, 1.55, { line: '#8494ff', face: '#0d1030', opacity: 0.93 });
    if (!this.pit) this.loom(m.home, m.slabY);
    this.pit!.mesh.visible = m.sunk > 0;
    this.sheet.mesh.visible = m.sunk < 1;
    const D = MESH.under, dk = drainK(m), k = m.what;
    if (m.sunk < 1) this.sheet.update((x, z) => meshFloor(b, x, z) ?? m.slabY, (x, z) => {
      let h = 0;
      const d = Math.hypot(x - b.pos.x, z - b.pos.z);
      if (k === 'mark') h = d < D.r + 0.8 ? 0.6 + 0.4 * throb(time, 28) : 0;
      else if (b.mode !== 'dormant' && m.act === 1 && k !== 'drain') h = 0.75 * m.swell * Math.exp(-((d / 3.2) ** 2));
      if (dk > 0) h = Math.max(h, dk * Math.exp(-((Math.hypot(x - m.home.x, z - m.home.z) / 4.2) ** 2)) * 1.1);
      const L = m.act === 1 ? m.line : null;
      if (L) {
        const s = (x - L.from.x) * L.dir.x + (z - L.from.z) * L.dir.z, o = Math.abs((x - L.from.x) * -L.dir.z + (z - L.from.z) * L.dir.x);
        if (s > -1 && s < L.length + 1.5 && o < 1.9) h = 1;
      }
      return h;
    });

    // Up out of the sheet: whichever of them it is
    const cine = b.mode === 'intro' && m.cinematic, on = dying || m.act === 1 && (cine || (b.mode !== 'dormant' && b.mode !== 'intro' && ['up', 'vertex', 'edge', 'ray', 'stand', 'down'].includes(k)));
    this.body.visible = on;
    // (at the end it tries to be all of them at once: src/render/finale.ts)
    const form = dying ? ENDS[Math.floor(b.t * (3 + b.t * 3)) % ENDS.length] : m.form;
    const tint = this.col.set(MESH_COLOURS[form]);
    if (on) {
      const e = 1 - Math.exp(-dt * 11);
      for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) {
        const n = (j * U + i) * 3;
        shapePoint(form, i, j, time, this.tmp);
        this.have[n] += (this.tmp.x - this.have[n]) * e;
        this.have[n + 1] += (this.tmp.y - this.have[n + 1]) * e;
        this.have[n + 2] += (this.tmp.z - this.have[n + 2]) * e;
        const sh = 0.03 + b.flash * 0.9 + (dying ? 0.05 * b.t : 0);
        this.pos[n] = this.have[n] + Math.sin(time * 31 + n) * sh;
        this.pos[n + 1] = this.have[n + 1] + Math.sin(time * 27 + n * 2) * sh;
        this.pos[n + 2] = this.have[n + 2] + Math.sin(time * 29 + n * 3) * sh;
      }
      this.geo.getAttribute('position').needsUpdate = true;
      if (dying) this.body.position.copy(meshEnd(b)); else this.body.position.set(b.pos.x, b.pos.y, b.pos.z);
      this.body.rotation.y = b.yaw;
      this.body.scale.setScalar(BODY * (cine || dying ? 1.9 : 1));
      this.edgeMat.color.copy(tint).lerp(new THREE.Color('#ffffff'), b.flash > 0 ? 0.8 : 0.15);
      this.pointMat.color.copy(tint);
      this.faceMat.emissive.copy(tint);
      this.faceMat.emissiveIntensity = 0.12 + b.flash * 3;
    }

    // As you
    const g = this.guy, two = m.act === 2 || (m.act === 3 && k === 'close');
    if (g) {
      g.group.visible = two && !gone;
      if (two) {
        const G = MESH.you, up = m.act === 3 ? 1 - Math.min(1, m.t / (MESH.close * 0.7)) : k === 'gather' ? Math.min(1, Math.max(0, (m.t - 1.1) / (MESH.gather - 1.9))) : 1;
        const rise = up * up * (3 - 2 * up);
        if (k === 'tired') this.slump = Math.min(1, this.slump + dt * 4); else this.slump = Math.max(0, this.slump - dt * 4);
        const crouch = k === 'leap' && m.t < G.crouch ? Math.sin((m.t / G.crouch) * Math.PI * 0.5) * 0.18 : 0, s = G.height / 1.8;
        g.group.position.set(b.pos.x, b.pos.y - (1 - rise) * (G.height + 0.5) + (k === 'tired' ? Math.sin(time * 5) * 0.08 : 0), b.pos.z);
        // (the model's turned, not what holds it: its arm aims by the world. Out of breath, it leans over forwards)
        g.group.quaternion.setFromAxisAngle(this.tmp.set(Math.cos(b.yaw), 0, -Math.sin(b.yaw)), -0.3 * this.slump);
        g.group.scale.set(s, s * (1 - crouch - this.slump * 0.07), s);
        const step = `${k}${m.again}`;
        if (step !== this.lastStep && k === 'fire') g.rig.fire(2);
        this.lastStep = step;
        const aiming = k === 'aim' || k === 'fire';
        if (aiming) g.rig.fire(0);
        g.rig.recoil = k === 'fire' ? Math.max(0, 1 - m.t * 3) : 0;
        const walking = k === 'idle' && Math.hypot(b.pos.x - m.home.x, b.pos.z - m.home.z) > 0 && m.t > 0.15;
        g.rig.update(dt, { pos: { x: 0, y: 0, z: 0 }, yaw: b.yaw + (k === 'sweep' && m.t > G.raise ? m.blade : 0), pitch: aiming ? -0.28 : 0, grounded: k !== 'leap' || m.t < G.crouch, vy: k === 'leap' && m.leap ? Math.cos(((m.t - G.crouch) / G.air) * Math.PI) * 8 : 0, speed: walking ? 2.4 : 0, sliding: false, down: false, chargeLevel: k === 'aim' ? 2 : 0, charge: k === 'aim' ? m.t + 0.2 : 0, time, move: { x: 0, z: -1 } }, true);
        g.u.wire.value.set(k === 'tired' ? '#ffa040' : b.flash > 0 ? '#ffffff' : '#7f98ff');
        g.u.power.value = (b.flash > 0 ? 2.2 : k === 'tired' ? 0.7 : 1.25) * rise;
      }
    }

    // What there is to hit: its heart (over the drain; in your chest, while it's getting its breath; the loose end)
    const c = meshCentre(b), loose = meshLoose(b), tired = m.act === 2 && k === 'tired', drain = m.act === 1 && k === 'drain', whip = m.act === 3 && !gone;
    const show = !gone && b.mode !== 'dormant' && b.mode !== 'intro' && (tired || drain || whip);
    this.heart.visible = show;
    this.heartGem.visible = show && !tired;
    if (show) {
      const s = tired ? 1.3 : 1, dim = whip && !loose ? 0.4 : 1;
      this.heart.position.set(c.x, c.y, c.z);
      if (tired) this.heart.position.add(this.tmp.set(-Math.sin(b.yaw), -0.3, -Math.cos(b.yaw)).multiplyScalar(1.2));
      this.heart.scale.setScalar((5 + Math.sin(time * 9) * 0.8 + b.flash * 12) * s * dim);
      this.heart.material.color.set(b.flash > 0 ? '#ffffff' : dim < 1 ? '#8fa6ff' : '#ffb02e');
      this.heartGem.position.set(c.x, c.y, c.z);
      this.heartGem.rotation.set(time * 2, time * 3, 0);
      this.heartGem.scale.setScalar(1.5 * dim);
    }
    this.light.position.set(c.x, c.y + 0.5, c.z);
    this.light.color.copy(two || m.act === 3 ? this.col.set(tired || loose ? '#ffb02e' : '#7f93ff') : tint);
    this.light.intensity = b.mode === 'dormant' || gone ? 0 : on || show ? 120 : 0;

    // Its rings, its lines, its lane, its blade
    this.rings.forEach((r, i) => {
      const q = m.rings[i];
      if (!q || gone) { r.hide(); return; }
      const y = m.act === 1 ? m.floorY + 0.25 : q.y;
      r.show({ x: q.x, y, z: q.z }, Math.max(0.1, q.t * q.speed), MESH.vertex.reach + 8, MESH.vertex.thick, time, { x0: m.home.x - H, x1: m.home.x + H, z0: m.home.z - H, z1: m.home.z + H });
    });
    const L = m.act === 2 ? m.line : null, G = MESH.you;
    this.lane.visible = !!L && !gone;
    this.beam.visible = !!L && k === 'fire' && m.t < G.beam + 0.1;
    if (L) {
      const yaw = Math.atan2(L.dir.x, L.dir.z), u = (this.lane.material as THREE.ShaderMaterial).uniforms;
      this.lane.position.set(L.from.x, m.slabY + 0.06, L.from.z);
      this.lane.rotation.y = yaw;
      this.lane.scale.set(G.lane * 2, 1, L.length);
      u.k.value = k === 'aim' ? Math.min(1, m.t / G.aim) : 1;
      u.t.value = time;
      // (it rakes down the lane from its feet, and what it's gone over burns)
      const rake = Math.min(1, m.t / 0.28);
      u.lit.value = k === 'fire' ? Math.max(0, 1 - (m.t / (G.beam + 0.1)) ** 2) : 0;
      if (this.beam.visible) {
        const from = this.guy?.rig.muzzleWorld(new THREE.Vector3()) ?? meshMuzzle(b), far = 5 + (L.length - 5) * rake, to = this.tmp.set(L.from.x + L.dir.x * far, m.slabY + 0.4, L.from.z + L.dir.z * far);
        this.beam.position.set(from.x, from.y, from.z);
        const len = this.beam.position.distanceTo(to), f = Math.max(0.05, 1 - (m.t / (G.beam + 0.1)) ** 3);
        this.beam.lookAt(to);
        this.beam.scale.set(G.lane * 0.75 * f, G.lane * 0.75 * f, len);
      }
    }
    this.blade.visible = this.rod.visible = !gone && m.act === 2 && k === 'sweep';
    if (this.blade.visible) {
      const swing = m.t > G.raise, dir = m.again === 1 ? 1 : -1;
      // (its geometry runs 0..1 rad: turned so its leading edge is where the blade is, mirrored if it's coming back)
      this.rod.position.set(b.pos.x, m.slabY + 0.75, b.pos.z);
      this.rod.rotation.y = b.yaw + m.blade;
      this.rod.scale.set(1, 1, G.reach);
      this.blade.position.set(b.pos.x, m.slabY + 0.75, b.pos.z);
      this.blade.scale.set(G.reach, 1, G.reach * (dir > 0 ? 1 : -1));
      this.blade.rotation.y = dir > 0 ? b.yaw + m.blade + Math.PI / 2 - 1 : b.yaw + m.blade + Math.PI / 2 + 1;
      (this.blade.material as THREE.ShaderMaterial).uniforms.k.value = swing ? 1 : 0.25 + 0.25 * Math.sin(time * 30);
    }
    this.target.visible = !gone && m.act === 2 && k === 'leap' && !!m.leap;
    if (this.target.visible) {
      const q = m.leap!.to, near = Math.min(1, (m.t - G.crouch) / G.air);
      this.target.position.set(q.x, m.slabY + 0.08, q.z);
      this.target.scale.setScalar(G.land * (1.5 - 0.5 * near));
      (this.target.material as THREE.MeshBasicMaterial).opacity = 0.5 + 0.5 * Math.sin(time * (14 + near * 20));
    }

    // The drain: points going down it
    this.funnel.visible = drain && !gone;
    if (drain) {
      const P = this.funnel.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < 120; i++) {
        const q = (time * 0.55 + i * 0.618) % 1, a = i * 2.4 + q * 5, r = 14 * (1 - q) ** 1.4 + 0.4;
        const x = m.home.x + Math.cos(a) * r, z = m.home.z + Math.sin(a) * r;
        P.setXYZ(i, x, (meshFloor(b, x, z) ?? m.slabY) + 0.35, z);
      }
      P.needsUpdate = true;
      (this.funnel.material as THREE.PointsMaterial).opacity = dk;
    }

    // The net, its needles, its loose end; and all of it coming undone
    const three = m.act === 3;
    this.dome.visible = three && !dead;
    this.thread.visible = three && !dead;
    if (three) {
      const grow = k === 'close' ? Math.min(1, m.t / MESH.close) : 1, u = dying ? Math.min(1, b.t / (MESH.dyingTime - 1.6)) : 0;
      this.dome.position.set(m.home.x, m.slabY, m.home.z);
      this.dome.rotation.y = time * 0.08 + u * u * 9;
      this.dome.scale.set(m.radius, 13 + m.radius * 0.35, m.radius);
      const geo = this.dome.geometry, end = Math.floor(this.domeEnd * (dying ? 1 - u : grow));
      geo.setDrawRange(0, end - (end % 2));
      const hot = Math.max(0, 1 - (m.radius - MESH.net.to) / 6);
      (this.dome.material as THREE.LineBasicMaterial).color.set('#8fa6ff').lerp(this.col.set('#ff3b5a'), dying ? 0 : hot * 0.85);
      const T = this.thread.geometry.getAttribute('position') as THREE.BufferAttribute, top = m.slabY + this.dome.scale.y;
      for (let i = 0; i < 40; i++) {
        const e = i / 39, w = Math.sin(e * Math.PI);
        const x = m.loose.x + (m.home.x - m.loose.x) * e, z = m.loose.z + (m.home.z - m.loose.z) * e, y = dying ? m.slabY + 2 + e * (30 + u * 30) : m.loose.y + (top - m.loose.y) * e * e;
        T.setXYZ(i, x + Math.sin(e * 11 + time * 4) * w * (dying ? 2.5 * (1 - u) : 0.9), y, z + Math.cos(e * 9 + time * 3) * w * (dying ? 2.5 * (1 - u) : 0.9));
      }
      T.needsUpdate = true;
      (this.thread.material as THREE.LineBasicMaterial).opacity = dying ? Math.max(0, 1 - (b.t - 3.6) / 1.4) : 1;
    }
    this.needles.forEach((o, i) => {
      const n = m.needles[i];
      o.mark.visible = !!n && !gone && n.t < MESH.net.warn;
      o.pin.visible = !!n && !gone && n.t > MESH.net.warn - 0.12;
      if (!n) return;
      o.mark.position.set(n.x, m.slabY + 0.07, n.z);
      o.mark.scale.setScalar(MESH.net.r * (1.6 - 0.6 * Math.min(1, n.t / MESH.net.warn)));
      const t = n.t - MESH.net.warn;
      o.pin.position.set(n.x, m.slabY + (t < 0 ? (-t / 0.12) * 14 : t < 0.7 ? 0 : (t - 0.7) * 30), n.z);
    });
  }
}
