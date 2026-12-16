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
import * as THREE from 'three';
import type { Box } from '../game/collision';
import type { Block } from '../game/level';

export interface WorksLayout {
  rooms: { n: number; z0: number; z1: number; y: number; h: number }[];
  doors: { n: number; z: number; dy: number }[];
  door: { x0: number; x1: number; h: number };
  width: number;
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

  constructor(scene: THREE.Object3D, layout: WorksLayout, blocks: readonly Block[], fields: readonly Box[]) {
    scene.add(this.root);
    const W = layout.width;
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
      for (const sx of [-3, 3]) {
        for (let z = r.z0 - 1.5; z > r.z1 + 1.5; z -= 4) {
          const l = Math.min(3, z - r.z1 - 1.5);
          if (l < 1) break;
          boxAt(bx(sx - 0.2, top - 0.14, z - l, sx + 0.2, top, z), housing);
          boxAt(bx(sx - 0.12, top - 0.16, z - l + 0.1, sx + 0.12, top - 0.13, z - 0.1), strip);
        }
      }
      const pipe = new THREE.CylinderGeometry(0.11, 0.11, len, 10).rotateX(Math.PI / 2);
      for (const side of [-1, 1]) {
        const x = side * (W - 0.22);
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

    // The scrub fields
    const emitter = new THREE.MeshStandardMaterial({ color: '#2a1414', emissive: RED, emissiveIntensity: 0.8, roughness: 0.4, metalness: 0.6 });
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

  /** A field flares (it scrubbed something here). */
  scrub(at: { z: number }): void {
    for (const f of this.fields) if (Math.abs(at.z - (f.box.min.z + f.box.max.z) / 2) < 3) f.flare = 1;
  }

  sync(time: number, dt: number, shut: (gate: string) => boolean): void {
    for (const b of this.beltMats) b.mat.map!.offset.y = -((time * b.speed) / 1.2) % 1;
    for (const f of this.fields) {
      f.flare = Math.max(0, f.flare - dt * 2.5);
      f.mat.uniforms.time.value = time;
      f.mat.uniforms.flare.value = f.flare;
    }
    for (const l of this.lamps) {
      const red = !!l.gate && shut(l.gate);
      for (const m of l.mats) m.color.set(red ? (Math.floor(time * 2) % 2 ? RED : '#801810') : GREEN);
    }
  }
}
