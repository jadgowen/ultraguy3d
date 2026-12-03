// The beam-in, drawn (src/game/beamin.ts has the timing): a column of light at the spot with bands of
// light running down it, a ring on the ground; a bright streak falling out of the sky onto it; then a
// flash as he forms, the column bursting outward and the ring spreading. In first person you're inside
// the column, looking out through it.
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import { beamOutPhase, beamPhase } from '../game/beamin';

const BLUE = new THREE.Color('#7fd0ff');

export class BeamIn {
  readonly root = new THREE.Group();
  private readonly column: THREE.Mesh;
  private readonly colMat: THREE.ShaderMaterial;
  private readonly streak: THREE.Mesh;
  private readonly streakMat: THREE.MeshBasicMaterial;
  private readonly ring: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;

  constructor(scene: THREE.Object3D) {
    const colGeo = new THREE.CylinderGeometry(0.6, 0.6, 7, 32, 1, true);
    colGeo.translate(0, 3.5, 0);
    this.colMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPower: { value: 0 }, uColor: { value: BLUE } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        uniform float uTime, uPower;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float bands = pow(0.5 + 0.5 * sin((vUv.y * 9.0 + uTime * 6.0) * 6.2832), 6.0); // running down
          float threads = 0.6 + 0.4 * sin(vUv.x * 6.2832 * 24.0 + uTime * 2.0);
          float top = 1.0 - smoothstep(0.55, 1.0, vUv.y);                                 // fades out up high
          float foot = 0.6 + 0.4 * (1.0 - smoothstep(0.0, 0.25, vUv.y));                   // brighter at the ground
          float a = (0.22 + 0.6 * bands) * threads * top * foot * uPower;
          vec3 c = mix(uColor, vec3(1.0), bands * 0.6);
          gl_FragColor = vec4(c * a, a);
        }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.column = new THREE.Mesh(colGeo, this.colMat);
    this.column.frustumCulled = false;

    const streakGeo = new THREE.CylinderGeometry(0.16, 0.16, 1, 12, 1, true);
    streakGeo.translate(0, 0.5, 0);
    this.streakMat = new THREE.MeshBasicMaterial({ color: '#e8f8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.streak = new THREE.Mesh(streakGeo, this.streakMat);
    this.streak.frustumCulled = false;

    this.ringMat = new THREE.MeshBasicMaterial({ color: '#9fe0ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 48), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.03;

    this.root.add(this.column, this.streak, this.ring);
    this.root.visible = false;
    scene.add(this.root);
  }

  /** `t`: seconds into the beam-in (null: not beaming in); `at`: his feet. */
  update(t: number | null, at: Vec3, time: number): void {
    const { phase, k } = beamPhase(t ?? 99);
    this.root.visible = t !== null && phase !== 'done';
    if (!this.root.visible) return;
    this.root.position.set(at.x, at.y, at.z);
    this.colMat.uniforms.uTime.value = time;
    this.streak.visible = phase === 'drop';
    if (phase === 'ready') {
      // Waiting: the column shimmers, the ring breathes
      const breathe = 0.5 + 0.5 * Math.sin(time * 5);
      this.colMat.uniforms.uPower.value = Math.min(1, k * 4) * (0.95 + 0.3 * breathe);
      this.column.scale.set(1, 1, 1);
      this.ring.scale.setScalar(1 + 0.08 * breathe);
      this.ringMat.opacity = 0.5 + 0.3 * breathe;
    } else if (phase === 'drop') {
      // The beam falls out of the sky onto the spot
      const bottom = 34 * (1 - k * k);
      this.streak.position.y = bottom;
      this.streak.scale.set(1, 40, 1);
      this.streakMat.opacity = 0.9;
      this.colMat.uniforms.uPower.value = 0.8 + 0.6 * k;
      this.ringMat.opacity = 0.8;
    } else {
      // He's here: the column bursts outward and goes, the ring spreads
      const e = 1 - (1 - k) ** 2;
      this.column.scale.set(1 + e * 2.2, 1 - e * 0.5, 1 + e * 2.2);
      this.colMat.uniforms.uPower.value = 1.6 * (1 - k);
      this.ring.scale.setScalar(1 + e * 5);
      this.ringMat.opacity = 0.9 * (1 - k);
    }
  }

  /** Beaming out: `t` seconds in (src/game/beamin.ts BEAM_OUT); `at`: his feet. */
  out(t: number, at: Vec3, time: number): void {
    const { phase, k } = beamOutPhase(t);
    this.root.visible = phase !== 'gone';
    if (!this.root.visible) return;
    this.root.position.set(at.x, at.y, at.z);
    this.colMat.uniforms.uTime.value = time;
    if (phase === 'gather') {
      // The column comes down round him, brighter and brighter, the ring closing in
      const e = k * k;
      this.streak.visible = false;
      this.column.scale.set(1.6 - 0.6 * e, 1, 1.6 - 0.6 * e);
      this.colMat.uniforms.uPower.value = 0.3 + 1.3 * e;
      this.ring.scale.setScalar(1.8 - 0.8 * e);
      this.ringMat.opacity = 0.4 + 0.5 * e;
    } else {
      // He's gone up it: the light goes after him, the column pinches thin and fades
      this.streak.visible = true;
      this.streak.position.y = 34 * k * k;
      this.streak.scale.set(1, 40, 1);
      this.streakMat.opacity = 0.9 * (1 - k);
      this.column.scale.set(1 - 0.9 * k, 1, 1 - 0.9 * k);
      this.colMat.uniforms.uPower.value = 1.6 * (1 - k);
      this.ring.scale.setScalar(1 + 2 * k);
      this.ringMat.opacity = 0.9 * (1 - k);
    }
  }
}
