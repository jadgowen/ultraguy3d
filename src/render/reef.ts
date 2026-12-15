// The reef's life (Mission 3, SURFACE TENSION): what grows on the seabed and swims over it, scattered by
// scenery (SceneryPlan.reef) over every patch of sea floor. None of it is solid.
//  - coral: branching coral (a clump of forking stalks), fan coral (a lattice, swaying), brain coral (a
//    grooved dome), tube sponges; in the reef's colours, tinted one by one.
//  - anemones: a cushion of tentacles that sway; starfish and urchins lying about.
//  - fish: little schools circling over the sand, each its own colour, tails beating.
//  - light: shafts down from the surface, slowly breathing.
import * as THREE from 'three';

/** A patch of sea floor: its box (x, z), the floor's height and the surface's. */
export interface ReefSpot {
  min: { x: number; z: number };
  max: { x: number; z: number };
  floor: number;
  top: number;
}

const CORAL = ['#ff7a8a', '#ff9a5a', '#e85aa8', '#ffd25a', '#a06ae8', '#ff6a5a', '#5ad8c8'];
const FISH = ['#ffd23f', '#ff8a3a', '#5ac8ff', '#ff5a8a', '#a8ff6a', '#ffffff'];

/** Instances of one geometry and material, each placed and tinted. */
class Many {
  private readonly mats: THREE.Matrix4[] = [];
  private readonly colours: THREE.Color[] = [];
  constructor(private readonly geo: THREE.BufferGeometry, private readonly mat: THREE.Material) {}
  add(o: THREE.Object3D, colour: string | THREE.Color): number {
    o.updateMatrix();
    this.mats.push(o.matrix.clone());
    this.colours.push(new THREE.Color(colour));
    return this.mats.length - 1;
  }
  get list(): readonly THREE.Matrix4[] {
    return this.mats;
  }
  build(root: THREE.Object3D, shadows = false): THREE.InstancedMesh | null {
    if (!this.mats.length) return null;
    const m = new THREE.InstancedMesh(this.geo, this.mat, this.mats.length);
    this.mats.forEach((x, i) => m.setMatrixAt(i, x));
    this.colours.forEach((c, i) => m.setColorAt(i, c));
    m.castShadow = shadows;
    m.receiveShadow = true;
    m.frustumCulled = false;
    root.add(m);
    return m;
  }
}

/** A fan coral's lattice: veins branching up and out, the rest see-through. */
function fanTexture(): THREE.CanvasTexture {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.strokeStyle = '#ffffff';
  g.lineCap = 'round';
  const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
    const x2 = x + Math.sin(a) * len, y2 = y - Math.cos(a) * len;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x2, y2);
    g.stroke();
    if (depth > 0) {
      branch(x2, y2, a - 0.38, len * 0.78, w * 0.75, depth - 1);
      branch(x2, y2, a + 0.38, len * 0.78, w * 0.75, depth - 1);
    }
  };
  branch(32, 64, 0, 16, 3, 5);
  // Cross-threads: the lattice
  g.lineWidth = 0.6;
  for (let y = 8; y < 56; y += 5) {
    g.beginPath();
    g.moveTo(32 - (60 - y) * 0.5, y);
    g.lineTo(32 + (60 - y) * 0.5, y);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A dome, grooved like a brain: rings of ridges pushed out and in. */
function brainGeo(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = geo.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.z, v.x), h = v.y;
    const k = 1 + Math.sin(a * 7 + h * 9) * 0.06 + Math.sin(h * 14) * 0.04;
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A starfish, flat, five arms. */
function starGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.12 : 0.32;
    if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

/** A fish, pointing +X: a body squeezed thin, a tail fin (its own mesh, so it can beat). */
function fishBody(): THREE.BufferGeometry {
  return new THREE.SphereGeometry(0.12, 8, 5).scale(1.6, 0.9, 0.45);
}
function fishTail(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.16, 0.1, 0, -0.16, -0.1, 0], 3));
  g.computeVertexNormals();
  return g; // (its base at the origin: it beats about it, set at the body's back)
}

export function reefLife(root: THREE.Object3D, spots: readonly ReefSpot[], rand: () => number): { update(time: number): void } {
  const o = new THREE.Object3D();
  const tinted = (extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, ...extra });
  const stalks = new Many(new THREE.CylinderGeometry(0.05, 0.08, 1, 5).translate(0, 0.5, 0), tinted({ flatShading: true }));
  const tips = new Many(new THREE.SphereGeometry(0.08, 6, 4), tinted({ emissive: '#ffffff', emissiveIntensity: 0.08 }));
  const fans = new Many(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), tinted({ map: fanTexture(), alphaTest: 0.4, side: THREE.DoubleSide }));
  const brains = new Many(brainGeo(), tinted({ flatShading: true, roughness: 0.9 }));
  const tubes = new Many(new THREE.CylinderGeometry(0.11, 0.09, 1, 8, 1, true).translate(0, 0.5, 0), tinted({ side: THREE.DoubleSide }));
  const anemoneBase = new Many(new THREE.CylinderGeometry(0.16, 0.2, 0.18, 8).translate(0, 0.09, 0), tinted());
  const tentacles = new Many(new THREE.ConeGeometry(0.025, 0.35, 4).translate(0, 0.175, 0), tinted({ emissive: '#ffffff', emissiveIntensity: 0.15 }));
  const stars = new Many(starGeo(), tinted({ roughness: 0.9 }));
  const urchins = new Many(new THREE.IcosahedronGeometry(0.14, 0), tinted({ flatShading: true }));
  const spines = new Many(new THREE.ConeGeometry(0.012, 0.3, 3).translate(0, 0.15, 0), new THREE.MeshStandardMaterial({ color: '#1a1030' }));
  const tentacleAt: { base: THREE.Matrix4; phase: number }[] = [];
  const fanAt: { base: THREE.Matrix4; phase: number }[] = [];

  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)];
  for (const s of spots) {
    const sx = s.max.x - s.min.x, sz = s.max.z - s.min.z;
    const depth = s.top - s.floor;
    const n = Math.floor((sx * sz) / 9 + rand());
    for (let i = 0; i < n; i++) {
      const x = s.min.x + 0.4 + rand() * (sx - 0.8), z = s.min.z + 0.4 + rand() * (sz - 0.8), y = s.floor;
      const colour = new THREE.Color(pick(CORAL)).offsetHSL((rand() - 0.5) * 0.04, 0, (rand() - 0.5) * 0.1);
      const kind = rand();
      if (kind < 0.3) {
        // Branching coral: stalks forking up and out, a bright tip on each
        const grow = (px: number, py: number, pz: number, yaw: number, tilt: number, len: number, depthLeft: number) => {
          o.position.set(px, py, pz);
          o.rotation.set(0, yaw, tilt, 'YXZ');
          o.scale.set(1, len, 1);
          stalks.add(o, colour);
          o.updateMatrix();
          const end = new THREE.Vector3(0, 1, 0).applyMatrix4(o.matrix);
          if (depthLeft === 0) {
            o.position.copy(end);
            o.rotation.set(0, 0, 0);
            o.scale.setScalar(1);
            tips.add(o, colour.clone().offsetHSL(0, 0, 0.15));
            return;
          }
          for (let k = 0; k < 2; k++) grow(end.x, end.y, end.z, yaw + (k ? 1.3 : -1.3) + rand() * 0.6, tilt * 0.6 + (k ? 0.45 : -0.45), len * 0.7, depthLeft - 1);
        };
        for (let k = 0; k < 3; k++) grow(x + (rand() - 0.5) * 0.3, y, z + (rand() - 0.5) * 0.3, rand() * 6, (rand() - 0.5) * 0.5, Math.min(depth * 0.3, 0.45 + rand() * 0.3), 2);
      } else if (kind < 0.45) {
        o.position.set(x, y, z);
        o.rotation.set(0, rand() * Math.PI, 0);
        o.scale.set(0.9 + rand() * 0.7, Math.min(depth * 0.5, 0.9 + rand() * 0.8), 1);
        o.updateMatrix();
        fanAt.push({ base: o.matrix.clone(), phase: rand() * 6 });
        fans.add(o, colour);
      } else if (kind < 0.62) {
        o.position.set(x, y - 0.05, z);
        o.rotation.set(0, rand() * 6, 0);
        const r = 0.25 + rand() * 0.35;
        o.scale.set(r, r * 0.8, r);
        brains.add(o, colour.clone().offsetHSL(0, -0.25, 0.05));
      } else if (kind < 0.74) {
        for (let k = 0; k < 3 + Math.floor(rand() * 3); k++) {
          o.position.set(x + (rand() - 0.5) * 0.4, y, z + (rand() - 0.5) * 0.4);
          o.rotation.set((rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.3);
          o.scale.set(1, Math.min(depth * 0.4, 0.3 + rand() * 0.6), 1);
          tubes.add(o, colour);
        }
      } else if (kind < 0.86) {
        // An anemone: its cushion, a ring of tentacles
        o.position.set(x, y, z);
        o.rotation.set(0, 0, 0);
        o.scale.setScalar(1);
        anemoneBase.add(o, colour.clone().offsetHSL(0, -0.2, -0.1));
        const tint = pick(['#ff9ad8', '#9affd8', '#ffe07a', '#c8a0ff']);
        for (let k = 0; k < 14; k++) {
          const a = (k / 14) * Math.PI * 2, r = k % 2 ? 0.1 : 0.05;
          o.position.set(x + Math.cos(a) * r, y + 0.16, z + Math.sin(a) * r);
          o.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
          o.updateMatrix();
          tentacleAt.push({ base: o.matrix.clone(), phase: x + z + k * 0.2 });
          tentacles.add(o, tint);
        }
      } else if (kind < 0.94) {
        o.position.set(x, y + 0.01, z);
        o.rotation.set(0, rand() * 6, 0);
        o.scale.setScalar(0.7 + rand() * 0.6);
        stars.add(o, pick(['#ff7a3a', '#ffb03a', '#e84a6a', '#a05ad8']));
      } else {
        o.position.set(x, y + 0.08, z);
        o.rotation.set(0, 0, 0);
        o.scale.setScalar(1);
        urchins.add(o, '#3a2050');
        for (let k = 0; k < 16; k++) {
          const a = rand() * Math.PI * 2, up = rand() * 1.3;
          o.position.set(x, y + 0.08, z);
          o.rotation.set(Math.cos(a) * up, 0, Math.sin(a) * up);
          spines.add(o, '#ffffff');
        }
      }
    }
  }
  for (const m of [stalks, tips, brains, tubes, anemoneBase, stars, urchins, spines]) m.build(root, true);
  const fanMesh = fans.build(root);
  const tentacleMesh = tentacles.build(root);

  // Schools of fish over the open sand (the patches wide enough to circle in)
  const schools: { c: THREE.Vector3; rx: number; rz: number; speed: number; phase: number; n: number; first: number }[] = [];
  const bodies = new Many(fishBody(), tinted({ roughness: 0.4, metalness: 0.2 }));
  const tails = new Many(fishTail(), tinted({ side: THREE.DoubleSide }));
  let count = 0;
  for (const s of spots) {
    const sx = s.max.x - s.min.x, sz = s.max.z - s.min.z;
    if (s.top - s.floor < 2.5 || sx * sz < 30 || rand() > 0.55) continue;
    const n = 6 + Math.floor(rand() * 8);
    const colour = pick(FISH);
    schools.push({
      c: new THREE.Vector3((s.min.x + s.max.x) / 2, s.floor + 1 + rand() * (s.top - s.floor - 2), (s.min.z + s.max.z) / 2),
      rx: Math.max(0.5, Math.min(sx / 2 - 0.8, 6)),
      rz: Math.max(0.5, Math.min(sz / 2 - 0.8, 6)),
      speed: (0.25 + rand() * 0.25) * (rand() < 0.5 ? -1 : 1),
      phase: rand() * 6,
      n,
      first: count,
    });
    for (let i = 0; i < n; i++) {
      o.position.set(0, -1e4, 0);
      bodies.add(o, new THREE.Color(colour).offsetHSL(0, 0, (rand() - 0.5) * 0.15));
      tails.add(o, colour);
    }
    count += n;
  }
  const bodyMesh = bodies.build(root);
  const tailMesh = tails.build(root);

  // Shafts of light down from the surface, over the open water
  const shafts: { m: THREE.Mesh; phase: number }[] = [];
  const shaftTex = (() => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 64);
    const side = g.createLinearGradient(0, 0, 16, 0);
    side.addColorStop(0, 'rgba(0,0,0,1)');
    side.addColorStop(0.5, 'rgba(0,0,0,0)');
    side.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = side;
    g.fillRect(0, 0, 16, 64);
    return new THREE.CanvasTexture(c);
  })();
  const shaftMat = new THREE.MeshBasicMaterial({ map: shaftTex, color: '#c8fff0', transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const s of spots) {
    const sx = s.max.x - s.min.x, sz = s.max.z - s.min.z;
    if (s.top - s.floor < 3) continue;
    for (let i = 0; i < Math.floor((sx * sz) / 40 + rand() * 0.6); i++) {
      const h = s.top - s.floor;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8 + rand() * 1.2, h).translate(0, -h / 2, 0), shaftMat.clone());
      m.position.set(s.min.x + rand() * sx, s.top, s.min.z + rand() * sz);
      m.rotation.set(0.18, rand() * Math.PI, 0.12, 'YXZ');
      m.renderOrder = 3;
      root.add(m);
      shafts.push({ m, phase: rand() * 6 });
    }
  }

  const tmp = new THREE.Matrix4(), turn = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  const back = new THREE.Matrix4().makeTranslation(-0.17, 0, 0);
  return {
    update(time) {
      if (tentacleMesh) {
        tentacleAt.forEach((t, i) => {
          turn.makeRotationX(Math.sin(time * 1.6 + t.phase) * 0.35);
          tmp.multiplyMatrices(t.base, turn);
          tentacleMesh.setMatrixAt(i, tmp);
        });
        tentacleMesh.instanceMatrix.needsUpdate = true;
      }
      if (fanMesh) {
        fanAt.forEach((f, i) => {
          turn.makeRotationX(Math.sin(time * 0.7 + f.phase) * 0.12);
          tmp.multiplyMatrices(f.base, turn);
          fanMesh.setMatrixAt(i, tmp);
        });
        fanMesh.instanceMatrix.needsUpdate = true;
      }
      if (bodyMesh && tailMesh) {
        for (const s of schools) {
          for (let i = 0; i < s.n; i++) {
            // Round their loop, each a little behind and beside the one ahead, bobbing
            const a = time * s.speed + s.phase - i * 0.09 * Math.sign(s.speed);
            const off = Math.sin(i * 2.4) * 0.5, up = Math.cos(i * 1.7) * 0.35;
            p.set(s.c.x + Math.cos(a) * (s.rx + off), s.c.y + up + Math.sin(time * 1.3 + i) * 0.12, s.c.z + Math.sin(a) * (s.rz + off));
            // Facing along the loop
            const dx = -Math.sin(a) * s.rx * Math.sign(s.speed), dz = Math.cos(a) * s.rz * Math.sign(s.speed);
            e.set(0, Math.atan2(-dz, dx), 0);
            q.setFromEuler(e);
            tmp.compose(p, q, one);
            bodyMesh.setMatrixAt(s.first + i, tmp);
            tmp.multiply(back);
            turn.makeRotationY(Math.sin(time * 14 + i) * 0.5);
            tmp.multiply(turn);
            tailMesh.setMatrixAt(s.first + i, tmp);
          }
        }
        bodyMesh.instanceMatrix.needsUpdate = true;
        tailMesh.instanceMatrix.needsUpdate = true;
      }
      for (const s of shafts) (s.m.material as THREE.MeshBasicMaterial).opacity = 0.1 + 0.08 * Math.sin(time * 0.4 + s.phase);
    },
  };
}
