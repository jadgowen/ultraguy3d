// Headshots for the dialogue cards: who's talking, at a glance. Each speaker's own model (Rivet, Pip,
// every one of CULL's lieutenants and CULL itself) rendered once, off screen, from a
// three-quarter view, lit warm from the front with a rim of their colour behind, and kept as an image.
// The mission table, the trophy wall and the Creator's notes get little drawn icons instead.
import * as THREE from 'three';
import type { Speaker } from '../story/script';
import { ClipMesh } from './clip';
import { DepthMesh } from './depth';
import { LittleCull } from './credits';
import { CullMesh } from './cull';
import { EdgeMesh } from './edge';
import { FaceMesh } from './face';
import { FogMesh } from './fog';
import { neighbour } from './neighbours';
import { NormalMesh } from './normal';
import { RayMesh } from './ray';
import { SkyboxMesh } from './flight/skybox';
import { ScaleMesh } from './scale';
import { PenroseMesh } from './penrose';
import { SplineMesh } from './spline';
import { pip, rivet } from './story';
import { VertexMesh } from './vertex';
import { disposeTree } from './world';

/** Each speaker's colour (the card's): the rim light, and the drawn icons. */
export const SPEAKER_COLOUR: Record<Exclude<Speaker, ''>, string> = {
  RIVET: '#ff6a5a', PIP: '#9af0e0', CULL: '#ffffff', VERTEX: '#c8f040', EDGE: '#ff5a6a',
  FACE: '#5fe0ff', RAY: '#ffcf3a', FOG: '#b8c8d8', NORMAL: '#8ab8ff', CLIP: '#40ffd0', DEPTH: '#9adfff', MESH: '#ff9a40', SKYBOX: '#8cc8ff', SCALE: '#ff8a3a', VANTAGE: '#f4b8d8', SPLINE: '#7af0ff',
  DOT: '#ff8a7a', CORAL: '#ff9a7a', WICK: '#f0d060', MILES: '#8aa8ff', REED: '#9ad08a', PLUM: '#c89aff', MAYOR: '#e8c060', PERCY: '#ff8aa8',
  NOTE: '#ffd23f', TABLE: '#7fe8ff', WALL: '#c9a060',
};

const SIZE = 128;
const RENDER = SIZE * 2; // drawn at twice the size, then scaled down (smooth edges)

interface Shot {
  /** The model, in its own new scene. */
  build: (scene: THREE.Scene) => THREE.Object3D;
  /** How much of it, from the top down (1: all of it; 0.45: head and shoulders). */
  top?: number;
  /** Turned this far from straight on (radians). */
  turn?: number;
}

/** The boss meshes keep their model in a private `root`, shown once the fight starts: here, it's shown now. */
export function bossRoot(m: object): THREE.Object3D {
  const root = (m as { root: THREE.Object3D }).root;
  root.visible = true;
  return root;
}

/** MESH: a head in wire, its one gold heart showing through. (There's no body to it: it's made of whatever it's being.) */
export function wireHead(): THREE.Object3D {
  const g = new THREE.Group(), head = new THREE.IcosahedronGeometry(0.8, 1).scale(0.85, 1.1, 0.9);
  g.add(new THREE.Mesh(head, new THREE.MeshStandardMaterial({ color: '#1a2150', roughness: 0.6, flatShading: true, transparent: true, opacity: 0.75 })));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(head, 1), new THREE.LineBasicMaterial({ color: '#8ab0ff' })));
  g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: '#ff9a40' })));
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), new THREE.MeshBasicMaterial({ color: '#ffffff' })); e.position.set(s * 0.3, 0.2, -0.72); g.add(e); }
  return g;
}

const SHOTS: Partial<Record<Speaker, Shot>> = {
  RIVET: { build: () => rivet().root, top: 0.5 },
  PIP: { build: () => pip().root, turn: 0.3 },
  VERTEX: { build: (s) => bossRoot(new VertexMesh(s)) },
  EDGE: { build: (s) => bossRoot(new EdgeMesh(s)), top: 0.75, turn: 0.25 },
  FACE: { build: (s) => bossRoot(new FaceMesh(s)) },
  RAY: { build: (s) => bossRoot(new RayMesh(s)), top: 0.4 },
  FOG: { build: (s) => new FogMesh(s).portrait(), top: 1 },
  NORMAL: { build: (s) => bossRoot(new NormalMesh(s)), top: 0.85, turn: 0.6 },
  CLIP: { build: (s) => new ClipMesh(s).portrait(), top: 0.6, turn: 0.3 },
  DEPTH: { build: (s) => bossRoot(new DepthMesh(s)), top: 0.4, turn: 0.4 },
  MESH: { build: () => wireHead(), top: 0.9 },
  CULL: { build: (s) => bossRoot(new CullMesh(s)), top: 0.75, turn: 0.35 },
  SKYBOX: { build: (s) => bossRoot(new SkyboxMesh(s)), turn: 0.6 },
  SCALE: { build: (s) => bossRoot(new ScaleMesh(s)), turn: 0.5 },
  VANTAGE: { build: (s) => bossRoot(new PenroseMesh(s)), turn: 0.4 },
  ...(Object.fromEntries((['dot', 'coral', 'wick', 'miles', 'reed', 'plum', 'mayor', 'percy'] as const).map((id) => [id.toUpperCase(), { build: () => neighbour(id).root, top: 0.52, turn: 0.35 }])) as Partial<Record<Speaker, Shot>>),
  SPLINE: { build: (s) => new SplineMesh(s).portrait(), turn: 0.3 },
};

/** What's showing of it: every visible mesh, in the world. */
export function shownBox(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const part = new THREE.Box3();
  root.traverseVisible((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    const mat = m.material as THREE.Material;
    if (mat.transparent && mat.blending === THREE.AdditiveBlending) return; // (glows and beams: not the body)
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    part.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
    box.union(part);
  });
  return box;
}

function icon(who: 'NOTE' | 'TABLE' | 'WALL'): string {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d')!;
  g.translate(SIZE / 2, SIZE / 2);
  if (who === 'NOTE') {
    // A page of the Creator's, tilted, signed
    g.rotate(-0.12);
    g.fillStyle = '#fffbe8';
    g.fillRect(-34, -44, 68, 88);
    g.fillStyle = '#7a8aa8';
    for (let y = -30; y < 26; y += 10) g.fillRect(-24, y, 48 - ((y * 7) & 15), 3);
    g.font = 'bold 18px monospace';
    g.fillStyle = '#d83a3a';
    g.fillText('-C', 6, 38);
  } else if (who === 'TABLE') {
    // The projector, and the city over it
    g.strokeStyle = '#7fe8ff';
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(0, 30, 44, 12, 0, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 2;
    for (const [x, w, h] of [[-30, 12, 26], [-16, 12, 44], [-2, 12, 60], [12, 12, 36], [26, 10, 22]]) g.strokeRect(x, 26 - h, w, h);
  } else {
    // The trophy wall's board, its slots
    g.fillStyle = '#5a3a28';
    g.fillRect(-46, -34, 92, 68);
    g.fillStyle = '#2a1a12';
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      g.arc(-30 + (i % 4) * 20, -12 + Math.floor(i / 4) * 26, 8, 0, Math.PI * 2);
      g.fill();
    }
  }
  return c.toDataURL('image/png');
}

/** The headshots, made as they're first asked for (or ahead of time, with `warm`). */
export class Portraits {
  private readonly made = new Map<Speaker, string | null>();
  private little: string | null = null;
  /** CULL's a lot smaller than it was (from the desk on: src/play/ending.ts). */
  small = false;
  private target: THREE.WebGLRenderTarget | null = null;

  constructor(private readonly renderer: THREE.WebGLRenderer) {}

  /** The headshot of whoever's talking (an image URL), or null for no one. */
  get(who: Speaker): string | null {
    if (who === 'CULL' && this.small) return (this.little ??= this.render({ build: () => new LittleCull(false).root, top: 0.42, turn: 0.35 }, '#9fb8ff'));
    if (!this.made.has(who)) this.made.set(who, this.make(who));
    return this.made.get(who) ?? null;
  }

  /** Makes them all ahead of time, one at a time, between frames (so none is made mid-fight). */
  warm(): void {
    const all = Object.keys(SPEAKER_COLOUR) as Speaker[];
    const one = () => {
      const who = all.shift();
      if (!who) return;
      this.get(who);
      setTimeout(one, 120);
    };
    setTimeout(one, 400);
  }

  private make(who: Speaker): string | null {
    if (who === 'NOTE' || who === 'TABLE' || who === 'WALL') return icon(who);
    const shot = SHOTS[who];
    if (!shot) return null;
    try {
      return this.render(shot, SPEAKER_COLOUR[who as Exclude<Speaker, ''>]);
    } catch (err) {
      console.warn(`portrait of ${who}`, err);
      return null;
    }
  }

  private render(shot: Shot, colour: string): string {
    const scene = new THREE.Scene();
    const model = shot.build(scene);
    if (!model.parent) scene.add(model);
    // Frame the part asked for: from its top down
    const box = shownBox(model);
    const size = box.getSize(new THREE.Vector3());
    const top = shot.top ?? 1;
    box.min.y = box.max.y - size.y * top;
    const centre = box.getCenter(new THREE.Vector3());
    const radius = Math.max(0.2, box.getSize(new THREE.Vector3()).length() / 2);
    const fov = 30;
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 200);
    const dist = (radius / Math.sin(THREE.MathUtils.degToRad(fov / 2))) * 0.92;
    const turn = shot.turn ?? 0.45;
    // Models face -Z: the camera's out in front, a little to the side, a little above
    camera.position.set(centre.x - Math.sin(turn) * dist, centre.y + dist * 0.12, centre.z - Math.cos(turn) * dist);
    camera.lookAt(centre);
    // Lit warm from the front, cool from below, their colour from behind
    scene.add(new THREE.HemisphereLight('#ffffff', '#303848', 1.4));
    const key = new THREE.DirectionalLight('#fff4e0', 2.6);
    key.position.copy(camera.position).add(new THREE.Vector3(-2, 3, 0));
    const rim = new THREE.DirectionalLight(colour, 3);
    rim.position.set(centre.x + 3, centre.y + 2, centre.z + 5);
    scene.add(key, rim);

    const r = this.renderer;
    this.target ??= new THREE.WebGLRenderTarget(RENDER, RENDER, { colorSpace: THREE.SRGBColorSpace });
    const before = r.getRenderTarget();
    const clear = r.getClearColor(new THREE.Color());
    const alpha = r.getClearAlpha();
    const shadows = r.shadowMap.enabled;
    r.shadowMap.enabled = false;
    r.setRenderTarget(this.target);
    r.setClearColor('#000000', 0);
    r.clear();
    r.render(scene, camera);
    const px = new Uint8Array(RENDER * RENDER * 4);
    r.readRenderTargetPixels(this.target, 0, 0, RENDER, RENDER, px);
    r.setRenderTarget(before);
    r.setClearColor(clear, alpha);
    r.shadowMap.enabled = shadows;
    disposeTree(scene);

    // Into an image, the right way up (GL reads from the bottom), and down to size
    const big = document.createElement('canvas');
    big.width = big.height = RENDER;
    const img = new ImageData(RENDER, RENDER);
    for (let y = 0; y < RENDER; y++) img.data.set(px.subarray((RENDER - 1 - y) * RENDER * 4, (RENDER - y) * RENDER * 4), y * RENDER * 4);
    big.getContext('2d')!.putImageData(img, 0, 0);
    const out = document.createElement('canvas');
    out.width = out.height = SIZE;
    const g = out.getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(big, 0, 0, SIZE, SIZE);
    return out.toDataURL('image/png');
  }
}
