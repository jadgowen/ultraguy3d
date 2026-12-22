// The bosses' ends, filmed (how long, and when: src/game/finale.ts). Each goes in its own way:
//   VERTEX winds itself up like the spring it is, and goes off. EDGE stands there, sword down; one white line; and then
//   he's in two. FACE's light goes in, and in, and out. RAY looks at everything at once and goes up as light. FOG goes on
//   the wind. NORMAL lands, and every face goes the way it faces. CLIP jumps in slices and drops out of the world. DEPTH
//   sheds its plates (its own doing: src/game/depth.ts). MESH is drawn out along one thread. SCALE is every size, then
//   none. VANTAGE turns out to be a line, then a dot. CULL's lens comes off from round you, and there's everything.
// The camera: in close as it takes the last hit; round it as it goes wrong; behind you, watching, as it breaks. Then back.
import * as THREE from 'three';
import type { Boss, BossKind } from '../game/boss';
import { firstHit } from '../game/camera';
import type { Box } from '../game/collision';
import { FINALE, HAND_BACK } from '../game/finale';
import { type Apart, Pieces, bake } from './takeApart';

type V = { x: number; y: number; z: number };
export interface Shot { pos: THREE.Vector3; look: THREE.Vector3 }

interface Style {
  /** How far off the camera stands from it, metres. */
  far: number;
  /** Too good a look at it to spoil with you in the way. */
  alone?: boolean;
  /** How it comes apart (none: it sees to that itself). */
  apart?: Apart;
  /** Cut in two first: when, and which way the cut runs. */
  cut?: { at: number; way: [number, number, number] };
  /** Before it breaks: what it does (its root, seconds in, 0..1 of the way there). */
  before?: (root: THREE.Object3D, t: number, k: number) => void;
  /** Its colours. */
  colours: string[];
}

const ease = (k: number) => { const q = Math.min(1, Math.max(0, k)); return q * q * (3 - 2 * q); };
const jolt = (root: THREE.Object3D, much: number) => root.position.add(new THREE.Vector3((Math.random() - 0.5) * much, (Math.random() - 0.5) * much, (Math.random() - 0.5) * much));

export const STYLE: Partial<Record<BossKind, Style>> = {
  vertex: {
    far: 6, colours: ['#7cff6a', '#ffffff', '#c8f040'],
    before: (r, t, k) => {
      // Down tighter each time, and up further
      const beat = Math.abs(Math.sin(t * (3 + k * 7)));
      r.scale.multiply(new THREE.Vector3(1 + (1 - beat) * 0.5 * k, 1 - (1 - beat) * 0.55 * k, 1 + (1 - beat) * 0.5 * k));
      r.position.y += beat * k * k * 2.4;
      r.rotation.y += t * t * 3 * k;
    },
    apart: { piece: 0.4, burst: 11, drag: 0.9, gravity: 11, spin: 9, life: 2.2, fade: 0.7, glow: 0.4 },
  },
  edge: {
    far: 4.4, colours: ['#ffffff', '#ff5ae0', '#ffd23f'],
    cut: { at: 1.9, way: [0.62, 0.78, 0] },
    apart: { piece: 0.2, drag: 0.8, burst: 2, wind: [2.6, 1.6, 0], swirl: 0.6, wave: [0.3, 1, 0, 0.35], ragged: 0.4, spin: 4, life: 1.1, fade: 0.7, glow: 0.5 },
  },
  face: {
    far: 9, colours: ['#5fe0ff', '#ffffff', '#30a8d8'],
    before: (r, _t, k) => jolt(r, 0.18 * k),
    apart: { piece: 0.7, suck: 0.7, burst: 20, drag: 1.4, gravity: 5, spin: 6, life: 1.6, fade: 0.8, glow: 1.4 },
  },
  ray: {
    far: 7, colours: ['#ffcf3a', '#fffbe8', '#ff9a30'],
    before: (r, t, k) => { r.rotation.y += Math.sin(t * 9) * 1.6 * k + t * t * 1.5; r.rotation.x += Math.sin(t * 13) * 0.7 * k; jolt(r, 0.12 * k); },
    apart: { piece: 0.32, burst: 1.6, drag: 0.7, gravity: -5, swirl: 1.4, wave: [0, -1, 0, 0.12], ragged: 0.5, spin: 3, life: 1.4, fade: 1, glow: -0.35 },
  },
  fog: { far: 12, colours: ['#dff2ea', '#ffe0a0', '#ffffff'] },
  normal: {
    far: 9, colours: ['#8ab8ff', '#ffffff', '#ff8a5a'],
    apart: { piece: 0.55, splay: 13, drag: 1.7, gravity: 2.2, ragged: 0.25, spin: 0.6, life: 1.8, fade: 0.8, glow: 0.3 },
  },
  clip: {
    far: 6, colours: ['#40ffd0', '#ff40c0', '#ffffff'],
    before: (r, t, k) => { if (Math.floor(t * 16) % 3 === 0) r.position.x += (Math.random() - 0.5) * 1.6 * k; r.position.y -= Math.max(0, k - 0.3) * (Math.floor(t * 9) % 2) * 1.1; },
    apart: { piece: 0.26, glitch: 0.55, gravity: 7, wave: [0, 1, 0, 0.28], ragged: 0.25, burst: 0.7, drag: 1, life: 2.4, fade: 0.6, glow: 0.8 },
  },
  depth: { far: 19, colours: ['#9adfff', '#ffffff', '#5a7a9a'] },
  mesh: {
    far: 11, alone: true, colours: ['#8ab0ff', '#ff9a40', '#ffffff'],
    apart: { piece: 0.7, thread: [0, 1, 0, 46], wave: [0, -1, 0, 0.1], ragged: 0.8, spin: 5, life: 2, fade: 1.2, glow: 5 },
  },
  scale: {
    far: 5, colours: ['#ff8a3a', '#ffd23f', '#8ac070', '#ffffff'],
    apart: { piece: 0.3, burst: 13, drag: 1, gravity: 9, spin: 9, life: 2, fade: 0.6, glow: 0.2 },
  },
  vantage: {
    far: 19, colours: ['#f4b8d8', '#ffffff', '#b8a0f0'],
    before: (r, _t, k) => { const q = ease((k - 0.25) / 0.75); r.scale.z *= Math.max(0.02, 1 - q); r.scale.x *= 1 + q * 0.25; },
    apart: { piece: 0.6, thread: [1, 0, 0, 26], ragged: 0.2, life: 1.7, fade: 0.25, glow: 1.2 },
  },
  cull: {
    far: 11, colours: ['#ffffff', '#ffd8a0', '#a8c8ff'],
    before: (r, _t, k) => jolt(r, 0.1 * k),
    apart: { piece: 2, burst: 11, drag: 0.35, gravity: 2.2, wave: [0, 1, 0, 0.03], ragged: 1.6, spin: 1.2, life: 4, fade: 1.8, glow: 0.4 },
  },
};

/** What's to be seen and heard, as it happens. */
export type FinaleCue = 'start' | 'crack' | 'cut' | 'fall' | 'break' | 'name';

export class Finale {
  private pieces: Pieces[] = [];
  private kind: BossKind | null = null;
  private last = -1;
  private side: 1 | -1 = 1;
  /** Which way it is from you, held as it was when it took the hit; and where it stood. */
  private readonly way = new THREE.Vector3(0, 0, -1);
  private readonly mid = new THREE.Vector3();
  private readonly cutWay = new THREE.Vector3(0, 1, 0);

  constructor(private readonly scene: THREE.Object3D) {}

  /** Broken: whatever it was is in pieces now, and not to be drawn. */
  get broken(): boolean { return this.pieces.length > 0; }

  /**
   * Once a frame, after the boss itself has been drawn into place. `t`: seconds into it (null: it's not dying).
   * `roots`: what it's drawn with (hidden, once it's in pieces).
   */
  update(b: Boss | null, t: number | null, dt: number, roots: readonly THREE.Object3D[], centre: V, you: V, floor: number, cue: (what: FinaleCue, at: V) => void): void {
    const style = b && STYLE[b.kind], time = b && FINALE[b.kind];
    if (this.pieces.length) { for (const p of this.pieces) p.update(dt); }
    if (!b || !style || !time || t === null) {
      if (this.kind && (!b || b.mode !== 'dead')) this.clear();
      if (this.broken) for (const r of roots) r.visible = false;
      return;
    }
    const now = (at: number) => this.last < at && t >= at;
    if (this.kind !== b.kind || t < this.last - 0.5) {
      this.clear();
      this.kind = b.kind;
      this.way.set(centre.x - you.x, 0, centre.z - you.z);
      if (this.way.lengthSq() < 0.5) this.way.set(0, 0, -1);
      this.way.normalize();
      cue('start', centre);
    }
    if (!this.broken) this.mid.set(centre.x, centre.y, centre.z);
    const at = { x: this.mid.x, y: this.mid.y, z: this.mid.z }, k = Math.min(1, t / time.breakAt);
    if (!this.broken) for (const r of roots) { r.visible = true; if (style.before) this.lean(r, () => style.before!(r, t, k)); }
    // Bits of it going, quicker and quicker, before it all does
    if (t < time.breakAt && Math.floor(t * (1.5 + k * 6)) !== Math.floor(this.last * (1.5 + k * 6))) cue('crack', at);
    if (style.cut && now(style.cut.at)) {
      this.cutWay.set(...style.cut.way).applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(this.way.x, this.way.z)).normalize();
      this.takeApart(style, roots, true);
      cue('cut', at);
    }
    if (style.cut && this.broken && t < time.breakAt) {
      // In two: the top half slides, a moment after
      const s = ease((t - style.cut.at - 0.45) / 1.1), down = new THREE.Vector3(0, -1, 0).projectOnPlane(this.cutWay).normalize();
      this.pieces[0].mesh.position.copy(this.mid).addScaledVector(down, s * 0.75);
      this.pieces[1].mesh.position.copy(this.mid);
    }
    if (now(time.breakAt)) {
      if (style.apart && !this.broken) this.takeApart(style, roots, false);
      if (style.apart) for (const p of this.pieces) p.go({ ...style.apart, floor: style.apart.floor ?? (b.kind === 'clip' || b.kind === 'cull' ? -1e4 : floor) });
      cue('break', at);
    }
    if (now(Math.min(time.breakAt + 0.9, time.time - 1.6))) cue('name', at);
    if (this.broken) for (const r of roots) r.visible = false;
    this.last = t;
  }

  /** Put a root out of true for this frame: from how it's drawn, not from how it was left last time. */
  private lean(r: THREE.Object3D, move: () => void): void {
    const w = this.was.get(r), at = { p: r.position, q: r.quaternion, s: r.scale };
    if (w) {
      if (at.p.equals(w.to.p)) at.p.copy(w.from.p);
      if (at.q.equals(w.to.q)) at.q.copy(w.from.q);
      if (at.s.equals(w.to.s)) at.s.copy(w.from.s);
    }
    const copy = () => ({ p: at.p.clone(), q: at.q.clone(), s: at.s.clone() }), from = copy();
    move();
    this.was.set(r, { from, to: copy() });
  }
  private readonly was = new Map<THREE.Object3D, Record<'from' | 'to', { p: THREE.Vector3; q: THREE.Quaternion; s: THREE.Vector3 }>>();

  private takeApart(style: Style, roots: readonly THREE.Object3D[], cut: boolean): void {
    const { geo, tris } = bake(roots, this.mid, style.apart!.piece);
    if (!tris) return void geo.dispose();
    this.pieces = cut
      ? ([1, -1] as const).map((side) => new Pieces(this.scene, side === 1 ? geo : geo.clone(), this.mid, style.apart!, { way: this.cutWay, side }))
      : [new Pieces(this.scene, geo, this.mid, style.apart!)];
  }

  /** Where the camera is, `t` seconds in; null once it's on its way back to you. */
  shot(b: Boss, t: number, you: V, eye: number, solids: readonly Box[]): Shot | null {
    const style = STYLE[b.kind], time = FINALE[b.kind];
    if (!style || !time || t > time.time - HAND_BACK || this.kind !== b.kind) return null;
    const { way, mid } = this, k = (a: number, z: number) => ease((t - a) / (z - a)), far = style.far;
    const round = (a: number, d: number, up: number): Shot => {
      const w = way.clone().multiplyScalar(-1).applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
      return this.clear2(mid.clone().addScaledVector(w, d).add(new THREE.Vector3(0, up, 0)), mid.clone(), b.kind === 'depth' ? [] : solids);
    };
    const first = Math.min(1.1, time.breakAt * 0.45);
    if (t < first) return round(0.45 - k(0, first) * 0.25, far * (0.62 - k(0, first) * 0.08), far * 0.05);
    const wide = time.breakAt - (style.cut ? 0.1 : 0.45);
    if (t < wide) return round(-0.95 + k(first, wide) * 0.6, far * (0.95 - k(first, wide) * 0.12), far * (0.1 + k(first, wide) * 0.14));
    // Behind you, off to one side: you, and it
    const gap = Math.hypot(mid.x - you.x, mid.z - you.z), e = k(wide, time.time), right = new THREE.Vector3(-way.z, 0, way.x);
    if (!style.alone && gap > 3.5 && gap < far * 1.7 + 4) {
      const from = new THREE.Vector3(you.x, you.y + eye + 0.35 + e * 0.5, you.z), pos = from.clone().addScaledVector(way, -3.8 - e * 1.2).addScaledVector(right, 1.5 * this.side);
      const s = this.clear2(pos, from, solids);
      if (s.pos.distanceTo(from) > 1.8) return { pos: s.pos, look: mid.clone().lerp(from, 0.36) };
    }
    return round(0.5 + e * 0.5, far * (1.25 + e * 0.35), far * (0.3 + e * 0.12));
  }

  /** Not through a wall: as far out from what it's looking at as it can get. */
  private clear2(pos: THREE.Vector3, look: THREE.Vector3, solids: readonly Box[]): Shot {
    const hit = solids.length ? firstHit(look, pos, solids) : null;
    return { pos: hit === null || hit < 0.15 ? pos : look.clone().lerp(pos, hit * 0.92), look };
  }

  clear(): void {
    for (const p of this.pieces) p.dispose();
    this.pieces = [];
    for (const [r, w] of this.was) { r.position.copy(w.from.p); r.quaternion.copy(w.from.q); r.scale.copy(w.from.s); }
    this.was.clear();
    this.kind = null;
    this.last = -1;
  }
}
