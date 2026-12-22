// The camp on the Hauler's beach (src/game/home.ts): it grows as the neighbours come. DOT's stall under Rivet's good umbrella,
// a fire with logs round it, a tent for each of them, WICK's telescope, PLUM's rope, the MAYOR's crate, PERCY's easel,
// lights strung up once it's dark, and the morning after CULL, bunting, and everybody.
// And in HOMECOMING, whoever's left of the street, with torches on it (`watcher:n`).
import * as THREE from 'three';
import { CAMPFIRE, type HomeLight, NEIGHBOURS, type NeighbourId } from '../game/home';
import { Lump, type NeighbourRig, animateNeighbour, neighbour } from './neighbours';

const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const tube = (a: number, b: number, h: number, n = 12) => new THREE.CylinderGeometry(a, b, h, n);
const TENTS: Partial<Record<NeighbourId, [number, number, number, string]>> = {
  dot: [17.5, 26.4, 0.5, '#d8402e'], coral: [39.4, 38.4, -1.2, '#ff7a5a'], miles: [40.6, 27.6, -0.7, '#3a5ab0'], reed: [25.2, 36.4, 1.3, '#4a7a4e'], plum: [40.6, 32.8, -1.4, '#8a4ab8'], mayor: [37.2, 27.6, 0.1, '#2a2a34'], percy: [22.6, 40, 1.6, '#c8405a'],
};

function sign(words: string[], w: number, h: number, back: string, ink: string): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = Math.round((512 * h) / w);
  const g = c.getContext('2d')!;
  g.fillStyle = back;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const each = c.height / words.length;
  words.forEach((t, i) => {
    let size = each * (i ? 0.5 : 0.74);
    g.font = `900 ${size}px system-ui, sans-serif`;
    size *= Math.min(1, (c.width * 0.92) / g.measureText(t).width);
    g.font = `900 ${size}px system-ui, sans-serif`;
    g.fillText(t, c.width / 2, each * (i + 0.52));
  });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.8 });
}

/** The camp: `who`'s there, and what time it is. Its own (0, 0) is the level's. */
export function camp(who: readonly NeighbourId[], light: HomeLight): THREE.Group {
  const root = new THREE.Group(), l = new Lump(), here = (id: NeighbourId) => who.includes(id);
  const live: ((t: number, dt: number) => void)[] = [];
  const wood = '#8a6240', pale = '#c8a070';
  if (here('dot')) {
    // The stall: a plank counter on crates, crisps in rows, the till, a striped umbrella over it
    const { x, z, yaw } = NEIGHBOURS.dot.at, s = new Lump();
    s.add(box(2.2, 0.08, 0.7), pale, 0, 0.92, -0.75);
    for (const k of [-0.75, 0.75]) s.add(box(0.6, 0.88, 0.55), wood, k, 0.44, -0.75);
    const bags = ['#d8402e', '#4a90d8', '#5aa85a', '#e8b230', '#b84a98'];
    for (let i = 0; i < 9; i++) for (let k = 0; k < 2; k++) s.add(box(0.13, 0.2 + ((i + k) % 2) * 0.02, 0.05), bags[(i * 2 + k) % 5], -0.95 + i * 0.16, 1.07, -0.62 - k * 0.12, [0.12, (i % 3) * 0.12 - 0.12, 0]);
    s.add(box(0.36, 0.2, 0.32), '#6a747e', 0.78, 1.06, -0.7).add(box(0.3, 0.14, 0.05), '#9aa3ad', 0.78, 1.21, -0.6, [0.4, 0, 0]);
    s.add(tube(0.035, 0.035, 2.9), '#e8e4dc', 1.0, 1.45, 0);
    for (let i = 0; i < 10; i++) s.add(new THREE.ConeGeometry(1.7, 0.6, 2, 1, true, (i / 10) * Math.PI * 2, Math.PI / 5), i % 2 ? '#f4f0e8' : '#d8402e', 1.0, 2.95, 0);
    const stall = new THREE.Group();
    const m = s.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }));
    const front = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.62), sign(['QUIK MART', 'OPEN AS USUAL'], 2.1, 0.62, '#f4f0e8', '#d8402e'));
    front.position.set(0, 0.52, -1.12);
    front.rotation.y = Math.PI;
    stall.add(m, front);
    stall.position.set(x, 0, z);
    stall.rotation.y = yaw;
    root.add(stall);
  }
  const fire = who.length > 2;
  if (fire) {
    const { x, z } = CAMPFIRE;
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2; l.add(new THREE.DodecahedronGeometry(0.16 + (i % 3) * 0.03), i % 2 ? '#7a7670' : '#928c84', x + Math.cos(a) * 0.75, 0.08, z + Math.sin(a) * 0.75, [i, i * 2, 0]); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; l.add(tube(0.06, 0.07, 0.8), '#4a3222', x + Math.cos(a) * 0.2, 0.28, z + Math.sin(a) * 0.2, [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7]); }
    // Logs to sit on (REED's on one of them)
    for (const [a, r] of [[1.95, 2.9], [0.1, 2.9], [3.6, 2.9], [5.2, 3]]) l.add(tube(0.26, 0.28, 1.9), '#7a5a40', x + Math.cos(a) * r, 0.24, z + Math.sin(a) * r, [Math.PI / 2, 0, 0], [1, 1, 1]);
    const at = NEIGHBOURS.reed.at;
    l.add(tube(0.27, 0.29, 1.7), '#7a5a40', at.x, 0.22, at.z + 0.1, [0, 0, Math.PI / 2]);
    const flames = ['#ff5a1f', '#ffa030', '#ffe08a'].map((c, i) => {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.34 - i * 0.09, 1.15 - i * 0.28, 9, 1, true), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      f.position.set(x, 0.75 - i * 0.1, z);
      root.add(f);
      return f;
    });
    const glow = new THREE.PointLight('#ff9a40', 0, light === 'night' ? 26 : 15, 1.5);
    glow.position.set(x, 1.3, z);
    root.add(glow);
    const base = light === 'night' ? 42 : light === 'gold' ? 16 : 7;
    live.push((t) => {
      flames.forEach((f, i) => { f.scale.set(1 + Math.sin(t * 9 + i * 2) * 0.12, 1 + Math.sin(t * 11 + i) * 0.16 + Math.sin(t * 5.3) * 0.1, 1 + Math.cos(t * 8 + i) * 0.12); f.rotation.y = t * (1.5 + i); });
      glow.intensity = base * (0.88 + Math.sin(t * 7.7) * 0.07 + Math.sin(t * 12.1) * 0.05);
    });
  }
  // A tent each (WICK sleeps out)
  for (const id of who) {
    const t = TENTS[id];
    if (!t) continue;
    const [x, z, yaw, c] = t, k = id === 'mayor' ? 0.62 : 1, s = new Lump(), inside = new THREE.Color(c).multiplyScalar(0.35).getStyle();
    const W = 1.15, H = 1.55, D = 1.3;
    const face = (p: number[][], col: string) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); g.computeVertexNormals(); s.add(g, col); };
    for (const q of [-1, 1]) { face([[q * W, 0, -D], [0, H, -D], [0, H, D]], c); face([[q * W, 0, -D], [0, H, D], [q * W, 0, D]], c); }
    face([[-W, 0, D], [W, 0, D], [0, H, D]], c);
    face([[-W * 0.98, 0, -D * 0.9], [0, H * 0.98, -D * 0.9], [W * 0.98, 0, -D * 0.9]], inside);
    for (const q of [-1, 1]) face([[q * W, 0, -D], [0, H, -D], [q * W * 0.55, 0, -D - 0.12]], '#f4f0e8');
    s.add(tube(0.025, 0.025, H + 0.2, 6), pale, 0, (H + 0.2) / 2, -D);
    const m = s.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
    m.position.set(x, 0, z);
    m.rotation.y = yaw + Math.PI;
    m.scale.setScalar(k);
    root.add(m);
  }
  /** Things beside them: along their own right (rx) and in front (f). */
  const by = (id: NeighbourId, rx: number, f: number) => { const a = NEIGHBOURS[id].at; return [a.x + Math.cos(a.yaw) * rx - Math.sin(a.yaw) * f, a.z - Math.sin(a.yaw) * rx - Math.cos(a.yaw) * f] as const; };
  if (here('wick')) {
    const [x, z] = by('wick', 0.05, 0.75), yaw = NEIGHBOURS.wick.at.yaw;
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; l.add(tube(0.022, 0.028, 1.35, 6), wood, x + Math.cos(a) * 0.22, 0.62, z + Math.sin(a) * 0.22, [Math.sin(a) * 0.34, 0, -Math.cos(a) * 0.34]); }
    const s = new Lump().add(tube(0.075, 0.095, 0.7, 16), '#c9a060', 0, 0, -0.28, [Math.PI / 2, 0, 0]).add(tube(0.055, 0.06, 0.45, 16), '#8a6a3a', 0, 0, 0.26, [Math.PI / 2, 0, 0]).add(tube(0.11, 0.11, 0.05, 18), '#e8c880', 0, 0, -0.62, [Math.PI / 2, 0, 0]);
    const m = s.mesh();
    m.position.set(x, 1.32, z);
    m.rotation.set(0.14, yaw, 0, 'YXZ');
    root.add(m);
  }
  if (here('mayor')) { const { x, z, yaw } = NEIGHBOURS.mayor.at; l.add(box(0.9, 0.5, 0.7), pale, x, 0.25, z, [0, yaw, 0]).add(box(0.94, 0.06, 0.74), wood, x, 0.47, z, [0, yaw, 0]); }
  if (here('plum')) {
    // Her rope, to the climbing wall
    const { x, z } = NEIGHBOURS.plum.at, c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x + 0.3, 0.68, z - 0.1), new THREE.Vector3(x + 1.2, 0.05, z - 1.4), new THREE.Vector3(54, 2.4, 31.4));
    l.add(new THREE.TubeGeometry(c, 24, 0.025, 6), '#e8d8a0').add(new THREE.TorusGeometry(0.12, 0.035, 8, 16), '#9aa3ad', 54, 2.4, 31.4);
  }
  if (here('percy')) {
    const [x, z] = by('percy', 0.35, 0.85), yaw = NEIGHBOURS.percy.at.yaw;
    const e = new THREE.Group(), s = new Lump();
    for (const q of [-1, 1]) s.add(tube(0.02, 0.025, 1.8, 6), wood, q * 0.3, 0.86, 0, [-0.12, 0, q * -0.16]);
    s.add(tube(0.02, 0.025, 1.7, 6), wood, 0, 0.82, 0.32, [-0.4, 0, 0]).add(box(0.9, 0.05, 0.1), wood, 0, 0.82, -0.02).add(box(0.92, 0.7, 0.04), '#f4f0e8', 0, 1.2, 0.01, [0.1, 0, 0]);
    const paint = document.createElement('canvas');
    paint.width = 128;
    paint.height = 96;
    const g = paint.getContext('2d')!;
    // (The beach, half done: from here, and, on the other half, from over there)
    [['#8ad0ff', 0, 0, 128, 40], ['#2a90b8', 0, 40, 128, 16], ['#e8c880', 0, 56, 128, 40], ['#f8f4e8', 84, 60, 44, 36]].forEach(([c, a, b, w, h]) => { g.fillStyle = c as string; g.fillRect(a as number, b as number, w as number, h as number); });
    g.fillStyle = '#2aa8a0';
    g.fillRect(14, 26, 40, 34);
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.arc(100, 16, 9, 0, 7);
    g.fill();
    const map = new THREE.CanvasTexture(paint);
    map.colorSpace = THREE.SRGBColorSpace;
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.62), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
    pic.position.set(0, 1.2, 0.035);
    pic.rotation.x = 0.1;
    e.add(s.mesh(), pic);
    e.position.set(x, 0, z);
    e.rotation.y = yaw;
    root.add(e);
  }
  // Lights strung between poles round the fire, once it's not broad day; bunting too, the morning after
  if (light !== 'day') {
    const poles: [number, number][] = [[26, 29], [38.6, 29.6], [38.4, 38], [25.6, 39.4]];
    for (const [x, z] of poles) l.add(tube(0.06, 0.08, 3.6), wood, x, 1.8, z);
    const bulbs = new Lump(), flags = new Lump(), hues = ['#ff5a6a', '#ffd23f', '#5fe0ff', '#5cff9a', '#f4b8d8'];
    poles.forEach((a, i) => {
      const b = poles[(i + 1) % 4], n = 12;
      l.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, k) => new THREE.Vector3(a[0] + (b[0] - a[0]) * (k / 8), 3.5 - Math.sin((k / 8) * Math.PI) * 0.75, a[1] + (b[1] - a[1]) * (k / 8)))), 24, 0.014, 5), '#2a2a34');
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) / n, x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u, y = 3.5 - Math.sin(u * Math.PI) * 0.75, yaw = -Math.atan2(b[1] - a[1], b[0] - a[0]);
        bulbs.add(new THREE.SphereGeometry(0.06, 8, 6), light === 'dawn' ? hues[(i + k) % 5] : '#ffe0a0', x, y - 0.08, z);
        if (light === 'dawn') { const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, 0, -0.42, 0], 3)); f.computeVertexNormals(); flags.add(f, hues[(k + i * 2) % 5], x + 0.02, y - 0.02, z, [0, yaw, 0]); }
      }
    });
    root.add(bulbs.mesh(new THREE.MeshBasicMaterial({ vertexColors: true })));
    if (light === 'dawn') {
      root.add(flags.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide })));
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.1), sign(['WE CAN SEE YOU', 'WELCOME HOME, ULTRAGUY'], 6.4, 1.1, '#f4f0e8', '#d8402e'));
      (banner.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      banner.position.set(31, 4.15, 23.12); // over the Hauler's back door
      root.add(banner);
    }
  }
  root.add(l.mesh());
  // The morning after: everybody else, round the fire
  if (light === 'dawn') {
    const crowd: { n: NeighbourRig; x: number; z: number; yaw: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.2, r = 4.4 + (i % 3) * 0.7, x = CAMPFIRE.x + Math.cos(a) * r, z = CAMPFIRE.z + Math.sin(a) * r;
      if (Math.abs(x - 31) < 1.6 && z < CAMPFIRE.z) continue; // (the way from the ramp's left clear)
      const n = neighbour(i), yaw = Math.atan2(x - CAMPFIRE.x, z - CAMPFIRE.z);
      n.root.position.set(x, 0, z);
      n.root.rotation.y = yaw;
      root.add(n.root);
      crowd.push({ n, x, z, yaw });
    }
    live.push((t, dt) => { for (const { n } of crowd) animateNeighbour(n, t, dt, { to: null, talking: false, party: true }); });
  }
  root.userData.update = (t: number, dt: number) => { for (const f of live) f(t, dt); };
  return root;
}

/** One of the street's last, holding a torch on it. */
export function watcher(i: number): THREE.Group {
  const n = neighbour(i, 'torch');
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.8, 5, 20, 1, true).translate(0, -2.5, 0), new THREE.MeshBasicMaterial({ color: '#ffe8b0', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.set(0, -0.76, -0.06); // (on along his arm)
  n.arms[1].add(beam);
  n.root.userData.update = (t: number, dt: number) => animateNeighbour(n, t, dt, { to: null, talking: false, party: false });
  return n.root;
}
