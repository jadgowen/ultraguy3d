// EDGE, drawn: a tall, thin duellist robot in crimson and white, its sword a long sharpened shard that
// glows along its edge. Its poses follow what it's doing (on guard, winding up, cutting, driving the
// blade into the bridge). Also its waves (glowing blades of light skimming the deck at waist height),
// the glow on the bridge section it's about to cut, and BladeView: the Edge Blade in first person.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { EDGE } from '../game/edge';
import type { Level } from '../game/level';
import { BLADE, type BladeState } from '../game/blade';
import { VIEW_LAYER } from './viewmodel';

const RED = '#ff5a6a';
const WAVES = 4;

function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** The sword: a long thin shard with a glowing edge, hilt at the origin, blade along +Y. */
function sword(length: number, glow: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#e8eef4', metalness: 0.9, roughness: 0.15 });
  part(g, new THREE.BoxGeometry(0.08, 0.32, 0.08), new THREE.MeshStandardMaterial({ color: '#2a1a20' }), 0, -0.1, 0); // grip
  part(g, new THREE.BoxGeometry(0.4, 0.06, 0.1), steel, 0, 0.08, 0); // guard
  const blade = part(g, new THREE.BoxGeometry(0.12, length, 0.025), steel, 0, 0.1 + length / 2, 0);
  blade.name = 'blade';
  part(g, new THREE.BoxGeometry(0.02, length, 0.03), glow, 0.07, 0.1 + length / 2, 0); // the edge
  // The point
  const tip = part(g, new THREE.ConeGeometry(0.085, 0.3, 4), steel, 0, 0.1 + length + 0.14, 0);
  tip.scale.z = 0.2;
  return g;
}

export class EdgeMesh {
  private readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly blade: THREE.Group;
  private readonly glowMat = new THREE.MeshBasicMaterial({ color: RED });
  private readonly shellMat = new THREE.MeshStandardMaterial({ color: '#a0283a', metalness: 0.6, roughness: 0.3 });
  private readonly visor: THREE.Mesh;
  private readonly light = new THREE.PointLight(RED, 5, 8);
  private readonly waves: THREE.Mesh[] = [];
  private readonly cutGlow: THREE.Mesh;
  private readonly cutMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending });
  private flashing = false;
  private slashT = 99;
  private parryT = 99;

  constructor(scene: THREE.Object3D, private readonly level?: Level) {
    const white = new THREE.MeshStandardMaterial({ color: '#eef0f4', metalness: 0.4, roughness: 0.35 });
    const dark = new THREE.MeshStandardMaterial({ color: '#1a1420', metalness: 0.5, roughness: 0.5 });
    // Legs: long and thin, a fencer's stance
    for (const s of [-1, 1]) {
      const leg = part(this.body, new THREE.BoxGeometry(0.2, 1.2, 0.22), dark, s * 0.2, 0.6, s * 0.12);
      leg.rotation.x = s * 0.12;
      part(this.body, new THREE.BoxGeometry(0.26, 0.12, 0.42), this.shellMat, s * 0.2, 0.06, s * 0.12 - 0.06);
    }
    // Hips, a narrow waist, a chest plate shaped like a blade's guard
    part(this.body, new THREE.BoxGeometry(0.5, 0.22, 0.3), this.shellMat, 0, 1.25, 0);
    part(this.body, new THREE.CylinderGeometry(0.12, 0.16, 0.4, 8), dark, 0, 1.5, 0);
    const chest = part(this.body, new THREE.BoxGeometry(0.8, 0.55, 0.36), this.shellMat, 0, 1.92, 0);
    chest.scale.x = 1;
    part(this.body, new THREE.BoxGeometry(0.5, 0.4, 0.05), white, 0, 1.92, -0.2); // the white plate
    part(this.body, new THREE.BoxGeometry(0.06, 0.4, 0.06), this.glowMat, 0, 1.92, -0.23); // a red line down it
    // Shoulders: sharp fins
    for (const s of [-1, 1]) {
      const fin = part(this.body, new THREE.ConeGeometry(0.16, 0.5, 4), this.shellMat, s * 0.5, 2.25, 0);
      fin.rotation.z = -s * 0.5;
    }
    // Head: a narrow wedge with a slit visor
    const head = part(this.body, new THREE.BoxGeometry(0.3, 0.36, 0.36), white, 0, 2.42, 0);
    head.rotation.y = Math.PI / 4;
    head.scale.set(0.8, 1, 0.8);
    this.visor = part(this.body, new THREE.BoxGeometry(0.34, 0.05, 0.05), this.glowMat, 0, 2.45, -0.18);
    const crest = part(this.body, new THREE.ConeGeometry(0.05, 0.4, 4), this.shellMat, 0, 2.75, 0.02);
    crest.rotation.x = -0.3;
    // Arms: pivot at the shoulder, hang down (-Y)
    for (const [arm, s] of [[this.armR, 1], [this.armL, -1]] as const) {
      arm.position.set(s * 0.52, 2.1, 0);
      part(arm, new THREE.BoxGeometry(0.16, 0.8, 0.16), dark, 0, -0.4, 0);
      part(arm, new THREE.BoxGeometry(0.22, 0.2, 0.22), this.shellMat, 0, -0.82, 0);
      this.body.add(arm);
    }
    this.blade = sword(1.9, this.glowMat);
    this.blade.position.set(0, -0.85, 0);
    this.armR.add(this.blade);
    this.light.position.set(0, 2, -0.6);
    this.body.add(this.light);
    this.root.add(this.body);
    this.root.visible = false;
    scene.add(this.root);

    const waveMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let i = 0; i < WAVES; i++) {
      // A crescent of light: as wide as the wave, as tall as the band it cuts through
      const m = new THREE.Mesh(new THREE.PlaneGeometry(EDGE.waveWidth, EDGE.waveHigh - EDGE.waveLow), waveMat);
      m.visible = false;
      scene.add(m);
      this.waves.push(m);
    }
    this.cutGlow = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.cutMat);
    this.cutGlow.visible = false;
    scene.add(this.cutGlow);
  }

  /** A slash starts: the blade sweeps across. */
  slash(): void {
    this.slashT = 0;
  }

  /** A shot glanced off his guard. */
  parry(): void {
    this.parryT = 0;
  }

  sync(b: Boss | null, time: number, culled: ReadonlySet<string>): void {
    const e = b?.edge;
    for (const w of this.waves) w.visible = false;
    this.cutGlow.visible = false;
    if (!b || !e || b.mode === 'dormant' || b.mode === 'dead') {
      this.root.visible = false;
      return;
    }
    const dt = 1 / 60;
    this.slashT += dt;
    this.parryT += dt;
    this.root.visible = true;
    this.root.position.set(b.pos.x, b.pos.y, b.pos.z);
    this.root.rotation.set(0, b.yaw, 0);
    this.body.position.y = 0;
    this.body.rotation.set(0, 0, 0);
    const half = b.hp <= 14;
    const warn = (pair: number[]) => pair[half ? 1 : 0];

    // Poses: the right arm holds the sword (arm rotation.x < 0 swings it forward and up)
    let armX = -1.2, armZ = 0.3, bladeX = 0.4, lean = 0;
    let armLX = -0.4;
    switch (b.mode) {
      case 'intro': {
        // Drops onto the bridge from above, then raises the blade in salute
        const k = Math.min(1, b.t / 0.6);
        this.root.position.y += (1 - k) * 10;
        armX = k < 1 ? -0.3 : -2.6;
        bladeX = 0;
        break;
      }
      case 'idle':
      case 'dash':
        // On guard: blade forward and up, across the body
        armX = -1.3 + Math.sin(time * 2) * 0.05;
        armZ = 0.5;
        bladeX = 0.6;
        lean = b.mode === 'dash' ? 0.35 : 0.08;
        break;
      case 'slash': {
        const w = warn(EDGE.slashWarn);
        if (b.t < w && this.slashT > 0.3) {
          // Winding up: the blade back over his shoulder, glowing
          armX = -2.8;
          armZ = -0.4;
          bladeX = -0.6;
        } else {
          // The cut: sweeps across
          const k = Math.min(1, this.slashT / 0.18);
          armX = -1.6;
          armZ = -0.9 + k * 2.2;
          bladeX = 1.3;
          lean = 0.25;
        }
        break;
      }
      case 'wave': {
        const w = warn(EDGE.waveWarn);
        if (b.t < w) {
          armX = -0.4;
          armZ = -1.4; // blade low, drawn back
          bladeX = 1.2;
        } else {
          armX = -1.5;
          armZ = 1.1; // flung through
          bladeX = 1.4;
          lean = 0.2;
        }
        break;
      }
      case 'cut': {
        const w = warn(EDGE.cutWarn);
        if (b.t < w) {
          armX = -3; // both hands high
          armLX = -2.8;
          bladeX = 0;
        } else {
          armX = -0.9; // driven down into the deck
          armLX = -0.9;
          bladeX = 0.9;
          lean = 0.5;
        }
        break;
      }
      case 'dying': {
        const k = Math.min(1, b.t / 1.6);
        this.body.rotation.x = k * 0.3;
        this.body.position.y = -k * 0.5;
        armX = -0.2;
        bladeX = -0.5;
        this.root.visible = Math.floor(time * 18) % 2 === 0 || b.t < 0.8;
        break;
      }
    }
    if (this.parryT < 0.15) armZ += 0.4;
    this.armR.rotation.set(armX, 0, armZ);
    this.armL.rotation.set(armLX, 0, -0.3);
    this.blade.rotation.set(bladeX, 0, 0);
    this.body.rotation.x = Math.max(this.body.rotation.x, lean);

    // Hit flash; the glow brightens as he winds up
    const flash = b.flash > 0;
    if (flash !== this.flashing) {
      this.flashing = flash;
      this.shellMat.emissive.set(flash ? '#ffffff' : '#000000');
    }
    const winding = (b.mode === 'slash' && b.t < warn(EDGE.slashWarn)) || (b.mode === 'cut' && b.t < warn(EDGE.cutWarn)) || (b.mode === 'wave' && b.t < warn(EDGE.waveWarn));
    this.glowMat.color.set(winding && Math.floor(time * 16) % 2 === 0 ? '#ffffff' : RED);
    this.light.intensity = winding ? 12 : half ? 7 : 4;
    this.visor.scale.x = half ? 1.3 : 1;

    // His waves, skimming the deck
    e.waves.slice(0, WAVES).forEach((w, i) => {
      const m = this.waves[i];
      m.visible = true;
      m.position.set(w.pos.x, w.pos.y + (EDGE.waveLow + EDGE.waveHigh) / 2, w.pos.z);
      m.rotation.set(0, Math.atan2(w.dir.x, w.dir.z), 0);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.min(0.9, w.life);
    });
    // The section he's about to cut glows, faster as it comes
    if (b.mode === 'cut' && e.cutGroup && !culled.has(e.cutGroup) && this.level) {
      const blocks = this.level.blocks.filter((k) => k.group === e.cutGroup);
      if (blocks.length) {
        const min = { x: Math.min(...blocks.map((k) => k.min.x)), y: Math.min(...blocks.map((k) => k.min.y)), z: Math.min(...blocks.map((k) => k.min.z)) };
        const max = { x: Math.max(...blocks.map((k) => k.max.x)), y: Math.max(...blocks.map((k) => k.max.y)), z: Math.max(...blocks.map((k) => k.max.z)) };
        this.cutGlow.visible = true;
        this.cutGlow.position.set((min.x + max.x) / 2, max.y + 0.03, (min.z + max.z) / 2);
        this.cutGlow.scale.set(max.x - min.x + 0.05, 0.08, max.z - min.z + 0.05);
        const k = b.t / warn(EDGE.cutWarn);
        this.cutMat.opacity = 0.25 + 0.5 * Math.abs(Math.sin(time * (8 + k * 20)));
      }
    }
  }
}

/** The Edge Blade in first person, in his left hand: it sweeps across on each cut, and glows when charged. */
export class BladeView {
  private readonly root = new THREE.Group();
  private readonly pivot = new THREE.Group();
  private readonly glow = new THREE.MeshBasicMaterial({ color: RED });
  private swingT = 99;
  private combo = 0;

  constructor(camera: THREE.Camera) {
    const s = sword(0.75, this.glow);
    s.scale.setScalar(0.38);
    this.pivot.add(s);
    this.root.add(this.pivot);
    this.root.position.set(-0.3, -0.27, -0.5);
    this.root.traverse((o) => o.layers.set(VIEW_LAYER));
    this.root.visible = false;
    camera.add(this.root);
  }

  swing(combo: number): void {
    this.swingT = 0;
    this.combo = combo;
  }

  update(dt: number, shown: boolean, s: BladeState): void {
    this.root.visible = shown;
    if (!shown) return;
    this.swingT += dt;
    const charged = s.held >= BLADE.chargeTime;
    this.glow.color.set(charged && Math.floor(performance.now() / 60) % 2 === 0 ? '#ffffff' : RED);
    // At rest: held up at an angle, ready
    let rx = -1.0, rz = 0.45, x = 0;
    if (s.held > 0.12) {
      // Drawing back for the lunge
      const k = Math.min(1, s.held / BLADE.chargeTime);
      rx = -1.0 - k * 0.5;
      rz = 0.5 + k * 0.4;
      x = -k * 0.05;
    }
    if (this.swingT < 0.22) {
      // Sweeps right to left, left to right, then straight down for the third
      const k = this.swingT / 0.22;
      const e = 1 - (1 - k) * (1 - k);
      if (this.combo === 2) {
        rx = -1.6 + e * 1.4;
        rz = 0;
      } else {
        const dir = this.combo === 0 ? 1 : -1;
        rx = -1.3;
        rz = dir * (1.2 - e * 2.4);
        x = dir * (0.1 - e * 0.25);
      }
    }
    this.pivot.rotation.set(rx, 0, rz);
    this.pivot.position.x = x;
  }
}

/**
 * The Edge Blade seen from behind him (third person): a red arc of light sweeping across in front of him
 * with each cut (the last of three, and the lunge, wider and brighter).
 */
export class SlashArc {
  private readonly mesh: THREE.Mesh;
  private readonly mat = new THREE.MeshBasicMaterial({ color: '#ff5a6a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private t = 9;
  private big = false;
  private dir = 1;

  constructor(scene: THREE.Object3D) {
    // A flat crescent: a ring, a little over half of it
    this.mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.5, 24, 1, 0, Math.PI * 1.1), this.mat);
    this.mesh.visible = false;
    this.mesh.rotation.order = 'YXZ';
    scene.add(this.mesh);
  }

  swing(at: { x: number; y: number; z: number }, yaw: number, combo: number): void {
    this.t = 0;
    this.big = combo >= 2;
    this.dir = combo === 1 ? -1 : 1;
    // Upright, just in front of him, facing back toward the camera behind him
    this.mesh.position.set(at.x - Math.sin(yaw) * 0.9, at.y, at.z - Math.cos(yaw) * 0.9);
    this.mesh.rotation.set(-0.3, yaw, 0);
    this.mesh.scale.setScalar(this.big ? 1.35 : 1);
  }

  update(dt: number): void {
    this.t += dt;
    const k = this.t / 0.22;
    this.mesh.visible = k < 1;
    if (!this.mesh.visible) return;
    this.mat.opacity = (this.big ? 0.95 : 0.75) * (1 - k);
    // Sweeping across: down to the right, down to the left, then over the top
    this.mesh.rotation.z = (this.dir > 0 ? -0.4 : Math.PI + 0.4) + this.dir * (k * 1.4 - 0.7) - (this.big ? 0.3 : 0);
  }
}
