// The Depth Works, dressed (Mission 4; src/levels/depthworks.ts).
//  - Each chamber: two strips of light along its ceiling, in lengths, and two pipes along each wall under it
//    (rust and teal) on brackets.
//  - Each doorway: a hazard-striped frame, both sides; over it the number of the chamber it leads to, lit;
//    a lamp each side of it, red while its gate's shut, green when it's open (and always, with no gate).
//  - The pale screen panels: a dark bezel round each, so you can tell them from the walls at a glance.
//  - The glass: a steel frame, a mullion every few metres.
//  - The sorting belts: rubber, ribbed, chevrons running the way they go; yellow rails along their sides.
//  - The scrub fields: a curtain of red light, scanlines running up it, emitter bars at the floor and
//    ceiling; it flares when it scrubs something.
//  - DEPTH's hall: steel ribs up the walls, gantries of sorting crates high up between them (over your head,
//    out of the way), DEPTH's bands of grey (pale to black, a depth map) along the walls, a sorting pad of
//    squares lit round its footing, and SORTING over the door. Its ceiling's four panels (one over each
//    quarter of its top): the one over the quarter whose hatch is next glows gold round its edge, brightly
//    while that hatch is open.
import * as THREE from 'three';
import type { Box } from '../game/collision';
import type { Block } from '../game/level';
import { COLLAPSE_PLANE } from './world';

export interface WorksLayout {
  rooms: { n: number; z0: number; z1: number; y: number; h: number; w: number }[];
  doors: { n: number; z: number; dy: number }[];
  door: { x0: number; x1: number; h: number };
  returns?: { gate: string; z: number; dy: number; of: number; over: Box; down: number };
  hall?: { x0: number; x1: number; z0: number; z1: number; y: number; h: number; depth: { x: number; z: number; half: number }; tiles: Box[]; over: Box[] };
}

const HAZARD = '#e0a820';
const RED = '#ff3a2a';
const GREEN = '#5cff9a';

/** A canvas texture: chevrons over ribbed rubber, pointing up the texture (v). */
function beltTexture(): THREE.CanvasTexture {
  const n = 64;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = '#1c1e22';
  g.fillRect(0, 0, n, n);
  for (let y = 0; y < n; y += 8) {
    g.fillStyle = '#2a2d33';
    g.fillRect(0, y, n, 3);
    g.fillStyle = '#121316';
    g.fillRect(0, y + 3, n, 1);
  }
  g.strokeStyle = '#d89a28';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(14, 44);
  g.lineTo(32, 22);
  g.lineTo(50, 44);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  return t;
}

/** A sign: a chamber's number, lit, on a dark plate. */
function signTexture(n: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#101418';
  g.fillRect(0, 0, 128, 64);
  g.strokeStyle = '#9adfff';
  g.lineWidth = 3;
  g.strokeRect(4, 4, 120, 56);
  g.fillStyle = '#9adfff';
  g.font = 'bold 40px monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(n === 9 ? 'END' : `0${n}`, 64, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const FIELD_SHADER = {
  vertex: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: `uniform float time; uniform float flare; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      float lines = 0.5 + 0.5 * sin(vUv.y * 140.0 - time * 9.0);
      float sweep = smoothstep(0.92, 1.0, fract(vUv.y * 0.6 - time * 0.35));
      float grain = hash(floor(vUv * vec2(90.0, 60.0)) + floor(time * 14.0));
      float edge = smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y);
      float a = (0.08 + 0.12 * lines + 0.35 * sweep + 0.06 * grain) * (0.5 + 0.5 * edge) + flare * 0.5;
      vec3 col = mix(vec3(1.0, 0.22, 0.16), vec3(1.0, 0.75, 0.6), sweep + flare * 0.6);
      gl_FragColor = vec4(col, a);
    }`,
};

export class WorksDressing {
  private readonly root = new THREE.Group();
  private readonly beltMats: { mat: THREE.MeshBasicMaterial; speed: number; length: number }[] = [];
  private readonly fields: { mat: THREE.ShaderMaterial; box: Box; flare: number }[] = [];
  private readonly lamps: { gate: string | null; mats: THREE.MeshBasicMaterial[] }[] = [];
  /** Returns' tally: a lamp for each machine; the arrows down to the hole. */
  private readonly tally: THREE.MeshBasicMaterial[] = [];
  private readonly arrows: THREE.MeshBasicMaterial[] = [];
  private readonly pad: THREE.MeshBasicMaterial[] = [];
  /** A gold frame under each of the hall ceiling's panels. */
  private readonly tileGlow: THREE.MeshBasicMaterial[] = [];

  constructor(scene: THREE.Object3D, layout: WorksLayout, blocks: readonly Block[], fields: readonly Box[]) {
    scene.add(this.root);
    const metal = new THREE.MeshStandardMaterial({ color: '#2a2f36', roughness: 0.45, metalness: 0.7 });
    const hazard = new THREE.MeshStandardMaterial({ color: HAZARD, roughness: 0.6, metalness: 0.2 });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      this.root.add(m);
      return m;
    };
    const boxAt = (b: Box, mat: THREE.Material) =>
      add(new THREE.BoxGeometry(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), mat, (b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
    const bx = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box => ({ min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 } });

    // The chambers: light strips along the ceiling, pipes along the walls
    const strip = new THREE.MeshBasicMaterial({ color: '#d8f0ff' });
    const housing = new THREE.MeshStandardMaterial({ color: '#1a1e24', roughness: 0.5, metalness: 0.6 });
    const pipeA = new THREE.MeshStandardMaterial({ color: '#8a4a26', roughness: 0.55, metalness: 0.5 });
    const pipeB = new THREE.MeshStandardMaterial({ color: '#2f6a70', roughness: 0.5, metalness: 0.5 });
    for (const r of layout.rooms) {
      const top = r.y + r.h;
      const len = r.z0 - r.z1;
      for (const sx of r.w > 10 ? [-r.w * 0.7, -r.w * 0.25, r.w * 0.25, r.w * 0.7] : [-3, 3]) {
        for (let z = r.z0 - 1.5; z > r.z1 + 1.5; z -= 4) {
          const l = Math.min(3, z - r.z1 - 1.5);
          if (l < 1) break;
          boxAt(bx(sx - 0.2, top - 0.14, z - l, sx + 0.2, top, z), housing);
          boxAt(bx(sx - 0.12, top - 0.16, z - l + 0.1, sx + 0.12, top - 0.13, z - 0.1), strip);
        }
      }
      const pipe = new THREE.CylinderGeometry(0.11, 0.11, len, 10).rotateX(Math.PI / 2);
      for (const side of [-1, 1]) {
        const x = side * (r.w - 0.22);
        add(pipe, pipeA, x, top - 0.7, (r.z0 + r.z1) / 2);
        add(pipe, pipeB, x - side * 0.05, top - 1.05, (r.z0 + r.z1) / 2);
        for (let z = r.z0 - 2; z > r.z1; z -= 4) boxAt(bx(x - 0.04 + side * 0.1, top - 1.25, z - 0.06, x + 0.04 + side * 0.1, top - 0.5, z + 0.06), metal);
      }
    }

    // The doorways: a striped frame both sides, the number over it, a lamp each side
    const D = layout.door;
    const gates = new Map<number, string>();
    for (const b of blocks) {
      if (!b.group?.startsWith('gate:')) continue;
      const d = layout.doors.find((dd) => b.max.z <= dd.z && b.min.z >= dd.z - 1);
      if (d) gates.set(d.n, b.group);
    }
    for (const d of layout.doors) {
      for (const face of [d.z + 0.06, d.z - 1.06]) {
        const z0 = face - 0.06, z1 = face + 0.06;
        boxAt(bx(D.x0 - 0.25, d.dy, z0, D.x0, d.dy + D.h + 0.25, z1), hazard);
        boxAt(bx(D.x1, d.dy, z0, D.x1 + 0.25, d.dy + D.h + 0.25, z1), hazard);
        boxAt(bx(D.x0, d.dy + D.h, z0, D.x1, d.dy + D.h + 0.25, z1), hazard);
        const sign = add(new THREE.PlaneGeometry(1.2, 0.6), new THREE.MeshBasicMaterial({ map: signTexture(d.n) }), (D.x0 + D.x1) / 2, d.dy + D.h + 0.7, face + (face > d.z ? 0.07 : -0.07));
        if (face < d.z) sign.rotation.y = Math.PI;
      }
      const mats: THREE.MeshBasicMaterial[] = [];
      const lampGeo = new THREE.SphereGeometry(0.09, 10, 6);
      for (const face of [d.z + 0.14, d.z - 1.14])
        for (const x of [D.x0 - 0.45, D.x1 + 0.45]) {
          const mat = new THREE.MeshBasicMaterial({ color: GREEN });
          add(lampGeo, mat, x, d.dy + D.h - 0.2, face);
          mats.push(mat);
        }
      this.lamps.push({ gate: gates.get(d.n) ?? null, mats });
    }

    // Returns: over its door, a lamp for each machine in there; under the panel over the hole, arrows down into it
    if (layout.returns) {
      const R = layout.returns, mid = (D.x0 + D.x1) / 2, y = R.dy + D.h + 1.5, wide = R.of * 0.42;
      boxAt(bx(mid - wide / 2 - 0.1, y - 0.25, R.z, mid + wide / 2 + 0.1, y + 0.25, R.z + 0.08), metal);
      for (let i = 0; i < R.of; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: RED });
        add(new THREE.BoxGeometry(0.28, 0.28, 0.08), mat, mid + (i - (R.of - 1) / 2) * 0.42, y, R.z + 0.12);
        this.tally.push(mat);
      }
      const chevron = new THREE.Shape([[-1, 0.5], [0, -0.3], [1, 0.5], [1, 0.05], [0, -0.75], [-1, 0.05]].map(([a, b]) => new THREE.Vector2(a, b)));
      const geo = new THREE.ShapeGeometry(chevron), x = (R.over.min.x + R.over.max.x) / 2, z = (R.over.min.z + R.over.max.z) / 2;
      for (let i = 0; i < 4; i++) {
        const mat = new THREE.MeshBasicMaterial({ color: HAZARD, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
        for (const turn of [0, Math.PI / 2]) add(geo, mat, x, R.over.min.y - 2.2 - i * 2.4, z).rotation.y = turn;
        this.arrows.push(mat);
      }
    }

    // The screen panels' bezels: a dark bar round each, across its thin side (seen from either face)
    const bezel = new THREE.MeshStandardMaterial({ color: '#15181c', roughness: 0.4, metalness: 0.6 });
    for (const b of blocks) {
      if (!b.screen || b.max.x - b.min.x > 20) continue;
      const size = { x: b.max.x - b.min.x, y: b.max.y - b.min.y, z: b.max.z - b.min.z };
      const thin = (['x', 'y', 'z'] as const).reduce((a, k) => (size[k] < size[a] ? k : a), 'x' as 'x' | 'y' | 'z');
      const [u, v] = (['x', 'y', 'z'] as const).filter((k) => k !== thin);
      const t = 0.1;
      const out = (k: 'x' | 'y' | 'z', lo: number, hi: number) => (k === thin ? [b.min[k] - 0.03, b.max[k] + 0.03] : [lo, hi]);
      for (const [ulo, uhi, vlo, vhi] of [
        [b.min[u] - t, b.max[u] + t, b.min[v] - t, b.min[v]],
        [b.min[u] - t, b.max[u] + t, b.max[v], b.max[v] + t],
        [b.min[u] - t, b.min[u], b.min[v], b.max[v]],
        [b.max[u], b.max[u] + t, b.min[v], b.max[v]],
      ]) {
        const r = { x: [0, 0], y: [0, 0], z: [0, 0] } as Record<'x' | 'y' | 'z', number[]>;
        r[u] = out(u, ulo, uhi);
        r[v] = out(v, vlo, vhi);
        r[thin] = out(thin, 0, 0);
        boxAt(bx(r.x[0], r.y[0], r.z[0], r.x[1], r.y[1], r.z[1]), bezel);
      }
    }

    // The glass: a frame, and a mullion every few metres along it
    for (const b of blocks) {
      if (!b.glass) continue;
      const alongX = b.max.x - b.min.x > b.max.z - b.min.z;
      const len = alongX ? b.max.x - b.min.x : b.max.z - b.min.z;
      const n = Math.max(1, Math.round(len / 3));
      for (let i = 0; i <= n; i++) {
        const at = (alongX ? b.min.x : b.min.z) + (len * i) / n;
        if (alongX) boxAt(bx(at - 0.07, b.min.y, b.min.z - 0.04, at + 0.07, b.max.y, b.max.z + 0.04), metal);
        else boxAt(bx(b.min.x - 0.04, b.min.y, at - 0.07, b.max.x + 0.04, b.max.y, at + 0.07), metal);
      }
      boxAt(bx(b.min.x - 0.05, b.min.y, b.min.z - 0.05, b.max.x + 0.05, b.min.y + 0.12, b.max.z + 0.05), metal);
    }

    // The belts
    const railMat = new THREE.MeshStandardMaterial({ color: HAZARD, roughness: 0.5, metalness: 0.4 });
    for (const b of blocks) {
      if (!b.belt) continue;
      const along = Math.abs(b.belt.z) >= Math.abs(b.belt.x) ? 'z' : 'x';
      const speed = along === 'z' ? b.belt.z : b.belt.x;
      const w = along === 'z' ? b.max.x - b.min.x : b.max.z - b.min.z;
      const l = along === 'z' ? b.max.z - b.min.z : b.max.x - b.min.x;
      const map = beltTexture();
      map.repeat.set(Math.max(1, Math.round(w / 1.2)), l / 1.2);
      const mat = new THREE.MeshBasicMaterial({ map, color: '#9aa0a8' });
      const top = add(new THREE.PlaneGeometry(w, l), mat, (b.min.x + b.max.x) / 2, b.max.y + 0.004, (b.min.z + b.max.z) / 2);
      top.rotation.x = -Math.PI / 2;
      // Chevrons point up the texture: turn it so they point the way it goes
      if (along === 'z') top.rotation.z = speed < 0 ? 0 : Math.PI;
      else top.rotation.z = speed < 0 ? Math.PI / 2 : -Math.PI / 2;
      this.beltMats.push({ mat, speed: Math.abs(speed), length: l });
      // Rails along its sides
      for (const side of [0, 1])
        if (along === 'z') {
          const x = side ? b.max.x : b.min.x;
          boxAt(bx(x - 0.06, b.max.y, b.min.z, x + 0.06, b.max.y + 0.1, b.max.z), railMat);
        } else {
          const z = side ? b.max.z : b.min.z;
          boxAt(bx(b.min.x, b.max.y, z - 0.06, b.max.x, b.max.y + 0.1, z + 0.06), railMat);
        }
    }

    if (layout.hall) this.dressHall(layout.hall, layout.door, metal, hazard, boxAt, add, bx);

    // The scrub fields
    const emitter = new THREE.MeshStandardMaterial({ color: '#2a1414', emissive: RED, emissiveIntensity: 0.8, roughness: 0.4, metalness: 0.6 });
    this.root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m) m.clippingPlanes = [COLLAPSE_PLANE];
    });
    for (const f of fields) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { time: { value: 0 }, flare: { value: 0 } },
        vertexShader: FIELD_SHADER.vertex,
        fragmentShader: FIELD_SHADER.fragment,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const zc = (f.min.z + f.max.z) / 2;
      const curtain = add(new THREE.PlaneGeometry(f.max.x - f.min.x, f.max.y - f.min.y), mat, (f.min.x + f.max.x) / 2, (f.min.y + f.max.y) / 2, zc);
      curtain.renderOrder = 3;
      boxAt(bx(f.min.x, f.min.y, zc - 0.15, f.max.x, f.min.y + 0.12, zc + 0.15), emitter);
      boxAt(bx(f.min.x, f.max.y - 0.12, zc - 0.15, f.max.x, f.max.y, zc + 0.15), emitter);
      this.fields.push({ mat, box: f, flare: 0 });
    }
  }

  private dressHall(
    H: NonNullable<WorksLayout['hall']>,
    D: WorksLayout['door'],
    metal: THREE.Material,
    hazard: THREE.Material,
    boxAt: (b: Box, mat: THREE.Material) => THREE.Mesh,
    add: (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => THREE.Mesh,
    bx: (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => Box,
  ): void {
    const top = H.y + H.h;
    // Ribs up the walls, every 6 m, a striped foot on each; along the side walls and the far one
    const ribs: { x: number; z: number; along: 'x' | 'z'; side: number }[] = [];
    for (let z = H.z0 - 3; z > H.z1 + 1; z -= 6) for (const side of [-1, 1]) ribs.push({ x: side < 0 ? H.x0 : H.x1, z, along: 'z', side });
    for (let x = H.x0 + 6; x < H.x1 - 1; x += 6) ribs.push({ x, z: H.z1, along: 'x', side: 1 });
    for (const r of ribs) {
      if (r.along === 'z') {
        const x0 = r.side < 0 ? r.x : r.x - 0.35, x1 = r.side < 0 ? r.x + 0.35 : r.x;
        boxAt(bx(x0, H.y, r.z - 0.3, x1, top, r.z + 0.3), metal);
        boxAt(bx(x0 - 0.02, H.y, r.z - 0.33, x1 + 0.02, H.y + 0.9, r.z + 0.33), hazard);
      } else {
        boxAt(bx(r.x - 0.3, H.y, r.z, r.x + 0.3, top, r.z + 0.35), metal);
        boxAt(bx(r.x - 0.33, H.y, r.z - 0.02, r.x + 0.33, H.y + 0.9, r.z + 0.37), hazard);
      }
    }
    // DEPTH's bands along the walls: eight of them, pale at the top to black at the foot
    const bandGeo = (len: number) => new THREE.PlaneGeometry(len, (H.h - 2) / 8);
    for (let i = 0; i < 8; i++) {
      const g = 0.85 - i * 0.1;
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(g, g, g * 1.04), transparent: true, opacity: 0.32, depthWrite: false });
      const y = top - 1 - ((H.h - 2) / 8) * (i + 0.5);
      const w = add(bandGeo(H.z0 - H.z1), mat, H.x0 + 0.03, y, (H.z0 + H.z1) / 2);
      w.rotation.y = Math.PI / 2;
      const e = add(bandGeo(H.z0 - H.z1), mat, H.x1 - 0.03, y, (H.z0 + H.z1) / 2);
      e.rotation.y = -Math.PI / 2;
      add(bandGeo(H.x1 - H.x0), mat, (H.x0 + H.x1) / 2, y, H.z1 + 0.03);
    }
    // Gantries high on the side walls between the ribs, with sorting crates on them (over your head)
    const crateMat = [
      new THREE.MeshStandardMaterial({ color: '#5a4a38', emissive: '#ffa030', emissiveIntensity: 0.35, roughness: 0.5, metalness: 0.3 }),
      new THREE.MeshStandardMaterial({ color: '#6a7280', emissive: '#9adfff', emissiveIntensity: 0.12, roughness: 0.6, metalness: 0.3 }),
    ];
    let k = 0;
    for (const side of [-1, 1]) {
      const wall = side < 0 ? H.x0 : H.x1;
      for (const deckY of [H.y + 6, H.y + 10.5]) {
        const out = wall - side * 1.6;
        boxAt(bx(Math.min(wall, out), deckY - 0.15, H.z1 + 1, Math.max(wall, out), deckY, H.z0 - 1), metal);
        boxAt(bx(out - 0.04, deckY, H.z1 + 1, out + 0.04, deckY + 0.9, H.z0 - 1), hazard); // its rail
        for (let z = H.z0 - 2; z > H.z1 + 2; z -= 1.3) {
          k++;
          if (k % 4 === 0) continue;
          const s = 0.8 + ((k * 7) % 3) * 0.1;
          const cx = wall - side * 0.75;
          boxAt(bx(cx - s / 2, deckY, z - s / 2, cx + s / 2, deckY + s, z + s / 2), crateMat[k % 2]);
          if (k % 3 === 0) boxAt(bx(cx - 0.35, deckY + s, z - 0.35, cx + 0.35, deckY + s + 0.7, z + 0.35), crateMat[(k + 1) % 2]);
        }
      }
    }
    // The sorting pad round its footing: squares, lit, dimming outward
    const d = H.depth;
    for (let i = 0; i < 4; i++) {
      const r = d.half + 1 + i * 1.6;
      const mat = new THREE.MeshBasicMaterial({ color: '#9adfff', transparent: true, opacity: 0.5 - i * 0.1, depthWrite: false });
      const ring = add(new THREE.RingGeometry(r - 0.08, r, 4, 1), mat, d.x, H.y + 0.012 + i * 0.001, d.z);
      ring.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
      ring.scale.setScalar(Math.SQRT2);
      this.pad.push(mat);
    }
    // A frame of gold light just under each ceiling panel (lit by sync, for the hatch that's next)
    for (const t of [...H.tiles, ...H.over]) {
      const w = t.max.x - t.min.x, d2 = t.max.z - t.min.z;
      const mat = new THREE.MeshBasicMaterial({ color: '#ffd040', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      const shape = new THREE.Shape();
      shape.moveTo(-w / 2 - 0.45, -d2 / 2 - 0.45).lineTo(w / 2 + 0.45, -d2 / 2 - 0.45).lineTo(w / 2 + 0.45, d2 / 2 + 0.45).lineTo(-w / 2 - 0.45, d2 / 2 + 0.45).closePath();
      const hole = new THREE.Path();
      hole.moveTo(-w / 2 + 0.05, -d2 / 2 + 0.05).lineTo(-w / 2 + 0.05, d2 / 2 - 0.05).lineTo(w / 2 - 0.05, d2 / 2 - 0.05).lineTo(w / 2 - 0.05, -d2 / 2 + 0.05).closePath();
      shape.holes.push(hole);
      const frame = add(new THREE.ShapeGeometry(shape), mat, (t.min.x + t.max.x) / 2, t.min.y - 0.02, (t.min.z + t.max.z) / 2);
      frame.rotation.x = Math.PI / 2;
      frame.renderOrder = 3;
      this.tileGlow.push(mat);
    }
    // SORTING over the door, inside
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 96;
    const g = c.getContext('2d')!;
    g.fillStyle = '#101418';
    g.fillRect(0, 0, 512, 96);
    g.strokeStyle = '#9adfff';
    g.lineWidth = 4;
    g.strokeRect(6, 6, 500, 84);
    g.fillStyle = '#9adfff';
    g.font = 'bold 56px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('SORTING', 256, 52);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(4, 0.75), new THREE.MeshBasicMaterial({ map: t }), (D.x0 + D.x1) / 2, H.y + 4.2, H.z0 - 0.05).rotation.y = Math.PI;
  }

  /** A field flares (it scrubbed something here). */
  scrub(at: { z: number }): void {
    for (const f of this.fields) if (Math.abs(at.z - (f.box.min.z + f.box.max.z) / 2) < 3) f.flare = 1;
  }

  /** `hatch`: DEPTH's next (or open) hatch, which quarter, and whether it's open now. In its last act, they're all
   *  open at once, and it's the four in the corners too: round and round, then in. */
  sync(time: number, dt: number, shut: (gate: string) => boolean, hatch: { i: number; open: boolean; act?: number } | null = null, returns: { left: number; over: boolean } | null = null): void {
    if (returns) {
      this.tally.forEach((m, i) => m.color.set(i < returns.left ? RED : GREEN));
      // Dim till there's a viewport on the panel over the hole; gone once the machines are
      this.arrows.forEach((m, i) => {
        m.color.set(returns.over ? GREEN : HAZARD);
        m.opacity = returns.left ? (returns.over ? 0.75 : 0.32) * (0.55 + 0.45 * Math.sin(time * 5 - i * 1.1)) : 0;
      });
    }
    this.tileGlow.forEach((m, i) => {
      const on = hatch?.act === 3 ? true : hatch?.act === 2 ? false : hatch?.i === i;
      const want = on ? (hatch!.open ? 0.85 + 0.15 * Math.sin(time * 10) : 0.22 + 0.1 * Math.sin(time * 3)) : 0;
      m.opacity += (want - m.opacity) * Math.min(1, dt * 8);
    });
    for (const b of this.beltMats) b.mat.map!.offset.y = -((time * b.speed) / 1.2) % 1;
    for (const f of this.fields) {
      f.flare = Math.max(0, f.flare - dt * 2.5);
      f.mat.uniforms.time.value = time;
      f.mat.uniforms.flare.value = f.flare;
    }
    this.pad.forEach((m, i) => (m.opacity = (0.45 - i * 0.1) * (0.6 + 0.4 * Math.sin(time * 2 - i * 0.9))));
    for (const l of this.lamps) {
      const red = !!l.gate && shut(l.gate);
      for (const m of l.mats) m.color.set(red ? (Math.floor(time * 2) % 2 ? RED : '#801810') : GREEN);
    }
  }
}
