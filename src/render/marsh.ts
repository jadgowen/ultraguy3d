// FOG's marsh, dressed (Mission 5): what's drawn, and what isn't yet. The boards that are only there by lamplight: in
// the dark, a few faint lines where one would be; in the light, planks, drawing in with a flash. The lanterns on their
// posts (a spark you can see through the fog, till you shoot one; then a flame, and its light on the water), braziers,
// embers, FOG's lures; the ferry; the bell. Round it all, black water and dead trees. And over the top of the fog, from
// the bell tower: the evening, a sea of cloud, the tops of the trees standing out of it, and what's moving about in it.
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import { FOG } from '../game/fog';
import { GLOW, type GlowState, emberReach } from '../game/glow';
import type { Block, Level } from '../game/level';
import type { Sim } from '../game/sim';
import { BELL, FERRY, FOG_TOP, GROVE, TOWER, WATER_Y } from '../levels/mission5';
import { glowTexture, puffTexture } from './fog';
import { beat, throb } from './calm';

const LIGHTS = 5;
interface Rig { at: THREE.Vector3; body: THREE.Group; glass: THREE.MeshBasicMaterial; flame: THREE.Sprite; halo: THREE.Sprite; spark: THREE.Sprite; pool: THREE.Mesh; k: number; r: number; phase: number }
interface Board { block: Block; mesh: THREE.Object3D; lines: THREE.LineSegments; mat: THREE.LineBasicMaterial; at: THREE.Vector3; k: number; flash: number }

export class Marsh {
  private readonly rigs: Rig[] = [];
  private readonly grove: Rig[] = [];
  private readonly lights: THREE.PointLight[] = [];
  private readonly boards: Board[] = [];
  private readonly lures: { g: THREE.Group; orb: THREE.Sprite; line: THREE.Mesh; at: Vec3 }[] = [];
  private readonly embers: { g: THREE.Group; halo: THREE.Sprite }[] = [];
  private readonly mine: THREE.Sprite;
  private readonly raft = new THREE.Group();
  private readonly bell = new THREE.Group();
  private readonly banks: { s: THREE.Sprite; m: THREE.SpriteMaterial; x: number; y: number; z: number; size: number; v: number }[] = [];
  private readonly clouds: THREE.Mesh[] = [];
  private readonly beast = new THREE.Group();
  private readonly beastMats: THREE.SpriteMaterial[] = [];
  private readonly beastPip: THREE.Sprite;
  private readonly tops: THREE.Object3D;
  private readonly lamps: { l: THREE.Light; full: number }[] = [];
  /** FOG's gone: the light coming in (0..1). */
  private dawn = 0;
  /** How far over the top of the fog you are (0..1). */
  above = 0;

  constructor(root: THREE.Object3D, level: Level) {
    root.traverse((o) => { if (o instanceof THREE.HemisphereLight || o instanceof THREE.DirectionalLight) this.lamps.push({ l: o, full: o.intensity }); });
    const iron = new THREE.MeshStandardMaterial({ color: '#2c2c2a', roughness: 0.6, metalness: 0.5 }), wood = new THREE.MeshStandardMaterial({ color: '#4a3a2a', roughness: 1 });
    const flameTex = glowTexture([[0, 'rgba(255,255,230,1)'], [0.3, 'rgba(255,170,60,0.8)'], [1, 'rgba(255,120,30,0)']]);
    const haloTex = glowTexture([[0, 'rgba(255,215,150,0.7)'], [0.3, 'rgba(255,160,70,0.28)'], [1, 'rgba(255,120,40,0)']]);
    const put = (p: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
    const sprite = (map: THREE.Texture, fog = false) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog, blending: THREE.AdditiveBlending })); root.add(s); return s; };
    const rig = (at: Vec3, kind: 'post' | 'brazier' | 'chain', foot: number, i: number): Rig => {
      const body = new THREE.Group(), glass = new THREE.MeshBasicMaterial({ color: '#3a3a30', transparent: true, opacity: 0.7 });
      body.position.set(at.x, at.y, at.z);
      if (kind === 'brazier') {
        put(body, new THREE.CylinderGeometry(0.5, 0.28, 0.42, 8), iron, 0, -0.35);
        put(body, new THREE.TorusGeometry(0.5, 0.05, 5, 16).rotateX(Math.PI / 2), iron, 0, -0.14);
        for (let k = 0; k < 3; k++) { const l = put(body, new THREE.CylinderGeometry(0.05, 0.05, at.y - foot, 5), iron, Math.sin(k * 2.09) * 0.3, (foot - at.y) / 2 - 0.3, Math.cos(k * 2.09) * 0.3); l.rotation.set(Math.cos(k * 2.09) * -0.14, 0, Math.sin(k * 2.09) * 0.14); }
        put(body, new THREE.CylinderGeometry(0.42, 0.3, 0.1, 8), glass, 0, -0.15);
      } else {
        for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(body, new THREE.BoxGeometry(0.06, 0.72, 0.06), iron, x * 0.24, 0, z * 0.24);
        put(body, new THREE.BoxGeometry(0.42, 0.6, 0.42), glass);
        put(body, new THREE.ConeGeometry(0.42, 0.3, 4).rotateY(Math.PI / 4), iron, 0, 0.5);
        put(body, new THREE.BoxGeometry(0.56, 0.07, 0.56), iron, 0, -0.36);
        if (kind === 'chain') put(body, new THREE.CylinderGeometry(0.03, 0.03, 30, 5), iron, 0, 15.6);
        else {
          const h = at.y + 1.3 - foot;
          const p = put(body, new THREE.CylinderGeometry(0.12, 0.2, h, 6), wood, 0.5, 1.3 - h / 2, 0.3);
          p.rotation.z = -0.05;
          put(body, new THREE.BoxGeometry(0.75, 0.11, 0.11), wood, 0.2, 1.1, 0.12).rotation.y = 0.5;
          put(body, new THREE.CylinderGeometry(0.02, 0.02, 0.5, 4), iron, 0, 0.85);
        }
      }
      root.add(body);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
      pool.position.set(at.x, (kind === 'chain' ? foot : WATER_Y) + 0.05, at.z);
      root.add(pool);
      return { at: new THREE.Vector3(at.x, at.y, at.z), body, glass, flame: sprite(flameTex, true), halo: sprite(haloTex), spark: sprite(flameTex), pool, k: 0, r: 0, phase: i * 1.7 };
    };
    const G = level.glow!;
    G.lamps.forEach((l, i) => {
      const inside = Math.abs(l.at.x - TOWER.x) < 1 && Math.abs(l.at.z - TOWER.z) < 1;
      this.rigs.push(rig(l.at, inside ? 'chain' : l.keeps && l.at.y < 2 ? 'brazier' : 'post', inside ? 0 : l.on !== undefined ? 0 : l.at.y < 2 ? l.at.y - 1.7 : WATER_Y - 2, i));
    });
    (level.boss?.lanterns ?? []).forEach((at, i) => this.grove.push(rig(at, 'post', 0, i + 40)));
    // (A few lights, always there, moved to whichever lanterns are nearest)
    for (let i = 0; i < LIGHTS; i++) { const l = new THREE.PointLight('#ffb060', 0, 20, 1.2); root.add(l); this.lights.push(l); }

    // What's only there by lamplight
    root.traverse((o) => {
      const b = o.userData.block as Block | undefined;
      if (!b?.drawn) return;
      const size = new THREE.Vector3(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), mat = new THREE.LineBasicMaterial({ color: '#cfe8dc', transparent: true, depthWrite: false });
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z)), mat);
      lines.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
      this.boards.push({ block: b, mesh: o, lines, mat, at: lines.position, k: 0, flash: 0 });
    });
    for (const b of this.boards) root.add(b.lines);

    // FOG's own lights: paler, on a long thread down out of the mist
    const lureTex = glowTexture([[0, 'rgba(245,255,250,1)'], [0.25, 'rgba(150,255,215,0.7)'], [1, 'rgba(60,200,170,0)']]);
    for (const at of G.lures) {
      const g = new THREE.Group(), orb = sprite(lureTex);
      const line = put(g, new THREE.CylinderGeometry(0.015, 0.03, 9, 4), new THREE.MeshBasicMaterial({ color: '#c8e0d8', transparent: true, opacity: 0.5 }), 0, 4.6);
      put(g, new THREE.IcosahedronGeometry(0.2, 1), new THREE.MeshBasicMaterial({ color: '#d8fff0' }));
      root.add(g);
      this.lures.push({ g, orb, line, at });
    }
    for (const at of G.embers) {
      const g = new THREE.Group(), halo = sprite(haloTex);
      put(g, new THREE.IcosahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: '#fff0c0' }));
      for (let k = 0; k < 5; k++) put(g, new THREE.TetrahedronGeometry(0.07), new THREE.MeshBasicMaterial({ color: '#ffa040' }), Math.sin(k * 1.26) * 0.42, (k % 2) * 0.2 - 0.1, Math.cos(k * 1.26) * 0.42);
      g.position.set(at.x, at.y, at.z);
      root.add(g);
      this.embers.push({ g, halo });
    }
    this.mine = sprite(haloTex);

    // The ferry: logs lashed together, its lamp's post
    const log = new THREE.MeshStandardMaterial({ color: '#6a543a', roughness: 1 }), rope = new THREE.MeshStandardMaterial({ color: '#b09a6a', roughness: 1 });
    for (let i = 0; i < 9; i++) put(this.raft, new THREE.CylinderGeometry(0.29, 0.29, 5.5, 8).rotateX(Math.PI / 2), log, -2.32 + i * 0.58, -0.3, 0);
    for (const z of [-2, 0, 2]) put(this.raft, new THREE.BoxGeometry(5.3, 0.07, 0.22), rope, 0, 0.0, z);
    this.raft.position.set(6, 0, (FERRY.z0 + FERRY.z1) / 2);
    root.add(this.raft);

    // The bell
    const bronze = new THREE.MeshStandardMaterial({ color: '#b07a3a', metalness: 0.85, roughness: 0.35 });
    put(this.bell, new THREE.LatheGeometry([[0, 0], [0.3, -0.02], [0.55, -0.25], [0.66, -0.8], [0.8, -1.35], [1.12, -1.75], [1.16, -1.9], [1.02, -1.9], [0.9, -1.7]].map(([x, y]) => new THREE.Vector2(x, y)), 28), bronze).material.side = THREE.DoubleSide;
    put(this.bell, new THREE.SphereGeometry(0.22, 12, 8), iron, 0, -1.85);
    put(this.bell, new THREE.CylinderGeometry(0.04, 0.04, 1.8, 6), iron, 0, -0.95);
    this.bell.position.set(BELL.x, BELL.y + 1.6, BELL.z);
    root.add(this.bell);

    // Black water, and dead trees standing in it
    const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#0c1a1c', roughness: 0.18, metalness: 0.4 }));
    water.position.set(0, WATER_Y, -200);
    root.add(water);
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const clear = (x: number, z: number, d: number) => !level.blocks.some((b) => x > b.min.x - d && x < b.max.x + d && z > b.min.z - d && z < b.max.z + d) && !(Math.hypot(x - GROVE.x, z - GROVE.z) < 60 && z < GROVE.z);
    const bark = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }), o = new THREE.Object3D();
    const trunk = new THREE.CylinderGeometry(0.28, 0.6, 1, 6).translate(0, 0.5, 0), limb = new THREE.CylinderGeometry(0.05, 0.17, 1, 4).translate(0, 0.5, 0), T: THREE.Matrix4[] = [], L: THREE.Matrix4[] = [];
    const tree = (x: number, y: number, z: number, h: number, r: number) => {
      o.position.set(x, y, z);
      o.rotation.set((rand() - 0.5) * 0.3, rand() * 6, (rand() - 0.5) * 0.3);
      o.scale.set(r, h, r);
      o.updateMatrix();
      const m = o.matrix.clone();
      T.push(m);
      for (let k = 0; k < 5; k++) {
        o.position.set(0, 0.45 + rand() * 0.52, 0).applyMatrix4(m);
        o.rotation.set(0, rand() * 6.3, 0, 'YXZ');
        o.rotateX(0.5 + rand() * 0.8);
        o.scale.set(r, 1.6 + rand() * 3.4, r);
        o.updateMatrix();
        L.push(o.matrix.clone());
      }
    };
    for (let i = 0; i < 520 && T.length < 210; i++) { const x = -48 + rand() * 100, z = 24 - rand() * 460; if (clear(x, z, 2.6)) tree(x, WATER_Y - 1, z, 8 + rand() * 9, 0.7 + rand() * 0.8); }
    // (And limbs on the ones that are the stage's own)
    for (const b of level.blocks) if (b.look === 'bark' && b.max.y > 4 && b.max.y < 14 && b.max.x - b.min.x < 4 && !b.drawn) tree((b.min.x + b.max.x) / 2, b.max.y - 3, (b.min.z + b.max.z) / 2, 6, 0.8);
    const inst = (g: THREE.BufferGeometry, list: THREE.Matrix4[], colour: string) => { const m = new THREE.InstancedMesh(g, bark, list.length), c = new THREE.Color(); list.forEach((q, i) => { m.setMatrixAt(i, q); m.setColorAt(i, c.set(colour).offsetHSL(0, 0, (rand() - 0.5) * 0.06)); }); m.castShadow = true; m.frustumCulled = false; root.add(m); return m; };
    inst(trunk, T, '#3e4038');
    inst(limb, L, '#34362e');
    // Over the top: the crowns of the big ones, a long way off, standing out of the cloud
    T.length = L.length = 0;
    for (let i = 0; i < 70; i++) { const a = rand() * 6.28, d = 45 + rand() * 190; tree(TOWER.x + Math.sin(a) * d, WATER_Y - 1, TOWER.z + Math.cos(a) * d, 24 + rand() * 12, 1.2 + rand() * 1.8); }
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28; tree(GROVE.x + Math.sin(a) * 30, WATER_Y - 1, GROVE.z + Math.cos(a) * 30, 24 + rand() * 9, 2.6); }
    const far = new THREE.Group();
    far.add(inst(trunk, T, '#2a2230'), inst(limb, L, '#2a2230'));
    root.add(far);
    this.tops = far;

    // Mist, low over the water round you; and the cloud, seen from over it
    const puff = puffTexture();
    for (let i = 0; i < 34; i++) { const m = new THREE.SpriteMaterial({ map: puff, color: '#8aa09c', transparent: true, depthWrite: false, opacity: 0 }), s = new THREE.Sprite(m); root.add(s); this.banks.push({ s, m, x: rand() * 60, y: -0.8 + rand() * 2.6, z: rand() * 60, size: 5 + rand() * 6, v: 0.2 + rand() * 0.5 }); }
    const cloud = cloudTexture();
    for (let i = 0; i < 4; i++) {
      const map = cloud.clone();
      map.repeat.setScalar(14 - i * 2);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, color: ['#5a5470', '#a8868e', '#e0a890', '#ffd8b8'][i], fog: false }));
      m.position.set(TOWER.x, FOG_TOP - 3.6 + i * 1.05, TOWER.z);
      m.renderOrder = i * 2;
      root.add(m);
      this.clouds.push(m);
    }
    // What's down there: a long dark back, two pale lights, one red
    for (let i = 0; i < 16; i++) {
      const m = new THREE.SpriteMaterial({ map: puff, color: '#1a2430', transparent: true, depthWrite: false, fog: false }), s = new THREE.Sprite(m), k = i / 15;
      s.position.set(Math.sin(i * 1.9) * 2, 0, k * 34);
      s.scale.set(15 * Math.sin(Math.PI * (0.25 + k * 0.7)) + 3, 7, 1);
      s.renderOrder = 8;
      this.beast.add(s);
      this.beastMats.push(m);
    }
    for (const x of [-2, 2]) { const m = new THREE.SpriteMaterial({ map: lureTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), s = new THREE.Sprite(m); s.position.set(x, 1.4, -3); s.scale.set(3.2, 1.7, 1); s.renderOrder = 9; this.beast.add(s); this.beastMats.push(m); }
    this.beastPip = sprite(glowTexture([[0, 'rgba(255,220,210,1)'], [0.25, 'rgba(255,60,45,0.9)'], [1, 'rgba(220,30,20,0)']]));
    this.beastPip.renderOrder = 9;
    this.beast.visible = false;
    root.add(this.beast);
  }

  private lamp(r: Rig, at: THREE.Vector3, radius: number, lit: boolean, low: number, time: number, dt: number, eye: THREE.Vector3, dim: number): void {
    r.at.copy(at);
    r.r = radius;
    r.k += ((lit ? 1 : 0) - r.k) * Math.min(1, dt * 7);
    const flick = 0.92 + Math.sin(time * 23 + r.phase) * 0.04 + Math.sin(time * 37 + r.phase * 3) * 0.04 - (low < 1 ? (1 - low) * (0.35 + Math.sin(time * 55 + r.phase) * 0.3) : 0), k = r.k * Math.max(0.1, flick), d = at.distanceTo(eye);
    r.flame.visible = r.halo.visible = r.pool.visible = r.k > 0.02 && d < 90;
    r.flame.position.set(at.x, at.y + 0.06, at.z);
    r.flame.scale.set(0.75 * k, 1.05 * k, 1);
    r.halo.position.copy(r.flame.position);
    r.halo.scale.setScalar((4.5 + radius * 0.35) * k);
    (r.halo.material as THREE.SpriteMaterial).opacity = 0.75 * k * dim * Math.min(1, Math.max(0.12, 1.25 - d / 48));
    r.pool.scale.setScalar(Math.max(0.1, radius * 0.95));
    r.pool.position.x = at.x;
    r.pool.position.z = at.z;
    (r.pool.material as THREE.MeshBasicMaterial).opacity = 0.5 * k * dim;
    // Out: a spark in it, still, that you can see through the fog
    r.spark.visible = r.k < 0.5 && d < 46;
    r.spark.position.copy(at);
    r.spark.scale.setScalar(0.35 + d * 0.012 + Math.sin(time * 3 + r.phase) * 0.06);
    (r.spark.material as THREE.SpriteMaterial).opacity = Math.min(0.9, 1.5 - d / 32) * dim;
    r.glass.color.set(r.k > 0.5 ? '#ffd890' : '#4a3a28');
  }

  sync(sim: Sim, time: number, dt: number, camera: THREE.Camera): void {
    const g: GlowState = sim.glow!, eye = camera.position, b = sim.boss, f = b?.fog ?? null, fight = !!b && b.mode !== 'dormant';
    this.above += (Math.max(0, Math.min(1, (eye.y - FOG_TOP + 1.5) / 3)) - this.above) * Math.min(1, dt * 5);
    const at = new THREE.Vector3();
    g.lamps.forEach((l, i) => {
      const r = this.rigs[i];
      at.set(l.at.x, l.at.y, l.at.z);
      if (l.spec.on !== undefined) r.body.position.copy(at);
      this.lamp(r, at, l.r, l.lit, l.left === Infinity ? 1 : Math.min(1, l.left / GLOW.fade), time, dt, eye, 1 - this.above);
    });
    this.grove.forEach((r, i) => { const l = f?.lanterns[i]; at.set(r.body.position.x, r.body.position.y, r.body.position.z); this.lamp(r, at, l?.lit ? FOG.lantern.light : 0, !!l?.lit, l && l.snuff > 0 ? 0.15 : l ? Math.min(1, l.left / 3) : 1, time, dt, eye, 1 - (f?.white ?? 0) * 0.95); });
    // The lights go to whatever's lit nearest you (the first's your ember)
    const lit = [...this.rigs, ...this.grove].filter((r) => r.k > 0.05).sort((p, q) => p.at.distanceToSquared(eye) - q.at.distanceToSquared(eye)), p = sim.player.pos;
    this.lights.forEach((l, i) => {
      if (i === 0 && g.carry > 0) { l.position.set(p.x, p.y + 1.9, p.z); l.distance = emberReach(g) * 1.9; l.intensity = 26 * Math.min(1, g.carry / 2.5) * (0.92 + throb(time, 19) * 0.08); return; }
      const r = lit[g.carry > 0 ? i - 1 : i];
      if (!r) { l.intensity = 0; return; }
      l.position.set(r.at.x, r.at.y + 0.3, r.at.z);
      l.distance = Math.max(4, r.r * 1.75);
      l.intensity = 34 * r.k * (0.93 + Math.sin(time * 21 + r.phase) * 0.07);
    });
    // The boards
    for (const k of this.boards) {
      const on = sim.drawnNow.has(k.block), d = k.at.distanceTo(eye);
      if (on && k.k < 0.02) k.flash = 1;
      k.k += ((on ? 1 : 0) - k.k) * Math.min(1, dt * (on ? 9 : 14));
      k.flash = Math.max(0, k.flash - dt * 1.6);
      k.mesh.visible = k.k > 0.03;
      k.mesh.scale.setScalar(on ? 0.35 + 0.65 * k.k : Math.max(0.05, k.k));
      k.lines.visible = d < 26;
      k.mat.opacity = on ? k.flash * 0.95 : 0.2 * Math.max(0, 1 - d / 24);
      k.mat.color.set(on ? '#ffc070' : '#cfe8dc');
    }
    // It's gone: morning
    this.dawn += ((b && (b.mode === 'dying' || b.mode === 'dead') ? 1 : 0) - this.dawn) * Math.min(1, dt * 0.7);
    for (const l of this.lamps) l.l.intensity = l.full * (1 + this.dawn * 1.9);
    this.lures.forEach((l, i) => {
      const there = g.lures[i].back <= 0 && !fight, near = Math.min(1, g.lures[i].near / GLOW.lure.time), y = l.at.y + Math.sin(time * 1.3 + i) * 0.25;
      l.g.visible = l.orb.visible = there;
      l.g.position.set(l.at.x + Math.sin(time * 0.7 + i) * 0.3, y, l.at.z);
      l.orb.position.copy(l.g.position);
      l.orb.scale.setScalar(2.6 + near * 3 + Math.sin(time * 4 + i) * 0.2);
    });
    this.embers.forEach((e, i) => {
      const there = g.embers[i] <= 0;
      e.g.visible = e.halo.visible = there;
      e.g.rotation.y = time * 1.4;
      e.g.position.y = g.spec.embers[i].y + Math.sin(time * 2 + i) * 0.12;
      e.halo.position.copy(e.g.position);
      e.halo.scale.setScalar(3.4 + Math.sin(time * 9) * 0.25);
    });
    this.mine.visible = g.carry > 0;
    if (g.carry > 0) {
      const a = time * 1.8;
      this.mine.position.set(p.x + Math.sin(a) * 0.9, p.y + 1.9 + Math.sin(time * 3) * 0.15, p.z + Math.cos(a) * 0.9);
      this.mine.scale.setScalar(0.9 + 0.5 * Math.min(1, g.carry / 3));
      (this.mine.material as THREE.SpriteMaterial).opacity = g.carry < 3 && beat(time, 10) % 2 ? 0.35 : 0.85;
    }
    const m = sim.movers[0];
    if (m) this.raft.position.set((m.boxes[0].min.x + m.boxes[0].max.x) / 2, Math.sin(time * 1.2) * 0.03, (m.boxes[0].min.z + m.boxes[0].max.z) / 2);
    this.raft.rotation.z = Math.sin(time * 0.9) * 0.008;
    // The bell, swinging down after it's rung
    this.bell.rotation.x = g.rung >= 0 ? Math.sin(g.rung * 3.4) * 0.6 * Math.exp(-g.rung * 0.32) : Math.sin(time * 0.6) * 0.02;
    // Mist round you
    const thick = (1 - this.above) * (f?.act === 2 && fight ? 0.15 : 1) * (1 - this.dawn * 0.8);
    this.banks.forEach((k, i) => {
      const wrap = (q: number, c: number) => c - 30 + ((((q - c + 30) % 60) + 60) % 60);
      const x = wrap(k.x + time * k.v, eye.x), z = wrap(k.z + Math.sin(time * 0.1 + i) * 4, eye.z), near = Math.hypot(x - eye.x, z - eye.z);
      k.s.position.set(x, k.y, z);
      k.s.scale.set(k.size * 1.8, k.size * 0.6, 1);
      k.m.opacity = 0.26 * thick * Math.min(1, Math.max(0, (near - 4) / 6)) * Math.min(1, Math.max(0, (30 - near) / 8));
    });
    // Over the top
    const up = this.above;
    this.tops.visible = up > 0.02 || (f?.act === 2 && fight);
    this.clouds.forEach((c, i) => {
      c.visible = up > 0.02;
      const mat = c.material as THREE.MeshBasicMaterial;
      mat.opacity = up * [1, 0.9, 0.75, 0.5][i];
      mat.map!.offset.set(time * 0.0016 * (i + 1), time * 0.0011 * (3 - i));
    });
    const t = g.rung;
    this.beast.visible = this.beastPip.visible = up > 0.05;
    if (this.beast.visible) {
      // Going round, far out, before you ring it; after, it turns and comes to look
      const come = t < 0 ? 0 : Math.min(1, t / 4.5), e = come * come * (3 - 2 * come), a = time * 0.09;
      const x = TOWER.x + Math.sin(a) * 62 * (1 - e) + 0 * e, z = TOWER.z + Math.cos(a) * 62 * (1 - e) - 27 * e, y = FOG_TOP - 1.7 + e * 6.5;
      this.beast.position.set(x, y, z);
      this.beast.rotation.y = Math.atan2(-Math.cos(a), Math.sin(a)) * (1 - e) + Math.PI * e;
      const dive = t > 9 ? Math.max(0, 1 - (t - 9) / 2) : 1;
      this.beastMats.forEach((q, i) => { q.opacity = up * dive * (i < 16 ? 0.7 : e * 0.95); });
      this.beastPip.position.set(x, y + 0.9, z + 6);
      this.beastPip.scale.setScalar(5 * (Math.sin(time * 5.2) > 0.2 ? 1 : 0.35));
      (this.beastPip.material as THREE.SpriteMaterial).opacity = up * dive * 0.9;
    }
  }
}

/** Heaped cloud, seen from over it: soft lumps, clear between. It tiles. */
function cloudTexture(): THREE.CanvasTexture {
  const n = 256, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  let s = 3;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 90; i++) {
    const x = rand() * n, y = rand() * n, r = 16 + rand() * 34, a = 0.12 + rand() * 0.3;
    for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) {
      const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      q.addColorStop(0, `rgba(255,255,255,${a})`);
      q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q;
      g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
