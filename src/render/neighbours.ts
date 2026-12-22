// The neighbours (src/game/home.ts), drawn: small, sturdy people with big heads, each in their own clothes, busy with
// something of their own till you come up to them. DOT and her till-side apron, CORAL in a diver's suit, WICK in a sou'wester,
// MILES in his cap, REED under a hood with a lantern, PLUM in a hard hat (and a rope), the MAYOR on a crate, PERCY and a
// beret; and, the morning after CULL, everybody else. Each part of one of them is a single mesh with its colours in it, so
// a beach full of them costs next to nothing. They face -Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { NeighbourId } from '../game/home';

const COLOURED = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });

/** Shapes gathered into one, each in its own colour. */
export class Lump {
  private readonly parts: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, colour: string, x = 0, y = 0, z = 0, turn: [number, number, number] = [0, 0, 0], size: [number, number, number] = [1, 1, 1]): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size)));
    g.deleteAttribute('uv');
    const c = new THREE.Color(colour), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    this.parts.push(g);
    geo.dispose();
    return this;
  }
  mesh(mat: THREE.Material = COLOURED): THREE.Mesh {
    const m = new THREE.Mesh(this.parts.length ? mergeGeometries(this.parts) : new THREE.BufferGeometry(), mat);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}
const ball = (r: number) => new THREE.SphereGeometry(r, 16, 12);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const tube = (a: number, b: number, h: number, n = 14) => new THREE.CylinderGeometry(a, b, h, n);
const pill = (r: number, l: number) => new THREE.CapsuleGeometry(r, l, 4, 12);

interface Look {
  skin: string; top: string; legs: string; shoes?: string;
  /** Round the middle, and how big altogether. */
  wide?: number; size?: number;
  head?: (l: Lump) => void;
  body?: (l: Lump) => void;
  /** In the right hand, out from the wrist. */
  hand?: (l: Lump) => void;
  pose?: 'wave' | 'look' | 'paint' | 'sit' | 'rope' | 'proud' | 'fix' | 'torch';
}
const hair = (l: Lump, c: string) => l.add(new THREE.SphereGeometry(0.235, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), c, 0, 0.27, 0.03, [0.25, 0, 0]);
const moustache = (l: Lump, c: string) => { for (const s of [-1, 1]) l.add(pill(0.03, 0.08), c, s * 0.055, 0.15, -0.225, [0, 0, s * 1.2]); };

const LOOKS: Record<NeighbourId, Look> = {
  dot: {
    skin: '#e0a880', top: '#d8402e', legs: '#3a4a78', wide: 1.12, pose: 'wave',
    head: (l) => { hair(l, '#c8ccd4'); l.add(ball(0.13), '#c8ccd4', 0, 0.52, 0.06); for (const s of [-1, 1]) l.add(new THREE.TorusGeometry(0.06, 0.012, 6, 16), '#2a2a34', s * 0.085, 0.24, -0.215); l.add(box(0.05, 0.012, 0.012), '#2a2a34', 0, 0.245, -0.225); },
    body: (l) => { l.add(box(0.36, 0.5, 0.03), '#f4f0e8', 0, 0.2, -0.232); l.add(box(0.16, 0.06, 0.02), '#ffd23f', -0.06, 0.34, -0.25); l.add(new THREE.TorusGeometry(0.235, 0.02, 6, 20), '#f4f0e8', 0, 0.12, 0, [Math.PI / 2, 0, 0]); },
  },
  coral: {
    skin: '#8a5a3c', top: '#26343e', legs: '#26343e', shoes: '#f2b233', pose: 'look',
    head: (l) => { hair(l, '#2a1a18'); l.add(pill(0.06, 0.3), '#2a1a18', 0.02, 0.12, 0.23, [0.3, 0, 0.1]); l.add(new THREE.TorusGeometry(0.1, 0.03, 8, 20), '#ff7a5a', 0, 0.44, -0.12, [0.9, 0, 0], [1.7, 1, 1]); l.add(ball(0.09), '#9fe8ff', 0, 0.44, -0.11, [0.9, 0, 0], [1.6, 1, 0.3]); },
    body: (l) => { for (const s of [-1, 1]) l.add(box(0.05, 0.56, 0.02), '#ff7a5a', s * 0.13, 0.2, -0.225); l.add(pill(0.11, 0.34), '#f2b233', 0, 0.24, 0.29); l.add(tube(0.03, 0.03, 0.08), '#9aa3ad', 0, 0.52, 0.29); l.add(new THREE.TorusGeometry(0.235, 0.025, 6, 20), '#1a2228', 0, 0.02, 0, [Math.PI / 2, 0, 0]); },
  },
  wick: {
    skin: '#d89878', top: '#f0c030', legs: '#2a3a4a', wide: 1.05, pose: 'look',
    head: (l) => { l.add(new THREE.SphereGeometry(0.25, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#f0c030', 0, 0.3, 0.02); l.add(tube(0.3, 0.38, 0.05, 20), '#e0b020', 0, 0.3, 0.07, [0.2, 0, 0]); l.add(ball(0.17), '#f0f0ea', 0, 0.06, -0.11, [0, 0, 0], [1.05, 1, 0.75]); moustache(l, '#f0f0ea'); },
    body: (l) => { l.add(tube(0.25, 0.33, 0.4), '#f0c030', 0, -0.06, 0); for (let i = 0; i < 4; i++) l.add(ball(0.022), '#8a5a20', 0, 0.36 - i * 0.14, -0.26 - i * 0.012); },
  },
  miles: {
    skin: '#5a3a2a', top: '#26345a', legs: '#20283c', pose: 'fix',
    head: (l) => { hair(l, '#d8d8dc'); l.add(tube(0.25, 0.22, 0.13, 20), '#26345a', 0, 0.44, 0.02); l.add(tube(0.2, 0.2, 0.02, 20), '#141a2a', 0, 0.38, -0.14, [0.15, 0, 0], [1, 1, 0.8]); l.add(ball(0.04), '#ffd23f', 0, 0.45, -0.22); moustache(l, '#d8d8dc'); },
    body: (l) => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) l.add(ball(0.022), '#ffd23f', s * 0.08, 0.34 - i * 0.13, -0.225); l.add(box(0.1, 0.3, 0.02), '#f4f0e8', 0, 0.42, -0.2); },
    hand: (l) => { l.add(box(0.05, 0.3, 0.03), '#aab4be', 0, -0.1, -0.06); l.add(box(0.12, 0.07, 0.03), '#aab4be', 0, -0.26, -0.06); },
  },
  reed: {
    skin: '#c89a70', top: '#4a6a4a', legs: '#5a4a34', pose: 'sit',
    head: (l) => { hair(l, '#5a3a20'); l.add(new THREE.SphereGeometry(0.29, 16, 12, 0, Math.PI, 0, Math.PI * 0.8), '#3a5a3e', 0, 0.23, 0.02); l.add(new THREE.ConeGeometry(0.1, 0.26, 10), '#3a5a3e', 0, 0.36, 0.28, [2, 0, 0]); },
    body: (l) => { l.add(tube(0.24, 0.36, 0.5), '#3a5a3e', 0, 0.16, 0.03); l.add(ball(0.045), '#ffcf6a', 0, 0.42, -0.21); },
    hand: (l) => { l.add(tube(0.018, 0.018, 0.9, 8), '#6a5038', 0, 0.05, -0.32, [1.35, 0, 0]); l.add(pill(0.05, 0.06), '#f8f4ea', 0, 0.16, -0.78, [1.35, 0, 0]); },
  },
  plum: {
    skin: '#eab898', top: '#8a4ab8', legs: '#5a6a88', wide: 1.08, pose: 'rope',
    head: (l) => { hair(l, '#d8622a'); for (const s of [-1, 1]) l.add(pill(0.055, 0.14), '#d8622a', s * 0.23, 0.06, 0.05, [0, 0, s * 0.35]); l.add(new THREE.SphereGeometry(0.26, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#ffd23f', 0, 0.33, 0.02); l.add(tube(0.3, 0.3, 0.025, 20), '#ffd23f', 0, 0.335, -0.02); l.add(box(0.06, 0.05, 0.4), '#f4c020', 0, 0.58, 0.02); },
    body: (l) => { l.add(box(0.34, 0.34, 0.03), '#4a5a78', 0, 0.12, -0.235); for (const s of [-1, 1]) l.add(box(0.05, 0.3, 0.02), '#4a5a78', s * 0.12, 0.4, -0.21); l.add(new THREE.TorusGeometry(0.27, 0.035, 8, 22), '#e8d8a0', 0, 0.02, 0, [Math.PI / 2, 0, 0]); l.add(new THREE.TorusGeometry(0.07, 0.025, 8, 14), '#e8d8a0', 0.1, 0.02, -0.29); },
  },
  mayor: {
    skin: '#e8b890', top: '#2a2a34', legs: '#4a4a56', wide: 1.25, size: 0.62, pose: 'proud',
    head: (l) => { l.add(tube(0.17, 0.18, 0.36, 20), '#1c1c24', 0, 0.62, 0.02); l.add(tube(0.3, 0.3, 0.03, 22), '#1c1c24', 0, 0.44, 0.02); l.add(tube(0.183, 0.183, 0.06, 20), '#d8402e', 0, 0.5, 0.02); moustache(l, '#8a5a2a'); for (const s of [-1, 1]) l.add(ball(0.08), '#8a5a2a', s * 0.2, 0.15, -0.03); },
    body: (l) => { l.add(new THREE.TorusGeometry(0.27, 0.035, 8, 26), '#ffd23f', 0, 0.34, -0.03, [Math.PI / 2 - 0.5, 0, 0]); l.add(tube(0.075, 0.075, 0.03, 18), '#ffd23f', 0, 0.2, -0.3, [Math.PI / 2, 0, 0]); l.add(tube(0.045, 0.045, 0.035, 18), '#d8402e', 0, 0.2, -0.305, [Math.PI / 2, 0, 0]); },
  },
  percy: {
    skin: '#f0c8a8', top: '#f4f0e8', legs: '#7a5a8a', pose: 'paint',
    head: (l) => { hair(l, '#1c1c24'); l.add(ball(0.25), '#c8405a', 0.05, 0.43, 0.02, [0, 0, -0.25], [1.15, 0.42, 1.1]); l.add(tube(0.015, 0.015, 0.06, 6), '#c8405a', 0.09, 0.56, 0.02); moustache(l, '#1c1c24'); },
    body: (l) => { [['#4a90ff', -0.1, 0.1], ['#ffd23f', 0.09, 0.24], ['#ff5a6a', 0.02, 0.0], ['#5cff9a', -0.12, 0.3]].forEach(([c, x, y]) => l.add(ball(0.045), c as string, x as number, y as number, -0.2, [0, 0, 0], [1, 1.3, 0.5])); l.add(tube(0.22, 0.32, 0.36), '#f4f0e8', 0, -0.04, 0); },
    hand: (l) => { l.add(tube(0.013, 0.013, 0.34, 6), '#c8904a', 0, -0.02, -0.16, [1.3, 0, 0]); l.add(ball(0.03), '#4a90ff', 0, 0.03, -0.34); },
  },
};
/** Anybody else: made up from a number. */
function somebody(i: number, pose: Look['pose']): Look {
  const at = <T,>(l: readonly T[], k: number) => l[(i * k + (i >> 1)) % l.length];
  const c = at(['#2a1a18', '#8a5a2a', '#d8b050', '#c8ccd4', '#a83a20', '#1c1c24'], 5), hat = i % 3;
  const top = at(['#3a8ab8', '#d87a3a', '#5aa060', '#b84a78', '#e0b040', '#6a5ab8', '#4a9a98'], 3);
  return {
    skin: at(['#e0a880', '#8a5a3c', '#f0c8a8', '#5a3a2a', '#c89a70'], 2), top, legs: at(['#3a4a78', '#4a4a56', '#5a4a34', '#2a3a4a'], 3), wide: 0.92 + ((i * 7) % 5) * 0.07, size: 0.86 + ((i * 11) % 6) * 0.04, pose,
    head: (l) => { hair(l, c); if (hat === 0) { l.add(new THREE.SphereGeometry(0.25, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), top, 0, 0.31, 0.02); l.add(ball(0.05), '#f4f0e8', 0, 0.57, 0.02); } else if (hat === 1) l.add(ball(0.12), c, 0, 0.5, 0.1); },
    body: (l) => { if (i % 2) l.add(new THREE.TorusGeometry(0.17, 0.05, 8, 18), at(['#ffd23f', '#f4f0e8', '#ff5a6a'], 1), 0, 0.5, 0, [Math.PI / 2, 0, 0]); },
    hand: pose === 'torch' ? (l) => { l.add(tube(0.03, 0.03, 0.2), '#2a2a34', 0, -0.12, 0); l.add(tube(0.035, 0.05, 0.06), '#e8b230', 0, -0.24, 0); } : undefined,
  };
}

export interface NeighbourRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  arms: [THREE.Group, THREE.Group];
  legs: [THREE.Group, THREE.Group];
  lids: THREE.Mesh;
  mouth: THREE.Mesh;
  pose: NonNullable<Look['pose']>;
  s: { seed: number; near: number; talk: number; greeted: number; blinkAt: number; turn: number };
}
const EYE = new THREE.MeshStandardMaterial({ color: '#16161e', roughness: 0.2 }), MOUTH = new THREE.MeshStandardMaterial({ color: '#5a2028', roughness: 0.6 });

/** One of them. `who`: a neighbour, or a number (anybody). */
export function neighbour(who: NeighbourId | number, pose?: Look['pose']): NeighbourRig {
  const k = typeof who === 'number' ? somebody(who, pose ?? 'proud') : LOOKS[who], wide = k.wide ?? 1, shoes = k.shoes ?? '#2a2026';
  const root = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group();
  root.scale.setScalar(k.size ?? 1);
  torso.position.y = 0.66;
  root.add(torso);
  const b = new Lump().add(pill(0.22, 0.26), k.top, 0, 0.22, 0, [0, 0, 0], [wide, 1, wide]).add(ball(0.225), k.legs, 0, -0.02, 0, [0, 0, 0], [wide, 0.72, wide]).add(tube(0.075, 0.09, 0.12), k.skin, 0, 0.55, 0);
  k.body?.(b);
  torso.add(b.mesh());
  head.position.y = 0.58;
  torso.add(head);
  const h = new Lump().add(ball(0.225), k.skin, 0, 0.21, 0, [0, 0, 0], [1, 1.06, 0.98]).add(ball(0.04), k.skin, 0, 0.19, -0.235);
  for (const s of [-1, 1]) h.add(ball(0.05), k.skin, s * 0.22, 0.2, 0.01);
  k.head?.(h);
  head.add(h.mesh());
  const lids = new THREE.Mesh(mergeGeometries([-1, 1].map((s) => ball(0.032).scale(1, 1.35, 0.6).translate(s * 0.085, 0, 0))), EYE);
  lids.position.set(0, 0.25, -0.207);
  const mouth = new THREE.Mesh(ball(0.045).scale(1.2, 0.35, 0.5), MOUTH);
  mouth.position.set(0, 0.095, -0.2);
  head.add(lids, mouth);
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group();
    a.position.set(s * 0.25 * wide, 0.43, 0);
    const l = new Lump().add(pill(0.068, 0.2), k.top, 0, -0.13, 0).add(pill(0.055, 0.14), k.skin, 0, -0.34, -0.03, [0.25, 0, 0]).add(ball(0.07), k.skin, 0, -0.45, -0.06);
    if (s > 0 && k.hand) {
      const it = new Lump();
      k.hand(it);
      const m = it.mesh();
      m.position.set(0, -0.46, -0.06);
      a.add(m);
    }
    a.add(l.mesh());
    torso.add(a);
    return a;
  }) as [THREE.Group, THREE.Group];
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group();
    g.position.set(s * 0.11 * wide, 0.62, 0);
    g.add(new Lump().add(pill(0.085, 0.34), k.legs, 0, -0.26, 0).add(ball(0.1), shoes, 0, -0.55, -0.04, [0, 0, 0], [0.95, 0.65, 1.5]).mesh());
    root.add(g);
    return g;
  }) as [THREE.Group, THREE.Group];
  const seed = typeof who === 'number' ? who * 1.7 : who.charCodeAt(0) * 0.7 + who.length;
  return { root, torso, head, arms, legs, lids, mouth, pose: k.pose ?? 'proud', s: { seed, near: 0, talk: 0, greeted: -1, blinkAt: 1 + (seed % 3), turn: 0 } };
}

const ease = (a: number, b: number, dt: number, rate = 6) => a + (b - a) * Math.min(1, dt * rate);

/** Each frame. `to`: where he is from here (its own way round), or null when he's nowhere near. */
export function animateNeighbour(n: NeighbourRig, clock: number, dt: number, o: { to: { x: number; z: number } | null; talking: boolean; party: boolean }): void {
  const s = n.s, t = clock + s.seed, d = o.to ? Math.hypot(o.to.x, o.to.z) : 99, near = d < 5.5;
  s.near = ease(s.near, near ? 1 : 0, dt, 4);
  s.talk = ease(s.talk, o.talking ? 1 : 0, dt, 8);
  if (near && s.greeted < 0) s.greeted = clock;
  if (d > 14) s.greeted = -1;
  const hello = s.greeted >= 0 ? Math.max(0, 1 - Math.abs((clock - s.greeted) / 0.9 - 1)) : 0;
  // Who they're looking at: head first, then the rest of them comes round a little
  const want = near && o.to ? Math.atan2(-o.to.x, -o.to.z) : Math.sin(t * 0.33) * 0.5;
  s.turn = ease(s.turn, Math.max(-1.9, Math.min(1.9, want)), dt, 4);
  const sit = n.pose === 'sit' && !o.party, dance = o.party && !near ? 1 : 0;
  n.head.rotation.y = Math.max(-1, Math.min(1, s.turn)) * (sit ? 1 : 0.75);
  n.torso.rotation.y = s.turn * (sit ? 0.15 : 0.5) * (near ? 1 : 0.3) + dance * Math.sin(t * 3.1) * 0.35;
  n.head.rotation.x = -0.04 + Math.sin(t * 1.1) * 0.03 + s.talk * Math.sin(clock * 9) * 0.05 + (n.pose === 'fix' ? 0.35 * (1 - s.near) : 0);
  n.head.rotation.z = Math.sin(t * 0.7) * 0.05 + dance * Math.sin(t * 6.2) * 0.12;
  const hop = dance * Math.abs(Math.sin(t * 6.2)) * 0.09;
  n.torso.position.y = (sit ? 0.42 : 0.66) + Math.sin(t * 1.7) * 0.008 + hop;
  n.torso.rotation.z = Math.sin(t * 0.8) * 0.02 + dance * Math.sin(t * 6.2) * 0.08;
  n.legs.forEach((l, i) => {
    const side = i ? 1 : -1;
    l.position.y = (sit ? 0.42 : 0.62) + hop * 0.6;
    l.rotation.x = sit ? 1.25 : dance * Math.max(0, Math.sin(t * 6.2) * side) * 0.5;
  });
  const [L, R] = n.arms, q = 1 - s.near;
  // At rest: what they were doing
  let lx = 0.08 + Math.sin(t * 1.3) * 0.05, rx = 0.08 - Math.sin(t * 1.3) * 0.05, lz = -0.12, rz = 0.12;
  if (n.pose === 'look') { rx = 0.08 + 2.05 * q; rz = 0.12 - 0.35 * q; }
  else if (n.pose === 'paint') { rx = 1.35 + Math.sin(t * 2.4) * 0.22 * q; rz = 0.1 + Math.sin(t * 1.7) * 0.2 * q; lx = 0.9; }
  else if (n.pose === 'fix') { rx = 1.1 + Math.sin(t * 5) * 0.25 * q; lx = 0.9; }
  else if (n.pose === 'sit') { rx = 0.95; lx = 0.7; }
  else if (n.pose === 'rope') { lx = 1.0 + Math.sin(t * 1.5) * 0.1; rx = 1.15 - Math.sin(t * 1.5) * 0.1; lz = 0.25; rz = -0.25; }
  else if (n.pose === 'proud') { lx = 0.55; rx = 0.55; lz = 0.3; rz = -0.3; }
  else if (n.pose === 'torch') rx = 1.45 + Math.sin(t * 0.9) * 0.06;
  if (dance) { lx = 2.6 + Math.sin(t * 6.2) * 0.35; rx = 2.6 - Math.sin(t * 6.2) * 0.35; lz = -0.4; rz = 0.4; }
  // Hello; and hands that go with what they're saying
  if (hello > 0 && n.pose !== 'torch') { lx = lx * (1 - hello) + 2.8 * hello; lz = -0.25 + Math.sin(clock * 13) * 0.35 * hello; }
  lx += s.talk * (0.5 + Math.sin(clock * 5) * 0.35);
  if (n.pose !== 'torch' && n.pose !== 'sit') rx += s.talk * (0.3 + Math.cos(clock * 4.3) * 0.3);
  const k = Math.min(1, dt * 9);
  L.rotation.x += (lx - L.rotation.x) * k;
  R.rotation.x += (rx - R.rotation.x) * k;
  L.rotation.z += (lz - L.rotation.z) * k;
  R.rotation.z += (rz - R.rotation.z) * k;
  // Blinks (DOT's said about that), and the mouth
  if (clock > s.blinkAt + 0.13) s.blinkAt = clock + 2 + ((t * 7) % 3);
  n.lids.scale.y = clock > s.blinkAt ? 0.1 : 1;
  n.mouth.scale.y = 1 + s.talk * (1.2 + Math.sin(clock * 21) * 1.6);
}
