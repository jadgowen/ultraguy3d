// The title screen's scene: UltraGuy on a rooftop over Meridian City, the sun going down. It isn't always the sun.
// Every so often black shutters close in over it and it's CULL's eye, and its look goes across the city taking
// what it passes, down to the bare lines; till he puts a charged shot in it. The sun comes back, and the city
// draws itself in again out from under it. (Coming to the title, the city's drawn in the same way: out from his feet.)
// Its own scene, drawn instead of the game's. What happens when is `titleAt`, all worked out from the time.
import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { SkinId } from '../game/skins';
import { HeroModel } from './hero';
import { skinLook } from './skins';

export const TITLE = {
  /** The city draws itself in: from when, how fast (m/s). */
  draw: { at: 0.25, speed: 105 },
  /** The first look: seconds in; then one every so often. */
  first: 7,
  every: 32,
  /** In a look: the shutters closing; its look crossing the city (from x to x); his charge; the shot; it lands. */
  shut: [0, 1.5],
  scan: { at: [1.9, 9.4], x: [-210, 262] },
  charge: 7.4,
  fire: 9.7,
  hit: 10.25,
  /** The shutters blown open in this long; the city back at this speed (m/s). */
  open: 0.45,
  heal: 100,
};
/** The city's street level, and how far a building takes to go or come back (m of the front's travel). */
const GROUND = -30, SOFT_CUT = 16, SOFT_HEAL = 22;
const CELL = 14, COLS = 32, ROWS = 21, X0 = -208, Z0 = -34;
/** The sun (and the eye): where, and how big. */
const EYE = new THREE.Vector3(24, 34, -190), EYE_R = 17;
const FAR = 1e4;

const clamp = (k: number) => Math.max(0, Math.min(1, k));
const smooth = (k: number) => { const c = clamp(k); return c * c * (3 - 2 * c); };
const ease = (k: number) => 1 - (1 - clamp(k)) ** 3;

export interface TitleState {
  /** How far across its look has got: everything this side of it's gone (-FAR: nothing; FAR: everything). */
  cut: number;
  /** ...and how far the city's come back, out from where. */
  heal: number;
  from: 'him' | 'eye';
  /** The shutters: 0 the sun, 1 the eye. */
  shut: number;
  /** Its look's crossing the city now. */
  looking: boolean;
  /** His charge (0..1); the shot on its way (0..1); seconds since it landed. */
  charge: number;
  shot: number | null;
  since: number | null;
}

/** The title screen, `t` seconds in. */
export function titleAt(t: number): TitleState {
  const calm: TitleState = { cut: -FAR, heal: 0, from: 'him', shut: 0, looking: false, charge: 0, shot: null, since: null };
  if (t < TITLE.first) return { ...calm, cut: FAR, heal: Math.max(0, t - TITLE.draw.at) * TITLE.draw.speed };
  const u = (t - TITLE.first) % TITLE.every, { scan, shut, hit, fire, charge } = TITLE;
  const across = clamp((u - scan.at[0]) / (scan.at[1] - scan.at[0]));
  return {
    cut: across > 0 ? scan.x[0] + (scan.x[1] - scan.x[0]) * across : -FAR,
    heal: Math.max(0, u - hit) * TITLE.heal,
    from: 'eye',
    shut: u < hit ? smooth((u - shut[0]) / (shut[1] - shut[0])) : 1 - ease((u - hit) / TITLE.open),
    looking: across > 0 && u < hit,
    charge: u >= charge && u < fire ? clamp((u - charge) / (fire - charge)) : 0,
    shot: u >= fire && u < hit ? (u - fire) / (hit - fire) : null,
    since: u >= hit ? u - hit : null,
  };
}

/** How gone what's at (x, z) is (0 there, 1 only its lines): the shaders below work it out the same way. */
export function goneAt(s: TitleState, x: number, z: number): number {
  const c = s.from === 'him' ? { x: 0, z: 0 } : EYE_FOOT;
  return smooth((s.cut - x) / SOFT_CUT) * (1 - smooth((s.heal - Math.hypot(x - c.x, z - c.z)) / SOFT_HEAL));
}
const EYE_FOOT = { x: EYE.x, z: -150 };
/** The city's corners (for the tests: all of it goes, all of it comes back). */
export const TITLE_CITY = { x: [X0, X0 + COLS * CELL], z: [Z0 - ROWS * CELL, Z0] };

const NOISE = /* glsl */ `
  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`;
const GONE = /* glsl */ `
  uniform float uCut, uHeal, uTime;
  uniform vec2 uFrom;
  float healed(vec2 c) { return smoothstep(0.0, 1.0, (uHeal - distance(c, uFrom)) / ${SOFT_HEAL.toFixed(1)}); }
  float gone(vec2 c) { return smoothstep(0.0, 1.0, (uCut - c.x) / ${SOFT_CUT.toFixed(1)}) * (1.0 - healed(c)); }`;
/** The air: the far city going off into the colour of the sky behind it. */
const AIR = /* glsl */ `
  uniform float uShut;
  vec3 air(vec3 c, float d) {
    vec3 haze = mix(vec3(0.52, 0.17, 0.27), vec3(0.17, 0.02, 0.07), uShut);
    return mix(c, haze, smoothstep(50.0, 360.0, d) * 0.85);
  }`;
const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

export class TitleScene {
  readonly camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1200);
  private readonly scene = new THREE.Scene();
  private readonly hero: HeroModel;
  private readonly u = {
    uCut: { value: FAR }, uHeal: { value: 0 }, uTime: { value: 0 }, uFrom: { value: new THREE.Vector2() }, uShut: { value: 0 }, uHit: { value: 99 }, uLook: { value: 0 },
  };
  private readonly look: THREE.Mesh;
  private readonly shot: THREE.Mesh;
  private readonly glow: THREE.Mesh;
  private readonly blue = new THREE.PointLight('#6fc0ff', 0, 9, 1.4);
  private readonly sun = new THREE.DirectionalLight('#ff9a50', 2.0);
  private readonly shards: { mesh: THREE.Mesh; dir: THREE.Vector3; spin: THREE.Vector3 }[] = [];
  private readonly lamp: THREE.MeshBasicMaterial;
  private readonly muzzle = new THREE.Vector3();
  private readonly fired = new THREE.Vector3();
  private readonly mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  /** For those who'd rather nothing moved about: the city and the sun, still. */
  private readonly still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private t = 0;
  private hadShot = false;

  constructor() {
    this.sky();
    this.city();
    this.streets();
    this.eye();
    this.motes();
    this.look = this.sheet();
    this.lamp = this.roof();
    this.sun.position.copy(EYE).multiplyScalar(0.2);
    const fill = new THREE.DirectionalLight('#8fa8ff', 1.5);
    fill.position.set(-5, 4, 7);
    this.scene.add(this.sun, fill, new THREE.HemisphereLight('#9a80d8', '#38203a', 0.9), this.blue);
    this.hero = new HeroModel(this.scene);
    const ball = new THREE.SphereGeometry(1, 16, 12);
    this.shot = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fe0ff').multiplyScalar(2) }));
    this.glow = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: '#4aa8ff', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.scene.add(this.shot, this.glow);
    addEventListener('pointermove', (e) => {
      this.mouse.x = (e.clientX / innerWidth) * 2 - 1;
      this.mouse.y = (e.clientY / innerHeight) * 2 - 1;
    });
  }

  /** The loaded hero (a copy of him), and a room for him to reflect. */
  useModel(gltf: GLTF, env: THREE.Texture): void {
    const copy = cloneSkinned(gltf.scene) as THREE.Group;
    copy.rotation.set(0, 0, 0); // (the game's own has been turned to face -Z already; copied, its half turn comes out as two odd angles, and turned again he'd face back at you)
    this.hero.useModel({ ...gltf, scene: copy });
    this.hero.setEnvironment(env);
  }

  /** Coming to the title: from the start, him in the suit he's wearing. */
  begin(skin: SkinId): void {
    this.t = this.still ? TITLE.first - 0.01 : 0;
    this.hadShot = false;
    const look = skinLook(skin);
    this.hero.setColors(look.main, look.light, look);
  }

  update(dt: number, aspect: number): void {
    if (!this.still) this.t += dt;
    const t = this.t, s = titleAt(t), u = this.u;
    u.uTime.value = t;
    u.uCut.value = s.cut;
    u.uHeal.value = s.heal;
    if (s.from === 'him') u.uFrom.value.set(0, 0);
    else u.uFrom.value.set(EYE_FOOT.x, EYE_FOOT.z);
    u.uShut.value = s.shut;
    u.uHit.value = s.since ?? 99;
    u.uLook.value += ((s.looking ? 1 : 0) - u.uLook.value) * Math.min(1, dt * 6);
    this.sun.color.set('#ff9a50').lerp(new THREE.Color('#ff2a3a'), s.shut);
    this.sun.intensity = 2.0 - s.shut * 0.8 + (s.since !== null ? 3 * Math.exp(-s.since * 3) : 0);
    this.lamp.color.setScalar(1).multiply(new THREE.Color('#ff3a30')).multiplyScalar(t % 1.6 < 0.2 ? 2 : 0.25);

    // Its look: a sheet of light from the eye down to the line it's got to
    this.look.visible = u.uLook.value > 0.02;
    if (this.look.visible) {
      const p = this.look.geometry.attributes.position as THREE.BufferAttribute;
      const x = s.looking ? s.cut : p.getX(1);
      p.setXYZ(1, x, GROUND, Z0 + 6);
      p.setXYZ(2, x, GROUND, Z0 - ROWS * CELL);
      p.needsUpdate = true;
    }

    // Him: stood watching it; then the cannon up, charging; and he fires
    const yaw = Math.atan2(-EYE.x, -EYE.z) , pitch = Math.atan2(EYE.y - 1.4, -EYE.z);
    const up = s.charge > 0 || s.shot !== null || (s.since !== null && s.since < 0.6);
    if (s.shot !== null && !this.hadShot) this.hero.fire(2);
    this.hadShot = s.shot !== null;
    this.hero.update(this.still ? 0 : dt, {
      pos: { x: 0, y: 0, z: 0 }, yaw: up ? yaw : yaw + 0.32, pitch: up ? pitch : 0, speed: 0, grounded: true, vy: 0, sliding: false,
      chargeLevel: s.charge > 0.75 ? 2 : s.charge > 0.35 ? 1 : 0, charge: s.charge * 2, downFor: 0, shown: true, time: t,
    }, true);
    this.scene.updateMatrixWorld();
    this.hero.muzzleWorld(this.muzzle);
    if (s.shot === null) this.fired.copy(this.muzzle);
    const at = this.shot.position, k = s.shot ?? 0;
    at.copy(this.fired).lerp(EYE, k ** 1.4);
    this.shot.visible = s.charge > 0.05 || s.shot !== null;
    this.glow.visible = this.shot.visible;
    const r = s.shot !== null ? 0.13 + k * 1.5 : (0.02 + 0.09 * s.charge) * (1 + 0.12 * Math.sin(t * 40));
    this.shot.scale.setScalar(r);
    this.glow.position.copy(at);
    this.glow.scale.setScalar(r * 2.4);
    this.blue.position.copy(this.muzzle);
    this.blue.intensity = s.charge * 7 + (s.shot !== null ? 9 * (1 - k) : 0);

    // The shutters, in bits
    for (const b of this.shards) {
      b.mesh.visible = s.since !== null && s.since < 3.5;
      if (!b.mesh.visible) continue;
      const q = s.since!;
      b.mesh.position.copy(EYE).addScaledVector(b.dir, EYE_R * 0.5 + q * 26);
      b.mesh.position.y -= q * q * 9;
      b.mesh.rotation.set(b.spin.x * q, b.spin.y * q, b.spin.z * q);
      b.mesh.scale.setScalar(1 - smooth((q - 1.5) / 2));
    }

    // The camera: over his shoulder with room for the menu on the left; it breathes, leans a little with the
    // mouse, and settles in as the city's drawn
    const m = this.mouse, soft = Math.min(1, dt * 3);
    m.sx += (m.x - m.sx) * soft;
    m.sy += (m.y - m.sy) * soft;
    const wide = clamp((aspect - 0.7) / 0.9), come = this.still ? 0 : 1 - ease(t / 3.2);
    const kick = s.since !== null && !this.still ? Math.exp(-s.since * 5) * 0.05 : 0;
    const cam = this.camera, sway = this.still ? 0 : 1;
    cam.position.set(-1.95 * wide - 0.15 + (m.sx * 0.22 + Math.sin(t * 0.21) * 0.08) * sway, 1.75 - m.sy * 0.1 * sway + come * 0.5 + Math.sin(t * 60) * kick, 6.2 + (1 - wide) * 2 + come * 1.6);
    cam.lookAt(-1.95 * wide - 0.15 + m.sx * 0.5 * sway, 2.1 + Math.sin(t * 0.17) * 0.1 * sway - (1 - wide) * 1.6, -10);
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
  }

  render(renderer: THREE.WebGLRenderer): void {
    renderer.clear();
    renderer.render(this.scene, this.camera);
  }

  // --- What's in it ---

  private sky(): void {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { ...this.u, uSun: { value: EYE.clone().normalize() } },
      vertexShader: /* glsl */ `varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec3 vD;
        uniform vec3 uSun;
        uniform float uShut, uHit, uTime;
        ${NOISE}
        float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec3 d = normalize(vD);
          float h = max(d.y, 0.0), a = max(dot(d, uSun), 0.0);
          vec3 day = mix(vec3(0.95, 0.30, 0.16), vec3(0.45, 0.10, 0.30), smoothstep(0.0, 0.13, h));
          day = mix(day, vec3(0.055, 0.035, 0.17), smoothstep(0.08, 0.36, h));
          day = mix(day, vec3(0.008, 0.012, 0.05), smoothstep(0.3, 0.75, h));
          vec3 eye = mix(vec3(0.30, 0.015, 0.05), vec3(0.03, 0.004, 0.03), smoothstep(0.0, 0.2, h));
          eye = mix(eye, vec3(0.003, 0.003, 0.012), smoothstep(0.12, 0.5, h));
          vec3 c = mix(day, eye, uShut);
          // Light round the sun; long thin clouds catching it
          c += mix(vec3(1.0, 0.42, 0.12), vec3(0.8, 0.04, 0.06), uShut) * (pow(a, 40.0) * 0.4 + pow(a, 6.0) * 0.16);
          float n = noise(vec2(atan(d.x, -d.z) * 5.0 + uTime * 0.012, h * 46.0)) * 0.6 + noise(vec2(atan(d.x, -d.z) * 13.0 + uTime * 0.02, h * 110.0)) * 0.4;
          float cloud = smoothstep(0.55, 0.8, n) * smoothstep(0.02, 0.08, h) * (1.0 - smoothstep(0.2, 0.42, h));
          c = mix(c, mix(vec3(1.0, 0.42, 0.28), vec3(0.20, 0.01, 0.04), uShut) * (0.45 + pow(a, 8.0) * 0.7), cloud * 0.55);
          // Stars, up where it's dark
          vec2 g = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0))) * 90.0, i = floor(g);
          float s = hash(i);
          c += vec3(0.8, 0.88, 1.0) * step(0.965, s) * smoothstep(0.22, 0.0, length(fract(g) - 0.5)) * smoothstep(0.22, 0.5, h) * (0.6 + 0.4 * sin(uTime * 2.0 + s * 400.0));
          c += vec3(1.0, 0.75, 0.4) * exp(-uHit * 3.0) * (0.10 + pow(a, 12.0) * 0.8);
          gl_FragColor = vec4(c, 1.0);
          ${OUT}
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), mat);
    mesh.renderOrder = -2;
    this.scene.add(mesh);
  }

  /** The sun, and the shutters that close over it: black blades round a red pupil, a ring, a viewfinder's brackets. */
  private eye(): void {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: /* glsl */ `varying vec2 vP; void main() { vP = (uv - 0.5) * 5.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vP;
        uniform float uShut, uHit, uTime, uLook;
        float line(float d, float w) { float f = fwidth(d); return 1.0 - smoothstep(w, w + f * 1.5, abs(d)); }
        void main() {
          vec2 p = vP;
          float r = length(p), px = fwidth(r);
          float disc = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
          // The sun
          vec3 sun = mix(vec3(1.05, 0.34, 0.12), vec3(1.15, 0.78, 0.30), smoothstep(-0.9, 0.7, p.y));
          // The pupil: red, white hot in the middle, darting a little as it looks
          vec2 q = p - vec2(sin(uTime * 0.9), sin(uTime * 1.3) * 0.5) * 0.06 * uLook;
          vec3 pupil = mix(vec3(2.4, 0.16, 0.14), vec3(3.0, 2.4, 2.1), smoothstep(0.17, 0.05, length(q)));
          vec3 c = mix(sun, pupil, smoothstep(0.5, 1.0, uShut));
          // The shutters: eight blades, turning as they close
          float open = mix(1.12, 0.3 + 0.02 * sin(uTime * 7.0) * uLook, uShut), turn = uShut * 1.5, d = -9.0, seam = 0.0;
          for (int i = 0; i < 8; i++) {
            float a = float(i) * 0.7853982 + turn;
            vec2 n = vec2(cos(a), sin(a));
            float e = dot(p, n) - open;
            d = max(d, e);
            seam = max(seam, line(e, 0.004) * step(0.0, dot(p, vec2(-n.y, n.x))));
          }
          float blade = smoothstep(-px, px, d) * step(0.001, uShut);
          vec3 steel = vec3(0.012, 0.012, 0.026) + vec3(0.10, 0.02, 0.05) * smoothstep(0.9, 0.3, r);
          steel += vec3(0.55, 0.55, 0.75) * seam * 0.35 + vec3(2.2, 0.25, 0.2) * smoothstep(0.07, 0.0, d) * uShut;
          c = mix(c, steel, blade);
          float alpha = disc;
          // Its ring and ticks, and the brackets round it, pulling in as it shuts
          float ring = line(r - 1.07, 0.018);
          float ticks = step(1.13, r) * step(r, 1.2) * step(0.9, cos(atan(p.y, p.x) * 48.0));
          float b = mix(2.3, 1.55, uShut);
          vec2 m = abs(p);
          float box = max(m.x, m.y), corner = line(box - b, 0.016) * step(b - 0.42, min(m.x, m.y));
          float rec = 1.0 - smoothstep(0.05, 0.05 + px, length(p - vec2(b - 0.18, b - 0.18)));
          float marks = max(max(ring, ticks * 0.6), corner) * uShut;
          c = mix(c, vec3(1.25, 1.2, 1.3), marks);
          alpha = max(alpha, marks);
          float on = rec * uShut * step(0.5, fract(uTime * 1.1));
          c = mix(c, vec3(2.4, 0.2, 0.18), on);
          alpha = max(alpha, on);
          // Hit: a flash, and a ring going out
          float flash = exp(-uHit * 5.0);
          c += vec3(1.1, 0.95, 0.7) * flash * disc;
          float wave = smoothstep(0.16, 0.0, abs(r - 1.0 - uHit * 4.0)) * exp(-uHit * 3.2);
          c = mix(c, vec3(1.8, 1.4, 0.8), wave);
          alpha = max(alpha, wave);
          gl_FragColor = vec4(c, alpha);
          ${OUT}
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(EYE_R * 5, EYE_R * 5), mat);
    mesh.position.copy(EYE);
    mesh.lookAt(0, 1.7, 5);
    this.scene.add(mesh);
    const rnd = random(5);
    const black = new THREE.MeshBasicMaterial({ color: '#07070f', side: THREE.DoubleSide });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + rnd() * 0.3, size = 1.6 + rnd() * 3.6;
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-size, -size * 0.4, 0), new THREE.Vector3(size, -size * 0.2, 0), new THREE.Vector3(size * 0.2, size, 0)]);
      const b = new THREE.Mesh(g, black);
      b.visible = false;
      this.shards.push({ mesh: b, dir: new THREE.Vector3(Math.cos(a), Math.sin(a) + 0.3, 0.2 + rnd() * 0.8).multiplyScalar(0.5 + rnd() * 0.7), spin: new THREE.Vector3(rnd() * 8 - 4, rnd() * 8 - 4, rnd() * 8 - 4) });
      this.scene.add(b);
    }
  }

  /** The buildings: boxes, some stepped, all in one draw. Solid, or bare lines, or somewhere between. */
  private city(): void {
    const rnd = random(23), boxes: { x: number; z: number; y: number; w: number; d: number; h: number; cx: number; cz: number; tint: number }[] = [];
    for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
      const cx = X0 + (i + 0.5) * CELL, cz = Z0 - (j + 0.5) * CELL;
      // (low in front of the sun and near, so there's a view; taller off to the sides and further away)
      const side = Math.min(1, Math.abs(cx - EYE.x * (-cz / 190)) / 80), back = Math.min(1, j / 9), tint = rnd();
      if (rnd() < 0.05) continue; // a gap: a square
      let h = 7 + rnd() * 13 + side * rnd() * 22 + back * rnd() * 12;
      if (rnd() < 0.05 + side * 0.06) h += 14 + rnd() * 18;
      const w = 7.4 + rnd() * 2.8, d = 7.4 + rnd() * 2.8;
      boxes.push({ x: cx, z: cz, y: 0, w, d, h, cx, cz, tint });
      if (h > 20 && rnd() < 0.7) {
        const k = 0.45 + rnd() * 0.3, h2 = 3 + rnd() * h * 0.35;
        boxes.push({ x: cx, z: cz, y: h, w: w * k, d: d * k, h: h2, cx, cz, tint });
        if (rnd() < 0.5) boxes.push({ x: cx, z: cz, y: h + h2, w: 0.4, d: 0.4, h: 4 + rnd() * 7, cx, cz, tint });
      }
    }
    const geo = new THREE.InstancedBufferGeometry(), unit = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    geo.index = unit.index;
    geo.setAttribute('position', unit.attributes.position);
    geo.setAttribute('normal', unit.attributes.normal);
    const put = (name: string, n: number, f: (b: (typeof boxes)[number]) => number[]) => geo.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(boxes.flatMap(f)), n));
    put('aAt', 3, (b) => [b.x, GROUND + b.y, b.z]);
    put('aSize', 3, (b) => [b.w, b.h, b.d]);
    put('aCell', 3, (b) => [b.cx, b.cz, b.tint]);
    geo.instanceCount = boxes.length;
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: /* glsl */ `
        attribute vec3 aAt, aSize, aCell;
        varying vec3 vL, vW;
        flat varying vec3 vN, vSize, vCell;
        flat varying float vGone, vHeal;
        ${GONE}
        void main() {
          vSize = aSize; vCell = aCell; vN = normal; vL = position * aSize; vW = vL + aAt;
          vGone = gone(aCell.xy + (aCell.z - 0.5) * 9.0); vHeal = healed(aCell.xy);
          gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vL, vW;
        flat varying vec3 vN, vSize, vCell;
        flat varying float vGone, vHeal;
        uniform float uTime;
        uniform vec2 uFrom;
        ${NOISE}
        ${AIR}
        void main() {
          bool top = abs(vN.y) > 0.5;
          vec2 f = top ? vL.xz + vSize.xz * 0.5 : vec2((abs(vN.x) > 0.5 ? vL.z + vSize.z * 0.5 : vL.x + vSize.x * 0.5), vL.y);
          vec2 s = top ? vSize.xz : vec2(abs(vN.x) > 0.5 ? vSize.z : vSize.x, vSize.y);
          float dist = distance(vW, cameraPosition);
          vec2 m = min(f, s - f);
          float e = min(m.x, m.y), px = dist * 0.0011;
          float edge = 1.0 - smoothstep(px, px * 2.2 + 0.02, e);
          float level = vSize.y * (1.0 - vGone);
          float working = vGone * (1.0 - vGone) * 4.0;
          vec3 hot = vHeal > 0.001 ? vec3(1.5, 1.0, 0.35) : vec3(2.2, 0.35, 0.3);
          if (vGone > 0.999 || (vGone > 0.0 && vL.y > level)) {
            if (edge < 0.5) discard;
            gl_FragColor = vec4(air(mix(vec3(0.10, 0.20, 0.42), hot, working), dist), 1.0);
          } else {
            if (!gl_FrontFacing) discard;
            vec3 wall = mix(vec3(0.045, 0.040, 0.105), vec3(0.085, 0.045, 0.12), vCell.z);
            // The low sun down the sides; the tops catching the sky
            float lit = max(0.0, dot(vN, normalize(vec3(0.1, 0.35, -1.0))));
            if (abs(vN.x) > 0.5) lit = sign(vN.x) == sign(24.0 - vW.x) ? 0.34 : 0.0;
            wall += mix(vec3(0.95, 0.33, 0.14), vec3(0.42, 0.02, 0.05), uShut) * lit * (0.35 + 0.65 * smoothstep(0.0, 26.0, vL.y));
            if (!top && vSize.x > 1.0) {
              // Windows: some lit, a few going on and off
              vec2 grid = vec2(1.15, 1.5), g = f / grid, i = floor(g), q = fract(g);
              float r = hash(i + vCell.xy * 0.37 + vN.xz * 7.0);
              float on = step(0.66, r) * step(0.08, fract(r * 57.0 + uTime * 0.02 * step(0.95, fract(r * 91.0))));
              float pane = step(0.22, q.x) * step(q.x, 0.78) * step(0.26, q.y) * step(q.y, 0.74) * step(0.6, m.x) * step(0.8, m.y);
              float fine = smoothstep(150.0, 330.0, dist);
              vec3 lamp = fract(r * 17.0) > 0.82 ? vec3(0.35, 0.85, 1.05) : vec3(1.15, 0.66, 0.26);
              wall += lamp * mix(on * pane, 0.09, fine) * mix(0.85, 0.35, uShut);
            }
            wall += vec3(0.35, 0.16, 0.16) * edge * 0.35;
            // Where it's being cut, or drawn in: a hot line
            wall += hot * smoothstep(1.3, 0.0, level - vL.y) * step(0.001, vGone);
            wall += vec3(1.0, 0.6, 0.25) * vHeal * working * 0.5;
            gl_FragColor = vec4(air(wall, dist), 1.0);
          }
          ${OUT}
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  /** The streets: dark blocks, lit roads, cars; cut, a bare grid. */
  private streets(): void {
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: /* glsl */ `varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec3 vW;
        ${GONE}
        ${NOISE}
        ${AIR}
        float cars(float along, float across, float lane, float way) {
          float p = along * way + uTime * (7.0 + hash(vec2(lane, way)) * 5.0), n = floor(p / 9.0);
          return step(0.45, hash(vec2(n, lane + way * 3.0))) * smoothstep(1.1, 0.2, abs(fract(p / 9.0) * 9.0 - 4.5)) * smoothstep(0.55, 0.15, abs(across - way * 0.95));
        }
        void main() {
          vec2 g = (vW.xz - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / ${CELL.toFixed(1)}, i = floor(g), r = (g - floor(g + 0.5)) * ${CELL.toFixed(1)};
          float dist = distance(vW, cameraPosition);
          float x = gone(vW.xz);
          vec3 c = vec3(0.022, 0.018, 0.05);
          float road = max(smoothstep(2.3, 1.8, abs(r.x)), smoothstep(2.3, 1.8, abs(r.y)));
          c = mix(c, vec3(0.10, 0.055, 0.08), road);
          c += vec3(1.3, 0.85, 0.45) * cars(vW.z, r.x, floor(g.x + 0.5), 1.0) + vec3(1.2, 0.12, 0.08) * cars(vW.z, r.x, floor(g.x + 0.5), -1.0);
          float w = dist * 0.0016;
          float wire = max(smoothstep(w * 2.0 + 0.03, w, abs(r.x)), smoothstep(w * 2.0 + 0.03, w, abs(r.y)));
          c = mix(c, vec3(0.004, 0.006, 0.016) + vec3(0.06, 0.13, 0.30) * wire, x);
          float at = distance(vW.xz, uFrom) - uHeal;
          c += vec3(1.5, 0.9, 0.35) * smoothstep(7.0, 0.0, abs(at)) * step(0.01, uHeal) * step(vW.x, uCut) * 0.8;
          gl_FragColor = vec4(air(c, dist), 1.0);
          ${OUT}
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 520).rotateX(-Math.PI / 2), mat);
    mesh.position.set(0, GROUND, -230);
    this.scene.add(mesh);
  }

  /** Bits coming off what's cut, going up. */
  private motes(): void {
    const rnd = random(61), n = 1500, at = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      at.set([X0 + rnd() * COLS * CELL, GROUND + rnd() * 18, Z0 - rnd() ** 1.4 * ROWS * CELL], i * 3);
      seed[i] = rnd();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: /* glsl */ `
        attribute float aSeed;
        varying float vA;
        ${GONE}
        void main() {
          // How long since the look went over it (its speed, near enough)
          float k = (uCut - position.x) / (70.0 + aSeed * 90.0) * step(uCut, 9000.0);
          vA = step(0.0001, k) * (1.0 - smoothstep(0.5, 1.0, k)) * (1.0 - healed(position.xz));
          vec3 p = position + vec3(sin(aSeed * 90.0 + k * 5.0) * 2.0, k * (16.0 + aSeed * 26.0), 0.0);
          vec4 v = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * v;
          gl_PointSize = vA > 0.0 ? clamp((260.0 + aSeed * 420.0) / -v.z, 1.5, 9.0) : 0.0;
        }`,
      fragmentShader: /* glsl */ `varying float vA; void main() { if (vA <= 0.0) discard; gl_FragColor = vec4(vec3(1.5, 0.35, 0.3) * vA, 1.0); ${OUT} }`,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.scene.add(pts);
  }

  private sheet(): THREE.Mesh {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([EYE.x, EYE.y, EYE.z, 0, 0, 0, 0, 0, 0]), 3));
    geo.setAttribute('aDown', new THREE.BufferAttribute(new Float32Array([0, 1, 1]), 1));
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: /* glsl */ `attribute float aDown; varying float vK; varying vec3 vW; void main() { vK = aDown; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying float vK; varying vec3 vW;
        uniform float uLook, uTime;
        void main() {
          float a = 0.05 + 0.16 * pow(vK, 3.0) + 0.9 * smoothstep(1.2, 0.0, vW.y - ${GROUND.toFixed(1)});
          a *= 0.85 + 0.15 * sin(vW.z * 0.9 + uTime * 9.0);
          gl_FragColor = vec4(vec3(1.7, 0.28, 0.26) * a * uLook, 1.0);
          ${OUT}
        }`,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  /** The roof he's on: its edge, a mast with a lamp. */
  private roof(): THREE.MeshBasicMaterial {
    const mat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.15 });
    const box = (m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      this.scene.add(b);
      return b;
    };
    const slab = mat('#3a3452'), lip = mat('#584a68'), dark = mat('#2a2640');
    box(slab, 26, 30, 12, 6, -15, 5.2);
    box(lip, 26, 0.16, 0.42, 6, 0.0, -0.75);
    for (let i = 0; i < 12; i++) box(dark, 0.03, 0.012, 12, -5 + i * 2, 0.006, 5.2);
    box(dark, 0.045, 3.0, 0.045, 1.7, 1.5, -0.35);
    for (const [y, w] of [[2.0, 0.7], [2.5, 0.45]] as const) box(dark, w, 0.025, 0.025, 1.7, y, -0.35);
    const lamp = new THREE.MeshBasicMaterial({ color: '#ff3a30' });
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), lamp);
    l.position.set(1.7, 3.05, -0.35);
    this.scene.add(l);
    return lamp;
  }
}

/** The same numbers every time. */
function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
