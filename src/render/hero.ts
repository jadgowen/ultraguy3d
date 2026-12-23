// Ultraguy himself, for the third-person view. HeroModel plays the rigged model from
// public/models/hero.glb (see docs/models.md and animator.ts) once it has loaded, and SimpleHero
// (below) until then, if it can't load, or with ?model=simple in the address.
//
// SimpleHero: orange armour in the 2D game's colours, a helmet with
// a glowing visor, and the arm cannon on his right arm, which points where you aim. Animated in
// code: run, jump, double jump, slide, firing kick, the charge glow, blinking after a hit, falling
// when he's beaten. Built facing -Z with his feet at the origin, like the enemies. His right
// shoulder and cannon match THIRD_ARM in sim.ts, so shots leave the muzzle you see.
import { type Heat, heatGlow } from './heatGlow';
import * as THREE from 'three';
import { type SuitLook, paintSuit } from './skins';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HeroRig } from './animator';
import type { ToolId } from '../game/tools';
import { HeroKit, type KitState, type Landmarks, NO_KIT } from './kit';
import { beat } from './calm';

export interface HeroPose {
  pos: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
  /** Ground speed, m/s. */
  speed: number;
  grounded: boolean;
  /** Vertical speed (rising > 0). */
  vy: number;
  sliding: boolean;
  /** Charge level 0..2 and seconds held. */
  chargeLevel: number;
  charge: number;
  /** Seconds since he went down (0 while alive). */
  downFor: number;
  /** Drawn this frame (false while blinking after a hit). */
  shown: boolean;
  time: number;
  /** His tools, and what he's doing with them. */
  kit?: KitState;
  /** On a rail: the way he's going (a yaw), and how low he's kneeling (0..1: the boost is 1). */
  grind?: GrindPose;
  /** His ground velocity (world), for which way he runs: ahead, to a side, backwards. */
  move?: { x: number; z: number };
}

export interface GrindPose {
  yaw: number;
  crouch: number;
}

/** Where the simple model's parts are, for the kit (see the shapes below). */
const SIMPLE_MARKS: Landmarks = {
  head: { x: 0, y: 1.66, z: 0 },
  headR: 0.18,
  visorY: 1.66,
  visorHalfW: 0.14,
  visorH: 0.08,
  visorZ: -0.2,
  visorR: 0,
  chest: { x: 0, y: 1.21, z: 0 },
  chestSize: [0.52, 0.5, 0.32],
  shoulder: { x: 0.33, y: 1.44, z: 0 },
  foreArmL: { x: -0.36, y: 1.15, z: 0 },
  fistL: { x: -0.36, y: 0.98, z: 0 },
  muzzle: { x: 0.36, y: 0.54, z: 0 },
  barrel: { x: 0.36, y: 0.7, z: 0 },
  barrelR: 0.085,
  boot: { x: -0.14, y: 0.08, z: -0.05 },
  bootSize: [0.22, 0.12, 0.32],
  ankleY: 0.16,
  belt: { x: 0, y: 0.88, z: 0 },
  beltSize: [0.42, 0.26],
};

const CHARGE_GLOW = new THREE.Color('#5fb4ff');

export class SimpleHero {
  readonly root = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly cannon = new THREE.Group();
  private readonly flash: THREE.Mesh;
  private readonly main: THREE.MeshStandardMaterial;
  private readonly light: THREE.MeshStandardMaterial;
  private readonly barrel: THREE.MeshStandardMaterial;
  private phase = 0;
  private kick = 0;
  /** The blaster's heat (the barrel glows with it). */
  heat: Heat = { heat: 0, overheated: false, overdrive: false, time: 0 };
  private flashTime = 0;
  readonly kit: HeroKit;

  constructor(scene: THREE.Object3D) {
    // The 2D game's Ultraguy: orange armour, dark purple suit, mint visor, grey cannon
    this.main = new THREE.MeshStandardMaterial({ color: '#f28c28', roughness: 0.45, metalness: 0.25 });
    this.light = new THREE.MeshStandardMaterial({ color: '#ffc070', roughness: 0.35, metalness: 0.3 });
    this.barrel = new THREE.MeshStandardMaterial({ color: '#8a8fa8', roughness: 0.3, metalness: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: '#2b2540', roughness: 0.6 });
    const visor = new THREE.MeshStandardMaterial({ color: '#5ef0c8', emissive: '#2aa088', emissiveIntensity: 1.2 });
    const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      return mesh;
    };

    // Legs hang from the hips: thigh, shin and a chunky boot
    for (const [leg, x] of [[this.legL, -0.14], [this.legR, 0.14]] as const) {
      leg.position.set(x, 0, 0);
      leg.add(box(0.17, 0.42, 0.2, this.main, 0, -0.22, 0));
      leg.add(box(0.19, 0.3, 0.22, this.light, 0, -0.58, 0));
      leg.add(box(0.22, 0.12, 0.32, this.light, 0, -0.78, -0.05));
      this.hips.add(leg);
    }
    this.hips.add(box(0.42, 0.16, 0.26, dark, 0, 0.02, 0));

    // Torso, with a chest light; the head on top
    this.torso.position.set(0, 0.08, 0);
    this.torso.add(box(0.52, 0.5, 0.32, this.main, 0, 0.27, 0));
    this.torso.add(box(0.18, 0.12, 0.04, visor, 0, 0.36, -0.17));
    this.torso.add(box(0.62, 0.14, 0.34, this.light, 0, 0.5, 0)); // shoulders
    const head = new THREE.Group();
    head.position.set(0, 0.72, 0);
    head.add(box(0.34, 0.32, 0.34, this.light, 0, 0, 0)); // helmet
    head.add(box(0.28, 0.08, 0.04, visor, 0, 0.0, -0.18)); // visor
    head.add(box(0.06, 0.16, 0.24, this.main, 0, 0.2, 0.02)); // crest
    this.torso.add(head);

    // Left arm swings as he runs; the right one carries the cannon and points along the aim
    for (const [arm, x] of [[this.armL, -0.36], [this.armR, 0.36]] as const) {
      arm.position.set(x, 0.48, 0);
      arm.add(box(0.14, 0.36, 0.16, this.main, 0, -0.18, 0));
      this.torso.add(arm);
    }
    this.armL.add(box(0.16, 0.2, 0.18, this.light, 0, -0.44, 0)); // glove
    // The cannon: forearm, barrel and muzzle, from the elbow on
    this.cannon.position.set(0, -0.36, 0);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.26, 12), this.light);
    forearm.position.y = -0.13;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.22, 12), this.barrel);
    tube.position.y = -0.36;
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12), dark);
    bore.position.y = -0.48;
    this.flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 8),
      new THREE.MeshBasicMaterial({ color: '#fff6a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.flash.position.y = -0.52;
    this.flash.visible = false;
    this.cannon.add(forearm, tube, bore, this.flash);
    this.armR.add(this.cannon);

    this.hips.add(this.torso);
    this.hips.position.y = 0.86;
    this.root.add(this.hips);
    this.root.traverse((o) => { o.castShadow = true; });
    this.flash.castShadow = false;
    this.root.visible = false;
    this.kit = new HeroKit(this.root, {
      hips: this.hips, spine: this.torso, head, upperArmL: this.armL, foreArmL: this.armL, upperArmR: this.armR, foreArmR: this.cannon,
      thighL: this.legL, shinL: this.legL, thighR: this.legR, shinR: this.legR,
    }, SIMPLE_MARKS, scene);
    this.kit.makeAfterimages();
    scene.add(this.root);
  }

  /** Recolours him for the equipped weapon, like the 2D game. */
  setColors(main: string, light: string, look: Partial<SuitLook> = {}): void {
    paintSuit(this.main, this.light, { ...look, main, light });
  }

  /** Where the cannon's mouth is, in the world. */
  muzzleWorld(target: THREE.Vector3): THREE.Vector3 {
    return this.flash.getWorldPosition(target);
  }

  fire(): void {
    this.kick = 1;
    this.flashTime = 0.06;
  }

  /** Poses him for this frame. `visible` false hides him (first person, or the camera too close). */
  update(dt: number, p: HeroPose, visible: boolean): void {
    this.root.visible = visible && p.shown;
    const kitPose = { time: p.time, grounded: p.grounded, speed: p.speed, down: p.downFor > 0, aimWeight: p.charge > 0.15 || this.kick > 0 ? 1 : 0, sliding: p.sliding };
    this.kit.update(dt, p.kit ?? NO_KIT, kitPose, visible && p.shown);
    if (!visible) return;
    this.kit.restPose();
    this.root.position.set(p.pos.x, p.pos.y, p.pos.z);
    // On a rail: side on to it (his cannon arm leading)
    this.root.rotation.set(0, p.grind ? p.grind.yaw + Math.PI / 2 : p.yaw, 0);
    this.kick = Math.max(0, this.kick - dt * 9);
    this.flashTime = Math.max(0, this.flashTime - dt);

    // Running: legs and the free arm swing faster and wider the faster he goes
    const k = Math.min(1, p.speed / 7);
    this.phase += dt * (4 + p.speed * 1.4);
    const swing = Math.sin(this.phase) * 0.9 * k;
    let legL = swing, legR = -swing, armL = -swing * 0.8, lean = k * 0.12;
    let hipsY = 0.86 + Math.abs(Math.sin(this.phase)) * 0.05 * k;
    if (!p.grounded) {
      // In the air: one knee up, the other back; tucked tighter on the way up
      const rising = p.vy > 0 ? 1 : 0.6;
      legL = -0.7 * rising;
      legR = 0.45 * rising;
      armL = -1.1;
      lean = 0.05;
      hipsY = 0.86;
    }
    if (p.sliding) {
      // Sliding: low, leaning back, front leg out
      hipsY = 0.45;
      lean = -0.55;
      legL = -1.35;
      legR = -0.3;
      armL = -0.4;
    }
    if (p.grind) {
      // Grinding: low, feet apart along the rail, leaning in
      hipsY = 0.74 - p.grind.crouch * 0.07;
      lean = 0.08 + p.grind.crouch * 0.1;
      legL = -0.35;
      legR = 0.35;
      armL = -0.6;
    }
    this.hips.position.y = hipsY;
    this.hips.rotation.x = -lean;
    this.legL.rotation.x = legL;
    this.legR.rotation.x = legR;
    this.armL.rotation.x = armL;

    // The cannon arm points along the aim (up and down with the view), kicking back when he fires
    this.armR.rotation.x = Math.PI / 2 + p.pitch + lean - this.kick * 0.25;
    this.cannon.position.y = -0.36 + this.kick * 0.06;
    this.flash.visible = this.flashTime > 0;

    // Charging: the barrel glows, then flashes faster
    const glow = this.barrel.emissive;
    if (p.charge < 0.15) {
      if (!heatGlow(glow, this.heat)) glow.set('#000000');
    }
    else if (p.chargeLevel === 0) glow.set('#000000').lerp(CHARGE_GLOW, Math.min(1, p.charge / 0.5) * 0.5);
    else if (p.chargeLevel === 1) glow.set(beat(p.time, 10) % 2 ? '#5fb4ff' : '#1a4a8a');
    else glow.set(['#ffffff', '#7fffd4', '#ffd23f'][beat(p.time, 20) % 3]);

    // Beaten: topples backward
    this.root.rotation.x = p.downFor > 0 ? Math.min(1, p.downFor * 2.5) * (Math.PI / 2) : 0;
    this.root.updateMatrixWorld(true);
    this.kit.pose(kitPose);
  }
}

/** Ultraguy in third person: the rigged model when it's loaded, the simple one otherwise. */
export class HeroModel {
  private readonly simple: SimpleHero;
  private rig: HeroRig | null = null;
  private colors: [string, string, Partial<SuitLook>] = ['#f28c28', '#ffc070', {}];

  constructor(private readonly scene: THREE.Object3D) {
    this.simple = new SimpleHero(scene);
  }

  /** True once the rigged model is in use. */
  get rigged(): boolean {
    return this.rig !== null;
  }

  /** Drawn, or not (PHOTO MODE: him in it, or out of it). */
  get shown(): boolean { return (this.rig ?? this.simple).root.visible; }
  set shown(on: boolean) { (this.rig ?? this.simple).root.visible = on; }

  /** How thick he is, side to side (the Prologue's page: hardly at all). */
  flatten(k: number): void {
    this.simple.root.scale.x = k;
    if (this.rig) this.rig.root.scale.x = this.rig.root.scale.y * k;
  }

  /** Switches to a loaded model (the simple hero stays as the fallback, hidden). */
  useModel(gltf: GLTF): void {
    this.rig = new HeroRig(gltf, this.scene);
    this.rig.setColors(...this.colors);
    this.scene.add(this.rig.root);
  }

  /** A light for him to reflect (see HeroRig.setEnvironment). */
  setEnvironment(env: THREE.Texture, intensity = 0.35): void {
    this.rig?.setEnvironment(env, intensity);
  }

  /** His colours (a weapon's), or a suit's: its colours and its pattern, shine and glow (`look`). */
  setColors(main: string, light: string, look: Partial<SuitLook> = {}): void {
    this.colors = [main, light, look];
    this.simple.setColors(main, light, look);
    this.rig?.setColors(main, light, look);
  }

  /** Where the cannon's mouth is, in the world (for the charge's swirl). */
  muzzleWorld(target: THREE.Vector3): THREE.Vector3 {
    return this.rig?.muzzleWorld(target) ?? this.simple.muzzleWorld(target);
  }

  /** The blaster's heat, glowing on the barrel. */
  setHeat(heat: number, overheated: boolean, overdrive: boolean, time: number): void {
    const h = { heat, overheated, overdrive, time };
    this.simple.heat = h;
    if (this.rig) this.rig.heat = h;
  }

  /** A shot (`chargeLevel` 1 or 2 for charged shots, which kick harder). */
  fire(chargeLevel = 0): void {
    this.simple.fire();
    this.rig?.fire(chargeLevel);
  }

  hurt(by = 1): void {
    this.rig?.hurt(by);
  }

  land(speed: number): void {
    this.rig?.land(speed);
  }

  airJump(): void {
    this.rig?.airJump();
    this.kit.airJump();
  }

  /** His tools' armour and moves, on whichever model is in use. */
  private get kit(): HeroKit {
    return this.rig?.kit ?? this.simple.kit;
  }

  /** A tool just taken: its armour forges onto him. */
  forge(tool: ToolId): void {
    this.kit.forge(tool);
    if (tool === 'springBoots') this.rig?.bootFlash(1.2); // (nothing to put on: his boots light up instead)
  }

  shellHit(broke: boolean): void {
    this.kit.shellHit(broke);
  }

  shellFull(): void {
    this.kit.shellFull();
  }

  /** The Ray Line flicked out and back (a yank, or nothing to grab). */
  lineFlick(to: { x: number; y: number; z: number }): void {
    this.kit.lineFlick(to);
  }

  /** Where the Ray Line leaves him in third person (null: it doesn't show, or he hasn't got it). */
  reelPoint(): THREE.Vector3 | null {
    return this.kit.reelPoint();
  }

  update(dt: number, p: HeroPose, visible: boolean): void {
    const shown = p.shown && !this.kit.flickering; // the Clip Dash: he's not quite there
    if (!this.rig) {
      this.simple.update(dt, { ...p, shown }, visible);
      return;
    }
    this.simple.update(dt, p, false);
    this.rig.update(dt, { ...p, down: p.downFor > 0 }, visible && shown);
  }
}
