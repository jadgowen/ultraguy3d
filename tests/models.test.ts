// The art contract (docs/models.md): every model in public/models must have the bones, clips and
// materials the game uses, be the right size and way round, animate in place, and line its cannon
// up with where the game fires shots from. When real art arrives, this names what's missing.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { type Document, NodeIO } from '@gltf-transform/core';
import { getBounds } from '@gltf-transform/functions';
import { describe, expect, it } from 'vitest';
import { EYE_HEIGHT } from '../src/game/player';
import { THIRD_ARM } from '../src/game/sim';
import { BASE_CLIPS, BONES, BONE_ALIASES, type BoneName, HERO_SIZE, MATERIALS, OVERLAY_CLIPS } from '../src/render/modelContract';

// The game's models, the placeholder, and (with MODELS_DIR) any other folder, e.g. a fresh Blender export.
const DIRS = [join(__dirname, '../public/models'), join(__dirname, '../art/models'), ...(process.env.MODELS_DIR ? [process.env.MODELS_DIR] : [])];
const files = DIRS.flatMap((d) => {
  try {
    return readdirSync(d).filter((f) => f.endsWith('.glb')).map((f) => join(d, f));
  } catch {
    return [];
  }
});
/** As three.js renames nodes on load: no '.', ':', '/', '[' or ']'. */
const sanitize = (n: string) => n.replace(/[[\].:/]/g, '');

function findBone(doc: Document, bone: BoneName) {
  const names = [bone, ...BONE_ALIASES[bone]];
  return doc.getRoot().listNodes().find((n) => names.includes(sanitize(n.getName())));
}

describe.each(files)('model %s', (path) => {
  const load = () => new NodeIO().read(path);

  it('has every bone the game drives', async () => {
    const doc = await load();
    const missing = BONES.filter((b) => !findBone(doc, b));
    expect(missing, `missing bones (or their Mixamo names): ${missing.join(', ')}`).toEqual([]);
    expect(doc.getRoot().listSkins().length).toBeGreaterThan(0);
  });

  it('has every clip', async () => {
    const doc = await load();
    const names = doc.getRoot().listAnimations().map((a) => a.getName());
    const missing = [...BASE_CLIPS, ...OVERLAY_CLIPS].filter((c) => !names.includes(c));
    expect(missing, `missing clips: ${missing.join(', ')}`).toEqual([]);
  });

  it('names the materials the game recolours', async () => {
    const doc = await load();
    const names = doc.getRoot().listMaterials().map((m) => m.getName());
    expect(names).toContain(MATERIALS.main);
    expect(names).toContain(MATERIALS.light);
  });

  it('is about 1.7 m tall with his feet at the origin', async () => {
    const doc = await load();
    const b = getBounds(doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]);
    expect(b.max[1] - b.min[1]).toBeGreaterThan(HERO_SIZE.height - HERO_SIZE.tolerance);
    expect(b.max[1] - b.min[1]).toBeLessThan(HERO_SIZE.height + HERO_SIZE.tolerance);
    expect(Math.abs(b.min[1])).toBeLessThan(0.1);
  });

  it('faces +Z (his right arm is on the -X side)', async () => {
    const doc = await load();
    expect(findBone(doc, 'upperArmR')!.getWorldTranslation()[0]).toBeLessThan(0);
  });

  // The old placeholder (art/models) keeps its own proportions; the game's model must match the game.
  it.skipIf(path.includes('/art/models/'))('puts the cannon where the game fires from (THIRD_ARM)', async () => {
    const doc = await load();
    const shoulder = findBone(doc, 'upperArmR')!.getWorldTranslation();
    const muzzle = findBone(doc, 'muzzle')!.getWorldTranslation();
    expect(Math.abs(shoulder[0])).toBeCloseTo(THIRD_ARM.side, 1);
    expect(Math.abs(shoulder[1] - (EYE_HEIGHT - THIRD_ARM.below))).toBeLessThan(0.12);
    const reach = Math.hypot(muzzle[0] - shoulder[0], muzzle[1] - shoulder[1], muzzle[2] - shoulder[2]);
    expect(Math.abs(reach - THIRD_ARM.reach)).toBeLessThan(0.15);
  });

  it('animates in place (the game moves him, clips must not)', async () => {
    const doc = await load();
    const hips = findBone(doc, 'hips')!;
    for (const anim of doc.getRoot().listAnimations()) {
      for (const ch of anim.listChannels()) {
        if (ch.getTargetNode() !== hips || ch.getTargetPath() !== 'translation') continue;
        const out = ch.getSampler()!.getOutput()!.getArray()!;
        for (let i = 0; i < out.length; i += 3) {
          expect(Math.hypot(out[i], out[i + 2]), `${anim.getName()} moves his hips sideways`).toBeLessThan(0.1);
        }
      }
    }
  });

  // About 35k triangles: v3's smooth armour (docs/models.md). Joined into a mesh a material, it's a handful of draw calls.
  it('fits a phone budget', async () => {
    const doc = await load();
    let triangles = 0;
    for (const mesh of doc.getRoot().listMeshes()) {
      for (const prim of mesh.listPrimitives()) {
        const idx = prim.getIndices();
        triangles += (idx ? idx.getCount() : prim.getAttribute('POSITION')!.getCount()) / 3;
      }
    }
    expect(triangles).toBeLessThan(40000);
    expect(statSync(path).size).toBeLessThan(2 * 1024 * 1024);
  });
});

it('there is a hero model for the game', () => {
  expect(readFileSync(join(__dirname, '../public/models/hero.glb')).length).toBeGreaterThan(0);
});
