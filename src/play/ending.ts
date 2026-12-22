// THE BACKS OF THINGS, played: how it all ends (docs/story.md). CULL's been seen, and out of its lens you walk into the white
// place where everything was drawn. There's a desk, and a page on it, and CULL stood there reading it. Turn it over. Then the
// credits: the whole world going by out of the Hauler's back door, for you to finish (src/game/credits.ts); a photograph; home.
// The story's in here, and what's where; the drawing's in src/render/credits.ts, and main.ts runs it.
import * as THREE from 'three';
import type { Dialogue } from '../dialogue';
import type { Hud } from '../hud';
import type { Sound } from '../audio';
import type { Particles } from '../render/effects';
import type { Sim } from '../game/sim';
import { LOOKABLE, PIECES, PLACE_COUNT, RIDE, createRide, outAt, seenBy, stepRide, type RideState } from '../game/credits';
import { DESK } from '../levels/finish';
import { DeskSet, LittleCull, RideMeshes, keepIn } from '../render/credits';
import { HaulerRig } from '../render/story';
import { DESK_LINES, LAST_NOTE, PHOTO_LINES, RIDE_LINES } from '../story/ending';

export interface EndingStage {
  root: THREE.Object3D;
  sim: Sim;
  dialogue: Dialogue;
  hud: Hud;
  sound: Sound;
  particles: Particles;
  /** Pip's about, or it's behind the camera. */
  pip(on: boolean): void;
  /** Everything white (0..1), over the picture. */
  white(k: number): void;
  /** The last note's been read. */
  noted(): void;
  /** Over: the last card's up (`photo`: what Pip took), then home. */
  card(photo: string, you: number, cull: number, all: number): void;
}

type Beat = 'desk' | 'flip' | 'yet' | 'leave' | 'ride' | 'pose' | 'snap' | 'away';
/** How long each of the ones that run themselves takes (s). */
export const TIMES = { flip: 3.4, leave: 2.2, snap: 1.4, ride: 1.2 };
const ease = (k: number) => { const c = Math.max(0, Math.min(1, k)); return c * c * (3 - 2 * c); };
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export class Ending {
  beat: Beat = 'desk';
  private t = 0;
  private clock = 0;
  private near = false;
  private take = false;
  private photo = '';
  private run = 0;
  private lastSeen = -9;
  ride: RideState | null = null;
  private readonly desk: DeskSet;
  private readonly things: RideMeshes;
  private readonly rig = new HaulerRig();
  private readonly cull = new LittleCull(true);
  /** Where the photograph's taken from, and at what. */
  private readonly from = v(0.1, 1.55, 13.4);
  private readonly at = v(0.1, 1.15, 8.8);

  constructor(private readonly s: EndingStage) {
    this.desk = new DeskSet(s.root);
    this.things = new RideMeshes(s.root);
    s.root.add(this.rig.root);
    this.rig.root.visible = false;
    this.rig.root.traverse((o) => { o.userData.alone = true; });
    this.rig.root.add(RideMeshes.ramp());
    this.cull.root.position.set(1.25, 0, 9.86);
    this.cull.root.rotation.y = Math.PI;
    this.cull.root.visible = false;
    s.root.add(this.cull.root);
    s.dialogue.radio(DESK_LINES.arrive);
  }

  /** Nothing's stepped: it's being shown to you. */
  get film(): boolean {
    return this.beat !== 'desk' && this.beat !== 'ride';
  }
  /** Everything's over but the card. */
  get over(): boolean {
    return this.beat === 'away';
  }

  /** The page's been touched. */
  read(): void {
    if (this.beat !== 'desk') return;
    this.s.dialogue.talk(DESK_LINES.page, () => {
      this.to('flip');
      // (Out of the way of it)
      const p = this.s.sim.player;
      p.pos = { x: DESK.x - 1.95, y: 0, z: DESK.z - 0.3 };
      p.vel = { x: 0, y: 0, z: 0 };
      p.yaw = -Math.PI / 2 - 0.2;
      this.s.sound.play('select', { volume: 0.4, rate: 0.6 });
    });
  }
  /** Straight to the photograph. */
  skip(): void {
    if (this.beat === 'ride') this.pose();
  }

  private to(b: Beat): void {
    this.beat = b;
    this.t = 0;
  }

  private board(): void {
    const { sim } = this.s, p = sim.player;
    this.to('ride');
    p.pos = { x: -0.4, y: 0, z: 8.7 };
    p.vel = { x: 0, y: 0, z: 0 };
    p.yaw = Math.PI;
    p.pitch = -0.05;
    this.desk.root.visible = false;
    this.rig.root.visible = this.cull.root.visible = true;
    this.ride = createRide();
  }

  private pose(): void {
    this.to('pose');
    this.s.pip(false);
    const p = this.s.sim.player;
    p.pos = { x: -0.45, y: 0, z: 9.1 };
    p.vel = { x: 0, y: 0, z: 0 };
    p.yaw = Math.PI;
    p.pitch = 0;
    this.s.dialogue.clear();
    this.s.dialogue.talk(PHOTO_LINES, () => {
      this.to('snap');
      this.take = true;
    });
  }

  /** What's been drawn this frame, if it's the photograph. (Just after it's drawn: it's gone by the next.) */
  shoot(canvas: HTMLCanvasElement): void {
    if (!this.take) return;
    this.take = false;
    const c = document.createElement('canvas'), w = canvas.width, h = canvas.height, side = Math.min(h, w) * 0.92;
    c.width = 480;
    c.height = 360;
    const sh = side * 0.75;
    c.getContext('2d')!.drawImage(canvas, (w - side) / 2, (h - sh) / 2, side, sh, 0, 0, 480, 360);
    this.photo = c.toDataURL('image/jpeg', 0.86);
    this.s.sound.synth('clang', { volume: 0.4, rate: 2.2 });
    this.s.sound.play('chargeShot', { volume: 0.25, rate: 2 });
  }

  update(dt: number, camera: THREE.Camera, fog: THREE.Fog | null): void {
    const { sim, sound, hud, dialogue } = this.s, p = sim.player;
    this.t += dt;
    this.clock += dt;
    if (this.beat === 'desk') {
      keepIn(p.pos, 'desk');
      // (Round the desk, not through it)
      const x = p.pos.x - DESK.x, z = p.pos.z - DESK.z;
      if (Math.abs(x) < 1.7 && Math.abs(z) < 1) { if (1.7 - Math.abs(x) < 1 - Math.abs(z)) p.pos.x = DESK.x + Math.sign(x || 1) * 1.7; else p.pos.z = DESK.z + Math.sign(z || 1); }
      if (!this.near && Math.hypot(x, z) < 7) {
        this.near = true;
        dialogue.radio(DESK_LINES.near, true);
      }
    } else if (this.beat === 'flip') {
      this.desk.flip = ease((this.t - 0.5) / 1.5);
      this.desk.on = ease((this.t - 1.9) / 0.25);
      this.desk.turned = ease((this.t - 2.1) / 1.2);
      if (this.t - dt < 1.9 && this.t >= 1.9) sound.synth('clang', { volume: 0.25, rate: 2.4 });
      if (this.t > TIMES.flip) {
        this.to('yet');
        dialogue.read(LAST_NOTE.title, LAST_NOTE.text, LAST_NOTE.foot, () => {
          this.s.noted();
          dialogue.talk(DESK_LINES.yet, () => {
            this.desk.takePencil();
            this.to('leave');
            sound.play('checkpoint', { volume: 0.6 });
          });
        });
      }
    } else if (this.beat === 'leave') {
      this.s.white(ease(this.t / 1.5));
      if (this.t > TIMES.leave) this.board();
    } else if (this.beat === 'ride') this.riding(dt);
    else if (this.beat === 'snap') {
      this.s.white(this.t < 0.06 ? 0 : Math.max(0, 1 - (this.t - 0.06) / 0.7));
      if (this.t > TIMES.snap) {
        this.to('away');
        this.s.card(this.photo, seenBy(this.ride!, 'you'), seenBy(this.ride!, 'cull'), LOOKABLE);
        sound.play('ready', { volume: 0.5 });
      }
    }
    const talking = dialogue.speaking === 'CULL', eye = camera.getWorldPosition(new THREE.Vector3());
    if (this.desk.root.visible) this.desk.update(this.clock, dt, eye, talking);
    if (this.ride) {
      const r = this.ride;
      if (this.beat !== 'ride') r.s = Math.min(r.s, PLACE_COUNT * RIDE.each - 48) + (this.beat === 'away' ? 0 : dt * RIDE.speed * 0.15);
      this.things.update(r, this.clock, dt, fog, this.beat !== 'ride');
      this.rig.cruise(dt, this.clock);
      // It looks at whatever it's looking at; or at you, when it's you it's talking to; or at the camera
      const at = this.beat !== 'ride' ? eye : talking ? v(p.pos.x, p.pos.y + 1.7, p.pos.z) : r.cullAt >= 0 && r.cullWait > 0.05 ? this.things.at(r.cullAt, r) : v(Math.sin(this.clock * 0.35) * 14, -3, 60);
      this.cull.look.copy(this.cull.root.worldToLocal(at)).y -= 1.1;
      this.cull.wide += (((this.beat !== 'ride' || r.place >= RIDE.cullFrom ? 1 : 0.2) - this.cull.wide) * Math.min(1, dt * 2));
      this.cull.update(this.clock, dt, talking);
      if (this.beat === 'ride') hud.setScore(`FINISHED ${seenBy(r, 'you')}${r.place >= RIDE.cullFrom ? ` · CULL ${seenBy(r, 'cull')}` : ''}`);
    }
  }

  private riding(dt: number): void {
    const { sim, sound, dialogue, particles, hud } = this.s, p = sim.player, r = this.ride!;
    if (this.t < TIMES.ride + dt) this.s.white(Math.max(0, 1 - this.t / TIMES.ride));
    keepIn(p.pos, 'deck');
    const c = Math.cos(p.pitch), look = { x: -Math.sin(p.yaw) * c, y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * c };
    for (const q of stepRide(r, dt, { x: p.pos.x, y: p.pos.y + 1.7, z: p.pos.z }, look, sim.shots.map((k) => k.pos))) {
      if (q.what === 'place') {
        const l = RIDE_LINES[q.i];
        if (l) dialogue.radio(l, true);
      } else if (q.what === 'end') return this.pose();
      else {
        const it = PIECES[q.i], at = this.things.at(q.i, r), you = q.by === 'you';
        // A tune, if you keep it going
        this.run = this.clock - this.lastSeen < 1.6 ? this.run + 1 : 0;
        this.lastSeen = this.clock;
        const step = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][this.run % 10];
        if (it.kind === 'words') sound.play('checkpoint', { volume: 0.4, rate: you ? 1 : 0.8 });
        sound.play('pickup', { volume: you ? 0.32 : 0.14, rate: 0.75 * 2 ** ((you ? step : -5) / 12) });
        particles.burst({ x: at.x, y: at.y, z: outAt(r, it) }, you ? ['#ffd23f', '#fff6d0', it.hue] : ['#ffffff', '#d8e8ff'], it.kind === 'words' ? 34 : 18, 5 + it.r * 0.6, 0.12, 0.9, 1);
        if (you && this.run === 9) hud.say('LOOK AT YOU GO', 1.4);
      }
    }
  }

  /** Where it's seen from, when it's being shown to you. Whether it was. */
  place(camera: THREE.PerspectiveCamera): boolean {
    if (!this.film) return false;
    const D = v(DESK.x, 0, DESK.z);
    if (this.beat === 'flip' || this.beat === 'yet' || this.beat === 'leave') {
      // Over the page, in on it as it comes up; and back, for the two of them, once there's a lamp on
      const back = this.beat === 'flip' ? ease((this.t - 1.9) / 1.3) : 1;
      camera.position.lerpVectors(D.clone().add(v(-0.1, 2.25, -1.5)), D.clone().add(v(-2.9, 1.9, -3.7)), back);
      camera.lookAt(D.clone().add(v(0, 1.15, -0.1)).lerp(D.clone().add(v(0.75, 1.15, -0.2)), back));
    } else if (this.beat === 'pose' || this.beat === 'snap') {
      const k = this.beat === 'pose' ? ease(this.t / 5) : 1;
      camera.position.copy(this.from).add(v(0, 0.2 * (1 - k), 2.6 * (1 - k)));
      camera.lookAt(this.at);
    } else {
      // Out, and up, and round: it goes on ahead, over all of it
      const k = ease(this.t / 9), a = Math.min(this.t, 60) * 0.02;
      camera.position.lerpVectors(this.from, v(Math.sin(0.5 + a) * 34, 13, Math.cos(0.5 + a) * 40), k);
      camera.lookAt(this.at.clone().lerp(v(0, 3.2, -4), k));
    }
    camera.updateMatrixWorld();
    return true;
  }

  dispose(): void {
    this.s.white(0);
    this.s.hud.setScore('');
  }
}
