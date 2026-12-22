// The night line, drawn round it (src/levels/nightline.ts): its steel (a bent every 24 m, legs down to the street, a
// lamp on each leg, so the rails catch the light); the city round it (towers, their windows lit) and the tower the
// line spirals round (a red light on top); red warning lights blinking on its barriers (and a glowing stripe across
// each, so you see them coming in the dark); and its moving hazards (src/game/runHazards.ts): the oncoming trains
// (headlights), the sweepers (a gate sliding along a gantry), the lasers (posts either side, the beam between,
// flickering before it comes on), and the culled rails (flickering out). On any stage: a chaser's bomb's warning ring
// on the rail where it'll burst.
import * as THREE from 'three';
import type { Box, Vec3 } from '../game/collision';
import type { Rail } from '../game/grind';
import type { Block } from '../game/level';
import { HAZARD, type RunHazard, cullState, laserState, sweepLat, trainCars, trainHead } from '../game/runHazards';
import { BENTS, CITY, STREET, TOWER } from '../levels/nightline';
import { throb } from './calm';

const LAMP = '#ffc870';
const WARN = '#ff3a2a';

/** Lit windows: a tile of them (12 m square: four floors of four), some lit warm, some dim, most dark. */
function windowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0c0f1a';
  g.fillRect(0, 0, 128, 128);
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const r = rand();
    g.fillStyle = r < 0.32 ? (rand() < 0.7 ? '#ffd08a' : '#bfe0ff') : r < 0.5 ? '#2a3046' : '#141826';
    g.fillRect(i * 32 + 6, j * 32 + 9, 20, 15);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Boxes as one mesh, their faces tiled with `tile`-metre squares of texture. */
function boxesGeometry(boxes: readonly Box[], tile: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const face = (o: number[], u: number[], w: number[], n: number[], su: number, sv: number) => {
    const k = pos.length / 3;
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      pos.push(o[0] + u[0] * a + w[0] * b, o[1] + u[1] * a + w[1] * b, o[2] + u[2] * a + w[2] * b);
      nor.push(...n);
      uv.push((a * su) / tile, (b * sv) / tile);
    }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  for (const b of boxes) {
    const { min: p, max: q } = b;
    const X = q.x - p.x, Y = q.y - p.y, Z = q.z - p.z;
    face([p.x, p.y, q.z], [X, 0, 0], [0, Y, 0], [0, 0, 1], X, Y); // south
    face([q.x, p.y, p.z], [-X, 0, 0], [0, Y, 0], [0, 0, -1], X, Y); // north
    face([q.x, p.y, q.z], [0, 0, -Z], [0, Y, 0], [1, 0, 0], Z, Y); // east
    face([p.x, p.y, p.z], [0, 0, Z], [0, Y, 0], [-1, 0, 0], Z, Y); // west
    face([p.x, q.y, q.z], [X, 0, 0], [0, 0, -Z], [0, 1, 0], X, Z); // roof
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export class NightLine {
  private readonly root = new THREE.Group();
  private readonly geos: THREE.BufferGeometry[] = [];
  private readonly mats: THREE.Material[] = [];
  private readonly texs: THREE.Texture[] = [];
  private readonly blinks: THREE.MeshBasicMaterial;
  private readonly beacon: THREE.MeshBasicMaterial;
  private readonly trains: { h: Extract<RunHazard, { kind: 'train' }>; cars: THREE.Group[] }[] = [];
  private readonly sweeps: { h: Extract<RunHazard, { kind: 'sweep' }>; gate: THREE.Object3D }[] = [];
  private readonly lasers: { h: Extract<RunHazard, { kind: 'laser' }>; beam: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private readonly culls: Extract<RunHazard, { kind: 'cull' }>[] = [];

  constructor(scene: THREE.Object3D, blocks: readonly Block[], hazards: readonly RunHazard[] = []) {
    scene.add(this.root);
    const lampMat = this.mat(new THREE.MeshBasicMaterial({ color: LAMP }));
    const haloMat = this.mat(new THREE.MeshBasicMaterial({ color: LAMP, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
    const steel = this.mat(new THREE.MeshStandardMaterial({ color: '#3a4058', roughness: 0.6, metalness: 0.7 }));
    this.blinks = this.mat(new THREE.MeshBasicMaterial({ color: WARN }));
    this.beacon = this.mat(new THREE.MeshBasicMaterial({ color: WARN }));
    const stripe = this.mat(new THREE.MeshBasicMaterial({ color: '#ff8a20' }));
    const blink = this.geo(new THREE.BoxGeometry(0.22, 0.14, 0.22));

    // The steel: a beam under each group of rails, legs down to the street, a lamp on each leg
    const unit = this.geo(new THREE.BoxGeometry(1, 1, 1));
    const girders: THREE.Matrix4[] = [];
    const lamps: THREE.Vector3[] = [];
    const o = new THREE.Object3D();
    const girder = (a: Vec3, b: Vec3, w: number, h: number) => {
      const A = new THREE.Vector3(a.x, a.y, a.z), B = new THREE.Vector3(b.x, b.y, b.z);
      o.position.copy(A).add(B).multiplyScalar(0.5);
      o.scale.set(w, h, A.distanceTo(B));
      o.lookAt(B);
      o.updateMatrix();
      girders.push(o.matrix.clone());
    };
    for (const bent of BENTS) {
      girder(bent.a, bent.b, 0.6, 0.6);
      for (const l of bent.legs) {
        o.position.set(l.x, (l.y + STREET) / 2, l.z);
        o.rotation.set(0, 0, 0);
        o.scale.set(0.8, l.y - STREET, 0.8);
        o.updateMatrix();
        girders.push(o.matrix.clone());
        lamps.push(new THREE.Vector3(l.x, l.y + 1.3, l.z)); // (a little under the rails: lighting them, not in your eyes)
      }
    }
    this.instanced(unit, steel, girders);
    const head = this.geo(new THREE.SphereGeometry(0.22, 10, 8));
    const halo = this.geo(new THREE.SphereGeometry(0.32, 12, 8));
    const pole = this.geo(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 6));
    const at = (v: THREE.Vector3, dy = 0) => new THREE.Matrix4().makeTranslation(v.x, v.y + dy, v.z);
    this.instanced(pole, steel, lamps.map((l) => at(l, -0.65)));
    this.instanced(head, lampMat, lamps.map((l) => at(l)));
    this.instanced(halo, haloMat, lamps.map((l) => at(l))).renderOrder = 4;

    // The city, its windows lit; the tower, a red light on top
    const win = this.tex(windowTexture());
    const town = this.mat(new THREE.MeshStandardMaterial({ map: win, emissiveMap: win, emissive: '#ffffff', emissiveIntensity: 0.75, roughness: 0.9 }));
    this.root.add(new THREE.Mesh(this.geo(boxesGeometry(CITY, 12)), town));
    const towerTex = this.tex(windowTexture());
    towerTex.repeat.set(Math.round((TOWER.radius * 2 * Math.PI) / 12), Math.round((TOWER.top - STREET) / 12));
    const towerMat = this.mat(new THREE.MeshStandardMaterial({ map: towerTex, emissiveMap: towerTex, emissive: '#ffffff', emissiveIntensity: 0.8, roughness: 0.8 }));
    const tower = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(TOWER.radius * 0.8, TOWER.radius, TOWER.top - STREET, 28, 1)), towerMat);
    tower.position.set(TOWER.x, (TOWER.top + STREET) / 2, TOWER.z);
    const mast = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.4, 0.6, 14, 6)), steel);
    mast.position.set(TOWER.x, TOWER.top + 7, TOWER.z);
    const light = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.9, 12, 8)), this.beacon);
    light.position.set(TOWER.x, TOWER.top + 14.5, TOWER.z);
    this.root.add(tower, mast, light);

    // The barriers: a glowing stripe along each face, warning lights on its top corners
    for (const b of blocks) {
      if (!b.crash) continue;
      const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
      const s = new THREE.Mesh(this.geo(new THREE.BoxGeometry(w + 0.04, 0.12, d + 0.04)), stripe);
      s.position.set((b.min.x + b.max.x) / 2, b.max.y - 0.2, (b.min.z + b.max.z) / 2);
      this.root.add(s);
      const long = w > d;
      for (const k of [0.15, -0.15]) {
        const m = new THREE.Mesh(blink, this.blinks);
        m.position.set(long ? (k > 0 ? b.min.x + k : b.max.x + k) : (b.min.x + b.max.x) / 2, b.max.y + 0.07, long ? (b.min.z + b.max.z) / 2 : k > 0 ? b.min.z + k : b.max.z + k);
        this.root.add(m);
      }
    }

    // The hazards
    const carMat = this.mat(new THREE.MeshStandardMaterial({ color: '#4a2a30', roughness: 0.7, metalness: 0.4 }));
    const carGeo = this.geo(new THREE.BoxGeometry(HAZARD.trainHalf * 2, HAZARD.trainTall - 0.4, HAZARD.car));
    const lampGeo = this.geo(new THREE.CircleGeometry(0.35, 14));
    const beamGeo = this.geo(new THREE.ConeGeometry(2.4, 26, 16, 1, true));
    const beamMat = this.mat(new THREE.MeshBasicMaterial({ color: '#fff2c0', transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    const gateMat = this.mat(new THREE.MeshStandardMaterial({ color: '#e8a020', roughness: 0.5, metalness: 0.3, emissive: '#5a2a00' }));
    const laserMat = () => this.mat(new THREE.MeshBasicMaterial({ color: WARN, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    for (const h of hazards) {
      if (h.kind === 'train') {
        const cars: THREE.Group[] = [];
        for (let i = 0; i * (HAZARD.car + 1) < h.len - 1; i++) {
          const g = new THREE.Group();
          const body = new THREE.Mesh(carGeo, carMat);
          body.position.y = (HAZARD.trainTall - 0.4) / 2 - 0.2;
          g.add(body);
          if (i === 0) {
            // The front (toward you): two headlights and their beams
            for (const x of [-0.75, 0.75]) {
              const l = new THREE.Mesh(lampGeo, lampMat);
              l.position.set(x, 1.0, -HAZARD.car / 2 - 0.02);
              l.rotation.y = Math.PI;
              const cone = new THREE.Mesh(beamGeo, beamMat);
              cone.rotation.x = Math.PI / 2;
              cone.position.set(x, 1.0, -HAZARD.car / 2 - 13);
              g.add(l, cone);
            }
          }
          this.root.add(g);
          cars.push(g);
        }
        this.trains.push({ h, cars });
      } else if (h.kind === 'sweep') {
        const f = h.frame, y = f.at.y;
        const yaw = Math.atan2(-f.f.x, -f.f.z);
        // The gantry over all three, its legs either side
        const gantry = new THREE.Group();
        gantry.position.set(f.at.x, y, f.at.z);
        gantry.rotation.y = yaw;
        const span = h.reach * 2 + 6;
        const top = new THREE.Mesh(unit, steel);
        top.scale.set(span, 0.5, 0.6);
        top.position.set(h.centre, HAZARD.sweepTall + 1.2, 0);
        gantry.add(top);
        for (const x of [h.centre - span / 2, h.centre + span / 2]) {
          const leg = new THREE.Mesh(unit, steel);
          leg.scale.set(0.5, HAZARD.sweepTall + 1.2 - STREET + y, 0.5);
          leg.position.set(x, (HAZARD.sweepTall + 1.2 + STREET - y) / 2, 0);
          gantry.add(leg);
        }
        const gate = new THREE.Group();
        const panel = new THREE.Mesh(unit, gateMat);
        panel.scale.set(HAZARD.sweepHalf * 2, HAZARD.sweepTall, HAZARD.sweepDepth * 2);
        panel.position.y = HAZARD.sweepTall / 2;
        const band = new THREE.Mesh(unit, stripe);
        band.scale.set(HAZARD.sweepHalf * 2 + 0.05, 0.25, HAZARD.sweepDepth * 2 + 0.05);
        band.position.y = 1.3;
        const hanger = new THREE.Mesh(unit, steel);
        hanger.scale.set(0.3, 1.2, 0.3);
        hanger.position.y = HAZARD.sweepTall + 0.6;
        gate.add(panel, band, hanger);
        for (const x of [-HAZARD.sweepHalf + 0.15, HAZARD.sweepHalf - 0.15]) {
          const m = new THREE.Mesh(blink, this.blinks);
          m.position.set(x, HAZARD.sweepTall + 0.08, 0);
          gate.add(m);
        }
        gantry.add(gate);
        this.root.add(gantry);
        this.sweeps.push({ h, gate });
      } else if (h.kind === 'laser') {
        const f = h.frame;
        const g = new THREE.Group();
        g.position.set(f.at.x + f.r.x * h.lat, f.at.y, f.at.z + f.r.z * h.lat);
        g.rotation.y = Math.atan2(-f.f.x, -f.f.z);
        for (const x of [-HAZARD.laserHalf - 0.2, HAZARD.laserHalf + 0.2]) {
          const post = new THREE.Mesh(unit, steel);
          post.scale.set(0.3, HAZARD.laserHi + 0.4, 0.3);
          post.position.set(x, (HAZARD.laserHi + 0.4) / 2 - 0.3, 0);
          const eye = new THREE.Mesh(blink, this.blinks);
          eye.position.set(x, HAZARD.laserHi + 0.2, 0);
          g.add(post, eye);
        }
        const mat = laserMat();
        const beam = new THREE.Mesh(unit, mat);
        beam.scale.set(HAZARD.laserHalf * 2 + 0.4, HAZARD.laserHi - HAZARD.laserLo, 0.08);
        beam.position.y = (HAZARD.laserHi + HAZARD.laserLo) / 2;
        beam.renderOrder = 5;
        g.add(beam);
        this.root.add(g);
        this.lasers.push({ h, beam, mat });
      } else this.culls.push(h);
    }
  }

  /** Each frame: the lights blink; the hazards move (when each woke: the sim's); the culled rails flicker out. */
  sync(time: number, woke?: ReadonlyMap<RunHazard, number>, rails?: { show(r: Rail, on: boolean): void }): void {
    this.blinks.color.set(Math.sin(time * 7) > 0 ? WARN : '#5a1010');
    this.beacon.color.set(Math.sin(time * 2.5) > 0.3 ? WARN : '#3a0808');
    for (const { h, cars } of this.trains) {
      const head = trainHead(h, woke?.get(h), time);
      const at = head === null ? [] : trainCars(h, head);
      cars.forEach((c, i) => {
        const p = at[i];
        c.visible = !!p;
        if (!p) return;
        c.position.set(p.pos.x, p.pos.y, p.pos.z);
        // (it faces back down the rail, at you)
        c.rotation.set(0, Math.atan2(p.tan.x, p.tan.z), 0);
      });
    }
    for (const { h, gate } of this.sweeps) gate.position.x = sweepLat(h, time);
    for (const { h, beam, mat } of this.lasers) {
      const st = laserState(h, time);
      beam.visible = st !== 'off';
      mat.opacity = st === 'on' ? 0.85 : throb(time, 60) > 0 ? 0.35 : 0.05;
      beam.scale.z = st === 'on' ? 0.12 : 0.04;
    }
    if (rails) for (const h of this.culls) {
      const st = cullState(woke?.get(h), time);
      rails.show(h.rail, st === 'there' || (st === 'going' && Math.sin(time * 40) > -0.2));
    }
  }

  private instanced(g: THREE.BufferGeometry, m: THREE.Material, list: THREE.Matrix4[]): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(g, m, Math.max(1, list.length));
    list.forEach((x, i) => mesh.setMatrixAt(i, x));
    mesh.count = list.length;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    this.root.add(mesh);
    return mesh;
  }
  private geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }
  private mat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }
  private tex<T extends THREE.Texture>(t: T): T {
    this.texs.push(t);
    return t;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const t of this.texs) t.dispose();
  }
}

/** A chaser's bomb, coming down: a red ring on the rail where it'll burst, tightening as it falls. */
export class BlastMarks {
  private readonly rings: THREE.Mesh[] = [];
  private readonly geo = new THREE.RingGeometry(1.7, 2.4, 32);
  private readonly mat = new THREE.MeshBasicMaterial({ color: WARN, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });

  constructor(private readonly scene: THREE.Object3D) {}

  sync(marks: readonly { mark?: Vec3; life: number }[], time: number): void {
    const list = marks.filter((m) => m.mark);
    while (this.rings.length < list.length) {
      const r = new THREE.Mesh(this.geo, this.mat);
      r.rotation.x = -Math.PI / 2;
      r.renderOrder = 5;
      this.scene.add(r);
      this.rings.push(r);
    }
    this.rings.forEach((r, i) => {
      const m = list[i];
      r.visible = !!m;
      if (!m) return;
      r.position.set(m.mark!.x, m.mark!.y + 0.15, m.mark!.z);
      r.scale.setScalar(0.55 + Math.min(1, m.life) * 0.6 + Math.sin(time * 18) * 0.05);
    });
  }

  dispose(): void {
    for (const r of this.rings) r.removeFromParent();
    this.geo.dispose();
    this.mat.dispose();
  }
}
