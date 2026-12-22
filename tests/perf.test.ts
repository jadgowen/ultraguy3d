// Performance round: the frame-rate cap (frames drawn evenly), machines past the fog not drawn, and a spawn
// building only the new machine's model (the rest kept, the gone ones freed).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createEnemy } from '../src/game/enemies';
import { EnemyMeshes } from '../src/render/effects';
import { Sharpness } from '../src/render/sharp';
import { DEFAULTS, FRAME_CAPS, clean, frameDue } from '../src/settings';

/** Which of `n` display refreshes at `hz` a cap draws on (their numbers). */
function drawn(cap: number, hz: number, n: number, jitter = 0): number[] {
  const out: number[] = [];
  let last = -1e9;
  for (let i = 0; i < n; i++) {
    const now = i * (1000 / hz) + (i % 2 ? jitter : -jitter);
    if (frameDue(cap, now, last)) {
      out.push(i);
      last = now;
    }
  }
  return out;
}

describe('the frame-rate cap', () => {
  it('is 60 by default, can be 30 or off, and anything else is 60', () => {
    expect(DEFAULTS.frameCap).toBe(60);
    expect([...FRAME_CAPS]).toEqual([60, 30, 0]);
    expect(clean({ frameCap: 0 }).frameCap).toBe(0);
    expect(clean({ frameCap: 30 }).frameCap).toBe(30);
    expect(clean({ frameCap: 50 }).frameCap).toBe(60);
    expect(clean({}).frameCap).toBe(60);
  });

  it('on a 120 Hz screen, capped at 60, draws every second refresh, evenly, even with the refreshes jittering', () => {
    const d = drawn(60, 120, 240, 0.8);
    expect(d.length).toBe(120);
    for (let i = 1; i < d.length; i++) expect(d[i] - d[i - 1]).toBe(2);
  });

  it('on a 60 Hz screen, capped at 60, draws every refresh; capped at 30, every second', () => {
    expect(drawn(60, 60, 120, 0.8).length).toBe(120);
    const d = drawn(30, 60, 120, 0.8);
    expect(d.length).toBe(60);
    for (let i = 1; i < d.length; i++) expect(d[i] - d[i - 1]).toBe(2);
  });

  it('off, draws every refresh', () => {
    expect(drawn(0, 120, 120).length).toBe(120);
  });
});

describe("the machines' models", () => {
  const meshesOf = (root: THREE.Object3D) => {
    const out: THREE.Mesh[] = [];
    root.traverse((o) => (o as THREE.Mesh).isMesh && out.push(o as THREE.Mesh));
    return out;
  };

  it("a spawn builds only the new machine's model; the others are the same models as before", () => {
    const scene = new THREE.Group();
    const em = new EnemyMeshes(scene);
    const list = [createEnemy({ kind: 'hopper', pos: { x: 0, y: 0, z: 0 } }), createEnemy({ kind: 'drone', pos: { x: 3, y: 2, z: 0 } })];
    em.build(list);
    const before = [...scene.children];
    expect(before.length).toBe(2);
    list.push(createEnemy({ kind: 'hopper', pos: { x: 6, y: 0, z: 0 } }));
    em.build(list);
    expect(scene.children.length).toBe(3);
    for (const r of before) expect(scene.children).toContain(r);
  });

  it("a machine gone from the list: its model's taken out, and what it alone used freed", () => {
    const scene = new THREE.Group();
    const em = new EnemyMeshes(scene);
    const a = createEnemy({ kind: 'hopper', pos: { x: 0, y: 0, z: 0 } });
    const b = createEnemy({ kind: 'hopper', pos: { x: 3, y: 0, z: 0 } });
    em.build([a, b]);
    const [ra, rb] = scene.children;
    let freed = 0;
    for (const m of meshesOf(rb)) m.geometry.addEventListener('dispose', () => freed++);
    let shared = 0;
    for (const m of meshesOf(ra)) m.geometry.addEventListener('dispose', () => shared++);
    em.build([a]);
    expect(scene.children).toEqual([ra]);
    expect(freed).toBeGreaterThan(0);
    expect(shared).toBe(0); // (nothing the one still here uses)
  });

  it("a new list (a respawn, a new stage) is picked up by sync itself, without a build", () => {
    const scene = new THREE.Group();
    const em = new EnemyMeshes(scene);
    em.sync([createEnemy({ kind: 'hopper', pos: { x: 0, y: 0, z: 0 } })], new THREE.Vector3(), 0);
    expect(scene.children.length).toBe(1);
    em.sync([createEnemy({ kind: 'drone', pos: { x: 0, y: 2, z: 0 } }), createEnemy({ kind: 'drone', pos: { x: 2, y: 2, z: 0 } })], new THREE.Vector3(), 0);
    expect(scene.children.length).toBe(2);
  });

  it("past the fog's far end a machine isn't drawn; back inside it, it is", () => {
    const scene = new THREE.Group();
    const em = new EnemyMeshes(scene);
    const near = createEnemy({ kind: 'hopper', pos: { x: 0, y: 0, z: -20 } });
    const far = createEnemy({ kind: 'hopper', pos: { x: 0, y: 0, z: -200 } });
    const list = [near, far];
    em.sync(list, new THREE.Vector3(), 0, 140);
    const [rn, rf] = scene.children;
    expect(rn.visible).toBe(true);
    expect(rf.visible).toBe(false);
    far.pos.z = -100;
    em.sync(list, new THREE.Vector3(), 0.1, 140);
    expect(rf.visible).toBe(true);
    // (no fog: all drawn)
    far.pos.z = -400;
    em.sync(list, new THREE.Vector3(), 0.2);
    expect(rf.visible).toBe(true);
  });

  it('leave off the parts too small to see from there, and have them back close to, and to break up', () => {
    const scene = new THREE.Group(), em = new EnemyMeshes(scene), foe = createEnemy({ kind: 'warden', pos: { x: 0, y: 0, z: 0 } } as never);
    const seen = (z: number) => { em.sync([foe], new THREE.Vector3(0, 1, z), 0); return meshesOf(scene).filter((m) => m.layers.mask !== 0).length; };
    const near = seen(3), mid = seen(40), far = seen(140);
    expect(near).toBe(meshesOf(scene).length);
    expect(mid).toBeLessThan(near);
    expect(far).toBeLessThan(mid);
    expect(far).toBeGreaterThan(3); // (still a machine)
    expect(seen(3)).toBe(near);
  });
});

describe('auto resolution', () => {
  /** A machine that takes `cpu` a frame whatever, and `gpu` for every pixel there is; on a 60 Hz screen. */
  const play = (s: Sharpness, secs: number, cpu: number, gpu: number) => {
    let changes = 0, was = s.scale;
    for (let t = 0; t < secs;) {
      const need = Math.max(cpu, gpu * s.scale ** 2), dt = Math.ceil(need * 60 - 1e-6) / 60;
      t += dt;
      s.frame(dt, 1 / 60);
      if (s.scale !== was) { changes++; was = s.scale; }
    }
    return changes;
  };
  it("leaves the picture alone when it's keeping up", () => {
    const s = new Sharpness();
    expect(play(s, 60, 0.005, 0.012)).toBe(0);
    expect(s.scale).toBe(1);
  });
  it('draws fewer pixels till it keeps up, and settles there', () => {
    const s = new Sharpness();
    play(s, 20, 0.005, 0.03);
    expect(0.03 * s.scale ** 2).toBeLessThanOrEqual(1 / 60);
    const now = s.scale;
    expect(play(s, 600, 0.005, 0.03)).toBeLessThan(16); // (a look now and then, less and less often)
    expect(s.scale).toBeLessThanOrEqual(now + 0.15);
  });
  it('comes back when it can', () => {
    const s = new Sharpness();
    play(s, 20, 0.005, 0.03);
    play(s, 120, 0.005, 0.01);
    expect(s.scale).toBe(1);
  });
  it("doesn't blur a picture that isn't what's slow", () => {
    const s = new Sharpness();
    play(s, 30, 0.03, 0.002);
    expect(s.scale).toBe(1);
  });
});
