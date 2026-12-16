// The arm cannon in the lower right. Drawn in its own pass (layer 1) so it never clips into walls.
// With the Edge Blade it's bigger (a housing round the barrel, an emitter at its mouth) and swings a
// plasma blade out of the muzzle: three cuts, a wind-up, a lunge.
import * as THREE from 'three';
import { type SuitLook, paintSuit } from './skins';
import { BLADE, type BladeState } from '../game/blade';
import { TOOLS } from '../game/tools';
import { ChargeSwirl } from './blasts';
import { PlasmaBlade } from './plasma';

export const VIEW_LAYER = 1;
const HEAT_GLOW = new THREE.Color('#ff6a1a');

const REST = new THREE.Vector3(0.21, -0.2, -0.44);

export class ArmCannon {
  readonly root = new THREE.Group();
  private readonly gun = new THREE.Group();
  private readonly muzzle = new THREE.Object3D();
  private readonly flash: THREE.Mesh;
  private readonly flashMat: THREE.MeshBasicMaterial;
  /** Motes of light drawn in to the muzzle while charging. */
  private readonly swirl = new ChargeSwirl(0.34, 0.02, 0.42, 64, true);
  /** A charged shot's ring of light, thrown off the muzzle as it goes. */
  private readonly burst: THREE.Mesh;
  private kick = 0;
  private flashTime = 0;
  private flashLength = 0.06;
  private flashSize = 1;
  private burstTime = 0;
  private bobPhase = 0;
  private bobAmount = 0;
  private landDip = 0;
  /** The armour on his forearm: the weapon's main colour. */
  private readonly blue: THREE.MeshStandardMaterial;
  private readonly light: THREE.MeshStandardMaterial;
  /** The cannon itself: grey whatever the weapon (as in the 2D game); it glows while charging. */
  private readonly barrelMat: THREE.MeshStandardMaterial;
  /** The Edge Blade's housing and emitter, and its plasma. */
  private readonly edge = new THREE.Group();
  private readonly plasma = new PlasmaBlade(1.5, 0.05);
  private blade: BladeState | null = null;
  private swingT = 99;
  private combo = 0;
  /** The vents: dim while the blade rests between strings, a flare when it's ready. */
  private readonly ventMat: THREE.MeshStandardMaterial;
  private readyFlash = 0;
  /** Broken (CLIP's glitch got into it, after Mission 7): smoke curling off the muzzle, and now and then a spark. */
  private broken = false;
  private readonly smoke: { mesh: THREE.Mesh; age: number; life: number; drift: THREE.Vector3 }[] = [];
  private readonly smokeMat = new THREE.MeshBasicMaterial({ color: '#9a9aa4', transparent: true, opacity: 0, depthWrite: false });
  private smokeWait = 0;
  private readonly spark: THREE.Mesh;
  private sparkTime = 0;
  private sparkWait = 1;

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

    this.flashMat = new THREE.MeshBasicMaterial({ color: '#fff6a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.flash = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), this.flashMat);
    this.flash.position.copy(this.muzzle.position);
    this.flash.visible = false;
    this.gun.add(this.flash);

    this.swirl.root.position.copy(this.muzzle.position);
    this.swirl.root.position.z -= 0.06; // just off the mouth (its glow shows over the barrel)
    this.gun.add(this.swirl.root);
    this.burst = new THREE.Mesh(
      new THREE.TorusGeometry(0.1, 0.012, 6, 32),
      new THREE.MeshBasicMaterial({ color: '#7fc8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.burst.position.copy(this.muzzle.position);
    this.burst.visible = false;
    this.gun.add(this.burst);

    // The Edge Blade: a gunmetal housing with glowing vents round the barrel, a collar with prongs at the mouth
    const gunmetal = new THREE.MeshStandardMaterial({ color: '#4a4652', roughness: 0.3, metalness: 0.8 });
    const red = (this.ventMat = new THREE.MeshStandardMaterial({ color: TOOLS.edgeBlade.colour, emissive: TOOLS.edgeBlade.colour, emissiveIntensity: 0.6, roughness: 0.4 }));
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.115, 0.2, 16), gunmetal);
    housing.rotation.x = Math.PI / 2;
    housing.position.z = -0.14;
    this.edge.add(housing);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.16), red);
      vent.position.set(Math.cos(a) * 0.112, Math.sin(a) * 0.112, -0.14);
      this.edge.add(vent);
    }
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 20), red);
    collar.position.z = -0.3;
    this.edge.add(collar);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.08), gunmetal);
      prong.position.set(Math.cos(a) * 0.085, Math.sin(a) * 0.085, -0.34);
      this.edge.add(prong);
    }
    this.edge.visible = false;
    this.plasma.root.position.copy(this.muzzle.position);
    this.plasma.root.rotation.x = -Math.PI / 2; // out of the muzzle
    this.gun.add(this.edge, this.plasma.root);

    // The smoke: a few puffs, used over and over; the spark: a flicker of hot light at the mouth
    const puff = new THREE.SphereGeometry(0.03, 8, 6);
    for (let i = 0; i < 14; i++) {
      const mesh = new THREE.Mesh(puff, this.smokeMat.clone());
      mesh.visible = false;
      this.gun.add(mesh);
      this.smoke.push({ mesh, age: 0, life: 0, drift: new THREE.Vector3() });
    }
    this.spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.035, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.spark.position.copy(this.muzzle.position);
    this.spark.visible = false;
    this.gun.add(this.spark);

    this.root.add(this.gun);
    this.root.position.copy(REST);
    this.root.scale.setScalar(0.62);
    this.root.rotation.y = 0.06; // angled in a little toward the crosshair
    this.root.traverse((o) => o.layers.set(VIEW_LAYER));
    camera.add(this.root);
  }

  /** It's broken (smoking) or not. */
  setBroken(on: boolean): void {
    this.broken = on;
  }

  muzzleWorld(target: THREE.Vector3): THREE.Vector3 {
    return this.muzzle.getWorldPosition(target);
  }

  /** Recolours the arm for the equipped weapon, the classic way to show it. */
  setColors(main: string, light: string, look: Partial<SuitLook> = {}): void {
    paintSuit(this.blue, this.light, { ...look, main, light });
  }

  /** Charging: the barrel glows, then flashes, faster at full charge (like the 2D game); light swirls in. */
  /** The blaster's heat: the barrel glows orange to red as it heats; overheated, it blinks red while it vents. */
  setHeat(heat: number, overheated: boolean, time: number, dt = 0): void {
    this.swirl.update(dt, 0, 0, time);
    const glow = this.barrelMat.emissive;
    if (overheated) glow.set(Math.floor(time * 8) % 2 ? '#ff2a10' : '#601000');
    else if (heat < 0.25) glow.set('#000000');
    else glow.set('#000000').lerp(HEAT_GLOW, ((heat - 0.25) / 0.75) * 0.9);
  }

  /** A shot: the cannon kicks and flashes; a charged one flashes blue, bigger, and throws a ring off. A
   *  `colour` flashes that instead (the Viewport Gun's shots: bigger, a ring off them too). */
  fire(level = 0, colour?: string): void {
    this.kick = 1;
    this.flashLength = this.flashTime = level || colour ? 0.1 : 0.06;
    this.flashSize = level === 2 ? 2.4 : level === 1 || colour ? 1.6 : 1;
    this.flashMat.color.set(colour ?? (level ? '#9fdcff' : '#fff6a0'));
    (this.burst.material as THREE.MeshBasicMaterial).color.set(colour ?? '#7fc8ff');
    if (colour) this.burstTime = 0.15;
    if (level) this.burstTime = level === 2 ? 0.3 : 0.2;
  }

  /** Whether he has the Edge Blade (the bigger cannon), and what it's doing. */
  setBlade(has: boolean, state: BladeState | null): void {
    this.edge.visible = has;
    this.blade = has ? state : null;
  }

  /** Rested and ready to cut again: the vents flare. */
  bladeReady(): void {
    this.readyFlash = 0.25;
  }

  /** A cut: the plasma ignites and the cannon sweeps it across. */
  swing(combo: number): void {
    this.swingT = 0;
    this.combo = combo;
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
    this.gun.rotation.set(k * 0.18, 0, 0);

    // The plasma blade: cuts sweep the cannon across the view (right to left, back, then down from overhead)
    this.swingT += dt;
    const b = this.blade;
    const sweep = 0.26, hold = 0.18, back = 0.15;
    let cut = 0;
    if (b) {
      if (this.swingT < sweep + hold) cut = 1;
      else if (this.swingT < sweep + hold + back) cut = 1 - (this.swingT - sweep - hold) / back;
    }
    const e = 1 - (1 - Math.min(1, this.swingT / sweep)) ** 3;
    // Every cut a level cleave across the view: right to left, back, then a wider one with weight in it
    const dir = this.combo === 1 ? -1 : 1;
    const big = this.combo === 2 ? 1.35 : 1;
    const ry = dir * (-0.5 * big + e * 1.6 * big) + (dir < 0 ? 0.6 : 0);
    const rz = 0.3 * dir;
    const rx = 0.08;
    const px = -0.08 * e * big;
    const pz = 0;
    const held = b && b.lunge <= 0 ? Math.max(0, Math.min(1, (b.held - 0.12) / 0.4)) : 0;
    const lunge = b && b.lunge > 0 ? 1 : 0;
    this.gun.rotation.x += rx * cut + 0.45 * held + 0.05 * lunge;
    this.gun.rotation.y += ry * cut + 0.25 * held + 0.3 * lunge;
    this.gun.rotation.z += rz * cut - 0.3 * held;
    this.root.position.x += px * cut - 0.06 * lunge;
    this.root.position.z += pz * cut + 0.06 * held - 0.1 * lunge;
    const on = !!b && (cut > 0.3 || held > 0 || lunge > 0);
    const heat = b ? Math.max(this.swingT < sweep ? 1 : 0, lunge, held) : 0;
    this.readyFlash = Math.max(0, this.readyFlash - dt);
    const rest = b && b.cool > 0 ? 1 - b.cool / (BLADE.cooldown + BLADE.lungeTime) : 1;
    this.ventMat.emissiveIntensity = this.readyFlash > 0 ? 2.2 : b && b.cool > 0 ? 0.05 + 0.35 * rest : 0.6;
    this.plasma.update(dt, on, heat, performance.now() / 1000);

    this.stepSmoke(dt);

    this.flash.visible = this.flashTime > 0;
    this.flash.scale.setScalar(this.flashSize * (1 + (this.flashLength - this.flashTime) * 12));
    this.burstTime = Math.max(0, this.burstTime - dt);
    this.burst.visible = this.burstTime > 0;
    if (this.burstTime > 0) {
      const t = 1 - this.burstTime / 0.3;
      this.burst.scale.setScalar(1 + t * 4);
      this.burst.position.z = this.muzzle.position.z - t * 0.25;
      (this.burst.material as THREE.MeshBasicMaterial).opacity = this.burstTime / 0.3;
    }
  }

  /** Broken: a puff off the muzzle every so often, rising, swelling and thinning; a spark now and then. */
  private stepSmoke(dt: number): void {
    this.smokeWait -= dt;
    if (this.broken && this.smokeWait <= 0) {
      this.smokeWait = 0.12 + Math.random() * 0.12;
      const p = this.smoke.find((q) => !q.mesh.visible);
      if (p) {
        p.age = 0;
        p.life = 1.4 + Math.random() * 0.8;
        p.drift.set((Math.random() - 0.5) * 0.04, 0.09 + Math.random() * 0.05, 0.03 + Math.random() * 0.03);
        p.mesh.position.set(this.muzzle.position.x + (Math.random() - 0.5) * 0.03, this.muzzle.position.y + 0.03, this.muzzle.position.z + 0.02);
        p.mesh.visible = true;
      }
    }
    for (const p of this.smoke) {
      if (!p.mesh.visible) continue;
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.addScaledVector(p.drift, dt);
      p.drift.x += Math.sin(p.age * 3 + p.life * 7) * dt * 0.03; // (it curls)
      p.mesh.scale.setScalar(0.6 + t * 2.4);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.32 * Math.min(1, t * 6) * (1 - t);
    }
    this.sparkWait -= dt;
    this.sparkTime = Math.max(0, this.sparkTime - dt);
    if (this.broken && this.sparkWait <= 0) {
      this.sparkWait = 1.2 + Math.random() * 2.2;
      this.sparkTime = 0.09;
    }
    this.spark.visible = this.sparkTime > 0;
    if (this.spark.visible) this.spark.scale.setScalar(0.5 + Math.random());
  }
}
