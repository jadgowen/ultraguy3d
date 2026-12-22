// The flight, drawn (src/flight/flight.ts): its own scene (the course, its sky, the glider, the machines,
// SKYBOX), a camera that chases the glider and leans into its turns, the reticle down its line, and the
// sparks and bursts of what happens. The game (src/main.ts) steps the sim, plays the sounds and says the
// lines; this only shows it.
import * as THREE from 'three';
import { BOSS_D, LEGS, legAt, railPoint, railSlope, railX } from '../../flight/course';
import { type FlightEvent, type FlightSim, GLIDER, LOCK, type Target } from '../../flight/flight';
import { AMBUSH } from '../../flight/ambush';
import { SKYBOX } from '../../flight/skybox';
import { CullMesh } from '../cull';
import { ImpactFlashes, Particles } from '../effects';
import { CraftMeshes, ShotMeshes } from './craft';
import { GliderModel } from './glider';
import { LOOKS, SkyDome, blendLook } from './sky';
import { SkyboxMesh } from './skybox';
import { CourseScenery, shipFire } from './world';
import { beat, calm } from '../calm';

/** How far the sky takes to change, either side of a leg's start. */
const BLEND = 220;

const SPARKS: Record<string, string[]> = {
  dart: ['#ff3a5a', '#ffffff', '#ffb040', '#23252f'],
  kite: ['#ffb22a', '#ffffff', '#ff3a5a'],
  spinner: ['#e8eaf0', '#ff3a5a', '#ffffff'],
  pylon: ['#9aa0b0', '#ff3a5a', '#ffb040'],
  panel: ['#8cc8ff', '#ffffff', '#2f7fe0'],
  strip: ['#3cf0ff', '#ff6ad8', '#ffffff'],
  seeker: ['#ff3a3a', '#ffb040', '#23252f', '#ffffff'],
  carrier: ['#ffb040', '#8ad8ff', '#4a4f60', '#ffffff', '#ff3a5a'],
  heart: ['#ffb040', '#ffffff', '#ff6a20', '#ff3a5a'],
};

const sameTarget = (a: Target, b: Target): boolean =>
  a.kind === b.kind && (a.kind === 'craft' ? a.id === (b as { id: number }).id : a.kind === 'tile' ? a.i === (b as { i: number }).i : true);

/** Trails off the glider's engines: a ribbon of the last few places each nozzle was, fading. */
class Trail {
  readonly mesh: THREE.Mesh;
  private readonly pts: THREE.Vector3[] = [];
  private readonly pos: Float32Array;
  private readonly alpha: Float32Array;
  private readonly geo = new THREE.BufferGeometry();
  constructor(parent: THREE.Object3D, private readonly n: number, color: string) {
    this.pos = new Float32Array(n * 2 * 3);
    this.alpha = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) this.pts.push(new THREE.Vector3());
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    this.geo.setIndex(idx);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { color: { value: new THREE.Color(color) }, strength: { value: 1 } },
      vertexShader: 'attribute float alpha; varying float vA; void main() { vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 color; uniform float strength; varying float vA; void main() { gl_FragColor = vec4(color * strength, vA * strength); }',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }
  reset(at: THREE.Vector3): void {
    for (const p of this.pts) p.copy(at);
  }
  push(at: THREE.Vector3, width: number, strength: number): void {
    const last = this.pts.pop()!;
    this.pts.unshift(last.copy(at));
    for (let i = 0; i < this.n; i++) {
      const p = this.pts[i], w = width * (1 - i / this.n);
      this.pos.set([p.x, p.y + w, p.z, p.x, p.y - w, p.z], i * 6);
      const a = (1 - i / this.n) ** 1.5;
      this.alpha[i * 2] = this.alpha[i * 2 + 1] = a;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.alpha.needsUpdate = true;
    (this.mesh.material as THREE.ShaderMaterial).uniforms.strength.value = strength;
  }
}

export class FlightView {
  readonly scene = new THREE.Scene();
  private readonly world = new THREE.Group();
  private readonly sky: SkyDome;
  private readonly scenery: CourseScenery;
  private readonly glider: GliderModel;
  private readonly crafts: CraftMeshes;
  private readonly shots: ShotMeshes;
  private readonly skybox: SkyboxMesh;
  /** CULL, at the end (his ambush), and his viewfinder closing round you. */
  private readonly cull: CullMesh;
  private readonly finder: THREE.LineSegments;
  private readonly finderMat = new THREE.LineBasicMaterial({ color: '#ff3a3a', transparent: true, opacity: 0, depthTest: false });
  private cullShown = 0;
  readonly particles: Particles;
  private readonly impacts: ImpactFlashes;
  private readonly sun = new THREE.DirectionalLight('#ffffff', 2);
  private readonly hemi = new THREE.HemisphereLight('#ffffff', '#444444', 1.2);
  private readonly fog = new THREE.Fog('#ffffff', 100, 400);
  private readonly reticle: THREE.LineLoop[] = [];
  private readonly reticleMat = new THREE.LineBasicMaterial({ color: '#7dffd8', transparent: true, opacity: 0.85, depthTest: false });
  private readonly lockMark: THREE.LineLoop;
  /** Lock-on: a red bracket on each painted target, snapping in as it's painted (when, for each). */
  private readonly paintMarks: THREE.LineSegments[] = [];
  private readonly paintMat = new THREE.LineBasicMaterial({ color: '#ff4a6a', depthTest: false, transparent: true });
  private readonly paintedAt: number[] = [];
  private clock = 0;
  /** A near miss: the speed lines flash (1, fading). */
  private nearK = 0;
  private readonly trails: Trail[];
  private readonly eng = [new THREE.Vector3(), new THREE.Vector3()];
  private trailsSet = false;
  /** Speed lines streaking past, boosting. */
  private readonly streaks: THREE.InstancedMesh;
  private readonly streakMat = new THREE.MeshBasicMaterial({ color: '#e8fff8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  private readonly streakAt: { a: number; r: number; z: number }[] = [];
  private boostK = 0;
  private readonly m4 = new THREE.Matrix4();
  private readonly q4 = new THREE.Quaternion();
  private readonly v4 = new THREE.Vector3();
  private readonly one = new THREE.Vector3(1, 1, 1);
  private readonly want = new THREE.Vector3();
  private readonly lookAtV = new THREE.Vector3();
  private readonly cam = new THREE.Vector3();
  private readonly you = new THREE.Vector3();
  private readonly here = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private placed = false;
  private env: THREE.WebGLRenderTarget | null = null;
  private shake = 0;
  private fired = 0;
  /** The camera's d, held still while you crash. */
  private camD = 0;

  constructor() {
    this.scene.add(this.world);
    this.scene.fog = this.fog;
    this.scene.add(this.sun, this.sun.target, this.hemi);
    this.sky = new SkyDome(this.scene);
    this.scenery = new CourseScenery(this.world);
    this.glider = new GliderModel(this.world);
    this.crafts = new CraftMeshes(this.world);
    this.shots = new ShotMeshes(this.world);
    this.skybox = new SkyboxMesh(this.world);
    this.cull = new CullMesh(this.world);
    // A camera's viewfinder: four corner brackets
    const fp: THREE.Vector3[] = [];
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      fp.push(new THREE.Vector3(sx, sy, 0), new THREE.Vector3(sx * 0.6, sy, 0));
      fp.push(new THREE.Vector3(sx, sy, 0), new THREE.Vector3(sx, sy * 0.6, 0));
    }
    this.finder = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(fp), this.finderMat);
    this.finder.renderOrder = 11;
    this.finder.visible = false;
    this.scene.add(this.finder);
    this.particles = new Particles(this.scene);
    this.impacts = new ImpactFlashes(this.scene, 24);
    this.trails = [new Trail(this.world, 7, '#5ef0c8'), new Trail(this.world, 7, '#5ef0c8')];
    this.streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 7), this.streakMat, 48);
    this.streaks.frustumCulled = false;
    for (let i = 0; i < 48; i++) this.streakAt.push({ a: Math.random() * Math.PI * 2, r: 5 + Math.random() * 9, z: Math.random() * 90 });
    this.scene.add(this.streaks);
    // The reticle: two squares down the line, a near one and a far one
    for (const size of [1.1, 1.7]) {
      const s = size;
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-s, -s, 0), new THREE.Vector3(s, -s, 0), new THREE.Vector3(s, s, 0), new THREE.Vector3(-s, s, 0)]);
      const loop = new THREE.LineLoop(g, this.reticleMat);
      loop.renderOrder = 10;
      this.scene.add(loop);
      this.reticle.push(loop);
    }
    const d = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -3, 0), new THREE.Vector3(3, 0, 0), new THREE.Vector3(0, 3, 0), new THREE.Vector3(-3, 0, 0)]);
    this.lockMark = new THREE.LineLoop(d, new THREE.LineBasicMaterial({ color: '#ffb040', depthTest: false, transparent: true }));
    this.lockMark.renderOrder = 10;
    this.scene.add(this.lockMark);
    // The lock-on's brackets: four corners, like the reticle's but red
    const bp: THREE.Vector3[] = [];
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      bp.push(new THREE.Vector3(sx * 2.2, sy * 2.2, 0), new THREE.Vector3(sx * 1.2, sy * 2.2, 0));
      bp.push(new THREE.Vector3(sx * 2.2, sy * 2.2, 0), new THREE.Vector3(sx * 2.2, sy * 1.2, 0));
    }
    const bg = new THREE.BufferGeometry().setFromPoints(bp);
    for (let i = 0; i < LOCK.max; i++) {
      const m = new THREE.LineSegments(bg, this.paintMat);
      m.renderOrder = 11;
      m.visible = false;
      this.scene.add(m);
      this.paintMarks.push(m);
      this.paintedAt.push(-9);
    }
  }

  /** What happened this step, to see. */
  events(events: readonly FlightEvent[], sim: FlightSim): void {
    for (const e of events) {
      switch (e.type) {
        case 'fire':
          this.fired = sim.glider.wing;
          break;
        case 'craftKilled':
          if (e.kind === 'carrier' || e.kind === 'heart') {
            for (let i = 0; i < 3; i++) this.particles.burst(e.at, SPARKS[e.kind], 40, 10 + i * 8, 0.5, 1.4, 2);
            this.shake = Math.max(this.shake, 0.5);
          } else this.particles.burst(e.at, SPARKS[e.kind], e.kind === 'panel' ? 40 : 26, 14, 0.35, 0.9, 4);
          this.impacts.spawn(e.at, '#ffb040');
          break;
        case 'shipDown':
          this.shake = 1;
          break;
        case 'guns':
          this.particles.burst(sim.gliderPos(), ['#ffffff', '#ffd060', '#7dffd8'], 34, 9, 0.18, 0.7, 0);
          break;
        case 'stripClear':
          this.particles.burst(e.at, ['#3cf0ff', '#ff6ad8', '#ffffff', '#ffe060'], 50, 18, 0.4, 1.1, 0);
          break;
        case 'swatted':
          this.impacts.spawn(e.at, '#9fffe8');
          this.particles.burst(e.at, ['#9fffe8', '#ffffff', '#ff3a3a'], 18, 12, 0.2, 0.6, 2);
          break;
        case 'launch':
          this.particles.burst(e.at, ['#ffb040', '#ffffff'], 12, 6, 0.15, 0.4, 0);
          break;
        case 'sunOut': {
          const b = sim.boss!;
          const at = railPoint(b.d, b.ox + b.core.x, b.oy + b.core.y);
          for (let i = 0; i < 3; i++) this.particles.burst(at, ['#ffd060', '#ffffff', '#ff9a20'], 50, 14 + i * 8, 0.8, 1.6, 0);
          this.shake = Math.max(this.shake, 0.7);
          break;
        }
        case 'netRush':
          this.shake = Math.max(this.shake, 0.25);
          break;
        case 'netPast':
          this.shake = Math.max(this.shake, e.hit ? 0.8 : 0.35);
          break;
        case 'craftHit':
        case 'bossHit':
          this.impacts.spawn(e.at, '#7dffd8');
          break;
        case 'clank':
        case 'shotSolid':
          this.particles.burst(e.at, ['#ffffff', '#c8d0e0'], 4, 6, 0.12, 0.3, 0);
          break;
        case 'deflect':
          this.impacts.spawn(e.at, '#9fffe8');
          break;
        case 'lock':
          this.paintedAt[e.n - 1] = this.clock;
          this.impacts.spawn(e.at, '#ff4a6a');
          break;
        case 'volley':
          this.particles.burst(e.at, ['#ffffff', '#ffd0a0', '#ff4a6a'], 10 + e.n * 3, 8, 0.15, 0.4, 0);
          this.shake = Math.max(this.shake, 0.12 + e.n * 0.03);
          break;
        case 'nearMiss':
          this.nearK = 1;
          this.particles.burst(e.at, ['#ffffff', '#9fffe8', '#5ef0c8'], 18, 12, 0.1, 0.35, 0);
          this.shake = Math.max(this.shake, 0.12);
          break;
        case 'boom':
          if (e.small) {
            this.particles.burst(e.at, ['#ffb040', '#ffffff', '#ff4a6a'], 26, 14, 0.4, 0.6, 0);
            this.impacts.spawn(e.at, '#ffb040');
            this.shake = Math.max(this.shake, 0.1);
            break;
          }
          this.particles.burst(e.at, ['#ffb040', '#ffffff', '#ffe090', '#ff6a20'], 70, 26, 0.6, 1.1, 0);
          this.particles.burst(e.at, ['#ff6a20', '#5a3a30', '#ffd060'], 30, 10, 0.9, 1.8, -2);
          this.impacts.spawn(e.at, '#ffb040');
          this.shake = Math.max(this.shake, 0.3);
          break;
        case 'hurt':
          this.shake = Math.max(this.shake, 0.35);
          this.particles.burst(sim.gliderPos(), ['#ff6a20', '#ffffff', '#f28c28'], 10, 8, 0.18, 0.5, 4);
          break;
        case 'scrape':
          this.particles.burst(e.at, ['#ffe090', '#ffffff'], 14, 10, 0.12, 0.4, 6);
          break;
        case 'ring':
          this.particles.burst(e.at, ['#5ef0c8', '#ffffff', '#c8fff0'], 30, 9, 0.2, 0.7, 0);
          break;
        case 'crashed':
          this.particles.burst(e.at, ['#ff6a20', '#ffb040', '#ffffff', '#2b2540'], 60, 16, 0.5, 1.4, 6);
          this.shake = 0.8;
          break;
        case 'tileBroken': {
          const b = sim.boss!;
          const step = 26 / 3;
          const at = railPoint(b.d - 13, b.ox + ((e.i % 3) - 1) * step, b.oy + (1 - Math.floor(e.i / 3)) * step);
          this.particles.burst(at, ['#8cc8ff', '#ffffff', '#ff3a5a', '#2f7fe0'], 50, 18, 0.6, 1.2, 4);
          this.shake = Math.max(this.shake, 0.3);
          break;
        }
        case 'faceFalls':
          this.shake = Math.max(this.shake, 0.6);
          break;
        case 'skyboxDown':
          this.shake = 1;
          break;
        case 'skyboxGone': {
          const b = sim.boss!;
          const at = railPoint(b.d, b.ox, b.oy);
          for (let i = 0; i < 4; i++) this.particles.burst(at, ['#8cc8ff', '#ffffff', '#2f7fe0', '#ffd060', '#141a48'], 50, 30, 1.2, 2.2, 0);
          this.shake = 1;
          break;
        }
        case 'cullArrives':
          this.particles.burst(e.at, ['#ffffff', '#1a1a22', '#ff3a3a'], 40, 14, 0.5, 0.9, 0);
          this.impacts.spawn(e.at, '#ffffff');
          break;
        case 'cullBlink':
          // Gone: a flat white flash, an empty frame where he was
          this.particles.burst(e.at, ['#ffffff', '#1a1a22'], e.hit ? 30 : 18, 10, 0.4, 0.6, 0);
          this.impacts.spawn(e.at, e.hit ? '#ffffff' : '#9a9aa8');
          break;
        case 'cullFire':
          this.impacts.spawn(e.at, '#ff3a3a');
          break;
        case 'shotDown':
          for (let i = 0; i < 3; i++) this.particles.burst(e.at, ['#ff6a20', '#ffb040', '#ffffff', '#1a1a22', '#ff3a3a'], 60, 14 + i * 8, 0.6, 1.8, 6);
          this.impacts.spawn(e.at, '#ffffff');
          this.shake = 1.2;
          break;
        case 'horizonHit':
          this.shake = Math.max(this.shake, 0.5);
          break;
      }
    }
  }

  /**
   * Makes every material's shaders now (the machines, SKYBOX in all its looks, the effects), so nothing
   * stutters the first time it shows.
   */
  warm(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera): void {
    const kinds = ['dart', 'kite', 'spinner', 'pylon', 'panel', 'strip', 'seeker', 'carrier', 'heart'] as const;
    const roots = this.crafts.warm(kinds);
    for (const r of roots) this.world.add(r);
    const shown: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (!o.visible) {
        shown.push(o);
        o.visible = true;
      }
    });
    // Something for all that metal to reflect: its own sky
    const only = new THREE.Scene(), was = this.sky.root.parent!, pmrem = new THREE.PMREMGenerator(renderer);
    only.add(this.sky.root);
    this.sky.set(blendLook(LOOKS.coast, LOOKS.coast, 0), new THREE.Vector3());
    this.env ??= pmrem.fromScene(only, 0.02, 1, 900);
    pmrem.dispose();
    was.add(this.sky.root);
    this.scene.environment = this.env.texture;
    this.scene.environmentIntensity = 0.45;
    renderer.compile(this.scene, camera);
    for (const o of shown) o.visible = false;
    for (const r of roots) this.world.remove(r);
  }

  /**
   * Draws a frame: places everything, the camera last. `ahead`: seconds since the sim's last step; what
   * moves is drawn where it'll be by now, so it glides however the steps and frames fall.
   */
  frame(sim: FlightSim, dt: number, time: number, camera: THREE.PerspectiveCamera, ahead = 0): void {
    const g = sim.glider;
    const flying = g.crashed <= 0 && ahead > 0;
    const shownD = flying ? g.d + g.speed * ahead : g.d;
    const sx = flying ? Math.max(-16, Math.min(16, g.x + g.vx * ahead)) : g.x;
    const sy = flying ? Math.max(3, Math.min(24, g.y + g.vy * ahead)) : g.y;
    const at = railPoint(shownD, sx, sy);
    // The sky, leg to leg
    const leg = legAt(g.d);
    const i = LEGS.findIndex((l) => l.id === leg.id);
    const next = LEGS[i + 1];
    const k = next ? Math.max(0, Math.min(1, (g.d - (next.d - BLEND)) / BLEND)) : 0;
    const look = blendLook(LOOKS[leg.id], LOOKS[next?.id ?? leg.id], k * k * (3 - 2 * k));
    this.fog.color.copy(look.fog);
    this.fog.near = look.near;
    this.fog.far = look.far;
    this.sun.color.copy(look.sun);
    this.sun.intensity = look.sunI;
    // (off the coast it's where you can see it, more or less: round to the side, so what faces you is lit)
    this.sun.position.set(at.x + 130, at.y + 110, at.z + 40);
    this.sun.target.position.copy(at);
    this.hemi.color.copy(look.sky);
    this.hemi.groundColor.copy(look.ground);
    this.scene.background = look.fog;
    this.scene.environmentIntensity = 0.45 * (1 - 0.6 * look.stars);
    // The glider
    const slope = railSlope(g.d);
    const spin = g.roll > 0 ? g.rollDir * -(1 - g.roll / GLIDER.roll.time) * Math.PI * 2 : 0;
    this.glider.update(dt, {
      pos: at,
      yaw: -Math.atan(slope) - g.vx * 0.012,
      bank: -(g.vx / GLIDER.steer.x) * 0.7 + spin,
      pitch: (g.vy / GLIDER.steer.y) * 0.28,
      thrust: g.thrust,
      shown: g.crashed > 0 ? g.crashed < 1.2 : g.invuln <= 0 || beat(time, 16) % 2 === 0,
      crashed: g.crashed,
      fired: this.fired,
    });
    this.fired = 0;
    // The rest
    const sunk = sim.shipDown === null ? -1 : sim.time + ahead - sim.shipDown;
    this.scenery.update(time, shownD, sim.rings, sim.time + ahead, this.fog, this.here.set(at.x, at.y, at.z), sunk);
    // The Collector going down: fires all along it, and what it had aboard blown out into the sky
    if (sunk >= 0 && sunk < 9 && dt > 0 && Math.random() < dt * 9) {
      const f = shipFire(Math.random, sunk);
      this.particles.burst(f, ['#ff6a20', '#ffb040', '#ffffff', '#3a3440'], 26, 20, 1.3, 1.6, 3);
      this.impacts.spawn(f, '#ffb040');
      this.shake = Math.max(this.shake, 0.18);
    }
    this.crafts.sync(sim.crafts, this.you.set(at.x, at.y, at.z), time, dt, ahead);
    this.shots.sync(sim, time, ahead);
    const b = sim.boss;
    // (How fast it closes on you, on top of keeping pace: coming in, rushing you, back ahead after)
    const closing = !b ? 0 : b.phase === 'approach' ? SKYBOX.closing : b.phase === 'net' && b.net.rush === 'rush' ? SKYBOX.net.rush.speed : b.phase === 'net' && b.net.rush === 'back' && b.ahead > SKYBOX.ahead[1] ? SKYBOX.net.rush.closing : 0;
    const bossShift = flying ? (g.speed - closing) * ahead : 0;
    this.skybox.sync(b, time, bossShift, SKYBOX.line.speed * ahead);
    // CULL's ambush: him, big, ahead; and his viewfinder round you
    const am = sim.ambush;
    const cullUp = !!am?.arrived && am.down <= 0;
    this.cullShown += ((cullUp && am!.cull.shown >= 1 ? 1 : 0) - this.cullShown) * Math.min(1, dt * (am && am.cull.shown >= 1 ? 14 : 30));
    if (am?.arrived && this.cullShown > 0.01) {
      const c = sim.cullAt();
      c.z -= flying ? g.speed * ahead : 0;
      const ch = am.select >= 0 ? am.select : am.cull.fireWait < 0.35 ? 1 - am.cull.fireWait / 0.35 : 0;
      this.cull.stage(c, at, AMBUSH.size, this.cullShown, ch, time);
    } else this.cull.stage(at, at, 1, 0, 0, time);
    this.finder.visible = !!am && am.select >= 0 && am.down <= 0;
    if (this.finder.visible) {
      const k = am!.select;
      const shut = k * k;
      this.finder.position.set(at.x, at.y, at.z);
      this.finder.quaternion.copy(camera.quaternion);
      this.finder.scale.setScalar(14 - 11.5 * shut);
      this.finderMat.opacity = k > 0.85 ? (beat(time, 16) % 2 ? 1 : 0.3) : 0.5 + 0.5 * k;
    }
    // The engines' trails: long and bright boosting, short braking
    this.glider.engines(this.eng[0], this.eng[1]);
    if (!this.trailsSet || g.crashed > 0) {
      for (let i = 0; i < 2; i++) this.trails[i].reset(this.eng[i]);
      this.trailsSet = g.crashed <= 0;
    }
    const tw = g.thrust > 0 ? 0.32 : g.thrust < 0 ? 0.12 : 0.2;
    for (let i = 0; i < 2; i++) this.trails[i].push(this.eng[i], tw, g.crashed > 0 ? 0 : g.thrust > 0 ? 1 : 0.55);
    // Speed lines, boosting
    this.boostK += ((g.thrust > 0 && g.crashed <= 0 ? 1 : 0) - this.boostK) * Math.min(1, dt * 6);
    this.nearK = Math.max(0, this.nearK - dt * 3);
    this.streakMat.opacity = Math.max(this.boostK * 0.55, this.nearK * 0.8);
    this.streaks.visible = this.boostK > 0.02 || this.nearK > 0.02;
    if (this.streaks.visible) {
      this.streakAt.forEach((st, i) => {
        st.z -= dt * g.speed * 1.4;
        if (st.z < -12) [st.z, st.a, st.r] = [80 + Math.random() * 20, Math.random() * Math.PI * 2, 5 + Math.random() * 9];
        const d = shownD + st.z;
        this.m4.compose(this.v4.set(railX(d) + sx + Math.cos(st.a) * st.r, sy + Math.sin(st.a) * st.r, -d), this.q4.identity(), this.one);
        this.streaks.setMatrixAt(i, this.m4);
      });
      this.streaks.instanceMatrix.needsUpdate = true;
    }
    this.particles.update(dt);
    this.impacts.update(dt);
    // The camera: behind and above, leaning into the turns; back a way boosting, in braking
    if (g.crashed <= 0) this.camD = shownD;
    const back = g.thrust > 0 ? 14 : g.thrust < 0 ? 8.5 : 11;
    const cd = this.camD - back;
    const want = this.want.set(railX(cd) + sx * 0.8, sy * 0.85 + 3.6, -cd);
    const lookAt = this.lookAtV.set(railX(this.camD + 30) + sx * 0.9, sy * 0.9 + 1.2, -(this.camD + 30));
    if (g.crashed > 0) lookAt.set(at.x, at.y, at.z);
    if (!this.placed) {
      this.cam.copy(want);
      this.look.copy(lookAt);
      this.placed = true;
    }
    const kc = Math.min(1, dt * 7);
    this.cam.lerp(want, kc);
    // Along the rail, no lag (it'd fall behind at speed)
    this.cam.z = want.z;
    this.look.lerp(lookAt, Math.min(1, dt * 10));
    camera.position.copy(this.cam);
    if (this.shake > 0) {
      const s = this.shake * 0.5 * calm.shake;
      camera.position.x += (Math.random() - 0.5) * s;
      camera.position.y += (Math.random() - 0.5) * s;
      this.shake = Math.max(0, this.shake - dt * 1.6);
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(this.look);
    camera.rotateZ(-(g.vx / GLIDER.steer.x) * 0.12);
    const fov = g.thrust > 0 ? 78 : g.thrust < 0 ? 64 : 70;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * Math.min(1, dt * 5);
      camera.updateProjectionMatrix();
    }
    if (camera.far < 700) {
      camera.far = 700;
      camera.updateProjectionMatrix();
    }
    this.sky.set(look, camera.position, shownD, time);
    // The reticle: down the lasers' line; red when it's on something
    const aim = sim.aim();
    const nose = sim.nose();
    const locked = aim.x !== nose.x || aim.y !== nose.y;
    this.reticleMat.color.set(locked ? '#ff6a6a' : '#7dffd8');
    this.reticle.forEach((r, n) => {
      const far = n === 0 ? 22 : 44;
      r.position.set(at.x + aim.x * far, at.y + aim.y * far, at.z + aim.z * far);
      r.quaternion.copy(camera.quaternion);
      r.visible = g.crashed <= 0 && !sim.won;
    });
    // Lock-on: a bracket on each painted target, snapping in from wide; the volley's missiles trailing smoke
    this.clock = time;
    const painted = sim.lockedAt();
    this.paintMarks.forEach((m, i) => {
      const p = painted[i];
      m.visible = !!p && g.crashed <= 0;
      if (!p) return;
      const k = Math.min(1, (time - this.paintedAt[i]) / 0.12);
      m.position.set(p.x, p.y, p.z);
      m.quaternion.copy(camera.quaternion);
      // (the same size on screen however far off: about a fortieth of the distance)
      const far = Math.max(1, camera.position.distanceTo(m.position) / 40);
      m.scale.setScalar(far * (1 + (1 - k) * 1.6 + Math.sin(time * 14 + i) * 0.05));
    });
    for (const ms of sim.missiles) if (ms.small && Math.random() < 0.6) this.particles.burst(ms.pos, ['#ffffff', '#ffd0a0', '#c8c8d0'], 1, 1.2, 0.3, 0.4, 0);
    // The Ultra Blast's lock: a turning diamond on what it'd go for (not while painting)
    const target = g.blastWait <= 0 && g.crashed <= 0 && !sim.painting ? sim.lockOn() : null;
    const where = target ? sim.targets().find((t) => sameTarget(t.target, target))?.pos : null;
    this.lockMark.visible = !!where;
    if (where) {
      this.lockMark.position.set(where.x, where.y, where.z);
      this.lockMark.quaternion.copy(camera.quaternion);
      this.lockMark.rotateZ(time * 3);
      this.lockMark.scale.setScalar(1 + Math.sin(time * 10) * 0.1);
    }
  }

  /** How far along the boss's leg you are (for the music and lines). */
  static nearBoss(d: number): boolean {
    return d >= BOSS_D - 200;
  }

  dispose(): void {
    this.env?.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
    });
  }
}
