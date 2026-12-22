// FACE's dome, dressed (Mission 3; the level's walls are plain blocks, src/levels/mission3.ts). It pumped
// the sea out and built itself a hall:
//  - overhead, a force-field dome: a honeycomb of light, rippling, the sky through it;
//  - the tunnel in to it: its walls plated and striped like the hall's, a light strip down its ceiling, a
//    hazard edge on every step, a grating on the landing over the waterline, and a lamp over the door;
//  - the floor, the steps and the corner platforms plated in dark hex tiles, a ring etched under FACE;
//  - the walls clad in dark plates, cyan strips along them, and the pylons the same, an emitter on each
//    top: a hex crystal turning in a ring, beaming up to the dome.
import * as THREE from 'three';
import { STAIR } from '../game/gridLevel';
import { DOME_FLOOR, DOME_ROWS, MISSION3_SOURCE, PYLON, domeCells, domeFaces } from '../levels/mission3';
import { throb } from './calm';

const CYAN = '#5fe0ff';
const C = MISSION3_SOURCE.cell;
const WIDE = MISSION3_SOURCE.rows[0].length * C;
const WALL_TOP = 6;

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Hexagons (flat-topped) tiling a canvas that repeats: a w × h canvas holds 2 × 2 of them... */
function hexPath(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (k) g.lineTo(px, py);
    else g.moveTo(px, py);
  }
  g.closePath();
}

/** A honeycomb that tiles: `r` the hex radius; a canvas 3r across, √3r high holds one repeat. */
function honeycomb(r: number, scale: number, draw: (g: CanvasRenderingContext2D, x: number, y: number, r: number) => void, bg: string): THREE.CanvasTexture {
  const w = 3 * r * scale, h = Math.sqrt(3) * r * scale;
  return canvasTex(Math.round(w), Math.round(h), (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    const R = r * scale;
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) draw(g, x, y, R);
  });
}

/** Floor tiles: dark steel hexes with a bevel and a faint cyan seam. */
function floorTex(): THREE.CanvasTexture {
  return honeycomb(16, 4, (g, x, y, r) => {
    hexPath(g, x, y, r * 0.94);
    g.fillStyle = '#2c3c46';
    g.fill();
    hexPath(g, x, y, r * 0.8);
    g.fillStyle = '#364a56';
    g.fill();
    hexPath(g, x, y, r * 0.94);
    g.strokeStyle = 'rgba(95,224,255,0.35)';
    g.lineWidth = 3;
    g.stroke();
    // A bolt in the middle
    g.fillStyle = '#3a4a56';
    g.beginPath();
    g.arc(x, y, r * 0.08, 0, Math.PI * 2);
    g.fill();
  }, '#0a1218');
}

/** The dome: hex outlines, nothing between (the sky shows through). */
function fieldTex(): THREE.CanvasTexture {
  return honeycomb(16, 4, (g, x, y, r) => {
    hexPath(g, x, y, r * 0.92);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 2.5;
    g.stroke();
  }, '#000000');
}

/** A wall plate, 2 m wide: dark, a raised panel, a hex vent, a cyan strip across. */
function plateTex(): THREE.CanvasTexture {
  return canvasTex(128, 256, (g) => {
    g.fillStyle = '#141c22';
    g.fillRect(0, 0, 128, 256);
    g.fillStyle = '#222e36';
    g.fillRect(6, 6, 116, 244);
    g.fillStyle = '#2a3842';
    g.fillRect(12, 12, 104, 100);
    g.fillRect(12, 140, 104, 104);
    // A hex vent
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      hexPath(g, 34 + i * 20, 36 + j * 22 + (i % 2) * 11, 8);
      g.fillStyle = '#0c1216';
      g.fill();
    }
    // Rivets
    g.fillStyle = '#4a5a66';
    for (const y of [10, 124, 136, 246]) for (const x of [10, 64, 118]) g.fillRect(x - 2, y - 2, 4, 4);
  });
}

/** Hazard stripes, yellow and black, along a step's edge. */
function hazardTex(): THREE.CanvasTexture {
  const t = canvasTex(64, 8, (g) => {
    g.fillStyle = '#1a1a1a';
    g.fillRect(0, 0, 64, 8);
    g.fillStyle = '#f0c020';
    for (let x = -8; x < 64; x += 16) {
      g.beginPath();
      g.moveTo(x, 8);
      g.lineTo(x + 8, 0);
      g.lineTo(x + 16, 0);
      g.lineTo(x + 8, 8);
      g.fill();
    }
  });
  t.repeat.set(4, 1);
  return t;
}

export class DomeDressing {
  private readonly group = new THREE.Group();
  private readonly field: THREE.Mesh;
  private readonly fieldTex: THREE.CanvasTexture;
  private readonly lamp = new THREE.MeshBasicMaterial({ color: '#bff4ff', toneMapped: false });
  private readonly strips: THREE.MeshBasicMaterial;
  private readonly emitters: THREE.Group[] = [];
  private readonly beams: THREE.Mesh[] = [];
  private readonly lights: THREE.PointLight[] = [];
  private readonly etch: THREE.Mesh;

  constructor(scene: THREE.Object3D, centre: { x: number; z: number }) {
    scene.add(this.group);
    // The floor, steps and platforms: a hex tile over each cell's top, and the step faces plated
    const cells = domeCells();
    const tiles = floorTex();
    tiles.repeat.set(1, 2); // whole repeats a tile, so they meet
    const tileMat = new THREE.MeshStandardMaterial({ map: tiles, metalness: 0.6, roughness: 0.45, color: '#c8d8e0' });
    // (One mesh of them all, the pattern going on from each to the next by where it is, whatever's stairs)
    const S = STAIR.tread, at: number[] = [], uv: number[] = [], up: number[] = [], idx: number[] = [];
    cells.forEach((cell, i) => {
      for (const [dc, dr] of [[0, 0], [0, 1], [1, 1], [1, 0]]) {
        const x = (cell.c + dc) * S, z = (cell.r + dr) * S;
        at.push(x, cell.top + 0.015, z);
        uv.push(x / C, -z / C);
        up.push(0, 1, 0);
      }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const tileGeo = new THREE.BufferGeometry();
    tileGeo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    tileGeo.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3));
    tileGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    tileGeo.setIndex(idx);
    const tileSet = new THREE.Mesh(tileGeo, tileMat);
    tileSet.receiveShadow = true;
    this.group.add(tileSet);
    // Step and platform faces: where a cell's top stands over its neighbour's
    const top = new Map(cells.map((c) => [`${c.r},${c.c}`, c.top]));
    const faceGeo = new THREE.PlaneGeometry(1, 1);
    const plate = plateTex();
    const faceMat = new THREE.MeshStandardMaterial({ map: plate, metalness: 0.7, roughness: 0.4 });
    const stepFaces: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    for (const c of cells) {
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const below = top.get(`${c.r + dr},${c.c + dc}`);
        if (below === undefined || below >= c.top - 0.05) continue;
        const h = c.top - below;
        q.setFromEuler(new THREE.Euler(0, Math.atan2(dc, dr), 0));
        stepFaces.push(new THREE.Matrix4().compose(
          new THREE.Vector3((c.c + 0.5 + dc * 0.5) * S + dc * 0.015, below + h / 2, (c.r + 0.5 + dr * 0.5) * S + dr * 0.015),
          q,
          new THREE.Vector3(S, h, 1),
        ));
      }
    }
    if (stepFaces.length) {
      const set = new THREE.InstancedMesh(faceGeo, faceMat, stepFaces.length);
      stepFaces.forEach((mm, i) => set.setMatrixAt(i, mm));
      set.frustumCulled = false;
      this.group.add(set);
    }
    // The walls and pylons: a plate on every face turned to the hall, floor to top, cyan strips across
    const faces = domeFaces();
    const wallFaces: THREE.Matrix4[] = [];
    const stripMats: THREE.Matrix4[] = [];
    for (const f of faces) {
      const topY = f.pylon ? DOME_FLOOR + PYLON : WALL_TOP;
      const h = topY - f.floor;
      q.setFromEuler(new THREE.Euler(0, Math.atan2(f.normal.x, f.normal.z), 0));
      wallFaces.push(new THREE.Matrix4().compose(new THREE.Vector3(f.x + f.normal.x * 0.02, f.floor + h / 2, f.z + f.normal.z * 0.02), q, new THREE.Vector3(C, h, 1)));
      for (const y of f.pylon ? [DOME_FLOOR + 1.2, DOME_FLOOR + PYLON - 0.4] : [f.floor + 1.2, f.floor + 4.6, f.floor + 9]) {
        if (y > topY - 0.2) continue;
        stripMats.push(new THREE.Matrix4().compose(new THREE.Vector3(f.x + f.normal.x * 0.05, y, f.z + f.normal.z * 0.05), q, new THREE.Vector3(C * 0.98, 0.1, 1)));
      }
    }
    const plates = new THREE.InstancedMesh(faceGeo, faceMat, wallFaces.length);
    wallFaces.forEach((mm, i) => plates.setMatrixAt(i, mm));
    plates.receiveShadow = true;
    this.strips = new THREE.MeshBasicMaterial({ color: CYAN, toneMapped: false });
    const strips = new THREE.InstancedMesh(faceGeo, this.strips, stripMats.length);
    stripMats.forEach((mm, i) => strips.setMatrixAt(i, mm));
    plates.frustumCulled = strips.frustumCulled = false;
    this.group.add(plates, strips);
    // Pylon tops: a plate cap, an emitter turning above it, a beam up to the dome
    const pylons = new Map<string, { x: number; z: number }>();
    MISSION3_SOURCE.rows.slice(0, DOME_ROWS).forEach((row, r) => [...row].forEach((ch, c) => ch === 'Y' && pylons.set(`${r},${c}`, { x: (c + 0.5) * C, z: (r + 0.5) * C })));
    const capMat = new THREE.MeshStandardMaterial({ color: '#2a3842', metalness: 0.8, roughness: 0.3 });
    const crystalMat = new THREE.MeshStandardMaterial({ color: CYAN, emissive: CYAN, emissiveIntensity: 1.4, metalness: 0.2, roughness: 0.2, transparent: true, opacity: 0.9 });
    const beamMat = new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const domeR = WIDE / 2 - C * 0.5;
    const domeY = WALL_TOP;
    for (const p of pylons.values()) {
      const y0 = DOME_FLOOR + PYLON;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.3, 6), capMat);
      cap.position.set(p.x, y0 + 0.15, p.z);
      const e = new THREE.Group();
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), crystalMat);
      crystal.scale.y = 1.6;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 6, 24), capMat);
      ring.rotation.x = Math.PI / 2;
      e.add(crystal, ring);
      e.position.set(p.x, y0 + 1.1, p.z);
      // Up to the dome above it
      const dx = p.x - centre.x, dz = p.z - centre.z;
      const k = Math.min(1, Math.hypot(dx, dz) / domeR);
      const hit = domeY + Math.sqrt(Math.max(0, 1 - k * k)) * domeR * 0.55;
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, hit - (y0 + 1.1), 8, 1, true), beamMat.clone());
      beam.position.set(p.x, (hit + y0 + 1.1) / 2, p.z);
      this.group.add(cap, e, beam);
      this.emitters.push(e);
      this.beams.push(beam);
      const light = new THREE.PointLight(CYAN, 3, 9);
      light.position.set(p.x, y0 + 1.2, p.z);
      this.group.add(light);
      this.lights.push(light);
    }
    // The force field: a shallow dome of hexes over the hall, sitting on the walls
    this.fieldTex = fieldTex();
    this.fieldTex.repeat.set(36, 10);
    const fieldMat = new THREE.MeshBasicMaterial({ map: this.fieldTex, color: '#2a7a98', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.field = new THREE.Mesh(new THREE.SphereGeometry(domeR * 1.42, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), fieldMat);
    this.field.scale.y = 0.55 / 1.42;
    this.field.position.set(centre.x, domeY, centre.z);
    this.group.add(this.field);
    // The tunnel in: from the door's row down to the sea
    this.dressTunnel(faceMat, plate);
    // A ring etched in the floor under FACE
    this.etch = new THREE.Mesh(new THREE.RingGeometry(3.6, 3.85, 6, 1), new THREE.MeshBasicMaterial({ color: CYAN, transparent: true, opacity: 0.7, toneMapped: false }));
    this.etch.rotation.x = -Math.PI / 2;
    this.etch.position.set(centre.x, DOME_FLOOR + 0.03, centre.z);
    const inner = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.55, 6, 1), this.etch.material);
    inner.rotation.copy(this.etch.rotation);
    inner.position.copy(this.etch.position);
    this.group.add(this.etch, inner);
  }

  /** The tunnel into the dome: its walls clad, a light down its ceiling, its step edges striped. */
  private dressTunnel(plateMat: THREE.Material, _plate: THREE.Texture): void {
    const rows = MISSION3_SOURCE.rows;
    const tunnelCh = /^[0-7^d]$/;
    const cols = (r: number) => [...rows[r]].map((ch, c) => (tunnelCh.test(ch) || ch === 'D' ? c : -1)).filter((c) => c >= 0);
    const floorOf = (ch: string) => MISSION3_SOURCE.terrain[MISSION3_SOURCE.things[ch]?.on ?? ch][0].top;
    const plates: THREE.Matrix4[] = [];
    const strips: THREE.Matrix4[] = [];
    const edges: THREE.Matrix4[] = [];
    const lamps: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    for (let r = DOME_ROWS - 1; r < rows.length; r++) {
      const cs = cols(r);
      if (!cs.length || rows[r].includes('r')) break; // out into the reef
      const c0 = Math.min(...cs), c1 = Math.max(...cs) + 1;
      const floor = floorOf(rows[r][c0]);
      const roof = floor + 4.5;
      const z = (r + 0.5) * C;
      // Both side walls: a plate floor to roof, a strip along each at waist height
      for (const [x, nx] of [[c0 * C, 1], [c1 * C, -1]]) {
        q.setFromEuler(new THREE.Euler(0, nx > 0 ? Math.PI / 2 : -Math.PI / 2, 0));
        plates.push(new THREE.Matrix4().compose(new THREE.Vector3(x + nx * 0.02, floor + 2.25, z), q, new THREE.Vector3(C, 4.5, 1)));
        strips.push(new THREE.Matrix4().compose(new THREE.Vector3(x + nx * 0.05, floor + 1.1, z), q, new THREE.Vector3(C, 0.08, 1)));
        strips.push(new THREE.Matrix4().compose(new THREE.Vector3(x + nx * 0.05, floor + 3.9, z), q, new THREE.Vector3(C, 0.08, 1)));
      }
      // A light down the middle of the ceiling
      lamps.push(new THREE.Matrix4().compose(new THREE.Vector3(((c0 + c1) / 2) * C, roof - 0.04, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), new THREE.Vector3(0.35, C * 0.8, 1)));
      // A hazard edge where this step drops to the next one (either way)
      const next = rows[r + 1]?.[c0];
      if (next && tunnelCh.test(next)) {
        const d = floorOf(next) - floor;
        if (Math.abs(d) > 0.3) {
          const top = Math.max(floor, floorOf(next));
          edges.push(new THREE.Matrix4().compose(new THREE.Vector3(((c0 + c1) / 2) * C, top + 0.02, (r + 1) * C + (d > 0 ? 0.15 : -0.15)), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3((c1 - c0) * C, 0.3, 1)));
        }
      }
      if (rows[r][c0] === '^' || rows[r][c0] === 'D') {
        // Over the door, and over the landing: a real lamp
        const light = new THREE.PointLight(CYAN, rows[r][c0] === 'D' ? 4 : 3, 8);
        light.position.set(((c0 + c1) / 2) * C, roof - 0.6, z);
        this.group.add(light);
      }
    }
    const geo = new THREE.PlaneGeometry(1, 1);
    const add = (list: THREE.Matrix4[], mat: THREE.Material) => {
      if (!list.length) return;
      const m = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((mm, i) => m.setMatrixAt(i, mm));
      m.frustumCulled = false;
      this.group.add(m);
    };
    add(plates, plateMat);
    add(strips, this.strips);
    add(lamps, this.lamp);
    add(edges, new THREE.MeshBasicMaterial({ map: hazardTex(), toneMapped: false }));
  }

  /** `power`: how far the hall has powered up (its cinematic), 0 to 1: the pylons light one by one, then the field. */
  sync(time: number, fortified = false, power = 1): void {
    const field = Math.max(0, Math.min(1, (power - 0.45) / 0.55));
    this.fieldTex.offset.x = time * 0.004;
    // Rolling on from the rim up: a flicker as it catches
    const flicker = field < 1 && field > 0 ? 0.5 + 0.5 * throb(time, 60) : 1;
    (this.field.material as THREE.MeshBasicMaterial).opacity = ((0.22 + Math.sin(time * 0.9) * 0.06) * field + Math.sin(Math.PI * field) * 0.5) * flicker; // (a surge as it comes on)
    this.field.visible = field > 0;
    (this.field.material as THREE.MeshBasicMaterial).color.set(fortified ? '#8a6420' : '#2a7a98');
    this.lamp.color.setHSL(fortified ? 0.12 : 0.53, 1, 0.75 + Math.sin(time * 1.5) * 0.05);
    this.strips.color.setHSL(fortified ? 0.12 : 0.53, 1, (0.55 + Math.sin(time * 2) * 0.1) * (0.15 + 0.85 * power));
    const n = this.emitters.length;
    this.emitters.forEach((e, i) => {
      // Each pylon in turn
      const on = Math.max(0, Math.min(1, (power * (n + 1) - i) / 1.2));
      e.visible = on > 0;
      e.scale.setScalar(0.3 + on * 0.7);
      e.rotation.y = time * 1.2 + i;
      e.position.y = DOME_FLOOR + PYLON + 1.1 + Math.sin(time * 2 + i) * 0.1;
      this.lights[i].intensity = 3 * on;
      (this.beams[i].material as THREE.MeshBasicMaterial).opacity = (0.08 + Math.sin(time * 4) * 0.04) * on;
      this.beams[i].visible = on > 0.5;
    });
    this.etch.rotation.z = time * 0.2;
    (this.etch.material as THREE.MeshBasicMaterial).opacity = 0.7 * power;
  }
}
