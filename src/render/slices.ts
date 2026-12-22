// EDGE's cuts, drawn (src/game/slices.ts): where one will land, a red line on the road that fills from the middle
// out as it comes; then a blade of light stood on it, white at the heart, there and gone. A runner (low or high)
// is painted down the whole of its run first, with chevrons the way it'll come. His grid on the square
// (src/game/edge.ts) is the same light: GridCuts.
import * as THREE from 'three';
import { type EdgeState, lineCuts } from '../game/edge';
import { SLICE, type SliceNow, type SliceSpec, sliceBand } from '../game/slices';
import { throb } from './calm';

const RED = '#ff3048';

/** Chevrons, for a runner's way (pointing +V). */
function chevrons(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#fff';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(4, 46);
  g.lineTo(32, 18);
  g.lineTo(60, 46);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

const light = (color: string, opacity: number, map: THREE.Texture | null = null) => new THREE.MeshBasicMaterial({ color, map, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });

/** A blade: a wide soft glow, and the bright edge inside it (1 across, `hi - lo` high from lo). */
function blade(lo: number, hi: number, glow: THREE.Material, core: THREE.Material, flat: boolean): THREE.Group {
  const o = new THREE.Group();
  const a = new THREE.Mesh(new THREE.BoxGeometry(1, hi - lo, 0.36), glow);
  a.position.y = (lo + hi) / 2;
  o.add(a);
  // (A runner's a blade held level: its bright edge runs along it; a wall's is on the ground and all up it)
  for (const y of flat ? [(lo + hi) / 2] : [lo + 0.5, hi]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 0.12), core);
    c.position.y = y;
    o.add(c);
  }
  if (!flat) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(1, hi - lo, 0.05), core);
    c.position.y = (lo + hi) / 2;
    o.add(c);
  }
  return o;
}

export class SliceMeshes {
  private readonly all: { spec: SliceSpec; line: THREE.Mesh; lane: THREE.Mesh | null; tex: THREE.Texture | null; cut: THREE.Group; warn: THREE.MeshBasicMaterial }[] = [];
  private readonly glow = light(RED, 0.4);
  private readonly core = light('#ffe4e6', 0.85);

  constructor(scene: THREE.Object3D, slices: readonly SliceSpec[]) {
    for (const spec of slices) {
      const { a, b } = spec, len = Math.hypot(b.x - a.x, b.z - a.z), yaw = Math.atan2(-(b.z - a.z), b.x - a.x);
      const warn = light(RED, 0);
      const line = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 0.22), warn);
      line.position.set((a.x + b.x) / 2, a.y + 0.2, (a.z + b.z) / 2);
      line.rotation.y = yaw;
      line.userData.len = len;
      let lane: THREE.Mesh | null = null, tex: THREE.Texture | null = null;
      if (spec.run) {
        const run = Math.hypot(spec.run.x, spec.run.z);
        tex = chevrons();
        tex.repeat.set(len / 3, run / 3);
        const m = light(spec.kind === 'low' ? RED : '#ff9a3a', 0, tex);
        lane = new THREE.Mesh(new THREE.PlaneGeometry(len, run).rotateX(-Math.PI / 2), m);
        lane.position.set(line.position.x + spec.run.x / 2, a.y + 0.19, line.position.z + spec.run.z / 2);
        lane.rotation.y = Math.atan2(-spec.run.x, -spec.run.z);
        scene.add(lane);
      }
      const [lo, hi] = sliceBand(spec.kind);
      const cut = blade(Math.max(0, lo), hi, this.glow, this.core, spec.kind !== 'wall');
      cut.position.copy(line.position).setY(a.y);
      cut.rotation.y = yaw;
      cut.scale.x = len;
      cut.visible = line.visible = false;
      scene.add(line, cut);
      this.all.push({ spec, line, lane, tex, cut, warn });
    }
  }

  sync(now: readonly SliceNow[], time: number): void {
    this.all.forEach((s, i) => {
      const n = now[i] ?? { state: 'off' };
      s.line.visible = n.state === 'warn' || (n.state === 'cut' && !!s.spec.run);
      s.cut.visible = n.state === 'cut';
      if (s.lane) {
        s.lane.visible = n.state !== 'off';
        (s.lane.material as THREE.MeshBasicMaterial).opacity = n.state === 'warn' ? 0.2 + 0.4 * n.k : n.state === 'cut' ? 0.35 * (1 - n.k) : 0;
        s.tex!.offset.y = -time * 2.5;
      }
      if (n.state === 'warn') {
        s.line.scale.x = (s.line.userData.len as number) * Math.min(1, n.k * 1.4);
        s.warn.opacity = 0.35 + 0.65 * (n.k > 0.65 ? Math.abs(throb(time, 38)) : n.k);
      }
      if (n.state === 'cut') {
        s.cut.position.x = s.line.position.x + n.dx;
        s.cut.position.z = s.line.position.z + n.dz;
      }
    });
    this.glow.opacity = 0.34 + 0.14 * throb(time, 50);
  }
}

/** The lines he measures the square with, and the blades they turn into. */
export class GridCuts {
  private readonly all: { line: THREE.Mesh; cut: THREE.Group }[] = [];
  private readonly warn = light(RED, 0.5);
  private readonly glow = light(RED, 0.4);
  private readonly core = light('#ffe4e6', 0.85);

  constructor(scene: THREE.Object3D) {
    for (let i = 0; i < 18; i++) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(1, 0.05, 0.2), this.warn);
      const cut = blade(0, SLICE.high, this.glow, this.core, false);
      line.visible = cut.visible = false;
      scene.add(line, cut);
      this.all.push({ line, cut });
    }
  }

  sync(e: EdgeState | null | undefined, time: number): void {
    let near = 0;
    this.all.forEach((m, i) => {
      const l = e?.lines[i];
      m.line.visible = !!l && l.t < l.warn;
      m.cut.visible = !!l && lineCuts(l);
      if (!e || !l) return;
      const span = e.max.x - e.min.x + 2;
      for (const o of [m.line, m.cut]) {
        o.position.set(l.axis === 'x' ? l.at : e.mid.x, e.floorY + (o === m.line ? 0.05 : 0), l.axis === 'z' ? l.at : e.mid.z);
        o.rotation.y = l.axis === 'x' ? Math.PI / 2 : 0;
      }
      const k = Math.min(1, l.t / l.warn);
      near = Math.max(near, k);
      m.line.scale.x = span * Math.min(1, k * 1.8);
      m.cut.scale.x = span;
    });
    this.warn.opacity = near > 0.7 ? 0.5 + 0.5 * Math.abs(throb(time, 38)) : 0.35 + near * 0.4;
    this.warn.color.set(near > 0.7 ? '#ffb0b8' : RED);
  }
}

