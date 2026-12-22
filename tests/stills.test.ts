// What's still, drawn together (src/render/stills.ts), and what's hidden, left alone (src/render/quick.ts).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LAMPS, Lamps, lightAll, pickLamps, quickTree } from '../src/render/quick';
import { STILLS, Stills } from '../src/render/stills';

quickTree();
const box = new THREE.BoxGeometry(1, 1, 1);
/** Every triangle that'd be drawn, as where its corners are in the world: whoever's drawing it. */
function drawn(root: THREE.Object3D): string[] {
  root.updateWorldMatrix(true, true);
  const out: string[] = [];
  const walk = (o: THREE.Object3D) => {
    if (!o.visible) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && m.layers.test(new THREE.Layers())) {
      const g = m.geometry, p = g.attributes.position, ix = g.index!, v = new THREE.Vector3(), n = new THREE.Vector3(), a = [0, 1, 2].map(() => new THREE.Vector3());
      const flip = m.matrixWorld.determinant() < 0;
      for (let i = 0; i < ix.count; i += 3) {
        a.forEach((c, k) => c.fromBufferAttribute(p, ix.getX(i + k)).applyMatrix4(m.matrixWorld));
        const area = v.subVectors(a[1], a[0]).cross(n.subVectors(a[2], a[0])).length();
        if (area < 1e-9) continue; // (blanked)
        v.normalize().multiplyScalar(flip ? -1 : 1);
        const c = (m.material as THREE.MeshStandardMaterial).color.getHexString();
        out.push([...a.map((q) => q.toArray().map((x) => (x + 0).toFixed(2)).join()).sort(), v.toArray().map((x) => (Math.round(x * 100) / 100 + 0).toFixed(1)).join(), c].join(' '));
      }
    }
    o.children.forEach(walk);
  };
  walk(root);
  return out.sort();
}
function street() {
  const root = new THREE.Group(), houses: THREE.Group[] = [], shared = new THREE.MeshStandardMaterial({ color: '#884422' });
  root.position.set(3, 0, 1);
  for (let h = 0; h < 4; h++) {
    const g = new THREE.Group();
    g.position.set(h * 6, 0, -h * 20);
    g.rotation.y = h * 0.7;
    if (h === 3) g.visible = false; // (too far off to see, yet)
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(box, i % 2 ? shared : new THREE.MeshStandardMaterial({ color: '#334455' })); // (alike, but each its own)
      m.position.set(i, i * 0.5, 0);
      m.scale.set(1, 1 + i, i === 4 ? -1 : 1); // (and one of them's a mirror image)
      g.add(m);
    }
    root.add(g);
    houses.push(g);
  }
  const stills = new Stills(root);
  const frame = () => { stills.update(); const d = drawn(root); stills.rest(); return d; };
  return { root, houses, shared, stills, frame };
}
const settle = (s: ReturnType<typeof street>) => { for (let i = 0; i < STILLS.settle; i++) s.frame(); };

describe('what stands still', () => {
  it('is drawn by a few big meshes, exactly where it was', () => {
    const s = street(), before = s.frame();
    settle(s);
    expect(s.stills.tally.parts).toBe(24);
    expect(s.stills.tally.meshes).toBeLessThan(10);
    expect(s.frame()).toEqual(before);
    // The renderer has only those to walk; the game still finds everything where it put it
    s.stills.update();
    let n = 0;
    s.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; });
    expect(n).toBe(s.stills.tally.meshes);
    s.stills.rest();
    expect(s.houses[1].children.length).toBe(6);
    expect(s.root.children).toContain(s.houses[2]);
  });
  it('shows whatever then happens to it: moved, hidden, shown, painted, taken away, added to', () => {
    const s = street(), twin = street();
    settle(s);
    const both = (f: (q: typeof s) => void) => {
      f(s);
      f(twin);
      for (let i = 0; i < 2; i++) expect(s.frame()).toEqual(drawn(twin.root));
    };
    both((q) => { q.houses[3].visible = true; }); // (hidden when they were gathered)
    both((q) => { q.houses[0].position.x += 2; });
    both((q) => { q.houses[1].visible = false; });
    both((q) => { q.houses[1].visible = true; });
    both((q) => { ((q.houses[1].children[2] as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set('#ff0000'); }); // (one of several alike)
    both((q) => { q.shared.color.set('#00ff00'); }); // (the one they all have)
    both((q) => { q.houses[2].children[1].visible = false; });
    both((q) => { q.houses[2].remove(q.houses[2].children[3]); });
    both((q) => { q.root.remove(q.houses[3]); });
    both((q) => { const m = new THREE.Mesh(box, new THREE.MeshStandardMaterial({ color: '#abcdef' })); m.position.y = 9; q.houses[2].add(m); });
    both((q) => { q.root.position.y = 4; });
  });
  it("leaves alone what's already moving", () => {
    const s = street();
    for (let i = 0; i < STILLS.settle; i++) { s.houses[0].rotation.y += 0.1; s.frame(); }
    expect(s.stills.tally.parts).toBeGreaterThan(10);
    expect(s.stills.tally.parts).toBeLessThanOrEqual(18);
    const twin = street();
    twin.houses[0].rotation.y = s.houses[0].rotation.y;
    expect(s.frame()).toEqual(drawn(twin.root));
  });
});

describe("what's hidden", () => {
  it("isn't worked out till it's seen, and then it's right", () => {
    const top = new THREE.Group(), mid = new THREE.Group(), leaf = new THREE.Mesh(box), free = new THREE.Mesh(box);
    top.add(mid);
    mid.add(leaf, free);
    free.position.x = 1;
    leaf.position.x = 1;
    leaf.matrixAutoUpdate = false;
    leaf.updateMatrix();
    top.updateMatrixWorld();
    mid.visible = false;
    top.position.x = 10;
    top.updateMatrixWorld();
    expect(leaf.matrixWorld.elements[12]).toBe(1);
    expect(free.getWorldPosition(new THREE.Vector3()).x).toBe(11); // (asked, it says)
    top.position.x = 20;
    top.updateMatrixWorld();
    mid.visible = true;
    top.updateMatrixWorld();
    expect(leaf.matrixWorld.elements[12]).toBe(21);
  });
  it('lights light every layer', () => {
    const g = new THREE.Group(), l = new THREE.PointLight();
    g.add(l);
    lightAll(g);
    const other = new THREE.Layers();
    other.set(1);
    expect(l.layers.test(other)).toBe(true);
  });
  it('lamps: always the same number of them, the ones that matter most, and none seen to go on or off', () => {
    expect(pickLamps([3, 1, 2])).toEqual([1, 1, 1]);
    const w = pickLamps([9, 1, 8, 2, 7, 3, 6, 4, 5, 0.5], 4);
    expect(w.filter((v) => v > 0).length).toBe(4);
    expect(w[0]).toBe(1);
    // (as one catches another up, the change is always a small one)
    let was = pickLamps([5, 4, 1], 2);
    for (let q = 1; q < 8; q += 0.02) {
      const now = pickLamps([5, 4, q], 2);
      now.forEach((v, i) => expect(Math.abs(v - was[i])).toBeLessThan(0.06));
      was = now;
    }
    const scene = new THREE.Scene(), eye = new THREE.PerspectiveCamera(), all = Array.from({ length: 20 }, (_, i) => { const l = new THREE.PointLight('#ffffff', 10); l.position.z = -i * 4; scene.add(l); return l; });
    new Lamps(scene);
    const lit = () => { scene.updateMatrixWorld(); scene.onBeforeRender(null as never, scene, eye, null as never, null as never, null as never); const l: THREE.PointLight[] = []; scene.traverseVisible((o) => { if ((o as THREE.PointLight).isPointLight && o.layers.test(eye.layers)) l.push(o as THREE.PointLight); }); return l; };
    expect(lit().length).toBe(LAMPS.most);
    all.slice(3).forEach((l) => (l.visible = false));
    expect(lit().length).toBe(LAMPS.most);
    expect(lit().filter((l) => l.intensity === 10).map((l) => l.matrixWorld.elements[14])).toEqual([0, -4, -8]);
  });
});
