// Things to do at home (src/game/home.ts), drawn: Rivet's old radio, the bell for hide and seek, Pip wherever it's hiding
// (and darting off when it's found), and the beach ball.
import { paintBack } from './cardFace';
import * as THREE from 'three';
import { BALL, type BallState, type SeekState } from '../game/home';
import { Lump } from './neighbours';
import { type PipRig, animatePip, pip } from './characters';

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const tube = (a: number, b: number, h: number, n = 14) => new THREE.CylinderGeometry(a, b, h, n);

/** The radio, on a crate against a wall (-X's behind it): a dial that glows, and its cloth jumping to the music. */
export function radioSet(): THREE.Group {
  const root = new THREE.Group();
  const l = new Lump().add(box(0.5, 0.95, 0.8), '#8a6240', 0, 0.475, 0).add(box(0.54, 0.05, 0.84), '#6a4830', 0, 0.93, 0);
  l.add(box(0.26, 0.42, 0.66), '#a8502a', 0.02, 1.17, 0).add(box(0.02, 0.36, 0.6), '#e8d8b0', 0.155, 1.17, 0).add(tube(0.008, 0.008, 0.8, 6), '#c8ccd2', -0.05, 1.7, 0.24, [0.25, 0, 0]);
  for (const z of [-0.2, 0.2]) l.add(tube(0.035, 0.035, 0.05), '#3a2418', 0.18, 1.05, z + 0.03, [0, 0, Math.PI / 2]);
  root.add(l.mesh());
  const cloth = new THREE.Mesh(tube(0.11, 0.11, 0.03, 24).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5a3a28', roughness: 1 }));
  cloth.position.set(0.165, 1.21, -0.13);
  const dial = new THREE.Mesh(box(0.02, 0.1, 0.24), new THREE.MeshStandardMaterial({ color: '#ffd890', emissive: '#ffb040', emissiveIntensity: 1.3 }));
  dial.position.set(0.165, 1.26, 0.14);
  const needle = new THREE.Mesh(box(0.024, 0.09, 0.01), new THREE.MeshStandardMaterial({ color: '#d8201a' }));
  needle.position.set(0.17, 1.26, 0.14);
  root.add(cloth, dial, needle);
  root.userData.update = (t: number) => {
    const beat = Math.abs(Math.sin(t * 6.6)) ** 3;
    cloth.scale.set(1 + beat * 0.8, 1 + beat * 0.06, 1 + beat * 0.06);
    const to = 0.05 + ((root.userData.station as number | undefined) ?? 0) * 0.013;
    needle.position.z += (to - needle.position.z) * 0.12;
  };
  return root;
}

/** The bell: a post, a brass bell on an arm, a sign with Pip on it. */
export function bell(): THREE.Group {
  const root = new THREE.Group(), l = new Lump();
  l.add(tube(0.07, 0.09, 2.1), '#8a6240', 0, 1.05, 0).add(box(0.62, 0.08, 0.08), '#8a6240', 0.24, 2.0, 0).add(box(0.72, 0.42, 0.05), '#c8a070', 0, 1.15, 0.1);
  l.add(new THREE.CircleGeometry(0.13, 22), '#4ab8a8', -0.18, 1.16, 0.128);
  for (const s of [-1, 1]) l.add(new THREE.CircleGeometry(0.026, 12), '#f4fffc', -0.18 + s * 0.045, 1.18, 0.131);
  l.add(new THREE.CircleGeometry(0.085, 20), '#3a2a20', 0.17, 1.16, 0.128).add(new THREE.CircleGeometry(0.055, 20), '#cfeaff', 0.17, 1.16, 0.131).add(box(0.03, 0.15, 0.01), '#3a2a20', 0.24, 1.05, 0.13, [0, 0, 0.7]);
  root.add(l.mesh());
  const swing = new THREE.Group();
  swing.position.set(0.44, 1.96, 0);
  const brass = new THREE.MeshStandardMaterial({ color: '#e0b04a', metalness: 0.85, roughness: 0.22, side: THREE.DoubleSide });
  const cup = new THREE.Mesh(new THREE.LatheGeometry([[0.02, 0], [0.08, -0.03], [0.11, -0.14], [0.13, -0.24], [0.18, -0.29]].map(([x, y]) => new THREE.Vector2(x, y)), 22), brass);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), brass);
  tongue.position.y = -0.29;
  swing.add(cup, tongue);
  root.add(swing);
  root.userData.update = (t: number, dt: number) => {
    const k = Math.max(0, ((root.userData.ring as number | undefined) ?? 0) - dt);
    root.userData.ring = k;
    swing.rotation.z = Math.sin(t * 13) * 0.75 * Math.min(1, k);
  };
  return root;
}

/** FLIPSIDE's table (src/play/cards.ts): Dot's old card table, a game left out on it, two crates to sit on, and a sign. */
export function cardStall(): THREE.Group {
  const root = new THREE.Group(), l = new Lump(), at = 0.86;
  l.add(tube(0.86, 0.86, 0.07), '#8a5a38', 0, at, 0).add(tube(0.8, 0.8, 0.02), '#24306e', 0, at + 0.045, 0).add(tube(0.08, 0.12, at), '#6a4028', 0, at / 2, 0).add(tube(0.4, 0.46, 0.06), '#6a4028', 0, 0.03, 0);
  for (const [x, z, n] of [[-0.24, -0.29, 0], [0, -0.29, 1], [-0.24, 0, 1], [0, 0, 0], [0.24, 0, 0], [0, 0.29, 1], [0.24, 0.29, 0]]) l.add(box(0.21, 0.012, 0.26), '#f4ecd8', x, at + 0.06, z).add(box(0.18, 0.014, 0.23), n ? '#e85a5a' : '#4a9aff', x, at + 0.062, z);
  for (const [s, c] of [[-1, '#e85a5a'], [1, '#4a9aff']] as const) {
    for (let i = 0; i < 3; i++) l.add(box(0.21, 0.012, 0.26), c, s * 0.58, at + 0.06 + i * 0.013, -0.12 + i * 0.1, [0, s * (i - 1) * 0.2, 0]);
    l.add(box(0.5, 0.46, 0.5), '#c89a68', 0, 0.23, s * 1.2, [0, 0.3 * s, 0]).add(box(0.44, 0.06, 0.44), c, 0, 0.49, s * 1.2, [0, 0.3 * s, 0]);
  }
  // The sign: a card as tall as you are, on a post
  l.add(tube(0.05, 0.06, 2.6), '#8a6240', -1.25, 1.3, 0);
  root.add(l.mesh());
  const face = document.createElement('canvas');
  face.width = 300;
  face.height = 360;
  const tex = new THREE.CanvasTexture(face);
  tex.colorSpace = THREE.SRGBColorSpace;
  paintBack(face.getContext('2d')!);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.08, 0.04), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }));
  sign.position.set(-1.25, 2.35, 0);
  root.add(sign);
  // THE TUESDAY CUP, once it's yours (src/game/cup.ts)
  const c = new Lump(), gold = '#ffc83a';
  c.add(tube(0.1, 0.12, 0.05), '#3a2418', 0, 0.025, 0).add(tube(0.02, 0.05, 0.12), gold, 0, 0.11, 0).add(tube(0.12, 0.05, 0.18), gold, 0, 0.26, 0).add(tube(0.13, 0.13, 0.02), '#ffe08a', 0, 0.355, 0);
  for (const s of [-1, 1]) c.add(new THREE.TorusGeometry(0.055, 0.013, 8, 16), gold, s * 0.12, 0.27, 0);
  const cup = c.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.6 }));
  cup.position.set(0.56, at + 0.04, 0.42);
  cup.visible = false;
  root.add(cup);
  root.userData.cup = cup;
  root.userData.update = (t: number) => { sign.rotation.y = Math.sin(t * 0.8) * 0.9; };
  return root;
}

export class HomeToys {
  private readonly ball = new THREE.Group();
  private readonly turn = new THREE.Vector3(1, 0, 0);
  private spun = 0;
  private readonly hider: PipRig = pip();
  /** Darting from where it was found to where it's hiding next (0..1). */
  private dart = 1;
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private clock = 0;

  constructor(root: THREE.Object3D) {
    const cols = ['#e83a3a', '#f8f4ea', '#2a90d8', '#f8f4ea', '#ffd23f', '#f8f4ea'], l = new Lump();
    cols.forEach((c, i) => l.add(new THREE.SphereGeometry(BALL.radius, 8, 20, (i / 6) * Math.PI * 2, Math.PI / 3), c));
    for (const s of [-1, 1]) l.add(tube(0.09, 0.09, 0.02, 16), '#f8f4ea', 0, s * BALL.radius, 0);
    const m = l.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28 }));
    m.rotation.z = 0.7;
    this.ball.add(m);
    this.ball.visible = false;
    this.hider.root.visible = false;
    root.add(this.ball, this.hider.root);
  }

  /** Found: off it goes (`home`: that was the last; it goes back to its dock). */
  found(at: { x: number; y: number; z: number }): void {
    this.from.copy(at as THREE.Vector3);
    this.dart = 0;
  }

  update(dt: number, ball: BallState | null, seek: SeekState | null, eye: THREE.Vector3): void {
    this.clock += dt;
    this.ball.visible = !!ball;
    if (ball) {
      this.ball.position.set(ball.pos.x, ball.pos.y, ball.pos.z);
      const f = Math.hypot(ball.vel.x, ball.vel.z);
      if (f > 0.05) this.turn.set(ball.vel.z / f, 0, -ball.vel.x / f);
      this.ball.rotateOnWorldAxis(this.turn, ball.spin - this.spun);
      this.spun = ball.spin;
    }
    const h = this.hider;
    this.dart = Math.min(1, this.dart + dt / 0.55);
    h.root.visible = !!seek?.running && seek.t >= 0;
    if (!seek || !h.root.visible) return;
    const s = seek.spots[seek.at], k = this.dart;
    this.to.set(s.x, s.y, s.z);
    // (Up and over, quick, with a spin on it; it's worth watching which way it went)
    h.root.position.copy(this.to).lerp(this.from, seek.found ? (1 - k) ** 2 : 0);
    h.root.position.y += (seek.found ? Math.sin(k * Math.PI) * 5 : 0) - 0.05;
    h.body.position.y = Math.sin(this.clock * 3) * 0.04;
    h.root.rotation.y = Math.atan2(h.root.position.x - eye.x, h.root.position.z - eye.z) + (1 - k) * 9;
    h.root.scale.setScalar(1.15);
    animatePip(h, this.clock, dt, { talking: k < 1 || seek.chirp > 2.8 });
  }
}
