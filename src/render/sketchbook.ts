// THE SKETCHBOOK, drawn: SURVIVAL's ring (src/levels/sketchbook.ts). You're on a page of it, and small. Pencils are stuck
// in it, rubbers left lying on it, a stack of notes in the middle; everybody you've beaten's been drawn round the edge;
// and past that there's CULL, bent over it, drawing. What you can pick up hangs in the air. And the book on its easel, at home.
import * as THREE from 'three';
import { SURVIVAL, BOONS, type Boon, type BoonId } from '../game/survival';
import { ERASERS, PENCILS, RING } from '../levels/sketchbook';
import { cullOnLog } from './credits';

const PAPER = '#f3ead4', LINE = '#a9bcd8', GRAPHITE = '#4a4a56', RED = '#d8503a';
type G = CanvasRenderingContext2D;

function canvas(w: number, h: number, draw: (g: G) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** The same marks every time. */
function hand(seed: number): () => number { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }
/** A line by hand: gone over twice, not quite the same. */
function stroke(g: G, r: () => number, pts: [number, number][], wide = 3, close = false): void {
  for (let n = 0; n < 2; n++) {
    g.lineWidth = wide * (0.7 + r() * 0.5);
    g.beginPath();
    pts.forEach(([x, y], i) => { const a = x + (r() - 0.5) * wide * 1.6, b = y + (r() - 0.5) * wide * 1.6; if (i) g.lineTo(a, b); else g.moveTo(a, b); });
    if (close) g.closePath();
    g.stroke();
  }
}
const round = (x: number, y: number, r: number, n = 22, from = 0, to = Math.PI * 2): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = from + ((to - from) * i) / n; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });

/** Everybody, as CULL drew them: a few lines each. (About a middle, 100 or so across.) */
const FACES: ((g: G, r: () => number) => void)[] = [
  (g, r) => { stroke(g, r, [[0, -50], [44, 30], [-44, 30]], 4, true); stroke(g, r, [[0, -50], [0, 4], [44, 30]], 3); stroke(g, r, [[0, 4], [-44, 30]], 3); }, // VERTEX
  (g, r) => { stroke(g, r, [[-46, 40], [36, -48], [50, -30], [-30, 50]], 4, true); stroke(g, r, [[-50, 10], [-10, 50]], 5); }, // EDGE
  (g, r) => { stroke(g, r, round(0, 0, 48, 6), 4, true); stroke(g, r, round(0, 0, 24, 6), 3, true); stroke(g, r, round(0, 0, 6, 8), 6); }, // FACE
  (g, r) => { for (let i = 0; i < 4; i++) { const s = 48 - i * 13; stroke(g, r, [[-s, -s], [s, -s], [s, s], [-s, s]], 3.5, true); } }, // DEPTH
  (g, r) => { stroke(g, r, round(0, 0, 22), 4); for (let i = 0; i < 9; i++) { const a = i * 0.698; stroke(g, r, [[Math.cos(a) * 30, Math.sin(a) * 30], [Math.cos(a) * 52, Math.sin(a) * 52]], 3.5); } }, // RAY
  (g, r) => { for (let i = 0; i < 3; i++) stroke(g, r, Array.from({ length: 24 }, (_, k): [number, number] => [-52 + k * 4.5, -26 + i * 26 + Math.sin(k * 0.55 + i) * 12]), 5); }, // SPLINE
  (g, r) => { stroke(g, r, [...round(-24, 6, 24, 10, 2, 5), ...round(6, -10, 28, 12, 3.4, 6.2), ...round(32, 10, 20, 8, 4.6, 7.6)], 4, true); stroke(g, r, round(-8, 4, 5, 8), 5); stroke(g, r, round(18, 4, 5, 8), 5); }, // FOG
  (g, r) => { stroke(g, r, [[-46, 30], [46, 30]], 4); for (let i = 0; i < 4; i++) { const x = -34 + i * 23; stroke(g, r, [[x, 28], [x, -40]], 3); stroke(g, r, [[x - 8, -28], [x, -42], [x + 8, -28]], 3); } }, // NORMAL
  (g, r) => { stroke(g, r, [[-50, 46], [50, 46]], 4); stroke(g, r, [[-34, 46], [-34, 22], [-16, 22], [-16, 46]], 3.5); stroke(g, r, [[0, 46], [0, -48], [42, -48], [42, 46]], 4); }, // SCALE
  (g, r) => { stroke(g, r, [[-50, -40], [2, -40], [12, -14], [-6, 6], [8, 40], [-50, 40]], 4, true); stroke(g, r, [[24, -40], [50, -40], [50, 40], [28, 40], [14, 8], [32, -14]], 4, true); }, // CLIP
  (g, r) => { for (let i = 0; i < 3; i++) { const a = i * 2.094 - 1.57, b = a + 2.094; stroke(g, r, [[Math.cos(a) * 52, Math.sin(a) * 52], [Math.cos(b) * 52, Math.sin(b) * 52], [Math.cos(b) * 26, Math.sin(b) * 26 + 8]], 4); } stroke(g, r, round(0, 4, 18, 3, -1.57, 4.71), 3); }, // VANTAGE
  (g, r) => { for (let i = -2; i <= 2; i++) { stroke(g, r, [[-50, i * 20], [50, i * 20 + 8]], 2.5); stroke(g, r, [[i * 20, -50], [i * 20 + 8, 50]], 2.5); } }, // MESH
  (g, r) => { stroke(g, r, [[-18, -52], [18, -52], [18, 52], [-18, 52]], 3.5, true); stroke(g, r, [[-54, -18], [54, -18], [54, 18], [-54, 18]], 3.5, true); }, // SKYBOX
  (g, r) => { stroke(g, r, round(0, 0, 46), 5); stroke(g, r, round(0, 0, 20), 5); stroke(g, r, round(0, 0, 7, 8), 9); }, // CULL
];

/** The page you're stood on. */
function page(): THREE.CanvasTexture {
  const S = 2048, per = S / 60;
  return canvas(S, S, (g) => {
    const r = hand(41);
    g.fillStyle = PAPER;
    g.fillRect(0, 0, S, S);
    // Grain, and smudges
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,96,60,${0.015 + r() * 0.03})`; g.beginPath(); g.ellipse(r() * S, r() * S, 2 + r() * 26, 2 + r() * 9, r() * 3, 0, 7); g.fill(); }
    // Squared paper
    g.strokeStyle = LINE;
    for (let i = 0; i <= 60; i++) { g.globalAlpha = i % 5 ? 0.28 : 0.6; g.lineWidth = i % 5 ? 1.4 : 2.4; g.beginPath(); g.moveTo(i * per, 0); g.lineTo(i * per, S); g.moveTo(0, i * per); g.lineTo(S, i * per); g.stroke(); }
    g.globalAlpha = 1;
    // The ring, by hand: gone round and round
    g.translate(S / 2, S / 2);
    g.strokeStyle = GRAPHITE;
    for (let n = 0; n < 5; n++) { g.globalAlpha = 0.55; stroke(g, r, round(r() * 6 - 3, r() * 6 - 3, (RING.radius - 0.2 - n * 0.12) * per, 90), 4); }
    stroke(g, r, round(0, 0, 9 * per, 60), 3);
    // Everybody, round it, and a scribble of shading by each
    FACES.forEach((f, i) => {
      const a = (i / FACES.length) * Math.PI * 2 - Math.PI / 2;
      g.save();
      g.translate(Math.cos(a) * 21 * per, Math.sin(a) * 21 * per);
      g.rotate(a + Math.PI / 2);
      g.scale(1.25, 1.25);
      g.globalAlpha = 0.85;
      g.strokeStyle = GRAPHITE;
      f(g, r);
      g.globalAlpha = 0.3;
      stroke(g, r, Array.from({ length: 16 }, (_, k): [number, number] => [-50 + k * 7, k % 2 ? 62 : 80]), 3);
      g.restore();
    });
    // Arrows in from the edge; and what it's written, in red
    g.globalAlpha = 0.8;
    g.strokeStyle = RED;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; g.save(); g.rotate(a); stroke(g, r, [[16.5 * per, 0], [12 * per, 0]], 5); stroke(g, r, [[13 * per, -0.7 * per], [12 * per, 0], [13 * per, 0.7 * per]], 5); g.restore(); }
    g.fillStyle = RED;
    g.font = `bold ${Math.round(1.7 * per)}px "Comic Sans MS", "Chalkboard SE", cursive`;
    g.textAlign = 'center';
    g.save(); g.translate(0, 15.6 * per); g.rotate(-0.04); g.fillText('YOU ARE HERE', 0, 0); g.restore();
    g.save(); g.translate(0, -15 * per); g.rotate(0.03); g.fillText('AGAIN.', 0, 0); g.restore();
  });
}

/** The edge of the ring: scribble, stood up. */
function fence(): THREE.CanvasTexture {
  const t = canvas(1024, 128, (g) => {
    const r = hand(7);
    g.strokeStyle = GRAPHITE;
    g.globalAlpha = 0.85;
    for (let n = 0; n < 3; n++) stroke(g, r, Array.from({ length: 129 }, (_, k): [number, number] => [k * 8, k % 2 ? 122 : 40 + r() * 34 + n * 8]), 3);
    stroke(g, r, [[0, 124], [1024, 124]], 5);
  });
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = 8;
  return t;
}

/** What each boon's drawn as. (About a middle, 100 across.) */
const ICONS: Record<BoonId, (g: G, r: () => number) => void> = {
  ink: (g, r) => { stroke(g, r, [[0, -46], [28, 2], ...round(0, 14, 30, 14, -0.3, 3.44), [-28, 2]], 7, true); },
  paper: (g, r) => { for (const d of [0, 11, 22]) stroke(g, r, [[-38 + d, -40 + d], [14 + d, -40 + d], [14 + d, 24 + d], [-38 + d, 24 + d]], 6, true); },
  margin: (g, r) => { stroke(g, r, [[0, 38], [-40, -2], ...round(-20, -14, 21, 8, 2.8, 6.1), ...round(20, -14, 21, 8, 3.4, 6.6), [40, -2]], 7, true); },
  blotter: (g, r) => { stroke(g, r, [[-14, -42], [14, -42], [14, -14], [42, -14], [42, 14], [14, 14], [14, 42], [-14, 42], [-14, 14], [-42, 14], [-42, -14], [-14, -14]], 7, true); },
  charge: (g, r) => { stroke(g, r, [[12, -46], [-26, 8], [-2, 8], [-12, 46], [28, -10], [4, -10]], 7, true); },
  tape: (g, r) => { stroke(g, r, round(0, -4, 38), 7); stroke(g, r, round(0, -4, 17), 7); stroke(g, r, [[0, 34], [46, 34], [40, 42]], 7); },
  redraw: (g, r) => { stroke(g, r, round(0, 0, 36, 18, -0.9, 4.4), 7); stroke(g, r, [[2, -50], [22, -28], [-6, -20]], 7); },
  pencil: (g, r) => { stroke(g, r, round(0, 0, 40), 7); stroke(g, r, [[0, -24], [0, 2], [18, 14]], 7); },
  sharp: (g, r) => { stroke(g, r, [[-46, 0], [-14, -14], [40, -14], [40, 14], [-14, 14]], 7, true); stroke(g, r, [[-14, -14], [-14, 14]], 6); stroke(g, r, [[10, -34], [30, -44]], 6); stroke(g, r, [[10, 34], [30, 44]], 6); },
};
function card(id: BoonId): THREE.CanvasTexture {
  const b = BOONS[id];
  return canvas(512, 640, (g) => {
    const r = hand(id.length * 97 + id.charCodeAt(0));
    g.fillStyle = '#fffaf0';
    g.beginPath(); g.roundRect(12, 12, 488, 616, 26); g.fill();
    g.strokeStyle = b.colour; g.lineWidth = 16; g.stroke();
    g.save(); g.translate(256, 210); g.scale(2.9, 2.9);
    g.strokeStyle = '#26263a';
    ICONS[id](g, r);
    g.restore();
    g.textAlign = 'center';
    g.fillStyle = '#1c1c28';
    g.font = '900 50px system-ui, sans-serif';
    g.fillText(b.name, 256, 432, 450);
    g.font = '600 33px system-ui, sans-serif';
    g.fillStyle = '#4a4a58';
    const words = b.how.split(' '); let line = '', y = 488;
    for (const w of words) { if (g.measureText(`${line} ${w}`).width > 430) { g.fillText(line, 256, y); y += 42; line = w; } else line = line ? `${line} ${w}` : w; }
    g.fillText(line, 256, y);
  });
}

function pencil(colour: string): THREE.Group {
  const g = new THREE.Group(), { half, tall } = RING.pencil, R = half * 1.08, wood = new THREE.MeshStandardMaterial({ color: '#e2b98a', roughness: 0.9 });
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, y: number) => { const q = new THREE.Mesh(geo, m); q.position.y = y; q.castShadow = q.receiveShadow = true; g.add(q); };
  // Stuck in by its point: the lead's gone in, a bit of the wood shows
  add(new THREE.CylinderGeometry(R, R * 0.55, 0.9, 6), wood, 0.45);
  add(new THREE.CylinderGeometry(R, R, tall - 1.9, 6), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.45, flatShading: true }), 0.9 + (tall - 1.9) / 2);
  add(new THREE.CylinderGeometry(R * 1.03, R * 1.03, 0.42, 20), new THREE.MeshStandardMaterial({ color: '#c8ccd4', roughness: 0.3, metalness: 0.9 }), tall - 0.8);
  add(new THREE.CylinderGeometry(R * 0.92, R * 0.96, 0.6, 20), new THREE.MeshStandardMaterial({ color: '#f08a9a', roughness: 0.95 }), tall - 0.3);
  // (the hole it made)
  const hole = new THREE.Mesh(new THREE.CircleGeometry(R * 1.25, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#6a5f4c', transparent: true, opacity: 0.45, depthWrite: false }));
  hole.position.y = 0.03;
  g.add(hole);
  return g;
}

export class SketchbookMeshes {
  private readonly root = new THREE.Group();
  private readonly cull: THREE.Group;
  private readonly held = new Map<Boon, { g: THREE.Group; beam: THREE.MeshBasicMaterial }>();
  private readonly cards = new Map<BoonId, THREE.CanvasTexture>();
  private eye = new THREE.Vector3();

  constructor(scene: THREE.Object3D) {
    const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, ...o });
    const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.receiveShadow = true; this.root.add(q); return q; };
    // The page, the ones under it, and the table it's on
    const top = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), std('#ffffff', { map: page() }));
    top.receiveShadow = true;
    this.root.add(top);
    for (let i = 0; i < 6; i++) box(60, 0.3, 60, std(i % 2 ? '#e4d8bc' : '#f0e6cf'), Math.sin(i * 2.1) * 0.35, -0.2 - i * 0.32, Math.cos(i * 1.7) * 0.35);
    box(64, 0.7, 64, std('#2c3a5a', { roughness: 0.7 }), 0, -2.4, 0);
    box(420, 1, 420, std('#b98d5e'), 0, -3.4, 0);
    // The spiral it's bound by
    const wire = std('#9aa0ac', { metalness: 0.9, roughness: 0.3 });
    const loops = new THREE.InstancedMesh(new THREE.TorusGeometry(1.5, 0.16, 8, 22, Math.PI * 1.7), wire, 25), at = new THREE.Matrix4();
    for (let i = 0; i < 25; i++) loops.setMatrixAt(i, at.makeRotationY(Math.PI / 2 * 0).setPosition(-30, -0.4, -28.8 + i * 2.4));
    loops.castShadow = true;
    this.root.add(loops);
    // The edge: scribbled
    const scribble = new THREE.Mesh(new THREE.CylinderGeometry(RING.radius + 0.1, RING.radius + 0.1, 2.4, 80, 1, true), new THREE.MeshBasicMaterial({ map: fence(), transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    scribble.position.y = 1.2;
    this.root.add(scribble);
    // The notes in the middle: a stack of them, each a bit round from the last
    const { half, rise } = RING.step;
    for (let i = 0; i < 8; i++) {
      const h = i < 4 ? half : half - 1, m = box(h * 2, rise / 4 - 0.01, h * 2, std(['#ffe066', '#ffd84a', '#ffe88a', '#fff0a8'][i % 4]), 0, (i + 0.5) * (rise / 4), 0);
      m.rotation.y = i === 7 || i === 3 ? 0 : Math.sin(i * 2.7) * 0.035;
      m.castShadow = true;
    }
    PENCILS.forEach((a, i) => { const p = pencil(['#e04a3a', '#2f8f6a', '#3a6ad8', '#e8a020'][i]); p.position.set(Math.cos(a) * RING.pencil.out, 0, Math.sin(a) * RING.pencil.out); p.rotation.y = i; this.root.add(p); });
    ERASERS.forEach((a, i) => {
      const long = Math.abs(Math.cos(a)) > 0.5, w = long ? 1.8 : RING.eraser.half * 2, d = long ? RING.eraser.half * 2 : 1.8, x = Math.cos(a) * RING.eraser.out, z = Math.sin(a) * RING.eraser.out, h = RING.eraser.tall;
      box(w, h, d, std(i % 2 ? '#f29aa8' : '#f4f0ea', { roughness: 1 }), x, h / 2, z).castShadow = true;
      // (its card sleeve)
      box(long ? w + 0.06 : w * 0.55, h + 0.06, long ? d * 0.55 : d + 0.06, std(i % 2 ? '#3a5ab8' : '#38a07a', { roughness: 0.7 }), x, h / 2, z).castShadow = true;
    });
    // What's been left on the table: pencils bigger than houses, a sharpener, a mug
    for (const [x, z, turn, c] of [[62, -20, 0.5, '#e04a3a'], [66, 8, 0.2, '#3a6ad8'], [-62, 20, -0.7, '#2f8f6a']] as const) {
      const p = pencil(c);
      p.scale.setScalar(4.2); p.scale.y = 13;
      p.rotation.set(Math.PI / 2, 0, turn);
      p.position.set(x, 0.6, z);
      this.root.add(p);
    }
    const mug = new THREE.Mesh(new THREE.CylinderGeometry(10, 9, 22, 40, 1, true), std('#e8674a', { side: THREE.DoubleSide, roughness: 0.4 })), tea = new THREE.Mesh(new THREE.CircleGeometry(9.8, 40).rotateX(-Math.PI / 2), std('#8a5a34', { roughness: 0.2 })), ear = new THREE.Mesh(new THREE.TorusGeometry(6, 1.4, 12, 30), std('#e8674a', { roughness: 0.4 }));
    mug.position.set(-52, 8, -58); tea.position.set(-52, 16, -58); ear.position.set(-40.5, 8, -58);
    this.root.add(mug, tea, ear);
    // CULL, bent over it
    this.cull = cullOnLog((c, t, dt) => c.update(t, dt, false, this.eye));
    this.cull.children[0].visible = false; // (no log)
    this.cull.scale.setScalar(26);
    this.cull.position.set(6, -14, -64);
    this.cull.rotation.y = Math.PI;
    this.root.add(this.cull);
    scene.add(this.root);
  }

  /** What's in the air to pick; and CULL, watching you. */
  update(time: number, dt: number, offer: readonly Boon[], eye: THREE.Vector3): void {
    this.eye.copy(eye);
    (this.cull.userData.update as (t: number, dt: number) => void)(time, dt);
    for (const [b, h] of this.held) if (!offer.includes(b)) { this.root.remove(h.g); this.held.delete(b); }
    offer.forEach((b, i) => {
      let h = this.held.get(b);
      if (!h) {
        const g = new THREE.Group();
        let map = this.cards.get(b.id);
        if (!map) this.cards.set(b.id, (map = card(b.id)));
        const face = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.375), new THREE.MeshBasicMaterial({ map, color: '#b4b4b4', transparent: true, side: THREE.DoubleSide, fog: false }));
        const beam = new THREE.MeshBasicMaterial({ color: BOONS[b.id].colour, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, fog: false });
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(SURVIVAL.boon.reach * 0.8, SURVIVAL.boon.reach * 0.8, 9, 32, 1, true), beam), foot = new THREE.Mesh(new THREE.RingGeometry(SURVIVAL.boon.reach * 0.7, SURVIVAL.boon.reach * 0.8, 40).rotateX(-Math.PI / 2), beam);
        pole.position.y = 4.5; foot.position.y = 0.07;
        g.add(face, pole, foot);
        g.position.set(b.at.x, 0, b.at.z);
        h = { g, beam };
        this.held.set(b, h);
        this.root.add(g);
        g.userData.born = time;
      }
      const up = Math.min(1, (time - h.g.userData.born) / 0.5), face = h.g.children[0];
      face.position.y = 1.75 + Math.sin(time * 1.8 + i * 1.3) * 0.12;
      face.rotation.y = Math.atan2(eye.x - b.at.x, eye.z - b.at.z);
      face.scale.setScalar(up * (2 - up));
      h.beam.opacity = 0.2 + 0.06 * Math.sin(time * 4 + i);
    });
  }
}

/** The book, on its easel (home, by the sea): a page of it turned to whoever's next. */
export function easel(): THREE.Group {
  const g = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: '#a8794a', roughness: 0.85 });
  const leg = (x: number, z: number, rx: number, rz: number, long = 2.1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, long, 0.07), wood); m.position.set(x, long / 2 - 0.05, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); };
  leg(-0.42, 0, -0.14, -0.13); leg(0.42, 0, -0.14, 0.13); leg(0, -0.55, 0.26, 0, 1.95);
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 0.18), wood);
  shelf.position.set(0, 0.78, 0.14);
  const pages: THREE.CanvasTexture[] = FACES.map((f, i) => canvas(360, 300, (c) => {
    const r = hand(i * 131 + 17);
    c.fillStyle = PAPER; c.fillRect(0, 0, 360, 300);
    c.strokeStyle = LINE; c.globalAlpha = 0.5; c.lineWidth = 1.2;
    for (let k = 20; k < 360; k += 20) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 300); c.moveTo(0, k); c.lineTo(360, k); c.stroke(); }
    c.globalAlpha = 0.95; c.strokeStyle = GRAPHITE;
    c.translate(180, 140); c.scale(1.75, 1.75);
    f(c, r);
    c.strokeStyle = RED; stroke(c, r, [[-70, 72], [70, 70]], 2.5);
  }));
  const paper = new THREE.MeshStandardMaterial({ map: pages[13], roughness: 0.95 }), back = new THREE.MeshStandardMaterial({ color: '#2c3a5a', roughness: 0.7 });
  const book = new THREE.Group(), cover = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.08, 0.05), back), sheet = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1), paper);
  sheet.position.set(0, -0.01, 0.031);
  cover.castShadow = true;
  book.add(cover, sheet);
  const ring = new THREE.MeshStandardMaterial({ color: '#c0c4cc', metalness: 0.9, roughness: 0.3 });
  for (let i = 0; i < 12; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 6, 14), ring); t.position.set(-0.55 + i * 0.1, 0.54, 0.02); t.rotation.y = Math.PI / 2; book.add(t); }
  book.position.set(0, 1.36, 0.1);
  book.rotation.x = -0.14;
  g.add(shelf, book);
  // Turned over, every few seconds
  let shown = 13;
  g.userData.update = (t: number) => {
    const at = Math.floor(t / 4) % pages.length, k = (t % 4) / 4;
    if (at !== shown) { shown = at; paper.map = pages[at]; }
    sheet.scale.y = k < 0.06 ? Math.max(0.02, k / 0.06) : 1;
    sheet.position.y = -0.01 + (1 - sheet.scale.y) * 0.5;
  };
  return g;
}
