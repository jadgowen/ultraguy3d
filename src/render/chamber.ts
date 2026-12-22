// NORMAL's hall, dressed (Mission 6).
//  - Light strips along the hall's twelve edges, going round with it as it turns (in its cinematic they come on one at a
//    time); and round the balconies' lips, once there are any.
//  - Pointing at a wall: chevrons all across the floor, running at it, gold, and that wall lit.
//  - A weight in line with it: a thin run of chevrons from the weight, through NORMAL, to the wall you'd walk into.
//  - Its bands (act 3): a lane of light, chevrons in it pointing the way down's going to be. Warning: they creep and
//    blink, violet; pulling: gold, racing, the lane standing up as a wall of streaks.
//  - THE PLUMB (act 3): an iron plumb bob the size of a house, over the middle of the hall, hung on four chains off four
//    locks, one on each balcony. A lock's shut in a cage till you're up there with it. Each one gone, its chain
//    whips away, and the plumb drops.
//  - The Gravity Boots, dropped in the middle of the floor half way through: a gold pair, turning over a
//    ring, a column of light over them.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { type Band, LEDGE, NORMAL, hallFloor, locksLeft, plumbPoint } from '../game/normal';
import type { RoomSpec } from '../game/turn';
import { beat } from './calm';

const VIOLET = '#b080ff';
const GOLD = '#ffe060';
const LANES = 5;
const CHEVRONS = 10;
/** Links in each of the plumb's chains. */
const LINKS = 34;

interface Lane {
  g: THREE.Group;
  floor: THREE.MeshBasicMaterial;
  wall: THREE.Mesh;
  wallMat: THREE.MeshBasicMaterial;
  chevrons: THREE.Mesh[];
  chevMat: THREE.MeshBasicMaterial;
}

function chevron(): THREE.ShapeGeometry {
  // Pointing +x, lying flat (in the xz plane)
  const s = new THREE.Shape();
  s.moveTo(-0.5, -1.1);
  s.lineTo(0.6, 0);
  s.lineTo(-0.5, 1.1);
  s.lineTo(-0.9, 1.1);
  s.lineTo(0.15, 0);
  s.lineTo(-0.9, -1.1);
  s.closePath();
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  return g;
}

export class ChamberDressing {
  private readonly strips: THREE.MeshBasicMaterial[] = [];
  private readonly lanes: Lane[] = [];
  private readonly boots = new THREE.Group();
  private readonly bootsLight: THREE.PointLight;
  private readonly room: RoomSpec;
  private readonly lips: THREE.Mesh[] = [];
  private readonly wallGlow: THREE.Mesh;
  private readonly plumb = new THREE.Group();
  private readonly plumbGlow: THREE.MeshBasicMaterial;
  private readonly chains: THREE.InstancedMesh[] = [];
  private readonly locks: { g: THREE.Group; ball: THREE.MeshBasicMaterial; cage: THREE.Group; halo: THREE.Mesh; k: number }[] = [];
  private drop = 0;
  private readonly v = new THREE.Vector3();
  private readonly o = new THREE.Object3D();
  private readonly y = new THREE.Vector3(0, 1, 0);
  private sway = 0;
  private last = 0;

  constructor(scene: THREE.Object3D, room: RoomSpec, pivot?: THREE.Object3D) {
    this.room = room;
    const c = room.centre, h = room.half;
    // Light along the hall's edges
    const o = h - 0.1;
    const edges: [THREE.Vector3, THREE.Vector3][] = [];
    for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      edges.push([new THREE.Vector3(-o, a * o, b * o), new THREE.Vector3(o, a * o, b * o)]);
      edges.push([new THREE.Vector3(a * o, -o, b * o), new THREE.Vector3(a * o, o, b * o)]);
      edges.push([new THREE.Vector3(a * o, b * o, -o), new THREE.Vector3(a * o, b * o, o)]);
    }
    const strip = (a: THREE.Vector3, b: THREE.Vector3, mat: THREE.MeshBasicMaterial) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, a.distanceTo(b)), mat);
      m.position.copy(a).add(b).multiplyScalar(0.5);
      if (Math.abs(a.x - b.x) > 1) m.rotation.y = Math.PI / 2;
      else if (Math.abs(a.y - b.y) > 1) m.rotation.x = Math.PI / 2;
      return m;
    };
    for (const [a, b] of edges) {
      const mat = new THREE.MeshBasicMaterial({ color: VIOLET }), m = strip(a, b, mat);
      if (pivot) pivot.add(m);
      else { m.position.add(new THREE.Vector3(c.x, c.y, c.z)); scene.add(m); }
      this.strips.push(mat);
    }
    // And round the balconies' lips
    const e = h - LEDGE.depth, ly = LEDGE.top - h, lipMat = new THREE.MeshBasicMaterial({ color: GOLD });
    const corners = [[-e, -e], [e, -e], [e, e], [-e, e]].map(([x, z]) => new THREE.Vector3(x, ly, z));
    corners.forEach((a, i) => {
      const m = strip(a, corners[(i + 1) % 4], lipMat);
      m.position.add(new THREE.Vector3(c.x, c.y, c.z));
      m.visible = false;
      scene.add(m);
      this.lips.push(m);
    });
    // The wall it's pointing at
    this.wallGlow = new THREE.Mesh(new THREE.PlaneGeometry(h * 2, h * 2), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.2, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.wallGlow.visible = false;
    scene.add(this.wallGlow);

    // The plumb: a point, a waist, a cap with a ring; its own arrow, straight down
    const P = NORMAL.plumb.radius, iron = new THREE.MeshStandardMaterial({ color: '#3a3450', metalness: 0.7, roughness: 0.35, flatShading: true });
    const brass = new THREE.MeshStandardMaterial({ color: '#c89a40', metalness: 0.75, roughness: 0.3, flatShading: true });
    this.plumbGlow = new THREE.MeshBasicMaterial({ color: VIOLET });
    const part = (g: THREE.BufferGeometry, m: THREE.Material, y: number) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = true; this.plumb.add(o); return o; };
    part(new THREE.ConeGeometry(P, 4.4, 8).rotateX(Math.PI), iron, 2.2);
    part(new THREE.ConeGeometry(0.7, 0.9, 8).rotateX(Math.PI), brass, 0.44);
    part(new THREE.CylinderGeometry(P, P, 1.5, 8), brass, 5.15);
    part(new THREE.CylinderGeometry(P * 0.55, P, 1, 8), iron, 6.4);
    part(new THREE.TorusGeometry(P + 0.03, 0.1, 6, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8), this.plumbGlow, 4.45);
    part(new THREE.TorusGeometry(P * 0.62, 0.08, 6, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8), this.plumbGlow, 2.7);
    part(new THREE.TorusGeometry(0.8, 0.2, 8, 16), brass, 7.4);
    this.plumb.visible = false;
    scene.add(this.plumb);
    // Its chains (links along each), and the locks they run to
    const link = new THREE.TorusGeometry(0.2, 0.06, 5, 8).scale(0.75, 1.35, 1);
    for (let i = 0; i < 4; i++) {
      const chain = new THREE.InstancedMesh(link, brass, LINKS);
      chain.frustumCulled = false;
      chain.visible = false;
      scene.add(chain);
      this.chains.push(chain);
      const g = new THREE.Group(), ball = new THREE.MeshBasicMaterial({ color: GOLD }), cage = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 0.7), brass), shackle = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 6, 14, Math.PI), iron), key = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), ball);
      shackle.position.y = 0.6;
      key.position.z = 0.35;
      for (let k = 0; k < 4; k++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.5, 0.09), iron); bar.position.set(-0.55 + k * 0.37, 0, 0.62); cage.add(bar); }
      const halo = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 6, 28), ball);
      g.add(body, shackle, key, cage, halo);
      g.visible = false;
      scene.add(g);
      this.locks.push({ g, ball, cage, halo, k: 0 });
    }

    // Its bands' lanes (built along +x, `2h` long; turned and placed each frame)
    const chevGeo = chevron();
    for (let i = 0; i < LANES; i++) {
      const g = new THREE.Group();
      const floor = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.2, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(h * 2, NORMAL.bandWidth), floor);
      plane.rotation.x = -Math.PI / 2;
      plane.position.y = 0.06;
      const edgeGeo = new THREE.PlaneGeometry(h * 2, 0.12);
      for (const side of [-1, 1]) {
        const e = new THREE.Mesh(edgeGeo, floor);
        e.rotation.x = -Math.PI / 2;
        e.position.set(0, 0.07, (side * NORMAL.bandWidth) / 2);
        e.scale.y = 1;
        g.add(e);
      }
      const wallMat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.15, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      const wall = new THREE.Mesh(new THREE.BoxGeometry(h * 2, NORMAL.bandHigh, NORMAL.bandWidth), wallMat);
      wall.position.y = NORMAL.bandHigh / 2;
      const chevMat = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.9, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      const chevrons: THREE.Mesh[] = [];
      for (let k = 0; k < CHEVRONS; k++) {
        const m = new THREE.Mesh(chevGeo, chevMat);
        m.position.y = 0.09;
        g.add(m);
        chevrons.push(m);
      }
      g.add(plane, wall);
      g.visible = false;
      scene.add(g);
      this.lanes.push({ g, floor, wall, wallMat, chevrons, chevMat });
    }

    // The Gravity Boots: a gold pair over a ring, in a column of light
    const gold = new THREE.MeshStandardMaterial({ color: GOLD, metalness: 0.7, roughness: 0.25, emissive: '#806010', emissiveIntensity: 0.6, flatShading: true });
    const sole = new THREE.MeshBasicMaterial({ color: VIOLET });
    const pair = new THREE.Group();
    pair.name = 'pair';
    for (const side of [-1, 1]) {
      const boot = new THREE.Group();
      const shin = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.55, 0.36), gold);
      shin.position.set(0, 0.45, 0);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.62), gold);
      foot.position.set(0, 0.12, -0.13);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.64), sole);
      s.position.set(0, 0.0, -0.13);
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 12), sole);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = 0.72;
      boot.add(shin, foot, s, cuff);
      boot.position.x = side * 0.26;
      pair.add(boot);
    }
    pair.position.y = 0.9;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 6, 32), sole);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.1;
    ring.name = 'ring';
    const column = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.8, 8, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.12, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    column.position.y = 4;
    this.boots.add(pair, ring, column);
    this.boots.visible = false;
    scene.add(this.boots);
    this.bootsLight = new THREE.PointLight(GOLD, 0, 8);
    scene.add(this.bootsLight);
  }

  /** A lane for a band (or the cinematic's sweep): along `dir`, `across` the other way, at `lo`. */
  private lane(l: Lane, dir: Vec3, across: number, lo: number, warn: boolean, k: number, time: number): void {
    const c = this.room.centre;
    const alongX = Math.abs(dir.x) > 0.5;
    l.g.visible = true;
    l.g.position.set(alongX ? c.x : across, lo, alongX ? across : c.z);
    // Built along +x: turned so +x is `dir`
    l.g.rotation.set(0, Math.atan2(-dir.z, dir.x), 0);
    const h = this.room.half;
    const speed = warn ? 1.5 : 14;
    l.chevrons.forEach((m, i) => {
      const x = ((i / CHEVRONS) * h * 2 + time * speed) % (h * 2);
      m.position.x = x - h;
      m.visible = true;
      m.scale.setScalar(warn ? 1 : 1.25);
    });
    const blink = warn && Math.floor(time * (k < 0.35 ? 12 : 6)) % 2 === 0;
    l.chevMat.color.set(warn ? (blink ? '#ffffff' : VIOLET) : GOLD);
    l.floor.color.set(warn ? VIOLET : GOLD);
    l.floor.opacity = warn ? 0.14 + 0.12 * (1 - k) : 0.32;
    l.wall.visible = !warn;
    l.wallMat.opacity = 0.05 + Math.random() * 0.06;
  }

  /** The plumb, its chains, its locks. `up`: you're up on the balconies. */
  private hang(b: Boss, up: boolean, time: number, dt: number): void {
    const n = b.normal!, on = n.act === 3 && b.mode !== 'dead' && b.mode !== 'dormant';
    this.plumb.visible = on;
    for (const l of this.lips) l.visible = on;
    // (Down out of the ceiling as the act begins)
    const coming = b.mode === 'phase' ? Math.max(0, 1 - b.t / 2.6) : 0;
    this.drop += (n.plumb - this.drop) * Math.min(1, dt * (b.mode === 'plumb' ? 60 : 9));
    this.sway = Math.max(0, this.sway - dt * 0.7);
    const at = plumbPoint(b), k = this.sway;
    this.plumb.position.set(at.x + Math.sin(time * 3) * k * 0.5, at.y + n.plumb - this.drop + coming * coming * 13, at.z + Math.cos(time * 2.6) * k * 0.5);
    this.plumb.rotation.set(Math.sin(time * 3) * k * 0.06, time * 0.15, Math.cos(time * 2.7) * k * 0.06);
    const left = locksLeft(b);
    this.plumbGlow.color.set(b.mode === 'plumb' ? '#ffffff' : left <= 1 && Math.floor(time * 6) % 2 ? '#ffffff' : left <= 2 ? GOLD : VIOLET);
    n.locks.forEach((l, i) => {
      const m = this.locks[i], live = on && l.hp > 0;
      if (m.g.visible && !live && on) this.sway = 1;
      m.g.visible = live;
      m.k += ((live && up ? 1 : 0) - m.k) * Math.min(1, dt * 6);
      // (Facing into the hall, out from its wall)
      const dx = this.room.centre.x - l.pos.x, dz = this.room.centre.z - l.pos.z;
      m.g.position.set(l.pos.x, l.pos.y + (l.flash > 0 ? Math.random() * 0.1 : 0), l.pos.z);
      m.g.rotation.y = Math.atan2(dx, dz);
      m.cage.scale.y = 1 - m.k * 0.95;
      m.cage.position.y = m.k * 0.72;
      m.ball.color.set(l.flash > 0 ? '#ffffff' : up ? (Math.floor(time * 5) % 2 ? '#fff4b0' : GOLD) : '#a06a30');
      m.halo.scale.setScalar(up ? 1 + Math.sin(time * 5) * 0.08 : 0.9);
      const c = this.chains[i];
      c.visible = live;
      if (!live) return;
      // A chain, sagging a little, from its lock up to the ring on top of the plumb
      const a = this.v.set(l.pos.x + Math.sign(dx) * 0.2, l.pos.y + 0.9, l.pos.z + Math.sign(dz) * 0.2).clone(), z = this.plumb.position.clone().setY(this.plumb.position.y + 7.4);
      for (let q = 0; q < LINKS; q++) {
        const f = q / (LINKS - 1), p = (h: number) => new THREE.Vector3().lerpVectors(a, z, h).setY(a.y + (z.y - a.y) * h - Math.sin(Math.PI * h) * 1.1);
        this.o.position.copy(p(f));
        this.o.up.set(0, 0, 1);
        this.o.quaternion.setFromUnitVectors(this.y, p(Math.min(1, f + 0.02)).sub(p(Math.max(0, f - 0.02))).normalize());
        this.o.rotateY((q % 2) * (Math.PI / 2));
        this.o.updateMatrix();
        c.setMatrixAt(q, this.o.matrix);
      }
      c.instanceMatrix.needsUpdate = true;
    });
  }

  /** `lined`: walls that'd bring a weight down on NORMAL, and where each weight is. `feet`: yours. */
  sync(b: Boss | null, boots: Vec3 | null, time: number, feet: Vec3, lined: readonly { dir: Vec3; from: Vec3 }[] = []): void {
    const n = b?.normal ?? null;
    const C = NORMAL.cine;
    const cine = !!n && b!.mode === 'intro' && n.cinematic;
    const t = b?.t ?? 0, dt = Math.min(0.1, Math.max(0, time - this.last));
    this.last = time;
    const c = this.room.centre, h = this.room.half, f = hallFloor(this.room);
    // The edge lights: on one at a time in its cinematic
    const lit = cine ? Math.max(0, Math.min(1, (t - C.lights[0]) / (C.lights[1] - C.lights[0]))) * this.strips.length : this.strips.length;
    const hot = !!b && (b.mode === 'phase' || b.mode === 'dazed' || b.mode === 'point' || !!n?.turning || (cine && !!n?.point));
    this.strips.forEach((m, i) => m.color.set(i < lit ? (hot ? GOLD : VIOLET) : '#2a2040'));
    for (const l of this.lanes) { l.g.visible = false; l.g.scale.set(1, 1, 1); }
    this.wallGlow.visible = false;
    if (n && b!.mode !== 'dead') {
      if (n.point && !n.turning) {
        // Pointing at a wall: the whole floor runs at it, and it lights up
        const d = n.point, k = cine ? 0.5 : 1 - Math.min(1, t / NORMAL.pointWarn), wide = NORMAL.bandWidth;
        for (let i = 0; i < 4; i++) {
          const l = this.lanes[i];
          this.lane(l, d, (Math.abs(d.x) > 0.5 ? c.z : c.x) + (i - 1.5) * wide * 1.15, f, false, k, time);
          l.wall.visible = false;
          l.floor.opacity = 0.1 + (1 - k) * 0.16;
          if (k < 0.35 && beat(time, 14) % 2) l.chevMat.color.set('#ffffff');
        }
        this.wallGlow.visible = true;
        this.wallGlow.position.set(c.x + d.x * (h - 0.15), c.y, c.z + d.z * (h - 0.15));
        this.wallGlow.rotation.y = Math.abs(d.x) > 0.5 ? Math.PI / 2 : 0;
        (this.wallGlow.material as THREE.MeshBasicMaterial).opacity = 0.12 + (1 - k) * 0.25 + Math.sin(time * 12) * 0.05;
      } else if (n.act === 3) {
        n.bands.slice(0, LANES).forEach((k: Band, i) => {
          const warn = k.warn > 0;
          this.lane(this.lanes[i], k.dir, k.across, k.lo, warn, warn ? k.warn / NORMAL.bandWarn : k.pull / NORMAL.bandPull, time);
        });
      } else {
        // In line: from the weight, through it, to the wall
        lined.slice(0, LANES).forEach((q, i) => {
          const l = this.lanes[i], alongX = Math.abs(q.dir.x) > 0.5;
          this.lane(l, q.dir, alongX ? q.from.z : q.from.x, f, false, 1, time * 0.35);
          l.g.scale.z = 0.34;
          l.wall.visible = false;
          l.floor.opacity = 0.05;
          l.chevMat.color.set(GOLD);
          const from = alongX ? (q.from.x - c.x) * q.dir.x : (q.from.z - c.z) * q.dir.z;
          for (const m of l.chevrons) m.visible = m.position.x > from + 2;
        });
      }
    }
    if (n) this.hang(b!, feet.y > f + LEDGE.top - 1, time, dt);
    // The Boots
    this.boots.visible = !!boots;
    this.bootsLight.intensity = boots ? 8 + Math.sin(time * 4) * 2 : 0;
    if (boots) {
      this.boots.position.set(boots.x, boots.y, boots.z);
      const pair = this.boots.getObjectByName('pair')!;
      pair.rotation.y = time * 1.6;
      pair.position.y = 0.9 + Math.sin(time * 2.5) * 0.15;
      this.bootsLight.position.set(boots.x, boots.y + 1.5, boots.z);
    }
  }
}
