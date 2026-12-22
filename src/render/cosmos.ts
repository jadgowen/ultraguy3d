// The way to CULL, drawn (Mission 9: src/game/cosmos.ts). What's out there when the walls go: the stars, all round and
// under you, a nebula across them, a ringed world, a small blue one a long way off that's home. The set's painted
// flats fall away into it. THE PICTURE is a viewfinder, its brackets and its REC lamp, with the road drawn solid in it
// and in thin lines ahead. THE SHUTTER's an eye of brass and glass with an iris of blades that opens white. And the
// pieces of everywhere adrift: a street with its lamp still lit, a belfry, a roof and its water tower, a boxcar, a
// jetty, a turn of a stair, a rock of the reef.
import * as THREE from 'three';
import type { Level } from '../game/level';
import { type CosmosState, frameAt, shutterNow } from '../game/cosmos';
import type { Sim } from '../game/sim';
import { naturalTexture } from './world';
import { PanelMeshes } from './panels';

/** A sky of stars, all the way round. Goes where the camera goes. */
export function starfield(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(new THREE.SphereGeometry(380, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, transparent: true,
    uniforms: { time: { value: 0 }, k: { value: 1 } },
    vertexShader: /* glsl */ `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float time, k; varying vec3 vD;
      float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
      float noise(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*noise(p); p*=2.03; a*=0.5; } return s; }
      float stars(vec3 d, float n, float cut){ vec3 p=d*n, i=floor(p), f=fract(p)-0.5; float h=hash(i);
        if(h<cut) return 0.0; vec3 o=(vec3(hash(i+3.1),hash(i+5.7),hash(i+9.2))-0.5)*0.6; float r=length(f-o);
        return smoothstep(0.16,0.0,r)*(0.45+0.55*sin(time*(1.0+h*3.0)+h*90.0))*(h-cut)/(1.0-cut); }
      void main(){
        vec3 d = normalize(vD);
        vec3 c = mix(vec3(0.004,0.006,0.020), vec3(0.012,0.008,0.040), d.y*0.5+0.5);
        // The nebula: a band across it, leaning
        float band = exp(-pow(dot(d, normalize(vec3(0.35,0.85,-0.25)))*2.6, 2.0));
        float n = fbm(d*3.2+vec3(3.0)), n2 = fbm(d*7.0+n*2.0);
        c += band * (vec3(0.30,0.07,0.42)*pow(n,2.0)*1.5 + vec3(0.03,0.22,0.46)*pow(n2,2.4)*1.5);
        c += band * vec3(0.7,0.35,0.25) * pow(max(0.0,n2-0.52),2.0)*5.0;
        c *= 1.0 - 0.75*band*smoothstep(0.52,0.72,fbm(d*5.0-7.0));
        float s = stars(d,90.0,0.965)*1.3 + stars(d,170.0,0.975)*0.8 + stars(d+0.1,42.0,0.992)*2.2;
        c += s * mix(vec3(0.75,0.85,1.0), vec3(1.0,0.86,0.7), hash(floor(d*30.0)));
        gl_FragColor = vec4(c, k);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = -20;
  m.frustumCulled = false;
  m.name = 'stars';
  return m;
}

/** A world, a long way off: banded or blue, lit from one side; with rings, or not. */
function world(r: number, a: string, b: string, rings: boolean): THREE.Group {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.ShaderMaterial({
    fog: false,
    uniforms: { a: { value: new THREE.Color(a) }, b: { value: new THREE.Color(b) }, bands: { value: rings ? 1 : 0 } },
    vertexShader: /* glsl */ `varying vec3 vN, vP; void main(){ vN = normalize(mat3(modelMatrix)*normal); vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `uniform vec3 a,b; uniform float bands; varying vec3 vN, vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
      float n(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        float w = n(vP*4.0)*0.6+n(vP*9.0)*0.3+n(vP*21.0)*0.1;
        float t = mix(smoothstep(0.46,0.54,w), 0.5+0.5*sin(vP.y*22.0+w*4.0), bands);
        float l = max(0.0, dot(vN, normalize(vec3(0.7,0.45,0.35))));
        vec3 c = mix(a,b,t)*(0.03+l*0.9);
        c += vec3(0.3,0.5,1.0)*pow(1.0-abs(vN.z),4.0)*0.10*l;
        gl_FragColor = vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  g.add(ball);
  if (rings) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * 1.4, r * 2.3, 128, 1), new THREE.ShaderMaterial({
      transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, uniforms: { r: { value: r } },
      vertexShader: /* glsl */ `varying float vR; void main(){ vR = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: /* glsl */ `uniform float r; varying float vR; void main(){ float k = (vR/r-1.4)/0.9; float b = 0.5+0.5*sin(k*70.0)*sin(k*23.0); gl_FragColor = vec4(vec3(0.75,0.66,0.55)*0.6, (0.15+b*0.5)*smoothstep(0.0,0.05,k)*smoothstep(1.0,0.9,k)*step(0.02,abs(k-0.55)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }));
    ring.rotation.set(1.25, 0.3, 0);
    g.add(ring);
  }
  return g;
}

/** The sky out there: its stars, its two worlds, and now and then one that falls. */
export class Heavens {
  readonly root = new THREE.Group();
  private readonly stars = starfield();
  private readonly big = world(46, '#b8743c', '#e8c890', true);
  private readonly home = world(9, '#1a5aa8', '#4a9a5a', false);
  private readonly falling: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private fall = 6;
  constructor() {
    this.big.position.set(-210, 60, -250);
    this.home.position.set(250, 95, -130);
    this.falling = new THREE.Mesh(new THREE.PlaneGeometry(26, 0.35), new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.root.add(this.stars, this.big, this.home, this.falling);
  }
  /** `k`: how much of it there is (the set's walls hide it anyway; before they go it's not up). */
  sync(camera: THREE.Vector3, time: number, dt: number): void {
    this.root.position.copy(camera);
    this.stars.material.uniforms.time.value = time;
    this.big.children[0].rotation.y = time * 0.01;
    this.home.children[0].rotation.y = time * 0.03;
    this.fall -= dt;
    if (this.fall < -1) {
      this.fall = 4 + Math.random() * 8;
      const a = Math.random() * Math.PI * 2;
      this.falling.position.set(Math.sin(a) * 300, 90 + Math.random() * 120, Math.cos(a) * 300);
      this.falling.lookAt(this.root.position);
      this.falling.rotateZ(-0.5 - Math.random());
    }
    const k = this.fall < 0 ? Math.sin(-this.fall * Math.PI) : 0;
    this.falling.material.opacity = k * 0.8;
    if (this.fall < 0) this.falling.translateX(dt * 120);
  }
}

const own = new Map<string, THREE.Material>();
const LOOK: Record<string, [string, number]> = { asphalt: ['#4c4c54', 0.9], cobbles: ['#6a6a78', 0.8], paving: ['#b8b0a0', 0.85], gravel: ['#8a8078', 0.9], boxcar: ['#8a3a2a', 0.6], girder: ['#9a3a28', 0.6], planks: ['#8a6a48', 0.9], marble: ['#e6e2da', 0.3], coral: ['#d88a78', 0.9], rock: ['#6a6e64', 0.9], wood: ['#8a5a3a', 0.5], lab: ['#525a66', 0.5], plate: ['#5c636c', 0.45], concrete: ['#9a968e', 0.9] };
function surface(look: string): THREE.Material {
  let m = own.get(look);
  if (!m) {
    const [c, r] = LOOK[look];
    m = new THREE.MeshStandardMaterial({ map: naturalTexture(look as 'rock', c), roughness: r, metalness: look === 'plate' || look === 'lab' ? 0.35 : 0 });
    own.set(look, m);
  }
  return m;
}
function slab(w: number, h: number, d: number, look: string): THREE.Mesh {
  const g = new THREE.BoxGeometry(w, h, d), p = g.getAttribute('position'), uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) {
    const f = Math.floor(i / 4);
    if (f < 2) uv.setXY(i, p.getZ(i), p.getY(i)); else if (f < 4) uv.setXY(i, p.getX(i), p.getZ(i)); else uv.setXY(i, p.getX(i), p.getY(i));
  }
  const m = new THREE.Mesh(g, surface(look));
  m.castShadow = m.receiveShadow = true;
  return m;
}
const plain = (c: string, glow = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...(glow ? { emissive: c, emissiveIntensity: glow } : {}) });

/** The underside of a torn-off piece: rock and rubble, hanging. */
function roots(w: number, d: number, seed: number): THREE.Group {
  const g = new THREE.Group();
  let a = seed * 77 + 5;
  const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) {
    const s = 0.8 + r() * 1.5, m = new THREE.Mesh(new THREE.ConeGeometry(s, 1.5 + r() * 3.4, 5, 1), surface('rock'));
    m.rotation.set(Math.PI + (r() - 0.5) * 0.4, r() * 6, 0);
    m.position.set((r() - 0.5) * (w - s), -1.1 - r(), (r() - 0.5) * (d - s));
    g.add(m);
  }
  return g;
}

/** One of the pieces: its top's middle at the origin, w by d. */
function piece(what: string, w: number, h: number, d: number, i: number): THREE.Group {
  const g = new THREE.Group();
  const put = (m: THREE.Object3D, x: number, y: number, z: number) => { m.position.set(x, y, z); g.add(m); return m; };
  const top = (look: string) => put(slab(w, h, d, look), 0, -h / 2, 0);
  if (what === 'street') {
    top('asphalt');
    put(slab(2, 0.14, d, 'paving'), -w / 2 + 1, 0.0, 0);
    for (let k = -1; k < 2; k++) put(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 1.6), plain('#e8e0b0')), 1, 0.01, k * 2.8);
    const post = put(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 4.6, 8), plain('#2a3a34')), -w / 2 + 0.5, 2.3, -2);
    post.castShadow = true;
    put(new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), plain('#ffd890', 1.6)), -w / 2 + 1.3, 4.5, -2);
    put(new THREE.Mesh(new THREE.BoxGeometry(1, 0.08, 0.08), plain('#2a3a34')), -w / 2 + 0.9, 4.6, -2);
    const l = new THREE.PointLight('#ffd890', 14, 12);
    put(l, -w / 2 + 1.3, 4.2, -2);
    put(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.8, 10), plain('#c83a2a')), -w / 2 + 0.6, 0.45, 2.6);
  } else if (what === 'belfry') {
    top('cobbles');
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(slab(0.7, 5.4, 0.7, 'cobbles'), x * (w / 2 - 0.4), 2.7, z * (d / 2 - 0.4));
    const roof = put(new THREE.Mesh(new THREE.ConeGeometry(w * 0.78, 3.4, 4), plain('#3a4a5a')), 0, 7.1, 0);
    roof.rotation.y = Math.PI / 4;
    const bell = put(new THREE.Mesh(new THREE.LatheGeometry([[0, 1.3], [0.35, 1.25], [0.5, 0.8], [0.62, 0.3], [0.95, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 20), new THREE.MeshStandardMaterial({ color: '#c89a3a', metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide })), 0, 3.9, 0);
    bell.name = 'bell';
  } else if (what === 'roof') {
    top('gravel');
    put(slab(w, 0.5, 0.3, 'paving'), 0, 0.05, -d / 2 + 0.15);
    const legs = plain('#5a4a3a');
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 0.14), legs), 3.4 + x * 0.8, 1.1, -2.2 + z * 0.8);
    put(new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 2.2, 14), surface('planks')), 3.4, 3.2, -2.2);
    put(new THREE.Mesh(new THREE.ConeGeometry(1.45, 1, 14), plain('#6a3a2a')), 3.4, 4.8, -2.2);
    put(slab(1.6, 1, 1.2, 'plate'), -3.4, 0.5, 2);
  } else if (what === 'boxcar') {
    top('boxcar');
    for (const z of [-0.32, 0.32]) {
      put(slab(w * 0.7, 0.4, 2.2, 'plate'), 0, -h - 0.2, d * z);
      for (const x of [-1, 1]) for (const q of [-0.7, 0.7]) { const wh = put(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.16, 16), plain('#2a2a2e')), x * w * 0.36, -h - 0.55, d * z + q); wh.rotation.z = Math.PI / 2; }
    }
    put(slab(0.1, h * 0.75, 2.6, 'girder'), -w / 2 - 0.04, -h * 0.5, 0);
    put(slab(0.1, h * 0.75, 2.6, 'girder'), w / 2 + 0.04, -h * 0.5, 0);
    return g;
  } else if (what === 'jetty') {
    top('planks');
    for (const z of [-0.45, 0, 0.45]) for (const x of [-1, 1]) put(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 4.2, 8), surface('planks')), x * (w / 2 - 0.1), -1.1, d * z);
    put(new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), plain('#9affc8', 1.8)), w / 2 - 0.1, 1.25, -d * 0.45);
    put(new THREE.PointLight('#9affc8', 9, 9), w / 2 - 0.1, 1.4, -d * 0.45);
    return g;
  } else if (what === 'stair') {
    top('marble');
    for (let k = 0; k < 7; k++) put(slab(1.5, 0.3, 1, 'marble'), -w / 2 + 0.75, 0.15 + k * 0.42, d / 2 - 0.5 - k);
    put(slab(0.8, 6, 0.8, 'marble'), w / 2 - 0.5, 3, -d / 2 + 0.5);
    put(slab(1.2, 0.4, 1.2, 'marble'), w / 2 - 0.5, 6.1, -d / 2 + 0.5);
  } else {
    top('coral');
    for (let k = 0; k < 8; k++) {
      const a = k * 2.4, r = 2 + (k % 3) * 0.5, c = put(new THREE.Mesh(new THREE.ConeGeometry(0.2 + (k % 3) * 0.1, 0.9 + (k % 4) * 0.4, 6), plain(['#ff7a8a', '#ffb85a', '#b07aff'][k % 3], 0.25)), Math.sin(a) * r, 0.45, Math.cos(a) * r);
      c.rotation.set((k % 2 - 0.5) * 0.4, 0, (k % 3 - 1) * 0.3);
    }
  }
  const r = roots(w, d, i + 1);
  r.position.y = -h;
  g.add(r);
  return g;
}

/** The set's insides: striped wallpaper over a dado, a rug, a cushioned sofa: what somebody thought home looked like. */
function paper(kind: 'wall' | 'rug' | 'sofa' | 'ceiling'): THREE.MeshStandardMaterial {
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d')!;
  if (kind === 'wall') {
    x.fillStyle = '#d9a86a'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#e4ba80' : '#cf9a5c'; x.fillRect(i * 32, 0, 32, S); x.fillStyle = 'rgba(120,60,30,.35)'; x.fillRect(i * 32, 0, 2, S); }
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = '#a85a3a'; x.beginPath(); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; x.ellipse(i * 64 + 48 + Math.cos(a) * 7, j * 64 + (i % 2) * 32 + 16 + Math.sin(a) * 7, 5, 5, 0, 0, 7); } x.fill(); }
  } else if (kind === 'rug') {
    x.fillStyle = '#8a3a34'; x.fillRect(0, 0, S, S);
    x.strokeStyle = '#e0b070'; x.lineWidth = 6;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.save(); x.translate(i * 64 + 32, j * 64 + 32); x.rotate(Math.PI / 4); x.strokeRect(-16, -16, 32, 32); x.fillStyle = '#3a5a6a'; x.fillRect(-8, -8, 16, 16); x.restore(); }
    for (let i = 0; i < 5000; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,220,180'},.10)`; x.fillRect(Math.random() * S, Math.random() * S, 1, 4); }
  } else if (kind === 'sofa') {
    x.fillStyle = '#3a7a6a'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 9000; i++) { x.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.09)' : 'rgba(200,255,230,.07)'; x.fillRect(Math.random() * S, Math.random() * S, 3, 1); }
    x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = 4; x.strokeRect(0, 0, S, S);
  } else {
    x.fillStyle = '#e8dcc4'; x.fillRect(0, 0, S, S);
    x.strokeStyle = 'rgba(120,90,60,.35)'; x.lineWidth = 3; x.strokeRect(0, 0, S, S);
    for (let i = 0; i < 3000; i++) { x.fillStyle = 'rgba(90,60,30,.08)'; x.fillRect(Math.random() * S, Math.random() * S, 2, 2); }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.repeat.setScalar(kind === 'wall' ? 0.25 : 0.33);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
}

export class CosmosMeshes {
  /** The set's own things (a lamp, pictures, a skirting board), with the wall each goes with; and its light. */
  private readonly set: { o: THREE.Object3D; group: string }[] = [];
  private readonly lamps: THREE.PointLight[] = [];
  readonly panels: PanelMeshes;
  private readonly heavens = new Heavens();
  private readonly movers: { root: THREE.Group; i: number; bell?: THREE.Object3D }[] = [];
  private readonly road = new Map<string, { solid: THREE.Mesh; line: THREE.LineSegments; k: number }>();
  private readonly frame = new THREE.Group();
  private readonly frameMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true });
  private readonly rec = new THREE.MeshBasicMaterial({ color: '#ff2a3a', transparent: true });
  private readonly eye = new THREE.Group();
  private readonly blades: THREE.Group[] = [];
  private readonly glare = new THREE.MeshBasicMaterial({ color: '#fff4d8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  private readonly glass = new THREE.MeshBasicMaterial({ color: '#ff5a3a' });
  private readonly eyeLight = new THREE.PointLight('#fff0c8', 0, 90, 1.2);
  private eyeGone = 0;

  constructor(root: THREE.Object3D, level: Level) {
    own.clear();
    const spec = level.cosmos!;
    this.panels = new PanelMeshes(root);
    root.add(this.heavens.root);
    // What moves: covers (CULL's own flats, lit round the edge), and the pieces
    const coverMat = new THREE.MeshStandardMaterial({ color: '#1c2236', roughness: 0.35, metalness: 0.5 });
    const rim = new THREE.LineBasicMaterial({ color: '#8ab0ff' });
    level.movers!.forEach((m, i) => {
      const what = spec.pieces.find((p) => p.mover === i)?.what;
      const holder = new THREE.Group();
      for (const [n, b] of m.boxes.entries()) {
        const w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z, cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
        if (what) {
          const g = piece(what, w, h, d, i + n);
          g.position.set(cx, b.max.y, cz);
          holder.add(g);
          continue;
        }
        const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), coverMat);
        box.position.set(cx, (b.min.y + b.max.y) / 2, cz);
        box.castShadow = box.receiveShadow = true;
        box.add(new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry), rim));
        const rail = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(m.by.x) + w, 0.04, 0.16), new THREE.MeshBasicMaterial({ color: '#3a4a7a' }));
        rail.position.set(cx + m.by.x / 2, b.min.y + 0.02, cz);
        root.add(rail);
        holder.add(box);
      }
      root.add(holder);
      this.movers.push({ root: holder, i, bell: holder.getObjectByName('bell') });
    });
    // The set, dressed
    const wall = paper('wall'), rug = paper('rug'), sofa = paper('sofa'), ceiling = paper('ceiling'), wood = plain('#6a4026');
    root.traverse((o) => {
      const m = o as THREE.Mesh, b = m.isMesh ? (m.userData.block as Level['blocks'][number] | undefined) : undefined;
      if (!b) return;
      const g = b.group ?? '', w = b.max.x - b.min.x, d = b.max.z - b.min.z;
      if (b.look === 'carpet') m.material = rug;
      if (!g.startsWith('set')) return;
      if (b.look === 'fabric') m.material = g === 'setprops' ? sofa : wall;
      else if (b.look === 'plate') m.material = ceiling;
      if (g === 'setprops' || b.look !== 'fabric') return;
      // Its skirting, its rail, and a picture on it
      const side = d > w, dress = new THREE.Group(), n = side ? (b.min.x > 0 ? -1 : 1) : b.min.z > 0 ? -1 : 1;
      const at = side ? (n < 0 ? b.min.x : b.max.x) + n * 0.03 : (n < 0 ? b.min.z : b.max.z) + n * 0.03;
      const long = side ? d : w, mid = side ? (b.min.z + b.max.z) / 2 : (b.min.x + b.max.x) / 2;
      const bit = (h: number, y: number, l: number, m2: THREE.Material, off = 0, t = 0.08) => { const q = new THREE.Mesh(new THREE.BoxGeometry(side ? t : l, h, side ? l : t), m2); q.position.set(side ? at : mid + off, y, side ? mid + off : at); dress.add(q); return q; };
      bit(0.5, 0.25, long, wood);
      bit(0.12, 1.5, long, wood);
      bit(0.3, 7.2, long, wood);
      const n2 = this.set.length, W = 1.5 + (n2 % 3) * 0.4, H = 1.2 + ((n2 * 7) % 3) * 0.35;
      bit(H + 0.24, 3.4, W + 0.24, plain('#b08a3a'));
      bit(H, 3.4, W, plain(['#5a8ab0', '#c86a4a', '#7a9a5a', '#3a4a6a'][n2 % 4], 0.12), 0, 0.12);
      bit(H * 0.4, 3.4 - H * 0.3, W, plain(['#3a6a3a', '#4a2a3a', '#c8a86a', '#8a9ab0'][n2 % 4], 0.12), 0, 0.14);
      root.add(dress);
      this.set.push({ o: dress, group: g });
    });
    const lamp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), wood), base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 0.1, 16), wood);
    pole.position.y = 1.1;
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.65, 0.7, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#ffe0a8', emissive: '#ffb860', emissiveIntensity: 1.1, side: THREE.DoubleSide }));
    shade.position.y = 2.4;
    lamp.add(pole, base, shade);
    lamp.position.set(-7.6, 0, -1);
    root.add(lamp);
    this.set.push({ o: lamp, group: 'setprops' });
    for (const [x, y, z, k] of [[-7, 2.9, -1, 12], [0, 6, 4, 22], [0, 6, -14, 22]]) { const l = new THREE.PointLight('#ffc078', k, 24, 1.5); l.position.set(x, y, z); this.lamps.push(l); root.add(l); }
    // THE PICTURE's road: solid in it, thin lines out of it
    const roadMat = surface('plate'), line = new THREE.LineBasicMaterial({ color: '#7a94e0', transparent: true, opacity: 0.55 });
    for (const b of level.blocks) {
      if (!b.group?.startsWith(spec.frame.tiles)) continue;
      const w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z;
      const solid = slab(w, h, d, 'plate');
      solid.material = roadMat;
      const wire = new THREE.LineSegments(new THREE.EdgesGeometry(solid.geometry), line);
      for (const o of [solid, wire]) { o.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2); root.add(o); }
      this.road.set(b.group, { solid, line: wire, k: 0 });
    }
    // ...and the frame: four corners' brackets, floor to top, a cross in the middle, its lamp
    const F = spec.frame.half, H = 6;
    const bar = (x: number, y: number, z: number, w: number, h: number, d: number, m: THREE.Material = this.frameMat) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); this.frame.add(q); };
    for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0, 1]) {
      const Y = y * H - 0.4, s = y ? -1 : 1;
      bar(x * (F.x - 0.7), Y, z * F.z, 1.4, 0.1, 0.1);
      bar(x * F.x, Y, z * (F.z - 0.7), 0.1, 0.1, 1.4);
      bar(x * F.x, Y + s * 0.7, z * F.z, 0.1, 1.4, 0.1);
    }
    bar(F.x - 0.6, H - 1, -F.z, 0.35, 0.35, 0.1, this.rec);
    root.add(this.frame);
    // THE SHUTTER
    const E = spec.shutter.eye;
    this.eye.position.set(E.x, E.y, E.z);
    const brass = new THREE.MeshStandardMaterial({ color: '#c8a050', metalness: 0.85, roughness: 0.28 }), dark = new THREE.MeshStandardMaterial({ color: '#12141e', metalness: 0.7, roughness: 0.35 });
    for (const [r, t, z, m] of [[7, 0.7, 0, brass], [6.1, 0.35, 0.5, dark], [5.4, 0.25, 0.9, brass]] as [number, number, number, THREE.Material][]) { const q = new THREE.Mesh(new THREE.TorusGeometry(r, t, 12, 72), m); q.position.z = z; this.eye.add(q); }
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.6, 9, 48, 1, true), dark);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = -4.6;
    this.eye.add(barrel);
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, k = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, 2.4), brass); k.position.set(Math.cos(a) * 7.5, Math.sin(a) * 7.5, -2); k.rotation.z = a - Math.PI / 2; this.eye.add(k); }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(3.4, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), this.glass);
    ball.rotation.x = Math.PI / 2;
    ball.position.z = -1.2;
    this.eye.add(ball);
    const bladeGeo = new THREE.Shape([new THREE.Vector2(0, -2.6), new THREE.Vector2(5.6, -2.2), new THREE.Vector2(5.8, 3), new THREE.Vector2(0, 2.4)]);
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group(), q = new THREE.Mesh(new THREE.ShapeGeometry(bladeGeo), new THREE.MeshStandardMaterial({ color: i % 2 ? '#22263a' : '#2c3148', metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide }));
      q.position.set(0, 0, 0.5 + i * 0.02);
      g.rotation.z = (i / 9) * Math.PI * 2;
      g.add(q);
      this.blades.push(g);
      this.eye.add(g);
    }
    // Its light: a cone of it, down the hall
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(3, 15, 58, 40, 1, true), this.glare);
    cone.position.set(0, -6.2, 28);
    cone.rotation.x = -Math.PI / 2 + 0.2;
    this.eye.add(cone, this.eyeLight);
    root.add(this.eye);
    // Dust, everywhere out here, going nowhere
    const n = 1600, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 110; pos[i * 3 + 1] = Math.random() * 80 - 25; pos[i * 3 + 2] = -Math.random() * 430 + 10; }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#b8c8ff', size: 0.09, transparent: true, opacity: 0.7, depthWrite: false }));
    root.add(dust);
  }

  sync(sim: Sim, camera: THREE.Vector3, dt: number): void {
    const c = sim.cosmos as CosmosState, time = sim.time;
    this.heavens.sync(camera, time, dt);
    this.panels.sync(c.panels, time);
    for (const m of this.movers) {
      const q = sim.movers[m.i], by = q.spec.by;
      m.root.position.set(by.x * q.at, by.y * q.at, by.z * q.at);
      if (m.bell) m.bell.rotation.z = Math.sin(time * 1.4) * 0.25;
    }
    // The set: what was on a wall goes with it; its lights go as the last of it does
    for (const q of this.set) q.o.visible = !sim.culled.has(q.group);
    const lit = this.set.filter((q) => q.o.visible).length / this.set.length;
    this.lamps.forEach((l, i) => { l.intensity += ((i ? 22 : 12) * lit - l.intensity) * Math.min(1, dt * 3); l.visible = l.intensity > 0.5; });
    // The road
    for (const [g, r] of this.road) {
      const on = c.road.has(g);
      r.k = Math.max(0, Math.min(1, r.k + (on ? dt * 6 : -dt * 4)));
      r.solid.visible = r.k > 0.02;
      r.solid.scale.set(0.4 + r.k * 0.6, 1, 0.4 + r.k * 0.6);
      r.line.visible = c.frame.state !== 'there' && r.k < 0.98;
    }
    const at = frameAt(c), going = c.frame.state === 'going';
    this.frame.visible = c.frame.state !== 'there';
    this.frame.position.set(at.x, at.y, at.z);
    this.frameMat.color.set(going ? '#ffffff' : '#8a94b8');
    this.rec.opacity = going && Math.floor(time * 2) % 2 === 0 ? 1 : 0.15;
    // The shutter's eye
    const s = shutterNow(c), open = s.state === 'open' ? 1 : s.state === 'warn' ? s.k * 0.35 : s.state === 'out' ? 0.15 : 0.04;
    this.blades.forEach((b, i) => { b.children[0].position.x = 0.15 + open * 5; b.rotation.z = (i / 9) * Math.PI * 2 + open * 0.7; });
    this.glass.color.set(s.state === 'out' ? '#1a1a22' : s.state === 'open' ? '#fff8e0' : '#ff4a2a').multiplyScalar(s.state === 'warn' ? 0.5 + 0.9 * Math.abs(Math.sin(time * (6 + s.k * 24))) : s.state === 'shut' ? 0.5 : 1);
    this.glare.opacity = s.state === 'open' ? 0.16 * (1 - s.k * 0.4) : s.state === 'warn' ? s.k * 0.05 : 0;
    this.eyeLight.intensity = s.state === 'open' ? 160 : s.state === 'warn' ? 40 * s.k : 0;
    // Put out, it tips over and goes
    this.eyeGone = s.state === 'out' ? this.eyeGone + dt : 0;
    const E = c.spec.shutter.eye, k = Math.max(0, this.eyeGone - 0.6);
    this.eye.visible = this.eyeGone < 6;
    this.eye.rotation.set(-0.12 - k * 0.35, 0, k * 0.2);
    this.eye.position.set(E.x, E.y - k * k * 5, E.z - k * 3);
  }
}
