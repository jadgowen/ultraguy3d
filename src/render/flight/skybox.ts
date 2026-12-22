// SKYBOX, to look at (src/flight/skybox.ts): a cube of painted sky, 26 m on a side, white seams down its
// edges and a frame of beams to hold it up: it's scenery. Day on the outside, night on the inside. Its near face is nine tiles of one picture; an outer tile
// opens by splitting down the middle, its halves sliding apart, and there's a gun behind it, its eye red.
// A broken tile is a scorched hole. When five are gone the face tips toward you off its bottom edge and
// falls away, and inside is its sun, wandering. Its horizons are lines of gold light across the lane. The sun
// out, it unfolds flat into its net, a cross of skies facing you, drawing in small and turning; a star hops
// on it, and before it rushes you its skies flare and an edge of light runs round it. Beaten, it comes apart.
import * as THREE from 'three';
import { railX } from '../../flight/course';
import { ball, chamfer, paint, parts, plate, rod, turned, wear } from '../armour';
import { NOISE } from './unmade';
import { SKYBOX, type Skybox, starAt } from '../../flight/skybox';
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
  private readonly coreMat: THREE.ShaderMaterial;
  private readonly rays: THREE.Mesh[] = [];
  private readonly glow: THREE.Sprite;
  private readonly lines: THREE.Mesh[] = [];
  private readonly lineGeoH = new THREE.BoxGeometry(80, 0.5, 0.5);
  private readonly lineGeoV = new THREE.BoxGeometry(0.5, 60, 0.5);
  private readonly lineMat = new THREE.MeshBasicMaterial({ color: '#ffe8a0', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly haloMat = new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly skins: THREE.MeshStandardMaterial[] = [];
  /** The frame it's hung on: a beam down every edge, a casting at every corner. */
  private readonly seams = new THREE.Group();
  private readonly light: THREE.PointLight;
  /** The net's star, and the line of light round the cross when it's about to rush. */
  private readonly star = new THREE.Group();
  private readonly starMat = new THREE.MeshBasicMaterial({ color: '#fff6c8' });
  private readonly rim: THREE.LineLoop;
  private readonly rimMat = new THREE.LineBasicMaterial({ color: '#ffe8a0', transparent: true, opacity: 0 });
  private readonly qi = new THREE.Quaternion();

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
    // It's scenery: a frame of white beams holds the pictures up, a casting at each corner, lit down the seams
    const beamM = paint('#c9ced8', { metal: 0.5, rough: 0.7, worn: 0.5 }), steelM = paint('#6a7080', { metal: 0.8, rough: 0.7 }), seamM = new THREE.MeshBasicMaterial({ color: '#eaf6ff' }), redM = paint('#a8222e', { worn: 0.9 });
    wear(this.seams, parts('skyboxFrame', (f) => {
      for (let k = 0; k < 3; k++) for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const at = [a * (H + 0.35), b * (H + 0.35)], rot: [number, number, number] = k === 0 ? [0, 0, Math.PI / 2] : k === 1 ? [0, 0, 0] : [Math.PI / 2, 0, 0], p: [number, number, number] = k === 0 ? [0, at[0], at[1]] : k === 1 ? [at[0], 0, at[1]] : [at[0], at[1], 0];
        f.put('beam', chamfer(1.5, S - 1, 1.5, 0.3), ...p, ...rot);
        for (let i = 0; i < 5; i++) f.at(...p, () => f.put('steel', chamfer(1.9, 0.9, 1.9, 0.2), 0, (i - 2) * 4.6, 0).put('red', chamfer(2.0, 0.2, 2.0, 0.05), 0, (i - 2) * 4.6, 0), ...rot);
        // (the light's on the faces of it that you see from outside)
        f.at(...p, () => { for (const e of [-1, 1]) f.put('seam', new THREE.BoxGeometry(0.2, S - 2, 0.2), e * 0.72, 0, e * 0.72).put('seam', new THREE.BoxGeometry(0.2, S - 2, 0.2), -e * 0.72, 0, e * 0.72); }, ...rot);
      }
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) f.at(x * (H + 0.4), y * (H + 0.4), z * (H + 0.4), () => { f.put('steel', chamfer(3.2, 3.2, 3.2, 0.7)).put('beam', chamfer(2.4, 2.4, 3.6, 0.4)).put('beam', chamfer(3.6, 2.4, 2.4, 0.4)).put('seam', ball(0.5, 12), 0, 0, 1.75); });
    }, 0.25), { beam: beamM, steel: steelM, seam: seamM, red: redM });
    this.cube.add(this.seams);
    // The near face: hinged on its bottom edge (the group's origin), nine tiles of one picture
    this.front.position.set(0, -H, H);
    this.cube.add(this.front);
    const rim = new THREE.MeshStandardMaterial({ color: '#e8eef8', roughness: 0.5 }), dark = paint('#23252f', { metal: 0.6 });
    for (let i = 0; i < 9; i++) {
      const col = i % 3, row = Math.floor(i / 3);
      const cx = (col - 1) * STEP, cy = (2 - row) * STEP + STEP / 2;
      const halves: THREE.Mesh[] = [];
      for (const side of [-1, 1]) {
        const tex = skyTile('day', col, row);
        tex.repeat.x = 1 / 6;
        tex.offset.x = col / 3 + (side > 0 ? 1 / 6 : 0);
        const m = new THREE.Mesh(new THREE.BoxGeometry(STEP / 2 - 0.06, STEP - 0.12, 0.5), [rim, rim, rim, rim, day(tex), rim]);
        // (each half's a shutter: a rail top and bottom, and a lip where they meet)
        wear(m, parts('skyShutter', (f) => { for (const y of [-1, 1]) f.put('steel', chamfer(STEP / 2 - 0.3, 0.3, 0.9, 0.08), 0, y * (STEP / 2 - 0.25), 0); f.put('beam', chamfer(0.34, STEP - 0.4, 0.8, 0.09), STEP / 4 - 0.22, 0, 0); }, 0.5), { steel: steelM, beam: beamM }).beam.scale.x = -side;
        m.position.set(cx + (side * STEP) / 4, cy, 0);
        this.front.add(m);
        halves.push(m);
      }
      // Behind it: a gun, its eye
      const gun = new THREE.Group();
      gun.position.set(cx, cy, -1.6);
      const eye = new THREE.MeshBasicMaterial({ color: '#ff3a5a' });
      wear(gun, parts('skyGun', (f) => {
        const q = STEP * 0.42;
        f.put('dark', chamfer(STEP * 0.86, STEP * 0.86, 0.8, 0.2), 0, 0, -0.5).put('steel', turned([[1.3, 0], [2.3, 0], [2.4, 0.3], [2.1, 0.8], [1.5, 1.1], [1.3, 0.8]], 32), 0, 0, -0.1, Math.PI / 2);
        for (let i = 0; i < 4; i++) f.at(0, 0, 0, () => {
          f.put('steel', turned([[0, 0], [0.62, 0], [0.62, 0.8], [0.4, 0.95], [0.4, 2.0], [0.55, 2.05], [0.55, 2.5], [0.3, 2.5], [0.26, 2.1], [0, 2.1]], 16), q * 0.72, q * 0.72, -0.1, Math.PI / 2);
          f.put('red', plate([[-0.7, 1.9], [0.7, 1.9], [0.4, 3.0], [-0.4, 3.0]], 0.4, 0.08), 0, 0.4, 0.2).put('steel', rod(0.16, 1.4, 8), 1.0, 2.9, 0.1, 0, 0, 0.6);
        }, 0, 0, (i * Math.PI) / 2);
      }, 0.5), { dark, steel: steelM, red: redM });
      const e = new THREE.Mesh(new THREE.SphereGeometry(1.25, 18, 12), eye);
      e.position.z = 0.35;
      gun.add(e);
      gun.visible = false;
      this.front.add(gun);
      const scorch = new THREE.Mesh(new THREE.PlaneGeometry(STEP - 0.2, STEP - 0.2), new THREE.MeshStandardMaterial({ color: '#0c0810', roughness: 1 }));
      wear(scorch, parts('skyWreck', (f) => { for (let k = 0; k < 9; k++) { const a = k * 2.4, q = STEP * (0.3 + 0.16 * ((k * 7) % 3) * 0.5); f.put('dark', plate([[-0.5, 0], [0.6, 0.1], [0.3, 1.5 + (k % 3) * 0.5], [-0.1, 1.1]], 0.16, 0.04), Math.cos(a) * q, Math.sin(a) * q, 0.4, 0.5, 0, a + Math.PI / 2); } }, 0.5), { dark });
      scorch.position.set(cx, cy, -0.4);
      scorch.visible = false;
      this.front.add(scorch);
      this.tiles.push({ halves, gun, eye, scorch });
    }
    // Its sun
    this.coreMat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, flash: { value: 0 } },
      vertexShader: 'varying vec3 vP, vN, vV; void main() { vP = position; vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.0); vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      // (cells of fire, spots, brighter at its rim)
      fragmentShader: `varying vec3 vP, vN, vV; uniform float time, flash;\n${NOISE}\nvoid main() { vec3 p = vP * 0.9; float n = fbm(p + vec3(0.0, time * 0.35, 0.0) + 1.6 * fbm(p * 1.7 - time * 0.2)); float f = 1.0 - max(0.0, dot(normalize(vN), normalize(vV))); vec3 c = mix(vec3(0.9, 0.16, 0.01), vec3(1.0, 0.72, 0.18), smoothstep(0.3, 0.62, n)); c = mix(c, vec3(1.0, 0.96, 0.7), smoothstep(0.6, 0.8, n)); gl_FragColor = vec4(c * (1.5 + flash * 2.5) + vec3(1.0, 0.5, 0.15) * pow(f, 2.0) * 1.3, 1.0);\n#include <colorspace_fragment>\n}`,
    });
    this.core.add(new THREE.Mesh(new THREE.SphereGeometry(SKYBOX.coreRadius, 40, 28), this.coreMat));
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
    // The star: a bright five-pointed thing with a glow, turning
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.9 : 2.2;
      pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
    }
    this.star.add(new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.5, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15 }).translate(0, 0, -0.25), this.starMat));
    const sg = new THREE.Sprite(this.glow.material);
    sg.scale.setScalar(9);
    this.star.add(sg);
    this.star.visible = false;
    this.root.add(this.star);
    // The cross's outline (in the cube's frame: the net of five faces)
    const o: [number, number][] = [[-H, 3 * H], [H, 3 * H], [H, H], [3 * H, H], [3 * H, -H], [H, -H], [H, -3 * H], [-H, -3 * H], [-H, -H], [-3 * H, -H], [-3 * H, H], [-H, H]];
    this.rim = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(o.map(([x, y]) => new THREE.Vector3(x, y, -H + 0.3))), this.rimMat);
    this.cube.add(this.rim);
  }

  /** `shift`: metres it's moved on since the sim's last step (with you); `lineShift`: its horizons'. */
  sync(s: Skybox | null, time: number, shift = 0, lineShift = 0): void {
    this.root.visible = !!s && s.phase !== 'dead';
    for (const l of this.lines) l.visible = false;
    if (!s || s.phase === 'dead') {
      this.light.intensity = 0;
      return;
    }
    // Flat (unfolding, the net, dying): drawn in small, its plane where the sim has it, turning
    const flat = s.phase === 'unfold' || s.phase === 'net' || s.phase === 'dying';
    const u = s.phase === 'unfold' ? Math.min(1, s.t / SKYBOX.net.unfold) : flat ? 1 : 0;
    const ue = u * u * (3 - 2 * u);
    const small = 1 + (SKYBOX.net.face / S - 1) * ue;
    this.cube.scale.setScalar(small);
    this.cube.position.set(railX(s.d) + s.ox, s.oy, -s.d - shift + H * small * ue);
    this.cube.rotation.set(0, 0, flat ? s.net.spin * ue + (1 - ue) * Math.sin(time * 0.4) * 0.03 : Math.sin(time * 0.4) * 0.03);
    const flash = s.flash;
    // Before it rushes, its skies flare and its edge lights up
    const wind = s.phase === 'net' && (s.net.rush === 'wind' || s.net.rush === 'rush');
    const flare = wind ? (s.net.rush === 'rush' ? 1 : 0.5 + 0.5 * Math.sin(s.net.rushT * 22)) : 0;
    for (const m of this.skins) m.emissiveIntensity = 0.55 + flash * 0.8 + flare * 2.6;
    this.rim.visible = s.phase === 'net';
    this.rim.scale.setScalar(1 + flare * 0.12);
    this.rimMat.opacity = wind ? 0.4 + 0.6 * flare : 0.25;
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
    this.front.visible = f < 4 && s.phase !== 'net' && s.phase !== 'dying' && !(s.phase === 'unfold' && s.t > 1);
    if (f <= 1) {
      this.front.position.set(0, -H, H);
      this.front.rotation.x = (f * f * Math.PI) / 2;
    } else {
      const k = f - 1;
      this.front.position.set(0, -H - 14 * k * k, H + 40 * k);
      this.front.rotation.x = Math.PI / 2 + k * 2.4;
    }
    // Its sun
    const open = s.phase === 'turn' || s.phase === 'core' || (s.phase === 'unfold' && s.t < 0.6);
    this.core.visible = open;
    this.core.position.set(s.core.x, s.core.y, 0);
    this.core.rotation.z = time * 0.6;
    for (const [i, r] of this.rays.entries()) r.scale.y = 1 + Math.sin(time * 5 + i) * 0.3;
    this.coreMat.uniforms.time.value = time;
    this.coreMat.uniforms.flash.value = flash;
    this.light.intensity = open ? 6 + flash * 10 : flat ? 3 + flare * 6 + flash * 6 : 0;
    // The sun going out (it's popped), as it starts to unfold
    if (s.phase === 'unfold') this.core.scale.setScalar(Math.max(0.01, 1 - s.t / 0.6));
    // Flat: unfolding into its net (facing you); beaten, coming apart
    if (flat) {
      const apart = s.phase === 'dying' ? Math.max(0, (s.t - 0.6) / 2.4) : 0;
      for (const face of this.faces) {
        face.g.position.lerpVectors(face.cubePos, face.netPos, ue);
        face.g.quaternion.slerpQuaternions(face.cubeQ, this.qi, ue);
        face.g.scale.setScalar(Math.max(0.01, 1 - apart));
        face.g.position.multiplyScalar(1 + apart * 1.5);
        if (s.phase === 'dying') face.g.rotateZ(apart * 3);
      }
      this.seams.visible = false;
      if (s.phase !== 'unfold') this.core.scale.setScalar(1);
    } else {
      for (const face of this.faces) {
        face.g.position.copy(face.cubePos);
        face.g.quaternion.copy(face.cubeQ);
        face.g.scale.setScalar(1);
      }
      this.seams.visible = true;
      this.core.scale.setScalar(1);
    }
    // The star, on the net
    this.star.visible = s.phase === 'net';
    if (this.star.visible) {
      const st = starAt(s);
      this.star.position.set(railX(st.d) + st.ox, st.oy, -st.d - shift + 0.8);
      this.star.rotation.z = time * 2;
      this.star.scale.setScalar(1 + flash * 0.4 + Math.sin(time * 9) * 0.06);
      this.starMat.color.set(flash > 0.5 ? '#ffffff' : '#fff0a0');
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
      if (l.axis === 'h') m.position.set(x, l.at, -l.d + lineShift);
      else m.position.set(x + l.at, 14, -l.d + lineShift);
      const halo = m.getObjectByName('halo')!;
      halo.scale.set(l.axis === 'h' ? 80 : 3.2, l.axis === 'h' ? 3.2 : 60, 0.3);
    });
  }
}
