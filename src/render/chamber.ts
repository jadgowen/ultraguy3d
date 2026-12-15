// NORMAL's room, dressed (Mission 6): its gimbal hall.
//  - The gravity wells, two on each side wall: a dark housing, an iris that swirls violet, and burns gold and
//    white when it's primed; round it, a bank of steel spikes pointing into the room, inside a yellow hazard
//    frame. (In its cinematic the spikes grind out of the wall.) They go where the sim has them: a turn of
//    the hall swings them round the wall's middle.
//  - A primed well's reach, on the floor: a disc where NORMAL has to be for a pull to take it (gold when it is).
//  - Its gyro rings away from it: locking a well, a big ring turning round it with a bright node on it and a
//    lamp for each hit it can still take; flying home, out, or thrown at you, a ring spinning edge on.
//  - The pull: a beam of swirling light from the well to NORMAL as it's dragged across.
//  - Light strips along the room's twelve edges (in its cinematic they come on one at a time).
// The room only turns about X, so the side walls stay side walls: it's drawn in the world, not on the room's
// pivot, the wells placed each frame where the sim has them (it turns them with the room).
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { NORMAL, inReach, ringNode, wellSpots } from '../game/normal';
import type { RoomSpec } from '../game/turn';

const VIOLET = '#b080ff';
const GOLD = '#ffe060';

interface WellRig {
  side: number;
  /** Where it starts (before the sim has it). */
  pos: THREE.Vector3;
  iris: THREE.MeshBasicMaterial;
  swirl: THREE.Mesh;
  spikes: THREE.InstancedMesh;
  /** Each spike's place on the wall (in the bank's own frame). */
  spots: THREE.Vector2[];
  bank: THREE.Group;
  /** Its reach on the floor, while it's primed. */
  reach: THREE.Group;
  reachMat: THREE.MeshBasicMaterial;
  rimMat: THREE.MeshBasicMaterial;
}

interface RingRig {
  g: THREE.Group;
  torus: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  node: THREE.Mesh;
  lamps: THREE.Mesh[];
}

export class ChamberDressing {
  private readonly wells: WellRig[] = [];
  private readonly rings: RingRig[] = [];
  private readonly strips: THREE.MeshBasicMaterial[] = [];
  private readonly beam: THREE.Mesh;
  private readonly beamMat: THREE.MeshBasicMaterial;
  private readonly dummy = new THREE.Object3D();
  private readonly lampOn = new THREE.MeshBasicMaterial({ color: GOLD });
  private readonly lampOff = new THREE.MeshBasicMaterial({ color: '#3a2a50' });
  private readonly room: RoomSpec;

  constructor(scene: THREE.Object3D, room: RoomSpec) {
    this.room = room;
    const c = room.centre, h = room.half;
    const steel = new THREE.MeshStandardMaterial({ color: '#c8c0dc', metalness: 0.85, roughness: 0.25, flatShading: true });
    const housing = new THREE.MeshStandardMaterial({ color: '#1c1430', metalness: 0.7, roughness: 0.4 });
    const spikeGeo = new THREE.ConeGeometry(0.16, NORMAL.bankSpike, 4);
    spikeGeo.rotateX(Math.PI / 2); // along +z (into the room)
    spikeGeo.translate(0, 0, NORMAL.bankSpike / 2);
    for (const spot of wellSpots(room)) {
      const side = spot.side;
      const pos = new THREE.Vector3(c.x + side * (h - 0.02), spot.pos.y, spot.pos.z);
      const bank = new THREE.Group();
      bank.position.copy(pos);
      bank.lookAt(pos.x - side, pos.y, pos.z); // its +z into the room
      // The housing and iris
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.2, 8, 32), housing);
      ring.position.z = 0.1;
      const iris = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.85 });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 32), iris);
      disc.position.z = 0.06;
      const swirl = new THREE.Mesh(
        new THREE.RingGeometry(0.2, 0.9, 6, 1, 0, Math.PI * 1.4),
        new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      );
      swirl.position.z = 0.09;
      // The spike bank round it, inside a hazard frame
      const spots: THREE.Vector2[] = [];
      const r = NORMAL.bank;
      for (let y = -r; y <= r + 0.01; y += 0.65) for (let x = -r; x <= r + 0.01; x += 0.65) if (Math.hypot(x, y) > 1.5) spots.push(new THREE.Vector2(x, y));
      const spikes = new THREE.InstancedMesh(spikeGeo, steel, spots.length);
      spikes.frustumCulled = false;
      const frame = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.PlaneGeometry(r * 2 + 0.8, r * 2 + 0.8)),
        new THREE.LineBasicMaterial({ color: GOLD }),
      );
      frame.position.z = 0.04;
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(r * 2 + 0.6, r * 2 + 0.6), housing);
      plate.position.z = 0.02;
      bank.add(plate, frame, spikes, ring, disc, swirl);
      // Its reach on the floor: a faint disc and a bright rim
      const reach = new THREE.Group();
      const reachMat = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide });
      const rimMat = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
      const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 48), reachMat);
      const rim = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 96), rimMat);
      fill.rotation.x = rim.rotation.x = -Math.PI / 2;
      rim.position.y = 0.01;
      reach.add(fill, rim);
      reach.visible = false;
      scene.add(bank, reach);
      this.wells.push({ side, pos, iris, swirl, spikes, spots, bank, reach, reachMat, rimMat });
    }
    // Its rings, away from it
    for (let i = 0; i < this.wells.length; i++) {
      const g = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: VIOLET });
      const torus = new THREE.Mesh(new THREE.TorusGeometry(NORMAL.ringRadius, 0.06, 8, 64), mat);
      const lamps: THREE.Mesh[] = [];
      for (let k = 0; k < NORMAL.ringHp; k++) {
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), this.lampOn);
        const a = Math.PI / 2 + (k - 1) * 0.5;
        lamp.position.set(Math.cos(a) * NORMAL.ringRadius, Math.sin(a) * NORMAL.ringRadius, 0);
        torus.add(lamp);
        lamps.push(lamp);
      }
      g.add(torus);
      g.visible = false;
      const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), new THREE.MeshBasicMaterial({ color: GOLD }));
      node.visible = false;
      scene.add(g, node);
      this.rings.push({ g, torus, mat, node, lamps });
    }
    // The pull's beam
    this.beamMat = new THREE.MeshBasicMaterial({ color: VIOLET, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.1, 1, 12, 1, true), this.beamMat);
    this.beam.visible = false;
    scene.add(this.beam);
    // Light along the room's edges
    const o = h - 0.08;
    const edges: [THREE.Vector3, THREE.Vector3][] = [];
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      edges.push([new THREE.Vector3(-o, a * o, b * o), new THREE.Vector3(o, a * o, b * o)]);
      edges.push([new THREE.Vector3(a * o, -o, b * o), new THREE.Vector3(a * o, o, b * o)]);
      edges.push([new THREE.Vector3(a * o, b * o, -o), new THREE.Vector3(a * o, b * o, o)]);
    }
    for (const [a, b] of edges) {
      const mat = new THREE.MeshBasicMaterial({ color: VIOLET });
      const len = a.distanceTo(b);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, len), mat);
      strip.position.copy(a).add(b).multiplyScalar(0.5).add(new THREE.Vector3(c.x, c.y, c.z));
      strip.lookAt(new THREE.Vector3(c.x, c.y, c.z).add(b));
      scene.add(strip);
      this.strips.push(mat);
    }
  }

  sync(b: Boss | null, time: number): void {
    const n = b?.normal ?? null;
    const C = NORMAL.cine;
    const cine = !!n && b!.mode === 'intro' && n.cinematic;
    const t = b?.t ?? 0;
    // The edge lights: on one at a time in its cinematic, dark before the fight's begun the first time
    const lit = cine ? Math.max(0, Math.min(1, (t - C.lights[0]) / (C.lights[1] - C.lights[0]))) * this.strips.length : this.strips.length;
    this.strips.forEach((m, i) => {
      const on = i < lit;
      m.color.set(on ? (b?.mode === 'fortify' ? GOLD : VIOLET) : '#2a2040');
    });
    // The spikes: grinding out of the wall in its cinematic
    const out = cine ? Math.max(0.02, Math.min(1, (t - C.spikes[0]) / (C.spikes[1] - C.spikes[0]))) : 1;
    const floor = this.room.centre.y - this.room.half;
    this.wells.forEach((w, i) => {
      const well = n?.wells[i];
      // Where the sim has it (a turn swings it round the wall's middle)
      const at = well ? new THREE.Vector3(well.pos.x, well.pos.y, well.pos.z) : w.pos;
      w.bank.position.copy(at);
      w.bank.lookAt(at.x - w.side, at.y, at.z);
      w.spots.forEach((p, k) => {
        this.dummy.position.set(p.x, p.y, out < 1 ? (Math.random() - 0.5) * 0.02 : 0);
        this.dummy.scale.set(1, 1, out);
        this.dummy.updateMatrix();
        w.spikes.setMatrixAt(k, this.dummy.matrix);
      });
      w.spikes.instanceMatrix.needsUpdate = true;
      const primed = !!well && well.primed > 0;
      const pull = !!n && (b!.mode === 'pulled' || (b!.mode === 'pinned' && b!.t < 0.25)) && n.pin === i;
      w.iris.color.set(primed || pull ? (Math.floor(time * 10) % 2 ? '#ffffff' : GOLD) : VIOLET);
      w.swirl.rotation.z = time * (primed || pull ? 9 : 1.2) * (i ? -1 : 1);
      w.swirl.scale.setScalar(primed ? 1 + Math.sin(time * 12) * 0.08 : 1);
      // Primed: its reach, on the floor at NORMAL's middle height (gold with NORMAL in it)
      const dy = at.y - (floor + NORMAL.centreY);
      const rad = Math.sqrt(Math.max(0, NORMAL.wellReach * NORMAL.wellReach - dy * dy));
      w.reach.visible = primed && rad > 0.5 && !!b && b.mode !== 'dying' && b.mode !== 'dead';
      if (w.reach.visible) {
        const inside = inReach(b!, well!);
        w.reach.position.set(at.x, floor + 0.04, at.z);
        w.reach.scale.setScalar(rad);
        w.reachMat.color.set(inside ? GOLD : VIOLET);
        w.rimMat.color.set(inside ? GOLD : VIOLET);
        w.reachMat.opacity = (inside ? 0.24 : 0.14) + Math.sin(time * 6) * 0.04;
        w.rimMat.opacity = inside ? 1 : 0.8;
      }
    });
    // Its rings
    this.rings.forEach((r, i) => {
      const w = n?.wells[i];
      const g = w?.ring;
      r.node.visible = false;
      if (!w || !g || b!.mode === 'dead' || (g.state === 'home' && g.t >= NORMAL.ringFly)) {
        r.g.visible = false;
        return;
      }
      r.g.visible = true;
      if (g.state === 'lock') {
        const at = w.pos;
        r.g.position.set(at.x + w.normal.x * 0.3, at.y, at.z);
        r.g.rotation.set(0, Math.PI / 2, 0);
        r.torus.rotation.set(0, 0, -g.a + Math.PI / 2);
        r.g.scale.setScalar(1);
        r.mat.color.set(VIOLET);
        r.lamps.forEach((l, k) => (l.material = k < g.hp ? this.lampOn : this.lampOff));
        const node = ringNode(w);
        r.node.visible = true;
        r.node.position.set(node.x, node.y, node.z);
        r.node.rotation.set(time * 2, time * 3, 0);
        r.node.scale.setScalar(1 + Math.sin(time * 8) * 0.12);
      } else {
        // In flight: smaller, spinning edge on (a blade, thrown)
        r.g.position.set(g.pos.x, g.pos.y, g.pos.z);
        r.g.scale.setScalar(0.6);
        r.g.rotation.set(Math.PI / 2, 0, 0);
        r.torus.rotation.set(0, 0, time * (g.state === 'throw' ? 30 : 8));
        r.mat.color.set(g.state === 'throw' ? GOLD : VIOLET);
      }
    });
    // The pull
    this.beam.visible = false;
    if (n && b && (b.mode === 'pulled' || (b.mode === 'pinned' && b.t < 0.25)) && n.pin >= 0) {
      const wp = n.wells[n.pin].pos;
      const from = new THREE.Vector3(wp.x, wp.y, wp.z);
      const to = new THREE.Vector3(b.pos.x, b.pos.y + (b.mode === 'pulled' ? 1 : 0), b.pos.z);
      const d = to.clone().sub(from);
      const len = d.length();
      if (len > 0.3) {
        this.beam.visible = true;
        this.beam.position.copy(from).addScaledVector(d, 0.5);
        this.beam.scale.set(1, len, 1);
        this.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
        this.beamMat.opacity = 0.3 + Math.random() * 0.3;
      }
    }
  }
}
