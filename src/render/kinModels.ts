// The stages' own machines (src/game/kin.ts), built out of what each stage is made of, but by the same hands as the rest of
// CULL's (src/render/armour.ts): plate, bolts, worn paint. All face -Z.
//   JACK: a toy box, stars on it, a crank at its side; the lid flies up and out comes a grin on a spring.
//   RIPSAW: a toothed steel disc with one eye in its hub, running on its edge, sparks coming off it.
//   HATCH: a manhole's rim with nothing in it, a drum and a fan on its back, and a boxing glove on a lattice arm.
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
import { CRANE, HATCH, JACK, MOON, NEEDLE, PUFFER, STUTTER, THUMPER, type KinKind, hatchArm, jackHead, moonPlate } from '../game/kin';
import { type EnemyModel, STEEL, add, box, cyl, flashable, geo, group, sph, spring, std } from './enemyModels';
import { ball, ballPlate, chamfer, drumPlate, hoop, hose, paint, painted, parts, pipe, plate, rod, turned, wear } from './armour';
import { beat, throb } from './calm';

const glow = (c: string, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, depthWrite: o === 1 });
const light = (c: string, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
/** 0 to 1 over `secs` of what it's doing. */
const through = (e: Enemy, secs: number) => Math.min(1, e.k!.t / secs);
/** A flat shape, cut out. */
const cut = (key: string, pts: readonly [number, number][], thick = 0.02) => geo(`cut${key}`, () => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);
});
const Q = Math.PI / 2;
const star = (r: number): [number, number][] => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r * 0.42 : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
/** Triangles, flat. */
const tris = (key: string, pts: readonly number[]) => geo(`tris${key}`, () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...pts], 3)); g.computeVertexNormals(); return g; });

function jack(): EnemyModel {
  const root = new THREE.Group(), shell = painted('#a82a34'), face = painted('#ddd0b4', { worn: 0.35, metal: 0.05 }), blue = paint('#26407e'), eyes = glow('#ffd040');
  const mats = { shell: shell.mat, face: face.mat, blue, iris: eyes };
  // A tin toy the size of you: panels in a brass frame, a star riveted to each, a hatch for a lid
  const b = group(root);
  wear(b, parts('jackBox', (f) => {
    f.put('frame', chamfer(0.84, 0.82, 0.84, 0.03), 0, -0.05, 0);
    for (let i = 0; i < 4; i++) f.at(0, -0.05, 0, () => {
      f.put(i % 2 ? 'blue' : 'shell', chamfer(0.7, 0.66, 0.06, 0.025), 0, 0, -0.42).put('brass', plate(star(0.25), 0.045, 0.014), 0, 0, -0.465).put('steel', ball(0.03, 8), 0, 0, -0.49);
      for (const y of [-0.4, 0.38]) f.put('brass', chamfer(0.82, 0.09, 0.08, 0.02), 0, y, -0.435);
      f.put('brass', chamfer(0.11, 0.92, 0.11, 0.025), 0.42, 0, -0.42);
      f.bolts([[-0.29, 0.27], [0.29, 0.27], [-0.29, -0.27], [0.29, -0.27], [0, 0.38], [0, -0.4], [-0.25, 0.38], [0.25, 0.38], [-0.25, -0.4], [0.25, -0.4]], -0.482, 0.018);
      f.put('frame', chamfer(0.14, 0.08, 0.14, 0.02), 0.4, -0.45, -0.4);
    }, 0, i * Q, 0);
    f.put('steel', turned([[0, 0], [0.12, 0], [0.13, 0.02], [0.1, 0.05], [0, 0.06]], 16), 0.44, -0.02, 0, 0, 0, -Q);
    f.mark('eye', 0.15, 0.2, 0.17, -0.455).mark('code', 0.2, -0.18, -0.29, -0.455);
  }), mats);
  const crank = group(b, 0.5, -0.02, 0);
  wear(crank, parts('jackCrank', (f) => f.put('steel', rod(0.035, 0.18, 10), 0.02, 0, 0, 0, 0, Q).put('steel', chamfer(0.035, 0.3, 0.06, 0.012), 0.1, 0.11, 0).put('rubber', rod(0.04, 0.14, 12), 0.18, 0.24, 0, 0, 0, Q).put('steel', ball(0.03, 8), 0.26, 0.24, 0)));
  const lid = group(b, 0, 0.4, 0.45);
  wear(lid, parts('jackLid', (f) => {
    f.put('blue', chamfer(0.98, 0.1, 0.98, 0.035, { tx: 0.92, tz: 0.92 }), 0, 0.035, -0.45).put('brass', chamfer(1.0, 0.04, 1.0, 0.012), 0, -0.01, -0.45).put('shell', chamfer(0.5, 0.05, 0.5, 0.02), 0, 0.1, -0.45);
    f.at(0, 0.128, -0.45, () => f.put('brass', plate(star(0.18), 0.03, 0.01), 0, 0, 0, Q));
    for (const x of [-0.3, 0.3]) f.put('steel', rod(0.035, 0.16, 12), x, 0, 0.02, 0, 0, Q).put('steel', chamfer(0.12, 0.03, 0.18, 0.01), x, 0.09, -0.08);
  }), mats);
  // Him: a tin face in two halves, on a coil
  const out = group(root), coil = add(out, spring(0.2, 1, 9, 0.035), STEEL()), head = group(out);
  wear(head, parts('jackHead', (f) => {
    f.put('frame', ball(0.32, 18), 0, 0, 0.02).put('shell', ball(0.075, 14), 0, 0.0, -0.375);
    f.twice(() => {
      f.put('face', ballPlate(0.37, 0.38, 0.38, 2, 176, 22, 84, 0.045, 0.014)).put('face', ballPlate(0.37, 0.38, 0.38, 40, 176, -34, 19, 0.045, 0.014));
      f.put('face', ballPlate(0.365, 0.38, 0.38, 2, 14, -14, 20, 0.045, 0.012)).put('dark', ball(0.105, 14), 0.15, 0.06, -0.26).put('iris', ball(0.045, 10), 0.145, 0.055, -0.345);
      f.put('shell', plate([[0, -0.05], [0.035, 0], [0, 0.17], [-0.035, 0]], 0.02, 0.006), 0.15, 0.17, -0.345, 0.5, -0.4, 0).put('blue', chamfer(0.17, 0.045, 0.07, 0.015), 0.15, 0.165, -0.32, 0.3, -0.35, 0.36);
      for (let i = 0; i < 5; i++) f.put(i % 2 ? 'brass' : 'shell', turned([[0, 0], [0.105 - i * 0.017, 0], [0.11 - i * 0.017, 0.02], [0.1 - i * 0.017, 0.085], [0, 0.09]], 12), 0.2 + i * 0.058, 0.27 + i * 0.05 - i * i * 0.006, 0.02, 0, 0, -0.7 - i * 0.16);
      f.put('brass', ball(0.045, 10), 0.51, 0.4, 0.02).put('steel', rod(0.05, 0.05, 12), 0.36, -0.02, 0.02, 0, 0, Q);
    });
    f.round(12, (i) => f.put(i % 2 ? 'brass' : 'blue', plate([[-0.03, 0], [0.03, 0], [0.085, 0.24], [0, 0.29], [-0.085, 0.24]], 0.02, 0.006), 0, -0.28, -0.1, -Q - 0.3));
    for (let i = 0; i < 7; i++) f.at(0, -0.02, 0, () => f.put('steel', chamfer(0.055, 0.07, 0.03, 0.01, { fy: 0.6 }), 0, -0.085, -0.355), 0, (i - 3) * 0.17, 0);
  }), mats);
  const grin = group(head, 0, -0.06, 0.02);
  wear(grin, parts('jackJaw', (f) => { f.put('face', ballPlate(0.37, 0.36, 0.385, -39, 39, -46, -8, 0.05, 0.016)); f.twice(() => f.put('face', ballPlate(0.37, 0.36, 0.38, 40, 60, -40, -4, 0.04, 0.012))); for (let i = 0; i < 6; i++) f.at(0, 0, 0, () => f.put('steel', chamfer(0.055, 0.07, 0.03, 0.01, { fy: 0.6 }), 0, -0.05, -0.35), 0, (i - 2.5) * 0.17, 0); }), mats);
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
      grin.rotation.x = m === 'open' ? 0.12 + Math.sin(time * 23) * 0.06 : 0.42;
      eyes.color.set(m === 'pop' ? '#ff3020' : '#ffd040').multiplyScalar(1.6);
    },
  };
}

function ripsaw(): EnemyModel {
  const root = new THREE.Group(), lean = group(root), wheel = group(lean), shell = painted('#8d949c', { metal: 0.8, worn: 0.6 }), guard = painted('#a82c30');
  const blade: [number, number][] = [];
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2, b = ((i + 0.78) / 20) * Math.PI * 2, c = ((i + 0.86) / 20) * Math.PI * 2; blade.push([Math.cos(a) * 0.52, Math.sin(a) * 0.52], [Math.cos(b) * 0.665, Math.sin(b) * 0.665], [Math.cos(c) * 0.63, Math.sin(c) * 0.63]); }
  wear(wheel, parts('ripBlade', (f) => f.at(0, 0, 0, () => {
    f.put('shell', plate(blade, 0.055, 0.016)).put('frame', turned([[0, -0.05], [0.34, -0.05], [0.36, -0.035], [0.36, 0.035], [0.34, 0.05], [0, 0.05]], 36), 0, 0, 0, Q);
    for (const z of [-1, 1]) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; f.at(0, 0, 0, () => { f.put('steel', chamfer(0.07, 0.24, 0.03, 0.01), 0, 0.3, z * 0.052).put('steel', new THREE.CylinderGeometry(0.02, 0.022, 0.03, 6), 0, 0.42, z * 0.045, Q).put('dark', new THREE.CylinderGeometry(0.045, 0.045, 0.012, 12), 0.13, 0.3, z * 0.052, Q); }, 0, 0, a); }
    f.put('steel', hoop(0.47, 0.012, 40), 0, 0, 0.03).put('steel', hoop(0.47, 0.012, 40), 0, 0, -0.03);
  }, 0, Q, 0)), { shell: shell.mat });
  // Its hub keeps still: a motor each side, a fork over the top, an eye each side and one ahead
  const hub = group(lean), eye = new THREE.MeshBasicMaterial({ color: '#ff5030' });
  wear(hub, parts('ripHub', (f) => {
    f.twice(() => {
      f.put('frame', turned([[0, 0.06], [0.2, 0.06], [0.22, 0.08], [0.22, 0.15], [0.17, 0.2], [0.13, 0.21]], 24), 0, 0, 0, 0, 0, -Q).put('shell', turned([[0.13, 0.17], [0.19, 0.16], [0.2, 0.19], [0.15, 0.235], [0.12, 0.225]], 24), 0, 0, 0, 0, 0, -Q);
      f.put('glass', ball(0.12, 14), 0.17, 0, 0, 0, 0, 0, [0.5, 1, 1]).put('iris', new THREE.RingGeometry(0.035, 0.06, 18).rotateY(Q), 0.234, 0, 0);
      f.put('shell', plate([[-0.09, 0.05], [0.09, 0.05], [0.13, 0.5], [0.05, 0.76], [-0.08, 0.76], [-0.13, 0.5]], 0.05, 0.016), 0.12, 0, 0.02, 0, Q, 0).put('frame', chamfer(0.06, 0.4, 0.07, 0.015), 0.09, 0.42, 0.02);
      f.put('rubber', hose([[0.18, 0.1, 0.12], [0.24, 0.3, 0.2], [0.14, 0.6, 0.16]], 0.022));
    });
    f.put('shell', chamfer(0.34, 0.12, 0.36, 0.04, { tx: 0.7, tz: 0.75 }), 0, 0.78, 0).put('frame', chamfer(0.14, 0.1, 0.08, 0.02), 0, 0.77, -0.2).put('iris', new THREE.BoxGeometry(0.1, 0.03, 0.02), 0, 0.775, -0.245).mark('stripes', 0.26, 0, 0.72, -0.181);
  }), { shell: guard.mat, iris: eye });
  const hot = light('#ffb040', 0), ring = add(lean, geo('riphot', () => new THREE.TorusGeometry(0.62, 0.05, 6, 32).rotateY(Math.PI / 2)), hot);
  void ring;
  return {
    root, noShadow: [ring], flashMats: [shell, guard],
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
  const root = new THREE.Group(), body = group(root), shell = painted('#b8782a', { metal: 0.45 }), belly = paint('#cfc6ac', { worn: 0.6 }), spine = std('#8a9098', { metalness: 0.85, roughness: 0.28 });
  // A tin fish: hoops of plate over a boiler
  wear(body, parts('pufTin', (f) => {
    f.put('frame', ball(0.385, 20));
    f.twice(() => { for (const [a, c] of [[4, 44], [47, 88], [91, 132], [135, 177]]) f.put('shell', ballPlate(0.425, 0.42, 0.425, a, c, -4, 68, 0.04, 0.012, 6, 6)).put('trim', ballPlate(0.42, 0.42, 0.42, a, c, -72, -8, 0.035, 0.012, 6, 6)); });
    f.put('brass', turned([[0, 0.44], [0.1, 0.43], [0.13, 0.41], [0.12, 0.37]], 14)).put('steel', pipe(0.035, 0.12, 0.012, 10), 0, 0.48, 0.02);
    f.round(24, () => f.put('steel', new THREE.CylinderGeometry(0.012, 0.014, 0.02, 6), 0, -0.035, -0.405, -Q));
  }), { shell: shell.mat, trim: belly });
  for (let i = 0; i < 9; i++) { const a = i * 2.4; add(body, geo('pufspot', () => new THREE.CylinderGeometry(0.03, 0.036, 0.03, 8).rotateX(Q)), spine, Math.cos(a) * 0.31, 0.3, Math.sin(a) * 0.31).lookAt(Math.cos(a) * 3, 2.6, Math.sin(a) * 3); }
  const lids: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    add(body, sph(0.13, 18, 14), std('#0a0c10', { roughness: 0.06, metalness: 0.4 }), s * 0.24, 0.13, -0.29);
    add(body, geo('pufiris', () => new THREE.RingGeometry(0.035, 0.06, 20).rotateY(Math.PI)), glow('#ffd23f'), s * 0.252, 0.13, -0.421);
    lids.push(add(body, geo('puflid', () => new THREE.SphereGeometry(0.14, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), shell.mat, s * 0.24, 0.14, -0.29));
  }
  add(body, geo('pufmouth', () => new THREE.TorusGeometry(0.075, 0.03, 8, 14)), STEEL(), 0, -0.07, -0.42);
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
  const root = new THREE.Group(), body = group(root), shell = painted('#7a6a48', { metal: 0.5 }), wing = flashable('#e8d8a8', { roughness: 0.85, side: THREE.DoubleSide, transparent: true, opacity: 0.94 }), dark = std('#4a3a28', { roughness: 0.9, side: THREE.DoubleSide });
  const lamp = new THREE.MeshBasicMaterial({ color: '#ffe9a0' }), halo = light('#ffd060', 0.25);
  wear(body, parts('mothBody', (f) => { f.put('shell', chamfer(0.24, 0.22, 0.32, 0.07, { tx: 0.7, tz: 0.8 }), 0, 0.02, -0.08).put('frame', chamfer(0.17, 0.1, 0.24, 0.03), 0, -0.1, -0.06).put('brass', turned([[0.1, 0], [0.125, 0], [0.135, 0.02], [0.125, 0.04], [0.1, 0.04]], 18), 0, -0.02, 0.05, Q); f.twice(() => { f.put('steel', ball(0.035, 10), 0.1, 0.07, -0.05); f.put('steel', hose([[0.06, -0.14, -0.1], [0.14, -0.2, -0.16], [0.13, -0.32, -0.12]], 0.011, 8)); f.put('steel', hose([[0.06, -0.14, 0], [0.15, -0.2, 0.04], [0.14, -0.31, 0.1]], 0.011, 8)); f.bolts([[0.05, 0.09], [0.08, 0.0]], -0.245, 0.01); }); }), { shell: shell.mat });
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
      eyes.color.set(w && beat(time, 20) % 2 ? '#ffffff' : '#ff5a3a');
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
  const root = new THREE.Group(), body = group(root), shell = painted('#5a5468', { metal: 0.15 }), lit = new THREE.MeshBasicMaterial({ color: '#b080ff' }), brows: THREE.Object3D[] = [];
  // A press's hammer: a block of iron-shod stone, banded, with a face on every side (it's looking at you whichever way it turns)
  wear(body, parts('thumper', (f) => {
    f.put('frame', chamfer(1.0, 0.98, 1.0, 0.05)).put('shell', chamfer(1.02, 0.1, 1.02, 0.035, { tx: 0.86, tz: 0.86 }), 0, 0.51, 0).put('steel', turned([[0, 0.55], [0.2, 0.55], [0.23, 0.58], [0.2, 0.64], [0.12, 0.66], [0, 0.66]], 8));
    for (let i = 0; i < 4; i++) f.at(0, 0, 0, () => {
      for (const y of [-0.4, 0.4]) f.put('brass', chamfer(1.14, 0.15, 0.1, 0.03), 0, y, -0.535).bolts([[-0.42, y], [-0.21, y], [0, y], [0.21, y], [0.42, y]], -0.59, 0.026);
      f.put('steel', chamfer(0.13, 1.06, 0.13, 0.035), 0.53, 0, -0.53);
      f.put('shell', chamfer(0.94, 0.14, 0.09, 0.03), 0, 0.27, -0.51).put('shell', chamfer(0.2, 0.28, 0.12, 0.04, { fx: 0.6 }), 0, 0.05, -0.53).put('shell', chamfer(0.94, 0.1, 0.09, 0.03), 0, -0.31, -0.51);
      f.twice(() => {
        f.put('shell', chamfer(0.13, 0.5, 0.09, 0.03), 0.42, 0, -0.51).put('dark', new THREE.BoxGeometry(0.28, 0.2, 0.02), 0.24, 0.1, -0.5).put('iris', chamfer(0.13, 0.075, 0.03, 0.01), 0.22, 0.08, -0.515);
        f.put('shell', chamfer(0.28, 0.05, 0.08, 0.018), 0.24, -0.025, -0.51);
      });
      f.put('dark', new THREE.BoxGeometry(0.66, 0.2, 0.02), 0, -0.15, -0.5);
      for (let t = 0; t < 6; t++) f.put('steel', chamfer(0.085, 0.12, 0.07, 0.02, { tx: t % 2 ? 1 : 0.6 }), -0.25 + t * 0.1, t % 2 ? -0.2 : -0.11, -0.525);
    }, 0, i * Q, 0);
  }), { shell: shell.mat, iris: lit });
  for (let i = 0; i < 4; i++) {
    const f = group(body);
    f.rotation.y = i * Q;
    for (const s of [-1, 1]) { const b = group(f, s * 0.24, 0.215, -0.575); wear(b, parts('thumpBrow', (q) => q.put('shell', chamfer(0.34, 0.09, 0.12, 0.03))), { shell: shell.mat }); b.userData.s = s; brows.push(b); }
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
  const root = new THREE.Group(), body = group(root), a = painted('#2aa88c', { worn: 0.5 }), b = painted('#b02c84', { worn: 0.5 }), dark = paint('#1c2230', { worn: 0.5, metal: 0.6 });
  // A trooper, in slices: each one true, none of them quite lined up, and the cut faces of them lit
  const SLICES: [number, number, number, number][] = [[0.95, 0.3, 0.34, 0], [0.72, 0.2, 0.28, 0], [0.5, 0.62, 0.36, 0], [0.28, 0.5, 0.34, 0], [0.08, 0.42, 0.3, 0], [-0.14, 0.5, 0.3, 1], [-0.36, 0.46, 0.28, 1]];
  const cutMat = new THREE.MeshBasicMaterial({ color: '#60ffe0' }), slices = SLICES.map(([y, w, d, legs], i) => {
    const g = group(body, 0, y - 0.12, 0);
    const main = i % 3 === 1 ? dark : i % 2 ? b.mat : a.mat, side = i === 2 ? b.mat : a.mat;
    wear(g, parts(`stutter${i}`, (f) => {
      const cutFace = (x: number, cw: number, cd: number) => { for (const q of [-1, 1]) f.put('cut', new THREE.BoxGeometry(cw * 0.8, 0.006, cd * 0.76), x, q * 0.092, 0); };
      if (legs) f.twice(() => { f.put('shell', chamfer(0.18, 0.17, d, 0.04), 0.15, 0, 0).put('frame', chamfer(0.12, 0.185, d * 0.7, 0.02), 0.15, 0, 0.01).put('steel', chamfer(0.12, 0.1, 0.05, 0.02), 0.15, 0, -d / 2); if (i === 6) f.put('frame', chamfer(0.19, 0.07, 0.36, 0.025), 0.15, -0.055, -0.05); cutFace(0.15, 0.18, d); });
      else {
        f.put('shell', chamfer(w, 0.17, d, 0.045)).put('frame', chamfer(w * 0.8, 0.185, d * 0.8, 0.02));
        cutFace(0, w, d);
        if (i === 0) f.put('glass', chamfer(0.25, 0.08, 0.06, 0.02), 0, 0.01, -0.16).put('shell', chamfer(0.05, 0.1, 0.3, 0.015), 0, 0.11, 0.02);
        if (i === 2) { f.twice(() => { f.put('side', chamfer(0.22, 0.2, 0.3, 0.055, { tx: 0.75 }), 0.43, 0.02, 0); f.put('steel', chamfer(0.16, 0.1, 0.06, 0.02), 0.14, 0.0, -d / 2); }); f.mark('nine', 0.12, 0.17, 0.0, -d / 2 - 0.033); }
        if (i === 3) f.twice(() => { f.put('side', chamfer(0.13, 0.17, 0.17, 0.035), 0.44, 0, 0); f.put('frame', chamfer(0.09, 0.1, 0.4, 0.02), 0.44, -0.06, -0.16); f.put('cut', plate([[-0.02, 0], [0.02, 0], [0.0, 0.42]], 0.012, 0.003), 0.44, -0.06, -0.34, -Q); });
        if (i === 4) for (const x of [-0.12, 0, 0.12]) f.put('steel', chamfer(0.08, 0.1, 0.06, 0.02), x, 0, -d / 2);
      }
    }), { shell: legs && i % 2 === 0 ? dark : main, side, cut: cutMat });
    return g;
  });
  const eye = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  add(slices[0], box(0.19, 0.022, 0.01), eye, 0, 0.012, -0.193);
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
      cutMat.color.set(m === 'swipe' || w > 0.6 ? '#ffffff' : tick % 5 ? '#60ffe0' : '#ff40c0').multiplyScalar(1.3);
      if (next.visible) { next.position.set(k.at.x - e.pos.x, k.at.y - e.pos.y, k.at.z - e.pos.z); next.rotation.y = e.yaw; wire.opacity = beat(time, 18) % 2 ? 0.95 : 0.35 + w * 0.4; spot.scale.setScalar(1.5 - w * 0.5); }
      (blade.material as THREE.MeshBasicMaterial).opacity = m === 'swipe' ? 0.75 : m === 'lag' && k.t < 0.18 ? 0.75 * (1 - k.t / 0.18) : 0;
      blade.position.y = -0.1;
    },
  };
}

/** What's down one of a HATCH's holes: rings of light going away, going round. */
function hole(r: number): { g: THREE.Group; spin: (t: number, open: number) => void } {
  const g = new THREE.Group(), rings = [0, 1, 2, 3].map((i) => add(g, geo(`hole${i}`, () => new THREE.RingGeometry(0.86 - i * 0.2, 0.92 - i * 0.2, 28, 1, i * 1.3, 4.6)), light(i ? '#c86a10' : '#ffb030', 0.9 - i * 0.18), 0, 0, -0.012 * (i + 1)));
  add(g, geo('holeblack', () => new THREE.CircleGeometry(0.96, 28)), new THREE.MeshBasicMaterial({ color: '#04050a', side: THREE.DoubleSide }));
  // (It's a circle facing +Z; everything of CULL's faces -Z)
  for (const q of rings) q.rotation.y = Math.PI;
  return { g, spin: (t, open) => { g.scale.setScalar(Math.max(0.001, r * open)); rings.forEach((q, i) => { q.rotation.z = t * (1.4 + i * 0.9); }); } };
}

function hatch(): EnemyModel {
  const root = new THREE.Group(), body = group(root), shell = painted('#c8ccd4', { worn: 0.4 }), dark = paint('#20242e', { worn: 0.45, metal: 0.6 }), amber = paint('#e08a18'), red = painted('#b8242c', { worn: 0.3, metal: 0.05 }), mats = { shell: shell.mat, frame: dark, trim: amber, glove: red.mat };
  // The rim: eight plates round nothing, clamps on every other one; two eyes on stalks over the top
  wear(body, parts('hatchRim', (f) => {
    f.put('frame', hoop(0.6, 0.075, 40), 0, 0, 0.02);
    for (let i = 0; i < 8; i++) f.at(0, 0, 0, () => {
      f.put('shell', chamfer(0.42, 0.17, 0.2, 0.04, { tx: 0.86 }), 0, 0.64, 0);
      if (i % 2) f.put('trim', chamfer(0.16, 0.22, 0.25, 0.03), 0, 0.65, 0).put('steel', ball(0.03, 8), 0, 0.66, -0.13);
      else f.bolts([[-0.13, 0.64], [0.13, 0.64]], -0.105, 0.02);
    }, 0, 0, (i / 8) * Math.PI * 2);
    f.put('frame', rod(0.36, 0.3, 24), 0, 0, 0.26, Q, 0, 0).put('shell', rod(0.42, 0.1, 24), 0, 0, 0.17, Q, 0, 0).put('trim', rod(0.2, 0.12, 18), 0, 0, 0.44, Q, 0, 0);
    f.twice(() => { f.put('steel', rod(0.022, 0.26, 8), 0.17, 0.82, 0.02, 0, 0, -0.3).put('frame', chamfer(0.15, 0.13, 0.16, 0.04), 0.21, 0.95, 0).put('shell', chamfer(0.17, 0.04, 0.2, 0.015), 0.21, 1.03, -0.02, 0.12, 0, 0.2); });
  }), mats);
  const eyes = glow('#ffb030');
  for (const s of [-1, 1]) add(body, sph(0.045, 10, 8), eyes, s * 0.21, 0.95, -0.075);
  const front = hole(0.6); body.add(front.g); front.g.position.z = -0.03;
  const fan = group(body, 0, 0, 0.52);
  for (let i = 0; i < 4; i++) { const g = group(fan); g.rotation.z = i * Q; add(g, box(0.09, 0.32, 0.02), STEEL(), 0, 0.2, 0).rotation.y = 0.5; }
  // The other hole, wherever it's opened it, and what comes out
  const there = group(root), rim = hole(0.62), aim = group(there), arm = group(aim), bars: THREE.Mesh[] = [];
  there.add(rim.g);
  add(there, hoop(0.62, 0.045, 32), amber);
  for (let i = 0; i < 12; i++) bars.push(add(arm, box(0.05, 0.03, 1), STEEL()));
  const fist = group(aim);
  wear(fist, parts('hatchFist', (f) => f.put('glove', ball(0.33, 18), 0, 0, -0.14).put('glove', ball(0.24, 14), 0.02, -0.02, 0.1).put('glove', ball(0.13, 12), -0.28, 0.08, 0.0).put('trim', rod(0.2, 0.16, 18), 0, 0, 0.3, Q, 0, 0).mark('nine', 0.2, 0, 0.02, -0.475)), mats);
  const line = add(aim, geo('hatchline', () => new THREE.PlaneGeometry(0.5, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5)), light('#ff5a20', 0)), at = new THREE.Vector3();
  return {
    root, noShadow: [line], flashMats: [shell],
    animate(e, time) {
      const k = e.k!, m = k.mode, w = m === 'wind' ? through(e, HATCH.wind) : 0, out = hatchArm(k), open = m === 'drift' ? 0 : m === 'wind' ? Math.min(1, w * 3) : m === 'back' ? 1 - through(e, HATCH.back) : 1;
      root.rotation.set(0, 0, 0);
      body.rotation.set(m === 'caught' ? Math.sin(time * 31) * 0.09 : 0, e.yaw, Math.sin(time * 1.3 + e.phase) * 0.08 + (m === 'caught' ? Math.sin(time * 27) * 0.13 : 0));
      front.spin(time * (1 + w * 4), m === 'punch' || m === 'caught' ? 0.75 : 1);
      fan.rotation.z = time * (m === 'caught' ? 40 : 16);
      eyes.color.set(m === 'caught' ? '#ffffff' : w > 0 && beat(time, 14) % 2 ? '#ff3020' : '#ffb030');
      there.visible = open > 0;
      if (!there.visible) return;
      there.position.set(k.at.x - e.pos.x, k.at.y - e.pos.y, k.at.z - e.pos.z);
      there.lookAt(at.set(k.at.x - k.dir.x, k.at.y - k.dir.y, k.at.z - k.dir.z).add(root.position).sub(e.pos as THREE.Vector3));
      there.scale.setScalar(Math.max(0.001, open));
      rim.spin(-time * 2, 1);
      // A lazy-tongs arm, out of the hole and back in
      const n = 6, seg = Math.max(0.02, out / n), lean = Math.min(1.35, Math.acos(Math.min(1, seg / 0.8)));
      bars.forEach((b, i) => { const s = i % 2 ? 1 : -1; b.position.set(0, 0, -seg * (Math.floor(i / 2) + 0.5)); b.rotation.x = s * lean * 0.6; b.scale.z = Math.min(0.8, seg / Math.max(0.2, Math.cos(lean * 0.6))); b.visible = out > 0.1; });
      fist.position.z = -out + 0.1;
      fist.visible = out > 0.05 || w > 0.5;
      fist.rotation.z = m === 'caught' ? Math.sin(time * 25) * 0.3 : 0;
      line.scale.z = HATCH.reach;
      (line.material as THREE.MeshBasicMaterial).opacity = m === 'wind' ? 0.12 + w * 0.4 : 0;
    },
  };
}

function tank(): EnemyModel {
  const root = new THREE.Group(), hull = group(root), shell = painted('#5a6634'), red = paint('#9c2f24'), mats = { shell: shell.mat, trim: red };
  wear(hull, parts('tankHull', (f) => {
    f.put('shell', chamfer(0.6, 0.26, 0.98, 0.06, { tx: 0.86, tz: 0.84 }), 0, -0.1, 0).put('shell', chamfer(0.58, 0.17, 0.3, 0.05, { tz: 0.4, sz: 0.06 }), 0, -0.14, -0.48).put('frame', chamfer(0.5, 0.2, 0.9, 0.04), 0, -0.27, 0);
    f.twice(() => {
      // Guards over the tracks, stowage on them, wheels, a sprocket each end
      f.put('shell', chamfer(0.24, 0.035, 1.16, 0.014), 0.42, -0.085, 0).put('trim', chamfer(0.24, 0.03, 0.12, 0.01), 0.42, -0.1, -0.62, -0.5).put('trim', chamfer(0.16, 0.09, 0.24, 0.025), 0.42, -0.03, 0.22).put('steel', rod(0.045, 0.26, 12), 0.42, -0.03, -0.12, Q);
      for (let i = 0; i < 5; i++) f.put('trim', turned([[0, -0.05], [0.085, -0.05], [0.1, -0.035], [0.1, 0.035], [0.085, 0.05], [0.06, 0.03], [0, 0.03]], 16), 0.43, -0.37, -0.36 + i * 0.18, 0, 0, -Q).put('steel', rod(0.03, 0.13, 8), 0.44, -0.37, -0.36 + i * 0.18, 0, 0, Q);
      for (const z of [-0.5, 0.5]) f.put('steel', turned([[0, -0.05], [0.1, -0.05], [0.115, 0], [0.1, 0.05], [0, 0.05]], 9), 0.42, -0.28, z, 0, 0, Q);
      f.put('steel', pipe(0.045, 0.1, 0.012, 12), 0.2, -0.05, -0.54, Q).put('frame', pipe(0.04, 0.26, 0.012, 10), 0.24, 0.0, 0.48, -Q);
      f.bolts([[0.1, -0.02], [0.2, -0.02], [0.24, -0.12]], -0.545, 0.014);
    });
    f.at(0, -0.1, 0.49, () => f.grille(0.3, 0.13, 4), 0, Math.PI, 0);
    f.mark('unit', 0.17, 0.0, 0.034, -0.3, Q).mark('stripes', 0.4, 0, -0.2, -0.632);
  }), mats);
  const LINKS = 26, link = parts('tankLink', (f) => f.put('frame', chamfer(0.2, 0.035, 0.085, 0.01)).put('frame', chamfer(0.17, 0.02, 0.04, 0.006), 0, 0.02, 0))[0][1];
  const treads = new THREE.InstancedMesh(link, wear(new THREE.Group(), parts('tankLink', () => {})).frame.material as THREE.Material, LINKS * 2), at = new THREE.Object3D();
  treads.frustumCulled = false;
  hull.add(treads);
  /** A place along a track, `q` of the way round it: over the top, down round a sprocket, back along the ground. */
  const track = (m: THREE.Object3D, q: number) => {
    const L = 1.0, R = 0.145, long = 2 * L + 2 * Math.PI * R, d = (((q % 1) + 1) % 1) * long, mid = -0.31;
    if (d < L) { m.position.y = mid + R; m.position.z = 0.5 - d; m.rotation.x = 0; }
    else if (d < L + Math.PI * R) { const a = (d - L) / R; m.position.y = mid + Math.cos(a) * R; m.position.z = -0.5 - Math.sin(a) * R; m.rotation.x = -a; }
    else if (d < 2 * L + Math.PI * R) { m.position.y = mid - R; m.position.z = -0.5 + (d - L - Math.PI * R); m.rotation.x = Math.PI; }
    else { const a = (d - 2 * L - Math.PI * R) / R; m.position.y = mid - Math.cos(a) * R; m.position.z = 0.5 + Math.sin(a) * R; m.rotation.x = Math.PI - a; }
  };
  const key = group(hull, 0, 0.0, 0.56);
  wear(key, parts('tankKey', (f) => { f.put('brass', rod(0.03, 0.22, 10), 0, 0, 0, Q).put('brass', turned([[0, -0.03], [0.05, -0.03], [0.055, 0], [0, 0.03]], 12), 0, 0, 0.02, Q); f.twice(() => f.put('brass', new THREE.TorusGeometry(0.1, 0.026, 8, 22), 0.1, 0, 0.13)); }));
  const turret = group(root, 0, 0.14, 0);
  wear(turret, parts('tankTurret', (f) => {
    f.put('steel', turned([[0, -0.12], [0.28, -0.12], [0.3, -0.1], [0.28, -0.07], [0, -0.07]], 24)).put('shell', chamfer(0.5, 0.24, 0.56, 0.07, { tx: 0.72, tz: 0.72, fx: 0.72 }), 0, 0.04, 0.02).put('shell', chamfer(0.34, 0.13, 0.2, 0.035), 0, 0.03, 0.36);
    f.put('trim', turned([[0, 0.15], [0.12, 0.15], [0.13, 0.17], [0.12, 0.22], [0.09, 0.235], [0, 0.235]], 16), 0.07, 0, 0.06).put('steel', hose([[0.02, 0.24, 0.02], [0.07, 0.28, 0.02], [0.12, 0.24, 0.02]], 0.009, 8)).put('steel', rod(0.008, 0.4, 5, 0.003), 0.18, 0.32, 0.2);
    f.twice(() => { f.put('brass', plate(star(0.075), 0.016, 0.004), 0.227, 0.05, 0.04, 0, -Q, 0.0); f.put('steel', pipe(0.03, 0.07, 0.01, 10), 0.23, 0.02, -0.17, Q).put('steel', pipe(0.03, 0.07, 0.01, 10), 0.23, 0.08, -0.15, Q); });
    f.put('frame', chamfer(0.22, 0.17, 0.1, 0.035), 0, 0.03, -0.24);
  }), mats);
  const gun = group(turret, 0, 0.03, -0.2);
  wear(gun, parts('tankGun', (f) => { f.put('frame', ball(0.1, 12)).put('steel', rod(0.05, 0.56, 14), 0, 0, -0.32, Q).put('shell', rod(0.068, 0.2, 14), 0, 0, -0.16, Q).put('frame', pipe(0.078, 0.15, 0.024, 16), 0, 0, -0.6, Q).put('trim', hoop(0.079, 0.012, 18), 0, 0, -0.55); }), mats);
  const lampM = new THREE.MeshBasicMaterial({ color: '#ff4030' }), lamp = add(turret, sph(0.035, 10, 8), lampM, -0.11, 0.18, 0.05);
  void lamp;
  let kick = 0, was = '', roll = 0;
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
      for (let i = 0; i < LINKS * 2; i++) { at.position.x = i < LINKS ? -0.42 : 0.42; track(at, i / LINKS + roll); at.updateMatrix(); treads.setMatrixAt(i, at.matrix); }
      treads.instanceMatrix.needsUpdate = true;
      roll -= run / 60 / 2.9;
      key.rotation.z = time * (run ? 5 : 1.5);
      turret.rotation.y = Math.atan2(-k.dir.x, -k.dir.z);
      gun.rotation.x = 0.35 + w * 0.5;
      gun.position.z = -0.2 + kick * 0.2 + w * 0.05;
      lampM.color.set(w && beat(time, 14) % 2 ? '#ffffff' : '#ff4030');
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
  const root = new THREE.Group(), body = group(root), shell = painted('#9aa4b8', { metal: 0.95, worn: 0.3, rough: 0.6 }), wire = new THREE.LineBasicMaterial({ color: '#8aa8ff', transparent: true, opacity: 0.7 });
  // Lying along the way it goes, point first
  const g0 = geo('needle', () => new THREE.CylinderGeometry(0.075, 0.004, 1.3, 8).rotateX(Math.PI / 2).translate(0, 0, -0.35));
  add(body, geo('needle8', () => new THREE.CylinderGeometry(0.073, 0.004, 1.3, 24).rotateX(Q).translate(0, 0, -0.35)), shell.mat);
  wear(body, parts('needleFit', (f) => { for (const [z, r] of [[0.2, 0.085], [0.02, 0.075], [-0.16, 0.066]]) f.put('frame', turned([[0, -0.03], [r, -0.03], [r + 0.012, -0.015], [r + 0.012, 0.015], [r, 0.03], [0, 0.03]], 18), 0, 0, z, Q); f.twice(() => f.put('shell', plate([[0, -0.1], [0.05, -0.14], [0.17, 0.08], [0, 0.12]], 0.02, 0.006), 0.05, 0, 0.2, Q)); f.put('brass', hoop(0.1, 0.012, 20), 0, 0, 0.44, 0, Q); }), { shell: shell.mat });
  body.add(new THREE.LineSegments(geo('needlee', () => new THREE.EdgesGeometry(g0, 20)), wire));
  const eye = add(body, geo('needleeye', () => new THREE.TorusGeometry(0.13, 0.045, 8, 20).scale(0.7, 1.35, 1).rotateY(Math.PI / 2)), shell.mat, 0, 0, 0.44);
  void eye;
  const look = new THREE.MeshBasicMaterial({ color: '#ff3a50' });
  add(body, sph(0.05, 12, 10), look, 0, 0, 0.44);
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
      look.color.set(w && beat(time, 20) % 2 ? '#ffffff' : '#ff3a50');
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
        (t.halo.material as THREE.MeshBasicMaterial).opacity = (0.3 + throb(time, 30) * 0.08) * o;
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
  wear(front, parts('moonDoor', (f) => { f.put('frame', turned([[0.15, -0.09], [0.17, -0.11], [0.22, -0.11], [0.26, -0.07], [0.27, 0.06], [0, 0.06]], 24), 0, 0.03, -0.4, Q); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; f.put('steel', chamfer(0.06, 0.05, 0.06, 0.014), Math.cos(a) * 0.235, 0.03 + Math.sin(a) * 0.235, -0.48, 0, 0, a); } }));
  void dark;
  add(front, geo('moonglow', () => new THREE.CircleGeometry(0.16, 20).rotateY(Math.PI)), lit, 0, 0.03, -0.505);
  const pupil = add(front, geo('moonpupil', () => new THREE.CircleGeometry(0.06, 14).rotateY(Math.PI)), glow('#1a1420'), 0, 0.03, -0.51);
  const plateMat = paint('#3c5490'), cellMat = new THREE.MeshBasicMaterial({ color: '#8ab0ff' });
  const plates = Array.from({ length: MOON.plates }, () => {
    const g = group(root), c = (MOON.cover * 180) / Math.PI;
    wear(g, parts('moonPlate', (f) => {
      f.at(0, 0, 0, () => {
        for (const [y0, y1] of [[-0.36, -0.02], [0.02, 0.36]]) { f.put('shell', drumPlate(MOON.out, MOON.out, -c, -1.2, y0, y1, 0.05, 0.018, 7, 1)); f.put('shell', drumPlate(MOON.out, MOON.out, 1.2, c, y0, y1, 0.05, 0.018, 7, 1)); }
        f.put('frame', drumPlate(MOON.out - 0.035, MOON.out - 0.035, -c, c, -0.4, 0.4, 0.03, 0.01, 12, 1));
        for (const y of [-0.41, 0.41]) f.put('brass', drumPlate(MOON.out + 0.015, MOON.out + 0.015, -c - 1, c + 1, y - 0.04, y + 0.04, 0.07, 0.015, 14, 1));
        f.put('steel', chamfer(0.12, 0.3, 0.05, 0.02), 0, 0, -MOON.out - 0.01).put('cell', new THREE.BoxGeometry(0.03, 0.2, 0.02), 0, 0, -MOON.out - 0.036);
      }, 0, Math.PI, 0);
    }), { shell: plateMat, cell: cellMat });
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
      lit.color.set(bare ? '#ff4a4a' : w && beat(time, 20) % 2 ? '#ffffff' : '#ffd23f');
      pupil.scale.setScalar(bare ? 0.5 : 1 + w * 0.4);
      plates.forEach((g, i) => { g.visible = i < k.n; g.rotation.y = Math.PI / 2 - moonPlate(k, i); g.scale.setScalar(i === k.n - 1 ? 1 + w * 0.2 : 1); g.position.y = Math.sin(time * 2 + i * 2) * 0.05; });
    },
  };
}

/**
 * CULL's copy of Rivet's walker: the same machine with everything friendly left off. A black wedge of a hull with a
 * viewfinder where the cockpit was, a rack of missiles on each shoulder, a cannon for a right arm and a red-hot blade
 * for a left, backward knees with rams across them, and four vents in its back that open when it's cooking.
 */
function strider(): EnemyModel {
  const root = new THREE.Group(), shell = painted('#23252d', { metal: 0.5, worn: 0.7 }), trim = paint('#d8dade', { worn: 0.6 }), red = paint('#a01c26', { worn: 0.6 }), eye = glow('#ff2a3a'), hot = glow('#ff7a30');
  const mats = { shell: shell.mat, trim, red, eye };
  const hull = group(root, 0, 0.75, 0);
  wear(hull, parts('striderHull', (f) => {
    f.put('frame', chamfer(1.0, 0.8, 1.5, 0.16), 0, 0, 0.1).put('shell', chamfer(1.36, 0.6, 1.1, 0.16, { tx: 0.76, tz: 0.8 }), 0, 0.36, 0.22).put('shell', chamfer(1.1, 0.5, 0.9, 0.14, { tx: 0.8, tz: 0.55, sz: 0.1 }), 0, 0.12, -0.72).put('frame', chamfer(0.9, 0.3, 0.7, 0.08), 0, -0.36, -0.5);
    // Its eye: a viewfinder, in a hood
    f.put('steel', turned([[0.16, 0], [0.33, 0], [0.35, 0.05], [0.33, 0.34], [0.26, 0.4], [0.24, 0.12], [0.16, 0.1]], 28), 0, 0.16, -1.02, -Q).put('eye', turned([[0, 0], [0.17, 0], [0.12, 0.06], [0, 0.08]], 20), 0, 0.16, -1.1, -Q).put('shell', chamfer(0.86, 0.08, 0.5, 0.03, { tz: 0.6 }), 0, 0.52, -1.1, 0.12);
    f.put('trim', chamfer(0.5, 0.06, 0.06, 0.015), 0, -0.14, -1.2).mark('eye', 0.24, 0, 0.7, 0.24, -Q, 0);
    f.twice(() => {
      f.put('trim', chamfer(0.05, 0.36, 0.05, 0.012), 0.42, 0.16, -1.24).put('trim', chamfer(0.16, 0.05, 0.05, 0.012), 0.36, 0.33, -1.24).put('trim', chamfer(0.16, 0.05, 0.05, 0.012), 0.36, -0.01, -1.24);
      f.put('shell', plate([[-0.7, -0.28], [0.62, -0.34], [0.8, 0.02], [0.5, 0.34], [-0.5, 0.4], [-0.8, 0.1]], 0.12, 0.04), 0.72, 0.1, 0.0, 0, -Q, 0.08).put('red', chamfer(0.05, 0.07, 1.0, 0.015), 0.82, 0.2, 0.05).put('steel', rod(0.17, 0.4, 18), 0.86, 0.25, 0.0, 0, 0, Q);
      // Racks: a box of tubes on each shoulder
      f.at(0.78, 0.86, 0.25, () => {
        f.put('shell', chamfer(0.62, 0.5, 0.86, 0.08, { tz: 0.9 })).put('red', chamfer(0.64, 0.08, 0.3, 0.02), 0, 0.23, 0.12).put('steel', rod(0.1, 0.36, 12), -0.05, -0.3, 0.0);
        for (const x of [-0.17, 0, 0.17]) for (const q of [-0.12, 0.1]) f.put('steel', pipe(0.078, 0.12, 0.02, 14), x, q, -0.42, Q).put('red', turned([[0, 0], [0.05, 0], [0.03, 0.07], [0, 0.1]], 12), x, q, -0.43, -Q);
      }, 0.1);
      f.put('dark', hose([[0.3, -0.1, 0.8], [0.55, -0.35, 0.7], [0.6, -0.3, 0.1]], 0.05, 14)).put('frame', turned([[0.12, 0], [0.24, 0], [0.27, 0.05], [0.22, 0.34], [0.16, 0.34], [0.18, 0.06]], 18), 0.34, -0.12, 0.82, Q);
      f.bolts([[0.36, 0.5], [0.2, 0.58]], -0.34, 0.025);
    });
    f.put('frame', chamfer(1.0, 0.56, 0.4, 0.1), 0, 0.3, 0.9).put('steel', rod(0.012, 1.2, 6, 0.005), -0.4, 1.2, 0.7, 0.1);
  }), mats);
  const vents = [-0.3, -0.1, 0.1, 0.3].map((x) => { const v = group(hull, x, 0.56, 1.06); wear(v, parts('striderVent', (f) => { f.put('red', chamfer(0.17, 0.5, 0.05, 0.015), 0, -0.25, 0.03); }), mats); add(hull, geo('striderGlow', () => new THREE.BoxGeometry(0.15, 0.44, 0.03)), hot, x, 0.3, 1.1); return v; });
  // The cannon, and the blade
  const arm = group(hull, 1.12, 0.2, 0), sword = group(hull, -1.12, 0.2, 0);
  wear(arm, parts('striderGun', (f) => {
    f.put('steel', ball(0.24, 18)).put('shell', chamfer(0.34, 0.44, 0.9, 0.09), 0, -0.12, -0.35).put('red', chamfer(0.36, 0.07, 0.4, 0.02), 0, 0.1, -0.3).put('frame', turned([[0, 0], [0.15, 0], [0.17, 0.06], [0.17, 0.4], [0.12, 0.46], [0, 0.46]], 18), 0, -0.12, -0.75, -Q);
    for (let i = 0; i < 3; i++) f.at(0, -0.12, -1.35, () => f.put('steel', pipe(0.045, 1.0, 0.015, 12), 0, 0.085, 0, Q), 0, 0, (i * Math.PI * 2) / 3);
    f.put('steel', turned([[0.05, 0], [0.16, 0], [0.16, 0.1], [0.05, 0.1]], 18), 0, -0.12, -1.55, -Q).put('dark', chamfer(0.26, 0.4, 0.36, 0.06), 0.24, -0.16, -0.25).put('dark', hose([[0.24, 0, -0.1], [0.14, 0.24, 0.1], [0, 0.16, 0.2]], 0.045, 12));
  }), mats);
  wear(sword, parts('striderArm', (f) => {
    f.put('steel', ball(0.24, 18)).put('shell', chamfer(0.32, 0.4, 0.7, 0.09), 0, -0.1, -0.3).put('shell', plate([[-0.16, -0.5], [0.22, -0.4], [0.3, 0.3], [-0.05, 0.6], [-0.22, 0.3]], 0.1, 0.03), -0.2, -0.1, -0.35, 0, -Q).put('steel', chamfer(0.16, 0.24, 0.3, 0.04), 0, -0.1, -0.72);
  }), mats);
  const edge = add(sword, geo('striderBlade', () => new THREE.CylinderGeometry(0.02, 0.09, 2.1, 6).scale(0.5, 1, 1.6).rotateX(-Q).translate(0, -0.1, -1.85)), light('#ff4a30', 0.95)), halo = add(sword, geo('striderHalo', () => new THREE.CylinderGeometry(0.05, 0.22, 2.2, 8).scale(0.5, 1, 1.5).rotateX(-Q).translate(0, -0.1, -1.85)), light('#ff2a10', 0.35));
  // Legs: thigh back, shin forward, a foot of three toes
  const pelvis = group(root, 0, 0.1, 0.1);
  wear(pelvis, parts('striderHip', (f) => { f.put('frame', chamfer(1.1, 0.4, 0.6, 0.1)).put('steel', turned([[0, 0], [0.34, 0], [0.36, 0.05], [0.3, 0.3], [0, 0.3]], 22), 0, 0.12, 0).put('red', chamfer(0.3, 0.42, 0.1, 0.03, { tx: 0.7 }), 0, -0.16, -0.32); }), mats);
  const legs = [-1, 1].map((q) => {
    const hip = group(pelvis, q * 0.68, -0.02, 0), knee = group(hip, 0, -0.62, 0.62), foot = group(knee, 0, -0.98, -0.62);
    wear(hip, parts('striderThigh', (f) => {
      f.put('steel', rod(0.24, 0.34, 20), 0, 0, 0, 0, 0, Q).at(0, -0.3, 0.3, () => f.put('frame', chamfer(0.24, 0.24, 0.8, 0.06)).put('shell', chamfer(0.36, 0.3, 0.74, 0.08, { tz: 0.85 }), 0, 0.08, 0).put('red', chamfer(0.38, 0.06, 0.2, 0.015), 0, 0.12, 0.1), 0.785);
      f.bar('steel', [0.1, -0.5, 0.05], [0.1, -0.85, 0.5], 0.05);
    }), mats);
    wear(knee, parts('striderShin', (f) => {
      f.put('steel', rod(0.18, 0.4, 18), 0, 0, 0, 0, 0, Q).put('shell', chamfer(0.34, 0.34, 0.24, 0.08), 0, 0.02, 0.17).at(0, -0.5, -0.32, () => f.put('frame', chamfer(0.2, 1.0, 0.2, 0.05)).put('shell', chamfer(0.34, 0.84, 0.26, 0.08, { tx: 0.8 }), 0, 0.02, -0.06).put('trim', chamfer(0.06, 0.5, 0.05, 0.015), 0, 0.05, -0.2), 0.565);
    }), mats);
    wear(foot, parts('striderFoot', (f) => {
      f.put('steel', rod(0.13, 0.34, 16), 0, 0, 0, 0, 0, Q).put('frame', chamfer(0.36, 0.16, 0.4, 0.05), 0, -0.16, 0);
      for (const a of [-0.5, 0, 0.5]) f.at(0, -0.24, 0, () => f.put('shell', chamfer(0.17, 0.16, 0.56, 0.04, { tz: 0.6, fy: 0.5 }), 0, 0, -0.38).put('steel', chamfer(0.09, 0.1, 0.2, 0.02, { fy: 0.2 }), 0, -0.03, -0.72), 0, a, 0);
      f.put('steel', chamfer(0.14, 0.12, 0.34, 0.03), 0, -0.25, 0.3);
    }), mats);
    return { hip, knee, foot };
  });
  const jets = [-0.34, 0.34].map((x) => { const j = add(hull, geo('striderJet', () => new THREE.ConeGeometry(0.2, 1.5, 12, 1, true).rotateX(Q).translate(0, 0, 0.75)), light('#ff8a50', 0.8), x, -0.12, 1.1); return j; });
  let stride = 0, open = 0, burn = 0, kick = 0, lean = 0, raised = 0;
  return {
    root, flashMats: [shell],
    animate(e, time) {
      const k = e.k!, m = k.mode, run = Math.hypot(e.vel.x, e.vel.z), sin = Math.sin(e.yaw), cos = Math.cos(e.yaw), side = e.vel.x * cos - e.vel.z * sin, on = -e.vel.x * sin - e.vel.z * cos;
      root.rotation.y = e.yaw;
      if (e.cue === 'shot') kick = 1;
      const ease = (a: number, b: number, q = 0.16) => a + (b - a) * q;
      kick *= 0.8;
      open = ease(open, m === 'vent' ? 1 : 0);
      burn = ease(burn, m === 'dodge' || m === 'blade' || m === 'leap' ? 1 : 0.1, 0.3);
      lean = ease(lean, m === 'blade' ? 0.42 : m === 'vent' ? 0.22 : m === 'wind' ? -0.1 : 0.06);
      raised = ease(raised, m === 'blade' || (m === 'wind' && k.n === 2) ? 1 : 0, 0.25);
      const fast = m === 'dodge' || m === 'blade';
      if (!fast && e.grounded) stride += (on >= 0 ? 1 : -1) * run * 0.022;
      hull.rotation.x = -lean;
      hull.rotation.z = -Math.max(-0.35, Math.min(0.35, side * 0.02));
      hull.position.y = 0.75 + (e.grounded && !fast ? Math.abs(Math.sin(stride)) * 0.07 * Math.min(1, run / 4) : 0) - open * 0.16 + Math.sin(time * 1.6) * 0.02;
      legs.forEach((l, i) => {
        const a = stride + i * Math.PI, w = e.grounded && !fast ? Math.min(1, run / 4) : 0, tuck = e.grounded ? 0 : 0.5;
        l.hip.rotation.x = Math.sin(a) * 0.5 * w - tuck * 0.6 + (fast ? (i ? 0.5 : -0.4) : 0);
        l.knee.rotation.x = Math.max(0, Math.cos(a)) * 0.6 * w * -1 + tuck * 0.9 - open * 0.1;
        l.foot.rotation.x = -l.hip.rotation.x - l.knee.rotation.x;
      });
      arm.rotation.x = -k.dir.y * 0.6 + (m === 'wind' && k.n === 0 ? Math.sin(time * 60) * 0.015 : 0);
      arm.position.z = kick * 0.22;
      sword.rotation.x = 1.1 - raised * 1.0;
      sword.rotation.y = -raised * 0.5;
      const lit = 0.35 + raised * 0.65 + Math.sin(time * 50) * 0.05;
      (edge.material as THREE.MeshBasicMaterial).opacity = lit;
      (halo.material as THREE.MeshBasicMaterial).opacity = lit * 0.4;
      halo.scale.setScalar(1 + raised * 0.5);
      for (const v of vents) v.rotation.x = -open * 1.5;
      hot.color.setRGB(0.25 + open * 2.2, 0.04 + open * 0.75, 0.02 + open * 0.2);
      for (const j of jets) { j.scale.set(0.6 + burn * 0.6, 0.6 + burn * 0.6, burn * (1 + Math.sin(time * 70) * 0.15)); j.visible = burn > 0.14; }
      eye.color.set(m === 'wind' && beat(time, 16) % 2 ? '#ffffff' : m === 'vent' ? '#5a1018' : '#ff2a3a');
    },
  };
}

export const KIN_MODELS: Record<KinKind, () => EnemyModel> = { jack, ripsaw, hatch, puffer, moth, wisp, thumper, stutter, tank, strider, crane, needle, moon };
