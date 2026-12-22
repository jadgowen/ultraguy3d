// Plays a rigged character model (see docs/models.md): picks a clip from what he's doing, crossfades
// between clips, layers short moves (shoot, hurt, charge) on top, and then does in code what clips
// can't know: raises the cannon arm to where you aim while you fire or charge (and lowers it after),
// recolours him per weapon, glows the barrel as you charge.
import * as THREE from 'three';
import { type SuitLook, boxUVs, paintSuit } from './skins';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HeroKit, type KitBones, type KitState, NO_KIT, RIG_MARKS } from './kit';
import { type Heat, heatGlow } from './heatGlow';
import { TOOLS } from '../game/tools';
import { BASE_CLIPS, type BaseClip, BONE_ALIASES, type BoneName, DIRECTION_CLIPS, type DirectionClip, MATERIALS, OPTIONAL_CLIPS, OVERLAY_CLIPS, type OverlayClip } from './modelContract';
import { beat } from './calm';

/** What he's doing, as far as choosing a clip goes. */
export interface MotionState {
  grounded: boolean;
  /** Vertical speed (rising > 0). */
  vy: number;
  /** Ground speed, m/s. */
  speed: number;
  sliding: boolean;
  /** Beaten. */
  down: boolean;
}

/** Full running speed (TUNING.runSpeed): the run clip plays at normal speed here. */
const RUN_SPEED = 7;

/** The clip for this moment, and how fast to play it. Pure, so it's tested. */
export function pickClip(s: MotionState): { clip: BaseClip; timeScale: number } {
  if (s.down) return { clip: 'death', timeScale: 1 };
  if (s.sliding) return { clip: 'slide', timeScale: 1 };
  if (!s.grounded) return { clip: s.vy > 0 ? 'jump' : 'fall', timeScale: 1 };
  if (s.speed > 0.6) return { clip: 'run', timeScale: Math.min(1.3, Math.max(0.6, s.speed / RUN_SPEED)) };
  return { clip: 'idle', timeScale: 1 };
}

const CROSSFADE = 0.12; // seconds to blend from one clip to the next
/** ...but into the jump and the slide, quicker: the leap snaps off the ground, he drops into the slide. */
const SNAP_FADE = 0.05;
/** How fast the run's blend follows a change of direction (per second). */
const TURN_BLEND = 10;

/** How deep a landing at `speed` m/s (down) goes: none for a step down, three quarters for a full jump
 *  (10 m/s), all of it from a double jump or a drop (12 m/s and more). */
export function landWeight(speed: number): number {
  return Math.max(0, Math.min(1, (speed - 3) / 9));
}

/** How much of each running clip, going this way: `rel` is the way he's moving less the way he faces
 *  (+ to his left). Ahead is all run, square to a side all strafe, straight back all backpedal; in between,
 *  shared (cos² and sin², so they add to 1). Pure, so it's tested. */
export function directionWeights(rel: number): { run: number } & Record<DirectionClip, number> {
  const c = Math.cos(rel), s = Math.sin(rel);
  return { run: c > 0 ? c * c : 0, backpedal: c < 0 ? c * c : 0, strafeL: s > 0 ? s * s : 0, strafeR: s < 0 ? s * s : 0 };
}
/** The cannon arm comes up to aim this fast (fraction per second)... */
const AIM_RAISE = 14;
/** ...stays up this long after the last shot... */
const AIM_HOLD = 0.6;
/** ...and lowers this fast. */
const AIM_LOWER = 3.5;
/** The charge clip fades in and out this fast. */
const CHARGE_FADE = 8;
/** Charged shots kick harder: the shoot clip's weight is 1 + this x the charge level. */
const CHARGED_KICK = 0.8;
/** The cannon's recoil, over the aim: how hard a shot kicks (a plain bolt; charged, levels 1 and 2), and how fast
 *  it settles (per second). At full: the muzzle thrown up, his chest knocked back and his right shoulder round. */
export const RECOIL = { bolt: 0.35, charged: [0.7, 1] as const, settle: 14, arm: 0.38, lean: 0.16, twist: 0.16, shove: 0.06 };
const HOLD: readonly BaseClip[] = ['jump', 'death']; // play once and hold the last frame
const CHARGE_GLOW = new THREE.Color('#5fb4ff');
/** The double jump lights his boots VERTEX's lime (the Vertex Boots are in them), this long. */
const BOOT_FLASH = 0.6;
const SPRING = new THREE.Color(TOOLS.springBoots.colour);

/** Moves a clip's keys back so the first is at 0, and its length to its last key. */
export function startAtFirstKey(clip: THREE.AnimationClip): void {
  const first = Math.min(...clip.tracks.map((t) => t.times[0] ?? 0));
  if (first > 0)
    for (const t of clip.tracks) {
      t.times = t.times.slice(); // (the loader shares one array of times between tracks: shifted once each)
      t.shift(-first);
    }
  clip.resetDuration();
}

/** As three.js names nodes on load. */
const sanitize = (n: string) => n.replace(/[[\].:/]/g, '');

export interface RigPose extends MotionState {
  pos: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
  chargeLevel: number;
  charge: number;
  time: number;
  /** His tools, and what he's doing with them. */
  kit?: KitState;
  /** On a rail: the way he's going, and how low he's kneeling (src/render/hero.ts). */
  grind?: { yaw: number; crouch: number };
  /** His ground velocity (world): which way he's running, against the way he faces. */
  move?: { x: number; z: number };
}

/** Grinding: how far round side-on he turns, and how fast he settles into it (and out of it). */
const GRIND_SETTLE = 9;
const LEG = 0.82; // hip to sole, about

export class HeroRig {
  /** Turns the model (facing +Z in its file) to face -Z like everything else in the game. */
  readonly root = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer;
  private readonly base = new Map<BaseClip, THREE.AnimationAction>();
  /** The run's other ways (if the model has them), played with it, and how much of each (eased). */
  private readonly dirs = new Map<DirectionClip, THREE.AnimationAction>();
  private dirW = directionWeights(0);
  private readonly overlay = new Map<OverlayClip, THREE.AnimationAction>();
  private readonly bones = new Map<BoneName, THREE.Object3D>();
  private readonly mats = new Map<string, THREE.MeshStandardMaterial>();
  private current: BaseClip | null = null;
  /** The double jump plays once over whatever the state says, then hands back. */
  private oneShot: THREE.AnimationAction | null = null;
  private readonly flash: THREE.Mesh;
  private flashTime = 0;
  /** 0 the arm follows the clips, 1 it points where you aim. */
  aimWeight = 0;
  private aimHold = 0;
  /** The cannon's kick, 0..1, settling. */
  recoil = 0;
  /** The cannon arm's rest pose: put back each frame, so clips that don't move it leave it at rest. */
  private readonly armRest = new THREE.Quaternion();
  private chargeWeight = 0;
  /** 0 standing, 1 side-on on a rail; and how low he's kneeling, eased. */
  private grindW = 0;
  private crouch = 0;
  private grindYaw = 0;
  /** Seconds of the boots' lime flash left, and how long it was. */
  private bootT = 0;
  private bootLen = BOOT_FLASH;
  /** The boots' own glow, as their paint has it (put back once a flash is over). */
  private readonly bootRest = { emissive: new THREE.Color(), intensity: 1 };
  /** His tools' armour and moves (null if the model lacks a bone they hang off). */
  readonly kit: HeroKit | null = null;

  /** `scene`: where the kit puts what's around him (the shell's flash, afterimages). */
  constructor(gltf: GLTF, scene: THREE.Object3D = new THREE.Group()) {
    const model = gltf.scene;
    // The clips come out of Blender starting a frame late (their first key at 1/30 s, not 0): looping, the
    // gap before it plays as his rest pose for a frame, a pop at every stride and a hitch in the idle. Each
    // clip starts at its first key instead (its last key is its first again, so the loop closes)
    for (const clip of gltf.animations) startAtFirstKey(clip);
    model.rotation.y = Math.PI;
    this.root.add(model);
    model.traverse((o) => {
      o.castShadow = true;
      o.frustumCulled = false; // skinned: its box doesn't follow the pose
      const mesh = o as THREE.Mesh;
      const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
      if (mat?.name && !this.mats.has(mat.name)) this.mats.set(mat.name, mat);
      // (the armour, so a suit's pattern has somewhere to go: the model comes with no texture coordinates)
      if (mesh.isMesh && [mesh.material].flat().some((m) => m?.name === MATERIALS.main)) boxUVs(mesh.geometry);
    });
    for (const bone of Object.keys(BONE_ALIASES) as BoneName[]) {
      const names = [bone, ...BONE_ALIASES[bone]];
      model.traverse((o) => {
        if (!this.bones.has(bone) && names.includes(sanitize(o.name))) this.bones.set(bone, o);
      });
    }

    this.mixer = new THREE.AnimationMixer(model);
    for (const name of BASE_CLIPS) {
      const clip = gltf.animations.find((a) => a.name === name);
      if (!clip) continue;
      const action = this.mixer.clipAction(clip);
      if (HOLD.includes(name)) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      this.base.set(name, action);
    }
    for (const name of DIRECTION_CLIPS) {
      const clip = gltf.animations.find((a) => a.name === name);
      if (clip) this.dirs.set(name, this.mixer.clipAction(clip));
    }
    const dj = this.base.get('doubleJump');
    if (dj) {
      dj.setLoop(THREE.LoopOnce, 1);
      dj.clampWhenFinished = false;
    }
    // Overlays add on top of the base clip: each is measured against his rest pose, so a clip can
    // start mid-move (the charge starts already braced).
    const rest = restPoseClip(model, gltf.animations);
    for (const name of [...OVERLAY_CLIPS, ...OPTIONAL_CLIPS]) {
      const clip = gltf.animations.find((a) => a.name === name);
      if (!clip) continue;
      const additive = THREE.AnimationUtils.makeClipAdditive(clip.clone(), 0, rest);
      const action = this.mixer.clipAction(additive);
      action.blendMode = THREE.AdditiveAnimationBlendMode;
      if (name === 'charge') {
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.setEffectiveWeight(0).play(); // always running; its weight follows the charge
      } else action.setLoop(THREE.LoopOnce, 1);
      this.overlay.set(name, action);
    }

    // A muzzle flash at the cannon's mouth
    this.flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 8),
      new THREE.MeshBasicMaterial({ color: '#fff6a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.flash.visible = false;
    this.bones.get('muzzle')?.add(this.flash);
    this.armRest.copy(this.bones.get('upperArmR')?.quaternion ?? this.armRest);

    const need = ['hips', 'spine', 'head', 'upperArmL', 'foreArmL', 'upperArmR', 'foreArmR', 'thighL', 'shinL', 'thighR', 'shinR'] as const;
    if (need.every((n) => this.bones.has(n))) {
      const bones = Object.fromEntries(need.map((n) => [n, this.bones.get(n)!])) as unknown as KitBones;
      this.kit = new HeroKit(this.root, bones, RIG_MARKS, scene);
      this.kit.makeAfterimages();
    }
  }

  private play(name: BaseClip, timeScale: number): void {
    const next = this.base.get(name);
    if (!next) return;
    next.timeScale = timeScale;
    if (this.current === name) return;
    const prev = this.current ? this.base.get(this.current) : null;
    next.reset().setEffectiveWeight(1).play();
    const fade = name === 'jump' || name === 'slide' ? SNAP_FADE : CROSSFADE;
    if (prev) next.crossFadeFrom(prev, fade, false);
    if (this.current === 'run') this.leaveRun(fade);
    if (name === 'run')
      for (const [n, d] of this.dirs) {
        d.reset().play();
        d.weight = this.dirW[n];
        d.fadeIn(CROSSFADE);
      }
    this.current = name;
  }

  /** The run's other ways fade out with it. */
  private leaveRun(seconds: number): void {
    for (const d of this.dirs.values()) if (d.isRunning()) d.fadeOut(seconds);
  }

  /** Shares the run among the ways he can run by which way he's going, and keeps them in step. (Each
   *  action's own `weight`, so a crossfade going on still scales it.) */
  private blendRun(dt: number, p: RigPose): void {
    const run = this.base.get('run');
    if (!run || !this.dirs.size || this.current !== 'run') return;
    const v = p.move;
    if (v && Math.hypot(v.x, v.z) > 0.3) {
      let rel = Math.atan2(-v.x, -v.z) - this.root.rotation.y;
      rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      const want = directionWeights(rel);
      for (const n of DIRECTION_CLIPS)
        if (!this.dirs.has(n)) {
          want.run += want[n]; // (a way the model lacks: he runs it)
          want[n] = 0;
        }
      const k = 1 - Math.exp(-TURN_BLEND * dt);
      for (const n of ['run', ...DIRECTION_CLIPS] as const) this.dirW[n] += (want[n] - this.dirW[n]) * k;
    }
    run.weight = this.dirW.run;
    for (const [n, d] of this.dirs) {
      d.weight = this.dirW[n];
      d.timeScale = run.timeScale;
      d.time = run.time;
    }
  }

  setColors(main: string, light: string, look: Partial<SuitLook> = {}): void {
    // The cannon ('barrel') keeps its own colour whatever the weapon (or suit), as in the 2D game
    paintSuit(this.mats.get(MATERIALS.main), this.mats.get(MATERIALS.light), { ...look, main, light });
    const boots = this.mats.get(MATERIALS.boots);
    if (boots) {
      paintSuit(undefined, boots, { ...look, main, light }); // (as the trim)
      this.bootRest.emissive.copy(boots.emissive);
      this.bootRest.intensity = boots.emissiveIntensity;
    }
  }

  /**
   * A soft studio light for him alone to reflect (the stages have no environment of their own): his paint and
   * metal catch it wherever he stands, the cannon and the joint discs read as metal instead of grey.
   */
  setEnvironment(env: THREE.Texture, intensity: number): void {
    for (const m of this.mats.values()) {
      m.envMap = env;
      m.envMapIntensity = intensity;
      m.needsUpdate = true;
    }
  }

  /** Where the cannon's mouth is, in the world (null if the model has no muzzle bone). */
  muzzleWorld(target: THREE.Vector3): THREE.Vector3 | null {
    return this.flash.parent ? this.flash.getWorldPosition(target) : null;
  }

  /** A shot: the arm comes up (and stays up a moment), the cannon kicks, harder when charged. */
  fire(chargeLevel = 0): void {
    this.overlay.get('shoot')?.reset().setEffectiveWeight(1 + chargeLevel * CHARGED_KICK).play();
    this.recoil = Math.max(this.recoil, chargeLevel ? RECOIL.charged[Math.min(2, chargeLevel) - 1] : RECOIL.bolt);
    this.flashTime = chargeLevel ? 0.12 : 0.06;
    this.flash.scale.setScalar(1 + chargeLevel * 0.8);
    this.aimHold = AIM_HOLD;
  }

  /** Hit: thrown back for a moment (`by`: how hard; 1 is the clip as made). */
  hurt(by = 1): void {
    this.overlay.get('hurt')?.reset().setEffectiveWeight(by).play();
  }

  /** Down from a jump or a fall at `speed` m/s: he takes it in a crouch, deeper the harder he lands. */
  land(speed: number): void {
    const w = landWeight(speed);
    if (w <= 0) return;
    this.overlay.get('land')?.reset().setEffectiveWeight(w).play();
  }

  /** His boots flash lime for `seconds` (a double jump; the Vertex Boots being fitted). */
  bootFlash(seconds = BOOT_FLASH): void {
    this.bootT = this.bootLen = seconds;
  }

  airJump(): void {
    this.bootFlash();
    const dj = this.base.get('doubleJump');
    if (!dj) return;
    const from = this.current ? this.base.get(this.current) : null;
    dj.reset().setEffectiveWeight(1).play();
    if (from) dj.crossFadeFrom(from, 0.06, false);
    if (this.current === 'run') this.leaveRun(0.06);
    this.oneShot = dj;
    this.current = 'doubleJump';
  }

  update(dt: number, p: RigPose, visible: boolean): void {
    this.root.visible = visible;
    if (!visible) {
      this.kit?.update(dt, p.kit ?? NO_KIT, { time: p.time, grounded: p.grounded, speed: p.speed, down: p.down, aimWeight: 0 }, false);
      return;
    }
    this.root.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.root.rotation.y = p.yaw;
    // Grinding: ease into it (and out)
    this.grindW = p.grind ? Math.min(1, this.grindW + GRIND_SETTLE * dt) : Math.max(0, this.grindW - GRIND_SETTLE * dt);
    if (p.grind) {
      this.grindYaw = p.grind.yaw;
      this.crouch += (p.grind.crouch - this.crouch) * Math.min(1, dt * 10);
    }
    if (this.grindW > 0) {
      const body = this.grindYaw + Math.PI / 2; // side on: his right (cannon) shoulder leading
      let d = body - p.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.root.rotation.y = p.yaw + d * this.grindW;
    }

    // The double jump finishes before the state takes over again (unless he lands or is beaten)
    if (this.oneShot && (!this.oneShot.isRunning() || p.grounded || p.down)) this.oneShot = null;
    if (!this.oneShot) {
      // (on a rail he stands and rides it: the run under the grind pose had his legs going like a cartoon's)
      const { clip, timeScale } = p.grind ? { clip: 'idle' as const, timeScale: 1 } : pickClip(p);
      this.play(clip, timeScale);
      this.blendRun(dt, p);
    }
    // Aim while firing (and a moment after) and while charging; otherwise the arm follows the clips
    const charging = p.charge > 0.15 && !p.down;
    this.aimHold = Math.max(0, this.aimHold - dt);
    const wantAim = !p.down && (this.aimHold > 0 || charging);
    this.aimWeight = wantAim ? Math.min(1, this.aimWeight + AIM_RAISE * dt) : Math.max(0, this.aimWeight - AIM_LOWER * dt);
    this.chargeWeight = charging ? Math.min(1, this.chargeWeight + CHARGE_FADE * dt) : Math.max(0, this.chargeWeight - CHARGE_FADE * dt);
    this.overlay.get('charge')?.setEffectiveWeight(this.chargeWeight);
    const kitPose = { time: p.time, grounded: p.grounded, speed: p.speed, down: p.down, aimWeight: this.aimWeight, sliding: p.sliding };
    this.kit?.update(dt, p.kit ?? NO_KIT, kitPose, visible);

    // Back to rest first: the clips then set it if they animate it, and the aim blends over that
    this.kit?.restPose();
    this.bones.get('upperArmR')?.quaternion.copy(this.armRest);
    this.rewriteAll();
    this.mixer.update(dt);
    if (this.grindW > 0) this.grindPose(this.grindW, this.crouch);
    if (this.aimWeight > 0) this.aim(p.yaw, p.pitch, this.aimWeight);
    this.kickBack(dt);
    this.root.updateMatrixWorld(true);
    this.kit?.pose(kitPose);
    this.glow(p);
    this.glowBoots(dt);
    this.flashTime = Math.max(0, this.flashTime - dt);
    this.flash.visible = this.flashTime > 0;
  }

  /**
   * The mixer only writes a bone when what it works out differs from what it worked out the frame before (it
   * keeps two result slots and compares them). Having just put bones back to rest by hand, that would leave every
   * bone a clip holds still (the slide's whole pose) at rest; so nudge last frame's result, and it writes every
   * bone again. (Finite, not NaN: a slot can be mixed from when nothing plays on that bone.)
   */
  private rewriteAll(): void {
    const mixer = this.mixer as unknown as { _accuIndex: number; _bindings: { buffer: { [i: number]: number }; valueSize: number }[] };
    for (const m of mixer._bindings) m.buffer[mixer._accuIndex * m.valueSize + m.valueSize] += 1;
  }

  /** Turns a bone by `angle` about a world axis (over whatever the clip did). */
  private turnWorld(bone: THREE.Object3D | undefined, axis: THREE.Vector3, angle: number): void {
    if (!bone?.parent || angle === 0) return;
    const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    const world = bone.getWorldQuaternion(new THREE.Quaternion());
    const turn = new THREE.Quaternion().setFromAxisAngle(axis, angle);
    bone.quaternion.copy(parent.invert().multiply(turn.multiply(world)));
    bone.updateMatrixWorld(true);
  }

  /** On a rail: side on, down low like a skater on a grind (round 178: deeper): knees well bent (deeper still as he
   *  boosts), bent over them at the hips, his head round to look the way he's going. `w` eases it in and out. */
  private grindPose(w: number, crouch: number): void {
    this.root.updateMatrixWorld(true);
    const b = this.root.rotation.y;
    const right = new THREE.Vector3(Math.cos(b), 0, -Math.sin(b));
    const fwd = new THREE.Vector3(-Math.sin(b), 0, -Math.cos(b));
    const up = new THREE.Vector3(0, 1, 0);
    const knee = (0.42 + 0.22 * crouch) * w, spread = 0.16 * w;
    // Down he goes (so his feet stay on the rail as his knees bend)
    this.root.position.y -= LEG * (1 - Math.cos(knee)) + 0.02 * w;
    this.root.updateMatrixWorld(true);
    this.turnWorld(this.bones.get('spine'), right, -(0.22 + 0.14 * crouch) * w); // bent over his knees
    this.turnWorld(this.bones.get('spine'), up, -0.45 * w); // his shoulders round a little to the rail
    this.turnWorld(this.bones.get('head'), up, -(Math.PI / 2 - 0.45) * w); // and his head the rest of the way
    this.turnWorld(this.bones.get('thighL'), fwd, spread);
    this.turnWorld(this.bones.get('thighR'), fwd, -spread);
    this.turnWorld(this.bones.get('thighL'), right, knee);
    this.turnWorld(this.bones.get('thighR'), right, knee);
    this.turnWorld(this.bones.get('shinL'), right, -knee * 2);
    this.turnWorld(this.bones.get('shinR'), right, -knee * 2);
    // His free arm out for balance
    this.turnWorld(this.bones.get('upperArmL'), fwd, 0.6 * w);
  }

  /** Points the cannon arm (shoulder to muzzle) along the aim, blended over the clip by `weight`. */
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly qa = new THREE.Quaternion();
  private readonly qb = new THREE.Quaternion();
  private readonly qc = new THREE.Quaternion();
  private aim(yaw: number, pitch: number, weight: number): void {
    const arm = this.bones.get('upperArmR');
    const muzzle = this.bones.get('muzzle');
    if (!arm || !muzzle) return;
    this.root.updateMatrixWorld(true);
    const shoulder = arm.getWorldPosition(this.v1);
    const now = muzzle.getWorldPosition(this.v2).sub(shoulder).normalize();
    const want = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    // The turn that takes the arm from where it points to where it should, applied in world space
    const turn = this.qa.setFromUnitVectors(now, want);
    const armWorld = arm.getWorldQuaternion(this.qb);
    const parentWorld = arm.parent!.getWorldQuaternion(new THREE.Quaternion());
    const aimed = parentWorld.invert().multiply(turn.multiply(armWorld));
    arm.quaternion.copy(this.qc.copy(arm.quaternion).slerp(aimed, weight));
    arm.updateMatrixWorld(true);
  }

  /** The cannon kicks: over the aim (which would otherwise hold it dead still), the muzzle's thrown up, his
   *  chest knocked back and his right shoulder round, and he's shoved back a touch; settling fast. */
  private kickBack(dt: number): void {
    if (this.recoil <= 0.001) {
      this.recoil = 0;
      return;
    }
    const k = this.recoil;
    const b = this.root.rotation.y;
    const right = new THREE.Vector3(Math.cos(b), 0, -Math.sin(b));
    const up = new THREE.Vector3(0, 1, 0);
    this.root.position.x += Math.sin(b) * RECOIL.shove * k; // (back: he faces -sin, -cos)
    this.root.position.z += Math.cos(b) * RECOIL.shove * k;
    this.root.updateMatrixWorld(true);
    this.turnWorld(this.bones.get('spine'), right, RECOIL.lean * k); // (leaning back)
    this.turnWorld(this.bones.get('spine'), up, -RECOIL.twist * k); // (his right shoulder back)
    this.turnWorld(this.bones.get('upperArmR'), right, RECOIL.arm * k); // (the muzzle up)
    this.recoil *= Math.exp(-RECOIL.settle * dt);
  }

  /** The double jump's flash on his boots: lime, bright at once, fading. */
  private glowBoots(dt: number): void {
    const boots = this.mats.get(MATERIALS.boots);
    if (!boots) return;
    const was = this.bootT;
    this.bootT = Math.max(0, this.bootT - dt);
    if (this.bootT > 0) {
      const k = this.bootT / this.bootLen;
      boots.emissive.copy(SPRING);
      boots.emissiveIntensity = 3.2 * k ** 1.3 + 0.25;
    } else if (was > 0) {
      boots.emissive.copy(this.bootRest.emissive);
      boots.emissiveIntensity = this.bootRest.intensity;
    }
  }

  /** For tests: how lit his boots are. */
  get bootGlow(): number {
    return this.bootT / this.bootLen;
  }

  /** The blaster's heat (the barrel glows with it). */
  heat: Heat = { heat: 0, overheated: false, overdrive: false, time: 0 };

  /** Charging: the barrel glows, then flashes faster (as in first person). */
  private glow(p: RigPose): void {
    const mat = this.mats.get(MATERIALS.barrel) ?? this.mats.get(MATERIALS.light);
    if (!mat) return;
    const g = mat.emissive;
    if (p.charge < 0.15) {
      if (!heatGlow(g, this.heat)) g.set('#000000');
    }
    else if (p.chargeLevel === 0) g.set('#000000').lerp(CHARGE_GLOW, Math.min(1, p.charge / 0.5) * 0.5);
    else if (p.chargeLevel === 1) g.set(beat(p.time, 10) % 2 ? '#5fb4ff' : '#1a4a8a');
    else g.set(['#ffffff', '#7fffd4', '#ffd23f'][beat(p.time, 20) % 3]);
  }
}

/**
 * A one-frame clip holding his rest pose, for every node the clips animate: the reference that
 * overlays are measured against (so their own first frame can be anything).
 */
function restPoseClip(model: THREE.Object3D, clips: THREE.AnimationClip[]): THREE.AnimationClip {
  const tracks = new Map<string, THREE.KeyframeTrack>();
  for (const clip of clips) {
    for (const t of clip.tracks) {
      if (tracks.has(t.name)) continue;
      const dot = t.name.lastIndexOf('.');
      const node = model.getObjectByName(t.name.slice(0, dot));
      const prop = t.name.slice(dot + 1);
      if (!node) continue;
      if (prop === 'quaternion') tracks.set(t.name, new THREE.QuaternionKeyframeTrack(t.name, [0], node.quaternion.toArray()));
      else if (prop === 'position') tracks.set(t.name, new THREE.VectorKeyframeTrack(t.name, [0], node.position.toArray()));
      else if (prop === 'scale') tracks.set(t.name, new THREE.VectorKeyframeTrack(t.name, [0], node.scale.toArray()));
    }
  }
  return new THREE.AnimationClip('rest', 0, [...tracks.values()]);
}
