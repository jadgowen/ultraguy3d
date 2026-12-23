// The story's things, drawn from primitives until they get Blender models: Rivet, Pip, Rivet's
// tow truck, the QUIK MART, the Creator's notes, the workshop's lamps, table, trophy wall and notes
// board. Plus CULL's effects on the world: ground that's only there while you look at it, and whole
// streets that get deleted, leaving only a faint outline of where they were.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { Block, Level, Placed } from '../game/level';
import type { Box, Vec3 } from '../game/collision';
import type { WatchState } from '../game/culling';
import { WORKSHOP_ROOM as SHOP_ROOM } from '../levels/workshop';
import { shop } from './shop';
import { ON_STREET, streetProp } from './downtown';
import { shoreProp } from './shore';
import { COLLAPSE_PLANE } from './world';
import { HAULER_HOLD } from '../levels/hauler';
import { cullOnLog } from './credits';
import { easel } from './sketchbook';
import { haulerHold } from './haulerInside';
import { type PipRig, type RivetRig, animatePip, animateRivet, pip, rivet } from './characters';
import { type HomeLight, NEIGHBOUR_IDS, type NeighbourId } from '../game/home';
import { camp, watcher } from './camp';
import { bell, cardStall, radioSet } from './homeToys';
import { type NeighbourRig, animateNeighbour, neighbour } from './neighbours';
import { TrophyWall } from './trophies';
import type { Speaker } from '../story/script';
import { flick } from './calm';

const mat = (color: string, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const glow = (color: string) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.2 });

function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Text on a canvas, for signs. */
function signTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function signText(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string): void {
  g.font = `bold ${size}px "Press Start 2P", monospace`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, x, y);
}

// --- Characters ---

/** Rivet: a stout teal robot mechanic, red cap, cream apron with a bolt on it, round amber lenses, an antenna with a nut. */
// (Rivet and Pip: src/render/characters.ts)
export { pip, rivet } from './characters';

// --- Props ---

/**
 * Rivet's tow truck: an old round-nosed thing in his teal and cream, RIVET'S on its doors, a boom and a hook over the
 * back, a toolbox either side, an amber light on the roof. Faces -Z. `lit`: its headlights left on, beams out ahead.
 */
export function truck(lit = false): THREE.Group {
  const root = new THREE.Group();
  const teal = mat('#2a8f8a', { metalness: 0.45, roughness: 0.42 }), cream = mat('#f0e4c8', { metalness: 0.2, roughness: 0.5 });
  const steel = mat('#a8b0b8', { metalness: 0.85, roughness: 0.32 }), dark = mat('#23262c', { metalness: 0.4, roughness: 0.6 }), glass = mat('#8fc8e8', { metalness: 0.6, roughness: 0.1 });
  const rounded = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 4, r);
  add(root, new THREE.BoxGeometry(1.5, 0.22, 4.5), dark, 0, 0.62, -0.1); // the frame
  add(root, rounded(1.9, 0.95, 1.25, 0.12), teal, 0, 1.18, -0.75); // the cab, its lower half
  add(root, rounded(1.7, 0.85, 1.1, 0.2), cream, 0, 1.95, -0.7); // ...and its upper
  add(root, rounded(1.35, 0.72, 1.15, 0.26), teal, 0, 1.12, -1.75); // the nose
  add(root, new THREE.BoxGeometry(1.5, 0.52, 0.04), glass, 0, 1.98, -1.26);
  for (const x of [-0.86, 0.86]) add(root, new THREE.BoxGeometry(0.03, 0.46, 0.7), glass, x, 1.98, -0.7);
  for (let i = 0; i < 6; i++) add(root, new THREE.BoxGeometry(0.07, 0.42, 0.05), steel, -0.35 + i * 0.14, 1.1, -2.33); // the grille
  add(root, rounded(1.9, 0.2, 0.16, 0.07), steel, 0, 0.62, -2.42); // bumpers
  add(root, rounded(1.9, 0.2, 0.16, 0.07), steel, 0, 0.62, 2.12);
  // The bed: treadplate, a toolbox each side with its handles
  add(root, new THREE.BoxGeometry(1.8, 0.08, 2.1), steel, 0, 0.98, 1.0);
  for (const s of [-1, 1]) {
    add(root, rounded(0.36, 0.5, 1.9, 0.06), teal, s * 0.78, 1.25, 1.0);
    for (const z of [0.5, 1.5]) add(root, new THREE.BoxGeometry(0.03, 0.05, 0.3), steel, s * 0.97, 1.36, z);
  }
  // The boom: two legs up to a pulley, a jib back over the end, the cable and its hook
  const boom = (x: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, m: THREE.Material) => {
    const from = new THREE.Vector3(x, y0, z0), to = new THREE.Vector3(x1, y1, z1), way = to.clone().sub(from);
    const bar = add(root, new THREE.CylinderGeometry(r, r, way.length(), 10), m, 0, 0, 0);
    bar.position.copy(from).addScaledVector(way, 0.5);
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
  };
  for (const s of [-1, 1]) {
    boom(s * 0.5, 1.0, 0.35, 0, 2.75, 2.0, 0.07, cream);
    boom(s * 0.5, 1.0, 1.7, 0, 2.75, 2.0, 0.05, cream);
  }
  boom(0, 2.72, 2.0, 0, 1.62, 2.2, 0.018, dark);
  add(root, new THREE.CylinderGeometry(0.17, 0.17, 0.12, 18).rotateZ(Math.PI / 2), steel, 0, 2.75, 2.0);
  add(root, new THREE.CylinderGeometry(0.2, 0.2, 0.7, 18).rotateZ(Math.PI / 2), dark, 0, 1.22, 0.5); // the winch
  add(root, new THREE.TorusGeometry(0.13, 0.035, 8, 18, Math.PI * 1.4), steel, 0, 1.48, 2.2);
  add(root, new THREE.CylinderGeometry(0.13, 0.16, 0.16, 16), lit ? glow('#ffb030') : mat('#ff9a20', { emissive: '#ff8a10', emissiveIntensity: 0.25 }), 0, 2.45, -0.7); // the light on top
  add(root, new THREE.CylinderGeometry(0.05, 0.05, 1.5, 10), steel, -0.98, 1.8, -0.1); // the exhaust
  const tex = signTexture(256, 96, (g, w, h) => {
    g.fillStyle = '#2a8f8a';
    g.fillRect(0, 0, w, h);
    signText(g, "RIVET'S", w / 2, h * 0.36, 28, '#f0e4c8');
    signText(g, 'WE COME BACK FOR YOU', w / 2, h * 0.76, 11, '#ffd23f');
  });
  for (const s of [-1, 1]) add(root, new THREE.PlaneGeometry(0.98, 0.37), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), s * 0.957, 1.2, -0.75).rotation.y = s * Math.PI / 2;
  // Wheels, their hubs, and the arches over them
  const tyre = mat('#15161a', { roughness: 0.95 });
  for (const x of [-0.88, 0.88]) {
    for (const z of [-1.65, 1.25]) {
      add(root, new THREE.TorusGeometry(0.32, 0.13, 10, 22).rotateY(Math.PI / 2), tyre, x, 0.44, z);
      add(root, new THREE.CylinderGeometry(0.23, 0.23, 0.18, 16).rotateZ(Math.PI / 2), cream, x, 0.44, z);
      add(root, new THREE.CylinderGeometry(0.08, 0.08, 0.24, 8).rotateZ(Math.PI / 2), steel, x, 0.44, z);
      add(root, new THREE.TorusGeometry(0.52, 0.09, 8, 18, Math.PI).rotateY(Math.PI / 2), teal, x, 0.5, z);
    }
  }
  // Its lights: round headlamps, tail lamps; at dusk, on, with beams and a light out ahead
  for (const x of [-0.7, 0.7]) {
    add(root, new THREE.CylinderGeometry(0.15, 0.15, 0.06, 14).rotateX(Math.PI / 2), lit ? glow('#fff4d0') : mat('#d8dce0', { metalness: 0.7 }), x, 0.85, -2.37);
    add(root, new THREE.BoxGeometry(0.22, 0.3, 0.05), lit ? glow('#ff3a2a') : mat('#7a2020'), x * 1.2, 0.8, 2.16);
  }
  if (lit) {
    const beamTex = signTexture(16, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, 'rgba(255,244,208,0.55)');
      gr.addColorStop(1, 'rgba(255,244,208,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    });
    for (const x of [-0.7, 0.7]) {
      const beam = add(root, new THREE.ConeGeometry(1.1, 7, 16, 1, true).translate(0, -3.5, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), x, 0.85, -2.4);
      beam.castShadow = false;
      beam.rotation.x = 0.06;
    }
    const spot = new THREE.SpotLight('#fff0c8', 30, 22, 0.5, 0.6, 1.4);
    spot.position.set(0, 0.9, -2.4);
    spot.target.position.set(0, 0, -12);
    root.add(spot, spot.target);
  }
  return root;
}

// --- The Hauler ---

/**
 * Rivet's Hauler: a huge teal repair rig that flies. The body is a hollow shell (you walk in at the open back:
 * it faces -Z, the back at +Z), the cab windows up front, his name down the sides, exhaust stacks and a light
 * bar on the roof. Four lift fans in ducts at its corners hold it up, two boosters at the back push it along.
 * It flies in from far off over the rooftops, flares, and settles down on its jets where it's placed.
 */
/** Thrust: light that's brightest where it leaves the engine (the cylinder's top, v = 1) and fades out along it, rippling. */
function thrustMaterial(color: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: 0 }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uPower, uTime;
      varying vec2 vUv;
      void main() {
        float along = pow(vUv.y, 1.3);                                     // fades to nothing at the tip
        float ripple = 0.75 + 0.25 * sin(vUv.y * 30.0 + uTime * 40.0);   // rushing out
        float a = along * ripple * uPower;
        vec3 c = mix(uColor, vec3(1.0), along * along * 0.7);             // white-hot at the engine
        gl_FragColor = vec4(c * a, a);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export class HaulerRig {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  /** The lift fans (their ducts tilt forward as it flies), their fans, and their jets. */
  private readonly lifts: { pod: THREE.Group; fan: THREE.Object3D; jet: THREE.Mesh }[] = [];
  /** The boosters' flames, out of the back. */
  private readonly thrust: THREE.Mesh[] = [];
  private readonly jetMat: THREE.ShaderMaterial;
  private readonly thrustMat: THREE.ShaderMaterial;
  private readonly glowMat: THREE.MeshStandardMaterial;
  private readonly under: THREE.PointLight;
  private readonly inside = new THREE.PointLight('#ffc888', 30, 14, 1.4);
  private drawn: THREE.Group | null = null;
  private t = -1;
  static readonly FLY = 6;
  static readonly LAND = 2.6;
  static readonly HIGH = 14;
  static readonly FROM = 55;

  constructor() {
    const teal = mat('#2aa8a0', { metalness: 0.5, roughness: 0.35 });
    const dark = mat('#2a3038', { metalness: 0.6, roughness: 0.4 });
    const steel = mat('#9aa3ad', { metalness: 0.85, roughness: 0.25 });
    const W = 3.1, L = 5, H = 4.9;
    const b = this.body;
    add(b, new THREE.BoxGeometry(W * 2, 1, L * 2), dark, 0, -0.95, 0); // the belly, under the deck
    add(b, new THREE.BoxGeometry(W * 2 + 0.2, 0.35, L * 2 + 0.2), teal, 0, H - 0.1, 0); // the roof
    for (const sx of [-1, 1]) add(b, new THREE.BoxGeometry(0.2, H, L * 2), teal, sx * (W - 0.1), H / 2 - 0.2, 0); // the sides
    add(b, new THREE.BoxGeometry(W * 2, H, 0.2), teal, 0, H / 2 - 0.2, -L + 0.1); // the front wall
    // The cab: a snout out front with a wide window
    add(b, new THREE.BoxGeometry(W * 2 - 0.6, 2.4, 2), teal, 0, H - 1.6, -L - 1);
    add(b, new THREE.BoxGeometry(W * 2 - 0.9, 1.0, 0.05), mat('#8fe0f0', { emissive: '#2a6a7a', metalness: 0.6, roughness: 0.1 }), 0, H - 1.3, -L - 2.02);
    // The open back: a frame, and warm light from inside
    add(b, new THREE.BoxGeometry(W * 2 + 0.2, 0.6, 0.3), mat('#f2b233'), 0, H - 0.5, L);
    for (const sx of [-1, 1]) add(b, new THREE.BoxGeometry(0.3, H, 0.3), mat('#f2b233'), sx * W, H / 2 - 0.2, L);
    this.inside.position.set(0, H - 1, 0);
    b.add(this.inside);
    // Its name, down both sides
    const tex = signTexture(512, 96, (g, w, h) => {
      g.fillStyle = '#1e3a40';
      g.fillRect(0, 0, w, h);
      signText(g, "RIVET'S HAULER", w / 2, h / 2, 34, '#f2b233');
    });
    for (const sx of [-1, 1]) {
      const sign = add(b, new THREE.PlaneGeometry(7, 1.3), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.35 }), sx * (W + 0.02), H - 1.3, 0);
      sign.rotation.y = sx * Math.PI / 2;
    }
    // On the roof: exhaust stacks, a crane, an orange light bar
    for (const sx of [-1.8, -1.2]) add(b, new THREE.CylinderGeometry(0.18, 0.2, 1.8, 10), steel, sx, H + 0.9, -L + 1.5);
    add(b, new THREE.BoxGeometry(2.4, 0.2, 0.4), mat('#ff8a20', { emissive: '#ff6a00', emissiveIntensity: 1.2 }), 0, H + 0.2, -L - 0.4);
    const boom = add(b, new THREE.BoxGeometry(0.3, 0.3, 6), steel, 1.6, H + 1.2, 0.5);
    boom.rotation.x = 0.25;
    // Under the deck: a lit hover strip all round the belly
    this.glowMat = new THREE.MeshStandardMaterial({ color: '#7fe8ff', emissive: '#3fc8f0', emissiveIntensity: 1.5 });
    for (const sx of [-1, 1]) add(b, new THREE.BoxGeometry(0.12, 0.12, L * 2 - 0.6), this.glowMat, sx * (W - 0.4), -1.48, 0);
    for (const sz of [-1, 1]) add(b, new THREE.BoxGeometry(W * 2 - 0.8, 0.12, 0.12), this.glowMat, 0, -1.48, sz * (L - 0.3));
    // Four lift fans in ducts, on arms off the corners; a jet of light down out of each
    this.jetMat = thrustMaterial('#6fdcff');
    const jetGeo = new THREE.CylinderGeometry(0.8, 1.1, 1, 20, 1, true); // (spreading as it goes)
    jetGeo.translate(0, -0.5, 0); // hangs down from the fan
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = sx * (W + 1.15), z = sz * 3.4;
        add(b, new THREE.BoxGeometry(1.4, 0.35, 0.5), dark, sx * (W + 0.5), -0.2, z); // the arm
        const pod = new THREE.Group();
        pod.position.set(x, -0.2, z);
        const duct = add(pod, new THREE.TorusGeometry(0.88, 0.2, 10, 28), teal);
        duct.rotation.x = Math.PI / 2;
        add(pod, new THREE.CylinderGeometry(0.98, 0.98, 0.3, 28, 1, true), dark); // its inner wall
        const fan = new THREE.Group();
        for (let i = 0; i < 6; i++) {
          const blade = add(fan, new THREE.BoxGeometry(0.75, 0.03, 0.18), steel, 0.4, 0, 0);
          blade.rotation.x = 0.35;
          const arm = new THREE.Group();
          arm.rotation.y = (i / 6) * Math.PI * 2;
          arm.add(blade);
          fan.add(arm);
        }
        add(fan, new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), dark);
        pod.add(fan);
        const ring = add(pod, new THREE.TorusGeometry(0.8, 0.03, 6, 28), this.glowMat, 0, -0.2, 0); // a lit ring under the duct
        ring.rotation.x = Math.PI / 2;
        const jet = new THREE.Mesh(jetGeo, this.jetMat);
        jet.position.y = -0.2;
        jet.frustumCulled = false;
        pod.add(jet);
        b.add(pod);
        this.lifts.push({ pod, fan, jet });
      }
    }
    // Two boosters at the back corners, their flames out behind
    this.thrustMat = thrustMaterial('#ff9a40');
    const flameGeo = new THREE.CylinderGeometry(0.55, 0.25, 1, 16, 1, true);
    flameGeo.rotateX(-Math.PI / 2); // (its top, where it's brightest, at the engine)
    flameGeo.translate(0, 0, 0.5); // out the back (+Z)
    for (const sx of [-1, 1]) {
      const bx = sx * (W + 0.55), by = H * 0.55, bz = L - 0.6;
      const pod = add(b, new THREE.CylinderGeometry(0.62, 0.7, 3, 16), teal, bx, by, bz - 1.2);
      pod.rotation.x = Math.PI / 2;
      const bell = add(b, new THREE.CylinderGeometry(0.75, 0.55, 0.7, 16, 1, true), dark, bx, by, bz + 0.6);
      bell.rotation.x = Math.PI / 2;
      add(b, new THREE.CylinderGeometry(0.5, 0.5, 0.05, 16), mat('#ffcf80', { emissive: '#ff8a20', emissiveIntensity: 1.5 }), bx, by, bz + 0.3).rotation.x = Math.PI / 2;
      add(b, new THREE.BoxGeometry(0.4, 0.8, 2), dark, sx * (W + 0.25), by, bz - 1.2); // its mount
      const flame = new THREE.Mesh(flameGeo, this.thrustMat);
      flame.position.set(bx, by, bz + 0.9);
      flame.frustumCulled = false;
      b.add(flame);
      this.thrust.push(flame);
    }
    // Tail fins on the roof
    for (const sx of [-1, 1]) {
      const fin = add(b, new THREE.BoxGeometry(0.15, 1.3, 1.8), teal, sx * (W - 0.6), H + 0.6, L - 1.2);
      fin.rotation.z = sx * 0.25;
    }
    this.under = new THREE.PointLight('#7fe8ff', 0, 16, 1.5);
    this.under.position.set(0, -3, 0);
    b.add(this.under);
    this.root.add(b);
    this.root.visible = false;
  }

  /** Starts it flying in. */
  arrive(): void {
    if (this.t < 0) this.t = 0;
  }

  /** It's flying in or settling (not there yet). */
  get moving(): boolean {
    return this.t >= 0 && this.t < HaulerRig.FLY + HaulerRig.LAND;
  }

  /** Where its belly is (in the world, into `out`), and its height over where it sets down. */
  belly(out: THREE.Vector3): number {
    this.body.updateWorldMatrix(true, false);
    this.body.localToWorld(out.set(0, -1.5, 0));
    return this.body.position.y;
  }

  /** Already where it's going (skips the flight). */
  park(): void {
    this.t = HaulerRig.FLY + HaulerRig.LAND;
    this.update(0, 0);
  }

  /** On its way somewhere, for as long as you like (the credits): level, boosters going, hardly moving under you. */
  cruise(dt: number, time: number): void {
    this.root.visible = true;
    this.body.position.set(0, 0, 0);
    // (Its own flames are light, for a dark sky: out here there's a plain orange one, as if it was drawn)
    if (!this.drawn) {
      this.drawn = new THREE.Group();
      for (const f of this.thrust) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.4, 14).rotateX(Math.PI / 2).translate(0, 0, 1.2), new THREE.MeshBasicMaterial({ color: '#f08a30' }));
        c.position.copy(f.position);
        this.drawn.add(c);
      }
      this.body.add(this.drawn);
    }
    for (const c of this.drawn.children) c.scale.set(1, 1, 0.8 + Math.random() * 0.4);
    for (const t of this.thrust) t.visible = false;
    for (const l of this.lifts) { l.jet.visible = false; l.pod.rotation.x = -0.25; l.fan.rotation.y += dt * 26; }
    this.body.position.y = Math.sin(time * 1.3) * 0.02;
    this.glowMat.emissiveIntensity = 0.7;
    this.inside.intensity = 5;
    this.under.intensity = 0;
  }

  update(dt: number, time: number): void {
    if (this.t < 0) return;
    this.root.visible = true;
    this.t += dt;
    const fly = Math.min(1, this.t / HaulerRig.FLY);
    const land = Math.max(0, Math.min(1, (this.t - HaulerRig.FLY) / HaulerRig.LAND));
    const ease = (k: number) => k * k * (3 - 2 * k);
    const parked = land >= 1;
    // From far off (-Z), high over the rooftops, to over the spot; then down onto it
    const back = (1 - ease(fly)) * HaulerRig.FROM;
    const high = HaulerRig.HIGH * (1 - ease(land));
    const bob = parked ? 0 : Math.sin(time * 1.7) * 0.25 * (1 - land) + Math.sin(time * 9) * 0.03 * (1 - land);
    this.body.position.set(0, high + bob, -back);
    // Nose down as it cruises, up as it brakes; level as it sets down; a sway
    const pitch = fly < 1 ? -0.06 + 0.16 * ease(fly) * fly : 0.1 * (1 - ease(land));
    this.body.rotation.set(pitch, 0, parked ? 0 : Math.sin(time * 0.9) * 0.025 * (1 - land));
    // The boosters push till it's braking; the lift jets hold it up, hardest as it sets down, then cut
    const push = fly < 1 ? Math.min(1, (1 - fly) / 0.35) : 0;
    const lift = parked ? 0 : land > 0 ? 0.8 + 0.4 * Math.sin(Math.PI * land) - Math.max(0, land - 0.9) * 8 : 0.6;
    const flick = 0.9 + Math.random() * 0.2;
    for (const t of this.thrust) {
      t.visible = push > 0.01;
      t.scale.set(1, 1, (1.5 + 3 * push) * flick);
    }
    this.thrustMat.uniforms.uPower.value = 1.8 * push;
    this.thrustMat.uniforms.uTime.value = time;
    for (const l of this.lifts) {
      l.jet.visible = lift > 0.01;
      // Longer the closer it is to the ground (the air's pushing back), and tilted forward while it flies
      l.jet.scale.set(1, (2.5 + 3 * lift + (land > 0 ? 2 * land : 0)) * flick, 1);
      l.pod.rotation.x = fly < 1 ? -0.3 * push : 0;
      l.fan.rotation.y += dt * (6 + 30 * Math.max(0, lift));
    }
    this.jetMat.uniforms.uPower.value = 2.2 * Math.max(0, lift);
    this.jetMat.uniforms.uTime.value = time;
    this.glowMat.emissiveIntensity = parked ? 0.4 : 1.2 + Math.max(0, lift);
    this.under.intensity = 40 * Math.max(0, lift);
  }
}

/**
 * The QUIK MART's front (Faces -Z, against the wall behind it, +Z): a lit sign over a striped awning; two
 * shop windows either side of a glass door, the shelves inside painted behind the glass (goods, a fridge's
 * glow, a till), OPEN in neon, posters; an ice chest and a newspaper rack outside, a mat at the door.
 */
function quikmart(): THREE.Group {
  const root = new THREE.Group();
  const tex = signTexture(256, 64, (g, w, h) => {
    g.fillStyle = '#1a3a8a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd23f';
    g.fillRect(0, h - 8, w, 8);
    signText(g, 'QUIK MART', w / 2, h / 2 - 2, 26, '#ffffff');
  });
  add(root, new THREE.BoxGeometry(5.4, 1.1, 0.2), new THREE.MeshStandardMaterial({ map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.6 }), 0, 4.3, 0.85);
  const stripes = signTexture(64, 8, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#ffffff' : '#d83a3a';
      g.fillRect((i * w) / 8, 0, w / 8, h);
    }
  });
  const awning = add(root, new THREE.BoxGeometry(6, 0.08, 1.5), new THREE.MeshStandardMaterial({ map: stripes }), 0, 3.4, 0.3);
  awning.rotation.x = -0.28;
  // The valance: a scalloped strip hanging off the awning's front
  for (let i = 0; i < 12; i++) add(root, new THREE.CylinderGeometry(0.25, 0.25, 0.05, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI), new THREE.MeshStandardMaterial({ color: i % 2 ? '#ffffff' : '#d83a3a' }), -2.75 + i * 0.5, 3.18, -0.42);
  // Inside, painted on the back of the windows: shelves of goods, a fridge glowing, the till
  const inside = signTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#f4ecd8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#cfe8ff';
    g.fillRect(w * 0.72, 8, w * 0.26, h - 16); // a fridge
    for (let y = 18; y < h - 10; y += 22) {
      g.fillStyle = '#8a8f98';
      g.fillRect(4, y + 14, w * 0.66, 3);
      for (let x = 8; x < w * 0.66; x += 9) {
        g.fillStyle = ['#d83a3a', '#ffd23f', '#2a7ac8', '#3aa860', '#ff8a3a', '#a85ad8'][(x * 7 + y) % 6];
        g.fillRect(x, y + 2 + ((x * 3) % 5), 7, 12 - ((x * 3) % 5));
      }
      g.fillStyle = '#7ab8d8';
      g.fillRect(w * 0.73, y + 14, w * 0.24, 2);
      for (let x = w * 0.74; x < w * 0.96; x += 8) {
        g.fillStyle = ['#ff4a4a', '#4aff8a', '#ffe04a'][Math.floor(x + y) % 3];
        g.fillRect(x, y + 3, 5, 11);
      }
    }
  });
  const insideMat = new THREE.MeshStandardMaterial({ map: inside, emissive: '#ffffff', emissiveMap: inside, emissiveIntensity: 0.55 });
  const glass = new THREE.MeshStandardMaterial({ color: '#bfe4ff', transparent: true, opacity: 0.25, metalness: 0.6, roughness: 0.05, depthWrite: false });
  const frame = mat('#2a2e34', { metalness: 0.6, roughness: 0.4 });
  for (const sx of [-1, 1]) {
    const x = sx * 1.75;
    add(root, new THREE.PlaneGeometry(2.1, 2.1), insideMat, x, 1.55, 0.97).rotation.y = Math.PI;
    add(root, new THREE.PlaneGeometry(2.1, 2.1), glass, x, 1.55, 0.9).rotation.y = Math.PI;
    add(root, new THREE.BoxGeometry(2.3, 0.5, 0.12), mat('#b8b0a0', { roughness: 0.9 }), x, 0.25, 0.92); // the stall riser
    add(root, new THREE.BoxGeometry(2.3, 0.08, 0.2), frame, x, 2.64, 0.9);
    add(root, new THREE.BoxGeometry(2.3, 0.08, 0.2), frame, x, 0.52, 0.9);
  }
  for (const x of [-2.85, -0.65, 0.65, 2.85]) add(root, new THREE.BoxGeometry(0.1, 2.7, 0.18), frame, x, 1.35, 0.9);
  // The door: glass in a frame, a push bar, the inside behind it
  add(root, new THREE.PlaneGeometry(1.2, 2.5), insideMat, 0, 1.25, 0.98).rotation.y = Math.PI;
  add(root, new THREE.PlaneGeometry(1.2, 2.5), glass, 0, 1.25, 0.88).rotation.y = Math.PI;
  add(root, new THREE.BoxGeometry(0.9, 0.05, 0.05), mat('#c8ccd4', { metalness: 0.9, roughness: 0.2 }), 0, 1.1, 0.83);
  add(root, new THREE.BoxGeometry(1.3, 0.12, 0.2), frame, 0, 2.55, 0.9);
  // OPEN, in neon, in the left window; posters in the right one
  const open = signTexture(128, 48, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = '#ff3a6a';
    g.lineWidth = 4;
    g.shadowColor = '#ff3a6a';
    g.shadowBlur = 10;
    g.strokeRect(6, 6, w - 12, h - 12);
    signText(g, 'OPEN', w / 2, h / 2, 18, '#ff6a8a');
  });
  add(root, new THREE.PlaneGeometry(0.9, 0.34), new THREE.MeshBasicMaterial({ map: open, transparent: true, depthWrite: false }), -1.75, 2.1, 0.86).rotation.y = Math.PI;
  const poster = signTexture(64, 96, (g, w, h) => {
    g.fillStyle = '#ffd23f';
    g.fillRect(0, 0, w, h);
    signText(g, 'HOT', w / 2, 18, 12, '#d83a3a');
    signText(g, 'DOGS', w / 2, 36, 12, '#d83a3a');
    g.fillStyle = '#c8864a';
    g.fillRect(12, 52, w - 24, 14);
    g.fillStyle = '#d83a3a';
    g.fillRect(16, 56, w - 32, 6);
    signText(g, '2 FOR 1', w / 2, 82, 8, '#222');
  });
  add(root, new THREE.PlaneGeometry(0.5, 0.75), new THREE.MeshStandardMaterial({ map: poster }), 1.3, 1.6, 0.87).rotation.y = Math.PI;
  // A mat at the door
  const doormat = add(root, new THREE.BoxGeometry(1.3, 0.03, 0.7), mat('#5a3a2a', { roughness: 1 }), 0, 0.015, 0.4);
  doormat.castShadow = false;
  // An ice chest to one side, a newspaper rack to the other
  add(root, new THREE.BoxGeometry(1.3, 1.0, 0.65), mat('#f0f4f8', { roughness: 0.4 }), 2.15, 0.5, 0.45);
  const ice = signTexture(96, 32, (g, w, h) => {
    g.fillStyle = '#2a7ac8';
    g.fillRect(0, 0, w, h);
    signText(g, 'ICE', w / 2, h / 2, 16, '#ffffff');
  });
  add(root, new THREE.PlaneGeometry(0.9, 0.3), new THREE.MeshStandardMaterial({ map: ice }), 2.15, 0.62, 0.12).rotation.y = Math.PI;
  add(root, new THREE.BoxGeometry(0.8, 0.9, 0.45), mat('#3a3e44', { metalness: 0.5 }), -2.3, 0.45, 0.55);
  for (let i = 0; i < 3; i++) add(root, new THREE.BoxGeometry(0.7, 0.04, 0.3), mat('#f4f0e4'), -2.3, 0.6 + i * 0.12, 0.42 - i * 0.04).rotation.x = -0.4;
  return root;
}

/**
 * Rivet's garage, as you come up the street to it: placed in the middle of its bay (its opening 1 m in
 * front, +Z, under a 4 m lintel; the back wall 3 m behind). The roll-up door half up, RIVET'S over it,
 * the lights on inside: a workbench, a pegboard of tools, a hanging lamp; hazard stripes on the sill.
 */
function garage(): THREE.Group {
  const root = new THREE.Group();
  const sign = signTexture(256, 64, (g, w, h) => {
    g.fillStyle = '#1c3a3a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3aa0a0';
    g.lineWidth = 4;
    g.strokeRect(3, 3, w - 6, h - 6);
    signText(g, "RIVET'S", w / 2, h * 0.42, 28, '#ff6a5a');
    signText(g, 'REPAIRS · TOWING', w / 2, h * 0.8, 11, '#bff4ff');
  });
  add(root, new THREE.BoxGeometry(5, 1.25, 0.16), new THREE.MeshStandardMaterial({ map: sign, emissive: '#ffffff', emissiveMap: sign, emissiveIntensity: 0.55 }), 0, 5.1, 1.1);
  // The roll-up door, most of the way up, and its rails down the jambs
  const slats = signTexture(16, 64, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 ? '#8a8f98' : '#a8adb5';
      g.fillRect(0, (i * h) / 8, w, h / 8);
    }
  });
  add(root, new THREE.BoxGeometry(5.9, 0.9, 0.08), new THREE.MeshStandardMaterial({ map: slats, metalness: 0.5, roughness: 0.5 }), 0, 3.55, 0.9);
  for (const x of [-2.95, 2.95]) add(root, new THREE.BoxGeometry(0.1, 4, 0.14), mat('#5a5e66', { metalness: 0.6 }), x, 2, 0.9);
  // Hazard stripes along the sill
  const hazard = signTexture(64, 8, (g, _w, h) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 ? '#1a1a1a' : '#f2b233';
      g.beginPath();
      g.moveTo(i * 4 - 4, h);
      g.lineTo(i * 4, 0);
      g.lineTo(i * 4 + 4, 0);
      g.lineTo(i * 4, h);
      g.fill();
    }
  });
  add(root, new THREE.BoxGeometry(5.8, 0.03, 0.35), new THREE.MeshStandardMaterial({ map: hazard }), 0, 0.02, 0.8);
  // Inside: a workbench, a pegboard of tools over it, and a hanging lamp
  add(root, new THREE.BoxGeometry(3, 0.12, 0.9), mat('#7a5a3a'), -0.9, 0.95, -2.45);
  for (const x of [-2.25, 0.45]) add(root, new THREE.BoxGeometry(0.1, 0.9, 0.8), mat('#4a4e56'), x, 0.45, -2.45);
  add(root, new THREE.BoxGeometry(3.4, 1.5, 0.06), mat('#c8a878', { emissive: '#3a2810', emissiveIntensity: 0.6 }), -0.9, 2.1, -2.95);
  for (let i = 0; i < 5; i++) add(root, new THREE.BoxGeometry(0.08, 0.5 + (i % 2) * 0.25, 0.05), mat(['#ff6a5a', '#3aa0a0', '#d8d8e0'][i % 3], { metalness: 0.4 }), -2.2 + i * 0.6, 2.1, -2.9);
  add(root, new THREE.BoxGeometry(1.1, 0.8, 0.8), mat('#c83a3a'), 1.9, 0.4, -2.5); // a tool chest
  add(root, new THREE.CylinderGeometry(0.01, 0.01, 0.6, 4), mat('#222'), 0, 3.7, -1.2);
  const shade = add(root, new THREE.ConeGeometry(0.3, 0.25, 16, 1, true), mat('#2f5f5a', { side: THREE.DoubleSide }), 0, 3.3, -1.2);
  shade.castShadow = false;
  add(root, new THREE.SphereGeometry(0.09, 10, 8), glow('#ffd8a0'), 0, 3.2, -1.2);
  const light = new THREE.PointLight('#ffc888', 16, 9, 1.6);
  light.position.set(0, 3.05, -1.2);
  root.add(light);
  return root;
}

/** One of the Creator's notes: a page that floats and turns, glowing. */
function notePage(): THREE.Group {
  const root = new THREE.Group();
  const tex = signTexture(64, 80, (g, w, h) => {
    g.fillStyle = '#fffbe8';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7a8aa8';
    for (let y = 14; y < h - 6; y += 8) g.fillRect(8, y, w - 16 - ((y * 7) % 13), 2);
    signText(g, 'C', w - 12, h - 10, 10, '#d83a3a');
  });
  add(root, new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.4 }));
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.46, 32),
    new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.7;
  root.add(ring, new THREE.PointLight('#ffe9a0', 2, 4));
  return root;
}

/** A hanging workshop lamp (at the ceiling over where it's placed). */
function lamp(): THREE.Group {
  const root = new THREE.Group();
  add(root, new THREE.CylinderGeometry(0.01, 0.01, 0.9, 4), mat('#222'), 0, 5.05, 0);
  const shade = add(root, new THREE.ConeGeometry(0.35, 0.3, 16, 1, true), mat('#2f5f5a', { side: THREE.DoubleSide }), 0, 4.5, 0);
  shade.castShadow = false;
  add(root, new THREE.SphereGeometry(0.1, 10, 8), glow('#ffd8a0'), 0, 4.38, 0);
  const light = new THREE.PointLight('#ffc888', 14, 12, 1.6);
  light.position.y = 4.25;
  root.add(light);
  return root;
}

/** The mission table's hologram: a little city turning over the bench. */
/**
 * The mission table: a console filling its bench, glowing round every edge, and over it a big hologram of the
 * unfolded world: a city of wireframe blocks (gaps where CULL's been), outlined, ringed by turning rings with
 * ticks, a scan line running up and down it, and a beacon over where you're going next. `update` animates it.
 */
function missionTable(): { root: THREE.Group; update: (t: number) => void } {
  const root = new THREE.Group();
  const CYAN = '#7fe8ff';
  const line = (color: string, opacity: number) =>
    new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
  const edges = (geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo), m);
    l.position.set(x, y, z);
    return l;
  };
  const circle = (r: number, n = 96, y = 0) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) pts.push(new THREE.Vector3(Math.cos((i / n) * Math.PI * 2) * r, y, Math.sin((i / n) * Math.PI * 2) * r));
    return new THREE.BufferGeometry().setFromPoints(pts);
  };

  // The console: a dark top over the whole bench, glowing round its edges, with a lit strip down each side
  const edgeGlow = line(CYAN, 0.95);
  add(root, new THREE.BoxGeometry(1.92, 0.1, 1.92), mat('#1c2630', { metalness: 0.6, roughness: 0.35 }), 0, 0.05, 0);
  root.add(edges(new THREE.BoxGeometry(1.94, 0.12, 1.94), edgeGlow, 0, 0.05, 0));
  root.add(edges(new THREE.BoxGeometry(1.98, 1.0, 1.98), line(CYAN, 0.45), 0, -0.5, 0)); // and down the bench's corners
  const strip = glow('#3fc8e8');
  for (const [x, z, w, d] of [[0, 0.995, 1.6, 0.01], [0, -0.995, 1.6, 0.01], [0.995, 0, 0.01, 1.6], [-0.995, 0, 0.01, 1.6]] as const) {
    add(root, new THREE.BoxGeometry(w, 0.03, d), strip, x, -0.12, z);
  }

  // The projector: a dish, rings, and ticks round its rim
  add(root, new THREE.CylinderGeometry(0.82, 0.86, 0.05, 48), mat('#22303c', { metalness: 0.7, roughness: 0.3 }), 0, 0.125, 0);
  add(root, new THREE.CylinderGeometry(0.76, 0.76, 0.02, 48), new THREE.MeshStandardMaterial({ color: '#0f3442', emissive: '#1d6a88', emissiveIntensity: 0.45 }), 0, 0.155, 0);
  const rimMat = new THREE.MeshBasicMaterial({ color: CYAN });
  const rim = add(root, new THREE.TorusGeometry(0.8, 0.012, 6, 96), rimMat, 0, 0.16, 0);
  rim.rotation.x = Math.PI / 2;
  for (const r of [0.28, 0.52]) root.add(new THREE.Line(circle(r, 64, 0.168), line(CYAN, 0.6)));
  const ticks: number[] = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2, long = i % 6 === 0 ? 0.09 : 0.04;
    ticks.push(Math.cos(a) * 0.82, 0.17, Math.sin(a) * 0.82, Math.cos(a) * (0.82 - long), 0.17, Math.sin(a) * (0.82 - long));
  }
  const tickGeo = new THREE.BufferGeometry();
  tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(ticks, 3));
  root.add(new THREE.LineSegments(tickGeo, line(CYAN, 0.8)));

  // The light coming up off it
  const coneMat = new THREE.MeshBasicMaterial({ color: '#3fb8e0', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.76, 1.7, 48, 1, true), coneMat);
  cone.position.y = 0.17 + 0.85;
  root.add(cone);

  // The hologram: the world, as Rivet's mapped it
  const holo = new THREE.Group();
  holo.position.y = 0.3;
  root.add(holo);
  const city = line(CYAN, 0.75);
  const boxes: THREE.BufferGeometry[] = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const STEP = 0.12, R = 0.92;
  const floors: number[] = []; // lines round the tall ones, a floor apart
  for (let gx = -8; gx <= 8; gx++) {
    for (let gz = -8; gz <= 8; gz++) {
      const x = gx * STEP, z = gz * STEP;
      const d = Math.hypot(x, z);
      if (d > R - 0.06) continue;
      if (rnd() < 0.2) continue; // culled: nothing there
      const h = 0.03 + Math.pow(rnd(), 2) * (0.95 - d * 0.8);
      const w = STEP * 0.78;
      const g = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, w));
      g.translate(x, h / 2, z);
      boxes.push(g);
      for (let y = 0.07; y < h - 0.03; y += 0.07) {
        const a = w / 2;
        floors.push(x - a, y, z - a, x + a, y, z - a, x + a, y, z - a, x + a, y, z + a, x + a, y, z + a, x - a, y, z + a, x - a, y, z + a, x - a, y, z - a);
      }
    }
  }
  const pos: number[] = [];
  for (const g of boxes) pos.push(...(g.getAttribute('position').array as Float32Array));
  const floorGeo = new THREE.BufferGeometry();
  floorGeo.setAttribute('position', new THREE.Float32BufferAttribute(floors, 3));
  holo.add(new THREE.LineSegments(floorGeo, line(CYAN, 0.25)));
  const cityGeo = new THREE.BufferGeometry();
  cityGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  holo.add(new THREE.LineSegments(cityGeo, city));
  // The ground under it: a grid, clipped to the map's edge, and the edge itself, twice
  const grid: number[] = [];
  for (let i = -7; i <= 7; i++) {
    const c = i * STEP, half = Math.sqrt(Math.max(0, R * R - c * c));
    grid.push(c, 0, -half, c, 0, half, -half, 0, c, half, 0, c);
  }
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(grid, 3));
  holo.add(new THREE.LineSegments(gridGeo, line(CYAN, 0.22)));
  holo.add(new THREE.Line(circle(R), line(CYAN, 0.95)), new THREE.Line(circle(R + 0.05), line(CYAN, 0.4)), new THREE.Line(circle(R + 0.09, 96, 0.004), line(CYAN, 0.2)));

  // Where you're going: a gold beacon, a line down to the spot, a ring on the ground
  const gold = line('#ffd23f', 1);
  const beacon = new THREE.Group();
  beacon.position.set(0.42, 0, -0.3);
  const pin = edges(new THREE.OctahedronGeometry(0.08), gold, 0, 1.05, 0);
  const drop = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.97, 0)]);
  const spot = new THREE.Line(circle(0.07, 32), line('#ffd23f', 1)); // (its own: it fades as it spreads)
  beacon.add(pin, new THREE.Line(drop, line('#ffd23f', 0.6)), spot);
  holo.add(beacon);

  // Rings turning round it all, tilted, with ticks; and the scan line running up and down
  const orbit = (r: number, tilt: number, opacity: number) => {
    const g = new THREE.Group();
    g.add(new THREE.Line(circle(r, 128), line(CYAN, opacity)));
    const t: number[] = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      t.push(Math.cos(a) * r, -0.025, Math.sin(a) * r, Math.cos(a) * r, 0.025, Math.sin(a) * r);
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(t, 3));
    g.add(new THREE.LineSegments(tg, line(CYAN, opacity)));
    g.rotation.x = tilt;
    const holder = new THREE.Group();
    holder.add(g);
    holder.position.y = 0.65;
    root.add(holder);
    return holder;
  };
  const ringA = orbit(1.18, 0.16, 0.55), ringB = orbit(1.28, -0.1, 0.3);
  const scanMat = line('#c8f8ff', 0.8);
  const scan = new THREE.Line(circle(R), scanMat);
  holo.add(scan);
  const light = new THREE.PointLight(CYAN, 6, 6);
  light.position.y = 1.0;
  root.add(light);

  const update = (t: number) => {
    holo.rotation.y = t * 0.12;
    ringA.rotation.y = t * 0.35;
    ringB.rotation.y = -t * 0.22;
    const k = 0.5 + 0.5 * Math.sin(t * 1.1);
    scan.position.y = k * 0.9;
    scanMat.opacity = 0.35 + 0.5 * Math.sin(Math.PI * k);
    pin.position.y = 1.05 + Math.sin(t * 2.2) * 0.05;
    pin.rotation.y = t * 1.8;
    spot.scale.setScalar(1 + 0.5 * ((t * 1.2) % 1));
    (spot.material as THREE.LineBasicMaterial).opacity = 1 - ((t * 1.2) % 1);
    city.opacity = 0.65 + 0.1 * Math.sin(t * 9) * Math.sin(t * 2.3); // a flicker
    edgeGlow.opacity = 0.8 + 0.15 * Math.sin(t * 2);
    coneMat.opacity = 0.06 + 0.02 * Math.sin(t * 1.7);
    light.intensity = 5.5 + Math.sin(t * 2) * 0.8;
  };
  return { root, update };
}

/** The notes board, on the wall behind (+Z is away from the wall). */
function notesBoard(): THREE.Group {
  const root = new THREE.Group();
  {
    add(root, new THREE.BoxGeometry(1.6, 1.1, 0.06), mat('#b88a58', { roughness: 1 }), 0, 2.1, 0);
    add(root, new THREE.BoxGeometry(1.7, 1.2, 0.04), mat('#5a3a28'), 0, 2.1, -0.02);
  }
  return root;
}

// --- The lot ---

export interface StoryView {
  /** Seconds since the stage began. */
  time: number;
  dt: number;
  /** Where the player is (characters turn to look at him). */
  player: Vec3;
  /** The sim's watched ground. */
  watch: ReadonlyMap<Block, WatchState>;
  notesTaken: ReadonlySet<string>;
  /** Rivet turns right round to face him (he's fitting something), not just his head. */
  faceHim?: boolean;
  /** Who's talking (their mouth moves), if anyone. */
  speaking?: Speaker | null;
}

/** The story's meshes on a stage, kept in step with the sim. Everything goes under `root` (disposed with the stage). */
export class StoryMeshes {
  /** Who looks at you: their head, where it is, and (Rivet) their body and which way it faces at rest. */
  private readonly heads: { head: THREE.Object3D; at: Vec3; body?: THREE.Object3D; rest?: number; rig?: RivetRig }[] = [];
  private readonly pips: (PipRig & { at: Vec3 })[] = [];
  /** Rivet's Viewport Gun on the Hauler's bench (shown once the Depth Works are done). */
  private benchGun: THREE.Object3D | null = null;
  /** Seconds, running even while a conversation holds the action (the characters keep moving as they talk). */
  private clock = 0;
  private readonly notes = new Map<string, THREE.Group>();
  private readonly folk: { rig: NeighbourRig; at: Vec3; who: string; yaw: number }[] = [];
  private party = false;
  /** The trophy wall, and the radio and the bell (by id). */
  trophies: TrophyWall | null = null;
  readonly toys = new Map<string, THREE.Object3D>();
  private readonly holos: ((t: number) => void)[] = [];
  private readonly shops: ((t: number, dt: number) => void)[] = [];
  private readonly watched = new Map<Block, { solid: THREE.Mesh; ghost: THREE.LineSegments; mat: THREE.MeshStandardMaterial }>();
  private readonly grouped = new Map<string, THREE.Mesh[]>();
  readonly props: { obj: THREE.Object3D; pos: Vec3 }[] = [];
  private truckObj: THREE.Group | null = null;
  private hauler: HaulerRig | null = null;
  private lampsFlickered = false;
  private readonly outlineMat = new THREE.LineBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0, depthWrite: false });
  private outlines: THREE.LineSegments[] = [];
  private readonly outlinesOf = new Map<string, THREE.LineSegments[]>();
  /** Seconds since the last cull, for the outline's fade in. */
  private sinceCull = 0;

  /** THE TUESDAY CUP, on the card table: there once you've won one. */
  private cup: THREE.Object3D | null = null;
  setCup(won: boolean): void { if (this.cup) this.cup.visible = won; }

  constructor(private readonly root: THREE.Object3D, level: Level) {
    // The world's blocks, tagged by buildWorld
    root.traverse((o) => {
      const block = o.userData.block as Block | undefined;
      if (!block || !(o instanceof THREE.Mesh)) return;
      if (block.watched) {
        const m = (o.material as THREE.MeshStandardMaterial).clone();
        m.transparent = true;
        o.material = m;
        const ghost = new THREE.LineSegments(
          new THREE.EdgesGeometry(o.geometry),
          new THREE.LineBasicMaterial({ color: '#7fe8ff', transparent: true, opacity: 0.45 }),
        );
        ghost.position.copy(o.position);
        ghost.visible = false;
        root.add(ghost);
        this.watched.set(block, { solid: o, ghost, mat: m });
      }
      if (block.group) {
        const list = this.grouped.get(block.group) ?? [];
        list.push(o);
        this.grouped.set(block.group, list);
      }
    });

    const place = (obj: THREE.Object3D, p: Placed) => {
      obj.position.set(p.pos.x, p.pos.y, p.pos.z);
      obj.rotation.y = p.yaw;
      root.add(obj);
      return obj;
    };
    for (const n of level.npcs ?? []) {
      if (n.id === 'rivet') {
        const r = rivet();
        place(r.root, n);
        this.heads.push({ head: r.head, at: { x: n.pos.x, y: n.pos.y + 1.45, z: n.pos.z }, body: r.root, rest: n.yaw, rig: r });
      } else if (n.id === 'pip') {
        const p = pip();
        place(p.root, n);
        this.pips.push({ ...p, at: n.pos });
      } else if ((NEIGHBOUR_IDS as readonly string[]).includes(n.id)) {
        const rig = neighbour(n.id as NeighbourId);
        place(rig.root, n);
        this.folk.push({ rig, at: n.pos, who: n.id.toUpperCase(), yaw: n.yaw });
      }
    }
    for (const p of level.props ?? []) {
      if (p.id === 'truck' || p.id === 'truck-lit') this.truckObj = place(truck(p.id === 'truck-lit'), p) as THREE.Group;
      else if (p.id === 'quikmart') this.props.push({ obj: place(quikmart(), p), pos: p.pos });
      else if (p.id === 'lamp') place(lamp(), p);
      else if (p.id === 'garage') this.props.push({ obj: place(garage(), p), pos: p.pos });
      else if (p.id === 'shop') {
        const s = shop(SHOP_ROOM);
        place(s.root, p);
        this.shops.push(s.update);
      }
      else if (p.id === 'hold' || p.id.startsWith('hold:')) {
        const h = haulerHold(HAULER_HOLD, ({ 'hold:gold': '#ffd0a8', 'hold:night': '#26305c', 'hold:dawn': '#ffe8e0' } as Record<string, string>)[p.id]);
        place(h.root, p);
        this.shops.push(h.update);
        this.benchGun = h.gun;
      }
      else if (p.id === 'hauler') {
        this.hauler = new HaulerRig();
        place(this.hauler.root, p);
      }
      else if (p.id === 'hauler-parked') {
        // Set down already, past the edge of where you can go (Mission 3's beach): nine metres on behind it
        const rig = new HaulerRig();
        place(rig.root, p);
        rig.root.position.x += Math.sin(p.yaw) * -9;
        rig.root.position.z += Math.cos(p.yaw) * -9;
        rig.root.position.y = 0;
        rig.park();
        this.hauler = rig;
      }
      else {
        // Downtown's street furniture: hidden with the street it's on when that's culled
        const [, light, who] = p.id.split(':');
        const obj = p.id.startsWith('camp:') ? camp(who.split('+') as NeighbourId[], light as HomeLight) : p.id === 'little-cull' ? cullOnLog((c, t, dt) => c.update(t, dt, this.said === 'CULL', this.eye)) : p.id.startsWith('watcher:') ? watcher(Number(light)) : streetProp(p.id, p.pos) ?? shoreProp(p.id, p.pos);
        if (p.id.startsWith('camp:')) this.party = light === 'dawn';
        if (obj) {
          place(obj, p);
          // At the world's edge (Mission 7) they're cut away with everything else as it comes apart
          if (level.collapse)
            obj.traverse((o) => {
              const m = (o as THREE.Mesh).material as THREE.Material | undefined;
              if (m && !m.clippingPlanes?.includes(COLLAPSE_PLANE)) {
                m.clippingPlanes = [COLLAPSE_PLANE];
                m.needsUpdate = true;
              }
            });
          if (ON_STREET.has(p.id)) obj.position.y = 0;
          this.props.push({ obj, pos: p.pos });
          const update = obj.userData.update as ((t: number, dt: number) => void) | undefined;
          if (update) this.shops.push((t, dt) => obj.visible && update(t, dt));
        }
      }
    }
    for (const n of level.notes ?? []) this.notes.set(n.id, place(notePage(), n) as THREE.Group);
    for (const it of level.interacts ?? []) {
      if (it.id === 'table') {
        const t = missionTable();
        place(t.root, it);
        this.holos.push(t.update);
      } else if (it.id === 'notes') {
        // Against the wall north of it
        const b = place(notesBoard(), { ...it, yaw: 0 });
        b.position.z -= 0.9;
      } else if (it.id === 'wall') {
        this.trophies = new TrophyWall();
        const b = place(this.trophies.root, { ...it, yaw: 0 });
        b.position.z -= 0.9;
        b.position.y += 1.95;
      } else if (it.id === 'radio' || it.id === 'seek') {
        const o = place(it.id === 'radio' ? radioSet() : bell(), it);
        this.toys.set(it.id, o);
        this.shops.push(o.userData.update as (t: number, dt: number) => void);
      } else if (it.id === 'cards') {
        const o = place(cardStall(), it);
        this.cup = o.userData.cup as THREE.Object3D;
        this.shops.push(o.userData.update as (t: number, dt: number) => void);
      }
      else if (it.id === 'sketchbook') this.shops.push(place(easel(), it).userData.update as (t: number, dt: number) => void);
    }
  }

  /** Rivet's Hauler flies in over the rooftops and sets down. */
  haulerArrive(): void {
    this.hauler?.arrive();
  }

  /** ...already knelt down (coming back to the chapter later). */
  haulerParked(): void {
    this.hauler?.park();
  }

  /** It's on its way (not knelt down yet). */
  get haulerMoving(): boolean {
    return this.hauler?.moving ?? false;
  }

  /** Where the Hauler's belly is in the world, and how high it is over where it's setting down (null if not out). */
  haulerAt(out: THREE.Vector3): number | null {
    if (!this.hauler || !this.hauler.root.visible) return null;
    return this.hauler.belly(out);
  }

  /** A cull group is deleted: its meshes go; a faint outline of where it was stays. */
  culled(group: string, boxes: readonly Box[]): void {
    for (const m of this.grouped.get(group) ?? []) m.visible = false;
    const over = (q: Vec3) => boxes.some((b) => q.x > b.min.x && q.x < b.max.x && q.z > b.min.z && q.z < b.max.z);
    for (const p of this.props) if (over(p.pos)) p.obj.visible = false;
    if (this.truckObj && over(this.truckObj.position)) this.truckObj.visible = false;
    for (const b of boxes) {
      const size = new THREE.Vector3(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
      const line = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(size.x, size.y, size.z)), this.outlineMat);
      line.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
      this.root.add(line);
      this.outlines.push(line);
      this.outlinesOf.set(group, [...(this.outlinesOf.get(group) ?? []), line]);
    }
    this.sinceCull = 0;
  }

  /** Shakes a group's meshes (an island tile about to fall); 0 puts them back. */
  jiggle(group: string, amount: number): void {
    for (const m of this.grouped.get(group) ?? []) {
      const base = (m.userData.base as THREE.Vector3 | undefined) ?? (m.userData.base = m.position.clone());
      m.position.set(base.x + (Math.random() - 0.5) * amount, base.y + (Math.random() - 0.5) * amount * 0.5, base.z + (Math.random() - 0.5) * amount);
    }
  }

  /** A group is gone without a trace (a barricade shot down, a cut in the bridge). */
  gone(group: string): void {
    for (const m of this.grouped.get(group) ?? []) m.visible = false;
  }

  /** A deleted group is back (trying VERTEX's fight again): its meshes return, its outline goes. */
  restore(group: string): void {
    for (const m of this.grouped.get(group) ?? []) m.visible = true;
    for (const line of this.outlinesOf.get(group) ?? []) {
      line.removeFromParent();
      line.geometry.dispose();
      this.outlines = this.outlines.filter((l) => l !== line);
    }
    this.outlinesOf.delete(group);
  }

  /** The Viewport Gun's on the Hauler's bench, or not yet. */
  setBenchGun(shown: boolean): void {
    if (this.benchGun) this.benchGun.visible = shown;
  }

  /** Pip is here, or not (taken by the fog). */
  setPip(shown: boolean): void {
    for (const p of this.pips) p.root.visible = shown;
  }

  private said: string | null = null;
  private readonly eye = new THREE.Vector3();
  update(v: StoryView): void {
    const t = v.time;
    this.said = v.speaking ?? null;
    this.eye.set(v.player.x, v.player.y + 1.6, v.player.z);
    this.clock += v.dt;
    // Characters look at you when you're near
    for (const h of this.heads) {
      const dx = v.player.x - h.at.x, dz = v.player.z - h.at.z;
      const near = Math.hypot(dx, dz) < 6;
      if (h.body && h.rest !== undefined) {
        // Turning to face him (fitting something), or back to his bench
        const want = v.faceHim ? Math.atan2(-dx, -dz) : h.rest;
        const by = h.body.rotation.y;
        h.body.rotation.y = by + Math.atan2(Math.sin(want - by), Math.cos(want - by)) * Math.min(1, v.dt * 5);
      }
      const parentYaw = h.head.parent!.rotation.y;
      let want = near ? Math.atan2(-dx, -dz) - parentYaw : Math.sin(t * 0.4) * 0.3;
      want = Math.atan2(Math.sin(want), Math.cos(want));
      want = Math.max(-1.1, Math.min(1.1, want));
      h.head.rotation.y += (want - h.head.rotation.y) * Math.min(1, v.dt * 4);
      h.head.position.y = 1.45 + Math.sin(this.clock * 1.8) * 0.015;
      if (h.rig) animateRivet(h.rig, this.clock, v.dt, { talking: v.speaking === 'RIVET', fitting: !!v.faceHim });
    }
    for (const p of this.pips) {
      p.body.position.y = 1.2 + Math.sin(t * 2.4) * 0.12;
      const dx = v.player.x - p.at.x, dz = v.player.z - p.at.z;
      const want = Math.atan2(-dx, -dz) - p.root.rotation.y;
      p.body.rotation.y += (Math.atan2(Math.sin(want - p.body.rotation.y), Math.cos(want - p.body.rotation.y))) * Math.min(1, v.dt * 3);
      p.body.rotation.z = Math.sin(t * 1.3) * 0.12;
      p.fins.forEach((f, i) => (f.parent!.rotation.z = (i ? -1 : 1) * Math.sin(t * 18) * 0.5));
      p.spark.scale.y = 0.7 + Math.random() * 0.6;
      animatePip(p, this.clock, v.dt, { talking: v.speaking === 'PIP' });
    }
    for (const f of this.folk) {
      // (Where he is, their way round)
      const dx = v.player.x - f.at.x, dz = v.player.z - f.at.z, c = Math.cos(f.yaw), s = Math.sin(f.yaw);
      animateNeighbour(f.rig, this.clock, v.dt, { to: { x: dx * c - dz * s, z: dx * s + dz * c }, talking: v.speaking === f.who, party: this.party });
    }
    this.trophies?.update(this.clock, v.dt);
    for (const [id, n] of this.notes) {
      n.visible = !v.notesTaken.has(id);
      n.rotation.y = t * 1.6;
      n.children[0].position.y = Math.sin(t * 2.2) * 0.08;
    }
    for (const h of this.holos) h(t);
    for (const s of this.shops) s(t, v.dt);
    this.hauler?.update(v.dt, t);
    // The street's lamps flicker as the Hauler's engines come over (its field, or just the power)
    if (this.hauler?.moving) {
      for (const p of this.props) {
        const lamp = p.obj.userData.lamp as THREE.PointLight | undefined;
        if (lamp) lamp.intensity = flick(0.12) ? 2 + Math.random() * 4 : 14;
      }
    } else if (this.lampsFlickered !== false) {
      for (const p of this.props) {
        const lamp = p.obj.userData.lamp as THREE.PointLight | undefined;
        if (lamp) lamp.intensity = 14;
      }
      this.lampsFlickered = false;
    }
    if (this.hauler?.moving) this.lampsFlickered = true;

    // Watched ground: solid while seen, a flicker as it goes, then only a wireframe
    for (const [b, w] of this.watched) {
      const s = v.watch.get(b);
      if (!s) continue;
      w.solid.visible = s.solid;
      w.ghost.visible = !s.solid;
      const fading = s.solid && !s.seen;
      w.mat.opacity = fading ? 0.4 + 0.4 * Math.abs(Math.sin(t * 40)) : 1;
      w.mat.emissive.set(fading ? '#3fa8c8' : '#000000');
    }

    // Where the street was: an outline that glows up, then settles faint
    if (this.outlines.length) {
      this.sinceCull += v.dt;
      this.outlineMat.opacity = this.sinceCull < 0.6 ? this.sinceCull / 0.6 : Math.max(0.12, 0.6 - (this.sinceCull - 0.6) * 0.2);
    }
  }
}
