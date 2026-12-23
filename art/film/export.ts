// @ts-nocheck
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import * as boutM from './play/bout';
import * as load from './play/load';
import * as stage from './play/stage';
import * as loading from './play/loading';
export { THREE, boutM as bouts, load, stage, loading };

// --- a clock of our own: every frame's exactly as long as we say
const real = { raf: window.requestAnimationFrame.bind(window), now: performance.now.bind(performance) };
let queue = [], T = 0, on = false;
export function takeClock() {
  if (on) return; on = true; T = real.now();
  performance.now = () => T;
  window.requestAnimationFrame = (f) => { queue.push(f); return queue.length; };
  stage.renderer.render = () => {}; stage.post.present = () => {}; stage.post.once = () => {}; stage.renderer.compile = () => {};
}
export function dice(a) { Math.random = () => { let t = (a += 0x6d2b79f5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; }; }
export async function pump(n, dt = 1 / 60, each) {
  for (let i = 0; i < n; i++) {
    T += dt * 1000; const q = queue; queue = [];
    for (const f of q) f(T);
    each?.(i);
    if (i % 10 === 0) await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
  }
}
export const send = (name, body) => fetch('http://127.0.0.1:5199/' + name, { method: 'POST', body });
const nap = (ms) => new Promise((r) => setTimeout(r, ms));

export async function settle(max = 900) { takeClock(); await nap(60); for (let i = 0; i < max / 20 && (i < 3 || loading.isLoading()); i++) { await pump(20); await nap(5); } return !loading.isLoading(); }

const keepTex = new Map();
function plain(t, grey) {
  if (!t) return null; if (keepTex.has(t)) return keepTex.get(t);
  const im = t.image; if (!im) return null;
  const w = im.width, h = im.height, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (im.data) { const src = im.data, ch = src.length / (w * h), d = g.createImageData(w, h); for (let i = 0; i < w * h; i++) { for (let k = 0; k < 3; k++) d.data[i * 4 + k] = src[i * ch + Math.min(k, ch - 1)]; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); } else g.drawImage(im, 0, 0);
  const n = new THREE.CanvasTexture(c); for (const k of ['wrapS', 'wrapT', 'flipY', 'colorSpace', 'rotation', 'channel']) n[k] = t[k]; n.repeat.copy(t.repeat); n.offset.copy(t.offset); n.center.copy(t.center);
  keepTex.set(t, n); return n;
}

function bakeInstances(m) {
  const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, n = m.count, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, col = g.attributes.color, V = pos.count;
  if (n * V > 3e6 || !n) return null;
  const P = new Float32Array(n * V * 3), Nn = new Float32Array(n * V * 3), U = uv && new Float32Array(n * V * 2), C = (col || m.instanceColor) && new Float32Array(n * V * 3), M = new THREE.Matrix4(), N3 = new THREE.Matrix3(), v = new THREE.Vector3(), c = new THREE.Color(1, 1, 1);
  for (let i = 0; i < n; i++) { m.getMatrixAt(i, M); N3.getNormalMatrix(M); if (m.instanceColor) m.getColorAt(i, c);
    for (let k = 0; k < V; k++) { const o = (i * V + k) * 3; v.fromBufferAttribute(pos, k).applyMatrix4(M).toArray(P, o); if (nor) v.fromBufferAttribute(nor, k).applyMatrix3(N3).normalize().toArray(Nn, o); if (U) { U[(i * V + k) * 2] = uv.getX(k); U[(i * V + k) * 2 + 1] = uv.getY(k); }
      if (C) { C[o] = c.r * (col ? col.getX(k) : 1); C[o + 1] = c.g * (col ? col.getY(k) : 1); C[o + 2] = c.b * (col ? col.getZ(k) : 1); } } }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); if (nor) q.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); if (U) q.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (C) q.setAttribute('color', new THREE.BufferAttribute(C, 3));
  const r = new THREE.Mesh(q, m.material); r.position.copy(m.position); r.quaternion.copy(m.quaternion); r.scale.copy(m.scale); r.visible = m.visible; r.name = m.name; return r;
}

/** Films `secs` of what's on, and sends it all as `name`.glb with `name`.json by it. */
export async function shoot(name, secs, { fps = 24, sub = 1, each, within } = {}) {
  takeClock();
  const { scene, camera, hero } = stage, root = scene, log = [], F = Math.round(secs * fps), info = { hero: [], cam: [], boss: [], lights: [], notes: log };
  const heroRoot = hero?.root ?? hero;
  // what's in it, to begin with
  const nodes = []; root.updateMatrixWorld(true);
  const skip = (o) => o === camera || o === heroRoot || o === hero.hold || o.__hero;
  { const hs = [...Object.values(hero), hero.rig?.root].filter((v) => v?.isObject3D); hs.forEach((v) => { let p = v; while (p.parent && p.parent !== scene) p = p.parent; if (p !== load.stageRoot && p.parent === scene) p.__hero = true; }); }
  (function walk(o) { if (skip(o)) return; if (o !== root) nodes.push(o); o.children.forEach(walk); })(root);
  const rec = nodes.map(() => null), base = nodes.map((o) => [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray(), o.visible ? 1 : 0]), seen = nodes.map((o) => o.visible);
  const all = nodes.map(() => new Float32Array(F * 11));
  const w = new THREE.Vector3(), qn = new THREE.Quaternion();
  const most = new Map(); const solid = () => nodes.forEach((o) => { if (o.isMesh && o.visible) for (const m of [o.material].flat()) if (m.transparent) most.set(m, Math.max(most.get(m) ?? 0, m.opacity)); });
  for (let f = 0; f < F; f++) {
    solid(); nodes.forEach((o, i) => { const a = all[i], k = f * 11; a[k] = o.position.x; a[k + 1] = o.position.y; a[k + 2] = o.position.z; a[k + 3] = o.quaternion.x; a[k + 4] = o.quaternion.y; a[k + 5] = o.quaternion.z; a[k + 6] = o.quaternion.w; a[k + 7] = o.scale.x; a[k + 8] = o.scale.y; a[k + 9] = o.scale.z; a[k + 10] = o.visible ? 1 : 0; if (o.visible) seen[i] = true; });
    const s = load.sim; info.hero.push([s.player.pos.x, s.player.pos.y, s.player.pos.z, s.player.yaw]); camera.getWorldPosition(w); camera.getWorldQuaternion(qn); info.cam.push([...w.toArray(), ...qn.toArray(), camera.fov]); if (s.boss) info.boss.push([s.boss.pos.x, s.boss.pos.y, s.boss.pos.z, s.boss.mode]);
    each?.(f, s); await pump(sub, 1 / fps / sub);
  }
  root.traverse((o) => { if (o.isLight) { o.getWorldPosition(w); const t = o.target && o.target.getWorldPosition(new THREE.Vector3()); info.lights.push({ type: o.type, pos: w.toArray(), to: t?.toArray(), col: o.color.toArray(), ground: o.groundColor?.toArray(), k: o.intensity, dist: o.distance, on: o.visible }); } });
  info.fog = scene.fog && { col: scene.fog.color.toArray(), near: scene.fog.near, far: scene.fog.far, d: scene.fog.density }; info.bg = scene.background?.isColor ? scene.background.toArray() : !!scene.background;
  // strip it down to what'll go
  const gone = {}, drop = (o, why) => { gone[why] = (gone[why] ?? 0) + 1; o.__drop = true; };
  nodes.forEach((o, i) => { o.__i = i; o.__drop = false; if (!seen[i]) drop(o, 'hidden'); else if (o.isSprite || o.isPoints || o.isLine) drop(o, o.type); else if (o.isMesh) { const m = [o.material].flat()[0]; if (m.isShaderMaterial) drop(o, 'shader:' + (o.name || o.parent?.name || m.name)); else if (m.blending === THREE.AdditiveBlending) drop(o, 'additive'); else if (m.colorWrite === false || (m.transparent && (most.get(m) ?? m.opacity) < 0.02)) drop(o, 'clear'); else if (m.side === THREE.BackSide && m.isMeshBasicMaterial) drop(o, 'outline'); } });
  const out = new THREE.Scene(), tracks = [], times = Array.from({ length: F }, (_, i) => i / fps), mats = new Map(), geos = new Map(), byI = new Map();
  const mat = (m) => { if (mats.has(m)) return mats.get(m); const n = new THREE.MeshStandardMaterial({ color: m.color ?? 0xffffff, roughness: m.roughness ?? 0.8, metalness: m.metalness ?? 0, opacity: most.get(m) ?? m.opacity, transparent: m.transparent, side: m.side, vertexColors: m.vertexColors, flatShading: m.flatShading });
    n.map = plain(m.map); n.normalMap = plain(m.normalMap); if (m.normalScale) n.normalScale.copy(m.normalScale); n.roughnessMap = plain(m.roughnessMap); n.metalnessMap = plain(m.metalnessMap); n.alphaTest = m.alphaTest ?? 0; if (m.emissive) { n.emissive.copy(m.emissive); n.emissiveIntensity = 1; n.emissiveMap = plain(m.emissiveMap); }
    n.name = `m${mats.size}_${m.isMeshBasicMaterial ? 'basic' : 'std'}_e${(m.emissiveIntensity ?? 0).toFixed(2)}_v${m.vertexColors ? 1 : 0}_a${m.map && m.transparent ? 1 : 0}`; mats.set(m, n); return n; };
  const geo = (g) => { if (geos.has(g)) return geos.get(g); const n = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) { const a = g.attributes[k]; if (!a) continue; const s = k === 'uv' ? 2 : 3, d = new Float32Array(a.count * s); for (let i = 0; i < a.count; i++) for (let j = 0; j < s; j++) d[i * s + j] = a.getComponent(i, j); n.setAttribute(k, new THREE.BufferAttribute(d, s)); } if (g.index) n.setIndex([...g.index.array].slice(0, g.index.count)); const dr = g.drawRange; if (dr.count !== Infinity && n.index) n.setIndex([...n.index.array].slice(dr.start, dr.start + dr.count)); geos.set(g, n); return n; };
  let count = 0, tris = 0;
  (function copy(o, to) {
    if (skip(o) || o.__drop && !(o.isMesh && o.children.length)) return;
    let c;
    if (o === root) c = to; else {
      if (o.isInstancedMesh) { const b = o.__drop ? null : bakeInstances(o); c = b ? new THREE.Mesh(b.geometry, mat([o.material].flat()[0])) : new THREE.Object3D(); if (!b) log.push('inst dropped ' + o.count); }
      else if (o.isSkinnedMesh && !o.__drop) { const g = geo(o.geometry).clone(), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { o.getVertexPosition(i, v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); c = new THREE.Mesh(g, mat([o.material].flat()[0])); }
      else if (o.isMesh && !o.__drop) { c = new THREE.Mesh(geo(o.geometry), mat([o.material].flat()[0])); if (Array.isArray(o.material) && o.geometry.groups.length) { c.geometry = c.geometry.clone(); o.geometry.groups.forEach((g) => c.geometry.addGroup(g.start, g.count, g.materialIndex)); c.material = o.material.map(mat); } }
      else c = new THREE.Object3D();
      if (c.isMesh) { count++; tris += (c.geometry.index?.count ?? c.geometry.attributes.position.count) / 3; if (!c.geometry.attributes.normal) c.geometry.computeVertexNormals(); }
      const i = o.__i, a = all[i]; if (a === undefined) return; c.name = `n${i}_${(o.name || '').replace(/\W/g, '')}`;
      c.position.fromArray(a, 0); c.quaternion.fromArray(a, 3); c.scale.fromArray(a, 7); if (!a[10]) c.scale.setScalar(1e-4);
      const moves = (s, n) => { for (let f = 1; f < F; f++) for (let j = s; j < s + n; j++) if (Math.abs(a[f * 11 + j] - a[j]) > 1e-4) return true; return false; }, pick = (s, n) => { const r = []; for (let f = 0; f < F; f++) for (let j = s; j < s + n; j++) r.push(a[f * 11 + j]); return r; };
      if (moves(0, 3)) tracks.push(new THREE.VectorKeyframeTrack(c.name + '.position', times, pick(0, 3)));
      if (moves(3, 4)) tracks.push(new THREE.QuaternionKeyframeTrack(c.name + '.quaternion', times, pick(3, 4)));
      if (moves(7, 4)) { const r = []; for (let f = 0; f < F; f++) for (let j = 7; j < 10; j++) r.push(a[f * 11 + 10] ? a[f * 11 + j] : 1e-4); tracks.push(new THREE.VectorKeyframeTrack(c.name + '.scale', times, r)); }
      to.add(c);
    }
    o.children.forEach((k) => copy(k, c));
  })(root, out);
  // (bits with nothing in them)
  const prune = (o) => { [...o.children].forEach(prune); if (o.parent && !o.isMesh && !o.children.length) o.removeFromParent(); }; prune(out);
  const names = new Set(); out.traverse((o) => names.add(o.name)); const live = tracks.filter((t) => names.has(t.name.split('.')[0]));
  const glb = await new GLTFExporter().parseAsync(out, { binary: true, animations: live.length ? [new THREE.AnimationClip('a', F / fps, live)] : [], onlyVisible: false, maxTextureSize: 1024 });
  await send(name + '.glb', new Blob([glb])); info.stats = { count, tris, tracks: live.length, mats: mats.size, gone, mb: glb.byteLength / 1e6 }; await send(name + '.json', JSON.stringify(info));
  return info.stats;
}

export async function fight(who, wait, secs, name = who, seed = 7) { takeClock(); dice(seed); boutM.startRematch(who, false); await settle(); await pump(Math.round(wait * 60), 1 / 60, () => { load.sim.hp = 28; }); const r = await shoot(name, secs, { sub: 2, each: (f, q) => { q.hp = 28; } }); return [r.count, Math.round(r.tris), r.tracks, Math.round(r.mb)]; }
