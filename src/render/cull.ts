// CULL, drawn: the camera itself, come to look for you. A dark, glossy housing traced in white light, a lens
// barrel at its front with knurled rings, a glass eye and an iris of eight blades round a pupil that glows,
// red as it winds up. Out of the lens reaches its view: a frustum of thin light lines with a near plane that
// keeps sweeping out along it to the far one. Viewfinder brackets hang round it, a red REC lamp blinks on
// top, bits of the world it's culled orbit it as little cubes, and under it hangs a shroud of black slats
// that sway: it hovers, it doesn't stand.
// Glimpsed at the edge of your view it's faint and jittery; doing something, it's solid; netted (Pip's net:
// a cage of light, rings pulled tight round it, tethers to the floor) it fills in grey (real, seen) and
// struggles; beaten, it fills in warm, all of it, and settles.
// Also: its shine on the polished floor (always there, even when it isn't), Pip's lock closing in on it
// round its feet, and Pip itself, over your shoulder, watching your back.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { CULL, cullCommitted, cullShown } from '../game/cull';
import { ECHO, type EchoKind, FULL, type FullState, frameCorners } from '../game/cullFull';
import { FIELD_MIDDLE } from '../game/cullArena';
import { VoltMesh } from './boss';
import { EdgeMesh } from './edge';
import { VertexMesh } from './vertex';
import { type PipRig, animatePip, pip } from './characters';

const WARM = new THREE.Color('#ffd8a0');
const BLACK = new THREE.Color('#0a0a12');
const GREY = new THREE.Color('#8a8a96');
const WHITE = new THREE.Color('#f4f4ff');
const RED = new THREE.Color('#ff2a3a');
const TEAL = new THREE.Color('#9af0e0');
/** The head's middle, over its feet. */
const CY = CULL.centreY + 0.1;
const SLATS = 16;
const BITS = 10;
const BLADES = 8;

const damp = (a: number, b: number, rate: number, dt: number) => b + (a - b) * Math.exp(-rate * dt);

/** A thin rod from a to b. */
function strut(a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material): THREE.Mesh {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), 6, 1, true);
  const mesh = new THREE.Mesh(g, m);
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return mesh;
}

/** A rectangle of rods, w by h, in the XY plane. */
function frame(w: number, h: number, r: number, m: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const c = [new THREE.Vector3(-w / 2, -h / 2, 0), new THREE.Vector3(w / 2, -h / 2, 0), new THREE.Vector3(w / 2, h / 2, 0), new THREE.Vector3(-w / 2, h / 2, 0)];
  for (let i = 0; i < 4; i++) g.add(strut(c[i], c[(i + 1) % 4], r, m));
  return g;
}

/** A box with rounded edges, centred. */
function roundedBox(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const x = -w / 2 + r, y = -h / 2 + r, iw = w - 2 * r, ih = h - 2 * r;
  s.moveTo(x, y - r);
  s.lineTo(x + iw, y - r);
  s.quadraticCurveTo(x + iw + r, y - r, x + iw + r, y);
  s.lineTo(x + iw + r, y + ih);
  s.quadraticCurveTo(x + iw + r, y + ih + r, x + iw, y + ih + r);
  s.lineTo(x, y + ih + r);
  s.quadraticCurveTo(x - r, y + ih + r, x - r, y + ih);
  s.lineTo(x - r, y);
  s.quadraticCurveTo(x - r, y - r, x, y - r);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: 0, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  return g;
}

export class CullMesh {
  private readonly root = new THREE.Group();
  /** Hovers, jitters, struggles: everything of it but its shine. */
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  /** Fading materials, and the opacity each has when it's all there. */
  private readonly fades: { m: THREE.Material; base: number }[] = [];
  private readonly hull: THREE.MeshStandardMaterial;
  private readonly edge: THREE.MeshBasicMaterial;
  private readonly view: THREE.MeshBasicMaterial;
  private readonly viewFill: THREE.MeshBasicMaterial;
  private readonly lensMat: THREE.MeshBasicMaterial;
  private readonly recMat: THREE.MeshBasicMaterial;
  private readonly netMat: THREE.MeshBasicMaterial;
  private readonly netLines: THREE.LineBasicMaterial;
  private readonly lens: THREE.Mesh;
  private readonly blades: THREE.Group[] = [];
  private readonly slats: THREE.Group[] = [];
  private readonly bits: THREE.Group[] = [];
  private readonly brackets = new THREE.Group();
  private readonly sweep: THREE.Group;
  private readonly frustum = new THREE.Group();
  private readonly net = new THREE.Group();
  private readonly netRings: THREE.Mesh[] = [];
  private readonly light = new THREE.PointLight('#ffffff', 0, 12);
  private readonly shine: THREE.Group;
  /** Its reflection in the polished floor: dark, where the floor's light. */
  private readonly shineMat = new THREE.MeshBasicMaterial({ color: '#0c0c14', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  /** Pip's lock, closing in round its feet. */
  private readonly lockRing = new THREE.Group();
  private readonly lockMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  /** Its final form, in the world: its four edges (rails), its frame on the floor, its capture filling it;
   *  and, as it rises, its lieutenants' cores flying in. */
  private readonly fullRoot = new THREE.Group();
  private readonly edgeBeams: THREE.Mesh[] = [];
  private readonly edgeGlows: THREE.Mesh[] = [];
  private readonly edgeMat = new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly edgeGlowMat = new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly frameBars: THREE.Mesh[] = [];
  private readonly frameMat = new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly frameFill: THREE.Mesh;
  private readonly fillMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly cores: THREE.Mesh[] = [];
  private readonly coreFrom: THREE.Vector3[] = [];
  private readonly bigLight = new THREE.PointLight('#ffffff', 0, 60);
  /** Its lieutenants' echoes: their ghosts (their own models, in glitching light), and what each does. */
  private readonly ghosts = new Map<EchoKind, { root: THREE.Group; mat: THREE.MeshBasicMaterial; line: THREE.LineBasicMaterial; bright: number }>();
  private readonly marks: THREE.Mesh[] = [];
  private readonly markMat = new THREE.MeshBasicMaterial({ color: '#ffe23a', transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly bolts: THREE.Mesh[] = [];
  private readonly boltMat = new THREE.MeshBasicMaterial({ color: '#fff8c0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly blade: THREE.Mesh;
  private readonly bladeMat = new THREE.MeshBasicMaterial({ color: '#ff5ae0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly slamMark: THREE.Mesh;
  private readonly wave: THREE.Mesh;
  private readonly waveMat = new THREE.MeshBasicMaterial({ color: '#7cff6a', transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
  // Animation
  private last = -1;
  private aperture = 1;
  private lean = 0;
  private aim = 0;
  private recoil = 0;
  private fired = 0;
  private tight = 0;

  constructor(scene: THREE.Object3D) {
    const fade = <T extends THREE.Material>(m: T): T => {
      m.transparent = true;
      this.fades.push({ m, base: m.opacity });
      return m;
    };
    this.hull = fade(new THREE.MeshStandardMaterial({ color: BLACK, emissive: '#000000', metalness: 0.65, roughness: 0.22 }));
    const glass = fade(new THREE.MeshStandardMaterial({ color: '#04040a', metalness: 0.9, roughness: 0.05, emissive: '#10101c' }));
    const steel = fade(new THREE.MeshStandardMaterial({ color: '#2a2a36', metalness: 0.85, roughness: 0.3 }));
    this.edge = fade(new THREE.MeshBasicMaterial({ color: WHITE }));
    this.view = fade(new THREE.MeshBasicMaterial({ color: WHITE, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.viewFill = fade(new THREE.MeshBasicMaterial({ color: WHITE, opacity: 0.035, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.lensMat = fade(new THREE.MeshBasicMaterial({ color: WHITE }));
    this.recMat = fade(new THREE.MeshBasicMaterial({ color: RED }));
    this.netMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.netLines = new THREE.LineBasicMaterial({ color: TEAL, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });

    // The housing: dark and glossy, traced along every edge in light
    const W = 1.3, H = 0.95, D = 1.0, ZH = 0.3;
    this.head.position.y = CY;
    this.head.scale.setScalar(1.2);
    const housing = new THREE.Mesh(roundedBox(W, H, D, 0.1), this.hull);
    housing.position.z = ZH;
    this.head.add(housing);
    const hx = W / 2 + 0.005, hy = H / 2 + 0.005, hz = D / 2 + 0.005;
    const corners = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new THREE.Vector3(x * hx, y * hy, ZH + z * hz))));
    for (const a of corners)
      for (const b of corners) {
        const diff = [a.x !== b.x, a.y !== b.y, a.z !== b.z].filter(Boolean).length;
        if (diff === 1 && (a.x < b.x || a.y < b.y || a.z < b.z)) this.head.add(strut(a, b, 0.016, this.edge));
      }
    // Its sides: two swept panels, a lit stripe on each
    for (const s of [-1, 1]) {
      const p = new THREE.Group();
      p.position.set(s * (W / 2 + 0.1), 0, ZH + 0.1);
      p.rotation.set(0, s * 0.3, s * -0.12);
      p.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.78, 0.9), this.hull));
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.05, 0.8), this.edge);
      stripe.position.y = 0.22;
      p.add(stripe);
      const stripe2 = stripe.clone();
      stripe2.position.y = -0.22;
      p.add(stripe2);
      this.head.add(p);
    }
    // A vented back plate, faintly lit
    for (let i = 0; i < 5; i++) {
      const v = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, 0.03), this.view);
      v.position.set(0, -0.28 + i * 0.14, ZH + D / 2 + 0.02);
      this.head.add(v);
    }
    // On top: a carrying arc, and the REC lamp
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.03, 8, 24, Math.PI), steel);
    arc.position.set(0, H / 2, ZH);
    arc.rotation.y = Math.PI / 2;
    this.head.add(arc);
    const rec = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), this.recMat);
    rec.position.set(0.42, H / 2 + 0.04, ZH - 0.3);
    this.head.add(rec);

    // The lens: a barrel, knurled rings, a glass eye, an iris round a pupil
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.46, 0.42, 32, 1), steel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = -0.38;
    this.head.add(barrel);
    for (const [r, z] of [[0.52, -0.22], [0.5, -0.56], [0.44, -0.66]] as const) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 40), z === -0.56 ? this.edge : this.hull);
      ring.position.z = z;
      this.head.add(ring);
    }
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const k = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.14), steel);
      k.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, -0.4);
      k.rotation.z = a;
      this.head.add(k);
    }
    const eye = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), glass);
    eye.position.z = -0.6;
    eye.rotation.y = Math.PI;
    this.head.add(eye);
    for (let i = 0; i < BLADES; i++) {
      const pivot = new THREE.Group();
      pivot.position.z = -0.62;
      pivot.rotation.z = (i / BLADES) * Math.PI * 2;
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.012), steel);
      blade.rotation.z = 0.5;
      pivot.add(blade);
      this.blades.push(pivot);
      this.head.add(pivot);
    }
    this.lens = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 10), this.lensMat);
    this.lens.position.z = -0.6;
    this.head.add(this.lens);

    // Its view: a frustum of light lines out of the lens, toward you, a near plane sweeping out along it
    const FAR = -2.2, near = new THREE.Vector2(0.34, 0.24), far = new THREE.Vector2(1.05, 0.72);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      this.frustum.add(strut(new THREE.Vector3(x * near.x, y * near.y, -0.64), new THREE.Vector3(x * far.x, y * far.y, FAR), 0.012, this.view));
    }
    const farFrame = frame(far.x * 2, far.y * 2, 0.014, this.view);
    farFrame.position.z = FAR;
    this.frustum.add(farFrame);
    const sides = new THREE.CylinderGeometry(Math.hypot(near.x, near.y), Math.hypot(far.x, far.y), -0.64 - FAR, 4, 1, true);
    sides.rotateY(Math.PI / 4);
    sides.rotateX(Math.PI / 2);
    sides.scale(1, far.y / far.x, 1);
    sides.translate(0, 0, (FAR - 0.64) / 2);
    this.frustum.add(new THREE.Mesh(sides, this.viewFill));
    this.sweep = frame(1, 1, 0.012, this.view);
    this.frustum.add(this.sweep);
    this.head.add(this.frustum);

    // Viewfinder brackets round it
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const c = new THREE.Vector3(x * 1.25, y * 1.05, 0);
      this.brackets.add(strut(c, c.clone().add(new THREE.Vector3(-x * 0.38, 0, 0)), 0.02, this.edge));
      this.brackets.add(strut(c, c.clone().add(new THREE.Vector3(0, -y * 0.38, 0)), 0.02, this.edge));
    }
    this.brackets.position.set(0, CY, 0.1);

    // The shroud: black slats hanging round its back and sides, swaying
    for (let i = 0; i < SLATS; i++) {
      const a = -Math.PI * 0.85 + (i / (SLATS - 1)) * Math.PI * 1.7; // round the back (+Z), open at the front
      const len = 1.15 + 0.35 * Math.sin(i * 2.3) ** 2;
      const pivot = new THREE.Group();
      pivot.position.set(Math.sin(a) * 0.62, CY - 0.4, ZH + Math.cos(a) * 0.56);
      pivot.rotation.order = 'YXZ';
      pivot.rotation.y = a;
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.24, len, 0.025), this.hull);
      slat.position.y = -len / 2;
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.03), this.edge);
      tip.position.y = -len;
      pivot.add(slat, tip);
      this.slats.push(pivot);
      this.body.add(pivot);
    }
    // A collar where the shroud hangs from
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 32), steel);
    collar.rotation.x = Math.PI / 2;
    collar.scale.set(1, 0.9, 1);
    collar.position.set(0, CY - 0.4, ZH);
    this.body.add(collar);

    // Bits of the world it's culled, orbiting it
    const bitGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const bitEdges = new THREE.EdgesGeometry(bitGeo);
    const bitLines = fade(new THREE.LineBasicMaterial({ color: WHITE }));
    for (let i = 0; i < BITS; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(bitGeo, this.hull), new THREE.LineSegments(bitEdges, bitLines));
      g.scale.setScalar(0.6 + (i % 3) * 0.3);
      this.bits.push(g);
      this.body.add(g);
    }

    // Pip's net: a cage of light, rings pulled tight round it, tethers to the floor
    const cage = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.5, 1)), this.netLines);
    cage.position.y = CY - 0.15;
    this.net.add(cage);
    for (const [rx, ry] of [[Math.PI / 2, 0], [0.5, 0.9], [-0.5, -0.9]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.03, 6, 48), this.netMat);
      ring.position.y = CY - 0.15;
      ring.rotation.set(rx, ry, 0);
      this.netRings.push(ring);
      this.net.add(ring);
    }
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i / 4) * Math.PI * 2;
      this.net.add(strut(new THREE.Vector3(Math.sin(a) * 1.0, CY - 0.9, Math.cos(a) * 1.0), new THREE.Vector3(Math.sin(a) * 2.0, 0.02, Math.cos(a) * 2.0), 0.02, this.netMat));
      const peg = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.16, 12), this.netMat);
      peg.rotation.x = -Math.PI / 2;
      peg.position.set(Math.sin(a) * 2.0, 0.03, Math.cos(a) * 2.0);
      this.net.add(peg);
    }
    this.net.visible = false;

    this.body.add(this.head, this.brackets);
    this.light.position.set(0, CY, -0.8);
    this.root.add(this.body, this.net, this.light);
    this.root.visible = false;
    scene.add(this.root);

    // Its final form's parts, in the world
    const unitBeam = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
    for (let i = 0; i < 4; i++) {
      const beam = new THREE.Mesh(unitBeam, this.edgeMat);
      const glow = new THREE.Mesh(unitBeam, this.edgeGlowMat);
      this.edgeBeams.push(beam);
      this.edgeGlows.push(glow);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.06, 0.14), this.frameMat);
      this.frameBars.push(bar);
      this.fullRoot.add(beam, glow, bar);
    }
    this.frameFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.fillMat);
    this.fullRoot.add(this.frameFill);
    // The lieutenants' cores, one each, in their colours
    const COLOURS = ['#ffe23a', '#3ad8ff', '#ff9a1f', '#ff5ae0', '#b8f0c8', '#7cff6a', '#ff3b30', '#9a8cff'];
    COLOURS.forEach((c, i) => {
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), new THREE.MeshBasicMaterial({ color: c }));
      core.visible = false;
      this.cores.push(core);
      const a = (i / COLOURS.length) * Math.PI * 2;
      this.coreFrom.push(new THREE.Vector3(Math.sin(a) * 60, 10 + (i % 3) * 8, Math.cos(a) * 60));
      this.fullRoot.add(core);
    });
    this.fullRoot.add(this.bigLight);
    // The echoes' ghosts: each lieutenant's own model, its body only, in its colour's glitching light
    const ghost = (kind: EchoKind, colour: string, scale: number, make: (g: THREE.Group) => unknown, bright = 0.8) => {
      const holder = new THREE.Group();
      const root = (make(holder) as { root: THREE.Group }).root;
      // (what else it put in the scene goes: its marks, its lines, its lights; it never was in the scene)
      for (const c of [...holder.children]) if (c !== root) holder.remove(c);
      const lights: THREE.Object3D[] = [];
      root.traverse((o) => {
        if ((o as THREE.Light).isLight) lights.push(o);
      });
      for (const l of lights) l.parent?.remove(l);
      const mat = new THREE.MeshBasicMaterial({ color: colour, wireframe: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
      const line = new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false });
      root.traverse((o) => {
        if ((o as THREE.Line).isLine) (o as THREE.Line).material = line;
        else if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = mat;
        else if ((o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite) o.visible = false;
        o.castShadow = false;
      });
      root.visible = true;
      root.position.set(0, 0, 0);
      root.scale.setScalar(scale);
      const g = new THREE.Group();
      g.add(root);
      g.visible = false;
      this.fullRoot.add(g);
      this.ghosts.set(kind, { root: g, mat, line, bright });
    };
    ghost('volt', '#ffe23a', 2.2, (g) => new VoltMesh(g));
    ghost('edge', '#ff5ae0', 2.2, (g) => new EdgeMesh(g), 0.22); // (a dense model: dimmer, or it's a glare)
    ghost('vertex', '#7cff6a', 1.6, (g) => new VertexMesh(g), 0.4);
    // VOLT's marks and bolts
    const markGeo = new THREE.RingGeometry(ECHO.volt.radius - 0.2, ECHO.volt.radius, 32);
    const boltGeo = new THREE.BoxGeometry(0.25, 30, 0.25);
    boltGeo.translate(0, 15, 0);
    for (let i = 0; i < ECHO.volt.rounds * 3; i++) {
      const m = new THREE.Mesh(markGeo, this.markMat);
      m.rotation.x = -Math.PI / 2;
      const bolt = new THREE.Mesh(boltGeo, this.boltMat);
      m.visible = bolt.visible = false;
      this.marks.push(m);
      this.bolts.push(bolt);
      this.fullRoot.add(m, bolt);
    }
    // EDGE's blade: out from the middle, low over the ring
    // (a blade of light, from under the floor to as high as it cuts, out to its reach)
    const bladeGeo = new THREE.BoxGeometry(0.3, ECHO.edge.height + 0.3, ECHO.edge.reach);
    bladeGeo.translate(0, (ECHO.edge.height + 0.3) / 2 - 0.3, ECHO.edge.reach / 2);
    this.blade = new THREE.Mesh(bladeGeo, this.bladeMat);
    this.blade.visible = false;
    // VERTEX's slam (where it'll land) and its shockwave
    this.slamMark = new THREE.Mesh(new THREE.RingGeometry(ECHO.vertex.slam - 0.25, ECHO.vertex.slam, 40), this.waveMat);
    this.slamMark.rotation.x = -Math.PI / 2;
    // (a band of light round the slam, knee high, widening: jump it)
    const waveGeo = new THREE.CylinderGeometry(1, 1, ECHO.vertex.height * 0.8, 64, 1, true);
    waveGeo.translate(0, (ECHO.vertex.height * 0.8) / 2, 0);
    this.wave = new THREE.Mesh(waveGeo, this.waveMat);
    this.slamMark.visible = this.wave.visible = false;
    this.fullRoot.add(this.blade, this.slamMark, this.wave);
    this.fullRoot.visible = false;
    scene.add(this.fullRoot);

    // Its shine on the floor: a square outline and a dim fill, turning slowly
    this.shine = new THREE.Group();
    const square = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.5, 4, 1), this.shineMat);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(1.2, 4), this.shineMat);
    fill.scale.setScalar(0.98);
    this.shine.add(square, fill);
    this.shine.rotation.x = -Math.PI / 2;
    this.shine.visible = false;
    scene.add(this.shine);

    // Pip's lock: a ring and four ticks, closing in as it fills
    this.lockRing.add(new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 48), this.lockMat));
    for (let i = 0; i < 4; i++) {
      const t = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.3), this.lockMat);
      const a = (i / 4) * Math.PI * 2;
      t.position.set(Math.cos(a) * 1.12, Math.sin(a) * 1.12, 0);
      t.rotation.z = a + Math.PI / 2;
      this.lockRing.add(t);
    }
    this.lockRing.rotation.x = -Math.PI / 2;
    this.lockRing.visible = false;
    scene.add(this.lockRing);
  }

  /** `you`: the player's feet (it tips its lens down at you, from up high). */
  /**
   * CULL out of his own fight (the end of the sortie): hung at `at`, facing `to`, `size` times as big, `shown`
   * (0..1) there, `charge` (0..1) winding up red. Hidden with `shown` 0.
   */
  stage(at: Vec3, to: Vec3, size: number, shown: number, charge: number, time: number): void {
    this.shine.visible = this.lockRing.visible = false;
    this.net.visible = false;
    this.root.visible = shown > 0.01;
    if (!this.root.visible) {
      this.light.intensity = 0;
      return;
    }
    this.root.position.set(at.x, at.y - CY * size, at.z);
    this.root.scale.setScalar(size);
    this.root.rotation.y = Math.atan2(-(to.x - at.x), -(to.z - at.z));
    for (const f of this.fades) f.m.opacity = f.base * shown;
    this.body.position.set((Math.random() - 0.5) * 0.06 * (1 - shown), Math.sin(time * 2) * 0.1, 0);
    this.body.rotation.set(Math.max(-0.5, Math.min(0.5, Math.atan2(to.y - at.y, Math.hypot(to.x - at.x, to.z - at.z)))) * 0.8, 0, 0);
    this.hull.color.copy(BLACK);
    this.hull.emissive.set('#000000');
    this.edge.color.copy(WHITE);
    this.aperture = damp(this.aperture, 1 - charge * 0.75, 10, 1 / 60);
    for (const p of this.blades) p.children[0].position.set(0.12 + this.aperture * 0.2, 0.1 + this.aperture * 0.06, 0);
    this.lensMat.color.copy(WHITE).lerp(RED, charge);
    this.lens.scale.setScalar(1 + charge * 0.9 * (1 + Math.sin(time * 40) * 0.2));
    this.light.color.copy(this.lensMat.color);
    this.light.intensity = (2 + charge * 10) * shown;
    this.recMat.opacity = (Math.floor(time * 2) % 2 ? 1 : 0.15) * shown;
    this.frustum.visible = true;
    const sw = (time * (charge > 0 ? 1.6 : 0.6)) % 1;
    this.sweep.position.z = -0.64 + sw * (-2.2 + 0.64);
    this.sweep.scale.set(0.68 + sw * 1.42, 0.48 + sw * 0.96, 1);
    this.view.color.copy(WHITE).lerp(RED, charge);
    for (const [i, p] of this.slats.entries()) {
      p.rotation.x = -0.22 + Math.sin(time * 1.7 + i * 0.9) * 0.12;
      p.rotation.z = Math.sin(time * 1.3 + i * 1.7) * 0.07;
    }
    this.brackets.scale.setScalar(1 + Math.sin(time * 2.2) * 0.04 + charge * 0.1);
    for (const [i, g] of this.bits.entries()) {
      const a = time * 0.7 + (i / BITS) * Math.PI * 2;
      g.position.set(Math.cos(a) * 1.6, CY + Math.sin(a * 2 + i) * 0.5, Math.sin(a) * 1.3);
      g.rotation.set(time * 0.9 + i, time * 0.7 + i * 2, 0);
    }
  }

  /** Its final form's parts in the world; its lieutenants' cores coming in as it rises. */
  private syncFull(b: Boss, time: number): void {
    const c = b.cull!;
    const rising = b.mode === 'transform';
    const f = c.full;
    this.fullRoot.visible = rising || (!!f && b.mode !== 'dying');
    if (!this.fullRoot.visible) {
      this.bigLight.intensity = 0;
      return;
    }
    const lens = new THREE.Vector3(b.pos.x, b.pos.y + CULL.centreY, b.pos.z);
    // The cores, flying in from all round, into its lens
    const R = FULL.rise;
    for (const [i, core] of this.cores.entries()) {
      const k = rising ? (b.t - R.cores - i * 0.25) / (R.coresIn - R.cores - 1.75) : 2;
      core.visible = k > 0 && k < 1;
      if (!core.visible) continue;
      const from = this.coreFrom[i].clone().add(new THREE.Vector3(lens.x, lens.y - 10, lens.z));
      core.position.lerpVectors(from, lens, k * k);
      core.position.y += Math.sin(k * Math.PI) * 6;
      core.rotation.set(time * 3 + i, time * 2, 0);
      core.scale.setScalar(1 + (1 - k) * 0.6);
    }
    // Its light: flickering as it rises, flaring as it opens; on it, redder as it captures
    this.bigLight.position.copy(lens);
    this.bigLight.intensity = rising ? (b.t > R.unfold ? 30 * Math.min(1, (b.t - R.unfold) / 2) : 6 + 6 * Math.random()) : 18 + b.charge * 40;
    this.bigLight.color.copy(WHITE).lerp(RED, b.charge);
    const railing = !!f && f.stage === 'rails';
    for (const m of [...this.edgeBeams, ...this.edgeGlows, ...this.frameBars, this.frameFill]) m.visible = railing;
    this.syncEcho(f, time);
    if (f?.stage === 'stare') {
      // Being seen: it burns brighter the more of it you've seen
      this.bigLight.intensity = 14 + f.stare * 60;
      this.bigLight.color.copy(WHITE).lerp(WARM, f.stare);
    }
    if (!f || !railing) return;
    // Its edges: bright rails, frame to lens; out (flickering) while it's dazed
    const lit = f.dazed <= 0;
    const flick = lit ? 1 : Math.random() < 0.15 ? 0.5 : 0.05;
    this.edgeMat.opacity = 0.95 * flick;
    this.edgeGlowMat.opacity = (0.16 + 0.06 * Math.sin(time * 5)) * flick;
    this.edgeMat.color.copy(WHITE).lerp(RED, f.capture * 0.7);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 4; i++) {
      const [a, z] = f.edges[i].points;
      const from = new THREE.Vector3(a.x, a.y, a.z);
      const d = new THREE.Vector3(z.x - a.x, z.y - a.y, z.z - a.z);
      const len = d.length();
      for (const [m, r] of [[this.edgeBeams[i], 0.07], [this.edgeGlows[i], 0.32]] as const) {
        m.position.copy(from).addScaledVector(d, 0.5);
        m.quaternion.setFromUnitVectors(up, d.clone().normalize());
        m.scale.set(r, len, r);
      }
    }
    // Its frame on the floor: a viewfinder's four sides, filling red as it captures you
    const k = frameCorners(f);
    for (let i = 0; i < 4; i++) {
      const a = k[i], z = k[(i + 1) % 4];
      const bar = this.frameBars[i];
      bar.position.set((a.x + z.x) / 2, f.aim.y + 0.06, (a.z + z.z) / 2);
      bar.rotation.set(0, Math.atan2(-(z.z - a.z), z.x - a.x), 0);
      bar.scale.set(Math.hypot(z.x - a.x, z.z - a.z), 1, 1);
    }
    const pulse = f.capture > 0 ? 0.6 + 0.4 * Math.sin(time * (8 + f.capture * 20)) : 0.8;
    this.frameMat.opacity = (f.away > 0 || !lit ? 0.25 : 0.9) * pulse;
    this.frameMat.color.copy(WHITE).lerp(RED, Math.min(1, f.capture * 1.5));
    this.frameFill.position.set(f.aim.x, f.aim.y + 0.04, f.aim.z);
    this.frameFill.rotation.set(-Math.PI / 2, 0, f.yaw);
    this.frameFill.scale.set(FULL.frame * 2, FULL.frame * 2, 1);
    this.fillMat.opacity = 0.05 + f.capture * 0.35;
  }

  /** Its echo: the lieutenant's ghost over the ring, glitching; and what it does. */
  private syncEcho(f: FullState | null, time: number): void {
    const e = f?.echo ?? null;
    for (const [k, g] of this.ghosts) g.root.visible = !!e && e.kind === k;
    for (const m of [...this.marks, ...this.bolts]) m.visible = false;
    this.blade.visible = this.slamMark.visible = this.wave.visible = false;
    if (!f || !e) return;
    const g = this.ghosts.get(e.kind)!;
    const len = ECHO.len[e.kind];
    // In, glitching; out again at the end
    const k = Math.min(1, e.t / 0.4, (len - e.t) / 0.4);
    g.root.position.set(e.ghost.x + (Math.random() - 0.5) * 0.3 * (1 - k), e.ghost.y + Math.sin(time * 2) * 0.3, e.ghost.z);
    g.root.rotation.y = Math.atan2(FIELD_MIDDLE.x - e.ghost.x, FIELD_MIDDLE.z - e.ghost.z) + Math.sin(time * 1.3) * 0.2;
    const flick = Math.random() < 0.1 ? 0.3 : 1;
    g.mat.opacity = g.line.opacity = g.bright * k * flick;
    g.root.scale.setScalar(0.4 + 0.6 * k);
    const floor = f.floor;
    if (e.kind === 'volt') {
      e.marks.forEach((m, i) => {
        const mark = this.marks[i], bolt = this.bolts[i];
        if (!mark) return;
        const since = e.t - m.t;
        mark.visible = !m.struck;
        mark.position.set(m.at.x, floor + 0.05, m.at.z);
        mark.scale.setScalar(1.6 - 0.6 * Math.min(1, since / ECHO.volt.warn));
        mark.rotation.z = time * 3;
        bolt.visible = m.struck && since - ECHO.volt.warn < 0.25;
        bolt.position.set(m.at.x + (Math.random() - 0.5) * 0.2, floor, m.at.z + (Math.random() - 0.5) * 0.2);
      });
      this.markMat.opacity = 0.5 + 0.4 * Math.abs(Math.sin(time * 14));
      this.boltMat.opacity = Math.random() < 0.5 ? 1 : 0.6;
    } else if (e.kind === 'edge') {
      this.blade.visible = true;
      this.blade.position.set(FIELD_MIDDLE.x, floor, FIELD_MIDDLE.z);
      this.blade.rotation.y = e.blade;
      const warn = e.t < ECHO.edge.warn;
      this.bladeMat.opacity = warn ? 0.2 + 0.2 * Math.abs(Math.sin(time * 12)) : 0.95;
      this.blade.scale.set(warn ? 0.4 : 1, warn ? 0.4 : 1, 1);
    } else if (e.slam) {
      if (e.wave < 0) {
        this.slamMark.visible = true;
        this.slamMark.position.set(e.slam.x, floor + 0.05, e.slam.z);
        this.slamMark.scale.setScalar(2 - Math.min(1, e.t / ECHO.vertex.warn));
        this.waveMat.opacity = 0.5 + 0.4 * Math.abs(Math.sin(time * 14));
      } else if (e.wave < ECHO.vertex.reach) {
        this.wave.visible = true;
        this.wave.position.set(e.slam.x, floor, e.slam.z);
        this.wave.scale.set(Math.max(0.1, e.wave), 1, Math.max(0.1, e.wave));
        this.waveMat.opacity = 0.9 * (1 - e.wave / ECHO.vertex.reach);
      }
    }
  }

  sync(b: Boss | null, time: number, you?: { x: number; y: number; z: number }): void {
    const dt = this.last < 0 ? 1 / 60 : Math.min(0.1, Math.max(0, time - this.last));
    this.last = time;
    const c = b?.cull;
    if (!b || !c || b.mode === 'dormant' || b.mode === 'dead') {
      this.root.visible = this.shine.visible = this.lockRing.visible = this.fullRoot.visible = false;
      this.bigLight.intensity = 0;
      return;
    }
    // Its shine, whenever it's anywhere at all
    this.shine.visible = b.fade > 0.02 || b.mode !== 'warpOut';
    // (on its floor: up over you, it's its shadow, right under it)
    this.shine.position.set(b.pos.x, Math.min(b.pos.y, c.floorY) + 0.03, b.pos.z);
    this.shine.rotation.z = time * 0.6;
    this.shineMat.opacity = 0.32 + 0.08 * Math.sin(time * 3) + b.charge * 0.25;
    // Pip's lock, round its feet
    this.lockRing.visible = c.lock > 0.02 && b.mode !== 'netted' && b.fade > 0.05;
    if (this.lockRing.visible) {
      this.lockRing.position.set(b.pos.x, b.pos.y + 0.05, b.pos.z);
      this.lockRing.scale.setScalar(3.2 - 1.8 * c.lock);
      this.lockRing.rotation.z = -time * (1 + c.lock * 4);
      this.lockMat.opacity = (0.25 + 0.55 * c.lock) * b.fade * (c.lock > 0.85 && Math.floor(time * 12) % 2 ? 0.4 : 1);
    }

    this.syncFull(b, time);
    const shown = cullShown(b) && b.fade > 0.01;
    this.root.visible = shown;
    if (!shown) {
      this.light.intensity = 0;
      return;
    }
    this.root.position.set(b.pos.x, b.pos.y, b.pos.z);
    this.root.rotation.y = b.yaw;
    // Rising, it unfolds: huge (its lens stays where it is)
    const R = FULL.rise;
    const grow = b.mode === 'transform' ? Math.min(1, Math.max(0, (b.t - R.unfold) / (R.open - R.unfold))) : c.full ? 1 : 0;
    const big = 1 + grow * grow * (3 - 2 * grow) * 2.6;
    this.root.scale.setScalar(big);
    this.root.position.y += CY - CY * big;
    const committed = cullCommitted(b);
    const dying = b.mode === 'dying';
    const netted = b.mode === 'netted';
    // Glimpsed: faint and jittery. Doing something (or beaten): there
    const glimpse = !committed && !dying && b.mode !== 'intro';
    const alpha = (glimpse ? 0.55 : 1) * b.fade;
    for (const f of this.fades) f.m.opacity = f.base * alpha;
    if (glimpse && Math.random() < 0.12) this.edge.opacity = this.view.opacity = 0.15 * alpha;

    // Pose: hovering; leaning in to strike; kicking back as it fires; struggling in the net; settling as it goes
    if (b.mode === 'volley' && c.fired > this.fired) this.recoil = 1;
    this.fired = c.fired;
    this.recoil = damp(this.recoil, 0, 9, dt);
    const strike = b.mode === 'strike';
    const leanTo = strike ? 0.25 - b.charge * 0.6 : b.mode === 'lunge' ? -0.35 : b.mode === 'volley' ? 0.1 * b.charge + this.recoil * 0.25 : dying ? 0.4 : 0;
    this.lean = damp(this.lean, leanTo, 8, dt);
    const hover = dying ? Math.max(-0.5, -b.t * 0.15) : Math.sin(time * 2) * 0.1 + 0.05;
    const shake = netted ? 0.06 + b.charge * 0.06 : 0;
    this.body.position.set(
      (glimpse ? (Math.random() - 0.5) * 0.12 : 0) + Math.sin(time * 37) * shake,
      hover + Math.sin(time * 29) * shake * 0.5,
      this.recoil * 0.25 + Math.cos(time * 31) * shake,
    );
    // Up over you, it tips its lens down at you
    const fv = c.full;
    if (fv && fv.stage === 'rails') this.root.rotation.y = Math.atan2(-(fv.aim.x - b.pos.x), -(fv.aim.z - b.pos.z));
    // The stare: it turns its lens away from you, glancing back (less and less able to, the more it's seen)
    else if (fv && you) this.root.rotation.y = Math.atan2(-(you.x - b.pos.x), -(you.z - b.pos.z)) + Math.PI * (0.55 + 0.25 * Math.sin(time * 1.7)) * (1 - fv.stare * 0.8);
    const aimTo = fv && !dying ? -Math.min(1.45, Math.atan2(b.pos.y + CULL.centreY - fv.aim.y, Math.hypot(fv.aim.x - b.pos.x, fv.aim.z - b.pos.z))) : you && !dying ? Math.max(-1.25, Math.min(0.3, Math.atan2(you.y + 1.4 - (b.pos.y + CULL.centreY), Math.hypot(you.x - b.pos.x, you.z - b.pos.z)))) : 0;
    this.aim = damp(this.aim, aimTo, 6, dt);
    this.body.rotation.x = this.lean + this.aim * 0.85;
    this.body.rotation.z = netted ? Math.sin(time * 9) * 0.12 : b.mode === 'dazed' ? Math.sin(time * 3) * 0.2 : 0;
    this.head.rotation.y = netted ? Math.sin(time * 6.3) * 0.35 : 0; // looking for a way out

    // The iris: shut down to a pinhole as it winds up; thrown wide netted, dazed or beaten
    const open = netted || b.mode === 'dazed' || dying ? 1.25 : 1 - b.charge * 0.75;
    this.aperture = damp(this.aperture, open, 10, dt);
    for (const p of this.blades) {
      const blade = p.children[0];
      blade.position.set(0.12 + this.aperture * 0.2, 0.1 + this.aperture * 0.06, 0);
    }
    // The lens: white, going red as it winds up; it pulses fast before a strike
    const lens = netted && b.charge === 0 ? (Math.floor(time * 10) % 2 ? WHITE : TEAL) : WHITE;
    this.lensMat.color.copy(lens).lerp(RED, b.charge);
    const pulse = strike ? 1 + Math.sin(time * 40) * 0.2 : 1;
    this.lens.scale.setScalar((1 + b.charge * 0.9) * pulse);
    this.light.color.copy(this.lensMat.color);
    this.light.intensity = (2 + b.charge * 10) * alpha;
    this.recMat.opacity = (Math.floor(time * 2) % 2 ? 1 : 0.15) * alpha;

    // Its view: the near plane sweeping out; red as it winds up; gone, netted (it can't see past the net)
    this.frustum.visible = !netted && !dying && b.mode !== 'dazed' && !c.full && b.mode !== 'transform';
    const s = (time * (b.charge > 0 ? 1.6 : 0.6)) % 1;
    this.sweep.position.z = -0.64 + s * (-2.2 + 0.64);
    this.sweep.scale.set(0.68 + s * 1.42, 0.48 + s * 0.96, 1);
    this.view.color.copy(WHITE).lerp(RED, b.charge);

    // Its faces: dark; grey (real, seen) when netted; flickering grey when caught; warm when beaten
    if (dying) {
      const k = Math.min(1, b.t / (CULL.dyingTime * 0.7));
      this.hull.color.copy(BLACK).lerp(WARM, k);
      this.hull.emissive.copy(WARM).multiplyScalar(0.35 * k);
      this.edge.color.copy(WHITE).lerp(WARM, k);
    } else if (netted) {
      this.hull.color.copy(GREY);
      this.hull.emissive.set(b.flash > 0 ? '#ffffff' : '#000000');
      this.edge.color.copy(TEAL);
    } else if (b.mode === 'transform' || (c.full && c.full.dazed > 0)) {
      // Glitching as it rises; flickering, struck
      const on = Math.random() < (b.mode === 'transform' ? 0.3 : 0.5);
      this.hull.color.copy(on ? GREY : BLACK);
      this.hull.emissive.set(b.flash > 0 ? '#ffffff' : on ? '#2a0008' : '#000000');
      this.edge.color.copy(on ? RED : WHITE);
    } else if (b.mode === 'dazed') {
      const on = Math.floor(time * 14) % 2 === 0;
      this.hull.color.copy(on ? GREY : BLACK);
      this.hull.emissive.set(b.flash > 0 ? '#ffffff' : '#000000');
      this.edge.color.copy(WHITE);
    } else {
      this.hull.color.copy(BLACK);
      this.hull.emissive.set(b.flash > 0 ? '#ffffff' : '#000000');
      this.edge.color.copy(WHITE);
    }

    // The shroud sways (flung out, netted; stilled, beaten)
    for (const [i, p] of this.slats.entries()) {
      const sway = dying ? 0.02 : glimpse ? 0.22 : 0.12;
      // (negative: the hem out from its middle)
      p.rotation.x = -0.22 - (netted ? 0.45 : 0) + Math.sin(time * (netted ? 13 : 1.7) + i * 0.9) * sway;
      p.rotation.z = Math.sin(time * 1.3 + i * 1.7) * sway * 0.6;
    }
    // Brackets: breathing; pulled in tight, netted; out wide and gone, beaten
    const br = netted ? 0.85 : dying ? 1 + Math.min(1, b.t / CULL.dyingTime) * 0.6 : 1 + Math.sin(time * 2.2) * 0.04 + b.charge * 0.1;
    this.brackets.scale.setScalar(br);
    // The orbiting bits: round and round; thrown about, netted; settling round its feet, beaten
    for (const [i, g] of this.bits.entries()) {
      const a = time * (netted ? 2.4 : 0.7) + (i / BITS) * Math.PI * 2;
      const r = 1.6 + Math.sin(time * 1.1 + i) * 0.15;
      const settle = dying ? Math.min(1, b.t / CULL.dyingTime) : 0;
      const y = CY + Math.sin(a * 2 + i) * 0.5;
      g.position.set(Math.cos(a) * r, y * (1 - settle) + (0.1 + (i % 3) * 0.15) * settle, Math.sin(a) * r * 0.8);
      g.rotation.set(time * 0.9 + i, time * 0.7 + i * 2, 0);
    }

    // Pip's net
    this.net.visible = netted;
    if (netted) {
      this.tight = b.t < 0.05 ? 0 : damp(this.tight, 1, 7, dt);
      const k = 1.6 - this.tight * 0.6 + Math.sin(time * 20) * 0.02;
      this.net.scale.set(k, 1 + (k - 1) * 0.5, k);
      this.net.rotation.y = time * 0.5;
      for (const [i, r] of this.netRings.entries()) r.rotation.z = time * (1 + i * 0.4);
      const flick = Math.random() < 0.08 ? 0.4 : 1;
      this.netMat.opacity = 0.85 * flick;
      this.netLines.opacity = 0.65 * flick;
    }
  }
}

/**
 * Pip, over your shoulder for the last mission, watching your back: it faces CULL whenever it can see
 * it, a beam on it that brightens as its lock fills; netted, the beam is a tether, taut and bright.
 */
export class PipBuddy {
  private readonly root = new THREE.Group();
  private readonly rig: PipRig;
  private readonly beam: THREE.Mesh;
  private readonly beamMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly pos = new THREE.Vector3();
  private readonly face = new THREE.Quaternion();
  private placed = false;
  private blip = 0;

  constructor(scene: THREE.Object3D) {
    this.rig = pip();
    this.rig.root.scale.setScalar(0.6);
    const geo = new THREE.CylinderGeometry(0.012, 0.05, 1, 8, 1, true);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -0.5);
    this.beam = new THREE.Mesh(geo, this.beamMat);
    this.beam.position.set(0, 0.03, -0.22);
    this.root.add(this.rig.root, this.beam);
    this.root.visible = false;
    scene.add(this.root);
  }

  /** It beeped: a blink of its eyes. */
  beep(): void {
    this.blip = 0.12;
  }

  /**
   * `on`: Pip's with you. `feet`, `yaw`: where you are and look. `target`: CULL, if Pip's on it (null: it
   * faces the other way from you, watching your back). `net`: its lock, whether it's netted, whether its
   * net is ready.
   */
  sync(on: boolean, feet: Vec3, yaw: number, target: Vec3 | null, time: number, dt: number, net = { lock: 0, netted: false, ready: true }): void {
    this.root.visible = on;
    if (!on) {
      this.placed = false;
      return;
    }
    // Over your left shoulder, a little behind, bobbing (and braced, holding the net)
    const bob = net.netted ? Math.sin(time * 18) * 0.03 : Math.sin(time * 2.4) * 0.08;
    const want = new THREE.Vector3(feet.x - Math.cos(yaw) * 0.7 + Math.sin(yaw) * 0.5, feet.y + 2.1 + bob, feet.z + Math.sin(yaw) * 0.7 + Math.cos(yaw) * 0.5);
    if (!this.placed) this.pos.copy(want);
    this.pos.lerp(want, Math.min(1, dt * 8));
    this.root.position.copy(this.pos);
    const look = target ? new THREE.Vector3(target.x, target.y, target.z) : new THREE.Vector3(this.pos.x + Math.sin(yaw) * 5, this.pos.y, this.pos.z + Math.cos(yaw) * 5);
    // Turn to face it, smoothly (its face is at -Z)
    const m = new THREE.Matrix4().lookAt(this.pos, look, new THREE.Vector3(0, 1, 0));
    const q = new THREE.Quaternion().setFromRotationMatrix(m);
    if (!this.placed) this.face.copy(q);
    this.face.slerp(q, Math.min(1, dt * 10));
    this.root.quaternion.copy(this.face);
    this.placed = true;
    // Its beam: faint, brighter as the lock fills; a taut tether, netted; none while its net's reloading
    this.beam.visible = !!target && (net.netted || net.ready);
    if (this.beam.visible) {
      const d = this.pos.distanceTo(look);
      const w = net.netted ? 2.2 + Math.sin(time * 30) * 0.4 : 0.6 + net.lock * 1.4;
      this.beam.scale.set(w, w, d);
      this.beamMat.color.copy(TEAL).lerp(WHITE, net.netted ? 0.5 : net.lock * 0.6);
      this.beamMat.opacity = net.netted ? 0.75 : 0.15 + net.lock * 0.45 + Math.sin(time * 12) * 0.08;
    }
    // Pip itself: blinks, fins flutter (fast, holding the net), eyes blip with each beep
    this.blip = Math.max(0, this.blip - dt);
    animatePip(this.rig, time, dt, { talking: this.blip > 0 || net.netted });
    for (const [i, f] of this.rig.fins.entries()) f.parent!.rotation.z = (i ? -1 : 1) * Math.sin(time * (net.netted ? 40 : 14)) * 0.25;
    this.rig.spark.scale.y = 0.8 + Math.random() * 0.4 + (net.netted ? 0.6 : 0);
  }
}
