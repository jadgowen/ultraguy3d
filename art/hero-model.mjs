// Builds the placeholder Ultraguy model: art/models/hero-placeholder.glb.
//
//   npm run models            # writes the placeholder (the game's hero.glb is left alone)
//   npm run models -- --use   # ...and makes it the game's model, public/models/hero.glb
//
// The game's hero.glb is the real model once there is one (exported from Blender: art/blender/),
// so this never replaces it unless you ask with --use.
//
// Today's simple shapes, but as a real rigged model: a skeleton with the contract's bone names, the
// boxes and cylinders skinned rigidly to their bones, and keyframed clips (idle, run, jump, fall,
// doubleJump, slide, death, shoot, hurt). It exists so the game's model pipeline (loading, the
// animation mixer, blending, the contract test) runs end to end before real art arrives. A real model
// that follows docs/models.md replaces this file and nothing else changes.
//
// Facing +Z, metres, feet at the origin (see docs/models.md). Rest pose: standing, arms down.
import { copyFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NodeIO } from '@gltf-transform/core';
import { dedup, prune } from '@gltf-transform/functions';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'art/models/hero-placeholder.glb');
const GAME = join(ROOT, 'public/models/hero.glb');

// The exporter reads its output through a browser FileReader; Node has Blob but not that.
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((r) => {
      this.result = r;
      this.onloadend?.();
    });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((r) => {
      this.result = `data:${blob.type};base64,${Buffer.from(r).toString('base64')}`;
      this.onloadend?.();
    });
  }
};

// --- Skeleton: name, parent, position relative to the parent (rest pose) ---
// Facing +Z, so his left is +X and his right is -X.
const BONES = [
  ['root', null, [0, 0, 0]],
  ['hips', 'root', [0, 0.86, 0]],
  ['thighL', 'hips', [0.14, 0, 0]],
  ['shinL', 'thighL', [0, -0.42, 0]],
  ['thighR', 'hips', [-0.14, 0, 0]],
  ['shinR', 'thighR', [0, -0.42, 0]],
  ['spine', 'hips', [0, 0.08, 0]],
  ['head', 'spine', [0, 0.72, 0]],
  ['upperArmL', 'spine', [0.36, 0.48, 0]],
  ['foreArmL', 'upperArmL', [0, -0.3, 0]],
  ['upperArmR', 'spine', [-0.36, 0.48, 0]],
  ['foreArmR', 'upperArmR', [0, -0.36, 0]],
  ['muzzle', 'foreArmR', [0, -0.52, 0]],
];

const bones = new Map();
for (const [name, parent, [x, y, z]] of BONES) {
  const b = new THREE.Bone();
  b.name = name;
  b.position.set(x, y, z);
  bones.set(name, b);
  if (parent) bones.get(parent).add(b);
}
const root = bones.get('root');
root.updateMatrixWorld(true);
const boneList = [...bones.values()];
const boneIndex = (name) => boneList.indexOf(bones.get(name));
const boneWorld = (name) => new THREE.Vector3().setFromMatrixPosition(bones.get(name).matrixWorld);

// --- Materials (names are part of the contract: main, light, barrel) ---
const MATS = {
  // The 2D game's Ultraguy: orange armour, dark purple suit, mint visor, grey cannon
  main: new THREE.MeshStandardMaterial({ name: 'main', color: '#f28c28', roughness: 0.45, metalness: 0.25 }),
  light: new THREE.MeshStandardMaterial({ name: 'light', color: '#ffc070', roughness: 0.35, metalness: 0.3 }),
  barrel: new THREE.MeshStandardMaterial({ name: 'barrel', color: '#8a8fa8', roughness: 0.3, metalness: 0.5 }),
  dark: new THREE.MeshStandardMaterial({ name: 'dark', color: '#2b2540', roughness: 0.6 }),
  visor: new THREE.MeshStandardMaterial({ name: 'visor', color: '#5ef0c8', emissive: '#2aa088' }), // strength 1: no glTF extension needed
};

// --- Parts: a shape, the bone it rides on, its offset from that bone, its material ---
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h) => new THREE.CylinderGeometry(rt, rb, h, 12);
const PARTS = [
  // legs: thigh, shin, boot (boots stick out in front, +Z)
  ...['L', 'R'].flatMap((s) => [
    [box(0.17, 0.42, 0.2), `thigh${s}`, [0, -0.22, 0], 'main'],
    [box(0.19, 0.3, 0.22), `shin${s}`, [0, -0.16, 0], 'light'],
    [box(0.22, 0.12, 0.32), `shin${s}`, [0, -0.36, 0.05], 'light'],
  ]),
  [box(0.42, 0.16, 0.26), 'hips', [0, 0.02, 0], 'dark'],
  // torso, chest light, shoulders
  [box(0.52, 0.5, 0.32), 'spine', [0, 0.27, 0], 'main'],
  [box(0.18, 0.12, 0.04), 'spine', [0, 0.36, 0.17], 'visor'],
  [box(0.62, 0.14, 0.34), 'spine', [0, 0.5, 0], 'light'],
  // head: helmet, visor, crest
  [box(0.34, 0.32, 0.34), 'head', [0, 0, 0], 'light'],
  [box(0.28, 0.08, 0.04), 'head', [0, 0, 0.18], 'visor'],
  [box(0.06, 0.16, 0.24), 'head', [0, 0.2, -0.02], 'main'],
  // arms
  [box(0.14, 0.3, 0.16), 'upperArmL', [0, -0.15, 0], 'main'],
  [box(0.16, 0.2, 0.18), 'foreArmL', [0, -0.12, 0], 'light'],
  [box(0.14, 0.36, 0.16), 'upperArmR', [0, -0.18, 0], 'main'],
  // the cannon on the right forearm: forearm, barrel, bore
  [cyl(0.1, 0.09, 0.26), 'foreArmR', [0, -0.13, 0], 'light'],
  [cyl(0.075, 0.09, 0.22), 'foreArmR', [0, -0.36, 0], 'barrel'],
  [cyl(0.05, 0.05, 0.02), 'foreArmR', [0, -0.48, 0], 'dark'],
];

// Each part moved to its place in the rest pose and skinned 100% to its bone, then merged per material.
const byMat = new Map();
for (const [geo, bone, [x, y, z], mat] of PARTS) {
  const g = geo.toNonIndexed();
  const at = boneWorld(bone);
  g.translate(at.x + x, at.y + y, at.z + z);
  const n = g.getAttribute('position').count;
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, i) => (i % 4 === 0 ? boneIndex(bone) : 0)), 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 === 0 ? 1 : 0)), 4));
  if (!byMat.has(mat)) byMat.set(mat, []);
  byMat.get(mat).push(g);
}

const skeleton = new THREE.Skeleton(boneList);
const model = new THREE.Group();
model.name = 'Ultraguy';
model.add(root);
for (const [mat, geos] of byMat) {
  const mesh = new THREE.SkinnedMesh(mergeGeometries(geos), MATS[mat]);
  mesh.name = `body_${mat}`;
  mesh.bind(skeleton);
  model.add(mesh);
}

// --- Clips: keyframed bone rotations (Euler x, y, z in radians) and hips height ---
// Bones rest unrotated, so each key's rotation is the whole local rotation. Signs, facing +Z:
// a leg swings forward with negative x; a knee bends with positive x; the spine leans forward with
// positive x; the arms swing forward with negative x.
const q = new THREE.Quaternion();
const e = new THREE.Euler();
function clip(name, duration, rot, hipsY) {
  const tracks = [];
  for (const [bone, keys] of Object.entries(rot)) {
    const times = keys.map((k) => k[0] * duration);
    const values = keys.flatMap(([, x, y = 0, z = 0]) => q.setFromEuler(e.set(x, y, z)).toArray());
    tracks.push(new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, times, values));
  }
  if (hipsY) {
    tracks.push(new THREE.VectorKeyframeTrack('hips.position', hipsY.map((k) => k[0] * duration), hipsY.flatMap(([, y]) => [0, y, 0])));
  }
  return new THREE.AnimationClip(name, duration, tracks);
}
const H = 0.86; // hips height standing

const CLIPS = [
  // Standing: a slow breath
  clip('idle', 2, {
    spine: [[0, 0], [0.5, 0.03], [1, 0]],
    upperArmL: [[0, 0, 0, 0.06], [0.5, 0.04, 0, 0.08], [1, 0, 0, 0.06]],
    head: [[0, 0], [0.5, -0.03], [1, 0]],
  }, [[0, H], [0.5, H - 0.01], [1, H]]),
  // Running: legs and the free arm swing, knees bend as each leg goes back, a bob twice a stride
  clip('run', 0.6, {
    thighL: [[0, -0.9], [0.25, 0], [0.5, 0.8], [0.75, 0], [1, -0.9]],
    shinL: [[0, 0.3], [0.25, 0.2], [0.5, 1.1], [0.75, 0.9], [1, 0.3]],
    thighR: [[0, 0.8], [0.25, 0], [0.5, -0.9], [0.75, 0], [1, 0.8]],
    shinR: [[0, 1.1], [0.25, 0.9], [0.5, 0.3], [0.75, 0.2], [1, 1.1]],
    upperArmL: [[0, 0.8], [0.5, -0.8], [1, 0.8]],
    spine: [[0, 0.14], [0.5, 0.14], [1, 0.14]],
  }, [[0, H], [0.25, H + 0.05], [0.5, H], [0.75, H + 0.05], [1, H]]),
  // Rising: one knee up, the other leg back, free arm up
  clip('jump', 0.3, {
    thighL: [[0, 0], [1, -0.8]],
    shinL: [[0, 0], [1, 1.0]],
    thighR: [[0, 0], [1, 0.45]],
    shinR: [[0, 0], [1, 0.5]],
    upperArmL: [[0, 0], [1, -1.1]],
  }),
  // Falling: legs a little apart and loose, arm out
  clip('fall', 0.8, {
    thighL: [[0, -0.35], [0.5, -0.45], [1, -0.35]],
    shinL: [[0, 0.5], [1, 0.5]],
    thighR: [[0, 0.2], [0.5, 0.3], [1, 0.2]],
    shinR: [[0, 0.4], [1, 0.4]],
    upperArmL: [[0, -0.6, 0, 0.4], [0.5, -0.7, 0, 0.5], [1, -0.6, 0, 0.4]],
  }),
  // The mid-air jump: a quick tuck, then open out
  clip('doubleJump', 0.45, {
    thighL: [[0, -0.4], [0.4, -1.3], [1, -0.4]],
    shinL: [[0, 0.5], [0.4, 1.7], [1, 0.5]],
    thighR: [[0, 0.2], [0.4, -1.1], [1, 0.2]],
    shinR: [[0, 0.4], [0.4, 1.6], [1, 0.4]],
    spine: [[0, 0], [0.4, 0.35], [1, 0]],
    upperArmL: [[0, -0.6], [0.4, -0.2, 0, 0.6], [1, -0.6]],
  }),
  // Sliding: low, leaning back, front leg out straight, back knee bent
  clip('slide', 0.4, {
    spine: [[0, -0.55], [1, -0.55]],
    thighL: [[0, -1.35], [1, -1.35]],
    shinL: [[0, 0.05], [1, 0.05]],
    thighR: [[0, -0.3], [1, -0.3]],
    shinR: [[0, 1.4], [1, 1.4]],
    upperArmL: [[0, -0.4, 0, 0.3], [1, -0.4, 0, 0.3]],
  }, [[0, 0.45], [1, 0.45]]),
  // Beaten: knees buckle, then he topples backward onto the floor
  clip('death', 1.0, {
    hips: [[0, 0], [0.3, 0.2], [1, -1.45]],
    thighL: [[0, 0], [0.3, -0.6], [1, -0.2]],
    shinL: [[0, 0], [0.3, 1.0], [1, 0.2]],
    thighR: [[0, 0], [0.3, -0.5], [1, -0.3]],
    shinR: [[0, 0], [0.3, 1.1], [1, 0.3]],
    upperArmL: [[0, 0], [1, -0.4, 0, 1.2]],
    head: [[0, 0], [1, -0.3]],
  }, [[0, H], [0.3, 0.6], [1, 0.25]]),
  // Overlays (made additive by the game: frame 0 is the rest pose). Firing: the cannon kicks up.
  clip('shoot', 0.18, {
    upperArmR: [[0, 0], [0.25, -0.3], [1, 0]],
    spine: [[0, 0], [0.25, -0.05], [1, 0]],
  }),
  // Hurt: thrown back for a moment
  clip('hurt', 0.35, {
    spine: [[0, 0], [0.3, -0.35], [1, 0]],
    head: [[0, 0], [0.3, -0.3], [1, 0]],
    upperArmL: [[0, 0], [0.3, -0.6, 0, 0.5], [1, 0]],
  }),
];

// --- Export, tidy, write ---
const glb = await new GLTFExporter().parseAsync(model, { binary: true, animations: CLIPS });
const io = new NodeIO();
const doc = await io.readBinary(new Uint8Array(glb));
await doc.transform(dedup(), prune());
mkdirSync(dirname(OUT), { recursive: true });
const bytes = await io.writeBinary(doc);
writeFileSync(OUT, bytes);
console.log(`Wrote ${OUT.replace(ROOT + '/', '')}: ${(bytes.length / 1024).toFixed(1)} KB, ${boneList.length} bones, ${CLIPS.length} clips`);
if (process.argv.includes('--use')) {
  copyFileSync(OUT, GAME);
  console.log(`...and copied it to ${GAME.replace(ROOT + '/', '')} (the game's model)`);
}
