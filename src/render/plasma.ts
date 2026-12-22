// The Edge Blade as he wields it: a blade of plasma out of the Ultra Blaster's muzzle (EDGE's edge, in his
// cannon). Ignites for a cut, a wind-up or a lunge, and goes out after. Shared by the third-person kit
// and the first-person arm cannon.
import * as THREE from 'three';
import { TOOLS } from '../game/tools';
import { beat, throb } from './calm';

const RED = TOOLS.edgeBlade.colour;

export class PlasmaBlade {
  /** Its base is at the origin; it runs along +Y. Place and turn it so +Y is out of the muzzle. */
  readonly root = new THREE.Group();
  private readonly beam = new THREE.Group();
  private readonly core: THREE.MeshBasicMaterial;
  private readonly glow: THREE.MeshBasicMaterial;
  private readonly halo: THREE.MeshBasicMaterial;
  /** How far out it is, 0..1. */
  private out = 0;

  constructor(length: number, radius: number) {
    const add = (r0: number, r1: number, mat: THREE.MeshBasicMaterial) => {
      const geo = new THREE.CylinderGeometry(r1, r0, length, 12, 1, true);
      geo.translate(0, length / 2, 0);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = false;
      this.beam.add(m);
      return m;
    };
    const blend = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide } as const;
    this.core = new THREE.MeshBasicMaterial({ color: '#fff4f4', ...blend });
    this.glow = new THREE.MeshBasicMaterial({ color: RED, opacity: 0.75, ...blend });
    this.halo = new THREE.MeshBasicMaterial({ color: RED, opacity: 0.25, ...blend });
    add(radius * 0.45, radius * 0.25, this.core);
    add(radius, radius * 0.55, this.glow);
    add(radius * 1.9, radius * 1.1, this.halo);
    // A rounded tip
    const tip = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.8, 10, 6), this.glow);
    tip.position.y = length;
    this.beam.add(tip);
    this.root.add(this.beam);
    this.root.visible = false;
  }

  /**
   * `on`: it should be out. `heat` 0..1 brightens and thickens it (mid-cut, charged for a lunge).
   * It shoots out fast and goes out a little slower, flickering.
   */
  update(dt: number, on: boolean, heat: number, time: number): void {
    this.out = on ? Math.min(1, this.out + dt * 16) : Math.max(0, this.out - dt * 7);
    this.root.visible = this.out > 0.01;
    if (!this.root.visible) return;
    const flicker = 1 + throb(time, 70) * 0.06 + (Math.random() - 0.5) * 0.08;
    const thick = (1 + heat * 0.35) * flicker;
    this.beam.scale.set(thick, Math.max(0.01, this.out), thick);
    this.core.opacity = 0.95;
    this.glow.opacity = 0.6 + heat * 0.35;
    this.halo.opacity = 0.18 + heat * 0.25;
    this.glow.color.set(heat > 0.95 && beat(time, 16) % 2 ? '#ffffff' : RED);
  }

  /** Whether it's out at all. */
  get lit(): boolean {
    return this.root.visible;
  }
}
