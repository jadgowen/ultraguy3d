// Ultraguy's kit (src/render/kit.ts): each tool's armour shows once he has it, and his moves with them
// pose him: the Ray Line arm points at what it's pulling him to, he climbs hand over hand, hangs with his
// arms up, swings the Edge Blade, and the Clip Dash leaves afterimages. On the game's model and the simple one.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { BLADE } from '../src/game/blade';
import { ALL_TOOLS, type ToolId } from '../src/game/tools';
import { HeroRig, type RigPose } from '../src/render/animator';
import { SimpleHero } from '../src/render/hero';
import type { HeroKit, KitState } from '../src/render/kit';

async function rig() {
  const buf = readFileSync(join(__dirname, '../public/models/hero.glb'));
  const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
  const scene = new THREE.Scene();
  const r = new HeroRig(gltf, scene);
  scene.add(r.root);
  return r;
}

const kit = (over: Partial<KitState> = {}): KitState => ({ tools: new Set(ALL_TOOLS), shell: 1, grip: null, lineTo: null, dash: 0, blade: null, ...over });
const pose = (over: Partial<RigPose> = {}): RigPose => ({
  pos: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, speed: 0, grounded: true, vy: 0, sliding: false, down: false,
  chargeLevel: 0, charge: 0, time: 0, ...over,
});

/** Plays `seconds` of the rig in this state. */
function play(r: HeroRig, seconds: number, over: Partial<RigPose>, from = 0) {
  for (let i = 0; i < Math.round(seconds * 60); i++) r.update(1 / 60, pose({ ...over, time: from + i / 60 }), true);
  r.root.updateMatrixWorld(true);
}

const world = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());

describe('the kit on the game model', () => {
  it('shows only the armour for the tools he has', async () => {
    const r = await rig();
    const k = r.kit!;
    expect(k).toBeTruthy();
    play(r, 0.1, { kit: kit({ tools: new Set() }) });
    for (const t of ALL_TOOLS) expect(k.showing(t)).toBe(false);
    for (const t of ALL_TOOLS) {
      play(r, 0.05, { kit: kit({ tools: new Set<ToolId>([t]) }) });
      for (const u of ALL_TOOLS) expect(k.showing(u)).toBe(u === t);
    }
  });

  it('the Ray Line: his left fist points where it pulls him', async () => {
    const r = await rig();
    const to = { x: -6, y: 8, z: -10 };
    play(r, 0.5, { grounded: false, kit: kit({ lineTo: to }) });
    const k = r.kit!;
    const shoulder = world((k as unknown as { bones: { upperArmL: THREE.Object3D } }).bones.upperArmL);
    const arm = world(k.limbs.tipL).sub(shoulder).normalize();
    const want = new THREE.Vector3(to.x, to.y, to.z).sub(shoulder).normalize();
    expect(arm.angleTo(want)).toBeLessThan(0.15);
    // ...and the cord leaves from his knuckles
    expect(k.reelPoint()!.distanceTo(world(k.limbs.tipL))).toBeLessThan(0.15);
  });

  it('climbs hand over hand, hangs with his arms up, and lets go cleanly', async () => {
    const r = await rig();
    const k = r.kit!;
    const fistY = () => world(k.limbs.tipL).y;
    play(r, 0.5, {});
    const idle = fistY();
    expect(idle).toBeLessThan(1.15); // in his guard, below his chest (well under where he climbs)
    const climbing: number[] = [];
    for (let i = 0; i < 40; i++) {
      play(r, 1 / 60, { grounded: false, vy: 5, kit: kit({ grip: 'climb' }) }, 0.5 + i / 60);
      climbing.push(fistY());
    }
    expect(Math.max(...climbing)).toBeGreaterThan(1.5);
    expect(Math.max(...climbing) - Math.min(...climbing)).toBeGreaterThan(0.1); // reaching in turn
    play(r, 0.5, { grounded: false, kit: kit({ grip: 'hang' }) }, 2);
    expect(fistY()).toBeGreaterThan(1.6);
    expect(world(k.limbs.tipR).y).toBeGreaterThan(1.6);
    play(r, 0.8, { kit: kit() }, 3);
    expect(Math.abs(fistY() - idle)).toBeLessThan(0.05); // back to the clip, nothing left over
  });

  it('the Edge Blade: plasma out of the cannon, swung by the cannon arm, and out again after', async () => {
    const r = await rig();
    const k = r.kit!;
    play(r, 0.2, { kit: kit({ blade: { since: 99, combo: 2, held: 0, lunge: 0 } }) });
    expect(k.limbs.plasma.lit).toBe(false);
    const tips: THREE.Vector3[] = [];
    for (let i = 0; i < 16; i++) {
      play(r, 1 / 60, { kit: kit({ blade: { since: i / 60, combo: 0, held: 0, lunge: 0 } }) }, 1 + i / 60);
      tips.push(world(k.limbs.tipR));
    }
    expect(k.limbs.plasma.lit).toBe(true);
    expect(tips[0].x - tips.at(-1)!.x).toBeGreaterThan(0.4); // a cut from his right across to his left
    // The blade runs on out of the muzzle, the way the arm points
    const sh = world((k as unknown as { bones: { upperArmR: THREE.Object3D } }).bones.upperArmR);
    const tip = world(k.limbs.plasma.root.children[0].children.at(-1)!);
    expect(tip.clone().sub(sh).normalize().angleTo(tips.at(-1)!.clone().sub(sh).normalize())).toBeLessThan(0.3);
    expect(tip.distanceTo(sh)).toBeGreaterThan(1.4);
    play(r, 0.5, { kit: kit({ blade: { since: 1.5, combo: 0, held: 0, lunge: 0 } }) }, 2);
    expect(k.limbs.plasma.lit).toBe(false);
    // Without the tool, no plasma
    play(r, 0.1, { kit: kit({ tools: new Set(), blade: { since: 0.05, combo: 0, held: 0, lunge: 0 } }) }, 3);
    expect(k.limbs.plasma.lit).toBe(false);
  });

  it('the sword dash: he spins right round, the blade out to his side and lit, and ends facing where he was', async () => {
    const r = await rig();
    const k = r.kit!;
    play(r, 0.3, { sliding: true, grounded: true, kit: kit({ blade: { since: 99, combo: 2, held: 0, lunge: 0, sweep: 0 } }) });
    const angles: number[] = [];
    const steps = Math.round(BLADE.sweepTime * 60);
    for (let i = 0; i < steps; i++) {
      play(r, 1 / 60, { sliding: true, grounded: true, kit: kit({ blade: { since: 99, combo: 2, held: 0, lunge: 0, sweep: BLADE.sweepTime - i / 60 } }) }, 1 + i / 60);
      const tip = world(k.limbs.tipR);
      angles.push(Math.atan2(tip.x, tip.z));
    }
    expect(k.limbs.plasma.lit).toBe(true);
    expect(k.weights.sweep).toBeGreaterThan(0.9);
    // The blade hand goes right round him: all four quarters
    const quarters = new Set(angles.map((a) => Math.floor(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2))));
    expect(quarters.size).toBe(4);
    play(r, 0.5, { kit: kit({ blade: { since: 99, combo: 2, held: 0, lunge: 0, sweep: 0 } }) }, 2);
    expect(k.weights.sweep).toBeLessThan(0.05);
    expect(k.limbs.plasma.lit).toBe(false);
  });

  it('the Clip Dash leaves afterimages, which fade after', async () => {
    const r = await rig();
    const k = r.kit!;
    for (let i = 0; i < 15; i++) play(r, 1 / 60, { pos: { x: 0, y: 2, z: -i * 0.3 }, grounded: false, kit: kit({ dash: 0.24 - i / 60 }) }, i / 60);
    expect(k.weights.dash).toBeGreaterThan(0.9);
    let seen = false;
    for (let i = 0; i < 5; i++) {
      play(r, 1 / 60, { pos: { x: 0, y: 2, z: -5 }, grounded: false, kit: kit({ dash: 0.01 }) }, 0.3 + i / 60);
      seen ||= k.limbs.afterimages!.showing;
    }
    expect(seen).toBe(true);
    play(r, 0.5, { kit: kit() }, 1);
    expect(k.limbs.afterimages!.showing).toBe(false);
  });
});

describe('the kit on the simple model', () => {
  it('has the same armour and moves', () => {
    const scene = new THREE.Scene();
    const h = new SimpleHero(scene);
    const k = (h as unknown as { kit: HeroKit }).kit;
    const step = (over: Record<string, unknown>, t: number) =>
      h.update(1 / 60, { pos: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, speed: 0, grounded: false, vy: 0, sliding: false, chargeLevel: 0, charge: 0, downFor: 0, shown: true, time: t, ...over }, true);
    for (let i = 0; i < 30; i++) step({ kit: kit({ grip: 'hang' }) }, i / 60);
    h.root.updateMatrixWorld(true);
    for (const t of ALL_TOOLS) expect(k.showing(t)).toBe(true);
    expect(world(k.limbs.tipL).y).toBeGreaterThan(1.8);
  });
});
