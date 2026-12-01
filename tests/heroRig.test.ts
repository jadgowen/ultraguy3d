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
      current: string | null;
    };
    expect([...rig.bones.keys()].sort()).toEqual([...BONES].sort());
    expect(rig.base.size).toBe(7);
    expect(rig.overlay.size).toBe(2);

    for (const [over, clip] of [[{}, 'idle'], [{ speed: 7 }, 'run'], [{ grounded: false, vy: 5 }, 'jump'], [{ sliding: true }, 'slide']] as const) {
      for (let i = 0; i < 20; i++) rig.update(1 / 60, pose(over), true);
      expect(rig.current).toBe(clip);
    }

    // Aiming up and to the left: shoulder-to-muzzle should point that way
    const yaw = 0.6, pitch = 0.4;
    rig.update(1 / 60, pose({ yaw, pitch }), true);
    rig.root.updateMatrixWorld(true);
    const sh = rig.bones.get('upperArmR')!.getWorldPosition(new THREE.Vector3());
    const mz = rig.bones.get('muzzle')!.getWorldPosition(new THREE.Vector3());
    const dir = mz.sub(sh).normalize();
    const want = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    expect(dir.angleTo(want)).toBeLessThan(0.02);
  });
});
