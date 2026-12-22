// What EX draws (src/game/ex.ts), in the boss's own colour: an outline first, filling as it's about to happen; then it
// does. The same few shapes for all of them, so one learnt is learnt: a wall that runs out (jump it), a circle and a
// strip that go up (be somewhere else), low arms going round (jump them), pads to be on; and in the air, what drifts at
// you, you a moment ago, and what only moves unseen.
import * as THREE from 'three';
import { EX, type ExMark, type ExState, exLive, exRingR } from '../game/ex';

const UP = 0.06, INK = '#14141a', SAFE = '#8dffb0';
type Mat = THREE.MeshBasicMaterial;

interface Drawn { root: THREE.Object3D; sync(t: number, time: number): void }

export class ExMeshes {
  private readonly root = new THREE.Group();
  private readonly drawn = new Map<ExMark, Drawn>();
  private readonly pipe = new THREE.CylinderGeometry(1, 1, 1, 72, 1, true);

  constructor(scene: THREE.Object3D, private readonly colour: string) {
    this.root.name = 'ex';
    scene.add(this.root);
  }

  /** `k`: how big you are (in the walker, big). */
  sync(ex: ExState | null, time: number, k = 1): void {
    const now = ex?.marks ?? [];
    for (const [m, d] of this.drawn) if (!now.includes(m)) {
      this.root.remove(d.root);
      d.root.traverse((o) => { const q = o as THREE.Mesh; if (q.geometry && q.geometry !== this.pipe) q.geometry.dispose(); (q.material as THREE.Material | undefined)?.dispose(); });
      this.drawn.delete(m);
    }
    for (const m of now) {
      let d = this.drawn.get(m);
      if (!d) {
        d = this.make(m, k);
        this.drawn.set(m, d);
        this.root.add(d.root);
      }
      d.root.visible = m.t >= 0;
      if (m.t >= 0) d.sync(m.t, time);
    }
  }

  private mat(color: string, opacity: number, glow = false): Mat {
    return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending });
  }
  private flat(g: THREE.BufferGeometry, m: Mat, up = UP): THREE.Mesh {
    const mesh = new THREE.Mesh(g.rotateX(-Math.PI / 2), m);
    mesh.position.y = up;
    mesh.renderOrder = 3;
    return mesh;
  }

  private make(m: ExMark, k: number): Drawn {
    const root = new THREE.Group(), c = this.colour, high = EX.high * k;
    const place = (at: { x: number; y: number; z: number }) => root.position.set(at.x, at.y, at.z);
    // On the floor: dark ink under the colour, so it's seen on anything
    const flash = (t: number, warn: number): number => (t < warn ? 0 : Math.max(0, 1 - (t - warn) / EX.strike));
    switch (m.kind) {
      case 'ring': {
        place(m.at);
        const wall = this.mat(c, 0.5), line = this.mat('#ffffff', 0.9), foot = this.mat(INK, 0.5);
        const a = new THREE.Mesh(this.pipe, wall), b = new THREE.Mesh(this.pipe, line), d = this.flat(new THREE.RingGeometry(0.965, 1.035, 72), foot);
        const tall = EX.ring.clear * k;
        root.add(a, b, d);
        return { root, sync: (t, time) => {
          const r = Math.max(0.05, exRingR(m)), on = t >= m.warn, h = on ? tall : tall * 0.25 + Math.sin(time * 18) * 0.04;
          a.scale.set(r, h, r); a.position.y = h / 2;
          b.scale.set(r, 0.07 * k, r); b.position.y = h;
          d.scale.set(r, 1, r);
          wall.opacity = on ? 0.55 : 0.2 + 0.2 * (t / m.warn);
          line.opacity = on ? 0.95 : 0.4;
        } };
      }
      case 'mark': {
        place(m.at);
        const under = this.mat(INK, 0.28), edge = this.mat(c, 1), fill = this.mat(c, 0.4), up = this.mat(c, 0);
        const inner = Math.max(0.001, m.r0);
        const f = this.flat(new THREE.RingGeometry(inner / m.r, 1, 48), fill, UP + 0.02), pillar = new THREE.Mesh(this.pipe, up);
        root.add(this.flat(new THREE.RingGeometry(inner, m.r, 48), under), this.flat(new THREE.RingGeometry(m.r - 0.14 * k, m.r, 48), edge, UP + 0.03), f, pillar);
        if (m.r0 > 0.1) root.add(this.flat(new THREE.RingGeometry(m.r0, m.r0 + 0.14 * k, 48), edge, UP + 0.03));
        return { root, sync: (t) => {
          const q = Math.min(1, t / m.warn), z = flash(t, m.warn), r = m.r0 > 0.1 ? m.r : m.r * q;
          f.scale.set(r, 1, r);
          fill.opacity = z ? 0.8 * z : 0.12 + 0.36 * q;
          edge.opacity = t < m.warn ? 1 : z;
          pillar.visible = z > 0;
          pillar.scale.set(m.r, high, m.r); pillar.position.y = high / 2;
          up.opacity = 0.6 * z;
        } };
      }
      case 'lane': {
        place(m.at);
        root.rotation.y = Math.atan2(m.dir.x, m.dir.z);
        const under = this.mat(INK, 0.28), edge = this.mat(c, 1), fill = this.mat(c, 0.4), up = this.mat('#ffffff', 0), w = m.half * 2, l = m.long * 2;
        const f = this.flat(new THREE.PlaneGeometry(1, l), fill, UP + 0.02), blade = new THREE.Mesh(new THREE.BoxGeometry(0.12 * k, high, l), up);
        blade.position.y = high / 2;
        root.add(this.flat(new THREE.PlaneGeometry(w, l), under), f, blade);
        for (const s of [-1, 1]) { const e = this.flat(new THREE.PlaneGeometry(0.12 * k, l), edge, UP + 0.03); e.position.x = s * m.half; root.add(e); }
        return { root, sync: (t) => {
          const q = Math.min(1, t / m.warn), z = flash(t, m.warn);
          f.scale.set(w * q, 1, 1);
          fill.opacity = z ? 0.85 * z : 0.14 + 0.36 * q;
          edge.opacity = t < m.warn ? 1 : z;
          blade.visible = z > 0;
          up.opacity = 0.9 * z;
        } };
      }
      case 'spokes': {
        place(m.at);
        const arm = this.mat(c, 0.6), core = this.mat('#ffffff', 0.9), foot = this.mat(INK, 0.35), long = m.r - 1.2, high1 = EX.spoke.clear;
        for (let i = 0; i < m.n; i++) {
          const g = new THREE.Group();
          g.rotation.y = -(i / m.n) * Math.PI * 2;
          const a = new THREE.Mesh(new THREE.BoxGeometry(long, high1 * 0.8, EX.spoke.half * 2), arm), b = new THREE.Mesh(new THREE.BoxGeometry(long, 0.08, 0.1), core), d = this.flat(new THREE.PlaneGeometry(long, EX.spoke.half * 2.6), foot);
          a.position.set(1.2 + long / 2, high1 * 0.45, 0); b.position.set(1.2 + long / 2, high1 * 0.88, 0); d.position.x = 1.2 + long / 2;
          g.add(a, b, d);
          root.add(g);
        }
        return { root, sync: (t, time) => {
          root.rotation.y = -m.a;
          const on = t >= m.warn, end = Math.max(0, Math.min(1, (m.warn + m.on - t) / 0.3));
          arm.opacity = on ? 0.62 * end : 0.12 + 0.14 * (0.5 + 0.5 * Math.sin(time * 16));
          core.opacity = on ? 0.95 * end : 0.35;
        } };
      }
      case 'safe': {
        place(m.at);
        const shape = new THREE.Shape().absarc(0, 0, m.r, 0, Math.PI * 2, false);
        // (shapes are drawn upright, y up; laid flat, their y's the other way along z)
        for (const p of m.pads) { const h = new THREE.Path(); h.absarc(p.x - m.at.x, -(p.z - m.at.z), m.pad, 0, Math.PI * 2, true); shape.holes.push(h); }
        const fill = this.mat(c, 0.2), pad = this.mat(SAFE, 0.9), glow = this.mat(SAFE, 0.25), up = this.mat(c, 0);
        const lid = this.flat(new THREE.ShapeGeometry(shape, 40), fill), wall = new THREE.Mesh(this.pipe, up);
        root.add(lid, wall);
        const poles: THREE.Mesh[] = [];
        for (const p of m.pads) {
          const e = this.flat(new THREE.RingGeometry(m.pad - 0.16, m.pad, 40), pad, UP + 0.03), pole = new THREE.Mesh(this.pipe, glow);
          e.position.x = p.x - m.at.x; e.position.z = p.z - m.at.z;
          pole.position.set(e.position.x, 1.4 * k, e.position.z); pole.scale.set(m.pad, 2.8 * k, m.pad);
          root.add(e, pole);
          poles.push(pole);
        }
        return { root, sync: (t, time) => {
          const q = Math.min(1, t / m.warn), z = flash(t, m.warn);
          fill.opacity = z ? 0.85 * z : (0.12 + 0.34 * q) * (0.85 + 0.15 * Math.sin(time * (8 + q * 14)));
          pad.opacity = t < m.warn ? 1 : z;
          glow.opacity = (t < m.warn ? 0.28 : 0.28 * z);
          wall.visible = z > 0;
          wall.scale.set(m.r, high, m.r); wall.position.y = high / 2;
          up.opacity = 0.4 * z;
          lid.position.y = UP + (z ? (1 - z) * 0.8 : 0);
        } };
      }
      case 'seeker': {
        // A knot of scribble, going round itself, an eye in it
        const ink = this.mat(INK, 1), line = this.mat(c, 1);
        ink.depthWrite = true;
        const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(EX.seeker.radius * 0.72, 0), ink), rings: THREE.Mesh[] = [];
        for (let i = 0; i < 4; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(EX.seeker.radius * (0.85 + i * 0.08), 0.035, 5, 26), line); r.rotation.set(i * 1.1, i * 2.3, 0); rings.push(r); root.add(r); }
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), this.mat('#ffffff', 1));
        root.add(ball, eye);
        return { root, sync: (t, time) => {
          place(m.pos);
          const grow = Math.min(1, t / 0.4) * (m.life - t < 0.5 ? Math.max(0.01, (m.life - t) / 0.5) : 1);
          root.scale.setScalar(Math.max(0.01, grow));
          rings.forEach((r, i) => { r.rotation.x = time * (1.6 + i * 0.7) + i; r.rotation.y = time * (1.1 + i * 0.4); });
          const v = Math.hypot(m.vel.x, m.vel.y, m.vel.z) || 1;
          eye.position.set((m.vel.x / v) * 0.36, (m.vel.y / v) * 0.36, (m.vel.z / v) * 0.36);
        } };
      }
      case 'ghost': {
        // You, in outline
        const body = this.mat(c, 0.5), line = this.mat('#ffffff', 0.9), parts: [THREE.BufferGeometry, number, number, number][] = [
          [new THREE.CapsuleGeometry(0.3, 0.5, 4, 10), 0, 0.98, 0], [new THREE.SphereGeometry(0.25, 12, 10), 0, 1.62, 0],
          [new THREE.CapsuleGeometry(0.12, 0.45, 3, 8), -0.17, 0.36, 0], [new THREE.CapsuleGeometry(0.12, 0.45, 3, 8), 0.17, 0.36, 0], [new THREE.CapsuleGeometry(0.1, 0.45, 3, 8), 0.4, 1.02, 0], [new THREE.CapsuleGeometry(0.1, 0.45, 3, 8), -0.4, 1.02, 0],
        ];
        for (const [g, x, y, z] of parts) { const q = new THREE.Mesh(g, body); q.position.set(x, y, z); root.add(q); }
        const foot = this.flat(new THREE.RingGeometry(0.62, EX.ghost.radius, 28), line);
        root.add(foot);
        return { root, sync: (_t, time) => {
          place(m.pos);
          root.rotation.y = m.yaw;
          const on = exLive(m);
          body.opacity = (on ? 0.55 : 0.18) + 0.1 * Math.sin(time * 14);
          line.opacity = on ? 0.9 : 0.3;
        } };
      }
      case 'stare': {
        // A statue of it: a block of ink with one eye, shut while you're looking
        const ink = new THREE.MeshStandardMaterial({ color: '#1c1c26', roughness: 0.55, metalness: 0.2 }), rim = this.mat(c, 0.9), eye = this.mat('#ffffff', 1);
        const g = new THREE.CylinderGeometry(0.5, 0.72, 2.3, 4), b = new THREE.Mesh(g, ink), e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: c }));
        b.position.y = e.position.y = 1.15;
        b.rotation.y = e.rotation.y = Math.PI / 4;
        b.castShadow = true;
        const lid = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), eye), pupil = new THREE.Mesh(new THREE.CircleGeometry(0.13, 18), this.mat(c, 1));
        lid.position.set(0, 1.6, 0.52); pupil.position.set(0, 1.6, 0.54);
        const foot = this.flat(new THREE.RingGeometry(EX.stare.radius - 0.1, EX.stare.radius, 32), rim);
        root.add(b, e, lid, pupil, foot);
        let was = { x: m.pos.x, z: m.pos.z }, yaw = 0;
        return { root, sync: (t, time) => {
          place(m.pos);
          if (Math.hypot(m.pos.x - was.x, m.pos.z - was.z) > 0.01) yaw = Math.atan2(m.pos.x - was.x, m.pos.z - was.z);
          was = { x: m.pos.x, z: m.pos.z };
          root.rotation.y = yaw;
          const open = m.seen ? 0.12 : 1;
          lid.scale.y += (open - lid.scale.y) * 0.3; pupil.scale.y = lid.scale.y;
          const grow = Math.min(1, t / 0.5);
          root.scale.set(1, Math.max(0.01, grow), 1);
          rim.opacity = m.seen ? 0.35 : 0.7 + 0.3 * Math.sin(time * 12);
        } };
      }
    }
  }
}
