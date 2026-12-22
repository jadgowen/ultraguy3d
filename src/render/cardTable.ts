// FLIPSIDE's arena (src/game/flipside.ts): a round deck out over the clouds, a table in the middle of it, whoever you're
// playing stood behind it, whoever else is home round the rail; and going slowly round the lot of it, the big cards. Ten lamps
// on the table are the score: blue for you, red for them. Its own scene, drawn instead of the game's while you're at it, as
// the title's is. It only shows what it's told to: src/play/cards.ts runs the game.
import * as THREE from 'three';
import { CARDS, type CardId, ELEMENT_LOOK, type Element } from '../game/cards';
import { type Side, type Table, type Turned, lift } from '../game/flipside';
import { type NeighbourId } from '../game/home';
import type { PlayerId } from '../game/players';
import { FACE_H, FACE_W, mark, paintBack, paintBase, paintFace, portraitsReady } from './cardFace';
import { animatePip, animateRivet, pip, rivet } from './characters';
import { LittleCull } from './credits';
import { animateNeighbour, neighbour } from './neighbours';
import { shownBox } from './portraits';
import { disposeTree } from './world';

/** A card, the squares they go on, and how thick one is. */
const W = 1, H = 1.2, GAP_X = 1.1, GAP_Z = 1.3, THICK = 0.035;
const HAND_X = 2.95, HAND_STEP = 0.76;
/** How far the table's tipped up towards you. */
const TIP = 0.2;
const TIMES = { deal: 0.42, fly: 0.5, turn: 0.46, wave: 0.42 };
/** The sky, the light and the lamps for each of them. */
const MOOD: Record<PlayerId, [top: string, low: string, light: string]> = {
  dot: ['#3a7ae0', '#ffe0b0', '#ff8a7a'], pip: ['#1a6a88', '#a0ffe8', '#9af0e0'], coral: ['#0a5a9a', '#8af0e8', '#ff9a7a'], wick: ['#101a48', '#f0a860', '#ffe08a'],
  miles: ['#2a3a88', '#ffc8a0', '#8aa8ff'], reed: ['#2a5a50', '#d8f0c0', '#9ad08a'], plum: ['#4a2a88', '#ffb0d8', '#c89aff'], mayor: ['#5a2a30', '#ffd080', '#ffd060'],
  percy: ['#8a4aa0', '#ffd0c0', '#ff8aa8'], rivet: ['#3a2a50', '#ff9a60', '#ff6a5a'], cull: ['#05060c', '#5a6a9a', '#dfe6ff'],
};

const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};
const smooth = (k: number) => { const q = Math.max(0, Math.min(1, k)); return q * q * (3 - 2 * q); };
const SHEET = new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2);

interface Spot { x: number; y: number; z: number; /** Face up (0) or down (1); tipped, turned. */ down: number; lean: number; size: number }
interface Piece {
  id: CardId;
  owner: Side;
  root: THREE.Group;
  base: THREE.MeshBasicMaterial;
  face: THREE.MeshBasicMaterial;
  badge: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  at: Spot;
  to: Spot;
  /** Going somewhere: from, how long it takes, how long till it sets off, how high it goes over. */
  go: { from: Spot; t: number; time: number; wait: number; arc: number; land?: () => void } | null;
  flip: { t: number; wait: number; axis: 'x' | 'z'; owner: Side; start?: () => void } | null;
}
type Guest = { root: THREE.Object3D; tick: (t: number, dt: number, party: boolean, talking: boolean) => void };

export class CardTable {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
  private readonly table = new THREE.Group();
  private readonly pieces: Piece[] = [];
  private hands: [Piece[], Piece[]] = [[], []];
  private cells: (Piece | null)[] = Array(9).fill(null);
  private squares: (Element | null)[] = Array(9).fill(null);
  private open = true;
  private readonly bases = [0, 1].map((s) => canvas(FACE_W, FACE_H, (g) => paintBase(g, s as 0 | 1)));
  private readonly back = canvas(FACE_W, FACE_H, paintBack);
  private readonly faces = new Map<CardId, THREE.CanvasTexture>();
  private readonly signs = new Map<string, THREE.CanvasTexture>();
  private readonly pads: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly marks: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly lamps: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>[] = [];
  private lit: [number, number] = [5, 5];
  private readonly big = new THREE.Group();
  private readonly lanterns: THREE.Object3D[] = [];
  private readonly clouds: THREE.Mesh[] = [];
  private readonly sky: THREE.ShaderMaterial;
  private readonly glow = new THREE.PointLight('#ffffff', 5, 14, 1.6);
  private readonly rim = new THREE.DirectionalLight('#ffffff', 1.3);
  private readonly sparks: { mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; bits: { p: THREE.Vector3; v: THREE.Vector3; t: number; s: number }[] };
  private rival: Guest | null = null;
  private guests: Guest[] = [];
  private time = 0;
  private party = 0;
  private chat = 0;
  private bump = 0;
  private aspect = 0;
  /** Which of your hand's picked up, and the square it's over. */
  private held = -1;
  private over = -1;
  private yours = false;

  constructor() {
    this.sky = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uT: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main() { vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vP; uniform vec3 uTop, uLow; uniform float uT;
        void main() {
          float a = atan(vP.x, vP.z), up = vP.y;
          vec3 c = mix(uLow, uTop, smoothstep(-0.25, 0.55, up));
          // Rays, going round slowly; and dots, as there are on a page
          float ray = smoothstep(0.35, 0.5, abs(fract(a * 12.0 / 6.2831853 + uT * 0.006) - 0.5));
          c = mix(c, uLow, ray * 0.2 * smoothstep(0.75, 0.0, abs(up)));
          vec2 q = vec2(a * 34.0, up * 40.0); q.x += step(1.0, mod(q.y, 2.0)) * 0.5;
          float d = length(fract(q) - 0.5);
          c = mix(c, vec3(1.0), 0.1 * smoothstep(0.06, 0.0, d - 0.34 * smoothstep(0.45, -0.25, up)));
          gl_FragColor = vec4(c * 0.62, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(200, 48, 24), this.sky));
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#5a4a70', 0.95));
    const sun = new THREE.DirectionalLight('#fff0d8', 1.7);
    sun.position.set(-6, 12, 9);
    this.rim.position.set(6, 6, -12);
    this.glow.position.set(0, 4.2, 0.4);
    this.scene.add(sun, this.rim, this.glow);
    this.deck();
    this.board();
    this.scene.add(this.table);
    this.table.rotation.x = TIP;
    const n = 90, mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.09), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), n);
    mesh.frustumCulled = false;
    this.sparks = { mesh, bits: Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0, s: 0 })) };
    for (let i = 0; i < n; i++) { mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); mesh.setColorAt(i, new THREE.Color('#ffffff')); }
    this.table.add(mesh);
  }

  /** The deck it's on, the rail, the lanterns, the clouds under it, the big cards going round. */
  private deck(): void {
    const planks = canvas(1024, 1024, (g) => {
      g.fillStyle = '#7a5236';
      g.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < 26; i++) {
        const k = ((i * 37) % 17) / 17;
        g.fillStyle = `rgb(${132 + k * 40},${88 + k * 30},${56 + k * 22})`;
        g.fillRect(i * 40, 0, 37, 1024);
        g.fillStyle = '#0000001c';
        for (let j = 0; j < 7; j++) g.fillRect(i * 40 + 5 + ((j * 13 + i * 5) % 28), 0, 1.5, 1024);
        g.fillStyle = '#3a2418';
        g.fillRect(i * 40, (i * 331) % 1024, 37, 4);
      }
      // A ring painted on it: half of it yours, half of it theirs
      g.lineWidth = 26;
      for (const [c, a] of [['#4aa0ff', 0], ['#ff5a5a', Math.PI]] as const) { g.strokeStyle = c; g.beginPath(); g.arc(512, 512, 330, a, a + Math.PI); g.stroke(); }
      g.lineWidth = 6;
      g.strokeStyle = '#d8b888';
      for (const r of [308, 352]) { g.beginPath(); g.arc(512, 512, r, 0, Math.PI * 2); g.stroke(); }
    });
    const top = new THREE.Mesh(new THREE.CircleGeometry(9, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: planks, roughness: 0.75 }));
    top.position.y = -2.4;
    const wood = new THREE.MeshStandardMaterial({ color: '#8a5a38', roughness: 0.7 }), brass = new THREE.MeshStandardMaterial({ color: '#e8b84a', roughness: 0.3, metalness: 0.75 }), dark = new THREE.MeshStandardMaterial({ color: '#3a2a3a', roughness: 0.7 });
    const side = new THREE.Mesh(new THREE.CylinderGeometry(9.05, 7.4, 1.1, 64, 1, true), wood);
    side.position.y = -2.95;
    const keel = new THREE.Mesh(new THREE.ConeGeometry(7.4, 6, 12, 1).rotateX(Math.PI), dark);
    keel.position.y = -6.5;
    const band = new THREE.Mesh(new THREE.TorusGeometry(9.05, 0.12, 8, 80).rotateX(Math.PI / 2), brass);
    band.position.y = -2.4;
    this.scene.add(top, side, keel, band);
    // The rail, open at your side of it
    const post = new THREE.CylinderGeometry(0.09, 0.12, 1.3, 8), N = 22;
    for (let i = 0; i <= N; i++) {
      const a = Math.PI * (0.92 + (i / N) * 1.16), p = new THREE.Mesh(post, wood);
      p.position.set(Math.cos(a) * 8.7, -1.75, Math.sin(a) * 8.7);
      this.scene.add(p);
      if (i % 4 === 2) {
        const l = new THREE.Group(), lamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12).scale(1, 1.15, 1), new THREE.MeshBasicMaterial({ color: '#e8b060' }));
        l.position.set(Math.cos(a) * 8.7, 1.9, Math.sin(a) * 8.7);
        for (const y of [-0.38, 0.38]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.09, 12), brass); c.position.y = y; l.add(c); }
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.8, 8), wood);
        pole.position.set(l.position.x * 1.02, 0.2, l.position.z * 1.02);
        l.add(lamp);
        this.lanterns.push(l);
        this.scene.add(l, pole);
      }
    }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(8.7, 0.1, 8, 60, Math.PI * 1.16).rotateX(Math.PI / 2), brass);
    rail.rotation.y = -Math.PI * 0.92;
    rail.position.y = -1.1;
    this.scene.add(rail);
    // Clouds: lumps of balls, drawn flat
    const puff = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#b8b0d8', emissiveIntensity: 0.35, flatShading: true });
    const ball = new THREE.IcosahedronGeometry(1, 2);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, r = 16 + ((i * 7) % 11) * 4.2, c = new THREE.Mesh(ball, puff);
      c.position.set(Math.cos(a) * r, -9 - ((i * 5) % 7), Math.sin(a) * r - 8);
      c.scale.set(5 + (i % 4) * 2, 1.6 + (i % 3) * 0.7, 4 + (i % 5));
      this.clouds.push(c);
      this.scene.add(c);
    }
    this.scene.add(this.big);
  }

  /** The table: a slab with a brass edge, the nine squares, a tray each side for the hands, the lamps along its top. */
  private board(): void {
    const felt = canvas(1024, 640, (g) => {
      const f = g.createLinearGradient(0, 0, 1024, 0);
      f.addColorStop(0, '#5a1c34');
      f.addColorStop(0.27, '#2a1c44');
      f.addColorStop(0.73, '#1a2250');
      f.addColorStop(1, '#16407a');
      g.fillStyle = f;
      g.fillRect(0, 0, 1024, 640);
      g.fillStyle = '#ffffff0c';
      for (let y = 0; y < 34; y++) for (let x = 0; x < 54; x++) { g.beginPath(); g.arc(x * 19 + (y % 2) * 9.5, y * 19, 4, 0, 7); g.fill(); }
    });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.3, 4.75), [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial(i === 2 ? { map: felt, roughness: 0.9 } : { color: '#6a4028', roughness: 0.6 })));
    slab.position.y = -0.17;
    const brass = new THREE.MeshStandardMaterial({ color: '#e8b84a', roughness: 0.28, metalness: 0.8 });
    this.table.add(slab);
    for (const [w, d, x, z] of [[7.8, 0.14, 0, -2.4], [7.8, 0.14, 0, 2.4], [0.14, 4.9, -3.85, 0], [0.14, 4.9, 3.85, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.4, d), brass); b.position.set(x, -0.15, z); this.table.add(b); }
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.3, 2.2, 10), new THREE.MeshStandardMaterial({ color: '#6a4028', roughness: 0.6 }));
    leg.position.y = -1.4;
    this.scene.add(leg);
    const pad = canvas(256, 307, (g) => { g.lineWidth = 9; g.strokeStyle = '#ffffff'; g.beginPath(); g.roundRect(8, 8, 240, 291, 22); g.stroke(); g.fillStyle = '#ffffff30'; g.fill(); });
    for (let i = 0; i < 9; i++) {
      const p = new THREE.Mesh(SHEET.clone().scale(1.03, 1, 1.03), new THREE.MeshBasicMaterial({ map: pad, transparent: true, opacity: 0.35, depthWrite: false }));
      p.position.set(((i % 3) - 1) * GAP_X, 0.005, (Math.floor(i / 3) - 1) * GAP_Z);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }));
      m.position.copy(p.position).setY(0.01);
      m.visible = false;
      this.pads.push(p);
      this.marks.push(m);
      this.table.add(p, m);
    }
    for (let i = 0; i < 10; i++) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
      l.position.set((i - 4.5) * 0.36, 0.1, -2.4);
      this.lamps.push(l);
      this.table.add(l);
    }
  }

  private art(id: CardId): THREE.CanvasTexture {
    let t = this.faces.get(id);
    if (!t) {
      const paint = (g: CanvasRenderingContext2D) => { g.clearRect(0, 0, FACE_W, FACE_H); paintFace(g, id); };
      t = canvas(FACE_W, FACE_H, paint);
      this.faces.set(id, t);
      const tex = t;
      void portraitsReady().then(() => { paint((tex.image as HTMLCanvasElement).getContext('2d')!); tex.needsUpdate = true; });
    }
    return t;
  }
  private sign(text: string, colour: string): THREE.CanvasTexture {
    const key = text + colour;
    if (!this.signs.has(key)) this.signs.set(key, canvas(128, 96, (g) => { g.font = "900 76px system-ui, -apple-system, 'Segoe UI', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 16; g.lineJoin = 'round'; g.strokeStyle = '#0a0e20'; g.strokeText(text, 64, 50); g.fillStyle = colour; g.fillText(text, 64, 50); }));
    return this.signs.get(key)!;
  }

  private piece(id: CardId, owner: Side): Piece {
    const root = new THREE.Group();
    const base = new THREE.MeshBasicMaterial({ map: this.bases[owner], transparent: true, toneMapped: false }), face = new THREE.MeshBasicMaterial({ map: this.art(id), transparent: true, toneMapped: false, depthWrite: false });
    const under = new THREE.Mesh(SHEET, new THREE.MeshBasicMaterial({ map: this.back, transparent: true, toneMapped: false }));
    const b = new THREE.Mesh(SHEET, base), f = new THREE.Mesh(SHEET, face);
    b.position.y = THICK / 2;
    f.position.y = THICK / 2 + 0.004;
    f.renderOrder = 2;
    b.renderOrder = 1;
    under.rotation.z = Math.PI;
    under.position.y = -THICK / 2;
    const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false }));
    badge.position.set(0.22, THICK / 2 + 0.012, 0.18);
    badge.renderOrder = 3;
    badge.visible = false;
    root.add(b, f, under, badge);
    const at: Spot = { x: 0, y: 0.1, z: -4, down: 1, lean: 0, size: 0.6 };
    const p: Piece = { id, owner, root, base, face, badge, at: { ...at }, to: { ...at }, go: null, flip: null };
    this.pieces.push(p);
    this.table.add(root);
    return p;
  }

  /** Whoever you're playing, and who's come to watch. */
  sit(who: PlayerId, watching: readonly NeighbourId[]): void {
    for (const g of [this.rival, ...this.guests]) if (g) { this.scene.remove(g.root); disposeTree(g.root); }
    const [top, low, light] = MOOD[who];
    (this.sky.uniforms.uTop.value as THREE.Color).set(top);
    (this.sky.uniforms.uLow.value as THREE.Color).set(low);
    this.rim.color.set(light);
    this.glow.color.set(light);
    const add = (g: Guest, x: number, z: number, size: number, y = -2.4) => { g.root.position.set(x, y, z); g.root.rotation.y = Math.atan2(x, z); g.root.scale.setScalar((g.root.scale.x || 1) * size); this.scene.add(g.root); return g; };
    const one = (id: NeighbourId): Guest => { const n = neighbour(id); return { root: n.root, tick: (t, dt, party, talking) => animateNeighbour(n, t, dt, { to: { x: 0, z: -4 }, talking, party }) }; };
    const make = (): Guest => {
      if (who === 'pip') { const p = pip(); return { root: p.root, tick: (t, dt, _p, talking) => animatePip(p, t, dt, { talking }) }; }
      if (who === 'rivet') { const r = rivet(); return { root: r.root, tick: (t, dt, _p, talking) => animateRivet(r, t, dt, { talking, fitting: false }) }; }
      if (who === 'cull') { const c = new LittleCull(false); return { root: c.root, tick: (t, dt, party, talking) => { c.look.set(Math.sin(t * 0.5) * 1.4, -1.6, -3); c.wide = party ? 1 : 0.3; c.update(t, dt, talking); } }; }
      return one(who);
    };
    const inner = make();
    // (What moves them moves their own root, too: they stand on a box of their own)
    const boxed = (g: Guest): Guest => { const b = new THREE.Group(); b.add(g.root); return { root: b, tick: g.tick }; };
    // (All much of a height across the table: the Mayor's brought something to stand on)
    const tall = shownBox(inner.root).getSize(new THREE.Vector3()).y || 1;
    this.rival = add(boxed(inner), 0, -3.8, who === 'pip' ? 2.3 / tall : 4.35 / tall, who === 'pip' ? 0.1 : -2.4);
    this.rival.root.rotation.y = Math.PI;
    const spots = [[-5.2, -4.6], [5.2, -4.6], [-6.6, -2], [6.6, -2], [-3, -6.8], [3, -6.8], [-7.2, 0.8], [7.2, 0.8]];
    this.guests = watching.filter((id) => id !== who).slice(0, spots.length).map((id, i) => add(boxed(one(id)), spots[i][0], spots[i][1], 1.6));
    // The big cards: everybody that matters, going round
    for (const c of [...this.big.children]) { this.big.remove(c); (c as THREE.Mesh).traverse((o) => ((o as THREE.Mesh).material as THREE.Material | undefined)?.dispose()); }
    const ids: CardId[] = ['vertex', 'ray', 'fog', 'scale', 'ultraguy', 'mesh', 'spline', 'clip', 'skybox', 'cull'];
    ids.forEach((id, i) => {
      const c = new THREE.Group(), a = (i / ids.length) * Math.PI * 2, geo = new THREE.PlaneGeometry(7, 8.4);
      c.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.bases[i % 2], transparent: true })));
      const f = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.art(id), transparent: true, depthWrite: false }));
      f.position.z = 0.03;
      const b = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.back, transparent: true }));
      b.rotation.y = Math.PI;
      b.position.z = -0.03;
      c.add(f, b);
      c.position.set(Math.sin(a) * 25, 0, Math.cos(a) * 25);
      c.userData.a = a;
      this.big.add(c);
    });
  }

  /** A new game: both hands dealt out. `open`: theirs too. How long it takes. */
  begin(t: Table): number {
    this.clear();
    this.open = t.rules.includes('open');
    this.squares = [...t.squares];
    this.marks.forEach((m, i) => {
      const e = this.squares[i];
      m.visible = !!e;
      if (e) { m.material.map = this.elementSign(e); m.material.needsUpdate = true; }
    });
    this.hands = [t.hands[0].map((id) => this.piece(id, 0)), t.hands[1].map((id) => this.piece(id, 1))];
    this.lit = [5, 5];
    let last = 0;
    for (const s of [0, 1] as const) this.hands[s].forEach((p, i) => { last = 0.1 + (i * 2 + s) * 0.085; this.send(p, this.inHand(s, i), TIMES.deal, last, 1.2); });
    return last + TIMES.deal;
  }
  private elementSign(e: Element): THREE.CanvasTexture {
    if (!this.signs.has(e)) this.signs.set(e, canvas(128, 128, (g) => { g.fillStyle = `${ELEMENT_LOOK[e].colour}44`; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); mark(g, e, 64, 64, 40); }));
    return this.signs.get(e)!;
  }
  clear(): void {
    for (const p of this.pieces) {
      this.table.remove(p.root);
      p.root.traverse((o) => ((o as THREE.Mesh).material as THREE.Material | undefined)?.dispose());
    }
    this.pieces.length = 0;
    this.hands = [[], []];
    this.cells = Array(9).fill(null);
    this.held = this.over = -1;
  }

  private inHand(side: Side, i: number): Spot {
    const n = this.hands[side].length, s = side ? -1 : 1, up = !side && this.yours && i === this.held;
    return { x: s * HAND_X - (up ? 0.32 : 0), y: 0.06 + i * 0.045 + (up ? 0.5 : 0), z: (i - (n - 1) / 2) * HAND_STEP - (up ? 0.05 : 0), down: side && !this.open ? 1 : 0, lean: 0.07, size: up ? 1.12 : 1 };
  }
  private send(p: Piece, to: Spot, time: number, wait = 0, arc = 0, land?: () => void): void {
    p.to = to;
    p.go = { from: { ...p.at }, t: 0, time, wait, arc, land };
  }
  private settle(): void {
    for (const s of [0, 1] as const) this.hands[s].forEach((p, i) => { if (!p.go?.wait) this.send(p, this.inHand(s, i), 0.16); });
  }

  /** Your go, with this one picked up, over this square (-1: neither). */
  hold(card: number, over: number, yours = true): void {
    if (card === this.held && over === this.over && yours === this.yours) return;
    this.held = card;
    this.over = over;
    this.yours = yours;
    this.settle();
  }

  /** Out of a hand and onto a square. `land`: it's down. */
  put(side: Side, card: number, cell: number, land: () => void): void {
    const [p] = this.hands[side].splice(card, 1);
    this.held = this.over = -1;
    this.cells[cell] = p;
    this.send(p, { x: ((cell % 3) - 1) * GAP_X, y: 0.04, z: (Math.floor(cell / 3) - 1) * GAP_Z, down: 0, lean: 0, size: 1 }, TIMES.fly, 0, 1.5, () => {
      this.marks[cell].visible = false;
      const k = this.squares[cell] ? lift({ squares: this.squares }, cell, p.id) : 0;
      if (k) { p.badge.material.map = this.sign(k > 0 ? '+1' : '−1', k > 0 ? '#7dffa0' : '#ff8a8a'); p.badge.material.needsUpdate = true; p.badge.visible = true; }
      this.bump = 1;
      this.burst(p, CARDS[p.id].colour, 9, 1.6);
      land();
    });
    this.settle();
  }
  /** Turned over, one go after another. `each`: as each go of them starts. How long it all takes. */
  turn(list: readonly Turned[], side: Side, each: (wave: number) => void): number {
    if (!list.length) return 0;
    const said = new Set<number>();
    for (const q of list) {
      const p = this.cells[q.cell]!;
      p.flip = { t: 0, wait: q.wave * TIMES.wave, axis: Math.abs(q.cell - q.from) === 3 ? 'x' : 'z', owner: side, start: () => {
        if (!said.has(q.wave)) { said.add(q.wave); each(q.wave); }
        this.burst(p, side ? '#ff7a6a' : '#6ab8ff', q.why === 'more' ? 8 : 16, q.why === 'more' ? 1.8 : 3);
      } };
    }
    return Math.max(...list.map((q) => q.wave)) * TIMES.wave + TIMES.turn;
  }
  score(yours: number, theirs: number): void { this.lit = [yours, theirs]; }
  /** Something to shout about (s); somebody's talking (s). */
  cheer(secs: number): void { this.party = secs; }
  talk(secs: number): void { this.chat = secs; }
  /** It's over: every one that's the winner's goes up. */
  finish(winner: Side | null): void {
    for (const p of this.pieces) if (this.cells.includes(p)) this.send(p, { ...p.to, y: p.owner === winner ? 0.42 : 0.04, size: p.owner === winner ? 1.05 : 0.94 }, 0.5, 0.1);
    if (winner !== null) for (const p of this.pieces) if (p.owner === winner) this.burst(p, winner ? '#ff7a6a' : '#ffd23f', 6, 3);
  }

  private burst(p: Piece, colour: string, n: number, speed: number): void {
    const c = new THREE.Color(colour);
    for (const [i, b] of this.sparks.bits.entries()) {
      if (b.t > 0) continue;
      if (n-- <= 0) break;
      const a = Math.random() * 7;
      b.p.set(p.at.x + Math.cos(a) * 0.5, p.at.y + 0.1, p.at.z + Math.sin(a) * 0.6);
      b.v.set(Math.cos(a) * speed, 1.4 + Math.random() * speed, Math.sin(a) * speed);
      b.t = b.s = 0.45 + Math.random() * 0.35;
      this.sparks.mesh.setColorAt(i, c);
    }
    this.sparks.mesh.instanceColor!.needsUpdate = true;
  }

  /** What's under the pointer (-1..1 each way): one of your cards, or a square. */
  under(x: number, y: number): { card: number } | { cell: number } | null {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(x, y), this.camera);
    // (The hand by its places, not by where a card's got to: picked up, it'd slide out from under)
    let best: { card: number } | null = null, near = Infinity;
    this.hands[0].forEach((p, i) => { const h = ray.intersectObject(p.root, true)[0]; if (h && h.distance < near) { near = h.distance; best = { card: i }; } });
    if (best) return best;
    const i = this.pads.findIndex((p) => ray.intersectObject(p)[0]);
    return i >= 0 ? { cell: i } : null;
  }

  update(dt: number, aspect: number): void {
    this.time += dt;
    const t = this.time;
    this.party = Math.max(0, this.party - dt);
    this.chat = Math.max(0, this.chat - dt);
    this.bump = Math.max(0, this.bump - dt * 5);
    // All of the table in it, whatever shape the window is
    const wide = 4.55 / Math.tan(THREE.MathUtils.degToRad(18)) / Math.max(0.6, aspect), far = Math.max(11.6, wide);
    if (aspect !== this.aspect) { this.aspect = this.camera.aspect = aspect; this.camera.updateProjectionMatrix(); }
    this.camera.position.set(Math.sin(t * 0.21) * 0.16, far * 0.62 + Math.sin(t * 0.33) * 0.05 - this.bump * 0.05, far * 0.8);
    this.camera.lookAt(0, 0.62, -0.75);
    this.sky.uniforms.uT.value = t;
    this.big.rotation.y = t * 0.03;
    for (const c of this.big.children) { const a = c.userData.a as number; c.position.y = -2.8 + Math.sin(t * 0.5 + a * 3) * 0.8; c.rotation.y = a + Math.PI + Math.sin(t * 0.23 + a * 5) * 0.35; }
    this.lanterns.forEach((l, i) => { l.position.y = 1.7 + Math.sin(t * 1.1 + i) * 0.07; l.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.08; });
    this.clouds.forEach((c, i) => { c.position.x += dt * (0.25 + (i % 3) * 0.12); if (c.position.x > 60) c.position.x = -60; });
    this.rival?.tick(t, dt, false, this.chat > 0);
    for (const [i, g] of this.guests.entries()) {
      g.tick(t + i, dt, this.party > 0, false);
      g.root.position.y = -2.4 + (this.party > 0 ? Math.abs(Math.sin(t * 7 + i * 1.3)) * 0.35 : 0);
    }
    for (const p of this.pieces) this.move(p, dt);
    // The squares: lit when it's yours to choose, brightest where it'd go
    this.pads.forEach((p, i) => {
      const free = !this.cells[i], on = free && this.yours && this.held >= 0, to = i === this.over && on ? 0.95 : on ? 0.42 + Math.sin(t * 4 - i * 0.5) * 0.1 : free ? 0.24 : 0;
      p.material.opacity += (to - p.material.opacity) * Math.min(1, dt * 14);
      p.material.color.set(i === this.over && on ? '#ffe14a' : '#a8c8ff');
    });
    this.marks.forEach((m, i) => { if (m.visible) m.scale.setScalar(1 + Math.sin(t * 2.4 + i) * 0.06); });
    this.lamps.forEach((l, i) => l.material.color.set(i < this.lit[1] ? '#ff4a4a' : i >= 10 - this.lit[0] ? '#4ab0ff' : '#ffffff'));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
    this.sparks.bits.forEach((b, i) => {
      if (b.t <= 0) return;
      b.t = Math.max(0, b.t - dt);
      b.v.y -= dt * 7;
      b.p.addScaledVector(b.v, dt);
      m4.compose(b.p, q.setFromEuler(e.set(t * 7 + i, t * 5 + i, 0)), s.setScalar(b.t / b.s));
      this.sparks.mesh.setMatrixAt(i, m4);
    });
    this.sparks.mesh.instanceMatrix.needsUpdate = true;
  }

  private move(p: Piece, dt: number): void {
    const g = p.go;
    let up = 0;
    if (g) {
      if (g.wait > 0) g.wait = Math.max(0, g.wait - dt);
      else {
        g.t += dt;
        const k = smooth(g.t / g.time), mix = (key: keyof Spot) => g.from[key] + (p.to[key] - g.from[key]) * k;
        p.at = { x: mix('x'), y: mix('y'), z: mix('z'), down: mix('down'), lean: mix('lean'), size: mix('size') };
        up = Math.sin(Math.min(1, g.t / g.time) * Math.PI) * g.arc;
        if (g.t >= g.time) { p.go = null; p.at = { ...p.to }; up = 0; g.land?.(); }
      }
    }
    let rx = p.at.lean, rz = p.at.down * Math.PI;
    const f = p.flip;
    if (f) {
      if (f.wait > 0) f.wait -= dt;
      else {
        if (!f.t) f.start?.();
        f.t += dt;
        const k = smooth(f.t / TIMES.turn);
        if (f.axis === 'x') rx += k * Math.PI * 2; else rz += k * Math.PI * 2;
        up += Math.sin(Math.min(1, f.t / TIMES.turn) * Math.PI) * 0.85;
        // Face down for a moment, half way: that's when it's somebody else's
        if (k > 0.5 && p.owner !== f.owner) { p.owner = f.owner; p.base.map = this.bases[f.owner]; }
        if (f.t >= TIMES.turn) p.flip = null;
      }
    }
    p.root.position.set(p.at.x, p.at.y + up, p.at.z);
    p.root.rotation.set(rx, 0, rz);
    p.root.scale.setScalar(p.at.size);
  }
}
