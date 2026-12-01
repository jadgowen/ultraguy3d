// Plays a rigged character model (see docs/models.md): picks a clip from what he's doing, crossfades
// between clips, layers short moves (shoot, hurt) on top, and then does in code what clips can't
// know: points the cannon arm where you aim, recolours him per weapon, glows the barrel as you charge.
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BASE_CLIPS, type BaseClip, BONE_ALIASES, type BoneName, MATERIALS, OVERLAY_CLIPS, type OverlayClip } from './modelContract';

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
const HOLD: readonly BaseClip[] = ['jump', 'death']; // play once and hold the last frame
const CHARGE_GLOW = new THREE.Color('#5fb4ff');

/** As three.js names nodes on load. */
const sanitize = (n: string) => n.replace(/[[\].:/]/g, '');

export interface RigPose extends MotionState {
  pos: { x: number; y: number; z: number };
  yaw: number;
  pitch: number;
  chargeLevel: number;
  charge: number;
  time: number;
}

export class HeroRig {
  /** Turns the model (facing +Z in its file) to face -Z like everything else in the game. */
  readonly root = new THREE.Group();
  private readonly mixer: THREE.AnimationMixer;
  private readonly base = new Map<BaseClip, THREE.AnimationAction>();
  private readonly overlay = new Map<OverlayClip, THREE.AnimationAction>();
  private readonly bones = new Map<BoneName, THREE.Object3D>();
  private readonly mats = new Map<string, THREE.MeshStandardMaterial>();
  private current: BaseClip | null = null;
  /** The double jump plays once over whatever the state says, then hands back. */
  private oneShot: THREE.AnimationAction | null = null;
  private readonly flash: THREE.Mesh;
  private flashTime = 0;

  constructor(gltf: GLTF) {
    const model = gltf.scene;
    model.rotation.y = Math.PI;
    this.root.add(model);
    model.traverse((o) => {
      o.castShadow = true;
      o.frustumCulled = false; // skinned: its box doesn't follow the pose
      const mesh = o as THREE.Mesh;
      const mat = mesh.material as THREE.MeshStandardMaterial | undefined;
      if (mat?.name && !this.mats.has(mat.name)) this.mats.set(mat.name, mat);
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
    const dj = this.base.get('doubleJump');
    if (dj) {
      dj.setLoop(THREE.LoopOnce, 1);
      dj.clampWhenFinished = false;
    }
    // Overlays add on top of the base clip (their first frame is the rest pose)
    for (const name of OVERLAY_CLIPS) {
      const clip = gltf.animations.find((a) => a.name === name);
      if (!clip) continue;
      const additive = THREE.AnimationUtils.makeClipAdditive(clip.clone());
      const action = this.mixer.clipAction(additive);
      action.blendMode = THREE.AdditiveAnimationBlendMode;
      action.setLoop(THREE.LoopOnce, 1);
      this.overlay.set(name, action);
    }

    // A muzzle flash at the cannon's mouth
    this.flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 12, 8),
      new THREE.MeshBasicMaterial({ color: '#fff6a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.flash.visible = false;
    this.bones.get('muzzle')?.add(this.flash);
  }

  private play(name: BaseClip, timeScale: number): void {
    const next = this.base.get(name);
    if (!next) return;
    next.timeScale = timeScale;
    if (this.current === name) return;
    const prev = this.current ? this.base.get(this.current) : null;
    next.reset().setEffectiveWeight(1).play();
    if (prev) next.crossFadeFrom(prev, CROSSFADE, false);
    this.current = name;
  }

  private overlayOnce(name: OverlayClip): void {
    this.overlay.get(name)?.reset().play();
  }

  setColors(main: string, light: string): void {
    // The cannon ('barrel') keeps its own colour whatever the weapon, as in the 2D game
    this.mats.get(MATERIALS.main)?.color.set(main);
    this.mats.get(MATERIALS.light)?.color.set(light);
  }

  fire(): void {
    this.overlayOnce('shoot');
    this.flashTime = 0.06;
  }

  hurt(): void {
    this.overlayOnce('hurt');
  }

  airJump(): void {
    const dj = this.base.get('doubleJump');
    if (!dj) return;
    const from = this.current ? this.base.get(this.current) : null;
    dj.reset().setEffectiveWeight(1).play();
    if (from) dj.crossFadeFrom(from, 0.06, false);
    this.oneShot = dj;
    this.current = 'doubleJump';
  }

  update(dt: number, p: RigPose, visible: boolean): void {
    this.root.visible = visible;
    if (!visible) return;
    this.root.position.set(p.pos.x, p.pos.y, p.pos.z);
    this.root.rotation.y = p.yaw;

    // The double jump finishes before the state takes over again (unless he lands or is beaten)
    if (this.oneShot && (!this.oneShot.isRunning() || p.grounded || p.down)) this.oneShot = null;
    if (!this.oneShot) {
      const { clip, timeScale } = pickClip(p);
      this.play(clip, timeScale);
    }
    this.mixer.update(dt);
    this.aim(p.yaw, p.pitch, p.down);
    this.glow(p);
    this.flashTime = Math.max(0, this.flashTime - dt);
    this.flash.visible = this.flashTime > 0;
  }

  /** Points the cannon arm (shoulder to muzzle) along the aim, whatever the clip did with it. */
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly qa = new THREE.Quaternion();
  private readonly qb = new THREE.Quaternion();
  private aim(yaw: number, pitch: number, down: boolean): void {
    const arm = this.bones.get('upperArmR');
    const muzzle = this.bones.get('muzzle');
    if (!arm || !muzzle || down) return;
    this.root.updateMatrixWorld(true);
    const shoulder = arm.getWorldPosition(this.v1);
    const now = muzzle.getWorldPosition(this.v2).sub(shoulder).normalize();
    const want = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    // The turn that takes the arm from where it points to where it should, applied in world space
    const turn = this.qa.setFromUnitVectors(now, want);
    const armWorld = arm.getWorldQuaternion(this.qb);
    const parentWorld = arm.parent!.getWorldQuaternion(new THREE.Quaternion());
    arm.quaternion.copy(parentWorld.invert().multiply(turn.multiply(armWorld)));
    arm.updateMatrixWorld(true);
  }

  /** Charging: the barrel glows, then flashes faster (as in first person). */
  private glow(p: RigPose): void {
    const mat = this.mats.get(MATERIALS.barrel) ?? this.mats.get(MATERIALS.light);
    if (!mat) return;
    const g = mat.emissive;
    if (p.charge < 0.15) g.set('#000000');
    else if (p.chargeLevel === 0) g.set('#000000').lerp(CHARGE_GLOW, Math.min(1, p.charge / 0.5) * 0.5);
    else if (p.chargeLevel === 1) g.set(Math.floor(p.time * 10) % 2 ? '#5fb4ff' : '#1a4a8a');
    else g.set(['#ffffff', '#7fffd4', '#ffd23f'][Math.floor(p.time * 20) % 3]);
  }
}
