// Loads each model the way the game does (three.js's GLTFLoader) and drives it through HeroRig: every
// bone the game uses is found, every clip plays, and the cannon arm ends up pointing where he aims.
// tests/models.test.ts checks the file; this checks the game can actually use it.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { HeroRig, type RigPose } from '../src/render/animator';
import { BONES } from '../src/render/modelContract';

const DIRS = [join(__dirname, '../public/models'), join(__dirname, '../art/models'), ...(process.env.MODELS_DIR ? [process.env.MODELS_DIR] : [])];
const files = DIRS.flatMap((d) => {
  try {
    return readdirSync(d).filter((f) => f.endsWith('.glb')).map((f) => join(d, f));
  } catch {
    return [];
  }
});

function load(path: string) {
  const buf = readFileSync(path);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new GLTFLoader().parseAsync(ab, '');
}

const pose = (over: Partial<RigPose> = {}): RigPose => ({
  pos: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, speed: 0, grounded: true, vy: 0, sliding: false, down: false,
  chargeLevel: 0, charge: 0, time: 0, ...over,
});

describe.each(files)('the game playing %s', (path) => {
  it('finds every bone and clip, and aims the cannon arm', async () => {
    const gltf = await load(path);
    const rig = new HeroRig(gltf) as unknown as {
      bones: Map<string, THREE.Object3D>;
      base: Map<string, unknown>;
      overlay: Map<string, unknown>;
      root: THREE.Group;
      update: HeroRig['update'];
      fire: HeroRig['fire'];
      aimWeight: number;
      current: string | null;
    };
    expect([...rig.bones.keys()].sort()).toEqual([...BONES].sort());
    expect(rig.base.size).toBe(7);
    expect(rig.overlay.size).toBeGreaterThanOrEqual(2); // shoot, hurt (and charge, which is optional)

    for (const [over, clip] of [[{}, 'idle'], [{ speed: 7 }, 'run'], [{ grounded: false, vy: 5 }, 'jump'], [{ sliding: true }, 'slide']] as const) {
      for (let i = 0; i < 20; i++) rig.update(1 / 60, pose(over), true);
      expect(rig.current).toBe(clip);
    }

    // The cannon arm: how far (radians) shoulder-to-muzzle is from the aim, up and to the left
    const yaw = 0.6, pitch = 0.4;
    const want = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const offAim = () => {
      rig.root.updateMatrixWorld(true);
      const sh = rig.bones.get('upperArmR')!.getWorldPosition(new THREE.Vector3());
      const mz = rig.bones.get('muzzle')!.getWorldPosition(new THREE.Vector3());
      return mz.sub(sh).normalize().angleTo(want);
    };
    const frames = (n: number, over: Partial<RigPose> = {}) => {
      for (let i = 0; i < n; i++) rig.update(1 / 60, pose({ yaw, pitch, ...over }), true);
    };

    // Not firing: the arm follows the clips (down at his side), nowhere near the aim
    frames(60);
    expect(rig.aimWeight).toBe(0);
    expect(offAim()).toBeGreaterThan(0.5);

    // Firing: up to the aim within a few frames, kicked off it by the shot, and back on it as that settles
    rig.fire();
    frames(8);
    expect(rig.aimWeight).toBe(1);
    expect(offAim()).toBeLessThan(0.06);
    frames(12);
    expect(offAim()).toBeLessThan(0.02);
    rig.fire(2); // (a full charge kicks hardest)
    frames(1);
    expect(offAim()).toBeGreaterThan(0.2);
    frames(30);
    expect(offAim()).toBeLessThan(0.02);

    // A while after the last shot it lowers again
    frames(90);
    expect(rig.aimWeight).toBe(0);
    expect(offAim()).toBeGreaterThan(0.5);

    // Charging: aimed for as long as the charge is held
    frames(120, { charge: 1, chargeLevel: 1 });
    expect(offAim()).toBeLessThan(0.02);
  });
});

// (the model the game loads: the placeholder in art/ has a rougher run of its own)
describe.each(files.filter((f) => f.includes('public/models')))('%s runs and stands without a pop', (path) => {
  it('the run and the idle loop smoothly: no frame of his rest pose where a loop starts again', async () => {
    const gltf = await load(path);
    const rig = new HeroRig(gltf) as unknown as { root: THREE.Group; update: HeroRig['update'] };
    const shin = rig.root.getObjectByName('shinL')!;
    for (const [speed, clip] of [[7, 'run'], [0, 'idle']] as const) {
      const clipLength = gltf.animations.find((a) => a.name === clip)!.duration;
      const dt = 1 / 60;
      rig.update(0.5, pose({ speed }), true); // (past the crossfade)
      const ys: number[] = [];
      for (let t = 0; t < clipLength * 2.5; t += dt) {
        rig.update(dt, pose({ speed }), true);
        ys.push(shin.getWorldPosition(new THREE.Vector3()).y);
      }
      // A stride moves the shin smoothly: no frame jumps away and straight back
      let worst = 0;
      for (let i = 1; i < ys.length - 1; i++) worst = Math.max(worst, Math.abs(ys[i + 1] - 2 * ys[i] + ys[i - 1]));
      expect(worst, clip).toBeLessThan(0.03);
    }
    for (const a of gltf.animations) expect(Math.min(...a.tracks.map((t) => t.times[0])), a.name).toBe(0);
  });
});
