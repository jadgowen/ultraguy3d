// SKYBOX, to look at (src/flight/skybox.ts): a cube of painted sky, 26 m on a side, white seams down its
// edges. Day on the outside, night on the inside. Its near face is nine tiles of one picture; an outer tile
// opens by splitting down the middle, its halves sliding apart, and there's a gun behind it, its eye red.
// A broken tile is a scorched hole. When five are gone the face tips toward you off its bottom edge and
// falls away, and inside is its sun, wandering. Its horizons are lines of gold light across the lane. Beaten,
// it unfolds flat into its net, a cross of skies facing you, and comes apart.
import * as THREE from 'three';
import { railX } from '../../flight/course';
import { SKYBOX, type Skybox } from '../../flight/skybox';
import { skyTexture, skyTile } from './sky';

const S = SKYBOX.size;
const H = S / 2;
const STEP = S / 3;

interface TileMesh {
  halves: THREE.Mesh[];
  gun: THREE.Group;
  eye: THREE.MeshBasicMaterial;
  scorch: THREE.Mesh;
}

/** A face of the cube: its place on the cube, and in the net. */
interface Face {
  g: THREE.Group;
  cubePos: THREE.Vector3;
  cubeQ: THREE.Quaternion;
  netPos: THREE.Vector3;
}

export class SkyboxMesh {
  readonly root = new THREE.Group();
  private readonly cube = new THREE.Group();
  private readonly front = new THREE.Group();
  private readonly faces: Face[] = [];
  private readonly tiles: TileMesh[] = [];
  private readonly core = new THREE.Group();
  private readonly coreMat: THREE.MeshStandardMaterial;
  private readonly rays: THREE.Mesh[] = [];
  private readonly glow: THREE.Sprite;
  private readonly lines: THREE.Mesh[] = [];
  private readonly lineGeoH = new THREE.BoxGeometry(80, 0.5, 0.5);
  private readonly lineGeoV = new THREE.BoxGeometry(0.5, 60, 0.5);
  private readonly lineMat = new THREE.MeshBasicMaterial({ color: '#ffe8a0', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly haloMat = new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly skins: THREE.MeshStandardMaterial[] = [];
  private readonly seams: THREE.LineSegments;
  private readonly light: THREE.PointLight;

  constructor(private readonly parent: THREE.Object3D) {
    parent.add(this.root);
    this.root.add(this.cube);
    this.root.visible = false;
    const day = (map: THREE.Texture) => {
      const m = new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.55, roughness: 0.9 });
      this.skins.push(m);
      return m;
    };
    const night = new THREE.MeshStandardMaterial({ map: skyTexture('night'), emissive: '#ffffff', emissiveMap: skyTexture('night'), emissiveIntensity: 0.6, roughness: 0.9 });
    const plane = new THREE.PlaneGeometry(S, S);
    // The five faces that stay: back, left, right, top, bottom (outside day, inside night)
    const up = new THREE.Vector3(0, 0, 1);
    const sides: [THREE.Vector3, THREE.Vector3][] = [
      [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -H)],
      [new THREE.Vector3(-1, 0, 0), new THREE.Vector3(-S, 0, -H)],
      [new THREE.Vector3(1, 0, 0), new THREE.Vector3(S, 0, -H)],
      [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, S, -H)],
      [new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, -S, -H)],
    ];
    for (const [n, net] of sides) {
      const g = new THREE.Group();
      const outer = new THREE.Mesh(plane, day(skyTexture('day')));
      const inner = new THREE.Mesh(plane, night);
      inner.rotation.y = Math.PI;
      inner.position.z = -0.15;
      g.add(outer, inner);
      const cubeQ = new THREE.Quaternion().setFromUnitVectors(up, n);
      const cubePos = n.clone().multiplyScalar(H);
      g.position.copy(cubePos);
      g.quaternion.copy(cubeQ);
      this.cube.add(g);
      this.faces.push({ g, cubePos, cubeQ, netPos: net });
    }
    // White seams down every edge
    this.seams = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(S, S, S)), new THREE.LineBasicMaterial({ color: '#ffffff' }));
    this.cube.add(this.seams);
    // The near face: hinged on its bottom edge (the group's origin), nine tiles of one picture
    this.front.position.set(0, -H, H);
    this.cube.add(this.front);
    const rim = new THREE.MeshStandardMaterial({ color: '#e8eef8', roughness: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: '#1e1f28', roughness: 0.5, metalness: 0.6 });
    for (let i = 0; i < 9; i++) {
      const col = i % 3, row = Math.floor(i / 3);
      const cx = (col - 1) * STEP, cy = (2 - row) * STEP + STEP / 2;
      const halves: THREE.Mesh[] = [];
      for (const side of [-1, 1]) {
        const tex = skyTile('day', col, row);
        tex.repeat.x = 1 / 6;
        tex.offset.x = col / 3 + (side > 0 ? 1 / 6 : 0);
        const m = new THREE.Mesh(new THREE.BoxGeometry(STEP / 2 - 0.06, STEP - 0.12, 0.5), [rim, rim, rim, rim, day(tex), rim]);
        m.position.set(cx + (side * STEP) / 4, cy, 0);
        this.front.add(m);
        halves.push(m);
      }
      // Behind it: a gun, its eye
      const gun = new THREE.Group();
      gun.position.set(cx, cy, -1.6);
      gun.add(new THREE.Mesh(new THREE.BoxGeometry(STEP * 0.7, STEP * 0.7, 1.2), dark));
      const eye = new THREE.MeshBasicMaterial({ color: '#ff3a5a' });
      const e = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), eye);
      e.position.z = 0.8;
      gun.add(e);
      gun.visible = false;
      this.front.add(gun);
      const scorch = new THREE.Mesh(new THREE.PlaneGeometry(STEP - 0.2, STEP - 0.2), new THREE.MeshBasicMaterial({ color: '#120a10' }));
      scorch.position.set(cx, cy, -0.4);
      scorch.visible = false;
      this.front.add(scorch);
      this.tiles.push({ halves, gun, eye, scorch });
    }
    // Its sun
    this.coreMat = new THREE.MeshStandardMaterial({ color: '#ffd060', emissive: '#ff9a20', emissiveIntensity: 2 });
    this.core.add(new THREE.Mesh(new THREE.IcosahedronGeometry(SKYBOX.coreRadius, 2), this.coreMat));
    const rayMat = new THREE.MeshBasicMaterial({ color: '#ffe090', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 10; i++) {
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3, 6).translate(0, SKYBOX.coreRadius + 1.4, 0), rayMat);
      ray.rotation.z = (i / 10) * Math.PI * 2;
      this.core.add(ray);
      this.rays.push(ray);
    }
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,240,180,1)');
    grad.addColorStop(0.4, 'rgba(255,170,60,0.5)');
    grad.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.glow.scale.setScalar(16);
    this.core.add(this.glow);
    this.core.visible = false;
    this.cube.add(this.core);
    this.light = new THREE.PointLight('#ffb060', 0, 120, 1.2);
    this.cube.add(this.light);
  }

  sync(s: Skybox | null, time: number): void {
    this.root.visible = !!s && s.phase !== 'dead';
    for (const l of this.lines) l.visible = false;
    if (!s || s.phase === 'dead') {
      this.light.intensity = 0;
      return;
    }
    this.cube.position.set(railX(s.d) + s.ox, s.oy, -s.d);
    this.cube.rotation.set(0, 0, Math.sin(time * 0.4) * 0.03);
    const flash = s.flash;
    for (const m of this.skins) m.emissiveIntensity = 0.55 + flash * 0.8;
    // The tiles
    s.tiles.forEach((t, i) => {
      const tm = this.tiles[i];
      const broken = t.state === 'broken';
      tm.halves.forEach((h, k) => {
        const side = k === 0 ? -1 : 1;
        h.visible = !broken;
        h.position.x = ((i % 3) - 1) * STEP + (side * STEP) / 4 + side * t.open * (STEP / 2 - 0.2);
      });
      tm.gun.visible = !broken && t.open > 0.02;
      tm.eye.color.set(t.open > 0.9 && Math.floor(time * 6) % 2 === 0 ? '#ffffff' : '#ff3a5a');
      tm.scorch.visible = broken;
    });
    // The face falling away, end over end
    const f = s.fall;
    this.front.visible = f < 4;
    if (f <= 1) {
      this.front.position.set(0, -H, H);
      this.front.rotation.x = (f * f * Math.PI) / 2;
    } else {
      const k = f - 1;
      this.front.position.set(0, -H - 14 * k * k, H + 40 * k);
      this.front.rotation.x = Math.PI / 2 + k * 2.4;
    }
    // Its sun
    const open = s.phase === 'turn' || s.phase === 'core' || s.phase === 'dying';
    this.core.visible = open;
    this.core.position.set(s.core.x, s.core.y, 0);
    this.core.rotation.z = time * 0.6;
    for (const [i, r] of this.rays.entries()) r.scale.y = 1 + Math.sin(time * 5 + i) * 0.3;
    this.coreMat.emissiveIntensity = 2 + flash * 3;
    this.light.intensity = open ? 6 + flash * 10 : 0;
    // Beaten: it unfolds flat into its net (facing you), then comes apart
    if (s.phase === 'dying') {
      const k = Math.min(1, s.t / 2.2);
      const e = k * k * (3 - 2 * k);
      const apart = Math.max(0, (s.t - 3.2) / 2);
      for (const face of this.faces) {
        face.g.position.lerpVectors(face.cubePos, face.netPos, e);
        face.g.quaternion.slerpQuaternions(face.cubeQ, new THREE.Quaternion(), e);
        face.g.scale.setScalar(Math.max(0.01, 1 - apart));
        face.g.position.multiplyScalar(1 + apart * 1.5);
      }
      this.seams.visible = false;
      this.core.scale.setScalar(Math.max(0.01, 1 - s.t / 3));
    } else {
      for (const face of this.faces) {
        face.g.position.copy(face.cubePos);
        face.g.quaternion.copy(face.cubeQ);
        face.g.scale.setScalar(1);
      }
      this.seams.visible = true;
      this.core.scale.setScalar(1);
    }
    // Its horizons, in the world
    while (this.lines.length < s.lines.length) {
      const line = new THREE.Mesh(this.lineGeoH, this.lineMat);
      const halo = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.haloMat);
      halo.name = 'halo';
      line.add(halo);
      this.parent.add(line);
      this.lines.push(line);
    }
    s.lines.forEach((l, i) => {
      const m = this.lines[i];
      m.visible = true;
      m.geometry = l.axis === 'h' ? this.lineGeoH : this.lineGeoV;
      const x = railX(l.d);
      if (l.axis === 'h') m.position.set(x, l.at, -l.d);
      else m.position.set(x + l.at, 14, -l.d);
      const halo = m.getObjectByName('halo')!;
      halo.scale.set(l.axis === 'h' ? 80 : 3.2, l.axis === 'h' ? 3.2 : 60, 0.3);
    });
  }
}
