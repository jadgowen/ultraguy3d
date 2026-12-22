// THE BACKS OF THINGS, drawn (src/game/credits.ts): everywhere you've been, from behind. Each thing's modelled in full, with its
// colours; but it's drawn as blank paper with pencil edges till it's looked at, and then the colour runs out over it from
// the middle, gold-edged (or white, if it was CULL that looked). The words are built out of big square pixels: it's how
// all this started. And the desk it was drawn at; and CULL, a lot smaller than it was, sat on the back step.
import * as THREE from 'three';
import { type Piece, PIECES, RIDE, type RideState, middleOf, outAt } from '../game/credits';
import type { NeighbourId } from '../game/home';
import { ROOMS, DESK } from '../levels/finish';
import { Lump, type NeighbourRig, animateNeighbour, neighbour } from './neighbours';

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const ball = (r: number, n = 12) => new THREE.SphereGeometry(r, n, Math.max(6, Math.round(n * 0.7)));
const tube = (a: number, b: number, h: number, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
const cone = (r: number, h: number, n = 8) => new THREE.ConeGeometry(r, h, n);
const ring = (r: number, t: number, arc = Math.PI * 2, n = 28) => new THREE.TorusGeometry(r, t, 8, n, arc);
const dim = (c: string, k: number) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;

// --- Paper, and colour coming ---

interface Paint { at: { value: THREE.Vector3 }; r: { value: number }; rim: { value: THREE.Color } }
const UNSEEN = -4;
const GOLD = new THREE.Color('#ffc850'), PALE = new THREE.Color('#d8e8ff');
function paper(): { mat: THREE.MeshStandardMaterial; paint: Paint } {
  const paint: Paint = { at: { value: new THREE.Vector3() }, r: { value: UNSEEN }, rim: { value: GOLD.clone() } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { pAt: paint.at, pR: paint.r, pRim: paint.rim });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHere;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHere = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHere;\nuniform vec3 pAt;\nuniform float pR;\nuniform vec3 pRim;\nfloat pDone;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat pd = distance(vHere, pAt);\npDone = 1.0 - smoothstep(pR - 0.9, pR, pd);\ndiffuseColor.rgb = mix(vec3(0.56, 0.60, 0.68), diffuseColor.rgb, pDone);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += (1.0 - pDone) * vec3(0.10, 0.11, 0.13) + pRim * 1.6 * smoothstep(0.0, 0.5, pDone) * (1.0 - smoothstep(0.5, 1.0, pDone));');
  };
  mat.customProgramCacheKey = () => 'paper';
  mat.userData.local = true;
  return { mat, paint };
}

// --- Words: five by seven, in blocks ---

const FONT: Record<string, string> = {
  A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01111 10000 10000 10000 10000 10000 01111', D: '11110 10001 10001 10001 10001 10001 11110',
  E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000', G: '01111 10000 10000 10011 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001',
  I: '11111 00100 00100 00100 00100 00100 11111', J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
  M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000',
  Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001', S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100',
  U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 11011 10001', X: '10001 10001 01010 00100 01010 10001 10001',
  Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111', 3: '11110 00001 00001 01110 00001 00001 11110', ',': '00000 00000 00000 00000 00110 00100 01000',
};
export const canSpell = (t: string): boolean => [...t].every((c) => c === ' ' || c in FONT);
/** Words in blocks, `size` tall, round their middle, facing back up the road (-Z). */
export function words(l: Lump, text: string, size: number, hue: string): void {
  const u = size / 7, W = text.length * 6 - 1;
  [...text].forEach((ch, i) => FONT[ch]?.split(' ').forEach((row, y) => {
    // (A run of them's one block)
    for (let x = 0; x < 5; x++) {
      if (row[x] !== '1') continue;
      let n = 1;
      while (row[x + n] === '1') n++;
      l.add(box(u * n, u, size * 0.24), hue, -(i * 6 + x + n / 2 - W / 2) * u, (3 - y) * u, 0);
      x += n;
    }
  }));
}

// --- Everything ---

type Move = (t: number, on: number) => void;
/** Builds a thing into `l`; anything that moves of its own comes back as a move (`on`: how finished it is, 0..1). */
const MAKE: Record<Exclude<Piece['kind'], 'folk' | 'land'>, (l: Lump, p: Piece, root: THREE.Group) => Move | void> = {
  words: (l, p) => words(l, p.words!, p.size, p.hue),
  house: (l, p) => {
    l.add(box(8, 9, 7), p.hue, 0, 4.5, 0).add(box(8.5, 0.5, 7.5), dim(p.hue, 0.6), 0, 9.2, 0).add(box(1, 2, 1), '#8a4a40', 2.4, 10, 1.4);
    for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) if (y || x !== 1) l.add(box(1.4, 1.6, 0.2), (x + y) % 2 ? '#ffe0a0' : '#8ad0ff', (x - 1) * 2.5, 1.7 + y * 2.8, -3.55).add(box(1.7, 0.2, 0.5), '#f4f0e8', (x - 1) * 2.5, 0.75 + y * 2.8, -3.65);
    // (A back door. PLUM'll be pleased)
    l.add(box(1.5, 2.6, 0.24), '#3a8a80', 0, 1.3, -3.55).add(ball(0.12), '#ffd23f', 0.5, 1.3, -3.75).add(box(2.2, 0.3, 1.2), '#c8c4bc', 0, 0.15, -4.1);
  },
  mart: (l) => {
    l.add(box(9, 4.4, 6), '#f4ead8', 0, 2.2, 0).add(box(9.4, 0.5, 6.4), '#d8402e', 0, 4.6, 0).add(box(7, 1.2, 0.3), '#d8402e', 0, 5.4, -2.8);
    for (let i = 0; i < 8; i++) l.add(box(1.1, 0.14, 1.5), i % 2 ? '#f4f0e8' : '#d8402e', -3.85 + i * 1.1, 3.4, -3.6, [-0.45, 0, 0]);
    l.add(box(5, 1.9, 0.2), '#8ad0ff', -1.4, 1.7, -3.05).add(box(1.6, 2.7, 0.2), '#3a5a78', 2.8, 1.35, -3.05).add(box(0.7, 0.9, 0.7), '#e8b230', 4, 0.45, -3.6);
    words(l, 'QUIK MART', 0.72, '#fff6e0');
  },
  lamp: (l) => { l.add(tube(0.1, 0.16, 5.4), '#2a4a44', 0, 2.7, 0).add(box(1.4, 0.12, 0.12), '#2a4a44', 0.6, 5.4, 0).add(ball(0.36), '#ffe08a', 1.2, 5.2, 0); },
  tower: (l) => {
    for (const x of [-1, 1]) for (const z of [-1, 1]) l.add(box(0.24, 8, 0.24), '#6a5a50', x * 1.6, 4, z * 1.6);
    for (const y of [2, 4.6, 7.2]) l.add(box(3.6, 0.18, 3.6), '#5a4a40', 0, y, 0);
    l.add(tube(2.2, 2.2, 3, 16), '#a8623a', 0, 9.2, 0).add(cone(2.6, 1.5, 16), '#c8f040', 0, 11.4, 0);
    for (const y of [8.4, 10]) l.add(ring(2.22, 0.08), '#4a3a30', 0, y, 0, [Math.PI / 2, 0, 0]);
  },
  spring: (l, _p, root) => {
    const coil = new THREE.CatmullRomCurve3(Array.from({ length: 80 }, (_, i) => { const t = i / 79; return new THREE.Vector3(Math.cos(t * 31) * 0.95, t * 3.6 + 0.4, Math.sin(t * 31) * 0.95); }));
    l.add(new THREE.TubeGeometry(coil, 160, 0.16, 7), '#c8f040').add(tube(1.5, 1.7, 0.4, 20), '#4a5460', 0, 0.2, 0).add(tube(1.3, 1.3, 0.3, 20), '#e8ff8a', 0, 4.1, 0);
    return (t, on) => { root.scale.y = 1 + Math.sin(t * 5) * 0.16 * on; };
  },
  stack: (l) => { l.add(tube(1.1, 1.7, 14, 16), '#a8584a', 0, 7, 0); for (const y of [9.5, 12]) l.add(tube(1.36, 1.42, 0.8, 16), '#f4f0e8', 0, y, 0); l.add(box(7, 3.6, 5), '#6a7078', 0, 1.8, 1).add(box(7.3, 0.4, 5.3), '#ff5a6a', 0, 3.7, 1); for (let i = 0; i < 4; i++) l.add(ball(0.9 + i * 0.35, 10), '#f4f6fa', Math.sin(i * 1.3) * 0.8 + i * 0.5, 14.8 + i * 1.5, 0); },
  topiary: (l, p) => {
    const g = '#4a9a48', d = '#3a7a3c', k = Number(p.who ?? 0);
    l.add(box(1.8, 0.9, 1.8), '#c87a50', 0, 0.45, 0).add(tube(0.14, 0.18, 1), '#6a4a30', 0, 1.2, 0);
    if (k === 0) l.add(ball(1), g, 0, 2.3, 0).add(ball(0.72), d, 0, 3.6, 0).add(ball(0.44), g, 0, 4.55, 0);
    else if (k === 1) l.add(new THREE.CapsuleGeometry(0.7, 1.2, 4, 12), g, 0, 2.3, 0, [0, 0, 1.4]).add(tube(0.2, 0.34, 1.7), g, 1.1, 3.2, 0, [0, 0, -0.2]).add(ball(0.36), d, 1.3, 4.1, 0).add(cone(0.12, 0.5), '#ffb040', 1.8, 4.05, 0, [0, 0, -1.6]);
    else if (k === 2) l.add(box(1.8, 1.8, 1.8), g, 0, 2.5, 0, [0, 0.6, 0]).add(cone(1.1, 1.6, 4), d, 0, 4.2, 0, [0, 0.6, 0]);
    else l.add(new THREE.TorusKnotGeometry(0.8, 0.26, 70, 8), g, 0, 3, 0); // (it's been practising)
    for (const [x, y] of [[0.5, 2.4], [-0.45, 2.9], [0.1, 3.5]]) l.add(ball(0.12), '#ff5a6a', x, y, -0.85);
  },
  coral: (l, p) => { for (let i = 0; i < 7; i++) { const a = i * 0.9; l.add(tube(0.12, 0.26, 2 + (i % 3) * 0.8, 8), i % 2 ? p.hue : dim(p.hue, 0.75), Math.cos(a) * 0.8, 1.1, Math.sin(a) * 0.6, [Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4]).add(ball(0.32), p.hue, Math.cos(a) * 1.35, 2.2 + (i % 3) * 0.6, Math.sin(a) * 1); } l.add(ball(1.3), '#8a7a90', 0, 0, 0, [0, 0, 0], [1.4, 0.5, 1]); },
  kelp: (l, _p, root) => { for (let k = 0; k < 4; k++) for (let i = 0; i < 9; i++) l.add(box(0.7, 1.1, 0.12), i % 2 ? '#2a8a5a' : '#38a868', (k - 1.5) * 1.1 + Math.sin(i * 0.8 + k) * 0.3, 0.5 + i * 0.95, (k % 2) * 0.8, [0, i * 0.5, Math.sin(i + k) * 0.3]); return (t, on) => { root.rotation.z = Math.sin(t * 0.9) * 0.07 * on; }; },
  jelly: (l, p, root) => { l.add(new THREE.SphereGeometry(1.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#b890ff', 0, 0.4, 0).add(tube(1.5, 1.3, 0.24, 16), '#ff9ae0', 0, 0.36, 0); for (let i = 0; i < 6; i++) l.add(box(0.12, 2.6, 0.12), '#d8b8ff', Math.cos(i) * 0.8, -1.1, Math.sin(i) * 0.8, [0, 0, Math.sin(i * 2) * 0.15]); return (t, on) => { root.position.y = p.y + Math.sin(t * 1.4 + p.s) * 0.8 * on; const q = 1 + Math.sin(t * 2.8 + p.s) * 0.1 * on; root.scale.set(q, 2 - q, q); }; },
  dome: (l) => { l.add(new THREE.IcosahedronGeometry(6, 1), '#2a8aa8', 0, 0, 0, [0, 0, 0], [1, 0.9, 1]); for (let i = 0; i < 9; i++) { const a = i * 0.7; l.add(tube(0.9, 0.9, 0.3, 6), '#5fe0ff', Math.cos(a) * 5.4, 1.4 + (i % 3) * 1.2, Math.sin(a) * 5.4, [Math.PI / 2, a - Math.PI / 2, 0]); } },
  fish: (l, p, root) => { for (let i = 0; i < 5; i++) { const x = (i % 3) * 1.5 - 1.5, y = ((i * 7) % 5) * 0.5 - 1, z = (i % 2) * 1.2; l.add(ball(0.5), i % 2 ? p.hue : dim(p.hue, 0.8), x, y, z, [0, 0, 0], [1.4, 0.8, 0.4]).add(cone(0.36, 0.5, 4), p.hue, x + 0.85, y, z, [0, 0, 1.57], [1, 1, 0.4]).add(ball(0.08), '#16161e', x - 0.45, y + 0.1, z - 0.16); } return (t, on) => { root.position.x = p.x + Math.sin(t * 0.8 + p.s) * 2.2 * on; root.rotation.y = p.yaw + Math.sin(t * 6) * 0.12 * on; }; },
  ring: (l, p, root) => { l.add(ring(2.4, 0.26), p.hue).add(ring(2.0, 0.08), '#ffffff'); for (let i = 0; i < 6; i++) l.add(box(0.5, 0.9, 0.7), '#e8ecef', Math.cos(i * 1.05) * 2.6, Math.sin(i * 1.05) * 2.6, 0, [0, 0, i * 1.05]); l.add(new THREE.CircleGeometry(1.95, 28), dim(p.hue, 0.45), 0, 0, 0.05); return (t, on) => { root.rotation.z = t * 0.5 * on; }; },
  crates: (l) => { ([[-1.1, 0.9, 0, '#c8a070'], [1, 0.9, 0.3, '#5a6a88'], [0, 2.6, 0.1, '#e8b230']] as const).forEach(([x, y, z, c], i) => { l.add(box(1.75, 1.75, 1.75), c, x, y, z, [0, i * 0.2, 0]).add(box(1.85, 0.2, 1.85), dim(c, 0.6), x, y + 0.6, z, [0, i * 0.2, 0]).add(box(0.9, 0.5, 0.06), '#f4f0e8', x, y - 0.1, z - 0.9, [0, i * 0.2, 0]); }); },
  lighthouse: (l, _p, root) => {
    l.add(new THREE.DodecahedronGeometry(4.6), '#7a7670', 0, -1.4, 0);
    for (let i = 0; i < 6; i++) l.add(tube(2 - i * 0.16, 2.16 - i * 0.16, 2, 18), i % 2 ? '#d8402e' : '#f4f0e8', 0, 2.8 + i * 2, 0);
    l.add(tube(1.7, 1.7, 0.3, 18), '#2a3a4a', 0, 14, 0).add(tube(0.9, 0.9, 1.6, 14), '#ffe08a', 0, 15, 0).add(cone(1.5, 1.3, 18), '#d8402e', 0, 16.5, 0);
    // Pointing OUT
    const beam = new THREE.Mesh(new THREE.ConeGeometry(3.4, 26, 20, 1, true).rotateZ(Math.PI / 2).translate(13, 0, 0), new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: 0, blending: THREE.NormalBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 15;
    beam.userData.alone = true;
    root.add(beam);
    return (t, on) => { beam.rotation.y = t * 0.8; (beam.material as THREE.MeshBasicMaterial).opacity = 0.3 * on; };
  },
  rock: (l) => { l.add(new THREE.DodecahedronGeometry(1.9), '#8a8680', 0, 0.8, 0, [0.4, 0.3, 0], [1.3, 0.9, 1]).add(new THREE.DodecahedronGeometry(1.1), '#a09a92', 1.9, 0.5, 0.6).add(ball(0.5), '#6aa84a', -0.4, 2.4, -0.2, [0, 0, 0], [1.6, 0.5, 1.2]); },
  cloud: (l, p, root) => { ([[0, 0, 2], [2, -0.3, 1.5], [-2, -0.3, 1.6], [0.9, 0.9, 1.5], [-3.4, -0.7, 0.9], [3.4, -0.7, 0.9]] as const).forEach(([x, y, r], i) => l.add(ball(r, 14), i % 2 ? '#ffffff' : '#e0f0ff', x, y, (i % 3) * 0.4)); return (t, on) => { root.position.x = p.x + Math.sin(t * 0.25 + p.s) * 2.5 * on; }; },
  train: (l, p, root) => {
    const c = p.hue === '#ffd23f' ? '#7af0ff' : p.hue;
    l.add(box(26, 0.3, 0.3), '#aab4be', 0, 3.1, -0.8).add(box(26, 0.3, 0.3), '#aab4be', 0, 3.1, 0.8);
    for (const x of [-9, 0, 9]) l.add(box(0.5, 3.2, 1.8), '#5a6070', x, 1.5, 0);
    const cars = new Lump();
    for (let k = 0; k < 2; k++) { const x = (k - 0.5) * 7.4; cars.add(box(7, 2.8, 2.4), c, x, 4.9, 0).add(box(7.1, 0.3, 2.5), '#f4f6fa', x, 6.4, 0).add(box(7.05, 0.3, 2.45), dim(c, 0.55), x, 4, 0); for (let i = 0; i < 4; i++) cars.add(box(1.1, 1, 2.5), '#ffe8b0', x - 2.5 + i * 1.65, 5.3, 0).add(ball(0.33, 9), ['#e0a880', '#8a5a3c', '#f0c8a8', '#5a3a2a'][(i + k) % 4], x - 2.5 + i * 1.65, 5.15, -1.2); }
    const q = own(cars, root);
    return (t, on) => { q.position.x = Math.sin(t * 0.7 + p.s) * 7 * on; };
  },
  pylon: (l) => { for (const s of [-1, 1]) l.add(box(0.3, 12, 0.3), '#6a7488', s * 1.2, 6, 0, [0, 0, s * 0.12]); for (let i = 0; i < 4; i++) l.add(box(3 - i * 0.5, 0.2, 0.2), '#8a94a8', 0, 1.8 + i * 2.7, 0); l.add(box(6.5, 0.3, 0.3), '#6a7488', 0, 10.4, 0); for (const x of [-3, 0, 3]) l.add(tube(0.16, 0.24, 0.8), '#7af0ff', x, 9.9, 0); },
  tree: (l, p) => { const g = ['#5aa84a', '#78b84a', '#3a8a58', '#e8943a'][Math.floor(p.s) % 4]; l.add(tube(0.3, 0.5, 3.4), '#7a5a3a', 0, 1.7, 0); ([[0, 5, 2.1], [1.5, 4.2, 1.4], [-1.5, 4.3, 1.5], [0.4, 6.6, 1.4]] as const).forEach(([x, y, r], i) => l.add(new THREE.IcosahedronGeometry(r, 1), i % 2 ? g : dim(g, 0.82), x, y, 0)); for (let i = 0; i < 5; i++) l.add(ball(0.2, 8), '#ff5a4a', Math.sin(i * 2.4) * 1.7, 4.2 + (i % 3), -1.7 + (i % 2) * 0.3); },
  lantern: (l, _p, root) => { l.add(tube(0.08, 0.1, 3), '#5a4a34', 0, 1.5, 0).add(box(0.9, 0.09, 0.09), '#5a4a34', 0.4, 3, 0).add(box(0.62, 0.85, 0.62), '#8affc8', 0.8, 2.4, 0).add(cone(0.55, 0.34, 4), '#3a5a4a', 0.8, 2.98, 0, [0, Math.PI / 4, 0]); const g = halo('#8affc8', 1.7); g.position.set(0.8, 2.4, -0.1); root.add(g); return (t, on) => { (g.material as THREE.SpriteMaterial).opacity = on * (0.5 + Math.sin(t * 3) * 0.12); }; },
  reeds: (l, _p, root) => { for (let i = 0; i < 16; i++) { const x = Math.sin(i * 5.1) * 1.8, z = Math.cos(i * 3.7) * 1, h = 2 + (i % 4) * 0.5; l.add(tube(0.05, 0.07, h, 5), '#7a9a4a', x, h / 2, z, [0, 0, Math.sin(i) * 0.12]); if (i % 2) l.add(new THREE.CapsuleGeometry(0.13, 0.5, 3, 8), '#7a4a2a', x - Math.sin(i) * 0.12 * h * 0.5, h, z); } return (t, on) => { root.rotation.z = Math.sin(t * 1.2) * 0.05 * on; }; },
  room: (l, p, root) => {
    const c = p.hue, W = 5, h = W / 2;
    l.add(box(W, 0.3, W), dim(c, 0.7), 0, -h, 0).add(box(0.3, W, W), c, -h, 0, 0).add(box(W, W, 0.3), dim(c, 0.88), 0, 0, h);
    l.add(box(1.5, 0.2, 1.1), '#8a6240', 0.4, -1.3, 0.4); for (const x of [-0.2, 1]) l.add(box(0.14, 1, 0.9), '#8a6240', x, -1.9, 0.4);
    l.add(box(0.1, 1.6, 1.4), '#f4f0e8', -h + 0.2, 0.4, 0).add(box(1.3, 1, 0.1), '#ffd23f', 0.4, 0.7, h - 0.2).add(box(3, 0.08, 2.6), '#c8405a', 0.3, -h + 0.2, 0).add(ball(0.3), '#ffe08a', 0.4, -0.95, 0.4);
    return (t, on) => { root.rotation.z = (1 - on) * 1.57 + Math.sin(t * 0.6 + p.s) * 0.08 * on; };
  },
  arrow: (l, p, root) => { l.add(tube(0.4, 0.4, 2.4, 16), '#8ab8ff', 0, -0.4, 0).add(cone(1, 1.6, 18), '#b080ff', 0, 1.6, 0); return (t, on) => { root.rotation.set(0, p.yaw, Math.floor(t * 0.7 + p.s) * 1.57 * on); }; },
  town: (l, p, root) => { const c = ['#d8705a', '#e8c060', '#6aa8d8', '#a878c8', '#7ab870', '#f4e8d8', '#d88a4a']; for (let i = 0; i < 9; i++) { const x = (i % 3) * 1.8 - 1.8, z = Math.floor(i / 3) * 1.6 - 1.6, h = 0.9 + ((i * 5) % 4) * 0.35; l.add(box(1.1, h, 1), c[i % 7], x, h / 2, z).add(new THREE.ConeGeometry(0.95, 0.7, 4), i % 2 ? '#8a4a40' : '#4a5a78', x, h + 0.35, z, [0, Math.PI / 4, 0]).add(box(0.24, 0.4, 0.06), '#5a3a28', x, 0.2, z - 0.52); } l.add(tube(0.1, 0.16, 3), '#d8d0c4', 0, 1.5, 0.8).add(ball(0.3), '#ffd23f', 0, 3.2, 0.8); return (_t, on) => { const k = p.size * (0.45 + 0.55 * on); root.scale.set(k, k, k); }; },
  checker: (l, _p, root) => { for (let y = 0; y < 6; y++) for (let x = 0; x < 5; x++) if ((x * 7 + y * 3) % 11) l.add(box(1.25, 1.25, 0.4), (x + y) % 2 ? '#20e0b8' : '#e83ac0', (x - 2) * 1.3, 0.7 + y * 1.3, 0); return (t, on) => { root.position.y = RIDE.ground + (Math.floor(t * 3) % 7 === 0 ? 0.18 : 0) * on; }; },
  shards: (l, _p, root) => { for (let i = 0; i < 9; i++) l.add(new THREE.TetrahedronGeometry(0.5 + (i % 3) * 0.3), ['#40ffd0', '#ffffff', '#e83ac0'][i % 3], Math.sin(i * 2.4) * 2, Math.cos(i * 1.7) * 1.7, Math.sin(i) * 0.8, [i, i * 2, 0]); return (t, on) => { root.rotation.y = t * 0.6 * on; root.rotation.x = t * 0.3 * on; }; },
  triangle: (l) => { const a = '#f4b8d8', b = '#e87aa8', c = '#fff0f8', L = 4.2; for (let i = 0; i < 3; i++) { const q = (i * Math.PI * 2) / 3; l.add(box(L * 1.18, 0.9, 0.9), [a, b, c][i], Math.sin(q) * 1.25, -Math.cos(q) * 1.25, 0, [0, 0, q]).add(box(L * 0.7, 0.36, 0.92), [b, c, a][i], Math.sin(q) * 0.95, -Math.cos(q) * 0.95, -0.02, [0, 0, q]); } },
  stairs: (l) => { for (let i = 0; i < 8; i++) l.add(box(1, 0.5 + i * 0.55, 2), i % 2 ? '#f4b8d8' : '#9a80d8', -3.5 + i, (0.5 + i * 0.55) / 2, 0); l.add(box(1.1, 2.2, 0.3), '#ffd23f', 3.5, 6, 0).add(box(0.8, 1.9, 0.34), '#4a3a78', 3.5, 5.9, 0); },
  spool: (l, p, root) => { l.add(tube(1.5, 1.5, 0.3, 24), '#c8a070', 0, 0.3, 0).add(tube(1.5, 1.5, 0.3, 24), '#c8a070', 0, 3.1, 0).add(tube(0.95, 0.95, 2.6, 20), dim(p.hue, 0.85), 0, 1.7, 0); for (let i = 0; i < 9; i++) l.add(ring(1.08, 0.13), i % 2 ? p.hue : dim(p.hue, 0.9), 0, 0.65 + i * 0.27, 0, [Math.PI / 2, 0, 0]); return (t, on) => { root.rotation.y = t * 1.1 * on; }; },
  knit: (l, p) => { for (let y = 0; y < 6; y++) for (let x = 0; x < 9; x++) { const h = Math.cos((x - 4) / 3.4) * 1.1; if (y * 0.8 > 4.6 * h) continue; for (const s of [-1, 1]) l.add(new THREE.CapsuleGeometry(0.19, 0.5, 3, 7), (y + (x % 2)) % 3 ? p.hue : '#ffffff', (x - 4) * 0.95 + s * 0.2, 0.4 + y * 0.8, 0, [0, 0, s * 0.6]); } },
  glider: (l, p, root) => { l.add(new THREE.CapsuleGeometry(0.5, 2.6, 4, 12), '#ff8a20', 0, 0, 0, [Math.PI / 2, 0, 0]).add(box(7, 0.14, 1.3), '#2aa8a0', 0, 0.1, 0.2).add(box(2.2, 0.12, 0.7), '#2aa8a0', 0, 0.2, 1.9).add(box(0.12, 1.1, 0.8), '#ffd23f', 0, 0.7, 1.9).add(ball(0.42), '#9fe8ff', 0, 0.45, -0.5); return (t, on) => { root.rotation.z = Math.sin(t * 1.1) * 0.35 * on; root.position.y = p.y + Math.sin(t * 0.9) * 0.9 * on; }; },
  balloon: (l, p, root) => { for (let i = 0; i < 8; i++) l.add(new THREE.SphereGeometry(2.4, 4, 14, (i / 8) * Math.PI * 2, Math.PI / 4), i % 2 ? '#f8f4ea' : p.hue, 0, 2.6, 0, [0, 0, 0], [1, 1.12, 1]); l.add(box(1.1, 0.8, 1.1), '#a8784a', 0, -1.7, 0); for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) l.add(tube(0.03, 0.03, 1.8, 4), '#5a4a3a', x * 1.3, -0.5, z * 1.3); return (t, on) => { root.position.y = p.y + Math.sin(t * 0.7 + p.s) * 1.2 * on; }; },
  sun: (l, _p, root) => { l.add(ball(3, 22), '#ffd23f'); for (let i = 0; i < 12; i++) l.add(cone(0.6, 1.5, 4), '#ffb030', Math.cos(i * 0.524) * 4.2, Math.sin(i * 0.524) * 4.2, 0, [0, 0, i * 0.524 - Math.PI / 2]); return (t, on) => { root.rotation.z = t * 0.25 * on; }; },
  palm: (l) => { for (let i = 0; i < 6; i++) l.add(tube(0.26 - i * 0.02, 0.32 - i * 0.02, 1.25, 9), i % 2 ? '#9a7a50' : '#8a6a44', Math.sin(i * 0.22) * i * 0.13, 0.6 + i * 1.15, 0, [0, 0, -i * 0.04]); for (let i = 0; i < 8; i++) { const a = i * 0.785; for (let k = 0; k < 4; k++) l.add(box(1, 0.09, 0.6 - k * 0.1), k % 2 ? '#3a9a4a' : '#2a7a3a', 0.75 + Math.cos(a) * (0.5 + k * 0.8), 7.4 - k * k * 0.16, Math.sin(a) * (0.5 + k * 0.8), [0, -a, -0.12 - k * 0.2]); } for (const x of [0.5, 1]) l.add(ball(0.24), '#6a4a2a', x, 7, -0.25); },
};
/** A moving part of its own, in the same paper as the rest of it. */
function own(l: Lump, root: THREE.Group): THREE.Mesh {
  const m = l.mesh(root.userData.mat as THREE.Material);
  m.userData.alone = true;
  root.add(m);
  return m;
}
let dot: THREE.Texture | null = null;
function halo(c: string, size: number): THREE.Sprite {
  if (!dot && typeof document !== 'undefined') {
    const q = document.createElement('canvas');
    q.width = q.height = 64;
    const g = q.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, '#fff');
    r.addColorStop(0.3, '#fff8');
    r.addColorStop(1, '#fff0');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    dot = new THREE.CanvasTexture(q);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: c, transparent: true, opacity: 0, depthWrite: false }));
  s.scale.setScalar(size * 2);
  return s;
}

interface Thing {
  p: Piece;
  root: THREE.Group;
  paints: Paint[];
  line: THREE.LineBasicMaterial | null;
  move: Move | null;
  rig: NeighbourRig | null;
  on: number;
  seen: boolean;
}

/** The land a place stands on: an island of it, uneven at the edge. */
function land(l: Lump, p: Piece): void {
  const s = new THREE.Shape();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2, k = 1 + Math.sin(a * 3 + p.place) * 0.08 + Math.sin(a * 7 + p.place * 2) * 0.05;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 39 * k, Math.sin(a) * 56 * k);
  }
  l.add(new THREE.ShapeGeometry(s), p.hue, 0, -0.04, 0, [-Math.PI / 2, 0, 0]);
}

export class RideMeshes {
  readonly root = new THREE.Group();
  private readonly things: Thing[] = [];
  private readonly page: THREE.Mesh;
  private readonly day: THREE.Mesh;
  private readonly dayMat: THREE.ShaderMaterial;
  private lit = 0;

  constructor(parent: THREE.Object3D) {
    parent.add(this.root);
    this.root.visible = false;
    PIECES.forEach((p) => {
      const root = new THREE.Group(), { mat, paint } = paper();
      root.userData.mat = mat;
      const t: Thing = { p, root, paints: [paint], line: null, move: null, rig: null, on: 0, seen: false };
      root.position.set(p.x, p.y, -999);
      root.rotation.y = p.yaw;
      root.scale.setScalar(p.kind === 'words' || p.kind === 'land' ? 1 : p.size);
      if (p.kind === 'folk') {
        const n = (t.rig = neighbour(p.who as NeighbourId | number));
        // (Everybody's at least waving. Every part of them has its own paper)
        n.root.scale.multiplyScalar(1.4);
        t.paints = [];
        n.root.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh || !(m.material as THREE.MeshStandardMaterial).vertexColors) return;
          const q = paper();
          m.material = q.mat;
          m.userData.alone = true;
          t.paints.push(q.paint);
        });
        root.add(n.root);
      } else {
        const l = new Lump();
        if (p.kind === 'land') land(l, p);
        else t.move = MAKE[p.kind](l, p, root) ?? null;
        const m = l.mesh(mat);
        m.userData.alone = true;
        m.castShadow = p.kind !== 'land';
        root.add(m);
        paint.at.value.set(0, p.kind === 'words' || p.kind === 'land' ? 0 : middleOf({ ...p, size: 1 }), 0);
        if (p.kind !== 'land') {
          t.line = new THREE.LineBasicMaterial({ color: p.kind === 'words' ? '#a8b0c8' : '#8a94b0', transparent: true, opacity: 0.8 });
          const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 34), t.line);
          e.userData.alone = true;
          root.add(e);
        }
      }
      root.visible = false;
      this.root.add(root);
      this.things.push(t);
    });
    // Under it all, the page
    this.page = new THREE.Mesh(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { s: { value: 0 }, k: { value: 0 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vW; uniform float s; uniform float k;
        void main(){ vec2 q = vec2(vW.x, vW.z - s) / 6.0; vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q); float line = 1.0 - min(min(g.x, g.y), 1.0);
        float far = smoothstep(60.0, 235.0, length(vW.xz)); vec3 paper = mix(vec3(0.945, 0.955, 0.98), vec3(0.80, 0.90, 0.80), k * 0.55);
        vec3 c = mix(paper, vec3(0.74, 0.80, 0.92), line * 0.8 * (1.0 - far)); c = mix(c, mix(vec3(0.95, 0.958, 0.98), vec3(1.0, 0.90, 0.80), k), far); gl_FragColor = vec4(pow(c, vec3(2.2)) * 0.86, 1.0);
        #include <colorspace_fragment>
        }`,
    }));
    this.page.position.y = RIDE.ground - 0.1;
    this.page.userData.alone = true;
    // The sky, coming in over the paper as there's more to be under it
    this.dayMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: { k: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vP; uniform float k; void main(){ float h = clamp(vP.y, 0.0, 1.0); vec3 c = mix(vec3(1.0, 0.86, 0.70), vec3(0.25, 0.55, 0.95), pow(h, 0.55)); float from = smoothstep(1.05 - k * 1.5, 1.35 - k * 1.5, 1.0 - h); gl_FragColor = vec4(pow(c, vec3(2.2)) * 0.86, (0.35 + 0.65 * (1.0 - from * (1.0 - k))) * k);
        #include <colorspace_fragment>
        }`,
    });
    this.day = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 18), this.dayMat);
    this.day.renderOrder = -5;
    this.day.userData.alone = true;
    this.root.add(this.page, this.day);
  }

  /** The Hauler's back ramp, let down: somewhere to stand, and sit. */
  static ramp(): THREE.Group {
    const g = new THREE.Group(), l = new Lump();
    for (let i = 0; i < 10; i++) l.add(box(0.42, 0.02, 0.34), i % 2 ? '#1c2228' : '#f2b233', -2.7 + i * 0.6, 0.01, 9.78, [0, 0.5, 0]);
    for (const s of [-1, 1]) {
      l.add(box(0.16, 0.3, 5), '#2aa8a0', s * 3, 0.02, 7.5).add(box(0.06, 0.06, 5.4), '#9aa3ad', s * 2.98, 1.5, 6.2, [0.52, 0, 0]);
      for (const z of [5.6, 7.4]) l.add(tube(0.05, 0.05, 0.5), '#9aa3ad', s * 2.98, 0.3, z);
      l.add(ball(0.12), '#ff8a20', s * 2.9, 0.24, 9.9);
    }
    // (What's always on a ramp: a toolbox, a coil of cable)
    l.add(box(0.7, 0.36, 0.36), '#d8402e', -2.4, 0.2, 5.9, [0, 0.3, 0]).add(box(0.3, 0.05, 0.05), '#c8ccd4', -2.4, 0.43, 5.9, [0, 0.3, 0]);
    for (let i = 0; i < 4; i++) l.add(ring(0.3, 0.045, Math.PI * 2, 18), '#2a2e38', 2.45, 0.05 + i * 0.075, 5.8, [Math.PI / 2, 0, 0]);
    const m = l.mesh();
    m.userData.alone = true;
    g.add(m);
    return g;
  }

  /** Where one is now (its middle), in the world. */
  at(i: number, st: RideState): THREE.Vector3 {
    const p = PIECES[i];
    return new THREE.Vector3(p.x, p.y + middleOf(p), outAt(st, p));
  }

  /** `all`: finished, whether it's been looked at or not (for the end, seen from outside). */
  update(st: RideState | null, t: number, dt: number, fog: THREE.Fog | null, all = false): void {
    this.root.visible = !!st;
    if (!st) return;
    let done = 0;
    this.things.forEach((q, i) => {
      if (st.seen[i]) done++;
      const z = outAt(st, q.p);
      q.root.visible = z > (all ? -110 : -2) && z < 240 && !(all && q.p.kind === 'words' && z < 12);
      if (!q.root.visible) return;
      const seen = !!st.seen[i] || all;
      if (seen && !q.seen) {
        q.seen = true;
        for (const c of q.paints) { c.rim.value.copy(st.seen[i] === 'cull' ? PALE : GOLD); c.r.value = all ? 90 : 0; }
      }
      q.on = Math.min(1, q.on + (seen ? dt * 1.6 : 0));
      if (seen) for (const c of q.paints) c.r.value = Math.min(90, c.r.value + dt * (q.p.kind === 'land' ? 46 : q.p.kind === 'words' ? 16 : 11));
      if (q.line) q.line.opacity = 0.8 * (1 - q.on);
      const k = q.on * q.on * (3 - 2 * q.on);
      q.root.position.z = z;
      if (!q.move) q.root.position.y = q.p.y;
      q.move?.(t, k);
      if (q.rig) animateNeighbour(q.rig, t * (q.on > 0.3 ? 1 : 0.0001), dt * (q.on > 0.3 ? 1 : 0), { to: null, talking: false, party: q.on > 0.3 });
    });
    this.lit += (Math.min(1, (done / PIECES.length) * 1.25 + (all ? 0.3 : 0)) - this.lit) * Math.min(1, dt * 1.5);
    this.dayMat.uniforms.k.value = this.lit;
    const pm = this.page.material as THREE.ShaderMaterial;
    pm.uniforms.s.value = st.s;
    pm.uniforms.k.value = this.lit;
    fog?.color.set('#dfe3ec').lerp(new THREE.Color('#f4dcc4'), this.lit);
  }
}

// --- CULL, now ---

/** Smaller. Sat down, or stood by the desk looking at its hands. One eye, that can go anywhere. (It faces -Z.) */
export class LittleCull {
  readonly root = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly eye = new THREE.Group();
  private readonly lid: THREE.Mesh;
  private readonly legs: THREE.Group[] = [];
  private readonly arms: THREE.Group[] = [];
  private blink = 2;
  /** What it's looking at (from its head, its own way round), and how wide its eye is. */
  look = new THREE.Vector3(0, 0, -5);
  wide = 0;

  constructor(readonly sat: boolean) {
    const W = '#f0f2f8', G = '#c0c6d6', K = '#16161e', up = sat ? 0.1 : 0.62;
    const body = new Lump().add(new THREE.CapsuleGeometry(0.21, 0.36, 4, 14), W, 0, 0.3, 0).add(box(0.2, 0.26, 0.05), G, 0, 0.36, -0.2).add(box(0.07, 0.07, 0.03), '#e83a3a', 0.05, 0.43, -0.23).add(tube(0.06, 0.07, 0.14), G, 0, 0.68, 0);
    const torso = new THREE.Group();
    torso.position.y = up;
    torso.add(body.mesh());
    this.root.add(torso);
    this.head.position.y = 0.94;
    torso.add(this.head);
    // A camera, if you look at it right: a box, a hood, two reels, and its eye
    this.head.add(new Lump().add(box(0.5, 0.42, 0.44), W).add(box(0.54, 0.05, 0.3), G, 0, 0.24, -0.12, [0.12, 0, 0]).add(tube(0.19, 0.21, 0.14, 24), K, 0, 0, -0.27, [Math.PI / 2, 0, 0]).add(tube(0.13, 0.13, 0.06, 18), G, -0.09, 0.27, 0.08, [0, 0, Math.PI / 2]).add(tube(0.11, 0.11, 0.06, 18), G, 0.09, 0.26, 0.12, [0, 0, Math.PI / 2]).mesh());
    const white = new THREE.Mesh(new THREE.CircleGeometry(0.17, 28).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: '#dfe3ee' }));
    white.position.z = -0.345;
    this.head.add(white);
    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.085, 24).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: '#3a6ad8' })), pupil = new THREE.Mesh(new THREE.CircleGeometry(0.048, 20).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: K })), glint = new THREE.Mesh(new THREE.CircleGeometry(0.02, 10).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    pupil.position.z = -0.002;
    glint.position.set(-0.03, 0.03, -0.004);
    this.eye.add(iris, pupil, glint);
    this.eye.position.z = -0.35;
    this.head.add(this.eye);
    this.lid = new THREE.Mesh(new THREE.CircleGeometry(0.175, 28).rotateY(Math.PI).translate(0, -0.175, 0), new THREE.MeshStandardMaterial({ color: W }));
    this.lid.position.set(0, 0.175, -0.358);
    this.head.add(this.lid);
    for (const s of [-1, 1]) {
      const a = new THREE.Group(), g = new THREE.Group();
      a.position.set(s * 0.23, 0.5, 0);
      const l = new Lump().add(new THREE.CapsuleGeometry(0.05, 0.36, 3, 8), W, 0, -0.2, 0).add(ball(0.07), G, 0, -0.42, 0);
      for (let i = -1; i <= 1; i++) l.add(new THREE.CapsuleGeometry(0.02, 0.09, 3, 6), G, i * 0.035, -0.51, 0);
      a.add(l.mesh());
      torso.add(a);
      this.arms.push(a);
      g.position.set(s * 0.1, up + 0.08, 0);
      g.add(new Lump().add(new THREE.CapsuleGeometry(0.065, 0.4, 3, 8), W, 0, -0.3, 0).add(ball(0.1), G, 0, -0.58, -0.05, [0, 0, 0], [0.9, 0.6, 1.4]).mesh());
      this.root.add(g);
      this.legs.push(g);
    }
    this.root.traverse((o) => { o.userData.alone = true; });
  }

  update(t: number, dt: number, talking: boolean): void {
    const d = this.look, yaw = Math.max(-1.2, Math.min(1.2, Math.atan2(-d.x, -d.z))), pitch = Math.max(-0.7, Math.min(0.6, Math.atan2(d.y, Math.hypot(d.x, d.z)))), k = Math.min(1, dt * 5);
    this.head.rotation.y += (yaw - this.head.rotation.y) * k;
    this.head.rotation.x += (pitch - this.head.rotation.x) * k;
    this.head.rotation.z = Math.sin(t * 0.7) * 0.05 + (talking ? Math.sin(t * 7) * 0.02 : 0);
    // Its eye gets there first
    this.eye.position.x += ((yaw - this.head.rotation.y) * -0.12 - this.eye.position.x) * Math.min(1, dt * 14);
    this.eye.position.y += ((pitch - this.head.rotation.x) * 0.12 - this.eye.position.y) * Math.min(1, dt * 14);
    this.eye.scale.setScalar(1 + this.wide * 0.45 + (talking ? Math.sin(t * 16) * 0.05 : 0));
    if ((this.blink -= dt) < -0.13) this.blink = 1.8 + ((t * 5) % 3);
    this.lid.scale.y = this.blink < 0 ? 1 : 0.24 - this.wide * 0.22;
    this.arms.forEach((a, i) => { a.rotation.x = this.sat ? 0.75 + Math.sin(t * 0.9 + i) * 0.04 : 1.05 + Math.sin(t * 0.8 + i) * 0.05; a.rotation.z = (i ? -1 : 1) * 0.24; });
    this.legs.forEach((g, i) => { g.rotation.x = this.sat ? 0.95 + Math.sin(t * 2.1 + i * Math.PI) * 0.3 : 0; });
  }
}

/** CULL on the beach, after: sat on a log at the edge of the water, looking at it. (Or at you, if you come up.) */
export function cullOnLog(run: (c: { update(t: number, dt: number, talking: boolean, eye: THREE.Vector3): void }, t: number, dt: number) => void): THREE.Group {
  const g = new THREE.Group(), c = new LittleCull(true);
  g.add(new Lump().add(tube(0.26, 0.3, 2.4, 12), '#8a6a4a', 0, 0.26, 0.1, [0, 0, Math.PI / 2]).add(tube(0.08, 0.1, 0.5, 8), '#7a5a3c', 0.8, 0.56, 0.1, [0.4, 0, -0.3]).add(ball(0.09), '#ffb0a0', -0.85, 0.05, -0.5, [0, 0, 0], [1.3, 0.5, 1]).mesh());
  c.root.position.set(0, 0.5, -0.02);
  g.add(c.root);
  const u = { update(t: number, dt: number, talking: boolean, eye: THREE.Vector3) {
    const at = c.root.worldToLocal(eye.clone());
    // It'll turn to you, not all the way: when you've gone round behind it, it waits
    if (Math.hypot(at.x, at.z) < 5.5) c.look.set(at.x, at.y - 1, at.z);
    else c.look.set(Math.sin(t * 0.13) * 9, -0.6 + Math.sin(t * 0.21) * 0.8, -12);
    c.wide = 0.6;
    c.update(t, dt, talking);
  } };
  g.userData.update = (t: number, dt: number) => run(u, t, dt);
  return g;
}

// --- The desk ---

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const PAPER = '#fffbe8', INK = '#26304a', RED = '#d83a3a';
/** The page: what CULL read, and what it didn't. */
function pageSide(back: boolean, ticked = false): THREE.CanvasTexture {
  return canvas(420, 560, (g) => {
    g.fillStyle = PAPER;
    g.fillRect(0, 0, 420, 560);
    g.strokeStyle = '#c8d4ec';
    g.lineWidth = 2;
    for (let y = 60; y < 560; y += 40) { g.beginPath(); g.moveTo(0, y); g.lineTo(420, y); g.stroke(); }
    g.fillStyle = INK;
    g.textAlign = 'center';
    const hand = (t: string, y: number, size: number, c = INK) => { g.font = `600 ${size}px "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive`; g.fillStyle = c; g.fillText(t, 210, y); };
    if (!back) {
      hand('to do:', 90, 34, '#7a8aa8');
      hand('THE BACKS', 190, 54);
      hand('OF THINGS', 250, 54);
      hand('not needed', 370, 56, RED);
    } else {
      hand('...yet!', 180, 92, RED);
      hand('(come back and do these)', 270, 27);
      hand('- C', 330, 40);
      if (ticked) for (let i = 0; i < 12; i++) hand('✓', 420, 1), (g.font = '700 46px sans-serif'), (g.fillStyle = '#3a9a5a'), g.fillText('✓', 60 + (i % 6) * 60, 420 + Math.floor(i / 6) * 62);
    }
  });
}

export class DeskSet {
  readonly root = new THREE.Group();
  private readonly sheet = new THREE.Group();
  private readonly chair: THREE.Group;
  private readonly lamp: THREE.MeshStandardMaterial;
  private readonly light = new THREE.PointLight('#ffd890', 0, 9, 1.4);
  private readonly pool: THREE.Sprite;
  private readonly pencil: THREE.Mesh;
  readonly cull = new LittleCull(false);
  /** The page being turned over, 0 to 1. */
  flip = 0;
  /** The lamp on, 0 to 1; and the chair coming round. */
  on = 0;
  turned = 0;

  constructor(parent: THREE.Object3D) {
    this.root.position.set(DESK.x, 0, DESK.z);
    parent.add(this.root);
    const l = new Lump(), oak = '#a87a4a', dark = '#7a5432';
    l.add(box(2.6, 0.09, 1.2), oak, 0, 0.98, 0).add(box(0.7, 0.9, 1.05), dark, 0.88, 0.49, 0);
    for (let i = 0; i < 3; i++) l.add(box(0.6, 0.24, 0.04), oak, 0.88, 0.22 + i * 0.28, -0.54).add(ball(0.03), '#e0b04a', 0.88, 0.22 + i * 0.28, -0.57);
    for (const z of [-0.5, 0.5]) l.add(box(0.09, 0.94, 0.09), dark, -1.2, 0.47, z);
    // A mug, and the ring under it; a jar of pencils; crumpled pages; a stack of flat streets
    l.add(tube(0.085, 0.075, 0.2, 18), '#4ab8a8', -0.95, 1.13, 0.2).add(ring(0.05, 0.014, Math.PI * 2, 14), '#4ab8a8', -1.05, 1.13, 0.2).add(tube(0.075, 0.075, 0.01, 18), '#3a2418', -0.95, 1.225, 0.2).add(ring(0.1, 0.006), '#8a5a34', -0.72, 1.028, 0.32, [Math.PI / 2, 0, 0]);
    l.add(tube(0.08, 0.08, 0.2, 16), '#d8705a', 1.1, 1.12, 0.35);
    ['#ffd23f', '#5fe0ff', '#ff5a6a', '#c8f040'].forEach((c, i) => l.add(tube(0.012, 0.012, 0.34, 6), c, 1.08 + Math.sin(i * 2) * 0.03, 1.27, 0.35 + Math.cos(i * 2) * 0.03, [Math.cos(i * 2) * 0.2, 0, Math.sin(i * 2) * 0.2]));
    for (const [x, z, r] of [[-2, 0.6, 0.12], [-1.7, 1, 0.1], [-2.3, 0.1, 0.09], [1.9, 0.9, 0.11]]) l.add(new THREE.IcosahedronGeometry(r, 0), '#fffdf4', x, r * 0.8, z, [x, z, 0]);
    l.add(box(0.5, 0.06, 0.66), '#fffdf4', -0.72, 1.055, -0.15, [0, 0.12, 0]);
    l.add(tube(0.13, 0.15, 0.04, 20), '#2a4a44', 0.72, 1.045, 0.3).add(tube(0.018, 0.018, 0.62, 8), '#2a4a44', 0.72, 1.34, 0.3, [-0.2, 0, 0.1]).add(tube(0.018, 0.018, 0.5, 8), '#2a4a44', 0.55, 1.72, 0.2, [0.3, 0, 0.95]);
    this.root.add(l.mesh());
    this.lamp = new THREE.MeshStandardMaterial({ color: '#2f6a5e', emissive: '#ffd070', emissiveIntensity: 0, side: THREE.DoubleSide, roughness: 0.4 });
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.24, 24, 1, true), this.lamp);
    shade.position.set(0.34, 1.8, 0.12);
    shade.rotation.z = -0.35;
    this.light.position.set(0.26, 1.62, 0.05);
    this.pool = halo('#ffd890', 1.5);
    this.pool.position.set(0.2, 1.5, 0);
    this.root.add(shade, this.light, this.pool);
    // The street it all started as, pinned up behind: all front
    const street = new THREE.Mesh(box(2.2, 0.72, 0.02), [0, 1, 2, 3, 4, 5].map((i) => i === 4 ? new THREE.MeshStandardMaterial({ map: canvas(512, 168, (g) => {
      g.fillStyle = '#8ad0ff'; g.fillRect(0, 0, 512, 168);
      ['#d8705a', '#e8c060', '#6aa8d8', '#a878c8', '#7ab870', '#d88a4a'].forEach((c, k) => { const h = 60 + ((k * 37) % 50); g.fillStyle = c; g.fillRect(8 + k * 84, 138 - h, 76, h); g.fillStyle = '#ffe8b0'; for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) g.fillRect(16 + k * 84 + x * 23, 146 - h + y * 24, 13, 14); });
      g.fillStyle = '#4a5060'; g.fillRect(0, 138, 512, 30);
      g.fillStyle = '#ff8a20'; g.fillRect(236, 118, 12, 20); g.fillStyle = '#5fe0ff'; g.fillRect(238, 121, 8, 4);
    }), roughness: 0.9 }) : new THREE.MeshStandardMaterial({ color: '#f4f0e8' })));
    street.position.set(0, 1.62, 0.56);
    street.rotation.y = Math.PI;
    street.rotation.x = 0.06;
    this.root.add(street);
    // The page
    const face = (tex: THREE.Texture, y: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.12 })); m.rotation.y = y; return m; };
    const front = face(pageSide(false), Math.PI), backSide = face(pageSide(true), 0);
    this.backs = [backSide.material as THREE.MeshStandardMaterial];
    this.sheet.add(front, backSide);
    this.sheet.position.set(0, 1.04, -0.12);
    this.root.add(this.sheet);
    this.pencil = new Lump().add(tube(0.012, 0.012, 0.3, 6), '#ffb030', 0, 0, 0, [0, 0, Math.PI / 2]).add(cone(0.012, 0.04, 6), '#3a2a1a', -0.17, 0, 0, [0, 0, Math.PI / 2]).add(tube(0.013, 0.013, 0.03, 6), '#ff8aa8', 0.16, 0, 0, [0, 0, Math.PI / 2]).mesh();
    this.pencil.position.set(0.36, 1.04, -0.2);
    this.pencil.rotation.y = 0.4;
    this.root.add(this.pencil);
    // The chair, pushed back
    const ch = new Lump().add(box(0.62, 0.08, 0.6), '#8a4a3a', 0, 0.56, 0).add(box(0.62, 0.78, 0.08), '#8a4a3a', 0, 1.0, 0.29, [0.1, 0, 0]).add(tube(0.035, 0.035, 0.4), '#5a5e68', 0, 0.36, 0);
    for (let i = 0; i < 5; i++) ch.add(box(0.36, 0.05, 0.06), '#3a3e48', Math.cos(i * 1.257) * 0.17, 0.15, Math.sin(i * 1.257) * 0.17, [0, -i * 1.257, 0]).add(ball(0.05), '#1c1e24', Math.cos(i * 1.257) * 0.34, 0.06, Math.sin(i * 1.257) * 0.34);
    this.chair = new THREE.Group();
    this.chair.add(ch.mesh());
    this.chair.position.set(-0.75, 0, -1.5);
    this.chair.rotation.y = 2.2;
    this.root.add(this.chair);
    this.cull.root.position.set(1.95, 0, -0.75);
    this.cull.root.rotation.y = 0.55;
    this.root.add(this.cull.root);
    this.root.traverse((o) => { o.userData.alone = true; });
  }
  private readonly backs: THREE.MeshStandardMaterial[];

  /** The pencil's gone; the page is over; and there are ticks down it. */
  finished(): void {
    const m = this.backs[0], t = pageSide(true, true);
    m.map?.dispose();
    m.map = m.emissiveMap = t;
    m.needsUpdate = true;
    this.flip = 1;
    this.cull.root.visible = false;
  }
  takePencil(): void { this.pencil.visible = false; }

  update(t: number, dt: number, eye: THREE.Vector3, talking: boolean): void {
    // Up off the desk to be seen, over, and down again: at rest flat, its front (or its back) up
    const k = this.flip, e = k * k * (3 - 2 * k), up = Math.sin(Math.min(1, k) * Math.PI);
    this.sheet.position.set(0, 1.04 + up * 0.62, -0.12 - up * 0.2);
    this.sheet.rotation.set(Math.PI / 2 * (1 - up * 0.8), 0, 0);
    this.sheet.rotateY(e * Math.PI);
    this.lamp.emissiveIntensity = this.on * 0.9;
    this.light.intensity = this.on * 1.1;
    (this.pool.material as THREE.SpriteMaterial).opacity = this.on * 0.12;
    const c = this.turned * this.turned * (3 - 2 * this.turned);
    this.chair.rotation.y = 2.2 + c * (Math.PI - 2.2);
    this.chair.position.set(-0.75 + c * 0.75, 0, -1.5 + c * 0.45);
    // Its own hands; till you're close
    const w = this.cull.root.worldToLocal(eye.clone()), near = eye.distanceTo(this.cull.root.getWorldPosition(new THREE.Vector3())) < 6.5;
    if (near || talking) this.cull.look.set(w.x, w.y - 1.5, w.z);
    else this.cull.look.set(0, -0.8, -0.8);
    this.cull.update(t, dt, talking);
  }
}

/** Keeps him where there's something to stand on. */
export function keepIn(p: { x: number; z: number }, room: keyof typeof ROOMS): void {
  const r = ROOMS[room];
  p.x = Math.max(r.x0, Math.min(r.x1, p.x));
  p.z = Math.max(r.z0, Math.min(r.z1, p.z));
}
