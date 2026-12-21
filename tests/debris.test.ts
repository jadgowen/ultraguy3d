import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Debris } from '../src/render/debris';

/** A machine of a few boxes, broken up (pushed or not); where its parts have got to a moment later, on average. */
function blownTo(push?: { x: number; y: number; z: number }): number {
  const scene = new THREE.Scene();
  const d = new Debris(scene);
  const root = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), new THREE.MeshStandardMaterial());
    m.position.set(Math.cos(i) * 0.3, 0.2 * i, Math.sin(i) * 0.3);
    root.add(m);
  }
  scene.add(root);
  d.shatter(root, null, new Set(), new Map(), push);
  root.visible = false;
  d.update(0.2);
  const parts: THREE.Mesh[] = [];
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh && o.geometry instanceof THREE.BoxGeometry && o.visible && !root.children.includes(o)) parts.push(o);
  });
  expect(parts.length).toBeGreaterThan(3);
  return parts.reduce((s, p) => s + p.position.x, 0) / parts.length;
}

describe('a kill', () => {
  it('throws the machine\'s parts away from what killed it', () => {
    const still = Array.from({ length: 8 }, () => blownTo()).reduce((a, b) => a + b) / 8;
    const thrown = Array.from({ length: 8 }, () => blownTo({ x: 7, y: 2, z: 0 })).reduce((a, b) => a + b) / 8;
    expect(thrown - still).toBeGreaterThan(0.8); // (7 m/s for 0.2 s, give or take)
  });
});
