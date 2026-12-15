// RAY's roof, dressed (Mission 4): its solar crown.
//  - Its mirrors: each a panel of six silvered tiles in a brass frame on a gimbal, on a sandstone plinth.
//    They turn to face its lens wherever it perches (they feed it the sun). Scorched (its own shot came back
//    off one), the tiles are black and glowing, cooling. In its cinematic they lie face up, then swing up
//    one at a time.
//  - The sun: shafts of light down onto the mirrors and off them, into its lens (its cinematic) or onto a
//    burning spot on the roof (half health: the sun, focused), which leaves scorch marks as it goes.
//  - A glint where its beam meets a mirror; a flash off the mirror and back up into its lens when its shot
//    comes back.
//  - The roof: a sundial set in the top of the dais (brass rings, the hours, a sun in the middle), a brass
//    pad on each perch, a cornice round the tower's top, and a great brass sun on the wall behind its
//    mezzanine.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import type { Vec3 } from '../game/collision';
import { RAY, mirrorBright, rayEye } from '../game/ray';

const GOLD = '#ffcf3a';
const SUNLIGHT = '#fff4c8';
const UP = new THREE.Vector3(0, 1, 0);
const SUN = new THREE.Vector3(RAY.sun.x, RAY.sun.y, RAY.sun.z).normalize();
const SCORCHES = 18;

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The sundial: brass rings, the hours ticked round, a sun in the middle. */
function dialTex(): THREE.CanvasTexture {
  return canvasTex(512, (g) => {
    g.translate(256, 256);
    g.strokeStyle = '#b08a3a';
    for (const [r, w] of [[250, 10], [228, 4], [150, 6], [70, 4]] as const) {
      g.lineWidth = w;
      g.beginPath();
      g.arc(0, 0, r, 0, Math.PI * 2);
      g.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const long = i % 6 === 0;
      g.lineWidth = long ? 8 : 4;
      g.beginPath();
      g.moveTo(Math.cos(a) * 232, Math.sin(a) * 232);
      g.lineTo(Math.cos(a) * (long ? 160 : 200), Math.sin(a) * (long ? 160 : 200));
      g.stroke();
    }
    // The sun in the middle: a disc and its rays
    g.fillStyle = '#c89a3a';
    g.beginPath();
    g.arc(0, 0, 46, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.moveTo(Math.cos(a - 0.12) * 54, Math.sin(a - 0.12) * 54);
      g.lineTo(Math.cos(a) * (i % 2 ? 100 : 128), Math.sin(a) * (i % 2 ? 100 : 128));
      g.lineTo(Math.cos(a + 0.12) * 54, Math.sin(a + 0.12) * 54);
      g.fill();
    }
  });
}

/** A soft round glow. */
function glowTex(): THREE.CanvasTexture {
  return canvasTex(64, (g) => {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  });
}

/** A scorch mark: a dark ragged blot, browner at the edge. */
function scorchTex(): THREE.CanvasTexture {
  return canvasTex(64, (g) => {
    const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    grad.addColorStop(0, 'rgba(20,10,4,0.95)');
    grad.addColorStop(0.6, 'rgba(60,30,10,0.6)');
    grad.addColorStop(1, 'rgba(60,30,10,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  });
}

/** A unit cylinder along Y, to stretch between two points. */
function shaft(colour: string, opacity: number, r0 = 1, r1 = 1): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(r1, r0, 1, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
  );
  m.visible = false;
  return m;
}

function stretch(m: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3, r: number): void {
  const d = b.clone().sub(a);
  const len = d.length();
  if (len < 1e-4) {
    m.visible = false;
    return;
  }
  m.visible = true;
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(UP, d.normalize());
  m.scale.set(r, len, r);
}

interface MirrorRig {
  centre: THREE.Vector3;
  /** Turns about Y (the yoke), and the panel tilts on it. */
  yoke: THREE.Group;
  panel: THREE.Group;
  tiles: THREE.MeshStandardMaterial;
  /** Its back (glowing while it's scorched, so you can tell from behind), and a lamp on it: white, bright; red, scorched. */
  back: THREE.MeshStandardMaterial;
  lamp: THREE.MeshBasicMaterial;
  /** Its facing, eased. */
  q: THREE.Quaternion;
  sunIn: THREE.Mesh;
  out: THREE.Mesh;
  glint: THREE.Mesh;
}

/** Where the sundial lies (its middle, and how big), and where the brass sun hangs (its middle; it faces south). */
export interface CrownLayout {
  dial: { x: number; y: number; z: number; r: number };
  emblem: Vec3;
}

export class CrownDressing {
  private readonly mirrors: MirrorRig[] = [];
  private readonly bright: THREE.MeshStandardMaterial;
  private readonly spot: THREE.Group;
  private readonly spotMat: THREE.MeshBasicMaterial;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly scorches: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number }[] = [];
  private readonly flash = shaft('#ffffff', 0.95);
  private readonly flashGlow: THREE.Mesh;
  private readonly glowMat: THREE.MeshBasicMaterial;
  private readonly dummy = new THREE.Object3D();
  private flashT = 99;
  private flashFrom = new THREE.Vector3();
  private flashTo = new THREE.Vector3();
  private scorchT = 0;
  private next = 0;
  private readonly top: number;

  constructor(scene: THREE.Object3D, spots: readonly Vec3[], roof: { min: Vec3; max: Vec3 }, perches: readonly Vec3[], layout: CrownLayout) {
    const top = (this.top = roof.min.y);
    const sand = new THREE.MeshStandardMaterial({ color: '#e2d2b0', roughness: 0.75 });
    const brass = new THREE.MeshStandardMaterial({ color: '#b08a3a', metalness: 0.85, roughness: 0.3 });
    const steel = new THREE.MeshStandardMaterial({ color: '#3a3430', metalness: 0.6, roughness: 0.5 });
    this.bright = new THREE.MeshStandardMaterial({ color: '#e8f0f8', metalness: 1, roughness: 0.04, emissive: '#c8d8e8', emissiveIntensity: 0.35 });
    const glow = glowTex();
    for (const s of spots) {
      const centre = new THREE.Vector3(s.x, s.y + 1.75, s.z);
      const base = new THREE.Group();
      base.position.set(s.x, s.y, s.z);
      // The plinth, the post, the yoke
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.45, 8), sand);
      plinth.position.y = 0.22;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 8), brass);
      band.position.y = 0.42;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1.3, 10), brass);
      post.position.y = 1.05;
      base.add(plinth, band, post);
      for (const m of [plinth, post]) m.castShadow = true;
      const yoke = new THREE.Group();
      yoke.position.y = 1.75;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 10), steel);
      hub.position.y = -0.1;
      yoke.add(hub);
      for (const x of [-0.88, 0.88]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.1), brass);
        arm.position.set(x, -0.05, 0);
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 8), steel);
        pin.rotation.z = Math.PI / 2;
        pin.position.set(x, 0.12, 0);
        yoke.add(arm, pin);
      }
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.06, 0.1), brass);
      bar.position.y = -0.28;
      yoke.add(bar);
      // The panel, its face along +Z
      const panel = new THREE.Group();
      panel.position.y = 0.12;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.66, 1.96, 0.08), brass);
      frame.castShadow = true;
      const backMat = steel.clone();
      backMat.emissive.set('#ff5a1a');
      backMat.emissiveIntensity = 0;
      const back = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.9), backMat);
      const lampMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), lampMat);
      lamp.position.set(0, 0.7, -0.08);
      panel.add(lamp);
      // Ribs across the back
      for (const y of [-0.5, 0.1, 0.6]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.04), brass);
        rib.position.set(0, y, -0.06);
        panel.add(rib);
      }
      back.position.z = -0.045;
      back.rotation.y = Math.PI;
      const tiles = this.bright.clone();
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 2; c++) {
          const tile = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.58), tiles);
          tile.position.set((c - 0.5) * 0.78, (r - 1) * 0.62, 0.045);
          // Each tile just off true, so they catch the light a little differently
          tile.rotation.set((r - 1) * 0.03, (c - 0.5) * 0.05, 0);
          panel.add(tile);
        }
      }
      // A brass sun boss in the middle of the frame's top
      const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12), brass);
      boss.rotation.x = Math.PI / 2;
      boss.position.set(0, 1.0, 0.03);
      panel.add(frame, back, boss);
      yoke.add(panel);
      base.add(yoke);
      scene.add(base);
      const sunIn = shaft(SUNLIGHT, 0.16, 0.85, 0.85);
      const out = shaft(SUNLIGHT, 0.22, 0.75, 0.18);
      const glint = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glow, color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      glint.visible = false;
      scene.add(sunIn, out, glint);
      // Face up to start with (before its cinematic swings them up)
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
      this.mirrors.push({ centre, yoke, panel, tiles, back: backMat, lamp: lampMat, q, sunIn, out, glint });
    }

    // The sun, focused: a blazing spot and a ring round it, and the marks it leaves
    this.spot = new THREE.Group();
    this.spotMat = new THREE.MeshBasicMaterial({ map: glow, color: '#fff0b0', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(RAY.focus.radius * 2.6, RAY.focus.radius * 2.6), this.spotMat);
    disc.rotation.x = -Math.PI / 2;
    this.ringMat = new THREE.MeshBasicMaterial({ color: '#ff8a3a', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(RAY.focus.radius - 0.08, RAY.focus.radius, 40).rotateX(-Math.PI / 2), this.ringMat);
    ring.position.y = 0.02;
    this.spot.add(disc, ring);
    this.spot.visible = false;
    scene.add(this.spot);
    const scorchTx = scorchTex();
    for (let i = 0; i < SCORCHES; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: scorchTx, transparent: true, opacity: 0, depthWrite: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), mat);
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      scene.add(m);
      this.scorches.push({ m, mat, life: 0 });
    }
    this.glowMat = new THREE.MeshBasicMaterial({ map: glow, color: '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.flashGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.glowMat);
    this.flashGlow.visible = false;
    scene.add(this.flash, this.flashGlow);

    // The roof: a sundial on the dais, a pad on each perch, a cornice, a sun behind the mezzanine
    const cx = (roof.min.x + roof.max.x) / 2, cz = (roof.min.z + roof.max.z) / 2;
    const D = layout.dial;
    const dial = new THREE.Mesh(new THREE.CircleGeometry(D.r, 48), new THREE.MeshStandardMaterial({ map: dialTex(), transparent: true, roughness: 0.5, metalness: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    dial.rotation.x = -Math.PI / 2;
    dial.position.set(D.x, D.y + 0.015, D.z);
    scene.add(dial);
    const padGeo = new THREE.RingGeometry(0.9, 1.05, 32).rotateX(-Math.PI / 2);
    for (const p of perches) {
      const pad = new THREE.Mesh(padGeo, brass);
      pad.position.set(p.x, p.y + 0.02, p.z);
      scene.add(pad);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const foot = new THREE.Mesh(new THREE.CircleGeometry(0.16, 8).rotateX(-Math.PI / 2), steel);
        foot.position.set(p.x + Math.sin(a) * 1.6, p.y + 0.02, p.z + Math.cos(a) * 1.6);
        scene.add(foot);
      }
    }
    // (out past the parapet, round the outside of the tower)
    const x0 = roof.min.x - 1.65, x1 = roof.max.x + 1.65, z0 = roof.min.z - 1.65, z1 = roof.max.z + 1.65;
    const w = x1 - x0, d = z1 - z0;
    for (const [x, z, sx, sz] of [[cx, z0, w + 0.6, 0.3], [cx, z1, w + 0.6, 0.3], [x0, cz, 0.3, d + 0.6], [x1, cz, 0.3, d + 0.6]] as const) {
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.3, 0.35, sz + 0.3), sand);
      cornice.position.set(x + (x === x0 ? -0.15 : x === x1 ? 0.15 : 0), top - 0.45, z + (z === z0 ? -0.15 : z === z1 ? 0.15 : 0));
      const trim = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.34, 0.06, sz + 0.34), brass);
      trim.position.copy(cornice.position).setY(top - 0.25);
      scene.add(cornice, trim);
    }
    // The great sun behind its mezzanine, looking out over the roof
    const emblem = new THREE.Group();
    emblem.position.set(layout.emblem.x, layout.emblem.y, layout.emblem.z + 0.06);
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.12, 32), brass);
    disk.rotation.x = Math.PI / 2;
    const eye = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), new THREE.MeshStandardMaterial({ color: '#3a2a10', emissive: GOLD, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.1 }));
    eye.position.z = 0.07;
    emblem.add(disk, eye);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const len = i % 2 ? 0.6 : 1.0;
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.16, len, 4), brass);
      ray.position.set(Math.cos(a) * (1.3 + len / 2), Math.sin(a) * (1.3 + len / 2), 0);
      ray.rotation.z = a - Math.PI / 2;
      emblem.add(ray);
    }
    scene.add(emblem);
  }

  /** Its shot came back off a mirror: a flash from there up into its lens. */
  reflect(at: Vec3, eye: Vec3): void {
    this.flashT = 0;
    this.flashFrom.set(at.x, at.y, at.z);
    this.flashTo.set(eye.x, eye.y, eye.z);
  }

  sync(b: Boss | null, time: number, dt: number, camera: THREE.Camera): void {
    const r = b?.ray ?? null;
    const C = RAY.cine;
    const cine = !!r && b!.mode === 'intro' && r.cinematic;
    const t = b?.t ?? 0;
    const alive = !!b && b.mode !== 'dead';
    const lens = b ? rayEye(b) : null;
    const lensV = lens ? new THREE.Vector3(lens.x, lens.y, lens.z) : null;
    const focus = !!r?.focus && b!.mode === 'focus';
    const focusOn = focus && b!.t >= RAY.focus.rise;
    const spot = focus ? new THREE.Vector3(r!.focus!.spot.x, r!.focus!.spot.y, r!.focus!.spot.z) : null;
    const drinking = cine && t >= C.drink[0] && t < C.drink[1];
    const look = new THREE.Vector3();
    this.mirrors.forEach((m, i) => {
      const state = r?.mirrors[i];
      const bright = !state || mirrorBright(state);
      // Where it faces: up at the sky (before its cinematic lifts it), its lens, or between the sun and the spot
      let want: THREE.Quaternion;
      const risen = !cine || t >= C.mirrors[i];
      if (!alive || !lensV || !risen) want = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
      else {
        if (focus && spot && bright) look.copy(spot).sub(m.centre).normalize().add(SUN).normalize();
        else look.copy(lensV).sub(m.centre).normalize();
        this.dummy.position.set(0, 0, 0);
        this.dummy.lookAt(look);
        want = this.dummy.quaternion.clone();
      }
      // (They swing up fast in the cinematic; otherwise they track it at a steady turn)
      m.q.slerp(want, 1 - Math.exp(-dt * (cine ? 7 : 3.5)));
      // Split into the yoke's turn and the panel's tilt
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(m.q);
      m.yoke.rotation.y = Math.atan2(fwd.x, fwd.z);
      m.panel.rotation.x = -Math.asin(Math.max(-1, Math.min(1, fwd.y)));
      // Scorched: black tiles glowing, cooling
      const heat = state && !bright ? Math.min(1, state.scorch / RAY.mirror.scorch) : 0;
      m.back.emissiveIntensity = heat > 0 ? 0.25 + heat * 1.2 : 0;
      m.lamp.color.set(heat > 0 ? (Math.floor(time * 3) % 2 ? '#ff3a1a' : '#7a1a0a') : '#ffffff');
      if (heat > 0) {
        m.tiles.color.set('#201812');
        m.tiles.emissive.set('#ff5a1a');
        m.tiles.emissiveIntensity = heat * heat * 1.6;
        m.tiles.roughness = 0.6;
      } else {
        m.tiles.color.copy(this.bright.color);
        m.tiles.emissive.copy(this.bright.emissive);
        m.tiles.emissiveIntensity = this.bright.emissiveIntensity + (drinking || focusOn ? 0.9 + Math.sin(time * 20 + i) * 0.15 : 0);
        m.tiles.roughness = 0.04;
      }
      // Shafts of sun: down onto it, and off it into its lens or onto the spot
      const pour = (drinking && t >= C.drink[0] + i * 0.25) || (focusOn && bright);
      if (pour && lensV) {
        stretch(m.sunIn, m.centre.clone().addScaledVector(SUN, 40), m.centre, 0.75);
        const to = focusOn && spot ? spot.clone().setY(spot.y + 0.05) : lensV;
        stretch(m.out, m.centre, to, 1);
        (m.out.material as THREE.MeshBasicMaterial).opacity = 0.16 + Math.random() * 0.1;
      } else m.sunIn.visible = m.out.visible = false;
      // A glint where its beam is on it
      const on = !!r && r.glass === i && r.glassAt;
      m.glint.visible = !!on;
      if (on) {
        m.glint.position.set(r!.glassAt!.x, r!.glassAt!.y, r!.glassAt!.z);
        m.glint.quaternion.copy(camera.quaternion);
        m.glint.scale.setScalar(0.9 + Math.random() * 0.5);
        (m.glint.material as THREE.MeshBasicMaterial).opacity = 0.9;
      }
    });

    // The spot, and the scorch marks it leaves
    this.spot.visible = !!spot && focusOn;
    if (spot && focusOn) {
      this.spot.position.copy(spot).setY(this.top + 0.04);
      this.spot.scale.setScalar(1 + Math.sin(time * 18) * 0.05);
      this.spotMat.opacity = 0.75 + Math.random() * 0.2;
      this.ringMat.opacity = 0.5 + Math.abs(Math.sin(time * 9)) * 0.4;
      this.scorchT -= dt;
      if (this.scorchT <= 0) {
        this.scorchT = 0.22;
        const s = this.scorches[this.next++ % SCORCHES];
        s.life = 1;
        s.m.visible = true;
        s.m.position.set(spot.x + (Math.random() - 0.5) * 0.3, this.top + 0.01 + (this.next % 7) * 0.002, spot.z + (Math.random() - 0.5) * 0.3);
        s.m.rotation.z = Math.random() * Math.PI * 2;
      }
    }
    for (const s of this.scorches) {
      if (s.life <= 0) continue;
      s.life -= dt / 7;
      s.mat.opacity = Math.max(0, Math.min(1, s.life * 1.5)) * 0.8;
      if (s.life <= 0) s.m.visible = false;
    }

    // Its shot, back off the mirror into its lens
    this.flashT += dt;
    if (this.flashT < 0.4) {
      const k = this.flashT / 0.4;
      stretch(this.flash, this.flashFrom, this.flashTo, 0.22 * (1 - k) + 0.03);
      this.flashGlow.visible = true;
      this.flashGlow.position.copy(this.flashFrom);
      this.flashGlow.quaternion.copy(camera.quaternion);
      this.flashGlow.scale.setScalar(3.2 * (1 - k) + 0.5);
      this.glowMat.opacity = 1 - k;
    } else this.flash.visible = this.flashGlow.visible = false;
  }
}
