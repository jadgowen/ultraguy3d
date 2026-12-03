// Rivet and Pip, built in detail, and brought to life.
//   RIVET: Rivet's own teal, a barrel of a body with riveted seams, a grease-stained work apron and a tool belt
//     (pouches, a wrench hanging off it), a power pack on his back with its charge glowing, jointed arms with
//     three-fingered hands, a concertina neck, and a head with two lens eyes in barrels (lids that blink, brows
//     that lift when he talks), a speaker-grille jaw that moves as he speaks, dials for ears, his red cap with
//     a pair of welding goggles pushed up on it, and an antenna, its tip blinking.
//   PIP: a round teal drone. A lighter dome over a darker belly, a seam round its middle, a dark glass face with
//     two glowing eyes (they blink, and squint happily as it talks) and a little mouth, two antennae that
//     wobble, swept fins that flutter, nav lights, and a thruster underneath.
// Both face -Z. `animateRivet` / `animatePip` move them each frame: Rivet tinkers at his bench, turns his
// hands to you while he fits something, gestures and works his jaw as he talks; both blink.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
const glow = (color: string, k = 1.2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k });

function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function group(parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** The apron: worn canvas, a pocket with a pencil in it, grease where he wipes his hands. */
function apronTexture(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#efe4c4';
    g.fillRect(0, 0, w, h);
    let s = 5;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 300; i++) {
      g.fillStyle = `rgba(120,100,60,${0.04 + r() * 0.06})`;
      g.fillRect(r() * w, r() * h, 1, 2 + r() * 3);
    }
    // Grease: smears low down, either side, where his hands go
    for (const [x, y, rx, ry] of [[22, 100, 14, 9], [104, 96, 12, 10], [36, 112, 10, 6], [70, 120, 18, 5]]) {
      const gr = g.createRadialGradient(x, y, 1, x, y, rx);
      gr.addColorStop(0, 'rgba(50,40,30,0.55)');
      gr.addColorStop(1, 'rgba(50,40,30,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(x, y, rx, ry, 0.3, 0, Math.PI * 2);
      g.fill();
    }
    // The pocket, stitched, a pencil in it
    g.strokeStyle = '#b8a880';
    g.setLineDash([3, 2]);
    g.lineWidth = 2;
    g.strokeRect(40, 62, 48, 34);
    g.setLineDash([]);
    g.fillStyle = '#e8b230';
    g.fillRect(74, 48, 5, 22);
    g.fillStyle = '#3a3a3a';
    g.fillRect(74, 46, 5, 3);
    // The hem
    g.fillStyle = '#c8b890';
    g.fillRect(0, h - 5, w, 5);
    g.fillRect(0, 0, w, 3);
  });
}

/** The R on his cap. */
function capBadge(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(w / 2, h / 2, 28, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#d83a3a';
    g.font = 'bold 40px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('R', w / 2, h / 2 + 3);
  });
}

// --- Rivet ---

interface Arm {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  hand: THREE.Group;
  fingers: THREE.Group[];
}

export interface RivetRig {
  root: THREE.Group;
  head: THREE.Group;
  torso: THREE.Group;
  /** Left (his: at +x) and right. */
  arms: [Arm, Arm];
  jaw: THREE.Group;
  mouthGlow: THREE.MeshStandardMaterial;
  /** Each eye's lids: top and bottom (scaled from a sliver, open, to covering the lens). */
  lids: THREE.Mesh[];
  brows: THREE.Mesh[];
  tip: THREE.MeshStandardMaterial;
  charge: THREE.MeshStandardMaterial;
  /** Animation state. */
  s: { blinkAt: number; blink: number; talk: number; tinker: number; fit: number };
}

export function rivet(): RivetRig {
  const root = new THREE.Group();
  const teal = mat('#3aa0a0', { metalness: 0.35, roughness: 0.45 });
  const tealLight = mat('#4cb8b4', { metalness: 0.3, roughness: 0.4 });
  const dark = mat('#1f5c58', { metalness: 0.4, roughness: 0.5 });
  const steel = mat('#9aa3ad', { metalness: 0.8, roughness: 0.3 });
  const rubber = mat('#2a2a2e', { roughness: 0.9 });
  const leather = mat('#6a4428', { roughness: 0.8 });
  const brass = mat('#d8b050', { metalness: 0.8, roughness: 0.3 });

  // Legs: short and sturdy, rubber-soled boots with steel toe caps
  for (const x of [-0.2, 0.2]) {
    add(root, new RoundedBoxGeometry(0.27, 0.13, 0.42, 2, 0.04), rubber, x, 0.065, -0.05);
    add(root, new RoundedBoxGeometry(0.24, 0.07, 0.12, 2, 0.03), steel, x, 0.1, -0.21);
    add(root, new THREE.CylinderGeometry(0.1, 0.12, 0.26, 12), dark, x, 0.25, 0);
    add(root, new THREE.SphereGeometry(0.11, 12, 8), steel, x, 0.38, 0);
  }

  // The body: a barrel, riveted seams round it, belt, apron, a pack on his back
  const torso = group(root);
  const profile = [[0, 0.4], [0.45, 0.4], [0.49, 0.48], [0.51, 0.7], [0.49, 0.98], [0.43, 1.14], [0.3, 1.22], [0, 1.24]].map(([r, y]) => new THREE.Vector2(r, y));
  add(torso, new THREE.LatheGeometry(profile, 28), teal);
  const rivetGeo = new THREE.SphereGeometry(0.016, 6, 4);
  for (const [y, rr] of [[0.6, 0.508], [1.02, 0.478]]) {
    const band = add(torso, new THREE.TorusGeometry(rr, 0.014, 6, 40), dark, 0, y, 0, false);
    band.rotation.x = Math.PI / 2;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      add(torso, rivetGeo, steel, Math.sin(a) * (rr + 0.006), y + 0.03, Math.cos(a) * (rr + 0.006), false);
    }
  }
  // The belt: leather, a brass buckle, pouches, a wrench hanging off it
  add(torso, new THREE.CylinderGeometry(0.505, 0.5, 0.09, 28), leather, 0, 0.47, 0);
  add(torso, new RoundedBoxGeometry(0.13, 0.1, 0.03, 2, 0.01), brass, 0, 0.47, -0.505);
  for (const a of [0.9, 2.3, -1.3]) {
    const pouch = add(torso, new RoundedBoxGeometry(0.16, 0.18, 0.08, 2, 0.02), leather, Math.sin(a) * 0.53, 0.43, Math.cos(a) * 0.53);
    pouch.rotation.y = a;
  }
  const wrench = group(torso, -0.48, 0.36, -0.2);
  wrench.rotation.set(0, -1.2, 0.15);
  add(wrench, new THREE.BoxGeometry(0.04, 0.3, 0.015), steel, 0, -0.08, 0);
  const jawRing = add(wrench, new THREE.TorusGeometry(0.04, 0.015, 6, 12, Math.PI * 1.5), steel, 0, 0.09, 0);
  jawRing.rotation.z = Math.PI * 0.25;
  // The apron, wrapped round his front, its straps up over his chest, his bolt badge
  const apron = add(
    torso,
    new THREE.CylinderGeometry(0.522, 0.528, 0.6, 20, 1, true, Math.PI - 0.95, 1.9),
    new THREE.MeshStandardMaterial({ map: apronTexture(), roughness: 0.95, side: THREE.DoubleSide }),
    0, 0.8, 0,
  );
  apron.castShadow = false;
  for (const s of [-1, 1]) {
    const strap = add(torso, new THREE.BoxGeometry(0.06, 0.2, 0.012), mat('#d8ccaa', { roughness: 0.95 }), s * 0.2, 1.17, -0.4);
    strap.rotation.x = -0.6;
  }
  const badge = add(torso, new THREE.CylinderGeometry(0.075, 0.075, 0.025, 6), brass, 0.18, 0.98, -0.5);
  badge.rotation.x = Math.PI / 2;
  // His power pack: vents, and a charge meter glowing
  const pack = group(torso, 0, 0.82, 0.46);
  add(pack, new RoundedBoxGeometry(0.5, 0.48, 0.2, 2, 0.04), dark);
  for (let i = 0; i < 4; i++) add(pack, new THREE.BoxGeometry(0.28, 0.02, 0.01), rubber, -0.06, 0.14 - i * 0.06, 0.102, false);
  add(pack, new THREE.BoxGeometry(0.06, 0.32, 0.01), rubber, 0.17, 0, 0.102, false);
  const charge = glow('#5aff8a', 1.3);
  add(pack, new THREE.BoxGeometry(0.04, 0.28, 0.012), charge, 0.17, 0, 0.106, false);
  for (const x of [-0.18, 0.18]) add(pack, new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), steel, x, 0.3, 0); // its terminals

  // Arms: a ball at the shoulder, the upper arm, a ball at the elbow, the forearm, a hand of three fingers and a thumb
  const arm = (s: number): Arm => {
    const shoulder = group(root, s * 0.5, 1.1, 0);
    add(shoulder, new THREE.SphereGeometry(0.14, 14, 10), dark);
    add(shoulder, new THREE.CylinderGeometry(0.085, 0.075, 0.28, 12), teal, 0, -0.17, 0);
    add(shoulder, new THREE.TorusGeometry(0.08, 0.012, 6, 16), dark, 0, -0.08, 0, false).rotation.x = Math.PI / 2;
    const elbow = group(shoulder, 0, -0.33, 0);
    add(elbow, new THREE.SphereGeometry(0.085, 12, 8), steel);
    add(elbow, new THREE.CylinderGeometry(0.08, 0.065, 0.25, 12), tealLight, 0, -0.14, 0);
    add(elbow, new THREE.CylinderGeometry(0.072, 0.072, 0.04, 12), dark, 0, -0.27, 0); // the cuff
    const hand = group(elbow, 0, -0.31, 0);
    add(hand, new RoundedBoxGeometry(0.13, 0.11, 0.08, 2, 0.025), dark);
    const fingers: THREE.Group[] = [];
    for (const [x, z] of [[-0.04, -0.02], [0, -0.025], [0.04, -0.02]]) {
      const f = group(hand, x * s, -0.055, z);
      add(f, new RoundedBoxGeometry(0.03, 0.06, 0.035, 1, 0.012), steel, 0, -0.03, 0);
      add(f, new RoundedBoxGeometry(0.028, 0.05, 0.032, 1, 0.012), steel, 0, -0.085, -0.006);
      fingers.push(f);
    }
    const thumb = group(hand, -s * 0.07, -0.02, -0.02);
    thumb.rotation.z = s * 0.6;
    add(thumb, new RoundedBoxGeometry(0.03, 0.07, 0.035, 1, 0.012), steel, 0, -0.035, 0);
    shoulder.rotation.z = s * 0.25;
    return { shoulder, elbow, hand, fingers };
  };
  const arms: [Arm, Arm] = [arm(1), arm(-1)];

  // The neck: a concertina
  for (let i = 0; i < 3; i++) {
    const ring = add(root, new THREE.TorusGeometry(0.1 - i * 0.008, 0.025, 6, 16), dark, 0, 1.25 + i * 0.045, 0);
    ring.rotation.x = Math.PI / 2;
  }

  // The head
  const head = group(root, 0, 1.45, 0);
  add(head, new RoundedBoxGeometry(0.62, 0.46, 0.52, 3, 0.07), teal);
  add(head, new RoundedBoxGeometry(0.54, 0.34, 0.03, 2, 0.012), dark, 0, -0.01, -0.253); // the faceplate
  for (const [x, y] of [[-0.24, 0.13], [0.24, 0.13], [-0.24, -0.15], [0.24, -0.15]]) add(head, rivetGeo, steel, x, y, -0.272, false);
  // Eyes: lenses in barrels, an iris, a glint; lids above and below; brows
  const lens = glow('#ffb030', 1.4);
  const lids: THREE.Mesh[] = [];
  const brows: THREE.Mesh[] = [];
  // (a half disc hung from its top: scaled down it folds up into the rim)
  const lidGeo = new THREE.CircleGeometry(0.105, 18, 0, Math.PI).translate(0, -0.105, 0);
  for (const x of [-0.15, 0.15]) {
    const eye = group(head, x, 0.03, -0.27);
    const barrel = add(eye, new THREE.CylinderGeometry(0.11, 0.115, 0.07, 18), dark);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = -0.02;
    add(eye, new THREE.TorusGeometry(0.105, 0.022, 8, 20), steel, 0, 0, -0.055, false);
    const l = add(eye, new THREE.CircleGeometry(0.09, 20), lens, 0, 0, -0.058, false);
    l.rotation.y = Math.PI;
    const iris = add(eye, new THREE.RingGeometry(0.03, 0.05, 20), new THREE.MeshBasicMaterial({ color: '#7a3a00' }), 0, 0, -0.06, false);
    iris.rotation.y = Math.PI;
    const glint = add(eye, new THREE.CircleGeometry(0.018, 8), new THREE.MeshBasicMaterial({ color: '#fff8e0' }), 0.03, 0.035, -0.062, false);
    glint.rotation.y = Math.PI;
    for (const up of [1, -1]) {
      const lid = add(eye, lidGeo, dark, 0, up * 0.105, -0.066, false);
      lid.rotation.set(0, Math.PI, up > 0 ? 0 : Math.PI);
      lid.visible = false;
      lid.material = new THREE.MeshStandardMaterial({ color: '#1f5c58', metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide });
      lids.push(lid);
    }
    const brow = add(head, new RoundedBoxGeometry(0.17, 0.035, 0.03, 1, 0.012), dark, x, 0.17, -0.28);
    brow.rotation.z = x > 0 ? -0.12 : 0.12;
    brows.push(brow);
  }
  // The jaw: a speaker grille that drops as he talks, a warm glow behind it
  const mouthGlow = glow('#ff8a3a', 0.3);
  add(head, new THREE.BoxGeometry(0.28, 0.07, 0.02), mouthGlow, 0, -0.14, -0.262, false);
  const jaw = group(head, 0, -0.14, -0.275);
  add(jaw, new RoundedBoxGeometry(0.32, 0.08, 0.03, 1, 0.012), steel);
  for (let i = 0; i < 4; i++) add(jaw, new THREE.BoxGeometry(0.26, 0.008, 0.01), rubber, 0, -0.027 + i * 0.018, -0.016, false);
  // Ears: dials either side, a knob, a lit ring
  for (const s of [-1, 1]) {
    const ear = add(head, new THREE.CylinderGeometry(0.085, 0.085, 0.06, 18), dark, s * 0.33, 0, 0);
    ear.rotation.z = Math.PI / 2;
    const ring = add(head, new THREE.TorusGeometry(0.06, 0.01, 6, 18), glow('#5fe0ff', 0.8), s * 0.362, 0, 0, false);
    ring.rotation.y = Math.PI / 2;
    const knob = add(head, new THREE.CylinderGeometry(0.03, 0.03, 0.04, 8), steel, s * 0.38, 0, 0);
    knob.rotation.z = Math.PI / 2;
  }
  // The cap: red, its brim, the R badge; welding goggles pushed up on it; the antenna, its tip blinking
  const red = mat('#d83a3a', { roughness: 0.6 });
  const cap = add(head, new THREE.SphereGeometry(0.34, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), red, 0, 0.2, 0);
  cap.scale.set(1, 0.62, 0.9);
  add(head, new RoundedBoxGeometry(0.52, 0.03, 0.28, 2, 0.012), mat('#b82a2a'), 0, 0.215, -0.37);
  const button = add(head, new THREE.SphereGeometry(0.035, 8, 6), mat('#b82a2a'), 0, 0.41, 0);
  button.scale.y = 0.6;
  const badgeR = add(head, new THREE.CircleGeometry(0.06, 20), new THREE.MeshStandardMaterial({ map: capBadge(), roughness: 0.7 }), -0.16, 0.31, -0.225, false);
  badgeR.rotation.set(-0.5, Math.PI + 0.45, 0);
  const strap = add(head, new THREE.TorusGeometry(0.338, 0.018, 6, 32), rubber, 0, 0.255, 0, false);
  strap.rotation.x = Math.PI / 2;
  strap.scale.set(1, 0.9, 1);
  const goggles = group(head, 0.08, 0.33, -0.245);
  goggles.rotation.x = -0.6;
  for (const x of [-0.07, 0.07]) {
    const cup = add(goggles, new THREE.CylinderGeometry(0.055, 0.06, 0.05, 14), rubber, x, 0, 0);
    cup.rotation.x = Math.PI / 2;
    const glass = add(goggles, new THREE.CircleGeometry(0.045, 14), mat('#3a6a30', { metalness: 0.6, roughness: 0.1, emissive: '#1a3a10', emissiveIntensity: 0.4 }), x, 0, -0.026, false);
    glass.rotation.y = Math.PI;
  }
  add(goggles, new THREE.BoxGeometry(0.04, 0.015, 0.02), rubber, 0, 0, 0);
  add(head, new THREE.CylinderGeometry(0.014, 0.014, 0.36, 6), dark, 0.1, 0.55, 0.05);
  add(head, new THREE.CylinderGeometry(0.06, 0.06, 0.05, 6), steel, 0.1, 0.42, 0.05);
  const tip = glow('#ff4a3a', 1.5);
  add(head, new THREE.SphereGeometry(0.035, 10, 8), tip, 0.1, 0.75, 0.05, false);

  return { root, head, torso, arms, jaw, mouthGlow, lids, brows, tip, charge, s: { blinkAt: 2 + Math.random() * 3, blink: 0, talk: 0, tinker: 1, fit: 0 } };
}

const ease = (v: number, to: number, k: number) => v + (to - v) * k;

/** Rivet, each frame. `clock`: seconds, running even while a conversation holds the action. */
export function animateRivet(r: RivetRig, clock: number, dt: number, o: { talking: boolean; fitting: boolean }): void {
  const s = r.s;
  const k = Math.min(1, dt * 6);
  s.talk = ease(s.talk, o.talking ? 1 : 0, k);
  s.fit = ease(s.fit, o.fitting ? 1 : 0, k);
  s.tinker = ease(s.tinker, o.talking || o.fitting ? 0 : 1, Math.min(1, dt * 3));
  const [L, R] = r.arms;
  // Tinkering at the bench: both hands forward, the right one tapping away, the left steadying; now and
  // then a pause. Talking: the left hand comes up, open, making a point. Fitting: both hands out to you.
  const work = Math.sin(clock * 0.5) > -0.6 ? 1 : 0.2;
  const tap = Math.sin(clock * 9) * 0.18 * work;
  const point = Math.sin(clock * 2.2) * 0.25;
  R.shoulder.rotation.x = s.tinker * 0.65 + s.fit * 0.9 + s.talk * 0.1;
  R.elbow.rotation.x = s.tinker * (0.9 + tap) + s.fit * 0.5 + s.talk * 0.25;
  R.shoulder.rotation.z = -0.25 + s.tinker * 0.15 + s.fit * 0.15;
  L.shoulder.rotation.x = s.tinker * 0.55 + s.fit * 0.9 + s.talk * (0.7 + point * 0.4);
  L.elbow.rotation.x = s.tinker * 0.8 + s.fit * 0.5 + s.talk * (1.2 + point);
  L.shoulder.rotation.z = 0.25 - s.tinker * 0.15 - s.fit * 0.15 - s.talk * 0.1;
  L.hand.rotation.y = s.talk * (0.6 + point);
  // Fingers: curled round a tool at work, open to talk or hand you something
  for (const [i, a] of [R, L].entries()) {
    const curl = s.tinker * (i === 0 ? 0.9 : 0.5) + s.fit * 0.2;
    for (const f of a.fingers) f.rotation.x = curl;
  }
  // Breathing
  r.torso.scale.set(1 + Math.sin(clock * 1.6) * 0.008, 1 + Math.sin(clock * 1.6) * 0.012, 1 + Math.sin(clock * 1.6) * 0.008);
  // The jaw: flapping as he talks
  const open = o.talking ? Math.abs(Math.sin(clock * 14)) * (0.6 + 0.4 * Math.sin(clock * 3.1)) : 0;
  r.jaw.position.y = -0.14 - open * 0.04;
  r.mouthGlow.emissiveIntensity = 0.3 + open * 1.6;
  for (const [i, b] of r.brows.entries()) b.position.y = 0.17 + s.talk * (0.015 + Math.max(0, Math.sin(clock * 1.7 + i)) * 0.015);
  // Blinks, every few seconds (and a double, sometimes)
  if (clock > s.blinkAt) {
    s.blink = 0.16;
    s.blinkAt = clock + 2.5 + Math.random() * 3.5;
    if (Math.random() < 0.2) s.blinkAt = clock + 0.3;
  }
  s.blink = Math.max(0, s.blink - dt);
  const shut = s.blink > 0 ? Math.sin((s.blink / 0.16) * Math.PI) : 0;
  for (const l of r.lids) {
    l.visible = shut > 0.02;
    l.scale.y = Math.max(0.02, shut);
  }
  // The antenna's light, and his charge
  r.tip.emissiveIntensity = Math.sin(clock * 3) > 0.7 ? 2.4 : 0.6;
  r.charge.emissiveIntensity = 1 + Math.sin(clock * 2) * 0.3;
}

// --- Pip ---

export interface PipRig {
  root: THREE.Group;
  body: THREE.Group;
  fins: THREE.Mesh[];
  spark: THREE.Mesh;
  eyes: THREE.Mesh[];
  mouth: THREE.Mesh;
  antennae: THREE.Group[];
  navs: THREE.MeshStandardMaterial[];
  s: { blinkAt: number; blink: number; talk: number };
}

export function pip(): PipRig {
  const root = new THREE.Group();
  const body = group(root);
  const teal = mat('#4ab8a8', { metalness: 0.25, roughness: 0.35 });
  const dome = mat('#7ad8c8', { metalness: 0.2, roughness: 0.3 });
  const dark = mat('#1f5c58', { metalness: 0.4, roughness: 0.45 });
  const steel = mat('#9aa3ad', { metalness: 0.8, roughness: 0.3 });
  // The shell: a lighter dome over a teal belly, a seam round its middle, bolts along it
  add(body, new THREE.SphereGeometry(0.26, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), teal);
  add(body, new THREE.SphereGeometry(0.26, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), dome);
  const seam = add(body, new THREE.TorusGeometry(0.262, 0.014, 6, 40), dark, 0, 0, 0, false);
  seam.rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI))) < 0.7) continue; // (not across its face)
    add(body, new THREE.SphereGeometry(0.012, 6, 4), steel, Math.sin(a) * 0.272, 0, Math.cos(a) * 0.272, false);
  }
  // A hatch on top, with vents
  add(body, new THREE.CylinderGeometry(0.09, 0.1, 0.03, 16), dark, 0, 0.255, 0.02);
  for (let i = 0; i < 3; i++) add(body, new THREE.BoxGeometry(0.1, 0.008, 0.015), steel, 0, 0.272, -0.02 + i * 0.025, false);
  // Its face: dark glass in a bezel, two glowing eyes, a little mouth
  const face = add(body, new THREE.SphereGeometry(0.2, 20, 14, Math.PI * 1.5 - 0.75, 1.5, Math.PI / 2 - 0.62, 1.2), mat('#0c1e1c', { metalness: 0.6, roughness: 0.1, emissive: '#0a3a34', emissiveIntensity: 0.6 }), 0, 0.01, -0.07, false);
  face.scale.set(1.05, 1, 1);
  const bezel = add(body, new THREE.TorusGeometry(0.135, 0.014, 6, 28), dark, 0, 0.01, -0.222, false);
  bezel.scale.set(1.08, 0.9, 1);
  const eyeMat = glow('#9af0e0', 1.8);
  const eyes: THREE.Mesh[] = [];
  for (const x of [-0.065, 0.065]) {
    const e = add(body, new THREE.CircleGeometry(0.036, 16), eyeMat, x, 0.035, -0.262, false);
    e.rotation.y = Math.PI;
    e.scale.y = 1.25;
    eyes.push(e);
  }
  const mouth = add(body, new THREE.TorusGeometry(0.035, 0.007, 6, 14, Math.PI), eyeMat, 0, -0.035, -0.26, false);
  mouth.rotation.set(0, Math.PI, Math.PI);
  // Antennae: two thin rods, a ball on each (one lit)
  const antennae: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const a = group(body, s * 0.08, 0.235, 0.05);
    a.rotation.z = -s * 0.35;
    add(a, new THREE.CylinderGeometry(0.008, 0.01, 0.16, 6), steel, 0, 0.08, 0, false);
    add(a, new THREE.SphereGeometry(0.024, 10, 8), s > 0 ? glow('#ffd23f', 1.4) : dark, 0, 0.17, 0, false);
    antennae.push(a);
  }
  // Fins: swept back, a stripe on each, on pivots that flutter
  const finShape = new THREE.Shape();
  finShape.moveTo(0, -0.04);
  finShape.lineTo(0.2, -0.06);
  finShape.quadraticCurveTo(0.26, 0.0, 0.22, 0.07);
  finShape.lineTo(0, 0.05);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.022, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 });
  finGeo.translate(0, 0, -0.011);
  finGeo.rotateX(Math.PI / 2); // lying flat, sweeping out along +x
  const fins: THREE.Mesh[] = [];
  const navs: THREE.MeshStandardMaterial[] = [];
  for (const s of [-1, 1]) {
    const pivot = group(body, s * 0.24, 0.02, 0.02);
    const fin = add(pivot, finGeo, dark, 0, 0, 0);
    fin.scale.x = s;
    add(pivot, new THREE.BoxGeometry(0.12, 0.004, 0.018), glow('#9af0e0', 0.8), s * 0.12, 0.016, 0, false);
    const nav = glow(s > 0 ? '#ff4a3a' : '#3aff6a', 1.5);
    add(pivot, new THREE.SphereGeometry(0.016, 8, 6), nav, s * 0.22, 0.01, 0.01, false);
    navs.push(nav);
    fins.push(fin);
  }
  // The thruster underneath: a nozzle, a lit ring, its flame
  add(body, new THREE.CylinderGeometry(0.07, 0.09, 0.07, 16), dark, 0, -0.26, 0);
  const ring = add(body, new THREE.TorusGeometry(0.065, 0.01, 6, 18), glow('#9fe8ff', 1.6), 0, -0.296, 0, false);
  ring.rotation.x = Math.PI / 2;
  const spark = add(body, new THREE.ConeGeometry(0.055, 0.18, 10), new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), 0, -0.39, 0, false);
  spark.rotation.x = Math.PI;
  return { root, body, fins, spark, eyes, mouth, antennae, navs, s: { blinkAt: 1 + Math.random() * 3, blink: 0, talk: 0 } };
}

/** Pip, each frame (its bob, turn and fin flutter are StoryMeshes'): blinks, squints as it talks, antennae wobble. */
export function animatePip(p: PipRig, clock: number, dt: number, o: { talking: boolean }): void {
  const s = p.s;
  s.talk = ease(s.talk, o.talking ? 1 : 0, Math.min(1, dt * 6));
  if (clock > s.blinkAt) {
    s.blink = 0.14;
    s.blinkAt = clock + 2 + Math.random() * 3;
  }
  s.blink = Math.max(0, s.blink - dt);
  const shut = s.blink > 0 ? Math.sin((s.blink / 0.14) * Math.PI) : 0;
  // Happy eyes as it chatters: squashed, bouncing
  const bounce = o.talking ? Math.abs(Math.sin(clock * 12)) : 0;
  for (const e of p.eyes) {
    e.scale.y = Math.max(0.08, (1.25 - s.talk * 0.55) * (1 - shut));
    e.position.y = 0.035 + bounce * 0.008;
  }
  p.mouth.scale.set(1 + bounce * 0.3, 0.6 + s.talk * 0.4 + bounce * 0.9, 1);
  for (const [i, a] of p.antennae.entries()) {
    a.rotation.x = Math.sin(clock * (3 + i) + i) * 0.15 + s.talk * Math.sin(clock * 15 + i) * 0.12;
  }
  for (const [i, n] of p.navs.entries()) n.emissiveIntensity = Math.sin(clock * 4 + i * Math.PI) > 0.6 ? 2.5 : 0.3;
}
