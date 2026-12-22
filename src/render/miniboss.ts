// A miniboss's force field (src/game/miniboss.ts): a wall of orange light all the way round its ground, rising
// up out of the floor when it starts (and sinking when it's done), bands of light running up it, brightest at the
// floor where a glowing ring marks its foot.
import * as THREE from 'three';
import { MINI, type MinibossSpec, WALL, wallBox, wallLanes } from '../game/miniboss';
import { beat, throb } from './calm';

function stripes(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,140,60,0)');
  grad.addColorStop(0.75, 'rgba(255,140,60,0.35)');
  grad.addColorStop(1, 'rgba(255,220,160,0.9)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 16, 128);
  g.fillStyle = 'rgba(255,200,120,0.5)';
  for (let y = 0; y < 128; y += 16) g.fillRect(0, y, 16, 3);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

export class MinibossField {
  private readonly wall: THREE.Object3D;
  private readonly foot: THREE.Object3D;
  private readonly wallMat: THREE.MeshBasicMaterial;
  private readonly footMat: THREE.MeshBasicMaterial;
  private readonly tex = stripes();
  private up = 0;

  constructor(parent: THREE.Object3D, spec: MinibossSpec) {
    const h = MINI.height;
    this.wallMat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ff8a3a' });
    this.footMat = new THREE.MeshBasicMaterial({ color: '#ffb060', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const b = spec.box;
    if (b) {
      // A rectangle: a sheet along each side (but the wall machine's: its slab's the field there)
      const wall = new THREE.Group(), foot = new THREE.Group();
      const wz = spec.wall?.z;
      const sides: [number, number, number, number][] = [];
      if (wz === undefined || Math.abs(wz - b.z0) > 0.01) sides.push([b.x0, b.z0, b.x1, b.z0]);
      if (wz === undefined || Math.abs(wz - b.z1) > 0.01) sides.push([b.x0, b.z1, b.x1, b.z1]);
      sides.push([b.x0, b.z0, b.x0, b.z1], [b.x1, b.z0, b.x1, b.z1]);
      this.tex.repeat.set(6, 1);
      for (const [x0, z0, x1, z1] of sides) {
        const len = Math.hypot(x1 - x0, z1 - z0), yaw = -Math.atan2(z1 - z0, x1 - x0);
        const sheet = new THREE.Mesh(new THREE.PlaneGeometry(len, h).translate(0, h / 2, 0), this.wallMat);
        sheet.position.set((x0 + x1) / 2 - spec.at.x, 0, (z0 + z1) / 2 - spec.at.z);
        sheet.rotation.y = yaw;
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.6).rotateX(-Math.PI / 2), this.footMat);
        strip.position.copy(sheet.position);
        strip.rotation.y = yaw;
        wall.add(sheet);
        foot.add(strip);
      }
      this.wall = wall;
      this.foot = foot;
    } else {
      const geo = new THREE.CylinderGeometry(spec.radius, spec.radius, h, 64, 1, true).translate(0, h / 2, 0);
      this.tex.repeat.set(Math.round(spec.radius * 6), 1);
      this.wall = new THREE.Mesh(geo, this.wallMat);
      this.foot = new THREE.Mesh(new THREE.RingGeometry(spec.radius - 0.3, spec.radius + 0.3, 64).rotateX(-Math.PI / 2), this.footMat);
    }
    this.wall.position.set(spec.at.x, spec.at.y, spec.at.z);
    this.foot.position.set(spec.at.x, spec.at.y + 0.04, spec.at.z);
    this.wall.visible = this.foot.visible = false;
    this.wall.renderOrder = this.foot.renderOrder = 5;
    parent.add(this.wall, this.foot);
  }

  /** `on`: the field's up. */
  update(on: boolean, dt: number, time: number): void {
    this.up += ((on ? 1 : 0) - this.up) * Math.min(1, dt * (on ? 5 : 2.5));
    const k = this.up;
    const show = k > 0.01;
    this.wall.visible = this.foot.visible = show;
    if (!show) return;
    this.wall.scale.y = Math.max(0.01, k);
    this.wallMat.opacity = 0.55 * k + Math.sin(time * 7) * 0.05;
    this.footMat.opacity = 0.8 * k;
    this.tex.offset.y = -time * 0.35;
  }
}

/** Chevrons pointing away from the wall, for a burning lane's floor. */
function chevrons(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(255,60,20,0.55)';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(255,230,160,1)';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(6, 44);
  g.lineTo(32, 18);
  g.lineTo(58, 44);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The wall's armour: plates, seams and rivets, a band of hazard stripes along its foot. */
function armour(w: number, h: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const g = c.getContext('2d')!;
  g.fillStyle = '#3a3f48';
  g.fillRect(0, 0, 512, 384);
  const pw = 512 / Math.round(w / 2.5), ph = 384 / Math.round(h / 2.2);
  for (let y = 0; y < 384; y += ph) {
    for (let x = 0; x < 512; x += pw) {
      const shade = 52 + Math.floor(((x * 7 + y * 13) % 17) - 8);
      g.fillStyle = `rgb(${shade},${shade + 4},${shade + 12})`;
      g.fillRect(x + 3, y + 3, pw - 6, ph - 6);
      g.fillStyle = '#9aa2ac';
      for (const [rx, ry] of [[8, 8], [pw - 10, 8], [8, ph - 10], [pw - 10, ph - 10]]) g.fillRect(x + rx, y + ry, 3, 3);
    }
  }
  // Hazard stripes along its foot
  const band = 384 * (1.1 / h);
  g.save();
  g.beginPath();
  g.rect(0, 384 - band, 512, band);
  g.clip();
  g.fillStyle = '#ffb000';
  g.fillRect(0, 384 - band, 512, band);
  g.fillStyle = '#1a1a1a';
  for (let x = -band; x < 512 + band; x += band) {
    g.beginPath();
    g.moveTo(x, 384);
    g.lineTo(x + band * 0.5, 384);
    g.lineTo(x + band, 384 - band);
    g.lineTo(x + band * 0.5, 384 - band);
    g.fill();
  }
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * A wall machine (src/game/miniboss.ts WallSpec): its slab of armour across the field's end (its eyes are machines
 * of their own, drawn with the rest), buttresses between its lanes, orange running lights; each lane's floor, when
 * its eye's opening, flickering; burning, a sheet of red light floor to high up, chevrons racing away from the wall,
 * and a beam from the eye down into it. Beaten, it sinks into the floor.
 */
export class WallFx {
  private readonly slab = new THREE.Group();
  private readonly lanes: { carpet: THREE.Mesh; sheet: THREE.Mesh; beam: THREE.Mesh; carpetMat: THREE.MeshBasicMaterial; sheetMat: THREE.MeshBasicMaterial; beamMat: THREE.MeshBasicMaterial }[] = [];
  private readonly lights: THREE.MeshBasicMaterial;
  private readonly chev = chevrons();
  private readonly base: number;
  private sink = 0;

  constructor(parent: THREE.Object3D, private readonly spec: MinibossSpec) {
    const w = spec.wall!;
    const b = wallBox(spec);
    const W = b.max.x - b.min.x, H = b.max.y - b.min.y, D = b.max.z - b.min.z;
    // (lit a little from within: it has to read as a wall against a dark court)
    const face = new THREE.MeshStandardMaterial({ map: armour(W, H), metalness: 0.35, roughness: 0.55, emissive: '#5a4a40', emissiveIntensity: 0.35, color: '#c8ccd4' });
    const dark = new THREE.MeshStandardMaterial({ color: '#2a2e36', metalness: 0.6, roughness: 0.45 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), face);
    slab.castShadow = slab.receiveShadow = true;
    this.slab.add(slab);
    const front = w.face * (D / 2);
    // Buttresses between the lanes, and at its ends
    const lanes = wallLanes(spec);
    const xs = [b.min.x + 0.4, ...lanes.slice(0).sort((p, q) => p.min.x - q.min.x).slice(1).map((l) => l.min.x), b.max.x - 0.4];
    for (const x of xs) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.8, H - 0.6, 0.9), dark);
      rib.position.set(x - (b.min.x + W / 2), -0.3, front + w.face * 0.45);
      rib.castShadow = true;
      this.slab.add(rib);
    }
    // Battlements along its top
    for (let x = b.min.x + 0.9; x < b.max.x - 0.5; x += 1.8) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, D * 0.8), dark);
      m.position.set(x - (b.min.x + W / 2), H / 2 + 0.45, 0);
      this.slab.add(m);
    }
    // Running lights: a strip across it, high up, and round each eye's socket
    this.lights = new THREE.MeshBasicMaterial({ color: '#ff7a2a' });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.14, 0.06), this.lights);
    strip.position.set(0, H / 2 - 1.2, front + w.face * 0.04);
    this.slab.add(strip);
    for (const e of w.eyes) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.75, 32), this.lights);
      ring.position.set(e.x - (b.min.x + W / 2), spec.at.y + e.up - (b.min.y + H / 2), front + w.face * 0.03);
      if (w.face < 0) ring.rotation.y = Math.PI;
      this.slab.add(ring);
    }
    this.base = b.min.y + H / 2;
    this.slab.position.set(b.min.x + W / 2, this.base, b.min.z + D / 2);
    parent.add(this.slab);

    // Its lanes
    for (const [k, l] of lanes.entries()) {
      const lw = l.max.x - l.min.x, ll = l.max.z - l.min.z, lh = WALL.laneHeight;
      const cx = (l.min.x + l.max.x) / 2, cz = (l.min.z + l.max.z) / 2, fy = spec.at.y;
      const tex = this.chev.clone();
      tex.repeat.set(Math.max(1, Math.round(lw / 2.2)), Math.round(ll / 2.2));
      const carpetMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const carpet = new THREE.Mesh(new THREE.PlaneGeometry(lw - 0.2, ll).rotateX(-Math.PI / 2), carpetMat);
      if (w.face > 0) carpet.rotation.y = Math.PI; // (chevrons away from the wall)
      carpet.position.set(cx, fy + 0.06, cz);
      const sheetMat = new THREE.MeshBasicMaterial({ color: '#ff3a1a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const sheet = new THREE.Mesh(new THREE.BoxGeometry(lw - 0.2, lh, ll), sheetMat);
      sheet.position.set(cx, fy + lh / 2, cz);
      // The beam: from its eye down into the lane, a third of the way out
      const eye = w.eyes[k];
      const from = new THREE.Vector3(eye.x, fy + eye.up, w.z + w.face * WALL.eyeOut);
      const to = new THREE.Vector3(cx, fy, w.z + w.face * ll * 0.35);
      const len = from.distanceTo(to);
      const beamMat = new THREE.MeshBasicMaterial({ color: '#ffd0a0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, len, 12, 1, true), beamMat);
      beam.position.copy(from).add(to).multiplyScalar(0.5);
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
      carpet.renderOrder = sheet.renderOrder = beam.renderOrder = 6;
      carpet.visible = sheet.visible = beam.visible = false;
      parent.add(carpet, sheet, beam);
      this.lanes.push({ carpet, sheet, beam, carpetMat, sheetMat, beamMat });
    }
  }

  /** `state`: the miniboss's; `phase`/`turn`: its wall's turn (null: no wall state); `burning`: the lane on fire. */
  update(state: 'waiting' | 'on' | 'done', wall: { phase: string; turn: number } | null, burning: number, dt: number, time: number): void {
    const H = this.spec.wall!.height + 1;
    // Beaten: it sinks into the floor, shuddering
    this.sink = state === 'done' ? Math.min(1, this.sink + dt / 2.6) : 0;
    const k = this.sink * this.sink;
    this.slab.visible = k < 0.999;
    this.slab.position.y = this.base - k * (H + 0.5);
    if (this.sink > 0 && this.sink < 1) this.slab.rotation.z = Math.sin(time * 40) * 0.004 * (1 - this.sink);
    else this.slab.rotation.z = 0;
    this.lights.color.set(state === 'on' ? (Math.floor(time * 3) % 2 ? '#ff7a2a' : '#ff4a1a') : state === 'done' ? '#3a2a20' : '#ff7a2a');
    for (const [i, l] of this.lanes.entries()) {
      const warn = state === 'on' && wall?.phase === 'warn' && wall.turn === i;
      const live = burning === i;
      l.carpet.visible = warn || live;
      l.sheet.visible = l.beam.visible = live;
      l.carpetMat.opacity = live ? 0.75 + throb(time, 20) * 0.1 : warn ? (beat(time, 12) % 2 ? 0.45 : 0.1) : 0;
      l.sheetMat.opacity = live ? 0.13 + Math.sin(time * 13 + i) * 0.04 : 0;
      l.beamMat.opacity = live ? 0.6 + throb(time, 35) * 0.2 : 0;
      if (l.carpetMat.map) l.carpetMat.map.offset.y = -time * 1.6;
    }
  }
}
