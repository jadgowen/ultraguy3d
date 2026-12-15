// EDGE's foundry (Mission 2), dressed: the hall's steel roof trusses and the gantry crane over the casting pit,
// Black Jared's truck hanging from its hook on chains (swaying), the molten pit glowing under it; the two drop
// hammers (a frame over each bed, a heavy head on a piston, a lamp on the housing: green and lit when you can
// drop it, dark while it winds back up), conveyors along the side walls, ladles and sparks.
// The game side: src/game/edge.ts (the hammers), src/levels/mission2.ts (FOUNDRY, TRUCK).
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { EDGE, type Hammer, hammerDown, hammerReady } from '../game/edge';
import type { Vec3 } from '../game/collision';
import { truck } from './story';

export interface FoundryLayout {
  /** The floor (x, z), its height, the pit (z), the rail (z), the walls' height. */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  y: number;
  pit: { z0: number; z1: number };
  rail: { lo: number; hi: number };
  wall: number;
}

const STEEL = '#4a5058';
const HAZARD = '#f2b233';
const LIT = '#40ff80';
const DARK = '#3a1010';

const mat = (color: string, o: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.45, ...o });

function box(parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

/** Hazard stripes, for the beds' edges and the hammer heads. */
function stripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1a1a1a';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = HAZARD;
  for (let i = -64; i < 128; i += 22) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 11, 0);
    g.lineTo(i + 11 - 64, 64);
    g.lineTo(i - 64, 64);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Molten metal: bright veins on a dark crust, slid along as it churns. */
function moltenTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ff5a10';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = i % 3 ? 'rgba(80,16,0,0.55)' : 'rgba(255,220,120,0.7)';
    const r = 4 + ((i * 37) % 14);
    g.beginPath();
    g.arc((i * 53) % 128, (i * 29) % 128, r, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface HammerView {
  head: THREE.Group;
  lamp: THREE.Mesh;
  lampMat: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
  rod: THREE.Mesh;
  top: number;
  bed: Vec3;
  dust: number;
}

export class FoundryDressing {
  private readonly root = new THREE.Group();
  private readonly hammers: HammerView[] = [];
  private readonly truck: THREE.Group;
  private readonly chains: THREE.Mesh[] = [];
  private readonly hook: THREE.Group;
  private readonly molten: THREE.MeshBasicMaterial;
  private readonly pitLight: THREE.PointLight;
  private readonly belts: THREE.MeshStandardMaterial[] = [];
  private readonly sparks: THREE.Points;
  private readonly sparkV: Float32Array;
  private readonly at: Vec3;
  private readonly hookY: number;

  constructor(scene: THREE.Object3D, hammers: readonly Hammer[], f: FoundryLayout, truckAt: Vec3) {
    scene.add(this.root);
    const steel = mat(STEEL);
    const dark = mat('#2a2e34');
    const hazard = new THREE.MeshStandardMaterial({ map: stripeTexture(), metalness: 0.3, roughness: 0.6 });
    const cx = (f.x0 + f.x1) / 2;
    const w = f.x1 - f.x0;
    const z0 = f.pit.z0, z1 = f.z1;
    const top = f.wall + 2.5;
    this.at = { ...truckAt };

    // The roof: trusses across, every 5 m, and purlins along; open between (smoke goes out, light comes in)
    for (let z = z0 + 1; z < z1; z += 5) {
      box(this.root, w + 1, 0.35, 0.35, steel, cx, top, z);
      box(this.root, w + 1, 0.25, 0.25, steel, cx, top - 1.6, z);
      for (let k = 0; k <= 6; k++) {
        const x = f.x0 + (w * k) / 6;
        const strut = box(this.root, 0.18, 1.8, 0.18, steel, x, top - 0.8, z);
        strut.rotation.z = k % 2 ? 0.5 : -0.5;
      }
    }
    for (let k = 0; k <= 4; k++) box(this.root, 0.25, 0.25, z1 - z0, steel, f.x0 + (w * k) / 4, top + 0.3, (z0 + z1) / 2);

    // The gantry crane over the pit: rails on the side walls, its bridge across, its trolley over the truck
    const craneY = f.wall + 0.8;
    for (const x of [f.x0 + 0.3, f.x1 - 0.3]) box(this.root, 0.5, 0.5, z1 - z0, dark, x, craneY, (z0 + z1) / 2);
    box(this.root, w - 0.4, 0.9, 1.1, hazard, cx, craneY + 0.6, truckAt.z);
    box(this.root, 2.2, 1.0, 1.8, dark, truckAt.x, craneY - 0.1, truckAt.z);
    this.hookY = craneY - 0.6;

    // Jared's truck, on four chains to the hook block
    this.truck = truck();
    this.truck.position.set(truckAt.x, truckAt.y, truckAt.z);
    this.truck.rotation.y = Math.PI / 2;
    this.root.add(this.truck);
    this.hook = new THREE.Group();
    box(this.hook, 0.8, 0.6, 0.5, mat(HAZARD), 0, 0, 0);
    this.hook.position.set(truckAt.x, truckAt.y + 2.6 + 1.2, truckAt.z);
    this.root.add(this.hook);
    const chainMat = mat('#8a8f96', { metalness: 0.8, roughness: 0.3 });
    for (let i = 0; i < 5; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6).translate(0, 0.5, 0), chainMat);
      this.root.add(c);
      this.chains.push(c);
    }

    // The casting pit: molten metal far down, glowing up the walls; its lip
    this.molten = new THREE.MeshBasicMaterial({ map: moltenTexture(), color: '#ffffff' });
    this.molten.map!.repeat.set(w / 6, (f.pit.z1 - f.pit.z0) / 6);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(w, f.pit.z1 - f.pit.z0).rotateX(-Math.PI / 2), this.molten);
    pool.position.set(cx, f.y - 6, (f.pit.z0 + f.pit.z1) / 2);
    this.root.add(pool);
    for (const x of [f.x0, f.x1]) box(this.root, 0.3, 6, f.pit.z1 - f.pit.z0, mat('#3a2a24', { emissive: '#ff4010', emissiveIntensity: 0.25 }), x + (x === f.x0 ? 0.15 : -0.15), f.y - 3, (f.pit.z0 + f.pit.z1) / 2);
    box(this.root, w, 0.12, 0.3, hazard, cx, f.y + 1.02, f.rail.hi - 0.15);
    this.pitLight = new THREE.PointLight('#ff6a20', 30, 26, 1.6);
    this.pitLight.position.set(cx, f.y - 2, (f.pit.z0 + f.pit.z1) / 2);
    this.root.add(this.pitLight);

    // The drop hammers: two posts and a housing over each bed, the head on a rod, the lamp on the housing
    const H = EDGE.hammer;
    for (const h of hammers) {
      const bed = new THREE.Mesh(new THREE.CylinderGeometry(H.radius, H.radius + 0.15, 0.12, 32), hazard);
      bed.position.set(h.bed.x, h.bed.y + 0.06, h.bed.z);
      this.root.add(bed);
      box(this.root, H.radius * 1.3, 0.04, H.radius * 1.3, dark, h.bed.x, h.bed.y + 0.13, h.bed.z);
      const housingY = h.bed.y + H.top + 1.4;
      for (const s of [-1, 1]) box(this.root, 0.5, housingY + 0.4 - h.bed.y, 0.5, steel, h.bed.x + s * (H.radius + 0.5), (h.bed.y + housingY + 0.4) / 2, h.bed.z);
      box(this.root, H.radius * 2 + 1.6, 1.2, 1.4, dark, h.bed.x, housingY, h.bed.z);
      const head = new THREE.Group();
      box(head, H.radius * 1.5, 1.4, H.radius * 1.5, mat('#30343a', { metalness: 0.8, roughness: 0.3 }), 0, 0.7, 0);
      box(head, H.radius * 1.55, 0.25, H.radius * 1.55, hazard, 0, 1.3, 0);
      head.position.set(h.bed.x, h.bed.y + H.top, h.bed.z);
      this.root.add(head);
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1, 12).translate(0, 0.5, 0), mat('#c8ccd2', { metalness: 0.9, roughness: 0.15 }));
      this.root.add(rod);
      const lampMat = new THREE.MeshStandardMaterial({ color: '#202020', emissive: LIT, emissiveIntensity: 1.5 });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), lampMat);
      lamp.position.set(h.lamp.x, h.lamp.y, h.lamp.z);
      this.root.add(lamp);
      // (A cage round it)
      const cage = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: '#202020', wireframe: true }));
      cage.position.copy(lamp.position);
      this.root.add(cage);
      const light = new THREE.PointLight(LIT, 4, 7);
      light.position.copy(lamp.position);
      this.root.add(light);
      this.hammers.push({ head, lamp, lampMat, light, rod, top: housingY - 0.6, bed: { ...h.bed }, dust: 0 });
    }

    // Conveyors along the side walls (ingots riding them)
    for (const x of [f.x0 + 1.2, f.x1 - 1.2]) {
      const beltMat = new THREE.MeshStandardMaterial({ map: stripeTexture(), color: '#555', metalness: 0.4, roughness: 0.7 });
      beltMat.map!.repeat.set(1, (f.z1 - f.z0) / 2);
      this.belts.push(beltMat);
      box(this.root, 1.6, 0.9, f.z1 - f.z0 - 2, dark, x, f.y + 0.45, (f.z0 + f.z1) / 2);
      const belt = new THREE.Mesh(new THREE.PlaneGeometry(1.4, f.z1 - f.z0 - 2).rotateX(-Math.PI / 2), beltMat);
      belt.position.set(x, f.y + 0.92, (f.z0 + f.z1) / 2);
      this.root.add(belt);
    }

    // Sparks off the pit
    const n = 60;
    const pos = new Float32Array(n * 3);
    this.sparkV = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos.set([cx + (Math.random() - 0.5) * w, f.y - 4, f.pit.z0 + Math.random() * (f.pit.z1 - f.pit.z0)], i * 3);
      this.sparkV.set([(Math.random() - 0.5) * 2, 4 + Math.random() * 6, (Math.random() - 0.5) * 2], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sparks = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffb040', size: 0.12, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.sparks.userData = { cx, w, y: f.y, z0: f.pit.z0, z1: f.pit.z1 };
    this.root.add(this.sparks);
  }

  sync(b: Boss | null, time: number, dt: number): void {
    const e = b?.edge;
    // The truck sways on its chains; the chains run from its corners to the hook
    const sway = Math.sin(time * 0.9) * 0.05;
    this.truck.rotation.z = sway;
    this.truck.position.x = this.at.x + Math.sin(time * 0.9) * 0.15;
    const roof = this.at.y + 2.6;
    const corners: Vec3[] = [
      { x: -0.9, y: roof, z: -2.2 }, { x: 0.9, y: roof, z: -2.2 }, { x: -0.9, y: roof, z: 2.2 }, { x: 0.9, y: roof, z: 2.2 },
    ].map((c) => ({ x: this.truck.position.x + c.z, y: c.y, z: this.at.z + c.x }));
    const hook = this.hook.position;
    hook.x = this.truck.position.x;
    const span = (m: THREE.Mesh, a: Vec3, c: { x: number; y: number; z: number }) => {
      const d = new THREE.Vector3(c.x - a.x, c.y - a.y, c.z - a.z);
      m.position.set(a.x, a.y, a.z);
      m.scale.set(1, d.length(), 1);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    };
    corners.forEach((c, i) => span(this.chains[i], c, hook));
    span(this.chains[4], { x: hook.x, y: hook.y, z: hook.z }, { x: hook.x, y: this.hookY, z: hook.z });

    // The pit churns
    this.molten.map!.offset.set(time * 0.02, time * 0.035);
    this.pitLight.intensity = 26 + Math.sin(time * 3.1) * 4 + Math.sin(time * 7.3) * 2;
    for (const m of this.belts) m.map!.offset.y = -time * 0.4;
    const pos = this.sparks.geometry.getAttribute('position') as THREE.BufferAttribute;
    const a = pos.array as Float32Array;
    const u = this.sparks.userData as { cx: number; w: number; y: number; z0: number; z1: number };
    for (let i = 0; i < a.length / 3; i++) {
      this.sparkV[i * 3 + 1] -= 9.8 * dt;
      a[i * 3] += this.sparkV[i * 3] * dt;
      a[i * 3 + 1] += this.sparkV[i * 3 + 1] * dt;
      a[i * 3 + 2] += this.sparkV[i * 3 + 2] * dt;
      if (a[i * 3 + 1] < u.y - 5) {
        a.set([u.cx + (Math.random() - 0.5) * u.w, u.y - 4.5, u.z0 + Math.random() * (u.z1 - u.z0)], i * 3);
        this.sparkV.set([(Math.random() - 0.5) * 2, 5 + Math.random() * 7, (Math.random() - 0.5) * 2], i * 3);
      }
    }
    pos.needsUpdate = true;

    // The hammers: the head where it is, the rod from the housing down to it, the lamp lit or dark
    this.hammers.forEach((v, i) => {
      const h = e?.hammers[i];
      const k = h ? hammerDown(h) : 0;
      const y = v.bed.y + EDGE.hammer.top * (1 - k) + 0.12 * k;
      v.head.position.y = y;
      v.rod.position.set(v.bed.x, y + 1.4, v.bed.z);
      v.rod.scale.set(1, Math.max(0.1, v.top - (y + 1.4)), 1);
      const fight = !!b && b.mode !== 'dormant' && b.mode !== 'dead';
      const ready = !!h && hammerReady(h) && fight && b!.mode !== 'intro';
      const falling = !!h && h.state === 'falling';
      const flash = Math.floor(time * 10) % 2 === 0;
      v.lampMat.emissive.set(ready ? LIT : falling && flash ? '#ffffff' : DARK);
      v.lampMat.emissiveIntensity = ready ? 1.6 + Math.sin(time * 5 + i) * 0.4 : 0.6;
      v.light.color.set(ready ? LIT : '#ff3020');
      v.light.intensity = ready ? 5 : falling ? 6 : 0;
      v.head.rotation.y = h && h.state === 'down' ? Math.sin(time * 50) * 0.01 : 0;
    });
  }
}
