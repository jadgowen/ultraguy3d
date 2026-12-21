// A miniboss's force field (src/game/miniboss.ts): a wall of orange light all the way round its ground, rising
// up out of the floor when it starts (and sinking when it's done), bands of light running up it, brightest at the
// floor where a glowing ring marks its foot.
import * as THREE from 'three';
import { MINI, type MinibossSpec } from '../game/miniboss';

function stripes(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,140,60,0)');
  grad.addColorStop(0.75, 'rgba(255,140,60,0.35)');
  grad.addColorStop(1, 'rgba(255,220,160,0.9)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 128);
  g.fillStyle = 'rgba(255,200,120,0.5)';
  for (let y = 0; y < 128; y += 16) g.fillRect(0, y, 16, 3);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

export class MinibossField {
  private readonly wall: THREE.Mesh;
  private readonly foot: THREE.Mesh;
  private readonly tex = stripes();
  private up = 0;

  constructor(parent: THREE.Object3D, spec: MinibossSpec) {
    const h = MINI.height;
    const geo = new THREE.CylinderGeometry(spec.radius, spec.radius, h, 64, 1, true).translate(0, h / 2, 0);
    this.tex.repeat.set(Math.round(spec.radius * 6), 1);
    this.wall = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ff8a3a' }));
    this.foot = new THREE.Mesh(
      new THREE.RingGeometry(spec.radius - 0.3, spec.radius + 0.3, 64).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffb060', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    this.wall.position.set(spec.at.x, spec.at.y, spec.at.z);
    this.foot.position.set(spec.at.x, spec.at.y + 0.04, spec.at.z);
    this.wall.visible = this.foot.visible = false;
    this.wall.renderOrder = this.foot.renderOrder = 5;
    parent.add(this.wall, this.foot);
  }

  /** `on`: the field's up. */
  update(on: boolean, dt: number, time: number): void {
    this.up += ((on ? 1 : 0) - this.up) * Math.min(1, dt * (on ? 5 : 2.5));
    const k = this.up;
    const show = k > 0.01;
    this.wall.visible = this.foot.visible = show;
    if (!show) return;
    this.wall.scale.y = Math.max(0.01, k);
    (this.wall.material as THREE.MeshBasicMaterial).opacity = 0.55 * k + Math.sin(time * 7) * 0.05;
    (this.foot.material as THREE.MeshBasicMaterial).opacity = 0.8 * k;
    this.tex.offset.y = -time * 0.35;
  }
}
