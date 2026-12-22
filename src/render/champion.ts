// The champions, drawn (src/game/champion.ts): a wrecking ball, a pair of scissors, a book, a bell, two things in one
// place, a tin robot, a floor of birds, a ball of wire, a mouse pointer. What they share is here too: the shapes that
// fill in on the floor before something lands there, the rings that roll out over it, and what bars the way.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Box } from '../game/collision';
import { CHAMP, type Champ, type ChampKind } from '../game/champion';
import { RINGER } from '../game/champs/ringer';
import { STAMP } from '../game/champs/stamp';
import { SNIPS } from '../game/champs/snips';
import { WRECKER } from '../game/champs/wrecker';
import { PanelMeshes } from './panels';
import { throb } from './calm';

type Mat = THREE.MeshStandardMaterial;
const std = (color: string, rough = 0.5, metal = 0.2, o: THREE.MeshStandardMaterialParameters = {}): Mat => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal * 0.32, ...o });
const lit = (color: string, opacity = 1): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
function put(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const k = new THREE.Mesh(geo, m);
  k.position.set(x, y, z);
  k.castShadow = !(m instanceof THREE.MeshBasicMaterial);
  k.receiveShadow = k.castShadow;
  parent.add(k);
  return k;
}
const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
function picture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const smooth = (k: number) => { const q = Math.max(0, Math.min(1, k)); return q * q * (3 - 2 * q); };
/** Its soft part: a hot glow that beats; white when it's hit. */
class Soft {
  readonly mat: THREE.MeshBasicMaterial;
  private readonly cold = new THREE.Color('#3a2018');
  private readonly hot: THREE.Color;
  constructor(hot: string) { this.hot = new THREE.Color(hot); this.mat = new THREE.MeshBasicMaterial({ color: hot }); }
  update(open: boolean, flash: number, time: number): void {
    if (flash > 0) this.mat.color.set('#ffffff');
    else if (open) this.mat.color.copy(this.hot).multiplyScalar(0.8 + 0.3 * Math.sin(time * 9));
    else this.mat.color.copy(this.cold);
  }
}
interface Model { root: THREE.Group; update(c: Champ, dt: number, time: number): void }

// --- THE WRECKER ---
function wrecker(): Model {
  const root = new THREE.Group(), ball = group(root), R = WRECKER.radius;
  const iron = std('#4a4e56', 0.55, 0.85), dark = std('#24262c', 0.7, 0.7), yellow = std('#f0b020', 0.5, 0.35), soft = new Soft('#ff6a20');
  put(ball, new THREE.IcosahedronGeometry(R, 5), iron);
  const stripes = picture(256, 32, (g) => { g.fillStyle = '#e8a818'; g.fillRect(0, 0, 256, 32); g.fillStyle = '#1c1c20'; for (let x = -32; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 32); g.lineTo(x + 16, 32); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); } });
  put(ball, new THREE.CylinderGeometry(R * 1.02, R * 1.02, 0.42, 48, 1, true), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide }));
  for (const y of [-0.26, 0.26]) { const t = put(ball, new THREE.TorusGeometry(R * 1.005, 0.06, 8, 48), dark, 0, y, 0); t.rotation.x = Math.PI / 2; }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; for (const y of [0.85, -0.85]) { const r = Math.sqrt(R * R - y * y); put(ball, new THREE.SphereGeometry(0.09, 8, 6), dark, Math.sin(a) * r, y, Math.cos(a) * r); } }
  // Its hatch: a heart of slag, a round door on a hinge
  const face = group(ball);
  put(face, new THREE.SphereGeometry(0.72, 20, 14), soft.mat, 0, 0, R * 0.72);
  const rim = put(face, new THREE.TorusGeometry(0.82, 0.12, 10, 28), yellow, 0, 0, R * 0.86);
  void rim;
  const hinge = group(face, -0.86, 0, R * 0.9), door = put(hinge, new THREE.CylinderGeometry(0.86, 0.86, 0.16, 24), iron, 0.86, 0, 0.12);
  door.rotation.x = Math.PI / 2;
  put(hinge, new THREE.TorusGeometry(0.28, 0.06, 8, 16), yellow, 0.86, 0, 0.26);
  // The chain up out of it, to the crane's trolley over the glass
  put(ball, new THREE.TorusGeometry(0.34, 0.1, 8, 16), dark, 0, R + 0.2, 0);
  const n = 46, links = new THREE.InstancedMesh(new THREE.TorusGeometry(0.2, 0.06, 6, 10).scale(1, 1.5, 1), dark, n);
  links.frustumCulled = false;
  root.add(links);
  const jib = group(root);
  for (const x of [-0.7, 0.7]) for (const y of [0, 1.3]) put(jib, new THREE.BoxGeometry(0.18, 0.18, 46), yellow, x, y, -12);
  for (let i = 0; i < 22; i++) { const b = put(jib, new THREE.BoxGeometry(0.1, 1.8, 0.1), yellow, i % 2 ? 0.7 : -0.7, 0.65, -34 + i * 2.05); b.rotation.x = i % 2 ? 0.8 : -0.8; }
  put(jib, new THREE.BoxGeometry(1.9, 0.5, 1.6), dark, 0, -0.25, 0);
  const light = new THREE.PointLight('#ff7a2a', 0, 9);
  root.add(light);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), tw = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  return { root, update(c, dt, time) {
    const w = c.wrecker!, dying = c.state === 'dying', a = { x: c.spec.at.x, y: c.spec.at.y + 27, z: c.spec.at.z };
    jib.position.set(a.x, a.y, a.z);
    const y = dying ? Math.max(c.spec.at.y + R * 0.85, c.pos.y - Math.max(0, c.t - 0.3) ** 2 * 14) : c.pos.y;
    ball.position.set(c.pos.x, y, c.pos.z);
    const want = c.mode === 'swing' ? time * 7 : 0;
    ball.rotation.x += (want ? dt * 8 : -ball.rotation.x * Math.min(1, dt * 6));
    if (dying) { ball.rotation.z = Math.sin(c.t * 40) * 0.05; }
    face.rotation.y = w.face;
    const o = c.mode === 'stuck' || dying ? smooth(c.t * 4) : 0;
    hinge.rotation.y = -2.1 * (c.mode === 'stuck' || dying ? o : 0);
    soft.update(c.mode === 'stuck' || dying, c.flash, time);
    light.position.set(c.pos.x + Math.sin(w.face) * 2, y, c.pos.z + Math.cos(w.face) * 2);
    light.intensity = o * 26;
    // (snapped: what's left of the chain hangs)
    const foot = new THREE.Vector3(c.pos.x, y + R + 0.4, c.pos.z), top = new THREE.Vector3(a.x, a.y - 0.5, a.z);
    d.subVectors(top, foot);
    const len = d.length();
    d.normalize();
    q.setFromUnitVectors(up, d);
    const step = 0.46, shown = Math.min(n, Math.ceil(len / step) + 1), cut = dying && c.t > 0.3 ? 6 : 999;
    for (let i = 0; i < n; i++) {
      const at = Math.min(len, i * Math.max(step, len / n));
      tw.setFromAxisAngle(up, (i % 2) * Math.PI / 2).premultiply(q);
      m.compose(p.copy(foot).addScaledVector(d, at), tw, i < shown && i < cut ? one : p.clone().set(0, 0, 0));
      links.setMatrixAt(i, m);
    }
    links.instanceMatrix.needsUpdate = true;
  } };
}

// --- SNIPS ---
function snips(): Model {
  const root = new THREE.Group(), body = group(root), L = SNIPS.reach;
  root.rotation.order = 'YXZ';
  const steel = std('#c8d0da', 0.25, 0.9), edge = std('#ffffff', 0.12, 1, { emissive: '#ffb0c0', emissiveIntensity: 0.35 }), red = std('#d02838', 0.35, 0.1), cream = std('#f6e2c0', 0.5, 0.1), soft = new Soft('#ffc020');
  const half = (s: 1 | -1) => {
    const g = group(body, 0, s * 0.13, 0);
    // The blade: a long triangle, its edge towards the other one's
    const b = new THREE.Shape();
    b.moveTo(-0.75, -0.9); b.lineTo(0.42, -0.9); b.lineTo(0.5, 0.6); b.quadraticCurveTo(0.42, L * 0.7, -0.05, L); b.quadraticCurveTo(-0.6, L * 0.6, -0.75, 0.4);
    const geo = new THREE.ExtrudeGeometry(b, { depth: 0.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.04, bevelSegments: 1 }).translate(0, 0, -0.1);
    geo.rotateX(Math.PI / 2); // (its length along +z, flat)
    if (s < 0) geo.scale(-1, 1, 1);
    const m = put(g, geo, steel);
    if (s < 0) (m.material as THREE.Material).side = THREE.DoubleSide;
    const lip = put(g, new THREE.BoxGeometry(0.07, 0.1, L * 0.82), edge, s * 0.42, 0, L * 0.46);
    lip.rotation.y = -s * 0.055;
    // A groove down it
    put(g, new THREE.BoxGeometry(0.1, 0.32, L * 0.5), std('#8a94a2', 0.4, 0.8), -s * 0.15, 0, L * 0.36);
    // The shank, and its handle: a red ring you could walk through
    const sh = put(g, new RoundedBoxGeometry(0.6, 0.34, 2.2, 3, 0.12), red, -s * 0.35, 0, -1.6);
    sh.rotation.y = s * 0.28;
    const ring = put(g, new THREE.TorusGeometry(0.95, 0.27, 12, 32).scale(1, 1.35, 1), red, -s * 1.05, 0, -3.3);
    ring.rotation.x = Math.PI / 2;
    ring.rotation.z = s * 0.25;
    const pad = put(g, new THREE.TorusGeometry(0.76, 0.12, 8, 32).scale(1, 1.35, 1), cream, -s * 1.05, 0, -3.3);
    pad.rotation.copy(ring.rotation);
    return g;
  };
  const a = half(1), b = half(-1);
  // Its screw
  const screw = group(body);
  put(screw, new THREE.CylinderGeometry(0.62, 0.7, 0.24, 24), soft.mat, 0, 0.42, 0);
  put(screw, new THREE.CylinderGeometry(0.62, 0.7, 0.24, 24), soft.mat, 0, -0.42, 0);
  for (const y of [0.55, -0.55]) put(screw, new THREE.BoxGeometry(1.0, 0.06, 0.18), std('#3a2a10'), 0, y, 0);
  put(screw, new THREE.CylinderGeometry(0.3, 0.3, 1, 12), steel);
  let lift = 0;
  return { root, update(c, dt, time) {
    const s = c.snips!, dying = c.state === 'dying', k = dying ? smooth((c.t - 0.3) / 1.1) : 0;
    root.position.set(c.pos.x, c.pos.y + (1 - s.lie) * SNIPS.tall + s.lie * 0.75 - k * ((1 - s.lie) * SNIPS.tall), c.pos.z);
    root.rotation.set((1 - s.lie) * (Math.PI / 2) * (1 - k), c.yaw, 0);
    a.rotation.y = s.open + k * 1.1;
    b.rotation.y = -s.open - k * 1.1;
    a.position.x = k * 2.2;
    b.position.x = -k * 2.2;
    const open = c.mode === 'stuck' || dying;
    lift += ((open ? 1 : 0) - lift) * Math.min(1, dt * 6);
    screw.scale.setScalar(1 + lift * 0.45);
    screw.rotation.y = open ? time * 5 : 0;
    body.rotation.z = c.mode === 'stuck' ? Math.sin(time * 26) * 0.012 * (1 - s.lie * 0.5) : 0;
    soft.update(open, c.flash, time);
  } };
}

// --- THE INDEX ---
const PAGE = { w: 2.3, h: 3.3 };
function pages(): Record<string, THREE.Texture> {
  const ink = '#2a1c14', red = '#a02818';
  const paper = (g: CanvasRenderingContext2D, title: string) => {
    g.fillStyle = '#f2e4c4';
    g.fillRect(0, 0, 256, 360);
    for (let i = 0; i < 240; i++) { g.fillStyle = `rgba(120,84,40,${Math.random() * 0.06})`; g.fillRect(Math.random() * 256, Math.random() * 360, 2 + Math.random() * 14, 1 + Math.random() * 3); }
    g.strokeStyle = 'rgba(120,70,30,.6)';
    g.lineWidth = 2;
    g.strokeRect(14, 14, 228, 332);
    g.fillStyle = red;
    g.font = 'bold 22px Georgia, serif';
    g.textAlign = 'center';
    g.fillText(title, 128, 48);
    g.strokeStyle = g.fillStyle = ink;
  };
  return {
    ripples: picture(256, 360, (g) => { paper(g, 'RIPPLES'); g.lineWidth = 7; for (const r of [22, 48, 76, 104]) { g.beginPath(); g.ellipse(128, 236, r, r * 0.42, 0, 0, 7); g.stroke(); } g.lineWidth = 6; g.beginPath(); g.arc(128, 130, 12, 0, 7); g.moveTo(128, 142); g.lineTo(128, 172); g.lineTo(106, 190); g.moveTo(128, 172); g.lineTo(150, 190); g.moveTo(100, 150); g.lineTo(156, 150); g.stroke(); }),
    columns: picture(256, 360, (g) => { paper(g, 'COLUMNS'); for (const [x, y] of [[56, 90], [128, 140], [200, 74]]) { g.fillRect(x - 18, y, 36, 120); g.fillRect(x - 26, y - 10, 52, 12); g.fillRect(x - 26, y + 116, 52, 12); g.beginPath(); g.moveTo(x - 14, y + 140); g.lineTo(x + 14, y + 140); g.lineTo(x, y + 164); g.fill(); } g.lineWidth = 4; g.beginPath(); g.moveTo(24, 326); g.lineTo(232, 326); g.stroke(); }),
    type: picture(256, 360, (g) => { paper(g, 'TYPE'); for (let r = 0; r < 6; r++) { const hole = 40 + ((r * 67) % 130); for (let x = 30; x < 226; x += 15) if (x < hole || x > hole + 42) g.fillRect(x, 78 + r * 42, 11, 22); g.strokeStyle = red; g.lineWidth = 3; g.strokeRect(hole, 74 + r * 42, 42, 30); } }),
    blank: picture(256, 360, (g) => { paper(g, 'THE END'); g.beginPath(); for (let i = 0; i < 8; i++) { g.moveTo(24 + i * 26, 100); g.lineTo(50 + i * 26, 100); g.lineTo(37 + i * 26, 156); g.moveTo(24 + i * 26, 300); g.lineTo(50 + i * 26, 300); g.lineTo(37 + i * 26, 244); } g.fill(); }),
  };
}
function index(): Model {
  const root = new THREE.Group(), body = group(root);
  root.rotation.order = 'YXZ';
  const leather = std('#5a1c22', 0.65, 0.05), gold = std('#e0b040', 0.3, 0.8), block = std('#e8d8b0', 0.9, 0), soft = new Soft('#ffb030'), art = pages();
  const right = std('#ffffff', 0.95, 0, { map: art.blank, emissive: '#ffffff', emissiveMap: art.blank, emissiveIntensity: 0.28 }), left = right.clone(), leaf = std('#f2e4c4', 0.95, 0, { side: THREE.DoubleSide });
  const side = (s: 1 | -1, page: Mat) => {
    const g = group(body);
    put(g, new RoundedBoxGeometry(PAGE.w + 0.2, PAGE.h + 0.25, 0.16, 2, 0.05), leather, s * (PAGE.w / 2 + 0.12), 0, -0.2);
    put(g, new THREE.BoxGeometry(PAGE.w, PAGE.h, 0.24), block, s * (PAGE.w / 2 + 0.04), 0, 0);
    put(g, new THREE.PlaneGeometry(PAGE.w, PAGE.h), page, s * (PAGE.w / 2 + 0.04), 0, 0.126);
    for (const y of [-1, 1]) put(g, new THREE.BoxGeometry(0.5, 0.5, 0.2), gold, s * (PAGE.w - 0.05), y * (PAGE.h / 2 - 0.12), -0.2);
    // An eye on its cover
    const eye = put(g, new THREE.SphereGeometry(0.42, 18, 12), gold, s * (PAGE.w / 2 + 0.12), 0.3, -0.24);
    eye.scale.z = 0.35;
    put(g, new THREE.SphereGeometry(0.22, 14, 10), std('#1a0a10', 0.2), s * (PAGE.w / 2 + 0.12), 0.3, -0.36);
    return g;
  };
  const a = side(1, right), b = side(-1, left);
  const spine = put(body, new THREE.CylinderGeometry(0.24, 0.24, PAGE.h + 0.25, 12), leather, 0, 0, -0.2);
  void spine;
  // Its clasp: a strap across the shut edge
  const clasp = group(body);
  put(clasp, new RoundedBoxGeometry(0.5, 0.9, 1.0, 3, 0.1), soft.mat);
  put(clasp, new THREE.TorusGeometry(0.24, 0.07, 8, 18), gold, 0.3, 0, 0).rotation.y = Math.PI / 2;
  const turning = group(body);
  put(turning, new THREE.PlaneGeometry(PAGE.w, PAGE.h, 6, 1).translate(PAGE.w / 2, 0, 0.14), leaf);
  let lie = 0;
  return { root, update(c, dt, time) {
    const x = c.index!, dying = c.state === 'dying', flat = c.mode === 'shut' || dying;
    lie += ((flat ? 1 : 0) - lie) * Math.min(1, dt * 9);
    root.position.set(c.pos.x, c.pos.y + (dying ? Math.sin(Math.min(1, c.t / 1.2) * Math.PI) * 2.5 : 0), c.pos.z);
    // Held up to you; shut, down flat; coming for you, tipped forward
    const tip = c.mode === 'gape' ? smooth((c.t - 0.35) * 1.6) * 0.9 : 0;
    root.rotation.set(-lie * Math.PI / 2 + tip + Math.sin(time * 1.3) * 0.05 * (1 - lie), c.yaw + (dying ? c.t * 6 : 0), 0);
    // (0: shut like a book; 1: open flat, a little wrapped round)
    const o = dying ? 0.5 + 0.5 * Math.sin(c.t * 17) : c.mode === 'gape' ? 0.72 + 0.12 * Math.sin(time * 18) : x.open, ang = (1 - o) * (Math.PI / 2 - 0.05) + o * 0.16;
    a.rotation.y = -ang;
    b.rotation.y = ang;
    turning.visible = x.turn > 0;
    turning.rotation.y = -ang - x.turn * (Math.PI - ang * 2);
    const tex = art[x.page];
    if (right.map !== tex && (x.turn === 0 || x.turn > 0.5)) for (const m of [right, left]) { m.map = m.emissiveMap = tex; m.needsUpdate = true; }
    const loud = c.mode === 'read' ? 0.55 + 0.35 * Math.sin(time * 16) : 0.28;
    right.emissiveIntensity = left.emissiveIntensity = loud;
    clasp.visible = flat;
    clasp.position.set(0, 0, PAGE.w + 0.25);
    clasp.scale.setScalar(1 + 0.12 * Math.sin(time * 9));
    soft.update(flat, c.flash, time);
  } };
}

// --- THE RINGER ---
function ringer(): Model {
  const root = new THREE.Group(), bell = group(root);
  const bronze = std('#a8783a', 0.32, 0.9, { side: THREE.DoubleSide }), old = std('#5a7a62', 0.8, 0.3), wood = std('#5a4030', 0.9, 0), iron = std('#2c2e34', 0.6, 0.8), soft = new Soft('#ffd060');
  const R = RINGER.radius, prof = [[0.01, 1.55], [0.5, 1.5], [0.85, 1.25], [0.98, 0.8], [1.05, 0.1], [1.25, -0.7], [1.6, -1.25], [R, -1.55], [R - 0.16, -1.55], [1.42, -1.15], [1.1, -0.6], [0.9, 0.1], [0.82, 0.8], [0.5, 1.25], [0.01, 1.3]].map(([x, y]) => new THREE.Vector2(x, y));
  put(bell, new THREE.LatheGeometry(prof, 48), bronze);
  for (const [r, y, w] of [[1.03, 0.55, 0.05], [1.1, -0.15, 0.05], [1.62, -1.2, 0.08]]) { const t = put(bell, new THREE.TorusGeometry(r, w, 8, 48), old, 0, y, 0); t.rotation.x = Math.PI / 2; }
  // Runes round it
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, k = put(bell, new THREE.BoxGeometry(0.1, 0.3 + (i % 3) * 0.08, 0.05), old, Math.sin(a) * 1.05, 0.22, Math.cos(a) * 1.05); k.rotation.y = a; k.rotation.z = (i % 4) * 0.4; }
  put(bell, new THREE.TorusGeometry(0.34, 0.1, 8, 18), iron, 0, 1.8, 0);
  // Inside: its tongue, and somebody's eyes
  const tongue = group(bell, 0, 0.9, 0);
  put(tongue, new THREE.CylinderGeometry(0.07, 0.07, 2, 8), iron, 0, -1, 0);
  put(tongue, new THREE.SphereGeometry(0.62, 20, 14), soft.mat, 0, -2.15, 0);
  const eyes = [-1, 1].map((s) => put(bell, new THREE.SphereGeometry(0.17, 12, 8), lit('#c8f4ff'), s * 0.36, -0.1, 0));
  // Its hands: pale, on the rim, holding on
  const ghost = new THREE.MeshBasicMaterial({ color: '#a8e0ea', transparent: true, opacity: 0.4, depthWrite: false });
  const hands = [-1, 1].map((s) => { const g = group(bell, s * R, -1.45, 0); for (let i = 0; i < 4; i++) { const f = put(g, new THREE.CapsuleGeometry(0.09, 0.45, 4, 8), ghost, 0, 0.2, (i - 1.5) * 0.21); f.rotation.z = s * 0.3; } put(g, new THREE.SphereGeometry(0.3, 12, 8), ghost, s * 0.16, 0.05, 0); return g; });
  // Its chain, and the timbers it's hung from
  const chain = put(root, new THREE.CylinderGeometry(0.09, 0.09, 1, 8), iron);
  const frame = group(root);
  const H = RINGER.up;
  for (const x of [-9.4, 9.4]) for (const z of [-2.4, 2.4]) { const p = put(frame, new THREE.BoxGeometry(0.45, H + 1, 0.45), wood, x, H / 2, z * 0.55); p.rotation.x = z > 0 ? -0.18 : 0.18; }
  put(frame, new THREE.BoxGeometry(19.6, 0.6, 0.6), wood, 0, H + 0.35, 0);
  for (const x of [-7.6, 7.6]) { const b = put(frame, new THREE.BoxGeometry(0.3, 3.4, 0.3), wood, x, H - 0.9, 0); b.rotation.z = x > 0 ? -0.85 : 0.85; }
  const down = new THREE.Vector3(0, -1, 0), dir = new THREE.Vector3(), mid = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return { root, update(c, _dt, time) {
    const r = c.ringer!, dying = c.state === 'dying', a = c.spec.at, k = dying ? Math.min(1, c.t / 1.1) : 0;
    frame.position.set(a.x, a.y, a.z);
    const y = c.pos.y + (a.y + 1.3 - c.pos.y) * k * k;
    bell.position.set(c.pos.x, y, c.pos.z);
    const t = r.tilt * (1 - k) + k * 1.45;
    dir.set(Math.sin(r.way) * Math.sin(t), -Math.cos(t), Math.cos(r.way) * Math.sin(t));
    bell.quaternion.setFromUnitVectors(down, dir);
    tongue.rotation.x = Math.sin(time * 5 + r.phase) * 0.18;
    // (the chain, while it's on it)
    const on = !dying && c.mode !== 'over' && c.mode !== 'fall' && c.mode !== 'down';
    chain.visible = on;
    const top = mid.set(r.hook.x, a.y + H + 0.1, r.hook.z), foot = new THREE.Vector3(c.pos.x, c.pos.y, c.pos.z).addScaledVector(dir, -1.9), way = new THREE.Vector3().subVectors(top, foot), len = Math.max(0.1, way.length());
    chain.position.copy(foot).addScaledVector(way, 0.5);
    chain.scale.y = len;
    chain.quaternion.setFromUnitVectors(up, way.normalize());
    const open = c.parts[0].open || dying;
    soft.update(open, c.flash, time);
    for (const e of eyes) { e.position.z = 0.35; e.scale.y = Math.sin(time * 0.9) > 0.97 ? 0.1 : 1; }
    for (const h of hands) h.visible = !dying;
    ghost.opacity = 0.32 + 0.1 * Math.sin(time * 3);
  } };
}

// --- Z-FIGHT ---
function zfight(): Model {
  const root = new THREE.Group();
  const make = (col: string, dark: string) => {
    const g = group(root), a = new THREE.MeshBasicMaterial({ color: col }), b = std(dark, 0.4, 0.3, { emissive: col, emissiveIntensity: 0.25, flatShading: true });
    put(g, new THREE.OctahedronGeometry(0.62).scale(0.9, 1.45, 0.55), b);
    put(g, new THREE.OctahedronGeometry(0.34).scale(1, 1.25, 0.9), b, 0, 1.12, 0.05);
    put(g, new THREE.BoxGeometry(0.42, 0.07, 0.1), a, 0, 1.14, 0.29);
    const arms = [-1, 1].map((s) => { const h = group(g, s * 0.62, 0.45, 0); put(h, new THREE.OctahedronGeometry(0.26), b); const sh = new THREE.Shape(); sh.moveTo(-0.16, 0); sh.lineTo(0.16, 0); sh.lineTo(0.02, 1.9); const bl = put(h, new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }).translate(0, 0.1, -0.025), a); bl.rotation.x = Math.PI / 2; return h; });
    // Its tail: bits of it, not caught up yet
    const bits = Array.from({ length: 5 }, (_, i) => put(g, new THREE.BoxGeometry(0.3 - i * 0.04, 0.3 - i * 0.04, 0.06), i % 2 ? a : b, 0, -0.7 - i * 0.2, -0.15 - i * 0.24));
    return { g, a, b, arms, bits, col: new THREE.Color(col) };
  };
  const two = [make('#30e8ff', '#0c4a58'), make('#ff40d0', '#5a1048')];
  const core = put(root, new THREE.IcosahedronGeometry(1.25, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.5 }));
  return { root, update(c, _dt, time) {
    const z = c.zfight!, dying = c.state === 'dying', met = c.mode === 'met' || dying;
    two.forEach((m, i) => {
      const e = z.two[i], k = dying ? c.t / CHAMP.dying : 0;
      m.g.position.set(e.pos.x + (dying ? (i ? 1 : -1) * Math.sin(c.t * 60) * 0.25 * (1 + k * 3) : 0), e.pos.y + Math.sin(time * 3 + i * 2) * 0.08, e.pos.z);
      m.g.rotation.set(c.mode === 'dash' ? 0.5 : 0, met ? 0.6 : e.yaw, 0);
      for (const [j, h] of m.arms.entries()) h.rotation.set(c.mode === 'poise' ? -0.5 : 0, (j ? -1 : 1) * (c.mode === 'poise' ? 0.9 : c.mode === 'dash' ? -0.15 : 0.35), 0);
      m.bits.forEach((b, j) => { b.position.x = Math.sin(time * 6 + j) * 0.12; b.rotation.z = time * (2 + j); });
      // One or the other of them, by turns: there's only room for one
      const show = Math.sin(time * 71 + i * Math.PI) > 0;
      m.g.visible = !met || show || k > 0.6;
      m.g.scale.setScalar(dying ? Math.max(0.01, 1 - k * k) : 1);
      m.a.color.copy(m.col).multiplyScalar(c.flash > 0 ? 3 : 1);
      m.b.emissiveIntensity = c.flash > 0 ? 1.4 : 0.25;
    });
    core.visible = met;
    if (met) { const e = z.two[0].pos; core.position.set(e.x, e.y + 0.1, e.z); core.rotation.set(time * 7, time * 9, 0); core.scale.setScalar(1 + 0.15 * Math.sin(time * 40)); (core.material as THREE.MeshBasicMaterial).color.set(Math.sin(time * 50) > 0 ? '#30e8ff' : '#ff40d0'); }
  } };
}

// --- WINDUP ---
function windup(): Model {
  const root = new THREE.Group(), body = group(root);
  const tin = std('#2f9aa0', 0.28, 0.55), red = std('#d8402c', 0.32, 0.45), yellow = std('#f0b830', 0.35, 0.5), grey = std('#a8b0b8', 0.3, 0.85), dark = std('#22262c', 0.6, 0.4), eye = lit('#ffe060'), soft = new Soft('#ffcf40');
  // Its chest: a box off a shelf, printed with dials
  const print = picture(256, 256, (g) => {
    g.fillStyle = '#2f9aa0'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#f6e6b0'; g.lineWidth = 6; g.strokeRect(10, 10, 236, 236);
    for (const [x, y, r, c] of [[70, 82, 34, '#f6e6b0'], [186, 82, 34, '#d8402c']] as const) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#1a3a40'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18, y - 18); g.stroke(); }
    g.fillStyle = '#1a3a40'; g.fillRect(40, 146, 176, 26); g.fillStyle = '#ffcf40'; for (let i = 0; i < 6; i++) g.fillRect(48 + i * 28, 150, 18, 18);
    g.fillStyle = '#f6e6b0'; g.font = 'bold 34px Georgia, serif'; g.textAlign = 'center'; g.fillText('MADE BIG', 128, 218);
  });
  const chest = put(body, new RoundedBoxGeometry(2.4, 2.1, 1.5, 3, 0.12), tin, 0, 3.0, 0);
  void chest;
  put(body, new THREE.PlaneGeometry(2.1, 1.85), new THREE.MeshStandardMaterial({ map: print, roughness: 0.3, metalness: 0.4 }), 0, 3.0, 0.765);
  for (const x of [-1.08, 1.08]) for (const y of [2.1, 3.9]) put(body, new THREE.SphereGeometry(0.08, 8, 6), grey, x, y, 0.76);
  const guns = [-0.55, 0.55].map((x) => put(body, new THREE.CylinderGeometry(0.16, 0.2, 0.5, 12).rotateX(Math.PI / 2), dark, x, 3.35, 0.95));
  // Its head
  const head = group(body, 0, 4.15, 0);
  put(head, new THREE.CylinderGeometry(0.4, 0.4, 0.25, 16), grey, 0, 0.05, 0);
  put(head, new RoundedBoxGeometry(1.3, 0.95, 1.1, 3, 0.12), red, 0, 0.6, 0);
  for (const s of [-1, 1]) { put(head, new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16).rotateX(Math.PI / 2), grey, s * 0.32, 0.72, 0.56); put(head, new THREE.CylinderGeometry(0.15, 0.15, 0.16, 16).rotateX(Math.PI / 2), eye, s * 0.32, 0.72, 0.58); put(head, new THREE.CylinderGeometry(0.16, 0.16, 0.24, 12).rotateZ(Math.PI / 2), yellow, s * 0.74, 0.6, 0); }
  for (let i = 0; i < 6; i++) put(head, new THREE.BoxGeometry(0.1, 0.2, 0.06), i % 2 ? grey : dark, -0.27 + i * 0.108, 0.34, 0.56);
  put(head, new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), grey, 0, 1.35, 0);
  const bulb = put(head, new THREE.SphereGeometry(0.13, 12, 8), lit('#ff5030'), 0, 1.7, 0);
  // Arms: pistons with fists on
  const arms = [-1, 1].map((s) => { const g = group(body, s * 1.42, 3.65, 0); put(g, new THREE.SphereGeometry(0.42, 16, 12), yellow); const f = group(g); put(f, new THREE.CylinderGeometry(0.2, 0.2, 1.5, 12), grey, 0, -0.75, 0); put(f, new THREE.CylinderGeometry(0.28, 0.28, 0.7, 12), tin, 0, -0.45, 0); put(f, new RoundedBoxGeometry(0.72, 0.72, 0.72, 3, 0.1), red, 0, -1.65, 0); return { g, f }; });
  const legs = [-1, 1].map((s) => { const g = group(body, s * 0.62, 2.0, 0); put(g, new THREE.CylinderGeometry(0.27, 0.27, 1.5, 12), grey, 0, -0.75, 0); put(g, new RoundedBoxGeometry(0.85, 0.5, 1.35, 3, 0.12), red, 0, -1.72, 0.15); return g; });
  // Its key
  const key = group(body, 0, 3.2, -0.75);
  put(key, new THREE.CylinderGeometry(0.13, 0.13, 1.0, 10).rotateX(Math.PI / 2), grey, 0, 0, -0.35);
  for (const s of [-1, 1]) put(key, new THREE.TorusGeometry(0.46, 0.16, 10, 24), soft.mat, s * 0.55, 0, -0.85);
  put(key, new THREE.SphereGeometry(0.24, 12, 10), soft.mat, 0, 0, -0.85);
  return { root, update(c, _dt, time) {
    const w = c.windup!, dying = c.state === 'dying', k = dying ? smooth((c.t - 0.6) / 1.0) : 0, st = w.stride * Math.PI;
    root.position.set(c.pos.x, c.pos.y, c.pos.z);
    root.rotation.y = c.yaw;
    const go = c.mode === 'march' ? 1 : 0;
    body.position.y = Math.abs(Math.sin(st)) * 0.18 * go;
    body.rotation.set(k * 1.5, 0, Math.sin(st) * 0.07 * go + (c.mode === 'stopped' ? Math.sin(c.t * 30) * 0.015 * Math.min(1, c.t / 3) : 0) + (dying ? Math.sin(c.t * 50) * 0.04 * (1 - k) : 0));
    legs.forEach((l, i) => { l.rotation.x = Math.sin(st + i * Math.PI) * 0.5 * go; });
    if (c.mode === 'stomp') legs[0].rotation.x = -1.0 * Math.sin(Math.min(1, c.t / 0.85) * Math.PI);
    arms.forEach((a, i) => {
      const mine = c.mode === 'punch' && w.arm === i, out = mine ? w.punch : 0;
      a.g.rotation.x = mine ? -1.55 : c.mode === 'guns' ? -0.4 : Math.sin(st + (1 - i) * Math.PI) * 0.6 * go - (c.mode === 'stopped' ? -0.1 : 0);
      a.f.position.y = mine ? (w.fired ? -out * 3.6 : 0.35 * Math.min(1, c.t * 3)) : 0;
    });
    for (const g of guns) g.position.z = 0.95 + (c.mode === 'guns' ? 0.18 + 0.1 * Math.sin(time * 40) : 0);
    head.rotation.y = c.mode === 'stopped' || dying ? 0 : Math.sin(time * 1.4) * 0.15;
    head.rotation.x = c.mode === 'stopped' ? 0.35 : 0;
    if (dying) { head.position.y = 4.15 + smooth(c.t / 0.8) * 1.2; head.rotation.y = c.t * 14; }
    eye.color.set(c.mode === 'stopped' || dying ? '#4a3a18' : w.wound > 0.3 ? '#ffe060' : '#c07020');
    (bulb.material as THREE.MeshBasicMaterial).color.set(Math.sin(time * (c.mode === 'march' ? 6 : 20)) > 0 ? '#ff5030' : '#5a1810');
    key.rotation.z = w.key;
    soft.update(true, c.flash, time * (c.mode === 'stopped' ? 1.4 : 0.5));
  } };
}

// --- TESSELLATE ---
/** A bird that fits its neighbours: one side's bumps are the other's hollows. Unit square, middle at (0,0). */
function birdOutline(): [number, number][] {
  const side: [number, number][] = [[0, 0], [0.16, 0.05], [0.3, 0.2], [0.42, 0.24], [0.5, 0.06], [0.62, -0.05], [0.8, -0.07], [1, 0]];
  const end: [number, number][] = [[0, 0], [0.14, -0.1], [0.32, -0.16], [0.45, -0.02], [0.6, 0.14], [0.78, 0.15], [1, 0]];
  const o: [number, number][] = [];
  for (const [t, d] of side) o.push([t - 0.5, -0.5 + d]);
  for (const [t, d] of end.slice(1)) o.push([0.5 + d, t - 0.5]);
  for (const [t, d] of [...side].reverse().slice(1)) o.push([t - 0.5, 0.5 + d]);
  for (const [t, d] of [...end].reverse().slice(1, -1)) o.push([-0.5 + d, t - 0.5]);
  return o;
}
function clipHalf(o: [number, number][], s: 1 | -1): THREE.Shape {
  const out: [number, number][] = [];
  o.forEach((a, i) => {
    const b = o[(i + 1) % o.length], ia = a[0] * s >= 0, ib = b[0] * s >= 0;
    if (ia) out.push(a);
    if (ia !== ib) { const t = a[0] / (a[0] - b[0]); out.push([0, a[1] + (b[1] - a[1]) * t]); }
  });
  return new THREE.Shape(out.map(([x, y]) => new THREE.Vector2(x, y)));
}
function tessellate(c0: Champ): Model {
  const root = new THREE.Group(), T = c0.spec.tiles!, S = 2, o = birdOutline(), n = T.length;
  const wing = (s: 1 | -1) => new THREE.ExtrudeGeometry(clipHalf(o, s), { depth: 0.09, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).rotateX(-Math.PI / 2).scale(S, S, S).translate(0, -0.2, 0);
  const mat = std('#ffffff', 0.45, 0.05);
  const halves = ([1, -1] as const).map((s) => { const k = new THREE.InstancedMesh(wing(s), mat, n); k.castShadow = k.receiveShadow = true; k.frustumCulled = false; root.add(k); return k; });
  const eyes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' }), n);
  eyes.frustumCulled = false;
  root.add(eyes);
  const white = new THREE.Color('#f4ecdc'), black = new THREE.Color('#2a2838');
  T.forEach((t, i) => { for (const h of halves) h.setColorAt(i, t.white ? white : black); eyes.setColorAt(i, t.white ? black : white); });
  // (what's under where they were: a frame of brass, so you can see the way down)
  const brass = std('#b89048', 0.35, 0.8), g = c0.spec.tiles!, x0 = g[0].at.x - 1, z0 = g[0].at.z - 1, m = Math.round(Math.sqrt(n));
  void brass; void x0; void z0; void m;
  // The gold one
  const gold = std('#ffc030', 0.2, 0.7, { emissive: '#ff9a10', emissiveIntensity: 0.7 }), lead = group(root), lw = ([1, -1] as const).map((s) => { const k = put(lead, wing(s), gold); return k; });
  put(lead, new THREE.SphereGeometry(0.16, 12, 8), lit('#ffffff'), 0, 0.05, -0.55);
  const halo = put(lead, new THREE.TorusGeometry(1.35, 0.05, 6, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd060', transparent: true, opacity: 0.7 }));
  const trail: THREE.Vector3[] = [], at = T.map((t) => new THREE.Vector3(t.at.x, t.at.y, t.at.z)), yaw = T.map(() => 0);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), f = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1), was = new THREE.Vector3(), eye = new THREE.Vector3();
  return { root, update(c, dt, time) {
    const t = c.tess!, dying = c.state === 'dying', live = c.state === 'on';
    trail.unshift(new THREE.Vector3(t.lead.x, t.lead.y, t.lead.z));
    if (trail.length > 150) trail.length = 150;
    let k = 0;
    T.forEach((tile, i) => {
      const mine = tile.white === t.white, air = (live && c.gone.has(tile.group)) || false;
      was.copy(at[i]);
      let flap = 0;
      if (air) {
        // Behind the gold one, a stream of them
        const u = k++, s = trail[Math.min(trail.length - 1, 4 + Math.floor(u * 2.4))] ?? trail[0], w = 0.5 + 0.9 * (1 - Math.min(1, c.mode === 'dive' ? 0.6 : 0));
        p.set(s.x + Math.sin(i * 12.9) * w, s.y + Math.sin(i * 7.7 + time * 2) * 0.5, s.z + Math.cos(i * 4.3) * w);
        if (c.mode === 'settle') p.set(tile.at.x, tile.at.y + 5 * t.up * t.up, tile.at.z);
        at[i].lerp(p, Math.min(1, dt * (c.mode === 'settle' ? 6 + c.t * 9 : 7)));
        flap = Math.sin(time * 13 + i * 0.7) * 0.7 * (c.mode === 'settle' ? t.up : 1);
        const dx = at[i].x - was.x, dz = at[i].z - was.z;
        if (c.mode === 'settle') yaw[i] *= 1 - Math.min(1, dt * 7);
        else if (Math.hypot(dx, dz) > 0.004) { const want = Math.atan2(-dx, -dz), d = ((want - yaw[i] + Math.PI * 3) % (Math.PI * 2)) - Math.PI; yaw[i] += d * Math.min(1, dt * 8); }
      } else {
        p.set(tile.at.x, tile.at.y, tile.at.z);
        at[i].lerp(p, Math.min(1, dt * 14));
        yaw[i] *= 1 - Math.min(1, dt * 12);
        // About to go: it shivers, and its wings lift
        if (live && mine && c.mode === 'shiver') { const s = Math.min(1, c.t / 1.1); at[i].y = tile.at.y + Math.abs(Math.sin(time * 38 + i)) * 0.07 * s; flap = Math.abs(Math.sin(time * 24 + i * 2)) * 0.28 * s; }
      }
      e.set(0, yaw[i], 0);
      q.setFromEuler(e);
      halves.forEach((h, j) => { f.setFromAxisAngle(z, (j ? -1 : 1) * flap); M.compose(at[i], f.premultiply(q), one); h.setMatrixAt(i, M); });
      eye.set(0.12, 0.012, -0.62).applyQuaternion(q).add(at[i]);
      M.compose(eye, q, one);
      eyes.setMatrixAt(i, M);
    });
    for (const h of halves) h.instanceMatrix.needsUpdate = true;
    eyes.instanceMatrix.needsUpdate = true;
    lead.visible = c.state === 'on' ? c.parts[0].open || c.mode === 'rise' : dying;
    lead.position.set(t.lead.x, t.lead.y - (dying ? c.t * c.t * 3 : 0), t.lead.z);
    if (Math.hypot(t.vel.x, t.vel.z) > 0.5) lead.rotation.y = Math.atan2(-t.vel.x, -t.vel.z);
    if (dying) lead.rotation.y += dt * 18;
    lead.scale.setScalar(1.25 * (dying ? Math.max(0.01, 1 - c.t / CHAMP.dying) : 1));
    lw.forEach((w, j) => { w.rotation.z = (j ? -1 : 1) * Math.sin(time * 10) * 0.75; });
    halo.scale.setScalar(1 + 0.08 * Math.sin(time * 8));
    gold.emissive.set(c.flash > 0 ? '#ffffff' : '#ff9a10');
  } };
}

// --- BOBBIN ---
function bobbin(): Model {
  const root = new THREE.Group(), ball = group(root);
  const wire = std('#6a78ff', 0.3, 0.6, { emissive: '#4a50ff', emissiveIntensity: 0.6 }), pale = std('#e0e4ff', 0.3, 0.6, { emissive: '#8a90ff', emissiveIntensity: 0.6 }), soft = new Soft('#ff4a6a');
  const loops = Array.from({ length: 22 }, (_, i) => {
    const t = put(ball, new THREE.TorusGeometry(0.93 + (i % 5) * 0.018, 0.035 + (i % 3) * 0.008, 6, 48), i % 4 ? wire : pale);
    t.rotation.set(i * 1.37, i * 2.1, i * 0.77);
    return { t, axis: new THREE.Vector3(Math.sin(i * 5.1), Math.cos(i * 3.3), Math.sin(i * 1.7)).normalize() };
  });
  const core = put(root, new THREE.IcosahedronGeometry(0.62, 1), soft.mat);
  // Its loose end, flailing
  const end = Array.from({ length: 9 }, () => put(root, new THREE.CapsuleGeometry(0.045, 0.3, 4, 8), pale));
  const light = new THREE.PointLight('#7a80ff', 14, 10);
  root.add(light);
  // What it's laid
  const laid = Array.from({ length: 6 }, () => { const g = group(root); const m = new THREE.MeshBasicMaterial({ color: '#8a90ff', transparent: true }); const glow = new THREE.MeshBasicMaterial({ color: '#5a60ff', transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 6).rotateX(Math.PI / 2), m), b = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1).rotateX(-Math.PI / 2), glow); g.add(a, b); return { g, m, glow }; });
  const axis = new THREE.Vector3(), q = new THREE.Quaternion();
  let burst = 0, roll = 0;
  return { root, update(c, dt, time) {
    const b = c.bobbin!, dying = c.state === 'dying', knot = c.mode === 'knot' || dying;
    burst += ((knot ? 1 : 0) - burst) * Math.min(1, dt * 10);
    ball.position.set(c.pos.x, c.pos.y, c.pos.z);
    core.position.copy(ball.position);
    ball.scale.setScalar(b.size * (dying ? Math.max(0.01, 1 + c.t * 1.6) : 1));
    core.scale.setScalar(b.size * (dying ? Math.max(0.01, 1 - c.t / 1.4) : 0.85 + 0.12 * Math.sin(time * 11)));
    // Over and over, the way it's going
    const dx = b.to.x - b.from.x, dz = b.to.z - b.from.z, l = Math.hypot(dx, dz) || 1;
    axis.set(dz / l, 0, -dx / l);
    ball.quaternion.premultiply(q.setFromAxisAngle(axis, b.roll - roll));
    roll = b.roll;
    for (const o of loops) o.t.position.copy(o.axis).multiplyScalar(burst * 0.42 + Math.sin(time * 17 + o.axis.x * 9) * 0.02 * burst);
    wire.emissiveIntensity = c.flash > 0 ? 3 : c.mode === 'wind' ? 1.2 + throb(time, 30) * 0.5 : 0.5;
    wire.opacity = 1;
    soft.update(knot, c.flash, time);
    light.position.copy(ball.position);
    end.forEach((s, i) => { const a = time * 5 + i * 0.5, r = b.size * 1.02 + i * 0.28; s.visible = !dying; s.position.set(c.pos.x - (dx / l) * r + Math.sin(a) * 0.12 * i, c.pos.y + Math.sin(a * 0.8) * 0.14 * i, c.pos.z - (dz / l) * r + Math.cos(a) * 0.12 * i); s.rotation.set(Math.PI / 2 + Math.sin(a) * 0.5, Math.atan2(dx, dz), 0); });
    const shown = [...b.wires.map((w) => ({ a: w.a, b: w.b, t: w.t }))];
    if (c.mode === 'roll') shown.push({ a: { ...b.from, y: c.spec.at.y }, b: { ...c.pos, y: c.spec.at.y }, t: 0 });
    laid.forEach((g, i) => {
      const w = shown[shown.length - 1 - i];
      g.g.visible = !!w && !dying;
      if (!w) return;
      const len = Math.max(0.05, Math.hypot(w.b.x - w.a.x, w.b.z - w.a.z)), old = Math.max(0, 1 - Math.max(0, w.t - 11.5) / 1.5);
      g.g.position.set((w.a.x + w.b.x) / 2, c.spec.at.y + 0.1, (w.a.z + w.b.z) / 2);
      g.g.rotation.y = Math.atan2(w.b.x - w.a.x, w.b.z - w.a.z);
      g.g.scale.set(1, 1, len);
      g.m.opacity = old;
      g.m.color.set(Math.sin(time * 47 + i * 3) > 0.6 ? '#ffffff' : '#8a90ff');
      g.glow.opacity = old * (0.2 + 0.1 * Math.sin(time * 21 + i));
    });
  } };
}

// --- THE CURSOR ---
function cursor(): Model {
  const root = new THREE.Group(), arrow = group(root), glass = group(root);
  const white = std('#ffffff', 0.35, 0, { emissive: '#ffffff', emissiveIntensity: 0.25 }), black = std('#0a0a10', 0.5, 0.1), soft = new Soft('#ffb030'), sand = lit('#ffcf70');
  // The arrow, its point at the origin, standing up from it
  const P: [number, number][] = [[0, 0], [0, 16.5], [3.8, 12.9], [6.2, 18.6], [8.6, 17.5], [6.2, 12], [11.3, 12]];
  const shape = (grow: number) => { const cx = 4, cy = 11, s = 0.3; return new THREE.Shape(P.map(([x, y]) => { const d = Math.hypot(x - cx, y - cy), k = 1 + grow / d; return new THREE.Vector2((cx + (x - cx) * k) * s, (cy + (y - cy) * k) * s); })); };
  put(arrow, new THREE.ExtrudeGeometry(shape(0), { depth: 0.6, bevelEnabled: false }).translate(0, 0, -0.3), white);
  put(arrow, new THREE.ExtrudeGeometry(shape(0.9), { depth: 0.42, bevelEnabled: false }).translate(0, 0, -0.21), black);
  // The hourglass
  const cone = (up: boolean) => new THREE.LatheGeometry([[0.12, 0], [0.5, 0.35], [1.0, 0.95], [1.05, 1.5]].map(([x, y]) => new THREE.Vector2(x, up ? y : -y)), 28);
  const clear = new THREE.MeshStandardMaterial({ color: '#c8e4ff', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
  put(glass, cone(true), clear); put(glass, cone(false), clear);
  for (const y of [-1.6, 1.6]) put(glass, new THREE.CylinderGeometry(1.35, 1.35, 0.22, 28), black, 0, y, 0);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; put(glass, new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8), white, Math.sin(a) * 1.2, 0, Math.cos(a) * 1.2); }
  const top = put(glass, new THREE.ConeGeometry(0.85, 1.1, 24).rotateX(Math.PI), soft.mat, 0, 0.7, 0), pile = put(glass, new THREE.ConeGeometry(0.95, 0.9, 24), soft.mat, 0, -1.0, 0);
  const pour = put(glass, new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), sand, 0, -0.5, 0);
  // Its box, and what it's asking
  const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([0, 1, 2, 3].map((i) => new THREE.Vector3(i === 1 || i === 2 ? 0.5 : -0.5, 0, i > 1 ? 0.5 : -0.5))), new THREE.LineBasicMaterial({ color: '#9ad0ff' }));
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3a80ff', transparent: true, opacity: 0.25, depthWrite: false }));
  root.add(line, fill);
  const ask = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.4), new THREE.MeshBasicMaterial({ map: picture(440, 240, (g) => {
    g.fillStyle = '#c4c8d0'; g.fillRect(0, 0, 440, 240); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 440, 4); g.fillRect(0, 0, 4, 240);
    g.fillStyle = '#1a3aa0'; g.fillRect(6, 6, 428, 38); g.fillStyle = '#ffffff'; g.font = 'bold 22px monospace'; g.fillText('DELETE', 16, 33); g.fillText('X', 410, 33);
    g.fillStyle = '#101018'; g.font = 'bold 26px monospace'; g.textAlign = 'center'; g.fillText('DELETE ULTRAGUY?', 220, 104);
    for (const [x, s] of [[70, 'YES'], [240, 'YES']] as const) { g.fillStyle = '#e4e6ea'; g.fillRect(x, 150, 130, 50); g.strokeStyle = '#50545c'; g.lineWidth = 3; g.strokeRect(x, 150, 130, 50); g.fillStyle = '#101018'; g.fillText(s, x + 65, 184); }
  }), side: THREE.DoubleSide }));
  root.add(ask);
  const panels = new PanelMeshes(root);
  let show = 0;
  return { root, update(c, dt, time) {
    const k = c.cursor!, dying = c.state === 'dying', busy = c.mode === 'busy' || dying;
    show += ((busy ? 1 : 0) - show) * Math.min(1, dt * 9);
    arrow.visible = show < 0.95;
    glass.visible = show > 0.05;
    arrow.scale.setScalar(Math.max(0.01, 1 - show));
    glass.scale.setScalar(Math.max(0.01, show * (dying ? 1 + Math.sin(c.t * 50) * 0.06 * c.t : 1)));
    arrow.position.set(c.pos.x, c.pos.y - k.down * 0.2, c.pos.z);
    // It leans the way it's going, like it's being dragged about
    const lean = c.mode === 'over' ? 0.35 : k.down * -0.2;
    arrow.rotation.set(lean, Math.sin(time * 0.8) * 0.25, 0.16);
    glass.position.set(c.pos.x, c.pos.y + 0.2 + Math.sin(time * 2) * 0.12, c.pos.z);
    const turn = Math.floor(c.t / 1.5), e = smooth(Math.min(1, (c.t % 1.5) / 0.4));
    glass.rotation.z = (turn + e - 1) * Math.PI;
    glass.rotation.y = time * 0.7;
    const left = 1 - Math.min(1, (c.t % 1.5) / 1.4);
    top.scale.setScalar(0.25 + 0.75 * left);
    pile.scale.setScalar(1 - 0.75 * left);
    pour.visible = left > 0.05;
    soft.update(busy, c.flash, time);
    const b = k.box;
    line.visible = fill.visible = !!b && !dying;
    ask.visible = c.mode === 'delete' && !!b;
    if (b) {
      const mx = (b.a.x + b.b.x) / 2, mz = (b.a.z + b.b.z) / 2, sx = Math.max(0.05, Math.abs(b.b.x - b.a.x)), sz = Math.max(0.05, Math.abs(b.b.z - b.a.z));
      line.position.set(mx, c.spec.at.y + 0.09, mz);
      fill.position.set(mx, c.spec.at.y + 0.05, mz);
      line.scale.set(sx, 1, sz);
      fill.scale.set(sx, 1, sz);
      ask.position.set(mx, c.spec.at.y + 4.4, mz);
      ask.rotation.y = Math.atan2(cam.x - mx, cam.z - mz);
    }
    panels.sync(dying ? [] : c.panels, time);
  } };
}
// --- REJECTED ---
function stamp(): Model {
  const root = new THREE.Group(), R = STAMP.radius;
  const wood = std('#8a5a34', 0.45, 0.1), brass = std('#e8c070', 0.25, 0.9), iron = std('#2c3036', 0.5, 0.8), soft = new Soft('#ff3a4a');
  /** What it prints: its word in a ring, worn. */
  const ink = picture(512, 512, (g) => {
    g.clearRect(0, 0, 512, 512);
    g.strokeStyle = g.fillStyle = '#e8203a';
    g.lineWidth = 18;
    g.beginPath(); g.arc(256, 256, 236, 0, 7); g.stroke();
    g.lineWidth = 6;
    g.beginPath(); g.arc(256, 256, 206, 0, 7); g.stroke();
    g.save(); g.translate(256, 256); g.rotate(-0.24);
    g.fillRect(-250, -62, 500, 124);
    g.globalCompositeOperation = 'destination-out';
    g.font = 'bold 84px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('REJECTED', 0, 6);
    g.restore();
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) g.fillRect((i * 197) % 512, (i * 331) % 512, 2 + (i % 5) * 2, 2 + (i % 3) * 2);
  });
  const make = () => {
    const g = group(root);
    // Its rubber, its block, its collar, its handle
    put(g, new THREE.CylinderGeometry(R, R, 0.34, 48), soft.mat, 0, 0.17, 0);
    const face = put(g, new THREE.CircleGeometry(R * 0.98, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: ink, transparent: true, color: '#5a0c16' }), 0, -0.01, 0);
    face.castShadow = false;
    put(g, new THREE.CylinderGeometry(R * 1.04, R * 1.08, 0.5, 48), brass, 0, 0.58, 0);
    put(g, new THREE.LatheGeometry([[0, 0], [R * 1.0, 0], [R * 0.96, 0.5], [R * 0.5, 0.95], [R * 0.3, 1.5], [R * 0.27, 2.2], [R * 0.46, 2.8], [R * 0.5, 3.4], [R * 0.36, 3.9], [0, 4.1]].map(([x, y]) => new THREE.Vector2(x, y)), 40), wood, 0, 0.82, 0);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; put(g, new THREE.SphereGeometry(0.1, 8, 6), iron, Math.sin(a) * R * 1.07, 0.58, Math.cos(a) * R * 1.07); }
    put(g, new THREE.TorusGeometry(R * 0.31, 0.09, 8, 28).rotateX(Math.PI / 2), brass, 0, 2.6, 0);
    return g;
  };
  const main = make(), other = make();
  // The arm it's on: sleeves, one in another, up into the dark; a carriage over
  const arm = group(root), sleeves = [0.34, 0.46, 0.6].map((r) => put(arm, new THREE.CylinderGeometry(r, r, 1, 20), r > 0.5 ? iron : brass));
  const car = put(root, new RoundedBoxGeometry(2.6, 0.9, 2.6, 3, 0.15), iron);
  const rails = [-1, 1].map((s) => put(root, new THREE.BoxGeometry(40, 0.3, 0.3), iron, 0, 0, s));
  // What it's stamped
  const prints = Array.from({ length: 6 }, () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ink, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.renderOrder = 2;
    root.add(m);
    return m;
  });
  let count = 0;
  const up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
  return { root, update(c, dt, time) {
    const w = c.stamp!, dying = c.state === 'dying', y0 = c.spec.at.y, top = y0 + 19, t = w.through;
    // (Through a viewport it's squeezed: in one end, thin; out of the other, and out it pops)
    const sq = t ? 0.32 : 1;
    main.position.set(c.pos.x, t ? y0 - 2.6 : c.pos.y + (dying ? Math.sin(c.t * 50) * 0.08 : 0), c.pos.z);
    main.scale.set(sq, 1, sq);
    main.rotation.y = Math.sin(time * 0.9) * 0.15;
    if (dying && !t) { main.position.y = Math.max(y0 + 0.4, c.pos.y - c.t * c.t * 14); main.rotation.z = Math.min(1.35, c.t * 1.2); } else main.rotation.z = 0;
    other.visible = !!t;
    if (t) {
      const out = smooth((c.t) * 7);
      n.set(t.n.x, t.n.y, t.n.z);
      // (Its rubber's its foot: foot first, out of it)
      other.quaternion.setFromUnitVectors(up, n.clone().negate());
      const reach = 1.5 * out + (c.mode === 'stuck' ? Math.sin(time * 22) * 0.05 : 0);
      other.position.set(t.out.x, t.out.y, t.out.z).addScaledVector(n, reach);
      other.scale.setScalar(0.62 * (0.5 + out * 0.5));
    }
    soft.update(!!t || dying, c.flash, time);
    const y1 = main.position.y + 4.6, l = Math.max(0.5, top - y1);
    sleeves.forEach((m, i) => { m.scale.y = l * (1 - i * 0.3); m.position.set(c.pos.x, top - (l * (1 - i * 0.3)) / 2, c.pos.z); });
    car.position.set(c.pos.x, top, c.pos.z);
    rails.forEach((r, i) => r.position.set(0, top + 0.6, c.pos.z + (i ? 1 : -1)));
    if (w.prints < count) count = 0;
    if (w.prints > count) {
      count = w.prints;
      const p = prints[count % prints.length];
      p.position.set(w.print.x, y0 + 0.035, w.print.z);
      p.rotation.y = count * 1.7;
      (p.material as THREE.MeshBasicMaterial).opacity = 0.9;
    }
    for (const p of prints) { const m = p.material as THREE.MeshBasicMaterial; m.opacity = Math.max(0, m.opacity - dt * 0.11); p.visible = m.opacity > 0.01; }
  } };
}
const cam = new THREE.Vector3();

const MODELS: Record<ChampKind, (c: Champ) => Model> = { wrecker, snips, index, ringer, zfight, windup, tessellate, bobbin, cursor, stamp };
/** What bars the way for each: its colour. */
const BAR: Record<ChampKind, string> = { wrecker: '#ffb020', snips: '#ff5a6a', index: '#ffcf6a', ringer: '#9ae0d8', zfight: '#ff40d0', windup: '#ffb020', tessellate: '#c0b0ff', bobbin: '#8a90ff', cursor: '#4a90ff', stamp: '#ff3a4a' };

const ZONE_V = /* glsl */ `varying vec2 vP; uniform vec2 size; void main(){ vP = position.xy * 2.0 * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const ZONE_F = /* glsl */ `
  uniform vec2 size; uniform float k, live, disc, time; uniform vec3 colour; varying vec2 vP;
  void main(){
    float d, r;
    if (disc > 0.5) { r = length(vP) / size.x; if (r > 1.0) discard; d = (1.0 - r) * size.x; }
    else { vec2 q = size - abs(vP); d = min(q.x, q.y); r = disc < -0.5 ? 0.0 : (vP.y / size.y) * 0.5 + 0.5; }
    float edge = smoothstep(0.16, 0.04, d);
    float filled = step(r, k);
    float hatch = smoothstep(0.1, 0.0, abs(fract((vP.x + vP.y) * 0.7 - time * 0.8) - 0.5) - 0.2);
    float a = edge * 0.95 + (0.10 + hatch * 0.14) + filled * 0.28 + live * 0.5;
    gl_FragColor = vec4(mix(colour, vec3(1.0), live * 0.5 + edge * 0.15), min(a, 0.95));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const BAR_F = /* glsl */ `
  uniform float time, show; uniform vec3 colour; uniform vec2 size; varying vec2 vP;
  void main(){
    vec2 p = vP; float y = p.y + size.y;
    vec2 g = abs(fract(p / 1.2) - 0.5);
    float line = smoothstep(0.44, 0.5, max(g.x, g.y));
    float slash = smoothstep(0.12, 0.0, abs(fract((p.x + p.y) * 0.22 - time * 0.25) - 0.5) - 0.12);
    float low = exp(-y * 0.45);
    float a = (line * 0.4 + slash * 0.22 + low * 0.35 + 0.05) * show * smoothstep(size.y * 2.0, size.y * 1.1, y);
    gl_FragColor = vec4(colour * (0.8 + low * 0.5), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class ChampionMeshes {
  private readonly group = new THREE.Group();
  private readonly model: Model;
  private readonly zones: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  private readonly rings: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly bars: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; shut: boolean }[] = [];
  private up = 1;
  private shut = 0;
  private gone = 0;

  constructor(parent: THREE.Object3D, private readonly c: Champ) {
    parent.add(this.group);
    this.model = MODELS[c.spec.kind](c);
    this.group.add(this.model.root);
    for (const b of c.spec.way) this.bar(b, false);
    for (const b of c.spec.shut ?? []) this.bar(b, true);
  }

  /** A box that's in the way: a lit lattice on each of its broad sides. */
  private bar(b: Box, shut: boolean): void {
    const w = b.max.x - b.min.x, d = b.max.z - b.min.z, h = Math.min(10, b.max.y - b.min.y), col = new THREE.Color(BAR[this.c.spec.kind]);
    const foot = Math.max(b.min.y, this.c.spec.at.y);
    const face = (len: number, x: number, z: number, yaw: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, show: { value: 1 }, colour: { value: col }, size: { value: new THREE.Vector2(len / 2, h / 2) } }, vertexShader: ZONE_V, fragmentShader: BAR_F }));
      m.scale.set(len, h, 1);
      m.position.set(x, foot + h / 2, z);
      m.rotation.y = yaw;
      m.renderOrder = 4;
      this.group.add(m);
      this.bars.push({ mesh: m, shut });
    };
    const mx = (b.min.x + b.max.x) / 2, mz = (b.min.z + b.max.z) / 2;
    if (Math.min(w, d) < 1.2) { if (w > d) face(w, mx, mz, 0); else face(d, mx, mz, Math.PI / 2); return; }
    face(w, mx, b.min.z, 0); face(w, mx, b.max.z, 0); face(d, b.min.x, mz, Math.PI / 2); face(d, b.max.x, mz, Math.PI / 2);
  }

  update(dt: number, time: number, camera: THREE.Vector3): void {
    const c = this.c;
    cam.copy(camera);
    const near = Math.hypot(camera.x - c.spec.at.x, camera.z - c.spec.at.z) < 140;
    this.group.visible = near;
    if (!near) return;
    this.model.root.visible = c.state !== 'done' || c.spec.kind === 'tessellate';
    if (this.model.root.visible) this.model.update(c, dt, time);
    if (c.state === 'dying') this.gone += dt; else this.gone = 0;
    const barred = c.state === 'waiting' || c.state === 'on';
    this.up += ((barred ? 1 : 0) - this.up) * Math.min(1, dt * 3);
    this.shut += ((c.state === 'on' ? 1 : 0) - this.shut) * Math.min(1, dt * 5);
    for (const b of this.bars) {
      const k = b.shut ? this.shut : this.up;
      b.mesh.visible = k > 0.02;
      b.mesh.material.uniforms.time.value = time;
      b.mesh.material.uniforms.show.value = k;
    }
    // What's about to land, on the floor
    while (this.zones.length < c.zones.length) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { size: { value: new THREE.Vector2(1, 1) }, k: { value: 0 }, live: { value: 0 }, disc: { value: 0 }, time: { value: 0 }, colour: { value: new THREE.Color() } }, vertexShader: ZONE_V, fragmentShader: ZONE_F }));
      m.rotation.order = 'YXZ';
      m.frustumCulled = false;
      m.renderOrder = 3;
      this.group.add(m);
      this.zones.push(m);
    }
    this.zones.forEach((m, i) => {
      const z = c.zones[i];
      m.visible = !!z;
      if (!z) return;
      const u = m.material.uniforms;
      m.position.set(z.at.x, z.at.y + 0.06 + i * 0.004, z.at.z);
      m.rotation.set(-Math.PI / 2, z.yaw + Math.PI, 0);
      m.scale.set(z.hw * 2, z.hl * 2, 1);
      u.size.value.set(z.hw, z.hl);
      u.disc.value = z.shape === 'disc' ? 1 : 0;
      u.k.value = Math.min(1, z.t / z.warn);
      u.live.value = z.t >= z.warn && !z.mark ? 1 : 0;
      u.time.value = time;
      u.colour.value.set(z.colour);
    });
    // The rings: a low wall of light rolling out (as high as you've to jump)
    while (this.rings.length < c.waves.length) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.6, 72, 1, true).translate(0, 0.3, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
      m.frustumCulled = false;
      m.renderOrder = 4;
      this.group.add(m);
      this.rings.push(m);
    }
    this.rings.forEach((m, i) => {
      const w = c.waves[i];
      m.visible = !!w;
      if (!w) return;
      m.position.set(w.at.x, w.at.y + 0.02, w.at.z);
      m.scale.set(w.r, 1, w.r);
      m.material.color.set(w.colour);
      m.material.opacity = 0.75 * Math.min(1, (w.reach - w.r) / 2.5);
    });
  }
}
