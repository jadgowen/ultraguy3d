// Turning rooms, drawn (Mission 6): each room's blocks hang off a pivot at its middle, and the pivot turns
// through every turn the room has made (and the one going on). The sim turns the boxes themselves only at
// the end of a turn; the meshes stay where the level built them, so the pivot's turn is the whole story.
// Plus the switches on the walls: a ring with an arrow showing which way the room will go. And the gravity
// pads: a gold panel on a face, glowing while its face is a wall (walk into it), a square sinking into it
// over and over; dim on the floor and the ceiling. A pad's turn tips the room about where you stand (the
// sim's pivot), not its middle: you stay put and the wall comes down under you.
import * as THREE from 'three';
import type { Block } from '../game/level';
import type { PadSpec, RoomState, SwitchSpec } from '../game/turn';

const AXES = { x: new THREE.Vector3(1, 0, 0), z: new THREE.Vector3(0, 0, 1) };

/** Where a turning room's things are, part way through its turn (`k`, 0..1), from where they were: null if it isn't. */
export function turnNow(r: RoomState, k: number, out = new THREE.Matrix4()): THREE.Matrix4 | null {
  const t = r.turning;
  if (!t) return null;
  const x = t.pivot ?? r.spec.centre;
  return out.makeRotationAxis(AXES[t.axis], (t.dir * Math.PI * k) / 2).multiply(new THREE.Matrix4().makeTranslation(-x.x, -x.y, -x.z)).premultiply(new THREE.Matrix4().makeTranslation(x.x, x.y, x.z));
}

interface PadMesh {
  mesh: THREE.Group;
  fill: THREE.MeshBasicMaterial;
  frame: THREE.MeshBasicMaterial;
  sink: THREE.Mesh;
}

interface RoomMesh {
  pivot: THREE.Group;
  switches: { mesh: THREE.Group; mat: THREE.MeshBasicMaterial; spec: SwitchSpec }[];
  pads: PadMesh[];
}

export class RoomMeshes {
  private readonly rooms: RoomMesh[] = [];
  private readonly q = new THREE.Quaternion();
  private readonly step = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();

  constructor(root: THREE.Object3D, states: readonly RoomState[]) {
    for (const r of states) {
      const pivot = new THREE.Group();
      const c = r.spec.centre;
      pivot.position.set(c.x, c.y, c.z);
      root.add(pivot);
      // The room's meshes move under the pivot (keeping where they are)
      const mine: THREE.Object3D[] = [];
      root.traverse((o) => {
        const b = o.userData.block as Block | undefined;
        if (b?.room === r.spec.id) mine.push(o);
      });
      for (const o of mine) pivot.attach(o);
      const switches = r.switches.map((s) => {
        const { mesh, mat } = switchMesh(s.spec);
        mesh.position.set(s.spec.pos.x - c.x, s.spec.pos.y - c.y, s.spec.pos.z - c.z);
        pivot.add(mesh);
        return { mesh, mat, spec: s.spec };
      });
      const pads = r.pads.map((p) => {
        const m = padMesh(p.spec);
        m.mesh.position.sub(new THREE.Vector3(c.x, c.y, c.z));
        pivot.add(m.mesh);
        return m;
      });
      // A light inside, so you can see the switches
      const light = new THREE.PointLight('#d8b0ff', 12, r.spec.half * 3);
      pivot.add(light);
      this.rooms.push({ pivot, switches, pads });
    }
  }

  /** A room's pivot, to hang things off. */
  pivotOf(states: readonly RoomState[], id: string): THREE.Object3D | undefined {
    return this.rooms[states.findIndex((r) => r.spec.id === id)]?.pivot;
  }

  /** `lined`: the walls (which way they are) that'd bring a weight down on NORMAL. `live`: can this room be turned now (its switches glow)? `progress`: how far through its turn (0..1). */
  sync(states: readonly RoomState[], live: (r: RoomState) => boolean, progress: (r: RoomState) => number, time: number, lined: readonly { x: number; z: number }[] = []): void {
    states.forEach((r, i) => {
      const m = this.rooms[i];
      if (!m) return;
      const on = live(r);
      // Every turn so far, each about the world's axes (so each one goes on the left)
      this.q.identity();
      for (const t of r.turns) {
        this.step.setFromAxisAngle(AXES[t.axis], (t.dir * Math.PI) / 2);
        this.q.premultiply(this.step);
      }
      const c = r.spec.centre;
      m.pivot.position.set(c.x, c.y, c.z);
      if (r.turning) {
        this.step.setFromAxisAngle(AXES[r.turning.axis], (r.turning.dir * Math.PI * progress(r)) / 2);
        this.q.premultiply(this.step);
        // A pad's: about where you stand (the middle goes round that)
        const x = r.turning.pivot;
        if (x) m.pivot.position.copy(this.v.set(c.x - x.x, c.y - x.y, c.z - x.z).applyQuaternion(this.step)).add(this.v.set(x.x, x.y, x.z));
      }
      m.pivot.quaternion.copy(this.q);
      r.pads.forEach((p, i) => {
        const k = m.pads[i];
        const wall = Math.abs(p.normal.y) < 0.5 && on;
        const beat = (time * 1.2 + i * 0.37) % 1;
        const hot = wall && lined.some((d) => d.x === -Math.round(p.normal.x) && d.z === -Math.round(p.normal.z)), blink = hot && Math.floor(time * 6) % 2 === 0;
        k.mesh.visible = !r.spec.id.startsWith('arena') || on || !!r.turning;
        k.fill.color.set(hot ? '#ffffff' : wall ? '#ffc830' : '#5a4a90');
        k.fill.opacity = hot ? 0.55 : wall ? 0.3 + Math.sin(time * 4) * 0.06 : 0.14;
        k.frame.color.set(blink ? '#ffffff' : wall ? '#ffe070' : '#7a68b0');
        k.sink.visible = wall;
        k.sink.scale.set(1 - beat * 0.75, 1 - beat * 0.75, 1);
        (k.sink.material as THREE.MeshBasicMaterial).opacity = (1 - beat) * 0.8;
      });
      for (const s of m.switches) {
        s.mat.color.set(on ? (Math.floor(time * 3) % 2 ? '#ffe060' : '#ffb020') : r.turning ? '#ffffff' : '#4a4060');
        s.mesh.scale.setScalar(on ? 1 + Math.sin(time * 5) * 0.05 : 1);
      }
    });
  }
}

/**
 * A gravity pad: a panel on the face, a frame round it, and a square inside that sinks into it over and over
 * (made lying flat, its local +Y the face's normal, then stood on the face).
 */
function padMesh(p: PadSpec): PadMesh {
  const b = p.box, n = p.normal;
  const size = { x: b.max.x - b.min.x, y: b.max.y - b.min.y, z: b.max.z - b.min.z };
  // The panel's two sides, across the face (whichever two of x, y, z it isn't thin in)
  const [w, d] = Math.abs(n.x) > 0.5 ? [size.y, size.z] : Math.abs(n.y) > 0.5 ? [size.x, size.z] : [size.x, size.y];
  const g = new THREE.Group();
  const fill = new THREE.MeshBasicMaterial({ color: '#ffc830', transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
  const frame = new THREE.MeshBasicMaterial({ color: '#ffe070' });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, d), fill);
  panel.rotation.x = -Math.PI / 2;
  panel.position.y = 0.02;
  g.add(panel);
  const bar = 0.12;
  for (const [x, z, bw, bd] of [[0, -d / 2, w, bar], [0, d / 2, w, bar], [-w / 2, 0, bar, d], [w / 2, 0, bar, d]]) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.05, bd), frame);
    e.position.set(x, 0.03, z);
    g.add(e);
  }
  const sink = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 0.9, d * 0.9),
    new THREE.MeshBasicMaterial({ color: '#fff0a0', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }),
  );
  sink.rotation.x = -Math.PI / 2;
  sink.position.y = 0.04;
  g.add(sink);
  // On the face: in the middle of the box, on its wall side, local +Y along the normal
  const up = new THREE.Vector3(n.x, n.y, n.z);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
  g.position.set((b.min.x + b.max.x) / 2 - n.x * 0.05, (b.min.y + b.max.y) / 2 - n.y * 0.05, (b.min.z + b.max.z) / 2 - n.z * 0.05);
  return { mesh: g, fill, frame, sink };
}

/** A round target on the wall, with a curved arrow round it showing which way it turns the room. */
function switchMesh(s: SwitchSpec): { mesh: THREE.Group; mat: THREE.MeshBasicMaterial } {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: '#ffb020' });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 24), new THREE.MeshStandardMaterial({ color: '#2a2440', metalness: 0.6, roughness: 0.4 }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 6, 24), mat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.07;
  const bull = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.12, 16), mat);
  bull.position.y = 0.06;
  // The arrow: an arc and a head, showing the way the room's side walls will go
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 4, 16, Math.PI * 1.2), mat);
  arc.rotation.x = Math.PI / 2;
  arc.position.y = 0.08;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 8), mat);
  const a = Math.PI * 1.2;
  head.position.set(Math.cos(a) * 0.62, 0.08, -Math.sin(a) * 0.62);
  head.rotation.set(0, 0, Math.PI / 2);
  head.rotation.y = a;
  const arrow = new THREE.Group();
  arrow.add(arc, head);
  if (s.dir < 0) arrow.scale.x = -1;
  g.add(plate, ring, bull, arrow);
  // Stand it up off the wall: its local +Y along the wall's normal
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(s.normal.x, s.normal.y, s.normal.z));
  return { mesh: g, mat };
}
