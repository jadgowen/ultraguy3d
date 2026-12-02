// MESH, drawn: a grey, stitched-together core (its seams drawn like the backface's edges) wearing a piece of
// each lieutenant: VERTEX's spring ball, EDGE's blade, FACE's panel, RAY's lens, NORMAL's arrow, CLIP's
// slices. The one it's being right now glows in its colour and grows; the rest hang dull. Also its spike
// marks, its shockwaves, and RAY's beam on you while it aims.
import * as THREE from 'three';
import type { Boss } from '../game/boss';
import { MESH, type MeshForm } from '../game/meshboss';

const COLOURS: Record<MeshForm, string> = { vertex: '#c8f040', normal: '#b080ff', ray: '#ffcf3a', clip: '#40ffd0' };
const SPIKES = 4;
const WAVES = 3;

export class MeshBossMesh {
  private readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly coreMat = new THREE.MeshStandardMaterial({ color: '#7a7a84', roughness: 0.9, flatShading: true, emissive: '#000000' });
  private readonly pieces: Record<MeshForm, THREE.Object3D>;
  private readonly pieceMats: Record<MeshForm, THREE.MeshStandardMaterial>;
  private readonly light = new THREE.PointLight('#ffffff', 5, 10);
  private readonly marks: THREE.Group[] = [];
  private readonly waves: THREE.Mesh[] = [];
  private readonly beam: THREE.Mesh;

  constructor(scene: THREE.Object3D) {
    // The core: an icosahedron, its seams drawn
    const coreGeo = new THREE.IcosahedronGeometry(1.1, 0);
    const core = new THREE.Mesh(coreGeo, this.coreMat);
    core.position.y = MESH.centreY;
    core.add(new THREE.LineSegments(new THREE.EdgesGeometry(coreGeo), new THREE.LineBasicMaterial({ color: '#d8dcff', transparent: true, opacity: 0.6 })));
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 0.9, 6), this.coreMat);
    legs.position.y = 0.45;
    this.body.add(core, legs);

    const mat = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4, metalness: 0.3, emissive: c, emissiveIntensity: 0.1 });
    this.pieceMats = { vertex: mat(COLOURS.vertex), normal: mat(COLOURS.normal), ray: mat(COLOURS.ray), clip: mat(COLOURS.clip) };
    const at = (o: THREE.Object3D, x: number, y: number, z: number) => {
      o.position.set(x, y, z);
      this.body.add(o);
      return o;
    };
    // VERTEX's ball, on the left shoulder
    const vertex = at(new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), this.pieceMats.vertex), -1.05, MESH.centreY + 0.6, 0);
    // NORMAL's arrow, out of the top
    const normal = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 8), this.pieceMats.normal);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.45, 8), this.pieceMats.normal);
    head.position.y = 0.65;
    normal.add(shaft, head);
    at(normal, 0, MESH.centreY + 1.45, 0);
    // RAY's lens, where a face would be
    const ray = at(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.2, 16), this.pieceMats.ray), 0, MESH.centreY + 0.1, -1.0);
    ray.rotation.x = Math.PI / 2;
    // CLIP's slices, the right arm
    const clip = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.4 - i * 0.06, 0.18, 0.3), this.pieceMats.clip);
      s.position.y = -i * 0.26;
      clip.add(s);
    }
    at(clip, 1.15, MESH.centreY + 0.3, 0);
    // EDGE's blade and FACE's panel: along for the ride (dull, always)
    const dull = new THREE.MeshStandardMaterial({ color: '#5a5a64', roughness: 0.7 });
    const blade = at(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.6, 0.3), dull), -1.25, MESH.centreY - 0.5, -0.3);
    blade.rotation.z = 0.3;
    const panel = at(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 6), dull), 0, MESH.centreY, 1.05);
    panel.rotation.x = Math.PI / 2;
    this.pieces = { vertex, normal, ray, clip };
    this.body.traverse((o) => { o.castShadow = true; });
    this.root.add(this.body, this.light);
    this.root.visible = false;
    scene.add(this.root);

    for (let i = 0; i < SPIKES; i++) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(MESH.spikeRadius - 0.15, MESH.spikeRadius, 32),
        new THREE.MeshBasicMaterial({ color: '#ff3b5a', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      ring.name = 'ring';
      const spikes = new THREE.Group();
      spikes.name = 'spikes';
      const sm = new THREE.MeshStandardMaterial({ color: '#d8d8e0', metalness: 0.6, roughness: 0.3, emissive: '#302848' });
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * Math.PI * 2, r = k === 0 ? 0 : MESH.spikeRadius * (k % 2 ? 0.45 : 0.8);
        const s = new THREE.Mesh(new THREE.ConeGeometry(0.22, MESH.spikeHeight, 6), sm);
        s.position.set(Math.cos(a) * r, MESH.spikeHeight / 2, Math.sin(a) * r);
        spikes.add(s);
      }
      g.add(ring, spikes);
      g.visible = false;
      scene.add(g);
      this.marks.push(g);
    }
    for (let i = 0; i < WAVES; i++) {
      const w = new THREE.Mesh(
        new THREE.RingGeometry(0.3, 1, 64),
        new THREE.MeshBasicMaterial({ color: COLOURS.vertex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      w.rotation.x = -Math.PI / 2;
      w.visible = false;
      scene.add(w);
      this.waves.push(w);
    }
    // RAY's beam: a thin bar from its lens to where it's aiming (stretched along z)
    const beamGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 6);
    beamGeo.rotateX(Math.PI / 2);
    beamGeo.translate(0, 0, 0.5);
    this.beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: '#ff4040', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.beam.visible = false;
    scene.add(this.beam);
  }

  sync(b: Boss | null, time: number): void {
    const m = b?.mesh;
    for (const k of this.marks) k.visible = false;
    for (const w of this.waves) w.visible = false;
    this.beam.visible = false;
    if (!b || !m || b.mode === 'dormant' || b.mode === 'dead') {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;
    this.root.position.set(b.pos.x, b.pos.y, b.pos.z);
    this.root.rotation.y = b.yaw;
    const colour = COLOURS[m.form];
    for (const f of Object.keys(this.pieces) as MeshForm[]) {
      const on = f === m.form;
      this.pieces[f].scale.setScalar(on ? 1.5 + b.charge * 0.3 : 0.8);
      this.pieceMats[f].emissiveIntensity = on ? 0.9 + Math.sin(time * 8) * 0.2 : 0.05;
    }
    this.light.color.set(colour);
    this.light.intensity = 4 + b.charge * 8;
    const shifting = b.mode === 'dazed';
    this.coreMat.emissive.set(b.flash > 0 ? '#ffffff' : shifting && Math.floor(time * 16) % 2 ? colour : '#000000');
    this.body.rotation.z = shifting ? Math.sin(time * 30) * 0.08 : 0;
    // CLIP's flicker
    const phasing = b.mode === 'phase';
    this.body.visible = !phasing || Math.random() > 0.6;
    this.body.position.x = phasing ? (Math.random() - 0.5) * 0.6 : 0;
    // VERTEX's squash before a hop
    this.body.scale.set(1, b.mode === 'hop' && b.charge < 1 ? 1 - b.charge * 0.25 : 1, 1);
    if (b.mode === 'intro') this.root.scale.setScalar(Math.min(1, b.t / 0.8));
    else if (b.mode === 'dying') {
      // Coming apart at the seams
      const k = Math.min(1, b.t / MESH.dyingTime);
      let i = 0;
      for (const p of Object.values(this.pieces)) p.position.y += Math.sin(i++ * 1.3 + 1) * 0.01 + k * 0.02;
      this.root.scale.setScalar(Math.max(0.05, 1 - k * 0.6));
      this.root.visible = Math.floor(time * 20) % 2 === 0 || k < 0.5;
    } else this.root.scale.setScalar(1);

    m.spikes.slice(0, SPIKES).forEach((s, i) => {
      const g = this.marks[i];
      g.visible = true;
      g.position.set(s.pos.x, s.pos.y, s.pos.z);
      g.getObjectByName('ring')!.visible = s.warn > 0;
      const spikes = g.getObjectByName('spikes')!;
      spikes.visible = s.up > 0;
      spikes.scale.y = s.up > 0 ? Math.min(1, (MESH.spikeUp - s.up) / 0.08 + 0.2) : 0.01;
    });
    m.waves.slice(0, WAVES).forEach((w, i) => {
      const mesh = this.waves[i];
      mesh.visible = true;
      mesh.position.set(w.centre.x, w.centre.y + 0.06, w.centre.z);
      mesh.geometry.dispose();
      mesh.geometry = new THREE.RingGeometry(Math.max(0, w.r - 0.7), w.r + 0.7, 64);
      (mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - w.r / MESH.waveReach);
    });
    if (m.aim && b.mode === 'volley') {
      const from = new THREE.Vector3(b.pos.x, b.pos.y + MESH.centreY, b.pos.z);
      const to = new THREE.Vector3(m.aim.x, m.aim.y, m.aim.z);
      this.beam.visible = true;
      this.beam.position.copy(from);
      this.beam.lookAt(to);
      this.beam.scale.set(1 + b.charge * 2, 1 + b.charge * 2, from.distanceTo(to));
      (this.beam.material as THREE.MeshBasicMaterial).opacity = 0.4 + b.charge * 0.5 + (b.charge > 0.8 && Math.floor(time * 20) % 2 ? 0.3 : 0);
    }
  }
}
