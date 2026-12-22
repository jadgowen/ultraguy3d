// The stages' own machines (src/game/kin.ts), built out of what each stage is made of. All face -Z.
//   JACK: a toy box, stars on it, a crank at its side; the lid flies up and out comes a grin on a spring.
//   RIPSAW: a toothed steel disc with one eye in its hub, running on its edge, sparks coming off it.
//   PUFFER: a round tin fish, spines folded flat; blown up, it's nearly all spine.
//   MOTH: a lamp for a body, four wings of paper and wire.
//   WISP: a flame in a wire cage, with no lantern round it, and eyes in it.
//   THUMPER: a stone block with a face carved in it (it isn't happy), gold bands round it.
//   STUTTER: a man in panes, never quite lined up; its next place marked in wire.
//   TANK: a clockwork one, olive and red, a key turning in its back.
//   CRANE: one sheet of paper, folded; and then folded into a dart.
//   NEEDLE: a steel needle as long as you are, a red thread through its eye.
//   MOON: a little grey moon with a door in it, and plates going round.
import * as THREE from 'three';
import { type Enemy } from '../game/enemies';
import { CRANE, JACK, MOON, NEEDLE, PUFFER, STUTTER, THUMPER, type KinKind, jackHead, moonPlate } from '../game/kin';
import { type EnemyModel, DARK, RUBBER, STEEL, add, bolts, box, cyl, flashable, geo, group, rbox, sph, spring, std } from './enemyModels';

const glow = (c: string, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o === 1 });
const light = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
/** 0 to 1 over `secs` of what it's doing. */
const through = (e: Enemy, secs: number) => Math.min(1, e.k!.t / secs);
/** A flat shape, cut out. */
const cut = (key: string, pts: readonly [number, number][], thick = 0.02) => geo(`cut${key}`, () => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);
});
const star = (r: number): [number, number][] => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r * 0.42 : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
/** Triangles, flat. */
const tris = (key: string, pts: readonly number[]) => geo(`tris${key}`, () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...pts], 3)); g.computeVertexNormals(); return g; });

function jack(): EnemyModel {
  const root = new THREE.Group(), shell = flashable('#d8364a', { roughness: 0.42 }), trim = std('#ffcf3a', { roughness: 0.35, metalness: 0.2 }), blue = std('#2a5ac8', { roughness: 0.45 });
  const b = group(root);
  add(b, rbox(0.94, 0.86, 0.94, 0.06), shell.mat, 0, -0.05, 0);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(b, box(0.1, 0.9, 0.1), trim, x * 0.45, -0.05, z * 0.45);
  for (let i = 0; i < 4; i++) { const f = group(b); f.rotation.y = (i * Math.PI) / 2; add(f, cut('jackstar', star(0.27)), i % 2 ? blue : trim, 0, -0.05, -0.48); }
  // Its crank
  const crank = group(b, 0.5, -0.02, 0);
  add(crank, cyl(0.035, 0.035, 0.16, 8), STEEL()).rotation.z = Math.PI / 2;
  add(crank, box(0.04, 0.26, 0.05), STEEL(), 0.08, 0.12, 0);
  add(crank, sph(0.055, 10, 8), trim, 0.13, 0.24, 0);
  const lid = group(b, 0, 0.4, 0.45);
  add(lid, rbox(1, 0.1, 1, 0.04), blue, 0, 0.03, -0.45);
  // Him
  const out = group(root), face = flashable('#f6ead2', { roughness: 0.55 }), coil = add(out, spring(0.2, 1, 9, 0.035), STEEL()), head = group(out);
  add(head, sph(0.36, 20, 16), face.mat);
  add(head, sph(0.085, 12, 10), std('#e0303a', { roughness: 0.3 }), 0, -0.02, -0.38);
  for (const s of [-1, 1]) {
    add(head, sph(0.075, 10, 8), glow('#101018'), s * 0.14, 0.09, -0.31).scale.set(1, 1.5, 0.5);
    add(head, geo('jackcheek', () => new THREE.CircleGeometry(0.06, 14).rotateY(Math.PI)), std('#ff8a8a'), s * 0.21, -0.08, -0.31).lookAt(new THREE.Vector3(s * 0.8, -0.2, -1));
    const horn = group(head, s * 0.2, 0.26, 0);
    horn.rotation.z = -s * 0.75;
    add(horn, cyl(0.02, 0.15, 0.42, 10), s > 0 ? shell.mat : blue, 0, 0.18, 0);
    add(horn, sph(0.06, 10, 8), trim, 0, 0.42, 0);
  }
  const grin = add(head, geo('jackgrin', () => new THREE.TorusGeometry(0.19, 0.028, 6, 18, Math.PI).rotateZ(Math.PI)), glow('#7a1020'), 0, -0.08, -0.31);
  add(head, geo('jackruff', () => new THREE.CylinderGeometry(0.2, 0.42, 0.12, 12, 1)), trim, 0, -0.34, 0);
  const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3();
  return {
    root, flashMats: [shell, face],
    animate(e, time) {
      const k = e.k!, m = k.mode, w = m === 'wind' ? through(e, JACK.wind) : 0, open = m === 'pop' || m === 'open' ? 1 : m === 'back' ? 1 - through(e, JACK.back) : 0;
      root.rotation.y = e.yaw;
      b.rotation.z = Math.sin(time * 46) * 0.07 * w;
      b.scale.set(1 + w * 0.06, 1 - w * 0.12 + (e.grounded ? 0 : 0.08), 1 + w * 0.06);
      crank.rotation.x = m === 'wind' ? k.t * k.t * 50 : m === 'shut' ? Math.sin(time * 1.4) * 0.3 : crank.rotation.x;
      lid.rotation.x = open * 2.2 + w * Math.abs(Math.sin(time * 30)) * 0.18;
      out.visible = open > 0;
      if (!open) return;
      const h = jackHead(e);
      out.rotation.y = -e.yaw;
      head.position.set(h.x - e.pos.x, h.y - e.pos.y, h.z - e.pos.z);
      d.copy(head.position).sub(coil.position.set(0, 0.1, 0));
      const l = Math.max(0.05, d.length());
      coil.position.addScaledVector(d, 0.5);
      coil.scale.set(1, l, 1);
      coil.quaternion.setFromUnitVectors(up, d.divideScalar(l));
      head.rotation.set(m === 'open' ? 0.35 + Math.sin(time * 9) * 0.2 * (1 - through(e, JACK.open)) : 0, Math.atan2(-k.dir.x, -k.dir.z), Math.sin(time * 7) * 0.2 * (m === 'open' ? 1 : 0));
      grin.scale.y = m === 'open' ? 0.5 : 1.2;
    },
  };
}

function ripsaw(): EnemyModel {
  const root = new THREE.Group(), lean = group(root), wheel = group(lean), shell = flashable('#b8c0c8', { metalness: 0.6, roughness: 0.3 });
  const teeth = geo('ripteeth', () => {
    const s = new THREE.Shape(), n = 16;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = ((i + 0.72) / n) * Math.PI * 2; if (!i) s.moveTo(0.5, 0); else s.lineTo(Math.cos(a) * 0.5, Math.sin(a) * 0.5); s.lineTo(Math.cos(b) * 0.66, Math.sin(b) * 0.66); }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4, h = new THREE.Path(); h.absarc(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.07, 0, Math.PI * 2, true); s.holes.push(h); }
    return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).translate(0, 0, -0.025).rotateY(Math.PI / 2);
  });
  add(wheel, teeth, shell.mat);
  const red = std('#c82a34', { roughness: 0.4 });
  add(wheel, geo('ripring', () => new THREE.TorusGeometry(0.44, 0.02, 6, 32).rotateY(Math.PI / 2)), red);
  // Its hub keeps still, with an eye each side
  const hub = group(lean), eye = new THREE.MeshBasicMaterial({ color: '#ff5030' });
  add(hub, cyl(0.2, 0.2, 0.26, 20), DARK()).rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) { add(hub, geo('ripeye', () => new THREE.CylinderGeometry(0.1, 0.1, 0.02, 16).rotateZ(Math.PI / 2)), eye, s * 0.135, 0, 0); bolts(hub, [], 0); }
  add(hub, box(0.18, 0.05, 0.18), eye, 0, 0, -0.16);
  const hot = light('#ffb040', 0), ring = add(lean, geo('riphot', () => new THREE.TorusGeometry(0.62, 0.05, 6, 32).rotateY(Math.PI / 2)), hot);
  void ring;
  return {
    root, noShadow: [ring], flashMats: [shell],
    animate(e, time) {
      const m = e.k!.mode, w = m === 'wind' ? through(e, 0.75) : 0;
      root.rotation.y = e.yaw;
      wheel.rotation.x = m === 'stuck' ? wheel.rotation.x : wheel.rotation.x - (m === 'cut' ? 0.75 : m === 'wind' ? 0.2 + w * 0.7 : e.aware ? 0.16 : 0.02);
      lean.rotation.z = m === 'roll' ? Math.sin(time * 2 + e.phase) * 0.16 + (e.aware ? 0.14 * e.k!.side : 0) : m === 'stuck' ? 0.4 * e.k!.side + Math.sin(time * 40) * 0.05 : 0;
      lean.position.set(0, m === 'stuck' ? -0.12 : 0.12 + w * 0.05, Math.sin(time * 60) * 0.03 * w);
      hot.opacity = m === 'cut' ? 0.55 : w * 0.45;
      eye.color.set(m === 'stuck' ? '#ffe23a' : m === 'roll' ? '#ff5030' : '#ff2050');
    },
  };
}

function puffer(): EnemyModel {
  const root = new THREE.Group(), body = group(root), shell = flashable('#e8a23a', { roughness: 0.35, metalness: 0.25 }), belly = std('#f6ecd0', { roughness: 0.5 }), spine = std('#5a3a1a', { roughness: 0.5 });
  add(body, sph(0.42, 22, 16), shell.mat);
  add(body, sph(0.4, 18, 12), belly, 0, -0.06, 0).scale.set(0.98, 0.98, 0.98);
  for (let i = 0; i < 9; i++) { const a = i * 2.4; add(body, geo('pufspot', () => new THREE.CircleGeometry(0.06, 12)), spine, Math.cos(a) * 0.3, 0.3, Math.sin(a) * 0.3).lookAt(Math.cos(a) * 3, 2.6, Math.sin(a) * 3); }
  const lids: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    add(body, sph(0.13, 14, 12), std('#ffffff', { roughness: 0.1 }), s * 0.24, 0.13, -0.29);
    add(body, sph(0.065, 10, 8), glow('#14141c'), s * 0.26, 0.13, -0.385);
    lids.push(add(body, geo('puflid', () => new THREE.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), shell.mat, s * 0.24, 0.14, -0.29));
  }
  add(body, geo('pufmouth', () => new THREE.TorusGeometry(0.075, 0.03, 8, 14)), std('#d86a4a'), 0, -0.07, -0.42);
  const fins = [-1, 1].map((s) => { const f = group(body, s * 0.38, 0, 0.05); add(f, cut('puffin', [[0, -0.1], [0.28, -0.18], [0.34, 0], [0.26, 0.16], [0, 0.1]]), std('#d8702a', { side: THREE.DoubleSide })).scale.x = s; return f; });
  const tail = group(body, 0, 0, 0.4);
  add(tail, cut('puftail', [[0, -0.05], [0.26, -0.2], [0.2, 0], [0.26, 0.2], [0, 0.05]]), std('#d8702a')).rotation.y = -Math.PI / 2;
  // Spines, all over
  const spines: THREE.Group[] = [];
  for (let i = 0; i < 34; i++) {
    const y = 1 - ((i + 0.5) / 34) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, n = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    if (n.z < -0.75) continue;
    const g = group(body, n.x * 0.4, n.y * 0.4, n.z * 0.4);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    add(g, cyl(0, 0.035, 0.3, 6), spine, 0, 0.13, 0);
    spines.push(g);
  }
  return {
    root, flashMats: [shell],
    animate(e, time) {
      const k = e.k!, w = k.mode === 'wind' ? through(e, PUFFER.wind) : 0, flat = k.mode === 'flat' ? 1 - through(e, PUFFER.flat) : 0;
      root.rotation.y = e.yaw + (flat ? k.t * 16 * flat : 0);
      body.rotation.z = Math.sin(time * 2 + e.phase) * 0.12;
      const s = 1 + w * 1.05 + Math.sin(time * 50) * 0.03 * w;
      body.scale.set(s * (1 - flat * 0.35), s * (1 - flat * 0.3), s * (1 + flat * 0.25));
      for (const [i, g] of spines.entries()) g.scale.set(1, 0.25 + w * 1.5 - flat * 0.24 + Math.sin(time * 3 + i) * 0.04, 1);
      for (const [i, f] of fins.entries()) f.rotation.y = (i ? 1 : -1) * (0.3 + Math.sin(time * (14 + w * 30)) * 0.5);
      tail.rotation.y = Math.sin(time * 9) * 0.5;
      for (const l of lids) l.rotation.x = w ? -0.9 : -0.15;
    },
  };
}

function moth(): EnemyModel {
  const root = new THREE.Group(), body = group(root), shell = flashable('#8a7a5a', { roughness: 0.9 }), wing = flashable('#e8d8a8', { roughness: 0.85, side: THREE.DoubleSide, transparent: true, opacity: 0.94 }), dark = std('#4a3a28', { roughness: 0.9, side: THREE.DoubleSide });
  const lamp = new THREE.MeshBasicMaterial({ color: '#ffe9a0' }), halo = light('#ffd060', 0.25);
  add(body, sph(0.13, 14, 12), shell.mat, 0, 0.02, -0.08).scale.set(1, 1, 1.3);
  const ab = add(body, sph(0.12, 14, 12), lamp, 0, -0.02, 0.2);
  ab.scale.set(1, 1, 1.9);
  for (let i = 0; i < 4; i++) add(body, geo('mothrib', () => new THREE.TorusGeometry(0.12, 0.012, 5, 16)), dark, 0, -0.02, 0.06 + i * 0.09).scale.setScalar(1 - Math.abs(i - 1.4) * 0.12);
  const ha = add(body, sph(0.3, 14, 10), halo, 0, 0, 0.2);
  add(body, sph(0.1, 12, 10), dark, 0, 0.03, -0.28);
  const eyes = new THREE.MeshBasicMaterial({ color: '#ff5a3a' });
  for (const s of [-1, 1]) {
    add(body, sph(0.045, 10, 8), eyes, s * 0.075, 0.06, -0.33);
    const f = group(body, s * 0.04, 0.1, -0.32);
    f.rotation.set(-0.7, 0, -s * 0.5);
    add(f, cyl(0.008, 0.008, 0.26, 4), dark, 0, 0.13, 0);
    for (let i = 0; i < 5; i++) add(f, box(0.1 - i * 0.014, 0.008, 0.008), dark, 0, 0.07 + i * 0.045, 0);
  }
  const FORE: [number, number][] = [[0, -0.04], [0.28, -0.36], [0.74, -0.42], [0.8, -0.24], [0.6, 0.02], [0.2, 0.12]], HIND: [number, number][] = [[0, 0], [0.3, -0.04], [0.55, 0.1], [0.5, 0.36], [0.26, 0.42], [0.06, 0.2]];
  const wings = [-1, 1].flatMap((s) => [FORE, HIND].map((p, j) => {
    const g = group(body, s * 0.07, 0.05, j ? 0.06 : -0.06), m = add(g, cut(`moth${j}`, p, 0.012), wing.mat);
    m.rotation.x = Math.PI / 2;
    m.scale.x = s;
    add(g, geo('motheye', () => new THREE.RingGeometry(0.05, 0.09, 18).rotateX(-Math.PI / 2)), dark, s * (j ? 0.34 : 0.5), 0.012, j ? 0.2 : -0.2);
    add(g, geo('mothdot', () => new THREE.CircleGeometry(0.035, 12).rotateX(-Math.PI / 2)), eyes, s * (j ? 0.34 : 0.5), 0.013, j ? 0.2 : -0.2);
    return { g, s, j };
  }));
  return {
    root, noShadow: [ha], flashMats: [shell, wing],
    animate(e, time) {
      const m = e.k!.mode, w = m === 'wind';
      root.rotation.y = e.yaw;
      body.rotation.x = m === 'dive' ? Math.atan2(e.vel.y, Math.hypot(e.vel.x, e.vel.z) || 1) : w ? 0.5 : Math.sin(time * 3 + e.phase) * 0.2;
      for (const q of wings) q.g.rotation.z = q.s * (w ? 1.15 + Math.sin(time * 60) * 0.04 : m === 'dive' ? 0.35 : Math.sin(time * 24 + e.phase - q.j * 0.7) * 0.85);
      lamp.color.set(w ? '#ffffff' : '#ffe9a0');
      halo.opacity = w ? 0.5 : 0.22 + Math.sin(time * 5) * 0.05;
      eyes.color.set(w && Math.floor(time * 20) % 2 ? '#ffffff' : '#ff5a3a');
    },
  };
}

function wisp(): EnemyModel {
  const root = new THREE.Group(), body = group(root), shell = flashable('#3a4438', { roughness: 0.5, metalness: 0.5 });
  const fire = [['#4affb0', 0.36, 0.3], ['#a8ffdc', 0.24, 0.5], ['#ffffff', 0.13, 0.9]].map(([c, r, o]) => { const g = add(body, geo(`wisp${r}`, () => { const q = new THREE.SphereGeometry(r as number, 16, 14), p = q.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i) / (r as number); if (y > 0) { const s = 1 - y * 0.8; p.setXYZ(i, p.getX(i) * s, p.getY(i) * 1.9, p.getZ(i) * s); } } return q; }), light(c as string, o as number)); return g; });
  const eyes = [-1, 1].map((s) => add(body, sph(0.05, 10, 8), glow('#06281c'), s * 0.1, 0.02, -0.24));
  // Wires, where a lantern was
  const cage = group(root);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2, m = add(cage, geo('wispwire', () => new THREE.TorusGeometry(0.46, 0.014, 5, 20, Math.PI).rotateZ(-Math.PI / 2)), shell.mat); m.rotation.y = a; m.scale.y = 1.15; }
  add(cage, geo('wispbelt', () => new THREE.TorusGeometry(0.46, 0.018, 5, 26).rotateX(Math.PI / 2)), shell.mat);
  add(cage, geo('wisploop', () => new THREE.TorusGeometry(0.08, 0.016, 5, 14)), shell.mat, 0, 0.61, 0);
  const halo = add(root, sph(0.9, 18, 12), light('#50ffb0', 0.08));
  return {
    root, noShadow: [...fire, halo], flashMats: [shell],
    animate(e, time) {
      const k = e.k!, m = k.mode, on = m === 'out' ? 0 : m === 'fade' ? 1 - through(e, 0.35) : m === 'lit' && k.n === 0 ? Math.min(1, k.t / 0.3) : 1, w = m === 'wind' ? through(e, 0.55) : 0;
      root.visible = on > 0.02;
      root.rotation.y = e.yaw;
      cage.rotation.y = time * 0.7;
      cage.scale.setScalar(0.2 + on * 0.8);
      cage.rotation.z = Math.sin(time * 1.9 + e.phase) * 0.15;
      for (const [i, f] of fire.entries()) { const q = on * (1 + w * 0.5) * (1 + Math.sin(time * (11 + i * 5) + e.phase) * 0.08); f.scale.set(q, q * (1 + Math.sin(time * 17 + i) * 0.14), q); f.position.x = Math.sin(time * 6 + i) * 0.02; }
      for (const q of eyes) q.scale.set(1, (w ? 0.4 : 1.3) * on, 1);
      halo.scale.setScalar(on * (1 + w * 0.6));
    },
  };
}

function thumper(): EnemyModel {
  const root = new THREE.Group(), body = group(root), shell = flashable('#6a6478', { roughness: 0.85 }), gold = std('#e0b040', { metalness: 0.5, roughness: 0.32 }), dark = std('#2a2634', { roughness: 0.9 });
  add(body, rbox(1.12, 1.02, 1.12, 0.09), shell.mat);
  for (const y of [-0.38, 0.4]) add(body, rbox(1.18, 0.12, 1.18, 0.03), gold, 0, y, 0);
  const lit = new THREE.MeshBasicMaterial({ color: '#b080ff' }), brows: THREE.Mesh[] = [];
  // A face on every side: it's looking at you whichever way it turns
  for (let i = 0; i < 4; i++) {
    const f = group(body);
    f.rotation.y = (i * Math.PI) / 2;
    for (const s of [-1, 1]) {
      add(f, box(0.26, 0.17, 0.06), dark, s * 0.25, 0.1, -0.55);
      add(f, box(0.13, 0.09, 0.05), lit, s * 0.22, 0.08, -0.57);
      const b = add(f, box(0.34, 0.08, 0.1), shell.mat, s * 0.25, 0.24, -0.57);
      b.rotation.z = s * 0.32;
      b.userData.s = s;
      brows.push(b);
    }
    add(f, box(0.56, 0.14, 0.06), dark, 0, -0.19, -0.55);
    for (let t = 0; t < 5; t++) add(f, box(0.075, 0.1, 0.05), std('#e8e2d0'), -0.2 + t * 0.1, t % 2 ? -0.21 : -0.17, -0.57);
  }
  // What holds it up: a violet light under it, and teeth to land on
  const jet = light('#a070ff', 0.4), jets = add(body, geo('thumpjet', () => new THREE.CylinderGeometry(0.36, 0.08, 0.9, 16, 1, true)), jet, 0, -0.95, 0);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) add(body, geo('thumptooth', () => new THREE.ConeGeometry(0.12, 0.24, 8).rotateX(Math.PI)), STEEL(), x * 0.36, -0.6, z * 0.36);
  const shadow = add(root, geo('thumpring', () => new THREE.RingGeometry(0.72, 0.9, 36).rotateX(-Math.PI / 2)), light('#ff4060', 0)), waves = [0, 1].map(() => add(root, geo('thumpwave', () => new THREE.TorusGeometry(1, 0.05, 6, 48).rotateX(Math.PI / 2)), light('#c080ff', 0.8)));
  return {
    root, noShadow: [jets, shadow, ...waves], flashMats: [shell],
    animate(e, time) {
      const m = e.k!.mode, w = m === 'wind' ? through(e, THUMPER.wind) : 0;
      body.rotation.y = e.yaw;
      body.position.set(Math.sin(time * 70) * 0.06 * w, m === 'stuck' ? -0.14 : 0, Math.cos(time * 63) * 0.06 * w);
      body.scale.set(m === 'fall' ? 0.92 : m === 'stuck' && e.k!.t < 0.12 ? 1.15 : 1, m === 'fall' ? 1.14 : m === 'stuck' && e.k!.t < 0.12 ? 0.8 : 1, m === 'fall' ? 0.92 : 1);
      jets.visible = m === 'hang' || m === 'wind';
      jets.scale.y = 1 + Math.sin(time * 30) * 0.15 - w * 0.8;
      lit.color.set(m === 'stuck' ? '#5a4a70' : w || m === 'fall' ? '#ff3050' : '#b080ff');
      for (const b of brows) b.rotation.z = (b.userData.s as number) * (m === 'stuck' ? -0.3 : 0.32 + w * 0.2);
      // Where it'll land
      const on = e.aware && (m === 'hang' || m === 'wind' || m === 'fall');
      shadow.visible = on && e.pos.y > e.spawn.y - 20;
      shadow.position.y = -THUMPER.high + 0.06;
      (shadow.material as THREE.MeshBasicMaterial).opacity = m === 'hang' ? 0.18 : 0.75;
      shadow.visible = shadow.visible && m !== 'fall';
      waves.forEach((q, i) => { const r = e.rings?.[i]; q.visible = !!r; if (r) { q.position.set(r.x - e.pos.x, r.y - e.pos.y + 0.12, r.z - e.pos.z); q.scale.set(r.r, 3, r.r); (q.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - (r.r / THUMPER.reach) ** 3); } });
    },
  };
}

function stutter(): EnemyModel {
  const root = new THREE.Group(), body = group(root), a = flashable('#30ffd0', { roughness: 0.3, emissive: '#0a4a3a' }), b = flashable('#ff40c0', { roughness: 0.3, emissive: '#4a0a34' }), dark = std('#141824', { roughness: 0.4 });
  // A man, in slices
  const SLICES: [number, number, number, number][] = [[0.95, 0.3, 0.34, 0], [0.72, 0.2, 0.28, 0], [0.5, 0.62, 0.36, 0], [0.28, 0.5, 0.34, 0], [0.08, 0.42, 0.3, 0], [-0.14, 0.5, 0.3, 1], [-0.36, 0.46, 0.28, 1]];
  const slices = SLICES.map(([y, w, d, legs], i) => {
    const g = group(body, 0, y - 0.12, 0);
    if (legs) for (const s of [-1, 1]) add(g, box(0.18, 0.19, d), i % 2 ? a.mat : dark, s * 0.15, 0, 0);
    else { add(g, box(w, 0.19, d), i % 3 === 1 ? dark : i % 2 ? b.mat : a.mat); if (i === 2 || i === 3) for (const s of [-1, 1]) add(g, box(0.15, 0.19, 0.2), i === 2 ? b.mat : a.mat, s * 0.44, 0, 0); }
    return g;
  });
  const eye = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  add(slices[0], box(0.24, 0.055, 0.02), eye, 0, 0.01, -0.18);
  const blade = add(body, geo('stutarc', () => new THREE.RingGeometry(0.7, STUTTER.reach, 28, 1, 0, Math.PI * 2).rotateX(-Math.PI / 2)), light('#60ffe0', 0));
  // Where it'll be next
  const next = group(root), wire = new THREE.LineBasicMaterial({ color: '#60ffe0', transparent: true, opacity: 0.9 });
  for (const [y, w, d] of SLICES) next.add(new THREE.LineSegments(geo(`stutw${w}${d}`, () => new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.19, d))), wire).translateY(y - 0.12));
  const spot = add(next, geo('stutspot', () => new THREE.RingGeometry(STUTTER.reach - 0.09, STUTTER.reach, 40).rotateX(-Math.PI / 2)), light('#ff40c0', 0.8), 0, -0.46, 0);
  return {
    root, noShadow: [blade, spot], flashMats: [a, b],
    animate(e, time) {
      const k = e.k!, m = k.mode, w = m === 'mark' ? through(e, STUTTER.mark) : 0, tick = Math.floor(time * (m === 'lag' ? 7 : 24));
      root.rotation.y = 0;
      body.rotation.y = e.yaw;
      slices.forEach((g, i) => { const h = Math.sin(tick * 91.7 + i * 47.3) * 43758.5, r = h - Math.floor(h), off = r > (m === 'lag' ? 0.8 : 0.45) ? (r - 0.7) * (0.35 + w * 0.8) : 0; g.position.x = off; g.position.z = -off * 0.4; g.visible = !(w > 0.75 && r > 0.5); });
      next.visible = m === 'mark';
      if (next.visible) { next.position.set(k.at.x - e.pos.x, k.at.y - e.pos.y, k.at.z - e.pos.z); next.rotation.y = e.yaw; wire.opacity = Math.floor(time * 18) % 2 ? 0.95 : 0.35 + w * 0.4; spot.scale.setScalar(1.5 - w * 0.5); }
      (blade.material as THREE.MeshBasicMaterial).opacity = m === 'swipe' ? 0.75 : m === 'lag' && k.t < 0.18 ? 0.75 * (1 - k.t / 0.18) : 0;
      blade.position.y = -0.1;
    },
  };
}

function tank(): EnemyModel {
  const root = new THREE.Group(), hull = group(root), shell = flashable('#6a7a3a', { roughness: 0.4, metalness: 0.3 }), red = std('#c83a2a', { roughness: 0.4 }), brass = std('#d8a83a', { metalness: 0.6, roughness: 0.3 });
  add(hull, rbox(0.66, 0.26, 0.98, 0.05), shell.mat, 0, -0.12, 0);
  add(hull, box(0.7, 0.05, 1.02), red, 0, -0.02, 0);
  for (const s of [-1, 1]) {
    add(hull, rbox(0.2, 0.34, 1.12, 0.1), RUBBER(), s * 0.42, -0.31, 0);
    for (let i = 0; i < 4; i++) add(hull, geo('tankwheel', () => new THREE.CylinderGeometry(0.11, 0.11, 0.05, 14).rotateZ(Math.PI / 2)), i % 2 ? brass : red, s * 0.53, -0.32, -0.38 + i * 0.25);
  }
  const treads = [-1, 1].flatMap((s) => Array.from({ length: 7 }, (_, i) => ({ m: add(hull, box(0.22, 0.03, 0.06), DARK(), s * 0.42, -0.13, 0), i })));
  const key = group(hull, 0, 0.06, 0.56);
  add(key, cyl(0.03, 0.03, 0.22, 8), brass).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) add(key, geo('tankkey', () => new THREE.TorusGeometry(0.1, 0.03, 6, 16)), brass, s * 0.1, 0, 0.12);
  const turret = group(root, 0, 0.18, 0);
  add(turret, cyl(0.24, 0.3, 0.24, 18), shell.mat);
  add(turret, cyl(0.12, 0.12, 0.08, 14), red, 0.04, 0.15, 0.05);
  add(turret, cut('tankstar', star(0.09)), std('#f4f0e0'), 0.29, 0, 0).rotation.y = Math.PI / 2;
  const gun = group(turret, 0, 0.03, -0.2), barrel = add(gun, cyl(0.07, 0.085, 0.62, 14), DARK(), 0, 0, -0.3);
  barrel.rotation.x = -Math.PI / 2;
  add(gun, geo('tankmuz', () => new THREE.TorusGeometry(0.08, 0.025, 6, 16)), red, 0, 0, -0.6);
  const lampM = new THREE.MeshBasicMaterial({ color: '#ff4030' }), lamp = add(turret, sph(0.05, 10, 8), lampM, -0.12, 0.16, 0.05);
  void lamp;
  let kick = 0, was = '';
  return {
    root, flashMats: [shell],
    animate(e, time) {
      const k = e.k!, m = k.mode, w = m === 'wind' ? through(e, 0.7) : 0, run = Math.hypot(e.vel.x, e.vel.z);
      if (was === 'wind' && m === 'drive' && k.cool > 1.8) kick = 1;
      was = m;
      kick = Math.max(0, kick - 0.06);
      hull.rotation.y = e.yaw;
      hull.position.y = Math.sin(time * 24) * 0.012 * (run ? 1 : 0.3);
      hull.rotation.x = kick * 0.12;
      for (const { m: t, i } of treads) { const q = ((i / 7 + time * run * 0.35) % 1) - 0.5; t.position.z = -q; }
      key.rotation.z = time * (run ? 5 : 1.5);
      turret.rotation.y = Math.atan2(-k.dir.x, -k.dir.z);
      gun.rotation.x = 0.35 + w * 0.5;
      gun.position.z = -0.2 + kick * 0.2 + w * 0.05;
      lampM.color.set(w && Math.floor(time * 14) % 2 ? '#ffffff' : '#ff4030');
    },
  };
}

function crane(): EnemyModel {
  const root = new THREE.Group(), body = group(root), paper = flashable('#f8f2ea', { roughness: 0.92, side: THREE.DoubleSide, flatShading: true }), pink = flashable('#f0a8c0', { roughness: 0.92, side: THREE.DoubleSide, flatShading: true });
  // Body, neck, head, tail: folds of one sheet
  add(body, tris('craneb', [0, 0.16, 0, -0.13, 0, -0.26, 0, -0.14, 0, 0, 0.16, 0, 0, -0.14, 0, 0.13, 0, -0.26, 0, 0.16, 0, 0, -0.14, 0, -0.13, 0, 0.26, 0, 0.16, 0, 0.13, 0, 0.26, 0, -0.14, 0]), paper.mat);
  const neck = group(body, 0, 0, -0.2);
  add(neck, tris('cranen', [-0.05, 0, 0, 0, 0.42, -0.34, 0, -0.08, 0, 0.05, 0, 0, 0, -0.08, 0, 0, 0.42, -0.34]), paper.mat);
  add(neck, tris('craneh', [0, 0.42, -0.34, -0.04, 0.38, -0.32, 0, 0.3, -0.56, 0, 0.42, -0.34, 0, 0.3, -0.56, 0.04, 0.38, -0.32]), pink.mat);
  for (const s of [-1, 1]) add(neck, sph(0.022, 8, 6), glow('#202028'), s * 0.03, 0.385, -0.38);
  const tail = add(body, tris('cranet', [-0.05, 0, 0.2, 0, 0.3, 0.66, 0, -0.08, 0.2, 0.05, 0, 0.2, 0, -0.08, 0.2, 0, 0.3, 0.66]), paper.mat);
  const wings = [-1, 1].map((s) => {
    const g = group(body, 0, 0.12, 0);
    add(g, tris(`cranew${s}`, [0, 0, -0.24, s * 0.42, 0.02, -0.2, 0, 0, 0.24, s * 0.42, 0.02, -0.2, s * 0.42, 0.02, 0.18, 0, 0, 0.24]), paper.mat);
    const tip = group(g, s * 0.42, 0.02, 0);
    add(tip, tris(`cranex${s}`, [0, 0, -0.2, s * 0.52, 0, 0.12, 0, 0, 0.18]), pink.mat);
    return { g, tip, s };
  });
  // The dart it folds into
  const dart = group(root);
  add(dart, tris('dart', [0, 0, -0.8, -0.36, 0.1, 0.46, 0, 0.02, 0.4, 0, 0, -0.8, 0, 0.02, 0.4, 0.36, 0.1, 0.46, 0, 0, -0.8, 0, 0.02, 0.4, 0, -0.2, 0.46]), paper.mat);
  add(dart, tris('dartp', [0, 0.012, -0.8, -0.2, 0.075, 0.44, 0, 0.032, 0.4, 0, 0.012, -0.8, 0, 0.032, 0.4, 0.2, 0.075, 0.44]), pink.mat);
  const line = add(dart, geo('dartline', () => new THREE.PlaneGeometry(0.05, 14).rotateX(-Math.PI / 2).translate(0, 0, -7.6)), light('#ff5a80', 0));
  const ahead = new THREE.Vector3();
  return {
    root, noShadow: [line], flashMats: [paper, pink],
    animate(e, time) {
      const k = e.k!, m = k.mode, w = m === 'fold' ? through(e, CRANE.wind) : 0, folded = m === 'dart' || m === 'stuck' || w > 0.45;
      body.visible = !folded;
      dart.visible = folded;
      root.rotation.set(0, folded ? 0 : e.yaw, 0);
      const sq = 1 - w * 1.6;
      body.scale.set(Math.max(0.1, sq), Math.max(0.1, sq), 1 + w * 0.8);
      const f = Math.sin(time * 9 + e.phase);
      for (const q of wings) { q.g.rotation.z = q.s * (0.15 + f * 0.6); q.tip.rotation.z = q.s * (-0.1 + Math.sin(time * 9 + e.phase - 0.8) * 0.5); }
      neck.rotation.x = Math.sin(time * 9 + e.phase + 1) * 0.08;
      tail.rotation.x = f * 0.06;
      if (folded) { dart.lookAt(ahead.set(root.position.x - k.dir.x, root.position.y - k.dir.y, root.position.z - k.dir.z)); if (m === 'dart') dart.rotateZ(k.t * 10); if (m === 'stuck') dart.rotateX(Math.sin(k.t * 50) * 0.16 * Math.max(0, 1 - k.t * 2)); }
      (line.material as THREE.MeshBasicMaterial).opacity = m === 'fold' && w > 0.45 ? 0.5 : 0;
    },
  };
}

function needle(): EnemyModel {
  const root = new THREE.Group(), body = group(root), shell = flashable('#c8d4f0', { metalness: 0.55, roughness: 0.2 }), wire = new THREE.LineBasicMaterial({ color: '#8aa8ff', transparent: true, opacity: 0.7 });
  // Lying along the way it goes, point first
  const g0 = geo('needle', () => new THREE.CylinderGeometry(0.075, 0.004, 1.3, 8).rotateX(Math.PI / 2).translate(0, 0, -0.35));
  add(body, g0, shell.mat);
  body.add(new THREE.LineSegments(geo('needlee', () => new THREE.EdgesGeometry(g0, 20)), wire));
  const eye = add(body, geo('needleeye', () => new THREE.TorusGeometry(0.13, 0.045, 8, 20).scale(0.7, 1.35, 1).rotateY(Math.PI / 2)), shell.mat, 0, 0, 0.44);
  void eye;
  const look = new THREE.MeshBasicMaterial({ color: '#ff3a50' });
  add(body, sph(0.07, 12, 10), look, 0, 0, 0.44);
  // The tail of thread through its eye
  const red = new THREE.MeshBasicMaterial({ color: '#ff3048' }), tails = Array.from({ length: 9 }, () => add(body, geo('needletail', () => new THREE.CylinderGeometry(0.018, 0.018, 0.17, 5).rotateX(Math.PI / 2)), red));
  // What it's sewn (it stays where it was put, not with the needle)
  const sewn = group(root), threads = [0, 1].map(() => { const g = group(sewn); return { g, core: add(g, geo('thread', () => new THREE.CylinderGeometry(0.03, 0.03, 1, 6)), glow('#ff5a60')), halo: add(g, geo('threadh', () => new THREE.CylinderGeometry(0.13, 0.13, 1, 8, 1, true)), light('#ff3048', 0.35)) }; });
  const running = add(sewn, geo('thread', () => new THREE.CylinderGeometry(0.03, 0.03, 1, 6)), light('#ff8a90', 0.6)), aim = add(body, geo('needleaim', () => new THREE.PlaneGeometry(0.05, 11).rotateX(-Math.PI / 2).translate(0, 0, -6.5)), light('#ff3048', 0));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const lay = (o: THREE.Object3D) => { o.position.copy(a).add(b).multiplyScalar(0.5); b.sub(a); const l = b.length() || 0.01; o.quaternion.setFromUnitVectors(up, b.divideScalar(l)); o.scale.set(1, l, 1); };
  return {
    root, noShadow: [aim, running, ...threads.map((t) => t.halo)], flashMats: [shell],
    animate(e, time) {
      const k = e.k!, m = k.mode, w = m === 'wind' ? through(e, NEEDLE.wind) : 0;
      root.rotation.y = 0;
      body.rotation.set(m === 'rest' ? Math.sin(time * 2 + e.phase) * 0.15 : 0, e.yaw, Math.sin(time * 1.3) * 0.2);
      body.position.set(0, 0, 0);
      if (w) body.position.set(Math.sin(e.yaw) * 0.4 * w + Math.sin(time * 70) * 0.02, 0, Math.cos(e.yaw) * 0.4 * w);
      tails.forEach((t, i) => { const q = i / 8; t.position.set(Math.sin(time * 6 - i * 0.7) * 0.12 * q, -q * q * 0.35 + Math.cos(time * 5 - i * 0.6) * 0.04, 0.5 + i * 0.15); t.rotation.set(q * 0.5, Math.cos(time * 6 - i * 0.7) * 0.4 * q, 0); });
      look.color.set(w && Math.floor(time * 20) % 2 ? '#ffffff' : '#ff3a50');
      (aim.material as THREE.MeshBasicMaterial).opacity = w * 0.5;
      running.visible = m === 'sew';
      if (running.visible) { a.set(k.from.x - e.pos.x, k.from.y - e.pos.y - NEEDLE.low * Math.min(1, k.t * 3), k.from.z - e.pos.z); b.set(0, 0, 0); lay(running); }
      threads.forEach((t, i) => {
        const q = k.threads[i];
        t.g.visible = !!q;
        if (!q) return;
        a.set(q.a.x - e.pos.x, q.a.y - e.pos.y, q.a.z - e.pos.z);
        b.set(q.b.x - e.pos.x, q.b.y - e.pos.y, q.b.z - e.pos.z);
        lay(t.g);
        const o = Math.min(1, q.left / 0.5);
        (t.halo.material as THREE.MeshBasicMaterial).opacity = (0.3 + Math.sin(time * 30) * 0.08) * o;
        t.core.scale.set(o, 1, o);
      });
    },
  };
}

function moon(): EnemyModel {
  const root = new THREE.Group(), shell = flashable('#a8a6b4', { roughness: 0.95 }), dark = std('#6a6878', { roughness: 0.95 }), ball = group(root);
  add(ball, geo('moonball', () => { const g = new THREE.IcosahedronGeometry(0.5, 4), p = g.getAttribute('position'), v = new THREE.Vector3(); const pits = Array.from({ length: 13 }, (_, i) => { const y = 1 - ((i + 0.5) / 13) * 2, a = i * 2.4, r = Math.sqrt(1 - y * y); return { n: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), r: 0.16 + ((i * 37) % 11) * 0.022 }; }); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let h = 0; for (const q of pits) { const d = v.angleTo(q.n) / q.r; if (d < 1.25) h += d < 0.85 ? -0.055 : 0.03 * (1 - Math.abs(d - 1) / 0.25); } v.multiplyScalar(0.5 + h); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }), shell.mat);
  // A door, open a crack, and somebody in
  const front = group(root), lit = new THREE.MeshBasicMaterial({ color: '#ffd23f' });
  add(front, geo('moondoor', () => new THREE.CylinderGeometry(0.21, 0.24, 0.12, 20).rotateX(Math.PI / 2)), dark, 0, 0.03, -0.44);
  add(front, geo('moonglow', () => new THREE.CircleGeometry(0.16, 20).rotateY(Math.PI)), lit, 0, 0.03, -0.505);
  const pupil = add(front, geo('moonpupil', () => new THREE.CircleGeometry(0.06, 14).rotateY(Math.PI)), glow('#1a1420'), 0, 0.03, -0.51);
  const plates = Array.from({ length: MOON.plates }, () => {
    const g = group(root), s = add(g, geo('moonplate', () => new THREE.CylinderGeometry(MOON.out, MOON.out, 0.86, 14, 1, true, -MOON.cover, MOON.cover * 2)), std('#5a7ad8', { metalness: 0.5, roughness: 0.3, side: THREE.DoubleSide, emissive: '#10204a' }));
    for (const y of [-0.4, 0.4]) add(g, geo('moonrim', () => new THREE.CylinderGeometry(MOON.out + 0.015, MOON.out + 0.015, 0.07, 14, 1, true, -MOON.cover, MOON.cover * 2)), std('#ffd23f', { metalness: 0.5, roughness: 0.3, side: THREE.DoubleSide, emissive: '#4a3400' }), 0, y, 0);
    void s;
    return g;
  });
  return {
    root, flashMats: [shell],
    animate(e, time) {
      const k = e.k!, m = k.mode, w = m === 'wind' ? through(e, MOON.wind) : 0, bare = m === 'bare';
      root.rotation.y = 0;
      ball.rotation.set(0.3, time * 0.25, 0.2);
      front.rotation.y = e.yaw;
      ball.position.x = bare ? Math.sin(time * 38) * 0.025 : 0;
      lit.color.set(bare ? '#ff4a4a' : w && Math.floor(time * 20) % 2 ? '#ffffff' : '#ffd23f');
      pupil.scale.setScalar(bare ? 0.5 : 1 + w * 0.4);
      plates.forEach((g, i) => { g.visible = i < k.n; g.rotation.y = Math.PI / 2 - moonPlate(k, i); g.scale.setScalar(i === k.n - 1 ? 1 + w * 0.2 : 1); g.position.y = Math.sin(time * 2 + i * 2) * 0.05; });
    },
  };
}

export const KIN_MODELS: Record<KinKind, () => EnemyModel> = { jack, ripsaw, puffer, moth, wisp, thumper, stutter, tank, crane, needle, moon };
