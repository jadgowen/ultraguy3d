// Rails to grind (src/game/grind.ts), drawn: steel tubes along their points, a highlight along the top, and posts
// down from them to whatever's under (or down into the dark, over a gap). SPLINE's circuit, and its
// own line, are drawn by src/render/spline.ts.
import * as THREE from 'three';
import { GRIND, type Rail } from '../game/grind';

/** Its radius (thick: easy to see, easy to land on), and its tube sat just under the line you ride (its top). */
const R = GRIND.radius;
const DROP = R - 0.05;

export class RailMeshes {
  private readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly steel = new THREE.MeshStandardMaterial({ color: '#c8ccd4', roughness: 0.25, metalness: 0.9 });
  private readonly shine = new THREE.MeshBasicMaterial({ color: '#fff4e0' });
  /** Each rail's own group (a culled one's shown and hidden: src/render/nightline.ts). */
  private readonly groups = new Map<Rail, THREE.Group>();

  constructor(private readonly scene: THREE.Object3D, rails: readonly Rail[]) {
    scene.add(this.root);
    for (const r of rails) {
      const group = new THREE.Group();
      this.root.add(group);
      this.groups.set(r, group);
      for (let i = 0; i + 1 < r.points.length; i++) {
        const a = new THREE.Vector3(r.points[i].x, r.points[i].y - DROP, r.points[i].z);
        const b = new THREE.Vector3(r.points[i + 1].x, r.points[i + 1].y - DROP, r.points[i + 1].z);
        const len = a.distanceTo(b);
        const geo = new THREE.CylinderGeometry(R, R, len, 14);
        this.geos.push(geo);
        const m = new THREE.Mesh(geo, this.steel);
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        m.castShadow = true;
        group.add(m);
        // A bright line along its top (where it's polished by grinding)
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.06, len, 0.05), this.shine);
        this.geos.push(top.geometry);
        top.position.copy(m.position).add(new THREE.Vector3(0, R * 0.95, 0));
        top.quaternion.copy(m.quaternion);
        group.add(top);
        // A joint at each point
        const j = new THREE.Mesh(new THREE.SphereGeometry(R * 1.3, 10, 8), this.steel);
        this.geos.push(j.geometry);
        j.position.copy(a);
        group.add(j);
      }
    }
  }

  show(r: Rail, on: boolean): void {
    const g = this.groups.get(r);
    if (g) g.visible = on;
  }

  /** All of them in the scene, or out of it (SPLINE's fight: they're all behind you, and there are thousands). */
  present(on: boolean): void {
    if (on === !!this.root.parent) return;
    if (on) this.scene.add(this.root);
    else this.root.removeFromParent();
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const g of this.geos) g.dispose();
    this.steel.dispose();
    this.shine.dispose();
  }
}
