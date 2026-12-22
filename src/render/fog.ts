// FOG, drawn: a drowned thing in a hood. Wet sailcloth over corroded iron, tattered to nothing at the hem; a dark cowl with
// half a mask in it and two pale eyes; long jointed arms, chains off its shoulders; and where its chest was, a lantern's cage
// of bronze ribs, with Pip shut in it, its red light blinking out through the fog with each beep. The mist's all round it, and
// it's made of it: what isn't there yet is torn away to nothing, pale at the edges (`ghost`).
//  - out in the dark it's hardly there: its eyes, some shreds. In a lantern's light it's all there, and solid.
//  - act 2, it's the whole of the mist, stood up over the grove: the same shape, forty feet of it, its hands as big as
//    you are; an arm laid across the ground; its breath.
//  - act 3, your size again, grey on the white, Pip's light steady in it; and three shapes with no light in them.
//  - and on the run through the marsh, coming up behind you.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { FOG, fogCentre, handSolid } from '../game/fog';
import { type Finish, ball, ballPlate, chamfer, hoop, hose, paint, parts, plate, rod, turned, wear } from './armour';
import { type PipRig, animatePip, pip } from './characters';
import { surfaceMaterial } from './surfaces';
import { beat } from './calm';

const MIST = new THREE.Color('#dfe8e2'), GREY = new THREE.Color('#6f7f80'), AMBER = new THREE.Color('#ffb860');

/** A soft round glow: its colours from the middle out. */
export function glowTexture(stops: [number, string][]): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!, grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [k, s] of stops) grad.addColorStop(k, s);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
/** A puff of mist: a soft blob, lumpy at the edge. */
export function puffTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const blob = (x: number, y: number, r: number, a: number) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(255,255,255,${a})`);
    grad.addColorStop(0.5, `rgba(255,255,255,${a * 0.45})`);
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
  };
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, r = 18 + (i % 3) * 7; blob(64 + Math.cos(a) * r * 0.9, 64 + Math.sin(a) * r * 0.9, 34, 0.3); }
  blob(64, 64, 60, 0.9);
  return new THREE.CanvasTexture(c);
}

interface Look { shown: number; /** All there. */ solid: number; reach: number; grey: number; flash: boolean; time: number; /** For something this big: how fast it drifts. */ slow?: number }

// --- Being half there ---------------------------------------------------------------------------------------------

interface Ghostly { [name: string]: { value: number }; shown: { value: number }; solid: { value: number }; grey: { value: number }; flash: { value: number }; time: { value: number } }
const ghostly = (): Ghostly => ({ shown: { value: 1 }, solid: { value: 1 }, grey: { value: 0 }, flash: { value: 0 }, time: { value: 0 } });
/**
 * A material that comes and goes with the mist: torn away where it isn't there (`shown`), its torn edges pale; not `solid`, it's
 * thin and lit round its outline; `cloth`, it blows about, and its hem's in rags (its uv.y is 0 at the hem, in `hem`).
 */
function ghost<M extends THREE.MeshStandardMaterial>(mat: M, u: Ghostly, cloth = false): M {
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => {
    before.call(mat, s, r);
    for (const k of ['shown', 'solid', 'grey', 'flash', 'time']) s.uniforms[`g_${k}`] = u[k];
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float g_time;\nvarying vec3 vGh;\n${cloth ? 'attribute float hem;\nvarying float vHem;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvGh = position;${cloth ? `
  vHem = hem;
  float gFree = 1.0 - hem;
  transformed.x += (sin(g_time * 1.7 + position.y * 2.6 + position.z * 3.0) + 0.5 * sin(g_time * 3.1 + position.y * 5.0)) * 0.075 * gFree;
  transformed.z += cos(g_time * 1.4 + position.y * 2.2 + position.x * 3.4) * 0.085 * gFree + gFree * gFree * 0.12;` : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float g_time, g_shown, g_solid, g_grey, g_flash;
varying vec3 vGh;
${cloth ? 'varying float vHem;' : ''}
float gHash(vec3 p) { p = fract(p * 0.3183099 + 0.13); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gHash(i), gHash(i + vec3(1, 0, 0)), f.x), mix(gHash(i + vec3(0, 1, 0)), gHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(gHash(i + vec3(0, 0, 1)), gHash(i + vec3(1, 0, 1)), f.x), mix(gHash(i + vec3(0, 1, 1)), gHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float gGap = 1.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    float torn = gNoise(vGh * vec3(3.4, 1.9, 3.4) + vec3(0.0, -g_time * 0.45, 0.0)) * 0.62 + gNoise(vGh * 8.1 + vec3(g_time * 0.3, 0.0, 0.0)) * 0.38;
    float need = g_shown * (0.8 + 0.36 * g_solid);
    ${cloth ? 'need -= (1.0 - smoothstep(0.02, 0.4, vHem + (gNoise(vec3(vGh.xz * 9.0, 1.0)) - 0.5) * 0.3)) * 0.75;' : ''}
    gGap = need - torn;
    if (gGap < 0.0) discard;
  }
  ${cloth ? 'diffuseColor.rgb *= 0.45 + 0.6 * smoothstep(0.0, 0.7, vHem);' : `// (years under water: rust in the low places, weed down it)
  float gRust = gNoise(vGh * vec3(4.0, 2.2, 4.0) + 7.0) * 0.6 + gNoise(vGh * 13.0) * 0.4;
  diffuseColor.rgb = mix(diffuseColor.rgb * mix(0.55, 1.0, gRust), vec3(0.13, 0.062, 0.03), smoothstep(0.5, 0.66, gRust) * 0.8);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.05, 0.035), smoothstep(0.52, 0.75, gNoise(vGh * vec3(9.0, 1.1, 9.0) + 3.0)) * 0.7);`}
  vec3 gMist = mix(vec3(0.72, 0.8, 0.77), vec3(0.42, 0.48, 0.49), g_grey);
  diffuseColor.rgb = mix(diffuseColor.rgb, gMist, (1.0 - g_solid) * 0.3 + g_grey * 0.25);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float gRim = pow(1.0 - abs(dot(nonPerturbedNormal, normalize(vViewPosition))), 2.5);
  totalEmissiveRadiance += gMist * ((1.0 - smoothstep(0.0, 0.09, gGap)) * (0.55 - 0.25 * g_solid) + gRim * (0.4 - 0.22 * g_solid)) + vec3(g_flash) * 0.9;`);
  };
  mat.customProgramCacheKey = () => `ghost${cloth}|${key}`;
  return mat;
}
/** What it's made of, all of it coming and going with `u`. */
function stuff(u: Ghostly): Finish {
  const iron = ghost(paint('#3a4341', { metal: 0.45, worn: 0.35, bump: 0.45 }), u);
  return {
    cloth: ghost(surfaceMaterial('fabric', '#56655f', { side: THREE.DoubleSide }), u, true), iron, frame: iron, steel: ghost(paint('#67726f', { metal: 0.7, worn: 0.4, bump: 0.4 }), u),
    bronze: ghost(paint('#41584c', { metal: 0.55, worn: 0.35, bump: 0.5 }), u), bone: ghost(paint('#858c7e', { metal: 0.1, worn: 0.15, bump: 0.35 }), u), chrome: ghost(paint('#96a09c', { metal: 0.9 }), u),
    dark: ghost(new THREE.MeshStandardMaterial({ color: '#070a0a', roughness: 1 }), u), rubber: ghost(new THREE.MeshStandardMaterial({ color: '#1a2120', roughness: 0.9 }), u),
  };
}

/** A sheet of cloth: `at(u, v)`, v from its hem (0) to where it's held (1). */
function sheet(at: (u: number, v: number) => THREE.Vector3, nu: number, nv: number, wide: number, long: number, whole = 0): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.getAttribute('position'), uv = g.getAttribute('uv'), hem = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i), v = uv.getY(i), q = at(u, v);
    p.setXYZ(i, q.x, q.y, q.z);
    hem[i] = whole + (1 - whole) * v; // (`whole`: how much of its hem isn't in rags)
    uv.setXY(i, u * wide, v * long);
  }
  g.setAttribute('hem', new THREE.BufferAttribute(hem, 1));
  g.computeVertexNormals();
  return g;
}
const folds = (a: number, k: number) => (Math.sin(a * 9) + 0.6 * Math.sin(a * 15 + 1.3) + 0.5 * Math.sin(a * 5 + 0.7)) * k;
/** Round it: `gap` (radians) open in front. */
const wrapped = (gap: number, u: number) => gap / 2 + u * (Math.PI * 2 - gap);
let cloths: THREE.BufferGeometry[] | null = null;
/** Its robe, the two capes over that, its cowl, and a sleeve: cut once, worn by every one of it. */
function cut(): THREE.BufferGeometry[] {
  return (cloths ??= [
    sheet((u, v) => { const k = 1 - v, a = wrapped(0.95 - k * 0.5, u), r = 0.44 + k * 0.42 + k * k * 0.42 + folds(a, 0.012 + k * 0.05); return new THREE.Vector3(Math.sin(a) * r * 1.12, 0.02 + v * 2.5, -Math.cos(a) * r); }, 90, 22, 5, 2.5),
    sheet((u, v) => { const k = 1 - v, a = wrapped(0.5 + k * 0.55, u), r = 0.3 + Math.sin(Math.min(1, k * 1.5) * Math.PI / 2) * 0.62 + folds(a + 0.4, k * 0.045); return new THREE.Vector3(Math.sin(a) * r * 1.22, 2.84 - k * k * 1.0 - k * 0.12, -Math.cos(a) * r); }, 80, 12, 4.4, 1.3),
    sheet((u, v) => { const k = 1 - v, a = wrapped(1.6, u), r = 0.46 + k * 0.72 + folds(a + 2, 0.02 + k * 0.06); return new THREE.Vector3(Math.sin(a) * r * 1.14, 2.5 - k * 1.55, -Math.cos(a) * r + 0.06); }, 80, 14, 4.4, 1.7),
    // (the cowl: from its brow, over and back to a point that hangs; its hem's low down in front of its shoulders)
    sheet((u, v) => { const s = 1 - v, f = (u - 0.5) * Math.PI * 1.72, r = 0.5 * Math.sqrt(Math.max(0, 1 - Math.pow(v, 3.2))) + 0.02, up = Math.cos(f); return new THREE.Vector3(Math.sin(f) * r * 1.02, 3.02 + up * r * 1.12 + v * 0.16 - Math.max(0, v - 0.8) * 1.1 - Math.max(0, -up) * s * 0.3, -0.52 * s * (1 + 0.34 * up) + v * 0.62 + folds(f, 0.008)); }, 44, 18, 2.4, 1.6, 0.6),
    sheet((u, v) => { const k = 1 - v, a = u * Math.PI * 2, r = 0.15 + k * 0.17 + folds(a, k * 0.03); return new THREE.Vector3(Math.sin(a) * r, -0.08 - k * 1.05, Math.cos(a) * r + k * 0.1); }, 34, 10, 1.6, 1.1),
  ]);
}

/** The hooded shape, at any size. */
class Wraith {
  readonly root = new THREE.Group();
  private readonly puffs: { s: THREE.Sprite; m: THREE.SpriteMaterial; base: THREE.Vector3; size: number; phase: number }[] = [];
  private readonly eyes: THREE.Sprite[] = [];
  readonly eyeMat: THREE.SpriteMaterial;
  private readonly slit = new THREE.MeshBasicMaterial({ color: '#dffff2', fog: false });
  private readonly u = ghostly();
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly arms: { side: number; root: THREE.Group; fore: THREE.Group; hand: THREE.Group; fingers: THREE.Group[] }[] = [];
  private armed = true;

  constructor(tex: THREE.Texture, eye: THREE.Texture, readonly scale: number, more = 0) {
    const mats = stuff(this.u), hang = (parent: THREE.Object3D, i: number) => { const m = new THREE.Mesh(cut()[i], mats.cloth); parent.add(m); return m; };
    for (const i of [0, 1, 2]) hang(this.body, i);
    hang(this.head, 3);
    this.root.add(this.body);
    this.body.add(this.head);
    wear(this.body, parts('fogBody', (f) => {
      // What's under the cloth: a spine, a pelvis, a collar, and nothing between
      for (let i = 0; i < 11; i++) f.at(0, 0.85 + i * 0.165, 0.3 - Math.sin((i / 10) * Math.PI) * -0.05, () => f.put('iron', chamfer(0.17, 0.11, 0.17, 0.035)).put('steel', chamfer(0.05, 0.09, 0.19, 0.015, { tz: 0.5 }), 0, 0.02, 0.13).put('iron', chamfer(0.34, 0.035, 0.07, 0.012), 0, 0, 0.02), -0.1);
      f.put('iron', turned([[0.3, 0.74], [0.42, 0.72], [0.46, 0.8], [0.42, 0.88], [0.32, 0.9]], 22));
      f.put('iron', turned([[0.24, 2.56], [0.42, 2.52], [0.47, 2.58], [0.42, 2.68], [0.26, 2.72]], 22)).put('iron', rod(0.12, 0.34, 12), 0, 2.76, 0.08);
      f.twice(() => {
        // Shoulders: bronze gone green, two plates deep, studs; chains swinging off them
        f.at(0.78, 2.5, 0.03, () => {
          f.put('bronze', ballPlate(0.42, 0.34, 0.42, -20, 200, 12, 84, 0.05, 0.02, 14, 6)).put('bronze', ballPlate(0.46, 0.36, 0.45, 8, 172, -22, 16, 0.045, 0.018, 12, 3)).put('iron', ballPlate(0.42, 0.34, 0.41, 20, 160, -48, -18, 0.04, 0.015, 10, 3));
          for (let i = 0; i < 7; i++) { const a = 0.35 + i * 0.4; f.put('steel', ball(0.028, 8), Math.sin(a) * 0.43, -0.05, -Math.cos(a) * 0.42); }
          f.put('iron', turned([[0, 0.3], [0.09, 0.3], [0.1, 0.34], [0.05, 0.4], [0.025, 0.56], [0, 0.6]], 10));
          for (let i = 0; i < 9; i++) f.put('iron', new THREE.TorusGeometry(0.035, 0.011, 5, 10).scale(1, 1.5, 1), 0.26 + Math.sin(i * 0.4) * 0.03, -0.24 - i * 0.082, -0.25, 0, i % 2 ? Math.PI / 2 : 0, 0);
          f.put('bronze', turned([[0, 0], [0.05, 0], [0.075, -0.04], [0.08, -0.16], [0.1, -0.2], [0, -0.17]], 12), 0.27, -0.98, -0.25);
        }, 0, 0, -0.16);
      });
    }), mats);
    // Its face: half a mask, and the dark
    wear(this.head, parts('fogHead', (f) => {
      f.put('dark', ball(0.36, 18), 0, 3.02, -0.08, 0, 0, 0, [1, 1.2, 0.95]);
      f.at(0, 3.0, -0.1, () => {
        f.twice(() => {
          f.put('bone', ballPlate(0.33, 0.44, 0.4, 2, 58, -52, -10, 0.05, 0.016, 8, 6)).put('iron', ballPlate(0.35, 0.47, 0.42, 0, 62, 22, 58, 0.05, 0.016, 8, 5));
          f.put('bone', ballPlate(0.33, 0.44, 0.41, 0, 9, -12, 26, 0.045, 0.012, 3, 5)).put('bone', ballPlate(0.33, 0.43, 0.39, 38, 62, -12, 20, 0.045, 0.012, 4, 5));
          for (const a of [9, 19, 29]) f.at(0, 0, 0, () => f.put('dark', new THREE.BoxGeometry(0.018, 0.13, 0.03), 0, -0.2, -0.355, 0.42), 0, -a * Math.PI / 180, 0);
        });
      });
      // The hem of the hood, rolled
      const rim: [number, number, number][] = [];
      for (let i = 0; i <= 16; i++) { const q = (i / 16 - 0.5) * Math.PI * 1.72, up = Math.cos(q); rim.push([Math.sin(q) * 0.53, 3.02 + up * 0.582 - Math.max(0, -up) * 0.3, -0.52 * (1 + 0.34 * up)]); }
      f.put('rubber', hose(rim, 0.026, 40));
    }), mats);
    for (const s of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), this.slit);
      m.scale.set(1.5, 0.5, 0.5);
      m.position.set(s * 0.13, 3.035, -0.44);
      m.rotation.z = s * 0.2;
      this.head.add(m);
    }
    for (const side of [1, -1]) {
      const root = new THREE.Group(), fore = new THREE.Group(), hand = new THREE.Group(), fingers: THREE.Group[] = [];
      root.position.set(side * 0.8, 2.42, 0);
      fore.position.y = -0.92;
      hand.position.y = -0.98;
      root.add(fore);
      fore.add(hand);
      wear(root, parts('fogArm', (f) => { f.put('iron', ball(0.13, 12)).put('iron', chamfer(0.1, 0.84, 0.11, 0.03), 0, -0.45, 0).put('steel', chamfer(0.14, 0.3, 0.15, 0.04, { tx: 1.2 }), 0, -0.3, 0).put('steel', ball(0.1, 12), 0, -0.92, 0); f.piston([0, -0.1, 0.1], [0, -0.82, 0.08], 0.03); }), mats);
      hang(root, 4);
      wear(fore, parts('fogFore', (f) => {
        f.twice(() => f.put('iron', chamfer(0.05, 0.9, 0.07, 0.016, { tx: 1.5 }), 0.05, -0.48, 0));
        f.put('bronze', plate([[-0.09, -0.8], [0.09, -0.8], [0.13, -0.3], [0.09, -0.12], [-0.09, -0.12], [-0.13, -0.3]], 0.05, 0.016), 0, 0, 0.1, 0, Math.PI, 0).put('steel', hoop(0.1, 0.018, 16), 0, -0.86, 0, Math.PI / 2);
        for (let i = 0; i < 3; i++) f.put('steel', chamfer(0.03, 0.2, 0.07, 0.01, { tz: 0.2, sz: 0.1 }), 0, -0.28 - i * 0.18, 0.15, 0.5);
      }), mats);
      const sleeve = hang(fore, 4);
      sleeve.scale.set(0.8, 0.62, 0.8);
      wear(hand, parts('fogPalm', (f) => f.put('iron', chamfer(0.2, 0.2, 0.09, 0.03, { tx: 0.7 }), 0, -0.1, 0).put('bronze', chamfer(0.18, 0.14, 0.04, 0.015), 0, -0.1, 0.055)), mats);
      for (let i = 0; i < 5; i++) {
        const g = new THREE.Group(), thumb = i === 4;
        g.position.set(thumb ? -side * 0.1 : (i - 1.5) * 0.058, thumb ? -0.07 : -0.2, 0);
        g.rotation.z = thumb ? -side * 0.8 : (i - 1.5) * 0.12;
        const tip = new THREE.Group();
        tip.position.y = -0.2;
        g.add(tip);
        wear(g, parts('fogFinger', (f) => f.put('iron', chamfer(0.04, 0.2, 0.045, 0.012), 0, -0.1, 0).put('iron', ball(0.03, 8), 0, -0.2, 0)), mats);
        wear(tip, parts('fogTalon', (f) => f.put('steel', turned([[0, -0.36], [0.008, -0.33], [0.026, -0.1], [0.024, 0], [0, 0]], 8), 0, 0, 0, 0.1)), mats);
        if (thumb) g.scale.setScalar(0.8);
        hand.add(g);
        fingers.push(g);
      }
      this.body.add(root);
      this.arms.push({ side, root, fore, hand, fingers });
    }
    // The mist it's standing in, coming off it
    const n = 12 + more;
    for (let i = 0; i < n; i++) {
      const m = new THREE.SpriteMaterial({ map: tex, color: MIST.clone(), transparent: true, depthWrite: false }), s = new THREE.Sprite(m), a = i * 2.4, k = i / n;
      this.root.add(s);
      this.puffs.push({ s, m, base: new THREE.Vector3(Math.sin(a) * (1.25 - k * 0.5), 0.1 + k * k * 2.3, Math.cos(a) * (1.05 - k * 0.4) + 0.25 + k * 0.3), size: 1.7 - k * 0.5, phase: i * 1.37 });
    }
    this.eyeMat = new THREE.SpriteMaterial({ map: eye, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    for (const s of [-1, 1]) {
      const e = new THREE.Sprite(this.eyeMat);
      e.scale.set(0.34, 0.17, 1);
      e.position.set(s * 0.13, 3.035, -0.49);
      this.head.add(e);
      this.eyes.push(e);
    }
    this.root.scale.setScalar(scale);
    this.root.visible = false;
  }
  /** Hide its arms (the giant's go to its hands). */
  armless(): this { this.armed = false; for (const a of this.arms) a.root.visible = false; return this; }
  set(o: Look, eyes = 1): void {
    this.root.visible = o.shown > 0.01;
    if (!this.root.visible) return;
    const t = o.time * (o.slow ?? 1), u = this.u;
    u.shown.value = Math.max(0, Math.min(1, o.shown));
    u.solid.value = o.solid;
    u.grey.value = o.grey;
    u.flash.value = o.flash ? 1 : 0;
    u.time.value = t;
    // It leans into it, reaching; its head comes up, its arms come out in front, its fingers open
    const q = o.reach;
    this.body.rotation.x = -q * 0.22 + Math.sin(t * 0.9) * 0.025;
    this.body.position.set(Math.sin(t * 0.7) * 0.05, Math.sin(t * 1.3) * 0.06, q * 0.2);
    this.head.position.set(0, 0, 0);
    this.head.rotation.set(q * 0.06, 0, Math.sin(t * 0.8) * 0.02);
    if (this.armed) for (const a of this.arms) {
      const w = Math.sin(t * 1.4 + a.side) * 0.12;
      a.root.rotation.set(0.12 + q * 1.35 + w * (0.4 + q), 0, a.side * (0.2 - q * 0.05 + w * 0.3));
      a.fore.rotation.x = 0.4 - q * 0.05 + w;
      a.hand.rotation.x = -0.15 - q * 0.75;
      a.fingers.forEach((f, i) => { f.rotation.x = 0.25 - q * 0.45 + Math.sin(t * 2.2 + i * 0.9 + a.side) * 0.12; f.children[0].rotation.x = 0.45 + q * 0.15 + Math.sin(t * 2.2 + i * 0.9) * 0.1; });
    }
    for (const p of this.puffs) {
      const s = t * (0.5 + (p.phase % 5) * 0.12) + p.phase;
      p.s.position.set(p.base.x + Math.sin(s) * 0.2, p.base.y + Math.sin(s * 1.3) * 0.12, p.base.z + Math.cos(s) * 0.2);
      p.s.scale.setScalar(p.size * (1 + Math.sin(s * 0.7) * 0.12));
      p.m.rotation = s * 0.2;
      p.m.color.copy(MIST).lerp(GREY, o.grey);
      p.m.opacity = Math.min(1, o.shown) * (0.4 - 0.14 * o.solid);
    }
    this.eyeMat.opacity = eyes;
    this.slit.color.set(eyes > 0.02 ? '#dffff2' : '#0a0f0e').multiplyScalar(0.6 + eyes);
  }
}

/** One of its hands, as big as you: an iron gauntlet in the mist, with talons. */
class Hand {
  readonly root = new THREE.Group();
  private readonly mat: THREE.SpriteMaterial;
  private readonly u = ghostly();
  private readonly lit: THREE.MeshStandardMaterial[];
  private readonly fingers: { a: THREE.Group; b: THREE.Group; c: THREE.Group; thumb: boolean }[] = [];
  readonly ring: THREE.Mesh;
  constructor(scene: THREE.Object3D, tex: THREE.Texture, side: number) {
    this.mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: MIST.clone() });
    for (let i = 0; i < 5; i++) {
      const s = new THREE.Sprite(this.mat), a = i * 2.4;
      s.position.set(Math.sin(a) * 1.1, 0.2 + (i % 3) * 0.3, Math.cos(a) * 0.9 - 0.6);
      s.scale.setScalar(2.6);
      this.root.add(s);
    }
    const mats = stuff(this.u);
    this.lit = [mats.iron, mats.steel, mats.bronze] as THREE.MeshStandardMaterial[];
    wear(this.root, parts('fogHand', (f) => {
      f.put('iron', chamfer(2.0, 0.72, 1.9, 0.2, { tx: 0.82, tz: 0.85 }), 0, 0.5, 0).put('bronze', chamfer(1.7, 0.3, 1.1, 0.1, { tx: 0.8, tz: 0.7 }), 0, 0.95, -0.15).put('iron', chamfer(1.5, 0.6, 0.7, 0.16), 0, 0.55, -1.15);
      f.put('bronze', turned([[0.62, 0], [0.82, 0.02], [0.9, 0.14], [0.86, 0.5], [0.98, 0.62], [0.94, 0.74], [0.7, 0.74]], 20), 0, 0.6, -1.4, -Math.PI / 2);
      for (let i = 0; i < 4; i++) f.put('steel', ball(0.27, 12), (i - 1.5) * 0.5, 0.55, 0.95).put('bronze', chamfer(0.42, 0.2, 0.5, 0.07, { tx: 0.7, tz: 0.7 }), (i - 1.5) * 0.5, 0.82, 0.78);
      for (const x of [-0.5, 0, 0.5]) f.piston([x, 0.98, -0.7], [x, 0.9, 0.5], 0.07);
      f.put('steel', chamfer(0.2, 0.5, 0.4, 0.05, { tz: 0.2 }), 0, 1.25, -0.3).put('steel', chamfer(0.16, 0.36, 0.3, 0.04, { tz: 0.2 }), 0, 1.18, 0.15);
    }, 0.6), mats);
    for (let i = 0; i < 5; i++) {
      const thumb = i === 4, a = new THREE.Group(), b = new THREE.Group(), c = new THREE.Group();
      a.position.set(thumb ? side * 0.95 : (i - 1.5) * 0.5, thumb ? 0.45 : 0.55, thumb ? -0.3 : 0.95);
      a.rotation.order = 'YXZ';
      a.rotation.y = thumb ? side * 1.1 : (i - 1.5) * 0.2;
      b.position.z = 0.92;
      c.position.z = 0.8;
      a.add(b);
      b.add(c);
      const seg = (g: THREE.Object3D, l: number, w: number) => wear(g, parts(`fogSeg${l}`, (f) => { f.put('steel', ball(w * 0.6, 12)).put('iron', chamfer(w * 0.8, w * 0.8, l, 0.06), 0, 0, l / 2).put('bronze', chamfer(w, w * 0.5, l * 0.72, 0.06, { tx: 0.7 }), 0, w * 0.32, l * 0.48).put('bronze', chamfer(w * 0.5, w * 0.4, l * 0.3, 0.03, { tz: 0.3 }), 0, w * 0.62, l * 0.4); }, 0.6), mats);
      seg(a, 0.92, 0.42);
      seg(b, 0.8, 0.36);
      wear(c, parts('fogClaw', (f) => { f.put('steel', ball(0.2, 12)).put('iron', chamfer(0.28, 0.28, 0.34, 0.05), 0, 0, 0.16).put('steel', turned([[0, -1.05], [0.02, -0.98], [0.13, -0.35], [0.15, 0], [0, 0.02]], 10), 0, 0.02, 0.28, -Math.PI / 2 + 0.12); }, 0.6), mats);
      if (thumb) a.scale.setScalar(0.85);
      this.root.add(a);
      this.fingers.push({ a, b, c, thumb });
    }
    // Where it'll come down
    this.ring = new THREE.Mesh(new THREE.RingGeometry(FOG.hand.hit - 0.25, FOG.hand.hit, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5a3a', transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(FOG.hand.hit, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#0c1416', transparent: true, opacity: 0.45, depthWrite: false }));
    this.ring.add(fill);
    this.ring.visible = this.root.visible = false;
    scene.add(this.root, this.ring);
  }
  set(b: Boss, i: number, shown: number, time: number): void {
    const f = b.fog!, h = f.hands[i], solid = handSolid(b, i), on = shown > 0.05 && h.state !== 'broken';
    this.root.visible = on;
    const over = on && (h.state === 'over' || h.state === 'hang');
    this.ring.visible = over;
    if (over) {
      this.ring.position.set(h.pos.x, f.floorY + 0.06, h.pos.z);
      const k = h.state === 'hang' ? 1 : Math.min(1, h.t / FOG.hand.over);
      (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.6 * k * (h.state === 'hang' && beat(time, 18) % 2 ? 0.5 : 1);
      this.ring.scale.setScalar(1.35 - 0.35 * k);
    }
    if (!on) return;
    this.root.position.set(h.pos.x, h.pos.y + (h.state === 'up' ? Math.sin(time * 0.9 + i * 2) * 0.5 : 0), h.pos.z);
    this.root.rotation.set(h.state === 'down' ? 0 : -0.35, 0, 0);
    // Up, half closed, its fingers working; over you, wide open; down, its talons in the ground
    const curl = h.state === 'up' ? 0.5 : h.state === 'down' ? 0.02 : -0.12, tip = h.state === 'up' ? 0.7 : h.state === 'down' ? 0.28 : 0.3;
    this.fingers.forEach((q, j) => { const w = h.state === 'up' ? Math.sin(time * 1.6 + j * 0.8 + i) * 0.14 : 0; q.a.rotation.x = curl + w; q.b.rotation.x = tip * 0.8 + w; q.c.rotation.x = tip + w; });
    this.mat.color.copy(MIST).lerp(AMBER, solid ? 0.35 : 0);
    this.mat.opacity = (solid ? 0.5 : 0.4) * shown;
    this.u.shown.value = shown;
    this.u.solid.value = solid ? 1 : 0.35;
    this.u.time.value = time;
    this.u.flash.value = solid && b.flash > 0 ? 1 : 0;
    for (const m of this.lit) { m.emissive.set(solid ? '#ff9a40' : '#000000'); m.emissiveIntensity = solid ? 0.2 + 0.12 * Math.sin(time * 8) : 0; }
  }
}

const ARM = 9, UP = new THREE.Vector3(0, 1, 0);
export class FogMesh {
  /** (Its own size's: what the radio shows.) */
  readonly root: THREE.Group;
  private readonly me: Wraith;
  private readonly giant: Wraith;
  private readonly shapes: Wraith[] = [];
  private readonly hands: Hand[] = [];
  private readonly arms: THREE.Sprite[][] = [];
  private readonly armMat: THREE.SpriteMaterial;
  /** The bones in the giant's arms. */
  private readonly bones: THREE.Group[][] = [];
  private readonly boneU = ghostly();
  private readonly edgeU = ghostly();
  private readonly edgeMats: THREE.MeshStandardMaterial[];
  private readonly sweep: THREE.Sprite[] = [];
  private readonly sweepMat: THREE.SpriteMaterial;
  private readonly edge = new THREE.Group();
  private readonly breath: { s: THREE.Sprite; k: number; x: number; y: number }[] = [];
  private readonly breathMat: THREE.SpriteMaterial;
  private readonly cageU = ghostly();
  private readonly cage = new THREE.Group();
  private readonly pipRig: PipRig;
  private readonly pipLight = new THREE.PointLight('#ff4a3a', 0, 14);
  /** Pip's light, seen through the fog (it ignores the fog). */
  private readonly beacon: THREE.Sprite;
  private readonly waves: THREE.Group[] = [];
  private blink = 9;
  private urgent = false;
  private kBig = 0;

  constructor(scene: THREE.Object3D) {
    const tex = puffTexture(), eye = glowTexture([[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(210,255,235,0.9)'], [1, 'rgba(120,220,190,0)']]);
    this.me = new Wraith(tex, eye, 1);
    this.root = this.me.root;
    this.giant = new Wraith(tex, eye, 5.2, 12).armless();
    scene.add(this.me.root, this.giant.root);
    for (let i = 0; i < FOG.white.shapes; i++) { const s = new Wraith(tex, eye, 0.95); this.shapes.push(s); scene.add(s.root); }
    for (const i of [0, 1]) this.hands.push(new Hand(scene, tex, i ? -1 : 1));
    this.armMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: MIST.clone() });
    for (const _ of [0, 1]) this.arms.push(Array.from({ length: ARM }, () => { const s = new THREE.Sprite(this.armMat); s.visible = false; scene.add(s); return s; }));
    const boneMats = stuff(this.boneU);
    for (const _ of [0, 1]) this.bones.push(Array.from({ length: ARM }, () => { const g = new THREE.Group(); g.visible = false; wear(g, parts('fogBone', (f) => { f.put('steel', ball(0.62, 14), 0, 0.5, 0, 0, 0, 0, [1, 0.35, 1]).put('iron', chamfer(0.62, 0.92, 0.62, 0.12)); f.round(3, () => f.put('bronze', plate([[-0.34, -0.42], [0.34, -0.42], [0.46, 0.05], [0.3, 0.42], [-0.3, 0.42], [-0.46, 0.05]], 0.14, 0.04), 0, 0, -0.5)); f.put('steel', chamfer(0.12, 0.3, 0.5, 0.03, { tz: 0.3 }), 0, 0.1, 0.7); }, 0.6), boneMats); scene.add(g); return g; }));
    this.sweepMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: MIST.clone() });
    for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(this.sweepMat); s.visible = false; scene.add(s); this.sweep.push(s); }
    // The arm it lays across the grove: forty-odd metres of it, a hand at the end
    const edgeMats = stuff(this.edgeU);
    this.edgeMats = [edgeMats.iron, edgeMats.steel, edgeMats.bronze] as THREE.MeshStandardMaterial[];
    wear(this.edge, parts('fogSweep', (f) => {
      for (let i = 0; i < 20; i++) f.at(0, 0, 1.1 + i * 2.1, () => {
        f.put('iron', chamfer(0.66, 0.66, 2.0, 0.14)).put('steel', turned([[0, -0.12], [0.44, -0.12], [0.5, 0], [0.44, 0.12], [0, 0.12]], 14), 0, 0, 1.02, Math.PI / 2).put('bronze', chamfer(0.86, 0.24, 1.3, 0.09, { tx: 0.7, tz: 0.8 }), 0, 0.36, 0);
        f.twice(() => f.put('bronze', chamfer(0.2, 0.62, 1.1, 0.07, { tz: 0.8 }), 0.42, 0, 0));
        f.put('steel', chamfer(0.12, 0.44, 0.5, 0.03, { tz: 0.15, sz: 0.2 }), 0, 0.66, 0);
      });
    }, 0.6), edgeMats);
    this.edge.visible = false;
    scene.add(this.edge);
    this.breathMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: '#f0f6f2' });
    for (let i = 0; i < 46; i++) { const s = new THREE.Sprite(this.breathMat); s.visible = false; scene.add(s); this.breath.push({ s, k: Math.random(), x: (Math.random() - 0.5) * 34, y: 0.4 + Math.random() * 4.5 }); }
    // The cage: a lantern's, where its chest was; bronze ribs off its spine, round to a door in front; Pip in it
    wear(this.cage, parts('fogCage', (f) => {
      const y0 = FOG.centreY;
      for (const [y, r] of [[-0.52, 0.42], [0.5, 0.44]] as const) f.put('bronze', turned([[r - 0.06, -0.04], [r, -0.05], [r + 0.03, 0], [r, 0.05], [r - 0.06, 0.04]], 26), 0, y0 + y, -0.05);
      f.put('bronze', turned([[0, 0.12], [0.1, 0.1], [0.34, -0.02], [0.4, -0.02], [0.4, 0], [0.1, 0.16], [0.05, 0.2], [0, 0.2]], 18), 0, y0 + 0.52, -0.05);
      f.twice(() => { for (let i = 0; i < 5; i++) { const y = y0 - 0.36 + i * 0.18, w = 0.56 - Math.abs(i - 2) * 0.04; f.put('bronze', hose([[0.05, y + 0.1, 0.36], [w * 0.8, y + 0.08, 0.26], [w, y, -0.06], [w * 0.74, y - 0.06, -0.42], [0.1, y - 0.04, -0.55]], 0.028, 18)); } });
      f.put('iron', chamfer(0.07, 0.96, 0.05, 0.015), 0, y0, -0.56).put('steel', chamfer(0.16, 0.13, 0.07, 0.02), 0, y0 + 0.02, -0.6).put('steel', hoop(0.045, 0.014, 14), 0, y0 + 0.1, -0.6);
    }), stuff(this.cageU));
    this.me.root.add(this.cage);
    this.pipRig = pip();
    this.pipRig.root.scale.setScalar(0.45);
    this.pipRig.root.position.set(0, FOG.centreY - 0.05, -0.1);
    this.me.root.add(this.pipRig.root);
    scene.add(this.pipLight); // (stays in the scene, turned down: hiding a light recompiles every material)
    this.beacon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture([[0, 'rgba(255,200,190,1)'], [0.18, 'rgba(255,60,45,1)'], [0.45, 'rgba(240,40,30,0.45)'], [1, 'rgba(220,30,20,0)']]), transparent: true, depthWrite: false, depthTest: false, fog: false }));
    this.beacon.visible = false;
    scene.add(this.beacon);
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.6, 72, 1, true), new THREE.MeshBasicMaterial({ color: '#e8f4ec', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
      band.position.y = 0.3;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 4, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffb860', transparent: true, depthWrite: false, fog: false }));
      rim.position.y = 0.6;
      g.add(band, rim);
      g.visible = false;
      scene.add(g);
      this.waves.push(g);
    }
  }

  /** Its head and shoulders, for the radio. */
  portrait(): THREE.Group {
    this.me.set({ shown: 1, solid: 1, reach: 0, grey: 0, flash: false, time: 2 });
    this.cage.visible = this.pipRig.root.visible = false;
    // (What the headshot's framed on: the mist itself is all sprites)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.9, 0.6), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    frame.position.set(0, 2.95, 0);
    this.root.add(frame);
    return this.root;
  }

  /** Pip beeped: its light blinks. */
  beep(urgent: boolean): void { this.blink = 0; this.urgent = urgent; }

  /** `chase`: where it is behind you, on the run (null: it isn't). */
  sync(b: Boss | null, time: number, dt: number, eye: Vec3, chase: Vec3 | null = null): void {
    const f = b?.fog;
    this.blink += dt;
    const on = this.blink < (this.urgent ? 0.12 : 0.24);
    const off = () => { for (const h of this.hands) h.root.visible = h.ring.visible = false; for (const a of [...this.arms.flat(), ...this.sweep, ...this.breath.map((q) => q.s)]) a.visible = false; for (const s of this.shapes) s.root.visible = false; for (const w of this.waves) w.visible = false; for (const g of this.bones.flat()) g.visible = false; this.edge.visible = false; this.giant.root.visible = false; };
    if (!b || !f || b.mode === 'dead' || b.mode === 'dormant') {
      off();
      this.pipLight.intensity = 0;
      this.beacon.visible = false;
      this.me.root.visible = false;
      if (chase) {
        // Up the way behind you, reaching
        const d = Math.hypot(chase.x - eye.x, chase.z - eye.z);
        this.me.root.position.set(chase.x, chase.y - 0.4, chase.z);
        this.me.root.scale.setScalar(1.9);
        this.me.root.rotation.y = Math.atan2(-(eye.x - chase.x), -(eye.z - chase.z));
        this.me.set({ shown: 1, solid: 0.9, reach: 1, grey: 0, flash: false, time: time * 1.6 }, 1);
        this.cage.visible = true;
        this.cageU.shown.value = this.cageU.solid.value = 1;
        this.light(chase.x, chase.y + 3.1, chase.z, on ? 1 : 0.35, Math.max(1.6, d * 0.07), 14);
      } else if (b && f && b.mode === 'dormant' && on) this.light(b.pos.x, b.pos.y + 2.2, b.pos.z, 1, Math.max(1.8, Math.hypot(b.pos.x - eye.x, b.pos.z - eye.z) * 0.05), 0);
      return;
    }
    off();
    const dying = b.mode === 'dying', act2 = f.act === 2 && !dying, fl = b.flash > 0;
    this.kBig += ((act2 && (b.mode !== 'transform' || b.t > 1.4) ? 1 : 0) - this.kBig) * Math.min(1, dt * 1.7);
    const big = this.kBig, white = f.white;
    // Your size
    const hop = dying ? Math.max(0, 1 - b.t / 2.4) : 1, shown = f.shown * (act2 ? Math.max(0, 1 - b.t / 1.2) * (b.mode === 'transform' ? 1 : 0) : 1) * hop;
    const lunge = (b.mode === 'dash' || b.mode === 'ring') && f.stage > 0;
    this.me.root.scale.setScalar(1 + (dying ? b.t * 0.5 : 0));
    this.me.root.position.set(b.pos.x, b.pos.y - (b.mode === 'dazed' ? 0.7 : 0), b.pos.z);
    this.me.root.rotation.set(b.mode === 'dazed' ? 0.35 : 0, b.yaw + (b.mode === 'dazed' ? Math.sin(time * 5) * 0.2 : 0), 0);
    const solid = f.solid || b.mode === 'dazed' ? 1 : 0;
    const warn = (b.mode === 'dash' && f.stage === 0) || (b.mode === 'ring' && f.stage === 1);
    this.me.set({ shown, solid, reach: lunge ? 1 : warn ? 0.35 : 0, grey: white * 0.75, flash: fl, time: b.mode === 'last' ? time * 2 : time }, dying ? 0 : warn ? 1 : f.act === 1 ? 0.35 + shown * 0.4 : 0.6);
    this.me.eyeMat.color.set(warn && beat(time, 16) % 2 ? '#ffd0a0' : '#ffffff');
    this.cage.visible = shown > 0.3;
    this.cageU.shown.value = Math.min(1, shown * 1.2);
    this.cageU.solid.value = Math.max(solid, 0.4);
    this.cageU.time.value = time;
    this.cage.rotation.z = Math.sin(time * 1.1) * 0.03;
    const fights = f.pipFights && !dying;
    animatePip(this.pipRig, time, dt, { talking: on || fights });
    this.pipRig.root.visible = shown > 0.25;
    this.pipRig.root.rotation.z = fights ? Math.sin(time * 18) * 0.25 : 0;
    // Its shapes: grey, no light in them
    f.shapes.forEach((k, i) => {
      const s = this.shapes[i];
      if (!s || !k.alive) return;
      s.root.position.set(k.pos.x, k.pos.y, k.pos.z);
      s.root.rotation.y = Math.atan2(-(eye.x - k.pos.x), -(eye.z - k.pos.z));
      s.set({ shown: 0.9, solid: 0.7, reach: k.act === 'ring' ? 0 : 1, grey: 1, flash: k.act === 'warn' && beat(time, 14) % 2 === 0, time: time + i * 7 }, k.act === 'ring' ? 0.25 : 0.9);
    });
    // The whole of it
    const slump = b.mode === 'dazed' && f.why === 'slump', heart = fogCentre(b);
    if (big > 0.02) {
      const g = this.giant.root, breath = f.breath;
      const down = slump ? Math.min(1, b.t / 0.5) * Math.min(1, (FOG.dazed.slump - b.t) / 0.6) : 0, e = down * down * (3 - 2 * down);
      g.position.set(f.mid.x, f.floorY - (1 - big) * 9 + e * 1.8, f.mid.z - FOG.giant.back + e * 1);
      g.rotation.set(-e * 1.42, Math.PI + Math.sin(time * 0.4) * 0.06, 0, 'YXZ');
      g.scale.setScalar(5.2 * (0.6 + 0.4 * big) * (1 + breath * -0.05));
      // (It leans down to you, falling on its face)
      this.giant.set({ shown: big, solid: slump ? 1 : 0.55, reach: 0, grey: 0, flash: fl && slump, time, slow: 0.5 }, 0.9 * big);
      this.giant.eyeMat.color.set(slump ? '#ffb0a0' : '#ffffff');
      f.hands.forEach((h, i) => {
        this.hands[i].set(b, i, big, time);
        // Its arm, from its shoulder to its hand
        if (h.state === 'broken' && !slump) return;
        const from = new THREE.Vector3(f.mid.x + (i ? 1 : -1) * 5.6, f.floorY + 12.6 * big - e * 9, f.mid.z - FOG.giant.back + e * 7), to = new THREE.Vector3(h.pos.x, h.pos.y + 0.8, h.pos.z), mid = from.clone().lerp(to, 0.5).add(new THREE.Vector3((i ? 1 : -1) * 2.5, 2.2, 0));
        this.arms[i].forEach((s, j) => {
          const k = (j + 0.5) / ARM, a = from.clone().lerp(mid, k), c = mid.clone().lerp(to, k);
          s.visible = h.state !== 'broken';
          s.position.copy(a.lerp(c, k)).add(new THREE.Vector3(Math.sin(time + j) * 0.2, Math.cos(time * 0.8 + j) * 0.2, 0));
          s.scale.setScalar(4.4 - k * 2);
        });
        const along = (k: number) => from.clone().lerp(mid, k).lerp(mid.clone().lerp(to, k), k);
        this.bones[i].forEach((g, j) => {
          const p = along(j / ARM), q = along((j + 1) / ARM), way = q.clone().sub(p), l = way.length();
          g.visible = h.state !== 'broken' && l > 0.01;
          g.position.copy(p).addScaledVector(way, 0.5);
          g.quaternion.setFromUnitVectors(UP, way.divideScalar(l || 1));
          g.scale.set(1.5 - (j / ARM) * 0.5, l * 1.02, 1.5 - (j / ARM) * 0.5);
        });
      });
      this.armMat.opacity = 0.34 * big;
      this.boneU.shown.value = big;
      this.boneU.solid.value = slump ? 1 : 0.5;
      this.boneU.time.value = time;
      // An arm across the grove
      if (f.arm) {
        const a = f.arm, px = f.mid.x, pz = f.mid.z - FOG.giant.back, wind = a.on ? 1 : Math.min(1, b.t / FOG.sweep.warn);
        this.sweep.forEach((s, j) => {
          const d = 5 + j * 1.6;
          s.visible = d < 45;
          s.position.set(px + Math.sin(a.a) * d, f.floorY + 0.5 + (1 - wind) * 4 + Math.sin(j + time * 6) * 0.12, pz + Math.cos(a.a) * d);
          s.scale.setScalar(2.2);
        });
        this.sweepMat.opacity = 0.42 * wind;
        this.edge.visible = true;
        this.edge.position.set(px, f.floorY + 0.55 + (1 - wind) * 4, pz);
        this.edge.rotation.y = a.a;
        this.edgeU.shown.value = wind;
        this.edgeU.solid.value = a.on ? 1 : 0.5;
        this.edgeU.time.value = time;
        for (const m of this.edgeMats) { m.emissive.set('#ff9a40'); m.emissiveIntensity = a.on ? 0.42 : 0.1 + (beat(time, 12) % 2) * 0.4; }
      }
      // Its breath, in and out
      if (Math.abs(breath) > 0.1) for (const q of this.breath) {
        q.k += dt * (breath > 0 ? 1.1 : -0.45) * (0.8 + (q.x % 1) * 0.3);
        if (q.k > 1) q.k -= 1;
        if (q.k < 0) q.k += 1;
        const spread = 0.25 + q.k * 0.9;
        q.s.visible = true;
        q.s.position.set(f.mid.x + q.x * spread, f.floorY + q.y + (1 - q.k) * 8 * (1 - q.k), f.mid.z - FOG.giant.back + 2 + q.k * 44);
        q.s.scale.set(4 + q.k * 3, 1.4 + q.k * 1.2, 1);
        this.breathMat.opacity = Math.abs(breath) * 0.32;
      }
    }
    f.waves.forEach((w, i) => {
      const g = this.waves[i];
      if (!g) return;
      g.visible = true;
      g.position.set(w.centre.x, w.centre.y, w.centre.z);
      g.scale.set(w.r, 1, w.r);
      ((g.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.65 * (1 - w.r / FOG.wave.reach);
    });
    // Pip's light
    const k = dying ? 1.6 * hop : slump ? 1.1 : fights ? 0.85 + Math.sin(time * 6) * 0.15 : on ? 1 : 0;
    const d = Math.hypot(heart.x - eye.x, heart.y - eye.y, heart.z - eye.z);
    const size = act2 ? 5 : fights ? Math.max(1.7, d * 0.12) : Math.max(1.0, d * 0.06);
    if (k > 0.02) this.light(heart.x, act2 && !slump ? f.floorY + 9.4 * big : heart.y, heart.z + (act2 && !slump ? 3 : 0), k, size, act2 ? 40 : 12);
    else { this.beacon.visible = false; this.pipLight.intensity = 0; }
  }
  private light(x: number, y: number, z: number, k: number, size: number, power: number): void {
    this.beacon.visible = true;
    this.beacon.position.set(x, y, z);
    this.beacon.scale.setScalar(size * Math.max(0.3, k));
    this.beacon.material.opacity = Math.min(1, k) * 0.95;
    this.pipLight.position.set(x, y, z);
    this.pipLight.intensity = power * k;
  }
}
