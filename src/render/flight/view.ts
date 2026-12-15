// The flight, drawn (src/flight/flight.ts): its own scene (the course, its sky, the glider, the machines,
// SKYBOX), a camera that chases the glider and leans into its turns, the reticle down its line, and the
// sparks and bursts of what happens. The game (src/main.ts) steps the sim, plays the sounds and says the
// lines; this only shows it.
import * as THREE from 'three';
import { BOSS_D, LEGS, legAt, railPoint, railSlope, railX } from '../../flight/course';
import { type FlightEvent, type FlightSim, GLIDER } from '../../flight/flight';
import { ImpactFlashes, Particles } from '../effects';
import { CraftMeshes, ShotMeshes } from './craft';
import { GliderModel } from './glider';
import { LOOKS, SkyDome, blendLook } from './sky';
import { SkyboxMesh } from './skybox';
import { CourseScenery } from './world';

/** How far the sky takes to change, either side of a leg's start. */
const BLEND = 220;

const SPARKS: Record<string, string[]> = {
  dart: ['#ff3a5a', '#ffffff', '#ffb040', '#23252f'],
  kite: ['#ffb22a', '#ffffff', '#ff3a5a'],
  spinner: ['#e8eaf0', '#ff3a5a', '#ffffff'],
  pylon: ['#9aa0b0', '#ff3a5a', '#ffb040'],
  panel: ['#8cc8ff', '#ffffff', '#2f7fe0'],
};

export class FlightView {
  readonly scene = new THREE.Scene();
  private readonly world = new THREE.Group();
  private readonly sky: SkyDome;
  private readonly scenery: CourseScenery;
  private readonly glider: GliderModel;
  private readonly crafts: CraftMeshes;
  private readonly shots: ShotMeshes;
  private readonly skybox: SkyboxMesh;
  readonly particles: Particles;
  private readonly impacts: ImpactFlashes;
  private readonly sun = new THREE.DirectionalLight('#ffffff', 2);
  private readonly hemi = new THREE.HemisphereLight('#ffffff', '#444444', 1.2);
  private readonly fog = new THREE.Fog('#ffffff', 100, 400);
  private readonly reticle: THREE.LineLoop[] = [];
  private readonly reticleMat = new THREE.LineBasicMaterial({ color: '#7dffd8', transparent: true, opacity: 0.85, depthTest: false });
  private readonly lockMark: THREE.LineLoop;
  private readonly cam = new THREE.Vector3();
  private readonly you = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private placed = false;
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
    this.particles = new Particles(this.scene);
    this.impacts = new ImpactFlashes(this.scene, 24);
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
  }

  /** What happened this step, to see. */
  events(events: readonly FlightEvent[], sim: FlightSim): void {
    for (const e of events) {
      switch (e.type) {
        case 'fire':
          this.fired = sim.glider.wing;
          break;
        case 'craftKilled':
          this.particles.burst(e.at, SPARKS[e.kind], e.kind === 'panel' ? 40 : 26, 14, 0.35, 0.9, 4);
          this.impacts.spawn(e.at, '#ffb040');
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
        case 'boom':
          this.particles.burst(e.at, ['#ffb040', '#ffffff', '#ffe090', '#ff6a20'], 40, 16, 0.4, 0.8, 0);
          this.impacts.spawn(e.at, '#ffb040');
          this.shake = Math.max(this.shake, 0.15);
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
        case 'horizonHit':
          this.shake = Math.max(this.shake, 0.5);
          break;
      }
    }
  }

  /** Draws a frame: places everything, the camera last. */
  frame(sim: FlightSim, dt: number, time: number, camera: THREE.PerspectiveCamera): void {
    const g = sim.glider;
    const at = sim.gliderPos();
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
    this.sun.position.set(at.x + 80, at.y + 160, at.z + 60);
    this.sun.target.position.copy(at);
    this.hemi.color.copy(look.sky);
    this.hemi.groundColor.copy(look.ground);
    this.scene.background = look.fog;
    // The glider
    const slope = railSlope(g.d);
    const spin = g.roll > 0 ? g.rollDir * -(1 - g.roll / GLIDER.roll.time) * Math.PI * 2 : 0;
    this.glider.update(dt, {
      pos: at,
      yaw: -Math.atan(slope) - g.vx * 0.012,
      bank: -(g.vx / GLIDER.steer.x) * 0.7 + spin,
      pitch: (g.vy / GLIDER.steer.y) * 0.28,
      thrust: g.thrust,
      shown: g.crashed > 0 ? g.crashed < 1.2 : g.invuln <= 0 || Math.floor(time * 16) % 2 === 0,
      crashed: g.crashed,
      fired: this.fired,
    });
    this.fired = 0;
    // The rest
    this.scenery.update(time, g.d, sim.rings);
    this.crafts.sync(sim.crafts, this.you.set(at.x, at.y, at.z), time, dt);
    this.shots.sync(sim, time);
    this.skybox.sync(sim.boss, time);
    this.particles.update(dt);
    this.impacts.update(dt);
    // The camera: behind and above, leaning into the turns; back a way boosting, in braking
    if (g.crashed <= 0) this.camD = g.d;
    const back = g.thrust > 0 ? 14 : g.thrust < 0 ? 8.5 : 11;
    const cd = this.camD - back;
    const want = new THREE.Vector3(railX(cd) + g.x * 0.8, g.y * 0.85 + 3.6, -cd);
    const lookAt = new THREE.Vector3(railX(this.camD + 30) + g.x * 0.9, g.y * 0.9 + 1.2, -(this.camD + 30));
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
      const s = this.shake * 0.5;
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
    if (camera.far < 600) {
      camera.far = 600;
      camera.updateProjectionMatrix();
    }
    this.sky.set(look, camera.position);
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
    // The Ultra Blast's lock: a turning diamond on what it'd go for
    const target = g.blastWait <= 0 && g.crashed <= 0 ? sim.lockOn() : null;
    const where = target ? sim.targets().find((t) => JSON.stringify(t.target) === JSON.stringify(target))?.pos : null;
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
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
    });
  }
}
