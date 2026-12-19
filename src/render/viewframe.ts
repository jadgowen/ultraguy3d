// What's round the way to the middle of everything (Mission 9): not chunks adrift in the dark, but the
// camera's own view, from the inside. You're in the frustum.
//  - Frames: every so often, a rectangle round the way, each a little bigger than the last (the view
//    widening away from the eye), and four lines from the eye behind you out through all their corners.
//  - Between the frames, down both sides and over the top: the depth buffer's slices, layer behind layer,
//    dark panels with their edges lit, so there's no looking out.
import * as THREE from 'three';

export interface ViewPlan {
  /** How far out from the middle (x = 0) nothing stands, at the start (it widens from there). */
  clear: number;
  /** How much wider each metre on. */
  widen: number;
}

const MID_Y = 4;
const STEP = 14;
const BAR = 0.8;

export function buildViewFrame(root: THREE.Object3D, lo: THREE.Vector3, hi: THREE.Vector3, plan: ViewPlan, rand: () => number): void {
  const parts: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const o = new THREE.Object3D();
  const put = (x: number, y: number, z: number, sx: number, sy: number, sz: number, colour: string) => {
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.updateMatrix();
    parts.push({ m: o.matrix.clone(), c: new THREE.Color(colour).offsetHSL(0, 0, (rand() - 0.5) * 0.03) });
  };
  const start = hi.z + 10, end = lo.z - 20;
  const half = (z: number) => {
    const w = plan.clear + (start - z) * plan.widen;
    return { w, h: w * 0.62 };
  };

  // The frames
  const frames: number[] = [];
  for (let z = start; z > end; z -= STEP) frames.push(z);
  for (const z of frames) {
    const { w, h } = half(z);
    put(0, MID_Y + h, z, 2 * w + BAR, BAR, BAR, '#4a4a5a');
    put(0, MID_Y - h, z, 2 * w + BAR, BAR, BAR, '#4a4a5a');
    put(-w, MID_Y, z, BAR, 2 * h, BAR, '#4a4a5a');
    put(w, MID_Y, z, BAR, 2 * h, BAR, '#4a4a5a');
  }
  // The slices between them: both sides and over the top, three deep, darker further back
  for (let i = 0; i + 1 < frames.length; i++) {
    const za = frames[i], zb = frames[i + 1];
    const { w, h } = half(zb);
    const len = za - zb - 1;
    const zm = (za + zb) / 2;
    for (let layer = 0; layer < 3; layer++) {
      const off = 1.5 + layer * 2.5;
      const shade = ['#3a3a48', '#30303c', '#262630'][layer];
      // (the near layer has slots in it, to see the layers behind)
      const pieces = layer === 0 ? 3 : 1;
      for (let k = 0; k < pieces; k++) {
        const pl = len / pieces - (layer === 0 ? 1.2 : 0);
        const pz = za - 0.5 - (len / pieces) * (k + 0.5);
        const hh = 2 * h * (layer === 0 ? 0.6 + rand() * 0.35 : 1);
        for (const side of [-1, 1]) put(side * (w + off), MID_Y - h + hh / 2, pz, 0.4, hh, pl, shade);
      }
      put(0, MID_Y + h + off, zm, 2 * (w + off), 0.4, len, shade);
    }
  }
  // Across the far end, past the hall: the far plane
  {
    const { w, h } = half(end);
    put(0, MID_Y, end - 4, 2 * w + 12, 2 * h + 12, 0.6, '#22222c');
  }

  const box = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, flatShading: true });
  const mesh = new THREE.InstancedMesh(box, mat, parts.length);
  parts.forEach((p, k) => {
    mesh.setMatrixAt(k, p.m);
    mesh.setColorAt(k, p.c);
  });
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  root.add(mesh);

  // Every edge lit
  const edge = new THREE.EdgesGeometry(box).getAttribute('position');
  const pts: number[] = [];
  const v = new THREE.Vector3();
  for (const p of parts) {
    for (let i = 0; i < edge.count; i++) {
      v.fromBufferAttribute(edge, i).applyMatrix4(p.m);
      pts.push(v.x, v.y, v.z);
    }
  }
  const edges = new THREE.BufferGeometry();
  edges.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const edgeLines = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: '#b8b8d8', transparent: true, opacity: 0.35 }));
  edgeLines.frustumCulled = false;
  root.add(edgeLines);

  // The lines from the eye, behind you, out through every frame's corners to the far plane
  const eye = new THREE.Vector3(0, MID_Y, start + plan.clear / plan.widen);
  const far = half(end);
  const rays: number[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) rays.push(eye.x, eye.y, eye.z, sx * far.w, MID_Y + sy * far.h, end);
  const rayLines = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rays, 3)),
    new THREE.LineBasicMaterial({ color: '#f0f0ff', transparent: true, opacity: 0.6 }),
  );
  rayLines.frustumCulled = false;
  root.add(rayLines);
}
