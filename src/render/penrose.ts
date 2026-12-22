// VANTAGE, drawn (src/game/penrose.ts): an impossible triangle hanging over its court. Three square bars end to
// end, one along each axis, each face a different pale tone (light on top, mid on one side, deep on the
// other, like the drawing), so from along its diagonal it reads as the triangle that can't be. In the
// middle of it, its core: dim and hard to see when it's not whole; whole, a bright eye opens there.
// Also its eye on the floor (a ring with an eye in it, where you stand to see it whole: brighter when you're
// on it), and its strikes on it (a shrinking ring, then a column of light). In bits, each bar's out along the right
// eye's line of sight, near and small or far and huge; backing off, it's enormous, and then it's tiny; and in your hand
// it's as big as it looked.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { PENROSE, barDepth, penroseCentre, penroseCorners, penroseEye, penroseEyes, penroseMid, penroseScale, strikeRadius } from '../game/penrose';

const TONES = ['#fde8f0', '#e8b8d0', '#b088b8'];
const GLOW = '#ff8ab8';

const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);

function eyeRing(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.translate(64, 64);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(0, 0, 58, 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.moveTo(-40, 0);
  g.quadraticCurveTo(0, -34, 40, 0);
  g.quadraticCurveTo(0, 34, -40, 0);
  g.stroke();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(0, 0, 12, 0, Math.PI * 2);
  g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Magma: bright cracks of yellow through orange and red. */
function magmaTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, '#fff2a0');
  grad.addColorStop(0.4, '#ff9a20');
  grad.addColorStop(0.85, '#d83010');
  grad.addColorStop(1, '#601010');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  // Dark crust plates floating on it
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = 'rgba(70, 20, 20, 0.55)';
  for (let i = 0; i < 26; i++) {
    g.beginPath();
    const x = rnd() * 128, y = rnd() * 128, r = 4 + rnd() * 10;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2, rr = r * (0.6 + rnd() * 0.5);
      if (k === 0) g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class PenroseMesh {
  readonly root = new THREE.Group();
  /** Turned to its yaw, at its middle. */
  private readonly body = new THREE.Group();
  private readonly mats: THREE.MeshStandardMaterial[] = [];
  private readonly core: THREE.Mesh;
  private readonly coreMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.3 });
  private readonly halo: THREE.Mesh;
  private readonly haloMat = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  private readonly light = new THREE.PointLight(GLOW, 0, 40, 1.5);
  private readonly world = new THREE.Group();
  /** (One; or three, in bits.) */
  private readonly eyes: THREE.Mesh[] = [];
  private readonly bars: { mesh: THREE.Mesh; base: THREE.Vector3 }[] = [];
  /** Taken: where it was, and how big. */
  private taken: { from: THREE.Vector3; size: number } | null = null;
  private readonly eyeMat: THREE.MeshBasicMaterial;
  private readonly marks: { ring: THREE.Mesh; column: THREE.Mesh }[] = [];
  private readonly markMat = new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly columnMat = new THREE.MeshBasicMaterial({ color: '#fff0f8', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  private whole = 0;
  /** Its magma: a pool where each beam fell (a glowing disc, a rim of crust, a shimmer over it). */
  private readonly pools: { disc: THREE.Mesh; crust: THREE.Mesh; glow: THREE.Mesh; mat: THREE.MeshBasicMaterial; glowMat: THREE.MeshBasicMaterial }[] = [];
  private readonly magmaTex = magmaTexture();

  constructor(scene: THREE.Object3D) {
    scene.add(this.root, this.world);
    this.root.visible = false;
    this.root.add(this.body, this.light);
    // Its bars: from corner to corner, each a square bar its thickness, ends overlapping at the corners
    const k = penroseCorners(), T = PENROSE.thick;
    for (let i = 0; i < 3; i++) {
      const a = k[i], b = k[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) + T;
      const axis = i; // x, then y, then z
      const size = [T, T, T];
      size[axis] = len;
      // Each face its own tone: the six faces of a box are +x -x +y -y +z -z
      const faces = [0, 1, 2, 3, 4, 5].map((f) => {
        const tone = f === 2 ? TONES[0] : f === 0 || f === 1 ? TONES[1] : TONES[2];
        const m = new THREE.MeshStandardMaterial({ color: tone, roughness: 0.55, emissive: GLOW, emissiveIntensity: 0, fog: false }); // (no haze: you've to be able to see it a long way off)
        this.mats.push(m);
        return m;
      });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), faces);
      bar.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      bar.castShadow = true;
      bar.add(new THREE.LineSegments(new THREE.EdgesGeometry(bar.geometry), new THREE.LineBasicMaterial({ color: '#805878' })));
      this.body.add(bar);
      this.bars.push({ mesh: bar, base: bar.position.clone() });
    }
    // Its core: in the middle of the triangle you see when it's whole
    this.core = new THREE.Mesh(new THREE.SphereGeometry(0.9, 20, 14), this.coreMat);
    this.root.add(this.core);
    this.halo = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.8, 32), this.haloMat);
    this.root.add(this.halo);
    // Its eye on the floor
    this.eyeMat = new THREE.MeshBasicMaterial({ map: eyeRing(), color: GLOW, transparent: true, opacity: 0.6, depthWrite: false });
    const eyeGeo = new THREE.PlaneGeometry(PENROSE.strike.radius * 1.6, PENROSE.strike.radius * 1.6);
    for (let i = 0; i < 3; i++) {
      const eye = new THREE.Mesh(eyeGeo, this.eyeMat.clone());
      eye.rotation.x = -Math.PI / 2;
      this.world.add(eye);
      this.eyes.push(eye);
    }
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48), this.markMat);
      ring.rotation.x = -Math.PI / 2;
      const column = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 30, 24, 1, true), this.columnMat);
      ring.visible = column.visible = false;
      this.world.add(ring, column);
      this.marks.push({ ring, column });
    }
    const crustMat = new THREE.MeshStandardMaterial({ color: '#3a2228', roughness: 0.9 });
    for (let i = 0; i < PENROSE.magma.max; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: this.magmaTex, color: '#ffffff', transparent: true, depthWrite: false });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(PENROSE.magma.radius, 40), mat);
      disc.rotation.x = -Math.PI / 2;
      const crust = new THREE.Mesh(new THREE.RingGeometry(PENROSE.magma.radius * 0.96, PENROSE.magma.radius * 1.12, 40), crustMat);
      crust.rotation.x = -Math.PI / 2;
      const glowMat = new THREE.MeshBasicMaterial({ color: '#ff7020', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(PENROSE.magma.radius, PENROSE.magma.radius * 0.8, 1.6, 32, 1, true), glowMat);
      disc.visible = crust.visible = glow.visible = false;
      this.world.add(disc, crust, glow);
      this.pools.push({ disc, crust, glow, mat, glowMat });
    }
  }

  /** `hand`: your eye, the way you're looking, and your right (for when it's in your hand). `bare`: only it, nothing
   *  of it on the floor. */
  sync(b: Boss | null, time: number, dt: number, feet: { x: number; z: number } | null, hand: { eye: THREE.Vector3; look: THREE.Vector3; right: THREE.Vector3 } | null = null, bare = false): void {
    const s = b?.penrose;
    if (!b || !s || b.mode === 'dormant' || b.mode === 'dead') {
      this.root.visible = false;
      this.world.visible = false;
      this.light.intensity = 0;
      return;
    }
    this.root.visible = true;
    this.world.visible = !bare;
    const m = penroseMid(b);
    this.root.position.set(0, 0, 0);
    this.body.position.set(m.x, m.y, m.z);
    this.body.rotation.y = s.yaw;
    // The intro: it builds itself out of nothing (grows)
    const grow = b.mode === 'intro' ? Math.min(1, b.t / (PENROSE.introTime * 0.7)) : b.mode === 'dying' ? Math.max(0.05, 1 - b.t / PENROSE.dyingTime) : 1;
    const size = penroseScale(b);
    this.body.scale.setScalar(grow * size);
    // In bits: each bar out along the line from the right eye, as many times as big as it's far
    if (s.apart) {
      const e = s.apart.eyes[0], from = new THREE.Vector3(e.x - m.x, e.y + 1.55 - m.y, e.z - m.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -s.yaw);
      this.bars.forEach((q, i) => {
        const k = barDepth(b, i);
        q.mesh.position.copy(q.base).sub(from).multiplyScalar(k).add(from);
        q.mesh.scale.setScalar(k);
      });
    } else if (s.shift) {
      // Changing: it shakes itself loose
      const k = Math.min(1, s.shift.t / PENROSE.shiftTime);
      this.bars.forEach((q, i) => { q.mesh.position.copy(q.base).multiplyScalar(1 + k * 0.5 * Math.abs(Math.sin(time * 9 + i * 2))); q.mesh.scale.setScalar(1); });
    } else for (const q of this.bars) { q.mesh.position.copy(q.base); q.mesh.scale.setScalar(1); }
    this.whole = damp(this.whole, s.whole ? 1 : 0, 8, dt);
    const flash = b.flash > 0 ? 1 : 0;
    for (const mat of this.mats) mat.emissiveIntensity = this.whole * 0.25 + flash * 0.6 + (bare || b.mode === 'intro' ? 0.22 : s.act > 1 ? 0.1 : 0);
    const c = penroseCentre(b);
    this.core.position.set(c.x, c.y, c.z);
    this.core.scale.setScalar(grow * (0.7 + this.whole * 0.5));
    this.coreMat.color.set(s.whole ? '#ffffff' : '#d8c0d8');
    this.coreMat.opacity = 0.25 + this.whole * 0.75;
    this.halo.position.copy(this.core.position);
    this.halo.lookAt(this.core.position.x, this.core.position.y - 1, this.core.position.z + 0.0001);
    this.haloMat.opacity = this.whole * (0.5 + 0.3 * Math.sin(time * 8));
    this.halo.scale.setScalar(1 + 0.15 * Math.sin(time * 6));
    this.light.position.copy(this.core.position);
    this.light.intensity = 1 + this.whole * 8 + flash * 6;
    const bits = !!s.apart && s.apart.stun <= 0;
    this.core.visible = this.halo.visible = !bits && !s.away;
    if (s.away && (s.away.small || s.away.held !== null)) for (const mat of this.mats) mat.emissiveIntensity = 0.35 + 0.25 * Math.sin(time * 7);
    // Small enough: a ring round it, whichever way you're looking
    if (s.away?.small && s.away.held === null && hand) {
      this.halo.visible = true;
      this.halo.lookAt(hand.eye);
      this.halo.scale.setScalar(this.core.position.distanceTo(hand.eye) * (0.065 + 0.008 * Math.sin(time * 6)));
      this.haloMat.opacity = 0.2;
    }
    // In your hand: it comes in along your look, and it never changes size, to look at; then thrown down
    const held = s.away?.held ?? null;
    if (held === null || !hand) this.taken = null;
    else {
      this.taken ??= { from: new THREE.Vector3(m.x, m.y, m.z), size };
      const far = this.taken.from.distanceTo(hand.eye), near = 1.15, k = Math.min(1, held / 0.4), e = 1 - (1 - k) ** 3;
      const d = far * (near / far) ** e, was = this.taken.from.clone().sub(hand.eye).normalize();
      const rest = hand.look.clone().addScaledVector(hand.right, 0.24).add(new THREE.Vector3(0, -0.04, 0)).normalize();
      this.body.position.copy(hand.eye).addScaledVector(was.lerp(rest, e).normalize(), d);
      this.body.scale.setScalar((this.taken.size * d) / far);
      this.body.rotation.y = time * 1.6;
      if (s.away!.dash !== null) {
        const q = Math.min(1, s.away!.dash / PENROSE.away.dash), to = hand.eye.clone().addScaledVector(hand.look.clone().setY(0).normalize(), 2).setY(s.floorY + 0.15);
        const up = Math.sin(Math.min(1, q * 2) * Math.PI) * 0.35;
        this.body.position.lerp(to, Math.max(0, q * 2 - 1) ** 1.5);
        this.body.position.y += up;
      }
      if (b.mode === 'dying') this.root.visible = false;
    }
    // Its eye on the floor (not while it's turning)
    const at = s.act === 1 || !s.shift ? penroseEyes(b) : [penroseEye(b)];
    this.eyes.forEach((q, i) => {
      const e = at[i], mat = q.material as THREE.MeshBasicMaterial;
      q.visible = !!e && !(s.apart && s.apart.stun > 0);
      if (!e) return;
      q.position.set(e.x, e.y + 0.04 + i * 0.002, e.z);
      q.rotation.z = s.apart ? Math.atan2(b.pos.x - e.x, b.pos.z - e.z) + Math.PI : -s.yaw;
      const near = feet ? Math.hypot(feet.x - e.x, feet.z - e.z) < PENROSE.strike.radius : false;
      mat.opacity = b.mode === 'reorient' || b.mode === 'intro' || s.shift ? 0.12 : near ? 0.95 : 0.55 + 0.15 * Math.sin(time * 3 + i);
    });
    // Its magma: bright while it's hot, darkening to crust as it cools
    this.magmaTex.offset.set(Math.sin(time * 0.3) * 0.05, time * 0.03);
    this.pools.forEach((k, i) => {
      const pool = s.magma[i];
      k.disc.visible = k.crust.visible = k.glow.visible = !!pool;
      if (!pool) return;
      const C = PENROSE.magma.cool;
      const hot = Math.min(1, pool.life / C), age = pool.time - pool.life, grow = Math.min(1, age / 0.35);
      k.disc.position.set(pool.pos.x, pool.pos.y + 0.035 + i * 0.002, pool.pos.z);
      k.disc.scale.setScalar(0.3 + 0.7 * grow);
      k.crust.position.set(pool.pos.x, pool.pos.y + 0.03, pool.pos.z);
      k.crust.scale.setScalar(0.3 + 0.7 * grow);
      k.mat.color.setRGB(0.35 + 0.65 * hot, 0.2 + 0.8 * hot * hot, 0.2 + 0.8 * hot * hot * hot);
      k.mat.opacity = 0.4 + 0.6 * hot;
      k.glow.position.set(pool.pos.x, pool.pos.y + 0.8, pool.pos.z);
      k.glowMat.opacity = hot * (0.14 + 0.06 * Math.sin(time * 5 + i));
    });
    // Its strikes
    this.marks.forEach((k, i) => {
      const mk = s.marks[i];
      k.ring.visible = !!mk && mk.warn > 0;
      k.column.visible = !!mk && mk.warn <= 0;
      if (!mk) return;
      const r = strikeRadius(b);
      k.ring.position.set(mk.pos.x, mk.pos.y + 0.06, mk.pos.z);
      k.ring.scale.setScalar(r * (0.3 + 0.7 * Math.max(0, mk.warn / PENROSE.strike.warn)) + 0.0001);
      k.column.position.set(mk.pos.x, mk.pos.y + 15, mk.pos.z);
      k.column.scale.set(r, 1, r);
      this.columnMat.opacity = Math.max(0, Math.min(0.8, mk.show * 1.5));
    });
  }
}
