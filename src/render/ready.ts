// Everything in a stage handed to the graphics card before you're let in. A picture or a shape goes over the first time it's
// drawn, and everything waits while it does: a boss's whole body, the moment it turns up. (Shaders: src/render/post.ts, warm.)
import * as THREE from 'three';

/** Every picture a material uses, whatever it's for. */
function pictures(m: THREE.Material, into: Set<THREE.Texture>): void {
  const see = (v: unknown) => { if ((v as THREE.Texture | null)?.isTexture && !(v as THREE.Texture & { isRenderTargetTexture?: boolean }).isRenderTargetTexture) into.add(v as THREE.Texture); };
  for (const v of Object.values(m)) see(v);
  for (const u of Object.values((m as THREE.ShaderMaterial).uniforms ?? {})) see(u?.value);
}

/** What's to go over for these: hidden or not. */
export function parcels(root: THREE.Object3D): { textures: THREE.Texture[]; shapes: THREE.BufferGeometry[] } {
  const textures = new Set<THREE.Texture>(), shapes = new Set<THREE.BufferGeometry>(), seen = new Set<THREE.Material>();
  root.traverse((o) => {
    const { geometry, material } = o as THREE.Mesh;
    if (geometry?.isBufferGeometry && geometry.attributes.position) shapes.add(geometry);
    for (const m of Array.isArray(material) ? material : material ? [material] : []) {
      if (seen.has(m)) continue;
      seen.add(m);
      pictures(m, textures);
    }
  });
  return { textures: [...textures], shapes: [...shapes] };
}

/** Sends them all: the pictures, and the shapes by drawing each, very small, to nowhere. */
export function sendAll(renderer: THREE.WebGLRenderer, root: THREE.Object3D): void {
  const { textures, shapes } = parcels(root);
  for (const t of textures) if (t.image) renderer.initTexture(t);
  const scene = new THREE.Scene(), plain = new THREE.MeshBasicMaterial(), to = new THREE.WebGLRenderTarget(4, 4), camera = new THREE.PerspectiveCamera(), was = renderer.getRenderTarget();
  for (const g of shapes) {
    const m = new THREE.Mesh(g, plain);
    m.frustumCulled = false;
    m.scale.setScalar(1e-4);
    m.position.z = -5;
    scene.add(m);
  }
  renderer.setRenderTarget(to);
  renderer.render(scene, camera);
  renderer.setRenderTarget(was);
  plain.dispose();
  to.dispose();
}

/** Everything there is, seen, for as long as `draw` takes: the first time a thing's really drawn, the card stops to work out how.
 *  (But its lights as they were: one more or one fewer, and every shader in the place would be made again.) */
export function allSeen(root: THREE.Object3D, draw: () => void): void {
  const hidden: THREE.Object3D[] = [], culled: THREE.Object3D[] = [], dark: THREE.Object3D[] = [];
  const see = (o: THREE.Object3D, seen: boolean) => {
    const now = seen && o.visible;
    if ((o as THREE.Light).isLight) {
      if (!now && o.visible) dark.push(o);
    } else {
      if (!o.visible) hidden.push(o);
      if (o.frustumCulled) culled.push(o);
    }
    for (const c of o.children) see(c, now);
  };
  see(root, true);
  for (const o of hidden) o.visible = true;
  for (const o of culled) o.frustumCulled = false;
  for (const o of dark) o.visible = false;
  try { draw(); } finally {
    for (const o of hidden) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
    for (const o of dark) o.visible = true;
  }
}
