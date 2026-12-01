// The arm cannon in the lower right. Drawn in its own pass (layer 1) so it never clips into walls.
import * as THREE from 'three';

export const VIEW_LAYER = 1;
const CHARGE_GLOW = new THREE.Color('#5fb4ff');

const REST = new THREE.Vector3(0.21, -0.2, -0.44);

export class ArmCannon {
  readonly root = new THREE.Group();
  private readonly gun = new THREE.Group();
  private readonly muzzle = new THREE.Object3D();
  private readonly flash: THREE.Mesh;
  private readonly chargeOrb: THREE.Mesh;
  private kick = 0;
  private flashTime = 0;
  private bobPhase = 0;
  private bobAmount = 0;
  private landDip = 0;
  /** The armour on his forearm: the weapon's main colour. */
  private readonly blue: THREE.MeshStandardMaterial;
  private readonly light: THREE.MeshStandardMaterial;
  /** The cannon itself: grey whatever the weapon (as in the 2D game); it glows while charging. */
  private readonly barrelMat: THREE.MeshStandardMaterial;

  constructor(camera: THREE.Camera) {
    const blue = (this.blue = new THREE.MeshStandardMaterial({ color: '#f28c28', roughness: 0.45, metalness: 0.25 }));
    const light = (this.light = new THREE.MeshStandardMaterial({ color: '#ffc070', roughness: 0.35, metalness: 0.3 }));
    const barrelMat = (this.barrelMat = new THREE.MeshStandardMaterial({ color: '#8a8fa8', roughness: 0.3, metalness: 0.5 }));
    const dark = new THREE.MeshStandardMaterial({ color: '#1a2440', roughness: 0.6 });

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.22, 16), blue);
    forearm.rotation.x = Math.PI / 2;
    forearm.position.set(0, 0, 0.12);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.07, 16), light);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, 0, 0.0);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.3, 16), barrelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0, -0.16);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 16), dark);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(0, 0, -0.31);
    this.gun.add(forearm, cuff, barrel, bore);

    this.muzzle.position.set(0, 0, -0.34);
    this.gun.add(this.muzzle);

    this.flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 12, 8),
      new THREE.MeshBasicMaterial({ color: '#fff6a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.flash.position.copy(this.muzzle.position);
    this.flash.visible = false;
    this.gun.add(this.flash);

    this.chargeOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 12, 8),
      new THREE.MeshBasicMaterial({ color: '#bff6ff', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.chargeOrb.position.copy(this.muzzle.position);
    this.chargeOrb.visible = false;
    this.gun.add(this.chargeOrb);

    this.root.add(this.gun);
    this.root.position.copy(REST);
    this.root.scale.setScalar(0.62);
    this.root.rotation.y = 0.06; // angled in a little toward the crosshair
    this.root.traverse((o) => o.layers.set(VIEW_LAYER));
    camera.add(this.root);
  }

  muzzleWorld(target: THREE.Vector3): THREE.Vector3 {
    return this.muzzle.getWorldPosition(target);
  }

  /** Recolours the arm for the equipped weapon, the classic way to show it. */
  setColors(main: string, light: string): void {
    this.blue.color.set(main);
    this.light.color.set(light);
  }

  /** Charging: the barrel glows, then flashes, faster at full charge (like the 2D game). */
  setCharge(level: number, held: number, time: number): void {
    const glow = this.barrelMat.emissive;
    if (held < 0.15) glow.set('#000000');
    else if (level === 0) glow.set('#000000').lerp(CHARGE_GLOW, Math.min(1, held / 0.5) * 0.5);
    else if (level === 1) glow.set(Math.floor(time * 10) % 2 ? '#5fb4ff' : '#1a4a8a');
    else glow.set(['#ffffff', '#7fffd4', '#ffd23f'][Math.floor(time * 20) % 3]);
    this.chargeOrb.visible = level > 0;
    this.chargeOrb.scale.setScalar(level === 2 ? 1.15 + Math.sin(time * 40) * 0.15 : 0.7);
  }

  fire(): void {
    this.kick = 1;
    this.flashTime = 0.06;
  }

  land(speed: number): void {
    this.landDip = Math.min(1, speed / 20);
  }

  update(dt: number, groundSpeed: number, grounded: boolean): void {
    this.kick = Math.max(0, this.kick - dt * 9);
    this.flashTime = Math.max(0, this.flashTime - dt);
    this.landDip = Math.max(0, this.landDip - dt * 5);

    const target = grounded ? Math.min(1, groundSpeed / 7) : 0;
    this.bobAmount += (target - this.bobAmount) * Math.min(1, dt * 10);
    this.bobPhase += dt * (6 + groundSpeed * 0.9);

    const k = this.kick * this.kick;
    this.root.position.set(
      REST.x + Math.cos(this.bobPhase) * 0.012 * this.bobAmount,
      REST.y - Math.abs(Math.sin(this.bobPhase)) * 0.018 * this.bobAmount - this.landDip * 0.05,
      REST.z + k * 0.07,
    );
    this.gun.rotation.x = k * 0.18;

    this.flash.visible = this.flashTime > 0;
    this.flash.scale.setScalar(1 + (0.06 - this.flashTime) * 12);
  }
}
