// Rivet's workshop, dressed as a working robotics shop: the bare grid room (src/levels/workshop.ts) gets
// steel-panelled walls with a bumper rail, I-beam columns, tall factory windows looking out on the city at
// dusk, a clerestory strip, a ceiling of trusses, LED panels and ducting, a RIVET'S neon sign, the
// roll-up door, and the shop itself: a pegboard and tool chest by Rivet's bench, parts racks, a desk of
// monitors, a server cabinet, a maintenance bay where a robot arm welds a half-built robot hanging from a
// gantry hoist, painted floor lines, crates, gas bottles and an extractor fan. Nothing here is solid: it
// all sits against the walls, the ceiling and the corners, clear of where you walk.
import * as THREE from 'three';
import { flick as flicker } from './calm';

/** The room's inside, round the prop's origin (its middle, on the floor). */
export interface ShopRoom {
  halfX: number;
  halfZ: number;
  ceiling: number;
  /** Rivet's bench: its middle and its top (a 2 m square). */
  bench: { x: number; z: number; top: number };
}

export type M = THREE.Material;

export function box(parent: THREE.Object3D, w: number, h: number, d: number, m: M, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function cyl(parent: THREE.Object3D, r0: number, r1: number, h: number, m: M, x = 0, y = 0, z = 0, seg = 16): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), m);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function plane(parent: THREE.Object3D, w: number, h: number, m: M, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Scales (and shifts) a geometry's UVs: a repeating texture tiles `ru` by `rv` times across it. */
export function uvs(geo: THREE.BufferGeometry, ru: number, rv: number, ou = 0, ov = 0): THREE.BufferGeometry {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ou + uv.getX(i) * ru, ov + uv.getY(i) * rv);
  uv.needsUpdate = true;
  return geo;
}

export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function rng(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export const std = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
export const lit = (color: string, k = 1.4) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k });

// --- Textures ---

/** The upper walls: painted steel cladding, ribbed, a seam every 2 m (one tile). */
function claddingTexture(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#3f6866';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) {
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(x + 2, 0, 3, h);
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.fillRect(x + 11, 0, 3, h);
    }
    g.fillStyle = '#22403e';
    g.fillRect(0, 0, 2, h);
    g.fillRect(0, h - 2, w, 2);
    g.fillStyle = '#5a8886';
    for (let y = 8; y < h; y += 30) for (const x of [5, 123]) g.fillRect(x - 1, y, 2, 2);
  }, true);
}

/** The lower walls: dark steel panels a metre wide, screwed at the corners, scuffed. */
export function wainscotTexture(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#2b3339';
    g.fillRect(0, 0, w, h);
    const r = rng(3);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.04})`;
      g.fillRect(r() * w, r() * h, 4 + r() * 18, 1);
    }
    g.strokeStyle = '#161b1f';
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, w - 3, h - 3);
    g.strokeStyle = '#46525a';
    g.lineWidth = 1;
    g.strokeRect(4.5, 4.5, w - 9, h - 9);
    g.fillStyle = '#8a969e';
    for (const [x, y] of [[9, 9], [w - 9, 9], [9, h - 9], [w - 9, h - 9]]) {
      g.beginPath();
      g.arc(x, y, 2.2, 0, Math.PI * 2);
      g.fill();
    }
  }, true);
}

/** Out of the windows: the city at dusk, far towers, near ones, lit windows, a few red beacons. */
function skylineTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 256, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#121a36');
    sky.addColorStop(0.45, '#3a2c52');
    sky.addColorStop(0.75, '#b0546a');
    sky.addColorStop(1, '#f09a5a');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const r = rng(11);
    g.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 70; i++) g.fillRect(r() * w, r() * h * 0.35, 1.5, 1.5);
    const towers = (color: string, lo: number, hi: number, win: string, chance: number, widthMax: number) => {
      let x = -10;
      while (x < w) {
        const bw = 18 + r() * widthMax;
        const bh = lo + r() * (hi - lo);
        g.fillStyle = color;
        g.fillRect(x, h - bh, bw, bh);
        g.fillStyle = win;
        for (let wy = h - bh + 6; wy < h - 4; wy += 7) for (let wx = x + 3; wx < x + bw - 4; wx += 6) if (r() < chance) g.fillRect(wx, wy, 3, 3);
        if (bh > hi * 0.8) {
          g.fillStyle = '#ff3a3a';
          g.fillRect(x + bw / 2 - 1, h - bh - 6, 3, 3);
        }
        x += bw + r() * 6;
      }
    };
    towers('#3a2e4e', 50, 130, 'rgba(255,214,150,0.55)', 0.2, 30);
    towers('#171828', 30, 110, 'rgba(255,220,140,0.9)', 0.28, 46);
  });
}

function neonTexture(): THREE.CanvasTexture {
  return canvasTex(1024, 320, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.lineJoin = 'round';
    const tube = (text: string, y: number, size: number, color: string) => {
      g.font = `900 ${size}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.shadowColor = color;
      for (const [blur, width, stroke] of [[40, size * 0.09, color], [14, size * 0.06, color], [0, size * 0.025, '#ffffff']] as const) {
        g.shadowBlur = blur;
        g.lineWidth = width;
        g.strokeStyle = stroke;
        g.strokeText(text, w / 2, y);
      }
    };
    tube("RIVET'S", h * 0.36, 150, '#ff4a5a');
    tube('ROBOTICS  ·  REPAIRS', h * 0.8, 58, '#3fe0e8');
  });
}

/** The Ultraguy blueprint on the north wall. */
export function blueprintTexture(): THREE.CanvasTexture {
  return canvasTex(512, 320, (g, w, h) => {
    g.fillStyle = '#1b4d88';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(160,200,255,0.18)';
    g.lineWidth = 1;
    for (let x = 0; x < w; x += 16) g.strokeRect(x, 0, 0, h);
    for (let y = 0; y < h; y += 16) g.strokeRect(0, y, w, 0);
    g.strokeStyle = '#e8f2ff';
    g.lineWidth = 2.5;
    // Front view: a helmet, a visor, the chest, arms, legs
    const cx = 150;
    g.beginPath();
    g.arc(cx, 70, 32, 0, Math.PI * 2);
    g.stroke();
    g.strokeRect(cx - 22, 62, 44, 14);
    g.strokeRect(cx - 42, 108, 84, 80);
    g.beginPath();
    g.arc(cx, 140, 12, 0, Math.PI * 2);
    g.stroke();
    g.strokeRect(cx - 70, 110, 22, 70);
    g.strokeRect(cx + 48, 110, 22, 70);
    g.strokeRect(cx + 50, 182, 30, 18); // the blaster
    g.strokeRect(cx - 36, 192, 30, 80);
    g.strokeRect(cx + 6, 192, 30, 80);
    g.strokeRect(cx - 42, 272, 42, 16);
    g.strokeRect(cx + 0, 272, 42, 16);
    // Dimension lines
    g.lineWidth = 1;
    g.setLineDash([4, 3]);
    g.beginPath();
    g.moveTo(cx + 100, 38);
    g.lineTo(cx + 100, 288);
    g.moveTo(cx - 90, 300);
    g.lineTo(cx + 90, 300);
    g.stroke();
    g.setLineDash([]);
    // Side view: the boots, the visor
    const sx = 360;
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(sx, 70, 32, 0, Math.PI * 2);
    g.stroke();
    g.strokeRect(sx + 4, 62, 30, 14);
    g.strokeRect(sx - 30, 108, 60, 80);
    g.strokeRect(sx - 18, 192, 36, 80);
    g.strokeRect(sx - 18, 272, 56, 16);
    // Notes, and the title block
    g.font = 'bold 12px monospace';
    g.fillStyle = '#e8f2ff';
    g.fillText('VISOR: 2-WAY', sx + 44, 50);
    g.fillText('CORE  ⌀ 0.24', 18, 140);
    g.fillText('1.80 m', cx + 106, 170);
    g.strokeRect(w - 170, h - 58, 160, 48);
    g.font = 'bold 16px monospace';
    g.fillText('ULTRAGUY  MK II', w - 160, h - 38);
    g.font = '11px monospace';
    g.fillText("DWG 07 · RIVET'S", w - 160, h - 20);
  });
}

export function pegboardTexture(): THREE.CanvasTexture {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#c6a26a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#5a4128';
    for (let y = 8; y < h; y += 16) for (let x = 8; x < w; x += 16) {
      g.beginPath();
      g.arc(x, y, 2.4, 0, Math.PI * 2);
      g.fill();
    }
    // Where each tool goes, outlined in marker
    g.strokeStyle = '#1a1a1a';
    g.lineWidth = 3;
    for (const [x, y, ww, hh] of [[40, 40, 26, 150], [92, 40, 22, 120], [300, 60, 120, 40], [436, 40, 30, 170]]) g.strokeRect(x, y, ww, hh);
    g.beginPath();
    g.arc(230, 120, 46, 0, Math.PI * 2);
    g.stroke();
  });
}

export function screenTexture(kind: 'diag' | 'graph' | 'code'): THREE.CanvasTexture {
  return canvasTex(256, 160, (g, w, h) => {
    g.fillStyle = '#06121e';
    g.fillRect(0, 0, w, h);
    const r = rng(kind.length * 13);
    if (kind === 'diag') {
      g.strokeStyle = '#5fe8ff';
      g.lineWidth = 1.5;
      g.strokeRect(108, 22, 40, 34);
      g.strokeRect(98, 62, 60, 50);
      g.strokeRect(76, 64, 16, 44);
      g.strokeRect(164, 64, 16, 44);
      g.strokeRect(104, 116, 20, 36);
      g.strokeRect(132, 116, 20, 36);
      g.fillStyle = '#ff5a5a';
      g.fillRect(170, 70, 6, 6); // the fault
      g.fillStyle = '#5fe8ff';
      g.font = 'bold 11px monospace';
      g.fillText('ULTRAGUY // DIAG', 8, 14);
      g.fillText('ARM-R  98%', 184, 96);
      g.fillText('CORE  OK', 184, 112);
    } else if (kind === 'graph') {
      g.strokeStyle = 'rgba(120,255,160,0.25)';
      for (let y = 20; y < h; y += 20) g.strokeRect(0, y, w, 0);
      for (const [color, k] of [['#7cff9a', 1], ['#ffd23f', 2]] as const) {
        g.strokeStyle = color;
        g.lineWidth = 2;
        g.beginPath();
        for (let x = 0; x <= w; x += 8) g.lineTo(x, 80 + Math.sin(x * 0.04 * k + k) * 30 + (r() - 0.5) * 14);
        g.stroke();
      }
      for (let i = 0; i < 10; i++) {
        g.fillStyle = '#3fa0ff';
        const bh = 8 + r() * 30;
        g.fillRect(12 + i * 24, h - bh - 4, 14, bh);
      }
    } else {
      const cols = ['#5fe8ff', '#ff8a5a', '#c8d8e8', '#7cff9a', '#c89aff'];
      for (let y = 6; y < h; y += 9) {
        let x = 6 + Math.floor(r() * 4) * 10;
        const n = 1 + Math.floor(r() * 4);
        for (let i = 0; i < n; i++) {
          const ww = 10 + r() * 50;
          g.fillStyle = cols[Math.floor(r() * cols.length)];
          g.fillRect(x, y, ww, 4);
          x += ww + 6;
        }
      }
    }
  }, kind === 'code');
}

export function hazardTexture(): THREE.CanvasTexture {
  return canvasTex(64, 16, (g, w, h) => {
    g.fillStyle = '#1a1a1a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#f2b233';
    for (let i = -1; i < 5; i++) {
      g.beginPath();
      g.moveTo(i * 16, h);
      g.lineTo(i * 16 + 8, h);
      g.lineTo(i * 16 + 16, 0);
      g.lineTo(i * 16 + 8, 0);
      g.fill();
    }
  }, true);
}

export function crateTexture(label: string): THREE.CanvasTexture {
  return canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#9a7448';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < h; y += 21) g.fillRect(0, y, w, 2);
    g.fillStyle = '#7a5834';
    g.fillRect(0, 0, w, 12);
    g.fillRect(0, h - 12, w, 12);
    g.fillRect(0, 0, 12, h);
    g.fillRect(w - 12, 0, 12, h);
    g.fillStyle = '#2a1e12';
    g.font = 'bold 18px monospace';
    g.textAlign = 'center';
    g.fillText(label, w / 2, h / 2 + 6);
  });
}

// --- Pieces ---

/** A wall's frame: local x runs along it, y up, z out from it into the room. */
export function wallFrame(root: THREE.Object3D, x: number, z: number, yaw: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  root.add(g);
  return g;
}

/** An I-beam column standing against a wall, up to the ceiling. */
export function column(wall: THREE.Object3D, u: number, height: number, m: M): void {
  box(wall, 0.32, height, 0.04, m, u, height / 2, 0.04);
  box(wall, 0.07, height, 0.24, m, u, height / 2, 0.16);
  box(wall, 0.32, height, 0.04, m, u, height / 2, 0.28);
  box(wall, 0.42, 0.04, 0.4, m, u, 0.02, 0.2); // the base plate
}

/**
 * A factory window: a steel frame of small panes over the skyline (a slice of it, from `slice`), glass in
 * front, a sill under it.
 */
export function factoryWindow(wall: THREE.Object3D, u: number, y0: number, w: number, h: number, cols: number, rows: number, sky: THREE.Texture, slice: number, frame: M, glass: M): void {
  const rv = Math.min(1, h / 2.5); // a short one shows the dusk over the towers
  const view = new THREE.Mesh(uvs(new THREE.PlaneGeometry(w, h), w / 12, rv, slice, rv < 1 ? 0.45 : 0), new THREE.MeshBasicMaterial({ map: sky }));
  view.position.set(u, y0 + h / 2, 0.04);
  wall.add(view);
  plane(wall, w, h, glass, u, y0 + h / 2, 0.09);
  const t = 0.09;
  box(wall, w + t * 2, t, 0.14, frame, u, y0 + h + t / 2, 0.08);
  box(wall, w + t * 2, t, 0.14, frame, u, y0 - t / 2, 0.08);
  for (const s of [-1, 1]) box(wall, t, h, 0.14, frame, u + s * (w / 2 + t / 2), y0 + h / 2, 0.08);
  for (let i = 1; i < cols; i++) box(wall, 0.035, h, 0.06, frame, u - w / 2 + (i * w) / cols, y0 + h / 2, 0.08);
  for (let i = 1; i < rows; i++) box(wall, w, 0.035, 0.06, frame, u, y0 + (i * h) / rows, 0.08);
  box(wall, w + 0.3, 0.06, 0.26, frame, u, y0 - 0.12, 0.13); // the sill
}

/** One wall's cladding: steel panels to the bumper rail, painted ribs above; `gaps` are left bare (a door). */
export function cladWall(wall: THREE.Object3D, width: number, ceiling: number, clad: THREE.Texture, wains: THREE.Texture, rail: M, gaps: [number, number][] = []): void {
  const WAIN = 1.1;
  const spans: [number, number][] = [];
  let at = -width / 2;
  for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) {
    if (a > at) spans.push([at, a]);
    at = b;
  }
  if (at < width / 2) spans.push([at, width / 2]);
  const lower = new THREE.MeshStandardMaterial({ map: wains, roughness: 0.55, metalness: 0.35 });
  const upper = new THREE.MeshStandardMaterial({ map: clad, roughness: 0.75, metalness: 0.15 });
  for (const [a, b] of spans) {
    const w = b - a, mid = (a + b) / 2;
    const lo = new THREE.Mesh(uvs(new THREE.PlaneGeometry(w, WAIN), w, WAIN, a, 0), lower);
    lo.position.set(mid, WAIN / 2, 0.025);
    lo.receiveShadow = true;
    wall.add(lo);
    const up = new THREE.Mesh(uvs(new THREE.PlaneGeometry(w, ceiling - WAIN), w / 2, (ceiling - WAIN) / 2, a / 2, 0), upper);
    up.position.set(mid, WAIN + (ceiling - WAIN) / 2, 0.022);
    up.receiveShadow = true;
    wall.add(up);
    box(wall, w, 0.1, 0.07, rail, mid, WAIN, 0.06); // the bumper rail
    box(wall, w, 0.12, 0.03, lower, mid, 0.06, 0.045); // the kick plate
  }
}

/**
 * A six-axis arm on a pedestal. `reach(target)` bends it so its tool tip goes to a point in its parent's
 * frame (two-link IK in the plane it turns to face); `tip` is where the tool is.
 */
function robotArm(): { root: THREE.Group; reach: (to: THREE.Vector3, dt: number) => void; tip: THREE.Object3D } {
  const root = new THREE.Group();
  const orange = std('#f08a24', { metalness: 0.35, roughness: 0.4 });
  const dark = std('#2a2e34', { metalness: 0.6, roughness: 0.4 });
  const L1 = 1.1, L2 = 1.0, SH = 0.95;
  cyl(root, 0.36, 0.42, 0.14, dark, 0, 0.07, 0, 24);
  cyl(root, 0.26, 0.3, 0.42, orange, 0, 0.35, 0, 20);
  const turret = new THREE.Group();
  turret.position.y = 0.56;
  root.add(turret);
  cyl(turret, 0.28, 0.28, 0.16, dark, 0, 0.0, 0, 24);
  box(turret, 0.4, 0.42, 0.36, orange, 0, 0.24, 0);
  const shoulder = new THREE.Group();
  shoulder.position.y = SH - 0.56;
  turret.add(shoulder);
  const hub = cyl(shoulder, 0.2, 0.2, 0.5, dark, 0, 0, 0, 20);
  hub.rotation.z = Math.PI / 2;
  box(shoulder, 0.24, L1, 0.24, orange, 0, L1 / 2, 0);
  box(shoulder, 0.08, L1 * 0.7, 0.26, dark, 0.13, L1 / 2, 0); // a cable run
  const elbow = new THREE.Group();
  elbow.position.y = L1;
  shoulder.add(elbow);
  const ej = cyl(elbow, 0.16, 0.16, 0.38, dark, 0, 0, 0, 20);
  ej.rotation.z = Math.PI / 2;
  cyl(elbow, 0.11, 0.14, L2 - 0.15, orange, 0, (L2 - 0.15) / 2, 0, 14);
  const wrist = new THREE.Group();
  wrist.position.y = L2 - 0.12;
  elbow.add(wrist);
  const wj = cyl(wrist, 0.09, 0.09, 0.2, dark, 0, 0, 0, 14);
  wj.rotation.z = Math.PI / 2;
  cyl(wrist, 0.05, 0.08, 0.16, std('#c8ccd2', { metalness: 0.8, roughness: 0.25 }), 0, 0.1, 0, 12); // the welding torch
  cyl(wrist, 0.015, 0.03, 0.1, dark, 0, 0.22, 0, 8);
  const tip = new THREE.Object3D();
  tip.position.y = 0.28;
  wrist.add(tip);
  let yaw = 0, a1 = 0.3, a2 = 1.2;
  const reach = (to: THREE.Vector3, dt: number) => {
    const dx = to.x - root.position.x, dz = to.z - root.position.z;
    const wantYaw = Math.atan2(dx, dz);
    const hz = Math.hypot(dx, dz), vy = to.y - root.position.y - SH;
    const l1 = L1, l2 = L2 - 0.12 + 0.28;
    const d = Math.min(l1 + l2 - 0.02, Math.max(0.3, Math.hypot(hz, vy)));
    const phi = Math.atan2(hz, vy);
    const alpha = Math.acos(Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    const beta = Math.acos(Math.min(1, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2)));
    const k = Math.min(1, dt * 6);
    yaw += Math.atan2(Math.sin(wantYaw - yaw), Math.cos(wantYaw - yaw)) * k;
    a1 += (phi - alpha - a1) * k;
    a2 += (Math.PI - beta - a2) * k;
    turret.rotation.y = yaw;
    shoulder.rotation.x = a1;
    elbow.rotation.x = a2;
  };
  return { root, reach, tip };
}

/** The robot on the hoist: a torso without its head, its chest open on a glowing core, one arm on. */
function halfBuiltRobot(): { root: THREE.Group; core: THREE.MeshStandardMaterial } {
  const root = new THREE.Group();
  const shell = std('#d6dce2', { metalness: 0.3, roughness: 0.35 });
  const teal = std('#3aa0a0', { metalness: 0.3 });
  const dark = std('#2a2e34', { metalness: 0.5 });
  const core = lit('#5fe8ff', 1.6);
  box(root, 0.86, 0.62, 0.52, shell, 0, 0.3, 0);
  box(root, 0.7, 0.34, 0.46, dark, 0, -0.16, 0); // the waist, not finished
  box(root, 0.9, 0.1, 0.56, teal, 0, 0.62, 0);
  // The chest, open: a hatch hanging down off its hinge, the core and its wires inside
  box(root, 0.5, 0.4, 0.06, dark, 0, 0.32, 0.25);
  const hatch = box(root, 0.5, 0.4, 0.04, teal, 0, 0.1, 0.42);
  hatch.rotation.x = 1.25;
  const c = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), core);
  c.position.set(0, 0.34, 0.27);
  root.add(c);
  for (const [x, col] of [[-0.14, '#ff5a4a'], [0.14, '#ffd23f'], [0.06, '#4a8aff']] as const) {
    const w = cyl(root, 0.012, 0.012, 0.34, std(col), x, 0.2, 0.29, 6);
    w.rotation.z = x * 2;
  }
  // The neck: a ring, cables coming out of it where the head goes
  cyl(root, 0.14, 0.16, 0.08, dark, 0, 0.7, 0, 16);
  for (const [x, z, col] of [[-0.05, 0, '#ff5a4a'], [0.05, 0.03, '#4a8aff'], [0, -0.05, '#222']] as const) {
    const w = cyl(root, 0.014, 0.014, 0.22, std(col), x, 0.82, z, 6);
    w.rotation.z = x * 4;
  }
  // Shoulders; the left arm on and hanging, the right one not yet
  for (const s of [-1, 1]) {
    const sj = cyl(root, 0.15, 0.15, 0.16, teal, s * 0.5, 0.42, 0, 16);
    sj.rotation.z = Math.PI / 2;
  }
  box(root, 0.18, 0.5, 0.18, shell, -0.56, 0.1, 0);
  box(root, 0.15, 0.42, 0.15, shell, -0.56, -0.38, 0.03);
  box(root, 0.16, 0.14, 0.2, dark, -0.56, -0.66, 0.04);
  return { root, core };
}

/** A steel shelving rack with parts on it: bins, servos, spare heads, wheels. */
export function partsRack(width: number): THREE.Group {
  const root = new THREE.Group();
  const upright = std('#e07020', { metalness: 0.4 });
  const beam = std('#2a5aa8', { metalness: 0.4 });
  const deck = std('#8a9098', { metalness: 0.5, roughness: 0.5 });
  const D = 0.6, H = 2.5;
  for (const x of [-width / 2, 0, width / 2]) for (const z of [0.04, D - 0.04]) box(root, 0.07, H, 0.07, upright, x, H / 2, z);
  const r = rng(5);
  const bins = ['#d83a3a', '#2a6ad8', '#f2b233', '#3aa0a0'].map((c) => std(c, { roughness: 0.7 }));
  const metal = std('#a8b0b8', { metalness: 0.7, roughness: 0.3 });
  const rubber = std('#1c1c1c', { roughness: 0.9 });
  const visor = lit('#5fe8ff', 0.6);
  for (const [i, y] of [0.12, 0.86, 1.6, 2.34].entries()) {
    box(root, width, 0.04, D, deck, 0, y, D / 2);
    for (const z of [0.03, D - 0.03]) box(root, width, 0.1, 0.05, beam, 0, y - 0.05, z);
    if (i === 3) {
      // Up top: boxes
      for (let x = -width / 2 + 0.35; x < width / 2 - 0.3; x += 0.62) box(root, 0.5, 0.3 + r() * 0.12, 0.45, std(r() < 0.5 ? '#b89868' : '#a88858', { roughness: 0.95 }), x, y + 0.18, D / 2);
      continue;
    }
    let x = -width / 2 + 0.2;
    while (x < width / 2 - 0.25) {
      const pick = r();
      if (pick < 0.45) {
        // A bin of parts
        const bw = 0.32;
        box(root, bw, 0.2, 0.42, bins[Math.floor(r() * bins.length)], x + bw / 2, y + 0.12, D / 2);
        box(root, bw * 0.8, 0.02, 0.34, metal, x + bw / 2, y + 0.22, D / 2);
        x += bw + 0.06;
      } else if (pick < 0.65) {
        // A spare head
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), std('#d6dce2', { metalness: 0.3, roughness: 0.35 }));
        head.position.set(x + 0.17, y + 0.17, D / 2);
        root.add(head);
        box(root, 0.18, 0.06, 0.02, visor, x + 0.17, y + 0.19, D / 2 + 0.145);
        x += 0.4;
      } else if (pick < 0.82) {
        // A wheel, on its edge
        const wheel = cyl(root, 0.16, 0.16, 0.08, rubber, x + 0.17, y + 0.18, D / 2, 18);
        wheel.rotation.x = Math.PI / 2;
        const rim = cyl(root, 0.08, 0.08, 0.09, metal, x + 0.17, y + 0.18, D / 2, 12);
        rim.rotation.x = Math.PI / 2;
        x += 0.38;
      } else {
        // Servos
        for (let k = 0; k < 2; k++) {
          box(root, 0.12, 0.1, 0.2, std('#1e2228'), x + 0.08 + k * 0.15, y + 0.07, D / 2);
          cyl(root, 0.03, 0.03, 0.03, metal, x + 0.08 + k * 0.15, y + 0.13, D / 2 - 0.05, 10);
        }
        x += 0.34;
      }
    }
  }
  return root;
}

/** A pegboard of tools on a wall, centred at `u0w` along it, a tool chest's height up. */
export function pegboard(wall: THREE.Object3D, u0w: number, steel: M): void {
  box(wall, 2.9, 1.5, 0.04, std('#3a2a1a'), u0w, 1.95, 0.05);
  plane(wall, 2.8, 1.4, new THREE.MeshStandardMaterial({ map: pegboardTexture(), roughness: 0.95 }), u0w, 1.95, 0.075);
  {
    const chrome = std('#c8ccd2', { metalness: 0.85, roughness: 0.25 });
    const grip = std('#d83a3a', { roughness: 0.6 });
    const u0 = u0w - 1.4, v0 = 1.95 + 0.7; // the board's top left, in the texture's pixels → metres
    const at = (px: number, py: number) => [u0 + (px / 512) * 2.8, v0 - (py / 256) * 1.4] as const;
    let [u, v] = at(53, 115);
    box(wall, 0.07, 0.72, 0.03, chrome, u, v, 0.11); // a wrench
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 8, 16), chrome);
    ring.position.set(u, v + 0.38, 0.11);
    wall.add(ring);
    [u, v] = at(103, 100);
    box(wall, 0.05, 0.36, 0.04, grip, u, v - 0.1, 0.11); // a screwdriver
    cyl(wall, 0.012, 0.012, 0.28, chrome, u, v + 0.22, 0.11, 6);
    [u, v] = at(360, 80);
    box(wall, 0.55, 0.05, 0.05, std('#7a5a3a'), u, v, 0.11); // a hammer
    box(wall, 0.07, 0.2, 0.08, steel, u + 0.28, v, 0.11);
    [u, v] = at(230, 120);
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 8, 24), std('#d87a2a', { metalness: 0.6, roughness: 0.4 }));
    coil.position.set(u, v, 0.12);
    wall.add(coil);
    [u, v] = at(451, 125);
    box(wall, 0.12, 0.8, 0.04, std('#2a6ad8'), u, v, 0.11); // a level
  }
}

/** Rivet's red roll-around tool chest (its drawers face +x). */
export function toolChest(steel: M, steelLight: M): THREE.Group {
  const chest = new THREE.Group();
  const red = std('#c8302a', { metalness: 0.35, roughness: 0.35 });
  box(chest, 0.6, 0.95, 1.2, red, 0, 0.55, 0);
  box(chest, 0.62, 0.03, 1.22, steel, 0, 1.04, 0);
  for (let i = 0; i < 5; i++) {
    box(chest, 0.02, 0.012, 1.1, std('#7a1a16'), 0.305, 0.2 + i * 0.17, 0);
    box(chest, 0.04, 0.03, 0.5, steelLight, 0.32, 0.28 + i * 0.17, 0);
  }
  for (const z of [-0.5, 0.5]) for (const x of [-0.2, 0.2]) cyl(chest, 0.05, 0.05, 0.04, std('#1c1c1c'), x, 0.05, z, 10).rotation.x = Math.PI / 2;
  return chest;
}

/**
 * Rivet's bench top (its middle, at the top of the bench): a wooden top, a vise, a robot head he's fixing, a
 * soldering station, a magnifier lamp, a tablet, loose bolts (all kept low and off the middle, where he leans).
 */
export function benchDressing(steel: M, steelLight: M, print: THREE.Texture): THREE.Group {
  const b = new THREE.Group();
  box(b, 1.98, 0.05, 1.98, std('#9a7650', { roughness: 0.8 }), 0, 0.025, 0);
  const T = 0.05;
  // The vise, on the back left corner
  const vise = std('#2a5aa8', { metalness: 0.5, roughness: 0.4 });
  box(b, 0.24, 0.1, 0.18, vise, -0.72, T + 0.05, -0.78);
  box(b, 0.22, 0.12, 0.06, vise, -0.72, T + 0.16, -0.86);
  box(b, 0.22, 0.12, 0.06, vise, -0.72, T + 0.16, -0.7);
  cyl(b, 0.012, 0.012, 0.3, steelLight, -0.72, T + 0.16, -0.58, 6).rotation.x = Math.PI / 2;
  // The head, open
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 14, 0, Math.PI * 1.6), std('#d6dce2', { metalness: 0.3, roughness: 0.35, side: THREE.DoubleSide }));
  head.position.set(0.45, T + 0.19, 0.35);
  head.rotation.y = 2.2;
  b.add(head);
  box(b, 0.2, 0.06, 0.02, lit('#5fe8ff', 0.4), 0.45 + 0.02, T + 0.21, 0.35 + 0.16).rotation.y = 0.3;
  cyl(b, 0.09, 0.11, 0.04, steel, 0.45, T + 0.02, 0.35, 16); // its stand
  for (const [dx, col] of [[-0.04, '#ff5a4a'], [0.03, '#ffd23f']] as const) {
    const w = cyl(b, 0.008, 0.008, 0.3, std(col), 0.45 + dx + 0.12, T + 0.08, 0.35 - 0.12, 6);
    w.rotation.z = 1.2;
  }
  // The soldering station, its iron in the stand
  box(b, 0.22, 0.1, 0.16, std('#1e2228'), 0.75, T + 0.05, -0.7);
  box(b, 0.06, 0.03, 0.01, lit('#ff6a3a', 1.2), 0.75, T + 0.06, -0.615);
  const iron = cyl(b, 0.015, 0.02, 0.24, std('#3a3a3a'), 0.62, T + 0.14, -0.72, 8);
  iron.rotation.z = 0.6;
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 6, 14), steelLight);
  coil.position.set(0.6, T + 0.1, -0.72);
  coil.rotation.y = Math.PI / 2;
  b.add(coil);
  // The magnifier lamp, arched over the head
  cyl(b, 0.08, 0.09, 0.03, steel, 0.85, T + 0.015, 0.75, 16);
  const rod = (from: THREE.Vector3, to: THREE.Vector3) => {
    const d = to.clone().sub(from);
    const r = cyl(b, 0.014, 0.014, d.length(), steelLight, 0, 0, 0, 6);
    r.position.copy(from).addScaledVector(d, 0.5);
    r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  };
  const elbowAt = new THREE.Vector3(0.82, T + 0.5, 0.66);
  rod(new THREE.Vector3(0.85, T + 0.03, 0.75), elbowAt);
  rod(elbowAt, new THREE.Vector3(0.58, T + 0.42, 0.46));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 20), std('#e8e8e8'));
  ring.position.set(0.5, T + 0.4, 0.42);
  ring.rotation.x = Math.PI / 2 - 0.4;
  b.add(ring);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.08, 20), lit('#fff4d8', 0.6));
  lens.position.copy(ring.position);
  lens.rotation.x = -Math.PI / 2 + 0.4;
  b.add(lens);
  // A tablet with the blueprint on it, a tray of screws, bolts about
  const tab = box(b, 0.3, 0.015, 0.22, std('#111418'), -0.3, T + 0.008, 0.6);
  tab.rotation.y = 0.3;
  const tabScreen = plane(b, 0.27, 0.19, new THREE.MeshBasicMaterial({ map: print }), -0.3, T + 0.017, 0.6);
  tabScreen.rotation.set(-Math.PI / 2, 0, 0.3);
  box(b, 0.26, 0.03, 0.16, steelLight, -0.75, T + 0.015, 0.2);
  const bolt = std('#c8ccd2', { metalness: 0.8, roughness: 0.3 });
  const br = rng(23);
  for (let i = 0; i < 10; i++) {
    const nut = cyl(b, 0.018, 0.018, 0.014, bolt, -0.9 + br() * 0.4, T + 0.007, -0.1 + br() * 0.6, 6);
    nut.rotation.y = br() * 3;
  }
  return b;
}

// --- The shop ---

/** The whole dressing, round the room's middle. `update` runs the arm, the fan, the lights and the screens. */
export function shop(room: ShopRoom): { root: THREE.Group; update: (t: number, dt: number) => void } {
  const root = new THREE.Group();
  const { halfX: X, halfZ: Z, ceiling: C } = room;
  const steel = std('#3a424c', { metalness: 0.6, roughness: 0.4 });
  const steelLight = std('#6a747e', { metalness: 0.6, roughness: 0.35 });
  const yellow = std('#e8b230', { roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: '#a8d8ff', transparent: true, opacity: 0.16, metalness: 0.9, roughness: 0.05, depthWrite: false });
  const clad = claddingTexture();
  const wains = wainscotTexture();
  const sky = skylineTexture();

  const north = wallFrame(root, 0, -Z, 0);
  const south = wallFrame(root, 0, Z, Math.PI); // along it: -x
  const west = wallFrame(root, -X, 0, Math.PI / 2); // along it: -z
  const east = wallFrame(root, X, 0, -Math.PI / 2); // along it: +z
  const DOOR = 2.7;
  cladWall(north, X * 2, C, clad, wains, yellow);
  cladWall(south, X * 2, C, clad, wains, yellow, [[-DOOR, DOOR]]);
  cladWall(west, Z * 2, C, clad, wains, yellow);
  cladWall(east, Z * 2, C, clad, wains, yellow);

  // Columns: at the corners and between the windows
  for (const u of [-2, 2]) column(north, u, C, steel);
  for (const u of [-3.4, 3.4]) column(south, u, C, steel);
  for (const u of [4.3, -2.6]) column(west, u, C, steel);
  for (const u of [-4.3, 2.6]) column(east, u, C, steel);
  for (const [x, z] of [[-X, -Z], [X, -Z], [-X, Z], [X, Z]]) {
    box(root, 0.36, C, 0.36, steel, x - Math.sign(x) * 0.18, C / 2, z - Math.sign(z) * 0.18);
  }

  // Windows: tall ones down each side, a strip of small ones high along the back
  factoryWindow(west, 6, 1.9, 2.2, 2.5, 4, 5, sky, 0.05, steel, glass);
  factoryWindow(west, -1.0, 1.9, 2.2, 2.5, 4, 5, sky, 0.3, steel, glass);
  factoryWindow(east, -6, 1.9, 2.2, 2.5, 4, 5, sky, 0.55, steel, glass);
  factoryWindow(east, 0.6, 1.9, 2.2, 2.5, 4, 5, sky, 0.75, steel, glass);
  factoryWindow(north, -4.6, 4.45, 4.2, 0.6, 6, 1, sky, 0.1, steel, glass);
  factoryWindow(north, 4.6, 4.45, 4.2, 0.6, 6, 1, sky, 0.45, steel, glass);

  // The neon sign, between the clerestories, on a dark backing board
  box(north, 3.6, 1.16, 0.06, std('#15191e', { metalness: 0.4, roughness: 0.5 }), 0, 4.2, 0.07);
  for (const [x, y] of [[-1.7, 3.7], [1.7, 3.7], [-1.7, 4.7], [1.7, 4.7]]) cyl(north, 0.03, 0.03, 0.06, steelLight, x, y, 0.12, 8).rotation.x = Math.PI / 2;
  const neonMat = new THREE.MeshBasicMaterial({ map: neonTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const neon = plane(north, 3.5, 1.1, neonMat, 0, 4.2, 0.11);
  neon.receiveShadow = false;
  const neonLight = new THREE.PointLight('#ff6a7a', 3, 6, 1.6);
  neonLight.position.set(0, 4.0, -Z + 0.8);
  root.add(neonLight);

  // The blueprint of you, between the trophy wall and the notes board
  box(north, 2.3, 1.5, 0.03, std('#1a1e22'), 0, 2.15, 0.05);
  const print = blueprintTexture();
  plane(north, 2.2, 1.4, new THREE.MeshStandardMaterial({ map: print, roughness: 0.9, emissive: '#ffffff', emissiveMap: print, emissiveIntensity: 0.12 }), 0, 2.15, 0.07);
  for (const x of [-1.05, 1.05]) box(north, 0.06, 0.06, 0.02, std('#d83a3a'), x, 2.8, 0.09);

  // Gas bottles chained in the back corner
  for (const [i, col] of ['#2f7a3a', '#8a929a', '#3a5a9a'].entries()) {
    const x = -X + 0.62 + i * 0.3;
    cyl(root, 0.13, 0.13, 1.25, std(col, { metalness: 0.4, roughness: 0.4 }), x, 0.625, -Z + 0.32);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(col, { metalness: 0.4, roughness: 0.4 }));
    dome.position.set(x, 1.25, -Z + 0.32);
    root.add(dome);
    cyl(root, 0.04, 0.05, 0.14, steelLight, x, 1.42, -Z + 0.32, 10);
  }
  box(root, 1.0, 0.04, 0.04, steelLight, -X + 0.92, 0.95, -Z + 0.47);

  // The server cabinet in the other corner, its lights blinking
  const rack = new THREE.Group();
  rack.position.set(X - 0.5, 0, -Z + 0.36);
  root.add(rack);
  box(rack, 0.72, 2.1, 0.6, std('#16191e', { metalness: 0.5, roughness: 0.45 }), 0, 1.05, 0);
  box(rack, 0.62, 1.9, 0.02, std('#0b0d10', { metalness: 0.6, roughness: 0.2 }), 0, 1.05, 0.31);
  const ledOn = [lit('#3fff8a', 2), lit('#3fc8ff', 2), lit('#ffb02a', 2)];
  const ledOff = std('#1c2a22');
  const leds: THREE.Mesh[] = [];
  for (let row = 0; row < 12; row++) {
    box(rack, 0.58, 0.012, 0.02, std('#2a3038'), 0, 0.22 + row * 0.15, 0.325);
    for (let k = 0; k < 4; k++) leds.push(box(rack, 0.03, 0.02, 0.02, ledOff, -0.24 + k * 0.05, 0.27 + row * 0.15, 0.33));
  }

  // Ceiling: a dark deck, trusses across, LED panels between them, a duct down one side
  const deckTex = canvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#272b31';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b1e22';
    for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 6, h);
  }, true);
  const ceil = new THREE.Mesh(uvs(new THREE.PlaneGeometry(X * 2, Z * 2), X * 2, Z * 2), new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.8, metalness: 0.3 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = C - 0.02;
  root.add(ceil);
  const truss = std('#2c3440', { metalness: 0.6, roughness: 0.4 });
  for (const z of [-6, -2, 2, 6]) {
    box(root, X * 2, 0.08, 0.14, truss, 0, C - 0.55, z);
    box(root, X * 2, 0.08, 0.14, truss, 0, C - 0.08, z);
    for (let x = -X + 0.5; x < X - 0.4; x += 1) {
      const web = box(root, 0.05, 0.6, 0.06, truss, x + 0.25, C - 0.31, z);
      web.rotation.z = Math.floor(x + X) % 2 ? 0.7 : -0.7;
    }
  }
  const led = lit('#eaf6ff', 1.5);
  for (const x of [-4.2, -0.4, 4.6]) for (const z of [-4, 0, 4]) {
    box(root, 0.36, 0.05, 2.6, std('#c8ccd2', { metalness: 0.5 }), x, C - 0.05, z);
    box(root, 0.28, 0.02, 2.5, led, x, C - 0.085, z);
  }
  const duct = std('#9aa2aa', { metalness: 0.75, roughness: 0.3 });
  const ductRun = cyl(root, 0.28, 0.28, Z * 2, duct, 2.4, C - 0.95, 0, 20);
  ductRun.rotation.x = Math.PI / 2;
  for (let z = -Z + 1; z < Z; z += 2) {
    const band = cyl(root, 0.295, 0.295, 0.06, steelLight, 2.4, C - 0.95, z, 20);
    band.rotation.x = Math.PI / 2;
    box(root, 0.03, 0.62, 0.03, steel, 2.4, C - 0.36, z);
  }
  for (const z of [-5, 3]) {
    const vent = box(root, 0.4, 0.06, 0.4, steelLight, 2.4, C - 1.25, z);
    vent.rotation.y = Math.PI / 4;
  }
  // Cable trays down the long walls, full of cables
  for (const s of [-1, 1]) {
    const x = s * (X - 0.55);
    box(root, 0.36, 0.03, Z * 2 - 0.8, steel, x, C - 1.0, 0);
    for (const e of [-1, 1]) box(root, 0.02, 0.1, Z * 2 - 0.8, steel, x + e * 0.17, C - 0.96, 0);
    for (const [k, col] of ['#d83a3a', '#2a2a2a', '#2a6ad8', '#f2b233'].entries()) {
      const cable = cyl(root, 0.025, 0.025, Z * 2 - 0.9, std(col, { roughness: 0.8 }), x - 0.11 + k * 0.07, C - 0.96, 0, 6);
      cable.rotation.x = Math.PI / 2;
    }
  }

  // West wall, by Rivet's bench: a pegboard of tools, his red tool chest under it
  pegboard(west, 2.2, steel);
  const chest = toolChest(steel, steelLight);
  chest.position.set(-X + 0.36, 0, -2.2);
  root.add(chest);

  // Rivet's bench
  const bench = benchDressing(steel, steelLight, print);
  bench.position.set(room.bench.x, room.bench.top, room.bench.z);
  root.add(bench);

  // West wall, further down: the parts racks
  const rackW = 3.2;
  const parts = partsRack(rackW);
  parts.position.set(0, 0, 0.03);
  const partsAt = new THREE.Group();
  partsAt.position.set(-4.6, 0, 0);
  partsAt.add(parts);
  west.add(partsAt);

  // East wall: a desk of monitors (the diagnostics on you, readings, code)
  const desk = new THREE.Group();
  desk.position.set(-2.5, 0, 0.03);
  east.add(desk);
  box(desk, 2.8, 0.06, 0.75, std('#4a525c', { metalness: 0.4 }), 0, 0.82, 0.4);
  for (const x of [-1.3, 1.3]) box(desk, 0.06, 0.8, 0.65, steel, x, 0.4, 0.4);
  box(desk, 1.0, 0.55, 0.6, std('#2a3038', { metalness: 0.4 }), 0.8, 0.32, 0.4); // drawers
  const screens: THREE.CanvasTexture[] = [];
  for (const [i, kind] of (['graph', 'diag', 'code'] as const).entries()) {
    const x = (i - 1) * 0.82;
    const tex = screenTexture(kind);
    screens.push(tex);
    const mon = new THREE.Group();
    mon.position.set(x, 1.28, 0.22);
    mon.rotation.y = (1 - i) * 0.25;
    desk.add(mon);
    box(mon, 0.76, 0.48, 0.04, std('#111418'), 0, 0, 0);
    plane(mon, 0.7, 0.42, new THREE.MeshBasicMaterial({ map: tex }), 0, 0, 0.022);
    box(mon, 0.05, 0.3, 0.04, std('#111418'), 0, -0.36, -0.02);
    box(mon, 0.24, 0.02, 0.16, std('#111418'), 0, -0.44, 0.02);
  }
  box(desk, 0.6, 0.02, 0.18, std('#1a1d22'), 0, 0.86, 0.55); // keyboard
  cyl(desk, 0.045, 0.04, 0.1, std('#ff6a5a'), 0.6, 0.9, 0.6, 12); // Rivet's mug
  // A robot hand on the desk, being fixed
  box(desk, 0.18, 0.06, 0.2, std('#d6dce2', { metalness: 0.4 }), -0.95, 0.88, 0.6);
  for (let k = 0; k < 4; k++) box(desk, 0.03, 0.03, 0.14, std('#a8b0b8', { metalness: 0.6 }), -1.02 + k * 0.045, 0.88, 0.76);

  // The south wall: the roll-up door, its housing over it, the hazard sill, a fire extinguisher, a breaker panel, a fan
  const doorTex = canvasTex(256, 256, (g, w, h) => {
    for (let y = 0; y < h; y += 16) {
      g.fillStyle = '#8e949c';
      g.fillRect(0, y, w, 16);
      g.fillStyle = '#b0b6be';
      g.fillRect(0, y + 1, w, 3);
      g.fillStyle = '#62686f';
      g.fillRect(0, y + 13, w, 3);
    }
  });
  const DH = 4.0;
  plane(south, DOOR * 2, DH, new THREE.MeshStandardMaterial({ map: doorTex, metalness: 0.5, roughness: 0.45 }), 0, DH / 2, 0.05);
  for (let i = 0; i < 5; i++) {
    const w = (DOOR * 2 - 0.6) / 5;
    const u = -DOOR + 0.3 + w * (i + 0.5);
    const pane = new THREE.Mesh(uvs(new THREE.PlaneGeometry(w - 0.12, 0.42), (w - 0.12) / 12, 0.3, 0.2 + i * 0.07, 0), new THREE.MeshBasicMaterial({ map: sky }));
    pane.position.set(u, 2.9, 0.055);
    south.add(pane);
    box(south, w - 0.04, 0.5, 0.03, steelLight, u, 2.9, 0.045);
  }
  for (const s of [-1, 1]) box(south, 0.18, DH + 0.3, 0.2, steel, s * (DOOR + 0.09), (DH + 0.3) / 2, 0.1);
  box(south, DOOR * 2 + 0.4, 0.22, 0.22, steel, 0, DH + 0.11, 0.11);
  const drum = cyl(south, 0.32, 0.32, DOOR * 2 + 0.2, steelLight, 0, DH + 0.5, 0.36, 20);
  drum.rotation.z = Math.PI / 2;
  box(south, 0.35, 0.35, 0.3, std('#2a6ad8', { metalness: 0.4 }), DOOR + 0.35, DH + 0.5, 0.3); // its motor
  const hazard = hazardTexture();
  const sill = new THREE.Mesh(uvs(new THREE.PlaneGeometry(DOOR * 2, 0.4), DOOR * 2 * 2, 1), new THREE.MeshStandardMaterial({ map: hazard, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
  sill.rotation.x = -Math.PI / 2;
  sill.position.set(0, 0.006, 0.25);
  south.add(sill);
  // The extinguisher
  cyl(south, 0.09, 0.09, 0.5, std('#d8201a', { roughness: 0.35 }), 3.95, 0.75, 0.14, 14);
  cyl(south, 0.03, 0.04, 0.1, std('#222'), 3.95, 1.05, 0.14, 8);
  plane(south, 0.3, 0.3, new THREE.MeshStandardMaterial({ color: '#d8201a', emissive: '#801010', emissiveIntensity: 0.4 }), 3.95, 1.55, 0.03);
  // The breaker panel, its conduit up into the tray
  box(south, 0.7, 0.9, 0.14, std('#9aa2aa', { metalness: 0.5 }), -4.6, 1.6, 0.08);
  box(south, 0.04, 0.12, 0.02, std('#ffd23f'), -4.6, 1.95, 0.16);
  box(south, 0.06, C - 2.05, 0.06, steelLight, -4.45, 2.05 + (C - 2.05) / 2, 0.06);
  // The fan
  const fan = new THREE.Group();
  fan.position.set(5.2, 4.1, 0.1);
  south.add(fan);
  const fanRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 8, 32), steel);
  fan.add(fanRing);
  plane(fan, 1.0, 1.0, std('#0e1013'), 0, 0, -0.04);
  const blades = new THREE.Group();
  fan.add(blades);
  for (let k = 0; k < 5; k++) {
    const b = box(blades, 0.14, 0.44, 0.02, steelLight, 0, 0.22, 0);
    const piv = new THREE.Group();
    piv.rotation.z = (k / 5) * Math.PI * 2;
    piv.add(b);
    b.rotation.y = 0.4;
    blades.add(piv);
  }
  cyl(fan, 0.08, 0.08, 0.08, steel, 0, 0, 0.02, 12).rotation.x = Math.PI / 2;
  // Crates in the corner by the door
  const crate = (x: number, y: number, z: number, s: number, label: string, yaw: number) => {
    const m = new THREE.MeshStandardMaterial({ map: crateTexture(label), roughness: 0.95 });
    box(root, s, s, s, m, x, y + s / 2, z).rotation.y = yaw;
  };
  crate(-X + 0.55, 0, Z - 0.6, 0.9, 'PARTS', 0.05);
  crate(-X + 0.6, 0.9, Z - 0.6, 0.7, 'FRAGILE', -0.12);
  crate(-X + 1.55, 0, Z - 0.5, 0.7, 'SERVOS', 0.2);

  // The maintenance bay: a hoist gantry, a half-built robot hanging from it, the arm welding on its other arm
  const bay = new THREE.Group();
  bay.position.set(5.7, 0, 5.9);
  root.add(bay);
  const gantry = std('#f2b233', { metalness: 0.35, roughness: 0.45 });
  const GH = 3.8;
  for (const x of [-1.0, 1.0]) for (const z of [-1.6, 1.6]) {
    box(bay, 0.14, GH, 0.14, gantry, x, GH / 2, z);
    box(bay, 0.36, 0.04, 0.36, steel, x, 0.02, z);
  }
  for (const z of [-1.6, 1.6]) box(bay, 2.2, 0.16, 0.16, gantry, 0, GH, z);
  box(bay, 0.18, 0.24, 3.4, gantry, 0, GH + 0.04, 0); // the rail
  box(bay, 0.3, 0.2, 0.36, steel, 0, GH - 0.18, 0); // the trolley
  box(bay, 0.24, 0.3, 0.24, std('#2a6ad8', { metalness: 0.4 }), 0, GH - 0.42, 0); // the hoist
  const CHAIN_TOP = GH - 0.57, HANG = 1.85, HOOK = HANG + 1.05, BIG = 1.25;
  cyl(bay, 0.015, 0.015, CHAIN_TOP - HOOK, steelLight, 0, (CHAIN_TOP + HOOK) / 2, 0, 6);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12, Math.PI * 1.5), steelLight);
  hook.position.y = HOOK;
  bay.add(hook);
  const robot = halfBuiltRobot();
  robot.root.position.y = HANG;
  robot.root.scale.setScalar(BIG);
  robot.root.rotation.y = -Math.PI / 2 + 0.25; // facing the room
  bay.add(robot.root);
  // Slings from the hook to its shoulders (which run along z, the way it faces)
  for (const s of [-1, 1]) {
    const dz = s * 0.42 * BIG, dy = HOOK - (HANG + 0.62 * BIG);
    const sling = cyl(bay, 0.01, 0.01, Math.hypot(dz, dy), steelLight, 0, HANG + 0.62 * BIG + dy / 2, dz / 2, 4);
    sling.rotation.x = Math.atan2(-dz, dy);
  }
  // Painted lines round the bay, and walkway lines up the middle
  const line = (x: number, z: number, w: number, d: number, m: M) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, 0.007, z);
    p.receiveShadow = true;
    root.add(p);
  };
  const hazFloor = new THREE.MeshStandardMaterial({ map: hazard, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
  const BX0 = 3.3, BX1 = X - 0.05, BZ0 = 2.3, BZ1 = Z - 0.6;
  /** A hazard stripe on the floor, `len` long, along x or z. */
  const hz = (x: number, z: number, len: number, along: 'x' | 'z') => {
    const p = new THREE.Mesh(uvs(new THREE.PlaneGeometry(len, 0.16), len * 2, 1), hazFloor);
    p.rotation.set(-Math.PI / 2, 0, along === 'z' ? Math.PI / 2 : 0);
    p.position.set(x, 0.007, z);
    p.receiveShadow = true;
    root.add(p);
  };
  hz((BX0 + BX1) / 2, BZ0, BX1 - BX0, 'x');
  hz((BX0 + BX1) / 2, BZ1, BX1 - BX0, 'x');
  hz(BX0, (BZ0 + BZ1) / 2, BZ1 - BZ0, 'z');
  const paint = new THREE.MeshStandardMaterial({ color: '#e8b830', roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const x of [-1.5, 1.5]) line(x, 2.5, 0.1, 10, paint);
  // A charging pad by the bench: a ring on the floor, glowing
  const pad = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 40), new THREE.MeshBasicMaterial({ color: '#3fe0e8', transparent: true, opacity: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(-4, 0.008, 3.6);
  root.add(pad);

  // The arm, on its pedestal at the bay's edge
  const arm = robotArm();
  arm.root.position.set(4.2, 0, 6.6);
  root.add(arm.root);
  const weld = new THREE.PointLight('#9fe0ff', 0, 4, 1.8);
  root.add(weld);
  const sparkMat = new THREE.MeshBasicMaterial({ color: '#e8f8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), sparkMat);
  root.add(spark);
  const sparks: THREE.Mesh[] = [];
  const sparkVel: THREE.Vector3[] = [];
  const bitMat = new THREE.MeshBasicMaterial({ color: '#ffd27a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.015, 0.05), bitMat);
    s.visible = false;
    root.add(s);
    sparks.push(s);
    sparkVel.push(new THREE.Vector3());
  }
  // Where it welds: the robot's right shoulder (in the room's frame), and where it rests between passes
  robot.root.updateMatrixWorld(true);
  bay.updateMatrixWorld(true);
  const shoulderAt = new THREE.Vector3(0.5, 0.42, 0.05);
  robot.root.localToWorld(shoulderAt);
  root.worldToLocal(shoulderAt);
  const restAt = new THREE.Vector3(4.8, 1.75, 6.3);
  const target = new THREE.Vector3();
  const tipAt = new THREE.Vector3();
  const r = rng(17);
  root.userData.arm = { tip: tipAt, target, shoulderAt }; // (for checking it from the console)

  const update = (t: number, dt: number) => {
    // The arm: three passes along the seam, a rest, again
    const cycle = t % 9;
    const welding = cycle > 1.6 && cycle < 7;
    if (welding) {
      const k = (cycle - 1.6) / 5.4;
      target.copy(shoulderAt);
      target.y += Math.sin(k * Math.PI * 6) * 0.12;
      target.x += Math.cos(k * Math.PI * 6) * 0.05 - 0.05;
    } else target.copy(restAt);
    arm.reach(target, dt);
    arm.tip.getWorldPosition(tipAt);
    root.worldToLocal(tipAt);
    const close = welding && tipAt.distanceTo(target) < 0.15;
    const flick = close ? 0.5 + Math.random() * 0.5 : 0;
    weld.position.copy(tipAt);
    weld.intensity = flick * 7;
    spark.position.copy(tipAt);
    spark.visible = close;
    spark.scale.setScalar(0.6 + Math.random() * 0.8);
    for (let i = 0; i < sparks.length; i++) {
      const s = sparks[i], v = sparkVel[i];
      if (!s.visible && close && Math.random() < 0.3) {
        s.visible = true;
        s.position.copy(tipAt);
        v.set((r() - 0.5) * 2.4, r() * 1.6, (r() - 0.5) * 2.4);
        s.userData.life = 0.4 + r() * 0.4;
      }
      if (!s.visible) continue;
      v.y -= 9.8 * dt;
      s.position.addScaledVector(v, dt);
      s.lookAt(s.position.x + v.x, s.position.y + v.y, s.position.z + v.z);
      s.userData.life -= dt;
      if (s.userData.life <= 0 || s.position.y < 0.02) s.visible = false;
    }
    robot.core.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.5;
    blades.rotation.z = -t * 7;
    // The server lights: each its own rhythm
    for (let i = 0; i < leds.length; i++) {
      const on = Math.sin(t * (1.3 + (i % 7) * 0.9) + i * 2.1) > 0.2 - (i % 3) * 0.3;
      leds[i].material = on ? ledOn[i % 3] : ledOff;
    }
    screens[2].offset.y = (t * 0.12) % 1;
    neonMat.opacity = flicker(0.004) ? 0.4 : 1;
  };
  return { root, update };
}
