// The Depth Works, drawn (Mission 4; src/game/viewport.ts, src/game/depth.ts, src/levels/depthworks.ts).
//   Viewports: a lit oval frame on the panel (green for fire, magenta for the blast), and once both are up, a
//   live view through each: the world past the other one, rendered from a camera carried through it (into a
//   half-size target, read back in screen space; no views within views). A shot: a bolt of its colour from
//   the muzzle to the panel, a spiral round it, and a ring where it lands (grey, and no ring, if it fizzles).
//   Cubes: Rivet's sorting cubes, dark with lit amber edges and a depth mark on each face. Carried, one's held
//   in the gun's yellow: a shell of light round it, sparks running over it, and a wavering beam back to the
//   muzzle. Plates: a pad with a ring of lights, lit when it's down. Chutes: square tubes in the hall's corners, the cubes drop out of them.
//   DEPTH: a tower of square sorting plates in greys (pale at the top, black at the foot: a depth map), each
//   turning its own way, a seam of light between each; one eye on a ring going round it; an armoured top in four
//   quarters, the hatch quarter marked, sliding open and glowing gold when it's open. Its rings across the floor,
//   its marks and their columns of light.
import * as THREE from 'three';
import { chamfer, hose, paint, parts, plate, rod, turned, wear } from './armour';
import type { Boss } from '../game/boss';
import { DEPTH, QUARTERS, depthAct, eyeIn, hatchOpen, lidIn, plateIn, shed } from '../game/depth';
import type { Vec3 } from '../game/collision';
import { CUBE, type Cube, type PlateSpec, VIEWPORT, type Viewport, type ViewportState } from '../game/viewport';
import { throb } from './calm';

const v = (p: Vec3) => new THREE.Vector3(p.x, p.y, p.z);

/** A port's frame as a matrix: its right, up and out, at its middle. */
function frame(p: Viewport): THREE.Matrix4 {
  return new THREE.Matrix4().makeBasis(v(p.right), v(p.up), v(p.n)).setPosition(p.at.x, p.at.y, p.at.z);
}
const TURN = new THREE.Matrix4().makeRotationY(Math.PI);

/** An oval ring, w by h, `t` thick, in the XY plane. */
function ovalRing(w: number, h: number, t: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.absellipse(0, 0, w, h, 0, Math.PI * 2, false, 0);
  const hole = new THREE.Path();
  hole.absellipse(0, 0, w - t, h - t, 0, Math.PI * 2, true, 0);
  shape.holes.push(hole);
  return new THREE.ShapeGeometry(shape, 48);
}

const VIEW_SHADER = {
  vertex: /* glsl */ `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: /* glsl */ `
    uniform sampler2D map; uniform vec2 size; uniform float on; uniform vec3 tint; uniform float time;
    void main() {
      vec2 uv = gl_FragCoord.xy / size;
      vec3 c = texture2D(map, uv).rgb;
      // A faint scan, and the tint toward the frame
      float scan = 0.96 + 0.04 * sin(gl_FragCoord.y * 1.4 + time * 30.0);
      gl_FragColor = vec4(mix(tint * 0.5, c * scan, on), 1.0);
      // (The view was drawn into a target, so without the screen's tone mapping or its sRGB: both here)
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

interface PortView {
  frame: THREE.Group;
  ring: THREE.Mesh;
  glow: THREE.Mesh;
  view: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  target: THREE.WebGLRenderTarget;
  last: Viewport | null;
  /** Where it was drawn. */
  at: Vec3 | null;
  pop: number;
}

/** The two viewports, and the views through them. */
export class ViewportMeshes {
  private readonly root = new THREE.Group();
  private readonly ports: PortView[] = [];
  private readonly cam = new THREE.PerspectiveCamera();
  private readonly plane = new THREE.Plane();
  private readonly size = new THREE.Vector2();
  private readonly carried = new THREE.Matrix4();
  /** Shots in flight (just drawn: the port's already up): a bolt, a spiral and a ring, fading. */
  private readonly shots: { bolt: THREE.Mesh; coil: THREE.Mesh; ring: THREE.Mesh | null; life: number; max: number }[] = [];
  private readonly boltGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  private readonly ringGeo = new THREE.RingGeometry(0.5, 0.62, 40);

  constructor(scene: THREE.Object3D) {
    scene.add(this.root);
    for (const colour of VIEWPORT.colours) {
      const c = new THREE.Color(colour);
      const g = new THREE.Group();
      const ring = new THREE.Mesh(ovalRing(1, 1, 0.12), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      ring.position.z = 0.02;
      const glow = new THREE.Mesh(
        ovalRing(1.18, 1.12, 0.3),
        new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      );
      glow.position.z = 0.015;
      const target = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: true });
      target.texture.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.ShaderMaterial({
        uniforms: { map: { value: target.texture }, size: { value: new THREE.Vector2(1, 1) }, on: { value: 0 }, tint: { value: c.clone() }, time: { value: 0 } },
        vertexShader: VIEW_SHADER.vertex,
        fragmentShader: VIEW_SHADER.fragment,
        side: THREE.DoubleSide,
      });
      const shape = new THREE.Shape();
      shape.absellipse(0, 0, 0.94, 0.94, 0, Math.PI * 2, false, 0);
      const view = new THREE.Mesh(new THREE.ShapeGeometry(shape, 40), mat);
      view.position.z = 0.012;
      g.add(view, glow, ring);
      g.visible = false;
      this.root.add(g);
      this.ports.push({ frame: g, ring, glow, view, mat, target, last: null, at: null, pop: 0 });
    }
  }

  /** A shot from the gun: a bolt from the muzzle to where it lands, a spiral round it, and (placed) a ring
   *  opening on the panel, facing out of it. */
  shot(from: THREE.Vector3, to: Vec3, colour: string, out: Vec3 | null): void {
    const add = (o: THREE.Mesh) => {
      o.renderOrder = 5;
      this.root.add(o);
      return o;
    };
    const mat = () => new THREE.MeshBasicMaterial({ color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const end = v(to);
    const len = from.distanceTo(end);
    const bolt = add(new THREE.Mesh(this.boltGeo, mat()));
    bolt.position.copy(from);
    bolt.lookAt(end);
    bolt.scale.set(0.035, 0.035, len);
    // The spiral: a helix along the bolt
    const pts: THREE.Vector3[] = [];
    const turns = Math.max(2, len * 1.2);
    for (let k = 0; k <= 64; k++) {
      const t = k / 64;
      const a = t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.09, Math.sin(a) * 0.09, t));
    }
    const coil = add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.012, 3), mat()));
    coil.position.copy(from);
    coil.lookAt(end);
    coil.scale.set(1, 1, len);
    let ring: THREE.Mesh | null = null;
    if (out) {
      ring = add(new THREE.Mesh(this.ringGeo, mat()));
      ring.position.copy(end).addScaledVector(v(out), 0.05);
      ring.lookAt(ring.position.clone().add(v(out)));
    }
    this.shots.push({ bolt, coil, ring, life: 0.22, max: 0.22 });
  }

  /** Moves the frames to where the viewports are (and pops a new one in). */
  sync(state: ViewportState | null, time: number, dt: number): void {
    this.root.visible = !!state;
    if (!state) return;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.life -= dt;
      const k = Math.max(0, s.life / s.max);
      for (const m of [s.bolt, s.coil, s.ring]) if (m) (m.material as THREE.MeshBasicMaterial).opacity = k;
      s.bolt.scale.x = s.bolt.scale.y = 0.035 * (0.4 + k);
      s.coil.rotation.z += dt * 30;
      if (s.ring) s.ring.scale.setScalar(1 + (1 - k) * 2.2);
      if (s.life <= 0) {
        for (const m of [s.bolt, s.coil, s.ring]) {
          if (!m) continue;
          this.root.remove(m);
          (m.material as THREE.Material).dispose();
        }
        s.coil.geometry.dispose();
        this.shots.splice(i, 1);
      }
    }
    state.ports.forEach((p, i) => {
      const pv = this.ports[i];
      pv.frame.visible = !!p;
      if (!p) {
        pv.last = null;
        return;
      }
      if (p !== pv.last) {
        pv.last = p;
        pv.pop = 1;
        pv.frame.matrixAutoUpdate = false;
      }
      if (pv.pop === 1 || pv.at !== p.at) {
        // (New, or on a panel that's moving)
        pv.at = p.at;
        pv.frame.matrix.copy(frame(p));
        pv.frame.matrix.multiply(new THREE.Matrix4().makeScale(p.hw, p.hh, 1));
        pv.frame.matrixWorldNeedsUpdate = true;
      }
      pv.pop = Math.max(0, pv.pop - dt * 3);
      const s = 1 + pv.pop * 0.5;
      pv.glow.scale.setScalar(s);
      (pv.glow.material as THREE.MeshBasicMaterial).opacity = 0.3 + 0.08 * Math.sin(time * 5 + i * 2) + pv.pop * 0.5;
      pv.mat.uniforms.time.value = time;
    });
  }

  /** Renders the view through each (when both are up), before the frame itself is drawn. */
  renderViews(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, state: ViewportState | null): void {
    const both = !!state && !!state.ports[0] && !!state.ports[1];
    for (const pv of this.ports) pv.mat.uniforms.on.value = both ? 1 : 0;
    if (!both || !state) return;
    renderer.getDrawingBufferSize(this.size);
    const w = Math.max(4, Math.floor(this.size.x / 2)), h = Math.max(4, Math.floor(this.size.y / 2));
    for (const pv of this.ports) pv.view.visible = false;
    const autoShadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    const planes = renderer.clippingPlanes;
    const target = renderer.getRenderTarget();
    camera.updateMatrixWorld();
    for (let i = 0; i < 2; i++) {
      const a = state.ports[i]!, b = state.ports[1 - i]!;
      const pv = this.ports[i];
      // Only if you can see its face at all
      const toCam = camera.position.clone().sub(v(a.at));
      if (toCam.dot(v(a.n)) <= 0) continue;
      if (pv.target.width !== w || pv.target.height !== h) pv.target.setSize(w, h);
      pv.mat.uniforms.size.value.set(this.size.x, this.size.y);
      // In through a, out of b: carried through, turned about b's up
      const m = frame(b).multiply(TURN).multiply(frame(a).invert());
      this.cam.copy(camera, false);
      this.cam.matrixAutoUpdate = true;
      this.cam.matrixWorldAutoUpdate = true;
      this.carried.multiplyMatrices(m, camera.matrixWorld).decompose(this.cam.position, this.cam.quaternion, this.cam.scale);
      this.cam.updateMatrixWorld(true);
      this.cam.projectionMatrix.copy(camera.projectionMatrix);
      this.cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      this.cam.layers.set(0);
      // Nothing behind b's face
      this.plane.setFromNormalAndCoplanarPoint(v(b.n), v(b.at).addScaledVector(v(b.n), -0.02));
      renderer.clippingPlanes = [this.plane];
      renderer.setRenderTarget(pv.target);
      renderer.clear();
      renderer.render(scene, this.cam);
    }
    renderer.setRenderTarget(target);
    renderer.clippingPlanes = planes;
    renderer.shadowMap.autoUpdate = autoShadows;
    for (const pv of this.ports) pv.view.visible = true;
  }

  dispose(): void {
    for (const pv of this.ports) pv.target.dispose();
  }
}

/** The gun's yellow, for what it's holding. */
const HOLD = '#ffe040';

/** A face texture for the cubes: dark, a lit amber border, a depth mark in the middle. */
function cubeTexture(emissive: boolean): THREE.CanvasTexture {
  const n = 128;
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = emissive ? '#000000' : '#2a2e36';
  g.fillRect(0, 0, n, n);
  g.strokeStyle = emissive ? '#ffa030' : '#806040';
  g.lineWidth = 10;
  g.strokeRect(8, 8, n - 16, n - 16);
  // The mark: three bars, near to far
  g.fillStyle = emissive ? '#ffa030' : '#5a4630';
  for (let i = 0; i < 3; i++) g.fillRect(40 + i * 6, 40 + i * 14, 48 - i * 12, 8);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The cubes, the plates and DEPTH's chutes. */
export class CubeMeshes {
  private readonly root = new THREE.Group();
  private readonly cubes: THREE.Mesh[] = [];
  private readonly mat: THREE.MeshStandardMaterial;
  private readonly heldMat: THREE.MeshStandardMaterial;
  private readonly plates: { pad: THREE.Mesh; ring: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  /** The hold: a shell of the gun's yellow round the cube you carry, an outline, sparks over it, a beam back. */
  private readonly aura = new THREE.Group();
  private readonly shell: THREE.Mesh;
  private readonly shellMat: THREE.MeshBasicMaterial;
  private readonly outline: THREE.LineSegments;
  private readonly sparks: THREE.Points;
  private readonly beam: THREE.Mesh;
  private readonly beamMat: THREE.ShaderMaterial;
  private holding = 0;

  constructor(scene: THREE.Object3D, cubes: readonly Cube[], plates: readonly PlateSpec[], chutes: readonly Vec3[], ceiling: number) {
    scene.add(this.root);
    const s = CUBE.half * 2;
    this.shellMat = new THREE.MeshBasicMaterial({ color: HOLD, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.shell = new THREE.Mesh(new THREE.BoxGeometry(s * 1.3, s * 1.3, s * 1.3), this.shellMat);
    this.outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(s * 1.12, s * 1.12, s * 1.12)),
      new THREE.LineBasicMaterial({ color: HOLD, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    const sp = new Float32Array(24 * 3);
    this.sparks = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp, 3)),
      new THREE.PointsMaterial({ color: '#fff6b0', size: 0.07, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    // The beam: a tube from the muzzle (its foot) to the cube, wavering, brighter at the ends
    this.beamMat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, on: { value: 0 }, colour: { value: new THREE.Color(HOLD) } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float time; uniform float on; uniform vec3 colour; varying vec2 vUv;
        void main() {
          float along = vUv.y;
          float band = 0.5 + 0.5 * sin(along * 40.0 - time * 18.0);
          float edge = pow(1.0 - abs(vUv.x * 2.0 - 1.0), 0.5);
          float a = on * (0.25 + 0.45 * band) * (0.6 + 0.4 * max(smoothstep(0.25, 0.0, along), smoothstep(0.75, 1.0, along)));
          gl_FragColor = vec4(colour * (1.0 + band), a * edge);
        }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, 1, 10, 24, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), this.beamMat);
    this.beam.frustumCulled = false;
    this.aura.add(this.shell, this.outline, this.sparks);
    this.aura.visible = false;
    this.beam.visible = false;
    for (const o of [this.shell, this.outline, this.sparks, this.beam]) o.renderOrder = 4;
    this.root.add(this.aura, this.beam);
    this.mat = new THREE.MeshStandardMaterial({ map: cubeTexture(false), emissive: '#ffffff', emissiveMap: cubeTexture(true), emissiveIntensity: 0.9, roughness: 0.5, metalness: 0.4 });
    this.heldMat = this.mat.clone();
    this.heldMat.emissiveIntensity = 1.6;
    const geo = new THREE.BoxGeometry(CUBE.half * 2, CUBE.half * 2, CUBE.half * 2);
    for (let i = 0; i < cubes.length; i++) {
      const m = new THREE.Mesh(geo, this.mat);
      m.castShadow = true;
      m.receiveShadow = true;
      this.root.add(m);
      this.cubes.push(m);
    }
    for (const p of plates) {
      const w = p.box.max.x - p.box.min.x, d = p.box.max.z - p.box.min.z;
      const pad = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, d), new THREE.MeshStandardMaterial({ color: '#3a3f48', roughness: 0.6, metalness: 0.5 }));
      pad.position.set((p.box.min.x + p.box.max.x) / 2, p.box.min.y + 0.03, (p.box.min.z + p.box.max.z) / 2);
      pad.receiveShadow = true;
      const mat = new THREE.MeshBasicMaterial({ color: '#ff9a3a', transparent: true, opacity: 0.4 });
      const ring = new THREE.Mesh(new THREE.RingGeometry(Math.min(w, d) * 0.3, Math.min(w, d) * 0.42, 32), mat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pad.position.x, p.box.min.y + 0.065, pad.position.z);
      this.root.add(pad, ring);
      this.plates.push({ pad, ring, mat });
    }
    // The chutes: a square tube from the ceiling down to just over the floor, a lit mouth
    const tubeMat = new THREE.MeshStandardMaterial({ color: '#30353e', roughness: 0.5, metalness: 0.6, side: THREE.DoubleSide });
    const mouthMat = new THREE.MeshBasicMaterial({ color: '#ff9a3a' });
    for (const c of chutes) {
      const top = ceiling, bottom = c.y + 0.6, h = top - bottom;
      const g = new THREE.Group();
      g.position.set(c.x, bottom + h / 2, c.z);
      for (let k = 0; k < 4; k++) {
        const side = new THREE.Mesh(new THREE.PlaneGeometry(1.3, h), tubeMat);
        side.rotation.y = (k * Math.PI) / 2;
        side.position.set(Math.sin((k * Math.PI) / 2) * 0.65, 0, Math.cos((k * Math.PI) / 2) * 0.65);
        g.add(side);
      }
      const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.05, 4, 4), mouthMat);
      mouth.rotation.set(Math.PI / 2, 0, Math.PI / 4);
      mouth.position.y = -h / 2;
      mouth.scale.set(1.3, 1.3, 1);
      g.add(mouth);
      this.root.add(g);
    }
  }

  /** `muzzle`: the gun's muzzle, where the hold's beam comes from (none: no beam). */
  sync(cubes: readonly Cube[], down: readonly boolean[], time: number, dt = 0, muzzle: THREE.Vector3 | null = null): void {
    let held: Cube | null = null;
    cubes.forEach((c, i) => {
      const m = this.cubes[i];
      m.visible = c.away <= 0;
      m.position.set(c.pos.x, c.pos.y, c.pos.z);
      m.material = c.held ? this.heldMat : this.mat;
      // Held: it turns a little in the gun's grip, and bobs
      if (c.held) {
        held = c;
        m.rotation.set(Math.sin(time * 1.7) * 0.08, time * 0.6, Math.cos(time * 1.3) * 0.08);
      } else m.rotation.set(0, 0, 0);
    });
    // The hold: it flares up as you grab, and fades as you let go
    this.holding = held ? Math.min(1, this.holding + dt * 6) : Math.max(0, this.holding - dt * 4);
    const h = held as Cube | null;
    this.aura.visible = this.holding > 0.01;
    this.beam.visible = this.aura.visible && !!muzzle;
    if (this.aura.visible) {
      if (h) this.aura.position.set(h.pos.x, h.pos.y, h.pos.z);
      const pulse = 0.5 + 0.5 * Math.sin(time * 9);
      this.shellMat.opacity = this.holding * (0.18 + 0.12 * pulse);
      this.shell.scale.setScalar(1 + 0.06 * pulse + (1 - this.holding) * 0.4);
      this.shell.rotation.set(time * 0.7, time * 1.1, 0);
      (this.outline.material as THREE.LineBasicMaterial).opacity = this.holding * (0.7 + 0.3 * pulse);
      this.outline.rotation.copy(this.cubes[cubes.indexOf(h ?? cubes[0])]?.rotation ?? this.outline.rotation);
      // Sparks run round the cube's edges
      const pos = (this.sparks.geometry.getAttribute('position') as THREE.BufferAttribute);
      const r = CUBE.half * 1.25;
      for (let k = 0; k < pos.count; k++) {
        const t = time * (0.8 + (k % 5) * 0.25) + k * 1.37;
        const axis = k % 3;
        const a = Math.sin(t * 2.1) * r, b = (k & 4 ? 1 : -1) * r, c2 = (k & 8 ? 1 : -1) * r;
        if (axis === 0) pos.setXYZ(k, a, b, c2);
        else if (axis === 1) pos.setXYZ(k, b, a, c2);
        else pos.setXYZ(k, b, c2, a);
      }
      pos.needsUpdate = true;
      (this.sparks.material as THREE.PointsMaterial).opacity = this.holding;
      if (this.beam.visible && muzzle) {
        const to = this.aura.position;
        this.beam.position.copy(muzzle);
        this.beam.lookAt(to);
        const len = muzzle.distanceTo(to);
        const w = 1 + 0.15 * Math.sin(time * 23);
        this.beam.scale.set(w, w, Math.max(0.01, len - CUBE.half * 0.9));
        this.beamMat.uniforms.time.value = time;
        this.beamMat.uniforms.on.value = this.holding;
      }
    }
    this.plates.forEach((p, i) => {
      const on = !!down[i];
      p.mat.opacity = on ? 0.9 : 0.3 + 0.1 * Math.sin(time * 3 + i);
      p.mat.color.set(on ? '#7dffb0' : '#ff9a3a');
    });
  }
}

/** DEPTH: its tower, its eye, its hatch, its rings and columns. */
/** One of DEPTH's sorting plates, a metre a side and `h` high: castings at its corners, a stage let into each side of it. */
const sorter = (h: number, odd: boolean) => parts(`depthPlate${odd}`, (f) => {
  f.put('grey', chamfer(0.94, h * 0.72, 0.94, 0.03)).put('grey', chamfer(1, h * 0.18, 1, 0.022), 0, h * 0.4, 0).put('grey', chamfer(1, h * 0.18, 1, 0.022), 0, -h * 0.4, 0);
  f.round(4, (i) => {
    f.put('grey', chamfer(0.13, h * 0.94, 0.13, 0.03), 0.435, 0, 0.435).put('steel', rod(0.018, h * 1.0, 8), 0.47, 0, 0.47);
    if ((i % 2 === 0) === odd) f.put('dark', new THREE.BoxGeometry(0.52, h * 0.4, 0.02), 0, 0, -0.472).round(1, () => { for (let k = 0; k < 7; k++) f.put('steel', chamfer(0.035, h * 0.38, 0.03, 0.006), -0.21 + k * 0.07, 0, -0.48, 0, 0.5, 0); });
    else f.put('steel', chamfer(0.44, h * 0.44, 0.03, 0.01), 0, 0, -0.475).put('grey', plate([[-0.18, -h * 0.13], [0.14, -h * 0.13], [0.18, 0], [0.14, h * 0.13], [-0.18, h * 0.13]], 0.03, 0.008), 0, 0, -0.495, 0, Math.PI, 0).put('lit', new THREE.BoxGeometry(0.1, h * 0.03, 0.008), 0.08, h * 0.18, -0.494);
    for (const x of [-0.3, 0.3]) f.put('chrome', rod(0.012, 0.02, 6), x, h * 0.4, -0.505, Math.PI / 2).put('chrome', rod(0.012, 0.02, 6), x, -h * 0.4, -0.505, Math.PI / 2);
    f.put('rubber', hose([[0.3, h * 0.36, -0.49], [0.35, h * 0.1, -0.52], [0.33, -h * 0.36, -0.49]], 0.011, 10));
  });
}, 0.35);

export class DepthMesh {
  private readonly root = new THREE.Group();
  private readonly plates: THREE.Group[] = [];
  private readonly seams: THREE.Mesh[] = [];
  private readonly seamMat = new THREE.MeshBasicMaterial({ color: '#9adfff', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly eyeRing = new THREE.Group();
  private readonly eye: THREE.Mesh;
  private readonly eyeMat = new THREE.MeshBasicMaterial({ color: '#dff6ff' });
  private readonly quarters: { g: THREE.Group; mat: THREE.MeshStandardMaterial }[] = [];
  private readonly hatchGlow: THREE.Mesh;
  private readonly hatchMat = new THREE.MeshBasicMaterial({ color: '#ffc040', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly light: THREE.PointLight;
  private readonly rings: THREE.Mesh[] = [];
  private readonly ringMat = new THREE.MeshBasicMaterial({ color: '#9adfff', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly marks: THREE.Group[] = [];
  private readonly markMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly columnMat = new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
  /** The lens on its back (its second act), and the glow in it. */
  private readonly lens = new THREE.Group();
  private readonly lensMat = new THREE.MeshBasicMaterial({ color: '#ffb040' });
  private readonly lensGlow = new THREE.MeshBasicMaterial({ color: '#ffb040', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  /** What's inside it (its last): the whole of its top open, and light coming up out of it. */
  private readonly well: THREE.Mesh;
  private readonly wellMat = new THREE.MeshBasicMaterial({ color: '#ff8a3a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly world = new THREE.Group();
  private readonly spin: number[] = [];
  /** Where it stands before it's stacked: a square seam of light in the floor. */
  private readonly slot: THREE.Mesh;
  private readonly ph: number;
  private shake = 0;

  constructor(scene: THREE.Object3D) {
    scene.add(this.root, this.world);
    this.root.visible = false;
    // The plates: eight, pale at the top to black at the foot
    const n = DEPTH.plates, gap = 0.08, ph = (DEPTH.height - 0.9) / n;
    this.ph = ph;
    // (A four-sided ring, turned to square up: its corners at half x the square root of two)
    this.slot = new THREE.Mesh(new THREE.RingGeometry(DEPTH.half * 1.36, DEPTH.half * 1.5, 4, 1, Math.PI / 4), this.seamMat);
    this.slot.rotation.x = -Math.PI / 2;
    this.slot.position.y = 0.03;
    this.root.add(this.slot);
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1);
      const grey = new THREE.Color().setScalar(0.008 + 0.3 * k * k);
      const w = DEPTH.half * 2 * (1 - 0.04 * ((i * 3) % 4));
      const m = new THREE.Group();
      for (const q of Object.values(wear(m, sorter(ph - gap, i % 2 === 1), { grey: paint(`#${grey.getHexString()}`, { rough: 0.75, metal: 0.45, worn: 0.6, bump: 0.7 }), lit: this.seamMat }))) q.castShadow = q.receiveShadow = true;
      m.scale.set(w, 1, w);
      m.position.y = i * ph + ph / 2;
      this.root.add(m);
      this.plates.push(m);
      this.spin.push((i % 2 ? 1 : -1) * (0.15 + 0.07 * i));
      if (i > 0) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(DEPTH.half * 1.9, gap * 0.9, DEPTH.half * 1.9), this.seamMat);
        s.position.y = i * ph;
        this.root.add(s);
        this.seams.push(s);
      }
    }
    // The eye on its ring
    const R = DEPTH.half * 1.5;
    this.eye = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.5, 36), this.eyeMat);
    this.eye.position.z = -R - 0.3;
    this.eye.rotation.y = Math.PI;
    wear(this.eyeRing, parts('depthEye', (f) => {
      // A rail round it, geared underneath, a carriage on that, and the eye: a big stepped lens in it
      f.put('frame', turned([[R - 0.1, -0.12], [R + 0.08, -0.12], [R + 0.12, -0.06], [R + 0.12, 0.06], [R + 0.08, 0.12], [R - 0.1, 0.12]], 72));
      f.round(48, () => f.put('steel', new THREE.BoxGeometry(0.1, 0.07, 0.12), 0, -0.15, -R));
      f.round(12, () => f.put('chrome', rod(0.04, 0.05, 8), 0, 0.13, -R));
      f.at(0, 0, -R, () => {
        f.put('hull', chamfer(1.7, 0.8, 0.5, 0.12, { tx: 0.86 }), 0, 0, 0.02).put('hull', plate([[-1.1, -0.2], [1.1, -0.2], [0.8, 0.24], [-0.8, 0.24]], 0.3, 0.05), 0, 0.42, 0.02).put('steel', turned([[0.5, -0.2], [0.72, -0.2], [0.78, -0.12], [0.78, 0.16], [0.7, 0.28], [0.62, 0.34], [0.56, 0.32], [0.53, 0.2]], 40), 0, 0, -0.1, -Math.PI / 2).put('dark', new THREE.CircleGeometry(0.56, 32).rotateY(Math.PI), 0, 0, -0.24);
        f.round(10, () => f.put('chrome', rod(0.03, 0.05, 6), 0, 0.68, -0.4, Math.PI / 2));
        f.twice(() => f.put('rubber', hose([[0.7, 0.2, 0], [1.1, 0.35, 0.1], [1.3, 0.05, 0.3]], 0.05, 12)).put('steel', rod(0.13, 0.5, 14), 0.78, -0.22, -0.16, Math.PI / 2));
      });
    }, 0.5), { hull: paint('#3a424e', { metal: 0.6, worn: 0.6 }) });
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.95, 32, 10, 0, Math.PI * 2, 0, 0.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#9adfff', roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false, envMapIntensity: 2.5 }));
    glass.position.z = -R + 0.42;
    this.eyeRing.add(this.eye, glass);
    this.eyeRing.position.y = DEPTH.centreY;
    this.lens.position.z = R;
    wear(this.lens, parts('depthLens', (f) => {
      f.put('hull', turned([[0.2, -0.5], [1.5, -0.4], [1.62, -0.1], [1.5, 0.2], [1.32, 0.3], [1.2, 0.1]], 40), 0, 0, 0, Math.PI / 2);
      f.round(12, () => f.put('chrome', rod(0.05, 0.1, 6), 0, 1.44, 0.24, Math.PI / 2));
      f.round(4, () => f.put('steel', chamfer(0.3, 0.7, 0.4, 0.05), 0, 1.75, -0.05));
    }, 0.5), { hull: paint('#c58a24', { metal: 0.4, worn: 0.6 }) });
    this.lens.add(new THREE.Mesh(new THREE.SphereGeometry(1.2, 28, 12, 0, Math.PI * 2, 0, 1).rotateX(Math.PI / 2).scale(1, 1, 0.5).translate(0, 0, -0.35), this.lensMat), new THREE.Mesh(new THREE.RingGeometry(1.6, 1.95, 44).translate(0, 0, 0.1), this.lensGlow));
    this.eyeRing.add(this.lens);
    this.well = new THREE.Mesh(new THREE.CylinderGeometry(DEPTH.half * 1.25, DEPTH.half * 0.9, 5, 4, 1, true).rotateY(Math.PI / 4), this.wellMat);
    this.well.position.y = DEPTH.height + 2;
    this.root.add(this.well);
    this.root.add(this.eyeRing);
    // The top: four armour quarters, the hatch's glow under
    const top = DEPTH.height;
    for (const q of QUARTERS) {
      const m = new THREE.Group(), mat = paint('#b9bec6', { metal: 0.45, worn: 0.7 }), w = DEPTH.half - 0.08;
      for (const o of Object.values(wear(m, parts('depthLid', (f) => {
        f.put('frame', chamfer(w, 0.3, w, 0.05), 0, -0.08, 0).put('armour', chamfer(w * 0.94, 0.2, w * 0.94, 0.07, { tx: 0.9, tz: 0.9 }), 0, 0.13, 0).put('armour', chamfer(w * 0.4, 0.1, w * 0.4, 0.03), 0, 0.24, 0);
        f.round(4, () => f.put('chrome', rod(0.05, 0.06, 8), w * 0.34, 0.23, w * 0.34).put('steel', chamfer(0.5, 0.06, 0.1, 0.02), 0, 0.23, -w * 0.33));
      }, 0.5), { armour: mat }))) o.castShadow = true;
      m.position.set(q.x, top - 0.25, q.z);
      this.root.add(m);
      this.quarters.push({ g: m, mat });
    }
    this.hatchGlow = new THREE.Mesh(new THREE.PlaneGeometry(DEPTH.half - 0.2, DEPTH.half - 0.2), this.hatchMat);
    this.hatchGlow.rotation.x = -Math.PI / 2;
    this.hatchGlow.position.y = top - 0.45;
    this.root.add(this.hatchGlow);
    this.light = new THREE.PointLight('#ffc040', 0, 14, 1.6);
    this.light.position.y = top + 1;
    this.root.add(this.light);
  }

  sync(b: Boss | null, time: number, dt: number): void {
    const d = b?.depth;
    const on = !!b && !!d && b.mode !== 'dormant' && b.mode !== 'dead';
    this.root.visible = !!b && !!d; // (beaten, its plates lie where they fell)
    if (!b || !d) {
      this.light.intensity = 0;
      this.world.visible = false;
      return;
    }
    this.root.position.set(b.pos.x, b.pos.y, b.pos.z);
    const intro = b.mode === 'intro' ? b.introFill : b.mode === 'dormant' ? 0 : 1;
    // Stacking (the cinematic, or quickly on a retry): plates up out of the floor, the armour in, the eye open
    const cine = b.mode === 'intro' && d.cinematic;
    const rise = (i: number) => (cine ? plateIn(b.t, i) : Math.min(1, Math.max(0, intro * DEPTH.plates - i)));
    const lid = cine ? lidIn(b.t) : intro;
    const eyeOpen = cine ? eyeIn(b.t) : intro;
    this.slot.visible = b.mode === 'dormant' || b.mode === 'intro';
    this.slot.scale.setScalar(1 + 0.04 * Math.sin(time * 3));
    // Broken: seconds into it (beaten and done: long past); the shudder first, then the armour, then the plates
    const dt0 = b.mode === 'dying' ? b.t : b.mode === 'dead' ? 99 : -1;
    const shudder = dt0 >= 0 && dt0 < DEPTH.death.shudder ? dt0 / DEPTH.death.shudder : 0;
    const burst = dt0 < 0 ? 0 : Math.min(1, Math.max(0, (dt0 - DEPTH.death.shudder) / 1.0));
    if (shudder > 0) this.shake = Math.max(this.shake, 0.6 + shudder * 0.6);
    if (b.mode === 'dazed' && b.t < 0.05) this.shake = 1;
    this.shake = Math.max(0, this.shake - dt * 1.2);
    const speed = on ? (b.mode === 'stuck' ? 0.3 : b.mode === 'dazed' ? 2.5 : 1 + b.charge * 2) : 0.05;
    // The plates: turning; stacking up in the intro; dazed, knocked askew; broken, thrown off from the top one by
    // one, tumbling out across the floor, where they lie
    this.plates.forEach((m, i) => {
      const f = dt0 < 0 ? 0 : shed(dt0, i);
      if (f <= 0) m.rotation.y += this.spin[i] * speed * dt;
      const wob = this.shake * 0.25 * Math.sin(time * 30 + i);
      const k = rise(i), up = i * this.ph + this.ph / 2;
      const a = i * 2.4 + 0.7, reach = 3 + i * 0.9;
      const land = this.ph * 0.45 + i * 0.015;
      m.position.x = wob * (1 - f) + Math.sin(a) * reach * f;
      m.position.z = Math.cos(a) * reach * f;
      m.position.y = f > 0 ? Math.max(land, up + (3 + i * 0.2) * f - (up + 3 + i * 0.2 - land) * f * f) : up - (1 - k * k * (3 - 2 * k)) * (up + this.ph);
      m.rotation.x = f * (0.25 + (i % 3) * 0.08) * (f < 1 ? 1 + Math.sin(f * 9) * 0.3 : 1);
      m.rotation.z = f * (i % 2 ? 0.2 : -0.2);
      m.visible = k > 0;
    });
    this.seams.forEach((s, i) => (s.visible = dt0 < 0 ? rise(i + 1) >= 1 : shed(dt0, i + 1) <= 0));
    this.seamMat.opacity = 0.35 + 0.4 * b.charge + 0.15 * Math.sin(time * 6) + (b.flash > 0 ? 0.5 : 0) + shudder * (0.4 + 0.4 * throb(time, 40));
    // The eye: round to you; shut when dazed or dying
    this.eyeRing.rotation.y = b.yaw;
    // (Broken: it flickers out)
    const flicker = shudder > 0 && throb(time, 47) > shudder * 1.6 - 0.8;
    this.eyeMat.color.set(flicker ? '#bfe8ff' : b.mode === 'dazed' || b.mode === 'dying' || b.mode === 'dead' ? '#304050' : d.beam ? (d.beam.lit ? '#fff0c0' : '#ff7a4a') : b.charge > 0.5 ? '#ffffff' : '#bfe8ff');
    this.eye.scale.set(1, b.mode === 'dazed' ? 0.2 : Math.max(0.02, eyeOpen), 1);
    this.eyeRing.visible = shed(Math.max(0, dt0), 5) <= 0 && (cine ? b.t >= DEPTH.cine.lidAt : intro > 0.5);
    // The hatch: its quarter marked, slid open while it's open
    const open = hatchOpen(b), act = depthAct(b), dead = b.mode === 'dying' || b.mode === 'dead';
    this.lens.visible = act === 2 && !dead;
    const fed = Math.min(1, (d.beam?.feed ?? 0) / DEPTH.beam.feed);
    this.lensMat.color.set(fed > 0 ? '#ffffff' : '#ffb040');
    this.lensGlow.opacity = 0.25 + 0.2 * Math.sin(time * 5) + fed * 0.5;
    if (fed > 0) this.shake = Math.max(this.shake, 0.5);
    this.wellMat.opacity += ((act === 3 && open ? 0.28 + 0.1 * Math.sin(time * 7) : 0) - this.wellMat.opacity) * Math.min(1, dt * 5);
    this.quarters.forEach(({ g: m, mat }, i) => {
      const hatch = act === 3 || (act === 1 && i === d.hatch);
      mat.emissive.set(hatch ? '#ffa020' : '#000000');
      mat.emissiveIntensity = hatch ? (open ? 0.6 : 0.15 + 0.1 * Math.sin(time * 4)) : 0;
      const q = QUARTERS[i];
      const slide = hatch && open ? Math.min(1, b.t * 3) : 0;
      const out = slide * 1.6 + (1 - lid) * 2.4 + burst * 3.2;
      // (Broken, it bursts off: up and out, spinning, to land by the foot)
      const arc = burst > 0 ? Math.max(0.25 - DEPTH.height + 0.25, 5 * burst - (5 + DEPTH.height) * burst * burst) : 0;
      m.position.set(q.x * (1 + out), DEPTH.height - 0.25 + slide * 0.1 + (1 - lid) * 1.6 + arc, q.z * (1 + out));
      m.rotation.set(burst * Math.PI * (i % 2 ? 1 : -1), 0, 0); // (it lands face down)
      m.visible = lid > 0;
    });
    const hq = QUARTERS[d.hatch];
    this.hatchGlow.position.x = act === 3 ? 0 : hq.x;
    this.hatchGlow.position.z = act === 3 ? 0 : hq.z;
    this.hatchGlow.scale.setScalar(act === 3 ? 2.1 : 1);
    this.hatchMat.opacity = open ? 0.6 + 0.3 * Math.sin(time * 8) : 0;
    this.light.intensity = open ? 3 : b.flash > 0 ? 4 : 0;
    this.light.position.set(hq.x, DEPTH.height + 1, hq.z);
    // Rings across the floor
    this.world.visible = true;
    while (this.rings.length < d.rings.length) {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 96), this.ringMat);
      r.rotation.x = -Math.PI / 2;
      this.world.add(r);
      this.rings.push(r);
    }
    this.rings.forEach((r, i) => {
      const w = d.rings[i];
      r.visible = !!w;
      if (!w) return;
      r.position.set(w.centre.x, w.centre.y + 0.35, w.centre.z);
      r.geometry.dispose();
      r.geometry = new THREE.RingGeometry(Math.max(0, w.r - 0.35), w.r + 0.35, 96);
    });
    // Marks: a circle closing in, then a column of light
    while (this.marks.length < d.marks.length) {
      const g = new THREE.Group();
      const circle = new THREE.Mesh(new THREE.RingGeometry(DEPTH.markRadius - 0.12, DEPTH.markRadius, 40), this.markMat);
      circle.rotation.x = -Math.PI / 2;
      const inner = new THREE.Mesh(new THREE.CircleGeometry(DEPTH.markRadius, 40), this.markMat);
      inner.rotation.x = -Math.PI / 2;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(DEPTH.markRadius, DEPTH.markRadius, 20, 24, 1, true), this.columnMat);
      col.position.y = 10;
      g.add(circle, inner, col);
      this.world.add(g);
      this.marks.push(g);
    }
    this.marks.forEach((g, i) => {
      const m = d.marks[i];
      g.visible = !!m;
      if (!m) return;
      g.position.set(m.pos.x, m.pos.y + 0.04, m.pos.z);
      const [, inner, col] = g.children;
      const k = 1 - Math.max(0, m.warn) / DEPTH.markWarn;
      inner.scale.setScalar(Math.max(0.01, k));
      inner.visible = m.warn > 0;
      col.visible = m.warn <= 0;
      const w = 0.4 + 0.6 * (m.show / DEPTH.markShow);
      col.scale.set(w, 1, w);
    });
  }
}
