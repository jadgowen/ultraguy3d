// Grid Square, dressed (Mission 2, EDGE's fight): the four pylons the city's power comes in by (a stone foot, a
// steel mast of insulator rings, a breaker on top in its housing), current crawling up a live one, cables off to
// the roofs; the breaker's lamp once he's cut the housings open (cyan: shoot it; flashing amber: thrown, get off
// that island; dark: spent, till it charges); the island under one going live; and, as he comes back up at half
// health, the red lines where the square's about to come apart.
// The game side: src/game/edge.ts.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { EDGE, SQUARE } from '../game/edge';
import type { Vec3 } from '../game/collision';
import type { Arcs } from './arcs';
import { beat, throb } from './calm';

const LIVE = '#5fe8ff', ARMED = '#ffc21a', DEAD = '#3a2030', CUT = '#ff3048';

const glowMat = (color: string, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });

export class SquareDressing {
  private readonly pylons: { root: THREE.Group; coils: THREE.MeshStandardMaterial; lamp: THREE.MeshBasicMaterial; lampMesh: THREE.Mesh; halo: THREE.Mesh; haloMat: THREE.MeshBasicMaterial; shut: THREE.Object3D[]; charge: THREE.Mesh; floor: THREE.Mesh; floorMat: THREE.MeshBasicMaterial; rim: THREE.LineSegments; crackle: number }[] = [];
  private readonly cables = new THREE.Group();
  private readonly lines = new THREE.Group();
  private readonly lineMat = glowMat(CUT, 0.8);
  private readonly mid: Vec3;

  constructor(scene: THREE.Object3D, mid: Vec3) {
    this.mid = mid;
    const stone = new THREE.MeshStandardMaterial({ color: '#cfc6bc', roughness: 0.6 });
    const steel = new THREE.MeshStandardMaterial({ color: '#4a5264', roughness: 0.4, metalness: 0.7 });
    const brass = new THREE.MeshStandardMaterial({ color: '#b08a4a', roughness: 0.35, metalness: 0.8 });
    const mesh = (o: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, y: number, x = 0, z = 0) => {
      const k = new THREE.Mesh(g, m);
      k.position.set(x, y, z);
      k.castShadow = true;
      o.add(k);
      return k;
    };
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const root = new THREE.Group();
      root.position.set(mid.x + sx * SQUARE.pylon, mid.y, mid.z + sz * SQUARE.pylon);
      mesh(root, new THREE.BoxGeometry(1.5, 0.5, 1.5), stone, 0.25);
      mesh(root, new THREE.BoxGeometry(1.2, 0.25, 1.2), stone, 0.6);
      mesh(root, new THREE.CylinderGeometry(0.26, 0.36, 3.4, 12), steel, 2.3);
      const coils = new THREE.MeshStandardMaterial({ color: '#7a3a3a', roughness: 0.3, emissive: LIVE, emissiveIntensity: 0.5 });
      for (let i = 0; i < 6; i++) mesh(root, new THREE.CylinderGeometry(0.56 - i * 0.03, 0.64 - i * 0.03, 0.17, 18), coils, 1.15 + i * 0.44);
      mesh(root, new THREE.CylinderGeometry(0.5, 0.4, 0.3, 14), brass, 3.95);
      // The breaker: a lamp in a housing (two halves, which he'll cut off)
      const lamp = new THREE.MeshBasicMaterial({ color: LIVE, toneMapped: false });
      const lampMesh = mesh(root, new THREE.IcosahedronGeometry(0.46, 1), lamp, EDGE.breaker.y);
      lampMesh.castShadow = false;
      const haloMat = glowMat(LIVE, 0.3);
      const halo = mesh(root, new THREE.SphereGeometry(EDGE.breaker.radius, 16, 12), haloMat, EDGE.breaker.y);
      halo.castShadow = false;
      const shut: THREE.Object3D[] = [];
      for (const s of [-1, 1]) {
        const half = new THREE.Group();
        half.position.y = EDGE.breaker.y;
        const shell = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.3, 1.24), steel);
        shell.position.x = s * 0.31;
        shell.castShadow = true;
        half.add(shell);
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 1.28), brass);
        band.position.x = s * 0.31;
        half.add(band);
        root.add(half);
        shut.push(half);
      }
      const charge = mesh(root, new THREE.CylinderGeometry(0.7, 0.78, 2.9, 18, 1, true), glowMat(LIVE, 0.12), 2.3);
      charge.castShadow = false;
      // The island it feeds
      const wide = SQUARE.rim - SQUARE.gap, c = (SQUARE.rim + SQUARE.gap) / 2;
      const floorMat = glowMat(LIVE, 0);
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide).rotateX(-Math.PI / 2), floorMat);
      floor.position.set(mid.x + sx * c, mid.y + 0.04, mid.z + sz * c);
      const rim = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(wide, 0.05, wide)), new THREE.LineBasicMaterial({ color: LIVE, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
      rim.position.copy(floor.position).y += 0.03;
      scene.add(root, floor, rim);
      this.pylons.push({ root, coils, lamp, lampMesh, halo, haloMat, shut, charge, floor, floorMat, rim, crackle: Math.random() });
      // Cables, sagging off to the roofs
      const from = new THREE.Vector3(root.position.x, mid.y + 4.1, root.position.z);
      for (const s of [-0.35, 0.35]) {
        const to = new THREE.Vector3(mid.x + sx * (SQUARE.half + 1), 22, root.position.z + s * 8);
        const curve = new THREE.QuadraticBezierCurve3(from, from.clone().lerp(to, 0.5).setY(9), to);
        this.cables.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.05, 5), steel));
      }
    }
    scene.add(this.cables);
    // Where he'll cut: the cross's two sides, and the rim
    const line = (x: number, z: number, w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), this.lineMat);
      m.position.set(mid.x + x, mid.y + 0.05, mid.z + z);
      this.lines.add(m);
    };
    const R = SQUARE.rim, G = SQUARE.gap;
    for (const s of [-1, 1]) {
      line(s * G, 0, 0.2, R * 2);
      line(0, s * G, R * 2, 0.2);
      line(s * R, 0, 0.2, R * 2);
      line(0, s * R, R * 2, 0.2);
    }
    this.lines.visible = false;
    scene.add(this.lines);
  }

  sync(b: Boss | null, time: number, dt: number, arcs: Arcs, you: Vec3): void {
    const e = b?.edge;
    if (!e) return;
    const near = Math.hypot(you.x - this.mid.x, you.z - this.mid.z) < 50;
    this.cables.visible = !e.split;
    // He's back up: where it'll come apart, flashing
    this.lines.visible = b.mode === 'phase' && !e.split && b.t > EDGE.shift.up - 0.6;
    this.lineMat.opacity = 0.45 + 0.55 * Math.abs(throb(time, 24));
    this.pylons.forEach((p, i) => {
      const k = e.pylons[i];
      const spent = k.state === 'spent', armed = k.state === 'armed', zap = k.state === 'zap';
      const colour = armed ? ARMED : zap ? '#ffffff' : spent ? DEAD : LIVE;
      const lit = armed ? (beat(time, 12) % 2 ? 1 : 0.35) : spent ? 0.05 : zap ? 1.6 : 0.65 + 0.2 * Math.sin(time * 5 + i);
      p.coils.emissive.set(spent ? '#ff3020' : colour);
      p.coils.emissiveIntensity = spent ? 0.12 : lit * 1.2;
      p.lamp.color.set(colour);
      p.lampMesh.rotation.y = time * (armed ? 9 : 1.5);
      p.lampMesh.visible = e.split;
      p.halo.visible = e.split && !spent;
      p.haloMat.color.set(colour);
      p.haloMat.opacity = armed ? 0.5 * lit : 0.2 + 0.1 * Math.sin(time * 6);
      p.halo.scale.setScalar(armed ? 1.15 : 1);
      for (const h of p.shut) h.visible = !e.split;
      const cm = p.charge.material as THREE.MeshBasicMaterial;
      cm.color.set(colour);
      cm.opacity = spent ? 0 : zap ? 0.7 : armed ? 0.35 * lit : 0.1 + 0.04 * Math.sin(time * 9 + i);
      // Its island
      p.floorMat.color.set(armed ? ARMED : LIVE);
      p.floorMat.opacity = zap ? 0.75 : armed ? 0.12 + 0.3 * lit * Math.min(1, k.t / EDGE.breaker.warn) : 0;
      p.floor.visible = p.floorMat.opacity > 0;
      const rm = p.rim.material as THREE.LineBasicMaterial;
      rm.color.set(armed ? ARMED : LIVE);
      rm.opacity = armed || zap ? 1 : 0;
      p.rim.visible = rm.opacity > 0;
      // Current crawling over it
      p.crackle -= dt;
      if (dt > 0 && p.crackle <= 0 && near && !spent) {
        p.crackle = zap ? 0.03 : armed ? 0.08 : 0.35 + Math.random() * 0.9;
        const a = Math.random() * 6.28, x = p.root.position.x, z = p.root.position.z, y = e.floorY;
        if (zap) arcs.strike({ x, y: y + 4, z }, { x: p.floor.position.x + (Math.random() - 0.5) * 12, y: y + 0.1, z: p.floor.position.z + (Math.random() - 0.5) * 12 });
        else arcs.strike({ x: x + Math.cos(a) * 0.7, y: y + 1 + Math.random(), z: z + Math.sin(a) * 0.7 }, { x: x - Math.cos(a) * 0.5, y: y + 3 + Math.random(), z: z - Math.sin(a) * 0.5 });
      }
    });
    // Him: current pouring through him while he's down, or drinking it in
    const drinking = b.mode === 'siphon' && e.stage === 1;
    if (dt > 0 && (b.mode === 'caught' || drinking) && Math.random() < dt * (drinking ? 16 : 22) * Math.max(0.35, 1 - b.t / 4)) {
      const at = { x: b.pos.x + (Math.random() - 0.5), y: b.pos.y + 0.6 + Math.random() * 1.6, z: b.pos.z + (Math.random() - 0.5) };
      const k = e.pylons[e.plug]?.at;
      if (k && (drinking || b.t < 1.2)) arcs.strike({ x: k.x, y: k.y + 1.5 + Math.random() * 2, z: k.z }, at);
      else arcs.strike({ x: b.pos.x + (Math.random() - 0.5) * 1.6, y: b.pos.y + 0.1, z: b.pos.z + (Math.random() - 0.5) * 1.6 }, at);
    }
  }
}
