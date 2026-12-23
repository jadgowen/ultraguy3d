const { THREE, GLTFExporter, CullMesh } = await import('/src/_film.ts');
const c = new CullMesh(new THREE.Scene()), log = [];
c.root.visible = true; for (const o of [c.frustum, c.brackets, c.light, c.head.children.find((q) => q.material === c.coat)]) o.removeFromParent();
let n = 0; const nm = (o, s) => (o.name = 'C_' + s);
nm(c.root, 'root'); nm(c.body, 'body'); nm(c.head, 'head'); nm(c.lens, 'lens'); nm(c.ring, 'ring');
c.blades.forEach((b, i) => { nm(b, 'blade' + i); nm(b.parent, 'bladepivot' + i); }); c.doors.forEach((d, i) => nm(d, 'door' + i)); c.reels.forEach((d, i) => nm(d, 'reel' + i));
c.slats.forEach((d, i) => nm(d, 'slat' + i)); c.bits.forEach((d, i) => nm(d, 'bit' + i));
const mats = new Map(); c.root.traverse((o) => { if (!o.name.startsWith('C_')) o.name = 'P' + n++ + '_' + (o.name || o.type); if (o.isLineSegments) o.visible = false;
  if (o.isMesh) { const m = o.material; if (!mats.has(m)) { mats.set(m, 1); m.name = 'CM_' + (o.name.split('_').pop()) + '_' + mats.size; log.push(m.name + ' ' + m.type + ' ' + m.color?.getHexString() + ' map' + !!m.map + ' ' + m.metalness + ' ' + m.roughness + ' op' + m.opacity); } } });
const tex = new Map(), sendTex = async (t, name) => {
  const im = t.image, w = im.width, h = im.height; let px = im.data; if (!px) { const k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d'); g.drawImage(im, 0, 0); px = g.getImageData(0, 0, w, h).data; }
  await fetch('http://127.0.0.1:5199/' + name, { method: 'POST', body: new Blob([new Uint8Array(px.buffer ?? px)]) }); log.push(`TEX ${name} ${w}x${h} ${px.constructor.name} ${px.length} flipY${t.flipY} repeat${t.repeat.toArray()} wrap${t.wrapS}`); };
for (const m of mats.keys()) for (const k of ['map', 'normalMap', 'roughnessMap']) { const t = m[k]; if (t && !tex.has(t)) { tex.set(t, 'tex' + k.toLowerCase() + tex.size); await sendTex(t, tex.get(t)); } if (t) { log.push(m.name + ' ' + k + ' ' + tex.get(t)); m[k] = null; } }
const lines = []; c.root.traverse((o) => { if (o.isLineSegments) lines.push(o); }); lines.forEach((o) => o.removeFromParent());
const F = 240, times = [], nodes = []; c.root.traverse((o) => { if (!o.isMesh || o.name.startsWith('C_')) nodes.push(o); });
const rec = nodes.map(() => ({ p: [], q: [], s: [] })), sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
c.pose(0, 1, 0, 0, 0, 1);
for (let f = 0; f < F; f++) {
  const t = f / 24; times.push(t);
  c.aperture = 0.2 + 0.18 * sm(4.0, 4.12, t) - 0.18 * sm(4.3, 4.45, t) + 1.02 * sm(4.65, 5.25, t) - 0.12 * sm(5.4, 5.8, t);
  c.pose(t * 0.55, 1 / 24, t > 5.7 ? 1 : 0, 0, 0, 1);
  c.framing += 0; 
  c.slats.forEach((s, i) => { s.rotation.x = -0.22 + Math.sin(t * 0.9 + i * 0.7) * 0.07; });
  c.bits.forEach((b, i) => { const a = i / 10 * 6.283 + t * 0.16; b.position.set(Math.cos(a) * (1.7 + (i % 3) * 0.35), 1.7 + Math.sin(i * 2.1 + t * 0.4) * 0.9, Math.sin(a) * (1.5 + (i % 2) * 0.4)); b.rotation.set(t * 0.3 + i, t * 0.2, 0); });
  nodes.forEach((o, i) => { rec[i].p.push(...o.position.toArray()); rec[i].q.push(...o.quaternion.toArray()); rec[i].s.push(...o.scale.toArray()); });
}
const still = (a, k) => a.every((v, i) => Math.abs(v - a[i % k]) < 1e-5), tracks = [];
nodes.forEach((o, i) => { if (!still(rec[i].p, 3)) tracks.push(new THREE.VectorKeyframeTrack(o.name + '.position', times, rec[i].p)); if (!still(rec[i].q, 4)) tracks.push(new THREE.QuaternionKeyframeTrack(o.name + '.quaternion', times, rec[i].q)); });
const post = async (root, name, clips) => { const b = await new GLTFExporter().parseAsync(root, { binary: true, animations: clips, onlyVisible: false }); await fetch('http://127.0.0.1:5199/' + name, { method: 'POST', body: new Blob([b]) }); log.push(name + ' ' + b.byteLength); };
await post(c.root, 'cullglb', [new THREE.AnimationClip('cull', F / 24, tracks)]);
log.push('tracks ' + tracks.length); return log.join('\n');
