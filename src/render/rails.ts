// Rails to grind (src/game/grind.ts), drawn: steel tubes along their points, a highlight along the top, and posts
// down from them to whatever's under (or down into the dark, over a gap). SPLINE's own rail is drawn by
// src/render/spline.ts (it grows, glows and goes).
import * as THREE from 'three';
import type { Rail } from '../game/grind';

const R = 0.09;

export class RailMeshes {
  private readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly steel = new THREE.MeshStandardMaterial({ color: '#c8ccd4', roughness: 0.25, metalness: 0.9 });
  private readonly shine = new THREE.MeshBasicMaterial({ color: '#fff4e0' });

  constructor(scene: THREE.Object3D, rails: readonly Rail[]) {
    scene.add(this.root);
    for (const r of rails) {
      for (let i = 0; i + 1 < r.points.length; i++) {
        const a = new THREE.Vector3(r.points[i].x, r.points[i].y, r.points[i].z);
        const b = new THREE.Vector3(r.points[i + 1].x, r.points[i + 1].y, r.points[i + 1].z);
        const len = a.distanceTo(b);
        const geo = new THREE.CylinderGeometry(R, R, len, 10);
        this.geos.push(geo);
        const m = new THREE.Mesh(geo, this.steel);
        m.position.copy(a).add(b).multiplyScalar(0.5);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        m.castShadow = true;
        this.root.add(m);
        // A bright line along its top (where it's polished by grinding)
        const top = new THREE.Mesh(new THREE.BoxGeometry(0.03, len, 0.03), this.shine);
        this.geos.push(top.geometry);
        top.position.copy(m.position).add(new THREE.Vector3(0, R * 0.9, 0));
        top.quaternion.copy(m.quaternion);
        this.root.add(top);
        // A joint at each point
        const j = new THREE.Mesh(new THREE.SphereGeometry(R * 1.3, 10, 8), this.steel);
        this.geos.push(j.geometry);
        j.position.copy(a);
        this.root.add(j);
      }
    }
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const g of this.geos) g.dispose();
    this.steel.dispose();
    this.shine.dispose();
  }
}
