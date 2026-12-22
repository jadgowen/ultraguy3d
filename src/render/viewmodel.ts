// The arm cannon in the lower right. Drawn in its own pass (layer 1) so it never clips into walls.
// With the Edge Blade his left hand comes up into view with its hilt for a cut, the blade lit out of it: the
// same three strokes he makes in third person (two diagonals and an overhead), a wind-up, a lunge, and the
// blade's trail; the cannon dips out of its way.
import * as THREE from 'three';
import { type SuitLook, paintSuit } from './skins';
import { BLADE, type BladeState } from '../game/blade';
import { TOOLS } from '../game/tools';
import { ChargeSwirl } from './blasts';
import { CUT_OUT, CUTS, HILT_REST, SwordTrail, cutLength } from './kit';
import { PlasmaBlade } from './plasma';
import { throb } from './calm';

export const VIEW_LAYER = 1;
const HEAT_GLOW = new THREE.Color('#ff6a1a');

const REST = new THREE.Vector3(0.21, -0.2, -0.44);
/**
 * The cuts as you see them (in the view's own space: +x right, +y up, -z ahead): where his left fist is and
 * which way the blade points as each stroke starts and ends. The timing is the third-person cut's (CUTS).
 * Down from the top right to the bottom left; down from the top left to the bottom right; and the overhead,
 * wound up over and behind your head (out of sight), then down through the middle.
 */
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const FP_CUTS = [
  { fist: [v3(0.16, -0.06, -0.42), v3(-0.24, -0.3, -0.4)], blade: [v3(0.55, 0.78, -0.3), v3(-0.62, -0.55, -0.55)] },
  { fist: [v3(-0.24, -0.03, -0.42), v3(0.14, -0.31, -0.42)], blade: [v3(-0.55, 0.78, -0.3), v3(0.6, -0.5, -0.6)] },
  { fist: [v3(-0.06, 0.1, -0.22), v3(-0.03, -0.18, -0.5)], blade: [v3(0, 0.55, 0.85), v3(0, -0.8, -0.6)] },
].map((c) => ({ fist: c.fist, blade: c.blade.map((d) => d.normalize()) }));
/** At rest his fist is down out of sight; wound up for a lunge, back by his side, the blade over his shoulder;
 *  lunging, straight ahead. The shoulder the gauntlet runs back to. */
const REST_FIST = v3(-0.3, -0.62, -0.25);
const WIND_FIST = v3(-0.32, -0.3, -0.18);
const WIND_BLADE = v3(-0.4, 0.75, 0.3).normalize();
const LUNGE_FIST = v3(0.0, -0.22, -0.5);
const LUNGE_BLADE = v3(0.05, -0.05, -1).normalize();
const SHOULDER = v3(-0.32, -0.5, 0.15);
const easeIO = (k: number) => k * k * (3 - 2 * k);
/** Turns direction `a` toward `b` by `k`. */
function slerpDir(a: THREE.Vector3, b: THREE.Vector3, k: number): THREE.Vector3 {
  const q = new THREE.Quaternion().setFromUnitVectors(a.clone().normalize(), b.clone().normalize());
  return a.clone().normalize().applyQuaternion(new THREE.Quaternion().slerp(q, k));
}
const approachZero = (x: number, by: number) => Math.max(0, x - by);
/** The heat gauge's lights: cool cyan, then orange, then red. */
const LED = [new THREE.Color('#38d8ff'), new THREE.Color('#38d8ff'), new THREE.Color('#ffb020'), new THREE.Color('#ff6a1a'), new THREE.Color('#ff2a10')];
/** How long a look over the cannon takes (s), and how long standing still before he does it on his own. */
export const INSPECT = { time: 2.4, idle: 9 };

/** A damped spring toward zero (or a target): kicked by impulses, it settles with a wobble. */
export class Spring {
  x = 0;
  v = 0;
  constructor(private readonly k: number, private readonly damping: number) {}
  kick(by: number): void {
    this.v += by;
  }
  step(dt: number, target = 0): number {
    // (in small steps: a stiff spring and a long frame shouldn't blow up)
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    const c = 2 * Math.sqrt(this.k) * this.damping;
    for (let i = 0; i < n; i++) {
      this.v += (-this.k * (this.x - target) - c * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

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
  /** Recoil: springs that each shot knocks (back, up, a little sideways and round), which settle with a wobble. */
  private readonly recoil = { z: new Spring(260, 0.55), pitch: new Spring(220, 0.5), yaw: new Spring(200, 0.5), roll: new Spring(180, 0.5) };
  /** Sway: the cannon trails a moment behind the view as you turn, and leans as you strafe. */
  private readonly sway = { x: new Spring(90, 0.8), y: new Spring(90, 0.8), roll: new Spring(70, 0.8) };
  private lastYaw: number | null = null;
  private lastPitch = 0;
  /** The detail: barrel slide, heat fins, the heat gauge on top, a core window, vent flaps. */
  private readonly slide = new THREE.Group();
  private readonly finMat: THREE.MeshStandardMaterial;
  private readonly coreMat: THREE.MeshStandardMaterial;
  private readonly leds: THREE.MeshStandardMaterial[] = [];
  private readonly flaps: THREE.Object3D[] = [];
  private coreGlow = 0;
  private overheated = false;
  /** Overheated, the cannon drops and turns to vent: 0..1, eased. */
  private vent = 0;
  private readonly steamMat = new THREE.MeshBasicMaterial({ color: '#f2f4f8', transparent: true, opacity: 0, depthWrite: false });
  private steamWait = 0;
  /** OVERDRIVE: red-hot, and it shakes with the power. */
  private overdrive = false;
  /** Inspect: turned up to look it over (T, D-pad down, or on its own after a while standing still). */
  private inspectT = -1;
  private idle = 0;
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
  /** The Edge Blade: his left hand (a shoulder to turn it about, a gauntlet, a fist), the hilt in it, the blade
   *  out of that, and its trail. */
  private readonly hand = new THREE.Group();
  private readonly fist = new THREE.Group();
  private readonly hilt = new THREE.Group();
  private readonly bladeTip = new THREE.Object3D();
  private readonly plasma = new PlasmaBlade(0.95, 0.035);
  readonly trail = new SwordTrail(TOOLS.edgeBlade.colour);
  private lastBlade = HILT_REST.clone();
  private lastFist = REST_FIST.clone();
  private handW = 0;
  private shownOn = true;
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
    this.gun.add(forearm, cuff, this.slide);
    // The barrel, its rings and its mouth ride a slide that snaps back with each shot
    this.slide.add(barrel, bore);
    const ringGeo = new THREE.TorusGeometry(0.083, 0.008, 6, 24);
    for (const z of [-0.07, -0.25]) {
      const ring = new THREE.Mesh(ringGeo, dark);
      ring.position.z = z;
      this.slide.add(ring);
    }
    // Heat fins round the back of the barrel: dark steel that glows orange, then red, as it heats
    const finMat = (this.finMat = new THREE.MeshStandardMaterial({ color: '#3a3e4a', roughness: 0.35, metalness: 0.7 }));
    const finGeo = new THREE.BoxGeometry(0.012, 0.045, 0.1);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      if (Math.abs(Math.sin(a) - 1) < 0.2) continue; // (none on top, where the gauge is)
      const fin = new THREE.Mesh(finGeo, finMat);
      fin.position.set(Math.cos(a) * 0.098, Math.sin(a) * 0.098, -0.05);
      fin.rotation.z = a - Math.PI / 2;
      this.gun.add(fin);
    }
    // A window down the side of the barrel onto its core: the weapon's light, flaring as it fires
    const coreMat = (this.coreMat = new THREE.MeshStandardMaterial({ color: '#202838', emissive: '#7fd0ff', emissiveIntensity: 0.6, roughness: 0.2 }));
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.16), coreMat);
    core.position.set(-0.078, 0.012, -0.17);
    this.slide.add(core);
    // The heat gauge along the top of the forearm: five lights that fill cyan, orange, red
    const ledGeo = new THREE.BoxGeometry(0.022, 0.012, 0.026);
    const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.014, 0.19), dark);
    gauge.position.set(0, 0.078, 0.06);
    this.gun.add(gauge);
    for (let i = 0; i < 5; i++) {
      const m = new THREE.MeshStandardMaterial({ color: '#10141c', emissive: '#000000', roughness: 0.3 });
      const led = new THREE.Mesh(ledGeo, m);
      led.position.set(0, 0.087, 0.13 - i * 0.034);
      this.gun.add(led);
      this.leds.push(m);
    }
    // Two vent flaps on top of the barrel, hinged at the back: they lift to let the heat out
    for (const x of [-0.03, 0.03]) {
      const hinge = new THREE.Group();
      hinge.position.set(x, 0.07, -0.08);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.008, 0.1), light);
      flap.position.z = -0.05;
      hinge.add(flap);
      this.slide.add(hinge);
      this.flaps.push(hinge);
    }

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

    // The Edge Blade: his left gauntlet and fist, and the hilt (a grip, a guard, an emitter that glows)
    const gunmetal = new THREE.MeshStandardMaterial({ color: '#4a4652', roughness: 0.3, metalness: 0.8 });
    this.ventMat = new THREE.MeshStandardMaterial({ color: '#ffd0d4', emissive: TOOLS.edgeBlade.colour, emissiveIntensity: 0.6, roughness: 0.3 });
    const cyl = (r0: number, r1: number, h: number, mat: THREE.Material, y: number) => {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 14), mat);
      c.position.y = y;
      return c;
    };
    const gauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.26, 14), blue);
    gauntlet.rotation.x = Math.PI / 2;
    gauntlet.position.z = 0.14; // (back along the arm from the fist)
    const knuckles = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.07), light);
    this.fist.add(gauntlet, knuckles);
    this.hilt.add(
      cyl(0.016, 0.016, 0.16, dark, 0),
      cyl(0.022, 0.019, 0.03, gunmetal, -0.09),
      new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.038), gunmetal).translateY(0.078),
      cyl(0.02, 0.024, 0.04, gunmetal, 0.11),
      cyl(0.014, 0.014, 0.01, this.ventMat, 0.133),
    );
    this.plasma.root.position.y = 0.135;
    this.bladeTip.position.y = 0.135 + 0.95;
    this.hilt.add(this.plasma.root, this.bladeTip);
    this.hilt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), HILT_REST);
    this.fist.add(this.hilt);
    this.hand.add(this.fist);
    this.hand.visible = false;

    // The smoke: a few puffs, used over and over; the spark: a flicker of hot light at the mouth
    const puff = new THREE.SphereGeometry(0.03, 8, 6);
    for (let i = 0; i < 24; i++) {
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
    this.hand.traverse((o) => o.layers.set(VIEW_LAYER));
    this.trail.mesh.layers.set(VIEW_LAYER);
    camera.add(this.root, this.hand, this.trail.mesh);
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
    this.overheated = overheated;
    const glow = this.barrelMat.emissive;
    if (this.overdrive) glow.set('#ff3010').multiplyScalar(0.55 + 0.25 * throb(time, 30));
    else if (overheated) glow.set(Math.floor(time * 8) % 2 ? '#ff2a10' : '#601000');
    else if (heat < 0.25) glow.set('#000000');
    else glow.set('#000000').lerp(HEAT_GLOW, ((heat - 0.25) / 0.75) * 0.9);
    // The fins: from dark steel through orange to red-hot (and past white-hot in OVERDRIVE: it blooms)
    const f = this.overdrive ? 1.4 : overheated ? 1 : Math.max(0, (heat - 0.15) / 0.85);
    this.finMat.emissive.set('#000000').lerp(HEAT_GLOW, Math.min(1, f));
    this.finMat.emissiveIntensity = f * 1.6;
    // The gauge: a light per fifth of the heat; overheated, they all blink red; OVERDRIVE, all red, steady
    this.leds.forEach((m, i) => {
      const lit = this.overdrive || (overheated ? Math.floor(time * 8) % 2 === 0 : heat > i / 5 + 0.02);
      m.emissive.copy(this.overdrive || overheated ? LED[4] : LED[i]);
      m.emissiveIntensity = lit ? 2.2 : 0;
    });
  }

  /** OVERDRIVE on or off: red-hot, shaking with power. */
  setOverdrive(on: boolean): void {
    this.overdrive = on;
  }

  /** Looks the cannon over (a press, or on its own when he's been standing still a while). */
  inspect(): void {
    if (this.inspectT < 0 && !this.overheated) this.inspectT = 0;
  }

  /** A shot: the cannon kicks and flashes; a charged one flashes blue, bigger, and throws a ring off. A
   *  `colour` flashes that instead (the Viewport Gun's shots: bigger, a ring off them too). */
  fire(level = 0, colour?: string): void {
    this.kick = 1;
    this.inspectT = -1;
    this.idle = 0;
    // Recoil: a charged shot or a blast kicks much harder; in OVERDRIVE, lighter but rattling fast
    const big = level === 2 ? 2.6 : level === 1 || colour ? 1.7 : this.overdrive ? 0.65 : 1;
    const r = () => Math.random() * 2 - 1;
    this.recoil.z.kick(1.1 * big);
    this.recoil.pitch.kick((5 + r()) * big);
    this.recoil.yaw.kick(r() * 2.2 * big);
    this.recoil.roll.kick(r() * 3 * big);
    this.coreGlow = Math.min(1.6, this.coreGlow + 0.5 * big);
    this.flashLength = this.flashTime = level || colour ? 0.1 : 0.06;
    this.flashSize = level === 2 ? 2.4 : level === 1 || colour ? 1.6 : 1;
    this.flashMat.color.set(colour ?? (level ? '#9fdcff' : '#fff6a0'));
    (this.burst.material as THREE.MeshBasicMaterial).color.set(colour ?? '#7fc8ff');
    if (colour) this.burstTime = 0.15;
    if (level) this.burstTime = level === 2 ? 0.3 : 0.2;
  }

  /** Whether the view's arms are drawn at all (first person, and in play): the cannon, the blade hand, its trail. */
  set shown(on: boolean) {
    this.root.visible = on;
    this.shownOn = on;
  }

  get shown(): boolean {
    return this.shownOn;
  }

  /** Whether he has the Edge Blade, and what it's doing. */
  setBlade(has: boolean, state: BladeState | null): void {
    this.blade = has ? state : null;
  }

  /** Rested and ready to cut again: the vents flare. */
  bladeReady(): void {
    this.readyFlash = 0.25;
  }

  /** A cut: his left hand comes up and makes it. */
  swing(combo: number): void {
    this.swingT = 0;
    this.combo = combo;
  }

  land(speed: number): void {
    this.landDip = Math.min(1, speed / 20);
  }

  update(dt: number, groundSpeed: number, grounded: boolean, side = 0, still = false): void {
    this.kick = Math.max(0, this.kick - dt * 9);
    // Turning: the cannon lags behind the view a little, and comes round after it
    const cam = this.root.parent;
    let turnX = 0, turnY = 0;
    if (cam && dt > 0) {
      if (this.lastYaw !== null) {
        let dy = cam.rotation.y - this.lastYaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        turnX = Math.max(-0.06, Math.min(0.06, -dy * 0.35));
        turnY = Math.max(-0.05, Math.min(0.05, (cam.rotation.x - this.lastPitch) * 0.35));
      }
      this.lastYaw = cam.rotation.y;
      this.lastPitch = cam.rotation.x;
    }
    const sx = this.sway.x.step(dt, turnX);
    const sy = this.sway.y.step(dt, turnY);
    const sroll = this.sway.roll.step(dt, Math.max(-1, Math.min(1, side / 7)) * -0.09 - turnX * 1.5);
    const rback = this.recoil.z.step(dt), rp = this.recoil.pitch.step(dt), ryaw = this.recoil.yaw.step(dt), rroll = this.recoil.roll.step(dt);
    // Overheated: it drops and turns over to vent; the flaps lift and steam pours out
    const ventTo = this.overheated && !this.overdrive ? 1 : 0;
    this.vent += (ventTo - this.vent) * Math.min(1, dt * (ventTo ? 7 : 9));
    for (const f of this.flaps) f.rotation.x = this.vent * 0.9;
    this.stepSteam(dt);
    // The core window: the weapon's light, flaring with each shot and fading back
    this.coreGlow = Math.max(0, this.coreGlow - dt * 3);
    this.coreMat.emissiveIntensity = this.overdrive ? 2.4 : 0.5 + this.coreGlow * 1.8;
    if (this.overdrive) this.coreMat.emissive.set('#ff3a20');
    else this.coreMat.emissive.copy(this.light.color);
    // Standing still a while, he looks it over on his own
    this.idle = still && grounded ? this.idle + dt : 0;
    if (this.idle > INSPECT.idle) {
      this.idle = -INSPECT.idle * 1.5; // (then not again for a good while)
      this.inspect();
    }
    this.flashTime = Math.max(0, this.flashTime - dt);
    this.landDip = Math.max(0, this.landDip - dt * 5);

    const target = grounded ? Math.min(1, groundSpeed / 7) : 0;
    this.bobAmount += (target - this.bobAmount) * Math.min(1, dt * 10);
    this.bobPhase += dt * (6 + groundSpeed * 0.9);

    const k = this.kick * this.kick;
    this.slide.position.z = k * 0.06; // (the barrel snaps back on its slide)
    const shake = this.overdrive ? 0.004 : 0;
    this.root.position.set(
      REST.x + Math.cos(this.bobPhase) * 0.012 * this.bobAmount + sx * 0.5 + (Math.random() - 0.5) * shake,
      REST.y - Math.abs(Math.sin(this.bobPhase)) * 0.018 * this.bobAmount - this.landDip * 0.05 + sy * 0.5 - this.vent * 0.07 + (Math.random() - 0.5) * shake,
      REST.z + rback * 0.012,
    );
    this.gun.rotation.set(rp * 0.012 + sy * 1.2 + this.vent * 0.25, ryaw * 0.012 - sx * 1.5 + this.vent * 0.35, rroll * 0.012 + sroll + this.vent * 0.9);
    this.stepInspect(dt);

    // The Edge Blade: his left hand comes up and makes the cut (two diagonals, then the overhead), winds back for
    // a lunge and drives it straight ahead; the cannon dips out of the way meanwhile
    this.swingT += dt;
    const b = this.blade;
    const c = CUTS[Math.min(2, this.combo)];
    const len = cutLength(c);
    const cut = b && b.lunge <= 0 ? (this.swingT < len ? 1 : Math.max(0, 1 - (this.swingT - len) / CUT_OUT)) : 0;
    const held = b && b.lunge <= 0 ? Math.max(0, Math.min(1, (b.held - 0.12) / 0.4)) : 0;
    const lunge = b && b.lunge > 0 ? 1 : 0;
    this.handW = Math.max(cut, held, lunge, approachZero(this.handW, dt * 7));
    this.hand.visible = this.shownOn && !!b && this.handW > 0.01;
    // Where the fist and blade are in this cut (from where the last one left them, through its wind-up and stroke)
    let fist = REST_FIST.clone(), blade = HILT_REST.clone();
    if (cut > 0) {
      const f = FP_CUTS[Math.min(2, this.combo)];
      if (this.swingT < c.wind) {
        const k = easeIO(this.swingT / c.wind);
        fist = this.lastFist.clone().lerp(f.fist[0], k);
        blade = slerpDir(this.lastBlade, f.blade[0], k);
      } else {
        const k = easeIO(Math.min(1, (this.swingT - c.wind) / c.slash));
        fist = f.fist[0].clone().lerp(f.fist[1], k);
        blade = slerpDir(f.blade[0], f.blade[1], k);
        if (k >= 1) {
          this.lastFist.copy(fist);
          this.lastBlade.copy(blade);
        }
      }
    } else {
      this.lastFist.copy(REST_FIST);
      this.lastBlade.copy(HILT_REST);
    }
    if (held > 0) {
      fist.lerp(WIND_FIST, held);
      blade = slerpDir(blade, WIND_BLADE, held);
    }
    if (lunge > 0) {
      fist.copy(LUNGE_FIST);
      blade.copy(LUNGE_BLADE);
    }
    const w = this.handW;
    this.fist.position.copy(REST_FIST.clone().lerp(fist, w));
    // The gauntlet runs back from the fist toward his shoulder
    const along = this.fist.position.clone().sub(SHOULDER).normalize();
    this.fist.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), along);
    // The hilt: turned (in the fist's frame) so the blade points where the cut wants it
    const want = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), slerpDir(HILT_REST, blade, w));
    this.hilt.quaternion.copy(this.fist.quaternion.clone().invert().multiply(want));
    // The cannon dips down and right, out of the blade's way
    const away = Math.max(cut, lunge) * 0.8;
    this.root.position.x += 0.05 * away;
    this.root.position.y -= 0.12 * away;
    this.gun.rotation.x -= 0.35 * away;
    this.gun.rotation.z -= 0.25 * away;
    const on = !!b && (cut > 0.3 || held > 0 || lunge > 0);
    const heat = b ? Math.max(this.swingT < c.wind + c.slash ? 1 : 0, lunge, held) : 0;
    this.readyFlash = Math.max(0, this.readyFlash - dt);
    const rest = b && b.cool > 0 ? 1 - b.cool / (BLADE.cooldown + BLADE.lungeTime) : 1;
    this.ventMat.emissiveIntensity = this.readyFlash > 0 ? 2.5 : b && b.cool > 0 ? 0.1 + 0.4 * rest : on ? 2.5 : 0.6;
    this.plasma.update(dt, on, heat, performance.now() / 1000);
    // The trail, in the view's own space
    this.hand.updateMatrix();
    this.fist.updateMatrix();
    this.hilt.updateMatrix();
    const local = (o: THREE.Object3D) => {
      const m = new THREE.Matrix4();
      for (let p: THREE.Object3D | null = o; p && p !== this.hand.parent; p = p.parent) m.premultiply(p.matrix);
      return new THREE.Vector3().setFromMatrixPosition(m);
    };
    this.trail.update(performance.now() / 1000, this.plasma.lit && this.hand.visible, local(this.plasma.root), local(this.bladeTip));
    if (!this.shownOn) this.trail.mesh.visible = false;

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

  /** Inspect: up and turned to show its side, round to show the other, a look down the barrel, and back. */
  private stepInspect(dt: number): void {
    if (this.inspectT < 0) return;
    if (this.overheated) {
      this.inspectT = -1;
      return;
    }
    this.inspectT += dt;
    const t = this.inspectT / INSPECT.time;
    if (t >= 1) {
      this.inspectT = -1;
      return;
    }
    const ease = (a: number) => a * a * (3 - 2 * a);
    const env = ease(Math.min(1, t / 0.15)) * ease(Math.min(1, (1 - t) / 0.18)); // in and out
    const turn = ease(Math.max(0, Math.min(1, (t - 0.3) / 0.25))); // over to the other side
    const peek = Math.sin(Math.max(0, Math.min(1, (t - 0.62) / 0.2)) * Math.PI); // a look down its length
    this.root.position.x += env * -0.07;
    this.root.position.y += env * 0.06;
    this.root.position.z += env * 0.05;
    this.gun.rotation.x += env * (0.35 + peek * 0.2);
    this.gun.rotation.y += env * (0.9 - turn * 1.3 - peek * 0.25);
    this.gun.rotation.z += env * (-0.5 + turn * 1.6);
  }

  /** Venting: puffs of steam off the flaps, rising and spreading. */
  private stepSteam(dt: number): void {
    this.steamWait -= dt;
    if (this.vent > 0.5 && this.steamWait <= 0) {
      this.steamWait = 0.05;
      const p = this.smoke.find((q) => !q.mesh.visible);
      if (p) {
        p.age = 0;
        p.life = 0.6 + Math.random() * 0.4;
        p.drift.set((Math.random() - 0.5) * 0.12, 0.22 + Math.random() * 0.1, (Math.random() - 0.5) * 0.08);
        p.mesh.position.set((Math.random() - 0.5) * 0.06, 0.08, -0.1 - Math.random() * 0.1);
        (p.mesh.material as THREE.MeshBasicMaterial).color.copy(this.steamMat.color);
        p.mesh.userData.steam = true;
        p.mesh.visible = true;
      }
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
        (p.mesh.material as THREE.MeshBasicMaterial).color.copy(this.smokeMat.color);
        p.mesh.userData.steam = false;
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
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = (p.mesh.userData.steam ? 0.3 : 0.32) * Math.min(1, t * 6) * (1 - t);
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
