// Painted skies: SKYBOX's faces (day outside, night within), the panels it throws, and the dome over the
// course, whose colours change leg to leg (the coast's blue, the backface's flat grey, the void).
import * as THREE from 'three';

const cache = new Map<string, THREE.CanvasTexture>();

/** A painted sky, 256 square: day (blue, clouds, a sun low on it) or night (deep blue, stars, a moon). */
export function skyTexture(kind: 'day' | 'night'): THREE.CanvasTexture {
  const hit = cache.get(kind);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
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
  coast: { top: '#2f7fe0', bottom: '#cfeeff', fog: '#b4defa', near: 140, far: 480, stars: 0, sun: '#fff0d0', sunI: 2.2, sky: '#bfe6ff', ground: '#2a6a8a' },
  backface: { top: '#4a4e5e', bottom: '#a4a6b0', fog: '#8e909c', near: 90, far: 400, stars: 0, sun: '#e8e8f0', sunI: 1.3, sky: '#c0c2cc', ground: '#4a4c54' },
  pipeline: { top: '#06080e', bottom: '#0c1220', fog: '#070a12', near: 60, far: 260, stars: 0, sun: '#b0f4ff', sunI: 1.1, sky: '#3a6a80', ground: '#141826' },
  void: { top: '#040210', bottom: '#2a0e44', fog: '#12061e', near: 120, far: 470, stars: 1, sun: '#c8b0ff', sunI: 1.4, sky: '#6a50a0', ground: '#100818' },
  skybox: { top: '#060418', bottom: '#3a1450', fog: '#160a26', near: 150, far: 480, stars: 1, sun: '#ffe0b0', sunI: 1.8, sky: '#7a60b0', ground: '#100818' },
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

/** The dome: a gradient, top to horizon, and stars that come out in the void. Follows the camera. */
export class SkyDome {
  readonly root = new THREE.Group();
  private readonly mat: THREE.ShaderMaterial;
  private readonly starMat: THREE.PointsMaterial;

  constructor(parent: THREE.Object3D) {
    parent.add(this.root);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
      vertexShader: 'varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main() { float k = clamp(vP.y * 1.6 + 0.1, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, k), 1.0); }',
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(470, 24, 12), this.mat);
    dome.renderOrder = -10;
    this.root.add(dome);
    const pts: number[] = [];
    let seed = 5;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1400; i++) {
      const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      pts.push(Math.cos(a) * s * 440, u * 440, Math.sin(a) * s * 440);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    const stars = new THREE.Points(geo, this.starMat);
    stars.renderOrder = -9;
    this.root.add(stars);
  }

  set(look: ReturnType<typeof blendLook>, at: THREE.Vector3): void {
    this.root.position.copy(at);
    (this.mat.uniforms.top.value as THREE.Color).copy(look.top);
    (this.mat.uniforms.bottom.value as THREE.Color).copy(look.bottom);
    this.starMat.opacity = look.stars;
    this.starMat.visible = look.stars > 0.01;
  }
}
