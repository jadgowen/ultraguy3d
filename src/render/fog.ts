// FOG, drawn: a hooded wraith of mist, made of soft drifting puffs: a cowl with a hollow dark face and two pale eyes,
// broad shoulders, two long arms, and in its chest a cage of pale ribs with Pip curled up in it, its red light blinking
// out through the fog with each beep.
//  - out in the dark it's hardly there: its eyes, a paleness. In a lantern's light it's all there, and solid.
//  - act 2, it's the whole of the mist, stood up over the grove: the same shape, forty feet of it, its hands as big as
//    you are; an arm laid across the ground; its breath.
//  - act 3, your size again, grey on the white, Pip's light steady in it; and three shapes with no light in them.
//  - and on the run through the marsh, coming up behind you.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { FOG, fogCentre, handSolid } from '../game/fog';
import { type PipRig, animatePip, pip } from './characters';

const MIST = new THREE.Color('#dfe8e2'), SHADOW = new THREE.Color('#141c1e'), GREY = new THREE.Color('#6f7f80'), AMBER = new THREE.Color('#ffb860');

/** A soft round glow: its colours from the middle out. */
export function glowTexture(stops: [number, string][]): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!, grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [k, s] of stops) grad.addColorStop(k, s);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
/** A puff of mist: a soft blob, lumpy at the edge. */
export function puffTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const blob = (x: number, y: number, r: number, a: number) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(255,255,255,${a})`);
    grad.addColorStop(0.5, `rgba(255,255,255,${a * 0.45})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  };
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, r = 18 + (i % 3) * 7; blob(64 + Math.cos(a) * r * 0.9, 64 + Math.sin(a) * r * 0.9, 34, 0.3); }
  blob(64, 64, 60, 0.9);
  return new THREE.CanvasTexture(c);
}

interface Puff { s: THREE.Sprite; m: THREE.SpriteMaterial; base: THREE.Vector3; size: number; phase: number; dark: number; arm: { side: number; k: number } | null }
interface Look { shown: number; /** All there. */ solid: number; reach: number; grey: number; flash: boolean; time: number; /** For something this big: how fast it drifts. */ slow?: number }

/** The hooded shape, at any size. */
class Wraith {
  readonly root = new THREE.Group();
  private readonly puffs: Puff[] = [];
  private readonly eyes: THREE.Sprite[] = [];
  readonly eyeMat: THREE.SpriteMaterial;

  constructor(tex: THREE.Texture, eye: THREE.Texture, readonly scale: number, more = 0) {
    const add = (x: number, y: number, z: number, size: number, dark: number, arm: Puff['arm'] = null) => {
      const m = new THREE.SpriteMaterial({ map: tex, color: MIST.clone(), transparent: true, depthWrite: false, opacity: 0.6 }), s = new THREE.Sprite(m), i = this.puffs.length;
      this.root.add(s);
      this.puffs.push({ s, m, base: new THREE.Vector3(x, y, z), size, phase: i * 1.37, dark, arm });
    };
    // The body: up out of the ground, widening to the shoulders
    const n = 11 + more;
    for (let i = 0; i < n; i++) {
      const k = i / n, w = 0.4 + Math.min(1, k * 1.3) * 0.55, a = i * 2.4;
      add(Math.sin(a) * w * 0.65, 0.15 + k * 2.4, Math.cos(a) * w * 0.4 + 0.1, 1.15 + w * 0.8, k > 0.5 && k < 0.85 ? 0.3 : 0);
    }
    for (const s of [-1, 1]) for (const k of [0.6, 1.05]) add(s * k, 2.5, 0.1, 1.35, 0.08);
    // The cowl, round its head and hanging forward; its face, a hollow; its chest, darker
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; add(Math.sin(a) * 0.56, 3.05 + Math.cos(a) * 0.24, Math.cos(a) * 0.45 + 0.15, 1.0, 0.12); }
    add(0, 3.6, -0.05, 1.2, 0.05);
    add(0, 3.42, -0.42, 0.9, 0.05);
    add(0, 3.0, -0.46, 0.92, 1);
    add(0, 2.95, -0.5, 0.7, 1);
    add(0, FOG.centreY + 0.1, -0.25, 1.15, 0.75);
    for (const side of [0, 1]) for (let j = 0; j < 7; j++) add(0, 0, 0, 0.95 - j * 0.08, 0.05, { side, k: j / 6 });
    this.eyeMat = new THREE.SpriteMaterial({ map: eye, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    for (const s of [-1, 1]) {
      const e = new THREE.Sprite(this.eyeMat);
      e.scale.set(0.42, 0.2, 1);
      e.position.set(s * 0.22, 3.05, -0.8);
      this.root.add(e);
      this.eyes.push(e);
    }
    this.root.scale.setScalar(scale);
    this.root.visible = false;
  }
  /** Hide its arms (the giant's go to its hands). */
  armless(): this { for (const p of this.puffs) if (p.arm) p.s.visible = false; return this; }
  set(o: Look, eyes = 1): void {
    this.root.visible = o.shown > 0.01;
    if (!this.root.visible) return;
    const t = o.time * (o.slow ?? 1);
    for (const p of this.puffs) {
      if (!p.s.visible) continue;
      const s = t * (0.5 + (p.phase % 5) * 0.12) + p.phase;
      if (p.arm) {
        const side = p.arm.side ? 1 : -1, k = p.arm.k, sway = Math.sin(t * 1.4 + p.arm.side * 2 + k * 2.2) * 0.35 * k;
        p.s.position.set(side * (0.95 + k * (0.7 - o.reach * 0.5)) + sway * 0.4, 2.35 - k * (1.7 - o.reach * 1.3) + Math.sin(s) * 0.08, -k * (0.4 + o.reach * 1.9) + sway);
      } else p.s.position.set(p.base.x + Math.sin(s) * 0.12, p.base.y + Math.sin(s * 1.3) * 0.1, p.base.z + Math.cos(s) * 0.12);
      p.s.scale.setScalar(p.size * (1 + Math.sin(s * 0.7) * 0.1) * (1.25 - 0.25 * o.solid));
      p.m.rotation = s * 0.2;
      p.m.color.copy(MIST).lerp(GREY, o.grey).lerp(SHADOW, p.dark * 0.92);
      if (o.flash) p.m.color.set('#ffffff');
      p.m.opacity = Math.min(1, o.shown) * (0.35 + 0.4 * o.solid + p.dark * 0.25);
    }
    this.eyeMat.opacity = eyes;
  }
}

/** One of its hands, as big as you: a palm of mist, four claws. */
class Hand {
  readonly root = new THREE.Group();
  private readonly puffs: THREE.Sprite[] = [];
  private readonly mat: THREE.SpriteMaterial;
  private readonly claw: THREE.MeshStandardMaterial;
  private readonly claws: THREE.Group[] = [];
  readonly ring: THREE.Mesh;
  constructor(scene: THREE.Object3D, tex: THREE.Texture, side: number) {
    this.mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: MIST.clone() });
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Sprite(this.mat), a = i * 2.4;
      s.position.set(Math.sin(a) * 0.9, 0.3 + (i % 3) * 0.35, Math.cos(a) * 0.8);
      s.scale.setScalar(2.6);
      this.root.add(s);
      this.puffs.push(s);
    }
    this.claw = new THREE.MeshStandardMaterial({ color: '#c8d6d0', roughness: 0.7, transparent: true, opacity: 0.9, flatShading: true, emissive: '#000000' });
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group(), thumb = i === 4, a = thumb ? side * 1.9 : (i - 1.5) * 0.42;
      g.rotation.y = a;
      const one = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 1.3, 6).rotateX(Math.PI / 2), this.claw), two = new THREE.Mesh(new THREE.ConeGeometry(0.27, 1.5, 6).rotateX(-Math.PI / 2), this.claw);
      one.position.set(0, 0.55, 1.25);
      one.rotation.x = -0.25;
      two.position.set(0, 0.35, 2.4);
      two.rotation.x = 0.5;
      g.add(one, two);
      if (thumb) g.scale.setScalar(0.8);
      this.root.add(g);
      this.claws.push(g);
    }
    // Where it'll come down
    this.ring = new THREE.Mesh(new THREE.RingGeometry(FOG.hand.hit - 0.25, FOG.hand.hit, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5a3a', transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(FOG.hand.hit, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0c1416', transparent: true, opacity: 0.45, depthWrite: false }));
    this.ring.add(fill);
    this.ring.visible = this.root.visible = false;
    scene.add(this.root, this.ring);
  }
  set(b: Boss, i: number, shown: number, time: number): void {
    const f = b.fog!, h = f.hands[i], solid = handSolid(b, i), on = shown > 0.05 && h.state !== 'broken';
    this.root.visible = on;
    const over = on && (h.state === 'over' || h.state === 'hang');
    this.ring.visible = over;
    if (over) {
      this.ring.position.set(h.pos.x, f.floorY + 0.06, h.pos.z);
      const k = h.state === 'hang' ? 1 : Math.min(1, h.t / FOG.hand.over);
      (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.6 * k * (h.state === 'hang' && Math.floor(time * 18) % 2 ? 0.5 : 1);
      this.ring.scale.setScalar(1.35 - 0.35 * k);
    }
    if (!on) return;
    this.root.position.set(h.pos.x, h.pos.y + (h.state === 'up' ? Math.sin(time * 0.9 + i * 2) * 0.5 : 0), h.pos.z);
    this.root.rotation.set(h.state === 'down' ? 0 : -0.35, 0, 0);
    const curl = h.state === 'up' ? 0.7 : h.state === 'down' ? 0 : -0.25;
    for (const c of this.claws) c.rotation.x = curl * Math.cos(c.rotation.y);
    this.mat.color.copy(MIST).lerp(AMBER, solid ? 0.35 : 0);
    this.mat.opacity = (solid ? 0.85 : 0.55) * shown;
    this.claw.opacity = (solid ? 1 : 0.55) * shown;
    this.claw.emissive.set(solid ? '#ff9a40' : '#000000');
    this.claw.emissiveIntensity = solid ? 0.35 + 0.2 * Math.sin(time * 8) + (b.flash > 0 ? 1.4 : 0) : 0;
  }
}

const ARM = 9;
export class FogMesh {
  /** (Its own size's: what the radio shows.) */
  readonly root: THREE.Group;
  private readonly me: Wraith;
  private readonly giant: Wraith;
  private readonly shapes: Wraith[] = [];
  private readonly hands: Hand[] = [];
  private readonly arms: THREE.Sprite[][] = [];
  private readonly armMat: THREE.SpriteMaterial;
  private readonly sweep: THREE.Sprite[] = [];
  private readonly sweepMat: THREE.SpriteMaterial;
  private readonly edge: THREE.Mesh;
  private readonly breath: { s: THREE.Sprite; k: number; x: number; y: number }[] = [];
  private readonly breathMat: THREE.SpriteMaterial;
  private readonly ribMat = new THREE.MeshBasicMaterial({ color: '#e8f4ec', transparent: true, opacity: 0.5, depthWrite: false });
  private readonly cage = new THREE.Group();
  private readonly pipRig: PipRig;
  private readonly pipLight = new THREE.PointLight('#ff4a3a', 0, 14);
  /** Pip's light, seen through the fog (it ignores the fog). */
  private readonly beacon: THREE.Sprite;
  private readonly waves: THREE.Group[] = [];
  private blink = 9;
  private urgent = false;
  private kBig = 0;

  constructor(scene: THREE.Object3D) {
    const tex = puffTexture(), eye = glowTexture([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(210,255,235,0.9)'], [1, 'rgba(120,220,190,0)']]);
    this.me = new Wraith(tex, eye, 1);
    this.root = this.me.root;
    this.giant = new Wraith(tex, eye, 5.2, 12).armless();
    scene.add(this.me.root, this.giant.root);
    for (let i = 0; i < FOG.white.shapes; i++) { const s = new Wraith(tex, eye, 0.95); this.shapes.push(s); scene.add(s.root); }
    for (const i of [0, 1]) this.hands.push(new Hand(scene, tex, i ? -1 : 1));
    this.armMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: MIST.clone() });
    for (const _ of [0, 1]) this.arms.push(Array.from({ length: ARM }, () => { const s = new THREE.Sprite(this.armMat); s.visible = false; scene.add(s); return s; }));
    this.sweepMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: MIST.clone() });
    for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(this.sweepMat); s.visible = false; scene.add(s); this.sweep.push(s); }
    this.edge = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 44, 7).rotateX(Math.PI / 2).translate(0, 0, 22), new THREE.MeshStandardMaterial({ color: '#c8d6d0', emissive: '#ffb060', emissiveIntensity: 0.4, transparent: true, opacity: 0.85, flatShading: true }));
    this.edge.visible = false;
    scene.add(this.edge);
    this.breathMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: '#f0f6f2' });
    for (let i = 0; i < 46; i++) { const s = new THREE.Sprite(this.breathMat); s.visible = false; scene.add(s); this.breath.push({ s, k: Math.random(), x: (Math.random() - 0.5) * 34, y: 0.4 + Math.random() * 4.5 }); }
    // The cage: pale ribs round its chest, curving up from a spine at its back; Pip in it
    for (let i = 0; i < 5; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.62 - Math.abs(i - 2) * 0.06, 0.035, 5, 16, Math.PI * 1.35), this.ribMat);
      rib.position.set(0, FOG.centreY - 0.4 + i * 0.22, -0.05);
      rib.rotation.set(Math.PI / 2, 0, Math.PI * 0.82);
      this.cage.add(rib);
    }
    this.me.root.add(this.cage);
    this.pipRig = pip();
    this.pipRig.root.scale.setScalar(0.45);
    this.pipRig.root.position.set(0, FOG.centreY - 0.05, -0.1);
    this.me.root.add(this.pipRig.root);
    scene.add(this.pipLight); // (stays in the scene, turned down: hiding a light recompiles every material)
    this.beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture([[0, 'rgba(255,200,190,1)'], [0.18, 'rgba(255,60,45,1)'], [0.45, 'rgba(240,40,30,0.45)'], [1, 'rgba(220,30,20,0)']]), transparent: true, depthWrite: false, depthTest: false, fog: false }));
    this.beacon.visible = false;
    scene.add(this.beacon);
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.6, 72, 1, true), new THREE.MeshBasicMaterial({ color: '#e8f4ec', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
      band.position.y = 0.3;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 4, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb860', transparent: true, depthWrite: false, fog: false }));
      rim.position.y = 0.6;
      g.add(band, rim);
      g.visible = false;
      scene.add(g);
      this.waves.push(g);
    }
  }

  /** Its head and shoulders, for the radio. */
  portrait(): THREE.Group {
    this.me.set({ shown: 1, solid: 1, reach: 0, grey: 0, flash: false, time: 2 });
    this.cage.visible = this.pipRig.root.visible = false;
    // (What the headshot's framed on: the mist itself is all sprites)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 0.6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    frame.position.set(0, 2.95, 0);
    this.root.add(frame);
    return this.root;
  }

  /** Pip beeped: its light blinks. */
  beep(urgent: boolean): void { this.blink = 0; this.urgent = urgent; }

  /** `chase`: where it is behind you, on the run (null: it isn't). */
  sync(b: Boss | null, time: number, dt: number, eye: Vec3, chase: Vec3 | null = null): void {
    const f = b?.fog;
    this.blink += dt;
    const on = this.blink < (this.urgent ? 0.12 : 0.24);
    const off = () => { for (const h of this.hands) h.root.visible = h.ring.visible = false; for (const a of [...this.arms.flat(), ...this.sweep, ...this.breath.map((q) => q.s)]) a.visible = false; for (const s of this.shapes) s.root.visible = false; for (const w of this.waves) w.visible = false; this.edge.visible = false; this.giant.root.visible = false; };
    if (!b || !f || b.mode === 'dead' || b.mode === 'dormant') {
      off();
      this.pipLight.intensity = 0;
      this.beacon.visible = false;
      this.me.root.visible = false;
      if (chase) {
        // Up the way behind you, reaching
        const d = Math.hypot(chase.x - eye.x, chase.z - eye.z);
        this.me.root.position.set(chase.x, chase.y - 0.4, chase.z);
        this.me.root.scale.setScalar(1.9);
        this.me.root.rotation.y = Math.atan2(-(eye.x - chase.x), -(eye.z - chase.z));
        this.me.set({ shown: 1, solid: 0.9, reach: 1, grey: 0, flash: false, time: time * 1.6 }, 1);
        this.cage.visible = true;
        this.ribMat.opacity = 0.6;
        this.light(chase.x, chase.y + 3.1, chase.z, on ? 1 : 0.35, Math.max(1.6, d * 0.07), 14);
      } else if (b && f && b.mode === 'dormant' && on) this.light(b.pos.x, b.pos.y + 2.2, b.pos.z, 1, Math.max(1.8, Math.hypot(b.pos.x - eye.x, b.pos.z - eye.z) * 0.05), 0);
      return;
    }
    off();
    const dying = b.mode === 'dying', act2 = f.act === 2 && !dying, fl = b.flash > 0;
    this.kBig += ((act2 && (b.mode !== 'transform' || b.t > 1.4) ? 1 : 0) - this.kBig) * Math.min(1, dt * 1.7);
    const big = this.kBig, white = f.white;
    // Your size
    const hop = dying ? Math.max(0, 1 - b.t / 2.4) : 1, shown = f.shown * (act2 ? Math.max(0, 1 - b.t / 1.2) * (b.mode === 'transform' ? 1 : 0) : 1) * hop;
    const lunge = (b.mode === 'dash' || b.mode === 'ring') && f.stage > 0;
    this.me.root.scale.setScalar(1 + (dying ? b.t * 0.5 : 0));
    this.me.root.position.set(b.pos.x, b.pos.y - (b.mode === 'dazed' ? 0.7 : 0), b.pos.z);
    this.me.root.rotation.set(b.mode === 'dazed' ? 0.35 : 0, b.yaw + (b.mode === 'dazed' ? Math.sin(time * 5) * 0.2 : 0), 0);
    const solid = f.solid || b.mode === 'dazed' ? 1 : 0;
    const warn = (b.mode === 'dash' && f.stage === 0) || (b.mode === 'ring' && f.stage === 1);
    this.me.set({ shown, solid, reach: lunge ? 1 : warn ? 0.35 : 0, grey: white * 0.75, flash: fl, time: b.mode === 'last' ? time * 2 : time }, dying ? 0 : warn ? 1 : f.act === 1 ? 0.35 + shown * 0.4 : 0.6);
    this.me.eyeMat.color.set(warn && Math.floor(time * 16) % 2 ? '#ffd0a0' : '#ffffff');
    this.cage.visible = shown > 0.3;
    this.ribMat.opacity = 0.55 * shown;
    const fights = f.pipFights && !dying;
    animatePip(this.pipRig, time, dt, { talking: on || fights });
    this.pipRig.root.visible = shown > 0.25;
    this.pipRig.root.rotation.z = fights ? Math.sin(time * 18) * 0.25 : 0;
    // Its shapes: grey, no light in them
    f.shapes.forEach((k, i) => {
      const s = this.shapes[i];
      if (!s || !k.alive) return;
      s.root.position.set(k.pos.x, k.pos.y, k.pos.z);
      s.root.rotation.y = Math.atan2(-(eye.x - k.pos.x), -(eye.z - k.pos.z));
      s.set({ shown: 0.9, solid: 0.7, reach: k.act === 'ring' ? 0 : 1, grey: 1, flash: k.act === 'warn' && Math.floor(time * 14) % 2 === 0, time: time + i * 7 }, k.act === 'ring' ? 0.25 : 0.9);
    });
    // The whole of it
    const slump = b.mode === 'dazed' && f.why === 'slump', heart = fogCentre(b);
    if (big > 0.02) {
      const g = this.giant.root, breath = f.breath;
      const down = slump ? Math.min(1, b.t / 0.5) * Math.min(1, (FOG.dazed.slump - b.t) / 0.6) : 0, e = down * down * (3 - 2 * down);
      g.position.set(f.mid.x, f.floorY - (1 - big) * 9 + e * 1.8, f.mid.z - FOG.giant.back + e * 1);
      g.rotation.set(-e * 1.42, Math.PI + Math.sin(time * 0.4) * 0.06, 0, 'YXZ');
      g.scale.setScalar(5.2 * (0.6 + 0.4 * big) * (1 + breath * -0.05));
      // (It leans down to you, falling on its face)
      this.giant.set({ shown: big, solid: slump ? 1 : 0.55, reach: 0, grey: 0, flash: fl && slump, time, slow: 0.5 }, 0.9 * big);
      this.giant.eyeMat.color.set(slump ? '#ffb0a0' : '#ffffff');
      f.hands.forEach((h, i) => {
        this.hands[i].set(b, i, big, time);
        // Its arm, from its shoulder to its hand
        if (h.state === 'broken' && !slump) return;
        const from = new THREE.Vector3(f.mid.x + (i ? 1 : -1) * 5.6, f.floorY + 12.6 * big - e * 9, f.mid.z - FOG.giant.back + e * 7), to = new THREE.Vector3(h.pos.x, h.pos.y + 0.8, h.pos.z), mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3((i ? 1 : -1) * 2.5, 2.2, 0));
        this.arms[i].forEach((s, j) => {
          const k = (j + 0.5) / ARM, a = from.clone().lerp(mid, k), c = mid.clone().lerp(to, k);
          s.visible = h.state !== 'broken';
          s.position.copy(a.lerp(c, k)).add(new THREE.Vector3(Math.sin(time + j) * 0.2, Math.cos(time * 0.8 + j) * 0.2, 0));
          s.scale.setScalar(5 - k * 2.4);
        });
      });
      this.armMat.opacity = 0.6 * big;
      // An arm across the grove
      if (f.arm) {
        const a = f.arm, px = f.mid.x, pz = f.mid.z - FOG.giant.back, wind = a.on ? 1 : Math.min(1, b.t / FOG.sweep.warn);
        this.sweep.forEach((s, j) => {
          const d = 5 + j * 1.6;
          s.visible = d < 45;
          s.position.set(px + Math.sin(a.a) * d, f.floorY + 0.5 + (1 - wind) * 4 + Math.sin(j + time * 6) * 0.12, pz + Math.cos(a.a) * d);
          s.scale.setScalar(2.2);
        });
        this.sweepMat.opacity = 0.7 * wind;
        this.edge.visible = true;
        this.edge.position.set(px, f.floorY + 0.55 + (1 - wind) * 4, pz);
        this.edge.rotation.y = a.a;
        (this.edge.material as THREE.MeshStandardMaterial).emissiveIntensity = a.on ? 0.7 : 0.3 + (Math.floor(time * 12) % 2) * 0.7;
      }
      // Its breath, in and out
      if (Math.abs(breath) > 0.1) for (const q of this.breath) {
        q.k += dt * (breath > 0 ? 1.1 : -0.45) * (0.8 + (q.x % 1) * 0.3);
        if (q.k > 1) q.k -= 1;
        if (q.k < 0) q.k += 1;
        const spread = 0.25 + q.k * 0.9;
        q.s.visible = true;
        q.s.position.set(f.mid.x + q.x * spread, f.floorY + q.y + (1 - q.k) * 8 * (1 - q.k), f.mid.z - FOG.giant.back + 2 + q.k * 44);
        q.s.scale.set(4 + q.k * 3, 1.4 + q.k * 1.2, 1);
        this.breathMat.opacity = Math.abs(breath) * 0.32;
      }
    }
    f.waves.forEach((w, i) => {
      const g = this.waves[i];
      if (!g) return;
      g.visible = true;
      g.position.set(w.centre.x, w.centre.y, w.centre.z);
      g.scale.set(w.r, 1, w.r);
      ((g.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.65 * (1 - w.r / FOG.wave.reach);
    });
    // Pip's light
    const k = dying ? 1.6 * hop : slump ? 1.1 : fights ? 0.85 + Math.sin(time * 6) * 0.15 : on ? 1 : 0;
    const d = Math.hypot(heart.x - eye.x, heart.y - eye.y, heart.z - eye.z);
    const size = act2 ? 5 : fights ? Math.max(1.7, d * 0.12) : Math.max(1.0, d * 0.06);
    if (k > 0.02) this.light(heart.x, act2 && !slump ? f.floorY + 9.4 * big : heart.y, heart.z + (act2 && !slump ? 3 : 0), k, size, act2 ? 40 : 12);
    else { this.beacon.visible = false; this.pipLight.intensity = 0; }
  }
  private light(x: number, y: number, z: number, k: number, size: number, power: number): void {
    this.beacon.visible = true;
    this.beacon.position.set(x, y, z);
    this.beacon.scale.setScalar(size * Math.max(0.3, k));
    this.beacon.material.opacity = Math.min(1, k) * 0.95;
    this.pipLight.position.set(x, y, z);
    this.pipLight.intensity = power * k;
  }
}
