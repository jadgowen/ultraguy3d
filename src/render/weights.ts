// NORMAL's weights (Mission 6), drawn: great iron cubes, riveted at the edges, a violet arrow on every face (the same on
// all six: whichever way it's turned, it's the same weight). Held up, one hangs in a cage of light, violet; about to be let
// go, the cage blinks gold and a square on the ground under it closes in. Coming down, streaks over it. Its plates: a
// panel sunk in a face, dark; pressed, gold, and so is the lamp on its gate.
import * as THREE from 'three';
import type { Vec3 } from '../game/collision';
import type { Block } from '../game/level';
import type { Sim } from '../game/sim';
import type { PlateState, Weight } from '../game/weights';
import { turnNow } from './turn';
import { beat } from './calm';

const VIOLET = '#b080ff', GOLD = '#ffd050';

/** One face of a weight: iron, worn at the edges, bolts, and an arrow pointing in from every side. */
function faceTexture(glow: boolean): THREE.CanvasTexture {
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = glow ? '#000' : '#3b3848';
  g.fillRect(0, 0, S, S);
  if (!glow) {
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.07})`; g.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 14, 1 + Math.random() * 2); }
    g.fillStyle = '#262430';
    g.fillRect(34, 34, S - 68, S - 68);
    g.strokeStyle = '#6d6880'; g.lineWidth = 5; g.strokeRect(34, 34, S - 68, S - 68);
    g.strokeStyle = '#17151f'; g.lineWidth = 6; g.strokeRect(3, 3, S - 6, S - 6);
    for (const [x, y] of [[18, 18], [S - 18, 18], [18, S - 18], [S - 18, S - 18], [S / 2, 18], [S / 2, S - 18], [18, S / 2], [S - 18, S / 2]]) {
      g.fillStyle = '#17151f'; g.beginPath(); g.arc(x + 1, y + 2, 8, 0, 7); g.fill();
      g.fillStyle = '#8a859c'; g.beginPath(); g.arc(x, y, 6.5, 0, 7); g.fill();
    }
  }
  // Four arrows, in to the middle: the same whichever way up it is
  g.fillStyle = glow ? '#fff' : '#4a3a78';
  for (let i = 0; i < 4; i++) {
    g.save();
    g.translate(S / 2, S / 2);
    g.rotate((i * Math.PI) / 2);
    g.beginPath(); g.moveTo(0, -20); g.lineTo(26, -56); g.lineTo(11, -56); g.lineTo(11, -78); g.lineTo(-11, -78); g.lineTo(-11, -56); g.lineTo(-26, -56); g.closePath(); g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A square on the ground, open in the middle, a metre a side. */
function frame(): THREE.BufferGeometry {
  const s = new THREE.Shape([new THREE.Vector2(-1, -1), new THREE.Vector2(1, -1), new THREE.Vector2(1, 1), new THREE.Vector2(-1, 1)]);
  s.holes.push(new THREE.Path([new THREE.Vector2(-0.86, -0.86), new THREE.Vector2(-0.86, 0.86), new THREE.Vector2(0.86, 0.86), new THREE.Vector2(0.86, -0.86)]));
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
}

interface Rig {
  body: THREE.Group;
  glow: THREE.MeshBasicMaterial;
  cage: THREE.Group;
  cageMat: THREE.MeshBasicMaterial;
  mark: THREE.Group;
  outer: THREE.Mesh;
  inner: THREE.Mesh;
  markMat: THREE.MeshBasicMaterial;
  fillMat: THREE.MeshBasicMaterial;
  trail: THREE.Mesh;
  trailMat: THREE.MeshBasicMaterial;
  thuds: number;
  squash: number;
}

export class WeightMeshes {
  private readonly rigs: Rig[] = [];
  private readonly plates: { panel: THREE.MeshStandardMaterial; rim: THREE.MeshBasicMaterial; g: THREE.Group; n: THREE.Vector3; k: number }[] = [];
  private readonly m = new THREE.Matrix4();

  constructor(root: THREE.Object3D, weights: readonly Weight[], plates: readonly PlateState[], pivotOf: (room: string) => THREE.Object3D | undefined) {
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } as const;
    const iron = new THREE.MeshStandardMaterial({ map: faceTexture(false), metalness: 0.45, roughness: 0.55 });
    const mask = faceTexture(true), cube = new THREE.BoxGeometry(2, 2, 2), ring = frame(), square = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    // The cage: a bracket round each corner
    const corner = new THREE.BoxGeometry(0.5, 0.07, 0.07);
    for (const w of weights) {
      const body = new THREE.Group(), glow = new THREE.MeshBasicMaterial({ color: VIOLET, map: mask, ...add, side: THREE.FrontSide });
      const block = new THREE.Mesh(cube, iron);
      block.castShadow = block.receiveShadow = true;
      const arrows = new THREE.Mesh(cube, glow);
      arrows.scale.setScalar(1.004);
      body.add(block, arrows);
      const cage = new THREE.Group(), cageMat = new THREE.MeshBasicMaterial({ color: VIOLET });
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let a = 0; a < 3; a++) {
        const b = new THREE.Mesh(corner, cageMat), e = 1.14;
        b.position.set(x * (e - (a === 0 ? 0.22 : 0)), y * (e - (a === 1 ? 0.22 : 0)), z * (e - (a === 2 ? 0.22 : 0)));
        if (a === 1) b.rotation.z = Math.PI / 2;
        if (a === 2) b.rotation.y = Math.PI / 2;
        cage.add(b);
      }
      body.add(cage);
      const mark = new THREE.Group(), markMat = new THREE.MeshBasicMaterial({ color: GOLD, ...add }), fillMat = new THREE.MeshBasicMaterial({ color: GOLD, ...add });
      const outer = new THREE.Mesh(ring, markMat), inner = new THREE.Mesh(ring, markMat);
      mark.add(outer, inner, new THREE.Mesh(square, fillMat));
      const trailMat = new THREE.MeshBasicMaterial({ color: VIOLET, ...add });
      const trail = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.35, 1, 4, 1, true).rotateY(Math.PI / 4).translate(0, 0.5, 0), trailMat);
      root.add(body, mark, trail);
      this.rigs.push({ body, glow, cage, cageMat, mark, outer, inner, markMat, fillMat, trail, trailMat, thuds: w.thuds, squash: 0 });
    }
    for (const p of plates) {
      const pivot = pivotOf(p.spec.room), b = p.spec.box, n = new THREE.Vector3(p.spec.normal.x, p.spec.normal.y, p.spec.normal.z);
      const g = new THREE.Group(), size = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z];
      const panel = new THREE.MeshStandardMaterial({ color: '#4a4660', metalness: 0.5, roughness: 0.4, emissive: VIOLET, emissiveIntensity: 0.25 }), rim = new THREE.MeshBasicMaterial({ color: VIOLET });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(...(size.map((s) => (s < 0.5 ? 0.24 : s - 0.5)) as [number, number, number])), panel);
      g.add(slab);
      const flat = size.map((s, i) => ({ s, i })).filter((q) => q.s > 0.5);
      for (const [a, z] of [[flat[0], flat[1]], [flat[1], flat[0]]]) for (const side of [-1, 1]) {
        const d = [0.16, 0.16, 0.16], at = [0, 0, 0];
        d[a.i] = a.s;
        at[z.i] = (side * z.s) / 2;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(d[0], d[1], d[2]), rim);
        bar.position.set(at[0], at[1], at[2]);
        g.add(bar);
      }
      g.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2).addScaledVector(n, -0.05);
      if (pivot) { g.position.sub(pivot.position); pivot.add(g); } else root.add(g);
      slab.userData.press = n.clone();
      this.plates.push({ panel, rim, g: slab as unknown as THREE.Group, n, k: 0 });
    }
  }

  sync(sim: Sim, time: number, dt: number, near: Vec3): void {
    const solids = sim.solids as readonly Block[];
    sim.weights.forEach((w, i) => {
      const r = this.rigs[i], far = Math.hypot(w.pos.x - near.x, w.pos.z - near.z) > 90 || w.state === 'gone';
      r.body.visible = !far;
      r.mark.visible = r.trail.visible = false;
      if (far) return;
      if (w.thuds > r.thuds) r.squash = 1;
      r.thuds = w.thuds;
      r.squash = Math.max(0, r.squash - dt * 5);
      const h = w.half, room = w.spec.room ? sim.rooms.find((k) => k.spec.id === w.spec.room) : undefined, turn = room && turnNow(room, sim.turnProgress(room), this.m);
      r.body.position.set(w.pos.x, w.pos.y - r.squash * 0.08 * h, w.pos.z);
      r.body.quaternion.identity();
      r.body.scale.set(h * (1 + r.squash * 0.05), h * (1 - r.squash * 0.08), h * (1 + r.squash * 0.05));
      if (turn) { r.body.position.applyMatrix4(turn); r.body.quaternion.setFromRotationMatrix(turn); }
      const held = w.state === 'held', warn = w.state === 'warn', falls = w.state === 'fall', blink = beat(time, 14) % 2 === 0;
      r.cage.visible = held || warn;
      if (warn) r.body.position.x += Math.sin(time * 70) * 0.05;
      r.cageMat.color.set(warn ? (blink ? '#ffffff' : GOLD) : VIOLET);
      r.glow.color.set(warn || falls ? GOLD : VIOLET);
      r.glow.opacity = warn || falls ? 1 : 0.55 + Math.sin(time * 2 + i) * 0.15;
      if (falls) {
        r.trail.visible = !turn;
        r.trail.position.set(w.pos.x, w.pos.y + h, w.pos.z);
        r.trail.scale.set(h, Math.min(9, w.speed * 0.35), h);
        r.trailMat.opacity = Math.min(0.28, w.speed * 0.014);
      }
      if ((held || warn || falls) && !turn) {
        // Where it's coming down: the first thing under it, glass too
        let y = -Infinity;
        for (const b of solids) if (b !== w.box && b.max.y < w.pos.y - h + 0.2 && b.max.y > y && w.pos.x + h > b.min.x && w.pos.x - h < b.max.x && w.pos.z + h > b.min.z && w.pos.z - h < b.max.z) y = b.max.y;
        if (y > w.pos.y - 45) {
          const warnFor = w.spec.clamp?.warn ?? 0.9, k = held ? 0 : warn ? Math.min(1, w.t / warnFor) : 1;
          r.mark.visible = true;
          r.mark.position.set(w.pos.x, y + 0.04, w.pos.z);
          r.outer.scale.setScalar(h);
          r.inner.visible = !held;
          r.inner.scale.setScalar(h * (2 - k));
          r.markMat.color.set(held ? VIOLET : blink ? '#ffffff' : GOLD);
          r.markMat.opacity = held ? 0.35 : 0.95;
          (r.mark.children[2] as THREE.Mesh).scale.setScalar(h);
          r.fillMat.color.set(held ? VIOLET : '#ff8a3a');
          r.fillMat.opacity = held ? 0.06 : 0.16 + k * 0.2;
        }
      }
    });
    sim.plates.forEach((p, i) => {
      const m = this.plates[i];
      m.k += ((p.down ? 1 : 0) - m.k) * Math.min(1, dt * 12);
      m.g.position.copy(m.n).multiplyScalar(0.1 - m.k * 0.2);
      m.rim.color.set(p.down ? GOLD : Math.sin(time * 3) > 0.3 ? '#d8c0ff' : VIOLET);
      m.panel.emissive.set(p.down ? GOLD : VIOLET);
      m.panel.emissiveIntensity = 0.25 + m.k * 0.9;
    });
  }
}
