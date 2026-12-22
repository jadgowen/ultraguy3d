// Painted skies: SKYBOX's faces (day outside, night within), the panels it throws, and the dome over the
// course, whose colours change leg to leg (the coast's blue, the backface's flat grey, the void).
import * as THREE from 'three';
import { NOISE, UNMADE } from './unmade';

/** Where the sun is, off the coast. */
export const SUN = new THREE.Vector3(0.52, 0.34, -0.78).normalize();

const cache = new Map<string, THREE.CanvasTexture>();

/** A painted sky, 256 square: day (blue, clouds, a sun low on it) or night (deep blue, stars, a moon). */
export function skyTexture(kind: 'day' | 'night'): THREE.CanvasTexture {
  const hit = cache.get(kind);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 768;
  const g = c.getContext('2d')!;
  g.scale(3, 3);
  let seed = kind === 'day' ? 3 : 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const grad = g.createLinearGradient(0, 0, 0, 256);
  if (kind === 'day') {
    grad.addColorStop(0, '#2f7fe0');
    grad.addColorStop(0.7, '#8cc8ff');
    grad.addColorStop(1, '#e8f6ff');
  } else {
    grad.addColorStop(0, '#04061a');
    grad.addColorStop(0.75, '#141a48');
    grad.addColorStop(1, '#2a2a6a');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  if (kind === 'day') {
    // A sun, low, and clouds (heaps of puffs)
    const sun = g.createRadialGradient(190, 170, 4, 190, 170, 46);
    sun.addColorStop(0, 'rgba(255,250,220,1)');
    sun.addColorStop(0.3, 'rgba(255,240,180,0.8)');
    sun.addColorStop(1, 'rgba(255,240,180,0)');
    g.fillStyle = sun;
    g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 9; k++) {
      const cx = r() * 256, cy = 40 + r() * 170, w = 30 + r() * 50;
      for (let i = 0; i < 7; i++) {
        g.fillStyle = `rgba(255,255,255,${0.55 + r() * 0.35})`;
        g.beginPath();
        g.arc(cx + (r() - 0.5) * w, cy + (r() - 0.5) * w * 0.25, 8 + r() * 12, 0, Math.PI * 2);
        g.fill();
      }
    }
  } else {
    for (let i = 0; i < 140; i++) {
      g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`;
      const s = r() < 0.1 ? 2 : 1;
      g.fillRect(r() * 256, r() * 230, s, s);
    }
    g.fillStyle = '#f0f0ff';
    g.beginPath();
    g.arc(70, 60, 16, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#141a48';
    g.beginPath();
    g.arc(78, 55, 14, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cache.set(kind, tex);
  return tex;
}

/** A third of a sky (col, row 0..2), for one of the near face's tiles. */
export function skyTile(kind: 'day' | 'night', col: number, row: number): THREE.Texture {
  const t = skyTexture(kind).clone();
  t.repeat.set(1 / 3, 1 / 3);
  t.offset.set(col / 3, 1 - (row + 1) / 3);
  t.needsUpdate = true;
  return t;
}

export interface SkyLook {
  top: string;
  bottom: string;
  fog: string;
  near: number;
  far: number;
  /** How much the stars show. */
  stars: number;
  /** The sun's light, and the light from the sky and ground. */
  sun: string;
  sunI: number;
  sky: string;
  ground: string;
}

/** Each leg's sky. */
export const LOOKS: Record<'coast' | 'backface' | 'pipeline' | 'void' | 'skybox', SkyLook> = {
  coast: { top: '#1f6fd0', bottom: '#a8d8f4', fog: '#c4dcea', near: 170, far: 540, stars: 0, sun: '#ffe2b4', sunI: 3.1, sky: '#a8d0f4', ground: '#4a5a58' },
  backface: { top: '#4a4e5e', bottom: '#a4a6b0', fog: '#8e909c', near: 90, far: 400, stars: 0, sun: '#e8e8f0', sunI: 1.3, sky: '#c0c2cc', ground: '#4a4c54' },
  pipeline: { top: '#06080e', bottom: '#0c1220', fog: '#070a12', near: 60, far: 260, stars: 0, sun: '#b0f4ff', sunI: 1.1, sky: '#3a6a80', ground: '#141826' },
  void: { top: '#04030e', bottom: '#120824', fog: '#0a0616', near: 150, far: 470, stars: 1, sun: '#c8b0ff', sunI: 1.4, sky: '#6a50a0', ground: '#100818' },
  skybox: { top: '#060418', bottom: '#200c34', fog: '#120820', near: 150, far: 480, stars: 1, sun: '#ffe0b0', sunI: 1.8, sky: '#7a60b0', ground: '#100818' },
};

const ca = new THREE.Color(), cb = new THREE.Color();
const mix = (a: string, b: string, k: number, out: THREE.Color) => out.copy(ca.set(a)).lerp(cb.set(b), k);

const blended = { top: new THREE.Color(), bottom: new THREE.Color(), fog: new THREE.Color(), near: 0, far: 0, stars: 0, sun: new THREE.Color(), sunI: 0, sky: new THREE.Color(), ground: new THREE.Color() };

/** The sky between two looks (the same object every time: use it before the next call). */
export function blendLook(a: SkyLook, b: SkyLook, k: number): typeof blended {
  const o = blended;
  mix(a.top, b.top, k, o.top);
  mix(a.bottom, b.bottom, k, o.bottom);
  mix(a.fog, b.fog, k, o.fog);
  o.near = a.near + (b.near - a.near) * k;
  o.far = a.far + (b.far - a.far) * k;
  o.stars = a.stars + (b.stars - a.stars) * k;
  mix(a.sun, b.sun, k, o.sun);
  o.sunI = a.sunI + (b.sunI - a.sunI) * k;
  mix(a.sky, b.sky, k, o.sky);
  mix(a.ground, b.ground, k, o.ground);
  return o;
}

/** The dome. It's a skybox: six pictures of a sky, and you're inside them. Off the coast you'd never know (sun,
 *  clouds, haze); where the world runs out of paint the pictures go too, a tile at a time, till there's only the
 *  ruled grey behind them; and in the void, stars, and a cloud of light. Follows the camera. */
export class SkyDome {
  readonly root = new THREE.Group();
  private readonly mat: THREE.ShaderMaterial;

  constructor(parent: THREE.Object3D) {
    parent.add(this.root);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() }, haze: { value: new THREE.Color() }, day: { value: 1 }, gone: { value: 0 }, stars: { value: 0 }, time: { value: 0 }, sun: { value: SUN.clone() } },
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 top, bottom, haze, sun; uniform float day, gone, stars, time; varying vec3 vP;
${NOISE}
void main() {
  vec3 p = normalize(vP);
  float up = clamp(p.y * 1.6 + 0.1, 0.0, 1.0);
  vec3 c = mix(bottom, top, pow(up, 0.8));
  if (day > 0.01) {
    float s = max(0.0, dot(p, sun));
    c += day * (vec3(1.0, 0.72, 0.4) * pow(s, 9.0) * 0.34 + vec3(1.0, 0.92, 0.75) * (pow(s, 220.0) * 0.9 + 6.0 * smoothstep(0.9988, 0.9994, s)));
    /* heaps of cloud along the horizon, wisps higher up */
    if (p.y > 0.0) {
      vec2 q = p.xz / (p.y + 0.16);
      vec3 at = vec3(q * 0.85 + time * 0.006, 1.7);
      float n = fbm(at) + 0.25 * fbm(at * 3.1), lit = n - (fbm(at + vec3(sun.x, 0.0, sun.z).xzy * 0.22) + 0.25 * fbm((at + vec3(sun.x, 0.0, sun.z).xzy * 0.22) * 3.1));
      float k = smoothstep(0.56, 0.80, n) * smoothstep(0.0, 0.10, p.y);
      vec3 cc = mix(vec3(0.62, 0.72, 0.86), vec3(1.0, 0.97, 0.92), clamp(0.62 + lit * 3.2, 0.0, 1.0)) + vec3(0.4, 0.26, 0.12) * pow(s, 6.0);
      c = mix(c, cc, k * 0.92 * day);
    }
    c = mix(c, haze, day * (1.0 - smoothstep(0.0, 0.11, p.y)) * 0.75);
  }
  if (stars > 0.01) {
    float n = fbm(p * 2.6 + 3.0), m = fbm(p * 5.2 + n * 2.0);
    float band = exp(-pow(dot(p, normalize(vec3(0.35, 0.8, 0.25))) * 2.6, 2.0));
    vec3 neb = mix(vec3(0.10, 0.03, 0.28), vec3(0.75, 0.16, 0.55), smoothstep(0.35, 0.75, n)) * smoothstep(0.38, 0.85, m) * (0.35 + 1.1 * band) + vec3(0.05, 0.42, 0.62) * smoothstep(0.52, 0.86, m) * band * 0.8;
    vec3 sc = floor(p * 150.0); float h = h31(sc);
    vec3 f = fract(p * 150.0) - 0.5;
    float st = step(0.9925, h) * smoothstep(0.38, 0.0, length(f)) * (0.6 + 0.4 * sin(time * 2.0 + h * 900.0));
    c += stars * (neb * 0.85 + vec3(0.85, 0.92, 1.0) * st * 1.7);
  }
  if (gone > 0.001) {
    /* which face of the box, and where on it */
    vec3 a = abs(p); vec2 g = a.x > max(a.y, a.z) ? p.zy / a.x : a.y > a.z ? p.xz / a.y : p.xy / a.z; float face = a.x > max(a.y, a.z) ? 1.0 : a.y > a.z ? 2.0 : 3.0;
    vec2 t = g * 9.0; float h = h31(vec3(floor(t), face * 7.0 + step(0.0, p.x + p.y + p.z)));
    float off = step(h, gone * 1.001), l = max(ruled(t, 0.012), 0.4 * ruled(t * 4.0, 0.016));
    vec2 e = abs(fract(t) - 0.5); float edge = smoothstep(0.46, 0.5, max(e.x, e.y)) * (1.0 - smoothstep(0.0, 0.14, gone - h));
    c = mix(c, mix(bottom, top, up) * (0.9 + 0.1 * h) + l * vec3(0.16, 0.18, 0.22), off) + off * edge * vec3(0.2, 0.75, 0.95);
    /* the corners of the box itself, showing */
    vec3 r = a / max(a.x, max(a.y, a.z)); float mid = r.x + r.y + r.z - max(r.x, max(r.y, r.z)) - min(r.x, min(r.y, r.z));
    c += off * smoothstep(0.988, 1.0, mid) * vec3(0.5, 0.55, 0.62) * (1.0 - stars);
  }
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(560, 32, 20), this.mat);
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.root.add(dome);
  }

  /** `d`: how far along the course; the pictures go as the world does. */
  set(look: ReturnType<typeof blendLook>, at: THREE.Vector3, d = 0, time = 0): void {
    this.root.position.copy(at);
    const u = this.mat.uniforms;
    (u.top.value as THREE.Color).copy(look.top);
    (u.bottom.value as THREE.Color).copy(look.bottom);
    (u.haze.value as THREE.Color).copy(look.fog);
    // (you see a way ahead of you: the sky goes a little before the ground under you does)
    const k = Math.max(0, Math.min(1, (d + 60 - UNMADE.from) / (UNMADE.by - UNMADE.from)));
    u.gone.value = look.stars > 0.99 ? 0 : k * k;
    u.day.value = 1 - look.stars;
    if (d > UNMADE.by + 200) u.day.value = 0;
    u.stars.value = look.stars;
    u.time.value = time;
  }
}
