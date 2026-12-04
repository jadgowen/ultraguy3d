// MESH, drawn: a literal mesh. One sheet of 120 points on a grid (12 round, 10 up), joined by glowing edges,
// with grey faces flickering between them, that flows from one lieutenant's shape to the next: VERTEX's ball,
// EDGE's blade and body, FACE's hex shell (with its gap), RAY's tripod and telescope, NORMAL's arrow, CLIP's
// slipping slices; bare, a jagged, shivering knot. The same points every time, so you watch it remesh.
// Inside it, the shards it's woven round (one per lieutenant, a gem in their colour), orbiting; the one it's
// being sits big in the middle. Torn open, the front of it splits and that shard hangs out on red stitches.
// Ripped out, a shard flies back to its hook on the trophy wall. In the cinematic the trophies are pulled off
// the wall on threads, and the mesh is woven out from them.
// Also: its spike marks and shockwaves, RAY's beam, EDGE's line on the floor, NORMAL's dive mark, and the
// rows of floor it sends up when it's bare.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { FORMS, MESH, type MeshForm, type MeshShape, cineShape, meshShard, trophyFlight } from '../game/meshboss';

export const MESH_COLOURS: Record<MeshShape, string> = {
  vertex: '#c8f040',
  edge: '#ff5a4a',
  face: '#5fe0ff',
  ray: '#ffcf3a',
  normal: '#b080ff',
  clip: '#40ffd0',
  bare: '#e8e8f0',
};
const U = 12;
const V = 10;
const N = U * V;
const SPIKES = 4;
const WAVES = 3;
const ROWS = 18;
const TAU = Math.PI * 2;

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

/** A soft round dot (its points). */
function dotTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.8)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

/** A gem. */
function shardGeometry(): THREE.BufferGeometry {
  return new THREE.OctahedronGeometry(0.22, 0).scale(1, 1.6, 1);
}

interface ShardView {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  /** When it was ripped out (sim time; null: still in it). */
  ripped: number | null;
  from: THREE.Vector3;
}

export class MeshBossMesh {
  private readonly root = new THREE.Group();
  private readonly pos = new Float32Array(N * 3);
  private readonly have = new Float32Array(N * 3);
  private readonly edgeGeo = new THREE.BufferGeometry();
  private readonly faceGeo = new THREE.BufferGeometry();
  private readonly edgeMat = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly faceMat = new THREE.MeshStandardMaterial({ color: '#7a7a86', roughness: 0.8, flatShading: true, transparent: true, opacity: 0.4, side: THREE.DoubleSide, emissive: '#000000', depthWrite: false });
  private readonly pointMat = new THREE.PointsMaterial({ color: '#ffffff', size: 0.2, map: dotTexture(), transparent: true, alphaTest: 0.05, depthWrite: false, blending: THREE.AdditiveBlending });
  private readonly edges: THREE.LineSegments;
  private readonly faceIndex: number[];
  private readonly shards: Record<MeshForm, ShardView>;
  /** Lights stay in the scene (turned down, never hidden: hiding one recompiles every material). */
  private readonly light = new THREE.PointLight('#ffffff', 0, 12);
  private readonly stitchMat = new THREE.LineBasicMaterial({ color: '#ff3a4a', transparent: true, opacity: 0.9 });
  private readonly stitches: THREE.LineSegments;
  private readonly threads: THREE.LineSegments;
  private readonly marks: THREE.Group[] = [];
  private readonly waves: THREE.Mesh[] = [];
  private readonly beam: THREE.Mesh;
  private readonly lunge: THREE.Mesh;
  private readonly diveMark: THREE.Mesh;
  private readonly rows: THREE.Mesh[] = [];
  private readonly tmp = new THREE.Vector3();
  private seenRipped = 0;

  constructor(scene: THREE.Object3D, private readonly trophies: readonly { x: number; y: number; z: number }[] = []) {
    // The sheet: points, edges round and up (and one diagonal), faces between
    const edgeIdx: number[] = [];
    const faceIdx: number[] = [];
    const at = (i: number, j: number) => j * U + (((i % U) + U) % U);
    for (let j = 0; j < V; j++) {
      for (let i = 0; i < U; i++) {
        edgeIdx.push(at(i, j), at(i + 1, j));
        if (j < V - 1) {
          edgeIdx.push(at(i, j), at(i, j + 1));
          if ((i + j) % 2 === 0) edgeIdx.push(at(i, j), at(i + 1, j + 1));
          faceIdx.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
        }
      }
    }
    this.faceIndex = faceIdx;
    const attr = new THREE.BufferAttribute(this.pos, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    this.edgeGeo.setAttribute('position', attr);
    this.edgeGeo.setIndex(edgeIdx);
    this.faceGeo.setAttribute('position', attr);
    this.faceGeo.setIndex(faceIdx);
    this.edges = new THREE.LineSegments(this.edgeGeo, this.edgeMat);
    const faces = new THREE.Mesh(this.faceGeo, this.faceMat);
    const points = new THREE.Points(this.edgeGeo, this.pointMat);
    for (const o of [this.edges, faces, points]) o.frustumCulled = false;
    faces.castShadow = true;
    this.root.add(faces, this.edges, points);
    // Start it as a ball
    for (let j = 0; j < V; j++) for (let i = 0; i < U; i++) shapePoint('vertex', i, j, 0, this.tmp).toArray(this.have, (j * U + i) * 3);

    // Its shards (in the world, not its frame: they fly off to the wall)
    const geo = shardGeometry();
    this.shards = Object.fromEntries(
      FORMS.map((f) => {
        const mat = new THREE.MeshStandardMaterial({ color: MESH_COLOURS[f], emissive: MESH_COLOURS[f], emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.4 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.visible = false;
        scene.add(mesh);
        const view: ShardView = { mesh, mat, ripped: null, from: new THREE.Vector3() };
        return [f, view];
      }),
    ) as unknown as Record<MeshForm, ShardView>;

    // The stitches its torn shard hangs on, and the cinematic's threads
    this.stitches = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 6), 3)), this.stitchMat);
    this.threads = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 6), 3)),
      new THREE.LineBasicMaterial({ color: '#ff5a6a', transparent: true, opacity: 0.8 }),
    );
    for (const o of [this.stitches, this.threads]) {
      o.frustumCulled = false;
      o.visible = false;
      scene.add(o);
    }
    this.root.visible = false;
    scene.add(this.root, this.light);

    for (let i = 0; i < SPIKES; i++) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(MESH.spikeRadius - 0.15, MESH.spikeRadius, 32),
        new THREE.MeshBasicMaterial({ color: '#ff3b5a', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      ring.name = 'ring';
      const spikes = new THREE.Group();
      spikes.name = 'spikes';
      const sm = new THREE.MeshStandardMaterial({ color: '#d8d8e0', metalness: 0.6, roughness: 0.3, emissive: '#302848' });
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TAU, r = k === 0 ? 0 : MESH.spikeRadius * (k % 2 ? 0.45 : 0.8);
        const s = new THREE.Mesh(new THREE.ConeGeometry(0.22, MESH.spikeHeight, 6), sm);
        s.position.set(Math.cos(a) * r, MESH.spikeHeight / 2, Math.sin(a) * r);
        spikes.add(s);
      }
      g.add(ring, spikes);
      g.visible = false;
      scene.add(g);
      this.marks.push(g);
    }
    for (let i = 0; i < WAVES; i++) {
      const w = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 1, 64),
        new THREE.MeshBasicMaterial({ color: MESH_COLOURS.vertex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      w.rotation.x = -Math.PI / 2;
      w.visible = false;
      scene.add(w);
      this.waves.push(w);
    }
    // RAY's beam (stretched along z)
    const beamGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 6);
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, 0.5);
    this.beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: '#ff4040', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.beam.visible = false;
    scene.add(this.beam);
    // EDGE's line on the floor (a strip, stretched along z)
    const lineGeo = new THREE.PlaneGeometry(1.4, 1);
    lineGeo.rotateX(-Math.PI / 2);
    lineGeo.translate(0, 0, 0.5);
    this.lunge = new THREE.Mesh(lineGeo, new THREE.MeshBasicMaterial({ color: MESH_COLOURS.edge, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.lunge.visible = false;
    scene.add(this.lunge);
    // NORMAL's dive: where it'll come down
    this.diveMark = new THREE.Mesh(
      new THREE.RingGeometry(MESH.diveRadius - 0.2, MESH.diveRadius, 40),
      new THREE.MeshBasicMaterial({ color: MESH_COLOURS.normal, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.diveMark.rotation.x = -Math.PI / 2;
    this.diveMark.visible = false;
    scene.add(this.diveMark);
    // Bare: rows of floor (a unit box, scaled to each)
    const rowGeo = new THREE.BoxGeometry(1, 1, 1);
    rowGeo.translate(0, 0.5, 0);
    for (let i = 0; i < ROWS; i++) {
      const row = new THREE.Mesh(rowGeo, new THREE.MeshStandardMaterial({ color: '#8a8a92', emissive: '#ff3a4a', emissiveIntensity: 0, roughness: 0.8, flatShading: true }));
      row.add(new THREE.LineSegments(new THREE.EdgesGeometry(rowGeo), new THREE.LineBasicMaterial({ color: '#e8e8f0' })));
      row.visible = false;
      scene.add(row);
      this.rows.push(row);
    }
  }

  sync(b: Boss | null, time: number, dt: number): void {
    const m = b?.mesh;
    for (const k of this.marks) k.visible = false;
    for (const w of this.waves) w.visible = false;
    for (const r of this.rows) r.visible = false;
    this.beam.visible = this.lunge.visible = this.diveMark.visible = this.stitches.visible = this.threads.visible = false;
    if (!b || !m || b.mode === 'dormant' || b.mode === 'dead') {
      this.root.visible = false;
      this.light.intensity = 0;
      for (const s of Object.values(this.shards)) s.mesh.visible = false;
      this.seenRipped = 0;
      for (const s of Object.values(this.shards)) s.ripped = null;
      return;
    }
    const cine = b.mode === 'intro' && m.cinematic;
    const shape: MeshShape = cine ? cineShape(b.t) ?? (b.t >= MESH.cine.settle ? m.form : 'bare') : m.form;
    const colour = MESH_COLOURS[shape];
    this.root.visible = true;
    this.root.position.set(b.pos.x, b.pos.y, b.pos.z);
    this.root.rotation.y = b.yaw;

    // How much of it there is (the cinematic weaves it; dying, it comes apart)
    const build = cine ? Math.min(1, Math.max(0, (b.t - MESH.cine.weaveFrom) / (MESH.cine.weaveTo - MESH.cine.weaveFrom))) : b.mode === 'intro' ? Math.min(1, b.t / 0.8) : 1;
    const dying = b.mode === 'dying' ? Math.min(1, b.t / MESH.dyingTime) : 0;
    const torn = b.mode === 'crack';
    const shimmer = b.mode === 'dazed';
    const gapLocal = (m.gap - b.yaw);
    const flow = Math.min(1, dt * (shimmer || cine ? 14 : 8));
    const c = this.tmp;
    for (let j = 0; j < V; j++) {
      for (let i = 0; i < U; i++) {
        const n = j * U + i;
        shapePoint(shape, i, j, time, c);
        if (shape === 'face') {
          // Its gap: the points there fold back in to the core
          const a = Math.atan2(-c.x, -c.z);
          const d = Math.atan2(Math.sin(a - gapLocal), Math.cos(a - gapLocal));
          if (Math.abs(d) < MESH.gapHalf) c.set(c.x * 0.35, 1.6 + (c.y - 1.6) * 0.35, c.z * 0.35);
        }
        if (torn && c.z < 0.2) {
          // Split open at the front
          const s = c.x >= 0 ? 1 : -1;
          c.x += s * 0.9 * (0.6 + 0.4 * Math.sin(time * 12 + j));
          c.z -= 0.3;
        }
        if (shimmer) c.addScalar(Math.sin(time * 40 + n) * 0.12);
        if (b.mode === 'hop' && b.charge < 1) c.y *= 1 - b.charge * 0.25;
        // Flow towards it
        const k = n * 3;
        this.have[k] += (c.x - this.have[k]) * flow;
        this.have[k + 1] += (c.y - this.have[k + 1]) * flow;
        this.have[k + 2] += (c.z - this.have[k + 2]) * flow;
        // Woven out from the middle (the cinematic); coming apart (dying): points drift off
        const g = build * (1 - dying * 0.2);
        const mid = 1.6;
        this.pos[k] = this.have[k] * g + Math.sin(n * 2.3) * dying * dying * 4;
        this.pos[k + 1] = mid + (this.have[k + 1] - mid) * g + dying * dying * (Math.cos(n * 1.7) * 3 + 1);
        this.pos[k + 2] = this.have[k + 2] * g + Math.cos(n * 3.1) * dying * dying * 4;
      }
    }
    (this.edgeGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    this.faceGeo.computeVertexNormals();
    // The weave: edges drawn in as it builds
    this.edgeGeo.setDrawRange(0, Math.floor((this.edgeGeo.index!.count / 2) * build) * 2);
    this.faceGeo.setDrawRange(0, build >= 1 ? this.faceIndex.length : Math.floor(this.faceIndex.length * Math.max(0, build * 1.4 - 0.4) / 3) * 3);

    const flash = b.flash > 0;
    const phasing = b.mode === 'phase';
    const open = b.mode === 'stuck' || shape === 'bare';
    this.edgeMat.color.set(flash ? '#ffffff' : colour);
    this.edgeMat.opacity = (phasing ? 0.35 + Math.random() * 0.4 : 0.9) * (1 - dying * 0.6);
    this.pointMat.color.set(colour);
    this.pointMat.size = open ? 0.3 : 0.2;
    this.faceMat.opacity = (phasing ? 0.08 : shape === 'bare' ? 0.15 : 0.55) * (0.75 + Math.sin(time * 5) * 0.25) * (1 - dying);
    this.faceMat.emissive.set(flash ? '#ffffff' : open ? colour : '#000000');
    this.faceMat.emissiveIntensity = open ? 0.25 + Math.sin(time * 10) * 0.1 : 1;
    this.root.position.x += phasing ? (Math.random() - 0.5) * 0.5 : 0;
    this.root.visible = !(b.mode === 'dying' && dying > 0.7 && Math.floor(time * 20) % 2 === 0);
    this.light.color.set(colour);
    this.light.intensity = (2.5 + b.charge * 6 + (open ? 2 : 0)) * build * (1 - dying);
    this.light.position.set(b.pos.x, b.pos.y + MESH.centreY, b.pos.z);

    this.syncShards(b, time, cine, shape);
    this.syncHazards(b, time);
  }

  /** The shards: on the wall, flying in (the cinematic), inside it, hanging out of it, and back on the wall. */
  private syncShards(b: Boss, time: number, cine: boolean, shape: MeshShape): void {
    const m = b.mesh!;
    const centre = new THREE.Vector3(b.pos.x, b.pos.y + MESH.centreY, b.pos.z);
    // Ripped this step: it starts its flight home from where it hung
    while (this.seenRipped < m.ripped.length) {
      const f = m.ripped[this.seenRipped++];
      const s = meshShard(b);
      this.shards[f].ripped = time;
      this.shards[f].from.set(s.x, s.y, s.z);
    }
    const threads = this.threads.geometry.getAttribute('position') as THREE.BufferAttribute;
    let anyThread = false;
    FORMS.forEach((f, i) => {
      const s = this.shards[f];
      const hook = this.trophies[i] ? new THREE.Vector3(this.trophies[i].x, this.trophies[i].y, this.trophies[i].z) : centre.clone();
      s.mesh.visible = true;
      s.mesh.rotation.y = time * 1.5 + i;
      let scale = 1;
      let glow = 0.6;
      if (s.ripped !== null) {
        // Home to its hook, in an arc
        const k = Math.min(1, (time - s.ripped) / 1.2);
        const e = k * k * (3 - 2 * k);
        s.mesh.position.lerpVectors(s.from, hook, e);
        s.mesh.position.y += Math.sin(k * Math.PI) * 3;
        scale = 1.6;
        glow = 0.9 + (k >= 1 ? Math.sin(time * 3 + i) * 0.2 : 1 - k);
      } else if (cine) {
        const k = trophyFlight(b.t, i);
        const ring = centre.clone().add(new THREE.Vector3(Math.cos((i / 6) * TAU + b.t * 0.6) * 1.4, 0.4 + Math.sin(i) * 0.3, Math.sin((i / 6) * TAU + b.t * 0.6) * 1.4));
        const into = Math.min(1, Math.max(0, (b.t - MESH.cine.weaveTo) / 1.5));
        const inside = centre.clone().add(new THREE.Vector3(Math.cos((i / 6) * TAU + time) * 0.45, Math.sin(time * 2 + i) * 0.25, Math.sin((i / 6) * TAU + time) * 0.45));
        const e = k * k * (3 - 2 * k);
        s.mesh.position.lerpVectors(hook, ring, e).lerp(inside, into);
        s.mesh.position.y += Math.sin(k * Math.PI) * 1.5;
        scale = 1.6 - into * 0.6;
        glow = 0.4 + e * 0.6;
        // The thread pulling it, from the dark overhead (while it's torn off and flying)
        const tear = MESH.cine.tearFrom + i * MESH.cine.tearEvery;
        if (b.t > tear - 0.5 && k < 1) {
          threads.setXYZ(i * 2, s.mesh.position.x, s.mesh.position.y + 14, s.mesh.position.z + 2);
          threads.setXYZ(i * 2 + 1, s.mesh.position.x, s.mesh.position.y, s.mesh.position.z);
          anyThread = true;
        } else {
          threads.setXYZ(i * 2, 0, 0, 0);
          threads.setXYZ(i * 2 + 1, 0, 0, 0);
        }
      } else if (b.mode === 'crack' && f === m.form) {
        const at = meshShard(b);
        s.mesh.position.set(at.x, at.y + Math.sin(time * 6) * 0.08, at.z);
        scale = 2.2;
        glow = 1.2 + Math.sin(time * 14) * 0.4;
      } else if (b.mode === 'intro' && !m.cinematic) {
        s.mesh.position.copy(centre);
        scale = 0.6;
      } else {
        // Inside it: the one it's being, big in the middle; the rest orbiting, dull
        const on = f === shape;
        const k = m.shards.indexOf(f);
        const a = (k / Math.max(1, m.shards.length)) * TAU + time * 1.2;
        s.mesh.position.copy(centre).add(on ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(Math.cos(a) * 0.55, Math.sin(time * 2 + k) * 0.3, Math.sin(a) * 0.55));
        scale = on ? 1.8 + b.charge * 0.5 : 0.7;
        glow = on ? 0.9 + Math.sin(time * 8) * 0.2 : 0.2;
        if (b.mode === 'dying') s.mesh.visible = false;
      }
      s.mesh.scale.setScalar(scale);
      s.mat.emissiveIntensity = glow;
    });
    threads.needsUpdate = true;
    this.threads.visible = anyThread;
    // Torn: the stitches it hangs on
    if (b.mode === 'crack' && m.form !== 'bare') {
      const at = this.shards[m.form].mesh.position;
      const st = this.stitches.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        st.setXYZ(k * 2, at.x, at.y, at.z);
        st.setXYZ(k * 2 + 1, centre.x + Math.cos(a) * 0.5, centre.y + Math.sin(a) * 0.6, centre.z + Math.sin(a + time) * 0.3);
      }
      st.needsUpdate = true;
      this.stitches.visible = true;
      this.stitchMat.opacity = 0.5 + 0.5 * Math.max(0, 1 - b.t / MESH.torn) * (Math.floor(time * 10) % 2 ? 1 : 0.6);
    }
    void shape;
  }

  private syncHazards(b: Boss, time: number): void {
    const m = b.mesh!;
    m.spikes.slice(0, SPIKES).forEach((s, i) => {
      const g = this.marks[i];
      g.visible = true;
      g.position.set(s.pos.x, s.pos.y, s.pos.z);
      g.getObjectByName('ring')!.visible = s.warn > 0;
      const spikes = g.getObjectByName('spikes')!;
      spikes.visible = s.up > 0;
      spikes.scale.y = s.up > 0 ? Math.min(1, (MESH.spikeUp - s.up) / 0.08 + 0.2) : 0.01;
    });
    m.waves.slice(0, WAVES).forEach((w, i) => {
      const mesh = this.waves[i];
      mesh.visible = true;
      mesh.position.set(w.centre.x, w.centre.y + 0.06, w.centre.z);
      mesh.scale.setScalar(1);
      mesh.geometry.dispose();
      mesh.geometry = new THREE.RingGeometry(Math.max(0, w.r - 0.7), w.r + 0.7, 64);
      (mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - w.r / MESH.waveReach);
    });
    if (m.aim && b.mode === 'volley') {
      const from = new THREE.Vector3(b.pos.x, b.pos.y + 2.3, b.pos.z);
      const to = new THREE.Vector3(m.aim.x, m.aim.y, m.aim.z);
      this.beam.visible = true;
      this.beam.position.copy(from);
      this.beam.lookAt(to);
      this.beam.scale.set(1 + b.charge * 2, 1 + b.charge * 2, from.distanceTo(to));
      (this.beam.material as THREE.MeshBasicMaterial).opacity = 0.4 + b.charge * 0.5 + (b.charge > 0.8 && Math.floor(time * 20) % 2 ? 0.3 : 0);
    }
    if (m.line && b.mode === 'dash') {
      const from = new THREE.Vector3(m.line.from.x, m.line.from.y + 0.05, m.line.from.z);
      const to = new THREE.Vector3(m.line.to.x, m.line.to.y + 0.05, m.line.to.z);
      this.lunge.visible = true;
      this.lunge.position.copy(from);
      this.lunge.lookAt(to);
      this.lunge.scale.set(1, 1, from.distanceTo(to));
      (this.lunge.material as THREE.MeshBasicMaterial).opacity = 0.3 + b.charge * 0.5 + (Math.floor(time * 14) % 2 ? 0.15 : 0);
    }
    if (b.mode === 'dive' && m.dive) {
      this.diveMark.visible = true;
      this.diveMark.position.set(m.dive.x, m.floorY + 0.06, m.dive.z);
      this.diveMark.scale.setScalar(0.6 + 0.4 * Math.abs(Math.sin(time * 9)));
    }
    m.rows.slice(0, ROWS).forEach((r, i) => {
      const row = this.rows[i];
      // (Shown only once it's close: a band sweeping across the floor at you, not the whole floor at once)
      row.visible = r.warn < 0.5;
      const w = r.box.max.x - r.box.min.x, d = r.box.max.z - r.box.min.z;
      // Warned: a glowing strip flush with the floor; up: a slab, popped up, then sinking
      const up = r.warn > 0 ? 0.03 : Math.min(1, (MESH.rowUp - r.up) / 0.08) * Math.min(1, r.up / 0.15);
      row.position.set((r.box.min.x + r.box.max.x) / 2, r.box.min.y - 0.02, (r.box.min.z + r.box.max.z) / 2);
      row.scale.set(w - 0.06, Math.max(0.03, up * (r.box.max.y - r.box.min.y)), d - 0.06);
      const mat = row.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = r.warn > 0 ? (1 - r.warn / 0.5) * (0.5 + (Math.floor(time * 14) % 2 ? 0.3 : 0)) : 0.15;
    });
  }
}
