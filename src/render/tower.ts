// VERTEX's water tower, dressed (Mission 1; the level's walls are plain blocks, src/levels/mission1.ts):
//  - a roof: a great wooden cone with an overhang, a skylight hatch open in the middle (VERTEX drops in
//    through it), rafters under it, and a ring of light where the hatch is;
//  - windows round the walls, inside and out, tall and lit, with sunlight slanting in through them;
//  - inside, the walls clad in riveted steel plates, painted, with steel hoops round them, steel posts in
//    the corners, pipes up the walls, a pressure gauge; a hazard stripe along the ledge's edge;
//  - the floor VERTEX breaks: deck plates with a target painted on them (they go when it goes);
//  - work lamps hanging from the rafters.
import * as THREE from 'three';
import { TOWER_HALL } from '../levels/mission1';

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, nearest = false): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (nearest) t.magFilter = THREE.NearestFilter;
  return t;
}

/** A steel plate, 2 m square: painted, worn at the edges, a row of rivets round it, a seam. */
function plateTex(): THREE.CanvasTexture {
  return canvasTex(128, 128, (g) => {
    g.fillStyle = '#3c5a60';
    g.fillRect(0, 0, 128, 128);
    // Mottled paint
    for (let i = 0; i < 260; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(20,40,44,0.18)' : 'rgba(120,150,150,0.12)';
      const s = 2 + Math.random() * 7;
      g.fillRect(Math.random() * 128, Math.random() * 128, s, s);
    }
    // Rust streaks under the rivets
    for (let i = 0; i < 6; i++) {
      g.fillStyle = 'rgba(140,70,30,0.25)';
      g.fillRect(8 + Math.random() * 112, 8, 2 + Math.random() * 2, 20 + Math.random() * 60);
    }
    // The seam, and a bevel
    g.fillStyle = '#1a2628';
    g.fillRect(0, 0, 128, 3);
    g.fillRect(0, 0, 3, 128);
    g.fillStyle = 'rgba(200,230,230,0.2)';
    g.fillRect(3, 3, 125, 2);
    g.fillRect(3, 3, 2, 125);
    // Rivets
    for (let k = 10; k < 128; k += 13) {
      for (const [x, y] of [[k, 9], [9, k], [k, 120], [120, k]]) {
        g.fillStyle = '#20303a';
        g.fillRect(x - 2, y - 1, 4, 4);
        g.fillStyle = '#90aab0';
        g.fillRect(x - 2, y - 2, 3, 2);
      }
    }
  });
}

/** Wooden shingles for the roof. */
function shingleTex(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = '#5a3a28';
    g.fillRect(0, 0, 64, 64);
    for (let row = 0; row < 4; row++) {
      const off = row % 2 ? 8 : 0;
      for (let x = -16; x < 64; x += 16) {
        const shade = 70 + Math.floor(Math.random() * 30);
        g.fillStyle = `rgb(${shade + 30},${shade},${shade - 25})`;
        g.fillRect(x + off + 1, row * 16 + 1, 14, 14);
        g.fillStyle = 'rgba(0,0,0,0.35)';
        g.fillRect(x + off + 1, row * 16 + 13, 14, 2);
      }
    }
  });
}

/** Deck plates, 2 m square, diamond tread, with a seam. */
function deckTex(): THREE.CanvasTexture {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = '#5c6470';
    g.fillRect(0, 0, 64, 64);
    for (let y = 2; y < 64; y += 6) for (let x = (y / 6) % 2 ? 2 : 5; x < 64; x += 6) {
      g.fillStyle = '#7c8694';
      g.fillRect(x, y, 3, 1);
      g.fillStyle = '#464c56';
      g.fillRect(x, y + 1, 3, 1);
    }
    g.fillStyle = '#2c3038';
    g.fillRect(0, 0, 64, 2);
    g.fillRect(0, 0, 2, 64);
  }, true);
}

/** Yellow and black, slanted. */
function hazardTex(): THREE.CanvasTexture {
  return canvasTex(64, 16, (g) => {
    g.fillStyle = '#16161a';
    g.fillRect(0, 0, 64, 16);
    g.fillStyle = '#f2c230';
    for (let x = -16; x < 80; x += 16) {
      g.beginPath();
      g.moveTo(x, 16);
      g.lineTo(x + 8, 16);
      g.lineTo(x + 16, 0);
      g.lineTo(x + 8, 0);
      g.fill();
    }
  });
}

/** A target painted on the floor: rings, cross-hairs, and VERTEX's lime. */
function targetTex(): THREE.CanvasTexture {
  return canvasTex(256, 256, (g) => {
    g.clearRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(200,240,64,0.55)';
    g.lineWidth = 6;
    for (const r of [120, 84, 48]) {
      g.beginPath();
      g.arc(128, 128, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.fillStyle = 'rgba(200,240,64,0.55)';
    g.beginPath();
    g.arc(128, 128, 14, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(128, 0);
    g.lineTo(128, 256);
    g.moveTo(0, 128);
    g.lineTo(256, 128);
    g.stroke();
  });
}

export class TowerDressing {
  readonly group = new THREE.Group();
  /** The deck plates and the target: they go with the floor. */
  private readonly deck = new THREE.Group();
  private readonly shafts: THREE.MeshBasicMaterial;
  private readonly hatchGlow: THREE.MeshBasicMaterial;
  private readonly lamps: THREE.MeshBasicMaterial;

  constructor(root: THREE.Object3D) {
    const T = TOWER_HALL;
    const O = T.outer;
    const cx = (T.x0 + T.x1) / 2, cz = (T.z0 + T.z1) / 2;
    const w = T.x1 - T.x0, d = T.z1 - T.z0;
    const H = T.top;
    const steel = new THREE.MeshStandardMaterial({ color: '#2c3440', metalness: 0.75, roughness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: '#1c2028', metalness: 0.6, roughness: 0.5 });
    const copper = new THREE.MeshStandardMaterial({ color: '#a8643a', metalness: 0.8, roughness: 0.35 });
    const wood = new THREE.MeshStandardMaterial({ color: '#6a4630', roughness: 0.85 });

    // --- The walls inside: steel plates, from the ledge up to the roof (round the doorway) ---
    const plates = plateTex();
    const cladding = (len: number, from: number, to: number) => {
      const t = plates.clone();
      t.needsUpdate = true;
      t.repeat.set(len / 2, (to - from) / 2);
      return new THREE.MeshStandardMaterial({ map: t, metalness: 0.45, roughness: 0.6 });
    };
    const wall = (x: number, z: number, len: number, rotY: number, from = 0, to = H) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, to - from), cladding(len, from, to));
      m.position.set(x, (from + to) / 2, z);
      m.rotation.y = rotY;
      m.receiveShadow = true;
      this.group.add(m);
    };
    const e = 0.02;
    wall(cx, T.z0 + e, w, 0); // north, facing in (+z)
    wall(T.x0 + e, cz, d, Math.PI / 2); // west
    wall(T.x1 - e, cz, d, -Math.PI / 2); // east
    // South, with the doorway: either side of it, and over it
    const dw = T.door;
    wall((T.x0 + dw.x0) / 2, T.z1 - e, dw.x0 - T.x0, Math.PI);
    wall((dw.x1 + T.x1) / 2, T.z1 - e, T.x1 - dw.x1, Math.PI);
    wall((dw.x0 + dw.x1) / 2, T.z1 - e, dw.x1 - dw.x0, Math.PI, dw.top, H);
    // A frame round the doorway, hazard-striped
    const haz = hazardTex();
    const hazMat = new THREE.MeshStandardMaterial({ map: haz, roughness: 0.6 });
    for (const [x, ww, h, y] of [[dw.x0 - 0.15, 0.3, dw.top, dw.top / 2], [dw.x1 + 0.15, 0.3, dw.top, dw.top / 2], [(dw.x0 + dw.x1) / 2, dw.x1 - dw.x0 + 0.6, 0.3, dw.top + 0.15]]) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(ww, h, 0.12), hazMat);
      f.position.set(x, y, T.z1 - 0.06);
      this.group.add(f);
    }

    // --- Steel hoops round the tower, inside and out; posts up the corners ---
    for (const y of [3.2, 8.5, 13.6]) {
      for (const [x, z, lx, lz] of [
        [cx, T.z0 + 0.1, w, 0.2], [cx, T.z1 - 0.1, w, 0.2], [T.x0 + 0.1, cz, 0.2, d], [T.x1 - 0.1, cz, 0.2, d],
        [cx, O.z0 - 0.1, O.x1 - O.x0 + 0.4, 0.2], [cx, O.z1 + 0.1, O.x1 - O.x0 + 0.4, 0.2], [O.x0 - 0.1, cz, 0.2, O.z1 - O.z0 + 0.4], [O.x1 + 0.1, cz, 0.2, O.z1 - O.z0 + 0.4],
      ]) {
        if (y < dw.top + 0.5 && z > T.z1 - 0.5 && Math.abs(x - cx) < 1) continue; // (not across the doorway)
        const hoop = new THREE.Mesh(new THREE.BoxGeometry(lx, 0.35, lz), steel);
        hoop.position.set(x, y, z);
        hoop.castShadow = false;
        this.group.add(hoop);
      }
    }
    for (const [x, z] of [[T.x0 + 0.3, T.z0 + 0.3], [T.x1 - 0.3, T.z0 + 0.3], [T.x0 + 0.3, T.z1 - 0.3], [T.x1 - 0.3, T.z1 - 0.3]]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, H, 0.6), dark);
      post.position.set(x, H / 2, z);
      this.group.add(post);
    }

    // --- Pipes up the east wall, a valve wheel and a pressure gauge ---
    for (let i = 0; i < 3; i++) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, H - 1, 10), copper);
      pipe.position.set(T.x1 - 0.35, (H - 1) / 2 + 0.5, cz - 6 + i * 0.6);
      this.group.add(pipe);
      for (const y of [2, 6, 10, 14]) {
        const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.12, 0.45), dark);
        clamp.position.set(T.x1 - 0.2, y, cz - 6 + i * 0.6);
        this.group.add(clamp);
      }
    }
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 6, 20), new THREE.MeshStandardMaterial({ color: '#c03028', metalness: 0.5, roughness: 0.4 }));
    wheel.position.set(T.x1 - 0.6, 2.6, cz - 5.4);
    wheel.rotation.y = Math.PI / 2;
    const gauge = new THREE.Group();
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), new THREE.MeshBasicMaterial({ color: '#f0ead8' }));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.06, 6, 24), copper);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.02), new THREE.MeshBasicMaterial({ color: '#c03028' }));
    needle.position.set(0.08, 0.12, 0.02);
    needle.rotation.z = -0.7;
    gauge.add(face, rim, needle);
    gauge.position.set(T.x1 - 0.06, 3.6, cz - 3.6);
    gauge.rotation.y = -Math.PI / 2;
    this.group.add(wheel, gauge);

    // --- Windows: three a side, tall, high up; lit glass inside and out, sunlight slanting in ---
    const glass = new THREE.MeshBasicMaterial({ color: '#cfe8ff' });
    const frame = new THREE.MeshStandardMaterial({ color: '#202630', metalness: 0.7, roughness: 0.4 });
    this.shafts = new THREE.MeshBasicMaterial({ color: '#fff2cc', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const winW = 1.8, winH = 3.6, winY = 9.6;
    const window_ = (x: number, z: number, rotY: number, thick: number, shaft: boolean) => {
      const g = new THREE.Group();
      g.position.set(x, winY, z);
      g.rotation.y = rotY;
      // Glass on both faces of the wall (the wall's this thick), four panes by its mullions
      for (const side of [-1, 1]) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), glass);
        pane.position.z = side * (thick / 2 + 0.03);
        if (side < 0) pane.rotation.y = Math.PI;
        g.add(pane);
        for (const [fx, fy, fw, fh] of [[0, winH / 2, winW + 0.3, 0.18], [0, -winH / 2, winW + 0.5, 0.25], [-winW / 2, 0, 0.18, winH], [winW / 2, 0, 0.18, winH], [0, 0, 0.1, winH], [0, winH * 0.15, winW, 0.1]]) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.12), frame);
          bar.position.set(fx, fy, side * (thick / 2 + 0.07));
          g.add(bar);
        }
      }
      // A shaft of light falling in and down, away from the window
      if (shaft) {
        const len = 13;
        const s = new THREE.Mesh(new THREE.BoxGeometry(winW * 0.9, len, winH * 0.25), this.shafts);
        s.position.set(0, -len / 2 + 1.5, -(thick / 2) - len * 0.35);
        s.rotation.x = -0.7;
        g.add(s);
      }
      this.group.add(g);
    };
    const thick = T.x0 - O.x0;
    for (const k of [-1, 0, 1]) {
      // (shafts only from the south and west: the sun's side)
      window_(cx + k * w * 0.3, (T.z0 + O.z0) / 2, Math.PI, thick, false);
      window_(cx + k * w * 0.3, (T.z1 + O.z1) / 2, 0, thick, true);
      window_((T.x0 + O.x0) / 2, cz + k * d * 0.3, -Math.PI / 2, thick, true);
      window_((T.x1 + O.x1) / 2, cz + k * d * 0.3, Math.PI / 2, thick, false);
    }

    // --- The roof: a wooden cone over it all, the hatch open in the middle ---
    const span = Math.hypot(O.x1 - O.x0, O.z1 - O.z0) / 2 + 1.2;
    const hatch = 3.2, rise = 7;
    const shingles = shingleTex();
    shingles.repeat.set(24, 6);
    const roofMat = new THREE.MeshStandardMaterial({ map: shingles, roughness: 0.9, side: THREE.DoubleSide });
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(hatch, span, rise, 48, 1, true), roofMat);
    cone.position.set(cx, H + rise / 2 - 0.3, cz);
    cone.castShadow = true;
    cone.receiveShadow = true;
    this.group.add(cone);
    // A trim round the eave
    const eave = new THREE.Mesh(new THREE.TorusGeometry(span, 0.18, 6, 64), steel);
    eave.rotation.x = Math.PI / 2;
    eave.position.set(cx, H - 0.3, cz);
    this.group.add(eave);
    // Under it, a ceiling where the walls stop, so the gap from the walls to the cone is shut
    const ceilMat = new THREE.MeshStandardMaterial({ color: '#2a2018', roughness: 0.9, side: THREE.DoubleSide });
    const ceilShape = new THREE.Shape([new THREE.Vector2(O.x0 - 1.5, O.z0 - 1.5), new THREE.Vector2(O.x1 + 1.5, O.z0 - 1.5), new THREE.Vector2(O.x1 + 1.5, O.z1 + 1.5), new THREE.Vector2(O.x0 - 1.5, O.z1 + 1.5)]);
    const inner = new THREE.Path([new THREE.Vector2(T.x0, T.z0), new THREE.Vector2(T.x0, T.z1), new THREE.Vector2(T.x1, T.z1), new THREE.Vector2(T.x1, T.z0)]);
    ceilShape.holes.push(inner);
    const ceil = new THREE.Mesh(new THREE.ShapeGeometry(ceilShape), ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.y = H + 0.03;
    // (ShapeGeometry is in x,y; rotated down, y becomes z)
    this.group.add(ceil);
    // Rafters, from the hatch out to the walls; a ring round the hatch
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const reach = Math.min(Math.abs(w / 2 / (Math.cos(a) || 1e-6)), Math.abs(d / 2 / (Math.sin(a) || 1e-6))) - hatch;
      const run = Math.hypot(reach, rise * (reach / (span - hatch)));
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, run), wood);
      const mid = hatch + reach / 2;
      const y0 = H + rise - 0.6, y1 = H + rise - 0.6 - rise * (reach / (span - hatch));
      beam.position.set(cx + Math.cos(a) * mid, (y0 + y1) / 2, cz + Math.sin(a) * mid);
      beam.rotation.order = 'YXZ';
      beam.rotation.y = -a + Math.PI / 2;
      beam.rotation.x = Math.atan2(y0 - y1, reach);
      beam.castShadow = true;
      this.group.add(beam);
    }
    const collar = new THREE.Mesh(new THREE.TorusGeometry(hatch, 0.3, 8, 32), steel);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(cx, H + rise - 0.3, cz);
    this.hatchGlow = new THREE.MeshBasicMaterial({ color: '#fff6dc', transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(hatch * 0.95, hatch * 1.5, H + rise - 0.5, 32, 1, true), this.hatchGlow);
    beam.position.set(cx, (H + rise - 0.5) / 2, cz);
    this.group.add(collar, beam);

    // --- Work lamps, hanging from the rafters ---
    this.lamps = new THREE.MeshBasicMaterial({ color: '#ffe6a8' });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const x = cx + Math.cos(a) * 9, z = cz + Math.sin(a) * 9;
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 3.5, 4), dark);
      cord.position.set(x, H + 1.2, z);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.45, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#3a5a40', metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide }));
      shade.position.set(x, H - 0.6, z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), this.lamps);
      bulb.position.set(x, H - 0.78, z);
      this.group.add(cord, shade, bulb);
    }
    const warm = new THREE.PointLight('#ffd9a0', 30, 40, 1.4);
    warm.position.set(cx, H - 2, cz);
    this.group.add(warm);

    // --- The ledge's edge: a hazard stripe round the floor VERTEX breaks ---
    const stripe = hazardTex();
    const edgeMat = (len: number) => {
      const t = stripe.clone();
      t.needsUpdate = true;
      t.repeat.set(len / 2, 1);
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
    };
    const fx0 = T.x0 + 2, fx1 = T.x1 - 2, fz0 = T.z0 + 2, fz1 = T.z1 - 2;
    for (const [x, z, len, rot] of [[(fx0 + fx1) / 2, fz0 - 0.25, fx1 - fx0 + 1, 0], [(fx0 + fx1) / 2, fz1 + 0.25, fx1 - fx0 + 1, 0], [fx0 - 0.25, (fz0 + fz1) / 2, fz1 - fz0, Math.PI / 2], [fx1 + 0.25, (fz0 + fz1) / 2, fz1 - fz0, Math.PI / 2]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.5), edgeMat(len));
      m.rotation.set(-Math.PI / 2, 0, rot);
      m.position.set(x, 0.015, z);
      m.receiveShadow = true;
      this.group.add(m);
    }

    // --- The floor it breaks: deck plates, a target ---
    const deck = deckTex();
    deck.repeat.set((fx1 - fx0) / 2, (fz1 - fz0) / 2);
    const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(fx1 - fx0, fz1 - fz0), new THREE.MeshStandardMaterial({ map: deck, metalness: 0.5, roughness: 0.55 }));
    plateMesh.rotation.x = -Math.PI / 2;
    plateMesh.position.set((fx0 + fx1) / 2, 0.01, (fz0 + fz1) / 2);
    plateMesh.receiveShadow = true;
    const target = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ map: targetTex(), transparent: true, depthWrite: false }));
    target.rotation.x = -Math.PI / 2;
    target.position.set((fx0 + fx1) / 2, 0.02, (fz0 + fz1) / 2);
    this.deck.add(plateMesh, target);
    this.group.add(this.deck);

    root.add(this.group);
  }

  /** The floor's gone (VERTEX slammed through it), or back (a retry). */
  floor(here: boolean): void {
    this.deck.visible = here;
  }

  sync(time: number): void {
    this.shafts.opacity = 0.04 + Math.sin(time * 0.7) * 0.01;
    this.hatchGlow.opacity = 0.07 + Math.sin(time * 0.5 + 1) * 0.015;
  }
}
