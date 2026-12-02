// Turning rooms, drawn (Mission 6): each room's blocks hang off a pivot at its middle, and the pivot turns
// through every turn the room has made (and the one going on). The sim turns the boxes themselves only at
// the end of a turn; the meshes stay where the level built them, so the pivot's turn is the whole story.
// Plus the switches on the walls: a ring with an arrow showing which way the room will go.
import * as THREE from 'three';
import type { Block } from '../game/level';
import type { RoomState, SwitchSpec } from '../game/turn';

const AXES = { x: new THREE.Vector3(1, 0, 0), z: new THREE.Vector3(0, 0, 1) };

interface RoomMesh {
  pivot: THREE.Group;
  switches: { mesh: THREE.Group; mat: THREE.MeshBasicMaterial; spec: SwitchSpec }[];
}

export class RoomMeshes {
  private readonly rooms: RoomMesh[] = [];
  private readonly q = new THREE.Quaternion();
  private readonly step = new THREE.Quaternion();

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
      // A light inside, so you can see the switches
      const light = new THREE.PointLight('#d8b0ff', 12, r.spec.half * 3);
      pivot.add(light);
      this.rooms.push({ pivot, switches });
    }
  }

  /** `live`: can this room be turned now (its switches glow)? `progress`: how far through its turn (0..1). */
  sync(states: readonly RoomState[], live: (r: RoomState) => boolean, progress: (r: RoomState) => number, time: number): void {
    states.forEach((r, i) => {
      const m = this.rooms[i];
      if (!m) return;
      // Every turn so far, each about the world's axes (so each one goes on the left)
      this.q.identity();
      for (const t of r.turns) {
        this.step.setFromAxisAngle(AXES[t.axis], (t.dir * Math.PI) / 2);
        this.q.premultiply(this.step);
      }
      if (r.turning) {
        this.step.setFromAxisAngle(AXES[r.turning.axis], (r.turning.dir * Math.PI * progress(r)) / 2);
        this.q.premultiply(this.step);
      }
      m.pivot.quaternion.copy(this.q);
      const on = live(r);
      for (const s of m.switches) {
        s.mat.color.set(on ? (Math.floor(time * 3) % 2 ? '#ffe060' : '#ffb020') : r.turning ? '#ffffff' : '#4a4060');
        s.mesh.scale.setScalar(on ? 1 + Math.sin(time * 5) * 0.05 : 1);
      }
    });
  }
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
