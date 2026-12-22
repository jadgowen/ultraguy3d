// The Edge Blade's third cut throws a wave of light (src/game/blade.ts, SlashWave): a vertical slice flying on
// ahead of him. Drawn as a tall crescent standing on its edge, bulging the way it flies (seen side on, the cut's
// arc), and a slit of light down its middle that faces the camera (seen from behind him, a bright vertical line
// splitting the world). White-hot at its edge, EDGE's red round it, flickering, fading as it goes.
import * as THREE from 'three';
import { BLADE, type SlashWave } from '../game/blade';
import { TOOLS } from '../game/tools';
import { throb } from './calm';

const RED = new THREE.Color(TOOLS.edgeBlade.colour);

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';

/** The crescent: u from its top tip to its bottom tip, v from its inside (behind) to its leading edge. */
function crescent(height: number, bulge: number, thick: number): THREE.BufferGeometry {
  const steps = 32, spread = 2.1; // radians of arc
  const r = height / 2 / Math.sin(spread / 2);
  const back = Math.cos(spread / 2) * r; // (so its tips sit at z 0 and its middle bulges forward)
  const pos: number[] = [], uv: number[] = [], index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = (0.5 - u) * spread;
    // (thinner at the tips: a crescent)
    const t = thick * Math.sin(u * Math.PI) ** 0.7;
    for (const [rr, v] of [[r - t, 0], [r, 1]] as const) {
      pos.push(0, Math.sin(a) * rr, -(Math.cos(a) * rr - back) * (bulge / (r - back)));
      uv.push(u, v);
    }
    if (i < steps) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  return geo;
}

class Wave {
  readonly root = new THREE.Group();
  private readonly arc: THREE.ShaderMaterial;
  private readonly slit: THREE.ShaderMaterial;
  private readonly slitMesh: THREE.Mesh;

  constructor() {
    const common = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide } as const;
    this.arc = new THREE.ShaderMaterial({
      uniforms: { uFade: { value: 1 }, uColor: { value: RED }, uTime: { value: 0 } },
      vertexShader: VERT,
      fragmentShader: `
        uniform float uFade, uTime;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float ends = smoothstep(0.0, 0.12, vUv.x) * smoothstep(0.0, 0.12, 1.0 - vUv.x);
          float edge = smoothstep(0.55, 1.0, vUv.y);
          float hot = smoothstep(0.85, 1.0, vUv.y);
          float ripple = 0.85 + 0.15 * sin(vUv.x * 40.0 - uTime * 50.0);
          float a = (0.4 + 1.1 * edge) * ends * ripple * uFade;
          vec3 c = mix(uColor, vec3(1.0, 0.96, 0.96), hot);
          gl_FragColor = vec4(c * a, a);
        }`,
      ...common,
    });
    this.slit = new THREE.ShaderMaterial({
      uniforms: { uFade: { value: 1 }, uColor: { value: RED } },
      vertexShader: VERT,
      fragmentShader: `
        uniform float uFade;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float x = abs(vUv.x - 0.5) * 2.0;           // 0 down its middle, 1 at its sides
          float y = abs(vUv.y - 0.5) * 2.0;
          float core = exp(-x * x * 60.0);             // a hair of white
          float glow = exp(-x * x * 3.5);              // red round it
          float ends = 1.0 - smoothstep(0.55, 1.0, y);
          float a = (core * 1.5 + glow * 0.6) * ends * uFade;
          vec3 c = mix(uColor, vec3(1.0), clamp(core * 1.3, 0.0, 1.0));
          gl_FragColor = vec4(c * a, a);
        }`,
      ...common,
    });
    const h = BLADE.waveHalfHeight * 2;
    const arc = new THREE.Mesh(crescent(h, 0.6, 0.5), this.arc);
    this.slitMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.1, h * 0.95), this.slit);
    this.slitMesh.position.z = -0.4; // (at the crescent's bulge)
    for (const m of [arc, this.slitMesh]) {
      m.frustumCulled = false;
      m.castShadow = false;
      m.renderOrder = 5;
    }
    this.root.add(arc, this.slitMesh);
  }

  show(w: SlashWave, camera: THREE.Camera, time: number): void {
    this.root.visible = true;
    this.root.position.set(w.pos.x, w.pos.y, w.pos.z);
    this.root.rotation.set(0, w.yaw, 0);
    // In at once, out over its last third; it grows a little as it flies, and flickers
    const k = w.t / BLADE.waveLife;
    const fade = Math.min(1, (1 - k) * 3) * (0.9 + 0.1 * throb(time, 90));
    const grow = 0.85 + 0.35 * Math.min(1, k * 2);
    this.root.scale.set(1, grow, grow);
    this.arc.uniforms.uFade.value = fade;
    this.arc.uniforms.uTime.value = time;
    this.slit.uniforms.uFade.value = fade;
    // The slit turns about its own upright to face the camera
    this.root.updateMatrixWorld(true);
    const at = this.slitMesh.getWorldPosition(new THREE.Vector3());
    const cam = camera.getWorldPosition(new THREE.Vector3());
    this.slitMesh.rotation.y = Math.atan2(cam.x - at.x, cam.z - at.z) - w.yaw;
  }
}

/** Every wave in flight, drawn where the sim has it. */
export class SlashWaves {
  private readonly pool: Wave[] = [];

  constructor(private readonly scene: THREE.Object3D) {}

  update(waves: readonly SlashWave[], camera: THREE.Camera, time: number): void {
    while (this.pool.length < waves.length) {
      const w = new Wave();
      this.pool.push(w);
      this.scene.add(w.root);
    }
    this.pool.forEach((p, i) => {
      if (i < waves.length) p.show(waves[i], camera, time);
      else p.root.visible = false;
    });
  }

  /** For tests: how many are showing. */
  get showing(): number {
    return this.pool.filter((p) => p.root.visible).length;
  }
}
