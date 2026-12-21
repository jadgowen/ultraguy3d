// RAY's tower, dressed (Mission 4): a lighthouse standing out of the clouds, at night. Its lamps, on masts, on arms off
// the column, hung from the ceilings, slung under little airships; the watchers on their rounds, shuttered in front,
// their works showing behind; the fuse, the mirrors, the burning beam and its cell; the cradles; the great eye at the
// top of the shaft; and the tower's own outside: ribs, bands, the lantern's cage and roof, the moon, the stars, the
// clouds it stands in. In RAY's fight, the night itself: it puts the lights out, and turns them up white.
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import type { Level } from '../game/level';
import type { Sim } from '../game/sim';
import { WATCH, lights } from '../game/watch';
import { CAUSEWAY, COLUMNS, EYE, HALF, LEVELS } from '../levels/mission4';
import { LightCone } from './lightcone';
import { type EyeParts, buildEye, haloTexture, moveEye, shaft, stretch } from './ray';

const CONES = 9;
const WARM = new THREE.Color('#ffd68a'), RED = new THREE.Color('#ff3a1a');

export class Lighthouse {
  private readonly cones: LightCone[] = [];
  private readonly heads: { head: THREE.Group; glass: THREE.MeshBasicMaterial }[] = [];
  private readonly watchers: { root: THREE.Group; glass: THREE.MeshBasicMaterial; back: THREE.MeshBasicMaterial; legs: THREE.Object3D[] }[] = [];
  private readonly fuses: { light: THREE.MeshBasicMaterial; arm: THREE.Object3D }[] = [];
  private readonly mirrors: { panel: THREE.Object3D; at: number }[] = [];
  private readonly beam: [THREE.Mesh, THREE.Mesh][] = [];
  private readonly cellMat = new THREE.MeshStandardMaterial({ color: '#4a3a20', emissive: '#ffcf3a', emissiveIntensity: 0.1, roughness: 0.3 });
  private readonly movers: THREE.Group[] = [];
  private readonly eye: EyeParts | null = null;
  private readonly eyeLight = new THREE.PointLight('#ffe0a0', 0, 70, 1.1);
  private readonly eyeHalo: THREE.Mesh;
  private readonly clouds: THREE.Mesh[] = [];
  private readonly lamps: { l: THREE.Light; full: number }[] = [];
  private eyeOpen = 0;
  private bright = 1;
  private readonly root = new THREE.Group();

  constructor(scene: THREE.Object3D, level: Level) {
    // (The world's own lights, to put out and turn up)
    scene.traverse((o) => { if (o instanceof THREE.HemisphereLight || o instanceof THREE.DirectionalLight) this.lamps.push({ l: o, full: o.intensity }); });
    const root = this.root, w = level.watch!;
    scene.add(root);
    const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
    const brass = std('#b08a3a', { metalness: 0.85, roughness: 0.35 }), dark = std('#2a2c40', { roughness: 0.5, metalness: 0.4 }), stone = std('#7c81a0'), wood = std('#6a4a36');
    const put = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
    for (let i = 0; i < CONES; i++) this.cones.push(new LightCone(scene));

    // The lamps: a drum with a hood and a bright glass, turned to where its light goes; and what it's on
    for (const s of w.lamps) {
      const head = new THREE.Group(), glass = new THREE.MeshBasicMaterial({ color: '#ffe6b0', fog: false });
      put(head, new THREE.CylinderGeometry(0.42, 0.5, 0.8, 18).rotateX(Math.PI / 2), brass, 0, 0, 0.25);
      put(head, new THREE.TorusGeometry(0.46, 0.06, 8, 24), dark, 0, 0, -0.15);
      put(head, new THREE.CircleGeometry(0.4, 24).rotateY(Math.PI), glass, 0, 0, -0.17);
      put(head, new THREE.SphereGeometry(0.4, 16, 10), brass, 0, 0, 0.62);
      root.add(head);
      this.heads.push({ head, glass });
      if (s.on === 'mast') {
        const foot = s.at.z < 25 ? s.at.y - 6 : -14;
        put(root, new THREE.CylinderGeometry(0.16, 0.34, s.at.y - 0.7 - foot, 10), dark, s.at.x, (s.at.y - 0.7 + foot) / 2, s.at.z);
        put(root, new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12), brass, s.at.x, s.at.y - 0.7, s.at.z);
      } else if (s.on === 'ceiling') put(root, new THREE.CylinderGeometry(0.05, 0.05, 8, 6), dark, s.at.x, s.at.y + 4.4, s.at.z);
      else if (s.on === 'column') put(root, new THREE.CylinderGeometry(1.55, 1.55, 0.7, 20), brass, s.at.x, s.at.y, s.at.z);
      else {
        const b = put(root, new THREE.SphereGeometry(1, 20, 14), stone, s.at.x, s.at.y + 2.3, s.at.z);
        b.scale.set(1.6, 1.3, 3.2);
        b.lookAt(0, s.at.y + 2.3, s.at.z);
        for (const k of [-1, 1]) put(root, new THREE.CylinderGeometry(0.04, 0.04, 1.4, 5), dark, s.at.x + k * 0.4, s.at.y + 0.9, s.at.z);
      }
    }
    // The watchers
    for (let i = 0; i < w.watchers.length; i++) {
      const g = new THREE.Group(), glass = new THREE.MeshBasicMaterial({ color: '#ffe6b0', fog: false }), back = new THREE.MeshBasicMaterial({ color: '#ff5a3a', fog: false }), legs: THREE.Object3D[] = [];
      put(g, new THREE.BoxGeometry(0.95, 1.05, 0.75), dark, 0, 1.35, 0.05);
      put(g, new THREE.ConeGeometry(0.75, 0.4, 4).rotateY(Math.PI / 4), brass, 0, 2.05, 0.05);
      put(g, new THREE.TorusGeometry(0.13, 0.035, 6, 14), brass, 0, 2.32, 0.05);
      put(g, new THREE.CylinderGeometry(0.3, 0.36, 0.3, 18, 1, true).rotateX(Math.PI / 2), brass, 0, WATCH.watcher.eye, -0.45);
      put(g, new THREE.CircleGeometry(0.29, 20).rotateY(Math.PI), glass, 0, WATCH.watcher.eye, -0.4);
      // Its shutter: slats and side plates, all across its front
      for (let k = 0; k < 4; k++) put(g, new THREE.BoxGeometry(1.15, 0.13, 0.08), brass, 0, 0.72 + k * 0.17, -0.4).rotation.x = 0.4;
      for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.08, 1.35, 0.5), brass, s * 0.58, 1.35, -0.2);
      // Its back: open, its works glowing
      put(g, new THREE.BoxGeometry(0.62, 0.7, 0.06), back, 0, 1.35, 0.45);
      for (let k = 0; k < 3; k++) put(g, new THREE.BoxGeometry(0.72, 0.05, 0.1), dark, 0, 1.12 + k * 0.23, 0.46);
      for (const s of [-1, 1]) {
        const l = new THREE.Group();
        l.position.set(s * 0.32, 0.9, 0.05);
        put(l, new THREE.BoxGeometry(0.14, 0.85, 0.16), brass, 0, -0.42, 0);
        put(l, new THREE.BoxGeometry(0.26, 0.12, 0.5), dark, 0, -0.84, -0.06);
        g.add(l);
        legs.push(l);
      }
      g.traverse((o) => { o.castShadow = true; });
      root.add(g);
      this.watchers.push({ root: g, glass, back, legs });
    }
    // The fuse: a big brass box on the wall, a lever, a light, its cables going up
    for (const f of w.fuses) {
      const g = new THREE.Group(), light = new THREE.MeshBasicMaterial({ color: '#ffcf3a', fog: false });
      g.position.set(f.x, f.y, f.z);
      g.rotation.y = Math.PI / 2; // (on an east wall, facing in)
      put(g, new THREE.BoxGeometry(1.1, 1.4, 0.34), brass);
      put(g, new THREE.BoxGeometry(0.8, 0.5, 0.1), light, 0, 0.3, -0.18);
      for (const x of [-0.3, 0, 0.3]) put(g, new THREE.CylinderGeometry(0.05, 0.05, 6, 6), dark, x, 3.6, 0.05);
      const arm = new THREE.Group();
      arm.position.set(0, -0.3, -0.2);
      put(arm, new THREE.BoxGeometry(0.12, 0.6, 0.12), dark, 0, 0.3, 0);
      put(arm, new THREE.SphereGeometry(0.13, 10, 8), light, 0, 0.62, 0);
      g.add(arm);
      root.add(g);
      this.fuses.push({ light, arm });
    }
    // The lens room: mirrors on their stands, the beam, its source and its cell
    const B = w.beam;
    if (B) {
      const glass = std('#dfe8ff', { metalness: 1, roughness: 0.04, emissive: '#8fa8ff', emissiveIntensity: 0.25, side: THREE.DoubleSide });
      B.mirrors.forEach((m) => {
        put(root, new THREE.CylinderGeometry(0.3, 0.5, 0.35, 16), brass, m.at.x, LEVELS.lens + 0.17, m.at.z);
        const p = new THREE.Group();
        p.position.set(m.at.x, m.at.y, m.at.z);
        put(p, new THREE.BoxGeometry(1.5, 1.9, 0.08), glass);
        for (const [x, y, a, b2] of [[0, 1, 1.7, 0.12], [0, -1, 1.7, 0.12], [-0.8, 0, 0.12, 2.1], [0.8, 0, 0.12, 2.1]]) put(p, new THREE.BoxGeometry(a, b2, 0.16), brass, x, y, 0);
        put(p, new THREE.SphereGeometry(0.13, 10, 8), brass, 0, 1.2, 0);
        root.add(p);
        this.mirrors.push({ panel: p, at: m.turn ? -1 : 1 });
      });
      for (let i = 0; i < 6; i++) { const s: [THREE.Mesh, THREE.Mesh] = [shaft('#ffb040', 0.5), shaft('#fff6d8', 0.95)]; root.add(...s); this.beam.push(s); }
      put(root, new THREE.CylinderGeometry(0.4, 0.55, 0.8, 18).rotateZ(-Math.PI / 2), brass, B.from.x - 0.05, B.from.y, B.from.z);
      put(root, new THREE.CylinderGeometry(0.62, 0.62, 0.3, 24).rotateZ(Math.PI / 2), brass, B.cell.x + 0.5, B.cell.y, B.cell.z);
      put(root, new THREE.CylinderGeometry(0.48, 0.48, 0.34, 24).rotateZ(Math.PI / 2), this.cellMat, B.cell.x + 0.48, B.cell.y, B.cell.z);
      // Its cable, over the floor and up to the door it opens
      for (const [a, b2] of [[{ x: 6.2, z: -7.6 }, { x: 15.7, z: -7.6 }]]) put(root, new THREE.BoxGeometry(b2.x - a.x, 0.06, 0.16), this.cellMat, (a.x + b2.x) / 2, LEVELS.lens + 0.03, a.z);
    }
    // The cradles
    for (const m of level.movers ?? []) {
      const g = new THREE.Group();
      m.boxes.forEach((b, i) => {
        const o = put(g, new THREE.BoxGeometry(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), i ? wood : brass, (b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
        o.castShadow = o.receiveShadow = true;
      });
      const b = m.boxes[0], hi = b.max.y + 14;
      for (const x of [b.min.x + 0.2, b.max.x - 0.2]) for (const z of [b.min.z + 0.2, b.max.z - 0.2]) put(g, new THREE.CylinderGeometry(0.03, 0.03, 14, 5), dark, x, hi - 7, z);
      root.add(g);
      this.movers.push(g);
    }
    // A lit edge along the front of every step up the shaft, and every ledge outside, to jump for
    const trim = new THREE.MeshBasicMaterial({ color: '#ffcf7a' });
    for (const k of level.blocks) {
      if (k.kind !== 'platform' || k.min.y < LEVELS.lens - 1) continue;
      const x = (k.min.x + k.max.x) / 2, z = (k.min.z + k.max.z) / 2, y = k.max.y - 0.1, wx = k.max.x - k.min.x, wz = k.max.z - k.min.z;
      for (const [px, pz, sx, sz] of [[x, k.min.z, wx, 0.06], [x, k.max.z, wx, 0.06], [k.min.x, z, 0.06, wz], [k.max.x, z, 0.06, wz]]) put(root, new THREE.BoxGeometry(sx, 0.07, sz), trim, px, y, pz);
    }
    // The great eye, and its glow
    this.eyeHalo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: haloTexture(), color: '#ffcf3a', transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    if (w.eye) {
      this.eye = buildEye(2.6);
      this.eye.root.position.set(EYE.x, EYE.y, EYE.z);
      this.eye.root.rotation.x = -Math.PI / 2; // (down the shaft)
      this.eyeLight.position.set(EYE.x, EYE.y - 3, EYE.z);
      this.eyeHalo.position.set(EYE.x, EYE.y - 2.8, EYE.z);
      root.add(this.eye.root, this.eyeLight, this.eyeHalo);
    }
    this.outside(put, brass, stone, dark);
  }

  /** The tower from outside, the lantern's cage, the night. */
  private outside(put: (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x?: number, y?: number, z?: number) => THREE.Mesh, brass: THREE.Material, stone: THREE.Material, dark: THREE.Material): void {
    const root = this.root, T = LEVELS.lantern, R = HALF + 1.5;
    // Down into the clouds; buttresses up its corners, bands round it
    put(root, new THREE.BoxGeometry(R * 2 + 3, 60, R * 2 + 3), stone, 0, -31.7, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      // (Clear of the ledges: slim, on the corners of the walls above and below them)
      put(root, new THREE.BoxGeometry(1.6, 22, 1.6), stone, x * (R + 0.3), 11, z * (R + 0.3));
      put(root, new THREE.BoxGeometry(1.6, T - 46, 1.6), stone, x * (R + 0.3), (T + 46) / 2 - 0.6, z * (R + 0.3));
    }
    for (const y of [8, 16, 22, 46, 54, 62, 70]) for (const s of [-1, 1]) {
      put(root, new THREE.BoxGeometry(R * 2 + 0.8, 0.5, 0.5), brass, 0, y, s * (R + 0.2));
      put(root, new THREE.BoxGeometry(0.5, 0.5, R * 2 + 0.8), brass, s * (R + 0.2), y, 0);
    }
    // Lit windows, up its faces
    const win = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#ffcf7a' }), 160), o = new THREE.Object3D();
    let n = 0;
    for (const y of [5, 12, 18.5, 49, 57.5, 65.5, 73.5]) for (let k = 0; k < 6; k++) for (const [x, z, sx, sz] of [[-12.5 + k * 5, R + 0.04, 0.8, 0.1], [-12.5 + k * 5, -R - 0.04, 0.8, 0.1], [R + 0.04, -12.5 + k * 5, 0.1, 0.8], [-R - 0.04, -12.5 + k * 5, 0.1, 0.8]]) {
      if (n >= 160 || (y < 8 && z > R && Math.abs(x) < 4) || (k * 7 + y * 3) % 5 < 1.2) continue;
      o.position.set(x, y, z);
      o.scale.set(sx, 2.2, sz);
      o.updateMatrix();
      win.setMatrixAt(n++, o.matrix);
    }
    win.count = n;
    root.add(win);
    // Under the causeway, arches
    for (let z = CAUSEWAY.z0 + 6; z < CAUSEWAY.z1; z += 13) put(root, new THREE.BoxGeometry(CAUSEWAY.half * 1.5, 40, 3), stone, 0, -21.6, z);
    // The lantern's cage: a post by each column's outer side, ribs in to a cap, a roof over it; a gallery ring
    const top = T + 13, ring = put(root, new THREE.TorusGeometry(15.5, 0.28, 8, 8).rotateX(Math.PI / 2), brass, 0, T + 8, 0);
    ring.rotation.y = Math.PI / 8;
    for (const [x, z] of COLUMNS) {
      const l = Math.hypot(x, z), q: Vec3 = { x: (x / l) * 15.5, y: T + 8, z: (z / l) * 15.5 };
      const rib = put(root, new THREE.CylinderGeometry(1, 1, 1, 8), brass);
      stretch(rib, q, { x: (x / l) * 2, y: top, z: (z / l) * 2 }, 0.16);
      const post = put(root, new THREE.CylinderGeometry(1, 1, 1, 8), brass);
      stretch(post, { ...q, x: (x / l) * 17.6, z: (z / l) * 17.6, y: T }, q, 0.16);
    }
    put(root, new THREE.CylinderGeometry(2.4, 2.8, 1, 16), brass, 0, top, 0);
    put(root, new THREE.ConeGeometry(2.4, 5, 16), dark, 0, top + 3, 0);
    put(root, new THREE.SphereGeometry(0.7, 14, 10), brass, 0, top + 5.8, 0);
    // The moon, the stars
    const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 32, 20), new THREE.MeshBasicMaterial({ color: '#f0f2ff', fog: false }));
    moon.position.set(-95, 135, -185);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshBasicMaterial({ map: haloTexture(), color: '#9fb0ff', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    halo.position.copy(moon.position);
    halo.lookAt(0, 60, 0);
    const pts = new Float32Array(900 * 3);
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 900; i++) {
      const a = rnd() * Math.PI * 2, e = Math.asin(rnd() * 0.96 + 0.03), r = 230;
      pts.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r + 20, Math.sin(a) * Math.cos(e) * r], i * 3);
    }
    const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3)), new THREE.PointsMaterial({ color: '#dfe6ff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
    root.add(moon, halo, stars);
    // The clouds it stands in: a few sheets, drifting past each other
    const tex = cloudTexture();
    [[-7, 0.95, '#5a64a0'], [-5.2, 0.6, '#8a94d0'], [-3.6, 0.35, '#b8c0f0']].forEach(([y, op, col], i) => {
      const t = tex.clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(5 + i, 5 + i);
      t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(520, 520).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, color: col as string, transparent: true, opacity: op as number, depthWrite: false, fog: false }));
      m.position.y = y as number;
      m.renderOrder = -1;
      root.add(m);
      this.clouds.push(m);
    });
    const deep = new THREE.Mesh(new THREE.PlaneGeometry(520, 520).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2c3468', fog: false }));
    deep.position.y = -9;
    root.add(deep);
  }

  sync(sim: Sim, time: number, dt: number, camera: THREE.Camera): void {
    const w = sim.watching!, b = sim.boss, p = sim.player.pos, fighting = !!b && b.mode !== 'dormant';
    // The night: how bright it is
    const want = !fighting ? 1 : b!.ray?.dark ? 0.13 : b!.ray?.act === 3 && b!.mode !== 'dead' ? 1.35 : b!.mode === 'phase' && b!.t > 0.8 ? 0.45 : 1;
    this.bright += (want - this.bright) * Math.min(1, dt * 5);
    for (const { l, full } of this.lamps) l.intensity = full * this.bright;
    // Every light near you, as far as it gets
    const all = fighting ? [] : lights(w, p).filter((l) => l.watcher || Math.abs(l.cone.lens.y - p.y) < 26)
      .sort((m, n) => Math.hypot(m.cone.lens.x - p.x, (m.cone.lens.y - p.y) * 2, m.cone.lens.z - p.z) - Math.hypot(n.cone.lens.x - p.x, (n.cone.lens.y - p.y) * 2, n.cone.lens.z - p.z)).slice(0, CONES);
    const tint = WARM.clone();
    this.cones.forEach((c, i) => {
      const l = all[i];
      if (!l) return c.hide();
      const mine = w.by && l.cone.lens.x === w.by.x && l.cone.lens.y === w.by.y && l.cone.lens.z === w.by.z;
      tint.copy(WARM);
      if (mine) tint.lerp(RED, Math.min(1, w.seen * 1.2));
      if (l.watcher && l.watcher.stare > 0) tint.lerp(RED, 0.45);
      c.set(l.cone, sim.solids, tint, w.wait > 0 ? 0.55 : 1);
    });
    w.lamps.forEach((l, i) => {
      const h = this.heads[i], c = l.cone, f = w.spec.lamps[i].fuse, out = f !== undefined && w.fuses[f] > 0;
      h.head.position.set(c.lens.x, c.lens.y, c.lens.z);
      h.head.lookAt(c.lens.x - c.axis.x, c.lens.y - c.axis.y, c.lens.z - c.axis.z);
      h.glass.color.set(out ? '#3a3020' : '#fff0c8');
    });
    w.watchers.forEach((k, i) => {
      const m = this.watchers[i];
      m.root.visible = k.alive;
      if (!k.alive) return;
      m.root.position.set(k.pos.x, k.pos.y + Math.abs(Math.sin(time * 5 + i)) * (k.pause > 0 || k.stare > 0 ? 0 : 0.05), k.pos.z);
      m.root.rotation.y = k.yaw;
      m.glass.color.set(k.flash > 0 ? '#ffffff' : k.stare > 0 ? '#ff6a4a' : '#fff0c8');
      m.back.color.set(k.flash > 0 ? '#ffffff' : '#ff5a3a').multiplyScalar(0.8 + 0.4 * Math.sin(time * 6 + i));
      const s = k.pause > 0 || k.stare > 0 ? 0 : Math.sin(time * 5 + i) * 0.45;
      m.legs[0].rotation.x = s;
      m.legs[1].rotation.x = -s;
    });
    w.fuses.forEach((t, i) => {
      const f = this.fuses[i];
      f.light.color.set(t > 0 ? (t < 3 && Math.floor(t * 6) % 2 ? '#ffcf3a' : '#ff3a1a') : '#ffcf3a');
      f.arm.rotation.x += ((t > 0 ? -2.2 : 0) - f.arm.rotation.x) * 0.2;
    });
    if (w.beam) {
      w.beam.turns.forEach((t, i) => { const m = this.mirrors[i]; m.at += ((t ? -1 : 1) - m.at) * Math.min(1, dt * 9); m.panel.rotation.y = (m.at * Math.PI) / 4; });
      this.beam.forEach(([glow, core], i) => {
        const s = w.beam!.segs[i];
        if (!s || Math.abs(p.y - LEVELS.lens) > 14) { glow.visible = core.visible = false; return; }
        stretch(glow, s.a, s.b, WATCH.beam.radius * (1 + Math.sin(time * 30 + i) * 0.08));
        stretch(core, s.a, s.b, 0.07);
      });
      this.cellMat.emissiveIntensity += ((w.beam.open ? 2.4 : 0.08) - this.cellMat.emissiveIntensity) * 0.08;
    }
    sim.movers.forEach((m, i) => { const by = m.spec.by; this.movers[i].position.set(by.x * m.at, by.y * m.at, by.z * m.at); });
    // The great eye
    if (this.eye && w.eye) {
      const e = w.eye, open = e.state === 'open' ? 1 : e.state === 'warn' ? 0.12 + 0.1 * (e.ticks % 2) : 0;
      this.eyeOpen += (open - this.eyeOpen) * Math.min(1, dt * 14);
      moveEye(this.eye, this.eyeOpen, 1, 0.3 + this.eyeOpen * 0.7, time * (0.4 + this.eyeOpen * 3));
      this.eye.root.visible = !fighting;
      const beat = e.state === 'warn' ? 0.5 + 0.5 * Math.cos(((e.t % (WATCH.eye.warn / 3)) / (WATCH.eye.warn / 3)) * Math.PI) : 0;
      this.eye.iris.emissiveIntensity = 0.6 + beat * 2 + this.eyeOpen * 4;
      const near = p.y > LEVELS.shaft - 1 && !fighting;
      this.eyeLight.intensity = near ? this.eyeOpen * 380 + beat * 60 : 0;
      this.eyeLight.color.set(e.state === 'open' && w.lit ? '#ff6a4a' : '#ffe0a0');
      this.eyeHalo.visible = near;
      this.eyeHalo.quaternion.copy(camera.quaternion);
      this.eyeHalo.scale.setScalar(8 + this.eyeOpen * 22 + beat * 6);
      (this.eyeHalo.material as THREE.MeshBasicMaterial).opacity = 0.25 + this.eyeOpen * 0.4 + beat * 0.3;
    }
    this.clouds.forEach((c, i) => { const t = (c.material as THREE.MeshBasicMaterial).map!; t.offset.set(time * 0.0016 * (i + 1), time * 0.0011 * (i % 2 ? -1 : 1)); });
  }
}

/** Clouds from above: soft blots, tiling. */
function cloudTexture(): THREE.CanvasTexture {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 190; i++) {
    const x = rnd() * S, y = rnd() * S, r = 18 + rnd() * 70, a = 0.1 + rnd() * 0.16;
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      if (x + dx < -r || x + dx > S + r || y + dy < -r || y + dy > S + r) continue;
      const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      q.addColorStop(0, `rgba(255,255,255,${a})`);
      q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q;
      g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  return new THREE.CanvasTexture(c);
}
