// EDGE, drawn: a tall, thin duellist robot in crimson and white, its sword a long sharpened shard that
// glows along its edge. Its poses follow what it's doing (on guard, winding up, cutting, driving the
// blade into the bridge). Also its waves (glowing blades of light skimming the deck at waist height),
// the glow on the bridge section it's about to cut.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { EDGE } from '../game/edge';
import type { Level } from '../game/level';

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

/**
 * The Edge Blade's cut, in either view: a level arc of light in front of him that the blade sweeps
 * out across (brightest just behind its edge, white-hot at the tip), and that hangs in the air along
 * the path a moment after, fading. The third cut, and the lunge, wider and brighter.
 */
export class SlashArc {
  /** Seconds the blade takes to cross, and the afterglow after. */
  static readonly SWEEP = 0.16;
  static readonly LINGER = 0.45;
  private readonly mesh: THREE.Mesh;
  private readonly mat: THREE.ShaderMaterial;
  private t = 9;

  constructor(scene: THREE.Object3D) {
    // A flat fan out in front (-Z), level: u runs across it left to right, v from the inside out
    const steps = 40, spread = 2.5, r0 = 1.4, r1 = 2.7; // where the blade runs: a crescent, not a fan
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = (u - 0.5) * spread;
      for (const [r, v] of [[r0, 0], [r1, 1]] as const) {
        pos.push(Math.sin(a) * r, 0, -Math.cos(a) * r);
        uv.push(u, v);
      }
      if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uHead: { value: 0 }, uFade: { value: 0 }, uDir: { value: 1 }, uPower: { value: 1 }, uColor: { value: new THREE.Color('#ff5a6a') } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform float uHead, uFade, uDir, uPower;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float u = uDir > 0.0 ? 1.0 - vUv.x : vUv.x;   // where along the sweep (0: where it started)
          float behind = uHead - u;
          if (behind < 0.0) discard;                      // the blade hasn't got there yet
          float wake = exp(-behind * 5.0);                // bright just behind the edge
          float band = smoothstep(0.0, 0.6, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y)); // soft inside, crisp out
          float hot = smoothstep(0.72, 0.9, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y)) * wake;
          float ends = smoothstep(0.0, 0.06, u) * smoothstep(0.0, 0.04, uHead - u + 0.04);
          float a = (0.4 + 1.0 * wake) * band * ends * (1.0 - uFade) * uPower;
          vec3 c = mix(uColor, vec3(1.0, 0.95, 0.95), clamp(hot * 1.4, 0.0, 1.0));
          gl_FragColor = vec4(c * a, a);
        }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.rotation.order = 'YXZ';
    scene.add(this.mesh);
  }

  /**
   * A cut from `at` (where it's swung from), facing `yaw`; combo 1 goes left to right, 2 is the big one.
   * `tilt` lifts its far edge (in first person, so you see it face on, not edge on).
   */
  swing(at: { x: number; y: number; z: number }, yaw: number, combo: number, tilt = 0, size = 1): void {
    this.t = 0;
    const big = combo >= 2;
    this.mat.uniforms.uDir.value = combo === 1 ? -1 : 1;
    this.mat.uniforms.uPower.value = big ? 1.25 : 0.9;
    this.mesh.position.set(at.x, at.y, at.z);
    // Level, with a little roll the way the cut goes
    this.mesh.rotation.set(tilt, yaw, big ? 0 : combo === 1 ? -0.12 : 0.12);
    const k = size * (big ? 1.2 : 1);
    this.mesh.scale.set(k, k, k);
  }

  update(dt: number): void {
    this.t += dt;
    const done = SlashArc.SWEEP + SlashArc.LINGER;
    this.mesh.visible = this.t < done;
    if (!this.mesh.visible) return;
    const head = Math.min(1, this.t / SlashArc.SWEEP);
    this.mat.uniforms.uHead.value = 1 - (1 - head) ** 2; // fast out, easing at the end
    this.mat.uniforms.uFade.value = this.t < SlashArc.SWEEP ? 0 : (this.t - SlashArc.SWEEP) / SlashArc.LINGER;
  }
}
