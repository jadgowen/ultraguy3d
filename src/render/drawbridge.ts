// EDGE's bridge, dressed (Mission 2): a drawbridge.
//  - Its two leaves: open steel grating on girders, hazard-striped at the tip, a counterweight under the hinge.
//    Down, they're the deck (the level's own blocks); going up, the deck rows over them hide and these
//    swing up in their place. A red light fence across the gap a raised leaf leaves.
//  - Its gears: a pair at each hinge, in a pit under the deck, turning as the leaf goes up (and chewing,
//    shaking, when he's in them).
//  - Its towers: a steel portal over each hinge on piers down to the river, a beacon on its beam that
//    flashes amber while its leaf is moving, a lamp each side.
//  - Its winches: a housing on the rail at each hinge, a drum, and a lamp in a pair of turning rings to
//    shoot: green (ready), amber (resting, filling back up), red (you're on its leaf), white (going up).
//  - Joint lines across the deck at the hinges and where the leaves meet.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { EDGE, type Leaf, onLeaf } from '../game/edge';

const AMBER = '#ffb020';
const GREEN = '#40ff80';
const RED = '#ff3040';

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Open steel grating: bars on a square grid, the holes clear (you see through a raised leaf). */
function grateTex(): THREE.CanvasTexture {
  const t = canvasTex(128, 128, (g) => {
    g.clearRect(0, 0, 128, 128);
    g.fillStyle = '#6a7079';
    for (let i = 0; i < 128; i += 32) {
      g.fillRect(i, 0, 7, 128);
      g.fillRect(0, i, 128, 7);
    }
    g.fillStyle = '#4a4f57';
    for (let i = 16; i < 128; i += 32) g.fillRect(i, 0, 3, 128);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Hazard stripes, yellow and black, along the strip. */
function stripeTex(): THREE.CanvasTexture {
  const t = canvasTex(128, 16, (g) => {
    g.fillStyle = '#ffc81a';
    g.fillRect(0, 0, 128, 16);
    g.fillStyle = '#141414';
    for (let x = -16; x < 144; x += 32) {
      g.beginPath();
      g.moveTo(x, 16);
      g.lineTo(x + 16, 0);
      g.lineTo(x + 32, 0);
      g.lineTo(x + 16, 16);
      g.fill();
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** A gear: a disc, a hub, spokes cut out (dark), teeth round the rim. Axis along X. */
function gear(mat: THREE.Material, dark: THREE.Material, r: number, teeth: number, w: number): THREE.Group {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 32), mat);
  disc.rotation.z = Math.PI / 2;
  g.add(disc);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.22, r * 0.22, w * 1.6, 12), dark);
  hub.rotation.z = Math.PI / 2;
  g.add(hub);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, w * 1.05, 12), dark);
    hole.rotation.z = Math.PI / 2;
    hole.position.set(0, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
    g.add(hole);
  }
  const tooth = new THREE.BoxGeometry(w, r * 0.22, r * 0.16);
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const t = new THREE.Mesh(tooth, mat);
    t.position.set(0, Math.cos(a) * (r + r * 0.09), Math.sin(a) * (r + r * 0.09));
    t.rotation.x = -a;
    g.add(t);
  }
  g.traverse((m) => ((m as THREE.Mesh).castShadow = true));
  return g;
}

interface LeafDress {
  pivot: THREE.Group;
  slab: THREE.Group;
  fence: THREE.Group;
  gears: THREE.Group[];
  winch: { rings: THREE.Group; lamp: THREE.MeshBasicMaterial; glow: THREE.Sprite; drum: THREE.Mesh };
  beacon: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  spin: number;
}

export class DrawbridgeDressing {
  private readonly root = new THREE.Group();
  private readonly leaves: LeafDress[] = [];
  private readonly fenceMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });

  constructor(scene: THREE.Object3D, leaves: readonly Leaf[], floorY: number) {
    scene.add(this.root);
    if (leaves.length < 2) return;
    // The deck's edges (the winches stand a metre out from them, on the rails)
    const x0 = leaves[0].winch.x + 1, x1 = leaves[1].winch.x - 1;
    const cx = (x0 + x1) / 2, W = x1 - x0;
    const steel = new THREE.MeshStandardMaterial({ color: '#4a4f58', metalness: 0.7, roughness: 0.45 });
    const red = new THREE.MeshStandardMaterial({ color: '#8a2630', metalness: 0.5, roughness: 0.5 });
    const dark = new THREE.MeshStandardMaterial({ color: '#16181c', metalness: 0.4, roughness: 0.8 });
    const brass = new THREE.MeshStandardMaterial({ color: '#b08a3a', metalness: 0.85, roughness: 0.3 });
    const concrete = new THREE.MeshStandardMaterial({ color: '#8a8478', roughness: 0.95 });
    const grate = grateTex();
    const stripes = stripeTex();
    const glowTex = canvasTex(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.4, 'rgba(255,255,255,0.4)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, 64, 64);
    });
    const box = (parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      mesh.position.set(x, y, z);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    // A joint line painted across the deck
    const joint = (z: number) => {
      const s = stripes.clone();
      s.repeat.set(W / 1.2, 1);
      s.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.3), new THREE.MeshStandardMaterial({ map: s, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(cx, floorY + 0.012, z);
      m.receiveShadow = true;
      this.root.add(m);
    };
    joint(leaves[0].tip);

    for (const l of leaves) {
      const len = Math.abs(l.tip - l.hinge);
      joint(l.hinge);
      // The leaf: pivots at its hinge, out toward its tip
      const pivot = new THREE.Group();
      pivot.position.set(cx, floorY, l.hinge);
      this.root.add(pivot);
      const slab = new THREE.Group();
      pivot.add(slab);
      const zc = (l.dir * len) / 2;
      // Its deck: open grating, top and bottom, framed (a leaf that's up, you can see him through)
      const gt = grate.clone();
      gt.repeat.set(W / 1.2, len / 1.2);
      gt.needsUpdate = true;
      const grateMat = new THREE.MeshStandardMaterial({ map: gt, metalness: 0.7, roughness: 0.45, alphaTest: 0.5, side: THREE.DoubleSide });
      for (const gy of [-0.02, -0.58]) {
        const g = new THREE.Mesh(new THREE.PlaneGeometry(W, len), grateMat);
        g.rotation.x = -Math.PI / 2;
        g.position.set(0, gy, zc);
        g.castShadow = g.receiveShadow = true;
        slab.add(g);
      }
      box(slab, W, 0.6, 0.3, steel, 0, -0.3, l.dir * 0.15);
      box(slab, W, 0.6, 0.3, steel, 0, -0.3, l.dir * (len - 0.15));
      // Its tip, striped; girders and ribs under it; kerbs along its sides
      const s = stripes.clone();
      s.repeat.set(W / 1.2, 1);
      s.needsUpdate = true;
      const tipStripe = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.3), new THREE.MeshStandardMaterial({ map: s, roughness: 0.8 }));
      tipStripe.rotation.x = -Math.PI / 2;
      tipStripe.position.set(0, 0.01, l.dir * (len - 0.15));
      slab.add(tipStripe);
      const tipFace = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.6), new THREE.MeshStandardMaterial({ map: s, roughness: 0.8 }));
      tipFace.position.set(0, -0.3, l.dir * (len + 0.01));
      if (l.dir < 0) tipFace.rotation.y = Math.PI;
      slab.add(tipFace);
      for (const gx of [-W / 2 + 0.8, W / 2 - 0.8]) box(slab, 0.35, 0.9, len, red, gx, -1.05, zc);
      for (let k = 1.6; k < len - 0.5; k += 2.2) box(slab, W - 1.2, 0.22, 0.12, red, 0, -0.72, l.dir * k);
      for (const kx of [-W / 2 + 0.12, W / 2 - 0.12]) box(slab, 0.24, 0.18, len, steel, kx, 0.09, zc);
      slab.visible = false;
      // The counterweight: a great block behind and under the hinge, on two arms (it swings down as the leaf goes up)
      for (const gx of [-W / 2 + 0.8, W / 2 - 0.8]) box(pivot, 0.35, 0.5, 2.6, red, gx, -1.05, -l.dir * 1.3);
      box(pivot, W - 1.0, 1.6, 1.8, concrete, 0, -2.0, -l.dir * 2.4);
      // The gap's fence: bars of red light across, where the leaf's tip was
      const fence = new THREE.Group();
      for (const fy of [0.35, 0.9, 1.45, 2.0]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(W + 4, 0.05, 0.05), this.fenceMat);
        bar.position.y = floorY + fy;
        fence.add(bar);
      }
      fence.position.set(cx, 0, l.tip - l.dir * 0.3);
      fence.visible = false;
      this.root.add(fence);
      // The gear pit: a housing under the hinge, a gear each side of the middle
      box(this.root, W, 0.3, 2.6, dark, cx, floorY - 3.1, l.hinge);
      for (const wx of [x0 + 0.15, x1 - 0.15]) box(this.root, 0.3, 3.0, 2.6, dark, wx, floorY - 1.6, l.hinge);
      const gears: THREE.Group[] = [];
      for (const gx of [cx - 1.6, cx + 1.6]) {
        const gr = gear(brass, dark, 1.25, 18, 0.35);
        gr.position.set(gx, floorY - 1.55, l.hinge);
        this.root.add(gr);
        gears.push(gr);
      }
      for (const gx of [cx - 2.6, cx + 2.6]) {
        const pin = gear(steel, dark, 0.55, 9, 0.3);
        pin.position.set(gx, floorY - 1.0, l.hinge - l.dir * 1.6);
        this.root.add(pin);
        gears.push(pin);
      }
      // The tower: piers up from the river, a beam over the hinge, a beacon on it, a lamp each side
      const py = floorY - 9;
      for (const px of [x0 - 3.4, x1 + 3.4]) {
        box(this.root, 1.0, 16.5, 1.0, steel, px, py + 8.25, l.hinge);
        for (let k = 0; k < 7; k++) box(this.root, 1.08, 0.12, 1.08, red, px, py + 1.5 + k * 2.2, l.hinge);
      }
      box(this.root, x1 - x0 + 7.8, 0.9, 1.0, red, cx, floorY + 7.2, l.hinge);
      box(this.root, x1 - x0 + 7.8, 0.12, 1.1, steel, cx, floorY + 7.7, l.hinge);
      const beacon = new THREE.MeshBasicMaterial({ color: AMBER });
      const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.4, 12), beacon);
      bm.position.set(cx, floorY + 8.0, l.hinge);
      this.root.add(bm);
      const light = new THREE.PointLight(AMBER, 0, 16);
      light.position.set(cx, floorY + 6.6, l.hinge - l.dir * 0.8);
      this.root.add(light);
      // The winch: a housing on the rail, a drum, its lamp in two turning rings
      const wx = l.winch.x, wz = l.winch.z;
      const outward = Math.sign(wx - cx);
      box(this.root, 1.4, 1.0, 1.6, steel, wx + outward * 0.2, floorY + 1.5, wz - l.dir * 0.4);
      box(this.root, 1.5, 0.12, 1.7, red, wx + outward * 0.2, floorY + 2.06, wz - l.dir * 0.4);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.2, 14), brass);
      drum.rotation.x = Math.PI / 2;
      drum.position.set(wx + outward * 0.55, floorY + 1.4, wz - l.dir * 0.4);
      this.root.add(drum);
      const post = box(this.root, 0.16, 1.0, 0.16, steel, wx, floorY + 2.6, wz);
      post.castShadow = false;
      const lamp = new THREE.MeshBasicMaterial({ color: GREEN });
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), lamp);
      ball.position.set(wx, l.winch.y, wz);
      this.root.add(ball);
      const rings = new THREE.Group();
      rings.position.copy(ball.position);
      for (const rx of [0, Math.PI / 2]) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(EDGE.leaf.winchRadius * 0.72, 0.05, 6, 28), brass);
        r.rotation.set(rx, 0, rx ? 0 : Math.PI / 2);
        rings.add(r);
      }
      this.root.add(rings);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: GREEN, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      glow.scale.setScalar(1.6);
      glow.position.copy(ball.position);
      this.root.add(glow);
      this.leaves.push({ pivot, slab, fence, gears, winch: { rings, lamp, glow, drum }, beacon, light, spin: 0 });
    }
  }

  sync(b: Boss | null, time: number, dt: number, feet: Vec3): void {
    const e = b?.edge;
    if (!e) return;
    const fighting = !!b && b.mode !== 'dormant' && b.mode !== 'dying' && b.mode !== 'dead';
    e.leaves.forEach((l, i) => {
      const d = this.leaves[i];
      if (!d) return;
      const a = l.up * EDGE.leaf.angle;
      d.pivot.rotation.x = -l.dir * a;
      d.slab.visible = l.state !== 'down';
      d.fence.visible = l.state !== 'down';
      // The gears follow the leaf; in his grip they chew (and shudder)
      const chewing = b?.mode === 'caught' && e.trap === i;
      d.spin += chewing ? dt * 5 : 0;
      const turn = a * 3 + d.spin;
      const shake = chewing ? Math.sin(time * 50) * 0.04 : 0;
      d.gears.forEach((g, k) => {
        g.rotation.x = (k < 2 ? turn : -turn * 2.3) * (k % 2 ? -1 : 1) * l.dir;
        g.position.y += shake - (g.userData.shake ?? 0);
        g.userData.shake = shake;
      });
      // The beacon: amber flashes while the leaf's moving, steady red while it's up, dark when down
      const moving = l.state === 'rising' || l.state === 'lowering';
      const flash = Math.floor(time * 6) % 2 === 0;
      d.beacon.color.set(moving ? (flash ? AMBER : '#402000') : l.state === 'up' ? RED : '#3a2a18');
      d.light.color.set(moving ? AMBER : RED);
      d.light.intensity = moving ? (flash ? 26 : 4) : l.state === 'up' ? 10 : 0;
      this.fenceMat.opacity = 0.55 + Math.sin(time * 20) * 0.25;
      // The winch: what a shot at it would do
      const onIt = onLeaf(l, feet);
      const colour = !fighting
        ? '#304030'
        : l.state !== 'down'
          ? (flash ? '#ffffff' : AMBER)
          : l.cool > 0
            ? AMBER
            : onIt
              ? RED
              : GREEN;
      d.winch.lamp.color.set(colour);
      (d.winch.glow.material as THREE.SpriteMaterial).color.set(colour);
      const ready = fighting && l.state === 'down' && l.cool <= 0 && !onIt;
      d.winch.glow.scale.setScalar(ready ? 1.6 + Math.sin(time * 5) * 0.25 : l.cool > 0 ? 0.6 + (1 - l.cool / EDGE.leaf.cool) * 0.6 : 1.0);
      d.winch.rings.rotation.y += dt * (ready ? 1.2 : l.state !== 'down' ? 6 : 0.3);
      d.winch.rings.rotation.z = Math.sin(time * 0.7 + i) * 0.3;
      d.winch.drum.rotation.y += moving ? dt * 8 * (l.state === 'rising' ? 1 : -1) : 0;
    });
  }
}
