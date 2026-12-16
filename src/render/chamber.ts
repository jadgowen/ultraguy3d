// NORMAL's hall, dressed (Mission 6).
//  - Light strips along the hall's twelve edges (in its cinematic they come on one at a time), and round the
//    balconies' lips.
//  - Its bands: a lane of light the length of the hall, chevrons in it pointing the way down's going to be.
//    Warning: they creep and blink, violet; pulling: gold, racing, the lane standing up as a wall of streaks.
//    In its cinematic it points at each wall in turn and that wall's lane lights up, one by one.
//  - The Gravity Boots, dropped in the middle of the floor half way through: a gold pair, turning over a
//    ring, a column of light over them.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { type Band, CINE_WALLS, LEDGE, NORMAL } from '../game/normal';
import type { RoomSpec } from '../game/turn';

const VIOLET = '#b080ff';
const GOLD = '#ffe060';
const LANES = 4;
const CHEVRONS = 10;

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

  constructor(scene: THREE.Object3D, room: RoomSpec) {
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
    // And round the balconies' lips (west, north, south)
    const d = LEDGE.depth, ly = LEDGE.top - h;
    edges.push([new THREE.Vector3(-h + d, ly, -h), new THREE.Vector3(-h + d, ly, h)]);
    edges.push([new THREE.Vector3(-h + d, ly, -h + d), new THREE.Vector3(h - 3, ly, -h + d)]);
    edges.push([new THREE.Vector3(-h + d, ly, h - d), new THREE.Vector3(h - 3, ly, h - d)]);
    for (const [a, b] of edges) {
      const len = a.distanceTo(b);
      const mat = new THREE.MeshBasicMaterial({ color: VIOLET });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, len), mat);
      strip.position.copy(a).add(b).multiplyScalar(0.5).add(new THREE.Vector3(c.x, c.y, c.z));
      strip.lookAt(new THREE.Vector3(c.x, c.y, c.z).add(b));
      scene.add(strip);
      this.strips.push(mat);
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
      m.scale.setScalar(warn ? 1 : 1.25);
    });
    const blink = warn && Math.floor(time * (k < 0.35 ? 12 : 6)) % 2 === 0;
    l.chevMat.color.set(warn ? (blink ? '#ffffff' : VIOLET) : GOLD);
    l.floor.color.set(warn ? VIOLET : GOLD);
    l.floor.opacity = warn ? 0.14 + 0.12 * (1 - k) : 0.32;
    l.wall.visible = !warn;
    l.wallMat.opacity = 0.05 + Math.random() * 0.06;
  }

  sync(b: Boss | null, boots: Vec3 | null, time: number): void {
    const n = b?.normal ?? null;
    const C = NORMAL.cine;
    const cine = !!n && b!.mode === 'intro' && n.cinematic;
    const t = b?.t ?? 0;
    // The edge lights: on one at a time in its cinematic
    const lit = cine ? Math.max(0, Math.min(1, (t - C.lights[0]) / (C.lights[1] - C.lights[0]))) * this.strips.length : this.strips.length;
    const hot = !!b && (b.mode === 'phase' || b.mode === 'stuck');
    this.strips.forEach((m, i) => m.color.set(i < lit ? (hot ? GOLD : VIOLET) : '#2a2040'));
    // Its bands
    for (const l of this.lanes) l.g.visible = false;
    if (n && b!.mode !== 'dead') {
      const f = this.room.centre.y - this.room.half;
      if (cine && t >= C.sweep[0] && t < C.sweep[1]) {
        // Pointing at each wall in turn: that wall's lane, down the middle of the hall
        const each = (C.sweep[1] - C.sweep[0]) / CINE_WALLS.length;
        const i = Math.min(3, Math.floor((t - C.sweep[0]) / each));
        const k = ((t - C.sweep[0]) % each) / each;
        const d = CINE_WALLS[i];
        this.lane(this.lanes[0], d, Math.abs(d.x) > 0.5 ? this.room.centre.z : this.room.centre.x, f, k < 0.55, k, time);
      } else {
        n.bands.slice(0, LANES).forEach((k: Band, i) => {
          const warn = k.warn > 0;
          const frac = warn ? k.warn / NORMAL.bandWarn[0] : k.pull / NORMAL.bandPull;
          this.lane(this.lanes[i], k.dir, k.across, k.lo, warn, frac, time);
        });
      }
    }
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
