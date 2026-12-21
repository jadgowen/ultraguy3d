// Ultraguy's kit (src/render/kit.ts): each tool's piece shows once he has it, and his moves with them pose
// him: the Ray Line arm points at what it's pulling him to, he climbs hand over hand, hangs with his arms up,
// cuts with the Edge Blade (a hilt in his left hand), and the Clip Dash leaves afterimages. His boots flash as
// he double jumps; on a rail he rides it, legs still. On the game's model and the simple one.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { BLADE } from '../src/game/blade';
import { ALL_TOOLS, type ToolId, WORN_TOOLS } from '../src/game/tools';
import { directionWeights, HeroRig, landWeight, type RigPose } from '../src/render/animator';
import { SimpleHero } from '../src/render/hero';
import { AIR_BURST, AirBursts } from '../src/render/airBurst';
import { CUTS, SHELL_FLASH, type HeroKit, type KitState } from '../src/render/kit';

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

/** The lowest point of his (skinned) model, as drawn: where he meets the floor. */
function lowest(r: HeroRig): number {
  const v = new THREE.Vector3();
  let y = Infinity;
  r.root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh || !m.visible) return;
    const pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) y = Math.min(y, m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).y);
  });
  return y;
}

describe('the kit on the game model', () => {
  it('shows only the pieces for the tools he has (and nothing for the ones that wear nothing)', async () => {
    const r = await rig();
    const k = r.kit!;
    expect(k).toBeTruthy();
    play(r, 0.1, { kit: kit({ tools: new Set() }) });
    for (const t of ALL_TOOLS) expect(k.showing(t)).toBe(false);
    for (const t of ALL_TOOLS) {
      play(r, 0.05, { kit: kit({ tools: new Set<ToolId>([t]) }) });
      for (const u of ALL_TOOLS) expect(k.showing(u)).toBe(u === t && WORN_TOOLS.includes(t));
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
    // ...and the cord leaves from the emitter on his wrist, just behind his fist
    expect(k.reelPoint()!.distanceTo(world(k.limbs.tipL))).toBeLessThan(0.2);
  });

  it('climbs hand over hand, hangs with his arms up, and lets go cleanly', async () => {
    const r = await rig();
    const k = r.kit!;
    const fistY = () => world(k.limbs.tipL).y;
    play(r, 0.5, {});
    const idle = fistY();
    expect(idle).toBeLessThan(1); // at his side, well under where he climbs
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

  it('the Edge Blade: a hilt in his left fist, dark till he cuts; two diagonals and an overhead, and out again after', async () => {
    const r = await rig();
    const k = r.kit!;
    play(r, 0.2, { kit: kit({ blade: { since: 99, combo: 2, held: 0, lunge: 0 } }) });
    expect(k.limbs.plasma.lit).toBe(false);
    expect(k.limbs.hilt.parent).toBeTruthy();
    expect(world(k.limbs.hilt).distanceTo(world(k.limbs.tipL))).toBeLessThan(0.05); // in his fist
    /** The blade's tip through cut `combo`: where it starts its stroke, and where it finishes. */
    const stroke = (combo: number, from: number) => {
      const tips: THREE.Vector3[] = [];
      for (let i = 0; i < 30; i++) {
        play(r, 1 / 60, { kit: kit({ blade: { since: i / 60, combo, held: 0, lunge: 0 } }) }, from + i / 60);
        tips.push(world(k.limbs.bladeTip));
      }
      return tips;
    };
    const one = stroke(0, 1);
    expect(k.limbs.plasma.lit).toBe(true);
    expect(k.limbs.trail.showing).toBe(true); // it leaves a sweep behind it
    const at = (tips: THREE.Vector3[], t: number) => tips[Math.round(t * 60)];
    // 1: from high on his right, down across him to low on his left (his right is +x, facing -z)
    expect(at(one, 0.06).x).toBeGreaterThan(0.1);
    expect(at(one, 0.06).y).toBeGreaterThan(1.6);
    expect(at(one, 0.3).x).toBeLessThan(-0.5);
    expect(at(one, 0.3).y).toBeLessThan(0.9);
    // 2: from high on his left, down across to low on his right
    const two = stroke(1, 2);
    expect(at(two, 0.06).x).toBeLessThan(-0.3);
    expect(at(two, 0.06).y).toBeGreaterThan(1.6);
    expect(at(two, 0.3).x).toBeGreaterThan(0.2);
    expect(at(two, 0.3).y).toBeLessThan(0.9);
    // 3: up over his head and back, then straight down in front of him
    const three = stroke(2, 3);
    expect(at(three, 0.12).y).toBeGreaterThan(2.2);
    expect(at(three, 0.12).z).toBeGreaterThan(-0.2);
    expect(at(three, 0.4).z).toBeLessThan(-0.8);
    expect(at(three, 0.4).y).toBeLessThan(1.1);
    expect(Math.abs(at(three, 0.4).x)).toBeLessThan(0.5); // straight down, not across
    play(r, 0.5, { kit: kit({ blade: { since: 1.5, combo: 2, held: 0, lunge: 0 } }) }, 4);
    expect(k.limbs.plasma.lit).toBe(false);
    play(r, 0.2, { kit: kit({ blade: { since: 1.7, combo: 2, held: 0, lunge: 0 } }) }, 4.5);
    expect(k.limbs.trail.showing).toBe(false);
    // Without the tool, no blade
    play(r, 0.1, { kit: kit({ tools: new Set(), blade: { since: 0.05, combo: 0, held: 0, lunge: 0 } }) }, 5);
    expect(k.limbs.plasma.lit).toBe(false);
  });

  it('the sword dash through a Clip Dash: he spins right round, the blade out to his side and lit, and ends facing where he was', async () => {
    const r = await rig();
    const k = r.kit!;
    play(r, 0.3, { grounded: false, kit: kit({ blade: { since: 99, combo: 2, held: 0, lunge: 0, sweep: 0 } }) });
    const angles: number[] = [];
    const steps = Math.round(BLADE.sweepTime * 60);
    for (let i = 0; i < steps; i++) {
      play(r, 1 / 60, { grounded: false, kit: kit({ blade: { since: 99, combo: 2, held: 0, lunge: 0, sweep: BLADE.sweepTime - i / 60 } }) }, 1 + i / 60);
      const tip = world(k.limbs.bladeTip);
      angles.push(Math.atan2(tip.x, tip.z));
    }
    expect(k.limbs.plasma.lit).toBe(true);
    expect(k.weights.sweep).toBeGreaterThan(0.9);
    // The blade goes right round him: all four quarters
    const quarters = new Set(angles.map((a) => Math.floor(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 2))));
    expect(quarters.size).toBe(4);
    play(r, 0.5, { kit: kit({ blade: { since: 99, combo: 2, held: 0, lunge: 0, sweep: 0 } }) }, 2);
    expect(k.weights.sweep).toBeLessThan(0.05);
    expect(k.limbs.plasma.lit).toBe(false);
  });

  it('the sword dash from a slide: he stays down on his hip facing ahead, the lit blade swept low round him, left to right', async () => {
    const r = await rig();
    const k = r.kit!;
    const at = (sweep: number) => ({ sliding: true, grounded: true, kit: kit({ blade: { since: 99, combo: 2, held: 0, lunge: 0, sweep } }) });
    play(r, 0.5, at(0));
    const facing = r.root.rotation.y;
    const angles: number[] = [];
    const steps = Math.round(BLADE.sweepTime * 60);
    for (let i = 0; i < steps; i++) {
      play(r, 1 / 60, at(BLADE.sweepTime - i / 60), 1 + i / 60);
      const tip = world(k.limbs.bladeTip);
      const hips = world(r.root.getObjectByName('hips')!);
      if (i > 2) {
        expect(tip.y).toBeLessThan(0.9); // low: just off the floor, not up round his chest
        expect(tip.y).toBeGreaterThan(0.05); // (and not through it)
        expect(r.root.rotation.y).toBeCloseTo(facing, 5); // no spin
        expect(hips.y).toBeLessThan(0.55); // still down on his hip
      }
      angles.push(Math.atan2(tip.x - hips.x, -(tip.z - hips.z))); // from straight ahead, + to his right (facing -Z)
    }
    expect(k.limbs.plasma.lit).toBe(true);
    expect(k.weights.sweep).toBeGreaterThan(0.9);
    // From his left round to his right, through in front of him
    expect(angles[2]).toBeLessThan(-0.5);
    expect(angles[angles.length - 1]).toBeGreaterThan(1.2);
    expect(angles.some((a) => Math.abs(a) < 0.3)).toBe(true);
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

describe('his boots, and the rail', () => {
  it('a double jump lights his boots lime, and they fade back', async () => {
    const r = await rig();
    play(r, 0.2, { grounded: false, vy: 2 });
    r.airJump();
    play(r, 1 / 60, { grounded: false, vy: 6 });
    const mats = new Map<string, THREE.MeshStandardMaterial>();
    r.root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.name) mats.set(m.name, m);
    });
    const boots = mats.get('boots')!;
    expect(boots).toBeTruthy();
    expect(r.bootGlow).toBeGreaterThan(0.9);
    expect(boots.emissive.g).toBeGreaterThan(boots.emissive.b); // lime
    expect(boots.emissiveIntensity).toBeGreaterThan(1.5);
    play(r, 0.6, { grounded: false, vy: -2 }, 1);
    expect(r.bootGlow).toBe(0);
    expect(boots.emissiveIntensity).toBeLessThan(1.1);
  });

  it('on a rail he rides it: knees a touch bent, legs still (not running)', async () => {
    const r = await rig();
    const thigh = r.root.getObjectByName('thighL')!;
    const rest = thigh.quaternion.clone();
    const angles: number[] = [];
    for (let i = 0; i < 60; i++) {
      play(r, 1 / 60, { speed: 12, grind: { yaw: 0, crouch: 0.3 } }, i / 60);
      angles.push(thigh.quaternion.angleTo(rest));
    }
    const late = angles.slice(20);
    expect(Math.max(...late)).toBeLessThan(0.6); // a slight bend
    expect(Math.max(...late) - Math.min(...late)).toBeLessThan(0.1); // and no stride
  });
});

describe('the slide, and standing', () => {
  it("holds its pose (a clip held still isn't lost to the kit's reset each frame): down on his hip, lead leg out", async () => {
    const r = await rig();
    play(r, 0.5, {});
    const k = r.kit!;
    const hips = r.root.getObjectByName('hips')!;
    const knee = r.root.getObjectByName('shinL')!; // (the shin's start: his knee)
    for (let i = 0; i < 60; i++) {
      play(r, 1 / 60, { sliding: true, speed: 9 }, 1 + i / 60);
      if (i > 20) {
        expect(world(hips).y).toBeLessThan(0.5); // down by the floor
        expect(world(knee).z).toBeLessThan(world(hips).z - 0.25); // the lead leg out ahead of him (he faces -z)
        expect(world(knee).y).toBeGreaterThan(0.15); // along the ground, not through it
      }
    }
    expect(k.weights.dash).toBe(0);
  });

  it('sits on the floor, not through it: his lowest point (a boot) just touching, all through the skid', async () => {
    const r = await rig();
    play(r, 0.5, {});
    for (let i = 0; i < 40; i++) {
      play(r, 1 / 60, { sliding: true, speed: 9 }, 1 + i / 60);
      if (i > 20 && i % 4 === 0) {
        expect(lowest(r)).toBeGreaterThan(-0.01);
        expect(lowest(r)).toBeLessThan(0.04);
      }
    }
  });

  it('standing, his boots on the floor (not sunk into it, nor floating) all through the idle', async () => {
    const r = await rig();
    play(r, 0.5, {});
    for (let i = 0; i < 60; i++) {
      play(r, 1 / 30, {}, 1 + i / 30);
      if (i % 6 === 0) {
        expect(lowest(r)).toBeGreaterThan(-0.015);
        expect(lowest(r)).toBeLessThan(0.02);
      }
    }
  });
});

describe('the jump', () => {
  it('a leap: off the ground fast, the knee driven up ahead of him, his free fist up over his head', async () => {
    const r = await rig();
    play(r, 0.5, {});
    play(r, 0.12, { grounded: false, vy: 8 }, 1);
    const hips = r.root.getObjectByName('hips')!, head = r.root.getObjectByName('head')!;
    // (quick: the push-off's done in an eighth of a second, the arm up from swung back)
    expect(world(r.root.getObjectByName('foreArmL')!).y).toBeGreaterThan(world(hips).y + 0.4);
    play(r, 0.4, { grounded: false, vy: 6 }, 1.12);
    expect(world(r.root.getObjectByName('shinL')!).z).toBeLessThan(world(hips).z - 0.3); // knee up ahead (he faces -z)
    expect(world(r.root.getObjectByName('foreArmL')!).y).toBeGreaterThan(world(head).y); // elbow up past his head
  });
});

describe('the cuts, with his weight in them', () => {
  it('each lands with a step in and his hips down, his boots still on the floor; the overhead most', async () => {
    const r = await rig();
    play(r, 1, {});
    const hips = r.root.getObjectByName('hips')!;
    const stood = world(hips).y;
    const drops: number[] = [];
    for (const combo of [0, 1, 2]) {
      const c = CUTS[combo];
      const end = c.wind + c.slash + 0.03; // (just landed)
      for (let i = 0; i <= Math.round(end * 60); i++) play(r, 1 / 60, { kit: kit({ blade: { since: i / 60, combo, held: 0, lunge: 0 } }) }, 2 + combo + i / 60);
      drops.push(stood - world(hips).y);
      expect(lowest(r)).toBeGreaterThan(-0.025);
      play(r, 0.8, {}, 2.5 + combo);
    }
    expect(drops[0]).toBeGreaterThan(0.008);
    expect(drops[1]).toBeGreaterThan(0.008);
    expect(drops[2]).toBeGreaterThan(0.035);
  });
});

describe('the double jump', () => {
  it('kicks off the air: legs driven straight down together, arms flung out wide', async () => {
    const r = await rig();
    play(r, 0.5, { grounded: false, vy: -1 });
    r.airJump();
    play(r, 0.2, { grounded: false, vy: 9 }, 1);
    const at = (n: string) => world(r.root.getObjectByName(n)!);
    for (const side of ['L', 'R']) {
      // (each knee under its hip: straight down, not tucked up or swung out)
      expect(at(`shin${side}`).y).toBeLessThan(at(`thigh${side}`).y - 0.35);
      expect(Math.abs(at(`shin${side}`).z - at(`thigh${side}`).z)).toBeLessThan(0.15);
    }
    expect(Math.abs(at('foreArmL').x - at('spine').x)).toBeGreaterThan(0.45); // (his free arm out wide)
  });

  it('leaves a ring of light where he kicked off, gone after', () => {
    const scene = new THREE.Scene();
    const b = new AirBursts(scene);
    expect(b.showing).toBe(false);
    b.start({ x: 0, y: 2, z: 0 });
    b.update(0.1);
    expect(b.showing).toBe(true);
    b.update(AIR_BURST.time);
    expect(b.showing).toBe(false);
  });
});

describe('the Aegis Shell, hit', () => {
  it('slams out round him past its size and rings back in; broken, it bursts outward', async () => {
    const r = await rig();
    const k = r.kit!;
    const state = kit({ shell: 0.5 });
    play(r, 0.5, { kit: state });
    k.shellHit(false);
    play(r, 0.03, { kit: state }, 1);
    const bubble = k.limbs.bubble;
    expect(bubble.visible).toBe(true);
    expect(bubble.scale.x).toBeGreaterThan(1.15); // (slammed out)
    play(r, SHELL_FLASH.time * 0.8, { kit: state }, 1.1);
    expect(Math.abs(bubble.scale.x - 1)).toBeLessThan(0.05); // (rung back in)
    play(r, 0.3, { kit: state }, 1.6);
    expect(bubble.visible).toBe(false);
    k.shellHit(true);
    play(r, SHELL_FLASH.time * 0.5, { kit: state }, 2);
    expect(bubble.scale.x).toBeGreaterThan(1.4);
  });
});

describe('the clip dash', () => {
  it('bursts its rings out upright across his path, not flat', () => {
    const scene = new THREE.Scene();
    const b = new AirBursts(scene);
    const facing = Math.PI / 2; // (dashing along +x)
    b.start({ x: 0, y: 1, z: 0 }, { colour: '#40ffd0', reach: 1.9, jet: false, facing });
    b.update(0.05);
    const ring = scene.children.find((m) => m.visible)!;
    ring.updateMatrixWorld(true);
    const normal = new THREE.Vector3(0, 1, 0).transformDirection(ring.matrixWorld); // (the ring's own up, flat)
    expect(Math.abs(normal.x)).toBeGreaterThan(0.99); // facing along the dash
    // ...and the double jump's after it lies flat again
    b.update(1);
    b.start({ x: 0, y: 1, z: 0 });
    b.update(0.02);
    const flat = scene.children.find((m) => m.visible)!;
    flat.updateMatrixWorld(true);
    expect(new THREE.Vector3(0, 1, 0).transformDirection(flat.matrixWorld).y).toBeGreaterThan(0.99);
  });
});

describe('the sword dash', () => {
  it('bursts a ring of the blade\'s red out round him, wider than the double jump\'s and with no jet', () => {
    const scene = new THREE.Scene();
    const b = new AirBursts(scene);
    b.start({ x: 0, y: 1, z: 0 }, { colour: '#ff5a6a', reach: 3, jet: false });
    b.update(AIR_BURST.time * 0.9);
    const meshes = scene.children.filter((m) => m.visible) as THREE.Mesh[];
    expect(meshes.length).toBe(2); // (the two rings; no jet)
    const mat = meshes[0].material as THREE.MeshBasicMaterial;
    expect(mat.color.getHexString()).toBe('ff5a6a');
    expect(meshes[0].scale.x).toBeGreaterThan(AIR_BURST.reach);
    // ...and the double jump's after it is lime again, with its jet
    b.update(1);
    b.start({ x: 0, y: 1, z: 0 });
    b.update(0.02);
    const next = scene.children.filter((m) => m.visible) as THREE.Mesh[];
    expect(next.length).toBe(3);
    expect((next[0].material as THREE.MeshBasicMaterial).color.getHexString()).toBe('b8ff3a');
  });
});

describe('the landing', () => {
  it('goes deeper the harder he lands: nothing for a step down, most of it for a jump, all of it from higher', () => {
    expect(landWeight(2)).toBe(0);
    expect(landWeight(10)).toBeGreaterThan(0.7);
    expect(landWeight(10)).toBeLessThan(1);
    expect(landWeight(14)).toBe(1);
  });

  it('a crouch at once (hips down, knees out ahead, leaning in), his boots kept on the floor, then back up', async () => {
    const r = await rig();
    play(r, 1, {});
    const hips = r.root.getObjectByName('hips')!, knee = r.root.getObjectByName('shinL')!;
    const stood = world(hips).y;
    r.land(14);
    play(r, 0.07, {}, 1);
    expect(world(hips).y).toBeLessThan(stood - 0.1);
    expect(world(knee).z).toBeLessThan(world(hips).z - 0.2); // (he faces -z)
    expect(lowest(r)).toBeGreaterThan(-0.06);
    play(r, 0.6, {}, 1.07);
    expect(world(hips).y).toBeCloseTo(stood, 1);
  });
});

describe('running every way, facing ahead', () => {
  it('shares the run by the way he goes: ahead, a side, back, and half and half between', () => {
    const near = (w: ReturnType<typeof directionWeights>, want: Partial<typeof w>) => {
      for (const k of ['run', 'strafeL', 'strafeR', 'backpedal'] as const) expect(w[k]).toBeCloseTo(want[k] ?? 0, 5);
    };
    near(directionWeights(0), { run: 1 });
    near(directionWeights(Math.PI / 2), { strafeL: 1 });
    near(directionWeights(-Math.PI / 2), { strafeR: 1 });
    near(directionWeights(Math.PI), { backpedal: 1 });
    near(directionWeights(Math.PI / 4), { run: 0.5, strafeL: 0.5 });
    near(directionWeights((-3 * Math.PI) / 4), { backpedal: 0.5, strafeR: 0.5 });
  });

  // Line across two bones (his hips: the thighs; his shoulders: the arms), as an angle off square (his right, +X)
  const across = (r: HeroRig, a: string, b: string) => {
    const l = world(r.root.getObjectByName(a)!), rr = world(r.root.getObjectByName(b)!);
    return Math.atan2(-(l.z - rr.z), -(l.x - rr.x)); // (his left is -X: left minus right points -X, angle 0)
  };
  const weights = (r: HeroRig) => {
    const rig = r as unknown as { base: Map<string, THREE.AnimationAction>; dirs: Map<string, THREE.AnimationAction> };
    return { run: rig.base.get('run')!.getEffectiveWeight(), ...Object.fromEntries([...rig.dirs].map(([n, a]) => [n, a.getEffectiveWeight()])) } as Record<string, number>;
  };

  it('to his left: the strafe, hips turned into it, shoulders still square to the front', async () => {
    const r = await rig();
    play(r, 1, { speed: 7, move: { x: -7, z: 0 } }); // (facing -Z: his left is -X)
    const w = weights(r);
    expect(w.strafeL).toBeGreaterThan(0.95);
    expect(w.run).toBeLessThan(0.05);
    let hips = 0, shoulders = 0;
    for (let i = 0; i < 36; i++) {
      play(r, 1 / 60, { speed: 7, move: { x: -7, z: 0 } }, 1 + i / 60);
      hips += across(r, 'thighL', 'thighR') / 36;
      shoulders += across(r, 'upperArmL', 'upperArmR') / 36;
    }
    expect(Math.abs(hips)).toBeGreaterThan(0.6);
    expect(Math.abs(shoulders)).toBeLessThan(0.4);
  });

  it('to his right and backwards: the strafe the other way, and the backpedal', async () => {
    const r = await rig();
    play(r, 1, { speed: 7, move: { x: 7, z: 0 } });
    expect(weights(r).strafeR).toBeGreaterThan(0.95);
    play(r, 1, { speed: 7, move: { x: 0, z: 7 } }, 1);
    expect(weights(r).backpedal).toBeGreaterThan(0.95);
    play(r, 1, { speed: 7, move: { x: 0, z: -7 } }, 2);
    expect(weights(r).run).toBeGreaterThan(0.95);
    // Stopping, they all go
    play(r, 0.5, { speed: 0 }, 3);
    const w = weights(r);
    expect(w.strafeL + w.strafeR + w.backpedal).toBeLessThan(0.01);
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
    for (const t of ALL_TOOLS) expect(k.showing(t)).toBe(WORN_TOOLS.includes(t));
    expect(world(k.limbs.tipL).y).toBeGreaterThan(1.8);
  });
});
