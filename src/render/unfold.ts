// The Prologue, drawn (src/game/unfold.ts): a street that's only a drawing, and then isn't.
//  - The page: the first street in big pixels, all in one plane. The far end of it lies down and becomes the road.
//  - The pop-up: each stretch of street comes up as you get to it. The road swings up from under its near edge, the
//    houses stand up off their backs, and what's in the road springs up out of it.
//  - The painted street: a flat, paint and paper on a frame, held up by two sticks. Down it goes, over your head.
//  - The shutters, with their plates and the lights that say how far up they've wound.
import * as THREE from 'three';
import type { Block, Level } from '../game/level';
import type { Vec3 } from '../game/collision';
import { UNFOLD, type UnfoldState, sectionAt, sectionOf } from '../game/unfold';
import { PAGE, SET } from '../levels/prologue';

const PX = 16; // pixels a metre, on the page
/** The page's rows of pixels down the screen, and how it sharpens as it folds (seconds in, rows; 0: as sharp as it goes). */
export const SHARPEN: [number, number][] = [[0, 216], [0.9, 300], [1.5, 420], [2.1, 600], [2.7, 0]];
/** Side on: how much street fits up the screen (m), how narrow a lens, and where it looks from. */
export const SIDE = { tall: 10.5, fov: 9, ahead: 3.2, up: 3.9 };

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, sharp = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = sharp ? THREE.NearestFilter : THREE.LinearFilter;
  t.anisotropy = 8;
  return t;
}
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/** The street as the first game had it: sky, far roofs, shop fronts, x0 to x1. */
function drawing(x0: number, x1: number, tall: number): THREE.CanvasTexture {
  const W = Math.round((x1 - x0) * PX), H = tall * PX;
  return canvas(W, H, (g) => {
    const r = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    // A sky in bands, a sun, clouds in steps
    ['#4a98ec', '#5aa6f0', '#70b6f2', '#8cc6f4', '#aad6f6', '#c8e4f4', '#e4ecdc', '#ffe6bc'].forEach((c, i) => r(c, 0, (i * H) / 14, W, H / 14 + 1));
    r('#ffe6bc', 0, (8 * H) / 14, W, H);
    for (let i = 0; i < W / 90; i++) { const x = i * 90 + hash(i) * 50, y = 14 + hash(i + 9) * 60; r('#ffffff', x, y, 34, 6); r('#ffffff', x + 7, y - 5, 18, 5); r('#dcecf6', x, y + 6, 34, 2); }
    for (let i = 0, x = 0; x < W; i++) { const w = 18 + hash(i + 40) * 30, h = 90 + hash(i + 70) * 62; r('#a8b8d8', x, H - h, w, h); for (let y = H - h + 6; y < H - 40; y += 9) for (let q = x + 4; q < x + w - 4; q += 7) if (hash(q * 3 + y) > 0.35) r('#c4d0e8', q, y, 3, 4); x += w; }
    // The shops, one after another
    const names = ["QUIK MART", 'DONUTS', 'BOOKS', 'ARCADE', 'LAUNDRY', 'FIZZ', 'TOYS', 'PIZZA', "RIVET'S 2 BLOCKS"];
    const walls = ['#a84838', '#c87840', '#6a7ab8', '#8a5aa8', '#48988a', '#b85a6a', '#d0a048', '#7a8a4a', '#a85a48'];
    let x = 0;
    for (let i = 0; x < W; i++) {
      const w = Math.min(W - x, (6.2 + (i % 3) * 0.9) * PX), h = (6.6 + hash(i + 3) * 2.4) * PX, top = H - h, wall = walls[i % walls.length], label = names[i % names.length];
      r(wall, x, top, w, h);
      for (let y = top; y < H; y += 4) for (let q = x + ((y / 4) % 2) * 4; q < x + w; q += 8) r('rgba(0,0,0,0.13)', q, y, 1, 4), r('rgba(0,0,0,0.13)', q, y, 8, 1);
      r('#f0e0c0', x, top, w, 5); r('rgba(0,0,0,0.3)', x, top + 5, w, 2);
      r('#1c1424', x, top, 1, h); r('#1c1424', x + w - 1, top, 1, h);
      for (let y = top + 14; y < H - 66; y += 26) for (let q = x + 9; q < x + w - 16; q += 23) { r('#f0e0c0', q - 1, y - 1, 13, 18); r('#28344e', q, y, 11, 15); r('#6a9ac8', q + 1, y + 1, 4, 7); r('#f0e0c0', q + 5, y, 1, 15); r('#f0e0c0', q - 2, y + 16, 15, 2); }
      // Its front: a stripy awning, a window, a door, its name
      const f = H - 40;
      r('#2a2030', x + 5, f, w - 10, 40); r('#ffe9a8', x + 7, f + 2, w - 34, 24); r('#fff6d8', x + 7, f + 2, w - 34, 4);
      for (let q = x + 10; q < x + w - 32; q += 8) r(walls[Math.floor(hash(q) * walls.length)], q, f + 14 + hash(q + 5) * 5, 5, 12);
      r('#5a3020', x + w - 22, f + 4, 14, 36); r('#ffe9a8', x + w - 19, f + 8, 8, 12);
      for (let q = 0; q < w - 4; q += 8) r(q % 16 ? '#ffffff' : i % 2 ? '#2a7ac8' : '#d83a3a', x + 2 + q, f - 8, Math.min(8, w - 4 - q), 9);
      r('#16101e', x + 6, f - 23, w - 12, 14);
      g.fillStyle = '#ffd23f'; g.font = `bold ${label.length > 10 ? 8 : 11}px "Press Start 2P", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, Math.round(x + w / 2), f - 15);
      x += w;
    }
    // Lampposts, and the kerb
    for (let q = 40; q < W; q += 112) { r('#24433a', q, H - 80, 3, 80); r('#24433a', q - 2, H - 5, 7, 5); r('#24433a', q, H - 80, 16, 2); r('#fff0c0', q + 11, H - 78, 7, 5); r('#d84a3a', q + 4, H - 66, 8, 20); }
    r('#d8d4cc', 0, H - 3, W, 3);
    g.globalCompositeOperation = 'source-over';
  }, true);
}
/** A box on the page: its face, w x h metres. */
function pageFace(kind: 'ground' | 'crate' | 'beam', w: number, h: number): THREE.CanvasTexture {
  const W = Math.max(1, Math.round(w * PX)), H = Math.max(1, Math.round(h * PX));
  return canvas(W, H, (g) => {
    const r = (c: string, x: number, y: number, a: number, b: number) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(a), Math.round(b)); };
    if (kind === 'ground') {
      r('#6a4a34', 0, 0, W, H); r('#5a6070', 0, 0, W, 9); r('#c8ccd4', 0, 0, W, 4); r('#ffffff', 0, 0, W, 1); r('#3a3e4a', 0, 9, W, 2);
      for (let x = 0; x < W; x += 16) r('#8a90a0', x, 1, 1, 3);
      for (let i = 0; i < W / 4; i++) r(['#7a5a40', '#54382a', '#8a7058'][i % 3], hash(i) * W, 13 + hash(i + 5) * (H - 13), 4, 3);
    } else if (kind === 'crate') {
      for (let y = 0; y < H; y += 16) for (let x = 0; x < W; x += 32) {
        r('#4a2c14', x, y, 32, 16); r('#c08a48', x + 1, y + 1, 30, 14); r('#8a5a2a', x + 3, y + 3, 26, 10);
        for (let k = 0; k < 10; k++) r('#c08a48', x + 3 + k * 2.6, y + 3 + k, 4, 2);
        r('#e0b070', x + 1, y + 1, 30, 1);
      }
    } else {
      for (let x = -H; x < W; x += 12) for (let y = 0; y < H; y++) r(Math.floor((x + y + H * 3) / 12) % 2 ? '#1c1c20' : '#f0b020', x + y, y, 12, 1);
      r('#fff0a0', 0, 0, W, 2); r('#805010', 0, H - 2, W, 2);
    }
  }, true);
}
/** The street that isn't: straight on, to a point. */
function painted(): THREE.CanvasTexture {
  const W = 1024, H = Math.round((1024 * SET.high) / (SET.half * 2)), hz = H * 0.63, cx = W / 2;
  return canvas(W, H, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, '#6aa8e8'); sky.addColorStop(0.75, '#ecd4b0'); sky.addColorStop(1, '#ffe0b4');
    g.fillStyle = sky; g.fillRect(0, 0, W, hz);
    g.fillStyle = '#ffffff';
    for (const [x, y, k] of [[380, 120, 1], [640, 210, 0.7], [500, 300, 0.4]]) for (const [a, b, q] of [[0, 0, 40], [38, -14, 50], [84, 0, 36]]) { g.beginPath(); g.ellipse(x + a * k, y + b * k, q * k, q * 0.45 * k, 0, 0, 7); g.fill(); }
    // A road to the point; pavements; houses either side, getting smaller
    const quad = (c: string, p: [number, number][]) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
    quad('#b4b0ac', [[0, H], [cx - 4, hz], [cx + 4, hz], [W, H]]);
    quad('#565864', [[W * 0.17, H], [cx - 2, hz], [cx + 2, hz], [W * 0.83, H]]);
    for (let i = 1; i < 12; i++) { const a = 1 / (0.62 + i * 0.5), b = 1 / (0.78 + i * 0.5), y = (k: number) => hz + (H - hz) * Math.min(1, k); quad('#e8dca0', [[cx - 13 * a, y(a)], [cx + 13 * a, y(a)], [cx + 13 * b, y(b)], [cx - 13 * b, y(b)]]); }
    const cols = ['#a85a48', '#b87850', '#8a6a78', '#a86848', '#6a8088', '#b0604c'];
    for (const s of [-1, 1]) for (let i = 9; i >= 0; i--) {
      const k0 = 1 / (1 + i * 0.42), k1 = 1 / (1 + (i + 1) * 0.42), X = (k: number) => cx + s * (W / 2) * k, T = (k: number) => hz - (hz + 40) * k, B = (k: number) => hz + (H - hz) * k * 0.98;
      quad(cols[(i + (s > 0 ? 2 : 0)) % 6], [[X(k0), T(k0)], [X(k1), T(k1)], [X(k1), B(k1)], [X(k0), B(k0)]]);
      quad(s < 0 ? 'rgba(20,10,40,0.28)' : 'rgba(255,220,160,0.12)', [[X(k0), T(k0)], [X(k1), T(k1)], [X(k1), B(k1)], [X(k0), B(k0)]]);
      for (let f = 0; f < 5; f++) for (let q = 0; q < 3; q++) {
        const u0 = k0 + (k1 - k0) * (0.14 + q * 0.3), u1 = k0 + (k1 - k0) * (0.3 + q * 0.3), Y = (k: number, t: number) => T(k) + (B(k) - T(k)) * t, a = 0.09 + f * 0.17;
        quad(f === 4 ? '#e8c888' : '#2c3448', [[X(u0), Y(u0, a)], [X(u1), Y(u1, a)], [X(u1), Y(u1, a + 0.1)], [X(u0), Y(u0, a + 0.1)]]);
      }
    }
    // Brush marks; and a drip or two, near the edges, if you look
    for (let i = 0; i < 900; i++) { g.fillStyle = hash(i) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'; g.fillRect(hash(i + 1) * W, hash(i + 2) * H, 30 + hash(i + 3) * 60, 3); }
    g.fillStyle = '#565864';
    for (const [x, y, h] of [[190, H - 60, 50], [820, H - 40, 34], [842, H - 46, 40]]) { g.fillRect(x, y, 5, h); g.beginPath(); g.arc(x + 2.5, y + h, 5, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(40,30,30,0.35)'; g.lineWidth = 2;
    for (const x of [W / 3, (W * 2) / 3]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  });
}

/** Up, a little too far, and back. */
const spring = (k: number) => (k >= 1 ? 1 : k <= 0 ? 0 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2);
interface Pivot { id: string; node: THREE.Group; kind: 'road' | 'west' | 'east' | 'pop'; late: number }

export class UnfoldMeshes {
  private readonly pivots: Pivot[] = [];
  private readonly page = new THREE.Group();
  private readonly leaf = new THREE.Group();
  private readonly leafMat: THREE.MeshBasicMaterial;
  private readonly set = new THREE.Group();
  private readonly paper: THREE.Mesh;
  private readonly brace = new THREE.Group();
  private readonly shutters: { rail: THREE.Group; roll: THREE.Mesh; plate: THREE.Mesh; mat: THREE.MeshStandardMaterial; lamps: THREE.MeshBasicMaterial[]; z: number }[] = [];

  constructor(root: THREE.Object3D, level: Level, private readonly u: UnfoldState, nodes: ReadonlyMap<string, THREE.Object3D>, props: readonly { obj: THREE.Object3D; pos: Vec3 }[]) {
    // --- The page ---
    const flat = (map: THREE.Texture) => new THREE.MeshBasicMaterial({ map, fog: false, toneMapped: false });
    const plane = (x0: number, x1: number, y0: number, y1: number, z: number, m: THREE.Material, into: THREE.Object3D) => { const k = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0), m); k.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); into.add(k); return k; };
    const art = drawing(PAGE.x0 - 14, 21, PAGE.high), all = 21 - PAGE.x0 + 14, turn = -SET.half;
    // (the one drawing, on two leaves: the wall that stays, and the end that lies down)
    const part = (a: number, b: number) => { const t = art.clone(); t.repeat.set((b - a) / all, 1); t.offset.set((a - PAGE.x0 + 14) / all, 0); t.needsUpdate = true; return t; };
    plane(PAGE.x0 - 14, turn, 0, PAGE.high, -PAGE.half + 0.01, flat(part(PAGE.x0 - 14, turn)), this.page);
    this.leafMat = flat(part(turn, 21));
    this.leafMat.transparent = true;
    this.leafMat.side = THREE.DoubleSide;
    this.leaf.position.set(0, 0, -PAGE.half + 0.01);
    plane(turn, 21, 0, PAGE.high, 0, this.leafMat, this.leaf);
    this.page.add(this.leaf);
    const side = new THREE.MeshBasicMaterial({ color: '#8a6a4c', fog: false, toneMapped: false }), top = new THREE.MeshStandardMaterial({ color: '#b8bcc4', roughness: 0.8 });
    const block = (kind: 'ground' | 'crate' | 'beam', x0: number, x1: number, y0: number, y1: number) => {
      const f = flat(pageFace(kind, x1 - x0, y1 - y0)), t = kind === 'ground' ? top : side;
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, PAGE.half * 2), [side, side, t, side, f, f]);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
      m.receiveShadow = kind === 'ground';
      this.page.add(m);
    };
    block('ground', PAGE.x0 - 14, PAGE.hole[0], -3, 0);
    block('ground', PAGE.hole[1], SET.half, -3, 0);
    for (const [a, b, h] of PAGE.crates) block('crate', a, b, 0, h);
    block('beam', PAGE.beam[0], PAGE.beam[1], 1, 3.4);
    // (past its end, only while it's a page)
    const past = new THREE.Mesh(new THREE.PlaneGeometry(14, 3), flat(pageFace('ground', 14, 3)));
    past.position.set(SET.half + 7, -1.5, PAGE.half);
    past.name = 'past';
    this.page.add(past);
    root.add(this.page);

    // --- The street: everything in it on a hinge of its own ---
    const found = new Map<string, THREE.Object3D[]>();
    const keep = (key: string, o: THREE.Object3D) => { const l = found.get(key); if (l) l.push(o); else found.set(key, [o]); };
    root.traverse((o) => {
      const b = o.userData.block as Block | undefined;
      if (!b) return;
      const id = b.group ? sectionOf(b.group) : null;
      if (id) keep(b.group!, o);
      else if (b.watched) { const s = sectionAt(u, (b.min.z + b.max.z) / 2); if (s) keep(`${s.id}:pop`, o); }
    });
    for (const [g, n] of nodes) if (sectionOf(g)) keep(g, n);
    for (const p of props) { const s = p.pos.x < -PAGE.half && p.pos.z > -PAGE.half ? null : sectionAt(u, p.pos.z); if (s) keep(`${s.id}:pop`, p.obj); }
    for (const s of u.spec.sections) for (const what of ['road', 'west', 'east', 'over', 'pop'] as const) {
      const list = found.get(`${s.id}:${what}`);
      if (!list) continue;
      const kind = what === 'over' ? 'pop' : what, node = new THREE.Group();
      let edge = 0;
      if (kind === 'west' || kind === 'east') {
        const boxes = level.blocks.filter((b) => b.group === `${s.id}:${what}`);
        edge = kind === 'west' ? Math.max(...boxes.map((b) => b.max.x)) : Math.min(...boxes.map((b) => b.min.x));
      }
      node.position.set(edge, 0, kind === 'road' ? s.z0 : 0);
      root.add(node);
      node.updateMatrixWorld();
      for (const o of list) node.attach(o);
      node.visible = false;
      this.pivots.push({ id: s.id, node, kind, late: kind === 'road' ? 0 : kind === 'pop' ? 0.3 : 0.1 });
    }

    // --- The painted street ---
    const wood = new THREE.MeshStandardMaterial({ color: '#c09a68', roughness: 0.9 }), dark = new THREE.MeshStandardMaterial({ color: '#8a6a44', roughness: 0.9 });
    const map = painted(), cloth = new THREE.MeshStandardMaterial({ map, roughness: 0.95, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.28 });
    const bit = (into: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material = wood) => { const k = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; into.add(k); return k; };
    const cut = (y0: number, y1: number) => { const g = new THREE.PlaneGeometry(SET.half * 2, y1 - y0), a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setY(i, (y0 + a.getY(i) * (y1 - y0)) / SET.high); const k = new THREE.Mesh(g, cloth); k.position.set(0, (y0 + y1) / 2, SET.thick + 0.02); k.receiveShadow = true; return k; };
    this.set.position.set(0, 0, SET.z - SET.thick);
    this.set.add(cut(SET.sill, SET.high), (this.paper = cut(0, SET.sill)));
    bit(this.set, SET.half * 2, SET.high - SET.sill, 0.12, 0, (SET.high + SET.sill) / 2, SET.thick - 0.07, new THREE.MeshStandardMaterial({ color: '#d8c8a4', roughness: 1 }));
    bit(this.paper, SET.half * 2, SET.sill, 0.05, 0, 0, -0.05, new THREE.MeshStandardMaterial({ color: '#c8b48c', roughness: 1 }));
    for (const x of [-6.85, -2.33, 2.33, 6.85]) bit(this.set, 0.26, SET.high, 0.34, x, SET.high / 2, 0.22);
    for (const y of [SET.sill, 7.2, 10.6, SET.high - 0.13]) bit(this.set, SET.half * 2, 0.26, 0.26, 0, y, 0.2);
    for (const [x, y, a] of [[-4.6, 5.5, 0.85], [4.6, 5.5, -0.85], [0, 8.9, 0.75], [-4.6, 12, -0.8], [4.6, 12, 0.8]]) bit(this.set, 0.16, 5.2, 0.12, x, y, 0.12, dark).rotation.z = a;
    root.add(this.set);
    for (const x of [-0.45, 0.45]) { const p = bit(this.brace, 0.24, 7.6, 0.24, x, 3.4, -27.4, dark); p.rotation.x = 0.26; }
    for (const y of [1.2, 2.5]) bit(this.brace, 1.3, 0.2, 0.2, 0, y, -28.1 + y * 0.26, wood);
    bit(this.brace, 1.5, 0.5, 0.9, 0, 0.25, -28.2, new THREE.MeshStandardMaterial({ color: '#d83a3a', roughness: 0.9 }));
    const tag = canvas(128, 64, (g) => { g.fillStyle = '#f4f0e4'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#d83a3a'; g.font = 'bold 20px monospace'; g.textAlign = 'center'; g.fillText('DO NOT', 64, 28); g.fillText('REMOVE', 64, 52); });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshStandardMaterial({ map: tag, side: THREE.DoubleSide }));
    sign.position.set(0, 1.85, -28.05);
    sign.rotation.y = Math.PI;
    this.brace.add(sign);
    root.add(this.brace);

    // --- The shutters ---
    const slats = canvas(16, 64, (g) => { for (let y = 0; y < 64; y += 16) { g.fillStyle = '#aab2bc'; g.fillRect(0, y, 16, 16); g.fillStyle = '#e4e8ee'; g.fillRect(0, y + 1, 16, 3); g.fillStyle = '#5c6570'; g.fillRect(0, y + 13, 16, 3); } });
    slats.wrapS = slats.wrapT = THREE.RepeatWrapping;
    slats.repeat.set(1, 4);
    const steel = new THREE.MeshStandardMaterial({ map: slats, roughness: 0.4, metalness: 0.3 }), frame = new THREE.MeshStandardMaterial({ color: '#2c3036', roughness: 0.5, metalness: 0.25 });
    const hazard = canvas(128, 128, (g) => { g.fillStyle = '#f0b020'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#1c1c20'; for (let x = -128; x < 128; x += 32) { g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 16, 128); g.lineTo(x + 144, 0); g.lineTo(x + 128, 0); g.fill(); } g.fillStyle = '#3a4048'; g.fillRect(14, 14, 100, 100); g.fillStyle = '#f0b020'; for (const x of [44, 76]) { g.beginPath(); g.ellipse(x, 58, 10, 22, 0, 0, 7); g.fill(); g.fillRect(x - 8, 84, 16, 10); } });
    for (const q of u.spec.shutters) {
      const b = level.blocks.find((k) => k.group === q.group)!, z = (b.min.z + b.max.z) / 2, h = b.max.y, rail = new THREE.Group();
      const roll = new THREE.Mesh(new THREE.BoxGeometry(SET.half * 2, h, 0.3).translate(0, -h / 2, 0), steel);
      roll.position.set(0, h, z);
      roll.castShadow = roll.receiveShadow = true;
      rail.add(roll);
      for (const x of [-6.8, 6.8]) bit(rail, 0.4, h, 0.7, x, h / 2, z, frame);
      bit(rail, SET.half * 2, 0.9, 1.1, 0, h + 0.3, z + 0.25, frame);
      const lamps = Array.from({ length: 12 }, (_, i) => { const m = new THREE.MeshBasicMaterial({ color: '#3a2020' }); bit(rail, 0.5, 0.26, 0.1, -5 + (i * 10) / 11, h + 0.3, z + 0.84, m); return m; });
      const mat = new THREE.MeshStandardMaterial({ map: hazard, emissive: '#ffb020', emissiveIntensity: 0.15, roughness: 0.6 });
      const p = q.plate, plate = bit(rail, p.max.x - p.min.x, 0.12, p.max.z - p.min.z, 0, 0.03, (p.min.z + p.max.z) / 2, mat);
      rail.visible = false;
      root.add(rail);
      this.shutters.push({ rail, roll, plate, mat, lamps, z });
    }
  }

  /** The page's drawn flat, no lights on it. How thick you are: 0 (a drawing) to 1. */
  get thick(): number { return this.u.mode === 'flat' ? 0.12 : this.u.mode === 'fold' ? 0.12 + 0.88 * spring((this.u.t - 0.55) / 0.8) : 1; }

  sync(u: UnfoldState, time: number, culled: ReadonlySet<string>): void {
    // The last leaf of the page lies down, and it's the road
    const k = u.mode === 'flat' ? 0 : u.mode === 'fold' ? Math.min(1, Math.max(0, (u.t - 1.0) / 1.0)) : 1;
    this.leaf.rotation.x = -(Math.PI / 2 - 0.02) * k * k;
    this.leaf.position.y = 0.06 * k;
    this.leafMat.opacity = u.mode === 'fold' ? 1 - Math.min(1, Math.max(0, (u.t - 2.0) / 0.7)) : u.mode === 'flat' ? 1 : 0;
    this.leaf.visible = this.leafMat.opacity > 0.01;
    this.page.getObjectByName('past')!.visible = k < 0.05;
    this.page.visible = !culled.has('a:road');
    for (const p of this.pivots) {
      const t = u.up.get(p.id);
      p.node.visible = t !== undefined && t > p.late;
      if (!p.node.visible) continue;
      const q = 1 - spring((t! - p.late) / UNFOLD.rise);
      if (p.kind === 'road') p.node.rotation.x = Math.min(0, -q * (Math.PI / 2));
      else if (p.kind === 'pop') p.node.scale.y = Math.max(0.001, 1 - q);
      else p.node.rotation.z = (p.kind === 'west' ? 1 : -1) * Math.max(-0.05, q) * (Math.PI / 2);
    }
    const b = u.up.get('b');
    this.set.visible = b !== undefined && b > 0.3 && !culled.has(u.spec.prop.down);
    this.brace.visible = this.set.visible && u.fall < 0 && !culled.has(u.spec.prop.brace);
    this.set.scale.y = b === undefined ? 1 : Math.max(0.001, spring((b - 0.3) / UNFOLD.rise));
    const f = u.fall < 0 ? 0 : Math.min(1, u.fall / UNFOLD.fall), e = f * f * f;
    this.paper.visible = f < 0.12;
    this.set.rotation.x = -(Math.PI / 2) * e;
    this.set.position.y = -(SET.thick + 0.01) * e;
    u.spec.shutters.forEach((_, i) => {
      const m = this.shutters[i], w = u.shutters[i], s = sectionAt(u, m.z), up = s ? u.up.get(s.id) : 0;
      m.rail.visible = up !== undefined && up > 0.8;
      m.roll.scale.y = Math.max(0.04, 1 - w.k);
      m.roll.position.x = w.on && w.k < 1 ? Math.sin(time * 70) * 0.015 : 0;
      m.plate.position.y = w.on ? -0.02 : 0.03;
      m.mat.emissiveIntensity = w.on ? 0.9 : 0.15 + 0.2 * Math.max(0, Math.sin(time * 4));
      m.lamps.forEach((l, n) => l.color.set(w.k >= 1 ? '#5aff8a' : n < w.k * m.lamps.length ? '#ffc030' : '#3a2020'));
    });
  }
}
