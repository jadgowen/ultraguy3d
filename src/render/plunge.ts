// The end of NORMAL's fight (Mission 6), drawn: through the floor of its hall and down, both of you. Neither of you is
// really going anywhere (src/game/normal.ts holds you in the air): it's the shaft round you that's going up. A long well of
// panels and lit seams, streaming; over you the hall, a square of light, getting smaller; far under you the dark. The rubble
// that comes up at you, a ring in the air where each'll go by. And at the end it thins away, and there's the sky.
import * as THREE from 'three';
import { fallHeight, hallFloor, type NormalState } from '../game/normal';
import { beat } from './calm';

const R = 17, DEEP = 56, ROCKS = 14;

const VERT = `
varying vec2 vUv; varying vec3 vAt;
void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vAt = position; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `
uniform float uRun; uniform float uGone; uniform float uTime; uniform vec3 uWall; uniform vec3 uLit; uniform vec3 uGold; uniform float uTop;
varying vec2 vUv; varying vec3 vAt;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  float y = vAt.y - uRun;
  vec2 cell = vec2(floor(vUv.x * 24.0), floor(y / 5.0));
  vec2 in1 = vec2(fract(vUv.x * 24.0), fract(y / 5.0));
  float n = hash(cell);
  if (hash(cell + 3.7) * 0.9 + in1.y * 0.1 < uGone) discard;
  float seam = step(in1.x, 0.03) + step(in1.y, 0.02);
  vec3 col = uWall * (0.55 + 0.6 * n);
  col = mix(col, uWall * 0.18, clamp(seam, 0.0, 1.0));
  // A lit rib every so often, and streaks going by
  float rib = step(fract(y / 20.0), 0.035);
  col = mix(col, uLit * 1.5, rib);
  float lane = step(0.93, hash(vec2(cell.x, 9.0))) * step(0.4, in1.x) * step(in1.x, 0.6);
  col = mix(col, uGold * 1.25, lane * step(0.35, fract(y / 11.0)));
  float win = step(0.86, n) * step(0.25, in1.x) * step(in1.x, 0.75) * step(0.3, in1.y) * step(in1.y, 0.7);
  col = mix(col, uLit * 1.1, win);
  float deep = smoothstep(4.0, 54.0, abs(vAt.y - 4.0));
  col = mix(col, vec3(0.05, 0.02, 0.1), deep * 0.94);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Plunge {
  private readonly g = new THREE.Group();
  private readonly mat: THREE.ShaderMaterial;
  private readonly hole: THREE.Mesh;
  private readonly rocks: { g: THREE.Mesh; ring: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private readonly lines: THREE.InstancedMesh;
  private readonly seeds: number[] = [];
  private gone = 1;
  private run = 0;
  private readonly o = new THREE.Object3D();

  constructor(root: THREE.Object3D) {
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
      uniforms: { uRun: { value: 0 }, uGone: { value: 1 }, uTime: { value: 0 }, uTop: { value: 0 }, uWall: { value: new THREE.Color('#4c3c80') }, uLit: { value: new THREE.Color('#b080ff') }, uGold: { value: new THREE.Color('#ffd050') } },
    });
    const well = new THREE.Mesh(new THREE.CylinderGeometry(R, R, DEEP + 22, 48, 1, true).translate(0, (22 - DEEP) / 2, 0), this.mat);
    const dark = new THREE.MeshBasicMaterial({ color: '#0d0518', side: THREE.DoubleSide, fog: false });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 0.1, 40).rotateX(-Math.PI / 2).translate(0, -DEEP, 0), dark);
    const lid = new THREE.Mesh(new THREE.CircleGeometry(R + 0.1, 40).rotateX(-Math.PI / 2).translate(0, 22, 0), dark);
    this.hole = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d8b8ff', side: THREE.DoubleSide, fog: false }));
    this.hole.position.y = 21.8;
    this.g.add(well, floor, lid, this.hole);
    this.lines = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 5, 0.03), new THREE.MeshBasicMaterial({ color: '#e8d8ff', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false }), 60);
    this.lines.frustumCulled = false;
    for (let i = 0; i < 60; i++) this.seeds.push(Math.random());
    this.g.add(this.lines);
    this.g.visible = false;
    root.add(this.g);
    const stone = new THREE.MeshStandardMaterial({ color: '#7a6aa8', roughness: 0.8, flatShading: true });
    for (let i = 0; i < ROCKS; i++) {
      const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), s = 0.8 + 0.3 * Math.abs(Math.sin(x * 7.1 + y * 5.3 + z * 3.7 + i)); p.setXYZ(k, x * s, y * s, z * s); }
      geo.computeVertexNormals();
      const g = new THREE.Mesh(geo, stone), mat = new THREE.MeshBasicMaterial({ color: '#ff7a3a', transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2), mat);
      g.visible = ring.visible = false;
      root.add(g, ring);
      this.rocks.push({ g, ring, mat });
    }
  }

  /** `on`: falling. Its well comes in all at once as the floor goes, and thins away at the end. */
  sync(n: NormalState | null, on: boolean, ending: boolean, time: number, dt: number): void {
    this.gone = on && !ending ? 0 : Math.min(1, this.gone + dt * 0.8);
    this.g.visible = !!n && this.gone < 1;
    const hold = n ? fallHeight(n.room) : 0;
    if (n && this.g.visible) {
      const c = n.room.centre, fast = Math.min(1, n.fallT / 1.2);
      this.run += dt * 42 * (0.3 + 0.7 * fast);
      this.g.position.set(c.x, hallFloor(n.room) - 23.5, c.z);
      this.mat.uniforms.uRun.value = this.run % 1100;
      this.mat.uniforms.uGone.value = this.gone;
      // The hall you've come out of, going away over you
      const s = 1 / (1 + n.fallT * 0.5);
      this.hole.scale.set(s, 1, s);
      this.hole.visible = this.g.children[2].visible = this.g.children[1].visible = this.gone < 0.3;
      this.seeds.forEach((q, i) => {
        const a = q * 97, r = 2.5 + ((q * 13.7) % 1) * 12;
        this.o.position.set(Math.sin(a) * r, ((q * 311 + time * (50 + q * 40)) % 70) - 50, Math.cos(a) * r);
        this.o.updateMatrix();
        this.lines.setMatrixAt(i, this.o.matrix);
      });
      this.lines.instanceMatrix.needsUpdate = true;
      this.lines.visible = this.gone <= 0;
    }
    this.rocks.forEach((q, i) => {
      const k = n?.rocks[i];
      q.g.visible = q.ring.visible = !!k;
      if (!k) return;
      q.g.position.set(k.x, k.y, k.z);
      q.g.scale.setScalar(k.r);
      q.g.rotation.set(time * (1 + k.seed), k.seed * 6, time * 1.3);
      const to = hold - k.y; // (how far it's still got to come)
      q.ring.visible = to > -1;
      q.ring.position.set(k.x, hold - 0.1, k.z);
      q.ring.scale.setScalar(k.r * (1 + Math.max(0, to) * 0.02));
      q.mat.color.set(to < 14 && beat(time, 14) % 2 ? '#ffffff' : '#ff7a3a');
      q.mat.opacity = Math.min(0.9, Math.max(0.15, 1 - to / 50));
    });
  }
}
